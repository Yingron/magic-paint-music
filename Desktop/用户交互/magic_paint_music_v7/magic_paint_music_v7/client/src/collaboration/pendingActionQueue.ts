/**
 * 批量操作队列
 *
 * 本地缓存用户的绘制事件，定时批量提交到服务器
 * 支持路径简化、重试机制和本地持久化
 */

import type {
  BatchAction,
  BatchActionType,
  BatchActionsRequest,
  BatchActionsResponse,
  BatchConfig,
  StrokeStartPayload,
  StrokeMovePayload,
  StrokeEndPayload,
  TransformPayload,
  DeleteStrokePayload,
} from '../../../shared/protocol';
import { simplifyPathAdvanced, type SimplifyOptions } from './pathSimplifier';

/**
 * 批量操作队列配置
 */
const DEFAULT_CONFIG: BatchConfig = {
  flushInterval: 30, // 30ms
  maxBatchSize: 50,
  maxRetries: 3,
  enablePersistence: true,
};

/**
 * 本地持久化存储键
 */
const STORAGE_KEY = 'batch_actions_queue';
const STORAGE_KEY_RETRY = 'batch_actions_retry';

/**
 * 批量操作队列类
 */
export class PendingActionQueue {
  private queue: BatchAction[] = [];
  private retryQueue: Map<string, { actions: BatchAction[]; retryCount: number }> = new Map();
  private config: BatchConfig;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private isFlushing = false;
  private socket: any = null; // Socket.IO socket instance
  private currentStrokeMoves: Map<string, StrokeMovePayload> = new Map(); // 用于合并同一笔触的连续MOVE

  constructor(config: Partial<BatchConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    // 加载持久化数据
    if (this.config.enablePersistence) {
      this.loadFromStorage();
    }
  }

  /**
   * 设置Socket.IO实例
   *
   * @param socket - Socket.IO socket实例
   */
  setSocket(socket: any): void {
    this.socket = socket;
  }

  /**
   * 添加操作到队列
   *
   * @param type - 操作类型
   * @param payload - 操作载荷
   */
  enqueue<T extends BatchActionType>(
    type: T,
    payload: T extends 'STROKE_START'
      ? StrokeStartPayload
      : T extends 'STROKE_MOVE'
      ? StrokeMovePayload
      : T extends 'STROKE_END'
      ? StrokeEndPayload
      : T extends 'STROKE_TRANSFORM'
      ? TransformPayload
      : DeleteStrokePayload
  ): void {
    const action: BatchAction = {
      type,
      payload: payload as any,
      timestamp: Date.now(),
      actionId: this.generateActionId(type, payload),
    };

    // 对于STROKE_MOVE，尝试合并
    if (type === 'STROKE_MOVE') {
      const movePayload = payload as StrokeMovePayload;
      this.mergeStrokeMove(movePayload);
    } else {
      this.queue.push(action);
    }

    // 如果队列达到最大大小，立即刷新
    if (this.queue.length >= this.config.maxBatchSize) {
      this.flush();
    } else {
      this.scheduleFlush();
    }
  }

  /**
   * 合并同一笔触的连续STROKE_MOVE操作
   *
   * @param movePayload - 新的MOVE操作载荷
   */
  private mergeStrokeMove(movePayload: StrokeMovePayload): void {
    const existing = this.currentStrokeMoves.get(movePayload.strokeId);

    if (existing) {
      // 合并点数组
      const mergedPoints = [...existing.points, ...movePayload.points];

      // 应用路径简化
      const simplifiedPoints = simplifyPathAdvanced(mergedPoints, {
        epsilon: 2,
        enableRDP: true,
        enableDistanceSampling: true,
        distanceInterval: 5,
      });

      const mergedMove: StrokeMovePayload = {
        ...existing,
        points: simplifiedPoints,
        timestamp: Date.now(),
      };

      this.currentStrokeMoves.set(movePayload.strokeId, mergedMove);

      // 更新队列中的对应操作
      const index = this.queue.findIndex(
        (a) => a.type === 'STROKE_MOVE' && (a.payload as StrokeMovePayload).strokeId === movePayload.strokeId
      );

      if (index >= 0) {
        this.queue[index] = {
          ...this.queue[index],
          payload: mergedMove,
          timestamp: Date.now(),
        };
      } else {
        this.queue.push({
          type: 'STROKE_MOVE',
          payload: mergedMove,
          timestamp: Date.now(),
          actionId: this.generateActionId('STROKE_MOVE', mergedMove),
        });
      }
    } else {
      // 第一次MOVE，直接添加
      this.currentStrokeMoves.set(movePayload.strokeId, movePayload);
      this.queue.push({
        type: 'STROKE_MOVE',
        payload: movePayload,
        timestamp: Date.now(),
        actionId: this.generateActionId('STROKE_MOVE', movePayload),
      });
    }
  }

