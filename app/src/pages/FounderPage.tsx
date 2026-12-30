import { Link } from 'react-router';
import { usePageMeta } from '../hooks/useIntelligence';
import { CONFIG } from '../services/config';

const SELECTED_WORK = [
  {
    tag: 'Business operations',
    title: 'Measuring a retail turnaround',
    summary: '56.5% year-over-year store sales growth across 20 matched weeks, with labor near 15.5% of sales.',
    href: '/work/retail-turnaround/',
    cta: 'Read case study',
    external: false,
  },
  {
    tag: 'AI-assisted development',
    title: 'Operator training simulator',
    summary: 'An independent prototype for repeatable recovery practice, deterministic safety checks and evidence-based grading.',
    href: '/work/operator-training/',
    cta: 'Read case study',
    external: false,
  },
  {
    tag: 'Independent product',
    title: 'Sumwarden',
    summary: 'An interactive Excel practice platform developed through DeLeon Systems, from product concept through deployment and operational monitoring.',
    href: 'https://sumwarden.deleonsystems.com/',
    cta: 'Explore Sumwarden ↗',
    external: true,
  },
  {
    tag: 'Enterprise operations',
    title: 'Tracing a late batch alert',
    summary: 'A late notification led upstream through scheduler states, dependencies and an uncovered failure point.',
    href: '/work/batch-monitoring/',
    cta: 'Read case study',
    external: false,
  },
  {
    tag: 'Business strategy',
    title: 'Modeling a membership pilot',
    summary: 'AI-assisted analysis of public filings, pricing assumptions, segment margins and proposed pilot measures.',
    href: '/work/membership-model/',
    cta: 'Read case study',
    external: false,
  },
  {
    tag: 'Infrastructure lab',
    title: 'Testing the recovery signal',
    summary: 'A controlled lab outage to investigate whether monitoring captured both failure and recovery.',
    href: '/work/recovery-signal/',
    cta: 'Read case study',
    external: false,
  },
];

const FIELD_NOTES = [
  {
    type: 'Incident coordination',
    title: 'What the next shift needs to know',
    summary: 'A practical handoff for a problem that outlasts one operator.',
    href: '/notes/shift-handoff/',
  },
  {
    type: 'Infrastructure practice',
    title: 'What a recovery test can prove',
    summary: 'A small lab exercise for separating service health from the monitor reporting it.',
    href: '/notes/recovery-test/',
  },
];

