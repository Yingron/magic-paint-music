/**
 * 音频引擎 — Tone.js 合成、实时音符、活乐谱 Loop/Pattern
 *
 * 增强功能：
 * - 更多乐器（Lead/Pad/Percussion）
 * - 全局 BPM 调节 + 节拍器
 * - 效果器控制（混响/延迟/失真）
 */
import * as Tone from 'tone';
import type {
  BrushConfig,
  BrushId,
  NoteDuration,
  StrokeRecord,
  StrokeShape,
  TimedPoint,
  InstrumentType,
} from '../canvas/strokeCore';
import {
  generateMelody,
  getHarmonyMode,
  randomNoteInRange,
  setHarmonyMode,
  transposeNote,
} from './scaleQuantizer';
import type { HarmonyMode } from '../../../shared/protocol';
import { effectManager } from './effects';
import { audioStateManager } from './AudioStateManager';
import { createInstrument as createInstrumentFromFactory } from './instruments';

export type { HarmonyMode };
export { setHarmonyMode, getHarmonyMode };

export interface StrokeAudio {
  shape: StrokeShape;
  loop?: Tone.Loop;
  pattern?: Tone.Pattern<string>;
  synth: Tone.ToneAudioNode;
  filter?: Tone.Filter;
  chorus?: Tone.Chorus;
  autoWah?: Tone.AutoWah;
  panner?: Tone.Panner;
  notes: string[];
  baseInterval: string;
  stretchFactor: number;
  rotationSemitones: number;
  pathDirectionSemitones: number;
  pitchOffsetSemitones: number;
  playheadOffset: number;
  playIndex: number;
  pan: number;
  disposed: boolean;
}

export function setReverbParams(decay: number, wet: number): void {
  effectManager.setReverbParams(decay, wet);
}

export function setDelayParams(time: string, feedback: number, wet: number): void {
  effectManager.setDelayParams(time, feedback, wet);
}

export function setDistortion(amount: number): void {
  effectManager.setDistortion(amount);
}

export function getReverbParams(): { decay: number; wet: number } {
  return effectManager.getReverbParams();
}

export function getDelayParams(): { time: string; feedback: number; wet: number } {
  return effectManager.getDelayParams();
}

export function getDistortionAmount(): number {
  return effectManager.getDistortionAmount();
}

// ==================== 音频预加载 ====================
let audioReady = false;
let preloadProgress = 0;
let isPreloading = false; // 防止重复预加载
const preloadCallbacks: ((progress: number, ready: boolean) => void)[] = [];
const synthCache = new Map<InstrumentType, ReturnType<typeof createInstrument>>();

/**
 * 预热音频上下文
 */
export async function warmupAudioContext(): Promise<void> {
  if (audioReady) return;
  
  // 防止重复预加载
  if (isPreloading) {
    console.log('[AudioEngine] 音频正在预加载中，跳过重复调用');
    return;
  }

  isPreloading = true;

  try {
    // 唤醒音频上下文
    await Tone.start();
    await Tone.getContext().resume();

    // 创建静音节点预热
    const silentGain = new Tone.Gain(0).toDestination();
    const testOsc = new Tone.Oscillator(440, 'sine').connect(silentGain);

    // 播放极短的静音来触发音频图编译
    testOsc.start();
    testOsc.stop('+0.01');

    // 预创建所有乐器类型的合成器
    await preloadSynths();

    // 预连接效果器但静音
    effectManager.setReverbParams(2.4, 0);
    effectManager.setDelayParams('4n', 0.3, 0);

    audioReady = true;
    preloadProgress = 100;
    audioStateManager.setReady(true);
    notifyPreloadCallbacks();

    // 恢复效果器设置
    effectManager.setReverbParams(2.4, 0.3);
    effectManager.setDelayParams('4n', 0.3, 0.25);

    console.log('[AudioEngine] 音频引擎预热完成');
  } catch (error) {
    console.error('[AudioEngine] 音频预热失败:', error);
    isPreloading = false;
    throw error;
  } finally {
    isPreloading = false;
  }
}

