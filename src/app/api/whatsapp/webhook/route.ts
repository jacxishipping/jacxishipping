import { NextRequest, NextResponse } from 'next/server';
import { getStoredCommunicationSettings } from '@/lib/communication-settings';
import { logger } from '@/lib/logger';
import { handleWhatsAppWebhookEvents } from '@/lib/whatsapp/inbound';
import {
  getWhatsAppWebhookInfo,
  getWhatsAppWebhookSecrets,
  parseFormBody,
  parseMetaWebhook,
  parseTwilioWebhook,
  verifyMetaSignature,
  verifyMetaSubscription,
  verifyTwilioSignature,
  webhookUrlCandidates,
} from '@/lib/whatsapp/webhook';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

export async function GET(request: NextRequest) {
  const mode = request.nextUrl.searchParams.get('hub.mode');
  const token = request.nextUrl.searchParams.get('hub.verify_token');
  const challenge = request.nextUrl.searchParams.get('hub.challenge');
  const secrets = getWhatsAppWebhookSecrets();

  if (mode !== 'subscribe') {
    return NextResponse.json({
      status: 'online',
      service: 'Jacxi Shipping WhatsApp Webhook',
      ...getWhatsAppWebhookInfo(request),
      timestamp: new Date().toISOString(),
    });
  }

  const verification = verifyMetaSubscription({
    mode,
    token,
    challenge,
    expectedToken: secrets.verifyToken,
  });

  if (!verification.ok) {
    logger.warn('WhatsApp webhook verification rejected', { error: verification.error });
    return NextResponse.json({ error: verification.error }, { status: verification.status });
  }

  return new NextResponse(verification.challenge, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  if (!rawBody.trim()) {
    return NextResponse.json({ error: 'Empty webhook body.' }, { status: 400 });
  }

  const contentType = request.headers.get('content-type') || '';
  const isMeta = contentType.includes('application/json') || rawBody.trim().startsWith('{') || rawBody.trim().startsWith('[');

  try {
    if (isMeta) {
      const secrets = getWhatsAppWebhookSecrets();
      const signature = request.headers.get('x-hub-signature-256');
      if (secrets.appSecret) {
        if (!verifyMetaSignature(rawBody, signature, secrets.appSecret)) {
          logger.warn('WhatsApp webhook rejected: invalid Meta signature');
          return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
        }
      } else if (isProduction()) {
        logger.error('WhatsApp webhook rejected because WHATSAPP_APP_SECRET is not configured');
        return NextResponse.json({ error: 'WhatsApp app secret is not configured.' }, { status: 503 });
      } else {
        logger.warn('Accepting unsigned WhatsApp webhook outside production');
      }

      let payload: unknown;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
      }

      const result = await handleWhatsAppWebhookEvents(parseMetaWebhook(payload));
      return NextResponse.json({ ok: true, provider: 'meta', ...result });
    }

    const params = parseFormBody(rawBody);
    const settings = await getStoredCommunicationSettings();
    const authToken = settings.smsAuthToken || process.env.TWILIO_AUTH_TOKEN?.trim() || '';
    const signature = request.headers.get('x-twilio-signature');

    if (authToken) {
      const valid = webhookUrlCandidates(request).some((url) => verifyTwilioSignature(url, params, signature, authToken));
      if (!valid) {
        logger.warn('WhatsApp webhook rejected: invalid Twilio signature');
        return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
      }
    } else if (isProduction()) {
      logger.error('WhatsApp webhook rejected because Twilio auth token is not configured');
      return NextResponse.json({ error: 'Twilio auth token is not configured.' }, { status: 503 });
    } else {
      logger.warn('Accepting unsigned Twilio WhatsApp webhook outside production');
    }

    const result = await handleWhatsAppWebhookEvents(parseTwilioWebhook(params));
    return NextResponse.json({ ok: true, provider: 'twilio', ...result });
  } catch (error) {
    logger.error('WhatsApp webhook failed', error);
    return NextResponse.json({ error: 'WhatsApp webhook failed.' }, { status: 500 });
  }
}