  /**
   * 清理笔触的MOVE缓存（在STROKE_END时调用）
   *
   * @param strokeId - 笔触ID
   */
  clearStrokeMove(strokeId: string): void {
    this.currentStrokeMoves.delete(strokeId);
  }

  /**
   * 生成操作ID
   *
   * @param type - 操作类型
   * @param payload - 操作载荷
   * @returns 操作ID
   */
  private generateActionId(type: BatchActionType, payload: any): string {
    const baseId = `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 对于有strokeId的操作，包含strokeId
    if (payload.strokeId) {
      return `${payload.strokeId}_${baseId}`;
    }

    return baseId;
  }

  /**
   * 安排定时刷新
   */
  private scheduleFlush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
    }

    this.flushTimer = setTimeout(() => {
      this.flush();
    }, this.config.flushInterval);
  }

  /**
   * 刷新队列，批量发送操作到服务器
   */
  private async flush(): Promise<void> {
    if (this.isFlushing || this.queue.length === 0 || !this.socket?.connected) {
      return;
    }

    this.isFlushing = true;

    // 取出队列中的所有操作
    const actions = [...this.queue];
    this.queue = [];

    // 清除定时器
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    try {
      const batchId = this.generateBatchId();
      const request: BatchActionsRequest = {
        actions,
        batchId,
      };

      // 发送批量操作
      await this.sendBatchActions(request);

      // 成功后保存到持久化存储（用于调试）
      if (this.config.enablePersistence) {
        this.saveToStorage();
      }
    } catch (error) {
      console.error('[PendingActionQueue] 批量发送失败:', error);

      // 失败后重新加入队列
      this.queue.unshift(...actions);

      // 如果启用了持久化，保存到重试队列
      if (this.config.enablePersistence) {
        this.saveToRetryQueue(actions);
      }
    } finally {
      this.isFlushing = false;

      // 如果队列中还有操作，继续刷新
      if (this.queue.length > 0) {
        this.scheduleFlush();
      }
    }
  }

  /**
   * 发送批量操作到服务器
   *
   * @param request - 批量操作请求
   */
  private sendBatchActions(request: BatchActionsRequest): Promise<BatchActionsResponse> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('Socket未连接'));
        return;
      }

      this.socket.emit('batch:actions', request, (response: BatchActionsResponse) => {
        if (response.batchId === request.batchId) {
          resolve(response);
        } else {
          reject(new Error('批次ID不匹配'));
        }
      });

      // 设置超时
      setTimeout(() => {
        reject(new Error('批量操作超时'));
      }, 5000);
    });
  }

  /**
   * 生成批次ID
   *
   * @returns 批次ID
   */
  private generateBatchId(): string {
    return `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 重试失败的批量操作
   *
   * @param batchId - 批次ID
   */
  async retryBatch(batchId: string): Promise<void> {
    const retryData = this.retryQueue.get(batchId);

    if (!retryData) {
      console.warn(`[PendingActionQueue] 批次 ${batchId} 不存在或已重试`);
      return;
    }

    if (retryData.retryCount >= this.config.maxRetries) {
      console.error(`[PendingActionQueue] 批次 ${batchId} 达到最大重试次数`);
      this.retryQueue.delete(batchId);
      this.saveRetryQueueToStorage();
      return;
    }

    try {
      const request: BatchActionsRequest = {
        actions: retryData.actions,
        batchId,
      };

      await this.sendBatchActions(request);

      // 重试成功，删除重试队列
      this.retryQueue.delete(batchId);
      this.saveRetryQueueToStorage();
    } catch (error) {
      console.error(`[PendingActionQueue] 批次 ${batchId} 重试失败:`, error);

      // 增加重试计数
      retryData.retryCount++;
      this.retryQueue.set(batchId, retryData);
      this.saveRetryQueueToStorage();

      // 指数退避
      const delay = Math.pow(2, retryData.retryCount) * 1000;
      setTimeout(() => this.retryBatch(batchId), delay);
    }
  }

  /**
   * 保存到本地存储
   */
  private saveToStorage(): void {
    if (!this.config.enablePersistence) return;

    try {
      const data = {
        queue: this.queue,
        timestamp: Date.now(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('[PendingActionQueue] 保存到本地存储失败:', error);
    }
  }

  /**
   * 从本地存储加载
   */
  private loadFromStorage(): void {
    if (!this.config.enablePersistence) return;

    try {
      const data = localStorage.getItem(STORAGE_KEY);

      if (data) {
        const parsed = JSON.parse(data);

        // 只加载最近1分钟的数据
        if (Date.now() - parsed.timestamp < 60000) {
          this.queue = parsed.queue || [];
        } else {
          localStorage.removeItem(STORAGE_KEY);
        }
      }

      // 加载重试队列
      this.loadRetryQueueFromStorage();
    } catch (error) {
      console.error('[PendingActionQueue] 从本地存储加载失败:', error);
    }
  }

  /**
   * 保存重试队列到本地存储
   */
  private saveRetryQueueToStorage(): void {
    if (!this.config.enablePersistence) return;

    try {
      const data = Array.from(this.retryQueue.entries());
      localStorage.setItem(STORAGE_KEY_RETRY, JSON.stringify(data));
    } catch (error) {
      console.error('[PendingActionQueue] 保存重试队列失败:', error);
    }
  }

  /**
   * 从本地存储加载重试队列
   */
  private loadRetryQueueFromStorage(): void {
    if (!this.config.enablePersistence) return;

    try {
      const data = localStorage.getItem(STORAGE_KEY_RETRY);

      if (data) {
        const parsed = JSON.parse(data);
        this.retryQueue = new Map(parsed);
      }
    } catch (error) {
      console.error('[PendingActionQueue] 加载重试队列失败:', error);
    }
  }

  /**
   * 保存到重试队列
   *
   * @param actions - 操作列表
   */
  private saveToRetryQueue(actions: BatchAction[]): void {
    const batchId = this.generateBatchId();
    this.retryQueue.set(batchId, {
      actions,
      retryCount: 0,
    });
    this.saveRetryQueueToStorage();
  }

  /**
   * 清空队列
   */
  clear(): void {
    this.queue = [];
    this.currentStrokeMoves.clear();

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.config.enablePersistence) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  /**
   * 获取队列状态
   *
   * @returns 队列状态信息
   */
  getStatus(): {
    queueSize: number;
    retryQueueSize: number;
    isFlushing: boolean;
    pendingStrokeMoves: number;
  } {
    return {
      queueSize: this.queue.length,
      retryQueueSize: this.retryQueue.size,
      isFlushing: this.isFlushing,
      pendingStrokeMoves: this.currentStrokeMoves.size,
    };
  }

  /**
   * 销毁队列，清理资源
   */
  destroy(): void {
    this.clear();
    this.retryQueue.clear();

    if (this.config.enablePersistence) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY_RETRY);
    }
  }
}

/**
 * 创建全局批量操作队列实例
 */
export const createPendingActionQueue = (config?: Partial<BatchConfig>): PendingActionQueue => {
  return new PendingActionQueue(config);
};