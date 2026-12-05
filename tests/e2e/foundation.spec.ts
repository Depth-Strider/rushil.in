/*
  Phase 1 gate tests. IDs match the test plan in the specification.
*/
import { test, expect } from "@playwright/test";

const widths = [360, 390, 768, 1280, 1920];
const pages = ["/", "/work/", "/notes/", "/linguistics/", "/about/", "/colophon/", "/404.html"];

test.describe("R1: no horizontal page scroll", () => {
  for (const width of widths) {
    test(`at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of pages) {
        await page.goto(path);
        const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scroll, `${path} at ${width}px`).toBeLessThanOrEqual(width);
      }
    });
  }
});

test("R6: home list rows are at least 44 px tall", async ({ page }) => {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    for (const row of await page.locator("[data-row]").all()) {
      const box = await row.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  }
});

test("T1: menu opens, closes on Esc and returns focus", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu" });
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Site menu" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test("F2 / T3: dark by default, toggle persists across pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.goto("/about/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("Orbital index: hovering a row lights its orbit", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  const first = page.locator("[data-row]").first();
  const id = await first.getAttribute("data-row");
  await first.hover();
  await expect(page.locator("[data-orbital]")).toHaveAttribute("data-active", id!);
  await expect(page.locator(`.system[data-orbit="${id}"]`)).toHaveClass(/is-active/);
});
