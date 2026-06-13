/**
 * Redis 客户端封装
 * 
 * 提供房间持久化、定时快照、导入导出功能
 */
import { createClient, type RedisClientType } from 'redis';
import type {
  StrokePayload,
  UserProfile,
  VersionInfo,
} from '../../shared/protocol.js';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
const REDIS_PREFIX = 'magic_doodle:';

export class RedisClient {
  private client: RedisClientType;
  private isConnected: boolean = false;

  constructor() {
    this.client = createClient({
      url: REDIS_URL,
    }) as any;

    this.client.on('error', (err) => {
      console.error('[redis] 连接错误:', err);
      this.isConnected = false;
    });

    this.client.on('connect', () => {
      console.log('[redis] 连接成功');
      this.isConnected = true;
    });

    this.client.on('ready', () => {
      console.log('[redis] 客户端就绪');
    });
  }

  /**
   * 连接 Redis（优雅降级）
   */
  async connect(): Promise<boolean> {
    if (this.isConnected) return true;
    try {
      await this.client.connect();
      return true;
    } catch (err) {
      console.warn('[redis] 连接失败，将跳过持久化功能:', err);
      return false;
    }
  }

  /**
   * 断开连接
   */
  async disconnect(): Promise<void> {
    if (!this.isConnected) return;
    await this.client.disconnect();
    this.isConnected = false;
  }

  /**
   * 构建 Redis key
   */
  private key(name: string, ...parts: string[]): string {
    return `${REDIS_PREFIX}${name}:${parts.join(':')}`;
  }

  // ==================== 房间元数据操作 ====================

  /**
   * 保存房间元数据
   */
  async saveRoomMeta(roomCode: string, meta: RoomMeta): Promise<void> {
    const key = this.key('room', roomCode, 'meta');
    await this.client.hSet(key, {
      code: meta.code,
      isPrivate: String(meta.isPrivate),
      password: meta.password,
      ownerId: meta.ownerId,
      createdAt: String(meta.createdAt),
      lastActivityAt: String(meta.lastActivityAt),
    });
  }

  /**
   * 获取房间元数据
   */
  async getRoomMeta(roomCode: string): Promise<RoomMeta | null> {
    const key = this.key('room', roomCode, 'meta');
    const data = await this.client.hGetAll(key);
    if (Object.keys(data).length === 0) return null;

    return {
      code: data.code,
      isPrivate: data.isPrivate === 'true',
      password: data.password,
      ownerId: data.ownerId,
      createdAt: Number(data.createdAt),
      lastActivityAt: Number(data.lastActivityAt),
    };
  }

  /**
   * 删除房间元数据
   */
  async deleteRoomMeta(roomCode: string): Promise<void> {
    const key = this.key('room', roomCode, 'meta');
    await this.client.del(key);
  }

  // ==================== 房间线条数据操作 ====================

  /**
   * 保存房间线条数据
   */
  async saveRoomStrokes(roomCode: string, strokes: StrokePayload[]): Promise<void> {
    const key = this.key('room', roomCode, 'strokes');
    await this.client.set(key, JSON.stringify(strokes));
  }

