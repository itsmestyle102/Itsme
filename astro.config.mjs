// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

const isDev = import.meta.env.DEV;

// https://astro.build/config
export default defineConfig({
  site: 'https://itsme102.pages.dev',
  base: '/',
  prefetch: { defaultStrategy: 'viewport' },
  vite: { plugins: [tailwindcss()] },
  // Authorizing remote images
  image: { remotePatterns: [{ protocol: 'https' }] },
});
