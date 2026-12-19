import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules[\\/](recharts|d3-|victory-vendor)/.test(id)) return 'charts'
          if (/node_modules[\\/](motion|framer-motion)/.test(id)) return 'motion'
        },
      },
    },
  },
})
