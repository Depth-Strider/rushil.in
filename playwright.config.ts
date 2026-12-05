import { defineConfig, devices } from "@playwright/test";

// Runs against a fixture build of the main site: `npm run test:e2e` builds it first.
export default defineConfig({
  testDir: "tests/e2e",
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4321" },
  webServer: {
    command: "npm run preview -w sites/main -- --port 4321",
    url: "http://localhost:4321",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {}),
      },
    },
  ],
});
