import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { usePageMeta, usePublications } from '../hooks/useIntelligence';
import { formatDate, pluralize } from '../domain/format';
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../components/StatePanels';
import type { Publication } from '../services/feedService';

const KIND_LABELS: Record<Publication['kind'], string> = {
  research_study: 'Research & benchmarks',
  blog: 'Daily engineering blog',
  case_study: 'Case studies',
  field_note: 'Field notes',
};

export function PublicationsPage() {
  usePageMeta({
    title: 'Research & Technical Publications',
    description:
      'Searchable archive of DeLeon Systems engineering blog posts, operational case studies, field notes and GPU inference benchmark studies.',
    path: '/publications',
  });

  const pubs = usePublications();
  const [kind, setKind] = useState<'all' | Publication['kind']>('all');
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const items = pubs.data?.publications ?? [];
    const term = q.trim().toLowerCase();
    return items.filter((p) => {
      if (kind !== 'all' && p.kind !== kind) return false;
      if (term && !`${p.title} ${p.summary} ${p.category}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [pubs.data, kind, q]);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Writing, case studies &amp; research</span>
            <h1>Research &amp; Technical Publications</h1>
            <p className="page-lede">
              Complete index of DeLeon Systems technical writing, daily engineering logs, operational case studies,
              field notes and GPU inference benchmark research. Every original <code>/blog/</code>, <code>/work/</code>{' '}
              and <code>/notes/</code> URL is preserved verbatim.
            </p>
          </div>
          <div className="row-wrap">
            <Link to="/gpu-lab" className="btn btn-sm">
              GPU Benchmark Lab →
            </Link>
            <a href="/blog/" className="btn btn-sm btn-ghost">
              Classic Blog Index
            </a>
          </div>
        </div>
      </header>

      {pubs.isLoading ? (
        <LoadingPanel label="Loading publications index…" />
      ) : pubs.isError ? (
        <ErrorPanel error={pubs.error} onRetry={() => pubs.refetch()} />
      ) : (
        <div className="stack-lg">
          <div className="panel row-between" style={{ padding: '0.85rem 1rem' }}>
            <div className="chip-row" role="group" aria-label="Publication type filter">
              <button
                type="button"
                className="chip"
                aria-pressed={kind === 'all'}
                onClick={() => setKind('all')}
              >
                All ({pubs.data?.publications.length ?? 0})
              </button>
              {(Object.keys(KIND_LABELS) as Publication['kind'][]).map((k) => {
                const count = (pubs.data?.publications ?? []).filter((p) => p.kind === k).length;
                return (
                  <button
                    key={k}
                    type="button"
                    className="chip"
                    aria-pressed={kind === k}
                    onClick={() => setKind(k)}
                  >
                    {KIND_LABELS[k]} <span className="chip-count">{count}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="search"
              className="input"
              style={{ maxWidth: 280 }}
              placeholder="Search titles & topics…"
              aria-label="Search publications"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="dim mono" style={{ fontSize: '0.8rem' }}>
            Showing {pluralize(filtered.length, 'publication')}
          </div>

          {filtered.length === 0 ? (
            <EmptyPanel
              title="No matching publications"
              description="Clear your search query or select another publication type."
              actionLabel="Reset filters"
              onAction={() => {
                setKind('all');
                setQ('');
              }}
            />
          ) : (
            <div className="opp-list">
              {filtered.map((p) => (
                <article key={`${p.kind}-${p.slug}`} className="opp-card">
                  <div className="opp-top">
                    <div className="opp-badges">
                      <span className={`badge ${p.kind === 'research_study' ? 'badge-verified' : ''}`}>
                        {KIND_LABELS[p.kind]}
                      </span>
                      <span className="badge">{p.category}</span>
                    </div>
                    <div className="mono dim" style={{ fontSize: '0.76rem' }}>
                      {p.date ? formatDate(p.date) : 'Undated'} · {p.readMinutes} min read
                    </div>
                  </div>
                  <h2 className="opp-title" style={{ fontSize: '1.1rem' }}>
                    {p.external ? (
                      <a href={p.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
                        {p.title} ↗
                      </a>
                    ) : (
                      <a href={p.url} style={{ textDecoration: 'none' }}>
                        {p.title}
                      </a>
                    )}
                  </h2>
                  <p className="opp-summary" style={{ marginBottom: '0.6rem' }}>
                    {p.summary}
                  </p>
                  <div className="opp-footer">
                    <span className="mono">{p.url}</span>
                    {p.external ? (
                      <a className="btn btn-sm" href={p.url} target="_blank" rel="noopener noreferrer">
                        Open Study ↗
                      </a>
                    ) : (
                      <a className="btn btn-sm" href={p.url}>
                        Read Article →
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
