/* HTML for the digit-rotation demo. `digits` is checked to be digits only before it gets here. */
import { rotate, test } from "./rotation";

const P = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`;

/** The digits round a clock face, first digit just after twelve, last digit just before it. */
function ring(digits: string) {
  const n = digits.length;
  const step = (2 * Math.PI) / n;
  const at = (i: number) => (i + 0.5) * step;
  const marks = [...digits].map((d, i) => {
    const [x, y] = P(at(i), 78).split(" ");
    const last = i === n - 1;
    return `${last ? `<circle class="last-disc" cx="${x}" cy="${y}" r="11"/>` : ""}<text x="${x}" y="${y}"${last ? ' class="last"' : ""}>${d}</text>`;
  });
  // The last digit crosses the starting line and becomes the first.
  return `<svg viewBox="-110 -110 220 220" aria-hidden="true" focusable="false">
    <circle class="ring" r="60"/><path class="cut" d="M0 -58V-98"/>
    ${marks.join("")}
    <path class="move" d="M${P(at(n - 1), 100)}A100 100 0 0 1 ${P(Math.min(at(0), 0.6), 100)}"/>
    <path class="move" d="M${P(Math.min(at(0), 0.6) - 0.09, 94)}L${P(Math.min(at(0), 0.6), 100)}L${P(Math.min(at(0), 0.6) - 0.07, 106)}"/>
  </svg>`;
}

export function rotationView(digits: string, t: Record<string, unknown>) {
  const s = t as Record<string, string>;
  const r = test(digits);
  return `${ring(digits)}<div><dl>
      <div><dt class="label">${s.number}</dt><dd class="mono">${digits.slice(0, -1)}<b>${digits.slice(-1)}</b></dd></div>
      <div><dt class="label">${s.moved}</dt><dd class="mono"><b>${r.rotated[0]}</b>${r.rotated.slice(1)}</dd></div>
      <div><dt class="label">${s.doubled}</dt><dd class="mono">${r.double}</dd></div>
    </dl>
    <p class="verdict" role="status">${r.match ? s.match : s.differ}</p>
    ${rotate(digits)[0] === "0" ? "" : `<button type="button" class="chip" data-rotate="${r.rotated}">${s.rotate}</button>`}</div>`;
}
