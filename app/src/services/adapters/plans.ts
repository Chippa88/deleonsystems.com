import type { PlanDefinition } from './types';

/**
 * Commercial pricing catalog. Prices are transparently defined as product
 * configuration; Stripe Price IDs are mapped server-side via lookup keys so no
 * secrets or hardcoded Stripe account IDs live in frontend code.
 */
export const COMMERCIAL_PLANS: PlanDefinition[] = [
  {
    id: 'explorer',
    name: 'Explorer',
    tagline: 'Public federal feeds, interactive map and GPU lab verification.',
    monthlyUsd: 0,
    annualMonthlyUsd: 0,
    stripePriceLookupMonthly: null,
    stripePriceLookupAnnual: null,
    seatsIncluded: '1 user (browser-local watchlists)',
    refreshCadence: 'Daily static feed snapshot',
    highlights: [
      'Full searchable explorer across verified federal feeds',
      'Interactive US geographic map and NAICS sector filters',
      'CSV export of filtered views (client-side, zero upload)',
      'Complete GPU Benchmark Laboratory and raw lane audit',
      'All public publications, field notes and reports',
    ],
  },
  {
    id: 'operator',
    name: 'Operator Pro',
    tagline: 'For regional contractors, suppliers and business development leads.',
    monthlyUsd: 79,
    annualMonthlyUsd: 65,
    stripePriceLookupMonthly: 'deleon_operator_monthly_v1',
    stripePriceLookupAnnual: 'deleon_operator_annual_v1',
    seatsIncluded: 'Up to 3 seats',
    refreshCadence: 'Daily scheduled refresh + email digests',
    recommended: true,
    highlights: [
      'Everything in Explorer, plus live SAM.gov Bid Watch feed access',
      'Daily or weekly email alerts for matching regions and NAICS codes',
      'Cloud-synced watchlists, notes and deadline reminders',
      'Amendment diff tracking on watched solicitations',
      'Priority coverage requests for regional state/county portals',
    ],
  },
  {
    id: 'team',
    name: 'Team Intelligence',
    tagline: 'Multi-state commercial intelligence with webhooks and API feeds.',
    monthlyUsd: 249,
    annualMonthlyUsd: 199,
    stripePriceLookupMonthly: 'deleon_team_monthly_v1',
    stripePriceLookupAnnual: 'deleon_team_annual_v1',
    seatsIncluded: 'Up to 10 seats',
    refreshCadence: '6-hour refresh + JSON webhook delivery',
    highlights: [
      'All 50-state federal renewal & funding coverage',
      'Structured JSON feed API access with signed webhook notifications',
      'Shared team watchlists with stage tags and owner assignment',
      'Custom municipal permit & zoning connector onboarding (up to 3 jurisdictions)',
      'Quarterly sector intelligence briefings and exportable data packs',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise & Custom Feeds',
    tagline: 'Dedicated connectors, SLA verification and private deployments.',
    monthlyUsd: null,
    annualMonthlyUsd: null,
    stripePriceLookupMonthly: null,
    stripePriceLookupAnnual: null,
    seatsIncluded: 'Unlimited seats / SSO',
    refreshCadence: 'Custom schedule & private feed bucket',
    highlights: [
      'Bespoke municipal, utility and state procurement ingestion pipelines',
      'Human-in-the-loop verification workflow with audit logs',
      'Private JSON / S3 / Snowflake feed delivery',
      'Custom GPU inference benchmark studies on customer document sets',
      'Direct engineering support from DeLeon Systems LLC',
    ],
  },
];

export function estimatePlanTotalUsd(plan: PlanDefinition, interval: 'monthly' | 'annual', seats: number): number | null {
  const unit = interval === 'annual' ? plan.annualMonthlyUsd : plan.monthlyUsd;
  if (unit === null) return null;
  const baseSeats = plan.id === 'operator' ? 3 : plan.id === 'team' ? 10 : 1;
  const extraSeats = Math.max(0, seats - baseSeats);
  const extraSeatRate = plan.id === 'operator' ? 20 : plan.id === 'team' ? 18 : 0;
  const monthly = unit + extraSeats * extraSeatRate;
  return interval === 'annual' ? monthly * 12 : monthly;
}
