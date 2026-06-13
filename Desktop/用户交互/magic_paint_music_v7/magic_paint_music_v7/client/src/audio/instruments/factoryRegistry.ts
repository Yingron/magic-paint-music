/**
 * 乐器工厂注册表
 *
 * 集中管理所有乐器工厂，提供统一的创建入口
 */
import type { InstrumentType, BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';
import { PianoFactory } from './PianoFactory';
import { GuitarFactory } from './GuitarFactory';
import { DrumsFactory } from './DrumsFactory';
import { BassFactory } from './BassFactory';
import { LeadFactory } from './LeadFactory';
import { PadFactory } from './PadFactory';
import { PercussionFactory } from './PercussionFactory';

const factories = new Map<InstrumentType, InstrumentFactory>([
  ['piano', new PianoFactory()],
  ['guitar', new GuitarFactory()],
  ['drums', new DrumsFactory()],
  ['bass', new BassFactory()],
  ['lead', new LeadFactory()],
  ['pad', new PadFactory()],
  ['percussion', new PercussionFactory()],
]);

export function createInstrumentFactory(type: InstrumentType): InstrumentFactory {
  const factory = factories.get(type);
  if (!factory) {
    throw new Error(`Unknown instrument type: ${type}`);
  }
  return factory;
}

export function createInstrument(brush: BrushConfig): InstrumentInstance {
  const factory = createInstrumentFactory(brush.instrument);
  return factory.create(brush);
}

export function getInstrumentTypes(): InstrumentType[] {
  return [...factories.keys()];
}
