/**
 * 🎯 anyheroespro Caption Realign — keeps the FINAL captions locked to the timeline after the user edits the montage.
 *
 * Problem it solves: after SUPER anyheroespro / ANY HEROES builds a montage, the user deletes / trims clips by hand.
 * The curated caption file (Option-5 text, orange keywords, choreography hit ids) is still in the OLD montage time,
 * so Add Captions renders words seconds away from the speech, and captions of deleted speech remain.
 *
 * Approach (pure, deterministic, no AI):
 *   1. remapWordsToEditedTimeline(rawWords, audioSlices)
 *        rawWords are in the clean-voice master time (enhanced wav). Every A1 slice on the edited timeline exposes
 *        [inPoint,outPoint] in that same time, so each surviving spoken word gets its exact NEW timeline position.
 *   2. realignCaptions(oldCaps, newWords)
 *        token-level LCS between old caption tokens (old montage time) and new words (new timeline time),
 *        robust shift segments (a cut = a jump in the shift), then every caption is shifted with its segment, or
 *        DROPPED when its speech no longer exists on the timeline. Text, keywords, atomic compounds and
 *        choreography flags are preserved 1:1 — only timing changes.
 *   3. buildPremiereTranscriptJson(...) rewrites the AnyheroesproData transcript files so anyheroespro Chat sees the real state.
 *
 * Pure ES5. Works in CEP (window.AnyheroesproCaptionRealign), Node (module.exports) and the vm test harness.
 */
