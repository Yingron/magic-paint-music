/**
 * 共享工具栏 — 画笔、和谐模式、笔触粗细
 */
import type { HarmonyMode } from '../../../shared/protocol';
import { BRUSHES, type BrushConfig } from '../canvas/strokeCore';

export interface ToolbarProps {
  activeBrush: BrushConfig;
  onBrushChange: (brush: BrushConfig) => void;
  harmonyMode: HarmonyMode;
  onHarmonyChange: (mode: HarmonyMode) => void;
  strokeWidth: number;
  onStrokeWidthChange: (w: number) => void;
  mode: 'brush' | 'select';
  onModeChange: (mode: 'brush' | 'select') => void;
  disabled?: boolean;
  muted?: boolean;
  onMuteToggle?: () => void;
  selectedId?: string | null;
  extra?: React.ReactNode;
}

const HARMONY_LABELS: Record<HarmonyMode, string> = {
  pentatonic: '五声',
  major: '大调',
  minor: '小调',
  wholetone: '全音',
  blues: '布鲁斯',
  japanese: '日本',
  free: '自由',
  custom: '自定义',
};

export function Toolbar({
  activeBrush,
  onBrushChange,
  harmonyMode,
  onHarmonyChange,
  strokeWidth,
  onStrokeWidthChange,
  mode,
  onModeChange,
  disabled,
  muted,
  onMuteToggle,
  selectedId,
  extra,
}: ToolbarProps) {
  return (
    <>
      <div className='canvas-board__brushes' role='toolbar' aria-label='声音画笔'>
        {BRUSHES.map((b, idx) => (
          <button
            key={b.id}
            type='button'
            className={`brush-btn ${activeBrush.id === b.id ? 'brush-btn--active' : ''}`}
            style={{ '--brush-color': b.hex } as React.CSSProperties}
            onClick={() => onBrushChange(b)}
            disabled={disabled}
            aria-label={`${b.label}画笔，快捷键 ${idx + 1}`}
            aria-pressed={activeBrush.id === b.id}
          >
            <span className='brush-btn__dot' aria-hidden />
            <span className='brush-btn__icon' aria-hidden>
              {b.icon}
            </span>
            <span>{b.label}</span>
          </button>
        ))}
      </div>

      <div className='canvas-board__controls'>
        <label className='control-row'>
          <span>模式</span>
          <button
            type='button'
            className={`mode-btn ${mode === 'brush' ? 'mode-btn--active' : ''}`}
            onClick={() => onModeChange('brush')}
            disabled={disabled}
            aria-pressed={mode === 'brush'}
          >
            画笔
          </button>
          <button
            type='button'
            className={`mode-btn ${mode === 'select' ? 'mode-btn--active' : ''}`}
            onClick={() => onModeChange('select')}
            disabled={disabled}
            aria-pressed={mode === 'select'}
          >
            选择
          </button>
        </label>

        <label className='control-row'>
          <span>笔触粗细</span>
          <input
            type='range'
            min={2}
            max={12}
            value={strokeWidth}
            onChange={(e) => onStrokeWidthChange(Number(e.target.value))}
            disabled={disabled}
            aria-label='笔触粗细，越粗音量越大'
          />
          <span>{strokeWidth}px</span>
        </label>

        <label className='control-row'>
          <span>调式</span>
          <select
            value={harmonyMode}
            onChange={(e) => onHarmonyChange(e.target.value as HarmonyMode)}
            disabled={disabled}
            aria-label='和谐模式'
          >
            {(Object.keys(HARMONY_LABELS) as HarmonyMode[]).map((m) => (
              <option key={m} value={m}>
                {HARMONY_LABELS[m]}
              </option>
            ))}
          </select>
        </label>

        {onMuteToggle && (
          <button
            type='button'
            className='canvas-board__mute'
            onClick={onMuteToggle}
            aria-label='静音快捷键 M'
          >
            {muted ? '🔇 已静音' : '🔊 音量开'}
          </button>
        )}
      </div>

      <div className='canvas-board__status'>
        当前模式：<strong>{mode === 'brush' ? '画笔' : '选择'}</strong>
        {' · '}
        当前画笔：
        <strong style={{ color: activeBrush.hex }}>
          {activeBrush.icon} {activeBrush.label}
        </strong>
        {selectedId && mode === 'select' && (
          <span className='canvas-board__selected'> · 已选线条（可拖拽/旋转/拉伸）</span>
        )}
      </div>

      {extra}
    </>
  );
}
