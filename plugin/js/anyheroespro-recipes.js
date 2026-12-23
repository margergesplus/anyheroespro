/**
 * 🪐 anyheroespro anyheroespro Recipes — teaches anyheroespro HOW anyheroespro edited a video the user approved.
 *
 * A "recipe" is the full editorial reasoning + the ordered steps (analyze → plan → cut → motion → color → rhythm →
 * captions → QA → review) that anyheroespro used for an edit the user called "مبدع". Recipes are:
 *   • injected step-by-step into the SUPER anyheroespro / ANY HEROES #10 director prompt and the anyheroespro Chat system context,
 *   • executable through an allow-listed plan (registry tools / known panel functions / the mode-10 UI flow),
 *   • reinforced or demoted by every later review verdict (مونتاج مبدع / غير مقبول).
 * Nothing unapproved is ever applied: candidates wait for the user's approval.
 *
 * Storage: <montage memory dir>/recipes.json (mirrored with the rest of the montage memory).
 * anyheroespro link: JSON drops in <profile>/.anyheroespro/anyheroespro_recipes_inbox → importInbox().
 * Pure browser/Node code, no external deps (CEP window, Node module.exports, vm test harness).
 */
(function (root) {
    'use strict';

    var VERSION = 1;
    var FILE = 'recipes.json';
    var PHASES = ['analyze', 'plan', 'cut', 'visual', 'motion', 'transition', 'color', 'audio', 'rhythm', 'captions', 'qa', 'review'];
    var PHASE_AR = { analyze: 'تحليل', plan: 'تخطيط', cut: 'تقطيع', visual: 'بصري', motion: 'حركة', transition: 'انتقال', color: 'ألوان', audio: 'صوت', rhythm: 'إيقاع', captions: 'كابشن', qa: 'فحص جودة', review: 'مراجعة' };
    var REGISTRY_RE = /^(montage|captions|color|earshot|ffmpeg|hyperframes|framing|audio|premiere|system|studio)\.[a-z0-9_]+$/;
    var NO_EXEC_TOOLS = { 'montage.apply_anyheroespro_recipe': true };
    var FN_ALLOW = { _anyheroesproReadTimelineMaterial: 1, anyheroesproUnifyColorOnTimeline: 1, anyheroesproRealignCaptionsToEditedTimeline: 1, anyheroesproRenderAddCaptionsHeadless: 1 };
    var UI_ALLOW = { super_anyheroespro_mode10: 1, review_panel: 1 };
    var JSX_ALLOW = { _anyheroesproSoftFlowSpine: 1, _anyheroesproSoftFlowPhoto: 1, _anyheroesproSoftFlowOverlay: 1, anyheroesproPlaceHeroesOverlaysOnV2FromFile: 1, anyheroesproApplyColorUnifyFromFile: 1, executeSuperAnyheroesproMasterDirector: 1, applyAnyheroesproMaster1FullPipeline: 1 };
    var SKILL_ALLOW = { 'ffmpeg-skill': 1, hyperframes: 1, openmontage: 1, 'rea-video': 1, 'ui-ux-pro-max': 1, gitnexus: 1 };
    var REVISION_AFTER_REJECTIONS = 3;
    var MAX_PROMPT_RECIPES = 2;

    function _req(n) { try { return (typeof require === 'function') ? require(n) : null; } catch (_) { return null; } }
    var fs = _req('fs');
    var path = _req('path');

    function _mem() { return root.AnyheroesproMontageMemory || (typeof window !== 'undefined' ? window.AnyheroesproMontageMemory : null); }
    function _now() { return new Date().toISOString(); }
    function _clone(o) { return JSON.parse(JSON.stringify(o)); }
    function _norm(s) {
        return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().trim();
    }
    function _dir() { var m = _mem(); return m ? m.memDir() : null; }
    function _file() { var d = _dir(); return (d && path) ? path.join(d, FILE) : null; }

    // ─────────────────────────────────────────────────────────────────────────
    // Seed: the SoftFlow v2 photo montage the user approved ("حلو دا مبدع") on 2026-12-15
    // ─────────────────────────────────────────────────────────────────────────
    var SEED_RECIPES = [{
        id: 'AG_softflow_mode10_v2',
        version: 2,
        title: 'ANY HEROES 10 — مونتاج صور المؤتمر SoftFlow v2 (ناعم وهادي بدون سواد)',
        family: 'event_conference',
        workflowModes: ['any_heroes_super_pro'],
        materialRoutes: ['visual_only', 'dialogue_plus_visuals'],
        triggers: { keywords: ['صور', 'الصور', 'photos', 'زوم', 'ترانزيشن', 'انتقال', 'softflow', 'مؤتمر', 'ناعم', 'هادي'] },
        source: 'anyheroespro',
        status: 'approved',
        approvedByUser: true,
        approvalQuote: 'حلو دا مبدع طبقه على التايم لاين وعلم anyheroespro كات برو لاب طريقة منتجة الصور',
        approvedAt: '2026-12-15T19:50:13.868Z',
        thinking: {
            goal: 'حركة ناعمة وهادية بين الصور زي مونتير بروفشنال: زوم إن وزوم أوت بطيء وانتقال مباشر من غير سواد أو فلاش، والكلام والصوت والكابشن ما يتلمسوش.',
            analysis: [
                'أقرأ الخامة اللي على التايم لاين الأول وأصنفها: صور / فيديو صامت / فيديو بحوار — المونتاج يتبني على الخامة الموجودة مش على افتراض.',
                'الصور بس هي اللي تاخد الحركة؛ الفيديو يفضل بحركته الطبيعية، والمتكلم ما يتعملوش fade.',
                'قبل أي مزج أتأكد إن الصورة متغطية بصورة أو فيديو تحتها على طول مدة المزج، وإلا مفيش fade عشان ميطلعش سواد.'
            ],
            decisions: [
                'زوم إن وأوت بالتبادل بنسب 3.4% / 3.8% / 3.3% / 3.7% على طول مدة الصورة (مش في أول ثانية بس).',
                'منحنى الحركة 72% خطي + 28% cosine: هادي في البداية والنهاية ومن غير وقفة.',
                'انتقال مباشر opaque مدته 0.9 ثانية بين الصورة واللي بعدها (handles على track أعلى)، بدون Dip to Black وبدون فلاش.',
                'الصور القصيرة تاخد حركة أقل ومزج أقصر عشان متبانش مستعجلة.',
                'anyheroespro Master ممنوع يغيّر مفاتيح الصور (preserveSoftFlowPhotos)، وتوحيد الألوان يتعمل على لقطة مرجعية.'
            ],
            mistakesAvoided: [
                'الأفكت الأول اترفض لأنه عمل سواد بين الصور (Dip to Black) — ممنوع السواد والفلاش نهائياً.',
                'Cross Dissolve على نفس الـ track بيكشف الخلفية السودا — الحل handle شفاف على track أعلى.',
                'زوم 6% وأكتر كان سريع ومزعج — النطاق المعتمد 3.3–3.8%.'
            ]
        },
        steps: [
            { order: 1, phase: 'analyze', tool: 'fn:_anyheroesproReadTimelineMaterial', rationale: 'صنّف الخامة تلقائياً: visual_only (صور + فيديو صامت) / dialogue_plus_visuals / dialogue_only.' },
            { order: 2, phase: 'plan', tool: 'ui:super_anyheroespro_mode10', rationale: 'لو فيه حوار: عمود فقري بالبصمة الصوتية — كل فيديو فصل كامل بترتيبه الزمني، والصور على V2 فوق الكلمات المحورية.' },
            { order: 3, phase: 'cut', tool: 'montage.fal_visual_event_director', params: { cloneSequence: true }, rationale: 'كل التنفيذ على نسخة سيكونس مقفولة بالـ ID — الأصل ميتلمسش.' },
            { order: 4, phase: 'motion', tool: 'montage.fal_visual_event_director', params: { photoMotion: 'softflow_v2' }, rationale: 'SoftFlow v2 للصور فقط: زوم متبادل 3.3–3.8% بطول الصورة بمنحنى 72/28.' },
            { order: 5, phase: 'transition', tool: 'jsx:_anyheroesproSoftFlowSpine', params: { blendSec: 0.9, black: false, flash: false }, rationale: 'مزج مباشر 0.9 ثانية فوق تغطية مؤكدة — مفيش سواد ولا فلاش.' },
            { order: 6, phase: 'color', tool: 'fn:anyheroesproUnifyColorOnTimeline', rationale: 'وحّد الألوان والإضاءة بين الفيديو والصور على لقطة مرجعية.' },
            { order: 7, phase: 'rhythm', tool: 'montage.run_super_anyheroespro_profile', params: { profile: 'anyheroespro_master_1', preserveSoftFlowPhotos: true }, rationale: 'anyheroespro Master 1 للزووم واللمعة والـ SFX على الإيقاع مع الحفاظ على حركة الصور المعتمدة.' },
            { order: 8, phase: 'captions', tool: 'fn:anyheroesproRealignCaptionsToEditedTimeline', rationale: 'الكابشن يتبني من الكلام اللي فضل بعد القطع ويترندر Add Captions بنفس الستايل.' },
            { order: 9, phase: 'qa', tool: 'skill:ffmpeg-skill', rationale: 'افحص فريمات الانتقالات نفسها (مش عدد الأفكتات): مفيش فريم أسود ولا فلاش ولا قفزة.' },
            { order: 10, phase: 'review', tool: 'ui:review_panel', rationale: 'اطلب رأي المستخدم (مونتاج مبدع / غير مقبول) قبل أي تعلّم.' }
        ],
        execution: [
            { order: 1, tool: 'fn:_anyheroesproReadTimelineMaterial', args: { speechWords: -1 } },
            { order: 2, tool: 'montage.fal_visual_event_director', when: { materialRoute: ['visual_only'] }, args: { photoMotion: 'softflow_v2', stylePreset: 'auto_tombola', applyCaptions: true, cloneSequence: true, applyMasterProfile: 'anyheroespro_master_1', userBrief: 'ANY HEROES SoftFlow v2: رتّب الصور قصة بصرية، زوم إن وأوت متبادل 3.3–3.8% بطول الصورة، مزج مباشر 0.9 ثانية بدون سواد أو فلاش، وحّد الألوان.' } },
            { order: 3, tool: 'ui:super_anyheroespro_mode10', when: { materialRoute: ['dialogue_plus_visuals', 'dialogue_only'] } }
        ],
        qualityChecks: [
            'مفيش ولا فريم أسود أو فلاش أبيض بين الصور.',
            'الزوم بطيء ومتصل على طول الصورة، والاتجاه بيتبدل من صورة للتانية.',
            'صوت المتحدث والكابشن متزامنين ومفيش كلمة اتقصت.',
            'الأصل ما اتعدلش — الشغل كله على نسخة.'
        ],
        evidence: [
            { path: 'Review/SoftFlow_4_Photos_v2.mp4', sha256: 'C0D02829208766389EDBC78A7982DB957D7D0FAAF45C3E3CF46DBBA57920D94F' },
            { path: 'Review/SoftFlow_transition_review.jpg', sha256: '82AACF7B907F3C76FC73D9FD4E12AF1793146EEDD574FB1ACF872BC26AEDB6AC' }
        ],
        approvals: 1,
        rejections: 0,
        uses: 0,
        enabled: true
    }];

    // ─────────────────────────────────────────────────────────────────────────
    // Store
    // ─────────────────────────────────────────────────────────────────────────
    var _cache = null;
    var _listeners = {};
    var _lastApplied = { ids: [], at: 0 };

    function on(evt, fn) { (_listeners[evt] = _listeners[evt] || []).push(fn); }
    function _emit(evt, data) { (_listeners[evt] || []).forEach(function (fn) { try { fn(data); } catch (_) {} }); }

    function _restoreFromMirrorIfMissing(p) {
        var m = _mem();
        if (!fs || !path || !m || fs.existsSync(p)) return;
        var dirs = (typeof m.mirrorDirs === 'function') ? m.mirrorDirs() : [];
        for (var i = 0; i < dirs.length; i++) {
            var src = path.join(dirs[i], FILE);
            try { if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.copyFileSync(src, p); return; } } catch (_) {}
        }
    }

    function _load() {
        if (_cache) return _cache;
        var p = _file();
        var data = null;
        if (fs && p) {
            _restoreFromMirrorIfMissing(p);
            try { if (fs.existsSync(p)) data = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { data = null; }
        }
        _cache = (data && Array.isArray(data.recipes)) ? data : { version: VERSION, recipes: [] };
        var changed = false;
        SEED_RECIPES.forEach(function (s) {
            if (!_cache.recipes.some(function (r) { return r.id === s.id; })) { _cache.recipes.push(_clone(s)); changed = true; }
        });
        if (changed) _persist();
        return _cache;
    }

    function _persist() {
        var p = _file();
        if (!fs || !p || !_cache) return false;
        try {
            fs.mkdirSync(path.dirname(p), { recursive: true });
            _cache.updatedAt = _now();
            fs.writeFileSync(p + '.tmp', JSON.stringify(_cache, null, 2), 'utf8');
            fs.renameSync(p + '.tmp', p);
            var m = _mem(); if (m && typeof m.syncMirrors === 'function') m.syncMirrors();
            _emit('change', null);
            return true;
        } catch (_) { return false; }
    }

    function listRecipes(filter) {
        var all = _load().recipes.slice();
        return (typeof filter === 'function') ? all.filter(filter) : all;
    }
    function getRecipe(id) { return _load().recipes.filter(function (r) { return r.id === id; })[0] || null; }
    function _update(id, fn) {
        var r = getRecipe(id); if (!r) return null;
        fn(r); r.updatedAt = _now(); _persist(); return r;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Validation (only allow-listed tools; no arbitrary script ever)
    // ─────────────────────────────────────────────────────────────────────────
    function _toolOk(tool, forExec) {
        var t = String(tool || '');
        if (REGISTRY_RE.test(t)) return !(forExec && NO_EXEC_TOOLS[t]);
        var m = /^(fn|ui|jsx|skill):([A-Za-z0-9_\-]+)$/.exec(t);
        if (!m) return false;
        if (m[1] === 'fn') return !!FN_ALLOW[m[2]];
        if (m[1] === 'ui') return !!UI_ALLOW[m[2]];
        if (forExec) return false;              // jsx:/skill: are descriptive (taught, not executed directly)
        if (m[1] === 'jsx') return !!JSX_ALLOW[m[2]];
        return !!SKILL_ALLOW[m[2]];
    }

    function validateRecipe(r) {
        var errors = [];
        if (!r || typeof r !== 'object') return { ok: false, errors: ['not_an_object'] };
        if (!/^[A-Za-z0-9_\-]{3,80}$/.test(String(r.id || ''))) errors.push('bad_id');
        if (!String(r.title || '').trim()) errors.push('missing_title');
        if (!Array.isArray(r.steps) || !r.steps.length) errors.push('missing_steps');
        var seen = {};
        (r.steps || []).forEach(function (s, i) {
            if (!s || typeof s.order !== 'number' || s.order % 1 !== 0) errors.push('step' + i + ':bad_order');
            else if (seen[s.order]) errors.push('step' + i + ':duplicate_order');
            else seen[s.order] = 1;
            if (!s || PHASES.indexOf(s.phase) === -1) errors.push('step' + i + ':bad_phase');
            if (!s || !_toolOk(s.tool, false)) errors.push('step' + i + ':tool_not_allowed');
        });
        var seenX = {};
        if (r.execution !== undefined && !Array.isArray(r.execution)) errors.push('bad_execution');
        (r.execution || []).forEach(function (x, i) {
            if (!x || typeof x.order !== 'number' || seenX[x.order]) errors.push('exec' + i + ':bad_order');
            else seenX[x.order] = 1;
            if (!x || !_toolOk(x.tool, true)) errors.push('exec' + i + ':tool_not_allowed');
            if (x && x.args !== undefined && (typeof x.args !== 'object' || Array.isArray(x.args))) errors.push('exec' + i + ':bad_args');
        });
        return { ok: errors.length === 0, errors: errors };
    }

    function _normalize(rec) {
        var r = _clone(rec);
        r.steps = (r.steps || []).slice().sort(function (a, b) { return a.order - b.order; });
        r.execution = (r.execution || []).slice().sort(function (a, b) { return a.order - b.order; });
        r.workflowModes = r.workflowModes || [];
        r.materialRoutes = r.materialRoutes || [];
        r.triggers = r.triggers || { keywords: [] };
        r.thinking = r.thinking || {};
        r.qualityChecks = r.qualityChecks || [];
        r.evidence = r.evidence || [];
        r.mistakes = r.mistakes || [];
        r.approvals = Number(r.approvals) || 0;
        r.rejections = Number(r.rejections) || 0;
        r.uses = Number(r.uses) || 0;
        r.enabled = r.enabled !== false;
        r.source = r.source || 'anyheroespro';
        return r;
    }

    /** Save a recipe written by anyheroespro. Without explicit user approval it is only a CANDIDATE. */
    function saveRecipe(rec, opts) {
        var v = validateRecipe(rec);
        if (!v.ok) return { ok: false, errors: v.errors };
        var r = _normalize(rec);
        var approved = !!(opts && opts.approvedByUser) || (rec.approvedByUser === true && String(rec.approvalQuote || '').trim().length > 1);
        r.status = approved ? 'approved' : 'candidate';
        r.approvedByUser = approved;
        if (approved) { r.approvedAt = r.approvedAt || _now(); r.approvals = Math.max(1, r.approvals); }
        r.savedAt = _now();
        var store = _load();
        var prev = getRecipe(r.id);
        if (prev) {
            r.uses = prev.uses; r.mistakes = prev.mistakes || [];
            r.version = (Number(prev.version) || 1) + 1;
            store.recipes = store.recipes.map(function (x) { return x.id === r.id ? r : x; });
        } else store.recipes.push(r);
        _persist();
        return { ok: true, recipe: r };
    }

    /** Approval requires the user's own words (e.g. "مبدع" / "اعتمد"). */
    function approveRecipe(id, info) {
        var quote = String((info && info.quote) || '').trim();
        if (quote.length < 2) return { ok: false, error: 'user_quote_required' };
        var r = _update(id, function (x) {
            x.status = 'approved'; x.approvedByUser = true; x.approvalQuote = quote;
            x.approvedAt = _now(); x.approvals = (x.approvals || 0) + 1; x.enabled = true;
        });
        return r ? { ok: true, recipe: r } : { ok: false, error: 'recipe_not_found' };
    }
    function setEnabled(id, enabled) {
        var r = _update(id, function (x) { x.enabled = !!enabled; });
        return r ? { ok: true, recipe: r } : { ok: false, error: 'recipe_not_found' };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Matching + prompt teaching
    // ─────────────────────────────────────────────────────────────────────────
    function matchRecipes(ctx) {
        ctx = ctx || {};
        var text = _norm(ctx.text);
        var out = [];
        listRecipes(function (r) { return r.status === 'approved' && r.enabled !== false; }).forEach(function (r) {
            var wm = ctx.workflowMode || '';
            if (wm && r.workflowModes.length && r.workflowModes.indexOf(wm) === -1) return;
            if (ctx.materialRoute && r.materialRoutes.length && r.materialRoutes.indexOf(ctx.materialRoute) === -1) return;
            var score = 0, hits = 0;
            if (wm && r.workflowModes.indexOf(wm) !== -1) score += 5;
            if (ctx.materialRoute && r.materialRoutes.indexOf(ctx.materialRoute) !== -1) score += 3 / r.materialRoutes.length;
            if (ctx.family && r.family) score += (r.family === ctx.family) ? 1 : -2;
            (r.triggers.keywords || []).forEach(function (k) { if (text && k && text.indexOf(_norm(k)) !== -1) hits++; });
            score += hits;
            if (ctx.requireTrigger && !hits && !(wm && r.workflowModes.indexOf(wm) !== -1)) return;
            score += 0.5 * (r.approvals || 0) - 0.5 * (r.rejections || 0);
            out.push({ recipe: r, score: Math.round(score * 100) / 100, keywordHits: hits });
        });
        out.sort(function (a, b) { return b.score - a.score; });
        return out;
    }

    function _recipeLines(r, compact) {
        var L = [];
        var th = r.thinking || {};
        L.push('▶ وصفة "' + r.title + '" (' + r.id + ') — اعتمدها المستخدم بقوله: «' + (r.approvalQuote || 'مبدع') + '»');
        if (th.goal) L.push('  🎯 الهدف: ' + th.goal);
        if (!compact && th.analysis && th.analysis.length) { L.push('  🧠 طريقة التفكير والتحليل:'); th.analysis.forEach(function (a) { L.push('   - ' + a); }); }
        if (th.decisions && th.decisions.length) { L.push('  ✅ القرارات الإبداعية المعتمدة:'); th.decisions.forEach(function (d) { L.push('   - ' + d); }); }
        L.push('  🪜 الخطوات بالترتيب (إلزامي):');
        r.steps.forEach(function (s) {
            var params = s.params ? (' ' + JSON.stringify(s.params)) : '';
            L.push('   ' + s.order + '. [' + (PHASE_AR[s.phase] || s.phase) + '] ' + (s.rationale || '') + (compact ? '' : (' ← ' + s.tool + params)));
        });
        var avoid = (th.mistakesAvoided || []).concat((r.mistakes || []).slice(-3).map(function (m) { return 'رفض المستخدم: ' + m.comment; }));
        if (avoid.length) { L.push('  ⛔ أخطاء ممنوع تتكرر:'); avoid.forEach(function (a) { L.push('   - ' + a); }); }
        if (!compact && r.qualityChecks.length) { L.push('  🔍 فحص الجودة قبل التسليم:'); r.qualityChecks.forEach(function (q) { L.push('   - ' + q); }); }
        return L;
    }

    function buildRecipePromptBlock(ctx) {
        ctx = ctx || {};
        var matches = matchRecipes(ctx).slice(0, ctx.max || MAX_PROMPT_RECIPES);
        if (!matches.length) return '';
        var L = ['🪐 وصفات مونتاج anyheroespro المعتمدة من المستخدم — اتعلّم طريقة التفكير والتخطيط والتنفيذ دي واشتغل بيها بنفس الترتيب (إلزامي ما لم يطلب المستخدم غير كده):'];
        matches.forEach(function (m) { L = L.concat(_recipeLines(m.recipe, !!ctx.compact)); });
        _lastApplied = { ids: matches.map(function (m) { return m.recipe.id; }), at: Date.now() };
        var txt = L.join('\n');
        return ctx.maxChars ? txt.slice(0, ctx.maxChars) : txt;
    }
    function lastAppliedIds(maxAgeMs) {
        var age = Date.now() - (_lastApplied.at || 0);
        return (age <= (maxAgeMs || 45 * 60 * 1000)) ? _lastApplied.ids.slice() : [];
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Execution (allow-listed, ordered, with live progress)
    // ─────────────────────────────────────────────────────────────────────────
    function _whenOk(when, ctx) {
        if (!when) return true;
        if (when.materialRoute) return !!ctx.materialRoute && when.materialRoute.indexOf(ctx.materialRoute) !== -1;
        return true;
    }
    function toExecutionPlan(recipe, ctx) {
        var r = (typeof recipe === 'string') ? getRecipe(recipe) : recipe;
        if (!r) return [];
        ctx = ctx || {};
        return (r.execution || []).filter(function (x) { return _toolOk(x.tool, true) && _whenOk(x.when, ctx); }).map(function (x) {
            return { order: x.order, tool: x.tool, args: _clone(x.args || {}) };
        });
    }

    async function runRecipe(idOrRecipe, deps, ctx) {
        var r = (typeof idOrRecipe === 'string') ? getRecipe(idOrRecipe) : idOrRecipe;
        if (!r) return { ok: false, error: 'recipe_not_found' };
        if (r.status !== 'approved' || r.enabled === false) return { ok: false, error: 'recipe_not_approved', recipeId: r.id };
        deps = deps || {};
        ctx = Object.assign({}, ctx || {});
        var prog = function (p, m) { try { if (deps.progress) deps.progress(p, m); } catch (_) {} };
        _update(r.id, function (x) { x.uses = (x.uses || 0) + 1; x.lastUsedAt = _now(); });
        _lastApplied = { ids: [r.id], at: Date.now() };
        var steps = (r.execution || []).filter(function (x) { return _toolOk(x.tool, true); });
        var log = [], ran = 0;
        prog(3, '🪐 بطبق وصفة anyheroespro: ' + r.title);
        for (var i = 0; i < steps.length; i++) {
            var st = steps[i];
            var pct = Math.round(5 + (i / Math.max(1, steps.length)) * 90);
            if (!_whenOk(st.when, ctx)) { log.push({ order: st.order, tool: st.tool, skipped: true }); continue; }
            prog(pct, '🔧 خطوة ' + st.order + ': ' + st.tool);
            var res, err = null;
            try {
                var kind = st.tool.split(':')[0];
                if (kind === 'fn') res = await deps.callFn(st.tool.slice(3), _clone(st.args || {}));
                else if (kind === 'ui') res = await deps.runUi(st.tool.slice(3), _clone(st.args || {}));
                else res = await deps.execute(st.tool, _clone(st.args || {}));
            } catch (e) { err = String((e && e.message) || e); }
            if (!err && (res === null || res === undefined)) err = 'empty_result';
            if (!err && res && (res.ok === false || res.success === false || res.started === false)) err = res.error || 'step_failed';
            if (err) {
                log.push({ order: st.order, tool: st.tool, ok: false, error: err });
                prog(pct, '⚠️ وقفت عند خطوة ' + st.order + ': ' + err);
                return { ok: false, recipeId: r.id, error: err, log: log, materialRoute: ctx.materialRoute || null };
            }
            if (res && typeof res.route === 'string') ctx.materialRoute = res.route;
            ran++;
            log.push({ order: st.order, tool: st.tool, ok: true });
        }
        if (!ran) return { ok: false, recipeId: r.id, error: 'no_step_matched', log: log };
        prog(100, '✅ خلصت وصفة ' + r.title + ' — راجع التايم لاين وقولي رأيك');
        return { ok: true, recipeId: r.id, log: log, materialRoute: ctx.materialRoute || null };
    }

    // ─────────────────────────────────────────────────────────────────────────
    // anyheroespro inbox (anyheroespro writes JSON here after the user approves an edit)
    // ─────────────────────────────────────────────────────────────────────────
    function inboxDir() {
        var d = _dir();
        return (d && path) ? path.join(path.dirname(d), 'anyheroespro_recipes_inbox') : null;
    }
    function importInbox() {
        var dir = inboxDir();
        var out = { imported: 0, failed: 0, ids: [], errors: [] };
        if (!fs || !dir || !fs.existsSync(dir)) return out;
        fs.readdirSync(dir).filter(function (n) { return /\.json$/i.test(n); }).forEach(function (n) {
            var src = path.join(dir, n), res = null;
            try { res = saveRecipe(JSON.parse(fs.readFileSync(src, 'utf8'))); } catch (e) { res = { ok: false, errors: [String(e.message || e)] }; }
            var dest = path.join(dir, res.ok ? 'imported' : 'rejected');
            try { fs.mkdirSync(dest, { recursive: true }); fs.renameSync(src, path.join(dest, n)); } catch (_) {}
            if (res.ok) { out.imported++; out.ids.push(res.recipe.id); } else { out.failed++; out.errors.push({ file: n, errors: res.errors }); }
        });
        return out;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Learning from review verdicts (مونتاج مبدع / غير مقبول)
    // ─────────────────────────────────────────────────────────────────────────
    var _reviewAttached = false;
    function _attachReview() {
        if (_reviewAttached) return;
        var rv = root.AnyheroesproMontageReview || (typeof window !== 'undefined' ? window.AnyheroesproMontageReview : null);
        if (!rv || typeof rv.on !== 'function') return;
        _reviewAttached = true;
        rv.on('review:approved', function (review) {
            ((review && review.summary && review.summary.recipeIds) || []).forEach(function (id) {
                _update(id, function (x) { x.approvals = (x.approvals || 0) + 1; x.lastApprovedAt = _now(); });
            });
        });
        rv.on('review:proposal', function (data) {
            var review = data && data.review;
            if (!review || review.status !== 'rejected') return;
            var lastUser = (review.conversation || []).filter(function (m) { return m.role === 'user'; }).pop();
            ((review.summary && review.summary.recipeIds) || []).forEach(function (id) {
                _update(id, function (x) {
                    x.rejections = (x.rejections || 0) + 1;
                    x.mistakes = (x.mistakes || []).concat([{ at: _now(), reviewId: review.id, comment: lastUser ? lastUser.text : '' }]).slice(-12);
                    if (x.rejections >= REVISION_AFTER_REJECTIONS && x.rejections > (x.approvals || 0)) x.status = 'needs_revision';
                });
            });
        });
    }

    var api = {
        VERSION: VERSION,
        PHASES: PHASES,
        SEED_RECIPES: SEED_RECIPES,
        listRecipes: function (f) { _attachReview(); return listRecipes(f); },
        getRecipe: getRecipe,
        validateRecipe: validateRecipe,
        saveRecipe: saveRecipe,
        approveRecipe: approveRecipe,
        setEnabled: setEnabled,
        matchRecipes: matchRecipes,
        buildRecipePromptBlock: function (ctx) { _attachReview(); return buildRecipePromptBlock(ctx); },
        lastAppliedIds: lastAppliedIds,
        toExecutionPlan: toExecutionPlan,
        runRecipe: runRecipe,
        inboxDir: inboxDir,
        importInbox: importInbox,
        on: on,
        _resetForTests: function () { _cache = null; _lastApplied = { ids: [], at: 0 }; _attachReview(); }
    };
    _attachReview();
    root.AnyheroesproRecipes = api;
    if (typeof window !== 'undefined' && window !== root) window.AnyheroesproRecipes = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
