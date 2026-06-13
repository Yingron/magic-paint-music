/**
 * 乐器工厂模块
 *
 * 封装不同乐器的创建逻辑，实现模块化和可扩展性
 */
export { PianoFactory } from './PianoFactory';
export { GuitarFactory } from './GuitarFactory';
export { DrumsFactory } from './DrumsFactory';
export { BassFactory } from './BassFactory';
export { LeadFactory } from './LeadFactory';
export { PadFactory } from './PadFactory';
export { PercussionFactory } from './PercussionFactory';
export { createInstrumentFactory, createInstrument, getInstrumentTypes } from './factoryRegistry';

export type { InstrumentFactory, InstrumentInstance } from '../types';
