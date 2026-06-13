/**
 * 离线操作队列项
 */
export interface OfflineQueueItem {
  /** 操作ID */
  id: string;
  /** 操作类型 */
  type: 'STROKE_START' | 'STROKE_MOVE' | 'STROKE_END' | 'TRANSFORM' | 'DELETE_STROKE' | 'BATCH_ACTIONS';
  /** 操作数据 */
  data: unknown;
  /** 时间戳 */
  timestamp: number;
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 是否已同步 */
  synced: boolean;
  /** 同步错误信息 */
  syncError?: string;
  /** 重试次数 */
  retryCount: number;
}

/**
 * 离线存储数据
 */
export interface OfflineStorageData {
  /** 房间ID */
  roomId: string;
  /** 房间状态快照 */
  roomSnapshot: unknown;
  /** 离线操作队列 */
  queue: OfflineQueueItem[];
  /** 最后同步时间戳 */
  lastSyncTime: number;
  /** 是否在离线模式 */
  isOffline: boolean;
  /** 离线开始时间 */
  offlineStartTime?: number;
}

/**
 * 同步状态
 */
export enum SyncStatus {
  /** 在线 */
  ONLINE = 'online',
  /** 离线 */
  OFFLINE = 'offline',
  /** 同步中 */
  SYNCING = 'syncing',
  /** 同步成功 */
  SYNC_SUCCESS = 'sync_success',
  /** 同步失败 */
  SYNC_FAILED = 'sync_failed'
}

/**
 * 同步结果
 */
export interface SyncResult {
  /** 是否成功 */
  success: boolean;
  /** 同步状态 */
  status: SyncStatus;
  /** 成功同步的操作数量 */
  syncedCount: number;
  /** 失败的操作数量 */
  failedCount: number;
  /** 错误信息 */
  error?: string;
  /** 冲突信息 */
  conflicts?: Array<{
    operationId: string;
    conflictType: string;
    message: string;
  }>;
}

/**
 * 离线管理器配置
 */
export interface OfflineManagerConfig {
  /** IndexedDB 数据库名称 */
  dbName?: string;
  /** IndexedDB 数据库版本 */
  dbVersion?: number;
  /** 最大队列大小 */
  maxQueueSize?: number;
  /** 同步重试次数 */
  maxRetryCount?: number;
  /** 同步重试延迟（毫秒） */
  retryDelay?: number;
  /** 自动同步间隔（毫秒） */
  autoSyncInterval?: number;
  /** 是否启用自动同步 */
  enableAutoSync?: boolean;
}

/**
 * 离线管理器类
 */
export class OfflineManager {
  private config: OfflineManagerConfig;
  private db: IDBDatabase | null = null;
  private currentRoomId: string | null = null;
  private currentUserId: string | null = null;
  private syncStatus: SyncStatus = SyncStatus.ONLINE;
  private syncTimer: number | null = null;
  private eventListeners: Map<string, Function[]> = new Map();
  private dbInitPromise: Promise<void> | null = null; // 防止重复初始化

  constructor(config: OfflineManagerConfig = {}) {
    this.config = {
      dbName: config.dbName || 'MagicPaintOfflineDB',
      dbVersion: config.dbVersion || 1,
      maxQueueSize: config.maxQueueSize || 1000,
      maxRetryCount: config.maxRetryCount || 3,
      retryDelay: config.retryDelay || 5000,
      autoSyncInterval: config.autoSyncInterval || 30000,
      enableAutoSync: config.enableAutoSync !== undefined ? config.enableAutoSync : true
    };

    this.initializeDB();
  }

  /**
   * 初始化 IndexedDB
   */
  private async initializeDB(): Promise<void> {
    // 防止重复初始化
    if (this.dbInitPromise) {
      return this.dbInitPromise;
    }

    this.dbInitPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.config.dbName!, this.config.dbVersion!);

