import { decryptSecret, encryptSecret } from './secret-crypto';
import {
  getCachedSetting,
  hydrateSetting,
  saveSetting,
  clearCachedSetting,
} from './settings/settings-store';

export interface TrackingSettingsValues {
  supabaseUrl: string;
  anonKey: string;
  accessToken: string;
  refreshToken: string;
  userId: string;
  subscriptionStatus: string;
  publicTrackingApiKey: string;
  pglEndpoint: string;
  turkonEndpoint: string;
  marineTrafficApiKey: string;
  vesselFinderApiKey: string;
  aisHubApiKey: string;
}

const SETTING_KEY = 'tracking';
const LEGACY_CONFIG_FILE = '.tracking-config.json';

export const DEFAULT_TRACKING_SETTINGS: TrackingSettingsValues = {
  supabaseUrl: process.env.SUPABASE_TRACKING_URL || '',
  anonKey: process.env.SUPABASE_TRACKING_ANON_KEY || '',
  accessToken: process.env.SUPABASE_TRACKING_ACCESS_TOKEN || '',
  refreshToken: process.env.SUPABASE_TRACKING_REFRESH_TOKEN || '',
  userId: process.env.SUPABASE_TRACKING_USER_ID || '',
  subscriptionStatus: process.env.SUBSCRIPTION_STATUS || '',
  publicTrackingApiKey: process.env.PUBLIC_TRACKING_API_KEY || '',
  pglEndpoint: 'https://api.pglsystem.com/api/public/tracking',
  turkonEndpoint: 'https://myturkonline.turkon.com/shipping-prod-service/tracking/getTrackingTopInformation/en/',
  marineTrafficApiKey: process.env.NEXT_PUBLIC_MARINETRAFFIC_API_KEY || '',
  vesselFinderApiKey: process.env.NEXT_PUBLIC_VESSELFINDER_API_KEY || '',
  aisHubApiKey: process.env.NEXT_PUBLIC_AISHUB_API_KEY || '',
};

/** Persisted (encrypted-at-rest) shape stored in the AppSetting row. */
interface PersistedTrackingSettings {
  supabaseUrl?: string;
  anonKey?: string;
  accessToken?: string | null;
  refreshToken?: string | null;
  userId?: string;
  subscriptionStatus?: string;
  publicTrackingApiKey?: string | null;
  pglEndpoint?: string;
  turkonEndpoint?: string;
  marineTrafficApiKey?: string | null;
  vesselFinderApiKey?: string | null;
  aisHubApiKey?: string | null;
}

