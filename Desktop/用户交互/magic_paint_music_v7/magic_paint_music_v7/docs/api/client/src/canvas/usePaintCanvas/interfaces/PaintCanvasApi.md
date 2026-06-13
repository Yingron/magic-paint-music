[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/usePaintCanvas](../README.md) / PaintCanvasApi

# Interface: PaintCanvasApi

Defined in: client/src/canvas/usePaintCanvas.ts:52

## Properties

### addRemoteStroke

> **addRemoteStroke**: (`data`, `accentColor?`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:54

#### Parameters

##### data

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)

##### accentColor?

`number`

#### Returns

`void`

***

### appendRemoteStroke

> **appendRemoteStroke**: (`strokeId`, `points`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:63

#### Parameters

##### strokeId

`string`

##### points

[`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)[]

#### Returns

`void`

***

### applyRemoteTransform

> **applyRemoteTransform**: (`data`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:55

#### Parameters

##### data

[`TransformPayload`](../../strokeCore/interfaces/TransformPayload.md)

#### Returns

`void`

***

### beginRemoteStroke

> **beginRemoteStroke**: (`strokeId`, `brushId`, `accentColor`, `strokeWidth`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:57

#### Parameters

##### strokeId

`string`

##### brushId

[`BrushId`](../../../../../shared/protocol/type-aliases/BrushId.md)

##### accentColor

`number`

##### strokeWidth

`number`

#### Returns

`void`

***

### cancelRemoteStroke

> **cancelRemoteStroke**: (`strokeId`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:65

#### Parameters

##### strokeId

`string`

#### Returns

`void`

***

### canRedo

> **canRedo**: () => `boolean`

Defined in: client/src/canvas/usePaintCanvas.ts:77

是否可重做

#### Returns

`boolean`

***

### canUndo

> **canUndo**: () => `boolean`

Defined in: client/src/canvas/usePaintCanvas.ts:75

是否可撤销

#### Returns

`boolean`

***

### clearCanvas

> **clearCanvas**: () => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:53

#### Returns

`void`

***

### deleteRemoteStroke

> **deleteRemoteStroke**: (`strokeId`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:69

删除远端线条

#### Parameters

##### strokeId

`string`

#### Returns

`void`

***

### deleteStroke

> **deleteStroke**: (`strokeId`) => [`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md) \| `null`

Defined in: client/src/canvas/usePaintCanvas.ts:67

删除线条（本地）

#### Parameters

##### strokeId

`string`

#### Returns

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md) \| `null`

***

### endRemoteStroke

> **endRemoteStroke**: (`data`, `accentColor?`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:64

#### Parameters

##### data

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)

##### accentColor?

`number`

#### Returns

`void`

***

### exportMIDI

> **exportMIDI**: (`filename?`) => `Promise`\<`void`\>

Defined in: client/src/canvas/usePaintCanvas.ts:85

导出为 MIDI 文件

#### Parameters

##### filename?

`string`

#### Returns

`Promise`\<`void`\>

***

### exportPNG

> **exportPNG**: (`filename?`) => `Promise`\<`void`\>

Defined in: client/src/canvas/usePaintCanvas.ts:83

导出画布为 PNG 图片

#### Parameters

##### filename?

`string`

#### Returns

`Promise`\<`void`\>

***

### getAllStrokes

> **getAllStrokes**: () => [`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)[]

Defined in: client/src/canvas/usePaintCanvas.ts:89

获取所有线条数据

#### Returns

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)[]

***

### getCanvasSize

> **getCanvasSize**: () => `object`

Defined in: client/src/canvas/usePaintCanvas.ts:91

获取画布尺寸

#### Returns

`object`

##### height

> **height**: `number`

##### width

> **width**: `number`

***

### getSelectedId

> **getSelectedId**: () => `string` \| `null`

Defined in: client/src/canvas/usePaintCanvas.ts:79

获取选中的线条ID

#### Returns

`string` \| `null`

***

### getStrokePayload

> **getStrokePayload**: (`strokeId`) => [`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md) \| `null`

Defined in: client/src/canvas/usePaintCanvas.ts:81

获取线条数据（用于历史记录）

#### Parameters

##### strokeId

`string`

#### Returns

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md) \| `null`

***

### redo

> **redo**: () => [`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

Defined in: client/src/canvas/usePaintCanvas.ts:73

重做操作

#### Returns

[`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

***

### stopAllAudio

> **stopAllAudio**: () => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:87

停止所有音频播放

#### Returns

`void`

***

### syncStrokes

> **syncStrokes**: (`strokes`, `userColors?`) => `void`

Defined in: client/src/canvas/usePaintCanvas.ts:56

#### Parameters

##### strokes

[`StrokePayload`](../../strokeCore/interfaces/StrokePayload.md)[]

##### userColors?

`Map`\<`string`, `string`\>

#### Returns

`void`

***

### undo

> **undo**: () => [`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`

Defined in: client/src/canvas/usePaintCanvas.ts:71

撤销操作

#### Returns

[`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md) \| `null`
