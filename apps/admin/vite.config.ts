import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A API não expõe CORS: em desenvolvimento o painel fala com ela pelo proxy /api.
// 127.0.0.1 em vez de localhost: a API escuta só no IPv4 local e o localhost pode resolver para ::1.
const API = process.env.DIGIOWA_API ?? 'http://127.0.0.1:3333'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
    },
  },
})
