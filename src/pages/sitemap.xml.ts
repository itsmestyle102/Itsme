import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { ALL_STYLES, getStyleSlug } from '../data/styles';
import { categoriesOf } from '../utils/categories';
import { SITE_CONFIG } from '../config/site';

export const GET: APIRoute = async () => {
  const collection = await getCollection('gallery');
  const images = collection.map((a) => ({ ...a.data, id: a.id }));

  const categorySlugs = new Set<string>(ALL_STYLES.map((s) => s.slug));
  for (const img of images) {
    for (const c of categoriesOf(img)) {
      categorySlugs.add(getStyleSlug(c));
    }
  }

  const base = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);

  const urls: Array<{ loc: string; lastmod: string; priority: string }> = [
    { loc: `${base}/`, lastmod: today, priority: '1.0' },
  ];

  for (const slug of categorySlugs) {
    urls.push({
      loc: `${base}/category/${slug}`,
      lastmod: today,
      priority: '0.8',
    });
  }

  for (const img of images) {
    urls.push({
      loc: `${base}/image/${img.id}`,
      lastmod: img.date || today,
      priority: '0.7',
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) =>
      `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
