/**
 * 重连提示组件
 *
 * 显示断线重连状态
 */
import React from 'react';

interface ReconnectBannerProps {
  isVisible: boolean;
  attempt: number;
  maxAttempts: number;
}

export const ReconnectBanner: React.FC<ReconnectBannerProps> = ({
  isVisible,
  attempt,
  maxAttempts,
}) => {
  if (!isVisible) return null;

  return (
    <div className='reconnect-banner'>
      <div className='reconnect-banner__spinner' />
      <span className='reconnect-banner__text'>
        连接已断开，正在重连... ({attempt}/{maxAttempts})
      </span>
    </div>
  );
};

export default ReconnectBanner;
