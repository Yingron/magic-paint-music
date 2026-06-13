/**
 * 日志模块 - 基于 pino 封装
 *
 * 功能：
 * - 日志级别控制（error / warn / info / debug / trace）
 * - 请求追踪 ID 支持
 * - 开发环境彩色输出，生产环境 JSON 格式
 * - 模块命名空间支持
 */

import pino, { type Logger } from 'pino';

// 从环境变量获取日志级别，默认为 info
const LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';

// 判断是否为生产环境
const isProduction = process.env.NODE_ENV === 'production';

/**
 * 创建主日志实例
 */
const rootLogger = pino({
  level: LOG_LEVEL,
  transport: isProduction
    ? undefined // 生产环境输出 JSON
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
          ignore: 'pid,hostname',
          messageFormat: '[{module}] {msg}',
        },
      },
  base: {
    env: process.env.NODE_ENV ?? 'development',
    service: 'magic-paint-music-server',
  },
});

/**
 * 创建带命名空间的日志实例
 */
export function createLogger(module: string): Logger {
  return rootLogger.child({ module });
}

/**
 * 创建带追踪 ID 的日志实例
 */
export function createLoggerWithTrace(traceId: string, module: string): Logger {
  return rootLogger.child({ traceId, module });
}

/**
 * 生成唯一追踪 ID
 */
export function generateTraceId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 全局日志实例（默认模块）
 */
export const logger = createLogger('server');

export default logger;
