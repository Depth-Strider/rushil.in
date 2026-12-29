# Adding content

Every entry is one Markdown file. The file name becomes the URL:
`sites/main/src/content/notes/kepler.md` is published at `/notes/kepler/`.

## Fields every entry has

```yaml
---
title: Kepler's third law, step by step # required
summary: One or two sentences, max 160 characters. # required
disciplines: [mathematics] # required, ids from src/config/disciplines.json
date: 2026-11-02 # required
updated: 2026-12-01 # optional
tags: [physics, orbits] # optional
series: piano # optional, groups entries inside a discipline
featured: true # optional, shows on the home page
draft: true # optional, hidden from production builds
math: true # optional, renders $inline$ and $$display$$ LaTeX with KaTeX
links: # optional, buttons under the title
  - label: Source code
    href: https://github.com/...
paper: # optional, a PDF to read on the page (see below)
  pdf: /files/my-paper.pdf
  pages: 12
---
```

## Images

Run `python3 tools/add-media.py <entry-slug> <photo>` and paste the line it prints into the body,
then write the alt text. It resizes, trims phone black bars, removes location data and saves WebP
in `sites/main/public/files/<entry-slug>/`. Never publish photos of other people's children or private
details: the repository is public.

## A bar chart

Write it as HTML in the entry, so every number is real text. `--max` is the end of the scale and `--v`
the value of each bar; `class="is-start"` greys a bar out. Example: `growing-beyond-earth.md`.

```html
<figure class="bars" style="--max: 14">
  <ol role="list">
    <li style="--v: 10.4"><span>Plant 1</span><b>10.4 cm</b></li>
  </ol>
  <figcaption>What the bars show.</figcaption>
</figure>
```

## An interactive chart

Put `<div data-figure="spaceflight-timeline"></div>` on its own line. The charts, and the list of names, are in
`src/components/figures/` (`WithFigures.astro`); `Plot.astro` draws a line or a scatter from any data.

## A PDF to read on the page

Run `python3 tools/add-media.py <entry-slug> <paper.pdf>`. It copies the PDF to
`sites/main/public/files/<entry-slug>.pdf`, renders every page next to it, and prints a `paper:`
block for the entry's frontmatter. The reader shows one page at a time, tinted to the
theme, with zoom, full screen and a download button. Needs `pdftoppm` (poppler) and Python with Pillow.

## Extra fields per collection

- **work**: `role`, `year`, `stack: [..]`, and three optional blocks:
  - `cover`, the card picture: a photo, `{ src: /files/<slug>/photo.webp, alt: "...", focus: "50% 30%" }`, or a
    drawing from `src/components/covers/`, `{ art: scatter | eigen | ranking | primes }`. Without one, an
    orbit is drawn from the slug.
  - `demo`, a working demo above the text: `eigenvalues`, `nth-prime`, `digit-rotation`, `statistics`, `noise` or
    `books`. They live in `src/components/demos/`; `Demo.astro` there says how to add one
  - `feature`, what the home page says when `home.json` shows the entry large: `question`, up to three
    `figures`, a `photo` and a `detail` photo. See `growing-beyond-earth.md`
- **notes**: `word`, a word history shown as a line of its forms, oldest first: `headword` and `stages`, each with `language`,
  `form`, `gloss`, and optionally `date`, `script` (the form in its own alphabet) and `lang`. Example: `notes/average.md`
- **demos** (phase 3): `entry` (path to .py), `packages`, `expectedOutput`
- **recordings** (phase 3): `audio: [{ src, type }]`, `composer`, `duration`, `instrument`, `recordedOn`

If a required field is missing, `npm run build` stops and names the file and the field.

## A new kind of content

1. Add a collection with its schema in `sites/main/src/content.config.ts`.
2. Add `src/pages/<collection>/index.astro` and `[slug].astro`, using `EntryLayout`.
3. Add the collection name to `routedCollections` in `src/lib/entries.ts`.

Existing pages do not change.
