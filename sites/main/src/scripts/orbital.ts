/*
  Orbital index behaviour.

  - Calm by default: the outer planet takes `outerPeriodSeconds` (home.json) per
    revolution; inner ones are faster in the true Kepler ratio. Moons circle their
    planets, one moon per entry.
  - Time slows near the pointer: entering the plate eases the system to a stop, so a
    body is never moving away as you reach for it.
  - Linked highlighting between list rows and planets, a hairline leader line, and a
    readout naming what you point at.
  - Clicking a planet zooms the plate into it before the hub page opens.
  - Reduced motion: bodies stay at today's positions; highlighting still works.
*/
import { initReveals } from "@design/scripts/motion";

const SIZE = 600;
const C = SIZE / 2;
const TAU = Math.PI * 2;

// Sizes in screen pixels; converted to SVG units as the plate resizes.
const PX = { planet: 6, halo: 12, hit: 22, sun: 5, sunHit: 22, moon: 2.25, moonHit: 9, font: 11, gap: 6 };

interface Moon {
  el: SVGGElement;
  rPx: number;
  period: number;
  phase: number;
}
interface Planet {
  id: string;
  el: SVGGElement;
  r: number;
  period: number;
  phase: number;
  system: SVGGElement;
  row: HTMLElement | null;
  readout: HTMLElement | null;
  link: SVGAElement;
  moons: Moon[];
}

const reduce = matchMedia("(prefers-reduced-motion: reduce)");

