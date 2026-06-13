[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/store/useStore](../README.md) / AppState

# Interface: AppState

Defined in: client/src/store/useStore.ts:55

## Extends

- [`AudioState`](AudioState.md).[`CanvasState`](CanvasState.md).[`CollaborationState`](CollaborationState.md).[`UIState`](UIState.md)

## Properties

### addUser

> **addUser**: (`user`) => `void`

Defined in: client/src/store/useStore.ts:79

#### Parameters

##### user

[`UserInfo`](../../../../../shared/protocol/interfaces/UserInfo.md)

#### Returns

`void`

***

### bpm

> **bpm**: `number`

Defined in: client/src/store/useStore.ts:18

#### Inherited from

[`AudioState`](AudioState.md).[`bpm`](AudioState.md#bpm)

***

### currentBrush

> **currentBrush**: [`BrushConfig`](../../../canvas/strokeCore/interfaces/BrushConfig.md) \| `null`

Defined in: client/src/store/useStore.ts:30

#### Inherited from

[`CanvasState`](CanvasState.md).[`currentBrush`](CanvasState.md#currentbrush)

***

### currentRoom

> **currentRoom**: [`RoomInfo`](../../../../../shared/protocol/interfaces/RoomInfo.md) \| `null`

Defined in: client/src/store/useStore.ts:39

#### Inherited from

[`CollaborationState`](CollaborationState.md).[`currentRoom`](CollaborationState.md#currentroom)

***

### currentUser

> **currentUser**: [`UserInfo`](../../../../../shared/protocol/interfaces/UserInfo.md) \| `null`

Defined in: client/src/store/useStore.ts:40

#### Inherited from

[`CollaborationState`](CollaborationState.md).[`currentUser`](CollaborationState.md#currentuser)

***

### delayParams

> **delayParams**: `object`

Defined in: client/src/store/useStore.ts:22

#### feedback

> **feedback**: `number`

#### time

> **time**: `string`

#### wet

> **wet**: `number`

#### Inherited from

[`AudioState`](AudioState.md).[`delayParams`](AudioState.md#delayparams)

***

### distortionAmount

> **distortionAmount**: `number`

Defined in: client/src/store/useStore.ts:23

#### Inherited from

[`AudioState`](AudioState.md).[`distortionAmount`](AudioState.md#distortionamount)

***

### harmonyMode

> **harmonyMode**: `string`

Defined in: client/src/store/useStore.ts:20

#### Inherited from

[`AudioState`](AudioState.md).[`harmonyMode`](AudioState.md#harmonymode)

***

### isAudioReady

> **isAudioReady**: `boolean`

Defined in: client/src/store/useStore.ts:24

#### Inherited from

[`AudioState`](AudioState.md).[`isAudioReady`](AudioState.md#isaudioready)

***

### isConnected

> **isConnected**: `boolean`

Defined in: client/src/store/useStore.ts:38

#### Inherited from

[`CollaborationState`](CollaborationState.md).[`isConnected`](CollaborationState.md#isconnected)

***

### isDrawing

> **isDrawing**: `boolean`

Defined in: client/src/store/useStore.ts:32

#### Inherited from

[`CanvasState`](CanvasState.md).[`isDrawing`](CanvasState.md#isdrawing)

***

### isMetronomeEnabled

> **isMetronomeEnabled**: `boolean`

Defined in: client/src/store/useStore.ts:19

#### Inherited from

[`AudioState`](AudioState.md).[`isMetronomeEnabled`](AudioState.md#ismetronomeenabled)

***

### isMuted

> **isMuted**: `boolean`

Defined in: client/src/store/useStore.ts:17

#### Inherited from

[`AudioState`](AudioState.md).[`isMuted`](AudioState.md#ismuted)

***

### preloadProgress

> **preloadProgress**: `number`

Defined in: client/src/store/useStore.ts:25

#### Inherited from

[`AudioState`](AudioState.md).[`preloadProgress`](AudioState.md#preloadprogress)

***

### removeUser

> **removeUser**: (`userId`) => `void`

Defined in: client/src/store/useStore.ts:80

#### Parameters

##### userId

`string`

#### Returns

`void`

***

### resetAudioState

> **resetAudioState**: () => `void`

Defined in: client/src/store/useStore.ts:91

#### Returns

`void`

***

### resetCollaborationState

> **resetCollaborationState**: () => `void`

Defined in: client/src/store/useStore.ts:92

#### Returns

`void`

***

### reverbParams

> **reverbParams**: `object`

Defined in: client/src/store/useStore.ts:21

#### decay

> **decay**: `number`

#### wet

> **wet**: `number`

#### Inherited from

[`AudioState`](AudioState.md).[`reverbParams`](AudioState.md#reverbparams)

***

### selectedInstrument

> **selectedInstrument**: [`InstrumentType`](../../../canvas/strokeCore/type-aliases/InstrumentType.md)

Defined in: client/src/store/useStore.ts:33

#### Inherited from

[`CanvasState`](CanvasState.md).[`selectedInstrument`](CanvasState.md#selectedinstrument)

***

### setAudioReady

> **setAudioReady**: (`ready`) => `void`

Defined in: client/src/store/useStore.ts:65

#### Parameters

##### ready

`boolean`

#### Returns

`void`

***

### setBPM

> **setBPM**: (`bpm`) => `void`

Defined in: client/src/store/useStore.ts:59

#### Parameters

##### bpm

`number`

#### Returns

`void`

***

### setConnected

> **setConnected**: (`connected`) => `void`

Defined in: client/src/store/useStore.ts:75

#### Parameters

##### connected

`boolean`

#### Returns

`void`

***

### setCurrentBrush

> **setCurrentBrush**: (`brush`) => `void`

Defined in: client/src/store/useStore.ts:69

#### Parameters

##### brush

[`BrushConfig`](../../../canvas/strokeCore/interfaces/BrushConfig.md) \| `null`

#### Returns

`void`

***

### setCurrentRoom

> **setCurrentRoom**: (`room`) => `void`

Defined in: client/src/store/useStore.ts:76

#### Parameters

##### room

[`RoomInfo`](../../../../../shared/protocol/interfaces/RoomInfo.md) \| `null`

#### Returns

`void`

***

### setCurrentUser

> **setCurrentUser**: (`user`) => `void`

Defined in: client/src/store/useStore.ts:77

#### Parameters

##### user

[`UserInfo`](../../../../../shared/protocol/interfaces/UserInfo.md) \| `null`

#### Returns

`void`

***

### setDelayParams

> **setDelayParams**: (`time`, `feedback`, `wet`) => `void`

Defined in: client/src/store/useStore.ts:63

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

### setDistortion

> **setDistortion**: (`amount`) => `void`

Defined in: client/src/store/useStore.ts:64

#### Parameters

##### amount

`number`

#### Returns

`void`

***

### setHarmonyMode

> **setHarmonyMode**: (`mode`) => `void`

Defined in: client/src/store/useStore.ts:61

#### Parameters

##### mode

`string`

#### Returns

`void`

***

### setIsDrawing

> **setIsDrawing**: (`drawing`) => `void`

Defined in: client/src/store/useStore.ts:71

#### Parameters

##### drawing

`boolean`

#### Returns

`void`

***

### setPreloadProgress

> **setPreloadProgress**: (`progress`) => `void`

Defined in: client/src/store/useStore.ts:66

#### Parameters

##### progress

`number`

#### Returns

`void`

***

### setReverbParams

> **setReverbParams**: (`decay`, `wet`) => `void`

Defined in: client/src/store/useStore.ts:62

#### Parameters

##### decay

`number`

##### wet

`number`

#### Returns

`void`

***

### setSelectedInstrument

> **setSelectedInstrument**: (`instrument`) => `void`

Defined in: client/src/store/useStore.ts:72

#### Parameters

##### instrument

[`InstrumentType`](../../../canvas/strokeCore/type-aliases/InstrumentType.md)

#### Returns

`void`

***

### setStrokeWidth

> **setStrokeWidth**: (`width`) => `void`

Defined in: client/src/store/useStore.ts:70

#### Parameters

##### width

`number`

#### Returns

`void`

***

### setTheme

> **setTheme**: (`theme`) => `void`

Defined in: client/src/store/useStore.ts:88

#### Parameters

##### theme

`"light"` \| `"dark"`

#### Returns

`void`

***

### setUsers

> **setUsers**: (`users`) => `void`

Defined in: client/src/store/useStore.ts:78

#### Parameters

##### users

[`UserInfo`](../../../../../shared/protocol/interfaces/UserInfo.md)[]

#### Returns

`void`

***

### setVolume

> **setVolume**: (`volume`) => `void`

Defined in: client/src/store/useStore.ts:57

#### Parameters

##### volume

`number`

#### Returns

`void`

***

### showEffectPanel

> **showEffectPanel**: `boolean`

Defined in: client/src/store/useStore.ts:47

#### Inherited from

[`UIState`](UIState.md).[`showEffectPanel`](UIState.md#showeffectpanel)

***

### showHelpModal

> **showHelpModal**: `boolean`

Defined in: client/src/store/useStore.ts:50

#### Inherited from

[`UIState`](UIState.md).[`showHelpModal`](UIState.md#showhelpmodal)

***

### showInstrumentPanel

> **showInstrumentPanel**: `boolean`

Defined in: client/src/store/useStore.ts:46

#### Inherited from

[`UIState`](UIState.md).[`showInstrumentPanel`](UIState.md#showinstrumentpanel)

***

### showRoomPanel

> **showRoomPanel**: `boolean`

Defined in: client/src/store/useStore.ts:49

#### Inherited from

[`UIState`](UIState.md).[`showRoomPanel`](UIState.md#showroompanel)

***

### showSettingsPanel

> **showSettingsPanel**: `boolean`

Defined in: client/src/store/useStore.ts:48

#### Inherited from

[`UIState`](UIState.md).[`showSettingsPanel`](UIState.md#showsettingspanel)

***

### strokeWidth

> **strokeWidth**: `number`

Defined in: client/src/store/useStore.ts:31

#### Inherited from

[`CanvasState`](CanvasState.md).[`strokeWidth`](CanvasState.md#strokewidth)

***

### theme

> **theme**: `"light"` \| `"dark"`

Defined in: client/src/store/useStore.ts:51

#### Inherited from

[`UIState`](UIState.md).[`theme`](UIState.md#theme)

***

### toggleEffectPanel

> **toggleEffectPanel**: () => `void`

Defined in: client/src/store/useStore.ts:84

#### Returns

`void`

***

### toggleHelpModal

> **toggleHelpModal**: () => `void`

Defined in: client/src/store/useStore.ts:87

#### Returns

`void`

***

### toggleInstrumentPanel

> **toggleInstrumentPanel**: () => `void`

Defined in: client/src/store/useStore.ts:83

#### Returns

`void`

***

### toggleMetronome

> **toggleMetronome**: () => `void`

Defined in: client/src/store/useStore.ts:60

#### Returns

`void`

***

### toggleMute

> **toggleMute**: () => `void`

Defined in: client/src/store/useStore.ts:58

#### Returns

`void`

***

### toggleRoomPanel

> **toggleRoomPanel**: () => `void`

Defined in: client/src/store/useStore.ts:86

#### Returns

`void`

***

### toggleSettingsPanel

> **toggleSettingsPanel**: () => `void`

Defined in: client/src/store/useStore.ts:85

#### Returns

`void`

***

### users

> **users**: [`UserInfo`](../../../../../shared/protocol/interfaces/UserInfo.md)[]

Defined in: client/src/store/useStore.ts:41

#### Inherited from

[`CollaborationState`](CollaborationState.md).[`users`](CollaborationState.md#users)

***

### volume

> **volume**: `number`

Defined in: client/src/store/useStore.ts:16

#### Inherited from

[`AudioState`](AudioState.md).[`volume`](AudioState.md#volume)
