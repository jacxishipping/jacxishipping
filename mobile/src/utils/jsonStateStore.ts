export interface JsonStateStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  deleteItem(key: string): Promise<void>;
}

export interface JsonStateStore {
  load<T extends object>(key: string, fallback: T): Promise<T>;
  save(key: string, value: unknown): Promise<void>;
}

/**
 * Persists small JSON blobs and always resolves to a usable object. Corrupt or
 * non-object values are cleared and replaced with the caller's fallback so a
 * bad write can never crash a screen on startup.
 */
export function createJsonStateStore(storage: JsonStateStorage): JsonStateStore {
  return {
    async load<T extends object>(key: string, fallback: T): Promise<T> {
      try {
        const stored = await storage.getItem(key);
        if (!stored) {
          return fallback;
        }

        const parsed: unknown = JSON.parse(stored);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          await storage.deleteItem(key);
          return fallback;
        }

        return { ...fallback, ...(parsed as Partial<T>) };
      } catch {
        try {
          await storage.deleteItem(key);
        } catch {
          // Best-effort cleanup: an unreadable value must not block startup.
        }
        return fallback;
      }
    },

    async save(key: string, value: unknown): Promise<void> {
      await storage.setItem(key, JSON.stringify(value));
    },
  };
}
