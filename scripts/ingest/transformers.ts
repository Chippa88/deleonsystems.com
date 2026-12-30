/**
 * Pure transformers from public API payloads to the canonical Opportunity schema.
 * Kept free of I/O so they can be unit tested against recorded fixtures.
 */
import type { Opportunity } from '../../app/src/domain/opportunity';
import { sectorFromGrantCategory, sectorFromNaics } from '../../app/src/domain/sectors';
import { safeId, sentenceCase, stripHtml, titleCase, truncate } from './lib';

// ---------------------------------------------------------------------------
// USAspending.gov — federal contract awards whose current period of performance
// ends soon (Government contract renewal tracker).
// ---------------------------------------------------------------------------

export interface UsaSpendingAward {
  'Award ID': string;
  'Recipient Name': string | null;
  'Recipient UEI'?: string | null;
  'Start Date'?: string | null;
  'End Date': string | null;
  'Award Amount': number | null;
  'Awarding Agency': string | null;
  'Awarding Sub Agency'?: string | null;
  'Contract Award Type'?: string | null;
  NAICS?: { code: string | null; description: string | null } | null;
  PSC?: { code: string | null; description: string | null } | null;
  'Place of Performance State Code'?: string | null;
  'Place of Performance Zip5'?: string | null;
  pop_city_name?: string | null;
  Description?: string | null;
  generated_internal_id: string;
  'Last Modified Date'?: string | null;
}

export const USASPENDING_FIELDS = [
  'Award ID',
  'Recipient Name',
  'Recipient UEI',
  'Start Date',
  'End Date',
  'Award Amount',
  'Awarding Agency',
  'Awarding Sub Agency',
  'Contract Award Type',
  'NAICS',
  'PSC',
  'Place of Performance State Code',
  'Place of Performance Zip5',
  'pop_city_name',
  'Description',
  'generated_internal_id',
  'Last Modified Date',
] as const;

export function transformUsaSpendingAward(
  a: UsaSpendingAward,
  ctx: { retrievedAt: string; discoveredAt?: string; fallbackState: string },
): Opportunity | null {
  if (!a.generated_internal_id || !a['End Date'] || !/^\d{4}-\d{2}-\d{2}$/.test(a['End Date'])) return null;
  const agency = a['Awarding Agency'] ? titleCase(a['Awarding Agency']) : 'Federal agency';
  const subAgency = a['Awarding Sub Agency'] ? titleCase(a['Awarding Sub Agency']) : null;
  const buyer = subAgency && subAgency !== agency ? subAgency : agency;
  const recipient = a['Recipient Name'] ? titleCase(a['Recipient Name']) : 'Undisclosed recipient';
  const desc = a.Description ? sentenceCase(a.Description) : '';
  const awardType = a['Contract Award Type'] ? a['Contract Award Type'].toLowerCase() : 'contract';
  const naics = a.NAICS?.code && /^\d{2,6}$/.test(a.NAICS.code) ? a.NAICS.code : null;
  const naicsLabel = a.NAICS?.description ? titleCase(a.NAICS.description) : a.PSC?.description ? titleCase(a.PSC.description) : 'Unclassified';
  const state = (a['Place of Performance State Code'] ?? ctx.fallbackState).toUpperCase();
  const amount = typeof a['Award Amount'] === 'number' && a['Award Amount'] >= 0 ? a['Award Amount'] : null;
  const end = a['End Date'];
  const title = desc ? truncate(desc, 140) : `Contract ${a['Award ID']}`;

  return {
    id: safeId('usaspending', a.generated_internal_id),
    title,
    organization: { name: buyer, role: 'buyer' },
    counterparty: {
      name: recipient,
      role: 'incumbent',
      ...(a['Recipient UEI'] ? { identifiers: { uei: a['Recipient UEI'] } } : {}),
    },
    location: {
      city: a.pop_city_name ? titleCase(a.pop_city_name) : null,
      region: state,
      country: 'US',
      postalCode: a['Place of Performance Zip5'] ?? null,
      coordinates: null,
      precision: a.pop_city_name ? 'city' : 'region',
    },
    industry: { label: naicsLabel, sector: sectorFromNaics(naics), naics },
    eventType: 'contract_expiration',
    discoveredAt: ctx.discoveredAt ?? ctx.retrievedAt,
    deadline: { date: end, kind: 'contract_end', isEstimated: false },
    opportunity: {
      summary: truncate(
        `${recipient} holds this ${awardType} (${a['Award ID']}) with ${buyer}${subAgency && subAgency !== agency ? `, ${agency}` : ''}. ` +
          `The current period of performance ends ${end}.${desc ? ` Scope: ${truncate(desc, 300)}` : ''}`,
        1200,
      ),
      rationale:
        'The end date and obligated amount are taken directly from the federal award record. Expiring work is often recompeted, ' +
        'extended or re-awarded, but a follow-on solicitation is not guaranteed. Options or extensions may change the end date; ' +
        'confirm current status on SAM.gov before pursuing.',
      estimatedValueUsd: amount,
      valueBasis: amount === null ? 'none' : 'obligated',
    },
    classification: 'confirmed_event',
    source: {
      name: 'USAspending.gov award record',
      publisher: 'U.S. Department of the Treasury, Bureau of the Fiscal Service',
      url: `https://www.usaspending.gov/award/${encodeURIComponent(a.generated_internal_id)}`,
      retrievedAt: ctx.retrievedAt,
      recordId: a['Award ID'],
    },
    verification: {
      status: 'verified',
      lastVerifiedAt: ctx.retrievedAt,
      method: `Retrieved from the USAspending.gov API (spending_by_award). End date and amount read from the award record${a['Last Modified Date'] ? `, last modified ${a['Last Modified Date']}` : ''}.`,
    },
    isDemonstration: false,
    tags: [a['Contract Award Type'], a.PSC?.code ? `PSC ${a.PSC.code}` : null, agency]
      .filter((t): t is string => Boolean(t))
      .map((t) => t.slice(0, 60)),
  };
}

