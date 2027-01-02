import {
  CLASSIFICATIONS,
  EVENT_TYPES,
  SECTORS,
  VERIFICATION_STATUSES,
  type Classification,
  type EventType,
  type Opportunity,
  type Sector,
  type VerificationStatus,
} from './opportunity';
import { isKnownRegion, regionName } from './geo';

export type DemoMode = 'include' | 'exclude' | 'only';
export type SortKey = 'deadline' | 'discovered' | 'value' | 'relevance';
export const SORT_LABELS: Record<SortKey, string> = {
  deadline: 'Soonest deadline',
  discovered: 'Recently discovered',
  value: 'Largest value',
  relevance: 'Best match',
};

export interface OpportunityFilters {
  q: string;
  regions: string[];
  sectors: Sector[];
  types: EventType[];
  classifications: Classification[];
  statuses: VerificationStatus[];
  /** Only include records whose deadline falls within this many days (null = any). */
  withinDays: number | null;
  includePast: boolean;
  demo: DemoMode;
  sort: SortKey;
}

export const DEFAULT_FILTERS: OpportunityFilters = {
  q: '',
  regions: [],
  sectors: [],
  types: [],
  classifications: [],
  statuses: [],
  withinDays: null,
  includePast: false,
  demo: 'include',
  sort: 'deadline',
};

export const WINDOW_OPTIONS = [30, 90, 180, 365] as const;

const DAY = 86_400_000;

/** Days from `now` until the deadline (negative if past). Null when there is no deadline. */
export function daysUntil(deadline: string | null, now: Date): number | null {
  if (!deadline) return null;
  const d = Date.parse(`${deadline}T23:59:59Z`);
  if (Number.isNaN(d)) return null;
  const startOfToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((d - startOfToday) / DAY);
}

export type Urgency = 'past' | 'urgent' | 'soon' | 'later' | 'none';
export function urgency(deadline: string | null, now: Date): Urgency {
  const days = daysUntil(deadline, now);
  if (days === null) return 'none';
  if (days < 0) return 'past';
  if (days <= 14) return 'urgent';
  if (days <= 60) return 'soon';
  return 'later';
}

/** Days after which a verified record is considered stale and should be re-verified. */
export const STALE_AFTER_DAYS = 14;
export function isStale(lastVerifiedAt: string, now: Date): boolean {
  const t = Date.parse(lastVerifiedAt);
  return Number.isNaN(t) ? true : now.getTime() - t > STALE_AFTER_DAYS * DAY;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9$.\s-]/g, ' ');
}

