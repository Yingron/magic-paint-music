/**
 * 全局状态管理 - Zustand Store
 *
 * 统一管理应用的所有状态，包括：
 * - 音频状态（音量、BPM、节拍器、效果器参数）
 * - 画布状态（画笔、颜色、笔触宽度）
 * - 协作状态（房间、用户列表）
 * - UI 状态（面板显示、主题）
 */
import { create } from 'zustand';
import type { InstrumentType, BrushConfig } from '../canvas/strokeCore';
import type { RoomInfo, UserInfo } from '@shared/protocol';

// 音频状态
interface AudioState {
  volume: number;
  isMuted: boolean;
  bpm: number;
  isMetronomeEnabled: boolean;
  harmonyMode: string;
  reverbParams: { decay: number; wet: number };
  delayParams: { time: string; feedback: number; wet: number };
  distortionAmount: number;
  isAudioReady: boolean;
  preloadProgress: number;
}

// 画布状态
interface CanvasState {
  currentBrush: BrushConfig | null;
  strokeWidth: number;
  isDrawing: boolean;
  selectedInstrument: InstrumentType;
}

// 协作状态
interface CollaborationState {
  isConnected: boolean;
  currentRoom: RoomInfo | null;
  currentUser: UserInfo | null;
  users: UserInfo[];
}

// UI 状态
interface UIState {
  showInstrumentPanel: boolean;
  showEffectPanel: boolean;
  showSettingsPanel: boolean;
  showRoomPanel: boolean;
  showHelpModal: boolean;
  theme: 'light' | 'dark';
}

// 主状态接口
interface AppState extends AudioState, CanvasState, CollaborationState, UIState {
  // 音频操作
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setBPM: (bpm: number) => void;
  toggleMetronome: () => void;
  setHarmonyMode: (mode: string) => void;
  setReverbParams: (decay: number, wet: number) => void;
  setDelayParams: (time: string, feedback: number, wet: number) => void;
  setDistortion: (amount: number) => void;
  setAudioReady: (ready: boolean) => void;
  setPreloadProgress: (progress: number) => void;

  // 画布操作
  setCurrentBrush: (brush: BrushConfig | null) => void;
  setStrokeWidth: (width: number) => void;
  setIsDrawing: (drawing: boolean) => void;
  setSelectedInstrument: (instrument: InstrumentType) => void;

  // 协作操作
  setConnected: (connected: boolean) => void;
  setCurrentRoom: (room: RoomInfo | null) => void;
  setCurrentUser: (user: UserInfo | null) => void;
  setUsers: (users: UserInfo[]) => void;
  addUser: (user: UserInfo) => void;
  removeUser: (userId: string) => void;

  // UI 操作
  toggleInstrumentPanel: () => void;
  toggleEffectPanel: () => void;
  toggleSettingsPanel: () => void;
  toggleRoomPanel: () => void;
  toggleHelpModal: () => void;
  setTheme: (theme: 'light' | 'dark') => void;

  // 重置状态
  resetAudioState: () => void;
  resetCollaborationState: () => void;
}

const initialAudioState: AudioState = {
  volume: 0.85,
  isMuted: false,
  bpm: 120,
  isMetronomeEnabled: false,
  harmonyMode: 'pentatonic',
  reverbParams: { decay: 2.4, wet: 0.3 },
  delayParams: { time: '4n', feedback: 0.3, wet: 0.25 },
  distortionAmount: 0,
  isAudioReady: false,
  preloadProgress: 0,
};

const initialCanvasState: CanvasState = {
  currentBrush: null,
  strokeWidth: 3,
  isDrawing: false,
  selectedInstrument: 'piano',
};

const initialCollaborationState: CollaborationState = {
  isConnected: false,
  currentRoom: null,
  currentUser: null,
  users: [],
};

const initialUIState: UIState = {
  showInstrumentPanel: true,
  showEffectPanel: false,
  showSettingsPanel: false,
  showRoomPanel: false,
  showHelpModal: false,
  theme: 'dark',
};

export const useStore = create<AppState>((set, get) => ({
  ...initialAudioState,
  ...initialCanvasState,
  ...initialCollaborationState,
  ...initialUIState,

  // 音频操作
  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),

  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),

  setBPM: (bpm) => set({ bpm: Math.max(60, Math.min(180, bpm)) }),

  toggleMetronome: () => set((state) => ({ isMetronomeEnabled: !state.isMetronomeEnabled })),

  setHarmonyMode: (mode) => set({ harmonyMode: mode }),

  setReverbParams: (decay, wet) => set({ reverbParams: { decay, wet } }),

  setDelayParams: (time, feedback, wet) => set({ delayParams: { time, feedback, wet } }),

  setDistortion: (amount) => set({ distortionAmount: amount }),

  setAudioReady: (ready) => set({ isAudioReady: ready }),

  setPreloadProgress: (progress) => set({ preloadProgress: progress }),

  // 画布操作
  setCurrentBrush: (brush) => set({ currentBrush: brush }),

  setStrokeWidth: (width) => set({ strokeWidth: Math.max(1, Math.min(20, width)) }),

  setIsDrawing: (drawing) => set({ isDrawing: drawing }),

  setSelectedInstrument: (instrument) => set({ selectedInstrument: instrument }),

  // 协作操作
  setConnected: (connected) => set({ isConnected: connected }),

  setCurrentRoom: (room) => set({ currentRoom: room }),

  setCurrentUser: (user) => set({ currentUser: user }),

  setUsers: (users) => set({ users }),

  addUser: (user) =>
    set((state) => ({
      users: [...state.users.filter((u) => u.id !== user.id), user],
    })),

  removeUser: (userId) =>
    set((state) => ({
      users: state.users.filter((u) => u.id !== userId),
    })),

  // UI 操作
  toggleInstrumentPanel: () =>
    set((state) => ({ showInstrumentPanel: !state.showInstrumentPanel })),

  toggleEffectPanel: () => set((state) => ({ showEffectPanel: !state.showEffectPanel })),

  toggleSettingsPanel: () => set((state) => ({ showSettingsPanel: !state.showSettingsPanel })),

  toggleRoomPanel: () => set((state) => ({ showRoomPanel: !state.showRoomPanel })),

  toggleHelpModal: () => set((state) => ({ showHelpModal: !state.showHelpModal })),

  setTheme: (theme) => {
    set({ theme });
    document.documentElement.classList.toggle('dark', theme === 'dark');
  },

  // 重置状态
  resetAudioState: () => set(initialAudioState),

  resetCollaborationState: () => set(initialCollaborationState),
}));

export type { AppState, AudioState, CanvasState, CollaborationState, UIState };
