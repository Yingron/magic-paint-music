[**魔法涂鸦交响团 API 文档**](../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../modules.md) / [client/src/config](../README.md) / updateConfig

# Function: updateConfig()

## Call Signature

> **updateConfig**\<`T`\>(`configName`, `key`, `value`): `void`

Defined in: client/src/config/index.ts:161

更新配置值

### Type Parameters

#### T

`T` *extends* `"MAX_STROKES"` \| `"MAX_STROKE_POINTS"` \| `"MOVE_THROTTLE_MS"` \| `"DEFAULT_STROKE_WIDTH"` \| `"MAX_HISTORY_SIZE"`

### Parameters

#### configName

`"canvasConfig"`

#### key

`"MAX_STROKES"` \| `"MAX_STROKE_POINTS"` \| `"MOVE_THROTTLE_MS"` \| `"DEFAULT_STROKE_WIDTH"` \| `"MAX_HISTORY_SIZE"`

#### value

`T` *extends* `"canvasConfig"` ? `object`\[`T`\] : `never`

### Returns

`void`

## Call Signature

> **updateConfig**\<`T`\>(`configName`, `key`, `value`): `void`

Defined in: client/src/config/index.ts:166

更新配置值

### Type Parameters

#### T

`T` *extends* `"DEFAULT_BPM"` \| `"MIN_BPM"` \| `"MAX_BPM"` \| `"MAX_SIMULTANEOUS_NOTES"` \| `"DEFAULT_VOLUME"` \| `"DEFAULT_NOTE_DURATION"` \| `"PRELOAD_DELAY"` \| `"BENCHMARK"`

### Parameters

#### configName

`"audioConfig"`

#### key

`"DEFAULT_BPM"` \| `"MIN_BPM"` \| `"MAX_BPM"` \| `"MAX_SIMULTANEOUS_NOTES"` \| `"DEFAULT_VOLUME"` \| `"DEFAULT_NOTE_DURATION"` \| `"PRELOAD_DELAY"` \| `"BENCHMARK"`

#### value

`T` *extends* `"audioConfig"` ? `object`\[`T`\] : `never`

### Returns

`void`

## Call Signature

> **updateConfig**\<`T`\>(`configName`, `key`, `value`): `void`

Defined in: client/src/config/index.ts:171

更新配置值

### Type Parameters

#### T

`T` *extends* `"SERVER_URL"` \| `"RECONNECT_DELAY"` \| `"MAX_RECONNECT_ATTEMPTS"` \| `"MESSAGE_BATCH_INTERVAL"` \| `"MAX_BATCH_SIZE"` \| `"DELTA_ENCODING"`

### Parameters

#### configName

`"networkConfig"`

#### key

`"SERVER_URL"` \| `"RECONNECT_DELAY"` \| `"MAX_RECONNECT_ATTEMPTS"` \| `"MESSAGE_BATCH_INTERVAL"` \| `"MAX_BATCH_SIZE"` \| `"DELTA_ENCODING"`

#### value

`T` *extends* `"networkConfig"` ? `object`\[`T`\] : `never`

### Returns

`void`

## Call Signature

> **updateConfig**\<`T`\>(`configName`, `key`, `value`): `void`

Defined in: client/src/config/index.ts:176

更新配置值

### Type Parameters

#### T

`T` *extends* `"TARGET_FPS"` \| `"MAX_VISIBLE_STROKES"` \| `"KEEP_RECENT_STROKES"` \| `"VIEWPORT_PADDING"` \| `"SIMPLIFY_TOLERANCE"` \| `"MERGE_DISTANCE"` \| `"MEMORY"` \| `"POOL"`

### Parameters

#### configName

`"performanceConfig"`

#### key

`"TARGET_FPS"` \| `"MAX_VISIBLE_STROKES"` \| `"KEEP_RECENT_STROKES"` \| `"VIEWPORT_PADDING"` \| `"SIMPLIFY_TOLERANCE"` \| `"MERGE_DISTANCE"` \| `"MEMORY"` \| `"POOL"`

#### value

`T` *extends* `"performanceConfig"` ? `object`\[`T`\] : `never`

### Returns

`void`

## Call Signature

> **updateConfig**\<`T`\>(`configName`, `key`, `value`): `void`

Defined in: client/src/config/index.ts:181

更新配置值

### Type Parameters

#### T

`T` *extends* `"ENABLE_BATCH_RENDERING"` \| `"ENABLE_VIEWPORT_CULLING"` \| `"ENABLE_OBJECT_POOL"` \| `"OPTIMIZATION_CHECK_INTERVAL"`

### Parameters

#### configName

`"renderConfig"`

#### key

`"ENABLE_BATCH_RENDERING"` \| `"ENABLE_VIEWPORT_CULLING"` \| `"ENABLE_OBJECT_POOL"` \| `"OPTIMIZATION_CHECK_INTERVAL"`

#### value

`T` *extends* `"renderConfig"` ? `object`\[`T`\] : `never`

### Returns

`void`
