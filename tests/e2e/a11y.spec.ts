/* T17 / V4: axe scan of every page template, in both themes. */
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const pages = [
  "/",
  "/work/",
  "/work/orbit-integrator/",
  "/work/global-temperatures-and-spaceflight/",
  "/work/growing-beyond-earth/",
  "/work/noise-detector/",
  "/work/eigenvalue-finder/",
  "/work/nth-prime/",
  "/work/digit-rotation-doubler/",
  "/work/statistics-calculator/",
  "/work/book-recommender/",
  "/notes/",
  "/linguistics/",
  "/about/",
  "/colophon/",
  "/404.html",
];

for (const theme of ["dark", "light"]) {
  test(`axe: no serious or critical issues (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    for (const path of pages) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${path}: ${v.id} (${v.nodes.length})`)).toEqual([]);
    }
  });
}
