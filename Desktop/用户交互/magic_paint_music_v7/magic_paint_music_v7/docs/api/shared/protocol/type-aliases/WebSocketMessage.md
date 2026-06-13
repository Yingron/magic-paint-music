[**魔法涂鸦交响团 API 文档**](../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../modules.md) / [shared/protocol](../README.md) / WebSocketMessage

# Type Alias: WebSocketMessage

> **WebSocketMessage** = \{ `data`: [`RoomState`](../interfaces/RoomState.md); `type`: `"ROOM_STATE"`; \} \| \{ `data`: \{ `message`: `string`; \}; `type`: `"ROOM_ERROR"`; \} \| \{ `data`: \{ `roomId`: `string`; `user`: [`UserProfile`](../interfaces/UserProfile.md); \}; `type`: `"ROOM_CREATE"`; \} \| \{ `data`: [`RoomState`](../interfaces/RoomState.md); `type`: `"ROOM_JOIN"`; \} \| \{ `data`: \{ `userId`: `string`; \}; `type`: `"ROOM_LEAVE"`; \} \| \{ `data`: [`RoomListItem`](../interfaces/RoomListItem.md)[]; `type`: `"ROOM_LIST"`; \} \| \{ `data`: \{ `role`: [`UserRole`](UserRole.md); `userId`: `string`; \}; `type`: `"ROOM_ROLE_CHANGE"`; \} \| \{ `data`: [`StrokeStartPayload`](../interfaces/StrokeStartPayload.md); `type`: `"STROKE_START"`; \} \| \{ `data`: [`StrokeMovePayload`](../interfaces/StrokeMovePayload.md); `type`: `"STROKE_MOVE"`; \} \| \{ `data`: [`StrokeEndPayload`](../interfaces/StrokeEndPayload.md); `type`: `"STROKE_END"`; \} \| \{ `data`: [`TransformPayload`](../interfaces/TransformPayload.md); `type`: `"STROKE_TRANSFORM"`; \} \| \{ `data`: [`DeleteStrokePayload`](../interfaces/DeleteStrokePayload.md); `type`: `"STROKE_DELETE"`; \} \| \{ `type`: `"STROKE_CLEAR"`; \} \| \{ `data`: [`UserProfile`](../interfaces/UserProfile.md); `type`: `"USER_JOINED"`; \} \| \{ `data`: [`UserProfile`](../interfaces/UserProfile.md); `type`: `"USER_LEFT"`; \} \| \{ `data`: \{ `count`: `number`; \}; `type`: `"USER_COUNT"`; \} \| \{ `data`: [`UserRenamePayload`](../interfaces/UserRenamePayload.md); `type`: `"USER_RENAME"`; \} \| \{ `data`: [`CursorPayload`](../interfaces/CursorPayload.md); `type`: `"USER_CURSOR"`; \} \| \{ `data`: [`ChatMessage`](../interfaces/ChatMessage.md); `type`: `"CHAT_MESSAGE"`; \} \| \{ `data`: [`ChatMessage`](../interfaces/ChatMessage.md)[]; `type`: `"CHAT_HISTORY"`; \} \| \{ `data`: [`NoteTriggerPayload`](../interfaces/NoteTriggerPayload.md); `type`: `"NOTE_TRIGGER"`; \} \| \{ `data`: [`ConflictResponse`](../interfaces/ConflictResponse.md); `type`: `"CONFLICT_DETECTED"`; \} \| \{ `data`: \{ `strategy`: [`ConflictStrategy`](ConflictStrategy.md); `strokeId`: `string`; \}; `type`: `"CONFLICT_RESOLVED"`; \}

Defined in: shared/protocol.ts:294

WebSocket 消息类型
