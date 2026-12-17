/**
 * 🧠 anyheroespro Montage Memory — persistent, self-learning editorial memory for SUPER anyheroespro + anyheroespro Chat.
 *
 * WHY: every edit the user fixes by hand (or through Antigravity) was lost — the next montage repeated the same
 * mistakes. This module keeps a durable, human-readable memory on disk and feeds it back into every montage request.
 *
 * Storage (shared by SUPER anyheroespro and anyheroespro Chat):  %USERPROFILE%/.anyheroespro/montage_memory/
 *   - style_profiles.json   : learned editing recipes per content family (doctor_tips, aesthetic_promo, event_conference, testimonial, campaign)
 *   - lessons.jsonl         : append-only lessons (mistake → rule), each with evidence, family, weight, hits
 *   - montage_log.jsonl     : one line per produced montage (family, order, kept/dropped stats, quality metrics)
 *
 * Learning sources:
 *   1. recordMontage(plan, ...)           — after every SUPER anyheroespro / anyheroespro Chat montage (automatic).
 *   2. learnFromSequenceDiff(auto, final) — compares the auto montage with the user's hand-corrected sequence and
 *                                           converts each correction into a weighted lesson (automatic, when user re-runs "تعلم").
 *   3. addLesson({...})                   — explicit lessons (from Antigravity reviews / user notes).
 *
 * Use:
 *   buildPromptAddendum(family)           — Arabic rules block appended to the montage director prompt (SUPER anyheroespro + anyheroespro Chat).
 *   getStyleProfile(family)               — machine-readable recipe (captions, pacing, graphics) for the executors.
 *   classifyContentFamily(signals)        — picks the family from transcript / clip / speaker signals.
 *
 * Pure ES5, no external deps, works in CEP (window), Node (module.exports) and the vm test harness.
 */
