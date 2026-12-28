/*
  Turns a solved matrix into HTML and SVG strings. Used twice: EigenDemo.astro renders the first
  result at build time, and its script renders again as the visitor types. Every string that goes
  in comes from src/lib/eigen.ts (numbers it formatted itself) or from copy.json, never from what
  was typed.
*/
import { plane, type Solution } from "./eigen";

type Matrix = Parameters<typeof plane>[0];
export interface EigenCopy {
  polynomial: string;
  value: string;
  vector: string;
  about: string;
  twice: string;
  thrice: string;
  fewer: string;
  decimals: string;
  turns: string;
  every: string;
  plot: string;
  plotNone: string;
  plotFor3: string;
}

const column = (v: string[]) =>
  `<span class="vec" role="img" aria-label="(${v.join(", ")})">${v.map((x) => `<span>${x}</span>`).join("")}</span>`;

export function resultHtml(s: Solution, t: EigenCopy): string {
  const items = s.eigen.map((e, i) => {
    const times = e.multiplicity === 2 ? t.twice : e.multiplicity === 3 ? t.thrice : "";
    const notes = [times, e.vectors.length < e.multiplicity ? t.fewer : ""].filter(Boolean).join(" ");
    return `<li class="ev" data-ev="${i % 3}">
      <div><span class="label">${t.value}</span>
        <p class="lambda"><span class="sr">λ = </span>${e.value}</p>
        ${e.approx ? `<p class="note">${t.about} ${e.approx}</p>` : ""}
        ${notes ? `<p class="note">${notes}</p>` : ""}</div>
      <div><span class="label">${t.vector}</span>
        <div class="vecs">${e.vectors.map(column).join("")}</div></div>
    </li>`;
  });
  return `<p class="poly"><span class="label">${t.polynomial}</span><span>${s.polynomial} = 0</span></p>
    <ol class="evs" role="list">${items.join("")}</ol>
    ${s.exact ? "" : `<p class="note">${t.decimals}</p>`}`;
}

export function plotSvg(A: Matrix, s: Solution): string {
  const p = plane(A, s.eigen);
  // A repeated value with two directions (a multiple of the identity) stretches everything equally.
  const owner = s.eigen.flatMap((e, i) => e.real.map(() => i % 3));
  return `<svg viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
    <path class="axis" d="M-100 0H100M0 -100V100"/>
    <circle class="unit" r="${p.unit}"/>
    <path class="image" d="${p.image}"/>
    ${p.directions
      .map(
        (d, i) => `<g data-ev="${owner[i]}">
      <path class="dir" d="M${d.line[0].join(" ")}L${d.line[1].join(" ")}"/>
      <path class="arrow" d="M0 0L${d.to.join(" ")}"/>
      <circle class="tip" cx="${d.to[0]}" cy="${d.to[1]}" r="3"/>
      <circle class="start" cx="${d.from[0]}" cy="${d.from[1]}" r="2.2"/>
    </g>`,
      )
      .join("")}
  </svg>`;
}

/** The sentence under the picture. */
export function plotCaption(s: Solution, t: EigenCopy): string {
  const real = s.eigen.reduce((n, e) => n + e.real.length, 0);
  if (real === 0) return t.turns;
  if (s.eigen.length === 1 && real === 2) return t.every;
  return real === 1 ? t.plotNone : t.plot;
}
