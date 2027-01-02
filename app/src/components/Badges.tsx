import {
  CLASSIFICATION_LABELS,
  EVENT_TYPE_LABELS,
  VERIFICATION_LABELS,
  type Classification,
  type EventType,
  type VerificationStatus,
} from '../domain/opportunity';
import { daysUntil, urgency } from '../domain/filters';
import { relativeDays } from '../domain/format';

export function EventTypeBadge({ type }: { type: EventType }) {
  return <span className="badge">{EVENT_TYPE_LABELS[type]}</span>;
}

export function ClassificationBadge({ value }: { value: Classification }) {
  const cls = value === 'confirmed_event' ? 'badge badge-confirmed' : 'badge badge-inferred';
  return (
    <span className={cls} title={value === 'confirmed_event' ? 'Documented directly in the cited public source.' : 'Analytical inference drawn from indirect signals; verify before acting.'}>
      {CLASSIFICATION_LABELS[value]}
    </span>
  );
}

export function VerificationBadge({ status, stale }: { status: VerificationStatus; stale?: boolean }) {
  const cls =
    status === 'verified'
      ? stale
        ? 'badge badge-soon'
        : 'badge badge-verified'
      : status === 'demonstration'
        ? 'badge badge-demo'
        : 'badge badge-inferred';
  const text = status === 'verified' && stale ? 'Verified (stale)' : VERIFICATION_LABELS[status];
  return <span className={cls}>{text}</span>;
}

export function DeadlineBadge({ date, isEstimated, now = new Date() }: { date: string | null; isEstimated: boolean; now?: Date }) {
  const days = daysUntil(date, now);
  const level = urgency(date, now);
  const cls =
    level === 'urgent'
      ? 'badge badge-urgent'
      : level === 'soon'
        ? 'badge badge-soon'
        : level === 'past'
          ? 'badge badge-demo'
          : 'badge';
  return (
    <span className={cls}>
      {relativeDays(days)}
      {isEstimated ? ' (est.)' : ''}
    </span>
  );
}
