import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/**
 * What the built site is allowed to load and run. Scripts only from the site itself (no inline scripts,
 * no eval), so text someone manages to inject cannot execute; fonts are bundled with the site; nothing may embed
 * plugins or post forms elsewhere. Applied to the production build only (the dev server needs inline scripts).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const securityMeta = (): Plugin => ({
  name: 'canopy-security-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
})

// `--mode artifact` builds the copy that is published inside Claude (no service worker there).
export default defineConfig(({ mode }) => ({
  // Relative base so the same build works at https://<user>.github.io/<repo>/ and anywhere else.
  base: './',
  plugins: [
    react(),
    // The copy published inside Claude gets its policy from Claude itself.
    ...(mode === 'artifact' ? [] : [securityMeta()]),
    VitePWA({
      disable: mode === 'artifact',
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.png', 'icons/*.png', 'img/*.jpg', 'img/*.png'],
      manifest: {
        name: 'Havoc',
        short_name: 'Havoc',
        description: 'Habits, projects, goals, a focus timer and Stat Check in one personal dashboard.',
        theme_color: '#101010',
        background_color: '#0f0f0f',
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
        // woff2: the Poppins font files (self-hosted, so the app looks right offline)
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2,webmanifest}'],
        // sw-notify.js handles taps on the reminder notification; it is imported, not precached as a page asset.
        globIgnores: ['sw-notify.js'],
        importScripts: ['sw-notify.js'],
        // A new version takes over on the next load instead of waiting for every tab to close.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
  build: { target: 'es2022', outDir: mode === 'artifact' ? 'dist-artifact' : 'dist' },
  // css.include: lets tests read the style sheets as text (?raw imports); otherwise Vitest hands them over empty.
  test: { include: ['src/**/*.test.ts'], environment: 'node', css: { include: [/\.css\?raw$/] } },
}))
