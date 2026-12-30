import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  CLASSIFICATIONS,
  CLASSIFICATION_LABELS,
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  SECTORS,
  SECTOR_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_LABELS,
  type Classification,
  type EventType,
  type Opportunity,
  type Sector,
  type VerificationStatus,
} from '../domain/opportunity';
import {
  DEFAULT_FILTERS,
  SORT_LABELS,
  WINDOW_OPTIONS,
  activeFilterCount,
  applyFilters,
  facetCounts,
  filtersFromParams,
  filtersToParams,
  isStale,
  type DemoMode,
  type OpportunityFilters,
  type SortKey,
} from '../domain/filters';
import { formatLocation, regionName } from '../domain/geo';
import { formatDate, formatInt, formatUsd, pluralize } from '../domain/format';
import { downloadText, opportunitiesToCsv } from '../domain/csv';
import { useWatchlist } from '../hooks/useIntelligence';
import { ClassificationBadge, DeadlineBadge, EventTypeBadge, VerificationBadge } from './Badges';
import { EmptyPanel } from './StatePanels';
import { OpportunityDrawer } from './OpportunityDrawer';

interface Props {
  records: Opportunity[];
  lockedEventType?: EventType;
  exportPrefix?: string;
  initialDemoMode?: DemoMode;
}

const PAGE_SIZE = 25;

