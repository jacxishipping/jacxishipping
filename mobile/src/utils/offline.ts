import { AppState, Platform } from 'react-native';
import { API_URL } from '../api/client';
import * as secureStorage from './secureStorage';

/**
 * Lightweight offline support without extra native dependencies.
 *
 * - Connectivity: a cached "online" flag driven by AppState changes plus a
 *   cheap HEAD probe against the API. Listeners are notified on transitions.
 * - Read cache: GET responses are persisted so screens can show last-known data
 *   while offline.
 * - Write queue: failed mutations (due to connectivity) are queued and flushed
 *   when the device comes back online.
 */

type ConnectivityListener = (online: boolean) => void;

let online = true;
const listeners = new Set<ConnectivityListener>();

function setOnline(next: boolean) {
  if (online === next) return;
  online = next;
  listeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      // Never let a listener break connectivity tracking.
    }
  });
  if (next) void flushQueue();
}

export function isOnline(): boolean {
  return online;
}

export function subscribeConnectivity(listener: ConnectivityListener): () => void {
  listeners.add(listener);
  listener(online);
  return () => listeners.delete(listener);
}

async function probe(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${API_URL}/api/auth/me`, {
      method: 'HEAD',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    // Any HTTP response (even 401) means the network is reachable.
    return res.status > 0;
  } catch {
    return false;
  }
}

let initialized = false;
export function initConnectivity(): void {
  if (initialized) return;
  initialized = true;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => setOnline(true));
      window.addEventListener('offline', () => setOnline(false));
    }
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    return;
  }

  // Native: probe when the app returns to the foreground and periodically.
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void probe().then(setOnline);
  });
  void probe().then(setOnline);
  setInterval(() => {
    void probe().then(setOnline);
  }, 30_000);
}

// ---------------------------------------------------------------------------
// Read cache
// ---------------------------------------------------------------------------

const CACHE_PREFIX = 'cache:';

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await secureStorage.getItem(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeCache<T>(key: string, value: T): Promise<void> {
  try {
    await secureStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Cache writes are best-effort.
  }
}

// ---------------------------------------------------------------------------
// Write queue
// ---------------------------------------------------------------------------

type QueuedRequest = {
  id: string;
  baseURL: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  data?: unknown;
  createdAt: number;
};

const QUEUE_KEY = 'offline:queue';
let queue: QueuedRequest[] = [];
let queueLoaded = false;

async function loadQueue(): Promise<void> {
  if (queueLoaded) return;
  queueLoaded = true;
  try {
    const raw = await secureStorage.getItem(QUEUE_KEY);
    queue = raw ? (JSON.parse(raw) as QueuedRequest[]) : [];
  } catch {
    queue = [];
  }
}

async function persistQueue(): Promise<void> {
  try {
    await secureStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Best-effort.
  }
}

export async function enqueueRequest(
  req: Omit<QueuedRequest, 'id' | 'createdAt'>,
): Promise<void> {
  await loadQueue();
  queue.push({ ...req, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: Date.now() });
  await persistQueue();
}

export async function getQueuedRequestCount(): Promise<number> {
  await loadQueue();
  return queue.length;
}

let flushing = false;
export async function flushQueue(): Promise<void> {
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
        const res = await fetch(`${item.baseURL}${item.url}`, {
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
  }
}
