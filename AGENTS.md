# cheesecake-labs-page

The public site for CheeseCake Labs and its apps: a Vite, React and Tailwind single-page app, published on two hosts.

## Two hosts, two builds

| Host | Routing | Build |
|---|---|---|
| `https://cheesecakelabs.dev` (Cloudflare) | History: `/mindshift/privacy` | `CF_PAGES=1 npm run build`, run by Cloudflare's own Git integration, which is configured outside this repository |
| `https://hlcaptain.github.io/cheesecake-labs-page/` (GitHub Pages) | Hash: `/#/mindshift/privacy` | `npm run build`, run by `.github/workflows/deploy.yml` |

## Constraints

- A merge to `main` publishes both hosts, so merge only on the owner's yes.
- MindShift app builds open `https://hlcaptain.github.io/cheesecake-labs-page/#/mindshift/privacy` and `.../#/mindshift/terms`. An installed build keeps its links, so the hash build, the repository name, the relative `base` in `vite.config.ts` and `deploy.yml` have to stay.
- On Cloudflare, every address below and the old `/#/…` form of each keep working; `src/routing.ts` maps the old form.
- `/mindshift/delete-account` is reserved for a page that is on its way. Give the address to nothing else.
- The phone apps are not released. No store link or badge, and no word that says an app can be installed. The dates in `src/apps/apps.ts` are sample data.
- Changes to legal text (privacy, terms) are published only after the owner approves the wording. That includes the "Last updated" date in `src/pages/Legal.tsx`.

## Addresses

`src/site.ts` is the one table of them.

| Address | Page |
|---|---|
| `/` | The landing: the statement, the ruler of weeks, the apps |
| `/cheesecake` | An old address of the studio; shows the landing |
| `/apps` | All apps, by month |
| `/mindshift`, `/spliteasy`, `/lexidash`, `/buszozas` | One page per app |
| `/mindshift/privacy`, `/mindshift/terms` | MindShift's documents; every section has a `#` address |
| `/documents` | The list of documents |
| `/contact` | The contact form |

## Structure

One stage above every page (`src/components/Stage.tsx`, moved by `src/dial/`) never unmounts; `src/travel/` changes the page under it. Read [docs/site-structure.md](docs/site-structure.md) before adding a page, an app or a document.

## Checks

`npm run lint` checks the types and `npm run test:unit` runs the unit tests.

`tests/e2e/routing.spec.cjs` guards the URLs above. CI (`.github/workflows/routing-contract.yml`) runs it in both modes. The tests read `dist/`, so build first and set the same `CF_PAGES` for the build and the test run. Locally, set `CI=1` so Playwright does not reuse another session's preview server on port 4173.
