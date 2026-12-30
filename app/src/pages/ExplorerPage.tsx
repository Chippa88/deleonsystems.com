import { useIntelligenceBundle, usePageMeta } from '../hooks/useIntelligence';
import { OpportunityExplorerView } from '../components/OpportunityExplorerView';
import { ErrorPanel, LoadingPanel } from '../components/StatePanels';

export function ExplorerPage() {
  usePageMeta({
    title: 'Opportunity Intelligence Explorer',
    description:
      'Search, filter and export verified federal contract renewals, business funding opportunities, bid solicitations and expansion signals.',
    path: '/explorer',
  });

  const bundle = useIntelligenceBundle();

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">Unified intelligence index</span>
            <h1>Opportunity Intelligence Explorer</h1>
            <p className="page-lede">
              Filter across all ingested feeds by geography, NAICS industry sector, event type, verification status and
              deadline window. Filters synchronize with the URL for bookmarking and team sharing.
            </p>
          </div>
        </div>
      </header>

      {bundle.isLoading ? (
        <LoadingPanel label="Loading and validating opportunity feeds…" rows={5} />
      ) : bundle.isError ? (
        <ErrorPanel title="Failed to load opportunity feeds" error={bundle.error} onRetry={() => bundle.refetch()} />
      ) : (
        <OpportunityExplorerView records={bundle.data?.opportunities ?? []} exportPrefix="deleon-explorer" />
      )}
    </div>
  );
}
