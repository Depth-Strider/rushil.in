/*
  Exact eigenvalues and eigenvectors for 2x2 and 3x3 matrices, the way the Python program
  (work/eigenvalue-finder) does it with SymPy: build the characteristic polynomial, solve it,
  then find the null space of A - λI. Fractions and square roots stay exact.

  How it stays exact: A is scaled by a common denominator d into a whole-number matrix B, whose
  characteristic polynomial has whole coefficients and starts with λ^n, so every rational root is
  a whole number. Those are found by bisection on BigInt; what is left is at most a quadratic. A
  cubic with no rational root has no short exact form, so its roots are given as decimals.

  No DOM here: the page renders the first result at build time with the same code.
*/

/* ---- Fractions ------------------------------------------------------------ */
export interface Rat {
  n: bigint;
  d: bigint;
}
const abs = (a: bigint) => (a < 0n ? -a : a);
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? abs(a) : gcd(b, a % b));
const lcm = (a: bigint, b: bigint) => abs(a * b) / gcd(a, b);
const rat = (n: bigint, d = 1n): Rat => {
  const g = gcd(n, d) || 1n;
  const s = d < 0n ? -1n : 1n;
  return { n: (s * n) / g, d: (s * d) / g };
};
const add = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Rat, b: Rat) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d);
const div = (a: Rat, b: Rat) => rat(a.n * b.d, a.d * b.n);
const num = (a: Rat) => Number(a.n) / Number(a.d);

/** Reads "3", "-0.5" or "2/3". Anything else gives null. */
export function parseEntry(text: string): Rat | null {
  const t = text.trim().replace(/[−–]/g, "-").replace(",", ".");
  let m = /^([+-]?\d{1,4})\/(\d{1,4})$/.exec(t);
  if (m) return BigInt(m[2]) === 0n ? null : rat(BigInt(m[1]), BigInt(m[2]));
  m = /^([+-]?)(\d{0,4})(?:\.(\d{0,3}))?$/.exec(t);
  if (!m || !(m[2] || m[3])) return null;
  const frac = m[3] ?? "";
  const n = BigInt((m[2] || "0") + frac);
  return rat(m[1] === "-" ? -n : n, 10n ** BigInt(frac.length));
}

/* ---- Numbers of the form a + b√D ------------------------------------------ */
interface Quad {
  a: Rat;
  b: Rat;
}
const ZERO = rat(0n);
const ONE = rat(1n);
const field = (D: bigint) => {
  const k = rat(D);
  const m = (x: Quad, y: Quad): Quad => ({
    a: add(mul(x.a, y.a), mul(k, mul(x.b, y.b))),
    b: add(mul(x.a, y.b), mul(x.b, y.a)),
  });
  const inv = (x: Quad): Quad => {
    const norm = sub(mul(x.a, x.a), mul(k, mul(x.b, x.b)));
    return { a: div(x.a, norm), b: div(rat(-x.b.n, x.b.d), norm) };
  };
  return {
    mul: m,
    inv,
    sub: (x: Quad, y: Quad): Quad => ({ a: sub(x.a, y.a), b: sub(x.b, y.b) }),
    isZero: (x: Quad) => x.a.n === 0n && x.b.n === 0n,
  };
};

/** Basis of the null space, one vector per free column (that entry is 1, as in SymPy). */
function nullspace(M: Quad[][], D: bigint): Quad[][] {
  const f = field(D);
  const A = M.map((r) => [...r]);
  const n = A.length;
  const pivots: number[] = [];
  for (let c = 0, r = 0; c < n && r < n; c++) {
    const p = A.findIndex((row, i) => i >= r && !f.isZero(row[c]));
    if (p < 0) continue;
    [A[r], A[p]] = [A[p], A[r]];
    const inv = f.inv(A[r][c]);
    A[r] = A[r].map((x) => f.mul(x, inv));
    for (let i = 0; i < n; i++) {
      if (i === r || f.isZero(A[i][c])) continue;
      const k = A[i][c];
      A[i] = A[i].map((x, j) => f.sub(x, f.mul(k, A[r][j])));
    }
    pivots.push(c);
    r++;
  }
  const free = [...Array(n).keys()].filter((c) => !pivots.includes(c));
  return free.map((c) => {
    const v: Quad[] = Array.from({ length: n }, () => ({ a: ZERO, b: ZERO }));
    v[c] = { a: ONE, b: ZERO };
    pivots.forEach((pc, r) => (v[pc] = f.sub({ a: ZERO, b: ZERO }, A[r][c])));
    return v;
  });
}

