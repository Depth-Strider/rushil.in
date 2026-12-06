/*
  Content modules: maths rendering and the on-page paper reader.
*/
import { test, expect } from "@playwright/test";

const paper = "/work/global-temperatures-and-spaceflight/";

test("C1: maths renders with KaTeX, not as raw LaTeX", async ({ page }) => {
  await page.goto(paper);
  await expect(page.locator(".katex-display").first()).toBeVisible();
  await expect(page.locator(".prose")).not.toContainText("$$");
});

test("C2: the paper reader turns pages and offers the PDF", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(paper);
  const reader = page.locator("[data-reader]");
  await reader.scrollIntoViewIfNeeded();
  await expect(reader.locator(".page")).toHaveCount(15);
  await expect(reader.locator("[data-reader-count]")).toHaveText(/^\s*1 \/ 15/);
  await reader.locator("[data-reader-next]").click();
  await expect(reader.locator("[data-reader-count]")).toHaveText(/^\s*2 \/ 15/);
  const pdf = await reader.locator("a[download]").getAttribute("href");
  expect((await page.request.get(pdf!)).status()).toBe(200);
});

test("C3: the Science hub exists", async ({ page }) => {
  await page.goto("/science/");
  await expect(page.locator("h1")).toContainText("Science");
});

test("C4: the reader fits a phone without sideways page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(paper);
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scroll).toBeLessThanOrEqual(360);
});
