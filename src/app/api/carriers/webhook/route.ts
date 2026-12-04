import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { verifySignature } from '@/lib/webhook-auth';
import { oceanCarrierSync } from '@/lib/services/ocean-carriers/ocean-carrier-service';

/**
 * Ocean Carrier Webhook Receiver
 *
 * Supports real-time event pushes (DCSA / EDI / Carrier API webhooks).
 *
 * Authentication (required):
 *   - If `CARRIER_WEBHOOK_SECRET` is set, the request must carry a valid
 *     `x-webhook-signature` HMAC-SHA256 of the raw body (constant-time compared).
 *   - Otherwise, if `CARRIER_WEBHOOK_TOKEN` is set, the caller must present it as
 *     `x-webhook-token` or `Authorization: Bearer <token>`.
 *   - If neither is configured, the endpoint refuses all traffic (503) in every
 *     environment — an unauthenticated path that force-syncs containers is never
 *     acceptable, even in development.
 */
export async function POST(request: NextRequest) {
  try {
    const bodyText = await request.text();

    const signature = request.headers.get('x-webhook-signature');
    const webhookSecret = process.env.CARRIER_WEBHOOK_SECRET?.trim();
    const webhookToken = process.env.CARRIER_WEBHOOK_TOKEN?.trim();
    const providedToken =
      request.headers.get('x-webhook-token')?.trim() ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();

    if (webhookSecret) {
      if (!signature || !verifySignature(signature, bodyText, webhookSecret)) {
        logger.warn('[CARRIER WEBHOOK] Rejected: missing or invalid signature');
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
      }
    } else if (webhookToken) {
      if (!providedToken || providedToken !== webhookToken) {
        logger.warn('[CARRIER WEBHOOK] Rejected: invalid webhook token');
        return NextResponse.json({ error: 'Invalid webhook token' }, { status: 401 });
      }
    } else {
      logger.error(
        '[CARRIER WEBHOOK] Rejected: neither CARRIER_WEBHOOK_SECRET nor CARRIER_WEBHOOK_TOKEN is configured',
      );
      return NextResponse.json(
        { error: 'Webhook authentication is not configured' },
        { status: 503 },
      );
    }

    let payload: any;
    try {
      payload = JSON.parse(bodyText);
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    logger.info('[CARRIER WEBHOOK] Received event push:', payload);

    // DCSA Standard Event Payload extraction
    const containerNumber =
      payload.equipmentReference ||
      payload.containerNumber ||
      payload.data?.container_number ||
      payload.event?.equipmentReference;

    if (!containerNumber) {
      return NextResponse.json({ received: true, note: 'No container reference found in payload' }, { status: 200 });
    }

    const container = await prisma.container.findFirst({
      where: {
        OR: [
          { containerNumber: { equals: String(containerNumber).trim(), mode: 'insensitive' } },
          { trackingNumber: { equals: String(containerNumber).trim(), mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });

    if (!container) {
      return NextResponse.json({ received: true, note: `Container ${containerNumber} not tracked in Jacxi system` }, { status: 200 });
    }

    // Trigger instant carrier sync and milestone alert
    const syncResult = await oceanCarrierSync.syncContainerWithCarrier(container.id, { force: true });

    return NextResponse.json({
      received: true,
      containerNumber,
      syncResult,
      processedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    logger.error('[CARRIER WEBHOOK] Ingestion error:', error);
    return NextResponse.json({ error: 'Webhook ingestion failed' }, { status: 500 });
  }
}
