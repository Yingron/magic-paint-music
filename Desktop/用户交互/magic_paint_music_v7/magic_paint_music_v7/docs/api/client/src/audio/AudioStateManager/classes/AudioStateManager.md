[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/audio/AudioStateManager](../README.md) / AudioStateManager

# Class: AudioStateManager

Defined in: client/src/audio/AudioStateManager.ts:9

## Constructors

### Constructor

> **new AudioStateManager**(): `AudioStateManager`

Defined in: client/src/audio/AudioStateManager.ts:15

#### Returns

`AudioStateManager`

## Methods

### dispose()

> **dispose**(): `void`

Defined in: client/src/audio/AudioStateManager.ts:133

#### Returns

`void`

***

### ensureTransportStarted()

> **ensureTransportStarted**(): `Promise`\<`void`\>

Defined in: client/src/audio/AudioStateManager.ts:125

#### Returns

`Promise`\<`void`\>

***

### getState()

> **getState**(): `Readonly`\<[`AudioState`](../../types/interfaces/AudioState.md)\>

Defined in: client/src/audio/AudioStateManager.ts:34

#### Returns

`Readonly`\<[`AudioState`](../../types/interfaces/AudioState.md)\>

***

### setBPM()

> **setBPM**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:70

#### Parameters

##### value

`number`

#### Returns

`void`

***

### setHarmonyMode()

> **setHarmonyMode**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:116

#### Parameters

##### value

`string`

#### Returns

`void`

***

### setMetronomeEnabled()

> **setMetronomeEnabled**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:81

#### Parameters

##### value

`boolean`

#### Returns

`void`

***

### setMuted()

> **setMuted**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:58

#### Parameters

##### value

`boolean`

#### Returns

`void`

***

### setPreloadProgress()

> **setPreloadProgress**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:120

#### Parameters

##### value

`number`

#### Returns

`void`

***

### setReady()

> **setReady**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:53

#### Parameters

##### value

`boolean`

#### Returns

`void`

***

### setVolume()

> **setVolume**(`value`): `void`

Defined in: client/src/audio/AudioStateManager.ts:64

#### Parameters

##### value

`number`

#### Returns

`void`

***

### subscribe()

> **subscribe**(`listener`): () => `void`

Defined in: client/src/audio/AudioStateManager.ts:38

#### Parameters

##### listener

(`event`) => `void`

#### Returns

() => `void`
