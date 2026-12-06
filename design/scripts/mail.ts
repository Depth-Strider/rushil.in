/*
  Email links (design/components/Email.astro). The page carries each address
  scrambled; this puts the real one in place on the visitor's first movement,
  wheel, tap or key press, so a bot that only loads the page never sees it.
*/
export const decodeMail = (code: string) => [...atob(code)].reverse().join("");

// Only direct input from a person counts. Not "scroll": the page's own smooth
// scrolling (and the browser restoring a position) fires it with no one there.
const EVENTS = ["pointermove", "pointerdown", "touchstart", "keydown", "wheel"] as const;
let started = false;
let lastAt: string | null = null;

function reveal(e: Event) {
  if (!e.isTrusted) return;
  // Browsers send a "pointer moved" event of their own when the page shifts under
  // a still cursor (fonts loading, layout settling), at the cursor's old spot.
  // So a move counts only once the pointer is somewhere it was not before.
  if (e instanceof PointerEvent && e.type === "pointermove") {
    const at = `${e.clientX},${e.clientY}`;
    if (lastAt === null || lastAt === at) {
      lastAt = at;
      return;
    }
  }
  for (const type of EVENTS) window.removeEventListener(type, reveal, true);
  document.querySelectorAll<HTMLAnchorElement>("a[data-mail]").forEach((a) => {
    const address = decodeMail(a.dataset.mail!);
    a.href = `mailto:${address}`;
    a.textContent = address;
    a.dataset.mailShownAt = String(performance.now());
  });
}

export function initMail() {
  if (started) return;
  started = true;
  for (const type of EVENTS) window.addEventListener(type, reveal, { capture: true, passive: true });
  // A tap that itself revealed the address only reveals it; the next one opens the mail app.
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-mail]");
    if (!a) return;
    const shown = Number(a.dataset.mailShownAt ?? 0);
    if (!shown || performance.now() - shown < 500) e.preventDefault();
  });
}
