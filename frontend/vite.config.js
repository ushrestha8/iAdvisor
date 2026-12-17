import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Send /api calls to the Flask backend while developing
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
