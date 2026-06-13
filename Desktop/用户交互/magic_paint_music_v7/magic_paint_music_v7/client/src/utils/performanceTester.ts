/**
 * 性能测试工具
 *
 * 用于验证批量操作、增量同步和WASM渲染的性能优化效果
 */

import type { StrokePayload, TimedPoint } from '../../../shared/protocol';
import { PendingActionQueue } from '../collaboration/pendingActionQueue';
import { WasmRendererWrapper } from '../canvas/wasmRenderer';

/**
 * 性能测试结果
 */
export interface PerformanceTestResult {
  testName: string;
  duration: number;
  operations: number;
  opsPerSecond: number;
  details: Record<string, number>;
}

/**
 * 性能测试工具类
 */
export class PerformanceTester {
  private results: PerformanceTestResult[] = [];

  /**
   * 测试批量操作性能
   */
  async testBatchOperations(): Promise<PerformanceTestResult> {
    console.log('[PerformanceTester] 开始测试批量操作性能...');

    const queue = new PendingActionQueue({
      flushInterval: 30,
      maxBatchSize: 50,
      maxRetries: 3,
      enablePersistence: false,
    });

    // 模拟socket
    const mockSocket = {
      connected: true,
      emit: (event: string, data: any, callback: (res: any) => void) => {
        setTimeout(() => {
          callback({
            batchId: data.batchId,
            results: data.actions.map((action: any) => ({
              actionId: action.actionId,
              ok: true,
            })),
          });
        }, 1);
      },
    };

    queue.setSocket(mockSocket);

    const operationCount = 1000;
    const startTime = performance.now();

    // 模拟快速绘制
    for (let i = 0; i < operationCount; i++) {
      queue.enqueue('STROKE_MOVE', {
        strokeId: `stroke_${Math.floor(i / 10)}`,
        userId: 'test_user',
        points: Array.from({ length: 5 }, (_, j) => ({
          x: Math.random() * 1000,
          y: Math.random() * 1000,
          t: Date.now() + j * 16,
        })),
        timestamp: Date.now(),
      });
    }

    // 等待所有操作完成
    await new Promise((resolve) => setTimeout(resolve, 100));

    const duration = performance.now() - startTime;
    const status = queue.getStatus();

    queue.destroy();

    const result: PerformanceTestResult = {
      testName: '批量操作性能',
      duration,
      operations: operationCount,
      opsPerSecond: (operationCount / duration) * 1000,
      details: {
        queueSize: status.queueSize,
        retryQueueSize: status.retryQueueSize,
      },
    };

    this.results.push(result);
    console.log('[PerformanceTester] 批量操作测试完成:', result);
    return result;
  }

  /**
   * 测试路径简化效果
   */
  testPathSimplification(): PerformanceTestResult {
    console.log('[PerformanceTester] 开始测试路径简化效果...');

    // 生成密集的点
    const points: TimedPoint[] = Array.from({ length: 1000 }, (_, i) => ({
      x: i * 0.5,
      y: Math.sin(i * 0.1) * 100 + 500,
      t: i * 16,
    }));

    const originalSize = JSON.stringify(points).length;

    // 测试RDP简化
    const rdpStart = performance.now();
    const rdpSimplified = this.simplifyPathRDP(points, 2);
    const rdpDuration = performance.now() - rdpStart;
    const rdpSize = JSON.stringify(rdpSimplified).length;

    // 测试距离采样
    const distStart = performance.now();
    const distSimplified = this.sampleByDistance(points, 5);
    const distDuration = performance.now() - distStart;
    const distSize = JSON.stringify(distSimplified).length;

    const result: PerformanceTestResult = {
      testName: '路径简化效果',
      duration: rdpDuration + distDuration,
      operations: points.length,
      opsPerSecond: (points.length / (rdpDuration + distDuration)) * 1000,
      details: {
        originalSize,
        rdpSize,
        rdpCompressionRate: 1 - rdpSize / originalSize,
        rdpDuration,
        distSize,
        distCompressionRate: 1 - distSize / originalSize,
        distDuration,
      },
    };

    this.results.push(result);
    console.log('[PerformanceTester] 路径简化测试完成:', result);
    return result;
  }

