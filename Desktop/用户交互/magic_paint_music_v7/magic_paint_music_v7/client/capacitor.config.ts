import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.app',
  appName: '魔法涂鸦交响团',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    // 开发时使用的地址（用于 Live Reload）
    url: 'http://localhost:5173',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
    },
  },
};

export default config;
