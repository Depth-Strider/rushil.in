/* The noise detector's level (work/noise-detector): the length of the block of samples, times ten. */
export const level = (block: Float32Array) => {
  let sum = 0;
  for (const x of block) sum += x * x;
  return Math.floor(Math.sqrt(sum) * 10);
};

/** Levels for the "sample" run: a quiet room, some talking, then two loud moments. Not a recording. */
export const sample = Array.from({ length: 150 }, (_, i) => {
  const ripple = Math.abs(Math.sin(i * 1.7) + Math.sin(i * 0.61)) / 2;
  const talk = i > 35 && i < 70 ? 4 + 4 * Math.abs(Math.sin(i * 0.9)) : 0;
  const bang = (at: number, size: number) => (i >= at ? size * Math.exp(-(i - at) / 2.5) : 0);
  return Math.floor(1 + 2 * ripple + talk + bang(85, 34) + bang(120, 22));
});
