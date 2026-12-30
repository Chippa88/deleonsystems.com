import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  EVENT_TYPES,
  EVENT_TYPE_LABELS,
  SECTORS,
  SECTOR_LABELS,
  type EventType,
  type Sector,
} from '../domain/opportunity';
import { formatDate, formatUsd } from '../domain/format';
import { downloadText, opportunitiesToCsv } from '../domain/csv';
import { useAlertRules, useIntelligenceBundle, usePageMeta, useWatchlist } from '../hooks/useIntelligence';
import {
  COMMERCIAL_PLANS,
  estimatePlanTotalUsd,
  services,
  type BillingInterval,
  type CheckoutSessionResult,
  type PlanId,
} from '../services/adapters';
import { CONFIG } from '../services/config';

export function BillingPage() {
  usePageMeta({
    title: 'Workspace, Subscriptions & Payment Integration',
    description:
      'Configure commercial plans, inspect Stripe/Auth/Alert adapter readiness, manage saved watchlists and build custom alert digest rules.',
    path: '/billing',
  });

  const [params] = useSearchParams();
  const initialPlan = (['operator', 'team', 'enterprise', 'explorer'].includes(params.get('plan') ?? '')
    ? params.get('plan')
    : 'operator') as PlanId;
  const initialInterval = (params.get('interval') === 'monthly' ? 'monthly' : 'annual') as BillingInterval;

  // Plan checkout / request state
  const [planId, setPlanId] = useState<PlanId>(initialPlan);
  const [interval, setInterval] = useState<BillingInterval>(initialInterval);
  const [seats, setSeats] = useState(3);
  const [organization, setOrganization] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [regionsText, setRegionsText] = useState('OK, AR, KS, MO');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutSessionResult | null>(null);
  const [portalNotice, setPortalNotice] = useState<string | null>(null);

  // Auth adapter sign-in request state
  const [authEmail, setAuthEmail] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Alert rule form state
  const [ruleName, setRuleName] = useState('');
  const [ruleEmail, setRuleEmail] = useState('');
  const [ruleCadence, setRuleCadence] = useState<'daily' | 'weekly'>('weekly');
  const [ruleQuery, setRuleQuery] = useState('');
  const [ruleTypes, setRuleTypes] = useState<EventType[]>(['contract_expiration', 'bid_solicitation']);
  const [ruleSectors, setRuleSectors] = useState<Sector[]>([]);
  const [ruleRegions, setRuleRegions] = useState('OK, AR');

  const bundle = useIntelligenceBundle();
  const { savedIds, toggle } = useWatchlist();
  const { rules, save: saveRule, remove: deleteRule } = useAlertRules();

  const selectedPlan = COMMERCIAL_PLANS.find((p) => p.id === planId) ?? COMMERCIAL_PLANS[1]!;
  const estimatedTotal = estimatePlanTotalUsd(selectedPlan, interval, seats);

  const savedOpportunities = useMemo(() => {
    const idSet = new Set(savedIds);
    return (bundle.data?.opportunities ?? []).filter((o) => idSet.has(o.id));
  }, [bundle.data, savedIds]);

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (!workEmail.trim() || !workEmail.includes('@')) {
      setCheckoutError('Enter a valid work email address.');
      return;
    }
    setSubmitting(true);
    try {
      const regions = regionsText
        .split(/[,\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^[A-Z]{2}$/.test(s));
      const res = await services.billing.createCheckoutSession({
        planId,
        interval,
        seats,
        organization: organization.trim(),
        workEmail: workEmail.trim(),
        regions,
        notes: notes.trim() || undefined,
      });
      setCheckoutResult(res);
      if (res.mode === 'stripe_redirect' && res.redirectUrl) {
        window.location.assign(res.redirectUrl);
      }
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to prepare subscription request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePortal = async () => {
    const res = await services.billing.openCustomerPortal();
    if (res.available && res.url) window.location.assign(res.url);
    else setPortalNotice(res.message);
  };

  const handleAuthRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!authEmail.includes('@')) {
      setAuthNotice('Enter a valid email address.');
      return;
    }
    const res = await services.auth.requestSignInLink(authEmail.trim());
    setAuthNotice(res.message);
  };

  const handleRuleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleEmail.includes('@')) return;
    const regions = ruleRegions
      .split(/[,\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2}$/.test(s));
    await saveRule.mutateAsync({
      name: ruleName.trim(),
      email: ruleEmail.trim(),
      cadence: ruleCadence,
      eventTypes: ruleTypes,
      sectors: ruleSectors,
      regions,
      query: ruleQuery.trim(),
    });
    setRuleName('');
    setRuleQuery('');
  };

  const toggleType = (t: EventType) =>
    setRuleTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const toggleSector = (s: Sector) =>
    setRuleSectors((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Workspace, billing &amp; service adapters</span>
            <h1>Subscriptions, Alerts &amp; Payment Integration</h1>
            <p className="page-lede">
              Manage your saved watchlist, build structured email-digest alert rules and configure a commercial plan.
              All external payment, authentication and delivery integrations sit behind typed service adapters.
            </p>
          </div>
          <Link to="/pricing" className="btn btn-sm">
            Compare Plans →
          </Link>
        </div>
      </header>

      <div className="stack-lg">
        {/* Adapter Status Strip */}
        <section className="kpi-strip" aria-label="Backend adapter status">
          <div className="kpi-card">
            <span className="kpi-label">Billing / Stripe adapter</span>
            <span className="kpi-value" style={{ fontSize: '1.05rem', paddingTop: '0.2rem' }}>
              {services.billing.mode === 'connected' ? 'Connected (Stripe)' : 'Static Request Mode'}
            </span>
            <span className="kpi-sub">
              {services.billing.mode === 'connected'
                ? 'Hosted Stripe Checkout enabled'
                : 'No card data collected in static mode'}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Authentication adapter</span>
            <span className="kpi-value" style={{ fontSize: '1.05rem', paddingTop: '0.2rem' }}>
              {services.auth.mode === 'connected' ? 'Connected (Session)' : 'Local Browser Session'}
            </span>
            <span className="kpi-sub">Ready for OAuth / Magic-Link backend</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Email alert delivery</span>
            <span className="kpi-value" style={{ fontSize: '1.05rem', paddingTop: '0.2rem' }}>
              {services.alerts.mode === 'connected' ? 'Active Worker' : 'Local Rule Storage'}
            </span>
            <span className="kpi-sub">{rules.length} rule(s) configured locally</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Saved watchlist</span>
            <span className="kpi-value teal">{savedOpportunities.length}</span>
            <span className="kpi-sub">Stored in browser localStorage</span>
          </div>
        </section>

        {/* Subscription & Payment Integration Configurator */}
        <div className="grid grid-2">
          <section className="panel stack-md" aria-labelledby="checkout-heading">
            <div className="row-between">
              <h2 id="checkout-heading" style={{ fontSize: '1.2rem' }}>
                Commercial subscription &amp; checkout adapter
              </h2>
              <span className={`badge ${CONFIG.mode === 'connected' ? 'badge-verified' : 'badge-demo'}`}>
                {CONFIG.mode === 'connected' ? 'Live Stripe API' : 'Static mode · No charge'}
              </span>
            </div>

            {CONFIG.mode === 'static' && (
              <div className="notice notice-amber" style={{ marginBottom: 0 }}>
                <strong>Honest billing disclosure:</strong> Because this site is currently deployed statically without a
                connected Stripe server (<code>VITE_API_BASE_URL</code> unset), submitting this form will{' '}
                <strong>never</strong> charge a card or create a fake subscription. It generates a verified Stripe-ready
                request payload that you can send directly to DeLeon Systems or export as JSON.
              </div>
            )}

            <form onSubmit={handleCheckoutSubmit} className="stack-md">
              <div className="grid grid-2" style={{ gap: '0.75rem' }}>
                <div className="field">
                  <label htmlFor="plan-select">Plan tier</label>
                  <select
                    id="plan-select"
                    className="select"
                    value={planId}
                    onChange={(e) => setPlanId(e.target.value as PlanId)}
                  >
                    {COMMERCIAL_PLANS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="interval-select">Billing cadence</label>
                  <select
                    id="interval-select"
                    className="select"
                    value={interval}
                    onChange={(e) => setInterval(e.target.value as BillingInterval)}
                  >
                    <option value="annual">Annual (~18% savings)</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: '0.75rem' }}>
                <div className="field">
                  <label htmlFor="seats-input">Seats</label>
                  <input
                    id="seats-input"
                    type="number"
                    min={1}
                    max={250}
                    className="input"
                    value={seats}
                    onChange={(e) => setSeats(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="regions-input">Target states (2-letter codes)</label>
                  <input
                    id="regions-input"
                    type="text"
                    className="input"
                    value={regionsText}
                    onChange={(e) => setRegionsText(e.target.value)}
                    placeholder="OK, AR, KS, MO"
                  />
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: '0.75rem' }}>
                <div className="field">
                  <label htmlFor="org-input">Organization</label>
                  <input
                    id="org-input"
                    type="text"
                    className="input"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="Company or agency name"
                  />
                </div>
                <div className="field">
                  <label htmlFor="email-input">Work email *</label>
                  <input
                    id="email-input"
                    type="email"
                    required
                    className="input"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    placeholder="name@company.com"
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="notes-input">Coverage or connector notes (optional)</label>
                <textarea
                  id="notes-input"
                  rows={2}
                  className="textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Specific counties, NAICS codes or webhook requirements…"
                />
              </div>

              <div className="panel-elevated row-between">
                <div>
                  <div className="kpi-label">Estimated {interval === 'annual' ? 'annual' : 'monthly'} total</div>
                  <div className="kpi-value teal" style={{ fontSize: '1.35rem' }}>
                    {estimatedTotal === null ? 'Custom quote' : formatUsd(estimatedTotal)}
                  </div>
                </div>
                <div className="dim mono" style={{ fontSize: '0.74rem', textAlign: 'right' }}>
                  Lookup key:{' '}
                  {(interval === 'annual'
                    ? selectedPlan.stripePriceLookupAnnual
                    : selectedPlan.stripePriceLookupMonthly) ?? 'custom_invoice'}
                </div>
              </div>

              {checkoutError && (
                <div className="notice notice-danger" role="alert" style={{ marginBottom: 0 }}>
                  {checkoutError}
                </div>
              )}

              <div className="row-wrap">
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {CONFIG.mode === 'connected' ? 'Proceed to Stripe Checkout' : 'Generate Onboarding Request'}
                </button>
                <button type="button" className="btn" onClick={handlePortal}>
                  Customer Billing Portal
                </button>
              </div>
            </form>

            {portalNotice && (
              <div className="notice notice-demo" role="status" style={{ marginBottom: 0 }}>
                {portalNotice}
              </div>
            )}

            {checkoutResult && (
              <div className="panel-elevated stack-sm" role="status" aria-live="polite">
                <div className="row-between">
                  <strong>Request prepared · {checkoutResult.referenceId}</strong>
                  <span className="badge badge-verified">Ready</span>
                </div>
                <p className="muted" style={{ fontSize: '0.86rem' }}>
                  {checkoutResult.summary}
                </p>
                <div className="row-wrap">
                  {checkoutResult.mailtoUrl && (
                    <a className="btn btn-primary btn-sm" href={checkoutResult.mailtoUrl}>
                      Send via Email ↗
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      downloadText(
                        `${checkoutResult.referenceId}.json`,
                        `${JSON.stringify(checkoutResult.requestPayload, null, 2)}\n`,
                        'application/json',
                      )
                    }
                  >
                    Download Order JSON
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Email Alert Subscription Builder & Auth Adapter */}
          <div className="stack-lg">
            <section className="panel stack-md" aria-labelledby="alerts-heading">
              <div className="row-between">
                <h2 id="alerts-heading" style={{ fontSize: '1.15rem' }}>
                  Email digest &amp; alert rule builder
                </h2>
                <span className="badge badge-demo">
                  {services.alerts.mode === 'connected' ? 'Active delivery' : 'Saved locally'}
                </span>
              </div>
              <p className="muted" style={{ fontSize: '0.85rem' }}>
                Define recurring filters for new renewals, grants, bids or expansions. Rules persist in this browser
                today and map 1:1 to <code>POST /v1/alerts/rules</code> once the email worker is enabled.
              </p>

              <form onSubmit={handleRuleSubmit} className="stack-sm">
                <div className="grid grid-2" style={{ gap: '0.65rem' }}>
                  <div className="field">
                    <label htmlFor="rule-name">Rule name *</label>
                    <input
                      id="rule-name"
                      className="input"
                      required
                      value={ruleName}
                      onChange={(e) => setRuleName(e.target.value)}
                      placeholder="OK/AR HVAC & Facilities"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="rule-email">Recipient email *</label>
                    <input
                      id="rule-email"
                      type="email"
                      className="input"
                      required
                      value={ruleEmail}
                      onChange={(e) => setRuleEmail(e.target.value)}
                      placeholder="alerts@company.com"
                    />
                  </div>
                </div>

                <div className="grid grid-2" style={{ gap: '0.65rem' }}>
                  <div className="field">
                    <label htmlFor="rule-cadence">Cadence</label>
                    <select
                      id="rule-cadence"
                      className="select"
                      value={ruleCadence}
                      onChange={(e) => setRuleCadence(e.target.value as 'daily' | 'weekly')}
                    >
                      <option value="daily">Daily digest</option>
                      <option value="weekly">Weekly digest</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="rule-regions">States</label>
                    <input
                      id="rule-regions"
                      className="input"
                      value={ruleRegions}
                      onChange={(e) => setRuleRegions(e.target.value)}
                      placeholder="OK, AR, KS"
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="rule-query">Keyword / NAICS filter (optional)</label>
                  <input
                    id="rule-query"
                    className="input"
                    value={ruleQuery}
                    onChange={(e) => setRuleQuery(e.target.value)}
                    placeholder="e.g. 238220, HVAC, generator"
                  />
                </div>

                <div>
                  <div className="kpi-label" style={{ marginBottom: '0.4rem' }}>
                    Event types
                  </div>
                  <div className="chip-row">
                    {EVENT_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="chip"
                        aria-pressed={ruleTypes.includes(t)}
                        onClick={() => toggleType(t)}
                      >
                        {EVENT_TYPE_LABELS[t]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="kpi-label" style={{ marginBottom: '0.4rem' }}>
                    Sectors (leave empty for all)
                  </div>
                  <div className="chip-row">
                    {SECTORS.slice(0, 6).map((s) => (
                      <button
                        key={s}
                        type="button"
                        className="chip"
                        aria-pressed={ruleSectors.includes(s)}
                        onClick={() => toggleSector(s)}
                      >
                        {SECTOR_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Save Alert Rule
                  </button>
                  {rules.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() =>
                        downloadText('deleon-alert-rules.json', `${JSON.stringify(rules, null, 2)}\n`, 'application/json')
                      }
                    >
                      Export Rules JSON ({rules.length})
                    </button>
                  )}
                </div>
              </form>

              {rules.length > 0 && (
                <div className="stack-sm" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.85rem' }}>
                  <div className="kpi-label">Saved rules ({rules.length})</div>
                  {rules.map((r) => (
                    <div
                      key={r.id}
                      className="row-between"
                      style={{
                        padding: '0.6rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--navy-950)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div className="stack-sm" style={{ gap: '0.15rem' }}>
                        <strong style={{ fontSize: '0.88rem' }}>{r.name}</strong>
                        <span className="dim mono" style={{ fontSize: '0.75rem' }}>
                          {r.cadence} → {r.email} · {r.regions.join(', ') || 'All states'}
                          {r.query ? ` · "${r.query}"` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => deleteRule.mutate(r.id)}
                        aria-label={`Delete alert rule ${r.name}`}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="panel stack-sm" aria-labelledby="auth-heading">
              <h2 id="auth-heading" style={{ fontSize: '1.05rem' }}>
                Workspace sign-in adapter
              </h2>
              <p className="muted" style={{ fontSize: '0.84rem' }}>
                Passwordless magic-link authentication interface. Ready to bind to <code>POST /v1/auth/magic-link</code>.
              </p>
              <form onSubmit={handleAuthRequest} className="row-wrap">
                <label htmlFor="auth-email" className="sr-only">
                  Account email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  placeholder="you@organization.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
                <button type="submit" className="btn btn-sm">
                  Request Sign-In Link
                </button>
              </form>
              {authNotice && (
                <div className="notice notice-demo" role="status" style={{ marginBottom: 0 }}>
                  {authNotice}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Saved Watchlist */}
        <section className="panel stack-md" aria-labelledby="watchlist-heading">
          <div className="row-between">
            <div>
              <h2 id="watchlist-heading" style={{ fontSize: '1.15rem' }}>
                Saved Watchlist ({savedOpportunities.length})
              </h2>
              <p className="dim" style={{ fontSize: '0.82rem' }}>
                Star any record in the Explorer or Map to track deadlines here and export as CSV.
              </p>
            </div>
            {savedOpportunities.length > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => downloadText('deleon-watchlist.csv', opportunitiesToCsv(savedOpportunities))}
              >
                Export Watchlist CSV
              </button>
            )}
          </div>

          {savedOpportunities.length === 0 ? (
            <div className="muted" style={{ fontSize: '0.88rem' }}>
              No saved opportunities yet. Visit the <Link to="/explorer">Opportunity Explorer</Link> and click{' '}
              <strong>Save</strong> on any record.
            </div>
          ) : (
            <div className="table-wrap" tabIndex={0}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Opportunity</th>
                    <th>Organization</th>
                    <th>Deadline</th>
                    <th className="num">Value</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {savedOpportunities.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link to={`/explorer?q=${encodeURIComponent(o.id)}`}>{o.title}</Link>
                      </td>
                      <td>{o.organization.name}</td>
                      <td className="mono">{formatDate(o.deadline.date)}</td>
                      <td className="num">{formatUsd(o.opportunity.estimatedValueUsd, true)}</td>
                      <td>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => toggle(o.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
