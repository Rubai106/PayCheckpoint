import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// js/copilot.js is a browser script; load it in a bare context with only the
// language state it reads, so the deterministic offline plan is unit-tested
// exactly as shipped.
const source = await readFile(new URL('../js/copilot.js', import.meta.url), 'utf8');
function loadOffline(lang) {
  const sandbox = { S: { lang }, console };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.createOfflineCopilotResult;
}
const base = {
  language: 'en', situation: 'after-payment', provider: 'bkash', note: '', signals: [],
  comparison: { recipient: 'match', amount: 'match', screenshot: 'not-reviewed', receipt: 'not-reviewed' }
};

test('offline after-payment plan names an amount conflict as the key unknown', () => {
  const create = loadOffline('en');
  const result = create({ ...base, comparison: { ...base.comparison, amount: 'mismatch' } });
  assert.match(result.unknowns.join(' '), /Which amount actually left your account is not established/);
  const recipient = create({ ...base, comparison: { ...base.comparison, recipient: 'mismatch' } });
  assert.match(recipient.unknowns.join(' '), /Who received the money is not established/);
  const matching = create(base);
  assert.doesNotMatch(matching.unknowns.join(' '), /actually left your account/);
});

test('offline after-payment conflict unknown is present in Bangla too', () => {
  const create = loadOffline('bn');
  const result = create({ ...base, language: 'bn', comparison: { ...base.comparison, amount: 'mismatch' } });
  assert.match(result.unknowns.join(' '), /প্রকৃতপক্ষে কত টাকা/);
});

test('offline suspicious-message plan does not over-alarm when no warning pattern was recorded', () => {
  const create = loadOffline('en');
  const benign = create({ ...base, situation: 'suspicious-message', signals: [] });
  assert.match(benign.nextSteps[0].action, /No local warning pattern was recorded/);
  assert.match(benign.nextSteps[0].reason, /does not authenticate the sender/);
  const flagged = create({ ...base, situation: 'suspicious-message', signals: ['credential-request'] });
  assert.match(flagged.nextSteps[0].action, /Do not send money, disclose credentials/);
});
