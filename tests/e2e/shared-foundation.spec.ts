import { expect, test, type Page } from '@playwright/test';
import { openTestDashboard } from './fixtures/dashboard';

async function mockUsers(page: Page) {
  const users = [
    { id: 'charlie', name: 'Charlie Operator', email: 'charlie@example.com' },
    { id: 'alpha', name: 'Alpha Operator', email: 'alpha@example.com' },
    { id: 'bravo', name: 'Bravo Operator', email: 'bravo@example.com' },
  ].map((user) => ({ ...user, role: 'customer', createdAt: '2026-01-01T00:00:00.000Z', _count: { shipments: 2 } }));
  await page.route('**/api/users?**', (route) =>
    route.fulfill({ json: { users, total: users.length, admins: 0, regularUsers: users.length, page: 1 } }),
  );
}

test.beforeEach(async ({ page }) => {
  await openTestDashboard(page);
});

test('closes mobile navigation on browser history changes without reopening it', async ({ page }) => {
  await mockUsers(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const toggle = page.getByRole('button', { name: 'Open mobile menu', exact: true });
  await toggle.click();
  const navigation = page.getByRole('dialog', { name: 'Navigation menu' });
  await navigation.getByRole('button', { name: 'Expand More', exact: true }).click();
  await Promise.all([
    page.waitForURL(/\/dashboard\/users$/),
    navigation.getByRole('link', { name: 'Users', exact: true }).click(),
  ]);
  await expect(navigation).toHaveCount(0);

  await toggle.click();
  await expect(navigation).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/documents$/);
  await expect(navigation).toHaveCount(0);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.goForward();
  await expect(page).toHaveURL(/\/dashboard\/users$/);
  await expect(navigation).toHaveCount(0);
});

test('restores saved sidebar preferences without a hydration mismatch', async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on('console', (message) => {
    if (/hydration failed|hydrated.*match|server rendered html/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  await page.evaluate(() => localStorage.setItem('jacxi.sidebar_collapsed', 'true'));
  await page.reload();
  await page.getByRole('button', { name: 'Expand sidebar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('jacxi.sidebar_collapsed'))).toBe('false');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Collapse sidebar', exact: true })).toBeVisible();
  expect(hydrationErrors).toEqual([]);
});

test('shows a tooltip on focus and dismisses it without activating its control', async ({ page }) => {
  const trigger = page.getByRole('button', { name: 'Admin Copilot', exact: true });
  await trigger.focus();
  const tooltip = page.getByRole('tooltip').filter({ hasText: 'Admin Copilot (Ctrl+J)' });
  await expect(tooltip).toBeVisible();
  await trigger.press('Escape');
  await expect(tooltip).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Admin Copilot' })).toHaveCount(0);
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Admin Copilot' })).toBeVisible();
});

test('preserves table sorting and column visibility with typed row renderers', async ({ page }) => {
  await mockUsers(page);
  await page.goto('/dashboard/users');
  const table = page.getByRole('table');
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveText([/Charlie Operator/, /Alpha Operator/, /Bravo Operator/]);
  await table.getByRole('button', { name: 'Sort by Name ascending', exact: true }).click();
  await expect(rows).toHaveText([/Alpha Operator/, /Bravo Operator/, /Charlie Operator/]);
  await table.getByRole('button', { name: 'Sort by Name descending', exact: true }).click();
  await expect(rows).toHaveText([/Charlie Operator/, /Bravo Operator/, /Alpha Operator/]);
  await table.getByRole('button', { name: 'Clear sorting for Name', exact: true }).click();
  await expect(rows).toHaveText([/Charlie Operator/, /Alpha Operator/, /Bravo Operator/]);
  await page.getByRole('button', { name: 'Columns', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Toggle Joined column', exact: true }).uncheck();
  await expect(table.getByRole('columnheader', { name: /Joined/ })).toHaveCount(0);
});

test('refreshes cached branding from the server after hydration', async ({ page }) => {
  await page.unroute('**/api/settings/branding');
  await page.route('**/api/settings/branding', (route) =>
    route.fulfill({
      json: {
        branding: {
          companyName: 'Server Logistics',
          companyTagline: 'Vehicle Logistics',
          logoUrl: '/missing-server-logo.png',
          headerLogoUrl: '/missing-server-logo.png',
          faviconUrl: '/favicon.png',
        },
      },
    }),
  );
  await page.reload();
  await expect(page.getByRole('link', { name: /Server Logistics/ }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const cache = JSON.parse(localStorage.getItem('jacxi_site_branding_cache') || '{}') as { companyName?: string };
    return cache.companyName;
  })).toBe('Server Logistics');
});

test('restores theme and density preferences and synchronizes browser events', async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on('console', (message) => {
    if (/hydration failed|hydrated.*match|server rendered html/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  await page.evaluate(() => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('density', 'compact');
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Switch to light mode', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact');
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
  await page.evaluate(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'dark' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'density', newValue: 'comfortable' }));
  });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-density', 'comfortable');
  expect(hydrationErrors).toEqual([]);
});

