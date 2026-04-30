import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // Single deployable UI: output into Spring Boot static resources
    outDir: '../backend/src/main/resources/static',
    emptyOutDir: true,
  },
  server: {
    host: true, // 0.0.0.0 — reachable from other machines; use "localhost" to disable
    port: 5173,
    /** Fail startup if 5173 is taken so OAuth redirect (default 5173) and this URL stay aligned. */
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/oauth2': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/login': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/logout': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
