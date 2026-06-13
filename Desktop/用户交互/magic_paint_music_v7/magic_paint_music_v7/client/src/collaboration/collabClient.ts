/**
 * Socket.IO 协作客户端
 *
 * 增强功能：
 * - 断线重连（指数退避）
 * - 观众模式支持
 * - 房间密码支持
 * - 聊天功能
 */
import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client';
import { SocketEvents } from '../../../shared/events';
import type {
  RoomCreateResult,
  RoomState,
  StrokeEndPayload,
  StrokeMovePayload,
  StrokeStartPayload,
  TransformPayload,
  UserProfile,
  DeleteStrokePayload,
  CursorPayload,
  RoomListItem,
  ChatMessage,
  UserRole,
  ConflictResponse,
  ConflictStrategy,
} from '../../../shared/protocol';
import type { StrokePayload } from '../canvas/strokeCore';
import { encodePoints, decodePoints } from './deltaEncoder';
import { messageMerger } from './messageMerger';

export interface CollabHandlers {
  onRoomState?: (state: RoomState) => void;
  onRoomError?: (message: string) => void;
  onStrokeStart?: (payload: StrokeStartPayload) => void;
  onStrokeMove?: (payload: StrokeMovePayload) => void;
  onStrokeEnd?: (payload: StrokeEndPayload) => void;
  onTransform?: (payload: TransformPayload) => void;
  onUserJoined?: (user: UserProfile) => void;
  onUserLeft?: (user: UserProfile) => void;
  onUserCount?: (count: number) => void;
  onStrokeClear?: () => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  /** 删除线条回调 */
  onStrokeDelete?: (payload: DeleteStrokePayload) => void;
  /** 光标位置回调 */
  onCursorMove?: (payload: CursorPayload & { user?: UserProfile }) => void;
  /** 用户改名回调 */
  onUserRenamed?: (user: UserProfile) => void;
  /** 聊天消息回调 */
  onChatMessage?: (message: ChatMessage) => void;
  /** 聊天历史回调 */
  onChatHistory?: (messages: ChatMessage[]) => void;
  /** 角色变化回调 */
  onRoleChange?: (userId: string, newRole: UserRole) => void;
  /** 重新连接成功回调 */
  onReconnect?: (roomId: string) => void;
  /** 断开连接回调（用于显示重连提示） */
  onReconnecting?: (attempt: number, maxAttempts: number) => void;
  /** 冲突检测回调 */
  onConflictDetected?: (conflict: ConflictResponse) => void;
}

export interface CreateRoomOptions {
  isPrivate?: boolean;
  password?: string;
  role?: UserRole;
  userName?: string;
}

export interface JoinRoomOptions {
  password?: string;
  role?: UserRole;
  userName?: string;
}

export class CollabClient {
  private socket: Socket | null = null;
  private handlers: CollabHandlers = {};
  private localUser: UserProfile | null = null;

  // 断线重连状态
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // 基础延迟（毫秒）
  private currentRoomId: string | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private isReconnecting = false;

  // 心跳
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastHeartbeat = 0;

