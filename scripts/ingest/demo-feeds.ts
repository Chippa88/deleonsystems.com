/**
 * Generates clearly labeled demonstration feeds for modules whose external
 * live feeds require paid/keyed or municipal integrations not yet connected:
 *   - expansion-watch-demo.json (Expansion Watch)
 *   - bid-watch-demo.json (Bid Watch fallback until SAM_API_KEY / municipal scrapers run)
 *
 * Every record strictly obeys the Data Integrity contract:
 *   - isDemonstration: true
 *   - verification.status: 'demonstration'
 *   - source.url on reserved https://example.com/ domain
 *   - Clear separation between confirmed_event and inferred_opportunity
 */
import { buildManifest, log, writeFeed } from './lib';
import type { Opportunity } from '../../app/src/domain/opportunity';

const GENERATED_AT = '2026-12-30T10:30:00Z';

const expansionDemoRecords: Opportunity[] = [
  {
    id: 'demo-exp-tulsa-cold-storage-01',
    title: 'Demonstration: Industrial cold-storage warehouse permit filing (145,000 sq ft)',
    organization: { name: 'Ozark Basin Cold Logistics (Demonstration Entity)', role: 'company' },
    counterparty: { name: 'City of Tulsa Development Services (Demo Filing)', role: 'issuer' },
    location: {
      city: 'Tulsa',
      region: 'OK',
      country: 'US',
      postalCode: '74116',
      coordinates: { lat: 36.185, lon: -95.882 },
      precision: 'city',
    },
    industry: { label: 'Refrigerated Warehousing and Storage', sector: 'logistics-transport', naics: '493120' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-27T14:15:00Z',
    deadline: { date: '2027-02-18', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative commercial building permit record modeling a 145,000 sq ft refrigerated warehouse addition near Tulsa Port of Catoosa corridor. Provided strictly to demonstrate Expansion Watch filtering, map plotting and verification badges.',
      rationale:
        'Demonstration example of a confirmed_event record structure: when live municipal permit feeds are connected, industrial building permits signal downstream demand for refrigeration mechanical contractors, backup power, racking, security and fleet maintenance.',
      estimatedValueUsd: 18500000,
      valueBasis: 'reported',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration Municipal Permit Schema Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/permits/tulsa-cold-storage-01',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-PERMIT-2026-4410',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating the confirmed_event municipal permit schema. Not a real project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Building permit', 'Cold chain', 'Industrial'],
  },
  {
    id: 'demo-exp-bentonville-fleet-02',
    title: 'Demonstration: Regional distribution maintenance bay expansion signal',
    organization: { name: 'Northwest Arkansas Freight Partners (Demonstration Entity)', role: 'company' },
    counterparty: null,
    location: {
      city: 'Bentonville',
      region: 'AR',
      country: 'US',
      postalCode: '72712',
      coordinates: { lat: 36.3729, lon: -94.2088 },
      precision: 'city',
    },
    industry: { label: 'General Freight Trucking, Long-Distance', sector: 'logistics-transport', naics: '484121' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-28T09:00:00Z',
    deadline: { date: '2027-03-31', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative inferred_opportunity record showing how multi-signal expansion inference (site rezoning + multi-role technician hiring) is visually distinguished from a confirmed public filing.',
      rationale:
        'Demonstration of an inferred_opportunity: combines non-binding planning agenda notes and hiring velocity rather than a signed permit. Users should treat inferred records as early-stage leads requiring independent verification.',
      estimatedValueUsd: 4200000,
      valueBasis: 'reported',
    },
    classification: 'inferred_opportunity',
    source: {
      name: 'Demonstration Planning & Hiring Signal Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/signals/bentonville-fleet-02',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-SIG-2026-109',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating the inferred_opportunity classification. Not a real company or project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Inferred lead', 'Fleet maintenance', 'Site expansion'],
  },
  {
    id: 'demo-exp-wichita-aerospace-03',
    title: 'Demonstration: Precision machining annex and cleanroom retrofit filing',
    organization: { name: 'Plains Aero Components (Demonstration Entity)', role: 'company' },
    counterparty: { name: 'Sedgwick County Metropolitan Area Planning (Demo)', role: 'issuer' },
    location: {
      city: 'Wichita',
      region: 'KS',
      country: 'US',
      postalCode: '67215',
      coordinates: { lat: 37.653, lon: -97.433 },
      precision: 'city',
    },
    industry: { label: 'Aircraft Engine and Engine Parts Manufacturing', sector: 'defense-aerospace', naics: '336412' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-26T16:40:00Z',
    deadline: { date: '2027-04-15', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative industrial zoning and utility-upgrade filing modeling a 42,000 sq ft CNC machining annex in Wichita. Demonstrates aerospace/manufacturing expansion workflows.',
      rationale:
        'Demonstration of a confirmed_event zoning/utility filing: facility retrofits of this class typically require industrial HVAC, compressed-air piping, 3-phase electrical upgrades and metrology calibration vendors.',
      estimatedValueUsd: 9600000,
      valueBasis: 'reported',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration County Planning Docket Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/planning/wichita-aerospace-03',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-PLAN-2026-882',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating confirmed planning-docket ingestion. Not a real project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Aerospace', 'Manufacturing', 'Industrial HVAC'],
  },
  {
    id: 'demo-exp-springfield-clinic-04',
    title: 'Demonstration: Outpatient surgical center site-plan review',
    organization: { name: 'Mid-Ozarks Health Partners (Demonstration Entity)', role: 'company' },
    counterparty: { name: 'Springfield Planning & Zoning Commission (Demo)', role: 'issuer' },
    location: {
      city: 'Springfield',
      region: 'MO',
      country: 'US',
      postalCode: '65804',
      coordinates: { lat: 37.176, lon: -93.268 },
      precision: 'city',
    },
    industry: { label: 'Freestanding Ambulatory Surgical and Emergency Centers', sector: 'healthcare', naics: '621493' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-29T11:20:00Z',
    deadline: { date: '2027-02-05', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative healthcare site-plan filing modeling a 28,000 sq ft outpatient clinic buildout. Provided to demonstrate healthcare sector filtering and regional map aggregation.',
      rationale:
        'Demonstration of an inferred_opportunity prior to final permit issuance: site-plan review indicates likely procurement of medical gas systems, structured cabling, backup generation and commercial janitorial services.',
      estimatedValueUsd: 11400000,
      valueBasis: 'reported',
    },
    classification: 'inferred_opportunity',
    source: {
      name: 'Demonstration Municipal Agenda Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/agendas/springfield-clinic-04',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-AGD-2026-304',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating inferred healthcare expansion tracking. Not a real project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Healthcare', 'Site plan', 'Inferred lead'],
  },
  {
    id: 'demo-exp-okc-substation-05',
    title: 'Demonstration: Industrial park electrical substation capacity upgrade notice',
    organization: { name: 'Central Plains Industrial Park Authority (Demonstration Entity)', role: 'issuer' },
    counterparty: null,
    location: {
      city: 'Oklahoma City',
      region: 'OK',
      country: 'US',
      postalCode: '73128',
      coordinates: { lat: 35.464, lon: -97.626 },
      precision: 'city',
    },
    industry: { label: 'Electric Power Transmission, Control, and Distribution', sector: 'energy-utilities', naics: '221121' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-24T13:00:00Z',
    deadline: { date: '2027-05-01', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative utility-interconnection filing modeling a 25 MW substation capacity upgrade serving an industrial park in western Oklahoma City.',
      rationale:
        'Demonstration of a confirmed_event infrastructure filing: power capacity expansions often precede multi-tenant industrial construction, civil excavation, switchgear installation and fiber trenching.',
      estimatedValueUsd: 14000000,
      valueBasis: 'reported',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration Utility Docket Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/utilities/okc-substation-05',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-UTIL-2026-77',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating confirmed utility-capacity filings. Not a real project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Utilities', 'Substation', 'Infrastructure'],
  },
  {
    id: 'demo-exp-dallas-datacenter-06',
    title: 'Demonstration: Regional edge compute colocation retrofit signal',
    organization: { name: 'Red River Edge Compute LLC (Demonstration Entity)', role: 'company' },
    counterparty: null,
    location: {
      city: 'Dallas',
      region: 'TX',
      country: 'US',
      postalCode: '75207',
      coordinates: { lat: 32.794, lon: -96.824 },
      precision: 'city',
    },
    industry: { label: 'Computing Infrastructure Providers and Data Processing', sector: 'it-telecom', naics: '518210' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-29T18:05:00Z',
    deadline: { date: '2027-03-10', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative colocation mechanical-permit and electrical-load signal modeling a 4 MW retrofit in Dallas Design District.',
      rationale:
        'Demonstration of an inferred_opportunity: pairs public commercial electrical load requests with cooling equipment lead indicators to illustrate Expansion Watch scoring.',
      estimatedValueUsd: 22000000,
      valueBasis: 'reported',
    },
    classification: 'inferred_opportunity',
    source: {
      name: 'Demonstration Colocation Signal Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/signals/dallas-datacenter-06',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-DC-2026-512',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating data-center expansion signals. Not a real project.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Data center', 'Electrical', 'Cooling'],
  },
];

const bidDemoRecords: Opportunity[] = [
  {
    id: 'demo-bid-ok-hvac-01',
    title: 'Demonstration RFP: Multi-building HVAC preventive maintenance & chiller retrofit',
    organization: { name: 'Northeast Oklahoma Regional Facilities District (Demonstration Issuer)', role: 'issuer' },
    counterparty: null,
    location: {
      city: 'Grove',
      region: 'OK',
      country: 'US',
      postalCode: '74344',
      coordinates: { lat: 36.593, lon: -94.769 },
      precision: 'city',
    },
    industry: { label: 'Plumbing, Heating, and Air-Conditioning Contractors', sector: 'construction', naics: '238220' },
    eventType: 'bid_solicitation',
    discoveredAt: '2026-12-28T08:30:00Z',
    deadline: { date: '2027-01-19', kind: 'response_due', isEstimated: false },
    opportunity: {
      summary:
        'Illustrative public solicitation modeling a 3-year commercial HVAC preventive maintenance and chiller control upgrade contract across four public facilities. Shown as a demonstration until SAM_API_KEY and municipal bid scrapers are enabled.',
      rationale:
        'Demonstration of a confirmed_event bid solicitation: illustrates response-deadline urgency badges, amendment tracking hooks and NAICS 238220 filtering.',
      estimatedValueUsd: 640000,
      valueBasis: 'ceiling',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration Municipal Procurement Portal Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/bids/ok-hvac-01',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-RFP-2027-014',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating Bid Watch solicitation schema. Connect SAM_API_KEY via GitHub Actions to ingest live federal solicitations.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'RFP', 'HVAC', 'Small business set-aside'],
  },
  {
    id: 'demo-bid-ar-water-02',
    title: 'Demonstration IFB: Municipal water treatment SCADA telemetry & PLC replacement',
    organization: { name: 'Ozark Water & Sewer Authority (Demonstration Issuer)', role: 'issuer' },
    counterparty: null,
    location: {
      city: 'Fayetteville',
      region: 'AR',
      country: 'US',
      postalCode: '72701',
      coordinates: { lat: 36.0626, lon: -94.1574 },
      precision: 'city',
    },
    industry: { label: 'Electrical Contractors and Other Wiring Installation Contractors', sector: 'energy-utilities', naics: '238210' },
    eventType: 'bid_solicitation',
    discoveredAt: '2026-12-27T15:00:00Z',
    deadline: { date: '2027-01-28', kind: 'response_due', isEstimated: false },
    opportunity: {
      summary:
        'Illustrative Invitation for Bids modeling SCADA RTU/PLC modernization across six booster pump stations, including cellular failover telemetry and commissioning.',
      rationale:
        'Demonstration of a confirmed_event municipal IFB with an upcoming mandatory pre-bid deadline; shows how Bid Watch surfaces electrical and industrial-controls tenders.',
      estimatedValueUsd: 1150000,
      valueBasis: 'ceiling',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration Utility Bid Board Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/bids/ar-water-02',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-IFB-2027-088',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating Bid Watch municipal IFB ingestion. Not a live bid.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'IFB', 'SCADA', 'Utilities'],
  },
  {
    id: 'demo-bid-ks-fleet-03',
    title: 'Demonstration RFQ: Standby diesel generator load-bank testing & service agreement',
    organization: { name: 'South Central Kansas County Facilities (Demonstration Issuer)', role: 'issuer' },
    counterparty: null,
    location: {
      city: 'Wichita',
      region: 'KS',
      country: 'US',
      postalCode: '67202',
      coordinates: { lat: 37.6872, lon: -97.3301 },
      precision: 'city',
    },
    industry: { label: 'Facilities Support Services', sector: 'facilities-services', naics: '561210' },
    eventType: 'bid_solicitation',
    discoveredAt: '2026-12-29T10:15:00Z',
    deadline: { date: '2027-02-12', kind: 'response_due', isEstimated: false },
    opportunity: {
      summary:
        'Illustrative RFQ modeling annual NFPA 110 load-bank testing, fuel polishing and emergency dispatch coverage for 18 county standby generators.',
      rationale:
        'Demonstration of recurring service-contract solicitation formatting and facilities-services sector tagging.',
      estimatedValueUsd: 285000,
      valueBasis: 'ceiling',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Demonstration County Procurement Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/bids/ks-fleet-03',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-RFQ-2027-041',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating RFQ schema. Not a live bid.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'RFQ', 'Generators', 'Facilities'],
  },
  {
    id: 'demo-bid-mo-cyber-04',
    title: 'Demonstration Pre-Solicitation: Regional transit farebox network security audit',
    organization: { name: 'Southwest Missouri Transit District (Demonstration Issuer)', role: 'issuer' },
    counterparty: null,
    location: {
      city: 'Joplin',
      region: 'MO',
      country: 'US',
      postalCode: '64801',
      coordinates: { lat: 37.0842, lon: -94.5133 },
      precision: 'city',
    },
    industry: { label: 'Computer Systems Design Services', sector: 'it-telecom', naics: '541512' },
    eventType: 'bid_solicitation',
    discoveredAt: '2026-12-29T14:45:00Z',
    deadline: { date: '2027-02-26', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary:
        'Illustrative sources-sought / pre-solicitation record modeling an anticipated RFP for municipal transit network segmentation and PCI audit services.',
      rationale:
        'Demonstration of an inferred_opportunity pre-solicitation: response date is estimated from board minutes pending formal RFP release.',
      estimatedValueUsd: 195000,
      valueBasis: 'reported',
    },
    classification: 'inferred_opportunity',
    source: {
      name: 'Demonstration Pre-Solicitation Fixture',
      publisher: 'DeLeon Systems Demonstration Dataset',
      url: 'https://example.com/demo/bids/mo-cyber-04',
      retrievedAt: GENERATED_AT,
      recordId: 'DEMO-PRESOL-2027-007',
    },
    verification: {
      status: 'demonstration',
      lastVerifiedAt: GENERATED_AT,
      method: 'Synthetic demonstration fixture illustrating inferred pre-solicitation notices. Not a live bid.',
    },
    isDemonstration: true,
    tags: ['Demonstration', 'Pre-solicitation', 'Cybersecurity', 'IT'],
  },
];

function main() {
  const f1 = writeFeed({
    feed: 'expansion-watch-demo',
    title: 'Expansion Watch (Demonstration dataset)',
    description:
      'Clearly labeled demonstration records illustrating facility expansion permits, zoning dockets and multi-signal expansion leads until municipal permit connectors are enabled.',
    generator: { name: 'scripts/ingest/demo-feeds.ts', version: '1.0.0' },
    isDemonstration: true,
    coverage: { note: 'Synthetic demonstration fixtures only. No real companies or active projects.' },
    sources: [
      {
        name: 'DeLeon Systems Demonstration Schema Fixtures',
        url: 'https://example.com/demo/expansion-watch',
        retrievedAt: GENERATED_AT,
        notes: 'Reserved example.com URLs confirm demonstration status.',
      },
    ],
    records: expansionDemoRecords,
    generatedAt: GENERATED_AT,
  });

  const f2 = writeFeed({
    feed: 'bid-watch-demo',
    title: 'Bid Watch (Demonstration dataset)',
    description:
      'Clearly labeled demonstration solicitation records illustrating Bid Watch workflows until SAM_API_KEY and municipal bid-board scrapers are configured.',
    generator: { name: 'scripts/ingest/demo-feeds.ts', version: '1.0.0' },
    isDemonstration: true,
    coverage: { note: 'Synthetic demonstration fixtures only. Connect SAM_API_KEY to add live SAM.gov solicitations.' },
    sources: [
      {
        name: 'DeLeon Systems Demonstration Solicitation Fixtures',
        url: 'https://example.com/demo/bid-watch',
        retrievedAt: GENERATED_AT,
        notes: 'Reserved example.com URLs confirm demonstration status.',
      },
    ],
    records: bidDemoRecords,
    generatedAt: GENERATED_AT,
  });

  buildManifest();
  log(`Wrote demonstration feeds: ${f1}, ${f2}`);
}

main();
