import type { APIRoute } from 'astro';
import { allPosts, labelCounts } from '../lib/posts';
import { url, labelSlug } from '../lib/site';

export const GET: APIRoute = async (ctx) => {
  const posts = await allPosts();
  const labels = labelCounts(posts);
  const origin = ctx.site ?? new URL('https://ajmalfouzanalhikami.github.io');
  const abs = (p: string) => new URL(p, origin).href;
  const urls: string[] = [url('/'), url('start/'), url('archive/'), url('library/'), url('labels/'), url('search/'), url('about/')];
  // The label pages are filed under the slug, not the raw name: a label with a
  // '/' in it lives at U+2215 in the URL, so encoding the raw name pointed the
  // sitemap at a 404 for every such label.
  for (const l of labels) urls.push(url(`labels/${encodeURIComponent(labelSlug(l[0]))}/`));
  for (const p of posts) urls.push(url(`${p.data.slug}/`));
  const body = urls
    .map((u) => `  <url><loc>${abs(u)}</loc></url>`)
    .join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  );
};
