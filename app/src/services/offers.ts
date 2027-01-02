export interface PaidOffer {
  id: 'missouri-bid-watch' | 'corridor-radar' | 'billround-recovery-review';
  name: string;
  priceLabel: string;
  priceUsd: number;
  billing: string;
  summary: string;
  paymentUrl: string;
  refundNote: string;
}

export const PAID_OFFERS: PaidOffer[] = [
  {
    id: 'missouri-bid-watch',
    name: 'Missouri Bid Watch',
    priceLabel: '$79',
    priceUsd: 79,
    billing: '2-week pilot, one-time',
    summary:
      'A 14-day Missouri Bid Watch pilot covering active public solicitations, deadline tracking and the first report cycle.',
    paymentUrl: 'https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04',
    refundNote:
      'Full refund before the first report, then prorated daily over the 14 days.',
  },
  {
    id: 'corridor-radar',
    name: 'Corridor Radar',
    priceLabel: '$149',
    priceUsd: 149,
    billing: 'one-time',
    summary: 'A one-time Corridor Radar review of the covered regional opportunity set.',
    paymentUrl: 'https://buy.stripe.com/3cI8wRdbv6ehgtWga3dfG06',
    refundNote: 'Questions about this purchase can be sent to the contact email on this site.',
  },
  {
    id: 'billround-recovery-review',
    name: 'BillRound Recovery Review',
    priceLabel: '$299',
    priceUsd: 299,
    billing: 'one-time',
    summary: 'A one-time BillRound Recovery Review of missed billing, quiet quotes and job-cost gaps.',
    paymentUrl: 'https://buy.stripe.com/cNi14pgnHdGJa5yf5ZdfG05',
    refundNote: 'Questions about this purchase can be sent to the contact email on this site.',
  },
];

export const BID_WATCH_OFFER = PAID_OFFERS[0]!;
