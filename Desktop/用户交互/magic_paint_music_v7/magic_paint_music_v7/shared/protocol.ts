/** 协作协议 DTO — 前后端共享 */

// ==================== 基础类型 ====================

/** 画笔 ID */
export type BrushId = 'blue' | 'orange' | 'green' | 'red' | 'purple' | 'cyan' | 'yellow';

/** 笔画形状 */
export type StrokeShape = 'circle' | 'line' | 'dot' | 'free';

/** 和声模式 */
export type HarmonyMode = 'pentatonic' | 'major' | 'minor' | 'wholetone' | 'blues' | 'japanese' | 'free' | 'custom';

/** 用户角色 */
export type UserRole = 'painter' | 'spectator' | 'admin';

/** 冲突解决策略 */
export type ConflictStrategy = 'server_priority' | 'client_priority' | 'merge' | 'manual' | 'cancel';

/** 乐器类型 */
export type InstrumentType = 'piano' | 'guitar' | 'drums' | 'bass' | 'lead' | 'pad' | 'percussion';

/** 音符时值 */
export type NoteDuration = '16n' | '8n' | '4n' | '2n' | '1n';

/** 时间点 */
export interface TimedPoint {
  /** X 坐标 */
  x: number;
  /** Y 坐标 */
  y: number;
  /** 时间戳（毫秒） */
  t: number;
  /** 压力值（0-1），可选 */
  pressure?: number;
}

export interface UserProfile {
  id: string;
  name: string;
  color: string;
  /** 用户角色：画家或观众 */
  role?: UserRole;
}

export interface StrokePayload {
  id: string;
  userId: string;
  brushId: BrushId;
  shape: StrokeShape;
  localPoints: TimedPoint[];
  worldX: number;
  worldY: number;
  rotation: number;
  stretchFactor: number;
  pathLength: number;
  avgSpeed: number;
  strokeWidth: number;
  zIndex: number;
  createdAt: number;
  notes: string[];
  pathDirectionSemitones: number;
  /** 版本信息（用于冲突检测） */
  version?: VersionInfo;
}

export interface TransformPayload {
  strokeId: string;
  worldX: number;
  worldY: number;
  rotation: number;
  stretchFactor: number;
  shape: StrokeShape;
  timestamp: number;
  /** 客户端当前的版本号（用于冲突检测） */
  version?: number;
}

export interface StrokeStartPayload {
  strokeId: string;
  userId: string;
  brushId: BrushId;
  strokeWidth: number;
  point: TimedPoint;
  timestamp: number;
}

export interface StrokeMovePayload {
  strokeId: string;
  userId: string;
  points: TimedPoint[];
  timestamp: number;
  /** Delta 编码压缩后的数据 */
  compressed?: number[];
}

export interface StrokeEndPayload {
  stroke: StrokePayload;
  timestamp: number;
}

export interface NoteTriggerPayload {
  userId: string;
  midi: number;
  velocity: number;
  duration: number;
  pan?: number;
}

export interface RoomMeta {
  width: number;
  height: number;
  backgroundColor: string;
  /** 默认冲突解决策略 */
  conflictStrategy?: ConflictStrategy;
  /** 是否允许用户自定义冲突策略 */
  allowUserConflictStrategy?: boolean;
}

export interface RoomState {
  roomId: string;
  meta: RoomMeta;
  users: UserProfile[];
  strokes: StrokePayload[];
}

export interface RoomJoinPayload {
  roomId: string;
  userName?: string;
}

export interface RoomCreateResult {
  roomId: string;
  user: UserProfile;
}

export interface RoomErrorPayload {
  message: string;
}

export interface UserCountPayload {
  count: number;
}

/** 删除线条消息 */
export interface DeleteStrokePayload {
  strokeId: string;
  userId: string;
  timestamp: number;
  /** 版本号（用于冲突检测） */
  version?: number;
}

// ==================== 冲突解决相关类型 ====================

/** 版本向量 - 用于冲突检测 */
export interface VersionInfo {
  /** 版本号（每次修改 +1） */
  version: number;
  /** 最后修改者 ID */
  lastModifiedBy: string;
  /** 最后修改时间戳 */
  lastModifiedAt: number;
}

/** 冲突类型 */
export type ConflictType = 'transform' | 'delete' | 'create';

/** 冲突响应 */
export interface ConflictResponse {
  ok: false;
  type: ConflictType;
  message: string;
  /** 当前服务器端的最新状态 */
  currentState?: StrokePayload;
  /** 客户端发送的版本号 */
  clientVersion: number;
  /** 服务器端的最新版本号 */
  serverVersion: number;
}

/** 成功响应 */
export interface SuccessResponse {
  ok: true;
  /** 更新后的版本号 */
  version?: number;
}

/** 操作响应联合类型 */
export type OperationResponse = SuccessResponse | ConflictResponse;

