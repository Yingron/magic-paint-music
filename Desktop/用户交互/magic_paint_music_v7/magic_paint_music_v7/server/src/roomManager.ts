/**
 * 房间与线条内存管理
 *
 * 增强功能：
 * - 用户角色（painter/spectator）
 * - 私密房间密码
 * - 聊天消息历史
 * - 操作缓存（用于断线重连）
 */
import type { Socket } from 'socket.io';
import type {
  StrokePayload,
  TransformPayload,
  UserProfile,
  RoomListItem,
  ChatMessage,
  UserRole,
  VersionInfo,
  ConflictResponse,
  SuccessResponse,
  OperationResponse,
} from '../../shared/protocol.js';
import { createIncrementalSyncManager } from './incrementalSyncManager.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const USER_COLORS = [
  '#f472b6',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#60a5fa',
  '#fb923c',
  '#4ade80',
  '#e879f9',
  '#38bdf8',
  '#f87171',
];

export const MAX_USERS_PER_ROOM = 10;
export const IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 1 hour
const MAX_CHAT_HISTORY = 50; // 最多保存50条聊天记录
const OPERATION_CACHE_SIZE = 200; // 操作缓存大小

interface RoomUser {
  socketId: string;
  profile: UserProfile;
}

interface OperationCache {
  type: 'stroke_add' | 'stroke_delete' | 'stroke_transform' | 'stroke_clear';
  data: unknown;
  timestamp: number;
}

interface Room {
  code: string;
  strokes: StrokePayload[];
  users: Map<string, RoomUser>;
  lastActivityAt: number;
  createdAt: number;
  zCounter: number;
  // 协作增强功能
  isPrivate: boolean;
  password: string;
  ownerId: string;
  // 聊天历史
  chatHistory: ChatMessage[];
  // 操作缓存（用于断线重连）
  operationCache: OperationCache[];
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  private incrementalSyncManager = createIncrementalSyncManager();

  constructor() {
    setInterval(() => this.cleanupIdleRooms(), 60_000);
    setInterval(() => this.cleanupExpiredActions(), 300_000); // 每5分钟清理过期操作
  }

  generateRoomCode(): string {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (this.rooms.has(code)) return this.generateRoomCode();
    return code;
  }

  /**
   * 创建用户配置文件
   *
   * @param socket - Socket.IO socket 实例
   * @param name - 用户名称（可选）
   * @param role - 用户角色（默认为 painter）
   * @returns 用户配置文件
   */
  private createUserProfile(
    socket: Socket,
    name?: string,
    role: UserRole = 'painter'
  ): UserProfile {
    const idx = Math.floor(Math.random() * USER_COLORS.length);
    return {
      id: socket.id,
      name: name?.trim() || `玩家${socket.id.slice(0, 4)}`,
      color: USER_COLORS[idx],
      role,
    };
  }

  /**
   * 创建新房间
   *
   * @param socket - Socket.IO socket 实例
   * @param userName - 用户名称（可选）
   * @param options - 房间选项（私密、密码、角色）
   * @returns 创建结果（成功返回房间码和用户信息，失败返回错误信息）
   */
  createRoom(
    socket: Socket,
    userName?: string,
    options: { isPrivate?: boolean; password?: string; role?: UserRole } = {}
  ): { ok: true; roomCode: string; user: UserProfile } | { ok: false; error: string } {
    const code = this.generateRoomCode();
    const role = options.role ?? 'painter';
    const user = this.createUserProfile(socket, userName, role);

    const room: Room = {
      code,
      strokes: [],
      users: new Map(),
      lastActivityAt: Date.now(),
      createdAt: Date.now(),
      zCounter: 0,
      isPrivate: options.isPrivate ?? false,
      password: options.password ?? '',
      ownerId: user.id,
      chatHistory: [],
      operationCache: [],
    };

    this.rooms.set(code, room);
    this.incrementalSyncManager.initRoom(code);
    this.joinSocketToRoom(socket, code, user);
    console.log(`[room] 创建房间 ${code}，socket=${socket.id}，私密=${room.isPrivate}`);
    return { ok: true, roomCode: code, user };
  }

