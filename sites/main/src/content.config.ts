/*
  Content collections. Adding an entry = adding one Markdown file to
  src/content/<collection>/. If a required field is missing or wrong, the build
  stops and names the file and the field.

  Fixture entries in tests/fixtures/<collection>/ are included in `astro dev`
  (or when FIXTURES=1) so modules can be built before real content exists.
  Production builds leave them out.
*/
import { defineCollection, reference } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { disciplineIds } from "./config";

const includeFixtures = process.env.FIXTURES === "1" || process.argv.includes("dev");

function source(collection: string) {
  const patterns = [`sites/main/src/content/${collection}/**/*.{md,mdx}`];
  if (includeFixtures) patterns.push(`tests/fixtures/${collection}/**/*.{md,mdx}`);
  return glob({
    pattern: patterns,
    base: "../..",
    // The URL slug is the file name, wherever the file lives.
    generateId: ({ entry, data }) =>
      (data.slug as string | undefined) ??
      entry
        .split("/")
        .pop()!
        .replace(/\.mdx?$/, ""),
  });
}

/** Fields every entry shares, whatever its type. */
const core = z.object({
  title: z.string().min(1),
  summary: z.string().max(160),
  disciplines: z.array(z.enum(disciplineIds)).min(1),
  series: z.string().optional(),
  date: z.coerce.date(),
  updated: z.coerce.date().optional(),
  tags: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
  draft: z.boolean().default(false),
  slug: z.string().optional(),
  // Extra links shown under the entry's title: a PDF, a live page, source code, a certificate check.
  // `href` is a full URL or a path on this site, e.g. /files/paper.pdf (put the file in public/files/).
  links: z.array(z.object({ label: z.string().min(1), href: z.string().min(1) })).default([]),
  // Turn on maths: $inline$ and $$display$$ LaTeX in the body are rendered with KaTeX at build time.
  math: z.boolean().default(false),
  // A PDF to read on the page. Page images live next to it: /files/paper.pdf ->
  // /files/paper/page-01.webp, page-02.webp ... (see docs/ADDING-CONTENT.md).
  paper: z.object({ pdf: z.string().min(1), pages: z.number().int().min(1) }).optional(),
});

const related = z
  .array(
    z.union([
      reference("work"),
      reference("notes"),
      reference("etymology"),
      reference("demos"),
      reference("recordings"),
    ]),
  )
  .default([]);

/** A photo in public/files/. `focus` is the part to keep when it is cropped, as "x% y%". */
const photo = z.object({
  src: z.string().startsWith("/files/"),
  alt: z.string().min(1),
  focus: z.string().default("50% 50%"),
  caption: z.string().optional(),
});

const work = defineCollection({
  loader: source("work"),
  schema: core.extend({
    related,
    role: z.string(),
    year: z.number().int(),
    stack: z.array(z.string()).default([]),
    // The card picture: a photo from public/files/, or a drawing from components/covers/.
    cover: z.union([photo, z.object({ art: z.enum(["scatter", "eigen", "ranking", "primes"]) })]).optional(),
    // A working demo above the text.
    demo: z.enum(["eigenvalues", "nth-prime", "digit-rotation", "statistics", "noise", "books"]).optional(),
    // What the home page says when this entry is its large feature (home.json).
    feature: z
      .object({
        question: z.string().min(1),
        figures: z.array(z.object({ value: z.string(), label: z.string() })).max(3),
        photo,
        detail: photo.optional(),
      })
      .optional(),
  }),
});

const notes = defineCollection({
  loader: source("notes"),
  schema: core.extend({
    related,
    toc: z.boolean().default(false),
  }),
});

const etymology = defineCollection({
  loader: source("etymology"),
  schema: core.extend({
    related,
    headword: z.string(),
    language: z.string(),
    pos: z.string(),
    ipa: z.string().optional(),
    stages: z
      .array(
        z.object({
          language: z.string(),
          lang: z.string().optional(), // BCP 47 code for screen readers, e.g. "la"
          form: z.string(),
          gloss: z.string().optional(),
          date: z.string().optional(),
        }),
      )
      .min(1),
    cognates: z
      .array(z.object({ language: z.string(), lang: z.string().optional(), form: z.string() }))
      .default([]),
    sources: z.array(z.string()).default([]),
  }),
});

const demos = defineCollection({
  loader: source("demos"),
  schema: core.extend({
    related,
    entry: z.string(),
    packages: z.array(z.string()).default([]),
    expectedOutput: z.string().optional(),
  }),
});

const recordings = defineCollection({
  loader: source("recordings"),
  schema: core.extend({
    related,
    audio: z.array(z.object({ src: z.string(), type: z.string() })).min(1),
    duration: z.string().optional(),
    instrument: z.string().default("Piano"),
    composer: z.string(),
    performer: z.string().optional(),
    recordedOn: z.coerce.date().optional(),
  }),
});

export const collections = { work, notes, etymology, demos, recordings };
