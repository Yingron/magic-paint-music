/**
 * Zod 验证 Schema - 前后端共享
 * 
 * 为所有 WebSocket 消息和 HTTP API 请求定义严格的验证规则
 */

import { z } from 'zod';

// ==================== 基础类型 Schema ====================

/** 画笔 ID 枚举 */
export const BrushIdSchema = z.enum(['blue', 'orange', 'green', 'red', 'purple', 'cyan', 'yellow']);

/** 笔画形状枚举 */
export const StrokeShapeSchema = z.enum(['circle', 'line', 'dot', 'free']);

/** 和声模式枚举 */
export const HarmonyModeSchema = z.enum([
  'pentatonic',
  'major',
  'minor',
  'wholetone',
  'blues',
  'japanese',
  'free',
  'custom'
]);

/** 用户角色枚举 */
export const UserRoleSchema = z.enum(['painter', 'spectator', 'admin']);

/** 乐器类型枚举 */
export const InstrumentTypeSchema = z.enum(['piano', 'guitar', 'drums', 'bass', 'lead', 'pad', 'percussion']);

/** 音符时值枚举 */
export const NoteDurationSchema = z.enum(['16n', '8n', '4n', '2n', '1n']);

/** 房间 ID 验证 - 6 位字母数字 */
export const RoomIdSchema = z.string()
  .length(6, '房间ID必须是6位字符')
  .regex(/^[A-Za-z0-9]+$/, '房间ID只能包含字母和数字');

/** 用户 ID 验证 - UUID 格式 */
export const UserIdSchema = z.string()
  .uuid('用户ID必须是有效的UUID格式');

/** 线条 ID 验证 - UUID 格式 */
export const StrokeIdSchema = z.string()
  .uuid('线条ID必须是有效的UUID格式');

/** 时间戳验证 - 必须为正数且在合理范围内 */
export const TimestampSchema = z.number()
  .positive('时间戳必须为正数')
  .max(Date.now() + 60000, '时间戳不能超过当前时间60秒')
  .refine(
    (ts) => ts >= Date.now() - 86400000,
    '时间戳不能超过当前时间24小时之前'
  );

/** 坐标点验证 */
export const PointSchema = z.object({
  x: z.number()
    .min(0, 'X坐标不能为负数')
    .max(4000, 'X坐标不能超过4000'),
  y: z.number()
    .min(0, 'Y坐标不能为负数')
    .max(4000, 'Y坐标不能超过4000'),
  t: z.number()
    .positive('时间戳必须为正数')
    .max(Date.now() + 60000, '时间戳不能超过当前时间60秒'),
  pressure: z.number()
    .min(0, '压力值不能为负数')
    .max(1, '压力值不能超过1')
    .optional()
});

/** 颜色验证 - HEX 格式 */
export const ColorSchema = z.string()
  .regex(/^#[0-9A-Fa-f]{6}$/, '颜色必须是有效的HEX格式（如 #FF0000）');

// ==================== 复合类型 Schema ====================

/** 用户资料验证 */
export const UserProfileSchema = z.object({
  id: UserIdSchema,
  name: z.string()
    .min(1, '用户名不能为空')
    .max(20, '用户名不能超过20个字符')
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_]+$/, '用户名只能包含中文、字母、数字和下划线'),
  color: ColorSchema,
  role: UserRoleSchema.optional()
});

