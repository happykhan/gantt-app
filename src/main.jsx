import { createRoot } from 'react-dom/client'

// Keep each editor's layout and dependencies out of the other entry point.
const classic = /^\/(classic|about)\/?$/.test(window.location.pathname)
const entry = classic
  ? Promise.all([import('./App.jsx'), import('./index.css')])
  : Promise.all([import('./transit/App.jsx'), import('./transit/index.css')])

entry.then(([module]) => {
  const App = module.default
  createRoot(document.getElementById('root')).render(<App />)
})
