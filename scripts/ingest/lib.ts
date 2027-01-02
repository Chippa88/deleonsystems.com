/**
 * Shared helpers for ingestion scripts. Runs in Node (tsx), never in the browser.
 * Credentials are read from environment variables only and are never written to feeds.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FeedSchema,
  ManifestSchema,
  SCHEMA_VERSION,
  validateRecords,
  type FeedManifest,
  type Opportunity,
} from '../../app/src/domain/opportunity';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const DATA_DIR = join(ROOT, 'data');
export const FEEDS_DIR = join(DATA_DIR, 'feeds');

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** JSON fetch with timeout and exponential backoff on network errors, 429 and 5xx. */
export async function fetchJson<T>(
  url: string,
  init: RequestInit = {},
  { retries = 4, timeoutMs = 45_000 }: { retries?: number; timeoutMs?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
        headers: { Accept: 'application/json', 'User-Agent': 'DeLeonSystems-Intelligence-Ingest/1.0', ...(init.headers ?? {}) },
      });
      if (res.status === 429 || res.status >= 500) throw new RetryableError(`HTTP ${res.status} from ${redact(url)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${redact(url)}: ${(await res.text()).slice(0, 300)}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      const retryable = err instanceof RetryableError || (err as Error).name === 'AbortError' || (err as Error).name === 'TypeError';
      if (!retryable || attempt === retries) break;
      await sleep(1000 * 2 ** attempt + Math.random() * 250);
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

class RetryableError extends Error {}

/** Removes api_key style query parameters from URLs before they reach logs. */
export function redact(url: string): string {
  return url.replace(/([?&](api_key|apikey|key|token)=)[^&]+/gi, '$1REDACTED');
}

export function safeId(prefix: string, raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '');
  return `${prefix}-${cleaned}`.slice(0, 160);
}

export function sentenceCase(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (!t) return t;
  if (t !== t.toUpperCase()) return t;
  const lower = t.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function titleCase(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim();
  if (t !== t.toUpperCase()) return t;
  const small = new Set(['and', 'or', 'of', 'the', 'for', 'in', 'on', 'at', 'to', 'a', 'an', 'by']);
  return t
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/\b(Llc|Inc|Lp|Llp|Usa|Us|Dba|Ii|Iii|Jv)\b/g, (m) => m.toUpperCase());
}

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|li|div)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > max * 0.6 ? lastSpace : cut.length)}…`;
}

export function isoDateUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

/** Loads the previous version of a feed so first-seen (discoveredAt) dates survive refreshes. */
export function previousDiscoveredAt(feed: string): Map<string, string> {
  const file = join(FEEDS_DIR, `${feed}.json`);
  const map = new Map<string, string>();
  if (!existsSync(file)) return map;
  try {
    const prev = JSON.parse(readFileSync(file, 'utf8')) as { records?: { id?: string; discoveredAt?: string }[] };
    for (const r of prev.records ?? []) if (r.id && r.discoveredAt) map.set(r.id, r.discoveredAt);
  } catch {
    /* corrupted previous feed: start fresh */
  }
  return map;
}

export interface FeedInput {
  feed: string;
  title: string;
  description: string;
  generator: { name: string; version: string };
  isDemonstration: boolean;
  coverage?: Record<string, unknown>;
  sources: { name: string; url: string; retrievedAt: string; notes?: string }[];
  records: Opportunity[];
  generatedAt?: string;
}

/**
 * Validates and writes a feed atomically-enough for CI use. Throws if any record
 * is invalid so a broken transformer can never publish malformed data.
 */
export function writeFeed(input: FeedInput): string {
  const { valid, issues } = validateRecords(input.feed, input.records);
  if (issues.length) {
    const preview = issues.slice(0, 5).map((i) => `  #${i.index} ${i.id ?? ''}: ${i.messages.join('; ')}`).join('\n');
    throw new Error(`Feed ${input.feed} has ${issues.length} invalid record(s):\n${preview}`);
  }
  if (input.isDemonstration && valid.some((r) => !r.isDemonstration)) {
    throw new Error(`Demonstration feed ${input.feed} contains non-demonstration records.`);
  }
  if (!input.isDemonstration && valid.some((r) => r.isDemonstration)) {
    throw new Error(`Verified feed ${input.feed} contains demonstration records.`);
  }
  const envelope = {
    schemaVersion: SCHEMA_VERSION,
    feed: input.feed,
    title: input.title,
    description: input.description,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    generator: input.generator,
    isDemonstration: input.isDemonstration,
    coverage: input.coverage,
    sources: input.sources,
    records: valid,
  };
  FeedSchema.parse(envelope);
  mkdirSync(FEEDS_DIR, { recursive: true });
  const file = join(FEEDS_DIR, `${input.feed}.json`);
  writeFileSync(file, `${JSON.stringify(envelope, null, 2)}\n`);
  return file;
}

export function sha256(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

/** Rebuilds data/manifest.json from the feeds directory. */
export function buildManifest(): FeedManifest {
  const files = readdirSync(FEEDS_DIR).filter((f) => f.endsWith('.json')).sort();
  const feeds = files.map((f) => {
    const raw = readFileSync(join(FEEDS_DIR, f), 'utf8');
    const env = FeedSchema.parse(JSON.parse(raw));
    const types = new Set<string>();
    for (const r of env.records as { eventType?: string }[]) if (r.eventType) types.add(r.eventType);
    return {
      feed: env.feed,
      title: env.title,
      path: `feeds/${f}`,
      recordCount: env.records.length,
      generatedAt: env.generatedAt,
      isDemonstration: env.isDemonstration,
      eventTypes: [...types].sort(),
      sha256: sha256(raw),
    };
  });
  const latest = feeds.map((f) => f.generatedAt).sort().at(-1) ?? new Date().toISOString();
  const manifest = ManifestSchema.parse({ schemaVersion: SCHEMA_VERSION, generatedAt: latest, feeds });
  writeFileSync(join(DATA_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

/** Runs async work with bounded concurrency. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

export function log(msg: string): void {
  process.stdout.write(`[ingest] ${msg}\n`);
}
