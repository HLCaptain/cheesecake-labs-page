# cheesecake-labs-page

The public site for CheeseCake Labs and its apps: a Vite, React and Tailwind single-page app, published on two hosts.

## Two hosts, two builds

| Host | Routing | Build |
|---|---|---|
| `https://cheesecakelabs.dev` (Cloudflare) | History: `/mindshift/privacy` | `CF_PAGES=1 npm run build`, run by Cloudflare's own Git integration, which is configured outside this repository |
| `https://hlcaptain.github.io/cheesecake-labs-page/` (GitHub Pages) | Hash: `/#/mindshift/privacy` | `npm run build`, run by `.github/workflows/deploy.yml` |

## Constraints

- A merge to `main` publishes both hosts, so merge only on the owner's yes.
- Released MindShift app builds open `https://hlcaptain.github.io/cheesecake-labs-page/#/mindshift/privacy` and `.../#/mindshift/terms`. They cannot be changed after release, so the hash build, the repository name, the relative `base` in `vite.config.ts` and `deploy.yml` have to stay.
- On Cloudflare, `/`, `/mindshift`, `/mindshift/privacy`, `/mindshift/terms`, `/cheesecake` and the old `/#/…` form of each keep working; `src/routing.ts` maps the old form. `/cheesecake` shows the studio's landing.
- Changes to legal text (privacy, terms) are published only after the owner approves the wording.

## Checks

`tests/e2e/routing.spec.cjs` guards the URLs above. CI (`.github/workflows/routing-contract.yml`) runs it in both modes. The tests read `dist/`, so build first and set the same `CF_PAGES` for the build and the test run. Locally, set `CI=1` so Playwright does not reuse another session's preview server on port 4173.
