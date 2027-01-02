import { Link } from 'react-router';
import { CheckoutNote } from '../components/CheckoutNote';
import { usePageMeta } from '../hooks/useIntelligence';
import { BID_WATCH_OFFER, PAID_OFFERS } from '../services/offers';

export function PricingPage() {
  usePageMeta({
    title: 'Pricing',
    description:
      'One-time offers from DeLeon Systems: Missouri Bid Watch, Corridor Radar and BillRound Recovery Review.',
    path: '/pricing',
  });

  const primary = BID_WATCH_OFFER;
  const rest = PAID_OFFERS.filter((offer) => offer.id !== primary.id);

  return (
    <div className="container">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <span className="eyebrow">One-time offers</span>
            <h1>Buy a one-time offer</h1>
            <p className="page-lede">
              Missouri Bid Watch is the primary offer: a 2-week pilot for $79. Corridor Radar and BillRound Recovery
              Review are also one-time purchases. Each buy button opens the matching Stripe Payment Link.
            </p>
          </div>
        </div>
      </header>

      <CheckoutNote />

      <article
        className="panel-elevated stack-md"
        style={{ borderColor: 'var(--teal-border)', marginBottom: '1.25rem' }}
      >
        <div className="row-between">
          <div>
            <span className="badge badge-verified">Primary offer</span>
            <h2 style={{ fontSize: '1.45rem', marginTop: '0.45rem' }}>{primary.name}</h2>
          </div>
          <div className="kpi-value">
            {primary.priceLabel}
            <span className="dim" style={{ fontSize: '0.82rem', fontWeight: 400 }}>
              {' '}
              {primary.billing}
            </span>
          </div>
        </div>
        <p className="muted">{primary.summary}</p>
        <p className="muted" style={{ fontSize: '0.9rem' }}>
          {primary.refundNote}
        </p>
        <a href={primary.paymentUrl} className="btn btn-primary" rel="noopener noreferrer">
          Buy {primary.name} · {primary.priceLabel}
        </a>
      </article>

      <div className="grid grid-2" style={{ alignItems: 'stretch' }}>
        {rest.map((offer) => (
          <article key={offer.id} className="panel stack-md" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="stack-sm">
              <h2 style={{ fontSize: '1.15rem' }}>{offer.name}</h2>
              <p className="muted" style={{ fontSize: '0.84rem' }}>
                {offer.summary}
              </p>
            </div>
            <div className="kpi-value">
              {offer.priceLabel}
              <span className="dim" style={{ fontSize: '0.82rem', fontWeight: 400 }}>
                {' '}
                {offer.billing}
              </span>
            </div>
            <p className="muted" style={{ fontSize: '0.84rem', flex: 1 }}>
              {offer.refundNote}
            </p>
            <a href={offer.paymentUrl} className="btn" style={{ width: '100%' }} rel="noopener noreferrer">
              Buy {offer.name}
            </a>
          </article>
        ))}
      </div>

      <p className="muted" style={{ marginTop: '1.5rem', fontSize: '0.88rem' }}>
        The public Explorer, map and reports stay free to browse.{' '}
        <Link to="/explorer">Open the Explorer</Link>
      </p>
    </div>
  );
}
