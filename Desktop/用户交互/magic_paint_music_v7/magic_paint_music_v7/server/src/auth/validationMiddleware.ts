/**
 * 服务端验证中间件
 * 
 * 在处理 WebSocket 消息前进行严格的输入验证
 */

import type { Socket } from 'socket.io';
import type {
  ZodError,
} from 'zod';
import {
  ValidationSchemas,
  formatValidationError
} from '@magic-paint-music/shared/validation';

/**
 * 验证错误类型
 */
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

/**
 * 验证结果
 */
export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  data?: unknown;
}

/**
 * 安全日志级别
 */
export enum SecurityLogLevel {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

/**
 * 安全日志记录器
 */
export class SecurityLogger {
  private static instance: SecurityLogger;
  private logs: Array<{
    level: SecurityLogLevel;
    message: string;
    timestamp: number;
    socketId?: string;
    userId?: string;
    roomId?: string;
  }> = [];

  private constructor() {}

  static getInstance(): SecurityLogger {
    if (!SecurityLogger.instance) {
      SecurityLogger.instance = new SecurityLogger();
    }
    return SecurityLogger.instance;
  }

  /**
   * 记录安全日志
   */
  log(
    level: SecurityLogLevel,
    message: string,
    socketId?: string,
    userId?: string,
    roomId?: string
  ): void {
    const logEntry = {
      level,
      message,
      timestamp: Date.now(),
      socketId,
      userId,
      roomId
    };

    this.logs.push(logEntry);

    // 根据日志级别输出到控制台
    const logMessage = `[${level}] ${message}`;
    switch (level) {
      case SecurityLogLevel.CRITICAL:
      case SecurityLogLevel.ERROR:
        console.error(logMessage, logEntry);
        break;
      case SecurityLogLevel.WARNING:
        console.warn(logMessage, logEntry);
        break;
      default:
        console.log(logMessage, logEntry);
    }
  }

  /**
   * 获取最近的日志
   */
  getRecentLogs(limit: number = 100): Array<{
    level: SecurityLogLevel;
    message: string;
    timestamp: number;
    socketId?: string;
    userId?: string;
    roomId?: string;
  }> {
    return this.logs.slice(-limit);
  }

  /**
   * 清空日志
   */
  clearLogs(): void {
    this.logs = [];
  }
}

/**
 * 验证中间件配置
 */
export interface ValidationMiddlewareConfig {
  /** 是否启用严格模式（严格模式下验证失败会断开连接） */
  strictMode?: boolean;
  /** 是否记录安全日志 */
  enableSecurityLogging?: boolean;
  /** 最大消息大小（字节） */
  maxMessageSize?: number;
  /** 是否启用频率限制 */
  enableRateLimit?: boolean;
  /** 每秒最大消息数 */
  maxMessagesPerSecond?: number;
}

/**
 * 验证中间件类
 */
export class ValidationMiddleware {
  private config: Required<ValidationMiddlewareConfig>;
  private securityLogger: SecurityLogger;
  private messageCounters: Map<string, { count: number; lastReset: number }> = new Map();

  constructor(config: ValidationMiddlewareConfig = {}) {
    this.config = {
      strictMode: config.strictMode ?? false,
      enableSecurityLogging: config.enableSecurityLogging ?? true,
      maxMessageSize: config.maxMessageSize ?? 1024 * 1024, // 1MB
      enableRateLimit: config.enableRateLimit ?? true,
      maxMessagesPerSecond: config.maxMessagesPerSecond ?? 100
    };
    this.securityLogger = SecurityLogger.getInstance();
  }

