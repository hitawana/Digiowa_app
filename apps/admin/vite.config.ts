import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A API não expõe CORS: em desenvolvimento o painel fala com ela pelo proxy /api.
const API = process.env.DIGIOWA_API ?? 'http://localhost:3333'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') },
    },
  },
})
