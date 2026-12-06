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
  /** "scope" for a moon: the telescope eyepiece instead of the colour disc. */
  kind?: "iris" | "scope";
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

/** The telescope hand-off for this page (a moon's entry), matched by path. Read once. */
export function takeScope(): Handoff | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const h = raw ? (JSON.parse(raw) as Handoff) : null;
    if (!h || h.kind !== "scope" || h.href !== location.pathname) return null;
    sessionStorage.removeItem(KEY);
    return Date.now() - h.at < MAX_AGE_MS ? h : null;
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

/*
  The telescope, for moons. Where a planet floods the screen with its colour, a moon is
  looked at: the dark of the page closes in around it as an eyepiece, with a fine rim
  in the moon's colour, then the eyepiece shuts and the entry's title is set in the dark.
  The entry page opens on that same dark and the eyepiece opens again from the centre
  of its title, with the page coming into focus as it widens.
*/
function scope(colour: string, label: string) {
  const el = document.createElement("div");
  el.className = "orbit-scope";
  el.setAttribute("aria-hidden", "true");
  el.style.setProperty("--scope-rim", colour);
  const rim = document.createElement("span");
  rim.className = "orbit-scope-rim";
  const text = document.createElement("span");
  text.className = "orbit-iris-label orbit-scope-label";
  text.textContent = label;
  el.append(rim, text);
  document.body.append(el);
  return { el, rim, text };
}

/** Cut a soft-edged eyepiece of radius r at (x, y) out of the dark, and ring it. */
function aperture(el: HTMLElement, rim: HTMLElement, x: number, y: number, r: number, rimShown: number) {
  const R = Math.max(r, 0);
  const soft = Math.min(R * 0.18, 28);
  const m = `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, transparent ${Math.max(R - soft, 0).toFixed(1)}px, black ${R.toFixed(1)}px)`;
  el.style.maskImage = m;
  el.style.webkitMaskImage = m;
  rim.style.transform = `translate(${(x - R).toFixed(1)}px, ${(y - R).toFixed(1)}px)`;
  rim.style.width = rim.style.height = `${(2 * R).toFixed(1)}px`;
  rim.style.opacity = (R < 1 ? 0 : rimShown).toFixed(3);
}

/** The eyepiece's size while it rests on the moon. */
const lens = () => Math.max(56, Math.min(innerWidth, innerHeight) * 0.17);

export function scopeOut(colour: string, label: string, track: () => Spot, ms: number) {
  const { el, rim, text } = scope(colour, label);
  letter(text, 0);
  const t0 = performance.now();
  let last = { x: innerWidth / 2, y: innerHeight / 2, r: 0 };
  return new Promise<HTMLElement>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      last = track() ?? last;
      const L = lens();
      const big = cover(last.x, last.y);
      // Close in on the moon while the camera flies, hold a beat, then shut.
      const find = ease(clamp01(t / 0.55));
      const shut = ease(clamp01((t - 0.66) / 0.24));
      const r = (big + (L - big) * find) * (1 - shut);
      aperture(el, rim, last.x, last.y, r, clamp01(t / 0.3));
      letter(text, out(clamp01((t - 0.84) / 0.16)));
      if (t < 1) requestAnimationFrame(frame);
      else resolve(el);
    };
    requestAnimationFrame(frame);
  });
}

export function scopeIn(colour: string, label: string, track: () => Spot, ms: number, onClear: () => void) {
  const { el, rim, text } = scope(colour, label);
  const html = document.documentElement;
  const fallback = { x: innerWidth / 2, y: innerHeight / 3, r: 0 };
  aperture(el, rim, fallback.x, fallback.y, 0, 0);
  delete html.dataset.orbitArrive;
  const t0 = performance.now();
  let cleared = false;
  return new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const t = clamp01((now - t0) / ms);
      const at = track() ?? fallback;
      const big = cover(at.x, at.y);
      const L = lens();
      // The name lifts away, the eyepiece opens to its resting size, then widens out.
      const fade = out(clamp01(t / 0.25));
      text.style.opacity = (1 - fade).toFixed(3);
      text.style.transform = `translateY(${(-fade * 0.2).toFixed(3)}em)`;
      const open1 = out(clamp01((t - 0.12) / 0.3));
      const open2 = ease(clamp01((t - 0.42) / 0.58));
      const r = L * open1 + (big - L) * open2;
      aperture(el, rim, at.x, at.y, r, 1 - clamp01((t - 0.7) / 0.3));
      html.style.setProperty("--scope-blur", `${(10 * (1 - clamp01((t - 0.15) / 0.75))).toFixed(2)}px`);
      if (!cleared && t > 0.45) {
        cleared = true;
        onClear();
      }
      if (t < 1) requestAnimationFrame(frame);
      else {
        el.remove();
        html.style.removeProperty("--scope-blur");
        delete html.dataset.orbitScope;
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/** The centre of an element, as a spot for the eyepiece to open from. */
export function centreOf(el: Element): () => Spot {
  // The text's own box, not the element's: a heading's box spans the whole column.
  const range = document.createRange();
  range.selectNodeContents(el);
  return () => {
    const b = range.getBoundingClientRect();
    return b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: 0 } : null;
  };
}

/** Remove any disc left behind (coming back to a page from the browser's cache). */
export function clearIris() {
  document.querySelectorAll(".orbit-iris, .orbit-scope").forEach((el) => el.remove());
  delete document.documentElement.dataset.orbitScope;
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
