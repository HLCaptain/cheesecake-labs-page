import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Rough ideas live in src/sketches/<name>/ and open at /sketch/<name>. They exist
 * only in a build started with SKETCHES=all, or SKETCHES=<name> for one of them;
 * every other build contains no trace of them.
 */
export function sketches(chosen = process.env.SKETCHES): Plugin {
  const id = 'virtual:sketches'
  return {
    name: 'sketches',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return
      const root = join(import.meta.dirname, '../src/sketches')
      const names = !chosen || !existsSync(root)
        ? []
        : readdirSync(root, { withFileTypes: true })
            .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, 'index.tsx')) && (chosen === 'all' || chosen.split(',').includes(entry.name)))
            .map((entry) => entry.name)
      const items = names.map((name) => {
        const note = join(root, name, 'note.txt')
        // First line: what it does. Second line: "stays: …", "folds: …" or "stops: …", what becomes of it.
        const [text = '', then = ''] = existsSync(note) ? readFileSync(note, 'utf8').trim().split('\n') : []
        return `{ name: ${JSON.stringify(name)}, note: ${JSON.stringify(text)}, then: ${JSON.stringify(then)}, load: () => import(${JSON.stringify(join(root, name, 'index.tsx'))}) }`
      })
      return `export default [${items.join(',\n')}]`
    },
  }
}
