/*
  Loads every JSON file in this folder and checks it against a schema.
  A typo in a config file stops the build with a plain-English message naming
  the file and the field, instead of producing a broken page.

  Components import from here, never from the JSON files directly.
*/
import { z } from "astro/zod";
import siteJson from "./site.json";
import navigationJson from "./navigation.json";
import homeJson from "./home.json";
import disciplinesJson from "./disciplines.json";
import copyJson from "./copy.json";

const url = z.string().url();
const path = z.string().startsWith("/");

const siteSchema = z.object({
  name: z.string().min(1),
  url,
  profileUrl: url,
  description: z.string().max(160),
  locale: z.string(),
  email: z.string().email().or(z.literal("")),
  social: z.array(z.object({ label: z.string(), url })),
  brand: z.object({
    wordmark: path,
    wordmarkLight: path.or(z.literal("")),
    favicon: path,
    touchIcon: path,
    socialImage: path,
  }),
  defaultTheme: z.enum(["dark", "light"]),
  footerNote: z.string(),
});

const navigationSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      href: z.string().optional(),
      external: z.boolean().optional(),
      expand: z.literal("disciplines").optional(),
    }),
  ),
  footerExtras: z.array(z.object({ id: z.string(), label: z.string(), href: z.string() })),
});

const homeSchema = z.object({
  hero: z.object({
    kicker: z.string(),
    name: z.string(),
    tagline: z.string(),
    listLabel: z.string(),
  }),
  orbit: z.object({
    outerPeriodSeconds: z.number().positive(),
    innerRadius: z.number().min(0.1).max(0.9),
    outerRadius: z.number().min(0.5).max(1),
    arrivalMs: z.number().min(0),
    pauseMs: z.number().min(0),
  }),
  sections: z.array(
    z.discriminatedUnion("type", [
      z.object({
        type: z.enum(["featured-work", "latest-notes"]),
        title: z.string(),
        limit: z.number().int().positive(),
      }),
      // One entry shown large: the slug of a work entry that has a `feature` block.
      z.object({ type: z.literal("feature"), title: z.string(), entry: z.string() }),
      // A working demo, with the slug of the work entry it comes from.
      z.object({ type: z.literal("demo"), title: z.string(), lead: z.string(), entry: z.string() }),
    ]),
  ),
});

const disciplinesSchema = z.object({
  disciplines: z
    .array(
      z.object({
        id: z.string().regex(/^[a-z][a-z0-9-]*$/, "use lowercase letters, digits and hyphens"),
        name: z.string(),
        intro: z.string(),
        colourSlot: z.number().int().min(1).max(8),
        showWhenEmpty: z.boolean().default(false),
      }),
    )
    .min(1),
});

function load<T extends z.ZodType>(file: string, schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - field "${i.path.join(".") || "(root)"}": ${i.message}`);
    throw new Error(`Config error in src/config/${file}:\n${lines.join("\n")}`);
  }
  return result.data;
}

export const site = load("site.json", siteSchema, siteJson);
export const navigation = load("navigation.json", navigationSchema, navigationJson);
export const home = load("home.json", homeSchema, homeJson);
const { disciplines: disciplineList } = load("disciplines.json", disciplinesSchema, disciplinesJson);

/** Disciplines in file order, each with its two-digit number and colour variable. */
export const disciplines = disciplineList.map((d, i) => ({
  ...d,
  number: String(i + 1).padStart(2, "0"),
  colour: `var(--slot-${d.colourSlot})`,
  href: `/${d.id}/`,
}));

export type Discipline = (typeof disciplines)[number];
export const disciplineIds = disciplines.map((d) => d.id) as [string, ...string[]];

const ids = new Set<string>();
for (const d of disciplines) {
  if (ids.has(d.id))
    throw new Error(`Config error in src/config/disciplines.json: id "${d.id}" is used twice`);
  ids.add(d.id);
}

/** All interface wording (copy.json). Templates read text from here, never inline. */
export const copy = copyJson;

/** Fill {placeholders} in a copy string: fill("Placing {moons} moons", { moons: "07" }). */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** The subject names as an English list, in lower case: "linguistics, physics and misc". */
export const disciplineNames = (names = disciplines.map((d) => d.name)) => {
  const n = names.map((x) => x.toLowerCase());
  return n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`;
};

/** Two-digit index for any ordered list: 1 -> "01". */
export const pad = (n: number) => String(n).padStart(2, "0");

/** The menu number of a top-level page, e.g. navNumber("work") -> "01". */
export const navNumber = (id: string) => pad(navigation.items.findIndex((i) => i.id === id) + 1);