export function FounderPage() {
  usePageMeta({
    title: 'Chip Sineath — Founder Portfolio',
    description:
      'James "Chip" Sineath — business operations, operational excellence, enterprise technology operations and DeLeon Systems selected work.',
    path: '/founder',
  });

  return (
    <div className="container">
      <section style={{ padding: '2.75rem 0 2.25rem', borderBottom: '1px solid var(--border)' }}>
        <div className="grid grid-2" style={{ alignItems: 'center', gap: '2rem' }}>
          <div className="stack-md">
            <span className="eyebrow">Business operations · Operational excellence · Technology</span>
            <h1 style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.4rem)', lineHeight: 1.05 }}>Chip Sineath</h1>
            <p className="muted" style={{ fontSize: '1.02rem', lineHeight: 1.6 }}>
              I build better operating systems for businesses. My experience spans a multi-location retail turnaround,
              enterprise technology operations at Walmart, and independent AI-assisted product development through
              DeLeon Systems. I’m a CSSC Lean Six Sigma Black Belt who turns complex problems into measurable
              improvements.
            </p>
            <div className="row-wrap">
              <a className="btn btn-primary" href="/resume/">
                View Résumé (HTML)
              </a>
              <a className="btn" href="/assets/chip-sineath-public-resume.pdf">
                Download Résumé (PDF)
              </a>
              <a className="btn btn-ghost" href={`mailto:${CONFIG.contactEmail}`}>
                Email Chip
              </a>
            </div>
          </div>

          <figure className="panel" style={{ padding: '1rem' }}>
            <img
              src="/assets/stack.webp"
              width={1050}
              height={804}
              style={{ width: '100%', height: 'auto', borderRadius: 'var(--radius-sm)', display: 'block' }}
              alt="Exploded diagram of a virtualized system with services, hypervisor and physical host layers."
            />
            <figcaption className="row-between dim" style={{ marginTop: '0.65rem', fontSize: '0.8rem' }}>
              <strong style={{ color: 'var(--ink-200)' }}>Virtualization stack</strong>
              <span>Conceptual lab drawing</span>
            </figcaption>
          </figure>
        </div>

        <dl className="kpi-strip" style={{ marginTop: '1.75rem', marginBottom: 0 }}>
          <div className="kpi-card">
            <dt className="kpi-label">Based in</dt>
            <dd className="kpi-value" style={{ fontSize: '1.2rem' }}>
              Jay, Oklahoma
            </dd>
          </div>
          <div className="kpi-card">
            <dt className="kpi-label">Professional credential</dt>
            <dd className="kpi-value" style={{ fontSize: '1.2rem' }}>
              CSSC Lean Six Sigma Black Belt
            </dd>
          </div>
          <div className="kpi-card">
            <dt className="kpi-label">Mobility</dt>
            <dd className="kpi-value" style={{ fontSize: '1.2rem' }}>
              Open to relocation
            </dd>
          </div>
        </dl>
      </section>

      <section style={{ padding: '2.25rem 0' }} aria-labelledby="selected-work-heading">
        <div className="stack-sm" style={{ marginBottom: '1.25rem' }}>
          <span className="eyebrow">Preserved case studies</span>
          <h2 id="selected-work-heading" style={{ fontSize: '1.55rem' }}>
            Selected work
          </h2>
          <p className="muted" style={{ maxWidth: '68ch' }}>
            Selected projects and case studies spanning commercial performance, operational reliability, AI-assisted
            delivery and independent product development. All original URLs remain live and unmodified.
          </p>
        </div>

        <div className="grid grid-3">
          {SELECTED_WORK.map((item) => (
            <article key={item.title} className="panel stack-sm">
              <span className="badge" style={{ alignSelf: 'flex-start' }}>
                {item.tag}
              </span>
              <h3 style={{ fontSize: '1.1rem' }}>{item.title}</h3>
              <p className="muted" style={{ fontSize: '0.88rem' }}>
                {item.summary}
              </p>
              <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
                {item.external ? (
                  <a className="btn btn-sm" href={item.href} target="_blank" rel="noopener noreferrer">
                    {item.cta}
                  </a>
                ) : (
                  <a className="btn btn-sm" href={item.href}>
                    {item.cta} →
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section style={{ padding: '2rem 0', borderTop: '1px solid var(--border)' }} aria-labelledby="notes-heading">
        <div className="grid grid-2">
          <div className="stack-sm">
            <span className="eyebrow">Engineering journal</span>
            <h2 id="notes-heading" style={{ fontSize: '1.45rem' }}>
              Field notes
            </h2>
            <p className="muted">Short, practical write-ups about the work between an alert and a verified outcome.</p>
            <div style={{ paddingTop: '0.5rem' }}>
              <Link to="/publications" className="btn btn-sm">
                Browse all publications &amp; blog posts →
              </Link>
            </div>
          </div>

          <div className="stack-md">
            {FIELD_NOTES.map((n) => (
              <a key={n.href} href={n.href} className="panel stack-sm" style={{ textDecoration: 'none' }}>
                <span className="badge" style={{ alignSelf: 'flex-start' }}>
                  {n.type}
                </span>
                <h3 style={{ fontSize: '1.08rem' }}>{n.title}</h3>
                <p className="muted" style={{ fontSize: '0.88rem' }}>
                  {n.summary}
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section style={{ padding: '2rem 0', borderTop: '1px solid var(--border)' }} aria-labelledby="company-heading">
        <div className="panel-elevated grid grid-2" style={{ alignItems: 'center' }}>
          <div className="stack-sm">
            <span className="eyebrow">Independent work</span>
            <h2 id="company-heading" style={{ fontSize: '1.4rem' }}>
              DeLeon Systems LLC
            </h2>
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              DeLeon Systems LLC is my independent technology and business experimentation environment. I define
              problems, research requirements, direct AI-assisted implementation, validate outcomes and design
              repeatable operating processes.
            </p>
          </div>
          <div className="stack-sm">
            <h3 style={{ fontSize: '1.05rem' }}>Get in touch</h3>
            <p className="muted" style={{ fontSize: '0.88rem' }}>
              Open to relocation and opportunities in business operations, strategic initiatives, operational
              excellence, technology operations and founder-led organizations.
            </p>
            <div className="row-wrap">
              <a className="btn btn-primary btn-sm" href={`mailto:${CONFIG.contactEmail}`}>
                Email Chip
              </a>
              <a className="btn btn-sm" href="https://github.com/Chippa88" target="_blank" rel="noopener noreferrer">
                GitHub ↗
              </a>
              <a className="btn btn-sm" href="/resume/">
                View Résumé
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
