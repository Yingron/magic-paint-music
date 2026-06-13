/**
 * 音频引擎类型定义
 */
import type * as Tone from 'tone';
import type { BrushConfig, InstrumentType } from '../canvas/strokeCore';
import type { Disposable } from '../utils/Disposable';

export interface InstrumentInstance {
  synth: Tone.ToneAudioNode;
  output: Tone.ToneAudioNode;
  filter?: Tone.Filter;
  chorus?: Tone.Chorus;
  autoWah?: Tone.AutoWah;
  dispose(): void;
}

export interface InstrumentFactory {
  create(brush: BrushConfig): InstrumentInstance;
  getType(): InstrumentType;
}

export interface EffectSettings {
  reverb: {
    decay: number;
    wet: number;
  };
  delay: {
    time: string;
    feedback: number;
    wet: number;
  };
  distortion: number;
}

export interface AudioState {
  isReady: boolean;
  isMuted: boolean;
  volume: number;
  bpm: number;
  isMetronomeEnabled: boolean;
  harmonyMode: string;
  effectSettings: EffectSettings;
  preloadProgress: number;
}

export interface StrokeAudioConfig {
  shape: 'circle' | 'line' | 'dot' | 'free';
  baseInterval: string;
  notes: string[];
  velocity: number;
  pan: number;
}

export type { Disposable } from '../utils/Disposable';

export type AudioEngineEvent =
  | { type: 'ready' }
  | { type: 'muted'; value: boolean }
  | { type: 'volume'; value: number }
  | { type: 'bpm'; value: number }
  | { type: 'preload'; progress: number };
