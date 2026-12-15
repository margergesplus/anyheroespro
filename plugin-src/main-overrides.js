
// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro overrides (appended to main.js by scripts/port-from-source.mjs)
// ═══════════════════════════════════════════════════════════════════════════

// Bundled sound library: seed ~/.anyheroespro/earshot/takes/crisp from <ext>/assets/earshot/crisp
// (Earshot "crisp" kit + mastered Openverse one-shots) so Super / Master 1 / Master 2 always have
// their caption-aware SFX on the timeline. Existing user files are never overwritten.
(function _ahpSeedSoundLibrary() {
    try {
        var fs = require('fs'), path = require('path'), os = require('os');
        var ext = '';
        try { ext = decodeURI(String(new CSInterface().getSystemPath('extension') || '')).replace(/^file:\/{2,3}/i, ''); } catch (_) {}
        if (!ext) return;
        var src = path.join(ext, 'assets', 'earshot', 'crisp');
        if (!fs.existsSync(path.join(src, 'kit.lock.json'))) return;
        var dst = path.join(os.homedir(), '.anyheroespro', 'earshot', 'takes', 'crisp');
        var copyDir = function (s, d) {
            fs.mkdirSync(d, { recursive: true });
            fs.readdirSync(s).forEach(function (n) {
                var sp = path.join(s, n), dp = path.join(d, n);
                if (fs.statSync(sp).isDirectory()) return copyDir(sp, dp);
                if (n === 'openverse_index.json') return;
                if (!fs.existsSync(dp)) fs.copyFileSync(sp, dp);
            });
        };
        copyDir(src, dst);
        // Openverse index: bundled entries carry a relative "file"; the engine expects an absolute wavPath.
        var bIdxPath = path.join(src, 'openverse', 'openverse_index.json');
        var uIdxPath = path.join(dst, 'openverse', 'openverse_index.json');
        if (fs.existsSync(bIdxPath)) {
            var bIdx = JSON.parse(fs.readFileSync(bIdxPath, 'utf8') || '{}');
            var uIdx = fs.existsSync(uIdxPath) ? (JSON.parse(fs.readFileSync(uIdxPath, 'utf8') || '{}') || {}) : {};
            var changed = false;
            Object.keys(bIdx).forEach(function (k) {
                var cur = uIdx[k];
                if (cur && cur.wavPath && fs.existsSync(cur.wavPath)) return;
                var e = Object.assign({}, bIdx[k]);
                e.wavPath = path.join(dst, 'openverse', e.file || (k + '.wav')).replace(/\\/g, '/');
                uIdx[k] = e; changed = true;
            });
            if (changed) fs.writeFileSync(uIdxPath, JSON.stringify(uIdx, null, 2), 'utf8');
        }
    } catch (e) { console.warn('[anyheroespro] sound library seed:', e); }
})();

// The external chat panel is not part of anyheroespro: keep the call sites working as a no-op.
window.syncCaptionsToAnyheroesproChat = function () { return Promise.resolve({ skipped: true }); };

// Re-read keys whenever the keys folder or the keys centre changes them — no restart needed.
window.addEventListener('ahp:keys-changed', function () {
    try {
        var keys = loadKeys();
        _state.deepgramKey = keys.deepgram || '';
        _state.geminiKey = keys.gemini || '';
        var authEl = document.getElementById('geminiAuthMode');
        if (authEl && keys.geminiAuthMode) { authEl.value = keys.geminiAuthMode; _toggleGeminiAuthFields(keys.geminiAuthMode); }
        var vp = document.getElementById('vertexKeyPath');
        if (vp) vp.value = keys.vertexKeyPath || '';
        var mask = function (id, statusId, on) {
            var el = document.getElementById(id);
            if (el && on && el !== document.activeElement) el.value = '••••••••••••••••';
            var st = document.getElementById(statusId);
            if (st) st.classList.toggle('active', !!on);
        };
        mask('deepgramKey', 'deepgramStatus', !!keys.deepgram);
        mask('geminiKey', 'geminiStatus', !!keys.gemini);
        if (typeof _refreshSuperAnyheroesproEngineUiState === 'function') _refreshSuperAnyheroesproEngineUiState();
    } catch (e) { console.warn('[anyheroespro] key refresh:', e); }
});

// Restore the last opened tab.
document.addEventListener('DOMContentLoaded', function () {
    try {
        var last = localStorage.getItem('anyheroespro_last_tab');
        if (last && document.getElementById(last)) setTimeout(function () { switchTab(last); }, 50);
    } catch (_) {}
});
