import * as Tone from 'tone';
import type { HarmonyMode } from '../../../shared/protocol';

const PENTATONIC = ['C', 'D', 'E', 'G', 'A'] as const;
const MAJOR = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const MINOR = ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb'] as const;
const WHOLETONE = ['C', 'D', 'E', 'F#', 'G#', 'A#'] as const;
const BLUES = ['C', 'Eb', 'F', 'F#', 'G', 'Bb'] as const;
const JAPANESE = ['C', 'D', 'Eb', 'G', 'Ab'] as const;

let harmonyMode: HarmonyMode = 'pentatonic';
let customScale: string[] | null = null;

export function setHarmonyMode(mode: HarmonyMode): void {
  harmonyMode = mode;
  if (mode !== 'custom') {
    customScale = null;
  }
}

export function getHarmonyMode(): HarmonyMode {
  return harmonyMode;
}

/**
 * 设置自定义音阶
 * @param notes 音阶数组，如 ['C', 'D', 'E', 'F#', 'G', 'A', 'B']
 */
export function setCustomScale(notes: string[]): void {
  if (!notes || notes.length === 0) {
    customScale = null;
    harmonyMode = 'pentatonic';
    return;
  }

  // 验证音阶（只接受有效的音名）
  const validNotes = notes
    .map((n) => {
      const match = n.match(/^([A-Ga-g][#b]?)(-?\d+)?$/);
      if (!match) return null;
      return match[1].toUpperCase() + (match[2] || '');
    })
    .filter(Boolean) as string[];

  if (validNotes.length > 0) {
    customScale = validNotes;
    harmonyMode = 'custom';
  }
}

export function getCustomScale(): string[] | null {
  return customScale;
}

/**
 * 获取当前音阶
 */
function getCurrentScale(): readonly string[] {
  if (harmonyMode === 'custom' && customScale) {
    return customScale;
  }
  switch (harmonyMode) {
    case 'major':
      return MAJOR;
    case 'minor':
      return MINOR;
    case 'wholetone':
      return WHOLETONE;
    case 'blues':
      return BLUES;
    case 'japanese':
      return JAPANESE;
    default:
      return PENTATONIC;
  }
}

export function randomNoteInRange(octaveMin: number, octaveMax: number): string {
  if (harmonyMode === 'free') {
    const midi = 36 + Math.floor(Math.random() * 49);
    return Tone.Frequency(midi, 'midi').toNote();
  }
  const scale = getCurrentScale();
  const note = scale[Math.floor(Math.random() * scale.length)];
  const oct = octaveMin + Math.floor(Math.random() * (octaveMax - octaveMin + 1));
  return `${note}${oct}`;
}

/** Y 坐标 (0=top) → MIDI，自由模式线性映射，和谐模式量化到音阶 */
export function yToNote(
  y: number,
  canvasHeight: number,
  octaveMin: number,
  octaveMax: number
): string {
  const ratio = 1 - Math.max(0, Math.min(1, y / Math.max(canvasHeight, 1)));
  if (harmonyMode === 'free') {
    const midi = Math.round(36 + ratio * 48);
    return Tone.Frequency(midi, 'midi').toNote();
  }
  const scale = getCurrentScale();
  const scaleIdx = Math.round(ratio * (scale.length - 1));
  const oct = octaveMin + Math.floor(ratio * (octaveMax - octaveMin + 1));
  return `${scale[scaleIdx]}${oct}`;
}

export function transposeNote(note: string, semitones: number): string {
  return Tone.Frequency(note).transpose(semitones).toNote();
}

export type InstrumentName = 'piano' | 'guitar' | 'drums' | 'bass' | 'lead' | 'pad' | 'percussion';

function choose<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function buildMelodicSteps(instrument: InstrumentName, directionBias = 0): number[] {
  const patterns: Record<InstrumentName, number[][]> = {
    piano: [
      [1, 0, 2, 1, 0, -1, 1, 0],
      [0, 1, 0, 2, 1, 0, -1, 1],
      [1, 2, 1, 0, 1, 0, -1, 0],
    ],
    guitar: [
      [0, 2, 0, 2, 1, 0, 1, 0],
      [0, 3, -1, 2, 0, 2, 0, 1],
      [0, 2, 5, -2, 0, 2, 0, 1],
    ],
    bass: [
      [0, 0, 5, 0, -2, 0, 2, 0],
      [0, 5, 0, -3, 0, 2, 0, 5],
      [0, 2, 0, -1, 0, 1, 0, 2],
    ],
    drums: [[0]],
    // 新增乐器模式
    lead: [
      [1, 1, 2, 1, 0, 1, -1, 2],
      [0, 2, 0, -2, 1, 0, 2, 0],
      [1, 0, -1, 2, 0, 1, 0, -1],
    ],
    pad: [
      [0, 0, 1, 0, -1, 0, 2, 0],
      [0, 1, 0, -1, 0, 0, 1, 0],
      [1, 0, 0, -1, 0, 1, 0, 0],
    ],
    percussion: [[0]],
  };
  const pattern = choose(patterns[instrument]);
  return pattern.map((step) => {
    if (step === 0) {
      if (Math.random() < 0.32 + Math.abs(directionBias) * 0.12) {
        return choose([0, directionBias > 0 ? 1 : -1, directionBias > 0 ? 2 : -2]);
      }
      return 0;
    }
    if (Math.random() < 0.18 + Math.abs(directionBias) * 0.08) {
      return directionBias > 0 ? Math.abs(step) : -Math.abs(step);
    }
    if (Math.random() < 0.14) {
      return choose([3, -3]);
    }
    return step;
  });
}

function normalizeIndex(
  index: number,
  scaleLength: number,
  octaveMin: number,
  octaveMax: number,
  octave: number
) {
  while (index < 0) {
    index += scaleLength;
    octave = Math.max(octaveMin, octave - 1);
  }
  while (index >= scaleLength) {
    index -= scaleLength;
    octave = Math.min(octaveMax, octave + 1);
  }
  return { index, octave };
}

export function generateMelody(
  count: number,
  octaveMin: number,
  octaveMax: number,
  isDrums: boolean,
  directionBias = 0,
  instrument: InstrumentName = 'piano'
): string[] {
  if (isDrums) {
    return Array.from({ length: count }, () => ['C1', 'D1', 'E1'][Math.floor(Math.random() * 3)]);
  }

  if (harmonyMode === 'free') {
    let midi = 48 + Math.floor(Math.random() * 24);
    let previous = '';
    return Array.from({ length: count }, (_, idx) => {
      const stepOptions =
        directionBias > 0 ? [1, 1, 2, 0] : directionBias < 0 ? [-1, -1, -2, 0] : [0, 1, -1, 2, -2];
      const step = choose(stepOptions);
      midi = Math.max(36, Math.min(84, midi + step));
      if (idx % 3 === 0 && Math.random() < 0.35) {
        midi += directionBias > 0 ? 1 : directionBias < 0 ? -1 : choose([0, 1, -1]);
      }
      let note = Tone.Frequency(midi, 'midi').toNote();
      if (note === previous) {
        midi = Math.max(36, Math.min(84, midi + choose([1, -1, 2, -2])));
        note = Tone.Frequency(midi, 'midi').toNote();
      }
      previous = note;
      return note;
    });
  }

  const scale = getCurrentScale();
  let index = Math.floor(Math.random() * scale.length);
  let octave = octaveMin + Math.floor((octaveMax - octaveMin) / 2);
  const steps = buildMelodicSteps(instrument, directionBias);
  let direction = directionBias >= 0.2 ? 1 : directionBias <= -0.2 ? -1 : choose([1, -1]);
  let previousNote = '';

  return Array.from({ length: count }, (_, idx) => {
    let step = steps[idx % steps.length];
    const leapChance = instrument === 'guitar' ? 0.4 : instrument === 'piano' ? 0.25 : 0.3;
    if (Math.random() < leapChance) {
      step += choose([0, 2, -2, 3, -3]);
    }
    if (instrument === 'bass' && Math.random() < 0.3) {
      step += choose([0, 5, -5]);
    }
    if (Math.random() < 0.18) {
      direction *= -1;
    }
    const drift = Math.random() < 0.35 ? (directionBias > 0 ? 1 : directionBias < 0 ? -1 : 0) : 0;
    index += step + drift;

    const normalized = normalizeIndex(index, scale.length, octaveMin, octaveMax, octave);
    index = normalized.index;
    octave = normalized.octave;
    let note = `${scale[index]}${octave}`;

    if (note === previousNote) {
      index += choose([1, -1, 2, -2]);
      const normalizedAgain = normalizeIndex(index, scale.length, octaveMin, octaveMax, octave);
      index = normalizedAgain.index;
      octave = normalizedAgain.octave;
      note = `${scale[index]}${octave}`;
    }

    previousNote = note;
    return note;
  });
}
