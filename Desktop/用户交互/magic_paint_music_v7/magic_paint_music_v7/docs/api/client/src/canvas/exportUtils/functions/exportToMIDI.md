[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/exportUtils](../README.md) / exportToMIDI

# Function: exportToMIDI()

> **exportToMIDI**(`strokes`, `canvasWidth`, `canvasHeight`, `filename?`): `Promise`\<`void`\>

Defined in: client/src/canvas/exportUtils.ts:67

将线条数据导出为 MIDI 文件

每条线条对应一个轨道
Y 坐标映射为音高
stretchFactor 映射为时长
形状映射为音符序列模式

## Parameters

### strokes

[`StrokePayload`](../../../../../shared/protocol/interfaces/StrokePayload.md)[]

### canvasWidth

`number`

### canvasHeight

`number`

### filename?

`string` = `'magic-paint-music.mid'`

## Returns

`Promise`\<`void`\>
