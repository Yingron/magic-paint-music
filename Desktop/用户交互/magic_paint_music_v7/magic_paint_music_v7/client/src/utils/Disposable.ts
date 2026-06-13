/**
 * Disposable 接口和资源管理工具
 *
 * 提供统一的资源清理机制，确保所有资源都能被正确释放
 */

export interface Disposable {
  dispose(): void;
}

export class ResourceManager {
  private resources: Set<Disposable> = new Set();
  private isDisposed = false;

  register(resource: Disposable): void {
    if (this.isDisposed) {
      throw new Error('ResourceManager has been disposed');
    }
    this.resources.add(resource);
  }

  unregister(resource: Disposable): void {
    this.resources.delete(resource);
  }

  dispose(): void {
    if (this.isDisposed) return;

    this.isDisposed = true;

    for (const resource of this.resources) {
      try {
        resource.dispose();
      } catch (error) {
        console.warn('[ResourceManager] Error disposing resource:', error);
      }
    }

    this.resources.clear();
  }

  get size(): number {
    return this.resources.size;
  }

  has(resource: Disposable): boolean {
    return this.resources.has(resource);
  }
}

export class DisposableCollection implements Disposable {
  private items: Disposable[] = [];

  add(item: Disposable): void {
    this.items.push(item);
  }

  remove(item: Disposable): void {
    const index = this.items.indexOf(item);
    if (index > -1) {
      this.items.splice(index, 1);
    }
  }

  dispose(): void {
    for (const item of this.items) {
      try {
        item.dispose();
      } catch (error) {
        console.warn('[DisposableCollection] Error disposing item:', error);
      }
    }
    this.items = [];
  }

  get length(): number {
    return this.items.length;
  }
}

export function using<T extends Disposable, R>(resource: T, fn: (resource: T) => R): R {
  try {
    return fn(resource);
  } finally {
    try {
      resource.dispose();
    } catch (error) {
      console.warn('[using] Error disposing resource:', error);
    }
  }
}

export const globalResourceManager = new ResourceManager();

// 应用退出时自动清理所有资源
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    globalResourceManager.dispose();
  });
}
