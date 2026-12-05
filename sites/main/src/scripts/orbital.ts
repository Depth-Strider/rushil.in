/*
  Orbital index behaviour.

  - Calm by default: the outer orbit takes `data-period-outer` seconds; inner ones are
    faster in the true Kepler ratio (period ∝ radius^1.5, worked out at build time).
  - Time slows near the pointer: entering the plate eases the system to a stop, so a
    body is never moving away as you reach for it.
  - Linked highlighting between list rows and bodies, with a hairline leader line.
  - Reduced motion: bodies stay at today's positions; highlighting still works.
*/

const SIZE = 600;
const C = SIZE / 2;
const TAU = Math.PI * 2;

// Sizes in screen pixels; converted to SVG units as the plate resizes.
const PX = { body: 5, halo: 11, hit: 22, sun: 4, font: 11, gap: 6 };

interface Body {
  id: string;
  el: SVGGElement;
  r: number;
  period: number;
  phase: number;
  system: SVGGElement;
  row: HTMLElement | null;
}

export function initOrbital(root: HTMLElement) {
  const plate = root.querySelector<HTMLElement>("[data-plate]")!;
  const svg = root.querySelector<SVGSVGElement>("[data-plate-svg]")!;
  const leader = root.querySelector<SVGSVGElement>("[data-leader]")!;
  const line = leader.querySelector<SVGLineElement>("[data-leader-line]")!;
  const pauseMs = Number(root.dataset.pauseMs ?? 400);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const bodies: Body[] = [...svg.querySelectorAll<SVGAElement>("[data-body]")].map((a) => ({
    id: a.dataset.body!,
    el: a.querySelector<SVGGElement>(".body")!,
    r: Number(a.dataset.r),
    period: Number(a.dataset.period),
    phase: Number(a.dataset.phase),
    system: a.closest<SVGGElement>(".system")!,
    row: root.querySelector<HTMLElement>(`[data-row="${a.dataset.body}"]`),
  }));

  // ---- Positions -------------------------------------------------------------
  let simTime = Date.now() / 1000; // "today's positions"
  let rate = 1;
  let targetRate = 1;

  function place() {
    for (const b of bodies) {
      const a = b.phase + (TAU * (simTime % b.period)) / b.period;
      const x = C + b.r * Math.cos(a);
      const y = C - b.r * Math.sin(a);
      b.el.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    }
  }

  // ---- Keep dots and labels a constant on-screen size ----------------------------
  let leaderOn = false;
  function resize() {
    const rect = plate.getBoundingClientRect();
    const scale = Math.max(rect.width, rect.height) / SIZE || 1;
    const u = (px: number) => (px / scale).toFixed(2);
    svg.querySelectorAll(".dot-body").forEach((c) => c.setAttribute("r", u(PX.body)));
    svg.querySelectorAll(".halo").forEach((c) => c.setAttribute("r", u(PX.halo)));
    svg.querySelectorAll(".hit").forEach((c) => c.setAttribute("r", u(PX.hit)));
    svg.querySelector(".sun")?.setAttribute("r", u(PX.sun));
    svg.querySelectorAll<SVGTextElement>(".orbit-number").forEach((t) => {
      const r = Number(t.closest(".system")!.querySelector("circle.orbit")!.getAttribute("r"));
      t.setAttribute("font-size", u(PX.font));
      t.setAttribute("x", (C + PX.gap / scale).toFixed(2));
      t.setAttribute("y", (C - r - PX.gap / scale).toFixed(2));
    });
    leaderOn = getComputedStyle(leader).display !== "none";
    drawLeader();
  }

  // ---- Linked highlighting ------------------------------------------------------
  let active: Body | null = null;

  function setActive(id: string | null) {
    active = bodies.find((b) => b.id === id) ?? null;
    if (active) root.dataset.active = active.id;
    else delete root.dataset.active;
    for (const b of bodies) {
      const on = b === active;
      b.system.classList.toggle("is-active", on);
      b.row?.classList.toggle("is-active", on);
    }
    drawLeader();
  }

  function drawLeader() {
    if (!active || !active.row || !leaderOn) {
      line.style.display = "none";
      return;
    }
    const box = root.getBoundingClientRect();
    const row = active.row.getBoundingClientRect();
    const dot = active.el.querySelector(".dot-body")!.getBoundingClientRect();
    const x1 = row.right + 12 - box.left;
    const y1 = row.top + row.height / 2 - box.top;
    const x2 = dot.left + dot.width / 2 - box.left;
    const y2 = dot.top + dot.height / 2 - box.top;
    // Stop the line on the halo around the body, so it meets the ring exactly.
    const len = Math.hypot(x2 - x1, y2 - y1);
    const k = len > 0 ? Math.max(0, len - PX.halo) / len : 0;
    line.setAttribute("x1", x1.toFixed(1));
    line.setAttribute("y1", y1.toFixed(1));
    line.setAttribute("x2", (x1 + (x2 - x1) * k).toFixed(1));
    line.setAttribute("y2", (y1 + (y2 - y1) * k).toFixed(1));
    line.style.display = "";
  }

  for (const b of bodies) {
    const row = b.row;
    if (row) {
      row.addEventListener("pointerenter", () => setActive(b.id));
      row.addEventListener("pointerleave", () => setActive(null));
      row.addEventListener("focus", () => setActive(b.id));
      row.addEventListener("blur", () => setActive(null));
    }
    const link = b.el.closest("a")!;
    link.addEventListener("pointerenter", () => setActive(b.id));
    link.addEventListener("pointerleave", () => setActive(null));
  }

  // ---- Time slows near the pointer ---------------------------------------------------
  plate.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse" || e.pointerType === "pen") targetRate = 0;
  });
  plate.addEventListener("pointerleave", () => (targetRate = 1));

  // ---- Loop -----------------------------------------------------------------------
  let visible = true;
  let last = performance.now();
  let frame = 0;

  function tick(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Ease the rate: about 98% of the way to the target within pauseMs.
    rate += (targetRate - rate) * (1 - Math.exp(-dt / (pauseMs / 4000)));
    simTime += dt * rate;
    place();
    if (active) drawLeader();
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    if (reduce.matches || !visible || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }).observe(plate);
  document.addEventListener("visibilitychange", start);
  reduce.addEventListener("change", start);
  new ResizeObserver(resize).observe(plate);
  window.addEventListener("resize", drawLeader);

  place();
  resize();
  start();
}
