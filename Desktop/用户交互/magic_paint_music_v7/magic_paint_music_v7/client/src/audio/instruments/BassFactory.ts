import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class BassFactory implements InstrumentFactory {
  getType() {
    return 'bass' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const synth = new Tone.MonoSynth({
      oscillator: { type: 'triangle' },
      filter: { Q: 2, type: 'lowpass', frequency: 400 },
      envelope: {
        attack: 0.05,
        decay: 0.2,
        sustain: 0.5,
        release: 1.2,
      },
      filterEnvelope: {
        attack: 0.1,
        decay: 0.2,
        sustain: 0.3,
        release: 1,
        baseFrequency: 200,
        octaves: 2,
      },
    });

    return {
      synth,
      output: synth,
      dispose() {
        synth.dispose();
      },
    };
  }
}
