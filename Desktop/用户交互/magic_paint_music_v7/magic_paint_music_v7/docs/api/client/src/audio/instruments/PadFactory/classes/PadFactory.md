[**魔法涂鸦交响团 API 文档**](../../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../../modules.md) / [client/src/audio/instruments/PadFactory](../README.md) / PadFactory

# Class: PadFactory

Defined in: client/src/audio/instruments/PadFactory.ts:5

## Implements

- [`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md)

## Constructors

### Constructor

> **new PadFactory**(): `PadFactory`

#### Returns

`PadFactory`

## Methods

### create()

> **create**(`brush`): [`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

Defined in: client/src/audio/instruments/PadFactory.ts:10

#### Parameters

##### brush

[`BrushConfig`](../../../../canvas/strokeCore/interfaces/BrushConfig.md)

#### Returns

[`InstrumentInstance`](../../../types/interfaces/InstrumentInstance.md)

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`create`](../../../types/interfaces/InstrumentFactory.md#create)

***

### getType()

> **getType**(): `"pad"`

Defined in: client/src/audio/instruments/PadFactory.ts:6

#### Returns

`"pad"`

#### Implementation of

[`InstrumentFactory`](../../../types/interfaces/InstrumentFactory.md).[`getType`](../../../types/interfaces/InstrumentFactory.md#gettype)
