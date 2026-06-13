/**
 * 数据压缩工具 - 增量编码 + Varint + 二进制格式
 *
 * 优化策略：
 * 1. 增量编码：坐标使用相对偏移（相对于前一点）
 * 2. Varint 编码：小整数用更少字节
 * 3. 时间戳：使用相对于起始点的偏移（uint16）
 */
import type { TimedPoint } from '../canvas/strokeCore';

// 最大坐标值（用于量化）
const COORD_SCALE = 1000;
// 最大时间偏移（毫秒）
const MAX_TIME_OFFSET = 65535;

/**
 * Varint 编码 - 将数字编码为变长字节数组
 */
export function varintEncode(value: number): Uint8Array {
  const result: number[] = [];

  if (value < 0) {
    // Zigzag 编码负数
    value = (value << 1) ^ (value >> 31);
  }

  do {
    let byte = value & 0x7f;
    value >>>= 7;
    if (value > 0) {
      byte |= 0x80;
    }
    result.push(byte);
  } while (value > 0);

  return new Uint8Array(result);
}

/**
 * Varint 解码
 */
export function varintDecode(data: Uint8Array, offset: number): { value: number; length: number } {
  let result = 0;
  let shift = 0;
  let byte: number;
  let length = 0;

  do {
    byte = data[offset + length];
    result |= (byte & 0x7f) << shift;
    shift += 7;
    length++;
  } while ((byte & 0x80) !== 0);

  // Zigzag 解码负数
  if (result & 1) {
    result = ~(result >>> 1);
  } else {
    result >>>= 1;
  }

  return { value: result, length };
}

/**
 * 压缩单点数据（相对于前一点的增量）
 */
export function compressPoint(point: TimedPoint, prevPoint: TimedPoint | null): Uint8Array {
  if (!prevPoint) {
    // 第一个点，使用绝对坐标
    const x = Math.round(point.x * COORD_SCALE);
    const y = Math.round(point.y * COORD_SCALE);

    const xBytes = varintEncode(x);
    const yBytes = varintEncode(y);
    const tBytes = varintEncode(point.t);

    const result = new Uint8Array(2 + xBytes.length + yBytes.length + tBytes.length);
    result[0] = 0x00; // 标记：绝对坐标
    result[1] = point.t > MAX_TIME_OFFSET ? 0x01 : 0x00; // 时间是否超过最大值

    let offset = 2;
    result.set(xBytes, offset);
    offset += xBytes.length;
    result.set(yBytes, offset);
    offset += yBytes.length;

    if (point.t > MAX_TIME_OFFSET) {
      // 使用4字节存储时间戳
      const tBuffer = new ArrayBuffer(4);
      new DataView(tBuffer).setUint32(0, point.t);
      result.set(new Uint8Array(tBuffer), offset);
    } else {
      result.set(tBytes, offset);
    }

    return result;
  }

  // 增量编码
  const dx = Math.round((point.x - prevPoint.x) * COORD_SCALE);
  const dy = Math.round((point.y - prevPoint.y) * COORD_SCALE);
  const dt = point.t - prevPoint.t;

  const dxBytes = varintEncode(dx);
  const dyBytes = varintEncode(dy);
  const dtBytes = varintEncode(Math.min(dt, MAX_TIME_OFFSET));

  const result = new Uint8Array(1 + dxBytes.length + dyBytes.length + dtBytes.length);
  result[0] = 0x01; // 标记：增量坐标

  let offset = 1;
  result.set(dxBytes, offset);
  offset += dxBytes.length;
  result.set(dyBytes, offset);
  offset += dyBytes.length;
  result.set(dtBytes, offset);

  return result;
}

/**
 * 解压单点数据
 */
