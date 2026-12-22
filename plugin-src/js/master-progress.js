// anyheroespro Unified 6-Stage Production HUD, Character Dock & ETA Controller
// Powers Master 1, Master 2, Super anyheroespro, Super Intelligence (AI), and Add Captions Pro
// with 100% unified design, background step visibility, live %, Elapsed clock, ETA countdown, and ✓ checkmarks.
(function () {
    'use strict';

    var TARGET_CONFIGS = {
        '1': {
            key: '1',
            paneId: 'tabAnyheroesproMaster1',
            prefix: 'ahpMaster1',
            kicker: 'ANYHEROESPRO MASTER 1',
            labelAr: 'مراحل تقدم معالجة ماستر 1',
            labelEn: 'Master 1 processing progress',
            dockHero: true,
            stages: [
                { num: 1, pct: 14, ar: 'فحص السيكونس وأبعاد الكادر', en: 'Inspect sequence & framing' },
                { num: 2, pct: 32, ar: 'قراءة الحوار وسياق الكابشن', en: 'Read transcript & caption cues' },
                { num: 3, pct: 54, ar: 'تناغم الكلمات المفتاحية والهوك', en: 'Harmonize hook & keywords' },
                { num: 4, pct: 76, ar: 'تطبيق الزووم واللمعة والألوان', en: 'Apply zoom, shine & Lumetri' },
                { num: 5, pct: 92, ar: 'هندسة المؤثرات والموسيقى (A2/A3)', en: 'Mix SFX & auto-ducked BGM' },
                { num: 6, pct: 100, ar: 'مزامنة الكابشن واعتماد الماستر', en: 'Sync captions & finalize Master 1' }
            ]
        },
        '2': {
            key: '2',
            paneId: 'tabAnyheroesproMaster2',
            prefix: 'ahpMaster2',
            kicker: 'ANYHEROESPRO MASTER 2',
            labelAr: 'مراحل تقدم معالجة ماستر 2',
            labelEn: 'Master 2 processing progress',
            dockHero: true,
            stages: [
                { num: 1, pct: 14, ar: 'فحص السيكونس واتجاه اللقطات', en: 'Inspect sequence & orientation' },
                { num: 2, pct: 32, ar: 'تحليل الحوار والمصطلحات', en: 'Scan dialogue & terminology' },
                { num: 3, pct: 54, ar: 'عزل التخصصات والأعراض بلا تكرار', en: 'Isolate unique specialties' },
                { num: 4, pct: 76, ar: 'تطبيق الكادر السينمائي واللمعة', en: 'Apply smart framing & shine' },
                { num: 5, pct: 92, ar: 'مؤثرات التخصصات والمكساج الصوتي', en: 'Place specialty SFX & BGM' },
                { num: 6, pct: 100, ar: 'اعتماد ماستر 2 ومزامنة الاستوديو', en: 'Finalize Master 2 & studio sync' }
            ]
        },
        'super': {
            key: 'super',
            paneId: 'tabSuperAnyheroespro',
            prefix: 'ahpSuper',
            kicker: 'SUPER ANYHEROESPRO · PIPELINE',
            labelAr: 'مراحل تقدم معالجة سوبر anyheroespro',
            labelEn: 'Super anyheroespro processing progress',
            dockHero: false,
            stages: [
                { num: 1, pct: 15, ar: 'استيراد وفحص كليبات التايم لاين', en: 'Inspect timeline V1 / A1 clips' },
                { num: 2, pct: 30, ar: 'سحب وهندسة الصوت (-16 LUFS)', en: 'Extract & master voice (-16 LUFS)' },
                { num: 3, pct: 50, ar: 'تفريغ الحوار وتوقيت الكلمات', en: 'Word-level speech transcription' },
                { num: 4, pct: 75, ar: 'تحليل السرد والذكاء بالتوازي', en: 'Parallel AI storyline & take analysis' },
                { num: 5, pct: 90, ar: 'تنفيذ المونتاج وقص السكتات والهوك', en: 'Assemble story cut & remove pauses' },
                { num: 6, pct: 100, ar: 'تركيب الكابشن والماستر النهائي', en: 'Render captions & finalize sequence' }
            ]
        },
        'ai': {
            key: 'ai',
            paneId: 'tabAI',
            prefix: 'ahpAI',
            kicker: 'SUPER INTELLIGENCE · AI ENGINE',
            labelAr: 'مراحل تقدم معالجة الذكاء الاصطناعي',
            labelEn: 'Super Intelligence processing progress',
            dockHero: true,
            stages: [
                { num: 1, pct: 12, ar: 'فحص السيكونس واستيراد المقاطع', en: 'Inspect active sequence & clips' },
                { num: 2, pct: 28, ar: 'استخراج وتنقية الصوت (-16 LUFS)', en: 'Extract & clean voice (-16 LUFS)' },
                { num: 3, pct: 45, ar: 'التفريغ الصوتي الزمني للكلمات', en: 'Word-timed ASR transcription' },
                { num: 4, pct: 74, ar: 'التصحيح الذكي للمصطلحات والعامية', en: 'AI dialect & terminology refinement' },
                { num: 5, pct: 92, ar: 'تطبيق القواعد الذهبية وتقسيم الجمل', en: 'Apply Golden Rules & cue phrasing' },
                { num: 6, pct: 100, ar: 'بناء الكابشن ومزامنة الاستوديو', en: 'Finalize captions & sync studio' }
            ]
        },
        'captions': {
            key: 'captions',
            paneId: 'tabAddCaptions',
            prefix: 'ahpCaptions',
            kicker: 'ADD CAPTIONS PRO · RENDER ENGINE',
            labelAr: 'مراحل تقدم رندر وتطبيق الكابشن',
            labelEn: 'Add Captions Pro render progress',
            dockHero: true,
            stages: [
                { num: 1, pct: 12, ar: 'مطابقة التوقيت مع تعديلات التايم لاين', en: 'Align timings to edited timeline' },
                { num: 2, pct: 24, ar: 'فحص أبعاد السيكونس ومعدل الإطارات', en: 'Probe sequence resolution & FPS' },
                { num: 3, pct: 56, ar: 'رندر الشيب المتحرك والنص (60 FPS)', en: 'Render 3D moving pills & text frames' },
                { num: 4, pct: 84, ar: 'ضغط وتصدير مقاطع الشفافية بالتوازي', en: 'Parallel alpha clip encoding (FFmpeg)' },
                { num: 5, pct: 95, ar: 'استيراد وتركيب الكابشن على السيكونس', en: 'Import & place clips onto timeline' },
                { num: 6, pct: 100, ar: 'اعتماد التزامن وتحديث الاستوديو', en: 'Verify placement & finalize sync' }
            ]
        }
    };

    var ALIAS_MAP = {
        '1': '1',
        '2': '2',
        'master1': '1',
        'master2': '2',
        'tabAnyheroesproMaster1': '1',
        'tabAnyheroesproMaster2': '2',
        'super': 'super',
        'tabSuperAnyheroespro': 'super',
        'ai': 'ai',
        'si': 'ai',
        'tabAI': 'ai',
        'captions': 'captions',
        'addCaptions': 'captions',
        'tabAddCaptions': 'captions'
    };

    var controllers = {};

    function normalizeKey(target) {
        var raw = String(target == null ? '1' : target).trim();
        return ALIAS_MAP[raw] || (TARGET_CONFIGS[raw] ? raw : '1');
    }

    function isEnglish() {
        return !!(document.documentElement && /^en(?:-|$)/i.test(document.documentElement.lang || ''));
    }

    function fmtClock(sec) {
        var s = Math.max(0, Math.round(Number(sec) || 0));
        var m = Math.floor(s / 60);
        var r = s % 60;
        return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    function make(tag, cls, text) {
        var el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text !== undefined && text !== null) el.textContent = String(text);
        return el;
    }

    function buildHudForTarget(targetKey) {
        var k = normalizeKey(targetKey);
        var cfg = TARGET_CONFIGS[k];
        if (!cfg) return null;
        var pane = document.getElementById(cfg.paneId);
        if (!pane) return null;
        if (controllers[k] && document.getElementById(cfg.prefix + 'Hud')) return controllers[k];

        var prefix = cfg.prefix;
        var hud = make('section', 'ahm-hud');
        hud.id = prefix + 'Hud';
        hud.hidden = true;
        hud.setAttribute('data-state', 'idle');
        hud.setAttribute('data-engine', k);
        hud.setAttribute('role', 'region');

        // Top Stage: Character Slot + Summary
        var top = make('div', 'ahm-top');
        var heroSlot = make('div', 'ahm-hero-slot');
        heroSlot.id = prefix + 'HeroSlot';
        top.appendChild(heroSlot);

        var summary = make('div', 'ahm-summary');
        var kickerRow = make('div', 'ahm-kicker-row');
        var kicker = make('span', 'ahm-kicker');
        kicker.id = prefix + 'Kicker';
        kicker.setAttribute('dir', 'ltr');
        kicker.textContent = cfg.kicker;

        var dismissBtn = make('button', 'ahm-dismiss-btn');
        dismissBtn.type = 'button';
        dismissBtn.id = prefix + 'DismissBtn';
        dismissBtn.hidden = true;

        kickerRow.appendChild(kicker);
        kickerRow.appendChild(dismissBtn);
        summary.appendChild(kickerRow);

        var metricsBar = make('div', 'ahm-metrics-bar');
        var pctWrap = make('div', 'ahm-pct-wrap');
        var pctNum = make('span', 'ahm-pct-num', '0');
        pctNum.id = prefix + 'Percent';
        var pctSign = make('span', 'ahm-pct-sign', '%');
        pctWrap.appendChild(pctNum);
        pctWrap.appendChild(pctSign);

        var clocks = make('div', 'ahm-clocks');
        var elapsedPill = make('span', 'ahm-clock-pill');
        var elapsedLbl = make('span', 'ahm-clock-lbl');
        var elapsedVal = make('span', 'ahm-clock-val', '00:00');
        elapsedVal.id = prefix + 'Elapsed';
        elapsedPill.appendChild(elapsedLbl);
        elapsedPill.appendChild(elapsedVal);

        var etaPill = make('span', 'ahm-clock-pill is-eta');
        var etaLbl = make('span', 'ahm-clock-lbl');
        var etaVal = make('span', 'ahm-clock-val', '00:10');
        etaVal.id = prefix + 'Eta';
        etaPill.appendChild(etaLbl);
        etaPill.appendChild(etaVal);

        clocks.appendChild(elapsedPill);
        clocks.appendChild(etaPill);
        metricsBar.appendChild(pctWrap);
        metricsBar.appendChild(clocks);
        summary.appendChild(metricsBar);

        var headline = make('div', 'ahm-headline');
        headline.id = prefix + 'Headline';
        headline.setAttribute('role', 'status');
        headline.setAttribute('aria-live', 'polite');
        var detail = make('div', 'ahm-detail');
        detail.id = prefix + 'Detail';
        summary.appendChild(headline);
        summary.appendChild(detail);

        top.appendChild(summary);
        hud.appendChild(top);

        // Progress Bar
        var barTrack = make('div', 'ahm-bar-track');
        barTrack.id = prefix + 'BarTrack';
        barTrack.setAttribute('role', 'progressbar');
        barTrack.setAttribute('aria-valuemin', '0');
        barTrack.setAttribute('aria-valuemax', '100');
        barTrack.setAttribute('aria-valuenow', '0');
        var barFill = make('div', 'ahm-bar-fill');
        barFill.id = prefix + 'BarFill';
        barTrack.appendChild(barFill);
        hud.appendChild(barTrack);

        // 6-Stage Matrix
        var grid = make('div', 'ahm-stages-grid');
        var stageRecords = [];
        cfg.stages.forEach(function (def) {
            var node = make('div', 'ahm-stage-node');
            node.id = prefix + 'Stage' + def.num;
            var mainCol = make('div', 'ahm-stage-main');
            var numBadge = make('span', 'ahm-stage-num', String(def.num));
            var label = make('span', 'ahm-stage-label');
            mainCol.appendChild(numBadge);
            mainCol.appendChild(label);
            var statusBadge = make('span', 'ahm-stage-badge', def.pct + '%');
            statusBadge.id = prefix + 'Stage' + def.num + 'Badge';
            node.appendChild(mainCol);
            node.appendChild(statusBadge);
            grid.appendChild(node);
            stageRecords.push({
                def: def,
                node: node,
                numBadge: numBadge,
                label: label,
                statusBadge: statusBadge,
                state: 'pending'
            });
        });
        hud.appendChild(grid);

        // Placement inside pane:
        // - For Add Captions: place right above #button-add-captions-graphics-go-container if available so user sees it right where they click Apply, else top of pane.
        // - For Super Intelligence: place right before #progressContainer if present, else top of pane.
        // - For Master 1 / Master 2: place right before first section.card.
        var placed = false;
        if (k === 'captions') {
            var goCont = document.getElementById('button-add-captions-graphics-go-container');
            if (goCont && goCont.parentElement) {
                goCont.parentElement.insertBefore(hud, goCont);
                placed = true;
            }
        } else if (k === 'ai') {
            var legacyAiProg = document.getElementById('progressContainer');
            if (legacyAiProg && legacyAiProg.parentElement) {
                legacyAiProg.parentElement.insertBefore(hud, legacyAiProg);
                placed = true;
            }
        } else if (k === 'super') {
            var legacySuperProg = document.getElementById('superAnyheroespro3dProgressContainer');
            if (legacySuperProg && legacySuperProg.parentElement) {
                // Inject live Elapsed + ETA clock pills directly into Super's native HUD header too!
                ensureSuperEtaPill(legacySuperProg);
                legacySuperProg.parentElement.insertBefore(hud, legacySuperProg);
                placed = true;
            }
        }
        if (!placed) {
            var firstCard = pane.querySelector('section.card') || pane.firstElementChild;
            if (firstCard) pane.insertBefore(hud, firstCard);
            else pane.appendChild(hud);
        }

        var ctrl = {
            key: k,
            cfg: cfg,
            pane: pane,
            hud: hud,
            heroSlot: heroSlot,
            pctNum: pctNum,
            elapsedLbl: elapsedLbl,
            elapsedVal: elapsedVal,
            etaLbl: etaLbl,
            etaVal: etaVal,
            headline: headline,
            detail: detail,
            dismissBtn: dismissBtn,
            barTrack: barTrack,
            barFill: barFill,
            stages: stageRecords,
            running: false,
            percent: 0,
            activeStage: 1,
            startedAtMs: 0,
            expectedTotalSec: 12,
            timerId: null,
            lastHeadline: { ar: '', en: '' },
            lastDetail: { ar: '', en: '' }
        };

        dismissBtn.addEventListener('click', function () {
            undockHero(ctrl);
            hud.hidden = true;
        });

        controllers[k] = ctrl;
        localizeController(ctrl);
        return ctrl;
    }

    function ensureSuperEtaPill(superCont) {
        if (!superCont || document.getElementById('ahpSuperNativeClocks')) return;
        var pctRow = superCont.querySelector('.sb-3d-percent-row');
        if (!pctRow || !pctRow.parentElement) return;

        var clocksBar = make('div', 'ahm-clocks ahm-super-native-clocks');
        clocksBar.id = 'ahpSuperNativeClocks';

        var elPill = make('span', 'ahm-clock-pill');
        var elLbl = make('span', 'ahm-clock-lbl', isEnglish() ? 'Elapsed' : 'المنقضي');
        elLbl.id = 'ahpSuperNativeElapsedLbl';
        var elVal = make('span', 'ahm-clock-val', '00:00');
        elVal.id = 'ahpSuperNativeElapsed';
        elPill.appendChild(elLbl);
        elPill.appendChild(elVal);

        var etaPill = make('span', 'ahm-clock-pill is-eta');
        var etaLbl = make('span', 'ahm-clock-lbl', isEnglish() ? 'ETA' : 'المتبقي المتوقع');
        etaLbl.id = 'ahpSuperNativeEtaLbl';
        var etaVal = make('span', 'ahm-clock-val', '00:15');
        etaVal.id = 'ahpSuperNativeEta';
        etaPill.appendChild(etaLbl);
        etaPill.appendChild(etaVal);

        clocksBar.appendChild(elPill);
        clocksBar.appendChild(etaPill);
        pctRow.appendChild(clocksBar);
    }

    function dockHero(ctrl) {
        if (!ctrl || !ctrl.cfg.dockHero || !ctrl.pane || !ctrl.heroSlot) return;
        // Only dock the pane's direct top-level .ah-hero so we never steal Super's gyro hero
        var hero = null;
        for (var i = 0; i < ctrl.pane.children.length; i++) {
            if (ctrl.pane.children[i].classList && ctrl.pane.children[i].classList.contains('ah-hero')) {
                hero = ctrl.pane.children[i];
                break;
            }
        }
        if (hero && hero.parentNode !== ctrl.heroSlot) {
            ctrl.heroSlot.appendChild(hero);
        }
    }

    function undockHero(ctrl) {
        if (!ctrl || !ctrl.cfg.dockHero || !ctrl.pane || !ctrl.heroSlot) return;
        var hero = ctrl.heroSlot.querySelector('.ah-hero');
        if (hero) {
            ctrl.pane.insertBefore(hero, ctrl.pane.firstElementChild);
        }
    }

    function computeEtaSec(ctrl) {
        if (!ctrl.running || ctrl.percent >= 100) return 0;
        var elapsedSec = Math.max(0.2, (Date.now() - ctrl.startedAtMs) / 1000);
        var baselineRemaining = Math.max(1, ctrl.expectedTotalSec * (1 - ctrl.percent / 100));
        if (ctrl.percent >= 10) {
            var rateEstTotal = elapsedSec / Math.max(0.10, ctrl.percent / 100);
            var blendedTotal = (rateEstTotal * 0.60) + (ctrl.expectedTotalSec * 0.40);
            return Math.max(1, Math.round(blendedTotal - elapsedSec));
        }
        return Math.max(1, Math.round(baselineRemaining));
    }

    function refreshClocks(ctrl) {
        if (!ctrl) return;
        var elapsedSec = ctrl.startedAtMs ? Math.max(0, (Date.now() - ctrl.startedAtMs) / 1000) : 0;
        var elapsedFmt = fmtClock(elapsedSec);
        var etaFmt = (ctrl.percent >= 100 || !ctrl.running) ? '00:00' : fmtClock(computeEtaSec(ctrl));
        ctrl.elapsedVal.textContent = elapsedFmt;
        ctrl.etaVal.textContent = etaFmt;

        if (ctrl.key === 'super') {
            var natEl = document.getElementById('ahpSuperNativeElapsed');
            var natEta = document.getElementById('ahpSuperNativeEta');
            if (natEl) natEl.textContent = elapsedFmt;
            if (natEta) natEta.textContent = etaFmt;
        }
    }

    function inferStageFromPercent(ctrl, pct) {
        var stages = ctrl.stages;
        for (var i = 0; i < stages.length; i++) {
            if (pct < stages[i].def.pct) return stages[i].def.num;
        }
        return stages.length;
    }

    function renderStageStates(ctrl, allDone, failed) {
        var en = isEnglish();
        ctrl.stages.forEach(function (rec) {
            var s = rec.def.num;
            rec.label.textContent = en ? rec.def.en : rec.def.ar;
            if (allDone || s < ctrl.activeStage) {
                rec.state = 'done';
                rec.node.className = 'ahm-stage-node is-done';
                rec.node.removeAttribute('aria-current');
                rec.numBadge.textContent = '✓';
                rec.statusBadge.textContent = en ? '✓ Done' : '✓ مكتمل';
            } else if (s === ctrl.activeStage && !failed) {
                rec.state = 'active';
                rec.node.className = 'ahm-stage-node is-active';
                rec.node.setAttribute('aria-current', 'step');
                rec.numBadge.textContent = String(s);
                rec.statusBadge.textContent = en ? 'Active' : 'جاري الآن';
            } else {
                rec.state = 'pending';
                rec.node.className = 'ahm-stage-node';
                rec.node.removeAttribute('aria-current');
                rec.numBadge.textContent = String(s);
                rec.statusBadge.textContent = rec.def.pct + '%';
            }
        });
    }

    function localizeController(ctrl) {
        if (!ctrl) return;
        var en = isEnglish();
        ctrl.hud.setAttribute('dir', en ? 'ltr' : 'rtl');
        ctrl.hud.setAttribute('aria-label', en ? ctrl.cfg.labelEn : ctrl.cfg.labelAr);
        ctrl.elapsedLbl.textContent = en ? 'Elapsed' : 'المنقضي';
        ctrl.etaLbl.textContent = en ? 'ETA' : 'المتبقي المتوقع';
        ctrl.dismissBtn.textContent = en ? 'Hide' : 'إخفاء';
        if (ctrl.key === 'super') {
            var nElLbl = document.getElementById('ahpSuperNativeElapsedLbl');
            var nEtaLbl = document.getElementById('ahpSuperNativeEtaLbl');
            if (nElLbl) nElLbl.textContent = en ? 'Elapsed' : 'المنقضي';
            if (nEtaLbl) nEtaLbl.textContent = en ? 'ETA' : 'المتبقي المتوقع';
        }
        if (ctrl.lastHeadline.ar || ctrl.lastHeadline.en) {
            ctrl.headline.textContent = en ? (ctrl.lastHeadline.en || ctrl.lastHeadline.ar) : (ctrl.lastHeadline.ar || ctrl.lastHeadline.en);
        }
        if (ctrl.lastDetail.ar || ctrl.lastDetail.en) {
            ctrl.detail.textContent = en ? (ctrl.lastDetail.en || ctrl.lastDetail.ar) : (ctrl.lastDetail.ar || ctrl.lastDetail.en);
        }
        var state = ctrl.hud.getAttribute('data-state');
        renderStageStates(ctrl, state === 'done', state === 'error');
    }

    function ensureCtrl(target) {
        var k = normalizeKey(target);
        if (!controllers[k]) buildHudForTarget(k);
        return controllers[k] || null;
    }

    function stopTimer(ctrl) {
        if (ctrl && ctrl.timerId !== null) {
            clearInterval(ctrl.timerId);
            ctrl.timerId = null;
        }
    }

    function start(target, mode, opts) {
        opts = opts || {};
        var ctrl = ensureCtrl(target);
        if (!ctrl) return null;
        stopTimer(ctrl);

        ctrl.running = true;
        ctrl.percent = Math.max(2, Math.min(99, Number(opts.initialPercent) || 5));
        ctrl.activeStage = Number(opts.stage) || 1;
        ctrl.startedAtMs = Date.now();
        ctrl.expectedTotalSec = Math.max(3, Number(opts.expectedTotalSec) || (mode === 'scan' ? 7 : mode === 'audio' ? 8 : mode === 'subtitles' ? 6 : 14));

        // Note: when Super uses its own native #superAnyheroespro3dProgressContainer simultaneously (which hero.js docks into),
        // keep #ahpSuperHud hidden ONLY if opts.mirrorOnly === true so there are never two duplicate stacked boxes;
        // direct API calls (`api.start('super', ...)`) display #ahpSuperHud directly.
        ctrl.hud.hidden = Boolean(opts.mirrorOnly);
        ctrl.hud.setAttribute('data-state', 'running');
        ctrl.dismissBtn.hidden = true;
        if (!opts.mirrorOnly) dockHero(ctrl);

        ctrl.lastHeadline = {
            ar: opts.headlineAr || ('بدء معالجة ' + ctrl.cfg.kicker + '...'),
            en: opts.headlineEn || ('Starting ' + ctrl.cfg.kicker + '...')
        };
        ctrl.lastDetail = {
            ar: opts.detailAr || 'تهيئة المحرك الخلفي وفحص السيكونس والتوقيت بالمللي ثانية',
            en: opts.detailEn || 'Initializing background engine and inspecting active sequence'
        };

        ctrl.pctNum.textContent = String(ctrl.percent);
        ctrl.barFill.style.width = ctrl.percent + '%';
        ctrl.barTrack.setAttribute('aria-valuenow', String(ctrl.percent));
        localizeController(ctrl);
        refreshClocks(ctrl);

        ctrl.timerId = setInterval(function () {
            if (!ctrl.running) {
                stopTimer(ctrl);
                return;
            }
            var stageCeil = (ctrl.stages[ctrl.activeStage - 1] && ctrl.stages[ctrl.activeStage - 1].def.pct) || 95;
            if (ctrl.percent < stageCeil - 2) {
                ctrl.percent = Math.min(stageCeil - 2, ctrl.percent + 1);
                ctrl.pctNum.textContent = String(ctrl.percent);
                ctrl.barFill.style.width = ctrl.percent + '%';
                ctrl.barTrack.setAttribute('aria-valuenow', String(ctrl.percent));
            }
            refreshClocks(ctrl);
        }, 900);

        if (!opts.mirrorOnly && ctrl.hud.scrollIntoView) {
            try { ctrl.hud.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
        return ctrl;
    }

    function update(target, info) {
        info = info || {};
        var ctrl = ensureCtrl(target);
        if (!ctrl) return null;
        if (!ctrl.running && ctrl.hud.getAttribute('data-state') !== 'running') {
            start(target, 'full', info);
        }

        if (typeof info.percent === 'number' && Number.isFinite(info.percent)) {
            var nextPct = Math.max(0, Math.min(99, Math.round(info.percent)));
            ctrl.percent = info.allowDecrease ? nextPct : Math.max(ctrl.percent, nextPct);
        }
        if (typeof info.stage === 'number' && info.stage >= 1 && info.stage <= 6) {
            ctrl.activeStage = Math.max(1, Math.min(6, Math.round(info.stage)));
        } else if (typeof info.percent === 'number') {
            ctrl.activeStage = inferStageFromPercent(ctrl, ctrl.percent);
        }
        if (info.headlineAr || info.headlineEn) {
            ctrl.lastHeadline = {
                ar: info.headlineAr || info.headlineEn,
                en: info.headlineEn || info.headlineAr
            };
        }
        if (info.detailAr !== undefined || info.detailEn !== undefined) {
            ctrl.lastDetail = {
                ar: info.detailAr || info.detailEn || '',
                en: info.detailEn || info.detailAr || ''
            };
        }

        ctrl.pctNum.textContent = String(ctrl.percent);
        ctrl.barFill.style.width = ctrl.percent + '%';
        ctrl.barTrack.setAttribute('aria-valuenow', String(ctrl.percent));
        localizeController(ctrl);
        refreshClocks(ctrl);
        return ctrl;
    }

    function complete(target, info) {
        info = info || {};
        var ctrl = ensureCtrl(target);
        if (!ctrl) return null;
        stopTimer(ctrl);
        ctrl.running = false;
        ctrl.percent = 100;
        ctrl.activeStage = 6;
        if (!info.mirrorOnly) ctrl.hud.hidden = false;
        ctrl.hud.setAttribute('data-state', 'done');
        ctrl.dismissBtn.hidden = false;

        ctrl.lastHeadline = {
            ar: info.headlineAr || ('اكتملت المعالجة بنجاح 100% ✓'),
            en: info.headlineEn || ('Processing completed 100% ✓')
        };
        if (info.detailAr || info.detailEn) {
            ctrl.lastDetail = {
                ar: info.detailAr || info.detailEn,
                en: info.detailEn || info.detailAr
            };
        }

        ctrl.pctNum.textContent = '100';
        ctrl.barFill.style.width = '100%';
        ctrl.barTrack.setAttribute('aria-valuenow', '100');
        undockHero(ctrl);
        localizeController(ctrl);
        refreshClocks(ctrl);
        return ctrl;
    }

    function fail(target, errText, opts) {
        opts = opts || {};
        var ctrl = ensureCtrl(target);
        if (!ctrl) return null;
        stopTimer(ctrl);
        ctrl.running = false;
        if (!opts.mirrorOnly) ctrl.hud.hidden = false;
        ctrl.hud.setAttribute('data-state', 'error');
        ctrl.dismissBtn.hidden = false;
        var msg = String(errText || 'تعذّر إكمال المعالجة');
        ctrl.lastHeadline = { ar: 'توقفت المعالجة: ' + msg, en: 'Processing stopped: ' + msg };
        undockHero(ctrl);
        localizeController(ctrl);
        refreshClocks(ctrl);
        return ctrl;
    }

    function hide(target) {
        var ctrl = ensureCtrl(target);
        if (!ctrl) return null;
        stopTimer(ctrl);
        ctrl.running = false;
        undockHero(ctrl);
        ctrl.hud.hidden = true;
        ctrl.hud.setAttribute('data-state', 'idle');
        return ctrl;
    }

    // ── Automatic DOM Bridge for Super Intelligence (#progressContainer) & Super anyheroespro (#superAnyheroespro3dProgressContainer) ──
    function wireLiveDomBridges() {
        if (typeof MutationObserver === 'undefined') return;

        // 1. Bridge Super Intelligence (#progressContainer) -> #ahpAIHud
        var aiCont = document.getElementById('progressContainer');
        var aiNum = document.getElementById('hudPercentNumber');
        var aiTxt = document.getElementById('progressText');
        var aiWords = document.getElementById('hudWordsCount');
        var aiCancelWrap = document.getElementById('aiGenerateCancelWrap');
        if (aiCont && aiNum && aiTxt) {
            aiCont.classList.add('ahm-bridged-source');
            var syncAiFromDom = function () {
                var isShown = !aiCont.classList.contains('hidden');
                var ctrl = ensureCtrl('ai');
                if (!ctrl) return;
                if (!isShown) {
                    if (ctrl.running) {
                        if (ctrl.percent >= 95) {
                            complete('ai', {
                                headlineAr: 'اكتمل تفريغ وبناء الكابشن بنجاح 100% ✓',
                                headlineEn: 'Transcription & caption build completed 100% ✓'
                            });
                        } else {
                            hide('ai');
                        }
                    }
                    return;
                }
                // Dock SI's Emergency Stop button inside #ahpAIHud while running so user can cancel directly from the unified cockpit!
                if (aiCancelWrap && aiCancelWrap.parentElement !== ctrl.hud) {
                    ctrl.hud.appendChild(aiCancelWrap);
                }
                var rawPct = parseInt(String(aiNum.textContent || '0').trim(), 10);
                var pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, rawPct)) : 0;
                var msg = String(aiTxt.textContent || '').trim();
                var wordsStr = aiWords ? String(aiWords.textContent || '').trim() : '';

                if (/تم إيقاف المعالجة|متوقف|stopped|cancelled/i.test(msg)) {
                    fail('ai', msg);
                    return;
                }
                if (!ctrl.running) {
                    start('ai', 'full', {
                        initialPercent: Math.max(4, pct || 5),
                        expectedTotalSec: 18,
                        headlineAr: msg || 'بدء معالجة الصوت وتفريغ الكابشن...',
                        detailAr: wordsStr && wordsStr !== '0 / 0' ? ('الكلمات المعالجة: ' + wordsStr) : 'فحص المسار الصوتي وتشغيل محرك التفريغ الذكي'
                    });
                }
                if (pct >= 100) {
                    complete('ai', {
                        headlineAr: msg || 'اكتمل توليد الكابشن بنجاح 100% ✓',
                        detailAr: wordsStr && wordsStr !== '0 / 0' ? ('إجمالي الكلمات المعتمدة: ' + wordsStr) : ''
                    });
                } else {
                    var stNum = pct < 12 ? 1 : (pct < 28 ? 2 : (pct < 45 ? 3 : (pct < 74 ? 4 : (pct < 92 ? 5 : 6))));
                    update('ai', {
                        percent: Math.max(4, pct),
                        stage: stNum,
                        headlineAr: msg || undefined,
                        detailAr: wordsStr && wordsStr !== '0 / 0' ? ('تقدم الكلمات: ' + wordsStr) : undefined
                    });
                }
            };
            var aiObs = new MutationObserver(syncAiFromDom);
            aiObs.observe(aiCont, { attributes: true, attributeFilter: ['class'] });
            aiObs.observe(aiNum, { childList: true, characterData: true, subtree: true });
            aiObs.observe(aiTxt, { childList: true, characterData: true, subtree: true });
            if (aiWords) aiObs.observe(aiWords, { childList: true, characterData: true, subtree: true });

            // Standalone Clean & Enhance Voice button in Super Intelligence (#runStandaloneCleanEnhanceVoiceAiBtn)
            var cleanAiBtn = document.getElementById('runStandaloneCleanEnhanceVoiceAiBtn');
            if (cleanAiBtn) {
                var cleanAiObs = new MutationObserver(function () {
                    if (cleanAiBtn.disabled && aiCont.classList.contains('hidden')) {
                        start('ai', 'audio', {
                            initialPercent: 14,
                            stage: 2,
                            expectedTotalSec: 14,
                            headlineAr: 'جاري تنقية الصوت عبر veed/clean-audio وضبط ‎-16 LUFS...',
                            headlineEn: 'Cleaning & mastering timeline voice to -16 LUFS...',
                            detailAr: 'معالجة الضوضاء واستبدال الصوت المحسّن على تراك A1 تلقائياً',
                            detailEn: 'Removing noise and replacing enhanced audio on track A1'
                        });
                    } else if (!cleanAiBtn.disabled && aiCont.classList.contains('hidden')) {
                        var c = ensureCtrl('ai');
                        if (c && c.running) {
                            complete('ai', {
                                headlineAr: 'اكتملت تنقية الصوت واستبدال تراك A1 (-16 LUFS) بنجاح ✓',
                                headlineEn: 'Voice cleaned & replaced on track A1 (-16 LUFS) ✓'
                            });
                        }
                    }
                });
                cleanAiObs.observe(cleanAiBtn, { attributes: true, attributeFilter: ['disabled'] });
            }
        }

        // 2. Bridge Super anyheroespro (#superAnyheroespro3dProgressContainer) -> Unified Master Theme + Live ETA Clock + Standalone Jobs
        var sbCont = document.getElementById('superAnyheroespro3dProgressContainer');
        var sbPct = document.getElementById('superAnyheroespro3dPercent');
        var sbTitle = document.getElementById('superAnyheroespro3dStageTitle');
        if (sbCont && sbPct && sbTitle) {
            ensureSuperEtaPill(sbCont);
            var syncSuperEta = function () {
                var shown = sbCont.style.display !== 'none' && !sbCont.hidden;
                var ctrl = ensureCtrl('super');
                if (!ctrl) return;
                if (!shown) {
                    if (ctrl.running && ctrl.hud.hidden) {
                        stopTimer(ctrl);
                        ctrl.running = false;
                    }
                    return;
                }
                var rawP = parseInt(String(sbPct.textContent || '0').trim(), 10);
                var p = Number.isFinite(rawP) ? Math.max(0, Math.min(100, rawP)) : 0;
                var tMsg = String(sbTitle.textContent || '');
                if (!ctrl.running && p < 100 && !/تم إيقاف|متوقف/.test(tMsg)) {
                    start('super', 'full', {
                        mirrorOnly: true,
                        initialPercent: Math.max(2, p),
                        expectedTotalSec: 22
                    });
                }
                if (p >= 100 || /تم إتمام الخطوة 5|step 5 (?:completed|complete)/i.test(tMsg)) {
                    complete('super', { mirrorOnly: true });
                } else if (/تم إيقاف|متوقف/.test(tMsg)) {
                    fail('super', tMsg, { mirrorOnly: true });
                } else {
                    update('super', { percent: p, allowDecrease: p <= 5 });
                }
            };
            var sbObs = new MutationObserver(syncSuperEta);
            sbObs.observe(sbCont, { attributes: true, attributeFilter: ['style', 'hidden'] });
            sbObs.observe(sbPct, { childList: true, characterData: true, subtree: true });
            sbObs.observe(sbTitle, { childList: true, characterData: true, subtree: true });
        }

        // Standalone jobs inside Super anyheroespro (Clean Voice / Marketing Package)
        ['runStandaloneCleanEnhanceVoiceSbBtn', 'superAnyheroesproGenerateMarketingBtn'].forEach(function (btnId) {
            var b = document.getElementById(btnId);
            if (!b) return;
            var isVoice = btnId.indexOf('CleanEnhance') !== -1;
            var bObs = new MutationObserver(function () {
                var sbActive = sbCont && sbCont.style.display === 'block' && document.getElementById('superAnyheroesproCancelWrap') && document.getElementById('superAnyheroesproCancelWrap').style.display === 'block';
                if (sbActive) return;
                if (b.disabled) {
                    start('super', isVoice ? 'audio' : 'scan', {
                        initialPercent: 16,
                        stage: isVoice ? 2 : 4,
                        expectedTotalSec: isVoice ? 14 : 10,
                        headlineAr: isVoice ? 'جاري تنقية الصوت وضبط ‎-16 LUFS...' : 'جاري توليد باقة الماركتينج والعناوين الذكية...',
                        headlineEn: isVoice ? 'Cleaning & mastering audio (-16 LUFS)...' : 'Generating marketing titles & social copy...',
                        detailAr: isVoice ? 'تنقية الضوضاء وموازنة الصوت تلقائياً في الخلفية' : 'تحليل محتوى الفيديو وصياغة العناوين والوصف والهاشتاجات'
                    });
                } else {
                    var c = ensureCtrl('super');
                    if (c && c.running && !c.hud.hidden) {
                        complete('super', {
                            headlineAr: isVoice ? 'اكتملت تنقية الصوت (-16 LUFS) بنجاح ✓' : 'اكتمل تجهيز باقة الماركتينج بنجاح ✓',
                            headlineEn: isVoice ? 'Voice cleaning (-16 LUFS) completed ✓' : 'Marketing package generated ✓'
                        });
                    }
                }
            });
            bObs.observe(b, { attributes: true, attributeFilter: ['disabled'] });
        });
    }

    function mountAll() {
        Object.keys(TARGET_CONFIGS).forEach(buildHudForTarget);
        wireLiveDomBridges();
    }

    document.addEventListener('anyheroes:language', function () {
        Object.keys(controllers).forEach(function (k) {
            localizeController(controllers[k]);
        });
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountAll);
    } else {
        mountAll();
    }

    window.AnyheroesMasterProgress = {
        start: start,
        update: update,
        complete: complete,
        fail: fail,
        hide: hide,
        getState: function (t) { return controllers[normalizeKey(t)] || null; }
    };
})();
