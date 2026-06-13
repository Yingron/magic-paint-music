[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/collaboration/collabClient](../README.md) / CollabClient

# Class: CollabClient

Defined in: client/src/collaboration/collabClient.ts:79

## Constructors

### Constructor

> **new CollabClient**(): `CollabClient`

#### Returns

`CollabClient`

## Accessors

### connected

#### Get Signature

> **get** **connected**(): `boolean`

Defined in: client/src/collaboration/collabClient.ts:271

##### Returns

`boolean`

***

### isPainter

#### Get Signature

> **get** **isPainter**(): `boolean`

Defined in: client/src/collaboration/collabClient.ts:279

##### Returns

`boolean`

***

### user

#### Get Signature

> **get** **user**(): [`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md) \| `null`

Defined in: client/src/collaboration/collabClient.ts:275

##### Returns

[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md) \| `null`

## Methods

### connect()

> **connect**(`url`, `handlers?`): `void`

Defined in: client/src/collaboration/collabClient.ts:96

#### Parameters

##### url

`string`

##### handlers?

[`CollabHandlers`](../interfaces/CollabHandlers.md) = `{}`

#### Returns

`void`

***

### createRoom()

> **createRoom**(`options?`): `Promise`\<[`RoomCreateResult`](../../../../../shared/protocol/interfaces/RoomCreateResult.md)\>

Defined in: client/src/collaboration/collabClient.ts:283

#### Parameters

##### options?

[`CreateRoomOptions`](../interfaces/CreateRoomOptions.md) = `{}`

#### Returns

`Promise`\<[`RoomCreateResult`](../../../../../shared/protocol/interfaces/RoomCreateResult.md)\>

***

### disconnect()

> **disconnect**(): `void`

Defined in: client/src/collaboration/collabClient.ts:264

#### Returns

`void`

***

### emitClear()

> **emitClear**(): `void`

Defined in: client/src/collaboration/collabClient.ts:494

#### Returns

`void`

***

### emitCursorMove()

> **emitCursorMove**(`x`, `y`): `void`

Defined in: client/src/collaboration/collabClient.ts:528

发送光标位置

#### Parameters

##### x

`number`

##### y

`number`

#### Returns

`void`

***

### emitStrokeDelete()

> **emitStrokeDelete**(`strokeId`): `Promise`\<[`StrokePayload`](../../../canvas/strokeCore/interfaces/StrokePayload.md) \| `null`\>

Defined in: client/src/collaboration/collabClient.ts:500

发送删除线条消息

#### Parameters

##### strokeId

`string`

#### Returns

`Promise`\<[`StrokePayload`](../../../canvas/strokeCore/interfaces/StrokePayload.md) \| `null`\>

***

### emitStrokeEnd()

> **emitStrokeEnd**(`payload`): `void`

Defined in: client/src/collaboration/collabClient.ts:448

#### Parameters

##### payload

[`StrokeEndPayload`](../../../../../shared/protocol/interfaces/StrokeEndPayload.md)

#### Returns

`void`

***

### emitStrokeMove()

> **emitStrokeMove**(`payload`): `void`

Defined in: client/src/collaboration/collabClient.ts:408

#### Parameters

##### payload

[`StrokeMovePayload`](../../../../../shared/protocol/interfaces/StrokeMovePayload.md)

#### Returns

`void`

***

### emitStrokeStart()

> **emitStrokeStart**(`payload`): `void`

Defined in: client/src/collaboration/collabClient.ts:403

#### Parameters

##### payload

[`StrokeStartPayload`](../../../../../shared/protocol/interfaces/StrokeStartPayload.md)

#### Returns

`void`

***

### emitTransform()

> **emitTransform**(`payload`): `Promise`\<\{ `conflict?`: [`ConflictResponse`](../../../../../shared/protocol/interfaces/ConflictResponse.md); `ok`: `boolean`; `version?`: `number`; \}\>

Defined in: client/src/collaboration/collabClient.ts:453

#### Parameters

##### payload

[`TransformPayload`](../../../../../shared/protocol/interfaces/TransformPayload.md)

#### Returns

`Promise`\<\{ `conflict?`: [`ConflictResponse`](../../../../../shared/protocol/interfaces/ConflictResponse.md); `ok`: `boolean`; `version?`: `number`; \}\>

***

### getRoomList()

> **getRoomList**(): `Promise`\<[`RoomListItem`](../../../../../shared/protocol/interfaces/RoomListItem.md)[]\>

Defined in: client/src/collaboration/collabClient.ts:381

获取房间列表

#### Returns

`Promise`\<[`RoomListItem`](../../../../../shared/protocol/interfaces/RoomListItem.md)[]\>

***

### joinRoom()

> **joinRoom**(`roomId`, `options?`): `Promise`\<[`RoomState`](../../../../../shared/protocol/interfaces/RoomState.md)\>

Defined in: client/src/collaboration/collabClient.ts:309

#### Parameters

##### roomId

`string`

##### options?

[`JoinRoomOptions`](../interfaces/JoinRoomOptions.md) = `{}`

#### Returns

`Promise`\<[`RoomState`](../../../../../shared/protocol/interfaces/RoomState.md)\>

***

### renameUser()

> **renameUser**(`name`): `Promise`\<[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md)\>

Defined in: client/src/collaboration/collabClient.ts:359

#### Parameters

##### name

`string`

#### Returns

`Promise`\<[`UserProfile`](../../../../../shared/protocol/interfaces/UserProfile.md)\>

***

### requestChatHistory()

> **requestChatHistory**(): `void`

Defined in: client/src/collaboration/collabClient.ts:556

获取聊天历史

#### Returns

`void`

***

### sendBatchedStrokeMoves()

> **sendBatchedStrokeMoves**(): `void`

Defined in: client/src/collaboration/collabClient.ts:425

批量发送合并后的笔触移动消息

#### Returns

`void`

***

### sendChatMessage()

> **sendChatMessage**(`content`): `void`

Defined in: client/src/collaboration/collabClient.ts:540

发送聊天消息

#### Parameters

##### content

`string`

#### Returns

`void`

***

### switchRole()

> **switchRole**(`newRole`): `Promise`\<`void`\>

Defined in: client/src/collaboration/collabClient.ts:336

切换用户角色

#### Parameters

##### newRole

[`UserRole`](../../../../../shared/protocol/type-aliases/UserRole.md)

#### Returns

`Promise`\<`void`\>
