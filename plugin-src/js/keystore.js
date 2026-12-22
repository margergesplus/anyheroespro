// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro — Personal Direct-Text Encrypted Key Vault (v1.6.0)
// MarGerges Plus · MIT
//
// Direct-text only (no folder scanning, no file paths required):
//   • Google Gemini (AI Studio) — personal account key (`AIza...`)
//       → https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent
//   • Google Vertex AI Platform — direct Vertex API key (`AQ....`) or pasted JSON string
//       → https://aiplatform.googleapis.com/v1/publishers/google/models/{model}:generateContent
//   • fal.ai Cloud — (`key_id:key_secret` or `fal_sk_...`)
//   • Deepgram Nova-3 — speech-to-text API key
//   • Anthropic Claude — (`sk-ant-...`)
//
// Stored encrypted (AES-256-GCM, bound to device + OS user) in
// ~/.anyheroespro/keys.enc (mode 0600). Strictly personal per user;
// never stored inside the plugin folder or repository.
// ═══════════════════════════════════════════════════════════════════════════

var _crypto = require('crypto');
var _fs = require('fs');
var _path = require('path');
var _os = require('os');
var _https = require('https');

var _KEYSTORE_DIR = (typeof process !== 'undefined' && process.env && process.env.ANYHEROESPRO_HOME_OVERRIDE)
    ? _path.resolve(process.env.ANYHEROESPRO_HOME_OVERRIDE)
    : _path.join(_os.homedir(), '.anyheroespro');
var _KEY_FILE = _path.join(_KEYSTORE_DIR, 'keys.enc');
var _VERTEX_SA_FILE = _path.join(_KEYSTORE_DIR, 'vertex-sa.local.json');
var _ALGORITHM = 'aes-256-gcm';

var _ENV_MAP = {
    DEEPGRAM_API_KEY: 'deepgram', DEEPGRAM_KEY: 'deepgram', DEEPGRAM: 'deepgram',
    GEMINI_API_KEY: 'gemini', GOOGLE_AI_STUDIO_KEY: 'gemini', GOOGLE_API_KEY: 'gemini', GEMINI_KEY: 'gemini', GEMINI: 'gemini',
    VERTEX_API_KEY: 'vertexApiKey', GOOGLE_VERTEX_API_KEY: 'vertexApiKey', VERTEX_KEY: 'vertexApiKey', VERTEX: 'vertexApiKey',
    FAL_KEY: 'fal', FAL_API_KEY: 'fal', FAL: 'fal',
    ANTHROPIC_API_KEY: 'claude', CLAUDE_API_KEY: 'claude', CLAUDE: 'claude',
    GEMINI_AUTH_MODE: 'geminiAuthMode', VERTEX_REGION: 'vertexRegion'
};
var _PROCESS_ENV = {
    fal: 'FAL_KEY',
    deepgram: 'DEEPGRAM_API_KEY',
    gemini: 'GEMINI_API_KEY',
    vertexApiKey: 'VERTEX_API_KEY',
    claude: 'ANTHROPIC_API_KEY'
};

function isIncompleteFalKeyId(val) {
    var s = String(val || '').trim();
    return /^fal_sk_[A-Za-z0-9_\-]{16,}$/i.test(s) && s.indexOf(':') === -1;
}

function isValidFalKeyShape(val) {
    var s = String(val || '').trim();
    if (!s || s.indexOf('•') !== -1 || /\s/.test(s)) return false;
    if (isIncompleteFalKeyId(s)) return false;
    return /^[A-Za-z0-9_\-]{6,}:[A-Za-z0-9_\-]{10,}$/.test(s);
}

function maskKey(val) {
    var s = String(val || '').trim();
    if (!s) return '';
    if (s.charAt(0) === '{') {
        try {
            var j = JSON.parse(s);
            if (j && j.project_id) return 'JSON · ' + String(j.project_id).slice(0, 18);
        } catch (_) {}
        return 'JSON••••••••';
    }
    if (s.length <= 10) return '••••••••';
    return s.slice(0, 4) + '••••••••••••' + s.slice(-4);
}

