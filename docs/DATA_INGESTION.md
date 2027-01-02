# Data Ingestion & Intelligence Feed Specification (v1.0)

## 1. Overview

The DeLeon Systems Commercial Intelligence Platform consumes static, schema-validated JSON feeds located under `data/feeds/` and indexed by `data/manifest.json`. External automation (GitHub Actions, cron jobs, homelab workers, or future backend pipelines) can publish or refresh feeds simply by emitting JSON conforming to this specification and regenerating `data/manifest.json`.

Validation is enforced by `app/src/domain/opportunity.ts` and verified via:

```bash
npm run data:validate
```

---

## 2. Manifest Format (`data/manifest.json`)

```json
{
  "schemaVersion": "1.0",
  "generatedAt": "2026-12-30T10:59:15.000Z",
  "feeds": [
    {
      "feed": "contract-renewals",
      "title": "Federal contract renewals",
      "path": "feeds/contract-renewals.json",
      "recordCount": 240,
      "generatedAt": "2026-12-30T10:58:42.000Z",
      "isDemonstration": false,
      "eventTypes": ["contract_expiration"],
      "sha256": "<64-char-lowercase-hex-digest>"
    }
  ]
}
```

- `sha256` MUST match the exact UTF-8 byte digest of the feed file on disk.
- Every `.json` file inside `data/feeds/` MUST be listed in `data/manifest.json` (orphan files fail CI).

---

## 3. Feed Envelope (`data/feeds/<feed>.json`)

| Field | Type | Required | Description |
|---|---|---|---|
| `schemaVersion` | `"1.0"` | Yes | Fixed schema version identifier. |
| `feed` | `string` | Yes | Lowercase slug (`^[a-z0-9-]{3,64}$`), matching filename. |
| `title` | `string` | Yes | Human-readable feed title. |
| `description` | `string` | Yes | Scope and methodology summary. |
| `generatedAt` | ISO-8601 datetime with offset | Yes | Timestamp when the feed was generated. |
| `generator` | `{ name, version }` | Yes | Script or service that produced the feed. |
| `isDemonstration` | `boolean` | Yes | `true` for synthetic demonstration fixtures; must match every child record. |
| `sources` | `Array<{ name, url, retrievedAt, notes? }>` | Yes | Upstream data sources consulted. |
| `records` | `Opportunity[]` | Yes | Array of canonical opportunity records (IDs must be globally unique across all feeds). |

---

## 4. Canonical Opportunity Schema (11 Mandatory Integrity Pillars)

Every record in `records[]` MUST satisfy the Zod schema in `app/src/domain/opportunity.ts`:

| Requirement | JSON Path | Constraints |
|---|---|---|
| 1. Unique identifier | `id` | URL-safe `^[A-Za-z0-9][A-Za-z0-9_-]{2,159}$`, globally unique across all feeds. |
| 2. Organization | `organization` (+ optional `counterparty`) | `{ name, role: 'buyer' \| 'incumbent' \| 'issuer' \| 'company' \| 'funder', identifiers? }`. |
| 3. Location | `location` | `{ city?, region (USPS 2-letter or 'US'), country: 'US', postalCode?, coordinates?, precision: 'point' \| 'city' \| 'region' \| 'national' }`. |
| 4. Industry | `industry` | `{ label, sector (canonical 14-sector taxonomy), naics? (2–6 digits) }`. |
| 5. Event type | `eventType` | `'contract_expiration' \| 'bid_solicitation' \| 'facility_expansion' \| 'funding_opportunity'`. |
| 6. Discovery date | `discoveredAt` | ISO-8601 datetime with offset; preserved across refreshes by `previousDiscoveredAt()`. |
| 7. Relevant deadline | `deadline` | `{ date: YYYY-MM-DD \| null, kind: 'contract_end' \| 'response_due' \| 'application_close' \| 'estimated' \| 'none', isEstimated: boolean }`. |
| 8. Commercial opportunity | `opportunity` | `{ summary, rationale, estimatedValueUsd?, valueBasis? }`. |
| 9. Original source URL | `source.url` | Strict `https://` URL pointing directly to the originating record. |
| 10. Verification status | `verification.status` | `'verified' \| 'unverified' \| 'needs_review' \| 'demonstration'`. |
| 11. Last verified timestamp | `verification.lastVerifiedAt` | ISO-8601 datetime with offset; records older than 14 days display a staleness warning. |

