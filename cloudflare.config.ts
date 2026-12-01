import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'japanese-lms',
    entrypoint: './worker/index.ts',
    compatibilityDate: '2026-11-27',
    workersDev: true,
    previewUrls: false,
    assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
    env: {
      DB: bindings.d1({ id: 'ea173f58-ab11-4c36-93b7-c69268b032ec' }),
      LOGIN_LIMIT: bindings.rateLimit({ namespace: '1001', simple: { limit: 12, period: 60 } }),
      CLOUDINARY_CLOUD_NAME: bindings.secret(),
      CLOUDINARY_API_KEY: bindings.secret(),
      CLOUDINARY_API_SECRET: bindings.secret(),
    },
    observability: { enabled: true, traces: { enabled: true } },
  },
})
