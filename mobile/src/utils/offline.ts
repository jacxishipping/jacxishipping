import { AppState, Platform } from 'react-native';
import { API_URL } from '../api/client';
import * as secureStorage from './secureStorage';
import { createOfflineQueue } from './offlineQueue';
import type { QueuedRequest, QueueListener } from './offlineQueue';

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

// Queue logic lives in `offlineQueue.ts` (dependency-free for testing); this
// wires it to secure storage and the global fetch.
const offlineQueue = createOfflineQueue({
  storage: secureStorage,
  fetch: (url, init) => fetch(url, init),
});

export function enqueueRequest(req: Omit<QueuedRequest, 'id' | 'createdAt'>): Promise<void> {
  return offlineQueue.enqueueRequest(req);
}

export function getQueuedRequestCount(): Promise<number> {
  return offlineQueue.getQueuedRequestCount();
}

export function flushQueue(): Promise<void> {
  return offlineQueue.flushQueue();
}

/**
 * Subscribe to write-queue changes. The listener receives the current queued
 * request count after every enqueue and after each flush completes.
 */
export function subscribeQueue(listener: QueueListener): () => void {
  return offlineQueue.subscribeQueue(listener);
}