function _getDerivedKey() {
    var user = 'user';
    try { user = _os.userInfo().username || 'user'; } catch (_) {}
    var seed = 'Anyheroespro_v2_' + _os.hostname() + '_' + user;
    return _crypto.createHash('sha256').update(seed).digest();
}
function _ensureDir(d) {
    try { if (!_fs.existsSync(d)) _fs.mkdirSync(d, { recursive: true, mode: 0o700 }); } catch (_) {}
}

function keysFolders() {
    // Retained as an empty/user-home descriptor only for backward compatibility with legacy callers; no folder scanning is performed.
    return [_KEYSTORE_DIR];
}

/* ---------- encrypted (personal direct-text vault) store ---------- */
function _loadStored() {
    try {
        if (!_fs.existsSync(_KEY_FILE)) return {};
        var stored = JSON.parse(_fs.readFileSync(_KEY_FILE, 'utf8'));
        var d = _crypto.createDecipheriv(_ALGORITHM, _getDerivedKey(), Buffer.from(stored.iv, 'hex'));
        d.setAuthTag(Buffer.from(stored.tag, 'hex'));
        return JSON.parse(d.update(stored.data, 'hex', 'utf8') + d.final('utf8')) || {};
    } catch (e) {
        console.warn('[anyheroespro keys] could not read keys.enc:', e.message);
        return {};
    }
}
function _writeStored(obj) {
    _ensureDir(_KEYSTORE_DIR);
    var iv = _crypto.randomBytes(16);
    var c = _crypto.createCipheriv(_ALGORITHM, _getDerivedKey(), iv);
    var enc = c.update(JSON.stringify(obj), 'utf8', 'hex') + c.final('hex');
    var tmp = _KEY_FILE + '.tmp.' + process.pid;
    var payload = JSON.stringify({ v: 3, iv: iv.toString('hex'), tag: c.getAuthTag().toString('hex'), data: enc });
    _fs.writeFileSync(tmp, payload, { encoding: 'utf8', mode: 0o600 });
    try { _fs.renameSync(tmp, _KEY_FILE); }
    catch (_) {
        _fs.writeFileSync(_KEY_FILE, payload, { encoding: 'utf8', mode: 0o600 });
        try { if (_fs.existsSync(tmp)) _fs.unlinkSync(tmp); } catch (_2) {}
    }
}

/* ---------- public API ---------- */
var _lastSources = {};
function loadKeys() {
    var stored = _loadStored();
    var base = {
        deepgram: '',
        gemini: '',
        vertexApiKey: '',
        vertexJsonText: '',
        vertexKeyPath: '',
        vertexRegion: 'us-central1',
        fal: '',
        claude: '',
        geminiAuthMode: ''
    };
    var merged = Object.assign({}, base);
    Object.keys(stored).forEach(function (k) {
        if (stored[k] !== undefined && stored[k] !== null && String(stored[k]).trim() !== '') {
            merged[k] = typeof stored[k] === 'string' ? stored[k].trim() : stored[k];
        }
    });

    // If user pasted raw JSON text into vertexApiKey, promote it cleanly to vertexJsonText
    if (merged.vertexApiKey && merged.vertexApiKey.charAt(0) === '{') {
        merged.vertexJsonText = merged.vertexApiKey;
        merged.vertexApiKey = '';
    }
    if (merged.vertexKeyPath && !_fs.existsSync(merged.vertexKeyPath)) {
        merged.vertexKeyPath = '';
    }
    if (merged.vertexJsonText && (!merged.vertexKeyPath || merged.vertexKeyPath === _VERTEX_SA_FILE)) {
        try {
            var parsedSa = JSON.parse(merged.vertexJsonText);
            if (parsedSa && parsedSa.type === 'service_account' && parsedSa.private_key && parsedSa.client_email) {
                _ensureDir(_KEYSTORE_DIR);
                _fs.writeFileSync(_VERTEX_SA_FILE, merged.vertexJsonText, { encoding: 'utf8', mode: 0o600 });
                merged.vertexKeyPath = _VERTEX_SA_FILE;
            }
        } catch (_) {}
    }

    var hasVertex = !!(merged.vertexApiKey || merged.vertexJsonText || merged.vertexKeyPath);
    var hasValidFal = !!(merged.fal && String(merged.fal).indexOf(':') !== -1);
    if (merged.geminiAuthMode === 'vertex' && !hasVertex && merged.gemini) {
        merged.geminiAuthMode = 'api-key';
    } else if (merged.geminiAuthMode === 'api-key' && !merged.gemini && hasVertex) {
        merged.geminiAuthMode = 'vertex';
    } else if (!merged.geminiAuthMode) {
        merged.geminiAuthMode = merged.gemini ? 'api-key' : (hasVertex ? 'vertex' : 'api-key');
    }

    var sources = {};
    ['deepgram', 'gemini', 'vertexApiKey', 'fal', 'claude'].forEach(function (k) {
        var active = k === 'vertexApiKey' ? hasVertex : (k === 'fal' ? hasValidFal : !!merged[k]);
        sources[k] = active ? 'vault' : '';
    });
    sources.vertex = sources.vertexApiKey;
    sources.vertexKeyPath = sources.vertexApiKey;
    _lastSources = sources;

    Object.keys(_PROCESS_ENV).forEach(function (k) {
        try { if (merged[k]) process.env[_PROCESS_ENV[k]] = merged[k]; else delete process.env[_PROCESS_ENV[k]]; } catch (_) {}
    });
    return merged;
}
function keySources() { return Object.assign({}, _lastSources); }

