/**
 * Pixi 画布 + 绘画/交互逻辑 Hook（单人 & 多人复用）
 */
import { useCallback, useEffect, useRef } from 'react';
import type * as Tone from 'tone';
import * as PIXI from 'pixi.js';
import {
  type BrushConfig,
  type HandleKind,
  type StrokePayload,
  type StrokeRecord,
  type TimedPoint,
  type TransformPayload,
  MOVE_THROTTLE_MS,
  MAX_STROKE_POINTS,
  MAX_STROKES,
  applyAudioParams,
  centroid,
  computeAvgSpeed,
  createInstrument,
  createStrokeAudio,
  detectShape,
  disposeAudio,
  dist,
  drawStrokeLine,
  ensureAudioStarted,
  getBrushById,
  hexToNumber,
  pathLength,
  redrawStrokeContainer,
  speedToDuration,
  speedToVelocity,
  strokeToPayload,
  toLocalPoints,
  triggerNote,
  updateGlow,
  worldPoints,
} from './strokeCore';
import type { HistoryManager } from './history';
import { createHistoryManager } from './history';
import { exportCanvasToPNG, exportToMIDI } from './exportUtils';
import { optimizeRendering, separateStrokesByViewport, RENDER_CONFIG } from './renderOptimizer';
import {
  performMemoryCleanup,
  updateActiveTime,
  stopAllAudio,
  cleanupAllAudio,
  MEMORY_CONFIG,
} from './memoryManager';
import type { DeleteStrokePayload, HistoryAction } from '../../../shared/protocol';

export interface PaintCanvasApi {
  clearCanvas: () => void;
  addRemoteStroke: (data: StrokePayload, accentColor?: number) => void;
  applyRemoteTransform: (data: TransformPayload) => void;
  syncStrokes: (strokes: StrokePayload[], userColors?: Map<string, string>) => void;
  beginRemoteStroke: (
    strokeId: string,
    brushId: StrokePayload['brushId'],
    accentColor: number,
    strokeWidth: number
  ) => void;
  appendRemoteStroke: (strokeId: string, points: TimedPoint[]) => void;
  endRemoteStroke: (data: StrokePayload, accentColor?: number) => void;
  cancelRemoteStroke: (strokeId: string) => void;
  /** 删除线条（本地） */
  deleteStroke: (strokeId: string) => StrokePayload | null;
  /** 删除远端线条 */
  deleteRemoteStroke: (strokeId: string) => void;
  /** 撤销操作 */
  undo: () => HistoryAction | null;
  /** 重做操作 */
  redo: () => HistoryAction | null;
  /** 是否可撤销 */
  canUndo: () => boolean;
  /** 是否可重做 */
  canRedo: () => boolean;
  /** 获取选中的线条ID */
  getSelectedId: () => string | null;
  /** 获取线条数据（用于历史记录） */
  getStrokePayload: (strokeId: string) => StrokePayload | null;
  /** 导出画布为 PNG 图片 */
  exportPNG: (filename?: string) => Promise<void>;
  /** 导出为 MIDI 文件 */
  exportMIDI: (filename?: string) => Promise<void>;
  /** 停止所有音频播放 */
  stopAllAudio: () => void;
  /** 获取所有线条数据 */
  getAllStrokes: () => StrokePayload[];
  /** 获取画布尺寸 */
  getCanvasSize: () => { width: number; height: number };
}

export interface UsePaintCanvasOptions {
  paintingEnabled?: boolean;
  readOnly?: boolean;
  userId?: string;
  accentColor?: number;
  strokeWidth?: number;
  onStrokeStart?: (payload: {
    strokeId: string;
    brushId: StrokePayload['brushId'];
    strokeWidth: number;
    point: TimedPoint;
    timestamp: number;
  }) => void;
  onStrokeMove?: (payload: { strokeId: string; points: TimedPoint[]; timestamp: number }) => void;
  onStrokeComplete?: (payload: StrokePayload) => void;
  onTransformEnd?: (payload: TransformPayload) => void;
  onSelectedIdChange?: (id: string | null) => void;
  /** 删除线条回调（用于广播到其他用户） */
  onStrokeDelete?: (payload: DeleteStrokePayload, deletedStroke: StrokePayload) => void;
  /** 撤销/重做状态变化回调 */
  onHistoryStateChange?: (canUndo: boolean, canRedo: boolean) => void;
}

interface RemotePreview {
  strokeId: string;
  brush: BrushConfig;
  accentColor: number;
  strokeWidth: number;
  points: TimedPoint[];
  gfx: PIXI.Graphics;
}

