/*
  Site-wide motion, shared by both sites. Everything here is an enhancement:
  with JavaScript off, or with reduced motion requested, the page reads normally.

  - Weighted smooth scroll (Lenis), off under reduced motion and on touch devices.
  - Line-by-line headline reveals: add data-split to a heading. Plays once.
  - Fade-up reveals: add data-reveal to any block. Plays once.
  - The cursor: the brand full stop follows the pointer, grows over links, and
    shows a label from data-cursor (used by the orbit diagram).
  - Magnetic controls: add data-magnetic to a button or link.
*/
import Lenis from "lenis";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const root = document.documentElement;

export let lenis: Lenis | null = null;

/* ---- Smooth scroll ------------------------------------------------------- */
if (!reduce && finePointer) {
  lenis = new Lenis({
    lerp: 0.11,
    wheelMultiplier: 0.9,
    // Let dialogs and anything marked data-lenis-prevent scroll natively.
    prevent: (node) => !!node.closest("dialog, [data-lenis-prevent]"),
  });
  const raf = (t: number) => {
    lenis!.raf(t);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
  // Keep in-page anchors (skip link, "back to top") smooth too.
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href")!;
    const target = id === "#top" ? 0 : document.querySelector<HTMLElement>(id);
    if (target === null) return;
    e.preventDefault();
    lenis!.scrollTo(target, {
      offset: 0,
      onComplete: () => target instanceof HTMLElement && target.focus({ preventScroll: true }),
    });
  });
}

/* ---- Split headline reveals --------------------------------------------- */
function splitWords(el: HTMLElement) {
  if (el.dataset.splitDone) return;
  el.dataset.splitDone = "1";
  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const parts = (child.textContent ?? "").split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(part);
            continue;
          }
          const outer = document.createElement("span");
          outer.className = "w";
          const inner = document.createElement("span");
          inner.className = "wi";
          inner.textContent = part;
          outer.append(inner);
          frag.append(outer);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !(child as Element).matches("[aria-hidden]")) {
        walk(child);
      }
    }
  };
  walk(el);
  el.querySelectorAll<HTMLElement>(".wi").forEach((w, i) => w.style.setProperty("--wi", String(i)));
}

const revealed = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      (entry.target as HTMLElement).classList.add("is-in");
      revealed.unobserve(entry.target);
    }
  },
  { rootMargin: "0px 0px -8% 0px" },
);

export function initReveals(scope: ParentNode = document) {
  if (reduce) return;
  scope.querySelectorAll<HTMLElement>("[data-split]").forEach((el) => {
    splitWords(el);
    if (!el.hasAttribute("data-split-manual")) revealed.observe(el);
  });
  scope.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => revealed.observe(el));
}

/* ---- Cursor ------------------------------------------------------------- */
function initCursor() {
  const cursor = document.querySelector<HTMLElement>("[data-cursor-dot]");
  if (!cursor || !finePointer) return;
  const label = cursor.querySelector<HTMLElement>("[data-cursor-label]")!;
  root.classList.add("has-cursor");

  let x = -100;
  let y = -100;
  let cx = x;
  let cy = y;
  let shown = false;

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!shown) {
        cx = x;
        cy = y;
        shown = true;
        cursor.classList.add("is-visible");
      }
      const t = (e.target as Element).closest?.(
        "a, button, [data-cursor], label, summary, input, textarea, select",
      );
      const text = t?.closest("[data-cursor]")?.getAttribute("data-cursor") ?? "";
      cursor.classList.toggle("is-link", !!t && !text);
      cursor.classList.toggle("is-label", !!text);
      if (label.textContent !== text) label.textContent = text;
      cursor.classList.toggle("is-text", !!(e.target as Element).closest?.("input, textarea"));
    },
    { passive: true },
  );
  document.addEventListener("pointerleave", () => {
    shown = false;
    cursor.classList.remove("is-visible");
  });
  window.addEventListener("pointerdown", () => cursor.classList.add("is-down"));
  window.addEventListener("pointerup", () => cursor.classList.remove("is-down"));

  const k = reduce ? 1 : 0.22;
  const tick = () => {
    cx += (x - cx) * k;
    cy += (y - cy) * k;
    cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---- Magnetic controls --------------------------------------------------- */
function initMagnetic() {
  if (reduce || !finePointer) return;
  document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
    const strength = 0.28;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      el.style.translate = `${(dx * strength).toFixed(1)}px ${(dy * strength).toFixed(1)}px`;
    });
    el.addEventListener("pointerleave", () => (el.style.translate = ""));
  });
}

/* ---- Header: hide on the way down, show on the way up ----------------------- */
function initAutohide() {
  const header = document.querySelector<HTMLElement>("[data-autohide]");
  if (!header) return;
  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 8);
    if (Math.abs(y - lastY) < 6) return;
    header.classList.toggle("is-hidden", y > lastY && y > 240);
    lastY = y;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/* ---- Scroll-lit statements: words brighten as the paragraph scrolls past ---- */
function initHighlight() {
  if (reduce) return;
  const blocks = [...document.querySelectorAll<HTMLElement>("[data-highlight]")].map((el) => {
    const words: HTMLElement[] = [];
    const walk = (node: Node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          for (const part of (child.textContent ?? "").split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) {
              frag.append(part);
              continue;
            }
            const w = document.createElement("span");
            w.className = "hw";
            w.textContent = part;
            words.push(w);
            frag.append(w);
          }
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) walk(child);
      }
    };
    walk(el);
    el.classList.add("is-lit-ready");
    return { el, words, lit: -1 };
  });
  if (!blocks.length) return;
  const update = () => {
    const vh = window.innerHeight;
    for (const b of blocks) {
      const r = b.el.getBoundingClientRect();
      // 0 when the top reaches 85% of the screen, 1 when the bottom reaches 45%.
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.4)));
      const lit = Math.round(p * b.words.length);
      if (lit === b.lit) continue;
      b.words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
      b.lit = lit;
    }
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}

/* ---- Scroll HUD: section name and progress, fixed in the corner ------------- */
function initHud() {
  const hud = document.querySelector<HTMLElement>("[data-scroll-hud]");
  if (!hud) return;
  const name = hud.querySelector<HTMLElement>("[data-hud-name]")!;
  const pct = hud.querySelector<HTMLElement>("[data-hud-pct]")!;
  const sections = [...document.querySelectorAll<HTMLElement>("[data-hud]")];
  const update = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? window.scrollY / max : 0;
    hud.style.setProperty("--p", p.toFixed(4));
    pct.textContent = String(Math.round(p * 100)).padStart(3, "0");
    hud.classList.toggle("is-off", p > 0.94 || window.scrollY < window.innerHeight * 0.6);
    let current = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top < window.innerHeight * 0.5) current = s;
    const label = current?.dataset.hud ?? "";
    if (name.textContent !== label) name.textContent = label;
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}

initReveals();
initHighlight();
initHud();
initAutohide();
initCursor();
initMagnetic();
