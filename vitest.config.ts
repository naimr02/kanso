import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Date bugs depend on the timezone, so every test runs behind, at and ahead of UTC.
const TIMEZONES = ['UTC', 'America/New_York', 'Asia/Kuala_Lumpur']

// Kept separate from vite.config.ts so unit tests do not load the PWA plugin.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['fake-indexeddb/auto'],
    // TZ has no effect on Date in worker threads.
    pool: 'forks',
    projects: TIMEZONES.map((TZ) => ({ test: { name: TZ, env: { TZ } } })),
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text', 'html'],
      // No global target: Playwright covers the interface.
      thresholds: Object.fromEntries(
        ['db', 'backup', 'shortcuts', 'lib'].map((folder) => [`src/${folder}/**`, { lines: 90 }])
      ),
    },
  },
})
