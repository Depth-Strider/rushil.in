// @ts-check
import { defineConfig } from "astro/config";
import { fileURLToPath } from "node:url";
import site from "../main/src/config/site.json" with { type: "json" };

export default defineConfig({
  site: site.profileUrl,
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
  vite: {
    resolve: {
      alias: { "@design": fileURLToPath(new URL("../../design", import.meta.url)) },
    },
  },
});
