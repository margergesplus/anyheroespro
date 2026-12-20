'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

function loadKeystoreInTempHome() {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'ahp-ks-test-'));
  const code = fs.readFileSync(path.join(__dirname, '..', 'plugin-src', 'js', 'keystore.js'), 'utf8');
  const mod = { exports: {} };
  const ctx = {
    require,
    module: mod,
    exports: mod.exports,
    Buffer,
    console: { log() {}, warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    process: {
      pid: process.pid,
      env: { ANYHEROESPRO_HOME_OVERRIDE: tmpHome }
    }
  };
  vm.runInNewContext(code, ctx);
  return { ks: mod.exports, tmpHome, env: ctx.process.env };
}

test('direct-text vault distinctly encrypts Google Gemini (AIza), Google Vertex AI (AQ.), fal.ai, Deepgram & Claude keys without folder scanning', () => {
  const { ks, tmpHome, env } = loadKeystoreInTempHome();
  try {
    // Even if a stray keys/keys.txt exists on disk, direct-text vault ignores folder scanning completely!
    const strayDir = path.join(tmpHome, 'keys');
    fs.mkdirSync(strayDir, { recursive: true });
    fs.writeFileSync(path.join(strayDir, 'keys.txt'), 'FAL_KEY=stray_folder_key:should_be_ignored\n', 'utf8');
    assert.equal(ks.getFalKey(), '', 'folder scanning must be disabled in direct-text vault');

    const fakeGemini = 'AIzaSy' + 'TestStudioKey0123456789abcdefgh';
    const fakeVertex = 'AQ.' + 'Ab8RN6Lr8jbTestVertexKey0123456789ab';
    const fakeFal = 'fal_sk_' + 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const fakeDg = '0123456789abcdef0123456789abcdef01234567';
    const fakeClaude = 'sk-ant-api03-testkey0123456789abcdef';

    ks.saveKeys({
      gemini: fakeGemini,
      vertexApiKey: fakeVertex,
      fal: fakeFal,
      deepgram: fakeDg,
      claude: fakeClaude
    });

    const encRaw = fs.readFileSync(path.join(tmpHome, 'keys.enc'), 'utf8');
    for (const secret of [fakeGemini, fakeVertex, fakeFal, fakeDg, fakeClaude]) {
      assert.ok(!encRaw.includes(secret), 'raw secret must never appear unencrypted on disk');
    }

    const loaded = ks.loadKeys();
    assert.equal(loaded.gemini, fakeGemini);
    assert.equal(loaded.vertexApiKey, fakeVertex);
    assert.equal(loaded.fal, fakeFal);
    assert.equal(loaded.deepgram, fakeDg);
    assert.equal(loaded.claude, fakeClaude);
    assert.equal(env.GEMINI_API_KEY, fakeGemini);
    assert.equal(env.VERTEX_API_KEY, fakeVertex);
    assert.equal(env.FAL_KEY, fakeFal);

    const has = ks.hasKeys();
    assert.equal(has.geminiApiKey, true);
    assert.equal(has.vertexApiKey, true);
    assert.equal(has.vertex, true);

    const masked = ks.maskedStatus();
    assert.equal(masked.gemini.configured, true);
    assert.equal(masked.vertex.configured, true);
    assert.equal(masked.vertex.kind, 'api-key');
    assert.ok(masked.gemini.mask.startsWith('AIza••••'));
    assert.ok(masked.vertex.mask.startsWith('AQ.A••••'));

    // Cross-paste safety: pasting AQ. into gemini routes to vertexApiKey automatically
    ks.clearSavedKeys();
    ks.saveKeys({ gemini: fakeVertex });
    assert.equal(ks.getGeminiKey(), '');
    assert.equal(ks.getVertexApiKey(), fakeVertex);
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('Chat Pro routes Google Gemini (AI Studio) to generativelanguage.googleapis.com and Google Vertex AI (AQ.) to aiplatform.googleapis.com', async () => {
  const chatSrc = fs.readFileSync(path.join(__dirname, '..', 'plugin-src', 'js', 'anyheroes-chat-service.js'), 'utf8');
  const seen = [];
  let mode = 'api-key';
  const modules = {
    service: { createService: deps => deps },
    director: require('../plugin-src/bridge/chat-director.cjs'),
    actions: { createActions: d => d },
    media: { createMedia: () => ({}) },
    policy: {},
    transport: { createTransport: () => ({ call() {}, close() {} }) },
    store: { createStore: () => ({}) }
  };
  const w = {
    CSInterface: function () { this.getSystemPath = () => '/fixture'; },
    addEventListener() {},
    require: f => f === 'path' ? path : modules[path.basename(f, '.cjs').slice(5)],
    AnyheroesproSharedState: { getSnapshot: () => ({ permissions: { fullEditingAccess: true, allowPaidExternalCredits: true } }) },
    AnyheroesChatActivity: {},
    AnyheroesStudio: { openMode: () => true },
    AnyheroesproCostGuard: { checkSpendCapOrThrow() {} },
    AnyheroesproKeystore: {
      hasKeys: () => ({ gemini: true, geminiApiKey: true, vertex: true, vertexApiKey: true, fal: false }),
      loadKeys: () => ({
        gemini: 'AIzaSyFakeStudioKey1234567890',
        vertexApiKey: 'AQ.FakeVertexPlatformKey1234567890',
        geminiAuthMode: mode,
        vertexKeyPath: ''
      }),
      getGeminiKey: () => 'AIzaSyFakeStudioKey1234567890',
      getVertexApiKey: () => 'AQ.FakeVertexPlatformKey1234567890',
      getFalKey: () => ''
    },
    __AHP_VERTEX_JSON: () => '',
    _getActiveAnyheroesproProcessingEngine: () => 'vertex',
    _getSelectedAnyheroesproVertexModel: () => 'gemini-2.5-flash',
    fetch: async (url, options) => {
      seen.push({ url, headers: options.headers });
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] })
      };
    }
  };
  w.window = w;
  vm.runInNewContext(chatSrc, w);

  // 1) Explicit Google Gemini AI Studio choice
  await w.AnyheroesChatService.complete({ messages: [{ role: 'user', content: 'Hi' }] }, { model: 'gemini-api/gemini-2.5-pro' });
  assert.equal(seen[0].url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent');
  assert.equal(seen[0].headers['x-goog-api-key'], 'AIzaSyFakeStudioKey1234567890');

  // 2) Explicit Google Vertex AI Platform choice
  await w.AnyheroesChatService.complete({ messages: [{ role: 'user', content: 'Hi' }] }, { model: 'vertex-api/gemini-2.5-pro' });
  assert.equal(seen[1].url, 'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-pro:generateContent');
  assert.equal(seen[1].headers['x-goog-api-key'], 'AQ.FakeVertexPlatformKey1234567890');

  // 3) Panel mode switches cleanly between AI Studio and Vertex AI Platform
  mode = 'vertex';
  await w.AnyheroesChatService.complete({ messages: [{ role: 'user', content: 'Hi' }] }, { model: 'panel' });
  assert.equal(seen[2].url, 'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent');
  assert.equal(seen[2].headers['x-goog-api-key'], 'AQ.FakeVertexPlatformKey1234567890');
});

test('chat-director isPrivate redacts both AI Studio (AIza...) and Vertex AI (AQ....) keys from chat history', () => {
  const director = require('../plugin-src/bridge/chat-director.cjs');
  assert.equal(director.isPrivate('AIzaSyFakeStudioKey0123456789abcdef'), true);
  assert.equal(director.isPrivate('AQ.Ab8RN6Lr8jbFakeVertexKey0123456789'), true);
  assert.equal(director.isPrivate('fal_sk_0123456789abcdef0123456789'), true);
  assert.equal(director.isPrivate('Summarize my timeline clips'), false);
});
