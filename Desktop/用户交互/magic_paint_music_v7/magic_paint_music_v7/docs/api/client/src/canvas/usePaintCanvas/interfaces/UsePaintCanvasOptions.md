[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/usePaintCanvas](../README.md) / UsePaintCanvasOptions

# Interface: UsePaintCanvasOptions

Defined in: client/src/canvas/usePaintCanvas.ts:94

## Properties

### accentColor?

> `optional` **accentColor?**: `number`

Defined in: client/src/canvas/usePaintCanvas.ts:98

***

### onHistoryStateChange?

> `optional` **onHistoryStateChange?**: (`canUndo`, `canRedo`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:114

撤销/重做状态变化回调

#### Parameters

##### canUndo

`boolean`

##### canRedo

`boolean`

#### Returns

`void`

***

### onSelectedIdChange?

> `optional` **onSelectedIdChange?**: (`id`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:110

#### Parameters

##### id

`string` \| `null`

#### Returns

`void`

***

### onStrokeComplete?

> `optional` **onStrokeComplete?**: (`payload`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:108

#### Parameters

##### payload

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)

#### Returns

`void`

***

### onStrokeDelete?

> `optional` **onStrokeDelete?**: (`payload`, `deletedStroke`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:112

删除线条回调（用于广播到其他用户）

#### Parameters

##### payload

[`DeleteStrokePayload`](../../../../../shared/protocol/interfaces/DeleteStrokePayload.md)

##### deletedStroke

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)

#### Returns

`void`

***

### onStrokeMove?

> `optional` **onStrokeMove?**: (`payload`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:107

#### Parameters

##### payload

###### points

[`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)[]

###### strokeId

`string`

###### timestamp

`number`

#### Returns

`void`

***

### onStrokeStart?

> `optional` **onStrokeStart?**: (`payload`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:100

#### Parameters

##### payload

###### brushId

[`BrushId`](../../../../../shared/protocol/type-aliases/BrushId.md)

###### point

[`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)

###### strokeId

`string`

###### strokeWidth

`number`

###### timestamp

`number`

#### Returns

`void`

***

### onTransformEnd?

> `optional` **onTransformEnd?**: (`payload`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:109

#### Parameters

##### payload

[`TransformPayload`](../../strokeCore/interfaces/TransformPayload.md)

#### Returns

`void`

***

### paintingEnabled?

> `optional` **paintingEnabled?**: `boolean`

Defined in: client/src/canvas/usePaintCanvas.ts:95

***

### readOnly?

> `optional` **readOnly?**: `boolean`

Defined in: client/src/canvas/usePaintCanvas.ts:96

***

### strokeWidth?

> `optional` **strokeWidth?**: `number`

Defined in: client/src/canvas/usePaintCanvas.ts:99

***

### userId?

> `optional` **userId?**: `string`

Defined in: client/src/canvas/usePaintCanvas.ts:97
