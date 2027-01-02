/**
 * Bid Watch ingestion from SAM.gov Contract Opportunities (API v2).
 *
 * Requires SAM_API_KEY in the environment (a free key from sam.gov account
 * settings). Store it as a GitHub Actions secret; never commit it and never
 * expose it to frontend code. Without a key this script exits with a clear
 * message and leaves the existing feed untouched.
 *
 *   SAM_API_KEY=... npm run ingest:sam
 */
import { addDays, buildManifest, fetchJson, log, previousDiscoveredAt, sleep, writeFeed } from './lib';
import { transformSamOpportunity, type SamOpportunity } from './transformers';
import type { Opportunity } from '../../app/src/domain/opportunity';

const FEED = 'bid-solicitations';
const ENDPOINT = 'https://api.sam.gov/opportunities/v2/search';
const STATES = (process.env.BID_STATES ?? 'OK,AR,KS,MO').split(',').map((s) => s.trim().toUpperCase());
const LOOKBACK_DAYS = Number(process.env.BID_LOOKBACK_DAYS ?? 30);

function mdy(d: Date): string {
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

async function main() {
  const key = process.env.SAM_API_KEY;
  if (!key) {
    log('SAM_API_KEY is not set. Skipping SAM.gov ingestion; the existing bid feed is left unchanged.');
    return;
  }
  const now = new Date();
  const retrievedAt = now.toISOString();
  const prior = previousDiscoveredAt(FEED);
  const records: Opportunity[] = [];
  const seen = new Set<string>();

  for (const state of STATES) {
    const params = new URLSearchParams({
      postedFrom: mdy(addDays(now, -LOOKBACK_DAYS)),
      postedTo: mdy(now),
      state,
      ptype: 'o,k,p',
      limit: '1000',
      offset: '0',
    });
    // The key is appended last and redacted from any logged URL by fetchJson.
    const url = `${ENDPOINT}?${params.toString()}&api_key=${encodeURIComponent(key)}`;
    const res = await fetchJson<{ totalRecords: number; opportunitiesData: SamOpportunity[] }>(url);
    let added = 0;
    for (const o of res.opportunitiesData ?? []) {
      if (o.active && o.active.toLowerCase() !== 'yes') continue;
      const rec = transformSamOpportunity(o, { retrievedAt });
      if (!rec || seen.has(rec.id)) continue;
      if (rec.deadline.date && rec.deadline.date < retrievedAt.slice(0, 10)) continue;
      rec.discoveredAt = prior.get(rec.id) ?? retrievedAt;
      seen.add(rec.id);
      records.push(rec);
      added++;
    }
    log(`SAM.gov: ${state} → ${added} active notice(s)`);
    await sleep(1000);
  }

  writeFeed({
    feed: FEED,
    title: 'Open federal bids',
    description: 'Active federal contract opportunities with a place of performance in the covered states. Source: SAM.gov.',
    generator: { name: 'scripts/ingest/sam-gov.ts', version: '1.0.0' },
    isDemonstration: false,
    coverage: { states: STATES, lookbackDays: LOOKBACK_DAYS, noticeTypes: ['o', 'k', 'p'] },
    sources: [{ name: 'SAM.gov Get Opportunities Public API v2', url: 'https://open.gsa.gov/api/get-opportunities-public-api/', retrievedAt }],
    records,
    generatedAt: retrievedAt,
  });
  buildManifest();
  log(`Wrote ${records.length} record(s).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
