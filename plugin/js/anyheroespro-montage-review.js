/**
 * 🎓 anyheroespro Montage Review & Learning Loop — "مونتاج مبدع" / "غير مقبول" + dialogue until approved.
 *
 * Every montage produced by SUPER anyheroespro or anyheroespro Chat opens a PENDING review. Nothing is learned until the user
 * reviews the timeline:
 *   • approve()            → montage stored as a POSITIVE exemplar; the lessons that were applied get reinforced.
 *   • reject(comment)      → mistake analysis (AI when available, deterministic rules always) → a concrete
 *                            ADJUSTMENT PROPOSAL (what the editor will change in its thinking + parameters) shown to the user.
 *   • converse(message)    → user and editor talk until the proposal is right (each message refines the proposal).
 *   • acceptProposal()     → the proposal is committed to Montage Memory as weighted lessons + style-profile overrides,
 *                            so the NEXT montage really thinks differently. Optional re-run hook.
 *   • rejectProposal(msg)  → proposal discarded; editor revises again.
 * Only approved knowledge enters memory (no blind learning).
 *
 * Storage: <montage_memory>/reviews/<id>.json (+ mirrored with the rest of the memory).
 * Pure ES5 + optional async AI analyzer injection; works in CEP, Node and vm tests.
 */
(function (root) {
    'use strict';

    function _req(n) { try { return (typeof require === 'function') ? require(n) : null; } catch (_) { return null; } }
    var fs = _req('fs'), path = _req('path');

    function _mem() { return root.AnyheroesproMontageMemory || (typeof window !== 'undefined' ? window.AnyheroesproMontageMemory : null); }
    function _now() { return new Date().toISOString(); }
    function _norm(s) {
        return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase();
    }
    function _dir() {
        var m = _mem(); if (!m || !path) return null;
        return path.join(m.memDir(), 'reviews');
    }
    function _save(review) {
        var d = _dir(); if (!d || !fs) return false;
        try {
            if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
            fs.writeFileSync(path.join(d, review.id + '.json'), JSON.stringify(review, null, 1), 'utf8');
            var m = _mem(); if (m && typeof m.syncMirrors === 'function') m.syncMirrors();
            return true;
        } catch (_) { return false; }
    }
    function _load(id) {
        var d = _dir(); if (!d || !fs) return null;
        try { return JSON.parse(fs.readFileSync(path.join(d, id + '.json'), 'utf8')); } catch (_) { return null; }
    }
    function listReviews(filter) {
        var d = _dir(); if (!d || !fs || !fs.existsSync(d)) return [];
        var out = [];
        fs.readdirSync(d).filter(function (n) { return /\.json$/.test(n); }).forEach(function (n) {
            try { var r = JSON.parse(fs.readFileSync(path.join(d, n), 'utf8')); if (!filter || filter(r)) out.push(r); } catch (_) {}
        });
        out.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
        return out;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Mistake taxonomy: maps user criticism (Egyptian Arabic / English) to editor knobs.
    // Each rule produces: issue code, the editor's self-critique, the concrete change, and machine params.
    // ─────────────────────────────────────────────────────────────────────────
    var CRITIQUE_RULES = [
        { code: 'order_interleave', re: /(ترتيب|متلخبط|ملخبط|تداخل|جزء من هنا|مقطع|السياق بايظ|order|interleav)/,
          critique: 'رتّبت الفيديوهات بشكل خلّط كلام المتحدثين وقطّع الفيديو الواحد.',
          change: 'هخلي كل فيديو فصل واحد كامل بترتيبه الزمني، وأجمع فيديوهات نفس المتحدث ورا بعض، ومش هرجع لفيديو تاني بعد ما أخلص.',
          params: { chapterIntegrity: true, sameSpeakerConsolidation: true } },
        { code: 'dialogue_incomplete', re: /(الحوار مش كامل|ناقص|بتر|مبتور|مقطوع|كلام ناقص|incomplete|missing)/,
          critique: 'شلت جمل حقيقية من نص كلام المتحدث فالمعنى اتقطع.',
          change: 'هرجّع كل جملة حقيقية لنفس المتحدث بين أول وآخر جملة محتفظ بيها، وأشيل بس الحشو والتكرار.',
          params: { dialogueCompleteness: 'strict', cutAggressiveness: 'gentle' } },
        { code: 'cut_word_clipped', re: /(قطع غلط|بيقطع|الكلمة بتتقطع|قبل ما يقول|قبل ما الكلمة|clip|clipped|cut early)/,
          critique: 'القطع كان بيقع قبل ما الكلمة تكمل أو بعد ما تبدأ.',
          change: 'هوسّع النفَس قبل الكلمة لـ 140ms وبعدها لـ 220ms وأقطع في أهدى نقطة بين الكلمتين.',
          params: { cutHandles: { preSec: 0.14, postSec: 0.22 } } },
        { code: 'too_long', re: /(طويل|ممل|بطيء|اختصر|طول|long|boring|slow)/,
          critique: 'المونتاج طويل والإيقاع بطيء.',
          change: 'هشيل الجمل المكررة والضعيفة بجرأة أكبر وأقلل الصمت بين الجمل لـ 0.35 ثانية.',
          params: { cutAggressiveness: 'aggressive', maxSilenceSec: 0.35, durationBias: -0.25 } },
        { code: 'too_short', re: /(قصير|شلت كتير|حذف كتير|محذوف|رجّع|رجع الكلام|short|removed too much)/,
          critique: 'شلت محتوى مهم والمونتاج بقى قصير زيادة.',
          change: 'هحافظ على كل الجمل المفيدة وأشيل بس الحشو والتكرار الصريح.',
          params: { cutAggressiveness: 'gentle', durationBias: 0.25 } },
        { code: 'hook_weak', re: /(بداية|البداية|الهوك|هوك|افتتاح|اول جملة|hook|opening|intro)/,
          critique: 'البداية مش قوية ومش شاددة.',
          change: 'هبدأ بأقوى جملة افتتاحية (تحية المسرح/الموضوع الأساسي) وأحط عنوان واضح في أول نص ثانية.',
          params: { hookStrategy: 'strongest_opener', titleCard: true } },
        { code: 'caption_style', re: /(الكابشن|كابشن|الخط|الفونت|حجم الخط|اللون|ألوان|الوان|caption|font|subtitle)/,
          critique: 'شكل الكابشن مش مطابق للإعدادات أو الذوق المطلوب.',
          change: 'هطبق إعدادات Add Captions المحفوظة بالظبط (الخط والحجم والتباعد والشادو) وأتأكد من الألوان الأخضر والبرتقالي.',
          params: { useSavedAddCaptionsSettings: true } },
        { code: 'caption_grouping', re: /(كلمة لوحدها|يتيمة|الكلمات المركبة|اسم الشركة|متقسم|مقسوم|orphan|split)/,
          critique: 'فيه كلمات يتيمة أو كيانات اتقسمت على أكتر من كابشن.',
          change: 'هدمج الحروف والضمائر مع اللي بعدها، وأعرض أسماء الشركات والأشخاص والعبارات الدينية كتلة واحدة.',
          params: { strictAtomicEntities: true, zeroOrphans: true } },
        { code: 'keywords_wrong', re: /(الكلمات المفتاحية|المفتاحية|الهايلايت|البرتقالي|كلمة مش مهمة|keyword|highlight)/,
          critique: 'اخترت كلمات مفتاحية ضعيفة أو حشو.',
          change: 'هختار الكيانات والأرقام والإنجازات والمنتجات بس كلمات مفتاحية، ومش هلوّن أي كلمة حشو.',
          params: { keywordStrictness: 'high' } },
        { code: 'zoom_motion', re: /(زووم|الزووم|حركة|الحركه|اهتزاز|zoom|motion|shake)/,
          critique: 'الزووم والحركة مش مريحين أو كتير.',
          change: 'هخلي الضربات كل 6-8 ثواني بدل 5-7، وزووم أهدى (10%) ومتناوب إن/أوت.',
          params: { masterHitGapSec: [6, 8], zoomInPercent: 10 } },
        { code: 'sfx_wrong', re: /(صوت|المؤثر|المؤثرات|افكت الصوت|sfx|sound effect|whoosh)/,
          critique: 'المؤثرات الصوتية مش مناسبة أو متكررة.',
          change: 'هنوّع المؤثرات حسب نوع الكلمة وأخفض مستواها لـ -24dB وماحطش مؤثر على كل ضربة.',
          params: { sfxVariety: true, sfxGainDb: -24, sfxEveryNthHit: 2 } },
        { code: 'audio_quality', re: /(الصوت مش|صوت وحش|الصوت واطي|الصوت عالي|نقاء|enhanced|audio quality|noisy)/,
          critique: 'جودة الصوت على التايم لاين مش كويسة.',
          change: 'هتأكد إن صوت Fal المحسّن هو اللي على A1 ومتزامن فريم بفريم، وأشيل صوت الكاميرا الخام.',
          params: { requireEnhancedAudio: true } },
        { code: 'visuals_photos', re: /(صور|الصور|بي رول|broll|b-roll|لقطات|photos|images)/,
          critique: 'استخدام الصور واللقطات الإضافية مش مظبوط.',
          change: 'هحط الصور على الكلمات المرتبطة بيها بس، ومش هغطي وش المتحدث أكتر من 40% من الوقت.',
          params: { v2MaxCoverage: 0.4, v2KeywordAnchoredOnly: true } },
        { code: 'side_chatter', re: /(دردشة|كلام جانبي|كلام مالوش لازمة|مش محتاج|جانبي|side|chatter)/,
          critique: 'دخل كلام جانبي مالوش علاقة بالموضوع.',
          change: 'هشيل أي كلام جانبي قصير أو سؤال من خلف الكاميرا أو كلام مش موجه للجمهور.',
          params: { dropSideChatter: 'strict' } }
    ];

    function _rawPositive(comment, excluded) {
        // raw (un-normalized) text minus negated fragments, so rules written with ة/أ still match
        var s = String(comment || '').toLowerCase();
        return s.replace(/(?:انسى|انسي|سيب|مش|ignore|forget)\s+[^،,.\n]{2,30}/g, ' ');
    }

    function analyzeCritiqueDeterministic(comment) {
        var n = _norm(comment);
        // Negated mentions ("انسى الكابشن" / "مش الزووم" / "سيب الصوت") are EXCLUSIONS, not complaints.
        var excluded = {};
        var negRe = /(?:انسي|انسى|سيب|مش مشكله|مالهاش دعوه|مش|ماتغيرش|متغيرش|ignore|forget)\s+([^،,.\n]{2,30})/g, nm;
        var positiveText = n;
        while ((nm = negRe.exec(n))) {
            var frag = nm[1];
            CRITIQUE_RULES.forEach(function (r) { if (r.re.test(frag)) excluded[r.code] = true; });
            positiveText = positiveText.replace(nm[0], ' ');
        }
        var hits = [];
        CRITIQUE_RULES.forEach(function (r) {
            if (excluded[r.code]) return;
            if (r.re.test(positiveText) || r.re.test(_rawPositive(comment, excluded))) hits.push(r);
        });
        if (hits.length === 0) {
            hits.push({ code: 'general', critique: 'المونتاج ما عجبكش، ولسه محتاج أفهم أكتر إيه اللي مش مظبوط.',
                change: 'قولّي بالتحديد إيه الجزء (الترتيب / القطع / الكابشن / الزووم / الصوت / الصور) أو الثانية اللي فيها المشكلة، وأنا هعدّل طريقة تفكيري عليه.',
                params: {} });
        }
        // Timestamps mentioned by user (e.g. "عند 1:23" or "ثانية 45")
        var times = [];
        var re = /(\d{1,2}):(\d{2})|(\d{1,4})\s*(?:ث|ثانيه|ثانية|sec|s)\b/g, m;
        while ((m = re.exec(comment || ''))) {
            var sec = m[1] ? (Number(m[1]) * 60 + Number(m[2])) : Number(m[3]);
            if (!isNaN(sec)) times.push(sec);
        }
        return { issues: hits.map(function (h) { return { code: h.code, critique: h.critique, change: h.change, params: h.params }; }), timestamps: times, excluded: Object.keys(excluded) };
    }

    function buildProposal(analysis, review, conversation) {
        var issues = analysis.issues || [];
        var params = {};
        issues.forEach(function (i) { Object.keys(i.params || {}).forEach(function (k) { params[k] = i.params[k]; }); });
        var lines = [];
        lines.push('🎬 فهمت إن المشكلة في: ' + issues.map(function (i) { return i.critique; }).join(' + '));
        if (analysis.timestamps && analysis.timestamps.length) lines.push('📍 الأماكن اللي حددتها: ' + analysis.timestamps.map(function (t) { return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }).join('، '));
        lines.push('🛠️ اللي هغيّره في طريقة المونتاج:');
        issues.forEach(function (i, k) { lines.push((k + 1) + '. ' + i.change); });
        if (analysis.aiNotes) lines.push('🧠 ملاحظة المخرج: ' + analysis.aiNotes);
        lines.push('لو موافق اضغط "اعتمد التعديل"، ولو لأ اكتبلي إيه اللي ناقص.');
        return {
            id: 'P' + Date.now().toString(36),
            createdAt: _now(),
            family: review.family,
            issues: issues,
            params: params,
            timestamps: analysis.timestamps || [],
            text: lines.join('\n'),
            round: (conversation || []).filter(function (m) { return m.role === 'user'; }).length
        };
    }

    // Optional AI analyzer (injected by the panel): async (prompt) => string JSON
    var _aiAnalyzer = null;
    function setAiAnalyzer(fn) { _aiAnalyzer = (typeof fn === 'function') ? fn : null; }

    async function _analyze(review, comment) {
        var det = analyzeCritiqueDeterministic(comment);
        if (!_aiAnalyzer) return det;
        try {
            var convo = (review.conversation || []).map(function (m) { return (m.role === 'user' ? 'المستخدم: ' : 'المونتير: ') + m.text; }).join('\n');
            var prompt = [
                'أنت مونتير محترف عالمي بيتقبل النقد ويتعلم. المستخدم راجع مونتاج عملته على التايم لاين وكتب ملاحظاته.',
                'نوع المحتوى: ' + review.family + '. ملخص المونتاج: ' + JSON.stringify(review.summary || {}).slice(0, 1500),
                'المحادثة السابقة:\n' + (convo || '-'),
                'آخر رسالة من المستخدم: ' + comment,
                'التحليل المبدئي: ' + JSON.stringify(det.issues.map(function (i) { return i.code; })),
                'أكواد المشاكل المسموحة: ' + CRITIQUE_RULES.map(function (r) { return r.code; }).join(', ') + ', general',
                'أرجع JSON فقط: {"issue_codes":["..."],"editor_notes":"جملة أو اتنين بالعامية المصرية تشرح إيه اللي فهمته وهتعمله","extra_rules":["قواعد مونتاج جديدة محددة وقابلة للتنفيذ بالعامية المصرية"]}'
            ].join('\n');
            var raw = await _aiAnalyzer(prompt);
            var s = String(raw || ''); var a = s.indexOf('{'), b = s.lastIndexOf('}');
            var j = JSON.parse(s.slice(a, b + 1));
            var byCode = {}; CRITIQUE_RULES.forEach(function (r) { byCode[r.code] = r; });
            var issues = det.issues.filter(function (i) { return i.code !== 'general'; });
            (j.issue_codes || []).forEach(function (c) {
                if (byCode[c] && !issues.some(function (i) { return i.code === c; })) issues.push({ code: c, critique: byCode[c].critique, change: byCode[c].change, params: byCode[c].params });
            });
            (j.extra_rules || []).slice(0, 4).forEach(function (rule, k) {
                if (rule && String(rule).length > 8) issues.push({ code: 'custom_' + k, critique: 'ملاحظة خاصة من المستخدم', change: String(rule), params: {} });
            });
            if (issues.length === 0) issues = det.issues;
            var exAi = {}; (det.excluded || []).forEach(function (c) { exAi[c] = true; });
            issues = issues.filter(function (i) { return !exAi[i.code]; });
            return { issues: issues.length ? issues : det.issues, timestamps: det.timestamps, excluded: det.excluded, aiNotes: j.editor_notes || '', usedAi: true };
        } catch (e) {
            det.aiError = String(e && e.message || e);
            return det;
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Public review lifecycle
    // ─────────────────────────────────────────────────────────────────────────
    function startReview(info) {
        var i = info || {};
        var review = {
            id: 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            createdAt: _now(),
            status: 'pending',            // pending | approved | rejected | revising | resolved
            app: i.app || 'super_anyheroespro',
            family: i.family || 'unknown',
            workflowMode: i.workflowMode || '',
            sequenceName: i.sequenceName || '',
            sequenceId: i.sequenceId || '',
            summary: i.summary || {},
            appliedLessonIds: i.appliedLessonIds || [],
            conversation: [],
            proposals: [],
            acceptedProposalId: null
        };
        _save(review);
        _emit('review:started', review);
        return review;
    }

    function getReview(id) { return _load(id); }
    function getPendingReview() { return listReviews(function (r) { return r.status === 'pending' || r.status === 'rejected' || r.status === 'revising'; })[0] || null; }

    function approve(id, note) {
        var r = _load(id); if (!r) return { ok: false, error: 'review_not_found' };
        r.status = 'approved'; r.approvedAt = _now();
        if (note) r.conversation.push({ role: 'user', text: String(note), at: _now() });
        var m = _mem();
        if (m) {
            m.recordMontage({ app: r.app, family: r.family, sequenceName: r.sequenceName, workflowMode: r.workflowMode,
                metrics: { userVerdict: 'approved', reviewId: r.id }, snapshot: Object.assign({ verdict: 'مونتاج مبدع' }, r.summary || {}) });
            // reinforce lessons applied to this montage
            (m.listLessons(r.family) || []).forEach(function (l) {
                if (!r.appliedLessonIds.length || r.appliedLessonIds.indexOf(l.id) !== -1) m.addLesson({ family: l.family, rule: l.rule, weight: l.weight, source: 'approved_reinforce' });
            });
            if (note && String(note).trim().length > 6) {
                m.addLesson({ family: r.family, weight: 7, source: 'user_praise', rule: 'المستخدم اعتمد المونتاج وقال: ' + String(note).trim() + ' — كرر نفس الأسلوب ده في نفس النوع.' });
            }
        }
        _save(r);
        _emit('review:approved', r);
        return { ok: true, review: r };
    }

    async function reject(id, comment) {
        var r = _load(id); if (!r) return { ok: false, error: 'review_not_found' };
        if (!comment || String(comment).trim().length < 3) return { ok: false, error: 'comment_required' };
        r.status = 'rejected'; r.rejectedAt = _now();
        r.conversation.push({ role: 'user', text: String(comment), at: _now() });
        var analysis = await _analyze(r, comment);
        var prop = buildProposal(analysis, r, r.conversation);
        r.proposals.push(prop);
        r.conversation.push({ role: 'editor', text: prop.text, at: _now(), proposalId: prop.id });
        var m = _mem();
        if (m) m.recordMontage({ app: r.app, family: r.family, sequenceName: r.sequenceName, metrics: { userVerdict: 'rejected', reviewId: r.id, issues: prop.issues.map(function (x) { return x.code; }) } });
        _save(r);
        _emit('review:proposal', { review: r, proposal: prop });
        return { ok: true, review: r, proposal: prop };
    }

    async function converse(id, message) {
        var r = _load(id); if (!r) return { ok: false, error: 'review_not_found' };
        if (!message || !String(message).trim()) return { ok: false, error: 'message_required' };
        r.status = 'revising';
        r.conversation.push({ role: 'user', text: String(message), at: _now() });
        var prev = r.proposals[r.proposals.length - 1];
        var analysis = await _analyze(r, message);
        var excludedNow = {};
        (analysis.excluded || []).forEach(function (c) { excludedNow[c] = true; });
        var resetAll = /(غلط فهمت|فهمت غلط|ابدا من الاول|start over|cancel all)/.test(_norm(message));
        // keep previous issues the user did not contradict, add new ones
        if (prev && !resetAll) {
            prev.issues.forEach(function (pi) {
                if (excludedNow[pi.code] || pi.code === 'general') return;
                if (!analysis.issues.some(function (x) { return x.code === pi.code; })) analysis.issues.push(pi);
            });
        }
        analysis.issues = analysis.issues.filter(function (x) { return !excludedNow[x.code]; });
        if (analysis.issues.length > 1) analysis.issues = analysis.issues.filter(function (x) { return x.code !== 'general'; });
        var prop = buildProposal(analysis, r, r.conversation);
        r.proposals.push(prop);
        r.conversation.push({ role: 'editor', text: prop.text, at: _now(), proposalId: prop.id });
        _save(r);
        _emit('review:proposal', { review: r, proposal: prop });
        return { ok: true, review: r, proposal: prop };
    }

    function acceptProposal(id, proposalId) {
        var r = _load(id); if (!r) return { ok: false, error: 'review_not_found' };
        var prop = proposalId ? r.proposals.filter(function (p) { return p.id === proposalId; })[0] : r.proposals[r.proposals.length - 1];
        if (!prop) return { ok: false, error: 'no_proposal' };
        var m = _mem();
        var lessons = [];
        if (m) {
            prop.issues.forEach(function (i) {
                if (i.code === 'general') return;
                lessons.push(m.addLesson({ family: r.family, weight: 9, source: 'user_rejection_fix', rule: i.change, mistake: i.critique + (prop.timestamps.length ? (' (عند ' + prop.timestamps.join('، ') + 'ث)') : '') }));
            });
            if (typeof m.applyStyleOverrides === 'function' && Object.keys(prop.params || {}).length) m.applyStyleOverrides(r.family, prop.params);
        }
        r.status = 'resolved'; r.acceptedProposalId = prop.id; r.resolvedAt = _now();
        r.conversation.push({ role: 'user', text: 'اعتمد التعديل', at: _now() });
        _save(r);
        _emit('review:learned', { review: r, proposal: prop, lessons: lessons });
        return { ok: true, review: r, proposal: prop, lessons: lessons.filter(Boolean), params: prop.params };
    }

    async function rejectProposal(id, message) {
        return converse(id, (message && String(message).trim()) ? message : 'التعديل ده مش هو المطلوب، فكّر تاني.');
    }

    // Active learned overrides for a family (consumed by SUPER anyheroespro / anyheroespro Chat before planning)
    function getLearnedOverrides(family) {
        var m = _mem(); if (!m) return {};
        var p = m.getStyleProfile(family) || {};
        return p.learnedOverrides || {};
    }

    // tiny event bus for the panel
    var _listeners = {};
    function on(evt, fn) { (_listeners[evt] = _listeners[evt] || []).push(fn); }
    function _emit(evt, data) { (_listeners[evt] || []).forEach(function (fn) { try { fn(data); } catch (_) {} }); }

    var api = {
        CRITIQUE_RULES: CRITIQUE_RULES,
        analyzeCritiqueDeterministic: analyzeCritiqueDeterministic,
        setAiAnalyzer: setAiAnalyzer,
        startReview: startReview,
        getReview: getReview,
        getPendingReview: getPendingReview,
        listReviews: listReviews,
        approve: approve,
        reject: reject,
        converse: converse,
        acceptProposal: acceptProposal,
        rejectProposal: rejectProposal,
        getLearnedOverrides: getLearnedOverrides,
        on: on
    };
    root.AnyheroesproMontageReview = api;
    if (typeof window !== 'undefined' && window !== root) window.AnyheroesproMontageReview = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