/** 线条载荷验证 */
export const StrokePayloadSchema = z.object({
  id: StrokeIdSchema,
  userId: UserIdSchema,
  brushId: BrushIdSchema,
  shape: StrokeShapeSchema,
  localPoints: z.array(PointSchema)
    .min(1, '线条必须至少包含一个点')
    .max(10000, '线条点数不能超过10000个'),
  worldX: z.number()
    .min(-10000, '世界坐标X不能小于-10000')
    .max(10000, '世界坐标X不能大于10000'),
  worldY: z.number()
    .min(-10000, '世界坐标Y不能小于-10000')
    .max(10000, '世界坐标Y不能大于10000'),
  rotation: z.number()
    .min(0, '旋转角度不能为负数')
    .max(360, '旋转角度不能超过360度'),
  stretchFactor: z.number()
    .min(0.2, '拉伸因子不能小于0.2')
    .max(5.0, '拉伸因子不能大于5.0'),
  pathLength: z.number()
    .positive('路径长度必须为正数')
    .max(100000, '路径长度不能超过100000'),
  avgSpeed: z.number()
    .nonnegative('平均速度不能为负数')
    .max(1000, '平均速度不能超过1000'),
  strokeWidth: z.number()
    .positive('线条宽度必须为正数')
    .max(50, '线条宽度不能超过50'),
  zIndex: z.number()
    .int('层级必须是整数')
    .min(0, '层级不能为负数')
    .max(1000, '层级不能超过1000'),
  createdAt: TimestampSchema,
  notes: z.array(z.string())
    .max(100, '音符数量不能超过100个'),
  pathDirectionSemitones: z.number()
    .int('半音数必须是整数')
    .min(-12, '半音数不能小于-12')
    .max(12, '半音数不能大于12'),
  version: z.object({
    version: z.number()
      .int('版本号必须是整数')
      .nonnegative('版本号不能为负数'),
    lastModifiedBy: UserIdSchema,
    lastModifiedAt: TimestampSchema
  }).optional()
});

/** 变换载荷验证 */
export const TransformPayloadSchema = z.object({
  strokeId: StrokeIdSchema,
  worldX: z.number()
    .min(-10000, '世界坐标X不能小于-10000')
    .max(10000, '世界坐标X不能大于10000'),
  worldY: z.number()
    .min(-10000, '世界坐标Y不能小于-10000')
    .max(10000, '世界坐标Y不能大于10000'),
  rotation: z.number()
    .min(0, '旋转角度不能为负数')
    .max(360, '旋转角度不能超过360度'),
  stretchFactor: z.number()
    .min(0.2, '拉伸因子不能小于0.2')
    .max(5.0, '拉伸因子不能大于5.0'),
  shape: StrokeShapeSchema,
  timestamp: TimestampSchema,
  version: z.number()
    .int('版本号必须是整数')
    .nonnegative('版本号不能为负数')
    .optional()
});

/** 笔触开始载荷验证 */
export const StrokeStartPayloadSchema = z.object({
  strokeId: StrokeIdSchema,
  userId: UserIdSchema,
  brushId: BrushIdSchema,
  strokeWidth: z.number()
    .positive('线条宽度必须为正数')
    .max(50, '线条宽度不能超过50'),
  point: PointSchema,
  timestamp: TimestampSchema
});

/** 笔触移动载荷验证 */
export const StrokeMovePayloadSchema = z.object({
  strokeId: StrokeIdSchema,
  userId: UserIdSchema,
  points: z.array(PointSchema)
    .min(1, '必须至少包含一个点')
    .max(100, '单次移动点数不能超过100个'),
  timestamp: TimestampSchema,
  compressed: z.array(z.number()).optional()
});

/** 笔触结束载荷验证 */
export const StrokeEndPayloadSchema = z.object({
  stroke: StrokePayloadSchema,
  timestamp: TimestampSchema
});

/** 音符触发载荷验证 */
export const NoteTriggerPayloadSchema = z.object({
  userId: UserIdSchema,
  midi: z.number()
    .int('MIDI音高必须是整数')
    .min(0, 'MIDI音高不能小于0')
    .max(127, 'MIDI音高不能大于127'),
  velocity: z.number()
    .min(0, '力度不能为负数')
    .max(127, '力度不能大于127'),
  duration: z.number()
    .positive('时长必须为正数')
    .max(10, '时长不能超过10秒'),
  pan: z.number()
    .min(-1, '声像不能小于-1')
    .max(1, '声像不能大于1')
    .optional()
});

/** 房间元数据验证 */
export const RoomMetaSchema = z.object({
  width: z.number()
    .positive('宽度必须为正数')
    .max(8000, '宽度不能超过8000'),
  height: z.number()
    .positive('高度必须为正数')
    .max(8000, '高度不能超过8000'),
  backgroundColor: ColorSchema,
  ownerId: UserIdSchema.optional(),
  isPrivate: z.boolean().optional()
});

/** 房间状态验证 */
export const RoomStateSchema = z.object({
  roomId: RoomIdSchema,
  meta: RoomMetaSchema,
  users: z.array(UserProfileSchema)
    .max(50, '房间用户数不能超过50个'),
  strokes: z.array(StrokePayloadSchema)
    .max(10000, '房间线条数不能超过10000条')
});

