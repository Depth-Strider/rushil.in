/*
  The orrery: a small 3D renderer for the orbital system, drawn on a 2D canvas.

  No library and no WebGL. It projects circles, spheres and stars through a real
  perspective camera, so the system can be tilted, turned and flown into, yet the
  whole thing is a few kilobytes and runs on any static host.

  It draws a "scene" built at build time by src/lib/orbit.ts:
  - home: the sun, a planet per discipline, a moon per entry;
  - hub:  one discipline's planet with a numbered, labelled moon per entry.

  What it handles itself: the camera (drag to turn, pointer parallax, scroll tilt,
  focus pull, fly-in), day and night sides on every sphere, orbit trails, the degree
  ring, hit testing, theme colours (read from the design tokens), and standing still
  under prefers-reduced-motion or the footer's "Pause motion" button.

  The canvas is decorative for assistive technology: the lists beside it carry every link.
*/

export interface MoonSpec {
  id: string;
  r: number;
  period: number;
  phase: number;
  incl: number;
  node: number;
  size: number;
  title: string;
  href: string;
}

export interface BodySpec {
  id: string;
  r: number;
  period: number;
  phase: number;
  incl: number;
  node: number;
  size: number;
  colour: string;
  ring: boolean;
  number: string;
  name: string;
  href: string;
  moons: MoonSpec[];
}

export interface SceneSpec {
  mode: "home" | "hub";
  extent: number;
  pitch: number;
  yaw: number;
  parallax: number;
  focusZoom: number;
  drag: boolean;
  stars: number;
  trail: number;
  /** Dust particles in a belt just outside the outermost orbit (0 for none). */
  belt: number;
  /** Letter each body with its number and name. */
  labels: boolean;
  /**
   * What a body's label says while it is not lit: "full" (number and name) or "number".
   * A lit body always tries its full label first.
   */
  labelRest: "full" | "number";
  centre: {
    kind: "sun" | "planet";
    size: number;
    colour: string;
    ring: boolean;
    href?: string;
    label?: string;
  };
  bodies: BodySpec[];
  placeholder?: number;
}

export interface Target {
  id: string;
  kind: "centre" | "body" | "moon";
  /** For a moon: the id of its planet. */
  parent?: string;
  href?: string;
  label: string;
}

export interface OrreryOptions {
  /** Where the system sits inside the canvas, in CSS pixels relative to the canvas. */
  stage?: () => { x: number; y: number; w: number; h: number };
  /** 0 while the system is in view, rising to 1 as it scrolls away. */
  scrollProgress?: () => number;
  onHover?: (target: Target | null) => void;
  onSelect?: (target: Target, event: PointerEvent) => void;
  onFrame?: () => void;
  onView?: (pitchDegrees: number, yawDegrees: number) => void;
  /** Boxes (CSS pixels, relative to the canvas) that lettering must keep clear of. */
  obstacles?: () => Box[];
}

/** A box in CSS pixels, relative to the canvas. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Orrery {
  /** Light one body. With `focus`, the camera also leans towards it. */
  setActive(id: string | null, focus?: boolean): void;
  /** Start the entrance. "close" starts zoomed into the centre and pulls back. */
  begin(from?: "close"): void;
  /** Fly the camera into a body over `ms` milliseconds, then call `done`. */
  flyTo(id: string, ms: number, done: () => void): void;
  /** A body's day colour as an rgb() string ("centre" for the sun or hub planet). */
  colourOf(id: string): string;
  /** Screen position of a body, in CSS pixels relative to the canvas. */
  position(id: string): { x: number; y: number; r: number } | null;
  /** The boxes of the labels on screen now (for tests). */
  labelBoxes(): Box[];
  /** Back to the resting view (also undoes a fly-in). */
  reset(): void;
}

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

/** Small repeatable random generator, so the star field is the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Vec = [number, number, number];

/** A point on a tilted circular orbit: radius r, angle a, inclination i, node Ω. */
function onOrbit(r: number, a: number, incl: number, node: number, out: Vec) {
  const x0 = r * Math.cos(a);
  const y0 = r * Math.sin(a);
  const y1 = y0 * Math.cos(incl);
  out[0] = x0 * Math.cos(node) - y1 * Math.sin(node);
  out[1] = x0 * Math.sin(node) + y1 * Math.cos(node);
  out[2] = y0 * Math.sin(incl);
  return out;
}

/** Precomputed points of a full orbit, relative to its parent. */
function circle(r: number, incl: number, node: number, n: number) {
  const pts = new Float32Array((n + 1) * 3);
  const v: Vec = [0, 0, 0];
  for (let k = 0; k <= n; k++) {
    onOrbit(r, (k / n) * TAU, incl, node, v);
    pts.set(v, k * 3);
  }
  return pts;
}

const ORBIT_SEGMENTS = 120;
const MOON_SEGMENTS = 40;
const TRAIL_SEGMENTS = 30;
const RING_SEGMENTS = 44;
const HUB_LIGHT: Vec = [-0.82, -0.46, 0.34];

