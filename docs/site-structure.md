# How the site is put together

One shell for every page: `Header`, the stage, the page itself, `Footer` (`src/App.tsx`). Only the page between them changes. The stage is one element that never unmounts, so a change of page can carry its parts along.

## The parts

| Path | Holds |
|---|---|
| `src/apps/apps.ts` | The apps: id, name, words, lines, kind, hue, date, web address. The dates are sample data. |
| `src/apps/panels.tsx` | The small working piece of its main screen that each app shows on its field. |
| `src/apps/spliteasy/`, `src/stage/` | SplitEasy's receipt, torn by hand: the paper, the tear, the bill, and the canvas they are drawn on. |
| `src/content/abilities.ts` | What each app does, in three steps. |
| `src/apps/weeks.ts` | The weeks from those dates, counted in UTC. `useWeeks()` gives them for the visitor's own date. |
| `src/content/documents.ts` | The documents and their addresses, and the rule for a section's address (`sectionId`). |
| `src/content/legal/` | The legal texts, as numbered sections. Their wording changes only with the owner's approval. |
| `src/contact.ts` | The contact form's checks, and sending through Formspree. |
| `src/palette.ts` | The colour tokens of the apps: lightness and chroma per theme, one hue per app. `dotOf(stop)` and `tintOf(stop)` give CSS values for both themes. |
| `src/tokens.css` | Everything else that is a token: the studio's own tint, the text font, the gutter `--pad`, the header's height, the spring. |
| `src/site.ts` | The routes: title, description, icon, and the `view` the stage shows. |
| `src/dial/` | The stage's controller. `Dial.ts` holds the one number that says where the dial is and draws from it, `hand.ts` turns drags, wheel and keys into it, `layout.ts` fits and measures, `fields.ts` paints the two fields of colour. |
| `src/motion/` | `Spring` and `paintSoon` (one frame loop for the site), presses, fades, reduced motion, and the line in a document's contents list (`reading.ts`). |
| `src/travel/` | Changes of page. |
| `src/styles/` | One file per area. Class names are shared; colours come from tokens only. |

A *stop* is a place on the dial: an app's index in `apps`, or `apps.length` for the week in development. That week is a normal state; a week without an app shows only its number.

## Adding a page

1. Add the route to `routes` in `src/site.ts`. Its `view` picks the stage: `{ stage: 'band' }` for a page with its own `PageHead`, `{ stage: 'app', app }` for an app's page, `{ stage: 'none', app }` for a document in that app's tint.
2. Add a `<Route>` in `src/App.tsx`. The page renders inside `<main>`, under the stage, so it has no `<main>`, header or footer of its own.
3. Give it one `h1` with `tabIndex={-1}`: it takes the focus on arrival. `PageHead` and the stage's app head have one.

Adding an app is one entry in `apps.ts`, its steps in `abilities.ts`, its panel in `panels.tsx`, and one picture, `public/icons/<id>.svg` (a square tile without rounded corners; the page rounds it, and the browser tab uses the same file).

Adding a document takes its text in `src/content/legal/`, an entry in `documents.ts`, a route in `src/site.ts` and a `<Route>` with `<Legal path sections>`. The contents list, the links on the titles and the list at `/documents` follow from these.

An app's page (`src/pages/AppPage.tsx`) holds what stands under the head. `<StagePanel label>` puts something on the app's field: beside the line from 1024 px, under it on a phone. With `hangs` it hangs from the last letters of the name instead; on a phone the app's sentence then stands beside its icon, and the links follow under what hangs. The first `.sec` of the page keeps clear of either. One of the two is filled at a time.

## Travel

Use a plain `<Link>`. `src/travel/` is the router's navigator in both builds: it renders the next page inside a view transition and picks how it looks.

| Change | What moves |
|---|---|
| A row of apps to that app, and back | The row's icon grows into the field, its name and line into the head (`vt-row`) |
| The dial to the app it shows, and back | Field, name, line, links and arrows (`vt-dial`) |
| One app to another | The dial itself turns, and the page changes half-way; the line and links glide where the next panel leaves them |
| Any other two pages with a field in sight | The field changes shape, the words cross-fade (`vt-field`) |
| Everything else, and a change of theme | A dissolve (`vt-fade`) |
| Reduced motion | A dissolve of 150 ms (`vt-reduced`) |

- Transition names (`field`, `name`, `line`, `stores`, `meta`, `fg`, `ui`) are set only for the change that needs them and removed after it.
- A row takes part when its link is a `.row` with `data-stop`, as `AppRow` renders it.
- Every history entry remembers its scroll position, the dial's stop and the link that was pressed, and keeps them through a reload. Back, `BackLink` and a reload return there. A new page starts at its top.
- `BackLink otherwise="/apps"` leads to the page this one was opened from; `otherwise` is for a direct visit.
- A link to `/page#id` moves to that element and focuses it, in both builds. Give it `tabIndex={-1}`.
- `showSection(id)` glides to a section of the page that shows, and `noteSection(id)` only names it in the address. Both keep the route in the hash build and add no history entry. A document's titles copy the cheesecakelabs.dev address in both builds.

## Shared components and classes

| Component | Use |
|---|---|
| `PageHead` | Title and one sentence over the band of colour |
| `AppRow`, `DocumentRow` | Rows inside a list `.lst.ix` (landing), `.lst.al` (all apps), `.lst.al.docs` or `.lst.al.docs.own` (on an app's page) |
| `AppIcon`, `Mark`, `Lamp` | An icon; the same at text size, where its shapes fill the tile; and the one in lists |
| `Address` | A page's address, which breaks after a slash |
| `BackLink`, `Icon`, `SocialLinks`, `ThemeControl`, `StagePanel` | As named |

| Class | Use |
|---|---|
| `.press` with a `.vis` inside | Anything that dips under a press; no script needed |
| `.press.btn`, `.press.ib`, `.press.chip` | Outlined button, round icon button, chip |
| `.choice` | A radio button under its `.vis` |
| `.tx` | Text link |
| `.page`, `.sec`, `.cap`, `.sub`, `.links` | A page with a `PageHead`, a section, its small heading, a sentence under a title, a row of links |
| `.doc`, `.doc-body` | A document |
| `.form`, `.field` | The contact form and one labelled field |
| `.vh` | For screen readers only |

The colours to write with are `--ink`, `--acc`, `--paper`, `--mute`, `--hair` and `--wash`. They follow the app and the theme.

## The receipt on `/spliteasy`

- `ReceiptStage.tsx` waits until the change of page has ended, then loads the drawing code. It takes the canvas away when the page goes.
- The canvas is transparent: the page's own field shows around the paper. It draws only while something moves, and stops when the paper has been still for a while.
- Untouched it prints out of the name, tears a little by itself once, and waits. Only the grip takes a vertical drag; everywhere else the page scrolls.
- The words on the paper step aside for the grip. On a narrow strip a line is set smaller, then its name is cut short; the price always shows.
- Screen readers get the bill as a list, and who pays what from the grip.
- Reduced motion shows the finished shares. Without WebGL 2 the same receipt stands there as text.
