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
---
```

## Extra fields per collection

- **work**: `role`, `year`, `stack: [..]`, `links: { live, source }`, `cover: { src, alt }`
- **notes**: `toc`, `math`
- **etymology** (page arrives in phase 2): `headword`, `language`, `pos`, `ipa`, `stages`, `cognates`, `sources`
- **demos** (phase 3): `entry` (path to .py), `packages`, `expectedOutput`
- **recordings** (phase 3): `audio: [{ src, type }]`, `composer`, `duration`, `instrument`, `recordedOn`

If a required field is missing, `npm run build` stops and names the file and the field.

## A new kind of content

1. Add a collection with its schema in `sites/main/src/content.config.ts`.
2. Add `src/pages/<collection>/index.astro` and `[slug].astro`, using `EntryLayout`.
3. Add the collection name to `routedCollections` in `src/lib/entries.ts`.

Existing pages do not change.
