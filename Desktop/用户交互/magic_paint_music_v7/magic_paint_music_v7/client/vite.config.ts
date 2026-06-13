import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '魔法涂鸦交响团',
        short_name: '涂鸦乐队',
        description: '画线即演奏，实时多人协同音乐绘画 Web 应用',
        version: '0.2.0',
        manifest_version: 3,
        display: 'standalone',
        orientation: 'any',
        background_color: '#0f0f23',
        theme_color: '#4f46e5',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: 'icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https?:\/\//,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'external-resources',
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
        // 预缓存配置
        globPatterns: ['**/*.{html,js,css,png,svg,woff2}'],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, '../shared'),
    },
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: {
          pixi: ['pixi.js'],
          tone: ['tone'],
          socketio: ['socket.io-client'],
          react: ['react', 'react-dom'],
          zustand: ['zustand'],
        },
        assetFileNames: 'assets/[name]-[hash][extname]',
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
      },
    },
    minify: 'terser',
    sourcemap: false,
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    open: true,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'dist/**',
        '*.config.*',
        '**/*.d.ts',
      ],
    },
  },
});