  /**
   * 测试增量同步性能
   */
  async testIncrementalSync(): Promise<PerformanceTestResult> {
    console.log('[PerformanceTester] 开始测试增量同步性能...');

    // 模拟房间状态
    const strokes: StrokePayload[] = Array.from({ length: 100 }, (_, i) => ({
      id: `stroke_${i}`,
      userId: 'test_user',
      brushId: 'blue',
      shape: 'free',
      localPoints: Array.from({ length: 50 }, (_, j) => ({
        x: Math.random() * 1000,
        y: Math.random() * 1000,
        t: Date.now() + j * 16,
      })),
      worldX: Math.random() * 1000,
      worldY: Math.random() * 1000,
      rotation: Math.random() * Math.PI * 2,
      stretchFactor: 1 + Math.random(),
      pathLength: Math.random() * 1000,
      avgSpeed: Math.random() * 100,
      strokeWidth: 2 + Math.random() * 3,
      zIndex: i,
      createdAt: Date.now(),
      notes: [],
      pathDirectionSemitones: 0,
    }));

    // 测试全量同步
    const fullSyncStart = performance.now();
    const fullSyncData = JSON.stringify(strokes);
    const fullSyncSize = fullSyncData.length;
    const fullSyncDuration = performance.now() - fullSyncStart;

    // 测试增量同步（模拟最后10个操作）
    const incrementalStart = performance.now();
    const incrementalData = JSON.stringify(strokes.slice(-10));
    const incrementalSize = incrementalData.length;
    const incrementalDuration = performance.now() - incrementalStart;

    const result: PerformanceTestResult = {
      testName: '增量同步性能',
      duration: fullSyncDuration + incrementalDuration,
      operations: strokes.length,
      opsPerSecond: (strokes.length / (fullSyncDuration + incrementalDuration)) * 1000,
      details: {
        fullSyncSize,
        fullSyncDuration,
        incrementalSize,
        incrementalDuration,
        compressionRate: 1 - incrementalSize / fullSyncSize,
      },
    };

    this.results.push(result);
    console.log('[PerformanceTester] 增量同步测试完成:', result);
    return result;
  }

  /**
   * 测试WASM渲染性能
   */
  async testWasmRendering(): Promise<PerformanceTestResult> {
    console.log('[PerformanceTester] 开始测试WASM渲染性能...');

    const renderer = new WasmRendererWrapper({
      mode: 'auto',
      enableProfiling: true,
    });

    await renderer.initialize();

    // 生成测试线条
    const strokes: StrokePayload[] = Array.from({ length: 50 }, (_, i) => ({
      id: `stroke_${i}`,
      userId: 'test_user',
      brushId: 'blue',
      shape: 'free',
      localPoints: Array.from({ length: 100 }, (_, j) => ({
        x: Math.random() * 1000,
        y: Math.random() * 1000,
        t: Date.now() + j * 16,
      })),
      worldX: Math.random() * 1000,
      worldY: Math.random() * 1000,
      rotation: Math.random() * Math.PI * 2,
      stretchFactor: 1 + Math.random(),
      pathLength: Math.random() * 1000,
      avgSpeed: Math.random() * 100,
      strokeWidth: 2 + Math.random() * 3,
      zIndex: i,
      createdAt: Date.now(),
      notes: [],
      pathDirectionSemitones: 0,
    }));

    // 运行基准测试
    const iterations = 10;
    const benchmark = await renderer.benchmark(strokes, iterations);

    const result: PerformanceTestResult = {
      testName: 'WASM渲染性能',
      duration: benchmark.wasm.avgRenderTime * iterations,
      operations: iterations,
      opsPerSecond: 1000 / benchmark.wasm.avgRenderTime,
      details: {
        wasmAvgRenderTime: benchmark.wasm.avgRenderTime,
        wasmAvgFps: benchmark.wasm.avgFps,
        pixiAvgRenderTime: benchmark.pixi.avgRenderTime,
        pixiAvgFps: benchmark.pixi.avgFps,
        speedup: benchmark.pixi.avgRenderTime / benchmark.wasm.avgRenderTime,
      },
    };

    this.results.push(result);
    console.log('[PerformanceTester] WASM渲染测试完成:', result);
    return result;
  }

