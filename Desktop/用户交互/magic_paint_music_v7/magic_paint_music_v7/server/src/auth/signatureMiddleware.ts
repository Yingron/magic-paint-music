/**
 * 服务端签名验证中间件
 * 
 * 验证WebSocket消息的HMAC签名，防止消息篡改和重放攻击
 */

import type { Socket } from 'socket.io';
import { SignatureUtils, type SignatureVerificationResult } from '@magic-paint-music/shared/signatureUtils';

/**
 * Nonce 缓存项
 */
interface NonceCacheItem {
  /** Nonce 值 */
  nonce: string;
  /** 使用时间 */
  usedAt: number;
  /** 关联的会话ID */
  sessionId: string;
  /** 关联的用户ID */
  userId?: string;
}

/**
 * 签名验证中间件配置
 */
export interface SignatureMiddlewareConfig {
  /** 是否启用严格模式（严格模式下签名验证失败会断开连接） */
  strictMode?: boolean;
  /** 是否记录安全日志 */
  enableSecurityLogging?: boolean;
  /** Nonce 缓存TTL（毫秒），默认为签名有效期的2倍 */
  nonceCacheTTL?: number;
  /** 最大缓存Nonce数量 */
  maxNonceCacheSize?: number;
  /** 是否启用签名验证 */
  enableSignatureVerification?: boolean;
}

/**
 * 签名验证事件
 */
export interface SignatureVerificationEvent {
  /** 会话ID */
  sessionId: string;
  /** 用户ID */
  userId?: string;
  /** Socket ID */
  socketId: string;
  /** 验证结果 */
  result: SignatureVerificationResult;
  /** 消息类型 */
  messageType?: string;
  /** 时间戳 */
  timestamp: number;
  /** 房间ID */
  roomId?: string;
}

/**
 * 签名验证中间件类
 */
export class SignatureMiddleware {
  private static instance: SignatureMiddleware;
  private config: Required<SignatureMiddlewareConfig>;
  private signatureUtils: SignatureUtils;
  private nonceCache: Map<string, NonceCacheItem> = new Map();
  private verificationEvents: SignatureVerificationEvent[] = [];

  private constructor(config: SignatureMiddlewareConfig = {}) {
    this.config = {
      strictMode: config.strictMode ?? false,
      enableSecurityLogging: config.enableSecurityLogging ?? true,
      nonceCacheTTL: config.nonceCacheTTL ?? 10000, // 10秒
      maxNonceCacheSize: config.maxNonceCacheSize ?? 10000,
      enableSignatureVerification: config.enableSignatureVerification ?? true
    };
    this.signatureUtils = SignatureUtils.getInstance();

    // 定期清理过期的Nonce
    setInterval(() => this.cleanupExpiredNonces(), 60000); // 每分钟清理一次
  }

  static getInstance(config?: SignatureMiddlewareConfig): SignatureMiddleware {
    if (!SignatureMiddleware.instance) {
      SignatureMiddleware.instance = new SignatureMiddleware(config);
    }
    return SignatureMiddleware.instance;
  }

  /**
   * 验证WebSocket消息签名
   */
  async verifyMessageSignature(
    socket: Socket,
    message: {
      type: string;
      data: unknown;
      signature?: string;
      timestamp?: number;
      nonce?: string;
    }
  ): Promise<SignatureVerificationResult> {
    const sessionId = socket.data.sessionId as string;
    const userId = socket.data.userId as string | undefined;
    const roomId = socket.data.roomCode as string | undefined;
    const secretKey = socket.data.secretKey as string | undefined;

    // 如果未启用签名验证，直接通过
    if (!this.config.enableSignatureVerification) {
      return {
        valid: true
      };
    }

    // 检查是否有关键字段
    if (!secretKey) {
      const result: SignatureVerificationResult = {
        valid: false,
        error: '未设置会话密钥',
        code: 'NO_SECRET_KEY'
      };
      this.recordVerificationEvent(socket, message.type, result, roomId);
      return result;
    }

    if (!message.signature || !message.timestamp || !message.nonce) {
      const result: SignatureVerificationResult = {
        valid: false,
        error: '消息缺少签名、时间戳或nonce字段',
        code: 'MISSING_SIGNATURE_FIELDS'
      };
      this.recordVerificationEvent(socket, message.type, result, roomId);
      return result;
    }

    // 检查Nonce是否已被使用（防止重放攻击）
    if (this.isNonceUsed(message.nonce, sessionId)) {
      const result: SignatureVerificationResult = {
        valid: false,
        error: 'Nonce已被使用，可能存在重放攻击',
        code: 'NONCE_ALREADY_USED'
      };
      this.recordVerificationEvent(socket, message.type, result, roomId);
      return result;
    }

    // 验证签名
    const messageBody = JSON.stringify({ type: message.type, data: message.data });
    const result = this.signatureUtils.verifySignature(
      secretKey,
      messageBody,
      message.timestamp,
      message.nonce,
      message.signature
    );

    // 如果验证通过，记录Nonce
    if (result.valid) {
      this.recordNonce(message.nonce, sessionId, userId);
    }

    // 记录验证事件
    this.recordVerificationEvent(socket, message.type, result, roomId);

    // 如果验证失败且启用严格模式，断开连接
    if (!result.valid && this.config.strictMode) {
      socket.disconnect();
    }

    return result;
  }

