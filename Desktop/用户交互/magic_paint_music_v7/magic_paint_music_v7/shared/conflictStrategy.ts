/**
 * 冲突解决策略扩展
 * 
 * 支持用户可选择的冲突解决模式
 */

import type { StrokePayload, TransformPayload, DeleteStrokePayload } from '@magic-paint-music/shared';

/**
 * 冲突解决策略枚举
 */
export enum ConflictResolutionStrategy {
  /** 服务端优先：冲突时以服务端最新数据为准，丢弃本地修改 */
  SERVER_PRIORITY = 'server_priority',
  
  /** 客户端优先：冲突时以本地修改为准，强制覆盖服务端 */
  CLIENT_PRIORITY = 'client_priority',
  
  /** 合并模式：尝试合并变换，无法合并的生成新线条 */
  MERGE = 'merge',
  
  /** 手动选择：冲突时提示用户选择处理方式 */
  MANUAL = 'manual',
  
  /** 取消操作：冲突时取消当前操作 */
  CANCEL = 'cancel'
}

/**
 * 冲突类型
 */
export enum ConflictType {
  /** 变换冲突 */
  TRANSFORM = 'transform',
  
  /** 删除冲突 */
  DELETE = 'delete',
  
  /** 创建冲突 */
  CREATE = 'create'
}

/**
 * 冲突信息
 */
export interface ConflictInfo {
  /** 冲突类型 */
  type: ConflictType;
  
  /** 线条ID */
  strokeId: string;
  
  /** 客户端版本号 */
  clientVersion: number;
  
  /** 服务器版本号 */
  serverVersion: number;
  
  /** 客户端数据 */
  clientData: {
    stroke?: StrokePayload;
    transform?: TransformPayload;
    delete?: DeleteStrokePayload;
  };
  
  /** 服务器数据 */
  serverData: {
    stroke?: StrokePayload;
  };
  
  /** 冲突时间戳 */
  timestamp: number;
  
  /** 用户ID */
  userId: string;
}

/**
 * 冲突解决结果
 */
export interface ConflictResolutionResult {
  /** 是否成功解决 */
  success: boolean;
  
  /** 解决策略 */
  strategy: ConflictResolutionStrategy;
  
  /** 最终数据 */
  finalData?: {
    stroke?: StrokePayload;
    transform?: TransformPayload;
    delete?: DeleteStrokePayload;
  };
  
  /** 是否生成了新线条 */
  createdNewStroke?: boolean;
  
  /** 新线条ID */
  newStrokeId?: string;
  
  /** 消息 */
  message?: string;
  
  /** 需要通知的用户列表 */
  notifyUsers?: string[];
}

/**
 * 变换合并结果
 */
export interface TransformMergeResult {
  /** 是否可以合并 */
  canMerge: boolean;
  
  /** 合并后的变换数据 */
  mergedTransform?: TransformPayload;
  
  /** 合并后的线条数据 */
  mergedStroke?: StrokePayload;
  
  /** 冲突信息 */
  conflictInfo?: string;
}

/**
 * 冲突解决策略配置
 */
export interface ConflictStrategyConfig {
  /** 默认策略 */
  defaultStrategy: ConflictResolutionStrategy;
  
  /** 是否允许用户选择策略 */
  allowUserSelection: boolean;
  
  /** 是否自动合并变换 */
  autoMergeTransforms: boolean;
  
  /** 合并容差（像素） */
  mergeTolerance: number;
  
  /** 是否通知冲突 */
  notifyConflict: boolean;
  
  /** 冲突通知超时（毫秒） */
  conflictNotificationTimeout: number;
}

/**
 * 冲突解决器类
 */
export class ConflictResolver {
  private config: ConflictStrategyConfig;
  private pendingConflicts: Map<string, ConflictInfo> = new Map();

  constructor(config: Partial<ConflictStrategyConfig> = {}) {
    this.config = {
      defaultStrategy: config.defaultStrategy ?? ConflictResolutionStrategy.SERVER_PRIORITY,
      allowUserSelection: config.allowUserSelection ?? true,
      autoMergeTransforms: config.autoMergeTransforms ?? true,
      mergeTolerance: config.mergeTolerance ?? 5,
      notifyConflict: config.notifyConflict ?? true,
      conflictNotificationTimeout: config.conflictNotificationTimeout ?? 30000
    };
  }

  /**
   * 检测冲突
   */
  detectConflict(
    clientVersion: number,
    serverVersion: number,
    strokeId: string
  ): boolean {
    return clientVersion !== serverVersion;
  }

