import { createPath, parsePath, type Location, type Navigator, type To } from 'react-router-dom'
import { appIndex } from '../apps/apps'
import { onChosen } from '../dial/chosen'
import { covers, theDial } from '../dial/Dial'
import { screenHeight } from '../dial/layout'
import { fade, morphIn } from '../motion/fade'
import { reducedMotion } from '../motion/reduced'
import { routeFor, viewFor, type View } from '../site'
import { canTransition, startHeaderPresses, transition } from './transition'

/**
 * Travel between pages: the site's own history, so that every change can carry its parts from
 * one page to the next, and Back returns to the exact place. Links stay plain <Link>s; the
 * router hands them to `navigator` below.
 *
 * Every history entry carries its number, how deep it is, where the visitor stood (scroll, the
 * dial's stop, a selector for the link that was pressed) and `back`: the page a Back link on it
 * leads to.
 */
type Kind = 'row' | 'dial' | 'field' | 'fade'
interface Origin {
  path: string
  depth: number
  /** How the change that opened the page looked; Back plays it in reverse. */
  kind?: Kind
}
interface Entry {
  number: number
  depth: number
  back: Origin | null
  scroll?: number
  stop?: number
  focus?: string
}

const hashRouting = import.meta.env.VITE_ROUTER_MODE !== 'history'
const hrefOf = (path: string) => (hashRouting ? `#${path}` : path)
const readPath = () => (hashRouting ? location.hash.slice(1) || '/' : location.pathname + location.search + location.hash)
const pathname = (path: string) => parsePath(path).pathname ?? '/'
const readEntry = () => (history.state as Entry | null)?.number === undefined ? null : (history.state as Entry)

const toLocation = (path: string): Location => ({ pathname: '/', search: '', hash: '', ...parsePath(path), state: null, key: String(readEntry()?.number ?? 0) })
export const currentLocation = () => toLocation(readPath())

let showPage: (location: Location) => void = () => {}
/** The page that shows, and its entry. */
let path = ''
let entry: Entry = { number: 0, depth: 0, back: null }
let last = 0
/** Counts the changes; an older one that is still waiting gives way. */
let turn = 0
/** The place in an entry that was left by Back or Forward, when its history.state can no longer be written. */
const left = new Map<number, { scroll: number; stop: number; focus: string }>()
let landingStage: number | undefined

const remember = (pressed?: Element | null) => {
  const dial = theDial()
  const place = { scroll: scrollY, stop: dial?.target ?? 0, focus: selectorOf(pressed) || (left.get(entry.number) ?? entry).focus || '' }
  left.set(entry.number, place)
  return place
}
const selectorOf = (element?: Element | null) => {
  const href = element?.getAttribute('href')
  if (!element || !href) return ''
  if (element.id) return `#${element.id}`
  return `${element.closest('.vw') ? '.vw ' : ''}a[href="${CSS.escape(href)}"]`
}

/** Two pages of one kind: a step between them does not change where Back leads. */
const kin = (a: View, b: View) => a.stage === b.stage && (a.stage === 'landing' || a.stage === 'app' || (a.stage === 'none' && b.stage === 'none' && a.app === b.app))

let pressed: Element | null = null

function push(to: string) {
  const link = pressed
  if (to === readPath()) {
    scrollTo(0, 0)
    return
  }
  const from = entry
  const place = remember(link)
  history.replaceState({ ...from, ...place }, '')
  const back = kin(viewFor(pathname(path)), viewFor(pathname(to))) ? from.back : { path, depth: from.depth }
  entry = { number: ++last, depth: from.depth + 1, back }
  history.pushState(entry, '', hrefOf(to))
  change('on', link)
}

/** Puts a section of the page that shows into its address. The page and the history stay as they are. */
export function noteSection(id: string) {
  path = createPath({ ...parsePath(path), hash: `#${id}` })
  history.replaceState(history.state, '', hrefOf(path))
}

/** Glides to a section of the page that shows. */
export function showSection(id: string) {
  noteSection(id)
  const section = document.getElementById(id)!
  section.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
  section.focus({ preventScroll: true })
}

const written = (to: To) => (typeof to === 'string' ? to : createPath(to))

export const navigator: Navigator = {
  createHref: (to) => hrefOf(written(to)),
  push: (to) => push(written(to)),
  replace(to) {
    if (written(to) === readPath()) return scrollTo(0, 0)
    history.replaceState(entry, '', hrefOf(written(to)))
    change('on')
  },
  go: (by) => history.go(by),
}

