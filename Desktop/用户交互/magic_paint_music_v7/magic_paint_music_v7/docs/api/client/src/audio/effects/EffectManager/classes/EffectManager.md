[**魔法涂鸦交响团 API 文档**](../../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../../modules.md) / [client/src/audio/effects/EffectManager](../README.md) / EffectManager

# Class: EffectManager

Defined in: client/src/audio/effects/EffectManager.ts:9

## Constructors

### Constructor

> **new EffectManager**(): `EffectManager`

Defined in: client/src/audio/effects/EffectManager.ts:15

#### Returns

`EffectManager`

## Methods

### dispose()

> **dispose**(): `void`

Defined in: client/src/audio/effects/EffectManager.ts:85

#### Returns

`void`

***

### getDelayParams()

> **getDelayParams**(): `object`

Defined in: client/src/audio/effects/EffectManager.ts:73

#### Returns

`object`

##### feedback

> **feedback**: `number`

##### time

> **time**: `string`

##### wet

> **wet**: `number`

***

### getDistortionAmount()

> **getDistortionAmount**(): `number`

Defined in: client/src/audio/effects/EffectManager.ts:77

#### Returns

`number`

***

### getDistortionOutput()

> **getDistortionOutput**(): `ToneAudioNode`

Defined in: client/src/audio/effects/EffectManager.ts:44

#### Returns

`ToneAudioNode`

***

### getOutput()

> **getOutput**(): `ToneAudioNode`

Defined in: client/src/audio/effects/EffectManager.ts:40

#### Returns

`ToneAudioNode`

***

### getReverbParams()

> **getReverbParams**(): `object`

Defined in: client/src/audio/effects/EffectManager.ts:69

#### Returns

`object`

##### decay

> **decay**: `number`

##### wet

> **wet**: `number`

***

### getSettings()

> **getSettings**(): [`EffectSettings`](../../../types/interfaces/EffectSettings.md)

Defined in: client/src/audio/effects/EffectManager.ts:81

#### Returns

[`EffectSettings`](../../../types/interfaces/EffectSettings.md)

***

### setDelayParams()

> **setDelayParams**(`time`, `feedback`, `wet`): `void`

Defined in: client/src/audio/effects/EffectManager.ts:55

#### Parameters

##### time

`string`

##### feedback

`number`

##### wet

`number`

#### Returns

`void`

***

### setDistortion()

> **setDistortion**(`amount`): `void`

Defined in: client/src/audio/effects/EffectManager.ts:64

#### Parameters

##### amount

`number`

#### Returns

`void`

***

### setReverbParams()

> **setReverbParams**(`decay`, `wet`): `void`

Defined in: client/src/audio/effects/EffectManager.ts:48

#### Parameters

##### decay

`number`

##### wet

`number`

#### Returns

`void`