  joinRoom(
    socket: Socket,
    roomCode: string,
    userName?: string,
    options: { password?: string; role?: UserRole } = {}
  ):
    | {
        ok: true;
        roomCode: string;
        user: UserProfile;
        strokes: StrokePayload[];
        users: UserProfile[];
      }
    | { ok: false; error: string } {
    const normalized = roomCode.trim().toUpperCase();
    const room = this.rooms.get(normalized);
    if (!room) {
      console.log(`[room] 加入失败：房间 ${normalized} 不存在`);
      return { ok: false, error: '房间不存在，请检查房间号' };
    }

    // 验证密码
    if (room.isPrivate) {
      if (!options.password) {
        return { ok: false, error: '请输入房间密码' };
      }
      if (options.password !== room.password) {
        return { ok: false, error: '密码错误，请重新输入' };
      }
    }

    if (room.users.size >= MAX_USERS_PER_ROOM && !room.users.has(socket.id)) {
      return { ok: false, error: `房间已满（最多 ${MAX_USERS_PER_ROOM} 人）` };
    }

    const role = options.role ?? 'painter';
    const user = this.createUserProfile(socket, userName, role);
    this.joinSocketToRoom(socket, normalized, user);
    room.lastActivityAt = Date.now();
    console.log(
      `[room] ${socket.id} 加入房间 ${normalized}，当前 ${room.users.size} 人，角色=${role}`
    );
    return {
      ok: true,
      roomCode: normalized,
      user,
      strokes: [...room.strokes],
      users: this.getUsers(normalized),
    };
  }

  private joinSocketToRoom(socket: Socket, roomCode: string, user: UserProfile): void {
    const prev = socket.data.roomCode as string | undefined;
    if (prev && prev !== roomCode) this.leaveRoom(socket, false);

    const room = this.rooms.get(roomCode)!;
    room.users.set(socket.id, { socketId: socket.id, profile: user });
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.userId = user.id;
    socket.data.userProfile = user;
    socket.data.role = user.role;
  }

  renameUser(
    socket: Socket,
    newName: string
  ): { ok: true; user: UserProfile } | { ok: false; error: string } {
    const roomCode = socket.data.roomCode as string | undefined;
    if (!roomCode) {
      return { ok: false, error: '未在房间中' };
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: '房间不存在' };
    }

    const user = room.users.get(socket.id);
    if (!user) {
      return { ok: false, error: '用户不在房间中' };
    }

    const trimmed = newName.trim();
    if (!trimmed) {
      return { ok: false, error: '昵称不能为空' };
    }

    user.profile.name = trimmed;
    if (socket.data.userProfile) {
      socket.data.userProfile.name = trimmed;
    }
    room.lastActivityAt = Date.now();

