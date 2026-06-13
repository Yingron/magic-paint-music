/**
 * 权限中间件
 * 
 * 在处理 WebSocket 消息前检查用户权限
 */

import type { Socket } from 'socket.io';
import type { UserRole } from '@magic-paint-music/shared';
import { PermissionManager, PermissionAction, ResourceType, type PermissionContext, type PermissionCheckResult } from './permissionManager.js';

/**
 * 权限中间件配置
 */
export interface PermissionMiddlewareConfig {
  /** 是否启用严格模式（严格模式下权限拒绝会断开连接） */
  strictMode?: boolean;
  /** 是否记录权限拒绝日志 */
  enableLogging?: boolean;
  /** 权限拒绝时是否发送通知给用户 */
  sendNotification?: boolean;
}

/**
 * 权限拒绝事件
 */
export interface PermissionDeniedEvent {
  /** 用户ID */
  userId: string;
  /** 用户角色 */
  role: UserRole;
  /** 操作类型 */
  action: PermissionAction;
  /** 资源类型 */
  resourceType: ResourceType;
  /** 拒绝原因 */
  reason: string;
  /** 错误代码 */
  code: string;
  /** 时间戳 */
  timestamp: number;
  /** 房间ID */
  roomId?: string;
  /** Socket ID */
  socketId: string;
}

/**
 * 权限中间件类
 */
export class PermissionMiddleware {
  private static instance: PermissionMiddleware;
  private config: Required<PermissionMiddlewareConfig>;
  private permissionManager: PermissionManager;
  private deniedEvents: PermissionDeniedEvent[] = [];

  private constructor(config: PermissionMiddlewareConfig = {}) {
    this.config = {
      strictMode: config.strictMode ?? false,
      enableLogging: config.enableLogging ?? true,
      sendNotification: config.sendNotification ?? true
    };
    this.permissionManager = PermissionManager.getInstance();
  }

  static getInstance(config?: PermissionMiddlewareConfig): PermissionMiddleware {
    if (!PermissionMiddleware.instance) {
      PermissionMiddleware.instance = new PermissionMiddleware(config);
    }
    return PermissionMiddleware.instance;
  }

  /**
   * 检查权限
   */
  async checkPermission(
    socket: Socket,
    action: PermissionAction,
    resourceType: ResourceType,
    resourceOwnerId?: string
  ): Promise<PermissionCheckResult> {
    const context = await this.permissionManager.getUserPermissionContext(socket, resourceOwnerId);
    const result = this.permissionManager.checkPermission(action, resourceType, context);

    if (!result.allowed) {
      // 记录权限拒绝事件
      const deniedEvent: PermissionDeniedEvent = {
        userId: context.userId,
        role: context.role,
        action,
        resourceType,
        reason: result.reason || '未知原因',
        code: result.code || 'UNKNOWN',
        timestamp: Date.now(),
        roomId: context.roomId,
        socketId: socket.id
      };

      this.recordDeniedEvent(deniedEvent);

      // 发送权限拒绝通知
      if (this.config.sendNotification) {
        this.sendPermissionDeniedNotification(socket, deniedEvent);
      }

      // 严格模式下断开连接
      if (this.config.strictMode) {
        socket.disconnect();
      }
    }

    return result;
  }

