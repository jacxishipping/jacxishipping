import assert from 'node:assert';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import {
  extractTrackingQuery,
  isTrackingHelpRequest,
  parseMetaWebhook,
  parseTwilioWebhook,
  verifyMetaSignature,
  verifyMetaSubscription,
  verifyTwilioSignature,
} from './webhook.ts';

describe('WhatsApp webhook verification', () => {
  it('accepts a matching Meta subscription challenge', () => {
    const result = verifyMetaSubscription({
      mode: 'subscribe',
      token: 'jacxi-token',
      challenge: '123456',
      expectedToken: 'jacxi-token',
    });
    assert.deepStrictEqual(result, { ok: true, challenge: '123456' });
  });

  it('rejects a mismatched Meta verify token', () => {
    const result = verifyMetaSubscription({
      mode: 'subscribe',
      token: 'wrong',
      challenge: '123456',
      expectedToken: 'jacxi-token',
    });
    assert.strictEqual(result.ok, false);
    if (!result.ok) assert.strictEqual(result.status, 403);
  });

  it('verifies the Meta hub signature', () => {
    const body = '{"object":"whatsapp_business_account"}';
    const secret = 'app-secret';
    const signature = `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
    assert.strictEqual(verifyMetaSignature(body, signature, secret), true);
    assert.strictEqual(verifyMetaSignature(`${body} `, signature, secret), false);
  });

  it('verifies a Twilio signature against the exact callback URL', () => {
    const url = 'https://www.jacxishipping.com/api/whatsapp/webhook';
    const params = { Body: 'VIN 1HGCM82633A004352', From: 'whatsapp:+93704117413' };
    const payload = `Body${params.Body}From${params.From}`;
    const signature = crypto.createHmac('sha1', 'twilio-token').update(url + payload).digest('base64');
    assert.strictEqual(verifyTwilioSignature(url, params, signature, 'twilio-token'), true);
    assert.strictEqual(verifyTwilioSignature(`${url}/`, params, signature, 'twilio-token'), false);
  });
});

describe('WhatsApp webhook parsing', () => {
  it('extracts inbound text and failed statuses from Meta', () => {
    const events = parseMetaWebhook({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ profile: { name: 'Amina' }, wa_id: '93704117413' }],
                messages: [
                  {
                    from: '93704117413',
                    id: 'wamid.1',
                    timestamp: '1710000000',
                    type: 'text',
                    text: { body: 'track 1HGCM82633A004352' },
                  },
                ],
                statuses: [
                  {
                    id: 'wamid.2',
                    status: 'failed',
                    recipient_id: '93700000000',
                    errors: [{ title: 'Message undeliverable' }],
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    assert.strictEqual(events.messages[0]?.profileName, 'Amina');
    assert.strictEqual(events.messages[0]?.body, 'track 1HGCM82633A004352');
    assert.strictEqual(events.statuses[0]?.error, 'Message undeliverable');
  });

  it('treats a Twilio body as an inbound message and an empty body as a status', () => {
    const inbound = parseTwilioWebhook({
      From: 'whatsapp:+93704117413',
      Body: 'hello',
      MessageSid: 'SM123',
    });
    const status = parseTwilioWebhook({
      From: 'whatsapp:+93704117413',
      MessageSid: 'SM124',
      MessageStatus: 'delivered',
    });

    assert.strictEqual(inbound.messages[0]?.from, '+93704117413');
    assert.strictEqual(status.statuses[0]?.status, 'delivered');
  });

  it('pulls a VIN, container number, or explicit track command out of a message', () => {
    assert.strictEqual(extractTrackingQuery('please check 1HGCM82633A004352 thanks'), '1HGCM82633A004352');
    assert.strictEqual(extractTrackingQuery('container MSCU1234567'), 'MSCU1234567');
    assert.strictEqual(extractTrackingQuery('track LOT-88'), 'LOT-88');
    assert.strictEqual(extractTrackingQuery('hello there'), null);
    assert.strictEqual(isTrackingHelpRequest('status of my car'), true);
  });
});