test('restores recent searches and saves each search once', async ({ page }) => {
  await mockUsers(page);
  await page.evaluate(() => localStorage.setItem('jacxi_recent_searches', JSON.stringify(['Alpha Operator'])));
  await page.goto('/dashboard/users');
  const search = page.getByRole('textbox', { name: 'Search internal users by name or email...', exact: true });
  await page.getByRole('button', { name: 'Alpha Operator', exact: true }).click();
  await expect(search).toHaveValue('Alpha Operator');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('jacxi_recent_searches') || '[]'))).toEqual(['Alpha Operator']);
  await search.fill('Bravo Operator');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('jacxi_recent_searches') || '[]'))).toEqual(['Bravo Operator', 'Alpha Operator']);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Bravo Operator', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Alpha Operator', exact: true })).toBeVisible();
});

test('restores workspace preferences and reopens the tray for a new item', async ({ page }) => {
  page.on('console', (message) => {
    if (message.text().startsWith('WorkspaceTray')) console.log(message.text());
  });
  await page.evaluate(() => {
    localStorage.setItem('jacxi_workspace_recent_items', JSON.stringify([
      { id: 'shipment-1', type: 'shipment', title: 'Test shipment', url: '/dashboard/shipments/shipment-1', timestamp: 1 },
    ]));
    localStorage.setItem('jacxi_workspace_tray_expanded', '1');
  });
  await page.reload();
  await page.getByRole('button', { name: 'Collapse workspace tray', exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('jacxi_workspace_tray_expanded'))).toBe('0');
  await page.getByRole('button', { name: 'Dismiss recent workspace tray', exact: true }).click();
  await expect(page.getByRole('button', { name: /Expand recent workspace/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: /Expand recent workspace/ })).toHaveCount(0);
  await page.evaluate(() => {
    localStorage.setItem('jacxi_workspace_recent_items', JSON.stringify([
      { id: 'shipment-2', type: 'shipment', title: 'New shipment', url: '/dashboard/shipments/shipment-2', timestamp: 2 },
      { id: 'shipment-1', type: 'shipment', title: 'Test shipment', url: '/dashboard/shipments/shipment-1', timestamp: 1 },
    ]));
    window.dispatchEvent(new CustomEvent('workspace-items-updated'));
  });
  await expect(page.getByRole('button', { name: 'Expand recent workspace, 2 items', exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('jacxi_workspace_tray_dismissed'))).toBeNull();
});

test('preserves keyboard autocomplete selection after clearing its value', async ({ page }) => {
  await mockUsers(page);
  await page.goto('/dashboard/partner-portals/new');
  await page.getByRole('textbox', { name: /Portal Name/ }).fill('Test partner workspace');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  const owner = page.getByRole('combobox', { name: 'Portal Owner *', exact: true });
  await owner.fill('Alpha');
  await owner.press('ArrowDown');
  await owner.press('Enter');
  await expect(owner).toHaveValue('Alpha Operator (alpha@example.com)');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(owner).toHaveValue('');
  await owner.fill('Bravo');
  await owner.press('ArrowDown');
  await owner.press('Enter');
  await expect(owner).toHaveValue('Bravo Operator (bravo@example.com)');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create Portal', exact: true })).toBeVisible();
});
