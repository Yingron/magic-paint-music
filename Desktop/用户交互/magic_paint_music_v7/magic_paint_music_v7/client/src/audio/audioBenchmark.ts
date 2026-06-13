/**
 * 音频基准测试 - 动态计算合适的最大并发音符数
 */
import * as Tone from 'tone';

// 默认配置
const BENCHMARK_CONFIG = {
  MIN_CONCURRENT_NOTES: 8,
  MAX_CONCURRENT_NOTES: 64,
  TEST_NOTES: 10,
  THRESHOLD_MS: 50, // 超过此延迟则降低并发数
  WARNING_THRESHOLD_MS: 30, // 警告阈值
};

let computedMaxNotes = 32;
let benchmarkComplete = false;
let benchmarkResult: BenchmarkResult | null = null;

export interface BenchmarkResult {
  maxConcurrentNotes: number;
  avgLatencyMs: number;
  maxLatencyMs: number;
  deviceRating: 'low' | 'medium' | 'high';
  timestamp: number;
}

export interface AudioStats {
  activeInstances: number;
  totalNotesTriggered: number;
  notesPerSecond: number;
  memoryUsageBytes: number;
  maxConcurrentNotes: number;
}

let noteCounter = 0;
let lastSecondCount = 0;
let notesPerSecond = 0;
let statsInterval: ReturnType<typeof setInterval> | null = null;

/**
 * 运行音频基准测试
 */
export async function runAudioBenchmark(): Promise<BenchmarkResult> {
  if (benchmarkComplete && benchmarkResult) {
    return benchmarkResult;
  }

  console.log('[AudioBenchmark] 开始运行音频基准测试...');

  // 确保音频上下文已启动
  await Tone.start();
  await Tone.getContext().resume();

  const latencies: number[] = [];
  const testSynth = new Tone.Synth().toDestination();

  try {
    for (let i = 0; i < BENCHMARK_CONFIG.TEST_NOTES; i++) {
      const startTime = performance.now();

      // 触发音符
      await testSynth.triggerAttackRelease('C4', '8n');

      const endTime = performance.now();
      const latency = endTime - startTime;
      latencies.push(latency);

      // 短暂等待
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  } finally {
    testSynth.dispose();
  }

  // 计算统计
  const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const maxLatency = Math.max(...latencies);

  // 根据延迟计算最大并发数
  let maxNotes = BENCHMARK_CONFIG.MAX_CONCURRENT_NOTES;

  if (avgLatency > BENCHMARK_CONFIG.THRESHOLD_MS) {
    maxNotes = BENCHMARK_CONFIG.MIN_CONCURRENT_NOTES;
  } else if (avgLatency > BENCHMARK_CONFIG.WARNING_THRESHOLD_MS) {
    maxNotes = Math.round(BENCHMARK_CONFIG.MAX_CONCURRENT_NOTES * 0.5);
  } else {
    maxNotes = BENCHMARK_CONFIG.MAX_CONCURRENT_NOTES;
  }

  // 确保在范围内
  maxNotes = Math.max(
    BENCHMARK_CONFIG.MIN_CONCURRENT_NOTES,
    Math.min(BENCHMARK_CONFIG.MAX_CONCURRENT_NOTES, maxNotes)
  );

  computedMaxNotes = maxNotes;

  // 评估设备等级
  let deviceRating: 'low' | 'medium' | 'high' = 'high';
  if (avgLatency > BENCHMARK_CONFIG.THRESHOLD_MS) {
    deviceRating = 'low';
  } else if (avgLatency > BENCHMARK_CONFIG.WARNING_THRESHOLD_MS) {
    deviceRating = 'medium';
  }

  benchmarkResult = {
    maxConcurrentNotes: maxNotes,
    avgLatencyMs: avgLatency,
    maxLatencyMs: maxLatency,
    deviceRating,
    timestamp: Date.now(),
  };

  benchmarkComplete = true;

  console.log(
    `[AudioBenchmark] 测试完成: 平均延迟=${avgLatency.toFixed(2)}ms, 最大并发=${maxNotes}, 设备等级=${deviceRating}`
  );

  // 启动统计监控
  startStatsMonitoring();

  return benchmarkResult;
}

/**
 * 获取计算后的最大并发音符数
 */
export function getMaxConcurrentNotes(): number {
  return computedMaxNotes;
}

/**
 * 手动设置最大并发音符数
 */
export function setMaxConcurrentNotes(value: number): void {
  computedMaxNotes = Math.max(
    BENCHMARK_CONFIG.MIN_CONCURRENT_NOTES,
    Math.min(BENCHMARK_CONFIG.MAX_CONCURRENT_NOTES, value)
  );
  console.log(`[AudioBenchmark] 手动设置最大并发音符数: ${computedMaxNotes}`);
}

/**
 * 检查基准测试是否完成
 */
export function isBenchmarkComplete(): boolean {
  return benchmarkComplete;
}

/**
 * 获取基准测试结果
 */
export function getBenchmarkResult(): BenchmarkResult | null {
  return benchmarkResult;
}

/**
 * 记录音符触发
 */
export function recordNoteTrigger(): void {
  noteCounter++;
}

/**
 * 启动统计监控
 */
function startStatsMonitoring(): void {
  if (statsInterval) return;

  statsInterval = setInterval(() => {
    notesPerSecond = noteCounter - lastSecondCount;
    lastSecondCount = noteCounter;

    // 开发模式下输出统计
    if (import.meta.env.DEV) {
      console.debug('[AudioStats]', getAudioStats());
    }
  }, 1000);
}

/**
 * 获取音频统计信息
 */
export function getAudioStats(): AudioStats {
  // 估算内存使用（每个合成器约 10KB）
  const memoryUsageBytes = noteCounter * 10240;

  return {
    activeInstances: 0, // 实际值需要从管理器获取
    totalNotesTriggered: noteCounter,
    notesPerSecond,
    memoryUsageBytes,
    maxConcurrentNotes: computedMaxNotes,
  };
}

/**
 * 停止统计监控
 */
export function stopStatsMonitoring(): void {
  if (statsInterval) {
    clearInterval(statsInterval);
    statsInterval = null;
  }
}

/**
 * 重置统计
 */
export function resetAudioStats(): void {
  noteCounter = 0;
  lastSecondCount = 0;
  notesPerSecond = 0;
}

/**
 * 获取配置
 */
export function getBenchmarkConfig() {
  return { ...BENCHMARK_CONFIG };
}