  /**
   * 检查WebSocket消息权限
   */
  async checkMessagePermission(socket: Socket, messageType: string, data: unknown): Promise<PermissionCheckResult> {
    let action: PermissionAction | undefined;
    let resourceType: ResourceType;
    let resourceOwnerId: string | undefined;

    // 根据消息类型映射到权限操作
    switch (messageType) {
      case 'STROKE_START':
        action = PermissionAction.STROKE_START;
        resourceType = ResourceType.STROKE;
        break;

      case 'STROKE_MOVE':
        action = PermissionAction.STROKE_MOVE;
        resourceType = ResourceType.STROKE;
        break;

      case 'STROKE_END':
        action = PermissionAction.STROKE_END;
        resourceType = ResourceType.STROKE;
        break;

      case 'STROKE_TRANSFORM':
        action = PermissionAction.STROKE_TRANSFORM;
        resourceType = ResourceType.STROKE;
        // 获取线条所有者ID
        if (data && typeof data === 'object' && 'strokeId' in data) {
          resourceOwnerId = await this.getStrokeOwnerId(socket, data.strokeId as string);
        }
        break;

      case 'STROKE_DELETE':
        action = PermissionAction.STROKE_DELETE;
        resourceType = ResourceType.STROKE;
        // 获取线条所有者ID
        if (data && typeof data === 'object' && 'strokeId' in data) {
          resourceOwnerId = await this.getStrokeOwnerId(socket, data.strokeId as string);
        }
        break;

      case 'STROKE_CLEAR':
        action = PermissionAction.STROKE_CLEAR;
        resourceType = ResourceType.STROKE;
        break;

      case 'USER_RENAME':
        action = PermissionAction.RENAME_USER;
        resourceType = ResourceType.USER;
        // 获取目标用户ID
        if (data && typeof data === 'object' && 'userId' in data) {
          resourceOwnerId = data.userId as string;
        }
        break;

      case 'CHAT_MESSAGE':
        action = PermissionAction.SEND_CHAT;
        resourceType = ResourceType.CHAT_MESSAGE;
        break;

      case 'NOTE_TRIGGER':
        action = PermissionAction.TRIGGER_NOTE;
        resourceType = ResourceType.AUDIO;
        break;

      case 'ROOM_ROLE_CHANGE':
        action = PermissionAction.CHANGE_ROLE;
        resourceType = ResourceType.USER;
        break;

      // 以下消息类型不需要权限检查（只读操作）
      case 'ROOM_STATE':
      case 'ROOM_LIST':
      case 'USER_JOINED':
      case 'USER_LEFT':
      case 'USER_COUNT':
      case 'USER_CURSOR':
      case 'CHAT_HISTORY':
      case 'CONFLICT_DETECTED':
      case 'CONFLICT_RESOLVED':
        return {
          allowed: true
        };

      default:
        return {
          allowed: false,
          reason: '未知的消息类型',
          code: 'UNKNOWN_MESSAGE_TYPE'
        };
    }

    if (!action) {
      return {
        allowed: false,
        reason: '无法确定权限操作类型',
        code: 'CANNOT_DETERMINE_ACTION'
      };
    }

    return await this.checkPermission(socket, action, resourceType, resourceOwnerId);
  }

  /**
   * 获取线条所有者ID
   */
  private async getStrokeOwnerId(socket: Socket, strokeId: string): Promise<string | undefined> {
    // 从房间管理器获取线条信息
    const roomCode = socket.data.roomCode as string;
    if (!roomCode) {
      return undefined;
    }

    try {
      // 这里需要访问房间管理器，可以通过 socket.data.roomManager 获取
      const roomManager = socket.data.roomManager;
      if (roomManager && typeof roomManager.getStroke === 'function') {
        const stroke = await roomManager.getStroke(roomCode, strokeId);
        return stroke?.userId;
      }
    } catch (error) {
      console.error('获取线条所有者ID失败:', error);
    }

    return undefined;
  }

  /**
   * 记录权限拒绝事件
   */
  private recordDeniedEvent(event: PermissionDeniedEvent): void {
    this.deniedEvents.push(event);

    // 只保留最近1000条记录
    if (this.deniedEvents.length > 1000) {
      this.deniedEvents = this.deniedEvents.slice(-1000);
    }

    // 记录日志
    if (this.config.enableLogging) {
      console.warn(`[权限拒绝] 用户 ${event.userId} (${event.role}) 尝试执行 ${event.action} 操作被拒绝: ${event.reason}`);
    }
  }

  /**
   * 发送权限拒绝通知
   */
  private sendPermissionDeniedNotification(socket: Socket, event: PermissionDeniedEvent): void {
    socket.emit('PERMISSION_DENIED', {
      action: event.action,
      reason: event.reason,
      code: event.code,
      timestamp: event.timestamp
    });
  }

  /**
   * 获取权限拒绝事件
   */
  getDeniedEvents(limit: number = 100): PermissionDeniedEvent[] {
    return this.deniedEvents.slice(-limit);
  }

  /**
   * 获取用户的权限拒绝事件
   */
  getUserDeniedEvents(userId: string, limit: number = 100): PermissionDeniedEvent[] {
    return this.deniedEvents
      .filter(event => event.userId === userId)
      .slice(-limit);
  }

