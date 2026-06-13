/**
 * 权限管理器
 * 
 * 基于角色的细粒度权限控制系统
 */

import type { Socket } from 'socket.io';
import type { UserRole } from '@magic-paint-music/shared';

/**
 * 权限操作类型
 */
export enum PermissionAction {
  // 房间操作
  CREATE_ROOM = 'create_room',
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  DELETE_ROOM = 'delete_room',
  
  // 绘制操作
  STROKE_START = 'stroke_start',
  STROKE_MOVE = 'stroke_move',
  STROKE_END = 'stroke_end',
  STROKE_TRANSFORM = 'stroke_transform',
  STROKE_DELETE = 'stroke_delete',
  STROKE_CLEAR = 'stroke_clear',
  
  // 用户操作
  RENAME_USER = 'rename_user',
  KICK_USER = 'kick_user',
  CHANGE_ROLE = 'change_role',
  
  // 聊天操作
  SEND_CHAT = 'send_chat',
  DELETE_CHAT = 'delete_chat',
  
  // 音频操作
  TRIGGER_NOTE = 'trigger_note',
  
  // 管理操作
  VIEW_ROOM_INFO = 'view_room_info',
  VIEW_USER_LIST = 'view_user_list',
  VIEW_STROKE_LIST = 'view_stroke_list',
  EXPORT_DATA = 'export_data',
  RESET_ROOM = 'reset_room'
}

/**
 * 资源类型
 */
export enum ResourceType {
  ROOM = 'room',
  STROKE = 'stroke',
  USER = 'user',
  CHAT_MESSAGE = 'chat_message',
  AUDIO = 'audio'
}

/**
 * 权限检查上下文
 */
export interface PermissionContext {
  /** 操作者用户ID */
  userId: string;
  /** 操作者角色 */
  role: UserRole;
  /** 房间ID */
  roomId?: string;
  /** 房主ID */
  ownerId?: string;
  /** 目标资源ID */
  resourceId?: string;
  /** 资源所有者ID */
  resourceOwnerId?: string;
  /** 额外上下文数据 */
  metadata?: Record<string, unknown>;
}

/**
 * 权限检查结果
 */
export interface PermissionCheckResult {
  /** 是否允许操作 */
  allowed: boolean;
  /** 拒绝原因 */
  reason?: string;
  /** 错误代码 */
  code?: string;
}

/**
 * 权限规则
 */
export interface PermissionRule {
  /** 操作类型 */
  action: PermissionAction;
  /** 资源类型 */
  resourceType: ResourceType;
  /** 允许的角色列表 */
  allowedRoles: UserRole[];
  /** 是否需要是资源所有者 */
  requireOwnership?: boolean;
  /** 是否需要是房主 */
  requireAdmin?: boolean;
  /** 自定义检查函数 */
  customCheck?: (context: PermissionContext) => boolean;
}

/**
 * 权限管理器类
 */
export class PermissionManager {
  private static instance: PermissionManager;
  private rules: Map<string, PermissionRule> = new Map();

  private constructor() {
    this.initializeDefaultRules();
  }

  static getInstance(): PermissionManager {
    if (!PermissionManager.instance) {
      PermissionManager.instance = new PermissionManager();
    }
    return PermissionManager.instance;
  }

  /**
   * 初始化默认权限规则
   */
  private initializeDefaultRules(): void {
    // 房间操作权限
    this.addRule({
      action: PermissionAction.CREATE_ROOM,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['painter', 'admin']
    });

    this.addRule({
      action: PermissionAction.JOIN_ROOM,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.LEAVE_ROOM,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.DELETE_ROOM,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['admin'],
      requireAdmin: true
    });

    // 绘制操作权限
    this.addRule({
      action: PermissionAction.STROKE_START,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'admin']
    });

