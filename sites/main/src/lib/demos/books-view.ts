/* HTML for the book demo. Everything printed comes from data/shelf.json, never from the query. */
import type { recommend } from "./books";

const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function booksView(results: ReturnType<typeof recommend>, t: Record<string, unknown>) {
  const s = t as Record<string, string>;
  if (!results.length || results[0].score === 0) return `<p class="help">${s.none}</p>`;
  const found = results.filter((r) => r.score > 0);
  const mark = (text: string, words: string[]) =>
    safe(text).replace(/[A-Za-z0-9']+/g, (w) =>
      words.includes(w.toLowerCase().replace(/'/g, "")) ? `<mark>${w}</mark>` : w,
    );
  return `<ol class="found">${found
    .map(
      (b) => `<li><div><h3>${mark(b.title, b.shared)}</h3><p class="help">${safe(b.author)}</p></div>
      <span class="mono">${(b.score * 100).toFixed(1)}%</span>
      <span class="bar" style="--v:${b.score.toFixed(3)}"></span>
      <p class="help">${mark(b.description, b.shared)}</p></li>`,
    )
    .join("")}</ol>`;
}
