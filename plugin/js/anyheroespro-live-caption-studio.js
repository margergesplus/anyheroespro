/**
 * ═══════════════════════════════════════════════════════════════════════════
 * anyheroespro Live Caption Studio v1.0 — Real-Audio Waveform + 60fps Kinetic Motion
 * Preview + Omnidirectional Session Sync Bus
 * ═══════════════════════════════════════════════════════════════════════════
 * - Plays real timeline/enhanced audio via memory-safe Blob ObjectURL
 * - Parses 8/16/24/32-bit PCM & IEEE Float WAV waveforms in <15ms
 * - Renders 60fps animated captions (Pop Spring, Karaoke Box, Slide Up,
 *   Acoustic Glow, Golden Static) with Arabic+English BiDi layout
 * - Keeps start/end timestamps 100% immutable on text edits (AGENTS.md Rule 31.3)
 * - Propagates every edit across _state.currentCaptions, superAnyheroesproReorderedCaptions,
 *   sessionSuperAnyheroesproCache, AnyheroesproSharedState, Add Captions, anyheroespro Chat, & disk SRT
 * ═══════════════════════════════════════════════════════════════════════════
 */
(function (root, factory) {
    var api = factory(root);
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.AnyheroesproLiveCaptionStudio = api;
    }
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
    'use strict';

    function _getNodeRequire() {
        if (typeof require === 'function') return require;
        if (root && typeof root.require === 'function') return root.require;
        return null;
    }

    // ── Crisp Inline SVG Icons (Lucide 24x24, stroke=2, zero emoji icons) ──
    var ICONS = {
        studio: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 11h2"/><path d="M11 9h6"/><path d="M7 14h10"/></svg>',
        play: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
        pause: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
        prev: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>',
        next: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>',
        loop: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
        wave: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h2"/><path d="M6 8v8"/><path d="M10 4v16"/><path d="M14 7v10"/><path d="M18 9v6"/><path d="M22 12h-2"/></svg>',
        refresh: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>',
        save: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
        film: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>',
        undo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
        redo: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>',
        expand: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
        shrink: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
        search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
        star: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        clock: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
        scissors: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
        merge: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/></svg>',
        plus: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
        trash: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
        link: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
        headphone: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
        sparkles: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>'
    };

    // ── Pure Utility & Data Integrity Functions ──

    function sanitizeCaptionTextForDisplay(text) {
        if (text === null || text === undefined) return '';
        return String(text)
            .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E\uFFFD]/g, '')
            .replace(/\[(?:يُراجع سمعياً|الاسم يُراجع)\]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function deepCloneCaptions(list) {
        if (!Array.isArray(list)) return [];
        return list.map(function (c, idx) {
            var copy = Object.assign({}, c);
            copy.id = idx + 1;
            copy.text = sanitizeCaptionTextForDisplay(copy.text);
            copy.start = Math.max(0, Number(copy.start) || 0);
            copy.end = Math.max(copy.start + 0.05, Number(copy.end) || (copy.start + 0.35));
            copy.important = Boolean(copy.important);
            if (copy.smartRulesOption5 === undefined) copy.smartRulesOption5 = true;
            if (copy.atomicOption5 === undefined) copy.atomicOption5 = true;
            if (Array.isArray(c.words)) {
                copy.words = c.words.map(function (w) { return Object.assign({}, w); });
            }
            return copy;
        });
    }

    /**
     * Rule 31.3 Immutable Timestamps on Text Edit:
     * Modifies ONLY text & review flags while keeping start, end, sourceStart, sourceEnd 100% untouched.
     */
    function updateCueTextImmutableTime(cues, cueIndex, newText) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length) return next;
        var orig = cues[cueIndex];
        var cleaned = sanitizeCaptionTextForDisplay(newText);
        next[cueIndex].text = cleaned;
        // Strictly preserve exact original floating-point timestamps
        next[cueIndex].start = Number(orig.start);
        next[cueIndex].end = Number(orig.end);
        if (orig.sourceStart !== undefined) next[cueIndex].sourceStart = orig.sourceStart;
        if (orig.sourceEnd !== undefined) next[cueIndex].sourceEnd = orig.sourceEnd;
        next[cueIndex].manualEdited = true;
        next[cueIndex].needsAuditoryReview = false;
        next[cueIndex].properNounNeedsConfirm = false;
        return next;
    }

    function toggleCueKeyword(cues, cueIndex) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length) return next;
        next[cueIndex].important = !next[cueIndex].important;
        next[cueIndex].manualEdited = true;
        return next;
    }

    function nudgeCueTiming(cues, cueIndex, field, deltaSec) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length) return next;
        var item = next[cueIndex];
        var d = Number(deltaSec) || 0;
        if (field === 'start') {
            var ns = Math.max(0, Number((item.start + d).toFixed(3)));
            if (ns > item.end - 0.08) ns = Math.max(0, Number((item.end - 0.08).toFixed(3)));
            item.start = ns;
        } else if (field === 'end') {
            var ne = Math.max(item.start + 0.08, Number((item.end + d).toFixed(3)));
            item.end = ne;
        }
        item.timingAdjusted = true;
        item.manualEdited = true;
        return next;
    }

    function splitCueAtMiddleOrCursor(cues, cueIndex, cursorCharOffset) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length) return next;
        var item = next[cueIndex];
        var txt = String(item.text || '').trim();
        var tokens = txt.split(/\s+/).filter(Boolean);
        if (tokens.length < 2) return next;

        var splitWordIdx = Math.floor(tokens.length / 2);
        if (typeof cursorCharOffset === 'number' && cursorCharOffset > 0 && cursorCharOffset < txt.length) {
            var running = 0;
            for (var i = 0; i < tokens.length - 1; i++) {
                running += tokens[i].length + 1;
                if (cursorCharOffset <= running) {
                    splitWordIdx = i + 1;
                    break;
                }
            }
        }
        splitWordIdx = Math.max(1, Math.min(tokens.length - 1, splitWordIdx));

        var part1Text = tokens.slice(0, splitWordIdx).join(' ');
        var part2Text = tokens.slice(splitWordIdx).join(' ');
        var ratio = part1Text.length / Math.max(1, txt.length);
        ratio = Math.max(0.2, Math.min(0.8, ratio));
        var dur = Math.max(0.16, item.end - item.start);
        var midTime = Number((item.start + dur * ratio).toFixed(3));

        var c1 = Object.assign({}, item, {
            text: part1Text,
            start: item.start,
            end: midTime,
            manualEdited: true
        });
        var c2 = Object.assign({}, item, {
            text: part2Text,
            start: midTime,
            end: item.end,
            uid: (item.uid || ('cue_' + cueIndex)) + '_b',
            manualEdited: true
        });
        next.splice(cueIndex, 1, c1, c2);
        return next.map(function (c, idx) { c.id = idx + 1; return c; });
    }

    function mergeCueWithNext(cues, cueIndex) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length - 1) return next;
        var a = next[cueIndex];
        var b = next[cueIndex + 1];
        var merged = Object.assign({}, a, {
            text: sanitizeCaptionTextForDisplay(a.text + ' ' + b.text),
            start: Math.min(a.start, b.start),
            end: Math.max(a.end, b.end),
            important: Boolean(a.important || b.important),
            manualEdited: true
        });
        next.splice(cueIndex, 2, merged);
        return next.map(function (c, idx) { c.id = idx + 1; return c; });
    }

    function insertCueAfter(cues, cueIndex, defaultText) {
        var next = deepCloneCaptions(cues);
        if (next.length === 0) {
            return [{
                id: 1,
                text: sanitizeCaptionTextForDisplay(defaultText || 'نص جديد'),
                start: 0,
                end: 1.0,
                important: false,
                smartRulesOption5: true,
                atomicOption5: true,
                manualEdited: true
            }];
        }
        var safeIdx = Math.max(0, Math.min(next.length - 1, cueIndex));
        var cur = next[safeIdx];
        var nxt = next[safeIdx + 1];
        var newStart = cur.end;
        var newEnd = nxt ? Math.max(newStart + 0.25, Math.min(newStart + 0.85, nxt.start)) : Number((newStart + 0.75).toFixed(3));
        if (nxt && newEnd > nxt.start && nxt.end - nxt.start > 0.35) {
            newEnd = Number((newStart + 0.25).toFixed(3));
        }
        var inserted = {
            id: safeIdx + 2,
            text: sanitizeCaptionTextForDisplay(defaultText || '...'),
            start: Number(newStart.toFixed(3)),
            end: Number(newEnd.toFixed(3)),
            important: false,
            smartRulesOption5: true,
            atomicOption5: true,
            manualEdited: true
        };
        next.splice(safeIdx + 1, 0, inserted);
        return next.map(function (c, idx) { c.id = idx + 1; return c; });
    }

    function deleteCueAt(cues, cueIndex) {
        var next = deepCloneCaptions(cues);
        if (cueIndex < 0 || cueIndex >= next.length) return next;
        next.splice(cueIndex, 1);
        return next.map(function (c, idx) { c.id = idx + 1; return c; });
    }

    /**
     * Converts Add Captions styled chunks back into canonical anyheroespro captions
     * while preserving metadata (ASR candidates, speaker, sourceStart/End) where timestamps match.
     */
    function convertAddCaptionsChunksToAnyheroesproCaptions(chunks, referenceCaptions) {
        if (!Array.isArray(chunks)) return [];
        var refList = Array.isArray(referenceCaptions) ? referenceCaptions : [];
        var out = [];
        for (var i = 0; i < chunks.length; i++) {
            var ch = chunks[i];
            if (!ch) continue;
            var txt = '';
            var isImp = Boolean(ch.important);
            if (Array.isArray(ch.words) && ch.words.length > 0) {
                txt = ch.words.map(function (w) { return w && w.text ? String(w.text).trim() : ''; }).filter(Boolean).join(' ');
                if (ch.words.some(function (w) { return w && w.important; })) isImp = true;
            } else {
                txt = String(ch.text || '').trim();
            }
            txt = sanitizeCaptionTextForDisplay(txt);
            if (!txt) continue;

            var st = Number(ch.start);
            var en = Number(ch.end);
            if (isNaN(st)) st = 0;
            if (isNaN(en) || en <= st) en = st + 0.25;

            var matchedRef = null;
            for (var r = 0; r < refList.length; r++) {
                var rc = refList[r];
                if (Math.abs((Number(rc.start) || 0) - st) < 0.04 && Math.abs((Number(rc.end) || 0) - en) < 0.04) {
                    matchedRef = rc;
                    break;
                }
            }
            var base = matchedRef ? Object.assign({}, matchedRef) : {};
            out.push(Object.assign(base, {
                id: out.length + 1,
                text: txt,
                start: st,
                end: en,
                important: isImp,
                smartRulesOption5: true,
                atomicOption5: true,
                manualEdited: matchedRef ? (matchedRef.text !== txt || matchedRef.important !== isImp || Boolean(matchedRef.manualEdited)) : true
            }));
        }
        return out;
    }

    /**
     * Ultra-fast pure JS RIFF/WAVE PCM & Float peak extractor (<15ms for multi-minute WAVs).
     */
    function parseWavPeaksFromBuffer(buf, bucketCount) {
        var numBuckets = Math.max(32, Number(bucketCount) || 560);
        if (!buf || buf.length < 44) {
            return { ok: false, peaks: [], durationSec: 0, sampleRate: 0 };
        }
        var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
        var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

        var riff = String.fromCharCode(u8[0], u8[1], u8[2], u8[3]);
        var wave = String.fromCharCode(u8[8], u8[9], u8[10], u8[11]);
        if (riff !== 'RIFF' || wave !== 'WAVE') {
            return { ok: false, peaks: [], durationSec: 0, sampleRate: 0 };
        }

        var audioFormat = 1;
        var numChannels = 1;
        var sampleRate = 48000;
        var bitsPerSample = 16;
        var dataOffset = -1;
        var dataByteLen = 0;

        var pos = 12;
        while (pos + 8 <= u8.length) {
            var chunkId = String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
            var chunkSize = dv.getUint32(pos + 4, true);
            var chunkBody = pos + 8;
            if (chunkId === 'fmt ' && chunkSize >= 16 && chunkBody + 16 <= u8.length) {
                audioFormat = dv.getUint16(chunkBody, true);
                numChannels = Math.max(1, dv.getUint16(chunkBody + 2, true));
                sampleRate = Math.max(8000, dv.getUint32(chunkBody + 4, true));
                bitsPerSample = dv.getUint16(chunkBody + 14, true);
            } else if (chunkId === 'data') {
                dataOffset = chunkBody;
                dataByteLen = Math.min(chunkSize, u8.length - chunkBody);
                break;
            }
            pos = chunkBody + chunkSize + (chunkSize % 2);
        }

        if (dataOffset < 0 || dataByteLen <= 0) {
            return { ok: false, peaks: [], durationSec: 0, sampleRate: sampleRate };
        }

        var bytesPerSample = Math.max(1, Math.floor(bitsPerSample / 8));
        var frameStride = bytesPerSample * numChannels;
        var totalFrames = Math.floor(dataByteLen / frameStride);
        if (totalFrames <= 0) {
            return { ok: false, peaks: [], durationSec: 0, sampleRate: sampleRate };
        }

        var durationSec = totalFrames / sampleRate;
        var peaks = new Array(numBuckets);
        var framesPerBucket = totalFrames / numBuckets;
        var maxGlobalPeak = 0.001;

        for (var b = 0; b < numBuckets; b++) {
            var startFrame = Math.floor(b * framesPerBucket);
            var endFrame = Math.min(totalFrames, Math.floor((b + 1) * framesPerBucket));
            if (endFrame <= startFrame) endFrame = Math.min(totalFrames, startFrame + 1);
            // Stride within bucket so huge files still parse in <12ms
            var step = Math.max(1, Math.floor((endFrame - startFrame) / 64));
            var maxAbs = 0;

            for (var f = startFrame; f < endFrame; f += step) {
                var bytePos = dataOffset + f * frameStride;
                if (bytePos + bytesPerSample > u8.length) break;
                var val = 0;
                if (audioFormat === 3 && bitsPerSample === 32) {
                    val = Math.abs(dv.getFloat32(bytePos, true));
                } else if (bitsPerSample === 16) {
                    val = Math.abs(dv.getInt16(bytePos, true)) / 32768;
                } else if (bitsPerSample === 24) {
                    var b0 = u8[bytePos];
                    var b1 = u8[bytePos + 1];
                    var b2 = u8[bytePos + 2];
                    var i24 = (b2 << 16) | (b1 << 8) | b0;
                    if (i24 & 0x800000) i24 |= ~0xFFFFFF;
                    val = Math.abs(i24) / 8388608;
                } else if (bitsPerSample === 32) {
                    val = Math.abs(dv.getInt32(bytePos, true)) / 2147483648;
                } else if (bitsPerSample === 8) {
                    val = Math.abs(u8[bytePos] - 128) / 128;
                }
                if (val > 1.5 || isNaN(val)) val = Math.min(1, Math.abs(val) || 0);
                if (val > maxAbs) maxAbs = val;
            }
            peaks[b] = maxAbs;
            if (maxAbs > maxGlobalPeak) maxGlobalPeak = maxAbs;
        }

        // Normalize gently so quiet & -16 LUFS mastered waveforms both look crisp and readable
        var normScale = maxGlobalPeak > 0.02 ? (0.96 / maxGlobalPeak) : 1;
        for (var k = 0; k < numBuckets; k++) {
            peaks[k] = Math.min(1, Number((peaks[k] * normScale).toFixed(4)));
        }

        return {
            ok: true,
            peaks: peaks,
            durationSec: Number(durationSec.toFixed(3)),
            sampleRate: sampleRate,
            bitsPerSample: bitsPerSample,
            channels: numChannels
        };
    }

    function formatTimeMs(sec) {
        var s = Math.max(0, Number(sec) || 0);
        var mins = Math.floor(s / 60);
        var rem = s - mins * 60;
        var secs = Math.floor(rem);
        var ms = Math.round((rem - secs) * 1000);
        if (ms >= 1000) { secs += 1; ms = 0; }
        return String(mins).padStart(2, '0') + ':' +
            String(secs).padStart(2, '0') + '.' +
            String(ms).padStart(3, '0');
    }

    function escapeHtmlSafe(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function isArabicStr(str) {
        return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(String(str || ''));
    }

    // ── Studio Live State ──
    var _studio = {
        mounted: false,
        mountEl: null,
        cues: [],
        activeIdx: 0,
        filterMode: 'all', // 'all' | 'discrepancy' | 'keyword' | 'edited'
        searchQuery: '',
        replaceQuery: '',
        motionPreset: 'pop_spring', // 'pop_spring' | 'karaoke_box' | 'slide_up' | 'glow_pulse' | 'golden_static'
        aspectMode: '9:16', // '9:16' | '16:9'
        theaterMode: false,
        scope: 'si', // 'si' (Super Intelligence) | 'superAnyheroespro' (final post-montage)
        audioScope: '',
        loopCue: false,
        syncPremierePlayhead: false,
        playbackRate: 1.0,
        isDirty: false,
        revision: 1,
        undoStack: [],
        redoStack: [],
        audioEl: null,
        audioBlobUrl: null,
        audioPath: '',
        audioDuration: 0,
        peaks: [],
        isPlaying: false,
        auditionWindowEnd: null,
        auditionCueIdx: -1,
        rafId: null,
        virtualTime: 0,
        virtualLastTick: 0,
        isDraggingWave: false,
        syncLock: false,
        chatSyncTimer: null,
        toastTimer: null
    };

    function _pushUndoSnapshot(cuesSnapshot) {
        var snap = deepCloneCaptions(cuesSnapshot || _studio.cues);
        _studio.undoStack.push(snap);
        if (_studio.undoStack.length > 50) _studio.undoStack.shift();
        _studio.redoStack = [];
        _updateUndoRedoUI();
    }

    function undoEdit() {
        if (_studio.undoStack.length === 0) return false;
        _studio.redoStack.push(deepCloneCaptions(_studio.cues));
        var prev = _studio.undoStack.pop();
        _studio.cues = prev;
        _studio.activeIdx = Math.max(0, Math.min(_studio.activeIdx, _studio.cues.length - 1));
        commitCaptionsEverywhere(_studio.cues, { source: 'liveStudioUndo', scope: _studio.scope, showToastMsg: 'تم التراجع وحفظ التعديل في الجلسة' });
        _renderCueList();
        _drawMotionStage(_getCurrentTimeSec());
        _drawWaveform(_getCurrentTimeSec());
        _updateUndoRedoUI();
        return true;
    }

    function redoEdit() {
        if (_studio.redoStack.length === 0) return false;
        _studio.undoStack.push(deepCloneCaptions(_studio.cues));
        var nxt = _studio.redoStack.pop();
        _studio.cues = nxt;
        _studio.activeIdx = Math.max(0, Math.min(_studio.activeIdx, _studio.cues.length - 1));
        commitCaptionsEverywhere(_studio.cues, { source: 'liveStudioRedo', scope: _studio.scope, showToastMsg: 'تمت الإعادة وحفظ التعديل في الجلسة' });
        _renderCueList();
        _drawMotionStage(_getCurrentTimeSec());
        _drawWaveform(_getCurrentTimeSec());
        _updateUndoRedoUI();
        return true;
    }

    // ── Session Disk + LocalStorage Persistence (Sequence-Scoped) ──
    function _getActiveSequenceKey() {
        try {
            if (root.AnyheroesproSharedState && typeof root.AnyheroesproSharedState.getState === 'function') {
                var st = root.AnyheroesproSharedState.getState();
                if (st && (st.sequenceId || st.sequenceName)) {
                    return String(st.sequenceId || st.sequenceName);
                }
            }
        } catch (_) {}
        return 'default_active_sequence';
    }

    // Session-only policy: edits live in memory for this panel session ONLY.
    // Closing the plugin, reloading the panel, or pressing the reload button wipes everything.
    function _persistSessionBackup() { /* intentionally session-only: no disk / localStorage writes */ }

    // One-time cleanup of legacy backups written by an earlier build (so nothing ever auto-restores)
    function _purgeLegacyPersistentBackups() {
        try {
            if (typeof localStorage !== 'undefined') localStorage.removeItem('anyheroespro_live_session_captions_v1');
        } catch (_) {}
        try {
            var reqPurge = _getNodeRequire();
            if (reqPurge) {
                var fsP = reqPurge('fs');
                var pathP = reqPurge('path');
                var osP = reqPurge('os');
                var legacy = pathP.join(osP.homedir(), '.anyheroespro', 'live_session_captions_cache.json');
                if (fsP.existsSync(legacy)) fsP.unlinkSync(legacy);
            }
        } catch (_) {}
    }

    /**
     * ═══════════════════════════════════════════════════════════════════════
     * OMNIDIRECTIONAL BACKEND SESSION COMMIT BUS
     * Propagates edited captions to EVERY subsystem in anyheroespro!
     * ═══════════════════════════════════════════════════════════════════════
     */
    function commitCaptionsEverywhere(updatedCaptions, options) {
        var opts = options || {};
        if (_studio.syncLock && !opts.forceUnlock) return _studio.cues;

        _studio.syncLock = true;
        try {
            var cleanList = deepCloneCaptions(updatedCaptions);
            _studio.cues = cleanList;
            _studio.isDirty = false;
            _studio.revision = (_studio.revision || 1) + (opts.keepRevision ? 0 : 1);

            var appState = root._state || null;
            var srtStr = '';
            if (typeof root.generateSRT === 'function') {
                try {
                    var hlColor = (typeof document !== 'undefined' && document.getElementById('highlightColor') && document.getElementById('highlightColor').value) || '#FD7D00';
                    var txColor = (typeof document !== 'undefined' && document.getElementById('textColor') && document.getElementById('textColor').value) || '#FFFFFF';
                    srtStr = root.generateSRT(cleanList, {
                        highlightColor: hlColor,
                        textColor: txColor,
                        grouping: '5',
                        smartRules: true
                    });
                } catch (_) {}
            }

            // 1. Scope-aware in-memory session update
            //    'si'        -> Super Intelligence source captions (pre-montage)
            //    'superAnyheroespro' -> SUPER anyheroespro final post-montage captions
            var scope = opts.scope || _studio.scope || _resolveDefaultScope();
            if (appState) {
                if (scope === 'superAnyheroespro') {
                    appState.superAnyheroesproReorderedCaptions = deepCloneCaptions(cleanList);
                    if (srtStr) appState.superAnyheroesproReorderedSrtContent = srtStr;
                    appState.currentCaptions = cleanList; // montage sets currentCaptions = final timeline captions
                } else {
                    if (appState.superAnyheroesproFinalCaptionsReady) {
                        // Montage already happened: SI edits only refine the source captions for the next montage run
                        appState.originalAiCaptions = deepCloneCaptions(cleanList);
                    } else {
                        appState.currentCaptions = cleanList;
                        if (Array.isArray(appState.originalAiCaptions)) {
                            appState.originalAiCaptions = deepCloneCaptions(cleanList);
                        }
                    }
                }
                if (typeof root.findSilentGaps === 'function' && appState.currentCaptions === cleanList) {
                    try { appState.silentGaps = root.findSilentGaps(cleanList); } catch (_) {}
                }

                // 2. Session In-Flight Cache (memory only) — only the cache matching this scope's timebase
                var prevCache = appState.sessionSuperAnyheroesproCache || root._anyheroesproSessionCache || null;
                var cacheIsMontage = Boolean(prevCache && prevCache.source === 'superAnyheroesproMontage');
                var shouldUpdateCache = (scope === 'superAnyheroespro') ? Boolean(cacheIsMontage || !prevCache) : !cacheIsMontage;
                if (shouldUpdateCache) {
                    var baseCache = prevCache || {};
                    var nextCache = Object.assign({}, baseCache, {
                        captions: deepCloneCaptions(cleanList),
                        rawWords: baseCache.rawWords || [],
                        audioPath: _studio.audioPath || baseCache.audioPath || appState.lastEnhancedMasterAudioPath || appState.lastAudioPath || null,
                        timestamp: Date.now(),
                        manualEditedAt: Date.now(),
                        revision: _studio.revision,
                        source: baseCache.source || 'tabAI'
                    });
                    appState.sessionSuperAnyheroesproCache = nextCache;
                    root._anyheroesproSessionCache = nextCache;
                    if (typeof root._updateSessionCacheUI === 'function') {
                        try { root._updateSessionCacheUI(); } catch (_) {}
                    }
                }
            }

            // 4. Update Result Summary UI badge if visible (SI only)
            if (typeof document !== 'undefined' && scope !== 'superAnyheroespro') {
                var sumEl = document.getElementById('resultSummary');
                if (sumEl && cleanList.length > 0) {
                    var gapCount = (appState && Array.isArray(appState.silentGaps)) ? appState.silentGaps.length : 0;
                    sumEl.textContent = '✅ ' + cleanList.length + ' كابشن (معدّل في الجلسة Rev #' + _studio.revision + ') | ' + gapCount + ' فراغ صامت';
                }
            }

            var isActiveTimelineCaptions = Boolean(appState && appState.currentCaptions === cleanList) || !appState;

            // 6. Update AnyheroesproSharedState (notifies anyheroespro Dance, Happy Caption, MCP, etc.)
            if (isActiveTimelineCaptions && root.AnyheroesproSharedState && typeof root.AnyheroesproSharedState.setCaptions === 'function') {
                try {
                    root.AnyheroesproSharedState.setCaptions(cleanList, {
                        timebase: 'timeline',
                        source: opts.source || 'liveCaptionStudio'
                    });
                } catch (_) {}
            }

            // 7. Sync into Add Captions (#tabAddCaptions) unless Add Captions itself initiated this commit
            if (isActiveTimelineCaptions && opts.source !== 'addCaptionsTab' && typeof root.initAddCaptionsFromAnyheroespro === 'function') {
                try {
                    root.initAddCaptionsFromAnyheroespro(true);
                } catch (_) {}
            }

            // 8. Refresh Pre-Delivery Audit Panel if present
            if (root.AnyheroesproVerbatimAudit && typeof root.AnyheroesproVerbatimAudit.buildPreDeliveryReport === 'function') {
                try {
                    var prevCacheForAudit = (appState && appState.sessionSuperAnyheroesproCache) || root._anyheroesproSessionCache || {};
                    var updatedAudit = root.AnyheroesproVerbatimAudit.buildPreDeliveryReport(
                        cleanList,
                        prevCacheForAudit.rawWords || [],
                        (appState && appState.lastDualEngineDiscrepancies) || [],
                        { dualEngineRan: true }
                    );
                    if (appState) appState.lastPreDeliveryReport = updatedAudit;
                } catch (_) {}
            }

            // 9. Debounced sync to anyheroespro Chat so conversational edits use the updated transcript
            if (isActiveTimelineCaptions && typeof root.syncCaptionsToAnyheroesproChat === 'function') {
                if (_studio.chatSyncTimer) clearTimeout(_studio.chatSyncTimer);
                _studio.chatSyncTimer = setTimeout(function () {
                    try { root.syncCaptionsToAnyheroesproChat(false); } catch (_) {}
                }, 280);
            }

            _updateSyncBadgeUI();
            refreshReviewButtons();
            if (opts.showToastMsg) {
                _showToast(opts.showToastMsg);
            }

            return cleanList;
        } finally {
            _studio.syncLock = false;
        }
    }

    /**
     * Bidirectional Bridge: Called by js/addCaptions.js whenever the user edits
     * words, lines, stars, splits, deletes, or undoes inside #tabAddCaptions.
     */
    function syncFromAddCaptionsChunks(chunks) {
        if (_studio.syncLock) return;
        var addScope = _resolveDefaultScope();
        var st0 = root._state || {};
        var refCaps = (addScope === 'superAnyheroespro')
            ? (st0.superAnyheroesproReorderedCaptions || [])
            : (st0.currentCaptions || []);
        var converted = convertAddCaptionsChunksToAnyheroesproCaptions(chunks, refCaps);
        if (converted.length === 0 && (!chunks || chunks.length === 0)) return;
        var studioShowsSameScope = (_studio.scope === addScope);
        var prevStudioCues = _studio.cues;
        commitCaptionsEverywhere(converted, { source: 'addCaptionsTab', scope: addScope });
        if (!studioShowsSameScope) {
            // Keep the studio's own (other-scope) cue list untouched
            _studio.cues = prevStudioCues;
            return;
        }
        if (_studio.mounted) {
            _studio.activeIdx = Math.max(0, Math.min(_studio.activeIdx, _studio.cues.length - 1));
            _renderCueList();
            _drawMotionStage(_getCurrentTimeSec());
            _drawWaveform(_getCurrentTimeSec());
        }
    }

    // ── Scope Resolution & Review Button Visibility ──

    function _isSuperAnyheroesproFinalReady() {
        var st = root._state || {};
        return Boolean(st.superAnyheroesproFinalCaptionsReady && Array.isArray(st.superAnyheroesproReorderedCaptions) && st.superAnyheroesproReorderedCaptions.length > 0);
    }

    function _isSiReady() {
        var st = root._state || {};
        if (!st.siCaptionsReady) return false;
        var src = (st.superAnyheroesproFinalCaptionsReady && Array.isArray(st.originalAiCaptions)) ? st.originalAiCaptions : st.currentCaptions;
        return Array.isArray(src) && src.length > 0;
    }

    function _resolveDefaultScope() {
        return _isSuperAnyheroesproFinalReady() ? 'superAnyheroespro' : 'si';
    }

    function _getScopeCaptions(scope) {
        var st = root._state || {};
        if (scope === 'superAnyheroespro') return st.superAnyheroesproReorderedCaptions || [];
        if (st.superAnyheroesproFinalCaptionsReady && Array.isArray(st.originalAiCaptions) && st.originalAiCaptions.length > 0) {
            return st.originalAiCaptions;
        }
        return st.currentCaptions || [];
    }

    function refreshReviewButtons() {
        if (typeof document === 'undefined') return;
        var siBtn = document.getElementById('openLiveCaptionStudioAiBtn');
        var sbBar = document.getElementById('superAnyheroesproReviewCaptionsBar');
        var siReady = _isSiReady();
        var sbReady = _isSuperAnyheroesproFinalReady();
        if (siBtn) siBtn.style.display = siReady ? 'inline-flex' : 'none';
        if (sbBar) sbBar.style.display = sbReady ? 'flex' : 'none';
        var sbCount = document.getElementById('superAnyheroesproReviewCaptionsCount');
        if (sbCount && sbReady) sbCount.textContent = (root._state.superAnyheroesproReorderedCaptions.length) + ' كابشن نهائي';
    }

    // ── Shared Real-Audio Engine (Blob URL + PCM Waveform Peaks) ──

    function getSharedAudioElement() {
        if (typeof Audio === 'undefined') return null;
        if (!_studio.audioEl) {
            var el = new Audio();
            el.preload = 'auto';
            el.addEventListener('ended', function () {
                if (_studio.loopCue && _studio.cues[_studio.activeIdx]) {
                    var c = _studio.cues[_studio.activeIdx];
                    el.currentTime = Math.max(0, c.start - 0.05);
                    el.play().catch(function () {});
                    return;
                }
                stopPlayback();
            });
            el.addEventListener('loadedmetadata', function () {
                if (el.duration && isFinite(el.duration)) {
                    _studio.audioDuration = el.duration;
                    _drawWaveform(_getCurrentTimeSec());
                    _updateTimeReadout(_getCurrentTimeSec());
                }
            });
            _studio.audioEl = el;
        }
        return _studio.audioEl;
    }

    function _resolveBestSessionAudioPath() {
        var st = root._state || {};
        var cache = st.sessionSuperAnyheroesproCache || root._anyheroesproSessionCache || {};
        var candidates = [
            st.lastEnhancedMasterAudioPath,
            st.lastAudioPath,
            cache.audioPath,
            st.importedAudioPath
        ];
        var reqAudio = _getNodeRequire();
        if (reqAudio) {
            var fs = reqAudio('fs');
            for (var i = 0; i < candidates.length; i++) {
                var p = candidates[i];
                if (p && typeof p === 'string') {
                    try {
                        if (fs.existsSync(p) && fs.statSync(p).size > 200) return p;
                    } catch (_) {}
                }
            }
        }
        return '';
    }

    async function loadAudioFromFile(filePath) {
        var reqLoad = _getNodeRequire();
        if (!filePath || !reqLoad) return false;
        var fs = reqLoad('fs');
        var path = reqLoad('path');
        if (!fs.existsSync(filePath)) return false;

        try {
            var buf = fs.readFileSync(filePath);
            var ext = path.extname(filePath).toLowerCase();
            var mime = ext === '.mp3' ? 'audio/mpeg' : (ext === '.m4a' ? 'audio/mp4' : (ext === '.ogg' ? 'audio/ogg' : 'audio/wav'));

            // Parse instant PCM WAV peaks if RIFF/WAVE
            var wavInfo = parseWavPeaksFromBuffer(buf, 560);
            if (wavInfo.ok) {
                _studio.peaks = wavInfo.peaks;
                _studio.audioDuration = wavInfo.durationSec;
            } else if (typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined') {
                // Fallback WebAudio decode for MP3/AAC
                try {
                    var AC = root.AudioContext || root.webkitAudioContext;
                    var actx = new AC();
                    var ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
                    var decoded = await actx.decodeAudioData(ab);
                    _studio.audioDuration = decoded.duration;
                    var ch0 = decoded.getChannelData(0);
                    var nb = 560;
                    var pks = new Array(nb);
                    var step = Math.max(1, Math.floor(ch0.length / nb));
                    var maxP = 0.001;
                    for (var b = 0; b < nb; b++) {
                        var s0 = b * step;
                        var s1 = Math.min(ch0.length, s0 + step);
                        var stride = Math.max(1, Math.floor((s1 - s0) / 48));
                        var mp = 0;
                        for (var j = s0; j < s1; j += stride) {
                            var v = Math.abs(ch0[j]);
                            if (v > mp) mp = v;
                        }
                        pks[b] = mp;
                        if (mp > maxP) maxP = mp;
                    }
                    for (var k = 0; k < nb; k++) pks[k] = Math.min(1, pks[k] / maxP);
                    _studio.peaks = pks;
                    try { actx.close(); } catch (_) {}
                } catch (_) {
                    _studio.peaks = _buildSyntheticEnvelopeFromCues(_studio.cues, 560);
                }
            }

            if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
                var audioEl = getSharedAudioElement();
                if (_studio.audioBlobUrl) {
                    try { URL.revokeObjectURL(_studio.audioBlobUrl); } catch (_) {}
                }
                var blob = new Blob([buf], { type: mime });
                _studio.audioBlobUrl = URL.createObjectURL(blob);
                if (audioEl) {
                    audioEl.src = _studio.audioBlobUrl;
                    audioEl.playbackRate = _studio.playbackRate || 1.0;
                }
            }

            _studio.audioPath = filePath;
            _updateAudioSourceLabel();
            _drawWaveform(_getCurrentTimeSec());
            _updateTimeReadout(_getCurrentTimeSec());
            return true;
        } catch (err) {
            console.warn('[AnyheroesproLiveCaptionStudio] loadAudioFromFile warning:', err);
            return false;
        }
    }

    function _buildSyntheticEnvelopeFromCues(cues, buckets) {
        var nb = buckets || 560;
        var out = new Array(nb).fill(0.05);
        if (!Array.isArray(cues) || cues.length === 0) return out;
        var maxT = Math.max(1, cues[cues.length - 1].end || 1);
        for (var i = 0; i < cues.length; i++) {
            var c = cues[i];
            var b0 = Math.max(0, Math.floor((c.start / maxT) * nb));
            var b1 = Math.min(nb - 1, Math.ceil((c.end / maxT) * nb));
            for (var b = b0; b <= b1; b++) {
                out[b] = 0.38 + 0.45 * Math.abs(Math.sin(b * 0.73 + i));
            }
        }
        return out;
    }

    async function reloadAudioFromActiveTimeline(showFeedback) {
        if (typeof root._evalExtendScriptWithTimeout !== 'function' ||
            typeof root._buildInlineTimelineClipsQueryScript !== 'function' ||
            typeof root.extractTimelineAudio !== 'function') {
            var existing = _resolveBestSessionAudioPath();
            if (existing) return loadAudioFromFile(existing);
            return false;
        }

        if (showFeedback) _showToast('جاري استخراج ومزامنة صوت التايم لاين الحي...');
        try {
            var rawJson = await new Promise(function (resolve) {
                root._evalExtendScriptWithTimeout(root._buildInlineTimelineClipsQueryScript(), 5000, resolve);
            });
            var snap = null;
            try { snap = JSON.parse(rawJson || '{}'); } catch (_) {}
            if (!snap || !snap.success) {
                var fallback = _resolveBestSessionAudioPath();
                if (fallback) return loadAudioFromFile(fallback);
                if (showFeedback) _showToast('تعذر قراءة التايم لاين النشط حالياً');
                return false;
            }
            // Extract clean 16kHz Mono raw timeline mixdown (fast & exact 1:1 sync with cut sequence)
            var wavPath = await root.extractTimelineAudio(snap, true);
            if (wavPath) {
                // Studio-only audio: never overwrite the pipeline's _state.lastAudioPath
                var ok = await loadAudioFromFile(wavPath);
                if (ok && showFeedback) _showToast('تمت مزامنة صوت التايم لاين والموجة الصوتية بنجاح');
                return ok;
            }
        } catch (err) {
            console.warn('[AnyheroesproLiveCaptionStudio] reloadAudioFromActiveTimeline error:', err);
        }
        return false;
    }

    // ── Playback & Seeking Controls ──

    function _getTotalDurationSec() {
        var cueEnd = (_studio.cues.length > 0) ? (_studio.cues[_studio.cues.length - 1].end || 0) : 0;
        return Math.max(1, _studio.audioDuration || 0, cueEnd);
    }

    function _getCurrentTimeSec() {
        if (_studio.audioEl && _studio.audioBlobUrl && !isNaN(_studio.audioEl.currentTime)) {
            return _studio.audioEl.currentTime;
        }
        return _studio.virtualTime || 0;
    }

    function seekTo(timeSec, opts) {
        var total = _getTotalDurationSec();
        var clamped = Math.max(0, Math.min(total, Number(timeSec) || 0));
        _studio.virtualTime = clamped;
        _studio.auditionWindowEnd = null;
        if (_studio.audioEl && _studio.audioBlobUrl) {
            try { _studio.audioEl.currentTime = clamped; } catch (_) {}
        }

        // Sync active cue index
        var idx = _findCueIndexAtTime(clamped);
        if (idx !== -1 && idx !== _studio.activeIdx) {
            _studio.activeIdx = idx;
            _highlightActiveCueCard(idx, !(opts && opts.noScroll));
        }

        if (_studio.syncPremierePlayhead && !(opts && opts.skipPremiereSeek)) {
            seekPremierePlayhead(clamped);
        }

        _drawMotionStage(clamped);
        _drawWaveform(clamped);
        _updateTimeReadout(clamped);
    }

    function seekPremierePlayhead(timeSec) {
        if (typeof root._evalExtendScriptWithTimeout === 'function') {
            var sec = Math.max(0, Number(timeSec) || 0).toFixed(3);
            root._evalExtendScriptWithTimeout('setPlayerPositionSeconds("' + sec + '")', 1800, function () {});
        }
    }

    function togglePlayPause() {
        if (_studio.isPlaying) {
            stopPlayback();
        } else {
            startPlayback();
        }
    }

    async function startPlayback(customStartSec, customEndSec, cueIdxForLoop) {
        if (!_studio.audioBlobUrl) {
            var best = _resolveBestSessionAudioPath();
            if (best) {
                await loadAudioFromFile(best);
            } else {
                await reloadAudioFromActiveTimeline(false);
            }
        }

        var startSec = (typeof customStartSec === 'number') ? Math.max(0, customStartSec) : _getCurrentTimeSec();
        var total = _getTotalDurationSec();
        if (startSec >= total - 0.05) startSec = 0;

        _studio.auditionWindowEnd = (typeof customEndSec === 'number') ? customEndSec : null;
        _studio.auditionCueIdx = (typeof cueIdxForLoop === 'number') ? cueIdxForLoop : -1;
        _studio.virtualTime = startSec;
        _studio.virtualLastTick = performance.now();
        _studio.isPlaying = true;

        var audioEl = getSharedAudioElement();
        if (audioEl && _studio.audioBlobUrl) {
            try {
                audioEl.playbackRate = _studio.playbackRate || 1.0;
                audioEl.currentTime = startSec;
                await audioEl.play();
            } catch (e) {
                console.warn('[AnyheroesproLiveCaptionStudio] Audio play fallback to virtual clock:', e);
            }
        }

        _updatePlayButtonUI();
        _startRenderLoop();
    }

    function stopPlayback() {
        _studio.isPlaying = false;
        _studio.auditionWindowEnd = null;
        if (_studio.rafId) {
            cancelAnimationFrame(_studio.rafId);
            _studio.rafId = null;
        }
        if (_studio.audioEl && !_studio.audioEl.paused) {
            try { _studio.audioEl.pause(); } catch (_) {}
        }
        _updatePlayButtonUI();
        _drawMotionStage(_getCurrentTimeSec());
        _drawWaveform(_getCurrentTimeSec());
    }

    function playCueWindow(cueIndex) {
        if (cueIndex < 0 || cueIndex >= _studio.cues.length) return;
        _studio.activeIdx = cueIndex;
        _highlightActiveCueCard(cueIndex, false);
        var c = _studio.cues[cueIndex];
        var padStart = Math.max(0, c.start - 0.06);
        var padEnd = c.end + 0.08;
        if (_studio.syncPremierePlayhead) seekPremierePlayhead(c.start);
        startPlayback(padStart, padEnd, cueIndex);
    }

    function _startRenderLoop() {
        if (_studio.rafId) cancelAnimationFrame(_studio.rafId);

        function tick(now) {
            if (!_studio.isPlaying) return;
            var t = 0;
            if (_studio.audioEl && _studio.audioBlobUrl && !_studio.audioEl.paused) {
                t = _studio.audioEl.currentTime;
            } else {
                var dt = ((now - _studio.virtualLastTick) / 1000) * (_studio.playbackRate || 1.0);
                _studio.virtualLastTick = now;
                _studio.virtualTime += dt;
                t = _studio.virtualTime;
            }

            var total = _getTotalDurationSec();
            if (_studio.auditionWindowEnd !== null && t >= _studio.auditionWindowEnd) {
                if (_studio.loopCue && _studio.auditionCueIdx >= 0 && _studio.cues[_studio.auditionCueIdx]) {
                    var lc = _studio.cues[_studio.auditionCueIdx];
                    var restartAt = Math.max(0, lc.start - 0.05);
                    _studio.virtualTime = restartAt;
                    if (_studio.audioEl && _studio.audioBlobUrl) {
                        try { _studio.audioEl.currentTime = restartAt; } catch (_) {}
                    }
                    t = restartAt;
                } else {
                    stopPlayback();
                    return;
                }
            } else if (t >= total) {
                stopPlayback();
                return;
            }

            var idx = _findCueIndexAtTime(t);
            if (idx !== -1 && idx !== _studio.activeIdx) {
                _studio.activeIdx = idx;
                _highlightActiveCueCard(idx, true);
            }

            _drawMotionStage(t);
            _drawWaveform(t);
            _updateTimeReadout(t);

            _studio.rafId = requestAnimationFrame(tick);
        }

        _studio.rafId = requestAnimationFrame(tick);
    }

    function _findCueIndexAtTime(t) {
        var list = _studio.cues;
        for (var i = 0; i < list.length; i++) {
            if (t >= list[i].start && t <= list[i].end) return i;
        }
        return -1;
    }

    function _getAmplitudeAtTime(t) {
        if (!_studio.peaks || _studio.peaks.length === 0) return 0.25;
        var total = _getTotalDurationSec();
        var idx = Math.min(_studio.peaks.length - 1, Math.max(0, Math.floor((t / total) * _studio.peaks.length)));
        return _studio.peaks[idx] || 0;
    }

    // ── 60fps High-DPI Kinetic Motion Canvas Renderer ──

    function _roundRectPath(ctx, x, y, w, h, r) {
        var rad = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rad, y);
        ctx.arcTo(x + w, y, x + w, y + h, rad);
        ctx.arcTo(x + w, y + h, x, y + h, rad);
        ctx.arcTo(x, y + h, x, y, rad);
        ctx.arcTo(x, y, x + w, y, rad);
        ctx.closePath();
    }

    function _splitBiDiVisualRuns(text) {
        // Groups tokens into directional runs so mixed Arabic + English renders naturally on Canvas
        var words = String(text || '').trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1) return words;
        var hasAr = isArabicStr(text);
        if (!hasAr) return words; // Pure LTR left-to-right
        // For RTL base line: reverse word visual sequence left-to-right while keeping contiguous Latin multi-word runs together
        var runs = [];
        var curRun = null;
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            var isLat = /[A-Za-z]/.test(w) && !isArabicStr(w);
            if (!curRun || curRun.isLat !== isLat) {
                curRun = { isLat: isLat, items: [w] };
                runs.push(curRun);
            } else {
                curRun.items.push(w);
            }
        }
        runs.reverse();
        var visualWords = [];
        for (var r = 0; r < runs.length; r++) {
            var rn = runs[r];
            if (rn.isLat) {
                for (var k = 0; k < rn.items.length; k++) visualWords.push(rn.items[k]);
            } else {
                for (var m = rn.items.length - 1; m >= 0; m--) visualWords.push(rn.items[m]);
            }
        }
        return visualWords;
    }

    function _drawMotionStage(timeSec) {
        if (!_studio.mountEl || typeof document === 'undefined') return;
        var canvas = _studio.mountEl.querySelector('#blcsMotionCanvas');
        if (!canvas) return;

        var isPortrait = (_studio.aspectMode === '9:16');
        var logicalW = isPortrait ? 306 : 480;
        var logicalH = isPortrait ? 340 : 270;
        var dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);

        if (canvas.width !== Math.round(logicalW * dpr) || canvas.height !== Math.round(logicalH * dpr)) {
            canvas.width = Math.round(logicalW * dpr);
            canvas.height = Math.round(logicalH * dpr);
            canvas.style.width = logicalW + 'px';
            canvas.style.height = logicalH + 'px';
        }

        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.save();
        ctx.scale(dpr, dpr);

        // 1. Cinema Stage Backdrop + Acoustic Ambient Glow
        var amp = _getAmplitudeAtTime(timeSec);
        var bgGrad = ctx.createRadialGradient(logicalW * 0.5, logicalH * 0.42, 12, logicalW * 0.5, logicalH * 0.5, logicalW * 0.85);
        bgGrad.addColorStop(0, 'rgba(30, 45, 77, ' + (0.65 + amp * 0.28).toFixed(2) + ')');
        bgGrad.addColorStop(0.65, '#0B1222');
        bgGrad.addColorStop(1, '#060A14');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, logicalW, logicalH);

        // Subtle Broadcast Safe-Zone Frame + Center Crosshair
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(18, 18, logicalW - 36, logicalH - 36);
        ctx.setLineDash([]);

        // Bottom Live Acoustic VU Spectrum Mini-Bars inside Stage
        var barCount = 28;
        var barAreaW = logicalW * 0.58;
        var barStartX = (logicalW - barAreaW) / 2;
        var totalDur = _getTotalDurationSec();
        var centerPeakIdx = _studio.peaks.length > 0 ? Math.floor((timeSec / totalDur) * _studio.peaks.length) : -1;
        for (var bi = 0; bi < barCount; bi++) {
            var pVal = 0.06;
            if (centerPeakIdx >= 0) {
                var sampleIdx = Math.max(0, Math.min(_studio.peaks.length - 1, centerPeakIdx + (bi - Math.floor(barCount / 2))));
                pVal = _studio.peaks[sampleIdx] || 0.05;
            }
            var bh = Math.max(2, pVal * 22);
            var bx = barStartX + bi * (barAreaW / barCount);
            ctx.fillStyle = (Math.abs(bi - barCount / 2) <= 2) ? 'rgba(236, 72, 153, 0.72)' : 'rgba(56, 189, 248, 0.28)';
            ctx.fillRect(bx, logicalH - 12 - bh, Math.max(2, (barAreaW / barCount) - 2), bh);
        }

        // 2. Find Active Cue at timeSec (or show focused cue preview when paused in gap)
        var cueIdx = _findCueIndexAtTime(timeSec);
        var isGhostPreview = false;
        if (cueIdx === -1 && !_studio.isPlaying && _studio.cues[_studio.activeIdx]) {
            cueIdx = _studio.activeIdx;
            isGhostPreview = true;
        }

        var hudCueEl = _studio.mountEl.querySelector('#blcsHudCueBadge');
        if (cueIdx === -1 || !_studio.cues[cueIdx]) {
            if (hudCueEl) {
                hudCueEl.textContent = _studio.isPlaying ? 'صمت صوتي (بدون كابشن)' : 'جاهز للمعاينة';
                hudCueEl.classList.toggle('is-playing', _studio.isPlaying);
            }
            ctx.restore();
            return;
        }

        var cue = _studio.cues[cueIdx];
        if (hudCueEl) {
            hudCueEl.textContent = '#' + (cueIdx + 1) + (cue.important ? ' ★ كلمة مفتاحية' : '') + (isGhostPreview ? ' (معاينة ثابتة)' : '');
            hudCueEl.classList.toggle('is-playing', _studio.isPlaying);
        }

        var cueDur = Math.max(0.12, cue.end - cue.start);
        var elapsed = isGhostPreview ? (cueDur * 0.5) : Math.max(0, timeSec - cue.start);
        var progress = Math.max(0, Math.min(1, elapsed / cueDur));

        // 3. Compute Kinetic Motion Physics by Selected Preset
        var preset = _studio.motionPreset || 'pop_spring';
        var reducedMotion = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

        var scale = 1;
        var offsetY = 0;
        var alpha = 1;
        var glowBoost = 0;

        if (!reducedMotion && !isGhostPreview) {
            if (preset === 'pop_spring') {
                // Elastic back.out(1.7) pop over first 145ms
                var tIn = Math.min(1, elapsed / 0.145);
                var c1 = 1.70158;
                var c3 = c1 + 1;
                scale = tIn < 1 ? (1 + c3 * Math.pow(tIn - 1, 3) + c1 * Math.pow(tIn - 1, 2)) : 1;
                scale = Math.max(0.65, scale);
                alpha = Math.min(1, elapsed / 0.06);
            } else if (preset === 'slide_up') {
                var tSlide = Math.min(1, elapsed / 0.16);
                var easeOut = 1 - Math.pow(1 - tSlide, 3);
                offsetY = (1 - easeOut) * 24;
                alpha = easeOut;
            } else if (preset === 'glow_pulse') {
                scale = 1 + amp * 0.045;
                glowBoost = 12 + amp * 22;
            } else if (preset === 'karaoke_box') {
                var tKar = Math.min(1, elapsed / 0.10);
                scale = 0.94 + 0.06 * tKar;
            }
        }

        // 4. Typography & anyheroespro Golden Standard Colors (#0E6640 normal / #FD7D00 keyword)
        var text = sanitizeCaptionTextForDisplay(cue.text || '');
        if (!text) {
            ctx.restore();
            return;
        }

        var isKeyword = Boolean(cue.important);
        var normalGreen = '#0E6640';
        var keywordOrange = '#FD7D00';
        var hasAr = isArabicStr(text);

        var arFont = 'Cairo';
        var enFont = 'Montserrat';
        try {
            var selAr = document.getElementById('select-captions-arabic-font');
            var selEn = document.getElementById('select-captions-english-font');
            if (selAr && selAr.value) arFont = selAr.value;
            if (selEn && selEn.value) enFont = selEn.value;
        } catch (_) {}

        var fontFamily = hasAr ? ('"' + arFont + '", "Cairo", sans-serif') : ('"' + enFont + '", "Montserrat", sans-serif');
        var baseFontSize = isPortrait ? 24 : 26;
        if (text.length > 26) baseFontSize = isPortrait ? 19 : 21;
        else if (text.length > 18) baseFontSize = isPortrait ? 21 : 23;

        ctx.font = '800 ' + baseFontSize + 'px ' + fontFamily;
        ctx.textBaseline = 'middle';

        var centerX = logicalW * 0.5;
        var centerY = logicalH * 0.64 + offsetY;

        ctx.translate(centerX, centerY);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;

        if (preset === 'karaoke_box' && text.indexOf(' ') !== -1) {
            // Multi-word Karaoke Active Word Box Progression
            var origWords = text.split(/\s+/).filter(Boolean);
            var activeOrigIdx = Math.min(origWords.length - 1, Math.floor(progress * origWords.length));
            var activeWordStr = origWords[activeOrigIdx];
            var visualWords = _splitBiDiVisualRuns(text);

            // Wrap into at most 2 balanced lines if needed
            var maxLineW = logicalW - 44;
            var lines = [[]];
            var curLineW = 0;
            for (var wi = 0; wi < visualWords.length; wi++) {
                var ww = ctx.measureText(visualWords[wi]).width + 14;
                if (curLineW + ww > maxLineW && lines[lines.length - 1].length > 0) {
                    lines.push([visualWords[wi]]);
                    curLineW = ww;
                } else {
                    lines[lines.length - 1].push(visualWords[wi]);
                    curLineW += ww;
                }
            }

            var lineH = baseFontSize + 18;
            var totalBlockH = lines.length * lineH;
            var startY = -totalBlockH / 2 + lineH / 2;

            // Outer translucent dark glass backing
            var maxMeasuredW = 0;
            lines.forEach(function (ln) {
                var lw = ctx.measureText(ln.join(' ')).width + (ln.length * 10) + 24;
                if (lw > maxMeasuredW) maxMeasuredW = lw;
            });
            ctx.fillStyle = 'rgba(8, 13, 25, 0.72)';
            _roundRectPath(ctx, -maxMeasuredW / 2, -totalBlockH / 2 - 6, maxMeasuredW, totalBlockH + 12, 12);
            ctx.fill();

            var highlightedOnce = false;
            lines.forEach(function (ln, lIdx) {
                var wordWidths = ln.map(function (w) { return ctx.measureText(w).width; });
                var gap = 9;
                var rowW = wordWidths.reduce(function (a, b) { return a + b; }, 0) + gap * Math.max(0, ln.length - 1);
                var xCursor = -rowW / 2;
                var yRow = startY + lIdx * lineH;

                for (var j = 0; j < ln.length; j++) {
                    var wTxt = ln[j];
                    var wW = wordWidths[j];
                    var isCurrentActive = (!highlightedOnce && wTxt === activeWordStr);
                    if (isCurrentActive) {
                        highlightedOnce = true;
                        var pillColor = isKeyword ? keywordOrange : normalGreen;
                        ctx.save();
                        ctx.shadowColor = isKeyword ? 'rgba(253, 125, 0, 0.55)' : 'rgba(16, 185, 129, 0.55)';
                        ctx.shadowBlur = 12;
                        ctx.fillStyle = pillColor;
                        _roundRectPath(ctx, xCursor - 6, yRow - baseFontSize * 0.62, wW + 12, baseFontSize * 1.24, 8);
                        ctx.fill();
                        ctx.restore();
                    }
                    ctx.fillStyle = '#FFFFFF';
                    ctx.textAlign = 'left';
                    if (hasAr && isArabicStr(wTxt)) ctx.direction = 'rtl';
                    else ctx.direction = 'ltr';
                    ctx.fillText(wTxt, isArabicStr(wTxt) ? (xCursor + wW) : xCursor, yRow);
                    xCursor += wW + gap;
                }
            });
        } else {
            // Atomic Golden Standard 3D Pill (Option 5 Smart Rules Single/Compound Block)
            var maxPillTextW = logicalW - 56;
            var rawWords = text.split(/\s+/).filter(Boolean);
            var textLines = [];
            if (ctx.measureText(text).width <= maxPillTextW || rawWords.length <= 1) {
                textLines = [text];
            } else {
                var mid = Math.ceil(rawWords.length / 2);
                textLines = [rawWords.slice(0, mid).join(' '), rawWords.slice(mid).join(' ')];
            }

            var widest = 0;
            for (var li = 0; li < textLines.length; li++) {
                var mw = ctx.measureText(textLines[li]).width;
                if (mw > widest) widest = mw;
            }

            var padX = 20;
            var padY = 11;
            var lineStep = baseFontSize + 10;
            var pillW = Math.min(logicalW - 24, widest + padX * 2);
            var pillH = textLines.length * lineStep + padY * 2 - 8;
            var pillX = -pillW / 2;
            var pillY = -pillH / 2;

            // Drop shadow + acoustic/keyword glow
            ctx.save();
            ctx.shadowColor = isKeyword
                ? 'rgba(253, 125, 0, ' + (0.48 + amp * 0.3).toFixed(2) + ')'
                : (glowBoost > 0 ? 'rgba(16, 185, 129, 0.58)' : 'rgba(0, 0, 0, 0.62)');
            ctx.shadowBlur = glowBoost > 0 ? glowBoost : 16;
            ctx.shadowOffsetY = 5;

            var grad = ctx.createLinearGradient(0, pillY, 0, pillY + pillH);
            if (isKeyword) {
                grad.addColorStop(0, '#FF9829');
                grad.addColorStop(0.5, keywordOrange);
                grad.addColorStop(1, '#C85A00');
            } else {
                grad.addColorStop(0, '#148856');
                grad.addColorStop(0.55, normalGreen);
                grad.addColorStop(1, '#08472B');
            }
            ctx.globalAlpha = alpha * 0.95; // Exact 95% opacity rule
            ctx.fillStyle = grad;
            _roundRectPath(ctx, pillX, pillY, pillW, pillH, 13);
            ctx.fill();
            ctx.restore();

            // Subtle specular glass top rim + sweep
            ctx.save();
            _roundRectPath(ctx, pillX + 1, pillY + 1, pillW - 2, pillH - 2, 12);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
            ctx.lineWidth = 1.2;
            ctx.stroke();

            if (!reducedMotion && (preset === 'pop_spring' || isKeyword)) {
                ctx.clip();
                var sweepX = pillX + (pillW + 80) * Math.min(1, progress * 1.4) - 40;
                var sGrad = ctx.createLinearGradient(sweepX - 28, pillY, sweepX + 28, pillY + pillH);
                sGrad.addColorStop(0, 'rgba(255,255,255,0)');
                sGrad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
                sGrad.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = sGrad;
                ctx.fillRect(pillX - 40, pillY, pillW + 80, pillH);
            }
            ctx.restore();

            // Crisp White Caption Text (#FFFFFF) with subtle dark stroke for 100% legibility
            ctx.textAlign = 'center';
            ctx.direction = hasAr ? 'rtl' : 'ltr';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.lineWidth = 3;
            ctx.fillStyle = '#FFFFFF';

            var firstLineY = -((textLines.length - 1) * lineStep) / 2;
            for (var tl = 0; tl < textLines.length; tl++) {
                var ty = firstLineY + tl * lineStep;
                ctx.strokeText(textLines[tl], 0, ty);
                ctx.fillText(textLines[tl], 0, ty);
            }
        }

        ctx.restore();
    }

    // ── Interactive Real-Audio Waveform + Cue Overlay Canvas ──

    function _drawWaveform(timeSec) {
        if (!_studio.mountEl || typeof document === 'undefined') return;
        var canvas = _studio.mountEl.querySelector('#blcsWaveformCanvas');
        var wrap = _studio.mountEl.querySelector('#blcsWaveformWrap');
        if (!canvas || !wrap) return;

        var rect = wrap.getBoundingClientRect();
        var w = Math.max(260, Math.floor(rect.width || 360));
        var h = Math.max(54, Math.floor(rect.height || 68));
        var dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);

        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }

        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#070C18';
        ctx.fillRect(0, 0, w, h);

        var total = _getTotalDurationSec();

        // 1. Draw Caption Cue Regions behind waveform
        for (var i = 0; i < _studio.cues.length; i++) {
            var c = _studio.cues[i];
            var x0 = (c.start / total) * w;
            var x1 = Math.max(x0 + 2, (c.end / total) * w);
            var isAct = (i === _studio.activeIdx);
            var hasFlag = Boolean(c.needsAuditoryReview || c.properNounNeedsConfirm);

            if (isAct) {
                ctx.fillStyle = 'rgba(236, 72, 153, 0.24)';
            } else if (hasFlag) {
                ctx.fillStyle = 'rgba(245, 158, 11, 0.20)';
            } else if (c.important) {
                ctx.fillStyle = 'rgba(253, 125, 0, 0.16)';
            } else {
                ctx.fillStyle = 'rgba(16, 185, 129, 0.10)';
            }
            ctx.fillRect(x0, 2, x1 - x0, h - 4);

            // Top thin cue marker bar
            ctx.fillStyle = isAct ? '#EC4899' : (c.important ? '#FD7D00' : (hasFlag ? '#F59E0B' : 'rgba(16, 185, 129, 0.55)'));
            ctx.fillRect(x0, 0, Math.max(1.5, x1 - x0 - 1), 2.5);
        }

        // 2. Draw Acoustic Waveform Peaks
        var peaks = (_studio.peaks && _studio.peaks.length > 0)
            ? _studio.peaks
            : _buildSyntheticEnvelopeFromCues(_studio.cues, 240);

        var midY = h * 0.52;
        var barCount = Math.min(peaks.length, Math.floor(w / 2.5));
        var stepX = w / Math.max(1, barCount);
        var playX = (Math.max(0, Math.min(total, timeSec)) / total) * w;

        for (var b = 0; b < barCount; b++) {
            var pIdx = Math.min(peaks.length - 1, Math.floor((b / barCount) * peaks.length));
            var amp = peaks[pIdx] || 0.03;
            var barH = Math.max(2, amp * (h * 0.78));
            var bx = b * stepX;
            ctx.fillStyle = (bx <= playX) ? '#38BDF8' : 'rgba(148, 163, 184, 0.42)';
            ctx.fillRect(bx, midY - barH / 2, Math.max(1.3, stepX - 1), barH);
        }

        // 3. Playhead Needle
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playX, 0);
        ctx.lineTo(playX, h);
        ctx.stroke();

        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(playX, 5, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    // ── Premiere Timeline Direct Push (1-Click Update) ──

    async function applyEditedCaptionsToPremiereTimeline(mode) {
        if (!_studio.cues || _studio.cues.length === 0) {
            _showToast('لا توجد جمل كابشن لتطبيقها على التايم لاين');
            return false;
        }
        // Commit latest state first
        commitCaptionsEverywhere(_studio.cues, { source: 'timelinePush', scope: _studio.scope, keepRevision: true });

        if (_studio.scope === 'si' && root._state && root._state.superAnyheroesproFinalCaptionsReady) {
            _showToast('تم الحفظ في الجلسة. التايم لاين الحالي ناتج مونتاج SUPER anyheroespro — راجع من زر مراجعة سوبر anyheroespro لتحديثه');
            return false;
        }

        if (mode === 'styled_graphics' && typeof document !== 'undefined') {
            var goBtn = document.getElementById('button-add-captions-graphics-go');
            if (goBtn) {
                goBtn.click();
                _showToast('جاري بناء وتطبيق الجرافيك المتحرك على التايم لاين...');
                return true;
            }
        }

        var reqPush = _getNodeRequire();
        if (typeof root._evalExtendScriptWithTimeout !== 'function' || typeof root.generateSRT !== 'function' || !reqPush) {
            _showToast('تم حفظ التعديلات في الجلسة بالكامل');
            return false;
        }

        _showToast('جاري تحديث تراك الكابشن في بريمير برو...');
        try {
            var fs = reqPush('fs');
            var path = reqPush('path');
            var os = reqPush('os');
            var hlColor = (document.getElementById('highlightColor') && document.getElementById('highlightColor').value) || '#FD7D00';
            var txColor = (document.getElementById('textColor') && document.getElementById('textColor').value) || '#FFFFFF';
            var srtContent = root.generateSRT(_studio.cues, {
                highlightColor: hlColor,
                textColor: txColor,
                grouping: '5',
                smartRules: true
            });
            var tmpDir = (typeof root._getAnyheroesproTempDir === 'function') ? root._getAnyheroesproTempDir() : os.tmpdir();
            var tmpSrt = path.join(tmpDir, 'ANYHEROESPRO_LIVE_STUDIO_' + Date.now() + '.srt');
            fs.writeFileSync(tmpSrt, srtContent, 'utf8');
            if (root._state) root._state.lastSavedPath = tmpSrt;

            await new Promise(function (resolve) {
                root._evalExtendScriptWithTimeout('clearAllCaptionTracks()', 4500, resolve);
            });
            var impRes = await new Promise(function (resolve) {
                root._evalExtendScriptWithTimeout("importSrtFileToTimeline('" + tmpSrt.replace(/\\/g, '/') + "')", 6000, resolve);
            });
            var masterModeEl = (typeof document !== 'undefined') ? document.getElementById('superAnyheroesproMasterMode') : null;
            var masterModeVal = (_studio.scope === 'superAnyheroespro' && masterModeEl) ? masterModeEl.value : 'anyheroespro_master_1';
            var activeStyleCfg = null;
            if ((masterModeVal === 'anyheroespro_magic' || masterModeVal === 'anyheroespro_master_3') && typeof root._getAnyheroesproMaster3Config === 'function') {
                activeStyleCfg = root._getAnyheroesproMaster3Config();
            } else if (masterModeVal === 'anyheroespro_master_2' && typeof root._getAnyheroesproMaster2Config === 'function') {
                activeStyleCfg = root._getAnyheroesproMaster2Config();
            } else if (typeof root._getAnyheroesproMaster1Config === 'function') {
                activeStyleCfg = root._getAnyheroesproMaster1Config();
            }
            if (activeStyleCfg) {
                var cfgJson = JSON.stringify(activeStyleCfg).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                await new Promise(function (resolve) {
                    root._evalExtendScriptWithTimeout("applyAnyheroesproMasterSubtitleStyleToSelected('" + cfgJson + "')", 4500, resolve);
                });
            }
            console.log('[AnyheroesproLiveCaptionStudio] Timeline updated:', impRes);
            _showToast('تم تحديث الكابشن على التايم لاين في بريمير برو بنجاح (' + _studio.cues.length + ' كابشن)');
            return true;
        } catch (err) {
            console.error('[AnyheroesproLiveCaptionStudio] applyEditedCaptionsToPremiereTimeline error:', err);
            _showToast('حدث خطأ أثناء التحديث: ' + (err.message || err));
            return false;
        }
    }

    // ── Studio DOM Mounting & Interactive UI Wiring ──

    function _buildStudioMarkup() {
        return '' +
            '<div class="blcs-root" id="blcsStudioRoot" role="region" aria-label="استوديو تعديل ومراجعة الكابشن الصوتي والحركي الحي">' +
            '  <div class="blcs-header">' +
            '    <div class="blcs-brand">' +
            '      <span class="blcs-brand-icon" aria-hidden="true">' + ICONS.studio + '</span>' +
            '      <div>' +
            '        <div class="blcs-brand-title">' +
            '          <span>استوديو المراجعة الصوتية وتعديل الكابشن الحي</span>' +
            '          <span class="blcs-sync-pill" id="blcsSyncPill"><span class="blcs-sync-dot"></span><span id="blcsSyncText">متصل ومُسمّع في الجلسة</span></span>' +
            '          <span class="blcs-rev-badge" id="blcsRevBadge">Rev #1</span>' +
            '          <span class="blcs-rev-badge" id="blcsScopeBadge" style="background:rgba(236,72,153,0.16);border-color:rgba(236,72,153,0.4);color:#F9A8D4;">Super Intelligence</span>' +
            '        </div>' +
            '        <div class="blcs-brand-subtitle">اسمع النطق الحقيقي مع حركة الكابشن وعدّل أي خطأ — التعديل يُحفظ في الجلسة الحالية فقط ويُصفَّر عند التحديث أو غلق البلجن</div>' +
            '      </div>' +
            '    </div>' +
            '    <div class="blcs-header-actions">' +
            '      <button type="button" class="blcs-btn blcs-btn-icon" id="blcsUndoBtn" title="تراجع (Ctrl+Z)" aria-label="تراجع" disabled>' + ICONS.undo + '</button>' +
            '      <button type="button" class="blcs-btn blcs-btn-icon" id="blcsRedoBtn" title="إعادة (Ctrl+Y)" aria-label="إعادة" disabled>' + ICONS.redo + '</button>' +
            '      <button type="button" class="blcs-btn blcs-btn-cyan" id="blcsTheaterBtn" title="إغلاق الاستوديو (Esc) — التعديلات المحفوظة تبقى في الجلسة">' + ICONS.shrink + '<span>إغلاق</span></button>' +
            '      <button type="button" class="blcs-btn blcs-btn-primary" id="blcsSaveSessionBtn" title="حفظ التعديلات في الجلسة الحالية (Ctrl+S)">' + ICONS.save + '<span>حفظ في الجلسة</span></button>' +
            '      <button type="button" class="blcs-btn blcs-btn-timeline" id="blcsPushTimelineBtn" title="تحديث تراك الكابشن مباشرة على التايم لاين في Premiere Pro">' + ICONS.film + '<span>تحديث التايم لاين</span></button>' +
            '    </div>' +
            '  </div>' +

            '  <div class="blcs-body">' +
            '    <!-- Stage Column: Kinetic Motion Canvas + Real Waveform + Audio Transport -->' +
            '    <div class="blcs-stage-col">' +
            '      <div class="blcs-stage-toolbar">' +
            '        <div class="blcs-seg-group" id="blcsMotionPresetGroup" role="tablist" aria-label="نمط حركة الكابشن">' +
            '          <button type="button" class="blcs-seg-btn is-active" data-preset="pop_spring">Pop حركي</button>' +
            '          <button type="button" class="blcs-seg-btn" data-preset="karaoke_box">كاريوكي</button>' +
            '          <button type="button" class="blcs-seg-btn" data-preset="slide_up">انزلاق</button>' +
            '          <button type="button" class="blcs-seg-btn" data-preset="glow_pulse">نبض صوتي</button>' +
            '          <button type="button" class="blcs-seg-btn" data-preset="golden_static">ثابت ذهبي</button>' +
            '        </div>' +
            '        <div class="blcs-seg-group" id="blcsAspectGroup" aria-label="أبعاد شاشة العرض">' +
            '          <button type="button" class="blcs-seg-btn is-active" data-aspect="9:16">9:16</button>' +
            '          <button type="button" class="blcs-seg-btn" data-aspect="16:9">16:9</button>' +
            '        </div>' +
            '      </div>' +

            '      <div class="blcs-canvas-wrap">' +
            '        <canvas id="blcsMotionCanvas" class="blcs-motion-canvas" width="306" height="340"></canvas>' +
            '        <div class="blcs-canvas-hud">' +
            '          <span class="blcs-hud-tag" id="blcsHudCueBadge">جاهز للمعاينة</span>' +
            '          <span class="blcs-hud-tag" id="blcsHudCountBadge">0 كابشن</span>' +
            '        </div>' +
            '      </div>' +

            '      <div class="blcs-waveform-box">' +
            '        <div class="blcs-waveform-meta">' +
            '          <span style="display:inline-flex;align-items:center;gap:5px;">' + ICONS.wave + '<span>الموجة الصوتية الحقيقية ومواقع الكابشن</span></span>' +
            '          <span class="blcs-time-readout" id="blcsTimeReadout">00:00.000 / 00:00.000</span>' +
            '        </div>' +
            '        <div class="blcs-waveform-canvas-wrap" id="blcsWaveformWrap" title="اسحب أو اضغط للانتقال الفوري وسماع النطق">' +
            '          <canvas id="blcsWaveformCanvas" class="blcs-waveform-canvas"></canvas>' +
            '        </div>' +
            '        <div class="blcs-transport">' +
            '          <div class="blcs-transport-main">' +
            '            <button type="button" class="blcs-play-btn" id="blcsPlayPauseBtn" title="تشغيل / إيقاف مؤقت مع الصوت (Space أو Ctrl+Space)" aria-label="تشغيل أو إيقاف الصوت">' + ICONS.play + '</button>' +
            '            <button type="button" class="blcs-tbtn" id="blcsPrevCueBtn" title="الجملة السابقة (Alt+Up)" aria-label="الجملة السابقة">' + ICONS.prev + '</button>' +
            '            <button type="button" class="blcs-tbtn" id="blcsNextCueBtn" title="الجملة التالية (Alt+Down)" aria-label="الجملة التالية">' + ICONS.next + '</button>' +
            '            <button type="button" class="blcs-tbtn" id="blcsLoopCueBtn" title="تكرار سماع الجملة الحالية أثناء الكتابة">' + ICONS.loop + '<span>تكرار الجملة</span></button>' +
            '          </div>' +
            '          <div style="display:flex;align-items:center;gap:5px;">' +
            '            <select id="blcsSpeedSelect" class="blcs-speed-select" aria-label="سرعة تشغيل الصوت" title="سرعة الصوت للمراجعة الدقيقة">' +
            '              <option value="0.5">0.5x</option>' +
            '              <option value="0.75">0.75x</option>' +
            '              <option value="1" selected>1.0x</option>' +
            '              <option value="1.25">1.25x</option>' +
            '              <option value="1.5">1.5x</option>' +
            '            </select>' +
            '            <button type="button" class="blcs-tbtn" id="blcsSyncPlayheadBtn" title="ربط مؤشر بريمير برو مع حركة المعاينة">' + ICONS.link + '<span>بريمير</span></button>' +
            '          </div>' +
            '        </div>' +
            '      </div>' +

            '      <div class="blcs-audio-source-bar">' +
            '        <div style="display:flex;align-items:center;gap:6px;min-width:0;">' +
            '          ' + ICONS.headphone +
            '          <span>مصدر الصوت:</span>' +
            '          <span class="blcs-audio-filename" id="blcsAudioSourceName">لم يتم تحميل الصوت بعد</span>' +
            '        </div>' +
            '        <button type="button" class="blcs-mini-btn is-audition" id="blcsReloadTimelineAudioBtn" title="استخراج ومزامنة الصوت الحالي من التايم لاين النشط">' + ICONS.refresh + '<span>مزامنة صوت التايم لاين</span></button>' +
            '      </div>' +
            '    </div>' +

            '    <!-- Editor Column: Search/Replace + Filters + Live Inline Cue List -->' +
            '    <div class="blcs-editor-col">' +
            '      <div class="blcs-filter-bar">' +
            '        <div class="blcs-search-row">' +
            '          <div class="blcs-input-group">' +
            '            <span class="blcs-input-icon">' + ICONS.search + '</span>' +
            '            <input type="text" id="blcsSearchInput" class="blcs-search-input" placeholder="ابحث عن كلمة أو جملة..." dir="auto" />' +
            '          </div>' +
            '          <div class="blcs-input-group">' +
            '            <input type="text" id="blcsReplaceInput" class="blcs-search-input" style="padding-right:10px;" placeholder="استبدال بـ..." dir="auto" />' +
            '          </div>' +
            '          <button type="button" class="blcs-btn" id="blcsReplaceAllBtn" style="min-height:34px;padding:4px 10px;" title="استبدال الكل مع الحفاظ التام على التوقيت">استبدال الكل</button>' +
            '        </div>' +
            '        <div class="blcs-filter-chips" id="blcsFilterChips">' +
            '          <button type="button" class="blcs-chip is-active" data-filter="all">الكل <span class="blcs-chip-count" id="blcsCountAll">0</span></button>' +
            '          <button type="button" class="blcs-chip" data-filter="discrepancy">يحتاج مراجعة سمعية <span class="blcs-chip-count" id="blcsCountDisc">0</span></button>' +
            '          <button type="button" class="blcs-chip" data-filter="keyword">كلمات مفتاحية <span class="blcs-chip-count" id="blcsCountKw">0</span></button>' +
            '          <button type="button" class="blcs-chip" data-filter="edited">تم تعديله <span class="blcs-chip-count" id="blcsCountEd">0</span></button>' +
            '        </div>' +
            '      </div>' +

            '      <div class="blcs-cue-list" id="blcsCueList" role="list"></div>' +
            '    </div>' +
            '  </div>' +

            '  <div class="blcs-footer">' +
            '    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '      <span><kbd class="blcs-kbd">Ctrl+Space</kbd> تشغيل/إيقاف أثناء الكتابة</span>' +
            '      <span><kbd class="blcs-kbd">Alt+↑/↓</kbd> تنقل وسماع فوري</span>' +
            '      <span><kbd class="blcs-kbd">Ctrl+S</kbd> تثبيت بالجلسة</span>' +
            '      <span><kbd class="blcs-kbd">Ctrl+Z</kbd> تراجع</span>' +
            '    </div>' +
            '    <div style="display:flex;align-items:center;gap:8px;">' +
            '      <button type="button" class="blcs-mini-btn" id="blcsOpenStyledTabBtn" title="فتح في تاب تصميم الجرافيك المتقدم Add Captions">' + ICONS.sparkles + '<span>فتح في مصمم الجرافيك</span></button>' +
            '    </div>' +
            '  </div>' +
            '  <div class="blcs-toast" id="blcsToast" role="status" aria-live="polite"></div>' +
            '</div>';
    }

    function _renderCueList() {
        if (!_studio.mountEl) return;
        var listEl = _studio.mountEl.querySelector('#blcsCueList');
        if (!listEl) return;

        var cues = _studio.cues || [];
        var q = (_studio.searchQuery || '').trim().toLowerCase();
        var mode = _studio.filterMode || 'all';

        var countDisc = 0;
        var countKw = 0;
        var countEd = 0;
        for (var c = 0; c < cues.length; c++) {
            var item = cues[c];
            if (item.needsAuditoryReview || item.properNounNeedsConfirm || (item.asrScribeCandidate && item.asrSecondaryCandidate && item.asrScribeCandidate !== item.asrSecondaryCandidate)) countDisc++;
            if (item.important) countKw++;
            if (item.manualEdited) countEd++;
        }

        var elAll = _studio.mountEl.querySelector('#blcsCountAll');
        var elDisc = _studio.mountEl.querySelector('#blcsCountDisc');
        var elKw = _studio.mountEl.querySelector('#blcsCountKw');
        var elEd = _studio.mountEl.querySelector('#blcsCountEd');
        var elHudCnt = _studio.mountEl.querySelector('#blcsHudCountBadge');
        if (elAll) elAll.textContent = String(cues.length);
        if (elDisc) elDisc.textContent = String(countDisc);
        if (elKw) elKw.textContent = String(countKw);
        if (elEd) elEd.textContent = String(countEd);
        if (elHudCnt) elHudCnt.textContent = cues.length + ' كابشن';

        if (cues.length === 0) {
            listEl.innerHTML = '<div style="padding:28px 16px;text-align:center;color:var(--blcs-text-muted);font-size:12px;">لا يوجد كابشن محمّل بعد. ولّد الكابشن من تاب الذكاء الاصطناعي أو سوبر anyheroespro أو استورد ملف SRT ليظهر هنا فوراً بالصوت والحركة.</div>';
            return;
        }

        var html = '';
        var renderedCount = 0;
        for (var i = 0; i < cues.length; i++) {
            var cue = cues[i];
            var hasReview = Boolean(cue.needsAuditoryReview || cue.properNounNeedsConfirm || (cue.asrScribeCandidate && cue.asrSecondaryCandidate && cue.asrScribeCandidate !== cue.asrSecondaryCandidate));
            if (mode === 'discrepancy' && !hasReview) continue;
            if (mode === 'keyword' && !cue.important) continue;
            if (mode === 'edited' && !cue.manualEdited) continue;
            if (q && String(cue.text || '').toLowerCase().indexOf(q) === -1) continue;

            renderedCount++;
            var isAct = (i === _studio.activeIdx);
            var cardCls = 'blcs-cue-card' +
                (isAct ? ' is-active' : '') +
                (cue.important ? ' is-keyword' : '') +
                (hasReview ? ' has-review-flag' : '');

            html += '<div class="' + cardCls + '" data-cue-idx="' + i + '" role="listitem">';
            html += '  <div class="blcs-cue-top">';
            html += '    <div class="blcs-cue-meta">';
            html += '      <span class="blcs-cue-idx">#' + (i + 1) + '</span>';
            html += '      <span class="blcs-cue-time">' + formatTimeMs(cue.start) + ' → ' + formatTimeMs(cue.end) + '</span>';
            if (cue.manualEdited) html += '<span class="blcs-badge-edited">معدّل ✓</span>';
            if (hasReview) html += '<span class="blcs-badge-audit">راجع سمعياً</span>';
            html += '    </div>';
            html += '    <div class="blcs-cue-actions">';
            html += '      <button type="button" class="blcs-mini-btn is-audition" data-act="audition" data-idx="' + i + '" title="اسمع هذه الجملة بالصوت الحقيقي">' + ICONS.headphone + '<span>اسمع</span></button>';
            html += '      <button type="button" class="blcs-mini-btn' + (cue.important ? ' is-star-on' : '') + '" data-act="star" data-idx="' + i + '" title="تمييز ككلمة مفتاحية برتقالية #FD7D00">' + ICONS.star + '</button>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="toggle-nudge" data-idx="' + i + '" title="ضبط دقيق للتوقيت (±50ms)">' + ICONS.clock + '</button>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="split" data-idx="' + i + '" title="فصل الجملة إلى شريحتين">' + ICONS.scissors + '</button>';
            if (i < cues.length - 1) {
                html += '  <button type="button" class="blcs-mini-btn" data-act="merge" data-idx="' + i + '" title="دمج مع الجملة التالية">' + ICONS.merge + '</button>';
            }
            html += '      <button type="button" class="blcs-mini-btn" data-act="insert" data-idx="' + i + '" title="إضافة كابشن جديد بعد هذه الجملة">' + ICONS.plus + '</button>';
            html += '      <button type="button" class="blcs-mini-btn is-danger" data-act="delete" data-idx="' + i + '" title="حذف هذه الجملة">' + ICONS.trash + '</button>';
            html += '    </div>';
            html += '  </div>';

            html += '  <div class="blcs-cue-input-row">';
            html += '    <input type="text" class="blcs-cue-input" data-idx="' + i + '" dir="auto" value="' + escapeHtmlSafe(cue.text) + '" aria-label="نص كابشن رقم ' + (i + 1) + '" />';
            html += '  </div>';

            if (cue.asrScribeCandidate && cue.asrSecondaryCandidate && cue.asrScribeCandidate !== cue.asrSecondaryCandidate) {
                html += '<div class="blcs-alt-bar">';
                html += '  <span style="color:#FDE68A;font-weight:700;">قراءات المحركين:</span>';
                html += '  <button type="button" class="blcs-alt-chip" data-act="pick-alt" data-idx="' + i + '" data-val="' + escapeHtmlSafe(cue.asrScribeCandidate) + '">Scribe: ' + escapeHtmlSafe(cue.asrScribeCandidate) + '</button>';
                html += '  <button type="button" class="blcs-alt-chip" data-act="pick-alt" data-idx="' + i + '" data-val="' + escapeHtmlSafe(cue.asrSecondaryCandidate) + '">Secondary: ' + escapeHtmlSafe(cue.asrSecondaryCandidate) + '</button>';
                html += '</div>';
            }

            html += '  <div class="blcs-nudge-row">';
            html += '    <div class="blcs-nudge-group">';
            html += '      <span>Start:</span>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="nudge" data-idx="' + i + '" data-field="start" data-delta="-0.05">-50ms</button>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="nudge" data-idx="' + i + '" data-field="start" data-delta="0.05">+50ms</button>';
            html += '    </div>';
            html += '    <div class="blcs-nudge-group">';
            html += '      <span>End:</span>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="nudge" data-idx="' + i + '" data-field="end" data-delta="-0.05">-50ms</button>';
            html += '      <button type="button" class="blcs-mini-btn" data-act="nudge" data-idx="' + i + '" data-field="end" data-delta="0.05">+50ms</button>';
            html += '    </div>';
            html += '  </div>';
            html += '</div>';
        }

        if (renderedCount === 0) {
            html = '<div style="padding:22px 12px;text-align:center;color:var(--blcs-text-muted);font-size:12px;">لا توجد جمل مطابقة للفلتر أو البحث الحالي.</div>';
        }

        listEl.innerHTML = html;
    }

    function _highlightActiveCueCard(idx, autoScroll) {
        if (!_studio.mountEl) return;
        var listEl = _studio.mountEl.querySelector('#blcsCueList');
        if (!listEl) return;
        var cards = listEl.querySelectorAll('.blcs-cue-card');
        for (var i = 0; i < cards.length; i++) {
            var cIdx = parseInt(cards[i].getAttribute('data-cue-idx'), 10);
            var active = (cIdx === idx);
            cards[i].classList.toggle('is-active', active);
            if (active && autoScroll) {
                var cardTop = cards[i].offsetTop;
                var cardH = cards[i].offsetHeight;
                var viewTop = listEl.scrollTop;
                var viewH = listEl.clientHeight;
                if (cardTop < viewTop + 12 || cardTop + cardH > viewTop + viewH - 12) {
                    listEl.scrollTop = Math.max(0, cardTop - viewH * 0.32);
                }
            }
        }
    }

    function _updatePlayButtonUI() {
        if (!_studio.mountEl) return;
        var btn = _studio.mountEl.querySelector('#blcsPlayPauseBtn');
        if (btn) btn.innerHTML = _studio.isPlaying ? ICONS.pause : ICONS.play;
    }

    function _updateUndoRedoUI() {
        if (!_studio.mountEl) return;
        var u = _studio.mountEl.querySelector('#blcsUndoBtn');
        var r = _studio.mountEl.querySelector('#blcsRedoBtn');
        if (u) u.disabled = (_studio.undoStack.length === 0);
        if (r) r.disabled = (_studio.redoStack.length === 0);
    }

    function _updateSyncBadgeUI() {
        if (!_studio.mountEl) return;
        var pill = _studio.mountEl.querySelector('#blcsSyncPill');
        var txt = _studio.mountEl.querySelector('#blcsSyncText');
        var rev = _studio.mountEl.querySelector('#blcsRevBadge');
        if (pill) pill.classList.toggle('is-dirty', _studio.isDirty);
        if (txt) txt.textContent = _studio.isDirty ? 'جاري التعديل الحي...' : 'محفوظ ومُسمّع بالجلسة ✓';
        if (rev) rev.textContent = 'Rev #' + _studio.revision;
    }

    function _updateTimeReadout(sec) {
        if (!_studio.mountEl) return;
        var el = _studio.mountEl.querySelector('#blcsTimeReadout');
        if (el) {
            el.textContent = formatTimeMs(sec) + ' / ' + formatTimeMs(_getTotalDurationSec());
        }
    }

    function _updateAudioSourceLabel() {
        if (!_studio.mountEl) return;
        var el = _studio.mountEl.querySelector('#blcsAudioSourceName');
        if (!el) return;
        if (_studio.audioPath) {
            var parts = _studio.audioPath.replace(/\\/g, '/').split('/');
            el.textContent = parts[parts.length - 1];
            el.title = _studio.audioPath;
        } else {
            el.textContent = 'اضغط (تشغيل) أو (مزامنة صوت التايم لاين)';
        }
    }

    function _showToast(msg) {
        if (!_studio.mountEl) return;
        var t = _studio.mountEl.querySelector('#blcsToast');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('is-visible');
        if (_studio.toastTimer) clearTimeout(_studio.toastTimer);
        _studio.toastTimer = setTimeout(function () {
            t.classList.remove('is-visible');
        }, 2600);
    }

    /**
     * On-demand overlay visibility. The studio is NEVER shown automatically;
     * it opens only from the dedicated review buttons and closes with Esc / Close / backdrop.
     */
    function toggleTheaterMode(forceState) {
        if (!_studio.mountEl) return;
        var studioRoot = _studio.mountEl.querySelector('#blcsStudioRoot');
        if (!studioRoot) return;
        _studio.theaterMode = (typeof forceState === 'boolean') ? forceState : !_studio.theaterMode;

        if (!_studio.theaterMode) {
            // Closing: commit pending in-flight typing to the session, stop audio, hide overlay
            if (_studio.isDirty) {
                commitCaptionsEverywhere(_studio.cues, { source: 'closeStudio', scope: _studio.scope });
            }
            stopPlayback();
        }

        studioRoot.classList.toggle('blcs-theater-mode', _studio.theaterMode);
        _studio.mountEl.style.display = _studio.theaterMode ? 'block' : 'none';

        var existingBd = document.getElementById('blcsTheaterBackdrop');
        if (_studio.theaterMode) {
            if (!existingBd) {
                var bd = document.createElement('div');
                bd.id = 'blcsTheaterBackdrop';
                bd.className = 'blcs-theater-backdrop';
                bd.addEventListener('click', function () { toggleTheaterMode(false); });
                document.body.appendChild(bd);
            }
        } else if (existingBd && existingBd.parentNode) {
            existingBd.parentNode.removeChild(existingBd);
        }

        if (_studio.theaterMode) {
            setTimeout(function () {
                _drawMotionStage(_getCurrentTimeSec());
                _drawWaveform(_getCurrentTimeSec());
            }, 40);
        }
    }

    function closeStudio() {
        toggleTheaterMode(false);
    }

    /**
     * Wipes the in-memory review session (used by the reload button / clear-cache button).
     */
    function resetSession() {
        try { stopPlayback(); } catch (_) {}
        if (_studio.mountEl && _studio.theaterMode) {
            _studio.isDirty = false;
            toggleTheaterMode(false);
        }
        if (_studio.audioBlobUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
            try { URL.revokeObjectURL(_studio.audioBlobUrl); } catch (_) {}
        }
        if (_studio.audioEl) {
            try { _studio.audioEl.removeAttribute('src'); _studio.audioEl.load(); } catch (_) {}
        }
        _studio.cues = [];
        _studio.undoStack = [];
        _studio.redoStack = [];
        _studio.activeIdx = 0;
        _studio.revision = 1;
        _studio.isDirty = false;
        _studio.audioBlobUrl = null;
        _studio.audioPath = '';
        _studio.audioScope = '';
        _studio.audioDuration = 0;
        _studio.peaks = [];
        _studio.virtualTime = 0;
        _studio.scope = 'si';
        if (root._state) {
            root._state.siCaptionsReady = false;
            root._state.superAnyheroesproFinalCaptionsReady = false;
        }
        _purgeLegacyPersistentBackups();
        if (_studio.mounted) {
            _renderCueList();
            _updateSyncBadgeUI();
            _updateUndoRedoUI();
        }
        refreshReviewButtons();
    }

    function _bindStudioEvents() {
        if (!_studio.mountEl || _studio.mountEl._blcsBound) return;
        _studio.mountEl._blcsBound = true;
        var rootEl = _studio.mountEl;

        // Play / Pause / Prev / Next / Loop / Speed / Premiere Playhead Sync
        rootEl.querySelector('#blcsPlayPauseBtn').addEventListener('click', function () {
            togglePlayPause();
        });
        rootEl.querySelector('#blcsPrevCueBtn').addEventListener('click', function () {
            if (_studio.cues.length === 0) return;
            var prevIdx = Math.max(0, _studio.activeIdx - 1);
            playCueWindow(prevIdx);
        });
        rootEl.querySelector('#blcsNextCueBtn').addEventListener('click', function () {
            if (_studio.cues.length === 0) return;
            var nextIdx = Math.min(_studio.cues.length - 1, _studio.activeIdx + 1);
            playCueWindow(nextIdx);
        });
        rootEl.querySelector('#blcsLoopCueBtn').addEventListener('click', function () {
            _studio.loopCue = !_studio.loopCue;
            this.classList.toggle('is-active', _studio.loopCue);
            _showToast(_studio.loopCue ? 'تم تفعيل تكرار الجملة الحالية' : 'تم إيقاف تكرار الجملة');
        });
        rootEl.querySelector('#blcsSpeedSelect').addEventListener('change', function () {
            _studio.playbackRate = parseFloat(this.value) || 1.0;
            if (_studio.audioEl) _studio.audioEl.playbackRate = _studio.playbackRate;
        });
        rootEl.querySelector('#blcsSyncPlayheadBtn').addEventListener('click', function () {
            _studio.syncPremierePlayhead = !_studio.syncPremierePlayhead;
            this.classList.toggle('is-active', _studio.syncPremierePlayhead);
            _showToast(_studio.syncPremierePlayhead ? 'تم ربط مؤشر بريمير برو بالمعاينة' : 'تم فصل مؤشر بريمير برو');
        });
        rootEl.querySelector('#blcsReloadTimelineAudioBtn').addEventListener('click', function () {
            reloadAudioFromActiveTimeline(true);
        });

        // Header Commands
        rootEl.querySelector('#blcsUndoBtn').addEventListener('click', undoEdit);
        rootEl.querySelector('#blcsRedoBtn').addEventListener('click', redoEdit);
        rootEl.querySelector('#blcsTheaterBtn').addEventListener('click', function () { closeStudio(); });
        rootEl.querySelector('#blcsSaveSessionBtn').addEventListener('click', function () {
            commitCaptionsEverywhere(_studio.cues, {
                source: 'manualSaveBtn',
                scope: _studio.scope,
                showToastMsg: 'تم حفظ التعديل في الجلسة الحالية ✓'
            });
        });
        rootEl.querySelector('#blcsPushTimelineBtn').addEventListener('click', function () {
            applyEditedCaptionsToPremiereTimeline('srt_track');
        });
        rootEl.querySelector('#blcsOpenStyledTabBtn').addEventListener('click', function () {
            commitCaptionsEverywhere(_studio.cues, { source: 'openStyledTab', scope: _studio.scope, keepRevision: true });
            if (_studio.theaterMode) toggleTheaterMode(false);
            if (typeof root.switchTab === 'function') root.switchTab('tabAddCaptions');
            if (typeof root.initAddCaptionsFromAnyheroespro === 'function') root.initAddCaptionsFromAnyheroespro(true);
        });

        // Motion Preset & Aspect Switchers
        rootEl.querySelector('#blcsMotionPresetGroup').addEventListener('click', function (e) {
            var btn = e.target.closest('.blcs-seg-btn');
            if (!btn) return;
            _studio.motionPreset = btn.getAttribute('data-preset') || 'pop_spring';
            rootEl.querySelectorAll('#blcsMotionPresetGroup .blcs-seg-btn').forEach(function (b) {
                b.classList.toggle('is-active', b === btn);
            });
            _drawMotionStage(_getCurrentTimeSec());
        });
        rootEl.querySelector('#blcsAspectGroup').addEventListener('click', function (e) {
            var btn = e.target.closest('.blcs-seg-btn');
            if (!btn) return;
            _studio.aspectMode = btn.getAttribute('data-aspect') || '9:16';
            rootEl.querySelectorAll('#blcsAspectGroup .blcs-seg-btn').forEach(function (b) {
                b.classList.toggle('is-active', b === btn);
            });
            _drawMotionStage(_getCurrentTimeSec());
        });

        // Waveform Interactive Scrubbing
        var waveWrap = rootEl.querySelector('#blcsWaveformWrap');
        function scrubFromEvent(ev) {
            var r = waveWrap.getBoundingClientRect();
            // Waveform timeline always flows left-to-right (0s -> end)
            var ratio = Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width)));
            seekTo(ratio * _getTotalDurationSec(), { noScroll: false });
        }
        waveWrap.addEventListener('mousedown', function (ev) {
            _studio.isDraggingWave = true;
            scrubFromEvent(ev);
        });
        window.addEventListener('mousemove', function (ev) {
            if (_studio.isDraggingWave) scrubFromEvent(ev);
        });
        window.addEventListener('mouseup', function () {
            _studio.isDraggingWave = false;
        });

        // Search, Filter & Replace All
        rootEl.querySelector('#blcsSearchInput').addEventListener('input', function () {
            _studio.searchQuery = this.value || '';
            _renderCueList();
        });
        rootEl.querySelector('#blcsReplaceInput').addEventListener('input', function () {
            _studio.replaceQuery = this.value || '';
        });
        rootEl.querySelector('#blcsReplaceAllBtn').addEventListener('click', function () {
            var findStr = (_studio.searchQuery || '').trim();
            var repStr = _studio.replaceQuery || '';
            if (!findStr) {
                _showToast('اكتب الكلمة المراد البحث عنها أولاً');
                return;
            }
            var changed = 0;
            var next = deepCloneCaptions(_studio.cues);
            for (var i = 0; i < next.length; i++) {
                if (next[i].text.indexOf(findStr) !== -1) {
                    next[i].text = sanitizeCaptionTextForDisplay(next[i].text.split(findStr).join(repStr));
                    next[i].manualEdited = true;
                    next[i].needsAuditoryReview = false;
                    changed++;
                }
            }
            if (changed === 0) {
                _showToast('لم يتم العثور على مطابقات للاستبدال');
                return;
            }
            _pushUndoSnapshot(_studio.cues);
            commitCaptionsEverywhere(next, {
                source: 'replaceAll',
                scope: _studio.scope,
                showToastMsg: 'تم استبدال ' + changed + ' موضع وحفظها في الجلسة ✓'
            });
            _renderCueList();
            _drawMotionStage(_getCurrentTimeSec());
        });

        rootEl.querySelector('#blcsFilterChips').addEventListener('click', function (e) {
            var chip = e.target.closest('.blcs-chip');
            if (!chip) return;
            _studio.filterMode = chip.getAttribute('data-filter') || 'all';
            rootEl.querySelectorAll('#blcsFilterChips .blcs-chip').forEach(function (c) {
                c.classList.toggle('is-active', c === chip);
            });
            _renderCueList();
        });

        // Delegated Cue List Interactions (Live Typing + Action Buttons)
        var cueListEl = rootEl.querySelector('#blcsCueList');

        cueListEl.addEventListener('focusin', function (e) {
            var inp = e.target.closest('.blcs-cue-input');
            if (!inp) return;
            var idx = parseInt(inp.getAttribute('data-idx'), 10);
            if (!isNaN(idx) && _studio.cues[idx]) {
                if (typeof inp._origBeforeFocus !== 'string') {
                    inp._origBeforeFocus = _studio.cues[idx].text;
                    inp._origManualEdited = Boolean(_studio.cues[idx].manualEdited);
                }
                _studio.activeIdx = idx;
                _highlightActiveCueCard(idx, false);
                if (!_studio.isPlaying) {
                    seekTo(_studio.cues[idx].start + 0.02, { noScroll: true });
                }
            }
        });

        cueListEl.addEventListener('input', function (e) {
            var inp = e.target.closest('.blcs-cue-input');
            if (!inp) return;
            var idx = parseInt(inp.getAttribute('data-idx'), 10);
            if (isNaN(idx) || !_studio.cues[idx]) return;
            if (typeof inp._origBeforeFocus !== 'string') {
                inp._origBeforeFocus = _studio.cues[idx].text;
                inp._origManualEdited = Boolean(_studio.cues[idx].manualEdited);
            }
            // Instant 60fps canvas reflection as user types while keeping start/end immutable!
            _studio.cues[idx].text = sanitizeCaptionTextForDisplay(inp.value);
            _studio.cues[idx].manualEdited = true;
            _studio.isDirty = true;
            _updateSyncBadgeUI();
            _drawMotionStage(_getCurrentTimeSec());
        });

        cueListEl.addEventListener('change', function (e) {
            var inp = e.target.closest('.blcs-cue-input');
            if (!inp) return;
            var idx = parseInt(inp.getAttribute('data-idx'), 10);
            if (isNaN(idx) || !_studio.cues[idx]) return;
            var beforeTxt = inp._origBeforeFocus;
            var prevSnap = deepCloneCaptions(_studio.cues);
            if (typeof beforeTxt === 'string') {
                prevSnap[idx].text = beforeTxt;
                prevSnap[idx].manualEdited = Boolean(inp._origManualEdited);
            }
            _pushUndoSnapshot(prevSnap);

            var updated = updateCueTextImmutableTime(_studio.cues, idx, inp.value);
            commitCaptionsEverywhere(updated, {
                source: 'inlineCueEdit',
                scope: _studio.scope,
                showToastMsg: 'تم حفظ تعديل الجملة #' + (idx + 1) + ' في الجلسة ✓'
            });
            inp._origBeforeFocus = _studio.cues[idx].text;
            inp._origManualEdited = true;
            _renderCueList();
            _drawMotionStage(_getCurrentTimeSec());
        });

        cueListEl.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-act]');
            if (!btn) return;
            var act = btn.getAttribute('data-act');
            var idx = parseInt(btn.getAttribute('data-idx'), 10);
            if (isNaN(idx)) return;

            if (act === 'audition') {
                playCueWindow(idx);
            } else if (act === 'star') {
                _pushUndoSnapshot(_studio.cues);
                var nextStar = toggleCueKeyword(_studio.cues, idx);
                commitCaptionsEverywhere(nextStar, { source: 'toggleKeyword' });
                _renderCueList();
                _drawMotionStage(_getCurrentTimeSec());
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'toggle-nudge') {
                var card = btn.closest('.blcs-cue-card');
                if (card) card.classList.toggle('show-nudge');
            } else if (act === 'nudge') {
                _pushUndoSnapshot(_studio.cues);
                var field = btn.getAttribute('data-field');
                var delta = parseFloat(btn.getAttribute('data-delta')) || 0;
                var nextNudge = nudgeCueTiming(_studio.cues, idx, field, delta);
                commitCaptionsEverywhere(nextNudge, { source: 'nudgeTiming' });
                _renderCueList();
                var reopened = cueListEl.querySelector('.blcs-cue-card[data-cue-idx="' + idx + '"]');
                if (reopened) reopened.classList.add('show-nudge');
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'split') {
                var cardInp = cueListEl.querySelector('.blcs-cue-input[data-idx="' + idx + '"]');
                var cursor = cardInp && typeof cardInp.selectionStart === 'number' ? cardInp.selectionStart : -1;
                _pushUndoSnapshot(_studio.cues);
                var nextSplit = splitCueAtMiddleOrCursor(_studio.cues, idx, cursor);
                commitCaptionsEverywhere(nextSplit, { source: 'splitCue', showToastMsg: 'تم فصل الجملة وحفظها بالجلسة' });
                _renderCueList();
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'merge') {
                _pushUndoSnapshot(_studio.cues);
                var nextMerge = mergeCueWithNext(_studio.cues, idx);
                commitCaptionsEverywhere(nextMerge, { source: 'mergeCue', showToastMsg: 'تم دمج الجملتين وحفظهما بالجلسة' });
                _renderCueList();
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'insert') {
                _pushUndoSnapshot(_studio.cues);
                var nextIns = insertCueAfter(_studio.cues, idx, '...');
                commitCaptionsEverywhere(nextIns, { source: 'insertCue' });
                _studio.activeIdx = idx + 1;
                _renderCueList();
                var newInp = cueListEl.querySelector('.blcs-cue-input[data-idx="' + (idx + 1) + '"]');
                if (newInp) { newInp.focus(); newInp.select(); }
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'delete') {
                _pushUndoSnapshot(_studio.cues);
                var nextDel = deleteCueAt(_studio.cues, idx);
                _studio.activeIdx = Math.max(0, Math.min(idx, nextDel.length - 1));
                commitCaptionsEverywhere(nextDel, { source: 'deleteCue', showToastMsg: 'تم حذف الجملة وتحديث الجلسة' });
                _renderCueList();
                _drawMotionStage(_getCurrentTimeSec());
                _drawWaveform(_getCurrentTimeSec());
            } else if (act === 'pick-alt') {
                var chosen = btn.getAttribute('data-val') || '';
                if (chosen) {
                    _pushUndoSnapshot(_studio.cues);
                    var nextAlt = updateCueTextImmutableTime(_studio.cues, idx, chosen);
                    commitCaptionsEverywhere(nextAlt, { source: 'pickDualAsrAlt', showToastMsg: 'تم اعتماد القراءة وحفظها بالجلسة ✓' });
                    _renderCueList();
                    _drawMotionStage(_getCurrentTimeSec());
                }
            }
        });

        // Pro Studio Keyboard Shortcuts (Scoped when Studio is visible/focused)
        rootEl.addEventListener('keydown', function (e) {
            var isInput = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);

            if ((e.ctrlKey || e.metaKey) && e.code === 'Space') {
                e.preventDefault();
                togglePlayPause();
                return;
            }
            if (!isInput && e.code === 'Space') {
                e.preventDefault();
                togglePlayPause();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                if (isInput && e.target.classList.contains('blcs-cue-input')) {
                    e.target.blur();
                }
                commitCaptionsEverywhere(_studio.cues, {
                    source: 'shortcutSave',
                    scope: _studio.scope,
                    showToastMsg: 'تم الحفظ والتثبيت في الجلسة بالكامل (Ctrl+S) ✓'
                });
                return;
            }
            if (!isInput && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
                e.preventDefault();
                undoEdit();
                return;
            }
            if (!isInput && (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
                e.preventDefault();
                redoEdit();
                return;
            }
            if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                e.preventDefault();
                var delta = e.key === 'ArrowDown' ? 1 : -1;
                var targetIdx = Math.max(0, Math.min(_studio.cues.length - 1, _studio.activeIdx + delta));
                playCueWindow(targetIdx);
                var targetInp = cueListEl.querySelector('.blcs-cue-input[data-idx="' + targetIdx + '"]');
                if (targetInp) targetInp.focus();
            }
            if (e.key === 'Escape' && _studio.theaterMode) {
                toggleTheaterMode(false);
            }
        });

        window.addEventListener('resize', function () {
            if (_studio.mounted) {
                _drawMotionStage(_getCurrentTimeSec());
                _drawWaveform(_getCurrentTimeSec());
            }
        });
    }

    function _ensureMounted() {
        if (typeof document === 'undefined') return null;
        var mount = document.getElementById('anyheroesproLiveCaptionStudioMount');
        if (!mount) return null;
        if (!_studio.mounted || mount.children.length === 0) {
            mount.innerHTML = _buildStudioMarkup();
            _studio.mountEl = mount;
            _studio.mounted = true;
            _bindStudioEvents();
        }
        if (!_studio.theaterMode) mount.style.display = 'none';
        return mount;
    }

    function _updateScopeBadge() {
        if (!_studio.mountEl) return;
        var b = _studio.mountEl.querySelector('#blcsScopeBadge');
        if (b) b.textContent = (_studio.scope === 'superAnyheroespro') ? 'SUPER anyheroespro — الكابشن النهائي بعد المونتاج' : 'Super Intelligence';
    }

    /**
     * Opens the review studio ON DEMAND for a given scope:
     *   'si'        -> Super Intelligence captions (source audio)
     *   'superAnyheroespro' -> SUPER anyheroespro final post-montage captions (audio of the cut timeline)
     */
    async function openForScope(scope, options) {
        var opts = options || {};
        var sc = (scope === 'superAnyheroespro') ? 'superAnyheroespro' : 'si';
        var mount = _ensureMounted();
        if (!mount) return false;

        var caps = opts.captions || _getScopeCaptions(sc);
        if (!Array.isArray(caps) || caps.length === 0) {
            if (typeof root._setStatus === 'function') {
                root._setStatus(sc === 'superAnyheroespro'
                    ? '⚠️ لا يوجد كابشن نهائي بعد المونتاج للمراجعة. شغّل SUPER anyheroespro أولاً.'
                    : '⚠️ لا يوجد كابشن للمراجعة. ولّد الكابشن بالسوبر انتلجنس أولاً.', 'error');
            }
            return false;
        }

        if (_studio.scope !== sc) {
            _studio.undoStack = [];
            _studio.redoStack = [];
            _studio.activeIdx = 0;
        }
        _studio.scope = sc;
        _studio.cues = deepCloneCaptions(caps);
        _studio.activeIdx = Math.max(0, Math.min(_studio.activeIdx, _studio.cues.length - 1));
        _studio.isDirty = false;

        toggleTheaterMode(true);
        _updateScopeBadge();
        _renderCueList();
        _updateSyncBadgeUI();
        _updateUndoRedoUI();

        if (opts.autoLoadAudio !== false) {
            if (sc === 'superAnyheroespro') {
                // Final post-montage captions are timed to the CUT timeline: use its audio
                if (_studio.audioScope !== 'superAnyheroespro' || !_studio.audioBlobUrl) {
                    var okTl = await reloadAudioFromActiveTimeline(false);
                    if (okTl) _studio.audioScope = 'superAnyheroespro';
                }
            } else {
                var bestAudio = opts.audioPath || _resolveBestSessionAudioPath();
                if (bestAudio && (bestAudio !== _studio.audioPath || _studio.audioScope !== 'si')) {
                    var okSi = await loadAudioFromFile(bestAudio);
                    if (okSi) _studio.audioScope = 'si';
                } else if (!bestAudio && !_studio.audioBlobUrl) {
                    var okSiTl = await reloadAudioFromActiveTimeline(false);
                    if (okSiTl) _studio.audioScope = 'si';
                }
            }
            _updateAudioSourceLabel();
        }

        _drawMotionStage(_getCurrentTimeSec());
        _drawWaveform(_getCurrentTimeSec());
        _updateTimeReadout(_getCurrentTimeSec());
        return true;
    }

    /**
     * Backward-compatible entry. Never auto-shows the studio; it only refreshes the
     * review buttons, unless `theaterMode: true` (explicit user click) is passed.
     */
    async function openOrRefresh(options) {
        var opts = options || {};
        _ensureMounted();
        refreshReviewButtons();
        if (opts.theaterMode) {
            return openForScope(opts.scope || _resolveDefaultScope(), opts);
        }
        if (_studio.theaterMode && opts.captions) {
            _studio.cues = deepCloneCaptions(opts.captions);
            _renderCueList();
        }
        return true;
    }

    // Session-only lifecycle: every panel load starts clean (no restore from disk/localStorage)
    // Closing or reloading the plugin in Premiere Pro wipes all session edits cleanly.
    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', function () {
            _purgeLegacyPersistentBackups();
            setTimeout(function () {
                _ensureMounted();
                refreshReviewButtons();
            }, 450);
        });
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        var _endPluginSessionCleanly = function () {
            try { _studio.isDirty = false; } catch (_) {}
            try { stopPlayback(); } catch (_) {}
            try { _purgeLegacyPersistentBackups(); } catch (_) {}
        };
        window.addEventListener('beforeunload', _endPluginSessionCleanly);
        window.addEventListener('pagehide', _endPluginSessionCleanly);
    }

    return {
        openOrRefresh: openOrRefresh,
        openForScope: openForScope,
        closeStudio: closeStudio,
        resetSession: resetSession,
        refreshReviewButtons: refreshReviewButtons,
        toggleTheaterMode: toggleTheaterMode,
        commitCaptionsEverywhere: commitCaptionsEverywhere,
        syncFromAddCaptionsChunks: syncFromAddCaptionsChunks,
        applyEditedCaptionsToPremiereTimeline: applyEditedCaptionsToPremiereTimeline,
        loadAudioFromFile: loadAudioFromFile,
        reloadAudioFromActiveTimeline: reloadAudioFromActiveTimeline,
        getSharedAudioElement: getSharedAudioElement,
        togglePlayPause: togglePlayPause,
        startPlayback: startPlayback,
        stopPlayback: stopPlayback,
        playCueWindow: playCueWindow,
        seekTo: seekTo,
        undoEdit: undoEdit,
        redoEdit: redoEdit,
        getState: function () { return _studio; },
        // Pure helpers exported for deterministic automated tests
        parseWavPeaksFromBuffer: parseWavPeaksFromBuffer,
        sanitizeCaptionTextForDisplay: sanitizeCaptionTextForDisplay,
        updateCueTextImmutableTime: updateCueTextImmutableTime,
        toggleCueKeyword: toggleCueKeyword,
        nudgeCueTiming: nudgeCueTiming,
        splitCueAtMiddleOrCursor: splitCueAtMiddleOrCursor,
        mergeCueWithNext: mergeCueWithNext,
        insertCueAfter: insertCueAfter,
        deleteCueAt: deleteCueAt,
        convertAddCaptionsChunksToAnyheroesproCaptions: convertAddCaptionsChunksToAnyheroesproCaptions
    };
});
