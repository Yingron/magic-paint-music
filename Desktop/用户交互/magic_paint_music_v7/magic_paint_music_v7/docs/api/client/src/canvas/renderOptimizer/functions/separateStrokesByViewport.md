[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/renderOptimizer](../README.md) / separateStrokesByViewport

# Function: separateStrokesByViewport()

> **separateStrokesByViewport**(`strokes`, `viewport`, `recentCount?`): `object`

Defined in: client/src/canvas/renderOptimizer.ts:223

分离可见和不可见线条

## Parameters

### strokes

[`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)[]

### viewport

#### height

`number`

#### width

`number`

#### x

`number`

#### y

`number`

### recentCount?

`number` = `RENDER_CONFIG.KEEP_RECENT_STROKES`

## Returns

`object`

### invisibleStrokes

> **invisibleStrokes**: [`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)[]

### recentStrokes

> **recentStrokes**: [`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)[]

### visibleStrokes

> **visibleStrokes**: [`StrokeRecord`](../../strokeCore/interfaces/StrokeRecord.md)[]
