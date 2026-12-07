import { expect, type Page } from '@playwright/test';

export async function openTestDashboard(page: Page) {
  await page.route('**/api/auth/session**', (route) =>
    route.fulfill({
      json: {
        user: {
          id: 'admin-dialog-test',
          name: 'Test Admin',
          email: 'admin@example.com',
          role: 'admin',
        },
        expires: '2099-01-01T00:00:00.000Z',
      },
    }),
  );
  await page.route('**/api/documents?**', (route) =>
    route.fulfill({ json: { documents: [], pagination: { pages: 1, total: 0 } } }),
  );
  await page.route('**/api/invoices?**', (route) =>
    route.fulfill({ json: { invoices: [] } }),
  );
  await page.route('**/api/nav-badges', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/notifications', (route) =>
    route.fulfill({ json: { data: [], unreadCount: 0 } }),
  );
  await page.route('**/api/notifications/stream', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: ': connected\n\n' }),
  );
  await page.route('**/api/settings/branding', (route) => route.fulfill({ json: {} }));

  await page.goto('/dashboard/documents');
  await expect(page.getByRole('button', { name: 'Admin Copilot', exact: true })).toBeVisible();
}
