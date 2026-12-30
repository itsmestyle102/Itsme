import type { APIRoute } from 'astro';
import { CATALOG_WITH_FREE } from '../data/free-library';
import { normalizePrintCode } from '../utils/print-code.mjs';

export const GET: APIRoute = () => {
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const item of CATALOG_WITH_FREE) {
    const code = normalizePrintCode(item?.code);
    if (code && !seen.has(code)) {
      seen.add(code);
      codes.push(code);
    }
  }
  return new Response(JSON.stringify({ codes }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
