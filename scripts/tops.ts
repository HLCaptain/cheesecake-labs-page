import { existsSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * The landing's second top, to compare on a phone (src/pages/jobs-top/). It exists only in a
 * build started with VITE_TOPS=1; every other build contains no trace of it.
 */
export function tops(wanted = process.env.VITE_TOPS === '1'): Plugin {
  const id = 'virtual:tops'
  const entry = join(import.meta.dirname, '../src/pages/jobs-top/index.tsx')
  return {
    name: 'tops',
    resolveId: (source) => (source !== id ? undefined : wanted && existsSync(entry) ? entry : `\0${id}`),
    load: (source) => (source === `\0${id}` ? 'export const LandingTop = null, TopSwitch = null' : undefined),
  }
}
