/**
 * 帧率监测 Hook
 * 
 * 使用 requestAnimationFrame 计算过去 1 秒内帧数
 * 页面不可见时停止计算或降低频率
 */

import { useState, useEffect, useRef, useCallback } from 'react';

export interface FPSStats {
  /** 当前帧率 */
  fps: number;
  /** 平均帧率 */
  avgFps: number;
  /** 最低帧率 */
  minFps: number;
  /** 最高帧率 */
  maxFps: number;
}

/**
 * 使用帧率监测 Hook
 * @param updateInterval - 更新间隔（毫秒），默认1000ms
 */
export function useFPS(updateInterval: number = 1000) {
  const [fpsStats, setFpsStats] = useState<FPSStats>({
    fps: 0,
    avgFps: 0,
    minFps: 0,
    maxFps: 0,
  });

  const frameCountRef = useRef(0);
  const lastTimeRef = useRef(Date.now());
  const fpsHistoryRef = useRef<number[]>([]);
  const animationFrameIdRef = useRef<number | null>(null);
  const isVisibleRef = useRef(true);

  /**
   * 帧计数函数
   */
  const countFrame = useCallback(() => {
    if (!isVisibleRef.current) {
      // 页面不可见时降低频率
      animationFrameIdRef.current = requestAnimationFrame(countFrame);
      return;
    }

    frameCountRef.current++;
    const now = Date.now();
    const elapsed = now - lastTimeRef.current;

    if (elapsed >= updateInterval) {
      // 计算当前帧率
      const fps = Math.round((frameCountRef.current * 1000) / elapsed);

      // 更新历史记录（保留最近10次）
      fpsHistoryRef.current.push(fps);
      if (fpsHistoryRef.current.length > 10) {
        fpsHistoryRef.current.shift();
      }

      // 计算统计数据
      const avgFps = Math.round(
        fpsHistoryRef.current.reduce((sum, val) => sum + val, 0) / fpsHistoryRef.current.length
      );
      const minFps = Math.min(...fpsHistoryRef.current);
      const maxFps = Math.max(...fpsHistoryRef.current);

      setFpsStats({
        fps,
        avgFps,
        minFps,
        maxFps,
      });

      // 重置计数器
      frameCountRef.current = 0;
      lastTimeRef.current = now;
    }

    animationFrameIdRef.current = requestAnimationFrame(countFrame);
  }, [updateInterval]);

  useEffect(() => {
    // 开始帧计数
    animationFrameIdRef.current = requestAnimationFrame(countFrame);

    // 监听页面可见性变化
    const handleVisibilityChange = () => {
      isVisibleRef.current = !document.hidden;
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [countFrame]);

  return fpsStats;
}

// export type { FPSStats };