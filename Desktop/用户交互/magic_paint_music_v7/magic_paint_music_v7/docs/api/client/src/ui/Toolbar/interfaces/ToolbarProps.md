[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/ui/Toolbar](../README.md) / ToolbarProps

# Interface: ToolbarProps

Defined in: client/src/ui/Toolbar.tsx:7

## Properties

### activeBrush

> **activeBrush**: [`BrushConfig`](../../../canvas/strokeCore/interfaces/BrushConfig.md)

Defined in: client/src/ui/Toolbar.tsx:8

***

### disabled?

> `optional` **disabled?**: `boolean`

Defined in: client/src/ui/Toolbar.tsx:16

***

### extra?

> `optional` **extra?**: `ReactNode`

Defined in: client/src/ui/Toolbar.tsx:20

***

### harmonyMode

> **harmonyMode**: [`HarmonyMode`](../../../../../shared/protocol/type-aliases/HarmonyMode.md)

Defined in: client/src/ui/Toolbar.tsx:10

***

### mode

> **mode**: `"select"` \| `"brush"`

Defined in: client/src/ui/Toolbar.tsx:14

***

### muted?

> `optional` **muted?**: `boolean`

Defined in: client/src/ui/Toolbar.tsx:17

***

### onBrushChange

> **onBrushChange**: (`brush`) => `void`

Defined in: client/src/ui/Toolbar.tsx:9

#### Parameters

##### brush

[`BrushConfig`](../../../canvas/strokeCore/interfaces/BrushConfig.md)

#### Returns

`void`

***

### onHarmonyChange

> **onHarmonyChange**: (`mode`) => `void`

Defined in: client/src/ui/Toolbar.tsx:11

#### Parameters

##### mode

[`HarmonyMode`](../../../../../shared/protocol/type-aliases/HarmonyMode.md)

#### Returns

`void`

***

### onModeChange

> **onModeChange**: (`mode`) => `void`

Defined in: client/src/ui/Toolbar.tsx:15

#### Parameters

##### mode

`"select"` \| `"brush"`

#### Returns

`void`

***

### onMuteToggle?

> `optional` **onMuteToggle?**: () => `void`

Defined in: client/src/ui/Toolbar.tsx:18

#### Returns

`void`

***

### onStrokeWidthChange

> **onStrokeWidthChange**: (`w`) => `void`

Defined in: client/src/ui/Toolbar.tsx:13

#### Parameters

##### w

`number`

#### Returns

`void`

***

### selectedId?

> `optional` **selectedId?**: `string` \| `null`

Defined in: client/src/ui/Toolbar.tsx:19

***

### strokeWidth

> **strokeWidth**: `number`

Defined in: client/src/ui/Toolbar.tsx:12
