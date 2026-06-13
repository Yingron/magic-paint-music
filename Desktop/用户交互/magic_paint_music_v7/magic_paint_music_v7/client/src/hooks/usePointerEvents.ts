import { useCallback, useRef } from 'react';

interface PointerState {
  x: number;
  y: number;
  pressure: number;
  pointerId: number;
  isDrawing: boolean;
}

interface UsePointerEventsOptions {
  onPointerDown?: (x: number, y: number, pressure: number) => void;
  onPointerMove?: (x: number, y: number, pressure: number) => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
  enabled?: boolean;
}

export function usePointerEvents({
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  enabled = true,
}: UsePointerEventsOptions) {
  const stateRef = useRef<PointerState>({
    x: 0,
    y: 0,
    pressure: 0,
    pointerId: -1,
    isDrawing: false,
  });

  const getEventPosition = useCallback((e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure || 0.5; // 默认压力值
    return { x, y, pressure };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      e.preventDefault();

      const { x, y, pressure } = getEventPosition(e);
      stateRef.current = {
        x,
        y,
        pressure,
        pointerId: e.pointerId,
        isDrawing: true,
      };

      onPointerDown?.(x, y, pressure);
    },
    [enabled, getEventPosition, onPointerDown]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled || !stateRef.current.isDrawing) return;
      e.preventDefault();

      const { x, y, pressure } = getEventPosition(e);
      stateRef.current.x = x;
      stateRef.current.y = y;
      stateRef.current.pressure = pressure;

      onPointerMove?.(x, y, pressure);
    },
    [enabled, getEventPosition, onPointerMove]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      e.preventDefault();

      if (stateRef.current.isDrawing && stateRef.current.pointerId === e.pointerId) {
        stateRef.current.isDrawing = false;
        onPointerUp?.();
      }
    },
    [enabled, onPointerUp]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent) => {
      if (!enabled) return;
      e.preventDefault();

      if (stateRef.current.isDrawing) {
        stateRef.current.isDrawing = false;
        onPointerCancel?.();
      }
    },
    [enabled, onPointerCancel]
  );

  return {
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
    },
    getState: () => stateRef.current,
  };
}
