/**
 * 前端历史管理器
 * 
 * 管理客户端的操作历史，支持撤销/重做和跨设备同步
 */

import type { StrokePayload, TransformPayload, DeleteStrokePayload } from '@magic-paint-music/shared';
import type {
  OperationHistory,
  HistoryQueryRequest,
  HistoryQueryResponse,
  HistoryRestoreRequest,
  HistoryRestoreResponse,
  UndoRedoRequest,
  UndoRedoResponse
} from '../../../server/src/history/historyPersistenceManager';

/**
 * 前端历史记录
 */
export interface ClientHistoryItem extends OperationHistory {
  /** 是否为本地操作 */
  isLocal: boolean;
  /** 是否已同步到服务器 */
  synced: boolean;
}

/**
 * 前端历史管理器配置
 */
export interface ClientHistoryManagerConfig {
  /** 最大本地历史记录数量 */
  maxLocalHistory?: number;
  /** 是否自动同步到服务器 */
  autoSyncToServer?: boolean;
  /** 同步间隔（毫秒） */
  syncInterval?: number;
}

/**
 * 前端历史管理器类
 */
export class ClientHistoryManager {
  private config: ClientHistoryManagerConfig;
  private localHistory: ClientHistoryItem[] = [];
  private currentRoomId: string | null = null;
  private currentUserId: string | null = null;
  private serverHistory: OperationHistory[] = [];
  private syncTimer: number | null = null;
  private eventListeners: Map<string, Function[]> = new Map();

  constructor(config: ClientHistoryManagerConfig = {}) {
    this.config = {
      maxLocalHistory: config.maxLocalHistory || 100,
      autoSyncToServer: config.autoSyncToServer !== undefined ? config.autoSyncToServer : true,
      syncInterval: config.syncInterval || 5000
    };
  }

  /**
   * 初始化历史管理器
   */
  initialize(roomId: string, userId: string): void {
    this.currentRoomId = roomId;
    this.currentUserId = userId;

    // 启动自动同步
    if (this.config.autoSyncToServer) {
      this.startAutoSync();
    }
  }

  /**
   * 记录操作
   */
  recordOperation(
    actionType: OperationHistory['actionType'],
    data: unknown,
    beforeState?: unknown,
    afterState?: unknown,
    isLocal: boolean = true
  ): ClientHistoryItem {
    if (!this.currentRoomId || !this.currentUserId) {
      throw new Error('History manager not initialized');
    }

    const historyItem: ClientHistoryItem = {
      id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      roomId: this.currentRoomId,
      userId: this.currentUserId,
      actionType,
      data,
      beforeState,
      afterState,
      timestamp: Date.now(),
      version: this.localHistory.length + 1,
      undone: false,
      isLocal,
      synced: !isLocal
    };

    // 添加到本地历史
    this.localHistory.push(historyItem);

    // 限制历史记录数量
    if (this.localHistory.length > this.config.maxLocalHistory!) {
      this.localHistory.splice(0, this.localHistory.length - this.config.maxLocalHistory!);
    }

    // 触发事件
    this.emit('operationRecorded', historyItem);

    return historyItem;
  }

  /**
   * 记录线条添加操作
   */
  recordStrokeAdd(stroke: StrokePayload, beforeState?: unknown): ClientHistoryItem {
    return this.recordOperation(
      'stroke_add',
      stroke,
      beforeState,
      { strokes: [stroke] }
    );
  }

  /**
   * 记录线条删除操作
   */
  recordStrokeDelete(strokeId: string, deletedStroke: StrokePayload, beforeState?: unknown): ClientHistoryItem {
    return this.recordOperation(
      'stroke_delete',
      { strokeId, deletedStroke },
      beforeState,
      { deletedStrokeId: strokeId }
    );
  }

  /**
   * 记录线条变换操作
   */
  recordStrokeTransform(
    transform: TransformPayload,
    beforeState?: unknown,
    afterState?: unknown
  ): ClientHistoryItem {
    return this.recordOperation(
      'stroke_transform',
      transform,
      beforeState,
      afterState
    );
  }

  /**
   * 撤销操作
   */
  async undo(targetVersion?: number): Promise<UndoRedoResponse> {
    if (!this.currentRoomId || !this.currentUserId) {
      return {
        success: false,
        error: 'History manager not initialized'
      };
    }

    // 找到目标操作
    let targetOperation: ClientHistoryItem | undefined;
    
    if (targetVersion !== undefined) {
      targetOperation = this.localHistory.find(h => h.version === targetVersion && !h.undone);
    } else {
      // 找到最新的未撤销操作
      for (let i = this.localHistory.length - 1; i >= 0; i--) {
        if (!this.localHistory[i].undone) {
          targetOperation = this.localHistory[i];
          break;
        }
      }
    }

    if (!targetOperation) {
      return {
        success: false,
        error: '未找到可撤销的操作'
      };
    }

    // 标记为已撤销
    targetOperation.undone = true;
    targetOperation.undoneAt = Date.now();
    targetOperation.undoneBy = this.currentUserId;

    // 触发撤销事件
    this.emit('operationUndone', targetOperation);

    return {
      success: true,
      currentVersion: targetOperation.version - 1,
      operation: targetOperation
    };
  }