(function (root) {
    'use strict';

    var FILLER_RE = /^(?:[\u0622\u0627\u0623\u0625\u0621\u0647]{2,}|\u0622\u0622+|\u0627+\u0645+|\u0627\u0645\u0645+|\u0627\u0647+|\u0645\u0645+|\u0647\u0645+|\u0648\u0627{2,}|\u0627{3,})[\u060C,.\u061F?]*$/;
    var TRUNCATED_RE = /[\u0640\-]$/;
    var EMPHATIC_REPEAT_RE = /^(\u062C\u062F\u0627\u064B?|\u062C\u062F\u064B\u0627|\u0642\u0648\u064A)$/;

    function norm(s) {
        return String(s == null ? '' : s)
            .replace(/<[^>]+>/g, '')
            .replace(/[\u064B-\u0652\u0640]/g, '')
            .replace(/[\u0623\u0625\u0622]/g, '\u0627')
            .replace(/\u0629/g, '\u0647')
            .replace(/\u0649/g, '\u064A')
            .replace(/[\u060C,.\u061F?!:;"'()\[\]]/g, '')
            .toLowerCase()
            .trim();
    }

    // Spoken numbers come back from ASR as words ("تلاتين") while the curated caption shows digits ("30").
    var NUMBER_WORD_RE = /^(?:و)?(?:ال)?(?:واحد|اتنين|تلاته|ثلاثه|اربعه|خمسه|سته|سبعه|تمانيه|ثمانيه|تسعه|عشره|عشرين|تلاتين|ثلاثين|اربعين|خمسين|ستين|سبعين|تمانين|تسعين|ميه|مايه|ميتين|الف|الفين|الاف|تلات|اربع|خمس|ست|سبع|تسع|ستميه|ربعميه|خمسميه|تلتميه|مليون|مليار)$/;
    function _lev(a, b) {
        if (a === b) return 0;
        var m = a.length, n = b.length;
        if (!m) return n; if (!n) return m;
        var prev = [], cur = [];
        for (var j = 0; j <= n; j++) prev[j] = j;
        for (var i = 1; i <= m; i++) {
            cur = [i];
            for (var k = 1; k <= n; k++) cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a.charAt(i - 1) === b.charAt(k - 1) ? 0 : 1));
            prev = cur;
        }
        return prev[n];
    }
    function tokensCompatible(a, b) {
        if (!a || !b) return false;
        if (a === b) return true;
        if (/^\d+$/.test(a) && NUMBER_WORD_RE.test(b)) return true;
        if (/^\d+$/.test(b) && NUMBER_WORD_RE.test(a)) return true;
        var strip = function (s) { return s.replace(/^(?:و|ف|ب|ل|ك)?ال/, ''); };
        var sa = strip(a), sb = strip(b);
        if (sa.length >= 2 && sa === sb) return true;
        var L = Math.max(a.length, b.length);
        return L >= 3 && (1 - _lev(a, b) / L) >= 0.7;
    }

    function num(v, d) { var n = Number(v); return isFinite(n) ? n : (d === undefined ? 0 : d); }
    function r3(v) { return Math.round(v * 1000) / 1000; }
    function median(arr) {
        if (!arr.length) return 0;
        var s = arr.slice().sort(function (a, b) { return a - b; });
        var m = Math.floor(s.length / 2);
        return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    }

    // ------------------------------------------------------------------------------------------------
    // 1. Raw words (master-audio time) -> edited timeline time via the A1 clean-voice slices.
    // slices: [{start,end,inPoint,outPoint,mediaPath?}]
    // ------------------------------------------------------------------------------------------------
    function remapWordsToEditedTimeline(rawWords, slices, opts) {
        opts = opts || {};
        var tol = num(opts.toleranceSec, 0.001);
        var list = (slices || []).filter(function (s) {
            return s && num(s.outPoint) > num(s.inPoint) && num(s.end) > num(s.start);
        });
        var words = [];
        var dropped = 0, deleted = 0;
        for (var i = 0; i < (rawWords || []).length; i++) {
            var w = rawWords[i];
            if (!w) continue;
            var t = String(w.text != null ? w.text : (w.word || '')).trim();
            // Stammer inside one ASR token ("و-و-والسكر" → "والسكر"): keep the clean last attempt only.
            var _g = (typeof window !== 'undefined') ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
            if (typeof _g._anyheroesproCollapseIntraWordStutter === 'function') t = _g._anyheroesproCollapseIntraWordStutter(t);
            else if (/^[\u0600-\u06FF]{1,3}(?:-[\u0600-\u06FF]{1,3})*-[\u0600-\u06FF]{2,}$/.test(t)) t = t.split('-').pop();
            if (!t) continue;
            if (FILLER_RE.test(t) || TRUNCATED_RE.test(t)) { dropped++; continue; }
            var s = num(w.start), e = num(w.end, s + 0.2);
            if (e <= s) e = s + 0.08;
            var mid = (s + e) / 2;
            var placed = false;
            for (var k = 0; k < list.length; k++) {
                var sl = list[k];
                if (mid < num(sl.inPoint) - tol || mid > num(sl.outPoint) + tol) continue;
                var ns = num(sl.start) + Math.max(0, s - num(sl.inPoint));
                var ne = num(sl.start) + Math.min(num(sl.outPoint), e) - num(sl.inPoint);
                words.push({
                    text: t.replace(/[\u060C,]+$/, ''),
                    start: r3(ns),
                    end: r3(Math.max(ne, ns + 0.08)),
                    speaker: w.speaker || w.speaker_id || w.sp || '',
                    sourceStart: s,
                    sourceEnd: e
                });
                placed = true;
            }
            if (!placed) deleted++;
        }
        words.sort(function (a, b) { return a.start - b.start; });
        // collapse stutters (same word repeated < 0.6s apart), keep emphatic repeats ("جدا جدا")
        var clean = [];
        for (var j = 0; j < words.length; j++) {
            var p = clean[clean.length - 1], c = words[j];
            if (p && norm(p.text) === norm(c.text) && c.start - p.end < 0.6 && !EMPHATIC_REPEAT_RE.test(norm(c.text))) {
                p.end = Math.max(p.end, c.end);
                continue;
            }
            clean.push(c);
        }
        return { words: clean, droppedFillers: dropped, deletedWords: deleted };
    }

    // ------------------------------------------------------------------------------------------------
    // Tokenization
    // ------------------------------------------------------------------------------------------------
    function tokenizeCaptions(caps) {
        var toks = [];
        for (var ci = 0; ci < caps.length; ci++) {
            var c = caps[ci] || {};
            var cs = num(c.start), ce = Math.max(cs + 0.05, num(c.end, cs + 0.3));
            var ws = (Array.isArray(c.words) && c.words.length) ? c.words : [{ text: c.text, start: cs, end: ce }];
            var first = true;
            for (var wi = 0; wi < ws.length; wi++) {
                var w = ws[wi] || {};
                var parts = String(w.text != null ? w.text : (w.word || '')).split(/\s+/).filter(Boolean);
                var w0 = num(w.start, cs), w1 = Math.max(w0 + 0.02, num(w.end, ce));
                var step = (w1 - w0) / Math.max(1, parts.length);
                for (var pi = 0; pi < parts.length; pi++) {
                    var n = norm(parts[pi]);
                    if (!n) continue;
                    toks.push({ t: n, ci: ci, s: w0 + pi * step, e: w0 + (pi + 1) * step, capFirst: first && pi === 0 && Math.abs(w0 - cs) < 0.06 });
                    first = false;
                }
            }
        }
        return toks;
    }

    function tokenizeWords(words) {
        var toks = [];
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            var parts = String(w.text || '').split(/\s+/).filter(Boolean);
            var step = (num(w.end) - num(w.start)) / Math.max(1, parts.length);
            for (var k = 0; k < parts.length; k++) {
                var n = norm(parts[k]);
                if (!n) continue;
                toks.push({ t: n, wi: i, s: num(w.start) + k * step, e: num(w.start) + (k + 1) * step });
            }
        }
        return toks;
    }

    // ------------------------------------------------------------------------------------------------
    // 2. Monotonic token alignment (blocked LCS with a max time shift) -> [[ia, ib], ...]
    // ------------------------------------------------------------------------------------------------
    function alignTokens(A, B, maxShift) {
        maxShift = maxShift || 90;
        var pairs = [];
        var BLOCK = 400;
        var ia0 = 0, ib0 = 0;
        while (ia0 < A.length && ib0 < B.length) {
            var ia1 = Math.min(A.length, ia0 + BLOCK);
            var tEnd = A[ia1 - 1].s + maxShift;
            var ib1 = ib0;
            while (ib1 < B.length && B[ib1].s <= tEnd) ib1++;
            var n = ia1 - ia0, m = ib1 - ib0;
            if (m <= 0) break;
            var W = m + 1;
            var dp = new Uint16Array((n + 1) * W);
            var ok = function (i, j) {
                var a = A[ia0 + i], b = B[ib0 + j];
                return a.t === b.t && Math.abs(a.s - b.s) < maxShift;
            };
            for (var i = n - 1; i >= 0; i--) {
                for (var j = m - 1; j >= 0; j--) {
                    var v;
                    if (ok(i, j)) v = dp[(i + 1) * W + j + 1] + 1;
                    else { var d1 = dp[(i + 1) * W + j], d2 = dp[i * W + j + 1]; v = d1 > d2 ? d1 : d2; }
                    dp[i * W + j] = v;
                }
            }
            var x = 0, y = 0, lastB = -1, lastA = -1;
            while (x < n && y < m) {
                if (ok(x, y) && dp[x * W + y] === dp[(x + 1) * W + y + 1] + 1) {
                    pairs.push([ia0 + x, ib0 + y]); lastA = x; lastB = y; x++; y++;
                } else if (dp[(x + 1) * W + y] >= dp[x * W + y + 1]) x++;
                else y++;
            }
            if (ia1 >= A.length) break;
            // continue next block right after the last confident match (keeps monotonic order)
            ia0 = ia1;
            ib0 = lastB >= 0 ? ib0 + lastB + 1 : ib0;
        }
        return pairs;
    }

    // ------------------------------------------------------------------------------------------------
    // 3. Shift segments: a cut/insert on the timeline = a persistent jump of D = old - new.
    // ------------------------------------------------------------------------------------------------
    function buildShiftSegments(anchors, jumpSec) {
        jumpSec = jumpSec || 0.35;
        // anchors: [{oa (old tok idx), nb, D, accurate}]
        var acc = anchors.filter(function (a) { return a.accurate; });
        if (acc.length < 3) acc = anchors.slice();
        // remove isolated outliers (common short words matched across a cut)
        var clean = [];
        for (var i = 0; i < acc.length; i++) {
            var p = acc[i - 1], n = acc[i + 1], a = acc[i];
            if (p && n && Math.abs(p.D - n.D) < jumpSec && Math.abs(a.D - p.D) >= jumpSec) continue;
            clean.push(a);
        }
        var segs = [];
        var cur = null;
        for (var k = 0; k < clean.length; k++) {
            var an = clean[k];
            if (!cur) { cur = { fromOa: an.oa, toOa: an.oa, Ds: [an.D] }; continue; }
            var curD = median(cur.Ds.slice(-5));
            if (Math.abs(an.D - curD) >= jumpSec) {
                // require persistence: next accurate anchor agrees with the new D (or this is the last one)
                var nx = clean[k + 1];
                if (!nx || Math.abs(nx.D - an.D) < jumpSec) {
                    segs.push(cur);
                    cur = { fromOa: an.oa, toOa: an.oa, Ds: [an.D] };
                    continue;
                }
                continue; // transient outlier
            }
            cur.toOa = an.oa;
            cur.Ds.push(an.D);
        }
        if (cur) segs.push(cur);
        segs.forEach(function (s) { s.D = median(s.Ds); });
        return segs;
    }

    function segmentForOldTok(segs, oa) {
        var best = null;
        for (var i = 0; i < segs.length; i++) {
            if (oa >= segs[i].fromOa && oa <= segs[i].toOa) return i;
            if (segs[i].fromOa <= oa) best = i;
        }
        return best;
    }

    /**
     * realignCaptions(oldCaps, newWords, opts) -> { captions, dropped, stats }
     * opts.timelineEnd (sec) — captions are clamped / dropped beyond it.
     */
    function realignCaptions(oldCaps, newWords, opts) {
        opts = opts || {};
        var caps = (oldCaps || []).filter(function (c) { return c && String(c.text || '').trim(); })
            .slice().sort(function (a, b) { return num(a.start) - num(b.start); });
        var A = tokenizeCaptions(caps);
        var B = tokenizeWords(newWords || []);
        var pairs = alignTokens(A, B, opts.maxShiftSec || 90);
        var anchors = pairs.map(function (p) {
            return { oa: p[0], nb: p[1], D: A[p[0]].s - B[p[1]].s, accurate: !!A[p[0]].capFirst };
        });
        var segs = buildShiftSegments(anchors, opts.jumpSec);
        var matchedNew = {};
        pairs.forEach(function (p) { matchedNew[p[1]] = true; });

        var capTokIdx = {};
        A.forEach(function (t, i) { (capTokIdx[t.ci] = capTokIdx[t.ci] || []).push(i); });
        var anchorByOa = {};
        anchors.forEach(function (a) { anchorByOa[a.oa] = a; });

        function prevAnchor(oa) { for (var i = anchors.length - 1; i >= 0; i--) if (anchors[i].oa < oa) return anchors[i]; return null; }
        function nextAnchor(oa) { for (var i = 0; i < anchors.length; i++) if (anchors[i].oa > oa) return anchors[i]; return null; }
        function gapOverlap(ns, ne, fromNb, toNb, capToks) {
            var ov = 0;
            for (var j = fromNb + 1; j < toNb; j++) {
                if (matchedNew[j]) continue;
                var b = B[j];
                if (capToks && !capToks.some(function (ct) { return tokensCompatible(ct, b.t); })) continue;
                var o = Math.min(ne + 0.15, b.e) - Math.max(ns - 0.15, b.s);
                if (o > 0) ov += o;
            }
            return ov;
        }

        var out = [], dropped = [];
        var tlEnd = num(opts.timelineEnd, Infinity) || Infinity;
        for (var ci = 0; ci < caps.length; ci++) {
            var cap = caps[ci];
            var toks = capTokIdx[ci] || [];
            var matched = toks.filter(function (ti) { return anchorByOa[ti]; });
            var D = null, how = '';
            if (matched.length) {
                var votes = {};
                matched.forEach(function (ti) { var si = segmentForOldTok(segs, ti); if (si != null) votes[si] = (votes[si] || 0) + 1; });
                var bestSeg = null, bestV = -1;
                Object.keys(votes).forEach(function (k) { if (votes[k] > bestV) { bestV = votes[k]; bestSeg = +k; } });
                D = bestSeg != null ? segs[bestSeg].D : median(matched.map(function (ti) { return anchorByOa[ti].D; }));
                how = 'anchored';
            } else if (toks.length) {
                var capToks = toks.map(function (ti) { return A[ti].t; });
                var pa = prevAnchor(toks[0]), na = nextAnchor(toks[toks.length - 1]);
                var sp = pa ? segmentForOldTok(segs, pa.oa) : null;
                var sn = na ? segmentForOldTok(segs, na.oa) : null;
                var Dp = sp != null ? segs[sp].D : (pa ? pa.D : null);
                var Dn = sn != null ? segs[sn].D : (na ? na.D : null);
                if (Dp != null && Dn != null && Math.abs(Dp - Dn) < 0.3) {
                    // inside one continuous piece of the edited timeline, but the gap must still contain speech
                    // same continuous piece: speech text may differ (English/Franco conversions) → any spoken overlap keeps it
                    var g0 = gapOverlap(num(cap.start) - Dp, num(cap.end) - Dp, pa.nb, na.nb, null);
                    if (g0 > 0 || (na.nb - pa.nb) <= 1) { D = Dp; how = 'interpolated'; }
                } else {
                    var cands = [];
                    if (Dp != null) cands.push(Dp);
                    if (Dn != null) cands.push(Dn);
                    var best = null, bestOv = 0;
                    cands.forEach(function (d) {
                        var ov = gapOverlap(num(cap.start) - d, num(cap.end) - d, pa ? pa.nb : -1, na ? na.nb : B.length, capToks);
                        if (ov > bestOv) { bestOv = ov; best = d; }
                    });
                    if (best != null && bestOv >= 0.05) { D = best; how = 'boundary'; }
                }
            }
            if (D == null) { dropped.push({ text: cap.text, start: num(cap.start), end: num(cap.end), reason: 'speech_deleted' }); continue; }
            var ns = r3(num(cap.start) - D), ne = r3(num(cap.end) - D);
            if (ns >= tlEnd - 0.05) { dropped.push({ text: cap.text, start: num(cap.start), end: num(cap.end), reason: 'beyond_timeline_end' }); continue; }
            if (ns < 0) ns = 0;
            if (ne > tlEnd) ne = r3(tlEnd);
            var nc = {};
            for (var key in cap) if (Object.prototype.hasOwnProperty.call(cap, key)) nc[key] = cap[key];
            nc.start = ns; nc.end = Math.max(ne, r3(ns + 0.08));
            if ('acousticStart' in cap) nc.acousticStart = nc.start;
            if ('acousticEnd' in cap) nc.acousticEnd = nc.end;
            if (Array.isArray(cap.words)) {
                nc.words = cap.words.map(function (w) {
                    var nw = {};
                    for (var k2 in w) if (Object.prototype.hasOwnProperty.call(w, k2)) nw[k2] = w[k2];
                    if (w.start != null) nw.start = r3(Math.max(0, num(w.start) - D));
                    if (w.end != null) nw.end = r3(Math.max(0, num(w.end) - D));
                    if ('acousticStart' in w) nw.acousticStart = nw.start;
                    if ('acousticEnd' in w) nw.acousticEnd = nw.end;
                    return nw;
                });
            }
            nc.realignShiftSec = r3(D);
            nc.realignMode = how;
            out.push(nc);
        }
        out.sort(function (a, b) { return a.start - b.start; });
        for (var q = 1; q < out.length; q++) {
            if (out[q - 1].end > out[q].start) out[q - 1].end = r3(Math.max(out[q - 1].start + 0.06, out[q].start));
        }
        out.forEach(function (c, i) { if (c.id != null) c.id = i + 1; });
        var shifts = segs.map(function (s) { return { fromOldSec: r3(A[s.fromOa].s), toOldSec: r3(A[s.toOa].e), shiftSec: r3(s.D) }; });
        var maxAbs = 0;
        out.forEach(function (c) { maxAbs = Math.max(maxAbs, Math.abs(c.realignShiftSec)); });
        return {
            captions: out,
            dropped: dropped,
            stats: {
                oldCount: caps.length,
                newCount: out.length,
                droppedCount: dropped.length,
                oldTokens: A.length,
                newTokens: B.length,
                matchedTokens: pairs.length,
                matchRatio: A.length ? r3(pairs.length / A.length) : 0,
                segments: shifts,
                maxShiftSec: r3(maxAbs),
                changed: dropped.length > 0 || maxAbs > 0.08
            }
        };
    }

    // ------------------------------------------------------------------------------------------------
    // 4. Premiere transcript JSON (same schema as AnyheroesproData *_AnyheroesproAI.json)
    // ------------------------------------------------------------------------------------------------
    function buildPremiereTranscriptJson(items, meta) {
        meta = meta || {};
        var segments = [];
        var mode = meta.mode || 'captions'; // 'captions' -> one segment per caption, 'words' -> sentence-ish groups of words
        if (mode === 'words') {
            var cur = [];
            var flush = function () {
                if (!cur.length) return;
                cur[cur.length - 1].eos = true;
                var st = cur[0].start, last = cur[cur.length - 1];
                segments.push({ start: st, duration: r3(Math.max(0.05, last.start + last.duration - st)), speaker: cur[0]._sp || 'speaker_00', words: cur.map(function (w) { return { text: w.text, start: w.start, duration: w.duration, eos: !!w.eos, confidence: w.confidence, tags: [], type: 'word' }; }) });
                cur = [];
            };
            for (var i = 0; i < items.length; i++) {
                var w = items[i];
                var ws = r3(num(w.start)), wd = r3(Math.max(0.04, num(w.end) - num(w.start)));
                var sp = String(w.speaker || 'speaker_00').replace(/^speaker_(\d)$/, 'speaker_0$1');
                var prev = cur[cur.length - 1];
                if (prev && (ws - (prev.start + prev.duration) > 0.7 || prev._sp !== sp || cur.length >= 14 || /[.\u061F?!]$/.test(prev.text))) flush();
                cur.push({ text: String(w.text), start: ws, duration: wd, eos: false, confidence: num(w.confidence, 0.99), _sp: sp });
            }
            flush();
        } else {
            for (var c = 0; c < items.length; c++) {
                var cap = items[c];
                var cs = r3(num(cap.start)), cd = r3(Math.max(0.05, num(cap.end) - num(cap.start)));
                segments.push({ start: cs, duration: cd, speaker: 'speaker_00', words: [{ text: String(cap.text || '').trim(), start: cs, duration: cd, eos: true, confidence: 0.99, tags: [], type: 'word' }] });
            }
        }
        var speakersSeen = {};
        segments.forEach(function (s) { speakersSeen[s.speaker] = true; });
        var speakers = Object.keys(speakersSeen).sort().map(function (id, i) { return { id: id, name: 'Speaker ' + (i + 1) }; });
        var lastSeg = segments[segments.length - 1];
        return {
            language: meta.language || 'ar',
            segments: segments,
            speakers: speakers.length ? speakers : [{ id: 'speaker_00', name: 'Speaker 1' }],
            _cvp: {
                timelineFingerprint: meta.timelineFingerprint || '',
                engineId: meta.engineId || 'fal-scribe-v2',
                engineLabel: meta.engineLabel || 'anyheroespro AI (Direct Sync)',
                languageCode: meta.language || 'ar',
                sourceMode: 'active-timeline',
                transcribedAt: meta.transcribedAt || new Date().toISOString(),
                durationSec: r3(num(meta.durationSec) || (lastSeg ? lastSeg.start + lastSeg.duration : 0)),
                cvpVersion: meta.cvpVersion || '3.3.2',
                precisionTier: 'word',
                sourceSequenceName: meta.sequenceName || '',
                inPointOffsetSec: 0,
                realignedAfterUserEdit: !!meta.realigned,
                realignStats: meta.realignStats || undefined
            }
        };
    }

    function timelineSignature(slices) {
        var s = (slices || []).map(function (c) { return [r3(num(c.start)), r3(num(c.end)), r3(num(c.inPoint)), r3(num(c.outPoint))].join(','); }).join('|');
        var h = 0;
        for (var k = 0; k < s.length; k++) h = ((h << 5) - h + s.charCodeAt(k)) | 0;
        return (slices || []).length + ':' + (h >>> 0).toString(16);
    }

    /**
     * Build an editorial lesson from what the user deleted (for AnyheroesproMontageMemory.addLesson).
     */
    function buildDeletionLesson(dropped, family) {
        var texts = (dropped || []).filter(function (d) { return d.reason === 'speech_deleted'; }).map(function (d) { return String(d.text || '').trim(); }).filter(Boolean);
        if (!texts.length) return null;
        var sample = texts.slice(0, 8).join(' / ');
        return {
            family: family || '*',
            weight: 7,
            source: 'user_timeline_edit',
            rule: 'المستخدم حذف يدوياً من المونتاج كلام زي: «' + sample + '» — ده كلام جانبي/توجيهي للكاميرا؛ احذف النوع ده تلقائياً في المونتاجات الجاية، وبعد أي حذف يدوي أعد ضبط الكابشن على التايم لاين المعدّل بدل الكابشن القديم.',
            mistake: 'المونتاج الأوتوماتيك سابه والكابشن فضل بالتوقيت القديم'
        };
    }

    var api = {
        norm: norm,
        remapWordsToEditedTimeline: remapWordsToEditedTimeline,
        tokenizeCaptions: tokenizeCaptions,
        alignTokens: alignTokens,
        buildShiftSegments: buildShiftSegments,
        realignCaptions: realignCaptions,
        tokensCompatible: tokensCompatible,
        buildPremiereTranscriptJson: buildPremiereTranscriptJson,
        timelineSignature: timelineSignature,
        buildDeletionLesson: buildDeletionLesson
    };

    // ================================================================================================
    // CEP orchestrator (panel only): read the edited timeline → realign upstream captions + Add Captions
    // chunks → rewrite AnyheroesproData transcript files → teach the montage memory. Never touches the timeline.
    // ================================================================================================
    function _st() {
        try { if (typeof _state !== 'undefined' && _state) return _state; } catch (_) {}
        return (typeof window !== 'undefined' && window._state) ? window._state : null;
    }
    function _base(p) { return String(p || '').split(/[\\/]/).pop().toLowerCase(); }
    function _evalJsx(script, ms) {
        return new Promise(function (resolve) {
            var done = false;
            var timer = setTimeout(function () { if (!done) { done = true; resolve(''); } }, ms || 15000);
            try {
                var cs = (typeof window !== 'undefined' && window.csInterface) || new CSInterface();
                cs.evalScript(script, function (r) { if (!done) { done = true; clearTimeout(timer); resolve(r); } });
            } catch (e) { if (!done) { done = true; clearTimeout(timer); resolve(''); } }
        });
    }
    var READ_TIMELINE_JSX = '(function(){try{var s=app.project.activeSequence;if(!s)return "";' +
        'var o={name:s.name,id:String(s.sequenceID),a1:[],end:0};' +
        'for(var v=0;v<s.videoTracks.numTracks;v++){var tv=s.videoTracks[v];for(var i=0;i<tv.clips.numItems;i++){var e=tv.clips[i].end.seconds;var nm=String(tv.clips[i].name||"");if(!/^caption_\\d+/i.test(nm)&&e>o.end)o.end=e;}}' +
        'for(var a=0;a<s.audioTracks.numTracks;a++){var ta=s.audioTracks[a];for(var j=0;j<ta.clips.numItems;j++){var c=ta.clips[j];var mp="";try{mp=c.projectItem?String(c.projectItem.getMediaPath()):"";}catch(e2){}' +
        'o.a1.push({t:a,start:c.start.seconds,end:c.end.seconds,inPoint:c.inPoint.seconds,outPoint:c.outPoint.seconds,mediaPath:mp});}}' +
        'return JSON.stringify(o);}catch(e){return "";}})()';

    function _transcriptsDirs() {
        var out = [];
        try {
            var fs = require('fs'), path = require('path'), os = require('os');
            var dir = path.join(os.homedir(), '.anyheroespro', 'transcripts');
            fs.mkdirSync(dir, { recursive: true });
            out.push(dir);
        } catch (_) {}
        return out;
    }
    function _safeStem(name) { return String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, '_').slice(0, 60) || 'Anyheroespro_AI'; }

    function _writeTranscriptFiles(seqName, realignedCaps, rawWords, stats, sourceSeqName, sourceDur, timelineEnd) {
        var written = [];
        try {
            var fs = require('fs'), path = require('path');
            var dirs = _transcriptsDirs();
            var montageJson = buildPremiereTranscriptJson(realignedCaps, { sequenceName: seqName, durationSec: timelineEnd, realigned: true, realignStats: { droppedCount: stats.droppedCount, segments: stats.segments } });
            var srcJson = null;
            if (sourceSeqName && Array.isArray(rawWords) && rawWords.length) {
                // Raw stage = Zero Word Drop: the source transcript keeps every spoken word in source-sequence time.
                srcJson = buildPremiereTranscriptJson(rawWords.map(function (w) { return { text: w.text || w.word, start: w.start, end: w.end, speaker: w.speaker || w.speaker_id, confidence: w.confidence }; }), { mode: 'words', sequenceName: sourceSeqName, durationSec: sourceDur || 0 });
            }
            dirs.forEach(function (d) {
                var p1 = path.join(d, _safeStem(seqName) + '_AnyheroesproAI.json');
                try { if (fs.existsSync(p1)) fs.copyFileSync(p1, p1.replace(/\.json$/, '.before_realign.bak')); } catch (_) {}
                fs.writeFileSync(p1, JSON.stringify(montageJson, null, 2), 'utf8');
                written.push(p1);
                if (srcJson) {
                    var p2 = path.join(d, _safeStem(sourceSeqName) + '_AnyheroesproAI.json');
                    try { if (fs.existsSync(p2) && !fs.existsSync(p2.replace(/\.json$/, '.before_realign.bak'))) fs.copyFileSync(p2, p2.replace(/\.json$/, '.before_realign.bak')); } catch (_) {}
                    fs.writeFileSync(p2, JSON.stringify(srcJson, null, 2), 'utf8');
                    written.push(p2);
                }
            });
        } catch (e) { written.push('ERR ' + (e && e.message)); }
        return written;
    }

    function _pushToAnyheroesproChat(seqName, seqId, caps) {
        try {
            if (typeof window !== 'undefined' && window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setCaptions === 'function') {
                window.AnyheroesproSharedState.setCaptions(caps, { sequenceId: seqId, sequenceName: seqName, source: 'captionRealign', isPostMontage: true });
                return true;
            }
        } catch (_) {}
        return false;
    }

    /**
     * window.anyheroesproRealignCaptionsToEditedTimeline(opts)
     *  opts.realignChunks (default true): also realign Add Captions edited chunks (keeps the user's in-tab edits).
     *  opts.writeFiles (default true), opts.learn (default true), opts.reason (string, for logs)
     *  → { success, changed, skipped?, reason?, stats, dropped, files, sequenceName }
     */
    async function realignCaptionsToEditedTimelineLive(opts) {
        opts = opts || {};
        var st = _st();
        if (!st) return { success: false, skipped: true, reason: 'no_state' };
        var cache = st.sessionSuperAnyheroesproCache || (typeof window !== 'undefined' && window._anyheroesproSessionCache) || null;
        var rawWords = cache && Array.isArray(cache.rawWords) ? cache.rawWords : [];
        if (!rawWords.length) return { success: false, skipped: true, reason: 'no_raw_words' };
        var masterBase = _base(cache.enhancedMasterAudioPath || cache.audioPath || '');
        if (!masterBase) return { success: false, skipped: true, reason: 'no_master_audio' };

        var tlRaw = await _evalJsx(READ_TIMELINE_JSX, opts.timeoutMs || 20000);
        var tl = null; try { tl = JSON.parse(tlRaw); } catch (_) {}
        if (!tl) return { success: false, skipped: true, reason: 'no_active_sequence' };
        if (opts.targetSequenceName && tl.name !== opts.targetSequenceName) return { success: false, skipped: true, reason: 'active_sequence_mismatch', active: tl.name };
        var slices = (tl.a1 || []).filter(function (c) { return _base(c.mediaPath) === masterBase; });
        if (!slices.length) return { success: false, skipped: true, reason: 'master_audio_not_on_timeline', sequenceName: tl.name };
        var minTrack = Math.min.apply(null, slices.map(function (c) { return c.t; }));
        slices = slices.filter(function (c) { return c.t === minTrack; }).sort(function (a, b) { return a.start - b.start; });
        var sig = timelineSignature(slices);

        var rm = remapWordsToEditedTimeline(rawWords, slices);
        var useSb = Boolean(st.superAnyheroesproFinalCaptionsReady && Array.isArray(st.superAnyheroesproReorderedCaptions) && st.superAnyheroesproReorderedCaptions.length);
        var upstream = useSb ? st.superAnyheroesproReorderedCaptions : (Array.isArray(st.currentCaptions) ? st.currentCaptions : []);
        if (!upstream.length) return { success: false, skipped: true, reason: 'no_captions' };
        var tlEnd = Number(tl.end) || slices[slices.length - 1].end;
        var res = realignCaptions(upstream, rm.words, { timelineEnd: tlEnd });

        // Safety: never wipe captions on a weak match (different video / different transcript).
        if (res.stats.matchRatio < 0.55 || res.stats.newCount < upstream.length * 0.6) {
            return { success: false, skipped: true, reason: 'low_confidence_match', stats: res.stats, sequenceName: tl.name };
        }

        var chunkStats = null;
        var gcs = (typeof window !== 'undefined') ? window.g_captions_styled : null;
        if (opts.realignChunks !== false && gcs && gcs.editedCaptions && Array.isArray(gcs.editedCaptions.chunks) && gcs.editedCaptions.chunks.length) {
            var cr = realignCaptions(gcs.editedCaptions.chunks, rm.words, { timelineEnd: tlEnd });
            if (cr.stats.matchRatio >= 0.55 && cr.stats.newCount >= gcs.editedCaptions.chunks.length * 0.6) {
                if (cr.stats.changed) {
                    gcs.editedCaptions.chunks = cr.captions.map(function (c) { delete c.realignShiftSec; delete c.realignMode; return c; });
                    try { if (typeof gcs.pushHistory === 'function') gcs.pushHistory(); } catch (_) {}
                }
                chunkStats = cr.stats;
            }
        }

        var files = [];
        if (res.stats.changed) {
            var newCaps = res.captions;
            if (useSb) { st.superAnyheroesproReorderedCaptions = newCaps; st.superAnyheroesproMontageUpdatedAt = Date.now(); }
            st.currentCaptions = newCaps;
            try {
                if (typeof window.buildChoreographyHitsFromCaptions === 'function') {
                    var prof = (st.postMontageChoreography && st.postMontageChoreography.masterProfile) || 'anyheroespro_master_1';
                    st.postMontageChoreography = { captions: newCaps, choreographyHits: window.buildChoreographyHitsFromCaptions(newCaps, prof), masterProfile: prof, source: 'captionRealign', updatedAt: Date.now() };
                }
            } catch (_) {}
            try {
                if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setCaptions === 'function') {
                    window.AnyheroesproSharedState.setCaptions(newCaps, { source: 'captionRealign', overwriteManualEdits: true, isPostMontage: true });
                }
            } catch (_) {}
            if (gcs) gcs._loadedFeedSig = '';
        }
        if (opts.writeFiles !== false && (res.stats.changed || opts.forceWrite)) {
            var orig = st.originalSourceSnapshot || {};
            files = _writeTranscriptFiles(tl.name, res.captions, rawWords, res.stats, orig.sequenceName || '', Number(orig.duration || orig.sequenceDuration) || 0, tlEnd);
            _pushToAnyheroesproChat(tl.name, tl.id, res.captions);
        }
        var lesson = null;
        if (opts.learn !== false && res.dropped.length && typeof window !== 'undefined' && window.AnyheroesproMontageMemory && typeof window.AnyheroesproMontageMemory.addLesson === 'function') {
            var fam = (st.lastMontageFamily) || (st.superAnyheroesproPlan && st.superAnyheroesproPlan._options && st.superAnyheroesproPlan._options._montageMemoryFamily) || 'event_conference';
            var L = buildDeletionLesson(res.dropped, fam);
            if (L && st._anyheroesproLastRealignLessonSig !== sig) { try { lesson = window.AnyheroesproMontageMemory.addLesson(L); st._anyheroesproLastRealignLessonSig = sig; } catch (_) {} }
        }
        st._anyheroesproCaptionTimelineSig = sig;
        var out = { success: true, changed: res.stats.changed || Boolean(chunkStats && chunkStats.changed), sequenceName: tl.name, timelineSig: sig, stats: res.stats, chunkStats: chunkStats, dropped: res.dropped, files: files, lesson: lesson ? lesson.id : null, reason: opts.reason || '' };
        try { console.log('[AnyheroesproCaptionRealign]', JSON.stringify({ seq: tl.name, changed: out.changed, dropped: res.dropped.length, segments: res.stats.segments, chunk: chunkStats && { n: chunkStats.newCount, dropped: chunkStats.droppedCount } })); } catch (_) {}
        return out;
    }
    api.realignCaptionsToEditedTimelineLive = realignCaptionsToEditedTimelineLive;

    if (typeof window !== 'undefined') {
        window.AnyheroesproCaptionRealign = Object.assign(window.AnyheroesproCaptionRealign || {}, api);
        window.anyheroesproRealignCaptionsToEditedTimeline = realignCaptionsToEditedTimelineLive;
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
