import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Tauri requires a fixed port and the host to be true
  server: {
    port: 1420,
    strictPort: true,
    host: true,
  },
  // Prevent Vite from clearing the screen when running in Tauri
  clearScreen: false,
  optimizeDeps: {
    // The lazily-loaded CodeEditor imports @codemirror/* directly. Without
    // pre-bundling them as shared entries, dev mode loads a second copy of
    // @codemirror/state alongside the one inside @uiw/react-codemirror,
    // breaking instanceof checks ("Unrecognized extension value").
    include: [
      '@codemirror/state',
      '@codemirror/view',
      '@codemirror/language',
      '@codemirror/search',
      '@codemirror/commands',
      '@codemirror/autocomplete',
      '@codemirror/lang-python',
      '@uiw/react-codemirror',
    ],
  },
  build: {
    // Tauri uses Chromium on Windows and WebKit on macOS/Linux
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari13',
    // Don't minify for debug builds
    minify: !process.env.TAURI_ENV_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
  },
})
