import React, { useRef, useEffect, useCallback } from 'react';
import * as PIXI from 'pixi.js';

interface ResponsiveCanvasProps {
  onCanvasReady?: (app: PIXI.Application) => void;
  className?: string;
}

export const ResponsiveCanvas: React.FC<ResponsiveCanvasProps> = ({
  onCanvasReady,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const handleResize = useCallback(() => {
    if (appRef.current && containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      appRef.current.renderer.resize(width, height);
      appRef.current.screen.width = width;
      appRef.current.screen.height = height;
    }
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    // 创建 Pixi 应用
    const app = new PIXI.Application({
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
      backgroundColor: 0x12121f,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });

    containerRef.current.appendChild(app.view as HTMLCanvasElement);
    appRef.current = app;

    // 设置事件模式
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;

    // 通知父组件 Canvas 已准备好
    onCanvasReady?.(app);

    // 使用 ResizeObserver 监听容器尺寸变化
    resizeObserverRef.current = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserverRef.current.observe(containerRef.current);

    // 监听窗口 resize 事件作为备用
    window.addEventListener('resize', handleResize);

    return () => {
      resizeObserverRef.current?.disconnect();
      window.removeEventListener('resize', handleResize);
      app.destroy(true);
      appRef.current = null;
    };
  }, [onCanvasReady, handleResize]);

  return (
    <div
      ref={containerRef}
      className={`w-full h-full ${className}`}
      style={{ touchAction: 'none' }}
    />
  );
};
