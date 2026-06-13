/**
 * 操作历史记录
 */
export interface OperationHistory {
  /** 历史记录ID */
  id: string;
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 操作类型 */
  actionType: 'stroke_add' | 'stroke_delete' | 'stroke_transform' | 'room_update';
  /** 操作数据 */
  data: unknown;
  /** 操作前的状态（用于撤销） */
  beforeState?: unknown;
  /** 操作后的状态（用于重做） */
  afterState?: unknown;
  /** 时间戳 */
  timestamp: number;
  /** 版本号 */
  version: number;
  /** 是否已撤销 */
  undone?: boolean;
  /** 撤销时间戳 */
  undoneAt?: number;
  /** 撤销用户ID */
  undoneBy?: string;
}

/**
 * 房间快照
 */
export interface RoomSnapshot {
  /** 快照ID */
  id: string;
  /** 房间ID */
  roomId: string;
  /** 房间状态 */
  roomState: unknown;
  /** 版本号 */
  version: number;
  /** 时间戳 */
  timestamp: number;
  /** 创建用户ID */
  createdBy: string;
}

/**
 * 历史恢复请求
 */
export interface HistoryRestoreRequest {
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 目标版本号 */
  targetVersion: number;
  /** 恢复模式 */
  restoreMode: 'exact' | 'latest' | 'snapshot';
}

/**
 * 历史恢复响应
 */
export interface HistoryRestoreResponse {
  /** 是否成功 */
  success: boolean;
  /** 恢复后的房间状态 */
  roomState?: unknown;
  /** 恢复的版本号 */
  restoredVersion?: number;
  /** 恢复的操作列表 */
  restoredOperations?: OperationHistory[];
  /** 错误信息 */
  error?: string;
}

/**
 * 历史查询请求
 */
export interface HistoryQueryRequest {
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 开始版本号 */
  startVersion?: number;
  /** 结束版本号 */
  endVersion?: number;
  /** 操作类型过滤 */
  actionTypes?: string[];
  /** 用户ID过滤 */
  userIds?: string[];
  /** 限制数量 */
  limit?: number;
  /** 偏移量 */
  offset?: number;
}

/**
 * 历史查询响应
 */
export interface HistoryQueryResponse {
  /** 是否成功 */
  success: boolean;
  /** 历史记录列表 */
  history: OperationHistory[];
  /** 总数量 */
  totalCount: number;
  /** 是否还有更多 */
  hasMore: boolean;
  /** 错误信息 */
  error?: string;
}

/**
 * 撤销重做请求
 */
export interface UndoRedoRequest {
  /** 房间ID */
  roomId: string;
  /** 用户ID */
  userId: string;
  /** 操作类型 */
  operationType: 'undo' | 'redo';
  /** 目标版本号（可选，不指定则撤销/重做最近一次操作） */
  targetVersion?: number;
}

/**
 * 撤销重做响应
 */
export interface UndoRedoResponse {
  /** 是否成功 */
  success: boolean;
  /** 操作后的房间状态 */
  roomState?: unknown;
  /** 当前版本号 */
  currentVersion?: number;
  /** 撤销/重做的操作 */
  operation?: OperationHistory;
  /** 错误信息 */
  error?: string;
}

/**
 * 历史持久化管理器配置
 */
export interface HistoryPersistenceConfig {
  /** 最大历史记录数量（每个房间） */
  maxHistoryPerRoom?: number;
  /** 快照间隔（版本数） */
  snapshotInterval?: number;
  /** 最大快照数量（每个房间） */
  maxSnapshotsPerRoom?: number;
  /** 历史记录保留时间（毫秒） */
  historyRetentionTime?: number;
  /** 是否启用自动快照 */
  enableAutoSnapshot?: boolean;
}

/**
 * 历史持久化管理器类
 */
export class HistoryPersistenceManager {
  private config: HistoryPersistenceConfig;
  private operationHistory: Map<string, OperationHistory[]> = new Map();
  private roomSnapshots: Map<string, RoomSnapshot[]> = new Map();
  private roomVersions: Map<string, number> = new Map();
  private currentStates: Map<string, unknown> = new Map();

