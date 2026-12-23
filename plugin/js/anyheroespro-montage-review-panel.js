/**
 * 🎓 Montage Review Panel (frontend) — shown after EVERY SUPER anyheroespro / anyheroespro Chat montage.
 * Buttons: "🌟 مونتاج مبدع" (approve) / "⛔ غير مقبول" (reject + comment) → editor proposal →
 * "✅ اعتمد التعديل" / "💬 مش ده" (keep talking) until approved. Nothing is learned before the verdict.
 * UI rules (ui-ux-pro-max): dark OLED surface, 4.5:1 contrast, visible focus, Esc closes, focus returns,
 * buttons disabled while busy, RTL, reduced-motion friendly.
 */
(function (root) {
    'use strict';
    var R = function () { return root.AnyheroesproMontageReview; };
    var _openerEl = null;
    var _busy = false;

    var CSS = '' +
        '#anyheroesproReviewDock{position:fixed;inset:auto 12px 12px 12px;z-index:99999;direction:rtl;font-family:Cairo,"Segoe UI",sans-serif;}' +
        '#anyheroesproReviewDock .brv-card{background:#0b0f19;border:1.5px solid #a855f7;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.6),0 0 24px rgba(168,85,247,.25);padding:12px 14px;color:#f1f5f9;max-height:70vh;display:flex;flex-direction:column;gap:8px}' +
        '#anyheroesproReviewDock h3{margin:0;font-size:13px;color:#e9d5ff;display:flex;justify-content:space-between;align-items:center;gap:8px}' +
        '#anyheroesproReviewDock .brv-sub{font-size:10.5px;color:#cbd5e1;line-height:1.6}' +
        '#anyheroesproReviewDock .brv-row{display:flex;gap:8px;flex-wrap:wrap}' +
        '#anyheroesproReviewDock button{font:inherit;font-size:11.5px;font-weight:800;border-radius:9px;padding:8px 12px;cursor:pointer;border:1.5px solid transparent;min-height:36px}' +
        '#anyheroesproReviewDock button:focus-visible,#anyheroesproReviewDock textarea:focus-visible{outline:3px solid #fbbf24;outline-offset:2px}' +
        '#anyheroesproReviewDock button[disabled]{opacity:.55;cursor:progress}' +
        '#anyheroesproReviewDock .brv-approve{background:#0E6640;color:#fff;border-color:#34d399}' +
        '#anyheroesproReviewDock .brv-reject{background:#7f1d1d;color:#fff;border-color:#f87171}' +
        '#anyheroesproReviewDock .brv-accept{background:#FD7D00;color:#111;border-color:#fdba74}' +
        '#anyheroesproReviewDock .brv-ghost{background:transparent;color:#cbd5e1;border-color:#475569}' +
        '#anyheroesproReviewDock textarea{width:100%;min-height:58px;resize:vertical;background:#111827;color:#f8fafc;border:1px solid #475569;border-radius:8px;padding:8px;font:inherit;font-size:11.5px;box-sizing:border-box}' +
        '#anyheroesproReviewDock .brv-log{overflow:auto;max-height:34vh;display:flex;flex-direction:column;gap:6px;padding-left:2px}' +
        '#anyheroesproReviewDock .brv-msg{font-size:11px;line-height:1.65;border-radius:9px;padding:7px 9px;white-space:pre-wrap}' +
        '#anyheroesproReviewDock .brv-msg.user{background:#1e293b;border:1px solid #334155;align-self:flex-start}' +
        '#anyheroesproReviewDock .brv-msg.editor{background:#1f1433;border:1px solid #6d28d9;align-self:flex-end}' +
        '#anyheroesproReviewDock .brv-status{font-size:10.5px;color:#a7f3d0}' +
        '@media (prefers-reduced-motion:no-preference){#anyheroesproReviewDock .brv-card{animation:brvIn .18s ease-out}}' +
        '@keyframes brvIn{from{transform:translateY(12px);opacity:0}to{transform:none;opacity:1}}';

    function _el(tag, attrs, text) {
        var e = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) { if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
        if (text !== undefined) e.textContent = text;
        return e;
    }
    function _ensureCss() {
        if (document.getElementById('anyheroesproReviewDockCss')) return;
        var s = _el('style', { id: 'anyheroesproReviewDockCss' }); s.textContent = CSS; document.head.appendChild(s);
    }
    function close() {
        var d = document.getElementById('anyheroesproReviewDock');
        if (d) d.remove();
        document.removeEventListener('keydown', _onKey, true);
        if (_openerEl && typeof _openerEl.focus === 'function') { try { _openerEl.focus(); } catch (_) {} }
    }
    function _onKey(e) {
        if (e.key === 'Escape') { e.stopPropagation(); close(); }
        if (e.key === 'Tab') {
            var d = document.getElementById('anyheroesproReviewDock'); if (!d) return;
            var f = d.querySelectorAll('button:not([disabled]),textarea');
            if (!f.length) return;
            var first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    }
    function _setBusy(b, msg) {
        _busy = b;
        var d = document.getElementById('anyheroesproReviewDock'); if (!d) return;
        d.querySelectorAll('button[data-act]').forEach(function (x) { x.disabled = b; });
        var st = d.querySelector('.brv-status'); if (st) st.textContent = msg || '';
    }
    function _renderLog(review) {
        var d = document.getElementById('anyheroesproReviewDock'); if (!d) return;
        var log = d.querySelector('.brv-log'); if (!log) return;
        log.innerHTML = '';
        (review.conversation || []).forEach(function (m) { log.appendChild(_el('div', { class: 'brv-msg ' + (m.role === 'user' ? 'user' : 'editor') }, (m.role === 'user' ? '👤 ' : '🎬 ') + m.text)); });
        log.scrollTop = log.scrollHeight;
    }

    function open(reviewId) {
        var api = R(); if (!api) return null;
        var review = reviewId ? api.getReview(reviewId) : api.getPendingReview();
        if (!review) return null;
        _ensureCss();
        close();
        _openerEl = document.activeElement;
        var dock = _el('div', { id: 'anyheroesproReviewDock', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'brvTitle' });
        var card = _el('div', { class: 'brv-card' });
        var h = _el('h3', { id: 'brvTitle' });
        h.appendChild(_el('span', {}, '🎓 راجع المونتاج على التايم لاين: ' + (review.sequenceName || '')));
        var x = _el('button', { class: 'brv-ghost', 'aria-label': 'إغلاق', 'data-act': 'close' }, '✕'); x.onclick = close; h.appendChild(x);
        card.appendChild(h);
        card.appendChild(_el('div', { class: 'brv-sub' }, 'شغّل الفيديو وراجعه. anyheroespro كات برو لاب مش هيحفظ طريقة المونتاج في الذاكرة إلا بعد رأيك. لو مش عاجبك اكتب إيه اللي مش مظبوط (ممكن تحدد الثانية زي 1:23) وهيردّ عليك بالتعديل اللي هيطبقه.'));
        var log = _el('div', { class: 'brv-log', 'aria-live': 'polite' }); card.appendChild(log);
        var ta = _el('textarea', { id: 'brvComment', placeholder: 'اكتب ملاحظتك هنا… مثال: الترتيب متلخبط والقطع بيقص الكلمة عند 1:23', 'aria-label': 'ملاحظتك على المونتاج' });
        card.appendChild(ta);
        var row = _el('div', { class: 'brv-row' });
        var bA = _el('button', { class: 'brv-approve', 'data-act': 'approve' }, '🌟 مونتاج مبدع');
        var bR = _el('button', { class: 'brv-reject', 'data-act': 'reject' }, '⛔ غير مقبول');
        var bOk = _el('button', { class: 'brv-accept', 'data-act': 'accept', hidden: 'hidden' }, '✅ اعتمد التعديل');
        var bTalk = _el('button', { class: 'brv-ghost', 'data-act': 'talk', hidden: 'hidden' }, '💬 مش ده — كمّل معايا');
        var bThink = _el('button', { class: 'brv-accept', 'data-act': 'think', hidden: 'hidden' }, '🧠 فكّر وصلّح بالأدوات');
        var bRun = _el('button', { class: 'brv-approve', 'data-act': 'run', hidden: 'hidden' }, '✅ نفّذ التعديل على نسخة');
        row.appendChild(bA); row.appendChild(bR); row.appendChild(bOk); row.appendChild(bTalk); row.appendChild(bThink); row.appendChild(bRun);
        card.appendChild(row);
        card.appendChild(_el('div', { class: 'brv-status', role: 'status' }));
        dock.appendChild(card);
        document.body.appendChild(dock);
        document.addEventListener('keydown', _onKey, true);
        _renderLog(review);
        var hasProposal = review.proposals && review.proposals.length && review.status !== 'resolved';
        var Brain = function () { return root.AnyheroesproRepairBrain || null; };
        var pendingPlan = (review.repairPlans || []).filter(function (p) { return p.status === 'awaiting_user'; }).pop() || null;
        if (hasProposal) { bOk.hidden = false; bTalk.hidden = false; if (Brain()) bThink.hidden = false; }
        if (pendingPlan && Brain()) bRun.hidden = false;

        bThink.onclick = async function () {
            if (_busy || !Brain()) return;
            _setBusy(true, '🧠 محرك الإصلاح يفحص التايم لاين ويجهّز خطة تعديل آمنة على نسخة عمل...');
            var res = await Brain().planRepair(review.id);
            if (res.ok) {
                pendingPlan = res.plan; _renderLog(res.review); bRun.hidden = false;
                _setBusy(false, 'راجع خطة الإصلاح أعلاه. لو موافق اضغط «نفّذ التعديل على نسخة».'); bRun.focus();
            } else {
                _setBusy(false, '⚠️ لم تتوفر خطة آمنة (' + res.error + ').' + (res.fallbackText ? ' الاقتراح المبدئي ما زال ظاهراً أعلاه.' : ''));
            }
        };
        bRun.onclick = async function () {
            if (_busy || !Brain() || !pendingPlan) return;
            _setBusy(true, '🔧 جارٍ إنشاء نسخة عمل من السيكونس وتنفيذ الخطوات بالترتيب...');
            var out = await Brain().executeRepair(review.id, pendingPlan.id, { progress: function (p, m) { _setBusy(true, m + ' (' + p + '%)'); } });
            var fresh = R().getReview(review.id); if (fresh) _renderLog(fresh);
            if (out.ok) {
                bRun.hidden = true; pendingPlan = null;
                _setBusy(false, '✅ تم تنفيذ الإصلاح على نسخة عمل جديدة. جارٍ فتح مراجعتها...');
                setTimeout(function () { try { open(out.nextReviewId); } catch (_) {} }, 1200);
            } else {
                _setBusy(false, out.error === 'full_editing_access_off' ? '🔒 فعّل صلاحية تعديل التايم لاين أولاً للتنفيذ.' : ('⚠️ توقف الإصلاح: ' + out.error + (out.failedStep ? (' (خطوة ' + out.failedStep + ')') : '') + ' — السيكونس الأصلي لم يُلمس.'));
            }
        };

        bA.onclick = function () {
            if (_busy) return;
            var res = R().approve(review.id, ta.value.trim());
            if (res.ok) { _setBusy(false, '🌟 تم الاعتماد — اتحفظ المونتاج كنموذج ناجح وقوّيت القواعد اللي اتطبقت.'); setTimeout(close, 1400); }
        };
        bR.onclick = async function () {
            if (_busy) return;
            var txt = ta.value.trim();
            if (txt.length < 3) { _setBusy(false, '✍️ اكتب الأول إيه اللي مش عاجبك عشان أعرف أتعلم منه.'); ta.focus(); return; }
            _setBusy(true, '🧠 بفكر في ملاحظتك وبجهز التعديل...');
            var res = await R().reject(review.id, txt);
            _setBusy(false, res.ok ? 'راجع التعديل المقترح تحت.' : ('⚠️ ' + res.error));
            if (res.ok) { ta.value = ''; _renderLog(res.review); bOk.hidden = false; bTalk.hidden = false; if (Brain()) bThink.hidden = false; bOk.focus(); }
        };
        bTalk.onclick = async function () {
            if (_busy) return;
            var txt = ta.value.trim() || 'التعديل ده مش هو المطلوب، فكّر تاني.';
            _setBusy(true, '🧠 بعيد التفكير...');
            var res = await R().rejectProposal(review.id, txt);
            _setBusy(false, res.ok ? 'دي النسخة الجديدة من التعديل.' : ('⚠️ ' + res.error));
            if (res.ok) { ta.value = ''; _renderLog(res.review); }
        };
        bOk.onclick = function () {
            if (_busy) return;
            var res = R().acceptProposal(review.id);
            if (res.ok) {
                _renderLog(res.review);
                _setBusy(false, '✅ اتعلمت: ' + res.lessons.length + ' قاعدة جديدة + تعديل في إعدادات المونتاج. هيتطبق في المونتاج الجاي.');
                bOk.hidden = true; bTalk.hidden = true;
                if (typeof root.onAnyheroesproReviewLearned === 'function') { try { root.onAnyheroesproReviewLearned(res); } catch (_) {} }
                setTimeout(close, 2200);
            }
        };
        (hasProposal ? bOk : bA).focus();
        return review;
    }

    /** Called by SUPER anyheroespro / anyheroespro Chat right after a montage lands on the timeline. */
    function requestReview(info) {
        var api = R(); if (!api) return null;
        var review = api.startReview(info || {});
        setTimeout(function () { try { open(review.id); } catch (e) { console.warn('[AnyheroesproReviewPanel] open failed', e); } }, 600);
        return review;
    }

    var ui = { open: open, close: close, requestReview: requestReview };
    root.AnyheroesproMontageReviewPanel = ui;
    if (typeof window !== 'undefined' && window !== root) window.AnyheroesproMontageReviewPanel = ui;
})(typeof window !== 'undefined' ? window : this);
