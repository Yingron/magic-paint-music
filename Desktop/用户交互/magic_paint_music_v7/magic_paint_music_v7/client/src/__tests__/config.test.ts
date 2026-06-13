/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { onConfigChange } from '../config/index';
import {
  canvasConfig,
  audioConfig,
  networkConfig,
  performanceConfig,
  getConfig,
  updateConfig,
  getAllConfig,
} from '../config/index';

describe('config - 配置中心测试', () => {
  describe('默认配置值', () => {
    it('画布配置应有正确的默认值', () => {
      expect(canvasConfig.MAX_STROKES).toBeGreaterThan(0);
      expect(canvasConfig.MAX_STROKE_POINTS).toBeGreaterThan(0);
      expect(canvasConfig.MOVE_THROTTLE_MS).toBeGreaterThan(0);
      expect(canvasConfig.DEFAULT_STROKE_WIDTH).toBeGreaterThan(0);
    });

    it('音频配置应有正确的默认值', () => {
      expect(audioConfig.DEFAULT_BPM).toBeGreaterThanOrEqual(60);
      expect(audioConfig.DEFAULT_BPM).toBeLessThanOrEqual(240);
      expect(audioConfig.MIN_BPM).toBeLessThan(audioConfig.MAX_BPM);
      expect(audioConfig.MAX_SIMULTANEOUS_NOTES).toBeGreaterThan(0);
    });

    it('网络配置应有正确的默认值', () => {
      expect(networkConfig.SERVER_URL).toBeTruthy();
      expect(networkConfig.RECONNECT_DELAY).toBeGreaterThan(0);
      expect(networkConfig.MAX_RECONNECT_ATTEMPTS).toBeGreaterThan(0);
      expect(networkConfig.MESSAGE_BATCH_INTERVAL).toBeGreaterThan(0);
    });

    it('性能配置应有正确的默认值', () => {
      expect(performanceConfig.TARGET_FPS).toBeGreaterThan(0);
      expect(performanceConfig.MAX_VISIBLE_STROKES).toBeGreaterThan(0);
      expect(performanceConfig.MEMORY.SLEEP_TIMEOUT_MS).toBeGreaterThan(0);
      expect(performanceConfig.MEMORY.MAX_ACTIVE_AUDIO_INSTANCES).toBeGreaterThan(0);
    });
  });

  describe('getConfig', () => {
    it('应正确获取配置值', () => {
      expect(getConfig('canvasConfig', 'MAX_STROKES')).toBe(canvasConfig.MAX_STROKES);
      expect(getConfig('audioConfig', 'DEFAULT_BPM')).toBe(audioConfig.DEFAULT_BPM);
    });

    it('对于无效的配置名应返回 undefined', () => {
      expect(getConfig('invalidConfig', 'key')).toBeUndefined();
    });
  });

  describe('updateConfig', () => {
    let listeners: ReturnType<typeof onConfigChange>[] = [];

    beforeEach(() => {
      // 收集监听器以便清理
    });

    afterEach(() => {
      // 清理所有监听器
      listeners.forEach((unsub) => unsub());
      listeners = [];
    });

    it('应正确更新配置值', () => {
      const originalValue = canvasConfig.MAX_STROKES;
      const newValue = 100;

      // 使用类型断言避免重载问题
      (updateConfig as (configName: string, key: string, value: unknown) => void)(
        'canvasConfig',
        'MAX_STROKES',
        newValue
      );

      expect(canvasConfig.MAX_STROKES).toBe(newValue);

      // 恢复原值
      canvasConfig.MAX_STROKES = originalValue;
    });

    it('对于无效的配置名应警告但不抛出错误', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      (updateConfig as (configName: string, key: string, value: unknown) => void)(
        'invalidConfig',
        'key',
        'value'
      );

      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('getAllConfig', () => {
    it('应返回所有配置', () => {
      const allConfig = getAllConfig();

      expect(allConfig).toHaveProperty('canvas');
      expect(allConfig).toHaveProperty('audio');
      expect(allConfig).toHaveProperty('network');
      expect(allConfig).toHaveProperty('performance');
      expect(allConfig).toHaveProperty('collab');
      expect(allConfig).toHaveProperty('dev');
    });
  });

  describe('配置边界值验证', () => {
    it('BPM 应在有效范围内', () => {
      expect(audioConfig.DEFAULT_BPM).toBeGreaterThanOrEqual(audioConfig.MIN_BPM);
      expect(audioConfig.DEFAULT_BPM).toBeLessThanOrEqual(audioConfig.MAX_BPM);
    });

    it('并发音符数应在有效范围内', () => {
      expect(audioConfig.MAX_SIMULTANEOUS_NOTES).toBeGreaterThanOrEqual(
        audioConfig.BENCHMARK.MIN_CONCURRENT_NOTES
      );
      expect(audioConfig.MAX_SIMULTANEOUS_NOTES).toBeLessThanOrEqual(
        audioConfig.BENCHMARK.MAX_CONCURRENT_NOTES
      );
    });

    it('对象池大小应大于0', () => {
      expect(performanceConfig.POOL.MAX_POOL_SIZE).toBeGreaterThan(0);
      expect(performanceConfig.POOL.CLEANUP_INTERVAL_MS).toBeGreaterThan(0);
    });
  });
});
