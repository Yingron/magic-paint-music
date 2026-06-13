/**
 * 涂鸦交响团 — 笔触几何、形状识别、Pixi 渲染（音频见 audio/）
 */
import * as PIXI from 'pixi.js';
import type {
  BrushId,
  StrokeShape,
  TimedPoint as SharedTimedPoint,
} from '../../../shared/protocol';
import type { StrokeAudio } from '../audio/audioEngine';
import { generateMelody } from '../audio/scaleQuantizer';

export type { BrushId, StrokeShape };
export type NoteDuration = '16n' | '8n' | '4n';
export type HandleKind =
  | 'move'
  | 'rotate'
  | 'stretch-start'
  | 'stretch-end'
  | 'drag-shape'
  | 'resize-nw'
  | 'resize-ne'
  | 'resize-sw'
  | 'resize-se'
  | null;
export type TimedPoint = SharedTimedPoint;
export type { StrokeAudio };

export type InstrumentType = 'piano' | 'guitar' | 'drums' | 'bass' | 'lead' | 'pad' | 'percussion';

export interface BrushConfig {
  id: BrushId;
  label: string;
  icon: string;
  color: number;
  hex: string;
  instrument: InstrumentType;
}

export type AudioState = 'active' | 'sleeping';

export interface StrokeRecord {
  id: string;
  userId: string;
  accentColor: number;
  brush: BrushConfig;
  shape: StrokeShape;
  localPoints: TimedPoint[];
  worldX: number;
  worldY: number;
  rotation: number;
  stretchFactor: number;
  pathLength: number;
  strokeWidth: number;
  zIndex: number;
  container: PIXI.Container;
  lineGfx: PIXI.Graphics;
  glowGfx: PIXI.Graphics;
  flowProgress: number;
  audio: StrokeAudio | null;
  pathDirectionSemitones?: number;
  avgSpeed?: number;
  // 内存管理相关
  lastActiveTime: number; // 最后活跃时间（播放或交互）
  audioState: AudioState; // 音频状态
}

export interface StrokePayload {
  id: string;
  userId: string;
  brushId: BrushId;
  shape: StrokeShape;
  localPoints: TimedPoint[];
  worldX: number;
  worldY: number;
  rotation: number;
  stretchFactor: number;
  pathLength: number;
  avgSpeed: number;
  strokeWidth: number;
  zIndex: number;
  createdAt: number;
  accentColor?: string;
  notes: string[];
  pathDirectionSemitones: number;
}

export interface TransformPayload {
  strokeId: string;
  worldX: number;
  worldY: number;
  rotation: number;
  stretchFactor: number;
  shape: StrokeShape;
  timestamp: number;
}

export const BRUSHES: BrushConfig[] = [
  { id: 'blue', label: '钢琴', icon: '🎹', color: 0x3b82f6, hex: '#3b82f6', instrument: 'piano' },
  {
    id: 'orange',
    label: '吉他',
    icon: '🎸',
    color: 0xf97316,
    hex: '#f97316',
    instrument: 'guitar',
  },
  { id: 'green', label: '鼓组', icon: '🥁', color: 0x22c55e, hex: '#22c55e', instrument: 'drums' },
  { id: 'red', label: '贝斯', icon: '🎸', color: 0xef4444, hex: '#ef4444', instrument: 'bass' },
  {
    id: 'purple',
    label: '合成器',
    icon: '🎛️',
    color: 0xa855f7,
    hex: '#a855f7',
    instrument: 'lead',
  },
  { id: 'cyan', label: '弦乐', icon: '🎻', color: 0x06b6d4, hex: '#06b6d4', instrument: 'pad' },
  {
    id: 'yellow',
    label: '打击乐',
    icon: '🪘',
    color: 0xeab308,
    hex: '#eab308',
    instrument: 'percussion',
  },
];

export const MAX_STROKE_POINTS = 2000;
export const MAX_STROKES = 50; // 最大线条数量限制，防止音频资源耗尽
export const MOVE_THROTTLE_MS = 16;

export function getBrushById(id: BrushId): BrushConfig {
  return BRUSHES.find((b) => b.id === id) ?? BRUSHES[0];
}

