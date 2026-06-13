[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/history](../README.md) / HistoryManager

# Class: HistoryManager

Defined in: client/src/canvas/history.ts:34

历史记录管理器类

## Constructors

### Constructor

> **new HistoryManager**(`userId`): `HistoryManager`

Defined in: client/src/canvas/history.ts:39

#### Parameters

##### userId

`string`

#### Returns

`HistoryManager`

## Accessors

### size

#### Get Signature

> **get** **size**(): `number`

Defined in: client/src/canvas/history.ts:231

获取历史记录数量

##### Returns

`number`

## Methods

### canRedo()

> **canRedo**(): `boolean`

Defined in: client/src/canvas/history.ts:78

是否可以重做

#### Returns

`boolean`

***

### canUndo()

> **canUndo**(): `boolean`

Defined in: client/src/canvas/history.ts:65

是否可以撤销

#### Returns

`boolean`

***

### clear()

> **clear**(): `void`

Defined in: client/src/canvas/history.ts:223

清空历史记录

#### Returns

`void`

***

### getState()

> **getState**(): [`HistoryState`](../interfaces/HistoryState.md)

Defined in: client/src/canvas/history.ts:53

获取当前状态

#### Returns

[`HistoryState`](../interfaces/HistoryState.md)

***

### push()

> **push**(`action`): `void`

Defined in: client/src/canvas/history.ts:92

推入新操作（绘制完成、删除线条等）
注意：推入新操作会清除重做栈

#### Parameters

##### action

[`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md)

#### Returns

`void`

***

### pushStrokeAdd()

> **pushStrokeAdd**(`stroke`): `void`

Defined in: client/src/canvas/history.ts:111

推入添加线条操作

#### Parameters

##### stroke

[`StrokePayload`](../../../../../shared/protocol/interfaces/StrokePayload.md)

#### Returns

`void`

***

### pushStrokeDelete()

> **pushStrokeDelete**(`deletedStroke`): `void`

Defined in: client/src/canvas/history.ts:123

推入删除线条操作

#### Parameters

##### deletedStroke

[`StrokePayload`](../../../../../shared/protocol/interfaces/StrokePayload.md)

#### Returns

`void`

***

### pushStrokeTransform()

> **pushStrokeTransform**(`strokeId`, `before`, `after`): `void`

Defined in: client/src/canvas/history.ts:136

推入变换线条操作

#### Parameters

##### strokeId

`string`

##### before

`Partial`\<[`StrokePayload`](../../../../../shared/protocol/interfaces/StrokePayload.md)\>

##### after

`Partial`\<[`StrokePayload`](../../../../../shared/protocol/interfaces/StrokePayload.md)\>

#### Returns

`void`

***

### redo()

> **redo**(): [`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

Defined in: client/src/canvas/history.ts:171

重做操作
返回需要重新执行的操作，或 null 表示无法重做

#### Returns

[`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

***

### setUserId()

> **setUserId**(`userId`): `void`

Defined in: client/src/canvas/history.ts:46

设置当前用户ID（用于过滤历史操作）

#### Parameters

##### userId

`string`

#### Returns

`void`

***

### undo()

> **undo**(): [`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

Defined in: client/src/canvas/history.ts:155

撤销操作
返回需要执行的反向操作，或 null 表示无法撤销

#### Returns

[`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`
