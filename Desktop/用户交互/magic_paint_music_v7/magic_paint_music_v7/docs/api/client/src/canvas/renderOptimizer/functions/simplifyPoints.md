[**魔法涂鸦交响团 API 文档**](../../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../../modules.md) / [client/src/canvas/renderOptimizer](../README.md) / simplifyPoints

# Function: simplifyPoints()

> **simplifyPoints**(`points`, `tolerance?`): [`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)[]

Defined in: client/src/canvas/renderOptimizer.ts:112

Ramer-Douglas-Peucker 算法简化线条

## Parameters

### points

[`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)[]

### tolerance?

`number` = `RENDER_CONFIG.SIMPLIFY_TOLERANCE`

## Returns

[`TimedPoint`](../../../../../shared/protocol/interfaces/TimedPoint.md)[]
