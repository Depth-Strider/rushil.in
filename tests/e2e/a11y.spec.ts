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
  "/notes/average/",
  "/notes/local-ai/",
  "/notes/weimar-republic/",
  "/notes/the-cost-of-exploration/",
  "/notes/deuterium-tritium-fusion/",
  "/linguistics/",
  "/about/",
  "/colophon/",
  "/404.html",
];

test.describe.configure({ mode: "parallel" });

for (const theme of ["dark", "light"])
  for (const path of pages)
    test(`axe: no serious or critical issues on ${path} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      // Text that is still fading in or out has too little contrast for a moment, so scan the page at
      // rest, after the home page's intro. Endless animations (orbits, grain) are left running.
      await page.waitForFunction(
        () =>
          !["playing", "leaving"].includes(document.documentElement.dataset.intro ?? "") &&
          document
            .getAnimations()
            .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity),
      );
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(bad.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
    });
