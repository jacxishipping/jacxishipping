const RELOAD_GUARD_KEY = 'jacxi.chunk-reload-at';
const RELOAD_COOLDOWN_MS = 30_000;

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return (
    String(name) === 'ChunkLoadError' ||
    /Loading chunk [\w-]+ failed|ChunkLoadError/i.test(String(message))
  );
}

/**
 * A failed chunk usually means the open document is from an older deployment
 * than the assets now served (after a redeploy). One guarded reload pulls the
 * fresh HTML; the sessionStorage timestamp prevents a reload loop when the
 * deployment itself is broken.
 *
 * Returns true when a reload was triggered.
 */
export function recoverFromChunkError(error: unknown): boolean {
  if (!isChunkLoadError(error) || typeof window === 'undefined') return false;

  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || 0);
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) return false;
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // Storage unavailable: fall through to a single best-effort reload.
  }

  window.location.reload();
  return true;
}