  /**
   * 检查Nonce是否已被使用
   */
  private isNonceUsed(nonce: string, sessionId: string): boolean {
    const cacheKey = `${sessionId}:${nonce}`;
    return this.nonceCache.has(cacheKey);
  }

  /**
   * 记录Nonce
   */
  private recordNonce(nonce: string, sessionId: string, userId?: string): void {
    const cacheKey = `${sessionId}:${nonce}`;
    
    // 如果缓存已满，移除最旧的条目
    if (this.nonceCache.size >= this.config.maxNonceCacheSize) {
      const oldestKey = this.nonceCache.keys().next().value;
      if (oldestKey) {
        this.nonceCache.delete(oldestKey);
      }
    }

    this.nonceCache.set(cacheKey, {
      nonce,
      usedAt: Date.now(),
      sessionId,
      userId
    });
  }

  /**
   * 清理过期的Nonce
   */
  private cleanupExpiredNonces(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    for (const [key, item] of this.nonceCache.entries()) {
      if (now - item.usedAt > this.config.nonceCacheTTL) {
        expiredKeys.push(key);
      }
    }

    for (const key of expiredKeys) {
      this.nonceCache.delete(key);
    }

    if (expiredKeys.length > 0 && this.config.enableSecurityLogging) {
      console.log(`[签名中间件] 清理了 ${expiredKeys.length} 个过期的Nonce`);
    }
  }

  /**
   * 记录验证事件
   */
  private recordVerificationEvent(
    socket: Socket,
    messageType: string | undefined,
    result: SignatureVerificationResult,
    roomId?: string
  ): void {
    const event: SignatureVerificationEvent = {
      sessionId: socket.data.sessionId as string,
      userId: socket.data.userId as string | undefined,
      socketId: socket.id,
      result,
      messageType,
      timestamp: Date.now(),
      roomId
    };

    this.verificationEvents.push(event);

    // 只保留最近1000条记录
    if (this.verificationEvents.length > 1000) {
      this.verificationEvents = this.verificationEvents.slice(-1000);
    }

    // 记录安全日志
    if (this.config.enableSecurityLogging) {
      if (!result.valid) {
        console.warn(`[签名验证失败] Socket: ${socket.id}, 消息类型: ${messageType}, 错误: ${result.error} (${result.code})`);
      }
    }
  }

  /**
   * 获取验证事件
   */
  getVerificationEvents(limit: number = 100): SignatureVerificationEvent[] {
    return this.verificationEvents.slice(-limit);
  }

  /**
   * 获取失败的验证事件
   */
  getFailedVerificationEvents(limit: number = 100): SignatureVerificationEvent[] {
    return this.verificationEvents
      .filter(event => !event.result.valid)
      .slice(-limit);
  }

  /**
   * 获取用户的验证事件
   */
  getUserVerificationEvents(userId: string, limit: number = 100): SignatureVerificationEvent[] {
    return this.verificationEvents
      .filter(event => event.userId === userId)
      .slice(-limit);
  }

  /**
   * 清空验证事件
   */
  clearVerificationEvents(): void {
    this.verificationEvents = [];
  }

  /**
   * 获取Nonce缓存统计信息
   */
  getNonceCacheStats(): {
    totalSize: number;
    bySession: Record<string, number>;
    expiredCount: number;
  } {
    const now = Date.now();
    let expiredCount = 0;
    const bySession: Record<string, number> = {};

    for (const [key, item] of this.nonceCache.entries()) {
      if (now - item.usedAt > this.config.nonceCacheTTL) {
        expiredCount++;
      }
      bySession[item.sessionId] = (bySession[item.sessionId] || 0) + 1;
    }

    return {
      totalSize: this.nonceCache.size,
      bySession,
      expiredCount
    };
  }