function maskedStatus() {
    var k = loadKeys();
    var vRaw = k.vertexApiKey || k.vertexJsonText || (k.vertexKeyPath ? _path.basename(k.vertexKeyPath) : '');
    var falValid = Boolean(k.fal && String(k.fal).indexOf(':') !== -1);
    return {
        gemini: { configured: !!k.gemini, mask: maskKey(k.gemini), source: k.gemini ? 'vault' : '' },
        vertex: { configured: !!vRaw, mask: maskKey(vRaw), source: vRaw ? 'vault' : '', kind: k.vertexApiKey ? 'api-key' : (k.vertexJsonText || k.vertexKeyPath ? 'service-account' : '') },
        fal: { configured: falValid, mask: falValid ? maskKey(k.fal) : '', source: falValid ? 'vault' : '' },
        deepgram: { configured: !!k.deepgram, mask: maskKey(k.deepgram), source: k.deepgram ? 'vault' : '' },
        claude: { configured: !!k.claude, mask: maskKey(k.claude), source: k.claude ? 'vault' : '' },
        geminiAuthMode: k.geminiAuthMode
    };
}

function _normalizeIncomingKeys(keys) {
    var out = {};
    Object.keys(keys || {}).forEach(function (k) {
        var target = (k === 'vertex') ? 'vertexApiKey' : (_ENV_MAP[String(k).toUpperCase()] || k);
        var v = keys[k];
        if (v === undefined) return;
        if (typeof v === 'string') {
            if (v.indexOf('•') !== -1) return; // masked placeholder, never overwrite
            var trimmed = v.trim();
            // Auto-route if someone accidentally pasted an AQ. Vertex key into gemini or AIza into vertex
            if (target === 'gemini' && /^AQ\.[A-Za-z0-9_\-]{20,}$/.test(trimmed)) {
                out.vertexApiKey = trimmed;
                return;
            }
            if (target === 'vertexApiKey' && trimmed.charAt(0) === '{') {
                out.vertexJsonText = trimmed;
                out.vertexApiKey = '';
                out.vertexKeyPath = '';
                return;
            }
            out[target] = trimmed;
        } else {
            out[target] = v;
        }
    });
    return out;
}

function saveKeys(keys) {
    try {
        var merged = Object.assign({}, _loadStored());
        var norm = _normalizeIncomingKeys(keys);
        Object.keys(norm).forEach(function (k) {
            merged[k] = norm[k];
            if (k === 'vertexApiKey' && norm[k]) {
                // Direct text Vertex API key replaces old JSON text/path
                merged.vertexJsonText = '';
                merged.vertexKeyPath = '';
                try { if (_fs.existsSync(_VERTEX_SA_FILE)) _fs.unlinkSync(_VERTEX_SA_FILE); } catch (_) {}
            }
        });
        _writeStored(merged);
        loadKeys();
        _notifyChanged('text');
    } catch (e) {
        console.error('[anyheroespro keys] save error:', e.message);
        throw new Error('فشل حفظ المفاتيح: ' + e.message);
    }
}

