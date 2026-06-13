[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/error/ErrorBoundary](../README.md) / ErrorBoundary

# Class: ErrorBoundary

Defined in: client/src/error/ErrorBoundary.tsx:20

## Extends

- `Component`\<`ErrorBoundaryProps`, `ErrorBoundaryState`\>

## Constructors

### Constructor

> **new ErrorBoundary**(`props`): `ErrorBoundary`

Defined in: client/src/error/ErrorBoundary.tsx:21

#### Parameters

##### props

`ErrorBoundaryProps`

#### Returns

`ErrorBoundary`

#### Overrides

`Component<ErrorBoundaryProps, ErrorBoundaryState>.constructor`

## Methods

### componentDidCatch()

> **componentDidCatch**(`error`, `errorInfo`): `void`

Defined in: client/src/error/ErrorBoundary.tsx:30

Catches exceptions generated in descendant components. Unhandled exceptions will cause
the entire component tree to unmount.

#### Parameters

##### error

`Error`

##### errorInfo

`ErrorInfo`

#### Returns

`void`

#### Overrides

`Component.componentDidCatch`

***

### render()

> **render**(): `ReactNode`

Defined in: client/src/error/ErrorBoundary.tsx:75

#### Returns

`ReactNode`

#### Overrides

`Component.render`

***

### getDerivedStateFromError()

> `static` **getDerivedStateFromError**(`error`): `ErrorBoundaryState`

Defined in: client/src/error/ErrorBoundary.tsx:26

#### Parameters

##### error

`Error`

#### Returns

`ErrorBoundaryState`