  /**
   * 获取验证统计信息
   */
  getVerificationStats(): {
    totalVerifications: number;
    successfulVerifications: number;
    failedVerifications: number;
    successRate: number;
    byMessageType: Record<string, { total: number; failed: number }>;
    byErrorCode: Record<string, number>;
  } {
    const stats = {
      totalVerifications: this.verificationEvents.length,
      successfulVerifications: 0,
      failedVerifications: 0,
      successRate: 0,
      byMessageType: {} as Record<string, { total: number; failed: number }>,
      byErrorCode: {} as Record<string, number>
    };

    for (const event of this.verificationEvents) {
      if (event.result.valid) {
        stats.successfulVerifications++;
      } else {
        stats.failedVerifications++;
        if (event.result.code) {
          stats.byErrorCode[event.result.code] = (stats.byErrorCode[event.result.code] || 0) + 1;
        }
      }

      if (event.messageType) {
        if (!stats.byMessageType[event.messageType]) {
          stats.byMessageType[event.messageType] = { total: 0, failed: 0 };
        }
        stats.byMessageType[event.messageType].total++;
        if (!event.result.valid) {
          stats.byMessageType[event.messageType].failed++;
        }
      }
    }

    stats.successRate = stats.totalVerifications > 0 
      ? (stats.successfulVerifications / stats.totalVerifications) * 100 
      : 0;

    return stats;
  }

  /**
   * 清理指定会话的Nonce
   */
  cleanupSessionNonces(sessionId: string): void {
    const keysToDelete: string[] = [];

    for (const [key, item] of this.nonceCache.entries()) {
      if (item.sessionId === sessionId) {
        keysToDelete.push(key);
      }
    }

    for (const key of keysToDelete) {
      this.nonceCache.delete(key);
    }
  }

  /**
   * 获取配置
   */
  getConfig(): Required<SignatureMiddlewareConfig> {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<SignatureMiddlewareConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

/**
 * 创建签名验证中间件实例
 */
export function createSignatureMiddleware(config?: SignatureMiddlewareConfig): SignatureMiddleware {
  return SignatureMiddleware.getInstance(config);
}

/**
 * Socket.IO 中间件包装器
 */
export function createSignatureMiddlewareWrapper(
  signatureMiddleware: SignatureMiddleware
) {
  return async (socket: Socket, next: (err?: Error) => void) => {
    // 为每个连接添加签名验证方法
    socket.data.signatureMiddleware = signatureMiddleware;

    // 监听断开连接事件，清理会话Nonce
    socket.on('disconnect', () => {
      const sessionId = socket.data.sessionId as string;
      if (sessionId) {
        signatureMiddleware.cleanupSessionNonces(sessionId);
      }
    });

    next();
  };
}

/**
 * 消息签名验证钩子
 */
export function createSignatureVerificationHook(signatureMiddleware: SignatureMiddleware) {
  return async (
    socket: Socket,
    message: {
      type: string;
      data: unknown;
      signature?: string;
      timestamp?: number;
      nonce?: string;
    },
    callback?: (result: SignatureVerificationResult) => void
  ): Promise<boolean> => {
    const result = await signatureMiddleware.verifyMessageSignature(socket, message);

    if (callback) {
      callback(result);
    }

    if (!result.valid) {
      // 发送签名验证失败通知
      socket.emit('SIGNATURE_VERIFICATION_FAILED', {
        error: result.error,
        code: result.code,
        timestamp: Date.now()
      });
    }

    return result.valid;
  };
}

/**
 * 认证握手处理器
 * 处理客户端的认证请求并返回会话密钥
 */
export async function handleAuthentication(
  socket: Socket,
  authRequest: {
    roomId: string;
    userId: string;
    userName?: string;
    password?: string;
    timestamp: number;
    nonce: string;
  }
): Promise<{
  success: boolean;
  sessionId?: string;
  secretKey?: string;
  error?: string;
}> {
  const signatureMiddleware = SignatureMiddleware.getInstance();
  const signatureUtils = SignatureUtils.getInstance();

  try {
    // 1. 验证时间戳
    const now = Date.now();
    const timeDiff = Math.abs(now - authRequest.timestamp);
    if (timeDiff > 10000) { // 10秒有效期
      return {
        success: false,
        error: '认证请求已过期'
      };
    }

    // 2. 检查Nonce是否已被使用
    if (signatureMiddleware['isNonceUsed'](authRequest.nonce, 'auth')) {
      return {
        success: false,
        error: 'Nonce已被使用'
      };
    }

    // 3. 生成会话ID和密钥
    const sessionId = crypto.randomUUID();
    const secretKey = signatureUtils.generateSessionKey();

    // 4. 存储会话信息到socket
    socket.data.sessionId = sessionId;
    socket.data.secretKey = secretKey;
    socket.data.userId = authRequest.userId;
    socket.data.roomCode = authRequest.roomId;

    // 5. 记录Nonce
    signatureMiddleware['recordNonce'](authRequest.nonce, 'auth', authRequest.userId);

    return {
      success: true,
      sessionId,
      secretKey
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '认证失败'
    };
  }
}