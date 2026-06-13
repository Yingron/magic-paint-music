/**
 * 客户端增量同步管理器
 *
 * 管理本地版本号，处理增量同步响应
 */

import type {
  IncrementalAction,
  IncrementalSyncResponse,
  StrokePayload,
} from '../../../shared/protocol';

/**
 * 客户端增量同步管理器类
 */
export class ClientIncrementalSyncManager {
  private lastSeenVersion: number = 0;
  private currentVersion: number = 0;
  private pendingActions: Map<string, IncrementalAction> = new Map(); // 待处理的操作

  /**
   * 获取最后同步的版本号
   *
   * @returns 最后同步的版本号
   */
  getLastSeenVersion(): number {
    return this.lastSeenVersion;
  }

  /**
   * 设置最后同步的版本号
   *
   * @param version - 版本号
   */
  setLastSeenVersion(version: number): void {
    this.lastSeenVersion = version;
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
   * 设置当前版本号
   *
   * @param version - 版本号
   */
  setCurrentVersion(version: number): void {
    this.currentVersion = version;
  }

  /**
   * 处理增量同步响应
   *
   * @param response - 增量同步响应
   * @param onAddStroke - 添加线条回调
   * @param onDeleteStroke - 删除线条回调
   * @param onTransformStroke - 变换线条回调
   * @returns 是否需要全量同步
   */
  async handleSyncResponse(
    response: IncrementalSyncResponse,
    onAddStroke?: (stroke: StrokePayload) => void,
    onDeleteStroke?: (strokeId: string) => void,
    onTransformStroke?: (strokeId: string, transform: Partial<StrokePayload>) => void
  ): Promise<boolean> {
    // 如果需要全量同步
    if (response.needsFullSync) {
      return true;
    }

    // 按顺序应用增量操作
    for (const action of response.actions) {
      await this.applyAction(action, onAddStroke, onDeleteStroke, onTransformStroke);
    }

    // 更新版本号
    this.lastSeenVersion = response.currentVersion;
    this.currentVersion = response.currentVersion;

    return false;
  }

  /**
   * 应用单个增量操作
   *
   * @param action - 增量操作
   * @param onAddStroke - 添加线条回调
   * @param onDeleteStroke - 删除线条回调
   * @param onTransformStroke - 变换线条回调
   */
  private async applyAction(
    action: IncrementalAction,
    onAddStroke?: (stroke: StrokePayload) => void,
    onDeleteStroke?: (strokeId: string) => void,
    onTransformStroke?: (strokeId: string, transform: Partial<StrokePayload>) => void
  ): Promise<void> {
    switch (action.type) {
      case 'add':
        if (action.payload && onAddStroke) {
          onAddStroke(action.payload as StrokePayload);
        }
        break;

      case 'delete':
        if (onDeleteStroke) {
          onDeleteStroke(action.strokeId);
        }
        break;

      case 'transform':
        if (action.payload && onTransformStroke) {
          onTransformStroke(action.strokeId, action.payload as Partial<StrokePayload>);
        }
        break;
    }
  }

  /**
   * 添加待处理操作
   *
   * @param action - 增量操作
   */
  addPendingAction(action: IncrementalAction): void {
    this.pendingActions.set(action.strokeId, action);
  }

  /**
   * 移除待处理操作
   *
   * @param strokeId - 线条ID
   */
  removePendingAction(strokeId: string): void {
    this.pendingActions.delete(strokeId);
  }

  /**
   * 获取待处理操作
   *
   * @param strokeId - 线条ID
   * @returns 待处理操作
   */
  getPendingAction(strokeId: string): IncrementalAction | undefined {
    return this.pendingActions.get(strokeId);
  }

  /**
   * 清空待处理操作
   */
  clearPendingActions(): void {
    this.pendingActions.clear();
  }

  /**
   * 重置版本号
   */
  reset(): void {
    this.lastSeenVersion = 0;
    this.currentVersion = 0;
    this.clearPendingActions();
  }
}

/**
 * 创建客户端增量同步管理器实例
 */
export const createClientIncrementalSyncManager = (): ClientIncrementalSyncManager => {
  return new ClientIncrementalSyncManager();
};