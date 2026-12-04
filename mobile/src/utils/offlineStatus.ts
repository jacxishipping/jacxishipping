/**
 * Wires connectivity and write-queue sources into UI state setters for the
 * offline banner. Kept free of React Native imports (sources are injected) so
 * it can be unit tested in plain Node.
 */

export type OfflineStatusSources = {
  subscribeConnectivity: (listener: (online: boolean) => void) => () => void;
  subscribeQueue: (listener: (count: number) => void) => () => void;
  getQueuedRequestCount: () => Promise<number>;
};

export type OfflineStatusHandlers = {
  onOnlineChange: (online: boolean) => void;
  onQueuedChange: (count: number) => void;
};

/**
 * Keeps the `onOnlineChange` / `onQueuedChange` handlers in sync with
 * connectivity and the queued request count. The count is refreshed on mount,
 * on connectivity changes, and whenever the queue reports a change (enqueue /
 * flush complete), so it never goes stale while connectivity stays the same.
 *
 * Returns a cleanup function that unsubscribes from all sources and ignores
 * any count lookups still in flight.
 */
export function watchOfflineStatus(
  sources: OfflineStatusSources,
  handlers: OfflineStatusHandlers,
): () => void {
  let active = true;
  // Bumped on every pushed queue event so an older async count lookup that
  // resolves afterwards cannot overwrite the fresher pushed value.
  let queueVersion = 0;

  const refreshQueued = () => {
    const startedAt = queueVersion;
    void sources
      .getQueuedRequestCount()
      .then((count) => {
        if (active && startedAt === queueVersion) handlers.onQueuedChange(count);
      })
      .catch(() => undefined);
  };

  const unsubscribeConnectivity = sources.subscribeConnectivity((next) => {
    if (!active) return;
    handlers.onOnlineChange(next);
    refreshQueued();
  });

  const unsubscribeQueue = sources.subscribeQueue((count) => {
    if (!active) return;
    queueVersion += 1;
    handlers.onQueuedChange(count);
  });

  refreshQueued();

  return () => {
    active = false;
    unsubscribeConnectivity();
    unsubscribeQueue();
  };
}
