import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/rokkitt'
import '@fontsource-variable/archivo-narrow'
import './styles.css'
import { ADDRESS } from './names'
import { App } from './ui/App'

const root = createRoot(document.getElementById('root')!)
const main = new URL(ADDRESS).hostname
if (`www.${location.hostname}` === main) {
  // Seats and saved games belong to one address, so everyone plays on the www. one. Keeps ?game= invites intact.
  const to = new URL(location.href)
  to.hostname = main
  location.replace(to)
} else if (import.meta.env.DEV && new URLSearchParams(location.search).has('state')) {
  // Draws the game from dev/state.json. Left out of the deployed site.
  const { StatePreview } = await import('./dev/StatePreview')
  root.render(<StrictMode><StatePreview /></StrictMode>)
} else root.render(<StrictMode><App /></StrictMode>)
