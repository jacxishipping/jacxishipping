import crypto from 'crypto';

export type WhatsAppProvider = 'meta' | 'twilio';

export type WhatsAppInboundMessage = {
  provider: WhatsAppProvider;
  messageId: string;
  from: string;
  profileName?: string;
  body: string;
  type: string;
  timestamp?: string;
};

export type WhatsAppStatusUpdate = {
  provider: WhatsAppProvider;
  messageId: string;
  status: string;
  recipient?: string;
  error?: string;
};

export type WhatsAppWebhookEvents = {
  messages: WhatsAppInboundMessage[];
  statuses: WhatsAppStatusUpdate[];
};

type HeaderLookup = {
  get(name: string): string | null;
};

type UrlRequest = {
  url: string;
  headers: HeaderLookup;
};

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

export function getWhatsAppWebhookSecrets() {
  return {
    verifyToken: process.env.WHATSAPP_VERIFY_TOKEN?.trim() || '',
    appSecret: process.env.WHATSAPP_APP_SECRET?.trim() || '',
  };
}

function normalizeBaseUrl(value?: string | null) {
  const raw = value?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function isLocalBaseUrl(value: string) {
  try {
    return LOCAL_HOSTS.has(new URL(value).hostname);
  } catch {
    return false;
  }
}

export function resolvePublicBaseUrl(request?: UrlRequest) {
  const configured = normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL) || normalizeBaseUrl(process.env.NEXTAUTH_URL);
  if (configured && !isLocalBaseUrl(configured)) {
    return configured;
  }

  if (request) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const requestUrl = new URL(request.url);
    const protocol = forwardedProto || requestUrl.protocol.replace(':', '');
    const host = forwardedHost || request.headers.get('host') || requestUrl.host;
    return `${protocol}://${host}`.replace(/\/$/, '');
  }

  return configured || 'https://www.jacxishipping.com';
}

export function getWhatsAppWebhookInfo(request?: UrlRequest) {
  const secrets = getWhatsAppWebhookSecrets();
  return {
    url: `${resolvePublicBaseUrl(request)}/api/whatsapp/webhook`,
    verifyTokenConfigured: Boolean(secrets.verifyToken),
    appSecretConfigured: Boolean(secrets.appSecret),
  };
}

