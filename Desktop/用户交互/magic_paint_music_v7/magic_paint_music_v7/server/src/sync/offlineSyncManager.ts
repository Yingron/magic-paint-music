/**
 * 服务端离线同步支持
 * 
 * 处理客户端离线操作的同步请求
 */

import type { Socket } from 'socket.io';
import type { RoomState, StrokePayload, TransformPayload, DeleteStrokePayload } from '@magic-paint-music/shared';

/**
 * 同步请求
 */
export interface SyncRequest {
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 客户端最后同步时间戳 */
  lastSyncTime: number;
  /** 待同步的操作列表 */
  operations: Array<{
    type: string;
    data: unknown;
    timestamp: number;
  }>;
  /** 房间快照版本 */
  snapshotVersion?: number;
}

/**
 * 同步响应
 */
export interface SyncResponse {
  /** 是否成功 */
  success: boolean;
  /** 同步时间戳 */
  syncTime: number;
  /** 服务器当前时间戳 */
  serverTime: number;
  /** 房间最新状态 */
  roomState?: RoomState;
  /** 冲突的操作 */
  conflicts?: Array<{
    operationIndex: number;
    conflictType: string;
    message: string;
    serverData?: unknown;
    clientData?: unknown;
  }>;
  /** 成功同步的操作索引 */
  syncedOperations?: number[];
  /** 失败的操作索引 */
  failedOperations?: Array<{
    index: number;
    error: string;
  }>;
  /** 错误信息 */
  error?: string;
}

/**
 * 增量同步请求
 */
export interface IncrementalSyncRequest {
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 客户端版本号 */
  clientVersion: number;
  /** 请求的变更数量 */
  limit?: number;
}

/**
 * 增量同步响应
 */
export interface IncrementalSyncResponse {
  /** 是否成功 */
  success: boolean;
  /** 服务器版本号 */
  serverVersion: number;
  /** 变更列表 */
  changes: Array<{
    type: string;
    data: unknown;
    timestamp: number;
    version: number;
  }>;
  /** 是否还有更多变更 */
  hasMore: boolean;
  /** 错误信息 */
  error?: string;
}

/**
 * 房间变更记录
 */
export interface RoomChange {
  /** 变更ID */
  id: string;
  /** 房间ID */
  roomId: string;
  /** 变更类型 */
  type: 'stroke_add' | 'stroke_delete' | 'stroke_transform' | 'room_update';
  /** 变更数据 */
  data: unknown;
  /** 用户ID */
  userId: string;
  /** 时间戳 */
  timestamp: number;
  /** 版本号 */
  version: number;
}

/**
 * 服务端离线同步管理器
 */
export class ServerOfflineSyncManager {
  private roomChanges: Map<string, RoomChange[]> = new Map();
  private roomVersions: Map<string, number> = new Map();
  private maxChangesPerRoom = 1000; // 每个房间最多保留1000条变更记录
  private changeRetentionTime = 7 * 24 * 60 * 60 * 1000; // 7天

  constructor() {
    // 定期清理过期的变更记录
    setInterval(() => this.cleanupExpiredChanges(), 3600000); // 每小时清理一次
  }

