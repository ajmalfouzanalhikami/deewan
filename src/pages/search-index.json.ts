import type { APIRoute } from 'astro';
import { allPosts } from '../lib/posts';
import { url, mlDate, displayTitle, plain } from '../lib/site';

export const GET: APIRoute = async () => {
  const posts = await allPosts();
  const data = {
    count: posts.length,
    posts: posts.map((p) => {
      const raw = (p.body || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
      return {
        title: displayTitle(p.data.title, p.data.date),
        url: url(`${p.data.slug}/`),
        date: p.data.date,
        dateText: mlDate(p.data.date),
        year: new Date(p.data.date).getFullYear(),
        labels: p.data.labels,
        text: plain(raw, 4000),
      };
    }),
  };
  return new Response(JSON.stringify(data), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
