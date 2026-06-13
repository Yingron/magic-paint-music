/** Socket.IO 事件名 — 前后端必须保持一致 */

export const SocketEvents = {
  // 房间
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_STATE: 'room:state',
  ROOM_ERROR: 'room:error',
  ROOM_LIST: 'room:list',
  ROOM_RECONNECT: 'room:reconnect',  // 断线重连
  ROOM_ROLE_CHANGE: 'room:role_change',  // 角色切换

  // 用户
  USER_JOINED: 'user:joined',
  USER_LEFT: 'user:left',
  USER_RENAMED: 'user:renamed',
  USER_CURSOR: 'user:cursor',

  // 笔触
  STROKE_START: 'stroke:start',
  STROKE_MOVE: 'stroke:move',
  STROKE_END: 'stroke:end',
  STROKE_TRANSFORM: 'stroke:transform',
  STROKE_DELETE: 'stroke:delete',
  STROKE_CLEAR: 'stroke:clear',

  // 音频（可选同步）
  NOTE_TRIGGER: 'note:trigger',

  // 聊天
  CHAT_MESSAGE: 'chat:message',
  CHAT_HISTORY: 'chat:history',

  // 冲突处理
  CONFLICT_DETECTED: 'conflict:detected',
  CONFLICT_RESOLVED: 'conflict:resolved',

  // 批量操作
  BATCH_ACTIONS: 'batch:actions',
  BATCH_ACK: 'batch:ack',

  // 增量同步
  INCREMENTAL_SYNC: 'incremental:sync',
  INCREMENTAL_SYNC_RESPONSE: 'incremental:sync:response',
} as const;

export type SocketEventName =
  (typeof SocketEvents)[keyof typeof SocketEvents];
