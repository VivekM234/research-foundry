import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Social crawlers need absolute image URLs. Vercel exposes the production domain at build time;
// set SITE_URL to override. Without either, the image path stays relative.
const siteUrl = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/$/, '');

const socialUrls = () => ({
  name: 'social-urls',
  transformIndexHtml: (html) => ({
    html: html.replaceAll('__SITE_URL__', siteUrl),
    tags: siteUrl
      ? [
          { tag: 'link', attrs: { rel: 'canonical', href: `${siteUrl}/` }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: `${siteUrl}/` }, injectTo: 'head' },
        ]
      : [],
  }),
});

export default defineConfig({
  plugins: [react(), tailwindcss(), socialUrls()],
  base: '/',
  build: {
    outDir: '../web/dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8766',
    },
  },
});
