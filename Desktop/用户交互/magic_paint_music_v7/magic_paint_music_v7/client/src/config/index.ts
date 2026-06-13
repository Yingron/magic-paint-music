/**
 * 统一配置中心 - 魔法涂鸦交响团
 *
 * 所有可调参数集中管理，支持：
 * - 环境变量覆盖
 * - 运行时热更新
 * - 开发模式配置打印
 */
// 注意：避免在此文件直接导入 audio 模块，防止循环依赖
// 副作用处理通过事件监听器模式实现

// ==================== 类型定义 ====================

/** 配置变更事件类型 */
export type ConfigChangeEvent = {
  key: string;
  oldValue: unknown;
  newValue: unknown;
};

/** 配置变更监听器 */
type ConfigListener = (event: ConfigChangeEvent) => void;

// ==================== 画布配置 ====================

export const canvasConfig = {
  // 最大线条数量限制
  MAX_STROKES: parseInt(import.meta.env.VITE_MAX_STROKES || '50', 10),
  // 单条线条最大点数
  MAX_STROKE_POINTS: parseInt(import.meta.env.VITE_MAX_STROKE_POINTS || '2000', 10),
  // 移动节流时间（毫秒）
  MOVE_THROTTLE_MS: parseInt(import.meta.env.VITE_MOVE_THROTTLE_MS || '16', 10),
  // 默认线条宽度
  DEFAULT_STROKE_WIDTH: 4,
  // 最大历史记录步数
  MAX_HISTORY_SIZE: 100,
};

// ==================== 音频配置 ====================

export const audioConfig = {
  // 基础 BPM
  DEFAULT_BPM: 120,
  // 最小 BPM
  MIN_BPM: 60,
  // 最大 BPM
  MAX_BPM: 240,
  // 最大同时发音符数（动态调整）
  MAX_SIMULTANEOUS_NOTES: parseInt(import.meta.env.VITE_MAX_SIMULTANEOUS_NOTES || '32', 10),
  // 默认音量 (dB)
  DEFAULT_VOLUME: -6,
  // 音符基础时值
  DEFAULT_NOTE_DURATION: '16n' as const,
  // 预加载延迟（毫秒）
  PRELOAD_DELAY: 50,
  // 音频基准测试配置
  BENCHMARK: {
    MIN_CONCURRENT_NOTES: 8,
    MAX_CONCURRENT_NOTES: 64,
    TEST_NOTES: 10,
    THRESHOLD_MS: 50,
    WARNING_THRESHOLD_MS: 30,
  },
};

// ==================== 网络配置 ====================

/**
 * 获取服务器 URL
 * - 开发模式: 使用 localhost:3001
 * - Capacitor 环境: 使用 Capacitor 配置的服务器地址
 * - 生产模式: 使用环境变量 VITE_SERVER_URL
 */
function getServerUrl(): string {
  // 1. 优先使用环境变量
  if (import.meta.env.VITE_SERVER_URL) {
    return import.meta.env.VITE_SERVER_URL;
  }

  // 2. Capacitor 环境检测
  if (typeof window !== 'undefined' && '__CAPACITOR__' in window) {
    // Capacitor 环境下，由 App 启动时注入服务器地址
    const capacitorUrl = (window as any).__CAPACITOR_SERVER_URL__;
    if (capacitorUrl) {
      return capacitorUrl;
    }
  }

  // 3. 开发模式默认地址
  if (import.meta.env.DEV) {
    return 'http://localhost:3001';
  }

  // 4. 生产模式默认值
  return 'http://localhost:3001';
}

export const networkConfig = {
  // 服务器地址
  SERVER_URL: getServerUrl(),
  // WebSocket 重连延迟（毫秒）
  RECONNECT_DELAY: 1000,
  // 最大重连次数
  MAX_RECONNECT_ATTEMPTS: 5,
  // 消息合并时间窗口（毫秒）
  MESSAGE_BATCH_INTERVAL: 30,
  // 最大批量大小
  MAX_BATCH_SIZE: 10,
  // Delta 编码配置
  DELTA_ENCODING: {
    MAX_DELTA: 127,
    RESET_INTERVAL: 50,
  },
};

// ==================== 性能配置 ====================

export const performanceConfig = {
  // 目标帧率
  TARGET_FPS: 60,
  // 视口内最大可见线条数
  MAX_VISIBLE_STROKES: 100,
  // 最近线条保持独立数量
  KEEP_RECENT_STROKES: 20,
  // 视口裁剪扩展边界（像素）
  VIEWPORT_PADDING: 100,
  // 线条简化容差
  SIMPLIFY_TOLERANCE: 2,
  // 合并线条的最大距离
  MERGE_DISTANCE: 10,
  // 内存配置
  MEMORY: {
    // 音频休眠超时（毫秒）
    SLEEP_TIMEOUT_MS: 60000,
    // 最大活跃音频实例数
    MAX_ACTIVE_AUDIO_INSTANCES: 80,
    // 检查间隔（毫秒）
    CHECK_INTERVAL_MS: 30000,
  },
  // 对象池配置
  POOL: {
    MAX_POOL_SIZE: 50,
    CLEANUP_INTERVAL_MS: 30000,
  },
};

// ==================== 渲染配置 ====================

