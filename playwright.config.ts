import 'dotenv/config'
import { defineConfig } from '@playwright/test'
const url = process.env.APP_URL!
export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.ts',
  workers: 1,
  timeout: 90000,
  reporter: 'list',
  use: { baseURL: url, launchOptions: { executablePath: process.env.CHROME }, reducedMotion: 'reduce' },
  webServer: {
    command: 'npm run start -- --port ' + new URL(url).port,
    url,
    reuseExistingServer: false,
    timeout: 100000,
  },
})
