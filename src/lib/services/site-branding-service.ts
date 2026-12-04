import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { put } from '@vercel/blob';
import { DEFAULT_SITE_BRANDING, type SiteBrandingConfig } from '@/lib/site-branding';
import { getCachedSetting, hydrateSetting, saveSetting } from '@/lib/settings/settings-store';

const BRANDING_FILE_NAME = 'site-branding.json';
const UPLOAD_DIR_REL = 'uploads/branding';
const SETTING_KEY = 'site-branding';

function getPublicDir(): string {
  return join(process.cwd(), 'public');
}

function normalizeBranding(parsed: Partial<SiteBrandingConfig> | undefined): SiteBrandingConfig {
  if (!parsed) return { ...DEFAULT_SITE_BRANDING };
  return {
    companyName: parsed.companyName?.trim() || DEFAULT_SITE_BRANDING.companyName,
    companyTagline: parsed.companyTagline?.trim() || DEFAULT_SITE_BRANDING.companyTagline,
    logoUrl: parsed.logoUrl?.trim() || DEFAULT_SITE_BRANDING.logoUrl,
    headerLogoUrl: parsed.headerLogoUrl?.trim() || parsed.logoUrl?.trim() || DEFAULT_SITE_BRANDING.headerLogoUrl,
    faviconUrl: parsed.faviconUrl?.trim() || DEFAULT_SITE_BRANDING.faviconUrl,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
  };
}

/**
 * Reads the active site branding from the DB (AppSetting). Falls back to the
 * legacy on-disk JSON (one-time migration) and finally to defaults.
 *
 * Branding config used to be written to `public/site-branding.json` at request
 * time, which fails on serverless/read-only filesystems; it now lives in the DB
 * and is cached in memory.
 */
export async function getStoredSiteBranding(): Promise<SiteBrandingConfig> {
  try {
    const stored = await hydrateSetting<Partial<SiteBrandingConfig>>(SETTING_KEY);
    if (stored) {
      return normalizeBranding(stored);
    }

    // One-time legacy migration from the bundled JSON file.
    const legacyPath = join(getPublicDir(), BRANDING_FILE_NAME);
    if (existsSync(legacyPath)) {
      try {
        const data = await readFile(legacyPath, 'utf-8');
        const parsed = JSON.parse(data) as Partial<SiteBrandingConfig>;
        const migrated = normalizeBranding(parsed);
        // Persist so subsequent reads come from the DB.
        await saveSetting(SETTING_KEY, migrated);
        return migrated;
      } catch (migrationError) {
        console.warn('Failed to migrate legacy site branding file:', migrationError);
      }
    }

    return { ...DEFAULT_SITE_BRANDING };
  } catch (error) {
    console.error('Error reading site branding configuration:', error);
    // Return cached value if the DB is momentarily unavailable.
    const cached = getCachedSetting<SiteBrandingConfig>(SETTING_KEY);
    return cached ? normalizeBranding(cached) : { ...DEFAULT_SITE_BRANDING };
  }
}

/**
 * Persists the site branding configuration to the DB (AppSetting).
 */
export async function saveStoredSiteBranding(
  updates: Partial<SiteBrandingConfig>
): Promise<SiteBrandingConfig> {
  const current = await getStoredSiteBranding();

  const nextConfig: SiteBrandingConfig = {
    companyName: updates.companyName !== undefined ? updates.companyName.trim() : current.companyName,
    companyTagline: updates.companyTagline !== undefined ? updates.companyTagline.trim() : current.companyTagline,
    logoUrl: updates.logoUrl !== undefined && updates.logoUrl.trim().length > 0 ? updates.logoUrl.trim() : current.logoUrl,
    headerLogoUrl: updates.headerLogoUrl !== undefined && updates.headerLogoUrl.trim().length > 0
      ? updates.headerLogoUrl.trim()
      : (updates.logoUrl ? updates.logoUrl.trim() : current.headerLogoUrl),
    faviconUrl: updates.faviconUrl !== undefined && updates.faviconUrl.trim().length > 0 ? updates.faviconUrl.trim() : current.faviconUrl,
    updatedAt: new Date().toISOString(),
  };

  await saveSetting(SETTING_KEY, nextConfig);
  return nextConfig;
}

/**
 * Resets site branding to original default JACXI assets.
 */
export async function resetStoredSiteBranding(): Promise<SiteBrandingConfig> {
  const resetConfig: SiteBrandingConfig = {
    ...DEFAULT_SITE_BRANDING,
    updatedAt: new Date().toISOString(),
  };

  await saveSetting(SETTING_KEY, resetConfig);
  return resetConfig;
}

/**
 * Saves an uploaded logo file. Prefers Vercel Blob; falls back to local
 * filesystem storage (acceptable — this is a binary asset, not request-time
 * config). Returns the public URL.
 */
export async function saveBrandLogoUpload(
  file: File
): Promise<{ url: string; filename: string }> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const extension = file.type === 'image/png'
    ? 'png'
    : file.type === 'image/webp'
    ? 'webp'
    : file.type === 'image/svg+xml'
    ? 'svg'
    : 'jpg';

  const sanitizedBaseName = file.name?.replace(/\s+/g, '-').replace(/[^a-zA-Z0-9.\-_]/g, '') || `logo.${extension}`;
  const uniqueName = `brand-logo-${Date.now()}-${randomUUID().slice(0, 8)}-${sanitizedBaseName}`;

  // 1. Vercel Blob storage if configured.
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (blobToken) {
    try {
      const blob = await put(`branding/${uniqueName}`, file, {
        access: 'public',
        token: blobToken,
        contentType: file.type,
      });

      return {
        url: blob.url,
        filename: blob.pathname,
      };
    } catch (blobError) {
      console.warn('Vercel Blob upload failed, falling back to local filesystem storage:', blobError);
    }
  }

  // 2. Local public filesystem storage.
  const uploadDir = join(getPublicDir(), UPLOAD_DIR_REL);
  if (!existsSync(uploadDir)) {
    await mkdir(uploadDir, { recursive: true });
  }

  const localFilePath = join(uploadDir, uniqueName);
  await writeFile(localFilePath, buffer);

  const publicUrl = `/${UPLOAD_DIR_REL}/${uniqueName}`;
  return {
    url: publicUrl,
    filename: uniqueName,
  };
}
