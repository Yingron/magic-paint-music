/**
 * CanvasBoard — 单人模式
 *
 * 新增功能：
 * - 撤销/重做（Ctrl+Z / Ctrl+Y）
 * - 线条删除（Delete键 / 垃圾桶按钮）
 * - 保存/导出功能（PNG/MIDI/WAV）
 * - 音频控制面板（BPM/节拍器/效果器/音阶）
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HarmonyMode } from '../../../shared/protocol';
import { BRUSHES, setHarmonyMode, setMuted, isMuted, type BrushConfig } from '../canvas/strokeCore';
import { usePaintCanvas } from '../canvas/usePaintCanvas';
import { Toolbar } from '../ui/Toolbar';
import { OnboardingGuide, OnboardingGuideStyles } from '../ui/OnboardingGuide';
import type { AudioRecorder } from '../canvas/exportUtils';
import { createAudioRecorder } from '../canvas/exportUtils';
import { AudioControlPanel } from './AudioControlPanel';

export type CanvasMode = 'brush' | 'select';

export function CanvasBoard() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [activeBrush, setActiveBrush] = useState<BrushConfig>(BRUSHES[0]);
  const [harmonyMode, setHarmonyModeState] = useState<HarmonyMode>('pentatonic');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [audioReady, setAudioReady] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<CanvasMode>('brush');

  // 撤销/重做状态
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // 音频录制
  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // 导出菜单
  const [showExportMenu, setShowExportMenu] = useState(false);

  // 音频控制面板
  const [showAudioPanel, setShowAudioPanel] = useState(false);

  const { api, ensureAudio } = usePaintCanvas(hostRef, activeBrush, {
    paintingEnabled: mode === 'brush',
    userId: 'local',
    strokeWidth,
    onSelectedIdChange: setSelectedId,
    onHistoryStateChange: (undo, redo) => {
      setCanUndo(undo);
      setCanRedo(redo);
    },
  });

  const canvasApiRef = useRef(api);
  canvasApiRef.current = api;

  useEffect(() => {
    setHarmonyMode(harmonyMode);
  }, [harmonyMode]);

  const handleEnsureAudio = useCallback(async () => {
    await ensureAudio();
    setAudioReady(true);
  }, [ensureAudio]);

  const handleModeChange = useCallback((newMode: CanvasMode) => {
    setMode(newMode);
    if (newMode === 'brush') {
      setSelectedId(null);
    }
  }, []);

  const handleHarmonyChange = useCallback((mode: HarmonyMode) => {
    setHarmonyModeState(mode);
    setHarmonyMode(mode);
  }, []);

  const handleMuteToggle = useCallback(() => {
    setMuted(!isMuted());
    setMutedState(isMuted());
  }, []);

  // 撤销
  const handleUndo = useCallback(() => {
    canvasApiRef.current.undo();
  }, []);

  // 重做
  const handleRedo = useCallback(() => {
    canvasApiRef.current.redo();
  }, []);

  // 删除选中线条
  const handleDeleteSelected = useCallback(() => {
    const strokeId = selectedId;
    if (!strokeId) return;
    canvasApiRef.current.deleteStroke(strokeId);
    setSelectedId(null);
  }, [selectedId]);

  // 导出 PNG
  const handleExportPNG = useCallback(async () => {
    try {
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      await canvasApiRef.current.exportPNG(`magic-paint-${timestamp}.png`);
      setShowExportMenu(false);
    } catch (e) {
      console.error('导出 PNG 失败:', e);
    }
  }, []);

  // 导出 MIDI
  const handleExportMIDI = useCallback(async () => {
    try {
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      await canvasApiRef.current.exportMIDI(`magic-paint-${timestamp}.mid`);
      setShowExportMenu(false);
    } catch (e) {
      console.error('导出 MIDI 失败:', e);
    }
  }, []);

  // 开始/停止音频录制
  const handleToggleRecording = useCallback(async () => {
    try {
      if (!audioRecorderRef.current) {
        audioRecorderRef.current = createAudioRecorder();
      }

      if (isRecording) {
        // 停止录制
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
        await audioRecorderRef.current.stop(`magic-paint-${timestamp}.wav`);
        setIsRecording(false);
      } else {
        // 开始录制
        await audioRecorderRef.current.start();
        setIsRecording(true);
      }
      setShowExportMenu(false);
    } catch (e) {
      console.error('音频录制失败:', e);
      setIsRecording(false);
    }
  }, [isRecording]);

  // 清理录制器
  useEffect(() => {
    return () => {
      if (audioRecorderRef.current) {
        audioRecorderRef.current.dispose();
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      // 数字键切换画笔
      if (e.key >= '1' && e.key <= '4') {
        setActiveBrush(BRUSHES[Number(e.key) - 1]);
        return;
      }

      // M 静音
      if (e.key.toLowerCase() === 'm') {
        handleMuteToggle();
        return;
      }

      // Ctrl+Z 撤销
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Ctrl+Y 或 Ctrl+Shift+Z 重做
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Delete 或 Backspace 删除选中线条
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleMuteToggle, handleUndo, handleRedo, handleDeleteSelected, selectedId]);

  return (
    <div className='canvas-board'>
      <header className='canvas-board__toolbar'>
        <h1 className='canvas-board__title'>魔法涂鸦交响团 · 单人</h1>
        <p className='canvas-board__hint'>
          画线即演奏 · 画圆循环 · 画直线琶音 · 轻点画鼓
          {!audioReady && ' · 点击画布启动音频'}
          {' · Ctrl+Z撤销 Ctrl+Y重做 Delete删除'}
        </p>

        <Toolbar
          activeBrush={activeBrush}
          onBrushChange={setActiveBrush}
          harmonyMode={harmonyMode}
          onHarmonyChange={handleHarmonyChange}
          strokeWidth={strokeWidth}
          onStrokeWidthChange={setStrokeWidth}
          mode={mode}
          onModeChange={handleModeChange}
          muted={muted}
          onMuteToggle={handleMuteToggle}
          selectedId={selectedId}
          extra={
            <div className='toolbar-extra'>
              <button
                type='button'
                className='toolbar-btn'
                onClick={handleUndo}
                disabled={!canUndo}
                aria-label='撤销 Ctrl+Z'
                title='撤销 Ctrl+Z'
              >
                ↶
              </button>
              <button
                type='button'
                className='toolbar-btn'
                onClick={handleRedo}
                disabled={!canRedo}
                aria-label='重做 Ctrl+Y'
                title='重做 Ctrl+Y'
              >
                ↷
              </button>
              <button
                type='button'
                className='toolbar-btn toolbar-btn--delete'
                onClick={handleDeleteSelected}
                disabled={!selectedId}
                aria-label='删除选中线条 Delete'
                title='删除选中线条 Delete'
              >
                🗑
              </button>
              <button
                type='button'
                className='canvas-board__clear'
                onClick={() => api.clearCanvas()}
              >
                清空画布
              </button>
              {/* 导出按钮 */}
              <div className='export-dropdown'>
                <button
                  type='button'
                  className='toolbar-btn toolbar-btn--export'
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  aria-label='导出'
                  title='导出'
                >
                  💾
                </button>
                {showExportMenu && (
                  <div className='export-menu'>
                    <button type='button' onClick={handleExportPNG}>
                      导出 PNG 图片
                    </button>
                    <button type='button' onClick={handleExportMIDI}>
                      导出 MIDI 文件
                    </button>
                    <button
                      type='button'
                      onClick={handleToggleRecording}
                      className={isRecording ? 'recording' : ''}
                    >
                      {isRecording ? '⏹ 停止录制' : '🎙 开始录制'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          }
        />
      </header>
      <div
        ref={hostRef}
        className='canvas-board__stage'
        onPointerDown={() => handleEnsureAudio()}
      />
      <OnboardingGuide />
      <AudioControlPanel
        isOpen={showAudioPanel}
        onToggle={() => setShowAudioPanel(!showAudioPanel)}
      />
      <CanvasBoardStyles />
      <OnboardingGuideStyles />
    </div>
  );
}

