/**
 * 角色切换组件
 *
 * 支持：
 * - 观众模式和画家模式切换
 * - 显示当前角色状态
 */
import React from 'react';
import type { UserRole } from '../../../shared/protocol';

interface RoleSwitcherProps {
  currentRole: UserRole;
  onSwitchRole: (newRole: UserRole) => void;
  disabled?: boolean;
}

export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  currentRole,
  onSwitchRole,
  disabled = false,
}) => {
  const handleToggle = () => {
    const newRole = currentRole === 'painter' ? 'spectator' : 'painter';
    onSwitchRole(newRole);
  };

  return (
    <div className='role-switcher'>
      <span className='role-switcher__label'>
        {currentRole === 'painter' ? '👤 画家模式' : '👁️ 观众模式'}
      </span>
      <button
        className='role-switcher__btn'
        onClick={handleToggle}
        disabled={disabled}
        title={currentRole === 'painter' ? '切换为观众' : '切换为画家'}
      >
        {currentRole === 'painter' ? '→ 观众' : '← 画家'}
      </button>
    </div>
  );
};

export default RoleSwitcher;
