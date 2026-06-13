/**
 * 历史记录管理器 — 撤销/重做功能
 *
 * 设计要点：
 * - 维护最大 50 步历史记录
 * - 存储增量操作而非整幅画布快照
 * - 支持三种操作类型：添加线条、删除线条、变换线条
 * - 撤销/重做仅影响当前用户自己的操作
 */

import type {
  HistoryAction,
  HistoryActionType,
  StrokePayload,
  TransformPayload,
} from '../../../shared/protocol';

const MAX_HISTORY_SIZE = 50;

export interface HistoryState {
  /** 历史记录栈 */
  stack: HistoryAction[];
  /** 当前位置指针（指向下一个要执行的操作） */
  pointer: number;
  /** 是否可以撤销 */
  canUndo: boolean;
  /** 是否可以重做 */
  canRedo: boolean;
}

/**
 * 历史记录管理器类
 */
export class HistoryManager {
  private stack: HistoryAction[] = [];
  private pointer: number = 0;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  /**
   * 设置当前用户ID（用于过滤历史操作）
   */
  setUserId(userId: string): void {
    this.userId = userId;
  }

  /**
   * 获取当前状态
   */
  getState(): HistoryState {
    return {
      stack: this.stack,
      pointer: this.pointer,
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
    };
  }

  /**
   * 是否可以撤销
   */
  canUndo(): boolean {
    // 查找当前用户在 pointer 之前的操作
    for (let i = this.pointer - 1; i >= 0; i--) {
      if (this.stack[i]?.userId === this.userId) {
        return true;
      }
    }
    return false;
  }

  /**
   * 是否可以重做
   */
  canRedo(): boolean {
    // 查找当前用户在 pointer 之后的操作
    for (let i = this.pointer; i < this.stack.length; i++) {
      if (this.stack[i]?.userId === this.userId) {
        return true;
      }
    }
    return false;
  }

  /**
   * 推入新操作（绘制完成、删除线条等）
   * 注意：推入新操作会清除重做栈
   */
  push(action: HistoryAction): void {
    // 清除当前位置之后的记录（放弃重做）
    this.stack = this.stack.slice(0, this.pointer);

    // 添加新操作
    this.stack.push(action);
    this.pointer = this.stack.length;

    // 限制历史记录大小
    if (this.stack.length > MAX_HISTORY_SIZE) {
      const excess = this.stack.length - MAX_HISTORY_SIZE;
      this.stack = this.stack.slice(excess);
      this.pointer = Math.max(0, this.pointer - excess);
    }
  }

  /**
   * 推入添加线条操作
   */
  pushStrokeAdd(stroke: StrokePayload): void {
    this.push({
      type: 'stroke_add',
      userId: this.userId,
      timestamp: Date.now(),
      stroke,
    });
  }

  /**
   * 推入删除线条操作
   */
  pushStrokeDelete(deletedStroke: StrokePayload): void {
    this.push({
      type: 'stroke_delete',
      userId: this.userId,
      timestamp: Date.now(),
      deletedStroke,
      strokeId: deletedStroke.id,
    });
  }

  /**
   * 推入变换线条操作
   */
  pushStrokeTransform(
    strokeId: string,
    before: Partial<StrokePayload>,
    after: Partial<StrokePayload>
  ): void {
    this.push({
      type: 'stroke_transform',
      userId: this.userId,
      timestamp: Date.now(),
      strokeId,
      before,
      after,
    });
  }

  /**
   * 撤销操作
   * 返回需要执行的反向操作，或 null 表示无法撤销
   */
  undo(): HistoryAction | null {
    // 从当前位置向前查找当前用户的操作
    for (let i = this.pointer - 1; i >= 0; i--) {
      const action = this.stack[i];
      if (action?.userId === this.userId) {
        this.pointer = i;
        return this.createReverseAction(action);
      }
    }
    return null;
  }

  /**
   * 重做操作
   * 返回需要重新执行的操作，或 null 表示无法重做
   */
  redo(): HistoryAction | null {
    // 从当前位置向后查找当前用户的操作
    for (let i = this.pointer; i < this.stack.length; i++) {
      const action = this.stack[i];
      if (action?.userId === this.userId) {
        this.pointer = i + 1;
        return action;
      }
    }
    return null;
  }

  /**
   * 创建反向操作（用于撤销）
   */
  private createReverseAction(action: HistoryAction): HistoryAction {
    switch (action.type) {
      case 'stroke_add':
        // 添加的反向是删除
        return {
          type: 'stroke_delete',
          userId: this.userId,
          timestamp: Date.now(),
          deletedStroke: action.stroke!,
          strokeId: action.stroke!.id,
        };
      case 'stroke_delete':
        // 删除的反向是添加
        return {
          type: 'stroke_add',
          userId: this.userId,
          timestamp: Date.now(),
          stroke: action.deletedStroke!,
        };
      case 'stroke_transform':
        // 变换的反向是恢复原状态
        return {
          type: 'stroke_transform',
          userId: this.userId,
          timestamp: Date.now(),
          strokeId: action.strokeId!,
          before: action.after,
          after: action.before,
        };
      default:
        return action;
    }
  }

  /**
   * 清空历史记录
   */
  clear(): void {
    this.stack = [];
    this.pointer = 0;
  }

  /**
   * 获取历史记录数量
   */
  get size(): number {
    return this.stack.length;
  }
}

/**
 * 创建历史记录管理器
 */
export function createHistoryManager(userId: string): HistoryManager {
  return new HistoryManager(userId);
}
