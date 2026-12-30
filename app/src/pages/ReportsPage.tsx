import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useBenchmarks, useIntelligenceBundle, usePageMeta } from '../hooks/useIntelligence';
import { SECTOR_LABELS } from '../domain/opportunity';
import { regionName } from '../domain/geo';
import { aggregateRun, costPerMillionTokens } from '../domain/benchmark';
import { formatDate, formatInt, formatNumber, formatUsd } from '../domain/format';
import { downloadText } from '../domain/csv';
import { ErrorPanel, LoadingPanel } from '../components/StatePanels';

interface ReportDefinition {
  slug: string;
  title: string;
  category: string;
  status: 'verified' | 'demonstration';
  publishedDate: string;
  summary: string;
  methodology: string;
  metrics: { label: string; value: string }[];
  tableTitle: string;
  tableHeaders: string[];
  tableRows: string[][];
  takeaways: string[];
}

export function ReportsPage() {
  const { slug } = useParams();
  const bundle = useIntelligenceBundle();
  const benchmarks = useBenchmarks();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  usePageMeta({
    title: slug ? 'Intelligence Report' : 'Intelligence Reports Library',
    description:
      'Data-derived commercial intelligence briefings computed directly from verified USAspending, Grants.gov and GPU benchmark telemetry.',
    path: slug ? `/reports/${slug}` : '/reports',
  });

  const reports = useMemo<ReportDefinition[]>(() => {
    const opps = bundle.data?.opportunities ?? [];
    const renewals = opps.filter((o) => o.eventType === 'contract_expiration' && !o.isDemonstration);
    const funding = opps.filter((o) => o.eventType === 'funding_opportunity' && !o.isDemonstration);
    const expansions = opps.filter((o) => o.eventType === 'facility_expansion');
    const runs = benchmarks.data?.runs ?? [];

    // 1. Contract Renewal Pipeline Brief
    const stateMap = new Map<string, { count: number; value: number }>();
    for (const r of renewals) {
      const cur = stateMap.get(r.location.region) ?? { count: 0, value: 0 };
      cur.count++;
      cur.value += r.opportunity.estimatedValueUsd ?? 0;
      stateMap.set(r.location.region, cur);
    }
    const totalRenewalValue = renewals.reduce((s, o) => s + (o.opportunity.estimatedValueUsd ?? 0), 0);
    const topSectorMap = new Map<string, number>();
    for (const r of renewals) topSectorMap.set(r.industry.sector, (topSectorMap.get(r.industry.sector) ?? 0) + 1);
    const topRenewalSector = [...topSectorMap.entries()].sort((a, b) => b[1] - a[1])[0];

    // 2. Business Funding Brief
    const agencyMap = new Map<string, { count: number; smallBiz: number }>();
    for (const f of funding) {
      const cur = agencyMap.get(f.organization.name) ?? { count: 0, smallBiz: 0 };
      cur.count++;
      if (f.tags.includes('Small business eligible')) cur.smallBiz++;
      agencyMap.set(f.organization.name, cur);
    }
    const topAgencies = [...agencyMap.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 8);

    // 3. GPU Benchmark Economics Brief
    const runRows = runs.map((r) => {
      const a = aggregateRun(r);
      const cost = r.observedPriceUsdPerHour ? `$${formatNumber(costPerMillionTokens(r.observedPriceUsdPerHour, a.endToEndTps), 3)}` : '—';
      return [
        r.hardware,
        r.model,
        String(r.concurrency),
        `${formatNumber(a.endToEndTps, 2)} tok/s`,
        `${formatNumber(a.meanTtft, 4)} s`,
        cost,
      ];
    });

    const latestDate = bundle.data?.manifest.generatedAt.slice(0, 10) ?? '2026-12-30';

    return [
      {
        slug: 'regional-federal-contract-renewal-pipeline',
        title: 'Regional Federal Contract Renewal Pipeline Brief (OK, AR, KS, MO)',
        category: 'Federal Contracting',
        status: 'verified',
        publishedDate: latestDate,
        summary:
          'Quantitative snapshot of federal contract awards (≥ $1M obligated) reaching their current period-of-performance end date within 365 days across the four-state corridor.',
        methodology:
          'Computed directly in-browser from data/feeds/contract-renewals.json, ingested from USAspending.gov (spending_by_award, contract types A–D). Obligated totals represent historical award obligations and do not guarantee follow-on contract ceilings.',
        metrics: [
          { label: 'Verified awards', value: formatInt(renewals.length) },
          { label: 'Obligated total', value: formatUsd(totalRenewalValue, true) },
          { label: 'States covered', value: String(stateMap.size) },
          {
            label: 'Leading sector',
            value: topRenewalSector ? SECTOR_LABELS[topRenewalSector[0] as keyof typeof SECTOR_LABELS] : '—',
          },
        ],
        tableTitle: 'Expiring award breakdown by state',
        tableHeaders: ['State', 'Awards expiring (≤ 365d)', 'Reported obligated value'],
        tableRows: [...stateMap.entries()]
          .sort((a, b) => b[1].value - a[1].value)
          .map(([code, s]) => [`${regionName(code)} (${code})`, formatInt(s.count), formatUsd(s.value)]),
        takeaways: [
          'Every award links directly to its USAspending.gov award page and retains the incumbent UEI where reported.',
          'Period-of-performance end dates are confirmed public facts; confirm recompete or option-exercise plans on SAM.gov before allocating proposal hours.',
          'Export the complete filtered CSV directly from the Contract Renewal Tracker for CRM import.',
        ],
      },
      {
        slug: 'federal-small-business-funding-landscape',
        title: 'Federal Small-Business & For-Profit Funding Landscape',
        category: 'Business Funding',
        status: 'verified',
        publishedDate: latestDate,
        summary:
          'Analysis of posted federal grants and cooperative agreements open to small businesses (code 23) and for-profit organizations (code 22) via Grants.gov.',
        methodology:
          'Computed directly from data/feeds/business-funding.json, ingested from the Grants.gov search2 and fetchOpportunity APIs. Only notices with status "posted" and upcoming or rolling deadlines at retrieval are included.',
        metrics: [
          { label: 'Open notices', value: formatInt(funding.length) },
          { label: 'Issuing agencies', value: formatInt(agencyMap.size) },
          {
            label: 'With close date',
            value: formatInt(funding.filter((f) => f.deadline.date !== null).length),
          },
          {
            label: 'Small-business tagged',
            value: formatInt(funding.filter((f) => f.tags.includes('Small business eligible')).length),
          },
        ],
        tableTitle: 'Top issuing federal agencies',
        tableHeaders: ['Issuing agency', 'Posted notices', 'Small-business tagged'],
        tableRows: topAgencies.map(([name, s]) => [name, formatInt(s.count), formatInt(s.smallBiz)]),
        takeaways: [
          'Grants.gov eligibility codes often span multiple applicant classes; review cost-share and commercialization requirements inside each linked NOFO.',
          'Organizations pursuing federal funding require an active SAM.gov Unique Entity Identifier (UEI) prior to submission.',
        ],
      },
      {
        slug: 'nvidia-gb10-local-inference-economics',
        title: 'NVIDIA GB10 Local Inference Economics: Basalt v0.12.0 & Qwen4-35B-A3B-NVFP4',
        category: 'Hardware & AI Infrastructure',
        status: 'verified',
        publishedDate: '2026-12-29',
        summary:
          'Audited decode throughput, time-to-first-token latency and implied per-million-token compute cost from 48 measured lanes on rented Lium GB10 hardware.',
        methodology:
          'All aggregates are recomputed from data/benchmarks/gpu-benchmarks.json (verbatim lane data from civic-pdf-refinery-bench/gb10.json). Covers short-prompt decode only; PDF accuracy and full pipeline overhead are tracked in the separate 90-day study protocol.',
        metrics: [
          { label: 'Measured runs', value: formatInt(runs.length) },
          { label: 'Audited lanes', value: formatInt(runs.reduce((s, r) => s + r.lanes.length, 0)) },
          { label: 'Observed rate', value: '$0.25/hr' },
          { label: 'Compute funding', value: 'Paid (Lium)' },
        ],
        tableTitle: 'Measured run summary',
        tableHeaders: ['Hardware', 'Model', 'Concurrency', 'End-to-end tok/s', 'Mean TTFT', 'Implied $/1M tok'],
        tableRows: runRows,
        takeaways: [
          'Doubling concurrency from 16 to 32 requests raised wall-clock throughput 24.8% (345.25 → 430.93 tok/s) while increasing mean TTFT by 2.54 seconds.',
          'At $0.25/hr observed rental pricing, 430.93 tok/s implies ~$0.161 per million output tokens during active decode; real pipeline budgets must add idle time, OCR and review.',
          'Accuracy regressions on bid deadlines take strict precedence over throughput gains under the DeLeon Systems evaluation protocol.',
        ],
      },
      {
        slug: 'demonstration-regional-expansion-brief',
        title: 'Demonstration Brief: Regional Industrial Expansion Signal Format',
        category: 'Expansion Watch',
        status: 'demonstration',
        publishedDate: '2026-12-30',
        summary:
          'Illustrative report structure demonstrating how municipal building permits, utility upgrades and inferred site-expansion signals are summarized once regional permit connectors are enabled.',
        methodology:
          'DEMONSTRATION REPORT: Built solely from synthetic fixtures in data/feeds/expansion-watch-demo.json using reserved example.com URLs. Represents zero real companies or active capital projects.',
        metrics: [
          { label: 'Fixture records', value: formatInt(expansions.length) },
          {
            label: 'Confirmed schema',
            value: formatInt(expansions.filter((e) => e.classification === 'confirmed_event').length),
          },
          {
            label: 'Inferred schema',
            value: formatInt(expansions.filter((e) => e.classification === 'inferred_opportunity').length),
          },
          { label: 'Data status', value: 'Demonstration only' },
        ],
        tableTitle: 'Demonstration fixture breakdown',
        tableHeaders: ['Fixture', 'Location', 'Classification', 'Illustrative scope'],
        tableRows: expansions.map((e) => [
          e.title.replace(/^Demonstration:\s*/i, ''),
          `${e.location.city ?? ''}, ${e.location.region}`,
          e.classification === 'confirmed_event' ? 'Confirmed event (demo)' : 'Inferred opportunity (demo)',
          SECTOR_LABELS[e.industry.sector],
        ]),
        takeaways: [
          'This brief demonstrates the print-ready structure used for client sector reports without fabricating real commercial activity.',
          'Live municipal permit and county planning connectors can be commissioned per jurisdiction on Team Intelligence and Enterprise plans.',
        ],
      },
    ];
  }, [bundle.data, benchmarks.data]);

  const activeReport = slug ? reports.find((r) => r.slug === slug) ?? null : null;
  const categories = ['all', ...new Set(reports.map((r) => r.category))];
  const filteredReports = reports.filter((r) => {
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return `${r.title} ${r.summary} ${r.category}`.toLowerCase().includes(q);
    }
    return true;
  });

  if (bundle.isLoading || benchmarks.isLoading) {
    return (
      <div className="container" style={{ paddingTop: '2.5rem' }}>
        <LoadingPanel label="Compiling intelligence reports from live feeds…" />
      </div>
    );
  }

  if (bundle.isError) {
    return (
      <div className="container" style={{ paddingTop: '2.5rem' }}>
        <ErrorPanel error={bundle.error} onRetry={() => bundle.refetch()} />
      </div>
    );
  }

  if (slug) {
    if (!activeReport) {
      return (
        <div className="container" style={{ paddingTop: '2.5rem' }}>
          <div className="panel stack-sm">
            <h1>Report not found</h1>
            <p className="muted">No intelligence report matches slug <code>{slug}</code>.</p>
            <Link to="/reports" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
              ← Back to Reports Library
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="container">
        <header className="page-header">
          <div className="no-print" style={{ marginBottom: '0.75rem' }}>
            <Link to="/reports" className="btn btn-sm btn-ghost">
              ← Back to Reports Library
            </Link>
          </div>
          <div className="page-header-row">
            <div>
              <div className="row-wrap" style={{ marginBottom: '0.5rem' }}>
                <span className="badge">{activeReport.category}</span>
                <span className={`badge ${activeReport.status === 'verified' ? 'badge-verified' : 'badge-demo'}`}>
                  {activeReport.status === 'verified' ? 'Computed from verified data' : 'Demonstration format'}
                </span>
                <span className="mono dim" style={{ fontSize: '0.78rem' }}>
                  Updated {formatDate(activeReport.publishedDate)}
                </span>
              </div>
              <h1>{activeReport.title}</h1>
              <p className="page-lede">{activeReport.summary}</p>
            </div>
            <div className="row-wrap no-print">
              <button type="button" className="btn btn-sm" onClick={() => window.print()}>
                Print / Save PDF
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  downloadText(`${activeReport.slug}.json`, `${JSON.stringify(activeReport, null, 2)}\n`, 'application/json')
                }
              >
                Export JSON
              </button>
            </div>
          </div>
        </header>

        <div className="stack-lg">
          <div className="kpi-strip">
            {activeReport.metrics.map((m) => (
              <div key={m.label} className="kpi-card">
                <span className="kpi-label">{m.label}</span>
                <span className="kpi-value" style={{ fontSize: '1.35rem' }}>
                  {m.value}
                </span>
              </div>
            ))}
          </div>

          <section className="panel stack-sm">
            <h2 style={{ fontSize: '1.15rem' }}>{activeReport.tableTitle}</h2>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    {activeReport.tableHeaders.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeReport.tableRows.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, ci) => (
                        <td key={ci} className={ci > 0 ? 'mono' : undefined}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid grid-2">
            <section className="panel stack-sm">
              <h2 style={{ fontSize: '1.1rem' }}>Key findings &amp; operational guidance</h2>
              <ul className="muted" style={{ paddingLeft: '1.15rem', margin: 0, fontSize: '0.9rem' }}>
                {activeReport.takeaways.map((t) => (
                  <li key={t} style={{ marginBottom: '0.45rem' }}>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel stack-sm">
              <h2 style={{ fontSize: '1.1rem' }}>Methodology &amp; data provenance</h2>
              <p className="muted" style={{ fontSize: '0.9rem' }}>
                {activeReport.methodology}
              </p>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Briefings &amp; data synthesis</span>
            <h1>Intelligence Reports Library</h1>
            <p className="page-lede">
              Print-ready analytical briefings generated dynamically from DeLeon Systems verified feeds and audited GPU
              benchmarks. Zero static marketing PDFs or fabricated statistics.
            </p>
          </div>
        </div>
      </header>

      <div className="stack-lg">
        <div className="panel row-between" style={{ padding: '0.85rem 1rem' }}>
          <div className="chip-row">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className="chip"
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === 'all' ? 'All categories' : cat}
              </button>
            ))}
          </div>
          <input
            type="search"
            className="input"
            style={{ maxWidth: 280 }}
            placeholder="Filter reports…"
            aria-label="Filter intelligence reports"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="grid grid-2">
          {filteredReports.map((r) => (
            <article key={r.slug} className="panel stack-sm">
              <div className="row-between">
                <div className="row-wrap" style={{ gap: '0.35rem' }}>
                  <span className="badge">{r.category}</span>
                  <span className={`badge ${r.status === 'verified' ? 'badge-verified' : 'badge-demo'}`}>
                    {r.status === 'verified' ? 'Verified data' : 'Demonstration format'}
                  </span>
                </div>
                <span className="mono dim" style={{ fontSize: '0.76rem' }}>
                  {formatDate(r.publishedDate)}
                </span>
              </div>
              <h2 style={{ fontSize: '1.15rem' }}>{r.title}</h2>
              <p className="muted" style={{ fontSize: '0.88rem' }}>
                {r.summary}
              </p>
              <div className="row-wrap" style={{ marginTop: 'auto', paddingTop: '0.6rem' }}>
                <Link to={`/reports/${r.slug}`} className="btn btn-primary btn-sm">
                  Open Report →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
