/* HTML for the prime demo, shared by the build and the browser. Only numbers are put in. */
import { check, nthPrime, ordinal } from "./primes";

type Copy = Record<string, string>;
const num = (n: number) => n.toLocaleString("en-GB");
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

export function primeView(n: number, t: Copy) {
  const r = nthPrime(n);
  return `<p class="label">${fill(t.nthOut, { nth: ordinal(n) })}</p>
    <p class="answer">${num(r.prime)}</p>
    <p class="help">${fill(r.tested === 1 ? t.workOne : t.work, { tested: num(r.tested), divisions: num(r.divisions) })}</p>`;
}

export function checkView(x: number, t: Copy) {
  const r = check(x);
  const items = r.tried.map((p) => `<li${p === r.factor ? ' class="hit"' : ""}>÷ ${num(p)}</li>`);
  const more = r.divisions - r.tried.length;
  if (more > 0) items.push(`<li>${fill(t.more, { count: num(more) })}</li>`);
  if (r.factor > r.tried.at(-1)!) items.push(`<li class="hit">÷ ${num(r.factor)}</li>`);
  const why =
    x < 2
      ? t.small
      : r.factor
        ? `${num(x)} = ${num(r.factor)} × ${num(x / r.factor)}`
        : fill(t.stop, { x: num(x), root: num(Math.floor(Math.sqrt(x) * 100) / 100) });
  return `<p class="answer">${fill(r.prime ? t.yes : t.no, { x: num(x) })}</p>
    <ul class="tried">${items.join("")}</ul>
    <p class="help">${why}</p>`;
}

/** The 96 numbers up to the answer (or from 1), primes filled in. */
export function stripView(n: number) {
  const { prime } = nthPrime(n);
  const from = Math.max(1, prime - 95);
  return Array.from({ length: 96 }, (_, i) => from + i)
    .map((x) => `<span class="${x === prime ? "now" : check(x, 0).prime ? "p" : ""}">${x}</span>`)
    .join("");
}