/** 冲突解决策略（用于解决请求） */
export type ConflictResolutionStrategy = 'override' | 'merge' | 'cancel';

/** 冲突解决请求 */
export interface ConflictResolveRequest {
  strokeId: string;
  strategy: ConflictResolutionStrategy;
  /** 用户意图的变换（用于合并策略） */
  intent?: Partial<TransformPayload>;
}

/** 光标位置消息 */
export interface CursorPayload {
  userId: string;
  x: number;
  y: number;
  timestamp: number;
}

export interface UserRenamePayload {
  userId: string;
  name: string;
}

/** 房间列表项 */
export interface RoomListItem {
  roomId: string;
  userCount: number;
  maxUsers: number;
  createdAt: number;
  strokeCount: number;
}

/** 历史操作类型 */
export type HistoryActionType = 'stroke_add' | 'stroke_delete' | 'stroke_transform';

export interface HistoryAction {
  type: HistoryActionType;
  userId: string;
  timestamp: number;
  /** stroke_add 时存储完整线条数据 */
  stroke?: StrokePayload;
  /** stroke_delete 时存储被删除的线条数据（用于撤销恢复） */
  deletedStroke?: StrokePayload;
  /** stroke_transform 时存储变换前后的数据 */
  strokeId?: string;
  before?: Partial<StrokePayload>;
  after?: Partial<StrokePayload>;
}

/** @deprecated 旧事件兼容 */
export type StrokeData = StrokePayload;

// ==================== 协作增强功能 ====================

/** 房间列表项（扩展） */
export interface RoomListItem {
  roomId: string;
  userCount: number;
  maxUsers: number;
  createdAt: number;
  strokeCount: number;
  /** 是否私密房间 */
  isPrivate?: boolean;
  /** 是否有密码保护 */
  hasPassword?: boolean;
}

/** 聊天消息 */
export interface ChatMessage {
  id: string;
  userId: string;
  userName: string;
  userColor: string;
  content: string;
  timestamp: number;
}

/** 房间元数据（扩展） */
export interface RoomMeta {
  width: number;
  height: number;
  backgroundColor: string;
  /** 房主ID */
  ownerId?: string;
  /** 是否私密 */
  isPrivate?: boolean;
}

/** 房间信息 */
export interface RoomInfo {
  roomId: string;
  meta: RoomMeta;
  userCount: number;
  maxUsers: number;
  createdAt: number;
}

/** 用户信息 */
export interface UserInfo {
  id: string;
  name: string;
  color: string;
  role?: UserRole;
}

// ==================== WebSocket 消息联合类型 ====================

/** WebSocket 消息类型 */
export type WebSocketMessage =
  // 房间消息
  | { type: 'ROOM_STATE'; data: RoomState }
  | { type: 'ROOM_ERROR'; data: { message: string } }
  | { type: 'ROOM_CREATE'; data: { roomId: string; user: UserProfile } }
  | { type: 'ROOM_JOIN'; data: RoomState }
  | { type: 'ROOM_LEAVE'; data: { userId: string } }
  | { type: 'ROOM_LIST'; data: RoomListItem[] }
  | { type: 'ROOM_ROLE_CHANGE'; data: { userId: string; role: UserRole } }
  // 笔触消息
  | { type: 'STROKE_START'; data: StrokeStartPayload }
  | { type: 'STROKE_MOVE'; data: StrokeMovePayload }
  | { type: 'STROKE_END'; data: StrokeEndPayload }
  | { type: 'STROKE_TRANSFORM'; data: TransformPayload }
  | { type: 'STROKE_DELETE'; data: DeleteStrokePayload }
  | { type: 'STROKE_CLEAR' }
  // 用户消息
  | { type: 'USER_JOINED'; data: UserProfile }
  | { type: 'USER_LEFT'; data: UserProfile }
  | { type: 'USER_COUNT'; data: { count: number } }
  | { type: 'USER_RENAME'; data: UserRenamePayload }
  | { type: 'USER_CURSOR'; data: CursorPayload }
  // 聊天消息
  | { type: 'CHAT_MESSAGE'; data: ChatMessage }
  | { type: 'CHAT_HISTORY'; data: ChatMessage[] }
  // 音频消息
  | { type: 'NOTE_TRIGGER'; data: NoteTriggerPayload }
  // 冲突处理消息
  | { type: 'CONFLICT_DETECTED'; data: ConflictResponse }
  | { type: 'CONFLICT_RESOLVED'; data: { strokeId: string; strategy: ConflictResolutionStrategy } };


/** 消息类型提取工具 */
export type MessageType = WebSocketMessage['type'];

/** 根据消息类型获取载荷类型 */
export type MessagePayload<T extends MessageType> = 
  WebSocketMessage extends { type: T; data: infer P } ? P : never;

// ==================== 类型工具 ====================

/** 只读类型 */
export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

/** 部分必选类型 */
export type PartialRequired<T, K extends keyof T> = Partial<T> & Required<Pick<T, K>>;

