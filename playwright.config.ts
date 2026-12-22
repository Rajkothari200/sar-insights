import { defineConfig } from '@playwright/test'

const privateSource = process.env.SAR_VERIFY_PRIVATE === '1'
const port = privateSource ? 4191 : 4190
const baseURL = 'http://127.0.0.1:' + port

export default defineConfig({
  testDir: './e2e',
  testMatch: privateSource ? '**/private.spec.ts' : process.env.SAR_VERIFY_ASSESSMENT === '1' ? ['**/demo.spec.ts', '**/assessment.spec.ts'] : '**/demo.spec.ts',
  use: {
    baseURL, actionTimeout: 5000,
    ...(process.env.SAR_BROWSER ? { channel: process.env.SAR_BROWSER } : {}),
  },
  webServer: {
    command: 'npm run dev -- --port ' + port + ' --strictPort' + (privateSource ? ' --mode private' : ''),
    url: baseURL,
    reuseExistingServer: false,
  },
})
