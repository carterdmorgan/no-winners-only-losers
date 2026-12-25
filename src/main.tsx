import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/rokkitt'
import '@fontsource-variable/archivo-narrow'
import './styles.css'
import { App } from './ui/App'
import { TITLE } from './names'

document.title = TITLE

const root = createRoot(document.getElementById('root')!)
if (import.meta.env.DEV && new URLSearchParams(location.search).has('state')) {
  // Draws the game from dev/state.json. Left out of the deployed site.
  const { StatePreview } = await import('./dev/StatePreview')
  root.render(<StrictMode><StatePreview /></StrictMode>)
} else root.render(<StrictMode><App /></StrictMode>)
