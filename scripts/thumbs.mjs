// Thumbnails for the archive listing.
//
// The archive shows one image per article. The originals under public/images
// are up to 1280px and about 120 KB each, which is far too much for a list of
// eighty-eight rows, so every cover is cut down to a 480x360 WebP here and the
// listing loads those instead. Runs before `astro build`; it is idempotent, so
// a daily sync only pays for the images it added.
import { readdir, readFile, mkdir, stat } from 'node:fs/promises';
import { join, basename, extname } from 'node:path';
import sharp from 'sharp';

const SRC = 'public/images';
const OUT = 'public/thumbs';
const W = 480;
const H = 360;
const QUALITY = 72;

const exists = async (p) => {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
};

// Every cover the posts actually reference, in the form they store it.
const postsDir = 'src/content/posts';
const names = new Set();
for (const f of await readdir(postsDir)) {
  if (extname(f) !== '.md') continue;
  const text = await readFile(join(postsDir, f), 'utf8');
  const m = text.match(/^cover:\s*"([^"]+)"/m);
  if (!m || !m[1]) continue;
  names.add(basename(m[1]));
}

await mkdir(OUT, { recursive: true });

let made = 0;
let kept = 0;
let missing = 0;
for (const name of [...names].sort()) {
  const from = join(SRC, name);
  const to = join(OUT, name.replace(/\.(webp|jpe?g|png)$/i, '.webp'));
  if (!(await exists(from))) {
    missing += 1;
    continue;
  }
  if (await exists(to)) {
    const [a, b] = await Promise.all([stat(from), stat(to)]);
    if (b.mtimeMs >= a.mtimeMs) {
      kept += 1;
      continue;
    }
  }
  await sharp(from)
    .rotate()
    .resize(W, H, { fit: 'cover', position: 'attention' })
    .webp({ quality: QUALITY, effort: 4 })
    .toFile(to);
  made += 1;
}

console.log(`thumbs: ${made} made, ${kept} current, ${missing} covers missing on disk`);
