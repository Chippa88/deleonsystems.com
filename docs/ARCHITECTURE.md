# DeLeon Systems Commercial Intelligence Platform — Architecture

## 1. Architectural Goals

1. **Commercial utility on static infrastructure:** Deliver a responsive, searchable, map-enabled enterprise intelligence application hosted on GitHub Pages with custom domain `deleonsystems.com` (`CNAME` preserved) and zero mandatory runtime servers.
2. **Strict separation of concerns:** Isolate presentation (`app/src/pages`, `app/src/components`), pure domain logic (`app/src/domain`), structured data feeds (`data/`), ingestion automation (`scripts/ingest/`), and external service adapters (`app/src/services/adapters/`).
3. **Data integrity by construction:** Validate every commercial opportunity against a single Zod schema (`app/src/domain/opportunity.ts`) at three boundaries — ingestion time, CI validation (`npm run data:validate`), and runtime browser load (`app/src/services/feedService.ts`).
4. **Zero frontend secrets:** All API keys (`SAM_API_KEY`, future Stripe secret keys, webhook secrets, SMTP keys) remain strictly in server/CI environments. Frontend configuration (`app/src/services/config.ts`) explicitly rejects Stripe `sk_*` keys even if misconfigured.
5. **100% legacy portfolio preservation:** All existing static HTML pages (`/work/*`, `/notes/*`, `/blog/*`, `/resume/*`) and assets (`/assets/stack.webp`, `/assets/chip-sineath-public-resume.pdf`, etc.) remain untouched in Git and are copied verbatim into `dist/`.

---

## 2. Repository Structure

```text
deleonsystems.com/
├── app/
│   ├── index.html                  # SPA entry with base SEO, OpenGraph & Organization JSON-LD
│   ├── vite.config.ts              # Vite 7 config, manual vendor chunks & dev middleware for /data + legacy routes
│   └── src/
│       ├── domain/                 # Pure, framework-free TypeScript modules
│       │   ├── opportunity.ts      # Canonical v1 Opportunity, FeedEnvelope & Manifest Zod schemas
│       │   ├── filters.ts          # Search tokenization, multi-facet filtering, sorting & URL query sync
│       │   ├── geo.ts              # USPS region reference & FIPS mapping for Albers USA map
│       │   ├── sectors.ts          # Deterministic NAICS & Grants.gov category → sector mapping
│       │   ├── csv.ts              # RFC 4180 CSV serializer with formula-injection neutralization
│       │   ├── format.ts           # UTC-stable currency, date and numeric formatters
│       │   └── benchmark.ts        # GPU benchmark schema, lane aggregator, bench.py audit & cost model
│       ├── services/
│       │   ├── config.ts           # Public runtime config (static vs connected mode)
│       │   ├── feedService.ts      # Manifest + parallel feed loader with partial-failure resilience
│       │   └── adapters/
│       │       ├── types.ts        # Typed contracts: Billing, Auth, AlertSubscription, DataRefresh
│       │       ├── plans.ts        # Commercial pricing catalog & seat/interval estimator
│       │       ├── staticAdapters.ts # Honest localStorage + mailto/JSON static implementations
│       │       ├── httpAdapters.ts # Drop-in REST adapters activated by VITE_API_BASE_URL
│       │       └── index.ts        # Runtime service registry
│       ├── hooks/
│       │   └── useIntelligence.ts  # TanStack Query hooks + per-route SEO/canonical updater
│       ├── components/             # Layout, OpportunityExplorerView, OpportunityDrawer, UsOpportunityMap, Badges, StatePanels
│       ├── pages/                  # Home, Explorer, Map, Trackers (4), GpuLab, Reports, Pricing, Billing, Founder, Publications
│       └── styles/                 # Design tokens (dark navy, graphite, white, teal) & global stylesheet
├── data/
│   ├── manifest.json               # Feed index with SHA-256 integrity digests & record counts
│   ├── feeds/                      # Validated JSON feeds consumed by the frontend
│   ├── benchmarks/                 # Verbatim measured NVIDIA GB10 lane telemetry
│   └── content/                    # Auto-indexed metadata for legacy blog, work, notes & studies
├── scripts/
│   ├── ingest/                     # Out-of-band ingestion scripts & CI validator
│   └── build/postbuild.ts          # GitHub Pages bundling: legacy copy, CNAME, SEO route shells, sitemap, 404.html
├── tests/
│   ├── unit/                       # Vitest unit & Testing Library component tests
│   └── e2e/                        # Playwright E2E + Axe WCAG 2.1 AA accessibility suite
├── .github/workflows/              # CI validation & scheduled feed refresh workflow template
├── CNAME                           # Custom domain configuration (deleonsystems.com)
└── blog/, work/, notes/, resume/, assets/  # Preserved legacy static portfolio
```

