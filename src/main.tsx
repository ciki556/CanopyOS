import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { applyIconStyle, storedIconStyle } from './lib/iconStyle'
import { applyTheme, storedTheme } from './lib/theme'
import { fitViewport } from './lib/viewport'
// Poppins, self-hosted (bundled and cached for offline use; no requests to other sites): the four weights in use.
import '@fontsource/poppins/latin-300.css'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import './styles/index.css'

// Also done by public/theme-boot.js before the first paint; this sets the theme colour for the status bar.
applyTheme(storedTheme())
applyIconStyle(storedIconStyle())
fitViewport()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Offline support and "install to home screen" for the standalone web app.
// Skipped inside Claude (artifacts cannot run service workers) and in framed previews.
if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && window.self === window.top && 'serviceWorker' in navigator) {
  registerSW({ immediate: true })
}