  /**
   * 创建冲突信息
   */
  createConflictInfo(
    type: ConflictType,
    strokeId: string,
    clientVersion: number,
    serverVersion: number,
    clientData: ConflictInfo['clientData'],
    serverData: ConflictInfo['serverData'],
    userId: string
  ): ConflictInfo {
    return {
      type,
      strokeId,
      clientVersion,
      serverVersion,
      clientData,
      serverData,
      timestamp: Date.now(),
      userId
    };
  }

  /**
   * 解决冲突
   */
  async resolveConflict(
    conflictInfo: ConflictInfo,
    strategy?: ConflictResolutionStrategy
  ): Promise<ConflictResolutionResult> {
    const resolutionStrategy = strategy ?? this.config.defaultStrategy;

    switch (resolutionStrategy) {
      case ConflictResolutionStrategy.SERVER_PRIORITY:
        return this.resolveWithServerPriority(conflictInfo);

      case ConflictResolutionStrategy.CLIENT_PRIORITY:
        return this.resolveWithClientPriority(conflictInfo);

      case ConflictResolutionStrategy.MERGE:
        return this.resolveWithMerge(conflictInfo);

      case ConflictResolutionStrategy.MANUAL:
        return this.resolveWithManual(conflictInfo);

      case ConflictResolutionStrategy.CANCEL:
        return this.resolveWithCancel(conflictInfo);

      default:
        return this.resolveWithServerPriority(conflictInfo);
    }
  }

  /**
   * 服务端优先策略
   */
  private resolveWithServerPriority(conflictInfo: ConflictInfo): ConflictResolutionResult {
    return {
      success: true,
      strategy: ConflictResolutionStrategy.SERVER_PRIORITY,
      finalData: {
        stroke: conflictInfo.serverData.stroke
      },
      message: '您的修改已被服务端数据覆盖',
      notifyUsers: [conflictInfo.userId]
    };
  }

  /**
   * 客户端优先策略
   */
  private resolveWithClientPriority(conflictInfo: ConflictInfo): ConflictResolutionResult {
    return {
      success: true,
      strategy: ConflictResolutionStrategy.CLIENT_PRIORITY,
      finalData: conflictInfo.clientData,
      message: '已强制更新服务端数据',
      notifyUsers: [conflictInfo.userId]
    };
  }

  /**
   * 合并策略
   */
  private async resolveWithMerge(conflictInfo: ConflictInfo): Promise<ConflictResolutionResult> {
    if (conflictInfo.type === ConflictType.TRANSFORM && this.config.autoMergeTransforms) {
      // 尝试合并变换
      const mergeResult = this.mergeTransforms(
        conflictInfo.clientData.transform!,
        conflictInfo.serverData.stroke!
      );

      if (mergeResult.canMerge && mergeResult.mergedTransform) {
        return {
          success: true,
          strategy: ConflictResolutionStrategy.MERGE,
          finalData: {
            transform: mergeResult.mergedTransform,
            stroke: mergeResult.mergedStroke
          },
          message: '已成功合并变换操作',
          notifyUsers: [conflictInfo.userId]
        };
      }
    }

    // 无法合并，生成新线条
    return this.createNewStrokeFromConflict(conflictInfo);
  }

  /**
   * 手动选择策略
   */
  private resolveWithManual(conflictInfo: ConflictInfo): Promise<ConflictResolutionResult> {
    // 将冲突信息存储到待处理列表
    this.pendingConflicts.set(conflictInfo.strokeId, conflictInfo);

    return Promise.resolve({
      success: false,
      strategy: ConflictResolutionStrategy.MANUAL,
      message: '请选择冲突解决方式',
      notifyUsers: [conflictInfo.userId]
    });
  }

  /**
   * 取消操作策略
   */
  private resolveWithCancel(conflictInfo: ConflictInfo): ConflictResolutionResult {
    return {
      success: true,
      strategy: ConflictResolutionStrategy.CANCEL,
      message: '操作已取消',
      notifyUsers: [conflictInfo.userId]
    };
  }

