// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro — Engine failover (Google Vertex AI / Claude Code → fal.ai)
//
// The user's engine choice always runs FIRST:
//   • Google Vertex AI  → Gemini on Vertex (hears audio, reads captions, plans the montage)
//   • Claude Code       → the local Claude Code CLI
// If that engine cannot run (no/invalid key, billing disabled, permission denied, CLI missing or
// logged out, network down, or every model attempt failed) the SAME request is sent to fal.ai,
// keeping the same model family:
//   • Gemini model  → the matching google/* model on fal (multimodal: audio + text stay intact)
//   • Claude Code   → the matching anthropic/* model on fal
// A provider that failed with an account-level error is skipped for 10 minutes (no repeated
// waiting on every caption chunk); changing keys or the engine clears that immediately.
// Loaded right after js/gemini.js; wraps its two entry points without editing them.
// ═══════════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    if (typeof window === 'undefined') return;
    if (typeof window._callGeminiRaw !== 'function' || typeof window._callGeminiWithFallback !== 'function') {
        console.warn('[anyheroespro failover] gemini.js entry points not found — failover disabled');
        return;
    }

    var COOLDOWN_MS = 10 * 60 * 1000;
    var origRaw = window._callGeminiRaw;
    var origWithFallback = window._callGeminiWithFallback;
    var down = {};          // engine -> { until, reason }
    var noticed = {};       // engine -> true once the user has been told this session
    var stats = { vertex: 0, claude_code: 0 };

    function activeEngine() {
        try { return (typeof _getActiveAnyheroesproProcessingEngine === 'function') ? _getActiveAnyheroesproProcessingEngine() : 'vertex'; }
        catch (_) { return 'vertex'; }
    }
    function isAbort(err) {
        try { if (typeof _isAnyheroesproAbortError === 'function') return _isAnyheroesproAbortError(err); } catch (_) {}
        return !!(err && (err.isAnyheroesproAbort || err.name === 'AbortError'));
    }
    function isSpendCap(err) { return /🛑/.test(String(err && err.message || '')) && !isAbort(err); }
    function hasFalKey() {
        try { return !!(typeof _readFalKeyUnified === 'function' && _readFalKeyUnified()); } catch (_) { return false; }
    }

    // Errors that mean "this provider cannot serve requests right now" (not a per-model problem).
    var PROVIDER_DOWN = [
        /\b(401|403)\b/, /PERMISSION_DENIED|UNAUTHENTICATED|billing|BILLING_DISABLED|API_KEY_INVALID|API key not valid/i,
        /ملف مفتاح Vertex|فشل تسجيل الدخول|OAuth|ملف الخدمة غير صالح|invalid_grant|account not found/i,
        /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|network/i,
        /Claude Code|Not logged in|\/login|claude(\.cmd|\.exe)? .*not|ENOENT/i
    ];
    function providerDown(err) {
        var m = String(err && err.message || err || '');
        for (var i = 0; i < PROVIDER_DOWN.length; i++) if (PROVIDER_DOWN[i].test(m)) return true;
        return false;
    }
    function isDown(eng) { var d = down[eng]; return !!(d && d.until > Date.now()); }
    function markDown(eng, err) {
        down[eng] = { until: Date.now() + COOLDOWN_MS, reason: String(err && err.message || err || '').slice(0, 240) };
    }

    function falModelFor(eng, model) {
        var norm = (typeof _normalizeFalModelId === 'function') ? _normalizeFalModelId : function (m) { return m; };
        if (eng === 'claude_code') {
            var cc = '';
            try { cc = String(_getSelectedAnyheroesproClaudeCodeModel() || ''); } catch (_) {}
            return /sonnet/i.test(cc) ? 'anthropic/claude-sonnet-5.5' : 'anthropic/claude-opus-5.5';
        }
        var m = String(model || '');
        if (m.indexOf('models/') === 0) m = m.slice(7);
        if (m.indexOf('/') !== -1) return norm(m);
        if (!/gemini/i.test(m)) { try { m = _getSelectedAnyheroesproVertexModel() || ''; } catch (_) {} }
        return norm(m || 'gemini-4-neon');
    }

    // Ordered fal candidates: the matching model first, then proven same-family backups.
    // (Live check 2026-12-15: google/gemini-4-argon is "Blocked by Google" on fal; Neon / 3.8 Flash / Carbon / 3.1 Pro answer.)
    var FAL_BLOCKED = { 'google/gemini-4-argon': 'google/gemini-4-neon' };
    function falCandidatesFor(eng, model) {
        var first = falModelFor(eng, model);
        if (FAL_BLOCKED[first]) first = FAL_BLOCKED[first];
        var backups = (eng === 'claude_code')
            ? ['anthropic/claude-opus-5.5', 'anthropic/claude-sonnet-5.5']
            : ['google/gemini-4-neon', 'google/gemini-3.8-flash'];
        var out = [first];
        backups.forEach(function (b) { if (out.indexOf(b) === -1) out.push(b); });
        return out;
    }

    function engineLabel(eng) { return eng === 'claude_code' ? 'Claude Code' : 'Google Vertex AI (Gemini)'; }

    function notify(eng, falModel, err, statusCallback) {
        var msg = '↪️ ' + engineLabel(eng) + ' غير متاح الآن — تم التحويل تلقائياً إلى fal.ai (' + falModel + ') لإكمال نفس الخطوة.';
        try { if (typeof statusCallback === 'function') statusCallback(msg); } catch (_) {}
        try {
            var badge = document.getElementById('superAnyheroesproActiveModelBadge');
            if (badge) {
                badge.textContent = '↪️ fal.ai · ' + falModel.replace(/^[a-z-]+\//, '');
                badge.title = engineLabel(eng) + ' → fal.ai: ' + String(err && err.message || '').slice(0, 200);
                badge.style.background = '#b45309';
                badge.style.boxShadow = '0 0 10px #f59e0b';
            }
        } catch (_) {}
        if (noticed[eng]) return;
        noticed[eng] = true;
        console.warn('[anyheroespro failover] ' + engineLabel(eng) + ' → fal.ai (' + falModel + '):', err && err.message);
        try {
            var t = document.createElement('div');
            t.setAttribute('role', 'status');
            t.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;padding:10px 12px;border-radius:10px;' +
                'background:rgba(120,53,15,0.96);border:1px solid #f59e0b;color:#fef3c7;font-size:11.5px;line-height:1.6;direction:rtl;' +
                'box-shadow:0 8px 24px rgba(0,0,0,.45);cursor:pointer';
            t.innerHTML = '<b>' + msg + '</b><br><span style="opacity:.85">السبب: ' +
                String(err && err.message || '').replace(/[<>&]/g, '').slice(0, 160) + '</span>';
            t.onclick = function () { t.remove(); };
            document.body.appendChild(t);
            setTimeout(function () { try { t.remove(); } catch (_) {} }, 12000);
        } catch (_) {}
    }

    async function viaFal(eng, model, requestBody, originalErr, statusCallback) {
        if (!hasFalKey()) {
            var e = new Error(engineLabel(eng) + ' فشل، ولا يوجد مفتاح fal.ai للتحويل التلقائي. ' +
                'أضف FAL_KEY في فولدر المفاتيح أو اختر fal.ai. السبب الأصلي: ' + String(originalErr && originalErr.message || originalErr));
            e.cause = originalErr;
            throw e;
        }
        var candidates = falCandidatesFor(eng, model);
        notify(eng, candidates[0], originalErr, statusCallback);
        stats[eng] = (stats[eng] || 0) + 1;
        var lastFal = null;
        for (var i = 0; i < candidates.length; i++) {
            if (i > 0) { try { if (typeof statusCallback === 'function') statusCallback('↪️ fal.ai: محاولة بموديل مساند ' + candidates[i] + '...'); } catch (_) {} }
            try {
                return await _callFalOpenRouterRaw(candidates[i], requestBody, true);
            } catch (fErr) {
                if (isAbort(fErr)) throw fErr;
                lastFal = fErr;
                if (fErr && fErr.isAuthFatal) break; // fal key itself rejected: other models won't help
                // second chance without JSON response_format (some upstream models reject it)
                if (fErr && fErr.statusCode === 400) {
                    try { return await _callFalOpenRouterRaw(candidates[i], requestBody, false); }
                    catch (fErr2) { if (isAbort(fErr2)) throw fErr2; lastFal = fErr2; }
                }
            }
        }
        var both = new Error(engineLabel(eng) + ' و fal.ai فشلا معاً. ' + engineLabel(eng) + ': ' +
            String(originalErr && originalErr.message || originalErr).slice(0, 200) + ' | fal.ai: ' + String(lastFal && lastFal.message || lastFal).slice(0, 200));
        both.cause = lastFal;
        throw both;
    }

    function wantsFailover(eng) { return eng === 'vertex' || eng === 'claude_code'; }

    // Low-level single-model call (used directly by many caption / vision / ASR helpers).
    async function rawWithFailover(model, requestBody, apiKey) {
        var eng = activeEngine();
        if (!wantsFailover(eng)) return origRaw.apply(this, arguments);
        if (isDown(eng) && hasFalKey()) return viaFal(eng, model, requestBody, down[eng].reason, null);
        try {
            return await origRaw.apply(this, arguments);
        } catch (err) {
            if (isAbort(err) || isSpendCap(err)) throw err;
            // Claude Code has no per-model fallback of its own; any failure means the CLI can't serve.
            if (eng === 'claude_code' || providerDown(err)) {
                markDown(eng, err);
                return viaFal(eng, model, requestBody, err, null);
            }
            throw err; // per-model problem: let the Vertex model loop try the next Gemini model
        }
    }

    // High-level call (Vertex model loop / Claude Code retry). Falls to fal once the engine is exhausted.
    async function withFallbackFailover(requestBody, apiKey, preferredModel, statusCallback) {
        var eng = activeEngine();
        if (!wantsFailover(eng)) return origWithFallback.apply(this, arguments);
        if (isDown(eng) && hasFalKey()) return viaFal(eng, preferredModel, requestBody, down[eng].reason, statusCallback);
        try {
            return await origWithFallback.apply(this, arguments);
        } catch (err) {
            if (isAbort(err) || isSpendCap(err)) throw err;
            if (providerDown(err) || eng === 'claude_code') markDown(eng, err);
            return viaFal(eng, preferredModel, requestBody, err, statusCallback);
        }
    }

    window._callGeminiRaw = rawWithFailover;
    window._callGeminiWithFallback = withFallbackFailover;

    function reset() { down = {}; noticed = {}; try { if (typeof _refreshSuperAnyheroesproEngineUiState === 'function') _refreshSuperAnyheroesproEngineUiState(); } catch (_) {} }
    window.addEventListener('ahp:keys-changed', reset);
    if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
        var origSync = window._syncAnyheroesproProcessingEngineConfig;
        window._syncAnyheroesproProcessingEngineConfig = function () { reset(); return origSync.apply(this, arguments); };
    }

    window.AnyheroesproEngineFailover = {
        status: function () { return { down: JSON.parse(JSON.stringify(down)), fallbacks: Object.assign({}, stats), cooldownMs: COOLDOWN_MS }; },
        reset: reset,
        _classify: providerDown,
        _falModelFor: falModelFor,
        _falCandidatesFor: falCandidatesFor
    };
})();
