import { pbkdf2Sync, randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

/** The PIN the tests use. The site under test is built to accept it instead of the app's real PIN. */
export const TEST_PIN = '246810'
const salt = randomBytes(16)
const TEST_GATE = JSON.stringify({ salt: salt.toString('base64'), iterations: 1000, hash: pbkdf2Sync(TEST_PIN, salt, 1000, 32, 'sha256').toString('base64') })

/** End-to-end smoke tests. They run against the production build served by `vite preview`. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: 'npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port 4173 --strictPort',
    url: 'http://localhost:4173',
    // Never reuse a server that might be serving a normal build with the real PIN.
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_PIN_GATE: TEST_GATE },
  },
})
