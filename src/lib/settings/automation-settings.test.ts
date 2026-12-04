import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getStoredAutomationSettings,
  getHydratedAutomationSettings,
  saveStoredAutomationSettings,
  clearAutomationSettingsCache,
  DEFAULT_AUTOMATION_SETTINGS,
} from './automation-settings';

// These tests exercise the in-memory settings cache. saveStoredAutomationSettings
// also writes through to the DB, but the store swallows DB errors (the test
// environment has no database), so the cache still reflects the change.

test('getStoredAutomationSettings returns valid default values', () => {
  const settings = getStoredAutomationSettings();
  assert.equal(typeof settings.autoInvoicingEnabled, 'boolean');
  assert.equal(typeof settings.autoInvoiceOnShipmentCreation, 'boolean');
  assert.equal(typeof settings.autoInvoiceOnContainerCompletion, 'boolean');
  assert.equal(typeof settings.autoInvoiceCronBatchEnabled, 'boolean');
  assert.equal(typeof settings.autoInvoicePaymentTermsDays, 'number');
  assert.equal(typeof settings.autoInvoiceSendEmail, 'boolean');
});

test('saveStoredAutomationSettings persists custom overrides in the cache', async () => {
  clearAutomationSettingsCache();
  const updated = await saveStoredAutomationSettings({
    autoInvoicingEnabled: false,
    autoInvoicePaymentTermsDays: 45,
  });

  assert.equal(updated.autoInvoicingEnabled, false);
  assert.equal(updated.autoInvoicePaymentTermsDays, 45);

  const reloaded = getStoredAutomationSettings();
  assert.equal(reloaded.autoInvoicingEnabled, false);
  assert.equal(reloaded.autoInvoicePaymentTermsDays, 45);

  // Restore defaults
  await saveStoredAutomationSettings(DEFAULT_AUTOMATION_SETTINGS);
  const restored = getStoredAutomationSettings();
  assert.equal(restored.autoInvoicingEnabled, true);
  assert.equal(restored.autoInvoicePaymentTermsDays, 30);
});

test('specific milestone toggles can be selectively toggled', async () => {
  await saveStoredAutomationSettings({
    autoInvoiceOnShipmentCreation: false,
    autoInvoiceOnContainerCompletion: true,
  });

  const settings = getStoredAutomationSettings();
  assert.equal(settings.autoInvoiceOnShipmentCreation, false);
  assert.equal(settings.autoInvoiceOnContainerCompletion, true);

  // Reset
  await saveStoredAutomationSettings(DEFAULT_AUTOMATION_SETTINGS);
});

test('getHydratedAutomationSettings returns defaults when no DB row exists', async () => {
  clearAutomationSettingsCache();
  // No DB in the test environment → hydrate returns undefined → defaults.
  const settings = await getHydratedAutomationSettings();
  assert.equal(settings.autoInvoicingEnabled, DEFAULT_AUTOMATION_SETTINGS.autoInvoicingEnabled);
  assert.equal(settings.autoInvoicePaymentTermsDays, DEFAULT_AUTOMATION_SETTINGS.autoInvoicePaymentTermsDays);
});
