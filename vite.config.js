import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('leaflet')) return 'vendor-leaflet'
            if (id.includes('@supabase')) return 'vendor-supabase'
            if (id.includes('jszip') || id.includes('togeojson')) return 'vendor-gis'
          }
        },
      },
    },
  },
})
