[**魔法涂鸦交响团 API 文档**](../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../modules.md) / [shared/protocol](../README.md) / DeepReadonly

# Type Alias: DeepReadonly\<T\>

> **DeepReadonly**\<`T`\> = `{ readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P] }`

Defined in: shared/protocol.ts:336

只读类型

## Type Parameters

### T

`T`