  /**
   * 处理 WebSocket 消息验证
   */
  async validateMessage(
    socket: Socket,
    message: unknown
  ): Promise<ValidationResult> {
    const socketId = socket.id;
    const userId = socket.data.userId as string | undefined;
    const roomId = socket.data.roomCode as string | undefined;

    try {
      // 1. 检查消息大小
      const messageSize = JSON.stringify(message).length;
      if (messageSize > this.config.maxMessageSize) {
        const error = `消息大小超过限制: ${messageSize} > ${this.config.maxMessageSize}`;
        this.logSecurityEvent(
          SecurityLogLevel.WARNING,
          error,
          socketId,
          userId,
          roomId
        );
        return {
          isValid: false,
          errors: [{
            field: 'message',
            message: error,
            code: 'MESSAGE_TOO_LARGE'
          }]
        };
      }

      // 2. 检查频率限制
      if (this.config.enableRateLimit) {
        const rateLimitResult = this.checkRateLimit(socketId);
        if (!rateLimitResult.allowed) {
          const error = `消息频率超过限制: ${rateLimitResult.count} > ${this.config.maxMessagesPerSecond}`;
          this.logSecurityEvent(
            SecurityLogLevel.WARNING,
            error,
            socketId,
            userId,
            roomId
          );
          return {
            isValid: false,
            errors: [{
              field: 'rate',
              message: error,
              code: 'RATE_LIMIT_EXCEEDED'
            }]
          };
        }
      }

      // 3. 验证消息结构
      const validationResult = ValidationSchemas.WebSocketMessage.safeParse(message);
      if (!validationResult.success) {
        const formattedError = formatValidationError(validationResult.error);
        this.logSecurityEvent(
          SecurityLogLevel.WARNING,
          `消息验证失败: ${formattedError}`,
          socketId,
          userId,
          roomId
        );

        return {
          isValid: false,
          errors: validationResult.error.errors.map((err: any) => ({
            field: err.path.join('.'),
            message: err.message,
            code: err.code
          }))
        };
      }

      // 4. 根据消息类型进行特定验证
      const typedMessage = validationResult.data as { type: string; data: unknown };
      const typeSpecificResult = await this.validateByMessageType(
        socket,
        typedMessage
      );

      if (!typeSpecificResult.isValid) {
        return typeSpecificResult;
      }

      // 5. 增加消息计数
      this.incrementMessageCount(socketId);

      return {
        isValid: true,
        errors: [],
        data: typedMessage
      };

    } catch (error) {
      this.logSecurityEvent(
        SecurityLogLevel.ERROR,
        `验证过程中发生错误: ${error instanceof Error ? error.message : String(error)}`,
        socketId,
        userId,
        roomId
      );

      return {
        isValid: false,
        errors: [{
          field: 'system',
          message: '验证过程中发生系统错误',
          code: 'SYSTEM_ERROR'
        }]
      };
    }
  }

  /**
   * 根据消息类型进行特定验证
   */
  private async validateByMessageType(
    socket: Socket,
    message: { type: string; data: unknown }
  ): Promise<ValidationResult> {
    const socketId = socket.id;
    const userId = socket.data.userId as string | undefined;
    const roomId = socket.data.roomCode as string | undefined;

    switch (message.type) {
      case 'BATCH_ACTIONS': {
        const result = ValidationSchemas.BatchActionsRequest.safeParse(message.data);
        if (!result.success) {
          this.logSecurityEvent(
            SecurityLogLevel.WARNING,
            `批量操作验证失败: ${formatValidationError(result.error)}`,
            socketId,
            userId,
            roomId
          );
          return {
            isValid: false,
            errors: result.error.errors.map((err: any) => ({
              field: err.path.join('.'),
              message: err.message,
              code: err.code
            }))
          };
        }
        break;
      }

      case 'INCREMENTAL_SYNC': {
        const result = ValidationSchemas.IncrementalSyncRequest.safeParse(message.data);
        if (!result.success) {
          this.logSecurityEvent(
            SecurityLogLevel.WARNING,
            `增量同步验证失败: ${formatValidationError(result.error)}`,
            socketId,
            userId,
            roomId
          );
          return {
            isValid: false,
            errors: result.error.errors.map((err: any) => ({
              field: err.path.join('.'),
              message: err.message,
              code: err.code
            }))
          };
        }
        break;
      }

      case 'AUTH': {
        const result = ValidationSchemas.AuthRequest.safeParse(message.data);
        if (!result.success) {
          this.logSecurityEvent(
            SecurityLogLevel.WARNING,
            `认证请求验证失败: ${formatValidationError(result.error)}`,
            socketId,
            userId,
            roomId
          );
          return {
            isValid: false,
            errors: result.error.errors.map((err: any) => ({
              field: err.path.join('.'),
              message: err.message,
              code: err.code
            }))
          };
        }
        break;
      }

      default:
        // 其他消息类型已在 WebSocketMessageSchema 中验证
        break;
    }

    return {
      isValid: true,
      errors: []
    };
  }