export function webhookUrlCandidates(request: UrlRequest) {
  const requestUrl = new URL(request.url);
  const path = `${requestUrl.pathname}${requestUrl.search}`;
  const urls = new Set<string>();
  const configured = normalizeBaseUrl(process.env.NEXT_PUBLIC_APP_URL) || normalizeBaseUrl(process.env.NEXTAUTH_URL);
  if (configured) urls.add(`${configured}${path}`);
  urls.add(`${resolvePublicBaseUrl(request)}${path}`);
  urls.add(requestUrl.toString());
  return [...urls];
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

export function verifyMetaSubscription(input: {
  mode: string | null;
  token: string | null;
  challenge: string | null;
  expectedToken: string;
}): { ok: true; challenge: string } | { ok: false; status: number; error: string } {
  if (!input.expectedToken) {
    return { ok: false, status: 503, error: 'WhatsApp verify token is not configured.' };
  }
  if (input.mode !== 'subscribe' || !input.token || !input.challenge) {
    return { ok: false, status: 400, error: 'Invalid WhatsApp verification request.' };
  }
  if (!safeEqual(input.token, input.expectedToken)) {
    return { ok: false, status: 403, error: 'WhatsApp verify token did not match.' };
  }
  return { ok: true, challenge: input.challenge };
}

export function verifyMetaSignature(rawBody: string, signatureHeader: string | null, appSecret: string) {
  if (!rawBody || !signatureHeader || !appSecret) return false;
  const provided = signatureHeader.trim().replace(/^sha256=/i, '').toLowerCase();
  if (!/^[0-9a-f]+$/.test(provided)) return false;
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
  return safeEqual(provided, expected);
}

export function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signatureHeader: string | null,
  authToken: string,
) {
  if (!url || !signatureHeader || !authToken) return false;
  const payload = Object.keys(params)
    .sort()
    .reduce((accumulator, key) => accumulator + key + params[key], url);
  const expected = crypto.createHmac('sha1', authToken).update(payload, 'utf8').digest('base64');
  return safeEqual(signatureHeader.trim(), expected);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function readString(value: unknown) {
  return typeof value === 'string' ? value : '';
}

function metaMessageBody(message: Record<string, unknown>) {
  const type = readString(message.type) || 'unknown';
  if (type === 'text') {
    return { type, body: readString(asRecord(message.text)?.body) };
  }
  if (type === 'button') {
    return { type, body: readString(asRecord(message.button)?.text) || '[button]' };
  }
  if (type === 'interactive') {
    const interactive = asRecord(message.interactive);
    const title =
      readString(asRecord(interactive?.button_reply)?.title) ||
      readString(asRecord(interactive?.list_reply)?.title);
    return { type, body: title || '[interactive]' };
  }
  if (type === 'location') {
    const location = asRecord(message.location);
    const label = [readString(location?.name), readString(location?.address)].filter(Boolean).join(', ');
    return { type, body: label || '[location]' };
  }
  const media = asRecord(message[type]);
  const caption = readString(media?.caption);
  return { type, body: caption || `[${type}]` };
}

export function parseMetaWebhook(payload: unknown): WhatsAppWebhookEvents {
  const root = asRecord(payload);
  const messages: WhatsAppInboundMessage[] = [];
  const statuses: WhatsAppStatusUpdate[] = [];
  const entries = Array.isArray(root?.entry) ? root.entry : [];

  for (const entry of entries) {
    const changes = Array.isArray(asRecord(entry)?.changes) ? (asRecord(entry)?.changes as unknown[]) : [];
    for (const change of changes) {
      const value = asRecord(asRecord(change)?.value);
      if (!value) continue;

      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const namesByWaId = new Map<string, string>();
      for (const contact of contacts) {
        const record = asRecord(contact);
        const waId = readString(record?.wa_id);
        const name = readString(asRecord(record?.profile)?.name);
        if (waId && name) namesByWaId.set(waId, name);
      }

      const inbound = Array.isArray(value.messages) ? value.messages : [];
      for (const item of inbound) {
        const message = asRecord(item);
        if (!message) continue;
        const from = readString(message.from);
        const messageId = readString(message.id);
        if (!from || !messageId) continue;
        const parsed = metaMessageBody(message);
        messages.push({
          provider: 'meta',
          messageId,
          from,
          profileName: namesByWaId.get(from),
          body: parsed.body,
          type: parsed.type,
          timestamp: readString(message.timestamp) || undefined,
        });
      }

      const updates = Array.isArray(value.statuses) ? value.statuses : [];
      for (const item of updates) {
        const status = asRecord(item);
        if (!status) continue;
        const messageId = readString(status.id);
        const state = readString(status.status);
        if (!messageId || !state) continue;
        const errors = Array.isArray(status.errors) ? status.errors : [];
        const firstError = asRecord(errors[0]);
        statuses.push({
          provider: 'meta',
          messageId,
          status: state,
          recipient: readString(status.recipient_id) || undefined,
          error: readString(firstError?.title) || readString(firstError?.message) || undefined,
        });
      }
    }
  }

  return { messages, statuses };
}

export function parseFormBody(rawBody: string) {
  const params = new URLSearchParams(rawBody);
  const result: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

export function parseTwilioWebhook(params: Record<string, string>): WhatsAppWebhookEvents {
  const from = (params.From || params.WaId || '').replace(/^whatsapp:/i, '');
  const messageId = params.MessageSid || params.SmsSid || '';
  const body = params.Body || '';
  const mediaCount = Number(params.NumMedia || '0');
  const status = (params.MessageStatus || params.SmsStatus || '').toLowerCase();

  if ((body.trim() || mediaCount > 0) && from && messageId) {
    return {
      messages: [
        {
          provider: 'twilio',
          messageId,
          from,
          body: body.trim() || `[media x${mediaCount}]`,
          type: mediaCount > 0 && !body.trim() ? 'media' : 'text',
        },
      ],
      statuses: [],
    };
  }

  if (status && messageId) {
    return {
      messages: [],
      statuses: [
        {
          provider: 'twilio',
          messageId,
          status,
          recipient: from || undefined,
          error: params.ErrorMessage || undefined,
        },
      ],
    };
  }

  return { messages: [], statuses: [] };
}

const VIN_PATTERN = /\b[A-HJ-NPR-Z0-9]{17}\b/i;
const CONTAINER_PATTERN = /\b[A-Z]{4}\d{7}\b/i;

export function extractTrackingQuery(body: string) {
  const text = body.trim();
  if (!text) return null;

  const vin = text.match(VIN_PATTERN);
  if (vin) return vin[0].toUpperCase();

  const container = text.match(CONTAINER_PATTERN);
  if (container) return container[0].toUpperCase();

  const command = text.match(/^(?:track|status|where(?:\s+is)?)\s+([A-Za-z0-9-]{4,})$/i);
  if (command) return command[1];

  if (/^[A-Za-z0-9-]{6,}$/.test(text)) return text;
  return null;
}

export function isTrackingHelpRequest(body: string) {
  return /^(?:track|status|where|help)\b/i.test(body.trim());
}