/** 房间加入载荷验证 */
export const RoomJoinPayloadSchema = z.object({
  roomId: RoomIdSchema,
  userName: z.string()
    .min(1, '用户名不能为空')
    .max(20, '用户名不能超过20个字符')
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_]+$/, '用户名只能包含中文、字母、数字和下划线')
    .optional()
});

/** 房间创建结果验证 */
export const RoomCreateResultSchema = z.object({
  roomId: RoomIdSchema,
  user: UserProfileSchema
});

/** 房间错误载荷验证 */
export const RoomErrorPayloadSchema = z.object({
  message: z.string()
    .min(1, '错误消息不能为空')
    .max(500, '错误消息不能超过500个字符')
});

/** 用户数量载荷验证 */
export const UserCountPayloadSchema = z.object({
  count: z.number()
    .int('用户数必须是整数')
    .nonnegative('用户数不能为负数')
    .max(50, '用户数不能超过50个')
});

/** 删除线条载荷验证 */
export const DeleteStrokePayloadSchema = z.object({
  strokeId: StrokeIdSchema,
  userId: UserIdSchema,
  timestamp: TimestampSchema,
  version: z.number()
    .int('版本号必须是整数')
    .nonnegative('版本号不能为负数')
    .optional()
});

/** 光标载荷验证 */
export const CursorPayloadSchema = z.object({
  userId: UserIdSchema,
  x: z.number()
    .min(0, 'X坐标不能为负数')
    .max(4000, 'X坐标不能超过4000'),
  y: z.number()
    .min(0, 'Y坐标不能为负数')
    .max(4000, 'Y坐标不能超过4000'),
  timestamp: TimestampSchema
});

/** 用户重命名载荷验证 */
export const UserRenamePayloadSchema = z.object({
  userId: UserIdSchema,
  name: z.string()
    .min(1, '用户名不能为空')
    .max(20, '用户名不能超过20个字符')
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_]+$/, '用户名只能包含中文、字母、数字和下划线')
});

/** 房间列表项验证 */
export const RoomListItemSchema = z.object({
  roomId: RoomIdSchema,
  userCount: z.number()
    .int('用户数必须是整数')
    .nonnegative('用户数不能为负数')
    .max(50, '用户数不能超过50个'),
  maxUsers: z.number()
    .int('最大用户数必须是整数')
    .positive('最大用户数必须为正数')
    .max(50, '最大用户数不能超过50个'),
  createdAt: TimestampSchema,
  strokeCount: z.number()
    .int('线条数必须是整数')
    .nonnegative('线条数不能为负数')
    .max(10000, '线条数不能超过10000条'),
  isPrivate: z.boolean().optional(),
  hasPassword: z.boolean().optional()
});

/** 聊天消息验证 */
export const ChatMessageSchema = z.object({
  id: z.string()
    .uuid('消息ID必须是有效的UUID格式'),
  userId: UserIdSchema,
  userName: z.string()
    .min(1, '用户名不能为空')
    .max(20, '用户名不能超过20个字符'),
  userColor: ColorSchema,
  content: z.string()
    .min(1, '消息内容不能为空')
    .max(500, '消息内容不能超过500个字符')
    .refine(
      (content) => !/<script[^>]*>.*?<\/script>/gi.test(content),
      '消息内容不能包含脚本标签'
    ),
  timestamp: TimestampSchema
});

// ==================== 批量操作 Schema ====================

/** 批量操作类型枚举 */
export const BatchActionTypeSchema = z.enum([
  'STROKE_START',
  'STROKE_MOVE',
  'STROKE_END',
  'STROKE_TRANSFORM',
  'STROKE_DELETE'
]);

/** 批量操作项验证 */
export const BatchActionSchema = z.object({
  type: BatchActionTypeSchema,
  payload: z.any(), // 根据类型动态验证
  timestamp: TimestampSchema,
  actionId: z.string()
    .uuid('操作ID必须是有效的UUID格式')
});

/** 批量操作请求验证 */
export const BatchActionsRequestSchema = z.object({
  actions: z.array(BatchActionSchema)
    .min(1, '批量操作必须至少包含一个操作')
    .max(50, '批量操作不能超过50个'),
  batchId: z.string()
    .uuid('批次ID必须是有效的UUID格式')
});

