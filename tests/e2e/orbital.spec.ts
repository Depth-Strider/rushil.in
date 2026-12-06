/*
  The orbital system: the home orrery and the hub systems (canvas, src/scripts/orrery.ts).
  The numbered list stays the real menu; these tests check the canvas adds to it without
  getting in its way.
*/
import { expect, test, type Page } from "@playwright/test";

type Spot = { x: number; y: number; r: number } | null;

/** Where a body is, in page coordinates. */
async function spot(page: Page, root: string, id: string) {
  return page.evaluate(
    ([sel, body]) => {
      const el = document.querySelector(sel) as HTMLElement & { orrery: { position(id: string): Spot } };
      const at = el.orrery.position(body);
      const c = el.querySelector("canvas")!.getBoundingClientRect();
      return at ? { x: c.left + at.x, y: c.top + at.y } : null;
    },
    [root, id],
  );
}

/** How many canvas pixels are painted, and a fingerprint of the picture. */
const painted = (page: Page, root: string) =>
  page.evaluate((sel) => {
    const canvas = document.querySelector<HTMLCanvasElement>(`${sel} canvas`)!;
    const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 0) count++;
      sum = (sum + data[i] * (i % 9973)) % 1000000007;
    }
    return { count, sum };
  }, root);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
  await page.setViewportSize({ width: 1280, height: 900 });
});

test("O1: the home orrery draws, and the list is still the menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-orbital]")).toHaveAttribute("data-engine", "on");
  await page.waitForTimeout(2500);
  expect((await painted(page, "[data-orbital]")).count).toBeGreaterThan(2000);
  await expect(page.locator("[data-orbital] canvas")).toHaveAttribute("aria-hidden", "true");
  const rows = page.getByRole("navigation", { name: "Disciplines" }).getByRole("link");
  expect(await rows.count()).toBeGreaterThan(0);
});

test("O2: keyboard focus on a row lights its planet", async ({ page }) => {
  await page.goto("/");
  const row = page.locator("[data-row]").first();
  const id = (await row.getAttribute("data-row"))!;
  await row.focus();
  await expect(page.locator("[data-orbital]")).toHaveAttribute("data-active", id);
  await expect(row).toHaveClass(/is-active/);
});

test("O3: selecting a planet flies in and opens its hub", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  const id = (await page.locator("[data-row]").first().getAttribute("data-row"))!;
  const at = (await spot(page, "[data-orbital]", id))!;
  await page.mouse.move(at.x, at.y);
  await expect(page.locator("[data-orbital]")).toHaveAttribute("data-active", id);
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
  await expect(page.locator("[data-system]")).toHaveAttribute("data-engine", "on");
});

test("O4: dragging turns the view", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  const root = page.locator("[data-orbital]");
  const before = await root.getAttribute("data-yaw");
  const box = (await page.locator("[data-stage]").boundingBox())!;
  await page.mouse.move(box.x + box.width - 30, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 230, box.y + 160, { steps: 8 });
  await page.mouse.up();
  await expect(root).not.toHaveAttribute("data-yaw", before!);
});

test("O5: reduced motion stands still, and a planet still opens its hub", async ({ browser }) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForTimeout(800);
  const first = await painted(page, "[data-orbital]");
  expect(first.count).toBeGreaterThan(2000);
  await page.waitForTimeout(700);
  expect((await painted(page, "[data-orbital]")).sum).toBe(first.sum);
  const id = (await page.locator("[data-row]").first().getAttribute("data-row"))!;
  const at = (await spot(page, "[data-orbital]", id))!;
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
  await context.close();
});

test("O6: the footer's Pause motion button stops the orbits", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  await page.locator("[data-motion-toggle]").click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);
  const first = await painted(page, "[data-orbital]");
  await page.waitForTimeout(600);
  expect((await painted(page, "[data-orbital]")).sum).toBe(first.sum);
});

test("O7: a hub's moon opens its entry", async ({ page }) => {
  await page.goto("/linguistics/");
  const root = "[data-system]";
  await expect(page.locator(root)).toHaveAttribute("data-engine", "on");
  await page.waitForTimeout(2500);
  const href = await page.evaluate(
    () =>
      JSON.parse(document.querySelector("[data-system] [data-scene]")!.textContent!).bodies[0].href as string,
  );
  const at = (await spot(page, root, href))!;
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test("O8: on a phone the orrery fits and a tap opens a hub", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
  await page.goto("/");
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const id = (await page.locator("[data-row]").first().getAttribute("data-row"))!;
  const at = (await spot(page, "[data-orbital]", id))!;
  await page.touchscreen.tap(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
  await context.close();
});

test("O9: a list row runs the same flight into its planet as the planet itself", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  const row = page.locator("[data-row]").nth(1);
  const id = (await row.getAttribute("data-row"))!;
  await row.click();
  await expect(page.locator(".orbit-iris")).toHaveCount(1);
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
  // The subject page opens out of the planet's colour, then the colour is gone.
  await expect(page.locator("[data-system]")).toHaveAttribute("data-engine", "on");
  await expect(page.locator(".orbit-iris")).toHaveCount(0, { timeout: 4000 });
  await expect(page.locator("html")).not.toHaveAttribute("data-orbit-arrive", /.*/);
});

test("O10: under reduced motion a list row opens its hub at once", async ({ browser }) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  await page.goto("/");
  const row = page.locator("[data-row]").first();
  const id = (await row.getAttribute("data-row"))!;
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/${id}/$`));
  await expect(page.locator(".orbit-iris")).toHaveCount(0);
  await context.close();
});

for (const size of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
]) {
  test(`O11: no label overlaps another or the corner text at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    for (let k = 0; k < 6; k++) {
      await page.waitForTimeout(700);
      const { boxes, hud } = await page.evaluate(() => {
        const el = document.querySelector("[data-orbital]") as HTMLElement & {
          orrery: { labelBoxes(): { x: number; y: number; w: number; h: number }[] };
        };
        const c = el.querySelector("canvas")!.getBoundingClientRect();
        const hud = [...el.querySelectorAll<HTMLElement>(".hud")]
          .filter((h) => h.offsetParent)
          .map((h) => {
            const r = h.getBoundingClientRect();
            return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
          });
        return { boxes: el.orrery.labelBoxes(), hud };
      });
      type B = (typeof boxes)[number];
      const hit = (a: B, b: B) =>
        a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) expect(hit(boxes[i], boxes[j])).toBe(false);
        for (const h of hud) expect(hit(boxes[i], h)).toBe(false);
      }
    }
  });
}

