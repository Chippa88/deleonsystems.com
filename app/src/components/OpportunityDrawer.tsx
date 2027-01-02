import { useEffect, useRef, useState } from 'react';
import {
  DEADLINE_LABELS,
  SECTOR_LABELS,
  type Opportunity,
} from '../domain/opportunity';
import { formatLocation } from '../domain/geo';
import { formatDate, formatDateTime, formatUsd } from '../domain/format';
import { isStale } from '../domain/filters';
import { ClassificationBadge, DeadlineBadge, EventTypeBadge, VerificationBadge } from './Badges';

interface Props {
  opportunity: Opportunity | null;
  onClose: () => void;
  saved: boolean;
  onToggleSave: (id: string) => void;
}

export function OpportunityDrawer({ opportunity, onClose, saved, onToggleSave }: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [copied, setCopied] = useState<'link' | 'json' | null>(null);

  useEffect(() => {
    if (!opportunity) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [opportunity, onClose]);

  if (!opportunity) return null;

  const stale = !opportunity.isDemonstration && isStale(opportunity.verification.lastVerifiedAt, new Date());

  const copyText = async (kind: 'link' | 'json', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      /* ignore clipboard refusal */
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-opp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="row-between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem' }}>
          <span className="eyebrow">Record details</span>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-sm drawer-close"
            onClick={onClose}
            aria-label="Close opportunity details"
          >
            Close <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="drawer-header">
          <div className="stack-sm">
            <div className="opp-badges">
              <EventTypeBadge type={opportunity.eventType} />
              <ClassificationBadge value={opportunity.classification} />
              <VerificationBadge status={opportunity.verification.status} stale={stale} />
            </div>
            <h2 id="drawer-opp-title" style={{ fontSize: '1.25rem', lineHeight: 1.25 }}>
              {opportunity.title}
            </h2>
            <span className="mono dim" style={{ fontSize: '0.75rem' }}>
              ID: {opportunity.id}
            </span>
          </div>
        </div>

        {opportunity.isDemonstration && (
          <div className="notice notice-demo" style={{ marginBottom: 0 }}>
            <strong>Demonstration fixture</strong> — This record uses reserved <code>example.com</code> provenance and is
            not a live commercial event.
          </div>
        )}

        <div className="row-wrap">
          <button
            type="button"
            className={`btn btn-sm ${saved ? 'btn-primary' : ''}`}
            onClick={() => onToggleSave(opportunity.id)}
          >
            {saved ? '★ Saved in Watchlist' : '☆ Save to Watchlist'}
          </button>
          <a
            className="btn btn-sm"
            href={opportunity.source.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {opportunity.isDemonstration ? 'Demo Source URL (example.com) ↗' : 'Verify Original Source ↗'}
          </a>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => copyText('json', JSON.stringify(opportunity, null, 2))}
          >
            {copied === 'json' ? 'Copied JSON ✓' : 'Copy JSON'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => copyText('link', `${window.location.origin}/explorer?q=${encodeURIComponent(opportunity.id)}`)}
          >
            {copied === 'link' ? 'Copied link ✓' : 'Copy link'}
          </button>
        </div>

        <dl className="kv-grid">
          <div>
            <dt>Primary organization ({opportunity.organization.role})</dt>
            <dd>{opportunity.organization.name}</dd>
          </div>
          {opportunity.counterparty && (
            <div>
              <dt>Counterparty ({opportunity.counterparty.role})</dt>
              <dd>
                {opportunity.counterparty.name}
                {opportunity.counterparty.identifiers?.uei && (
                  <div className="mono dim" style={{ fontSize: '0.75rem' }}>
                    UEI: {opportunity.counterparty.identifiers.uei}
                  </div>
                )}
              </dd>
            </div>
          )}
          <div>
            <dt>Location</dt>
            <dd>
              {formatLocation(opportunity.location)}
              {opportunity.location.postalCode ? ` ${opportunity.location.postalCode}` : ''}
              <div className="mono dim" style={{ fontSize: '0.74rem' }}>
                Precision: {opportunity.location.precision}
              </div>
            </dd>
          </div>
          <div>
            <dt>Industry &amp; sector</dt>
            <dd>
              {opportunity.industry.label}
              <div className="mono dim" style={{ fontSize: '0.74rem' }}>
                {SECTOR_LABELS[opportunity.industry.sector]}
                {opportunity.industry.naics ? ` · NAICS ${opportunity.industry.naics}` : ''}
              </div>
            </dd>
          </div>
          <div>
            <dt>Relevant deadline</dt>
            <dd>
              <div className="row-wrap" style={{ gap: '0.4rem' }}>
                <span className="mono">{formatDate(opportunity.deadline.date)}</span>
                <DeadlineBadge date={opportunity.deadline.date} isEstimated={opportunity.deadline.isEstimated} />
              </div>
              <div className="dim" style={{ fontSize: '0.76rem' }}>
                {DEADLINE_LABELS[opportunity.deadline.kind]}
              </div>
            </dd>
          </div>
          <div>
            <dt>Reported / estimated value</dt>
            <dd className="mono">
              {formatUsd(opportunity.opportunity.estimatedValueUsd)}
              {opportunity.opportunity.valueBasis && opportunity.opportunity.valueBasis !== 'none' && (
                <div className="dim" style={{ fontSize: '0.74rem' }}>
                  Basis: {opportunity.opportunity.valueBasis.replace(/_/g, ' ')}
                </div>
              )}
            </dd>
          </div>
        </dl>

        <section className="stack-sm">
          <h3 style={{ fontSize: '0.95rem' }}>Commercial opportunity</h3>
          <p className="muted" style={{ fontSize: '0.92rem' }}>
            {opportunity.opportunity.summary}
          </p>
        </section>

        <section className="stack-sm">
          {opportunity.amendment && <div className="notice">
            <strong>Bid opening changed from {formatDate(opportunity.amendment.previousDate)} to {formatDate(opportunity.deadline.date)}</strong>
            <div className="row-wrap">
              <a href={opportunity.amendment.invitation} target="_blank" rel="noopener noreferrer">Original invitation</a>
              <a href={opportunity.source.url} target="_blank" rel="noopener noreferrer">Latest checked amendment</a>
              <a href={opportunity.amendment.index} target="_blank" rel="noopener noreferrer">Check state index</a>
            </div>
          </div>}
          <h3 style={{ fontSize: '0.95rem' }}>Analytical basis &amp; caveats</h3>
          <p className="muted" style={{ fontSize: '0.88rem' }}>
            {opportunity.opportunity.rationale}
          </p>
        </section>

        <section className="panel" style={{ padding: '1rem' }}>
          <h3 style={{ fontSize: '0.9rem', marginBottom: '0.65rem' }}>Data provenance &amp; verification audit</h3>
          <dl className="kv-grid" style={{ border: 0, padding: 0, background: 'transparent' }}>
            <div>
              <dt>Source</dt>
              <dd>{opportunity.source.name}</dd>
            </div>
            <div>
              <dt>Publisher</dt>
              <dd>{opportunity.source.publisher}</dd>
            </div>
            <div>
              <dt>Source record ID</dt>
              <dd className="mono">{opportunity.source.recordId ?? '—'}</dd>
            </div>
            <div>
              <dt>Discovery date</dt>
              <dd className="mono">{formatDateTime(opportunity.discoveredAt)}</dd>
            </div>
            <div>
              <dt>Last verified</dt>
              <dd className="mono">{formatDateTime(opportunity.verification.lastVerifiedAt)}</dd>
            </div>
            <div>
              <dt>Source retrieved</dt>
              <dd className="mono">{formatDateTime(opportunity.source.retrievedAt)}</dd>
            </div>
          </dl>
          <p className="dim" style={{ fontSize: '0.8rem', marginTop: '0.7rem' }}>
            Method: {opportunity.verification.method}
          </p>
        </section>

        {opportunity.tags.length > 0 && (
          <div className="row-wrap">
            {opportunity.tags.map((t) => (
              <span key={t} className="badge">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
