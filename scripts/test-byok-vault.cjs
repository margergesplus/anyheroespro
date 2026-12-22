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
    const fakeFal = 'fal_sk_' + 'a1b2c3d4e5f60718293a4b5c6d7e8f90:secret9876543210abcdef';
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

test('Chat Pro retries HTTP 404 on retired AI Studio model (gemini-2.5-pro) with gemini-2.5-flash', async () => {
  const chatSrc = fs.readFileSync(path.join(__dirname, '..', 'plugin-src', 'js', 'anyheroes-chat-service.js'), 'utf8');
  const seen = [];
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
      hasKeys: () => ({ gemini: true, geminiApiKey: true, vertex: false, vertexApiKey: false, fal: false }),
      loadKeys: () => ({ gemini: 'AIzaSyFakeStudioKey1234567890', geminiAuthMode: 'api-key' }),
      getGeminiKey: () => 'AIzaSyFakeStudioKey1234567890',
      getVertexApiKey: () => '',
      getFalKey: () => ''
    },
    __AHP_VERTEX_JSON: () => '',
    _getActiveAnyheroesproProcessingEngine: () => 'vertex',
    _getSelectedAnyheroesproVertexModel: () => 'gemini-4-argon',
    fetch: async (url) => {
      seen.push(url);
      if (url.includes('gemini-2.5-pro:generateContent')) {
        return { ok: false, status: 404, json: async () => ({ error: { message: 'models/gemini-2.5-pro is no longer available to new users' } }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] })
      };
    }
  };
  w.window = w;
  vm.runInNewContext(chatSrc, w);

  const res = await w.AnyheroesChatService.complete({ messages: [{ role: 'user', content: 'Hi' }] }, { model: 'gemini-api/gemini-2.5-pro' });
  assert.equal(res.model, 'gemini-2.5-flash');
  assert.deepEqual(seen, [
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent',
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
  ]);
});

