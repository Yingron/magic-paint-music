/**
 * 冲突解决中间件
 * 
 * 处理 WebSocket 消息中的冲突检测和解决
 */

import type { Socket } from 'socket.io';
import type { StrokePayload, TransformPayload, DeleteStrokePayload, ConflictStrategy } from '@magic-paint-music/shared';
import { 
  ConflictResolver, 
  ConflictResolutionStrategy, 
  ConflictType,
  createConflictResolver,
  createRoomConflictStrategyManager,
  type ConflictInfo,
  type ConflictResolutionResult
} from '@magic-paint-music/shared/conflictStrategy';

/**
 * 冲突解决中间件配置
 */
export interface ConflictMiddlewareConfig {
  /** 是否启用严格模式 */
  strictMode?: boolean;
  /** 是否记录冲突日志 */
  enableConflictLogging?: boolean;
  /** 是否启用自动合并 */
  enableAutoMerge?: boolean;
  /** 冲突解决超时时间（毫秒） */
  conflictResolutionTimeout?: number;
}

/**
 * 冲突事件监听器
 */
export interface ConflictEventListeners {
  /** 冲突检测到时触发 */
  onConflictDetected?: (conflictInfo: ConflictInfo) => void;
  /** 冲突解决后触发 */
  onConflictResolved?: (result: ConflictResolutionResult) => void;
  /** 冲突解决失败时触发 */
  onConflictResolutionFailed?: (conflictInfo: ConflictInfo, error: Error) => void;
}

/**
 * 冲突解决中间件类
 */
export class ConflictMiddleware {
  private conflictResolver: ConflictResolver;
  private roomStrategyManager = createRoomConflictStrategyManager();
  private config: ConflictMiddlewareConfig;
  private eventListeners: ConflictEventListeners = {};

  constructor(config: ConflictMiddlewareConfig = {}) {
    this.config = {
      strictMode: config.strictMode ?? false,
      enableConflictLogging: config.enableConflictLogging ?? true,
      enableAutoMerge: config.enableAutoMerge ?? true,
      conflictResolutionTimeout: config.conflictResolutionTimeout ?? 10000
    };

    this.conflictResolver = createConflictResolver({
      defaultStrategy: ConflictResolutionStrategy.SERVER_PRIORITY,
      allowUserSelection: true,
      autoMergeTransforms: this.config.enableAutoMerge,
      mergeTolerance: 5,
      notifyConflict: true,
      conflictNotificationTimeout: 30000
    });

    // 定期清理过期的待处理冲突
    setInterval(() => {
      this.conflictResolver.cleanupExpiredConflicts();
    }, 60000); // 每分钟清理一次
  }

  /**
   * 设置事件监听器
   */
  setEventListeners(listeners: ConflictEventListeners): void {
    this.eventListeners = { ...this.eventListeners, ...listeners };
  }

  /**
   * 处理变换操作的冲突
   */
  async handleTransformConflict(
    socket: Socket,
    transformPayload: TransformPayload,
    currentStroke: StrokePayload,
    clientVersion: number,
    serverVersion: number
  ): Promise<ConflictResolutionResult> {
    const userId = socket.data.userId as string;
    const roomId = socket.data.roomCode as string;

    // 检测冲突
    if (!this.conflictResolver.detectConflict(clientVersion, serverVersion, transformPayload.strokeId)) {
      // 无冲突，直接返回成功
      return {
        success: true,
        strategy: ConflictResolutionStrategy.SERVER_PRIORITY,
        finalData: {
          transform: transformPayload,
          stroke: currentStroke
        }
      };
    }

    // 创建冲突信息
    const conflictInfo: ConflictInfo = this.conflictResolver.createConflictInfo(
      ConflictType.TRANSFORM,
      transformPayload.strokeId,
      clientVersion,
      serverVersion,
      {
        transform: transformPayload,
        stroke: currentStroke
      },
      {
        stroke: currentStroke
      },
      userId
    );

    // 触发冲突检测事件
    if (this.eventListeners.onConflictDetected) {
      this.eventListeners.onConflictDetected(conflictInfo);
    }

    // 记录冲突日志
    if (this.config.enableConflictLogging) {
      this.logConflict(conflictInfo);
    }

    // 获取用户的冲突解决策略
    const userStrategy = this.getUserConflictStrategy(roomId, userId);

    // 解决冲突
    try {
      const result = await this.conflictResolver.resolveConflict(conflictInfo, userStrategy);

      // 触发冲突解决事件
      if (this.eventListeners.onConflictResolved) {
        this.eventListeners.onConflictResolved(result);
      }

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error');
      
      // 触发冲突解决失败事件
      if (this.eventListeners.onConflictResolutionFailed) {
        this.eventListeners.onConflictResolutionFailed(conflictInfo, err);
      }

      return {
        success: false,
        strategy: ConflictResolutionStrategy.SERVER_PRIORITY,
        message: `冲突解决失败: ${err.message}`
      };
    }
  }

