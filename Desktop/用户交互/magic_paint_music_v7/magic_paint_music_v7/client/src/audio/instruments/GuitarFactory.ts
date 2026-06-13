import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class GuitarFactory implements InstrumentFactory {
  getType() {
    return 'guitar' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const synth = new Tone.PolySynth(Tone.Synth as any, {
      maxPolyphony: 6,
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.002,
        decay: 0.12,
        sustain: 0.18,
        release: 0.8,
      },
      filterEnvelope: {
        attack: 0.005,
        decay: 0.14,
        sustain: 0.18,
        release: 0.9,
        baseFrequency: 1400,
        octaves: 2,
      },
    } as any);
    (synth as any).volume.value = -8;
    const filter = new Tone.Filter(2200, 'lowpass');
    const autoWah = new Tone.AutoWah({
      baseFrequency: 120,
      octaves: 1.8,
      sensitivity: -45,
      Q: 2.4,
      gain: 2,
    });

    synth.connect(filter);
    filter.connect(autoWah);

    return {
      synth,
      output: autoWah,
      filter,
      autoWah,
      dispose() {
        synth.dispose();
        filter.dispose();
        autoWah.dispose();
      },
    };
  }
}
