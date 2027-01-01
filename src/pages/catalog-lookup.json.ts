import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import printsData from '../data/prints.json';
import { printPageUrl } from '../utils/pins';
import { resolveInitialImage, withBase } from '../utils/url';

export interface CatalogLookupEntry {
  id: string;
  code: string;
  thumb: string;
  provider: string;
  cldSrc: string;
  driveId: string;
  r2Key: string;
  url: string;
}

export const GET: APIRoute = async () => {
  const { BASE_URL } = import.meta.env;
  const lookup: Record<string, CatalogLookupEntry> = {};

  const navCollection = await getCollection('gallery');
  for (const entry of navCollection) {
    const img = { ...entry.data, id: entry.id };
    const init = resolveInitialImage({
      src: img.src,
      r2Key: img.r2Key,
      driveId: img.driveId,
      width: 240,
    });
    lookup[img.title.toUpperCase()] = {
      id: img.id,
      code: img.title,
      thumb: init.src,
      provider: init.provider,
      cldSrc: img.src,
      driveId: img.driveId || '',
      r2Key: img.r2Key || '',
      url: withBase(BASE_URL, 'image', img.id),
    };
  }

  for (const print of printsData) {
    const init = resolveInitialImage({
      src: print.src,
      r2Key: print.r2Key,
      driveId: print.driveId,
      width: 240,
    });
    lookup[print.code] = {
      id: print.id,
      code: print.code,
      thumb: init.src,
      provider: init.provider,
      cldSrc: print.src,
      driveId: print.driveId || '',
      r2Key: print.r2Key || '',
      url: printPageUrl(BASE_URL, print.code),
    };
  }

  return new Response(JSON.stringify(lookup), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