export function CanvasBoardStyles() {
  return (
    <style>{`
      .canvas-board {
        display: flex;
        flex-direction: column;
        height: 100vh;
        background: #0c0c14;
        color: #e8e8f0;
        font-family: 'Segoe UI', system-ui, sans-serif;
      }
      .canvas-board__toolbar {
        padding: 12px 16px;
        background: #16162a;
        border-bottom: 1px solid #2a2a44;
        flex-shrink: 0;
      }
      .canvas-board__title { margin: 0 0 4px; font-size: 1.25rem; font-weight: 700; }
      .canvas-board__hint { margin: 0 0 10px; font-size: 0.8rem; color: #8888aa; }
      .canvas-board__brushes { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
      .brush-btn {
        display: flex; align-items: center; gap: 6px;
        padding: 8px 14px; border: 2px solid transparent; border-radius: 8px;
        background: #1e1e36; color: #ccc; cursor: pointer; font-size: 0.9rem;
      }
      .brush-btn:hover:not(:disabled) { background: #282848; }
      .brush-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .brush-btn--active { border-color: var(--brush-color); background: #252545; color: #fff; }
      .brush-btn__dot { width: 12px; height: 12px; border-radius: 50%; background: var(--brush-color); }
      .brush-btn__icon { font-size: 1rem; }
      .canvas-board__controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: 8px 0; }
      .control-row { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #aaa; }
      .control-row input[type=range] { width: 100px; }
      .mode-btn, .canvas-board__clear {
        padding: 6px 10px; border-radius: 8px; border: 1px solid transparent;
        background: #252545; color: #ddd; cursor: pointer; font-size: 0.85rem;
      }
      .mode-btn:hover:not(:disabled), .canvas-board__clear:hover:not(:disabled) {
        background: #34345c;
      }
      .mode-btn--active {
        border-color: #8b5cf6;
        background: #39397a;
        color: #fff;
      }
      .control-row select {
        padding: 4px 8px; border-radius: 6px; border: 1px solid #3a3a5c;
        background: #1a1a2e; color: #eee;
      }
      .canvas-board__status { margin-top: 4px; font-size: 0.85rem; color: #aaa; }
      .canvas-board__selected { color: #fbbf24; }
      .canvas-board__clear {
        margin-top: 4px; padding: 6px 12px; border: none; border-radius: 6px;
        background: #3f3f5c; color: #eee; cursor: pointer; font-size: 0.8rem;
      }
      .canvas-board__clear:hover:not(:disabled) { background: #52527a; }
      .canvas-board__clear:disabled { opacity: 0.5; cursor: not-allowed; }
      .canvas-board__mute {
        margin-top: 4px; padding: 6px 12px; border: none; border-radius: 6px;
        background: #3f3f5c; color: #eee; cursor: pointer; font-size: 0.8rem;
      }
      .canvas-board__mute:hover:not(:disabled) { background: #52527a; }
      .canvas-board__stage { flex: 1; min-height: 0; position: relative; overflow: hidden; touch-action: none; }
      .canvas-board__stage canvas { display: block; touch-action: none; }
      .room-panel { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 10px; }
      .room-panel input {
        padding: 6px 10px; border-radius: 6px; border: 1px solid #3a3a5c;
        background: #1a1a2e; color: #eee; width: 120px; text-transform: uppercase;
      }
      .room-panel button {
        padding: 6px 12px; border: none; border-radius: 6px;
        background: #4f46e5; color: #fff; cursor: pointer; font-size: 0.85rem;
      }
      .room-panel button:hover:not(:disabled) { background: #6366f1; }
      .room-panel button:disabled { opacity: 0.5; }
      .room-panel button.secondary { background: #3f3f5c; }
      .room-panel button.secondary:hover { background: #52527a; }
      .room-panel .room-info { color: #a5b4fc; font-size: 0.9rem; }
      .room-panel .room-error { color: #f87171; font-size: 0.85rem; width: 100%; }
      .room-panel .room-locked { color: #fbbf24; font-size: 0.8rem; }
      .user-list-inline { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
      .user-chip {
        padding: 2px 8px; border-radius: 999px; border: 2px solid;
        font-size: 0.75rem; background: #1e1e36;
      }

      /* 私密房间选项 */
      .private-room-options {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        margin: 8px 0;
        width: 100%;
      }
      .private-room-checkbox {
        display: flex;
        align-items: center;
        gap: 4px;
        color: #a5b4fc;
        font-size: 0.85rem;
        cursor: pointer;
      }
      .private-room-checkbox input {
        cursor: pointer;
      }
      .private-room-password {
        padding: 6px 10px;
        border: 1px solid #4f4f7a;
        border-radius: 6px;
        background: #1e1e36;
        color: #e2e8f0;
        font-size: 0.85rem;
        width: 100px;
      }
      .private-room-password:focus {
        outline: none;
        border-color: #6366f1;
      }

      /* 密码对话框 */
      .dialog-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
      }
      .dialog {
        background: #1e1e36;
        border: 1px solid #4f4f7a;
        border-radius: 12px;
        padding: 24px;
        min-width: 300px;
        max-width: 400px;
      }
      .dialog__title {
        margin: 0 0 12px 0;
        color: #e2e8f0;
        font-size: 1.1rem;
      }
      .dialog__text {
        margin: 0 0 16px 0;
        color: #a5b4fc;
        font-size: 0.9rem;
      }
      .dialog__input {
        width: 100%;
        padding: 10px 12px;
        border: 1px solid #4f4f7a;
        border-radius: 6px;
        background: #12121f;
        color: #e2e8f0;
        font-size: 1rem;
        box-sizing: border-box;
      }
      .dialog__input:focus {
        outline: none;
        border-color: #6366f1;
      }
      .dialog__error {
        color: #f87171;
        font-size: 0.85rem;
        margin: 8px 0 0 0;
      }
      .dialog__actions {
        display: flex;
        gap: 8px;
        margin-top: 16px;
        justify-content: flex-end;
      }
      .dialog__btn {
        padding: 8px 16px;
        border: none;
        border-radius: 6px;
        font-size: 0.9rem;
        cursor: pointer;
      }
      .dialog__btn--cancel {
        background: #3f3f5c;
        color: #e2e8f0;
      }
      .dialog__btn--cancel:hover {
        background: #52527a;
      }
      .dialog__btn--submit {
        background: #6366f1;
        color: white;
      }
      .dialog__btn--submit:hover:not(:disabled) {
        background: #4f46e5;
      }
      .dialog__btn--submit:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      /* 工具栏额外按钮 */
      .toolbar-extra {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        margin-top: 8px;
      }
      .toolbar-btn {
        padding: 6px 10px;
        border: none;
        border-radius: 6px;
        background: #3f3f5c;
        color: #eee;
        cursor: pointer;
        font-size: 1rem;
        min-width: 32px;
      }
      .toolbar-btn:hover:not(:disabled) {
        background: #52527a;
      }
      .toolbar-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }
      .toolbar-btn--delete {
        background: #7f1d1d;
      }
      .toolbar-btn--delete:hover:not(:disabled) {
        background: #991b1b;
      }

      /* 房间列表弹窗 */
      .room-list-modal {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.6);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 1000;
      }
      .room-list-content {
        background: #16162a;
        border-radius: 12px;
        padding: 20px;
        max-width: 400px;
        width: 90%;
        max-height: 80vh;
        overflow-y: auto;
      }
      .room-list-content h3 {
        margin: 0 0 16px;
        font-size: 1.1rem;
        color: #a5b4fc;
      }
      .room-list-empty {
        color: #8888aa;
        font-size: 0.9rem;
        margin: 0 0 16px;
      }
      .room-list-items {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .room-list-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px;
        background: #1e1e36;
        border-radius: 8px;
        margin-bottom: 8px;
      }
      .room-list-item-info {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .room-list-item-info strong {
        color: #fbbf24;
        font-size: 1rem;
      }
      .room-list-item-info span {
        color: #8888aa;
        font-size: 0.8rem;
      }
      .room-list-item button {
        padding: 6px 16px;
        border: none;
        border-radius: 6px;
        background: #4f46e5;
        color: #fff;
        cursor: pointer;
        font-size: 0.85rem;
      }
      .room-list-item button:hover:not(:disabled) {
        background: #6366f1;
      }
      .room-list-item button:disabled {
        background: #3f3f5c;
        color: #8888aa;
        cursor: not-allowed;
      }
      .room-list-close {
        margin-top: 16px;
        width: 100%;
        padding: 10px;
        border: none;
        border-radius: 8px;
        background: #3f3f5c;
        color: #eee;
        cursor: pointer;
        font-size: 0.9rem;
      }
      .room-list-close:hover {
        background: #52527a;
      }

      /* 用户光标 */
      .cursor-layer {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: none;
        z-index: 100;
      }
      .user-cursor {
        position: absolute;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        pointer-events: none;
        transition: left 0.1s ease-out, top 0.1s ease-out;
      }
      .user-cursor-dot {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: var(--cursor-color);
        border: 2px solid rgba(255, 255, 255, 0.8);
        box-shadow: 0 0 8px var(--cursor-color);
      }
      .user-cursor-name {
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--cursor-color);
        color: #fff;
        font-size: 0.7rem;
        font-weight: 600;
        text-transform: uppercase;
      }

      /* 导出菜单 */
      .export-dropdown {
        position: relative;
        display: inline-block;
      }
      .toolbar-btn--export {
        background: #2d4a6f;
      }
      .toolbar-btn--export:hover:not(:disabled) {
        background: #3d5a7f;
      }
      .export-menu {
        position: absolute;
        top: 100%;
        left: 0;
        margin-top: 4px;
        background: #1e1e36;
        border-radius: 8px;
        padding: 8px;
        min-width: 160px;
        z-index: 200;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      }
      .export-menu button {
        display: block;
        width: 100%;
        padding: 8px 12px;
        margin-bottom: 4px;
        border: none;
        border-radius: 6px;
        background: #252545;
        color: #ddd;
        cursor: pointer;
        font-size: 0.85rem;
        text-align: left;
      }
      .export-menu button:hover {
        background: #34345c;
      }
      .export-menu button:last-child {
        margin-bottom: 0;
      }
      .export-menu button.recording {
        background: #7f1d1d;
        color: #fff;
      }
      .export-menu button.recording:hover {
        background: #991b1b;
      }
    `}</style>
  );
}