export function initOrbital(root: HTMLElement) {
  const plate = root.querySelector<HTMLElement>("[data-plate]")!;
  const svg = root.querySelector<SVGSVGElement>("[data-plate-svg]")!;
  const leader = root.querySelector<SVGSVGElement>("[data-leader]")!;
  const line = leader.querySelector<SVGLineElement>("[data-leader-line]")!;
  const pauseMs = Number(root.dataset.pauseMs ?? 400);

  const planets: Planet[] = [...svg.querySelectorAll<SVGGElement>("[data-body]")].map((el) => ({
    id: el.dataset.body!,
    el,
    r: Number(el.dataset.r),
    period: Number(el.dataset.period),
    phase: Number(el.dataset.phase),
    system: el.closest<SVGGElement>(".system")!,
    row: root.querySelector<HTMLElement>(`[data-row="${el.dataset.body}"]`),
    readout: root.querySelector<HTMLElement>(`[data-readout-for="${el.dataset.body}"]`),
    link: el.querySelector<SVGAElement>("[data-planet]")!,
    moons: [...el.querySelectorAll<SVGGElement>("[data-moon]")].map((m) => ({
      el: m,
      rPx: Number(m.dataset.r),
      period: Number(m.dataset.period),
      phase: Number(m.dataset.phase),
    })),
  }));

  // ---- Positions -------------------------------------------------------------
  let simTime = Date.now() / 1000; // "today's positions"
  let rate = 1;
  let targetRate = 1;
  let scale = 1;

  function place() {
    for (const p of planets) {
      const a = p.phase + (TAU * (simTime % p.period)) / p.period;
      p.el.setAttribute(
        "transform",
        `translate(${(C + p.r * Math.cos(a)).toFixed(2)} ${(C - p.r * Math.sin(a)).toFixed(2)})`,
      );
      for (const m of p.moons) {
        const b = m.phase + (TAU * (simTime % m.period)) / m.period;
        const r = m.rPx / scale;
        m.el.setAttribute(
          "transform",
          `translate(${(r * Math.cos(b)).toFixed(2)} ${(-r * Math.sin(b)).toFixed(2)})`,
        );
      }
    }
  }

  // ---- Keep dots, rings and labels a constant on-screen size ---------------------
  let leaderOn = false;
  function resize() {
    const rect = plate.getBoundingClientRect();
    scale = Math.max(rect.width, rect.height) / SIZE || 1;
    const u = (px: number) => (px / scale).toFixed(2);
    const set = (sel: string, px: number) =>
      svg.querySelectorAll(sel).forEach((c) => c.setAttribute("r", u(px)));
    set(".planet", PX.planet);
    set(".halo", PX.halo);
    set(".hit", PX.hit);
    set(".sun", PX.sun);
    set(".sun-hit", PX.sunHit);
    set(".moon-dot", PX.moon);
    set(".moon-hit", PX.moonHit);
    svg
      .querySelectorAll<SVGCircleElement>("[data-moon-orbit]")
      .forEach((c) => c.setAttribute("r", u(Number(c.dataset.moonOrbit))));
    svg.querySelectorAll<SVGTextElement>(".orbit-number").forEach((t) => {
      const r = Number(t.closest(".system")!.querySelector("circle.orbit")!.getAttribute("r"));
      t.setAttribute("font-size", u(PX.font));
      t.setAttribute("x", (C + PX.gap / scale).toFixed(2));
      t.setAttribute("y", (C - r - PX.gap / scale).toFixed(2));
    });
    leaderOn = getComputedStyle(leader).display !== "none";
    place();
    drawLeader();
  }

  // ---- Linked highlighting ------------------------------------------------------
  let active: Planet | null = null;

  function setActive(id: string | null) {
    active = planets.find((p) => p.id === id) ?? null;
    if (active) root.dataset.active = active.id;
    else delete root.dataset.active;
    for (const p of planets) {
      const on = p === active;
      p.system.classList.toggle("is-active", on);
      p.row?.classList.toggle("is-active", on);
      p.readout?.classList.toggle("is-active", on);
    }
    drawLeader();
  }

  function drawLeader() {
    if (!active || !active.row || !leaderOn || !active.row.matches(":hover, :focus-visible")) {
      line.style.display = "none";
      return;
    }
    const box = root.getBoundingClientRect();
    const row = active.row.getBoundingClientRect();
    const dot = active.el.querySelector(".planet")!.getBoundingClientRect();
    const x1 = row.right + 12 - box.left;
    const y1 = row.top + row.height / 2 - box.top;
    const x2 = dot.left + dot.width / 2 - box.left;
    const y2 = dot.top + dot.height / 2 - box.top;
    // Stop the line on the halo around the planet, so it meets the ring exactly.
    const len = Math.hypot(x2 - x1, y2 - y1);
    const k = len > 0 ? Math.max(0, len - PX.halo) / len : 0;
    line.setAttribute("x1", x1.toFixed(1));
    line.setAttribute("y1", y1.toFixed(1));
    line.setAttribute("x2", (x1 + (x2 - x1) * k).toFixed(1));
    line.setAttribute("y2", (y1 + (y2 - y1) * k).toFixed(1));
    line.style.display = "";
  }

  for (const p of planets) {
    const row = p.row;
    if (row) {
      row.addEventListener("pointerenter", () => setActive(p.id));
      row.addEventListener("pointerleave", () => setActive(null));
      row.addEventListener("focus", () => setActive(p.id));
      row.addEventListener("blur", () => setActive(null));
    }
    // Hovering a planet or any of its moons lights the whole system.
    p.el.addEventListener("pointerenter", () => setActive(p.id));
    p.el.addEventListener("pointerleave", () => setActive(null));

    // Zoom into the planet, then open its hub.
    p.link.addEventListener("click", (e) => {
      if (reduce.matches || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      zoomTo(p, p.link.getAttribute("href")!);
    });
  }

  function zoomTo(p: Planet, href: string) {
    targetRate = 0;
    rate = 0;
    const m = p.el.transform.baseVal.consolidate()?.matrix;
    const px = m?.e ?? C;
    const py = m?.f ?? C;
    const end = SIZE / 7;
    const start = performance.now();
    const dur = 650;
    root.classList.add("is-zooming");
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const w = SIZE + (end - SIZE) * e;
      const x = 0 + (px - end / 2) * e;
      const y = 0 + (py - end / 2) * e;
      svg.setAttribute("viewBox", `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${w.toFixed(2)}`);
      if (t < 1) requestAnimationFrame(step);
      else window.location.href = href;
    };
    requestAnimationFrame(step);
  }

  // Coming back with the browser's back button: reset the zoom.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    svg.setAttribute("viewBox", `0 0 ${SIZE} ${SIZE}`);
    root.classList.remove("is-zooming");
    targetRate = 1;
    resize();
  });

  // ---- Time slows near the pointer; a little parallax for depth --------------------
  plate.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse" || e.pointerType === "pen") targetRate = 0;
  });
  plate.addEventListener("pointerleave", () => (targetRate = 1));

  if (!reduce.matches && matchMedia("(pointer: fine)").matches) {
    root.addEventListener("pointermove", (e) => {
      const r = root.getBoundingClientRect();
      const dx = (e.clientX - r.left) / r.width - 0.5;
      const dy = (e.clientY - r.top) / r.height - 0.5;
      svg.style.translate = `${(-dx * 10).toFixed(1)}px ${(-dy * 10).toFixed(1)}px`;
    });
  }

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
    if (
      reduce.matches ||
      !visible ||
      document.hidden ||
      document.documentElement.classList.contains("motion-off")
    )
      return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }).observe(plate);
  document.addEventListener("visibilitychange", start);
  reduce.addEventListener("change", start);
  window.addEventListener("motionchange", start);
  new ResizeObserver(resize).observe(plate);
  window.addEventListener("resize", drawLeader);

  resize();
  start();

  // ---- The name rises once the intro (if any) has finished ---------------------------
  const name = root.querySelector<HTMLElement>("[data-split-manual]");
  initReveals(root);
  const revealName = () => requestAnimationFrame(() => name?.classList.add("is-in"));
  if (document.documentElement.dataset.intro === "playing") {
    window.addEventListener("intro:done", revealName, { once: true });
  } else {
    revealName();
  }
}
