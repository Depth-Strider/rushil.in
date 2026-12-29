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

test("C10: every project page that shows code has a demo", async ({ page }) => {
  await page.goto("/work/");
  const hrefs = await page
    .locator("ol.entries a[href^='/work/']")
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  let seen = 0;
  for (const href of hrefs) {
    await page.goto(href);
    // The orbit integrator is a test fixture, not a project.
    if (href.includes("orbit-integrator") || !(await page.locator("h2#the-code").count())) continue;
    seen++;
    await expect(page.locator(".demo"), href).toHaveCount(1);
  }
  expect(seen).toBeGreaterThanOrEqual(6);
});

test("C11: the prime demo counts primes and shows a factor", async ({ page }) => {
  await page.goto("/work/nth-prime/");
  await page.fill("#prime-n", "1000");
  await expect(page.locator("[data-nth-out]")).toContainText("7,919");
  await page.fill("#prime-x", "97");
  await expect(page.locator("[data-check-out]")).toContainText("97 is prime");
  await page.fill("#prime-n", "0");
  await expect(page.locator("#prime-n")).toHaveAttribute("aria-invalid", "true");
});

test("C12: the rotation demo searches from the program's start and finds the answer", async ({ page }) => {
  await page.goto("/work/digit-rotation-doubler/");
  await page.click("[data-from='105263157894736840']");
  await expect(page.locator("#rot-n")).toHaveValue("105263157894736842");
  await expect(page.locator("[data-rotation-demo] [data-out]")).toContainText("They match");
});

test("C13: the statistics demo reads a typed list", async ({ page }) => {
  await page.goto("/work/statistics-calculator/");
  await page.fill("#stats-in", "1 2, 3, 4 5 6 7 100");
  const out = page.locator("[data-stats-demo] [data-out]");
  await expect(out).toContainText("Outliers: 100");
  await page.fill("#stats-in", "one two");
  await expect(page.locator("#stats-in")).toHaveAttribute("aria-invalid", "true");
});

test("C14: the book demo ranks by the words typed", async ({ page }) => {
  await page.goto("/work/book-recommender/");
  await page.fill("#books-in", "a detective solving a murder");
  await expect(page.locator("[data-books-demo] [data-out]")).not.toContainText("From the Earth to the");
  await page.fill("#books-in", "<img src=x>");
  await expect(page.locator("[data-books-demo] [data-out] img")).toHaveCount(0);
});

test("C15: the noise demo logs loud moments in its sample and saves them", async ({ page }) => {
  await page.goto("/work/noise-detector/");
  await page.click("[data-sample]");
  await expect(page.locator("[data-log]")).toContainText(/\d\d:\d\d/, { timeout: 15000 });
  await page.click("[data-stop]");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("[data-csv]")]);
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
});

test("C16: the maths paper has charts with a tooltip and a table", async ({ page }) => {
  await page.goto(paper);
  const plots = page.locator("[data-plot]");
  expect(await plots.count()).toBeGreaterThanOrEqual(3);
  await expect(page.locator("[data-figure]")).toHaveCount(0);
  await plots.first().scrollIntoViewIfNeeded();
  await plots.first().hover();
  await expect(plots.first().locator("[data-tip]")).toBeVisible();
  await page.locator("figure summary").first().click();
  await expect(page.locator("figure table").first()).toContainText("1959");
});

test("C17: the paper reader jumps, zooms and follows the arrow keys", async ({ page }) => {
  await page.goto(paper);
  const reader = page.locator("[data-reader]");
  await reader.scrollIntoViewIfNeeded();
  await reader.locator("[data-reader-jump]").fill("9");
  await expect(reader.locator("[data-reader-count]")).toHaveText(/^\s*9 \/ 15/);
  await reader.locator("[data-reader-track]").focus();
  await page.keyboard.press("ArrowRight");
  await expect(reader.locator("[data-reader-count]")).toHaveText(/^\s*10 \/ 15/);
  await reader.locator("[data-reader-zoom]").click();
  await expect(reader.locator("[data-reader-zoom]")).toHaveAttribute("aria-pressed", "true");
});

test("C18: the notes are listed and open, with the word history and the fusion figure", async ({ page }) => {
  await page.goto("/notes/");
  for (const slug of [
    "average",
    "weimar-republic",
    "the-cost-of-exploration",
    "deuterium-tritium-fusion",
    "local-ai",
  ])
    await expect(page.locator(`main a[href='/notes/${slug}/']`)).toHaveCount(1);
  await page.goto("/notes/average/");
  const stages = page.locator(".word-history li");
  await expect(stages).toHaveCount(8);
  await expect(stages.first()).toContainText("to lose an eye");
  await page.goto("/notes/deuterium-tritium-fusion/");
  await expect(page.locator(".fusion [role='img']")).toBeVisible();
  await page.goto("/notes/weimar-republic/");
  for (const src of await page.locator(".prose img").evaluateAll((l) => l.map((i) => i.getAttribute("src")!)))
    expect((await page.request.get(src)).status()).toBe(200);
});
