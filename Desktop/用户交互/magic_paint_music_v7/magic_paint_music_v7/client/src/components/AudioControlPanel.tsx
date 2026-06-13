/**
 * 音频控制面板组件
 *
 * 功能：
 * - BPM 调节滑块（60-180）
 * - 节拍器开关
 * - 效果器控制（混响/延迟/失真）
 * - 音阶选择/自定义
 */
import { useCallback, useState, useEffect } from 'react';
import {
  getGlobalBPM,
  setGlobalBPM,
  isMetronomeEnabled,
  setMetronomeEnabled,
  getReverbParams,
  setReverbParams,
  getDelayParams,
  setDelayParams,
  getDistortionAmount,
  setDistortion,
} from '../audio/audioEngine';
import {
  getHarmonyMode,
  setHarmonyMode,
  setCustomScale,
  getCustomScale,
} from '../audio/scaleQuantizer';
import type { HarmonyMode } from '../../../shared/protocol';

interface AudioControlPanelProps {
  /** 面板是否展开 */
  isOpen: boolean;
  /** 切换展开状态 */
  onToggle: () => void;
}

const SCALE_PRESETS: { label: string; mode: HarmonyMode | 'custom' }[] = [
  { label: '五声音阶', mode: 'pentatonic' },
  { label: '大调', mode: 'major' },
  { label: '小调', mode: 'minor' },
  { label: '全音阶', mode: 'wholetone' },
  { label: '布鲁斯', mode: 'blues' },
  { label: '日本音阶', mode: 'japanese' },
  { label: '自由模式', mode: 'free' },
  { label: '自定义', mode: 'custom' },
];

