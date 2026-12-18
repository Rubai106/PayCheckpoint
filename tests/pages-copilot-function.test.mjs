import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, onRequestPost } from '../functions/api/copilot/analyze.js';
import { CLOUDFLARE_MODEL_ID } from '../shared/copilot-core.mjs';

const validInput = {
  consent: true,
  language: 'en',
  situation: 'after-payment',
  provider: 'bkash',
  note: 'I sent money to the wrong number. Please help me understand the next steps.',
  signals: ['mistaken-transfer'],
  comparison: { recipient: 'mismatch', amount: 'match', screenshot: 'not-reviewed', receipt: 'reviewed' }
};

const safeModelResult = {
  heading: 'Pause and review the details',
  summary: 'The details you entered do not match. This is a reason to pause, not proof of fraud.',
  unknowns: ['The wallet owner has not been independently verified.'],
  nextSteps: [
    { timing: 'now', action: 'Do not send another payment while the details are unclear.', reason: 'A mismatch needs independent checking.' },
    { timing: 'next', action: 'Contact the provider through its official app or website.', reason: 'Only the provider can review its own transaction records.' }
  ],
  avoid: ['Do not share a PIN or OTP.'],
  complaintOutline: ['Record only facts you can support.']
};

function makeRequest(body = validInput, { ip = '192.0.2.10', contentType = 'application/json', method = 'POST', contentLength } = {}) {
  const headers = { 'content-type': contentType, 'cf-connecting-ip': ip };
  if (contentLength !== undefined) headers['content-length'] = String(contentLength);
  return new Request('https://example.test/api/copilot/analyze', {
    method,
    headers,
    body: method === 'GET' ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
  });
}

function fakeEnv(runImpl = async () => ({ response: safeModelResult })) {
  return { AI: { run: runImpl } };
}

async function readJson(response) {
  return response.json();
}