function removeKey(provider) {
    var cur = _loadStored();
    if (provider === 'vertex' || provider === 'vertexApiKey') {
        delete cur.vertexApiKey;
        delete cur.vertexJsonText;
        delete cur.vertexKeyPath;
        try { if (_fs.existsSync(_VERTEX_SA_FILE)) _fs.unlinkSync(_VERTEX_SA_FILE); } catch (_) {}
    } else {
        delete cur[provider];
    }
    _writeStored(cur);
    loadKeys();
    _notifyChanged('remove');
}

function clearSavedKeys() {
    try { if (_fs.existsSync(_KEY_FILE)) _fs.unlinkSync(_KEY_FILE); } catch (_) {}
    try { if (_fs.existsSync(_VERTEX_SA_FILE)) _fs.unlinkSync(_VERTEX_SA_FILE); } catch (_) {}
    loadKeys();
    _notifyChanged('clear');
}

function getFalKey() { return loadKeys().fal || ''; }
function getGeminiKey() { return loadKeys().gemini || ''; }
function getVertexApiKey() { return loadKeys().vertexApiKey || ''; }
function getVertexJsonText() { return loadKeys().vertexJsonText || ''; }
function getDeepgramKey() { return loadKeys().deepgram || ''; }
function getClaudeKey() { return loadKeys().claude || ''; }

function requireFalKey() {
    var k = getFalKey();
    if (!k) throw new Error('مفتاح fal.ai غير موجود. أضفه كنص من 🔑 مفاتيح الربط في الأعلى.');
    return k;
}
function saveFalKey(falKey) {
    var clean = (falKey && typeof falKey === 'string') ? falKey.trim() : '';
    if (!clean || clean.indexOf('•') !== -1) return;
    saveKeys({ fal: clean });
}
function hasKeys() {
    var k = loadKeys();
    var hasVtx = !!(k.vertexApiKey || k.vertexJsonText || k.vertexKeyPath);
    return {
        deepgram: !!k.deepgram,
        gemini: !!k.gemini,
        geminiApiKey: !!k.gemini,
        vertex: hasVtx,
        vertexApiKey: !!k.vertexApiKey,
        fal: Boolean(k.fal && String(k.fal).indexOf(':') !== -1),
        claude: !!k.claude
    };
}

function recommendedEngine() {
    var h = hasKeys();
    if (h.geminiApiKey) return 'gemini_api';
    if (h.vertex) return 'vertex';
    if (h.fal) return 'fal';
    if (h.claude) return 'claude_code';
    return 'gemini_api';
}

function migrateFromLocalStorage() {
    try {
        var dg = localStorage.getItem('deepgramKey'), gm = localStorage.getItem('geminiKey');
        if ((dg && dg.trim()) || (gm && gm.trim())) {
            var upd = {};
            if (dg && dg.trim() && dg.indexOf('•') === -1) upd.deepgram = dg.trim();
            if (gm && gm.trim() && gm.indexOf('•') === -1) upd.gemini = gm.trim();
            if (Object.keys(upd).length) saveKeys(upd);
            localStorage.removeItem('deepgramKey'); localStorage.removeItem('geminiKey');
        }
    } catch (_) {}
}

/** Path of an optional legacy Vertex service-account JSON ('' when using direct text keys). */
function __AHP_VERTEX_JSON() { return loadKeys().vertexKeyPath || ''; }

