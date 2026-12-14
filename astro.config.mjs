// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { categories } from './src/data/categories.ts';
import { tools } from './src/data/tools.ts';

// Keep empty categories (noindex) and the 404 page out of the sitemap.
const emptyCategories = categories
  .filter((c) => !tools.some((t) => t.category === c.slug))
  .map((c) => `/category/${c.slug}/`);

export default defineConfig({
  site: 'https://toolyana.com',
  integrations: [
    react(),
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith('/404/') && !emptyCategories.some((p) => page.endsWith(p)),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
