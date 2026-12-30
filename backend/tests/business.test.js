import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/index.js';
import { getStore } from '../src/db/index.js';
import { POLICIES, getPolicyResponse } from '../src/services/policies.js';
import { setGroqFetch, splitSpeechChunks } from '../src/services/groqService.js';
import { env } from '../src/config/env.js';

let server;
let base;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  getStore().reset();
});

async function api(path, body, method = 'POST') {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

test('1. Correct order verification returns private details', async () => {
  const { status, data } = await api('/tools/get_order_details', { order_id: 'ORD-101', phone_last_four: '4321' });
  assert.equal(status, 200);
  assert.equal(data.result.verified, true);
  assert.equal(data.result.order.customer_name, 'Priya Sharma');
  assert.equal(data.result.order.price, 699);
  assert.equal(data.result.order.courier, 'BlueDart BD-982103');
});

test('2. Incorrect phone verification hides private details', async () => {
  const { data } = await api('/tools/get_order_details', { order_id: 'ORD-101', phone_last_four: '9999' });
  assert.equal(data.result.verified, false);
  assert.equal(data.result.order, undefined);
});

test('3. Invalid order ID returns found:false', async () => {
  const { data } = await api('/tools/get_order_details', { order_id: 'ORD-999', phone_last_four: '4321' });
  assert.equal(data.result.found, false);
  assert.equal(data.result.verified, false);
});

test('4. Successful ORD-103 cancellation (Processing)', async () => {
  const { status, data } = await api('/tools/cancel_order', {
    order_id: 'ORD-103', phone_last_four: '1177', verified: true, confirmed: true,
  });
  assert.equal(status, 200);
  assert.equal(data.result.success, true);
  assert.equal(data.result.status, 'Cancelled');
  const order = await getStore().getOrderById('ORD-103');
  assert.equal(order.status, 'Cancelled');
});

for (const [id, phone] of [
  ['ORD-101', '4321'], ['ORD-102', '8890'], ['ORD-104', '5602'], ['ORD-105', '7345'], ['ORD-106', '2468'],
]) {
  test(`Rejected cancellation for ${id}`, async () => {
    const { status, data } = await api('/tools/cancel_order', {
      order_id: id, phone_last_four: phone, verified: true, confirmed: true,
    });
    assert.equal(status, 409);
    assert.equal(data.result.success, false);
    assert.equal(data.result.code, 'NOT_CANCELLABLE');
    assert.notEqual(data.result.currentStatus, 'Cancelled');
    const order = await getStore().getOrderById(id);
    assert.notEqual(order.status, 'Cancelled');
  });
}

test('Cancellation rejected without verification or confirmation', async () => {
  const noVerify = await api('/tools/cancel_order', { order_id: 'ORD-103', verified: false, confirmed: true });
  assert.equal(noVerify.data.result.code, 'NOT_VERIFIED');
  const noConfirm = await api('/tools/cancel_order', { order_id: 'ORD-103', verified: true, confirmed: false });
  assert.equal(noConfirm.data.result.code, 'CONFIRMATION_REQUIRED');
});

test('10-14. Business policy answers are exact and enforced server-side', () => {
  assert.equal(POLICIES.shipping.rule(499).shippingFee, 0);
  assert.equal(POLICIES.shipping.rule(450).shippingFee, 50);
  assert.match(getPolicyResponse('Is shipping free?', 699).message, /3–5 business days/);
  assert.match(getPolicyResponse('Can I return the serum?').message, /7 days/);
  assert.match(getPolicyResponse('The bottle arrived damaged').message, /48 hours/);
  assert.match(getPolicyResponse('Can I get a discount?').message, /manager/);
  assert.match(getPolicyResponse('Will this cure my acne?').message, /doctor/);
  assert.equal(POLICIES.cod.rule(2500).available, true);
  assert.equal(POLICIES.cod.rule(2799).available, false);
});

test('13. transfer_to_human creates handoff and shows on dashboard analytics', async () => {
  const { status, data } = await api('/tools/transfer_to_human', {
    reason: 'Complex refund request', summary: 'Customer wants refund for opened item',
    customer_name: 'Rahul Verma', order_id: 'ORD-102', verified: true,
  });
  assert.equal(status, 201);
  assert.equal(data.result.success, true);
  const analytics = await api('/analytics', null, 'GET');
  assert.equal(analytics.data.analytics.pendingHandoffs, 1);
});

test('22. Settings validation and persistence', async () => {
  const bad = await api('/settings', { speaking_speed: 2.0, tone: 'Friendly', voice: 'Hannah', language: 'Auto', reply_length: 'Short' }, 'PUT');
  assert.equal(bad.status, 400);
  const good = await api('/settings', {
    speaking_speed: 1.2, tone: 'Empathetic', voice: 'Austin', language: 'Hindi', reply_length: 'Detailed', custom_instructions: 'Be concise',
  }, 'PUT');
  assert.equal(good.status, 200);
  assert.equal(good.data.settings.tone, 'Empathetic');
  const saved = await api('/settings', null, 'GET');
  assert.equal(saved.data.settings.speaking_speed, 1.2);
  const reset = await api('/settings/reset');
  assert.equal(reset.data.settings.speaking_speed, 1.0);
});

test('23. Call history + transcript persistence and analytics from real records', async () => {
  const callRes = await api('/calls', { language: 'Hinglish', customer_intent: 'order_status', resolution_status: 'resolved' });
  const callId = callRes.data.call.id;
  await api(`/calls/${callId}/transcripts`, { role: 'user', text: 'Mera order kahan hai?' });
  await api(`/calls/${callId}/transcripts`, { role: 'assistant', text: 'Let me verify your order.' });
  const fetched = await api(`/calls/${callId}`, null, 'GET');
  assert.equal(fetched.data.call.transcripts.length, 2);
  const analytics = await api('/analytics', null, 'GET');
  assert.equal(analytics.data.analytics.totalCalls, 1);
  assert.equal(analytics.data.analytics.resolutionRate, 100);
  assert.equal(analytics.data.analytics.topIntents[0].intent, 'order_status');
  assert.equal(analytics.data.analytics.languageDistribution[0].language, 'Hinglish');
});

function mockGroqResponse(payload, { bytes } = {}) {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
    arrayBuffer: async () => bytes || new Uint8Array([82, 73, 70, 70]).buffer,
  };
}

