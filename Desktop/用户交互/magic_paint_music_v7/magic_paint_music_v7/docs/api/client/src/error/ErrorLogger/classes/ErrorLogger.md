[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/error/ErrorLogger](../README.md) / ErrorLogger

# Class: ErrorLogger

Defined in: client/src/error/ErrorLogger.ts:22

## Methods

### clearLogs()

> **clearLogs**(): `void`

Defined in: client/src/error/ErrorLogger.ts:169

#### Returns

`void`

***

### exportLogs()

> **exportLogs**(): `string`

Defined in: client/src/error/ErrorLogger.ts:178

#### Returns

`string`

***

### getErrorCount()

> **getErrorCount**(): `number`

Defined in: client/src/error/ErrorLogger.ts:174

#### Returns

`number`

***

### getLogs()

> **getLogs**(): [`ErrorLog`](../interfaces/ErrorLog.md)[]

Defined in: client/src/error/ErrorLogger.ts:161

#### Returns

[`ErrorLog`](../interfaces/ErrorLog.md)[]

***

### getLogsByType()

> **getLogsByType**(`type`): [`ErrorLog`](../interfaces/ErrorLog.md)[]

Defined in: client/src/error/ErrorLogger.ts:165

#### Parameters

##### type

`"error"` \| `"info"` \| `"warning"`

#### Returns

[`ErrorLog`](../interfaces/ErrorLog.md)[]

***

### initialize()

> **initialize**(): `void`

Defined in: client/src/error/ErrorLogger.ts:37

#### Returns

`void`

***

### log()

> **log**(`type`, `message`, `context?`): `void`

Defined in: client/src/error/ErrorLogger.ts:112

#### Parameters

##### type

`"error"` \| `"info"` \| `"warning"`

##### message

`string`

##### context?

`Record`\<`string`, `unknown`\>

#### Returns

`void`

***

### getInstance()

> `static` **getInstance**(): `ErrorLogger`

Defined in: client/src/error/ErrorLogger.ts:30

#### Returns

`ErrorLogger`