  connect(url: string, handlers: CollabHandlers = {}): void {
    this.handlers = handlers;
    this.cleanup();

    this.socket = io(url, {
      transports: ['websocket', 'polling'],
      reconnection: false, // 我们自己控制重连
    });

    const s = this.socket;

    // 连接事件
    s.on('connect', () => this.handleConnect());
    s.on('disconnect', (reason) => this.handleDisconnect(reason));
    s.on('connect_error', (error) => this.handleConnectError(error));

    // 房间事件
    s.on(SocketEvents.ROOM_STATE, (state: RoomState) => this.handlers.onRoomState?.(state));
    s.on(SocketEvents.ROOM_ERROR, (data: { message: string }) =>
      this.handlers.onRoomError?.(data.message)
    );

    // 笔触事件
    s.on(SocketEvents.STROKE_START, (p: StrokeStartPayload) => this.handlers.onStrokeStart?.(p));
    s.on(SocketEvents.STROKE_MOVE, (p: StrokeMovePayload) => this.handlers.onStrokeMove?.(p));
    s.on(SocketEvents.STROKE_END, (p: StrokeEndPayload) => this.handlers.onStrokeEnd?.(p));
    s.on(SocketEvents.STROKE_TRANSFORM, (p: TransformPayload) => this.handlers.onTransform?.(p));
    s.on(SocketEvents.STROKE_DELETE, (p: DeleteStrokePayload) => this.handlers.onStrokeDelete?.(p));
    s.on(SocketEvents.STROKE_CLEAR, () => this.handlers.onStrokeClear?.());

    // 用户事件
    s.on(SocketEvents.USER_JOINED, (u: UserProfile) => this.handlers.onUserJoined?.(u));
    s.on(SocketEvents.USER_LEFT, (u: UserProfile) => this.handlers.onUserLeft?.(u));
    s.on('userCount', (data: { count: number }) => this.handlers.onUserCount?.(data.count));

    // 光标事件
    s.on(SocketEvents.USER_CURSOR, (p: CursorPayload & { user?: UserProfile }) =>
      this.handlers.onCursorMove?.(p)
    );

    // 用户改名事件
    s.on(SocketEvents.USER_RENAMED, (user: UserProfile) => {
      this.handlers.onUserRenamed?.(user);
    });

    // 聊天事件
    s.on(SocketEvents.CHAT_MESSAGE, (msg: ChatMessage) => this.handlers.onChatMessage?.(msg));
    s.on(SocketEvents.CHAT_HISTORY, (msgs: ChatMessage[]) => this.handlers.onChatHistory?.(msgs));

    // 角色变化
    s.on(SocketEvents.ROOM_ROLE_CHANGE, (data: { userId: string; role: UserRole }) =>
      this.handlers.onRoleChange?.(data.userId, data.role)
    );

    // 冲突检测事件
    s.on(SocketEvents.CONFLICT_DETECTED, (conflict: ConflictResponse) =>
      this.handlers.onConflictDetected?.(conflict)
    );

    // 设置消息合并器
    this.setupMessageMerger();
  }

  private handleConnect(): void {
    console.log('[CollabClient] 连接成功');
    this.reconnectAttempts = 0;
    this.isReconnecting = false;

    // 如果是断线重连，尝试重新加入房间
    if (this.currentRoomId) {
      this.rejoinRoom();
    }

    this.startHeartbeat();
    this.handlers.onConnect?.();
  }

  private handleDisconnect(reason: string): void {
    console.log('[CollabClient] 连接断开:', reason);
    this.stopHeartbeat();
    this.handlers.onDisconnect?.();

    // 如果不是主动断开，尝试重连
    if (reason !== 'io client disconnect' && !this.isReconnecting) {
      this.attemptReconnect();
    }
  }

  private handleConnectError(error: Error): void {
    console.error('[CollabClient] 连接错误:', error);
    if (!this.isReconnecting) {
      this.attemptReconnect();
    }
  }

  private attemptReconnect(): void {
    if (this.isReconnecting || this.reconnectAttempts >= this.maxReconnectAttempts) {
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.log('[CollabClient] 达到最大重连次数');
        this.handlers.onRoomError?.('连接已断开，请刷新页面重新加入');
      }
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    // 计算延迟（指数退避）
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      30000 // 最大30秒
    );

    console.log(
      `[CollabClient] 尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})，${delay}ms后...`
    );
    this.handlers.onReconnecting?.(this.reconnectAttempts, this.maxReconnectAttempts);

