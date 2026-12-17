import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'ahp-'));
process.env.INBOX_FILE = join(dir, 'inbox.jsonl');
process.env.SMTP_USER = '';
const { handle } = await import('../src/index.js');

function start() {
  return new Promise(r => { const s = http.createServer(handle).listen(0, () => r(s)); });
}

test('health, contact (inbox fallback), validation and static site', async () => {
  const s = await start();
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.mail, 'inbox');

    const bad = await fetch(`${base}/api/contact`, { method: 'POST', body: JSON.stringify({ name: '', email: 'x' }) });
    assert.equal(bad.status, 422);

    const good = await fetch(`${base}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Mina', email: 'mina@example.com', topic: 'feature', message: 'Please add more caption styles.' }),
    });
    assert.equal(good.status, 200);
    assert.equal((await good.json()).channel, 'inbox');
    assert.match(readFileSync(process.env.INBOX_FILE, 'utf8'), /more caption styles/);

    const clip = await fetch(`${base}/assets/img/anyheroespro-motion.thinking.webm`);
    assert.equal(clip.status, 200);
    assert.equal(clip.headers.get('content-type'), 'video/webm');
    assert.ok((await clip.arrayBuffer()).byteLength > 1000);
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /anyheroespro/);

    const traversal = await fetch(`${base}/..%2F..%2Fpackage.json`);
    assert.notEqual(traversal.status, 200);
  } finally {
    s.close();
  }
});
