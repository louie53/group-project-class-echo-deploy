import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

// https://vite.dev/config/
export default defineConfig({
  // svgr enables `import Icon from 'foo.svg?react'` to import SVGs as React
  // components. Used to consume pixelarticons icons with currentColor support.
  plugins: [react(), svgr()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
      },
    },
  },
})
