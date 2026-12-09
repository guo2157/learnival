import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Learnival 学趣嘉年华',
        short_name: 'Learnival',
        description: '面向 1–2 年级小学生的学习小游戏合集',
        lang: 'zh-CN',
        display: 'standalone',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        background_color: '#FFF8E7',
        theme_color: '#FF8A65',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,webmanifest}'],
      },
    }),
  ],
  resolve: {
    dedupe: ['react', 'react-dom', 'dexie'],
  },
  server: { host: true },
  preview: { host: true },
});
