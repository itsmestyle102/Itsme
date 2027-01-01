import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file } from 'astro/loaders';
import { slugify } from './utils/slug';

const gallery = defineCollection({
  loader: file('src/data/gallery.json', {
    parser: (text) => {
      const data = JSON.parse(text);
      return data.map((item: any) => ({
        ...item,
        id: slugify(item.title),
      }));
    },
  }),
  schema: z.object({
    src: z.string(),
    alt: z.string(),
    title: z.string(),
    description: z.string(),
    categories: z.array(z.string()).min(1),
    keywords: z.array(z.string()).optional(),
    date: z.string(),
    uploadedAt: z.string().optional(),
    photographer: z.string(),
    photographerLink: z.string().optional(),
    driveId: z.string().optional(),
    r2Key: z.string().optional(),
    thumbKey: z.string().optional(),
    printPngUrl: z.string().optional(),
    printCode: z.string().optional(),
    printR2Key: z.string().optional(),
  }),
});

export const collections = { gallery };