export function hexToNumber(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function pathLength(points: TimedPoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += dist(points[i - 1], points[i]);
  return len;
}

export function centroid(points: TimedPoint[]): { x: number; y: number } {
  if (points.length === 0) {
    return { x: 0, y: 0 };
  }
  const n = points.length;
  return {
    x: points.reduce((s, p) => s + p.x, 0) / n,
    y: points.reduce((s, p) => s + p.y, 0) / n,
  };
}

function pointLineDistance(p: TimedPoint, a: TimedPoint, b: TimedPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function detectShape(points: TimedPoint[]): StrokeShape {
  if (points.length === 0) return 'dot';
  if (points.length < 2) return 'dot';
  
  const duration = points[points.length - 1].t - points[0].t;
  if (points.length < 5 && duration < 200) return 'dot';

  const plen = pathLength(points);
  if (plen < 24) return 'line';

  const chord = dist(points[0], points[points.length - 1]);
  const c = centroid(points);
  const radii = points.map((p) => dist(p, c));
  const avgR = radii.reduce((a, b) => a + b, 0) / radii.length;
  const variance = radii.reduce((s, r) => s + (r - avgR) ** 2, 0) / radii.length;
  const cv = Math.sqrt(variance) / (avgR || 1);

  const isClosed = chord / plen < 0.16 && avgR > 10;
  const isCircle = isClosed && cv < 0.44;
  if (isCircle) return 'circle';

  let maxDev = 0;
  for (const p of points) {
    maxDev = Math.max(maxDev, pointLineDistance(p, points[0], points[points.length - 1]));
  }
  if (maxDev < plen * 0.18) return 'line';

  return 'free';
}

export function computeAvgSpeed(points: TimedPoint[]): number {
  let totalSpeed = 0;
  let speedCount = 0;
  for (let i = 1; i < points.length; i++) {
    const dt = points[i].t - points[i - 1].t;
    if (dt > 0) {
      totalSpeed += dist(points[i - 1], points[i]) / dt;
      speedCount++;
    }
  }
  return speedCount ? totalSpeed / speedCount : 0.3;
}

export function samplePointAt(points: TimedPoint[], t: number): { x: number; y: number } {
  const total = pathLength(points);
  if (total < 1 || points.length < 2) return points[0] ?? { x: 0, y: 0 };
  const target = t * total;
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = dist(points[i - 1], points[i]);
    if (acc + seg >= target) {
      const ratio = (target - acc) / (seg || 1);
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * ratio,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * ratio,
      };
    }
    acc += seg;
  }
  return points[points.length - 1];
}

export function worldPoints(stroke: StrokeRecord): TimedPoint[] {
  const cos = Math.cos(stroke.rotation);
  const sin = Math.sin(stroke.rotation);
  const s = stroke.stretchFactor;
  return stroke.localPoints.map((p) => ({
    x: stroke.worldX + (p.x * s * cos - p.y * sin),
    y: stroke.worldY + (p.x * s * sin + p.y * cos),
    t: p.t,
  }));
}

export function toLocalPoints(points: TimedPoint[], cx: number, cy: number): TimedPoint[] {
  return points.map((p) => ({ x: p.x - cx, y: p.y - cy, t: p.t }));
}

function noteRangeForBrush(brush: BrushConfig): [number, number] {
  switch (brush.instrument) {
    case 'piano':
      return [4, 6];
    case 'bass':
      return [2, 3];
    case 'guitar':
      return [2, 4];
    case 'lead':
      return [4, 6];
    case 'pad':
      return [3, 5];
    case 'percussion':
      return [3, 5];
    default:
      return [3, 5];
  }
}

function computeStrokeDirectionBias(points: TimedPoint[]): number {
  if (points.length < 2) return 0;
  let sumDy = 0;
  for (let i = 1; i < points.length; i++) {
    sumDy += points[i - 1].y - points[i].y;
  }
  const avgDy = sumDy / (points.length - 1);
  return Math.max(-1, Math.min(1, avgDy / 80));
}

