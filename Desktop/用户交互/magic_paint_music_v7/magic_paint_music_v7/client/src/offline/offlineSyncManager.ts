/**
 * 前端离线同步管理器
 * 
 * 与 WebSocket 客户端集成，处理离线模式下的操作同步
 */

import { io, Socket } from 'socket.io-client';
import { OfflineManager, SyncStatus, createOfflineManager, type OfflineManagerConfig, type SyncResult } from './offlineManager';
import type { StrokePayload, TransformPayload, DeleteStrokePayload } from '@magic-paint-music/shared';

/**
 * 离线同步管理器配置
 */
export interface OfflineSyncManagerConfig extends OfflineManagerConfig {
  /** WebSocket 服务器地址 */
  serverUrl?: string;
  /** 是否在连接断开时自动进入离线模式 */
  autoEnterOfflineMode?: boolean;
  /** 是否在连接恢复时自动同步 */
  autoSyncOnReconnect?: boolean;
  /** 同步超时时间（毫秒） */
  syncTimeout?: number;
}

/**
 * 离线同步管理器类
 */
export class OfflineSyncManager {
  private offlineManager: OfflineManager;
  private socket: Socket | null = null;
  private config: OfflineSyncManagerConfig;
  private isInitialized = false;
  private syncInProgress = false;

  constructor(config: OfflineSyncManagerConfig = {}) {
    this.config = {
      serverUrl: config.serverUrl || 'http://localhost:3000',
      autoEnterOfflineMode: config.autoEnterOfflineMode !== undefined ? config.autoEnterOfflineMode : true,
      autoSyncOnReconnect: config.autoSyncOnReconnect !== undefined ? config.autoSyncOnReconnect : true,
      syncTimeout: config.syncTimeout || 30000,
      ...config
    };

    this.offlineManager = createOfflineManager(this.config);
    this.setupEventListeners();
  }

  /**
   * 初始化同步管理器
   */
  async initialize(socket: Socket, roomId: string, userId: string): Promise<void> {
    this.socket = socket;
    
    // 设置离线管理器的当前房间
    await this.offlineManager.setCurrentRoom(roomId, userId);

    // 设置消息发送回调
    this.offlineManager.on('sendMessage', async (message: { type: string; data: unknown }) => {
      return this.sendMessageToServer(message);
    });

    // 监听 WebSocket 连接状态
    this.setupSocketListeners();

    this.isInitialized = true;
  }

  /**
   * 设置事件监听器
   */
  private setupEventListeners(): void {
    // 监听离线模式激活
    this.offlineManager.on('offlineModeActivated', (data: unknown) => {
      console.log('[OfflineSyncManager] 离线模式已激活', data);
      this.showOfflineNotification();
    });

    // 监听离线模式退出
    this.offlineManager.on('offlineModeDeactivated', () => {
      console.log('[OfflineSyncManager] 离线模式已退出');
      this.hideOfflineNotification();
    });

    // 监听操作入队
    this.offlineManager.on('operationQueued', (item: unknown) => {
      console.log('[OfflineSyncManager] 操作已加入队列', item);
    });

    // 监听同步完成
    this.offlineManager.on('syncCompleted', (result: SyncResult) => {
      console.log('[OfflineSyncManager] 同步完成', result);
      this.showSyncResult(result);
    });

    // 监听状态变化
    this.offlineManager.on('statusChanged', (status: SyncStatus) => {
      console.log('[OfflineSyncManager] 状态变化', status);
      this.updateStatusIndicator(status);
    });
  }

  /**
   * 设置 WebSocket 监听器
   */
  private setupSocketListeners(): void {
    if (!this.socket) return;

    // 连接断开
    this.socket.on('disconnect', () => {
      console.log('[OfflineSyncManager] WebSocket 连接断开');
      if (this.config.autoEnterOfflineMode) {
        this.offlineManager.enterOfflineMode();
      }
    });

    // 连接恢复
    this.socket.on('connect', () => {
      console.log('[OfflineSyncManager] WebSocket 连接恢复');
      if (this.config.autoSyncOnReconnect && this.offlineManager.isOffline()) {
        this.offlineManager.exitOfflineMode();
      }
    });

    // 监听服务器确认
    this.socket.on('OPERATION_ACK', (data: { operationId: string; success: boolean; error?: string }) => {
      this.handleOperationAck(data);
    });

    // 监听冲突解决结果
    this.socket.on('CONFLICT_RESOLVED', (data: unknown) => {
      this.handleConflictResolved(data);
    });
  }