test('Groq endpoints fail honestly when GROQ_API_KEY is missing', async () => {
  setGroqFetch(globalThis.fetch);
  const savedProcessKey = process.env.GROQ_API_KEY;
  const savedEnvKey = env.groqApiKey;
  process.env.GROQ_API_KEY = '';
  env.groqApiKey = '';
  try {
    const { status, data } = await api('/groq/chat', { message: 'What are your shipping charges?' });
    assert.equal(status, 503);
    assert.equal(data.error.code, 'GROQ_NOT_CONFIGURED');
  } finally {
    process.env.GROQ_API_KEY = savedProcessKey;
    env.groqApiKey = savedEnvKey;
  }
});

test('Groq chat loop executes get_order_details server-side and returns verified reply', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  const calls = [];
  setGroqFetch(async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    if (calls.length === 1) {
      return mockGroqResponse({
        choices: [{ message: {
          content: null,
          tool_calls: [{
            id: 'tc-1', type: 'function',
            function: { name: 'get_order_details', arguments: JSON.stringify({ order_id: 'ORD-101', phone_last_four: '4321' }) },
          }],
        } }],
      });
    }
    const toolMsg = calls[1].body.messages.find((m) => m.role === 'tool');
    assert.equal(JSON.parse(toolMsg.content).verified, true);
    return mockGroqResponse({ choices: [{ message: { content: 'Your Vitamin C Serum is Out for Delivery via BlueDart BD-982103.' } }] });
  });

  const { status, data } = await api('/groq/chat', {
    message: 'Check order ORD-101, last four 4321',
    call_id: 'call-groq-1',
  });
  setGroqFetch(globalThis.fetch);
  delete process.env.GROQ_API_KEY;
  assert.equal(status, 200);
  assert.match(data.reply, /BlueDart BD-982103/);
  assert.deepEqual(data.toolsUsed, ['get_order_details']);
  const call = await getStore().getCall('call-groq-1');
  assert.ok(call);
  assert.deepEqual(call.tools_used, ['get_order_details']);
});

test('Groq chat loop enforces cancellation policy through backend tool', async () => {
  process.env.GROQ_API_KEY = 'test-key';
  const calls = [];
  setGroqFetch(async (_url, init) => {
    calls.push(JSON.parse(init.body));
    if (calls.length === 1) {
      return mockGroqResponse({
        choices: [{ message: {
          content: null,
          tool_calls: [{
            id: 'tc-2', type: 'function',
            function: { name: 'cancel_order', arguments: JSON.stringify({ order_id: 'ORD-101', phone_last_four: '4321', verified: true, confirmed: true }) },
          }],
        } }],
      });
    }
    const toolMsg = calls[1].messages.find((m) => m.role === 'tool');
    assert.equal(JSON.parse(toolMsg.content).code, 'NOT_CANCELLABLE');
    return mockGroqResponse({ choices: [{ message: { content: 'This order cannot be cancelled because it is Out for Delivery.' } }] });
  });

  const { status, data } = await api('/groq/chat', { message: 'Cancel ORD-103... no, cancel ORD-101' });
  setGroqFetch(globalThis.fetch);
  delete process.env.GROQ_API_KEY;
  assert.equal(status, 200);
  assert.match(data.reply, /cannot be cancelled/);
  assert.equal((await getStore().getOrderById('ORD-101')).status, 'Out for Delivery');
});

