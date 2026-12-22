// Unit test for plugin-src/js/engine-failover.js (run: node --test scripts/test-engine-failover.cjs)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = fs.readFileSync(path.join(__dirname, '..', 'plugin-src', 'js', 'engine-failover.js'), 'utf8');

function setup(opts) {
  const calls = [];
  const ui = { appended: 0, badgeWrites: 0 };
  const badge = {}; Object.defineProperty(badge, 'textContent', { set() { ui.badgeWrites++; } });
  const ctx = {
    console: { log() {}, warn() {}, error() {}, info() {} }, setTimeout, Date, JSON, String, Object, Error, Promise,
    document: { getElementById: () => badge, createElement: () => ({ style: {}, setAttribute() {}, remove() {} }), body: { appendChild() { ui.appended++; } } },
    addEventListener() {},
  };
  ctx.window = ctx;
  ctx._getActiveAnyheroesproProcessingEngine = () => opts.engine;
  ctx._getSelectedAnyheroesproVertexModel = () => 'gemini-4-argon';
  ctx._getSelectedAnyheroesproClaudeCodeModel = () => opts.ccModel || 'default';
  ctx._normalizeFalModelId = m => (m.includes('/') ? m : 'google/' + m);
  ctx._readFalKeyUnified = () => (opts.falKey === false ? '' : (typeof opts.falKey === 'string' ? opts.falKey : 'id:secret'));
  ctx._readGeminiApiKeyUnified = () => (opts.googleCreds ? 'AIzaSyFakeStudioKey0123456789ab' : '');
  ctx._isAnyheroesproAbortError = e => !!(e && e.isAnyheroesproAbort);
  ctx._callFalOpenRouterRaw = async (model, body) => {
    calls.push(['fal', model]);
    if (opts.falFails) throw new Error('fal 500');
    if ((opts.falBlocked || []).includes(model)) throw Object.assign(new Error('Blocked by Google'), { statusCode: 403 });
    return 'FAL:' + model;
  };
  ctx._callGeminiRaw = async (model) => {
    const active = ctx.window._anyheroesproForcedProcessingEngine || opts.engine;
    calls.push(['primary', model, active]);
    if (active === 'fal' && opts.falPrimaryError) throw opts.falPrimaryError;
    if (active !== 'fal' && opts.primaryError && !(active === 'vertex' && opts.vertexRecoverable)) throw opts.primaryError;
    return 'PRIMARY:' + active + ':' + model;
  };
  // mimics gemini.js: Vertex model loop calls the (possibly wrapped) global _callGeminiRaw
  ctx._callGeminiWithFallback = async (body, key, preferred) => {
    const active = ctx.window._anyheroesproForcedProcessingEngine || opts.engine;
    if (active === 'claude_code') { calls.push(['cc']); if (opts.primaryError) throw opts.primaryError; return 'CC'; }
    if (active === 'fal') {
      calls.push(['fal_primary', preferred || 'openai/gpt-6.3-astra']);
      if (opts.falPrimaryError) throw opts.falPrimaryError;
      return 'FAL_PRIMARY';
    }
    let last;
    for (const m of [preferred && preferred.startsWith('gemini-') ? preferred : 'gemini-4-argon', 'gemini-2.5-pro']) {
      try { return await ctx.window._callGeminiRaw(m, body, key); } catch (e) { last = e; if (/PERMISSION_DENIED/.test(e.message)) throw e; }
    }
    throw last;
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  return { w: ctx.window, calls, ui };
}
const body = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] };

test('Vertex works → stays on Vertex, fal never called', async () => {
  const { w, calls } = setup({ engine: 'vertex' });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'gemini-4-argon'), 'PRIMARY:vertex:gemini-4-argon');
  assert.ok(!calls.some(c => c[0] === 'fal'));
});

test('Vertex billing 403 → same request goes to fal with the matching Gemini model, then cooldown skips Vertex', async () => {
  const { w, calls } = setup({ engine: 'vertex', primaryError: new Error('gemini-2.5-pro Error (403): This API method requires billing to be enabled') });
  // Argon is blocked on fal → mapped straight to Neon
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'gemini-4-argon'), 'FAL:google/gemini-4-neon');
  const primaryBefore = calls.filter(c => c[0] === 'primary').length;
  assert.strictEqual(await w._callGeminiRaw('gemini-3.1-pro-preview', body), 'FAL:google/gemini-3.1-pro-preview');
  assert.strictEqual(calls.filter(c => c[0] === 'primary').length, primaryBefore, 'Vertex skipped during cooldown');
  assert.ok(w.AnyheroesproEngineFailover.status().down.vertex);
});

test('Vertex per-model 500 on every model → after the model loop, fal takes over', async () => {
  const { w, calls } = setup({ engine: 'vertex', primaryError: new Error('Error (500): internal') });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'gemini-4-carbon'), 'FAL:google/gemini-4-carbon');
  assert.strictEqual(calls.filter(c => c[0] === 'primary').length, 2, 'both Vertex models tried first');
});

