/**
 * 错误日志收集器
 *
 * 统一收集应用中的错误日志，支持：
 * - 控制台错误捕获
 * - 网络请求错误
 * - 自定义错误上报
 * - 错误日志本地存储
 */

export interface ErrorLog {
  id: string;
  timestamp: string;
  type: 'error' | 'warning' | 'info';
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
  userAgent: string;
  url: string;
}

export class ErrorLogger {
  private static instance: ErrorLogger;
  private logs: ErrorLog[] = [];
  private maxLogs = 50;
  private isInitialized = false;

  private constructor() {}

  public static getInstance(): ErrorLogger {
    if (!ErrorLogger.instance) {
      ErrorLogger.instance = new ErrorLogger();
    }
    return ErrorLogger.instance;
  }

  public initialize(): void {
    if (this.isInitialized) return;

    this.loadLogs();
    this.setupConsoleOverride();
    this.setupGlobalErrorHandler();
    this.setupPromiseRejectionHandler();

    this.isInitialized = true;
  }

  private loadLogs(): void {
    try {
      const stored = localStorage.getItem('errorLogs');
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch (e) {
      console.warn('[ErrorLogger] Failed to load stored logs:', e);
      this.logs = [];
    }
  }

  private saveLogs(): void {
    try {
      localStorage.setItem('errorLogs', JSON.stringify(this.logs));
    } catch (e) {
      console.warn('[ErrorLogger] Failed to save logs:', e);
    }
  }

  private setupConsoleOverride(): void {
    const originalError = console.error.bind(console);
    const originalWarn = console.warn.bind(console);

    console.error = (...args: unknown[]) => {
      originalError(...args);
      this.log(
        'error',
        args
          .map((arg) => {
            try {
              if (typeof arg === 'object') {
                // 尝试安全地序列化对象，避免循环引用
                return JSON.stringify(arg, null, 2);
              }
              return String(arg);
            } catch (e) {
              // 如果序列化失败，返回对象的类型和部分信息
              return `[Object: ${arg?.constructor?.name || 'Unknown'}]`;
            }
          })
          .join(' ')
      );
    };

    console.warn = (...args: unknown[]) => {
      originalWarn(...args);
      this.log(
        'warning',
        args
          .map((arg) => {
            try {
              if (typeof arg === 'object') {
                return JSON.stringify(arg, null, 2);
              }
              return String(arg);
            } catch (e) {
              return `[Object: ${arg?.constructor?.name || 'Unknown'}]`;
            }
          })
          .join(' ')
      );
    };
  }

  private setupGlobalErrorHandler(): void {
    window.addEventListener('error', (event) => {
      this.log('error', event.message, {
        stack: event.error?.stack,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    });
  }

  private setupPromiseRejectionHandler(): void {
    window.addEventListener('unhandledrejection', (event) => {
      this.log('error', `Unhandled promise rejection: ${event.reason}`, {
        reason: event.reason instanceof Error ? event.reason.stack : String(event.reason),
      });
    });
  }

  public log(
    type: 'error' | 'warning' | 'info',
    message: string,
    context?: Record<string, unknown>
  ): void {
    const errorLog: ErrorLog = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
      type,
      message,
      stack: new Error().stack?.split('\n').slice(2).join('\n'),
      context,
      userAgent: navigator.userAgent,
      url: window.location.href,
    };

    this.logs.push(errorLog);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }

    this.saveLogs();

    // 如果是错误类型，尝试发送到服务端
    if (type === 'error') {
      this.sendToServer(errorLog);
    }
  }

  private async sendToServer(log: ErrorLog): Promise<void> {
    try {
      // 可以配置错误日志服务端点
      // 使用 Vite 注入的环境变量
      const endpoint = (window as unknown as { env?: { VITE_ERROR_LOG_ENDPOINT?: string } }).env
        ?.VITE_ERROR_LOG_ENDPOINT;
      if (endpoint) {
        await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(log),
          keepalive: true,
        });
      }
    } catch (e) {
      // 忽略发送失败，日志已存储在本地
    }
  }

  public getLogs(): ErrorLog[] {
    return [...this.logs];
  }

  public getLogsByType(type: ErrorLog['type']): ErrorLog[] {
    return this.logs.filter((log) => log.type === type);
  }

  public clearLogs(): void {
    this.logs = [];
    this.saveLogs();
  }

  public getErrorCount(): number {
    return this.logs.filter((log) => log.type === 'error').length;
  }

  public exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}

export const errorLogger = ErrorLogger.getInstance();
