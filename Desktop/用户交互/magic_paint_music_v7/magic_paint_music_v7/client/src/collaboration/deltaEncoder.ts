/**
 * Delta 编码器 - 压缩笔触数据传输
 */
import type { TimedPoint } from '../canvas/strokeCore';

// 编码配置
const ENCODER_CONFIG = {
  MAX_DELTA: 127, // 使用 Int8 存储增量
  RESET_INTERVAL: 50, // 每 50 个点发送一次绝对坐标
};

/**
 * 编码 TimedPoint 数组为 ArrayBuffer
 */
export function encodePoints(points: TimedPoint[]): ArrayBuffer {
  if (points.length === 0) {
    return new ArrayBuffer(0);
  }

  // 使用更保守的缓冲区大小预估
  // 每个点最大可能需要: 1 byte (flag) + 12 bytes (3 Float32) = 13 bytes
  // 头部: 1 byte (版本) + 4 bytes (点数量) = 5 bytes
  const maxBytesPerPoint = 13; // 最坏情况：重置点
  const headerSize = 5;
  const estimatedSize = headerSize + points.length * maxBytesPerPoint;

  const buffer = new ArrayBuffer(estimatedSize);
  const view = new DataView(buffer);
  let offset = 0;

  // 写入版本号
  view.setUint8(offset++, 1);

  // 写入点数量
  view.setUint32(offset, points.length);
  offset += 4;

  // 写入第一个点（绝对坐标）
  const first = points[0];
  view.setFloat32(offset, first.x);
  offset += 4;
  view.setFloat32(offset, first.y);
  offset += 4;
  view.setFloat32(offset, first.t);
  offset += 4;

  let lastX = first.x;
  let lastY = first.y;
  let lastT = first.t;

  // 写入后续点（增量编码）
  for (let i = 1; i < points.length; i++) {
    const point = points[i];

    // 计算增量
    let dx = point.x - lastX;
    let dy = point.y - lastY;
    let dt = point.t - lastT;

    // 检查是否需要发送重置点（绝对坐标）
    const needsReset =
      i % ENCODER_CONFIG.RESET_INTERVAL === 0 ||
      Math.abs(dx) > ENCODER_CONFIG.MAX_DELTA ||
      Math.abs(dy) > ENCODER_CONFIG.MAX_DELTA ||
      Math.abs(dt) > ENCODER_CONFIG.MAX_DELTA;

    if (needsReset) {
      // 写入重置标志 (1) + 绝对坐标
      view.setUint8(offset++, 1);
      view.setFloat32(offset, point.x);
      offset += 4;
      view.setFloat32(offset, point.y);
      offset += 4;
      view.setFloat32(offset, point.t);
      offset += 4;
    } else {
      // 写入增量标志 (0) + Int8 增量
      view.setUint8(offset++, 0);
      view.setInt8(offset++, Math.max(-128, Math.min(127, Math.round(dx))));
      view.setInt8(offset++, Math.max(-128, Math.min(127, Math.round(dy))));
      view.setInt8(offset++, Math.max(-128, Math.min(127, Math.round(dt))));
    }

    lastX = point.x;
    lastY = point.y;
    lastT = point.t;
  }

  // 裁剪到实际使用的大小
  return buffer.slice(0, offset);
}

/**
 * 从 ArrayBuffer 解码 TimedPoint 数组
 */
export function decodePoints(buffer: ArrayBuffer): TimedPoint[] {
  if (buffer.byteLength === 0) {
    return [];
  }

  const view = new DataView(buffer);
  let offset = 0;

  // 读取版本号
  const version = view.getUint8(offset++);
  if (version !== 1) {
    console.warn(`[DeltaEncoder] 不支持的版本: ${version}`);
    return [];
  }

  // 读取点数量
  const count = view.getUint32(offset);
  offset += 4;

  const points: TimedPoint[] = [];

  // 读取第一个点（绝对坐标）
  const firstX = view.getFloat32(offset);
  offset += 4;
  const firstY = view.getFloat32(offset);
  offset += 4;
  const firstT = view.getFloat32(offset);
  offset += 4;

  points.push({ x: firstX, y: firstY, t: firstT });

  let lastX = firstX;
  let lastY = firstY;
  let lastT = firstT;

  // 读取后续点
  for (let i = 1; i < count; i++) {
    // 读取标志位
    const isReset = view.getUint8(offset++) === 1;

    let x: number, y: number, t: number;

    if (isReset) {
      // 绝对坐标
      x = view.getFloat32(offset);
      offset += 4;
      y = view.getFloat32(offset);
      offset += 4;
      t = view.getFloat32(offset);
      offset += 4;
    } else {
      // 增量坐标
      const dx = view.getInt8(offset++);
      const dy = view.getInt8(offset++);
      const dt = view.getInt8(offset++);

      x = lastX + dx;
      y = lastY + dy;
      t = lastT + dt;
    }

    points.push({ x, y, t });

    lastX = x;
    lastY = y;
    lastT = t;
  }

  return points;
}

/**
 * 计算压缩率
 */
export function calculateCompressionRatio(originalSize: number, compressedSize: number): number {
  if (originalSize === 0) return 0;
  return ((originalSize - compressedSize) / originalSize) * 100;
}

/**
 * 获取编码配置
 */
export function getEncoderConfig() {
  return { ...ENCODER_CONFIG };
}
