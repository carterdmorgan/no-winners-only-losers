import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts so rules tests do not start the local game server.
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } })
