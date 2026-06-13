/**
 * 投影/音乐会模式 — 只读全屏画布 + 主持人控制
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UserProfile } from '../../../shared/protocol';
import { BRUSHES, setMasterVolume, setMuted, hexToNumber } from '../canvas/strokeCore';
import { usePaintCanvas } from '../canvas/usePaintCanvas';
import { createCollabClient } from '../collaboration/collabClient';
import { CanvasBoardStyles } from '../components/CanvasBoard';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? '';

export function ProjectionBoard() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const roomId = params.get('room')?.toUpperCase() ?? '';
  const hostControls = params.get('host') === '1';

  const hostRef = useRef<HTMLDivElement>(null);
  const collabRef = useRef(createCollabClient());
  const userColorsRef = useRef<Map<string, string>>(new Map());

  const [connected, setConnected] = useState(false);
  const [inRoom, setInRoom] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userCount, setUserCount] = useState(0);
  const [masterVol, setMasterVolState] = useState(0.85);
  const [muted, setMutedState] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dummyBrush = BRUSHES[0];

  const { api, ensureAudio } = usePaintCanvas(hostRef, dummyBrush, {
    paintingEnabled: false,
    readOnly: true,
  });

  const apiRef = useRef(api);
  apiRef.current = api;

  // 检查服务器URL配置
  useEffect(() => {
    if (!SERVER_URL) {
      setError('服务器地址未配置。请确保设置了 VITE_SERVER_URL 环境变量。');
      console.error('[ProjectionBoard] 错误: VITE_SERVER_URL 未设置');
    }
  }, []);

  useEffect(() => {
    // 如果服务器URL未配置，不尝试连接
    if (!SERVER_URL) {
      return;
    }

    // 等待连接建立后再加入房间
    let connectionEstablished = false;
    let joinRoomTimeout: ReturnType<typeof setTimeout> | null = null;

    const collab = collabRef.current;
    collab.connect(SERVER_URL, {
      onConnect: () => {
        setConnected(true);
        setError(null);
        console.log('[ProjectionBoard] 已连接到服务器');
        connectionEstablished = true;

        // 连接建立后加入房间
        if (roomId) {
          console.log('[ProjectionBoard] 尝试加入房间:', roomId);
          collab.joinRoom(roomId).catch((e) => {
            setError(e.message);
            console.error('[ProjectionBoard] 加入房间失败:', e.message);
          });
        }
      },
      onDisconnect: () => {
        setConnected(false);
        setInRoom(false);
        connectionEstablished = false;
        console.log('[ProjectionBoard] 断开服务器连接');
      },
      onRoomError: (msg) => {
        setError(msg);
        console.error('[ProjectionBoard] 房间错误:', msg);
      },
      onRoomState: (state) => {
        console.log('[ProjectionBoard] 收到房间状态:', state.users.length, '用户,', state.strokes.length, '线条');
        for (const u of state.users) userColorsRef.current.set(u.id, u.color);
        setUsers(state.users);
        setUserCount(state.users.length);
        apiRef.current.syncStrokes(state.strokes, userColorsRef.current);
        setInRoom(true);
      },
      onStrokeStart: (p) => {
        const color = userColorsRef.current.get(p.userId) ?? '#ffffff';
        apiRef.current.beginRemoteStroke(p.strokeId, p.brushId, hexToNumber(color), p.strokeWidth);
      },
      onStrokeMove: (p) => apiRef.current.appendRemoteStroke(p.strokeId, p.points),
      onStrokeEnd: (p) => {
        const color = userColorsRef.current.get(p.stroke.userId);
        apiRef.current.endRemoteStroke(p.stroke, color ? hexToNumber(color) : undefined);
      },
      onTransform: (t) => apiRef.current.applyRemoteTransform(t),
      onUserJoined: (u) => {
        console.log('[ProjectionBoard] 用户加入:', u.name);
        userColorsRef.current.set(u.id, u.color);
        setUsers((prev) => [...prev.filter((x) => x.id !== u.id), u]);
        setUserCount((prev) => prev + 1);
      },
      onUserLeft: (u) => {
        console.log('[ProjectionBoard] 用户离开:', u.name);
        setUsers((prev) => prev.filter((x) => x.id !== u.id));
        setUserCount((prev) => Math.max(0, prev - 1));
      },
      onUserCount: (count: number) => {
        console.log('[ProjectionBoard] 用户数量更新:', count);
        setUserCount(count);
      },
      onStrokeClear: () => apiRef.current.clearCanvas(),
    });

    // 清理函数
    return () => {
      if (joinRoomTimeout) {
        clearTimeout(joinRoomTimeout);
      }
      collab.disconnect();
    };
  }, [roomId]);

  const handleStart = useCallback(async () => {
    await ensureAudio();
  }, [ensureAudio]);

  const handleVolume = useCallback((v: number) => {
    setMasterVolState(v);
    setMasterVolume(v);
  }, []);

  const handleMute = useCallback(() => {
    setMutedState((m) => {
      setMuted(!m);
      return !m;
    });
  }, []);

  const handleClear = useCallback(() => {
    if (hostControls) collabRef.current.emitClear();
  }, [hostControls]);

  return (
    <div className='canvas-board projection-board'>
      {hostControls && (
        <header className='canvas-board__toolbar projection-host'>
          <h1 className='canvas-board__title'>音乐会模式 · 主持人</h1>
          <p className='canvas-board__hint'>
            房间 {roomId || '—'} · {connected ? (inRoom ? '已连接' : '加入房间中…') : '连接中…'} · 在线 {userCount} 人
          </p>
          <div className='canvas-board__controls'>
            <label className='control-row'>
              <span>主音量</span>
              <input
                type='range'
                min={0}
                max={1}
                step={0.05}
                value={masterVol}
                onChange={(e) => handleVolume(Number(e.target.value))}
              />
            </label>
            <button type='button' className='canvas-board__mute' onClick={handleMute}>
              {muted ? '取消静音' : '静音'}
            </button>
            <button type='button' className='canvas-board__clear' onClick={handleClear}>
              清屏
            </button>
          </div>
          <div className='user-list'>
            {users.length > 0 ? (
              users.map((u) => (
                <span key={u.id} className='user-chip' style={{ borderColor: u.color }}>
                  {u.name}
                </span>
              ))
            ) : (
              <span className='user-chip' style={{ borderColor: '#666', color: '#999' }}>
                暂无参与者
              </span>
            )}
          </div>
          {error && <p className='room-error'>{error}</p>}
        </header>
      )}

      {!hostControls && !inRoom && (
        <div className='projection-overlay'>
          <button type='button' onClick={handleStart}>
            点击启动投影
          </button>
          {error && <p>{error}</p>}
        </div>
      )}

      <div
        ref={hostRef}
        className='canvas-board__stage projection-stage'
        onPointerDown={handleStart}
      />
      <CanvasBoardStyles />
      <style>{`
        .projection-board .projection-stage { flex: 1; }
        .projection-board:not(:has(.projection-host)) .canvas-board__stage { height: 100vh; }
        .projection-host { position: fixed; top: 0; left: 0; right: 0; z-index: 50; opacity: 0.92; }
        .projection-overlay {
          position: fixed; inset: 0; z-index: 40;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          background: rgba(0,0,0,0.4);
        }
        .projection-overlay button {
          padding: 12px 24px; border: none; border-radius: 8px;
          background: #4f46e5; color: #fff; font-size: 1rem; cursor: pointer;
        }
        .user-list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
        .user-chip {
          padding: 4px 10px; border-radius: 999px; border: 2px solid;
          font-size: 0.8rem; background: #1e1e36;
        }
      `}</style>
    </div>
  );
}
