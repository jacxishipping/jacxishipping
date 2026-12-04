import {
  DEFAULT_AUTOMATION_SETTINGS,
  type AutomationSettingsValues,
} from './automation-settings-defaults';
import {
  getCachedSetting,
  hydrateSetting,
  saveSetting,
  clearCachedSetting,
} from './settings-store';

export { DEFAULT_AUTOMATION_SETTINGS, type AutomationSettingsValues };

const SETTING_KEY = 'automation';
const LEGACY_CONFIG_FILE = '.automation-config.json';

let legacyRead = false;

/**
 * Synchronous read of the current automation settings.
 *
 * Returns the in-memory value once hydrated (or previously saved in this
 * process); otherwise the defaults. The DB is the source of truth — callers in
 * request handlers should `await hydrateAutomationSettings()` first.
 */
export function getStoredAutomationSettings(): AutomationSettingsValues {
  const cached = getCachedSetting<Partial<AutomationSettingsValues>>(SETTING_KEY);
  if (cached && typeof cached === 'object') {
    return { ...DEFAULT_AUTOMATION_SETTINGS, ...cached };
  }

  // One-time best-effort migration of the legacy on-disk JSON file so existing
  // deployments do not silently lose their configured values on first boot.
  if (!legacyRead) {
    legacyRead = true;
    try {
      // Lazy require so bundlers don't pull fs into edge runtimes.
      const fs = require('fs') as typeof import('fs');
      const path = require('path') as typeof import('path');
      const legacyPath = path.join(process.cwd(), LEGACY_CONFIG_FILE);
      if (fs.existsSync(legacyPath)) {
        const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf-8')) as Partial<AutomationSettingsValues>;
        if (parsed && typeof parsed === 'object') {
          const merged = { ...DEFAULT_AUTOMATION_SETTINGS, ...parsed };
          // Cache for this process; persist happens on next getHydrated call.
          require('./settings-store').setCachedSetting(SETTING_KEY, merged);
          return merged;
        }
      }
    } catch {
      // Ignore — defaults are safe.
    }
  }

  return { ...DEFAULT_AUTOMATION_SETTINGS };
}

/**
 * Load automation settings from the DB into the cache and return the merged
 * values. Use this at the start of a request handler.
 */
export async function getHydratedAutomationSettings(): Promise<AutomationSettingsValues> {
  const stored = await hydrateSetting<Partial<AutomationSettingsValues>>(SETTING_KEY);
  return { ...DEFAULT_AUTOMATION_SETTINGS, ...(stored ?? {}) };
}

/** Merge updates, persist to the DB, and return the merged values. */
export async function saveStoredAutomationSettings(
  updates: Partial<AutomationSettingsValues>,
  updatedBy?: string | null,
): Promise<AutomationSettingsValues> {
  const current = getStoredAutomationSettings();
  const next: AutomationSettingsValues = { ...current, ...updates };
  await saveSetting(SETTING_KEY, next, updatedBy);
  return next;
}

/** Clear the in-memory cache (used by tests). */
export function clearAutomationSettingsCache(): void {
  clearCachedSetting(SETTING_KEY);
  legacyRead = false;
}
