/* anyheroespro — Keys centre UI: status pills, folder access, paste-as-text, JSON import. */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var KS = window.AnyheroesproKeystore;
    if (!KS) return;
    var fs = require('fs'), path = require('path');

    var LABELS = { gemini: 'Gemini', vertex: 'Vertex AI', fal: 'fal.ai', deepgram: 'Deepgram', claude: 'Claude' };

    function render(detail) {
        var has = (detail && detail.has) || KS.hasKeys();
        var src = (detail && detail.sources) || KS.keySources();
        var grid = $('ahpKeysStatus');
        if (grid) {
            grid.innerHTML = '';
            Object.keys(LABELS).forEach(function (k) {
                var on = !!has[k];
                var from = k === 'vertex' ? src.vertexKeyPath : src[k];
                var div = document.createElement('div');
                div.className = 'ahp-key-chip' + (on ? ' is-on' : '');
                div.innerHTML = '<span class="ahp-dot"></span><b></b><small></small>';
                div.querySelector('b').textContent = LABELS[k];
                div.querySelector('small').textContent = on ? (from === 'folder' ? 'من الفولدر' : 'محفوظ كتكست') : 'غير مضاف';
                grid.appendChild(div);
            });
        }
        var count = Object.keys(LABELS).filter(function (k) { return has[k]; }).length;
        var ready = has.gemini || has.vertex || has.fal;
        var dot = $('ahpKeysDot'), txt = $('ahpKeysPillText');
        if (dot) dot.className = 'ahp-dot ' + (ready ? 'is-on' : 'is-off');
        if (txt) txt.textContent = count ? (count + ' مفاتيح') : 'أضف مفاتيحك';
        var fp = $('ahpKeysFolderPath');
        if (fp) fp.textContent = KS.keysFolders().join('  ·  ');
    }

    function open() { var m = $('ahpKeysModal'); m.hidden = false; render(); setTimeout(function () { $('ahpKeysText').focus(); }, 30); }
    function close() { $('ahpKeysModal').hidden = true; $('ahpKeysBtn').focus(); }
    function feedback(msg, ok) { var f = $('ahpKeysFeedback'); f.textContent = msg; f.className = 'ahp-feedback ' + (ok ? 'ok' : 'bad'); }

    function writeToUserFolder(name, content) {
        var dir = KS.keysFolders()[KS.keysFolders().length - 1];
        try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
        var p = path.join(dir, name);
        fs.writeFileSync(p, content, 'utf8');
        return p;
    }

    function saveText() {
        var raw = $('ahpKeysText').value.trim();
        if (!raw) return feedback('الصق مفتاح أو أكثر الأول.', false);
        try {
            if (raw.charAt(0) === '{') {
                var j = JSON.parse(raw);
                if (j.type !== 'service_account' || !j.private_key) return feedback('ملف JSON ده مش Service Account صالح.', false);
                writeToUserFolder('vertex-service-account.json', JSON.stringify(j, null, 2));
                KS.saveKeys({ geminiAuthMode: 'vertex' });
            } else {
                var map = { DEEPGRAM_API_KEY: 'deepgram', DEEPGRAM: 'deepgram', GEMINI_API_KEY: 'gemini', GOOGLE_API_KEY: 'gemini', GEMINI: 'gemini', FAL_KEY: 'fal', FAL: 'fal', ANTHROPIC_API_KEY: 'claude', CLAUDE: 'claude' };
                var upd = {}, n = 0;
                raw.split(/\r?\n/).forEach(function (line) {
                    var m = line.trim().match(/^([A-Za-z_]+)\s*[=:]\s*(.+)$/);
                    if (m && map[m[1].toUpperCase()]) { upd[map[m[1].toUpperCase()]] = m[2].trim().replace(/^['"]|['"]$/g, ''); n++; }
                });
                if (!n) {
                    // a single bare key: guess the provider from its shape
                    if (/^AIza[0-9A-Za-z_\-]{30,}$/.test(raw)) upd.gemini = raw;
                    else if (/^[^:\s]+:[^:\s]+$/.test(raw)) upd.fal = raw;
                    else if (/^sk-ant-/.test(raw)) upd.claude = raw;
                    else if (/^[0-9a-f]{40}$/i.test(raw)) upd.deepgram = raw;
                    else return feedback('مش عارف نوع المفتاح. اكتبه بصيغة GEMINI_API_KEY=... مثلًا.', false);
                }
                if (upd.gemini) upd.geminiAuthMode = 'api-key';
                KS.saveKeys(upd);
            }
            $('ahpKeysText').value = '';
            feedback('✅ تم الحفظ والتفعيل فورًا.', true);
        } catch (e) { feedback('تعذّر الحفظ: ' + e.message, false); }
    }

    document.addEventListener('DOMContentLoaded', function () {
        $('ahpKeysBtn').addEventListener('click', open);
        $('ahpKeysPill').addEventListener('click', open);
        $('ahpKeysModal').addEventListener('click', function (e) { if (e.target === this || e.target.closest('[data-ahp-close]')) close(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('ahpKeysModal').hidden) close(); });
        $('ahpSaveKeysText').addEventListener('click', saveText);
        $('ahpClearKeys').addEventListener('click', function () { KS.clearSavedKeys(); feedback('تم مسح المفاتيح المحفوظة كتكست (ملفات الفولدر لم تُمس).', true); });
        $('ahpOpenKeysFolder').addEventListener('click', function () {
            var dir = KS.keysFolders()[0];
            try { fs.mkdirSync(dir, { recursive: true }); } catch (_) {}
            try { window.cep.util.openURLInDefaultBrowser('file:///' + dir.replace(/\\/g, '/')); }
            catch (_) { try { require('child_process').exec('explorer "' + dir + '"'); } catch (__) {} }
        });
        $('ahpImportJson').addEventListener('click', function () { $('ahpImportJsonInput').click(); });
        $('ahpImportJsonInput').addEventListener('change', function () {
            var f = this.files && this.files[0];
            if (!f) return;
            try {
                var content = fs.readFileSync(f.path, 'utf8');
                writeToUserFolder(path.basename(f.path), content);
                feedback('✅ تم نسخ ' + path.basename(f.path) + ' لفولدر المفاتيح وتفعيله.', true);
            } catch (e) { feedback('تعذّر الاستيراد: ' + e.message, false); }
            this.value = '';
        });
        window.addEventListener('ahp:keys-changed', function (e) { render(e.detail); });
        render();
    });
})();
