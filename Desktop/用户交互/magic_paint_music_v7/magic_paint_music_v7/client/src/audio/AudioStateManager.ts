/**
 * 音频状态管理器
 *
 * 统一管理音频引擎的全局状态，包括音量、静音、BPM、节拍器等
 */
import * as Tone from 'tone';
import type { AudioState, AudioEngineEvent } from './types';

export class AudioStateManager {
  private state: AudioState;
  private listeners: Set<(event: AudioEngineEvent) => void>;
  private metronome: Tone.Loop | null = null;
  private metronomeSynth: Tone.Synth | null = null;

  constructor() {
    this.state = {
      isReady: false,
      isMuted: false,
      volume: 0.85,
      bpm: 120,
      isMetronomeEnabled: false,
      harmonyMode: 'pentatonic',
      effectSettings: {
        reverb: { decay: 2.4, wet: 0.3 },
        delay: { time: '4n', feedback: 0.3, wet: 0.25 },
        distortion: 0,
      },
      preloadProgress: 0,
    };

    this.listeners = new Set();
  }

  getState(): Readonly<AudioState> {
    return { ...this.state };
  }

  subscribe(listener: (event: AudioEngineEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(event: AudioEngineEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error('[AudioStateManager] Listener error:', error);
      }
    }
  }

  setReady(value: boolean): void {
    this.state.isReady = value;
    this.notify({ type: 'ready' });
  }

  setMuted(value: boolean): void {
    this.state.isMuted = value;
    Tone.getDestination().volume.value = Tone.gainToDb(value ? 0 : this.state.volume);
    this.notify({ type: 'muted', value });
  }

  setVolume(value: number): void {
    this.state.volume = Math.max(0, Math.min(1, value));
    Tone.getDestination().volume.value = Tone.gainToDb(this.state.isMuted ? 0 : this.state.volume);
    this.notify({ type: 'volume', value: this.state.volume });
  }

  setBPM(value: number): void {
    this.state.bpm = Math.max(60, Math.min(180, value));
    Tone.Transport.bpm.value = this.state.bpm;

    if (this.metronome) {
      this.metronome.interval = `${60 / this.state.bpm}s`;
    }

    this.notify({ type: 'bpm', value: this.state.bpm });
  }

  setMetronomeEnabled(value: boolean): void {
    this.state.isMetronomeEnabled = value;

    if (value) {
      if (!this.metronomeSynth) {
        this.metronomeSynth = new Tone.Synth({
          oscillator: { type: 'sine' },
          envelope: {
            attack: 0.001,
            decay: 0.1,
            sustain: 0,
            release: 0.1,
          },
        });
        this.metronomeSynth.volume.value = Tone.gainToDb(0.3);
        this.metronomeSynth.toDestination();
      }

      if (!this.metronome) {
        this.metronome = new Tone.Loop(
          (time) => {
            if (this.state.isMetronomeEnabled && this.metronomeSynth) {
              this.metronomeSynth.triggerAttackRelease('C5', '32n', time);
            }
          },
          `${60 / this.state.bpm}s`
        );
      }

      this.metronome.start(0);
    } else {
      this.metronome?.stop();
    }
  }

  setHarmonyMode(value: string): void {
    this.state.harmonyMode = value;
  }

  setPreloadProgress(value: number): void {
    this.state.preloadProgress = value;
    this.notify({ type: 'preload', progress: value });
  }

  async ensureTransportStarted(): Promise<void> {
    if (Tone.Transport.state !== 'started') {
      Tone.Transport.bpm.value = this.state.bpm;
      Tone.Transport.seconds = 0;
      await Tone.Transport.start('+0.1');
    }
  }

  dispose(): void {
    this.metronome?.stop();
    this.metronome?.dispose();
    this.metronomeSynth?.dispose();
    this.listeners.clear();
  }
}

export const audioStateManager = new AudioStateManager();
