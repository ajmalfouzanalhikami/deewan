/* Reads how many times each article has been opened, before the build.
   Counts live in Abacus, one key per post, incremented by the article page
   itself. This writes src/data/popular.json for the home page.

   It never fails the build: if the counter is unreachable the previous file
   stays, and an empty list simply hides the section. Set POPULAR=off to skip. */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const NS = 'deewan-ajf2027';
const API = 'https://abacus.jasoncameron.dev';
const OUT = 'src/data/popular.json';
const TOP = 5;

if (process.env.POPULAR === 'off') {
  console.log('popular: skipped (POPULAR=off)');
  process.exit(0);
}

const key = (slug) => 'post-' + slug.replace(/[^A-Za-z0-9_.-]/g, '-');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function slugs() {
  const dir = 'src/content/posts';
  const files = (await readdir(dir)).filter((f) => f.endsWith('.md'));
  const out = [];
  for (const f of files) {
    let text = '';
    try { text = await readFile(path.join(dir, f), 'utf8'); } catch { continue; }
    const m = text.match(/^slug:\s*"([^"]+)"/m);
    if (m) out.push(m[1]);
  }
  return out;
}

async function count(k) {
  const r = await fetch(`${API}/get/${NS}/${k}`, { cache: 'no-store' });
  if (r.status === 404) return 0;
  if (!r.ok) throw new Error(`${k}: HTTP ${r.status}`);
  const d = await r.json();
  return typeof d.value === 'number' ? d.value : 0;
}

try {
  const list = await slugs();
  const rows = [];
  for (const slug of list) {
    rows.push({ slug, count: await count(key(slug)) });
    await sleep(340); /* the API allows 30 requests per 10 seconds per IP */
  }
  const read = rows.filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, TOP);
  await writeFile(OUT, JSON.stringify(read, null, 1) + '\n');
  console.log(`popular: ${rows.filter((r) => r.count > 0).length} of ${rows.length} articles have reads; wrote ${read.length}`);
} catch (e) {
  console.log(`popular: skipped (${e.message}); keeping the previous ${OUT}`);
}
