import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Vite plugin that strips `.html` extensions in development (301 redirect)
 * so legacy URLs like `/index.html`, `/product.html?slug=...`, `/admin.html`
 * always resolve to clean extensionless routes (`/`, `/product/...`, `/admin`).
 */
function cleanHtmlUrlRedirectPlugin() {
  const legacyMap = {
    '/index.html': '/',
    '/cart.html': '/cart',
    '/payment.html': '/checkout',
    '/user.html': '/account',
    '/admin.html': '/admin',
  };

  return {
    name: 'kainea-clean-url-redirect',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url) return next();
        const [pathname, query = ''] = req.url.split('?');
        const qs = query ? `?${query}` : '';

        if (pathname === '/product.html') {
          const params = new URLSearchParams(query);
          const idOrSlug = params.get('slug') || params.get('id') || 'helong-bustier-gown';
          res.writeHead(301, { Location: `/product/${encodeURIComponent(idOrSlug)}` });
          res.end();
          return;
        }

        if (legacyMap[pathname]) {
          res.writeHead(301, { Location: `${legacyMap[pathname]}${qs}` });
          res.end();
          return;
        }

        return next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    cleanHtmlUrlRedirectPlugin(),
    react({
      babel: {
        babelrc: false,
        configFile: false,
      },
    }),
  ],
  appType: 'spa',
  css: {
    postcss: {
      plugins: [],
    },
  },
  server: {
    host: true,
    port: 3000,
    strictPort: false,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
