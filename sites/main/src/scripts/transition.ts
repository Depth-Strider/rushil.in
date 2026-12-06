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
  /** The path of the page it leads to, so only that page opens covered. */
  href: string;
  /** The subject's name, set on the colour while the page changes. */
  label: string;
  at: number;
}

type Spot = { x: number; y: number; r: number } | null;

export const motionAllowed = () =>
  !matchMedia("(prefers-reduced-motion: reduce)").matches &&
  !document.documentElement.classList.contains("motion-off");

export function remember(h: Omit<Handoff, "at">) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...h, at: Date.now() } satisfies Handoff));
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

/** Quartic in-out: slow to leave, slow to land, fast in between (GSAP's "power4.inOut"). */
const ease = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
/** Quartic out, for the lettering. */
const out = (t: number) => 1 - Math.pow(1 - t, 4);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Radius that covers the whole viewport from (x, y). */
const cover = (x: number, y: number) =>
  Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;

function disc(colour: string, label: string) {
  const el = document.createElement("div");
  el.className = "orbit-iris";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--orbit-iris", colour);
  const text = document.createElement("span");
  text.className = "orbit-iris-label";
  text.textContent = label;
  el.append(text);
  document.body.append(el);
  return { el, text };
}

function letter(text: HTMLElement, shown: number) {
  text.style.opacity = shown.toFixed(3);
  text.style.transform = `translateY(${((1 - shown) * 0.25).toFixed(3)}em)`;
}

function shape(el: HTMLElement, x: number, y: number, r: number) {
  el.style.clipPath = `circle(${Math.max(r, 0).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
}

/**
  Grow a disc out of a moving body until it covers the screen, then set the subject's
  name on it. Resolves once the name has landed, so the next page can take over.
*/
export function irisOut(colour: string, label: string, track: () => Spot, ms: number) {
  const { el, text } = disc(colour, label);
  letter(text, 0);
  const t0 = performance.now();
  let last = { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
  return new Promise<HTMLElement>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      last = track() ?? last;
      // The camera closes in first; the colour takes over in the second half.
      const grow = ease(clamp01((t - 0.32) / 0.6));
      shape(el, last.x, last.y, last.r + (cover(last.x, last.y) - last.r) * grow);
      letter(text, out(clamp01((t - 0.72) / 0.28)));
      if (t < 1) requestAnimationFrame(frame);
      else resolve(el);
    };
    requestAnimationFrame(frame);
  });
}

/**
  Take over from the cover the page opened with (OrbitArrival.astro): the name lifts
  away, then the colour shrinks back into the (moving) body and dissolves into it.
  `onClear` runs once most of the page is uncovered, to let its content rise in.
  With `dissolve` off, the disc does not fade at the end: it closes exactly onto the
  spot `track` gives (used to land on the amber full stop of a title).
*/
export function irisIn(
  colour: string,
  label: string,
  track: () => Spot,
  ms: number,
  onClear: () => void,
  dissolve = true,
) {
  const { el, text } = disc(colour, label);
  const fallback = { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
  const start = track() ?? fallback;
  shape(el, start.x, start.y, cover(start.x, start.y));
  // Same frame: the disc is in place, so the cover underneath can go.
  delete document.documentElement.dataset.orbitArrive;
  const t0 = performance.now();
  let cleared = false;
  return new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      const at = track() ?? fallback;
      const shrink = ease(clamp01((t - 0.12) / 0.88));
      shape(el, at.x, at.y, at.r + (cover(at.x, at.y) - at.r) * (1 - shrink));
      text.style.opacity = (1 - out(clamp01(t / 0.3))).toFixed(3);
      text.style.transform = `translateY(${(-out(clamp01(t / 0.3)) * 0.2).toFixed(3)}em)`;
      // In the last stretch the flat colour dissolves into the shaded planet beneath it.
      if (dissolve) el.style.opacity = String(1 - clamp01((t - 0.8) / 0.2));
      if (!cleared && t > 0.5) {
        cleared = true;
        onClear();
      }
      if (t < 1) requestAnimationFrame(frame);
      else {
        el.remove();
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/**
  Where the amber full stop after a title is drawn, in viewport pixels. Titles get it
  from CSS (.stop::after), which cannot be measured, so the same glyph is put in as a
  real element (it looks and sits exactly the same), and the ink of the glyph is found
  from the font's own measurements.
*/
export function fullStop(title: HTMLElement): () => Spot {
  title.classList.add("stop-real");
  let dot = title.querySelector<HTMLElement>(":scope > .stop-dot");
  if (!dot) {
    dot = document.createElement("span");
    dot.className = "stop-dot";
    dot.setAttribute("aria-hidden", "true");
    dot.textContent = ".";
    title.append(dot);
  }
  const glyph = dot.firstChild!;
  const ctx = document.createElement("canvas").getContext("2d")!;
  return () => {
    const range = document.createRange();
    range.selectNodeContents(glyph);
    const box = range.getBoundingClientRect();
    if (!box.width) return null;
    const css = getComputedStyle(dot!);
    ctx.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const m = ctx.measureText(".");
    // The glyph box's top is the font's ascent above the baseline.
    const baseline = box.top + m.fontBoundingBoxAscent;
    const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    return {
      x: box.left - m.actualBoundingBoxLeft + w / 2,
      y: baseline - m.actualBoundingBoxAscent + h / 2,
      r: Math.max(w, h) / 2,
    };
  };
}

/** Remove any disc left behind (coming back to a page from the browser's cache). */
export function clearIris() {
  document.querySelectorAll(".orbit-iris").forEach((el) => el.remove());
  delete document.documentElement.dataset.orbitArrive;
  delete document.documentElement.dataset.orbitEntering;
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
