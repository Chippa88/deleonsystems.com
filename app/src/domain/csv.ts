import type { Opportunity } from './opportunity';
import { EVENT_TYPE_LABELS, CLASSIFICATION_LABELS, VERIFICATION_LABELS, SECTOR_LABELS } from './opportunity';

/** RFC 4180 field escaping; also neutralizes spreadsheet formula injection. */
export function csvField(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvField).join(',')).join('\r\n') + '\r\n';
}

export const OPPORTUNITY_CSV_HEADER = [
  'id',
  'title',
  'organization',
  'organization_role',
  'counterparty',
  'city',
  'region',
  'industry',
  'sector',
  'naics',
  'event_type',
  'classification',
  'discovered_at',
  'deadline',
  'deadline_kind',
  'deadline_estimated',
  'estimated_value_usd',
  'value_basis',
  'summary',
  'source_name',
  'source_url',
  'verification_status',
  'last_verified_at',
  'is_demonstration',
];

export function opportunitiesToCsv(records: Opportunity[]): string {
  const rows: unknown[][] = [OPPORTUNITY_CSV_HEADER];
  for (const o of records) {
    rows.push([
      o.id,
      o.title,
      o.organization.name,
      o.organization.role,
      o.counterparty?.name ?? '',
      o.location.city ?? '',
      o.location.region,
      o.industry.label,
      SECTOR_LABELS[o.industry.sector],
      o.industry.naics ?? '',
      EVENT_TYPE_LABELS[o.eventType],
      CLASSIFICATION_LABELS[o.classification],
      o.discoveredAt,
      o.deadline.date ?? '',
      o.deadline.kind,
      o.deadline.isEstimated ? 'yes' : 'no',
      o.opportunity.estimatedValueUsd ?? '',
      o.opportunity.valueBasis ?? '',
      o.opportunity.summary,
      o.source.name,
      o.source.url,
      VERIFICATION_LABELS[o.verification.status],
      o.verification.lastVerifiedAt,
      o.isDemonstration ? 'yes' : 'no',
    ]);
  }
  return toCsv(rows);
}

/** Triggers a client-side download. No data leaves the browser. */
export function downloadText(filename: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
