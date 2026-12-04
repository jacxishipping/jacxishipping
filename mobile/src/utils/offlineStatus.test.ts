import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { watchOfflineStatus } from './offlineStatus';
import type { OfflineStatusSources } from './offlineStatus';

/** Let pending promise callbacks run. */
function flushPromises(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function createFakeSources(initialOnline = true) {
  const connectivityListeners = new Set<(online: boolean) => void>();
  const queueListeners = new Set<(count: number) => void>();
  let storedCount = 0;
  let pendingLookup: Deferred<number> | null = null;

  const sources: OfflineStatusSources = {
    subscribeConnectivity: (listener) => {
      connectivityListeners.add(listener);
      // Mirrors utils/offline: the current state is emitted on subscribe.
      listener(initialOnline);
      return () => {
        connectivityListeners.delete(listener);
      };
    },
    subscribeQueue: (listener) => {
      queueListeners.add(listener);
      return () => {
        queueListeners.delete(listener);
      };
    },
    getQueuedRequestCount: mock.fn(() => (pendingLookup ? pendingLookup.promise : Promise.resolve(storedCount))),
  };

  return {
    sources,
    connectivityListeners,
    queueListeners,
    setStoredCount(count: number) {
      storedCount = count;
    },
    /** Make subsequent count lookups hang until the returned deferred resolves. */
    holdLookups() {
      pendingLookup = deferred<number>();
      return pendingLookup;
    },
    releaseLookups() {
      pendingLookup = null;
    },
    emitConnectivity(online: boolean) {
      connectivityListeners.forEach((fn) => fn(online));
    },
    emitQueue(count: number) {
      storedCount = count;
      queueListeners.forEach((fn) => fn(count));
    },
  };
}

function createHandlers() {
  return {
    onOnlineChange: mock.fn((_online: boolean) => undefined),
    onQueuedChange: mock.fn((_count: number) => undefined),
  };
}

function lastArg<T>(fn: { mock: { calls: { arguments: unknown[] }[] } }): T | undefined {
  const calls = fn.mock.calls;
  return calls.length ? (calls[calls.length - 1].arguments[0] as T) : undefined;
}

describe('watchOfflineStatus', () => {
  it('loads the initial queued count and connectivity state on mount', async () => {
    const fake = createFakeSources(false);
    fake.setStoredCount(3);
    const handlers = createHandlers();

    watchOfflineStatus(fake.sources, handlers);
    await flushPromises();

    assert.strictEqual(lastArg<boolean>(handlers.onOnlineChange), false);
    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 3);
  });

  it('updates the queued count on enqueue without a connectivity transition', async () => {
    const fake = createFakeSources(false);
    const handlers = createHandlers();

    watchOfflineStatus(fake.sources, handlers);
    await flushPromises();
    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 0);
    const onlineCallsBefore = handlers.onOnlineChange.mock.calls.length;

    fake.emitQueue(1);
    fake.emitQueue(2);

    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 2);
    assert.strictEqual(handlers.onOnlineChange.mock.calls.length, onlineCallsBefore);
  });

  it('updates the queued count when a queue drain completes while online', async () => {
    const fake = createFakeSources(true);
    fake.setStoredCount(2);
    const handlers = createHandlers();

    watchOfflineStatus(fake.sources, handlers);
    await flushPromises();
    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 2);

    // Flush completes (e.g. triggered on app start) with no connectivity change.
    fake.emitQueue(0);

    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 0);
  });

  it('refreshes the queued count on connectivity changes', async () => {
    const fake = createFakeSources(true);
    const handlers = createHandlers();

    watchOfflineStatus(fake.sources, handlers);
    await flushPromises();

    fake.setStoredCount(4);
    fake.emitConnectivity(false);
    await flushPromises();

    assert.strictEqual(lastArg<boolean>(handlers.onOnlineChange), false);
    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 4);
  });

  it('ignores a stale count lookup that resolves after a newer queue event', async () => {
    const fake = createFakeSources(true);
    const handlers = createHandlers();
    const lookup = fake.holdLookups();

    watchOfflineStatus(fake.sources, handlers);
    fake.releaseLookups();

    // Queue drains to 0 while the initial lookup is still in flight.
    fake.emitQueue(0);
    lookup.resolve(5);
    await flushPromises();

    assert.deepStrictEqual(
      handlers.onQueuedChange.mock.calls.map((call) => call.arguments[0]),
      [0],
    );
  });

  it('ignores count lookup failures', async () => {
    const fake = createFakeSources(true);
    fake.sources.getQueuedRequestCount = () => Promise.reject(new Error('storage unavailable'));
    const handlers = createHandlers();

    watchOfflineStatus(fake.sources, handlers);
    await flushPromises();

    assert.strictEqual(handlers.onQueuedChange.mock.calls.length, 0);

    fake.emitQueue(1);
    assert.strictEqual(lastArg<number>(handlers.onQueuedChange), 1);
  });

  it('unsubscribes from all sources and drops in-flight lookups on cleanup', async () => {
    const fake = createFakeSources(true);
    const handlers = createHandlers();
    const lookup = fake.holdLookups();

    const cleanup = watchOfflineStatus(fake.sources, handlers);
    assert.strictEqual(fake.connectivityListeners.size, 1);
    assert.strictEqual(fake.queueListeners.size, 1);

    cleanup();
    lookup.resolve(7);
    await flushPromises();

    assert.strictEqual(fake.connectivityListeners.size, 0);
    assert.strictEqual(fake.queueListeners.size, 0);
    assert.strictEqual(handlers.onQueuedChange.mock.calls.length, 0);
  });
});
