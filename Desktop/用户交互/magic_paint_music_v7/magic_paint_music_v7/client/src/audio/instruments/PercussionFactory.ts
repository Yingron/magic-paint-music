import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class PercussionFactory implements InstrumentFactory {
  getType() {
    return 'percussion' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const shaker = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: {
        attack: 0.001,
        decay: 0.15,
        sustain: 0,
        release: 0.1,
      },
    });

    const clap = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: {
        attack: 0.001,
        decay: 0.08,
        sustain: 0,
        release: 0.05,
      },
    });

    const clapFilter = new Tone.Filter(2000, 'bandpass', -12);
    clap.connect(clapFilter);

    const percBus = new Tone.Gain();
    shaker.connect(percBus);
    clapFilter.connect(percBus);

    const synth = { shaker, clap, clapFilter } as unknown as Tone.ToneAudioNode;

    return {
      synth,
      output: percBus,
      dispose() {
        shaker.dispose();
        clap.dispose();
        clapFilter.dispose();
        percBus.dispose();
      },
    };
  }
}