/** 批量操作响应验证 */
export const BatchActionsResponseSchema = z.object({
  batchId: z.string()
    .uuid('批次ID必须是有效的UUID格式'),
  results: z.array(z.object({
    actionId: z.string()
      .uuid('操作ID必须是有效的UUID格式'),
    ok: z.boolean(),
    error: z.string()
      .max(500, '错误消息不能超过500个字符')
      .optional(),
    version: z.number()
      .int('版本号必须是整数')
      .nonnegative('版本号不能为负数')
      .optional()
  }))
});

// ==================== 增量同步 Schema ====================

/** 增量操作类型枚举 */
export const IncrementalActionTypeSchema = z.enum(['add', 'delete', 'transform']);

/** 增量操作项验证 */
export const IncrementalActionSchema = z.object({
  type: IncrementalActionTypeSchema,
  strokeId: StrokeIdSchema,
  payload: z.any(), // 根据类型动态验证
  version: z.number()
    .int('版本号必须是整数')
    .nonnegative('版本号不能为负数'),
  timestamp: TimestampSchema,
  userId: UserIdSchema
});

/** 增量同步请求验证 */
export const IncrementalSyncRequestSchema = z.object({
  lastSeenVersion: z.number()
    .int('版本号必须是整数')
    .nonnegative('版本号不能为负数'),
  limit: z.number()
    .int('限制数必须是整数')
    .positive('限制数必须为正数')
    .max(500, '限制数不能超过500')
    .optional()
});

/** 增量同步响应验证 */
export const IncrementalSyncResponseSchema = z.object({
  actions: z.array(IncrementalActionSchema)
    .max(500, '增量操作数不能超过500个'),
  currentVersion: z.number()
    .int('当前版本号必须是整数')
    .nonnegative('当前版本号不能为负数'),
  needsFullSync: z.boolean(),
  fullSyncData: z.object({
    strokes: z.array(StrokePayloadSchema)
      .max(10000, '全量同步线条数不能超过10000条'),
    roomMeta: RoomMetaSchema
  }).optional()
});

// ==================== 冲突解决 Schema ====================

/** 冲突类型枚举 */
export const ConflictTypeSchema = z.enum(['transform', 'delete', 'create']);

/** 冲突响应验证 */
export const ConflictResponseSchema = z.object({
  ok: z.literal(false),
  type: ConflictTypeSchema,
  message: z.string()
    .min(1, '冲突消息不能为空')
    .max(500, '冲突消息不能超过500个字符'),
  currentState: StrokePayloadSchema.optional(),
  clientVersion: z.number()
    .int('客户端版本号必须是整数')
    .nonnegative('客户端版本号不能为负数'),
  serverVersion: z.number()
    .int('服务器版本号必须是整数')
    .nonnegative('服务器版本号不能为负数')
});

/** 成功响应验证 */
export const SuccessResponseSchema = z.object({
  ok: z.literal(true),
  version: z.number()
    .int('版本号必须是整数')
    .nonnegative('版本号不能为负数')
    .optional()
});

/** 操作响应联合类型验证 */
export const OperationResponseSchema = z.union([
  SuccessResponseSchema,
  ConflictResponseSchema
]);

/** 冲突解决策略枚举 */
export const ConflictStrategySchema = z.enum(['override', 'merge', 'cancel']);

/** 冲突解决请求验证 */
export const ConflictResolveRequestSchema = z.object({
  strokeId: StrokeIdSchema,
  strategy: ConflictStrategySchema,
  intent: z.any().optional() // 根据策略动态验证
});

// ==================== WASM 渲染 Schema ====================

/** WASM 渲染模式枚举 */
export const WasmRenderModeSchema = z.enum(['wasm', 'pixi', 'auto']);

/** 渲染性能指标验证 */
export const RenderMetricsSchema = z.object({
  fps: z.number()
    .nonnegative('帧率不能为负数')
    .max(120, '帧率不能超过120'),
  renderTime: z.number()
    .nonnegative('渲染时间不能为负数')
    .max(1000, '渲染时间不能超过1000毫秒'),
  triangulationTime: z.number()
    .nonnegative('三角剖分时间不能为负数')
    .max(500, '三角剖分时间不能超过500毫秒'),
  strokeCount: z.number()
    .int('线条数必须是整数')
    .nonnegative('线条数不能为负数')
    .max(10000, '线条数不能超过10000条'),
  vertexCount: z.number()
    .int('顶点数必须是整数')
    .nonnegative('顶点数不能为负数')
    .max(1000000, '顶点数不能超过100万个')
});

