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

## A PDF to read on the page

Run `python3 tools/add-media.py <entry-slug> <paper.pdf>`. It copies the PDF to
`sites/main/public/files/<entry-slug>.pdf`, renders every page next to it, and prints a `paper:`
block for the entry's frontmatter. The reader shows the pages in a sideways row, tinted to the
theme, with a download button. Needs `pdftoppm` (poppler) and Python with Pillow.

## Extra fields per collection

- **work**: `role`, `year`, `stack: [..]`, `cover: { src, alt }`
- **notes**: `toc`
- **etymology** (page arrives in phase 2): `headword`, `language`, `pos`, `ipa`, `stages`, `cognates`, `sources`
- **demos** (phase 3): `entry` (path to .py), `packages`, `expectedOutput`
- **recordings** (phase 3): `audio: [{ src, type }]`, `composer`, `duration`, `instrument`, `recordedOn`

If a required field is missing, `npm run build` stops and names the file and the field.

## A new kind of content

1. Add a collection with its schema in `sites/main/src/content.config.ts`.
2. Add `src/pages/<collection>/index.astro` and `[slug].astro`, using `EntryLayout`.
3. Add the collection name to `routedCollections` in `src/lib/entries.ts`.

Existing pages do not change.