  /**
   * 获取房间线条数据
   */
  async getRoomStrokes(roomCode: string): Promise<StrokePayload[] | null> {
    const key = this.key('room', roomCode, 'strokes');
    const data = await this.client.get(key);
    if (!data) return null;
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  /**
   * 删除房间线条数据
   */
  async deleteRoomStrokes(roomCode: string): Promise<void> {
    const key = this.key('room', roomCode, 'strokes');
    await this.client.del(key);
  }

  // ==================== 房间完整状态操作 ====================

  /**
   * 保存完整房间状态
   */
  async saveRoomState(roomCode: string, state: RoomState): Promise<void> {
    // 保存元数据
    await this.saveRoomMeta(roomCode, {
      code: roomCode,
      isPrivate: state.isPrivate,
      password: state.password,
      ownerId: state.ownerId,
      createdAt: state.createdAt,
      lastActivityAt: state.lastActivityAt,
    });

    // 保存线条数据
    await this.saveRoomStrokes(roomCode, state.strokes);

    // 更新房间列表
    await this.addToRoomList(roomCode);
  }

  /**
   * 获取完整房间状态
   */
  async getRoomState(roomCode: string): Promise<RoomState | null> {
    const [meta, strokes] = await Promise.all([
      this.getRoomMeta(roomCode),
      this.getRoomStrokes(roomCode),
    ]);

    if (!meta) return null;

    return {
      code: meta.code,
      strokes: strokes ?? [],
      users: [], // 用户列表不持久化
      lastActivityAt: meta.lastActivityAt,
      createdAt: meta.createdAt,
      zCounter: 0, // 需要重新计算
      isPrivate: meta.isPrivate,
      password: meta.password,
      ownerId: meta.ownerId,
      chatHistory: [], // 聊天历史不持久化
      operationCache: [], // 操作缓存不持久化
    };
  }

  /**
   * 删除房间完整状态
   */
  async deleteRoomState(roomCode: string): Promise<void> {
    await Promise.all([this.deleteRoomMeta(roomCode), this.deleteRoomStrokes(roomCode)]);
    await this.removeFromRoomList(roomCode);
  }

  // ==================== 房间列表操作 ====================

  /**
   * 添加房间到房间列表
   */
  async addToRoomList(roomCode: string): Promise<void> {
    const key = this.key('rooms');
    await this.client.sAdd(key, roomCode);
  }

  /**
   * 从房间列表移除
   */
  async removeFromRoomList(roomCode: string): Promise<void> {
    const key = this.key('rooms');
    await this.client.sRem(key, roomCode);
  }

  /**
   * 获取所有持久化的房间列表
   */
  async getRoomList(): Promise<string[]> {
    const key = this.key('rooms');
    return await this.client.sMembers(key);
  }

  // ==================== 定时快照相关 ====================

  /**
   * 设置房间过期时间（1小时）
   */
  async setRoomExpiry(roomCode: string, seconds: number = 3600): Promise<void> {
    const keys = [this.key('room', roomCode, 'meta'), this.key('room', roomCode, 'strokes')];

    for (const key of keys) {
      await this.client.expire(key, seconds);
    }
  }

  /**
   * 刷新房间过期时间
   */
  async refreshRoomExpiry(roomCode: string, seconds: number = 3600): Promise<void> {
    await this.setRoomExpiry(roomCode, seconds);
  }

  // ==================== 导出导入 ====================

  /**
   * 导出房间数据为 JSON
   */
  async exportRoom(roomCode: string): Promise<ExportedRoom | null> {
    const state = await this.getRoomState(roomCode);
    if (!state) return null;

    return {
      version: '1.0',
      exportedAt: Date.now(),
      roomCode,
      meta: {
        isPrivate: state.isPrivate,
        ownerId: state.ownerId,
        createdAt: state.createdAt,
      },
      strokes: state.strokes,
    };
  }

  /**
   * 导入房间数据
   */
  async importRoom(data: ExportedRoom, newRoomCode?: string): Promise<string> {
    const roomCode = newRoomCode ?? data.roomCode;

    // 创建房间状态
    const state: RoomState = {
      code: roomCode,
      strokes: data.strokes,
      users: [],
      lastActivityAt: Date.now(),
      createdAt: data.meta.createdAt,
      zCounter: data.strokes.length,
      isPrivate: data.meta.isPrivate,
      password: '', // 导入时清除密码
      ownerId: data.meta.ownerId,
      chatHistory: [],
      operationCache: [],
    };

    await this.saveRoomState(roomCode, state);
    return roomCode;
  }

  /**
   * 检查 Redis 是否可用
   */
  isAvailable(): boolean {
    return this.isConnected;
  }
}

// 类型定义
export interface RoomMeta {
  code: string;
  isPrivate: boolean;
  password: string;
  ownerId: string;
  createdAt: number;
  lastActivityAt: number;
}

export interface RoomState {
  code: string;
  strokes: StrokePayload[];
  users: unknown[];
  lastActivityAt: number;
  createdAt: number;
  zCounter: number;
  isPrivate: boolean;
  password: string;
  ownerId: string;
  chatHistory: unknown[];
  operationCache: unknown[];
}

export interface ExportedRoom {
  version: string;
  exportedAt: number;
  roomCode: string;
  meta: {
    isPrivate: boolean;
    ownerId: string;
    createdAt: number;
  };
  strokes: StrokePayload[];
}

/**
 * 创建 Redis 客户端实例（单例）
 */
let redisClientInstance: RedisClient | null = null;

export function getRedisClient(): RedisClient {
  if (!redisClientInstance) {
    redisClientInstance = new RedisClient();
  }
  return redisClientInstance;
}
