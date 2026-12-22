#!/usr/bin/env tsx

import fs from 'fs';
import https from 'https';
import http from 'http';
import { URL } from 'url';
import { findStyleMeta } from '../src/data/styles';
import { resolveInitialImage } from '../src/utils/url';

interface GalleryImage {
  src: string;
  alt: string;
  title: string;
  description: string;
  categories: string[];
  keywords?: string[];
  date: string;
  photographer: string;
  photographerLink?: string;
  driveId?: string;
  r2Key?: string;
}

interface ValidationResult {
  index: number;
  title: string;
  url: string;
  status: number;
  ok: boolean;
  error?: string;
}

const galleryData: GalleryImage[] = JSON.parse(
  fs.readFileSync('./src/data/gallery.json', 'utf8'),
);

console.log(`\n🔍 Checking ${galleryData.length} ITSME gallery entries...\n`);

// 1. Metadata & duplicate validation
const seenTitles = new Set<string>();
const seenUrls = new Set<string>();
let metaWarnings = 0;

galleryData.forEach((item, idx) => {
  const tKey = item.title.trim().toLowerCase();
  if (seenTitles.has(tKey)) {
    console.warn(`⚠️  Duplicate title at #${idx + 1}: ${item.title}`);
    metaWarnings++;
  }
  seenTitles.add(tKey);

  if (seenUrls.has(item.src)) {
    console.warn(`⚠️  Duplicate URL at #${idx + 1}: ${item.title}`);
    metaWarnings++;
  }
  seenUrls.add(item.src);

  for (const cat of item.categories || []) {
    if (!findStyleMeta(cat)) {
      console.warn(`⚠️  Unrecognized category "${cat}" in ${item.title}`);
      metaWarnings++;
    }
  }
});

function checkImageUrl(
  imageData: GalleryImage,
  index: number,
  redirectsLeft = 3,
  targetUrl?: string,
): Promise<ValidationResult> {
  return new Promise((resolve) => {
    const primaryUrl =
      targetUrl ||
      resolveInitialImage({
        src: imageData.src,
        r2Key: imageData.r2Key,
        driveId: imageData.driveId,
        width: 720,
      }).src;
    let url: URL;
    try {
      url = new URL(primaryUrl);
    } catch (err: any) {
      console.log(`❌ #${index + 1} ${imageData.title} - INVALID URL: ${err.message}`);
      resolve({
        index: index + 1,
        title: imageData.title,
        url: primaryUrl,
        status: 0,
        ok: false,
        error: 'Invalid URL',
      });
      return;
    }

    const client = url.protocol === 'https:' ? https : http;
    const req = client.request(url, { method: 'HEAD' }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location && redirectsLeft > 0) {
        const nextUrl = new URL(res.headers.location, url).toString();
        resolve(checkImageUrl(imageData, index, redirectsLeft - 1, nextUrl));
        return;
      }

      const isOk = status >= 200 && status < 300;
      console.log(
        `${isOk ? '✅' : '❌'} #${index + 1} ${imageData.title} - ${status} ${res.statusMessage || 'Unknown'}`,
      );

      resolve({
        index: index + 1,
        title: imageData.title,
        url: imageData.src,
        status,
        ok: isOk,
      });
    });

    req.on('error', (err: Error) => {
      console.log(`❌ #${index + 1} ${imageData.title} - ERROR: ${err.message}`);
      resolve({
        index: index + 1,
        title: imageData.title,
        url: imageData.src,
        status: 0,
        ok: false,
        error: err.message,
      });
    });

    req.setTimeout(10000, () => {
      console.log(`⏰ #${index + 1} ${imageData.title} - TIMEOUT`);
      req.destroy();
      resolve({
        index: index + 1,
        title: imageData.title,
        url: imageData.src,
        status: 0,
        ok: false,
        error: 'Timeout',
      });
    });

    req.end();
  });
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, idx: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const current = cursor++;
      results[current] = await fn(items[current], current);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function validateImages(): Promise<void> {
  try {
    const results = await runWithConcurrency(galleryData, 10, (img, idx) =>
      checkImageUrl(img, idx),
    );

    const successful = results.filter((r) => r.ok);
    const failed = results.filter((r) => !r.ok);

    console.log(`\n📊 Summary:`);
    console.log(`✅ Successful URLs : ${successful.length}`);
    console.log(`❌ Failed URLs     : ${failed.length}`);
    console.log(`⚠️  Metadata warns  : ${metaWarnings}`);

    if (failed.length > 0) {
      console.log(`\n❌ Failed images:`);
      failed.forEach((f) => {
        console.log(`  - #${f.index} ${f.title}: ${f.url}${f.error ? ` (${f.error})` : ''}`);
      });
    }

    console.log(`\n✨ Check complete!\n`);
    process.exit(failed.length > 0 ? 1 : 0);
  } catch (error) {
    console.error('❌ Error during validation:', error);
    process.exit(1);
  }
}

validateImages();
