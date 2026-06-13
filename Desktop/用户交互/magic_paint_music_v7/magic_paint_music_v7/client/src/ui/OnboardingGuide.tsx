/**
 * 新手引导 — 无文字脉冲动画，提示画蓝色圆
 */
import { useEffect, useState } from 'react';

const GUIDE_KEY = 'magic-doodle-guide-seen';

export function OnboardingGuide({ onDismiss }: { onDismiss?: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(GUIDE_KEY)) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(GUIDE_KEY, '1');
    setVisible(false);
    onDismiss?.();
  };

  return (
    <div className='onboarding-guide' role='dialog' aria-label='新手引导'>
      <div className='onboarding-guide__pulse' aria-hidden>
        <div className='onboarding-guide__circle' />
        <div className='onboarding-guide__brush-dot' style={{ background: '#3b82f6' }} />
      </div>
      <p className='onboarding-guide__hint'>试试用蓝色画一个圆 🎹</p>
      <button type='button' onClick={dismiss}>
        知道了
      </button>
    </div>
  );
}

export function OnboardingGuideStyles() {
  return (
    <style>{`
      .onboarding-guide {
        position: fixed; inset: 0; z-index: 200;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: rgba(0,0,0,0.55); pointer-events: auto;
      }
      .onboarding-guide__pulse {
        position: relative; width: 120px; height: 120px;
        animation: guide-pulse 2s ease-in-out infinite;
      }
      .onboarding-guide__circle {
        position: absolute; inset: 0;
        border: 3px dashed #3b82f6; border-radius: 50%;
        opacity: 0.8;
      }
      .onboarding-guide__brush-dot {
        position: absolute; top: -8px; left: 50%; transform: translateX(-50%);
        width: 16px; height: 16px; border-radius: 50%;
        box-shadow: 0 0 12px #3b82f6;
      }
      @keyframes guide-pulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.08); opacity: 0.85; }
      }
      .onboarding-guide__hint { color: #e8e8f0; margin: 20px 0 12px; font-size: 1rem; }
      .onboarding-guide button {
        padding: 8px 20px; border: none; border-radius: 8px;
        background: #4f46e5; color: #fff; cursor: pointer;
      }
    `}</style>
  );
}
