[**魔法涂鸦交响团 API 文档**](../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../modules.md) / [shared/protocol](../README.md) / ConflictResponse

# Interface: ConflictResponse

Defined in: shared/protocol.ts:163

冲突响应

## Properties

### clientVersion

> **clientVersion**: `number`

Defined in: shared/protocol.ts:170

客户端发送的版本号

***

### currentState?

> `optional` **currentState?**: [`StrokePayload`](StrokePayload.md)

Defined in: shared/protocol.ts:168

当前服务器端的最新状态

***

### message

> **message**: `string`

Defined in: shared/protocol.ts:166

***

### ok

> **ok**: `false`

Defined in: shared/protocol.ts:164

***

### serverVersion

> **serverVersion**: `number`

Defined in: shared/protocol.ts:172

服务器端的最新版本号

***

### type

> **type**: [`ConflictType`](../type-aliases/ConflictType.md)

Defined in: shared/protocol.ts:165
