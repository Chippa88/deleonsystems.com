import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router';
import { AppErrorBoundary } from './components/StatePanels';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ExplorerPage } from './pages/ExplorerPage';
import { MapPage } from './pages/MapPage';
import { BidWatchPage, ContractRenewalsPage, ExpansionWatchPage, FundingPage } from './pages/TrackerPages';
import { GpuLabPage } from './pages/GpuLabPage';
import { ReportsPage } from './pages/ReportsPage';
import { PricingPage } from './pages/PricingPage';
import { BillingPage } from './pages/BillingPage';
import { FounderPage } from './pages/FounderPage';
import { PublicationsPage } from './pages/PublicationsPage';
import { NotFoundPage } from './pages/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="explorer" element={<ExplorerPage />} />
        <Route path="map" element={<MapPage />} />
        <Route path="contract-renewals" element={<ContractRenewalsPage />} />
        <Route path="funding" element={<FundingPage />} />
        <Route path="bid-watch" element={<BidWatchPage />} />
        <Route path="expansion-watch" element={<ExpansionWatchPage />} />
        <Route path="gpu-lab" element={<GpuLabPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/:slug" element={<ReportsPage />} />
        <Route path="pricing" element={<PricingPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="founder" element={<FounderPage />} />
        <Route path="publications" element={<PublicationsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
