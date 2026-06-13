/**
 * WebAssembly 渲染器包装器
 *
 * 封装WASM渲染功能，提供TypeScript接口
 */

import type {
  WasmRenderConfig,
  WasmRenderMode,
  RenderMetrics,
  StrokePayload,
} from '../../../shared/protocol';

/**
 * WASM渲染器接口
 */
export interface IWasmRenderer {
  triangulateStroke(stroke: any, lineWidth: number): Promise<{
    vertices: Float32Array;
    indices: Uint16Array;
    triangulationTime: number;
  }>;
  triangulateStrokes(strokes: any[], lineWidth: number): Promise<{
    vertices: Float32Array;
    indices: Uint16Array;
    metrics: RenderMetrics;
  }>;
  getMetrics(): RenderMetrics;
  resetMetrics(): void;
}

/**
 * WASM模块加载器
 */
class WasmModuleLoader {
  private wasmModule: IWasmRenderer | null = null;
  private loadPromise: Promise<IWasmRenderer> | null = null;

  /**
   * 加载WASM模块
   */
  async load(): Promise<IWasmRenderer> {
    if (this.wasmModule) {
      return this.wasmModule;
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = this.loadWasmModule();
    this.wasmModule = await this.loadPromise;
    return this.wasmModule;
  }

  /**
   * 实际加载WASM模块
   */
  private async loadWasmModule(): Promise<IWasmRenderer> {
    try {
      // 尝试从本地加载
      // @ts-ignore - WASM模块是可选的
      const wasmModule = await import('@magic-paint-music/wasm-renderer');
      // @ts-ignore
      return new wasmModule.WasmRenderer(1920, 1080);
    } catch (error) {
      console.warn('[WasmModuleLoader] WASM模块加载失败，将使用Pixi.js后备方案:', error);
      throw error;
    }
  }

  /**
   * 检查WASM是否可用
   */
  isAvailable(): boolean {
    return this.wasmModule !== null;
  }
}

/**
 * WASM渲染器类
 */
export class WasmRendererWrapper {
  private config: WasmRenderConfig;
  private loader: WasmModuleLoader;
  private currentMode: WasmRenderMode;
  private pixiMetrics: RenderMetrics = {
    fps: 0,
    renderTime: 0,
    triangulationTime: 0,
    strokeCount: 0,
    vertexCount: 0,
  };
  private lastFrameTime: number = 0;
  private frameCount: number = 0;

  constructor(config: Partial<WasmRenderConfig> = {}) {
    this.config = {
      mode: 'auto',
      enableProfiling: true,
      triangulationLibrary: 'earcut',
      ...config,
    };

    this.loader = new WasmModuleLoader();
    this.currentMode = this.config.mode;
  }

  /**
   * 初始化渲染器
   */
  async initialize(): Promise<boolean> {
    if (this.currentMode === 'pixi') {
      console.log('[WasmRendererWrapper] 使用Pixi.js模式');
      return false;
    }

    if (this.currentMode === 'wasm') {
      try {
        await this.loader.load();
        console.log('[WasmRendererWrapper] WASM模式初始化成功');
        return true;
      } catch (error) {
        console.error('[WasmRendererWrapper] WASM模式初始化失败，降级到Pixi.js:', error);
        this.currentMode = 'pixi';
        return false;
      }
    }

    // auto模式：尝试加载WASM，失败则使用Pixi.js
    try {
      await this.loader.load();
      this.currentMode = 'wasm';
      console.log('[WasmRendererWrapper] 自动选择WASM模式');
      return true;
    } catch (error) {
      this.currentMode = 'pixi';
      console.log('[WasmRendererWrapper] 自动选择Pixi.js模式');
      return false;
    }
  }

