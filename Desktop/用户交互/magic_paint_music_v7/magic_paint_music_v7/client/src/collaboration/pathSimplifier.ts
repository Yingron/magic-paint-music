/**
 * 路径简化算法 - Ramer-Douglas-Peucker
 *
 * 用于减少STROKE_MOVE事件中的点密度，降低网络传输量
 */

import type { TimedPoint } from '../../../shared/protocol';

/**
 * 计算点到线段的垂直距离
 *
 * @param point - 待计算的点
 * @param lineStart - 线段起点
 * @param lineEnd - 线段终点
 * @returns 垂直距离
 */
function perpendicularDistance(
  point: TimedPoint,
  lineStart: TimedPoint,
  lineEnd: TimedPoint
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;

  // 线段长度为0时，返回点到起点的距离
  if (dx === 0 && dy === 0) {
    return Math.sqrt(
      Math.pow(point.x - lineStart.x, 2) + Math.pow(point.y - lineStart.y, 2)
    );
  }

  // 计算点到直线的垂直距离
  const numerator = Math.abs(
    dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x
  );
  const denominator = Math.sqrt(dx * dx + dy * dy);

  return numerator / denominator;
}

/**
 * Ramer-Douglas-Peucker 算法递归实现
 *
 * @param points - 点数组
 * @param epsilon - 容差阈值，点与线段的距离小于此值时会被移除
 * @param startIndex - 起始索引
 * @param endIndex - 结束索引
 * @returns 简化后的点索引数组
 */
function rdpRecursive(
  points: TimedPoint[],
  epsilon: number,
  startIndex: number,
  endIndex: number
): number[] {
  // 如果点数少于3个，直接返回所有索引
  if (endIndex - startIndex < 2) {
    return [startIndex, endIndex];
  }

  let maxDistance = 0;
  let maxIndex = startIndex;

  // 找到距离起点-终点线段最远的点
  for (let i = startIndex + 1; i < endIndex; i++) {
    const distance = perpendicularDistance(
      points[i],
      points[startIndex],
      points[endIndex]
    );

    if (distance > maxDistance) {
      maxDistance = distance;
      maxIndex = i;
    }
  }

  // 如果最大距离大于阈值，递归处理
  if (maxDistance > epsilon) {
    const leftIndices = rdpRecursive(points, epsilon, startIndex, maxIndex);
    const rightIndices = rdpRecursive(points, epsilon, maxIndex, endIndex);

    // 合并结果，去除重复的中间点
    return [...leftIndices.slice(0, -1), ...rightIndices];
  } else {
    // 距离小于阈值，只保留起点和终点
    return [startIndex, endIndex];
  }
}

/**
 * 简化路径点数组
 *
 * @param points - 原始点数组
 * @param epsilon - 容差阈值（像素），默认为2
 * @returns 简化后的点数组
 */
export function simplifyPath(
  points: TimedPoint[],
  epsilon: number = 2
): TimedPoint[] {
  if (points.length <= 2) {
    return [...points];
  }

  const indices = rdpRecursive(points, epsilon, 0, points.length - 1);

  // 根据索引提取简化后的点
  return indices.map((index) => points[index]);
}

/**
 * 基于时间间隔的采样简化
 *
 * 适用于需要保持时间连续性的场景
 *
 * @param points - 原始点数组
 * @param interval - 采样间隔（毫秒），默认为16ms（约60fps）
 * @returns 采样后的点数组
 */
export function sampleByTime(
  points: TimedPoint[],
  interval: number = 16
): TimedPoint[] {
  if (points.length === 0) {
    return [];
  }

  const result: TimedPoint[] = [points[0]];
  let lastTimestamp = points[0].t;

  for (let i = 1; i < points.length; i++) {
    if (points[i].t - lastTimestamp >= interval) {
      result.push(points[i]);
      lastTimestamp = points[i].t;
    }
  }

  // 确保最后一个点被包含
  if (result[result.length - 1] !== points[points.length - 1]) {
    result.push(points[points.length - 1]);
  }

  return result;
}

/**
 * 基于距离的采样简化
 *
 * 适用于需要保持空间连续性的场景
 *
 * @param points - 原始点数组
 * @param minDistance - 最小距离（像素），默认为5
 * @returns 采样后的点数组
 */
export function sampleByDistance(
  points: TimedPoint[],
  minDistance: number = 5
): TimedPoint[] {
  if (points.length === 0) {
    return [];
  }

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

  // 确保最后一个点被包含
  if (result[result.length - 1] !== points[points.length - 1]) {
    result.push(points[points.length - 1]);
  }

  return result;
}

/**
 * 混合简化策略
 *
 * 结合RDP算法和时间采样，在保证视觉质量的同时减少点数
 *
 * @param points - 原始点数组
 * @param options - 简化选项
 * @returns 简化后的点数组
 */
export interface SimplifyOptions {
  /** RDP容差阈值 */
  epsilon?: number;
  /** 时间采样间隔 */
  timeInterval?: number;
  /** 距离采样间隔 */
  distanceInterval?: number;
  /** 是否启用RDP算法 */
  enableRDP?: boolean;
  /** 是否启用时间采样 */
  enableTimeSampling?: boolean;
  /** 是否启用距离采样 */
  enableDistanceSampling?: boolean;
}

export function simplifyPathAdvanced(
  points: TimedPoint[],
  options: SimplifyOptions = {}
): TimedPoint[] {
  const {
    epsilon = 2,
    timeInterval = 16,
    distanceInterval = 5,
    enableRDP = true,
    enableTimeSampling = false,
    enableDistanceSampling = false,
  } = options;

  let result = [...points];

  // 按顺序应用各种简化策略
  if (enableDistanceSampling) {
    result = sampleByDistance(result, distanceInterval);
  }

  if (enableTimeSampling) {
    result = sampleByTime(result, timeInterval);
  }

  if (enableRDP) {
    result = simplifyPath(result, epsilon);
  }

  return result;
}

/**
 * 计算简化率
 *
 * @param originalCount - 原始点数
 * @param simplifiedCount - 简化后点数
 * @returns 简化率（0-1之间，越小表示简化效果越好）
 */
export function calculateSimplificationRate(
  originalCount: number,
  simplifiedCount: number
): number {
  if (originalCount === 0) return 0;
  return 1 - simplifiedCount / originalCount;
}

/**
 * 估算数据压缩率
 *
 * @param originalPoints - 原始点数组
 * @param simplifiedPoints - 简化后点数组
 * @returns 压缩率（0-1之间，越大表示压缩效果越好）
 */
export function estimateCompressionRate(
  originalPoints: TimedPoint[],
  simplifiedPoints: TimedPoint[]
): number {
  // 每个点大约占用 3 * 8 字节（x, y, t）
  const originalSize = originalPoints.length * 24;
  const simplifiedSize = simplifiedPoints.length * 24;

  if (originalSize === 0) return 0;
  return 1 - simplifiedSize / originalSize;
}