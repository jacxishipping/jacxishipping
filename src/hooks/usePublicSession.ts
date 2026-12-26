'use client';

import { useQuery } from '@tanstack/react-query';

async function fetchPublicSession(): Promise<boolean> {
  const res = await fetch('/api/auth/session');
  if (!res.ok) return false;
  const data = (await res.json()) as { user?: unknown } | null;
  return Boolean(data?.user);
}

/**
 * Shared public session lookup deduplicated across Header, ContactSection, and
 * any other public landing components via React Query.
 */
export function usePublicSession(isAuthenticatedProp?: boolean): boolean {
  const { data } = useQuery({
    queryKey: ['public-auth-session'],
    queryFn: fetchPublicSession,
    enabled: isAuthenticatedProp === undefined,
    staleTime: 60 * 1000,
    retry: false,
  });

  return isAuthenticatedProp ?? Boolean(data);
}
