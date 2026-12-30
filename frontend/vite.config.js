import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',   // allow LAN access
    open: false,       // don't auto-open a browser tab
    proxy: {
      // Normal API calls: /api/... -> backend /api/...
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true
      },
      // Safety net: /auth/... -> backend /api/auth/...
      '/auth': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
        rewrite: (path) => '/api' + path
      },
      // Socket.IO realtime updates
      '/socket.io': {
        target: 'http://127.0.0.1:3000',
        ws: true,
        changeOrigin: true
      }
    }
  }
})