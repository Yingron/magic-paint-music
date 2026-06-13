[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/error/ErrorLogger](../README.md) / ErrorLog

# Interface: ErrorLog

Defined in: client/src/error/ErrorLogger.ts:11

错误日志收集器

统一收集应用中的错误日志，支持：
- 控制台错误捕获
- 网络请求错误
- 自定义错误上报
- 错误日志本地存储

## Properties

### context?

> `optional` **context?**: `Record`\<`string`, `unknown`\>

Defined in: client/src/error/ErrorLogger.ts:17

***

### id

> **id**: `string`

Defined in: client/src/error/ErrorLogger.ts:12

***

### message

> **message**: `string`

Defined in: client/src/error/ErrorLogger.ts:15

***

### stack?

> `optional` **stack?**: `string`

Defined in: client/src/error/ErrorLogger.ts:16

***

### timestamp

> **timestamp**: `string`

Defined in: client/src/error/ErrorLogger.ts:13

***

### type

> **type**: `"error"` \| `"info"` \| `"warning"`

Defined in: client/src/error/ErrorLogger.ts:14

***

### url

> **url**: `string`

Defined in: client/src/error/ErrorLogger.ts:19

***

### userAgent

> **userAgent**: `string`

Defined in: client/src/error/ErrorLogger.ts:18
