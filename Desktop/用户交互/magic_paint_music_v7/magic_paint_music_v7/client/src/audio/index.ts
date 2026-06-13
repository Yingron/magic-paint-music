/**
 * 音频引擎模块
 *
 * 统一导出音频相关功能和类型
 */
// 类型
export type {
  InstrumentInstance,
  InstrumentFactory,
  EffectSettings,
  AudioState,
  StrokeAudioConfig,
  Disposable,
  AudioEngineEvent,
} from './types';

// 乐器工厂
export {
  PianoFactory,
  GuitarFactory,
  DrumsFactory,
  BassFactory,
  LeadFactory,
  PadFactory,
  PercussionFactory,
  createInstrumentFactory,
  createInstrument,
  getInstrumentTypes,
} from './instruments';

// 效果器
export { EffectManager, effectManager } from './effects';

// 状态管理
export { AudioStateManager, audioStateManager } from './AudioStateManager';

// 音阶量化
export {
  setHarmonyMode,
  getHarmonyMode,
  setCustomScale,
  getCustomScale,
  randomNoteInRange,
  yToNote,
  transposeNote,
  generateMelody,
} from './scaleQuantizer';

// 核心音频引擎
export {
  warmupAudioContext,
  getPreloadProgress,
  isAudioReady,
  onAudioPreload,
  getOrCreateSynth,
  clearSynthCache,
  setGlobalBPM,
  getGlobalBPM,
  setMetronomeEnabled,
  isMetronomeEnabled,
  setMasterVolume,
  setMuted,
  isMuted,
  ensureAudioStarted,
  speedToDuration,
  speedToVelocity,
  triggerNote,
  disposeAudio,
  applyAudioParams,
  createStrokeAudio,
  cloneStrokeMelody,
  setReverbParams,
  getReverbParams,
  setDelayParams,
  getDelayParams,
  setDistortion,
  getDistortionAmount,
} from './audioEngine';

export type { HarmonyMode } from './audioEngine';
