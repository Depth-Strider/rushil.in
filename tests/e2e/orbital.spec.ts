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

test("O2: keyboard focus on a row lights its planet and shows its readout", async ({ page }) => {
  await page.goto("/");
  const row = page.locator("[data-row]").first();
  const id = (await row.getAttribute("data-row"))!;
  await row.focus();
  await expect(page.locator("[data-orbital]")).toHaveAttribute("data-active", id);
  await expect(page.locator(`[data-readout-for="${id}"]`)).toHaveClass(/is-active/);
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
  const yaw = page.locator("[data-orbital] [data-view-yaw]");
  const before = await yaw.textContent();
  const box = (await page.locator("[data-stage]").boundingBox())!;
  await page.mouse.move(box.x + box.width - 30, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 230, box.y + 160, { steps: 8 });
  await page.mouse.up();
  await expect(yaw).not.toHaveText(before!);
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
