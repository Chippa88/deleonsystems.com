/**
 * Post-build step for GitHub Pages static deployment compatibility:
 *   1. Copies custom domain CNAME and all validated JSON data feeds into dist/.
 *   2. Preserves every legacy static portfolio directory (/blog, /work, /notes,
 *      /resume) and legacy /assets files verbatim so existing URLs never break.
 *   3. Emits per-route index.html shells with route-specific SEO metadata,
 *      OpenGraph tags and canonical links (so GitHub Pages returns HTTP 200 on
 *      every deep link without hash routing).
 *   4. Emits dist/404.html (SPA fallback), dist/robots.txt and dist/sitemap.xml.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = join(ROOT, 'dist');
const SITE_URL = 'https://deleonsystems.com';

interface RouteMeta {
  path: string;
  title: string;
  description: string;
}

const ROUTES: RouteMeta[] = [
  {
    path: '/explorer',
    title: 'Opportunity Intelligence Explorer · DeLeon Systems',
    description:
      'Search, filter and export verified federal contract renewals, business funding opportunities, bid solicitations and expansion signals.',
  },
  {
    path: '/map',
    title: 'Interactive Opportunity Map · DeLeon Systems',
    description:
      'Explore geographic distribution of verified federal contract renewals, grants, bids and expansion signals across the United States.',
  },
  {
    path: '/contract-renewals',
    title: 'Government Contract Renewal Tracker · DeLeon Systems',
    description:
      'Track expiring federal contracts across Oklahoma, Arkansas, Kansas and Missouri sourced directly from USAspending.gov.',
  },
  {
    path: '/funding',
    title: 'Business Funding Discovery · DeLeon Systems',
    description:
      'Discover open federal grants and cooperative agreements eligible for small businesses and for-profit organizations, sourced from Grants.gov.',
  },
  {
    path: '/bid-watch',
    title: 'Bid Watch · DeLeon Systems',
    description: 'Monitor active public RFPs, IFBs and RFQs with response deadline tracking and SAM.gov ingestion readiness.',
  },
  {
    path: '/expansion-watch',
    title: 'Expansion Watch · DeLeon Systems',
    description: 'Monitor commercial building permits, zoning dockets, utility capacity upgrades and expansion signals.',
  },
  {
    path: '/gpu-lab',
    title: 'GPU Benchmark Laboratory · DeLeon Systems',
    description:
      'Audited NVIDIA GB10 decode telemetry (Basalt v0.12.0 + Qwen4-35B-A3B-NVFP4), in-browser lane verification and rental cost sensitivity modeling.',
  },
  {
    path: '/reports',
    title: 'Intelligence Reports Library · DeLeon Systems',
    description:
      'Data-derived commercial intelligence briefings computed directly from verified USAspending, Grants.gov and GPU benchmark telemetry.',
  },
  {
    path: '/pricing',
    title: 'Pricing · DeLeon Systems',
    description: 'One-time offers: Missouri Bid Watch $79, Corridor Radar $149, and BillRound Recovery Review $299.',
  },
  {
    path: '/billing',
    title: 'Workspace, Subscriptions & Payment Integration · DeLeon Systems',
    description: 'Buy one-time offers through Stripe Payment Links and manage saved watchlists and alert rules.',
  },
  {
    path: '/founder',
    title: 'Chip Sineath — Founder Portfolio · DeLeon Systems',
    description:
      'James "Chip" Sineath — business operations, operational excellence, enterprise technology operations and DeLeon Systems selected work.',
  },
  {
    path: '/publications',
    title: 'Research & Technical Publications · DeLeon Systems',
    description:
      'Searchable archive of DeLeon Systems engineering blog posts, operational case studies, field notes and GPU inference benchmark studies.',
  },
];

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function applyRouteMeta(baseHtml: string, route: RouteMeta): string {
  const canonical = `${SITE_URL}${route.path}`;
  return baseHtml
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(route.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${escapeAttr(route.description)}" />`,
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${escapeAttr(route.title)}" />`,
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${escapeAttr(route.description)}" />`,
    )
    .replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${canonical}" />`,
    );
}

function collectLegacyUrls(dir: string, prefix: string): string[] {
  const out: string[] = [];
  const full = join(ROOT, dir);
  if (!existsSync(full)) return out;
  if (existsSync(join(full, 'index.html'))) out.push(`${prefix}/`);
  for (const entry of readdirSync(full)) {
    const child = join(full, entry);
    if (statSync(child).isDirectory() && existsSync(join(child, 'index.html'))) {
      out.push(`${prefix}/${entry}/`);
    }
  }
  return out;
}

function main() {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  // 1. Copy CNAME and data/
  if (existsSync(join(ROOT, 'CNAME'))) {
    cpSync(join(ROOT, 'CNAME'), join(DIST, 'CNAME'));
  }
  cpSync(join(ROOT, 'data'), join(DIST, 'data'), { recursive: true });

  // 2. Preserve legacy static directories verbatim
  for (const dir of ['blog', 'work', 'notes', 'resume', 'privacy', 'terms', 'portfolio']) {
    if (existsSync(join(ROOT, dir))) {
      cpSync(join(ROOT, dir), join(DIST, dir), { recursive: true });
    }
  }

  // Copy legacy /assets files without overwriting Vite's built /assets bundles
  const legacyAssets = join(ROOT, 'assets');
  const distAssets = join(DIST, 'assets');
  mkdirSync(distAssets, { recursive: true });
  if (existsSync(legacyAssets)) {
    for (const file of readdirSync(legacyAssets)) {
      const target = join(distAssets, file);
      if (!existsSync(target)) {
        cpSync(join(legacyAssets, file), target, { recursive: true });
      }
    }
  }

  // 3. Emit per-route HTML shells with route-specific SEO tags + 404.html
  const baseHtml = readFileSync(join(DIST, 'index.html'), 'utf8');
  for (const route of ROUTES) {
    const routeDir = join(DIST, route.path.replace(/^\/+/, ''));
    mkdirSync(routeDir, { recursive: true });
    writeFileSync(join(routeDir, 'index.html'), applyRouteMeta(baseHtml, route));
  }
  const reportSlugs = [
    'regional-federal-contract-renewal-pipeline',
    'federal-small-business-funding-landscape',
    'nvidia-gb10-local-inference-economics',
    'oklahoma-expansion-brief',
  ];
  for (const slug of reportSlugs) {
    const routeDir = join(DIST, 'reports', slug);
    mkdirSync(routeDir, { recursive: true });
    writeFileSync(
      join(routeDir, 'index.html'),
      applyRouteMeta(baseHtml, {
        path: `/reports/${slug}`,
        title: 'Intelligence Reports Library · DeLeon Systems',
        description:
          'Data-derived commercial intelligence briefings computed directly from verified USAspending, Grants.gov and GPU benchmark telemetry.',
      }),
    );
  }
  writeFileSync(join(DIST, '404.html'), baseHtml);

  // 4. Emit robots.txt and sitemap.xml
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  const today = new Date().toISOString().slice(0, 10);
  const legacyUrls = [
    ...collectLegacyUrls('blog', '/blog'),
    ...collectLegacyUrls('work', '/work'),
    ...collectLegacyUrls('notes', '/notes'),
    ...collectLegacyUrls('resume', '/resume'),
    ...collectLegacyUrls('privacy', '/privacy'),
    ...collectLegacyUrls('terms', '/terms'),
    '/portfolio/',
  ];
  const allUrls = [
    '/',
    ...ROUTES.map((r) => r.path),
    ...reportSlugs.map((slug) => `/reports/${slug}`),
    ...legacyUrls,
  ];
  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    allUrls.map((u) => `  <url><loc>${SITE_URL}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') +
    `\n</urlset>\n`;
  writeFileSync(join(DIST, 'sitemap.xml'), sitemap);

  // Prevent Jekyll from ignoring files on GitHub Pages
  writeFileSync(join(DIST, '.nojekyll'), '');

  console.log(
    `[postbuild] Prepared GitHub Pages bundle: ${ROUTES.length} app routes, ${legacyUrls.length} legacy URLs, CNAME, data/, sitemap.xml, 404.html`,
  );
}

main();
