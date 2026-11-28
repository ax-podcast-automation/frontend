import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { httpOrigin } from './api-origins.ts'

export default defineConfig(({ command, mode }) => {
  const plugins = [react(), tailwindcss()]
  if (command !== 'serve') return { plugins }
  const env = loadEnv(mode, process.cwd(), 'PODCAST_DEV_')
  const target = httpOrigin(env.PODCAST_DEV_BACKEND_ORIGIN?.trim() || 'http://127.0.0.1:8000')
  return { plugins, server: { proxy: { '/api/': target } } }
})