  /**
   * 清空权限拒绝事件
   */
  clearDeniedEvents(): void {
    this.deniedEvents = [];
  }

  /**
   * 获取权限统计信息
   */
  getPermissionStats(): {
    totalDenied: number;
    byAction: Record<string, number>;
    byRole: Record<string, number>;
    byCode: Record<string, number>;
  } {
    const stats = {
      totalDenied: this.deniedEvents.length,
      byAction: {} as Record<string, number>,
      byRole: {} as Record<string, number>,
      byCode: {} as Record<string, number>
    };

    for (const event of this.deniedEvents) {
      // 按操作类型统计
      stats.byAction[event.action] = (stats.byAction[event.action] || 0) + 1;

      // 按角色统计
      stats.byRole[event.role] = (stats.byRole[event.role] || 0) + 1;

      // 按错误代码统计
      stats.byCode[event.code] = (stats.byCode[event.code] || 0) + 1;
    }

    return stats;
  }
}

/**
 * 创建权限中间件实例
 */
export function createPermissionMiddleware(config?: PermissionMiddlewareConfig): PermissionMiddleware {
  return PermissionMiddleware.getInstance(config);
}

/**
 * Socket.IO 中间件包装器
 */
export function createPermissionMiddlewareWrapper(
  permissionMiddleware: PermissionMiddleware
) {
  return async (socket: Socket, next: (err?: Error) => void) => {
    // 为每个连接添加权限检查方法
    socket.data.permissionMiddleware = permissionMiddleware;

    // 设置默认角色为观众
    if (!socket.data.role) {
      socket.data.role = 'spectator';
    }

    next();
  };
}

/**
 * 消息权限检查钩子
 */
export function createPermissionCheckHook(permissionMiddleware: PermissionMiddleware) {
  return async (
    socket: Socket,
    messageType: string,
    data: unknown,
    callback?: (result: PermissionCheckResult) => void
  ): Promise<boolean> => {
    const result = await permissionMiddleware.checkMessagePermission(socket, messageType, data);

    if (callback) {
      callback(result);
    }

    return result.allowed;
  };
}

/**
 * 角色变更请求处理
 */
export async function handleRoleChangeRequest(
  socket: Socket,
  targetUserId: string,
  newRole: UserRole
): Promise<{ success: boolean; message?: string }> {
  const permissionMiddleware = PermissionMiddleware.getInstance();

  // 检查是否有权限更改角色
  const result = await permissionMiddleware.checkPermission(
    socket,
    PermissionAction.CHANGE_ROLE,
    ResourceType.USER,
    targetUserId
  );

  if (!result.allowed) {
    return {
      success: false,
      message: result.reason
    };
  }

  // 执行角色变更逻辑
  try {
    const roomCode = socket.data.roomCode as string;
    const roomManager = socket.data.roomManager;

    if (roomManager && typeof roomManager.changeUserRole === 'function') {
      await roomManager.changeUserRole(roomCode, targetUserId, newRole);

      // 通知房间内所有用户
      socket.to(roomCode).emit('ROOM_ROLE_CHANGE', {
        userId: targetUserId,
        role: newRole
      });

      return {
        success: true
      };
    } else {
      return {
        success: false,
        message: '房间管理器不可用'
      };
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '角色变更失败'
    };
  }
}

/**
 * 踢人请求处理
 */
export async function handleKickUserRequest(
  socket: Socket,
  targetUserId: string,
  reason?: string
): Promise<{ success: boolean; message?: string }> {
  const permissionMiddleware = PermissionMiddleware.getInstance();

  // 检查是否有权限踢人
  const result = await permissionMiddleware.checkPermission(
    socket,
    PermissionAction.KICK_USER,
    ResourceType.USER,
    targetUserId
  );

  if (!result.allowed) {
    return {
      success: false,
      message: result.reason
    };
  }

  // 执行踢人逻辑
  try {
    const roomCode = socket.data.roomCode as string;
    const roomManager = socket.data.roomManager;

    if (roomManager && typeof roomManager.kickUser === 'function') {
      await roomManager.kickUser(roomCode, targetUserId, reason);

      return {
        success: true
      };
    } else {
      return {
        success: false,
        message: '房间管理器不可用'
      };
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '踢人失败'
    };
  }
}