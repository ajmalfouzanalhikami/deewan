import { getCollection, render } from 'astro:content';
import { mlDate, year, readingTime } from './site';

export type Post = Awaited<ReturnType<typeof allPosts>>[number];

export async function allPosts() {
  const now = Date.now();
  const posts = (await getCollection('posts'))
    .filter((p) => !p.data.draft)
    .filter((p) => !p.data.publishAt || new Date(p.data.publishAt).getTime() <= now)
    .sort((a, b) => new Date(b.data.date).getTime() - new Date(a.data.date).getTime());
  return posts;
}

export function labelCounts(posts: Awaited<ReturnType<typeof allPosts>>) {
  const m = new Map<string, number>();
  for (const p of posts) for (const l of p.data.labels) m.set(l, (m.get(l) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ml'));
}

export function byYear(posts: Awaited<ReturnType<typeof allPosts>>) {
  const m = new Map<number, typeof posts>();
  for (const p of posts) {
    const y = year(p.data.date);
    if (!m.has(y)) m.set(y, []);
    m.get(y)!.push(p);
  }
  return [...m.entries()].sort((a, b) => b[0] - a[0]);
}

export function meta(p: { data: { wordCount: number; date: string } }) {
  return { dateText: mlDate(p.data.date), minutes: readingTime(p.data.wordCount) };
}

export { render };