/** WASM 渲染请求验证 */
export const WasmRenderRequestSchema = z.object({
  strokes: z.array(StrokePayloadSchema)
    .max(10000, '渲染线条数不能超过10000条'),
  canvasWidth: z.number()
    .positive('画布宽度必须为正数')
    .max(8000, '画布宽度不能超过8000'),
  canvasHeight: z.number()
    .positive('画布高度必须为正数')
    .max(8000, '画布高度不能超过8000')
});

/** WASM 渲染响应验证 */
export const WasmRenderResponseSchema = z.object({
  vertices: z.any(), // Float32Array
  indices: z.any(), // Uint16Array
  metrics: RenderMetricsSchema
});

// ==================== WebSocket 消息 Schema ====================

/** 消息类型枚举 */
export const MessageTypeSchema = z.enum([
  // 房间消息
  'ROOM_STATE',
  'ROOM_ERROR',
  'ROOM_CREATE',
  'ROOM_JOIN',
  'ROOM_LEAVE',
  'ROOM_LIST',
  'ROOM_ROLE_CHANGE',
  // 笔触消息
  'STROKE_START',
  'STROKE_MOVE',
  'STROKE_END',
  'STROKE_TRANSFORM',
  'STROKE_DELETE',
  'STROKE_CLEAR',
  // 用户消息
  'USER_JOINED',
  'USER_LEFT',
  'USER_COUNT',
  'USER_RENAME',
  'USER_CURSOR',
  // 聊天消息
  'CHAT_MESSAGE',
  'CHAT_HISTORY',
  // 音频消息
  'NOTE_TRIGGER',
  // 冲突处理消息
  'CONFLICT_DETECTED',
  'CONFLICT_RESOLVED'
]);

/** WebSocket 消息验证 - 根据类型动态验证 */
export const WebSocketMessageSchema = z.object({
  type: MessageTypeSchema,
  data: z.any() // 根据类型动态验证
}).refine(
  (msg) => {
    // 根据消息类型验证数据结构
    switch (msg.type) {
      case 'ROOM_STATE':
        return RoomStateSchema.safeParse(msg.data).success;
      case 'ROOM_ERROR':
        return RoomErrorPayloadSchema.safeParse(msg.data).success;
      case 'ROOM_CREATE':
        return RoomCreateResultSchema.safeParse(msg.data).success;
      case 'ROOM_JOIN':
        return RoomStateSchema.safeParse(msg.data).success;
      case 'ROOM_LEAVE':
        return z.object({ userId: UserIdSchema }).safeParse(msg.data).success;
      case 'ROOM_LIST':
        return z.array(RoomListItemSchema).safeParse(msg.data).success;
      case 'ROOM_ROLE_CHANGE':
        return z.object({ 
          userId: UserIdSchema, 
          role: UserRoleSchema 
        }).safeParse(msg.data).success;
      case 'STROKE_START':
        return StrokeStartPayloadSchema.safeParse(msg.data).success;
      case 'STROKE_MOVE':
        return StrokeMovePayloadSchema.safeParse(msg.data).success;
      case 'STROKE_END':
        return StrokeEndPayloadSchema.safeParse(msg.data).success;
      case 'STROKE_TRANSFORM':
        return TransformPayloadSchema.safeParse(msg.data).success;
      case 'STROKE_DELETE':
        return DeleteStrokePayloadSchema.safeParse(msg.data).success;
      case 'STROKE_CLEAR':
        return z.literal(undefined).safeParse(msg.data).success;
      case 'USER_JOINED':
      case 'USER_LEFT':
        return UserProfileSchema.safeParse(msg.data).success;
      case 'USER_COUNT':
        return UserCountPayloadSchema.safeParse(msg.data).success;
      case 'USER_RENAME':
        return UserRenamePayloadSchema.safeParse(msg.data).success;
      case 'USER_CURSOR':
        return CursorPayloadSchema.safeParse(msg.data).success;
      case 'CHAT_MESSAGE':
        return ChatMessageSchema.safeParse(msg.data).success;
      case 'CHAT_HISTORY':
        return z.array(ChatMessageSchema).safeParse(msg.data).success;
      case 'NOTE_TRIGGER':
        return NoteTriggerPayloadSchema.safeParse(msg.data).success;
      case 'CONFLICT_DETECTED':
        return ConflictResponseSchema.safeParse(msg.data).success;
      case 'CONFLICT_RESOLVED':
        return z.object({ 
          strokeId: StrokeIdSchema, 
          strategy: ConflictStrategySchema 
        }).safeParse(msg.data).success;
      default:
        return false;
    }
  },
  {
    message: '消息数据结构与类型不匹配',
    path: ['data']
  }
);

