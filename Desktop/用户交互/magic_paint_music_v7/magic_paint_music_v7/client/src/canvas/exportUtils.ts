/**
 * 导出工具函数
 *
 * 提供 PNG 图片导出、MIDI 文件导出、音频录制功能
 */

import type * as PIXI from 'pixi.js';
import * as Tone from 'tone';
import type { StrokePayload } from '../../../shared/protocol';

/**
 * 将画布导出为 PNG 图片
 */
export async function exportCanvasToPNG(
  app: PIXI.Application,
  filename: string = 'magic-paint-canvas.png'
): Promise<void> {
  try {
    // 使用 Pixi 的 extract API 获取画布数据
    const canvas = app.renderer.extract.canvas(app.stage) as HTMLCanvasElement;
    const dataUrl = canvas.toDataURL('image/png');

    // 创建下载链接
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('导出 PNG 失败:', error);
    throw new Error('导出 PNG 失败');
  }
}

/**
 * 音高映射：将 Y 坐标映射到 MIDI 音符号
 * Y 坐标越小（越靠上），音高越高
 */
function mapYToMidiNote(y: number, canvasHeight: number): number {
  // 映射到 MIDI 音符范围 (C3=48 到 C6=84)
  const minNote = 48; // C3
  const maxNote = 84; // C6
  const normalizedY = Math.max(0, Math.min(1, y / canvasHeight));
  return Math.round(maxNote - normalizedY * (maxNote - minNote));
}

/**
 * 将速度/时长映射到 MIDI 时值
 */
function mapDurationToTicks(avgSpeed: number, stretchFactor: number): number {
  // 速度越快，时值越短
  // stretchFactor 拉伸时长
  const baseTicks = 480; // 四分音符
  const speedFactor = Math.max(0.25, Math.min(4, 1 / (avgSpeed * 0.01 + 0.5)));
  return Math.round(baseTicks * speedFactor * stretchFactor);
}

/**
 * 将线条数据导出为 MIDI 文件
 *
 * 每条线条对应一个轨道
 * Y 坐标映射为音高
 * stretchFactor 映射为时长
 * 形状映射为音符序列模式
 */
