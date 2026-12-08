import { expect, test } from '@playwright/test';
import { openTestDashboard } from './fixtures/dashboard';

test.beforeEach(async ({ page }) => {
  await openTestDashboard(page);
});

test('keeps the closed Copilot out of the accessibility tree and focus order', async ({ page }) => {
  await expect(page.getByRole('dialog', { name: 'Admin Copilot' })).toHaveCount(0);

  const input = page.locator('#admin-copilot-dialog input');
  await input.evaluate((element) => element.focus());
  await expect(input).not.toBeFocused();
});

test('traps focus, restores the opener on Escape, and preserves the message draft', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Admin Copilot', exact: true });
  await opener.click();

  const dialog = page.getByRole('dialog', { name: 'Admin Copilot' });
  const input = dialog.getByRole('textbox', { name: 'Message Admin Copilot' });
  const firstControl = dialog.getByRole('button', { name: 'Reset chat', exact: true });
  const lastControl = dialog.getByRole('button', { name: 'Send message' });

  await expect(input).toBeFocused();
  await input.fill('Keep this unsent draft');
  await firstControl.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(lastControl).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(firstControl).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(input).toHaveValue('Keep this unsent draft');
  await expect(input).toBeFocused();
});

test('does not move focus back into the drawer after a rapid close', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Admin Copilot', exact: true });
  await page.clock.install();
  await opener.click();
  await page.getByRole('button', { name: 'Close Copilot', exact: true }).click();
  await page.clock.fastForward(200);
  await expect(opener).toBeFocused();
  await expect(page.getByRole('dialog', { name: 'Admin Copilot' })).toHaveCount(0);
});

test('keeps the drawer and close control usable across supported viewport widths', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Admin Copilot', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Admin Copilot' });

  for (const width of [375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await opener.click();
    await expect(dialog.getByRole('textbox', { name: 'Message Admin Copilot' })).toBeFocused();
    await expect.poll(async () => {
      const bounds = await dialog.boundingBox();
      return bounds !== null && bounds.x >= 0 && bounds.x + bounds.width <= width;
    }).toBe(true);

    await dialog.getByRole('button', { name: 'Close Copilot', exact: true }).click();
    await expect(opener).toBeFocused();
    await expect.poll(() => page.evaluate(() =>
      document.documentElement.scrollWidth <= window.innerWidth,
    )).toBe(true);
  }
});

test('keeps consecutive messages distinct when the clock has not advanced', async ({ page }) => {
  const duplicateKeyErrors: string[] = [];
  page.on('console', (message) => {
    if (/same key/i.test(message.text())) duplicateKeyErrors.push(message.text());
  });
  await page.clock.setFixedTime(new Date('2026-12-05T12:00:00.000Z'));
  let replies = 0;
  await page.route('**/api/admin/copilot', (route) =>
    route.fulfill({ json: { reply: `Test response ${++replies}` } }),
  );
  await page.getByRole('button', { name: 'Admin Copilot', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Admin Copilot' });
  const input = dialog.getByRole('textbox', { name: 'Message Admin Copilot' });

  for (const [index, message] of ['First test message', 'Second test message'].entries()) {
    await input.fill(message);
    await dialog.getByRole('button', { name: 'Send message' }).click();
    await expect(dialog.getByText(`Test response ${index + 1}`, { exact: true })).toBeVisible();
  }
  await expect(dialog.getByText('First test message', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Second test message', { exact: true })).toBeVisible();
  expect(duplicateKeyErrors).toEqual([]);
});

test('reports a failed Copilot request and enables another message', async ({ page }) => {
  await page.route('**/api/admin/copilot', (route) =>
    route.fulfill({ status: 503, json: { error: 'Test Copilot is unavailable' } }),
  );
  await page.getByRole('button', { name: 'Admin Copilot', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Admin Copilot' });
  const input = dialog.getByRole('textbox', { name: 'Message Admin Copilot' });
  await input.fill('Check a shipment');
  await dialog.getByRole('button', { name: 'Send message' }).click();
  await expect(dialog.getByText(/Test Copilot is unavailable/)).toBeVisible();
  await input.fill('Try another request');
  await expect(dialog.getByRole('button', { name: 'Send message' })).toBeEnabled();
});
