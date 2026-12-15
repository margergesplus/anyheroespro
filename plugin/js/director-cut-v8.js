// ═══════════════════════════════════════════════════════════════════════════
// 🎬 anyheroespro LAB — OPTION 8: DIRECTOR'S CUT v8 ENGINE (`js/director-cut-v8.js`)
// Replicates the exact editorial, acoustic, and narrative assembly methodology
// behind `Sequence_01_DIRECTOR_CUT_v1` dynamically for any future event video:
//   1. Dual-Audio Raw 16kHz PCM 20ms RMS envelope + `snapToValley` frame snapping
//   2. Per-speaker isolation, off-camera crew/blooper purge & retake selection
//   3. Event Narrative Arc (Executive Opener -> Non-Redundant Testimonials -> Grand Finale)
//   4. 100% Baseline on Speaker Switch & Alternating 108% Subtle Punch-In on Jump Cuts
//   5. 2-Frame Constant Power Audio Crossfade + Per-Speaker Chapter Markers
//   6. Speaker-Locked Option 5 Golden-Rules SRT (Zero Inter-Speaker Bleed)
// ═══════════════════════════════════════════════════════════════════════════
(function (root) {
    'use strict';

    var DEFAULT_FPS = 30;
    var MIN_SLICE_SEC = 0.40;
    var DEFAULT_VALLEY_FRAME_SEC = 0.02;
    var DEFAULT_PUNCH_IN_SCALE = 108;

    // Extended blooper / off-camera / coaching / filler patterns beyond cleanupEngine
    var DIRECTOR_BLOOPER_PATTERNS = [
        /(?:^|\s)(مش\s+عارف|مش\s+فاكر|قول\s+شكراً|قول\s+شكرا|نقول\s+تاني|نعيد\s+تاني|استنى\s+شوية|ثانية\s+واحدة|لحظة\s+واحدة)(?:\s|$)/i,
        /(?:^|\s)(ضحك|laughter|chuckle|applause|هتاف|تصفيق)(?:\s|$)/i,
        /(?:^|\s)(بص\s+في\s+الكاميرا|ابص\s+هنا|بص\s+هنا|الكاميرا\s+شغالة|بتصور|لسه\s+بتصور)(?:\s|$)/i
    ];

    var GENERIC_PRAISE_PATTERNS = [
        /^(?:والله\s+)?(?:شكراً|شكرا)\s*(?:جزيلاً|جدا|اوي|قوي)?\s*(?:لـ|ل)?[\u0600-\u06FFa-zA-Z0-9\s]{0,30}$/i,
        /^(?:كل\s+الشكر|ألف\s+شكر|تحية\s+كبيرة|بنشكر|بنوجه\s+الشكر)\s+[\u0600-\u06FFa-zA-Z0-9\s]{0,35}$/i
    ];

    var OPENER_SIGNAL_PATTERNS = [
        /(حملة|إيفنت|ايفنت|مبادرة|النهاردة|تحت\s+شعار|يسعدنا|أهلاً|اهلا|كل\s+سنة|campaign|event|initiative|vaccine|annual|priority|first\s+priority)/i
    ];

    var FINALE_CTA_PATTERNS = [
        /(فشكراً|فشكرا|وبنشكر|خالص\s+الشكر|في\s+النهاية|ختاماً|رسالتنا|تابعونا|تواصلوا|شرفونا|amc|ahly\s+medical|أهلي\s+ميديكال)/i
    ];

    function _cleanAr(str) {
        return String(str || '')
            .replace(/<[^>]*>/g, '')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ى/g, 'ي')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function _quantizeSecToFrame(sec, fps) {
        var f = (fps && fps > 0) ? fps : DEFAULT_FPS;
        return Math.round(Math.max(0, Number(sec) || 0) * f) / f;
    }

    /**
     * Computes fast 20ms RMS dB envelope from raw 16kHz Mono Int16 PCM data.
     */
    function computeRmsEnvelopeDb(pcmData, frameSec) {
        if (!pcmData || !pcmData.samples || !pcmData.sampleRate) return null;
        if (pcmData.rmsEnvelopeDb && Array.isArray(pcmData.rmsEnvelopeDb)) {
            return pcmData;
        }
        var fSec = (frameSec && frameSec > 0) ? frameSec : DEFAULT_VALLEY_FRAME_SEC;
        var sr = pcmData.sampleRate;
        var samples = pcmData.samples;
        var win = Math.max(1, Math.round(sr * fSec));
        var frames = [];
        for (var off = 0; off < samples.length; off += win) {
            var end = Math.min(samples.length, off + win);
            var sumSq = 0;
            for (var i = off; i < end; i++) {
                var s = samples[i] / 32768.0;
                sumSq += s * s;
            }
            var rms = Math.sqrt(sumSq / Math.max(1, end - off));
            var db = 20 * Math.log10(Math.max(rms, 1e-6));
            frames.push(db);
        }
        var sorted = frames.slice().sort(function (a, b) { return a - b; });
        var noiseFloorDb = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.15)] : -60;
        return {
            sampleRate: sr,
            samples: samples,
            durationSec: pcmData.durationSec || (samples.length / sr),
            frameSec: fSec,
            rmsEnvelopeDb: frames,
            noiseFloorDb: noiseFloorDb
        };
    }

    /**
     * Searches within +-searchWindowSec (default 80ms) around `targetSec`,
     * clamped inside [minBoundSec, maxBoundSec], for the lowest RMS energy valley,
     * and quantizes to nearest sequence frame (`fps`).
     */
    function snapToValley(pcmInput, targetSec, minBoundSec, maxBoundSec, fps, searchWindowSec) {
        var f = (fps && fps > 0) ? fps : DEFAULT_FPS;
        var tgt = Math.max(0, Number(targetSec) || 0);
        var minB = Math.max(0, (minBoundSec !== undefined && minBoundSec !== null) ? Number(minBoundSec) : Math.max(0, tgt - 0.12));
        var maxB = (maxBoundSec !== undefined && maxBoundSec !== null) ? Number(maxBoundSec) : (tgt + 0.12);
        if (maxB < minB) maxB = minB;

        var env = pcmInput ? computeRmsEnvelopeDb(pcmInput) : null;
        if (!env || !env.rmsEnvelopeDb || env.rmsEnvelopeDb.length === 0) {
            var clamped = Math.max(minB, Math.min(maxB, tgt));
            return _quantizeSecToFrame(clamped, f);
        }

        var winSec = (searchWindowSec && searchWindowSec > 0) ? searchWindowSec : 0.08;
        var sLo = Math.max(minB, tgt - winSec);
        var sHi = Math.min(maxB, tgt + winSec);
        var iStart = Math.max(0, Math.floor(sLo / env.frameSec));
        var iEnd = Math.min(env.rmsEnvelopeDb.length - 1, Math.ceil(sHi / env.frameSec));

        var bestIdx = Math.max(0, Math.min(env.rmsEnvelopeDb.length - 1, Math.round(tgt / env.frameSec)));
        var bestDb = env.rmsEnvelopeDb[bestIdx] !== undefined ? env.rmsEnvelopeDb[bestIdx] : 0;

        for (var idx = iStart; idx <= iEnd; idx++) {
            var dbVal = env.rmsEnvelopeDb[idx];
            if (dbVal < bestDb - 0.15 || (Math.abs(dbVal - bestDb) <= 0.15 && Math.abs((idx * env.frameSec) - tgt) < Math.abs((bestIdx * env.frameSec) - tgt))) {
                bestDb = dbVal;
                bestIdx = idx;
            }
        }

        var valleySec = Math.max(minB, Math.min(maxB, (bestIdx + 0.5) * env.frameSec));
        return _quantizeSecToFrame(valleySec, f);
    }

    function isOffCameraCrewOrBlooper(text) {
        var norm = _cleanAr(text);
        if (!norm) return true;
        for (var i = 0; i < DIRECTOR_BLOOPER_PATTERNS.length; i++) {
            if (DIRECTOR_BLOOPER_PATTERNS[i].test(norm)) return true;
        }
        return false;
    }

    function _isGenericPraiseOnly(text) {
        var norm = _cleanAr(text);
        if (!norm) return false;
        var words = norm.split(/\s+/).filter(Boolean);
        if (words.length > 9) return false;
        for (var i = 0; i < GENERIC_PRAISE_PATTERNS.length; i++) {
            if (GENERIC_PRAISE_PATTERNS[i].test(norm)) return true;
        }
        return false;
    }

    function _scoreOpenerBlock(block) {
        var combined = _cleanAr(block.segments.map(function (s) { return s.text || ''; }).join(' '));
        var score = 0;
        for (var i = 0; i < OPENER_SIGNAL_PATTERNS.length; i++) {
            if (OPENER_SIGNAL_PATTERNS[i].test(combined)) score += 45;
        }
        if (/[a-z]{3,}/i.test(combined)) score += 20;
        if (block.totalDuration >= 6 && block.totalDuration <= 25) score += 20;
        if (block.segments.length >= 2) score += 10;
        return score;
    }

    function _scoreFinaleBlock(block) {
        var segs = block.segments || [];
        var combined = _cleanAr(segs.map(function (s) { return s.text || ''; }).join(' '));
        var tail = segs.length > 0 ? _cleanAr(segs[segs.length - 1].text || '') : '';
        var score = 0;
        for (var i = 0; i < FINALE_CTA_PATTERNS.length; i++) {
            if (FINALE_CTA_PATTERNS[i].test(tail)) score += 60;
            else if (FINALE_CTA_PATTERNS[i].test(combined)) score += 30;
        }
        if (block.totalDuration >= 6) score += 15;
        return score;
    }

    /**
     * Resolves speaker/clip key for a segment so slices from the same speaker stay grouped.
     */
    function _resolveSpeakerKey(seg, indexHint) {
        if (!seg) return 'spk_0';
        if (seg.clip_name) return 'clip:' + String(seg.clip_name).trim();
        if (typeof seg.clipIndex === 'number' && seg.clipIndex >= 0) return 'clipIdx:' + seg.clipIndex;
        if (typeof seg.clip_index === 'number' && seg.clip_index >= 0) return 'clipIdx:' + seg.clip_index;
        if (seg.speaker_id !== undefined && seg.speaker_id !== null && seg.speaker_id !== '') {
            return 'spk:' + String(seg.speaker_id);
        }
        if (typeof seg.speaker === 'number' && seg.speaker >= 0) return 'spk:' + seg.speaker;
        return 'blk:' + (indexHint || 0);
    }

    /**
     * Groups cleaned chronological segments into speaker blocks, strips middle redundant praise
     * & bloopers, orders Opener -> Non-Redundant Testimonials -> Grand Finale, and assigns
     * alternating 108% punch-in ONLY on internal jump cuts within the same speaker clip.
     */
    function consolidateEventNarrativeOrder(segments, options) {
        options = options || {};
        var cleanInput = Array.isArray(segments) ? segments.filter(function (s) {
            if (!s || s.action === 'delete') return false;
            var dur = (Number(s.source_end !== undefined ? s.source_end : s.end) || 0) - (Number(s.source_start !== undefined ? s.source_start : s.start) || 0);
            if (dur < MIN_SLICE_SEC) return false;
            if (isOffCameraCrewOrBlooper(s.text || '')) return false;
            return true;
        }) : [];

        if (cleanInput.length === 0) {
            return { orderedSegments: [], speakerBlocks: [], markers: [], stats: { inputCount: 0, keptCount: 0, strippedPraiseCount: 0 } };
        }

        // Preserve original block arrival order while grouping by clip/speaker
        var blockMap = {};
        var blocks = [];
        for (var i = 0; i < cleanInput.length; i++) {
            var seg = Object.assign({}, cleanInput[i]);
            var sKey = _resolveSpeakerKey(seg, 0);
            if (!blockMap[sKey]) {
                blockMap[sKey] = {
                    speakerKey: sKey,
                    label: seg.speaker_label || seg.clip_name || ('المتحدث ' + (blocks.length + 1)),
                    clipName: seg.clip_name || '',
                    segments: [],
                    totalDuration: 0
                };
                blocks.push(blockMap[sKey]);
            }
            var st = Number(seg.source_start !== undefined ? seg.source_start : seg.start) || 0;
            var en = Number(seg.source_end !== undefined ? seg.source_end : seg.end) || 0;
            seg.source_start = st;
            seg.source_end = en;
            seg._speakerKey = sKey;
            blockMap[sKey].segments.push(seg);
            blockMap[sKey].totalDuration += Math.max(0, en - st);
        }

        // Choose best Opener and Finale ONLY if >= 2 speakers AND AI hasn't already enforced explicit roles
        var hasExplicitAIOrder = Boolean(options.respectExistingOrder && blocks.length > 0);
        var orderedBlocks = blocks.slice();

        if (!hasExplicitAIOrder && orderedBlocks.length >= 2) {
            var bestOpenerIdx = 0;
            var bestOpenerScore = -1;
            for (var oi = 0; oi < orderedBlocks.length; oi++) {
                var oSc = _scoreOpenerBlock(orderedBlocks[oi]);
                if (oSc > bestOpenerScore) {
                    bestOpenerScore = oSc;
                    bestOpenerIdx = oi;
                }
            }
            var openerBlock = (bestOpenerScore > 0) ? orderedBlocks.splice(bestOpenerIdx, 1)[0] : orderedBlocks.shift();
            openerBlock.roleType = 'opener';

            var finaleBlock = null;
            if (orderedBlocks.length >= 1) {
                var bestFinaleIdx = orderedBlocks.length - 1;
                var bestFinaleScore = -1;
                for (var fi = 0; fi < orderedBlocks.length; fi++) {
                    var fSc = _scoreFinaleBlock(orderedBlocks[fi]);
                    if (fSc > bestFinaleScore) {
                        bestFinaleScore = fSc;
                        bestFinaleIdx = fi;
                    }
                }
                finaleBlock = (bestFinaleScore > 0) ? orderedBlocks.splice(bestFinaleIdx, 1)[0] : orderedBlocks.pop();
                finaleBlock.roleType = 'finale';
            }

            orderedBlocks.forEach(function (b) { b.roleType = 'testimonial'; });
            var arranged = [openerBlock].concat(orderedBlocks);
            if (finaleBlock) arranged.push(finaleBlock);
            orderedBlocks = arranged;
        } else {
            orderedBlocks.forEach(function (b, idx) {
                b.roleType = (idx === 0) ? 'opener' : (idx === orderedBlocks.length - 1 && orderedBlocks.length > 1 ? 'finale' : 'testimonial');
            });
        }

        // Flatten blocks while stripping redundant generic middle praise & assigning 100%/108% punch-ins
        var finalSlices = [];
        var strippedPraiseCount = 0;

        for (var bi = 0; bi < orderedBlocks.length; bi++) {
            var blk = orderedBlocks[bi];
            var keptInBlk = [];
            for (var si = 0; si < blk.segments.length; si++) {
                var sl = blk.segments[si];
                if (blk.roleType === 'testimonial' && blk.segments.length > 1 && _isGenericPraiseOnly(sl.text || '')) {
                    strippedPraiseCount++;
                    continue;
                }
                keptInBlk.push(sl);
            }
            if (keptInBlk.length === 0 && blk.segments.length > 0) {
                keptInBlk.push(blk.segments[0]);
            }

            for (var ki = 0; ki < keptInBlk.length; ki++) {
                var item = Object.assign({}, keptInBlk[ki]);
                var punchScale = (ki === 0) ? 100 : ((ki % 2 === 1) ? DEFAULT_PUNCH_IN_SCALE : 100);
                item.punch_in_scale = punchScale;
                item.zoom_action = punchScale > 100 ? 'punch_in_108' : 'baseline_fit';
                item.speaker_block_index = bi + 1;
                item.speaker_role_type = blk.roleType;
                item._speakerKey = blk.speakerKey;
                item.speaker_label = item.speaker_label || blk.label;
                item.needs_broll_marker = false;
                finalSlices.push(item);
            }
        }

        return {
            orderedSegments: finalSlices,
            speakerBlocks: orderedBlocks,
            stats: {
                inputCount: cleanInput.length,
                keptCount: finalSlices.length,
                speakerCount: orderedBlocks.length,
                strippedPraiseCount: strippedPraiseCount
            }
        };
    }

    /**
     * Builds Arabic chapter markers aligned to the exact cumulative start time of each speaker block.
     */
    function buildDirectorCutChapterMarkers(sequencePlan, fps) {
        var f = (fps && fps > 0) ? fps : DEFAULT_FPS;
        var markers = [];
        var cursor = 0;
        var lastKey = null;
        var spkNum = 0;
        var totalSpeakers = 0;
        var seenCount = {};

        for (var c0 = 0; c0 < (sequencePlan || []).length; c0++) {
            var s0 = sequencePlan[c0];
            if (!s0 || s0.action === 'delete') continue;
            var dur0 = _quantizeSecToFrame((Number(s0.source_end) || 0) - (Number(s0.source_start) || 0), f);
            if (dur0 < MIN_SLICE_SEC) continue;
            var k0 = s0._speakerKey || ('blk_' + (s0.speaker_block_index || 0));
            if (!seenCount[k0]) {
                seenCount[k0] = true;
                totalSpeakers++;
            }
        }

        for (var i = 0; i < (sequencePlan || []).length; i++) {
            var seg = sequencePlan[i];
            if (!seg || seg.action === 'delete') continue;
            var dur = _quantizeSecToFrame((Number(seg.source_end) || 0) - (Number(seg.source_start) || 0), f);
            if (dur < MIN_SLICE_SEC) continue;

            var sKey = seg._speakerKey || ('blk_' + (seg.speaker_block_index || i));
            if (sKey !== lastKey) {
                spkNum++;
                lastKey = sKey;
                var roleLabel = (spkNum === 1)
                    ? 'الافتتاحية'
                    : (spkNum === totalSpeakers && totalSpeakers > 1 ? 'الختام الشامل والقفلة' : ('شهادة وتجربة #' + spkNum));
                var snippet = String(seg.text || '').replace(/\s+/g, ' ').trim().slice(0, 48);
                markers.push({
                    time: Math.round(cursor * 1000) / 1000,
                    name: '🎤 ' + spkNum + '. ' + roleLabel + (seg.clip_name ? (' — ' + seg.clip_name) : ''),
                    comments: (seg.clip_name ? ('Clip: ' + seg.clip_name + ' | Source ' + (Number(seg.source_start) || 0).toFixed(2) + 's | ') : '') + snippet,
                    color: (spkNum === 1) ? 1 : (spkNum === totalSpeakers ? 3 : 0)
                });
            }
            cursor += dur;
        }
        return markers;
    }

    /**
     * Generates speaker-locked Option 5 Golden-Rules captions & SRT:
     * Bridges gaps <= 0.45s strictly INSIDE the same speaker block (`speakerBlockId`)
     * so subtitles never bleed across a speaker transition cut.
     */
    function buildSpeakerLockedOption5Captions(sequencePlan, rawWords, opts) {
        opts = opts || {};
        var fps = (opts.fps && opts.fps > 0) ? opts.fps : DEFAULT_FPS;
        var G = root || (typeof window !== 'undefined' ? window : {});
        var fnCorrectAr = G._correctEgyptianSpeechAnomalies || function (s) { return s; };
        var fnDictEn = G._enforceEnglishLatinDictionary || function (s) { return s; };
        var fnWeld = G._weldCompoundEntities || null;
        var fnSmart5 = G._formatSmartRulesWordByWord || null;
        var fnNoOrphans = G.enforceNoOrphansPass || null;

        var rawList = Array.isArray(rawWords) ? rawWords : [];
        var mappedWords = [];
        var cursor = 0.0;

        for (var i = 0; i < (sequencePlan || []).length; i++) {
            var seg = sequencePlan[i];
            if (!seg || seg.action === 'delete') continue;
            var sIn = Number(seg.source_start) || 0;
            var sOut = Number(seg.source_end) || 0;
            var dur = _quantizeSecToFrame(sOut - sIn, fps);
            if (dur < MIN_SLICE_SEC) continue;

            var spkBlk = seg._speakerKey || ('blk_' + (seg.speaker_block_index || i));
            var sliceStartTimeline = cursor;
            var sliceEndTimeline = cursor + dur;

            var hits = [];
            for (var wi = 0; wi < rawList.length; wi++) {
                var w = rawList[wi];
                if (!w) continue;
                var wS = Number(w.start) || 0;
                var wE = (typeof w.end === 'number' && w.end > wS) ? w.end : (wS + 0.16);
                var ov = Math.min(wE, sOut) - Math.max(wS, sIn);
                if (ov > 0.03) hits.push(w);
            }

            if (hits.length > 0) {
                for (var hi = 0; hi < hits.length; hi++) {
                    var hw = hits[hi];
                    var txt = String(hw.text || hw.word || '').replace(/<[^>]*>/g, '').trim();
                    if (!txt) continue;
                    txt = fnDictEn(fnCorrectAr(txt));
                    if (!txt) continue;

                    var relS = Math.max(0, (Number(hw.start) || 0) - sIn);
                    var relE = Math.min(dur, (Number(hw.end) || (relS + 0.18)) - sIn);
                    if (relE <= relS + 0.03) relE = Math.min(dur, relS + 0.14);

                    var outS = sliceStartTimeline + relS;
                    var outE = sliceStartTimeline + relE;
                    if (mappedWords.length > 0 && outS < mappedWords[mappedWords.length - 1].end) {
                        outS = mappedWords[mappedWords.length - 1].end + 0.002;
                    }
                    if (outE > outS + 0.02) {
                        mappedWords.push({
                            start: Math.round(outS * 1000) / 1000,
                            end: Math.round(outE * 1000) / 1000,
                            text: txt,
                            important: !!hw.important,
                            speakerBlock: spkBlk,
                            sliceEndBound: Math.round(sliceEndTimeline * 1000) / 1000,
                            sceneOrder: i + 1
                        });
                    }
                }
            } else if (seg.text && String(seg.text).trim()) {
                var fbTxt = fnDictEn(fnCorrectAr(String(seg.text).trim()));
                if (fbTxt) {
                    mappedWords.push({
                        start: Math.round(sliceStartTimeline * 1000) / 1000,
                        end: Math.round(sliceEndTimeline * 1000) / 1000,
                        text: fbTxt,
                        important: (seg.speaker_role_type === 'opener' || seg.speaker_role_type === 'finale'),
                        speakerBlock: spkBlk,
                        sliceEndBound: Math.round(sliceEndTimeline * 1000) / 1000,
                        sceneOrder: i + 1
                    });
                }
            }

            cursor = sliceEndTimeline;
        }

        // Apply Option 5 welding & smart-rules splitting PER SPEAKER BLOCK so no compound bleeds across speaker switches
        var groupedBySpeaker = [];
        var curGrp = null;
        for (var mi = 0; mi < mappedWords.length; mi++) {
            var mw = mappedWords[mi];
            if (!curGrp || curGrp.speakerBlock !== mw.speakerBlock) {
                curGrp = { speakerBlock: mw.speakerBlock, items: [], endBound: mw.sliceEndBound || mw.end };
                groupedBySpeaker.push(curGrp);
            }
            curGrp.items.push(mw);
            curGrp.endBound = Math.max(curGrp.endBound, mw.sliceEndBound || mw.end);
        }

        var finalCaptions = [];
        for (var gi = 0; gi < groupedBySpeaker.length; gi++) {
            var grp = groupedBySpeaker[gi];
            var chunk = grp.items;
            if (fnWeld) chunk = fnWeld(chunk);
            if (fnSmart5) chunk = fnSmart5(chunk);

            // Rule 31 Frame-Accurate Sync: hold caption until next caption start ONLY if gap <= 0.65s; zero tail extension beyond last word end!
            for (var ci = 0; ci < chunk.length - 1; ci++) {
                var curC = chunk[ci];
                var nxtC = chunk[ci + 1];
                var gap = (nxtC.start || 0) - (curC.end || 0);
                if (gap > 0 && gap <= 0.65) {
                    curC.end = Math.max(curC.end, Math.round(nxtC.start * 1000) / 1000);
                }
            }
            if (chunk.length > 0) {
                var lastC = chunk[chunk.length - 1];
                if (grp.endBound < lastC.end) {
                    lastC.end = Math.max(lastC.start + 0.04, Math.round(grp.endBound * 1000) / 1000);
                }
            }
            if (fnNoOrphans) chunk = fnNoOrphans(chunk);
            for (var k = 0; k < chunk.length; k++) {
                chunk[k].speakerBlock = grp.speakerBlock;
                finalCaptions.push(chunk[k]);
            }
        }

        function _fmtSrt(s) {
            var val = Math.max(0, Number(s) || 0);
            var h = Math.floor(val / 3600);
            var m = Math.floor((val % 3600) / 60);
            var sec = Math.floor(val % 60);
            var ms = Math.round((val % 1) * 1000);
            if (ms >= 1000) { ms = 999; }
            return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m) + ':' + (sec < 10 ? '0' + sec : sec) + ',' + (ms < 10 ? '00' + ms : (ms < 100 ? '0' + ms : ms));
        }

        var srt = '\uFEFF';
        for (var si2 = 0; si2 < finalCaptions.length; si2++) {
            finalCaptions[si2].id = si2 + 1;
            srt += (si2 + 1) + '\n' + _fmtSrt(finalCaptions[si2].start) + ' --> ' + _fmtSrt(finalCaptions[si2].end) + '\n' + finalCaptions[si2].text + '\n\n';
        }

        return { captions: finalCaptions, srt: srt };
    }

    /**
     * End-to-end Director's Cut v8 Plan Finalizer:
     * Snaps sequencePlan slices onto raw PCM acoustic valleys, enforces narrative speaker structure,
     * attaches Constant Power 2-frame crossfades, chapter markers, and speaker-locked Option 5 SRT.
     */
    function finalizeDirectorCutPlan(plan, rawWords, pcmData, opts) {
        opts = opts || {};
        if (!plan || !Array.isArray(plan.sequence_plan)) return plan;
        var fps = (opts.fps && opts.fps > 0) ? opts.fps : DEFAULT_FPS;
        var env = pcmData ? computeRmsEnvelopeDb(pcmData, DEFAULT_VALLEY_FRAME_SEC) : null;

        // 1. Acoustic Valley Snapping & Frame Quantization
        var snappedInput = [];
        for (var i = 0; i < plan.sequence_plan.length; i++) {
            var seg = Object.assign({}, plan.sequence_plan[i]);
            if (seg.action === 'delete') continue;
            var sIn = Number(seg.source_start) || 0;
            var sOut = Number(seg.source_end) || 0;
            if (sOut - sIn < MIN_SLICE_SEC) continue;

            if (env) {
                var snIn = snapToValley(env, sIn, Math.max(0, sIn - 0.12), Math.min(sOut - MIN_SLICE_SEC, sIn + 0.08), fps, 0.08);
                var snOut = snapToValley(env, sOut, Math.max(snIn + MIN_SLICE_SEC, sOut - 0.08), sOut + 0.12, fps, 0.08);
                if (snOut - snIn >= MIN_SLICE_SEC) {
                    seg.source_start = snIn;
                    seg.source_end = snOut;
                }
            } else {
                seg.source_start = _quantizeSecToFrame(sIn, fps);
                seg.source_end = _quantizeSecToFrame(sOut, fps);
            }
            seg.duration = Math.round((seg.source_end - seg.source_start) * 1000) / 1000;
            snappedInput.push(seg);
        }

        // 2. Narrative Order + Bloopers/Praise Filter + 100%/108% Punch-In Assignment
        var narrative = consolidateEventNarrativeOrder(snappedInput, {
            respectExistingOrder: Boolean(opts.respectExistingOrder !== false && snappedInput.some(function (s) { return s.role && /Intro|Hook|CTA|Story/i.test(s.role); }))
        });

        var finalSeqPlan = narrative.orderedSegments.length > 0 ? narrative.orderedSegments : snappedInput;
        var markers = buildDirectorCutChapterMarkers(finalSeqPlan, fps);
        var capResult = buildSpeakerLockedOption5Captions(finalSeqPlan, rawWords || plan._rawCaptions || [], { fps: fps });

        var totalDur = finalSeqPlan.reduce(function (acc, s) {
            return acc + Math.max(0, (Number(s.source_end) || 0) - (Number(s.source_start) || 0));
        }, 0);

        plan.workflow_mode = 'director_cut_v8';
        plan.sequence_plan = finalSeqPlan;
        plan.speaker_markers = markers;
        plan.crossfade_frames = 2;
        plan.aspect_fit_mode = 'cover';
        plan.open_in_premiere = true;
        plan.director_cut_v8_stats = Object.assign({}, narrative.stats, {
            markerCount: markers.length,
            captionCount: capResult.captions.length,
            totalDurationSec: Math.round(totalDur * 100) / 100,
            valleySnapped: Boolean(env)
        });
        plan.estimated_duration_sec = Math.round(totalDur * 10) / 10;
        plan.estimated_final_duration = plan.director_cut_v8_stats.totalDurationSec;
        if (capResult.captions.length > 0) {
            plan.reordered_captions = capResult.captions;
            plan.reordered_srt_content = capResult.srt;
        }
        return plan;
    }

    /**
     * Wraps `SuperAnyheroesproCore.speakerEngine.loadWavPcmData` so when given an `.mp3`
     * whose Dual-Audio raw un-normalized `.wav` was already cached in `window._anyheroesproRawWavByAudioPath`,
     * it reads the true raw WAV instantaneously (< 15ms) with zero synchronous FFmpeg re-decode!
     */
    function attachToSuperAnyheroesproCore() {
        try {
            var core = root.SuperAnyheroesproCore || (typeof window !== 'undefined' ? window.SuperAnyheroesproCore : null);
            if (!core) return false;
            core.directorCutV8Engine = api;
            if (core.speakerEngine && typeof core.speakerEngine.loadWavPcmData === 'function' && !core.speakerEngine._anyheroesproRawWavWrapped) {
                var origLoad = core.speakerEngine.loadWavPcmData;
                core.speakerEngine.loadWavPcmData = function (filePath) {
                    var targetPath = filePath;
                    try {
                        var fs = require('fs');
                        var W = (typeof window !== 'undefined') ? window : root;
                        if (targetPath && !/\.wav$/i.test(targetPath)) {
                            var mapped = (W._anyheroesproRawWavByAudioPath && W._anyheroesproRawWavByAudioPath[targetPath]) || W._anyheroesproLastRawWavPath;
                            if (mapped && fs.existsSync(mapped) && fs.statSync(mapped).size > 44) {
                                targetPath = mapped;
                            }
                        }
                    } catch (_) {}
                    return origLoad.call(core.speakerEngine, targetPath);
                };
                core.speakerEngine._anyheroesproRawWavWrapped = true;
            }
            return true;
        } catch (_) {
            return false;
        }
    }

    var api = {
        computeRmsEnvelopeDb: computeRmsEnvelopeDb,
        snapToValley: snapToValley,
        isOffCameraCrewOrBlooper: isOffCameraCrewOrBlooper,
        consolidateEventNarrativeOrder: consolidateEventNarrativeOrder,
        buildDirectorCutChapterMarkers: buildDirectorCutChapterMarkers,
        buildSpeakerLockedOption5Captions: buildSpeakerLockedOption5Captions,
        finalizeDirectorCutPlan: finalizeDirectorCutPlan,
        attachToSuperAnyheroesproCore: attachToSuperAnyheroesproCore
    };

    if (typeof globalThis !== 'undefined') {
        globalThis.AnyheroesproDirectorCutV8 = api;
    }
    if (typeof window !== 'undefined') {
        window.AnyheroesproDirectorCutV8 = api;
        attachToSuperAnyheroesproCore();
        if (typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('DOMContentLoaded', attachToSuperAnyheroesproCore);
        }
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : global);
