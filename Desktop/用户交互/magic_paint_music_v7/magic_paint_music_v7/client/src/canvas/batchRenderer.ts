/**
 * 批量渲染器 - 优化线条渲染性能
 *
 * 策略：
 * 1. 使用 Graphics 对象缓存
 * 2. 视口裁剪优化
 * 3. 批量更新减少重绘
 */
import * as PIXI from 'pixi.js';
import type { StrokeRecord } from './strokeCore';

/**
 * 批处理渲染器
 */
export class BatchRenderer {
  private container: PIXI.Container;
  private batchGraphics: PIXI.Graphics | null = null;
  private strokeGeometries: Map<string, PIXI.Graphics> = new Map();
  private colorGroups: Map<number, PIXI.Graphics> = new Map();
  private needsUpdate = false;
  private visibleStrokes: Set<string> = new Set();

  constructor(container: PIXI.Container) {
    this.container = container;
    this.batchGraphics = new PIXI.Graphics();
    this.container.addChild(this.batchGraphics);
  }

  /**
   * 添加线条
   */
  addStroke(stroke: StrokeRecord): void {
    this.strokeGeometries.set(stroke.id, this.createStrokeGraphics(stroke));
    this.needsUpdate = true;
  }

  /**
   * 移除线条
   */
  removeStroke(strokeId: string): void {
    const gfx = this.strokeGeometries.get(strokeId);
    if (gfx) {
      gfx.destroy();
      this.strokeGeometries.delete(strokeId);
      this.needsUpdate = true;
    }
  }

  /**
   * 更新线条
   */
  updateStroke(stroke: StrokeRecord): void {
    const existing = this.strokeGeometries.get(stroke.id);
    if (existing) {
      existing.destroy();
    }
    this.strokeGeometries.set(stroke.id, this.createStrokeGraphics(stroke));
    this.needsUpdate = true;
  }

  /**
   * 设置可见线条
   */
  setVisibleStrokes(visibleIds: Set<string>): void {
    this.visibleStrokes = visibleIds;
    this.needsUpdate = true;
  }

  /**
   * 创建线条 Graphics 对象
   */
  private createStrokeGraphics(stroke: StrokeRecord): PIXI.Graphics {
    const gfx = new PIXI.Graphics();
    const points = stroke.localPoints;

    if (points.length < 2) return gfx;

    const cos = Math.cos(stroke.rotation);
    const sin = Math.sin(stroke.rotation);

    gfx.lineStyle(stroke.strokeWidth, stroke.brush.color, 1);
    gfx.moveTo(
      stroke.worldX + points[0].x * stroke.stretchFactor * cos - points[0].y * sin,
      stroke.worldY + points[0].x * stroke.stretchFactor * sin + points[0].y * cos
    );

    for (let i = 1; i < points.length; i++) {
      const x = points[i].x * stroke.stretchFactor;
      const y = points[i].y;
      gfx.lineTo(stroke.worldX + x * cos - y * sin, stroke.worldY + x * sin + y * cos);
    }

    return gfx;
  }

  /**
   * 渲染更新
   */
  update(): void {
    if (!this.needsUpdate || !this.batchGraphics) return;

    this.batchGraphics.clear();

    // 只渲染可见线条
    for (const [id, gfx] of this.strokeGeometries) {
      if (this.visibleStrokes.has(id)) {
        // 将线条复制到批处理 Graphics
        const commands = this.extractCommands(gfx);
        this.applyCommands(this.batchGraphics, commands);
      }
    }

    this.needsUpdate = false;
  }

  /**
   * 从 Graphics 提取绘制命令
   * 注意：PixiJS v7+ 使用不同的 API，需要适配
   */
  private extractCommands(gfx: PIXI.Graphics): any[] {
    // 安全地访问 graphicsData，避免类型错误
    try {
      const graphics = gfx as any;
      
      // 检查是否存在 graphicsData 属性
      if (graphics.graphicsData && Array.isArray(graphics.graphicsData)) {
        return graphics.graphicsData.map((item: any) => ({
          type: item.type,
          style: item.style,
          points: item.points,
        }));
      }
      
      // 如果不存在 graphicsData，返回空数组
      return [];
    } catch (error) {
      console.warn('[BatchRenderer] 提取绘制命令失败:', error);
      return [];
    }
  }

  /**
   * 应用绘制命令
   */
  private applyCommands(target: PIXI.Graphics, commands: any[]): void {
    for (const cmd of commands) {
      try {
        if (cmd.type === 'lineStyle') {
          target.lineStyle(cmd.style?.width || 1, cmd.style?.color || 0, cmd.style?.alpha || 1);
        } else if (cmd.type === 'moveTo') {
          target.moveTo(cmd.points?.[0] || 0, cmd.points?.[1] || 0);
        } else if (cmd.type === 'lineTo') {
          target.lineTo(cmd.points?.[0] || 0, cmd.points?.[1] || 0);
        }
      } catch (error) {
        console.warn('[BatchRenderer] 应用绘制命令失败:', error);
      }
    }
  }

  /**
   * 清空
   */
  clear(): void {
    for (const gfx of this.strokeGeometries.values()) {
      gfx.destroy();
    }
    this.strokeGeometries.clear();
    this.batchGraphics?.clear();
    this.needsUpdate = true;
  }

  /**
   * 销毁
   */
  destroy(): void {
    this.clear();
    this.batchGraphics?.destroy();
    this.batchGraphics = null;
  }

  /**
   * 获取统计
   */
  getStats(): { strokeCount: number; visibleCount: number } {
    return {
      strokeCount: this.strokeGeometries.size,
      visibleCount: this.visibleStrokes.size,
    };
  }
}

/**
 * 创建批处理渲染器
 */
export function createBatchRenderer(container: PIXI.Container): BatchRenderer {
  return new BatchRenderer(container);
}
