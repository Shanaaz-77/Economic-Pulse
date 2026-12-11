import http from 'node:http';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Disable HTTP keep-alive pooling toward Uvicorn to avoid ECONNRESET races on idle 5s sockets
const proxyAgent = new http.Agent({ keepAlive: false });

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    open: false,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
        agent: proxyAgent,
        timeout: 30000,
        proxyTimeout: 30000,
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            if (res && !res.headersSent) {
              res.writeHead(502, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: {
                    code: 'BACKEND_UNREACHABLE',
                    message: `Backend API server at http://127.0.0.1:8000 is unreachable (${err.code || err.message}).`,
                  },
                  detail: `Backend API server at http://127.0.0.1:8000 is unreachable (${err.code || err.message}).`,
                })
              );
            }
          });
        },
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          recharts: ['recharts'],
          framer: ['framer-motion'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
