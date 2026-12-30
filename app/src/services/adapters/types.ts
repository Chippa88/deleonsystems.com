/**
 * Adapter contracts for external backend services.
 *
 * The static GitHub Pages deployment ships honest Static* implementations that
 * persist user state locally, generate structured onboarding/configuration
 * payloads, and never simulate charges or fabricate backend calls.
 *
 * When a backend API is deployed and VITE_API_BASE_URL is configured, the
 * Http* implementations in httpAdapters.ts implement these exact interfaces
 * with zero UI refactoring.
 */
import type { EventType, Sector } from '../../domain/opportunity';

export type PlanId = 'explorer' | 'operator' | 'team' | 'enterprise';
export type BillingInterval = 'monthly' | 'annual';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyUsd: number | null;
  annualMonthlyUsd: number | null;
  stripePriceLookupMonthly: string | null;
  stripePriceLookupAnnual: string | null;
  seatsIncluded: string;
  refreshCadence: string;
  highlights: string[];
  recommended?: boolean;
}

export interface CheckoutIntent {
  planId: PlanId;
  interval: BillingInterval;
  seats: number;
  organization: string;
  workEmail: string;
  regions: string[];
  notes?: string;
}

export interface CheckoutSessionResult {
  mode: 'stripe_redirect' | 'static_request';
  /** Present only when a connected Stripe backend returns a hosted Checkout URL. */
  redirectUrl?: string;
  /** Reference ID generated for tracking an inquiry or checkout request. */
  referenceId: string;
  summary: string;
  /** Pre-formatted mailto URL when running in static mode. */
  mailtoUrl?: string;
  /** Structured JSON payload matching the future POST /v1/billing/checkout-sessions body. */
  requestPayload: CheckoutIntent & { estimatedTotalUsd: number | null; createdAt: string };
}

export interface SubscriptionStatus {
  mode: 'static' | 'connected';
  activePlanId: PlanId;
  status: 'free_local' | 'active' | 'trialing' | 'past_due' | 'canceled';
  renewalDate: string | null;
  portalAvailable: boolean;
}

export interface BillingAdapter {
  readonly mode: 'static' | 'connected';
  getPlans(): PlanDefinition[];
  getSubscriptionStatus(): Promise<SubscriptionStatus>;
  createCheckoutSession(intent: CheckoutIntent): Promise<CheckoutSessionResult>;
  openCustomerPortal(): Promise<{ available: boolean; url?: string; message: string }>;
}

export interface UserSession {
  authenticated: boolean;
  mode: 'static' | 'connected';
  email: string | null;
  displayName: string;
  role: 'guest' | 'member' | 'admin';
  workspaceId: string;
}

export interface AuthAdapter {
  readonly mode: 'static' | 'connected';
  getSession(): Promise<UserSession>;
  requestSignInLink(email: string): Promise<{ accepted: boolean; mode: 'static' | 'connected'; message: string }>;
  signOut(): Promise<void>;
}

export interface AlertRule {
  id: string;
  name: string;
  email: string;
  cadence: 'daily' | 'weekly';
  eventTypes: EventType[];
  regions: string[];
  sectors: Sector[];
  query: string;
  createdAt: string;
  deliveryMode: 'local_only' | 'backend_active';
}

export interface AlertSubscriptionAdapter {
  readonly mode: 'static' | 'connected';
  listRules(): Promise<AlertRule[]>;
  saveRule(rule: Omit<AlertRule, 'id' | 'createdAt' | 'deliveryMode'>): Promise<AlertRule>;
  deleteRule(id: string): Promise<void>;
  listSavedOpportunityIds(): Promise<string[]>;
  toggleSavedOpportunity(id: string): Promise<string[]>;
}

export interface FeedRefreshStatus {
  mode: 'static_github_actions' | 'connected_scheduler';
  lastPublishedAt: string | null;
  scheduleDescription: string;
  canTriggerRemotely: boolean;
}

export interface DataRefreshAdapter {
  getRefreshStatus(lastManifestTime: string | null): Promise<FeedRefreshStatus>;
  requestRefresh(feed: string): Promise<{ accepted: boolean; message: string }>;
}

export interface ServiceRegistry {
  billing: BillingAdapter;
  auth: AuthAdapter;
  alerts: AlertSubscriptionAdapter;
  refresh: DataRefreshAdapter;
}
