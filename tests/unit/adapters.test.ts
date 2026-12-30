import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../app/src/services/config';
import { createServiceRegistry, estimatePlanTotalUsd, COMMERCIAL_PLANS } from '../../app/src/services/adapters';

describe('Platform configuration security', () => {
  it('defaults to static mode and rejects Stripe secret keys (sk_)', () => {
    const cfg = loadConfig({ VITE_STRIPE_PUBLISHABLE_KEY: 'sk_live_never_allow' });
    expect(cfg.mode).toBe('static');
    expect(cfg.stripePublishableKey).toBeNull();
  });

  it('switches to connected mode when VITE_API_BASE_URL is configured', () => {
    const cfg = loadConfig({
      VITE_API_BASE_URL: 'https://api.deleonsystems.com/',
      VITE_STRIPE_PUBLISHABLE_KEY: 'pk_test_12345',
    });
    expect(cfg.mode).toBe('connected');
    expect(cfg.apiBaseUrl).toBe('https://api.deleonsystems.com');
    expect(cfg.stripePublishableKey).toBe('pk_test_12345');
  });
});

describe('Static service adapters (no misleading charges or fake auth)', () => {
  const cfg = loadConfig({});
  const reg = createServiceRegistry(cfg);

  it('creates an honest static onboarding request with mailto and JSON payload', async () => {
    const res = await reg.billing.createCheckoutSession({
      planId: 'operator',
      interval: 'annual',
      seats: 5,
      organization: 'Midwest Mechanical Inc.',
      workEmail: 'ops@midwestmechanical.example',
      regions: ['OK', 'AR'],
    });
    expect(res.mode).toBe('static_request');
    expect(res.redirectUrl).toBeUndefined();
    expect(res.referenceId).toMatch(/^DLN-REQ-/);
    expect(res.mailtoUrl).toContain('mailto:');
    // Operator annual: $65/mo base (3 seats) + 2 extra seats * $20 = $105/mo * 12 = $1260
    expect(res.requestPayload.estimatedTotalUsd).toBe(1260);
  });

  it('reports Customer Portal unavailable in static mode', async () => {
    const portal = await reg.billing.openCustomerPortal();
    expect(portal.available).toBe(false);
    expect(portal.message).toMatch(/Stripe Customer Portal/);
  });

  it('persists watchlist and alert rules locally via StaticAlertAdapter', async () => {
    const afterAdd = await reg.alerts.toggleSavedOpportunity('opp-1');
    expect(afterAdd).toEqual(['opp-1']);
    const afterRemove = await reg.alerts.toggleSavedOpportunity('opp-1');
    expect(afterRemove).toEqual([]);

    const saved = await reg.alerts.saveRule({
      name: 'Oklahoma HVAC',
      email: 'ops@example.com',
      cadence: 'weekly',
      eventTypes: ['bid_solicitation'],
      regions: ['OK'],
      sectors: ['construction'],
      query: 'HVAC',
    });
    expect(saved.deliveryMode).toBe('local_only');
    expect(await reg.alerts.listRules()).toHaveLength(1);
    await reg.alerts.deleteRule(saved.id);
    expect(await reg.alerts.listRules()).toHaveLength(0);
  });

  it('does not pretend to send magic-link emails in static mode', async () => {
    const res = await reg.auth.requestSignInLink('user@example.com');
    expect(res.accepted).toBe(false);
    expect(res.mode).toBe('static');
  });

  it('returns null total for custom Enterprise plan', () => {
    const ent = COMMERCIAL_PLANS.find((p) => p.id === 'enterprise')!;
    expect(estimatePlanTotalUsd(ent, 'annual', 25)).toBeNull();
  });
});
