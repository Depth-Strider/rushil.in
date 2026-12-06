/*
  Email links (design/components/Email.astro). The page carries each address
  scrambled; this puts the real one in place on the visitor's first movement,
  scroll, tap or key press, so a bot that only loads the page never sees it.
*/
export const decodeMail = (code: string) => [...atob(code)].reverse().join("");

const EVENTS = ["pointermove", "pointerdown", "touchstart", "keydown", "scroll", "focusin"] as const;
let started = false;

function reveal() {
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