test('Groq speech chunking respects the 200-character Orpheus limit', () => {
  const longText = ('Your order is on its way and will arrive in 3 to 5 business days. ').repeat(8);
  const chunks = splitSpeechChunks(longText);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= 200));
  assert.equal(chunks.join(' ').replace(/\s+/g, ' ').trim(), longText.replace(/\s+/g, ' ').trim());
});

test('25. Demo data reset restores 6 original orders', async () => {
  await api('/tools/cancel_order', { order_id: 'ORD-103', verified: true, confirmed: true });
  await api('/orders/reset');
  const orders = await api('/orders', null, 'GET');
  assert.equal(orders.data.orders.length, 6);
  assert.equal(orders.data.orders.find((o) => o.order_id === 'ORD-103').status, 'Processing');
});

test('Groq key endpoint rejects placeholders and invalid keys', async () => {
  const savedProcessKey = process.env.GROQ_API_KEY;
  const savedEnvKey = env.groqApiKey;
  process.env.GROQ_API_KEY = '';
  env.groqApiKey = '';
  try {
    const bad = await api('/groq/key', { apiKey: 'GROQ_API_KEY_HERE' }, 'PUT');
    assert.equal(bad.status, 400);
    assert.equal(bad.data.error.code, 'INVALID_GROQ_KEY');
    const health = await api('/health', null, 'GET');
    assert.equal(health.data.config.groqConfigured, false);
  } finally {
    process.env.GROQ_API_KEY = savedProcessKey;
    env.groqApiKey = savedEnvKey;
  }
});

test('Groq key endpoint verifies, saves server-side, masks key and applies live', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');

  const dir = mkdtempSync(join(tmpdir(), 'aria-key-test-'));
  const envFile = join(dir, '.env');
  writeFileSync(envFile, 'PORT=4000\nSUPABASE_URL=https://old.supabase.co\nSUPABASE_SERVICE_ROLE_KEY=old\n');
  process.env.ARIA_ENV_FILE = envFile;

  const originalFetch = globalThis.fetch;
  const savedProcessKey = process.env.GROQ_API_KEY;
  const savedEnvKey = env.groqApiKey;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('api.groq.com')) {
      assert.match(url, /api\.groq\.com\/openai\/v1\/models$/);
      assert.equal(init.headers.Authorization, 'Bearer gsk_testkey1234567890abcd');
      return { ok: true, status: 200 };
    }
    return originalFetch(url, init);
  };

  try {
    const res = await api('/groq/key', { apiKey: 'gsk_testkey1234567890abcd' }, 'PUT');
    assert.equal(res.status, 200);
    assert.equal(res.data.ok, true);
    assert.equal(res.data.verified, true);
    assert.equal(res.data.config.groqConfigured, true);
    assert.equal(res.data.keyHint, 'gsk_tes••••••••abcd');
    assert.ok(!res.data.keyHint.includes('1234567890'));

    const file = readFileSync(envFile, 'utf8');
    assert.match(file, /GROQ_API_KEY=gsk_testkey1234567890abcd/);
    assert.doesNotMatch(file, /SUPABASE_/);

    const health = await api('/health', null, 'GET');
    assert.equal(health.data.config.groqConfigured, true);
    assert.equal(health.data.config.groqKeyHint, 'gsk_tes••••••••abcd');

    const cleared = await api('/groq/key', null, 'DELETE');
    assert.equal(cleared.status, 200);
    assert.equal(cleared.data.config.groqConfigured, false);
    assert.match(readFileSync(envFile, 'utf8'), /GROQ_API_KEY=\s*$/m);
  } finally {
    globalThis.fetch = originalFetch;
    if (savedProcessKey === undefined) delete process.env.GROQ_API_KEY;
    else process.env.GROQ_API_KEY = savedProcessKey;
    env.groqApiKey = savedEnvKey;
    delete process.env.ARIA_ENV_FILE;
    rmSync(dir, { recursive: true, force: true });
  }
});
