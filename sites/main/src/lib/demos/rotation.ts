/* The digit-rotation puzzle (work/digit-rotation-doubler): last digit to the front = twice the number? */

export const rotate = (digits: string) => digits.slice(-1) + digits.slice(0, -1);

/** Exactly the program's test: read the rotated digits as a number and compare with double. */
export function test(digits: string) {
  const double = BigInt(digits) * 2n;
  const rotated = rotate(digits);
  return { rotated, double, match: BigInt(rotated) === double };
}

/** The same test without strings, fast enough for millions a second. `unit` is 10^(digits - 1). */
export const matches = (s: bigint, unit: bigint) => (s % 10n) * unit + s / 10n === s * 2n;
export const unitOf = (s: bigint) => 10n ** BigInt(s.toString().length - 1);

/*
  Where the 18-digit answers are. Write s = 10a + d, with d the last digit. Moving d to the front
  gives d·10^17 + a, so doubling means 19a = d(10^17 - 2). d = 1 would leave only 17 digits.
*/
export const answers = [2n, 3n, 4n, 5n, 6n, 7n, 8n, 9n].map((d) => ((d * (10n ** 17n - 2n)) / 19n) * 10n + d);
export const nextAnswer = (s: bigint) => answers.find((a) => a >= s) ?? null;
