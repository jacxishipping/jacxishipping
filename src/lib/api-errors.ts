/**
 * API error-response helper.
 *
 * Route handlers must not echo raw `error.message` (ORM/stack-adjacent detail)
 * back to clients. Use this to log the real error server-side and return a
 * safe, generic message to the caller.
 *
 * Example:
 *   catch (error) {
 *     return NextResponse.json({ error: apiErrorMessage(error, 'Failed to load') }, { status: 500 });
 *   }
 */
export function apiErrorMessage(error: unknown, fallback = 'Internal server error'): string {
  try {
    console.error(`[api] ${fallback}:`, error);
  } catch {
    // Logging must never throw.
  }
  return fallback;
}
