import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

// Configure before the app (and its env parsing) is imported.
const secretBytes = randomBytes(24);
process.env.CLERK_WEBHOOK_SIGNING_SECRET = `whsec_${secretBytes.toString('base64')}`;
process.env.DATABASE_URL ??= 'postgresql://test@localhost:1/test';
process.env.AI_SERVER_KEY_DAILY_LIMIT = '2';
delete process.env.CLERK_SECRET_KEY;
delete process.env.CLERK_PUBLISHABLE_KEY;

let server: Server;
let base: string;

before(async () => {
  const { createApp } = await import('./app.js');
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

function signedHeaders(body: string, secret = secretBytes) {
  const id = `msg_${randomBytes(8).toString('hex')}`;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac('sha256', secret).update(`${id}.${timestamp}.${body}`).digest('base64');
  return {
    'content-type': 'application/json',
    'svix-id': id,
    'svix-timestamp': timestamp,
    'svix-signature': `v1,${signature}`,
  };
}

test('webhook without a signature is rejected', async () => {
  const res = await fetch(`${base}/api/webhooks/clerk`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'user.deleted', data: { id: 'user_victim' } }),
  });
  assert.equal(res.status, 400);
});

test('webhook signed with the wrong secret is rejected', async () => {
  const body = JSON.stringify({ type: 'user.deleted', data: { id: 'user_victim' } });
  const res = await fetch(`${base}/api/webhooks/clerk`, {
    method: 'POST',
    headers: signedHeaders(body, randomBytes(24)),
    body,
  });
  assert.equal(res.status, 400);
});

test('correctly signed webhook is accepted', async () => {
  // An event type the handler ignores, so the test needs no database.
  const body = JSON.stringify({ type: 'session.created', data: { id: 'sess_1' }, object: 'event' });
  const res = await fetch(`${base}/api/webhooks/clerk`, {
    method: 'POST',
    headers: signedHeaders(body),
    body,
  });
  assert.equal(res.status, 200);
});

test('account routes report accounts disabled when Clerk is not configured', async () => {
  for (const path of ['/api/matches', '/api/preferences', '/api/preferences/history']) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 503, path);
  }
});

test('over-long AI chat messages are refused before any AI call', async () => {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-ai-api-key': 'unused' },
    body: JSON.stringify({ city: 'Lisbon', message: 'x'.repeat(5000) }),
  });
  assert.equal(res.status, 400);
});

test('daily server-key AI cap blocks calls once reached', async () => {
  const { consumeServerAICall, resetServerAIBudget } = await import('./utils/ai-budget.js');
  resetServerAIBudget();
  assert.equal(consumeServerAICall(), true);
  assert.equal(consumeServerAICall(), true);
  assert.equal(consumeServerAICall(), false);
  assert.equal(consumeServerAICall(), false);
});
