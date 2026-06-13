[**魔法涂鸦交响团 API 文档**](../../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../../modules.md) / [client/src/audio/instruments/LeadFactory](../README.md) / LeadFactory

# Class: LeadFactory

Defined in: client/src/audio/instruments/LeadFactory.ts:5

## Implements

- [`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md)

## Constructors

### Constructor

> **new LeadFactory**(): `LeadFactory`

#### Returns

`LeadFactory`

## Methods

### create()

> **create**(`brush`): [`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

Defined in: client/src/audio/instruments/LeadFactory.ts:10

#### Parameters

##### brush

[`BrushConfig`](../../../../canvas/strokeCore/interfaces/BrushConfig.md)

#### Returns

[`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`create`](../../../types/interfaces/InstrumentFactory.md#create)

***

### getType()

> **getType**(): `"lead"`

Defined in: client/src/audio/instruments/LeadFactory.ts:6

#### Returns

`"lead"`

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`getType`](../../../types/interfaces/InstrumentFactory.md#gettype)
