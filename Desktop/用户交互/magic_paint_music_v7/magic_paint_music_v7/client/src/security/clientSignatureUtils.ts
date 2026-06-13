/**
 * 前端签名工具类
 * 
 * 使用Web Crypto API提供HMAC-SHA256签名生成功能
 */

/**
 * 签名配置
 */
export interface SignatureConfig {
  /** 算法类型 */
  algorithm: 'SHA-256' | 'SHA-512';
  /** 签名有效期（毫秒） */
  signatureExpiry: number;
  /** 时间窗口容差（毫秒） */
  timestampTolerance: number;
  /** Nonce 长度（字节） */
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
 * 签名工具类
 */
export class ClientSignatureUtils {
  private static instance: ClientSignatureUtils;
  private config: SignatureConfig;

  private constructor(config: Partial<SignatureConfig> = {}) {
    this.config = {
      algorithm: config.algorithm ?? 'SHA-256',
      signatureExpiry: config.signatureExpiry ?? 5000, // 5秒
      timestampTolerance: config.timestampTolerance ?? 2000, // 2秒容差
      nonceLength: config.nonceLength ?? 16
    };
  }

  static getInstance(config?: Partial<SignatureConfig>): ClientSignatureUtils {
    if (!ClientSignatureUtils.instance) {
      ClientSignatureUtils.instance = new ClientSignatureUtils(config);
    }
    return ClientSignatureUtils.instance;
  }

  /**
   * 生成随机Nonce
   */
  async generateNonce(): Promise<string> {
    const array = new Uint8Array(this.config.nonceLength);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 生成时间戳
   */
  generateTimestamp(): number {
    return Date.now();
  }

  /**
   * 导入密钥
   */
  private async importKey(secretKey: string): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secretKey);
    
