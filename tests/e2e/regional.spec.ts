import { expect, test } from '@playwright/test';

test('Missouri revised opening links back to both documents', async ({page}) => {
  await page.goto('/explorer/?q=M2418-01');
  await page.getByRole('button', { name: 'Inspect' }).first().click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByText(/Bid opening changed from .*7.* to .*14/)).toBeVisible();
  await expect(panel.getByText('Original invitation')).toHaveAttribute('href', /M2418-01.*IFB/);
  await expect(panel.getByText('Latest checked amendment')).toHaveAttribute('href', /M2418-01.*Add/);
});
