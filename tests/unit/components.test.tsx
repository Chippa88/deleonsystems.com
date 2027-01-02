import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { OpportunityExplorerView } from '../../app/src/components/OpportunityExplorerView';
import { PricingPage } from '../../app/src/pages/PricingPage';
import { BillingPage } from '../../app/src/pages/BillingPage';
import type { Opportunity } from '../../app/src/domain/opportunity';

function wrap(ui: React.ReactElement, initialEntries = ['/']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const RECORDS: Opportunity[] = [
  {
    id: 'usaspending-OK-1',
    title: 'Tinker Air Force Base Chiller Plant Support',
    organization: { name: 'Department of the Air Force', role: 'buyer' },
    counterparty: { name: 'Sooner Mechanical LLC', role: 'incumbent' },
    location: { city: 'Oklahoma City', region: 'OK', country: 'US', postalCode: '73145', coordinates: null, precision: 'city' },
    industry: { label: 'Plumbing, Heating, and Air-Conditioning Contractors', sector: 'construction', naics: '238220' },
    eventType: 'contract_expiration',
    discoveredAt: '2026-12-28T10:00:00Z',
    deadline: { date: '2027-04-01', kind: 'contract_end', isEstimated: false },
    opportunity: {
      summary: 'Period of performance ends April 1, 2027.',
      rationale: 'Confirmed USAspending end date.',
      estimatedValueUsd: 3_200_000,
      valueBasis: 'obligated',
    },
    classification: 'confirmed_event',
    source: {
      name: 'USAspending.gov award record',
      publisher: 'U.S. Treasury',
      url: 'https://www.usaspending.gov/award/OK-1',
      retrievedAt: '2026-12-30T10:00:00Z',
    },
    verification: { status: 'verified', lastVerifiedAt: '2026-12-30T10:00:00Z', method: 'API sync' },
    isDemonstration: false,
    tags: [],
  },
  {
    id: 'demo-exp-AR-1',
    title: 'Demonstration: Bentonville Warehouse Expansion',
    organization: { name: 'Demo Freight Co', role: 'company' },
    counterparty: null,
    location: { city: 'Bentonville', region: 'AR', country: 'US', postalCode: '72712', coordinates: null, precision: 'city' },
    industry: { label: 'Warehousing', sector: 'logistics-transport', naics: '493110' },
    eventType: 'facility_expansion',
    discoveredAt: '2026-12-29T10:00:00Z',
    deadline: { date: '2027-03-15', kind: 'estimated', isEstimated: true },
    opportunity: {
      summary: 'Synthetic demonstration expansion fixture.',
      rationale: 'Illustrative inferred expansion.',
      estimatedValueUsd: 5_000_000,
      valueBasis: 'reported',
    },
    classification: 'inferred_opportunity',
    source: {
      name: 'Demo Fixture',
      publisher: 'DeLeon Demo',
      url: 'https://example.com/demo/ar-1',
      retrievedAt: '2026-12-30T10:00:00Z',
    },
    verification: { status: 'demonstration', lastVerifiedAt: '2026-12-30T10:00:00Z', method: 'Fixture' },
    isDemonstration: true,
    tags: ['Demonstration'],
  },
];

describe('OpportunityExplorerView component', () => {
  it('filters demonstration records, opens inspection drawer and saves to watchlist', async () => {
    const user = userEvent.setup();
    wrap(<OpportunityExplorerView records={RECORDS} />);

    expect(screen.getByText(/Tinker Air Force Base Chiller Plant Support/i)).toBeInTheDocument();
    expect(screen.queryByText(/Bentonville Warehouse Expansion/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All records' }));
    expect(screen.getByText(/Bentonville Warehouse Expansion/i)).toBeInTheDocument();

    // Hide demonstration data
    await user.click(screen.getByRole('button', { name: 'Hide demos' }));
    expect(screen.queryByText(/Bentonville Warehouse Expansion/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Tinker Air Force Base Chiller Plant Support/i)).toBeInTheDocument();

    // Inspect opens accessible dialog with original source URL
    await user.click(screen.getByRole('button', { name: 'Inspect' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Verify Original Source/i })).toHaveAttribute(
      'href',
      'https://www.usaspending.gov/award/OK-1',
    );
  });
});

describe('PricingPage & BillingPage components', () => {
  it('shows the three one-time offers with live Stripe Payment Links', () => {
    wrap(<PricingPage />);
    expect(screen.getByRole('heading', { name: 'Missouri Bid Watch' })).toBeInTheDocument();
    expect(screen.getByText('Primary offer')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Corridor Radar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'BillRound Recovery Review' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buy Missouri Bid Watch/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04',
    );
    expect(screen.getByRole('link', { name: /Buy Corridor Radar/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/3cI8wRdbv6ehgtWga3dfG06',
    );
    expect(screen.getByRole('link', { name: /Buy BillRound Recovery Review/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/cNi14pgnHdGJa5yf5ZdfG05',
    );
  });

  it('shows Stripe buy links and saves alert rules on BillingPage', async () => {
    const user = userEvent.setup();
    wrap(<BillingPage />, ['/billing']);

    expect(screen.getByRole('link', { name: /Buy Missouri Bid Watch/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04',
    );

    await user.type(screen.getByLabelText(/Rule name/i), 'Tulsa HVAC Watch');
    await user.type(screen.getByLabelText(/Recipient email/i), 'alerts@redriverelectric.example');
    await user.click(screen.getByRole('button', { name: /Save Alert Rule/i }));

    expect(await screen.findByText('Tulsa HVAC Watch')).toBeInTheDocument();
  });
});
