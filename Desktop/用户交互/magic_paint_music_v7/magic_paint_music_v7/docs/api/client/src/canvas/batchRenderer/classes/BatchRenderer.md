[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/batchRenderer](../README.md) / BatchRenderer

# Class: BatchRenderer

Defined in: client/src/canvas/batchRenderer.ts:15

批处理渲染器

## Constructors

### Constructor

> **new BatchRenderer**(`container`): `BatchRenderer`

Defined in: client/src/canvas/batchRenderer.ts:23

#### Parameters

##### container

`Container`

#### Returns

`BatchRenderer`

## Methods

### addStroke()

> **addStroke**(`stroke`): `void`

Defined in: client/src/canvas/batchRenderer.ts:32

添加线条

#### Parameters

##### stroke

[`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)

#### Returns

`void`

***

### clear()

> **clear**(): `void`

Defined in: client/src/canvas/batchRenderer.ts:147

清空

#### Returns

`void`

***

### destroy()

> **destroy**(): `void`

Defined in: client/src/canvas/batchRenderer.ts:159

销毁

#### Returns

`void`

***

### getStats()

> **getStats**(): `object`

Defined in: client/src/canvas/batchRenderer.ts:168

获取统计

#### Returns

`object`

##### strokeCount

> **strokeCount**: `number`

##### visibleCount

> **visibleCount**: `number`

***

### removeStroke()

> **removeStroke**(`strokeId`): `void`

Defined in: client/src/canvas/batchRenderer.ts:40

移除线条

#### Parameters

##### strokeId

`string`

#### Returns

`void`

***

### setVisibleStrokes()

> **setVisibleStrokes**(`visibleIds`): `void`

Defined in: client/src/canvas/batchRenderer.ts:64

设置可见线条

#### Parameters

##### visibleIds

`Set`\<`string`\>

#### Returns

`void`

***

### update()

> **update**(): `void`

Defined in: client/src/canvas/batchRenderer.ts:99

渲染更新

#### Returns

`void`

***

### updateStroke()

> **updateStroke**(`stroke`): `void`

Defined in: client/src/canvas/batchRenderer.ts:52

更新线条

#### Parameters

##### stroke

[`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)

#### Returns

`void`
