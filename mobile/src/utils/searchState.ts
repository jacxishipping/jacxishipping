import type { MobileShipmentSearchFilters } from '../api/search';

export const MAX_RECENT_SEARCHES = 8;

export interface PersistedSearchState {
  query: string;
  filters: MobileShipmentSearchFilters;
}

export interface RecentSearch {
  id: string;
  label: string;
  query: string;
  filters: MobileShipmentSearchFilters;
  createdAt: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

export function normalizeSearchFilters(value: unknown): MobileShipmentSearchFilters {
  const record = asRecord(value);

  return {
    query: cleanString(record.query),
    status: cleanString(record.status),
    workflowStage: cleanString(record.workflowStage),
    yardReceived: record.yardReceived === 'true' ? 'true' : undefined,
    dateFrom: cleanString(record.dateFrom),
    dateTo: cleanString(record.dateTo),
    minPrice: cleanString(record.minPrice),
    maxPrice: cleanString(record.maxPrice),
  };
}

export function normalizeSearchState(value: unknown): PersistedSearchState {
  const record = asRecord(value);

  return {
    query: cleanString(record.query) ?? '',
    filters: { ...normalizeSearchFilters(record.filters), query: undefined },
  };
}

export function hasActiveSearch(filters: MobileShipmentSearchFilters): boolean {
  return Object.values(normalizeSearchFilters(filters)).some(Boolean);
}

function humanizeToken(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function createSearchSignature(query: string, filters: MobileShipmentSearchFilters): string {
  const normalizedFilters = normalizeSearchFilters(filters);
  const entries = Object.entries(normalizedFilters)
    .filter(([, value]) => Boolean(value))
    .sort(([left], [right]) => left.localeCompare(right));

  return JSON.stringify([query.trim().toLowerCase(), entries]);
}

export function buildRecentSearch(
  query: string,
  filters: MobileShipmentSearchFilters,
  createdAt: Date = new Date(),
): RecentSearch | null {
  const normalizedFilters = { ...normalizeSearchFilters(filters), query: undefined };
  const normalizedQuery = query.trim();

  if (!normalizedQuery && !hasActiveSearch(normalizedFilters)) {
    return null;
  }

  const labelParts: string[] = [];
  if (normalizedQuery) labelParts.push(normalizedQuery);
  if (normalizedFilters.status) labelParts.push(humanizeToken(normalizedFilters.status));
  if (normalizedFilters.workflowStage) labelParts.push(humanizeToken(normalizedFilters.workflowStage));
  if (normalizedFilters.yardReceived) labelParts.push('Yard received');
  if (normalizedFilters.dateFrom || normalizedFilters.dateTo) labelParts.push('Date range');
  if (normalizedFilters.minPrice || normalizedFilters.maxPrice) labelParts.push('Price range');

  return {
    id: createSearchSignature(normalizedQuery, normalizedFilters),
    label: labelParts.slice(0, 3).join(' · ') || 'Filtered search',
    query: normalizedQuery,
    filters: normalizedFilters,
    createdAt: createdAt.toISOString(),
  };
}

export function normalizeRecentSearches(value: unknown, max = MAX_RECENT_SEARCHES): RecentSearch[] {
  if (!Array.isArray(value)) return [];

  const normalized: RecentSearch[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    const record = asRecord(item);
    const query = cleanString(record.query) ?? '';
    const filters = normalizeSearchFilters(record.filters);
    const fallback = buildRecentSearch(query, filters);
    if (!fallback) continue;

    const id = cleanString(record.id) ?? fallback.id;
    if (seen.has(id)) continue;

    const label = cleanString(record.label) ?? fallback.label;
    const createdAt = cleanString(record.createdAt) && !Number.isNaN(Date.parse(String(record.createdAt)))
      ? String(record.createdAt)
      : fallback.createdAt;

    seen.add(id);
    normalized.push({ id, label, query, filters, createdAt });
  }

  return normalized.slice(0, max);
}

export function addRecentSearch(
  items: RecentSearch[],
  entry: RecentSearch,
  max = MAX_RECENT_SEARCHES,
): RecentSearch[] {
  const existing = normalizeRecentSearches(items, max);
  return [entry, ...existing.filter((item) => item.id !== entry.id)].slice(0, max);
}