  /**
   * 运行所有性能测试
   */
  async runAllTests(): Promise<PerformanceTestResult[]> {
    console.log('[PerformanceTester] 开始运行所有性能测试...');

    this.results = [];

    try {
      await this.testBatchOperations();
    } catch (error) {
      console.error('[PerformanceTester] 批量操作测试失败:', error);
    }

    try {
      this.testPathSimplification();
    } catch (error) {
      console.error('[PerformanceTester] 路径简化测试失败:', error);
    }

    try {
      await this.testIncrementalSync();
    } catch (error) {
      console.error('[PerformanceTester] 增量同步测试失败:', error);
    }

    try {
      await this.testWasmRendering();
    } catch (error) {
      console.error('[PerformanceTester] WASM渲染测试失败:', error);
    }

    console.log('[PerformanceTester] 所有性能测试完成');
    return this.results;
  }

  /**
   * 生成测试报告
   */
  generateReport(): string {
    let report = '=== 性能测试报告 ===\n\n';

    for (const result of this.results) {
      report += `测试: ${result.testName}\n`;
      report += `  耗时: ${result.duration.toFixed(2)}ms\n`;
      report += `  操作数: ${result.operations}\n`;
      report += `  吞吐量: ${result.opsPerSecond.toFixed(2)} ops/s\n`;

      if (Object.keys(result.details).length > 0) {
        report += '  详细信息:\n';
        for (const [key, value] of Object.entries(result.details)) {
          report += `    ${key}: ${typeof value === 'number' ? value.toFixed(2) : value}\n`;
        }
      }

      report += '\n';
    }

    return report;
  }

  /**
   * RDP路径简化（简化版）
   */
  private simplifyPathRDP(points: TimedPoint[], epsilon: number): TimedPoint[] {
    if (points.length <= 2) return [...points];

    let maxDistance = 0;
    let maxIndex = 0;

    for (let i = 1; i < points.length - 1; i++) {
      const distance = this.perpendicularDistance(
        points[i],
        points[0],
        points[points.length - 1]
      );
      if (distance > maxDistance) {
        maxDistance = distance;
        maxIndex = i;
      }
    }

    if (maxDistance > epsilon) {
      const left = this.simplifyPathRDP(points.slice(0, maxIndex + 1), epsilon);
      const right = this.simplifyPathRDP(points.slice(maxIndex), epsilon);
      return [...left.slice(0, -1), ...right];
    }

    return [points[0], points[points.length - 1]];
  }

  /**
   * 计算点到线段的垂直距离
   */
  private perpendicularDistance(
    point: TimedPoint,
    lineStart: TimedPoint,
    lineEnd: TimedPoint
  ): number {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;

    if (dx === 0 && dy === 0) {
      return Math.sqrt(
        Math.pow(point.x - lineStart.x, 2) + Math.pow(point.y - lineStart.y, 2)
      );
    }

    const numerator = Math.abs(
      dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x
    );
    const denominator = Math.sqrt(dx * dx + dy * dy);

    return numerator / denominator;
  }

  /**
   * 基于距离的采样
   */
  private sampleByDistance(points: TimedPoint[], minDistance: number): TimedPoint[] {
    if (points.length === 0) return [];

    const result: TimedPoint[] = [points[0]];
    let lastPoint = points[0];

    for (let i = 1; i < points.length; i++) {
      const distance = Math.sqrt(
        Math.pow(points[i].x - lastPoint.x, 2) +
        Math.pow(points[i].y - lastPoint.y, 2)
      );

      if (distance >= minDistance) {
        result.push(points[i]);
        lastPoint = points[i];
      }
    }

    return result;
  }

  /**
   * 清空测试结果
   */
  clearResults(): void {
    this.results = [];
  }

  /**
   * 获取测试结果
   */
  getResults(): PerformanceTestResult[] {
    return [...this.results];
  }
}

/**
 * 创建性能测试实例
 */
export const createPerformanceTester = (): PerformanceTester => {
  return new PerformanceTester();
};