/**
 * 预加载所有乐器合成器
 */
async function preloadSynths(): Promise<void> {
  const instruments: InstrumentType[] = [
    'piano',
    'guitar',
    'drums',
    'bass',
    'lead',
    'pad',
    'percussion',
  ];
  const colors: number[] = [0x3b82f6, 0xf97316, 0x22c55e, 0xef4444, 0xa855f7, 0x06b6d4, 0xeab308];

  for (let i = 0; i < instruments.length; i++) {
    const instrument = instruments[i];
    // 创建一个假的 BrushConfig
    const fakeBrush: BrushConfig = {
      id: instrument as BrushId,
      label: instrument,
      icon: '🎹',
      color: colors[i],
      hex: '#ffffff',
      instrument,
    };
    const result = createInstrument(fakeBrush);

    // 预热合成器 - 触发一个极短的静音音符
    if ('triggerAttackRelease' in result.synth) {
      try {
        await (result.synth as unknown as Tone.Synth).triggerAttackRelease('C4', '8n');
      } catch (e) {
        // 忽略错误，某些合成器可能不支持直接触发
      }
    }

    synthCache.set(instrument, result);

    // 更新进度
    preloadProgress = Math.round(((i + 1) / instruments.length) * 100);
    notifyPreloadCallbacks();

    // 等待一小段时间避免阻塞
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/**
 * 获取预加载进度
 */
export function getPreloadProgress(): number {
  return preloadProgress;
}

/**
 * 检查音频是否就绪
 */
export function isAudioReady(): boolean {
  return audioReady;
}

/**
 * 注册预加载回调
 */
export function onAudioPreload(callback: (progress: number, ready: boolean) => void): () => void {
  preloadCallbacks.push(callback);

  // 立即调用一次当前状态
  callback(preloadProgress, audioReady);

  // 返回取消订阅函数
  return () => {
    const index = preloadCallbacks.indexOf(callback);
    if (index > -1) {
      preloadCallbacks.splice(index, 1);
    }
  };
}

/**
 * 通知所有预加载回调
 */
function notifyPreloadCallbacks(): void {
  for (const callback of preloadCallbacks) {
    try {
      callback(preloadProgress, audioReady);
    } catch (e) {
      console.error('[AudioEngine] 预加载回调失败:', e);
    }
  }
}

/**
 * 从缓存获取或创建合成器配置
 */
export function getOrCreateSynth(instrument: InstrumentType): ReturnType<typeof createInstrument> {
  let result = synthCache.get(instrument);

  // 检查缓存的合成器是否有效（未被销毁）
  if (result && result.synth && !result.synth.disposed) {
    return result;
  }

  // 如果缓存的合成器已销毁或不存在，创建新的
  const colors: number[] = [0x3b82f6, 0xf97316, 0x22c55e, 0xef4444, 0xa855f7, 0x06b6d4, 0xeab308];
  const index = ['piano', 'guitar', 'drums', 'bass', 'lead', 'pad', 'percussion'].indexOf(
    instrument
  );
  const fakeBrush: BrushConfig = {
    id: instrument as BrushId,
    label: instrument,
    icon: '🎹',
    color: colors[index] || 0xffffff,
    hex: '#ffffff',
    instrument,
  };
  result = createInstrument(fakeBrush);
  synthCache.set(instrument, result);

  return result;
}

/**
 * 清理缓存的合成器
 */
export function clearSynthCache(): void {
  for (const result of synthCache.values()) {
    if (typeof result.synth.dispose === 'function') {
      try {
        result.synth.dispose();
      } catch (e) {
        // 忽略 dispose 错误
      }
    }
    result.filter?.dispose();
    result.chorus?.dispose();
    result.autoWah?.dispose();
  }
  synthCache.clear();
}

// ==================== BPM 控制 ====================
export function setGlobalBPM(bpm: number): void {
  audioStateManager.setBPM(bpm);
}

export function getGlobalBPM(): number {
  return audioStateManager.getState().bpm;
}

// ==================== 节拍器 ====================
export function setMetronomeEnabled(enabled: boolean): void {
  audioStateManager.setMetronomeEnabled(enabled);
}

export function isMetronomeEnabled(): boolean {
  return audioStateManager.getState().isMetronomeEnabled;
}

const MAX_SIMULTANEOUS_NOTES = 6;
const MIN_NOTE_INTERVAL_MS = 80;

interface ActiveNote {
  note: string;
  startTime: number;
  synth: Tone.ToneAudioNode;
  releaseTime?: number;
}

const activeNotes: ActiveNote[] = [];
let lastGlobalNoteTime = 0;

function cleanupOldNotes(): void {
  const now = performance.now();
  const cutoffTime = now - 3000;
  const filtered = activeNotes.filter((n) => n.startTime > cutoffTime);
  activeNotes.length = 0;
  activeNotes.push(...filtered);
}

function canPlayNote(): boolean {
  cleanupOldNotes();
  
  const now = performance.now();
  if (now - lastGlobalNoteTime < MIN_NOTE_INTERVAL_MS) {
    return false;
  }
  
  if (activeNotes.length >= MAX_SIMULTANEOUS_NOTES) {
    return false;
  }
  
  return true;
}

function registerNote(note: string, synth: Tone.ToneAudioNode): void {
  activeNotes.push({
    note,
    startTime: performance.now(),
    synth,
  });
  lastGlobalNoteTime = performance.now();
}

export function setMasterVolume(v: number): void {
  audioStateManager.setVolume(v);
}

export function setMuted(m: boolean): void {
  audioStateManager.setMuted(m);
}

export function isMuted(): boolean {
  return audioStateManager.getState().isMuted;
}

export async function ensureAudioStarted(): Promise<void> {
  if (Tone.context.state !== 'running') await Tone.start();
  if (Tone.Transport.state !== 'started') {
    Tone.Transport.bpm.value = getGlobalBPM();
    Tone.Transport.seconds = 0; // 重置时钟位置，确保所有客户端从相同位置开始
    Tone.Transport.start('+0.1');
  }
}

export function speedToDuration(speed: number): NoteDuration {
  if (speed > 0.45) return '16n';
  if (speed > 0.22) return '8n';
  return '4n';
}

export function speedToVelocity(speed: number, strokeWidth = 3): number {
  const widthFactor = Math.min(1, Math.max(0, (strokeWidth - 2) / 8));
  const speedFactor = Math.min(1, Math.max(0, speed * 1.5));
  const value = 0.25 + widthFactor * 0.5 + speedFactor * 0.25;
  return Math.min(0.98, Math.max(0.18, value));
}

function intervalWithStretch(base: string, stretch: number): string {
  const factor = Math.max(0.25, Math.min(4, stretch));
  const map: Record<string, number> = {
    '32n': 0.125,
    '16n': 0.25,
    '8n': 0.5,
    '4n': 1,
    '2n': 2,
  };
  const beats = (map[base] ?? 0.5) * factor;
  if (beats <= 0.2) return '16n';
  if (beats <= 0.35) return '8n';
  if (beats <= 0.7) return '4n';
  if (beats <= 1.4) return '2n';
  return '1m';
}

function noteRangeForBrush(brush: BrushConfig): [number, number] {
  switch (brush.instrument) {
    case 'piano':
      return [4, 6];
    case 'bass':
      return [2, 3];
    case 'guitar':
      return [2, 4];
    case 'lead':
      return [4, 6]; // 合成器 - 清亮高音
    case 'pad':
      return [3, 5]; // 弦乐 - 中音区
    case 'percussion':
      return [3, 5]; // 打击乐
    default:
      return [3, 5];
  }
}

export function createInstrument(brush: BrushConfig): {
  synth: Tone.ToneAudioNode;
  filter?: Tone.Filter;
  chorus?: Tone.Chorus;
  autoWah?: Tone.AutoWah;
  output?: Tone.ToneAudioNode;
} {
  const instrument = createInstrumentFromFactory(brush);
  return {
    synth: instrument.synth,
    filter: instrument.filter,
    chorus: instrument.chorus,
    autoWah: instrument.autoWah,
    output: instrument.output ?? instrument.synth,
  };
}

export function triggerNote(
  synth: Tone.ToneAudioNode,
  brush: BrushConfig,
  duration: NoteDuration,
  velocity: number,
  semitoneOffset = 0
): void {
  const [oMin, oMax] = noteRangeForBrush(brush);
  if (brush.instrument === 'drums') {
    const drumKit = synth as unknown as {
      kick?: Tone.NoiseSynth;
      snare?: Tone.NoiseSynth;
      hihat?: Tone.NoiseSynth;
    };
    drumKit.hihat?.triggerAttackRelease('16n');
    return;
  }
  if (brush.instrument === 'percussion') {
    const percKit = synth as unknown as { shaker?: Tone.NoiseSynth; clap?: Tone.NoiseSynth };
    percKit.shaker?.triggerAttackRelease('16n');
    return;
  }

  let note = randomNoteInRange(oMin, oMax);
  if (semitoneOffset !== 0) note = transposeNote(note, semitoneOffset);

  if (brush.instrument === 'guitar' && synth instanceof Tone.PluckSynth) {
    const extendedDuration = getExtendedDuration(duration);
    synth.triggerAttackRelease(note, extendedDuration);
  } else {
    triggerSynthNote(synth, note, duration, velocity);
  }
}

function getExtendedDuration(duration: NoteDuration | string): NoteDuration {
  switch (duration) {
    case '16n': return '8n';
    case '8n': return '4n';
    case '4n': return '4n';
    case '2n': return '4n';
    default: return '4n';
  }
}

function computeStrokeDirectionBias(points: TimedPoint[]): number {
  if (points.length < 2) return 0;
  let sumDy = 0;
  for (let i = 1; i < points.length; i++) {
    sumDy += points[i - 1].y - points[i].y;
  }
  const avgDy = sumDy / (points.length - 1);
  return Math.max(-1, Math.min(1, avgDy / 80));
}

function triggerDrumHit(velocity: number): void {
  const hit = new Tone.NoiseSynth({
    noise: { type: 'white' },
    envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.12 },
  }).connect(effectManager.getOutput());
  hit.volume.value = Tone.gainToDb(Math.min(0.9, Math.max(0.2, velocity)));
  hit.triggerAttackRelease('8n');
  window.setTimeout(() => hit.dispose(), 400);
}

function triggerInstrumentNote(
  synth: Tone.ToneAudioNode,
  brush: BrushConfig,
  note: string,
  duration: NoteDuration | string,
  velocity: number,
  time?: number
): void {
  if (brush.instrument === 'drums') {
    const drumKit = synth as unknown as {
      kick?: Tone.NoiseSynth;
      snare?: Tone.NoiseSynth;
      hihat?: Tone.NoiseSynth;
    };
    const mapped = note === 'C1' ? 'kick' : note === 'D1' ? 'snare' : 'hihat';
    if (mapped === 'kick' && drumKit.kick) {
      drumKit.kick.triggerAttackRelease(duration, time, velocity);
    } else if (mapped === 'snare' && drumKit.snare) {
      drumKit.snare.triggerAttackRelease(duration, time, velocity);
    } else if (drumKit.hihat) {
      drumKit.hihat.triggerAttackRelease(duration, time, velocity);
    }
    return;
  }

  if (brush.instrument === 'percussion') {
    const percKit = synth as unknown as { shaker?: Tone.NoiseSynth; clap?: Tone.NoiseSynth };
    const mapped = note === 'D1' ? 'clap' : 'shaker';
    if (mapped === 'shaker' && percKit.shaker) {
      percKit.shaker.triggerAttackRelease(duration, time, velocity);
    } else if (percKit.clap) {
      percKit.clap.triggerAttackRelease(duration, time, velocity);
    }
    return;
  }

  triggerSynthNote(synth, note, duration, velocity, time);
}

function triggerSynthNote(
  synth: Tone.ToneAudioNode,
  note: string,
  duration: NoteDuration | string,
  velocity: number,
  time?: number
): void {
  if (synth instanceof Tone.PolySynth) {
    synth.triggerAttackRelease(note, duration, time, velocity);
  } else if (synth instanceof Tone.MembraneSynth) {
    synth.triggerAttackRelease(note, duration, time, velocity);
  } else if (synth instanceof Tone.PluckSynth) {
    synth.triggerAttackRelease(note, duration, time);
  } else if (synth instanceof Tone.MonoSynth || synth instanceof Tone.Synth) {
    synth.triggerAttackRelease(note, duration, time, velocity);
  }
}

export function disposeAudio(audio: StrokeAudio | null): void {
  if (!audio || audio.disposed) return;
  audio.loop?.stop();
  audio.loop?.dispose();
  audio.pattern?.stop();
  audio.pattern?.dispose();
  audio.filter?.dispose();
  audio.autoWah?.dispose();
  audio.chorus?.dispose();
  audio.panner?.dispose();

  const drumKit = audio.synth as unknown as {
    kick?: Tone.NoiseSynth;
    snare?: Tone.NoiseSynth;
    hihat?: Tone.NoiseSynth;
    snareFilter?: Tone.Filter;
    hihatFilter?: Tone.Filter;
    dispose?: () => void;
  };

  if (drumKit.kick) {
    drumKit.kick.dispose();
    drumKit.snare?.dispose();
    drumKit.hihat?.dispose();
    drumKit.snareFilter?.dispose();
    drumKit.hihatFilter?.dispose();
  } else if (audio.synth && typeof audio.synth.dispose === 'function') {
    audio.synth.dispose();
  }

  audio.disposed = true;
}

export function applyAudioParams(stroke: StrokeRecord): void {
  const { audio, brush } = stroke;
  if (!audio || audio.disposed) return;

  const interval = intervalWithStretch(audio.baseInterval, audio.stretchFactor);
  const semi =
    brush.instrument === 'drums' ? 0 : audio.rotationSemitones + audio.pathDirectionSemitones;
  const pan = Math.max(-1, Math.min(1, audio.pan));

  if (audio.panner) audio.panner.pan.value = pan;
  if (audio.filter) {
    const cutoff = 900 + Math.min(1, audio.stretchFactor) * 2200;
    audio.filter.frequency.value = cutoff;
  }
  if (audio.chorus && brush.instrument === 'guitar') {
    audio.chorus.depth = 0.14 + Math.min(1, Math.abs(audio.pan)) * 0.2;
  }
  if (audio.loop) audio.loop.interval = interval;
  if (audio.loop) {
    audio.playIndex = Math.round(audio.playheadOffset * audio.notes.length) % audio.notes.length;
  }
  if (audio.pattern) {
    audio.pattern.interval = interval;
    audio.pattern.values = audio.notes.map((n) =>
      brush.instrument === 'drums' ? n : transposeNote(n, semi)
    );
  }
}

export function createStrokeAudio(
  stroke: StrokeRecord,
  avgSpeed: number,
  seedNotes?: string[]
): StrokeAudio | null {
  const { synth, filter, chorus, autoWah, output } = createInstrument(stroke.brush);
  const panner = new Tone.Panner(0);

  if (output) {
    output.connect(panner);
  } else if (filter) {
    filter.connect(panner);
  } else if (chorus) {
    chorus.connect(panner);
  } else {
    synth.connect(panner);
  }
  panner.connect(effectManager.getOutput());

  // 确保 avgSpeed 是有效的正数
  const validAvgSpeed = isFinite(avgSpeed) && avgSpeed > 0 ? avgSpeed : 0.3;
  const baseInterval = speedToDuration(validAvgSpeed);
  const loopDuration = getExtendedDuration(baseInterval);
  const loopVelocity = speedToVelocity(validAvgSpeed, stroke.strokeWidth);
  const [oMin, oMax] = noteRangeForBrush(stroke.brush);
  const directionBias = computeStrokeDirectionBias(stroke.localPoints);
  const pathDirectionSemitones =
    (stroke as unknown as { pathDirectionSemitones?: number }).pathDirectionSemitones ??
    Math.round(directionBias * 3);

  console.log(
    '[createStrokeAudio] avgSpeed:',
    validAvgSpeed,
    'baseInterval:',
    baseInterval,
    'pathDirectionSemitones:',
    pathDirectionSemitones,
    'shape:',
    stroke.shape
  );
  const noteCount = Math.max(
    6,
    Math.min(
      12,
      Math.floor(stroke.pathLength / 30) +
        (stroke.shape === 'circle' ? 5 : stroke.shape === 'line' ? 4 : 3)
    )
  );
  const notes =
    seedNotes ??
    generateMelody(
      noteCount,
      oMin,
      oMax,
      stroke.brush.instrument === 'drums',
      directionBias,
      stroke.brush.instrument
    );

  const playNote = (time: number, note: string, dur = loopDuration) => {
    triggerSynthNote(synth, note, dur, loopVelocity, time);
  };

  const audio: StrokeAudio = {
    shape: stroke.shape,
    synth,
    filter,
    chorus,
    autoWah,
    panner,
    notes,
    baseInterval,
    stretchFactor: 1,
    rotationSemitones: 0,
    pathDirectionSemitones,
    pitchOffsetSemitones: 0,
    playheadOffset: 0,
    playIndex: 0,
    pan: 0,
    disposed: false,
  };

  stroke.audio = audio;

  if (stroke.shape === 'dot') {
    const dotVelocity = speedToVelocity(avgSpeed, stroke.strokeWidth);
    if (stroke.brush.instrument === 'drums' || stroke.brush.instrument === 'percussion') {
      triggerNote(synth, stroke.brush, '16n', dotVelocity);
    } else {
      triggerDrumHit(dotVelocity);
    }
    return audio;
  }

  if (stroke.shape === 'circle') {
    audio.playIndex = Math.round(audio.playheadOffset * notes.length) % notes.length;
    audio.loop = new Tone.Loop((time) => {
      const semi =
        stroke.brush.instrument === 'drums'
          ? 0
          : (stroke.audio?.rotationSemitones ?? 0) +
            (stroke.audio?.pathDirectionSemitones ?? 0) +
            (stroke.audio?.pitchOffsetSemitones ?? 0);
      const rawNote = notes[audio.playIndex % notes.length];
      const n = stroke.brush.instrument === 'drums' ? rawNote : transposeNote(rawNote, semi);
      triggerInstrumentNote(synth, stroke.brush, n, loopDuration, loopVelocity, time);
      audio.playIndex = (audio.playIndex + 1) % notes.length;
    }, baseInterval);
    audio.loop.start('+0.1');
  } else if (stroke.shape === 'line' || stroke.shape === 'free') {
    const patternNotes =
      stroke.shape === 'line' ? notes : notes.slice(0, Math.min(notes.length, 6));
    audio.pattern = new Tone.Pattern(
      (time, rawNote: string) => {
        const semi =
          stroke.brush.instrument === 'drums'
            ? 0
            : (stroke.audio?.rotationSemitones ?? 0) +
              (stroke.audio?.pathDirectionSemitones ?? 0) +
              (stroke.audio?.pitchOffsetSemitones ?? 0);
        const n = stroke.brush.instrument === 'drums' ? rawNote : transposeNote(rawNote, semi);
        triggerInstrumentNote(synth, stroke.brush, n, loopDuration, loopVelocity, time);
      },
      patternNotes,
      'up'
    );
    audio.pattern.interval = baseInterval;
    audio.pattern.start('+0.1');
  }

  return audio;
}

/** 扩展 API 预埋：克隆线条数据用于卡农/变奏 */
export function cloneStrokeMelody(
  notes: string[],
  mode: 'invert' | 'retrograde' | 'speed'
): string[] {
  switch (mode) {
    case 'invert':
      return notes.map((n) => transposeNote(n, -12)).reverse();
    case 'retrograde':
      return [...notes].reverse();
    case 'speed':
      return notes;
    default:
      return notes;
  }
}
