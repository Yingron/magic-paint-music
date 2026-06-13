/**
 * 对象池管理器 - 复用频繁创建/销毁的 PIXI 对象
 */
import * as PIXI from 'pixi.js';

// 对象池配置
const POOL_CONFIG = {
  MAX_POOL_SIZE: 50,
  CLEANUP_INTERVAL_MS: 30000,
};

/**
 * Graphics 对象池
 */
class GraphicsPool {
  private pool: PIXI.Graphics[] = [];
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.startCleanup();
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      while (this.pool.length > POOL_CONFIG.MAX_POOL_SIZE) {
        const gfx = this.pool.pop();
        if (gfx) {
          gfx.destroy();
        }
      }
    }, POOL_CONFIG.CLEANUP_INTERVAL_MS);
  }

  acquire(): PIXI.Graphics {
    if (this.pool.length > 0) {
      const gfx = this.pool.pop()!;
      gfx.clear();
      return gfx;
    }
    return new PIXI.Graphics();
  }

  release(gfx: PIXI.Graphics): void {
    if (this.pool.length < POOL_CONFIG.MAX_POOL_SIZE) {
      gfx.clear();
      this.pool.push(gfx);
    } else {
      gfx.destroy();
    }
  }

  dispose(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    for (const gfx of this.pool) {
      gfx.destroy();
    }
    this.pool = [];
  }

  get size(): number {
    return this.pool.length;
  }
}

/**
 * 临时高亮/手柄对象池
 */
class TempGraphicsPool extends GraphicsPool {
  acquire(): PIXI.Graphics {
    const gfx = super.acquire();
    // 默认样式
    gfx.lineStyle(2, 0xffffff, 0.8);
    gfx.beginFill(0x3b82f6, 0.3);
    return gfx;
  }
}

/**
 * 光点粒子对象池
 */
class ParticlePool {
  private pool: PIXI.Sprite[] = [];
  private texture: PIXI.Texture | null = null;

  private createTexture(): PIXI.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 20;
    canvas.height = 20;
    const ctx = canvas.getContext('2d')!;

    // 创建径向渐变光点
    const gradient = ctx.createRadialGradient(10, 10, 0, 10, 10, 10);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.8)');
    gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 20, 20);

    return PIXI.Texture.from(canvas);
  }

  acquire(): PIXI.Sprite {
    if (!this.texture) {
      this.texture = this.createTexture();
    }

    if (this.pool.length > 0) {
      const sprite = this.pool.pop()!;
      sprite.visible = true;
      sprite.alpha = 1;
      sprite.scale.set(1);
      return sprite;
    }
    return new PIXI.Sprite(this.texture);
  }

  release(sprite: PIXI.Sprite): void {
    if (this.pool.length < POOL_CONFIG.MAX_POOL_SIZE) {
      sprite.visible = false;
      this.pool.push(sprite);
    } else {
      sprite.destroy();
    }
  }

  dispose(): void {
    for (const sprite of this.pool) {
      sprite.destroy();
    }
    this.pool = [];
    if (this.texture) {
      this.texture.destroy();
      this.texture = null;
    }
  }

  get size(): number {
    return this.pool.length;
  }
}

// 全局对象池实例
export const graphicsPool = new GraphicsPool();
export const tempGraphicsPool = new TempGraphicsPool();
export const particlePool = new ParticlePool();

/**
 * 释放所有对象池
 */
export function disposeAllPools(): void {
  graphicsPool.dispose();
  tempGraphicsPool.dispose();
  particlePool.dispose();
}

/**
 * 获取对象池统计信息
 */
export function getPoolStats(): {
  graphicsPoolSize: number;
  tempPoolSize: number;
  particlePoolSize: number;
} {
  return {
    graphicsPoolSize: graphicsPool.size,
    tempPoolSize: tempGraphicsPool.size,
    particlePoolSize: particlePool.size,
  };
}
