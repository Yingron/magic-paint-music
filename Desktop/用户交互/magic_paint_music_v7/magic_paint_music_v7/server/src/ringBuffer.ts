/**
 * 环形缓冲区
 *
 * 用于存储最近的操作历史，支持增量同步
 */

export interface RingBufferItem<T> {
  /** 数据 */
  data: T;
  /** 版本号 */
  version: number;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 环形缓冲区类
 */
export class RingBuffer<T> {
  private buffer: (RingBufferItem<T> | null)[];
  private head: number = 0;
  private tail: number = 0;
  private size: number = 0;
  private currentVersion: number = 0;

  constructor(private capacity: number) {
    this.buffer = new Array(capacity).fill(null);
  }

  /**
   * 添加数据到缓冲区
   *
   * @param data - 数据
   * @returns 添加的数据项
   */
  push(data: T): RingBufferItem<T> {
    this.currentVersion++;

    const item: RingBufferItem<T> = {
      data,
      version: this.currentVersion,
      timestamp: Date.now(),
    };

    // 如果缓冲区已满，覆盖最旧的数据
    if (this.size === this.capacity) {
      this.buffer[this.head] = item;
      this.head = (this.head + 1) % this.capacity;
      this.tail = (this.tail + 1) % this.capacity;
    } else {
      this.buffer[this.tail] = item;
      this.tail = (this.tail + 1) % this.capacity;
      this.size++;
    }

    return item;
  }

  /**
   * 获取指定版本之后的所有数据
   *
   * @param fromVersion - 起始版本号（不包含）
   * @returns 数据列表
   */
  getSince(fromVersion: number): RingBufferItem<T>[] {
    const result: RingBufferItem<T>[] = [];

    // 遍历缓冲区，查找版本号大于fromVersion的数据
    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.capacity;
      const item = this.buffer[index];

      if (item && item.version > fromVersion) {
        result.push(item);
      }
    }

    return result;
  }

  /**
   * 获取指定版本范围的数据
   *
   * @param fromVersion - 起始版本号（不包含）
   * @param toVersion - 结束版本号（包含）
   * @returns 数据列表
   */
  getRange(fromVersion: number, toVersion: number): RingBufferItem<T>[] {
    const result: RingBufferItem<T>[] = [];

    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.capacity;
      const item = this.buffer[index];

      if (item && item.version > fromVersion && item.version <= toVersion) {
        result.push(item);
      }
    }

    return result;
  }

  /**
   * 获取当前版本号
   *
   * @returns 当前版本号
   */
  getCurrentVersion(): number {
    return this.currentVersion;
  }

  /**
   * 获取缓冲区大小
   *
   * @returns 当前存储的数据数量
   */
  getSize(): number {
    return this.size;
  }

  /**
   * 获取缓冲区容量
   *
   * @returns 缓冲区容量
   */
  getCapacity(): number {
    return this.capacity;
  }

  /**
   * 清空缓冲区
   */
  clear(): void {
    this.buffer.fill(null);
    this.head = 0;
    this.tail = 0;
    this.size = 0;
    this.currentVersion = 0;
  }

  /**
   * 获取所有数据
   *
   * @returns 所有数据列表
   */
  getAll(): RingBufferItem<T>[] {
    const result: RingBufferItem<T>[] = [];

    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.capacity;
      const item = this.buffer[index];

      if (item) {
        result.push(item);
      }
    }

    return result;
  }

  /**
   * 检查版本是否存在
   *
   * @param version - 版本号
   * @returns 是否存在
   */
  hasVersion(version: number): boolean {
    for (let i = 0; i < this.size; i++) {
      const index = (this.head + i) % this.capacity;
      const item = this.buffer[index];

      if (item && item.version === version) {
        return true;
      }
    }

    return false;
  }

  /**
   * 获取最早的版本号
   *
   * @returns 最早的版本号，如果缓冲区为空则返回0
   */
  getEarliestVersion(): number {
    if (this.size === 0) return 0;

    const item = this.buffer[this.head];
    return item?.version ?? 0;
  }

  /**
   * 获取版本差距
   *
   * @param fromVersion - 起始版本号
   * @returns 版本差距
   */
  getVersionGap(fromVersion: number): number {
    return this.currentVersion - fromVersion;
  }
}