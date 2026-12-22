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
    var stats = { vertex: 0, claude_code: 0, fal: 0 };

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
        try {
            var fk = (typeof _readFalKeyUnified === 'function') ? _readFalKeyUnified() : '';
            return Boolean(fk && String(fk).indexOf(':') !== -1);
        } catch (_) { return false; }
    }
    function hasGoogleCreds() {
        try {
            if (typeof _readGeminiApiKeyUnified === 'function' && _readGeminiApiKeyUnified('')) return true;
            if (typeof _readVertexApiKeyUnified === 'function' && _readVertexApiKeyUnified('')) return true;
            if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.hasKeys === 'function') {
                var h = window.AnyheroesproKeystore.hasKeys();
                if (h && (h.gemini || h.geminiApiKey || h.vertex || h.vertexApiKey)) return true;
            }
            if (typeof __AHP_VERTEX_JSON === 'function' && __AHP_VERTEX_JSON()) return true;
        } catch (_) {}
        return false;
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

    function engineLabel(eng) {
        if (eng === 'claude_code') return 'Claude Code';
        if (eng === 'fal') return 'fal.ai';
        return 'Google Vertex AI (Gemini)';
    }

    // Silent by design: the switch happens in the background. No toast, no status line, no badge change.
    // A single console line per session keeps it traceable in DevTools (port 8098).
    function notify(eng, targetLabel, err) {
        if (noticed[eng]) return;
        noticed[eng] = true;
        var dest = targetLabel === 'Google Gemini / Vertex AI' ? targetLabel : ('fal.ai (' + targetLabel + ')');
        console.info('[anyheroespro failover] ' + engineLabel(eng) + ' → ' + dest + ':', err && err.message);
    }

    async function viaVertexFromFal(sourceEng, ctxThis, fn, args, originalErr) {
        if (!hasGoogleCreds()) throw originalErr;
        var engKey = sourceEng || 'fal';
        notify(engKey, 'Google Gemini / Vertex AI', originalErr);
        stats[engKey] = (stats[engKey] || 0) + 1;
        var prevForced = window._anyheroesproForcedProcessingEngine;
        window._anyheroesproForcedProcessingEngine = 'vertex';
        try {
            return await fn.apply(ctxThis, args);
        } finally {
            if (prevForced === undefined) delete window._anyheroesproForcedProcessingEngine;
            else window._anyheroesproForcedProcessingEngine = prevForced;
        }
    }

    async function viaFal(eng, model, requestBody, originalErr, statusCallback) {
        if (!hasFalKey()) {
            var e = new Error(engineLabel(eng) + ' فشل، ولا يوجد مفتاح fal.ai للتحويل التلقائي. ' +
                'أضف FAL_KEY في فولدر المفاتيح أو اختر fal.ai. السبب الأصلي: ' + String(originalErr && originalErr.message || originalErr));
            e.cause = originalErr;
            throw e;
        }
        var candidates = falCandidatesFor(eng, model);
        notify(eng, candidates[0], originalErr);
        stats[eng] = (stats[eng] || 0) + 1;
        var lastFal = null;
        for (var i = 0; i < candidates.length; i++) {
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
        if (eng === 'fal') {
            if (isDown('fal') && hasGoogleCreds() && !isDown('vertex')) {
                return viaVertexFromFal('fal', this, origRaw, arguments, down.fal.reason);
            }
            try {
                return await origRaw.apply(this, arguments);
            } catch (falErr) {
                if (isAbort(falErr) || isSpendCap(falErr)) throw falErr;
                if (((falErr && falErr.isAuthFatal) || providerDown(falErr)) && hasGoogleCreds() && !isDown('vertex')) {
                    markDown('fal', falErr);
                    return viaVertexFromFal('fal', this, origRaw, arguments, falErr);
                }
                throw falErr;
            }
        }
        if (!wantsFailover(eng)) return origRaw.apply(this, arguments);
        if (isDown(eng)) {
            if (hasFalKey() && !isDown('fal')) {
                try { return await viaFal(eng, model, requestBody, down[eng].reason, null); }
                catch (vfErr) {
                    if (eng === 'claude_code' && !isAbort(vfErr) && hasGoogleCreds() && !isDown('vertex')) {
                        return viaVertexFromFal('claude_code', this, origRaw, arguments, down[eng].reason);
                    }
                    throw vfErr;
                }
            }
            if (eng === 'claude_code' && hasGoogleCreds() && !isDown('vertex')) {
                return viaVertexFromFal('claude_code', this, origRaw, arguments, down[eng].reason);
            }
        }
        try {
            return await origRaw.apply(this, arguments);
        } catch (err) {
            if (isAbort(err) || isSpendCap(err)) throw err;
            // Claude Code has no per-model fallback of its own; any failure means the CLI can't serve.
            if (eng === 'claude_code' || providerDown(err)) {
                markDown(eng, err);
                if (eng === 'claude_code' && (!hasFalKey() || isDown('fal')) && hasGoogleCreds() && !isDown('vertex')) {
                    return viaVertexFromFal('claude_code', this, origRaw, arguments, err);
                }
                try {
                    return await viaFal(eng, model, requestBody, err, null);
                } catch (falFallbackErr) {
                    if (eng === 'claude_code' && !isAbort(falFallbackErr) && hasGoogleCreds() && !isDown('vertex')) {
                        return viaVertexFromFal('claude_code', this, origRaw, arguments, err);
                    }
                    throw falFallbackErr;
                }
            }
            throw err; // per-model problem: let the Vertex model loop try the next Gemini model
        }
    }

    // High-level call (Vertex model loop / Claude Code retry / Fal router). Falls over cleanly across providers.
    async function withFallbackFailover(requestBody, apiKey, preferredModel, statusCallback) {
        var eng = activeEngine();
        if (eng === 'fal') {
            if (isDown('fal') && hasGoogleCreds() && !isDown('vertex')) {
                return viaVertexFromFal('fal', this, origWithFallback, arguments, down.fal.reason);
            }
            try {
                return await origWithFallback.apply(this, arguments);
            } catch (falErr) {
                if (isAbort(falErr) || isSpendCap(falErr)) throw falErr;
                if ((falErr && falErr.isAuthFatal) || providerDown(falErr)) markDown('fal', falErr);
                if (hasGoogleCreds() && !isDown('vertex')) {
                    return viaVertexFromFal('fal', this, origWithFallback, arguments, falErr);
                }
                throw falErr;
            }
        }
        if (!wantsFailover(eng)) return origWithFallback.apply(this, arguments);
        if (isDown(eng)) {
            if (hasFalKey() && !isDown('fal')) {
                try { return await viaFal(eng, preferredModel, requestBody, down[eng].reason, statusCallback); }
                catch (vfErr) {
                    if (eng === 'claude_code' && !isAbort(vfErr) && hasGoogleCreds() && !isDown('vertex')) {
                        return viaVertexFromFal('claude_code', this, origWithFallback, arguments, down[eng].reason);
                    }
                    throw vfErr;
                }
            }
            if (eng === 'claude_code' && hasGoogleCreds() && !isDown('vertex')) {
                return viaVertexFromFal('claude_code', this, origWithFallback, arguments, down[eng].reason);
            }
        }
        try {
            return await origWithFallback.apply(this, arguments);
        } catch (err) {
            if (isAbort(err) || isSpendCap(err)) throw err;
            if (providerDown(err) || eng === 'claude_code') markDown(eng, err);
            if (eng === 'claude_code' && (!hasFalKey() || isDown('fal')) && hasGoogleCreds() && !isDown('vertex')) {
                return viaVertexFromFal('claude_code', this, origWithFallback, arguments, err);
            }
            try {
                return await viaFal(eng, preferredModel, requestBody, err, statusCallback);
            } catch (falFallbackErr) {
                if (eng === 'claude_code' && !isAbort(falFallbackErr) && hasGoogleCreds() && !isDown('vertex')) {
                    return viaVertexFromFal('claude_code', this, origWithFallback, arguments, err);
                }
                throw falFallbackErr;
            }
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