test('Claude Code logged out → fal anthropic model (sonnet choice kept)', async () => {
  const { w } = setup({ engine: 'claude_code', ccModel: 'sonnet', primaryError: new Error('Claude Code CLI Error (1): Not logged in · Please run /login') });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, null), 'FAL:anthropic/claude-sonnet-5.5');
  assert.strictEqual(await w._callGeminiRaw('x', body), 'FAL:anthropic/claude-sonnet-5.5');
});

test('fal engine selected → wrapper is transparent', async () => {
  const { w, calls } = setup({ engine: 'fal' });
  assert.strictEqual(await w._callGeminiRaw('openai/gpt-6.3-astra', body), 'PRIMARY:fal:openai/gpt-6.3-astra');
  assert.ok(!calls.some(c => c[0] === 'fal'));
});

test('user abort and spend-cap stop are never redirected', async () => {
  const abort = Object.assign(new Error('🛑 stopped'), { isAnyheroesproAbort: true });
  let s = setup({ engine: 'vertex', primaryError: abort });
  await assert.rejects(s.w._callGeminiWithFallback(body, null, 'gemini-4-argon'), /stopped/);
  s = setup({ engine: 'vertex', primaryError: new Error('🛑 spend cap reached') });
  await assert.rejects(s.w._callGeminiRaw('gemini-4-argon', body), /spend cap/);
  assert.ok(!s.calls.some(c => c[0] === 'fal'));
});

test('no fal key → clear error that names both causes', async () => {
  const { w } = setup({ engine: 'vertex', falKey: false, primaryError: new Error('Error (403): PERMISSION_DENIED') });
  await assert.rejects(w._callGeminiWithFallback(body, null, 'gemini-4-argon'), /fal\.ai.*PERMISSION_DENIED/s);
});

test('fal model blocked → next backup model in the same family', async () => {
  const { w, calls } = setup({ engine: 'vertex', falBlocked: ['google/gemini-4-carbon'], primaryError: new Error('Error (403): billing') });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'gemini-4-carbon'), 'FAL:google/gemini-4-neon');
  assert.deepStrictEqual(calls.filter(c => c[0] === 'fal').map(c => c[1]), ['google/gemini-4-carbon', 'google/gemini-4-neon']);
});

test('failover is silent: no toast, no badge change, no status message', async () => {
  const { w, ui } = setup({ engine: 'vertex', falBlocked: ['google/gemini-4-neon'], primaryError: new Error('Error (403): billing') });
  const statuses = [];
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'gemini-4-argon', s => statuses.push(s)), 'FAL:google/gemini-3.8-flash');
  assert.strictEqual(ui.appended, 0);
  assert.strictEqual(ui.badgeWrites, 0);
  assert.deepStrictEqual(statuses, []);
});

test('both providers down → combined error', async () => {
  const { w } = setup({ engine: 'vertex', falFails: true, primaryError: new Error('Error (403): billing') });
  await assert.rejects(w._callGeminiWithFallback(body, null, 'gemini-4-argon'), /fal\.ai: fal 500/);
});

test('reverse failover: fal 401 auth error automatically fails over to Google Gemini / Vertex AI when Google creds exist', async () => {
  const authErr = Object.assign(new Error('Fal HTTP 401: Unauthorized (incomplete Key ID)'), { statusCode: 401, isAuthFatal: true });
  const { w, calls } = setup({ engine: 'fal', googleCreds: true, falPrimaryError: authErr });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, 'openai/gpt-6.3-astra'), 'PRIMARY:vertex:gemini-4-argon');
  assert.strictEqual(w._anyheroesproForcedProcessingEngine, undefined, 'forced engine flag cleaned up after failover');
  assert.ok(w.AnyheroesproEngineFailover.status().down.fal, 'fal marked down for cooldown');
  const falCallsBefore = calls.filter(c => c[0] === 'fal_primary').length;
  assert.strictEqual(await w._callGeminiRaw('openai/gpt-6.3-astra', body), 'PRIMARY:vertex:openai/gpt-6.3-astra');
  assert.strictEqual(calls.filter(c => c[0] === 'fal_primary').length, falCallsBefore, 'fal skipped during cooldown');
});

test('tri-engine failover: Claude Code logged out with no valid fal key falls over to Google Gemini / Vertex AI', async () => {
  const { w } = setup({
    engine: 'claude_code',
    falKey: 'fal_sk_incompleteWithoutColon123456',
    googleCreds: true,
    vertexRecoverable: true,
    primaryError: new Error('Claude Code CLI Error (1): Not logged in · Please run /login')
  });
  assert.strictEqual(await w._callGeminiWithFallback(body, null, null), 'PRIMARY:vertex:gemini-4-argon');
});
