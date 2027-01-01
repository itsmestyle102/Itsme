// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  site: 'https://itsme.style',
  base: '/',
  prefetch: { defaultStrategy: 'hover' },
  vite: { plugins: [tailwindcss()] },
  image: { remotePatterns: [{ protocol: 'https' }] },
});