/* ---------- live per-provider direct-text connection verifier ---------- */
function _httpsJson(opts, bodyObj, timeoutMs) {
    return new Promise(function (resolve, reject) {
        var payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
        var headers = Object.assign({ 'Accept': 'application/json' }, opts.headers || {});
        if (payload) {
            headers['Content-Type'] = headers['Content-Type'] || 'application/json; charset=utf-8';
            headers['Content-Length'] = payload.length;
        }
        var req = _https.request({
            hostname: opts.hostname,
            path: opts.path,
            method: opts.method || (payload ? 'POST' : 'GET'),
            family: 4,
            headers: headers,
            rejectUnauthorized: true
        }, function (res) {
            var chunks = [];
            res.on('data', function (c) { chunks.push(c); });
            res.on('end', function () {
                var raw = Buffer.concat(chunks).toString('utf8');
                var json = null;
                try { json = JSON.parse(raw); } catch (_) {}
                resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, json: json, text: raw });
            });
        });
        req.on('error', function (e) { reject(e); });
        req.setTimeout(timeoutMs || 18000, function () {
            try { req.destroy(); } catch (_) {}
            reject(new Error('Connection timed out'));
        });
        if (payload) req.write(payload);
        req.end();
    });
}

function _extractCandidateText(json) {
    var cand = (json && Array.isArray(json.candidates) && json.candidates[0]) || null;
    var parts = (cand && cand.content && Array.isArray(cand.content.parts)) ? cand.content.parts : [];
    var txt = parts.filter(function (p) { return p && !p.thought && typeof p.text === 'string'; })
        .map(function (p) { return p.text; }).join('').trim();
    return txt || 'OK';
}

