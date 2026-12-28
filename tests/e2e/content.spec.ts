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

test("C5: Work search filters by words and by tag, and remembers them in the address", async ({ page }) => {
  await page.goto("/work/");
  const rows = page.locator("ol.entries > li:not([hidden])");
  const total = await rows.count();
  await page.fill("[data-search-input]", "zzzz-no-match");
  await expect(rows).toHaveCount(0);
  await page.click("[data-search-clear]");
  await expect(rows).toHaveCount(total);
  const tag = page.locator("[data-search-tag]").first();
  await tag.click();
  await expect(tag).toHaveAttribute("aria-pressed", "true");
  expect(await rows.count()).toBeLessThan(total);
  expect(page.url()).toContain("tag=");
});

test("C6: every published entry has a moon on the home orrery", async ({ page }) => {
  await page.goto("/");
  const scene = JSON.parse((await page.locator("[data-scene]").textContent()) ?? "{}");
  for (const body of scene.bodies) {
    const hrefs = new Set(body.moons.map((m: { href: string }) => m.href));
    await page.goto(`/${body.id}/`);
    const entries = await page
      .locator("main a[href^='/work/'], main a[href^='/notes/']")
      .evaluateAll((as) => [
        ...new Set(as.map((a) => a.getAttribute("href")).filter((h) => /^\/(work|notes)\/.+/.test(h ?? ""))),
      ]);
    for (const href of entries) expect(hrefs.has(href), `${href} has a moon in ${body.id}`).toBe(true);
    await page.goto("/");
  }
});

test("C7: the eigenvalue demo solves what is typed, exactly", async ({ page }) => {
  await page.goto("/work/eigenvalue-finder/");
  const demo = page.locator("[data-eigen]");
  const values = demo.locator(".lambda");
  await expect(values).toHaveText(["λ = 3", "λ = 1"]);
  await demo.locator("[data-cell='00']").fill("1");
  await demo.locator("[data-cell='01']").fill("2");
  await demo.locator("[data-cell='10']").fill("3");
  await demo.locator("[data-cell='11']").fill("4");
  await expect(values).toHaveText(["λ = (5 + √33)/2", "λ = (5 − √33)/2"]);
  await demo.getByRole("button", { name: "Rotation" }).click();
  await expect(values).toHaveText(["λ = i", "λ = −i"]);
  await demo.locator("[data-eigen-size='3']").click();
  await expect(demo.locator("[data-cell]:visible")).toHaveCount(9);
});

test("C8: the demo flags a box that isn't a number and recovers", async ({ page }) => {
  await page.goto("/");
  const demo = page.locator("[data-eigen]");
  const cell = demo.locator("[data-cell='00']");
  await cell.fill("abc");
  await expect(cell).toHaveAttribute("aria-invalid", "true");
  await cell.fill("1/2");
  await expect(cell).toHaveAttribute("aria-invalid", "false");
});

test("C9: the home page shows the NASA project large, once, and card pictures load", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".feature h2")).toContainText("Growing Beyond Earth");
  await expect(page.locator(".reel a[href='/work/growing-beyond-earth/']")).toHaveCount(0);
  for (const src of await page
    .locator(".feature img, .reel img")
    .evaluateAll((l) => l.map((i) => i.getAttribute("src")!)))
    expect((await page.request.get(src)).status()).toBe(200);
});