### Classification & Demonstration Guardrails (Enforced by Schema)

- **`classification`** MUST be either:
  - `confirmed_event` — fact directly stated in the cited public document/API record.
  - `inferred_opportunity` — analyst or model conclusion drawn from indirect signals; displayed with an amber badge and caveat.
- **Demonstration data isolation:**
  - `isDemonstration: true` requires `verification.status === 'demonstration'` AND `source.url` starting with `https://example.com/`.
  - `isDemonstration: false` forbids `verification.status === 'demonstration'`.
  - Feeds cannot mix verified and demonstration records.

---

## 5. Included Ingestion Connectors

| Script | Command | Source | Auth Required | Current Feed Status |
|---|---|---|---|---|
| `scripts/ingest/usaspending.ts` | `npm run ingest:usaspending` | USAspending.gov `spending_by_award` API | None (public) | **Live verified** (240 awards across OK, AR, KS, MO) |
| `scripts/ingest/grants-gov.ts` | `npm run ingest:grants` | Grants.gov `search2` + `fetchOpportunity` | None (public) | **Live verified** (120 small-business/for-profit grants) |
| `scripts/ingest/sam-gov.ts` | `npm run ingest:sam` | SAM.gov Opportunities API v2 | `SAM_API_KEY` env var | **Ready** (skips safely when key is absent) |
| `scripts/ingest/demo-feeds.ts` | `npm run ingest:demo` | Synthetic schema fixtures | None | **Demonstration** (Expansion Watch & Bid Watch fallback) |
| `scripts/ingest/extract-legacy.ts` | `npm run ingest:content` | Local repo HTML (`/blog`, `/work`, `/notes`) | None | **Live index** (23 publications) |

### Configurable Environment Variables for Ingestion

- `RENEWAL_STATES` (default `OK,AR,KS,MO`)
- `RENEWAL_WINDOW_DAYS` (default `365`)
- `RENEWAL_MIN_AMOUNT` (default `1000000`)
- `RENEWAL_MAX_PER_STATE` (default `60`)
- `FUNDING_MAX_RECORDS` (default `120`)
- `FUNDING_ELIGIBILITIES` (default `22|23`)
- `SAM_API_KEY` (optional secret for `scripts/ingest/sam-gov.ts`)
- `BID_STATES` (default `OK,AR,KS,MO`)

---

## 6. Adding a Custom External Connector (e.g., Municipal Building Permits)

1. Write an ingestion script under `scripts/ingest/<source>.ts` (or in an external Python/Node worker).
2. Map source rows into `Opportunity[]`, setting `classification: 'confirmed_event'` for official filed permits or `'inferred_opportunity'` for indirect signals.
3. Call `writeFeed({ ..., isDemonstration: false, records })` and `buildManifest()` from `scripts/ingest/lib.ts`.
4. Run `npm run data:validate` to verify schema compliance, global ID uniqueness and SHA-256 manifest digests.
5. Commit updated `data/feeds/*.json` and `data/manifest.json` (or publish them to a CDN/bucket pointed to by `VITE_DATA_BASE_URL`).

---

## 7. GPU Benchmark Telemetry Specification (`data/benchmarks/gpu-benchmarks.json`)

Every benchmark run stores raw per-lane observations (`prompt_tokens`, `completion_tokens`, `decode_tps`, `ttft_s`) alongside exact engine launch flags, compute funding type (`paid` | `credited` | `owned` | `unknown`), observed rental price, Git commit provenance, and measurement caveats.

Both `npm run data:validate` and the browser GPU Benchmark Lab recompute aggregates from the raw lanes and assert `bench.py` tolerances:
- Lane count == concurrency (exact)
- Sum of completion tokens == reported completion tokens (exact)
- Sum of decode rates within ±0.01 tok/s
- End-to-end throughput within ±0.005 tok/s
- Mean TTFT within ±0.0001 s
