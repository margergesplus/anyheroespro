// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro — Key Store (bring your own keys)
// MarGerges Plus · MIT
//
// Two ways to add keys, both activate instantly (no restart):
//   1. FOLDER — drop files into  <extension>/keys/  or  ~/.anyheroespro/keys/
//        • keys.txt / *.env / *.txt  with  KEY=value  lines
//        • a Google Cloud service-account *.json  (Vertex AI)
//      The folders are watched; any change reloads keys and fires `ahp:keys-changed`.
//   2. TEXT — Settings → Keys (or the SI tab card) → paste → Save.
//      Stored encrypted (AES-256-GCM) in ~/.anyheroespro/keys.enc.
//
// Priority: folder value > saved text value. No key ships with anyheroespro.
// ═══════════════════════════════════════════════════════════════════════════

var _crypto = require('crypto');
var _fs = require('fs');
var _path = require('path');
var _os = require('os');

var _KEYSTORE_DIR = _path.join(_os.homedir(), '.anyheroespro');
var _KEY_FILE = _path.join(_KEYSTORE_DIR, 'keys.enc');
var _USER_KEYS_DIR = _path.join(_KEYSTORE_DIR, 'keys');
var _ALGORITHM = 'aes-256-gcm';

var _ENV_MAP = {
    DEEPGRAM_API_KEY: 'deepgram', DEEPGRAM_KEY: 'deepgram', DEEPGRAM: 'deepgram',
    GEMINI_API_KEY: 'gemini', GOOGLE_API_KEY: 'gemini', GEMINI_KEY: 'gemini', GEMINI: 'gemini',
    FAL_KEY: 'fal', FAL_API_KEY: 'fal', FAL: 'fal',
    ANTHROPIC_API_KEY: 'claude', CLAUDE_API_KEY: 'claude', CLAUDE: 'claude',
    VERTEX_REGION: 'vertexRegion', GEMINI_AUTH_MODE: 'geminiAuthMode', VERTEX_KEY_PATH: 'vertexKeyPath'
};
var _PROCESS_ENV = { fal: 'FAL_KEY', deepgram: 'DEEPGRAM_API_KEY', gemini: 'GEMINI_API_KEY', claude: 'ANTHROPIC_API_KEY' };

function _getDerivedKey() {
    var seed = 'Anyheroespro_v2_' + _os.hostname() + '_' + _os.userInfo().username;
    return _crypto.createHash('sha256').update(seed).digest();
}
function _ensureDir(d) { try { if (!_fs.existsSync(d)) _fs.mkdirSync(d, { recursive: true }); } catch (_) {} }

function _extensionKeysDir() {
    try {
        if (typeof CSInterface !== 'undefined') {
            var ext = new CSInterface().getSystemPath('extension');
            if (ext) return _path.join(decodeURI(String(ext)).replace(/^file:\/{2,3}/i, ''), 'keys');
        }
    } catch (_) {}
    return '';
}
function keysFolders() {
    var list = [];
    var e = _extensionKeysDir();
    if (e) list.push(e);
    list.push(_USER_KEYS_DIR);
    return list;
}

/* ---------- encrypted (text) store ---------- */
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
    _fs.writeFileSync(_KEY_FILE, JSON.stringify({ v: 2, iv: iv.toString('hex'), tag: c.getAuthTag().toString('hex'), data: enc }), 'utf8');
}

/* ---------- folder store ---------- */
function _parseEnv(text) {
    var out = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
        var t = line.trim();
        if (!t || t.charAt(0) === '#') return;
        var m = t.match(/^(?:export\s+)?([A-Za-z0-9_]+)\s*[=:]\s*(.*)$/);
        if (!m) return;
        var field = _ENV_MAP[m[1].toUpperCase()];
        var val = m[2].trim().replace(/^['"]|['"]$/g, '');
        if (field && val && !/^your[-_ ]?key/i.test(val)) out[field] = val;
    });
    return out;
}
function _scanFolders() {
    var found = {}, sources = {};
    keysFolders().forEach(function (dir) {
        try {
            if (!_fs.existsSync(dir)) return;
            _fs.readdirSync(dir).forEach(function (name) {
                var p = _path.join(dir, name);
                var lower = name.toLowerCase();
                if (lower === 'readme.md' || lower.indexOf('example') !== -1) return;
                try {
                    if (!_fs.statSync(p).isFile()) return;
                    if (/\.json$/.test(lower)) {
                        var j = JSON.parse(_fs.readFileSync(p, 'utf8'));
                        if (j && j.type === 'service_account' && j.private_key && j.client_email && !found.vertexKeyPath) {
                            found.vertexKeyPath = p; sources.vertexKeyPath = p;
                        }
                    } else if (/\.(txt|env)$/.test(lower) || lower === '.env') {
                        var kv = _parseEnv(_fs.readFileSync(p, 'utf8'));
                        Object.keys(kv).forEach(function (k) { if (!found[k]) { found[k] = kv[k]; sources[k] = p; } });
                    }
                } catch (fileErr) { console.warn('[anyheroespro keys] skipped ' + name + ': ' + fileErr.message); }
            });
        } catch (_) {}
    });
    return { values: found, sources: sources };
}

