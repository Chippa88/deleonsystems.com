import { useMemo, useState } from 'react';
import { useBenchmarks, usePageMeta } from '../hooks/useIntelligence';
import { aggregateRun, auditRun, costPerMillionTokens, pctChange } from '../domain/benchmark';
import { formatInt, formatNumber } from '../domain/format';
import { downloadText } from '../domain/csv';
import { ErrorPanel, LoadingPanel } from '../components/StatePanels';

const STUDY_PHASES = [
  { window: 'Days 1–15', hours: 50, deliverable: 'Freeze public-source manifest, labels, model IDs and launch settings. Repeat the GB10 baseline.' },
  { window: 'Days 16–45', hours: 200, deliverable: 'Compare Qwen with a candidate replacement on a GB10. Measure direct inference separately from a read-only agent path.' },
  { window: 'Days 46–70', hours: 150, deliverable: 'Repeat a matched subset on RTX 5090 and RTX 5060 Ti where memory and availability permit. Record unsupported configurations.' },
  { window: 'Days 71–90', hours: 100, deliverable: 'Repeat best candidates on held-out documents. Publish failures, cost tables and reproduction instructions.' },
];

export function GpuLabPage() {
  usePageMeta({
    title: 'GPU Benchmark Laboratory',
    description:
      'Audited NVIDIA GB10 decode telemetry (Basalt v0.12.0 + Qwen4-35B-A3B-NVFP4), in-browser lane verification and rental cost sensitivity modeling.',
    path: '/gpu-lab',
  });

  const benchmarks = useBenchmarks();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [hourlyRate, setHourlyRate] = useState(0.25);
  const [utilizationPct, setUtilizationPct] = useState(100);

  const runs = benchmarks.data?.runs ?? [];
  const activeRun = useMemo(
    () => runs.find((r) => r.id === selectedRunId) ?? runs[runs.length - 1] ?? null,
    [runs, selectedRunId],
  );

  const comparison = useMemo(() => {
    if (runs.length < 2) return null;
    const low = runs[0]!;
    const high = runs[1]!;
    const aLow = aggregateRun(low);
    const aHigh = aggregateRun(high);
    return {
      low,
      high,
      aLow,
      aHigh,
      tpsGainPct: pctChange(aLow.endToEndTps, aHigh.endToEndTps),
      ttftDeltaS: aHigh.meanTtft - aLow.meanTtft,
    };
  }, [runs]);

  const activeAgg = useMemo(() => (activeRun ? aggregateRun(activeRun) : null), [activeRun]);
  const activeAudit = useMemo(() => (activeRun ? auditRun(activeRun) : []), [activeRun]);
  const allPassed = activeAudit.length > 0 && activeAudit.every((c) => c.pass);

  const effectiveTps = activeAgg ? activeAgg.endToEndTps * (utilizationPct / 100) : 0;
  const modeledCostPerM = effectiveTps > 0 ? costPerMillionTokens(hourlyRate, effectiveTps) : NaN;

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Reproducible hardware telemetry · Audited from raw lanes</span>
            <h1>GPU Benchmark Laboratory</h1>
            <p className="page-lede">
              Measured short-prompt decode observations collected on rented Lium NVIDIA GB10 hardware running Basalt
              v0.12.0 with Qwen4-35B-A3B-NVFP4. Every aggregate below is recomputed live in your browser from the 48
              sanitized lane observations and checked against <code>bench.py</code> tolerances.
            </p>
          </div>
          {benchmarks.data && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                downloadText('deleon-gpu-benchmarks.json', `${JSON.stringify(benchmarks.data, null, 2)}\n`, 'application/json')
              }
            >
              Download Raw JSON
            </button>
          )}
        </div>
      </header>

      {benchmarks.isLoading ? (
        <LoadingPanel label="Loading audited GPU benchmark observations…" />
      ) : benchmarks.isError ? (
        <ErrorPanel error={benchmarks.error} onRetry={() => benchmarks.refetch()} />
      ) : !activeRun || !activeAgg ? null : (
        <div className="stack-lg">
          <div className="notice notice-teal" role="status">
            <div>
              <strong>Live browser lane audit: {allPassed ? 'ALL CHECKS PASSED' : 'MISMATCH DETECTED'}</strong> · Recomputed
              from {activeRun.lanes.length} raw lane observations in <code>{activeRun.source.file}</code> (commit{' '}
              <code className="mono">{activeRun.source.commit.slice(0, 7)}</code>).
            </div>
            <a
              className="btn btn-sm"
              href={activeRun.source.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              View source JSON on GitHub ↗
            </a>
          </div>

          <section className="stack-sm" aria-label="Measured run comparison">
            <h2 style={{ fontSize: '1.2rem' }}>Measured runs (Lium · NVIDIA GB10 · Paid compute · Dec 29, 2026)</h2>
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Run</th>
                    <th className="num">Concurrency</th>
                    <th className="num">Output tokens</th>
                    <th className="num">Wall time</th>
                    <th className="num">Sum decode</th>
                    <th className="num">End-to-end tok/s</th>
                    <th className="num">Mean TTFT</th>
                    <th className="num">Est. $/1M tok (@ $0.25/hr)</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((r) => {
                    const a = aggregateRun(r);
                    const c = r.observedPriceUsdPerHour ? costPerMillionTokens(r.observedPriceUsdPerHour, a.endToEndTps) : NaN;
                    const selected = r.id === activeRun.id;
                    return (
                      <tr
                        key={r.id}
                        style={{ cursor: 'pointer', background: selected ? 'var(--teal-dim)' : undefined }}
                        onClick={() => setSelectedRunId(r.id)}
                      >
                        <td>
                          <button type="button" className="opp-title-btn" style={{ fontWeight: selected ? 600 : 500 }}>
                            {r.title}
                          </button>
                        </td>
                        <td className="num">{r.concurrency}</td>
                        <td className="num">{formatInt(a.totalCompletionTokens)}</td>
                        <td className="num">{formatNumber(r.reported.wall_s, 3)} s</td>
                        <td className="num">{formatNumber(a.sumDecodeTps, 1)} tok/s</td>
                        <td className="num teal" style={{ fontWeight: 600 }}>
                          {formatNumber(a.endToEndTps, 2)}
                        </td>
                        <td className="num">{formatNumber(a.meanTtft, 4)} s</td>
                        <td className="num">{Number.isFinite(c) ? `$${formatNumber(c, 3)}` : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {comparison && (
              <div className="kpi-strip" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                <div className="kpi-card">
                  <span className="kpi-label">Scaling 16 → 32 lanes</span>
                  <span className="kpi-value teal">+{formatNumber(comparison.tpsGainPct, 1)}%</span>
                  <span className="kpi-sub">Wall-clock end-to-end throughput gain</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">TTFT penalty (16 → 32)</span>
                  <span className="kpi-value">+{formatNumber(comparison.ttftDeltaS, 2)} s</span>
                  <span className="kpi-sub">Mean time-to-first-token increase</span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Selected median lane rate</span>
                  <span className="kpi-value">{formatNumber(activeAgg.medianDecodeTps, 1)}</span>
                  <span className="kpi-sub">
                    Range: {formatNumber(activeAgg.minDecodeTps, 1)} – {formatNumber(activeAgg.maxDecodeTps, 1)} tok/s
                  </span>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Selected max TTFT</span>
                  <span className="kpi-value">{formatNumber(activeAgg.maxTtft, 4)} s</span>
                  <span className="kpi-sub">Across {activeRun.lanes.length} concurrent lanes</span>
                </div>
              </div>
            )}
          </section>

          <div className="grid grid-2">
            <section className="panel stack-md" aria-label="In-browser audit verification">
              <div className="row-between">
                <h2 style={{ fontSize: '1.1rem' }}>Lane audit check ({activeRun.concurrency} lanes)</h2>
                <span className={`badge ${allPassed ? 'badge-verified' : 'badge-danger'}`}>
                  {allPassed ? 'Verified ✓' : 'Failed'}
                </span>
              </div>
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th className="num">Reported</th>
                      <th className="num">Recomputed</th>
                      <th className="num">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAudit.map((c) => (
                      <tr key={c.label}>
                        <td>{c.label}</td>
                        <td className="num">{formatNumber(c.reported, c.tolerance === 0 ? 0 : 4)}</td>
                        <td className="num">{formatNumber(c.recomputed, c.tolerance === 0 ? 0 : 4)}</td>
                        <td className="num">
                          <span className={`badge ${c.pass ? 'badge-verified' : 'badge-danger'}`}>
                            {c.pass ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <div className="kpi-label" style={{ marginBottom: '0.35rem' }}>
                  Exact engine launch flags ({activeRun.engine})
                </div>
                <code
                  className="mono"
                  style={{
                    display: 'block',
                    padding: '0.7rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--navy-950)',
                    border: '1px solid var(--border)',
                    fontSize: '0.78rem',
                    overflowX: 'auto',
                  }}
                >
                  {activeRun.flags.join(' ')}
                </code>
              </div>
            </section>

            <section className="panel stack-md" aria-label="Rental cost sensitivity calculator">
              <h2 style={{ fontSize: '1.1rem' }}>Rental cost sensitivity model</h2>
              <p className="muted" style={{ fontSize: '0.86rem' }}>
                Adjust the hourly GPU rental rate and effective duty cycle (to account for idle windows, retries or OCR
                overhead) using the measured {formatNumber(activeAgg.endToEndTps, 2)} tok/s end-to-end rate on the
                selected {activeRun.concurrency}-lane run.
              </p>

              <div className="field">
                <label htmlFor="rate-input">
                  GPU rental rate: <strong className="mono">${formatNumber(hourlyRate, 2)}/hr</strong> (observed GB10
                  baseline: $0.25/hr)
                </label>
                <input
                  id="rate-input"
                  type="range"
                  min={0.1}
                  max={2.5}
                  step={0.05}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(Number(e.target.value))}
                />
              </div>

              <div className="field">
                <label htmlFor="util-input">
                  Effective sustained utilization: <strong className="mono">{utilizationPct}%</strong>
                </label>
                <input
                  id="util-input"
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={utilizationPct}
                  onChange={(e) => setUtilizationPct(Number(e.target.value))}
                />
              </div>

              <div className="panel-elevated row-between">
                <div>
                  <div className="kpi-label">Implied decode cost per 1M output tokens</div>
                  <div className="kpi-value teal" style={{ marginTop: '0.2rem' }}>
                    {Number.isFinite(modeledCostPerM) ? `$${formatNumber(modeledCostPerM, 3)}` : '—'}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="kpi-label">Effective throughput</div>
                  <div className="mono" style={{ fontSize: '1.15rem', marginTop: '0.2rem' }}>
                    {formatNumber(effectiveTps, 1)} tok/s
                  </div>
                </div>
              </div>

              <div className="dim" style={{ fontSize: '0.8rem' }}>
                <strong>Scope disclaimer:</strong> Decode cost only. Model loading, idle billing, PDF extraction/OCR,
                retries, and human verification time are excluded. Neither run measures PDF extraction accuracy.
              </div>
            </section>
          </div>

          <section className="panel stack-md" aria-label="Per-lane decode distribution">
            <div className="row-between">
              <h2 style={{ fontSize: '1.1rem' }}>
                Per-lane decode throughput ({activeRun.lanes.length} lanes · {activeRun.hardware})
              </h2>
              <span className="mono dim">149–151 prompt tokens → 256 completion tokens / lane</span>
            </div>
            <div className="grid grid-4" style={{ gap: '0.55rem 0.9rem' }}>
              {activeRun.lanes.map((lane, idx) => (
                <div key={idx} className="stack-sm" style={{ gap: '0.22rem' }}>
                  <div className="row-between" style={{ fontSize: '0.76rem' }}>
                    <span className="mono dim">Lane {String(idx + 1).padStart(2, '0')}</span>
                    <span className="mono">
                      {formatNumber(lane.decode_tps, 1)} tok/s · {formatNumber(lane.ttft_s, 3)}s
                    </span>
                  </div>
                  <div className="bar-track" style={{ height: 7 }}>
                    <div
                      className="bar-fill"
                      style={{ width: `${(lane.decode_tps / activeAgg.maxDecodeTps) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-2">
            <section className="panel stack-sm">
              <h2 style={{ fontSize: '1.1rem' }}>Measurement caveats</h2>
              <ul className="muted" style={{ paddingLeft: '1.15rem', margin: 0, fontSize: '0.88rem' }}>
                {activeRun.caveats.map((c) => (
                  <li key={c} style={{ marginBottom: '0.4rem' }}>
                    {c}
                  </li>
                ))}
              </ul>
            </section>

            <section className="panel stack-sm">
              <div className="row-between">
                <h2 style={{ fontSize: '1.1rem' }}>Proposed 90-day evaluation study</h2>
                <span className="badge">Up to 500 GPU-hrs</span>
              </div>
              <p className="muted" style={{ fontSize: '0.84rem' }}>
                Research question: <em>Which configuration returns the most correct, page-supported bid facts per
                rental dollar at an acceptable latency for small contractors?</em> Independent study; no claim of
                provider endorsement.
              </p>
              <div className="table-wrap" tabIndex={0}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Window</th>
                      <th className="num">GPU-hr cap</th>
                      <th>Deliverable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STUDY_PHASES.map((p) => (
                      <tr key={p.window}>
                        <td className="mono">{p.window}</td>
                        <td className="num">{p.hours}</td>
                        <td>{p.deliverable}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
