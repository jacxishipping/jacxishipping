import { NextRequest, NextResponse } from 'next/server';
import { apiErrorMessage } from '@/lib/api-errors';
import { createAuditLog } from '@/lib/audit';
import { auth } from '@/lib/auth';
import { getStoredCommunicationSettings } from '@/lib/communication-settings';
import { getWhatsAppWebhookInfo } from '@/lib/whatsapp/webhook';

export const dynamic = 'force-dynamic';

const GRAPH_VERSION = 'v21.0';

async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'admin') return null;
  return session;
}

export async function GET(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const settings = await getStoredCommunicationSettings();
  const webhook = getWhatsAppWebhookInfo(request);
  if (!settings.whatsappBusinessAccountId || !settings.whatsappAccessToken) {
    return NextResponse.json({
      webhook,
      subscribed: false,
      message: 'Save a WhatsApp Business Account ID and access token before subscribing.',
    });
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(settings.whatsappBusinessAccountId)}/subscribed_apps`,
      {
        headers: { Authorization: `Bearer ${settings.whatsappAccessToken}` },
        cache: 'no-store',
      },
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(
        {
          webhook,
          subscribed: false,
          message: payload?.error?.message || 'Meta could not list subscribed apps.',
        },
        { status: response.status },
      );
    }

    const apps = Array.isArray(payload?.data) ? payload.data : [];
    return NextResponse.json({ webhook, subscribed: apps.length > 0, apps });
  } catch (error) {
    return NextResponse.json(
      { message: apiErrorMessage(error, 'Failed to read WhatsApp webhook subscription.') },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const settings = await getStoredCommunicationSettings();
  if (settings.whatsappProvider !== 'meta_cloud') {
    return NextResponse.json(
      { message: 'Switch the WhatsApp provider to Meta Cloud API before subscribing the webhook.' },
      { status: 400 },
    );
  }
  if (!settings.whatsappBusinessAccountId || !settings.whatsappAccessToken) {
    return NextResponse.json(
      { message: 'WhatsApp Business Account ID and access token are required.' },
      { status: 400 },
    );
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(settings.whatsappBusinessAccountId)}/subscribed_apps`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${settings.whatsappAccessToken}` },
        cache: 'no-store',
      },
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload?.success === false) {
      return NextResponse.json(
        { message: payload?.error?.message || 'Meta rejected the webhook subscription.' },
        { status: response.ok ? 400 : response.status },
      );
    }

    await createAuditLog(
      'SETTINGS',
      'whatsapp-webhook',
      'UPDATE',
      session.user.id as string,
      { summary: 'Subscribed the Meta app to WhatsApp inbound webhooks.' },
      request,
    );

    return NextResponse.json({
      ok: true,
      webhook: getWhatsAppWebhookInfo(request),
      message: 'WhatsApp app is subscribed. Paste the callback URL and verify token into the Meta app dashboard.',
    });
  } catch (error) {
    return NextResponse.json(
      { message: apiErrorMessage(error, 'Failed to subscribe the WhatsApp webhook.') },
      { status: 500 },
    );
  }
}
