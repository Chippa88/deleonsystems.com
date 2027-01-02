import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useWatchlist } from '../hooks/useIntelligence';
import { CONFIG } from '../services/config';

const TRACKER_ITEMS = [
  { to: '/contract-renewals', label: 'Contract Renewals', desc: 'Expiring federal awards (USAspending.gov)' },
  { to: '/funding', label: 'Business Funding', desc: 'Small-business federal grants (Grants.gov)' },
  { to: '/bid-watch', label: 'Bid Watch', desc: 'Active RFPs, IFBs & SAM.gov pipeline' },
  { to: '/expansion-watch', label: 'Expansion Watch', desc: 'Permits, zoning & facility growth signals' },
];

const RESEARCH_ITEMS = [
  { to: '/gpu-lab', label: 'GPU Benchmark Lab', desc: 'Audited NVIDIA GB10 decode & cost telemetry' },
  { to: '/reports', label: 'Intelligence Reports', desc: 'Structured sector & pipeline briefings' },
  { to: '/publications', label: 'Publications & Blog', desc: 'Technical articles, field notes & studies' },
  { to: '/founder', label: 'Founder Portfolio', desc: 'Chip Sineath · operations & engineering work' },
];

export function Layout() {
  const location = useLocation();
  const { savedIds } = useWatchlist();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'trackers' | 'research' | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const isTrackerRoute = TRACKER_ITEMS.some((i) => location.pathname.startsWith(i.to));
  const isResearchRoute = RESEARCH_ITEMS.some((i) => location.pathname.startsWith(i.to));

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="container header-inner" ref={navRef}>
          <Link to="/" className="brand-mark">
            <span className="brand-sig" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>DeLeon Systems</span>
            <span className="brand-sub">Intel</span>
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <NavLink to="/explorer" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Explorer
            </NavLink>
            <NavLink to="/map" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Map
            </NavLink>

            <div className="nav-group">
              <button
                type="button"
                className={`nav-link nav-group-btn${isTrackerRoute ? ' active' : ''}`}
                aria-expanded={openMenu === 'trackers'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'trackers' ? null : 'trackers'))}
              >
                Trackers <span aria-hidden="true">▾</span>
              </button>
              {openMenu === 'trackers' && (
                <div className="nav-dropdown" role="menu">
                  {TRACKER_ITEMS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      className={({ isActive }) => (isActive ? 'active' : '')}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.desc}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            <div className="nav-group">
              <button
                type="button"
                className={`nav-link nav-group-btn${isResearchRoute ? ' active' : ''}`}
                aria-expanded={openMenu === 'research'}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((m) => (m === 'research' ? null : 'research'))}
              >
                Lab &amp; Research <span aria-hidden="true">▾</span>
              </button>
              {openMenu === 'research' && (
                <div className="nav-dropdown" role="menu">
                  {RESEARCH_ITEMS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      className={({ isActive }) => (isActive ? 'active' : '')}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.desc}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>

            <NavLink to="/pricing" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Pricing
            </NavLink>
            <NavLink to="/founder" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Founder
            </NavLink>
          </nav>

          <div className="header-actions">
            <a
              href="https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04"
              className="btn btn-sm btn-primary header-buy"
              rel="noopener noreferrer"
            >
              <span className="header-buy-full">Buy Bid Watch · $79</span>
              <span className="header-buy-short">Buy $79</span>
            </a>
            <Link to="/billing" className="btn btn-sm header-workspace" aria-label={`Workspace (${savedIds.length} saved)`}>
              <span>Workspace</span>
              {savedIds.length > 0 && <span className="badge badge-verified">{savedIds.length}</span>}
            </Link>
            <button
              type="button"
              className="mobile-toggle"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileOpen((o) => !o)}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div id="mobile-nav-drawer" className="mobile-drawer" role="dialog" aria-label="Mobile navigation">
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-label">Platform</div>
            <div className="mobile-drawer-links">
              <NavLink to="/" end>
                Home
              </NavLink>
              <NavLink to="/explorer">Opportunity Explorer</NavLink>
              <NavLink to="/map">Interactive Opportunity Map</NavLink>
            </div>
          </div>
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-label">Intelligence Trackers</div>
            <div className="mobile-drawer-links">
              {TRACKER_ITEMS.map((i) => (
                <NavLink key={i.to} to={i.to}>
                  {i.label}
                </NavLink>
              ))}
            </div>
          </div>
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-label">Lab, Reports &amp; Founder</div>
            <div className="mobile-drawer-links">
              {RESEARCH_ITEMS.map((i) => (
                <NavLink key={i.to} to={i.to}>
                  {i.label}
                </NavLink>
              ))}
            </div>
          </div>
          <div className="mobile-drawer-section">
            <div className="mobile-drawer-label">Commercial</div>
            <div className="mobile-drawer-links">
              <NavLink to="/pricing">Pricing</NavLink>
              <NavLink to="/billing">Workspace</NavLink>
              <a href="https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04" rel="noopener noreferrer">
                Buy Bid Watch · $79
              </a>
            </div>
          </div>
        </div>
      )}

      <main id="main" className="app-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-col">
              <div className="brand-mark" style={{ marginBottom: '0.65rem' }}>
                <span className="brand-sig" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span>DeLeon Systems</span>
              </div>
              <p className="dim" style={{ maxWidth: '34ch', lineHeight: 1.5 }}>
                Commercial intelligence built on auditable public records, transparent data provenance and reproducible
                hardware benchmarks.
              </p>
            </div>

            <div className="footer-col">
              <h4>Intelligence</h4>
              <ul>
                <li>
                  <Link to="/explorer">Opportunity Explorer</Link>
                </li>
                <li>
                  <Link to="/map">Opportunity Map</Link>
                </li>
                <li>
                  <Link to="/contract-renewals">Contract Renewals</Link>
                </li>
                <li>
                  <Link to="/funding">Business Funding</Link>
                </li>
                <li>
                  <Link to="/bid-watch">Bid Watch</Link>
                </li>
                <li>
                  <Link to="/expansion-watch">Expansion Watch</Link>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Research &amp; Lab</h4>
              <ul>
                <li>
                  <Link to="/gpu-lab">GPU Benchmark Lab</Link>
                </li>
                <li>
                  <Link to="/reports">Intelligence Reports</Link>
                </li>
                <li>
                  <Link to="/publications">Publications &amp; Blog</Link>
                </li>
                <li>
                  <a href="/blog/">Legacy Blog Index</a>
                </li>
                <li>
                  <Link to="/pricing">Commercial Pricing</Link>
                </li>
                <li>
                  <Link to="/billing">Workspace &amp; Offers</Link>
                </li>
              </ul>
            </div>

            <div className="footer-col">
              <h4>Founder &amp; Portfolio</h4>
              <ul>
                <li>
                  <Link to="/founder">Chip Sineath Portfolio</Link>
                </li>
                <li>
                  <a href="/resume/">Résumé (HTML)</a>
                </li>
                <li>
                  <a href="/assets/chip-sineath-public-resume.pdf">Résumé (PDF)</a>
                </li>
                <li>
                  <a href="https://sumwarden.deleonsystems.com/" rel="noopener noreferrer" target="_blank">
                    Sumwarden
                  </a>
                </li>
                <li>
                  <a href="https://github.com/Chippa88" rel="noopener noreferrer" target="_blank">
                    GitHub (@Chippa88)
                  </a>
                </li>
                <li>
                  <a href={`mailto:${CONFIG.contactEmail}`}>Email Chip</a>
                </li>
                <li>
                  <a href="/privacy/">Privacy</a>
                </li>
                <li>
                  <a href="/terms/">Terms</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getUTCFullYear()} DeLeon Systems</span>
            <span>
              Runtime mode: <strong className="mono">{CONFIG.mode}</strong> · Zero fabricated customers or unverified
              claims
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
