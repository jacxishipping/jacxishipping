/**
 * Persistent write queue for mutations that failed due to connectivity.
 *
 * Intentionally free of React Native / Expo imports so it can be unit tested
 * in plain Node. `offline.ts` wires it to secure storage and the global fetch.
 *
 * Subscribers are notified with the current queue length whenever it may have
 * changed (after an enqueue and after a flush completes), so UI such as the
 * offline banner stays in sync without waiting for a connectivity transition.
 */

export type QueuedRequest = {
  id: string;
  baseURL: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  data?: unknown;
  createdAt: number;
};

export type QueueStorage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
};

export type QueueFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number }>;

export type QueueListener = (count: number) => void;

export type OfflineQueueOptions = {
  storage: QueueStorage;
  fetch: QueueFetch;
  storageKey?: string;
};

export type OfflineQueue = {
  enqueueRequest(req: Omit<QueuedRequest, 'id' | 'createdAt'>): Promise<void>;
  getQueuedRequestCount(): Promise<number>;
  flushQueue(): Promise<void>;
  subscribeQueue(listener: QueueListener): () => void;
};

export const DEFAULT_QUEUE_KEY = 'offline:queue';

export function createOfflineQueue({
  storage,
  fetch: fetchImpl,
  storageKey = DEFAULT_QUEUE_KEY,
}: OfflineQueueOptions): OfflineQueue {
  let queue: QueuedRequest[] = [];
  let queueLoaded = false;
  let flushing = false;
  const listeners = new Set<QueueListener>();

  function notify() {
    const count = queue.length;
    listeners.forEach((fn) => {
      try {
        fn(count);
      } catch {
        // Never let a listener break queue processing.
      }
    });
  }

  async function loadQueue(): Promise<void> {
    if (queueLoaded) return;
    queueLoaded = true;
    try {
      const raw = await storage.getItem(storageKey);
      queue = raw ? (JSON.parse(raw) as QueuedRequest[]) : [];
    } catch {
      queue = [];
    }
  }

  async function persistQueue(): Promise<void> {
    try {
      await storage.setItem(storageKey, JSON.stringify(queue));
    } catch {
      // Best-effort.
    }
  }

  async function enqueueRequest(req: Omit<QueuedRequest, 'id' | 'createdAt'>): Promise<void> {
    await loadQueue();
    queue.push({ ...req, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() });
    await persistQueue();
    notify();
  }

  async function getQueuedRequestCount(): Promise<number> {
    await loadQueue();
    return queue.length;
  }

  async function flushQueue(): Promise<void> {
    if (flushing) return;
    flushing = true;
    try {
      await loadQueue();
      if (queue.length === 0) return;

      const remaining: QueuedRequest[] = [];
      for (const item of queue) {
        try {
          // Axios may store request bodies pre-serialized as strings; avoid
          // double-encoding by passing strings through untouched.
          const body =
            item.data === undefined
              ? undefined
              : typeof item.data === 'string'
              ? item.data
              : JSON.stringify(item.data);
          const res = await fetchImpl(`${item.baseURL}${item.url}`, {
            method: item.method,
            headers: { 'Content-Type': 'application/json' },
            body,
          });
          // 4xx (except 429) means the payload is invalid — drop it rather than
          // retry forever. Transport failures & 5xx are retried next time.
          if (!res.ok && res.status >= 400 && res.status < 500 && res.status !== 429) {
            continue;
          }
          if (!res.ok) {
            remaining.push(item);
          }
        } catch {
          remaining.push(item);
        }
      }

      queue = remaining;
      await persistQueue();
    } finally {
      flushing = false;
      // Drain finished (fully or partially): let subscribers pick up the new count.
      notify();
    }
  }

  function subscribeQueue(listener: QueueListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return { enqueueRequest, getQueuedRequestCount, flushQueue, subscribeQueue };
}
