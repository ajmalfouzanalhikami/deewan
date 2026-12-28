// Root builds: post content carries /deewan/ prefixes written for the
// GitHub Pages sub-path. When the site is built for the root of a host
// (BASE_PATH="/"), strip that prefix from the built output so images and
// audio resolve. The GitHub Pages build (default base /deewan) is untouched.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const base = process.env.BASE_PATH ?? '/deewan';
if (base !== '/' && base !== '') {
  console.log(`rewrite-base: base is "${base}", nothing to do`);
  process.exit(0);
}

const DIST = 'dist';
const EXTS = new Set(['.html', '.xml', '.json', '.css', '.js']);
let files = 0;
let refs = 0;

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(p);
      continue;
    }
    if (!EXTS.has(extname(entry.name))) continue;
    const before = await readFile(p, 'utf8');
    if (!before.includes('/deewan/')) continue;
    const after = before.split('/deewan/').join('/');
    await writeFile(p, after);
    files += 1;
    refs += before.split('/deewan/').length - 1;
  }
}

await walk(DIST);
console.log(`rewrite-base: ${refs} references in ${files} files rewritten for a root build`);
