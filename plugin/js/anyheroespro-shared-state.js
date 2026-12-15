/**
 * ============================================================================
 * anyheroespro LAB — UNIFIED SHARED PROJECT & TIMELINE STATE STORE (v1.0)
 * ============================================================================
 * Single synchronized source of truth across:
 *   - anyheroespro Chat (#tabAnyheroesproChat / iframeAnyheroesproChat)
 *   - Super Intelligence - SI (#tabAI)
 *   - SUPER anyheroespro & anyheroespro Master 1/2 (#tabSuperAnyheroespro, #tabAnyheroesproMaster1, #tabAnyheroesproMaster2)
 *   - Add Captions (#tabAddCaptions / g_captions_styled)
 *   - Premiere Pro Active Sequence (via sequenceID + clip nodeId + projectItemNodeId)
 *
 * Enforces:
 *   1. Stable sequence/clip identity (never relies on sequence/clip name alone).
 *   2. Per-sequence caption isolation (prevents stale captions from old sequences).
 *   3. Source Time <-> Timeline Time mapping & automatic caption realignment across
 *      cuts, ripple deletes, reorders, repeated hooks, and speed changes.
 *   4. Async Timeline Execution Mutex + Target Sequence Lock (SEQUENCE_CHANGED_ABORT).
 *   5. Idempotency Ledger + Instant Cancellation Tokens.
 *   6. Scoped "Full Editing Access" permissions & Truthful Status Taxonomy.
 * ============================================================================
 */
