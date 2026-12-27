import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    updated: z.string().optional(),
    labels: z.array(z.string()).default([]),
    slug: z.string(),
    bloggerUrl: z.string().optional(),
    cover: z.string().default(''),
    excerpt: z.string().default(''),
    wordCount: z.number().default(0),
    commentCount: z.number().default(0),
    draft: z.boolean().default(false),
    publishAt: z.string().optional(),
    audio: z.string().optional(),
    audioDuration: z.number().optional(),
  }),
});

export const collections = { posts };
