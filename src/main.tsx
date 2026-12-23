import { StrictMode, type ReactNode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App'
import { startPresses } from './motion/press'
import { resolveLegacyHashRoute } from './routing'
import { startTheme } from './theme'
import './index.css'

if (import.meta.env.VITE_ROUTER_MODE === 'history') {
  const target = resolveLegacyHashRoute(window.location.hash, window.location.search)
  if (target !== null) window.history.replaceState(window.history.state, '', target)
}

startTheme()
startPresses()

const container = document.getElementById('root')!
// The built HTML may already hold this page. Any other address that was answered with the landing starts empty.
const page = container.dataset.page
delete container.dataset.page
const ready = page !== undefined && page === window.location.pathname
const render = (app: ReactNode) => {
  const tree = <StrictMode>{app}</StrictMode>
  if (ready) hydrateRoot(container, tree)
  else createRoot(container).render(tree)
}

const posthogKey = import.meta.env.VITE_PUBLIC_POSTHOG_KEY
if (posthogKey) {
  // The analytics library is downloaded only when a key is configured.
  import('posthog-js/react').then(
    ({ PostHogProvider }) => {
      const options = {
        api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
        person_profiles: 'identified_only' as const,
      }
      render(
        <PostHogProvider apiKey={posthogKey} options={options}>
          <App />
        </PostHogProvider>,
      )
    },
    // The page must not depend on analytics: a blocked or failed download still renders it.
    () => render(<App />),
  )
} else {
  render(<App />)
}