/* ---- Whole-number roots --------------------------------------------------- */
function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** One whole-number root of x³ - t x² + m x - d, or null. */
function wholeRoot(t: bigint, m: bigint, d: bigint): bigint | null {
  const p = (x: bigint) => ((x - t) * x + m) * x - d;
  const R = 1n + [abs(t), abs(m), abs(d)].reduce((a, b) => (a > b ? a : b));
  const cuts = [-R, R];
  const q = t * t - 3n * m;
  if (q >= 0n) {
    // Turning points. Checking a few neighbours also catches double roots, which sit on them.
    for (const c of [(t - isqrt(q)) / 3n, (t + isqrt(q)) / 3n]) {
      for (let x = c - 2n; x <= c + 2n; x++) {
        if (p(x) === 0n) return x;
        cuts.push(x);
      }
    }
  }
  cuts.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (let i = 1; i < cuts.length; i++) {
    let [lo, hi] = [cuts[i - 1], cuts[i]];
    const rising = p(lo) < 0n;
    if (rising === p(hi) < 0n) continue;
    while (hi - lo > 1n) {
      const mid = (lo + hi) >> 1n;
      if (p(mid) === 0n) return mid;
      if (p(mid) < 0n === rising) lo = mid;
      else hi = mid;
    }
  }
  return null;
}

/* ---- Text ----------------------------------------------------------------- */
const MINUS = "−";
const int = (n: bigint) => (n < 0n ? MINUS : "") + abs(n);
export const ratText = (r: Rat) => (r.d === 1n ? int(r.n) : `${int(r.n)}/${r.d}`);

/** a + b√D as text: "3", "1/2", "(5 + √33)/2", "1 − 2i". */
function quadText(x: Quad, D: bigint): string {
  if (x.b.n === 0n) return ratText(x.a);
  const den = lcm(x.a.d, x.b.d);
  const p = x.a.n * (den / x.a.d);
  const q = x.b.n * (den / x.b.d);
  const root = abs(D) === 1n ? "" : `√${abs(D)}`;
  const i = D < 0n ? "i" : "";
  const size = abs(q) === 1n && (root || i) ? "" : String(abs(q));
  const tail = `${size}${i}${root}`; // 2i√3, not 2√3i, so the i is clearly outside the root
  const top = p === 0n ? `${q < 0n ? MINUS : ""}${tail}` : `${int(p)} ${q < 0n ? MINUS : "+"} ${tail}`;
  if (den === 1n) return top;
  return p === 0n ? `${top}/${den}` : `(${top})/${den}`;
}

const dec = (x: number) => {
  const s = Math.abs(x) < 5e-4 ? "0" : String(Number(x.toFixed(3)));
  return s.replace("-", MINUS);
};
type C = [number, number];
const cText = ([re, im]: C) => {
  if (Math.abs(im) < 5e-4) return dec(re);
  const i = Math.abs(Math.abs(im) - 1) < 5e-4 ? "i" : `${dec(Math.abs(im))}i`;
  if (Math.abs(re) < 5e-4) return im < 0 ? `${MINUS}${i}` : i;
  return `${dec(re)} ${im < 0 ? MINUS : "+"} ${i}`;
};

const SUP = ["", "", "²", "³"];
/** Characteristic polynomial, coefficients from the highest power down. */
function polyText(c: Rat[]): string {
  let out = "";
  c.forEach((k, i) => {
    if (k.n === 0n) return;
    const pow = c.length - 1 - i;
    const size = rat(abs(k.n), k.d);
    const text = ratText(size);
    const coef = pow > 0 && text === "1" ? "" : pow > 0 && size.d !== 1n ? `(${text})` : text;
    const sign = out ? (k.n < 0n ? ` ${MINUS} ` : " + ") : k.n < 0n ? MINUS : "";
    out += `${sign}${coef}${pow > 0 ? `λ${SUP[pow]}` : ""}`;
  });
  return out;
}

