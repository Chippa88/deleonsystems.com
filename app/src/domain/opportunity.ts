/**
 * Canonical commercial-opportunity schema (feed schema v1).
 *
 * This module is the single source of truth for the shape of every record that
 * reaches the UI. It is shared by:
 *   - the browser (runtime validation of fetched JSON feeds),
 *   - the ingestion scripts in /scripts/ingest (records are validated before write),
 *   - the feed validator (`npm run data:validate`) used in CI.
 *
 * See docs/DATA_INGESTION.md for the human-readable specification.
 */
import { z } from 'zod';

export const SCHEMA_VERSION = '1.0' as const;

export const EVENT_TYPES = [
  'contract_expiration',
  'bid_solicitation',
  'facility_expansion',
  'funding_opportunity',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  contract_expiration: 'Contract end',
  bid_solicitation: 'Bid notice',
  facility_expansion: 'Expansion',
  funding_opportunity: 'Funding',
};

/** Confirmed events are documented in the cited source. Inferred opportunities are analyst or model conclusions drawn from signals. */
export const CLASSIFICATIONS = ['confirmed_event', 'inferred_opportunity'] as const;
export type Classification = (typeof CLASSIFICATIONS)[number];
export const CLASSIFICATION_LABELS: Record<Classification, string> = {
  confirmed_event: 'Confirmed event',
  inferred_opportunity: 'Inferred opportunity',
};

export const VERIFICATION_STATUSES = [
  'verified',
  'unverified',
  'needs_review',
  'demonstration',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: 'Verified at source',
  unverified: 'Not yet verified',
  needs_review: 'Needs review',
  demonstration: 'Demonstration data',
};

export const DEADLINE_KINDS = [
  'contract_end',
  'response_due', 'bid_opening',
  'application_close',
  'estimated',
  'none',
] as const;
export type DeadlineKind = (typeof DEADLINE_KINDS)[number];
export const DEADLINE_LABELS: Record<DeadlineKind, string> = {
  contract_end: 'Current period ends',
  response_due: 'Responses due',
  bid_opening: 'Bid opening · 1:30 p.m. Central',
  application_close: 'Applications close',
  estimated: 'Estimated date',
  none: 'No published deadline',
};

export const LOCATION_PRECISIONS = ['point', 'city', 'region', 'national'] as const;

export const SECTORS = [
  'construction',
  'defense-aerospace',
  'energy-utilities',
  'healthcare',
  'it-telecom',
  'manufacturing',
  'logistics-transport',
  'professional-services',
  'facilities-services',
  'agriculture-food',
  'research-science',
  'education-workforce',
  'community-development',
  'other',
] as const;
export type Sector = (typeof SECTORS)[number];
export const SECTOR_LABELS: Record<Sector, string> = {
  construction: 'Construction & engineering',
  'defense-aerospace': 'Defense & aerospace',
  'energy-utilities': 'Energy & utilities',
  healthcare: 'Healthcare & life sciences',
  'it-telecom': 'IT & telecommunications',
  manufacturing: 'Manufacturing',
  'logistics-transport': 'Logistics & transportation',
  'professional-services': 'Professional services',
  'facilities-services': 'Facilities & support services',
  'agriculture-food': 'Agriculture & food',
  'research-science': 'Research & science',
  'education-workforce': 'Education & workforce',
  'community-development': 'Community & economic development',
  other: 'Other',
};

const isoDateTime = z.iso.datetime({ offset: true });
const isoDate = z.iso.date();
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_-]{2,159}$/;