---

## 3. Data Flow & Failure Resilience

1. **Out-of-band ingestion** (`scripts/ingest/*.ts`) pulls public APIs (USAspending.gov, Grants.gov, optional SAM.gov) and normalizes records through pure transformers (`scripts/ingest/transformers.ts`).
2. Every written feed is validated before disk write and hashed into `data/manifest.json`.
3. In the browser, `loadIntelligenceBundle()` loads `/data/manifest.json` and fetches all feeds in parallel using `Promise.allSettled`.
   - If one feed fails over the network, surviving feeds still render and a non-blocking partial-load notice identifies the affected feed.
   - Records inside each feed are validated individually (`validateRecords`), so one malformed record cannot blank an entire feed.
4. All client-side filtering, sorting and CSV exporting run synchronously over the validated in-memory dataset with query parameters synchronized to the URL (`filtersFromParams` / `filtersToParams`) for shareable views.

---

## 4. Interactive Map Architecture

The opportunity map (`app/src/components/UsOpportunityMap.tsx`) uses `d3-geo` (`geoAlbersUsa`), `topojson-client`, and self-hosted `us-atlas/states-10m.json`.

- **Zero external tile servers or API keys** (works cleanly offline and inside strict corporate firewalls).
- **Accessible by keyboard and screen readers:** Every state `<path>` exposes `role="button"`, `tabIndex={0}`, `aria-pressed`, and an `aria-label` announcing exact opportunity counts, paired with an interactive tabular breakdown.

---

## 5. Backend Adapter Architecture

Four service contracts live in `app/src/services/adapters/types.ts`:

| Adapter | Static Mode (`VITE_API_BASE_URL` unset) | Connected Mode (`VITE_API_BASE_URL` set) |
|---|---|---|
| `BillingAdapter` | Computes pricing, generates traceable `DLN-REQ-*` reference ID, provides `mailto:` and JSON export. **Never collects cards or simulates payment.** | `POST /v1/billing/checkout-sessions` (redirects to hosted Stripe Checkout), `POST /v1/billing/portal-sessions` (Stripe Customer Portal). |
| `AuthAdapter` | Local browser session (`guest`); transparently informs user that magic-link email is inactive in static mode. | `GET /v1/auth/session`, `POST /v1/auth/magic-link`, `POST /v1/auth/sign-out` with `credentials: 'include'`. |
| `AlertSubscriptionAdapter` | Persists alert rules and watchlisted opportunity IDs in browser `localStorage` with JSON/CSV export. | `GET/POST/DELETE /v1/alerts/rules`, `GET/PUT /v1/watchlist`. |
| `DataRefreshAdapter` | Reports static GitHub Actions cadence and manifest timestamp. | `GET /v1/feeds/status`, `POST /v1/feeds/:feed/refresh`. |

---

## 6. SEO, Routing & GitHub Pages Compatibility

GitHub Pages serves static files directly. To support clean browser URLs (`/explorer`, `/gpu-lab`, `/pricing`, etc.) without hash routing while preserving HTTP 200 responses for crawlers and direct deep links:

- `scripts/build/postbuild.ts` emits a dedicated `dist/<route>/index.html` for all 12 application routes with route-specific `<title>`, `<meta name="description">`, OpenGraph tags and `<link rel="canonical">`.
- `dist/404.html` acts as a fallback for parameterized deep links (such as `/reports/:slug`).
- `dist/.nojekyll` prevents GitHub Pages Jekyll processing.
- `dist/CNAME` preserves `deleonsystems.com`.
- `dist/sitemap.xml` and `dist/robots.txt` index both new platform routes and all 23 preserved legacy URLs.
