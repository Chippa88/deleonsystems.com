import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const REPO_ROOT = resolve(__dirname, '..');
const STATIC_PREFIXES = ['/data/', '/blog/', '/work/', '/notes/', '/resume/', '/privacy/', '/terms/', '/portfolio/', '/assets/'];

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
};

/** Serves repo-root data/ and legacy static portfolio routes during `vite dev`. */
function serveRepoStatic(): Plugin {
  return {
    name: 'serve-repo-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url?.split('?')[0] ?? '';
        if (!STATIC_PREFIXES.some((p) => rawUrl.startsWith(p))) return next();
        const rel = decodeURIComponent(rawUrl).replace(/^\/+/, '');
        let candidate = resolve(REPO_ROOT, rel);
        if (!candidate.startsWith(REPO_ROOT)) return next();
        if (existsSync(candidate) && statSync(candidate).isDirectory()) {
          candidate = join(candidate, 'index.html');
        }
        if (!existsSync(candidate) || !statSync(candidate).isFile()) return next();
        const mime = MIME[extname(candidate).toLowerCase()] ?? 'application/octet-stream';
        res.setHeader('Content-Type', mime);
        createReadStream(candidate).pipe(res);
      });
    },
  };
}

export default defineConfig({
  root: resolve(__dirname),
  base: '/',
  plugins: [react(), serveRepoStatic()],
  build: {
    outDir: resolve(REPO_ROOT, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 100000,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router'],
          query: ['@tanstack/react-query'],
          geo: ['d3-geo', 'topojson-client', 'us-atlas/states-10m.json'],
          validation: ['zod'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
