import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useBenchmarks, useIntelligenceBundle, usePageMeta } from '../hooks/useIntelligence';
import { formatDateTime, formatInt, formatNumber, formatUsd } from '../domain/format';
import { aggregateRun, costPerMillionTokens } from '../domain/benchmark';
import { ErrorPanel, LoadingPanel } from '../components/StatePanels';
import { BID_WATCH_OFFER } from '../services/offers';

export function HomePage() {
  usePageMeta({
    title: 'Commercial Intelligence Platform',
    description:
      'Self-service commercial intelligence built on verifiable public records: expiring federal contracts, small-business funding, bid monitoring, expansion tracking and audited GPU benchmarks.',
    path: '/',
  });

  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const bundle = useIntelligenceBundle();
  const benchmarks = useBenchmarks();

  const stats = useMemo(() => {
    const opps = bundle.data?.opportunities ?? [];
    const verified = opps.filter((o) => !o.isDemonstration);
    const demo = opps.filter((o) => o.isDemonstration);
    const renewals = opps.filter((o) => o.eventType === 'contract_expiration');
    const funding = opps.filter((o) => o.eventType === 'funding_opportunity');
    const bids = verified.filter((o) => o.eventType === 'bid_solicitation');
    const expansions = verified.filter((o) => o.eventType === 'facility_expansion');
    const renewalValue = renewals.reduce((s, o) => s + (o.opportunity.estimatedValueUsd ?? 0), 0);
    const states = new Set(verified.filter((o) => o.location.region !== 'US').map((o) => o.location.region));
    return {
      total: opps.length,
      verifiedCount: verified.length,
      demoCount: demo.length,
      renewalsCount: renewals.length,
      fundingCount: funding.length,
      bidsCount: bids.length,
      expansionsCount: expansions.length,
      renewalValue,
      statesCovered: [...states].sort(),
    };
  }, [bundle.data]);

  const topBench = useMemo(() => {
    const run = benchmarks.data?.runs.find((r) => r.concurrency === 32) ?? benchmarks.data?.runs[0];
    if (!run) return null;
    const agg = aggregateRun(run);
    const cost = run.observedPriceUsdPerHour ? costPerMillionTokens(run.observedPriceUsdPerHour, agg.endToEndTps) : null;
    return { run, agg, cost };
  }, [benchmarks.data]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/explorer?q=${encodeURIComponent(q)}` : '/explorer');
  };

  return (
    <div className="container">
      <section style={{ padding: '3.25rem 0 2.5rem', borderBottom: '1px solid var(--border)' }}>
        <div className="stack-md" style={{ maxWidth: '78ch' }}>
          <span className="eyebrow">DeLeon Systems · Commercial Intelligence</span>
          <h1 style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.35rem)', lineHeight: 1.08 }}>
            Source-verified commercial intelligence for contractors, suppliers and operators.
          </h1>
          <p className="page-lede" style={{ marginTop: 0 }}>
            Track expiring federal contracts, small-business funding programs, public bids and regional expansion
            signals from a single auditable feed. Every record links directly to its originating public source and
            explicitly separates confirmed events from inferred opportunities.
          </p>

          <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
            <a href={BID_WATCH_OFFER.paymentUrl} className="btn btn-primary" rel="noopener noreferrer">
              Buy {BID_WATCH_OFFER.name} · {BID_WATCH_OFFER.priceLabel}
            </a>
            <Link to="/bid-watch" className="btn">
              See Missouri Bid Watch
            </Link>
          </div>

          <form onSubmit={handleSearch} className="row-wrap" style={{ marginTop: '0.5rem', maxWidth: 640 }}>
            <label htmlFor="home-search" className="sr-only">
              Search commercial opportunities
            </label>
            <input
              id="home-search"
              type="search"
              className="input"
              style={{ flex: '1 1 280px' }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search agency, incumbent, NAICS, city or award ID…"
            />
            <button type="submit" className="btn">
              Search Explorer
            </button>
            <Link to="/map" className="btn">
              Open US Map
            </Link>
          </form>

          <div className="row-wrap dim" style={{ fontSize: '0.8rem' }}>
            <span>Quick queries:</span>
            {['Tinker', 'Tulsa', 'HVAC', 'Small business', '541512'].map((term) => (
              <Link
                key={term}
                to={`/explorer?q=${encodeURIComponent(term)}`}
                className="chip"
                style={{ textDecoration: 'none' }}
              >
                {term}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: '2rem 0' }} aria-label="Live feed telemetry">
        {bundle.isLoading ? (
          <LoadingPanel label="Loading verified intelligence feeds…" rows={2} />
        ) : bundle.isError ? (
          <ErrorPanel title="Unable to load intelligence feeds" error={bundle.error} onRetry={() => bundle.refetch()} />
        ) : (
          <>
            <div className="kpi-strip">
              <div className="kpi-card">
                <span className="kpi-label">Verified public records at collection</span>
                <span className="kpi-value teal">{formatInt(stats.verifiedCount)}</span>
                <span className="kpi-sub">
                  Federal and regional records · demos excluded
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Contract end dates</span>
                <span className="kpi-value">{formatInt(stats.renewalsCount)}</span>
                <span className="kpi-sub">
                  {stats.statesCovered.join(', ')} · {formatUsd(stats.renewalValue, true)} obligated
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Funding notices</span>
                <span className="kpi-value">{formatInt(stats.fundingCount)}</span>
                <span className="kpi-sub">Federal programs and state incentives</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Last feed manifest</span>
                <span className="kpi-value" style={{ fontSize: '1.05rem', paddingTop: '0.35rem' }}>
                  {formatDateTime(bundle.data?.manifest.generatedAt)}
                </span>
                <span className="kpi-sub">SHA-256 verified JSON feeds</span>
              </div>
            </div>

            {(bundle.data?.failedFeeds.length ?? 0) > 0 && (
              <div className="notice notice-amber" role="status">
                <strong>Partial feed load:</strong> {bundle.data!.failedFeeds.map((f) => f.feed).join(', ')} failed to
                load. Available feeds remain interactive.
              </div>
            )}
          </>
        )}
      </section>

      <section style={{ paddingBottom: '2.5rem' }} aria-labelledby="modules-heading">
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <div>
            <span className="eyebrow">Intelligence modules</span>
            <h2 id="modules-heading" style={{ fontSize: '1.5rem', marginTop: '0.35rem' }}>
              Purpose-built workflows over one canonical schema
            </h2>
          </div>
          <Link to="/explorer" className="btn btn-sm">
            Explore all records →
          </Link>
        </div>

        <div className="grid grid-3">
          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge badge-verified">Federal and state</span>
              <span className="mono dim">{formatInt(stats.renewalsCount)} records</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>Government Contract Renewals</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              Expiring federal contracts across Oklahoma, Arkansas, Kansas and Missouri with obligated values, incumbent
              UEIs, NAICS codes and direct award-record links.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/contract-renewals" className="btn btn-sm">
                Open Renewal Tracker →
              </Link>
            </div>
          </article>

          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge badge-verified">Grants and incentives</span>
              <span className="mono dim">{formatInt(stats.fundingCount)} records</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>Business Funding Discovery</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              Federal and state funding notices for small businesses and other eligible
              organizations.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/funding" className="btn btn-sm">
                Open Funding Discovery →
              </Link>
            </div>
          </article>

          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge badge-verified">Missouri bids</span>
              <span className="mono dim">{formatInt(stats.bidsCount)} records</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>Bid Watch</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              Check bid openings against state invitations and amendments. Compare original dates with revised deadlines.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <a href={BID_WATCH_OFFER.paymentUrl} className="btn btn-sm btn-primary" rel="noopener noreferrer">
                Buy Bid Watch · {BID_WATCH_OFFER.priceLabel}
              </a>
            </div>
          </article>

          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge badge-verified">Oklahoma projects</span>
              <span className="mono dim">{formatInt(stats.expansionsCount)} records</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>Expansion Watch</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              See which facilities are expanding, what the company has announced and what to ask before pursuing work.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/expansion-watch" className="btn btn-sm">
                Open Expansion Watch →
              </Link>
            </div>
          </article>

          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge badge-verified">Measured · 48 lanes</span>
              <span className="mono dim">NVIDIA GB10</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>GPU Benchmark Laboratory</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              {topBench
                ? `Reproducible decode telemetry on Lium GB10 (${formatNumber(topBench.agg.endToEndTps, 2)} tok/s end-to-end at 32 lanes${topBench.cost ? `, ~$${formatNumber(topBench.cost, 3)}/1M output tokens` : ''}) with live browser lane audit.`
                : 'Audited local-inference throughput, TTFT and rental cost modeling for document extraction pipelines.'}
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/gpu-lab" className="btn btn-sm">
                Inspect GPU Lab →
              </Link>
            </div>
          </article>

          <article className="panel stack-sm">
            <div className="row-between">
              <span className="badge">Self-hosted SVG</span>
              <span className="mono dim">50 states + US</span>
            </div>
            <h3 style={{ fontSize: '1.1rem' }}>Interactive Opportunity Map</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              Regional choropleth built with Albers USA geometry, industry filters, state-level value rollups and
              instant drill-down to underlying source records.
            </p>
            <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/map" className="btn btn-sm">
                Launch Map →
              </Link>
            </div>
          </article>
        </div>
      </section>

      <section style={{ padding: '2rem 0', borderTop: '1px solid var(--border)' }} aria-labelledby="integrity-heading">
        <div className="grid grid-2">
          <div className="panel-elevated stack-sm">
            <span className="eyebrow">Data integrity standard</span>
            <h2 id="integrity-heading" style={{ fontSize: '1.35rem' }}>
              Auditable evidence, never fabricated claims
            </h2>
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              Every opportunity in this platform is validated at ingest and again in the browser against a strict Zod
              schema requiring an immutable ID, organization, geography, industry, discovery timestamp, deadline,
              original HTTPS source URL, verification method and last-verified timestamp.
            </p>
            <ul className="muted" style={{ paddingLeft: '1.15rem', margin: '0.25rem 0 0', fontSize: '0.88rem' }}>
              <li>
                <strong style={{ color: 'var(--teal-300)' }}>Confirmed events</strong> reflect facts directly stated in
                an official award, solicitation or filing.
              </li>
              <li>
                <strong style={{ color: 'var(--amber-300)' }}>Inferred opportunities</strong> are explicitly labeled as
                analytical conclusions that require independent buyer verification.
              </li>
              <li>
                <strong style={{ color: 'var(--ink-100)' }}>Demonstration datasets</strong> are restricted to reserved{' '}
                <code>example.com</code> URLs and can be hidden with one click.
              </li>
            </ul>
            <div className="row-wrap" style={{ marginTop: '0.5rem' }}>
              <Link to="/reports" className="btn btn-sm">
                Read Intelligence Reports
              </Link>
              <Link to="/pricing" className="btn btn-sm btn-ghost">
                View Pricing
              </Link>
            </div>
          </div>

          <div className="panel stack-sm">
            <span className="eyebrow">Founder &amp; independent engineering</span>
            <h2 style={{ fontSize: '1.35rem' }}>Built by Chip Sineath · DeLeon Systems</h2>
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              DeLeon Systems combines operational discipline (CSSC Lean Six Sigma Black Belt, multi-location retail
              turnaround, enterprise technology operations at Walmart) with independent software engineering and
              public-data research.
            </p>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              The complete founder portfolio, all five operational case studies, field notes, Sumwarden and every daily
              engineering blog post remain preserved at their original URLs.
            </p>
            <div className="row-wrap" style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
              <Link to="/founder" className="btn btn-sm">
                Founder Portfolio
              </Link>
              <Link to="/publications" className="btn btn-sm">
                Publications Archive
              </Link>
              <a href="/resume/" className="btn btn-sm btn-ghost">
                Résumé →
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
