import * as Tone from 'tone';
import type { BrushConfig } from '../../canvas/strokeCore';
import type { InstrumentFactory, InstrumentInstance } from '../types';

export class PadFactory implements InstrumentFactory {
  getType() {
    return 'pad' as const;
  }

  create(brush: BrushConfig): InstrumentInstance {
    const synth = new Tone.PolySynth(Tone.Synth, {
      maxPolyphony: 8,
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.8,
        decay: 0.3,
        sustain: 0.7,
        release: 2.0,
      },
    } as any);

    const chorus = new Tone.Chorus({
      frequency: 1.5,
      delayTime: 3.5,
      depth: 0.7,
      type: 'sine',
      spread: 180,
    }).start();

    synth.connect(chorus);

    return {
      synth,
      output: chorus,
      chorus,
      dispose() {
        synth.dispose();
        chorus.dispose();
      },
    };
  }
}
