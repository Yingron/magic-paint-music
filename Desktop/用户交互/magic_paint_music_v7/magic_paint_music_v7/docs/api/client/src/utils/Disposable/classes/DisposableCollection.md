[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/utils/Disposable](../README.md) / DisposableCollection

# Class: DisposableCollection

Defined in: client/src/utils/Disposable.ts:51

Disposable 接口和资源管理工具

提供统一的资源清理机制，确保所有资源都能被正确释放

## Implements

- [`Disposable`](../interfaces/Disposable.md)

## Constructors

### Constructor

> **new DisposableCollection**(): `DisposableCollection`

#### Returns

`DisposableCollection`

## Accessors

### length

#### Get Signature

> **get** **length**(): `number`

Defined in: client/src/utils/Disposable.ts:76

##### Returns

`number`

## Methods

### add()

> **add**(`item`): `void`

Defined in: client/src/utils/Disposable.ts:54

#### Parameters

##### item

[`Disposable`](../interfaces/Disposable.md)

#### Returns

`void`

***

### dispose()

> **dispose**(): `void`

Defined in: client/src/utils/Disposable.ts:65

#### Returns

`void`

#### Implementation of

[`Disposable`](../interfaces/Disposable.md).[`dispose`](../interfaces/Disposable.md#dispose)

***

### remove()

> **remove**(`item`): `void`

Defined in: client/src/utils/Disposable.ts:58

#### Parameters

##### item

[`Disposable`](../interfaces/Disposable.md)

#### Returns

`void`