export function createOrrery(canvas: HTMLCanvasElement, scene: SceneSpec, opts: OrreryOptions = {}): Orrery {
  const ctx = canvas.getContext("2d")!;
  const html = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(pointer: fine)").matches;
  const still = () => reduce.matches || html.classList.contains("motion-off");
  const home = scene.mode === "home";
  // Pocket mode: on a phone the home system drops its instrument detail (degree ring,
  // axes, dust belt, most stars) and names a planet only when it is lit.
  const small = matchMedia("(width < 40rem)");
  const compact = () => home && small.matches;
  const E = scene.extent;
  const bezelR = E * (home ? 1.13 : 1.2);

  // ---- Colours: read from the design tokens, re-read when the theme changes --------
  const probe = document.createElement("i");
  probe.hidden = true;
  canvas.after(probe);
  type RGB = [number, number, number];
  const read = (value: string): RGB => {
    probe.style.color = "";
    probe.style.color = value;
    const computed = getComputedStyle(probe).color;
    const m = computed.match(/-?[\d.]+/g)?.map(Number) ?? [128, 128, 128];
    const k = computed.startsWith("color(") ? 255 : 1;
    return [m[0] * k, m[1] * k, m[2] * k];
  };
  const str = (c: RGB) => `rgb(${c[0].toFixed(0)} ${c[1].toFixed(0)} ${c[2].toFixed(0)})`;
  const mix = (a: RGB, b: RGB, t: number): RGB => [
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
  ];
  const ink = { text: "", muted: "", faint: "", border: "", strong: "", bg: "", centre: "", centreDark: "" };
  let lit: string[] = [];
  let dark: string[] = [];
  let lightTheme = false;
  let mono = "monospace";
  function recolour() {
    const bg = read("var(--bg)");
    lightTheme = bg[0] + bg[1] + bg[2] > 380;
    ink.bg = str(bg);
    ink.text = str(read("var(--text)"));
    ink.muted = str(read("var(--text-muted)"));
    ink.faint = str(read("var(--text-faint)"));
    ink.border = str(read("var(--border)"));
    ink.strong = str(read("var(--border-strong)"));
    const centre = read(scene.centre.colour);
    ink.centre = str(centre);
    // The night side: sunk into the page on the dark theme, inked darker on the light one.
    const text = read("var(--text)");
    const night = (c: RGB) => str(lightTheme ? mix(c, text, 0.5) : mix(c, bg, 0.74));
    ink.centreDark = night(centre);
    lit = scene.bodies.map((b) => str(read(b.colour)));
    dark = scene.bodies.map((b) => night(read(b.colour)));
    mono = getComputedStyle(html).getPropertyValue("--font-mono").trim() || "monospace";
  }

  // ---- Static geometry ---------------------------------------------------------------
  const orbits = scene.bodies.map((b) => circle(b.r, b.incl, b.node, ORBIT_SEGMENTS));
  const moonOrbits = scene.bodies.map((b) => b.moons.map((m) => circle(m.r, m.incl, m.node, MOON_SEGMENTS)));
  // Planet rings (and globe lines) share one tilt, chosen to look open but slim at the resting view.
  const ringUnit = circle(1, 0.8, Math.PI, RING_SEGMENTS);
  const placeholder = scene.placeholder ? circle(scene.placeholder, 0.1, 0.4, ORBIT_SEGMENTS) : null;

  const rand = seeded(20261205);
  const stars = new Float32Array(scene.stars * 5);
  for (let k = 0; k < scene.stars; k++) {
    const z = rand() * 2 - 1;
    const a = rand() * TAU;
    const s = Math.sqrt(1 - z * z);
    const bright = Math.pow(rand(), 3);
    stars.set([s * Math.cos(a), s * Math.sin(a), z, 0.9 + bright * 1.3, 0.28 + bright * 0.7], k * 5);
  }

  // Dust belt: radius, phase, height, size, brightness per particle.
  const belt = new Float32Array(scene.belt * 5);
  for (let k = 0; k < scene.belt; k++) {
    const mid = rand() + rand() - 1; // denser towards the middle of the belt
    belt.set(
      [
        E * (1.065 + mid * 0.03),
        rand() * TAU,
        (rand() - 0.5) * E * 0.012,
        0.8 + rand() * 0.7,
        0.25 + rand() * 0.5,
      ],
      k * 5,
    );
  }
  const beltPeriod = (scene.bodies.at(-1)?.period ?? 120) * 1.1;

  // ---- State ----------------------------------------------------------------------------
  let w = 0;
  let h = 0;
  let dpr = 1;
  let sim = Date.now() / 1000; // seconds since 1970: bodies start at today's positions
  let rate = 1;
  let started = false;
  let enterT = 0;
  let pointerInside = false;
  let dragging = false;
  let activeIndex = -1;
  let focus = false;
  let hovered: Hit | null = null;
  const origin0 = [0, 0, 0];
  let fly: {
    index: number;
    t0: number;
    ms: number;
    from: Vec;
    zoom: number;
    done: () => void;
    fired: boolean;
  } | null = null;

  const user = { yaw: scene.yaw, pitch: scene.pitch };
  const par = { x: 0, y: 0 };
  const cam = home
    ? { yaw: scene.yaw - 0.9, pitch: 1.553, zoom: 0.42, tx: 0, ty: 0, tz: 0 }
    : { yaw: scene.yaw - 0.5, pitch: scene.pitch + 0.25, zoom: 0.6, tx: 0, ty: 0, tz: 0 };

  // Per-frame results.
  const world: Vec[] = scene.bodies.map(() => [0, 0, 0]);
  const angles = scene.bodies.map(() => 0);
  const screen = new Map<string, { x: number; y: number; r: number }>();
  interface Hit extends Target {
    x: number;
    y: number;
    r: number;
  }
  let hits: Hit[] = [];

  // ---- Camera -----------------------------------------------------------------------------
  let cx = 0;
  let cy = 0;
  let F = 1;
  const D = E * 3.6;
  const camPos: Vec = [0, 0, 0];
  const R: Vec = [1, 0, 0];
  const U: Vec = [0, 1, 0];
  const Fw: Vec = [0, 0, -1];
  let px = 0;
  let py = 0;
  let pz = 1;
  let ps = 1;

  function setCamera() {
    const stage = opts.stage?.() ?? { x: 0, y: 0, w, h };
    cx = stage.x + stage.w / 2;
    cy = stage.y + stage.h / 2;
    // Fit the degree ring inside the stage at the resting tilt, whatever the current tilt is.
    const squash = Math.max(Math.sin(scene.pitch), 0.5);
    // Without the degree ring a phone can give the orbits the whole width.
    const fitR = compact() ? E * 1.07 : bezelR * (home ? 1.04 : 1.14);
    const unit = Math.min(stage.w / (2 * fitR), stage.h / (2 * fitR * squash * 1.08));
    F = D * unit * cam.zoom;
    const psi = cam.yaw - Math.PI / 2;
    const c = Math.cos(psi);
    const s = Math.sin(psi);
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    camPos[0] = cam.tx + D * cp * c;
    camPos[1] = cam.ty + D * cp * s;
    camPos[2] = cam.tz + D * sp;
    R[0] = -s;
    R[1] = c;
    R[2] = 0;
    U[0] = -c * sp;
    U[1] = -s * sp;
    U[2] = cp;
    Fw[0] = -cp * c;
    Fw[1] = -cp * s;
    Fw[2] = -sp;
  }

  /** Project a world point. Results land in px, py (screen), pz (depth), ps (pixels per unit). */
  function project(x: number, y: number, z: number) {
    const dx = x - camPos[0];
    const dy = y - camPos[1];
    const dz = z - camPos[2];
    pz = Math.max(dx * Fw[0] + dy * Fw[1] + dz * Fw[2], 1);
    ps = F / pz;
    px = cx + (dx * R[0] + dy * R[1] + dz * R[2]) * ps;
    py = cy - (dx * U[0] + dy * U[1] + dz * U[2]) * ps;
  }

  // ---- Simulation step ----------------------------------------------------------------------
  const v: Vec = [0, 0, 0];

  function step(dt: number, now: number, snap: boolean) {
    const rateGoal = fly ? 0 : hovered ? 0 : activeIndex >= 0 && focus ? 0.15 : pointerInside ? 0.35 : 1;
    rate += (rateGoal - rate) * (1 - Math.exp(-dt * 7));
    sim += dt * rate;
    if (started) enterT += dt;

    scene.bodies.forEach((b, i) => {
      angles[i] = b.phase + (TAU * (sim % b.period)) / b.period;
      onOrbit(b.r, angles[i], b.incl, b.node, world[i]);
    });

    if (!started) return;
    const s = snap ? 0 : clamp(opts.scrollProgress?.() ?? 0, 0, 1);
    const lean = activeIndex >= 0 && focus ? 0.26 : 0;
    const goal = {
      yaw: user.yaw + par.x + s * 0.5,
      pitch: clamp(lerp(user.pitch, 0.16, s * s) + par.y, 0.1, 1.553),
      zoom: (lean ? scene.focusZoom : 1) * (1 - 0.2 * s),
      tx: lean ? world[activeIndex][0] * lean : 0,
      ty: lean ? world[activeIndex][1] * lean : 0,
      tz: lean ? world[activeIndex][2] * lean : 0,
    };
    const k = snap ? 1 : 1 - Math.exp(-dt * (enterT < 2.4 ? 2.6 : dragging ? 14 : 6));
    cam.yaw += (goal.yaw - cam.yaw) * k;
    cam.pitch += (goal.pitch - cam.pitch) * k;
    if (!fly) {
      cam.zoom += (goal.zoom - cam.zoom) * k;
      cam.tx += (goal.tx - cam.tx) * k;
      cam.ty += (goal.ty - cam.ty) * k;
      cam.tz += (goal.tz - cam.tz) * k;
    } else {
      // Centre the planet first, then close in on it: a dolly that ends with the planet
      // large in the middle of the stage, where the page transition takes over.
      const t = clamp((now - fly.t0) / fly.ms, 0, 1);
      const p = fly.index < 0 ? origin0 : world[fly.index];
      const centre = easeInOut(clamp(t / 0.7, 0, 1));
      cam.tx = lerp(fly.from[0], p[0], centre);
      cam.ty = lerp(fly.from[1], p[1], centre);
      cam.tz = lerp(fly.from[2], p[2], centre);
      cam.zoom = fly.zoom * (1 + 2.4 * easeInOut(t));
      if (t >= 1 && !fly.fired) {
        fly.fired = true;
        fly.done();
      }
    }
  }

  // ---- Drawing helpers ----------------------------------------------------------------------
  /** A sphere with its day side facing the light: a flat two-tone disc with a true terminator. */
  function sphere(x: number, y: number, r: number, p: Vec, light: Vec, day: string, night: string) {
    ctx.fillStyle = night;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    // View direction, and the light's direction as seen on screen.
    let vx = camPos[0] - p[0];
    let vy = camPos[1] - p[1];
    let vz = camPos[2] - p[2];
    const vl = Math.hypot(vx, vy, vz) || 1;
    vx /= vl;
    vy /= vl;
    vz /= vl;
    const cosA = light[0] * vx + light[1] * vy + light[2] * vz;
    const lx = light[0] * R[0] + light[1] * R[1] + light[2] * R[2];
    const ly = light[0] * U[0] + light[1] * U[1] + light[2] * U[2];
    const theta = Math.atan2(-ly, lx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(theta);
    ctx.fillStyle = day;
    ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
    ctx.ellipse(
      0,
      0,
      Math.max(r * Math.abs(cosA), 0.01),
      r,
      0,
      Math.PI / 2,
      cosA > 0 ? Math.PI * 1.5 : -Math.PI / 2,
      cosA < 0,
    );
    ctx.fill();
    ctx.restore();
  }

  const light: Vec = [0, 0, 0];
  function lightAt(p: Vec) {
    if (!home) return HUB_LIGHT;
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    light[0] = -p[0] / l;
    light[1] = -p[1] / l;
    light[2] = -p[2] / l;
    return light;
  }

  /** Half of a planet's ring: the part behind the planet, or the part in front of it. */
  function ringHalf(p: Vec, size: number, depth: number, front: boolean, colour: string, alpha: number) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1;
    for (const scale of [1.6, 2.05]) {
      ctx.globalAlpha = alpha * (scale > 2 ? 0.55 : 0.9);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= RING_SEGMENTS; k++) {
        project(
          p[0] + ringUnit[k * 3] * size * scale,
          p[1] + ringUnit[k * 3 + 1] * size * scale,
          p[2] + ringUnit[k * 3 + 2] * size * scale,
        );
        if (pz < depth === front) {
          if (pen) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          pen = true;
        } else pen = false;
      }
      ctx.stroke();
    }
  }

  /** Four corner brackets around the selected body, like a targeting frame. */
  function reticle(x: number, y: number, half: number, colour: string) {
    const arm = Math.max(4, half * 0.32);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      ctx.moveTo(x + sx * half, y + sy * (half - arm));
      ctx.lineTo(x + sx * half, y + sy * half);
      ctx.lineTo(x + sx * (half - arm), y + sy * half);
    }
    ctx.stroke();
  }

  /** Lines of latitude on a large sphere: they show its axial tilt and make it read as a globe. */
  function latitudes(p: Vec, size: number, alpha: number) {
    ctx.strokeStyle = ink.bg;
    ctx.lineWidth = 1;
    ctx.globalAlpha = alpha;
    const q = RING_SEGMENTS / 4;
    const e1 = [ringUnit[0], ringUnit[1], ringUnit[2]];
    const e2 = [ringUnit[q * 3], ringUnit[q * 3 + 1], ringUnit[q * 3 + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const lat of [-0.9, -0.45, 0, 0.45, 0.9]) {
      const up = size * Math.sin(lat);
      const out = size * Math.cos(lat);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k <= 48; k++) {
        const t = (k / 48) * TAU;
        const ox = n[0] * up + out * (e1[0] * Math.cos(t) + e2[0] * Math.sin(t));
        const oy = n[1] * up + out * (e1[1] * Math.cos(t) + e2[1] * Math.sin(t));
        const oz = n[2] * up + out * (e1[2] * Math.cos(t) + e2[2] * Math.sin(t));
        // Only the half facing the camera.
        if (ox * (camPos[0] - p[0]) + oy * (camPos[1] - p[1]) + oz * (camPos[2] - p[2]) > 0) {
          project(p[0] + ox, p[1] + oy, p[2] + oz);
          if (pen) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
          pen = true;
        } else pen = false;
      }
      ctx.stroke();
    }
  }

  function text(label: string, x: number, y: number, colour: string, alpha: number, align: CanvasTextAlign) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(label, x, y);
  }

  const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

  // ---- Labels ----------------------------------------------------------------------------
  /*
    Lettering never overlaps other lettering, a body, or the page's own corner text.
    Each label tries, in order: the side it used last frame, the outer side, the inner
    side, above, below. If its full label fits nowhere it falls back to its number; if
    even that does not fit it fades out until there is room. The lit body goes first, so
    it always gets its full label; the rest keep their file order, so the same label wins
    from frame to frame and nothing flickers.
  */
  type Side = "right" | "left" | "above" | "below";
  interface LabelState {
    alpha: number;
    side: Side;
    full: boolean;
    box: Box | null;
  }
  const labelState = new Map<string, LabelState>();
  let keepClear: Box[] = [];
  let frameDt = 0;
  const PAD = 4;
  const LINE = 16;

  function overlaps(a: Box, b: Box) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }

  function hitsDisc(box: Box, x: number, y: number, r: number) {
    const nx = clamp(x, box.x, box.x + box.w);
    const ny = clamp(y, box.y, box.y + box.h);
    return Math.hypot(nx - x, ny - y) < r;
  }

  function placeLabels(pops: number[], anyActive: boolean) {
    // Seen edge-on the bodies crowd together, so the lettering steps back.
    const upright =
      clamp((Math.sin(cam.pitch) - 0.2) / 0.25, 0, 1) *
      (fly ? clamp(1 - (cam.zoom / fly.zoom - 1) * 2, 0, 1) : 1);
    const order = scene.bodies.map((_, i) => i);
    const lit = (i: number) => i === activeIndex || hovered?.id === scene.bodies[i].id;
    order.sort((a, b) => Number(lit(b)) - Number(lit(a)));
    const placed: Box[] = [];
    const numberW = (n: string) => ctx.measureText(`${n} `).width + 2;
    const rate = still() ? 1 : 1 - Math.exp(-frameDt * 12);

    for (const i of order) {
      const b = scene.bodies[i];
      const at = screen.get(b.id);
      let st = labelState.get(b.id);
      if (!st) labelState.set(b.id, (st = { alpha: 0, side: "right", full: true, box: null }));
      const isLit = lit(i);
      const want =
        scene.labels && at && pops[i] >= 0.6
          ? upright * Math.min(pops[i], 1) * (isLit ? 1 : anyActive ? 0.3 : 0.8)
          : 0;

      let choice: { box: Box; side: Side; full: boolean } | null = null;
      if (at && want > 0.01) {
        const gap = at.r + (b.ring ? b.size * ps * 1.1 : 0) + (isLit ? 14 : 9);
        const name = home ? b.name.toUpperCase() : clip(b.name, 34);
        const fullW = numberW(b.number) + ctx.measureText(name).width;
        const shortW = ctx.measureText(b.number).width;
        const outer: Side = at.x >= cx ? "right" : "left";
        const sides: Side[] = [st.side, outer, outer === "right" ? "left" : "right", "above", "below"];
        const modes = isLit || (scene.labelRest === "full" && !compact()) ? [true, false] : [false];
        const fits = (box: Box) =>
          box.x >= 4 &&
          box.y >= 4 &&
          box.x + box.w <= w - 4 &&
          box.y + box.h <= h - 4 &&
          !keepClear.some((o) => overlaps(o, box)) &&
          !placed.some((o) => overlaps(o, box)) &&
          !hits.some((d) => d.id !== b.id && d.kind !== "moon" && hitsDisc(box, d.x, d.y, d.r + 2));
        search: for (const full of modes) {
          const tw = full ? fullW : shortW;
          for (const side of sides) {
            const box: Box =
              side === "right"
                ? { x: at.x + gap - PAD, y: at.y - LINE / 2, w: tw + PAD * 2, h: LINE }
                : side === "left"
                  ? { x: at.x - gap - tw - PAD, y: at.y - LINE / 2, w: tw + PAD * 2, h: LINE }
                  : side === "above"
                    ? { x: at.x - tw / 2 - PAD, y: at.y - gap - LINE, w: tw + PAD * 2, h: LINE }
                    : { x: at.x - tw / 2 - PAD, y: at.y + gap, w: tw + PAD * 2, h: LINE };
            if (fits(box)) {
              choice = { box, side, full };
              break search;
            }
          }
        }
      }

      // Ease towards the new state. A label with nowhere to go fades out where it was.
      if (choice) {
        const moved = st.box && (choice.side !== st.side || choice.full !== st.full);
        st.side = choice.side;
        st.full = choice.full;
        st.box = choice.box;
        if (moved) st.alpha = Math.min(st.alpha, 0.35);
        st.alpha += (want - st.alpha) * rate;
        placed.push(choice.box);
      } else {
        st.alpha += (0 - st.alpha) * rate;
        if (st.alpha < 0.02) st.box = null;
        else if (st.box) placed.push(st.box);
      }
      if (!st.box || st.alpha < 0.02) continue;

      const box = st.box;
      const y = box.y + LINE / 2 + 0.5;
      ctx.globalAlpha = Math.min(1, st.alpha) * 0.72;
      ctx.fillStyle = ink.bg;
      ctx.fillRect(box.x, box.y, box.w, box.h);
      const x = box.x + PAD;
      text(b.number, x, y, isLit ? ink.text : ink.faint, st.alpha, "left");
      if (st.full) {
        const name = home ? b.name.toUpperCase() : clip(b.name, 34);
        text(name, x + numberW(b.number), y, isLit ? ink.text : ink.muted, st.alpha, "left");
      }
    }
  }

  // ---- Draw ----------------------------------------------------------------------------------
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    setCamera();
    hits = [];
    screen.clear();
    const t = started ? enterT : 0;
    const settle = clamp(t / 1.2, 0, 1);
    const anyActive = activeIndex >= 0;

    // Stars: infinitely far, so they turn with the camera but never shift with zoom.
    const starF = Math.max(w, h) * 0.95;
    ctx.fillStyle = ink.muted;
    const starGain = lightTheme ? 0.55 : 1;
    const starStep = compact() ? 20 : 5; // one star in four on a phone
    for (let k = 0; k < stars.length; k += starStep) {
      const zc = stars[k] * Fw[0] + stars[k + 1] * Fw[1] + stars[k + 2] * Fw[2];
      if (zc < 0.12) continue;
      const sx = w / 2 + ((stars[k] * R[0] + stars[k + 1] * R[1] + stars[k + 2] * R[2]) * starF) / zc;
      const sy = h / 2 - ((stars[k] * U[0] + stars[k + 1] * U[1] + stars[k + 2] * U[2]) * starF) / zc;
      if (sx < 0 || sy < 0 || sx > w || sy > h) continue;
      let a = stars[k + 4] * starGain;
      // On a hub the canvas is a small square: let the stars thin out towards its edge.
      if (!home) a *= clamp(1.25 - Math.hypot(sx - w / 2, sy - h / 2) / (Math.min(w, h) * 0.5), 0, 1);
      ctx.globalAlpha = a;
      const size = stars[k + 3];
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
    }

    // The degree ring and cross-hairs, lying in the plane of the system (not on a phone).
    ctx.lineWidth = 1;
    for (let k = 0; k < (compact() ? 0 : 72); k++) {
      const a = (k / 72) * TAU;
      const long = k % 6 === 0;
      const r2 = bezelR - E * (long ? 0.045 : 0.02);
      project(Math.cos(a) * bezelR, Math.sin(a) * bezelR, 0);
      const x1 = px;
      const y1 = py;
      const near = clamp((D * 1.25 - pz) / (D * 0.5), 0.25, 1);
      project(Math.cos(a) * r2, Math.sin(a) * r2, 0);
      ctx.globalAlpha = settle * near * (long ? 0.95 : 0.5);
      ctx.strokeStyle = ink.strong;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(px, py);
      ctx.stroke();
    }
    ctx.font = `500 9px ${mono}`;
    ctx.textBaseline = "middle";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0.08em";
    keepClear = opts.obstacles?.() ?? [];
    ctx.setLineDash([2, 5]);
    ctx.strokeStyle = ink.border;
    ctx.globalAlpha = compact() ? 0 : settle;
    ctx.beginPath();
    for (const [ax, ay] of [
      [1, 0],
      [0, 1],
    ]) {
      project(-ax * bezelR, -ay * bezelR, 0);
      ctx.moveTo(px, py);
      project(ax * bezelR, ay * bezelR, 0);
      ctx.lineTo(px, py);
    }
    // The pole: a short axis standing on the plane, so a tilt reads as depth.
    project(0, 0, -E * 0.3);
    ctx.moveTo(px, py);
    project(0, 0, E * 0.3);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);

    // The dust belt, turning slowly just inside the degree ring.
    ctx.fillStyle = ink.muted;
    const beltTurn = (TAU * (sim % beltPeriod)) / beltPeriod;
    for (let k = 0; k < (compact() ? 0 : belt.length); k += 5) {
      const a = belt[k + 1] + beltTurn;
      project(belt[k] * Math.cos(a), belt[k] * Math.sin(a), belt[k + 2]);
      ctx.globalAlpha =
        settle * belt[k + 4] * clamp((D * 1.3 - pz) / (D * 0.6), 0.2, 1) * (lightTheme ? 0.7 : 1);
      const size = belt[k + 3];
      ctx.fillRect(px - size / 2, py - size / 2, size, size);
    }

    if (placeholder) {
      ctx.setLineDash([3, 6]);
      ctx.strokeStyle = ink.strong;
      ctx.globalAlpha = settle;
      ctx.beginPath();
      for (let k = 0; k <= ORBIT_SEGMENTS; k++) {
        project(placeholder[k * 3], placeholder[k * 3 + 1], placeholder[k * 3 + 2]);
        if (k) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Orbits. Each one is drawn by its own body on arrival, brighter where it is nearer.
    const pops: number[] = [];
    scene.bodies.forEach((b, i) => {
      const drawn = started ? easeInOut(clamp((t - 0.12 * i) / 1.4, 0, 1)) : 0;
      const pop = started ? clamp(easeOutBack(clamp((t - 0.2 - 0.12 * i) / 0.55, 0, 1)), 0, 1.2) : 0;
      pops[i] = pop;
      if (drawn <= 0) return;
      const isActive = i === activeIndex;
      const dim = anyActive && !isActive ? 0.3 : 1;
      const pts = orbits[i];
      const a0 = ((angles[i] % TAU) + TAU) % TAU;
      ctx.strokeStyle = isActive ? ink.text : ink.strong;
      ctx.lineWidth = 1;
      project(pts[0], pts[1], pts[2]);
      let lx = px;
      let ly = py;
      for (let k = 1; k <= ORBIT_SEGMENTS; k++) {
        project(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]);
        const behind = (a0 - (k / ORBIT_SEGMENTS) * TAU + TAU * 2) % TAU;
        if (behind <= TAU * drawn) {
          const near = clamp((D + b.r - pz) / (2 * b.r), 0, 1);
          ctx.globalAlpha = dim * (isActive ? lerp(0.5, 1, near) : lerp(0.28, 0.85, near));
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
        lx = px;
        ly = py;
      }
      // The trail: the stretch of orbit the body has just covered, in its own colour.
      if (scene.trail > 0) {
        ctx.strokeStyle = home ? lit[i] : ink.centre;
        ctx.lineWidth = 1.5;
        const span = Math.min(scene.trail, TAU * drawn);
        onOrbit(b.r, angles[i], b.incl, b.node, v);
        project(v[0], v[1], v[2]);
        lx = px;
        ly = py;
        for (let k = 1; k <= TRAIL_SEGMENTS; k++) {
          onOrbit(b.r, angles[i] - (k / TRAIL_SEGMENTS) * span, b.incl, b.node, v);
          project(v[0], v[1], v[2]);
          ctx.globalAlpha = dim * Math.pow(1 - k / (TRAIL_SEGMENTS + 1), 1.6);
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(px, py);
          ctx.stroke();
          lx = px;
          ly = py;
        }
      }
      // Moon orbits around this body.
      ctx.lineWidth = 1;
      ctx.strokeStyle = isActive ? ink.muted : ink.strong;
      ctx.globalAlpha = dim * Math.min(pop, 1) * (isActive ? 0.8 : 0.3);
      for (const mo of moonOrbits[i]) {
        ctx.beginPath();
        for (let k = 0; k <= MOON_SEGMENTS; k++) {
          project(world[i][0] + mo[k * 3], world[i][1] + mo[k * 3 + 1], world[i][2] + mo[k * 3 + 2]);
          if (k) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
    });

    // Bodies, far to near.
    const sprites: { z: number; paint: () => void }[] = [];
    const origin: Vec = [0, 0, 0];

    project(0, 0, 0);
    {
      const x = px;
      const y = py;
      const z = pz;
      const r = Math.max(scene.centre.size * ps, 2.5);
      screen.set("centre", { x, y, r });
      if (scene.centre.href)
        hits.push({
          id: "centre",
          kind: "centre",
          href: scene.centre.href,
          label: scene.centre.label ?? "",
          x,
          y,
          r,
        });
      sprites.push({
        z,
        paint: () => {
          if (scene.centre.kind === "sun") {
            ctx.globalAlpha = 1;
            ctx.fillStyle = ink.centre;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = ink.centre;
            ctx.lineWidth = 1;
            const on = hovered?.kind === "centre";
            for (const [gap, a] of [
              [4, on ? 0.9 : 0.5],
              [9, on ? 0.5 : 0.2],
            ]) {
              ctx.globalAlpha = a;
              ctx.beginPath();
              ctx.arc(x, y, r + gap, 0, TAU);
              ctx.stroke();
            }
          } else {
            if (scene.centre.ring) ringHalf(origin, scene.centre.size, z, false, ink.centre, 1);
            ctx.globalAlpha = 1;
            sphere(x, y, r, origin, HUB_LIGHT, ink.centre, ink.centreDark);
            if (r > 14) latitudes(origin, scene.centre.size, 0.5);
            if (scene.centre.ring) ringHalf(origin, scene.centre.size, z, true, ink.centre, 1);
          }
        },
      });
    }

    scene.bodies.forEach((b, i) => {
      const pop = pops[i];
      if (pop <= 0) return;
      const p = world[i];
      const isActive = i === activeIndex;
      const dim = anyActive && !isActive ? 0.35 : 1;
      project(p[0], p[1], p[2]);
      const x = px;
      const y = py;
      const z = pz;
      const r = Math.max(b.size * ps, home ? 3 : 2.5) * pop;
      screen.set(b.id, { x, y, r });
      hits.push({ id: b.id, kind: "body", href: b.href, label: `${b.number} ${b.name}`, x, y, r });
      const day = home ? lit[i] : ink.text;
      const night = home ? dark[i] : ink.faint;
      sprites.push({
        z,
        paint: () => {
          if (b.ring) ringHalf(p, b.size * pop, z, false, lit[i], dim);
          ctx.globalAlpha = dim;
          sphere(x, y, r, p, lightAt(p), day, night);
          if (r > 14) latitudes(p, b.size * pop, dim * clamp((r - 14) / 10, 0, 0.5));
          if (b.ring) ringHalf(p, b.size * pop, z, true, lit[i], dim);
          if (isActive || hovered?.id === b.id) {
            reticle(x, y, r + (b.ring ? b.size * ps * 1.1 : 0) + 8, ink.text);
          }
        },
      });
      b.moons.forEach((m) => {
        const a = m.phase + (TAU * (sim % m.period)) / m.period;
        onOrbit(m.r, a, m.incl, m.node, v);
        const mp: Vec = [p[0] + v[0], p[1] + v[1], p[2] + v[2]];
        project(mp[0], mp[1], mp[2]);
        const mx = px;
        const my = py;
        const mr = Math.max(m.size * ps, 1.4) * Math.min(pop, 1);
        const on = hovered?.id === m.id;
        hits.push({
          id: m.id,
          kind: "moon",
          parent: b.id,
          href: m.href,
          label: m.title,
          x: mx,
          y: my,
          r: mr,
        });
        sprites.push({
          z: pz,
          paint: () => {
            ctx.globalAlpha = dim * (isActive || on ? 1 : 0.75);
            const tone = isActive || on ? ink.text : ink.muted;
            if (mr > 3) {
              // Close up (during a fly-in) a moon is a small world with its own day and night.
              sphere(mx, my, mr, mp, lightAt(mp), tone, ink.strong);
            } else {
              ctx.fillStyle = tone;
              ctx.beginPath();
              ctx.arc(mx, my, on ? mr + 1 : mr, 0, TAU);
              ctx.fill();
            }
            if (on) {
              ctx.strokeStyle = ink.text;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(mx, my, mr + 5, 0, TAU);
              ctx.stroke();
            }
          },
        });
      });
    });

    sprites.sort((a, b) => b.z - a.z);
    for (const s of sprites) s.paint();

    // Labels, always on top and always upright. See placeLabels().
    ctx.font = `500 ${home ? 10 : 10.5}px ${mono}`;
    placeLabels(pops, anyActive);
    ctx.globalAlpha = 1;

    opts.onFrame?.();
    opts.onView?.(Math.round(cam.pitch * DEG), ((Math.round(cam.yaw * DEG) % 360) + 360) % 360);
  }

  // ---- Loop ------------------------------------------------------------------------------------
  let visible = true;
  let raf = 0;
  let last = performance.now();

  const running = () => visible && !document.hidden && (!still() || dragging || !!fly);

  function frame(now: number) {
    raf = 0;
    const isStill = still();
    const dt = isStill && !fly ? 0 : Math.min(0.05, (now - last) / 1000);
    frameDt = dt;
    last = now;
    if (isStill) enterT = 99;
    step(dt, now, isStill && !fly);
    draw();
    if (running()) raf = requestAnimationFrame(frame);
  }

  /** Ask for a frame. While the loop runs this is a no-op; when standing still it draws once. */
  function invalidate() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    w = rect.width;
    h = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    invalidate();
  }

  // ---- Pointer ------------------------------------------------------------------------------------
  function pick(x: number, y: number, slack: number): Hit | null {
    let best: Hit | null = null;
    let bestD = Infinity;
    for (const hit of hits) {
      const d = Math.hypot(hit.x - x, hit.y - y) - hit.r;
      // Moons are small: prefer them slightly so a planet's hit area does not swallow them.
      const score = d - (hit.kind === "moon" ? 4 : 0);
      if (d <= slack && score < bestD) {
        best = hit;
        bestD = score;
      }
    }
    return best;
  }

  function setHover(next: Hit | null) {
    if (next?.id === hovered?.id) {
      hovered = next;
      return;
    }
    hovered = next;
    canvas.style.cursor = next ? "pointer" : "";
    opts.onHover?.(next);
    invalidate();
  }

  let downX = 0;
  let downY = 0;
  let moved = false;
  let down = false;
  const local = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || fly) return;
    down = true;
    moved = false;
    [downX, downY] = [e.clientX, e.clientY];
    if (e.pointerType === "mouse") canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    if (down && scene.drag) {
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
        dragging = true;
        canvas.dataset.dragging = "";
        setHover(null);
      }
      if (moved) {
        user.yaw -= e.movementX * 0.006;
        if (e.pointerType === "mouse") user.pitch = clamp(user.pitch + e.movementY * 0.005, 0.3, 1.5);
        invalidate();
        return;
      }
    }
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    pointerInside = true;
    if (fine && !still()) {
      par.x = -(x / w - 0.5) * 2 * scene.parallax;
      par.y = (y / h - 0.5) * 2 * scene.parallax;
    }
    if (!fly) setHover(pick(x, y, 10));
  });

  const release = (e: PointerEvent) => {
    const wasDrag = moved;
    down = false;
    moved = false;
    dragging = false;
    delete canvas.dataset.dragging;
    if (e.type !== "pointerup" || wasDrag || fly) return;
    const [x, y] = local(e);
    const hit = pick(x, y, e.pointerType === "mouse" ? 10 : 22);
    if (hit) opts.onSelect?.(hit, e);
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => {
    pointerInside = false;
    par.x = par.y = 0;
    if (!down) setHover(null);
  });
  canvas.addEventListener("dblclick", () => api.reset());

  // ---- Lifecycle -------------------------------------------------------------------------------------
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  }).observe(canvas);
  document.addEventListener("visibilitychange", invalidate);
  reduce.addEventListener("change", invalidate);
  window.addEventListener("motionchange", invalidate);
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(() => {
    recolour();
    invalidate();
  }).observe(html, { attributes: true, attributeFilter: ["data-theme"] });
  document.fonts?.ready.then(() => {
    recolour();
    invalidate();
  });

  const indexOf = (id: string | null) => scene.bodies.findIndex((b) => b.id === id);

  const api: Orrery = {
    setActive(id, lean = false) {
      activeIndex = id === null ? -1 : indexOf(id);
      focus = lean && !still();
      invalidate();
    },
    begin(from) {
      if (started) return;
      started = true;
      if (from === "close") {
        cam.zoom = 3.4;
        cam.pitch = scene.pitch;
        cam.yaw = scene.yaw + 0.5;
      }
      invalidate();
    },
    flyTo(id, ms, done) {
      // "centre" flies into the sun (index -1), anything else into that body.
      const index = id === "centre" ? -1 : indexOf(id);
      if ((index < 0 && id !== "centre") || still()) return done();
      fly = {
        index,
        t0: performance.now(),
        ms,
        from: [cam.tx, cam.ty, cam.tz],
        zoom: cam.zoom,
        done,
        fired: false,
      };
      setHover(null);
      invalidate();
    },
    position: (id) => screen.get(id) ?? null,
    labelBoxes: () => [...labelState.values()].filter((st) => st.box && st.alpha > 0.3).map((st) => st.box!),
    colourOf: (id) =>
      id === "centre" ? ink.centre : ((home ? lit : lit.map(() => ink.text))[indexOf(id)] ?? ink.text),
    reset() {
      fly = null;
      user.yaw = scene.yaw;
      user.pitch = scene.pitch;
      invalidate();
    },
  };

  recolour();
  resize();
  return api;
}