  /**
   * 处理删除操作的冲突
   */
  async handleDeleteConflict(
    socket: Socket,
    deletePayload: DeleteStrokePayload,
    currentStroke: StrokePayload,
    clientVersion: number,
    serverVersion: number
  ): Promise<ConflictResolutionResult> {
    const userId = socket.data.userId as string;
    const roomId = socket.data.roomCode as string;

    // 检测冲突
    if (!this.conflictResolver.detectConflict(clientVersion, serverVersion, deletePayload.strokeId)) {
      // 无冲突，直接返回成功
      return {
        success: true,
        strategy: ConflictResolutionStrategy.SERVER_PRIORITY,
        finalData: {
          delete: deletePayload,
          stroke: currentStroke
        }
      };
    }

    // 创建冲突信息
    const conflictInfo: ConflictInfo = this.conflictResolver.createConflictInfo(
      ConflictType.DELETE,
      deletePayload.strokeId,
      clientVersion,
      serverVersion,
      {
        delete: deletePayload,
        stroke: currentStroke
      },
      {
        stroke: currentStroke
      },
      userId
    );

    // 触发冲突检测事件
    if (this.eventListeners.onConflictDetected) {
      this.eventListeners.onConflictDetected(conflictInfo);
    }

    // 记录冲突日志
    if (this.config.enableConflictLogging) {
      this.logConflict(conflictInfo);
    }

    // 获取用户的冲突解决策略
    const userStrategy = this.getUserConflictStrategy(roomId, userId);

    // 解决冲突
    try {
      const result = await this.conflictResolver.resolveConflict(conflictInfo, userStrategy);

      // 触发冲突解决事件
      if (this.eventListeners.onConflictResolved) {
        this.eventListeners.onConflictResolved(result);
      }

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error');
      
      // 触发冲突解决失败事件
      if (this.eventListeners.onConflictResolutionFailed) {
        this.eventListeners.onConflictResolutionFailed(conflictInfo, err);
      }

      return {
        success: false,
        strategy: ConflictResolutionStrategy.SERVER_PRIORITY,
        message: `冲突解决失败: ${err.message}`
      };
    }
  }

  /**
   * 处理手动冲突解决
   */
  async handleManualConflictResolution(
    socket: Socket,
    strokeId: string,
    strategy: ConflictStrategy
  ): Promise<ConflictResolutionResult> {
    const userId = socket.data.userId as string;
    
    try {
      const result = await this.conflictResolver.handleManualResolution(
        strokeId,
        strategy as ConflictResolutionStrategy
      );

      if (this.eventListeners.onConflictResolved) {
        this.eventListeners.onConflictResolved(result);
      }

      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Unknown error');
      
      return {
        success: false,
        strategy: ConflictResolutionStrategy.MANUAL,
        message: `手动冲突解决失败: ${err.message}`
      };
    }
  }

  /**
   * 设置房间冲突策略
   */
  setRoomConflictStrategy(
    roomId: string,
    defaultStrategy: ConflictStrategy,
    allowUserCustomStrategy: boolean = true
  ): void {
    this.roomStrategyManager.setRoomStrategy(roomId, {
      defaultStrategy: defaultStrategy as ConflictResolutionStrategy,
      allowUserCustomStrategy
    });
  }

