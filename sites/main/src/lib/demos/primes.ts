/* The nth-prime program (work/nth-prime) in TypeScript, counting its own work as it goes. */

/** Trial division by 2, then odd numbers up to √x. `tried` lists the divisors tested. */
export function check(x: number, keep = 24) {
  const tried: number[] = [];
  let divisions = 0;
  const test = (p: number) => {
    divisions++;
    if (tried.length < keep) tried.push(p);
    return x % p === 0;
  };
  if (x < 2) return { prime: false, factor: 0, tried, divisions };
  if (test(2)) return { prime: x === 2, factor: x === 2 ? 0 : 2, tried, divisions };
  for (let p = 3; p * p <= x; p += 2) if (test(p)) return { prime: false, factor: p, tried, divisions };
  return { prime: true, factor: 0, tried, divisions };
}

export function nthPrime(n: number) {
  let count = 0;
  let divisions = 0;
  for (let candidate = 2; ; candidate++) {
    const r = check(candidate, 0);
    divisions += r.divisions;
    if (r.prime && ++count === n) return { prime: candidate, tested: candidate - 1, divisions };
  }
}

export const ordinal = (n: number) => {
  const t = n % 100;
  const s = t > 10 && t < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n.toLocaleString("en-GB")}${s}`;
};
