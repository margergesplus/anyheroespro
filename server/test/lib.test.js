import test from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, createRateLimiter, cached, escapeHtml } from '../src/lib.js';

test('validateContact accepts a good message', () => {
  const r = validateContact({ name: 'Mina', email: 'mina@example.com', topic: 'support', message: 'Captions are amazing, thanks!' });
  assert.equal(r.ok, true);
  assert.equal(r.value.topic, 'support');
});

test('validateContact rejects bad email, short message and unknown topic', () => {
  const r = validateContact({ name: 'M', email: 'nope', topic: 'hack', message: 'hi' });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['email', 'message', 'name']);
  assert.equal(r.value.topic, 'other');
});

test('validateContact flags honeypot', () => {
  const r = validateContact({ name: 'Bot', email: 'b@x.io', message: 'buy cheap things now', website: 'http://spam' });
  assert.equal(r.errors.bot, 'rejected');
});

test('rate limiter blocks after max within window, then resets', () => {
  const check = createRateLimiter({ windowMs: 1000, max: 2 });
  assert.equal(check('a', 0).allowed, true);
  assert.equal(check('a', 10).allowed, true);
  assert.equal(check('a', 20).allowed, false);
  assert.equal(check('a', 1500).allowed, true);
});

test('cached serves stale value when producer fails', async () => {
  let n = 0;
  const get = cached(async () => { n += 1; if (n > 1) throw new Error('down'); return 'v1'; }, 0);
  assert.equal(await get(), 'v1');
  assert.equal(await get(), 'v1');
});

test('escapeHtml escapes markup', () => {
  assert.equal(escapeHtml('<b>"x"&</b>'), '&lt;b&gt;&quot;x&quot;&amp;&lt;/b&gt;');
});