export function strokeToPayload(record: StrokeRecord, avgSpeed?: number): StrokePayload {
  const [oMin, oMax] = noteRangeForBrush(record.brush);
  const directionBias = computeStrokeDirectionBias(record.localPoints);
  const pathDirectionSemitones = record.pathDirectionSemitones ?? Math.round(directionBias * 3);
  const noteCount = Math.max(
    4,
    Math.min(
      12,
      Math.floor(record.pathLength / 30) +
        (record.shape === 'circle' ? 5 : record.shape === 'line' ? 4 : 3)
    )
  );

  const notes =
    record.audio?.notes ??
    generateMelody(
      noteCount,
      oMin,
      oMax,
      record.brush.instrument === 'drums',
      directionBias,
      record.brush.instrument
    );

  // 使用保存的 avgSpeed，如果没有则使用传入的参数
  const finalAvgSpeed = record.avgSpeed ?? avgSpeed ?? 0.3;

  console.log(
    '[strokeToPayload] avgSpeed:',
    finalAvgSpeed,
    'pathDirectionSemitones:',
    pathDirectionSemitones,
    'notes:',
    notes.slice(0, 3)
  );

  return {
    id: record.id,
    userId: record.userId,
    brushId: record.brush.id,
    shape: record.shape,
    localPoints: record.localPoints,
    worldX: record.worldX,
    worldY: record.worldY,
    rotation: record.rotation,
    stretchFactor: record.stretchFactor,
    pathLength: record.pathLength,
    avgSpeed: finalAvgSpeed,
    strokeWidth: record.strokeWidth,
    zIndex: record.zIndex,
    createdAt: Date.now(),
    notes,
    pathDirectionSemitones,
  };
}

export function drawStrokeLine(
  gfx: PIXI.Graphics,
  points: TimedPoint[],
  color: number,
  width = 3,
  accentColor?: number
): void {
  gfx.clear();
  const glow = accentColor ?? color;
  if (points.length < 2) {
    gfx.beginFill(color, 0.9);
    gfx.drawCircle(points[0]?.x ?? 0, points[0]?.y ?? 0, width * 1.2);
    gfx.endFill();
    if (accentColor) {
      gfx.lineStyle({ width: 2, color: glow, alpha: 0.5 });
      gfx.drawCircle(points[0]?.x ?? 0, points[0]?.y ?? 0, width * 2);
    }
    return;
  }
  if (accentColor) {
    gfx.lineStyle({
      width: width + 4,
      color: glow,
      alpha: 0.25,
      cap: PIXI.LINE_CAP.ROUND,
      join: PIXI.LINE_JOIN.ROUND,
    });
    gfx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) gfx.lineTo(points[i].x, points[i].y);
  }
  gfx.lineStyle({
    width,
    color,
    alpha: 0.92,
    cap: PIXI.LINE_CAP.ROUND,
    join: PIXI.LINE_JOIN.ROUND,
  });
  gfx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) gfx.lineTo(points[i].x, points[i].y);
}

export function updateGlow(
  glow: PIXI.Graphics | null | undefined,
  points: TimedPoint[],
  progress: number,
  color: number
): void {
  if (!glow || glow.destroyed) return;
  glow.clear();
  if (points.length < 1) return;
  const pos = samplePointAt(points, progress % 1);
  glow.beginFill(0xffffff, 0.95);
  glow.drawCircle(pos.x, pos.y, 7);
  glow.endFill();
  glow.beginFill(color, 0.35);
  glow.drawCircle(pos.x, pos.y, 12);
  glow.endFill();
}

export function redrawStrokeContainer(stroke: StrokeRecord): void {
  const pts = stroke.localPoints.map((p) => ({
    x: p.x * stroke.stretchFactor,
    y: p.y,
    t: p.t,
  }));
  drawStrokeLine(stroke.lineGfx, pts, stroke.brush.color, stroke.strokeWidth, stroke.accentColor);
  stroke.container.rotation = stroke.rotation;
  stroke.container.position.set(stroke.worldX, stroke.worldY);
}

// 音频 API 重导出
export {
  applyAudioParams,
  cloneStrokeMelody,
  createInstrument,
  createStrokeAudio,
  disposeAudio,
  ensureAudioStarted,
  setHarmonyMode,
  getHarmonyMode,
  setMasterVolume,
  setMuted,
  isMuted,
  speedToDuration,
  speedToVelocity,
  triggerNote,
  // 新增导出
  setGlobalBPM,
  getGlobalBPM,
  setMetronomeEnabled,
  isMetronomeEnabled,
  setReverbParams,
  getReverbParams,
  setDelayParams,
  getDelayParams,
  setDistortion,
  getDistortionAmount,
} from '../audio/audioEngine';
export type { HarmonyMode } from '../audio/audioEngine';

// 音阶 API
export { setCustomScale, getCustomScale } from '../audio/scaleQuantizer';