/** Where a Back link leads: to the page this one was opened from, else to `otherwise`. */
export function backFrom(otherwise: string) {
  const origin = typeof window === 'undefined' ? null : (readEntry()?.back ?? null)
  const to = origin?.path ?? otherwise
  return {
    to,
    label: `Back to ${routeFor(pathname(to))?.name ?? 'the page before'}`,
    go() {
      if (origin && origin.depth < entry.depth) history.go(origin.depth - entry.depth)
      else push(otherwise)
    },
  }
}

const popped = () => {
  if (readPath() === path && readEntry()?.number === entry.number) return
  remember()
  const from = entry
  const known = readEntry()
  if (known) entry = known
  else {
    // An address typed into the bar.
    const back = kin(viewFor(pathname(path)), viewFor(pathname(readPath()))) ? from.back : { path, depth: from.depth }
    entry = { number: ++last, depth: from.depth + 1, back }
    history.replaceState(entry, '')
  }
  change(!known ? 'on' : known.number < from.number ? 'back' : 'forward', null, from)
}

const rowOf = (app: number) => {
  const row = document.querySelector<HTMLElement>(`.vw [data-stop="${app}"]`)
  const box = row?.getBoundingClientRect()
  return row && box && box.bottom > 0 && box.top < innerHeight ? row : null
}
type Parts = Record<string, HTMLElement | null>
const rowParts = (row: HTMLElement | null): Parts => (row ? { field: row.querySelector('.cf'), name: row.querySelector('.n'), line: row.querySelector('.l') } : {})

let named: HTMLElement[] = []
/** view-transition names, only for the change that needs them: a named element is cut off from the page behind it. */
function nameParts(parts: Parts) {
  for (const element of named) element.style.viewTransitionName = ''
  named = []
  for (const [name, element] of Object.entries(parts)) {
    if (!element) continue
    element.style.viewTransitionName = name
    named.push(element)
  }
}

/** Whether a page about to show at `scroll` has its field in sight. */
const willShowField = (view: View, scroll: number) =>
  view.stage === 'landing' ? covers((landingStage ?? screenHeight()) - scroll, screenHeight()) : view.stage !== 'none' && scroll < innerHeight * 0.5

function sectionOf(to: string) {
  const id = parsePath(to).hash?.slice(1)
  return id ? document.getElementById(decodeURIComponent(id)) : null
}

