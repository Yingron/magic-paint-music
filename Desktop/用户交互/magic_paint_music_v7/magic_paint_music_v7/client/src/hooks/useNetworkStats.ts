/**
 * 网络状态 Hook
 * 
 * 提供网络延迟测量、同步状态管理等功能
 */

import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * 同步状态枚举
 */
export enum SyncStatus {
  /** 已同步 */
  SYNCED = 'SYNCED',
  /** 同步中 */
  SYNCING = 'SYNCING',
  /** 离线 */
  OFFLINE = 'OFFLINE',
  /** 延迟高 */
  LAG = 'LAG'
}

/**
 * 网络状态信息
 */
export interface NetworkStats {
  /** 往返延迟（毫秒） */
  rtt: number;
  /** 最近3次RTT的滑动平均值 */
  avgRtt: number;
  /** 同步状态 */
  syncStatus: SyncStatus;
  /** 活跃连接数 */
  activeConnections: number;
  /** 最后同步时间 */
  lastSyncTime: number;
  /** 是否正在同步 */
  isSyncing: boolean;
}

/**
 * 使用网络状态 Hook
 * @param socketRef - WebSocket Socket 实例的 ref（支持动态更新）
 * @param pingInterval - Ping 间隔（毫秒），默认5000ms
 */
export function useNetworkStats(socketRef: React.MutableRefObject<any | null> | null = null, pingInterval: number = 5000) {
  const [networkStats, setNetworkStats] = useState<NetworkStats>({
    rtt: 0,
    avgRtt: 0,
    syncStatus: SyncStatus.OFFLINE,
    activeConnections: 0,
    lastSyncTime: 0,
    isSyncing: false
  });

  const rttHistory = useRef<number[]>([]);
  const pingTimeoutRef = useRef<number | null>(null);
  const pingCountRef = useRef(0);
  const lastPingTimeRef = useRef(0);
  const currentSocketRef = useRef<any>(null);

  // 同步 socketRef 到内部 ref
  useEffect(() => {
    if (socketRef) {
      currentSocketRef.current = socketRef.current;
    }
  }, [socketRef]);

  /**
   * 发送 Ping 消息
   */
  const sendPing = useCallback(() => {
    const socket = socketRef?.current || currentSocketRef.current;
    if (!socket || !socket.connected) {
      return;
    }

    const timestamp = Date.now();
    lastPingTimeRef.current = timestamp;
    pingCountRef.current++;

    // 发送 Ping 消息
    socket.emit('PING', { timestamp, pingId: pingCountRef.current });

    // 设置超时
    pingTimeoutRef.current = window.setTimeout(() => {
      // Ping 超时，更新状态为 OFFLINE
      setNetworkStats(prev => ({
        ...prev,
        syncStatus: SyncStatus.OFFLINE
      }));
    }, 3000); // 3秒超时
  }, [socketRef]);

  /**
   * 处理 Pong 响应
   */
  const handlePong = useCallback((data: { timestamp: number; pingId: number }) => {
    // 清除超时
    if (pingTimeoutRef.current) {
      clearTimeout(pingTimeoutRef.current);
      pingTimeoutRef.current = null;
    }

    // 计算 RTT
    const rtt = Date.now() - data.timestamp;
    
    // 更新 RTT 历史
    rttHistory.current.push(rtt);
    if (rttHistory.current.length > 3) {
      rttHistory.current.shift();
    }

    // 计算平均 RTT
    const avgRtt = rttHistory.current.reduce((sum, val) => sum + val, 0) / rttHistory.current.length;

    // 获取当前 socket 连接状态
    const socket = socketRef?.current || currentSocketRef.current;
    const isConnected = socket?.connected;

    // 更新状态
    setNetworkStats(prev => {
      const newSyncStatus = determineSyncStatus(
        prev.isSyncing,
        isConnected,
        avgRtt
      );

      return {
        ...prev,
        rtt,
        avgRtt: Math.round(avgRtt),
        syncStatus: newSyncStatus,
        lastSyncTime: Date.now()
      };
    });
  }, [socketRef]);

  /**
   * 设置同步状态
   */
  const setIsSyncing = useCallback((isSyncing: boolean) => {
    const socket = socketRef?.current || currentSocketRef.current;
    const isConnected = socket?.connected;

    setNetworkStats(prev => {
      const newSyncStatus = determineSyncStatus(
        isSyncing,
        isConnected,
        prev.avgRtt
      );

      return {
        ...prev,
        isSyncing,
        syncStatus: newSyncStatus
      };
    });
  }, [socketRef]);

  /**
   * 设置活跃连接数
   */
  const setActiveConnections = useCallback((count: number) => {
    setNetworkStats(prev => ({
      ...prev,
      activeConnections: count
    }));
  }, []);

  /**
   * 设置最后同步时间
   */
  const setLastSyncTime = useCallback((timestamp?: number) => {
    setNetworkStats(prev => ({
      ...prev,
      lastSyncTime: timestamp || Date.now()
    }));
  }, []);

  /**
   * 根据条件确定同步状态
   */
  const determineSyncStatus = (
    isSyncing: boolean,
    isConnected: boolean,
    avgRtt: number
  ): SyncStatus => {
    if (!isConnected) {
      return SyncStatus.OFFLINE;
    }

    if (isSyncing) {
      return SyncStatus.SYNCING;
    }

    if (avgRtt >= 200 && avgRtt > 0) {
      return SyncStatus.LAG;
    }

    return SyncStatus.SYNCED;
  };

  /**
   * 获取同步状态配置
   */
  const getSyncStatusConfig = useCallback(() => {
    const { syncStatus, avgRtt } = networkStats;
    
    const configs: Record<SyncStatus, { label: string; color: string; icon: string }> = {
      [SyncStatus.SYNCED]: {
        label: '已同步',
        color: '#22c55e', // green-500
        icon: '✓'
      },
      [SyncStatus.SYNCING]: {
        label: '同步中…',
        color: '#eab308', // yellow-500
        icon: '⏳'
      },
      [SyncStatus.OFFLINE]: {
        label: '离线',
        color: '#ef4444', // red-500
        icon: '✕'
      },
      [SyncStatus.LAG]: {
        label: `延迟高 (${avgRtt}ms)`,
        color: '#f97316', // orange-500
        icon: '⚠'
      }
    };

    return configs[syncStatus];
  }, [networkStats]);

  // 初始化和清理
  useEffect(() => {
    const socket = socketRef?.current || currentSocketRef.current;
    if (!socket) {
      return;
    }

    // 监听连接状态
    const handleConnect = () => {
      setNetworkStats(prev => {
        const newSyncStatus = determineSyncStatus(
          prev.isSyncing,
          true,
          prev.avgRtt
        );
        return {
          ...prev,
          syncStatus: newSyncStatus
        };
      });
    };

    const handleDisconnect = () => {
      setNetworkStats(prev => ({
        ...prev,
        syncStatus: SyncStatus.OFFLINE
      }));
    };

    // 监听用户数量更新
    const handleUserCount = (data: { count: number }) => {
      setActiveConnections(data.count);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('PONG', handlePong);
    socket.on('userCount', handleUserCount);

    // 定时发送 Ping
    const interval = setInterval(() => {
      sendPing();
    }, pingInterval);

    // 立即发送一次 Ping
    sendPing();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('PONG', handlePong);
      socket.off('userCount', handleUserCount);
      
      clearInterval(interval);
      
      if (pingTimeoutRef.current) {
        clearTimeout(pingTimeoutRef.current);
      }
    };
  }, [socketRef, pingInterval, sendPing, handlePong, setActiveConnections]);

  return {
    networkStats,
    sendPing,
    setIsSyncing,
    setActiveConnections,
    setLastSyncTime,
    getSyncStatusConfig
  };
}

// export type { NetworkStats };