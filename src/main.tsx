import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { fitViewport } from './lib/viewport'
import './styles/index.css'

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