    return { ok: true, user: user.profile };
  }

  /**
   * 切换用户角色
   *
   * @param socket - Socket.IO socket 实例
   * @param newRole - 新角色（painter 或 spectator）
   * @returns 操作结果
   */
  switchRole(socket: Socket, newRole: UserRole): { ok: true } | { ok: false; error: string } {
    const roomCode = socket.data.roomCode as string | undefined;
    if (!roomCode) {
      return { ok: false, error: '未在房间中' };
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: '房间不存在' };
    }

    const user = room.users.get(socket.id);
    if (!user) {
      return { ok: false, error: '用户不在房间中' };
    }

    // 更新用户角色
    user.profile.role = newRole;
    socket.data.role = newRole;
    room.lastActivityAt = Date.now();

    console.log(`[room] 用户 ${socket.id} 切换为 ${newRole}`);
    return { ok: true };
  }

  /**
   * 用户离开房间
   *
   * @param socket - Socket.IO socket 实例
   * @param removeEmpty - 是否在房间为空时删除房间（默认为 true）
   * @returns 房间代码，如果用户不在房间中则返回 null
   */
  leaveRoom(socket: Socket, removeEmpty = true): string | null {
    const code = socket.data.roomCode as string | undefined;
    if (!code) return null;

    const room = this.rooms.get(code);
    const profile = socket.data.userProfile as UserProfile | undefined;
    if (room) {
      room.users.delete(socket.id);
      if (removeEmpty && room.users.size === 0) {
        this.rooms.delete(code);
        console.log(`[room] 房间 ${code} 已清空并移除`);
      } else {
        room.lastActivityAt = Date.now();
      }
    }
    socket.leave(code);
    delete socket.data.roomCode;
    delete socket.data.userId;
    delete socket.data.userProfile;
    delete socket.data.role;
    return profile ? code : code;
  }

  getUserProfile(socket: Socket): UserProfile | undefined {
    return socket.data.userProfile as UserProfile | undefined;
  }

  getUserRole(socket: Socket): UserRole | undefined {
    return socket.data.role as UserRole | undefined;
  }

  getUserCount(roomCode: string): number {
    return this.rooms.get(roomCode)?.users.size ?? 0;
  }

  getUsers(roomCode: string): UserProfile[] {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    return [...room.users.values()].map((u) => u.profile);
  }

  touchRoom(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (room) room.lastActivityAt = Date.now();
  }

  addStroke(roomCode: string, stroke: StrokePayload): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    room.zCounter++;
    stroke.zIndex = stroke.zIndex || room.zCounter;

    // 设置初始版本信息
    if (!stroke.version) {
      stroke.version = {
        version: 1,
        lastModifiedBy: stroke.userId,
        lastModifiedAt: Date.now(),
      };
    }

    const idx = room.strokes.findIndex((s) => s.id === stroke.id);
    if (idx >= 0) room.strokes[idx] = stroke;
    else room.strokes.push(stroke);
    room.lastActivityAt = Date.now();

    // 添加到操作缓存
    this.addToOperationCache(roomCode, 'stroke_add', stroke);

    // 记录增量操作
    this.incrementalSyncManager.recordAddStroke(roomCode, stroke, stroke.userId);
  }

  applyTransform(roomCode: string, payload: TransformPayload, userId: string): OperationResponse {
    const room = this.rooms.get(roomCode);
    if (!room) {
      return {
        ok: false,
        type: 'transform',
        message: '房间不存在',
        clientVersion: payload.version ?? 0,
        serverVersion: 0,
      };
    }

    const target = room.strokes.find((s) => s.id === payload.strokeId);
    if (!target) {
      return {
        ok: false,
        type: 'transform',
        message: '线条不存在',
        clientVersion: payload.version ?? 0,
        serverVersion: 0,
      };
    }

    // 冲突检测：检查版本号
    const currentVersion = target.version?.version ?? 0;
    const clientVersion = payload.version ?? 0;

    if (clientVersion < currentVersion) {
      // 版本冲突：客户端的版本落后于服务器
      return {
        ok: false,
        type: 'transform',
        message: '线条已被其他用户修改，请刷新后重试',
        currentState: target,
        clientVersion,
        serverVersion: currentVersion,
      };
    }

    // 更新线条状态
    target.worldX = payload.worldX;
    target.worldY = payload.worldY;
    target.rotation = payload.rotation;
    target.stretchFactor = payload.stretchFactor;
    target.shape = payload.shape;

    // 更新版本信息
    const newVersion: VersionInfo = {
      version: currentVersion + 1,
      lastModifiedBy: userId,
      lastModifiedAt: Date.now(),
    };
    target.version = newVersion;

    room.lastActivityAt = Date.now();

    // 添加到操作缓存
    this.addToOperationCache(roomCode, 'stroke_transform', payload);

    // 记录增量操作
    this.incrementalSyncManager.recordTransformStroke(roomCode, payload, userId);

    return { ok: true, version: newVersion.version };
  }

  /**
   * 删除线条
   */
  deleteStroke(roomCode: string, strokeId: string, userId: string): StrokePayload | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    const idx = room.strokes.findIndex((s) => s.id === strokeId);
    if (idx < 0) return null;
    const deleted = room.strokes[idx];
    room.strokes.splice(idx, 1);
    room.lastActivityAt = Date.now();

    // 添加到操作缓存
    this.addToOperationCache(roomCode, 'stroke_delete', { strokeId, deletedStroke: deleted });

    // 记录增量操作
    this.incrementalSyncManager.recordDeleteStroke(roomCode, strokeId, userId);

    return deleted;
  }

  /**
   * 添加聊天消息
   */
  addChatMessage(roomCode: string, message: ChatMessage): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    room.chatHistory.push(message);

    // 限制历史记录数量
    if (room.chatHistory.length > MAX_CHAT_HISTORY) {
      room.chatHistory = room.chatHistory.slice(-MAX_CHAT_HISTORY);
    }

    room.lastActivityAt = Date.now();
  }

  /**
   * 获取聊天历史
   */
  getChatHistory(roomCode: string): ChatMessage[] {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    return [...room.chatHistory];
  }

  /**
   * 添加操作到缓存
   */
  private addToOperationCache(roomCode: string, type: OperationCache['type'], data: unknown): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    room.operationCache.push({
      type,
      data,
      timestamp: Date.now(),
    });

    // 限制缓存大小
    if (room.operationCache.length > OPERATION_CACHE_SIZE) {
      room.operationCache = room.operationCache.slice(-OPERATION_CACHE_SIZE);
    }
  }

  /**
   * 获取操作缓存（用于断线重连恢复）
   */
  getOperationCache(roomCode: string): OperationCache[] {
    const room = this.rooms.get(roomCode);
    if (!room) return [];
    return [...room.operationCache];
  }

  getStrokes(roomCode: string): StrokePayload[] {
    return [...(this.rooms.get(roomCode)?.strokes ?? [])];
  }

  clearStrokes(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (room) {
      room.strokes = [];
      room.lastActivityAt = Date.now();

      // 添加到操作缓存
      this.addToOperationCache(roomCode, 'stroke_clear', {});
    }
  }

  getRoomState(
    roomCode: string
  ): {
    roomId: string;
    users: UserProfile[];
    strokes: StrokePayload[];
    createdAt: number;
    isPrivate: boolean;
    password: string;
    ownerId: string;
  } | null {
    const room = this.rooms.get(roomCode);
    if (!room) return null;
    return {
      roomId: roomCode,
      users: this.getUsers(roomCode),
      strokes: [...room.strokes],
      createdAt: room.createdAt,
      isPrivate: room.isPrivate,
      password: room.password,
      ownerId: room.ownerId,
    };
  }

  /**
   * 获取所有公开房间列表
   */
  getRoomList(): RoomListItem[] {
    const list: RoomListItem[] = [];
    for (const [code, room] of this.rooms.entries()) {
      // 只返回有用户的活跃公开房间（私密房间不在列表中显示）
      if (room.users.size > 0 && !room.isPrivate) {
        list.push({
          roomId: code,
          userCount: room.users.size,
          maxUsers: MAX_USERS_PER_ROOM,
          createdAt: room.createdAt,
          strokeCount: room.strokes.length,
        });
      }
    }
    // 按用户数排序，热门房间优先
    list.sort((a, b) => b.userCount - a.userCount);
    return list;
  }

  private cleanupIdleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (room.users.size === 0 && now - room.lastActivityAt > IDLE_TIMEOUT_MS) {
        this.rooms.delete(code);
        this.incrementalSyncManager.cleanupRoom(code);
        console.log(`[room] 空闲超时，移除房间 ${code}`);
      }
    }
  }

  /**
   * 清理过期操作
   */
  private cleanupExpiredActions(): void {
    for (const code of this.rooms.keys()) {
      this.incrementalSyncManager.cleanupExpiredActions(code);
    }
  }

  /**
   * 获取增量同步管理器
   */
  getIncrementalSyncManager() {
    return this.incrementalSyncManager;
  }
}

export type { StrokePayload, TransformPayload, UserProfile, RoomListItem, ChatMessage };
