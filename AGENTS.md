# AGENTS.md: how to work on this repository

Read this first if you are an AI model (or a person) editing the site. Keep changes small and
in the file that owns them. Everything site-wide lives in a config file or a design token, so
most changes are a one-line edit.

## Layout

```
design/                 Shared by both sites
  tokens.css            Every colour, type size, space, duration. The ONLY place raw values may appear.
  base.css              Reset, typography, layout primitives (.wrap, .grid, .prose, .label, .index)
  components/           Header, MenuOverlay, Footer, Email, ThemeToggle, ThemeScript, Wordmark, SkipLink
sites/main/             rushil.in (Astro, static output)
  src/config/           site.json, navigation.json, home.json, disciplines.json, about.json
  src/config/index.ts   Loads and validates the JSON files (bad value = build error naming file + field)
  src/content/          One folder per collection: work, notes, demos, recordings
  src/content.config.ts Collection schemas (required fields)
  src/components/       OrbitalIndex, EntryList, SectionHead, DisciplineMarker, Breadcrumbs
  src/layouts/          BaseLayout > PageLayout / EntryLayout
  src/lib/              entries.ts (what is published, hub visibility), nav.ts (menu + footer)
  src/scripts/          orbital.ts (home diagram behaviour)
  public/               .htaccess, robots.txt, brand/ (wordmark + favicon), files/ (photos, PDFs)
sites/profile/          profile.rushil.in (web CV). Content in src/config/cv.json
tests/e2e/              Playwright + axe tests
tools/add-media.py      Photos and PDFs for an entry, in one command
tests/fixtures/         Sample entries; included in `npm run dev`, never in production builds
docs/                   DEPLOY.md, TESTING.md, ADDING-CONTENT.md
```

## Commands

| Command               | What it does                                            |
| --------------------- | ------------------------------------------------------- |
| `npm install`         | Install everything (run once)                           |
| `npm run dev`         | Main site at http://localhost:4321 with fixture entries |
| `npm run dev:profile` | CV site at http://localhost:4322                        |
| `npm run build`       | Production build of both sites into `sites/*/dist/`     |
| `npm run lint`        | Stylelint (token audit, test V1) and Prettier           |
| `npm run test:e2e`    | Fixture build, then Playwright and axe tests            |

## Recipes

**Add an entry.** Create `sites/main/src/content/<collection>/<slug>.md` with the frontmatter in
`docs/ADDING-CONTENT.md`. Nothing else changes; it appears in its index, hubs and home page.
Copy a real entry as a starting point: `src/content/work/growing-beyond-earth.md` (text and a
photo), `global-temperatures-and-spaceflight.md` (maths and a PDF reader),
`python-data-analyst-certificate.md` (a certificate). `draft: true` keeps it off the live site.

**Change the About page.** Edit `about.json`: `lead` (also the statement on the home page), `body`
paragraphs, `timeline` rows and `interests`.

**Add a photo or a PDF to an entry.** One command does the resizing, privacy clean-up and page
rendering, and prints what to paste into the entry:
`python3 tools/add-media.py <entry-slug> <photo.jpg|paper.pdf> ...`. A PDF gets the on-page reader
via the printed `paper:` block. Formulas: set `math: true` and write `$...$` or `$$...$$`.
Buttons under the title: `links: [{ label, href }]`.

**Add or change a CV line.** Edit `sites/profile/src/config/cv.json` (`sections[].items[]`: `title`,
`subtitle`, `dates`, `points`). Keep private details out: the repository is public.

**Add a discipline.** Add one object to `sites/main/src/config/disciplines.json`
(`id`, `name`, `intro`, `colourSlot` 1 to 8, `showWhenEmpty`). Tag entries with the id. The hub,
menu item, home row and orbit appear automatically. Colour slots are pre-checked for contrast.

