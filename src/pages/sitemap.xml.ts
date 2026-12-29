import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { ALL_STYLES, getStyleSlug } from '../data/styles';
import { categoriesOf } from '../utils/categories';
import { SITE_CONFIG } from '../config/site';
import { resolveInitialImage } from '../utils/url';

function xmlEscape(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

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

  const entries: string[] = [
    `  <url>\n    <loc>${xmlEscape(`${base}/`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    `  <url>\n    <loc>${xmlEscape(`${base}/bo-suu-tap`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`,
    `  <url>\n    <loc>${xmlEscape(`${base}/kho-hinh-in-2d`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`,
    `  <url>\n    <loc>${xmlEscape(`${base}/chinh-sach-bao-mat`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>`,
  ];

  for (const slug of categorySlugs) {
    entries.push(
      `  <url>\n    <loc>${xmlEscape(`${base}/category/${slug}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`,
    );
  }

  for (const img of images) {
    const imgLoc = resolveInitialImage({
      src: img.src,
      r2Key: img.r2Key,
      driveId: img.driveId,
      width: 1200,
    }).src;
    entries.push(
      `  <url>\n    <loc>${xmlEscape(`${base}/image/${img.id}`)}</loc>\n    <lastmod>${xmlEscape(img.date || today)}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n    <image:image>\n      <image:loc>${xmlEscape(imgLoc)}</image:loc>\n      <image:title>${xmlEscape(img.title)}</image:title>\n      <image:caption>${xmlEscape(img.alt || img.description)}</image:caption>\n    </image:image>\n  </url>`,
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
