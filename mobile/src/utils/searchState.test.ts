import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  addRecentSearch,
  buildRecentSearch,
  hasActiveSearch,
  normalizeRecentSearches,
  normalizeSearchFilters,
  normalizeSearchState,
  type RecentSearch,
} from './searchState';

describe('searchState', () => {
  it('normalizes persisted filters and drops unsupported values', () => {
    assert.deepEqual(
      normalizeSearchFilters({
        query: '  ABC123  ',
        status: 'IN_TRANSIT',
        yardReceived: 'false',
        minPrice: ' 250 ',
        unexpected: 'ignored',
      }),
      {
        query: 'ABC123',
        status: 'IN_TRANSIT',
        workflowStage: undefined,
        yardReceived: undefined,
        dateFrom: undefined,
        dateTo: undefined,
        minPrice: '250',
        maxPrice: undefined,
      },
    );
  });

  it('normalizes a persisted search state object', () => {
    assert.deepEqual(normalizeSearchState({ query: ' VIN-1 ', filters: { status: 'DELIVERED' } }), {
      query: 'VIN-1',
      filters: {
        query: undefined,
        status: 'DELIVERED',
        workflowStage: undefined,
        yardReceived: undefined,
        dateFrom: undefined,
        dateTo: undefined,
        minPrice: undefined,
        maxPrice: undefined,
      },
    });
  });

  it('detects active searches', () => {
    assert.equal(hasActiveSearch({}), false);
    assert.equal(hasActiveSearch({ query: '   ' }), false);
    assert.equal(hasActiveSearch({ yardReceived: 'true' }), true);
  });

  it('builds a readable recent search and deduplicates by signature', () => {
    const first = buildRecentSearch('ABC', { status: 'IN_TRANSIT' }, new Date('2026-01-01T00:00:00.000Z'));
    assert.ok(first);
    assert.equal(first.label, 'ABC · In Transit');

    const duplicate = buildRecentSearch(' abc ', { status: 'IN_TRANSIT' }, new Date('2026-01-02T00:00:00.000Z'));
    assert.ok(duplicate);

    const items = addRecentSearch([first], duplicate);
    assert.equal(items.length, 1);
    assert.equal(items[0].createdAt, '2026-01-02T00:00:00.000Z');
  });

  it('caps recent searches and keeps the newest first', () => {
    let items: RecentSearch[] = [];
    for (let index = 0; index < 12; index += 1) {
      const entry = buildRecentSearch(`query-${index}`, {});
      assert.ok(entry);
      items = addRecentSearch(items, entry, 5);
    }

    assert.equal(items.length, 5);
    assert.equal(items[0].query, 'query-11');
    assert.equal(items[4].query, 'query-7');
  });

  it('drops malformed recent-search entries', () => {
    const valid = buildRecentSearch('ABC', {});
    assert.ok(valid);

    const normalized = normalizeRecentSearches([null, 'bad', { query: '   ' }, valid, valid]);
    assert.equal(normalized.length, 1);
    assert.equal(normalized[0].query, 'ABC');
  });
});
