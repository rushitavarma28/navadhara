import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative base so the production build works from the GitHub Pages
  // project subpath (/navadhara/) as well as locally.
  base: './',
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    chunkSizeWarningLimit: 2500,
  },
})
