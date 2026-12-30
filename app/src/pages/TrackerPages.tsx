import { useMemo } from 'react';
import { Link } from 'react-router';
import { useIntelligenceBundle, usePageMeta } from '../hooks/useIntelligence';
import { OpportunityExplorerView } from '../components/OpportunityExplorerView';
import { DemonstrationBanner, ErrorPanel, LoadingPanel } from '../components/StatePanels';
import { formatInt, formatMonth, formatUsd } from '../domain/format';

export function ContractRenewalsPage() {
  usePageMeta({
    title: 'Government Contract Renewal Tracker',
    description:
      'Track expiring federal contracts across Oklahoma, Arkansas, Kansas and Missouri sourced directly from USAspending.gov.',
    path: '/contract-renewals',
  });

  const bundle = useIntelligenceBundle();
  const renewals = useMemo(
    () => (bundle.data?.opportunities ?? []).filter((o) => o.eventType === 'contract_expiration'),
    [bundle.data],
  );

  const summary = useMemo(() => {
    const totalValue = renewals.reduce((s, o) => s + (o.opportunity.estimatedValueUsd ?? 0), 0);
    const byMonth = new Map<string, { month: string; count: number; value: number }>();
    const agencies = new Set<string>();
    for (const r of renewals) {
      agencies.add(r.organization.name);
      if (r.deadline.date) {
        const key = r.deadline.date.slice(0, 7);
        const cur = byMonth.get(key) ?? { month: key, count: 0, value: 0 };
        cur.count++;
        cur.value += r.opportunity.estimatedValueUsd ?? 0;
        byMonth.set(key, cur);
      }
    }
    const timeline = [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(0, 12);
    const maxCount = Math.max(1, ...timeline.map((t) => t.count));
    return { totalValue, agencyCount: agencies.size, timeline, maxCount };
  }, [renewals]);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">USAspending.gov · Confirmed award end dates</span>
            <h1>Government Contract Renewal Tracker</h1>
            <p className="page-lede">
              Verified federal contract awards (≥ \$1M obligated) whose current period of performance ends within 365
              days across OK, AR, KS and MO. Period-of-performance end dates are confirmed public facts; whether an
              agency recompetes or extends must be confirmed on SAM.gov.
            </p>
          </div>
          <Link to="/map" className="btn btn-sm">
            View on US Map →
          </Link>
        </div>
      </header>

      {bundle.isLoading ? (
        <LoadingPanel label="Loading USAspending renewal feed…" />
      ) : bundle.isError ? (
        <ErrorPanel error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="kpi-strip">
            <div className="kpi-card">
              <span className="kpi-label">Expiring awards tracked</span>
              <span className="kpi-value teal">{formatInt(renewals.length)}</span>
              <span className="kpi-sub">100% verified USAspending.gov records</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Obligated contract value</span>
              <span className="kpi-value">{formatUsd(summary.totalValue, true)}</span>
              <span className="kpi-sub">Sum of reported obligated amounts</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Awarding sub-agencies</span>
              <span className="kpi-value">{formatInt(summary.agencyCount)}</span>
              <span className="kpi-sub">Distinct federal buying offices</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Next expiration</span>
              <span className="kpi-value" style={{ fontSize: '1.2rem', paddingTop: '0.25rem' }}>
                {renewals[0]?.deadline.date ?? '—'}
              </span>
              <span className="kpi-sub">Soonest period end date</span>
            </div>
          </div>

          {summary.timeline.length > 0 && (
            <section className="panel stack-sm" aria-label="Contract expirations by month">
              <div className="row-between">
                <h2 style={{ fontSize: '1rem' }}>Expiration schedule (next 12 months)</h2>
                <span className="dim" style={{ fontSize: '0.8rem' }}>
                  Award count &amp; obligated volume by end month
                </span>
              </div>
              <div className="grid grid-3" style={{ gap: '0.65rem 1.25rem' }}>
                {summary.timeline.map((m) => (
                  <div key={m.month} className="stack-sm" style={{ gap: '0.28rem' }}>
                    <div className="row-between" style={{ fontSize: '0.8rem' }}>
                      <span className="mono">{formatMonth(m.month)}</span>
                      <span className="mono dim">
                        {m.count} · {formatUsd(m.value, true)}
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${(m.count / summary.maxCount) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <OpportunityExplorerView
            records={bundle.data?.opportunities ?? []}
            lockedEventType="contract_expiration"
            exportPrefix="deleon-contract-renewals"
          />
        </div>
      )}
    </div>
  );
}

export function FundingPage() {
  usePageMeta({
    title: 'Business Funding Discovery',
    description:
      'Discover open federal grants and cooperative agreements eligible for small businesses and for-profit organizations, sourced from Grants.gov.',
    path: '/funding',
  });

  const bundle = useIntelligenceBundle();
  const funding = useMemo(
    () => (bundle.data?.opportunities ?? []).filter((o) => o.eventType === 'funding_opportunity'),
    [bundle.data],
  );

  const agencies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of funding) counts.set(f.organization.name, (counts.get(f.organization.name) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [funding]);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Grants.gov · Small business &amp; for-profit eligible</span>
            <h1>Business Funding Discovery</h1>
            <p className="page-lede">
              Posted federal funding notices where small businesses (code 23) or for-profit organizations (code 22) are
              listed as eligible applicants. Review full eligibility, cost-share and SAM.gov UEI requirements on
              Grants.gov before preparing an application.
            </p>
          </div>
        </div>
      </header>

      {bundle.isLoading ? (
        <LoadingPanel label="Loading Grants.gov business funding feed…" />
      ) : bundle.isError ? (
        <ErrorPanel error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="kpi-strip">
            <div className="kpi-card">
              <span className="kpi-label">Open funding notices</span>
              <span className="kpi-value teal">{formatInt(funding.length)}</span>
              <span className="kpi-sub">Posted on Grants.gov at retrieval</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">With published close date</span>
              <span className="kpi-value">{formatInt(funding.filter((f) => f.deadline.date !== null).length)}</span>
              <span className="kpi-sub">Sorted soonest-closing first</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Small-business tagged</span>
              <span className="kpi-value">
                {formatInt(funding.filter((f) => f.tags.includes('Small business eligible')).length)}
              </span>
              <span className="kpi-sub">Eligibility code 23 confirmed</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Top issuing agency</span>
              <span className="kpi-value" style={{ fontSize: '0.95rem', paddingTop: '0.25rem' }}>
                {agencies[0]?.[0] ?? '—'}
              </span>
              <span className="kpi-sub">{agencies[0] ? `${agencies[0][1]} posted notices` : ''}</span>
            </div>
          </div>

          <OpportunityExplorerView
            records={bundle.data?.opportunities ?? []}
            lockedEventType="funding_opportunity"
            exportPrefix="deleon-business-funding"
          />
        </div>
      )}
    </div>
  );
}

export function BidWatchPage() {
  usePageMeta({
    title: 'Bid Watch — Active Solicitations & RFPs',
    description:
      'Monitor active public RFPs, IFBs and RFQs with response deadline tracking and SAM.gov API v2 ingestion readiness.',
    path: '/bid-watch',
  });

  const bundle = useIntelligenceBundle();
  const bids = useMemo(
    () => (bundle.data?.opportunities ?? []).filter((o) => o.eventType === 'bid_solicitation'),
    [bundle.data],
  );
  const hasDemo = bids.some((b) => b.isDemonstration);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Solicitation monitor · SAM.gov &amp; regional portals</span>
            <h1>Bid Watch</h1>
            <p className="page-lede">
              Tracks active Requests for Proposals (RFPs), Invitations for Bids (IFBs), RFQs and pre-solicitation
              notices with response-deadline urgency scoring.
            </p>
          </div>
          <Link to="/billing" className="btn btn-sm">
            Configure Bid Alerts →
          </Link>
        </div>
      </header>

      {hasDemo && (
        <DemonstrationBanner
          moduleName="Bid Watch"
          connectorHint="A production SAM.gov v2 ingestion script (scripts/ingest/sam-gov.ts) is included in this repository; add a free SAM_API_KEY secret in GitHub Actions to populate live federal solicitations automatically."
        />
      )}

      {bundle.isLoading ? (
        <LoadingPanel label="Loading Bid Watch feed…" />
      ) : bundle.isError ? (
        <ErrorPanel error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <OpportunityExplorerView
          records={bundle.data?.opportunities ?? []}
          lockedEventType="bid_solicitation"
          exportPrefix="deleon-bid-watch"
        />
      )}
    </div>
  );
}

export function ExpansionWatchPage() {
  usePageMeta({
    title: 'Expansion Watch — Facility & Permit Signals',
    description:
      'Monitor commercial building permits, zoning dockets, utility capacity upgrades and inferred expansion signals.',
    path: '/expansion-watch',
  });

  const bundle = useIntelligenceBundle();
  const expansions = useMemo(
    () => (bundle.data?.opportunities ?? []).filter((o) => o.eventType === 'facility_expansion'),
    [bundle.data],
  );
  const hasDemo = expansions.some((e) => e.isDemonstration);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Regional capital expenditure &amp; site growth</span>
            <h1>Expansion Watch</h1>
            <p className="page-lede">
              Surfaces facility additions, industrial permits, zoning dockets and utility upgrades so commercial trades
              and B2B suppliers engage ahead of subcontracting award cycles. Confirmed filings and inferred leads are
              always labeled separately.
            </p>
          </div>
          <Link to="/pricing" className="btn btn-sm">
            Request Jurisdiction Coverage →
          </Link>
        </div>
      </header>

      {hasDemo && (
        <DemonstrationBanner
          moduleName="Expansion Watch"
          connectorHint="Municipal building-permit portals and county planning dockets vary by jurisdiction and are onboarded via custom ingestion adapters (see docs/DATA_INGESTION.md)."
        />
      )}

      {bundle.isLoading ? (
        <LoadingPanel label="Loading Expansion Watch feed…" />
      ) : bundle.isError ? (
        <ErrorPanel error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <OpportunityExplorerView
          records={bundle.data?.opportunities ?? []}
          lockedEventType="facility_expansion"
          exportPrefix="deleon-expansion-watch"
        />
      )}
    </div>
  );
}
