/**
 * 魔法涂鸦交响团 — 多人协作 Socket.IO 服务
 *
 * 增强功能：
 * - 断线重连（操作缓存）
 * - 观众模式
 * - 房间密码
 * - 聊天功能
 */
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { SocketEvents } from '../../shared/events.js';
import type {
  RoomState,
  StrokeEndPayload,
  TransformPayload,
  StrokeShape,
  UserProfile,
  DeleteStrokePayload,
  CursorPayload,
  ChatMessage,
  UserRole,
} from '../../shared/protocol.js';
import { RoomManager } from './roomManager.js';
import { RoomPersistence } from './roomPersistence.js';
import { saveWork, loadWork, listWorks, deleteWork } from './worksApi.js';
import { checkRateLimit, clearRateLimit } from './middleware/rateLimit.js';
import { createBatchActionProcessor } from './batchActionProcessor.js';
import {
  parseOrNull,
  roomJoinSchema,
  strokeEndSchema,
  strokeMoveSchema,
  strokeStartSchema,
  transformSchema,
} from './middleware/validate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '10mb' })); // 解析 JSON 请求体
app.get('/health', (_req, res) => res.json({ ok: true, service: 'magic-doodle-symphony' }));

/** 作品 API */
app.post('/api/works/save', saveWork);
app.get('/api/works/list', listWorks);
app.get('/api/works/:workId', loadWork);
app.delete('/api/works/:workId', deleteWork);

/** 获取房间列表 API */
app.get('/rooms', (_req, res) => {
  const rooms = roomManager.getRoomList();
  res.json({ ok: true, rooms });
});

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: CORS_ORIGIN, methods: ['GET', 'POST'] },
});

const roomManager = new RoomManager();
const roomPersistence = new RoomPersistence(roomManager);
const batchActionProcessor = createBatchActionProcessor(roomManager);

function broadcastUserCount(roomCode: string): void {
  const count = roomManager.getUserCount(roomCode);
  io.to(roomCode).emit('userCount', { count });
}

function buildRoomState(roomCode: string): RoomState | null {
  const state = roomManager.getRoomState(roomCode);
  if (!state) return null;
  return {
    roomId: state.roomId,
    meta: { width: 1920, height: 1080, backgroundColor: '#12121f' },
    users: state.users,
    strokes: state.strokes,
  };
}

