[**魔法涂鸦交响团 API 文档**](../../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../../modules.md) / [client/src/audio/instruments/PercussionFactory](../README.md) / PercussionFactory

# Class: PercussionFactory

Defined in: client/src/audio/instruments/PercussionFactory.ts:5

## Implements

- [`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md)

## Constructors

### Constructor

> **new PercussionFactory**(): `PercussionFactory`

#### Returns

`PercussionFactory`

## Methods

### create()

> **create**(`brush`): [`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

Defined in: client/src/audio/instruments/PercussionFactory.ts:10

#### Parameters

##### brush

[`BrushConfig`](../../../../canvas/strokeCore/interfaces/BrushConfig.md)

#### Returns

[`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`create`](../../../types/interfaces/InstrumentFactory.md#create)

***

### getType()

> **getType**(): `"percussion"`

Defined in: client/src/audio/instruments/PercussionFactory.ts:6

#### Returns

`"percussion"`

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`getType`](../../../types/interfaces/InstrumentFactory.md#gettype)
