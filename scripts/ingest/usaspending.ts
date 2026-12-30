/**
 * Government contract renewal tracker ingestion.
 *
 * Pulls federal contract awards from the public USAspending.gov API whose current
 * period of performance ends within the configured window, for the configured
 * places of performance. No API key is required.
 *
 *   npm run ingest:usaspending
 *   RENEWAL_STATES=OK,AR RENEWAL_WINDOW_DAYS=270 npm run ingest:usaspending
 */
import { addDays, buildManifest, fetchJson, isoDateUTC, log, previousDiscoveredAt, sleep, writeFeed } from './lib';
import { USASPENDING_FIELDS, transformUsaSpendingAward, type UsaSpendingAward } from './transformers';
import type { Opportunity } from '../../app/src/domain/opportunity';

const FEED = 'contract-renewals';
const ENDPOINT = 'https://api.usaspending.gov/api/v2/search/spending_by_award/';
const STATES = (process.env.RENEWAL_STATES ?? 'OK,AR,KS,MO').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const WINDOW_DAYS = Number(process.env.RENEWAL_WINDOW_DAYS ?? 365);
const MIN_AMOUNT = Number(process.env.RENEWAL_MIN_AMOUNT ?? 1_000_000);
const MAX_PER_STATE = Number(process.env.RENEWAL_MAX_PER_STATE ?? 60);
const MAX_PAGES = 40;

interface Page {
  results: UsaSpendingAward[];
  page_metadata: { hasNext: boolean };
}

async function fetchState(state: string, today: string, horizon: string, actionStart: string): Promise<UsaSpendingAward[]> {
  const inWindow: UsaSpendingAward[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const body = {
      filters: {
        award_type_codes: ['A', 'B', 'C', 'D'],
        place_of_performance_locations: [{ country: 'USA', state }],
        time_period: [{ start_date: actionStart, end_date: today }],
        award_amounts: [{ lower_bound: MIN_AMOUNT }],
      },
      fields: USASPENDING_FIELDS,
      sort: 'End Date',
      order: 'desc',
      limit: 100,
      page,
    };
    const res = await fetchJson<Page>(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let reachedPast = false;
    for (const a of res.results) {
      const end = a['End Date'];
      if (!end) continue;
      if (end < today) {
        reachedPast = true;
        break;
      }
      if (end <= horizon) inWindow.push(a);
    }
    if (reachedPast || !res.page_metadata.hasNext) break;
    await sleep(250);
  }
  // Soonest first, capped per state to keep the static feed small.
  return inWindow.sort((x, y) => (x['End Date']! < y['End Date']! ? -1 : 1)).slice(0, MAX_PER_STATE);
}

async function main() {
  const now = new Date();
  const retrievedAt = now.toISOString();
  const today = isoDateUTC(now);
  const horizon = isoDateUTC(addDays(now, WINDOW_DAYS));
  // Awards with any action in roughly the last three fiscal years.
  const actionStart = isoDateUTC(addDays(now, -365 * 3));
  const prior = previousDiscoveredAt(FEED);

  const records: Opportunity[] = [];
  const seen = new Set<string>();
  for (const state of STATES) {
    log(`USAspending: ${state} (end dates ${today} → ${horizon}, ≥ $${MIN_AMOUNT.toLocaleString()})`);
    const awards = await fetchState(state, today, horizon, actionStart);
    for (const a of awards) {
      const id = `usaspending-${a.generated_internal_id}`;
      const rec = transformUsaSpendingAward(a, { retrievedAt, fallbackState: state, discoveredAt: undefined });
      if (!rec || seen.has(rec.id)) continue;
      rec.discoveredAt = prior.get(rec.id) ?? prior.get(id) ?? retrievedAt;
      seen.add(rec.id);
      records.push(rec);
    }
    log(`  ${awards.length} award(s) in window`);
  }

  const file = writeFeed({
    feed: FEED,
    title: 'Federal contract renewals',
    description:
      'Federal contract awards with a place of performance in the covered states whose current period of performance ends within the window. Source: USAspending.gov.',
    generator: { name: 'scripts/ingest/usaspending.ts', version: '1.0.0' },
    isDemonstration: false,
    coverage: { states: STATES, windowDays: WINDOW_DAYS, minimumAwardUsd: MIN_AMOUNT, maxPerState: MAX_PER_STATE, awardTypes: ['A', 'B', 'C', 'D'] },
    sources: [
      {
        name: 'USAspending.gov API — spending_by_award',
        url: 'https://api.usaspending.gov/docs/endpoints',
        retrievedAt,
        notes: 'Federal Procurement Data System contract data as published by USAspending.gov.',
      },
    ],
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
