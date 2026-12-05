/*
  Orbital geometry shared by the home plate and the hub headers.
  Units are SVG user units on a 600 x 600 plate. Bodies move anticlockwise,
  as seen from above the pole. Periods follow Kepler's third law: T ∝ r^1.5.
*/
import { home } from "../config";

export const PLATE = 600;
export const CENTRE = PLATE / 2;
const TAU = Math.PI * 2;

export function planetRadius(i: number, n: number) {
  const { innerRadius, outerRadius } = home.orbit;
  return CENTRE * (n === 1 ? outerRadius : innerRadius + ((outerRadius - innerRadius) * i) / (n - 1));
}

export function keplerPeriod(r: number, outer: number) {
  return home.orbit.outerPeriodSeconds * Math.pow(r / outer, 1.5);
}

/** Starting phase per body, spread by the golden angle so bodies never bunch up. */
export const phase = (i: number) => i * 2.399963;

/** Angle of a body at a given time (seconds since 1970): "today's position". */
export const angleAt = (t: number, period: number, ph: number) => ph + (TAU * (t % period)) / period;

export const polar = (cx: number, cy: number, r: number, a: number) => ({
  x: cx + r * Math.cos(a),
  y: cy - r * Math.sin(a),
});

/** Moons: one per entry, on small orbits around their planet, faster closer in. */
export function moonOrbits(count: number) {
  return Array.from({ length: count }, (_, k) => {
    const r = 16 + k * 6; // screen-independent: scaled by the script like other sizes
    return { r, period: 9 * Math.pow(r / 16, 1.5), phase: k * 2.399963 + 1 };
  });
}
