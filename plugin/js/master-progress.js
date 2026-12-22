// anyheroespro Master 1 & Master 2 — Live 6-Stage Production HUD, Character Dock & ETA Controller
(function () {
    'use strict';

    var STAGE_DEFS = {
        1: [
            { num: 1, pct: 14, ar: 'فحص السيكونس وأبعاد الكادر', en: 'Inspect sequence & framing' },
            { num: 2, pct: 32, ar: 'قراءة الحوار وسياق الكابشن', en: 'Read transcript & caption cues' },
            { num: 3, pct: 54, ar: 'تناغم الكلمات المفتاحية والهوك', en: 'Harmonize hook & keywords' },
            { num: 4, pct: 76, ar: 'تطبيق الزووم واللمعة والألوان', en: 'Apply zoom, shine & Lumetri' },
            { num: 5, pct: 92, ar: 'هندسة المؤثرات والموسيقى (A2/A3)', en: 'Mix SFX & auto-ducked BGM' },
            { num: 6, pct: 100, ar: 'مزامنة الكابشن واعتماد الماستر', en: 'Sync captions & finalize Master 1' }
        ],
        2: [
            { num: 1, pct: 14, ar: 'فحص السيكونس واتجاه اللقطات', en: 'Inspect sequence & orientation' },
            { num: 2, pct: 32, ar: 'تحليل الحوار والمصطلحات', en: 'Scan dialogue & terminology' },
            { num: 3, pct: 54, ar: 'عزل التخصصات والأعراض بلا تكرار', en: 'Isolate unique specialties' },
            { num: 4, pct: 76, ar: 'تطبيق الكادر السينمائي واللمعة', en: 'Apply smart framing & shine' },
            { num: 5, pct: 92, ar: 'مؤثرات التخصصات والمكساج الصوتي', en: 'Place specialty SFX & BGM' },
            { num: 6, pct: 100, ar: 'اعتماد ماستر 2 ومزامنة الاستوديو', en: 'Finalize Master 2 & studio sync' }
        ]
    };

    var controllers = {};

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

    function buildHudForMaster(masterNum) {
        var pane = document.getElementById('tabAnyheroesproMaster' + masterNum);
        if (!pane || document.getElementById('ahpMaster' + masterNum + 'Hud')) return;

        var prefix = 'ahpMaster' + masterNum;
        var hud = make('section', 'ahm-hud');
        hud.id = prefix + 'Hud';
        hud.hidden = true;
        hud.setAttribute('data-state', 'idle');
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
        kicker.textContent = 'ANYHEROESPRO MASTER ' + masterNum;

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
        (STAGE_DEFS[masterNum] || STAGE_DEFS[1]).forEach(function (def) {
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

        // Insert right at top of Master pane (right after idle .ah-hero if present)
        var firstCard = pane.querySelector('section.card') || pane.firstElementChild;
        if (firstCard) pane.insertBefore(hud, firstCard);
        else pane.appendChild(hud);

        var ctrl = {
            masterNum: masterNum,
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

        controllers[masterNum] = ctrl;
        localizeController(ctrl);
    }

    function dockHero(ctrl) {
        if (!ctrl || !ctrl.pane || !ctrl.heroSlot) return;
        var hero = ctrl.pane.querySelector('.ah-hero');
        if (hero && hero.parentNode !== ctrl.heroSlot) {
            ctrl.heroSlot.appendChild(hero);
        }
    }

    function undockHero(ctrl) {
        if (!ctrl || !ctrl.pane || !ctrl.heroSlot) return;
        var hero = ctrl.heroSlot.querySelector('.ah-hero');
        if (hero) {
            ctrl.pane.insertBefore(hero, ctrl.pane.firstElementChild);
        }
    }

    function computeEtaSec(ctrl) {
        if (!ctrl.running || ctrl.percent >= 100) return 0;
        var elapsedSec = Math.max(0.2, (Date.now() - ctrl.startedAtMs) / 1000);
        var baselineRemaining = Math.max(1, ctrl.expectedTotalSec * (1 - ctrl.percent / 100));
        if (ctrl.percent >= 12) {
            var rateEstTotal = elapsedSec / Math.max(0.12, ctrl.percent / 100);
            var blendedTotal = (rateEstTotal * 0.55) + (ctrl.expectedTotalSec * 0.45);
            return Math.max(1, Math.round(blendedTotal - elapsedSec));
        }
        return Math.max(1, Math.round(baselineRemaining));
    }

    function refreshClocks(ctrl) {
        if (!ctrl) return;
        var elapsedSec = ctrl.startedAtMs ? Math.max(0, (Date.now() - ctrl.startedAtMs) / 1000) : 0;
        ctrl.elapsedVal.textContent = fmtClock(elapsedSec);
        if (ctrl.percent >= 100 || !ctrl.running) {
            ctrl.etaVal.textContent = '00:00';
        } else {
            ctrl.etaVal.textContent = fmtClock(computeEtaSec(ctrl));
        }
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
        ctrl.hud.setAttribute('aria-label', en
            ? ('Master ' + ctrl.masterNum + ' processing progress')
            : ('مراحل تقدم معالجة ماستر ' + ctrl.masterNum));
        ctrl.elapsedLbl.textContent = en ? 'Elapsed' : 'المنقضي';
        ctrl.etaLbl.textContent = en ? 'ETA' : 'المتبقي المتوقع';
        ctrl.dismissBtn.textContent = en ? 'Hide' : 'إخفاء';
        if (ctrl.lastHeadline.ar || ctrl.lastHeadline.en) {
            ctrl.headline.textContent = en ? (ctrl.lastHeadline.en || ctrl.lastHeadline.ar) : (ctrl.lastHeadline.ar || ctrl.lastHeadline.en);
        }
        if (ctrl.lastDetail.ar || ctrl.lastDetail.en) {
            ctrl.detail.textContent = en ? (ctrl.lastDetail.en || ctrl.lastDetail.ar) : (ctrl.lastDetail.ar || ctrl.lastDetail.en);
        }
        var state = ctrl.hud.getAttribute('data-state');
        renderStageStates(ctrl, state === 'done', state === 'error');
    }

    function ensureCtrl(masterNum) {
        var m = Number(masterNum) === 2 ? 2 : 1;
        if (!controllers[m]) buildHudForMaster(m);
        return controllers[m] || null;
    }

    function stopTimer(ctrl) {
        if (ctrl && ctrl.timerId !== null) {
            clearInterval(ctrl.timerId);
            ctrl.timerId = null;
        }
    }

    function start(masterNum, mode, opts) {
        opts = opts || {};
        var ctrl = ensureCtrl(masterNum);
        if (!ctrl) return null;
        stopTimer(ctrl);

        ctrl.running = true;
        ctrl.percent = Math.max(2, Math.min(99, Number(opts.initialPercent) || 6));
        ctrl.activeStage = 1;
        ctrl.startedAtMs = Date.now();
        ctrl.expectedTotalSec = Math.max(3, Number(opts.expectedTotalSec) || (mode === 'scan' ? 7 : mode === 'audio' ? 5 : mode === 'subtitles' ? 4 : 11));

        ctrl.hud.hidden = false;
        ctrl.hud.setAttribute('data-state', 'running');
        ctrl.dismissBtn.hidden = true;
        dockHero(ctrl);

        ctrl.lastHeadline = {
            ar: opts.headlineAr || ('بدء معالجة منظومة anyheroespro Master ' + ctrl.masterNum + '...'),
            en: opts.headlineEn || ('Starting anyheroespro Master ' + ctrl.masterNum + ' pipeline...')
        };
        ctrl.lastDetail = {
            ar: opts.detailAr || 'فحص السيكونس وتجهيز الكادر الذكي والحوار بالمللي ثانية',
            en: opts.detailEn || 'Inspecting active sequence, smart framing, and dialogue timing'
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
            // Smooth bounded asymptotic micro-progress inside long ExtendScript / AI steps so % and ETA stay responsive
            var stageCeil = (ctrl.stages[ctrl.activeStage - 1] && ctrl.stages[ctrl.activeStage - 1].def.pct) || 95;
            if (ctrl.percent < stageCeil - 2) {
                ctrl.percent = Math.min(stageCeil - 2, ctrl.percent + 1);
                ctrl.pctNum.textContent = String(ctrl.percent);
                ctrl.barFill.style.width = ctrl.percent + '%';
                ctrl.barTrack.setAttribute('aria-valuenow', String(ctrl.percent));
            }
            refreshClocks(ctrl);
        }, 900);

        if (ctrl.hud.scrollIntoView) {
            try { ctrl.hud.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
        }
        return ctrl;
    }

    function update(masterNum, info) {
        info = info || {};
        var ctrl = ensureCtrl(masterNum);
        if (!ctrl) return null;
        if (ctrl.hud.hidden) {
            start(masterNum, 'full', info);
        }

        if (typeof info.percent === 'number' && Number.isFinite(info.percent)) {
            ctrl.percent = Math.max(ctrl.percent, Math.min(99, Math.round(info.percent)));
        }
        if (typeof info.stage === 'number' && info.stage >= 1 && info.stage <= 6) {
            ctrl.activeStage = Math.max(1, Math.min(6, Math.round(info.stage)));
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

    function complete(masterNum, info) {
        info = info || {};
        var ctrl = ensureCtrl(masterNum);
        if (!ctrl) return null;
        stopTimer(ctrl);
        ctrl.running = false;
        ctrl.percent = 100;
        ctrl.activeStage = 6;
        ctrl.hud.hidden = false;
        ctrl.hud.setAttribute('data-state', 'done');
        ctrl.dismissBtn.hidden = false;

        ctrl.lastHeadline = {
            ar: info.headlineAr || ('اكتمل تطبيق بروفايل Master ' + ctrl.masterNum + ' بنجاح 100% ✓'),
            en: info.headlineEn || ('Master ' + ctrl.masterNum + ' pipeline completed 100% ✓')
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

    function fail(masterNum, errText) {
        var ctrl = ensureCtrl(masterNum);
        if (!ctrl) return null;
        stopTimer(ctrl);
        ctrl.running = false;
        ctrl.hud.hidden = false;
        ctrl.hud.setAttribute('data-state', 'error');
        ctrl.dismissBtn.hidden = false;
        var msg = String(errText || 'تعذّر إكمال المعالجة');
        ctrl.lastHeadline = { ar: 'توقفت المعالجة: ' + msg, en: 'Processing stopped: ' + msg };
        undockHero(ctrl);
        localizeController(ctrl);
        refreshClocks(ctrl);
        return ctrl;
    }

    function mountAll() {
        buildHudForMaster(1);
        buildHudForMaster(2);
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
        getState: function (m) { return controllers[m] || null; }
    };
})();