test('fal.ai incomplete Key ID (without :secret) is rejected by keystore & keys-center, while full fal_sk_id:secret is preserved intact', async () => {
  const { ks, tmpHome } = loadKeystoreInTempHome();
  try {
    const keyIdOnly = 'fal_sk_' + '206a3826cccf4e1f89a59c8c6f549748';
    const fullFalKey = keyIdOnly + ':038f9a8b7c6d5e4f3a2b1c0d9e8f93da';

    assert.equal(ks.isIncompleteFalKeyId(keyIdOnly), true);
    assert.equal(ks.isValidFalKeyShape(keyIdOnly), false);
    assert.equal(ks.isIncompleteFalKeyId(fullFalKey), false);
    assert.equal(ks.isValidFalKeyShape(fullFalKey), true);

    const badVerify = await ks.verifyProviderKey('fal', keyIdOnly);
    assert.equal(badVerify.ok, false);
    assert.match(badVerify.error, /Key ID|:secret/);

    // Verify keys-center.js does NOT strip fal_sk_<id>: when reading input, and blocks saving Key-ID-only
    const kcSrc = fs.readFileSync(path.join(__dirname, '..', 'plugin-src', 'js', 'keys-center.js'), 'utf8');
    const elements = {};
    let domReady = null;
    const makeEl = (id) => ({
      id, value: '', textContent: '', className: '', dataset: {}, hidden: true,
      classList: { add() {}, toggle() {} },
      addEventListener(ev, fn) { this['_on_' + ev] = fn; },
      getAttribute(k) { return this[k] || ''; },
      insertBefore() {}, appendChild() {}, focus() {}
    });
    for (const id of [
      'ahpInputGemini', 'ahpInputVertex', 'ahpInputFal', 'ahpInputClaude', 'ahpInputDeepgram',
      'ahpMaskGemini', 'ahpMaskVertex', 'ahpMaskFal', 'ahpMaskClaude', 'ahpMaskDeepgram',
      'ahpResultGemini', 'ahpResultVertex', 'ahpResultFal', 'ahpResultClaude', 'ahpResultDeepgram',
      'ahpKeysFeedback', 'ahpKeysStatus', 'ahpKeysDot', 'ahpKeysPillText', 'ahpKeysBtn', 'ahpKeysModal'
    ]) elements[id] = makeEl(id);
    const saveFalBtn = Object.assign(makeEl('saveFalBtn'), { 'data-vault-save': 'fal', getAttribute: k => k === 'data-vault-save' ? 'fal' : '' });
    const doc = {
      documentElement: { lang: 'ar' },
      activeElement: null,
      getElementById: id => elements[id] || null,
      createElement: tag => makeEl(tag),
      createTextNode: t => ({ textContent: t }),
      querySelectorAll: sel => sel === '[data-vault-save]' ? [saveFalBtn] : [],
      addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') domReady = fn; }
    };
    const win = { AnyheroesproKeystore: ks, addEventListener() {}, document: doc };
    vm.runInNewContext(kcSrc, { window: win, document: doc, setTimeout, clearTimeout });
    if (domReady) domReady();

    // 1) Incomplete Key ID rejected on save
    elements.ahpInputFal.value = keyIdOnly;
    saveFalBtn._on_click();
    assert.equal(ks.getFalKey(), '', 'must not save incomplete fal Key ID without :secret');
    assert.match(elements.ahpResultFal.textContent, /Key ID|:secret/);

    // 2) Full fal_sk_<id>:<secret> preserved 100% intact without truncating `fal_sk_<id>:`
    elements.ahpInputFal.value = fullFalKey;
    saveFalBtn._on_click();
    assert.equal(ks.getFalKey(), fullFalKey, 'full fal_sk_id:secret must not be truncated at colon');

    // 3) Explicit FAL_KEY=fal_sk_<id>:<secret> strips only FAL_KEY= and preserves full key
    elements.ahpInputFal.value = 'FAL_KEY="' + fullFalKey + '"';
    saveFalBtn._on_click();
    assert.equal(ks.getFalKey(), fullFalKey);
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('pasting raw Vertex Service Account JSON materializes vertex-sa.local.json (0600) so __AHP_VERTEX_JSON() resolves a real file path', () => {
  const { ks, tmpHome } = loadKeystoreInTempHome();
  try {
    const saJson = JSON.stringify({
      type: 'service_account',
      project_id: 'demo-vertex-proj',
      private_key_id: 'kid123',
      private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQC\n-----END PRIVATE KEY-----\n',
      client_email: 'sa@demo-vertex-proj.iam.gserviceaccount.com'
    });
    ks.saveKeys({ vertexApiKey: saJson, geminiAuthMode: 'vertex' });
    const loaded = ks.loadKeys();
    const expectedPath = path.join(tmpHome, 'vertex-sa.local.json');
    assert.equal(loaded.vertexKeyPath, expectedPath);
    assert.ok(fs.existsSync(expectedPath), 'vertex-sa.local.json must exist on disk for OAuth readers');
    assert.equal(JSON.parse(fs.readFileSync(expectedPath, 'utf8')).project_id, 'demo-vertex-proj');
  } finally {
    fs.rmSync(tmpHome, { recursive: true, force: true });
  }
});

test('gemini.js maps retired AI Studio models to gemini-2.5-flash, ignores incomplete fal Key ID, and multi-engine ASR fails over immediately without uploading', async () => {
  const geminiCode = fs.readFileSync(path.join(__dirname, '..', 'plugin', 'js', 'gemini.js'), 'utf8');
  const asrCode = fs.readFileSync(path.join(__dirname, '..', 'plugin', 'js', 'anyheroespro-multi-engine-asr.js'), 'utf8');
  let requestedHost = '', requestedPath = '', uploadCalled = false;
  const fakeHttps = {
    request(opts, cb) {
      requestedHost = opts.hostname;
      requestedPath = opts.path;
      const EventEmitter = require('node:events');
      const req = new EventEmitter();
      req.write = () => {};
      req.setTimeout = () => {};
      req.destroy = () => {};
      req.end = () => {
        const res = new EventEmitter();
        res.statusCode = 200;
        res.headers = {};
        cb(res);
        res.emit('data', Buffer.from(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'OK' }] } }] })));
        res.emit('end');
      };
      return req;
    }
  };
  const storage = new Map([['anyheroespro_processing_engine', 'fal']]);
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    Buffer, URL, setTimeout, clearTimeout, Math, Date, JSON, Promise, Object, Array, String, Number, Boolean, RegExp, Error, Int16Array,
    localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, String(v)), removeItem: k => storage.delete(k) },
    require: mod => mod === 'https' ? fakeHttps : require(mod),
    AnyheroesproKeystore: {
      getFalKey: () => 'fal_sk_incompleteKeyIdWithoutSecret12345',
      requireFalKey: () => 'fal_sk_incompleteKeyIdWithoutSecret12345',
      getGeminiKey: () => 'AIzaSyFakeStudioKey0123456789abcdefgh',
      getVertexApiKey: () => '',
      getDeepgramKey: () => 'dg_fake_key',
      getClaudeKey: () => '',
      loadKeys: () => ({
        fal: 'fal_sk_incompleteKeyIdWithoutSecret12345',
        gemini: 'AIzaSyFakeStudioKey0123456789abcdefgh',
        geminiAuthMode: 'api-key'
      }),
      hasKeys: () => ({ gemini: true, geminiApiKey: true, fal: false, vertex: false, deepgram: true })
    },
    __AHP_VERTEX_JSON: () => '',
    transcribeAudio: async () => [{ word: 'مرحباً', start: 0.1, end: 0.5, confidence: 0.99 }]
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(geminiCode, ctx);
  vm.runInContext(asrCode, ctx);

  // 1) Stale `fal` in localStorage is ignored because fal key lacks `:secret` -> selects `vertex` (Google Gemini)
  assert.equal(ctx._getActiveAnyheroesproProcessingEngine(), 'vertex');

  // 2) Calling _callGeminiRaw with gemini-4-argon or gemini-2.5-pro on plain AI Studio key routes to gemini-2.5-flash (not 404 gemini-2.5-pro!)
  assert.equal(ctx._resolveUpstreamGeminiModelName('gemini-4-argon', true), 'gemini-2.5-flash');
  assert.equal(ctx._resolveUpstreamGeminiModelName('gemini-2.5-pro', true), 'gemini-2.5-flash');
  assert.equal(ctx._resolveUpstreamGeminiModelName('gemini-2.0-flash', true), 'gemini-2.5-flash');
  assert.equal(ctx._resolveUpstreamGeminiModelName('gemini-4-argon', false), 'gemini-2.5-pro');
  await ctx._callGeminiRaw('gemini-4-argon', { contents: [{ role: 'user', parts: [{ text: 'OK' }] }] }, 'AIzaSyFakeStudioKey0123456789abcdefgh');
  assert.equal(requestedHost, 'generativelanguage.googleapis.com');
  assert.equal(requestedPath, '/v1beta/models/gemini-2.5-flash:generateContent');

  // 3) Multi-engine ASR with incomplete fal_sk_ Key ID immediately fails over to Deepgram Nova-3 without initiating Fal storage upload
  fakeHttps.request = () => { uploadCalled = true; throw new Error('Should not upload to Fal with incomplete Key ID'); };
  const words = await ctx.AnyheroesproMultiEngineAsr.transcribeRawWithEngine('dummy.wav', 'scribe_v2', {});
  assert.equal(uploadCalled, false, 'must reject incomplete fal Key ID before uploading audio');
  assert.equal(words[0].text, 'مرحباً');
});

test('chat-director isPrivate redacts both AI Studio (AIza...) and Vertex AI (AQ....) keys from chat history', () => {
  const director = require('../plugin-src/bridge/chat-director.cjs');
  assert.equal(director.isPrivate('AIzaSyFakeStudioKey0123456789abcdef'), true);
  assert.equal(director.isPrivate('AQ.Ab8RN6Lr8jbFakeVertexKey0123456789'), true);
  assert.equal(director.isPrivate('fal_sk_0123456789abcdef0123456789'), true);
  assert.equal(director.isPrivate('Summarize my timeline clips'), false);
});