export function tokenize(q: string): string[] {
  return normalize(q)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function searchFields(o: Opportunity): { text: string; weight: number }[] {
  return [
    { text: o.title, weight: 4 },
    { text: o.organization.name, weight: 4 },
    { text: o.counterparty?.name ?? '', weight: 3 },
    { text: o.industry.label, weight: 2 },
    { text: o.industry.naics ?? '', weight: 2 },
    { text: `${o.location.city ?? ''} ${o.location.region} ${regionName(o.location.region)}`, weight: 2 },
    { text: o.tags.join(' '), weight: 2 },
    { text: o.opportunity.summary, weight: 1 },
    { text: o.source.recordId ?? '', weight: 3 },
  ];
}

/** Returns a relevance score; 0 means at least one query token did not match anywhere. */
export function scoreMatch(o: Opportunity, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const fields = searchFields(o).map((f) => ({ text: normalize(f.text), weight: f.weight }));
  let total = 0;
  for (const token of tokens) {
    let best = 0;
    for (const f of fields) {
      if (!f.text) continue;
      const idx = f.text.indexOf(token);
      if (idx === -1) continue;
      const wordStart = idx === 0 || f.text[idx - 1] === ' ';
      best = Math.max(best, f.weight * (wordStart ? 2 : 1));
    }
    if (best === 0) return 0;
    total += best;
  }
  return total;
}

export function applyFilters(records: Opportunity[], f: OpportunityFilters, now: Date): Opportunity[] {
  const tokens = tokenize(f.q);
  const scored: { o: Opportunity; score: number }[] = [];
  for (const o of records) {
    if (f.demo === 'exclude' && o.isDemonstration) continue;
    if (f.demo === 'only' && !o.isDemonstration) continue;
    if (f.regions.length && !f.regions.includes(o.location.region)) continue;
    if (f.sectors.length && !f.sectors.includes(o.industry.sector)) continue;
    if (f.types.length && !f.types.includes(o.eventType)) continue;
    if (f.classifications.length && !f.classifications.includes(o.classification)) continue;
    if (f.statuses.length && !f.statuses.includes(o.verification.status)) continue;
    const days = daysUntil(o.deadline.date, now);
    if (!f.includePast && days !== null && days < 0) continue;
    if (f.withinDays !== null && (days === null || days > f.withinDays)) continue;
    const score = scoreMatch(o, tokens);
    if (score === 0) continue;
    scored.push({ o, score });
  }
  return sortScored(scored, f.sort, tokens.length > 0).map((s) => s.o);
}

function sortScored(items: { o: Opportunity; score: number }[], sort: SortKey, hasQuery: boolean) {
  const byDeadline = (a: Opportunity, b: Opportunity) => {
    const ad = a.deadline.date ?? '9999-12-31';
    const bd = b.deadline.date ?? '9999-12-31';
    return ad.localeCompare(bd);
  };
  const tiebreak = (a: Opportunity, b: Opportunity) => a.id.localeCompare(b.id);
  return [...items].sort((x, y) => {
    const a = x.o;
    const b = y.o;
    let c = 0;
    switch (sort) {
      case 'relevance':
        c = hasQuery ? y.score - x.score : 0;
        if (c === 0) c = byDeadline(a, b);
        break;
      case 'discovered':
        c = b.discoveredAt.localeCompare(a.discoveredAt);
        break;
      case 'value':
        c = (b.opportunity.estimatedValueUsd ?? -1) - (a.opportunity.estimatedValueUsd ?? -1);
        break;
      case 'deadline':
      default:
        c = byDeadline(a, b);
    }
    return c !== 0 ? c : tiebreak(a, b);
  });
}

/** Counts occurrences of each facet value (used for filter option counts). */
export function facetCounts<K extends string>(records: Opportunity[], pick: (o: Opportunity) => K): Map<K, number> {
  const m = new Map<K, number>();
  for (const o of records) m.set(pick(o), (m.get(pick(o)) ?? 0) + 1);
  return m;
}

// ---------------------------------------------------------------------------
// URL serialization: filters are reflected in the query string so views are
// shareable and bookmarkable.
// ---------------------------------------------------------------------------

function list<T extends string>(value: string | null, allowed: readonly T[] | ((v: string) => boolean)): T[] {
  if (!value) return [];
  const ok = typeof allowed === 'function' ? allowed : (v: string) => (allowed as readonly string[]).includes(v);
  return Array.from(new Set(value.split(',').map((v) => v.trim()).filter(ok))) as T[];
}

export function filtersFromParams(params: URLSearchParams, base: OpportunityFilters = DEFAULT_FILTERS): OpportunityFilters {
  const within = Number(params.get('within'));
  const demo = params.get('demo');
  const sort = params.get('sort');
  return {
    q: (params.get('q') ?? base.q).slice(0, 200),
    regions: params.has('region') ? list(params.get('region')?.toUpperCase() ?? null, isKnownRegion) : base.regions,
    sectors: params.has('sector') ? list(params.get('sector'), SECTORS) : base.sectors,
    types: params.has('type') ? list(params.get('type'), EVENT_TYPES) : base.types,
    classifications: params.has('class') ? list(params.get('class'), CLASSIFICATIONS) : base.classifications,
    statuses: params.has('status') ? list(params.get('status'), VERIFICATION_STATUSES) : base.statuses,
    withinDays: Number.isInteger(within) && within > 0 && within <= 3650 ? within : base.withinDays,
    includePast: params.has('past') ? params.get('past') === '1' : base.includePast,
    demo: demo === 'exclude' || demo === 'only' || demo === 'include' ? demo : base.demo,
    sort: sort === 'discovered' || sort === 'value' || sort === 'relevance' || sort === 'deadline' ? sort : base.sort,
  };
}

export function filtersToParams(f: OpportunityFilters, base: OpportunityFilters = DEFAULT_FILTERS): URLSearchParams {
  const p = new URLSearchParams();
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);
  if (f.q.trim()) p.set('q', f.q.trim());
  if (!same(f.regions, base.regions)) p.set('region', f.regions.join(','));
  if (!same(f.sectors, base.sectors)) p.set('sector', f.sectors.join(','));
  if (!same(f.types, base.types)) p.set('type', f.types.join(','));
  if (!same(f.classifications, base.classifications)) p.set('class', f.classifications.join(','));
  if (!same(f.statuses, base.statuses)) p.set('status', f.statuses.join(','));
  if (f.withinDays !== base.withinDays && f.withinDays !== null) p.set('within', String(f.withinDays));
  if (f.includePast !== base.includePast) p.set('past', f.includePast ? '1' : '0');
  if (f.demo !== base.demo) p.set('demo', f.demo);
  if (f.sort !== base.sort) p.set('sort', f.sort);
  return p;
}

export function activeFilterCount(f: OpportunityFilters, base: OpportunityFilters = DEFAULT_FILTERS): number {
  let n = 0;
  if (f.q.trim()) n++;
  if (f.regions.join() !== base.regions.join()) n++;
  if (f.sectors.join() !== base.sectors.join()) n++;
  if (f.types.join() !== base.types.join()) n++;
  if (f.classifications.join() !== base.classifications.join()) n++;
  if (f.statuses.join() !== base.statuses.join()) n++;
  if (f.withinDays !== base.withinDays) n++;
  if (f.includePast !== base.includePast) n++;
  if (f.demo !== base.demo) n++;
  return n;
}
