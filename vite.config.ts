import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => ({
  base: './',
  assetsInclude: ['**/*.bin'], // modelos 3D de render/modelo.py
  // `npm run build:single` genera un único HTML que funciona sin servidor.
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', ...(mode === 'single' && { assetsInlineLimit: 1e8 }) },
}))
