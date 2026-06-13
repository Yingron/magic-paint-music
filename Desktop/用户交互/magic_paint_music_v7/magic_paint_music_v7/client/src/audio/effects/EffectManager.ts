/**
 * 效果器管理器
 *
 * 统一管理全局音频效果器，提供参数控制接口
 */
import * as Tone from 'tone';
import type { EffectSettings } from '../types';

export class EffectManager {
  private reverb: Tone.Reverb;
  private delay: Tone.PingPongDelay;
  private distortion: Tone.Distortion;
  private settings: EffectSettings;

  constructor() {
    this.settings = {
      reverb: { decay: 2.4, wet: 0.3 },
      delay: { time: '4n', feedback: 0.3, wet: 0.25 },
      distortion: 0,
    };

    this.reverb = new Tone.Reverb({
      decay: this.settings.reverb.decay,
      preDelay: 0.1,
      wet: this.settings.reverb.wet,
    }).toDestination();

    this.delay = new Tone.PingPongDelay({
      delayTime: this.settings.delay.time,
      feedback: this.settings.delay.feedback,
      wet: this.settings.delay.wet,
    }).connect(this.reverb);

    this.distortion = new Tone.Distortion({
      distortion: this.settings.distortion,
      wet: 1,
    }).toDestination();
  }

  getOutput(): Tone.ToneAudioNode {
    return this.delay;
  }

  getDistortionOutput(): Tone.ToneAudioNode {
    return this.distortion;
  }

  setReverbParams(decay: number, wet: number): void {
    this.settings.reverb.decay = decay;
    this.settings.reverb.wet = wet;
    this.reverb.decay = decay;
    this.reverb.wet.value = wet;
  }

  setDelayParams(time: string, feedback: number, wet: number): void {
    this.settings.delay.time = time;
    this.settings.delay.feedback = feedback;
    this.settings.delay.wet = wet;
    this.delay.delayTime.value = time;
    this.delay.feedback.value = feedback;
    this.delay.wet.value = wet;
  }

  setDistortion(amount: number): void {
    this.settings.distortion = amount;
    this.distortion.distortion = amount;
  }

  getReverbParams(): { decay: number; wet: number } {
    return { ...this.settings.reverb };
  }

  getDelayParams(): { time: string; feedback: number; wet: number } {
    return { ...this.settings.delay };
  }

  getDistortionAmount(): number {
    return this.settings.distortion;
  }

  getSettings(): EffectSettings {
    return { ...this.settings };
  }

  dispose(): void {
    this.reverb.dispose();
    this.delay.dispose();
    this.distortion.dispose();
  }
}

export const effectManager = new EffectManager();
