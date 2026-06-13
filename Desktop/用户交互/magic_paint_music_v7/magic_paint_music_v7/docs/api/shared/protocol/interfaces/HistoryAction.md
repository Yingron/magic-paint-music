[**魔法涂鸦交响团 API 文档**](../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../modules.md) / [shared/protocol](../README.md) / HistoryAction

# Interface: HistoryAction

Defined in: shared/protocol.ts:221

## Properties

### after?

> `optional` **after?**: `Partial`\<[`StrokePayload`](StrokePayload.md)\>

Defined in: shared/protocol.ts:232

***

### before?

> `optional` **before?**: `Partial`\<[`StrokePayload`](StrokePayload.md)\>

Defined in: shared/protocol.ts:231

***

### deletedStroke?

> `optional` **deletedStroke?**: [`StrokePayload`](StrokePayload.md)

Defined in: shared/protocol.ts:228

stroke_delete 时存储被删除的线条数据（用于撤销恢复）

***

### stroke?

> `optional` **stroke?**: [`StrokePayload`](StrokePayload.md)

Defined in: shared/protocol.ts:226

stroke_add 时存储完整线条数据

***

### strokeId?

> `optional` **strokeId?**: `string`

Defined in: shared/protocol.ts:230

stroke_transform 时存储变换前后的数据

***

### timestamp

> **timestamp**: `number`

Defined in: shared/protocol.ts:224

***

### type

> **type**: [`HistoryActionType`](../type-aliases/HistoryActionType.md)

Defined in: shared/protocol.ts:222

***

### userId

> **userId**: `string`

Defined in: shared/protocol.ts:223
