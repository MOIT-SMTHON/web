import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { Readable } from 'node:stream';

/**
 * 미리보기(4173) 전용 프록시.
 * 백엔드 CORS와 R2 버킷 CORS가 http://localhost:5173만 허용하므로, `npm run preview`로 띄운 빌드는
 * API(/api)와 R2 업로드(/r2-proxy/<host>/...)를 같은 출처로 보내고 여기서 대신 전달한다.
 * 개발 서버(5173)와 배포 환경은 프록시 없이 직접 부른다.
 */
function previewR2Proxy(): Plugin {
  return {
    name: 'moit-preview-r2-proxy',
    configurePreviewServer(server) {
      server.middlewares.use('/r2-proxy/', async (req, res) => {
        try {
          const rest = (req.url ?? '').replace(/^\/+/, '');
          const host = rest.split('/')[0];
          if (!/^[a-z0-9.-]+\.r2\.cloudflarestorage\.com$/i.test(host)) {
            res.statusCode = 400;
            res.end('bad host');
            return;
          }
          const target = `https://${rest}`;
          const headers: Record<string, string> = {};
          if (req.headers['content-type']) headers['content-type'] = String(req.headers['content-type']);
          if (req.headers['content-length']) headers['content-length'] = String(req.headers['content-length']);
          const init: RequestInit & { duplex?: 'half' } = {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : (Readable.toWeb(req) as ReadableStream),
            duplex: 'half', // node fetch로 스트림을 보낼 때 필요
          };
          const r = await fetch(target, init);
          res.statusCode = r.status;
          res.end(Buffer.from(await r.arrayBuffer()));
        } catch (e) {
          res.statusCode = 502;
          res.end(String(e));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const apiOrigin = env.VITE_API_BASE_URL ? new URL(env.VITE_API_BASE_URL).origin : 'http://localhost:8080';

  return {
    plugins: [
      react(),
      previewR2Proxy(),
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
          // API·R2 프록시 경로는 SW가 가로채지 않음 (항상 네트워크)
          navigateFallbackDenylist: [/^\/api\//, /^\/r2-proxy\//],
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        },
      }),
    ],
    server: { port: 5173, strictPort: true },
    preview: {
      port: 4173,
      strictPort: true,
      proxy: {
        '/api': {
          target: apiOrigin,
          changeOrigin: true,
          // 브라우저 Origin(4173)을 지워 백엔드 CORS 검사를 피한다 (같은 출처 요청처럼)
          configure: (proxy) => proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin')),
        },
      },
    },
  };
});
