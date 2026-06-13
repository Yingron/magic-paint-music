/**
 * 前端日志模块
 *
 * 功能：
 * - 日志级别控制（error / warn / info / debug / trace）
 * - 根据环境自动调整级别（开发环境 debug，生产环境 warn）
 * - 模块命名空间支持
 * - 会话追踪 ID
 */

/** 日志级别 */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error';

/** 日志级别权重 */
const LEVEL_WEIGHT: Record<LogLevel, number> = {
  trace: 0,
  debug: 1,
  info: 2,
  warn: 3,
  error: 4,
};

/** 当前日志级别 */
const CURRENT_LEVEL: LogLevel = import.meta.env.DEV ? 'debug' : 'warn';

/**
 * 日志颜色映射
 */
const COLORS: Record<LogLevel, string> = {
  trace: '\x1b[36m', // cyan
  debug: '\x1b[34m', // blue
  info: '\x1b[32m', // green
  warn: '\x1b[33m', // yellow
  error: '\x1b[31m', // red
};

/** 重置颜色 */
const RESET = '\x1b[0m';

/** 生成会话 ID */
const generateSessionId = (): string => {
  const existing = sessionStorage.getItem('app_session_id');
  if (existing) return existing;

  const newId = `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
  sessionStorage.setItem('app_session_id', newId);
  return newId;
};

/** 会话 ID */
const SESSION_ID = generateSessionId();

/**
 * 日志类
 */
export class Logger {
  constructor(private module: string) {}

  /** 检查是否应该输出该级别 */
  private shouldLog(level: LogLevel): boolean {
    return LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[CURRENT_LEVEL];
  }

  /** 格式化时间 */
  private formatTime(): string {
    const now = new Date();
    return now.toLocaleTimeString('zh-CN', { hour12: false });
  }

  /** 输出日志 */
  private log(level: LogLevel, ...args: unknown[]): void {
    if (!this.shouldLog(level)) return;

    const color = COLORS[level];
    const time = this.formatTime();

    if (import.meta.env.DEV) {
      // 开发环境：彩色输出
      console.log(`${color}[${time}] [${level.toUpperCase()}] [${this.module}]${RESET}`, ...args);
    } else {
      // 生产环境：JSON 格式
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level,
          module: this.module,
          sessionId: SESSION_ID,
          message: args
            .map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg)))
            .join(' '),
          ...(args.length === 1 && typeof args[0] === 'object' ? args[0] : {}),
        })
      );
    }
  }

  trace(...args: unknown[]): void {
    this.log('trace', ...args);
  }
  debug(...args: unknown[]): void {
    this.log('debug', ...args);
  }
  info(...args: unknown[]): void {
    this.log('info', ...args);
  }
  warn(...args: unknown[]): void {
    this.log('warn', ...args);
  }
  error(...args: unknown[]): void {
    this.log('error', ...args);
  }
}

/**
 * 创建带命名空间的日志实例
 */
export function createLogger(module: string): Logger {
  return new Logger(module);
}

/**
 * 获取会话 ID
 */
export function getSessionId(): string {
  return SESSION_ID;
}

/**
 * 全局日志实例（默认模块）
 */
export const logger = createLogger('app');

export default logger;
