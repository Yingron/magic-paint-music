/**
 * 重试机制工具函数
 *
 * 提供带指数退避的重试功能，适用于网络请求等可能失败的操作
 */

export interface RetryOptions {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffFactor: number;
  retryOn?: (error: Error) => boolean;
  onRetry?: (attempt: number, error: Error, delayMs: number) => void;
}

const defaultOptions: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffFactor: 2,
  retryOn: () => true,
};

export async function retry<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<T> {
  const { maxAttempts, initialDelayMs, maxDelayMs, backoffFactor, retryOn, onRetry } = {
    ...defaultOptions,
    ...options,
  };

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt >= maxAttempts || !(retryOn?.(lastError) ?? true)) {
        // 确保 lastError 不为 null
        throw lastError || new Error('Retry failed without error');
      }

      const delayMs = Math.min(initialDelayMs * Math.pow(backoffFactor, attempt - 1), maxDelayMs);

      onRetry?.(attempt, lastError, delayMs);

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  // 确保在所有尝试失败后抛出错误
  throw lastError || new Error('Retry failed without error');
}

export async function retryWithJitter<T>(
  fn: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<T> {
  const jitterOptions: Partial<RetryOptions> = {
    ...options,
    onRetry: (attempt, error, delayMs) => {
      options.onRetry?.(attempt, error, delayMs);
    },
  };

  let currentDelay = options.initialDelayMs ?? defaultOptions.initialDelayMs;
  const maxDelay = options.maxDelayMs ?? defaultOptions.maxDelayMs;
  const factor = options.backoffFactor ?? defaultOptions.backoffFactor;

  const customOnRetry = (attempt: number, error: Error, delayMs: number) => {
    // 添加抖动：20%-100% 的延迟
    const jitter = delayMs * (0.2 + Math.random() * 0.8);
    currentDelay = Math.min(currentDelay * factor, maxDelay);
    return jitter;
  };

  return retry(fn, {
    ...jitterOptions,
    onRetry: (attempt, error, delayMs) => {
      const jitter = customOnRetry(attempt, error, delayMs);
      options.onRetry?.(attempt, error, jitter);
    },
  });
}