  /**
   * 重做操作
   */
  async redo(targetVersion?: number): Promise<UndoRedoResponse> {
    if (!this.currentRoomId || !this.currentUserId) {
      return {
        success: false,
        error: 'History manager not initialized'
      };
    }

    // 找到目标操作
    let targetOperation: ClientHistoryItem | undefined;
    
    if (targetVersion !== undefined) {
      targetOperation = this.localHistory.find(h => h.version === targetVersion && h.undone);
    } else {
      // 找到最新的已撤销操作
      for (let i = this.localHistory.length - 1; i >= 0; i--) {
        if (this.localHistory[i].undone) {
          targetOperation = this.localHistory[i];
          break;
        }
      }
    }

    if (!targetOperation) {
      return {
        success: false,
        error: '未找到可重做的操作'
      };
    }

    // 取消撤销标记
    targetOperation.undone = false;
    delete targetOperation.undoneAt;
    delete targetOperation.undoneBy;

    // 触发重做事件
    this.emit('operationRedone', targetOperation);

    return {
      success: true,
      currentVersion: targetOperation.version,
      operation: targetOperation
    };
  }

  /**
   * 查询历史记录
   */
  async queryHistory(request: Partial<HistoryQueryRequest>): Promise<HistoryQueryResponse> {
    if (!this.currentRoomId) {
      return {
        success: false,
        history: [],
        totalCount: 0,
        hasMore: false,
        error: 'History manager not initialized'
      };
    }

    let historyList = [...this.localHistory, ...this.serverHistory];

    // 过滤房间ID
    historyList = historyList.filter(h => h.roomId === this.currentRoomId);

    // 过滤版本范围
    if (request.startVersion !== undefined || request.endVersion !== undefined) {
      historyList = historyList.filter(history => {
        if (request.startVersion !== undefined && history.version < request.startVersion) {
          return false;
        }
        if (request.endVersion !== undefined && history.version > request.endVersion) {
          return false;
        }
        return true;
      });
    }

    // 过滤操作类型
    if (request.actionTypes && request.actionTypes.length > 0) {
      historyList = historyList.filter(history => 
        request.actionTypes!.includes(history.actionType)
      );
    }

    // 过滤用户ID
    if (request.userIds && request.userIds.length > 0) {
      historyList = historyList.filter(history => 
        request.userIds!.includes(history.userId)
      );
    }

    // 排序（按版本号降序）
    historyList.sort((a, b) => b.version - a.version);

    const totalCount = historyList.length;
    const offset = request.offset || 0;
    const limit = request.limit || 100;

    // 分页
    const paginatedHistory = historyList.slice(offset, offset + limit);
    const hasMore = offset + limit < totalCount;

    return {
      success: true,
      history: paginatedHistory,
      totalCount,
      hasMore
    };
  }

  /**
   * 恢复历史
   */
  async restoreHistory(request: HistoryRestoreRequest): Promise<HistoryRestoreResponse> {
    // 这里需要与服务器通信来恢复历史
    // 由于这是一个前端模块，我们假设有一个回调来处理服务器通信
    
    const restoreCallback = this.eventListeners.get('restoreHistory')?.[0];
    
    if (!restoreCallback) {
      return {
        success: false,
        error: 'No restore callback available'
      };
    }

    try {
      const result = await restoreCallback(request);
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 同步到服务器
   */
  async syncToServer(): Promise<void> {
    if (!this.config.autoSyncToServer) return;

    const unsyncedItems = this.localHistory.filter(item => !item.synced);
    
    if (unsyncedItems.length === 0) return;

    const syncCallback = this.eventListeners.get('syncToServer')?.[0];
    
    if (!syncCallback) return;

    try {
      await syncCallback(unsyncedItems);
      
      // 标记为已同步
      unsyncedItems.forEach(item => {
        item.synced = true;
      });

      this.emit('syncCompleted', unsyncedItems);
    } catch (error) {
      console.error('[ClientHistoryManager] 同步失败:', error);
      this.emit('syncFailed', error);
    }
  }

  /**
   * 从服务器同步历史
   */
  async syncFromServer(): Promise<void> {
    if (!this.currentRoomId) return;

    const syncCallback = this.eventListeners.get('syncFromServer')?.[0];
    
    if (!syncCallback) return;

    try {
      const serverHistory = await syncCallback(this.currentRoomId);
      this.serverHistory = serverHistory;
      this.emit('serverHistorySynced', serverHistory);
    } catch (error) {
      console.error('[ClientHistoryManager] 从服务器同步失败:', error);
      this.emit('syncFromServerFailed', error);
    }
  }

  /**
   * 启动自动同步
   */
  private startAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }

    this.syncTimer = window.setInterval(() => {
      this.syncToServer();
      this.syncFromServer();
    }, this.config.syncInterval!);
  }

