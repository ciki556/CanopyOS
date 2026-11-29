import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// `--mode artifact` builds the copy that is published inside Claude (no service worker there).
export default defineConfig(({ mode }) => ({
  // Relative base so the same build works at https://<user>.github.io/<repo>/ and anywhere else.
  base: './',
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'artifact',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/*.png', 'img/*.jpg'],
      manifest: {
        name: 'Canopy OS',
        short_name: 'Canopy',
        description: 'Habits, projects, goals, a focus timer and Stat Check in one personal dashboard.',
        theme_color: '#171917',
        background_color: '#171917',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,webmanifest}'],
        // sw-notify.js handles taps on the reminder notification; it is imported, not precached as a page asset.
        globIgnores: ['sw-notify.js'],
        importScripts: ['sw-notify.js'],
        // A new version takes over on the next load instead of waiting for every tab to close.
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    }),
  ],
  build: { target: 'es2022', outDir: mode === 'artifact' ? 'dist-artifact' : 'dist' },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
}))