(function (root) {
    'use strict';

    var VERSION = 1;
    var MAX_PROMPT_LESSONS = 18;

    function _req(name) {
        try { return (typeof require === 'function') ? require(name) : null; } catch (_) { return null; }
    }
    var fs = _req('fs');
    var path = _req('path');
    var os = _req('os');

    // 🔁 PERMANENT PROGRAM MEMORY: the canonical store lives in the user profile (survives panel updates/reinstalls)
    // and is MIRRORED after every write into the program's own data folders (workspace + D:\Master), so the memory is
    // shipped with anyheroespro and restored automatically on any machine/install where the profile copy is missing.
    var DEFAULT_MIRROR_DIRS = [
    ];
    var _mirrorDirsOverride = null;
    function mirrorDirs() {
        if (_mirrorDirsOverride) return _mirrorDirsOverride;
        try {
            var extra = (typeof localStorage !== 'undefined' && localStorage.getItem('anyheroespro_montage_memory_mirrors')) || '';
            if (extra) return DEFAULT_MIRROR_DIRS.concat(extra.split(';').filter(Boolean));
        } catch (_) {}
        return DEFAULT_MIRROR_DIRS;
    }
    var MEMORY_FILES = ['style_profiles.json', 'lessons.jsonl', 'montage_log.jsonl'];

    function _copyTree(srcDir, dstDir) {
        if (!fs || !path || !fs.existsSync(srcDir)) return;
        try { if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true }); } catch (_) { return; }
        fs.readdirSync(srcDir).forEach(function (n) {
            var s = path.join(srcDir, n), d = path.join(dstDir, n);
            try {
                var st = fs.statSync(s);
                if (st.isDirectory()) { _copyTree(s, d); return; }
                var dst = fs.existsSync(d) ? fs.statSync(d) : null;
                if (!dst || dst.size !== st.size || dst.mtimeMs < st.mtimeMs) fs.copyFileSync(s, d);
            } catch (_) {}
        });
    }
    function _syncMirrors() {
        if (!fs || !path) return 0;
        var ok = 0;
        mirrorDirs().forEach(function (m) {
            try {
                var parent = path.dirname(m);
                if (!fs.existsSync(path.dirname(parent))) return; // program folder not on this machine
                _copyTree(memDir(), m);
                ok++;
            } catch (_) {}
        });
        return ok;
    }
    var _restoredOnce = false;
    function _restoreFromProgramIfMissing() {
        if (_restoredOnce || !fs || !path) return;
        _restoredOnce = true;
        try {
            var hasLocal = fs.existsSync(path.join(memDir(), 'lessons.jsonl'));
            if (hasLocal) return;
            var dirs = mirrorDirs();
            for (var i = 0; i < dirs.length; i++) {
                if (fs.existsSync(path.join(dirs[i], 'lessons.jsonl'))) { _copyTree(dirs[i], memDir()); return; }
            }
        } catch (_) {}
    }

    var _memDirOverride = null;
    function memDir() {
        if (_memDirOverride) return _memDirOverride;
        var home = (os && os.homedir) ? os.homedir() : ((typeof process !== 'undefined' && process.env) ? (process.env.USERPROFILE || process.env.HOME || '.') : '.');
        return path ? path.join(home, '.anyheroespro', 'montage_memory') : (home + '/.anyheroespro/montage_memory');
    }
    function _ensureDir() {
        if (!fs) return false;
        try { if (!fs.existsSync(memDir())) fs.mkdirSync(memDir(), { recursive: true }); return true; } catch (_) { return false; }
    }
    function _file(name) { return path ? path.join(memDir(), name) : (memDir() + '/' + name); }
    function _readJson(name, fallback) {
        if (!fs) return fallback;
        try { var p = _file(name); if (!fs.existsSync(p)) return fallback; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return fallback; }
    }
    function _writeJsonAtomic(name, obj) {
        if (!_ensureDir()) return false;
        try {
            var p = _file(name), tmp = p + '.tmp';
            fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
            fs.renameSync(tmp, p);
            _syncMirrors();
            return true;
        } catch (_) { return false; }
    }
    function _readJsonl(name) {
        if (!fs) return [];
        try {
            var p = _file(name); if (!fs.existsSync(p)) return [];
            return fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean).map(function (l) { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
        } catch (_) { return []; }
    }
    function _appendJsonl(name, obj) {
        if (!_ensureDir()) return false;
        try { fs.appendFileSync(_file(name), JSON.stringify(obj) + '\n', 'utf8'); _syncMirrors(); return true; } catch (_) { return false; }
    }
    function _now() { return new Date().toISOString(); }
    function _norm(s) {
        return String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().trim();
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1) SEED KNOWLEDGE — learned from the user's 20 hand-finished reference edits
    //    (AMC Fonts 2024 reference folder, analyzed 2026-12-14) + the v6 conference post-mortem.
    // ─────────────────────────────────────────────────────────────────────────
    var SEED_PROFILES = {
        doctor_tips: {
            label: 'نصائح دكتور (MSH Doctor Tips / عودة الأبطال)',
            evidence: 'v02 v03 v04 v05 v06 v09 v12 v16 v17 v18 v20',
            duration: { minSec: 54, maxSec: 165 },
            pacing: { singleTake: true, punchInCycle: ['MS', 'MCU', 'CU'], punchInEverySec: [3, 6], hardCuts: 'rare (jump cut only on removed pause)', maxSilenceSec: 0.35 },
            captions: { wordsPerLine: [1, 4], positionY: 0.65, textColor: '#FFFFFF', boxColor: '#0E6640', highlightBox: '#FD7D00', highlightAlt: '#FFB300', englishMedicalTermsLatin: true },
            graphics: { logo: 'brand logo bottom-center (white rounded square)', lowerThird: 'two stacked pills: name (د/ or أ.د/) over specialty, at 10-20% of runtime', topicTitle: 'green box or orange pill title in first 0.5s', endCard: 'brand static end card ~3s' },
            hook: 'topic title / بسم الله الرحمن الرحيم / big orange question pill over the speaker in the first 0.5s',
            audio: { targetLufs: -14 }
        },
        aesthetic_promo: {
            label: 'برومو تجميل وجلدية قصير (Sehha Clinics)',
            evidence: 'v07 v08 v10 v11 v14 v15 v19',
            duration: { minSec: 18, maxSec: 35 },
            pacing: { singleTake: true, punchInCycle: ['MS', 'MCU', 'CU'], punchInEverySec: [2, 4], hardCuts: 'none', maxSilenceSec: 0.25 },
            captions: { wordsPerLine: [1, 5], positionY: 0.72, textColor: '#FFFFFF', boxColor: '#0E6640', highlightBox: '#FD7D00', englishMedicalTermsLatin: true },
            graphics: { logo: 'clinic logo bottom-center/right', phone: 'persistent hotline bottom-left', lowerThird: 'Dr name + specialty pill/badge', endCard: 'clinic beige end card' },
            hook: 'NO title card — the first spoken question/call-out IS the hook (e.g. "عمرك عملتي ...؟")',
            audio: { targetLufs: -14 }
        },
        testimonial: {
            label: 'شهادات مرضى/عملاء (قالوا عن)',
            evidence: 'v13',
            duration: { minSec: 60, maxSec: 240 },
            pacing: { singleTake: true, punchInCycle: ['MCU'], hardCuts: 'only on removed pauses', maxSilenceSec: 0.4 },
            captions: { wordsPerLine: [1, 2], positionY: 0.55, textColor: '#FFFFFF', boxColor: '#0E6640', highlightBox: '#FD7D00' },
            graphics: { sticker: '5-star rating sticker pops on praise', contactBar: 'logo + hotline + socials', endCard: 'brand end card' },
            hook: 'speaker self-introduction ("اسمي ...") opens',
            audio: { targetLufs: -14 }
        },
        event_conference: {
            label: 'إيفنت / مؤتمر متعدد الفيديوهات والمتحدثين',
            evidence: 'DJI_20261120182614_0079_D conference post-mortem (SUPERANYHEROESPRO_M1_v6)',
            duration: { minSec: 90, maxSec: 600 },
            pacing: { singleTake: false, chapterPerSourceClip: true, punchInCycle: ['MS', 'MCU'], maxSilenceSec: 1.1 },
            captions: { wordsPerLine: [1, 4], positionY: 0.72, textColor: '#FFFFFF', boxColor: '#0E6640', highlightBox: '#FD7D00' },
            graphics: { lowerThird: 'speaker name + title on first appearance of each voiceprint', logo: 'event/brand logo', endCard: 'brand end card' },
            hook: 'stage opener (greeting / بسم الله) of the keynote speaker; never a side-chatter line',
            audio: { targetLufs: -14 }
        },
        campaign: {
            label: 'حملة مؤسسية / مونتاج صور',
            evidence: 'v01',
            duration: { minSec: 30, maxSec: 90 },
            pacing: { photoKenBurns: true },
            captions: { wordsPerLine: [1, 4], positionY: 0.7, textColor: '#FFFFFF', boxColor: '#0E6640', highlightBox: '#FD7D00' },
            graphics: { contactBadge: 'hotline + URL persistent', endCard: 'blurred photo + logo + hotline + URL' },
            hook: 'strongest testimonial line over the collage',
            audio: { targetLufs: -14 }
        }
    };

    var SEED_LESSONS = [
        { id: 'L001', family: 'event_conference', weight: 10, rule: 'كل فيديو مصدر = فصل واحد كامل بترتيبه الزمني. ممنوع منعاً باتاً تقطيع فيديو وتوزيع أجزائه بين فيديوهات تانية (A→B→A).', mistake: 'v6: c31 اتعرض 258s قبل 198s واتقسم حوالين c34', source: 'v6_postmortem' },
        { id: 'L002', family: 'event_conference', weight: 10, rule: 'تسليم المسرح: لما المقدم يقول "أحب أعرّفكوا بالأستاذ ..." المتحدث المقدَّم يظهر بعده مباشرة، وبعده يكمل المقدم.', mistake: 'v6: VP_SPEAKER_6 اتأخر بعد أرقام المقدم', source: 'v6_postmortem' },
        { id: 'L003', family: 'event_conference', weight: 9, rule: 'نفس المتحدث في أكتر من فيديو: اجمع فيديوهاته كاملة كفصول متتالية (مقدمة ← محتوى ← ختام) من غير ما تقطّع أي فيديو.', mistake: 'v6: تجميع بالبصمة الصوتية على مستوى الجمل مزّق الفيديوهات', source: 'v6_postmortem' },
        { id: 'L004', family: '*', weight: 9, rule: 'الحوار يبقى كامل: أي جملة حقيقية لنفس المتكلم بين أول وآخر جملة محتفظ بيها في نفس الفيديو لازم تفضل. اشيل بس الحشو (آآآ) والتكرار والسؤال من شخص تاني.', mistake: 'v6: 7 جمل اتشالت من نص كلام أحمد فاي فالكلام بقى مقطوع', source: 'v6_postmortem' },
        { id: 'L005', family: 'event_conference', weight: 7, rule: 'الدردشة الجانبية القصيرة (أقل من 10 كلمات و4 ثواني، زي "جاتك رسالة يا مامي؟"، "ألو"، "تلاتة") مش محتوى — تتشال.', mistake: 'v6: c6/c14/c27/c29 دخلت المونتاج', source: 'v6_postmortem' },
        { id: 'L006', family: '*', weight: 8, rule: 'القطع لازم يقع في صمت بين كلمتين (وادي طاقة) مع نفَس 95ms قبل و140-180ms بعد. ممنوع قطع كلمة قبل ما تخلص.', mistake: 'تقارير المستخدم: قطع بيحصل قبل ما الكلمة تكمل', source: 'user_report' },
        { id: 'L007', family: '*', weight: 8, rule: 'الصوت المحسَّن من Fal (enhanced_48k_24bit.wav) هو اللي يتحط على A1 متزامن فريم بفريم مع V1، والصوت الخام للكاميرا يتشال.', mistake: 'تقارير المستخدم: الصوت المعالج مش متطبق', source: 'user_report' },
        { id: 'L008', family: 'doctor_tips', weight: 6, rule: 'الدكتور: لقطة واحدة متصلة + Punch-in كل 3-6 ثواني (MS→MCU→CU)، اسم الدكتور وتخصصه كـ Lower Third في أول 10-20% من الفيديو، وعنوان الموضوع في أول نص ثانية.', mistake: '', source: 'reference_edits' },
        { id: 'L009', family: 'aesthetic_promo', weight: 6, rule: 'برومو التجميل: من غير كارت عنوان — أول سؤال منطوق هو الهوك، مدة 18-35 ثانية، المصطلحات (Filler, Laser, Skin Booster) بالإنجليزي.', mistake: '', source: 'reference_edits' },
        { id: 'L010', family: '*', weight: 6, rule: 'الكابشن: 1-4 كلمات في السطر، أبيض على أخضر #0E6640، الكلمة المفتاحية على برتقالي #FD7D00، المصطلح الإنجليزي بحروف لاتينية.', mistake: '', source: 'reference_edits' }
    ];

    // ─────────────────────────────────────────────────────────────────────────
    // 2) CONTENT FAMILY CLASSIFIER (no hardcoding of a specific video — signal based)
    // ─────────────────────────────────────────────────────────────────────────
    function classifyContentFamily(signals) {
        var s = signals || {};
        var text = _norm(s.transcript || '');
        var clipCount = Number(s.clipCount) || 1;
        var speakerCount = Number(s.speakerCount) || 1;
        var dur = Number(s.durationSec) || 0;
        var workflow = String(s.workflowMode || '');
        var stillRatio = Number(s.stillImageRatio) || 0;
        if (stillRatio > 0.6) return 'campaign';
        if (/conference|event|option_7/.test(workflow) || (clipCount >= 4 && speakerCount >= 3)) return 'event_conference';
        if (/(?:اسمي|انا اسمي|تجربتي|جربت|قالوا عن)/.test(text) && speakerCount <= 2 && !/(?:دكتور|دكتوره|استشاري)\s/.test(text.slice(0, 160))) return 'testimonial';
        if (/(?:filler|فيلر|laser|ليزر|بوتوكس|botox|booster|ديرما|هالات|بشره|شفايف|ميزو)/i.test(s.transcript || '') && dur > 0 && dur <= 60) return 'aesthetic_promo';
        return 'doctor_tips';
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3) READ / WRITE MEMORY
    // ─────────────────────────────────────────────────────────────────────────
    function _seedIfEmpty() {
        _restoreFromProgramIfMissing();
        var prof = _readJson('style_profiles.json', null);
        if (!prof || !prof.profiles) {
            _writeJsonAtomic('style_profiles.json', { version: VERSION, updatedAt: _now(), profiles: SEED_PROFILES });
        }
        var lessons = _readJsonl('lessons.jsonl');
        if (lessons.length === 0) {
            SEED_LESSONS.forEach(function (l) { _appendJsonl('lessons.jsonl', Object.assign({ createdAt: _now(), hits: 0 }, l)); });
        }
    }

    function getStyleProfile(family) {
        _seedIfEmpty();
        var prof = _readJson('style_profiles.json', { profiles: SEED_PROFILES });
        var p = (prof.profiles || SEED_PROFILES)[family] || SEED_PROFILES[family] || SEED_PROFILES.doctor_tips;
        return JSON.parse(JSON.stringify(p));
    }

    function listLessons(family) {
        _seedIfEmpty();
        var all = _readJsonl('lessons.jsonl');
        // latest version of a lesson id wins (append-only updates)
        var byId = {};
        all.forEach(function (l) { if (l && l.id) byId[l.id] = l; });
        var list = Object.keys(byId).map(function (k) { return byId[k]; }).filter(function (l) { return !l.retired; });
        if (family) list = list.filter(function (l) { return l.family === '*' || l.family === family; });
        list.sort(function (a, b) { return ((b.weight || 0) + (b.hits || 0) * 0.5) - ((a.weight || 0) + (a.hits || 0) * 0.5); });
        return list;
    }

    function addLesson(lesson) {
        if (!lesson || !lesson.rule) return null;
        _seedIfEmpty();
        var existing = listLessons(null);
        var normRule = _norm(lesson.rule);
        for (var i = 0; i < existing.length; i++) {
            if (_norm(existing[i].rule) === normRule) {
                var bumped = Object.assign({}, existing[i], { hits: (existing[i].hits || 0) + 1, weight: Math.min(10, (existing[i].weight || 5) + 1), updatedAt: _now() });
                _appendJsonl('lessons.jsonl', bumped);
                return bumped;
            }
        }
        var rec = {
            id: lesson.id || ('L' + Date.now().toString(36)),
            family: lesson.family || '*',
            weight: Math.max(1, Math.min(10, Number(lesson.weight) || 6)),
            rule: String(lesson.rule),
            mistake: String(lesson.mistake || ''),
            source: lesson.source || 'manual',
            createdAt: _now(),
            hits: 0
        };
        _appendJsonl('lessons.jsonl', rec);
        return rec;
    }

    function recordMontage(entry) {
        var e = entry || {};
        _seedIfEmpty();
        // Full per-montage snapshot (every produced file becomes a permanent example in the program's memory).
        var snapFile = '';
        if (e.snapshot && _ensureDir()) {
            try {
                var snapDir = path ? path.join(memDir(), 'montages') : (memDir() + '/montages');
                if (!fs.existsSync(snapDir)) fs.mkdirSync(snapDir, { recursive: true });
                var safeName = String(e.sequenceName || e.family || 'montage').replace(/[^\w\u0600-\u06FF\-]+/g, '_').slice(0, 60);
                snapFile = new Date().toISOString().replace(/[:.]/g, '-') + '_' + safeName + '.json';
                fs.writeFileSync(path ? path.join(snapDir, snapFile) : (snapDir + '/' + snapFile), JSON.stringify({
                    at: _now(), app: e.app || 'super_anyheroespro', family: e.family || 'unknown', sequenceName: e.sequenceName || '',
                    workflowMode: e.workflowMode || '', model: e.model || '', snapshot: e.snapshot
                }, null, 1), 'utf8');
            } catch (_) { snapFile = ''; }
        }
        return _appendJsonl('montage_log.jsonl', {
            snapshotFile: snapFile,
            at: _now(),
            app: e.app || 'super_anyheroespro',
            family: e.family || 'unknown',
            sequenceName: e.sequenceName || '',
            workflowMode: e.workflowMode || '',
            model: e.model || '',
            keptSegments: e.keptSegments || 0,
            removedSegments: e.removedSegments || 0,
            restoredForCompleteness: e.restoredForCompleteness || 0,
            clipOrder: e.clipOrder || [],
            durationSec: e.durationSec || 0,
            metrics: e.metrics || {}
        });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4) LEARN FROM THE USER'S CORRECTIONS
    //    autoSlices / finalSlices: [{ mediaPath, inPt, outPt }] in timeline order (V1 of auto montage vs. user's fixed copy)
    // ─────────────────────────────────────────────────────────────────────────
    function learnFromSequenceDiff(autoSlices, finalSlices, ctx) {
        var c = ctx || {};
        var family = c.family || 'event_conference';
        var A = (autoSlices || []).filter(function (s) { return s && s.outPt > s.inPt; });
        var F = (finalSlices || []).filter(function (s) { return s && s.outPt > s.inPt; });
        var learned = [];
        if (!A.length || !F.length) return learned;
        function key(s) { return String(s.mediaPath || s.name || '').split(/[\\/]/).pop(); }
        function overlaps(a, b) { return key(a) === key(b) && Math.min(a.outPt, b.outPt) - Math.max(a.inPt, b.inPt) > 0.1; }

        // a) Media the user REMOVED / ADDED
        var removedSec = 0, addedSec = 0;
        A.forEach(function (a) { if (!F.some(function (f) { return overlaps(a, f); })) removedSec += a.outPt - a.inPt; });
        F.forEach(function (f) { if (!A.some(function (a) { return overlaps(a, f); })) addedSec += f.outPt - f.inPt; });
        if (addedSec > 3) learned.push(addLesson({ family: family, weight: 7, source: 'user_correction', rule: 'المستخدم رجّع ' + addedSec.toFixed(1) + 'ث من كلام اتشال أوتوماتيك — لا تحذف جمل حقيقية من نص كلام المتحدث؛ الأولوية لاكتمال الحوار.', mistake: 'حذف زائد' }));
        if (removedSec > 3) learned.push(addLesson({ family: family, weight: 6, source: 'user_correction', rule: 'المستخدم شال ' + removedSec.toFixed(1) + 'ث من المونتاج الأوتوماتيك — احذف الكلام الجانبي/الضعيف بجرأة أكبر في هذا النوع من الفيديوهات.', mistake: 'محتوى زائد' }));

        // b) Clip ORDER changes (chapter order)
        function chapterOrder(list) { var o = []; list.forEach(function (s) { var k = key(s); if (o[o.length - 1] !== k) o.push(k); }); return o; }
        var ao = chapterOrder(A), fo = chapterOrder(F);
        var reentries = fo.length - fo.filter(function (k, i) { return fo.indexOf(k) === i; }).length;
        if (JSON.stringify(ao) !== JSON.stringify(fo)) {
            learned.push(addLesson({ family: family, weight: 7, source: 'user_correction', rule: 'ترتيب الفصول اللي المستخدم اعتمده: ' + fo.slice(0, 12).join(' → ') + (reentries === 0 ? ' (كل فيديو متصل بدون رجوع).' : '.'), mistake: 'ترتيب أوتوماتيك: ' + ao.slice(0, 12).join(' → ') }));
        }

        // c) Cut-edge corrections (user extended heads/tails => we clip words)
        var headExt = [], tailExt = [];
        F.forEach(function (f) {
            var a = A.filter(function (x) { return overlaps(x, f); })[0];
            if (!a) return;
            if (a.inPt - f.inPt > 0.03 && a.inPt - f.inPt < 0.6) headExt.push(a.inPt - f.inPt);
            if (f.outPt - a.outPt > 0.03 && f.outPt - a.outPt < 0.6) tailExt.push(f.outPt - a.outPt);
        });
        function med(arr) { var s = arr.slice().sort(function (x, y) { return x - y; }); return s.length ? s[Math.floor(s.length / 2)] : 0; }
        if (headExt.length >= 3 || tailExt.length >= 3) {
            var prof = _readJson('style_profiles.json', { version: VERSION, profiles: SEED_PROFILES });
            prof.profiles = prof.profiles || SEED_PROFILES;
            var p = prof.profiles[family] || (prof.profiles[family] = JSON.parse(JSON.stringify(SEED_PROFILES[family] || SEED_PROFILES.doctor_tips)));
            p.cutHandles = p.cutHandles || { preSec: 0.095, postSec: 0.16 };
            if (headExt.length >= 3) p.cutHandles.preSec = Math.min(0.3, Math.round((p.cutHandles.preSec + med(headExt)) * 1000) / 1000);
            if (tailExt.length >= 3) p.cutHandles.postSec = Math.min(0.4, Math.round((p.cutHandles.postSec + med(tailExt)) * 1000) / 1000);
            prof.updatedAt = _now();
            _writeJsonAtomic('style_profiles.json', prof);
            learned.push(addLesson({ family: family, weight: 8, source: 'user_correction', rule: 'المستخدم بيمد بدايات/نهايات القطع — استخدم نفَس ' + Math.round(p.cutHandles.preSec * 1000) + 'ms قبل الكلمة و' + Math.round(p.cutHandles.postSec * 1000) + 'ms بعدها عشان الكلمة ماتتقطعش.', mistake: 'قطع قبل اكتمال الكلمة' }));
        }
        recordMontage({ app: c.app || 'super_anyheroespro', family: family, sequenceName: c.sequenceName || '', metrics: { learnedFromUser: true, addedSec: addedSec, removedSec: removedSec, headExtCount: headExt.length, tailExtCount: tailExt.length } });
        return learned.filter(Boolean);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5) PROMPT ADDENDUM — injected into SUPER anyheroespro storyline prompt + anyheroespro Chat montage prompt
    // ─────────────────────────────────────────────────────────────────────────
    function buildPromptAddendum(family, opts) {
        var fam = family || 'doctor_tips';
        var p = getStyleProfile(fam);
        var lessons = listLessons(fam).slice(0, MAX_PROMPT_LESSONS);
        var lines = [];
        lines.push('🧠 ذاكرة مونتاج anyheroes (تفضيلات النوع لا تتجاوز سلامة الأصل أو طلب المستخدم الحالي):');
        lines.push('• نوع المحتوى: ' + (p.label || fam) + '.');
        if (p.duration) lines.push('• المدة المعتادة لهذا النوع: ' + p.duration.minSec + '–' + p.duration.maxSec + ' ثانية.');
        if (p.hook) lines.push('• الهوك: ' + p.hook);
        if (p.pacing && p.pacing.chapterPerSourceClip) lines.push('• كل فيديو مصدر فصل واحد متصل بترتيبه الزمني.');
        if (p.cutHandles) lines.push('• هوامش القطع المتعلمة: ' + Math.round(p.cutHandles.preSec * 1000) + 'ms قبل الكلمة / ' + Math.round(p.cutHandles.postSec * 1000) + 'ms بعدها.');
        var lo = p.learnedOverrides || {};
        if (Object.keys(lo).length) {
            lines.push('• تعديلات اعتمدها المستخدم بعد مونتاجات مرفوضة (إلزامية): ' + Object.keys(lo).map(function (k) { return k + '=' + JSON.stringify(lo[k]); }).join('، '));
        }
        var verdicts = _readJsonl('montage_log.jsonl').filter(function (m) { return m.family === fam && m.metrics && m.metrics.userVerdict; });
        var appr = verdicts.filter(function (m) { return m.metrics.userVerdict === 'approved'; }).length;
        var rej = verdicts.filter(function (m) { return m.metrics.userVerdict === 'rejected'; }).length;
        if (appr || rej) lines.push('• تقييم المستخدم لمونتاجاتي السابقة في النوع ده: ' + appr + ' مبدع / ' + rej + ' غير مقبول.');
        lessons.forEach(function (l, i) { lines.push((i + 1) + '. ' + l.rule); });
        // Experience from previously produced montages of the same family (every produced file teaches the program).
        var hist = _readJsonl('montage_log.jsonl').filter(function (m) { return m.family === fam && !(m.metrics && m.metrics.learnedFromUser); });
        if (hist.length) {
            var durs = hist.map(function (m) { return Number(m.durationSec) || 0; }).filter(function (d) { return d > 0; }).sort(function (a, b) { return a - b; });
            var medDur = durs.length ? durs[Math.floor(durs.length / 2)] : 0;
            lines.push('• خبرة سابقة: اتعمل ' + hist.length + ' مونتاج من نفس النوع' + (medDur ? ('، متوسط المدة المعتمدة ' + Math.round(medDur) + ' ثانية') : '') + '.');
        }
        if (!opts || opts.includeToolMap !== false) lines.push(buildToolPlaybookPrompt(fam));
        return lines.join('\n');
    }

    function markLessonsApplied(family) {
        // bump hit counters lightly so frequently-relevant lessons stay on top
        listLessons(family).slice(0, MAX_PROMPT_LESSONS).forEach(function (l) {
            if ((l.hits || 0) < 1000) _appendJsonl('lessons.jsonl', Object.assign({}, l, { hits: (l.hits || 0) + 1, updatedAt: _now() }));
        });
        compact();
    }

    function compact() {
        // keep lessons.jsonl small: collapse to latest version per id when > 400 lines
        var all = _readJsonl('lessons.jsonl');
        if (all.length < 400 || !fs) return;
        var byId = {}; all.forEach(function (l) { if (l && l.id) byId[l.id] = l; });
        try {
            _ensureDir();
            fs.writeFileSync(_file('lessons.jsonl'), Object.keys(byId).map(function (k) { return JSON.stringify(byId[k]); }).join('\n') + '\n', 'utf8');
        } catch (_) {}
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 6) OPERATIONAL MONTAGE TOOL MAP (links all 464 anyheroes tools to tracks & rules)
    // ─────────────────────────────────────────────────────────────────────────
    var _cachedToolMap = null;
    function getMontageToolMap() {
        if (_cachedToolMap) return _cachedToolMap;
        if (!fs || !path) return null;
        var candidates = [];
        try {
            if (typeof __dirname === 'string') {
                candidates.push(path.join(__dirname, '..', 'bridge', 'montage-map.json'));
                candidates.push(path.join(__dirname, '..', '..', 'plugin-src', 'bridge', 'montage-map.json'));
            }
        } catch (_) {}
        try {
            if (typeof CSInterface === 'function') {
                var cs = new CSInterface();
                if (cs && typeof cs.getSystemPath === 'function') {
                    candidates.push(path.join(cs.getSystemPath('extension'), 'bridge', 'montage-map.json'));
                }
            }
        } catch (_) {}
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (candidates[i] && fs.existsSync(candidates[i])) {
                    _cachedToolMap = JSON.parse(fs.readFileSync(candidates[i], 'utf8'));
                    return _cachedToolMap;
                }
            } catch (_) {}
        }
        return null;
    }

    function getToolGuidance(toolName) {
        var map = getMontageToolMap();
        if (!map || !map.tools || !Object.prototype.hasOwnProperty.call(map.tools, toolName)) return null;
        var entry = map.tools[toolName];
        var stageObj = null;
        for (var i = 0; i < (map.stages || []).length; i++) {
            if (map.stages[i].id === entry.stage) { stageObj = map.stages[i]; break; }
        }
        var ruleDict = map.rules || {};
        return {
            name: toolName,
            stage: entry.stage,
            stageOrder: stageObj ? stageObj.order : 9,
            stageAr: stageObj ? stageObj.ar : '',
            stageEn: stageObj ? stageObj.en : '',
            track: entry.track,
            rules: (entry.rules || []).slice(),
            ruleTitlesAr: (entry.rules || []).map(function (r) { return ruleDict[r] ? ruleDict[r].ar : r; }),
            run: entry.run ? JSON.parse(JSON.stringify(entry.run)) : null,
            roleAr: entry.roleAr || '',
            whenAr: entry.whenAr || '',
            preGate: entry.preGate || '',
            postGate: entry.postGate || ''
        };
    }

    function recommendToolsForStage(stageId) {
        var map = getMontageToolMap();
        if (!map || !map.tools) return [];
        var out = [];
        Object.keys(map.tools).forEach(function (name) {
            if (!stageId || map.tools[name].stage === stageId) {
                var g = getToolGuidance(name);
                if (g && g.run && g.run.gate === 'review') out.push(g);
            }
        });
        return out;
    }

    function buildToolPlaybookPrompt(family) {
        var fam = family || 'doctor_tips';
        var p = getStyleProfile(fam);
        var map = getMontageToolMap();
        var lines = [];
        lines.push('🗺️ خريطة التنفيذ التشغيلي لأدوات anyheroes على التايم لاين (' + (p.label || fam) + '):');
        lines.push('• معمارية التراكات: V1 = المتحدث الرئيسي (baseFitScale + زوم متناوب) | V2 = B-Roll وتغطية | V3 = كابشن Option 5 الذكي والجرافيك | A1 = حوار رئيسي عند -14 LUFS مع Constant Power (2-3 فريمات) | A2 = مؤثرات Earshot (-22..-26 dB) | A3 = موسيقى مع Auto-Ducking.');
        lines.push('• سلامة الأصل والموافقة أولاً. تعليمات المستخدم الخاصة بالمشروع تسبق تفضيلات النوع. هدف A1 غير مواصفة المكس النهائي. لا تغيّر ذاكرة المستخدم.');
        if (fam === 'event_conference') {
            lines.push('• المؤتمر: حافظ على الفصول والتسليم الزمني للمتحدثين. في وضع المؤتمر المتخصص فقط: الفصل الداخلي 1.10s والتحقق 1.15s؛ لا تطبق قص الحوار السريع على وقفات المنصة.');
        } else {
            lines.push('• PCM خام: RMS 50ms، أرضية الضوضاء +5–6 dB، راجع الصمت >0.35s، هوامش افتراضية 80–120ms تمتد لحماية النطق. لا تتجاوز قصتين داخل الجملة. راجع >0.50s بعد التجميع.');
        }
        lines.push('• احتفظ بالتفريغ الحرفي كاملًا. قبل القص راجع التغطية الزمنية، احمِ آخر محاولة كاملة والتكرار المقصود. بعد القص اعرض الباقي فقط واجمع N % في وحدة واحدة.');
        lines.push('• افحص عقد الأداة الحالي والمحرك وهوية النسخة. المعاينة والتحليل ليسا تنفيذًا. توقف عند تعارض الهوية أو النتيجة غير المؤكدة ولا تعاود تلقائيًا.');
        if (!map || map.schemaVersion !== 2) lines.push('• خريطة التشغيل غير متاحة؛ لا تنفّذ تعديلات تلقائيًا.');
        var keyToolsByStage = {
            s1_safety: ['verify_premiere_connection', 'duplicate_sequence', 'create_sequence_checkpoint'],
            s2_intake: ['detect_silence', 'transcribe_audio', 'sync_clips_by_audio', 'inspect_media_streams'],
            s3_cutting: ['detect_repeated_takes', 'plan_filler_word_removal', 'plan_pause_tightening', 'split_clip', 'trim_clip', 'ripple_remove_timeline_ranges', 'add_marker'],
            s4_framing: ['set_clip_scale', 'set_clip_position', 'set_clip_rotation', 'add_keyframe', 'plan_emphasis_zoom_keyframes', 'auto_reframe_sequence'],
            s5_captions: ['build_caption_artifact', 'add_caption_graphics', 'create_caption_track', 'check_caption_safe_zone', 'import_mogrt'],
            s6_audio: ['analyze_loudness', 'adjust_audio_levels', 'add_audio_transition', 'setup_ducking', 'apply_audio_effect'],
            s7_color: ['read_video_scopes', 'plan_shot_match', 'color_correct', 'add_transition'],
            s8_delivery: ['audit_timeline_health', 'verify_timeline_postconditions', 'export_sequence_review_frames', 'export_sequence', 'verify_delivery_conformance']
        };
        if (map && Array.isArray(map.stages)) {
            map.stages.forEach(function (st) {
                var picks = (keyToolsByStage[st.id] || []).filter(function (n) {
                    var item = map.tools[n];
                    return item && item.run && item.run.gate === 'review';
                }).join(', ');
                lines.push(st.order + ') ' + st.ar + ' [' + st.defaultTrack + '] ← ' + picks);
            });
        }
        return lines.join('\n');
    }

    var api = {
        VERSION: VERSION,
        memDir: memDir,
        _setMemDirForTests: function (d) { _memDirOverride = d; _restoredOnce = false; },
        _setMirrorDirsForTests: function (arr) { _mirrorDirsOverride = arr; },
        mirrorDirs: mirrorDirs,
        syncMirrors: _syncMirrors,
        listMontages: function (family) {
            return _readJsonl('montage_log.jsonl').filter(function (m) { return !family || m.family === family; });
        },
        SEED_PROFILES: SEED_PROFILES,
        classifyContentFamily: classifyContentFamily,
        getStyleProfile: getStyleProfile,
        listLessons: listLessons,
        addLesson: addLesson,
        recordMontage: recordMontage,
        learnFromSequenceDiff: learnFromSequenceDiff,
        buildPromptAddendum: buildPromptAddendum,
        markLessonsApplied: markLessonsApplied,
        getMontageToolMap: getMontageToolMap,
        getToolGuidance: getToolGuidance,
        recommendToolsForStage: recommendToolsForStage,
        buildToolPlaybookPrompt: buildToolPlaybookPrompt,
        applyStyleOverrides: function (family, params) {
            _seedIfEmpty();
            var prof = _readJson('style_profiles.json', { version: VERSION, profiles: SEED_PROFILES });
            prof.profiles = prof.profiles || SEED_PROFILES;
            var p = prof.profiles[family] || (prof.profiles[family] = JSON.parse(JSON.stringify(SEED_PROFILES[family] || SEED_PROFILES.doctor_tips)));
            p.learnedOverrides = Object.assign({}, p.learnedOverrides || {}, params || {});
            if (params && params.cutHandles) p.cutHandles = Object.assign({}, p.cutHandles || {}, params.cutHandles);
            prof.updatedAt = _now();
            _writeJsonAtomic('style_profiles.json', prof);
            return p.learnedOverrides;
        }
    };

    root.AnyheroesproMontageMemory = api;
    if (typeof window !== 'undefined' && window !== root) window.AnyheroesproMontageMemory = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