  constructor(config: HistoryPersistenceConfig = {}) {
    this.config = {
      maxHistoryPerRoom: config.maxHistoryPerRoom || 1000,
      snapshotInterval: config.snapshotInterval || 100,
      maxSnapshotsPerRoom: config.maxSnapshotsPerRoom || 10,
      historyRetentionTime: config.historyRetentionTime || 30 * 24 * 60 * 60 * 1000, // 30天
      enableAutoSnapshot: config.enableAutoSnapshot !== undefined ? config.enableAutoSnapshot : true
    };

    // 定期清理过期历史
    setInterval(() => this.cleanupExpiredHistory(), 3600000); // 每小时清理一次
  }

  /**
   * 记录操作历史
   */
  recordOperation(
    roomId: string,
    userId: string,
    actionType: OperationHistory['actionType'],
    data: unknown,
    beforeState?: unknown,
    afterState?: unknown
  ): OperationHistory {
    const version = this.incrementRoomVersion(roomId);
    
    const history: OperationHistory = {
      id: `history_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      roomId,
      userId,
      actionType,
      data,
      beforeState,
      afterState,
      timestamp: Date.now(),
      version,
      undone: false
    };

    // 获取或创建历史记录列表
    let historyList = this.operationHistory.get(roomId);
    if (!historyList) {
      historyList = [];
      this.operationHistory.set(roomId, historyList);
    }

    // 添加历史记录
    historyList.push(history);

    // 限制历史记录数量
    if (historyList.length > this.config.maxHistoryPerRoom!) {
      historyList.splice(0, historyList.length - this.config.maxHistoryPerRoom!);
    }

    // 更新当前状态
    if (afterState) {
      this.currentStates.set(roomId, afterState);
    }

    // 检查是否需要创建快照
    if (this.config.enableAutoSnapshot && version % this.config.snapshotInterval! === 0) {
      this.createSnapshot(roomId, userId);
    }

    return history;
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
   * 创建房间快照
   */
  createSnapshot(roomId: string, userId: string): RoomSnapshot | null {
    const currentVersion = this.getRoomVersion(roomId);
    const currentState = this.currentStates.get(roomId);

    if (!currentState) {
      console.warn(`[HistoryPersistenceManager] 无法创建快照：房间 ${roomId} 没有当前状态`);
      return null;
    }

    const snapshot: RoomSnapshot = {
      id: `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      roomId,
      roomState: currentState,
      version: currentVersion,
      timestamp: Date.now(),
      createdBy: userId
    };

    // 获取或创建快照列表
    let snapshots = this.roomSnapshots.get(roomId);
    if (!snapshots) {
      snapshots = [];
      this.roomSnapshots.set(roomId, snapshots);
    }

    // 添加快照
    snapshots.push(snapshot);

    // 限制快照数量
    if (snapshots.length > this.config.maxSnapshotsPerRoom!) {
      // 移除最旧的快照
      snapshots.splice(0, snapshots.length - this.config.maxSnapshotsPerRoom!);
    }

    console.log(`[HistoryPersistenceManager] 为房间 ${roomId} 创建了快照，版本 ${currentVersion}`);
    return snapshot;
  }

