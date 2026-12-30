import { Component, type ErrorInfo, type ReactNode } from 'react';

export function LoadingPanel({ label = 'Loading intelligence feeds…', rows = 4 }: { label?: string; rows?: number }) {
  return (
    <div className="panel stack-md" role="status" aria-live="polite" aria-label={label}>
      <div className="muted" style={{ fontSize: '0.88rem' }}>
        {label}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="stack-sm">
          <div className="skeleton" style={{ height: 14, width: `${45 + ((i * 17) % 35)}%` }} />
          <div className="skeleton" style={{ height: 11, width: '92%' }} />
          <div className="skeleton" style={{ height: 11, width: '74%' }} />
        </div>
      ))}
    </div>
  );
}

export function ErrorPanel({
  title = 'Unable to load data',
  error,
  onRetry,
}: {
  title?: string;
  error: unknown;
  onRetry?: () => void;
}) {
  const message = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  return (
    <div className="notice notice-danger" role="alert">
      <div className="stack-sm">
        <strong>{title}</strong>
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="panel stack-sm" style={{ padding: '2rem', textAlign: 'center', alignItems: 'center' }}>
      <h3>{title}</h3>
      <p className="muted" style={{ maxWidth: '52ch' }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: '0.5rem' }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function DemonstrationBanner({
  moduleName,
  connectorHint,
}: {
  moduleName: string;
  connectorHint: string;
}) {
  return (
    <div className="notice notice-demo" role="note" aria-label="Demonstration data disclosure">
      <div className="stack-sm" style={{ maxWidth: '82ch' }}>
        <strong>Demonstration dataset active for {moduleName}</strong>
        <span>
          Records marked <span className="badge badge-demo">Demonstration data</span> are synthetic schema fixtures using
          reserved <code>example.com</code> URLs. They represent zero real companies or active opportunities.{' '}
          {connectorHint}
        </span>
      </div>
    </div>
  );
}

interface BoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container" style={{ padding: '3rem 0' }}>
          <ErrorPanel
            title="An unexpected interface error occurred"
            error={this.state.error}
            onRetry={() => this.setState({ error: null })}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