  /**
   * 停止自动同步
   */
  stopAutoSync(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * 获取本地历史
   */
  getLocalHistory(): ClientHistoryItem[] {
    return [...this.localHistory];
  }

  /**
   * 获取服务器历史
   */
  getServerHistory(): OperationHistory[] {
    return [...this.serverHistory];
  }

  /**
   * 获取合并后的历史
   */
  getMergedHistory(): OperationHistory[] {
    const merged = [...this.localHistory, ...this.serverHistory];
    
    // 按版本号排序
    merged.sort((a, b) => a.version - b.version);
    
    // 去重（保留本地版本）
    const seen = new Set<string>();
    const result: OperationHistory[] = [];
    
    for (const item of merged) {
      const key = `${item.roomId}_${item.version}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      } else if ('isLocal' in item && item.isLocal) {
        // 替换为本地版本
        const index = result.findIndex(r => r.id === item.id);
        if (index !== -1) {
          result[index] = item;
        }
      }
    }
    
    return result;
  }

  /**
   * 清空本地历史
   */
  clearLocalHistory(): void {
    this.localHistory = [];
    this.emit('localHistoryCleared');
  }

  /**
   * 清空服务器历史
   */
  clearServerHistory(): void {
    this.serverHistory = [];
    this.emit('serverHistoryCleared');
  }

  /**
   * 清空所有历史
   */
  clearAllHistory(): void {
    this.clearLocalHistory();
    this.clearServerHistory();
  }

  /**
   * 添加事件监听器
   */
  on(event: string, callback: Function): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(callback);
  }

  /**
   * 移除事件监听器
   */
  off(event: string, callback?: Function): void {
    if (callback) {
      const callbacks = this.eventListeners.get(event);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
        }
      }
    } else {
      // 如果没有传入 callback，移除该事件的所有监听器
      this.eventListeners.delete(event);
    }
  }

  /**
   * 触发事件
   */
  private emit(event: string, data?: unknown): void {
    const callbacks = this.eventListeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => callback(data));
    }
  }

  /**
   * 销毁管理器
   */
  destroy(): void {
    this.stopAutoSync();
    this.eventListeners.clear();
    this.localHistory = [];
    this.serverHistory = [];
  }
}

/**
 * 创建前端历史管理器实例
 */
export function createClientHistoryManager(config?: ClientHistoryManagerConfig): ClientHistoryManager {
  return new ClientHistoryManager(config);
}

/**
 * React Hook 用于历史管理
 */
export function useHistoryManager() {
  const [historyManager] = React.useState(() => createClientHistoryManager());
  const [canUndo, setCanUndo] = React.useState(false);
  const [canRedo, setCanRedo] = React.useState(false);
  const [historyCount, setHistoryCount] = React.useState(0);

  React.useEffect(() => {
    // 监听操作记录
    historyManager.on('operationRecorded', () => {
      updateHistoryState();
    });

    // 监听撤销/重做
    historyManager.on('operationUndone', () => {
      updateHistoryState();
    });

    historyManager.on('operationRedone', () => {
      updateHistoryState();
    });

    // 初始状态更新
    updateHistoryState();

    return () => {
      historyManager.off('operationRecorded');
      historyManager.off('operationUndone');
      historyManager.off('operationRedone');
      historyManager.destroy();
    };
  }, [historyManager]);

  const updateHistoryState = () => {
    const localHistory = historyManager.getLocalHistory();
    const undoneCount = localHistory.filter(h => h.undone).length;
    const notUndoneCount = localHistory.length - undoneCount;

    setCanUndo(notUndoneCount > 0);
    setCanRedo(undoneCount > 0);
    setHistoryCount(localHistory.length);
  };

  return {
    historyManager,
    canUndo,
    canRedo,
    historyCount,
    undo: () => historyManager.undo(),
    redo: () => historyManager.redo(),
    clearHistory: () => historyManager.clearAllHistory(),
    getHistory: () => historyManager.getMergedHistory()
  };
}

// 导入 React（如果在前端环境中）
import React from 'react';