    this.reconnectTimeout = setTimeout(() => {
      if (this.socket) {
        this.socket.connect();
      }
    }, delay);
  }

  private async rejoinRoom(): Promise<void> {
    if (!this.socket?.connected || !this.currentRoomId) return;

    console.log('[CollabClient] 重新加入房间:', this.currentRoomId);

    try {
      const state = await this.joinRoom(this.currentRoomId);
      this.handlers.onReconnect?.(this.currentRoomId);
      console.log('[CollabClient] 重新加入成功');
    } catch (e) {
      console.error('[CollabClient] 重新加入失败:', e);
      this.currentRoomId = null;
      this.handlers.onRoomError?.('房间已不存在或密码错误');
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.socket?.connected) {
        this.lastHeartbeat = Date.now();
        this.socket.emit('ping');
      }
    }, 30000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private cleanup(): void {
    this.stopHeartbeat();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  disconnect(): void {
    this.currentRoomId = null;
    this.isReconnecting = false;
    this.cleanup();
    this.localUser = null;
  }

  get connected(): boolean {
    return this.socket?.connected ?? false;
  }

  /** 获取底层 Socket.IO 实例 */
  get underlyingSocket(): Socket | null {
    return this.socket;
  }

  get user(): UserProfile | null {
    return this.localUser;
  }

  get isPainter(): boolean {
    return this.localUser?.role === 'painter';
  }

  createRoom(options: CreateRoomOptions = {}): Promise<RoomCreateResult> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      this.socket.emit(
        SocketEvents.ROOM_CREATE,
        {
          isPrivate: options.isPrivate ?? false,
          password: options.password,
          role: options.role ?? 'painter',
          userName: options.userName,
        },
        (res: { ok: boolean; roomId?: string; user?: UserProfile; error?: string }) => {
          if (res?.ok && res.roomId && res.user) {
            this.localUser = res.user;
            this.currentRoomId = res.roomId;
            resolve({ roomId: res.roomId, user: res.user });
          } else {
            reject(new Error(res?.error ?? '创建房间失败'));
          }
        }
      );
    });
  }

  joinRoom(roomId: string, options: JoinRoomOptions = {}): Promise<RoomState> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      this.socket.emit(
        SocketEvents.ROOM_JOIN,
        {
          roomId,
          password: options.password,
          role: options.role ?? 'painter',
          userName: options.userName,
        },
        (res: { ok: boolean; state?: RoomState; user?: UserProfile; error?: string }) => {
          if (res?.ok && res.state) {
            if (res.user) this.localUser = res.user;
            this.currentRoomId = roomId;
            resolve(res.state);
          } else {
            reject(new Error(res?.error ?? '加入房间失败'));
          }
        }
      );
    });
  }

  /** 切换用户角色 */
  switchRole(newRole: UserRole): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      this.socket.emit(
        SocketEvents.ROOM_ROLE_CHANGE,
        { userId: this.localUser?.id, role: newRole },
        (res: { ok: boolean; error?: string }) => {
          if (res?.ok) {
            if (this.localUser) {
              this.localUser = { ...this.localUser, role: newRole };
            }
            resolve();
          } else {
            reject(new Error(res?.error ?? '切换角色失败'));
          }
        }
      );
    });
  }

  renameUser(name: string): Promise<UserProfile> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      this.socket.emit(
        SocketEvents.USER_RENAMED,
        { name },
        (res: { ok: boolean; user?: UserProfile; error?: string }) => {
          if (res?.ok && res.user) {
            this.localUser = res.user;
            resolve(res.user);
          } else {
            reject(new Error(res?.error ?? '改名失败'));
          }
        }
      );
    });
  }

  /** 获取房间列表 */
  getRoomList(): Promise<RoomListItem[]> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      this.socket.emit(
        SocketEvents.ROOM_LIST,
        {},
        (res: { ok: boolean; rooms?: RoomListItem[]; error?: string }) => {
          if (res?.ok && res.rooms) {
            resolve(res.rooms);
          } else {
            reject(new Error(res?.error ?? '获取房间列表失败'));
          }
        }
      );
    });
  }

  // ==================== 笔触操作 ====================

  emitStrokeStart(payload: StrokeStartPayload): void {
    if (!this.isPainter) return;
    this.socket?.emit(SocketEvents.STROKE_START, payload);
  }

  emitStrokeMove(payload: StrokeMovePayload): void {
    if (!this.isPainter) return;

    // 使用 Delta 编码压缩点数据
    const compressed = encodePoints(payload.points);

    // 通过消息合并器批量发送
    messageMerger.addMessage({
      strokeId: payload.strokeId,
      points: payload.points,
      timestamp: payload.timestamp,
    });
  }

  /**
   * 批量发送合并后的笔触移动消息
   */
  sendBatchedStrokeMoves(): void {
    messageMerger.flush();
  }

  /**
   * 设置消息合并回调
   */
  private setupMessageMerger(): void {
    messageMerger.setCallback((messages) => {
      for (const msg of messages) {
        const compressed = encodePoints(msg.points);
        const payload: StrokeMovePayload = {
          strokeId: msg.strokeId,
          userId: this.localUser?.id ?? '',
          points: msg.points, // 原始数据，供本地使用
          compressed: Array.from(new Uint8Array(compressed)), // 压缩数据
          timestamp: msg.timestamp,
        };
        this.socket?.emit(SocketEvents.STROKE_MOVE, payload);
      }
    });
  }

  emitStrokeEnd(payload: StrokeEndPayload): void {
    if (!this.isPainter) return;
    this.socket?.emit(SocketEvents.STROKE_END, payload);
  }

  emitTransform(
    payload: TransformPayload
  ): Promise<{ ok: boolean; version?: number; conflict?: ConflictResponse }> {
    return new Promise((resolve) => {
      if (!this.isPainter || !this.socket?.connected) {
        resolve({ ok: false });
        return;
      }
      this.socket.emit(
        SocketEvents.STROKE_TRANSFORM,
        payload,
        (res: {
          ok: boolean;
          version?: number;
          type?: string;
          message?: string;
          currentState?: StrokePayload;
          clientVersion?: number;
          serverVersion?: number;
        }) => {
          if (res?.ok) {
            resolve({ ok: true, version: res.version });
          } else {
            // 冲突响应
            resolve({
              ok: false,
              conflict: {
                ok: false,
                type: res.type as any,
                message: res.message ?? '未知错误',
                currentState: res.currentState,
                clientVersion: res.clientVersion ?? 0,
                serverVersion: res.serverVersion ?? 0,
              },
            });
          }
        }
      );
    });
  }

  emitClear(): void {
    if (!this.isPainter) return;
    this.socket?.emit(SocketEvents.STROKE_CLEAR, {});
  }

  /** 发送删除线条消息 */
  emitStrokeDelete(strokeId: string): Promise<StrokePayload | null> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error('未连接服务器'));
        return;
      }
      const payload: DeleteStrokePayload = {
        strokeId,
        userId: this.localUser?.id ?? '',
        timestamp: Date.now(),
      };
      this.socket.emit(
        SocketEvents.STROKE_DELETE,
        payload,
        (res: { ok: boolean; deletedStroke?: StrokePayload; error?: string }) => {
          if (res?.ok) {
            resolve(res.deletedStroke ?? null);
          } else {
            reject(new Error(res?.error ?? '删除线条失败'));
          }
        }
      );
    });
  }

  // ==================== 光标和聊天 ====================

  /** 发送光标位置 */
  emitCursorMove(x: number, y: number): void {
    if (!this.socket?.connected || !this.localUser) return;
    const payload: CursorPayload = {
      userId: this.localUser.id,
      x,
      y,
      timestamp: Date.now(),
    };
    this.socket?.emit(SocketEvents.USER_CURSOR, payload);
  }

  /** 发送聊天消息 */
  sendChatMessage(content: string): void {
    if (!this.socket?.connected || !this.localUser || !content.trim()) return;

    const message: ChatMessage = {
      id: `${Date.now()}-${this.localUser.id}`,
      userId: this.localUser.id,
      userName: this.localUser.name,
      userColor: this.localUser.color,
      content: content.slice(0, 140), // 限制140字符
      timestamp: Date.now(),
    };

    this.socket.emit(SocketEvents.CHAT_MESSAGE, message);
  }

  /** 获取聊天历史 */
  requestChatHistory(): void {
    if (!this.socket?.connected) return;
    this.socket.emit(SocketEvents.CHAT_HISTORY, {});
  }
}

export function createCollabClient(): CollabClient {
  return new CollabClient();
}

export type { StrokePayload };
