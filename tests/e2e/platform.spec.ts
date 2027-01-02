import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const APP_ROUTES = [
  { path: '/', heading: /Source-verified commercial intelligence/i },
  { path: '/explorer', heading: /Opportunity Intelligence Explorer/i },
  { path: '/map', heading: /Interactive Opportunity Map/i },
  { path: '/contract-renewals', heading: /Government Contract Renewal Tracker/i },
  { path: '/funding', heading: /Business Funding Discovery/i },
  { path: '/bid-watch', heading: /Bid Watch/i },
  { path: '/expansion-watch', heading: /Expansion Watch/i },
  { path: '/gpu-lab', heading: /GPU Benchmark Laboratory/i },
  { path: '/reports', heading: /Intelligence Reports Library/i },
  { path: '/pricing', heading: /Buy a one-time offer/i },
  { path: '/billing', heading: /Offers, Alerts & Saved Watchlist/i },
  { path: '/founder', heading: /Chip Sineath/i },
  { path: '/publications', heading: /Research & Technical Publications/i },
];

const LEGACY_URLS = [
  '/work/retail-turnaround/',
  '/work/operator-training/',
  '/notes/shift-handoff/',
  '/blog/',
  '/blog/why-boring-demand-beats-hype/',
  '/resume/',
  '/privacy/',
  '/terms/',
  '/assets/chip-sineath-public-resume.pdf',
];

test.describe('DeLeon Systems Commercial Intelligence Platform', () => {
  test('every application route renders HTTP 200 with zero console or runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    for (const r of APP_ROUTES) {
      const res = await page.goto(r.path, { waitUntil: 'networkidle' });
      expect(res?.status(), `HTTP status for ${r.path}`).toBe(200);
      await expect(page.getByRole('heading', { level: 1, name: r.heading })).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test('preserves all legacy portfolio, blog, work, notes and résumé URLs', async ({ request }) => {
    for (const url of LEGACY_URLS) {
      const res = await request.get(url);
      expect(res.status(), `Legacy URL ${url}`).toBe(200);
    }
  });

  test('homepage search, explorer filtering, inspection drawer and watchlist flow', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByText(/Verified public records/i)).toBeVisible();

    await page.getByLabel(/Search commercial opportunities/i).fill('Oklahoma');
    await page.getByRole('button', { name: 'Search Explorer' }).click();
    await expect(page).toHaveURL(/\/explorer\?q=Oklahoma/);

    await expect(page.getByRole('button', { name: 'Inspect' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Inspect' }).first().click();

    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(/Data provenance & verification audit/i)).toBeVisible();
    await drawer.getByRole('button', { name: /Close opportunity details/i }).click();
    await expect(drawer).toBeHidden();
  });

  test('interactive US map filters records by clicked state', async ({ page }) => {
    await page.goto('/map', { waitUntil: 'networkidle' });
    const okState = page.locator('path.us-state[aria-label^="Oklahoma:"]');
    await expect(okState).toBeVisible();
    await okState.click();
    await expect(page.getByRole('heading', { name: /Oklahoma — Soonest Deadlines/i })).toBeVisible();
  });

  test('GPU Benchmark Lab executes live in-browser lane audit cleanly', async ({ page }) => {
    await page.goto('/gpu-lab', { waitUntil: 'networkidle' });
    await expect(page.getByText(/Live browser lane audit: ALL CHECKS PASSED/i)).toBeVisible();
    await expect(page.getByRole('cell', { name: '430.93', exact: true })).toBeVisible();
  });

  test('Pricing buy buttons open the matching Stripe Payment Links', async ({ page }) => {
    await page.goto('/pricing', { waitUntil: 'networkidle' });
    await expect(page.getByRole('link', { name: /Buy Missouri Bid Watch/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/8x228t1sN9qtcdGga3dfG04',
    );
    await expect(page.getByRole('link', { name: /Buy Corridor Radar/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/3cI8wRdbv6ehgtWga3dfG06',
    );
    await expect(page.getByRole('link', { name: /Buy BillRound Recovery Review/i })).toHaveAttribute(
      'href',
      'https://buy.stripe.com/cNi14pgnHdGJa5yf5ZdfG05',
    );
  });

  test('WCAG 2.1 AA accessibility checks pass with zero critical or serious violations', async ({ page }) => {
    for (const path of ['/', '/explorer', '/map', '/gpu-lab', '/pricing', '/billing', '/founder']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const severe = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
      expect(severe, `Axe violations on ${path}: ${JSON.stringify(severe, null, 2)}`).toEqual([]);
    }
  });
});