function change(direction: 'on' | 'back' | 'forward', link?: Element | null, leftEntry?: Entry) {
  const dial = theDial()!
  const mine = ++turn
  const [from, to] = [path, readPath()]
  const [fromView, toView] = [viewFor(pathname(from)), viewFor(pathname(to))]
  if (fromView.stage === 'landing') landingStage = dial.head.box.getBoundingClientRect().top + scrollY
  path = to
  const memory = left.get(entry.number) ?? entry
  const returning = direction !== 'on'
  const scroll = returning ? (memory.scroll ?? 0) : 0
  const reduced = reducedMotion()

  const place = () => {
    const section = returning ? null : sectionOf(to)
    if (section) section.scrollIntoView()
    else scrollTo(0, scroll)
    dial.scrolled()
  }
  const focus = () => {
    if (mine !== turn) return
    const before = returning && memory.focus ? document.querySelector<HTMLElement>(memory.focus) : null
    const target = before?.offsetParent ? before : ((!returning && sectionOf(to)) || document.querySelector<HTMLElement>('main h1'))
    target?.focus({ preventScroll: true })
  }

  if (pathname(from) === pathname(to)) {
    // Another section of the same page: it glides there.
    showPage(toLocation(to))
    const section = returning ? null : sectionOf(to)
    if (section) section.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
    else scrollTo({ top: scroll, behavior: reduced ? 'auto' : 'smooth' })
    section?.focus({ preventScroll: true })
    return
  }

  const betweenApps = fromView.stage === 'app' && toView.stage === 'app'
  const stop = toView.stage === 'app' ? appIndex(toView.app) : -1
  // Between two apps whose head is in view the dial itself turns, and the page under it follows half-way.
  if (betweenApps && !reduced && dial.seen && scroll < dial.el.stage.offsetHeight * 0.5) {
    dial.view = toView
    dial.turnTo(stop, () => {
      if (mine !== turn) return
      dial.changePanel(() => showPage(toLocation(to)))
      if (dial.el.panel.hasChildNodes()) morphIn(dial.el.panel)
      fade(document.querySelector('.vw')!, 0, 1)
    })
    if (Math.abs(scrollY - scroll) > 1) scrollTo({ top: scroll, behavior: 'smooth' })
    return // the arrow that was pressed keeps the focus
  }

  let kind: Kind = 'fade'
  let before: Parts = {}
  const listed = toView.stage === 'landing' || pathname(to) === '/apps'
  const opened = direction === 'back' && leftEntry?.back?.depth === entry.depth ? leftEntry.back.kind : undefined
  if (toView.stage === 'app' && !betweenApps) {
    const row = link?.closest<HTMLElement>('.vw [data-stop]') ?? (fromView.stage !== 'landing' || !dial.seen ? rowOf(stop) : null)
    if (row) {
      kind = 'row'
      before = rowParts(row)
    } else if (fromView.stage === 'landing' && dial.seen) {
      kind = 'dial'
      before = dial.parts()
    }
  } else if (fromView.stage === 'app' && listed) {
    kind = opened ?? (toView.stage === 'landing' && willShowField(toView, scroll) ? 'dial' : 'row')
    if (kind === 'dial' && toView.stage !== 'landing') kind = 'fade'
    if (kind === 'dial' || kind === 'row') before = dial.parts()
  }
  // Any other change between two pages with a field in sight: the field carries over.
  if (kind !== 'row' && kind !== 'dial') {
    kind = 'fade'
    before = {}
    if (willShowField(toView, scroll) && dial.seen) {
      kind = 'field'
      before = { field: dial.head.field, leave: fromView.stage === 'band' ? document.querySelector<HTMLElement>('.vw') : dial.head.front }
    }
  }
  if (direction === 'on' && entry.back && !entry.back.kind) {
    entry = { ...entry, back: { ...entry.back, kind } }
    history.replaceState(entry, '')
  }

  // From further down one app's page to another's: the page dissolves to the top, and the dial turns there.
  const turnThere = betweenApps && !reduced && scroll < innerHeight * 0.5
  const apply = () => {
    if (mine !== turn) return
    showPage(toLocation(to))
    if (returning && toView.stage === 'landing' && memory.stop !== undefined) dial.place(memory.stop)
    dial.show(toView, turnThere)
    place()
    if (kind === 'dial' || (kind === 'row' && toView.stage === 'app')) nameParts(dial.parts())
    else if (kind === 'row') nameParts(rowParts(fromView.stage === 'app' ? rowOf(appIndex(fromView.app)) : null))
    else if (kind === 'field') nameParts({ field: dial.head.field, enter: toView.stage === 'band' ? document.querySelector<HTMLElement>('.vw') : dial.head.front })
    else nameParts({})
  }
  const applied = () => {
    focus()
    if (turnThere && mine === turn) dial.turnTo(stop)
  }

  if (!canTransition()) {
    apply()
    nameParts({})
    if (reduced) fade(document.querySelector('main')!, 0, 1)
    return applied()
  }
  if (reduced) before = {}
  if (reduced) kind = 'fade'
  nameParts(before)
  const kinds = reduced ? ['vt-reduced'] : kind === 'row' && fromView.stage === 'app' ? ['vt-row', 'vt-return'] : [`vt-${kind}`]
  const started = transition(kinds, apply)
  started.updateCallbackDone.then(applied, () => {})
  started.finished.catch(() => {}).then(() => mine === turn && nameParts({}))
}

/** Takes over the page's history. `show` renders a location at once. */
export function startTravel(show: (location: Location) => void) {
  showPage = show
  history.scrollRestoration = 'manual'
  path = readPath()
  entry = readEntry() ?? { number: 0, depth: 0, back: null }
  last = Math.max(last, entry.number)
  history.replaceState(entry, '')
  // Back from another site, or a reload: the place this entry remembers.
  const { scroll, stop } = entry
  if (stop !== undefined && viewFor(pathname(path)).stage === 'landing') theDial()?.place(stop)
  // An app's panel joins the page right after this. Were the page scrolled before, the browser would add the panel's height to the place.
  queueMicrotask(() => {
    if (scroll !== undefined) scrollTo(0, scroll)
    else sectionOf(path)?.scrollIntoView()
  })

  const gone = new AbortController()
  const { signal } = gone
  addEventListener('popstate', popped, { signal })
  // A reload finds the place in history.state: nothing written there while the page goes away is kept.
  const keep = () => history.replaceState({ ...entry, ...remember() }, '')
  addEventListener('scrollend', keep, { signal })
  const stopKeeping = onChosen(() => setTimeout(keep)) // after the frame, where reading the scroll place costs nothing
  // The link behind a navigation: Back gives it the focus again, and a row grows into its page.
  addEventListener('click', (event) => {
    pressed = (event.target as Element).closest('a')
    setTimeout(() => (pressed = null))
  }, { capture: true, signal })
  const stopPresses = startHeaderPresses()
  return () => {
    gone.abort()
    stopKeeping()
    stopPresses()
  }
}