  /**
   * 查询历史记录
   */
  queryHistory(request: HistoryQueryRequest): HistoryQueryResponse {
    try {
      let historyList = this.operationHistory.get(request.roomId) || [];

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
    } catch (error) {
      return {
        success: false,
        history: [],
        totalCount: 0,
        hasMore: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 恢复历史
   */
  async restoreHistory(request: HistoryRestoreRequest): Promise<HistoryRestoreResponse> {
    try {
      const currentVersion = this.getRoomVersion(request.roomId);
      
      if (request.targetVersion > currentVersion) {
        return {
          success: false,
          error: `目标版本 ${request.targetVersion} 超过当前版本 ${currentVersion}`
        };
      }

      switch (request.restoreMode) {
        case 'exact':
          return this.restoreToExactVersion(request);
        
        case 'latest':
          return this.restoreToLatestVersion(request);
        
        case 'snapshot':
          return this.restoreToSnapshot(request);
        
        default:
          return {
            success: false,
            error: `不支持的恢复模式: ${request.restoreMode}`
          };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 恢复到指定版本
   */
  private async restoreToExactVersion(request: HistoryRestoreRequest): Promise<HistoryRestoreResponse> {
    const historyList = this.operationHistory.get(request.roomId) || [];
    const currentVersion = this.getRoomVersion(request.roomId);

    // 找到最接近的快照
    const snapshots = this.roomSnapshots.get(request.roomId) || [];
    let baseSnapshot = snapshots.find(s => s.version <= request.targetVersion);
    
    if (!baseSnapshot) {
      // 如果没有合适的快照，从初始状态开始
      baseSnapshot = {
        id: 'initial',
        roomId: request.roomId,
        roomState: this.createInitialState(request.roomId),
        version: 0,
        timestamp: Date.now(),
        createdBy: 'system'
      };
    }

    // 重放操作到目标版本
    let currentState = baseSnapshot.roomState;
    const restoredOperations: OperationHistory[] = [];

    for (const history of historyList) {
      if (history.version > baseSnapshot.version && history.version <= request.targetVersion) {
        if (!history.undone) {
          // 应用操作
          currentState = await this.applyOperation(currentState, history);
          restoredOperations.push(history);
        }
      }
    }

    // 更新当前状态
    this.currentStates.set(request.roomId, currentState);

    return {
      success: true,
      roomState: currentState,
      restoredVersion: request.targetVersion,
      restoredOperations
    };
  }

  /**
   * 恢复到最新版本
   */
  private async restoreToLatestVersion(request: HistoryRestoreRequest): Promise<HistoryRestoreResponse> {
    const currentVersion = this.getRoomVersion(request.roomId);
    return this.restoreToExactVersion({
      ...request,
      targetVersion: currentVersion
    });
  }

  /**
   * 恢复到快照
   */
  private async restoreToSnapshot(request: HistoryRestoreRequest): Promise<HistoryRestoreResponse> {
    const snapshots = this.roomSnapshots.get(request.roomId) || [];
    
    // 找到最接近目标版本的快照
    const targetSnapshot = snapshots
      .filter(s => s.version <= request.targetVersion)
      .sort((a, b) => b.version - a.version)[0];

    if (!targetSnapshot) {
      return {
        success: false,
        error: `未找到版本 ${request.targetVersion} 或之前的快照`
      };
    }

    // 更新当前状态
    this.currentStates.set(request.roomId, targetSnapshot.roomState);

    return {
      success: true,
      roomState: targetSnapshot.roomState,
      restoredVersion: targetSnapshot.version,
      restoredOperations: []
    };
  }

  /**
   * 创建初始状态
   */
  private createInitialState(roomId: string): unknown {
    // 返回空的房间状态
    return {
      roomId,
      meta: {
        width: 2000,
        height: 2000,
        backgroundColor: '#ffffff'
      },
      users: [],
      strokes: []
    };
  }

  /**
   * 应用操作
   */
  private async applyOperation(currentState: unknown, operation: OperationHistory): Promise<unknown> {
    // 这里需要实现具体的操作应用逻辑
    // 根据操作类型更新状态
    
    // 这是一个简化的实现，实际需要根据操作类型处理
    const state = currentState as any;
    
    switch (operation.actionType) {
      case 'stroke_add': {
        const strokeData = operation.data as any;
        if (!state.strokes) {
          state.strokes = [];
        }
        state.strokes.push(strokeData);
        break;
      }
      
      case 'stroke_delete': {
        const deleteData = operation.data as any;
        if (state.strokes) {
          state.strokes = state.strokes.filter((s: any) => s.id !== deleteData.strokeId);
        }
        break;
      }
      
      case 'stroke_transform': {
        const transformData = operation.data as any;
        if (state.strokes) {
          const strokeIndex = state.strokes.findIndex((s: any) => s.id === transformData.strokeId);
          if (strokeIndex !== -1) {
            state.strokes[strokeIndex] = {
              ...state.strokes[strokeIndex],
              ...transformData
            };
          }
        }
        break;
      }
      
      case 'room_update': {
        const roomUpdateData = operation.data as any;
        Object.assign(state.meta, roomUpdateData);
        break;
      }
    }

    return state;
  }

  /**
   * 撤销操作
   */
  async undoOperation(request: UndoRedoRequest): Promise<UndoRedoResponse> {
    try {
      const historyList = this.operationHistory.get(request.roomId) || [];
      const currentVersion = this.getRoomVersion(request.roomId);

      // 找到最近的未撤销操作
      let targetOperation: OperationHistory | undefined;
      
      if (request.targetVersion !== undefined) {
        targetOperation = historyList.find(h => h.version === request.targetVersion && !h.undone);
      } else {
        // 找到最新的未撤销操作
        for (let i = historyList.length - 1; i >= 0; i--) {
          if (!historyList[i].undone) {
            targetOperation = historyList[i];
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
      targetOperation.undoneBy = request.userId;

      // 恢复到操作前的状态
      if (targetOperation.beforeState) {
        this.currentStates.set(request.roomId, targetOperation.beforeState);
      }

      return {
        success: true,
        roomState: this.currentStates.get(request.roomId),
        currentVersion: targetOperation.version - 1,
        operation: targetOperation
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 重做操作
   */
  async redoOperation(request: UndoRedoRequest): Promise<UndoRedoResponse> {
    try {
      const historyList = this.operationHistory.get(request.roomId) || [];

      // 找到最近的已撤销操作
      let targetOperation: OperationHistory | undefined;
      
      if (request.targetVersion !== undefined) {
        targetOperation = historyList.find(h => h.version === request.targetVersion && h.undone);
      } else {
        // 找到最新的已撤销操作
        for (let i = historyList.length - 1; i >= 0; i--) {
          if (historyList[i].undone) {
            targetOperation = historyList[i];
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

      // 恢复到操作后的状态
      if (targetOperation.afterState) {
        this.currentStates.set(request.roomId, targetOperation.afterState);
      }

      return {
        success: true,
        roomState: this.currentStates.get(request.roomId),
        currentVersion: targetOperation.version,
        operation: targetOperation
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * 清理过期历史
   */
  private cleanupExpiredHistory(): void {
    const now = Date.now();
    let totalCleaned = 0;

    for (const [roomId, historyList] of this.operationHistory.entries()) {
      const beforeLength = historyList.length;
      
      // 移除过期的历史记录
      const filteredHistory = historyList.filter(
        history => now - history.timestamp <= this.config.historyRetentionTime!
      );

      if (filteredHistory.length !== historyList.length) {
        this.operationHistory.set(roomId, filteredHistory);
        totalCleaned += (historyList.length - filteredHistory.length);
      }
    }

    // 清理过期快照
    for (const [roomId, snapshots] of this.roomSnapshots.entries()) {
      const beforeLength = snapshots.length;
      
      const filteredSnapshots = snapshots.filter(
        snapshot => now - snapshot.timestamp <= this.config.historyRetentionTime!
      );

      if (filteredSnapshots.length !== snapshots.length) {
        this.roomSnapshots.set(roomId, filteredSnapshots);
      }
    }

    if (totalCleaned > 0) {
      console.log(`[HistoryPersistenceManager] 清理了 ${totalCleaned} 条过期历史记录`);
    }
  }

  /**
   * 获取房间历史记录
   */
  getRoomHistory(roomId: string): OperationHistory[] {
    return this.operationHistory.get(roomId) || [];
  }

  /**
   * 获取房间快照
   */
  getRoomSnapshots(roomId: string): RoomSnapshot[] {
    return this.roomSnapshots.get(roomId) || [];
  }

  /**
   * 清除房间历史
   */
  clearRoomHistory(roomId: string): void {
    this.operationHistory.delete(roomId);
    this.roomSnapshots.delete(roomId);
    this.roomVersions.delete(roomId);
    this.currentStates.delete(roomId);
  }

  /**
   * 获取统计信息
   */
  getStats(): {
    totalRooms: number;
    totalHistory: number;
    totalSnapshots: number;
    roomDetails: Array<{
      roomId: string;
      historyCount: number;
      snapshotCount: number;
      version: number;
    }>;
  } {
    const roomDetails = Array.from(this.operationHistory.keys()).map(roomId => ({
      roomId,
      historyCount: this.operationHistory.get(roomId)?.length || 0,
      snapshotCount: this.roomSnapshots.get(roomId)?.length || 0,
      version: this.roomVersions.get(roomId) || 0
    }));

    return {
      totalRooms: this.operationHistory.size,
      totalHistory: Array.from(this.operationHistory.values()).reduce((sum, list) => sum + list.length, 0),
      totalSnapshots: Array.from(this.roomSnapshots.values()).reduce((sum, list) => sum + list.length, 0),
      roomDetails
    };
  }
}

/**
 * 创建历史持久化管理器实例
 */
export function createHistoryPersistenceManager(config?: HistoryPersistenceConfig): HistoryPersistenceManager {
  return new HistoryPersistenceManager(config);
}