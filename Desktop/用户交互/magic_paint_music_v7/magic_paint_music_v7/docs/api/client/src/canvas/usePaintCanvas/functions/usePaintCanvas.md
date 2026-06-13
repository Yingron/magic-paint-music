[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/usePaintCanvas](../README.md) / usePaintCanvas

# Function: usePaintCanvas()

> **usePaintCanvas**(`hostRef`, `activeBrush`, `options?`): `object`

Defined in: client/src/canvas/usePaintCanvas.ts:135

## Parameters

### hostRef

`RefObject`\<`HTMLDivElement` \| `null`\>

### activeBrush

[`BrushConfig`](../../strokeCore/interfaces/BrushConfig.md)

### options?

[`UsePaintCanvasOptions`](../interfaces/UsePaintCanvasOptions.md) = `{}`

## Returns

`object`

### api

> **api**: [`PaintCanvasApi`](../interfaces/PaintCanvasApi.md)

### ensureAudio

> **ensureAudio**: () => `Promise`\<`void`\>

#### Returns

`Promise`\<`void`\>
