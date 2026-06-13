import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class LeadFactory implements InstrumentFactory {
  getType() {
    return 'lead' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const synth = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: {
        Q: 3,
        type: 'lowpass',
        frequency: 2500,
      },
      envelope: {
        attack: 0.005,
        decay: 0.2,
        sustain: 0.3,
        release: 0.6,
      },
      filterEnvelope: {
        attack: 0.01,
        decay: 0.3,
        sustain: 0.2,
        release: 0.8,
        baseFrequency: 500,
        octaves: 3,
      },
    });
    synth.portamento = 0.05;

    return {
      synth,
      output: synth,
      dispose() {
        synth.dispose();
      },
    };
  }
}