/* ---------- public API (same surface the engines already use) ---------- */
var _lastSources = {};
function loadKeys() {
    var stored = _loadStored();
    var folder = _scanFolders();
    var merged = Object.assign({ deepgram: '', gemini: '', fal: '', claude: '', vertexKeyPath: '', vertexRegion: 'us-central1' }, stored, folder.values);
    var sources = {};
    ['deepgram', 'gemini', 'fal', 'claude', 'vertexKeyPath'].forEach(function (k) {
        sources[k] = folder.sources[k] ? 'folder' : (stored[k] ? 'text' : '');
    });
    if (merged.vertexKeyPath && !_fs.existsSync(merged.vertexKeyPath)) { merged.vertexKeyPath = ''; sources.vertexKeyPath = ''; }
    if (!merged.geminiAuthMode) merged.geminiAuthMode = (!merged.gemini && merged.vertexKeyPath) ? 'vertex' : 'api-key';
    merged.fal = String(merged.fal || '').trim();
    _lastSources = sources;
    Object.keys(_PROCESS_ENV).forEach(function (k) {
        try { if (merged[k]) process.env[_PROCESS_ENV[k]] = merged[k]; else delete process.env[_PROCESS_ENV[k]]; } catch (_) {}
    });
    return merged;
}
function keySources() { return Object.assign({}, _lastSources); }

function saveKeys(keys) {
    try {
        var merged = Object.assign({}, _loadStored());
        Object.keys(keys || {}).forEach(function (k) {
            var v = keys[k];
            if (typeof v === 'string' && v.indexOf('•') !== -1) return; // masked placeholder, unchanged
            merged[k] = v;
        });
        _writeStored(merged);
        _notifyChanged('text');
    } catch (e) {
        console.error('[anyheroespro keys] save error:', e.message);
        throw new Error('فشل حفظ المفاتيح: ' + e.message);
    }
}
function clearSavedKeys() { try { if (_fs.existsSync(_KEY_FILE)) _fs.unlinkSync(_KEY_FILE); } catch (_) {} _notifyChanged('clear'); }

function getFalKey() { return loadKeys().fal || ''; }
function requireFalKey() {
    var k = getFalKey();
    if (!k) throw new Error('مفتاح fal.ai غير موجود. أضفه من الإعدادات ← المفاتيح أو ضع FAL_KEY في فولدر keys.');
    return k;
}
function saveFalKey(falKey) {
    var clean = (falKey && typeof falKey === 'string') ? falKey.trim() : '';
    if (clean && clean.indexOf(':') === -1) {
        var existing = getFalKey();
        if (existing && existing.indexOf(':') !== -1) { console.warn('[anyheroespro keys] ignored fal key without :secret'); return; }
    }
    saveKeys({ fal: clean });
}
function hasKeys() {
    var k = loadKeys();
    return { deepgram: !!k.deepgram, gemini: !!(k.gemini || k.vertexKeyPath), fal: !!k.fal, claude: !!k.claude, vertex: !!k.vertexKeyPath };
}
function migrateFromLocalStorage() {
    try {
        var dg = localStorage.getItem('deepgramKey'), gm = localStorage.getItem('geminiKey');
        if ((dg && dg.trim()) || (gm && gm.trim())) {
            var upd = {};
            if (dg && dg.trim()) upd.deepgram = dg.trim();
            if (gm && gm.trim()) upd.gemini = gm.trim();
            saveKeys(upd);
            localStorage.removeItem('deepgramKey'); localStorage.removeItem('geminiKey');
        }
    } catch (_) {}
}

/** Path of the active Vertex AI service-account JSON ('' when none). Used by every Vertex caller. */
function __AHP_VERTEX_JSON() { return loadKeys().vertexKeyPath || ''; }

/* ---------- hot reload ---------- */
var _watchers = [], _debounce = null;
function _notifyChanged(origin) {
    clearTimeout(_debounce);
    _debounce = setTimeout(function () {
        var k = loadKeys();
        try { window.dispatchEvent(new CustomEvent('ahp:keys-changed', { detail: { origin: origin, has: hasKeys(), sources: keySources(), auth: k.geminiAuthMode } })); } catch (_) {}
    }, 150);
}
function watchKeyFolders() {
    _watchers.forEach(function (w) { try { w.close(); } catch (_) {} });
    _watchers = [];
    keysFolders().forEach(function (dir) {
        _ensureDir(dir);
        try { _watchers.push(_fs.watch(dir, function () { _notifyChanged('folder'); })); } catch (e) { console.warn('[anyheroespro keys] watch failed for ' + dir, e.message); }
    });
}

try {
    if (typeof window !== 'undefined') {
        window.__AHP_VERTEX_JSON = __AHP_VERTEX_JSON;
        window.AnyheroesproKeystore = {
            saveKeys: saveKeys, loadKeys: loadKeys, hasKeys: hasKeys, keySources: keySources,
            getFalKey: getFalKey, requireFalKey: requireFalKey, saveFalKey: saveFalKey,
            clearSavedKeys: clearSavedKeys, keysFolders: keysFolders, reload: function () { _notifyChanged('manual'); }
        };
        watchKeyFolders();
        setTimeout(function () { _notifyChanged('startup'); }, 400);
    }
    module.exports = { saveKeys: saveKeys, loadKeys: loadKeys, hasKeys: hasKeys, getFalKey: getFalKey, requireFalKey: requireFalKey, saveFalKey: saveFalKey };
} catch (e) {}
