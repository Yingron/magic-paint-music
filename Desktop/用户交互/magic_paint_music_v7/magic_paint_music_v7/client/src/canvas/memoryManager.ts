/**
 * 内存管理器 - 音频实例生命周期管理
 *
 * 优化策略：
 * 1. 超过 60 秒未播放的线条，暂停音频并释放合成器资源
 * 2. 用户重新交互时重新创建音频实例
 * 3. 全局限制最多 80 个活跃音频实例
 * 4. 超出时按 LRU（最久未使用）策略停用最老的实例
 * 5. 动态并发控制（根据设备性能自动调整）
 */
import type { StrokeRecord, StrokeAudio } from './strokeCore';
import { computeAvgSpeed, createStrokeAudio, disposeAudio } from './strokeCore';
import type { StrokeShape } from '../../../shared/protocol';
import { getMaxConcurrentNotes, getAudioStats } from '../audio/audioBenchmark';

// 配置
export const MEMORY_CONFIG = {
  // 音频休眠超时时间（毫秒）
  SLEEP_TIMEOUT_MS: 60000,
  // 最大活跃音频实例数（基准值，会根据设备性能动态调整）
  MAX_ACTIVE_AUDIO_INSTANCES: 80,
  // 检查间隔（毫秒）
  CHECK_INTERVAL_MS: 30000,
};

/**
 * 获取当前最大活跃音频实例数（考虑动态并发控制）
 */
export function getEffectiveMaxInstances(): number {
  const maxNotes = getMaxConcurrentNotes();
  // 活跃实例数不应超过最大并发音符数的 2.5 倍
  return Math.min(MEMORY_CONFIG.MAX_ACTIVE_AUDIO_INSTANCES, maxNotes * 2.5);
}

/**
 * 检查线条是否应该休眠
 */
export function shouldSleep(stroke: StrokeRecord): boolean {
  // 如果已经处于休眠状态，不需要再次休眠
  if (stroke.audioState === 'sleeping') return false;
  
  // 如果没有音频实例，不需要休眠
  if (!stroke.audio) return false;
  
  const now = Date.now();
  return now - stroke.lastActiveTime > MEMORY_CONFIG.SLEEP_TIMEOUT_MS;
}

/**
 * 休眠线条的音频实例
 */
export function sleepAudio(stroke: StrokeRecord): void {
  if (stroke.audioState === 'sleeping') return;

  // 停止并释放音频资源
  if (stroke.audio) {
    // 停止循环
    stroke.audio.loop?.stop();
    stroke.audio.pattern?.stop();

    // 释放资源
    disposeAudio(stroke.audio);
    stroke.audio = null;
  }

  stroke.audioState = 'sleeping';
  console.log(`[MemoryManager] 休眠线条音频: ${stroke.id}`);
}

/**
 * 唤醒线条的音频实例
 */
export function wakeAudio(stroke: StrokeRecord): void {
  if (stroke.audioState === 'active') return;

  // 重新创建音频实例
  const avgSpeed = stroke.avgSpeed ?? computeAvgSpeed(stroke.localPoints);
  createStrokeAudio(stroke, avgSpeed);

  // 如果成功创建，恢复状态
  if (stroke.audio) {
    stroke.audioState = 'active';
    stroke.lastActiveTime = Date.now();

    // 恢复之前的音频参数
    stroke.audio.stretchFactor = stroke.stretchFactor;
    stroke.audio.rotationSemitones =
      stroke.brush.instrument === 'drums' ? 0 : Math.round((stroke.rotation * 180) / Math.PI / 10);
    stroke.audio.pan = Math.max(-1, Math.min(1, stroke.rotation / Math.PI));

    // 启动循环
    if (stroke.audio.loop) {
      stroke.audio.loop.start(0);
    } else if (stroke.audio.pattern) {
      stroke.audio.pattern.start(0);
    }

    console.log(`[MemoryManager] 唤醒线条音频: ${stroke.id}`);
  }
}

/**
 * 更新线条的活跃时间
 */
export function updateActiveTime(stroke: StrokeRecord): void {
  stroke.lastActiveTime = Date.now();

  // 如果处于休眠状态，自动唤醒
  if (stroke.audioState === 'sleeping') {
    wakeAudio(stroke);
  }
}

/**
 * 清理所有休眠的音频实例
 */
export function cleanupAllAudio(strokes: StrokeRecord[]): void {
  for (const stroke of strokes) {
    if (stroke.audio) {
      disposeAudio(stroke.audio);
      stroke.audio = null;
    }
    stroke.audioState = 'sleeping';
  }
  console.log('[MemoryManager] 已清理所有音频实例');
}

/**
 * 停止所有音频播放（但保留实例）
 */
export function stopAllAudio(strokes: StrokeRecord[]): void {
  for (const stroke of strokes) {
    if (stroke.audio) {
      stroke.audio.loop?.stop();
      stroke.audio.pattern?.stop();
    }
  }
  console.log('[MemoryManager] 已停止所有音频播放');
}

/**
 * 执行内存清理检查
 */
export function performMemoryCleanup(strokes: StrokeRecord[]): void {
  // 1. 检查需要休眠的线条
  for (const stroke of strokes) {
    if (shouldSleep(stroke)) {
      sleepAudio(stroke);
    }
  }

  // 2. 获取有效的最大实例数（考虑动态并发控制）
  const effectiveMax = getEffectiveMaxInstances();

  // 3. 检查活跃实例数量是否超限
  const activeCount = strokes.filter((s) => s.audioState === 'active' && s.audio).length;

  if (activeCount > effectiveMax) {
    // 按最后活跃时间排序，找出需要休眠的
    const sorted = strokes
      .filter((s) => s.audioState === 'active' && s.audio)
      .sort((a, b) => a.lastActiveTime - b.lastActiveTime);

    const excess = activeCount - effectiveMax;
    for (let i = 0; i < excess; i++) {
      sleepAudio(sorted[i]);
    }

    console.log(`[MemoryManager] 超出活跃实例限制 (${effectiveMax})，已休眠 ${excess} 个实例`);
  }
}

/**
 * 获取内存使用统计
 */
export function getMemoryStats(strokes: StrokeRecord[]): {
  totalStrokes: number;
  activeAudioCount: number;
  sleepingAudioCount: number;
  avgLastActiveTime: number;
  maxConcurrentNotes: number;
  effectiveMaxInstances: number;
} {
  const active = strokes.filter((s) => s.audioState === 'active');
  const sleeping = strokes.filter((s) => s.audioState === 'sleeping');

  const avgLastActiveTime =
    strokes.length > 0 ? strokes.reduce((sum, s) => sum + s.lastActiveTime, 0) / strokes.length : 0;

  const audioStats = getAudioStats();
  const effectiveMax = getEffectiveMaxInstances();

  return {
    totalStrokes: strokes.length,
    activeAudioCount: active.length,
    sleepingAudioCount: sleeping.length,
    avgLastActiveTime: Date.now() - avgLastActiveTime,
    maxConcurrentNotes: audioStats.maxConcurrentNotes,
    effectiveMaxInstances: effectiveMax,
  };
}