export const renderConfig = {
  // 是否启用批量渲染
  ENABLE_BATCH_RENDERING: import.meta.env.VITE_ENABLE_BATCH_RENDERING !== 'false',
  // 是否启用视口裁剪
  ENABLE_VIEWPORT_CULLING: import.meta.env.VITE_ENABLE_VIEWPORT_CULLING !== 'false',
  // 是否启用对象池
  ENABLE_OBJECT_POOL: import.meta.env.VITE_ENABLE_OBJECT_POOL !== 'false',
  // 渲染优化检查间隔（毫秒）
  OPTIMIZATION_CHECK_INTERVAL: 1000,
};

// ==================== 协作配置 ====================

export const collabConfig = {
  // 房间最大用户数
  MAX_USERS_PER_ROOM: 10,
  // 光标更新节流（毫秒）
  CURSOR_THROTTLE_MS: 50,
  // 心跳间隔（毫秒）
  HEARTBEAT_INTERVAL: 30000,
};

// ==================== 开发配置 ====================

export const devConfig = {
  // 是否为开发模式
  isDev: import.meta.env.DEV,
  // 是否启用详细日志
  VERBOSE_LOGGING: import.meta.env.VITE_VERBOSE_LOGGING === 'true',
  // 是否打印配置信息
  LOG_CONFIG_ON_START: true,
  // 是否启用性能监控
  ENABLE_PERFORMANCE_MONITOR: import.meta.env.VITE_ENABLE_PERF_MONITOR === 'true',
};

// ==================== 配置更新系统 ====================

const listeners: Set<ConfigListener> = new Set();

/**
 * 更新配置值
 */
export function updateConfig<T extends keyof typeof canvasConfig>(
  configName: 'canvasConfig',
  key: keyof typeof canvasConfig,
  value: T extends 'canvasConfig' ? (typeof canvasConfig)[T] : never
): void;
export function updateConfig<T extends keyof typeof audioConfig>(
  configName: 'audioConfig',
  key: keyof typeof audioConfig,
  value: T extends 'audioConfig' ? (typeof audioConfig)[T] : never
): void;
export function updateConfig<T extends keyof typeof networkConfig>(
  configName: 'networkConfig',
  key: keyof typeof networkConfig,
  value: T extends 'networkConfig' ? (typeof networkConfig)[T] : never
): void;
export function updateConfig<T extends keyof typeof performanceConfig>(
  configName: 'performanceConfig',
  key: keyof typeof performanceConfig,
  value: T extends 'performanceConfig' ? (typeof performanceConfig)[T] : never
): void;
export function updateConfig<T extends keyof typeof renderConfig>(
  configName: 'renderConfig',
  key: keyof typeof renderConfig,
  value: T extends 'renderConfig' ? (typeof renderConfig)[T] : never
): void;
export function updateConfig(configName: string, key: string, value: unknown): void {
  const configMap: Record<string, Record<string, unknown>> = {
    canvasConfig,
    audioConfig,
    networkConfig,
    performanceConfig,
    renderConfig,
    collabConfig,
  };

  const config = configMap[configName];
  if (!config) {
    console.warn(`[Config] Unknown config: ${configName}`);
    return;
  }

  const oldValue = config[key];
  config[key] = value;

  // 触发更新通知
  const event: ConfigChangeEvent = {
    key: `${configName}.${key}`,
    oldValue,
    newValue: value,
  };

  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (e) {
      console.error('[Config] Listener error:', e);
    }
  });

  // 针对特定配置触发副作用
  handleConfigSideEffect(configName, key, value);

  if (devConfig.VERBOSE_LOGGING) {
    console.log(`[Config] Updated ${configName}.${key}:`, oldValue, '->', value);
  }
}

/**
 * 获取配置值
 */
export function getConfig(configName: string, key: string): unknown {
  const configMap: Record<string, Record<string, unknown>> = {
    canvasConfig,
    audioConfig,
    networkConfig,
    performanceConfig,
    renderConfig,
    collabConfig,
    devConfig,
  };
  return configMap[configName]?.[key];
}

/**
 * 监听配置变更
 */
export function onConfigChange(listener: ConfigListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * 处理配置变更的副作用
 * 通过事件监听器模式，让需要响应配置变化的模块自行订阅
 */
function handleConfigSideEffect(_configName: string, _key: string, _value: unknown): void {
  // 副作用通过 onConfigChange 监听器处理
  // 例如在 audioStateManager 或 effects 模块中：
  // onConfigChange((event) => {
  //   if (event.key === 'audioConfig.DEFAULT_BPM') {
  //     Tone.Transport.bpm.value = event.newValue as number;
  //   }
  // });
}

/**
 * 获取所有配置（用于调试）
 */
export function getAllConfig(): Record<string, unknown> {
  return {
    canvas: { ...canvasConfig },
    audio: { ...audioConfig },
    network: { ...networkConfig },
    performance: { ...performanceConfig },
    render: { ...renderConfig },
    collab: { ...collabConfig },
    dev: { ...devConfig },
  };
}

/**
 * 打印当前配置（开发模式）
 */
export function printConfig(): void {
  if (!devConfig.LOG_CONFIG_ON_START) return;

  console.group('[Config] 魔法涂鸦交响团 - 当前配置');
  console.log('画布配置:', canvasConfig);
  console.log('音频配置:', audioConfig);
  console.log('网络配置:', networkConfig);
  console.log('性能配置:', performanceConfig);
  console.log('渲染配置:', renderConfig);
  console.log('协作配置:', collabConfig);
  console.log('开发配置:', devConfig);
  console.groupEnd();
}

// 开发模式下打印配置
if (devConfig.isDev && devConfig.LOG_CONFIG_ON_START) {
  // 延迟打印，等待所有模块加载完成
  setTimeout(printConfig, 100);
}