  /**
   * 渲染线条
   *
   * @param strokes - 线条数据
   * @param lineWidth - 线宽
   * @returns 渲染结果
   */
  async renderStrokes(strokes: StrokePayload[], lineWidth: number): Promise<{
    vertices: Float32Array;
    indices: Uint16Array;
    metrics: RenderMetrics;
  }> {
    const startTime = performance.now();

    if (this.currentMode === 'wasm' && this.loader.isAvailable()) {
      try {
        const wasmModule = await this.loader.load();

        // 转换数据格式
        const wasmStrokes = strokes.map((stroke) => ({
          id: stroke.id,
          local_points: stroke.localPoints.map((p) => ({
            x: p.x,
            y: p.y,
            t: p.t,
          })),
          world_x: stroke.worldX,
          world_y: stroke.worldY,
          rotation: stroke.rotation,
          stretch_factor: stroke.stretchFactor,
          stroke_width: stroke.strokeWidth,
        }));

        const result = await wasmModule.triangulateStrokes(wasmStrokes, lineWidth);

        if (this.config.enableProfiling) {
          this.updateMetrics(result.metrics);
        }

        return result;
      } catch (error) {
        console.error('[WasmRendererWrapper] WASM渲染失败，降级到Pixi.js:', error);
        this.currentMode = 'pixi';
      }
    }

    // Pixi.js后备方案
    return this.renderWithPixi(strokes, lineWidth, startTime);
  }

  /**
   * 使用Pixi.js渲染（后备方案）
   */
  private renderWithPixi(
    strokes: StrokePayload[],
    lineWidth: number,
    startTime: number
  ): {
    vertices: Float32Array;
    indices: Uint16Array;
    metrics: RenderMetrics;
  } {
    const vertices: number[] = [];
    const indices: number[] = [];

    for (const stroke of strokes) {
      const strokeVertices = this.triangulateStrokePixi(stroke, lineWidth);
      const baseIndex = vertices.length / 2;

      vertices.push(...strokeVertices.vertices);

      for (const index of strokeVertices.indices) {
        indices.push(baseIndex + index);
      }
    }

    const renderTime = performance.now() - startTime;

    const metrics: RenderMetrics = {
      fps: this.calculateFps(),
      renderTime,
      triangulationTime: renderTime,
      strokeCount: strokes.length,
      vertexCount: vertices.length / 2,
    };

    if (this.config.enableProfiling) {
      this.pixiMetrics = metrics;
    }

    return {
      vertices: new Float32Array(vertices),
      indices: new Uint16Array(indices),
      metrics,
    };
  }

  /**
   * 使用Pixi.js算法三角剖分单个线条
   */
  private triangulateStrokePixi(
    stroke: StrokePayload,
    lineWidth: number
  ): {
    vertices: number[];
    indices: number[];
  } {
    const vertices: number[] = [];
    const indices: number[] = [];
    const points = stroke.localPoints;

    if (points.length < 2) {
      return { vertices, indices };
    }

    const cosR = Math.cos(stroke.rotation);
    const sinR = Math.sin(stroke.rotation);

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      const nextPoint = i < points.length - 1 ? points[i + 1] : points[i - 1];

      const dx = nextPoint.x - point.x;
      const dy = nextPoint.y - point.y;
      const length = Math.sqrt(dx * dx + dy * dy);

      const [nx, ny] = length > 0.0001
        ? [-dy / length, dx / length]
        : [0, 1];

      const rotatedNx = nx * cosR - ny * sinR;
      const rotatedNy = nx * sinR + ny * cosR;

      const scaledNx = rotatedNx * stroke.stretchFactor;
      const scaledNy = rotatedNy;

      const worldX =
        point.x * stroke.stretchFactor * cosR - point.y * sinR + stroke.worldX;
      const worldY =
        point.x * stroke.stretchFactor * sinR + point.y * cosR + stroke.worldY;

      vertices.push(worldX + scaledNx * lineWidth);
      vertices.push(worldY + scaledNy * lineWidth);
      vertices.push(worldX - scaledNx * lineWidth);
      vertices.push(worldY - scaledNy * lineWidth);
    }