io.on('connection', (socket) => {
  console.log(`[socket] 连接 ${socket.id}`);

  socket.on(SocketEvents.ROOM_CREATE, (payload: unknown, ack?: (res: unknown) => void) => {
    const data = payload as {
      isPrivate?: boolean;
      password?: string;
      role?: UserRole;
      userName?: string;
    };
    const result = roomManager.createRoom(socket, data.userName, {
      isPrivate: data?.isPrivate,
      password: data?.password,
      role: data?.role ?? 'painter',
    });
    if (result.ok) {
      const state = buildRoomState(result.roomCode)!;
      socket.emit(SocketEvents.ROOM_STATE, state);
      broadcastUserCount(result.roomCode);
      // 使用 socket.to() 排除发送者自己，因为创建者已经通过 ack 获取了用户信息
      socket.to(result.roomCode).emit(SocketEvents.USER_JOINED, result.user);
      ack?.({ ok: true, roomId: result.roomCode, user: result.user });
    } else {
      ack?.({ ok: false, error: result.error });
    }
  });

  socket.on(SocketEvents.ROOM_JOIN, (payload: unknown, ack?: (res: unknown) => void) => {
    const parsed = parseOrNull(roomJoinSchema, payload) as {
      roomId?: string;
      userName?: string;
      password?: string;
      role?: UserRole;
    } | null;
    if (!parsed || !parsed.roomId) {
      ack?.({ ok: false, error: '无效的加入请求' });
      return;
    }
    const result = roomManager.joinRoom(socket, parsed.roomId, parsed.userName, {
      password: parsed.password,
      role: parsed.role ?? 'painter',
    });
    if (!result.ok) {
      socket.emit(SocketEvents.ROOM_ERROR, { message: result.error });
      ack?.({ ok: false, error: result.error });
      return;
    }
    const state = buildRoomState(result.roomCode)!;
    socket.emit(SocketEvents.ROOM_STATE, state);
    broadcastUserCount(result.roomCode);
    socket.to(result.roomCode).emit(SocketEvents.USER_JOINED, result.user);
    ack?.({ ok: true, state, user: result.user });
  });

  /** 角色切换 */
  socket.on(SocketEvents.ROOM_ROLE_CHANGE, (payload: unknown, ack?: (res: unknown) => void) => {
    // 类型安全检查
    if (typeof payload !== 'object' || payload === null) {
      ack?.({ ok: false, error: '无效的请求格式' });
      return;
    }
    
    const data = payload as { userId?: string; role?: UserRole };
    if (!data?.role || (data.role !== 'painter' && data.role !== 'spectator')) {
      ack?.({ ok: false, error: '无效的角色' });
      return;
    }

    const result = roomManager.switchRole(socket, data.role);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }

    // 广播角色变化给房间内所有用户
    const roomCode = socket.data.roomCode as string | undefined;
    if (roomCode) {
      io.to(roomCode).emit(SocketEvents.ROOM_ROLE_CHANGE, {
        userId: socket.data.userId,
        role: data.role,
      });
    }

    ack?.({ ok: true });
  });

  /** 用户改名 */
  socket.on(SocketEvents.USER_RENAMED, (payload: unknown, ack?: (res: unknown) => void) => {
    // 类型安全检查
    if (typeof payload !== 'object' || payload === null) {
      ack?.({ ok: false, error: '无效的请求格式' });
      return;
    }
    
    const data = payload as { name?: string };
    if (!data?.name || typeof data.name !== 'string') {
      ack?.({ ok: false, error: '昵称不能为空' });
      return;
    }

    // 验证昵称长度
    const trimmedName = data.name.trim();
    if (trimmedName.length === 0 || trimmedName.length > 20) {
      ack?.({ ok: false, error: '昵称长度必须在1-20个字符之间' });
      return;
    }

    const result = roomManager.renameUser(socket, trimmedName);
    if (!result.ok) {
      ack?.({ ok: false, error: result.error });
      return;
    }

    const roomCode = socket.data.roomCode as string | undefined;
    if (roomCode) {
      io.to(roomCode).emit(SocketEvents.USER_RENAMED, result.user);
    }

    ack?.({ ok: true, user: result.user });
  });

  /** 聊天消息 */
  socket.on(SocketEvents.CHAT_MESSAGE, (payload: unknown) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const profile = socket.data.userProfile as UserProfile | undefined;
    if (!roomCode || !profile) return;

    const message = payload as ChatMessage;
    if (!message?.content?.trim()) return;

    // 限制消息长度
    message.content = message.content.slice(0, 140);
    message.userId = socket.data.userId;
    message.userName = profile.name;
    message.userColor = profile.color;
    message.timestamp = Date.now();

    // 保存到历史
    roomManager.addChatMessage(roomCode, message);

    // 广播给房间内所有用户（包括发送者）
    io.to(roomCode).emit(SocketEvents.CHAT_MESSAGE, message);
  });

  /** 获取聊天历史 */
  socket.on(SocketEvents.CHAT_HISTORY, (_payload: unknown, ack?: (res: unknown) => void) => {
    const roomCode = socket.data.roomCode as string | undefined;
    if (!roomCode) {
      ack?.({ ok: false, error: '未在房间中' });
      return;
    }
    const history = roomManager.getChatHistory(roomCode);
    ack?.({ ok: true, messages: history });
  });

  /** 获取房间列表 */
  socket.on(SocketEvents.ROOM_LIST, (_payload: unknown, ack?: (res: unknown) => void) => {
    const rooms = roomManager.getRoomList();
    ack?.({ ok: true, rooms });
  });

  socket.on(SocketEvents.STROKE_START, (payload: unknown) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    if (!roomCode || role !== 'painter') return; // 只有画家可以绘制
    const parsed = parseOrNull(strokeStartSchema, payload);
    if (!parsed) return;
    if (!checkRateLimit(`${socket.id}:start`, 30)) return;
    roomManager.touchRoom(roomCode);
    socket.to(roomCode).emit(SocketEvents.STROKE_START, parsed);
  });

  socket.on(SocketEvents.STROKE_MOVE, (payload: unknown) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    if (!roomCode || role !== 'painter') return; // 只有画家可以绘制
    const parsed = parseOrNull(strokeMoveSchema, payload);
    if (!parsed) return;
    if (!checkRateLimit(`${socket.id}:move`, 60)) return;
    roomManager.touchRoom(roomCode);
    socket.to(roomCode).emit(SocketEvents.STROKE_MOVE, parsed);
  });

  socket.on(SocketEvents.STROKE_END, (payload: unknown) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    if (!roomCode || role !== 'painter') return; // 只有画家可以绘制
    const parsed = parseOrNull(strokeEndSchema, payload);
    if (!parsed) return;
    roomManager.addStroke(roomCode, parsed.stroke);
    socket.to(roomCode).emit(SocketEvents.STROKE_END, parsed);
    console.log(`[sync] stroke:end ${parsed.stroke.id} @ ${roomCode}`);
  });

  socket.on(SocketEvents.STROKE_TRANSFORM, (payload: unknown, ack?: (res: unknown) => void) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    const userId = socket.data.userId as string | undefined;
    if (!roomCode || !userId || role !== 'painter') return; // 只有画家可以变换
    const parsed = parseOrNull(transformSchema, payload);
    if (!parsed) return;

    // 应用变换并检测冲突
    const result = roomManager.applyTransform(roomCode, parsed, userId);

    if (result.ok) {
      // 成功：广播变换消息给房间内其他用户
      socket
        .to(roomCode)
        .emit(SocketEvents.STROKE_TRANSFORM, { ...parsed, version: result.version });
      ack?.({ ok: true, version: result.version });
    } else {
      // 冲突：通知发送者冲突信息
      ack?.(result);
      // 广播冲突检测消息给发送者（用于 UI 显示）
      socket.emit(SocketEvents.CONFLICT_DETECTED, result);
    }
  });

  /** 删除线条 */
  socket.on(SocketEvents.STROKE_DELETE, (payload: unknown, ack?: (res: unknown) => void) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const userId = socket.data.userId as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    if (!roomCode || !userId) return;
    if (role !== 'painter') {
      ack?.({ ok: false, error: '观众模式无法删除线条' });
      return;
    }

    const data = payload as DeleteStrokePayload;
    if (!data?.strokeId) {
      ack?.({ ok: false, error: '缺少线条ID' });
      return;
    }

    const deleted = roomManager.deleteStroke(roomCode, data.strokeId, userId);
    if (!deleted) {
      ack?.({ ok: false, error: '线条不存在' });
      return;
    }

    // 广播删除消息给房间内其他用户
    const deletePayload: DeleteStrokePayload = {
      strokeId: data.strokeId,
      userId,
      timestamp: Date.now(),
    };
    socket.to(roomCode).emit(SocketEvents.STROKE_DELETE, deletePayload);
    ack?.({ ok: true, deletedStroke: deleted });
    console.log(`[sync] stroke:delete ${data.strokeId} @ ${roomCode} by ${userId}`);
  });

  /** 光标位置同步 */
  socket.on(SocketEvents.USER_CURSOR, (payload: unknown) => {
    const roomCode = socket.data.roomCode as string | undefined;
    const userId = socket.data.userId as string | undefined;
    const profile = socket.data.userProfile as UserProfile | undefined;
    if (!roomCode || !userId) return;

    const data = payload as CursorPayload;
    if (!data?.x || !data?.y) return;

    // 频率限制：每秒最多 10 次
    if (!checkRateLimit(`${socket.id}:cursor`, 10)) return;

    const cursorPayload: CursorPayload = {
      userId,
      x: data.x,
      y: data.y,
      timestamp: Date.now(),
    };

    // 广播给房间内其他用户，附带用户信息
    socket.to(roomCode).emit(SocketEvents.USER_CURSOR, {
      ...cursorPayload,
      user: profile,
    });
  });

  socket.on(SocketEvents.STROKE_CLEAR, () => {
    const roomCode = socket.data.roomCode as string | undefined;
    const role = socket.data.role as UserRole | undefined;
    if (!roomCode) return;
    if (role !== 'painter') return; // 只有画家可以清空
    roomManager.clearStrokes(roomCode);
    io.to(roomCode).emit(SocketEvents.STROKE_CLEAR, {});
  });

  // 旧事件兼容（逐步废弃）
  socket.on('createRoom', (ack?: (res: unknown) => void) => {
    const result = roomManager.createRoom(socket);
    if (result.ok) {
      const state = buildRoomState(result.roomCode)!;
      socket.emit(SocketEvents.ROOM_STATE, state);
      broadcastUserCount(result.roomCode);
      ack?.({ ok: true, roomCode: result.roomCode, user: result.user });
    } else {
      ack?.({ ok: false, error: result.error });
    }
  });

  socket.on('joinRoom', (payload: { roomCode?: string }, ack?: (res: unknown) => void) => {
    if (!payload?.roomCode) {
      ack?.({ ok: false, error: '请提供房间号' });
      return;
    }
    const result = roomManager.joinRoom(socket, payload.roomCode);
    if (!result.ok) {
      socket.emit(SocketEvents.ROOM_ERROR, { message: result.error });
      ack?.({ ok: false, error: result.error });
      return;
    }
    socket.emit(SocketEvents.ROOM_STATE, buildRoomState(result.roomCode));
    socket.emit('syncStrokes', { strokes: result.strokes });
    broadcastUserCount(result.roomCode);
    ack?.({ ok: true, roomCode: result.roomCode });
  });

  socket.on('drawEnd', (stroke: StrokeEndPayload['stroke']) => {
    const roomCode = socket.data.roomCode as string | undefined;
    if (!roomCode || !stroke?.id) return;
    const endPayload = { stroke, timestamp: Date.now() };
    roomManager.addStroke(roomCode, stroke);
    socket.to(roomCode).emit(SocketEvents.STROKE_END, endPayload);
    socket.to(roomCode).emit('drawEnd', stroke);
  });

  socket.on(
    'transformStroke',
    (payload: {
      strokeId: string;
      worldX: number;
      worldY: number;
      rotation: number;
      stretchFactor: number;
      shape: StrokeShape;
    }) => {
      const roomCode = socket.data.roomCode as string | undefined;
      const userId = socket.data.userId as string | undefined;
      if (!roomCode || !userId || !payload?.strokeId) return;
      const full: TransformPayload = { ...payload, timestamp: Date.now() };
      const result = roomManager.applyTransform(roomCode, full, userId);
      if (result.ok) {
        socket.to(roomCode).emit(SocketEvents.STROKE_TRANSFORM, { ...full, version: result.version });
        socket.to(roomCode).emit('transformStroke', payload);
      } else {
        // 冲突：通知发送者
        socket.emit(SocketEvents.CONFLICT_DETECTED, result);
      }
    }
  );

  /** Ping/Pong 机制用于网络延迟测量 */
  socket.on('PING', (data: { timestamp: number; pingId: number }) => {
    // 立即返回 PONG，携带原始时间戳
    socket.emit('PONG', {
      timestamp: data.timestamp,
      pingId: data.pingId,
    });
  });

  socket.on('disconnect', () => {
    clearRateLimit(`${socket.id}:move`);
    clearRateLimit(`${socket.id}:start`);
    clearRateLimit(`${socket.id}:cursor`);
    const profile = roomManager.getUserProfile(socket) as UserProfile | undefined;
    const roomCode = roomManager.leaveRoom(socket);
    if (roomCode) {
      broadcastUserCount(roomCode);
      if (profile) socket.to(roomCode).emit(SocketEvents.USER_LEFT, profile);
      console.log(`[socket] 断开 ${socket.id}，房间 ${roomCode}`);
    }
  });

  // 批量操作事件
  socket.on('batch:actions', async (request: unknown, ack?: (res: unknown) => void) => {
    try {
      const response = await batchActionProcessor.processBatchActions(socket, request as any);
      ack?.(response);
    } catch (error) {
      console.error('[batch:actions] 处理失败:', error);
      ack?.({
        batchId: (request as any)?.batchId,
        results: [],
      });
    }
  });
});

// 静态托管（生产环境，client/dist 存在时）
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('/{*splat}', (_req, res, next) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'), (err) => {
      if (err) next();
    });
  });
}

/** 房间导出 API */
app.post('/api/rooms/:roomCode/export', async (req, res) => {
  const { roomCode } = req.params;
  const result = await roomPersistence.exportRoom(roomCode);

  if (!result) {
    res.status(404).json({ ok: false, error: '房间不存在或导出失败' });
    return;
  }

  res.json({ ok: true, data: result });
});

/** 房间导入 API */
app.post('/api/rooms/import', async (req, res) => {
  const { data, newRoomCode } = req.body;

  if (!data) {
    res.status(400).json({ ok: false, error: '缺少导入数据' });
    return;
  }

  const roomCode = await roomPersistence.importRoom(data, newRoomCode);

  if (!roomCode) {
    res.status(500).json({ ok: false, error: '导入失败' });
    return;
  }

  res.json({ ok: true, roomCode });
});

httpServer.listen(PORT, async () => {
  console.log(`[server] 魔法涂鸦交响团 http://localhost:${PORT}`);

  // 初始化持久化模块
  await roomPersistence.init();
});
