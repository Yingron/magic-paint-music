import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.magicpaint.music',
  appName: '魔法涂鸦交响团',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    // 开发模式下指向本地服务器
    url: 'http://localhost:5173',
    cleartext: true,
  },
};

export default config;