/**
 * Super anyheroespro Pro - Intelligent Montage Engine v1.0
 * 7-Stage Pipeline: Audio Intelligence → Caption Intelligence → Context Brain →
 * Precision Montage → Hook Injection → Group Effect → Caption Resync
 */
(function() {
    'use strict';

    var SuperAnyheroesproMontage = {};

    // ═══════════════════════════════════════════════════════════════
    // STAGE 1: Audio Intelligence - Silence & Stutter Detection
    // ═══════════════════════════════════════════════════════════════

    /**
     * Detect silence regions using FFmpeg silencedetect filter
     * @param {string} audioPath - Path to audio file
     * @param {object} opts - Options: { noiseDb: '-32dB', minDuration: 0.4 }
     * @returns {Promise<Array>} Array of { start, end, duration, type: 'silence' }
     */
    SuperAnyheroesproMontage.detectSilences = function(audioPath, opts) {
        var options = opts || {};
        var noiseDb = options.noiseDb || '-32dB';
        var minDuration = options.minDuration || 0.4;
        var ffmpegPath = window._ffmpegPath || 'ffmpeg';

        return new Promise(function(resolve, reject) {
            var cmd = '"' + ffmpegPath + '" -hide_banner -i "' + audioPath + '" -af "silencedetect=noise=' + noiseDb + ':d=' + minDuration + '" -f null -';

            var childProcess = require('child_process');
            childProcess.exec(cmd, { maxBuffer: 1024 * 1024 * 10 }, function(err, stdout, stderr) {
                var output = (stderr || '') + (stdout || '');
                var silences = [];
                var startPattern = /silence_start:\s*([\d.]+)/g;
                var endPattern = /silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/g;
                var starts = [];
                var match;

                while ((match = startPattern.exec(output)) !== null) {
                    starts.push(parseFloat(match[1]));
                }

                var endIdx = 0;
                while ((match = endPattern.exec(output)) !== null) {
                    var silEnd = parseFloat(match[1]);
                    var silDur = parseFloat(match[2]);
                    var silStart = (endIdx < starts.length) ? starts[endIdx] : silEnd - silDur;
                    silences.push({
                        start: silStart,
                        end: silEnd,
                        duration: silDur,
                        type: 'silence'
                    });
                    endIdx++;
                }

                console.log('[SuperAnyheroesproMontage] Detected ' + silences.length + ' silence regions');
                resolve(silences);
            });
        });
    };

    /**
     * Detect stutters and filler words from Deepgram word timestamps
     * Arabic fillers: يعني (contextual), امم, اه, ااا, ايييه, طب
     * Also detects immediate word repetitions (false starts)
     * @param {Array} words - Deepgram words: [{ word, start, end, confidence }]
     * @returns {Array} Array of { start, end, type: 'stutter'|'filler', word, confidence }
     */
    SuperAnyheroesproMontage.detectStutters = function(words, opts) {
        if (!words || words.length === 0) return [];

        // If window.detectAndTagStutters is available from gemini.js, use its advanced acoustic analysis!
        if (typeof window !== 'undefined' && typeof window.detectAndTagStutters === 'function') {
            var tagged = window.detectAndTagStutters(words);
            var cutsFromTagged = [];
            for (var tk = 0; tk < tagged.length; tk++) {
                var tItem = tagged[tk];
                var tText = (tItem.word || tItem.text || '').trim();
                var isFiller = tItem._isFiller || (typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(tText));
                var isStutter = tItem._isStutter;
                if (isFiller || isStutter) {
                    cutsFromTagged.push({
                        start: Math.max(0, (tItem.start || 0) - 0.04),
                        end: (tItem.end || 0) + 0.04,
                        type: isStutter ? 'stutter' : 'filler',
                        word: tText,
                        confidence: tItem.confidence || 0
                    });
                }
            }
            // An intra-word hesitation is not a full-word deletion.
            if (typeof window.anyheroesproIntraWordStutterCuts === 'function') {
                var partial = window.anyheroesproIntraWordStutterCuts(words, opts || {});
                cutsFromTagged = cutsFromTagged.concat(partial.filter(function (cut) {
                    return !cutsFromTagged.some(function (whole) { return whole.start <= cut.start && whole.end >= cut.end; });
                })).sort(function (a, b) { return a.start - b.start; });
            }
            if (cutsFromTagged.length > 0) {
                console.log('[SuperAnyheroesproMontage] Advanced acoustic engine detected ' + cutsFromTagged.length + ' stutters/fillers');
            }
            // Empty is a valid decision. Legacy guesses can remove digits and emphasis.
            return cutsFromTagged;
        }

        var ARABIC_HESITATION_REGEX = /^(يعني\s*)?([اآأإ]+|[اآأإ]+ه+|ام+|م+|اي+ه+|اح+م*|ت+\.{0,3}|um+|uh+|er+|ah+|hmm+|هم+|m+h*m*)$/i;
        var ARABIC_FILLERS = [
            'ا', 'اا', 'ااا', 'اااا', 'ااااا',
            'آ', 'آآ', 'آآآ', 'آآاا',
            'أ', 'أأ', 'أأأ',
            'اه', 'ااه', 'اهه', 'اااه', 'آه', 'آاه', 'آهه',
            'ام', 'امم', 'اممم', 'امممم',
            'مم', 'ممم', 'مممم',
            'هم', 'همم', 'هممم', 'همممم',
            'ايه', 'اييه', 'ايييه',
            'احم', 'اح',
            'ت', 'ت..', 'ت...',
            'هاه', 'هاا', 'هئ', 'اووه', 'اوف', 'تنهيدة',
            'um', 'uh', 'er', 'ah', 'umm', 'hmm', 'mmm', 'hmmm', 'hum'
        ];

        var EGYPTIAN_ALLOWED_REPEATS = [
            'كده كده', 'كده وكده', 'حبه حبه', 'حبة حبة', 'واحدة واحدة',
            'شوية شوية', 'شوي شوي', 'دقيقة دقيقة', 'يوم يوم', 'سنة سنة',
            'أول بأول', 'اول باول', 'خطوة خطوة', 'مرة مرة'
        ];

        function normToken(s) {
            return (s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '')
                .replace(/[آأإٱ]/g, 'ا')
                .replace(/[ة]/g, 'ه')
                .replace(/[ى]/g, 'ي')
                .replace(/[^\u0600-\u06FFa-zA-Z]/g, '')
                .trim().toLowerCase();
        }

        function isEmphatic(w1, w2) {
            var n1 = normToken(w1);
            var n2 = normToken(w2);
            var combo = n1 + ' ' + n2;
            for (var e = 0; e < EGYPTIAN_ALLOWED_REPEATS.length; e++) {
                if (normToken(EGYPTIAN_ALLOWED_REPEATS[e]) === combo) return true;
            }
            return false;
        }

        var cuts = [];

        var i = 0;
        while (i < words.length) {
            var w = words[i];
            var rawWord = (w.word || w.text || '').trim();
            var nWord = normToken(rawWord);

            // 1. Check known filler sounds / vocal fillers
            var isFill = (ARABIC_FILLERS.indexOf(rawWord) !== -1 || ARABIC_FILLERS.indexOf(nWord) !== -1 || ARABIC_HESITATION_REGEX.test(rawWord) || ARABIC_HESITATION_REGEX.test(nWord));
            if (typeof window !== 'undefined' && typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(rawWord)) {
                isFill = true;
            }
            if (isFill) {
                cuts.push({
                    start: Math.max(0, (w.start || 0) - 0.04),
                    end: (w.end || 0) + 0.04,
                    type: 'filler',
                    word: rawWord,
                    confidence: w.confidence || 0
                });
                i++;
                continue;
            }

            // 2. Check repetition bursts (like "ف ف ف الطفل")
            var burst = [i];
            var j = i + 1;
            while (j < words.length) {
                var nextRaw = (words[j].word || words[j].text || '').trim();
                var nextNorm = normToken(nextRaw);
                if (nextNorm && nextNorm === nWord) {
                    burst.push(j);
                    j++;
                } else {
                    break;
                }
            }

            if (burst.length >= 2) {
                var allowed = (burst.length === 2 && isEmphatic(rawWord, words[burst[1]].word || words[burst[1]].text));
                if (!allowed) {
                    // Excise all stutter instances except the final valid word!
                    for (var b = 0; b < burst.length - 1; b++) {
                        var bIdx = burst[b];
                        cuts.push({
                            start: Math.max(0, (words[bIdx].start || 0) - 0.04),
                            end: (words[bIdx].end || 0) + 0.03,
                            type: 'stutter',
                            word: words[bIdx].word || words[bIdx].text,
                            confidence: words[bIdx].confidence || 0
                        });
                    }
                }
                i = j;
                continue;
            }

            // 3. Check single-letter isolated stutter sounds excluding 'و'
            if (nWord.length === 1 && nWord !== 'و') {
                var prevGap = (i > 0) ? (w.start - (words[i - 1].end || 0)) : 1.0;
                var nextGap = (i < words.length - 1) ? ((words[i + 1].start || 0) - w.end) : 1.0;
                if (nextGap > 0.15 || prevGap > 0.15) {
                    cuts.push({
                        start: Math.max(0, (w.start || 0) - 0.03),
                        end: (w.end || 0) + 0.03,
                        type: 'stutter',
                        word: rawWord,
                        confidence: w.confidence || 0
                    });
                }
            }

            i++;
        }

        console.log('[SuperAnyheroesproMontage] Detected ' + cuts.length + ' stutters/fillers');
        return cuts;
    };

    // ═══════════════════════════════════════════════════════════════
    // STAGE 2: Cut Map Builder - Merge silence + stutter + captions
    // ═══════════════════════════════════════════════════════════════

    /**
     * Build a unified cut map merging silence regions, stutter detections,
     * and caption word boundaries to find optimal cut points
     * @param {Array} silences - From detectSilences()
     * @param {Array} stutters - From detectStutters()
     * @param {Array} captionWords - Word-level timestamps from caption pipeline
     * @param {object} opts - { padIn: 0.05, padOut: 0.08, minSpeechGap: 0.15 }
     * @returns {object} { speechSegments, cutRegions, totalSpeechDuration }
     */
    SuperAnyheroesproMontage.buildCutMap = function(silences, stutters, captionWords, opts) {
        var options = opts || {};
        var padIn = options.padIn || 0.05;   // 50ms buffer before speech
        var padOut = options.padOut || 0.08;  // 80ms buffer after speech
        var minSpeechGap = options.minSpeechGap || 0.15; // Merge speech chunks closer than 150ms

        // Combine all cut regions (silences + stutters)
        var allCuts = [];
        var i;

        for (i = 0; i < silences.length; i++) {
            allCuts.push({ start: silences[i].start, end: silences[i].end, type: silences[i].type });
        }
        var reviewCuts = [];
        for (i = 0; i < stutters.length; i++) {
            var candidate = stutters[i];
            // Estimated word starts are display hints, not safe audio cuts. A neighbor
            // merged into a partial cut could consume the protected end of the word.
            if (candidate.keep && (!candidate.snapped || silences.concat(stutters).some(function (other) {
                return other !== candidate && other.start <= candidate.end + 0.05 && other.end >= candidate.start - 0.05;
            }))) {
                reviewCuts.push(candidate);
                continue;
            }
            allCuts.push({ start: candidate.start, end: candidate.end, type: candidate.type });
        }

        // Sort by start time
        allCuts.sort(function(a, b) { return a.start - b.start; });

        // Merge overlapping cut regions
        var mergedCuts = [];
        for (i = 0; i < allCuts.length; i++) {
            if (mergedCuts.length > 0 && allCuts[i].start <= mergedCuts[mergedCuts.length - 1].end + 0.05) {
                mergedCuts[mergedCuts.length - 1].end = Math.max(mergedCuts[mergedCuts.length - 1].end, allCuts[i].end);
                if (allCuts[i].type !== 'silence') mergedCuts[mergedCuts.length - 1].type = allCuts[i].type;
            } else {
                mergedCuts.push({ start: allCuts[i].start, end: allCuts[i].end, type: allCuts[i].type });
            }
        }

        // Protect legitimate speech word boundaries from accidental clipping
        // NOTE: If a cut was created to excise a filler or stutter, DO NOT shrink it!
        if (captionWords && captionWords.length > 0) {
            for (i = 0; i < mergedCuts.length; i++) {
                var cut = mergedCuts[i];
                // Stutter/filler cuts are specifically intended to excise the words -> preserve full cut!
                if (cut.type === 'filler' || cut.type === 'stutter' || cut.type === 'repetition') {
                    continue;
                }

                // Check if any legitimate speech word overlaps with this cut region
                for (var w = 0; w < captionWords.length; w++) {
                    var word = captionWords[w];
                    var wordText = (word.word || word.text || '').trim();
                    if (word._isStutter || word._isFiller) continue;
                    if (typeof window !== 'undefined' && typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(wordText)) continue;

                    var wStart = word.start || 0;
                    var wEnd = word.end || 0;
                    // If silence cut overlaps with a legitimate speech word, shrink the cut to protect the word
                    if (cut.start < wEnd && cut.end > wStart) {
                        // Word is partially inside cut region
                        if (cut.start >= wStart && cut.start <= wEnd) {
                            // Cut starts during a word - move cut start to after the word
                            cut.start = wEnd + 0.01;
                        }
                        if (cut.end >= wStart && cut.end <= wEnd) {
                            // Cut ends during a word - move cut end to before the word
                            cut.end = wStart - 0.01;
                        }
                    }
                }
                // Remove invalid cuts (start >= end after adjustment)
                if (cut.start >= cut.end) {
                    mergedCuts.splice(i, 1);
                    i--;
                }
            }
        }

        // Invert cut regions to get speech segments with padding
        var totalDuration = 0;
        if (captionWords && captionWords.length > 0) {
            totalDuration = captionWords[captionWords.length - 1].end + 1.0;
        } else if (silences.length > 0) {
            totalDuration = silences[silences.length - 1].end + 1.0;
        }

        var speechSegments = [];
        var currentPos = 0;

        for (i = 0; i < mergedCuts.length; i++) {
            var speechStart = currentPos;
            var speechEnd = mergedCuts[i].start;

            // Apply padding
            var paddedStart = Math.max(0, speechStart - padIn);
            var paddedEnd = Math.min(totalDuration, speechEnd + padOut);

            if (paddedEnd - paddedStart > 0.1) { // Min 100ms speech segment
                // Merge with previous if gap is too small
                if (speechSegments.length > 0 && paddedStart - speechSegments[speechSegments.length - 1].end < minSpeechGap) {
                    speechSegments[speechSegments.length - 1].end = paddedEnd;
                } else {
                    speechSegments.push({ start: paddedStart, end: paddedEnd });
                }
            }

            currentPos = mergedCuts[i].end;
        }

        // Add final segment
        if (currentPos < totalDuration) {
            var finalStart = Math.max(0, currentPos - padIn);
            if (speechSegments.length > 0 && finalStart - speechSegments[speechSegments.length - 1].end < minSpeechGap) {
                speechSegments[speechSegments.length - 1].end = totalDuration;
            } else {
                speechSegments.push({ start: finalStart, end: totalDuration });
            }
        }

        // Calculate total speech duration
        var totalSpeechDuration = 0;
        for (i = 0; i < speechSegments.length; i++) {
            totalSpeechDuration += (speechSegments[i].end - speechSegments[i].start);
        }

        console.log('[SuperAnyheroesproMontage] Built cut map: ' + speechSegments.length + ' speech segments, ' + mergedCuts.length + ' cut regions, speech duration: ' + totalSpeechDuration.toFixed(1) + 's');

        return {
            speechSegments: speechSegments,
            cutRegions: mergedCuts,
            reviewCuts: reviewCuts,
            totalSpeechDuration: totalSpeechDuration,
            totalDuration: totalDuration
        };
    };

    // ═══════════════════════════════════════════════════════════════
    // STAGE 4: Caption Resync After Montage
    // ═══════════════════════════════════════════════════════════════

    /**
     * Recalculate all caption timestamps based on new timeline after cuts
     * @param {Array} originalCaptions - Original captions with timestamps
     * @param {Array} speechSegments - From buildCutMap().speechSegments
     * @returns {Array} New captions with adjusted timestamps
     */
    SuperAnyheroesproMontage.resyncCaptions = function(originalCaptions, speechSegments) {
        if (!originalCaptions || !speechSegments) return originalCaptions;

        var newCaptions = [];
        var cumulativeOffset = 0; // Total time removed before this segment
        var segIdx = 0;

        // Build a time mapping: for each speech segment, calculate the offset
        var timeMap = []; // { origStart, origEnd, newStart, newEnd }
        var newTimePos = 0;

        for (var s = 0; s < speechSegments.length; s++) {
            var seg = speechSegments[s];
            var segDuration = seg.end - seg.start;
            timeMap.push({
                origStart: seg.start,
                origEnd: seg.end,
                newStart: newTimePos,
                newEnd: newTimePos + segDuration
            });
            newTimePos += segDuration;
        }

        // Map each caption to new timeline
        for (var c = 0; c < originalCaptions.length; c++) {
            var cap = originalCaptions[c];
            var capStart = cap.start || 0;
            var capEnd = cap.end || 0;
            var rawText = (cap.text || cap.word || '').trim();
            if (!rawText) continue;

            // Purge vocal fillers, hesitations, and stutters from resynced subtitles
            if (cap._isStutter || cap._isFiller) continue;
            if (typeof window !== 'undefined') {
                if (typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(rawText)) continue;
                if (typeof window._isHesitationCaption === 'function' && window._isHesitationCaption(rawText)) continue;
                if (typeof window._sanitizeTextWithGoldenRules === 'function') {
                    rawText = window._sanitizeTextWithGoldenRules(rawText);
                } else if (typeof window._enforceEnglishLatinDictionary === 'function') {
                    rawText = window._enforceEnglishLatinDictionary(rawText);
                } else if (typeof window._correctEgyptianSpeechAnomalies === 'function') {
                    rawText = window._correctEgyptianSpeechAnomalies(rawText);
                }
            }

            // Find which speech segment contains this caption
            var mapped = false;
            for (var m = 0; m < timeMap.length; m++) {
                var tm = timeMap[m];
                if (capStart >= tm.origStart && capStart < tm.origEnd) {
                    // Caption starts in this segment
                    var offsetInSeg = capStart - tm.origStart;
                    var newStart = tm.newStart + offsetInSeg;
                    var newEnd = newStart + (capEnd - capStart);

                    // Clamp to segment boundary
                    newEnd = Math.min(newEnd, tm.newEnd);

                    var isImpCap = Boolean(cap.important) || (typeof window !== 'undefined' && typeof window._isImportantTerm === 'function' ? window._isImportantTerm(rawText) : false);
                    newCaptions.push({
                        text: rawText,
                        start: parseFloat(newStart.toFixed(3)),
                        end: parseFloat(newEnd.toFixed(3)),
                        important: isImpCap,
                        originalIndex: c
                    });
                    mapped = true;
                    break;
                }
            }

            // If caption falls entirely in a cut region, skip it
            if (!mapped) {
                console.log('[SuperAnyheroesproMontage] Caption dropped (in cut region): "' + rawText.substring(0, 30) + '..."');
            }
        }

        if (typeof window !== 'undefined' && typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function' && newCaptions.length > 0) {
            newCaptions = window.applyAnyheroesproGoldenRulesDeterministic(newCaptions, '5');
        } else if (typeof window !== 'undefined' && typeof window.enforceNoOrphansPass === 'function' && newCaptions.length > 0) {
            newCaptions = window.enforceNoOrphansPass(newCaptions);
        }

        console.log('[SuperAnyheroesproMontage] Resynced ' + newCaptions.length + '/' + originalCaptions.length + ' captions');
        return newCaptions;
    };

    // ═══════════════════════════════════════════════════════════════
    // STAGE 5: FFmpeg Precision Trim & Concat
    // ═══════════════════════════════════════════════════════════════

    /**
     * Generate FFmpeg filter complex command for multi-segment trim + concat
     * Uses frame-accurate trim/atrim filters with PTS reset
     * @param {string} inputPath - Source video path
     * @param {string} outputPath - Output video path
     * @param {Array} segments - Array of { start, end } speech segments
     * @param {object} opts - { fps: 30, crf: 18, audioCodec: 'aac', audioBitrate: '192k' }
     * @returns {string} Complete FFmpeg command
     */
    SuperAnyheroesproMontage.buildFFmpegConcatCommand = function(inputPath, outputPath, segments, opts) {
        var options = opts || {};
        var fps = options.fps || 30;
        var crf = options.crf || 18;

        var filterParts = [];
        var concatInputs = '';
        var n = segments.length;

        for (var i = 0; i < n; i++) {
            var seg = segments[i];
            filterParts.push('[0:v]trim=start=' + seg.start.toFixed(3) + ':end=' + seg.end.toFixed(3) + ',setpts=PTS-STARTPTS[v' + i + ']');
            filterParts.push('[0:a]atrim=start=' + seg.start.toFixed(3) + ':end=' + seg.end.toFixed(3) + ',asetpts=PTS-STARTPTS[a' + i + ']');
            concatInputs += '[v' + i + '][a' + i + ']';
        }

        filterParts.push(concatInputs + 'concat=n=' + n + ':v=1:a=1[outv][outa]');
        filterParts.push('[outa]aresample=async=1000:first_pts=0[finala]');

        var ffmpegPath = window._ffmpegPath || 'ffmpeg';
        var cmd = '"' + ffmpegPath + '" -y -i "' + inputPath + '" -filter_complex "' +
            filterParts.join('; ') +
            '" -map "[outv]" -map "[finala]" -c:v libx264 -crf ' + crf +
            ' -preset fast -fps_mode cfr -r ' + fps +
            ' -c:a aac -b:a 192k "' + outputPath + '"';

        return cmd;
    };

    /**
     * Execute the precision montage: trim + concat with FFmpeg
     * @param {string} inputPath - Source video
     * @param {string} outputPath - Output video
     * @param {Array} segments - Speech segments from buildCutMap()
     * @param {function} statusCallback - Progress callback
     * @returns {Promise<string>} Output path
     */
    SuperAnyheroesproMontage.executePrecisionTrimConcat = function(inputPath, outputPath, segments, statusCallback) {
        var cmd = SuperAnyheroesproMontage.buildFFmpegConcatCommand(inputPath, outputPath, segments);

        if (statusCallback) statusCallback('✂️ [Stage 4] محرك المونتاج الدقيق: تقطيع ' + segments.length + ' مقطع وتجميعهم بدقة...');

        return new Promise(function(resolve, reject) {
            var childProcess = require('child_process');
            var proc = childProcess.exec(cmd, { maxBuffer: 1024 * 1024 * 50 }, function(err, stdout, stderr) {
                if (err) {
                    console.error('[SuperAnyheroesproMontage] FFmpeg trim/concat error:', err.message);
                    reject(err);
                } else {
                    console.log('[SuperAnyheroesproMontage] Precision trim/concat completed: ' + outputPath);
                    resolve(outputPath);
                }
            });
        });
    };

    // ═══════════════════════════════════════════════════════════════
    // STAGE 6: Hook Injection - Reorder segments for hook-first
    // ═══════════════════════════════════════════════════════════════

    /**
     * Reorder speech segments to place the hook at the beginning
     * @param {Array} segments - Speech segments from buildCutMap()
     * @param {object} hookInfo - { startTime, endTime } of the hook in original timeline
     * @returns {Array} Reordered segments with hook first
     */
    SuperAnyheroesproMontage.injectHookFirst = function(segments, hookInfo) {
        if (!hookInfo || hookInfo.startTime === undefined) return segments;

        var hookStart = hookInfo.startTime;
        var hookEnd = hookInfo.endTime;
        var hookSegment = null;
        var remainingSegments = [];

        for (var i = 0; i < segments.length; i++) {
            var seg = segments[i];

            // Check if this segment contains the hook
            if (seg.start <= hookStart && seg.end >= hookEnd) {
                // Split: before hook, hook itself, after hook
                if (hookStart > seg.start + 0.1) {
                    remainingSegments.push({ start: seg.start, end: hookStart });
                }
                hookSegment = { start: hookStart, end: hookEnd, isHook: true };
                if (hookEnd < seg.end - 0.1) {
                    remainingSegments.push({ start: hookEnd, end: seg.end });
                }
            } else if (seg.start >= hookStart && seg.end <= hookEnd) {
                // Entire segment is the hook
                hookSegment = { start: seg.start, end: seg.end, isHook: true };
            } else {
                remainingSegments.push(seg);
            }
        }

        if (!hookSegment) {
            console.warn('[SuperAnyheroesproMontage] Hook segment not found in speech segments, keeping original order');
            return segments;
        }

        // Place hook first, then remaining in original order
        var result = [hookSegment];
        for (var r = 0; r < remainingSegments.length; r++) {
            result.push(remainingSegments[r]);
        }

        console.log('[SuperAnyheroesproMontage] Hook injected at position 0 (' + hookStart.toFixed(1) + 's - ' + hookEnd.toFixed(1) + 's)');
        return result;
    };

    // ═══════════════════════════════════════════════════════════════
    // MASTER PIPELINE: Full 7-Stage Orchestrator
    // ═══════════════════════════════════════════════════════════════

    /**
     * Execute the full Super anyheroespro Pro intelligent montage pipeline
     * @param {object} config - {
     *   audioPath: string,
     *   videoPath: string,
     *   outputPath: string,
     *   captions: Array,          // From caption pipeline
     *   deepgramWords: Array,     // Raw Deepgram word timestamps
     *   hookInfo: object|null,    // { startTime, endTime } or null for no hook
     *   silenceOpts: object,      // { noiseDb, minDuration }
     *   padOpts: object,          // { padIn, padOut, minSpeechGap }
     *   statusCallback: function
     * }
     * @returns {Promise<object>} { outputPath, newCaptions, cutMap, stats }
     */
    SuperAnyheroesproMontage.runFullPipeline = function(config) {
        var statusCb = config.statusCallback || function() {};

        return SuperAnyheroesproMontage.detectSilences(config.audioPath, config.silenceOpts)
            .then(function(silences) {
                statusCb('🔍 [Stage 1] تم اكتشاف ' + silences.length + ' منطقة صمت');

                // Stage 1b: Detect stutters from Deepgram words
                var stutters = SuperAnyheroesproMontage.detectStutters(config.deepgramWords || [], { pcm: config.pcm, fps: config.fps });
                statusCb('🗣️ [Stage 1] تم اكتشاف ' + stutters.length + ' تأتأة/حشو صوتي');

                // Stage 2: Build cut map
                var cutMap = SuperAnyheroesproMontage.buildCutMap(silences, stutters, config.deepgramWords, config.padOpts);
                statusCb('🗺️ [Stage 2] خريطة القطع: ' + cutMap.speechSegments.length + ' مقطع كلام، مدة الكلام: ' + cutMap.totalSpeechDuration.toFixed(1) + 'ث');

                // Stage 5: Hook injection (if provided)
                var segments = cutMap.speechSegments;
                if (config.hookInfo) {
                    segments = SuperAnyheroesproMontage.injectHookFirst(segments, config.hookInfo);
                    statusCb('🪝 [Stage 5] تم حقن الهوك في بداية الفيديو');
                }

                // Stage 7: Resync captions
                var newCaptions = SuperAnyheroesproMontage.resyncCaptions(config.captions, segments);
                statusCb('🔄 [Stage 7] تم مزامنة ' + newCaptions.length + ' كابشن مع التوقيتات الجديدة');

                // Stage 4: Execute precision trim/concat with FFmpeg
                return SuperAnyheroesproMontage.executePrecisionTrimConcat(
                    config.videoPath,
                    config.outputPath,
                    segments,
                    statusCb
                ).then(function(outputPath) {
                    var stats = {
                        originalDuration: cutMap.totalDuration,
                        speechDuration: cutMap.totalSpeechDuration,
                        silencesRemoved: silences.length,
                        stuttersRemoved: stutters.length - cutMap.reviewCuts.length,
                        pendingStutterReview: cutMap.reviewCuts.length,
                        segmentsKept: segments.length,
                        captionsResynced: newCaptions.length,
                        hookInjected: !!config.hookInfo,
                        timeSaved: (cutMap.totalDuration - cutMap.totalSpeechDuration)
                    };

                    statusCb('✅ [Pipeline Complete] تم المونتاج الذكي: توفير ' + stats.timeSaved.toFixed(1) + ' ثانية من الصمت والحشو');

                    return {
                        outputPath: outputPath,
                        newCaptions: newCaptions,
                        cutMap: cutMap,
                        segments: segments,
                        stats: stats
                    };
                });
            });
    };

    // Export
    window.SuperAnyheroesproMontage = SuperAnyheroesproMontage;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SuperAnyheroesproMontage;
    }
})();
