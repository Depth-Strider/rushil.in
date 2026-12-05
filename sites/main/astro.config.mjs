// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { fileURLToPath } from "node:url";
import site from "./src/config/site.json" with { type: "json" };

export default defineConfig({
  site: site.url,
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
  integrations: [sitemap()],
  vite: {
    resolve: {
      alias: { "@design": fileURLToPath(new URL("../../design", import.meta.url)) },
    },
  },
});