  /**
   * 检查频率限制
   */
  private checkRateLimit(socketId: string): { allowed: boolean; count: number } {
    const now = Date.now();
    const counter = this.messageCounters.get(socketId);

    if (!counter || now - counter.lastReset > 1000) {
      // 重置计数器
      this.messageCounters.set(socketId, {
        count: 1,
        lastReset: now
      });
      return { allowed: true, count: 1 };
    }

    if (counter.count >= this.config.maxMessagesPerSecond) {
      return { allowed: false, count: counter.count };
    }

    return { allowed: true, count: counter.count };
  }

  /**
   * 增加消息计数
   */
  private incrementMessageCount(socketId: string): void {
    const counter = this.messageCounters.get(socketId);
    if (counter) {
      counter.count++;
    }
  }

  /**
   * 记录安全事件
   */
  private logSecurityEvent(
    level: SecurityLogLevel,
    message: string,
    socketId?: string,
    userId?: string,
    roomId?: string
  ): void {
    if (this.config.enableSecurityLogging) {
      this.securityLogger.log(level, message, socketId, userId, roomId);

      // 严格模式下，严重错误会断开连接
      if (this.config.strictMode && level === SecurityLogLevel.CRITICAL) {
        // 这里可以添加断开连接的逻辑
        // 但需要传入 Socket.IO 服务器实例
      }
    }
  }

  /**
   * 清理断开连接的计数器
   */
  cleanup(socketId: string): void {
    this.messageCounters.delete(socketId);
  }

  /**
   * 获取安全日志
   */
  getSecurityLogs(limit: number = 100) {
    return this.securityLogger.getRecentLogs(limit);
  }
}

/**
 * 创建验证中间件实例
 */
export function createValidationMiddleware(config?: ValidationMiddlewareConfig): ValidationMiddleware {
  return new ValidationMiddleware(config);
}

/**
 * Socket.IO 中间件包装器
 */
export function createValidationMiddlewareWrapper(
  validationMiddleware: ValidationMiddleware
) {
  return async (socket: Socket, next: (err?: Error) => void) => {
    // 为每个连接添加验证方法
    socket.data.validationMiddleware = validationMiddleware;

    // 监听断开连接事件，清理计数器
    socket.on('disconnect', () => {
      validationMiddleware.cleanup(socket.id);
    });

    next();
  };
}

/**
 * 消息验证钩子
 */
export function createMessageValidationHook(validationMiddleware: ValidationMiddleware) {
  return async (socket: Socket, message: unknown, callback?: (result: ValidationResult) => void): Promise<boolean> => {
    const result = await validationMiddleware.validateMessage(socket, message);

    if (callback) {
      callback(result);
    }

    if (!result.isValid) {
      // 发送错误响应
      socket.emit('VALIDATION_ERROR', {
        errors: result.errors,
        timestamp: Date.now()
      });

      // 严格模式下断开连接
      if (validationMiddleware['config'].strictMode) {
        socket.disconnect();
        return false;
      }
    }

    return result.isValid;
  };
}