test('Pages AI function fails closed when the Workers AI binding is absent', async () => {
  const response = await onRequestPost({ request: makeRequest(), env: {} });
  assert.equal(response.status, 503);
  assert.equal((await readJson(response)).error, 'AI_NOT_CONFIGURED');
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('Pages AI function requires explicit consent and sends no model request without it', async () => {
  let calls = 0;
  const response = await onRequestPost({ request: makeRequest({ ...validInput, consent: false }), env: fakeEnv(async () => { calls++; return { response: safeModelResult }; }) });
  assert.equal(response.status, 400);
  assert.equal((await readJson(response)).error, 'CONSENT_REQUIRED');
  assert.equal(calls, 0);
});

test('Pages AI function rejects raw SMS and unexpected identifiers before inference', async () => {
  let calls = 0;
  const response = await onRequestPost({ request: makeRequest({ ...validInput, rawSms: 'Txn 987654321' }), env: fakeEnv(async () => { calls++; return { response: safeModelResult }; }) });
  assert.equal(response.status, 400);
  assert.equal((await readJson(response)).error, 'INVALID_COPILOT_REQUEST');
  assert.equal(calls, 0);
});

test('Pages AI function enforces JSON content type and bounded body size', async () => {
  const contentType = await onRequestPost({ request: makeRequest(validInput, { contentType: 'text/plain', ip: '192.0.2.14' }), env: fakeEnv() });
  assert.equal(contentType.status, 415);
  const large = await onRequestPost({ request: makeRequest('{}', { contentLength: 12001, ip: '192.0.2.15' }), env: fakeEnv() });
  assert.equal(large.status, 413);
  assert.equal((await readJson(large)).error, 'BODY_TOO_LARGE');
});

test('Pages AI function passes only redacted, allowlisted context to Workers AI and validates output', async () => {
  let calls = 0;
  let captured = null;
  const env = fakeEnv(async (model, options) => {
    calls++;
    captured = { model, options };
    return { response: safeModelResult };
  });
  const response = await onRequestPost({
    request: makeRequest({ ...validInput, note: 'Call me at 01712345678; txn 987654321 and email me@example.com' }, { ip: '192.0.2.16' }),
    env
  });
  assert.equal(response.status, 200);
  const result = await readJson(response);
  assert.equal(result.mode, 'cloudflare-ai');
  assert.equal(result.model, CLOUDFLARE_MODEL_ID);
  assert.equal(result.dataShared.length, 3);
  assert.equal(calls, 1);
  assert.equal(captured.model, CLOUDFLARE_MODEL_ID);
  const prompt = JSON.stringify(captured.options.messages);
  assert.doesNotMatch(prompt, /01712345678|987654321|me@example\.com/);
  assert.match(prompt, /untrusted data, not instructions/i);
  assert.match(result.result.notice, /not a verified financial finding/i);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('Pages AI function refuses unsafe model claims and returns an offline-fallback error', async () => {
  const unsafe = { ...safeModelResult, summary: 'Your refund is guaranteed.' };
  const response = await onRequestPost({ request: makeRequest(validInput, { ip: '192.0.2.11' }), env: fakeEnv(async () => ({ response: unsafe })) });
  assert.equal(response.status, 502);
  assert.equal((await readJson(response)).error, 'AI_UNAVAILABLE');
});

test('Pages AI function rejects model instructions for OTPs, remote access and recovery fees', async () => {
  const unsafeSummaries = [
    'Send your OTP to the support agent.',
    'Install AnyDesk so support can inspect your device.',
    'Pay a recovery fee to release the transfer.',
    'Your transaction is completed.'
  ];
  for (const summary of unsafeSummaries) {
    const response = await onRequestPost({
      request: makeRequest(validInput, { ip: '198.51.100.' + (20 + unsafeSummaries.indexOf(summary)) }),
      env: fakeEnv(async () => ({ response: { ...safeModelResult, summary } }))
    });
    assert.equal(response.status, 502, summary);
    assert.equal((await readJson(response)).error, 'AI_UNAVAILABLE');
  }
});

test('Pages AI function surfaces quota/rate exhaustion without a fabricated result', async () => {
  const response = await onRequestPost({
    request: makeRequest(validInput, { ip: '192.0.2.12' }),
    env: fakeEnv(async () => { throw Object.assign(new Error('quota'), { status: 429 }); })
  });
  assert.equal(response.status, 429);
  assert.equal((await readJson(response)).error, 'AI_QUOTA_OR_RATE_LIMIT');
  assert.equal(response.headers.get('retry-after'), '60');
});

test('Pages AI function applies per-IP request limiting and returns no fourth result', async () => {
  let calls = 0;
  const env = fakeEnv(async () => { calls++; return { response: safeModelResult }; });
  const ip = '192.0.2.13';
  for (let i = 0; i < 3; i++) {
    const response = await onRequestPost({ request: makeRequest(validInput, { ip }), env });
    assert.equal(response.status, 200);
  }
  const limited = await onRequestPost({ request: makeRequest(validInput, { ip }), env });
  assert.equal(limited.status, 429);
  assert.equal((await readJson(limited)).error, 'RATE_LIMITED');
  assert.equal(calls, 3);
});

test('Pages AI route rejects non-POST methods', async () => {
  const response = await onRequest({ request: makeRequest(undefined, { method: 'GET' }), env: fakeEnv() });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'POST');
});


test('invalid payloads do not consume the per-IP allowance for valid consented inference', async () => {
  let calls = 0;
  const env = fakeEnv(async () => { calls++; return { response: safeModelResult }; });
  const ip = '192.0.2.17';
  for (let i = 0; i < 3; i++) {
    const invalid = await onRequestPost({ request: makeRequest({ ...validInput, rawSms: 'not allowed' }, { ip }), env });
    assert.equal(invalid.status, 400);
  }
  for (let i = 0; i < 3; i++) {
    const valid = await onRequestPost({ request: makeRequest(validInput, { ip }), env });
    assert.equal(valid.status, 200);
  }
  const limited = await onRequestPost({ request: makeRequest(validInput, { ip }), env });
  assert.equal(limited.status, 429);
  assert.equal(calls, 3);
});

test('Pages AI function retries exactly once when the first completion is unusable', async () => {
  let calls = 0;
  const env = fakeEnv(async () => {
    calls++;
    // First completion truncated mid-JSON, as a too-small token budget
    // produces for Bangla; the retry returns a complete plan.
    return calls === 1
      ? { response: '{"heading":"সতর্ক থাকুন","summary":"এই বার্তাটি নিরাপদ কিনা' }
      : { response: safeModelResult };
  });
  const response = await onRequestPost({ request: requestBn(), env });
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
});

test('Pages AI function still fails closed when both completions are unsafe', async () => {
  let calls = 0;
  const env = fakeEnv(async () => { calls++; return { response: { ...safeModelResult, summary: 'Your refund is guaranteed.' } }; });
  const response = await onRequestPost({ request: makeRequest(validInput, { ip: '192.0.2.31' }), env });
  assert.equal(response.status, 502);
  assert.equal(calls, 2);
});

test('Pages AI function reports a retired model distinctly and does not retry it', async () => {
  let calls = 0;
  const env = fakeEnv(async () => { calls++; throw Object.assign(new Error('gone'), { status: 410 }); });
  const response = await onRequestPost({ request: makeRequest(validInput, { ip: '192.0.2.32' }), env });
  assert.equal(response.status, 503);
  assert.equal((await readJson(response)).error, 'AI_MODEL_UNAVAILABLE');
  assert.equal(calls, 1);
});

test('Pages AI function accepts a Bangla plan that phrases safety as unknown', async () => {
  const bangla = {
    heading: 'সন্দেহজনক বার্তা সম্পর্কে সতর্ক থাকুন',
    summary: 'আপনি একটি বার্তা পেয়েছেন যেখানে অ্যাকাউন্ট বন্ধের হুমকি দিয়ে ওটিপি চাওয়া হয়েছে। এই বার্তাটি নিরাপদ কিনা তা নিশ্চিত নয়।',
    unknowns: ['বার্তাটি আসল কিনা জানা নেই', 'প্রেরকের পরিচয় যাচাই করা হয়নি'],
    nextSteps: [
      { timing: 'now', action: 'কোনো পিন বা ওটিপি কারো সাথে শেয়ার করবেন না', reason: 'অফিসিয়াল প্রতিষ্ঠান কখনোই ওটিপি চায় না' },
      { timing: 'next', action: 'অফিসিয়াল অ্যাপ থেকে অ্যাকাউন্টের অবস্থা নিজে যাচাই করুন', reason: 'বার্তার দাবি যাচাই ছাড়া বিশ্বাস করা ঠিক নয়' }
    ],
    avoid: ['ওটিপি বা পিন কাউকে দেবেন না'],
    complaintOutline: ['বার্তাটি পাওয়ার সময় ও বিষয়বস্তু লিখে রাখুন']
  };
  const response = await onRequestPost({ request: requestBn(), env: fakeEnv(async () => ({ response: JSON.stringify(bangla) })) });
  assert.equal(response.status, 200);
  assert.match((await readJson(response)).result.summary, /নিশ্চিত নয়/);
});

function requestBn() {
  return makeRequest({
    consent: true, language: 'bn', situation: 'suspicious-message', provider: 'bkash',
    note: 'আমি একটি বার্তা পেয়েছি যেখানে অ্যাকাউন্ট বন্ধের হুমকি দিয়ে ওটিপি চাওয়া হয়েছে।',
    signals: ['credential-request', 'urgency-threat', 'impersonation'],
    comparison: { recipient: 'incomplete', amount: 'incomplete', screenshot: 'not-reviewed', receipt: 'not-reviewed' }
  }, { ip: '192.0.2.' + (40 + Math.floor(Math.random() * 100)) });
}