  /**
   * 记录房间变更
   */
  recordChange(
    roomId: string,
    type: RoomChange['type'],
    data: unknown,
    userId: string
  ): void {
    const version = this.incrementRoomVersion(roomId);
    
    const change: RoomChange = {
      id: `change_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      roomId,
      type,
      data,
      userId,
      timestamp: Date.now(),
      version
    };

    // 获取或创建变更列表
    let changes = this.roomChanges.get(roomId);
    if (!changes) {
      changes = [];
      this.roomChanges.set(roomId, changes);
    }

    // 添加变更
    changes.push(change);

    // 限制变更数量
    if (changes.length > this.maxChangesPerRoom) {
      changes.splice(0, changes.length - this.maxChangesPerRoom);
    }
  }

  /**
   * 增加房间版本号
   */
  private incrementRoomVersion(roomId: string): number {
    const currentVersion = this.roomVersions.get(roomId) || 0;
    const newVersion = currentVersion + 1;
    this.roomVersions.set(roomId, newVersion);
    return newVersion;
  }

  /**
   * 获取房间版本号
   */
  getRoomVersion(roomId: string): number {
    return this.roomVersions.get(roomId) || 0;
  }

  /**
   * 处理同步请求
   */
  async handleSyncRequest(
    socket: Socket,
    request: SyncRequest,
    currentRoomState: RoomState
  ): Promise<SyncResponse> {
    try {
      const serverVersion = this.getRoomVersion(request.roomId);
      const conflicts: SyncResponse['conflicts'] = [];
      const syncedOperations: number[] = [];
      const failedOperations: SyncResponse['failedOperations'] = [];

      // 处理每个操作
      for (let i = 0; i < request.operations.length; i++) {
        const operation = request.operations[i];
        
        try {
          // 检查操作是否与服务器状态冲突
          const conflict = this.checkConflict(
            operation,
            currentRoomState,
            request.roomId
          );

          if (conflict) {
            conflicts.push({
              operationIndex: i,
              conflictType: conflict.type,
              message: conflict.message,
              serverData: conflict.serverData,
              clientData: conflict.clientData
            });
          } else {
            // 应用操作
            await this.applyOperation(socket, operation, request.roomId, request.userId);
            syncedOperations.push(i);
          }
        } catch (error) {
          failedOperations.push({
            index: i,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      return {
        success: true,
        syncTime: Date.now(),
        serverTime: Date.now(),
        roomState: currentRoomState,
        conflicts: conflicts.length > 0 ? conflicts : undefined,
        syncedOperations,
        failedOperations: failedOperations.length > 0 ? failedOperations : undefined
      };
    } catch (error) {
      return {
        success: false,
        syncTime: Date.now(),
        serverTime: Date.now(),
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 处理增量同步请求
   */
  async handleIncrementalSyncRequest(
    request: IncrementalSyncRequest
  ): Promise<IncrementalSyncResponse> {
    try {
      const changes = this.roomChanges.get(request.roomId) || [];
      const serverVersion = this.getRoomVersion(request.roomId);

      // 筛选出客户端版本之后的变更
      const newChanges = changes.filter(
        change => change.version > request.clientVersion
      );

      // 限制返回数量
      const limit = request.limit || 100;
      const hasMore = newChanges.length > limit;
      const limitedChanges = newChanges.slice(0, limit);

      return {
        success: true,
        serverVersion,
        changes: limitedChanges.map(change => ({
          type: change.type,
          data: change.data,
          timestamp: change.timestamp,
          version: change.version
        })),
        hasMore
      };
    } catch (error) {
      return {
        success: false,
        serverVersion: this.getRoomVersion(request.roomId),
        changes: [],
        hasMore: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 检查操作冲突
   */
  private checkConflict(
    operation: { type: string; data: unknown },
    currentRoomState: RoomState,
    roomId: string
  ): { type: string; message: string; serverData?: unknown; clientData?: unknown } | null {
    // 这里可以实现具体的冲突检测逻辑
    // 例如检查线条版本、检查是否已被删除等
    
    switch (operation.type) {
      case 'TRANSFORM': {
        const transformData = operation.data as TransformPayload;
        const existingStroke = currentRoomState.strokes.find(
          stroke => stroke.id === transformData.strokeId
        );

        if (!existingStroke) {
          return {
            type: 'stroke_not_found',
            message: `线条 ${transformData.strokeId} 不存在`,
            clientData: operation.data
          };
        }

        // 检查版本冲突
        if (transformData.version !== undefined && 
            existingStroke.version !== undefined && 
            transformData.version !== existingStroke.version?.version) {
          return {
            type: 'version_conflict',
            message: `线条版本冲突：客户端版本 ${transformData.version}, 服务器版本 ${existingStroke.version?.version}`,
            serverData: existingStroke,
            clientData: operation.data
          };
        }

        break;
      }

      case 'DELETE_STROKE': {
        const deleteData = operation.data as DeleteStrokePayload;
        const existingStroke = currentRoomState.strokes.find(
          stroke => stroke.id === deleteData.strokeId
        );

        if (!existingStroke) {
          return {
            type: 'stroke_not_found',
            message: `线条 ${deleteData.strokeId} 不存在或已被删除`,
            clientData: operation.data
          };
        }

        // 检查版本冲突
        if (deleteData.version !== undefined && 
            existingStroke.version !== undefined && 
            deleteData.version !== existingStroke.version?.version) {
          return {
            type: 'version_conflict',
            message: `线条版本冲突：客户端版本 ${deleteData.version}, 服务器版本 ${existingStroke.version?.version}`,
            serverData: existingStroke,
            clientData: operation.data
          };
        }

        break;
      }

      default:
        break;
    }

    return null;
  }

  /**
   * 应用操作
   */
  private async applyOperation(
    socket: Socket,
    operation: { type: string; data: unknown },
    roomId: string,
    userId: string
  ): Promise<void> {
    // 这里需要与现有的 WebSocket 处理逻辑集成
    // 将操作转发到相应的处理器
    
    // 记录变更
    this.recordChange(roomId, operation.type as RoomChange['type'], operation.data, userId);

    // 这里可以触发相应的事件或调用相应的处理函数
    // 例如：socket.emit('operation_applied', operation);
  }

  /**
   * 清理过期的变更记录
   */
  private cleanupExpiredChanges(): void {
    const now = Date.now();
    let totalCleaned = 0;

    for (const [roomId, changes] of this.roomChanges.entries()) {
      const beforeLength = changes.length;
      
      // 移除过期的变更
      const filteredChanges = changes.filter(
        change => now - change.timestamp <= this.changeRetentionTime
      );

      if (filteredChanges.length !== changes.length) {
        this.roomChanges.set(roomId, filteredChanges);
        totalCleaned += (changes.length - filteredChanges.length);
      }
    }

    if (totalCleaned > 0) {
      console.log(`[ServerOfflineSyncManager] 清理了 ${totalCleaned} 条过期变更记录`);
    }
  }

  /**
   * 获取房间的变更记录
   */
  getRoomChanges(roomId: string): RoomChange[] {
    return this.roomChanges.get(roomId) || [];
  }

  /**
   * 清除房间的变更记录
   */
  clearRoomChanges(roomId: string): void {
    this.roomChanges.delete(roomId);
    this.roomVersions.delete(roomId);
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    totalRooms: number;
    totalChanges: number;
    roomDetails: Array<{
      roomId: string;
      changeCount: number;
      version: number;
    }>;
  } {
    const roomDetails = Array.from(this.roomChanges.entries()).map(([roomId, changes]) => ({
      roomId,
      changeCount: changes.length,
      version: this.roomVersions.get(roomId) || 0
    }));

    return {
      totalRooms: this.roomChanges.size,
      totalChanges: Array.from(this.roomChanges.values()).reduce((sum, changes) => sum + changes.length, 0),
      roomDetails
    };
  }
}

/**
 * 创建服务端离线同步管理器实例
 */
export function createServerOfflineSyncManager(): ServerOfflineSyncManager {
  return new ServerOfflineSyncManager();
}

/**
 * Socket.IO 中间件包装器
 */
export function createOfflineSyncMiddleware(syncManager: ServerOfflineSyncManager) {
  return (socket: Socket, next: (err?: Error) => void) => {
    // 在 socket 上附加同步管理器
    socket.data.syncManager = syncManager;
    
    // 监听同步请求
    socket.on('SYNC_REQUEST', async (request: SyncRequest) => {
      try {
        // 获取当前房间状态（这里需要从房间管理器获取）
        const currentRoomState = socket.data.roomState as RoomState;
        
        const response = await syncManager.handleSyncRequest(
          socket,
          request,
          currentRoomState
        );

        socket.emit('SYNC_RESPONSE', response);

        // 如果有冲突，通知相关用户
        if (response.conflicts && response.conflicts.length > 0) {
          response.conflicts.forEach(conflict => {
            socket.emit('CONFLICT_DETECTED', {
              type: conflict.conflictType,
              message: conflict.message,
              serverData: conflict.serverData,
              clientData: conflict.clientData
            });
          });
        }
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown error');
        socket.emit('SYNC_RESPONSE', {
          success: false,
          syncTime: Date.now(),
          serverTime: Date.now(),
          error: err.message
        });
      }
    });

    // 监听增量同步请求
    socket.on('INCREMENTAL_SYNC', async (request: IncrementalSyncRequest) => {
      try {
        const response = await syncManager.handleIncrementalSyncRequest(request);
        socket.emit('INCREMENTAL_SYNC_RESPONSE', response);
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown error');
        socket.emit('INCREMENTAL_SYNC_RESPONSE', {
          success: false,
          serverVersion: syncManager.getRoomVersion(request.roomId),
          changes: [],
          hasMore: false,
          error: err.message
        });
      }
    });

    next();
  };
}