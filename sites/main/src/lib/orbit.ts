/*
  Orbital geometry and scene building, shared by the home orrery and the hub systems.

  This file runs at build time only. It turns the config (home.json > orbit,
  orbital.json, disciplines.json) and the entries into a small JSON "scene" that the
  canvas renderer (src/scripts/orrery.ts) draws in the browser.

  Units are world units on a 600-unit plate; the renderer fits them to the screen.
  Bodies move anticlockwise seen from above the pole. Periods follow Kepler's third
  law: T ∝ r^1.5.
*/
import { z } from "astro/zod";
import { home, copy } from "../config";
import type { Discipline } from "../config";
import orbitalJson from "../config/orbital.json";
import type { SceneSpec, BodySpec } from "../scripts/orrery";

const bodyLook = z.object({ size: z.number().min(0.5).max(2).default(1), ring: z.boolean().default(false) });
const orbitalSchema = z.object({
  view: z.object({
    pitchDegrees: z.number().min(15).max(88),
    yawDegrees: z.number().min(-180).max(180),
    pointerParallaxDegrees: z.number().min(0).max(10),
    focusZoom: z.number().min(1).max(2),
    dragToRotate: z.boolean(),
  }),
  stars: z.number().int().min(0).max(3000),
  trailDegrees: z.number().min(0).max(300),
  home: z.object({
    maxMoons: z.number().int().min(0).max(12),
    moonInnerRadius: z.number().positive(),
    moonGap: z.number().positive(),
    moonPeriodSeconds: z.number().positive(),
    planetSize: z.number().positive(),
    beltParticles: z.number().int().min(0).max(2000),
    labels: z.boolean(),
  }),
  hub: z.object({
    maxMoons: z.number().int().min(0).max(16),
    pitchDegrees: z.number().min(15).max(88),
    yawDegrees: z.number().min(-180).max(180),
    planetSize: z.number().positive(),
    moonInnerRadius: z.number().positive(),
    moonGap: z.number().positive(),
    moonPeriodSeconds: z.number().positive(),
    moonSize: z.number().positive(),
    labelRest: z.enum(["full", "number"]),
  }),
  bodies: z.record(z.string(), bodyLook),
});

