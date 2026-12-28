/* The statistics calculator (work/statistics-calculator), function for function. */
export const mean = (d: number[]) => d.reduce((a, b) => a + b, 0) / d.length;
const sorted = (d: number[]) => [...d].sort((a, b) => a - b);

export function median(d: number[]) {
  const s = sorted(d);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

/** Medians of the lower and upper halves; with an odd count the middle value is left out. */
export function quartiles(d: number[]): [number, number] {
  const s = sorted(d);
  const mid = Math.floor(s.length / 2);
  return [median(s.slice(0, mid)), median(s.slice(s.length % 2 === 0 ? mid : mid + 1))];
}

export function describe(data: number[]) {
  const m = mean(data);
  const [q1, q3] = quartiles(data);
  const iqr = q3 - q1;
  const variance = data.reduce((a, x) => a + (x - m) ** 2, 0) / data.length;
  const lower = q1 - 1.5 * iqr;
  const upper = q3 + 1.5 * iqr;
  const counts = new Map<number, number>();
  for (const x of sorted(data)) counts.set(x, (counts.get(x) ?? 0) + 1);
  return {
    n: data.length,
    min: Math.min(...data),
    max: Math.max(...data),
    range: Math.max(...data) - Math.min(...data),
    mean: m,
    median: median(data),
    q1,
    q3,
    iqr,
    variance,
    sd: Math.sqrt(variance),
    lower,
    upper,
    counts: [...counts],
    outliers: sorted(data).filter((x) => x < lower || x > upper),
  };
}

/** Numbers separated by spaces, commas or new lines; null if anything isn't a number. */
export function parseList(text: string): number[] | null {
  const parts = text
    .replace(/[−–]/g, "-")
    .split(/[\s,;]+/)
    .filter(Boolean);
  const nums = parts.map((p) => (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(p) ? Number(p) : NaN));
  return nums.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e9) ? null : nums;
}