    return await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: this.config.algorithm },
      false,
      ['sign', 'verify']
    );
  }

  /**
   * 生成签名
   * @param secretKey 密钥
   * @param messageBody 消息体
   * @param timestamp 时间戳
   * @param nonce 一次性随机数
   * @returns 签名字符串
   */
  async generateSignature(
    secretKey: string,
    messageBody: string,
    timestamp: number,
    nonce: string
  ): Promise<string> {
    // 构造签名数据
    const signatureData = `${messageBody}|${timestamp}|${nonce}`;
    
    // 导入密钥
    const key = await this.importKey(secretKey);
    
    // 编码数据
    const encoder = new TextEncoder();
    const data = encoder.encode(signatureData);
    
    // 生成签名
    const signature = await crypto.subtle.sign('HMAC', key, data);
    
    // 转换为HEX字符串
    return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 为消息添加签名
   * @param secretKey 密钥
   * @param messageBody 消息体
   * @returns 带签名的消息数据
   */
  async signMessage(secretKey: string, messageBody: string): Promise<SignatureData> {
    const timestamp = this.generateTimestamp();
    const nonce = await this.generateNonce();
    const signature = await this.generateSignature(secretKey, messageBody, timestamp, nonce);

    return {
      messageBody,
      timestamp,
      nonce,
      signature
    };
  }

  /**
   * 为WebSocket消息添加签名
   * @param secretKey 密钥
   * @param message WebSocket消息
   * @returns 带签名的消息
   */
  async signWebSocketMessage<T extends { type: string; data: unknown }>(
    secretKey: string,
    message: T
  ): Promise<T & { signature: string; timestamp: number; nonce: string }> {
    const messageBody = JSON.stringify({ type: message.type, data: message.data });
    const signatureData = await this.signMessage(secretKey, messageBody);

    return {
      ...message,
      signature: signatureData.signature,
      timestamp: signatureData.timestamp,
      nonce: signatureData.nonce
    };
  }

  /**
   * 批量为消息添加签名
   * @param secretKey 密钥
   * @param messages WebSocket消息数组
   * @returns 带签名的消息数组
   */
  async signWebSocketMessages<T extends { type: string; data: unknown }>(
    secretKey: string,
    messages: T[]
  ): Promise<Array<T & { signature: string; timestamp: number; nonce: string }>> {
    return Promise.all(
      messages.map(message => this.signWebSocketMessage(secretKey, message))
    );
  }

  /**
   * 生成会话密钥
   * @returns 64字节的随机密钥（HEX格式）
   */
  async generateSessionKey(): Promise<string> {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 从密码派生密钥
   * @param password 密码
   * @param salt 盐值
   * @returns 派生的密钥
   */
  async deriveKeyFromPassword(password: string, salt: string): Promise<string> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );

    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: encoder.encode(salt),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      256
    );

    return Array.from(new Uint8Array(derivedBits), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 生成盐值
   * @returns 随机盐值
   */
  async generateSalt(): Promise<string> {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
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
 * 创建前端签名工具实例
 */
export function createClientSignatureUtils(config?: Partial<SignatureConfig>): ClientSignatureUtils {
  return ClientSignatureUtils.getInstance(config);
}

/**
 * WebSocket签名包装器
 * 自动为发送的消息添加签名
 */
export class WebSocketSigner {
  private signatureUtils: ClientSignatureUtils;
  private secretKey: string | null = null;

  constructor(config?: Partial<SignatureConfig>) {
    this.signatureUtils = ClientSignatureUtils.getInstance(config);
  }

  /**
   * 设置密钥
   */
  setSecretKey(secretKey: string): void {
    this.secretKey = secretKey;
  }

  /**
   * 获取密钥
   */
  getSecretKey(): string | null {
    return this.secretKey;
  }

  /**
   * 清除密钥
   */
  clearSecretKey(): void {
    this.secretKey = null;
  }

  /**
   * 检查是否已设置密钥
   */
  hasSecretKey(): boolean {
    return this.secretKey !== null;
  }

  /**
   * 为消息添加签名
   */
  async signMessage<T extends { type: string; data: unknown }>(
    message: T
  ): Promise<T & { signature: string; timestamp: number; nonce: string }> {
    if (!this.secretKey) {
      throw new Error('未设置密钥，请先调用 setSecretKey()');
    }

    return await this.signatureUtils.signWebSocketMessage(this.secretKey, message);
  }

  /**
   * 批量为消息添加签名
   */
  async signMessages<T extends { type: string; data: unknown }>(
    messages: T[]
  ): Promise<Array<T & { signature: string; timestamp: number; nonce: string }>> {
    if (!this.secretKey) {
      throw new Error('未设置密钥，请先调用 setSecretKey()');
    }

    return await this.signatureUtils.signWebSocketMessages(this.secretKey, messages);
  }

  /**
   * 包装Socket.IO客户端，自动为发送的消息添加签名
   */
  wrapSocketClient(socket: any): void {
    const originalEmit = socket.emit.bind(socket);

    socket.emit = async (eventName: string, ...args: any[]) => {
      // 只为特定事件添加签名
      const eventsToSign = [
        'STROKE_START',
        'STROKE_MOVE',
        'STROKE_END',
        'STROKE_TRANSFORM',
        'STROKE_DELETE',
        'STROKE_CLEAR',
        'USER_RENAME',
        'CHAT_MESSAGE',
        'NOTE_TRIGGER',
        'BATCH_ACTIONS',
        'INCREMENTAL_SYNC'
      ];

      if (eventsToSign.includes(eventName) && this.secretKey) {
        try {
          // 假设第一个参数是消息对象
          const message = args[0];
          if (message && typeof message === 'object') {
            const signedMessage = await this.signMessage(message);
            args[0] = signedMessage;
          }
        } catch (error) {
          console.error('签名失败:', error);
          // 签名失败时仍然发送原始消息
        }
      }

      return originalEmit(eventName, ...args);
    };
  }
}

/**
 * 创建WebSocket签名器实例
 */
export function createWebSocketSigner(config?: Partial<SignatureConfig>): WebSocketSigner {
  return new WebSocketSigner(config);
}