/* anyheroespro — Direct-Text Personal Encrypted Key Vault UI (v1.6.0)
 * Dedicated card, white brand mark, live connection test & permanent AES-256 save
 * per provider: Google Gemini (AI Studio), Google Vertex AI Platform, fal.ai, Claude, Deepgram.
 * Zero folder browsing — direct text paste only. */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var KS = window.AnyheroesproKeystore;
    if (!KS) return;

    var LABELS = {
        gemini: 'Google Gemini',
        vertex: 'Vertex AI',
        fal: 'fal.ai',
        claude: 'Claude',
        deepgram: 'Deepgram'
    };
    var INPUTS = {
        gemini: 'ahpInputGemini',
        vertex: 'ahpInputVertex',
        fal: 'ahpInputFal',
        claude: 'ahpInputClaude',
        deepgram: 'ahpInputDeepgram'
    };
    var MASKS = {
        gemini: 'ahpMaskGemini',
        vertex: 'ahpMaskVertex',
        fal: 'ahpMaskFal',
        claude: 'ahpMaskClaude',
        deepgram: 'ahpMaskDeepgram'
    };
    var RESULTS = {
        gemini: 'ahpResultGemini',
        vertex: 'ahpResultVertex',
        fal: 'ahpResultFal',
        claude: 'ahpResultClaude',
        deepgram: 'ahpResultDeepgram'
    };

    function isEnglish() {
        return !!(document.documentElement && document.documentElement.lang === 'en');
    }
    function tr(ar, en) { return isEnglish() ? en : ar; }

    function decorateVaultLogos() {
        if (!window.AnyheroesBrandIcons) return;
        document.querySelectorAll('.ahp-vault-title[data-brand-mark]').forEach(function (el) {
            if (el.dataset.decorated) return;
            var iconKey = el.getAttribute('data-brand-mark');
            var svg = window.AnyheroesBrandIcons.svg(iconKey, { size: 15 });
            if (svg) {
                svg.classList.add('ahp-brand-icon');
                el.insertBefore(svg, el.firstChild);
                el.insertBefore(document.createTextNode(' '), svg.nextSibling);
                el.dataset.decorated = '1';
            }
        });
    }

    function setProviderResult(provider, msg, state) {
        var el = $(RESULTS[provider]);
        if (!el) return;
        el.textContent = msg || '';
        el.className = 'ahp-vault-result' + (state ? (' is-' + state) : '');
    }

    function feedback(msg, ok) {
        var f = $('ahpKeysFeedback');
        if (!f) return;
        f.textContent = msg;
        f.className = 'ahp-feedback ' + (ok ? 'ok' : 'bad');
    }

    function autoActivateWorkingEngine(savedMap) {
        try {
            var sync = window._syncAnyheroesproProcessingEngineConfig;
            if (typeof sync !== 'function') return;
            var current = (typeof window._getActiveAnyheroesproProcessingEngine === 'function') ? window._getActiveAnyheroesproProcessingEngine() : '';
            var has = KS.hasKeys();
            if (savedMap && (savedMap.gemini || savedMap.vertexApiKey)) {
                sync('vertex', null, null, null, false);
            } else if (savedMap && savedMap.fal && (!current || (current === 'vertex' && !has.gemini && !has.vertex))) {
                sync('fal', null, null, null, false);
            } else if (savedMap && savedMap.claude && !has.gemini && !has.vertex && !has.fal) {
                sync('claude_code', null, null, null, false);
            } else if (typeof window._refreshSuperAnyheroesproEngineUiState === 'function') {
                window._refreshSuperAnyheroesproEngineUiState();
            }
        } catch (_) {}
    }

    function render(detail) {
        decorateVaultLogos();
        var has = (detail && detail.has) || KS.hasKeys();
        var masked = (detail && detail.masked) || (KS.maskedStatus ? KS.maskedStatus() : {});
        var grid = $('ahpKeysStatus');
        if (grid) {
            grid.innerHTML = '';
            Object.keys(LABELS).forEach(function (k) {
                var on = k === 'gemini' ? !!has.geminiApiKey : !!has[k];
                var div = document.createElement('div');
                div.className = 'ahp-key-chip' + (on ? ' is-on' : '');
                var dotEl = document.createElement('span');
                dotEl.className = 'ahp-dot';
                var bEl = document.createElement('b');
                bEl.textContent = LABELS[k];
                if (window.AnyheroesBrandIcons) {
                    var iconKey = k === 'vertex' ? 'googlecloud' : k;
                    var svg = window.AnyheroesBrandIcons.svg(iconKey, { size: 13 });
                    if (svg) {
                        svg.classList.add('ahp-brand-icon');
                        bEl.insertBefore(svg, bEl.firstChild);
                        bEl.insertBefore(document.createTextNode(' '), svg.nextSibling);
                    }
                }
                var sm = document.createElement('small');
                sm.textContent = on ? tr('مشفّر ونشط', 'Encrypted') : tr('غير مضاف', 'Not set');
                div.appendChild(dotEl);
                div.appendChild(bEl);
                div.appendChild(sm);
                grid.appendChild(div);
            });
        }

        Object.keys(MASKS).forEach(function (provider) {
            var badge = $(MASKS[provider]);
            var info = masked[provider] || {};
            if (badge) {
                badge.textContent = info.configured ? ('🔒 ' + info.mask) : tr('غير مضاف', 'Not set');
                badge.classList.toggle('is-saved', !!info.configured);
            }
            var inp = $(INPUTS[provider]);
            if (inp && document.activeElement !== inp && !inp.dataset.typing) {
                inp.value = '';
                inp.placeholder = info.configured
                    ? tr('محفوظ ومخفي (' + info.mask + ') — الصق نصاً جديداً للتحديث', 'Saved & hidden (' + info.mask + ') — paste new text to replace')
                    : tr('الصق المفتاح كنص هنا (يُخفى تلقائياً)', 'Paste direct key text (hidden)');
            }
        });

        var count = ['geminiApiKey', 'vertex', 'fal', 'claude', 'deepgram'].filter(function (k) { return has[k]; }).length;
        var ready = has.geminiApiKey || has.vertex || has.fal || has.claude;
        var dot = $('ahpKeysDot'), txt = $('ahpKeysPillText'), hdrBtn = $('ahpKeysBtn');
        if (dot) dot.className = 'ahp-dot ' + (ready ? 'is-on' : 'is-off');
        if (txt) txt.textContent = count ? (count + ' ' + tr('مفاتيح', 'keys')) : tr('أضف مفاتيحك', 'Add keys');
        if (hdrBtn) hdrBtn.dataset.ready = ready ? 'true' : 'false';
    }

    function open() {
        var m = $('ahpKeysModal');
        if (!m) return;
        m.hidden = false;
        render();
        setTimeout(function () {
            var first = $('ahpInputGemini');
            if (first) first.focus();
        }, 30);
    }
    function close() {
        var m = $('ahpKeysModal');
        if (m) m.hidden = true;
        var b = $('ahpKeysBtn');
        if (b) b.focus();
    }

    function readCandidateFromInput(provider) {
        var inp = $(INPUTS[provider]);
        if (!inp) return '';
        var raw = String(inp.value || '').trim();
        if (!raw || raw.indexOf('•') !== -1) return '';
        // Only strip explicit ENV_VAR= or ENV_VAR: prefixes — NEVER strip `fal_sk_<id>:<secret>`!
        var envMatch = raw.match(/^(?:export\s+)?(GEMINI_API_KEY|GOOGLE_AI_STUDIO_KEY|GOOGLE_API_KEY|GEMINI_KEY|GEMINI|VERTEX_API_KEY|GOOGLE_VERTEX_API_KEY|VERTEX_KEY|VERTEX|FAL_API_KEY|FAL_KEY|FAL|DEEPGRAM_API_KEY|DEEPGRAM_KEY|DEEPGRAM|ANTHROPIC_API_KEY|CLAUDE_API_KEY|CLAUDE)\s*[=:]\s*(.+)$/i);
        if (envMatch) {
            raw = envMatch[2].trim().replace(/^['"]|['"]$/g, '');
        }
        return raw.replace(/^['"]|['"]$/g, '');
    }

    function buildSavePayload(provider, val) {
        var upd = {};
        if (provider === 'vertex') {
            upd.vertexApiKey = val;
            upd.geminiAuthMode = 'vertex';
        } else if (provider === 'gemini') {
            upd.gemini = val;
            upd.geminiAuthMode = 'api-key';
        } else {
            upd[provider] = val;
        }
        return upd;
    }

    function saveSingleProvider(provider) {
        var val = readCandidateFromInput(provider);
        var inp = $(INPUTS[provider]);
        if (!val) {
            var has = KS.hasKeys();
            var already = provider === 'gemini' ? has.geminiApiKey : has[provider];
            if (already) {
                if (provider === 'gemini' || provider === 'vertex') {
                    KS.saveKeys({ geminiAuthMode: provider === 'vertex' ? 'vertex' : 'api-key' });
                    autoActivateWorkingEngine(provider === 'vertex' ? { vertexApiKey: '1' } : { gemini: '1' });
                }
                setProviderResult(provider, tr('🔒 المفتاح محفوظ ومفعّل بالفعل.', '🔒 Key is already saved & active.'), 'ok');
                return true;
            }
            setProviderResult(provider, tr('الصق المفتاح كنص أولاً لحفظه.', 'Paste key text first.'), 'bad');
            return false;
        }
        if (provider === 'fal' && val.indexOf(':') === -1) {
            setProviderResult('fal', tr(
                '⚠️ هذا معرّف المفتاح (Key ID فقط بدون :secret). في صفحة fal.ai/dashboard/keys اضغط زر + Create لإنشاء مفتاح جديد وانسخ النص الكامل المحتوي على نقطتين (key_id:key_secret).',
                '⚠️ This is only a Key ID (missing :secret). In fal.ai/dashboard/keys click + Create and copy the full key_id:key_secret shown once.'
            ), 'bad');
            feedback(tr('⚠️ مفتاح fal.ai ناقص الجزء السري (:secret) — أنشئ مفتاحاً جديداً من + Create.', '⚠️ fal.ai key is missing :secret — create a new key via + Create.'), false);
            return false;
        }
        // Guard cross-pasting between Google AI Studio (`AIza...`) and Google Vertex AI (`AQ....`)
        if (provider === 'gemini' && /^AQ\.[A-Za-z0-9_\-]{16,}$/.test(val)) {
            setProviderResult('gemini', tr('⚠️ هذا مفتاح Google Vertex AI (AQ.) — تم نقله وحفظه تلقائياً في خانة Vertex AI بالأسفل!', '⚠️ Detected Vertex AI key (AQ.) — saved under Google Vertex AI below!'), 'wait');
            if (inp) { delete inp.dataset.typing; inp.value = ''; }
            var vUpd = buildSavePayload('vertex', val);
            KS.saveKeys(vUpd);
            autoActivateWorkingEngine(vUpd);
            render();
            setProviderResult('vertex', tr('🔒 تم حفظ مفتاح Google Vertex AI وتفعيله.', '🔒 Saved & activated Google Vertex AI key.'), 'ok');
            return true;
        }
        if (provider === 'vertex' && /^AIza[0-9A-Za-z_\-]{25,}$/.test(val)) {
            setProviderResult('vertex', tr('⚠️ هذا مفتاح Google AI Studio (AIza...) — تم نقله وحفظه تلقائياً في خانة Google Gemini بالأعلى!', '⚠️ Detected AI Studio key (AIza...) — saved under Google Gemini above!'), 'wait');
            if (inp) { delete inp.dataset.typing; inp.value = ''; }
            var gUpd = buildSavePayload('gemini', val);
            KS.saveKeys(gUpd);
            autoActivateWorkingEngine(gUpd);
            render();
            setProviderResult('gemini', tr('🔒 تم حفظ مفتاح Google Gemini وتفعيله.', '🔒 Saved & activated Google Gemini key.'), 'ok');
            return true;
        }

        var upd = buildSavePayload(provider, val);
        KS.saveKeys(upd);
        if (inp) { delete inp.dataset.typing; inp.value = ''; }
        autoActivateWorkingEngine(upd);
        render();
        setProviderResult(provider, tr('🔒 تم الحفظ والتشفير محلياً على جهازك وإخفاء المفتاح.', '🔒 Encrypted & saved locally on this device.'), 'ok');
        feedback(tr('✅ تم حفظ مفتاح ' + LABELS[provider] + ' بشكل دائم ومشفّر.', '✅ ' + LABELS[provider] + ' key saved permanently.'), true);
        return true;
    }

    async function verifySingleProvider(provider, btnEl) {
        if (typeof KS.verifyProviderKey !== 'function') return;
        var typed = readCandidateFromInput(provider);
        if (btnEl) btnEl.disabled = true;
        setProviderResult(provider, tr('⏳ جارٍ اختبار الاتصال المباشر...', '⏳ Testing live connection...'), 'wait');
        try {
            var res = await KS.verifyProviderKey(provider, typed);
            if (res && res.ok) {
                if (typed) {
                    var upd = buildSavePayload(provider, typed);
                    KS.saveKeys(upd);
                    var inp = $(INPUTS[provider]);
                    if (inp) { delete inp.dataset.typing; inp.value = ''; }
                    autoActivateWorkingEngine(upd);
                    render();
                }
                var savedNote = typed ? tr(' · تم الحفظ والتشفير تلقائياً', ' · Auto-saved & encrypted') : '';
                setProviderResult(provider, '✅ ' + tr('متصل بنجاح', 'Connected') + ' (' + res.ms + 'ms · ' + (res.model || LABELS[provider]) + ')' + savedNote, 'ok');
            } else {
                setProviderResult(provider, '❌ ' + tr('فشل الاتصال: ', 'Failed: ') + ((res && res.error) || 'Error'), 'bad');
            }
            return res;
        } finally {
            if (btnEl) btnEl.disabled = false;
        }
    }

    function saveAllTyped() {
        var upd = {}, count = 0, blockedFal = false;
        Object.keys(INPUTS).forEach(function (provider) {
            var v = readCandidateFromInput(provider);
            if (v) {
                if (provider === 'fal' && v.indexOf(':') === -1) {
                    blockedFal = true;
                    setProviderResult('fal', tr(
                        '⚠️ هذا معرّف المفتاح (Key ID فقط بدون :secret). في صفحة fal.ai/dashboard/keys اضغط زر + Create لإنشاء مفتاح جديد وانسخ النص الكامل المحتوي على نقطتين (key_id:key_secret).',
                        '⚠️ This is only a Key ID (missing :secret). In fal.ai/dashboard/keys click + Create and copy the full key_id:key_secret shown once.'
                    ), 'bad');
                    return;
                }
                Object.assign(upd, buildSavePayload(provider, v));
                count++;
                var inp = $(INPUTS[provider]);
                if (inp) { delete inp.dataset.typing; inp.value = ''; }
                setProviderResult(provider, tr('🔒 تم الحفظ والتشفير محلياً.', '🔒 Saved & encrypted locally.'), 'ok');
            }
        });
        if (!count) {
            render();
            if (blockedFal) {
                return feedback(tr('⚠️ مفتاح fal.ai ناقص الجزء السري (:secret) — أنشئ مفتاحاً جديداً من + Create.', '⚠️ fal.ai key is missing :secret — create a new key via + Create.'), false);
            }
            return feedback(tr('المفاتيح الحالية محفوظة ومخفية بالفعل. الصق نصاً جديداً في أي خانة للتحديث.', 'Keys are already saved & hidden. Paste new key text in any box to update.'), true);
        }
        KS.saveKeys(upd);
        autoActivateWorkingEngine(upd);
        render();
        feedback(tr('✅ تم حفظ وتشفير ' + count + ' مفاتيح بشكل دائم على جهازك.', '✅ Saved & encrypted ' + count + ' keys on this device.'), true);
    }

    async function testAllConfigured() {
        saveAllTyped();
        var has = KS.hasKeys();
        var targets = ['gemini', 'vertex', 'fal', 'claude', 'deepgram'].filter(function (p) {
            return p === 'gemini' ? has.geminiApiKey : has[p];
        });
        if (!targets.length) {
            return feedback(tr('الصق مفتاحاً واحداً على الأقل كنص ثم اضغط اختبار.', 'Paste at least one key first.'), false);
        }
        var btn = $('ahpTestAllVault');
        if (btn) btn.disabled = true;
        feedback(tr('⏳ جارٍ اختبار كل المفاتيح المحفوظة...', '⏳ Testing all saved keys...'), true);
        try {
            var results = await Promise.all(targets.map(function (p) { return verifySingleProvider(p, null); }));
            var okCount = results.filter(function (r) { return r && r.ok; }).length;
            feedback(
                okCount === targets.length
                    ? tr('✅ كل المفاتيح المحفوظة متصلة وتعمل بنجاح (' + okCount + '/' + targets.length + ').', '✅ All saved keys verified (' + okCount + '/' + targets.length + ').')
                    : tr('⚠️ نجح ' + okCount + ' من ' + targets.length + ' — راجع نتيجة كل مفتاح بالأعلى.', '⚠️ ' + okCount + '/' + targets.length + ' passed — check each card above.'),
                okCount === targets.length
            );
        } finally {
            if (btn) btn.disabled = false;
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        if ($('ahpKeysBtn')) $('ahpKeysBtn').addEventListener('click', open);
        if ($('ahpKeysPill')) $('ahpKeysPill').addEventListener('click', open);
        if ($('ahpKeysModal')) {
            $('ahpKeysModal').addEventListener('click', function (e) {
                if (e.target === this || e.target.closest('[data-ahp-close]')) close();
            });
        }
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('ahpKeysModal') && !$('ahpKeysModal').hidden) close(); });

        Object.keys(INPUTS).forEach(function (provider) {
            var inp = $(INPUTS[provider]);
            if (!inp) return;
            inp.addEventListener('input', function () { inp.dataset.typing = inp.value ? '1' : ''; });
            inp.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') { e.preventDefault(); saveSingleProvider(provider); }
            });
        });

        document.querySelectorAll('[data-vault-save]').forEach(function (btn) {
            btn.addEventListener('click', function () { saveSingleProvider(btn.getAttribute('data-vault-save')); });
        });
        document.querySelectorAll('[data-vault-test]').forEach(function (btn) {
            btn.addEventListener('click', function () { verifySingleProvider(btn.getAttribute('data-vault-test'), btn); });
        });

        if ($('ahpSaveAllVault')) $('ahpSaveAllVault').addEventListener('click', saveAllTyped);
        if ($('ahpTestAllVault')) $('ahpTestAllVault').addEventListener('click', testAllConfigured);
        if ($('ahpClearKeys')) {
            $('ahpClearKeys').addEventListener('click', function () {
                KS.clearSavedKeys();
                Object.keys(RESULTS).forEach(function (p) { setProviderResult(p, '', ''); });
                render();
                feedback(tr('تم مسح المفاتيح المحفوظة من الخزنة المشفّرة.', 'Cleared saved keys from encrypted vault.'), true);
            });
        }
        window.addEventListener('ahp:keys-changed', function (e) { render(e.detail); });
        document.addEventListener('anyheroes:language', function () { render(); });
        render();
    });
})();
