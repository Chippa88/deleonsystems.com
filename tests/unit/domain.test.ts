import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OpportunitySchema, validateRecords, type Opportunity } from '../../app/src/domain/opportunity';
import {
  DEFAULT_FILTERS,
  applyFilters,
  daysUntil,
  filtersFromParams,
  filtersToParams,
  isStale,
  urgency,
} from '../../app/src/domain/filters';
import { csvField, opportunitiesToCsv } from '../../app/src/domain/csv';
import { BenchmarkDatasetSchema, aggregateRun, auditRun, costPerMillionTokens } from '../../app/src/domain/benchmark';
import {
  transformGrantsGov,
  transformSamOpportunity,
  transformUsaSpendingAward,
} from '../../scripts/ingest/transformers';

const NOW = new Date('2026-12-30T12:00:00Z');

function sampleOpp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'usaspending-TEST-001',
    title: 'Facility HVAC Operations and Maintenance',
    organization: { name: 'U.S. Air Force', role: 'buyer' },
    counterparty: { name: 'Acme Mechanical LLC', role: 'incumbent', identifiers: { uei: 'ABC123456789' } },
    location: { city: 'Tinker AFB', region: 'OK', country: 'US', postalCode: '73145', coordinates: null, precision: 'city' },
    industry: { label: 'Facilities Support Services', sector: 'facilities-services', naics: '561210' },
    eventType: 'contract_expiration',
    discoveredAt: '2026-12-28T10:00:00Z',
    deadline: { date: '2027-02-15', kind: 'contract_end', isEstimated: false },
    opportunity: {
      summary: 'Existing federal contract period of performance ends February 15, 2027.',
      rationale: 'Confirmed expiration date from USAspending.gov.',
      estimatedValueUsd: 4_500_000,
      valueBasis: 'obligated',
    },
    classification: 'confirmed_event',
    source: {
      name: 'USAspending.gov award record',
      publisher: 'U.S. Treasury',
      url: 'https://www.usaspending.gov/award/TEST-001',
      retrievedAt: '2026-12-30T10:00:00Z',
      recordId: 'FA8101-24-C-0001',
    },
    verification: {
      status: 'verified',
      lastVerifiedAt: '2026-12-30T10:00:00Z',
      method: 'USAspending API retrieval',
    },
    isDemonstration: false,
    tags: ['DEFINITIVE CONTRACT'],
    ...overrides,
  };
}

describe('OpportunitySchema data integrity invariants', () => {
  it('accepts a valid verified opportunity', () => {
    const res = OpportunitySchema.safeParse(sampleOpp());
    expect(res.success).toBe(true);
  });

  it('rejects demonstration records that do not use example.com URLs', () => {
    const bad = sampleOpp({
      isDemonstration: true,
      verification: { status: 'demonstration', lastVerifiedAt: '2026-12-30T10:00:00Z', method: 'Demo' },
      source: {
        name: 'Fake',
        publisher: 'Fake',
        url: 'https://www.usaspending.gov/award/fake',
        retrievedAt: '2026-12-30T10:00:00Z',
      },
    });
    const res = OpportunitySchema.safeParse(bad);
    expect(res.success).toBe(false);
  });

  it('rejects verified records mistakenly marked with demonstration status', () => {
    const bad = sampleOpp({
      isDemonstration: false,
      verification: { status: 'demonstration', lastVerifiedAt: '2026-12-30T10:00:00Z', method: 'Demo' },
    });
    expect(OpportunitySchema.safeParse(bad).success).toBe(false);
  });

  it('rejects duplicate IDs in validateRecords while keeping valid records', () => {
    const a = sampleOpp({ id: 'dup-id-1' });
    const b = sampleOpp({ id: 'dup-id-1' });
    const c = sampleOpp({ id: 'unique-id-2' });
    const { valid, issues } = validateRecords('test-feed', [a, b, c]);
    expect(valid).toHaveLength(2);
    expect(issues).toHaveLength(1);
    expect(issues[0]!.messages[0]).toMatch(/Duplicate id/);
  });
});

