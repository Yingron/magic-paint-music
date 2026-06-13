/**
 * 增量同步管理器
 *
 * 管理房间版本号和操作历史，支持增量同步
 */

import type {
  IncrementalAction,
  IncrementalActionType,
  IncrementalSyncRequest,
  IncrementalSyncResponse,
  IncrementalSyncConfig,
  StrokePayload,
  TransformPayload,
  DeleteStrokePayload,
} from '@magic-paint-music/shared';
import { RingBuffer } from './ringBuffer.js';

/**
 * 房间增量同步数据
 */
interface RoomIncrementalData {
  /** 环形缓冲区 */
  buffer: RingBuffer<IncrementalAction>;
  /** 用户最后同步版本 */
  userLastSeenVersions: Map<string, number>;
}

/**
 * 增量同步管理器类
 */
export class IncrementalSyncManager {
  private rooms: Map<string, RoomIncrementalData> = new Map();
  private config: IncrementalSyncConfig;

  constructor(config: Partial<IncrementalSyncConfig> = {}) {
    this.config = {
      versionGapThreshold: 100,
      ringBufferSize: 500,
      actionExpiryTime: 3600000, // 1小时
      ...config,
    };
  }

  /**
   * 初始化房间
   *
   * @param roomCode - 房间代码
   */
  initRoom(roomCode: string): void {
    if (!this.rooms.has(roomCode)) {
      this.rooms.set(roomCode, {
        buffer: new RingBuffer<IncrementalAction>(this.config.ringBufferSize),
        userLastSeenVersions: new Map(),
      });
    }
  }

  /**
   * 清理房间
   *
   * @param roomCode - 房间代码
   */
  cleanupRoom(roomCode: string): void {
    this.rooms.delete(roomCode);
  }

  /**
   * 记录添加线条操作
   *
   * @param roomCode - 房间代码
   * @param stroke - 线条数据
   * @param userId - 用户ID
   */
  recordAddStroke(roomCode: string, stroke: StrokePayload, userId: string): void {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) return;

    const action: IncrementalAction = {
      type: 'add',
      strokeId: stroke.id,
      payload: stroke,
      version: roomData.buffer.getCurrentVersion() + 1,
      timestamp: Date.now(),
      userId,
    };

    roomData.buffer.push(action);
  }

  /**
   * 记录删除线条操作
   *
   * @param roomCode - 房间代码
   * @param strokeId - 线条ID
   * @param userId - 用户ID
   */
  recordDeleteStroke(roomCode: string, strokeId: string, userId: string): void {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) return;

    const action: IncrementalAction = {
      type: 'delete',
      strokeId,
      version: roomData.buffer.getCurrentVersion() + 1,
      timestamp: Date.now(),
      userId,
    };

    roomData.buffer.push(action);
  }

  /**
   * 记录变换线条操作
   *
   * @param roomCode - 房间代码
   * @param transform - 变换数据
   * @param userId - 用户ID
   */
  recordTransformStroke(roomCode: string, transform: TransformPayload, userId: string): void {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) return;

    const action: IncrementalAction = {
      type: 'transform',
      strokeId: transform.strokeId,
      payload: {
        worldX: transform.worldX,
        worldY: transform.worldY,
        rotation: transform.rotation,
        stretchFactor: transform.stretchFactor,
        shape: transform.shape,
      },
      version: roomData.buffer.getCurrentVersion() + 1,
      timestamp: Date.now(),
      userId,
    };

    roomData.buffer.push(action);
  }

  /**
   * 处理增量同步请求
   *
   * @param roomCode - 房间代码
   * @param userId - 用户ID
   * @param request - 同步请求
   * @param currentStrokes - 当前所有线条（用于全量同步）
   * @returns 同步响应
   */
  handleSyncRequest(
    roomCode: string,
    userId: string,
    request: IncrementalSyncRequest,
    currentStrokes: StrokePayload[]
  ): IncrementalSyncResponse {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) {
      return {
        actions: [],
        currentVersion: 0,
        needsFullSync: true,
      };
    }

    const currentVersion = roomData.buffer.getCurrentVersion();
    const versionGap = currentVersion - request.lastSeenVersion;

    // 更新用户最后同步版本
    roomData.userLastSeenVersions.set(userId, currentVersion);

    // 版本差距过大，回退到全量同步
    if (versionGap > this.config.versionGapThreshold) {
      return {
        actions: [],
        currentVersion,
        needsFullSync: true,
        fullSyncData: {
          strokes: currentStrokes,
          roomMeta: {
            width: 1920,
            height: 1080,
            backgroundColor: '#12121f',
          },
        },
      };
    }

    // 获取增量操作
    const items = roomData.buffer.getSince(request.lastSeenVersion);

    // 过滤过期的操作
    const now = Date.now();
    const validItems = items.filter(
      (item) => now - item.timestamp < this.config.actionExpiryTime
    );

    // 如果过滤后没有有效操作，回退到全量同步
    if (validItems.length === 0 && versionGap > 0) {
      return {
        actions: [],
        currentVersion,
        needsFullSync: true,
        fullSyncData: {
          strokes: currentStrokes,
          roomMeta: {
            width: 1920,
            height: 1080,
            backgroundColor: '#12121f',
          },
        },
      };
    }

    // 应用数量限制
    const limitedItems = request.limit
      ? validItems.slice(0, request.limit)
      : validItems;

    return {
      actions: limitedItems.map((item) => item.data),
      currentVersion,
      needsFullSync: false,
    };
  }

  /**
   * 获取房间当前版本号
   *
   * @param roomCode - 房间代码
   * @returns 当前版本号
   */
  getCurrentVersion(roomCode: string): number {
    const roomData = this.rooms.get(roomCode);
    return roomData?.buffer.getCurrentVersion() ?? 0;
  }

  /**
   * 获取用户最后同步版本号
   *
   * @param roomCode - 房间代码
   * @param userId - 用户ID
   * @returns 最后同步版本号
   */
  getUserLastSeenVersion(roomCode: string, userId: string): number {
    const roomData = this.rooms.get(roomCode);
    return roomData?.userLastSeenVersions.get(userId) ?? 0;
  }

  /**
   * 清理过期操作
   *
   * @param roomCode - 房间代码
   */
  cleanupExpiredActions(roomCode: string): void {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) return;

    const now = Date.now();
    const allItems = roomData.buffer.getAll();

    // 清理过期操作
    const validItems = allItems.filter(
      (item) => now - item.timestamp < this.config.actionExpiryTime
    );

    // 如果有过期操作，重建缓冲区
    if (validItems.length < allItems.length) {
      const newBuffer = new RingBuffer<IncrementalAction>(this.config.ringBufferSize);
      validItems.forEach((item) => newBuffer.push(item.data));

      roomData.buffer = newBuffer;
    }
  }

  /**
   * 获取房间统计信息
   *
   * @param roomCode - 房间代码
   * @returns 统计信息
   */
  getRoomStats(roomCode: string): {
    currentVersion: number;
    bufferSize: number;
    userCount: number;
  } | null {
    const roomData = this.rooms.get(roomCode);
    if (!roomData) return null;

    return {
      currentVersion: roomData.buffer.getCurrentVersion(),
      bufferSize: roomData.buffer.getSize(),
      userCount: roomData.userLastSeenVersions.size,
    };
  }

  /**
   * 清理所有房间
   */
  cleanupAll(): void {
    this.rooms.clear();
  }
}

/**
 * 创建增量同步管理器实例
 */
export const createIncrementalSyncManager = (
  config?: Partial<IncrementalSyncConfig>
): IncrementalSyncManager => {
  return new IncrementalSyncManager(config);
};