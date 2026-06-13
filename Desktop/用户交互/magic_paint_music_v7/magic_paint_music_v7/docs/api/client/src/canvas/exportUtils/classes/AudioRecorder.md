[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/exportUtils](../README.md) / AudioRecorder

# Class: AudioRecorder

Defined in: client/src/canvas/exportUtils.ts:270

音频录制器类
使用 Tone.js 的 Recorder 进行音频录制

## Constructors

### Constructor

> **new AudioRecorder**(): `AudioRecorder`

#### Returns

`AudioRecorder`

## Methods

### dispose()

> **dispose**(): `void`

Defined in: client/src/canvas/exportUtils.ts:342

清理资源

#### Returns

`void`

***

### getIsRecording()

> **getIsRecording**(): `boolean`

Defined in: client/src/canvas/exportUtils.ts:335

是否正在录制

#### Returns

`boolean`

***

### start()

> **start**(): `Promise`\<`void`\>

Defined in: client/src/canvas/exportUtils.ts:277

开始录制

#### Returns

`Promise`\<`void`\>

***

### stop()

> **stop**(`filename?`): `Promise`\<`void`\>

Defined in: client/src/canvas/exportUtils.ts:300

停止录制并下载音频文件

#### Parameters

##### filename?

`string` = `'magic-paint-audio.wav'`

#### Returns

`Promise`\<`void`\>
