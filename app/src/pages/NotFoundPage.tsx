import { Link } from 'react-router';
import { usePageMeta } from '../hooks/useIntelligence';

export function NotFoundPage() {
  usePageMeta({
    title: 'Page Not Found',
    description: 'The requested page could not be found on DeLeon Systems.',
    path: '/404',
  });

  return (
    <div className="container" style={{ padding: '4rem 0' }}>
      <div className="panel stack-md" style={{ maxWidth: 560, margin: '0 auto', textAlign: 'center', alignItems: 'center' }}>
        <span className="badge mono">HTTP 404</span>
        <h1>Page not found</h1>
        <p className="muted">
          The route you requested does not exist. Explore our verified commercial feeds or visit the founder portfolio.
        </p>
        <div className="row-wrap">
          <Link to="/" className="btn btn-primary btn-sm">
            Return Home
          </Link>
          <Link to="/explorer" className="btn btn-sm">
            Opportunity Explorer
          </Link>
          <Link to="/founder" className="btn btn-sm btn-ghost">
            Founder Portfolio
          </Link>
        </div>
      </div>
    </div>
  );
}
