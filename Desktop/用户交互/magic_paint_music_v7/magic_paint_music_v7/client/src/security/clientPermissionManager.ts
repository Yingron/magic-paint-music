/**
 * 前端权限管理工具
 * 
 * 根据用户角色控制UI元素的显示/隐藏和操作权限
 */

import type { UserRole } from '@magic-paint-music/shared';

/**
 * 权限操作类型
 */
export enum PermissionAction {
  // 房间操作
  CREATE_ROOM = 'create_room',
  JOIN_ROOM = 'join_room',
  LEAVE_ROOM = 'leave_room',
  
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
  
  // 音频操作
  TRIGGER_NOTE = 'trigger_note',
  
  // 管理操作
  VIEW_ROOM_INFO = 'view_room_info',
  RESET_ROOM = 'reset_room'
}

/**
 * 权限检查结果
 */
export interface PermissionCheckResult {
  /** 是否允许操作 */
  allowed: boolean;
  /** 拒绝原因 */
  reason?: string;
}

/**
 * 前端权限管理器类
 */
export class ClientPermissionManager {
  private static instance: ClientPermissionManager;
  private currentRole: UserRole = 'spectator';
  private isOwner: boolean = false;

  private constructor() {}

  static getInstance(): ClientPermissionManager {
    if (!ClientPermissionManager.instance) {
      ClientPermissionManager.instance = new ClientPermissionManager();
    }
    return ClientPermissionManager.instance;
  }

  /**
   * 设置当前用户角色
   */
  setCurrentRole(role: UserRole, isOwner: boolean = false): void {
    this.currentRole = role;
    this.isOwner = isOwner;
  }

  /**
   * 获取当前用户角色
   */
  getCurrentRole(): UserRole {
    return this.currentRole;
  }

  /**
   * 检查是否是房主
   */
  isRoomOwner(): boolean {
    return this.isOwner;
  }

  /**
   * 检查权限
   */
  checkPermission(action: PermissionAction, resourceOwnerId?: string): PermissionCheckResult {
    const userId = this.getCurrentUserId();

    // 观众权限
    if (this.currentRole === 'spectator') {
      const spectatorAllowed = [
        PermissionAction.JOIN_ROOM,
        PermissionAction.LEAVE_ROOM,
        PermissionAction.SEND_CHAT,
        PermissionAction.VIEW_ROOM_INFO
      ];

      if (!spectatorAllowed.includes(action)) {
        return {
          allowed: false,
          reason: '观众模式无法执行此操作'
        };
      }
    }

    // 画家权限
    if (this.currentRole === 'painter') {
      const painterDisallowed = [
        PermissionAction.STROKE_CLEAR,
        PermissionAction.KICK_USER,
        PermissionAction.CHANGE_ROLE,
        PermissionAction.RESET_ROOM
      ];

      if (painterDisallowed.includes(action)) {
        return {
          allowed: false,
          reason: '画家无法执行此操作'
        };
      }

      // 检查资源所有权
      if (resourceOwnerId && userId !== resourceOwnerId) {
        const ownershipRequired = [
          PermissionAction.STROKE_TRANSFORM,
          PermissionAction.STROKE_DELETE,
          PermissionAction.RENAME_USER
        ];

        if (ownershipRequired.includes(action)) {
          return {
            allowed: false,
            reason: '只能操作自己的资源'
          };
        }
      }
    }

    // 房主（admin）拥有所有权限
    if (this.currentRole === 'admin') {
      return {
        allowed: true
      };
    }

    return {
      allowed: true
    };
  }

  /**
   * 获取当前用户ID（从localStorage获取）
   */
  private getCurrentUserId(): string {
    const userId = localStorage.getItem('userId');
    return userId || '';
  }

  /**
   * 检查是否可以绘制
   */
  canDraw(): boolean {
    return this.checkPermission(PermissionAction.STROKE_START).allowed;
  }

  /**
   * 检查是否可以删除线条
   */
  canDeleteStroke(strokeOwnerId?: string): boolean {
    return this.checkPermission(PermissionAction.STROKE_DELETE, strokeOwnerId).allowed;
  }

  /**
   * 检查是否可以变换线条
   */
  canTransformStroke(strokeOwnerId?: string): boolean {
    return this.checkPermission(PermissionAction.STROKE_TRANSFORM, strokeOwnerId).allowed;
  }

  /**
   * 检查是否可以清空画布
   */
  canClearCanvas(): boolean {
    return this.checkPermission(PermissionAction.STROKE_CLEAR).allowed;
  }

