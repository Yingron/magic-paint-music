[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/collaboration/collabClient](../README.md) / CollabHandlers

# Interface: CollabHandlers

Defined in: client/src/collaboration/collabClient.ts:33

## Properties

### onChatHistory?

> `optional` **onChatHistory?**: (`messages`) => `void`

Defined in: client/src/collaboration/collabClient.ts:55

聊天历史回调

#### Parameters

##### messages

[`ChatMessage`](../../../../../shared/protocol/interfaces/ChatMessage.md)[]

#### Returns

`void`

***

### onChatMessage?

> `optional` **onChatMessage?**: (`message`) => `void`

Defined in: client/src/collaboration/collabClient.ts:53

聊天消息回调

#### Parameters

##### message

[`ChatMessage`](../../../../../shared/protocol/interfaces/ChatMessage.md)

#### Returns

`void`

***

### onConflictDetected?

> `optional` **onConflictDetected?**: (`conflict`) => `void`

Defined in: client/src/collaboration/collabClient.ts:63

冲突检测回调

#### Parameters

##### conflict

[`ConflictResponse`](../../../../../shared/protocol/interfaces/ConflictResponse.md)

#### Returns

`void`

***

### onConnect?

> `optional` **onConnect?**: () => `void`

Defined in: client/src/collaboration/collabClient.ts:44

#### Returns

`void`

***

### onCursorMove?

> `optional` **onCursorMove?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:49

光标位置回调

#### Parameters

##### payload

[`CursorPayload`](../../../../../shared/protocol/interfaces/CursorPayload.md) & `object`

#### Returns

`void`

***

### onDisconnect?

> `optional` **onDisconnect?**: () => `void`

Defined in: client/src/collaboration/collabClient.ts:45

#### Returns

`void`

***

### onReconnect?

> `optional` **onReconnect?**: (`roomId`) => `void`

Defined in: client/src/collaboration/collabClient.ts:59

重新连接成功回调

#### Parameters

##### roomId

`string`

#### Returns

`void`

***

### onReconnecting?

> `optional` **onReconnecting?**: (`attempt`, `maxAttempts`) => `void`

Defined in: client/src/collaboration/collabClient.ts:61

断开连接回调（用于显示重连提示）

#### Parameters

##### attempt

`number`

##### maxAttempts

`number`

#### Returns

`void`

***

### onRoleChange?

> `optional` **onRoleChange?**: (`userId`, `newRole`) => `void`

Defined in: client/src/collaboration/collabClient.ts:57

角色变化回调

#### Parameters

##### userId

`string`

##### newRole

[`UserRole`](../../../../../shared/protocol/type-aliases/UserRole.md)

#### Returns

`void`

***

### onRoomError?

> `optional` **onRoomError?**: (`message`) => `void`

Defined in: client/src/collaboration/collabClient.ts:35

#### Parameters

##### message

`string`

#### Returns

`void`

***

### onRoomState?

> `optional` **onRoomState?**: (`state`) => `void`

Defined in: client/src/collaboration/collabClient.ts:34

#### Parameters

##### state

[`RoomState`](../../../../../shared/protocol/interfaces/RoomState.md)

#### Returns

`void`

***

### onStrokeClear?

> `optional` **onStrokeClear?**: () => `void`

Defined in: client/src/collaboration/collabClient.ts:43

#### Returns

`void`

***

### onStrokeDelete?

> `optional` **onStrokeDelete?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:47

删除线条回调

#### Parameters

##### payload

[`DeleteStrokePayload`](../../../../../shared/protocol/interfaces/DeleteStrokePayload.md)

#### Returns

`void`

***

### onStrokeEnd?

> `optional` **onStrokeEnd?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:38

#### Parameters

##### payload

[`StrokeEndPayload`](../../../../../shared/protocol/interfaces/StrokeEndPayload.md)

#### Returns

`void`

***

### onStrokeMove?

> `optional` **onStrokeMove?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:37

#### Parameters

##### payload

[`StrokeMovePayload`](../../../../../shared/protocol/interfaces/StrokeMovePayload.md)

#### Returns

`void`

***

### onStrokeStart?

> `optional` **onStrokeStart?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:36

#### Parameters

##### payload

[`StrokeStartPayload`](../../../../../shared/protocol/interfaces/StrokeStartPayload.md)

#### Returns

`void`

***

### onTransform?

> `optional` **onTransform?**: (`payload`) => `void`

Defined in: client/src/collaboration/collabClient.ts:39

#### Parameters

##### payload

[`TransformPayload`](../../../../../shared/protocol/interfaces/TransformPayload.md)

#### Returns

`void`

***

### onUserCount?

> `optional` **onUserCount?**: (`count`) => `void`

Defined in: client/src/collaboration/collabClient.ts:42

#### Parameters

##### count

`number`

#### Returns

`void`

***

### onUserJoined?

> `optional` **onUserJoined?**: (`user`) => `void`

Defined in: client/src/collaboration/collabClient.ts:40

#### Parameters

##### user

[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md)

#### Returns

`void`

***

### onUserLeft?

> `optional` **onUserLeft?**: (`user`) => `void`

Defined in: client/src/collaboration/collabClient.ts:41

#### Parameters

##### user

[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md)

#### Returns

`void`

***

### onUserRenamed?

> `optional` **onUserRenamed?**: (`user`) => `void`

Defined in: client/src/collaboration/collabClient.ts:51

用户改名回调

#### Parameters

##### user

[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md)

#### Returns

`void`
