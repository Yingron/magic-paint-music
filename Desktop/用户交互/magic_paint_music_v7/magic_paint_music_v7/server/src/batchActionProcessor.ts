/**
 * 批量操作处理器
 *
 * 处理客户端发送的批量操作请求，解包并按顺序处理每个操作
 */

import type {
  BatchAction,
  BatchActionsRequest,
  BatchActionsResponse,
  StrokeStartPayload,
  StrokeMovePayload,
  StrokeEndPayload,
  TransformPayload,
  DeleteStrokePayload,
  OperationResponse,
} from '@magic-paint-music/shared';
import type { Socket } from 'socket.io';
import type { RoomManager } from './roomManager.js';

/**
 * 批量操作处理器类
 */
export class BatchActionProcessor {
  constructor(private roomManager: RoomManager) {}

  /**
   * 处理批量操作请求
   *
   * @param socket - Socket.IO socket实例
   * @param request - 批量操作请求
   * @returns 批量操作响应
   */
  async processBatchActions(
    socket: Socket,
    request: BatchActionsRequest
  ): Promise<BatchActionsResponse> {
    const results: Array<{
      actionId: string;
      ok: boolean;
      error?: string;
      version?: number;
    }> = [];

    // 获取房间代码和用户ID
    const roomCode = socket.data.roomCode as string | undefined;
    const userId = socket.data.userId as string | undefined;

    if (!roomCode || !userId) {
      // 所有操作都失败
      return {
        batchId: request.batchId,
        results: request.actions.map((action: BatchAction) => ({
          actionId: action.actionId,
          ok: false,
          error: '未加入房间',
        })),
      };
    }

    // 按顺序处理每个操作
    for (const action of request.actions) {
      try {
        const result = await this.processAction(socket, action, roomCode, userId);

        results.push({
          actionId: action.actionId,
          ok: result.ok,
          error: result.ok ? undefined : (result as any).message,
          version: result.ok ? (result as any).version : undefined,
        });
      } catch (error) {
        console.error(`[BatchActionProcessor] 处理操作失败:`, action, error);

        results.push({
          actionId: action.actionId,
          ok: false,
          error: error instanceof Error ? error.message : '未知错误',
        });
      }
    }

    return {
      batchId: request.batchId,
      results,
    };
  }

  /**
   * 处理单个操作
   *
   * @param socket - Socket.IO socket实例
   * @param action - 操作
   * @param roomCode - 房间代码
   * @param userId - 用户ID
   * @returns 操作响应
   */
  private async processAction(
    socket: Socket,
    action: BatchAction,
    roomCode: string,
    userId: string
  ): Promise<OperationResponse> {
    switch (action.type) {
      case 'STROKE_START':
        return this.processStrokeStart(socket, action.payload as StrokeStartPayload, roomCode, userId);

      case 'STROKE_MOVE':
        return this.processStrokeMove(socket, action.payload as StrokeMovePayload, roomCode, userId);

      case 'STROKE_END':
        return this.processStrokeEnd(socket, action.payload as StrokeEndPayload, roomCode, userId);

      case 'STROKE_TRANSFORM':
        return this.processStrokeTransform(socket, action.payload as TransformPayload, roomCode, userId);

      case 'STROKE_DELETE':
        return this.processStrokeDelete(socket, action.payload as DeleteStrokePayload, roomCode, userId);

      default:
        return {
          ok: false,
          type: 'transform',
          message: `未知操作类型: ${(action as any).type}`,
          clientVersion: 0,
          serverVersion: 0,
        };
    }
  }

  /**
   * 处理STROKE_START操作
   */
  private processStrokeStart(
    socket: Socket,
    payload: StrokeStartPayload,
    roomCode: string,
    userId: string
  ): OperationResponse {
    // STROKE_START不需要立即处理，只是通知其他用户
    // 广播给房间内其他用户
    socket.to(roomCode).emit('stroke:start', payload);

    return { ok: true };
  }

  /**
   * 处理STROKE_MOVE操作
   */
  private processStrokeMove(
    socket: Socket,
    payload: StrokeMovePayload,
    roomCode: string,
    userId: string
  ): OperationResponse {
    // STROKE_MOVE不需要立即处理，只是通知其他用户
    // 广播给房间内其他用户
    socket.to(roomCode).emit('stroke:move', payload);

    return { ok: true };
  }

  /**
   * 处理STROKE_END操作
   */
  private processStrokeEnd(
    socket: Socket,
    payload: StrokeEndPayload,
    roomCode: string,
    userId: string
  ): OperationResponse {
    // 添加线条到房间
    this.roomManager.addStroke(roomCode, payload.stroke);

    // 广播给房间内其他用户
    socket.to(roomCode).emit('stroke:end', payload);
    socket.to(roomCode).emit('drawEnd', payload.stroke);

    return { ok: true, version: payload.stroke.version?.version };
  }

  /**
   * 处理STROKE_TRANSFORM操作
   */
  private processStrokeTransform(
    socket: Socket,
    payload: TransformPayload,
    roomCode: string,
    userId: string
  ): OperationResponse {
    // 应用变换
    const result = this.roomManager.applyTransform(roomCode, payload, userId);

    if (result.ok) {
      // 成功：广播变换消息给房间内其他用户
      socket.to(roomCode).emit('stroke:transform', { ...payload, version: result.version });
      socket.to(roomCode).emit('transformStroke', payload);
    } else {
      // 冲突：通知发送者
      socket.emit('conflict:detected', result);
    }

    return result;
  }

  /**
   * 处理STROKE_DELETE操作
   */
  private processStrokeDelete(
    socket: Socket,
    payload: DeleteStrokePayload,
    roomCode: string,
    userId: string
  ): OperationResponse {
    // 删除线条
    const deleted = this.roomManager.deleteStroke(roomCode, payload.strokeId, userId);

    if (deleted) {
      // 广播删除消息给房间内其他用户
      socket.to(roomCode).emit('stroke:delete', payload);
      return { ok: true };
    } else {
      // 冲突：通知发送者
      const response: OperationResponse = {
        ok: false,
        type: 'delete',
        message: '线条不存在',
        clientVersion: payload.version ?? 0,
        serverVersion: 0,
      };
      socket.emit('conflict:detected', response);
      return response;
    }
  }
}

/**
 * 创建批量操作处理器实例
 */
export const createBatchActionProcessor = (roomManager: RoomManager): BatchActionProcessor => {
  return new BatchActionProcessor(roomManager);
};