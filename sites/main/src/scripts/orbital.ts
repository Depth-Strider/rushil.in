/*
  Home orrery behaviour: connects the canvas renderer (orrery.ts) to the page.

  - Linked highlighting: a list row lights its planet and the camera leans towards it;
    a planet (or one of its moons) lights its row. A hairline joins row and planet.
  - The instrument lettering shows the lit planet's period, radius and latest moon,
    and the live tilt and bearing of the view.
  - Selecting a planet flies into it, then opens its hub. A moon opens its entry,
    the sun opens About.
  - The entrance waits for the loading intro ("intro:done") when one is playing.
  - Reduced motion, or the footer's "Pause motion": everything stands still at today's
    positions; highlighting and links still work.
*/
import { initReveals } from "@design/scripts/motion";
import { createOrrery } from "./orrery";
import type { SceneSpec, Target } from "./orrery";

const HALO = 12;

/** Open a link the way the visitor asked: same tab, or a new one with Ctrl / Cmd. */
export function open(href: string, e?: { metaKey: boolean; ctrlKey: boolean }) {
  if (e?.metaKey || e?.ctrlKey) window.open(href, "_blank", "noopener");
  else window.location.href = href;
}

export function initOrbital(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-orrery]")!;
  const stage = root.querySelector<HTMLElement>("[data-stage]")!;
  const scene = JSON.parse(root.querySelector("[data-scene]")!.textContent!) as SceneSpec;
  const leader = root.querySelector<SVGSVGElement>("[data-leader]")!;
  const line = leader.querySelector<SVGLineElement>("[data-leader-line]")!;
  const pitchOut = root.querySelector<HTMLElement>("[data-view-pitch]");
  const yawOut = root.querySelector<HTMLElement>("[data-view-yaw]");

  const parts = scene.bodies.map((b) => ({
    id: b.id,
    href: b.href,
    row: root.querySelector<HTMLElement>(`[data-row="${b.id}"]`),
    readout: root.querySelector<HTMLElement>(`[data-readout-for="${b.id}"]`),
    fallback: root.querySelector<SVGGElement>(`.system[data-orbit="${b.id}"]`),
  }));

  let activeId: string | null = null;
  let rowId: string | null = null; // the row under the pointer or holding focus

  const orrery = createOrrery(canvas, scene, {
    stage() {
      const c = canvas.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      return { x: s.left - c.left, y: s.top - c.top, w: s.width, h: s.height };
    },
    scrollProgress() {
      const r = root.getBoundingClientRect();
      return -r.top / (r.height * 0.85);
    },
    onHover(target) {
      // The cursor label (design/scripts/motion.ts) reads data-cursor from the canvas.
      if (target) canvas.dataset.cursor = `${target.label} →`;
      else delete canvas.dataset.cursor;
      const id = target?.kind === "body" ? target.id : target?.kind === "moon" ? target.parent! : null;
      show(id ?? rowId, id === null && rowId !== null);
    },
    onSelect(target: Target, e) {
      if (!target.href) return;
      const href = target.href;
      if (target.kind !== "body" || e.metaKey || e.ctrlKey) return open(href, e);
      try {
        sessionStorage.setItem("orbit-from", target.id);
      } catch {
        /* private mode: the hub simply plays its normal entrance */
      }
      root.classList.add("is-flying");
      orrery.flyTo(target.id, () => open(href));
    },
    onFrame: drawLeader,
    onView(pitch, yaw) {
      const p = String(pitch).padStart(2, "0");
      const y = String(yaw).padStart(3, "0");
      if (pitchOut && pitchOut.textContent !== p) pitchOut.textContent = p;
      if (yawOut && yawOut.textContent !== y) yawOut.textContent = y;
    },
  });
  root.dataset.engine = "on";
  // For the end-to-end tests: lets a test ask where a body is on screen.
  (root as HTMLElement & { orrery?: typeof orrery }).orrery = orrery;

  // ---- Linked highlighting ------------------------------------------------------
  function show(id: string | null, lean: boolean) {
    activeId = id;
    if (id) root.dataset.active = id;
    else delete root.dataset.active;
    for (const p of parts) {
      const on = p.id === id;
      p.row?.classList.toggle("is-active", on);
      p.readout?.classList.toggle("is-active", on);
      p.fallback?.classList.toggle("is-active", on);
    }
    orrery.setActive(id, lean);
    drawLeader();
  }

  function drawLeader() {
    const part = parts.find((p) => p.id === activeId);
    const at = part ? orrery.position(part.id) : null;
    if (!part?.row || !at || rowId !== part.id || getComputedStyle(leader).display === "none") {
      line.style.display = "none";
      return;
    }
    const box = root.getBoundingClientRect();
    const row = part.row.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    const x1 = row.right + 12 - box.left;
    const y1 = row.top + row.height / 2 - box.top;
    const x2 = c.left + at.x - box.left;
    const y2 = c.top + at.y - box.top;
    // Stop the line on the ring around the planet, so it meets the ring exactly.
    const len = Math.hypot(x2 - x1, y2 - y1);
    const k = len > 0 ? Math.max(0, len - at.r - HALO) / len : 0;
    line.setAttribute("x1", x1.toFixed(1));
    line.setAttribute("y1", y1.toFixed(1));
    line.setAttribute("x2", (x1 + (x2 - x1) * k).toFixed(1));
    line.setAttribute("y2", (y1 + (y2 - y1) * k).toFixed(1));
    line.style.display = "";
  }

  for (const p of parts) {
    if (!p.row) continue;
    const on = () => {
      rowId = p.id;
      show(p.id, true);
    };
    const off = () => {
      if (rowId === p.id) rowId = null;
      if (activeId === p.id) show(null, false);
    };
    p.row.addEventListener("pointerenter", on);
    p.row.addEventListener("pointerleave", off);
    p.row.addEventListener("focus", on);
    p.row.addEventListener("blur", off);
  }
  window.addEventListener("resize", drawLeader);

  // Coming back with the browser's back button: undo the fly-in.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    root.classList.remove("is-flying");
    orrery.reset();
  });

  // ---- Entrance: after the loading intro (if one is playing) has lifted -------------
  const name = root.querySelector<HTMLElement>("[data-split-manual]");
  initReveals(root);
  const enter = () => {
    orrery.begin();
    requestAnimationFrame(() => name?.classList.add("is-in"));
  };
  if (document.documentElement.dataset.intro === "playing") {
    window.addEventListener("intro:done", enter, { once: true });
  } else {
    enter();
  }
}