    this.addRule({
      action: PermissionAction.STROKE_MOVE,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'admin']
    });

    this.addRule({
      action: PermissionAction.STROKE_END,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'admin']
    });

    this.addRule({
      action: PermissionAction.STROKE_TRANSFORM,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'admin'],
      requireOwnership: true,
      customCheck: (context) => {
        // 画家只能修改自己的线条，房主可以修改任何线条
        return context.role === 'admin' || context.userId === context.resourceOwnerId;
      }
    });

    this.addRule({
      action: PermissionAction.STROKE_DELETE,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'admin'],
      requireOwnership: true,
      customCheck: (context) => {
        // 画家只能删除自己的线条，房主可以删除任何线条
        return context.role === 'admin' || context.userId === context.resourceOwnerId;
      }
    });

    this.addRule({
      action: PermissionAction.STROKE_CLEAR,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['admin'],
      requireAdmin: true
    });

    // 用户操作权限
    this.addRule({
      action: PermissionAction.RENAME_USER,
      resourceType: ResourceType.USER,
      allowedRoles: ['painter', 'spectator', 'admin'],
      requireOwnership: true,
      customCheck: (context) => {
        // 用户只能修改自己的用户名
        return context.userId === context.resourceOwnerId;
      }
    });

    this.addRule({
      action: PermissionAction.KICK_USER,
      resourceType: ResourceType.USER,
      allowedRoles: ['admin'],
      requireAdmin: true,
      customCheck: (context) => {
        // 房主不能踢自己
        return context.userId !== context.resourceOwnerId;
      }
    });

    this.addRule({
      action: PermissionAction.CHANGE_ROLE,
      resourceType: ResourceType.USER,
      allowedRoles: ['admin'],
      requireAdmin: true
    });

    // 聊天操作权限
    this.addRule({
      action: PermissionAction.SEND_CHAT,
      resourceType: ResourceType.CHAT_MESSAGE,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.DELETE_CHAT,
      resourceType: ResourceType.CHAT_MESSAGE,
      allowedRoles: ['admin'],
      requireAdmin: true
    });

    // 音频操作权限
    this.addRule({
      action: PermissionAction.TRIGGER_NOTE,
      resourceType: ResourceType.AUDIO,
      allowedRoles: ['painter', 'admin']
    });

    // 管理操作权限
    this.addRule({
      action: PermissionAction.VIEW_ROOM_INFO,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.VIEW_USER_LIST,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.VIEW_STROKE_LIST,
      resourceType: ResourceType.STROKE,
      allowedRoles: ['painter', 'spectator', 'admin']
    });

    this.addRule({
      action: PermissionAction.EXPORT_DATA,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['admin'],
      requireAdmin: true
    });

    this.addRule({
      action: PermissionAction.RESET_ROOM,
      resourceType: ResourceType.ROOM,
      allowedRoles: ['admin'],
      requireAdmin: true
    });
  }

  /**
   * 添加权限规则
   */
  addRule(rule: PermissionRule): void {
    const key = `${rule.action}:${rule.resourceType}`;
    this.rules.set(key, rule);
  }

  /**
   * 移除权限规则
   */
  removeRule(action: PermissionAction, resourceType: ResourceType): void {
    const key = `${action}:${resourceType}`;
    this.rules.delete(key);
  }

  /**
   * 获取权限规则
   */
  getRule(action: PermissionAction, resourceType: ResourceType): PermissionRule | undefined {
    const key = `${action}:${resourceType}`;
    return this.rules.get(key);
  }

  /**
   * 检查权限
   */
  checkPermission(
    action: PermissionAction,
    resourceType: ResourceType,
    context: PermissionContext
  ): PermissionCheckResult {
    const rule = this.getRule(action, resourceType);

    // 如果没有找到规则，默认拒绝
    if (!rule) {
      return {
        allowed: false,
        reason: '未定义的权限规则',
        code: 'NO_RULE_DEFINED'
      };
    }

    // 检查角色是否在允许列表中
    if (!rule.allowedRoles.includes(context.role)) {
      return {
        allowed: false,
        reason: `角色 ${context.role} 无权执行此操作`,
        code: 'INSUFFICIENT_ROLE'
      };
    }

    // 检查是否需要房主权限
    if (rule.requireAdmin && context.role !== 'admin') {
      return {
        allowed: false,
        reason: '此操作需要房主权限',
        code: 'ADMIN_REQUIRED'
      };
    }

    // 检查是否需要资源所有权
    if (rule.requireOwnership && context.resourceOwnerId) {
      if (context.userId !== context.resourceOwnerId) {
        return {
          allowed: false,
          reason: '只能操作自己的资源',
          code: 'OWNERSHIP_REQUIRED'
        };
      }
    }

    // 执行自定义检查
    if (rule.customCheck) {
      try {
        const customResult = rule.customCheck(context);
        if (!customResult) {
          return {
            allowed: false,
            reason: '自定义权限检查失败',
            code: 'CUSTOM_CHECK_FAILED'
          };
        }
      } catch (error) {
        return {
          allowed: false,
          reason: '权限检查过程中发生错误',
          code: 'CHECK_ERROR'
        };
      }
    }

    return {
      allowed: true
    };
  }

  /**
   * 批量检查权限
   */
  checkPermissions(
    checks: Array<{
      action: PermissionAction;
      resourceType: ResourceType;
      context: PermissionContext;
    }>
  ): Map<string, PermissionCheckResult> {
    const results = new Map<string, PermissionCheckResult>();

    for (const check of checks) {
      const key = `${check.action}:${check.resourceType}`;
      const result = this.checkPermission(
        check.action,
        check.resourceType,
        check.context
      );
      results.set(key, result);
    }

    return results;
  }

  /**
   * 获取角色的所有权限
   */
  getRolePermissions(role: UserRole): PermissionAction[] {
    const permissions: PermissionAction[] = [];

    for (const [key, rule] of this.rules.entries()) {
      if (rule.allowedRoles.includes(role)) {
        permissions.push(rule.action);
      }
    }

    return permissions;
  }

  /**
   * 获取用户在房间中的权限上下文
   */
  async getUserPermissionContext(
    socket: Socket,
    resourceOwnerId?: string
  ): Promise<PermissionContext> {
    const userId = socket.data.userId as string;
    const role = socket.data.role as UserRole;
    const roomId = socket.data.roomCode as string;
    const ownerId = socket.data.ownerId as string | undefined;

    return {
      userId,
      role,
      roomId,
      ownerId,
      resourceId: resourceOwnerId,
      resourceOwnerId,
      metadata: {
        socketId: socket.id
      }
    };
  }
}

/**
 * 创建权限管理器实例
 */
export function createPermissionManager(): PermissionManager {
  return PermissionManager.getInstance();
}