// ---------------------------------------------------------------------------
// Grants.gov — posted federal funding opportunities open to for-profit and
// small-business applicants (Business funding discovery).
// ---------------------------------------------------------------------------

export interface GrantsGovHit {
  id: string;
  number: string;
  title: string;
  agencyCode?: string;
  agency?: string;
  openDate?: string;
  closeDate?: string;
  oppStatus?: string;
  docType?: string;
  cfdaList?: string[];
}

export interface GrantsGovDetail {
  synopsis?: {
    agencyName?: string;
    synopsisDesc?: string;
    awardCeiling?: string | number | null;
    awardFloor?: string | number | null;
    estimatedFunding?: string | number | null;
    fundingActivityCategories?: { id: string; description: string }[];
    fundingInstruments?: { id: string; description: string }[];
    applicantTypes?: { id: string; description: string }[];
    lastUpdatedDate?: string;
  };
}

/** Converts Grants.gov MM/DD/YYYY to YYYY-MM-DD. */
export function grantsDate(mdY: string | undefined | null): string | null {
  if (!mdY) return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(mdY.trim());
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
}

function money(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/[$,]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function transformGrantsGov(
  hit: GrantsGovHit,
  detail: GrantsGovDetail | null,
  ctx: { retrievedAt: string; discoveredAt?: string },
): Opportunity | null {
  if (!hit.id || !hit.title) return null;
  const close = grantsDate(hit.closeDate);
  const syn = detail?.synopsis;
  const categories = syn?.fundingActivityCategories ?? [];
  const primary = categories[0];
  const instruments = (syn?.fundingInstruments ?? []).map((i) => i.description).join(', ');
  const ceiling = money(syn?.awardCeiling);
  const total = money(syn?.estimatedFunding);
  const smallBiz = (syn?.applicantTypes ?? []).some((t) => t.id === '23');
  const agency = hit.agency ?? syn?.agencyName ?? 'Federal agency';
  const description = syn?.synopsisDesc ? truncate(stripHtml(syn.synopsisDesc), 700) : '';

  return {
    id: safeId('grantsgov', hit.id),
    title: truncate(hit.title.replace(/\s+/g, ' ').trim(), 280),
    organization: { name: agency, role: 'funder' },
    counterparty: null,
    location: { city: null, region: 'US', country: 'US', postalCode: null, coordinates: null, precision: 'national' },
    industry: {
      label: primary?.description ?? 'Federal assistance',
      sector: sectorFromGrantCategory(primary?.id),
      naics: null,
    },
    eventType: 'funding_opportunity',
    discoveredAt: ctx.discoveredAt ?? ctx.retrievedAt,
    deadline: close ? { date: close, kind: 'application_close', isEstimated: false } : { date: null, kind: 'none', isEstimated: false },
    opportunity: {
      summary: truncate(
        `${agency} opportunity ${hit.number}${instruments ? ` (${instruments.toLowerCase()})` : ''}. ` +
          `${smallBiz ? 'Small businesses are listed as eligible applicants. ' : 'For-profit organizations are listed as eligible applicants. '}` +
          (description || 'See the official listing for scope and requirements.'),
        1200,
      ),
      rationale:
        'Posted on Grants.gov with for-profit or small-business applicant eligibility. Eligibility, cost-share and registration ' +
        '(SAM.gov UEI) requirements vary; read the full notice before applying.',
      estimatedValueUsd: ceiling ?? total,
      valueBasis: ceiling ? 'award_ceiling' : total ? 'program_total' : 'none',
    },
    classification: 'confirmed_event',
    source: {
      name: 'Grants.gov opportunity listing',
      publisher: 'U.S. Department of Health and Human Services, Grants.gov',
      url: `https://www.grants.gov/search-results-detail/${encodeURIComponent(hit.id)}`,
      retrievedAt: ctx.retrievedAt,
      recordId: hit.number,
    },
    verification: {
      status: 'verified',
      lastVerifiedAt: ctx.retrievedAt,
      method: `Retrieved from the Grants.gov search2 and fetchOpportunity APIs; status "${hit.oppStatus ?? 'posted'}" at retrieval.`,
    },
    isDemonstration: false,
    tags: [hit.agencyCode, hit.docType, smallBiz ? 'Small business eligible' : 'For-profit eligible', ...categories.slice(1, 4).map((c) => c.description)]
      .filter((t): t is string => Boolean(t))
      .map((t) => t.slice(0, 60)),
  };
}

// ---------------------------------------------------------------------------
// SAM.gov Contract Opportunities (Bid Watch). Requires SAM_API_KEY. The shape
// follows the public Opportunities API v2 documentation.
// ---------------------------------------------------------------------------

export interface SamOpportunity {
  noticeId: string;
  title: string;
  solicitationNumber?: string | null;
  fullParentPathName?: string | null;
  postedDate?: string | null;
  type?: string | null;
  baseType?: string | null;
  typeOfSetAsideDescription?: string | null;
  responseDeadLine?: string | null;
  naicsCode?: string | null;
  classificationCode?: string | null;
  active?: string | null;
  placeOfPerformance?: { city?: { name?: string }; state?: { code?: string }; zip?: string } | null;
  uiLink?: string | null;
  description?: string | null;
}

export function transformSamOpportunity(o: SamOpportunity, ctx: { retrievedAt: string; discoveredAt?: string }): Opportunity | null {
  const state = o.placeOfPerformance?.state?.code?.toUpperCase();
  if (!o.noticeId || !o.title || !state || !/^[A-Z]{2}$/.test(state)) return null;
  const due = o.responseDeadLine ? o.responseDeadLine.slice(0, 10) : null;
  const buyer = o.fullParentPathName ? titleCase(o.fullParentPathName.split('.').slice(-1)[0]!.trim()) : 'Federal agency';
  const naics = o.naicsCode && /^\d{2,6}$/.test(o.naicsCode) ? o.naicsCode : null;
  return {
    id: safeId('samgov', o.noticeId),
    title: truncate(o.title, 280),
    organization: { name: buyer, role: 'issuer' },
    counterparty: null,
    location: {
      city: o.placeOfPerformance?.city?.name ?? null,
      region: state,
      country: 'US',
      postalCode: o.placeOfPerformance?.zip ?? null,
      coordinates: null,
      precision: o.placeOfPerformance?.city?.name ? 'city' : 'region',
    },
    industry: { label: naics ? `NAICS ${naics}` : 'Unclassified', sector: sectorFromNaics(naics), naics },
    eventType: 'bid_solicitation',
    discoveredAt: ctx.discoveredAt ?? ctx.retrievedAt,
    deadline: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? { date: due, kind: 'response_due', isEstimated: false } : { date: null, kind: 'none', isEstimated: false },
    opportunity: {
      summary: truncate(
        `${o.type ?? 'Notice'} ${o.solicitationNumber ? `${o.solicitationNumber} ` : ''}from ${buyer}.` +
          `${o.typeOfSetAsideDescription ? ` Set-aside: ${o.typeOfSetAsideDescription}.` : ''}`,
        1200,
      ),
      rationale: 'Active contract opportunity posted on SAM.gov. Review the full notice, attachments and amendments before responding.',
      estimatedValueUsd: null,
      valueBasis: 'none',
    },
    classification: 'confirmed_event',
    source: {
      name: 'SAM.gov contract opportunity',
      publisher: 'U.S. General Services Administration, SAM.gov',
      url: o.uiLink && o.uiLink.startsWith('https://') ? o.uiLink : `https://sam.gov/opp/${encodeURIComponent(o.noticeId)}/view`,
      retrievedAt: ctx.retrievedAt,
      recordId: o.solicitationNumber ?? o.noticeId,
    },
    verification: { status: 'verified', lastVerifiedAt: ctx.retrievedAt, method: 'Retrieved from the SAM.gov Opportunities API v2.' },
    isDemonstration: false,
    tags: [o.baseType, o.typeOfSetAsideDescription, o.classificationCode ? `PSC ${o.classificationCode}` : null]
      .filter((t): t is string => Boolean(t))
      .map((t) => t.slice(0, 60)),
  };
}
