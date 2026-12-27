# ദീവാൻ — Deewan

The Malayalam literary blog of Ajmal Fouzan Alhikami, rebuilt as its own site.
Source of every post: the original blog at <https://deewanbyfouzan.blogspot.com>, pulled from
Blogger's own JSON feed and converted without editing a word of the text.

Live: <https://ajmalfouzanalhikami.github.io/deewan/>

## What is here

- `src/content/posts/` — all 87 posts as Markdown files (frontmatter: title, date, labels, slug, cover, excerpt, word count).
- `src/pages/` — home, article pages (`/YYYY/MM/slug/`), archive, library, label pages, search, about, studio, 404, RSS, sitemap, search index.
- `src/data/` — imported old comments, series lists.
- `public/images/` — every image from the old blog, localised and converted to WebP.
- `public/og/` — a social card for every post (regenerate with `python3 scripts/og.py`).
- `public/app.js` — reader settings, search, quote cards, page-turn mode, listening, and the rest.
- `.github/workflows/deploy.yml` — builds and publishes on every push, and every six hours.

## Adding a post

Either use `/studio/` on the site (paste a GitHub fine-grained token with Contents: read & write;
it is kept in that device's localStorage only), or add a `.md` file in `src/content/posts/`.

Frontmatter:

```yaml
---
title: "തലക്കെട്ട്"
date: "2027-01-01T10:00:00+05:30"
labels: ["വിഷയം"]
slug: "2027/01/ente-lekhanam"
cover: "/deewan/images/xxxx.webp"
excerpt: "ആദ്യ വരികൾ"
wordCount: 500
commentCount: 0
---
```

`publishAt` (ISO date) keeps a post hidden until that time; the six-hourly rebuild then publishes it.

## Notes

- Blogger cannot issue server-side 301 redirects. Old URLs stay on the blog; the site mirrors the
  original path (`/2026/12/blog-post_23.html` → `/deewan/2026/12/blog-post_23/`).
- No AI summaries or translations are generated. Nothing on the site is written by a machine.
