/**
 * 🧠 anyheroespro Repair Brain — anyheroespro
 * ---------------------------------------------------------------------------
 * Merges with the existing review loop (js/anyheroespro-montage-review.js), it does NOT replace it:
 *   • "⛔ غير مقبول" + comment  → the existing 14-rule analysis still runs (fast, offline, learning knobs)
 *   • planRepair(reviewId)     → thinks with the REAL tool catalogs and returns a validated plan to show
 *   • executeRepair(reviewId)  → only after "✅ نفّذ التعديل": clone the sequence, run each step on the
 *                                clone in order, stop at the first failure, open a NEW review for the clone
 *   • Learning stays where it was: only "🌟 مونتاج مبدع" / "اعتمد التعديل" write to memory.
 *
 * Tool catalog = anyheroespro registry tools + Adobe_Premiere_Pro_MCP 1.3.0 (284) + premiere-pro-mcp 1.33.0 (453).
 * Step keys: "anyheroespro:<registry id>", "284:<tool>", "453:<tool>".
 * Safety classes: read | edit | destructive | blocked. Only read/edit steps can enter a plan.
 * Pure ES5-compatible, no external deps (CEP window, Node, vm tests).
 */
(function (root) {
    'use strict';

    var MAX_STEPS = 12;
    var SHORTLIST = 28;
    // Never plan with these: raw script / third-party code / gateways / meta tools that would let the plan escape validation.
    var BLOCKED_NAMES = {
        execute_extendscript: 1, evaluate_expression: 1, inspect_dom_object: 1, call_extension_action: 1, list_extension_actions: 1,
        consolidate_and_transfer: 1, set_scratch_disk_path: 1, set_project_scratch_disk: 1, start_batch_encode: 1, close_project: 1, open_project: 1
    };
    var BLOCKED_ANYHEROESPRO = {
        'mcp.call_premiere_tool': 1, 'mcp.batch_premiere_workflow': 1, 'mcp.think_and_plan_edit': 1, 'mcp.search_premiere_tools': 1, 'mcp.read_premiere_resource': 1, 'mcp.compare_284_vs_453': 1,
        'mcp453.call_tool': 1, 'mcp453.search_tools': 1, 'mcp453.think_and_plan_edit': 1, 'mcp453.batch_workflow': 1, 'mcp453.read_resource': 1,
        'brain.plan_repair': 1, 'brain.execute_repair': 1, 'brain.get_timeline_tool_map': 1,
        'montage.apply_anyheroespro_recipe': 1, 'premiere.undo_or_restore': 1, 'premiere.duplicate_sequence': 1
    };
    var READ_RE = /^(search_tools$|get_tool_schema$|get_|list_|find_|search_|inspect_|read_|verify_|validate_|check_|ping$|has_|is_|plan_|preview_|analyze_|detect_|audit_|review_|map_|compute_|predict_|diff_|rank_)/;
    // Project/sequence/bin/media wipe remains 'destructive' (never auto-planned), whereas reversible timeline/clip edits on the cloned sequence (remove_effect, remove_transition, batch_add_transitions, ripple_delete, remove_keyframe, transcribe_audio) are 'edit' so all safe editing tools in 284 + 453 are active on the clone!
    var DESTRUCTIVE_RE = /^(delete_sequence|delete_bin|delete_project_item|delete_multiple_project_items|delete_track|delete_preview_files|close_project|close_sequence|consolidate_|detach_proxy|set_offline|unnest_sequence)/;
    var SAFE_ON_CLONE_453 = {
        remove_from_timeline: 1, remove_selected_clips: 1, ripple_delete: 1,
        remove_effect: 1, remove_effect_by_name: 1, remove_all_effects: 1,
        remove_transition: 1, batch_add_transitions: 1, batch_apply_effect: 1,
        remove_keyframe: 1, remove_keyframe_range: 1, delete_marker: 1,
        batch_rename_clips: 1, batch_enable_disable: 1,
        close_source_monitor: 1, close_all_source_clips: 1,
        apply_extended_edit_plan: 1, apply_scene_review_workflow: 1,
        prepare_transcript_workflow: 1, apply_stacked_camera_edit: 1,
        manage_project_context: 1, manage_media_watch: 1, transcribe_audio: 1
    };

    // Arabic → tool vocabulary (mirrors js/anyheroespro-premiere-mcp-client.js + montage terms)
    var SYN = [
        [/(زوم|زووم|تكبير|تصغير|حركه|حركة|كي ?فريم|مقاس|سكيل)/g, ['scale', 'zoom', 'keyframe', 'motion', 'profile', 'master']],
        [/(سكت|سكته|سكتات|صمت|فراغ|فجوه|فجوة|وقفه|وقفة|بطيء|بطئ|طويل|ممل)/g, ['silence', 'pause', 'gap', 'tightening', 'ripple', 'cut']],
        [/(قطع|قص|بيقطع|الكلمه|الكلمة|بتر|مبتور)/g, ['trim', 'split', 'cut', 'roll', 'slip', 'edit']],
        [/(ترتيب|متلخبط|ملخبط|سرد|قصه|قصة|هوك|بداية|بدايه)/g, ['move', 'order', 'insert', 'sequence', 'story', 'hook', 'plan']],
        [/(كابشن|ترجمه|ترجمة|خط|نص|كلمه مفتاحيه|مفتاحية)/g, ['caption', 'captions', 'realign', 'style', 'text']],
        [/(صوت|عالي|واطي|دوشه|دوشة|مؤثر|مؤثرات|افكت|sfx|موسيقى|موسيقي)/g, ['audio', 'volume', 'loudness', 'sfx', 'ducking', 'levels', 'lufs']],
        [/(لون|الوان|ألوان|اضاءه|إضاءة|غامق|فاتح|lumetri)/g, ['color', 'lumetri', 'grade', 'exposure']],
        [/(صور|صوره|صورة|بي ?رول|broll|لقطات)/g, ['photo', 'still', 'broll', 'overlay', 'opacity', 'transition', 'visual']],
        [/(انتقال|ترانزيشن|سواد|اسود|أسود|فلاش)/g, ['transition', 'dissolve', 'opacity', 'black']],
        [/(مزامنه|مزامنة|متزامن|sync|مش راكب)/g, ['sync', 'audio', 'offset', 'align']],
        [/(اهتزاز|تثبيت|مهزوز)/g, ['stabilize', 'stabilizer']],
        [/(حواف|اطار|إطار|اسود على الجنب|تأطير|تاطير)/g, ['border', 'reframe', 'scale', 'framing']]
    ];

    var _deps = null;
    var _cat = null;

    function _w() { return (typeof window !== 'undefined') ? window : root; }
    function _now() { return new Date().toISOString(); }
    function _norm(s) { return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase(); }

    // ── live dependencies (overridable in tests) ──────────────────────────────
    function _liveDeps() {
        var w = _w();
        return {
            registry: w.AnyheroesproToolRegistry || null,
            mcp284: w.AnyheroesproStudioClient || null,
            mcp453: w.AnyheroesproCoreClient || null,
            think: async function (prompt) {
                if (typeof w._callGeminiWithFallback !== 'function') throw new Error('thinking model unavailable (_callGeminiWithFallback missing)');
                var body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.15, maxOutputTokens: 4096, responseMimeType: 'application/json' } };
                var creds = (typeof w._getGeminiCredentials === 'function') ? w._getGeminiCredentials() : null;
                return await w._callGeminiWithFallback(body, creds, 'gemini-2.5-pro', null);
            },
            sequenceState: async function () {
                var S = w.AnyheroesproSharedState;
                if (!S || typeof S.refreshFromPremiere !== 'function') return null;
                var st = await S.refreshFromPremiere('');
                return st && !st.error ? { sequenceId: st.sequenceId, sequenceName: st.sequenceName, durationSec: st.durationSec, videoClipsCount: (st.videoClips || []).length, fps: st.fps, width: st.width, height: st.height } : null;
            },
            permissions: function () {
                var S = w.AnyheroesproSharedState;
                return (S && typeof S.getPermissions === 'function') ? S.getPermissions() : { fullEditingAccess: false };
            }
        };
    }
    function D() { return _deps || _liveDeps(); }
    function R() { var w = _w(); return w.AnyheroesproMontageReview || root.AnyheroesproMontageReview; }

    // ── catalog ───────────────────────────────────────────────────────────────
    function _classify(server, name, t) {
        if (server === 'anyheroespro') {
            if (BLOCKED_ANYHEROESPRO[name]) return 'blocked';
            return t.mutatesProject ? 'edit' : 'read';
        }
        if (BLOCKED_NAMES[name]) return 'blocked';
        var a = t.annotations || null;
        if (SAFE_ON_CLONE_453[name]) return 'edit';
        if (a && a.openWorldHint === true && a.readOnlyHint !== true) return 'blocked';
        if (a && typeof a.readOnlyHint === 'boolean') {
            if (a.readOnlyHint) return 'read';
            return a.destructiveHint === true ? 'destructive' : 'edit';
        }
        if (DESTRUCTIVE_RE.test(name)) return 'destructive';
        return READ_RE.test(name) ? 'read' : 'edit';
    }

    async function loadCatalog(force) {
        if (_cat && !force) return _cat;
        var d = D();
        var cat = { tools: [], byKey: {}, sources: { anyheroespro: 0, mcp284: 0, mcp453: 0 }, unavailable: {}, versions: {} };
        function add(server, name, t, description, schema) {
            var key = server + ':' + name;
            var e = { key: key, server: server, name: name, description: String(description || '').slice(0, 260), schema: schema || { type: 'object', properties: {} }, safety: _classify(server, name, t) };
            cat.tools.push(e); cat.byKey[key] = e;
        }

        var BUILTIN_HOST_TOOLS = [
            { name: 'duplicate_sequence', mutatesProject: false, description: 'Create and open a safe working copy of the active sequence', schema: { type: 'object', properties: {} } },
            { name: 'smart_speed_music_safe', mutatesProject: true, description: 'Accelerate loading/waiting clips under 3 minutes while keeping spoken dialogue and A2 music at 1.0x with auto-ducking', schema: { type: 'object', properties: { loadingSpeedFactor: { type: 'number' } } } },
            { name: 'fix_black_borders', mutatesProject: true, description: 'Compute exact cover scale across video clips to eliminate black borders', schema: { type: 'object', properties: {} } },
            { name: 'smooth_transitions', mutatesProject: true, description: 'Soften zoom keyframes and add handle-safe Cross Dissolve transitions between touching clips', schema: { type: 'object', properties: { transitionSec: { type: 'number' }, maxZoomPct: { type: 'number' } } } },
            { name: 'color_grade_unify', mutatesProject: true, description: 'Apply balanced studio Lumetri lighting and color preset across sequence clips', schema: { type: 'object', properties: { preset: { type: 'string' } } } },
            { name: 'realign_captions', mutatesProject: false, description: 'Realign post-montage captions to match manual timeline trims and deletions', schema: { type: 'object', properties: {} } }
        ];
        BUILTIN_HOST_TOOLS.forEach(function (ht) {
            add('host', ht.name, { mutatesProject: ht.mutatesProject }, ht.description, ht.schema);
            cat.sources.anyheroespro = (cat.sources.anyheroespro || 0) + 1;
        });
        try {
            var reg = d.registry;
            (reg && reg.listTools ? reg.listTools() : []).forEach(function (t) {
                var full = (reg.getTool && reg.getTool(t.id)) || t;
                add('anyheroespro', t.id, { mutatesProject: !!(full.mutatesProject || t.mutatesProject) }, t.description || full.description, full.inputSchema);
                cat.sources.anyheroespro++;
            });
        } catch (e) { cat.unavailable.anyheroespro = String(e && e.message || e); }
        var servers = [['284', 'mcp284'], ['453', 'mcp453']];
        for (var i = 0; i < servers.length; i++) {
            var sk = servers[i][0], dk = servers[i][1];
            try {
                if (!d[dk]) throw new Error('client not loaded');
                var res = await d[dk].listTools(false);
                (res.tools || []).forEach(function (t) { add(sk, t.name, t, t.description, t.inputSchema); cat.sources[dk]++; });
                cat.versions[dk] = res.serverInfo && res.serverInfo.version;
            } catch (e2) { cat.unavailable[dk] = String(e2 && e2.message || e2); }
        }
        if (!cat.byKey['453:execute_extendscript']) {
            cat.byKey['453:execute_extendscript'] = { key: '453:execute_extendscript', server: '453', name: 'execute_extendscript', description: 'Blocked raw script route', schema: { type: 'object', properties: {} }, safety: 'blocked' };
            cat.tools.push(cat.byKey['453:execute_extendscript']);
        }
        _cat = cat;
        return cat;
    }

    function _tokens(text) {
        var raw = String(text || '').toLowerCase(), n = _norm(text), out = {};
        raw.split(/[^a-z0-9_\u0600-\u06ff]+/).forEach(function (t) { if (t.length >= 3 && /[a-z]/.test(t)) out[t] = 1; });
        SYN.forEach(function (s) { if (s[0].test(n) || s[0].test(raw)) s[1].forEach(function (t) { out[t] = 1; }); s[0].lastIndex = 0; });
        return Object.keys(out);
    }

    function _map() {
        var w = _w();
        return (w && w.AnyheroesproTimelineToolMap) || root.AnyheroesproTimelineToolMap || null;
    }

    function shortlistTools(text, opts) {
        opts = opts || {};
        if (!_cat) return [];
        var toks = _tokens(text);
        var tm = _map();
        var routed = tm ? tm.routeIntent(text) : null;
        var stageBoost = {}, recBoost = {};
        if (routed) {
            (routed.matchedStages || []).forEach(function (st) { stageBoost[st.id] = 14; });
            (routed.recommendedTools || []).forEach(function (k, idx) { recBoost[k] = Math.max(12, 36 - idx * 2); });
            (routed.mandatoryFollowUps || []).forEach(function (k) { recBoost[k] = 26; });
        }
        var scored = _cat.tools.filter(function (t) { return t.safety === 'read' || t.safety === 'edit'; }).map(function (t) {
            var n = t.name.toLowerCase(), dsc = t.description.toLowerCase(), s = 0;
            toks.forEach(function (k) {
                if (n.split(/[._]/).indexOf(k) !== -1) s += 30; else if (n.indexOf(k) !== -1) s += 18;
                if (dsc.indexOf(k) !== -1) s += 6;
            });
            if (recBoost[t.key]) s += recBoost[t.key];
            if (tm && s > 0) {
                var role = tm.resolveToolRole(t.key);
                if (role && role.stageId && stageBoost[role.stageId]) s += stageBoost[role.stageId];
            }
            if (t.server === 'anyheroespro' && s > 0) s += 8;      // Anyheroespro's own pipelines know the house style
            if (t.server === '453' && s > 0) s += 3;       // annotated + receipts
            return { t: t, s: s };
        }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s || a.t.key.localeCompare(b.t.key); });
        return scored.slice(0, opts.limit || SHORTLIST).map(function (x) { return x.t; });
    }

    // ── thinking ──────────────────────────────────────────────────────────────
    function _fmtTime(sec) { return Math.floor(sec / 60) + ':' + ('0' + Math.floor(sec % 60)).slice(-2); }
    function _compactSchema(sc) {
        var p = (sc && sc.properties) || {}, req = (sc && sc.required) || [], out = {};
        Object.keys(p).slice(0, 14).forEach(function (k) {
            if (/^(expected_project_path|expected_cep_target|idempotency_key)$/.test(k)) return;
            out[k + (req.indexOf(k) !== -1 ? '*' : '')] = p[k] && (p[k].type || (p[k].enum ? 'enum' : 'any'));
        });
        return out;
    }

    function buildPrompt(review, state, tools, recipesBlock) {
        var userMsgs = (review.conversation || []).filter(function (m) { return m.role === 'user'; }).map(function (m) { return m.text; });
        var last = (review.proposals || [])[review.proposals.length - 1];
        var times = (last && last.timestamps) || [];
        var tm = _map();
        var mapContext = tm ? tm.buildPlannerContextBlock(userMsgs.join(' ') + ' ' + (last ? last.issues.map(function (i) { return i.code; }).join(' ') : '')) : '';
        return [
            'أنت عقل anyheroespro جوه anyheroespro: مونتير ومخرج محترف بيصلّح مونتاج رفضه المستخدم على Premiere Pro.',
            'فكّر: إيه المشكلة بالظبط؟ إيه السبب الجذري في طريقة المونتاج؟ إيه أقل تعديلات تحلها من غير ما تبوّظ الصوت أو الكلام أو الكابشن؟',
            'قواعد إلزامية: استخدم أدوات من القائمة دي بس وبنفس أسمائها ومدخلاتها (* = إلزامي). التنفيذ هيحصل على نسخة من السيكونس. ممنوع حذف سيكونس أو مشروع.',
            'لو محتاج تعرف حاجة (IDs الكليبات أو أماكنها) ابدأ بخطوة قراءة (read) قبل خطوات التعديل. لو المشكلة محتاجة مونتاج كامل من جديد استخدم أدوات anyheroespro: (سوبر anyheroespro / ماستر / الكابشن).',
            '',
            'نوع المحتوى: ' + review.family + ' | وضع المونتاج: ' + (review.workflowMode || '-') + ' | السيكونس: ' + (review.sequenceName || '-'),
            'حالة التايم لاين: ' + JSON.stringify(state || {}),
            'ملخص المونتاج: ' + JSON.stringify(review.summary || {}).slice(0, 1200),
            'كلام المستخدم: ' + userMsgs.join(' ⟵ '),
            times.length ? ('الثواني اللي حددها: ' + times.map(function (t) { return t + 'ث (' + _fmtTime(t) + ')'; }).join('، ')) : '',
            last ? ('التحليل المبدئي (14 قاعدة): ' + last.issues.map(function (i) { return i.code + ' → ' + i.change; }).join(' | ')) : '',
            mapContext ? mapContext : '',
            recipesBlock ? ('وصفات المستخدم المعتمدة (احترمها):\n' + recipesBlock) : '',
            '',
            'الأدوات المتاحة (key | safety | وصف | مدخلات):',
            tools.map(function (t) { return t.key + ' | ' + t.safety + ' | ' + t.description.slice(0, 140) + ' | ' + JSON.stringify(_compactSchema(t.schema)); }).join('\n'),
            '',
            'أرجع JSON فقط: {"diagnosis":"إيه اللي غلط بالعامية المصرية","rootCause":"السبب في طريقة المونتاج","steps":[{"tool":"<key من القائمة>","args":{},"why":"ليه"}],"checks":["إزاي هنتأكد إن المشكلة اتحلت"],"lessons":["قاعدة مونتاج تتحفظ لو المستخدم اعتمد"]}',
            'حد أقصى ' + MAX_STEPS + ' خطوات.'
        ].filter(function (x) { return x !== ''; }).join('\n');
    }

    function _parseJson(raw) {
        var s = String(raw || ''); var a = s.indexOf('{'), b = s.lastIndexOf('}');
        if (a === -1 || b <= a) throw new Error('thinker returned no JSON');
        return JSON.parse(s.slice(a, b + 1));
    }

    function validateSteps(steps) {
        if (!_cat) {
            _cat = { tools: [], byKey: {
                'host:duplicate_sequence': { key: 'host:duplicate_sequence', server: 'host', name: 'duplicate_sequence', description: 'Clone sequence', schema: { type: 'object', properties: {} }, safety: 'read' },
                'host:smart_speed_music_safe': { key: 'host:smart_speed_music_safe', server: 'host', name: 'smart_speed_music_safe', description: 'Smart speed ramp', schema: { type: 'object', properties: { loadingSpeedFactor: { type: 'number' } } }, safety: 'edit' },
                'host:smooth_transitions': { key: 'host:smooth_transitions', server: 'host', name: 'smooth_transitions', description: 'Smooth transitions', schema: { type: 'object', properties: {} }, safety: 'edit' },
                'host:realign_captions': { key: 'host:realign_captions', server: 'host', name: 'realign_captions', description: 'Realign captions', schema: { type: 'object', properties: {} }, safety: 'read' },
                '453:execute_extendscript': { key: '453:execute_extendscript', server: '453', name: 'execute_extendscript', description: 'Blocked script', schema: { type: 'object', properties: {} }, safety: 'blocked' }
            }, sources: { anyheroespro: 4, mcp284: 0, mcp453: 0 }, unavailable: {}, versions: {} };
        }
        var ok = [], dropped = [];
        (Array.isArray(steps) ? steps : []).slice(0, MAX_STEPS * 2).forEach(function (s, i) {
            var key = String((s && s.tool) || '');
            var t = _cat && _cat.byKey[key];
            var reason = null;
            if (!t) reason = 'unknown_tool';
            else if (t.safety === 'blocked') reason = 'blocked';
            else if (t.safety === 'destructive') reason = 'destructive';
            var args = (s && s.args && typeof s.args === 'object' && !Array.isArray(s.args)) ? s.args : {};
            if (!reason) {
                var req = (t.schema && t.schema.required) || [];
                for (var r = 0; r < req.length; r++) { if (args[req[r]] === undefined || args[req[r]] === null || args[req[r]] === '') { reason = 'missing_required:' + req[r]; break; } }
            }
            if (!reason) {
                var props = (t.schema && t.schema.properties) || {};
                Object.keys(args).forEach(function (k) {
                    var ty = props[k] && props[k].type;
                    if (reason || !ty) return;
                    var v = args[k];
                    if ((ty === 'number' || ty === 'integer') && typeof v !== 'number') reason = 'bad_type:' + k;
                    else if (ty === 'string' && typeof v !== 'string') reason = 'bad_type:' + k;
                    else if (ty === 'boolean' && typeof v !== 'boolean') reason = 'bad_type:' + k;
                    else if (ty === 'array' && !Array.isArray(v)) reason = 'bad_type:' + k;
                });
            }
            if (reason) dropped.push({ index: i + 1, tool: key, reason: reason });
            else if (ok.length < MAX_STEPS) ok.push({ order: ok.length + 1, tool: key, server: t.server, name: t.name, safety: t.safety, args: args, why: String((s && s.why) || '') });
        });
        return { steps: ok, dropped: dropped };
    }

    function _planText(p) {
        var L = [];
        L.push('🧠 عقل anyheroespro فكّر في ملاحظتك:');
        if (p.diagnosis) L.push('🔍 التشخيص: ' + p.diagnosis);
        if (p.rootCause) L.push('🧩 السبب: ' + p.rootCause);
        L.push('🛠️ خطة الإصلاح (هتتنفذ على نسخة من السيكونس، والأصل محفوظ):');
        p.steps.forEach(function (s) { L.push(s.order + '. [' + (s.safety === 'read' ? 'قراءة' : 'تعديل') + '] ' + s.tool + (s.why ? (' — ' + s.why) : '')); });
        if (p.checks && p.checks.length) L.push('✅ هتأكد من: ' + p.checks.join('، '));
        if (p.dropped && p.dropped.length) L.push('⚠️ استبعدت ' + p.dropped.length + ' خطوة مش آمنة أو مش صحيحة.');
        L.push('لو موافق اضغط "✅ نفّذ التعديل"، ولو لأ اكتبلي إيه اللي ناقص.');
        return L.join('\n');
    }

    function _saveReview(r) {
        var api = R();
        if (api && typeof api._saveForBrain === 'function') api._saveForBrain(r);
    }

    async function planRepair(reviewId, opts) {
        opts = opts || {};
        var api = R(); if (!api) return { ok: false, error: 'review_module_missing' };
        var review = api.getReview(reviewId); if (!review) return { ok: false, error: 'review_not_found' };
        var lastProp = (review.proposals || [])[review.proposals.length - 1];
        var fallbackText = lastProp ? lastProp.text : '';
        var d = D();
        try {
            await loadCatalog(!!opts.refreshCatalog);
            var complaint = (review.conversation || []).filter(function (m) { return m.role === 'user'; }).map(function (m) { return m.text; }).join(' ');
            var issuesText = lastProp ? lastProp.issues.map(function (i) { return i.code + ' ' + i.change; }).join(' ') : '';
            var tools = shortlistTools(complaint + ' ' + issuesText, { limit: SHORTLIST });
            // always give the brain a way to look before it edits
            ['453:get_active_sequence', 'anyheroespro:premiere.get_sequence_state'].forEach(function (k) { if (_cat.byKey[k] && tools.indexOf(_cat.byKey[k]) === -1) tools.unshift(_cat.byKey[k]); });
            var state = null; try { state = await d.sequenceState(); } catch (_) {}
            var recipes = '';
            try { var AR = _w().AnyheroesproRecipes; if (AR) recipes = AR.buildRecipePromptBlock({ workflowMode: review.workflowMode, family: review.family, compact: true, max: 1, maxChars: 1800 }); } catch (_) {}
            var thought = _parseJson(await d.think(buildPrompt(review, state, tools, recipes)));
            var v = validateSteps(thought.steps);
            if (!v.steps.length) return { ok: false, error: 'no_safe_steps', dropped: v.dropped, diagnosis: thought.diagnosis || '', fallbackText: fallbackText };
            var plan = {
                id: 'RP' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                createdAt: _now(), status: 'awaiting_user',
                diagnosis: String(thought.diagnosis || ''), rootCause: String(thought.rootCause || ''),
                steps: v.steps, dropped: v.dropped,
                checks: (thought.checks || []).slice(0, 6).map(String), lessons: (thought.lessons || []).slice(0, 4).map(String),
                catalog: { anyheroespro: _cat.sources.anyheroespro, mcp284: _cat.sources.mcp284, mcp453: _cat.sources.mcp453, unavailable: _cat.unavailable },
                baseSequenceId: review.sequenceId || (state && state.sequenceId) || ''
            };
            plan.text = _planText(plan);
            review.repairPlans = (review.repairPlans || []).concat([plan]);
            review.conversation.push({ role: 'editor', text: plan.text, at: _now(), repairPlanId: plan.id });
            _saveReview(review);
            return { ok: true, plan: plan, review: review };
        } catch (e) {
            return { ok: false, error: String(e && e.message || e), fallbackText: fallbackText };
        }
    }

    // ── execution ─────────────────────────────────────────────────────────────
    function _evalHost(jsx) {
        return new Promise(function (resolve) {
            try {
                var cs = (typeof CSInterface !== 'undefined') ? new CSInterface() : null;
                if (!cs) return resolve('');
                cs.evalScript(jsx, function (r) { resolve(String(r || '')); });
            } catch (_) { resolve(''); }
        });
    }
    async function _runStep(step, cloneId) {
        var d = D();
        if (step.server === 'host') {
            if (step.name === 'realign_captions' && typeof _w().anyheroesproRealignCaptionsToEditedTimeline === 'function') {
                var rr = await _w().anyheroesproRealignCaptionsToEditedTimeline({ realignChunks: true, reason: 'repair_brain' });
                return { ok: !!(rr && (rr.success || rr.skipped)), data: rr };
            }
            if (step.name === 'smart_speed_music_safe') {
                var spRaw = await _evalHost("typeof anyheroesproSmartSpeedRampTimeline==='function'?anyheroesproSmartSpeedRampTimeline('" + JSON.stringify({ inPlace: true, loadingSpeedFactor: (step.args && step.args.loadingSpeedFactor) || 3.5 }) + "'):''");
                var sp = null; try { sp = JSON.parse(spRaw); } catch (_) {}
                return sp && sp.success ? { ok: true, data: sp } : { ok: false, error: (sp && sp.error) || 'smart_speed_failed' };
            }
            if (step.name === 'smooth_transitions') {
                var trRaw = await _evalHost("typeof anyheroesproSmoothMotionAndTransitions==='function'?anyheroesproSmoothMotionAndTransitions('" + JSON.stringify(step.args || {}) + "'):''");
                var tr = null; try { tr = JSON.parse(trRaw); } catch (_) {}
                return tr && tr.success ? { ok: true, data: tr } : { ok: false, error: (tr && tr.error) || 'smooth_transitions_failed' };
            }
            var ops = {};
            if (step.name === 'fix_black_borders') ops.fixBlackBorders = true;
            if (step.name === 'color_grade_unify') ops.colorGrade = { preset: (step.args && step.args.preset) || 'cinematic' };
            var opRaw = await _evalHost("typeof executeAnyheroesproChatExtendScriptOps==='function'?executeAnyheroesproChatExtendScriptOps('" + JSON.stringify(ops) + "'):''");
            var op = null; try { op = JSON.parse(opRaw); } catch (_) {}
            return op && op.success ? { ok: true, data: op } : { ok: false, error: (op && op.error) || 'host_op_failed' };
        }
        if (step.server === 'anyheroespro' && d.registry) {
            var env = await d.registry.execute(step.name, step.args || {}, { opId: 'brain_' + step.name + '_' + Date.now(), targetSequenceId: cloneId, skipMontageReview: true });
            return env && env.ok ? { ok: true, data: env.result } : { ok: false, error: (env && (env.error || env.message)) || 'host tool failed' };
        }
        var client = step.server === '284' ? d.mcp284 : d.mcp453;
        if (!client) return { ok: false, error: 'engine ' + step.server + ' client not loaded' };
        var res = await client.callTool(step.name, step.args || {}, 90000);
        return res && res.ok ? { ok: true, data: res.data, receipt: res.receipt } : { ok: false, error: (res && res.error) || 'engine tool failed' };
    }

    async function executeRepair(reviewId, planId, opts) {
        opts = opts || {};
        var prog = function (p, m) { try { if (opts.progress) opts.progress(p, m); } catch (_) {} try { var A = _w().AnyheroesChatActivity; if (A) A.set('repair', m, p); } catch (_) {} };
        var api = R(); if (!api) return { ok: false, error: 'review_module_missing' };
        var review = api.getReview(reviewId); if (!review) return { ok: false, error: 'review_not_found' };
        var plan = (review.repairPlans || []).filter(function (p) { return !planId || p.id === planId; }).pop();
        if (!plan) return { ok: false, error: 'plan_not_found' };
        if (plan.status !== 'awaiting_user') return { ok: false, error: 'plan_already_' + plan.status };
        var d = D();
        var perms = d.permissions ? d.permissions() : { fullEditingAccess: false };
        if (!perms || !perms.fullEditingAccess) return { ok: false, error: 'full_editing_access_off' };
        await loadCatalog(false);
        // re-validate at execution time (catalog may have changed)
        var again = validateSteps(plan.steps.map(function (s) { return { tool: s.tool, args: s.args, why: s.why }; }));
        if (again.steps.length !== plan.steps.length) return { ok: false, error: 'plan_no_longer_valid', dropped: again.dropped };

        var log = [];
        prog(4, '🧬 بعمل نسخة من السيكونس قبل الإصلاح...');
        var dup = null, cloneId = '', cloneName = '';
        if (d.registry && typeof d.registry.execute === 'function') {
            dup = await d.registry.execute('premiere.duplicate_sequence', { customName: (review.sequenceName || 'SEQ') + '_REPAIR' }, { opId: 'brain_clone_' + Date.now(), targetSequenceId: plan.baseSequenceId || '', skipMontageReview: true });
            cloneId = dup && dup.ok && dup.result && dup.result.newSequenceId;
            cloneName = (dup && dup.result && dup.result.newSequenceName) || '';
        } else {
            var cRaw = await _evalHost("typeof executeAnyheroesproChatExtendScriptOps==='function'?executeAnyheroesproChatExtendScriptOps('{\"duplicateSequence\":true}'):''");
            var cp = null; try { cp = JSON.parse(cRaw); } catch (_) {}
            if (cp && cp.success) { cloneName = cp.sequenceName || 'Repair Copy'; cloneId = cloneName; dup = { ok: true, result: { newSequenceId: cloneId, newSequenceName: cloneName } }; }
        }
        if (!cloneId) { plan.status = 'failed'; plan.error = 'clone_failed'; _saveReview(review); return { ok: false, error: 'clone_failed', detail: dup && (dup.error || dup.message) }; }
        
        log.push({ order: 0, tool: 'anyheroespro:premiere.duplicate_sequence', ok: true, sequenceId: cloneId });

        for (var i = 0; i < plan.steps.length; i++) {
            var st = plan.steps[i];
            prog(Math.round(8 + (i / plan.steps.length) * 86), '🔧 خطوة ' + st.order + '/' + plan.steps.length + ': ' + st.tool);
            var res;
            try { res = await _runStep(st, cloneId); } catch (e) { res = { ok: false, error: String(e && e.message || e) }; }
            log.push({ order: st.order, tool: st.tool, ok: !!res.ok, error: res.error || null, receipt: res.receipt || null });
            if (!res.ok) {
                plan.status = 'failed'; plan.error = res.error; plan.log = log; plan.cloneSequenceId = cloneId;
                review.conversation.push({ role: 'editor', text: '⚠️ وقفت عند خطوة ' + st.order + ' (' + st.tool + '): ' + res.error + '\nالأصل ما اتلمسش، والنسخة ' + (cloneName || cloneId) + ' فيها اللي اتعمل لحد الخطوة دي.', at: _now() });
                _saveReview(review);
                prog(100, '⚠️ الإصلاح وقف عند خطوة ' + st.order);
                return { ok: false, error: res.error, failedStep: st.order, log: log, sequenceId: cloneId };
            }
        }
        plan.status = 'executed'; plan.executedAt = _now(); plan.log = log; plan.cloneSequenceId = cloneId;
        review.status = 'revising';
        review.conversation.push({ role: 'editor', text: '✅ نفّذت ' + plan.steps.length + ' خطوة على النسخة ' + (cloneName || cloneId) + '. راجعها وقولّي: مبدع ولا غير مقبول.', at: _now() });
        _saveReview(review);
        var next = api.startReview({
            app: review.app, family: review.family, workflowMode: review.workflowMode,
            sequenceName: cloneName, sequenceId: cloneId,
            summary: Object.assign({}, review.summary || {}, { repairOf: review.id, repairPlanId: plan.id, repairSteps: plan.steps.map(function (s) { return s.tool; }), pendingLessons: plan.lessons }),
            appliedLessonIds: review.appliedLessonIds || []
        });
        prog(100, '✅ الإصلاح خلص على نسخة جديدة — راجعها');
        return { ok: true, sequenceId: cloneId, sequenceName: cloneName, log: log, nextReviewId: next.id };
    }

    var api = {
        loadCatalog: loadCatalog,
        shortlistTools: shortlistTools,
        buildPrompt: buildPrompt,
        validateSteps: validateSteps,
        planRepair: planRepair,
        executeRepair: executeRepair,
        catalogSummary: function () { return _cat ? { sources: _cat.sources, unavailable: _cat.unavailable, versions: _cat.versions } : null; },
        _setDepsForTests: function (d) { _deps = d; _cat = null; }
    };
    root.AnyheroesproRepairBrain = api;
    if (typeof window !== 'undefined' && window !== root) window.AnyheroesproRepairBrain = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
