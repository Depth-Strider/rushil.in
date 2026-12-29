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

test("M4: the intro never traps the page, even if scripts fail", async ({ page }) => {
  // Block every script file and stop the intro's own inline module from finishing.
  await page.route("**/_astro/*.js", (r) => r.abort());
  await page.addInitScript(() => {
    window.addEventListener("DOMContentLoaded", () => document.querySelector("[data-intro-skip]")?.remove());
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-intro", "done", { timeout: 12_000 });
  await expect(page.locator("[data-intro-screen]")).toBeHidden();
});

for (const [name, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test(`M5: the intro's name is the header's wordmark and lands exactly on it (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-intro", "leaving", { timeout: 12_000 });
    const gap = await page.evaluate(async () => {
      const mark = document.querySelector("[data-intro-name-inner] svg")!;
      const target = document.querySelector("[data-intro-target] svg")!;
      const flight = document.querySelector("[data-intro-name-inner]")!.getAnimations()[0];
      flight.pause();
      flight.currentTime = 1149.99;
      const a = mark.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      return {
        box: Math.max(
          ...(["left", "top", "width", "height"] as const).map((side) => Math.abs(a[side] - b[side])),
        ),
        sameArtwork:
          [...mark.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("") ===
          [...target.querySelectorAll("path")].map((p) => p.getAttribute("d")).join(""),
      };
    });
    expect(gap.box).toBeLessThan(0.5);
    expect(gap.sameArtwork).toBe(true);
  });
}
