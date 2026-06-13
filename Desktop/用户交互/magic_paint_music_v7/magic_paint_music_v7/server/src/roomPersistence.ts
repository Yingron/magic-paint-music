/**
 * 房间持久化管理器
 *
 * 功能：
 * - 定时快照保存（每隔60秒）
 * - 服务启动时从Redis恢复房间
 * - 房间导入导出
 * - 空闲房间清理
 */
import { RoomManager } from './roomManager.js';
import { getRedisClient, type ExportedRoom } from './redisClient.js';

const SNAPSHOT_INTERVAL_MS = 60 * 1000; // 60秒
const IDLE_TIMEOUT_SECONDS = 3600; // 1小时

export class RoomPersistence {
  private roomManager: RoomManager;
  private redisClient = getRedisClient();
  private snapshotTimer: ReturnType<typeof setInterval> | null = null;

  constructor(roomManager: RoomManager) {
    this.roomManager = roomManager;
  }

  /**
   * 初始化持久化（优雅降级）
   */
  async init(): Promise<void> {
    try {
      const connected = await this.redisClient.connect();
      if (!connected) {
        console.log('[persistence] Redis不可用，持久化功能已禁用');
        return;
      }
      await this.restoreRooms();
      this.startSnapshotTimer();
      console.log('[persistence] 持久化模块已初始化');
    } catch (err) {
      console.warn('[persistence] 初始化失败，持久化功能已禁用:', err);
    }
  }

  /**
   * 启动定时快照定时器
   */
  private startSnapshotTimer(): void {
    if (this.snapshotTimer) return;

    this.snapshotTimer = setInterval(async () => {
      await this.saveAllRooms();
    }, SNAPSHOT_INTERVAL_MS);

    console.log(`[persistence] 定时快照已启动（间隔 ${SNAPSHOT_INTERVAL_MS / 1000} 秒）`);
  }

  /**
   * 停止定时快照
   */
  stopSnapshotTimer(): void {
    if (this.snapshotTimer) {
      clearInterval(this.snapshotTimer);
      this.snapshotTimer = null;
    }
  }

  /**
   * 保存所有活跃房间到Redis
   */
  async saveAllRooms(): Promise<void> {
    if (!this.redisClient.isAvailable()) return;

    try {
      const rooms = this.roomManager.getRoomList();

      for (const roomInfo of rooms) {
        await this.saveRoom(roomInfo.roomId);
      }

      console.log(`[persistence] 已保存 ${rooms.length} 个房间快照`);
    } catch (err) {
      console.error('[persistence] 保存快照失败:', err);
    }
  }

  /**
   * 保存单个房间
   */
  async saveRoom(roomCode: string): Promise<void> {
    if (!this.redisClient.isAvailable()) return;

    try {
      const room = this.roomManager.getRoomState(roomCode);
      if (!room) return;

      // 获取房间的完整信息（包括私密设置等）
      // 这里需要从roomManager获取更多信息

      const strokes = this.roomManager.getStrokes(roomCode);

      // 构建房间状态
      const state = {
        code: roomCode,
        strokes,
        users: room.users,
        lastActivityAt: Date.now(),
        createdAt: room.createdAt,
        zCounter: strokes.length,
        isPrivate: room.isPrivate,
        password: room.password,
        ownerId: room.ownerId,
        chatHistory: [],
        operationCache: [],
      };

      await this.redisClient.saveRoomState(roomCode, state);
      await this.redisClient.setRoomExpiry(roomCode, IDLE_TIMEOUT_SECONDS);
    } catch (err) {
      console.error(`[persistence] 保存房间 ${roomCode} 失败:`, err);
    }
  }

  /**
   * 从Redis恢复房间
   */
  async restoreRooms(): Promise<void> {
    if (!this.redisClient.isAvailable()) {
      console.log('[persistence] Redis不可用，跳过房间恢复');
      return;
    }

    try {
      const roomCodes = await this.redisClient.getRoomList();
      console.log(`[persistence] 发现 ${roomCodes.length} 个持久化房间`);

      for (const roomCode of roomCodes) {
        await this.restoreRoom(roomCode);
      }

      console.log(`[persistence] 已恢复 ${roomCodes.length} 个房间`);
    } catch (err) {
      console.error('[persistence] 恢复房间失败:', err);
    }
  }

  /**
   * 恢复单个房间
   */
  async restoreRoom(roomCode: string): Promise<void> {
    try {
      const state = await this.redisClient.getRoomState(roomCode);
      if (!state) return;

      // 将线条数据添加到内存中
      for (const stroke of state.strokes) {
        this.roomManager.addStroke(roomCode, stroke);
      }

      console.log(`[persistence] 已恢复房间 ${roomCode}，${state.strokes.length} 条线条`);
    } catch (err) {
      console.error(`[persistence] 恢复房间 ${roomCode} 失败:`, err);
    }
  }

  /**
   * 导出房间数据
   */
  async exportRoom(roomCode: string): Promise<ExportedRoom | null> {
    if (!this.redisClient.isAvailable()) return null;

    try {
      // 先保存最新状态
      await this.saveRoom(roomCode);

      // 导出
      return await this.redisClient.exportRoom(roomCode);
    } catch (err) {
      console.error(`[persistence] 导出房间 ${roomCode} 失败:`, err);
      return null;
    }
  }

  /**
   * 导入房间数据
   */
  async importRoom(data: ExportedRoom, newRoomCode?: string): Promise<string | null> {
    if (!this.redisClient.isAvailable()) return null;

    try {
      const roomCode = await this.redisClient.importRoom(data, newRoomCode);

      // 同步到内存
      await this.restoreRoom(roomCode);

      console.log(`[persistence] 已导入房间 ${roomCode}`);
      return roomCode;
    } catch (err) {
      console.error('[persistence] 导入房间失败:', err);
      return null;
    }
  }

  /**
   * 删除持久化的房间数据
   */
  async deleteRoom(roomCode: string): Promise<void> {
    if (!this.redisClient.isAvailable()) return;

    try {
      await this.redisClient.deleteRoomState(roomCode);
      console.log(`[persistence] 已删除持久化房间 ${roomCode}`);
    } catch (err) {
      console.error(`[persistence] 删除房间 ${roomCode} 失败:`, err);
    }
  }

  /**
   * 清理过期房间
   */
  async cleanupExpiredRooms(): Promise<void> {
    if (!this.redisClient.isAvailable()) return;

    try {
      const roomCodes = await this.redisClient.getRoomList();

      for (const roomCode of roomCodes) {
        // 检查是否过期（通过expire机制自动处理）
        // 这里可以添加额外的清理逻辑
      }
    } catch (err) {
      console.error('[persistence] 清理过期房间失败:', err);
    }
  }

  /**
   * 刷新房间过期时间
   */
  async refreshRoomExpiry(roomCode: string): Promise<void> {
    if (!this.redisClient.isAvailable()) return;

    try {
      await this.redisClient.refreshRoomExpiry(roomCode, IDLE_TIMEOUT_SECONDS);
    } catch (err) {
      console.error(`[persistence] 刷新房间 ${roomCode} 过期时间失败:`, err);
    }
  }
}
