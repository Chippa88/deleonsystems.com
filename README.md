# DeLeon Systems — Commercial Intelligence Platform (`deleonsystems.com`)

Self-service commercial intelligence platform for DeLeon Systems LLC, built with React, TypeScript and Vite while preserving 100% of the existing founder portfolio, case studies, field notes, résumé and daily engineering blog at their original URLs.

## Capabilities

- **Commercial Homepage (`/`)** — Live verified feed telemetry, instant opportunity search, module launchpad and data integrity standard.
- **Opportunity Intelligence Explorer (`/explorer`)** — Full-text search, multi-facet geographic/NAICS/event-type/classification/verification/deadline filters, URL-synced shareable queries, watchlist saving, CSV export and source-audit drawer.
- **Interactive Opportunity Map (`/map`)** — Self-hosted Albers USA SVG choropleth (`d3-geo` + `us-atlas`), state-level value rollups, keyboard navigation and record drill-down.
- **Government Contract Renewal Tracker (`/contract-renewals`)** — Verified expiring federal contracts sourced directly from USAspending.gov (`OK, AR, KS, MO`, ≥ \$1M obligated, ≤ 365 days).
- **Business Funding Discovery (`/funding`)** — Verified open federal grants & cooperative agreements eligible for small businesses and for-profit organizations from Grants.gov.
- **Bid Watch (`/bid-watch`)** — Solicitation tracker with ready SAM.gov API v2 ingestion script (`SAM_API_KEY` via CI) and clearly labeled demonstration fixtures.
- **Expansion Watch (`/expansion-watch`)** — Industrial permits, zoning and expansion signal tracker with strict `confirmed_event` vs `inferred_opportunity` distinction and clearly labeled demonstration fixtures.
- **GPU Benchmark Laboratory (`/gpu-lab`)** — Audited NVIDIA GB10 decode telemetry (48 verbatim lane observations from `civic-pdf-refinery-bench/gb10.json`), live in-browser `bench.py` audit, cost sensitivity model and 90-day evaluation protocol.
- **Intelligence Reports Library (`/reports`)** — Data-derived printable briefings computed directly from verified feeds and benchmarks.
- **Pricing (`/pricing`) & Subscriptions/Workspace (`/billing`)** — Transparent commercial tiers, honest static-mode onboarding request generator (never collects payment cards in static mode), alert rule builder, saved watchlist and backend-ready Stripe/Auth/Alert adapters.
- **Founder Portfolio (`/founder`) & Publications Archive (`/publications`)** — Preserves Chip Sineath's full portfolio and indexes every `/blog/`, `/work/`, `/notes/`, `/resume/` page and research study.

## Quick Start

```bash
npm ci
npm run dev          # Local development server (http://localhost:5173)
npm run typecheck    # TypeScript strict check
npm run data:validate # Validate manifest SHA-256 digests, feed schemas & GPU audits
npm test             # Vitest unit & component tests
npm run build        # Production build into dist/ (GitHub Pages + CNAME + legacy URLs)
npm run test:e2e     # Playwright desktop/mobile E2E + Axe WCAG 2.1 AA accessibility checks
```

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [Data Ingestion & Feed v1.0 Specification](docs/DATA_INGESTION.md)
- [Local Development, Deployment, Remaining Integrations & Rollback](docs/DEPLOYMENT_AND_ROLLBACK.md)
