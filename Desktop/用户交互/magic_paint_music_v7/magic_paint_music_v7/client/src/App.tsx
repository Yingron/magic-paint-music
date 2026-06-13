import { useMemo, useState } from 'react';
import { CanvasBoard } from './components/CanvasBoard';
import { MultiplayerCanvas } from './components/MultiplayerCanvas';
import { ProjectionBoard } from './modes/ProjectionBoard';

/**
 * 魔法涂鸦交响团 — 单人 / 多人 / 投影模式
 * 投影：?mode=projection&room=XXXXXX [&host=1 主持人]
 */
export default function App() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const mode = params.get('mode');

  if (mode === 'projection') {
    return <ProjectionBoard />;
  }

  const initial = params.get('view') === 'solo' ? 'solo' : 'multi';
  return <AppShell initialMode={initial} />;
}

function AppShell({ initialMode }: { initialMode: 'multi' | 'solo' }) {
  const [view, setView] = useState<'multi' | 'solo'>(initialMode);

  return (
    <div className='app'>
      <nav
        style={{
          position: 'fixed',
          right: 12,
          top: 12,
          zIndex: 100,
          display: 'flex',
          gap: 6,
        }}
        aria-label='模式切换'
      >
        <button
          type='button'
          onClick={() => setView('multi')}
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            border: 'none',
            background: view === 'multi' ? '#4f46e5' : '#3f3f5c',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12,
          }}
        >
          多人
        </button>
        <button
          type='button'
          onClick={() => setView('solo')}
          style={{
            padding: '6px 10px',
            borderRadius: 6,
            border: 'none',
            background: view === 'solo' ? '#4f46e5' : '#3f3f5c',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 12,
          }}
        >
          单人
        </button>
      </nav>
      {view === 'multi' ? <MultiplayerCanvas /> : <CanvasBoard />}
    </div>
  );
}