/** 可选字段变为必选，其他字段可选 */
export type AtLeast<T, K extends keyof T> = Partial<T> & Pick<T, K>;

// ==================== API 响应类型 ====================

/** API 成功响应 */
export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
}

/** API 错误响应 */
export interface ApiErrorResponse {
  ok: false;
  error: string;
  code?: string;
}

/** API 响应联合类型 */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ==================== 批量操作协议 ====================

/** 批量操作类型 */
export type BatchActionType = 'STROKE_START' | 'STROKE_MOVE' | 'STROKE_END' | 'STROKE_TRANSFORM' | 'STROKE_DELETE';

/** 批量操作项 */
export interface BatchAction {
  /** 操作类型 */
  type: BatchActionType;
  /** 操作载荷（根据类型不同而不同） */
  payload: StrokeStartPayload | StrokeMovePayload | StrokeEndPayload | TransformPayload | DeleteStrokePayload;
  /** 操作时间戳 */
  timestamp: number;
  /** 操作ID（用于去重和幂等性） */
  actionId: string;
}

/** 批量操作请求 */
export interface BatchActionsRequest {
  /** 批量操作列表 */
  actions: BatchAction[];
  /** 批次ID（用于追踪） */
  batchId: string;
}

/** 批量操作响应 */
export interface BatchActionsResponse {
  /** 批次ID */
  batchId: string;
  /** 每个操作的结果 */
  results: Array<{
    actionId: string;
    ok: boolean;
    error?: string;
    version?: number;
  }>;
}

/** 批量操作配置 */
export interface BatchConfig {
  /** 批量提交间隔（毫秒），默认30ms */
  flushInterval: number;
  /** 单次批量最大操作数，默认50 */
  maxBatchSize: number;
  /** 重试次数，默认3 */
  maxRetries: number;
  /** 是否启用本地持久化，默认true */
  enablePersistence: boolean;
}

// ==================== 增量同步协议 ====================

/** 操作类型（用于增量同步） */
export type IncrementalActionType = 'add' | 'delete' | 'transform';

/** 增量操作项 */
export interface IncrementalAction {
  /** 操作类型 */
  type: IncrementalActionType;
  /** 线条ID */
  strokeId: string;
  /** 操作载荷 */
  payload?: StrokePayload | Partial<StrokePayload>;
  /** 操作版本号 */
  version: number;
  /** 操作时间戳 */
  timestamp: number;
  /** 操作用户ID */
  userId: string;
}

/** 增量同步请求 */
export interface IncrementalSyncRequest {
  /** 客户端最后看到的版本号 */
  lastSeenVersion: number;
  /** 请求的增量操作数量限制 */
  limit?: number;
}

/** 增量同步响应 */
export interface IncrementalSyncResponse {
  /** 增量操作列表 */
  actions: IncrementalAction[];
  /** 服务器当前版本号 */
  currentVersion: number;
  /** 是否需要全量同步（版本差距过大） */
  needsFullSync: boolean;
  /** 全量同步数据（当needsFullSync为true时提供） */
  fullSyncData?: {
    strokes: StrokePayload[];
    roomMeta: RoomMeta;
  };
}

/** 增量同步配置 */
export interface IncrementalSyncConfig {
  /** 版本差距阈值，超过此值回退到全量同步，默认100 */
  versionGapThreshold: number;
  /** 环形缓冲区大小，默认500 */
  ringBufferSize: number;
  /** 操作过期时间（毫秒），默认1小时 */
  actionExpiryTime: number;
}

// ==================== WebAssembly 渲染协议 ====================

/** WASM 渲染模式 */
export type WasmRenderMode = 'wasm' | 'pixi' | 'auto';

/** WASM 渲染配置 */
export interface WasmRenderConfig {
  /** 渲染模式 */
  mode: WasmRenderMode;
  /** 是否启用性能监控 */
  enableProfiling: boolean;
  /** 三角剖分库类型 */
  triangulationLibrary: 'earcut' | 'lyon';
}

/** 渲染性能指标 */
export interface RenderMetrics {
  /** 帧率 */
  fps: number;
  /** 渲染时间（毫秒） */
  renderTime: number;
  /** 三角剖分时间（毫秒） */
  triangulationTime: number;
  /** 渲染的线条数量 */
  strokeCount: number;
  /** 渲染的顶点数量 */
  vertexCount: number;
}

/** WASM 渲染请求 */
export interface WasmRenderRequest {
  /** 线条数据 */
  strokes: StrokePayload[];
  /** 画布宽度 */
  canvasWidth: number;
  /** 画布高度 */
  canvasHeight: number;
}

/** WASM 渲染响应 */
export interface WasmRenderResponse {
  /** 顶点数组 */
  vertices: Float32Array;
  /** 索引数组 */
  indices: Uint16Array;
  /** 渲染指标 */
  metrics: RenderMetrics;
}
