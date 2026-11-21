import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        manifest: {
          name: 'MOIT — MEMORY를 잇다',
          short_name: 'MOIT',
          description: '그 자리에 가야 열리는 친구의 추억',
          lang: 'ko',
          start_url: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#ffffff',
          theme_color: '#5b4cdb',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // SPA 라우팅: 새로고침해도 index.html
          navigateFallback: '/index.html',
          // 웹 푸시 받기·알림 누르기 (public/push-sw.js)
          importScripts: ['push-sw.js'],
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        },
      }),
    ],
    server: { port: 5173, strictPort: true },
    // 4173도 카카오 도메인·백엔드 CORS·R2 CORS에 등록돼 있어 프록시 없이 직접 부른다
    preview: { port: 4173, strictPort: true },
  };
});
