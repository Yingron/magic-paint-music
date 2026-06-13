/**
 * 渲染优化工具 - 视口裁剪 + 线条简化合并
 */
import * as PIXI from 'pixi.js';
import type { StrokeRecord, TimedPoint } from './strokeCore';

// 优化配置
export const RENDER_CONFIG = {
  // 屏幕内最大独立渲染线条数
  MAX_VISIBLE_STROKES: 100,
  // 最近绘制的线条保持独立（支持交互）
  KEEP_RECENT_STROKES: 20,
  // 视口裁剪扩展边界（像素）
  VIEWPORT_PADDING: 100,
  // 线条简化容差
  SIMPLIFY_TOLERANCE: 2,
  // 合并线条的最大距离（像素）
  MERGE_DISTANCE: 10,
  // 合并线条的颜色容差（RGB差值总和）
  COLOR_TOLERANCE: 30,
  // 合并线条的粗细容差
  WIDTH_TOLERANCE: 3,
};

/**
 * 计算线条的包围盒
 */
export function getStrokeBounds(stroke: StrokeRecord): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (!stroke.localPoints.length) {
    return { x: stroke.worldX, y: stroke.worldY, width: 0, height: 0 };
  }

  let minX = Infinity,
    maxX = -Infinity;
  let minY = Infinity,
    maxY = -Infinity;

  for (const point of stroke.localPoints) {
    const x = point.x * stroke.stretchFactor;
    const y = point.y;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  // 考虑旋转
  const cos = Math.cos(stroke.rotation);
  const sin = Math.sin(stroke.rotation);

  // 计算旋转后的边界
  const corners = [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: minX, y: maxY },
    { x: maxX, y: maxY },
  ];

  let rotMinX = Infinity,
    rotMaxX = -Infinity;
  let rotMinY = Infinity,
    rotMaxY = -Infinity;

  for (const corner of corners) {
    const rx = corner.x * cos - corner.y * sin;
    const ry = corner.x * sin + corner.y * cos;
    rotMinX = Math.min(rotMinX, rx);
    rotMaxX = Math.max(rotMaxX, rx);
    rotMinY = Math.min(rotMinY, ry);
    rotMaxY = Math.max(rotMaxY, ry);
  }

  return {
    x: stroke.worldX + rotMinX - stroke.strokeWidth,
    y: stroke.worldY + rotMinY - stroke.strokeWidth,
    width: rotMaxX - rotMinX + stroke.strokeWidth * 2,
    height: rotMaxY - rotMinY + stroke.strokeWidth * 2,
  };
}

/**
 * 检查线条是否在视口内
 */
export function isStrokeInViewport(
  stroke: StrokeRecord,
  viewport: { x: number; y: number; width: number; height: number }
): boolean {
  const bounds = getStrokeBounds(stroke);
  const paddedViewport = {
    x: viewport.x - RENDER_CONFIG.VIEWPORT_PADDING,
    y: viewport.y - RENDER_CONFIG.VIEWPORT_PADDING,
    width: viewport.width + RENDER_CONFIG.VIEWPORT_PADDING * 2,
    height: viewport.height + RENDER_CONFIG.VIEWPORT_PADDING * 2,
  };

  return !(
    bounds.x + bounds.width < paddedViewport.x ||
    bounds.x > paddedViewport.x + paddedViewport.width ||
    bounds.y + bounds.height < paddedViewport.y ||
    bounds.y > paddedViewport.y + paddedViewport.height
  );
}

/**
 * Ramer-Douglas-Peucker 算法简化线条
 */
export function simplifyPoints(
  points: TimedPoint[],
  tolerance: number = RENDER_CONFIG.SIMPLIFY_TOLERANCE
): TimedPoint[] {
  if (points.length <= 2) return points;

  const simplified: TimedPoint[] = [points[0]];
  const stack: [number, number][] = [[0, points.length - 1]];

  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    let maxDist = 0;
    let maxIndex = start + 1;

    const dx = points[end].x - points[start].x;
    const dy = points[end].y - points[start].y;
    const lineLength = Math.sqrt(dx * dx + dy * dy);

    if (lineLength === 0) continue;

    for (let i = start + 1; i < end; i++) {
      const t =
        ((points[i].x - points[start].x) * dx + (points[i].y - points[start].y) * dy) /
        (lineLength * lineLength);
      const nearestX = points[start].x + t * dx;
      const nearestY = points[start].y + t * dy;
      const dist = Math.sqrt(
        Math.pow(points[i].x - nearestX, 2) + Math.pow(points[i].y - nearestY, 2)
      );

      if (dist > maxDist) {
        maxDist = dist;
        maxIndex = i;
      }
    }

    if (maxDist > tolerance) {
      stack.push([start, maxIndex]);
      stack.push([maxIndex, end]);
    } else {
      simplified.push(points[end]);
    }
  }

  return simplified;
}

/**
 * 检查两条线条是否可以合并（颜色、粗细相近）
 */
export function canMergeStrokes(stroke1: StrokeRecord, stroke2: StrokeRecord): boolean {
  // 检查颜色相似度
  const colorDiff = Math.abs(
    ((stroke1.brush.color >> 16) & 0xff) -
      ((stroke2.brush.color >> 16) & 0xff) +
      (((stroke1.brush.color >> 8) & 0xff) - ((stroke2.brush.color >> 8) & 0xff)) +
      ((stroke1.brush.color & 0xff) - (stroke2.brush.color & 0xff))
  );

  // 检查粗细相似度
  const widthDiff = Math.abs(stroke1.strokeWidth - stroke2.strokeWidth);

  // 检查乐器类型是否相同
  const sameInstrument = stroke1.brush.instrument === stroke2.brush.instrument;

  return (
    colorDiff < RENDER_CONFIG.COLOR_TOLERANCE &&
    widthDiff < RENDER_CONFIG.WIDTH_TOLERANCE &&
    sameInstrument
  );
}

