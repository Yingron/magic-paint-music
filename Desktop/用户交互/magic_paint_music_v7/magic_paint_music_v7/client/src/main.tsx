import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

declare global {
  interface Window {
    Tone?: {
      start: () => Promise<void>;
    };
  }
}

const registerSW = async () => {
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('Service Worker registered:', registration);
    } catch (error) {
      console.error('Service Worker registration failed:', error);
    }
  }
};

registerSW();

document.addEventListener('DOMContentLoaded', () => {
  const startAudioContext = async () => {
    try {
      if (window.Tone) {
        await window.Tone.start();
      }
      document.removeEventListener('click', startAudioContext);
      document.removeEventListener('touchstart', startAudioContext);
    } catch (error) {
      console.warn('Audio context start failed:', error);
    }
  };

  document.addEventListener('click', startAudioContext, { once: true });
  document.addEventListener('touchstart', startAudioContext, { once: true });
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
