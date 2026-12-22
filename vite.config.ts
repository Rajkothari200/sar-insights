import { createHash } from 'node:crypto'
import { expectedDigest } from './src/assessment.ts'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { verifyPublicInputs } from './scripts/publicBuild.ts'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const privateMode = mode === 'private'
  const assessmentMode = mode === 'assessment'
  const demo = new URL('./data/demo.json', import.meta.url)
  const source = privateMode ? './data/processed/bundle.json'
    : assessmentMode ? './private/submission/SAR-Insights-Assessment.json' : './data/demo.json'
  const data = fileURLToPath(new URL(source, import.meta.url))
  if (privateMode && process.env.VERCEL) throw new Error('Private workbook mode is local only.')
  if (!privateMode) verifyPublicInputs(readFileSync(demo, 'utf8'), readdirSync(new URL('./public/', import.meta.url)))
  if (!existsSync(data)) throw new Error('Generate the workbook bundle or assessment attachment before building this mode.')
  if (assessmentMode && createHash('sha256').update(readFileSync(data)).digest('hex') !== expectedDigest) {
    throw new Error('The assessment build requires the reviewed de-identified snapshot.')
  }
  return {
    plugins: [react(), tailwind()],
    resolve: { alias: { 'virtual:sar-data': data } },
    build: { outDir: privateMode ? 'dist-private' : assessmentMode ? 'private/vercel-stage/assessment-build' : 'dist' },
  }
})
