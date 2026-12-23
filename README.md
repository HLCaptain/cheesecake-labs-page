# cheesecake-labs-page

The public site for CheeseCake Labs and its apps, [MindShift](https://cheesecakelabs.dev/mindshift) among them: a Vite, React and Tailwind single-page app.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install the locked dependencies (Node 22 or newer). |
| `npm run dev` | Dev server with hash routing. |
| `npm run build` | Type-check, then build `dist/` with hash routing (the GitHub Pages build). |
| `CF_PAGES=1 npm run build` | Build `dist/` with history routing (the Cloudflare build). |
| `npm run test:unit` | Run the unit tests (the weeks, the contact form's checks, and the arithmetic behind the receipt). |
| `npm run test:e2e:install` | Download the browser the tests use (once). |
| `npm run test:e2e` | Run the Playwright tests against `dist/`. Set `CF_PAGES=1` if the build had it. `TEST_DIST` and `TEST_PORT` point the run at another folder and port, so both builds can be tested side by side. |
| `node scripts/screenshots.cjs <label>` | Render every page and the menu to `review/media/<label>-*.png` (gitignored), to compare before and after a visual change. |

## Two hosts, two builds

| Host | Routing | Built by |
|---|---|---|
| `https://cheesecakelabs.dev` (Cloudflare) | History: `/mindshift/privacy` | Cloudflare's own build, configured outside this repository, with `CF_PAGES=1` |
| `https://hlcaptain.github.io/cheesecake-labs-page/` (GitHub Pages) | Hash: `/#/mindshift/privacy` | `.github/workflows/deploy.yml` on every push to `main` |

A merge to `main` publishes both.

## URL contract

These URLs must keep working. `tests/e2e/routing.spec.cjs` guards them in both builds.

- MindShift app builds open `https://hlcaptain.github.io/cheesecake-labs-page/#/mindshift/privacy` and `.../#/mindshift/terms`. That is why the hash build, the repository name, the relative `base` in `vite.config.ts` and `deploy.yml` stay.
- On Cloudflare: every path in `src/site.ts`, among them `/`, `/apps`, `/contact`, `/documents`, one page per app, `/mindshift/privacy`, `/mindshift/terms` and `/cheesecake`, and the old `/#/…` form of each, which `src/routing.ts` rewrites to the path.

## Where things are

| Path | Holds |
|---|---|
| `src/site.ts` | The routes table: path, title, description, favicon. It feeds the router's known routes, the per-route metadata, the sitemap and the prerendered pages. |
| `src/apps/` | The apps as data (`apps.ts`) and the weeks they came out in; `spliteasy/` holds its receipt, drawn through `src/stage/`. |
| `src/content/` | What each app does, the documents and the legal texts. |
| `src/contact.ts` | The contact form's checks, and sending. |
| `src/pages/`, `src/components/` | The pages, and the parts they share. `Landing.tsx` is `/`; `/cheesecake` is an old address that shows it too. |
| `src/dial/`, `src/motion/`, `src/travel/` | The stage above every page, movement, and changes of page. |
| `src/palette.ts`, `src/tokens.css`, `src/styles/` | The apps' colours, the other tokens, and the styles. |
| `src/theme.ts` | System, light or dark. The inline script in `index.html` applies the same rule before the first paint. |
| `public/icons/` | One picture per app and one for the studio, used on the pages and in the browser tab. |
| `scripts/prerender.ts` | Build step: writes `sitemap.xml` and, in the Cloudflare build, `<route>.html` with that route's title, description and canonical for crawlers that run no JavaScript. The landing is rendered whole. |
| `tests/e2e/` | Routing contract, accessibility (axe), and tests of the pages, the movement between them and the receipt. |

[docs/site-structure.md](docs/site-structure.md) says how the parts fit together and how to add a page.

## Environment variables

All are optional and read at build time; see `.env.example`.

| Variable | Effect |
|---|---|
| `VITE_FORMSPREE_MINDSHIFT_ID` | Formspree form ID for the form at `/contact`. Without it the form says that it cannot send, and keeps the text. |
| `VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST` | Turn on PostHog. Without a key the library is not downloaded. |
| `SKETCHES` | `all`, or names separated by commas: adds the rough ideas in `src/sketches/` at `/sketch`. Never set on a host. |
| `VITE_TOPS` | `1` adds the landing's second top (`src/pages/jobs-top/`), to compare: a switch at the end of the footer changes it, `?top=jobs` opens it. Never set on a host. |
| `CF_PAGES` | `1` selects history routing and prerendered pages. |
