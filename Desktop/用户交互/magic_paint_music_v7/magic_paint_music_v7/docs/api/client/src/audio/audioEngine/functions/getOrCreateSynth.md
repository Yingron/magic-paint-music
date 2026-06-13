[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/audio/audioEngine](../README.md) / getOrCreateSynth

# Function: getOrCreateSynth()

> **getOrCreateSynth**(`instrument`): `object`

Defined in: client/src/audio/audioEngine.ts:223

从缓存获取或创建合成器配置

## Parameters

### instrument

[`InstrumentType`](../../../canvas/strokeCore/type-aliases/InstrumentType.md)

## Returns

`object`

### autoWah?

> `optional` **autoWah?**: `AutoWah`

### chorus?

> `optional` **chorus?**: `Chorus`

### filter?

> `optional` **filter?**: `Filter`

### output?

> `optional` **output?**: `ToneAudioNode`\<`ToneWithContextOptions`\>

### synth

> **synth**: `ToneAudioNode`
