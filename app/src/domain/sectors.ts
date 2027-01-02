import type { Sector } from './opportunity';

/**
 * Maps a NAICS code (2-6 digits) to the platform's sector taxonomy.
 * Deterministic and shared by ingestion scripts and tests.
 */
export function sectorFromNaics(naics: string | null | undefined): Sector {
  if (!naics || !/^\d{2,6}$/.test(naics)) return 'other';
  const two = naics.slice(0, 2);
  const three = naics.slice(0, 3);
  const four = naics.slice(0, 4);

  const defensePrefixes = ['3364', '9281', '336992', '332992', '332993', '332994'];
  if (defensePrefixes.some((p) => naics.startsWith(p))) return 'defense-aerospace';
  if (four === '5417') return 'research-science';
  if (four === '5415' || four === '5182' || two === '51') return 'it-telecom';
  if (four === '5616' || four === '5617' || four === '5612' || four === '5619' || four === '5629' || four === '5621' || four === '5622') return 'facilities-services';
  if (two === '23') return 'construction';
  if (two === '22' || two === '21') return 'energy-utilities';
  if (two === '62' || four === '3254' || four === '3391') return 'healthcare';
  if (two === '31' || two === '32' || two === '33') return 'manufacturing';
  if (two === '48' || two === '49' || two === '42') return 'logistics-transport';
  if (two === '11' || three === '311' || three === '312') return 'agriculture-food';
  if (two === '61') return 'education-workforce';
  if (two === '54' || two === '55' || two === '56' || two === '52' || two === '53') return 'professional-services';
  if (two === '92' || two === '81') return 'community-development';
  return 'other';
}

/**
 * Maps a Grants.gov funding category code to a sector.
 * Codes: https://www.grants.gov/ (search2 API "fundingCategories").
 */
export function sectorFromGrantCategory(code: string | null | undefined): Sector {
  switch (code) {
    case 'AG':
    case 'FN':
      return 'agriculture-food';
    case 'BC':
    case 'CD':
    case 'RD':
    case 'HO':
    case 'CP':
    case 'O':
      return 'community-development';
    case 'ED':
    case 'ELT':
      return 'education-workforce';
    case 'EN':
    case 'NR':
    case 'ENV':
      return 'energy-utilities';
    case 'HL':
      return 'healthcare';
    case 'ST':
    case 'RA':
      return 'research-science';
    case 'T':
      return 'logistics-transport';
    case 'IS':
      return 'it-telecom';
    case 'DPR':
    case 'LJL':
    case 'HU':
    case 'IIJ':
    case 'ISS':
    case 'ACA':
    case 'AR':
      return 'community-development';
    default:
      return 'other';
  }
}