// ==================== HTTP API Schema ====================

/** API 成功响应验证 */
export const ApiSuccessResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) => 
  z.object({
    ok: z.literal(true),
    data: dataSchema
  });

/** API 错误响应验证 */
export const ApiErrorResponseSchema = z.object({
  ok: z.literal(false),
  error: z.string()
    .min(1, '错误消息不能为空')
    .max(500, '错误消息不能超过500个字符'),
  code: z.string()
    .max(50, '错误代码不能超过50个字符')
    .optional()
});

/** API 响应联合类型验证 */
export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.union([
    ApiSuccessResponseSchema(dataSchema),
    ApiErrorResponseSchema
  ]);

// ==================== 安全相关 Schema ====================

/** 签名验证 - HMAC-SHA256 格式 */
export const SignatureSchema = z.string()
  .length(64, '签名必须是64个字符的HEX字符串')
  .regex(/^[0-9a-fA-F]{64}$/, '签名必须是有效的HEX格式');

/** Nonce 验证 - 一次性随机数 */
export const NonceSchema = z.string()
  .length(32, 'Nonce必须是32个字符')
  .regex(/^[0-9a-fA-F]{32}$/, 'Nonce必须是有效的HEX格式');

/** 会话 ID 验证 */
export const SessionIdSchema = z.string()
  .uuid('会话ID必须是有效的UUID格式');

/** 密钥验证 - 64字节HEX格式 */
export const SecretKeySchema = z.string()
  .length(128, '密钥必须是128个字符的HEX字符串')
  .regex(/^[0-9a-fA-F]{128}$/, '密钥必须是有效的HEX格式');

/** 认证请求验证 */
export const AuthRequestSchema = z.object({
  roomId: RoomIdSchema,
  userId: UserIdSchema,
  userName: z.string()
    .min(1, '用户名不能为空')
    .max(20, '用户名不能超过20个字符')
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_]+$/, '用户名只能包含中文、字母、数字和下划线'),
  password: z.string()
    .max(100, '密码不能超过100个字符')
    .optional(),
  timestamp: TimestampSchema,
  nonce: NonceSchema
});

/** 认证响应验证 */
export const AuthResponseSchema = z.object({
  sessionId: SessionIdSchema,
  secretKey: SecretKeySchema,
  user: UserProfileSchema,
  room: RoomStateSchema.optional()
});

/** 角色变更请求验证 */
export const RoleChangeRequestSchema = z.object({
  targetUserId: UserIdSchema,
  newRole: UserRoleSchema,
  timestamp: TimestampSchema
});

/** 踢人请求验证 */
export const KickUserRequestSchema = z.object({
  targetUserId: UserIdSchema,
  reason: z.string()
    .max(200, '踢人原因不能超过200个字符')
    .optional(),
  timestamp: TimestampSchema
});

// ==================== 导出所有 Schema ====================

