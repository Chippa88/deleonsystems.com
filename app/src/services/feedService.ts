import { z } from 'zod';
import {
  FeedSchema,
  ManifestSchema,
  validateRecords,
  type FeedEnvelope,
  type FeedManifest,
  type Opportunity,
  type RecordIssue,
} from '../domain/opportunity';
import { BenchmarkDatasetSchema, type BenchmarkDataset } from '../domain/benchmark';
import { CONFIG } from './config';

export interface LoadedFeed {
  envelope: Omit<FeedEnvelope, 'records'>;
  records: Opportunity[];
  issues: RecordIssue[];
}

export interface IntelligenceBundle {
  manifest: FeedManifest;
  feeds: LoadedFeed[];
  opportunities: Opportunity[];
  issues: RecordIssue[];
  failedFeeds: { feed: string; error: string }[];
}

const PublicationSchema = z.object({
  slug: z.string(),
  url: z.string(),
  kind: z.enum(['blog', 'case_study', 'field_note', 'research_study']),
  category: z.string(),
  title: z.string(),
  date: z.string().nullable(),
  summary: z.string(),
  readMinutes: z.number(),
  external: z.boolean().optional(),
});
export type Publication = z.infer<typeof PublicationSchema>;

const PublicationsIndexSchema = z.object({
  generatedAt: z.string(),
  counts: z.object({ blog: z.number(), work: z.number(), notes: z.number(), research: z.number() }),
  publications: z.array(PublicationSchema),
});
export type PublicationsIndex = z.infer<typeof PublicationsIndexSchema>;

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${url}`);
  return res.json();
}

/**
 * Loads the feed manifest and all listed JSON feeds in parallel.
 * Tolerates partial feed or single-record failures so one corrupted external
 * ingestion cannot blank the platform; every issue is surfaced transparently.
 */
export async function loadIntelligenceBundle(baseUrl = CONFIG.dataBaseUrl): Promise<IntelligenceBundle> {
  const manifestRaw = await fetchJson(`${baseUrl}/manifest.json`);
  const manifest = ManifestSchema.parse(manifestRaw);

  const settled = await Promise.allSettled(
    manifest.feeds.map(async (entry) => {
      const raw = await fetchJson(`${baseUrl}/${entry.path}`);
      const env = FeedSchema.parse(raw);
      const { valid, issues } = validateRecords(env.feed, env.records);
      const { records: _omit, ...meta } = env;
      return { envelope: meta, records: valid, issues } satisfies LoadedFeed;
    }),
  );

  const feeds: LoadedFeed[] = [];
  const failedFeeds: { feed: string; error: string }[] = [];
  const allIssues: RecordIssue[] = [];
  const byId = new Map<string, Opportunity>();

  settled.forEach((res, idx) => {
    const entry = manifest.feeds[idx]!;
    if (res.status === 'fulfilled') {
      feeds.push(res.value);
      allIssues.push(...res.value.issues);
      for (const o of res.value.records) {
        const recheck = o.reviewBy && Date.now() >= Date.parse(o.reviewBy + 'T00:00:00-06:00');
        if (!byId.has(o.id)) byId.set(o.id, recheck
          ? { ...o, verification: { ...o.verification, status: 'needs_review' } } : o);
      }
    } else {
      failedFeeds.push({ feed: entry.feed, error: res.reason instanceof Error ? res.reason.message : String(res.reason) });
    }
  });

  return {
    manifest,
    feeds,
    opportunities: [...byId.values()],
    issues: allIssues,
    failedFeeds,
  };
}

export async function loadBenchmarkDataset(baseUrl = CONFIG.dataBaseUrl): Promise<BenchmarkDataset> {
  const raw = await fetchJson(`${baseUrl}/benchmarks/gpu-benchmarks.json`);
  return BenchmarkDatasetSchema.parse(raw);
}

export async function loadPublicationsIndex(baseUrl = CONFIG.dataBaseUrl): Promise<PublicationsIndex> {
  const raw = await fetchJson(`${baseUrl}/content/publications.json`);
  return PublicationsIndexSchema.parse(raw);
}
