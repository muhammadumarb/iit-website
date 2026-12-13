import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// In development the API runs on :2000. Proxying keeps the browser on one origin,
// so the refresh-token cookie works without any CORS setup.
export default defineConfig({
  plugins: [
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/api': 'http://localhost:2000',
      '/uploads': 'http://localhost:2000',
    },
  },
})
