// @ts-check
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { fileURLToPath } from "node:url";
import site from "./src/config/site.json" with { type: "json" };

export default defineConfig({
  site: site.url,
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
  integrations: [sitemap()],
  // Maths in Markdown: $...$ inline, $$...$$ on its own line. Rendered to HTML at build time.
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    // Code blocks follow the site theme: both palettes are written into the HTML and
    // design/base.css picks one (see ".astro-code").
    shikiConfig: {
      themes: { light: "github-light-high-contrast", dark: "github-dark-dimmed" },
      defaultColor: false,
    },
  },
  vite: {
    resolve: {
      alias: { "@design": fileURLToPath(new URL("../../design", import.meta.url)) },
    },
  },
});
