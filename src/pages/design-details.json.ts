import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { categoriesOf } from '../utils/categories';

/**
 * Every shirt of the gallery in the shape /xem reads (like liveDesigns). The host can hold a product page nobody has
 * opened since the last publish for 10-40 s; /xem shows that shirt from this one file instead (utils/page-cache.ts).
 */
export const GET: APIRoute = async () => {
  const designs: Record<string, unknown> = {};
  for (const { id, data } of await getCollection('gallery')) {
    designs[data.title.toUpperCase()] = {
      id,
      title: data.title,
      alt: data.alt,
      description: data.description,
      categories: categoriesOf(data),
      date: data.date,
      cloudinaryUrl: data.src,
      driveId: data.driveId || '',
      r2Key: data.r2Key || '',
      hdKey: data.hdKey || '',
    };
  }
  return new Response(JSON.stringify(designs), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