  /**
   * 发送消息到服务器
   */
  private async sendMessageToServer(message: { type: string; data: unknown }): Promise<void> {
    if (!this.socket || !this.socket.connected) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Message send timeout'));
      }, this.config.syncTimeout!);

      this.socket!.emit(message.type, message.data, (response: { success: boolean; error?: string }) => {
        clearTimeout(timeout);
        
        if (response.success) {
          resolve();
        } else {
          reject(new Error(response.error || 'Operation failed'));
        }
      });
    });
  }

  /**
   * 处理操作确认
   */
  private handleOperationAck(data: { operationId: string; success: boolean; error?: string }): void {
    // 这里可以处理服务器对操作的确认
    console.log('[OfflineSyncManager] 操作确认', data);
  }

  /**
   * 处理冲突解决结果
   */
  private handleConflictResolved(data: unknown): void {
    // 这里可以处理冲突解决结果
    console.log('[OfflineSyncManager] 冲突解决结果', data);
  }

  /**
   * 手动同步
   */
  async manualSync(): Promise<SyncResult> {
    if (this.syncInProgress) {
      return {
        success: false,
        status: SyncStatus.SYNC_FAILED,
        syncedCount: 0,
        failedCount: 0,
        error: 'Sync already in progress'
      };
    }

    this.syncInProgress = true;

    try {
      const result = await this.offlineManager.sync();
      return result;
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * 添加绘制操作
   */
  async addStrokeOperation(strokeData: StrokePayload): Promise<void> {
    await this.offlineManager.addToQueue('STROKE_START', strokeData);
  }

  /**
   * 添加移动操作
   */
  async addMoveOperation(moveData: { strokeId: string; point: { x: number; y: number } }): Promise<void> {
    await this.offlineManager.addToQueue('STROKE_MOVE', moveData);
  }

  /**
   * 添加变换操作
   */
  async addTransformOperation(transformData: TransformPayload): Promise<void> {
    await this.offlineManager.addToQueue('TRANSFORM', transformData);
  }

  /**
   * 添加删除操作
   */
  async addDeleteOperation(deleteData: DeleteStrokePayload): Promise<void> {
    await this.offlineManager.addToQueue('DELETE_STROKE', deleteData);
  }

  /**
   * 添加批量操作
   */
  async addBatchOperations(operations: Array<{ type: string; data: unknown }>): Promise<void> {
    await this.offlineManager.addToQueue('BATCH_ACTIONS', { operations });
  }

  /**
   * 保存房间快照
   */
  async saveRoomSnapshot(roomSnapshot: unknown): Promise<void> {
    await this.offlineManager.saveRoomSnapshot(this.offlineManager['currentRoomId']!, roomSnapshot);
  }

  /**
   * 获取同步状态
   */
  getSyncStatus(): SyncStatus {
    return this.offlineManager.getSyncStatus();
  }

  /**
   * 是否在离线模式
   */
  isOffline(): boolean {
    return this.offlineManager.isOffline();
  }

  /**
   * 获取待同步操作数量
   */
  async getPendingSyncCount(): Promise<number> {
    return this.offlineManager.getPendingSyncCount();
  }

  /**
   * 显示离线通知
   */
  private showOfflineNotification(): void {
    // 这里可以集成到 UI 中显示离线通知
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification('离线模式', {
          body: '您现在处于离线模式，更改将在联网后同步',
          icon: '/icons/offline.png'
        });
      }
    }
  }

  /**
   * 隐藏离线通知
   */
  private hideOfflineNotification(): void {
    // 这里可以集成到 UI 中隐藏离线通知
  }

  /**
   * 显示同步结果
   */
  private showSyncResult(result: SyncResult): void {
    // 这里可以集成到 UI 中显示同步结果
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        if (result.success) {
          new Notification('同步成功', {
            body: `已同步 ${result.syncedCount} 个操作`,
            icon: '/icons/sync-success.png'
          });
        } else {
          new Notification('同步完成', {
            body: `同步 ${result.syncedCount} 个操作，${result.failedCount} 个失败`,
            icon: '/icons/sync-warning.png'
          });
        }
      }
    }
  }

  /**
   * 更新状态指示器
   */
  private updateStatusIndicator(status: SyncStatus): void {
    // 这里可以集成到 UI 中更新状态指示器
    const statusText = {
      [SyncStatus.ONLINE]: '在线',
      [SyncStatus.OFFLINE]: '离线',
      [SyncStatus.SYNCING]: '同步中',
      [SyncStatus.SYNC_SUCCESS]: '同步成功',
      [SyncStatus.SYNC_FAILED]: '同步失败'
    };

    console.log(`[OfflineSyncManager] 状态: ${statusText[status]}`);
  }

  /**
   * 添加事件监听器
   */
  on(event: string, callback: Function): void {
    this.offlineManager.on(event, callback);
  }

  /**
   * 移除事件监听器
   */
  off(event: string, callback?: Function): void {
    this.offlineManager.off(event, callback);
  }

  /**
   * 销毁管理器
   */
  destroy(): void {
    this.offlineManager.destroy();
    
    if (this.socket) {
      this.socket.off('disconnect');
      this.socket.off('connect');
      this.socket.off('OPERATION_ACK');
      this.socket.off('CONFLICT_RESOLVED');
    }
  }
}

/**
 * 创建离线同步管理器实例
 */
export function createOfflineSyncManager(config?: OfflineSyncManagerConfig): OfflineSyncManager {
  return new OfflineSyncManager(config);
}

/**
 * React Hook 用于离线同步管理
 */
export function useOfflineSync() {
  const [syncManager] = React.useState(() => createOfflineSyncManager());
  const [syncStatus, setSyncStatus] = React.useState<SyncStatus>(SyncStatus.ONLINE);
  const [pendingCount, setPendingCount] = React.useState(0);
  const [isOffline, setIsOffline] = React.useState(false);

  React.useEffect(() => {
    // 监听状态变化
    syncManager.on('statusChanged', (status: SyncStatus) => {
      setSyncStatus(status);
      setIsOffline(status === SyncStatus.OFFLINE);
    });

    // 定期更新待同步数量
    const interval = setInterval(async () => {
      const count = await syncManager.getPendingSyncCount();
      setPendingCount(count);
    }, 1000);

    return () => {
      syncManager.off('statusChanged');
      clearInterval(interval);
      syncManager.destroy();
    };
  }, [syncManager]);

  return {
    syncManager,
    syncStatus,
    pendingCount,
    isOffline,
    manualSync: () => syncManager.manualSync(),
    isSyncing: syncStatus === SyncStatus.SYNCING
  };
}

// 导入 React（如果在前端环境中）
import React from 'react';