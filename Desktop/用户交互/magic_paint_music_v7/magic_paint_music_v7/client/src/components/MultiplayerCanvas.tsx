/**
 * MultiplayerCanvas — 多人协作（CollabClient + 增量同步）
 *
 * 新增功能：
 * - 撤销/重做（Ctrl+Z / Ctrl+Y）
 * - 线条删除（Delete键 / 垃圾桶按钮）
 * - 显示其他用户实时光标
 * - 公开房间列表
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  HarmonyMode,
  UserProfile,
  RoomListItem,
  CursorPayload,
  DeleteStrokePayload,
  ChatMessage,
  UserRole,
} from '../../../shared/protocol';
import { ChatPanel } from '../ui/ChatPanel';
import { RoleSwitcher } from '../ui/RoleSwitcher';
import { PasswordDialog } from '../ui/PasswordDialog';
import { ReconnectBanner } from '../ui/ReconnectBanner';
import {
  BRUSHES,
  hexToNumber,
  setHarmonyMode,
  setMuted,
  isMuted,
  type BrushConfig,
} from '../canvas/strokeCore';
import { usePaintCanvas } from '../canvas/usePaintCanvas';
import { createCollabClient } from '../collaboration/collabClient';
import { Toolbar } from '../ui/Toolbar';
import { CanvasBoardStyles } from './CanvasBoard';
import type { AudioRecorder } from '../canvas/exportUtils';
import { createAudioRecorder } from '../canvas/exportUtils';
import { useNetworkStats } from '../hooks/useNetworkStats';
import { useFPS } from '../hooks/useFPS';
import { PerformancePanel } from './PerformancePanel';

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? '';

/** 用户光标信息 */
interface UserCursor {
  userId: string;
  x: number;
  y: number;
  user?: UserProfile;
  lastUpdate: number;
}