**Replace the brand.** Put your files at `sites/main/public/brand/wordmark.svg` and `favicon.svg`
(and the same in `sites/profile/public/brand/`), or point the `brand` paths in `site.json` at them.
An SVG using `fill="currentColor"` follows the theme. A PNG works too; set `wordmarkLight` for a
second file on the light theme.

**Change a colour, size or speed.** Edit `design/tokens.css`. Never write a hex value, px font size
or duration in a component; Stylelint will fail.

**Change the orbital system** (planet looks, view angle, speed, stars). Edit
`sites/main/src/config/orbital.json`; see `docs/ORBITAL.md`.

**Change any wording.** Interface text lives in three files, never in templates:
`sites/main/src/config/copy.json` (everything on rushil.in: intro, home labels, page titles and
leads, entry labels, the orbit readout), `design/copy.json` (shared buttons and labels: menu,
footer, theme switch, skip link) and the `labels` block of `sites/profile/src/config/cv.json`.
`{placeholders}` such as `{disciplines}` or `{count}` are filled in by the site.

**Replace the whole design.** Content and settings never live in components, so a new facade
only has to read the same sources: entries through `src/lib/entries.ts`, settings and wording
through `src/config/index.ts` (`site`, `navigation`, `home`, `disciplines`, `copy`), the orbit
through `src/lib/orbit.ts`. Swap the components, layouts and `design/` CSS; leave `src/config/`,
`src/content/` and `src/lib/` as they are.

**Show an email address.** Always use `<Email address={...} />` from `design/components/Email.astro`,
never a plain `mailto:` link: it keeps the address out of the page's HTML so bots cannot collect it.

**Reorder or rename the menu.** Edit `navigation.json`. Numbers are generated from order.

**Change home page sections.** Edit `home.json` (`sections` order, titles, limits) and `hero` copy. Section
types: `feature` (one work entry shown large), `featured-work`, `demo` and `latest-notes`.
Wrap one word in `*asterisks*` in the tagline to set it in italic.

**Add a new content type.** See `docs/ADDING-CONTENT.md`: schema in `content.config.ts`, a page
in `src/pages/`, add it to `routedCollections` in `src/lib/entries.ts`.

## Rules

- No raw colours, sizes or durations outside `design/tokens.css`.
- No visible text in templates: every word comes from a config or copy file, or from content.
- No new runtime dependencies without a reason; everything must be free (zero budget).
- Every interactive element needs hover, focus-visible and active states; touch targets at least 44 px.
- Respect `prefers-reduced-motion`. Nothing autoplays or loops forever except the slow orbits.
- Avoid the generic look: no gradients, glows, glassmorphism, card grids with shadows, emoji as decoration.
- Run `npm run lint` and `npm run test:e2e` before opening a pull request.

## Motion

- Shared motion lives in `design/scripts/motion.ts` and `design/motion.css` (smooth scroll, text reveals, cursor, grain, auto-hiding header). Add `data-split` to a heading to reveal it word by word, and `data-reveal` to any block to fade it up.
- Every looping animation (orbits, marquee, grain, rings) must stop when `html.motion-off` is set (the footer's "Pause motion" button) and under `prefers-reduced-motion`. Add new looping classes to the `motion-off` rule in `design/motion.css`.
- The intro (`sites/main/src/components/Intro.astro`) plays once per browser session and never under reduced motion. Its name is the header's own wordmark drawn large (the `brand` files in `site.json`), which flies onto `[data-intro-target]` in the header; keep it the same artwork at both ends.
- Home sections live in `sites/main/src/components/home/`: `Manifesto` (add `data-highlight` to light words as they scroll past), `WorkReel` (pinned sideways reel on wide screens, swipe row elsewhere), `Feature` (one project shown large), `TryIt` (a demo), `NotesIndex` (floating previews), `Cover` (the fallback card art, drawn from a slug) and `ScrollHud`. Give a section `data-hud="Name"` to show its name in the scroll readout. Orbit maths lives in `sites/main/src/lib/orbit.ts`.