export const OpportunitySchema = z
  .object({
    id: z.string().regex(idPattern, 'id must be URL-safe: letters, digits, "-" or "_" (3-160 chars)'),
    title: z.string().min(3).max(300),
    organization: z.object({
      name: z.string().min(1).max(200),
      role: z.enum(['buyer', 'incumbent', 'issuer', 'company', 'funder']),
      identifiers: z.record(z.string(), z.string()).optional(),
    }),
    counterparty: z
      .object({
        name: z.string().min(1).max(200),
        role: z.enum(['buyer', 'incumbent', 'issuer', 'company', 'funder']),
        identifiers: z.record(z.string(), z.string()).optional(),
      })
      .nullable()
      .optional(),
    location: z.object({
      city: z.string().max(120).nullable().optional(),
      /** Two-letter USPS state/territory code, or "US" for nationwide records. */
      region: z.string().regex(/^[A-Z]{2}$/),
      country: z.literal('US'),
      postalCode: z.string().max(10).nullable().optional(),
      coordinates: z
        .object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
        .nullable()
        .optional(),
      precision: z.enum(LOCATION_PRECISIONS),
    }),
    industry: z.object({
      label: z.string().min(1).max(200),
      sector: z.enum(SECTORS),
      naics: z.string().regex(/^\d{2,6}$/).nullable().optional(),
    }),
    eventType: z.enum(EVENT_TYPES),
    reviewBy: isoDate.optional(),
    amendment: z.object({previousDate: isoDate, invitation: z.url({protocol:/^https$/}), index: z.url({protocol:/^https$/})}).optional(),
    discoveredAt: isoDateTime,
    deadline: z.object({
      date: isoDate.nullable(),
      kind: z.enum(DEADLINE_KINDS),
      isEstimated: z.boolean(),
    }),
    opportunity: z.object({
      summary: z.string().min(10).max(1200),
      rationale: z.string().min(10).max(2000),
      estimatedValueUsd: z.number().nonnegative().nullable().optional(),
      valueBasis: z.enum(['obligated', 'ceiling', 'award_ceiling', 'program_total', 'reported', 'none']).optional(),
    }),
    classification: z.enum(CLASSIFICATIONS),
    source: z.object({
      name: z.string().min(1).max(200),
      publisher: z.string().min(1).max(200),
      url: z.url({ protocol: /^https$/ }),
      retrievedAt: isoDateTime,
      recordId: z.string().max(200).optional(),
    }),
    verification: z.object({
      status: z.enum(VERIFICATION_STATUSES),
      lastVerifiedAt: isoDateTime,
      method: z.string().min(3).max(400),
    }),
    isDemonstration: z.boolean(),
    tags: z.array(z.string().max(60)).max(20).default([]),
  })
  .superRefine((rec, ctx) => {
    if (rec.isDemonstration !== (rec.verification.status === 'demonstration')) {
      ctx.addIssue({
        code: 'custom',
        path: ['verification', 'status'],
        message: 'Demonstration records must use verification status "demonstration", and only they may use it.',
      });
    }
    if (rec.deadline.kind === 'none' && rec.deadline.date !== null) {
      ctx.addIssue({ code: 'custom', path: ['deadline', 'date'], message: 'deadline.kind "none" requires date null.' });
    }
    if (rec.deadline.kind !== 'none' && rec.deadline.date === null) {
      ctx.addIssue({ code: 'custom', path: ['deadline', 'date'], message: 'A deadline date is required unless kind is "none".' });
    }
    if (rec.deadline.kind === 'estimated' && !rec.deadline.isEstimated) {
      ctx.addIssue({ code: 'custom', path: ['deadline', 'isEstimated'], message: 'Estimated deadlines must set isEstimated true.' });
    }
    if (rec.location.precision === 'national' && rec.location.region !== 'US') {
      ctx.addIssue({ code: 'custom', path: ['location', 'region'], message: 'National records must use region "US".' });
    }
    if (rec.location.precision !== 'national' && rec.location.region === 'US') {
      ctx.addIssue({ code: 'custom', path: ['location', 'precision'], message: 'Region "US" requires precision "national".' });
    }
    if (rec.isDemonstration && !rec.source.url.startsWith('https://example.com/')) {
      ctx.addIssue({
        code: 'custom',
        path: ['source', 'url'],
        message: 'Demonstration records must point to the reserved https://example.com/ domain so they can never be mistaken for a real source.',
      });
    }
  });

export type Opportunity = z.infer<typeof OpportunitySchema>;

export const FeedSourceSchema = z.object({
  name: z.string().min(1),
  url: z.url(),
  retrievedAt: isoDateTime,
  notes: z.string().optional(),
});

export const FeedSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  feed: z.string().regex(/^[a-z0-9-]{3,64}$/),
  title: z.string().min(3),
  description: z.string().min(10),
  generatedAt: isoDateTime,
  generator: z.object({ name: z.string(), version: z.string() }),
  isDemonstration: z.boolean(),
  coverage: z.record(z.string(), z.unknown()).optional(),
  sources: z.array(FeedSourceSchema).min(1),
  /** Records are validated individually so one bad record cannot blank a feed. */
  records: z.array(z.unknown()),
});
export type FeedEnvelope = z.infer<typeof FeedSchema>;

export const ManifestSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  generatedAt: isoDateTime,
  feeds: z
    .array(
      z.object({
        feed: z.string(),
        title: z.string(),
        path: z.string().regex(/^feeds\/[a-z0-9-]+\.json$/),
        recordCount: z.number().int().nonnegative(),
        generatedAt: isoDateTime,
        isDemonstration: z.boolean(),
        eventTypes: z.array(z.enum(EVENT_TYPES)),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    )
    .min(1),
});
export type FeedManifest = z.infer<typeof ManifestSchema>;
export type FeedManifestEntry = FeedManifest['feeds'][number];

export interface RecordIssue {
  feed: string;
  index: number;
  id?: string;
  messages: string[];
}

/** Validates records one by one and returns the valid ones plus structured issues for the invalid ones. */
export function validateRecords(feed: string, records: unknown[]): { valid: Opportunity[]; issues: RecordIssue[] } {
  const valid: Opportunity[] = [];
  const issues: RecordIssue[] = [];
  const seen = new Set<string>();
  records.forEach((raw, index) => {
    const parsed = OpportunitySchema.safeParse(raw);
    if (!parsed.success) {
      const id = typeof raw === 'object' && raw && 'id' in raw ? String((raw as { id: unknown }).id) : undefined;
      issues.push({
        feed,
        index,
        id,
        messages: parsed.error.issues.map((i) => `${i.path.join('.') || '(record)'}: ${i.message}`),
      });
      return;
    }
    if (seen.has(parsed.data.id)) {
      issues.push({ feed, index, id: parsed.data.id, messages: ['Duplicate id within feed'] });
      return;
    }
    seen.add(parsed.data.id);
    valid.push(parsed.data);
  });
  return { valid, issues };
}
