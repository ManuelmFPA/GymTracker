import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { PwaUpdater } from './components/PwaUpdater'
import { ServerWakeBanner } from './components/ServerWakeBanner'
import './index.css'
import { initInstallPrompt } from './utils/installPrompt'
import { initRestAlarm } from './utils/restAlarm'

initInstallPrompt()
initRestAlarm()

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
        <PwaUpdater />
        <ServerWakeBanner />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