export async function exportToMIDI(
  strokes: StrokePayload[],
  canvasWidth: number,
  canvasHeight: number,
  filename: string = 'magic-paint-music.mid'
): Promise<void> {
  try {
    // 动态导入 midi-writer-js
    const MidiWriter = await import('midi-writer-js');

    const tracks: InstanceType<typeof MidiWriter.Track>[] = [];

    for (const stroke of strokes) {
      const track = new MidiWriter.Track();

      // 设置轨道名称
      track.addTrackName(`Stroke ${stroke.id.slice(0, 8)}`);

      // 根据形状生成音符序列
      const notes = generateNotesFromStroke(stroke, canvasWidth, canvasHeight);

      for (const note of notes) {
        const noteEvent = new MidiWriter.NoteEvent({
          pitch: note.pitch,
          duration: note.duration,
          velocity: note.velocity,
          wait: note.wait,
        });
        track.addEvent(noteEvent);
      }

      tracks.push(track);
    }

    // 如果没有线条，创建一个空轨道
    if (tracks.length === 0) {
      const emptyTrack = new MidiWriter.Track();
      emptyTrack.addTrackName('Empty');
      tracks.push(emptyTrack);
    }

    // 写入 MIDI 文件
    const writer = new MidiWriter.Writer(tracks);
    const dataUri = writer.dataUri();

    // 创建下载链接
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (error) {
    console.error('导出 MIDI 失败:', error);
    throw new Error('导出 MIDI 失败');
  }
}

/**
 * 从线条生成音符序列
 */
function generateNotesFromStroke(
  stroke: StrokePayload,
  canvasWidth: number,
  canvasHeight: number
): Array<{ pitch: string; duration: string; velocity: number; wait: string }> {
  const notes: Array<{ pitch: string; duration: string; velocity: number; wait: string }> = [];

  // 获取世界坐标点
  const points = stroke.localPoints.map((p) => ({
    x: p.x + stroke.worldX,
    y: p.y + stroke.worldY,
  }));

  if (points.length === 0) return notes;

  // 根据形状生成不同的音符模式
  switch (stroke.shape) {
    case 'line':
      // 线条：生成渐变音符序列
      notes.push(...generateLineNotes(points, stroke, canvasHeight));
      break;
    case 'circle':
      // 圆形：生成循环音符
      notes.push(...generateCircleNotes(points, stroke, canvasHeight));
      break;
    case 'dot':
      // 点：单个音符
      notes.push(...generateDotNotes(points, stroke, canvasHeight));
      break;
    case 'free':
      // 自由形状：按点生成音符
      notes.push(...generateLineNotes(points, stroke, canvasHeight));
      break;
    default:
      // 默认：按点生成音符
      notes.push(...generateLineNotes(points, stroke, canvasHeight));
  }

  return notes;
}

/**
 * 线条音符生成
 */
function generateLineNotes(
  points: Array<{ x: number; y: number }>,
  stroke: StrokePayload,
  canvasHeight: number
): Array<{ pitch: string; duration: string; velocity: number; wait: string }> {
  const notes: Array<{ pitch: string; duration: string; velocity: number; wait: string }> = [];

  // 采样关键点
  const sampleCount = Math.min(points.length, Math.max(2, Math.floor(points.length / 10)));
  const step = Math.max(1, Math.floor(points.length / sampleCount));

  for (let i = 0; i < points.length; i += step) {
    const point = points[i];
    const midiNote = mapYToMidiNote(point.y, canvasHeight);
    const duration = mapDurationToTicks(stroke.avgSpeed || 1, stroke.stretchFactor);

    notes.push({
      pitch: midiToNoteName(midiNote),
      duration: `T${duration}`,
      velocity: 80,
      wait: i === 0 ? 'T0' : `T${Math.floor(duration * 0.1)}`,
    });
  }

  return notes;
}

/**
 * 圆形音符生成
 */
function generateCircleNotes(
  points: Array<{ x: number; y: number }>,
  stroke: StrokePayload,
  canvasHeight: number
): Array<{ pitch: string; duration: string; velocity: number; wait: string }> {
  const notes: Array<{ pitch: string; duration: string; velocity: number; wait: string }> = [];

  // 圆形：生成循环的音符序列
  const centerY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  const baseNote = mapYToMidiNote(centerY, canvasHeight);
  const duration = mapDurationToTicks(stroke.avgSpeed || 1, stroke.stretchFactor);

  // 生成大三和弦
  const chordNotes = [baseNote, baseNote + 4, baseNote + 7];

  for (let i = 0; i < chordNotes.length; i++) {
    notes.push({
      pitch: midiToNoteName(chordNotes[i]),
      duration: `T${duration}`,
      velocity: 70,
      wait: i === 0 ? 'T0' : `T${Math.floor(duration * 0.5)}`,
    });
  }

  return notes;
}

/**
 * 点音符生成
 */
function generateDotNotes(
  points: Array<{ x: number; y: number }>,
  stroke: StrokePayload,
  canvasHeight: number
): Array<{ pitch: string; duration: string; velocity: number; wait: string }> {
  const notes: Array<{ pitch: string; duration: string; velocity: number; wait: string }> = [];

  if (points.length === 0) return notes;

  // 点：生成单个音符
  const point = points[0];
  const midiNote = mapYToMidiNote(point.y, canvasHeight);
  const duration = mapDurationToTicks(stroke.avgSpeed || 1, stroke.stretchFactor);

  notes.push({
    pitch: midiToNoteName(midiNote),
    duration: `T${duration}`,
    velocity: 90,
    wait: 'T0',
  });

  return notes;
}

/**
 * MIDI 音符号转换为音符名称
 */
function midiToNoteName(midi: number): string {
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const octave = Math.floor(midi / 12) - 1;
  const noteName = noteNames[midi % 12];
  return `${noteName}${octave}`;
}

/**
 * 音频录制器类
 * 使用 Tone.js 的 Recorder 进行音频录制
 */
export class AudioRecorder {
  private recorder: Tone.Recorder | null = null;
  private isRecording = false;

  /**
   * 开始录制
   */
  async start(): Promise<void> {
    try {
      if (this.isRecording) {
        console.warn('已经在录制中');
        return;
      }

      // 创建录制器并连接到主输出
      this.recorder = new Tone.Recorder();
      Tone.Destination.connect(this.recorder);
      await this.recorder.start();
      this.isRecording = true;

      console.log('开始录制音频');
    } catch (error) {
      console.error('启动录制失败:', error);
      throw new Error('启动录制失败');
    }
  }

  /**
   * 停止录制并下载音频文件
   */
  async stop(filename: string = 'magic-paint-audio.wav'): Promise<void> {
    try {
      if (!this.recorder || !this.isRecording) {
        console.warn('没有正在进行的录制');
        return;
      }

      // 停止录制并获取音频数据
      const recording = await this.recorder.stop();
      this.isRecording = false;

      // 创建下载链接
      const url = URL.createObjectURL(recording);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // 清理资源
      URL.revokeObjectURL(url);
      this.recorder.dispose();
      this.recorder = null;

      console.log('录制完成，已下载');
    } catch (error) {
      console.error('停止录制失败:', error);
      throw new Error('停止录制失败');
    }
  }

  /**
   * 是否正在录制
   */
  getIsRecording(): boolean {
    return this.isRecording;
  }

  /**
   * 清理资源
   */
  dispose(): void {
    if (this.recorder) {
      this.recorder.dispose();
      this.recorder = null;
    }
    this.isRecording = false;
  }
}

/**
 * 创建音频录制器实例
 */
export function createAudioRecorder(): AudioRecorder {
  return new AudioRecorder();
}
