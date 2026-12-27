import type { APIRoute } from 'astro';
import { allPosts } from '../lib/posts';
import { url, SITE, displayTitle } from '../lib/site';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const GET: APIRoute = async (ctx) => {
  const posts = await allPosts();
  const origin = ctx.site ?? new URL('https://ajmalfouzanalhikami.github.io');
  const abs = (p: string) => new URL(p, origin).href;
  const items = posts
    .slice(0, 40)
    .map((p) => {
      const link = abs(url(`${p.data.slug}/`));
      return `    <item>
      <title>${esc(displayTitle(p.data.title, p.data.date))}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${new Date(p.data.date).toUTCString()}</pubDate>
      ${p.data.labels.map((l) => `<category>${esc(l)}</category>`).join('\n      ')}
      <description>${esc(p.data.excerpt)}</description>
    </item>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(SITE.title)} — ${esc(SITE.author)}</title>
    <link>${abs(url('/'))}</link>
    <description>${esc(SITE.description)}</description>
    <language>ml</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${abs(url('rss.xml'))}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
