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
import {
  clearIris,
  irisIn,
  motionAllowed,
  prefetch,
  remember,
  scopeOut,
  skipViewTransition,
  takeHandoff,
} from "./transition";

/** How long the colour takes to shrink back into the planet, in milliseconds. */
const ARRIVAL_MS = 1200;
/** How long the flight to a moon and the eyepiece closing in on it take. */
const SCOPE_MS = 1300;

export function initSystem(root: HTMLElement) {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-orrery]")!;
  const scene = JSON.parse(root.querySelector("[data-scene]")!.textContent!) as SceneSpec;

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
      if (!target.href) return;
      if (e.metaKey || e.ctrlKey || !scene.bodies.some((b) => b.id === target.id))
        return open(target.href, e);
      look(target.id, target.href);
    },
  });

  // ---- Selecting a moon: fly to it and look at it through the telescope ------------
  let looking = false;
  const canvasAt = () => canvas.getBoundingClientRect();
  const onScreen = (id: string) => {
    const at = orrery.position(id);
    const c = canvasAt();
    return at ? { x: c.left + at.x, y: c.top + at.y, r: at.r } : null;
  };
  function look(id: string, href: string, from?: Element) {
    if (looking) return;
    if (!motionAllowed()) return open(href);
    looking = true;
    prefetch(href);
    const body = scene.bodies.find((b) => b.id === id)!;
    const colour = orrery.colourOf("centre");
    remember({ id, colour, href: new URL(href, location.href).pathname, label: body.name, kind: "scope" });
    // Nothing rides on top of the eyepiece: the pointer's label steps aside.
    delete canvas.dataset.cursor;
    document.querySelector("[data-cursor-dot]")?.classList.remove("is-label", "is-visible");
    orrery.setActive(id);
    orrery.flyTo(id, SCOPE_MS, () => {});
    // If the moon is out of sight (scrolled away), the eyepiece closes on the link instead.
    const at = onScreen(id);
    const seen = !!at && at.x >= 0 && at.y >= 0 && at.x <= innerWidth && at.y <= innerHeight;
    const b = from?.getBoundingClientRect();
    const origin = b ? { x: b.left + b.width / 2, y: b.top + b.height / 2, r: 0 } : null;
    scopeOut(colour, body.name, () => (seen ? onScreen(id) : origin), SCOPE_MS).then(() => open(href));
  }

  window.addEventListener("pageswap", (e) => {
    if (looking) skipViewTransition(e);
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
      // The entry list runs the same telescope as the moon itself.
      a.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !motionAllowed()) return;
        e.preventDefault();
        look(id, a.href, a);
      });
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
    if (!e.persisted) return;
    looking = false;
    clearIris();
    orrery.reset();
  });
}