  /**
   * 合并变换操作
   */
  private mergeTransforms(
    clientTransform: TransformPayload,
    serverStroke: StrokePayload
  ): TransformMergeResult {
    try {
      // 计算变换差值
      const deltaX = clientTransform.worldX - serverStroke.worldX;
      const deltaY = clientTransform.worldY - serverStroke.worldY;
      const deltaRotation = clientTransform.rotation - serverStroke.rotation;
      const deltaStretch = clientTransform.stretchFactor - serverStroke.stretchFactor;

      // 检查是否在容差范围内
      const isWithinTolerance = 
        Math.abs(deltaX) <= this.config.mergeTolerance &&
        Math.abs(deltaY) <= this.config.mergeTolerance &&
        Math.abs(deltaRotation) <= 1 && // 1度容差
        Math.abs(deltaStretch) <= 0.1; // 0.1容差

      if (!isWithinTolerance) {
        return {
          canMerge: false,
          conflictInfo: '变换差值超出容差范围'
        };
      }

      // 合并变换
      const mergedTransform: TransformPayload = {
        strokeId: clientTransform.strokeId,
        worldX: serverStroke.worldX + deltaX,
        worldY: serverStroke.worldY + deltaY,
        rotation: serverStroke.rotation + deltaRotation,
        stretchFactor: serverStroke.stretchFactor + deltaStretch,
        shape: clientTransform.shape,
        timestamp: Date.now()
      };

      // 创建合并后的线条
      const mergedStroke: StrokePayload = {
        ...serverStroke,
        worldX: mergedTransform.worldX,
        worldY: mergedTransform.worldY,
        rotation: mergedTransform.rotation,
        stretchFactor: mergedTransform.stretchFactor,
        shape: mergedTransform.shape,
        version: serverStroke.version 
          ? { ...serverStroke.version, version: serverStroke.version.version + 1 } 
          : { version: 1, lastModifiedBy: 'system', lastModifiedAt: Date.now() }
      };

      return {
        canMerge: true,
        mergedTransform,
        mergedStroke
      };

    } catch (error) {
      return {
        canMerge: false,
        conflictInfo: error instanceof Error ? error.message : '合并变换时发生错误'
      };
    }
  }

