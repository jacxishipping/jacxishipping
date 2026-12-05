import { describe, it, mock } from 'node:test';
import assert from 'node:assert';
import { createOfflineQueue, DEFAULT_QUEUE_KEY } from './offlineQueue';
import type { QueueFetch, QueueStorage } from './offlineQueue';

function createMemoryStorage(initial: Record<string, string> = {}): QueueStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    async getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
  };
}

function okFetch(): QueueFetch {
  return async () => ({ ok: true, status: 200 });
}

const sampleRequest = {
  baseURL: 'https://api.example.com',
  method: 'POST' as const,
  url: '/api/shipments',
  data: { vin: '1HGCM82633A004352' },
};

describe('createOfflineQueue', () => {
  it('notifies subscribers with the new count after each enqueue', async () => {
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: okFetch() });
    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    await queue.enqueueRequest(sampleRequest);
    await queue.enqueueRequest({ ...sampleRequest, method: 'DELETE', url: '/api/shipments/1' });

    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [1, 2],
    );
    assert.strictEqual(await queue.getQueuedRequestCount(), 2);
  });

  it('persists enqueued requests before notifying subscribers', async () => {
    const storage = createMemoryStorage();
    const queue = createOfflineQueue({ storage, fetch: okFetch() });
    const persistedLengths: number[] = [];
    queue.subscribeQueue(() => {
      const raw = storage.data.get(DEFAULT_QUEUE_KEY) ?? '[]';
      persistedLengths.push((JSON.parse(raw) as unknown[]).length);
    });

    await queue.enqueueRequest(sampleRequest);

    assert.deepStrictEqual(persistedLengths, [1]);
  });

  it('notifies subscribers with 0 once a flush drains the queue', async () => {
    const fetchMock = mock.fn<QueueFetch>(async () => ({ ok: true, status: 200 }));
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: fetchMock });
    await queue.enqueueRequest(sampleRequest);
    await queue.enqueueRequest(sampleRequest);

    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    await queue.flushQueue();

    assert.strictEqual(fetchMock.mock.calls.length, 2);
    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [0],
    );
    assert.strictEqual(await queue.getQueuedRequestCount(), 0);
  });

  it('notifies subscribers with the remaining count after a partial flush', async () => {
    const statuses = [200, 503, 422];
    const fetchMock = mock.fn<QueueFetch>(async () => {
      const status = statuses.shift() ?? 200;
      return { ok: status >= 200 && status < 300, status };
    });
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: fetchMock });
    await queue.enqueueRequest(sampleRequest);
    await queue.enqueueRequest(sampleRequest);
    await queue.enqueueRequest(sampleRequest);

    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    await queue.flushQueue();

    // 200 succeeds, 503 is retried later, 422 is dropped as invalid.
    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [1],
    );
  });

  it('notifies subscribers when a flush fails on transport errors', async () => {
    const fetchMock = mock.fn<QueueFetch>(async () => {
      throw new Error('Network request failed');
    });
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: fetchMock });
    await queue.enqueueRequest(sampleRequest);

    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    await queue.flushQueue();

    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [1],
    );
  });

  it('reports the persisted count from storage to subscribers after flush', async () => {
    const storage = createMemoryStorage({
      [DEFAULT_QUEUE_KEY]: JSON.stringify([
        { ...sampleRequest, id: 'a', createdAt: 1 },
        { ...sampleRequest, id: 'b', createdAt: 2 },
      ]),
    });
    const queue = createOfflineQueue({
      storage,
      fetch: async () => ({ ok: false, status: 500 }),
    });
    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    assert.strictEqual(await queue.getQueuedRequestCount(), 2);
    await queue.flushQueue();

    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [2],
    );
  });

  it('stops notifying after unsubscribe', async () => {
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: okFetch() });
    const listener = mock.fn((_count: number) => undefined);
    const unsubscribe = queue.subscribeQueue(listener);

    await queue.enqueueRequest(sampleRequest);
    unsubscribe();
    await queue.enqueueRequest(sampleRequest);
    await queue.flushQueue();

    assert.strictEqual(listener.mock.calls.length, 1);
  });

  it('keeps notifying other subscribers when one listener throws', async () => {
    const queue = createOfflineQueue({ storage: createMemoryStorage(), fetch: okFetch() });
    queue.subscribeQueue(() => {
      throw new Error('listener failure');
    });
    const listener = mock.fn((_count: number) => undefined);
    queue.subscribeQueue(listener);

    await queue.enqueueRequest(sampleRequest);

    assert.deepStrictEqual(
      listener.mock.calls.map((call) => call.arguments[0]),
      [1],
    );
  });
});