async function verifyProviderKey(provider, candidateKey) {
    var t0 = Date.now();
    var k = loadKeys();
    var normProvider = (provider === 'vertexApiKey') ? 'vertex' : provider;
    var key = (typeof candidateKey === 'string' && candidateKey.trim() && candidateKey.indexOf('•') === -1)
        ? candidateKey.trim()
        : (normProvider === 'vertex' ? (k.vertexApiKey || k.vertexJsonText || k.vertexKeyPath) : k[normProvider]);
    if (!key) {
        return { ok: false, provider: normProvider, ms: 0, error: 'الصق المفتاح كنص أولاً لإجراء الاختبار (No key entered)' };
    }
    try {
        // 1) Google Gemini (AI Studio — account quota: Free / Plus / Pro / Ultra)
        if (normProvider === 'gemini') {
            if (/^AQ\.[A-Za-z0-9_\-]{16,}$/.test(key)) {
                return {
                    ok: false,
                    provider: 'gemini',
                    ms: 0,
                    error: 'هذا مفتاح Google Vertex AI (يبدأ بـ AQ.) — ضعه في خانة Google Vertex AI بالأسفل وليس Gemini AI Studio.'
                };
            }
            var gmModel = 'gemini-2.5-flash';
            var gr = await _httpsJson({
                hostname: 'generativelanguage.googleapis.com',
                path: '/v1beta/models/' + gmModel + ':generateContent',
                method: 'POST',
                headers: { 'x-goog-api-key': key }
            }, {
                contents: [{ role: 'user', parts: [{ text: 'Reply with one word: OK' }] }],
                generationConfig: { maxOutputTokens: 64, temperature: 0, thinkingConfig: { thinkingBudget: 0 } }
            }, 20000);
            var dtGm = Date.now() - t0;
            if (gr.ok) {
                return { ok: true, provider: 'gemini', ms: dtGm, model: 'Google AI Studio · ' + gmModel, detail: _extractCandidateText(gr.json).slice(0, 40) };
            }
            var gmErr = (gr.json && gr.json.error && gr.json.error.message) || ('HTTP ' + gr.status);
            return { ok: false, provider: 'gemini', ms: dtGm, error: String(gmErr).slice(0, 180) };
        }

        // 2) Google Cloud Vertex AI Platform (Direct Vertex API Key `AQ....` OR pasted Service Account JSON)
        if (normProvider === 'vertex') {
            if (/^AIza[0-9A-Za-z_\-]{25,}$/.test(key)) {
                return {
                    ok: false,
                    provider: 'vertex',
                    ms: 0,
                    error: 'هذا مفتاح Google AI Studio عادي (AIza...) — ضعه في خانة Google Gemini (AI Studio) بالأعلى.'
                };
            }
            if (key.charAt(0) === '{') {
                var sa = JSON.parse(key);
                if (sa.type !== 'service_account' || !sa.private_key || !sa.client_email) {
                    return { ok: false, provider: 'vertex', ms: 0, error: 'نص JSON ليس Service Account صالحاً' };
                }
                return { ok: true, provider: 'vertex', ms: Date.now() - t0, model: 'Vertex Service Account (' + (sa.project_id || '') + ')', detail: 'Valid JSON credentials' };
            }
            // Direct Vertex AI Platform API Key (`AQ....`) → aiplatform.googleapis.com
            var vxModel = 'gemini-2.5-flash';
            var vr = await _httpsJson({
                hostname: 'aiplatform.googleapis.com',
                path: '/v1/publishers/google/models/' + vxModel + ':generateContent',
                method: 'POST',
                headers: { 'x-goog-api-key': key }
            }, {
                contents: [{ role: 'user', parts: [{ text: 'Reply with one word: OK' }] }],
                generationConfig: { maxOutputTokens: 64, temperature: 0, thinkingConfig: { thinkingBudget: 0 } }
            }, 22000);
            var dtVx = Date.now() - t0;
            if (vr.ok) {
                return { ok: true, provider: 'vertex', ms: dtVx, model: 'Google Vertex AI · ' + vxModel, detail: _extractCandidateText(vr.json).slice(0, 40) };
            }
            var vxErr = (vr.json && vr.json.error && vr.json.error.message) || ('HTTP ' + vr.status);
            return { ok: false, provider: 'vertex', ms: dtVx, error: String(vxErr).slice(0, 180) };
        }

        // 3) fal.ai Cloud
        if (normProvider === 'fal') {
            if (isIncompleteFalKeyId(key) || key.indexOf(':') === -1) {
                return {
                    ok: false,
                    provider: 'fal',
                    ms: 0,
                    error: 'هذا معرّف المفتاح (Key ID فقط بدون الجزء السري :secret). افتح fal.ai/dashboard/keys واضغط + Create لإنشاء مفتاح جديد وانسخ النص الكامل بصيغة key_id:key_secret فور ظهوره.'
                };
            }
            var falModel = 'openai/gpt-4.1-mini';
            var fr = await _httpsJson({
                hostname: 'fal.run',
                path: '/openrouter/router/openai/v1/chat/completions',
                method: 'POST',
                headers: { 'Authorization': 'Key ' + key }
            }, {
                model: falModel,
                messages: [{ role: 'user', content: 'Reply with one word: OK' }],
                max_tokens: 12
            }, 25000);
            var dtFal = Date.now() - t0;
            if (fr.ok) {
                var msg = (((fr.json && fr.json.choices && fr.json.choices[0]) || {}).message || {}).content || 'OK';
                return { ok: true, provider: 'fal', ms: dtFal, model: (fr.json && fr.json.model) || falModel, detail: String(msg).trim().slice(0, 40) };
            }
            var falErr = (fr.json && ((fr.json.error && (fr.json.error.message || JSON.stringify(fr.json.error))) || fr.json.detail)) || ('HTTP ' + fr.status);
            var hint = '';
            if (fr.status === 401 && /^fal_sk_/i.test(key) && key.indexOf(':') === -1) {
                hint = ' — انسخ المفتاح كاملاً من fal.ai/dashboard/keys بصيغة key_id:key_secret';
            }
            return { ok: false, provider: 'fal', ms: dtFal, error: String(falErr).slice(0, 160) + hint };
        }

        // 4) Deepgram Nova-3
        if (normProvider === 'deepgram') {
            var dg = await _httpsJson({
                hostname: 'api.deepgram.com',
                path: '/v1/projects',
                method: 'GET',
                headers: { 'Authorization': 'Token ' + key }
            }, null, 15000);
            var dtDg = Date.now() - t0;
            if (dg.ok) {
                var projCount = (dg.json && Array.isArray(dg.json.projects)) ? dg.json.projects.length : 1;
                return { ok: true, provider: 'deepgram', ms: dtDg, model: 'Deepgram Nova-3', detail: 'Projects: ' + projCount };
            }
            var dgErr = (dg.json && (dg.json.err_msg || dg.json.message)) || ('HTTP ' + dg.status);
            return { ok: false, provider: 'deepgram', ms: dtDg, error: dgErr };
        }

        // 5) Anthropic Claude
        if (normProvider === 'claude') {
            var clModels = ['claude-sonnet-4-5', 'claude-3-5-haiku-latest'];
            var cr = null;
            var clModel = clModels[0];
            for (var cmi = 0; cmi < clModels.length; cmi++) {
                clModel = clModels[cmi];
                cr = await _httpsJson({
                    hostname: 'api.anthropic.com',
                    path: '/v1/messages',
                    method: 'POST',
                    headers: {
                        'x-api-key': key,
                        'anthropic-version': '2023-06-01'
                    }
                }, {
                    model: clModel,
                    max_tokens: 16,
                    messages: [{ role: 'user', content: 'Reply with one word: OK' }]
                }, 20000);
                if (cr.ok || (cr.status !== 404 && cr.status !== 400)) break;
            }
            var dtCl = Date.now() - t0;
            if (cr && cr.ok) {
                var cTxt = (((cr.json && cr.json.content && cr.json.content[0]) || {}).text) || 'OK';
                return { ok: true, provider: 'claude', ms: dtCl, model: (cr.json && cr.json.model) || clModel, detail: String(cTxt).trim().slice(0, 40) };
            }
            var clErr = (cr && cr.json && cr.json.error && cr.json.error.message) || ('HTTP ' + (cr ? cr.status : 0));
            return { ok: false, provider: 'claude', ms: dtCl, error: String(clErr).slice(0, 180) };
        }

        return { ok: false, provider: normProvider, ms: 0, error: 'Unknown provider: ' + normProvider };
    } catch (err) {
        return { ok: false, provider: normProvider, ms: Date.now() - t0, error: String((err && err.message) || err).slice(0, 180) };
    }
}

