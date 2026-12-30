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

const STORAGE_RULES_KEY = 'deleon.alerts.rules.v1';
const STORAGE_SAVED_KEY = 'deleon.watchlist.ids.v1';
const STORAGE_PLAN_KEY = 'deleon.static.planIntent.v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota or private-mode errors */
  }
}

function refId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `${prefix}-${stamp}-${rand}`;
}

export function createStaticBillingAdapter(config: PlatformConfig): BillingAdapter {
  return {
    mode: 'static',
    getPlans: () => COMMERCIAL_PLANS,
    async getSubscriptionStatus(): Promise<SubscriptionStatus> {
      return {
        mode: 'static',
        activePlanId: 'explorer',
        status: 'free_local',
        renewalDate: null,
        portalAvailable: false,
      };
    },
    async createCheckoutSession(intent: CheckoutIntent): Promise<CheckoutSessionResult> {
      const plan = COMMERCIAL_PLANS.find((p) => p.id === intent.planId) ?? COMMERCIAL_PLANS[0]!;
      const estimatedTotalUsd = estimatePlanTotalUsd(plan, intent.interval, intent.seats);
      const referenceId = refId('DLN-REQ');
      const createdAt = new Date().toISOString();
      const requestPayload = { ...intent, estimatedTotalUsd, createdAt };
      writeJson(STORAGE_PLAN_KEY, { referenceId, ...requestPayload });

      const subject = `DeLeon Systems ${plan.name} access request (${referenceId})`;
      const bodyLines = [
        `Reference: ${referenceId}`,
        `Plan: ${plan.name} (${intent.interval})`,
        `Seats: ${intent.seats}`,
        `Estimated total: ${estimatedTotalUsd === null ? 'Custom quote' : `$${estimatedTotalUsd.toLocaleString()}`}`,
        `Organization: ${intent.organization || '(not provided)'}`,
        `Work email: ${intent.workEmail}`,
        `Target regions: ${intent.regions.length ? intent.regions.join(', ') : 'All covered states'}`,
        intent.notes ? `Notes: ${intent.notes}` : '',
        '',
        'Submitted from DeLeon Systems static checkout interface (Stripe backend not yet connected).',
      ].filter(Boolean);

      const mailtoUrl = `mailto:${encodeURIComponent(config.contactEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

      return {
        mode: 'static_request',
        referenceId,
        mailtoUrl,
        summary:
          `Static deployment mode: no card was collected and no payment was charged. ` +
          `Your ${plan.name} configuration (${referenceId}) is ready to send via email or export as JSON for Stripe Checkout onboarding once the billing service is connected.`,
        requestPayload,
      };
    },
    async openCustomerPortal() {
      return {
        available: false,
        message:
          'Stripe Customer Portal requires a connected billing backend (POST /v1/billing/portal-sessions). No live subscription is attached to this static browser session.',
      };
    },
  };
}

export function createStaticAuthAdapter(): AuthAdapter {
  return {
    mode: 'static',
    async getSession(): Promise<UserSession> {
      return {
        authenticated: false,
        mode: 'static',
        email: null,
        displayName: 'Local Explorer Session',
        role: 'guest',
        workspaceId: 'local-browser',
      };
    },
    async requestSignInLink(email: string) {
      return {
        accepted: false,
        mode: 'static',
        message:
          `Authentication backend is not connected in static GitHub Pages mode, so no sign-in email was sent to ${email}. ` +
          'Watchlists and alert rules can still be saved locally in this browser and exported as JSON.',
      };
    },
    async signOut() {
      /* no remote session in static mode */
    },
  };
}

export function createStaticAlertAdapter(): AlertSubscriptionAdapter {
  return {
    mode: 'static',
    async listRules(): Promise<AlertRule[]> {
      return readJson<AlertRule[]>(STORAGE_RULES_KEY, []);
    },
    async saveRule(rule) {
      const next: AlertRule = {
        ...rule,
        id: refId('ALRT'),
        createdAt: new Date().toISOString(),
        deliveryMode: 'local_only',
      };
      const all = readJson<AlertRule[]>(STORAGE_RULES_KEY, []);
      all.unshift(next);
      writeJson(STORAGE_RULES_KEY, all);
      return next;
    },
    async deleteRule(id) {
      const all = readJson<AlertRule[]>(STORAGE_RULES_KEY, []).filter((r) => r.id !== id);
      writeJson(STORAGE_RULES_KEY, all);
    },
    async listSavedOpportunityIds() {
      return readJson<string[]>(STORAGE_SAVED_KEY, []);
    },
    async toggleSavedOpportunity(id) {
      const set = new Set(readJson<string[]>(STORAGE_SAVED_KEY, []));
      if (set.has(id)) set.delete(id);
      else set.add(id);
      const list = [...set];
      writeJson(STORAGE_SAVED_KEY, list);
      return list;
    },
  };
}

export function createStaticRefreshAdapter(): DataRefreshAdapter {
  return {
    async getRefreshStatus(lastManifestTime: string | null): Promise<FeedRefreshStatus> {
      return {
        mode: 'static_github_actions',
        lastPublishedAt: lastManifestTime,
        scheduleDescription:
          'Feeds are refreshed out-of-band by scheduled ingestion jobs (GitHub Actions / external automation) and published as validated static JSON.',
        canTriggerRemotely: false,
      };
    },
    async requestRefresh(feed: string) {
      return {
        accepted: false,
        message: `Direct browser refresh is disabled in static mode. Run "npm run ingest:all" locally or trigger the refresh workflow in GitHub Actions to update "${feed}".`,
      };
    },
  };
}
