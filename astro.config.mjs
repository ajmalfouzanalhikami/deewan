import { defineConfig } from 'astro/config';

// Deploy base. Override with BASE_PATH when the site moves to a custom domain.
const BASE = process.env.BASE_PATH ?? '/deewan';

export default defineConfig({
  site: 'https://ajmalfouzanalhikami.github.io',
  base: BASE,
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  compressHTML: true,
  markdown: { shikiConfig: { theme: 'github-light' } },
});