/* ---------- hot reload notification ---------- */
var _debounce = null;
function _notifyChanged(origin) {
    clearTimeout(_debounce);
    _debounce = setTimeout(function () {
        var k = loadKeys();
        try {
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('ahp:keys-changed', {
                    detail: { origin: origin, has: hasKeys(), sources: keySources(), masked: maskedStatus(), auth: k.geminiAuthMode }
                }));
            }
        } catch (_) {}
    }, 100);
}

try {
    if (typeof window !== 'undefined') {
        window.__AHP_VERTEX_JSON = __AHP_VERTEX_JSON;
        window.AnyheroesproKeystore = {
            saveKeys: saveKeys, loadKeys: loadKeys, hasKeys: hasKeys, keySources: keySources,
            maskedStatus: maskedStatus, maskKey: maskKey, removeKey: removeKey,
            getFalKey: getFalKey, getGeminiKey: getGeminiKey, getVertexApiKey: getVertexApiKey,
            getVertexJsonText: getVertexJsonText, getDeepgramKey: getDeepgramKey, getClaudeKey: getClaudeKey,
            requireFalKey: requireFalKey, saveFalKey: saveFalKey, isIncompleteFalKeyId: isIncompleteFalKeyId, isValidFalKeyShape: isValidFalKeyShape,
            verifyProviderKey: verifyProviderKey, recommendedEngine: recommendedEngine,
            clearSavedKeys: clearSavedKeys, keysFolders: keysFolders,
            reload: function () { _notifyChanged('manual'); }
        };
        setTimeout(function () { _notifyChanged('startup'); }, 300);
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            saveKeys: saveKeys, loadKeys: loadKeys, hasKeys: hasKeys, keySources: keySources,
            maskedStatus: maskedStatus, maskKey: maskKey, removeKey: removeKey,
            getFalKey: getFalKey, getGeminiKey: getGeminiKey, getVertexApiKey: getVertexApiKey,
            getVertexJsonText: getVertexJsonText, getDeepgramKey: getDeepgramKey, getClaudeKey: getClaudeKey,
            requireFalKey: requireFalKey, saveFalKey: saveFalKey, isIncompleteFalKeyId: isIncompleteFalKeyId, isValidFalKeyShape: isValidFalKeyShape,
            verifyProviderKey: verifyProviderKey, recommendedEngine: recommendedEngine,
            clearSavedKeys: clearSavedKeys, keysFolders: keysFolders
        };
    }
} catch (e) {}
