import { describe, it } from 'node:test';
import assert from 'node:assert';
import { createJsonStateStore } from './jsonStateStore';
import type { JsonStateStorage } from './jsonStateStore';

function createMemoryStorage(initial: Record<string, string> = {}): JsonStateStorage & {
  data: Map<string, string>;
  deleted: string[];
} {
  const data = new Map(Object.entries(initial));
  const deleted: string[] = [];
  return {
    data,
    deleted,
    async getItem(key) {
      return data.has(key) ? (data.get(key) as string) : null;
    },
    async setItem(key, value) {
      data.set(key, value);
    },
    async deleteItem(key) {
      deleted.push(key);
      data.delete(key);
    },
  };
}

const fallback = {
  reportType: 'summary' as const,
  startDate: '',
  endDate: '',
  filterUserId: null,
};

describe('createJsonStateStore', () => {
  it('returns the fallback when nothing is stored', async () => {
    const store = createJsonStateStore(createMemoryStorage());
    assert.deepEqual(await store.load('filters', fallback), fallback);
  });

  it('merges a stored partial object over the fallback', async () => {
    const storage = createMemoryStorage({
      filters: JSON.stringify({ startDate: '2026-01-01', filterUserId: 'user-1' }),
    });
    const store = createJsonStateStore(storage);

    assert.deepEqual(await store.load('filters', fallback), {
      ...fallback,
      startDate: '2026-01-01',
      filterUserId: 'user-1',
    });
  });

  it('round-trips saved values as JSON', async () => {
    const storage = createMemoryStorage();
    const store = createJsonStateStore(storage);
    const value = { ...fallback, endDate: '2026-02-01' };

    await store.save('filters', value);

    assert.deepEqual(JSON.parse(storage.data.get('filters') as string), value);
    assert.deepEqual(await store.load('filters', fallback), value);
  });

  it('clears malformed JSON and returns the fallback', async () => {
    const storage = createMemoryStorage({ filters: '{not-json' });
    const store = createJsonStateStore(storage);

    assert.deepEqual(await store.load('filters', fallback), fallback);
    assert.deepEqual(storage.deleted, ['filters']);
    assert.equal(storage.data.has('filters'), false);
  });

  it('rejects non-object JSON instead of spreading it into the result', async () => {
    for (const stored of ['null', '42', '"text"', '[1,2]']) {
      const storage = createMemoryStorage({ filters: stored });
      const store = createJsonStateStore(storage);

      assert.deepEqual(await store.load('filters', fallback), fallback, stored);
      assert.deepEqual(storage.deleted, ['filters'], stored);
    }
  });

  it('still returns the fallback when cleanup of a corrupt value fails', async () => {
    const storage = createMemoryStorage({ filters: '{not-json' });
    storage.deleteItem = async () => {
      throw new Error('storage unavailable');
    };
    const store = createJsonStateStore(storage);

    assert.deepEqual(await store.load('filters', fallback), fallback);
  });
});