export function MultiplayerCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const collabRef = useRef(createCollabClient());
  const cursorLayerRef = useRef<HTMLDivElement>(null);

  const [sessionKey, setSessionKey] = useState(0);
  const userColorsRef = useRef<Map<string, string>>(new Map());

  const [activeBrush, setActiveBrush] = useState<BrushConfig>(BRUSHES[0]);
  const [harmonyMode, setHarmonyModeState] = useState<HarmonyMode>('pentatonic');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [audioReady, setAudioReady] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'brush' | 'select'>('brush');

  // 撤销/重做状态
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // 连接状态
  const [connected, setConnected] = useState(false);
  const [inRoom, setInRoom] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [userCount, setUserCount] = useState(0);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [localUser, setLocalUser] = useState<UserProfile | null>(null);
  const [roomInput, setRoomInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // 房间列表
  const [showRoomList, setShowRoomList] = useState(false);
  const [roomList, setRoomList] = useState<RoomListItem[]>([]);

  // 用户光标
  const [userCursors, setUserCursors] = useState<Map<string, UserCursor>>(new Map());
  const lastCursorEmitRef = useRef(0);

  // 音频录制
  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // 导出菜单
  const [showExportMenu, setShowExportMenu] = useState(false);

  // 聊天功能
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [showChat, setShowChat] = useState(false);

  // 观众模式
  const [currentRole, setCurrentRole] = useState<UserRole>('painter');

  // 私密房间密码
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [pendingRoomCode, setPendingRoomCode] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();

  // 私密房间创建
  const [isCreatingPrivateRoom, setIsCreatingPrivateRoom] = useState(false);
  const [privateRoomPassword, setPrivateRoomPassword] = useState('');

  // 重连状态
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);

  // 性能指标
  const socketRef = useRef<any>(null);
  const { networkStats, getSyncStatusConfig } = useNetworkStats(socketRef.current);
  const fpsStats = useFPS();

  const inRoomRef = useRef(inRoom);
  inRoomRef.current = inRoom;

  const localUserRef = useRef(localUser);
  localUserRef.current = localUser;

  const { api, ensureAudio } = usePaintCanvas(hostRef, activeBrush, {
    paintingEnabled: inRoom && mode === 'brush' && currentRole === 'painter',
    readOnly: mode === 'select' || currentRole === 'spectator',
    userId: localUser?.id ?? 'local',
    accentColor: localUser ? hexToNumber(localUser.color) : undefined,
    strokeWidth,
    onSelectedIdChange: setSelectedId,
    onStrokeStart: (p) => {
      const user = localUserRef.current;
      if (!inRoomRef.current || !user) return;
      collabRef.current.emitStrokeStart({ ...p, userId: user.id });
    },
    onStrokeMove: (p) => {
      const user = localUserRef.current;
      if (!inRoomRef.current || !user) return;
      collabRef.current.emitStrokeMove({ ...p, userId: user.id });
    },
    onStrokeComplete: (payload) => {
      if (!inRoomRef.current) return;
      collabRef.current.emitStrokeEnd({ stroke: payload, timestamp: Date.now() });
    },
    onTransformEnd: (payload) => {
      if (!inRoomRef.current) return;
      collabRef.current.emitTransform(payload);
    },
    onStrokeDelete: (payload, deletedStroke) => {
      // 删除线条时广播给其他用户
      if (!inRoomRef.current) return;
      collabRef.current.emitStrokeDelete(payload.strokeId);
    },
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

  useEffect(() => {
    const collab = createCollabClient();
    collabRef.current = collab;
    
    // 获取底层 socket 实例供网络状态监测使用
    socketRef.current = collab.underlyingSocket;
    
    collab.connect(SERVER_URL, {
      onConnect: () => {
        setConnected(true);
        setError(null);
      },
      onDisconnect: () => {
        setConnected(false);
        setInRoom(false);
        setRoomCode('');
        setUserCount(0);
        setUsers([]);
        setLocalUser(null);
        setUserCursors(new Map());
      },
      onRoomError: (msg) => {
        setError(msg);
        setLoading(false);
      },
      onRoomState: (state) => {
        for (const u of state.users) userColorsRef.current.set(u.id, u.color);
        setUsers(state.users);
        canvasApiRef.current.syncStrokes(state.strokes, userColorsRef.current);
        setLoading(false);
      },
      onStrokeStart: (p) => {
        const color = userColorsRef.current.get(p.userId) ?? '#ffffff';
        canvasApiRef.current.beginRemoteStroke(
          p.strokeId,
          p.brushId,
          hexToNumber(color),
          p.strokeWidth
        );
      },
      onStrokeMove: (p) => canvasApiRef.current.appendRemoteStroke(p.strokeId, p.points),
      onStrokeEnd: (p) => {
        const color = userColorsRef.current.get(p.stroke.userId);
        canvasApiRef.current.endRemoteStroke(p.stroke, color ? hexToNumber(color) : undefined);
      },
      onTransform: (t) => canvasApiRef.current.applyRemoteTransform(t),
      onUserJoined: (u) => {
        userColorsRef.current.set(u.id, u.color);
        setUsers((prev) => [...prev.filter((x) => x.id !== u.id), u]);
      },
      onUserRenamed: (u) => {
        setUsers((prev) => prev.map((user) => (user.id === u.id ? u : user)));
        setUserCursors((prev) => {
          const next = new Map(prev);
          const cursor = next.get(u.id);
          if (cursor) {
            next.set(u.id, { ...cursor, user: u });
          }
          return next;
        });
        if (localUser?.id === u.id) {
          setLocalUser(u);
          setPlayerName(u.name);
        }
      },
      onUserLeft: (u) => {
        setUsers((prev) => prev.filter((x) => x.id !== u.id));
        // 清除该用户的光标
        setUserCursors((prev) => {
          const next = new Map(prev);
          next.delete(u.id);
          return next;
        });
      },
      onUserCount: (count) => setUserCount(count),
      onStrokeClear: () => canvasApiRef.current.clearCanvas(),
      onStrokeDelete: (p: DeleteStrokePayload) => {
        canvasApiRef.current.deleteRemoteStroke(p.strokeId);
      },
      onCursorMove: (p: CursorPayload & { user?: UserProfile }) => {
        if (p.userId === localUserRef.current?.id) return; // 忽略自己的光标
        setUserCursors((prev) => {
          const next = new Map(prev);
          next.set(p.userId, {
            userId: p.userId,
            x: p.x,
            y: p.y,
            user: p.user,
            lastUpdate: Date.now(),
          });
          return next;
        });
      },
      // 聊天消息
      onChatMessage: (msg: ChatMessage) => {
        setChatMessages((prev) => {
          const next = [...prev, msg];
          // 限制最多 50 条消息
          if (next.length > 50) {
            return next.slice(-50);
          }
          return next;
        });
        // 如果聊天面板未打开，显示未读提示
        if (!showChat) {
          // 可以添加未读计数等
        }
      },
      // 聊天历史
      onChatHistory: (msgs: ChatMessage[]) => {
        setChatMessages(msgs.slice(-50));
      },
      // 角色变化
      onRoleChange: (userId: string, newRole: UserRole) => {
        if (userId === localUser?.id) {
          setCurrentRole(newRole);
          setLocalUser((prev) => (prev ? { ...prev, role: newRole } : null));
        }
        // 更新房间内用户列表
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      },
      // 重连中
      onReconnecting: (attempt: number, maxAttempts: number) => {
        setIsReconnecting(true);
        setReconnectAttempt(attempt);
      },
      // 重连成功
      onReconnect: (roomId: string) => {
        setIsReconnecting(false);
        setReconnectAttempt(0);
      },
    });

    return () => collab.disconnect();
  }, [sessionKey]);

  // 定期清理过期光标（超过5秒未更新）
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setUserCursors((prev) => {
        const next = new Map(prev);
        for (const [id, cursor] of next.entries()) {
          if (now - cursor.lastUpdate > 5000) {
            next.delete(id);
          }
        }
        return next.size === prev.size ? prev : next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const createRoom = useCallback(async () => {
    if (!collabRef.current.connected) {
      setError('未连接服务器，请稍后重试');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await collabRef.current.createRoom({
        isPrivate: isCreatingPrivateRoom,
        password: isCreatingPrivateRoom ? privateRoomPassword : undefined,
        role: currentRole,
      });
      setRoomCode(result.roomId);
      setRoomInput(result.roomId);
      setLocalUser(result.user);
      setPlayerName(result.user.name);
      userColorsRef.current.set(result.user.id, result.user.color);
      setInRoom(true);
      setIsCreatingPrivateRoom(false);
      setPrivateRoomPassword('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '创建房间失败');
    } finally {
      setLoading(false);
    }
  }, [isCreatingPrivateRoom, privateRoomPassword, currentRole]);

  const joinRoom = useCallback(
    async (code?: string, password?: string) => {
      const targetCode = code ?? roomInput.trim().toUpperCase();
      if (!targetCode || targetCode.length !== 6) {
        setError('请输入 6 位房间号');
        return;
      }
      if (!collabRef.current.connected) {
        setError('未连接服务器，请稍后重试');
        return;
      }
      setLoading(true);
      setError(null);
      setShowRoomList(false);
      try {
        const state = await collabRef.current.joinRoom(targetCode, {
          password,
          role: currentRole,
        });
        setRoomCode(state.roomId);
        setInRoom(true);
        setUsers(state.users);
        if (collabRef.current.user) {
          setLocalUser(collabRef.current.user);
          setPlayerName(collabRef.current.user.name);
          setCurrentRole(collabRef.current.user.role ?? 'painter');
          userColorsRef.current.set(collabRef.current.user.id, collabRef.current.user.color);
        }
        // 请求聊天历史
        collabRef.current.requestChatHistory();
      } catch (e) {
        const msg = e instanceof Error ? e.message : '加入房间失败';
        // 如果是密码错误，提示用户
        if (msg.includes('密码') || msg.includes('password')) {
          setPasswordError(msg);
          setPasswordDialogOpen(true);
          setPendingRoomCode(targetCode);
        } else {
          setError(msg);
        }
      } finally {
        setLoading(false);
      }
    },
    [roomInput, currentRole]
  );

  const handleLeaveRoom = useCallback(() => {
    canvasApiRef.current.clearCanvas();
    setInRoom(false);
    setRoomCode('');
    setUserCount(0);
    setUsers([]);
    setLocalUser(null);
    setError(null);
    setUserCursors(new Map());
    setSessionKey((k) => k + 1);
  }, []);

  const handleClearCanvas = useCallback(() => {
    if (inRoom) {
      collabRef.current.emitClear();
    } else {
      canvasApiRef.current.clearCanvas();
    }
  }, [inRoom]);

  const handleEnsureAudio = useCallback(async () => {
    await ensureAudio();
    setAudioReady(true);
  }, [ensureAudio]);

  const handleHarmonyChange = useCallback((mode: HarmonyMode) => {
    setHarmonyModeState(mode);
    setHarmonyMode(mode);
  }, []);

  const handleRename = useCallback(async () => {
    const newName = playerName.trim();
    if (!inRoom || !localUser || !newName) return;

    try {
      const updated = await collabRef.current.renameUser(newName);
      setLocalUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setUserCursors((prev) => {
        const next = new Map(prev);
        const cursor = next.get(updated.id);
        if (cursor) {
          next.set(updated.id, { ...cursor, user: updated });
        }
        return next;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : '改名失败');
    }
  }, [inRoom, localUser, playerName]);

  const handleModeChange = useCallback((newMode: 'brush' | 'select') => {
    setMode(newMode);
    if (newMode === 'brush') {
      setSelectedId(null);
    }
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
  const handleDeleteSelected = useCallback(async () => {
    const strokeId = selectedId;
    if (!strokeId) return;

    // 本地删除
    const deleted = canvasApiRef.current.deleteStroke(strokeId);
    if (!deleted) return;

    // 如果在房间内，广播删除消息
    if (inRoom) {
      try {
        await collabRef.current.emitStrokeDelete(strokeId);
      } catch (e) {
        console.error('删除线条广播失败:', e);
      }
    }

    setSelectedId(null);
  }, [selectedId, inRoom]);

  // 切换角色
  const handleRoleSwitch = useCallback(
    async (newRole: UserRole) => {
      if (!inRoom) return;
      try {
        await collabRef.current.switchRole(newRole);
        setCurrentRole(newRole);
        setLocalUser((prev) => (prev ? { ...prev, role: newRole } : null));
      } catch (e) {
        setError(e instanceof Error ? e.message : '切换角色失败');
      }
    },
    [inRoom]
  );

  // 发送聊天消息
  const handleSendChatMessage = useCallback(
    (content: string) => {
      if (!inRoom) return;
      collabRef.current.sendChatMessage(content);
    },
    [inRoom]
  );

  // 密码对话框提交
  const handlePasswordSubmit = useCallback(
    async (password: string) => {
      const targetCode = pendingRoomCode;
      if (!targetCode) return;

      // 先关闭对话框
      setPasswordDialogOpen(false);
      setPasswordError(undefined);

      try {
        // 等待加入结果
        await joinRoom(targetCode, password);
        // 成功后清除 pending 状态
        setPendingRoomCode(null);
      } catch (e) {
        // 如果是密码错误，重新打开对话框
        const msg = e instanceof Error ? e.message : '加入房间失败';
        if (msg.includes('密码') || msg.includes('password')) {
          setPasswordError(msg);
          setPasswordDialogOpen(true);
          // pendingRoomCode 保持不变
        } else {
          // 其他错误
          setError(msg);
          setPendingRoomCode(null);
        }
      }
    },
    [pendingRoomCode]
  );

  const handlePasswordCancel = useCallback(() => {
    setPasswordDialogOpen(false);
    setPendingRoomCode(null);
    setPasswordError(undefined);
  }, []);

  // 获取房间列表
  const handleShowRoomList = useCallback(async () => {
    if (!collabRef.current.connected) {
      setError('未连接服务器');
      return;
    }
    try {
      const rooms = await collabRef.current.getRoomList();
      setRoomList(rooms);
      setShowRoomList(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取房间列表失败');
    }
  }, []);

  // 导出 PNG
  const handleExportPNG = useCallback(async () => {
    try {
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      await canvasApiRef.current.exportPNG(`magic-paint-${timestamp}.png`);
      setShowExportMenu(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '导出 PNG 失败');
    }
  }, []);

  // 导出 MIDI
  const handleExportMIDI = useCallback(async () => {
    try {
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      await canvasApiRef.current.exportMIDI(`magic-paint-${timestamp}.mid`);
      setShowExportMenu(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '导出 MIDI 失败');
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
      setError(e instanceof Error ? e.message : '音频录制失败');
      setIsRecording(false);
    }
  }, [isRecording]);

  // 保存作品到云端
  const handleSaveToCloud = useCallback(async () => {
    if (!inRoom) return;
    try {
      const strokes = canvasApiRef.current.getAllStrokes();
      const response = await fetch(`${SERVER_URL}/api/works/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: localUser?.id,
          name: `房间 ${roomCode} 的作品`,
          strokes,
        }),
      });
      const result = await response.json();
      if (result.ok) {
        alert('作品已保存到云端！');
      } else {
        setError(result.error || '保存失败');
      }
      setShowExportMenu(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    }
  }, [inRoom, localUser, roomCode]);

  // 从云端加载作品
  const handleLoadFromCloud = useCallback(async () => {
    if (!inRoom) return;
    try {
      const userId = localUser?.id;
      const response = await fetch(`${SERVER_URL}/api/works/list?userId=${userId}`);
      const result = await response.json();
      if (!result.ok) {
        setError(result.error || '获取作品列表失败');
        return;
      }

      const works = result.works as Array<{
        id: string;
        name: string;
        strokeCount: number;
        createdAt: number;
      }>;
      if (works.length === 0) {
        alert('暂无保存的作品');
        return;
      }

      // 显示作品列表供选择（简单实现）
      const workId = works[0].id;
      const loadResponse = await fetch(`${SERVER_URL}/api/works/${workId}`);
      const loadResult = await loadResponse.json();

      if (loadResult.ok && loadResult.work) {
        canvasApiRef.current.syncStrokes(loadResult.work.strokes, userColorsRef.current);
        alert(`已加载作品: ${loadResult.work.name}`);
      } else {
        setError(loadResult.error || '加载失败');
      }
      setShowExportMenu(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    }
  }, [inRoom, localUser]);

  // 清理录制器
  useEffect(() => {
    return () => {
      if (audioRecorderRef.current) {
        audioRecorderRef.current.dispose();
      }
    };
  }, []);

  // 键盘快捷键
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!inRoom || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
        return;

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
  }, [inRoom, handleMuteToggle, handleUndo, handleRedo, handleDeleteSelected, selectedId]);

  // 光标位置同步
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!inRoom || !localUser) return;

      const now = Date.now();
      // 频率限制：每秒最多 10 次
      if (now - lastCursorEmitRef.current < 100) return;
      lastCursorEmitRef.current = now;

      const rect = hostRef.current?.getBoundingClientRect();
      if (!rect) return;

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      collabRef.current.emitCursorMove(x, y);
    },
    [inRoom, localUser]
  );

  const projectionUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?mode=projection&room=${roomCode}`
    : '';

  return (
    <div className='canvas-board'>
      <header className='canvas-board__toolbar'>
        <h1 className='canvas-board__title'>魔法涂鸦交响团 · 多人</h1>

        {!inRoom ? (
          <div className='room-panel'>
            <input
              type='text'
              placeholder='房间号 6 位'
              maxLength={6}
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              aria-label='房间号'
            />
            <div className='private-room-options'>
              <label className='private-room-checkbox'>
                <input
                  type='checkbox'
                  checked={isCreatingPrivateRoom}
                  onChange={(e) => setIsCreatingPrivateRoom(e.target.checked)}
                />
                🔒 私密房间
              </label>
              {isCreatingPrivateRoom && (
                <input
                  type='password'
                  placeholder='4-6位密码'
                  value={privateRoomPassword}
                  onChange={(e) => setPrivateRoomPassword(e.target.value.slice(0, 6))}
                  maxLength={6}
                  className='private-room-password'
                />
              )}
            </div>
            <button
              type='button'
              onClick={createRoom}
              disabled={
                loading || !connected || (isCreatingPrivateRoom && privateRoomPassword.length < 4)
              }
            >
              创建房间
            </button>
            <button type='button' onClick={() => joinRoom()} disabled={loading || !connected}>
              加入房间
            </button>
            <button
              type='button'
              onClick={handleShowRoomList}
              disabled={!connected}
              className='secondary'
            >
              浏览房间
            </button>
            {!connected && <span className='room-locked'>正在连接服务器…</span>}
            {error && <span className='room-error'>{error}</span>}
          </div>
        ) : (
          <div className='room-panel'>
            <span className='room-info'>
              房间 <strong>{roomCode}</strong> · 在线 {userCount} 人
            </span>
            <div className='rename-panel'>
              <input
                type='text'
                placeholder='当前昵称'
                maxLength={32}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                aria-label='当前昵称'
              />
              <button
                type='button'
                className='secondary'
                onClick={handleRename}
                disabled={!playerName.trim() || !inRoom || !localUser}
              >
                保存昵称
              </button>
            </div>
            <button type='button' className='secondary' onClick={handleLeaveRoom}>
              离开房间
            </button>
            {projectionUrl && (
              <a
                href={`${projectionUrl}&host=1`}
                target='_blank'
                rel='noreferrer'
                className='room-info'
                style={{ fontSize: '0.8rem' }}
              >
                打开展投影（主持人）
              </a>
            )}
          </div>
        )}

        {/* 房间列表弹窗 */}
        {showRoomList && (
          <div className='room-list-modal'>
            <div className='room-list-content'>
              <h3>公开房间列表</h3>
              {roomList.length === 0 ? (
                <p className='room-list-empty'>暂无活跃房间，请创建一个新房间</p>
              ) : (
                <ul className='room-list-items'>
                  {roomList.map((room) => (
                    <li key={room.roomId} className='room-list-item'>
                      <div className='room-list-item-info'>
                        <strong>{room.roomId}</strong>
                        <span>
                          {room.userCount}/{room.maxUsers} 人
                        </span>
                        <span>{room.strokeCount} 条线条</span>
                      </div>
                      <button
                        type='button'
                        onClick={() => joinRoom(room.roomId)}
                        disabled={room.userCount >= room.maxUsers}
                      >
                        {room.userCount >= room.maxUsers ? '已满' : '加入'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type='button'
                className='room-list-close'
                onClick={() => setShowRoomList(false)}
              >
                关闭
              </button>
            </div>
          </div>
        )}

        {inRoom && users.length > 0 && (
          <div className='user-list-inline' aria-label='在线用户'>
            {users.map((u) => (
              <span key={u.id} className='user-chip' style={{ borderColor: u.color }}>
                {u.role === 'spectator' ? '👁️' : '👤'} {u.name}
              </span>
            ))}
          </div>
        )}

        {/* 角色切换 */}
        {inRoom && <RoleSwitcher currentRole={currentRole} onSwitchRole={handleRoleSwitch} />}

        {/* 聊天开关 */}
        {inRoom && (
          <button
            type='button'
            className={`chat-toggle ${showChat ? 'chat-toggle--active' : ''}`}
            onClick={() => setShowChat(!showChat)}
          >
            💬 聊天
          </button>
        )}

        <p className='canvas-board__hint'>
          {inRoom ? '多人合奏 — 线条与声音实时同步' : '请先创建或加入房间'}
          {!audioReady && inRoom && ' · 点击画布启动音频'}
          {inRoom && ' · Ctrl+Z撤销 Ctrl+Y重做 Delete删除'}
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
          disabled={!inRoom}
          muted={muted}
          onMuteToggle={handleMuteToggle}
          selectedId={selectedId}
          extra={
            inRoom ? (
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
                  onClick={handleClearCanvas}
                  disabled={currentRole !== 'painter'}
                  title={currentRole !== 'painter' ? '只有画家可以清空画布' : '清空画布'}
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
                      <hr className='export-menu__divider' />
                      <button type='button' onClick={handleSaveToCloud}>
                        ☁️ 保存到云端
                      </button>
                      <button type='button' onClick={handleLoadFromCloud}>
                        📂 从云端加载
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : undefined
          }
        />
      </header>

      <div
        ref={hostRef}
        className='canvas-board__stage'
        onPointerDown={() => handleEnsureAudio()}
        onPointerMove={handlePointerMove}
      >
        {/* 用户光标显示层 */}
        {userCursors.size > 0 && (
          <div ref={cursorLayerRef} className='cursor-layer'>
            {[...userCursors.values()].map((cursor) => {
              const color =
                cursor.user?.color ?? userColorsRef.current.get(cursor.userId) ?? '#ffffff';
              const name = cursor.user?.name ?? '用户';
              const initial = name.charAt(0).toUpperCase();
              return (
                <div
                  key={cursor.userId}
                  className='user-cursor'
                  style={
                    {
                      left: cursor.x,
                      top: cursor.y,
                      '--cursor-color': color,
                    } as React.CSSProperties
                  }
                >
                  <div className='user-cursor-dot' />
                  <div className='user-cursor-name'>{initial}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 重连提示条 */}
      <ReconnectBanner isVisible={isReconnecting} attempt={reconnectAttempt} maxAttempts={5} />

      {/* 聊天面板 */}
      {inRoom && (
        <ChatPanel
          messages={chatMessages}
          currentUser={localUser}
          onSendMessage={handleSendChatMessage}
          isOpen={showChat}
          onToggle={() => setShowChat(!showChat)}
        />
      )}

      {/* 密码对话框 */}
      <PasswordDialog
        isOpen={passwordDialogOpen}
        roomName={pendingRoomCode ?? undefined}
        onSubmit={handlePasswordSubmit}
        onCancel={handlePasswordCancel}
        error={passwordError}
      />

      {/* 性能指标面板 */}
      <PerformancePanel
        networkStats={networkStats}
        fpsStats={fpsStats}
        syncStatusConfig={getSyncStatusConfig()}
      />

      <CanvasBoardStyles />
    </div>
  );
}