/* ---- Decimals, for cubics with no rational root ---------------------------- */
const cmul = ([a, b]: C, [c, d]: C): C => [a * c - b * d, a * d + b * c];
const csub = ([a, b]: C, [c, d]: C): C => [a - c, b - d];
const cdiv = ([a, b]: C, [c, d]: C): C => {
  const k = c * c + d * d;
  return [(a * c + b * d) / k, (b * c - a * d) / k];
};
const size = ([a, b]: C) => Math.hypot(a, b);

function decimalRoots(t: number, m: number, d: number): C[] {
  const shift = t / 3;
  const p = m - (t * t) / 3;
  const q = (-2 * t ** 3) / 27 + (t * m) / 3 - d;
  const disc = (q * q) / 4 + p ** 3 / 27;
  if (disc < 0) {
    const r = 2 * Math.sqrt(-p / 3);
    const a = Math.acos(Math.max(-1, Math.min(1, (3 * q) / (p * r)))) / 3;
    return [0, 1, 2].map((k): C => [r * Math.cos(a - (2 * Math.PI * k) / 3) + shift, 0]);
  }
  const u = Math.cbrt(-q / 2 - Math.sign(q || 1) * Math.sqrt(disc));
  const y = u === 0 ? 0 : u - p / (3 * u);
  const im = Math.sqrt(Math.max(0, (3 * y * y) / 4 + p));
  return [
    [y + shift, 0],
    [-y / 2 + shift, im],
    [-y / 2 + shift, -im],
  ];
}

/** The null vector of a 3x3 matrix of rank 2: the largest cross product of two rows. */
function crossNull(M: C[][]): C[] {
  const cross = (a: C[], b: C[]): C[] =>
    [0, 1, 2].map((i) => {
      const [j, k] = [(i + 1) % 3, (i + 2) % 3];
      return csub(cmul(a[j], b[k]), cmul(a[k], b[j]));
    });
  const norm = (v: C[]) => Math.hypot(...v.map(size));
  const v = [cross(M[0], M[1]), cross(M[0], M[2]), cross(M[1], M[2])].sort((a, b) => norm(b) - norm(a))[0];
  const last = [...v].reverse().find((x) => size(x) > 1e-6 * norm(v))!;
  return v.map((x) => cdiv(x, last));
}

/* ---- The solver ----------------------------------------------------------- */
export interface Eigen {
  value: string;
  /** Decimal value, given when `value` is an exact form that is not already a whole number. */
  approx?: string;
  re: number;
  im: number;
  multiplicity: number;
  vectors: string[][];
  /** The same vectors as plain numbers, when they are real. */
  real: number[][];
}
export interface Solution {
  polynomial: string;
  exact: boolean;
  eigen: Eigen[];
}

