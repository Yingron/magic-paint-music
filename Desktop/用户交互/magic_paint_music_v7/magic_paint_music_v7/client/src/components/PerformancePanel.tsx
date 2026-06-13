/**
 * 性能指标面板组件
 */

import React, { useState } from 'react';
import type { NetworkStats } from '../hooks/useNetworkStats';
import type { FPSStats } from '../hooks/useFPS';

interface PerformancePanelProps {
  networkStats: NetworkStats;
  fpsStats: FPSStats;
  syncStatusConfig: {
    label: string;
    color: string;
    icon: string;
  };
}

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  networkStats,
  fpsStats,
  syncStatusConfig,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const formatTime = (timestamp: number): string => {
    if (!timestamp) return '--:--:--';
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const getRttColor = (rtt: number): string => {
    if (rtt === 0) return '#6b7280';
    if (rtt < 100) return '#22c55e';
    if (rtt < 200) return '#eab308';
    return '#ef4444';
  };

  const getFpsColor = (fps: number): string => {
    if (fps === 0) return '#6b7280';
    if (fps >= 55) return '#22c55e';
    if (fps >= 30) return '#eab308';
    return '#ef4444';
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 1000,
        fontFamily: 'Monaco, "Menlo", "Ubuntu Mono", monospace',
        fontSize: '12px',
      }}
    >
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        title={isExpanded ? '收起面板' : '展开性能面板'}
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          backgroundColor: 'rgba(30, 30, 50, 0.9)',
          color: '#fff',
          border: 'none',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '20px',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.3)',
          transition: 'transform 0.2s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = 'scale(1.1)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = 'scale(1)';
        }}
      >
        {isExpanded ? '✕' : '📊'}
      </button>

      {isExpanded && (
        <div
          style={{
            backgroundColor: 'rgba(30, 30, 50, 0.95)',
            borderRadius: '12px',
            padding: '16px',
            minWidth: '240px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
            color: '#e5e7eb',
            marginTop: '10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '12px',
              paddingBottom: '8px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <span style={{ fontWeight: '600', fontSize: '13px' }}>性能指标</span>
            <div
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: syncStatusConfig.color,
                animation: 'pulse 2s infinite',
              }}
              title={syncStatusConfig.label}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>同步状态</span>
            <span style={{ color: syncStatusConfig.color, fontSize: '13px', fontWeight: '600' }}>
              {syncStatusConfig.icon} {syncStatusConfig.label}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>网络延迟</span>
            <span style={{ color: getRttColor(networkStats.rtt), fontSize: '13px', fontWeight: '600' }}>
              {networkStats.rtt ? `${networkStats.rtt}ms` : '--'}
              {networkStats.avgRtt > 0 && (
                <span style={{ color: '#6b7280', fontSize: '10px', marginLeft: '4px' }}>
                  (avg: {networkStats.avgRtt}ms)
                </span>
              )}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>活跃连接</span>
            <span style={{ color: '#fff', fontSize: '13px', fontWeight: '600' }}>
              {networkStats.activeConnections || '--'} 人
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>帧率 (FPS)</span>
            <span style={{ color: getFpsColor(fpsStats.fps), fontSize: '13px', fontWeight: '600' }}>
              {fpsStats.fps || '--'}
              {showDetails && (
                <span style={{ color: '#6b7280', fontSize: '10px', marginLeft: '4px' }}>
                  ({fpsStats.minFps}-{fpsStats.maxFps})
                </span>
              )}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
            <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>最后同步</span>
            <span style={{ color: '#fff', fontSize: '13px', fontWeight: '600' }}>
              {formatTime(networkStats.lastSyncTime)}
            </span>
          </div>

          <button
            onClick={() => setShowDetails(!showDetails)}
            style={{
              width: 'auto',
              height: 'auto',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '10px',
              marginTop: '10px',
              backgroundColor: 'rgba(255, 255, 255, 0.1)',
              color: '#e5e7eb',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            {showDetails ? '隐藏详情' : '显示详情'}
          </button>

          {showDetails && (
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>平均FPS</span>
                <span style={{ color: getFpsColor(fpsStats.avgFps), fontSize: '13px', fontWeight: '600' }}>
                  {fpsStats.avgFps || '--'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>状态码</span>
                <span style={{ color: '#fff', fontSize: '13px', fontWeight: '600' }}>
                  {networkStats.syncStatus}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ color: '#9ca3af', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>同步中</span>
                <span style={{ color: '#fff', fontSize: '13px', fontWeight: '600' }}>
                  {networkStats.isSyncing ? '是' : '否'}
                </span>
              </div>
            </div>
          )}

          <style>{`
            @keyframes pulse {
              0%, 100% { opacity: 1; }
              50% { opacity: 0.5; }
            }
          `}</style>
        </div>
      )}
    </div>
  );
};

export default PerformancePanel;