import { useEffect, useState } from 'react'
import MascotLayer from './generated/MascotLayer.jsx'
import SoundToggle from './generated/SoundToggle.jsx'
import { routes } from './generated/routes.js'
import { bindRouter, resolveRoute, startRouter } from './runtime/astroRouter.js'

// Body order mirrors the original: mascot layer, routed <main>, sound toggle.
// Both live outside the routed tree so they survive navigation, with Astro's semantics:
// - MascotLayer gets the current route: its speech-bubble lines are per-page content
//   that Astro swaps on navigation (the canvas/badge/handle inside are persisted).
// - SoundToggle gets the route of the first load only: it is a persisted element, so
//   it keeps that page's initial state (hidden on home until the intro reveals it).
export default function App() {
  const [path, setPath] = useState(() => resolveRoute(location.pathname))
  const [initialPath] = useState(path)
  bindRouter(setPath)
  useEffect(() => {
    startRouter()
  }, [])
  const Page = routes[path]
  return (
    <>
      <MascotLayer route={path} />
      <Page />
      <SoundToggle route={initialPath} />
    </>
  )
}