export function solve(A: Rat[][]): Solution {
  const n = A.length;
  const scale = A.flat().reduce((d, x) => lcm(d, x.d), 1n);
  const B = A.map((r) => r.map((x) => x.n * (scale / x.d)));
  const minor = (i: number, j: number) => B[i][i] * B[j][j] - B[i][j] * B[j][i];
  const t = B.reduce((s, r, i) => s + r[i], 0n);
  const m = n === 2 ? minor(0, 1) : minor(0, 1) + minor(0, 2) + minor(1, 2);
  const det =
    n === 2
      ? m
      : B[0][0] * minor(1, 2) -
        B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) +
        B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0]);
  const s = scale;
  const polynomial = polyText(
    n === 2 ? [ONE, rat(-t, s), rat(m, s * s)] : [ONE, rat(-t, s), rat(m, s * s), rat(-det, s * s * s)],
  );

  const roots: { x: Quad; D: bigint }[] = [];
  // What is left once a whole-number root is divided out: x² - qt x + qm.
  let [qt, qm] = [t, m];
  if (n === 3) {
    const r = wholeRoot(t, m, det);
    if (r === null) return { polynomial, exact: false, eigen: decimals(A, t, m, det, s) };
    roots.push({ x: { a: rat(r, s), b: ZERO }, D: 1n });
    qt = t - r;
    qm = m - r * qt;
  }
  // √disc = k√D with the square part taken out.
  let D = qt * qt - 4n * qm;
  let k = 1n;
  const whole = D >= 0n ? isqrt(D) : 0n;
  if (D >= 0n && whole * whole === D) {
    k = whole;
    D = 1n;
    for (const sign of [1n, -1n]) roots.push({ x: { a: rat(qt + sign * k, 2n * s), b: ZERO }, D });
  } else {
    for (let p = 2n; p < 5000n && p * p <= abs(D); p++) {
      while (D % (p * p) === 0n) {
        D /= p * p;
        k *= p;
      }
    }
    for (const sign of [1n, -1n]) roots.push({ x: { a: rat(qt, 2n * s), b: rat(sign * k, 2n * s) }, D });
  }

  const eigen: Eigen[] = [];
  for (const { x, D } of roots) {
    const value = quadText(x, D);
    const same = eigen.find((e) => e.value === value);
    if (same) {
      same.multiplicity++;
      continue;
    }
    const f = field(D);
    const M = A.map((r, i) => r.map((a, j): Quad => (i === j ? f.sub({ a, b: ZERO }, x) : { a, b: ZERO })));
    let vectors = nullspace(M, D);
    // Clear fractions from rational vectors: (1/2, 1) reads better as (1, 2).
    if (x.b.n === 0n) {
      vectors = vectors.map((v) => {
        const c = v.reduce((l, e) => lcm(l, e.a.d), 1n);
        const ints = v.map((e) => e.a.n * (c / e.a.d));
        const g = ints.reduce((a, b) => gcd(a, b), 0n) || 1n;
        return ints.map((e): Quad => ({ a: rat(e / g), b: ZERO }));
      });
    }
    const root = Math.sqrt(Number(abs(D)));
    const real = D > 0n || x.b.n === 0n;
    const re = num(x.a) + (real ? num(x.b) * root : 0);
    const im = real ? 0 : num(x.b) * root;
    const plain = x.b.n === 0n && x.a.d === 1n;
    eigen.push({
      value,
      approx: plain || cText([re, im]) === value ? undefined : cText([re, im]),
      re,
      im,
      multiplicity: 1,
      vectors: vectors.map((v) => v.map((e) => quadText(e, D))),
      real: real ? vectors.map((v) => v.map((e) => num(e.a) + num(e.b) * root)) : [],
    });
  }
  return { polynomial, exact: true, eigen: eigen.sort((a, b) => b.re - a.re || b.im - a.im) };
}

function decimals(A: Rat[][], t: bigint, m: bigint, det: bigint, s: bigint): Eigen[] {
  const S = Number(s);
  return decimalRoots(Number(t) / S, Number(m) / S ** 2, Number(det) / S ** 3)
    .map((z): Eigen => {
      const M = A.map((r, i) => r.map((a, j): C => (i === j ? csub([num(a), 0], z) : [num(a), 0])));
      const v = crossNull(M);
      return {
        value: cText(z),
        re: z[0],
        im: z[1],
        multiplicity: 1,
        vectors: [v.map(cText)],
        real: z[1] === 0 ? [v.map((c) => c[0])] : [],
      };
    })
    .sort((a, b) => b.re - a.re || b.im - a.im);
}

/* ---- Picture for 2x2 matrices ---------------------------------------------- */
/** What A does to the unit circle, in a box from -100 to 100 with y pointing up the screen. */
export function plane(A: Rat[][], eigen: Eigen[], points = 96) {
  const M = A.map((r) => r.map(num));
  const image = Array.from({ length: points }, (_, i) => {
    const a = (i / points) * 2 * Math.PI;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    return [M[0][0] * x + M[0][1] * y, M[1][0] * x + M[1][1] * y];
  });
  const reach = Math.max(1, ...image.map(([x, y]) => Math.hypot(x, y)));
  const k = 88 / reach;
  const at = (x: number, y: number) => [Number((x * k).toFixed(2)), Number((-y * k).toFixed(2))];
  return {
    unit: Number(k.toFixed(2)),
    image: `M${image.map(([x, y]) => at(x, y).join(" ")).join("L")}Z`,
    // Every eigenvector direction: the unit vector v, and where A sends it (λv).
    directions: eigen.flatMap((e) =>
      e.real.map((v) => {
        const l = Math.hypot(...v);
        const [x, y] = [v[0] / l, v[1] / l];
        return {
          from: at(x, y),
          to: at(x * e.re, y * e.re),
          line: [at(x * reach * 2, y * reach * 2), at(-x * reach * 2, -y * reach * 2)],
        };
      }),
    ),
  };
}