      request.onerror = () => {
        console.error('[OfflineManager] IndexedDB 初始化失败');
        reject(new Error('Failed to open IndexedDB'));
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[OfflineManager] IndexedDB 初始化成功');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // 创建离线存储对象存储
        if (!db.objectStoreNames.contains('offlineStorage')) {
          const store = db.createObjectStore('offlineStorage', { keyPath: 'roomId' });
          store.createIndex('roomId', 'roomId', { unique: true });
          store.createIndex('lastSyncTime', 'lastSyncTime');
        }

        // 创建操作队列对象存储
        if (!db.objectStoreNames.contains('operationQueue')) {
          const store = db.createObjectStore('operationQueue', { keyPath: 'id' });
          store.createIndex('roomId', 'roomId');
          store.createIndex('timestamp', 'timestamp');
          store.createIndex('synced', 'synced');
        }
      };
    });

    return this.dbInitPromise;
  }

  /**
   * 设置当前房间
   */
  async setCurrentRoom(roomId: string, userId: string): Promise<void> {
    this.currentRoomId = roomId;
    this.currentUserId = userId;

    // 检查是否有离线数据
    const offlineData = await this.getOfflineData(roomId);
    if (offlineData && offlineData.isOffline) {
      this.setSyncStatus(SyncStatus.OFFLINE);
      this.emit('offlineModeActivated', offlineData);
    }
  }

  /**
   * 清除当前房间
   */
  clearCurrentRoom(): void {
    this.currentRoomId = null;
    this.currentUserId = null;
    this.setSyncStatus(SyncStatus.ONLINE);
  }

  /**
   * 保存房间快照
   */
  async saveRoomSnapshot(roomId: string, roomSnapshot: unknown): Promise<void> {
    if (!this.db) return;

    const offlineData = await this.getOfflineData(roomId) || {
      roomId,
      roomSnapshot: null,
      queue: [],
      lastSyncTime: Date.now(),
      isOffline: false
    };

    offlineData.roomSnapshot = roomSnapshot;
    offlineData.lastSyncTime = Date.now();

    await this.saveOfflineData(offlineData);
  }

  /**
   * 添加操作到队列
   */
  async addToQueue(
    type: OfflineQueueItem['type'],
    data: unknown,
    roomId?: string,
    userId?: string
  ): Promise<void> {
    if (!this.db) return;

    const targetRoomId = roomId || this.currentRoomId;
    const targetUserId = userId || this.currentUserId;

    if (!targetRoomId || !targetUserId) {
      console.warn('[OfflineManager] Cannot add operation to queue: missing room or user ID');
      return;
    }

    const queueItem: OfflineQueueItem = {
      id: `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      data,
      timestamp: Date.now(),
      roomId: targetRoomId,
      userId: targetUserId,
      synced: false,
      retryCount: 0
    };

    // 检查队列大小
    const queue = await this.getQueue(targetRoomId);
    if (queue.length >= this.config.maxQueueSize!) {
      // 移除最旧的已同步操作
      const syncedItems = queue.filter(item => item.synced);
      if (syncedItems.length > 0) {
        const oldestSynced = syncedItems[0];
        await this.removeFromQueue(oldestSynced.id);
      }
    }

    // 添加到队列
    await this.saveQueueItem(queueItem);

    // 更新离线数据状态
    const offlineData = await this.getOfflineData(targetRoomId);
    if (offlineData) {
      offlineData.queue.push(queueItem);
      await this.saveOfflineData(offlineData);
    }

    this.emit('operationQueued', queueItem);
  }

  /**
   * 进入离线模式
   */
  async enterOfflineMode(): Promise<void> {
    if (!this.currentRoomId || !this.currentUserId) {
      console.warn('[OfflineManager] Cannot enter offline mode: missing room or user ID');
      return;
    }

    const offlineData = await this.getOfflineData(this.currentRoomId) || {
      roomId: this.currentRoomId,
      roomSnapshot: null,
      queue: [],
      lastSyncTime: Date.now(),
      isOffline: false
    };

    offlineData.isOffline = true;
    offlineData.offlineStartTime = Date.now();

    await this.saveOfflineData(offlineData);
    this.setSyncStatus(SyncStatus.OFFLINE);
    this.emit('offlineModeActivated', offlineData);
  }

  /**
   * 退出离线模式
   */
  async exitOfflineMode(): Promise<void> {
    if (!this.currentRoomId) return;

    const offlineData = await this.getOfflineData(this.currentRoomId);
    if (offlineData) {
      offlineData.isOffline = false;
      delete offlineData.offlineStartTime;
      await this.saveOfflineData(offlineData);
    }

    this.setSyncStatus(SyncStatus.ONLINE);
    this.emit('offlineModeDeactivated');

    // 如果启用自动同步，开始同步
    if (this.config.enableAutoSync) {
      await this.sync();
    }
  }

  /**
   * 同步操作
   */
  async sync(): Promise<SyncResult> {
    if (!this.currentRoomId || !this.currentUserId) {
      return {
        success: false,
        status: SyncStatus.SYNC_FAILED,
        syncedCount: 0,
        failedCount: 0,
        error: 'Missing room or user ID'
      };
    }

    this.setSyncStatus(SyncStatus.SYNCING);

    try {
      const queue = await this.getQueue(this.currentRoomId);
      const unsyncedItems = queue.filter(item => !item.synced);

      if (unsyncedItems.length === 0) {
        this.setSyncStatus(SyncStatus.SYNC_SUCCESS);
        return {
          success: true,
          status: SyncStatus.SYNC_SUCCESS,
          syncedCount: 0,
          failedCount: 0
        };
      }

      let syncedCount = 0;
      let failedCount = 0;
      const conflicts: SyncResult['conflicts'] = [];

      // 按时间顺序同步操作
      for (const item of unsyncedItems.sort((a, b) => a.timestamp - b.timestamp)) {
        try {
          const syncResult = await this.syncItem(item);
          
          if (syncResult.success) {
            item.synced = true;
            syncedCount++;
          } else {
            item.retryCount++;
            
            if (item.retryCount >= this.config.maxRetryCount!) {
              failedCount++;
              item.syncError = syncResult.error || 'Max retry count reached';
              
              if (syncResult.conflict) {
                conflicts.push({
                  operationId: item.id,
                  conflictType: syncResult.conflict.type,
                  message: syncResult.conflict.message
                });
              }
            } else {
              // 延迟重试
              await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
              continue;
            }
          }

          await this.saveQueueItem(item);
        } catch (error) {
          item.retryCount++;
          item.syncError = error instanceof Error ? error.message : 'Unknown error';
          
          if (item.retryCount >= this.config.maxRetryCount!) {
            failedCount++;
            await this.saveQueueItem(item);
          }
        }
      }

      // 更新离线数据
      const offlineData = await this.getOfflineData(this.currentRoomId);
      if (offlineData) {
        offlineData.queue = await this.getQueue(this.currentRoomId);
        offlineData.lastSyncTime = Date.now();
        await this.saveOfflineData(offlineData);
      }

      const result: SyncResult = {
        success: failedCount === 0,
        status: failedCount === 0 ? SyncStatus.SYNC_SUCCESS : SyncStatus.SYNC_FAILED,
        syncedCount,
        failedCount,
        conflicts: conflicts.length > 0 ? conflicts : undefined
      };

      this.setSyncStatus(result.status);
      this.emit('syncCompleted', result);

      return result;
    } catch (error) {
      const result: SyncResult = {
        success: false,
        status: SyncStatus.SYNC_FAILED,
        syncedCount: 0,
        failedCount: 0,
        error: error instanceof Error ? error.message : 'Unknown error'
      };

      this.setSyncStatus(SyncStatus.SYNC_FAILED);
      this.emit('syncCompleted', result);

      return result;
    }
  }

  /**
   * 同步单个操作项
   */
  private async syncItem(item: OfflineQueueItem): Promise<{ success: boolean; error?: string; conflict?: { type: string; message: string } }> {
    // 这里需要与 WebSocket 客户端集成，发送操作到服务器
    // 由于这是一个独立的模块，我们假设有一个发送消息的回调
    const sendCallback = this.eventListeners.get('sendMessage')?.[0];
    
    if (!sendCallback) {
      return {
        success: false,
        error: 'No message sender available'
      };
    }

    try {
      await sendCallback({
        type: item.type,
        data: item.data
      });

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 获取离线数据
   */
  private async getOfflineData(roomId: string): Promise<OfflineStorageData | null> {
    if (!this.db) return null;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineStorage'], 'readonly');
      const store = transaction.objectStore('offlineStorage');
      const request = store.get(roomId);

      request.onsuccess = () => {
        resolve(request.result || null);
      };

      request.onerror = () => {
        reject(new Error('Failed to get offline data'));
      };
    });
  }

  /**
   * 保存离线数据
   */
  private async saveOfflineData(data: OfflineStorageData): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['offlineStorage'], 'readwrite');
      const store = transaction.objectStore('offlineStorage');
      const request = store.put(data);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to save offline data'));
      };
    });
  }

  /**
   * 获取操作队列
   */
  private async getQueue(roomId: string): Promise<OfflineQueueItem[]> {
    if (!this.db) return [];

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['operationQueue'], 'readonly');
      const store = transaction.objectStore('operationQueue');
      const index = store.index('roomId');
      const request = index.getAll(roomId);

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = () => {
        reject(new Error('Failed to get operation queue'));
      };
    });
  }

  /**
   * 保存队列项
   */
  private async saveQueueItem(item: OfflineQueueItem): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['operationQueue'], 'readwrite');
      const store = transaction.objectStore('operationQueue');
      const request = store.put(item);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to save queue item'));
      };
    });
  }

  /**
   * 从队列中移除操作
   */
  private async removeFromQueue(itemId: string): Promise<void> {
    if (!this.db) return;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['operationQueue'], 'readwrite');
      const store = transaction.objectStore('operationQueue');
      const request = store.delete(itemId);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(new Error('Failed to remove queue item'));
      };
    });
  }

  /**
   * 设置同步状态
   */
  private setSyncStatus(status: SyncStatus): void {
    this.syncStatus = status;
    this.emit('statusChanged', status);
  }

  /**
   * 获取同步状态
   */
  getSyncStatus(): SyncStatus {
    return this.syncStatus;
  }

  /**
   * 是否在离线模式
   */
  isOffline(): boolean {
    return this.syncStatus === SyncStatus.OFFLINE;
  }

  /**
   * 获取待同步操作数量
   */
  async getPendingSyncCount(): Promise<number> {
    if (!this.currentRoomId) return 0;

    const queue = await this.getQueue(this.currentRoomId);
    return queue.filter(item => !item.synced).length;
  }

  /**
   * 清空队列
   */
  async clearQueue(): Promise<void> {
    if (!this.currentRoomId || !this.db) return;

    const queue = await this.getQueue(this.currentRoomId);
    
    for (const item of queue) {
      await this.removeFromQueue(item.id);
    }

    const offlineData = await this.getOfflineData(this.currentRoomId);
    if (offlineData) {
      offlineData.queue = [];
      await this.saveOfflineData(offlineData);
    }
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
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }

    if (this.db) {
      this.db.close();
      this.db = null;
    }

    this.eventListeners.clear();
  }
}

/**
 * 创建离线管理器实例
 */
export function createOfflineManager(config?: OfflineManagerConfig): OfflineManager {
  return new OfflineManager(config);
}