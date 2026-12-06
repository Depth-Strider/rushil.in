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

Put the file in `sites/main/public/files/<entry-slug>/` and write
`![What the picture shows](/files/<entry-slug>/photo.webp)` in the body. Use WebP, about 1000 to
1400 px wide, and strip location data. Never publish photos of other people's children or private
details: the repository is public.

## A PDF to read on the page

1. Put the PDF at `sites/main/public/files/<name>.pdf`.
2. Render its pages next to it (needs `pdftoppm` from poppler, and Python with Pillow):

   ```sh
   mkdir -p /tmp/pages sites/main/public/files/<name>
   pdftoppm -r 144 -png sites/main/public/files/<name>.pdf /tmp/pages/p
   python3 -c "
   import glob; from PIL import Image
   for i, f in enumerate(sorted(glob.glob('/tmp/pages/p-*.png')), 1):
       Image.open(f).convert('RGB').save(f'sites/main/public/files/<name>/page-{i:02d}.webp', quality=78, method=6)"
   ```

3. Add `paper: { pdf: /files/<name>.pdf, pages: <count> }` to the entry. The reader shows the pages
   in a sideways row, tinted to the theme, with a download button.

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
