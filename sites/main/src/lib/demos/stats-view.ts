/* HTML for the statistics demo, shared by the build and the browser. Only numbers are put in. */
import { describe } from "./stats";

const show = (x: number) => String(Number(x.toFixed(4))).replace("-", "−");

export function statsView(data: number[], t: Record<string, unknown>) {
  const s = t as Record<string, string>;
  const d = describe(data);
  const facts: [string, number][] = [
    [s.n, d.n],
    [s.min, d.min],
    [s.max, d.max],
    [s.range, d.range],
    [s.mean, d.mean],
    [s.median, d.median],
    [s.q1, d.q1],
    [s.q3, d.q3],
    [s.iqr, d.iqr],
    [s.variance, d.variance],
    [s.sd, d.sd],
  ];

  // Dots stacked over a box plot, on one scale that also fits both fences.
  const lo = Math.min(d.min, d.lower);
  const hi = Math.max(d.max, d.upper);
  const x = (v: number) => Number((16 + ((v - lo) / (hi - lo || 1)) * 448).toFixed(1));
  const most = Math.max(...d.counts.map(([, c]) => c));
  const gap = Math.min(11, 84 / most);
  const top = Math.floor(98 - (most - 1) * gap - 10);
  const dots = d.counts.flatMap(([v, c]) =>
    Array.from(
      { length: c },
      (_, i) =>
        `<circle class="${d.outliers.includes(v) ? "out" : "dot"}" cx="${x(v)}" cy="${(98 - i * gap).toFixed(1)}" r="4.5"/>`,
    ),
  );
  const plot = `<svg class="boxplot" viewBox="0 ${top} 480 ${176 - top}" role="img" aria-label="${s.plotLabel}">
    <path class="axis" d="M16 106H464"/>${dots.join("")}
    <path class="fence" d="M${x(d.lower)} 112V152M${x(d.upper)} 112V152"/>
    <path class="axis" d="M${x(d.lower)} 132H${x(d.upper)}"/>
    <rect class="iqr" x="${x(d.q1)}" y="118" width="${Math.max(1, x(d.q3) - x(d.q1)).toFixed(1)}" height="28" rx="4"/>
    <path class="mid" d="M${x(d.median)} 118V146"/>
    <text x="${x(d.lower)}" y="168" ${d.iqr === 0 ? 'visibility="hidden"' : ""}>${show(d.lower)}</text>
    <text x="${x(d.upper)}" y="168">${show(d.upper)}</text>
  </svg>`;

  return `<dl class="numbers">${facts.map(([k, v]) => `<div><dt class="label">${k}</dt><dd>${show(v)}</dd></div>`).join("")}</dl>
    <figure>${plot}<figcaption class="help">${s.plot}</figcaption></figure>
    <p>${d.outliers.length ? `${s.outliers} ${d.outliers.map(show).join(", ")}` : s.noOutliers}</p>
    <div class="field"><span class="label">${s.frequencies}</span>
      <ul class="freq" tabindex="0" aria-label="${s.frequencies}">${d.counts.map(([v, c]) => `<li><span>${show(v)}</span><i style="--v:${c / most}"></i><span>${c}</span></li>`).join("")}</ul></div>`;
}
