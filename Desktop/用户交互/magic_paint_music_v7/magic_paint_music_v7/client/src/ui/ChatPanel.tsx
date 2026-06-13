/**
 * 聊天面板组件
 *
 * 支持功能：
 * - 实时聊天消息
 * - 预设表情选择
 * - 未读消息提示
 * - 自动滚动到最新消息
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { ChatMessage, UserProfile } from '../../../shared/protocol';

interface ChatPanelProps {
  messages: ChatMessage[];
  currentUser: UserProfile | null;
  onSendMessage: (content: string) => void;
  isOpen?: boolean;
  onToggle?: () => void;
  unreadCount?: number;
}

// 预设表情列表
const EMOJI_LIST = ['😀', '🎵', '🎨', '✨', '👍', '❤️', '🎉', '🔥', '😂', '🤔'];

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  currentUser,
  onSendMessage,
  isOpen = true,
  onToggle,
  unreadCount = 0,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [localUnread, setLocalUnread] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wasOpenRef = useRef(isOpen);

  // 监听开关状态
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      setLocalUnread(0);
    } else {
      wasOpenRef.current = false;
    }
  }, [isOpen]);

  // 未读消息计数
  useEffect(() => {
    if (!isOpen && messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.userId !== currentUser?.id) {
        setLocalUnread((prev) => prev + 1);
      }
    }
  }, [messages, isOpen, currentUser?.id]);

  // 自动滚动到最新消息
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, scrollToBottom]);

  // 发送消息
  const handleSend = () => {
    const content = inputValue.trim();
    if (!content) return;

    onSendMessage(content);
    setInputValue('');
    inputRef.current?.focus();
  };

  // 键盘发送
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 添加表情到输入框
  const insertEmoji = (emoji: string) => {
    setInputValue((prev) => {
      const newValue = prev + emoji;
      return newValue.slice(0, 140);
    });
    inputRef.current?.focus();
  };

  return (
    <div className={`chat-panel ${isOpen ? 'chat-panel--open' : 'chat-panel--collapsed'}`}>
      {/* 头部 */}
      <div className='chat-panel__header' onClick={onToggle}>
        <span className='chat-panel__title'>
          💬 聊天
          {localUnread > 0 && !isOpen && <span className='chat-panel__badge'>{localUnread}</span>}
        </span>
        <button className='chat-panel__toggle'>{isOpen ? '▼' : '▶'}</button>
      </div>

      {/* 消息列表 */}
      {isOpen && (
        <div className='chat-panel__body'>
          <div className='chat-panel__messages'>
            {messages.length === 0 && (
              <div className='chat-panel__empty'>暂无消息，开始聊天吧！</div>
            )}
            {messages.map((msg) => {
              const isOwnMessage = msg.userId === currentUser?.id;
              return (
                <div
                  key={msg.id}
                  className={`chat-message ${isOwnMessage ? 'chat-message--own' : ''}`}
                >
                  <div className='chat-message__header'>
                    <span className='chat-message__author' style={{ color: msg.userColor }}>
                      {isOwnMessage ? '你' : msg.userName}
                    </span>
                    <span className='chat-message__time'>{formatTime(msg.timestamp)}</span>
                  </div>
                  <div className='chat-message__content'>{msg.content}</div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* 表情选择器 */}
          <div className='chat-panel__emojis'>
            {EMOJI_LIST.map((emoji) => (
              <button
                key={emoji}
                className='chat-panel__emoji-btn'
                onClick={() => insertEmoji(emoji)}
                title={emoji}
              >
                {emoji}
              </button>
            ))}
          </div>

          {/* 输入框 */}
          <div className='chat-panel__input-area'>
            <input
              ref={inputRef}
              type='text'
              className='chat-panel__input'
              placeholder='输入消息...'
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value.slice(0, 140))}
              onKeyDown={handleKeyDown}
              maxLength={140}
            />
            <span className='chat-panel__char-count'>{inputValue.length}/140</span>
            <button
              className='chat-panel__send-btn'
              onClick={handleSend}
              disabled={!inputValue.trim()}
            >
              发送
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatPanel;
