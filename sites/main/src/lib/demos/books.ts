/*
  The book recommender's scoring step (work/book-recommender) in TypeScript: scikit-learn's
  TfidfVectorizer(stop_words="english") with its default settings, then cosine similarity.
*/
import shelf from "../../data/shelf.json";
import stopWords from "../../data/stop-words.json";

const stop = new Set(stopWords);
const clean = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s]/g, "");
const words = (t: string) => (clean(t).match(/[a-z0-9]{2,}/g) ?? []).filter((w) => !stop.has(w));

export const books = shelf.books.map(([title, author, description, subjects]) => ({
  title,
  author,
  description,
  text: `${title} ${author} ${description} ${subjects}`,
}));

export function recommend(query: string, top = 5) {
  const docs = [words(query), ...books.map((b) => words(b.text))];
  const df = new Map<string, number>();
  for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) ?? 0) + 1);
  const vectors = docs.map((d) => {
    const v = new Map<string, number>();
    for (const w of d) v.set(w, (v.get(w) ?? 0) + 1);
    for (const [w, tf] of v) v.set(w, tf * (Math.log((1 + docs.length) / (1 + df.get(w)!)) + 1));
    const length = Math.hypot(...v.values()) || 1;
    for (const [w, x] of v) v.set(w, x / length);
    return v;
  });
  const [q, ...rest] = vectors;
  return rest
    .map((v, i) => {
      const shared = [...q.keys()].filter((w) => v.has(w));
      return { ...books[i], shared, score: shared.reduce((s, w) => s + q.get(w)! * v.get(w)!, 0) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, top);
}
