/**
 * Business funding discovery ingestion.
 *
 * Pulls posted federal funding opportunities from the public Grants.gov API that
 * list for-profit organizations (22) or small businesses (23) as eligible.
 * No API key is required.
 *
 *   npm run ingest:grants
 */
import { buildManifest, fetchJson, log, mapLimit, previousDiscoveredAt, writeFeed } from './lib';
import { transformGrantsGov, type GrantsGovDetail, type GrantsGovHit } from './transformers';
import type { Opportunity } from '../../app/src/domain/opportunity';

const FEED = 'business-funding';
const SEARCH = 'https://api.grants.gov/v1/api/search2';
const DETAIL = 'https://api.grants.gov/v1/api/fetchOpportunity';
const MAX_RECORDS = Number(process.env.FUNDING_MAX_RECORDS ?? 120);
const ELIGIBILITIES = process.env.FUNDING_ELIGIBILITIES ?? '22|23';

interface SearchResponse {
  errorcode: number;
  msg?: string;
  data: { hitCount: number; oppHits: GrantsGovHit[] };
}
interface DetailResponse {
  errorcode: number;
  data: GrantsGovDetail;
}

async function main() {
  const retrievedAt = new Date().toISOString();
  const prior = previousDiscoveredAt(FEED);
  const hits: GrantsGovHit[] = [];
  const pageSize = 100;
  for (let start = 0; hits.length < MAX_RECORDS * 3; start += pageSize) {
    const res = await fetchJson<SearchResponse>(SEARCH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows: pageSize, startRecordNum: start, oppStatuses: 'posted', eligibilities: ELIGIBILITIES, sortBy: 'closeDate|asc' }),
    });
    if (res.errorcode !== 0) throw new Error(`Grants.gov search failed: ${res.msg ?? res.errorcode}`);
    hits.push(...res.data.oppHits);
    log(`Grants.gov: fetched ${hits.length} of ${res.data.hitCount}`);
    if (res.data.oppHits.length < pageSize || hits.length >= res.data.hitCount) break;
  }

  // Prefer opportunities with a published close date, soonest first; then rolling ones.
  const today = retrievedAt.slice(0, 10);
  const toIso = (d?: string) => (d && /^\d{2}\/\d{2}\/\d{4}$/.test(d) ? `${d.slice(6)}-${d.slice(0, 2)}-${d.slice(3, 5)}` : null);
  const selected = hits
    .filter((h) => {
      const c = toIso(h.closeDate);
      return c === null || c >= today;
    })
    .sort((a, b) => (toIso(a.closeDate) ?? '9999') .localeCompare(toIso(b.closeDate) ?? '9999'))
    .slice(0, MAX_RECORDS);

  const details = await mapLimit(selected, 4, async (h) => {
    try {
      const d = await fetchJson<DetailResponse>(DETAIL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opportunityId: Number(h.id) }),
      });
      return d.errorcode === 0 ? d.data : null;
    } catch (err) {
      log(`  detail unavailable for ${h.id}: ${(err as Error).message}`);
      return null;
    }
  });

  const records: Opportunity[] = [];
  const seen = new Set<string>();
  selected.forEach((h, i) => {
    const rec = transformGrantsGov(h, details[i] ?? null, { retrievedAt });
    if (!rec || seen.has(rec.id)) return;
    rec.discoveredAt = prior.get(rec.id) ?? retrievedAt;
    seen.add(rec.id);
    records.push(rec);
  });

  const file = writeFeed({
    feed: FEED,
    title: 'Business funding opportunities',
    description: 'Posted federal funding opportunities that list for-profit organizations or small businesses as eligible applicants. Source: Grants.gov.',
    generator: { name: 'scripts/ingest/grants-gov.ts', version: '1.0.0' },
    isDemonstration: false,
    coverage: { eligibilityCodes: ELIGIBILITIES.split('|'), status: 'posted', maxRecords: MAX_RECORDS },
    sources: [{ name: 'Grants.gov Applicant API — search2 and fetchOpportunity', url: 'https://www.grants.gov/api/api-guide', retrievedAt }],
    records,
    generatedAt: retrievedAt,
  });
  buildManifest();
  log(`Wrote ${records.length} record(s) to ${file}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
