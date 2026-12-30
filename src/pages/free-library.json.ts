import type { APIRoute } from 'astro';
import freeLibrary from '../data/free-library.json';

export const GET: APIRoute = () =>
  new Response(JSON.stringify(freeLibrary), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
