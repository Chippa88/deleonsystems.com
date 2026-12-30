import { useState } from 'react';
import { Link } from 'react-router';
import { usePageMeta } from '../hooks/useIntelligence';
import { COMMERCIAL_PLANS, type BillingInterval } from '../services/adapters';
import { CONFIG } from '../services/config';

const COMPARISON_ROWS: { feature: string; explorer: string; operator: string; team: string; enterprise: string }[] = [
  { feature: 'Verified federal renewals & funding explorer', explorer: 'Included', operator: 'Included', team: 'Included', enterprise: 'Included' },
  { feature: 'Interactive US opportunity map & CSV export', explorer: 'Included', operator: 'Included', team: 'Included', enterprise: 'Included' },
  { feature: 'GPU Benchmark Lab & lane audit', explorer: 'Included', operator: 'Included', team: 'Included', enterprise: 'Custom studies' },
  { feature: 'Watchlist persistence', explorer: 'Local browser', operator: 'Cloud synced', team: 'Shared team', enterprise: 'SSO + RBAC' },
  { feature: 'Email alert digests (daily / weekly)', explorer: 'Rule builder only', operator: 'Included', team: 'Included + Slack/Webhook', enterprise: 'Custom routing' },
  { feature: 'Live SAM.gov Bid Watch & amendment diffs', explorer: 'Demo preview', operator: 'Included', team: 'Included', enterprise: 'Included' },
  { feature: 'Structured JSON feed API & webhooks', explorer: 'Public feeds', operator: '—', team: 'Included', enterprise: 'Private bucket / SLA' },
  { feature: 'Custom municipal permit / zoning connectors', explorer: '—', operator: 'Request queue', team: 'Up to 3 jurisdictions', enterprise: 'Unlimited / bespoke' },
];

export function PricingPage() {
  usePageMeta({
    title: 'Pricing & Commercial Plans',
    description:
      'Transparent self-service and enterprise pricing for DeLeon Systems Commercial Intelligence. No fabricated discounts or hidden fees.',
    path: '/pricing',
  });

  const [interval, setInterval] = useState<BillingInterval>('annual');

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Commercial plans</span>
            <h1>Transparent pricing for teams that act on verified records</h1>
            <p className="page-lede">
              Start immediately with the free Explorer tier on verified public feeds, or configure a commercial plan
              for automated alerts, multi-state coverage and custom regional connectors.
            </p>
          </div>
          <div className="chip-row" role="group" aria-label="Billing interval">
            <button
              type="button"
              className="chip"
              aria-pressed={interval === 'monthly'}
              onClick={() => setInterval('monthly')}
            >
              Monthly billing
            </button>
            <button
              type="button"
              className="chip"
              aria-pressed={interval === 'annual'}
              onClick={() => setInterval('annual')}
            >
              Annual billing (save ~18%)
            </button>
          </div>
        </div>
      </header>

      {CONFIG.mode === 'static' && (
        <div className="notice notice-teal">
          <div>
            <strong>Billing integration notice:</strong> This deployment runs in static GitHub Pages mode. Selecting a
            paid plan opens our transparent <Link to="/billing">Subscription &amp; Payment Configuration interface</Link>{' '}
            where you can estimate seats, inspect the Stripe Checkout adapter payload and submit an onboarding request
            without entering payment card details.
          </div>
        </div>
      )}

      <div className="grid grid-4" style={{ alignItems: 'stretch' }}>
        {COMMERCIAL_PLANS.map((plan) => {
          const price = interval === 'annual' ? plan.annualMonthlyUsd : plan.monthlyUsd;
          return (
            <article
              key={plan.id}
              className={plan.recommended ? 'panel-elevated stack-md' : 'panel stack-md'}
              style={{
                borderColor: plan.recommended ? 'var(--teal-border)' : undefined,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div className="stack-sm">
                <div className="row-between">
                  <h2 style={{ fontSize: '1.15rem' }}>{plan.name}</h2>
                  {plan.recommended && <span className="badge badge-verified">Recommended</span>}
                </div>
                <p className="muted" style={{ fontSize: '0.84rem' }}>
                  {plan.tagline}
                </p>
              </div>

              <div>
                <div className="kpi-value">
                  {price === null ? 'Custom' : price === 0 ? '$0' : `$${price}`}
                  {price !== null && price > 0 && (
                    <span className="dim" style={{ fontSize: '0.82rem', fontWeight: 400 }}>
                      {' '}
                      / mo{interval === 'annual' ? ' (billed annually)' : ''}
                    </span>
                  )}
                </div>
                <div className="dim" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
                  {plan.seatsIncluded} · {plan.refreshCadence}
                </div>
              </div>

              <ul className="muted" style={{ paddingLeft: '1.1rem', margin: 0, fontSize: '0.84rem', flex: 1 }}>
                {plan.highlights.map((h) => (
                  <li key={h} style={{ marginBottom: '0.4rem' }}>
                    {h}
                  </li>
                ))}
              </ul>

              <Link
                to={plan.id === 'explorer' ? '/explorer' : `/billing?plan=${plan.id}&interval=${interval}`}
                className={`btn ${plan.recommended ? 'btn-primary' : ''}`}
                style={{ width: '100%' }}
              >
                {plan.id === 'explorer'
                  ? 'Launch Explorer Free'
                  : plan.id === 'enterprise'
                    ? 'Configure Enterprise Request'
                    : `Configure ${plan.name}`}
              </Link>
            </article>
          );
        })}
      </div>

      <section style={{ marginTop: '2.5rem' }} className="stack-md" aria-labelledby="compare-heading">
        <h2 id="compare-heading" style={{ fontSize: '1.3rem' }}>
          Plan capability matrix
        </h2>
        <div className="table-wrap" tabIndex={0}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>Explorer</th>
                <th>Operator Pro</th>
                <th>Team Intelligence</th>
                <th>Enterprise</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((r) => (
                <tr key={r.feature}>
                  <td>{r.feature}</td>
                  <td className="mono">{r.explorer}</td>
                  <td className="mono">{r.operator}</td>
                  <td className="mono">{r.team}</td>
                  <td className="mono">{r.enterprise}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