/**
 * 合并多条线条为一个简化的 Graphics 对象
 */
export function mergeStrokes(strokes: StrokeRecord[]): PIXI.Graphics {
  const merged = new PIXI.Graphics();

  for (const stroke of strokes) {
    const simplifiedPoints = simplifyPoints(stroke.localPoints);

    if (simplifiedPoints.length < 2) continue;

    merged.lineStyle(stroke.strokeWidth, stroke.brush.color, 1);

    // 转换为世界坐标并应用变换
    const cos = Math.cos(stroke.rotation);
    const sin = Math.sin(stroke.rotation);

    merged.moveTo(
      stroke.worldX +
        simplifiedPoints[0].x * stroke.stretchFactor * cos -
        simplifiedPoints[0].y * sin,
      stroke.worldY +
        simplifiedPoints[0].x * stroke.stretchFactor * sin +
        simplifiedPoints[0].y * cos
    );

    for (let i = 1; i < simplifiedPoints.length; i++) {
      const x = simplifiedPoints[i].x * stroke.stretchFactor;
      const y = simplifiedPoints[i].y;
      merged.lineTo(stroke.worldX + x * cos - y * sin, stroke.worldY + x * sin + y * cos);
    }
  }

  return merged;
}

/**
 * 分离可见和不可见线条
 */
export function separateStrokesByViewport(
  strokes: StrokeRecord[],
  viewport: { x: number; y: number; width: number; height: number },
  recentCount: number = RENDER_CONFIG.KEEP_RECENT_STROKES
): {
  visibleStrokes: StrokeRecord[];
  invisibleStrokes: StrokeRecord[];
  recentStrokes: StrokeRecord[];
} {
  // 按创建时间排序（假设 zIndex 越大越新）
  const sorted = [...strokes].sort((a, b) => a.zIndex - b.zIndex);

  // 最近绘制的线条
  const recentStrokes = sorted.slice(-recentCount);
  const recentIds = new Set(recentStrokes.map((s) => s.id));

  // 分离可见和不可见线条
  const visibleStrokes: StrokeRecord[] = [];
  const invisibleStrokes: StrokeRecord[] = [];

  for (const stroke of strokes) {
    // 最近绘制的线条始终视为可见（支持交互）
    if (recentIds.has(stroke.id)) {
      visibleStrokes.push(stroke);
    } else if (isStrokeInViewport(stroke, viewport)) {
      visibleStrokes.push(stroke);
    } else {
      invisibleStrokes.push(stroke);
    }
  }

  return { visibleStrokes, invisibleStrokes, recentStrokes };
}

/**
 * 渲染优化主函数
 */
export function optimizeRendering(
  strokes: StrokeRecord[],
  viewport: { x: number; y: number; width: number; height: number },
  layer: PIXI.Container,
  staticLayer: PIXI.Container
): void {
  const { visibleStrokes, invisibleStrokes } = separateStrokesByViewport(strokes, viewport);

  // 清空静态层
  staticLayer.removeChildren();

  // 如果可见线条超过阈值，合并不可见线条
  if (visibleStrokes.length > RENDER_CONFIG.MAX_VISIBLE_STROKES && invisibleStrokes.length > 0) {
    // 按颜色/乐器分组
    const groups: StrokeRecord[][] = [];
    const used = new Set<string>();

    for (const stroke of invisibleStrokes) {
      if (used.has(stroke.id)) continue;

      const group = [stroke];
      used.add(stroke.id);

      for (const other of invisibleStrokes) {
        if (used.has(other.id)) continue;
        if (canMergeStrokes(stroke, other)) {
          group.push(other);
          used.add(other.id);
        }
      }

      if (group.length > 1) {
        groups.push(group);
      }
    }

    // 合并每组线条
    for (const group of groups) {
      const mergedGfx = mergeStrokes(group);
      staticLayer.addChild(mergedGfx);
    }

    // 剩余的不可见线条单独渲染（但简化）
    for (const stroke of invisibleStrokes) {
      if (!used.has(stroke.id)) {
        // 简化但不合并
        const simplifiedPoints = simplifyPoints(stroke.localPoints);
        const gfx = new PIXI.Graphics();
        gfx.lineStyle(stroke.strokeWidth, stroke.brush.color, 0.5); // 降低透明度表示静态

        const cos = Math.cos(stroke.rotation);
        const sin = Math.sin(stroke.rotation);

        if (simplifiedPoints.length >= 2) {
          gfx.moveTo(
            stroke.worldX +
              simplifiedPoints[0].x * stroke.stretchFactor * cos -
              simplifiedPoints[0].y * sin,
            stroke.worldY +
              simplifiedPoints[0].x * stroke.stretchFactor * sin +
              simplifiedPoints[0].y * cos
          );

          for (let i = 1; i < simplifiedPoints.length; i++) {
            const x = simplifiedPoints[i].x * stroke.stretchFactor;
            const y = simplifiedPoints[i].y;
            gfx.lineTo(stroke.worldX + x * cos - y * sin, stroke.worldY + x * sin + y * cos);
          }
        }

        staticLayer.addChild(gfx);
      }
    }
  }

  // 确保可见线条在主层中可见
  for (const stroke of visibleStrokes) {
    if (layer.getChildIndex(stroke.container) === -1) {
      layer.addChild(stroke.container);
    }
  }
}
