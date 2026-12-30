import type { APIRoute } from 'astro';
import freePrints from '../data/free-library.json';
import prints from '../data/prints.json';
import { normalizePrintCode } from '../utils/print-code.mjs';

export const GET: APIRoute = () => {
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const item of [...prints, ...freePrints]) {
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
