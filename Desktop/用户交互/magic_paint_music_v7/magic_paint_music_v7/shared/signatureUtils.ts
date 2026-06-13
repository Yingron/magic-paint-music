/**
 * 签名工具类
 * 
 * 提供HMAC-SHA256签名生成和验证功能
 */

import { createHash, createHmac, randomBytes } from 'crypto';

/**
 * 签名配置
 */
export interface SignatureConfig {
  /** 算法类型 */
  algorithm: 'sha256' | 'sha512';
  /** 签名有效期（毫秒） */
  signatureExpiry: number;
  /** 时间窗口容差（毫秒） */
  timestampTolerance: number;
  /** Nonce 长度 */
  nonceLength: number;
}

/**
 * 签名数据
 */
export interface SignatureData {
  /** 消息体 */
  messageBody: string;
  /** 时间戳 */
  timestamp: number;
  /** 一次性随机数 */
  nonce: string;
  /** 签名 */
  signature: string;
}

/**
 * 签名验证结果
 */
export interface SignatureVerificationResult {
  /** 是否验证通过 */
  valid: boolean;
  /** 错误原因 */
  error?: string;
  /** 错误代码 */
  code?: string;
}

/**
 * 签名工具类
 */
export class SignatureUtils {
  private static instance: SignatureUtils;
  private config: SignatureConfig;

  private constructor(config: Partial<SignatureConfig> = {}) {
    this.config = {
      algorithm: config.algorithm ?? 'sha256',
      signatureExpiry: config.signatureExpiry ?? 5000, // 5秒
      timestampTolerance: config.timestampTolerance ?? 2000, // 2秒容差
      nonceLength: config.nonceLength ?? 16
    };
  }

  static getInstance(config?: Partial<SignatureConfig>): SignatureUtils {
    if (!SignatureUtils.instance) {
      SignatureUtils.instance = new SignatureUtils(config);
    }
    return SignatureUtils.instance;
  }

  /**
   * 生成随机Nonce
   */
  generateNonce(): string {
    return randomBytes(this.config.nonceLength).toString('hex');
  }

  /**
   * 生成时间戳
   */
  generateTimestamp(): number {
    return Date.now();
  }

  /**
   * 生成签名
   * @param secretKey 密钥
   * @param messageBody 消息体
   * @param timestamp 时间戳
   * @param nonce 一次性随机数
   * @returns 签名字符串
   */
  generateSignature(
    secretKey: string,
    messageBody: string,
    timestamp: number,
    nonce: string
  ): string {
    // 构造签名数据
    const signatureData = `${messageBody}|${timestamp}|${nonce}`;
    
    // 生成HMAC签名
    const hmac = createHmac(this.config.algorithm, secretKey);
    hmac.update(signatureData);
    return hmac.digest('hex');
  }

  /**
   * 验证签名
   * @param secretKey 密钥
   * @param messageBody 消息体
   * @param timestamp 时间戳
   * @param nonce 一次性随机数
   * @param signature 待验证的签名
   * @returns 验证结果
   */
  verifySignature(
    secretKey: string,
    messageBody: string,
    timestamp: number,
    nonce: string,
    signature: string
  ): SignatureVerificationResult {
    // 1. 检查时间戳是否在有效期内
    const now = Date.now();
    const timeDiff = Math.abs(now - timestamp);

    if (timeDiff > this.config.signatureExpiry) {
      return {
        valid: false,
        error: `签名已过期，时间差: ${timeDiff}ms`,
        code: 'SIGNATURE_EXPIRED'
      };
    }

    // 2. 检查时间戳是否在合理范围内（防止时钟攻击）
    if (timeDiff > this.config.timestampTolerance) {
      return {
        valid: false,
        error: `时间戳超出容差范围，时间差: ${timeDiff}ms`,
        code: 'TIMESTAMP_OUT_OF_RANGE'
      };
    }

    // 3. 重新计算签名
    const computedSignature = this.generateSignature(secretKey, messageBody, timestamp, nonce);

    // 4. 比对签名（使用恒定时间比较防止时序攻击）
    if (!this.constantTimeCompare(computedSignature, signature)) {
      return {
        valid: false,
        error: '签名不匹配',
        code: 'SIGNATURE_MISMATCH'
      };
    }

    return {
      valid: true
    };
  }

  /**
   * 恒定时间比较（防止时序攻击）
   */
  private constantTimeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
  }

  /**
   * 为消息添加签名
   * @param secretKey 密钥
   * @param messageBody 消息体
   * @returns 带签名的消息数据
   */
  signMessage(secretKey: string, messageBody: string): SignatureData {
    const timestamp = this.generateTimestamp();
    const nonce = this.generateNonce();
    const signature = this.generateSignature(secretKey, messageBody, timestamp, nonce);

    return {
      messageBody,
      timestamp,
      nonce,
      signature
    };
  }

  /**
   * 验证带签名的消息
   * @param secretKey 密钥
   * @param signatureData 签名数据
   * @returns 验证结果
   */
  verifySignedMessage(secretKey: string, signatureData: SignatureData): SignatureVerificationResult {
    return this.verifySignature(
      secretKey,
      signatureData.messageBody,
      signatureData.timestamp,
      signatureData.nonce,
      signatureData.signature
    );
  }

  /**
   * 为WebSocket消息添加签名
   * @param secretKey 密钥
   * @param message WebSocket消息
   * @returns 带签名的消息
   */
  signWebSocketMessage<T extends { type: string; data: unknown }>(
    secretKey: string,
    message: T
  ): T & { signature: string; timestamp: number; nonce: string } {
    const messageBody = JSON.stringify({ type: message.type, data: message.data });
    const signatureData = this.signMessage(secretKey, messageBody);

    return {
      ...message,
      signature: signatureData.signature,
      timestamp: signatureData.timestamp,
      nonce: signatureData.nonce
    };
  }

  /**
   * 验证WebSocket消息签名
   * @param secretKey 密钥
   * @param message 带签名的消息
   * @returns 验证结果
   */
  verifyWebSocketMessage<T extends { 
    type: string; 
    data: unknown; 
    signature?: string; 
    timestamp?: number; 
    nonce?: string 
  }>(
    secretKey: string,
    message: T
  ): SignatureVerificationResult {
    // 检查必需字段
    if (!message.signature || !message.timestamp || !message.nonce) {
      return {
        valid: false,
        error: '消息缺少签名、时间戳或nonce字段',
        code: 'MISSING_SIGNATURE_FIELDS'
      };
    }

    const messageBody = JSON.stringify({ type: message.type, data: message.data });
    return this.verifySignature(
      secretKey,
      messageBody,
      message.timestamp,
      message.nonce,
      message.signature
    );
  }

  /**
   * 生成会话密钥
   * @returns 64字节的随机密钥（HEX格式）
   */
  generateSessionKey(): string {
    return randomBytes(32).toString('hex');
  }

  /**
   * 从密码派生密钥
   * @param password 密码
   * @param salt 盐值
   * @returns 派生的密钥
   */
  deriveKeyFromPassword(password: string, salt: string): string {
    const hash = createHash('sha256');
    hash.update(password + salt);
    return hash.digest('hex');
  }

  /**
   * 生成盐值
   * @returns 随机盐值
   */
  generateSalt(): string {
    return randomBytes(16).toString('hex');
  }

  /**
   * 获取配置
   */
  getConfig(): SignatureConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(config: Partial<SignatureConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

/**
 * 创建签名工具实例
 */
export function createSignatureUtils(config?: Partial<SignatureConfig>): SignatureUtils {
  return SignatureUtils.getInstance(config);
}