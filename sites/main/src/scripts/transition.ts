/*
  The page transition between the home orrery and a subject's page.

  Leaving home: the camera flies into the planet while a disc of the planet's colour
  grows out of it until it fills the screen ("iris out"). The subject page then opens
  already covered by the same colour, and the disc shrinks back into the same planet,
  now at the centre of the page's own system ("iris in"). The two halves meet in one
  solid colour, so the change of page is invisible.

  The same transition runs whether the visitor selects the planet or its row in the list.
  Under reduced motion, or with the footer's "Pause motion" on, links open normally.
*/
const KEY = "orbit-transition";
const MAX_AGE_MS = 15000;

export interface Handoff {
  /** The discipline id: the planet the transition flew into. */
  id: string;
  /** Its colour, as an rgb() string, so the next page can open covered in it. */
  colour: string;
  at: number;
}

type Spot = { x: number; y: number; r: number } | null;

export const motionAllowed = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  !document.documentElement.classList.contains("motion-off");

export function remember(id: string, colour: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ id, colour, at: Date.now() } satisfies Handoff));
  } catch {
    /* private mode: the next page simply plays its normal entrance */
  }
}

/** The hand-off for this page, if the visitor just flew in from home. Read once. */
export function takeHandoff(id: string): Handoff | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const h = raw ? (JSON.parse(raw) as Handoff) : null;
    return h && h.id === id && Date.now() - h.at < MAX_AGE_MS ? h : null;
  } catch {
    return null;
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Radius that covers the whole viewport from (x, y). */
const cover = (x: number, y: number) =>
  Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;

function disc(colour: string) {
  const el = document.createElement("div");
  el.className = "orbit-iris";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--orbit-iris", colour);
  document.body.append(el);
  return el;
}

function shape(el: HTMLElement, x: number, y: number, r: number) {
  el.style.clipPath = `circle(${Math.max(r, 0).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
}

/** Grow a disc out of a moving body until it covers the screen. Resolves when covered. */
export function irisOut(colour: string, track: () => Spot, ms: number) {
  const el = disc(colour);
  const t0 = performance.now();
  let last = { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
  return new Promise<HTMLElement>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      last = track() ?? last;
      // The camera closes in first; the colour takes over in the second half.
      const grow = ease(clamp01((t - 0.38) / 0.62));
      shape(el, last.x, last.y, last.r + (cover(last.x, last.y) - last.r) * grow);
      if (t < 1) requestAnimationFrame(frame);
      else resolve(el);
    };
    requestAnimationFrame(frame);
  });
}

/** Shrink a covering disc back into a (moving) body, then fade it into the body. */
export function irisIn(colour: string, track: () => Spot, ms: number) {
  const el = disc(colour);
  const fallback = { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
  const start = track() ?? fallback;
  shape(el, start.x, start.y, cover(start.x, start.y));
  const t0 = performance.now();
  return new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      const at = track() ?? fallback;
      shape(el, at.x, at.y, at.r + (cover(at.x, at.y) - at.r) * (1 - ease(t)));
      // In the last stretch the flat colour dissolves into the shaded planet beneath it.
      el.style.opacity = String(1 - clamp01((t - 0.78) / 0.22));
      if (t < 1) requestAnimationFrame(frame);
      else {
        el.remove();
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/** Remove any disc left behind (coming back to a page from the browser's cache). */
export function clearIris() {
  document.querySelectorAll(".orbit-iris").forEach((el) => el.remove());
  delete document.documentElement.dataset.orbitArrive;
}

/** Stop the site's usual cross-fade from running on top of this transition. */
export function skipViewTransition(e: Event) {
  (e as Event & { viewTransition?: { skipTransition(): void } | null }).viewTransition?.skipTransition();
}

const fetched = new Set<string>();
/** Ask the browser to fetch a page in advance, so the flight never waits on the network. */
export function prefetch(href: string) {
  if (fetched.has(href)) return;
  fetched.add(href);
  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = href;
  document.head.append(link);
}
