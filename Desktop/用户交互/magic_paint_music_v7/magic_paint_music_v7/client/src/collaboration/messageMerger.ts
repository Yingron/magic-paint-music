/**
 * 消息合并器 - 批量发送笔触增量数据，减少网络 IO
 */
import type { TimedPoint } from '../canvas/strokeCore';

// 合并配置
const MERGE_CONFIG = {
  BATCH_INTERVAL_MS: 30, // 合并时间窗口
  MAX_BATCH_SIZE: 10, // 最大批量大小
};

export interface StrokeMoveMessage {
  strokeId: string;
  points: TimedPoint[];
  timestamp: number;
}

type PendingCallback = (messages: StrokeMoveMessage[]) => void;

class MessageMerger {
  private pendingMessages: StrokeMoveMessage[] = [];
  private batchTimer: ReturnType<typeof setTimeout> | null = null;
  private callback: PendingCallback | null = null;
  private enabled = true;

  /**
   * 设置回调函数
   */
  setCallback(callback: PendingCallback): void {
    this.callback = callback;
  }

  /**
   * 添加消息到待发送队列
   */
  addMessage(message: StrokeMoveMessage): void {
    if (!this.enabled) {
      // 立即发送
      this.callback?.([message]);
      return;
    }

    // 合并到现有消息（同一笔触）
    const existing = this.pendingMessages.find((m) => m.strokeId === message.strokeId);
    if (existing) {
      existing.points.push(...message.points);
      existing.timestamp = message.timestamp;
    } else {
      this.pendingMessages.push({ ...message });
    }

    // 检查是否需要立即发送
    if (this.pendingMessages.length >= MERGE_CONFIG.MAX_BATCH_SIZE) {
      this.flush();
    } else {
      this.scheduleFlush();
    }
  }

  /**
   * 调度批量发送
   */
  private scheduleFlush(): void {
    if (this.batchTimer) return;

    this.batchTimer = setTimeout(() => {
      this.flush();
    }, MERGE_CONFIG.BATCH_INTERVAL_MS);
  }

  /**
   * 发送所有待处理消息
   */
  flush(): void {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }

    if (this.pendingMessages.length > 0 && this.callback) {
      const messages = [...this.pendingMessages];
      this.pendingMessages = [];
      this.callback(messages);
    }
  }

  /**
   * 启用/禁用合并
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.flush();
    }
  }

  /**
   * 清空所有待处理消息
   */
  clear(): void {
    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
      this.batchTimer = null;
    }
    this.pendingMessages = [];
  }

  /**
   * 获取待处理消息数量
   */
  get pendingCount(): number {
    return this.pendingMessages.length;
  }

  /**
   * 获取合并配置
   */
  get config() {
    return { ...MERGE_CONFIG };
  }

  /**
   * 设置合并间隔
   */
  setBatchInterval(ms: number): void {
    MERGE_CONFIG.BATCH_INTERVAL_MS = Math.max(10, Math.min(200, ms));
  }

  /**
   * 设置最大批量大小
   */
  setMaxBatchSize(size: number): void {
    MERGE_CONFIG.MAX_BATCH_SIZE = Math.max(1, Math.min(50, size));
  }
}

// 全局消息合并器实例
export const messageMerger = new MessageMerger();

/**
 * 创建新的消息合并器实例
 */
export function createMessageMerger(): MessageMerger {
  return new MessageMerger();
}

/**
 * 获取合并配置
 */
export function getMergeConfig() {
  return {
    batchIntervalMs: MERGE_CONFIG.BATCH_INTERVAL_MS,
    maxBatchSize: MERGE_CONFIG.MAX_BATCH_SIZE,
  };
}