export function decompressPoint(
  data: Uint8Array,
  offset: number,
  prevPoint: TimedPoint | null
): { point: TimedPoint; length: number } {
  const flag = data[offset];
  let pos = offset + 1;

  if (flag === 0x00) {
    // 绝对坐标
    const timeFlag = data[pos++];

    const xResult = varintDecode(data, pos);
    pos += xResult.length;

    const yResult = varintDecode(data, pos);
    pos += yResult.length;

    let t: number;
    if (timeFlag === 0x01) {
      // 4字节时间戳
      const tBuffer = new DataView(data.buffer, pos, 4);
      t = tBuffer.getUint32(0);
      pos += 4;
    } else {
      const tResult = varintDecode(data, pos);
      t = tResult.value;
      pos += tResult.length;
    }

    return {
      point: {
        x: xResult.value / COORD_SCALE,
        y: yResult.value / COORD_SCALE,
        t,
      },
      length: pos - offset,
    };
  }

  // 增量坐标
  const dxResult = varintDecode(data, pos);
  pos += dxResult.length;

  const dyResult = varintDecode(data, pos);
  pos += dyResult.length;

  const dtResult = varintDecode(data, pos);
  pos += dtResult.length;

  if (!prevPoint) {
    throw new Error('增量编码需要前一个点');
  }

  return {
    point: {
      x: prevPoint.x + dxResult.value / COORD_SCALE,
      y: prevPoint.y + dyResult.value / COORD_SCALE,
      t: prevPoint.t + dtResult.value,
    },
    length: pos - offset,
  };
}

/**
 * 压缩点数组
 */
export function compressPoints(points: TimedPoint[]): Uint8Array {
  if (points.length === 0) {
    return new Uint8Array([0x00]);
  }

  // 计算总大小
  let totalSize = 2; // 版本 + 点数量
  const encodedPoints: Uint8Array[] = [];
  let prevPoint: TimedPoint | null = null;

  for (const point of points) {
    const encoded = compressPoint(point, prevPoint);
    encodedPoints.push(encoded);
    totalSize += encoded.length;
    prevPoint = point;
  }

  // 组装结果
  const result = new Uint8Array(totalSize);
  result[0] = 0x01; // 版本号

  // 点数量（Varint）
  const countBytes = varintEncode(points.length);
  result.set(countBytes, 1);

  let offset = 1 + countBytes.length;
  for (const encoded of encodedPoints) {
    result.set(encoded, offset);
    offset += encoded.length;
  }

  return result;
}

/**
 * 解压点数组
 */
export function decompressPoints(data: Uint8Array): TimedPoint[] {
  if (data.length === 0 || data[0] === 0x00) {
    return [];
  }

  if (data[0] !== 0x01) {
    throw new Error('不支持的版本号');
  }

  const points: TimedPoint[] = [];
  let pos = 1;

  // 读取点数量
  const countResult = varintDecode(data, pos);
  const count = countResult.value;
  pos += countResult.length;

  let prevPoint: TimedPoint | null = null;

  for (let i = 0; i < count; i++) {
    const result = decompressPoint(data, pos, prevPoint);
    points.push(result.point);
    prevPoint = result.point;
    pos += result.length;
  }

  return points;
}

/**
 * 将二进制数据转换为 Base64（用于兼容不支持二进制的 WebSocket）
 */
export function bytesToBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

/**
 * 将 Base64 转换为二进制数据
 */
export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * 计算压缩率
 */
export function getCompressionRatio(originalSize: number, compressedSize: number): number {
  return ((originalSize - compressedSize) / originalSize) * 100;
}

/**
 * 统计压缩效果
 */
export function analyzeCompression(points: TimedPoint[]): {
  originalSize: number;
  compressedSize: number;
  ratio: number;
} {
  // 估算 JSON 大小（假设每个点约 40 字节）
  const originalSize = points.length * 40;

  // 压缩后的大小
  const compressed = compressPoints(points);
  const compressedSize = compressed.length;

  return {
    originalSize,
    compressedSize,
    ratio: getCompressionRatio(originalSize, compressedSize),
  };
}
