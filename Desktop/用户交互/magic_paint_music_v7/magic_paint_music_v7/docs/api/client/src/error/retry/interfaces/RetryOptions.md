[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/error/retry](../README.md) / RetryOptions

# Interface: RetryOptions

Defined in: client/src/error/retry.ts:7

重试机制工具函数

提供带指数退避的重试功能，适用于网络请求等可能失败的操作

## Properties

### backoffFactor

> **backoffFactor**: `number`

Defined in: client/src/error/retry.ts:11

***

### initialDelayMs

> **initialDelayMs**: `number`

Defined in: client/src/error/retry.ts:9

***

### maxAttempts

> **maxAttempts**: `number`

Defined in: client/src/error/retry.ts:8

***

### maxDelayMs

> **maxDelayMs**: `number`

Defined in: client/src/error/retry.ts:10

***

### onRetry?

> `optional` **onRetry?**: (`attempt`, `error`, `delayMs`) => `void`

Defined in: client/src/error/retry.ts:13

#### Parameters

##### attempt

`number`

##### error

`Error`

##### delayMs

`number`

#### Returns

`void`

***

### retryOn?

> `optional` **retryOn?**: (`error`) => `boolean`

Defined in: client/src/error/retry.ts:12

#### Parameters

##### error

`Error`

#### Returns

`boolean`