  /**
   * 从冲突创建新线条
   */
  private createNewStrokeFromConflict(conflictInfo: ConflictInfo): ConflictResolutionResult {
    const newStrokeId = `conflict_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    let newStroke: StrokePayload | undefined;

    if (conflictInfo.clientData.stroke) {
      // 基于客户端数据创建新线条
      newStroke = {
        ...conflictInfo.clientData.stroke,
        id: newStrokeId,
        version: { version: 1, lastModifiedBy: 'system', lastModifiedAt: Date.now() }
      };
    } else if (conflictInfo.clientData.transform && conflictInfo.serverData.stroke) {
      // 基于变换创建新线条
      newStroke = {
        ...conflictInfo.serverData.stroke,
        id: newStrokeId,
        worldX: conflictInfo.clientData.transform.worldX,
        worldY: conflictInfo.clientData.transform.worldY,
        rotation: conflictInfo.clientData.transform.rotation,
        stretchFactor: conflictInfo.clientData.transform.stretchFactor,
        shape: conflictInfo.clientData.transform.shape,
        version: { version: 1, lastModifiedBy: 'system', lastModifiedAt: Date.now() }
      };
    }

    return {
      success: true,
      strategy: ConflictResolutionStrategy.MERGE,
      finalData: {
        stroke: newStroke
      },
      createdNewStroke: true,
      newStrokeId,
      message: '已创建新线条以避免冲突',
      notifyUsers: [conflictInfo.userId]
    };
  }

  /**
   * 处理用户手动选择的冲突解决方式
   */
  async handleManualResolution(
    strokeId: string,
    strategy: ConflictResolutionStrategy
  ): Promise<ConflictResolutionResult> {
    const conflictInfo = this.pendingConflicts.get(strokeId);
    
    if (!conflictInfo) {
      return {
        success: false,
        strategy: ConflictResolutionStrategy.MANUAL,
        message: '未找到待处理的冲突'
      };
    }

    // 移除待处理冲突
    this.pendingConflicts.delete(strokeId);

    // 执行选择的策略
    return await this.resolveConflict(conflictInfo, strategy);
  }

  /**
   * 获取待处理的冲突列表
   */
  getPendingConflicts(): ConflictInfo[] {
    return Array.from(this.pendingConflicts.values());
  }

  /**
   * 清理过期的待处理冲突
   */
  cleanupExpiredConflicts(): void {
    const now = Date.now();
    const expiredConflicts: string[] = [];

    for (const [strokeId, conflictInfo] of this.pendingConflicts.entries()) {
      if (now - conflictInfo.timestamp > this.config.conflictNotificationTimeout) {
        expiredConflicts.push(strokeId);
      }
    }

    for (const strokeId of expiredConflicts) {
      this.pendingConflicts.delete(strokeId);
    }

    if (expiredConflicts.length > 0) {
      console.log(`[ConflictResolver] 清理了 ${expiredConflicts.length} 个过期的待处理冲突`);
    }
  }

  /**
   * 获取配置
   */
  getConfig(): ConflictStrategyConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<ConflictStrategyConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * 设置默认策略
   */
  setDefaultStrategy(strategy: ConflictResolutionStrategy): void {
    this.config.defaultStrategy = strategy;
  }

  /**
   * 获取默认策略
   */
  getDefaultStrategy(): ConflictResolutionStrategy {
    return this.config.defaultStrategy;
  }
}

/**
 * 创建冲突解决器实例
 */
export function createConflictResolver(config?: Partial<ConflictStrategyConfig>): ConflictResolver {
  return new ConflictResolver(config);
}

/**
 * 房间冲突策略配置
 */
export interface RoomConflictStrategy {
  /** 房间ID */
  roomId: string;
  
  /** 默认冲突解决策略 */
  defaultStrategy: ConflictResolutionStrategy;
  
  /** 是否允许用户自定义策略 */
  allowUserCustomStrategy: boolean;
  
  /** 用户自定义策略映射 */
  userStrategies: Map<string, ConflictResolutionStrategy>;
  
  /** 更新时间戳 */
  updatedAt: number;
}

/**
 * 房间冲突策略管理器
 */
export class RoomConflictStrategyManager {
  private static instance: RoomConflictStrategyManager;
  private roomStrategies: Map<string, RoomConflictStrategy> = new Map();

  private constructor() {
    // 定期清理过期策略
    setInterval(() => this.cleanupExpiredStrategies(), 3600000); // 每小时清理一次
  }

  static getInstance(): RoomConflictStrategyManager {
    if (!RoomConflictStrategyManager.instance) {
      RoomConflictStrategyManager.instance = new RoomConflictStrategyManager();
    }
    return RoomConflictStrategyManager.instance;
  }

  /**
   * 获取房间的冲突策略
   */
  getRoomStrategy(roomId: string): RoomConflictStrategy | undefined {
    return this.roomStrategies.get(roomId);
  }

  /**
   * 设置房间的冲突策略
   */
  setRoomStrategy(
    roomId: string,
    strategy: Partial<RoomConflictStrategy>
  ): RoomConflictStrategy {
    const existing = this.roomStrategies.get(roomId) || {
      roomId,
      defaultStrategy: ConflictResolutionStrategy.SERVER_PRIORITY,
      allowUserCustomStrategy: true,
      userStrategies: new Map(),
      updatedAt: Date.now()
    };

    const updated: RoomConflictStrategy = {
      ...existing,
      ...strategy,
      roomId,
      updatedAt: Date.now()
    };

    this.roomStrategies.set(roomId, updated);
    return updated;
  }

  /**
   * 获取用户的冲突策略
   */
  getUserStrategy(roomId: string, userId: string): ConflictResolutionStrategy {
    const roomStrategy = this.roomStrategies.get(roomId);
    
    if (!roomStrategy) {
      return ConflictResolutionStrategy.SERVER_PRIORITY;
    }

    // 如果允许用户自定义策略，返回用户的策略
    if (roomStrategy.allowUserCustomStrategy) {
      return roomStrategy.userStrategies.get(userId) ?? roomStrategy.defaultStrategy;
    }

    return roomStrategy.defaultStrategy;
  }

  /**
   * 设置用户的冲突策略
   */
  setUserStrategy(
    roomId: string,
    userId: string,
    strategy: ConflictResolutionStrategy
  ): void {
    const roomStrategy = this.roomStrategies.get(roomId);
    
    if (!roomStrategy || !roomStrategy.allowUserCustomStrategy) {
      return;
    }

    roomStrategy.userStrategies.set(userId, strategy);
    roomStrategy.updatedAt = Date.now();
  }

  /**
   * 删除房间的冲突策略
   */
  removeRoomStrategy(roomId: string): void {
    this.roomStrategies.delete(roomId);
  }

  /**
   * 清理过期的策略（超过7天未更新）
   */
  private cleanupExpiredStrategies(): void {
    const now = Date.now();
    const expiryTime = 7 * 24 * 60 * 60 * 1000; // 7天
    const expiredRooms: string[] = [];

    for (const [roomId, strategy] of this.roomStrategies.entries()) {
      if (now - strategy.updatedAt > expiryTime) {
        expiredRooms.push(roomId);
      }
    }

    for (const roomId of expiredRooms) {
      this.roomStrategies.delete(roomId);
    }

    if (expiredRooms.length > 0) {
      console.log(`[RoomConflictStrategyManager] 清理了 ${expiredRooms.length} 个过期的房间策略`);
    }
  }

  /**
   * 获取所有房间策略
   */
  getAllRoomStrategies(): RoomConflictStrategy[] {
    return Array.from(this.roomStrategies.values());
  }
}

/**
 * 创建房间冲突策略管理器实例
 */
export function createRoomConflictStrategyManager(): RoomConflictStrategyManager {
  return RoomConflictStrategyManager.getInstance();
}