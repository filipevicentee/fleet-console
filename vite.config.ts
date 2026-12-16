import { existsSync, readFileSync } from 'node:fs'
import { Agent } from 'node:https'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

// The dev server forwards /api to Fleet, so the browser never talks to Fleet across sites.
// FLEET_URL and FLEET_CA (the CA that signed Fleet's certificate) can be set in .env.local.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.FLEET_URL || 'https://192.168.5.68:1337'
  const caFile = env.FLEET_CA || '/mnt/c/Users/admin/fleet-deployment/rootCA.pem'
  const agent = existsSync(caFile) ? new Agent({ ca: readFileSync(caFile), keepAlive: true }) : undefined

  return {
    plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react(), tailwindcss()],
    server: {
      proxy: {
        '/api': { target, changeOrigin: true, secure: true, agent },
      },
    },
  }
})