const parsed = orbitalSchema.safeParse(orbitalJson);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - field "${i.path.join(".") || "(root)"}": ${i.message}`);
  throw new Error(`Config error in src/config/orbital.json:\n${lines.join("\n")}`);
}
export const orbital = parsed.data;

export const PLATE = 600;
export const CENTRE = PLATE / 2;
const TAU = Math.PI * 2;
const GOLDEN = 2.399963;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function planetRadius(i: number, n: number) {
  const { innerRadius, outerRadius } = home.orbit;
  return CENTRE * (n === 1 ? outerRadius : innerRadius + ((outerRadius - innerRadius) * i) / (n - 1));
}

export function keplerPeriod(r: number, outer: number) {
  return home.orbit.outerPeriodSeconds * Math.pow(r / outer, 1.5);
}

/** Starting phase per body, spread by the golden angle so bodies never bunch up. */
export const phase = (i: number) => i * GOLDEN;

/** Angle of a body at a given time (seconds since 1970): "today's position". */
export const angleAt = (t: number, period: number, ph: number) => ph + (TAU * (t % period)) / period;

export const polar = (cx: number, cy: number, r: number, a: number) => ({
  x: cx + r * Math.cos(a),
  y: cy - r * Math.sin(a),
});

/** A discipline's look. Anything not listed in orbital.json > bodies gets a varied default. */
export function lookOf(id: string, index: number) {
  return orbital.bodies[id] ?? { size: [1, 1.2, 0.9, 1.1][index % 4], ring: index % 4 === 1 };
}

/** A small, repeatable tilt per orbit, so the system reads as three-dimensional. */
const tilt = (k: number, max: number) => rad(max * Math.sin(k * 1.7 + 0.6));

type Entry = { title: string; href: string };
export type HomeDiscipline = Discipline & { count: number; entries: Entry[] };

const view = {
  parallax: rad(orbital.view.pointerParallaxDegrees),
  focusZoom: orbital.view.focusZoom,
  drag: orbital.view.dragToRotate,
  stars: orbital.stars,
  trail: rad(orbital.trailDegrees),
};

/** The home orrery: the sun is the author, planets are disciplines, moons are entries. */
export function homeScene(disciplines: HomeDiscipline[]): SceneSpec {
  const n = disciplines.length;
  const outer = planetRadius(n - 1, n);
  const h = orbital.home;
  const bodies: BodySpec[] = disciplines.map((d, i) => {
    const r = planetRadius(i, n);
    const look = lookOf(d.id, i);
    const size = h.planetSize * look.size;
    return {
      id: d.id,
      r,
      period: keplerPeriod(r, outer),
      phase: phase(i),
      incl: tilt(i, 5),
      node: i * GOLDEN,
      size,
      colour: d.colour,
      ring: look.ring,
      number: d.number,
      name: d.name,
      href: d.href,
      moons: d.entries.slice(0, h.maxMoons).map((e, k, shown) => {
        // Moons past the sixth squeeze into the same band, so a busy subject never
        // spills into its neighbours' orbits.
        const gap = h.moonGap * Math.min(1, 5 / Math.max(1, shown.length - 1));
        const mr = Math.max(h.moonInnerRadius, size * 2.2) + k * gap;
        return {
          id: `${d.id}:${k}`,
          r: mr,
          period: h.moonPeriodSeconds * Math.pow(mr / h.moonInnerRadius, 1.5),
          phase: k * GOLDEN + 1,
          incl: rad(18) + tilt(k + i, 14),
          node: (i + k) * 1.3,
          size: 1.5,
          title: e.title,
          href: e.href,
        };
      }),
    };
  });
  return {
    ...view,
    mode: "home",
    belt: orbital.home.beltParticles,
    labels: orbital.home.labels,
    labelRest: "full",
    extent: outer,
    pitch: rad(orbital.view.pitchDegrees),
    yaw: rad(orbital.view.yawDegrees),
    centre: {
      kind: "sun",
      size: 5,
      colour: "var(--brand-dot)",
      ring: false,
      href: "/about/",
      label: copy.orbit.sunLabel,
    },
    bodies,
  };
}

/** A discipline's own system: its planet at the centre, one numbered moon per entry. */
export function hubScene(d: Discipline, index: number, entries: Entry[]): SceneSpec {
  const h = orbital.hub;
  const look = lookOf(d.id, index);
  const shown = entries.slice(0, h.maxMoons);
  const size = h.planetSize * look.size;
  // A ringed planet keeps its moons clear of the ring.
  const inner = look.ring ? Math.max(h.moonInnerRadius, size * 2.05 + 16) : h.moonInnerRadius;
  // Past eight moons the orbits close up, so the system keeps the same size.
  const gap = h.moonGap * Math.min(1, 7 / Math.max(1, shown.length - 1));
  const radius = (k: number) => inner + k * gap;
  const bodies: BodySpec[] = shown.map((e, k) => ({
    id: e.href,
    r: radius(k),
    period: h.moonPeriodSeconds * Math.pow(radius(k) / inner, 1.5),
    phase: k * GOLDEN + 0.6,
    incl: tilt(k + index, 9),
    node: k * GOLDEN + index,
    size: h.moonSize,
    colour: "var(--text)",
    ring: false,
    number: String(k + 1).padStart(2, "0"),
    name: e.title,
    href: e.href,
    moons: [],
  }));
  const extent = radius(Math.max(shown.length - 1, 2));
  return {
    ...view,
    mode: "hub",
    belt: 0,
    labels: true,
    labelRest: orbital.hub.labelRest,
    extent,
    pitch: rad(h.pitchDegrees),
    yaw: rad(h.yawDegrees),
    centre: { kind: "planet", size, colour: d.colour, ring: look.ring },
    bodies,
    placeholder: shown.length === 0 ? radius(1) : undefined,
  };
}
