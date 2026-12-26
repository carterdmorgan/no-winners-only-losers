import { bindings, defineConfig, exports } from 'cf/config'
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'no-winners-only-losers',
    compatibilityDate: '2026-12-01',
    entrypoint,
    // src/main.tsx sends visitors without the www. on to the first address.
    domains: ['www.nowinnersonlylosers.com', 'nowinnersonlylosers.com'],
    // Keep the original address working too.
    workersDev: true,
    assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
    env: {
      // How long a player must be gone before the others can play on for them.
      ABSENT_SECONDS: bindings.text('60'),
      // How long the auctioneer must wait after the last bid.
      SOLD_SECONDS: bindings.text('5'),
      // Set to '1' to log each time a sleeping game wakes up.
      LOG_WAKES: bindings.text(''),
    },
    exports: { GameRoom: exports.durableObject({ storage: 'sqlite' }) },
  },
})