function pointLineDistance(p: TimedPoint, a: TimedPoint, b: TimedPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function usePaintCanvas(
  hostRef: React.RefObject<HTMLDivElement | null>,
  activeBrush: BrushConfig,
  options: UsePaintCanvasOptions = {}
) {
  const strokesRef = useRef<StrokeRecord[]>([]);
  const layerRef = useRef<PIXI.Container | null>(null);
  const staticLayerRef = useRef<PIXI.Container | null>(null); // 静态线条层（合并后的线条）
  const previewLayerRef = useRef<PIXI.Container | null>(null);
  const liveGfxRef = useRef<PIXI.Graphics | null>(null);
  const handleGfxRef = useRef<PIXI.Graphics | null>(null);
  const drawingRef = useRef<TimedPoint[]>([]);
  const currentStrokeIdRef = useRef<string | null>(null);
  const isDrawingRef = useRef(false);
  const lastNoteTimeRef = useRef(0);
  const lastMoveEmitRef = useRef(0);
  const pendingMovePointsRef = useRef<TimedPoint[]>([]);
  const liveSynthRef = useRef<{
    synth: Tone.ToneAudioNode;
    filter?: Tone.Filter;
    chorus?: Tone.Chorus;
  } | null>(null);
  const rafRef = useRef(0);
  const zCounterRef = useRef(0);
  const selectedIdRef = useRef<string | null>(null);
  const remotePreviewsRef = useRef<Map<string, RemotePreview>>(new Map());
  /** 历史记录管理器 */
  const historyRef = useRef<HistoryManager | null>(null);
  /** Pixi Application 实例（用于导出） */
  const appRef = useRef<PIXI.Application | null>(null);
  /** 渲染优化相关 */
  const viewportRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const lastOptimizationTimeRef = useRef(0);
  const interactionRef = useRef({
    kind: null as HandleKind,
    strokeId: null as string | null,
    startX: 0,
    startY: 0,
    startRotation: 0,
    startStretch: 1,
    startWorldX: 0,
    startWorldY: 0,
    startPitchOffset: 0,
    startPlayheadOffset: 0,
    startWorldPoints: [] as TimedPoint[],
    startBBox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    dragPointIndex: -1,
  });

  const activeBrushRef = useRef(activeBrush);
  activeBrushRef.current = activeBrush;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  // 初始化历史记录管理器
  if (!historyRef.current) {
    historyRef.current = createHistoryManager(options.userId || 'local');
  }
  // 更新用户ID
  historyRef.current.setUserId(options.userId || 'local');

  const ensureAudio = useCallback(async () => {
    await ensureAudioStarted();
  }, []);

  const clearCanvas = useCallback(() => {
    for (const s of strokesRef.current) {
      disposeAudio(s.audio);
      s.container.destroy({ children: true });
    }
    strokesRef.current = [];
    liveGfxRef.current?.clear();
    handleGfxRef.current?.clear();
    for (const preview of remotePreviewsRef.current.values()) {
      preview.gfx.destroy();
    }
    remotePreviewsRef.current.clear();
    selectedIdRef.current = null;
    optionsRef.current.onSelectedIdChange?.(null);
    // 清空历史记录
    historyRef.current?.clear();
    optionsRef.current.onHistoryStateChange?.(false, false);
  }, []);

  /**
   * 检查并移除超出限制的最早线条
   * 防止音频资源耗尽导致声音消失
   */
  const pruneOldStrokes = useCallback(() => {
    while (strokesRef.current.length >= MAX_STROKES) {
      const oldest = strokesRef.current[0];
      disposeAudio(oldest.audio);
      oldest.container.destroy({ children: true });
      strokesRef.current.shift();
      // 如果移除的是当前选中的线条，清除选中状态
      if (selectedIdRef.current === oldest.id) {
        selectedIdRef.current = null;
        optionsRef.current.onSelectedIdChange?.(null);
      }
    }
  }, []);

  /**
   * 删除线条（本地操作）
   * 返回被删除的线条数据，用于历史记录和广播
   */
  const deleteStroke = useCallback((strokeId: string): StrokePayload | null => {
    const index = strokesRef.current.findIndex((s) => s.id === strokeId);
    if (index < 0) return null;

    const stroke = strokesRef.current[index];
    const payload = strokeToPayload(stroke);

    // 销毁音频和容器
    disposeAudio(stroke.audio);
    stroke.container.destroy({ children: true });

    // 从数组中移除
    strokesRef.current.splice(index, 1);

    // 清除选中状态
    if (selectedIdRef.current === strokeId) {
      selectedIdRef.current = null;
      optionsRef.current.onSelectedIdChange?.(null);
    }

    // 推入历史记录
    historyRef.current?.pushStrokeDelete(payload);
    optionsRef.current.onHistoryStateChange?.(
      historyRef.current?.canUndo() ?? false,
      historyRef.current?.canRedo() ?? false
    );

    return payload;
  }, []);

  /**
   * 删除远端线条（收到其他用户的删除消息）
   */
  const deleteRemoteStroke = useCallback((strokeId: string) => {
    const index = strokesRef.current.findIndex((s) => s.id === strokeId);
    if (index < 0) return;

    const stroke = strokesRef.current[index];

    // 销毁音频和容器
    disposeAudio(stroke.audio);
    stroke.container.destroy({ children: true });

    // 从数组中移除
    strokesRef.current.splice(index, 1);

    // 清除选中状态
    if (selectedIdRef.current === strokeId) {
      selectedIdRef.current = null;
      optionsRef.current.onSelectedIdChange?.(null);
    }
  }, []);

  /**
   * 撤销操作
   */
  const undo = useCallback((): HistoryAction | null => {
    const action = historyRef.current?.undo();
    if (!action) return null;

    // 执行反向操作
    executeHistoryAction(action, false);

    // 更新状态
    optionsRef.current.onHistoryStateChange?.(
      historyRef.current?.canUndo() ?? false,
      historyRef.current?.canRedo() ?? false
    );

    return action;
  }, []);

  /**
   * 重做操作
   */
  const redo = useCallback((): HistoryAction | null => {
    const action = historyRef.current?.redo();
    if (!action) return null;

    // 执行操作
    executeHistoryAction(action, true);

    // 更新状态
    optionsRef.current.onHistoryStateChange?.(
      historyRef.current?.canUndo() ?? false,
      historyRef.current?.canRedo() ?? false
    );

    return action;
  }, []);

  /**
   * 检查是否可撤销
   */
  const canUndo = useCallback(() => historyRef.current?.canUndo() ?? false, []);

  /**
   * 检查是否可重做
   */
  const canRedo = useCallback(() => historyRef.current?.canRedo() ?? false, []);

  /**
   * 获取选中的线条ID
   */
  const getSelectedId = useCallback(() => selectedIdRef.current, []);

  /**
   * 获取线条数据（用于历史记录）
   */
  const getStrokePayload = useCallback((strokeId: string): StrokePayload | null => {
    const stroke = strokesRef.current.find((s) => s.id === strokeId);
    if (!stroke) return null;
    return strokeToPayload(stroke);
  }, []);

  const buildStrokeRecord = useCallback(
    (data: StrokePayload, accentColor?: number): StrokeRecord => {
      const container = new PIXI.Container();
      const lineGfx = new PIXI.Graphics();
      const glowGfx = new PIXI.Graphics();
      container.addChild(lineGfx, glowGfx);
      layerRef.current?.addChild(container);

      const accent = accentColor ?? hexToNumber(data.accentColor ?? '#ffffff');
      const record: StrokeRecord = {
        id: data.id,
        userId: data.userId,
        accentColor: accent,
        brush: getBrushById(data.brushId),
        shape: data.shape,
        localPoints: data.localPoints,
        worldX: data.worldX,
        worldY: data.worldY,
        rotation: data.rotation,
        stretchFactor: data.stretchFactor,
        pathLength: data.pathLength,
        strokeWidth: data.strokeWidth,
        zIndex: data.zIndex,
        container,
        lineGfx,
        glowGfx,
        flowProgress: 0,
        audio: null,
        pathDirectionSemitones: data.pathDirectionSemitones,
        avgSpeed: data.avgSpeed,
        // 内存管理字段
        lastActiveTime: Date.now(),
        audioState: 'active',
      };

      redrawStrokeContainer(record);
      console.log(
        '[buildStrokeRecord] data.avgSpeed:',
        data.avgSpeed,
        'data.pathDirectionSemitones:',
        data.pathDirectionSemitones,
        'data.stretchFactor:',
        data.stretchFactor
      );
      createStrokeAudio(record, data.avgSpeed, data.notes);
      if (record.audio) {
        // 确保 stretchFactor 是有效的正数
        const validStretchFactor =
          isFinite(data.stretchFactor) && data.stretchFactor > 0 ? data.stretchFactor : 1;
        record.audio.stretchFactor = validStretchFactor;
        record.audio.rotationSemitones =
          record.brush.instrument === 'drums'
            ? 0
            : Math.round((data.rotation * 180) / Math.PI / 10);
        record.audio.pan = Math.max(-1, Math.min(1, data.rotation / Math.PI));
        // 不调用 applyAudioParams，避免修改 interval
      }
      return record;
    },
    []
  );

  const addRemoteStroke = useCallback(
    (data: StrokePayload, accentColor?: number) => {
      if (strokesRef.current.some((s) => s.id === data.id)) return;
      if (!layerRef.current) return;
      pruneOldStrokes(); // 检查并移除超出限制的线条
      const record = buildStrokeRecord(data, accentColor);
      strokesRef.current.push(record);
    },
    [buildStrokeRecord, pruneOldStrokes]
  );

  const applyRemoteTransform = useCallback((data: TransformPayload) => {
    const stroke = strokesRef.current.find((s) => s.id === data.strokeId);
    if (!stroke) return;

    const shapeChanged = data.shape !== undefined && data.shape !== stroke.shape;
    stroke.worldX = data.worldX;
    stroke.worldY = data.worldY;
    stroke.rotation = data.rotation;
    stroke.stretchFactor = data.stretchFactor;
    if (data.shape !== undefined) stroke.shape = data.shape;

    if (stroke.audio) {
      if (shapeChanged) {
        const seedNotes = stroke.audio.notes;
        disposeAudio(stroke.audio);
        createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)), seedNotes);
      }
      if (stroke.audio) {
        stroke.audio.stretchFactor = data.stretchFactor;
        stroke.audio.rotationSemitones =
          stroke.brush.instrument === 'drums'
            ? 0
            : Math.round((data.rotation * 180) / Math.PI / 10);
        stroke.audio.pan = Math.max(-1, Math.min(1, data.rotation / Math.PI));
        applyAudioParams(stroke);
      }
    }
    redrawStrokeContainer(stroke);
  }, []);

  /**
   * 执行历史操作（内部方法）
   */
  const executeHistoryAction = useCallback(
    (action: HistoryAction, isRedo: boolean) => {
      switch (action.type) {
        case 'stroke_add':
          // 添加线条
          if (action.stroke) {
            addRemoteStroke(action.stroke);
          }
          break;
        case 'stroke_delete':
          // 删除线条
          if (action.strokeId) {
            const index = strokesRef.current.findIndex((s) => s.id === action.strokeId);
            if (index >= 0) {
              const stroke = strokesRef.current[index];
              disposeAudio(stroke.audio);
              stroke.container.destroy({ children: true });
              strokesRef.current.splice(index, 1);
              if (selectedIdRef.current === action.strokeId) {
                selectedIdRef.current = null;
                optionsRef.current.onSelectedIdChange?.(null);
              }
            }
          }
          break;
        case 'stroke_transform':
          // 变换线条
          if (action.strokeId && action.after) {
            const stroke = strokesRef.current.find((s) => s.id === action.strokeId);
            if (stroke) {
              stroke.worldX = action.after.worldX ?? stroke.worldX;
              stroke.worldY = action.after.worldY ?? stroke.worldY;
              stroke.rotation = action.after.rotation ?? stroke.rotation;
              stroke.stretchFactor = action.after.stretchFactor ?? stroke.stretchFactor;
              if (stroke.audio) {
                stroke.audio.stretchFactor = stroke.stretchFactor;
                stroke.audio.rotationSemitones =
                  stroke.brush.instrument === 'drums'
                    ? 0
                    : Math.round((stroke.rotation * 180) / Math.PI / 10);
                stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
                applyAudioParams(stroke);
              }
              redrawStrokeContainer(stroke);
            }
          }
          break;
      }
    },
    [addRemoteStroke]
  );

  const syncStrokes = useCallback(
    (strokes: StrokePayload[], userColors?: Map<string, string>) => {
      clearCanvas();
      for (const data of strokes) {
        const color = userColors?.get(data.userId);
        addRemoteStroke(data, color ? hexToNumber(color) : undefined);
      }
    },
    [clearCanvas, addRemoteStroke]
  );

  const beginRemoteStroke = useCallback(
    (
      strokeId: string,
      brushId: StrokePayload['brushId'],
      accentColor: number,
      strokeWidth: number
    ) => {
      const layer = previewLayerRef.current;
      if (!layer || remotePreviewsRef.current.has(strokeId)) return;
      const gfx = new PIXI.Graphics();
      layer.addChild(gfx);
      remotePreviewsRef.current.set(strokeId, {
        strokeId,
        brush: getBrushById(brushId),
        accentColor,
        strokeWidth,
        points: [],
        gfx,
      });
    },
    []
  );

  const appendRemoteStroke = useCallback((strokeId: string, points: TimedPoint[]) => {
    const preview = remotePreviewsRef.current.get(strokeId);
    if (!preview) return;
    preview.points.push(...points);
    if (preview.points.length > MAX_STROKE_POINTS) {
      preview.points = preview.points.slice(-MAX_STROKE_POINTS);
    }
    drawStrokeLine(
      preview.gfx,
      preview.points,
      preview.brush.color,
      preview.strokeWidth,
      preview.accentColor
    );
  }, []);

  const endRemoteStroke = useCallback(
    (data: StrokePayload, accentColor?: number) => {
      const preview = remotePreviewsRef.current.get(data.id);
      if (preview) {
        preview.gfx.destroy();
        remotePreviewsRef.current.delete(data.id);
      }
      addRemoteStroke(data, accentColor);
    },
    [addRemoteStroke]
  );

  const cancelRemoteStroke = useCallback((strokeId: string) => {
    const preview = remotePreviewsRef.current.get(strokeId);
    if (preview) {
      preview.gfx.destroy();
      remotePreviewsRef.current.delete(strokeId);
    }
  }, []);

  useEffect(() => {
    if (liveSynthRef.current) {
      liveSynthRef.current.filter?.dispose();
      liveSynthRef.current.chorus?.dispose();
      const drumKit = liveSynthRef.current.synth as unknown as {
        kick?: Tone.NoiseSynth;
        snare?: Tone.NoiseSynth;
        hihat?: Tone.NoiseSynth;
        snareFilter?: Tone.Filter;
        hihatFilter?: Tone.Filter;
        shaker?: Tone.NoiseSynth;
        clap?: Tone.NoiseSynth;
        clapFilter?: Tone.Filter;
        dispose?: () => void;
      };
      if (drumKit.kick) {
        drumKit.kick.dispose();
        drumKit.snare?.dispose();
        drumKit.hihat?.dispose();
        drumKit.snareFilter?.dispose();
        drumKit.hihatFilter?.dispose();
      } else if (drumKit.shaker) {
        drumKit.shaker.dispose();
        drumKit.clap?.dispose();
        drumKit.clapFilter?.dispose();
      } else {
        try {
          liveSynthRef.current.synth.dispose();
        } catch (e) {
          // 忽略 dispose 错误
        }
      }
      liveSynthRef.current = createInstrument(activeBrush);
    }
  }, [activeBrush]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    const app = new PIXI.Application({
      resizeTo: host,
      backgroundColor: 0x12121f,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    // 保存 app 实例用于导出
    appRef.current = app;

    host.appendChild(app.view as HTMLCanvasElement);

    const layer = new PIXI.Container();
    const staticLayer = new PIXI.Container(); // 静态层：存放合并后的线条
    const previewLayer = new PIXI.Container();
    const uiLayer = new PIXI.Container();
    const liveGfx = new PIXI.Graphics();
    const handleGfx = new PIXI.Graphics();

    layerRef.current = layer;
    staticLayerRef.current = staticLayer;
    previewLayerRef.current = previewLayer;
    liveGfxRef.current = liveGfx;
    handleGfxRef.current = handleGfx;

    layer.addChild(liveGfx);
    // 静态层放在主层下方
    app.stage.addChild(staticLayer, layer, previewLayer, uiLayer);
    uiLayer.addChild(handleGfx);

    // 初始化视口
    viewportRef.current = { x: 0, y: 0, width: app.screen.width, height: app.screen.height };

    // 定期执行内存清理
    const memoryCleanupInterval = setInterval(() => {
      if (!destroyed) {
        performMemoryCleanup(strokesRef.current);
      }
    }, MEMORY_CONFIG.CHECK_INTERVAL_MS);

    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;
    layer.eventMode = 'static';
    layer.hitArea = app.screen;

    const onResize = () => {
      layer.hitArea = app.screen;
      app.stage.hitArea = app.screen;
    };
    window.addEventListener('resize', onResize);

    function drawSelectionHandles(): void {
      const g = handleGfxRef.current;
      if (!g || optionsRef.current.readOnly) return;
      g.clear();
      const id = selectedIdRef.current;
      if (!id) return;
      const stroke = strokesRef.current.find((s) => s.id === id);
      if (!stroke) return;

      const wp = worldPoints(stroke);
      if (wp.length < 1) return;

      const { minX, minY, maxX, maxY } = getBounds(wp);
      const pad = 24;
      const drawMinX = minX - pad;
      const drawMinY = minY - pad;
      const drawMaxX = maxX + pad;
      const drawMaxY = maxY + pad;
      const cx = (drawMinX + drawMaxX) / 2;
      const cy = (drawMinY + drawMaxY) / 2;
      const handleRadius = 12;

      g.lineStyle({ width: 1, color: 0xffffff, alpha: 0.35 });
      g.drawRect(drawMinX, drawMinY, drawMaxX - drawMinX, drawMaxY - drawMinY);

      for (const c of [
        { x: drawMinX, y: drawMinY },
        { x: drawMaxX, y: drawMinY },
        { x: drawMinX, y: drawMaxY },
        { x: drawMaxX, y: drawMaxY },
      ]) {
        g.beginFill(0xffffff, 0.95);
        g.drawCircle(c.x, c.y, handleRadius);
        g.endFill();
      }

      g.beginFill(0xfbbf24, 0.95);
      g.drawCircle(cx, drawMinY - 28, 10);
      g.endFill();
      g.lineStyle({ width: 2, color: 0xfbbf24, alpha: 0.8 });
      g.moveTo(cx, drawMinY);
      g.lineTo(cx, drawMinY - 20);

      g.beginFill(0x60a5fa, 0.9);
      g.drawCircle(cx, cy, 6);
      g.endFill();
    }

    function hitTestStroke(x: number, y: number): StrokeRecord | null {
      for (let i = strokesRef.current.length - 1; i >= 0; i--) {
        const s = strokesRef.current[i];
        const wp = worldPoints(s);
        for (let j = 1; j < wp.length; j++) {
          if (pointLineDistance({ x, y, t: 0 }, wp[j - 1], wp[j]) < 14) return s;
        }
        if (wp.length === 1 && dist({ x, y }, wp[0]) < 14) return s;
      }
      return null;
    }

    function hitTestHandle(x: number, y: number, stroke: StrokeRecord): HandleKind {
      const wp = worldPoints(stroke);
      const { minX, minY, maxX, maxY } = getBounds(wp);
      const pad = 24;
      const hitMinX = minX - pad;
      const hitMinY = minY - pad;
      const hitMaxX = maxX + pad;
      const hitMaxY = maxY + pad;
      const cx = (hitMinX + hitMaxX) / 2;
      const cy = (hitMinY + hitMaxY) / 2;
      const handleRadius = 28;
      const endPointRadius = 14;

      if (dist({ x, y }, { x: cx, y: hitMinY - 28 }) < 14) return 'rotate';
      if (dist({ x, y }, { x: cx, y: cy }) < 12) return 'move';
      if (dist({ x, y }, { x: hitMinX, y: hitMinY }) < handleRadius) return 'resize-nw';
      if (dist({ x, y }, { x: hitMaxX, y: hitMinY }) < handleRadius) return 'resize-ne';
      if (dist({ x, y }, { x: hitMinX, y: hitMaxY }) < handleRadius) return 'resize-sw';
      if (dist({ x, y }, { x: hitMaxX, y: hitMaxY }) < handleRadius) return 'resize-se';
      if (dist({ x, y }, { x: wp[0]?.x ?? hitMinX, y: wp[0]?.y ?? hitMinY }) < endPointRadius)
        return 'stretch-start';
      if (
        dist({ x, y }, { x: wp[wp.length - 1]?.x ?? hitMaxX, y: wp[wp.length - 1]?.y ?? hitMaxY }) <
        endPointRadius
      ) {
        return 'stretch-end';
      }
      return null;
    }

    function getBounds(points: TimedPoint[]) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      return { minX, minY, maxX, maxY };
    }

    function findClosestPointIndex(points: TimedPoint[], x: number, y: number): number {
      let bestIndex = 0;
      let bestDist = Infinity;
      for (let i = 0; i < points.length; i++) {
        const d = dist({ x, y }, points[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIndex = i;
        }
      }
      return bestIndex;
    }

    function extendStrokePart(
      stroke: StrokeRecord,
      inter: typeof interactionRef.current,
      x: number,
      y: number
    ) {
      const originalWorldPoints = inter.startWorldPoints;
      const dragIndex = inter.dragPointIndex;
      if (dragIndex == null || dragIndex < 0 || !originalWorldPoints?.length) return;

      const targetPoint = { x, y, t: originalWorldPoints[dragIndex].t };
      const deltaX = targetPoint.x - originalWorldPoints[dragIndex].x;
      const deltaY = targetPoint.y - originalWorldPoints[dragIndex].y;

      const newWorldPoints = originalWorldPoints.map((p, index) => {
        if (index >= dragIndex) {
          return { x: p.x + deltaX, y: p.y + deltaY, t: p.t };
        }
        return p;
      });

      const centroidPoint = centroid(newWorldPoints);
      stroke.worldX = centroidPoint.x;
      stroke.worldY = centroidPoint.y;
      stroke.localPoints = newWorldPoints.map((p) =>
        worldToLocalPointWithCenter(stroke, p, centroidPoint, p.t)
      );
      stroke.pathLength = pathLength(stroke.localPoints);
    }

    function worldToLocalPointWithCenter(
      stroke: StrokeRecord,
      world: { x: number; y: number },
      center: { x: number; y: number },
      t = 0
    ): TimedPoint {
      const cos = Math.cos(stroke.rotation);
      const sin = Math.sin(stroke.rotation);
      const s = Math.max(0.001, stroke.stretchFactor);
      const dx = world.x - center.x;
      const dy = world.y - center.y;
      return {
        x: (dx * cos + dy * sin) / s,
        y: -dx * sin + dy * cos,
        t,
      };
    }

    function getResizeFixedCorner(
      kind: HandleKind,
      bbox: { minX: number; minY: number; maxX: number; maxY: number }
    ) {
      switch (kind) {
        case 'resize-nw':
          return { x: bbox.maxX, y: bbox.maxY };
        case 'resize-ne':
          return { x: bbox.minX, y: bbox.maxY };
        case 'resize-sw':
          return { x: bbox.maxX, y: bbox.minY };
        case 'resize-se':
          return { x: bbox.minX, y: bbox.minY };
        default:
          return null;
      }
    }

    function getResizeMovingCorner(
      kind: HandleKind,
      bbox: { minX: number; minY: number; maxX: number; maxY: number }
    ) {
      switch (kind) {
        case 'resize-nw':
          return { x: bbox.minX, y: bbox.minY };
        case 'resize-ne':
          return { x: bbox.maxX, y: bbox.minY };
        case 'resize-sw':
          return { x: bbox.minX, y: bbox.maxY };
        case 'resize-se':
          return { x: bbox.maxX, y: bbox.maxY };
        default:
          return null;
      }
    }

    function resizeStrokeCorner(
      stroke: StrokeRecord,
      inter: typeof interactionRef.current,
      x: number,
      y: number
    ) {
      const originalWorldPoints = inter.startWorldPoints;
      const bbox = inter.startBBox;
      const fixed = getResizeFixedCorner(inter.kind, bbox);
      const movingCorner = getResizeMovingCorner(inter.kind, bbox);
      if (!fixed || !movingCorner || !originalWorldPoints?.length) return;

      const oldWidth = movingCorner.x - fixed.x;
      const oldHeight = movingCorner.y - fixed.y;
      const newWidth = x - fixed.x;
      const newHeight = y - fixed.y;

      const scaledWorldPoints = originalWorldPoints.map((p) => {
        if (Math.abs(oldWidth) < 1e-3 && Math.abs(oldHeight) < 1e-3) {
          return { x: fixed.x + newWidth, y: fixed.y + newHeight, t: p.t };
        }

        const rx = Math.abs(oldWidth) < 1e-3 ? 0 : (p.x - fixed.x) / oldWidth;
        const ry = Math.abs(oldHeight) < 1e-3 ? 0 : (p.y - fixed.y) / oldHeight;
        return {
          x: fixed.x + rx * newWidth,
          y: fixed.y + ry * newHeight,
          t: p.t,
        };
      });

      const centroidPoint = centroid(scaledWorldPoints);
      stroke.worldX = centroidPoint.x;
      stroke.worldY = centroidPoint.y;
      stroke.localPoints = scaledWorldPoints.map((p) =>
        worldToLocalPointWithCenter(stroke, p, centroidPoint, p.t)
      );
      stroke.pathLength = pathLength(stroke.localPoints);

      const newShape = detectShape(worldPoints(stroke));
      if (newShape !== stroke.shape) {
        stroke.shape = newShape;
      }
      if (stroke.audio) {
        disposeAudio(stroke.audio);
        createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
        if (stroke.audio) {
          stroke.audio.stretchFactor = stroke.stretchFactor;
          stroke.audio.rotationSemitones =
            stroke.brush.instrument === 'drums'
              ? 0
              : Math.round((stroke.rotation * 180) / Math.PI / 10);
          stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
          applyAudioParams(stroke);
        }
      }
    }

    function deformStrokeAlongDrag(
      stroke: StrokeRecord,
      inter: typeof interactionRef.current,
      dx: number,
      dy: number
    ) {
      const originalWorldPoints = inter.startWorldPoints;
      if (!originalWorldPoints?.length) return;

      const maxDeform = 0.35;
      const shearX = Math.max(-maxDeform, Math.min(maxDeform, dx / 240));
      const shearY = Math.max(-maxDeform, Math.min(maxDeform, dy / 240));
      if (Math.abs(shearX) < 1e-4 && Math.abs(shearY) < 1e-4) return;

      const translatedWorldPoints = originalWorldPoints.map((p) => ({
        x: p.x + dx,
        y: p.y + dy,
        t: p.t,
      }));
      const cx = stroke.worldX;
      const cy = stroke.worldY;

      const deformedWorldPoints = translatedWorldPoints.map((p) => ({
        x: p.x + (p.y - cy) * shearX,
        y: p.y + (p.x - cx) * shearY,
        t: p.t,
      }));

      stroke.localPoints = deformedWorldPoints.map((p) => worldToLocalPoint(stroke, p, p.t));
      stroke.pathLength = pathLength(stroke.localPoints);
    }

    function worldToLocalPoint(
      stroke: StrokeRecord,
      world: { x: number; y: number },
      originalT = 0
    ): TimedPoint {
      const cos = Math.cos(stroke.rotation);
      const sin = Math.sin(stroke.rotation);
      const s = Math.max(0.001, stroke.stretchFactor);
      const dx = world.x - stroke.worldX;
      const dy = world.y - stroke.worldY;
      return {
        x: (dx * cos + dy * sin) / s,
        y: -dx * sin + dy * cos,
        t: originalT,
      };
    }

    const getPos = (e: PIXI.FederatedPointerEvent) => ({ x: e.globalX, y: e.globalY });

    const onDown = async (e: PIXI.FederatedPointerEvent) => {
      if (optionsRef.current.readOnly) return;
      await ensureAudio();

      const { x, y } = getPos(e);
      let hit: StrokeRecord | null = null;
      let handleKind: HandleKind | null = null;

      for (let i = strokesRef.current.length - 1; i >= 0; i--) {
        const stroke = strokesRef.current[i];
        const handle = hitTestHandle(x, y, stroke);
        if (handle) {
          hit = stroke;
          handleKind = handle;
          break;
        }
      }

      if (!hit) {
        hit = hitTestStroke(x, y);
      }

      if (hit && !isDrawingRef.current) {
        selectedIdRef.current = hit.id;
        optionsRef.current.onSelectedIdChange?.(hit.id);
        // 更新线条活跃时间（用于内存管理）
        updateActiveTime(hit);
        const currentWorldPoints = worldPoints(hit);
        const bbox = getBounds(currentWorldPoints);
        const bodyHandle = handleKind ?? hitTestHandle(x, y, hit);
        const dragIndex =
          bodyHandle === null ? findClosestPointIndex(currentWorldPoints, x, y) : -1;
        interactionRef.current = {
          kind: bodyHandle ?? 'drag-shape',
          strokeId: hit.id,
          startX: x,
          startY: y,
          startRotation: hit.rotation,
          startStretch: hit.stretchFactor,
          startWorldX: hit.worldX,
          startWorldY: hit.worldY,
          startPitchOffset: hit.audio?.pitchOffsetSemitones ?? 0,
          startPlayheadOffset: hit.audio?.playheadOffset ?? 0,
          startWorldPoints: currentWorldPoints,
          startBBox: bbox,
          dragPointIndex: dragIndex,
        };
        return;
      }

      if (!optionsRef.current.paintingEnabled) return;

      selectedIdRef.current = null;
      optionsRef.current.onSelectedIdChange?.(null);
      isDrawingRef.current = true;
      const strokeId = crypto.randomUUID();
      currentStrokeIdRef.current = strokeId;
      const now = performance.now();
      const firstPoint = { x, y, t: now };
      drawingRef.current = [firstPoint];
      pendingMovePointsRef.current = [];
      liveSynthRef.current = createInstrument(activeBrushRef.current);

      const strokeWidth = optionsRef.current.strokeWidth ?? 3;
      optionsRef.current.onStrokeStart?.({
        strokeId,
        brushId: activeBrushRef.current.id,
        strokeWidth,
        point: firstPoint,
        timestamp: now,
      });

      const gfx = liveGfxRef.current;
      if (gfx) {
        gfx.clear();
        gfx.beginFill(activeBrushRef.current.color, 0.9);
        gfx.drawCircle(x, y, strokeWidth);
        gfx.endFill();
      }
    };

    const onMove = (e: PIXI.FederatedPointerEvent) => {
      const { x, y } = getPos(e);
      const now = performance.now();
      const inter = interactionRef.current;

      if (inter.kind && inter.strokeId) {
        const stroke = strokesRef.current.find((s) => s.id === inter.strokeId);
        if (!stroke) return;

        const dx = x - inter.startX;
        const dy = y - inter.startY;
        const kind = inter.kind;

        if (kind === 'move') {
          stroke.worldX = inter.startWorldX + dx;
          stroke.worldY = inter.startWorldY + dy;
          deformStrokeAlongDrag(stroke, inter, dx, dy);
          if (stroke.audio) {
            stroke.audio.pitchOffsetSemitones = Math.round(
              Math.max(-18, Math.min(18, inter.startPitchOffset - dy / 16))
            );
            stroke.audio.playheadOffset = Math.max(
              0,
              Math.min(1, inter.startPlayheadOffset + dx / 320)
            );
            applyAudioParams(stroke);
          }
          // 实时判定形状并在变化时重建音频以反应新的旋律策略
          try {
            const newShape = detectShape(worldPoints(stroke));
            if (newShape !== stroke.shape) {
              stroke.shape = newShape;
              if (stroke.audio) {
                disposeAudio(stroke.audio);
                createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
                if (stroke.audio) {
                  stroke.audio.stretchFactor = stroke.stretchFactor;
                  stroke.audio.rotationSemitones =
                    stroke.brush.instrument === 'drums'
                      ? 0
                      : Math.round((stroke.rotation * 180) / Math.PI / 10);
                  stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
                  applyAudioParams(stroke);
                }
              }
            }
          } catch (e) {
            // 防止实时计算抛出导致交互中断
          }
        } else if (kind === 'drag-shape') {
          extendStrokePart(stroke, inter, x, y);
          try {
            const newShape = detectShape(worldPoints(stroke));
            if (newShape !== stroke.shape) {
              stroke.shape = newShape;
              if (stroke.audio) {
                disposeAudio(stroke.audio);
                createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
                if (stroke.audio) {
                  stroke.audio.stretchFactor = stroke.stretchFactor;
                  stroke.audio.rotationSemitones =
                    stroke.brush.instrument === 'drums'
                      ? 0
                      : Math.round((stroke.rotation * 180) / Math.PI / 10);
                  stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
                  applyAudioParams(stroke);
                }
              }
            }
          } catch (e) {
            // 防止实时计算抛出导致交互中断
          }
        } else if (kind === 'rotate') {
          const cx = stroke.worldX;
          const cy = stroke.worldY;
          const a0 = Math.atan2(inter.startY - cy, inter.startX - cx);
          const a1 = Math.atan2(y - cy, x - cx);
          stroke.rotation = inter.startRotation + (a1 - a0);
          if (stroke.audio) {
            stroke.audio.rotationSemitones = Math.round((stroke.rotation * 180) / Math.PI / 10);
            stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
            applyAudioParams(stroke);
          }
          // 实时判定形状并在变化时重建音频
          try {
            const newShape = detectShape(worldPoints(stroke));
            if (newShape !== stroke.shape) {
              stroke.shape = newShape;
              if (stroke.audio) {
                disposeAudio(stroke.audio);
                createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
                if (stroke.audio) {
                  stroke.audio.stretchFactor = stroke.stretchFactor;
                  stroke.audio.rotationSemitones =
                    stroke.brush.instrument === 'drums'
                      ? 0
                      : Math.round((stroke.rotation * 180) / Math.PI / 10);
                  stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
                  applyAudioParams(stroke);
                }
              }
            }
          } catch (e) {}
        } else if (kind && kind.startsWith('resize-')) {
          resizeStrokeCorner(stroke, inter, x, y);
        } else if (kind === 'stretch-start' || kind === 'stretch-end') {
          const handleIndex = kind === 'stretch-start' ? 0 : stroke.localPoints.length - 1;
          const originalPoint = stroke.localPoints[handleIndex];
          stroke.localPoints[handleIndex] = worldToLocalPoint(
            stroke,
            { x, y },
            originalPoint?.t ?? 0
          );
          stroke.pathLength = pathLength(stroke.localPoints);
          if (stroke.audio) {
            stroke.audio.stretchFactor = stroke.stretchFactor;
            applyAudioParams(stroke);
          }
          try {
            const newShape = detectShape(worldPoints(stroke));
            if (newShape !== stroke.shape) {
              stroke.shape = newShape;
              if (stroke.audio) {
                disposeAudio(stroke.audio);
                createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
                if (stroke.audio) {
                  stroke.audio.stretchFactor = stroke.stretchFactor;
                  stroke.audio.rotationSemitones =
                    stroke.brush.instrument === 'drums'
                      ? 0
                      : Math.round((stroke.rotation * 180) / Math.PI / 10);
                  stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
                  applyAudioParams(stroke);
                }
              }
            }
          } catch (e) {}
        }
        redrawStrokeContainer(stroke);
        return;
      }

      if (!isDrawingRef.current || !optionsRef.current.paintingEnabled) return;

      const pts = drawingRef.current;
      if (pts.length >= MAX_STROKE_POINTS) return;

      const last = pts[pts.length - 1];
      const dt = Math.max(now - last.t, 1);
      const speed = dist(last, { x, y }) / dt;
      const newPoint = { x, y, t: now };
      pts.push(newPoint);
      pendingMovePointsRef.current.push(newPoint);

      const strokeWidth = optionsRef.current.strokeWidth ?? 3;
      const gfx = liveGfxRef.current;
      if (gfx) drawStrokeLine(gfx, pts, activeBrushRef.current.color, strokeWidth);

      if (now - lastNoteTimeRef.current > 80 && liveSynthRef.current) {
        triggerNote(
          liveSynthRef.current.synth,
          activeBrushRef.current,
          speedToDuration(speed),
          speedToVelocity(speed, strokeWidth)
        );
        lastNoteTimeRef.current = now;
      }

      if (
        now - lastMoveEmitRef.current >= MOVE_THROTTLE_MS &&
        pendingMovePointsRef.current.length > 0
      ) {
        const strokeId = currentStrokeIdRef.current;
        if (strokeId) {
          optionsRef.current.onStrokeMove?.({
            strokeId,
            points: [...pendingMovePointsRef.current],
            timestamp: now,
          });
          pendingMovePointsRef.current = [];
          lastMoveEmitRef.current = now;
        }
      }
    };

    const onUp = () => {
      const inter = interactionRef.current;

      if (inter.kind && inter.strokeId) {
        const stroke = strokesRef.current.find((s) => s.id === inter.strokeId);
        if (stroke) {
          const newShape = detectShape(worldPoints(stroke));
          const shapeChanged = newShape !== stroke.shape;
          if (shapeChanged) {
            stroke.shape = newShape;
            disposeAudio(stroke.audio);
            createStrokeAudio(stroke, computeAvgSpeed(worldPoints(stroke)));
            if (stroke.audio) {
              stroke.audio.stretchFactor = stroke.stretchFactor;
              stroke.audio.rotationSemitones =
                stroke.brush.instrument === 'drums'
                  ? 0
                  : Math.round((stroke.rotation * 180) / Math.PI / 10);
              stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));
              applyAudioParams(stroke);
            }
          }

          if (optionsRef.current.onTransformEnd) {
            optionsRef.current.onTransformEnd({
              strokeId: stroke.id,
              worldX: stroke.worldX,
              worldY: stroke.worldY,
              rotation: stroke.rotation,
              stretchFactor: stroke.stretchFactor,
              shape: stroke.shape,
              timestamp: Date.now(),
            });
          }
        }

        interactionRef.current = {
          kind: null,
          strokeId: null,
          startX: 0,
          startY: 0,
          startRotation: 0,
          startStretch: 1,
          startWorldX: 0,
          startWorldY: 0,
          startPitchOffset: 0,
          startPlayheadOffset: 0,
          startWorldPoints: [],
          startBBox: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
          dragPointIndex: -1,
        };
        return;
      }

      if (!isDrawingRef.current) return;
      isDrawingRef.current = false;

      const pts = [...drawingRef.current];
      drawingRef.current = [];
      liveGfxRef.current?.clear();
      liveSynthRef.current?.filter?.dispose();
      liveSynthRef.current?.chorus?.dispose();
      if (liveSynthRef.current) {
        const drumKit = liveSynthRef.current.synth as unknown as {
          kick?: Tone.NoiseSynth;
          snare?: Tone.NoiseSynth;
          hihat?: Tone.NoiseSynth;
          snareFilter?: Tone.Filter;
          hihatFilter?: Tone.Filter;
          shaker?: Tone.NoiseSynth;
          clap?: Tone.NoiseSynth;
          clapFilter?: Tone.Filter;
          dispose?: () => void;
        };
        if (drumKit.kick) {
          // 鼓组
          drumKit.kick.dispose();
          drumKit.snare?.dispose();
          drumKit.hihat?.dispose();
          drumKit.snareFilter?.dispose();
          drumKit.hihatFilter?.dispose();
        } else if (drumKit.shaker) {
          // 打击乐
          drumKit.shaker.dispose();
          drumKit.clap?.dispose();
          drumKit.clapFilter?.dispose();
        } else {
          // 普通合成器
          try {
            liveSynthRef.current.synth.dispose();
          } catch (e) {
            // 忽略 dispose 错误
          }
        }
      }
      liveSynthRef.current = null;
      const strokeId = currentStrokeIdRef.current;
      currentStrokeIdRef.current = null;

      if (pts.length < 1 || !optionsRef.current.paintingEnabled || !strokeId) return;

      const shape = detectShape(pts);
      const c = centroid(pts);
      const local = toLocalPoints(pts, c.x, c.y);
      const plen = pathLength(local);
      const avgSpeed = computeAvgSpeed(pts);
      const strokeWidth = optionsRef.current.strokeWidth ?? 3;
      zCounterRef.current++;

      const container = new PIXI.Container();
      const lineGfx = new PIXI.Graphics();
      const glowGfx = new PIXI.Graphics();
      container.addChild(lineGfx, glowGfx);
      layer.addChild(container);

      const record: StrokeRecord = {
        id: strokeId,
        userId: optionsRef.current.userId ?? 'local',
        accentColor: optionsRef.current.accentColor ?? activeBrushRef.current.color,
        brush: activeBrushRef.current,
        shape,
        localPoints: local,
        worldX: c.x,
        worldY: c.y,
        rotation: 0,
        stretchFactor: 1,
        pathLength: plen,
        strokeWidth,
        zIndex: zCounterRef.current,
        container,
        lineGfx,
        glowGfx,
        flowProgress: 0,
        audio: null,
        avgSpeed,
        // 内存管理字段
        lastActiveTime: Date.now(),
        audioState: 'active',
      };

      console.log('[本地创建] avgSpeed:', avgSpeed, 'shape:', shape);
      redrawStrokeContainer(record);
      createStrokeAudio(record, avgSpeed);
      pruneOldStrokes(); // 检查并移除超出限制的线条
      strokesRef.current.push(record);

      // 推入历史记录
      const payload = strokeToPayload(record);
      historyRef.current?.pushStrokeAdd(payload);
      optionsRef.current.onHistoryStateChange?.(
        historyRef.current?.canUndo() ?? false,
        historyRef.current?.canRedo() ?? false
      );

      optionsRef.current.onStrokeComplete?.(payload);
    };

    const tick = () => {
      if (destroyed) return;
      // 只更新可见区域内线条的 glow 效果
      const viewport = viewportRef.current;
      const { visibleStrokes } = separateStrokesByViewport(strokesRef.current, viewport);

      for (const stroke of visibleStrokes) {
        // 检查线条是否已被销毁
        if (!stroke.glowGfx || stroke.glowGfx.destroyed) continue;
        const speed = 0.0008 + 120 / (stroke.pathLength + 80);
        stroke.flowProgress = (stroke.flowProgress + speed) % 1;
        const localScaled = stroke.localPoints.map((p) => ({
          x: p.x * stroke.stretchFactor,
          y: p.y,
          t: p.t,
        }));
        updateGlow(
          stroke.glowGfx,
          localScaled,
          stroke.flowProgress,
          stroke.accentColor || stroke.brush.color
        );
      }

      // 定期执行渲染优化（每 500ms 一次）
      const now = performance.now();
      if (now - lastOptimizationTimeRef.current > 500) {
        lastOptimizationTimeRef.current = now;
        const layer = layerRef.current;
        const staticLayer = staticLayerRef.current;
        if (layer && staticLayer) {
          optimizeRendering(strokesRef.current, viewport, layer, staticLayer);
        }
      }

      drawSelectionHandles();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    app.stage.on('pointerdown', onDown);
    app.stage.on('pointermove', onMove);
    app.stage.on('pointerup', onUp);
    app.stage.on('pointerupoutside', onUp);

    return () => {
      destroyed = true;
      cancelAnimationFrame(rafRef.current);
      clearInterval(memoryCleanupInterval);
      window.removeEventListener('resize', onResize);
      app.stage.off('pointerdown', onDown);
      app.stage.off('pointermove', onMove);
      app.stage.off('pointerup', onUp);
      app.stage.off('pointerupoutside', onUp);
      clearCanvas();
      app.destroy(true, { children: true });
      if (host.contains(app.view as HTMLCanvasElement)) {
        host.removeChild(app.view as HTMLCanvasElement);
      }
      layerRef.current = null;
      previewLayerRef.current = null;
    };
  }, [ensureAudio, clearCanvas, hostRef]);

  /**
   * 导出画布为 PNG 图片
   */
  const exportPNG = useCallback(async (filename?: string): Promise<void> => {
    const app = appRef.current;
    if (!app) {
      throw new Error('画布未初始化');
    }
    await exportCanvasToPNG(app, filename);
  }, []);

  /**
   * 导出为 MIDI 文件
   */
  const exportMIDI = useCallback(async (filename?: string): Promise<void> => {
    const app = appRef.current;
    if (!app) {
      throw new Error('画布未初始化');
    }

    // 获取所有线条数据
    const strokes = strokesRef.current.map((s) => strokeToPayload(s));

    await exportToMIDI(strokes, app.screen.width, app.screen.height, filename);
  }, []);

  /**
   * 获取所有线条数据
   */
  const getAllStrokes = useCallback(() => {
    return strokesRef.current.map((s) => strokeToPayload(s));
  }, []);

  /**
   * 获取画布尺寸
   */
  const getCanvasSize = useCallback(() => {
    const app = appRef.current;
    if (!app) {
      return { width: 0, height: 0 };
    }
    return {
      width: app.screen.width,
      height: app.screen.height,
    };
  }, []);

  const api: PaintCanvasApi = {
    clearCanvas,
    addRemoteStroke,
    applyRemoteTransform,
    syncStrokes,
    beginRemoteStroke,
    appendRemoteStroke,
    endRemoteStroke,
    cancelRemoteStroke,
    deleteStroke,
    deleteRemoteStroke,
    undo,
    redo,
    canUndo,
    canRedo,
    getSelectedId,
    getStrokePayload,
    exportPNG,
    exportMIDI,
    stopAllAudio: () => stopAllAudio(strokesRef.current),
    getAllStrokes,
    getCanvasSize,
  };

  return { api, ensureAudio };
}