describe('Filtering, search, deadlines and URL serialization', () => {
  const verifiedOk = sampleOpp();
  const demoTx = sampleOpp({
    id: 'demo-exp-tx-1',
    title: 'Demonstration: Dallas Cold Storage',
    organization: { name: 'Demo Cold Co', role: 'company' },
    location: { city: 'Dallas', region: 'TX', country: 'US', postalCode: '75207', coordinates: null, precision: 'city' },
    industry: { label: 'Warehousing', sector: 'logistics-transport', naics: '493120' },
    eventType: 'facility_expansion',
    classification: 'inferred_opportunity',
    deadline: { date: '2027-01-08', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary: 'Demonstration warehouse expansion fixture.',
      rationale: 'Illustrative inferred expansion.',
      estimatedValueUsd: 12_000_000,
      valueBasis: 'reported',
    },
    source: {
      name: 'Demo',
      publisher: 'DeLeon Demo',
      url: 'https://example.com/demo/tx-1',
      retrievedAt: '2026-12-30T10:00:00Z',
    },
    verification: { status: 'demonstration', lastVerifiedAt: '2026-12-30T10:00:00Z', method: 'Fixture' },
    isDemonstration: true,
  });

  it('filters by demo mode, region, classification and search tokens', () => {
    expect(applyFilters([verifiedOk, demoTx], { ...DEFAULT_FILTERS, demo: 'exclude' }, NOW)).toHaveLength(1);
    expect(applyFilters([verifiedOk, demoTx], { ...DEFAULT_FILTERS, demo: 'only' }, NOW)).toHaveLength(1);
    expect(applyFilters([verifiedOk, demoTx], { ...DEFAULT_FILTERS, regions: ['OK'] }, NOW).map((r) => r.id)).toEqual([
      'usaspending-TEST-001',
    ]);
    expect(
      applyFilters([verifiedOk, demoTx], { ...DEFAULT_FILTERS, q: 'Tinker 561210' }, NOW).map((r) => r.id),
    ).toEqual(['usaspending-TEST-001']);
  });

  it('computes deadline days, urgency and stale threshold accurately', () => {
    expect(daysUntil('2027-01-05', NOW)).toBe(6);
    expect(urgency('2027-01-05', NOW)).toBe('urgent');
    expect(urgency('2027-02-15', NOW)).toBe('soon');
    expect(isStale('2026-12-01T00:00:00Z', NOW)).toBe(true);
    expect(isStale('2026-12-29T00:00:00Z', NOW)).toBe(false);
  });

  it('round-trips filters through URLSearchParams cleanly', () => {
    const f = {
      ...DEFAULT_FILTERS,
      q: 'hvac',
      regions: ['OK', 'AR'],
      sectors: ['construction' as const],
      withinDays: 90,
      demo: 'exclude' as const,
      sort: 'value' as const,
    };
    const params = filtersToParams(f);
    expect(filtersFromParams(params)).toEqual(f);
  });
});

describe('CSV export security', () => {
  it('neutralizes spreadsheet formula injection and quotes commas', () => {
    expect(csvField('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(csvField('+1234')).toBe("'+1234");
    expect(csvField('Tulsa, OK')).toBe('"Tulsa, OK"');
    const csv = opportunitiesToCsv([sampleOpp()]);
    expect(csv).toContain('usaspending-TEST-001');
    expect(csv).toContain('https://www.usaspending.gov/award/TEST-001');
  });
});

describe('GPU benchmark audit against real measured GB10 data', () => {
  it('passes every bench.py tolerance check on data/benchmarks/gpu-benchmarks.json', () => {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), 'data/benchmarks/gpu-benchmarks.json'), 'utf8'),
    );
    const dataset = BenchmarkDatasetSchema.parse(raw);
    expect(dataset.runs).toHaveLength(2);
    for (const run of dataset.runs) {
      const checks = auditRun(run);
      expect(checks.every((c) => c.pass)).toBe(true);
    }
    const run32 = dataset.runs.find((r) => r.concurrency === 32)!;
    const agg32 = aggregateRun(run32);
    expect(agg32.endToEndTps).toBeCloseTo(430.93, 1);
    expect(costPerMillionTokens(0.25, agg32.endToEndTps)).toBeCloseTo(0.161, 2);
  });
});

describe('Public API transformers', () => {
  it('transforms USAspending, Grants.gov and SAM.gov payloads into schema-valid records', () => {
    const retrievedAt = '2026-12-30T10:00:00Z';
    const u = transformUsaSpendingAward(
      {
        'Award ID': 'W912BV25C0009',
        'Recipient Name': 'OZARK CIVIL WORKS LLC',
        'Recipient UEI': 'ZZZ123456789',
        'End Date': '2027-06-30',
        'Award Amount': 2_500_000,
        'Awarding Agency': 'DEPARTMENT OF DEFENSE',
        'Awarding Sub Agency': 'DEPARTMENT OF THE ARMY',
        'Contract Award Type': 'DEFINITIVE CONTRACT',
        NAICS: { code: '237990', description: 'OTHER HEAVY AND CIVIL ENGINEERING CONSTRUCTION' },
        'Place of Performance State Code': 'OK',
        pop_city_name: 'TULSA',
        Description: 'LEVEE PUMP STATION REPAIR',
        generated_internal_id: 'CONT_AWD_W912BV25C0009_9700',
      },
      { retrievedAt, fallbackState: 'OK' },
    );
    expect(u).not.toBeNull();
    expect(OpportunitySchema.parse(u).industry.sector).toBe('construction');

    const g = transformGrantsGov(
      {
        id: '356893',
        number: 'PAR-25-144',
        title: 'Small Business Research Grant',
        agency: 'National Institutes of Health',
        closeDate: '06/15/2027',
        oppStatus: 'posted',
      },
      {
        synopsis: {
          awardCeiling: '500000',
          fundingActivityCategories: [{ id: 'HL', description: 'Health' }],
          applicantTypes: [{ id: '23', description: 'Small businesses' }],
        },
      },
      { retrievedAt },
    );
    expect(g).not.toBeNull();
    expect(OpportunitySchema.parse(g).deadline.date).toBe('2027-06-15');

    const s = transformSamOpportunity(
      {
        noticeId: 'abc12345',
        title: 'Generator Maintenance Services',
        solicitationNumber: 'SOL-27-01',
        fullParentPathName: 'DEPT OF VETERANS AFFAIRS.VHA',
        responseDeadLine: '2027-03-01T17:00:00-05:00',
        naicsCode: '561210',
        placeOfPerformance: { city: { name: 'Muskogee' }, state: { code: 'OK' }, zip: '74401' },
      },
      { retrievedAt },
    );
    expect(s).not.toBeNull();
    expect(OpportunitySchema.parse(s).eventType).toBe('bid_solicitation');
  });
});