  /**
   * 设置用户冲突策略
   */
  setUserConflictStrategy(
    roomId: string,
    userId: string,
    strategy: ConflictStrategy
  ): void {
    this.roomStrategyManager.setUserStrategy(
      roomId,
      userId,
      strategy as ConflictResolutionStrategy
    );
  }

  /**
   * 获取用户冲突策略
   */
  getUserConflictStrategy(roomId: string, userId: string): ConflictResolutionStrategy {
    return this.roomStrategyManager.getUserStrategy(roomId, userId);
  }

  /**
   * 获取待处理的冲突列表
   */
  getPendingConflicts(): ConflictInfo[] {
    return this.conflictResolver.getPendingConflicts();
  }

  /**
   * 记录冲突日志
   */
  private logConflict(conflictInfo: ConflictInfo): void {
    const logData = {
      type: 'CONFLICT_DETECTED',
      conflictType: conflictInfo.type,
      strokeId: conflictInfo.strokeId,
      userId: conflictInfo.userId,
      clientVersion: conflictInfo.clientVersion,
      serverVersion: conflictInfo.serverVersion,
      timestamp: conflictInfo.timestamp
    };

    console.log('[ConflictMiddleware]', JSON.stringify(logData));
  }

  /**
   * 获取配置
   */
  getConfig(): ConflictMiddlewareConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<ConflictMiddlewareConfig>): void {
    this.config = { ...this.config, ...config };
    
    // 更新冲突解决器配置
    if (config.enableAutoMerge !== undefined) {
      this.conflictResolver.updateConfig({
        autoMergeTransforms: config.enableAutoMerge
      });
    }
  }
}

/**
 * 创建冲突解决中间件实例
 */
export function createConflictMiddleware(config?: ConflictMiddlewareConfig): ConflictMiddleware {
  return new ConflictMiddleware(config);
}

/**
 * Socket.IO 中间件包装器
 */
export function createConflictMiddlewareWrapper(conflictMiddleware: ConflictMiddleware) {
  return async (socket: Socket, next: (err?: Error) => void) => {
    // 在 socket 上附加冲突解决中间件
    socket.data.conflictMiddleware = conflictMiddleware;
    
    // 监听手动冲突解决请求
    socket.on('CONFLICT_RESOLVE', async (data: { strokeId: string; strategy: ConflictStrategy }) => {
      try {
        const result = await conflictMiddleware.handleManualConflictResolution(
          socket,
          data.strokeId,
          data.strategy
        );

        // 发送解决结果
        socket.emit('CONFLICT_RESOLVED', {
          strokeId: data.strokeId,
          success: result.success,
          strategy: result.strategy,
          message: result.message,
          createdNewStroke: result.createdNewStroke,
          newStrokeId: result.newStrokeId
        });

        // 如果解决成功，通知相关用户
        if (result.success && result.notifyUsers) {
          result.notifyUsers.forEach(userId => {
            socket.to(`user:${userId}`).emit('CONFLICT_RESOLVED', {
              strokeId: data.strokeId,
              success: result.success,
              strategy: result.strategy,
              message: result.message,
              createdNewStroke: result.createdNewStroke,
              newStrokeId: result.newStrokeId
            });
          });
        }
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown error');
        socket.emit('CONFLICT_RESOLVED', {
          strokeId: data.strokeId,
          success: false,
          message: `冲突解决失败: ${err.message}`
        });
      }
    });

    // 监听用户冲突策略设置请求
    socket.on('SET_CONFLICT_STRATEGY', (data: { strategy: ConflictStrategy }) => {
      const userId = socket.data.userId as string;
      const roomId = socket.data.roomCode as string;
      
      if (userId && roomId) {
        conflictMiddleware.setUserConflictStrategy(roomId, userId, data.strategy);
        
        socket.emit('CONFLICT_STRATEGY_SET', {
          success: true,
          strategy: data.strategy
        });
      }
    });

    next();
  };
}