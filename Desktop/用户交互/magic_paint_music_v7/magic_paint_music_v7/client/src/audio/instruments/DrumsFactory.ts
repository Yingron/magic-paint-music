import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class DrumsFactory implements InstrumentFactory {
  getType() {
    return 'drums' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const kick = new Tone.NoiseSynth({
      noise: { type: 'brown' },
      envelope: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.1 },
    });

    const snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.05 },
    });

    const snareFilter = new Tone.Filter(1500, 'lowpass');
    snare.connect(snareFilter);

    const hihat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.02 },
    });

    const hihatFilter = new Tone.Filter(5000, 'highpass');
    hihat.connect(hihatFilter);

    const drumBus = new Tone.Gain();
    kick.connect(drumBus);
    snareFilter.connect(drumBus);
    hihatFilter.connect(drumBus);

    const synth = { kick, snare, hihat, snareFilter, hihatFilter } as unknown as Tone.ToneAudioNode;

    return {
      synth,
      output: drumBus,
      dispose() {
        kick.dispose();
        snare.dispose();
        hihat.dispose();
        snareFilter.dispose();
        hihatFilter.dispose();
        drumBus.dispose();
      },
    };
  }
}
