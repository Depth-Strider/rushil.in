/*
  Hub system behaviour: one discipline's planet with a moon per entry.

  - A moon opens its entry. Pointing at (or tabbing to) an entry link elsewhere on the
    page lights its moon; pointing at a moon marks its link with data-moon-active.
  - Arriving from the home page's fly-in, the page opens in the planet's colour, which
    shrinks back into the planet as the view pulls back from it (see transition.ts).
*/
import { createOrrery } from "./orrery";
import type { SceneSpec } from "./orrery";
import { open } from "./orbital";
import { clearIris, irisIn, takeHandoff } from "./transition";

/** How long the colour takes to shrink back into the planet, in milliseconds. */
const ARRIVAL_MS = 1200;

export function initSystem(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-orrery]")!;
  const scene = JSON.parse(root.querySelector("[data-scene]")!.textContent!) as SceneSpec;
  const pitchOut = root.querySelector<HTMLElement>("[data-view-pitch]");
  const yawOut = root.querySelector<HTMLElement>("[data-view-yaw]");

  // The entry links on the page that match a moon (the list below the heading).
  const links = new Map<string, HTMLAnchorElement[]>();
  for (const b of scene.bodies) {
    const found = [...document.querySelectorAll<HTMLAnchorElement>(`main a[href="${CSS.escape(b.href)}"]`)];
    links.set(b.id, found);
  }
  let fromList: string | null = null;

  const mark = (id: string | null) => {
    for (const [key, list] of links) list.forEach((a) => a.toggleAttribute("data-moon-active", key === id));
  };

  const orrery = createOrrery(canvas, scene, {
    onHover(target) {
      if (target) canvas.dataset.cursor = `${target.label} →`;
      else delete canvas.dataset.cursor;
      mark(target?.id ?? null);
      orrery.setActive(target?.id ?? fromList);
    },
    onSelect(target, e) {
      if (target.href) open(target.href, e);
    },
    onView(pitch, yaw) {
      const p = String(pitch).padStart(2, "0");
      const y = String(yaw).padStart(3, "0");
      if (pitchOut && pitchOut.textContent !== p) pitchOut.textContent = p;
      if (yawOut && yawOut.textContent !== y) yawOut.textContent = y;
    },
  });

  root.dataset.engine = "on";
  (root as HTMLElement & { orrery?: typeof orrery }).orrery = orrery;

  for (const [id, list] of links) {
    for (const a of list) {
      const on = () => orrery.setActive((fromList = id));
      const off = () => {
        if (fromList === id) orrery.setActive((fromList = null));
      };
      a.addEventListener("pointerenter", on);
      a.addEventListener("pointerleave", off);
      a.addEventListener("focus", on);
      a.addEventListener("blur", off);
    }
  }

  // ---- Arriving from the home page's fly-in -------------------------------------------
  const id = root.dataset.id!;
  const handoff = takeHandoff(id);
  orrery.begin(handoff ? "close" : undefined);
  const html = document.documentElement;
  if (handoff) {
    const c = () => canvas.getBoundingClientRect();
    const track = () => {
      const at = orrery.position("centre");
      return at ? { x: c().left + at.x, y: c().top + at.y, r: at.r } : null;
    };
    // The page opened covered in the planet's colour (OrbitArrival.astro); the disc
    // takes over from that cover in the same frame, then shrinks into the planet.
    irisIn(handoff.colour, handoff.label, track, ARRIVAL_MS, () => delete html.dataset.orbitEntering);
  } else {
    delete html.dataset.orbitArrive;
    delete html.dataset.orbitEntering;
  }

  window.addEventListener("pageshow", (e) => {
    if (e.persisted) clearIris();
  });
}