    for (let i = 0; i < points.length - 1; i++) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    return { vertices, indices };
  }

  /**
   * 计算FPS
   */
  private calculateFps(): number {
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      const fps = 1000 / (now - this.lastFrameTime);
      this.lastFrameTime = now;
      return fps;
    }
    this.lastFrameTime = now;
    return 0;
  }

  /**
   * 更新性能指标
   */
  private updateMetrics(metrics: RenderMetrics): void {
    // 更新内部指标
  }

  /**
   * 获取当前渲染模式
   */
  getMode(): WasmRenderMode {
    return this.currentMode;
  }

  /**
   * 切换渲染模式
   */
  async switchMode(mode: WasmRenderMode): Promise<boolean> {
    this.currentMode = mode;
    return await this.initialize();
  }

  /**
   * 获取性能指标
   */
  async getMetrics(): Promise<RenderMetrics> {
    if (this.currentMode === 'wasm' && this.loader.isAvailable()) {
      try {
        // 从WASM模块获取指标
        const module = await this.loader.load();
        return module.getMetrics();
      } catch (error) {
        console.error('[WasmRendererWrapper] 获取WASM指标失败:', error);
      }
    }
    return this.pixiMetrics;
  }

  /**
   * 重置性能指标
   */
  resetMetrics(): void {
    this.pixiMetrics = {
      fps: 0,
      renderTime: 0,
      triangulationTime: 0,
      strokeCount: 0,
      vertexCount: 0,
    };
    this.lastFrameTime = 0;
    this.frameCount = 0;
  }

  /**
   * 比较WASM和Pixi.js性能
   */
  async benchmark(strokes: StrokePayload[], iterations: number = 10): Promise<{
    wasm: {
      avgRenderTime: number;
      avgFps: number;
    };
    pixi: {
      avgRenderTime: number;
      avgFps: number;
    };
  }> {
    const results = {
      wasm: { avgRenderTime: 0, avgFps: 0 },
      pixi: { avgRenderTime: 0, avgFps: 0 },
    };

    // 测试WASM
    if (this.loader.isAvailable()) {
      try {
        const wasmModule = await this.loader.load();
        let totalRenderTime = 0;
        let totalFps = 0;

        for (let i = 0; i < iterations; i++) {
          const start = performance.now();
          const lineWidth = strokes[0]?.strokeWidth || 2;
          await wasmModule.triangulateStrokes(
            strokes.map((s) => ({
              id: s.id,
              local_points: s.localPoints.map((p) => ({ x: p.x, y: p.y, t: p.t })),
              world_x: s.worldX,
              world_y: s.worldY,
              rotation: s.rotation,
              stretch_factor: s.stretchFactor,
              stroke_width: s.strokeWidth,
            })),
            lineWidth
          );
          const renderTime = performance.now() - start;
          totalRenderTime += renderTime;
          totalFps += 1000 / renderTime;
        }

        results.wasm.avgRenderTime = totalRenderTime / iterations;
        results.wasm.avgFps = totalFps / iterations;
      } catch (error) {
        console.error('[WasmRendererWrapper] WASM基准测试失败:', error);
      }
    }

    // 测试Pixi.js
    let totalRenderTime = 0;
    let totalFps = 0;

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      this.renderWithPixi(strokes, strokes[0]?.strokeWidth || 2, start);
      const renderTime = performance.now() - start;
      totalRenderTime += renderTime;
      totalFps += 1000 / renderTime;
    }

    results.pixi.avgRenderTime = totalRenderTime / iterations;
    results.pixi.avgFps = totalFps / iterations;

    return results;
  }
}

/**
 * 创建WASM渲染器实例
 */
export const createWasmRenderer = (
  config?: Partial<WasmRenderConfig>
): WasmRendererWrapper => {
  return new WasmRendererWrapper(config);
};