  /**
   * 检查是否可以发送聊天
   */
  canSendChat(): boolean {
    return this.checkPermission(PermissionAction.SEND_CHAT).allowed;
  }

  /**
   * 检查是否可以触发音符
   */
  canTriggerNote(): boolean {
    return this.checkPermission(PermissionAction.TRIGGER_NOTE).allowed;
  }

  /**
   * 检查是否可以踢人
   */
  canKickUser(): boolean {
    return this.checkPermission(PermissionAction.KICK_USER).allowed;
  }

  /**
   * 检查是否可以更改角色
   */
  canChangeRole(): boolean {
    return this.checkPermission(PermissionAction.CHANGE_ROLE).allowed;
  }

  /**
   * 检查是否可以重置房间
   */
  canResetRoom(): boolean {
    return this.checkPermission(PermissionAction.RESET_ROOM).allowed;
  }

  /**
   * 获取角色显示名称
   */
  getRoleDisplayName(role?: UserRole): string {
    const roleToCheck = role || this.currentRole;
    const roleNames: Record<UserRole, string> = {
      painter: '画家',
      spectator: '观众',
      admin: '房主'
    };
    return roleNames[roleToCheck];
  }

  /**
   * 获取角色图标
   */
  getRoleIcon(role?: UserRole): string {
    const roleToCheck = role || this.currentRole;
    const roleIcons: Record<UserRole, string> = {
      painter: '🎨',
      spectator: '👀',
      admin: '👑'
    };
    return roleIcons[roleToCheck];
  }

  /**
   * 申请成为画家
   */
  async requestPainterRole(): Promise<{ success: boolean; message?: string }> {
    // 这里需要通过WebSocket发送请求
    // 实际实现需要与后端通信
    return {
      success: false,
      message: '需要实现与后端的通信逻辑'
    };
  }

  /**
   * 降级为观众
   */
  async downgradeToSpectator(): Promise<{ success: boolean; message?: string }> {
    // 这里需要通过WebSocket发送请求
    // 实际实现需要与后端通信
    return {
      success: false,
      message: '需要实现与后端的通信逻辑'
    };
  }
}

/**
 * 创建前端权限管理器实例
 */
export function createClientPermissionManager(): ClientPermissionManager {
  return ClientPermissionManager.getInstance();
}

/**
 * React Hook: 使用权限管理器
 */
export function usePermissions() {
  const permissionManager = ClientPermissionManager.getInstance();

  return {
    canDraw: () => permissionManager.canDraw(),
    canDeleteStroke: (strokeOwnerId?: string) => permissionManager.canDeleteStroke(strokeOwnerId),
    canTransformStroke: (strokeOwnerId?: string) => permissionManager.canTransformStroke(strokeOwnerId),
    canClearCanvas: () => permissionManager.canClearCanvas(),
    canSendChat: () => permissionManager.canSendChat(),
    canTriggerNote: () => permissionManager.canTriggerNote(),
    canKickUser: () => permissionManager.canKickUser(),
    canChangeRole: () => permissionManager.canChangeRole(),
    canResetRoom: () => permissionManager.canResetRoom(),
    getCurrentRole: () => permissionManager.getCurrentRole(),
    getRoleDisplayName: (role?: UserRole) => permissionManager.getRoleDisplayName(role),
    getRoleIcon: (role?: UserRole) => permissionManager.getRoleIcon(role),
    isRoomOwner: () => permissionManager.isRoomOwner(),
    requestPainterRole: () => permissionManager.requestPainterRole(),
    downgradeToSpectator: () => permissionManager.downgradeToSpectator()
  };
}

/**
 * 权限控制组件属性
 */
export interface PermissionControlProps {
  /** 需要的权限操作 */
  permission: PermissionAction;
  /** 资源所有者ID（可选） */
  resourceOwnerId?: string;
  /** 无权限时的替代内容 */
  fallback?: React.ReactNode;
  /** 子元素 */
  children: React.ReactNode;
}

/**
 * 权限控制组件
 */
export function PermissionControl({ permission, resourceOwnerId, fallback, children }: PermissionControlProps) {
  const permissionManager = ClientPermissionManager.getInstance();
  const result = permissionManager.checkPermission(permission, resourceOwnerId);

  if (!result.allowed) {
    return fallback as React.ReactElement;
  }

  return children as React.ReactElement;
}

/**
 * 条件渲染Hook
 */
export function usePermissionControl(permission: PermissionAction, resourceOwnerId?: string): boolean {
  const permissionManager = ClientPermissionManager.getInstance();
  const result = permissionManager.checkPermission(permission, resourceOwnerId);
  return result.allowed;
}