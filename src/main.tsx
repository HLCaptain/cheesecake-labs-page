import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { resolveLegacyHashRoute } from './routing'
import './index.css'

if (import.meta.env.VITE_ROUTER_MODE === 'history') {
  const target = resolveLegacyHashRoute(window.location.hash, window.location.search)
  if (target !== null) window.history.replaceState(window.history.state, '', target)
}

const root = createRoot(document.getElementById('root')!)
const render = (app: ReactNode) => root.render(<StrictMode>{app}</StrictMode>)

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
