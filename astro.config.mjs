import { defineConfig } from 'astro/config';

// Deploy base. Override with BASE_PATH when the site moves to a custom domain.
const BASE = process.env.BASE_PATH ?? '/deewan';

// Site address. Override with SITE_URL for a build that is not served from
// the GitHub Pages sub-path (for example a root host such as deewan.pages.dev).
const SITE = process.env.SITE_URL ?? 'https://ajmalfouzanalhikami.github.io';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  markdown: { shikiConfig: { theme: 'github-light' } },
});
