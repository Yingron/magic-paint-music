[**魔法涂鸦交响团 API 文档**](../../../../README.md)

***

[魔法涂鸦交响团 API 文档](../../../../modules.md) / client/src/canvas/strokeCore

# client/src/canvas/strokeCore

## Interfaces

- [BrushConfig](interfaces/BrushConfig.md)
- [StrokePayload](interfaces/StrokePayload.md)
- [StrokeRecord](interfaces/StrokeRecord.md)
- [TransformPayload](interfaces/TransformPayload.md)

## Type Aliases

- [AudioState](type-aliases/AudioState.md)
- [HandleKind](type-aliases/HandleKind.md)
- [InstrumentType](type-aliases/InstrumentType.md)
- [NoteDuration](type-aliases/NoteDuration.md)
- [TimedPoint](type-aliases/TimedPoint.md)

## Variables

- [BRUSHES](variables/BRUSHES.md)
- [MAX\_STROKE\_POINTS](variables/MAX_STROKE_POINTS.md)
- [MAX\_STROKES](variables/MAX_STROKES.md)
- [MOVE\_THROTTLE\_MS](variables/MOVE_THROTTLE_MS.md)

## Functions

- [centroid](functions/centroid.md)
- [computeAvgSpeed](functions/computeAvgSpeed.md)
- [detectShape](functions/detectShape.md)
- [dist](functions/dist.md)
- [drawStrokeLine](functions/drawStrokeLine.md)
- [getBrushById](functions/getBrushById.md)
- [hexToNumber](functions/hexToNumber.md)
- [pathLength](functions/pathLength.md)
- [redrawStrokeContainer](functions/redrawStrokeContainer.md)
- [samplePointAt](functions/samplePointAt.md)
- [strokeToPayload](functions/strokeToPayload.md)
- [toLocalPoints](functions/toLocalPoints.md)
- [updateGlow](functions/updateGlow.md)
- [worldPoints](functions/worldPoints.md)

## References

### applyAudioParams

Re-exports [applyAudioParams](../../audio/audioEngine/functions/applyAudioParams.md)

***

### BrushId

Re-exports [BrushId](../../../../shared/protocol/type-aliases/BrushId.md)

***

### cloneStrokeMelody

Re-exports [cloneStrokeMelody](../../audio/audioEngine/functions/cloneStrokeMelody.md)

***

### createInstrument

Re-exports [createInstrument](../../audio/audioEngine/functions/createInstrument.md)

***

### createStrokeAudio

Re-exports [createStrokeAudio](../../audio/audioEngine/functions/createStrokeAudio.md)

***

### disposeAudio

Re-exports [disposeAudio](../../audio/audioEngine/functions/disposeAudio.md)

***

### ensureAudioStarted

Re-exports [ensureAudioStarted](../../audio/audioEngine/functions/ensureAudioStarted.md)

***

### getCustomScale

Re-exports [getCustomScale](../../audio/scaleQuantizer/functions/getCustomScale.md)

***

### getDelayParams

Re-exports [getDelayParams](../../audio/audioEngine/functions/getDelayParams.md)

***

### getDistortionAmount

Re-exports [getDistortionAmount](../../audio/audioEngine/functions/getDistortionAmount.md)

***

### getGlobalBPM

Re-exports [getGlobalBPM](../../audio/audioEngine/functions/getGlobalBPM.md)

***

### getHarmonyMode

Re-exports [getHarmonyMode](../../audio/scaleQuantizer/functions/getHarmonyMode.md)

***

### getReverbParams

Re-exports [getReverbParams](../../audio/audioEngine/functions/getReverbParams.md)

***

### HarmonyMode

Re-exports [HarmonyMode](../../../../shared/protocol/type-aliases/HarmonyMode.md)

***

### isMetronomeEnabled

Re-exports [isMetronomeEnabled](../../audio/audioEngine/functions/isMetronomeEnabled.md)

***

### isMuted

Re-exports [isMuted](../../audio/audioEngine/functions/isMuted.md)

***

### setCustomScale

Re-exports [setCustomScale](../../audio/scaleQuantizer/functions/setCustomScale.md)

***

### setDelayParams

Re-exports [setDelayParams](../../audio/audioEngine/functions/setDelayParams.md)

***

### setDistortion

Re-exports [setDistortion](../../audio/audioEngine/functions/setDistortion.md)

***

### setGlobalBPM

Re-exports [setGlobalBPM](../../audio/audioEngine/functions/setGlobalBPM.md)

***

### setHarmonyMode

Re-exports [setHarmonyMode](../../audio/scaleQuantizer/functions/setHarmonyMode.md)

***

### setMasterVolume

Re-exports [setMasterVolume](../../audio/audioEngine/functions/setMasterVolume.md)

***

### setMetronomeEnabled

Re-exports [setMetronomeEnabled](../../audio/audioEngine/functions/setMetronomeEnabled.md)

***

### setMuted

Re-exports [setMuted](../../audio/audioEngine/functions/setMuted.md)

***

### setReverbParams

Re-exports [setReverbParams](../../audio/audioEngine/functions/setReverbParams.md)

***

### speedToDuration

Re-exports [speedToDuration](../../audio/audioEngine/functions/speedToDuration.md)

***

### speedToVelocity

Re-exports [speedToVelocity](../../audio/audioEngine/functions/speedToVelocity.md)

***

### StrokeAudio

Re-exports [StrokeAudio](../../audio/audioEngine/interfaces/StrokeAudio.md)

***

### StrokeShape

Re-exports [StrokeShape](../../../../shared/protocol/type-aliases/StrokeShape.md)

***

### triggerNote

Re-exports [triggerNote](../../audio/audioEngine/functions/triggerNote.md)