export const ValidationSchemas = {
  // 基础类型
  BrushId: BrushIdSchema,
  StrokeShape: StrokeShapeSchema,
  HarmonyMode: HarmonyModeSchema,
  UserRole: UserRoleSchema,
  InstrumentType: InstrumentTypeSchema,
  NoteDuration: NoteDurationSchema,
  RoomId: RoomIdSchema,
  UserId: UserIdSchema,
  StrokeId: StrokeIdSchema,
  Timestamp: TimestampSchema,
  Point: PointSchema,
  Color: ColorSchema,
  
  // 复合类型
  UserProfile: UserProfileSchema,
  StrokePayload: StrokePayloadSchema,
  TransformPayload: TransformPayloadSchema,
  StrokeStartPayload: StrokeStartPayloadSchema,
  StrokeMovePayload: StrokeMovePayloadSchema,
  StrokeEndPayload: StrokeEndPayloadSchema,
  NoteTriggerPayload: NoteTriggerPayloadSchema,
  RoomMeta: RoomMetaSchema,
  RoomState: RoomStateSchema,
  RoomJoinPayload: RoomJoinPayloadSchema,
  RoomCreateResult: RoomCreateResultSchema,
  RoomErrorPayload: RoomErrorPayloadSchema,
  UserCountPayload: UserCountPayloadSchema,
  DeleteStrokePayload: DeleteStrokePayloadSchema,
  CursorPayload: CursorPayloadSchema,
  UserRenamePayload: UserRenamePayloadSchema,
  RoomListItem: RoomListItemSchema,
  ChatMessage: ChatMessageSchema,
  
  // 批量操作
  BatchActionType: BatchActionTypeSchema,
  BatchAction: BatchActionSchema,
  BatchActionsRequest: BatchActionsRequestSchema,
  BatchActionsResponse: BatchActionsResponseSchema,
  
  // 增量同步
  IncrementalActionType: IncrementalActionTypeSchema,
  IncrementalAction: IncrementalActionSchema,
  IncrementalSyncRequest: IncrementalSyncRequestSchema,
  IncrementalSyncResponse: IncrementalSyncResponseSchema,
  
  // 冲突解决
  ConflictType: ConflictTypeSchema,
  ConflictResponse: ConflictResponseSchema,
  SuccessResponse: SuccessResponseSchema,
  OperationResponse: OperationResponseSchema,
  ConflictStrategy: ConflictStrategySchema,
  ConflictResolveRequest: ConflictResolveRequestSchema,
  
  // WASM 渲染
  WasmRenderMode: WasmRenderModeSchema,
  RenderMetrics: RenderMetricsSchema,
  WasmRenderRequest: WasmRenderRequestSchema,
  WasmRenderResponse: WasmRenderResponseSchema,
  
  // WebSocket 消息
  MessageType: MessageTypeSchema,
  WebSocketMessage: WebSocketMessageSchema,
  
  // 安全相关
  Signature: SignatureSchema,
  Nonce: NonceSchema,
  SessionId: SessionIdSchema,
  SecretKey: SecretKeySchema,
  AuthRequest: AuthRequestSchema,
  AuthResponse: AuthResponseSchema,
  RoleChangeRequest: RoleChangeRequestSchema,
  KickUserRequest: KickUserRequestSchema
};

// ==================== 验证工具函数 ====================

/**
 * 验证 WebSocket 消息
 * @param message 待验证的消息
 * @returns 验证结果
 */
export function validateWebSocketMessage(message: unknown) {
  return WebSocketMessageSchema.safeParse(message);
}

/**
 * 验证并解析 WebSocket 消息
 * @param message 待验证的消息
 * @returns 解析后的消息数据
 * @throws 验证失败时抛出错误
 */
export function parseWebSocketMessage(message: unknown) {
  const result = WebSocketMessageSchema.safeParse(message);
  if (!result.success) {
    throw new Error(`消息验证失败: ${result.error.message}`);
  }
  return result.data;
}

/**
 * 验证批量操作请求
 * @param request 待验证的请求
 * @returns 验证结果
 */
export function validateBatchActionsRequest(request: unknown) {
  return BatchActionsRequestSchema.safeParse(request);
}

/**
 * 验证增量同步请求
 * @param request 待验证的请求
 * @returns 验证结果
 */
export function validateIncrementalSyncRequest(request: unknown) {
  return IncrementalSyncRequestSchema.safeParse(request);
}

/**
 * 验证认证请求
 * @param request 待验证的请求
 * @returns 验证结果
 */
export function validateAuthRequest(request: unknown) {
  return AuthRequestSchema.safeParse(request);
}

/**
 * 创建自定义错误消息
 * @param error Zod 验证错误
 * @returns 格式化的错误消息
 */
export function formatValidationError(error: z.ZodError): string {
  return error.errors
    .map((err) => `${err.path.join('.')}: ${err.message}`)
    .join('; ');
}

// 导出类型供其他模块使用
export type { ZodError } from 'zod';

// 导出验证结果类型
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  data?: unknown;
}

// 导出验证错误类型
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}