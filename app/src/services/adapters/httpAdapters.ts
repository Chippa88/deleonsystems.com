import type {
  AlertRule,
  AlertSubscriptionAdapter,
  AuthAdapter,
  BillingAdapter,
  CheckoutIntent,
  CheckoutSessionResult,
  DataRefreshAdapter,
  FeedRefreshStatus,
  SubscriptionStatus,
  UserSession,
} from './types';
import { COMMERCIAL_PLANS, estimatePlanTotalUsd } from './plans';
import type { PlatformConfig } from '../config';

/**
 * HTTP backend adapters used automatically when VITE_API_BASE_URL is provided.
 * All privileged secrets (Stripe secret key, webhook secret, SMTP/Resend key,
 * SAM.gov key, session signing secret) stay strictly on the server behind this URL.
 */
async function apiJson<T>(baseUrl: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 240);
    throw new Error(`API ${res.status} on ${path}: ${detail || res.statusText}`);
  }
  return (await res.json()) as T;
}

export function createHttpBillingAdapter(config: PlatformConfig): BillingAdapter {
  const base = config.apiBaseUrl!;
  return {
    mode: 'connected',
    getPlans: () => COMMERCIAL_PLANS,
    getSubscriptionStatus: () => apiJson<SubscriptionStatus>(base, '/v1/billing/subscription'),
    async createCheckoutSession(intent: CheckoutIntent): Promise<CheckoutSessionResult> {
      const plan = COMMERCIAL_PLANS.find((p) => p.id === intent.planId) ?? COMMERCIAL_PLANS[0]!;
      const estimatedTotalUsd = estimatePlanTotalUsd(plan, intent.interval, intent.seats);
      const res = await apiJson<{ url: string; sessionId: string }>(base, '/v1/billing/checkout-sessions', {
        method: 'POST',
        body: JSON.stringify(intent),
      });
      return {
        mode: 'stripe_redirect',
        redirectUrl: res.url,
        referenceId: res.sessionId,
        summary: 'Redirecting to hosted Stripe Checkout.',
        requestPayload: { ...intent, estimatedTotalUsd, createdAt: new Date().toISOString() },
      };
    },
    async openCustomerPortal() {
      const res = await apiJson<{ url: string }>(base, '/v1/billing/portal-sessions', { method: 'POST' });
      return { available: true, url: res.url, message: 'Opening Stripe Customer Portal.' };
    },
  };
}

export function createHttpAuthAdapter(config: PlatformConfig): AuthAdapter {
  const base = config.apiBaseUrl!;
  return {
    mode: 'connected',
    getSession: () => apiJson<UserSession>(base, '/v1/auth/session'),
    async requestSignInLink(email: string) {
      const res = await apiJson<{ accepted: boolean; message: string }>(base, '/v1/auth/magic-link', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      return { ...res, mode: 'connected' };
    },
    async signOut() {
      await apiJson(base, '/v1/auth/sign-out', { method: 'POST' });
    },
  };
}

export function createHttpAlertAdapter(config: PlatformConfig): AlertSubscriptionAdapter {
  const base = config.apiBaseUrl!;
  return {
    mode: 'connected',
    listRules: () => apiJson<AlertRule[]>(base, '/v1/alerts/rules'),
    saveRule: (rule) =>
      apiJson<AlertRule>(base, '/v1/alerts/rules', { method: 'POST', body: JSON.stringify(rule) }),
    async deleteRule(id) {
      await apiJson(base, `/v1/alerts/rules/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    listSavedOpportunityIds: () => apiJson<string[]>(base, '/v1/watchlist'),
    toggleSavedOpportunity: (id) =>
      apiJson<string[]>(base, `/v1/watchlist/${encodeURIComponent(id)}`, { method: 'PUT' }),
  };
}

export function createHttpRefreshAdapter(config: PlatformConfig): DataRefreshAdapter {
  const base = config.apiBaseUrl!;
  return {
    getRefreshStatus: () => apiJson<FeedRefreshStatus>(base, '/v1/feeds/status'),
    requestRefresh: (feed) =>
      apiJson<{ accepted: boolean; message: string }>(base, `/v1/feeds/${encodeURIComponent(feed)}/refresh`, {
        method: 'POST',
      }),
  };
}
