# Local Development, Deployment, Integrations & Rollback Guide

## 1. Local Development Instructions

### Prerequisites
- Node.js 22+ and npm 10+
- Optional: Playwright Chromium (`npx playwright install chromium`) for E2E & accessibility tests

### Setup & Run
```bash
git checkout intelligence-platform-v1
npm ci
npm run dev
```

The Vite dev server starts at `http://localhost:5173`. Custom dev middleware in `app/vite.config.ts` automatically serves `/data/*` feeds and all preserved legacy portfolio routes (`/blog/`, `/work/`, `/notes/`, `/resume/`, `/assets/*`).

### Common Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Start local development server with HMR |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm run data:validate` | Validate manifest SHA-256 digests, every feed record and GPU benchmark audits |
| `npm run ingest:usaspending` | Refresh verified federal contract renewals from USAspending.gov |
| `npm run ingest:grants` | Refresh verified business funding notices from Grants.gov |
| `SAM_API_KEY=... npm run ingest:sam` | Ingest live federal solicitations from SAM.gov API v2 |
| `npm run ingest:content` | Re-index legacy `/blog`, `/work`, `/notes` HTML metadata |
| `npm test` | Run Vitest unit and component tests |
| `npm run build` | Validate data, build Vite bundle and prepare GitHub Pages `dist/` |
| `npm run preview` | Preview built `dist/` locally on port 4173 |
| `npm run test:e2e` | Run Playwright desktop/mobile E2E and Axe WCAG 2.1 AA tests |

---

## 2. Deployment Instructions (GitHub Pages — When Ready to Promote)

**Important:** This branch (`intelligence-platform-v1`) does **not** modify `main`, DNS, or active production hosting. When DeLeon Systems is ready to promote this platform to production:

### Option A — GitHub Actions Pages Deployment (Recommended)
1. Review and merge `intelligence-platform-v1` into `main` via Pull Request.
2. Add a Pages deployment workflow (e.g., `.github/workflows/pages.yml`) that runs on `push` to `main`:
   - `npm ci`
   - `npm run build`
   - `actions/upload-pages-artifact@v3` with `path: dist`
   - `actions/deploy-pages@v4`
3. In GitHub Repository Settings → **Pages** → **Build and deployment**, switch Source from **Deploy from a branch** to **GitHub Actions**.
4. Confirm the Custom Domain field remains `deleonsystems.com` with **Enforce HTTPS** checked (`dist/CNAME` is emitted automatically on every build).
5. Verify post-deploy:
   - `https://deleonsystems.com/` loads the Commercial Intelligence homepage
   - `https://deleonsystems.com/explorer`, `/map`, `/contract-renewals`, `/funding`, `/gpu-lab`, `/pricing`, `/billing`, `/founder`, `/publications` return HTTP 200
   - Preserved legacy URLs (`/work/retail-turnaround/`, `/notes/shift-handoff/`, `/blog/`, `/resume/`, `/assets/chip-sineath-public-resume.pdf`) return HTTP 200

### Option B — Scheduled Feed Refreshes
1. In `.github/workflows/refresh-feeds.yml`, uncomment the `schedule` cron trigger after merging to `main`.
2. (Optional) Add `SAM_API_KEY` under Repository Settings → **Secrets and variables** → **Actions** to populate live SAM.gov Bid Watch records.

---

## 3. Remaining External Integration Requirements

The frontend ships complete, typed adapter contracts (`app/src/services/adapters/types.ts` and `httpAdapters.ts`). No live credentials are stored in the repository. To graduate from static mode to full SaaS backend automation:

1. **SAM.gov Live Bid Watch Feed**
   - Obtain a free SAM.gov Public API key from [sam.gov](https://sam.gov/) Account Details.
   - Store as GitHub Actions secret `SAM_API_KEY` and run the `Scheduled Feed Refresh` workflow.
2. **Backend API Service (`VITE_API_BASE_URL`)**
   - Deploy a lightweight Node/Go/Cloudflare Worker/Cloud Run API implementing:
     - `POST /v1/billing/checkout-sessions` & `POST /v1/billing/portal-sessions` & `GET /v1/billing/subscription`
     - `GET /v1/auth/session`, `POST /v1/auth/magic-link`, `POST /v1/auth/sign-out`
     - `GET/POST/DELETE /v1/alerts/rules`, `GET/PUT /v1/watchlist`
     - `GET /v1/feeds/status`, `POST /v1/feeds/:feed/refresh`
   - Set public build variable `VITE_API_BASE_URL=https://api.deleonsystems.com` (never store secrets in `VITE_*`).
3. **Stripe Subscriptions & Webhooks**
   - Create Products & Prices in Stripe matching lookup keys in `app/src/services/adapters/plans.ts` (`deleon_operator_monthly_v1`, `deleon_operator_annual_v1`, `deleon_team_monthly_v1`, `deleon_team_annual_v1`).
   - Verify Stripe webhook signatures (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`) on the backend.
   - Configure Stripe Customer Portal for self-service cancellation and payment method updates.
4. **Email Digest Delivery**
   - Connect Postmark, Resend or AWS SES on the backend worker to evaluate saved `AlertRule` records against each new `data/manifest.json` refresh and dispatch daily/weekly digests.
5. **Municipal Expansion Watch Connectors**
   - Commission per-jurisdiction scrapers/API adapters for county planning dockets, municipal building permits (e.g., Tulsa, Bentonville, Wichita, Springfield) and state utility filings, outputting records to `data/feeds/expansion-watch.json` with `isDemonstration: false`.

---

## 4. Rollback Procedure

Because all legacy static portfolio files (`index.html`, `CNAME`, `blog/`, `work/`, `notes/`, `resume/`, `assets/`) remain untouched on `main` and preserved in `intelligence-platform-v1`, rollback is zero-downtime and takes under two minutes:

### Immediate Hosting Rollback (GitHub Pages)
1. Go to GitHub Repository Settings → **Pages** → **Build and deployment**.
2. Switch Source from **GitHub Actions** back to **Deploy from a branch** (`main` / `/ (root)`).
3. Confirm Custom Domain remains `deleonsystems.com`. GitHub Pages immediately restores the original static portfolio site from `main`.

### Git / Commit Rollback (If already merged to `main`)
```bash
# Identify the merge commit on main
git log --oneline -n 5 main

# Safely revert the merge commit without rewriting shared history
git checkout main
git revert -m 1 <merge-commit-sha>
git push origin main
```

### Feed-Only Rollback (If a scheduled ingestion introduces bad data)
Because every feed refresh commits validated JSON into `data/feeds/` and `data/manifest.json`:
```bash
git checkout <last-good-commit> -- data/manifest.json data/feeds/
npm run data:validate
git commit -m "revert(feeds): restore last known-good intelligence snapshot"
git push
```
