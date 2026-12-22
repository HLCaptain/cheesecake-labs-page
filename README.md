# cheesecake-labs-page

The public site for CheeseCake Labs and its apps, [MindShift](https://cheesecakelabs.dev/mindshift) among them: a Vite, React and Tailwind single-page app.

## Commands

| Command | What it does |
|---|---|
| `npm ci` | Install the locked dependencies (Node 22 or newer). |
| `npm run dev` | Dev server with hash routing. |
| `npm run build` | Type-check, then build `dist/` with hash routing (the GitHub Pages build). |
| `CF_PAGES=1 npm run build` | Build `dist/` with history routing (the Cloudflare build). |
| `npm run test:unit` | Run the unit tests (the arithmetic behind the receipt). |
| `npm run test:e2e:install` | Download the browser the tests use (once). |
| `npm run test:e2e` | Run the Playwright tests against `dist/`. Set `CF_PAGES=1` if the build had it. `TEST_DIST` and `TEST_PORT` point the run at another folder and port, so both builds can be tested side by side. |
| `node scripts/screenshots.cjs <label>` | Render every page and state to `review/media/<label>-*.png` (gitignored), to compare before and after a visual change. |

## Two hosts, two builds

| Host | Routing | Built by |
|---|---|---|
| `https://cheesecakelabs.dev` (Cloudflare) | History: `/mindshift/privacy` | Cloudflare's own build, configured outside this repository, with `CF_PAGES=1` |
| `https://hlcaptain.github.io/cheesecake-labs-page/` (GitHub Pages) | Hash: `/#/mindshift/privacy` | `.github/workflows/deploy.yml` on every push to `main` |

A merge to `main` publishes both.

## URL contract

These URLs must keep working. `tests/e2e/routing.spec.cjs` guards them in both builds.

- Released MindShift app builds open `https://hlcaptain.github.io/cheesecake-labs-page/#/mindshift/privacy` and `.../#/mindshift/terms`. That is why the hash build, the repository name, the relative `base` in `vite.config.ts` and `deploy.yml` stay.
- On Cloudflare: `/`, `/mindshift`, `/mindshift/privacy`, `/mindshift/terms`, `/cheesecake`, and the old `/#/…` form of each, which `src/routing.ts` rewrites to the path.

## Where things are

| Path | Holds |
|---|---|
| `src/site.ts` | The routes table: path, title, description, favicon. It feeds the router's known routes, the per-route metadata, the sitemap and the prerendered pages. |
| `src/content/` | All copy as data: MindShift's page, and the legal texts. |
| `src/components/` | One set of components; the brand is passed in as data. |
| `src/pages/` | The studio's pages. `Landing.tsx` is `/`; `/cheesecake` is an old address that shows it too. |
| `src/apps/` | The apps as data (`apps.ts`), their marks (`AppMark.tsx`; dropping `icons/<id>.svg` in replaces a mark everywhere), and one folder per app with its act: the object a visitor handles on the landing. |
| `src/stage/` | The canvas behind the landing: the moving field of colour and the shadow under an act. It is loaded only by pages that have an act. |
| `src/tokens.css` | The studio's colours, light and dark. No other file holds colour values for the studio's pages. |
| `src/theme.ts` | System, light or dark. The inline script in `index.html` applies the same rule before the first paint. |
| `src/index.css` | Tokens and styles of the older MindShift pages, and the theme menu. |
| `scripts/prerender.ts` | Build step: writes `sitemap.xml` and, in the Cloudflare build, `<route>.html` with that route's title, description and canonical for crawlers that run no JavaScript. The landing is rendered whole. |
| `tests/e2e/` | Routing contract, accessibility (axe) and content tests. |

Add a page by adding its route to `src/site.ts` and to the `<Routes>` in `src/App.tsx`.

## Environment variables

All are optional and read at build time; see `.env.example`.

| Variable | Effect |
|---|---|
| `VITE_FORMSPREE_MINDSHIFT_ID` | Formspree form ID. Without it, the MindShift contact form cannot send. |
| `VITE_PUBLIC_POSTHOG_KEY`, `VITE_PUBLIC_POSTHOG_HOST` | Turn on PostHog. Without a key the library is not downloaded. |
| `SKETCHES` | `all`, or names separated by commas: adds the rough ideas in `src/sketches/` at `/sketch`. Never set on a host. |
| `CF_PAGES` | `1` selects history routing and prerendered pages. |
