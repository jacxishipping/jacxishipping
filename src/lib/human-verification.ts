const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export interface HumanVerificationResult {
  ok: boolean;
  /** False when no secret is configured; the honeypot still applies. */
  configured: boolean;
}

export function isHumanVerificationConfigured(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

/**
 * Verifies a Cloudflare Turnstile token server-side. When no secret is
 * configured the check is skipped so local/self-hosted installs keep working
 * with the honeypot alone.
 */
export async function verifyHumanToken(
  token: string | undefined,
  remoteIp?: string | null
): Promise<HumanVerificationResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { ok: true, configured: false };
  if (!token) return { ok: false, configured: true };

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (remoteIp) body.set('remoteip', remoteIp);

    const response = await fetch(SITEVERIFY_URL, { method: 'POST', body });
    if (!response.ok) return { ok: false, configured: true };
    const data = (await response.json()) as { success?: boolean };
    return { ok: data.success === true, configured: true };
  } catch {
    return { ok: false, configured: true };
  }
}