(function () {
    'use strict';

    var PERM_STORAGE_KEY = 'anyheroespro_orchestrator_permissions_v1';
    var PERM_ADMIN_UPGRADE_KEY = 'anyheroespro_admin_full_perms_v2';

    var STATUS_TAXONOMY = Object.freeze({
        PROPOSED_PLAN: 'Proposed Plan',
        PAPER_CUT: 'Paper Cut',
        APPLIED_EDIT: 'Applied Edit',
        VERIFIED_EDIT: 'Verified Edit',
        NEEDS_REVIEW: 'Needs Review',
        FAILED_UNSUPPORTED: 'Failed / Unsupported'
    });

    var defaultPermissions = {
        fullEditingAccess: true,
        allowPaidExternalCredits: true,
        projectScopeOnly: true,
        autoDuplicateBeforeDestructive: true
    };

    function loadSavedPermissions() {
        try {
            if (window.localStorage) {
                // One-time Lifetime Master Admin permission unlock upgrade so stale defaults never block anyheroespro Chat
                if (!window.localStorage.getItem(PERM_ADMIN_UPGRADE_KEY)) {
                    window.localStorage.setItem(PERM_ADMIN_UPGRADE_KEY, '1');
                    var upgraded = Object.assign({}, defaultPermissions);
                    window.localStorage.setItem(PERM_STORAGE_KEY, JSON.stringify(upgraded));
                    return upgraded;
                }
                var raw = window.localStorage.getItem(PERM_STORAGE_KEY);
                if (raw) {
                    var parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        return Object.assign({}, defaultPermissions, parsed, { projectScopeOnly: true });
                    }
                }
            }
        } catch (_) {}
        return Object.assign({}, defaultPermissions);
    }

    function savePermissions(perms) {
        try {
            if (window.localStorage) {
                window.localStorage.setItem(PERM_STORAGE_KEY, JSON.stringify(perms));
            }
        } catch (_) {}
    }

    function detectLangAndDir(text) {
        var str = String(text || '');
        var hasAr = /[\u0600-\u06FF]/.test(str);
        var hasEn = /[A-Za-z]/.test(str);
        return {
            lang: (hasAr && hasEn) ? 'mixed' : (hasAr ? 'ar' : 'en'),
            dir: hasAr ? 'rtl' : 'ltr'
        };
    }

    function evalExtendScriptAsync(script) {
        return new Promise(function (resolve) {
            var settled = false;
            var timer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    resolve('');
                }
            }, 4000);
            var done = function (res) {
                if (!settled) {
                    settled = true;
                    clearTimeout(timer);
                    resolve(res);
                }
            };
            try {
                var csi = window.csInterface || (typeof CSInterface !== 'undefined' ? new CSInterface() : null);
                if (csi && typeof csi.evalScript === 'function') {
                    csi.evalScript(script, done);
                    return;
                }
                if (window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === 'function') {
                    window.__adobe_cep__.evalScript(script, done);
                    return;
                }
            } catch (_) {}
            done('');
        });
    }

    function formatSRTTime(seconds) {
        var s = Math.max(0, Number(seconds) || 0);
        var totalMs = Math.round(s * 1000);
        var hh = String(Math.floor(totalMs / 3600000)).padStart(2, '0');
        var mm = String(Math.floor((totalMs % 3600000) / 60000)).padStart(2, '0');
        var ss = String(Math.floor((totalMs % 60000) / 1000)).padStart(2, '0');
        var ms = String(totalMs % 1000).padStart(3, '0');
        return hh + ':' + mm + ':' + ss + ',' + ms;
    }

    function mapTimelineToSource(timelineSec, timeMapping) {
        var t = Number(timelineSec) || 0;
        if (!Array.isArray(timeMapping) || timeMapping.length === 0) {
            return {
                sourceTime: t,
                clipId: null,
                projectItemNodeId: null,
                mediaPath: null,
                speed: 1
            };
        }
        for (var i = 0; i < timeMapping.length; i++) {
            var seg = timeMapping[i];
            if (t >= seg.timelineStart - 0.005 && t <= seg.timelineEnd + 0.005) {
                var spd = Number(seg.speed) > 0 ? Number(seg.speed) : 1;
                var clamped = Math.max(seg.timelineStart, Math.min(seg.timelineEnd, t));
                var srcT = seg.sourceStart + (clamped - seg.timelineStart) * spd;
                return {
                    sourceTime: Number(srcT.toFixed(4)),
                    clipId: seg.clipId || null,
                    projectItemNodeId: seg.projectItemNodeId || null,
                    mediaPath: seg.mediaPath || null,
                    speed: spd
                };
            }
        }
        // Fallback to nearest segment if slightly outside bounds
        var last = timeMapping[timeMapping.length - 1];
        var lastSpd = Number(last.speed) > 0 ? Number(last.speed) : 1;
        return {
            sourceTime: Number((last.sourceEnd + Math.max(0, t - last.timelineEnd) * lastSpd).toFixed(4)),
            clipId: last.clipId || null,
            projectItemNodeId: last.projectItemNodeId || null,
            mediaPath: last.mediaPath || null,
            speed: lastSpd
        };
    }

    function normalizeCaptionItem(rawCap, idx, timeMapping, montageRevision) {
        var text = String((rawCap && rawCap.text) || '').replace(/<[^>]+>/g, '').trim();
        var ld = detectLangAndDir(text);
        var start = Number(rawCap && rawCap.start);
        if (!Number.isFinite(start)) start = 0;
        var end = Number(rawCap && rawCap.end);
        if (!Number.isFinite(end) || end <= start) end = start + 0.35;

        var hasSourceAnchor = Number.isFinite(Number(rawCap && rawCap.sourceStart)) &&
            Number.isFinite(Number(rawCap && rawCap.sourceEnd)) &&
            Number(rawCap.sourceEnd) > Number(rawCap.sourceStart);

        var sMap = hasSourceAnchor
            ? {
                sourceTime: Number(rawCap.sourceStart),
                clipId: rawCap.clipId || null,
                projectItemNodeId: rawCap.projectItemNodeId || null,
                mediaPath: rawCap.mediaPath || null
            }
            : mapTimelineToSource(start, timeMapping);
        var eMap = hasSourceAnchor
            ? { sourceTime: Number(rawCap.sourceEnd) }
            : mapTimelineToSource(end, timeMapping);

        var sourceStart = Number(sMap.sourceTime);
        var sourceEnd = Math.max(sourceStart + 0.04, Number(eMap.sourceTime));

        var rawWords = Array.isArray(rawCap && rawCap.words) ? rawCap.words : [];
        var normWords = rawWords.map(function (w, wIdx) {
            var wTxt = String((w && (w.text || w.word)) || '').trim();
            var ws = Number(w && w.start);
            if (!Number.isFinite(ws)) {
                var step = (end - start) / Math.max(1, rawWords.length);
                ws = start + wIdx * step;
            }
            var we = Number(w && w.end);
            if (!Number.isFinite(we) || we <= ws) {
                we = ws + Math.max(0.05, (end - start) / Math.max(1, rawWords.length));
            }
            var hasWSrc = Number.isFinite(Number(w && w.sourceStart)) && Number.isFinite(Number(w && w.sourceEnd));
            var wsSrc = hasWSrc ? Number(w.sourceStart) : mapTimelineToSource(ws, timeMapping).sourceTime;
            var weSrc = hasWSrc ? Number(w.sourceEnd) : Math.max(wsSrc + 0.03, mapTimelineToSource(we, timeMapping).sourceTime);
            return {
                text: wTxt,
                word: wTxt,
                start: Number(ws.toFixed(3)),
                end: Number(we.toFixed(3)),
                sourceStart: Number(wsSrc.toFixed(4)),
                sourceEnd: Number(weSrc.toFixed(4)),
                confidence: Number.isFinite(Number(w && w.confidence)) ? Number(w.confidence) : 0.99,
                important: Boolean((w && (w.important || w.isImportant)) || (rawCap && rawCap.important))
            };
        }).filter(function (w) { return w.text.length > 0; });

        var defaultStyle = {
            fontSize: 64,
            fontColor: '#FFFFFF',
            normalBgColor: '#0E6640',
            highlightBgColor: '#FD7D00',
            bgOpacity: 0.95,
            bgSize: 25.0,
            bgFeather: 18,
            arabicFont: 'Cairo',
            englishFont: 'Montserrat'
        };

        return {
            id: idx + 1,
            uid: (rawCap && rawCap.uid) || ('cap_' + (idx + 1) + '_' + Math.round(sourceStart * 1000)),
            text: text,
            lang: (rawCap && rawCap.lang) || ld.lang,
            dir: (rawCap && rawCap.dir) || ld.dir,
            important: Boolean(rawCap && rawCap.important),
            hotKeyword: Boolean(rawCap && rawCap.hotKeyword),
            smartRulesOption5: Boolean(rawCap && rawCap.smartRulesOption5),
            isAtomicCompound: Boolean(rawCap && rawCap.isAtomicCompound),
            acousticStart: Number.isFinite(Number(rawCap && rawCap.acousticStart)) ? Number(Number(rawCap.acousticStart).toFixed(3)) : Number(start.toFixed(3)),
            acousticEnd: Number.isFinite(Number(rawCap && rawCap.acousticEnd)) ? Number(Number(rawCap.acousticEnd).toFixed(3)) : Number(end.toFixed(3)),
            choreographyManaged: Boolean(rawCap && rawCap.choreographyManaged),
            choreographyMasterHit: Boolean(rawCap && rawCap.choreographyMasterHit),
            choreographyHitId: (rawCap && rawCap.choreographyHitId) || null,
            choreographyCategory: (rawCap && rawCap.choreographyCategory) || null,
            choreographyAction: (rawCap && rawCap.choreographyAction) || null,
            choreographySfx: (rawCap && rawCap.choreographySfx) || null,
            choreographyShine: Boolean(rawCap && rawCap.choreographyShine),
            words: normWords,
            clipId: (rawCap && rawCap.clipId) || sMap.clipId || null,
            projectItemNodeId: (rawCap && rawCap.projectItemNodeId) || sMap.projectItemNodeId || null,
            mediaPath: (rawCap && rawCap.mediaPath) || sMap.mediaPath || null,
            sourceStart: Number(sourceStart.toFixed(4)),
            sourceEnd: Number(sourceEnd.toFixed(4)),
            start: Number(start.toFixed(3)),
            end: Number(end.toFixed(3)),
            style: Object.assign({}, defaultStyle, (rawCap && rawCap.style) || {}),
            template: (rawCap && rawCap.template) || 'anyheroespro Smart Box 👑 (Golden Standard)',
            position: Object.assign({ x: 50, y: 78, safeZone916: true }, (rawCap && rawCap.position) || {}),
            manualEdited: Boolean(rawCap && rawCap.manualEdited),
            reviewStatus: (rawCap && rawCap.reviewStatus) || 'verified',
            montageRevision: Number.isFinite(Number(montageRevision)) ? Number(montageRevision) : 0
        };
    }

    // Internal Store State
    var _store = {
        project: {
            name: '',
            path: '',
            sequences: []
        },
        activeSequence: null,
        selectedClips: [],
        timeMapping: [],
        sequencesStore: {}, // keyed by sequenceId
        studioAssets: [],
        permissions: loadSavedPermissions(),
        idempotencyLedger: {},
        activeTasks: {},
        lockQueue: Promise.resolve(),
        currentLockOwner: null,
        captionFeedRevision: 0,
        latestFinalCaptionFeed: null,
        latestMasterChoreography: null,
        listeners: []
    };

    function classifyCaptionFeedSource(rawSource, isPostMontageFlag) {
        var s = String(rawSource || '').toLowerCase();
        var rootState = (typeof window !== 'undefined' && window._state) ? window._state : null;
        var sbReady = Boolean(rootState && rootState.superAnyheroesproFinalCaptionsReady && Array.isArray(rootState.superAnyheroesproReorderedCaptions) && rootState.superAnyheroesproReorderedCaptions.length > 0);
        if (s === 'sessionreset' || s === 'reset') {
            return { sourceKey: 'reset', sourceLabelAr: '', isPostMontage: false };
        }
        if (s.indexOf('superanyheroespromontage') !== -1 || (s.indexOf('superanyheroespro') !== -1 && (isPostMontageFlag || sbReady))) {
            return { sourceKey: 'super_anyheroespro_montage', sourceLabelAr: 'SUPER anyheroespro 👑 (بعد المونتاج)', isPostMontage: true };
        }
        if ((s === 'livecaptionstudio' || s === 'addcaptionstab' || s === 'tabaddcaptions' || s === 'updatecaption') && sbReady) {
            return { sourceKey: 'super_anyheroespro_montage', sourceLabelAr: 'SUPER anyheroespro 👑 (معدّل بعد المونتاج)', isPostMontage: true };
        }
        if (s.indexOf('anyheroespro_chat_fal_montage') !== -1 || s.indexOf('chat_montage') !== -1 || s.indexOf('realignchat') !== -1 || (s.indexOf('chat') !== -1 && isPostMontageFlag)) {
            return { sourceKey: 'anyheroespro_chat_montage', sourceLabelAr: 'anyheroespro Chat 💬 (بعد المونتاج)', isPostMontage: true };
        }
        if (s.indexOf('chat') !== -1) {
            return { sourceKey: 'anyheroespro_chat', sourceLabelAr: 'anyheroespro Chat 💬', isPostMontage: Boolean(isPostMontageFlag) };
        }
        if (s.indexOf('realigncaptionstomontage') !== -1) {
            return { sourceKey: sbReady ? 'super_anyheroespro_montage' : 'anyheroespro_chat_montage', sourceLabelAr: sbReady ? 'SUPER anyheroespro 👑 (بعد المونتاج)' : 'anyheroespro Chat 💬 (بعد المونتاج)', isPostMontage: true };
        }
        if (s.indexOf('superanyheroespro') !== -1) {
            return { sourceKey: 'super_anyheroespro_montage', sourceLabelAr: 'SUPER anyheroespro 👑', isPostMontage: true };
        }
        return { sourceKey: 'super_intelligence', sourceLabelAr: 'Super Intelligence - SI ⚡', isPostMontage: Boolean(isPostMontageFlag) };
    }

    function buildAnyheroesproDanceTranscriptPayload(feed) {
        if (!feed || !Array.isArray(feed.captions) || feed.captions.length === 0) return null;
        var segs = [];
        for (var i = 0; i < feed.captions.length; i++) {
            var c = feed.captions[i];
            if (!c) continue;
            var txt = String(c.text || c.word || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
            if (!txt) continue;
            var st = Number(c.start);
            if (!Number.isFinite(st) || st < 0) st = 0;
            var en = Number(c.end);
            if (!Number.isFinite(en) || en <= st) en = st + 0.35;
            var existingWords = Array.isArray(c.words) ? c.words.filter(function (w) {
                var wt = String((w && (w.word || w.text)) || '').replace(/<[^>]+>/g, '').trim();
                return wt.length > 0 && Number.isFinite(Number(w.start)) && Number.isFinite(Number(w.end)) && Number(w.end) > Number(w.start);
            }) : [];
            var segWords = [];
            var parts = txt.split(/\s+/).filter(Boolean);
            if (existingWords.length > 0 && existingWords.length === parts.length && existingWords[0].start >= st - 0.15 && existingWords[existingWords.length - 1].end <= en + 0.15) {
                for (var wi = 0; wi < existingWords.length; wi++) {
                    var ws0 = Math.max(st, Number(existingWords[wi].start));
                    var we0 = Math.min(en, Math.max(ws0 + 0.03, Number(existingWords[wi].end)));
                    segWords.push({
                        word: parts[wi],
                        start: Number(ws0.toFixed(3)),
                        end: Number(we0.toFixed(3)),
                        important: Boolean(existingWords[wi].important || c.important)
                    });
                }
            } else {
                var totalChars = parts.reduce(function (acc, p) { return acc + Math.max(1, p.length); }, 0) || 1;
                var curT = st;
                var span = Math.max(0.05, en - st);
                for (var pi = 0; pi < parts.length; pi++) {
                    var wEnd = (pi === parts.length - 1) ? en : (curT + span * (Math.max(1, parts[pi].length) / totalChars));
                    if (wEnd <= curT) wEnd = curT + 0.03;
                    segWords.push({
                        word: parts[pi],
                        start: Number(curT.toFixed(3)),
                        end: Number(wEnd.toFixed(3)),
                        important: Boolean(c.important)
                    });
                    curT = wEnd;
                }
            }
            if (segWords.length > 0) {
                segs.push({
                    start: Number(st.toFixed(3)),
                    end: Number(en.toFixed(3)),
                    text: txt,
                    important: Boolean(c.important),
                    words: segWords
                });
            }
        }
        if (segs.length === 0) return null;
        return {
            segments: segs,
            _timestampSpace: 'timeline',
            _anyheroesproSourceKey: feed.sourceKey,
            _anyheroesproSourceLabel: feed.sourceLabelAr,
            _anyheroesproSequenceId: feed.sequenceId || '',
            _anyheroesproSequenceName: feed.sequenceName || '',
            _anyheroesproIsPostMontage: Boolean(feed.isPostMontage),
            _anyheroesproRevision: feed.revision || 1
        };
    }

    function pushCaptionFeedToAnyheroesproDance(feed) {
        try {
            if (typeof document === 'undefined') return false;
            var danceFrame = document.getElementById('iframeAnyheroesproDance');
            if (danceFrame && danceFrame.contentWindow && typeof danceFrame.contentWindow.syncTranscriptFromAnyheroesproLab === 'function') {
                danceFrame.contentWindow.syncTranscriptFromAnyheroesproLab(feed);
                return true;
            }
        } catch (_) {}
        return false;
    }

    function recordLatestFinalCaptionFeed(captionsList, rawWordsList, meta) {
        meta = meta || {};
        var cls = classifyCaptionFeedSource(meta.source, meta.isPostMontage);
        if (cls.sourceKey === 'reset' || (!Array.isArray(captionsList) || captionsList.length === 0)) {
            if (cls.sourceKey === 'reset') {
                _store.latestFinalCaptionFeed = null;
                pushCaptionFeedToAnyheroesproDance({ __clearSession: true });
            }
            return _store.latestFinalCaptionFeed;
        }
        _store.captionFeedRevision = (_store.captionFeedRevision || 0) + 1;
        _store.latestFinalCaptionFeed = {
            sourceKey: cls.sourceKey,
            sourceLabelAr: meta.sourceLabelAr || cls.sourceLabelAr,
            isPostMontage: Boolean(cls.isPostMontage || meta.isPostMontage),
            sequenceId: meta.sequenceId || (_store.activeSequence && _store.activeSequence.sequenceId) || 'unassigned',
            sequenceName: meta.sequenceName || (_store.activeSequence && _store.activeSequence.name) || '',
            captions: captionsList.map(function (c) { return Object.assign({}, c); }),
            rawWords: Array.isArray(rawWordsList) ? rawWordsList.slice() : [],
            revision: _store.captionFeedRevision,
            updatedAt: Date.now()
        };
        pushCaptionFeedToAnyheroesproDance(_store.latestFinalCaptionFeed);
        return _store.latestFinalCaptionFeed;
    }

    function ensureSequenceBucket(seqId, seqName, timeMapping) {
        var key = String(seqId || 'unassigned');
        if (!_store.sequencesStore[key]) {
            _store.sequencesStore[key] = {
                sequenceId: key,
                sequenceName: seqName || '',
                rawWords: [],
                captions: [],
                droppedCaptions: [],
                chatRawWords: [],
                chatCaptions: [],
                chatDroppedCaptions: [],
                chatCaptionEngine: null,
                montageRevision: 0,
                initialTimeMapping: Array.isArray(timeMapping) ? JSON.parse(JSON.stringify(timeMapping)) : [],
                lastTimeMapping: Array.isArray(timeMapping) ? JSON.parse(JSON.stringify(timeMapping)) : [],
                editHistory: [],
                analysisResults: {}
            };
        } else {
            if (seqName) _store.sequencesStore[key].sequenceName = seqName;
            if (Array.isArray(timeMapping) && timeMapping.length > 0) {
                if (_store.sequencesStore[key].initialTimeMapping.length === 0) {
                    _store.sequencesStore[key].initialTimeMapping = JSON.parse(JSON.stringify(timeMapping));
                }
                _store.sequencesStore[key].lastTimeMapping = JSON.parse(JSON.stringify(timeMapping));
            }
        }
        return _store.sequencesStore[key];
    }

    function getActiveBucket() {
        var seqId = (_store.activeSequence && _store.activeSequence.sequenceId) || 'unassigned';
        var seqName = (_store.activeSequence && _store.activeSequence.name) || '';
        return ensureSequenceBucket(seqId, seqName, _store.timeMapping);
    }

    function emitUpdate(reason, detail) {
        var snapshot = api.getSnapshot();
        var payload = {
            reason: reason || 'update',
            detail: detail || null,
            snapshot: snapshot,
            timestamp: Date.now()
        };

        for (var i = 0; i < _store.listeners.length; i++) {
            try { _store.listeners[i](payload); } catch (_) {}
        }

        try {
            window.dispatchEvent(new CustomEvent('anyheroespro:shared-state-updated', { detail: payload }));
        } catch (_) {}

        try {
            var iframe = document.getElementById('iframeAnyheroesproChat');
            if (iframe && iframe.contentWindow) {
                iframe.contentWindow.AnyheroesproSharedState = api;
                iframe.contentWindow.dispatchEvent(new CustomEvent('anyheroespro:shared-state-updated', { detail: payload }));
            }
        } catch (_) {}

        try {
            var danceIframe = document.getElementById('iframeAnyheroesproDance');
            if (danceIframe && danceIframe.contentWindow) {
                danceIframe.contentWindow.AnyheroesproSharedState = api;
                danceIframe.contentWindow.dispatchEvent(new CustomEvent('anyheroespro:shared-state-updated', { detail: payload }));
            }
        } catch (_) {}

        updateHeaderBadges(snapshot);
    }

    function updateHeaderBadges(snapshot) {
        try {
            var syncBadge = document.getElementById('anyheroesproChatHeaderSyncBadge');
            if (syncBadge && snapshot && snapshot.activeSequence) {
                var chatLen = snapshot.chatCaptions ? snapshot.chatCaptions.length : 0;
                var capLen = chatLen > 0 ? chatLen : (snapshot.captions ? snapshot.captions.length : 0);
                var engTag = snapshot.chatCaptionEngine ? (' [' + snapshot.chatCaptionEngine + ']') : '';
                var rev = snapshot.montageRevision || 0;
                var seqLabel = snapshot.activeSequence.name || 'No Sequence';
                syncBadge.textContent = '🎬 ' + seqLabel + ' · ' + capLen + ' كابشن' + engTag + ' (Rev ' + rev + ')';
            }
            var permBtn = document.getElementById('anyheroesproFullEditAccessBtn');
            if (permBtn) {
                var on = Boolean(_store.permissions.fullEditingAccess);
                permBtn.textContent = on ? '🛡️ Full Editing Access: مفعل' : '🔒 Read-Only Mode (معاينة فقط)';
                permBtn.style.background = on ? 'rgba(16, 185, 129, 0.24)' : 'rgba(239, 68, 68, 0.24)';
                permBtn.style.borderColor = on ? 'rgba(16, 185, 129, 0.6)' : 'rgba(239, 68, 68, 0.6)';
            }
            var creditBtn = document.getElementById('anyheroesproPaidCreditsBtn');
            if (creditBtn) {
                var cOn = Boolean(_store.permissions.allowPaidExternalCredits);
                creditBtn.textContent = cOn ? '💳 Paid Credits: مسموح' : '🛡️ Paid Credits: مقفل (Vertex مجاني)';
                creditBtn.style.background = cOn ? 'rgba(245, 158, 11, 0.24)' : 'rgba(59, 130, 246, 0.2)';
                creditBtn.style.borderColor = cOn ? 'rgba(245, 158, 11, 0.55)' : 'rgba(59, 130, 246, 0.45)';
            }
        } catch (_) {}
    }

    function syncCaptionsToExternalTabs(bucket, options) {
        options = options || {};
        var caps = bucket.captions || [];
        var rawWords = bucket.rawWords || [];
        var tb = options.timebase || bucket.timebase || 'timeline';
        var srcTag = options.source || bucket.captionSource || 'AnyheroesproSharedState';
        bucket.timebase = tb;
        bucket.captionSource = srcTag;

        // 1. Update global _anyheroesproSessionCache ONLY for genuine source-timebase captions (NEVER overwrite with anyheroespro Chat or post-montage timeline captions!)
        var srcLower = String(srcTag || '').toLowerCase();
        var isChatOrigin = (srcLower.indexOf('anyheroespro_chat') !== -1 || srcLower.indexOf('chat_montage') !== -1 || srcLower.indexOf('realignchat') !== -1);
        var isTimelineOrChatSource = Boolean(
            isChatOrigin ||
            options.isPostMontage ||
            tb === 'timeline' ||
            srcTag === 'superAnyheroesproMontage' ||
            srcLower.indexOf('realign') === 0
        );
        var cacheObj = {
            sequenceId: bucket.sequenceId,
            sequenceName: bucket.sequenceName,
            captions: caps.map(function (c) { return Object.assign({}, c); }),
            rawWords: rawWords.slice(),
            montageRevision: bucket.montageRevision,
            timebase: tb,
            timestamp: Date.now(),
            source: srcTag
        };
        if (!isTimelineOrChatSource) {
            window._anyheroesproSessionCache = cacheObj;
        }

        // 2. Sync #tabAI (#srtOutput) without triggering circular manualEdited loop (skip anyheroespro Chat scoped updates)
        try {
            var srtEl = document.getElementById('srtOutput');
            if (srtEl && options.source !== 'srtOutputManual' && !isChatOrigin) {
                var srtText = '';
                if (typeof window.generateSRT === 'function' && caps.length > 0) {
                    srtText = window.generateSRT(caps, {
                        highlightColor: '#FD7D00',
                        textColor: '#FFFFFF',
                        smartRules: true
                    });
                } else if (caps.length > 0) {
                    srtText = caps.map(function (c, idx) {
                        return (idx + 1) + '\n' + formatSRTTime(c.start) + ' --> ' + formatSRTTime(c.end) + '\n' + c.text + '\n';
                    }).join('\n');
                }
                window.__anyheroesproSuppressSrtInputHook = true;
                srtEl.value = srtText;
                setTimeout(function () { window.__anyheroesproSuppressSrtInputHook = false; }, 50);
            }
        } catch (_) {}

        // 3A. Record & push latest final caption feed FIRST (so Add Captions & anyheroespro Dance read the fresh revision immediately!)
        recordLatestFinalCaptionFeed(caps, rawWords, {
            source: srcTag,
            isPostMontage: Boolean(options.isPostMontage || srcTag === 'superAnyheroesproMontage' || srcTag === 'realignCaptionsToMontage' || srcTag === 'anyheroespro_chat_fal_montage'),
            sequenceId: bucket.sequenceId,
            sequenceName: bucket.sequenceName
        });

        // 3B. Sync #tabAddCaptions (window.g_captions_styled + full Option 5 chunking/render)
        try {
            if (options.source !== 'tabAddCaptions' && options.source !== 'addCaptionsTab') {
                if (typeof window.initAddCaptionsFromAnyheroespro === 'function') {
                    window.initAddCaptionsFromAnyheroespro(true);
                } else if (window.g_captions_styled) {
                    var styledChunks = caps.map(function (c) {
                        var cWords = (Array.isArray(c.words) && c.words.length > 0)
                            ? c.words.map(function (w) {
                                return {
                                    text: w.text || w.word,
                                    start: Number(w.start),
                                    end: Number(w.end),
                                    important: Boolean(w.important || c.important),
                                    isImportant: Boolean(w.important || c.important)
                                };
                            })
                            : [{
                                text: c.text,
                                start: Number(c.start),
                                end: Number(c.end),
                                important: Boolean(c.important),
                                isImportant: Boolean(c.important)
                            }];
                        return {
                            uid: c.uid,
                            text: c.text,
                            start: Number(c.start),
                            end: Number(c.end),
                            important: Boolean(c.important),
                            manualEdited: Boolean(c.manualEdited),
                            words: cWords
                        };
                    });
                    window.g_captions_styled.editedCaptions = { chunks: styledChunks };
                    window.g_captions_styled.originalCaptions = JSON.parse(JSON.stringify({ chunks: styledChunks }));
                }
            }
        } catch (_) {}

        // 4. Sync anyheroespro Chat RAG / Transcript store asynchronously if loaded
        if (options.syncAnyheroesproChat !== false && caps.length > 0) {
            try {
                var iframe = document.getElementById('iframeAnyheroesproChat');
                if (iframe && iframe.contentWindow && typeof iframe.contentWindow.syncTranscriptFromAnyheroesproAI === 'function') {
                    iframe.contentWindow.syncTranscriptFromAnyheroesproAI(cacheObj, {
                        sequenceName: bucket.sequenceName,
                        sequenceId: bucket.sequenceId,
                        timebase: bucket.timebase || 'timeline',
                        source: bucket.captionSource || 'AnyheroesproSharedState'
                    }).catch(function () {});
                }
            } catch (_) {}
        }
    }

    var api = {
        STATUS: STATUS_TAXONOMY,

        getPermissions: function () {
            return Object.assign({}, _store.permissions);
        },

        setPermissions: function (patch) {
            _store.permissions = Object.assign({}, _store.permissions, patch || {}, {
                projectScopeOnly: true // Hard invariant: never disable project-scope sandboxing
            });
            savePermissions(_store.permissions);
            emitUpdate('permissions_changed', _store.permissions);
            return this.getPermissions();
        },

        toggleFullEditingAccess: function () {
            return this.setPermissions({ fullEditingAccess: !_store.permissions.fullEditingAccess });
        },

        togglePaidExternalCredits: function () {
            return this.setPermissions({ allowPaidExternalCredits: !_store.permissions.allowPaidExternalCredits });
        },

        subscribe: function (fn) {
            if (typeof fn === 'function') _store.listeners.push(fn);
            return function () {
                var idx = _store.listeners.indexOf(fn);
                if (idx >= 0) _store.listeners.splice(idx, 1);
            };
        },

        refreshFromPremiere: async function (expectedSequenceId) {
            var arg = expectedSequenceId ? JSON.stringify(String(expectedSequenceId)) : '""';
            var raw = await evalExtendScriptAsync('anyheroesproGetDetailedSequenceState(' + arg + ')');
            var parsed = null;
            try { parsed = JSON.parse(raw || '{}'); } catch (_) { parsed = null; }

            if (!parsed || !parsed.success || parsed.error) {
                if (parsed && (parsed.code === 'SEQUENCE_CHANGED_ABORT' || parsed.error === 'SEQUENCE_CHANGED_ABORT')) {
                    var err = new Error(parsed.error || parsed.message || 'Active sequence changed during execution');
                    err.code = 'SEQUENCE_CHANGED_ABORT';
                    err.details = parsed;
                    throw err;
                }
                return parsed || { success: false, error: 'EXTENDSCRIPT_EMPTY_RESPONSE', raw: raw };
            }

            // Normalize nested { project, sequence, timeMapping } shape onto top-level fields as well
            var projObj = parsed.project || {};
            var seqObj = parsed.sequence || parsed;
            parsed.projectName = projObj.name || parsed.projectName || '';
            parsed.projectPath = projObj.path || parsed.projectPath || '';
            parsed.sequences = Array.isArray(projObj.sequences) ? projObj.sequences : (Array.isArray(parsed.sequences) ? parsed.sequences : []);
            parsed.sequenceId = String(seqObj.sequenceId || parsed.sequenceId || '');
            parsed.sequenceName = String(seqObj.name || seqObj.sequenceName || parsed.sequenceName || '');
            parsed.width = Number(seqObj.width || parsed.width) || 1920;
            parsed.height = Number(seqObj.height || parsed.height) || 1080;
            parsed.fps = Number(seqObj.fps || parsed.fps) || 30;
            parsed.timebaseTicks = String(seqObj.timebaseTicks || parsed.timebaseTicks || '8467200000');
            parsed.rawTimebaseTicks = String(seqObj.rawTimebaseTicks || parsed.rawTimebaseTicks || parsed.timebaseTicks);
            parsed.zeroPointSec = Number(seqObj.zeroPointSec || parsed.zeroPointSec) || 0;
            parsed.playheadSec = Number(seqObj.playheadSec || parsed.playheadSec) || 0;
            parsed.durationSec = Number(seqObj.durationSec || parsed.durationSec) || 0;
            parsed.videoTracksCount = Number(seqObj.videoTracksCount || parsed.videoTracksCount) || 0;
            parsed.audioTracksCount = Number(seqObj.audioTracksCount || parsed.audioTracksCount) || 0;
            parsed.captionTracksCount = Number(seqObj.captionTracksCount || parsed.captionTracksCount) || 0;
            parsed.captionItemsCount = Number(seqObj.captionItemsCount || parsed.captionItemsCount) || 0;
            parsed.graphicCaptionItemsCount = Number(seqObj.graphicCaptionItemsCount || parsed.graphicCaptionItemsCount) || 0;
            parsed.videoClips = Array.isArray(seqObj.videoClips) ? seqObj.videoClips : (Array.isArray(parsed.videoClips) ? parsed.videoClips : []);
            parsed.audioClips = Array.isArray(seqObj.audioClips) ? seqObj.audioClips : (Array.isArray(parsed.audioClips) ? parsed.audioClips : []);

            var prevSeqId = _store.activeSequence && _store.activeSequence.sequenceId;

            _store.project = {
                name: parsed.projectName || '',
                path: parsed.projectPath || '',
                sequences: Array.isArray(parsed.sequences) ? parsed.sequences : []
            };

            _store.activeSequence = {
                sequenceId: parsed.sequenceId,
                name: parsed.sequenceName,
                width: Number(parsed.width) || 1920,
                height: Number(parsed.height) || 1080,
                fps: Number(parsed.fps) || 30,
                timebaseTicks: String(parsed.timebaseTicks || '8467200000'),
                rawTimebaseTicks: String(parsed.rawTimebaseTicks || parsed.timebaseTicks || '8467200000'),
                zeroPointSec: Number(parsed.zeroPointSec) || 0,
                playheadSec: Number(parsed.playheadSec) || 0,
                durationSec: Number(parsed.durationSec) || 0,
                videoTracksCount: Number(parsed.videoTracksCount) || 0,
                audioTracksCount: Number(parsed.audioTracksCount) || 0,
                captionTracksCount: Number(parsed.captionTracksCount) || 0,
                graphicCaptionItemsCount: Number(parsed.graphicCaptionItemsCount) || 0,
                videoClips: Array.isArray(parsed.videoClips) ? parsed.videoClips : [],
                audioClips: Array.isArray(parsed.audioClips) ? parsed.audioClips : [],
                lastUpdatedAt: Date.now()
            };

            _store.selectedClips = _store.activeSequence.videoClips.filter(function (c) { return Boolean(c.selected); });
            _store.timeMapping = Array.isArray(parsed.timeMapping) ? parsed.timeMapping : [];

            var bucket = ensureSequenceBucket(
                _store.activeSequence.sequenceId,
                _store.activeSequence.name,
                _store.timeMapping
            );

            // Adopt unassigned session captions on first sequence bind so they are never wiped!
            if (
                bucket.captions.length === 0 &&
                window._anyheroesproSessionCache &&
                Array.isArray(window._anyheroesproSessionCache.captions) &&
                window._anyheroesproSessionCache.captions.length > 0 &&
                (!window._anyheroesproSessionCache.sequenceId || window._anyheroesproSessionCache.sequenceId === 'unassigned' || window._anyheroesproSessionCache.sequenceId === _store.activeSequence.sequenceId || !prevSeqId)
            ) {
                var adoptedCaps = window._anyheroesproSessionCache.captions.map(function (c, i) {
                    return normalizeCaptionItem(c, i, _store.timeMapping, bucket.montageRevision);
                }).filter(function (c) { return c.text.length > 0; });
                bucket.captions = adoptedCaps;
                bucket.rawWords = Array.isArray(window._anyheroesproSessionCache.rawWords) ? window._anyheroesproSessionCache.rawWords.slice() : [];
                bucket.timebase = window._anyheroesproSessionCache.timebase || 'timeline';
                bucket.captionSource = window._anyheroesproSessionCache.source || 'tabAI';
                window._anyheroesproSessionCache.sequenceId = bucket.sequenceId;
                window._anyheroesproSessionCache.sequenceName = bucket.sequenceName;
            }

            // CRITICAL FIX FOR STALE SEQUENCE CAPTIONS:
            // When switching to a different active sequence, swap global _anyheroesproSessionCache
            // to the new sequence's bucket (unless we just cloned a Super anyheroespro sequence and are about to resync captions).
            if (prevSeqId && prevSeqId !== _store.activeSequence.sequenceId) {
                if (bucket.captions.length > 0) {
                    window._anyheroesproSessionCache = {
                        sequenceId: bucket.sequenceId,
                        sequenceName: bucket.sequenceName,
                        captions: bucket.captions.slice(),
                        rawWords: bucket.rawWords.slice(),
                        montageRevision: bucket.montageRevision,
                        timebase: bucket.timebase || 'timeline',
                        timestamp: Date.now(),
                        source: bucket.captionSource || 'sequenceSwitch'
                    };
                } else if (!(_store.activeSequence.name && _store.activeSequence.name.indexOf('_SUPER_ANYHEROESPRO_') !== -1)) {
                    window._anyheroesproSessionCache = null;
                }
                emitUpdate('sequence_switched', {
                    previousSequenceId: prevSeqId || null,
                    activeSequenceId: _store.activeSequence.sequenceId,
                    sequenceName: _store.activeSequence.name
                });
            } else {
                emitUpdate('premiere_refreshed', { sequenceId: _store.activeSequence.sequenceId });
            }

            return parsed;
        },

        getSnapshot: function () {
            var bucket = getActiveBucket();
            return {
                project: _store.project,
                activeSequence: _store.activeSequence,
                selectedClips: _store.selectedClips,
                timeMapping: _store.timeMapping,
                sequenceId: bucket.sequenceId,
                sequenceName: bucket.sequenceName,
                captions: bucket.captions,
                droppedCaptions: bucket.droppedCaptions,
                rawWords: bucket.rawWords,
                timebase: bucket.timebase || 'timeline',
                captionSource: bucket.captionSource || 'tabAI',
                chatCaptions: bucket.chatCaptions || [],
                chatDroppedCaptions: bucket.chatDroppedCaptions || [],
                chatRawWords: bucket.chatRawWords || [],
                chatCaptionEngine: bucket.chatCaptionEngine || null,
                montageRevision: bucket.montageRevision,
                editHistory: bucket.editHistory,
                analysisResults: bucket.analysisResults,
                studioAssets: _store.studioAssets,
                permissions: this.getPermissions(),
                currentLockOwner: _store.currentLockOwner
            };
        },

        hasChatCaptions: function (seqId) {
            var bucket = seqId ? ensureSequenceBucket(seqId, '', _store.timeMapping) : getActiveBucket();
            return Array.isArray(bucket.chatCaptions) && bucket.chatCaptions.length > 0;
        },

        getChatCaptions: function (seqId) {
            var bucket = seqId ? ensureSequenceBucket(seqId, '', _store.timeMapping) : getActiveBucket();
            return Array.isArray(bucket.chatCaptions) ? bucket.chatCaptions : [];
        },

        getLatestFinalCaptions: function () {
            if (_store.latestFinalCaptionFeed && Array.isArray(_store.latestFinalCaptionFeed.captions) && _store.latestFinalCaptionFeed.captions.length > 0) {
                return _store.latestFinalCaptionFeed;
            }
            var rootSt = (typeof window !== 'undefined' && window._state) ? window._state : null;
            var bucket = getActiveBucket();
            if (rootSt && rootSt.superAnyheroesproFinalCaptionsReady && Array.isArray(rootSt.superAnyheroesproReorderedCaptions) && rootSt.superAnyheroesproReorderedCaptions.length > 0) {
                return recordLatestFinalCaptionFeed(rootSt.superAnyheroesproReorderedCaptions, (rootSt.sessionSuperAnyheroesproCache && rootSt.sessionSuperAnyheroesproCache.rawWords) || bucket.rawWords, {
                    source: 'superAnyheroesproMontage',
                    isPostMontage: true,
                    sequenceId: bucket.sequenceId,
                    sequenceName: bucket.sequenceName
                });
            }
            if (Array.isArray(bucket.chatCaptions) && bucket.chatCaptions.length > 0) {
                return recordLatestFinalCaptionFeed(bucket.chatCaptions, bucket.chatRawWords, {
                    source: 'anyheroespro_chat',
                    isPostMontage: (bucket.montageRevision || 0) > 0,
                    sequenceId: bucket.sequenceId,
                    sequenceName: bucket.sequenceName
                });
            }
            if (Array.isArray(bucket.captions) && bucket.captions.length > 0) {
                return recordLatestFinalCaptionFeed(bucket.captions, bucket.rawWords, {
                    source: bucket.captionSource || 'super_intelligence',
                    isPostMontage: bucket.captionSource === 'superAnyheroesproMontage',
                    sequenceId: bucket.sequenceId,
                    sequenceName: bucket.sequenceName
                });
            }
            if (rootSt && Array.isArray(rootSt.currentCaptions) && rootSt.currentCaptions.length > 0) {
                return recordLatestFinalCaptionFeed(rootSt.currentCaptions, (rootSt.sessionSuperAnyheroesproCache && rootSt.sessionSuperAnyheroesproCache.rawWords) || [], {
                    source: 'super_intelligence',
                    isPostMontage: false,
                    sequenceId: bucket.sequenceId,
                    sequenceName: bucket.sequenceName
                });
            }
            return null;
        },

        buildAnyheroesproDanceTranscript: function (feed) {
            return buildAnyheroesproDanceTranscriptPayload(feed || this.getLatestFinalCaptions());
        },

        pushCaptionsToAnyheroesproDance: function (feed) {
            return pushCaptionFeedToAnyheroesproDance(feed !== undefined ? feed : this.getLatestFinalCaptions());
        },

        /**
         * Stores captions scoped EXCLUSIVELY to `anyheroespro Chat` (`bucket.chatCaptions`).
         * Does NOT overwrite `bucket.captions`, `window._anyheroesproSessionCache`, `#srtOutput`,
         * or `_state.sessionSuperAnyheroesproCache` so `#tabSuperAnyheroespro` keeps using Super Intelligence!
         */
        setChatCaptions: function (rawCaptions, options) {
            options = options || {};
            var targetSeqId = options.sequenceId || (_store.activeSequence && _store.activeSequence.sequenceId) || 'unassigned';
            var targetSeqName = options.sequenceName || (_store.activeSequence && _store.activeSequence.name) || '';
            var mapping = options.timeMapping || _store.timeMapping || [];
            var bucket = ensureSequenceBucket(targetSeqId, targetSeqName, mapping);

            if (Array.isArray(options.rawWords) && options.rawWords.length > 0) {
                bucket.chatRawWords = options.rawWords.map(function (w) {
                    var ws = Number(w.start) || 0;
                    var we = Math.max(ws + 0.04, Number(w.end) || (ws + 0.25));
                    var sm = mapTimelineToSource(ws, mapping);
                    var em = mapTimelineToSource(we, mapping);
                    return Object.assign({}, w, {
                        text: String(w.text || w.word || '').trim(),
                        word: String(w.word || w.text || '').trim(),
                        start: Number(ws.toFixed(3)),
                        end: Number(we.toFixed(3)),
                        sourceStart: Number.isFinite(Number(w.sourceStart)) ? Number(w.sourceStart) : sm.sourceTime,
                        sourceEnd: Number.isFinite(Number(w.sourceEnd)) ? Number(w.sourceEnd) : em.sourceTime
                    });
                });
            }

            var prevByUid = {};
            for (var p = 0; p < (bucket.chatCaptions || []).length; p++) {
                var pc = bucket.chatCaptions[p];
                if (pc && pc.uid) prevByUid[pc.uid] = pc;
            }

            var normalized = (Array.isArray(rawCaptions) ? rawCaptions : []).map(function (c, i) {
                var item = normalizeCaptionItem(c, i, mapping, bucket.montageRevision);
                if (prevByUid[item.uid] && prevByUid[item.uid].manualEdited && !options.overwriteManualEdits) {
                    item.text = prevByUid[item.uid].text;
                    item.style = prevByUid[item.uid].style;
                    item.important = prevByUid[item.uid].important;
                    item.manualEdited = true;
                }
                return item;
            }).filter(function (c) { return c.text.length > 0; });

            bucket.chatCaptions = normalized;
            bucket.chatCaptionEngine = options.engine || bucket.chatCaptionEngine || 'super_intelligence';

            // Sync ONLY to anyheroespro Chat iframe (never to Super anyheroespro / #tabAI caches)
            try {
                var iframe = document.getElementById('iframeAnyheroesproChat');
                if (iframe && iframe.contentWindow && typeof iframe.contentWindow.syncTranscriptFromAnyheroesproAI === 'function') {
                    var srtBody = normalized.map(function (c, idx) {
                        return (idx + 1) + '\n' + formatSRTTime(c.start) + ' --> ' + formatSRTTime(c.end) + '\n' + c.text;
                    }).join('\n\n');
                    iframe.contentWindow.syncTranscriptFromAnyheroesproAI({
                        sequenceId: bucket.sequenceId,
                        sequenceName: bucket.sequenceName,
                        captions: normalized,
                        srt: srtBody,
                        engine: bucket.chatCaptionEngine,
                        chatScopedOnly: true
                    });
                }
            } catch (_) {}

            emitUpdate('chat_captions_set', {
                sequenceId: bucket.sequenceId,
                count: normalized.length,
                engine: bucket.chatCaptionEngine,
                source: options.source || 'anyheroespro_chat'
            });
            recordLatestFinalCaptionFeed(normalized, bucket.chatRawWords, {
                source: options.source || 'anyheroespro_chat',
                isPostMontage: Boolean(options.isPostMontage),
                sequenceId: bucket.sequenceId,
                sequenceName: bucket.sequenceName
            });
            return normalized;
        },

        updateChatCaption: function (captionIdOrUid, patch) {
            var bucket = getActiveBucket();
            var updated = null;
            bucket.chatCaptions = (bucket.chatCaptions || []).map(function (cap) {
                if (cap.id === captionIdOrUid || cap.uid === captionIdOrUid) {
                    var nextText = patch.text !== undefined ? String(patch.text).trim() : cap.text;
                    var ld = detectLangAndDir(nextText);
                    updated = Object.assign({}, cap, patch, {
                        text: nextText,
                        lang: patch.lang || ld.lang,
                        dir: patch.dir || ld.dir,
                        style: patch.style ? Object.assign({}, cap.style, patch.style) : cap.style,
                        manualEdited: patch.manualEdited !== undefined ? Boolean(patch.manualEdited) : true
                    });
                    return updated;
                }
                return cap;
            });
            if (updated) {
                recordLatestFinalCaptionFeed(bucket.chatCaptions, bucket.chatRawWords, {
                    source: 'anyheroespro_chat_edit',
                    sequenceId: bucket.sequenceId,
                    sequenceName: bucket.sequenceName
                });
                emitUpdate('chat_caption_updated', { caption: updated });
            }
            return updated;
        },

        realignChatCaptionsToMontage: function (newTimeMapping) {
            var bucket = getActiveBucket();
            var savedMainCaps = bucket.captions;
            var savedMainDropped = bucket.droppedCaptions;
            var chatCaps = Array.isArray(bucket.chatCaptions) ? bucket.chatCaptions : [];
            if (chatCaps.length === 0) {
                return {
                    captions: [],
                    droppedCaptions: [],
                    alignedCount: 0,
                    droppedCount: 0,
                    splitCount: 0,
                    repeatedCount: 0,
                    needsReviewCount: 0,
                    montageRevision: bucket.montageRevision || 0
                };
            }
            // Temporarily compute alignment using the exact core engine without syncing to Super anyheroespro/AI tabs
            var mapping = Array.isArray(newTimeMapping) ? newTimeMapping : _store.timeMapping;
            bucket.montageRevision = (bucket.montageRevision || 0) + 1;
            var aligned = [];
            var dropped = [];
            var splitCount = 0;
            var repeatedCount = 0;
            var needsReviewCount = 0;
            var normPath = function (p) { return String(p || '').replace(/\\/g, '/').toLowerCase().trim(); };

            for (var cIdx = 0; cIdx < chatCaps.length; cIdx++) {
                var cap = chatCaps[cIdx];
                var cSrcStart = Number(cap.sourceStart);
                var cSrcEnd = Number(cap.sourceEnd);
                if (!Number.isFinite(cSrcStart) || !Number.isFinite(cSrcEnd) || cSrcEnd <= cSrcStart) {
                    cSrcStart = Number(cap.start) || 0;
                    cSrcEnd = Math.max(cSrcStart + 0.05, Number(cap.end) || (cSrcStart + 0.35));
                }
                var capPath = normPath(cap.mediaPath);
                var matchesForCap = 0;
                for (var sIdx = 0; sIdx < mapping.length; sIdx++) {
                    var seg = mapping[sIdx];
                    var segPath = normPath(seg.mediaPath);
                    var sameSource = (!capPath || !segPath) || (capPath === segPath) ||
                        (cap.projectItemNodeId && seg.projectItemNodeId && cap.projectItemNodeId === seg.projectItemNodeId);
                    if (!sameSource) continue;
                    var ovStart = Math.max(cSrcStart, Number(seg.sourceStart));
                    var ovEnd = Math.min(cSrcEnd, Number(seg.sourceEnd));
                    if ((ovEnd - ovStart) < 0.035) continue;
                    matchesForCap++;
                    if (matchesForCap > 1) repeatedCount++;
                    var spd = Number(seg.speed) > 0 ? Number(seg.speed) : 1;
                    var newTlStart = Number(seg.timelineStart) + (ovStart - Number(seg.sourceStart)) / spd;
                    var newTlEnd = Number(seg.timelineStart) + (ovEnd - Number(seg.sourceStart)) / spd;
                    if (newTlEnd - newTlStart < 0.08) newTlEnd = newTlStart + 0.08;
                    var wasSliced = (ovStart > cSrcStart + 0.045) || (ovEnd < cSrcEnd - 0.045);
                    if (wasSliced && cap.manualEdited) needsReviewCount++;
                    aligned.push(Object.assign({}, cap, {
                        uid: matchesForCap === 1 ? cap.uid : (cap.uid + '_rep' + matchesForCap),
                        clipId: seg.clipId || cap.clipId,
                        projectItemNodeId: seg.projectItemNodeId || cap.projectItemNodeId,
                        mediaPath: seg.mediaPath || cap.mediaPath,
                        sourceStart: Number(ovStart.toFixed(4)),
                        sourceEnd: Number(ovEnd.toFixed(4)),
                        start: Number(newTlStart.toFixed(3)),
                        end: Number(newTlEnd.toFixed(3)),
                        reviewStatus: (wasSliced && cap.manualEdited) ? 'needs_review' : 'verified',
                        montageRevision: bucket.montageRevision
                    }));
                }
                if (matchesForCap === 0) {
                    dropped.push(Object.assign({}, cap, { reviewStatus: 'dropped', montageRevision: bucket.montageRevision }));
                }
            }
            aligned.sort(function (a, b) { return a.start - b.start; });
            for (var k = 0; k < aligned.length; k++) aligned[k].id = k + 1;

            bucket.chatCaptions = aligned;
            bucket.chatDroppedCaptions = dropped;
            bucket.captions = savedMainCaps;
            bucket.droppedCaptions = savedMainDropped;
            bucket.lastTimeMapping = JSON.parse(JSON.stringify(mapping));
            _store.timeMapping = mapping;

            recordLatestFinalCaptionFeed(aligned, bucket.chatRawWords, {
                source: 'realignChatCaptionsToMontage',
                isPostMontage: true,
                sequenceId: bucket.sequenceId,
                sequenceName: bucket.sequenceName
            });
            emitUpdate('chat_captions_realigned', {
                sequenceId: bucket.sequenceId,
                engine: bucket.chatCaptionEngine,
                alignedCount: aligned.length,
                droppedCount: dropped.length
            });
            return {
                captions: aligned,
                droppedCaptions: dropped,
                alignedCount: aligned.length,
                droppedCount: dropped.length,
                splitCount: splitCount,
                repeatedCount: repeatedCount,
                needsReviewCount: needsReviewCount,
                montageRevision: bucket.montageRevision
            };
        },

        setCaptions: function (rawCaptions, options) {
            options = options || {};
            var targetSeqId = options.sequenceId || (_store.activeSequence && _store.activeSequence.sequenceId) || 'unassigned';
            var targetSeqName = options.sequenceName || (_store.activeSequence && _store.activeSequence.name) || '';
            var mapping = options.timeMapping || _store.timeMapping || [];
            var bucket = ensureSequenceBucket(targetSeqId, targetSeqName, mapping);

            if (Array.isArray(options.rawWords) && options.rawWords.length > 0) {
                bucket.rawWords = options.rawWords.map(function (w) {
                    var ws = Number(w.start) || 0;
                    var we = Math.max(ws + 0.04, Number(w.end) || (ws + 0.25));
                    var sm = mapTimelineToSource(ws, mapping);
                    var em = mapTimelineToSource(we, mapping);
                    return Object.assign({}, w, {
                        text: String(w.text || w.word || '').trim(),
                        word: String(w.word || w.text || '').trim(),
                        start: Number(ws.toFixed(3)),
                        end: Number(we.toFixed(3)),
                        sourceStart: Number.isFinite(Number(w.sourceStart)) ? Number(w.sourceStart) : sm.sourceTime,
                        sourceEnd: Number.isFinite(Number(w.sourceEnd)) ? Number(w.sourceEnd) : em.sourceTime
                    });
                });
            }

            // Preserve manualEdited flags from existing captions matched by uid or overlapping source window
            var prevByUid = {};
            for (var p = 0; p < bucket.captions.length; p++) {
                var pc = bucket.captions[p];
                if (pc && pc.uid) prevByUid[pc.uid] = pc;
            }

            var normalized = (Array.isArray(rawCaptions) ? rawCaptions : []).map(function (c, i) {
                var item = normalizeCaptionItem(c, i, mapping, bucket.montageRevision);
                if (prevByUid[item.uid] && prevByUid[item.uid].manualEdited && !options.overwriteManualEdits) {
                    item.text = prevByUid[item.uid].text;
                    item.style = prevByUid[item.uid].style;
                    item.important = prevByUid[item.uid].important;
                    item.manualEdited = true;
                }
                return item;
            }).filter(function (c) { return c.text.length > 0; });

            bucket.captions = normalized;
            syncCaptionsToExternalTabs(bucket, options);
            emitUpdate('captions_set', {
                sequenceId: bucket.sequenceId,
                count: normalized.length,
                source: options.source || 'api'
            });
            return normalized;
        },

        updateCaption: function (captionIdOrUid, patch) {
            var bucket = getActiveBucket();
            var updated = null;
            bucket.captions = bucket.captions.map(function (cap) {
                if (cap.id === captionIdOrUid || cap.uid === captionIdOrUid) {
                    var nextText = patch.text !== undefined ? String(patch.text).trim() : cap.text;
                    var ld = detectLangAndDir(nextText);
                    updated = Object.assign({}, cap, patch, {
                        text: nextText,
                        lang: patch.lang || ld.lang,
                        dir: patch.dir || ld.dir,
                        style: patch.style ? Object.assign({}, cap.style, patch.style) : cap.style,
                        manualEdited: patch.manualEdited !== undefined ? Boolean(patch.manualEdited) : true
                    });
                    return updated;
                }
                return cap;
            });
            if (updated) {
                syncCaptionsToExternalTabs(bucket, { source: 'updateCaption' });
                emitUpdate('caption_updated', { caption: updated });
            }
            return updated;
        },

        /**
         * Recompute every caption's timeline start/end from its anchored [sourceStart, sourceEnd]
         * against the post-montage `newTimeMapping` (cuts, deletes, reorders, repeated clips, speed changes).
         */
        realignCaptionsToMontage: function (newTimeMapping, options) {
            options = options || {};
            var bucket = getActiveBucket();
            var mapping = Array.isArray(newTimeMapping) ? newTimeMapping : _store.timeMapping;
            bucket.montageRevision = (bucket.montageRevision || 0) + 1;

            if (!Array.isArray(mapping) || mapping.length === 0 || bucket.captions.length === 0) {
                bucket.lastTimeMapping = Array.isArray(mapping) ? JSON.parse(JSON.stringify(mapping)) : [];
                return {
                    captions: bucket.captions,
                    alignedCount: bucket.captions.length,
                    droppedCount: 0,
                    splitCount: 0,
                    repeatedCount: 0,
                    needsReviewCount: 0,
                    montageRevision: bucket.montageRevision
                };
            }

            var aligned = [];
            var dropped = [];
            var splitCount = 0;
            var repeatedCount = 0;
            var needsReviewCount = 0;

            var normPath = function (p) {
                return String(p || '').replace(/\\/g, '/').toLowerCase().trim();
            };

            for (var cIdx = 0; cIdx < bucket.captions.length; cIdx++) {
                var cap = bucket.captions[cIdx];
                var cSrcStart = Number(cap.sourceStart);
                var cSrcEnd = Number(cap.sourceEnd);
                if (!Number.isFinite(cSrcStart) || !Number.isFinite(cSrcEnd) || cSrcEnd <= cSrcStart) {
                    cSrcStart = Number(cap.start) || 0;
                    cSrcEnd = Math.max(cSrcStart + 0.05, Number(cap.end) || (cSrcStart + 0.35));
                }

                var capPath = normPath(cap.mediaPath);
                var matchesForCap = 0;

                for (var sIdx = 0; sIdx < mapping.length; sIdx++) {
                    var seg = mapping[sIdx];
                    var segPath = normPath(seg.mediaPath);
                    var sameSource = (!capPath || !segPath) ||
                        (capPath === segPath) ||
                        (cap.projectItemNodeId && seg.projectItemNodeId && cap.projectItemNodeId === seg.projectItemNodeId);
                    if (!sameSource) continue;

                    var ovStart = Math.max(cSrcStart, Number(seg.sourceStart));
                    var ovEnd = Math.min(cSrcEnd, Number(seg.sourceEnd));
                    if ((ovEnd - ovStart) < 0.035) continue;

                    matchesForCap++;
                    if (matchesForCap > 1) repeatedCount++;

                    var spd = Number(seg.speed) > 0 ? Number(seg.speed) : 1;
                    var newTlStart = Number(seg.timelineStart) + (ovStart - Number(seg.sourceStart)) / spd;
                    var newTlEnd = Number(seg.timelineStart) + (ovEnd - Number(seg.sourceStart)) / spd;
                    if (newTlEnd - newTlStart < 0.08) newTlEnd = newTlStart + 0.08;

                    var wasSliced = (ovStart > cSrcStart + 0.045) || (ovEnd < cSrcEnd - 0.045);
                    var nextText = cap.text;
                    var nextWords = [];
                    var reviewStatus = 'verified';

                    if (Array.isArray(cap.words) && cap.words.length > 0) {
                        var survivingWords = cap.words.filter(function (w) {
                            var wMid = (Number(w.sourceStart) + Number(w.sourceEnd)) * 0.5;
                            return wMid >= (ovStart - 0.03) && wMid <= (ovEnd + 0.03);
                        }).map(function (w) {
                            var wOvS = Math.max(ovStart, Number(w.sourceStart));
                            var wOvE = Math.min(ovEnd, Math.max(wOvS + 0.03, Number(w.sourceEnd)));
                            return Object.assign({}, w, {
                                start: Number((Number(seg.timelineStart) + (wOvS - Number(seg.sourceStart)) / spd).toFixed(3)),
                                end: Number((Number(seg.timelineStart) + (wOvE - Number(seg.sourceStart)) / spd).toFixed(3))
                            });
                        });

                        if (wasSliced) {
                            if (cap.manualEdited) {
                                // Preserve manualEdited text strictly; flag boundary for human check
                                reviewStatus = 'needs_review';
                                needsReviewCount++;
                                nextWords = survivingWords;
                            } else if (survivingWords.length > 0 && survivingWords.length < cap.words.length) {
                                nextText = survivingWords.map(function (sw) { return sw.text || sw.word; }).join(' ');
                                nextWords = survivingWords;
                                splitCount++;
                            } else if (survivingWords.length === 0) {
                                reviewStatus = 'needs_review';
                                needsReviewCount++;
                            } else {
                                nextWords = survivingWords;
                            }
                        } else {
                            nextWords = survivingWords.length > 0 ? survivingWords : cap.words;
                        }
                    } else if (wasSliced) {
                        reviewStatus = 'needs_review';
                        needsReviewCount++;
                    }

                    aligned.push(Object.assign({}, cap, {
                        uid: matchesForCap === 1 ? cap.uid : (cap.uid + '_rep' + matchesForCap),
                        text: nextText,
                        words: nextWords,
                        clipId: seg.clipId || cap.clipId,
                        projectItemNodeId: seg.projectItemNodeId || cap.projectItemNodeId,
                        mediaPath: seg.mediaPath || cap.mediaPath,
                        sourceStart: Number(ovStart.toFixed(4)),
                        sourceEnd: Number(ovEnd.toFixed(4)),
                        start: Number(newTlStart.toFixed(3)),
                        end: Number(newTlEnd.toFixed(3)),
                        reviewStatus: reviewStatus,
                        montageRevision: bucket.montageRevision
                    }));
                }

                if (matchesForCap === 0) {
                    dropped.push(Object.assign({}, cap, {
                        reviewStatus: 'dropped',
                        montageRevision: bucket.montageRevision
                    }));
                }
            }

            aligned.sort(function (a, b) {
                return a.start - b.start;
            });
            for (var i = 0; i < aligned.length; i++) {
                aligned[i].id = i + 1;
            }

            bucket.captions = aligned;
            bucket.droppedCaptions = dropped;
            bucket.lastTimeMapping = JSON.parse(JSON.stringify(mapping));
            _store.timeMapping = mapping;

            syncCaptionsToExternalTabs(bucket, { source: 'realignCaptionsToMontage' });
            emitUpdate('captions_realigned', {
                sequenceId: bucket.sequenceId,
                montageRevision: bucket.montageRevision,
                alignedCount: aligned.length,
                droppedCount: dropped.length,
                splitCount: splitCount,
                repeatedCount: repeatedCount,
                needsReviewCount: needsReviewCount
            });

            return {
                captions: aligned,
                droppedCaptions: dropped,
                alignedCount: aligned.length,
                droppedCount: dropped.length,
                splitCount: splitCount,
                repeatedCount: repeatedCount,
                needsReviewCount: needsReviewCount,
                montageRevision: bucket.montageRevision
            };
        },

        recordEditHistory: function (entry) {
            var bucket = getActiveBucket();
            var rec = Object.assign({
                id: 'edit_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
                timestamp: new Date().toISOString(),
                sequenceId: bucket.sequenceId,
                montageRevision: bucket.montageRevision
            }, entry || {});
            bucket.editHistory.push(rec);
            if (bucket.editHistory.length > 100) bucket.editHistory.shift();
            emitUpdate('edit_history_recorded', rec);
            return rec;
        },

        recordStudioAsset: function (asset) {
            var rec = Object.assign({
                id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                createdAt: new Date().toISOString()
            }, asset || {});
            _store.studioAssets.unshift(rec);
            if (_store.studioAssets.length > 100) _store.studioAssets.pop();
            emitUpdate('studio_asset_recorded', rec);
            return rec;
        },

        recordAnalysisResult: function (key, data) {
            var bucket = getActiveBucket();
            bucket.analysisResults[key] = {
                updatedAt: new Date().toISOString(),
                data: data
            };
            emitUpdate('analysis_recorded', { key: key });
        },

        checkIdempotency: function (opId) {
            if (!opId) return null;
            return _store.idempotencyLedger[String(opId)] || null;
        },

        recordIdempotency: function (opId, result) {
            if (!opId) return;
            _store.idempotencyLedger[String(opId)] = {
                executedAt: Date.now(),
                result: result
            };
        },

        createTaskHandle: function (taskId, label) {
            var id = String(taskId || ('task_' + Date.now()));
            var handle = {
                id: id,
                label: label || id,
                startedAt: Date.now(),
                cancelled: false,
                cancelReason: null,
                progress: 0,
                statusText: 'Starting...',
                updateProgress: function (pct, statusText) {
                    handle.progress = Number(pct) || 0;
                    if (statusText) handle.statusText = statusText;
                    emitUpdate('task_progress', { id: id, progress: handle.progress, statusText: handle.statusText });
                },
                throwIfCancelled: function () {
                    if (handle.cancelled || window._anyheroesproStopRequested || window._anyheroesproAbortRequested) {
                        var err = new Error(handle.cancelReason || 'تم إيقاف المعالجة فوراً بناءً على طلب المستخدم (TASK_CANCELLED)');
                        err.code = 'TASK_CANCELLED';
                        throw err;
                    }
                }
            };
            _store.activeTasks[id] = handle;
            return handle;
        },

        finishTaskHandle: function (taskId) {
            if (taskId && _store.activeTasks[taskId]) {
                delete _store.activeTasks[taskId];
            }
        },

        cancelActiveTasks: function (reason) {
            var count = 0;
            var keys = Object.keys(_store.activeTasks);
            for (var i = 0; i < keys.length; i++) {
                var t = _store.activeTasks[keys[i]];
                if (t && !t.cancelled) {
                    t.cancelled = true;
                    t.cancelReason = reason || 'USER_EMERGENCY_STOP';
                    count++;
                }
            }
            emitUpdate('tasks_cancelled', { count: count, reason: reason });
            return count;
        },

        /**
         * Serializes all Premiere timeline mutations and enforces Target Sequence Lock:
         * if the user switches activeSequence mid-flight, throws SEQUENCE_CHANGED_ABORT.
         */
        withTimelineLock: function (owner, targetSequenceId, fn) {
            var run = async function () {
                _store.currentLockOwner = owner || 'anonymous_tool';
                try {
                    var preState = await api.refreshFromPremiere(targetSequenceId || '');
                    if (!preState || preState.error) {
                        var preErr = new Error((preState && preState.message) || (preState && preState.error) || 'No active sequence in Premiere Pro');
                        preErr.code = (preState && (preState.code || preState.error)) || 'NO_ACTIVE_SEQUENCE';
                        preErr.details = preState;
                        throw preErr;
                    }
                    var lockedSeqId = targetSequenceId || preState.sequenceId;
                    var ctx = {
                        lockedSequenceId: lockedSeqId,
                        initialState: preState,
                        assertSequenceUnchanged: async function () {
                            var check = await api.refreshFromPremiere(lockedSeqId);
                            if (!check || check.error) {
                                var cErr = new Error((check && check.message) || 'Sequence changed mid-operation');
                                cErr.code = (check && (check.code || (check.error === 'SEQUENCE_CHANGED_ABORT' ? check.error : ''))) || 'SEQUENCE_CHANGED_ABORT';
                                cErr.details = check;
                                throw cErr;
                            }
                            return check;
                        }
                    };
                    return await fn(ctx);
                } finally {
                    _store.currentLockOwner = null;
                }
            };

            var next = _store.lockQueue.then(run, run);
            _store.lockQueue = next.catch(function () {});
            return next;
        },

        setMasterChoreography: function (payload) {
            if (!payload || typeof payload !== 'object') {
                _store.latestMasterChoreography = null;
                return null;
            }
            var seqId = payload.sequenceId || (_store.activeSequence && _store.activeSequence.sequenceId) || '';
            var seqName = payload.sequenceName || (_store.activeSequence && _store.activeSequence.sequenceName) || '';
            _store.latestMasterChoreography = {
                sequenceId: seqId,
                sequenceName: seqName,
                masterProfile: payload.masterProfile || 'anyheroespro_master_1',
                choreographyHits: Array.isArray(payload.choreographyHits)
                    ? payload.choreographyHits.map(function (h) { return Object.assign({}, h); })
                    : [],
                captionsCount: Array.isArray(payload.captions) ? payload.captions.length : (Number(payload.captionsCount) || 0),
                stats: payload.stats ? Object.assign({}, payload.stats) : null,
                source: payload.source || 'postMontageChoreography',
                updatedAt: Number(payload.updatedAt) || Date.now()
            };
            try {
                emitUpdate('master_choreography_updated', _store.latestMasterChoreography);
            } catch (_) {}
            return Object.assign({}, _store.latestMasterChoreography);
        },

        getLatestMasterChoreography: function (expectedSequenceId) {
            var ch = _store.latestMasterChoreography;
            if (!ch) return null;
            if (expectedSequenceId && ch.sequenceId && String(ch.sequenceId) !== String(expectedSequenceId)) {
                return null;
            }
            return Object.assign({}, ch, {
                choreographyHits: Array.isArray(ch.choreographyHits)
                    ? ch.choreographyHits.map(function (h) { return Object.assign({}, h); })
                    : []
            });
        }
    };

    // Wire manual edit detection on #srtOutput (#tabAI)
    document.addEventListener('DOMContentLoaded', function () {
        try {
            var srtEl = document.getElementById('srtOutput');
            if (srtEl) {
                srtEl.addEventListener('input', function () {
                    if (window.__anyheroesproSuppressSrtInputHook) return;
                    if (typeof window.parseSRT === 'function') {
                        var parsed = window.parseSRT(srtEl.value || '');
                        if (parsed.length > 0) {
                            var marked = parsed.map(function (c) {
                                return Object.assign({}, c, { manualEdited: true });
                            });
                            api.setCaptions(marked, { source: 'srtOutputManual', overwriteManualEdits: true });
                        }
                    }
                });
            }
        } catch (_) {}
        updateHeaderBadges(api.getSnapshot());
    });

    window.AnyheroesproSharedState = api;
})();
