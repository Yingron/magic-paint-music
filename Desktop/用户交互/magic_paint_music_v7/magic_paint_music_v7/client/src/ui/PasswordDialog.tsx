/**
 * 密码输入对话框组件
 *
 * 用于私密房间加入时的密码验证
 */
import React, { useState, useEffect, useRef } from 'react';

interface PasswordDialogProps {
  isOpen: boolean;
  roomName?: string;
  onSubmit: (password: string) => void;
  onCancel: () => void;
  error?: string;
}

export const PasswordDialog: React.FC<PasswordDialogProps> = ({
  isOpen,
  roomName,
  onSubmit,
  onCancel,
  error,
}) => {
  const [password, setPassword] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim().length >= 4) {
      onSubmit(password);
    }
  };

  if (!isOpen) return null;

  return (
    <div className='dialog-overlay'>
      <div className='dialog'>
        <h3 className='dialog__title'>🔒 私密房间</h3>
        <p className='dialog__text'>请输入密码加入 {roomName ? `"${roomName}"` : '房间'}</p>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type='password'
            className='dialog__input'
            placeholder='4-6位密码'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={4}
            maxLength={6}
            autoComplete='off'
          />
          {error && <p className='dialog__error'>{error}</p>}
          <div className='dialog__actions'>
            <button type='button' className='dialog__btn dialog__btn--cancel' onClick={onCancel}>
              取消
            </button>
            <button
              type='submit'
              className='dialog__btn dialog__btn--submit'
              disabled={password.trim().length < 4}
            >
              加入
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PasswordDialog;
