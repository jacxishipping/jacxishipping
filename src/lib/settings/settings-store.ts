import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';

/**
 * DB-backed runtime settings store.
 *
 * Runtime-mutable configuration (automation toggles, tracking API credentials,
 * site branding) must NOT be written to the local filesystem at request time:
 * on serverless and read-only container filesystems those writes throw or are
 * silently dropped, so settings changes never persist (or the request 500s).
 *
 * This store keeps a synchronous in-memory cache so existing call sites that
 * read settings synchronously keep working, while `hydrate*` loads the latest
 * value from the DB at the start of a request and `save` writes through.
 */

const memory = new Map<string, unknown>();

export function getCachedSetting<T>(key: string): T | undefined {
  return memory.get(key) as T | undefined;
}

export function setCachedSetting<T>(key: string, value: T): void {
  memory.set(key, value);
}

export function clearCachedSetting(key: string): void {
  memory.delete(key);
}

/** Load a setting from the DB into the cache and return it (or undefined). */
export async function hydrateSetting<T>(key: string): Promise<T | undefined> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key } });
    if (!row) {
      memory.delete(key);
      return undefined;
    }
    const value = row.value as T;
    memory.set(key, value);
    return value;
  } catch (error) {
    // DB unavailable: fall back to whatever is cached (or undefined).
    console.warn(`hydrateSetting(${key}) failed:`, error);
    return getCachedSetting<T>(key);
  }
}

/** Persist a setting to the DB and update the cache. */
export async function saveSetting<T>(
  key: string,
  value: T,
  updatedBy?: string | null,
): Promise<T> {
  memory.set(key, value);
  try {
    await prisma.appSetting.upsert({
      where: { key },
      update: { value: value as unknown as Prisma.InputJsonValue, updatedBy: updatedBy ?? null },
      create: { key, value: value as unknown as Prisma.InputJsonValue, updatedBy: updatedBy ?? null },
    });
  } catch (error) {
    // Non-fatal: the in-memory cache still reflects the change for this process.
    console.error(`saveSetting(${key}) failed to persist to DB:`, error);
  }
  return value;
}

/** Delete a setting from the DB and the cache. */
export async function deleteSetting(key: string): Promise<void> {
  memory.delete(key);
  try {
    await prisma.appSetting.delete({ where: { key } });
  } catch {
    // Ignore missing rows / DB errors — cache is already cleared.
  }
}
