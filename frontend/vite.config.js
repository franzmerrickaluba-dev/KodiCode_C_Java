import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Proxy API requests to the backend server (preserve /api prefix)
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
        // No rewrite: keep '/api' so backend route '/api/...' is preserved
      },
      // For WebSocket if needed
      '/socket.io': {
        target: 'ws://localhost:8000',
        ws: true
      }
    }
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    globals: true,
    // Reduce file handle pressure on Windows/OneDrive
    pool: 'forks',
    maxThreads: 1,
    minThreads: 1
  }
})
