import * as secureStorage from './secureStorage';
import { createJsonStateStore } from './jsonStateStore';
import {
  normalizeRecentSearches,
  normalizeSearchState,
  type PersistedSearchState,
  type RecentSearch,
} from './searchState';

const SEARCH_STATE_KEY = 'mobile_search_state';
const RECENT_SEARCHES_KEY = 'mobile_recent_searches';

const defaultSearchState: PersistedSearchState = {
  query: '',
  filters: {},
};

const defaultRecentSearchState: { items: RecentSearch[] } = {
  items: [],
};

const jsonState = createJsonStateStore(secureStorage);

export async function loadSearchState(): Promise<PersistedSearchState> {
  return normalizeSearchState(await jsonState.load(SEARCH_STATE_KEY, defaultSearchState));
}

export async function saveSearchState(value: PersistedSearchState): Promise<void> {
  await jsonState.save(SEARCH_STATE_KEY, normalizeSearchState(value));
}

export async function loadRecentSearches(): Promise<RecentSearch[]> {
  const stored = await jsonState.load(RECENT_SEARCHES_KEY, defaultRecentSearchState);
  return normalizeRecentSearches(stored.items);
}

export async function saveRecentSearches(items: RecentSearch[]): Promise<void> {
  await jsonState.save(RECENT_SEARCHES_KEY, { items: normalizeRecentSearches(items) });
}