export function AudioControlPanel({ isOpen, onToggle }: AudioControlPanelProps) {
  // BPM 状态
  const [bpm, setBpm] = useState(getGlobalBPM());

  // 节拍器状态
  const [metronome, setMetronome] = useState(isMetronomeEnabled());

  // 效果器状态
  const [reverbDecay, setReverbDecay] = useState(getReverbParams().decay);
  const [reverbWet, setReverbWet] = useState(getReverbParams().wet);
  const [delayTime, setDelayTime] = useState(getDelayParams().time);
  const [delayFeedback, setDelayFeedback] = useState(getDelayParams().feedback);
  const [delayWet, setDelayWet] = useState(getDelayParams().wet);
  const [distortionValue, setDistortionValue] = useState(getDistortionAmount());

  // 音阶状态
  const [harmonyMode, setHarmonyModeState] = useState<HarmonyMode | 'custom'>(getHarmonyMode());
  const [customScaleInput, setCustomScaleInput] = useState(getCustomScale()?.join(' ') || '');

  // BPM 变化
  const handleBpmChange = useCallback((value: number) => {
    setBpm(value);
    setGlobalBPM(value);
  }, []);

  // 节拍器切换
  const handleMetronomeToggle = useCallback(() => {
    const newValue = !metronome;
    setMetronome(newValue);
    setMetronomeEnabled(newValue);
  }, [metronome]);

  // 混响变化
  const handleReverbDecayChange = useCallback(
    (value: number) => {
      setReverbDecay(value);
      setReverbParams(value, reverbWet);
    },
    [reverbWet]
  );

  const handleReverbWetChange = useCallback(
    (value: number) => {
      setReverbWet(value);
      setReverbParams(reverbDecay, value);
    },
    [reverbDecay]
  );

  // 延迟变化
  const handleDelayFeedbackChange = useCallback(
    (value: number) => {
      setDelayFeedback(value);
      setDelayParams(delayTime, value, delayWet);
    },
    [delayTime, delayWet]
  );

  const handleDelayWetChange = useCallback(
    (value: number) => {
      setDelayWet(value);
      setDelayParams(delayTime, delayFeedback, value);
    },
    [delayTime, delayFeedback]
  );

  // 失真变化
  const handleDistortionChange = useCallback((value: number) => {
    setDistortionValue(value);
    setDistortion(value);
  }, []);

  // 音阶选择
  const handleScaleChange = useCallback((mode: HarmonyMode | 'custom') => {
    setHarmonyModeState(mode);
    if (mode === 'custom') {
      setHarmonyMode('pentatonic');
    } else {
      setHarmonyMode(mode as HarmonyMode);
    }
  }, []);

  // 自定义音阶
  const handleCustomScaleApply = useCallback(() => {
    const notes = customScaleInput.trim().split(/\s+/).filter(Boolean);
    if (notes.length > 0) {
      setCustomScale(notes);
      setHarmonyModeState('custom');
    }
  }, [customScaleInput]);

  return (
    <div className={`audio-control-panel ${isOpen ? 'audio-control-panel--open' : ''}`}>
      <button
        type='button'
        className='audio-control-panel__toggle'
        onClick={onToggle}
        title={isOpen ? '收起音频控制' : '展开音频控制'}
      >
        🎛️ {isOpen ? '▼' : '▶'}
      </button>

      {isOpen && (
        <div className='audio-control-panel__content'>
          <h3>🎵 音频控制</h3>

          {/* BPM 控制 */}
          <section className='control-section'>
            <h4>BPM 节拍</h4>
            <div className='control-row'>
              <input
                type='range'
                min='60'
                max='180'
                value={bpm}
                onChange={(e) => handleBpmChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{bpm}</span>
            </div>
            <div className='control-row'>
              <label className='checkbox-label'>
                <input type='checkbox' checked={metronome} onChange={handleMetronomeToggle} />
                🥁 节拍器
              </label>
            </div>
          </section>

          {/* 音阶控制 */}
          <section className='control-section'>
            <h4>音阶</h4>
            <div className='scale-presets'>
              {SCALE_PRESETS.map((preset) => (
                <button
                  key={preset.mode}
                  type='button'
                  className={`scale-btn ${harmonyMode === preset.mode ? 'scale-btn--active' : ''}`}
                  onClick={() => handleScaleChange(preset.mode)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {harmonyMode === 'custom' && (
              <div className='custom-scale-input'>
                <input
                  type='text'
                  value={customScaleInput}
                  onChange={(e) => setCustomScaleInput(e.target.value)}
                  placeholder='例如: C D E F# G A B'
                  className='text-input'
                />
                <button type='button' onClick={handleCustomScaleApply}>
                  应用
                </button>
              </div>
            )}
          </section>

          {/* 混响控制 */}
          <section className='control-section'>
            <h4>🌫️ 混响</h4>
            <div className='control-row'>
              <label>衰减</label>
              <input
                type='range'
                min='0.5'
                max='10'
                step='0.1'
                value={reverbDecay}
                onChange={(e) => handleReverbDecayChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{reverbDecay.toFixed(1)}</span>
            </div>
            <div className='control-row'>
              <label>干湿比</label>
              <input
                type='range'
                min='0'
                max='1'
                step='0.05'
                value={reverbWet}
                onChange={(e) => handleReverbWetChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{Math.round(reverbWet * 100)}%</span>
            </div>
          </section>

          {/* 延迟控制 */}
          <section className='control-section'>
            <h4>🔁 延迟</h4>
            <div className='control-row'>
              <label>反馈</label>
              <input
                type='range'
                min='0'
                max='0.8'
                step='0.05'
                value={delayFeedback}
                onChange={(e) => handleDelayFeedbackChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{Math.round(delayFeedback * 100)}%</span>
            </div>
            <div className='control-row'>
              <label>干湿比</label>
              <input
                type='range'
                min='0'
                max='1'
                step='0.05'
                value={delayWet}
                onChange={(e) => handleDelayWetChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{Math.round(delayWet * 100)}%</span>
            </div>
          </section>

          {/* 失真控制 */}
          <section className='control-section'>
            <h4>🔥 失真</h4>
            <div className='control-row'>
              <input
                type='range'
                min='0'
                max='1'
                step='0.05'
                value={distortionValue}
                onChange={(e) => handleDistortionChange(Number(e.target.value))}
                className='slider'
              />
              <span className='value-display'>{Math.round(distortionValue * 100)}%</span>
            </div>
          </section>
        </div>
      )}

      <style>{`
        .audio-control-panel {
          position: fixed;
          right: 16px;
          top: 50%;
          transform: translateY(-50%);
          z-index: 100;
        }

        .audio-control-panel__toggle {
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          background: #2a2a4a;
          border: 2px solid #4a4a6a;
          border-radius: 8px;
          padding: 10px 8px;
          color: #fff;
          cursor: pointer;
          font-size: 1.2rem;
          writing-mode: vertical-rl;
        }

        .audio-control-panel__content {
          position: absolute;
          right: 50px;
          top: 0;
          width: 280px;
          max-height: 70vh;
          overflow-y: auto;
          background: #1a1a2e;
          border: 1px solid #4a4a6a;
          border-radius: 12px;
          padding: 16px;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
        }

        .audio-control-panel__content h3 {
          margin: 0 0 16px 0;
          color: #fff;
          font-size: 1rem;
        }

        .control-section {
          margin-bottom: 16px;
          padding-bottom: 16px;
          border-bottom: 1px solid #333;
        }

        .control-section:last-child {
          border-bottom: none;
          margin-bottom: 0;
        }

        .control-section h4 {
          margin: 0 0 10px 0;
          color: #aaa;
          font-size: 0.85rem;
          font-weight: normal;
        }

        .control-row {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
        }

        .control-row label {
          color: #888;
          font-size: 0.8rem;
          min-width: 40px;
        }

        .slider {
          flex: 1;
          height: 4px;
          -webkit-appearance: none;
          appearance: none;
          background: #333;
          border-radius: 2px;
          outline: none;
        }

        .slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 14px;
          height: 14px;
          border-radius: 50%;
          background: #a855f7;
          cursor: pointer;
        }

        .value-display {
          min-width: 40px;
          text-align: right;
          color: #fff;
          font-size: 0.85rem;
          font-family: monospace;
        }

        .checkbox-label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #ccc;
          font-size: 0.85rem;
          cursor: pointer;
        }

        .checkbox-label input {
          width: 16px;
          height: 16px;
        }

        .scale-presets {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .scale-btn {
          padding: 4px 10px;
          background: #333;
          border: 1px solid #444;
          border-radius: 4px;
          color: #ccc;
          font-size: 0.75rem;
          cursor: pointer;
        }

        .scale-btn--active {
          background: #a855f7;
          border-color: #a855f7;
          color: #fff;
        }

        .custom-scale-input {
          display: flex;
          gap: 6px;
          margin-top: 8px;
        }

        .text-input {
          flex: 1;
          padding: 6px 8px;
          background: #333;
          border: 1px solid #444;
          border-radius: 4px;
          color: #fff;
          font-size: 0.8rem;
        }

        .text-input::placeholder {
          color: #666;
        }

        .custom-scale-input button {
          padding: 6px 12px;
          background: #a855f7;
          border: none;
          border-radius: 4px;
          color: #fff;
          font-size: 0.8rem;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}
