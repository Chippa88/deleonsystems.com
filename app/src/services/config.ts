/**
 * Public frontend runtime configuration.
 *
 * SECURITY RULE: Never place API secrets, Stripe secret keys, webhook signing
 * secrets, or SAM.gov API keys in Vite env variables (`VITE_*`). Every variable
 * read here is safe to embed in public static assets.
 */
export interface PlatformConfig {
  siteUrl: string;
  contactEmail: string;
  /** Optional future backend origin (e.g. https://api.deleonsystems.com). Empty in static GitHub Pages mode. */
  apiBaseUrl: string | null;
  /** Optional Stripe publishable key (pk_live_... or pk_test_...) — never sk_*. */
  stripePublishableKey: string | null;
  /** Static JSON data root. */
  dataBaseUrl: string;
  /** Whether a live backend service is connected. */
  mode: 'static' | 'connected';
}

function cleanUrl(v: string | undefined): string | null {
  const s = (v ?? '').trim().replace(/\/+$/, '');
  return s && /^https?:\/\//.test(s) ? s : null;
}

export function loadConfig(env: Record<string, string | undefined> = import.meta.env): PlatformConfig {
  const apiBaseUrl = cleanUrl(env.VITE_API_BASE_URL);
  const pk = (env.VITE_STRIPE_PUBLISHABLE_KEY ?? '').trim();
  const stripePublishableKey = pk.startsWith('pk_') ? pk : null;
  return {
    siteUrl: cleanUrl(env.VITE_SITE_URL) ?? 'https://deleonsystems.com',
    contactEmail: (env.VITE_CONTACT_EMAIL ?? 'chip.sineath92@gmail.com').trim(),
    apiBaseUrl,
    stripePublishableKey,
    dataBaseUrl: (env.VITE_DATA_BASE_URL ?? '/data').replace(/\/+$/, ''),
    mode: apiBaseUrl ? 'connected' : 'static',
  };
}

export const CONFIG = loadConfig();
