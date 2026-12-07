import { getStoredCommunicationSettings, normalizeWhatsAppPhone, sendConfiguredWhatsApp } from '@/lib/communication-settings';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { createNotifications } from '@/lib/notifications';
import { hasPermission } from '@/lib/rbac';
import { buildTrackingResponse } from '@/lib/tracking-response';
import {
  extractTrackingQuery,
  isTrackingHelpRequest,
  type WhatsAppInboundMessage,
  type WhatsAppStatusUpdate,
  type WhatsAppWebhookEvents,
} from '@/lib/whatsapp/webhook';

function marker(kind: 'in' | 'status', messageId: string) {
  return `wa-${kind}:${messageId}`;
}

async function alreadyHandled(markerText: string) {
  const existing = await prisma.notification.findFirst({
    where: { description: { contains: markerText } },
    select: { id: true },
  });
  return Boolean(existing);
}

async function staffRecipientIds() {
  const users = await prisma.user.findMany({
    where: { role: { not: 'user' } },
    select: { id: true, role: true },
  });
  return users.filter((user) => hasPermission(user.role, 'customers:view')).map((user) => user.id);
}

async function findCustomerByPhone(from: string) {
  const normalized = normalizeWhatsAppPhone(from);
  const digits = normalized.replace(/\D/g, '');
  const last10 = digits.slice(-10);
  if (last10.length < 8) return null;

  return prisma.user.findFirst({
    where: { phone: { contains: last10 } },
    select: { id: true, name: true, phone: true },
  });
}

function formatTrackingReply(input: {
  businessName: string;
  requestedNumber: string;
  label?: string;
  stage?: string;
  summary?: string;
  location?: string;
  eta?: string;
}) {
  const lines = [
    `*${input.businessName}*`,
    input.label || input.requestedNumber,
    input.stage ? `Status: ${input.stage}` : null,
    input.summary || null,
    input.location ? `Location: ${input.location}` : null,
    input.eta ? `ETA: ${input.eta.slice(0, 10)}` : null,
    `https://www.jacxishipping.com/tracking?q=${encodeURIComponent(input.requestedNumber)}`,
  ];
  return lines.filter(Boolean).join('\n');
}

async function replyToCustomer(to: string, body: string) {
  const settings = await getStoredCommunicationSettings();
  if (!settings.whatsappEnabled || settings.whatsappProvider === 'wa_me') {
    return { attempted: false, sent: false };
  }

  const result = await sendConfiguredWhatsApp({ to, body });
  const sent = result.success && result.deliveryMode !== 'wa_me_deep_link';
  if (!sent) {
    logger.warn('WhatsApp webhook reply was not delivered', { to, error: result.error, deliveryMode: result.deliveryMode });
  }
  return { attempted: true, sent };
}

async function handleInboundMessage(message: WhatsAppInboundMessage, businessName: string) {
  const inboundMarker = marker('in', message.messageId);
  if (await alreadyHandled(inboundMarker)) {
    return { duplicate: true, replied: false };
  }

  const trackingQuery = extractTrackingQuery(message.body);
  let replyBody: string | null = null;
  if (trackingQuery) {
    const tracking = await buildTrackingResponse(trackingQuery);
    replyBody = tracking
      ? formatTrackingReply({
          businessName,
          requestedNumber: tracking.requestedNumber,
          label: tracking.containerType || tracking.containerNumber,
          stage: tracking.customerTracking?.currentStageLabel || tracking.shipmentStatus,
          summary: tracking.customerTracking?.summary,
          location: tracking.currentLocation,
          eta: tracking.estimatedArrival,
        })
      : `*${businessName}*\nNo shipment was found for ${trackingQuery}. Send a VIN, lot number, or container number.`;
  } else if (isTrackingHelpRequest(message.body)) {
    replyBody = `*${businessName}*\nSend a VIN, lot number, or container number and I will reply with the latest status.`;
  }

  const reply = replyBody ? await replyToCustomer(message.from, replyBody) : { attempted: false, sent: false };
  if (reply.attempted && !reply.sent) {
    throw new Error(`WhatsApp reply was not delivered for ${message.messageId}`);
  }

  const customer = await findCustomerByPhone(message.from);
  const recipients = await staffRecipientIds();
  const senderLabel = message.profileName || customer?.name || message.from;
  const description = [
    inboundMarker,
    `From: ${senderLabel} (${message.from})`,
    customer ? `Customer: ${customer.name || customer.id}` : 'Customer: unmatched',
    message.body,
  ].join('\n');

  if (recipients.length > 0) {
    await createNotifications(
      recipients.map((userId) => ({
        userId,
        title: `WhatsApp from ${senderLabel}`,
        description: description.slice(0, 2000),
        type: 'INFO' as const,
        link: customer ? `/dashboard/users/${customer.id}` : '/dashboard/customers',
      })),
    );
  } else {
    logger.warn('WhatsApp inbound message had no staff recipients', { messageId: message.messageId });
  }

  return { duplicate: false, replied: reply.sent };
}

async function handleStatus(status: WhatsAppStatusUpdate) {
  const failed = status.status === 'failed' || status.status === 'undelivered';
  if (!failed) {
    logger.info('WhatsApp delivery status', {
      provider: status.provider,
      messageId: status.messageId,
      status: status.status,
      recipient: status.recipient,
    });
    return;
  }

  const statusMarker = marker('status', status.messageId);
  if (await alreadyHandled(statusMarker)) return;

  const recipients = await staffRecipientIds();
  if (recipients.length === 0) return;

  await createNotifications(
    recipients.map((userId) => ({
      userId,
      title: 'WhatsApp delivery failed',
      description: [
        statusMarker,
        `Message ${status.messageId} to ${status.recipient || 'unknown'} is ${status.status}.`,
        status.error || '',
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 2000),
      type: 'WARNING' as const,
      link: '/dashboard/settings',
    })),
  );
}

export async function handleWhatsAppWebhookEvents(events: WhatsAppWebhookEvents) {
  const settings = await getStoredCommunicationSettings();
  const businessName = settings.whatsappBusinessName || 'JACXI Shipping & Logistics';
  let replied = 0;

  for (const message of events.messages) {
    const result = await handleInboundMessage(message, businessName);
    if (result.replied) replied += 1;
  }

  for (const status of events.statuses) {
    await handleStatus(status);
  }

  return {
    receivedMessages: events.messages.length,
    receivedStatuses: events.statuses.length,
    replied,
  };
}
