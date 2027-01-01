// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://itsme.style',
  base: '/',
  prefetch: false, // src/utils/page-cache.ts does it, so a tap never downloads the page twice
  vite: { plugins: [tailwindcss()] },
  image: { remotePatterns: [{ protocol: 'https' }] },
});
