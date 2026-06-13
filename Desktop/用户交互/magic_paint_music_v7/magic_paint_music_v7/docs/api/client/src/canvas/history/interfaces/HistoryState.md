[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/history](../README.md) / HistoryState

# Interface: HistoryState

Defined in: client/src/canvas/history.ts:20

## Properties

### canRedo

> **canRedo**: `boolean`

Defined in: client/src/canvas/history.ts:28

是否可以重做

***

### canUndo

> **canUndo**: `boolean`

Defined in: client/src/canvas/history.ts:26

是否可以撤销

***

### pointer

> **pointer**: `number`

Defined in: client/src/canvas/history.ts:24

当前位置指针（指向下一个要执行的操作）

***

### stack

> **stack**: [`HistoryAction`](../../../../../shared/protocol/interfaces/HistoryAction.md)[]

Defined in: client/src/canvas/history.ts:22

历史记录栈
