import { BID_WATCH_OFFER } from '../services/offers';

export function CheckoutNote({ includeBidWatchRefund = true }: { includeBidWatchRefund?: boolean }) {
  return (
    <div className="notice notice-teal">
      <div>
        <strong>Terms and refunds:</strong> Payment is handled by Stripe. By buying, you agree to the{' '}
        <a href="/terms/">terms</a> and <a href="/privacy/">privacy notice</a>.
        {includeBidWatchRefund ? (
          <>
            {' '}
            {BID_WATCH_OFFER.name} refund rule: {BID_WATCH_OFFER.refundNote}
          </>
        ) : null}
      </div>
    </div>
  );
}
