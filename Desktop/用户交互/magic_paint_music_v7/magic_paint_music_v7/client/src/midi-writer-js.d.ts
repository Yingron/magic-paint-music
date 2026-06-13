declare module 'midi-writer-js' {
  export class Track {
    addTrackName(name: string): void;
    setInstrument(instrument: number): void;
    addEvent(event: NoteEvent): void;
  }

  export class NoteEvent {
    constructor(params: {
      pitch: string | string[];
      duration: string;
      velocity?: number;
      wait?: string;
    });
  }

  export class Writer {
    constructor(tracks: Track[]);
    dataUri(): string;
  }
}