export function OpportunityExplorerView({
  records,
  lockedEventType,
  exportPrefix = 'deleon-opportunities',
  initialDemoMode = 'include',
}: Props) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { isSaved, toggle } = useWatchlist();

  const baseFilters: OpportunityFilters = useMemo(
    () => ({
      ...DEFAULT_FILTERS,
      types: lockedEventType ? [lockedEventType] : [],
      demo: initialDemoMode,
    }),
    [lockedEventType, initialDemoMode],
  );

  const filters = useMemo(() => {
    const parsed = filtersFromParams(searchParams, baseFilters);
    return lockedEventType ? { ...parsed, types: [lockedEventType] } : parsed;
  }, [searchParams, baseFilters, lockedEventType]);

  const updateFilters = (patch: Partial<OpportunityFilters>) => {
    const next: OpportunityFilters = {
      ...filters,
      ...patch,
      types: lockedEventType ? [lockedEventType] : (patch.types ?? filters.types),
    };
    setVisibleCount(PAGE_SIZE);
    setSearchParams(filtersToParams(next, baseFilters), { replace: true });
  };

  const toggleItem = <T extends string>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const scopedRecords = useMemo(
    () => (lockedEventType ? records.filter((r) => r.eventType === lockedEventType) : records),
    [records, lockedEventType],
  );

  const now = useMemo(() => new Date(), []);
  const filtered = useMemo(() => applyFilters(scopedRecords, filters, now), [scopedRecords, filters, now]);

  const regionCounts = useMemo(() => facetCounts(scopedRecords, (r) => r.location.region), [scopedRecords]);
  const sectorCounts = useMemo(() => facetCounts(scopedRecords, (r) => r.industry.sector), [scopedRecords]);
  const typeCounts = useMemo(() => facetCounts(scopedRecords, (r) => r.eventType), [scopedRecords]);
  const classCounts = useMemo(() => facetCounts(scopedRecords, (r) => r.classification), [scopedRecords]);
  const statusCounts = useMemo(() => facetCounts(scopedRecords, (r) => r.verification.status), [scopedRecords]);

  const availableRegions = useMemo(
    () =>
      [...regionCounts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([code, count]) => ({ code, count })),
    [regionCounts],
  );

  const availableSectors = useMemo(
    () => SECTORS.filter((s) => (sectorCounts.get(s) ?? 0) > 0),
    [sectorCounts],
  );

  const activeCount = activeFilterCount(filters, baseFilters);
  const selectedOpportunity = useMemo(
    () => scopedRecords.find((r) => r.id === selectedId) ?? null,
    [scopedRecords, selectedId],
  );
  const pageRecords = filtered.slice(0, visibleCount);

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`${exportPrefix}-${stamp}.csv`, opportunitiesToCsv(filtered));
  };

  return (
    <div className="explorer-layout">
      <aside className="filter-rail" aria-label="Opportunity filters">
        <div className="row-between">
          <strong style={{ fontSize: '0.9rem' }}>Filters</strong>
          {activeCount > 0 && (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                setVisibleCount(PAGE_SIZE);
                setSearchParams(new URLSearchParams(), { replace: true });
              }}
            >
              Reset ({activeCount})
            </button>
          )}
        </div>

        <div className="filter-section">
          <h3>Search</h3>
          <label htmlFor="opp-search-input" className="sr-only">
            Search organizations, titles, NAICS codes, cities or IDs
          </label>
          <input
            id="opp-search-input"
            className="input"
            type="search"
            value={filters.q}
            placeholder="Agency, incumbent, NAICS, city…"
            onChange={(e) => updateFilters({ q: e.target.value })}
          />
        </div>

        <div className="filter-section">
          <h3>Data provenance</h3>
          <div className="chip-row" role="group" aria-label="Demonstration data visibility">
            {(
              [
                ['include', 'All records'],
                ['exclude', 'Verified only'],
                ['only', 'Demo only'],
              ] as [DemoMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className="chip"
                aria-pressed={filters.demo === mode}
                onClick={() => updateFilters({ demo: mode })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!lockedEventType && (
          <div className="filter-section">
            <h3>Event type</h3>
            <div className="checkbox-list">
              {EVENT_TYPES.map((t) => {
                const count = typeCounts.get(t) ?? 0;
                return (
                  <label key={t} className="checkbox-row">
                    <span>
                      <input
                        type="checkbox"
                        checked={filters.types.includes(t)}
                        onChange={() => updateFilters({ types: toggleItem(filters.types, t) })}
                      />
                      <span>{EVENT_TYPE_LABELS[t]}</span>
                    </span>
                    <span className="mono dim">{count}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="filter-section">
          <h3>Geography</h3>
          <div className="checkbox-list">
            {availableRegions.map(({ code, count }) => (
              <label key={code} className="checkbox-row">
                <span>
                  <input
                    type="checkbox"
                    checked={filters.regions.includes(code)}
                    onChange={() => updateFilters({ regions: toggleItem(filters.regions, code) })}
                  />
                  <span>
                    {regionName(code)} {code !== 'US' ? `(${code})` : ''}
                  </span>
                </span>
                <span className="mono dim">{count}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="filter-section">
          <h3>Industry sector</h3>
          <div className="checkbox-list">
            {availableSectors.map((sector) => (
              <label key={sector} className="checkbox-row">
                <span>
                  <input
                    type="checkbox"
                    checked={filters.sectors.includes(sector)}
                    onChange={() => updateFilters({ sectors: toggleItem<Sector>(filters.sectors, sector) })}
                  />
                  <span>{SECTOR_LABELS[sector]}</span>
                </span>
                <span className="mono dim">{sectorCounts.get(sector) ?? 0}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="filter-section">
          <h3>Classification</h3>
          <div className="checkbox-list">
            {CLASSIFICATIONS.map((c) => (
              <label key={c} className="checkbox-row">
                <span>
                  <input
                    type="checkbox"
                    checked={filters.classifications.includes(c)}
                    onChange={() =>
                      updateFilters({ classifications: toggleItem<Classification>(filters.classifications, c) })
                    }
                  />
                  <span>{CLASSIFICATION_LABELS[c]}</span>
                </span>
                <span className="mono dim">{classCounts.get(c) ?? 0}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="filter-section">
          <h3>Verification status</h3>
          <div className="checkbox-list">
            {VERIFICATION_STATUSES.filter((s) => (statusCounts.get(s) ?? 0) > 0).map((s) => (
              <label key={s} className="checkbox-row">
                <span>
                  <input
                    type="checkbox"
                    checked={filters.statuses.includes(s)}
                    onChange={() =>
                      updateFilters({ statuses: toggleItem<VerificationStatus>(filters.statuses, s) })
                    }
                  />
                  <span>{VERIFICATION_LABELS[s]}</span>
                </span>
                <span className="mono dim">{statusCounts.get(s) ?? 0}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="filter-section">
          <h3>Deadline window</h3>
          <div className="chip-row">
            <button
              type="button"
              className="chip"
              aria-pressed={filters.withinDays === null}
              onClick={() => updateFilters({ withinDays: null })}
            >
              Any
            </button>
            {WINDOW_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                className="chip"
                aria-pressed={filters.withinDays === d}
                onClick={() => updateFilters({ withinDays: d })}
              >
                ≤ {d}d
              </button>
            ))}
          </div>
          <label className="checkbox-row" style={{ marginTop: '0.6rem' }}>
            <span>
              <input
                type="checkbox"
                checked={filters.includePast}
                onChange={(e) => updateFilters({ includePast: e.target.checked })}
              />
              <span>Include past deadlines</span>
            </span>
          </label>
        </div>
      </aside>

      <section className="stack-md" aria-label="Matching opportunities">
        <div className="panel" style={{ padding: '0.85rem 1rem' }}>
          <div className="row-between">
            <div role="status" aria-live="polite" style={{ fontSize: '0.9rem' }}>
              <strong className="mono">{pluralize(filtered.length, 'opportunity', 'opportunities')}</strong>{' '}
              <span className="muted">matching current filters</span>
              {filtered.some((r) => r.isDemonstration) && (
                <span className="dim">
                  {' '}
                  · {formatInt(filtered.filter((r) => r.isDemonstration).length)} demonstration
                </span>
              )}
            </div>

            <div className="row-wrap">
              <label htmlFor="opp-sort-select" className="sr-only">
                Sort opportunities
              </label>
              <select
                id="opp-sort-select"
                className="select"
                style={{ width: 'auto', padding: '0.38rem 0.65rem', fontSize: '0.82rem' }}
                value={filters.sort}
                onChange={(e) => updateFilters({ sort: e.target.value as SortKey })}
              >
                {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                  <option key={k} value={k}>
                    Sort: {SORT_LABELS[k]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm"
                disabled={filtered.length === 0}
                onClick={handleExport}
              >
                Export CSV ({formatInt(filtered.length)})
              </button>
            </div>
          </div>
        </div>

        {pageRecords.length === 0 ? (
          <EmptyPanel
            title="No opportunities match these filters"
            description="Try broadening your search terms, clearing a state or industry filter, or toggling demonstration records."
            actionLabel="Reset all filters"
            onAction={() => setSearchParams(new URLSearchParams(), { replace: true })}
          />
        ) : (
          <div className="opp-list">
            {pageRecords.map((opp) => {
              const stale = !opp.isDemonstration && isStale(opp.verification.lastVerifiedAt, now);
              const saved = isSaved(opp.id);
              return (
                <article
                  key={opp.id}
                  className={`opp-card${opp.isDemonstration ? ' demo' : ''}${selectedId === opp.id ? ' selected' : ''}`}
                >
                  <div className="opp-top">
                    <div className="opp-badges">
                      <EventTypeBadge type={opp.eventType} />
                      <ClassificationBadge value={opp.classification} />
                      <VerificationBadge status={opp.verification.status} stale={stale} />
                    </div>
                    <div className="row-wrap" style={{ gap: '0.45rem' }}>
                      <DeadlineBadge date={opp.deadline.date} isEstimated={opp.deadline.isEstimated} now={now} />
                      {opp.opportunity.estimatedValueUsd !== null && opp.opportunity.estimatedValueUsd !== undefined && (
                        <span className="badge mono">{formatUsd(opp.opportunity.estimatedValueUsd, true)}</span>
                      )}
                    </div>
                  </div>

                  <h3 className="opp-title">
                    <button
                      type="button"
                      className="opp-title-btn"
                      onClick={() => setSelectedId(opp.id)}
                    >
                      {opp.title}
                    </button>
                  </h3>

                  <div className="opp-meta">
                    <span>
                      <strong>{opp.organization.name}</strong>
                      {opp.counterparty ? ` → ${opp.counterparty.name}` : ''}
                    </span>
                    <span>{formatLocation(opp.location)}</span>
                    <span>
                      {SECTOR_LABELS[opp.industry.sector]}
                      {opp.industry.naics ? ` · NAICS ${opp.industry.naics}` : ''}
                    </span>
                  </div>

                  <p className="opp-summary">{opp.opportunity.summary}</p>

                  <div className="opp-footer">
                    <div className="row-wrap" style={{ gap: '0.9rem' }}>
                      <span className="mono">Deadline: {formatDate(opp.deadline.date)}</span>
                      <span className="mono">Verified: {formatDate(opp.verification.lastVerifiedAt)}</span>
                      <span>{opp.source.name}</span>
                    </div>
                    <div className="row-wrap" style={{ gap: '0.4rem' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${saved ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => toggle(opp.id)}
                        aria-pressed={saved}
                      >
                        {saved ? '★ Saved' : '☆ Save'}
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => setSelectedId(opp.id)}>
                        Inspect
                      </button>
                      <a
                        className="btn btn-sm btn-ghost"
                        href={opp.source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Source ↗
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {visibleCount < filtered.length && (
          <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            >
              Load more ({formatInt(filtered.length - visibleCount)} remaining)
            </button>
          </div>
        )}
      </section>

      <OpportunityDrawer
        opportunity={selectedOpportunity}
        onClose={() => setSelectedId(null)}
        saved={selectedOpportunity ? isSaved(selectedOpportunity.id) : false}
        onToggleSave={toggle}
      />
    </div>
  );
}
