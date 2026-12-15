
// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro overrides (appended to main.js by scripts/port-from-source.mjs)
// ═══════════════════════════════════════════════════════════════════════════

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
