import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class PianoFactory implements InstrumentFactory {
  getType() {
    return 'piano' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const synth = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 2.5,
      modulationIndex: 8,
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.01,
        decay: 0.3,
        sustain: 0.2,
        release: 1.2,
      },
      modulation: {
        type: 'square',
        modulationEnvelope: {
          attack: 0.02,
          decay: 0.2,
          sustain: 0.1,
          release: 0.8,
        },
      },
    } as any);
    const filter = new Tone.Filter(1800, 'lowpass');
    synth.connect(filter);

    return {
      synth,
      output: filter,
      filter,
      dispose() {
        synth.dispose();
        filter.dispose();
      },
    };
  }
}
