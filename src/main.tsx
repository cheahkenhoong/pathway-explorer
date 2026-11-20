import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './mobile.css'
import './mobile-journey.css'
import App from './App.tsx'
import { initViewMode } from './hooks/useViewMode'

// Sets <html data-view="mobile|desktop"> before the first paint, so the right layout shows straight away.
initViewMode()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