test("O12: every row of the list arrives together, even below the fold", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 760 });
  await page.goto("/");
  await page.waitForTimeout(2500);
  const rows = page.locator(".index-list li");
  const count = await rows.count();
  for (let i = 0; i < count; i++) await expect(rows.nth(i)).toHaveClass(/is-in/);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

for (const via of ["planet", "row"]) {
  test(`O13: the flight works for every subject, from the ${via}, on a slow connection`, async ({ page }) => {
    test.setTimeout(120000);
    await page.addInitScript(() => {
      addEventListener("pagereveal", () => {
        // What the visitor sees first on the new page: it must already be covered.
        (window as Window & { firstPaintCovered?: boolean }).firstPaintCovered =
          "orbitArrive" in document.documentElement.dataset;
      });
    });
    await page.goto("/");
    const ids = await page
      .locator("[data-row]")
      .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-row")!));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    for (const id of ids) {
      await page.goto("/");
      await page.waitForTimeout(2500);
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 150,
        downloadThroughput: 60000,
        uploadThroughput: 60000,
      });
      if (via === "row") await page.locator(`[data-row="${id}"]`).click();
      else {
        const at = (await spot(page, "[data-orbital]", id))!;
        await page.mouse.click(at.x, at.y);
      }
      await expect(page.locator(".orbit-iris")).toHaveCount(1);
      await page.waitForURL(new RegExp(`/${id}/$`), { timeout: 20000 });
      expect(
        await page.evaluate(() => (window as Window & { firstPaintCovered?: boolean }).firstPaintCovered),
        id,
      ).toBe(true);
      await expect(page.locator(".orbit-iris")).toHaveCount(0, { timeout: 8000 });
      await expect(page.locator("html")).not.toHaveAttribute("data-orbit-entering", /.*/);
      await cdp.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    }
  });
}

test("O14: selecting the sun flies in and opens About out of its colour", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(2500);
  const at = (await spot(page, "[data-orbital]", "centre"))!;
  await page.mouse.move(at.x, at.y);
  await page.waitForTimeout(300);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(400);
  expect(await page.locator(".orbit-iris").count()).toBe(1);
  await expect(page).toHaveURL(/\/about\/$/);
  await page.waitForTimeout(1600);
  expect(await page.locator(".orbit-iris").count()).toBe(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-orbit-arrive");
  // The colour closed onto the title's full stop, which is now a real, visible element.
  await expect(page.locator("main h1 .stop-dot")).toBeVisible();
});

test("O15: on a phone the subjects are a plain list, one to a line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const rows = page.locator("[data-row]");
  const list = (await page.locator(".index-list ol").boundingBox())!;
  for (const row of await rows.all()) {
    const box = (await row.boundingBox())!;
    expect(box.width).toBeGreaterThan(list.width - 2);
  }
});

test("O16: a moon is looked at through the telescope, and its entry opens out of the eyepiece", async ({
  page,
}) => {
  await page.goto("/linguistics/");
  const root = "[data-system]";
  await expect(page.locator(root)).toHaveAttribute("data-engine", "on");
  await page.waitForTimeout(2500);
  const href = await page.evaluate(
    () =>
      JSON.parse(document.querySelector("[data-system] [data-scene]")!.textContent!).bodies[0].href as string,
  );
  const at = (await spot(page, root, href))!;
  await page.mouse.click(at.x, at.y);
  // The eyepiece closes in on this page before the entry opens.
  await expect(page.locator(".orbit-scope")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  // On the entry the eyepiece opens again and then leaves nothing behind.
  await expect(page.locator(".orbit-scope")).toHaveCount(0, { timeout: 6000 });
  await expect(page.locator("html")).not.toHaveAttribute("data-orbit-arrive");
  await expect(page.locator("html")).not.toHaveAttribute("data-orbit-scope");
  await expect(page.locator("main h1")).toBeVisible();
});

test("O17: under reduced motion a moon's link opens its entry at once", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/linguistics/");
  const link = page.locator("main a[href^='/notes/'], main a[href^='/work/']").first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator(".orbit-scope")).toHaveCount(0);
  await ctx.close();
});
