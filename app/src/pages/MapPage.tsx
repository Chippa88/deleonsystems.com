import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  SECTORS,
  SECTOR_LABELS,
  type EventType,
  type Opportunity,
  type Sector,
} from '../domain/opportunity';
import { formatLocation, regionName } from '../domain/geo';
import { formatDate, formatInt, formatUsd, pluralize } from '../domain/format';
import { useIntelligenceBundle, usePageMeta, useWatchlist } from '../hooks/useIntelligence';
import { UsOpportunityMap } from '../components/UsOpportunityMap';
import { ClassificationBadge, DeadlineBadge, EventTypeBadge, VerificationBadge } from '../components/Badges';
import { OpportunityDrawer } from '../components/OpportunityDrawer';
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../components/StatePanels';

export function MapPage() {
  usePageMeta({
    title: 'Interactive Opportunity Map',
    description:
      'Explore geographic distribution of verified federal contract renewals, grants, bids and expansion signals across the United States.',
    path: '/map',
  });

  const bundle = useIntelligenceBundle();
  const { isSaved, toggle } = useWatchlist();

  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [eventType, setEventType] = useState<EventType | 'all'>('all');
  const [sector, setSector] = useState<Sector | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [inspected, setInspected] = useState<Opportunity | null>(null);

  const mapRecords = useMemo(() => {
    const all = bundle.data?.opportunities ?? [];
    return all.filter((o) => {
      if (verifiedOnly && o.isDemonstration) return false;
      if (eventType !== 'all' && o.eventType !== eventType) return false;
      if (sector !== 'all' && o.industry.sector !== sector) return false;
      return true;
    });
  }, [bundle.data, verifiedOnly, eventType, sector]);

  const regionTable = useMemo(() => {
    const map = new Map<string, { code: string; count: number; value: number; verified: number }>();
    for (const o of mapRecords) {
      const c = o.location.region;
      const cur = map.get(c) ?? { code: c, count: 0, value: 0, verified: 0 };
      cur.count++;
      cur.value += o.opportunity.estimatedValueUsd ?? 0;
      if (!o.isDemonstration) cur.verified++;
      map.set(c, cur);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  }, [mapRecords]);

  const drilldown = useMemo(() => {
    const base = selectedRegion ? mapRecords.filter((o) => o.location.region === selectedRegion) : mapRecords;
    return [...base].sort((a, b) => (a.deadline.date ?? '9999').localeCompare(b.deadline.date ?? '9999')).slice(0, 15);
  }, [mapRecords, selectedRegion]);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Geographic intelligence</span>
            <h1>Interactive Opportunity Map</h1>
            <p className="page-lede">
              Inspect regional concentration of expiring federal awards, funding programs, bids and expansion signals.
              Select any state on the map or in the regional table to drill down.
            </p>
          </div>
          <Link
            to={selectedRegion ? `/explorer?region=${selectedRegion}` : '/explorer'}
            className="btn btn-primary btn-sm"
          >
            Open selection in Explorer →
          </Link>
        </div>
      </header>

      {bundle.isLoading ? (
        <LoadingPanel label="Loading geographic feed data…" rows={4} />
      ) : bundle.isError ? (
        <ErrorPanel title="Unable to load geographic feeds" error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="panel row-wrap" style={{ padding: '0.85rem 1rem' }}>
            <div className="field" style={{ minWidth: 190 }}>
              <label htmlFor="map-event-filter">Event type</label>
              <select
                id="map-event-filter"
                className="select"
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType | 'all')}
              >
                <option value="all">All event types</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {EVENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div className="field" style={{ minWidth: 220 }}>
              <label htmlFor="map-sector-filter">Industry sector</label>
              <select
                id="map-sector-filter"
                className="select"
                value={sector}
                onChange={(e) => setSector(e.target.value as Sector | 'all')}
              >
                <option value="all">All sectors</option>
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {SECTOR_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <label className="checkbox-row" style={{ alignSelf: 'flex-end', paddingBottom: '0.45rem' }}>
              <span>
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                />
                <span>Verified records only (hide demo)</span>
              </span>
            </label>
          </div>

          <div className="map-shell">
            <UsOpportunityMap
              opportunities={mapRecords}
              selectedRegion={selectedRegion}
              onSelectRegion={setSelectedRegion}
            />

            <div className="panel stack-sm">
              <div className="row-between">
                <h2 style={{ fontSize: '1.05rem' }}>Coverage by region</h2>
                <span className="mono dim">{pluralize(regionTable.length, 'region')}</span>
              </div>
              <div className="table-wrap" tabIndex={0} style={{ maxHeight: 460, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Region</th>
                      <th className="num">Records</th>
                      <th className="num">Verified</th>
                      <th className="num">Reported value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regionTable.map((row) => {
                      const active = selectedRegion === row.code;
                      return (
                        <tr
                          key={row.code}
                          style={{
                            cursor: 'pointer',
                            background: active ? 'var(--teal-dim)' : undefined,
                          }}
                          onClick={() => setSelectedRegion(active ? null : row.code)}
                        >
                          <td>
                            <button
                              type="button"
                              className="opp-title-btn"
                              style={{ fontWeight: active ? 600 : 500, color: active ? 'var(--teal-300)' : undefined }}
                            >
                              {regionName(row.code)} {row.code !== 'US' ? `(${row.code})` : ''}
                            </button>
                          </td>
                          <td className="num">{formatInt(row.count)}</td>
                          <td className="num">{formatInt(row.verified)}</td>
                          <td className="num">{row.value > 0 ? formatUsd(row.value, true) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <section className="stack-md" aria-label="Regional drill-down opportunities">
            <div className="row-between">
              <div>
                <h2 style={{ fontSize: '1.25rem' }}>
                  {selectedRegion ? `${regionName(selectedRegion)} — Soonest Deadlines` : 'Soonest Deadlines Across Selection'}
                </h2>
                <p className="dim" style={{ fontSize: '0.84rem' }}>
                  Showing up to 15 records sorted by soonest deadline.
                </p>
              </div>
              {selectedRegion && (
                <button type="button" className="btn btn-sm" onClick={() => setSelectedRegion(null)}>
                  Clear state filter
                </button>
              )}
            </div>

            {drilldown.length === 0 ? (
              <EmptyPanel
                title="No records in this selection"
                description="Reset the state, event type or sector filters to view available opportunities."
                actionLabel="Reset map filters"
                onAction={() => {
                  setSelectedRegion(null);
                  setEventType('all');
                  setSector('all');
                  setVerifiedOnly(false);
                }}
              />
            ) : (
              <div className="opp-list">
                {drilldown.map((o) => (
                  <article key={o.id} className={`opp-card${o.isDemonstration ? ' demo' : ''}`}>
                    <div className="opp-top">
                      <div className="opp-badges">
                        <EventTypeBadge type={o.eventType} />
                        <ClassificationBadge value={o.classification} />
                        <VerificationBadge status={o.verification.status} />
                      </div>
                      <div className="row-wrap" style={{ gap: '0.4rem' }}>
                        <DeadlineBadge date={o.deadline.date} isEstimated={o.deadline.isEstimated} />
                        {o.opportunity.estimatedValueUsd ? (
                          <span className="badge mono">{formatUsd(o.opportunity.estimatedValueUsd, true)}</span>
                        ) : null}
                      </div>
                    </div>
                    <h3 className="opp-title">
                      <button type="button" className="opp-title-btn" onClick={() => setInspected(o)}>
                        {o.title}
                      </button>
                    </h3>
                    <div className="opp-meta">
                      <span>
                        <strong>{o.organization.name}</strong>
                      </span>
                      <span>{formatLocation(o.location)}</span>
                      <span className="mono">Deadline: {formatDate(o.deadline.date)}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <OpportunityDrawer
        opportunity={inspected}
        onClose={() => setInspected(null)}
        saved={inspected ? isSaved(inspected.id) : false}
        onToggleSave={toggle}
      />
    </div>
  );
}
