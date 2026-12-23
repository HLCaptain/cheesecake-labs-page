import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { Pages } from './App'

/** Used by scripts/prerender.ts during the build; main.tsx takes the result over in the browser. */
export const render = (path: string) =>
  renderToString(
    <StrictMode>
      <StaticRouter location={path}>
        <Pages />
      </StaticRouter>
    </StrictMode>,
  )
