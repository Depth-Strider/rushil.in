import { expect, test } from "@playwright/test";

test("Intro plays once per visit and can be skipped", async ({ page }) => {
  await page.goto("/");
  const skip = page.locator("[data-intro-skip]");
  await expect(skip).toBeVisible();
  await skip.click();
  await expect(page.locator("html")).toHaveAttribute("data-intro", "done");
  await page.reload();
  await expect(page.locator("[data-intro-skip]")).toBeHidden();
});

test("Intro is skipped for reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveAttribute("data-intro", "playing");
  await context.close();
});

test("Pause motion button persists", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("intro-seen", "1"));
  await page.goto("/");
  const toggle = page.locator("[data-motion-toggle]");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/motion-off/);
});
