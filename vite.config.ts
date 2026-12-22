import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { verifyPublicInputs } from './scripts/publicBuild.ts'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const privateMode = mode === 'private'
  const data = fileURLToPath(new URL(privateMode ? './data/processed/bundle.json' : './data/demo.json', import.meta.url))
  if (privateMode && process.env.VERCEL) throw new Error('Private workbook mode is local only.')
  if (!privateMode) verifyPublicInputs(readFileSync(data, 'utf8'), readdirSync(new URL('./public/', import.meta.url)))
  if (!existsSync(data)) throw new Error('Run python -m scripts.clean_data before using private mode.')
  return {
    plugins: [react(), tailwind()],
    resolve: { alias: { 'virtual:sar-data': data } },
    build: { outDir: privateMode ? 'dist-private' : 'dist' },
  }
})