export function maskSecret(secret?: string | null): string {
  if (!secret) return '';
  const trimmed = secret.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

function decryptOrEmpty(value?: string | null): string | undefined {
  return value ? decryptSecret(value) : undefined;
}

function mergeWithDefaults(overrides: Partial<TrackingSettingsValues>): TrackingSettingsValues {
  return {
    supabaseUrl: overrides.supabaseUrl?.trim() || process.env.SUPABASE_TRACKING_URL?.trim() || DEFAULT_TRACKING_SETTINGS.supabaseUrl,
    anonKey: overrides.anonKey?.trim() || process.env.SUPABASE_TRACKING_ANON_KEY?.trim() || DEFAULT_TRACKING_SETTINGS.anonKey,
    accessToken: overrides.accessToken?.trim() || process.env.SUPABASE_TRACKING_ACCESS_TOKEN?.trim() || DEFAULT_TRACKING_SETTINGS.accessToken,
    refreshToken: overrides.refreshToken?.trim() || process.env.SUPABASE_TRACKING_REFRESH_TOKEN?.trim() || DEFAULT_TRACKING_SETTINGS.refreshToken,
    userId: overrides.userId?.trim() || process.env.SUPABASE_TRACKING_USER_ID?.trim() || DEFAULT_TRACKING_SETTINGS.userId,
    subscriptionStatus: overrides.subscriptionStatus?.trim() || process.env.SUBSCRIPTION_STATUS?.trim() || DEFAULT_TRACKING_SETTINGS.subscriptionStatus,
    publicTrackingApiKey: overrides.publicTrackingApiKey?.trim() || process.env.PUBLIC_TRACKING_API_KEY?.trim() || DEFAULT_TRACKING_SETTINGS.publicTrackingApiKey,
    pglEndpoint: overrides.pglEndpoint?.trim() || DEFAULT_TRACKING_SETTINGS.pglEndpoint,
    turkonEndpoint: overrides.turkonEndpoint?.trim() || DEFAULT_TRACKING_SETTINGS.turkonEndpoint,
    marineTrafficApiKey: overrides.marineTrafficApiKey?.trim() || process.env.NEXT_PUBLIC_MARINETRAFFIC_API_KEY?.trim() || DEFAULT_TRACKING_SETTINGS.marineTrafficApiKey,
    vesselFinderApiKey: overrides.vesselFinderApiKey?.trim() || process.env.NEXT_PUBLIC_VESSELFINDER_API_KEY?.trim() || DEFAULT_TRACKING_SETTINGS.vesselFinderApiKey,
    aisHubApiKey: overrides.aisHubApiKey?.trim() || process.env.NEXT_PUBLIC_AISHUB_API_KEY?.trim() || DEFAULT_TRACKING_SETTINGS.aisHubApiKey,
  };
}

function fromPersisted(persisted: PersistedTrackingSettings | undefined): Partial<TrackingSettingsValues> {
  if (!persisted) return {};
  return {
    supabaseUrl: persisted.supabaseUrl,
    anonKey: persisted.anonKey,
    accessToken: decryptOrEmpty(persisted.accessToken),
    refreshToken: decryptOrEmpty(persisted.refreshToken),
    userId: persisted.userId,
    subscriptionStatus: persisted.subscriptionStatus,
    publicTrackingApiKey: decryptOrEmpty(persisted.publicTrackingApiKey),
    pglEndpoint: persisted.pglEndpoint,
    turkonEndpoint: persisted.turkonEndpoint,
    marineTrafficApiKey: decryptOrEmpty(persisted.marineTrafficApiKey),
    vesselFinderApiKey: decryptOrEmpty(persisted.vesselFinderApiKey),
    aisHubApiKey: decryptOrEmpty(persisted.aisHubApiKey),
  };
}

function toPersisted(value: TrackingSettingsValues): PersistedTrackingSettings {
  return {
    supabaseUrl: value.supabaseUrl,
    anonKey: value.anonKey,
    accessToken: value.accessToken ? encryptSecret(value.accessToken) : null,
    refreshToken: value.refreshToken ? encryptSecret(value.refreshToken) : null,
    userId: value.userId,
    subscriptionStatus: value.subscriptionStatus,
    publicTrackingApiKey: value.publicTrackingApiKey ? encryptSecret(value.publicTrackingApiKey) : null,
    pglEndpoint: value.pglEndpoint,
    turkonEndpoint: value.turkonEndpoint,
    marineTrafficApiKey: value.marineTrafficApiKey ? encryptSecret(value.marineTrafficApiKey) : null,
    vesselFinderApiKey: value.vesselFinderApiKey ? encryptSecret(value.vesselFinderApiKey) : null,
    aisHubApiKey: value.aisHubApiKey ? encryptSecret(value.aisHubApiKey) : null,
  };
}

let legacyRead = false;

/**
 * Synchronous read of the effective tracking settings (cached or env defaults).
 * Call `hydrateTrackingSettings()` at the start of a request for DB freshness.
 */
export function getStoredTrackingSettings(): TrackingSettingsValues {
  const cached = getCachedSetting<PersistedTrackingSettings>(SETTING_KEY);
  if (cached) {
    return mergeWithDefaults(fromPersisted(cached));
  }

  if (!legacyRead) {
    legacyRead = true;
    try {
      const fs = require('fs') as typeof import('fs');
      const path = require('path') as typeof import('path');
      const legacyPath = path.join(process.cwd(), LEGACY_CONFIG_FILE);
      if (fs.existsSync(legacyPath)) {
        const parsed = JSON.parse(fs.readFileSync(legacyPath, 'utf-8')) as PersistedTrackingSettings;
        // Cache for this process; persists on next save/hydrate.
        require('./settings/settings-store').setCachedSetting(SETTING_KEY, parsed);
        return mergeWithDefaults(fromPersisted(parsed));
      }
    } catch {
      // Ignore — env defaults are safe.
    }
  }

  return mergeWithDefaults({});
}

/** Load tracking settings from the DB into the cache. */
export async function hydrateTrackingSettings(): Promise<TrackingSettingsValues> {
  const stored = await hydrateSetting<PersistedTrackingSettings>(SETTING_KEY);
  return mergeWithDefaults(fromPersisted(stored));
}

export async function saveStoredTrackingSettings(
  updates: Partial<TrackingSettingsValues>,
  updatedBy?: string | null,
): Promise<TrackingSettingsValues> {
  const current = getStoredTrackingSettings();
  const next: TrackingSettingsValues = { ...current, ...updates };
  await saveSetting(SETTING_KEY, toPersisted(next), updatedBy);
  return next;
}

/** Clear the in-memory cache (tests). */
export function clearTrackingSettingsCache(): void {
  clearCachedSetting(SETTING_KEY);
  legacyRead = false;
}
