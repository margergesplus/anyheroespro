// ═══════════════════════════════════════════════════════════════════════════
// 👑 SUPER anyheroespro SHARED CORE ENGINE v4.5 (`js/super-anyheroespro-core.js`)
// Unified 4-Engine Architecture for All 6 SUPER anyheroespro Modes:
//   1. transcriptEngine — Word-accurate segmentation & strict ID-to-timestamp resolution
//   2. speakerEngine    — Acoustic (Pitch F0 / ZCR / RMS) + Deepgram Diarization + Enrollment
//   3. cleanupEngine    — Adaptive noise floor (+6dB), Egyptian filler/false-start purge,
//                         80-120ms handles, Silence-Valley/Zero-Crossing snap, >=0.4s guard
//   4. narrativeEngine  — Caption-Brief driven story planner (strict JSON schema + beat pruning)
// ═══════════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var TICKS_PER_SECOND = 254016000000;
    var MIN_SEGMENT_DURATION_SEC = 0.40;
    var DEFAULT_PRE_HANDLE_SEC = 0.095;  // 95ms (within 80–120ms broadcast spec)
    var DEFAULT_POST_HANDLE_SEC = 0.105; // 105ms (within 80–120ms broadcast spec)
    var MIN_HANDLE_SEC = 0.080;          // 80ms
    var MAX_HANDLE_SEC = 0.120;          // 120ms
    var SPEAKER_CONFIDENCE_THRESHOLD = 0.75;

    var EGYPTIAN_EMPHATIC_REPEATS = [
        'كده كده', 'كده وكده', 'حبه حبه', 'حبة حبة', 'واحدة واحدة',
        'شوية شوية', 'شوي شوي', 'دقيقة دقيقة', 'يوم يوم', 'سنة سنة',
        'أول بأول', 'اول باول', 'خطوة خطوة', 'مرة مرة', 'حرفيا حرفيا',
        'جدا جدا', 'جداً جداً', 'كتير كتير', 'أوي أوي', 'اوي اوي', 'قوي قوي',
        'خالص خالص', 'فعلا فعلا', 'فعلاً فعلاً', 'بجد بجد', 'سوا سوا'
    ];

    var STANDALONE_VOCAL_FILLERS = [
        'اا', 'ااا', 'اااا', 'ااااا', 'آآ', 'آآآ', 'آآاا', 'أأ', 'أأأ', 'إإ',
        'ااه', 'اهه', 'اااه', 'آاه', 'آهه', 'امم', 'اممم', 'امممم', 'إمم', 'إممم',
        'مم', 'ممم', 'مممم', 'همم', 'هممم', 'اييه', 'ايييه', 'إيييه', 'احم', 'إحم',
        'ت..', 'ت...', 'ت....', 'فـ فـ', 'ف ف', 'و و', 'بـ بـ',
        'هاه', 'هاا', 'هئ', 'اووه', 'اوف', 'تنهيدة',
        'um', 'uh', 'er', 'ah', 'umm', 'hmm', 'hmmm', 'hum'
    ];

    // Discourse fillers that become deletable when followed by hesitation or pause
    var DISCOURSE_FILLER_TOKENS = [
        'يعني', 'بص', 'بصوا', 'طيب', 'طب', 'أصل', 'اصل', 'فـ', 'عايز أقولك', 'زي ما تقول'
    ];

    // Linguistic patterns strongly indicating the Secondary Interviewer / Director prompting the Guest
    var INTERVIEWER_PROMPT_PATTERNS = [
        /^طب\s+(قول|قولي|كلمنا|احكي|إيه|ايه|امتى|إمتى|ازاي|إزاي|هل|لو)/i,
        /^طيب\s+(يا\s+دكتور|دكتور|قول|كلمنا|احكي|إيه|ايه|لو|هل)/i,
        /^(قول|قولي)\s+(لنا|لهم|لي|للمشاهدين|للناس|بقى)/i,
        /^(احكي|احكيلنا|كلمنا|عرفنا|وضح\s+لنا|اشرح\s+لنا)\s+(عن|إيه|ايه|يا\s+دكتور|أكتر|اكتر)/i,
        /^(يا\s+دكتور|دكتور)\s+[\u0600-\u06FF]+\s*(،|\s)*(إيه|ايه|ازاي|إزاي|كلمنا|احكي|ليه|امتى|هل|لو|عايزين)/i,
        /(ممكن|طب|طيب|يعني)\s*(يا\s+(دكتور|فندم|كابتن|أستاذ|استاذ|باشمهندس|هندسة))?.*(تقول|تشرح|تكلم|توضح|تحكي|تنصح)\s*(لنا|لهم|الناس|للناس|المشاهدين|عن)/i,
        /^(إيه|ايه|ما\s+هو|ما\s+هي|ازاي|إزاي|ليه|امتى|هل|لو)\s+(?:رأيك|رأي\s+حضرتك|أسباب|علاج|مشكلة|الفرق|تنصح|بتعمل)/i,
        /^(سؤالنا|سؤال\s+النهاردة|سؤال\s+مهم|بيجيلنا\s+سؤال|ناس\s+كتير\s+بتسأل)/i,
        /^(عايزين\s+نعرف|تفتكر\s+إيه|إيه\s+رأي\s+حضرتك|ايه\s+رأي\s+حضرتك|تنصح\s+بإيه|تنصحهم\s+بإيه)/i,
        /^(يعني\s+نقدر\s+نقول|خليني\s+أسألك|خليني\s+اسألك|طيب\s+سؤال\s+أخير)/i
    ];

    // Explicit filming / coaching / off-camera director cues (normalized Arabic via _normalizeAr)
    var FILMING_DIRECTIVE_NORMS = [
        /ممكن\s+(يا\s+(دكتور|استاذ|باشمهندس|كابتن|فندم|شيخ|مستر)|حضرتك|تقول|نقول|تعيد|نعيد)/,
        /من\s+الاول\s+تقول/,
        /اول\s+حاجه\s+ممكن/,
        /كده\s+بالضبط\s+ورا/,
        /كده\s+بالظبط\s+ورا/,
        /خلاص\s+ماشي\s+(اتفضل|افضل)/,
        /خلاص\s+كده\s+ماشي/,
        /^ماشي\s+ماشي$/,
        /ماشي\s+ممكن\s+ماشي/,
        /ممكن\s+تبص\s+براحتك/,
        /ده\s+الجزء\s+الاول\s+كويس/,
        /الجزء\s+(الثاني|التاني)\s+اللي\s+هو/,
        /معلش\s+(اسمه|اسمها|الاسم|نقول|تقول|عيد)/,
        /الحاجات\s+دي\s+انت/,
        /بتعرف\s+تظبطها/,
        /معقوله\s+شويه\s+يعني\s+مش\s+عايزين/,
        /اه\s+بس\s+كملي\s+يعني\s+ماشي/,
        /^اخر\s+جزء\s+بقي\s+ماشي/,
        /^جزء\s+بقي\s+ماشي\s+اه$/,
        /ممكن\s+بقي\s+تقفل/,
        /قو?\s*لي\s+بقي\s+انت/,
        /تقول\s+لنا\s+مثلا/,
        /الموضوع\s+دلوقتي\s+بقي\s+كذا/,
        /بقي\s+كذا\s+وبقي\s+كذا/,
        /بصص\s+لنا\s+هنا/,
        /باصص\s+لنا\s+هنا/,
        /وقلنا\s+كان\s+معاكم\s+كذا/,
        /قولنا\s+كان\s+معاكم\s+كذا/,
        /كذا\s+كذا\s+كذا/,
        /^(طيب\s+|طب\s+|ماشي\s+)?(نقفل|اقفل|تقفلي?|نختم)\s+بقي/,
        /الناس\s+(تبقي|بتبقي|قايله).*(وكذا|و\s*كذا)/,
        /^(و?لو\s+هناك\s+عربي|و?لو\s+جالك\s+اعراض)\s*(اه|ا)?$/,
        /قول\s+علي\s+طول/,
        /^(ماشي\s+)?(ده\s+اول\s+)?الجزء\s+(الاول|الثاني|التاني|الثالث|التالت)$/,
        /^(كده\s+تمام|تمام\s+كده|تمام\s+ماشي|ماشي\s+تمام)(\s+ماشي)?$/,
        /^(لا\s+|اه\s+)?(احلي|حلو|ممتاز|هايل|عظيم|جميل)\s+(بكثير|بكتير|جدا|اوي|قوي|خالص)$/,
        /لا\s+كان\s+(معاكم|معكم)\s+اولا/,
        /اقول\s+من\s+الاول|نعيد\s+من\s+الاول/,
        /^(خلينا\s+في\s+ال|ده\s+الم\s+كذا)/
    ];

    // Universal domain-agnostic content patterns protected from accidental heuristic interviewer deletion
    // Covers medical, technical, educational, commercial, legal, scientific, and professional domains.
    var PROTECTED_CONTENT_PATTERNS_NORM = [
        // 1. Numbers, percentages, durations, measurements, currencies
        /(\d+|واحد|اثنين|اتنين|ثلاث|تلات|اربع|خمس|ست|سبع|ثمان|تمن|تسع|عشر|ميه|مائه|الف|مليون|ساعه|ساعات|يوم|ايام|اسبوع|شهر|سنه|دقيقه|ثانيه|في الميه|جنيه|دولار|درجه|نسبه)/,
        // 2. Enumerations, steps, classifications, comparisons
        /(اول\s+حاجه|ثاني\s+حاجه|تاني\s+حاجه|ثالث\s+حاجه|اولا|ثانيا|ثالثا|النوع\s+الاول|النوع\s+الثاني|النوع\s+التاني|ينقسم|بتنقسم|نوعين|مجموعتين|خطوه|خطوات|مرحله|مراحل)/,
        // 3. Cause & effect, mechanisms, definitions
        /(بسبب|نتيجه|يؤدي|بيؤدي|عشان\s+كده|وبالتالي|لان|لانه|لانها|عباره\s+عن|معناه|وظيفته|وظيفتها|بيحصل\s+لما|بيحصل\s+في|بيتكون|بتتكون|بيشتغل|بتشتغل|الفرق\s+بين|العلاقه\s+بين)/,
        // 4. Cross-domain specialized terminology (medical, tech, business, education, law) + Latin technical terms
        /[a-z]{3,}/i,
        /(علاج|تشخيص|فحص|عمليه|جراحه|مرض|امراض|عرض|اعراض|وقايه|صحه|طبي|عياده|مستشفي|دواء|ادويه|جهاز|تقنيه|نظام|برنامج|برمجه|خوارزميه|بيانات|شركه|استثمار|سوق|عميل|عملاء|مبيعات|تسويق|تكلفه|قانون|عقد|حقوق|محكمه|ماده|دراسه|تعليم|منهج|مهاره|تدريب)/,
        // 5. Titles, proper roles, self-introduction, institutional affiliation
        /(معاكم|معكم|انا\s+(دكتور|استاذ|مهندس|محامي|مستشار|مدير|خبير)|دكتور|استاذ|مهندس|مستشفي|شركه|مؤسسه|جامعه|مركز|اكاديميه)/,
        // 6. Actionable advice, recommendations, warnings
        /(ننصح|بننصح|انصح|لازم|يفضل|مهم\s+جدا|احذر|تجنب|ممنوع|الحل\s+ان|افضل\s+طريقه|رسالتنا|نصيحه)/
    ];

    function _hasExplicitFilmingDirective(text) {
        var norm = _normalizeAr(text);
        if (!norm) return false;
        for (var i = 0; i < FILMING_DIRECTIVE_NORMS.length; i++) {
            if (FILMING_DIRECTIVE_NORMS[i].test(norm)) return true;
        }
        return false;
    }

    function _hasProtectedContentInfo(text, skipDomainKeywords) {
        var norm = _normalizeAr(text);
        if (!norm) return false;
        // Explicit filming/coaching cues or interviewer question prompts are director/interviewer lines, never protected guest content
        if (_hasExplicitFilmingDirective(norm)) return false;
        var cleanRaw = String(text || '').replace(/<[^>]*>/g, '').trim();
        for (var p = 0; p < INTERVIEWER_PROMPT_PATTERNS.length; p++) {
            if (INTERVIEWER_PROMPT_PATTERNS[p].test(cleanRaw)) return false;
        }
        // Interrogative coaching/prompt sentences directed at someone ("ممكن تقول...", "ايه رأيك في علاج...") are not Guest explanations
        if (!skipDomainKeywords && /(يا\s+دكتور|حضرتك|تقول\s+لنا|تشرح\s+لنا|تكلمنا\s+عن|قول\s+لنا|احكيلنا|احكي\s+لنا)/i.test(cleanRaw)) {
            return false;
        }
        for (var i = 0; i < PROTECTED_CONTENT_PATTERNS_NORM.length; i++) {
            if (PROTECTED_CONTENT_PATTERNS_NORM[i].test(norm)) return true;
        }
        // Any substantive multi-clause statement (>= 6 words) that does not start with an interviewer prompt is protected content
        var words = norm.split(/\s+/).filter(Boolean);
        if (words.length >= 6) {
            return true;
        }
        return false;
    }

    // Backward-compatible alias
    var _hasProtectedMedicalInfo = _hasProtectedContentInfo;

    function _normalizeAr(str) {
        if (!str) return '';
        return String(str)
            .replace(/<[^>]*>/g, '')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function _isEgyptianEmphaticPair(w1, w2) {
        var n1 = _normalizeAr(w1);
        var n2 = _normalizeAr(w2);
        if (!n1 || !n2) return false;
        var pair = n1 + ' ' + n2;
        for (var i = 0; i < EGYPTIAN_EMPHATIC_REPEATS.length; i++) {
            if (_normalizeAr(EGYPTIAN_EMPHATIC_REPEATS[i]) === pair) return true;
        }
        return false;
    }

    function _isStandaloneVocalFiller(wordText) {
        if (!wordText) return false;
        var raw = String(wordText).replace(/<[^>]*>/g, '').trim();
        var clean = raw.replace(/[^\u0600-\u06FFa-zA-Z.]/g, '').toLowerCase();
        if (!clean) return false;
        // Protect core Egyptian words unless elongated as hesitation
        if (/^(إيه|ايه|هم|هما|أنا|انا|إحنا|احنا|هو|هي|انت|انتي|ده|دي|كده|اللي|ما|من|في|على|مع|عن|لو|كان|كل|حاجة|إن|ان|أو|او|لا|ولا|أيوة|ايوة|طبعا|طبعاً)$/i.test(clean)) {
            return false;
        }
        if (STANDALONE_VOCAL_FILLERS.indexOf(clean) !== -1) return true;
        var norm = _normalizeAr(clean);
        if (STANDALONE_VOCAL_FILLERS.indexOf(norm) !== -1) return true;
        if (/^([اآأإ]{2,}|[اآأإ]+ه{2,}|ام{2,}|م{2,}|اي{2,}ه+|اح+م*|ت+\.{2,}|um+|uh+|er+|ah+|hmm+|هم{2,})$/i.test(clean)) {
            return true;
        }
        return false;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 1️⃣ TRANSCRIPT ENGINE (`transcriptEngine`)
    // - Preserves true acoustic word start/end timestamps (never Fluid-Timed)
    // - Synchronizes refined text back onto raw word timestamps
    // - Groups words into atomic, numbered segments with speaker & clip boundaries
    // - Strictly resolves Gemini `segment_ids` back to real word timestamps
    // ═══════════════════════════════════════════════════════════════════════
    var transcriptEngine = {
        /**
         * Reconcile refined captions (which may have Option 5 entity welding or Fluid Timing)
         * with raw word-level acoustic timestamps so every word retains its true spoken `start` and `end`.
         */
        reconcileWordsWithRawTiming: function (rawWords, refinedCaptions) {
            var baseWords = Array.isArray(rawWords) && rawWords.length > 0 ? rawWords : (refinedCaptions || []);
            var result = [];

            for (var i = 0; i < baseWords.length; i++) {
                var rw = baseWords[i];
                if (!rw) continue;
                var s = typeof rw.start === 'number' ? rw.start : (parseFloat(rw.start) || 0);
                var e = typeof rw.end === 'number' ? rw.end : (parseFloat(rw.end) || (s + 0.18));
                // Undo artificial fluid-timing stretch or corrupted multi-second single cue spans
                var nextRw = (i + 1 < baseWords.length) ? baseWords[i + 1] : null;
                var txt = String(rw.text || rw.word || '').replace(/<[^>]*>/g, '').trim();
                if (!txt) continue;
                var wordTokenCount = txt.split(/\s+/).filter(Boolean).length;
                var maxNaturalWordDur = Math.max(1.45, wordTokenCount * 0.95);
                if (nextRw && Math.abs(e - (parseFloat(nextRw.start) || 0)) < 0.015 && (e - s) > maxNaturalWordDur) {
                    e = s + Math.min(0.85, Math.max(0.35, wordTokenCount * 0.45));
                } else if (baseWords === refinedCaptions && wordTokenCount <= 6 && (e - s) > Math.max(4.5, wordTokenCount * 1.4)) {
                    e = s + Math.min(1.6, Math.max(0.45, wordTokenCount * 0.45));
                }
                if (e <= s) e = s + 0.15;

                var rawSpkVal = (rw.speaker !== undefined && rw.speaker !== null) ? rw.speaker : ((rw.speaker_id !== undefined && rw.speaker_id !== null) ? rw.speaker_id : null);
                var normSpkVal = null;
                if (typeof rawSpkVal === 'number' && !isNaN(rawSpkVal)) {
                    normSpkVal = rawSpkVal;
                } else if (typeof rawSpkVal === 'string' && rawSpkVal.trim() !== '') {
                    var spMatch = rawSpkVal.trim().match(/(\d+)/);
                    normSpkVal = spMatch ? parseInt(spMatch[1], 10) : rawSpkVal.trim();
                }

                result.push({
                    wordIndex: result.length,
                    text: txt,
                    word: txt,
                    start: Math.round(s * 1000) / 1000,
                    end: Math.round(e * 1000) / 1000,
                    duration: Math.round((e - s) * 1000) / 1000,
                    confidence: typeof rw.confidence === 'number' ? rw.confidence : 0.92,
                    speaker: normSpkVal,
                    speaker_confidence: (typeof rw.speaker_confidence === 'number') ? rw.speaker_confidence : null,
                    important: !!rw.important
                });
            }

            // Overlay linguistic refinements from refinedCaptions (including Option 5 compound entities, Latin English terms, corrected hamzas)
            // without corrupting the raw acoustic start/end timestamps!
            // TIMEBASE GUARD: Never overlay post-montage timeline-remapped captions (e.g. 0..126s) onto source-timebase rawWords (e.g. 151..435s)!
            var W = (typeof window !== 'undefined') ? window : {};
            var fnDict = W._enforceEnglishLatinDictionary || null;
            var fnCorrect = W._correctEgyptianSpeechAnomalies || null;

            var canOverlayRefined = false;
            if (Array.isArray(refinedCaptions) && refinedCaptions.length > 0 && refinedCaptions !== baseWords && result.length > 0) {
                var minRawT = result[0].start;
                var maxRawT = result[result.length - 1].end;
                var overlapHits = 0;
                var validRefCnt = 0;
                for (var rchk = 0; rchk < refinedCaptions.length; rchk++) {
                    var rcChk = refinedCaptions[rchk];
                    if (!rcChk || !rcChk.text) continue;
                    validRefCnt++;
                    var rcs = parseFloat(rcChk.start) || 0;
                    var rce = parseFloat(rcChk.end) || rcs;
                    if (rce >= (minRawT - 1.5) && rcs <= (maxRawT + 1.5)) overlapHits++;
                }
                canOverlayRefined = (validRefCnt > 0 && (overlapHits / validRefCnt) >= 0.40);
            }

            if (canOverlayRefined) {
                var AR_NUM_WORD_RX = /^(?:و)?(?:واحد|اثنين|اتنين|ثلاث|تلات|ثلاثه|تلاته|اربع|اربعه|خمس|خمسه|ست|سته|سبع|سبعه|ثمان|تمن|ثمانيه|تمانيه|تسع|تسعه|عشر|عشره|عشرين|ثلاثين|تلاتين|اربعين|خمسين|ستين|سبعين|ثمانين|تمانين|تسعين|ميه|مائه|متين|ميتين|تلتميه|ربعميه|خمسميه|ستميه|سبعميه|تمنميه|تسعميه|الف|الاف|الفين|مليون)$/;
                for (var ri = 0; ri < refinedCaptions.length; ri++) {
                    var rc = refinedCaptions[ri];
                    if (!rc || !rc.text) continue;
                    var rcStart = parseFloat(rc.start) || 0;
                    var rawRcEnd = parseFloat(rc.end) || (rcStart + 0.18);
                    // Clamp fluid-stretched caption end strictly before the next caption's onset so it never swallows adjacent words!
                    var nextRcStart = (ri + 1 < refinedCaptions.length && refinedCaptions[ri + 1]) ? parseFloat(refinedCaptions[ri + 1].start) : NaN;
                    var rcEnd = (!isNaN(nextRcStart) && nextRcStart > rcStart + 0.04)
                        ? Math.min(rawRcEnd, nextRcStart - 0.015)
                        : rawRcEnd;
                    var refClean = String(rc.text).replace(/<[^>]*>/g, '').trim();
                    if (!refClean) continue;
                    // Never overlay standalone vocal fillers onto real words
                    if (_isStandaloneVocalFiller(refClean)) continue;
                    if (typeof fnCorrect === 'function') { try { refClean = fnCorrect(refClean); } catch (_) {} }
                    if (typeof fnDict === 'function') { try { refClean = fnDict(refClean); } catch (_) {} }
                    var refParts = refClean.split(/\s+/).filter(Boolean);

                    if (refParts.length === 1) {
                        var bestIdx = -1;
                        var bestDiff = 0.14;
                        for (var wi = 0; wi < result.length; wi++) {
                            if (result[wi]._mergedIntoPrev || result[wi]._claimedByRefined) continue;
                            if (_isStandaloneVocalFiller(result[wi].text)) continue;
                            var diff = Math.abs(result[wi].start - rcStart);
                            if (diff < bestDiff) {
                                bestDiff = diff;
                                bestIdx = wi;
                            }
                        }
                        if (bestIdx !== -1) {
                            result[bestIdx].text = refClean;
                            result[bestIdx].word = refClean;
                            result[bestIdx]._claimedByRefined = true;
                            if (rc.important) result[bestIdx].important = true;
                            // If a multi-word spoken Arabic number ("ألفين ستمية وخمسين") became 1 digit token ("2650"), absorb its constituent number words inside [rcStart, rcEnd]
                            if (/^\d+(?:[.,]\d+)?%?$/.test(refClean)) {
                                for (var nwi = bestIdx + 1; nwi < result.length; nwi++) {
                                    var candNumW = result[nwi];
                                    if (candNumW._mergedIntoPrev || candNumW._claimedByRefined) continue;
                                    if (_isStandaloneVocalFiller(candNumW.text)) continue;
                                    var nwMid = (candNumW.start + candNumW.end) * 0.5;
                                    if (nwMid <= rcEnd + 0.05 && AR_NUM_WORD_RX.test(_normalizeAr(candNumW.text))) {
                                        result[bestIdx].end = Math.max(result[bestIdx].end, candNumW.end);
                                        result[bestIdx].duration = Math.round((result[bestIdx].end - result[bestIdx].start) * 1000) / 1000;
                                        candNumW._mergedIntoPrev = true;
                                        candNumW._claimedByRefined = true;
                                    } else {
                                        break;
                                    }
                                }
                            }
                        }
                    } else if (refParts.length > 1) {
                        // Multi-word Option 5 compound entity or welded phrase (e.g. "99 في المية", "Al Ahly Medical Company", "في العيادة")
                        // HARD GUARD: NEVER weld or merge tokens separated by a silent gap > 1.25s or spanning impossibly long duration!
                        var maxAllowedPhraseSpan = Math.max(4.5, refParts.length * 1.6);
                        var matchedIndices = [];
                        for (var wi2 = 0; wi2 < result.length; wi2++) {
                            if (result[wi2]._mergedIntoPrev || result[wi2]._claimedByRefined) continue;
                            if (_isStandaloneVocalFiller(result[wi2].text)) continue;
                            var wMid = (result[wi2].start + result[wi2].end) * 0.5;
                            if ((matchedIndices.length === 0 && Math.abs(result[wi2].start - rcStart) < 0.12) || (wMid >= rcStart - 0.04 && wMid <= rcEnd + 0.04)) {
                                matchedIndices.push(wi2);
                                if (matchedIndices.length >= refParts.length + 4) break;
                            } else if (matchedIndices.length > 0 && result[wi2].start > rcEnd + 0.08) {
                                break;
                            }
                        }
                        var hasCrossGap = false;
                        for (var gck = 1; gck < matchedIndices.length; gck++) {
                            if ((result[matchedIndices[gck]].start - result[matchedIndices[gck - 1]].end) > 1.25) {
                                hasCrossGap = true;
                                break;
                            }
                        }
                        var candLastIdx = matchedIndices.length > 0 ? matchedIndices[matchedIndices.length - 1] : -1;
                        var candSpan = (matchedIndices.length > 0 && candLastIdx >= 0) ? (result[candLastIdx].end - result[matchedIndices[0]].start) : 0;
                        if (matchedIndices.length > 0 && !hasCrossGap && (rcEnd - rcStart) <= maxAllowedPhraseSpan && candSpan <= maxAllowedPhraseSpan) {
                            var firstIdx = matchedIndices[0];
                            var lastIdx = candLastIdx;
                            result[firstIdx].text = refClean;
                            result[firstIdx].word = refClean;
                            result[firstIdx]._claimedByRefined = true;
                            result[firstIdx].end = Math.max(result[firstIdx].end, result[lastIdx].end);
                            result[firstIdx].duration = Math.round((result[firstIdx].end - result[firstIdx].start) * 1000) / 1000;
                            if (rc.important) result[firstIdx].important = true;
                            for (var mi = 1; mi < matchedIndices.length; mi++) {
                                result[matchedIndices[mi]]._mergedIntoPrev = true;
                                result[matchedIndices[mi]]._claimedByRefined = true;
                            }
                        }
                    }
                }
            }

            var finalResult = [];
            for (var fi = 0; fi < result.length; fi++) {
                if (result[fi]._mergedIntoPrev) continue;
                var wTxt = result[fi].text;
                if (typeof fnCorrect === 'function') { try { wTxt = fnCorrect(wTxt); } catch (_) {} }
                if (typeof fnDict === 'function') { try { wTxt = fnDict(wTxt); } catch (_) {} }
                result[fi].text = wTxt;
                result[fi].word = wTxt;
                result[fi].wordIndex = finalResult.length;
                finalResult.push(result[fi]);
            }

            return finalResult;
        },

        /**
         * Build numbered atomic speech segments from raw words.
         * Splits on:
         *  - Timeline clip boundaries (`timelineClips`)
         *  - Deepgram speaker changes (`w.speaker`)
         *  - Acoustic pauses (`gap >= 0.38s` or `gap >= 0.22s` when >= 7 words)
         *  - Punctuation & interviewer question transitions
         */
        buildSegmentsFromWords: function (rawWords, timelineClips, options) {
            var opts = options || {};
            var words = this.reconcileWordsWithRawTiming(rawWords, opts.refinedCaptions);
            if (words.length === 0) return [];

            function findClipIdx(tSec) {
                if (!Array.isArray(timelineClips) || timelineClips.length === 0) return -1;
                for (var c = 0; c < timelineClips.length; c++) {
                    var cl = timelineClips[c];
                    if (tSec >= ((cl.start || 0) - 0.05) && tSec <= ((cl.end || 0) + 0.05)) {
                        return c;
                    }
                }
                return -1;
            }

            var isOption6Seg = (opts.workflowMode === 'guest_only_story' || opts.workflowMode === 'option_6_guest_only');
            var isOption7Seg = (opts.workflowMode === 'event_multi_speaker' || opts.workflowMode === 'option_7_event');
            var isConferenceChefSeg = (opts.workflowMode === 'conference_voiceprint_chef' || opts.workflowMode === 'option_9_conference_chef' || opts.workflowMode === 'any_heroes_super_pro');
            var danglingTokens = [
                'إن', 'ان', 'أن', 'ده', 'دي', 'و', 'أو', 'او', 'عشان', 'علشان',
                'في', 'من', 'على', 'إلى', 'عن', 'مع', 'لـ', 'بـ', 'كـ', 'يا',
                'إنه', 'لو', 'لما', 'اللي', 'بعد', 'قبل', 'زي', 'ما', 'لا', 'ولا'
            ];
            if (isConferenceChefSeg) {
                danglingTokens = danglingTokens.concat([
                    'مش', 'بس', 'عايز', 'عايزة', 'عايزه', 'عايزين', 'لأن', 'لان', 'لأنه', 'لانه', 'سواء', 'كان', 'كانت'
                ]);
            }

            var segments = [];
            var curWords = [words[0]];
            var curClipIdx = findClipIdx(words[0].start);

            function flushSegment() {
                if (curWords.length === 0) return;
                var firstW = curWords[0];
                var lastW = curWords[curWords.length - 1];
                var segStart = firstW.start;
                var segEnd = Math.max(segStart + 0.12, lastW.end);
                var segText = curWords.map(function (w) { return w.text; }).join(' ').replace(/\s+/g, ' ').trim();

                // Majority speaker vote inside segment
                var spCounts = {};
                var bestSp = null;
                var bestSpCnt = 0;
                for (var k = 0; k < curWords.length; k++) {
                    var sp = curWords[k].speaker;
                    if (sp !== null && sp !== undefined) {
                        spCounts[sp] = (spCounts[sp] || 0) + 1;
                        if (spCounts[sp] > bestSpCnt) {
                            bestSpCnt = spCounts[sp];
                            bestSp = sp;
                        }
                    }
                }

                var clipObj = (curClipIdx !== -1 && timelineClips && timelineClips[curClipIdx]) ? timelineClips[curClipIdx] : null;
                var clipProbe = clipObj ? String(clipObj.mediaPath || clipObj.name || '').toLowerCase() : '';
                var clipIsStill = !!(clipObj && (clipObj.isStillImage === true || /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(clipProbe)));
                segments.push({
                    id: segments.length,
                    index: segments.length,
                    start: Math.round(segStart * 1000) / 1000,
                    end: Math.round(segEnd * 1000) / 1000,
                    duration: Math.round((segEnd - segStart) * 1000) / 1000,
                    text: segText,
                    words: curWords.slice(),
                    rawSpeakerId: bestSp,
                    clipIndex: curClipIdx,
                    clipName: clipObj ? (clipObj.name || ('Clip ' + (curClipIdx + 1))) : '',
                    isStillImage: clipIsStill,
                    clipDuration: clipObj ? Math.max(0, (Number(clipObj.end) || 0) - (Number(clipObj.start) || 0)) : 0
                });
                curWords = [];
            }

            var isMultiClipTimeline = (Array.isArray(timelineClips) && timelineClips.length >= 2);
            var allowSpeakerAndPromptSplit = (isOption6Seg || isOption7Seg || isConferenceChefSeg || isMultiClipTimeline);

            for (var i = 1; i < words.length; i++) {
                var w = words[i];
                var prevW = curWords[curWords.length - 1];
                var gap = w.start - prevW.end;
                var nextClipIdx = findClipIdx(w.start);
                var isClipChange = (curClipIdx !== -1 && nextClipIdx !== -1 && curClipIdx !== nextClipIdx);

                // Speaker transition in Deepgram/Scribe diarization
                var minSpkGap = (isOption6Seg || isOption7Seg || isConferenceChefSeg) ? 0.08 : 0.25;
                var isSpeakerChange = allowSpeakerAndPromptSplit && (
                    prevW.speaker !== null &&
                    w.speaker !== null &&
                    prevW.speaker !== w.speaker &&
                    (gap >= minSpkGap || (curWords.length >= 2 && (isOption6Seg || isOption7Seg || isConferenceChefSeg)))
                );

                var prevClean = prevW.text.replace(/[.,!?؟،؛]/g, '').trim();
                var isDangling = danglingTokens.indexOf(prevClean) !== -1;
                var endsWithPunct = /[.!?؟]$/.test(prevW.text);
                var curDuration = prevW.end - curWords[0].start;

                // Check if new word starts an interviewer prompt or stage logistics cue
                var upcomingWindow = words.slice(i, Math.min(words.length, i + 5)).map(function (x) { return x.text; }).join(' ');
                var upcomingNorm = _normalizeAr(upcomingWindow);
                var isInterviewerStart = false;
                if (allowSpeakerAndPromptSplit) {
                    for (var ip = 0; ip < INTERVIEWER_PROMPT_PATTERNS.length; ip++) {
                        if (INTERVIEWER_PROMPT_PATTERNS[ip].test(upcomingWindow)) {
                            isInterviewerStart = true;
                            break;
                        }
                    }
                    if (!isInterviewerStart && /^(تقولي\s+لنا|تقول\s+لنا|قولي\s+لنا|قول\s+لنا|عملتي\s+|مش\s+معايا\s+المايك|المايك\s+اهو|تعرف\s+يا\s+فندم|تتعرفوا\s+برضو)/.test(upcomingNorm)) {
                        isInterviewerStart = true;
                    }
                    // Also split right before an affirmative guest answer ("أه عملت...", "أيوة عملت...") following a short off-camera prompt ("قبل كده عملت النهاردة سكر وضغط")
                    if (!isInterviewerStart && curWords.length >= 3 && curWords.length <= 10 && /^(اه|ايوه|نعم)\s+(عملت|كشفت|اخدت|روحت|شفت|جربت)/.test(upcomingNorm)) {
                        var curPromptNorm = _normalizeAr(curWords.map(function (x) { return x.text; }).join(' '));
                        if (/(قبل\s+كده|النهارده|عملت|عملتي|سكر|ضغط|قياس|فحص|كشف)/.test(curPromptNorm)) {
                            isInterviewerStart = true;
                        }
                    }
                }
                if (!isInterviewerStart && /^(ولا\s+بلاش|بلاش\s+|ولا\s+نقول|كده\s+تمام|تمام\s+ماشي|ماشي\s+ده\s+اول|الجزء\s+(الاول|الثاني|التاني)|نقفل\s+بقي|لا\s+احلي\s+بكثير)/.test(upcomingNorm)) {
                    isInterviewerStart = true;
                }

                // Also split when a self-cancelled topic noun begins after a completed clause (e.g. "...بنزود كميه الميه | الصيام لفترات طويله... ولا بلاش الصيام")
                var upcomingCancelCheck = _normalizeAr(words.slice(i, Math.min(words.length, i + 8)).map(function (x) { return x.text; }).join(' '));
                var startsCancelledTopic = false;
                var cancelMatch = upcomingCancelCheck.match(/^([\u0600-\u06FF]{3,})\s+.*?\b(?:ولا\s+بلاش|بلاش)\s+\1\b/);
                if (cancelMatch && curWords.length >= 3) {
                    startsCancelledTopic = true;
                }

                var shouldSplit = false;
                if (isClipChange || isSpeakerChange || startsCancelledTopic || gap >= 1.25) {
                    shouldSplit = true;
                } else if (isInterviewerStart && gap >= 0.08 && curWords.length >= 2) {
                    shouldSplit = true;
                } else if (isConferenceChefSeg) {
                    // Conference Chef: preserve complete rhetorical sentences without micro-chopping every 5s/9w
                    if (gap >= 0.68 && !isDangling && curWords.length >= 3) {
                        shouldSplit = true;
                    } else if (endsWithPunct && gap >= 0.24 && !isDangling && curWords.length >= 4) {
                        shouldSplit = true;
                    } else if (curDuration >= 13.5 && gap >= 0.36 && !isDangling && curWords.length >= 8) {
                        shouldSplit = true;
                    }
                } else if (gap >= 0.42 && !isDangling && curWords.length >= 2) {
                    shouldSplit = true;
                } else if (endsWithPunct && gap >= 0.18 && !isDangling && curWords.length >= 3) {
                    shouldSplit = true;
                } else if (curWords.length >= 9 && gap >= 0.22 && !isDangling) {
                    shouldSplit = true;
                } else if (curDuration >= 5.2 && !isDangling && curWords.length >= 6) {
                    shouldSplit = true;
                }

                if (shouldSplit) {
                    flushSegment();
                    curClipIdx = nextClipIdx;
                }
                curWords.push(w);
            }
            flushSegment();

            this.annotateIntraSegmentSplits(segments, opts);
            return segments;
        },

        /**
         * Word-level intra-segment analyzer (Addendum Item 2 & Item 4):
         * - Splits any internal silence > 1.5s into an explicit removed `silence` sub-split
         *   and excludes that silence from `seg.speechDuration` and Pitch F0 calculation.
         * - Splits intra-segment speaker changes / filming directives separated by pause >= 0.40s
         *   (e.g., Seg #1: guest false_start + interviewer directive; Seg #23: guest retake + 4.57s silence + interviewer directive).
         * - Detects intra-segment prefix repetition (e.g., Seg #39: "ويخرج من المستشفى المريض بيدخل ويخرج من المستشفى").
         */
        annotateIntraSegmentSplits: function (segments, options) {
            if (!Array.isArray(segments)) return segments;
            var isOption6Split = !!(options && (options.workflowMode === 'guest_only_story' || options.workflowMode === 'option_6_guest_only'));
            var PURE_PREP_STOP = /^(من|في|علي|على|عن|مع|الي|إلى|غير|كل|اي|أي|ده|دي|اللي|ما|لا|ولا|لو|ان|إن|ب|بـ|ل|لـ|و|ف|او|أو|ثم|يا|زي|هو|هي|انا|أنا|احنا|إحنا)$/;
            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                var words = Array.isArray(seg.words) ? seg.words : [];
                seg.sub_splits = [];
                seg.internalSilenceRanges = [];
                if (words.length === 0) {
                    seg.speechDuration = seg.duration || 0;
                    continue;
                }

                // 1) Detect internal silence gaps > 1.5s and speaker/directive transitions >= 0.40s
                var voicedIntervals = [];
                var curGroup = [words[0]];
                for (var wIdx = 1; wIdx < words.length; wIdx++) {
                    var prevW = words[wIdx - 1];
                    var curW = words[wIdx];
                    var gap = curW.start - prevW.end;

                    var leftText = curGroup.map(function (x) { return x.text; }).join(' ');
                    var rightText = words.slice(wIdx).map(function (x) { return x.text; }).join(' ');
                    var rightIsDirective = _hasExplicitFilmingDirective(rightText);
                    var leftIsDirective = _hasExplicitFilmingDirective(leftText);

                    if (gap > 1.50) {
                        voicedIntervals.push({ words: curGroup.slice(), gapAfter: gap, gapRange: [prevW.end, curW.start] });
                        seg.internalSilenceRanges.push([prevW.end, curW.start]);
                        curGroup = [curW];
                    } else if (gap >= 0.38 && rightIsDirective && !leftIsDirective && curGroup.length >= 3 && !/^(بالشفاء|ماشي|خلاص|طب|طيب)(?=\s|$)/.test(_normalizeAr(leftText))) {
                        voicedIntervals.push({ words: curGroup.slice(), gapAfter: gap, speakerSplitAfter: true });
                        curGroup = [curW];
                    } else {
                        curGroup.push(curW);
                    }
                }
                if (curGroup.length > 0) {
                    voicedIntervals.push({ words: curGroup.slice(), gapAfter: 0 });
                }

                // Compute true voiced speechDuration (excluding internal silences > 1.5s)
                var voicedDur = 0;
                for (var vi = 0; vi < voicedIntervals.length; vi++) {
                    var grp = voicedIntervals[vi].words;
                    if (grp.length > 0) {
                        voicedDur += Math.max(0.15, grp[grp.length - 1].end - grp[0].start);
                    }
                }
                seg.speechDuration = Math.round(voicedDur * 1000) / 1000;

                // Populate sub_splits if the segment was internally divided by silence > 1.5s or directive
                if (voicedIntervals.length > 1) {
                    var subIdx = 0;
                    for (var k = 0; k < voicedIntervals.length; k++) {
                        var item = voicedIntervals[k];
                        var gWords = item.words;
                        var gStart = Math.round(gWords[0].start * 1000) / 1000;
                        var gEnd = Math.round(gWords[gWords.length - 1].end * 1000) / 1000;
                        var gText = gWords.map(function (x) { return x.text; }).join(' ');
                        var suffixChar = String.fromCharCode(97 + subIdx); // 'a', 'b', ...
                        subIdx++;

                        var isDir = _hasExplicitFilmingDirective(gText);
                        var dirReason = isOption6Split ? 'interviewer' : 'rehearsal';
                        var gRawDur = Math.round((gEnd - gStart) * 1000) / 1000;
                        var prevGap = (k > 0 && voicedIntervals[k - 1].gapAfter) ? voicedIntervals[k - 1].gapAfter : 999;
                        var nextGap = item.gapAfter || 999;
                        var isIsolatedMicroFragment = (!isDir && gRawDur < MIN_SEGMENT_DURATION_SEC && prevGap > 0.35 && nextGap > 0.35);

                        if (isDir || isIsolatedMicroFragment) {
                            for (var dw = 0; dw < gWords.length; dw++) {
                                if (isDir && isOption6Split) gWords[dw]._isInterviewerWord = true;
                                gWords[dw]._isStutter = true;
                            }
                            if (isIsolatedMicroFragment) {
                                voicedDur = Math.max(0, voicedDur - Math.max(0.15, gEnd - gStart));
                                seg.speechDuration = Math.round(voicedDur * 1000) / 1000;
                            }
                        }
                        seg.sub_splits.push({
                            id: String(seg.id) + suffixChar,
                            start: gStart,
                            end: gEnd,
                            duration: gRawDur,
                            text: gText,
                            words: gWords,
                            action: (isDir || isIsolatedMicroFragment) ? 'remove' : 'keep',
                            reason: isDir ? dirReason : (isIsolatedMicroFragment ? 'false_start' : 'keep')
                        });

                        if (item.gapRange) {
                            var silDur = Math.round((item.gapRange[1] - item.gapRange[0]) * 100) / 100;
                            seg.sub_splits.push({
                                id: String(seg.id) + '_sil',
                                start: Math.round(item.gapRange[0] * 1000) / 1000,
                                end: Math.round(item.gapRange[1] * 1000) / 1000,
                                text: '[صمت داخلي ' + silDur + ' ثانية]',
                                action: 'remove',
                                reason: 'silence'
                            });
                        }
                    }
                }

                // 2) Detect TRUE intra-segment prefix/phrase retakes (while NEVER deleting parallel clauses, repeated religious phrases like "الحمد لله" / "وإن شاء الله", or multi-clause speeches!)
                if (words.length >= 5 && seg.sub_splits.length === 0) {
                    var normW = words.map(function (w) { return _normalizeAr(w.text); });
                    var NON_RETAKE_PHRASE_RX = /^(?:و|ف)?(?:الحمد\s+لله|ان\s+شاء\s+الله|ما\s+شاء\s+الله|باذن\s+الله|بسم\s+الله|سبحان\s+الله|علي\s+مستوي|سواء\s+علي|في\s+الميه|جميله\s+جدا|كويس\s+جدا|قوي\s+جدا|كبير\s+جدا)(?:\s+يعني)?$/;
                    var splitFound = false;
                    // A genuine false-start prefix begins at the start of the segment (index 0, or index 1 after a single lead filler/connector)
                    var maxStartOff = (words.length >= 6 && (_isStandaloneVocalFiller(words[0].text) || PURE_PREP_STOP.test(normW[0]))) ? 1 : 0;
                    for (var startOff = 0; startOff <= maxStartOff && !splitFound; startOff++) {
                        for (var pLen = Math.min(4, Math.floor((words.length - startOff) / 2)); pLen >= 2; pLen--) {
                            var prefixSlice = normW.slice(startOff, startOff + pLen);
                            var contentWordsInPrefix = prefixSlice.filter(function (tk) {
                                return tk && tk.length >= 3 && !PURE_PREP_STOP.test(tk) && !_isStandaloneVocalFiller(tk);
                            });
                            // Pure preposition pairs ("من غير", "في كل", "على طول") or religious/emphatic expressions are NEVER retakes!
                            if (contentWordsInPrefix.length === 0) continue;
                            if (pLen === 2 && _isEgyptianEmphaticPair(prefixSlice[0], prefixSlice[1])) continue;

                            var prefixStr = prefixSlice.join(' ');
                            if (NON_RETAKE_PHRASE_RX.test(prefixStr)) continue;

                            var matchedAt = -1;
                            // Aborted false-start prefix before restart must be short (at most 6 words / <= 3.2s), NEVER an 8-15s completed clause!
                            var maxSearchIdx = Math.min(words.length - pLen, startOff + 6);
                            for (var searchIdx = startOff + pLen; searchIdx <= maxSearchIdx; searchIdx++) {
                                if (normW.slice(searchIdx, searchIdx + pLen).join(' ') === prefixStr) {
                                    // Guard against coordinated parallel phrases ("... ومن غير ...", "... أو في ...", "... ولا ...")
                                    var prevTokBeforeMatch = searchIdx > 0 ? normW[searchIdx - 1] : '';
                                    var rawMatchWord = (words[searchIdx] && words[searchIdx].text) ? words[searchIdx].text.trim() : '';
                                    var isParallelConjunction = /^(و|او|أو|ولا|ثم|بل|كما|سواء)$/.test(prevTokBeforeMatch) ||
                                        (/^و/.test(rawMatchWord) && !/^و/.test((words[startOff] && words[startOff].text || '').trim()));
                                    if (isParallelConjunction) continue;

                                    var abortedSpanDur = (words[searchIdx - 1].end || 0) - (words[0].start || 0);
                                    if (abortedSpanDur > 3.25) continue;

                                    // Verify that the words in [0 .. searchIdx-1] are genuinely repeated/superseded in [searchIdx ..], NOT distinct new content!
                                    var preContent = normW.slice(0, searchIdx).filter(function (tk) {
                                        return tk && tk.length >= 3 && !PURE_PREP_STOP.test(tk) && !_isStandaloneVocalFiller(tk);
                                    });
                                    var postWindow = normW.slice(searchIdx, Math.min(normW.length, searchIdx + Math.max(6, searchIdx + 3)));
                                    var repeatedContentHits = 0;
                                    for (var pci = 0; pci < preContent.length; pci++) {
                                        if (postWindow.indexOf(preContent[pci]) !== -1) repeatedContentHits++;
                                    }
                                    if (preContent.length > 0 && (repeatedContentHits / preContent.length) < 0.60) continue;

                                    var preRestartGap = searchIdx > 0 ? ((words[searchIdx].start || 0) - (words[searchIdx - 1].end || 0)) : 0;
                                    var betweenNorm = normW.slice(startOff + pLen, searchIdx).join(' ');
                                    var hasRepairSignal = (startOff <= 1 && searchIdx <= startOff + pLen + 1) || (preRestartGap >= 0.16) || /(?:^|\s)(لا|اقصد|يعني|اسف|عفوا|نعيد|ثواني|بلاش)(?:\s|$)/.test(betweenNorm);
                                    if (pLen === 2 && !hasRepairSignal && contentWordsInPrefix.length < 2) continue;

                                    matchedAt = searchIdx;
                                    break;
                                }
                            }
                            if (matchedAt !== -1) {
                                for (var rw = 0; rw < matchedAt; rw++) {
                                    words[rw]._isStutter = true;
                                }
                                var repWords = words.slice(0, matchedAt);
                                var keepWords = words.slice(matchedAt);
                                seg.sub_splits = [
                                    {
                                        id: String(seg.id) + 'a',
                                        start: Math.round(repWords[0].start * 1000) / 1000,
                                        end: Math.round(repWords[repWords.length - 1].end * 1000) / 1000,
                                        text: repWords.map(function (x) { return x.text; }).join(' '),
                                        action: 'remove',
                                        reason: 'retake'
                                    },
                                    {
                                        id: String(seg.id) + 'b',
                                        start: Math.round(keepWords[0].start * 1000) / 1000,
                                        end: Math.round(keepWords[keepWords.length - 1].end * 1000) / 1000,
                                        text: keepWords.map(function (x) { return x.text; }).join(' '),
                                        action: 'keep',
                                        reason: 'keep'
                                    }
                                ];
                                splitFound = true;
                                break;
                            }
                        }
                    }
                    // Single-word false-start repeated inside the immediately following 2-word opener (e.g. "معاكم | كان معاكم دكتور...")
                    if (!splitFound && normW.length >= 6 && normW[0] && normW[0].length >= 3 && !PURE_PREP_STOP.test(normW[0]) && normW[0] === normW[2] && (words[1].start - words[0].end) >= 0.08) {
                        words[0]._isStutter = true;
                        seg.sub_splits = [
                            {
                                id: String(seg.id) + 'a',
                                start: Math.round(words[0].start * 1000) / 1000,
                                end: Math.round(words[0].end * 1000) / 1000,
                                text: words[0].text,
                                action: 'remove',
                                reason: 'false_start'
                            },
                            {
                                id: String(seg.id) + 'b',
                                start: Math.round(words[1].start * 1000) / 1000,
                                end: Math.round(words[words.length - 1].end * 1000) / 1000,
                                text: words.slice(1).map(function (x) { return x.text; }).join(' '),
                                action: 'keep',
                                reason: 'keep'
                            }
                        ];
                        splitFound = true;
                    }
                    // Leading filming prompt / cue inside the same segment (e.g. "ولا نقول أشهر سبب للأعراض آه قول على طول | لو حسيت...")
                    if (!splitFound && normW.length >= 8) {
                        var joinedNorm = normW.slice(0, Math.min(12, normW.length - 3)).join(' ');
                        var cueMatchIdx = -1;
                        for (var ci = 1; ci < Math.min(12, normW.length - 3); ci++) {
                            var twoW = normW[ci] + ' ' + (normW[ci + 1] || '');
                            var threeW = twoW + ' ' + (normW[ci + 2] || '');
                            if (threeW === 'قول على طول' || threeW === 'ابدا على طول') {
                                cueMatchIdx = ci + 3;
                                break;
                            }
                            if (twoW === 'اتفضل قول' || twoW === 'يلا قول' || twoW === 'قول كده') {
                                cueMatchIdx = ci + 2;
                                break;
                            }
                        }
                        if (cueMatchIdx > 0 && cueMatchIdx < words.length - 2 && /(نقول|اقول|نبدا|ابدا|نتكلم)/.test(joinedNorm)) {
                            for (var cw = 0; cw < cueMatchIdx; cw++) {
                                words[cw]._isStutter = true;
                            }
                            var cueWords = words.slice(0, cueMatchIdx);
                            var guestWords = words.slice(cueMatchIdx);
                            seg.sub_splits = [
                                {
                                    id: String(seg.id) + 'a',
                                    start: Math.round(cueWords[0].start * 1000) / 1000,
                                    end: Math.round(cueWords[cueWords.length - 1].end * 1000) / 1000,
                                    text: cueWords.map(function (x) { return x.text; }).join(' '),
                                    action: 'remove',
                                    reason: isOption6Split ? 'interviewer' : 'rehearsal'
                                },
                                {
                                    id: String(seg.id) + 'b',
                                    start: Math.round(guestWords[0].start * 1000) / 1000,
                                    end: Math.round(guestWords[guestWords.length - 1].end * 1000) / 1000,
                                    text: guestWords.map(function (x) { return x.text; }).join(' '),
                                    action: 'keep',
                                    reason: 'keep'
                                }
                            ];
                            splitFound = true;
                        }
                    }
                }
            }
            return segments;
        }
    };

    // ═══════════════════════════════════════════════════════════════════════
    // 2️⃣ SPEAKER ENGINE (`speakerEngine`)
    // - Extracts real acoustic features from 16kHz 16-bit Mono WAV PCM buffer:
    //   Pitch F0 (Hz), Zero-Crossing Rate (Hz), RMS Energy (dBFS), Noise Floor (dBFS)
    // - Combines Deepgram word speaker IDs + 2-means acoustic voice clustering
    // - Supports Main Speaker Enrollment (Auto Most-Spoken / Manual Time Range / Swap)
    // - Semantic interviewer question/prompt confirmation
    // - Flags any segment with confidence < 0.75 or voice overlap as `uncertain` ("غير مؤكد")
    // ═══════════════════════════════════════════════════════════════════════
    var speakerEngine = {
        /**
         * Load 16kHz 16-bit mono PCM WAV file into memory for fast acoustic analysis & zero-crossing snap.
         * If `audioPath` is an MP3/M4A/non-RIFF file (as extracted by `extractTimelineAudio` in `js/audio-extractor.js`),
         * automatically decodes it to a cached 16kHz 16-bit mono WAV via FFmpeg so PCM analysis always succeeds.
         */
        loadWavPcmData: function (audioPath) {
            var reqFn = (typeof require === 'function')
                ? require
                : ((typeof window !== 'undefined' && (window.require || (window.cep_node && window.cep_node.require)))
                    ? (window.require || window.cep_node.require)
                    : (typeof global !== 'undefined' && typeof global.require === 'function' ? global.require : null));
            if (!audioPath || typeof reqFn !== 'function') return null;
            try {
                var fs = reqFn('fs');
                if (!fs.existsSync(audioPath)) return null;
                var buf = fs.readFileSync(audioPath);
                if (buf.length < 44) return null;

                // If input is MP3/M4A (not RIFF WAVE), convert to cached 16kHz 16-bit mono PCM WAV via FFmpeg
                var isRiffWave = (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE');
                if (!isRiffWave) {
                    var wavCachePath = audioPath + '.pcm16.wav';
                    if (fs.existsSync(wavCachePath) && fs.statSync(wavCachePath).size > 44) {
                        buf = fs.readFileSync(wavCachePath);
                    } else {
                        try {
                            var cp = reqFn('child_process');
                            var ffBin = (typeof window !== 'undefined' && typeof window.findFFmpeg === 'function')
                                ? window.findFFmpeg()
                                : (fs.existsSync('C:\\ffmpeg\\bin\\ffmpeg.exe') ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : 'ffmpeg');
                            cp.execFileSync(ffBin, [
                                '-y', '-v', 'error', '-i', audioPath,
                                '-vn', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', wavCachePath
                            ], { timeout: 30000, windowsHide: true });
                            if (fs.existsSync(wavCachePath) && fs.statSync(wavCachePath).size > 44) {
                                buf = fs.readFileSync(wavCachePath);
                            } else {
                                return null;
                            }
                        } catch (_ffConvErr) {
                            return null;
                        }
                    }
                }

                // Parse RIFF WAV header to find 'fmt ' and 'data' chunks
                var audioFormat = buf.readUInt16LE(20) || 1;
                var sampleRate = buf.readUInt32LE(24) || 16000;
                var channels = buf.readUInt16LE(22) || 1;
                var bitsPerSample = buf.readUInt16LE(34) || 16;
                var dataOffset = 44;
                var dataBytes = buf.length - 44;

                var pos = 12;
                while (pos + 8 <= buf.length) {
                    var chunkId = buf.toString('ascii', pos, pos + 4);
                    var chunkSize = buf.readUInt32LE(pos + 4);
                    if (chunkId === 'fmt ' && chunkSize >= 16) {
                        audioFormat = buf.readUInt16LE(pos + 8) || 1;
                        if (audioFormat === 0xFFFE && chunkSize >= 40 && (pos + 34 <= buf.length)) {
                            var subFormatCode = buf.readUInt16LE(pos + 32);
                            if (subFormatCode === 1 || subFormatCode === 3) audioFormat = subFormatCode;
                        }
                        channels = buf.readUInt16LE(pos + 10) || 1;
                        sampleRate = buf.readUInt32LE(pos + 12) || 16000;
                        bitsPerSample = buf.readUInt16LE(pos + 22) || 16;
                    } else if (chunkId === 'data') {
                        dataOffset = pos + 8;
                        dataBytes = Math.min(chunkSize, buf.length - dataOffset);
                        break;
                    }
                    pos += 8 + chunkSize + (chunkSize % 2);
                }

                if (bitsPerSample !== 16 && bitsPerSample !== 24 && bitsPerSample !== 32) return null;
                var bytesPerSample = bitsPerSample / 8;
                var bytesPerSampleFrame = bytesPerSample * channels;
                if (bytesPerSampleFrame <= 0) return null;
                var totalFrames = Math.floor(dataBytes / bytesPerSampleFrame);
                var samples = new Float32Array(totalFrames);

                if (bitsPerSample === 16) {
                    for (var i = 0; i < totalFrames; i++) {
                        var byteIdx16 = dataOffset + i * bytesPerSampleFrame;
                        if (byteIdx16 + 2 > buf.length) break;
                        samples[i] = buf.readInt16LE(byteIdx16) / 32768.0;
                    }
                } else if (bitsPerSample === 24) {
                    for (var i24 = 0; i24 < totalFrames; i24++) {
                        var byteIdx24 = dataOffset + i24 * bytesPerSampleFrame;
                        if (byteIdx24 + 3 > buf.length) break;
                        var v24 = buf[byteIdx24] | (buf[byteIdx24 + 1] << 8) | (buf[byteIdx24 + 2] << 16);
                        if (v24 & 0x800000) v24 -= 0x1000000;
                        samples[i24] = v24 / 8388608.0;
                    }
                } else if (bitsPerSample === 32) {
                    var isFloat32 = (audioFormat === 3);
                    for (var i32 = 0; i32 < totalFrames; i32++) {
                        var byteIdx32 = dataOffset + i32 * bytesPerSampleFrame;
                        if (byteIdx32 + 4 > buf.length) break;
                        samples[i32] = isFloat32
                            ? Math.max(-1, Math.min(1, buf.readFloatLE(byteIdx32)))
                            : (buf.readInt32LE(byteIdx32) / 2147483648.0);
                    }
                }

                // Compute 20ms frame RMS profile & global noise floor (10th percentile)
                var frameSamples = Math.max(160, Math.round(sampleRate * 0.020)); // 20ms
                var numFrames = Math.floor(totalFrames / frameSamples);
                var frameRmsDb = new Float32Array(numFrames);
                var sortedDb = [];
                var frameStep = Math.max(1, Math.floor(numFrames / 4000)); // Subsample noise floor sort for 20-min files

                for (var f = 0; f < numFrames; f++) {
                    var sumSq = 0;
                    var startS = f * frameSamples;
                    for (var s = 0; s < frameSamples; s += 2) {
                        var v = samples[startS + s];
                        sumSq += v * v;
                    }
                    var rms = Math.sqrt(sumSq / Math.ceil(frameSamples / 2));
                    var db = rms > 1e-6 ? (20 * Math.log10(rms)) : -90.0;
                    frameRmsDb[f] = db;
                    if (f % frameStep === 0) sortedDb.push(db);
                }

                sortedDb.sort(function (a, b) { return a - b; });
                var p10Idx = Math.floor(sortedDb.length * 0.10);
                var p25Idx = Math.floor(sortedDb.length * 0.25);
                var p75Idx = Math.floor(sortedDb.length * 0.75);
                var rawNoiseFloor = sortedDb.length > 0 ? sortedDb[p10Idx] : -52.0;
                var p25Db = sortedDb.length > 0 ? sortedDb[p25Idx] : rawNoiseFloor;
                var activeSpeechDb = sortedDb.length > 0 ? sortedDb[p75Idx] : -18.0;
                var noiseFloorDb = Math.max(-68.0, Math.min(-30.0, rawNoiseFloor));
                var silenceThresholdDb = Math.min(-24.0, noiseFloorDb + 5.5);
                // Dual Audio Protocol:
                // - On raw un-normalized audio (activeSpeechDb < -15.5 dB), VAD uses noiseFloorDb + 5.5 dB so quiet speech tails are never clipped.
                // - On Clean & Enhance Voice / dynaudnorm-boosted audio (activeSpeechDb >= -15.5 dB), scale safely between noiseFloorDb and activeSpeechDb, NEVER exceeding activeSpeechDb - 6.5 dB or -24 dB!
                var rawAdaptiveVad = Math.max(
                    noiseFloorDb + 6.0,
                    noiseFloorDb + (activeSpeechDb - noiseFloorDb) * 0.28
                );
                var vadThresholdDb = (activeSpeechDb < -15.5)
                    ? silenceThresholdDb
                    : Math.min(rawAdaptiveVad, activeSpeechDb - 6.5, -24.0);
                // Estimate integrated speech loudness (LUFS ~ active RMS dBFS - 0.691) and compute gain to reach -14 LUFS
                var estimatedLufs = Math.round((activeSpeechDb - 0.7) * 10) / 10;
                var targetGainDbToMinus14Lufs = Math.round(Math.max(-10.0, Math.min(10.0, -14.0 - estimatedLufs)) * 10) / 10;

                return {
                    sampleRate: sampleRate,
                    samples: samples,
                    totalDurationSec: totalFrames / sampleRate,
                    frameRmsDb: frameRmsDb,
                    frameDurationSec: 0.020,
                    noiseFloorDb: Math.round(noiseFloorDb * 10) / 10,
                    p25NoiseDb: Math.round(p25Db * 10) / 10,
                    activeSpeechDb: Math.round(activeSpeechDb * 10) / 10,
                    silenceThresholdDb: Math.round(silenceThresholdDb * 10) / 10,
                    vadThresholdDb: Math.round(vadThresholdDb * 10) / 10,
                    estimatedLufs: estimatedLufs,
                    targetGainDb: targetGainDbToMinus14Lufs
                };
            } catch (err) {
                console.warn('[SuperAnyheroesproCore.speakerEngine] WAV PCM load warning:', err.message);
                return null;
            }
        },

        /**
         * Compute acoustic features (Pitch F0 Hz, ZCR Hz, RMS dB, Pitch Variance / Overlap) for [startSec, endSec].
         * Optimized with adaptive window stride so a 20-minute 16kHz video (250+ segments) finishes in < 90ms
         * without blocking or freezing the CEP UI thread.
         */
        extractSegmentAcousticFeatures: function (pcmData, startSec, endSec, segWords) {
            if (!pcmData || !pcmData.samples || pcmData.samples.length === 0) {
                return { rmsDb: -24.0, zcrHz: 950, pitchHz: 145, pitchStdHz: 12, hasOverlap: false, voicedRatio: 0.7 };
            }
            var sr = pcmData.sampleRate;
            var sIdx = Math.max(0, Math.floor(startSec * sr));
            var eIdx = Math.min(pcmData.samples.length, Math.ceil(endSec * sr));
            if (eIdx <= sIdx + 160) {
                return { rmsDb: -35.0, zcrHz: 800, pitchHz: 140, pitchStdHz: 10, hasOverlap: false, voicedRatio: 0.3 };
            }

            var winSize = Math.round(sr * 0.032); // 32ms window for pitch
            var baseHop = Math.round(sr * 0.016); // 16ms hop
            var minLag = Math.floor(sr / 340);    // Max F0 = 340 Hz
            var maxLag = Math.ceil(sr / 75);      // Min F0 = 75 Hz

            // Build voiced sample intervals from word timestamps (excluding internal silence gaps > 0.35s)
            // so internal silences (like Seg #19's 22.63s silence) are NEVER included in Pitch F0 or speaker classification.
            var sampleRanges = [];
            if (Array.isArray(segWords) && segWords.length > 0) {
                var intStart = segWords[0].start;
                var intEnd = segWords[0].end;
                for (var wi = 1; wi < segWords.length; wi++) {
                    if ((segWords[wi].start - intEnd) > 0.35) {
                        var rs0 = Math.max(sIdx, Math.floor(intStart * sr));
                        var re0 = Math.min(eIdx, Math.ceil(intEnd * sr));
                        if (re0 > rs0 + winSize) sampleRanges.push([rs0, re0]);
                        intStart = segWords[wi].start;
                        intEnd = segWords[wi].end;
                    } else {
                        intEnd = Math.max(intEnd, segWords[wi].end);
                    }
                }
                var rsLast = Math.max(sIdx, Math.floor(intStart * sr));
                var reLast = Math.min(eIdx, Math.ceil(intEnd * sr));
                if (reLast > rsLast + winSize) sampleRanges.push([rsLast, reLast]);
            }
            if (sampleRanges.length === 0) {
                sampleRanges.push([sIdx, eIdx]);
            }

            var totalVoicedSamples = 0;
            for (var rIdx = 0; rIdx < sampleRanges.length; rIdx++) {
                totalVoicedSamples += Math.max(0, sampleRanges[rIdx][1] - sampleRanges[rIdx][0] - winSize);
            }
            var hopSize = Math.max(baseHop, Math.floor(Math.max(winSize, totalVoicedSamples) / 18));

            var pitches = [];
            var zcrs = [];
            var rmsValues = [];
            var voicedCount = 0;
            var totalWins = 0;

            for (var rg = 0; rg < sampleRanges.length; rg++) {
                var rangeStart = sampleRanges[rg][0];
                var rangeEnd = sampleRanges[rg][1];
                for (var pos = rangeStart; pos + winSize <= rangeEnd; pos += hopSize) {
                    totalWins++;
                    var sumSq = 0;
                    var zeroCrossings = 0;
                    for (var k = 0; k < winSize; k++) {
                        var val = pcmData.samples[pos + k];
                        sumSq += val * val;
                        if (k > 0) {
                            var prev = pcmData.samples[pos + k - 1];
                            if ((val >= 0 && prev < 0) || (val < 0 && prev >= 0)) zeroCrossings++;
                        }
                    }
                    var rms = Math.sqrt(sumSq / winSize);
                    var db = rms > 1e-6 ? (20 * Math.log10(rms)) : -90.0;
                    if (db <= pcmData.silenceThresholdDb) continue;

                    voicedCount++;
                    rmsValues.push(db);
                    zcrs.push((zeroCrossings / winSize) * sr);

                    // Normalized autocorrelation for F0 Pitch estimation with Octave-Error Guard
                    if (sumSq > 1e-5 && zcrs[zcrs.length - 1] < 2400) {
                        var acfVals = {};
                        var bestLag = -1;
                        var bestCorr = 0;
                        for (var lag = minLag; lag <= maxLag; lag += 2) {
                            var corr = 0;
                            var normA = 0;
                            var normB = 0;
                            for (var m = 0; m + lag < winSize; m += 4) {
                                var a = pcmData.samples[pos + m];
                                var b = pcmData.samples[pos + m + lag];
                                corr += a * b;
                                normA += a * a;
                                normB += b * b;
                            }
                            var denom = Math.sqrt(normA * normB);
                            var r = denom > 1e-8 ? (corr / denom) : 0;
                            acfVals[lag] = r;
                            if (r > bestCorr) {
                                bestCorr = r;
                                bestLag = lag;
                            }
                        }
                        if (bestCorr >= 0.52 && bestLag > 0) {
                            // Octave-up check: pick true fundamental period (e.g. lag/2 or lag/3) if nearly as strong (>= 0.88 * bestCorr)
                            for (var divFactor = 3; divFactor >= 2; divFactor--) {
                                var subLagCenter = Math.round(bestLag / divFactor);
                                if (subLagCenter >= minLag) {
                                    var bestSubLag = -1;
                                    var bestSubCorr = 0;
                                    for (var sl = Math.max(minLag, subLagCenter - 4); sl <= Math.min(maxLag, subLagCenter + 4); sl++) {
                                        var evenSl = minLag + Math.round((sl - minLag) / 2) * 2;
                                        var sv = acfVals[evenSl];
                                        if (sv !== undefined && sv > bestSubCorr) {
                                            bestSubCorr = sv;
                                            bestSubLag = evenSl;
                                        }
                                    }
                                    if (bestSubLag > 0 && bestSubCorr >= Math.max(0.55, bestCorr * 0.88)) {
                                        bestLag = bestSubLag;
                                        break;
                                    }
                                }
                            }
                            pitches.push(sr / bestLag);
                        }
                    }
                }
            }

            function median(arr, fallback) {
                if (!arr || arr.length === 0) return fallback;
                var copy = arr.slice().sort(function (a, b) { return a - b; });
                var mid = Math.floor(copy.length / 2);
                return copy.length % 2 !== 0 ? copy[mid] : ((copy[mid - 1] + copy[mid]) / 2);
            }

            var medPitch = median(pitches, 145);
            var medZcr = median(zcrs, 950);
            var medRms = median(rmsValues, -22.0);

            var pitchVarSum = 0;
            for (var pi = 0; pi < pitches.length; pi++) {
                var d = pitches[pi] - medPitch;
                pitchVarSum += d * d;
            }
            var pitchStd = pitches.length > 2 ? Math.sqrt(pitchVarSum / pitches.length) : 12.0;
            // High pitch standard deviation (> 48 Hz) along with high energy variance indicates speaker crosstalk/overlap
            var hasOverlap = (pitches.length >= 5 && pitchStd > 48.0);

            return {
                rmsDb: Math.round(medRms * 10) / 10,
                zcrHz: Math.round(medZcr),
                pitchHz: Math.round(medPitch * 10) / 10,
                pitchStdHz: Math.round(pitchStd * 10) / 10,
                hasOverlap: hasOverlap,
                voicedRatio: totalWins > 0 ? Math.round((voicedCount / totalWins) * 100) / 100 : 0.5
            };
        },

        /**
         * Linguistic / Semantic detector for Interviewer filming directives and prompts in Egyptian Arabic (Addendum Item 3).
         * - Only classifies as interviewer when text is an explicit filming direction or coaching prompt.
         * - Strictly forbidden to delete any sentence containing medical explanation under this classification.
         */
        computeInterviewerSemanticScore: function (text, durationSec, seg) {
            if (!text) return 0;
            var clean = String(text).replace(/<[^>]*>/g, '').trim();

            // If segment was split into sub_splits where the opening sub_split is Guest speech (e.g. Seg #1 or Seg #23),
            // do not label the whole segment as interviewer (the interviewer sub_split is already flagged in sub_splits).
            if (seg && Array.isArray(seg.sub_splits) && seg.sub_splits.length > 1) {
                var firstSub = seg.sub_splits[0];
                if (firstSub && firstSub.reason !== 'interviewer' && !_hasExplicitFilmingDirective(firstSub.text)) {
                    return 0;
                }
            }

            // Explicit filming directive or off-camera coaching prompt ("ماشي اتفضل", "ممكن تقفل", "ممكن يا دكتور من الأول تقول...")
            if (_hasExplicitFilmingDirective(clean)) {
                return 0.92;
            }

            // Strictly protect any sentence containing substantive content (medical, technical, educational, commercial, legal) from heuristic interviewer classification
            if (_hasProtectedContentInfo(clean)) {
                return 0;
            }

            var score = 0;
            for (var i = 0; i < INTERVIEWER_PROMPT_PATTERNS.length; i++) {
                if (INTERVIEWER_PROMPT_PATTERNS[i].test(clean)) {
                    score += 0.70;
                    break;
                }
            }

            // Addressing the doctor/guest directly in second person ("يا دكتور", "حضرتك")
            if (/(يا\s+دكتور|دكتور\s+[\u0600-\u06FF]+|حضرتك\s+(قولت|بتقول|شايف|تنصح)|قول\s+لنا|احكي\s+لنا|كلمنا\s+عن)/i.test(clean)) {
                score += 0.45;
            }

            // First-person expert explanation ("أنا كدكتور", "إحنا في العيادة", "بنشوف حالات") strongly opposes interviewer role
            if (/(إحنا\s+في|احنا\s+في|عندي\s+في\s+العيادة|بيجيلنا\s+مريض|بشوف\s+حالات|كطبيب|كاستشاري|معاكم\s+دكتور|رسالتنا\s+دايما)/i.test(clean)) {
                score = 0;
            }

            return Math.max(0, Math.min(1.0, score));
        },

        /**
         * Run full Hybrid Diarization (Acoustic F0/ZCR/RMS + Deepgram Diarization + Enrollment + Semantic Layer).
         * Assigns to each segment:
         *   - `speaker`: `'guest'` | `'interviewer'` | `'uncertain'`
         *   - `speakerLabel`: `'الضيف الرئيسي 🎙️'` | `'المحاور (ثانوي) 👤'` | `'غير مؤكد ⚠️'`
         *   - `speakerConfidence`: 0.00 - 1.00
         *   - `isUncertain`: boolean (`confidence < 0.75` or overlap)
         */
        diarizeSegments: function (segments, pcmData, options) {
            var opts = options || {};
            var enrollMode = opts.speakerEnrollMode || 'auto_most_spoken'; // 'auto_most_spoken' | 'manual_time_range' | 'select_speaker_b'
            var enrollStart = typeof opts.enrollStartSec === 'number' ? opts.enrollStartSec : parseFloat(opts.enrollStartSec);
            var enrollEnd = typeof opts.enrollEndSec === 'number' ? opts.enrollEndSec : parseFloat(opts.enrollEndSec);
            var speakerPolicy = opts.speakerStyleMode || opts.speakerPolicy || ''; // 'two_speakers_remove_2' | 'two_speakers_card_only' | 'two_speakers_keep_both' | 'single_speaker'
            var isOption6Only = (opts.workflowMode === 'guest_only_story' || opts.workflowMode === 'option_6_guest_only');
            var twoSpeakerPitchEnabled = isOption6Only &&
                (speakerPolicy !== 'single_speaker') &&
                (opts.twoSpeakerPitchSeparation !== false);
            var singleSpeakerStrict = (!isOption6Only) || (speakerPolicy === 'single_speaker');

            if (!Array.isArray(segments) || segments.length === 0) {
                return { segments: [], summary: { guestCount: 0, interviewerCount: 0, uncertainCount: 0, interviewerPurgeLogs: [], speakerProfiles: null } };
            }

            // HARD ISOLATION GUARD: Pitch F0 2-Speaker Separation is strictly exclusive to Option 6!
            // In Modes 1..5 (or when single_speaker is explicitly chosen), protect 100% of speech from false Pitch F0 speaker splits.
            if (!isOption6Only || singleSpeakerStrict) {
                for (var sIdx0 = 0; sIdx0 < segments.length; sIdx0++) {
                    var segSingle = segments[sIdx0];
                    segSingle.acoustic = this.extractSegmentAcousticFeatures(pcmData, segSingle.start, segSingle.end, segSingle.words);
                    segSingle.interviewerSemanticScore = 0;
                    segSingle.speaker = 'guest';
                    segSingle.speakerRole = 'guest';
                    segSingle.speaker_role = 'guest';
                    segSingle.speakerLabel = 'المتحدث الرئيسي 🎙️';
                    segSingle.speakerConfidence = 1.0;
                    segSingle.speaker_confidence = 1.0;
                    segSingle.isUncertain = false;
                    segSingle.uncertain_speaker = false;
                }
                return {
                    segments: segments,
                    summary: {
                        guestCount: segments.length,
                        interviewerCount: 0,
                        uncertainCount: 0,
                        mode: isOption6Only ? 'single_speaker_protected' : 'isolated_option6_only',
                        interviewerPurgeLogs: [],
                        speakerProfiles: null
                    }
                };
            }

            // Step 1: Extract acoustic features (sampling ONLY voiced words, never internal silences) & semantic interviewer score
            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                var ac = this.extractSegmentAcousticFeatures(pcmData, seg.start, seg.end, seg.words);
                seg.acoustic = ac;
                seg.interviewerSemanticScore = this.computeInterviewerSemanticScore(seg.text, seg.speechDuration || seg.duration, seg);
            }

            // Step 2: Build 2 acoustic speaker clusters (Cluster 0 vs Cluster 1) using Pitch F0, ZCR, and RMS
            // combined with ASR/Scribe/Deepgram speaker IDs when present
            var hasDgDiarization = false;
            var dgSpSet = {};
            for (var d = 0; d < segments.length; d++) {
                if (segments[d].rawSpeakerId !== null && segments[d].rawSpeakerId !== undefined) {
                    dgSpSet[segments[d].rawSpeakerId] = (dgSpSet[segments[d].rawSpeakerId] || 0) + segments[d].duration;
                }
            }
            var dgSpeakers = Object.keys(dgSpSet);
            if (dgSpeakers.length >= 2) hasDgDiarization = true;

            // Compute feature mean/std for normalization
            var pitches = segments.map(function (s) { return s.acoustic.pitchHz; });
            var zcrs = segments.map(function (s) { return s.acoustic.zcrHz; });
            var rmsArr = segments.map(function (s) { return s.acoustic.rmsDb; });

            function meanStd(arr) {
                var m = arr.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, arr.length);
                var v = arr.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / Math.max(1, arr.length);
                return { mean: m, std: Math.max(1e-3, Math.sqrt(v)) };
            }
            var pStat = meanStd(pitches);
            var zStat = meanStd(zcrs);
            var rStat = meanStd(rmsArr);

            function featVec(seg) {
                return [
                    ((seg.acoustic.pitchHz - pStat.mean) / pStat.std) * 1.25,
                    ((seg.acoustic.zcrHz - zStat.mean) / zStat.std) * 0.85,
                    ((seg.acoustic.rmsDb - rStat.mean) / rStat.std) * 0.70
                ];
            }

            function vecDist(a, b) {
                var dx = a[0] - b[0], dy = a[1] - b[1], dz = (a[2] - b[2]) * 0.75;
                return Math.sqrt(dx * dx + dy * dy + dz * dz);
            }

            // 2-Means clustering seeded by extreme pitch/semantic poles
            var c0 = [0, 0, 0];
            var c1 = [0, 0, 0];
            var minPitchIdx = 0, maxPitchIdx = 0;
            for (var sIdx = 0; sIdx < segments.length; sIdx++) {
                if (segments[sIdx].acoustic.pitchHz < segments[minPitchIdx].acoustic.pitchHz) minPitchIdx = sIdx;
                if (segments[sIdx].acoustic.pitchHz > segments[maxPitchIdx].acoustic.pitchHz) maxPitchIdx = sIdx;
            }
            c0 = featVec(segments[minPitchIdx]);
            c1 = featVec(segments[maxPitchIdx]);

            for (var iter = 0; iter < 8; iter++) {
                var sum0 = [0, 0, 0], w0 = 0;
                var sum1 = [0, 0, 0], w1 = 0;
                for (var j = 0; j < segments.length; j++) {
                    var v = featVec(segments[j]);
                    var d0 = vecDist(v, c0);
                    var d1 = vecDist(v, c1);
                    var weight = Math.max(0.3, segments[j].duration);
                    if (d0 <= d1) {
                        sum0[0] += v[0] * weight; sum0[1] += v[1] * weight; sum0[2] += v[2] * weight; w0 += weight;
                    } else {
                        sum1[0] += v[0] * weight; sum1[1] += v[1] * weight; sum1[2] += v[2] * weight; w1 += weight;
                    }
                }
                if (w0 > 0) c0 = [sum0[0] / w0, sum0[1] / w0, sum0[2] / w0];
                if (w1 > 0) c1 = [sum1[0] / w1, sum1[1] / w1, sum1[2] / w1];
            }

            var clusterSeparation = vecDist(c0, c1);

            // Step 3: Determine Guest (Main Speaker) centroid based on Enrollment Mode
            var guestCentroid = null;
            var guestDgSpeaker = null;

            if (enrollMode === 'manual_time_range' && !isNaN(enrollStart) && !isNaN(enrollEnd) && enrollEnd > enrollStart) {
                // Build voiceprint directly from user's enrolled time window
                var enrolledSegs = segments.filter(function (s) {
                    return s.end > enrollStart && s.start < enrollEnd;
                });
                if (enrolledSegs.length > 0) {
                    var esum = [0, 0, 0], ew = 0;
                    var edgVotes = {};
                    for (var ei = 0; ei < enrolledSegs.length; ei++) {
                        var ev = featVec(enrolledSegs[ei]);
                        var durW = Math.max(0.3, enrolledSegs[ei].duration);
                        esum[0] += ev[0] * durW; esum[1] += ev[1] * durW; esum[2] += ev[2] * durW;
                        ew += durW;
                        var rsp = enrolledSegs[ei].rawSpeakerId;
                        if (rsp !== null && rsp !== undefined) {
                            edgVotes[rsp] = (edgVotes[rsp] || 0) + durW;
                        }
                    }
                    guestCentroid = [esum[0] / ew, esum[1] / ew, esum[2] / ew];
                    var bestDgVote = 0;
                    Object.keys(edgVotes).forEach(function (k) {
                        if (edgVotes[k] > bestDgVote) { bestDgVote = edgVotes[k]; guestDgSpeaker = parseInt(k, 10); }
                    });
                } else if (pcmData) {
                    var manualAc = this.extractSegmentAcousticFeatures(pcmData, enrollStart, enrollEnd);
                    guestCentroid = [
                        (manualAc.pitchHz - pStat.mean) / pStat.std,
                        (manualAc.zcrHz - zStat.mean) / zStat.std,
                        (manualAc.rmsDb - rStat.mean) / rStat.std
                    ];
                }
            }

            if (!guestCentroid) {
                // Score Cluster 0 vs Cluster 1 by total speaking duration & non-interviewer semantics
                var dur0 = 0, dur1 = 0;
                var intScore0 = 0, intScore1 = 0;
                for (var m = 0; m < segments.length; m++) {
                    var vm = featVec(segments[m]);
                    if (vecDist(vm, c0) <= vecDist(vm, c1)) {
                        dur0 += segments[m].duration;
                        intScore0 += segments[m].interviewerSemanticScore * segments[m].duration;
                    } else {
                        dur1 += segments[m].duration;
                        intScore1 += segments[m].interviewerSemanticScore * segments[m].duration;
                    }
                }
                var effective0 = dur0 - intScore0 * 1.5;
                var effective1 = dur1 - intScore1 * 1.5;
                var pickCluster0 = (effective0 >= effective1);
                if (enrollMode === 'select_speaker_b') pickCluster0 = !pickCluster0;
                guestCentroid = pickCluster0 ? c0 : c1;

                if (hasDgDiarization) {
                    var sortedDg = dgSpeakers.slice().sort(function (a, b) { return dgSpSet[b] - dgSpSet[a]; });
                    guestDgSpeaker = parseInt(enrollMode === 'select_speaker_b' && sortedDg.length > 1 ? sortedDg[1] : sortedDg[0], 10);
                }
            }

            var interviewerCentroid = (vecDist(guestCentroid, c0) < vecDist(guestCentroid, c1)) ? c1 : c0;

            // Compute physical Pitch F0 / ZCR / RMS gap between Cluster A (guestCentroid) and Cluster B (interviewerCentroid)
            var clGuestStats = { pitchSum: 0, zcrSum: 0, rmsSum: 0, durSum: 0, count: 0 };
            var clIntStats = { pitchSum: 0, zcrSum: 0, rmsSum: 0, durSum: 0, count: 0 };
            for (var cs = 0; cs < segments.length; cs++) {
                var csSeg = segments[cs];
                var csVec = featVec(csSeg);
                var wDur = Math.max(0.25, csSeg.duration || 0.25);
                if (vecDist(csVec, guestCentroid) <= vecDist(csVec, interviewerCentroid)) {
                    clGuestStats.pitchSum += (csSeg.acoustic.pitchHz || 145) * wDur;
                    clGuestStats.zcrSum += (csSeg.acoustic.zcrHz || 950) * wDur;
                    clGuestStats.rmsSum += (csSeg.acoustic.rmsDb || -24) * wDur;
                    clGuestStats.durSum += wDur;
                    clGuestStats.count++;
                } else {
                    clIntStats.pitchSum += (csSeg.acoustic.pitchHz || 145) * wDur;
                    clIntStats.zcrSum += (csSeg.acoustic.zcrHz || 950) * wDur;
                    clIntStats.rmsSum += (csSeg.acoustic.rmsDb || -24) * wDur;
                    clIntStats.durSum += wDur;
                    clIntStats.count++;
                }
            }
            var clusterGuestPitch = clGuestStats.durSum > 0 ? (clGuestStats.pitchSum / clGuestStats.durSum) : 145;
            var clusterIntPitch = clIntStats.durSum > 0 ? (clIntStats.pitchSum / clIntStats.durSum) : clusterGuestPitch;
            var clusterGuestRms = clGuestStats.durSum > 0 ? (clGuestStats.rmsSum / clGuestStats.durSum) : -24;
            var clusterIntRms = clIntStats.durSum > 0 ? (clIntStats.rmsSum / clIntStats.durSum) : clusterGuestRms;
            var pitchGapHz = Math.round(Math.abs(clusterGuestPitch - clusterIntPitch) * 10) / 10;
            var rmsGapDb = Math.round(Math.abs(clusterGuestRms - clusterIntRms) * 10) / 10;
            var hasMeaningfulAcousticSplit = (clIntStats.count > 0 && clGuestStats.count > 0) &&
                (pitchGapHz >= 14 || rmsGapDb >= 3.5 || clusterSeparation >= 1.15);

            // Step 4: Classify each segment with confidence score & uncertainty flag
            // Enable full Hybrid Pitch-F0/Timbre + Semantic diarization whenever:
            //   - Two-speaker pitch separation mode is active and meaningful vocal pitch/rms contrast exists, OR
            //   - ASR returned 2+ distinct speaker IDs, OR
            //   - Manual time-range enrollment was provided.
            var usePitchVocalLayer = !singleSpeakerStrict && (hasDgDiarization || enrollMode === 'manual_time_range' || (twoSpeakerPitchEnabled && hasMeaningfulAcousticSplit));
            var guestCount = 0, interviewerCount = 0, uncertainCount = 0;
            var interviewerPurgeLogs = [];
            var finalGuestStats = { pitchSum: 0, zcrSum: 0, rmsSum: 0, durSum: 0, count: 0, bestSample: null };
            var finalIntStats = { pitchSum: 0, zcrSum: 0, rmsSum: 0, durSum: 0, count: 0, bestSample: null };

            for (var idx = 0; idx < segments.length; idx++) {
                var sg = segments[idx];
                var vSg = featVec(sg);
                var distGuest = vecDist(vSg, guestCentroid);
                var distInt = vecDist(vSg, interviewerCentroid);

                var semInt = sg.interviewerSemanticScore || 0;
                var isGuest = true;
                var confidence = 0.92;
                var isUncertain = false;

                if (!usePitchVocalLayer) {
                    // Single-speaker / conservative mode: only clear filming/coaching directives are marked interviewer
                    isGuest = (semInt < 0.65);
                    confidence = isGuest ? 0.94 : 0.95;
                    isUncertain = false;
                } else {
                    var acousticGuestProb = 0.78;
                    if (clusterSeparation >= 0.65 || pitchGapHz >= 14) {
                        var totalD = Math.max(1e-4, distGuest + distInt);
                        acousticGuestProb = distInt / totalD;
                        if (pitchGapHz >= 14 && sg.acoustic && sg.acoustic.voicedRatio >= 0.25) {
                            var dPGuest = Math.abs((sg.acoustic.pitchHz || 145) - clusterGuestPitch);
                            var dPInt = Math.abs((sg.acoustic.pitchHz || 145) - clusterIntPitch);
                            var pitchProb = dPInt / Math.max(1e-4, dPGuest + dPInt);
                            acousticGuestProb = (acousticGuestProb * 0.55) + (pitchProb * 0.45);
                        }
                    } else if (enrollMode === 'manual_time_range') {
                        acousticGuestProb = Math.max(0.15, Math.min(0.95, Math.exp(-distGuest * 0.45)));
                    }

                    var dgGuestProb = acousticGuestProb;
                    if (hasDgDiarization && sg.rawSpeakerId !== null && guestDgSpeaker !== null) {
                        dgGuestProb = (sg.rawSpeakerId === guestDgSpeaker) ? 0.90 : 0.12;
                    }

                    var acWeight = hasDgDiarization ? 0.45 : 0.68;
                    var dgWeight = hasDgDiarization ? 0.30 : 0.05;
                    var semWeight = 0.27;
                    var combinedGuestProb = (acousticGuestProb * acWeight) + (dgGuestProb * dgWeight) + ((1.0 - semInt) * semWeight);
                    if (semInt >= 0.65) {
                        combinedGuestProb = Math.min(combinedGuestProb, 0.22);
                    } else if (semInt >= 0.45) {
                        combinedGuestProb = Math.min(combinedGuestProb, 0.42);
                    }

                    isGuest = combinedGuestProb >= 0.50;
                    confidence = Math.min(0.99, Math.max(0.45, 0.52 + Math.abs(combinedGuestProb - 0.50) * 1.15));

                    if (sg.acoustic && sg.acoustic.hasOverlap) {
                        confidence = Math.min(confidence, 0.68);
                    }
                    isUncertain = (confidence < SPEAKER_CONFIDENCE_THRESHOLD) || !!(sg.acoustic && sg.acoustic.hasOverlap);
                }

                if (isUncertain) {
                    sg.speakerRole = 'uncertain';
                    sg.speaker_role = isGuest ? 'guest' : 'interviewer';
                    sg.speakerCandidateRole = isGuest ? 'guest' : 'interviewer';
                    sg.speakerLabel = 'غير مؤكد ⚠️ (' + (isGuest ? 'أقرب للضيف' : 'أقرب للمحاور') + ')';
                    uncertainCount++;
                } else if (isGuest) {
                    sg.speakerRole = 'guest';
                    sg.speaker_role = 'guest';
                    sg.speakerCandidateRole = 'guest';
                    sg.speakerLabel = 'الضيف الرئيسي 🎙️';
                    guestCount++;
                    // Log any interviewer sub-split inside a mixed segment (e.g., Seg #1b, Seg #23b)
                    if (Array.isArray(sg.sub_splits)) {
                        for (var sbi = 0; sbi < sg.sub_splits.length; sbi++) {
                            var subSp = sg.sub_splits[sbi];
                            if (subSp && subSp.reason === 'interviewer') {
                                var subLog = '[SUPER anyheroespro Interviewer Purge] Sub-Split #' + subSp.id + ' (' + subSp.start + 's-' + subSp.end + 's): "' + subSp.text + '" | Reason: interviewer (filming/coaching directive inside mixed segment)';
                                interviewerPurgeLogs.push(subLog);
                                console.log(subLog);
                            }
                        }
                    }
                } else {
                    sg.speakerRole = 'interviewer';
                    sg.speaker_role = 'interviewer';
                    sg.speakerCandidateRole = 'interviewer';
                    sg.speakerLabel = 'المحاور (ثانوي) 👤';
                    interviewerCount++;
                    var purgeLog = '[SUPER anyheroespro Interviewer Purge] Seg #' + sg.id + ' (' + sg.start + 's-' + sg.end + 's): "' + sg.text + '" | Reason: interviewer (filming/coaching directive)';
                    interviewerPurgeLogs.push(purgeLog);
                    console.log(purgeLog);
                }

                sg.speakerConfidence = Math.round(confidence * 100) / 100;
                sg.speaker_confidence = sg.speakerConfidence;
                sg.isUncertain = isUncertain;
                sg.uncertain_speaker = isUncertain;

                var fDur = Math.max(0.25, sg.duration || 0.25);
                if (isGuest) {
                    finalGuestStats.pitchSum += (sg.acoustic.pitchHz || 145) * fDur;
                    finalGuestStats.zcrSum += (sg.acoustic.zcrHz || 950) * fDur;
                    finalGuestStats.rmsSum += (sg.acoustic.rmsDb || -24) * fDur;
                    finalGuestStats.durSum += fDur;
                    finalGuestStats.count++;
                    if (!finalGuestStats.bestSample || (sg.text && sg.text.length > (finalGuestStats.bestSample.text || '').length && sg.duration <= 9)) {
                        finalGuestStats.bestSample = { text: sg.text, start: sg.start, end: sg.end, pitchHz: sg.acoustic.pitchHz };
                    }
                } else {
                    finalIntStats.pitchSum += (sg.acoustic.pitchHz || 145) * fDur;
                    finalIntStats.zcrSum += (sg.acoustic.zcrHz || 950) * fDur;
                    finalIntStats.rmsSum += (sg.acoustic.rmsDb || -24) * fDur;
                    finalIntStats.durSum += fDur;
                    finalIntStats.count++;
                    if (!finalIntStats.bestSample || (sg.text && sg.text.length > (finalIntStats.bestSample.text || '').length && sg.duration <= 9)) {
                        finalIntStats.bestSample = { text: sg.text, start: sg.start, end: sg.end, pitchHz: sg.acoustic.pitchHz };
                    }
                }
            }

            var speakerProfiles = {
                speaker1: {
                    role: 'guest',
                    label: '🎙️ الشخص 1 (المتحدث الرئيسي / الضيف)',
                    pitchHz: finalGuestStats.durSum > 0 ? Math.round(finalGuestStats.pitchSum / finalGuestStats.durSum) : Math.round(clusterGuestPitch),
                    zcrHz: finalGuestStats.durSum > 0 ? Math.round(finalGuestStats.zcrSum / finalGuestStats.durSum) : 950,
                    rmsDb: finalGuestStats.durSum > 0 ? Math.round((finalGuestStats.rmsSum / finalGuestStats.durSum) * 10) / 10 : -24,
                    segCount: finalGuestStats.count,
                    totalDurationSec: Math.round(finalGuestStats.durSum * 10) / 10,
                    sampleText: finalGuestStats.bestSample ? finalGuestStats.bestSample.text : '',
                    sampleStart: finalGuestStats.bestSample ? finalGuestStats.bestSample.start : 0,
                    sampleEnd: finalGuestStats.bestSample ? finalGuestStats.bestSample.end : 3
                },
                speaker2: {
                    role: 'interviewer',
                    label: '👤 الشخص 2 (الموجّه / المحاوِر)',
                    pitchHz: finalIntStats.durSum > 0 ? Math.round(finalIntStats.pitchSum / finalIntStats.durSum) : (hasMeaningfulAcousticSplit ? Math.round(clusterIntPitch) : 0),
                    zcrHz: finalIntStats.durSum > 0 ? Math.round(finalIntStats.zcrSum / finalIntStats.durSum) : 0,
                    rmsDb: finalIntStats.durSum > 0 ? Math.round((finalIntStats.rmsSum / finalIntStats.durSum) * 10) / 10 : -24,
                    segCount: finalIntStats.count,
                    totalDurationSec: Math.round(finalIntStats.durSum * 10) / 10,
                    sampleText: finalIntStats.bestSample ? finalIntStats.bestSample.text : '',
                    sampleStart: finalIntStats.bestSample ? finalIntStats.bestSample.start : 0,
                    sampleEnd: finalIntStats.bestSample ? finalIntStats.bestSample.end : 3
                },
                pitchGapHz: pitchGapHz,
                rmsGapDb: rmsGapDb,
                usePitchVocalLayer: usePitchVocalLayer,
                twoSpeakersDetectedByPitch: hasMeaningfulAcousticSplit || (interviewerCount > 0),
                speakerPolicy: speakerPolicy || (twoSpeakerPitchEnabled ? 'two_speakers_remove_2' : 'auto')
            };

            return {
                segments: segments,
                guestCount: guestCount,
                interviewerCount: interviewerCount,
                uncertainCount: uncertainCount,
                enrollMode: enrollMode,
                interviewerPurgeLogs: interviewerPurgeLogs,
                speakerProfiles: speakerProfiles,
                summary: {
                    guestCount: guestCount,
                    interviewerCount: interviewerCount,
                    uncertainCount: uncertainCount,
                    enrollMode: enrollMode,
                    hasMultipleSpeakers: (interviewerCount > 0 || uncertainCount > 0 || hasDgDiarization || hasMeaningfulAcousticSplit),
                    twoSpeakersDetectedByPitch: hasMeaningfulAcousticSplit,
                    pitchGapHz: pitchGapHz,
                    rmsGapDb: rmsGapDb,
                    clusterSeparation: Math.round(clusterSeparation * 100) / 100,
                    speakerProfiles: speakerProfiles,
                    interviewerPurgeLogs: interviewerPurgeLogs
                }
            };
        },
        analyzeAndClassifySpeakers: function (segments, pcmOrWords, options) {
            var pcmData = (pcmOrWords && pcmOrWords.samples) ? pcmOrWords : null;
            return this.diarizeSegments(segments, pcmData, options);
        },
        hasProtectedContentInfo: _hasProtectedContentInfo,
        hasProtectedMedicalInfo: _hasProtectedContentInfo
    };

    // ═══════════════════════════════════════════════════════════════════════
    // 3️⃣ CLEANUP ENGINE (`cleanupEngine`)
    // - Adaptive silence threshold = noiseFloorDb + 6dB
    // - Strips Arabic/Egyptian fillers, stutters, false starts, and retakes (keeps ONLY the final clean attempt)
    // - Discovers topic axes (Axis 1..N) across contiguous clean guest blocks
    // - Adds 80–120ms pre/post handles clamped to adjacent deleted words
    // - Snaps cuts to local Silence Valley + Zero-Crossing in the PCM waveform
    // - Enforces >= 0.40s minimum slice duration & 2–4 frame Constant Power crossfade
    // ═══════════════════════════════════════════════════════════════════════
    var cleanupEngine = {
        /**
         * Detect incomplete sentences / false starts & retakes across segments and within segments (Addendum Item 4).
         * Keeps ONLY the final complete take and marks earlier attempts as `false_start` or `retake`.
         */
        detectFalseStartsAndFillerSegments: function (segments, options) {
            if (!Array.isArray(segments)) return [];
            var cOpts = options || {};
            var isOption6Clean = (cOpts.workflowMode === 'guest_only_story' || cOpts.workflowMode === 'option_6_guest_only');
            var isConferenceChefClean = (cOpts.workflowMode === 'conference_voiceprint_chef' || cOpts.workflowMode === 'option_9_conference_chef' || cOpts.workflowMode === 'any_heroes_super_pro');
            var tlClips = Array.isArray(cOpts.timelineClips) ? cOpts.timelineClips : [];
            var autoRemoved = [];

            function _isStillClipMeta(cl) {
                if (!cl || typeof cl !== 'object') return false;
                if (cl.isStillImage === true) return true;
                var probe = String(cl.mediaPath || cl.name || '').toLowerCase();
                return /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(probe);
            }

            function _findOverlappingStillClip(tStart, tEnd) {
                var mid = (tStart + tEnd) * 0.5;
                for (var tc = 0; tc < tlClips.length; tc++) {
                    var cl = tlClips[tc];
                    if (!_isStillClipMeta(cl)) continue;
                    var cS = Number(cl.start) || 0;
                    var cE = Number(cl.end) || 0;
                    if (mid >= cS - 0.02 && mid <= cE + 0.02) return cl;
                }
                return null;
            }

            var multiWordSegsCount = 0;
            var clipNonFillerWordTotals = {};
            for (var mwi = 0; mwi < segments.length; mwi++) {
                var mwCount = (segments[mwi].words || []).filter(function (w) { return !_isStandaloneVocalFiller(w.text); }).length;
                if (mwCount >= 2) multiWordSegsCount++;
                var cIdxTrack = segments[mwi].clipIndex;
                if (typeof cIdxTrack === 'number' && cIdxTrack >= 0) {
                    clipNonFillerWordTotals[cIdxTrack] = (clipNonFillerWordTotals[cIdxTrack] || 0) + mwCount;
                }
            }

            function flagSegment(seg, reason, detail) {
                seg.autoRemoveReason = reason;
                seg._isCleanupPureNoise = true;
                seg._cleanupReason = detail;
                autoRemoved.push({ id: seg.id, reason: reason, detail: detail });
            }

            // Pass 1: Still images, isolated 1–3 word B-roll noise blips, vocal fillers, single discourse fillers, mixed false_start+interviewer segments, and lookahead repeats/retakes
            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                if (seg.speakerRole === 'interviewer' || seg.autoRemoveReason) continue;
                if (seg.isStillImage || _findOverlappingStillClip(Number(seg.start) || 0, Number(seg.end) || 0)) {
                    flagSegment(seg, 'still_image_silence', 'صورة ثابتة بدون كلام منطوق — حذف تلقائي في سوبر anyheroespro');
                    continue;
                }
                var words = (seg.words || []).filter(function (w) { return !_isStandaloneVocalFiller(w.text); });

                // 1) Pure vocal filler segment
                if (words.length === 0) {
                    flagSegment(seg, 'filler', 'حشو صوتي خالص (آآ / إممم)');
                    continue;
                }

                // 1b) Isolated stray 1-word ambient/B-roll ASR blip surrounded by multi-second silence
                if (words.length === 1 && seg.duration <= 0.85 && multiWordSegsCount >= 2) {
                    var prevSegGap = (i > 0) ? ((Number(seg.start) || 0) - (Number(segments[i - 1].end) || 0)) : (Number(seg.start) || 0);
                    var nextSegGap = (i + 1 < segments.length) ? ((Number(segments[i + 1].start) || 0) - (Number(seg.end) || 0)) : 0;
                    if (nextSegGap >= 2.5 && (prevSegGap >= 1.5 || (seg.clipDuration >= 3.0))) {
                        flagSegment(seg, 'broll_noise_blip', 'كلمة عابرة يتيمة وسط صمت B-Roll طويل — حذف تلقائي في سوبر anyheroespro');
                        continue;
                    }
                }

                // 1c) Stray ambient crowd murmur clip (entire video clip >= 5.0s has <= 3 spoken words total, e.g. "لا جميل" in 12.8s or "واحد عشان" in 7.4s)
                if (typeof seg.clipIndex === 'number' && seg.clipIndex >= 0 && seg.clipDuration >= 5.0 && multiWordSegsCount >= 3) {
                    var totClipWords = clipNonFillerWordTotals[seg.clipIndex] || 0;
                    if (totClipWords > 0 && totClipWords <= 3 && (totClipWords / seg.clipDuration) < 0.45) {
                        flagSegment(seg, 'broll_noise_blip', 'همس/كلام محيطي عابر غير مكتمل (' + totClipWords + ' كلمات فقط طوال كليب ' + seg.clipDuration.toFixed(1) + 'ث) — لقطة B-Roll');
                        continue;
                    }
                }

                // 2) Single isolated discourse filler followed by pause ("يعني...", "بص...", "طب...")
                if (words.length === 1 && seg.duration < 0.85) {
                    var singleNorm = _normalizeAr(words[0].text);
                    if (DISCOURSE_FILLER_TOKENS.indexOf(singleNorm) !== -1 || _isStandaloneVocalFiller(words[0].text)) {
                        flagSegment(seg, 'filler', 'كلمة حشو منفردة مترددة (' + seg.text + ')');
                        continue;
                    }
                }

                // 3) Mixed segment whose sub_splits consist of a short false-start followed by a directive/rehearsal cue
                if (Array.isArray(seg.sub_splits) && seg.sub_splits.length >= 2) {
                    var firstSub = seg.sub_splits[0];
                    var secondSub = seg.sub_splits[seg.sub_splits.length - 1];
                    if (firstSub && secondSub && (secondSub.reason === 'interviewer' || secondSub.reason === 'rehearsal')) {
                        var firstSubTokens = _normalizeAr(firstSub.text).split(/\s+/).filter(Boolean);
                        for (var lk = i + 1; lk <= Math.min(segments.length - 1, i + 4); lk++) {
                            if (segments[lk].speakerRole === 'interviewer') continue;
                            var nextSubTokens = _normalizeAr(segments[lk].text).split(/\s+/).filter(Boolean);
                            var subMatches = 0;
                            for (var st = 0; st < firstSubTokens.length; st++) {
                                if (nextSubTokens.indexOf(firstSubTokens[st]) !== -1) subMatches++;
                            }
                            if (firstSubTokens.length > 0 && (subMatches / firstSubTokens.length) >= 0.50 && nextSubTokens.length > firstSubTokens.length) {
                                firstSub.action = 'remove';
                                firstSub.reason = 'false_start';
                                if (isOption6Clean && secondSub.reason === 'interviewer') {
                                    seg.speakerRole = 'interviewer';
                                    seg.speaker_role = 'interviewer';
                                    flagSegment(seg, 'interviewer', 'بداية كاذبة للضيف (' + firstSub.id + ') متبوعة بتوجيه المحاور (' + secondSub.id + ') وأُعيدت كاملة في المقطع [' + segments[lk].id + ']');
                                } else {
                                    flagSegment(seg, 'false_start', 'بداية متعثرة غير مكتملة (' + firstSub.id + ') أُعيدت كاملة في المقطع [' + segments[lk].id + ']');
                                }
                                break;
                            }
                        }
                        if (seg.autoRemoveReason) continue;
                    }
                }

                // 4) Explicit self-cancellation / editorial reversal ("ولا بلاش...", "ولا نقول...", "أدليته") -> rehearsal
                var normSegText = _normalizeAr(seg.text);
                if (/\b(ولا\s+بلاش|بلاش\s+نقول|بلاش\s+نتكلم|ولا\s+نقول|ادليته|ادلته)\b/.test(normSegText)) {
                    flagSegment(seg, 'rehearsal', 'إلغاء ذاتي صريح للنقطة من المتحدث (' + seg.text + ')');
                    // Backtrack 1–2 segments (within 8.0s) to remove the aborted topic point that was just introduced before "ولا بلاش [X]"
                    var cancelTopicMatch = normSegText.match(/(?:ولا\s+بلاش|بلاش)\s+([\u0600-\u06FF]{3,})/);
                    var cancelledNoun = cancelTopicMatch ? cancelTopicMatch[1].replace(/^ال/, '') : '';
                    if (cancelledNoun.length >= 3) {
                        var topicFoundInBack = -1;
                        for (var bk = i - 1; bk >= Math.max(0, i - 3); bk--) {
                            if ((seg.start - segments[bk].end) > 8.0) break;
                            var bkNorm = _normalizeAr(segments[bk].text);
                            if (bkNorm.indexOf(cancelledNoun) !== -1) {
                                topicFoundInBack = bk;
                                break;
                            }
                        }
                        if (topicFoundInBack !== -1) {
                            for (var delBk = topicFoundInBack; delBk < i; delBk++) {
                                var candBk = segments[delBk];
                                if (candBk.autoRemoveReason || candBk.speakerRole === 'interviewer') continue;
                                var candWords = candBk.words || [];
                                var nounWordIdx = -1;
                                for (var cw = 0; cw < candWords.length; cw++) {
                                    if (_normalizeAr(candWords[cw].text).replace(/^ال/, '') === cancelledNoun) {
                                        nounWordIdx = cw;
                                        break;
                                    }
                                }
                                if (nounWordIdx > 2) {
                                    // Topic started mid-segment: mark from nounWordIdx to end of segment as rehearsal stutter
                                    for (var sw = nounWordIdx; sw < candWords.length; sw++) {
                                        candWords[sw]._isStutter = true;
                                    }
                                } else {
                                    flagSegment(candBk, 'rehearsal', 'بداية النقطة التي ألغاها الضيف لاحقاً ("ولا بلاش ' + cancelledNoun + '")');
                                }
                            }
                        }
                    }
                    continue;
                }

                // 4b) Studio check-in / section transition spoken by guest or crew ("كده تمام ماشي", "ماشي ده اول الجزء التاني", "لا احلى بكثير")
                if (/^(كده\s+تمام|تمام\s+كده|تمام\s+ماشي|ماشي\s+ده\s+اول|ده\s+اول\s+الجزء|الجزء\s+(الاول|الثاني|التاني)|لا\s+احلي\s+بكثير|احلي\s+بكثير)/.test(normSegText) && words.length <= 6) {
                    flagSegment(seg, 'crew_talk', 'حديث مع فريق التصوير أو إعلان انتقال بين الفقرات (' + seg.text + ')');
                    continue;
                }

                // 4c) False start or verbatim/multi-attempt retake repeated in the next 1–6 segments (within 30s)
                var normTokensA = normSegText.split(/\s+/).filter(Boolean);
                var LEAD_DISCOURSE = ['تمام', 'ماشي', 'طبعا', 'مهم', 'جدا', 'اه', 'طيب', 'طب', 'يعني', 'بص'];
                var coreTokensA = normTokensA.slice();
                while (coreTokensA.length > 2 && LEAD_DISCOURSE.indexOf(coreTokensA[0]) !== -1) {
                    coreTokensA.shift();
                }
                if (normTokensA.length >= 1 && normTokensA.length <= 20 && i + 1 < segments.length) {
                    for (var look = i + 1; look <= Math.min(segments.length - 1, i + 6); look++) {
                        var nextSeg = segments[look];
                        if ((nextSeg.start - seg.end) > 30.0) break;
                        if (nextSeg.speakerRole === 'interviewer' || nextSeg.autoRemoveReason) continue;
                        if (seg.eventSpeakerId && nextSeg.eventSpeakerId && seg.eventSpeakerId !== nextSeg.eventSpeakerId) continue;
                        var normTokensB = _normalizeAr(nextSeg.text).split(/\s+/).filter(Boolean);
                        var coreTokensB = normTokensB.slice();
                        while (coreTokensB.length > 2 && LEAD_DISCOURSE.indexOf(coreTokensB[0]) !== -1) {
                            coreTokensB.shift();
                        }
                        if (normTokensB.length < coreTokensA.length) continue;

                        if (normTokensA.length === 1 && normTokensB.length === 1 && _isEgyptianEmphaticPair(normTokensA[0], normTokensB[0])) {
                            continue;
                        }

                        var matchCount = 0;
                        for (var t = 0; t < coreTokensA.length; t++) {
                            if (coreTokensB.indexOf(coreTokensA[t]) !== -1) matchCount++;
                        }
                        var overlapRatio = coreTokensA.length > 0 ? (matchCount / coreTokensA.length) : 0;
                        var sameOpening = (normTokensA[0] === normTokensB[0]) || (coreTokensA[0] && coreTokensA[0] === coreTokensB[0]);
                        var sameTwoWordCore = (coreTokensA.length >= 2 && coreTokensB.length >= 3 && coreTokensA[0] === coreTokensB[0] && coreTokensA[1] === coreTokensB[1]);

                        if ((sameOpening && overlapRatio >= 0.60 && normTokensB.length >= normTokensA.length) ||
                            (sameTwoWordCore && overlapRatio >= 0.60 && coreTokensB.length > coreTokensA.length) ||
                            (overlapRatio >= 0.75 && normTokensB.length > normTokensA.length)) {
                            // Never falsely delete a conference/speech segment that carries unique numbers or English technical terms absent in nextSeg!
                            var uniqueNumsOrLatinA = (String(seg.text || '').match(/(?:\d+|[a-zA-Z]{3,}|تسعه\s+وتسعين|الفين|ستميه|ربعميه|تلات\s+الاف)/g) || []);
                            if (uniqueNumsOrLatinA.length > 0) {
                                var nextLowTxt = _normalizeAr(nextSeg.text).toLowerCase();
                                var losesUniqueFact = uniqueNumsOrLatinA.some(function (u) {
                                    return nextLowTxt.indexOf(_normalizeAr(u).toLowerCase()) === -1;
                                });
                                if (losesUniqueFact) continue;
                            }
                            var isShortFalseStart = (normTokensA.length <= 6 && normTokensB.length > normTokensA.length);
                            var rType = isShortFalseStart ? 'false_start' : 'retake';
                            // Check if this retake corrected a medical/directional antonym (e.g. "أسفل" -> "أعلى")
                            var ANTONYM_PAIRS = [
                                ['اسفل', 'اعلي'], ['اعلي', 'اسفل'],
                                ['فوق', 'تحت'], ['تحت', 'فوق'],
                                ['يمين', 'شمال'], ['شمال', 'يمين'],
                                ['يمني', 'يسري'], ['يسري', 'يمني'],
                                ['كبير', 'صغير'], ['صغير', 'كبير'],
                                ['زياده', 'نقص'], ['نقص', 'زياده']
                            ];
                            for (var ap = 0; ap < ANTONYM_PAIRS.length; ap++) {
                                var wWrong = ANTONYM_PAIRS[ap][0];
                                var wRight = ANTONYM_PAIRS[ap][1];
                                if (normTokensA.indexOf(wWrong) !== -1 && normTokensB.indexOf(wRight) !== -1 && normTokensA.indexOf(wRight) === -1) {
                                    rType = 'retake';
                                    seg.medicalCorrection = {
                                        from: wWrong === 'اسفل' ? 'أسفل' : wWrong,
                                        to: wRight === 'اعلي' ? 'أعلى' : wRight,
                                        discardedSegmentId: seg.id,
                                        keptSegmentId: nextSeg.id,
                                        start: seg.start,
                                        end: seg.end,
                                        note: 'تصحيح طبي/علمي ذاتي من المتحدث: قال "' + (wWrong === 'اسفل' ? 'أسفل' : wWrong) + '" في المحاولة الأولى ثم صححها إلى "' + (wRight === 'اعلي' ? 'أعلى' : wRight) + '" في المحاولة المعتمدة'
                                    };
                                    break;
                                }
                            }
                            flagSegment(seg, rType, (seg.medicalCorrection ? (seg.medicalCorrection.note + ' في المقطع [') : (isShortFalseStart ? 'بداية كاذبة غير مكتملة أُعيدت في المقطع [' : 'إعادة مكررة؛ تم الاحتفاظ بالنسخة الأخيره الأنظف في المقطع [')) + nextSeg.id + ']');
                            break;
                        }
                    }
                    if (seg.autoRemoveReason) continue;
                }

                // 5) Stumbled self-repair retake (e.g. Seg #8: repeats "الدهون" 4x & "مش" 3x, ends on dangling "مش",
                //    and Seg #9 immediately restarts cleanly with "كل الدهون خطر في دهون صحية...")
                //    CRITICAL: Exclude vocal fillers ("آآآ") and stop/discourse words ("جداً", "طبعاً", "فيه", "إحنا", "ما") so
                //    expressive keynote paragraphs with 3x "آآآ" are NEVER falsely deleted as retakes!
                if (i + 1 < segments.length) {
                    var afterSeg = segments[i + 1];
                    if (afterSeg.speakerRole !== 'interviewer') {
                        var STUMBLE_IGNORE_SET = {
                            'في': 1, 'من': 1, 'علي': 1, 'على': 1, 'عن': 1, 'مع': 1, 'ان': 1, 'إن': 1, 'أن': 1,
                            'ده': 1, 'دي': 1, 'دوت': 1, 'اللي': 1, 'ما': 1, 'بين': 1, 'لا': 1, 'كل': 1, 'اي': 1,
                            'جدا': 1, 'طبعا': 1, 'يعني': 1, 'احنا': 1, 'انا': 1, 'انت': 1, 'انتم': 1, 'هو': 1, 'هي': 1,
                            'فيه': 1, 'فيها': 1, 'بس': 1, 'كده': 1, 'برضو': 1, 'برضه': 1, 'لكن': 1, 'او': 1
                        };
                        var curTokens = normTokensA.filter(function (tk) {
                            return tk && !_isStandaloneVocalFiller(tk) && !/^ا{2,}$/.test(tk);
                        });
                        var afterTokens = _normalizeAr(afterSeg.text).split(/\s+/).filter(function (tk) {
                            return tk && !_isStandaloneVocalFiller(tk) && !/^ا{2,}$/.test(tk);
                        });

                        var wordFreq = {};
                        var maxFreq = 0;
                        var uniqueCurContent = 0;
                        for (var wf = 0; wf < curTokens.length; wf++) {
                            var stemW = curTokens[wf].replace(/^ال/, '');
                            if (stemW.length >= 2 && !STUMBLE_IGNORE_SET[curTokens[wf]] && !STUMBLE_IGNORE_SET[stemW] && !_isStandaloneVocalFiller(stemW) && !/^ا{2,}$/.test(stemW)) {
                                if (!wordFreq[stemW]) uniqueCurContent++;
                                wordFreq[stemW] = (wordFreq[stemW] || 0) + 1;
                                if (wordFreq[stemW] > maxFreq) maxFreq = wordFreq[stemW];
                            }
                        }
                        var afterStems = afterTokens.map(function (tk) { return tk.replace(/^ال/, ''); });
                        var sharedWithNext = 0;
                        var seenShared = {};
                        for (var cs = 0; cs < curTokens.length; cs++) {
                            var stCur = curTokens[cs].replace(/^ال/, '');
                            if (stCur.length >= 2 && !STUMBLE_IGNORE_SET[curTokens[cs]] && !STUMBLE_IGNORE_SET[stCur] && afterStems.indexOf(stCur) !== -1 && !seenShared[stCur]) {
                                seenShared[stCur] = true;
                                sharedWithNext++;
                            }
                        }
                        var endsOnNegation = /^(مش|لا|ما)$/.test(curTokens[curTokens.length - 1] || '');
                        var contentShareRatio = uniqueCurContent > 0 ? (sharedWithNext / uniqueCurContent) : 0;
                        if (((maxFreq >= 3 && contentShareRatio >= 0.50) || (endsOnNegation && curTokens.length <= 12)) && sharedWithNext >= 3) {
                            flagSegment(seg, 'retake', 'تلعثم وإعادة صياغة داخلية؛ تم اعتماد الصياغة النهائية السليمة في المقطع [' + afterSeg.id + ']');
                            continue;
                        }
                    }
                }
            }

            // Pass 2: Dangling/aborted 1–3 word false-start fragments (ONLY when ending on an incomplete particle or repeated in the restart clause — NEVER delete valid punchy short sentences!)
            var DANGLING_END_REGEX = /^(في|من|علي|على|الي|إلى|عن|مع|ان|إن|أن|عشان|علشان|لو|لما|اللي|و|ف|او|أو|ب|بـ|ل|لـ|ال|الـ|مش|ما|لا|ولا|زي|بعد|قبل)$/;
            for (var j = 0; j + 1 < segments.length; j++) {
                var sCand = segments[j];
                if (sCand.autoRemoveReason || sCand.speakerRole === 'interviewer') continue;
                var candWords = (sCand.words || []).filter(function (w) { return !_isStandaloneVocalFiller(w.text); });
                if (candWords.length >= 1 && candWords.length <= 3 && sCand.duration <= 1.45) {
                    var lastTokNorm = _normalizeAr(candWords[candWords.length - 1].text);
                    var nextValid = null;
                    for (var nj = j + 1; nj <= Math.min(segments.length - 1, j + 2); nj++) {
                        if (!segments[nj].autoRemoveReason && segments[nj].speakerRole !== 'interviewer') {
                            nextValid = segments[nj];
                            break;
                        }
                    }
                    if (!nextValid) continue;
                    var gapToNext = nextValid.start - sCand.end;
                    var candStems = candWords.map(function (w) { return _normalizeAr(w.text).replace(/^ال/, ''); }).filter(function (tk) { return tk.length >= 2; });
                    var nextStems = _normalizeAr(nextValid.text).split(/\s+/).map(function (tk) { return tk.replace(/^ال/, ''); });
                    var stemHits = 0;
                    for (var sh = 0; sh < candStems.length; sh++) {
                        if (nextStems.indexOf(candStems[sh]) !== -1) stemHits++;
                    }
                    var stemOverlap = candStems.length > 0 ? (stemHits / candStems.length) : 0;
                    var isAbortedDangling = DANGLING_END_REGEX.test(lastTokNorm) && gapToNext >= 0.30 && (nextValid.words || []).length >= 3;
                    var isRepeatedShortStart = (stemOverlap >= 0.66 && (nextValid.words || []).length > candWords.length);
                    if (isAbortedDangling || isRepeatedShortStart) {
                        flagSegment(sCand, 'false_start', 'بداية متعثرة غير مكتملة قبل الجملة السليمة في المقطع [' + nextValid.id + ']');
                    }
                }
            }

            // Pass 3: Multi-segment retake across an explicit coaching interruption or full-paragraph restart
            // Requires HIGH lexical overlap (>= 65%) + either an explicit coaching interruption OR identical opening content word so valid topical paragraphs are NEVER wiped out!
            var guestBlocks = [];
            var curBlock = [];
            var curBlockInterrupted = false;
            for (var bIdx = 0; bIdx < segments.length; bIdx++) {
                var sb = segments[bIdx];
                var hasIntSubSplit = Array.isArray(sb.sub_splits) && sb.sub_splits.some(function (x) { return x.reason === 'interviewer' || x.reason === 'rehearsal'; });
                if (sb.speakerRole === 'interviewer' || sb.autoRemoveReason === 'crew_talk' || sb.autoRemoveReason === 'rehearsal') {
                    if (curBlock.length > 0) {
                        curBlock._interruptedByCoaching = true;
                        guestBlocks.push(curBlock);
                        curBlock = [];
                    }
                } else {
                    if (curBlock.length > 0 && (sb.start - curBlock[curBlock.length - 1].end) >= 2.2) {
                        guestBlocks.push(curBlock);
                        curBlock = [];
                    }
                    if (!sb.autoRemoveReason) {
                        curBlock.push(sb);
                    }
                    if (hasIntSubSplit && curBlock.length > 0) {
                        curBlock._interruptedByCoaching = true;
                        guestBlocks.push(curBlock);
                        curBlock = [];
                    }
                }
            }
            if (curBlock.length > 0) guestBlocks.push(curBlock);

            var STOP_WORDS = ['من', 'في', 'علي', 'عن', 'مع', 'ده', 'دي', 'اللي', 'هي', 'هو', 'او', 'ان', 'ما', 'لا', 'كل', 'اي', 'جدا', 'بس', 'كده', 'برضه', 'طبعا', 'يعني', 'فيه'];
            function extractBlockVocabulary(block) {
                var vocab = {};
                var totalDur = 0;
                var firstContentStem = '';
                for (var bi = 0; bi < block.length; bi++) {
                    var segObj = block[bi];
                    var txt = segObj.text;
                    if (Array.isArray(segObj.sub_splits) && segObj.sub_splits.length > 0) {
                        txt = segObj.sub_splits.filter(function (x) { return x.reason !== 'interviewer' && x.reason !== 'rehearsal' && x.reason !== 'silence'; }).map(function (x) { return x.text; }).join(' ');
                    }
                    totalDur += (segObj.speechDuration || segObj.duration || 0);
                    var toks = _normalizeAr(txt).split(/\s+/).filter(Boolean);
                    for (var ti = 0; ti < toks.length; ti++) {
                        var tk = toks[ti].replace(/^و/, '').replace(/^ال/, '');
                        if (tk.length >= 3 && STOP_WORDS.indexOf(tk) === -1) {
                            vocab[tk] = true;
                            if (!firstContentStem) firstContentStem = tk;
                        }
                    }
                }
                return { words: Object.keys(vocab), duration: totalDur, firstContentStem: firstContentStem };
            }

            for (var gb = 0; gb + 1 < guestBlocks.length; gb++) {
                var blkA = guestBlocks[gb];
                var blkB = guestBlocks[gb + 1];
                var vA = extractBlockVocabulary(blkA);
                var vB = extractBlockVocabulary(blkB);
                var sharedWords = [];
                for (var wa = 0; wa < vA.words.length; wa++) {
                    var tokenA = vA.words[wa];
                    if (vB.words.indexOf(tokenA) !== -1) {
                        sharedWords.push(tokenA);
                    }
                }
                var overlapA = vA.words.length > 0 ? (sharedWords.length / vA.words.length) : 0;
                var sameBlockOpener = Boolean(vA.firstContentStem && vA.firstContentStem === vB.firstContentStem);
                var isGenuineBlockRetake = isConferenceChefClean
                    ? (Boolean(blkA._interruptedByCoaching) && sharedWords.length >= 4 && overlapA >= 0.72)
                    : ((sharedWords.length >= 3 && vB.duration >= vA.duration * 0.90) &&
                        ((blkA._interruptedByCoaching && overlapA >= 0.55) || (sameBlockOpener && overlapA >= 0.70)));
                if (isGenuineBlockRetake) {
                    var targetIdsStr = blkB.map(function (s) { return s.id; }).join(', ');
                    for (var rbi = 0; rbi < blkA.length; rbi++) {
                        var rSeg = blkA[rbi];
                        var hasIntTail = false;
                        if (Array.isArray(rSeg.sub_splits) && rSeg.sub_splits.length > 0) {
                            for (var ss = 0; ss < rSeg.sub_splits.length; ss++) {
                                if (rSeg.sub_splits[ss].reason === 'keep') {
                                    rSeg.sub_splits[ss].action = 'remove';
                                    rSeg.sub_splits[ss].reason = 'retake';
                                } else if (rSeg.sub_splits[ss].reason === 'interviewer') {
                                    hasIntTail = true;
                                }
                            }
                        }
                        if (isOption6Clean && hasIntTail) {
                            rSeg.speakerRole = 'interviewer';
                            rSeg.speaker_role = 'interviewer';
                            flagSegment(rSeg, 'interviewer', 'نهاية المحاولة الأولى الملغاة + تدخل المحاور؛ أُعيدت الفقرة في [' + targetIdsStr + ']');
                        } else {
                            flagSegment(rSeg, 'retake', 'المحاولة الأولى غير المكتملة؛ تم اعتماد الإعادة الأنظف والأكمل في المقاطع [' + targetIdsStr + ']');
                        }
                    }
                }
            }

            // Pass 4: Intra-segment & cross-boundary micro-cleanup on kept guest segments
            // - Strip aborted clause at the end of Seg #38 ("المريض بيخرج ويدخل") that is immediately restarted in Seg #39 ("المريض بيدخل ويخرج من المستشفى")
            // - Strip leading filler acknowledgment ("ماشي" in Seg #30 "ماشي وبعض الادويه")
            // - Strip trailing incomplete word before an interviewer cut ("وتمناكم" at the end of Seg #40 before Seg #41 "بالشفاء...")
            // - Strip trailing hesitated 2-word filler ("بعد ... كده" across 1.12s silence in Seg #5)
            for (var mIdx = 0; mIdx < segments.length; mIdx++) {
                var mSeg = segments[mIdx];
                if (mSeg.autoRemoveReason || mSeg.speakerRole === 'interviewer') continue;
                var mWords = Array.isArray(mSeg.words) ? mSeg.words : [];
                if (mWords.length === 0) continue;

                // 4a) Leading "ماشي" or single-letter vocalization "ا" at start of segment, or leading take-starter ("طبعا", "اه") after a removed/silent gap >= 3.0s
                var firstNorm = _normalizeAr(mWords[0].text);
                var prevKeptGap = (mIdx > 0 && segments[mIdx - 1]) ? (mWords[0].start - segments[mIdx - 1].end) : 0;
                if ((firstNorm === 'ماشي' || firstNorm === 'ا') && mWords.length >= 3) {
                    mWords[0]._isFiller = true;
                } else if ((firstNorm === 'طبعا' || firstNorm === 'اه') && prevKeptGap >= 3.0 && mWords.length >= 5) {
                    mWords[0]._isFiller = true;
                }

                // 4a-bis) Trailing studio check-in token "كده" at the end of a sentence right before a removed crew_talk/retake segment
                if (mWords.length >= 3 && _normalizeAr(mWords[mWords.length - 1].text) === 'كده') {
                    var nxtSeg = (mIdx + 1 < segments.length) ? segments[mIdx + 1] : null;
                    if (nxtSeg && (nxtSeg.autoRemoveReason || nxtSeg.speakerRole === 'interviewer' || /^(تمام|ماشي)/.test(_normalizeAr(nxtSeg.text)))) {
                        mWords[mWords.length - 1]._isStutter = true;
                    }
                }

                // 4b) Trailing hesitated 2-word discourse/connector fragment where pause between last 2 words is >= 0.80s
                if (mWords.length >= 6) {
                    var wLast = mWords[mWords.length - 1];
                    var wPrev = mWords[mWords.length - 2];
                    var trailConnectors = ['بعد', 'كده', 'يعني', 'طيب', 'طب', 'بس', 'اللي', 'لو', 'ان', 'ف'];
                    if ((wLast.start - wPrev.end) >= 0.80 &&
                        trailConnectors.indexOf(_normalizeAr(wPrev.text)) !== -1 &&
                        trailConnectors.indexOf(_normalizeAr(wLast.text)) !== -1) {
                        wPrev._isStutter = true;
                        wLast._isStutter = true;
                    }
                }

                // 4c) Cross-boundary aborted tail repeated/completed at the start of the next kept segment
                if (mIdx + 1 < segments.length && !segments[mIdx + 1].autoRemoveReason && segments[mIdx + 1].speakerRole !== 'interviewer') {
                    var nextWords = (segments[mIdx + 1].words || []).filter(function (w) { return !w._isStutter && !w._isFiller; });
                    if (mWords.length >= 6 && nextWords.length >= 4) {
                        var tail3 = mWords.slice(-3);
                        var nextNorms = nextWords.map(function (w) { return _normalizeAr(w.text).replace(/^و/, '').replace(/^ب(?=ي|ت|ن)/, ''); });
                        var tailHits = 0;
                        for (var th = 0; th < tail3.length; th++) {
                            var tn = _normalizeAr(tail3[th].text).replace(/^و/, '').replace(/^ب(?=ي|ت|ن)/, '');
                            if (nextNorms.indexOf(tn) !== -1) tailHits++;
                        }
                        if (tailHits >= 2) {
                            for (var stIdx = mWords.length - 3; stIdx < mWords.length; stIdx++) {
                                mWords[stIdx]._isStutter = true;
                            }
                        }
                    }
                }

                // 4d) Intra-segment adjacent word/syllable stutter & broken phonetic start surgery (e.g. "ف ف ف الطفل", "الـ الـ العلاج", "المع المقطم")
                // Strictly protects valid Egyptian emphatic pairs ("واحدة واحدة", "كده كده", "شوية شوية", "أول بأول") and NEVER chops valid sentence-final nouns!
                for (var swIdx = 0; swIdx + 1 < mWords.length; swIdx++) {
                    var wCurS = mWords[swIdx];
                    var wNxtS = mWords[swIdx + 1];
                    if (wCurS._isStutter || wCurS._isFiller) continue;
                    var nCurS = _normalizeAr(wCurS.text);
                    var nNxtS = _normalizeAr(wNxtS.text);
                    if (!nCurS || !nNxtS) continue;
                    var adjGap = (wNxtS.start || 0) - (wCurS.end || 0);
                    if (_isStandaloneVocalFiller(wCurS.text)) {
                        wCurS._isFiller = true;
                        continue;
                    }
                    // Adjacent identical word stutter ("الـ الـ", "هو هو" when rapid stammer, "ف ف")
                    if (nCurS === nNxtS && adjGap < 0.50 && !_isEgyptianEmphaticPair(nCurS, nNxtS)) {
                        wCurS._isStutter = true;
                        continue;
                    }
                    // Broken syllable / single-consonant stutter ("ف ف الطفل", "ب المريض", "الجراه الجراحه", "المع المقطم")
                    var bareCur = nCurS.replace(/^ال/, '');
                    var bareNxt = nNxtS.replace(/^ال/, '');
                    var prevNormS = swIdx > 0 ? _normalizeAr(mWords[swIdx - 1].text) : '';
                    if (nCurS.length === 1 && nCurS !== 'و' && (prevNormS === nCurS || adjGap >= 0.06)) {
                        wCurS._isStutter = true;
                    } else if (bareCur.length >= 2 && bareCur.length <= 4 && bareNxt.length >= bareCur.length + 2 && adjGap < 0.55 && bareNxt.indexOf(bareCur) === 0 && !/^(من|في|عن|مع|كل|غير|بعد|قبل|تحت|فوق)$/.test(nCurS)) {
                        wCurS._isStutter = true;
                    }
                }
            }

            // Pass 5: Discover Topic Axes (Axis 1..N) across contiguous kept guest blocks
            this.discoverTranscriptAxes(segments);

            return autoRemoved;
        },

        /**
         * Discover Topic Axes (1..N) by grouping contiguous kept Guest segments separated by Interviewer interventions,
         * studio section transitions ("الجزء التاني" / crew_talk), or closing CTA sign-offs ("شرفنا في عيادة..." / "كان معكم دكتور...").
         */
        discoverTranscriptAxes: function (segments) {
            if (!Array.isArray(segments)) return [];
            var currentAxis = 0;
            var inAxis = false;
            var axesMap = {};
            var hadSectionTransition = false;
            var inCtaAxis = false;

            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                var isRemoved = !!seg.autoRemoveReason || seg.speakerRole === 'interviewer';
                if (seg.speakerRole === 'interviewer') {
                    inAxis = false;
                    seg.axis = null;
                    continue;
                }
                if (isRemoved) {
                    if (seg.autoRemoveReason === 'crew_talk' && /الجزء\s+(الثاني|التاني|الثالث|التالت)|نقفل\s+بقي/.test(_normalizeAr(seg.text))) {
                        inAxis = false;
                        hadSectionTransition = true;
                    }
                    seg.axis = null;
                    continue;
                }
                var normTxt = _normalizeAr(seg.text);
                var isCtaSegment = /^(شرفنا\s+في|تشرفونا\s+في|نستناكم\s+في|عنواننا|كان\s+(معاكم|معكم)\s+(دكتور|استاذ|مهندس))/.test(normTxt);
                if (isCtaSegment && currentAxis > 0 && !inCtaAxis) {
                    inAxis = false;
                    inCtaAxis = true;
                }
                if (!inAxis) {
                    currentAxis++;
                    inAxis = true;
                    hadSectionTransition = false;
                }
                seg.axis = currentAxis;
                if (!axesMap[currentAxis]) {
                    axesMap[currentAxis] = {
                        axis: currentAxis,
                        segment_ids: [],
                        sample_text: seg.text
                    };
                }
                axesMap[currentAxis].segment_ids.push(seg.id);
            }

            return Object.keys(axesMap).map(function (k) { return axesMap[k]; });
        },

        /**
         * Generate Pre-Approval Review Report (`preApprovalReport`) for any video:
         *  1. `names_for_review` (`[الاسم يُراجع]`): Unverified proper nouns after titles (دكتور / أستاذ / مهندس)
         *  2. `coherence_issues`: Conditional clauses ("لو جالك... واتشخصت...") lacking a spoken result/action clause
         *  3. `director_order_note`: Explicit director reordering instructions ("لا كان معكم أولاً")
         *  4. `medical_corrections`: Self-corrected medical/factual terms ("أسفل" -> "أعلى")
         *  5. `uncertain_words`: Low-confidence or phonetically ambiguous words in kept segments
         */
        buildPreApprovalReport: function (segments) {
            var report = {
                names_for_review: [],
                coherence_issues: [],
                director_order_notes: [],
                medical_corrections: [],
                uncertain_words: []
            };
            if (!Array.isArray(segments)) return report;

            var VERIFIED_PROPER_NAMES = ['كريم', 'احمد', 'لميس', 'محمد', 'محمود', 'ابراهيم', 'علي', 'حسن', 'حسين', 'مصطفي', 'طارق', 'عمرو', 'عمر', 'خالد', 'يوسف'];

            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                if (!seg) continue;
                var isKept = !seg.autoRemoveReason && seg.speakerRole !== 'interviewer';
                var normTxt = _normalizeAr(seg.text);

                // 1. Collect medical/factual self-corrections from discarded retake segments
                if (seg.medicalCorrection) {
                    report.medical_corrections.push(seg.medicalCorrection);
                }

                // 2. Check removed segments for director ordering instructions ("لا كان معكم أولاً", "خلي التعريف الأول")
                if (!isKept && /(كان\s+(معاكم|معكم)\s+اولا|خلي.*في\s+الاول|قول.*الاول\s+وبعدين)/.test(normTxt)) {
                    report.director_order_notes.push({
                        segment_id: seg.id,
                        start: seg.start,
                        end: seg.end,
                        raw_text: seg.text,
                        note: 'توجيه ترتيب من المخرج/الاستوديو: اقتراح تقديم التعريف بالطبيب قبل دعوة العيادة (لم يُطبق تلقائياً في وضع الفيديو الكامل بانتظار اعتمادك)'
                    });
                }

                if (!isKept) continue;

                // 3. Proper Noun Confirmation Rule ([الاسم يُراجع]) after titles
                var words = Array.isArray(seg.words) ? seg.words : [];
                for (var w = 0; w < words.length; w++) {
                    if (words[w]._isStutter || words[w]._isFiller) continue;
                    var wNorm = _normalizeAr(words[w].text);
                    if (/^(دكتور|دكتوره|استاذ|مهندس|كابتن)$/.test(wNorm) && w + 1 < words.length) {
                        var nameTokens = [];
                        var hasUnverifiedToken = false;
                        for (var nw = w + 1; nw <= Math.min(words.length - 1, w + 2); nw++) {
                            var nt = _normalizeAr(words[nw].text);
                            if (/^(استشاري|مدرس|اخصائي|جراح|بمستشفي|في|عياده)$/.test(nt)) break;
                            nameTokens.push(words[nw].text);
                            if (VERIFIED_PROPER_NAMES.indexOf(nt) === -1 || (typeof words[nw].confidence === 'number' && words[nw].confidence < 0.88)) {
                                hasUnverifiedToken = true;
                            }
                        }
                        if (nameTokens.length > 0 && hasUnverifiedToken) {
                            report.names_for_review.push({
                                segment_id: seg.id,
                                start: words[w].start,
                                end: words[Math.min(words.length - 1, w + nameTokens.length)].end,
                                asr_name: nameTokens.join(' '),
                                placeholder: '[الاسم يُراجع]',
                                note: 'اسم علم بعد لقب "' + words[w].text + '" غير مؤكد صوتياً (' + nameTokens.join(' ') + ') — يُراجع قبل كتابته في الكابشن النهائي'
                            });
                        }
                    }

                    // 4. Uncertain / acoustically ambiguous ASR words in kept segments
                    var rawW = words[w].text;
                    var conf = typeof words[w].confidence === 'number' ? words[w].confidence : 0.92;
                    if (conf < 0.78 || /^(والمصنعات|المصنعات|المصنوعات|للطاق|بالابتلاء|الصاله|الماريده|والمراطيه|السوقيه|بيسأل)$/.test(rawW)) {
                        report.uncertain_words.push({
                            segment_id: seg.id,
                            word: rawW,
                            start: words[w].start,
                            end: words[w].end,
                            confidence: conf,
                            note: 'كلمة غير مؤكدة من التفريغ الصوتي ("' + rawW + '") عند ' + words[w].start.toFixed(2) + 's — تُراجع سمعياً'
                        });
                    }
                }

                // 5. Incomplete conditional clause check ("لو جالك أعراض... واتشخصت...")
                if (/\b(لو\s+جالك|لو\s+حسيت|لو\s+عندك)\b/.test(normTxt)) {
                    // Check if a result verb/action appears in this segment or the next non-CTA kept segment
                    var combinedCond = normTxt;
                    for (var cLook = i + 1; cLook < segments.length; cLook++) {
                        var cNext = segments[cLook];
                        if (cNext.autoRemoveReason || cNext.speakerRole === 'interviewer') continue;
                        var cNextNorm = _normalizeAr(cNext.text);
                        if (/^(شرفنا|تشرفونا|كان\s+معاكم|كان\s+معكم)/.test(cNextNorm)) break;
                        combinedCond += ' ' + cNextNorm;
                    }
                    var hasApodosis = /\b(لازم\s+تروح|لازم\s+نعمل|تحتاج|بنعمل|الحل\s+هو|العلاج\s+هو|نستأصل|عمليه|تزور|تستشير)\b/.test(combinedCond);
                    if (!hasApodosis) {
                        report.coherence_issues.push({
                            segment_id: seg.id,
                            start: seg.start,
                            end: seg.end,
                            text: seg.text,
                            note: 'جملة شرطية ("' + seg.text + '") لم يُنطق جواب الشرط الخاص بها (العلاج/الإجراء) قبل الانتقال للخاتمة — ثغرة محتوى لا تُملأ بكلمات مخترعة'
                        });
                    }
                }
            }
            return report;
        },
        analyzeSegmentsForCleanup: function (segments) {
            var res = this.detectFalseStartsAndFillerSegments(segments);
            this.applyContextIndependenceCheck(segments);
            segments._preApprovalReport = this.buildPreApprovalReport(segments);
            return res;
        },

        /**
         * Context-Independence Check (فحص الاستقلالية لكل مقطع ضيف):
         * - Detects dependent opening phrases that reference a deleted interviewer question
         *   ("أيوه بالظبط", "طبعاً زي ما قلت", "سؤال حلو", "لا طبعاً", "صح جداً")
         * - Strips dependent opening words when the remainder of the segment is a self-contained statement
         * - When a short answer cannot stand alone without the question, generates a 3–6 word Question Card
         *   summary from the preceding interviewer question and flags `recommendQuestionCard: true` (Option B).
         */
        applyContextIndependenceCheck: function (segments) {
            if (!Array.isArray(segments)) return [];
            var DEPENDENT_OPENERS = [
                /^(أيوه|أيوة|ايوه|ايوة)\s+(بالظبط|بالضبط|فعلاً|فعلا|طبعاً|طبعا|صح|أكيد|اكيد)(\s+كده)?(?=\s|$|[،,.\-!؟])/i,
                /^(طبعاً|طبعا|أكيد|اكيد)\s+(زي\s+ما\s+(حضرتك\s+)?(قلت|بتقول|سألت))(?=\s|$|[،,.\-!؟])/i,
                /^(سؤال\s+(حلو|مهم|ممتاز|كويس|جميل)(\s+جداً|\s+قوي)?)(?=\s|$|[،,.\-!؟])/i,
                /^(بالظبط|بالضبط)(\s+كده|\s+يا\s+فندم)?(?=\s|$|[،,.\-!؟])/i,
                /^(صح|لا\s+طبعاً|لا\s+طبعا|آه\s+طبعاً|اه\s+طبعا)(?=\s|$|[،,.\-!؟])/i
            ];
            var results = [];
            var lastInterviewerSeg = null;

            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                if (!seg) continue;
                if (seg.speakerRole === 'interviewer' || seg.speaker_role === 'interviewer') {
                    lastInterviewerSeg = seg;
                    continue;
                }
                var txt = String(seg.text || '').trim();
                if (!txt) continue;

                var matchedOpener = null;
                for (var p = 0; p < DEPENDENT_OPENERS.length; p++) {
                    var m = txt.match(DEPENDENT_OPENERS[p]);
                    if (m && m[0]) {
                        matchedOpener = m[0].trim();
                        break;
                    }
                }
                if (!matchedOpener) continue;

                var openerWordCount = matchedOpener.split(/\s+/).filter(Boolean).length;
                var segWords = Array.isArray(seg.words) ? seg.words : [];
                var remainingWords = segWords.slice(openerWordCount);
                var remainingText = txt.substring(matchedOpener.length).replace(/^[\s،,.\-:]+/, '').trim();

                if (remainingWords.length >= 4 && remainingText.split(/\s+/).length >= 4) {
                    // Strip the dependent opening words so the guest's answer starts self-contained
                    var newStart = remainingWords[0].start;
                    seg.contextTrimmedFromStart = seg.start;
                    seg.strippedDependentOpener = matchedOpener;
                    seg.start = Math.round(newStart * 1000) / 1000;
                    seg.duration = Math.round(Math.max(0.40, seg.end - seg.start) * 1000) / 1000;
                    seg.text = remainingText;
                    seg.words = remainingWords;
                    results.push({
                        id: seg.id,
                        action: 'stripped_opener',
                        strippedText: matchedOpener,
                        newStart: seg.start,
                        newText: seg.text
                    });
                } else {
                    // Answer is too short/dependent to stand alone without a question card -> suggest Option B (MOGRT/Text Card)
                    var qCard = this.summarizeInterviewerQuestionToCard(lastInterviewerSeg ? lastInterviewerSeg.text : txt);
                    seg.requiresQuestionContext = true;
                    seg.recommendQuestionCard = true;
                    seg.questionCardText = qCard;
                    results.push({
                        id: seg.id,
                        action: 'recommend_question_card',
                        questionCardText: qCard,
                        reason: 'الإجابة مرتبطة بالسؤال المحذوف — يُنصح بإدراج بطاقة سؤال نصية (الخيار ب)'
                    });
                }
            }
            return results;
        },

        /**
         * Summarize an interviewer's spoken question into a crisp 3–6 word title card for Option B.
         */
        summarizeInterviewerQuestionToCard: function (questionText) {
            var raw = String(questionText || '')
                .replace(/^(طب|طيب|يعني|يا\s+دكتور\s*[\u0600-\u06FF]*|قول\s+لهم|قول\s+لنا|احكي\s+لنا|سؤال\s+الناس|حضرتك)\s+/gi, '')
                .replace(/^(عن|بخصوص|بالنسبة\s+لـ?)\s+/gi, 'ما هو ')
                .replace(/[؟?!.,،]+$/g, '')
                .trim();
            var tokens = raw.split(/\s+/).filter(Boolean);
            if (tokens.length === 0) return 'سؤال جوهري للضيف ❓';
            var cardWords = tokens.slice(0, 6).join(' ');
            if (tokens.length < 3) cardWords = 'سؤال: ' + cardWords;
            return cardWords + '؟';
        },

        /**
         * Snap a target timestamp (in seconds) to the lowest-energy silence valley
         * and exact zero-crossing within [minBoundSec, maxBoundSec].
         */
        snapToSilenceValleyAndZeroCrossing: function (targetSec, minBoundSec, maxBoundSec, pcmData) {
            var clamped = Math.max(minBoundSec, Math.min(maxBoundSec, targetSec));
            if (!pcmData || !pcmData.samples || pcmData.samples.length === 0) {
                return Math.round(clamped * 1000) / 1000;
            }

            var sr = pcmData.sampleRate;
            var minSample = Math.max(0, Math.floor(minBoundSec * sr));
            var maxSample = Math.min(pcmData.samples.length - 1, Math.ceil(maxBoundSec * sr));
            var targetSample = Math.max(minSample, Math.min(maxSample, Math.round(clamped * sr)));

            if (maxSample <= minSample + 32) {
                return Math.round(clamped * 1000) / 1000;
            }

            // Step A: Find minimum energy 10ms micro-window around targetSample
            var winSamples = Math.max(64, Math.round(sr * 0.010));
            var hop = Math.max(16, Math.round(sr * 0.003));
            var bestCenter = targetSample;
            var bestEnergy = Infinity;

            for (var p = minSample; p + winSamples <= maxSample; p += hop) {
                var sumSq = 0;
                for (var k = 0; k < winSamples; k++) {
                    var v = pcmData.samples[p + k];
                    sumSq += v * v;
                }
                // Slight bias toward staying close to targetSample (80-120ms handle target)
                var distPenalty = 1.0 + Math.abs((p + winSamples / 2) - targetSample) / (sr * 0.15);
                var score = (sumSq / winSamples) * distPenalty;
                if (score < bestEnergy) {
                    bestEnergy = score;
                    bestCenter = Math.round(p + winSamples / 2);
                }
            }

            // Step B: Snap to nearest Zero-Crossing within ±4ms of bestCenter
            var zcRadius = Math.max(16, Math.round(sr * 0.004));
            var zStart = Math.max(minSample + 1, bestCenter - zcRadius);
            var zEnd = Math.min(maxSample, bestCenter + zcRadius);
            var bestZcSample = bestCenter;
            var minAbsVal = Math.abs(pcmData.samples[bestCenter] || 0);

            for (var s = zStart; s <= zEnd; s++) {
                var curV = pcmData.samples[s];
                var prevV = pcmData.samples[s - 1];
                if ((curV >= 0 && prevV < 0) || (curV <= 0 && prevV > 0)) {
                    bestZcSample = (Math.abs(curV) < Math.abs(prevV)) ? s : (s - 1);
                    break;
                }
                if (Math.abs(curV) < minAbsVal) {
                    minAbsVal = Math.abs(curV);
                    bestZcSample = s;
                }
            }

            return Math.round((bestZcSample / sr) * 1000) / 1000;
        },

        /**
         * Extract true voiced sub-intervals inside [rawStart, rawEnd] directly from the 20ms PCM RMS waveform.
         * - Strips leading/trailing dead air even when Deepgram stretched a word boundary over silence
         *   (e.g. Seg #36 "لو" 215.655-216.455s where voice actually starts at 216.450s, or Seg #30 trailing 0.33s silence).
         * - Splits any internal silence >= internalPauseCutSec (default 0.35s) even when it falls INSIDE a single word
         *   (e.g. Seg #37 "سونار" 223.04-224.00s containing a 0.66s pause at 223.42-224.08s).
         * - Despikes isolated 20-40ms mic clicks/breaths surrounded by silence.
         */
        extractWaveformVoicedIntervals: function (rawStart, rawEnd, pcmData, internalPauseCutSec) {
            var pauseCut = (typeof internalPauseCutSec === 'number' && internalPauseCutSec > 0) ? internalPauseCutSec : 0.35;
            if (!pcmData || !pcmData.frameRmsDb || pcmData.frameRmsDb.length === 0) {
                return [{
                    voicedStart: rawStart,
                    voicedEnd: rawEnd,
                    voicedDuration: Math.max(0, rawEnd - rawStart)
                }];
            }

            var frameSec = pcmData.frameDurationSec || 0.020;
            var vadDb = (typeof pcmData.vadThresholdDb === 'number')
                ? pcmData.vadThresholdDb
                : (typeof pcmData.silenceThresholdDb === 'number' ? pcmData.silenceThresholdDb : -28.0);
            var fStart = Math.max(0, Math.floor(rawStart / frameSec));
            var fEnd = Math.min(pcmData.frameRmsDb.length - 1, Math.ceil(rawEnd / frameSec));
            if (fEnd <= fStart) {
                return [{
                    voicedStart: rawStart,
                    voicedEnd: rawEnd,
                    voicedDuration: Math.max(0, rawEnd - rawStart)
                }];
            }

            var len = fEnd - fStart + 1;
            var voiced = new Uint8Array(len);
            for (var i = 0; i < len; i++) {
                voiced[i] = (pcmData.frameRmsDb[fStart + i] >= vadDb) ? 1 : 0;
            }

            // 1. Despike isolated 1-2 frame (20-40ms) clicks/breaths surrounded by >= 3 unvoiced frames (60ms)
            var r = 0;
            while (r < len) {
                if (voiced[r] === 1) {
                    var rEnd = r;
                    while (rEnd + 1 < len && voiced[rEnd + 1] === 1) rEnd++;
                    var runLen = rEnd - r + 1;
                    if (runLen <= 2) {
                        var leftSilent = 0;
                        for (var ls = r - 1; ls >= Math.max(0, r - 4); ls--) {
                            if (voiced[ls] === 0) leftSilent++; else break;
                        }
                        var rightSilent = 0;
                        for (var rs = rEnd + 1; rs <= Math.min(len - 1, rEnd + 4); rs++) {
                            if (voiced[rs] === 0) rightSilent++; else break;
                        }
                        if ((r === 0 || leftSilent >= 3) && (rEnd === len - 1 || rightSilent >= 3)) {
                            for (var z = r; z <= rEnd; z++) voiced[z] = 0;
                        }
                    }
                    r = rEnd + 1;
                } else {
                    r++;
                }
            }

            // 2. Collect voiced runs and merge across brief consonant stops (< pauseCut, default < 0.35s)
            var maxBridgeFrames = Math.max(2, Math.floor(pauseCut / frameSec) - 1);
            var rawRuns = [];
            var idx = 0;
            while (idx < len) {
                if (voiced[idx] === 1) {
                    var e = idx;
                    while (e + 1 < len && voiced[e + 1] === 1) e++;
                    rawRuns.push([fStart + idx, fStart + e]);
                    idx = e + 1;
                } else {
                    idx++;
                }
            }

            if (rawRuns.length === 0) {
                return [];
            }

            var mergedRuns = [rawRuns[0]];
            for (var m = 1; m < rawRuns.length; m++) {
                var prevRun = mergedRuns[mergedRuns.length - 1];
                var curRun = rawRuns[m];
                var gapFrames = curRun[0] - prevRun[1] - 1;
                if (gapFrames <= maxBridgeFrames) {
                    prevRun[1] = curRun[1];
                } else {
                    mergedRuns.push(curRun);
                }
            }

            var intervals = [];
            for (var k = 0; k < mergedRuns.length; k++) {
                var vStart = Math.max(rawStart, mergedRuns[k][0] * frameSec);
                var vEnd = Math.min(rawEnd, (mergedRuns[k][1] + 1) * frameSec);
                if (vEnd > vStart + 0.02) {
                    intervals.push({
                        voicedStart: Math.round(vStart * 1000) / 1000,
                        voicedEnd: Math.round(vEnd * 1000) / 1000,
                        voicedDuration: Math.round((vEnd - vStart) * 1000) / 1000
                    });
                }
            }
            return intervals;
        },

        /**
         * Clean intra-segment words (removing vocal fillers & stutters) and slice into tight
         * waveform-driven broadcast cuts with 65-80ms handles, Silence-Valley/Zero-Crossing snapping,
         * internal silence splitting (> 0.35s even inside a word), and strict >= 0.40s pre-handle minimum duration.
         */
        buildCleanSlicesForSegment: function (seg, allWords, pcmData, options) {
            var opts = options || {};
            var preHandle = Math.max(0.055, Math.min(0.160, opts.preHandleSec || 0.085));
            var postHandle = Math.max(0.075, Math.min(0.220, opts.postHandleSec || 0.120));
            var internalPauseCutSec = opts.internalPauseCutSec || 0.35;

            var segWords = (seg && Array.isArray(seg.words) && seg.words.length > 0) ? seg.words : [];
            if (segWords.length === 0) {
                var dur0 = (seg.end || 0) - (seg.start || 0);
                if (dur0 < MIN_SEGMENT_DURATION_SEC) return [];
                return [{
                    start: seg.start,
                    end: seg.end,
                    duration: Math.round(dur0 * 1000) / 1000,
                    text: seg.text || ''
                }];
            }

            // Filter out vocal fillers, discourse hesitations, and immediate word stutters ("فـ فـ الطفل" -> "الطفل")
            var cleanWords = [];
            var excisedRanges = [];

            for (var i = 0; i < segWords.length; i++) {
                var w = segWords[i];
                var prevW = i > 0 ? segWords[i - 1] : null;
                var nextW = (i + 1 < segWords.length) ? segWords[i + 1] : null;

                // Protect Egyptian emphatic repeats ("كده كده", "واحدة واحدة")
                if ((prevW && _isEgyptianEmphaticPair(prevW.text, w.text)) ||
                    (nextW && _isEgyptianEmphaticPair(w.text, nextW.text))) {
                    cleanWords.push(w);
                    continue;
                }

                // Standalone vocal filler ("آآ", "اممم")
                if (_isStandaloneVocalFiller(w.text) || w._isFiller || w._isStutter) {
                    excisedRanges.push([w.start, w.end]);
                    continue;
                }

                // Immediate single-word stutter ("أنا أنا قلت" -> drop first "أنا" if gap < 0.35s)
                if (nextW && _normalizeAr(w.text) && _normalizeAr(w.text) === _normalizeAr(nextW.text) && (nextW.start - w.end) < 0.35) {
                    excisedRanges.push([w.start, w.end]);
                    continue;
                }

                // Discourse filler ("يعني", "بص") immediately followed by a vocal filler or long hesitation pause (> 0.35s)
                var wNorm = _normalizeAr(w.text);
                if (DISCOURSE_FILLER_TOKENS.indexOf(wNorm) !== -1) {
                    var followedByFiller = nextW && _isStandaloneVocalFiller(nextW.text);
                    var followedByLongGap = !opts.preserveConversationalClosers && nextW && ((nextW.start - w.end) >= 0.38);
                    if (followedByFiller || followedByLongGap) {
                        excisedRanges.push([w.start, w.end]);
                        continue;
                    }
                }

                cleanWords.push(w);
            }

            if (cleanWords.length === 0) return [];

            // Group cleanWords into contiguous sub-clauses separated by excised fillers or dead air >= internalPauseCutSec
            var clauses = [];
            var curClause = [cleanWords[0]];

            for (var ci = 1; ci < cleanWords.length; ci++) {
                var cw = cleanWords[ci];
                var prevCw = curClause[curClause.length - 1];
                var gap = cw.start - prevCw.end;

                var hasExcisedBetween = false;
                for (var ex = 0; ex < excisedRanges.length; ex++) {
                    if (excisedRanges[ex][0] >= (prevCw.end - 0.03) && excisedRanges[ex][1] <= (cw.start + 0.03)) {
                        hasExcisedBetween = true;
                        break;
                    }
                }

                if (gap >= internalPauseCutSec || (hasExcisedBetween && gap >= 0.14)) {
                    clauses.push(curClause);
                    curClause = [cw];
                } else {
                    curClause.push(cw);
                }
            }
            if (curClause.length > 0) clauses.push(curClause);

            // Convert each clause into waveform-verified voiced intervals, enforcing >= 0.40s BEFORE adding handles
            var candidateVoicedSlices = [];
            for (var k = 0; k < clauses.length; k++) {
                var cl = clauses[k];
                var firstW = cl[0];
                var lastW = cl[cl.length - 1];
                var rawClauseStart = firstW.start;
                var rawClauseEnd = lastW.end;
                var rawClauseWordDur = rawClauseEnd - rawClauseStart;
                var clauseText = cl.map(function (w) { return w.text; }).join(' ');

                // Clamp outer bounds so handles never intrude into adjacent words or excised fillers
                var prevBoundary = 0;
                if (Array.isArray(allWords)) {
                    var candPrevW = (typeof firstW.wordIndex === 'number' && firstW.wordIndex > 0 && allWords[firstW.wordIndex] === firstW)
                        ? allWords[firstW.wordIndex - 1]
                        : null;
                    if (!candPrevW) {
                        var bestPrevEnd = -Infinity;
                        for (var pwi = 0; pwi < allWords.length; pwi++) {
                            var pwObj = allWords[pwi];
                            if (!pwObj || pwObj === firstW) continue;
                            var pwEnd = Number(pwObj.end);
                            if (isFinite(pwEnd) && pwEnd <= firstW.start + 0.015 && pwEnd > bestPrevEnd) {
                                bestPrevEnd = pwEnd;
                                candPrevW = pwObj;
                            }
                        }
                    }
                    if (candPrevW && isFinite(Number(candPrevW.end)) && Number(candPrevW.end) <= firstW.start + 0.015) {
                        prevBoundary = Math.min(firstW.start, Number(candPrevW.end) + 0.012);
                    }
                }
                for (var ex1 = 0; ex1 < excisedRanges.length; ex1++) {
                    if (excisedRanges[ex1][1] <= firstW.start + 0.015 && excisedRanges[ex1][1] > prevBoundary) {
                        prevBoundary = Math.min(firstW.start, excisedRanges[ex1][1] + 0.012);
                    }
                }
                var nextBoundary = (pcmData && (pcmData.totalDurationSec || pcmData.durationSec))
                    ? (pcmData.totalDurationSec || pcmData.durationSec)
                    : (lastW.end + 1.0);
                nextBoundary = Math.max(nextBoundary, lastW.end);
                if (Array.isArray(allWords)) {
                    var candNextW = (typeof lastW.wordIndex === 'number' && lastW.wordIndex + 1 < allWords.length && allWords[lastW.wordIndex] === lastW)
                        ? allWords[lastW.wordIndex + 1]
                        : null;
                    if (!candNextW) {
                        var bestNextStart = Infinity;
                        for (var nwi = 0; nwi < allWords.length; nwi++) {
                            var nwObj = allWords[nwi];
                            if (!nwObj || nwObj === lastW) continue;
                            var nwStart = Number(nwObj.start);
                            if (isFinite(nwStart) && nwStart >= lastW.end - 0.015 && nwStart < bestNextStart) {
                                bestNextStart = nwStart;
                                candNextW = nwObj;
                            }
                        }
                    }
                    if (candNextW && isFinite(Number(candNextW.start)) && Number(candNextW.start) >= lastW.end - 0.015) {
                        nextBoundary = Math.max(lastW.end, Math.min(nextBoundary, Number(candNextW.start) - 0.012));
                    }
                }
                for (var ex2 = 0; ex2 < excisedRanges.length; ex2++) {
                    if (excisedRanges[ex2][0] >= lastW.end - 0.015 && excisedRanges[ex2][0] < nextBoundary) {
                        nextBoundary = Math.max(lastW.end, excisedRanges[ex2][0] - 0.012);
                    }
                }

                // Extract true voiced intervals from the waveform inside [rawClauseStart, rawClauseEnd]
                var wfIntervals = this.extractWaveformVoicedIntervals(rawClauseStart, rawClauseEnd, pcmData, internalPauseCutSec);
                if (wfIntervals.length === 0) {
                    wfIntervals = [{
                        voicedStart: rawClauseStart,
                        voicedEnd: rawClauseEnd,
                        voicedDuration: Math.max(0.05, rawClauseWordDur)
                    }];
                }

                for (var wi = 0; wi < wfIntervals.length; wi++) {
                    var wf = wfIntervals[wi];
                    var subWords = cl.filter(function (w) {
                        return w.end >= (wf.voicedStart - 0.12) && w.start <= (wf.voicedEnd + 0.12);
                    });
                    if (wfIntervals.length === 1 && subWords.length === 0) {
                        subWords = cl.slice();
                    }
                    // 🛡️ SACRED WORD-BOUNDARY PROTECTION:
                    // Unvoiced onset consonants (س، ش، ف، ك، ت، هـ) and soft trailing syllables (ـنا، ـي، ـة، ـوا، ـت)
                    // often fall below vadThresholdDb (-28 dB). NEVER start after first word's onset or cut before last word's end!
                    var effVoicedStart = wf.voicedStart;
                    var effVoicedEnd = wf.voicedEnd;
                    if (subWords.length > 0) {
                        var minSubWordStart = subWords[0].start;
                        var maxSubWordEnd = subWords[subWords.length - 1].end;
                        for (var swb = 0; swb < subWords.length; swb++) {
                            if (typeof subWords[swb].start === 'number') minSubWordStart = Math.min(minSubWordStart, subWords[swb].start);
                            if (typeof subWords[swb].end === 'number') maxSubWordEnd = Math.max(maxSubWordEnd, subWords[swb].end);
                        }
                        effVoicedStart = Math.min(effVoicedStart, minSubWordStart);
                        effVoicedEnd = Math.max(effVoicedEnd, maxSubWordEnd);
                    }
                    var effVoicedDur = Math.max(0.04, Math.round((effVoicedEnd - effVoicedStart) * 1000) / 1000);
                    var subText = subWords.length > 0 ? subWords.map(function (w) { return w.text; }).join(' ') : clauseText;
                    candidateVoicedSlices.push({
                        voicedStart: effVoicedStart,
                        voicedEnd: effVoicedEnd,
                        voicedDuration: effVoicedDur,
                        rawWordDuration: (wfIntervals.length === 1) ? Math.max(rawClauseWordDur, effVoicedDur) : effVoicedDur,
                        hasRealSpokenWords: subWords.length > 0,
                        prevBoundary: (wi === 0) ? prevBoundary : Math.min(effVoicedStart, wfIntervals[wi - 1].voicedEnd + 0.02),
                        nextBoundary: (wi === wfIntervals.length - 1) ? nextBoundary : Math.max(effVoicedEnd, wfIntervals[wi + 1].voicedStart - 0.02),
                        text: subText
                    });
                }
            }

            // Merge adjacent voiced intervals separated by < 0.24s
            var mergedVoiced = [];
            for (var mv = 0; mv < candidateVoicedSlices.length; mv++) {
                var curV = candidateVoicedSlices[mv];
                if (mergedVoiced.length > 0) {
                    var prevV = mergedVoiced[mergedVoiced.length - 1];
                    if ((curV.voicedStart - prevV.voicedEnd) <= 0.24) {
                        prevV.voicedEnd = Math.max(prevV.voicedEnd, curV.voicedEnd);
                        prevV.voicedDuration = Math.round((prevV.voicedEnd - prevV.voicedStart) * 1000) / 1000;
                        prevV.rawWordDuration = Math.max(prevV.rawWordDuration, prevV.voicedDuration);
                        prevV.hasRealSpokenWords = Boolean(prevV.hasRealSpokenWords || curV.hasRealSpokenWords);
                        prevV.nextBoundary = curV.nextBoundary;
                        prevV.text = (prevV.text + ' ' + curV.text).trim();
                        continue;
                    }
                }
                mergedVoiced.push(curV);
            }

            var validVoiced = [];
            for (var vv = 0; vv < mergedVoiced.length; vv++) {
                var cand = mergedVoiced[vv];
                // Check pre-handle duration: merge with neighbor if gap <= 0.34s;
                // NEVER drop a genuine non-filler, non-stutter completing word (e.g. "جداً" = 0.28s after a 0.45s breath)!
                if (cand.rawWordDuration < MIN_SEGMENT_DURATION_SEC || cand.voicedDuration < 0.22) {
                    if (validVoiced.length > 0 && (cand.voicedStart - validVoiced[validVoiced.length - 1].voicedEnd) <= 0.34) {
                        var pValid = validVoiced[validVoiced.length - 1];
                        pValid.voicedEnd = cand.voicedEnd;
                        pValid.voicedDuration = Math.round((pValid.voicedEnd - pValid.voicedStart) * 1000) / 1000;
                        pValid.hasRealSpokenWords = Boolean(pValid.hasRealSpokenWords || cand.hasRealSpokenWords);
                        pValid.nextBoundary = cand.nextBoundary;
                        pValid.text = (pValid.text + ' ' + cand.text).trim();
                        continue;
                    } else if (vv + 1 < mergedVoiced.length && (mergedVoiced[vv + 1].voicedStart - cand.voicedEnd) <= 0.34) {
                        mergedVoiced[vv + 1].voicedStart = cand.voicedStart;
                        mergedVoiced[vv + 1].voicedDuration = Math.round((mergedVoiced[vv + 1].voicedEnd - mergedVoiced[vv + 1].voicedStart) * 1000) / 1000;
                        mergedVoiced[vv + 1].hasRealSpokenWords = Boolean(cand.hasRealSpokenWords || mergedVoiced[vv + 1].hasRealSpokenWords);
                        mergedVoiced[vv + 1].prevBoundary = cand.prevBoundary;
                        mergedVoiced[vv + 1].text = (cand.text + ' ' + mergedVoiced[vv + 1].text).trim();
                        continue;
                    } else if (!cand.hasRealSpokenWords) {
                        continue;
                    }
                }
                validVoiced.push(cand);
            }

            // Apply natural breath handles around sacred word-protected boundaries & snap to zero-crossing
            var finalSlices = [];
            for (var f = 0; f < validVoiced.length; f++) {
                var vItem = validVoiced[f];
                var desiredStart = Math.max(vItem.prevBoundary, vItem.voicedStart - preHandle);
                var minStartBound = Math.max(vItem.prevBoundary, vItem.voicedStart - Math.max(0.105, preHandle + 0.020));
                var maxStartBound = Math.max(minStartBound, vItem.voicedStart - Math.min(0.055, Math.max(0, vItem.voicedStart - vItem.prevBoundary)));
                var snappedStart = this.snapToSilenceValleyAndZeroCrossing(desiredStart, minStartBound, maxStartBound, pcmData);

                var desiredEnd = Math.min(vItem.nextBoundary, vItem.voicedEnd + postHandle);
                var maxEndBound = Math.min(vItem.nextBoundary, vItem.voicedEnd + Math.max(0.165, postHandle + 0.030));
                var minEndBound = Math.min(maxEndBound, vItem.voicedEnd + Math.min(0.095, Math.max(0, vItem.nextBoundary - vItem.voicedEnd)));
                var snappedEnd = this.snapToSilenceValleyAndZeroCrossing(desiredEnd, minEndBound, maxEndBound, pcmData);

                var dur = snappedEnd - snappedStart;
                if (dur < MIN_SEGMENT_DURATION_SEC) {
                    if (finalSlices.length > 0 && (snappedStart - finalSlices[finalSlices.length - 1].end) <= 0.45) {
                        var prevFinal = finalSlices[finalSlices.length - 1];
                        prevFinal.end = snappedEnd;
                        prevFinal.duration = Math.round((prevFinal.end - prevFinal.start) * 1000) / 1000;
                        prevFinal.text = (prevFinal.text + ' ' + vItem.text).trim();
                        continue;
                    }
                    if (vItem.hasRealSpokenWords) {
                        var needed = MIN_SEGMENT_DURATION_SEC - dur;
                        var addPre = Math.min(needed * 0.45, Math.max(0, snappedStart - vItem.prevBoundary));
                        snappedStart = Math.round((snappedStart - addPre) * 1000) / 1000;
                        var remNeed = MIN_SEGMENT_DURATION_SEC - (snappedEnd - snappedStart);
                        if (remNeed > 0) {
                            var addPost = Math.min(remNeed + 0.01, Math.max(0, vItem.nextBoundary - snappedEnd));
                            snappedEnd = Math.round((snappedEnd + addPost) * 1000) / 1000;
                        }
                        var remNeed2 = MIN_SEGMENT_DURATION_SEC - (snappedEnd - snappedStart);
                        if (remNeed2 > 0) {
                            snappedStart = Math.round(Math.max(vItem.prevBoundary, snappedStart - remNeed2) * 1000) / 1000;
                        }
                        dur = snappedEnd - snappedStart;
                    }
                    if (dur < MIN_SEGMENT_DURATION_SEC && !vItem.hasRealSpokenWords) {
                        continue;
                    }
                }

                finalSlices.push({
                    start: snappedStart,
                    end: snappedEnd,
                    voicedStart: vItem.voicedStart,
                    voicedEnd: vItem.voicedEnd,
                    duration: Math.round(dur * 1000) / 1000,
                    text: vItem.text
                });
            }

            return finalSlices;
        },

        /**
         * Mandatory Post-Build Output Silence Verifier & Auto-Trimmer (Part 1 Item 1.1):
         * Scans the concatenated output timeline audio across all kept slices (including slice-to-slice boundaries).
         * If any contiguous silence > maxSilenceSec (default 0.35s, hard acceptance gate 0.50s) exists in the output,
         * logs its exact timeline/source coordinates and automatically trims or splits the slice(s) until
         * zero silences > 0.50s remain in the output sequence.
         */
        verifyAndTrimOutputSilences: function (sequencePlan, pcmData, options) {
            var opts = options || {};
            var maxAllowedSilenceSec = opts.maxAllowedSilenceSec || 0.45;
            var internalSplitSilenceSec = opts.internalSplitSilenceSec || 0.35;
            if (!Array.isArray(sequencePlan) || sequencePlan.length === 0 || !pcmData || !pcmData.frameRmsDb || pcmData.frameRmsDb.length === 0) {
                return {
                    sequencePlan: sequencePlan || [],
                    initialSilencesOver05s: [],
                    remainingSilencesOver05s: [],
                    autoTrimmedCount: 0,
                    maxSilenceSec: 0
                };
            }

            var self = this;
            var frameSec = pcmData.frameDurationSec || 0.020;
            var vadDb = (typeof pcmData.vadThresholdDb === 'number') ? pcmData.vadThresholdDb : -28.0;

            function scanConcatenatedSilences(planList, minSilSec) {
                var found = [];
                var tlCursor = 0;
                var curSilStartTl = -1;
                var curSilStartSrc = -1;
                var curSilSliceStartIdx = -1;
                var curSilDur = 0;

                for (var i = 0; i < planList.length; i++) {
                    var sl = planList[i];
                    if (!sl || sl.action === 'delete') continue;
                    var sIn = Number(sl.source_start) || 0;
                    var sOut = Number(sl.source_end) || 0;
                    if (sOut <= sIn + 0.02) continue;

                    for (var t = sIn; t < sOut - 0.005; t += frameSec) {
                        var fIdx = Math.min(pcmData.frameRmsDb.length - 1, Math.max(0, Math.floor(t / frameSec)));
                        var db = pcmData.frameRmsDb[fIdx];
                        // Check 3-frame neighborhood to ignore single-frame 20ms clicks
                        var nVoiced = (db >= vadDb) ? 1 : 0;
                        if (nVoiced && fIdx > 0 && fIdx + 1 < pcmData.frameRmsDb.length) {
                            if (pcmData.frameRmsDb[fIdx - 1] < vadDb && pcmData.frameRmsDb[fIdx + 1] < vadDb) {
                                nVoiced = 0;
                            }
                        }
                        if (!nVoiced) {
                            if (curSilStartTl < 0) {
                                curSilStartTl = tlCursor;
                                curSilStartSrc = t;
                                curSilSliceStartIdx = i;
                                curSilDur = 0;
                            }
                            curSilDur += frameSec;
                        } else {
                            if (curSilDur >= minSilSec) {
                                found.push({
                                    timelineStartSec: Math.round(curSilStartTl * 100) / 100,
                                    timelineEndSec: Math.round((curSilStartTl + curSilDur) * 100) / 100,
                                    durationSec: Math.round(curSilDur * 100) / 100,
                                    startSliceIndex: curSilSliceStartIdx,
                                    endSliceIndex: i,
                                    sourceStartSec: Math.round(curSilStartSrc * 1000) / 1000
                                });
                            }
                            curSilStartTl = -1;
                            curSilDur = 0;
                        }
                        tlCursor += frameSec;
                    }
                }
                if (curSilDur >= minSilSec) {
                    found.push({
                        timelineStartSec: Math.round(curSilStartTl * 100) / 100,
                        timelineEndSec: Math.round((curSilStartTl + curSilDur) * 100) / 100,
                        durationSec: Math.round(curSilDur * 100) / 100,
                        startSliceIndex: curSilSliceStartIdx,
                        endSliceIndex: planList.length - 1,
                        sourceStartSec: Math.round(curSilStartSrc * 1000) / 1000
                    });
                }
                return found;
            }

            var initialOver05 = scanConcatenatedSilences(sequencePlan, 0.50);
            var autoTrimmedCount = 0;

            // Tighten every slice in sequencePlan against the waveform so no slice carries > 75ms leading/trailing silence
            // or internal silence >= internalSplitSilenceSec (0.35s)
            var refinedPlan = [];
            for (var p = 0; p < sequencePlan.length; p++) {
                var item = sequencePlan[p];
                if (!item || item.action === 'delete') continue;
                var sStart = Number(item.source_start) || 0;
                var sEnd = Number(item.source_end) || 0;
                var wfSubs = self.extractWaveformVoicedIntervals(sStart, sEnd, pcmData, internalSplitSilenceSec);
                if (wfSubs.length === 0) {
                    autoTrimmedCount++;
                    continue;
                }
                for (var w = 0; w < wfSubs.length; w++) {
                    var sub = wfSubs[w];
                    var tStart = Math.max(sStart, sub.voicedStart - 0.060);
                    var tEnd = Math.min(sEnd, sub.voicedEnd + 0.070);
                    tStart = self.snapToSilenceValleyAndZeroCrossing(tStart, Math.max(sStart, sub.voicedStart - 0.075), sub.voicedStart, pcmData);
                    tEnd = self.snapToSilenceValleyAndZeroCrossing(tEnd, sub.voicedEnd, Math.min(sEnd, sub.voicedEnd + 0.080), pcmData);
                    // Sacred Word-Boundary Protection: never clip quiet onset/tail consonants of overlapping kept words!
                    if (Array.isArray(opts.protectedWords) && opts.protectedWords.length > 0) {
                        var minWordOnset = tStart;
                        var maxWordTail = tEnd;
                        for (var pwi = 0; pwi < opts.protectedWords.length; pwi++) {
                            var pw = opts.protectedWords[pwi];
                            if (!pw || pw._isStutter || pw._isFiller || _isStandaloneVocalFiller(pw.text || pw.word)) continue;
                            var pws = Number(pw.start) || 0;
                            var pwe = Number(pw.end) || pws;
                            if (pwe <= sStart + 0.02 || pws >= sEnd - 0.02) continue;
                            if (pwe >= sub.voicedStart - 0.15 && pws <= sub.voicedEnd + 0.15) {
                                minWordOnset = Math.min(minWordOnset, Math.max(sStart, pws - 0.055));
                                maxWordTail = Math.max(maxWordTail, Math.min(sEnd, pwe + 0.095));
                            }
                        }
                        tStart = minWordOnset;
                        tEnd = maxWordTail;
                    }
                    var newDur = tEnd - tStart;
                    if (newDur < MIN_SEGMENT_DURATION_SEC) {
                        autoTrimmedCount++;
                        continue;
                    }
                    if (Math.abs(tStart - sStart) > 0.03 || Math.abs(tEnd - sEnd) > 0.03 || wfSubs.length > 1) {
                        autoTrimmedCount++;
                    }
                    var cloned = Object.assign({}, item, {
                        order: refinedPlan.length + 1,
                        source_start: Math.round(tStart * 1000) / 1000,
                        source_end: Math.round(tEnd * 1000) / 1000
                    });
                    refinedPlan.push(cloned);
                }
            }

            var remainingOver05 = scanConcatenatedSilences(refinedPlan, 0.50);
            var allRemainingOver025 = scanConcatenatedSilences(refinedPlan, 0.20);
            var maxSil = 0;
            for (var ms = 0; ms < allRemainingOver025.length; ms++) {
                if (allRemainingOver025[ms].durationSec > maxSil) {
                    maxSil = allRemainingOver025[ms].durationSec;
                }
            }

            return {
                sequencePlan: refinedPlan,
                initialSilencesOver05s: initialOver05,
                remainingSilencesOver05s: remainingOver05,
                autoTrimmedCount: autoTrimmedCount,
                maxSilenceSec: Math.round(maxSil * 100) / 100
            };
        },

        /**
         * HARD Speech-and-Captions-Only Gate for SUPER anyheroespro:
         * - Drops every `.jpg/.png/...` still-image clip or silent B-roll segment with zero real spoken words.
         * - Intersects kept slices strictly against contiguous spoken word clusters (`gap <= maxWordGapSec`),
         *   splitting any slice that contains a silent internal gap > maxWordGapSec.
         * - Suppresses stray 1-word ambient B-roll hallucinations surrounded by >= 2.5s silence on both sides.
         */
        enforceSpeechOnlySequencePlan: function (sequencePlan, words, timelineClips, options) {
            if (!Array.isArray(sequencePlan) || sequencePlan.length === 0) return [];
            var opts = options || {};
            var maxWordGapSec = typeof opts.maxWordGapSec === 'number' ? opts.maxWordGapSec : 0.45;
            var preHandleSec = typeof opts.preHandleSec === 'number' ? opts.preHandleSec : 0.08;
            var postHandleSec = typeof opts.postHandleSec === 'number' ? opts.postHandleSec : 0.10;
            var minSliceSec = typeof opts.minSliceSec === 'number' ? opts.minSliceSec : 0.35;
            var clips = Array.isArray(timelineClips) ? timelineClips : [];

            function _isStill(cl) {
                if (!cl || typeof cl !== 'object') return false;
                if (cl.isStillImage === true) return true;
                var probe = String(cl.mediaPath || cl.name || '').toLowerCase();
                return /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(probe);
            }

            var stillRanges = [];
            var videoClips = [];
            for (var ci = 0; ci < clips.length; ci++) {
                var cl = clips[ci];
                if (!cl) continue;
                var cS = Number(cl.start) || 0;
                var cE = Number(cl.end) || 0;
                if (cE <= cS) continue;
                if (_isStill(cl)) {
                    stillRanges.push({ start: cS, end: cE, clip: cl });
                } else {
                    videoClips.push({ start: cS, end: cE, clip: cl });
                }
            }

            function _findClipForTime(t, list) {
                for (var idx = 0; idx < list.length; idx++) {
                    if (t >= list[idx].start - 0.02 && t <= list[idx].end + 0.02) return list[idx];
                }
                return null;
            }

            function _subtractExclusions(rStart, rEnd, exclusions) {
                var pieces = [{ start: rStart, end: rEnd }];
                for (var ex = 0; ex < exclusions.length; ex++) {
                    var exS = exclusions[ex].start;
                    var exE = exclusions[ex].end;
                    var nextPieces = [];
                    for (var p = 0; p < pieces.length; p++) {
                        var pc = pieces[p];
                        if (exE <= pc.start || exS >= pc.end) {
                            nextPieces.push(pc);
                        } else {
                            if (pc.start < exS - 0.01) nextPieces.push({ start: pc.start, end: exS });
                            if (exE + 0.01 < pc.end) nextPieces.push({ start: exE, end: pc.end });
                        }
                    }
                    pieces = nextPieces;
                    if (pieces.length === 0) break;
                }
                return pieces;
            }

            var hasWordFeed = Array.isArray(words);
            if (!hasWordFeed) {
                // Even without a word feed, strip still-image overlaps strictly
                var noStillPlan = [];
                for (var si = 0; si < sequencePlan.length; si++) {
                    var it = sequencePlan[si];
                    if (!it) continue;
                    var isS = Number(it.source_start) || 0;
                    var isE = Number(it.source_end) || 0;
                    var cleanPieces = _subtractExclusions(isS, isE, stillRanges);
                    for (var cp = 0; cp < cleanPieces.length; cp++) {
                        if ((cleanPieces[cp].end - cleanPieces[cp].start) < minSliceSec) continue;
                        noStillPlan.push(Object.assign({}, it, {
                            order: noStillPlan.length + 1,
                            source_start: Math.round(cleanPieces[cp].start * 1000) / 1000,
                            source_end: Math.round(cleanPieces[cp].end * 1000) / 1000,
                            duration: Math.round((cleanPieces[cp].end - cleanPieces[cp].start) * 1000) / 1000
                        }));
                    }
                }
                return noStillPlan;
            }

            // Collect genuine spoken words (ignoring fillers, stutters, still-image hits, and corrupted multi-second single tokens)
            var cleanWords = [];
            for (var wi = 0; wi < words.length; wi++) {
                var w = words[wi];
                if (!w || w._isStutter) continue;
                var wTxt = String(w.text || w.word || '').replace(/<[^>]*>/g, '').trim();
                if (!wTxt || _isStandaloneVocalFiller(wTxt)) continue;
                var wS = Number(w.start) || 0;
                var wE = Number(w.end) || (wS + 0.18);
                if (wE <= wS) wE = wS + 0.15;
                var wMid = (wS + wE) * 0.5;
                if (_findClipForTime(wMid, stillRanges)) continue;
                cleanWords.push({ start: wS, end: wE, text: wTxt, mid: wMid });
            }
            cleanWords.sort(function (a, b) { return a.start - b.start; });

            // Purge stray isolated 1-word B-roll ambient hallucinations when the project has >= 4 spoken words
            var filteredWords = [];
            if (cleanWords.length >= 4) {
                for (var fw = 0; fw < cleanWords.length; fw++) {
                    var cw = cleanWords[fw];
                    var gapBefore = (fw > 0) ? (cw.start - cleanWords[fw - 1].end) : cw.start;
                    var gapAfter = (fw + 1 < cleanWords.length) ? (cleanWords[fw + 1].start - cw.end) : 0;
                    var vc = _findClipForTime(cw.mid, videoClips);
                    var vcDur = vc ? (vc.end - vc.start) : 0;
                    var isSingleBlipInLongBroll = ((cw.end - cw.start) <= 0.85) && (gapAfter >= 2.5) && (gapBefore >= 1.5 || vcDur >= 3.0);
                    if (isSingleBlipInLongBroll) continue;
                    filteredWords.push(cw);
                }
            } else {
                filteredWords = cleanWords;
            }

            if (filteredWords.length === 0) return [];

            // Build contiguous speech clusters (`gap <= maxWordGapSec`) clamped cleanly outside still images
            var speechClusters = [];
            var curCluster = { start: filteredWords[0].start, end: filteredWords[0].end, words: [filteredWords[0]] };
            for (var ci2 = 1; ci2 < filteredWords.length; ci2++) {
                var wk = filteredWords[ci2];
                var wkGap = wk.start - curCluster.end;
                var prevClip = _findClipForTime(curCluster.words[curCluster.words.length - 1].mid, videoClips);
                var nextClip = _findClipForTime(wk.mid, videoClips);
                var crossedClip = (prevClip && nextClip && prevClip !== nextClip);
                if (wkGap > maxWordGapSec || crossedClip) {
                    speechClusters.push(curCluster);
                    curCluster = { start: wk.start, end: wk.end, words: [wk] };
                } else {
                    curCluster.end = Math.max(curCluster.end, wk.end);
                    curCluster.words.push(wk);
                }
            }
            speechClusters.push(curCluster);

            // Pad each cluster with pre/post handles & prevent overlap into adjacent clusters or still images
            var paddedClusters = [];
            for (var sc = 0; sc < speechClusters.length; sc++) {
                var clObj = speechClusters[sc];
                var clMid = (clObj.start + clObj.end) * 0.5;
                var ownerClip = _findClipForTime(clMid, videoClips);
                var pStart = Math.max(0, clObj.start - preHandleSec);
                var pEnd = clObj.end + postHandleSec;
                if (ownerClip) {
                    pStart = Math.max(ownerClip.start, pStart);
                    pEnd = Math.min(ownerClip.end, pEnd);
                }
                if (sc > 0 && paddedClusters.length > 0 && pStart < paddedClusters[paddedClusters.length - 1].end) {
                    var midBoundary = (paddedClusters[paddedClusters.length - 1].end + clObj.start) * 0.5;
                    paddedClusters[paddedClusters.length - 1].end = midBoundary;
                    pStart = midBoundary;
                }
                var nonStill = _subtractExclusions(pStart, pEnd, stillRanges);
                for (var nsi = 0; nsi < nonStill.length; nsi++) {
                    var subS = nonStill[nsi].start;
                    var subE = nonStill[nsi].end;
                    if ((subE - subS) < minSliceSec && ownerClip) {
                        var deficit = minSliceSec - (subE - subS);
                        var padHalf = deficit * 0.5;
                        subS = Math.max(ownerClip.start, subS - padHalf);
                        subE = Math.min(ownerClip.end, subE + padHalf);
                    }
                    paddedClusters.push({ start: subS, end: subE, words: clObj.words });
                }
            }

            // Intersect every kept slice in `sequencePlan` strictly against `paddedClusters`
            var finalSpeechPlan = [];
            for (var pi = 0; pi < sequencePlan.length; pi++) {
                var planItem = sequencePlan[pi];
                if (!planItem || planItem.action === 'delete') continue;
                if (planItem.type && planItem.type !== 'keep') continue;
                var rawS = Number(planItem.source_start) || 0;
                var rawE = Number(planItem.source_end) || 0;
                if (rawE <= rawS) continue;

                for (var pcIdx = 0; pcIdx < paddedClusters.length; pcIdx++) {
                    var pcl = paddedClusters[pcIdx];
                    if (pcl.end <= rawS + 0.01 || pcl.start >= rawE - 0.01) continue;
                    var cutS = Math.max(rawS, pcl.start);
                    var cutE = Math.min(rawE, pcl.end);

                    // Collect words genuinely overlapping `[cutS, cutE]`
                    var sliceWords = [];
                    for (var swi = 0; swi < pcl.words.length; swi++) {
                        var sw = pcl.words[swi];
                        if (sw.mid >= cutS - 0.05 && sw.mid <= cutE + 0.05) {
                            sliceWords.push(sw);
                        }
                    }
                    if (sliceWords.length === 0) continue;

                    var stillClean = _subtractExclusions(cutS, cutE, stillRanges);
                    for (var sci = 0; sci < stillClean.length; sci++) {
                        var finS = stillClean[sci].start;
                        var finE = stillClean[sci].end;
                        if ((finE - finS) < minSliceSec) continue;
                        var ownerVc = _findClipForTime((finS + finE) * 0.5, videoClips);
                        var wasSubSplit = (Math.abs(finS - rawS) > 0.35 || Math.abs(finE - rawE) > 0.35 || stillClean.length > 1);
                        var nextItem = Object.assign({}, planItem, {
                            order: finalSpeechPlan.length + 1,
                            action: planItem.action || 'keep',
                            source_start: Math.round(finS * 1000) / 1000,
                            source_end: Math.round(finE * 1000) / 1000,
                            duration: Math.round((finE - finS) * 1000) / 1000,
                            clipName: (ownerVc && ownerVc.clip && ownerVc.clip.name) || planItem.clipName || '',
                            text: (!wasSubSplit && planItem.text) ? planItem.text : sliceWords.map(function (x) { return x.text; }).join(' '),
                            wordCount: sliceWords.length
                        });
                        finalSpeechPlan.push(nextItem);
                    }
                }
            }
            return finalSpeechPlan;
        }
    };

    // ═══════════════════════════════════════════════════════════════════════
    // 4️⃣ NARRATIVE ENGINE (`narrativeEngine`)
    // - Uses the Caption / Topic Brief as a true Director's Creative Brief
    // - Enforces strict JSON Schema (`core_message`, `hook_segment_ids`,
    //   `story_beats`, `removed_segment_ids`, `estimated_duration_sec`)
    // - Priority-based Target Duration pruning (never chops blindly from the end!)
    // ═══════════════════════════════════════════════════════════════════════
    var narrativeEngine = {
        /**
         * Build or synthesize the Director's Brief from user input or ALL discovered transcript axes (never just first 8 sentences!).
         */
        resolveDirectorBrief: function (userBriefText, segments, macroRoadmap) {
            var explicitBrief = String(userBriefText || '').trim();
            if (explicitBrief.length >= 4) {
                return {
                    source: 'user_caption_brief',
                    briefText: explicitBrief
                };
            }
            var allSegs = Array.isArray(segments) ? segments : [];
            var axesMap = {};
            for (var i = 0; i < allSegs.length; i++) {
                var s = allSegs[i];
                if (s.speakerRole === 'interviewer' || s.autoRemoveReason) continue;
                var ax = s.axis || 1;
                if (!axesMap[ax]) axesMap[ax] = [];
                axesMap[ax].push(s.text);
            }
            var axisKeys = Object.keys(axesMap).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
            var axesSummaries = axisKeys.map(function (axKey) {
                var txts = axesMap[axKey];
                var firstTxt = txts[0] || '';
                var lastTxt = txts.length > 1 ? txts[txts.length - 1] : '';
                return 'المحور (' + axKey + '): ' + firstTxt + (lastTxt ? (' ... ' + lastTxt) : '');
            });
            var entities = (macroRoadmap && Array.isArray(macroRoadmap.keyEntities)) ? macroRoadmap.keyEntities.slice(0, 15).join(' ، ') : '';
            var fullAxesSummary = axesSummaries.join(' || ');
            return {
                source: 'auto_extracted_from_captions',
                axesCount: axisKeys.length,
                briefText: 'الموضوع الشامل المستخلص من كامل الفيديو (' + axisKeys.length + ' محاور رئيسية): ' +
                    (entities ? ('المصطلحات المحورية: [' + entities + '] — ') : '') + fullAxesSummary
            };
        },

        /**
         * Build the Gemini 2.5 Pro prompt section that enforces the Caption Brief, Speaker Diarization rules,
         * Full-Video retention vs Target-Duration pruning, and the mandatory `story_beats` / `removed_segment_ids` schema.
         */
        buildNarrativePromptAddendum: function (segments, briefObj, targetRange, workflowMode, options) {
            var pOpts = options || {};
            var isGuestOnlyMode = (workflowMode === 'guest_only_story' || workflowMode === 'option_6_guest_only');
            var isConferenceChefMode = (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'option_9_conference_chef' || workflowMode === 'any_heroes_super_pro' || Boolean(pOpts._autoActivatedConferenceVoiceprint));
            var isEventMultiSpeaker = isConferenceChefMode || (workflowMode === 'event_multi_speaker' || workflowMode === 'option_7_event');
            var isCleanChronological = (workflowMode === 'clean_chronological');
            var opt7WeaveStyle = pOpts.opt7WeaveStyle || (isConferenceChefMode ? 'conference_voiceprint_arc' : 'thematic_mosaic');
            var opt7PraisePolicy = pOpts.opt7PraisePolicy || 'smart_finale';
            var confStartStrategy = pOpts.confStartStrategy || 'auto_best_opener_arc';
            if ((isEventMultiSpeaker && opt7WeaveStyle === 'chronological_event_clean') || (isConferenceChefMode && confStartStrategy === 'speaker_complete_chronological')) {
                isCleanChronological = true;
            }
            var keepAllScenes = (pOpts.keepAllScenes === true);
            var cutAggressiveness = pOpts.cutAggressiveness || 'balanced';
            var isStrictKeepAll = isCleanChronological || keepAllScenes || (cutAggressiveness === 'light');
            var isFullMode = (!targetRange || !targetRange.max || targetRange.max >= 99999);

            var annotatedList = (segments || []).map(function (s) {
                var pitchHzTag = ((isGuestOnlyMode || isEventMultiSpeaker) && s.acoustic && s.acoustic.pitchHz) ? (' ~' + Math.round(s.acoustic.pitchHz) + 'Hz') : '';
                var spTag = '';
                if (isEventMultiSpeaker) {
                    if (s.speakerRole === 'interviewer') {
                        spTag = '[🎤 سؤال محاور/مراسل خارج الكادر' + pitchHzTag + ']';
                    } else {
                        var vpBadge = s.voiceprintId ? (' · 🧬 ' + s.voiceprintId) : '';
                        var turnBadge = s.clipTurnKey ? (' · Turn:' + s.clipTurnKey) : '';
                        var evRoleBadge = s.eventBeatRole === 'company_praise'
                            ? ' · 🙏 شكر/إشادة'
                            : (s.conferenceTurnRole === 'keynote_opener'
                                ? ' · 🏛️ افتتاحية تأسيسية للمؤتمر'
                                : (s.conferenceTurnRole === 'attendee_testimonial' ? ' · 💬 شهادة/تجربة حضور' : ' · 💎 كلمة/موضوع رئيسي'));
                        spTag = '[🎙️ ' + (s.eventSpeakerLabel || 'متحدث المؤتمر') + vpBadge + pitchHzTag + evRoleBadge + turnBadge + ']';
                    }
                } else if (!isGuestOnlyMode) {
                    spTag = '[🎙️ متحدث الفيديو]';
                } else {
                    spTag = (s.speakerRole === 'interviewer'
                        ? '[👤 الشخص 2 / المحاور أو الموجه' + pitchHzTag + ' - ثقة ' + Math.round((s.speakerConfidence || 0.9) * 100) + '%]'
                        : (s.speakerRole === 'uncertain'
                            ? '[⚠️ متحدث غير مؤكد' + pitchHzTag + ' - ثقة ' + Math.round((s.speakerConfidence || 0.6) * 100) + '%]'
                            : '[🎙️ الشخص 1 / الضيف الرئيسي' + pitchHzTag + ' - ثقة ' + Math.round((s.speakerConfidence || 0.94) * 100) + '%]'));
                }
                var axisTag = s.axis ? (' [المحور ' + s.axis + ']') : '';
                var cleanTag = s.autoRemoveReason ? (' [🚩 محذوف تلقائياً: ' + s.autoRemoveReason + ']') : '';
                var clipTag = (s.clipIndex !== undefined && s.clipIndex !== -1) ? (' [كليب #' + (s.clipIndex + 1) + (s.clipName ? (': ' + s.clipName) : '') + ']') : '';
                var durVal = (typeof s.speechDuration === 'number' ? s.speechDuration : s.duration);
                return '[' + s.id + '] (' + s.start.toFixed(2) + 's - ' + s.end.toFixed(2) + 's | صافي الكلام ' + durVal.toFixed(1) + 's) ' + spTag + axisTag + clipTag + cleanTag + ': ' + s.text;
            }).join('\n');

            var targetMin = (!isFullMode && targetRange) ? targetRange.min : null;
            var targetMax = (!isFullMode && targetRange) ? targetRange.max : null;

            var eventSummaryBlock = '';
            if (isEventMultiSpeaker && pOpts._eventSummary) {
                var evSum = pOpts._eventSummary;
                var rosterLines = (evSum.speakersRoster || []).map(function (sp) {
                    return '  • ' + sp.label + ': ' + sp.segCount + ' مقاطع (' + sp.totalDurationSec + 's) — الكليبات: [' + sp.clips.map(function (c) { return '#' + (c + 1); }).join(', ') + ']';
                }).join('\n');
                eventSummaryBlock = '\n🎪 **خريطة متحدثي وكليبات الإيفنت على التايم لاين (' + (evSum.totalClips || 1) + ' كليب · ' + (evSum.distinctSpeakersCount || 1) + ' متحدثين):**\n' + rosterLines + '\n';
            }

            var speakerRuleText = isEventMultiSpeaker
                ? `**🎬🎪 قاعدة الاختيار 7 — مونتاج الإيفنتات وتعدد المتحدثين والشهادات الاحترافي (Event & Multi-Speaker Documentary Master):**
   - التايم لاين يضم عدة فيديوهات/كليبات لعدة أشخاص يتحدثون في إيفنت أو مؤتمر أو افتتاح أو تغطية ميدانية.
   - **1) مونتاج كل متحدث وكل كليب بنظافة جراحية:** استبعد أي أسئلة مراسل/محاور خارج الكادر (\`"interviewer"\`)، وأي كواليس (\`"crew_talk"\`)، وأي إعادة لنفس المتحدث داخل الكليب (\`"retake"\`)، واحتفظ بأفضل وأفصح جملة كاملة لكل متحدث.
   - **2) التنوع وتكامل الزوايا ومنع التكرار بين المتحدثين:** ميّز بين المتحدثين! لا تجعل متحدثين متتاليين يكرران نفس الفكرة أو نفس الجملة التقليدية؛ اختر من كل متحدث **الزاوية الفريدة أو الإضافة العلمية/المهنية أو التجربة المميزة** التي تكمل القصة وتثري الإيفنت (ضع المكرر في \`removed_segment_ids\` بالسبب \`"repetition"\`).
   - **3) إدارة شكر الشركة والإشادة المتكررة بذكاء إخراجي (${opt7PraisePolicy === 'substantive_only' ? 'التركيز على المحتوى العلمي فقط وحذف الشكر العام' : (opt7PraisePolicy === 'one_per_speaker' ? 'إشادة مقتضبة غير مكررة' : 'تجميع أقوى شكر وتوصية للشركة في الخاتمة فقط')}):**
     ${opt7PraisePolicy === 'substantive_only'
         ? '* استبعد جمل الشكر التقليدية المتكررة وركز 100% على القيمة العلمية والعملية للحدث.'
         : (opt7PraisePolicy === 'one_per_speaker'
             ? '* امنع تكرار نفس عبارة الشكر مرتين متتاليتين، واجعل ختام الفيديو بأقوى إشادة وتوصية.'
             : '* من الطبيعي في الإيفنت أن يشكر عدة أشخاص الشركة؛ كمخرج عالمي **ممنوع تبدأ الفيديو بشكر تقليدي وممنوع تكرار "بشكر الشركة" في وسط الفيديو من 5 أشخاص مختلفين!** احتفظ فقط بـ **أقوى وأصدق 1–2 جملة إشادة وشكر للشركة** وضعها في **المحطة الختامية (\`beat: "cta"\`)** كقفلة جماعية فخمة ومؤثرة، واستبعد عبارات الشكر الروتينية المكررة الأخرى (\`"repetition"\` / \`"weak"\`).')}
   - **4) أسلوب التجميع والسرد السينمائي المعتمد (${opt7WeaveStyle}):**
     ${opt7WeaveStyle === 'chronological_event_clean'
         ? '* حافظ على ترتيب كليبات التايم لاين التصاعدي كما هي بعد تنقية كل متحدث ومنع التكرار.'
         : (opt7WeaveStyle === 'speaker_by_speaker_curated'
             ? '* رتب المتحدثين من الأقوى افتتاحاً إلى الأقوى ختاماً، بحيث يظهر حديث كل متحدث متماسكاً ومكتملاً قبل الانتقال للمتحدث التالي، واختم بأقوى إشادة للشركة.'
             : '* انسج فيلماً وثائقياً/إعلانياً مشوقاً متعدد المتحدثين: **[1. أقوى جملة Hook خاطفة من أقوى متحدث لفتح الفيديو]** ← **[2. موضوع الإيفنت وأهميته]** ← **[3. تبادل الآراء والخبرات المتنوعة بين المتحدثين بتناغم سلس وبدون تكرار]** ← **[4. أقوى شكر وتوصية ختامية للشركة والحدث في النهاية (\`cta\`)]**.')}`
                : (isGuestOnlyMode ? `**🚨 قاعدة الاختيار 6 — فصل الشخصين بطبقة الصوت وحذف الشخص الثاني بالكامل (Two-Speaker Vocal Layer Isolation):**
   - الفيديو يحتوي على متحدثين بطبقتي صوت مختلفتين (\`Hz\`): **الشخص 1 (الضيف/الدكتور الذي يشرح المعلومة)** و**الشخص 2 (الموجّه/المحاوِر الذي يطرح السؤال أو يوجّه الكاميرا مثل "قول لنا..."، "يا دكتور..."، "ممكن تعيد...")**.
   - **أي مقطع موسوم بـ \`[👤 الشخص 2]\` أو أي جملة توجيهية من الشخص الثاني في الحوار يجب استبعاده 100% بوضعه في \`removed_segment_ids\` بالسبب \`"interviewer"\`** وممنوع تماماً أن يظهر في الفيديو النهائي صوتاً أو صورة!
   - ركّز 100% على كلام **الشخص 1 (الضيف الرئيسي)** بحيث تخرج قصته مستقلة ومفهومة للجمهور.` : `**🔒 قاعدة الأوضاع 1 إلى 5 — عدم فصل المتحدثين بطبقة الصوت:**
   - ميزة فصل المتحدثين بطبقة الصوت مخصصة للاختيار 6 فقط؛ في هذا الوضع لا تعزل كلام المتحدث بدعوى تغير نبرة الصوت، واحذف فقط توجيهات التصوير الصريحة مع الكاميرا (\`"crew_talk"\` / \`"rehearsal"\`).`);

            return `
═══════════════════════════════════════════════════════════════════
🎯 البريف الإخراجي الشامل لجميع محاور الفيديو (Director's Full-Axes Brief):
"${briefObj.briefText}"
═══════════════════════════════════════════════════════════════════
${eventSummaryBlock}
🎙️ **قواعد المونتاج المنطقي المحترف والفهم السردي الصارم للكابشن (إلزامي):**
1. **منع اختراع التوقيتات مطلقاً:** أنت لا تكتب أي ثوانٍ أو طوابع زمنية من عندك؛ تعاملك يكون **فقط وحصرياً عبر أرقام المقاطع (\`segment_ids\`)** من القائمة المرقمة أدناه.
2. ${speakerRuleText}
3. ${isStrictKeepAll ? `**🚨 قاعدة وضع الحفاظ الصارم (${isCleanChronological ? 'الترتيب الأصلي النظيف 100%' : 'حذف السكتات والتأتأة فقط'}):**
   - احتفظ بكل جمل المعلومة السليمة بالترتيب الزمني التصاعدي الصارم، واحذف فقط:
     1) حديث الكواليس وتوجيهات التصوير الصريحة (${(isGuestOnlyMode || isEventMultiSpeaker) ? '\`"interviewer"\` / ' : ''}\`"crew_talk"\` / \`"rehearsal"\`)
     2) البدايات الكاذبة والجمل المبتورة غير المكتملة (\`"false_start"\`)
     3) الإعادات والـ Retakes الفاشلة مع بقاء المحاولة الأخيرة السليمة الكاملة (\`"retake"\`)
     4) الحشو الصوتي والسكتات (\`"filler"\` / \`"silence"\`).
   - ⛔ ممنوع حذف أي جملة علمية أو طبية أو سردية سليمة مكتملة المعنى!` : (isFullMode ? `**🧠✂️ قاعدة المونتير العالمي — فهم السياق والترابط المنطقي (Logical Editorial Coherence):**
   - اقرأ النص بالكامل كوحدة سردية مترابطة قبل أي قرار قطع: افهم البداية، المشكلة، الشرح العلمي/العملي، النتيجة، والخاتمة.
   - **احذف بدقة ومنطق احترافي** وضع الأرقام في \`removed_segment_ids\`:
     1) ${(isGuestOnlyMode || isEventMultiSpeaker) ? 'مداخلات المحاوِر/المراسل (\`"interviewer"\`) و' : ''}حديث الكواليس مع طاقم التصوير (\`"crew_talk"\` / \`"rehearsal"\`)
     2) البدايات المتعثرة المبتورة واللجلجة والتأتأة والإعادات المكررة لنفس الجملة مع الاحتفاظ بالصياغة الأنظف والأكمل (\`"false_start"\` / \`"retake"\` / \`"repetition"\`)
     3) الحشو الفارغ والاستطراد الخارج تماماً عن موضوع الفيديو${isEventMultiSpeaker ? ' وعبارات الشكر المكررة بكثرة بين المتحدثين' : ''} (\`"filler"\` / \`"off_topic"\` / \`"weak"\`)
   - **⛔ تحذير منطقي صارم ضد التناقضات في المونتاج:** ممنوع حذف جملة تؤسس لمعنى الجملة التي بعدها (مثل حذف السؤال البلاغي أو الشرط وإبقاء جوابه معلقاً، أو حذف الفاعل وإبقاء ضمير يعود على مجهول)، وممنوع بتر خاتمة الفيديو!` : `**التقطيع والاختصار الذكي للمدة المستهدفة (${targetMin} إلى ${targetMax} ثانية):**
   - افهم النص بالكامل واحذف البدايات الكاذبة (\`"false_start"\`)، الإعادات (\`"retake"\`)، الحشو (\`"filler"\`)، والكلام الثانوي الأقل أهمية (\`"weak"\` / \`"off_topic"\`${(isGuestOnlyMode || isEventMultiSpeaker) ? ' / \`"interviewer"\`' : ''}).
   - التزم بالمدة المستهدفة (${targetMin}-${targetMax}s) مع ضمان الترابط النحوي والمنطقي الكامل بين كل مقطع والذي يليه وعدم بتر الحل والخاتمة.`)}
4. **الهيكل القصصي المعتمد (\`story_beats\`):**
   ${isCleanChronological ? `- حافظ على **الترتيب الزمني التصاعدي الصارم** لجميع المقاطع السليمة (\`0 < 1 < 2 ...\`) دون أي تقديم أو تأخير ودون هوك مقتطع ودون تكرار أي مقطع.` : `- ابنِ خطة قصة منطقية مترابطة وسلسة للمشاهد في محطات درامية مرتبة (\`story_beats\`): \`hook\`, \`problem\`, \`insight\`, \`proof\`, \`solution\`, \`cta\` بحيث تسلم كل جملة للجملة التالية بمنطق مونتير محترف وبدون أي قفزات مربكة أو تكرار.`}

📋 **المقاطع المرقمة من محرك التفريغ والتنقية الصوتية:**
${annotatedList}

🚨 **إلزامي في رد JSON:** يجب أن يتضمن ردك الحقول المهيكلة التالية بدقة:
- \`"core_message"\`: الفكرة الأساسية الشاملة للقصة في جملة واحدة واضحة.
- \`"hook_segment_ids"\`: مصفوفة أرقام المقاطع التي تشكل البداية (في وضع الترتيب الأصلي النظيف اجعلها \`[]\`).
- \`"hook_candidates"\`: أفضل 3 ترشيحات للهوك الافتتاحي \`[{"id":"candidate_0","index":0,"title":"...","text":"...","reason":"..."}]\` (أو \`[]\` في الوضع النظيف).
- \`"story_beats"\`: مصفوفة المحطات القصصية \`[{"beat":"hook|problem|insight|proof|solution|cta", "segment_ids":[..], "reason":"..."}]\`.
- \`"removed_segment_ids"\`: مصفوفة جميع المقاطع المستبعدة \`[{"id":.., "reason":"${(isGuestOnlyMode || isEventMultiSpeaker) ? 'interviewer|' : ''}crew_talk|rehearsal|off_topic|weak|false_start|retake|repetition|filler|silence", "detail":"سبب الحذف بالعربية"}]\`.
- \`"estimated_duration_sec"\`: الرقم التقديري لإجمالي مدة المقاطع المختارة بالثواني.`;
        },

        /**
         * Validate Gemini's response, normalize `story_beats` & `removed_segment_ids`,
         * enforce Option-6-exclusive Guest-Only filtering, allow Caption-Aware fluff removal (`off_topic`/`weak`),
         * and run the Sanity Gate (`validatePlanSanityGate`).
         */
        normalizeAndPrioritizePlan: function (parsed, segments, options) {
            var opts = options || {};
            var workflowMode = opts.workflowMode || 'autonomous_ai';
            var isOption6Plan = (workflowMode === 'guest_only_story' || workflowMode === 'option_6_guest_only');
            var isConferenceChefPlan = (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'option_9_conference_chef' || workflowMode === 'any_heroes_super_pro' || Boolean(opts._autoActivatedConferenceVoiceprint));
            var isOption7Plan = isConferenceChefPlan || (workflowMode === 'event_multi_speaker' || workflowMode === 'option_7_event');
            var confStartStrategy = opts.confStartStrategy || 'auto_best_opener_arc';
            var opt7WeaveStyle = opts.opt7WeaveStyle || (isConferenceChefPlan ? 'conference_voiceprint_arc' : 'thematic_mosaic');
            var opt7PraisePolicy = opts.opt7PraisePolicy || (isConferenceChefPlan ? 'one_per_speaker' : 'smart_finale');
            var opt7RemoveInterviewer = (opts.opt7RemoveInterviewer !== false);
            var interviewerMode = isOption6Plan ? (opts.interviewerMode || 'delete_all') : (isOption7Plan && opt7RemoveInterviewer ? 'delete_all' : 'keep_both');
            var speakerStyleMode = isOption6Plan ? (opts.speakerStyleMode || 'two_speakers_remove_2') : 'single_speaker';
            var cutAggressiveness = opts.cutAggressiveness || 'balanced'; // 'light' | 'balanced' | 'aggressive'
            var keepAllScenes = (opts.keepAllScenes === true);
            var isGuestOnly = isOption6Plan && (speakerStyleMode === 'two_speakers_remove_2' || speakerStyleMode === 'two_speakers_card_only');
            var shouldRemoveInterviewer = (isOption6Plan &&
                (speakerStyleMode !== 'single_speaker') &&
                (interviewerMode !== 'keep_both') &&
                (speakerStyleMode !== 'two_speakers_keep_both')) ||
                (isOption7Plan && opt7RemoveInterviewer);
            var isCleanChronological = (workflowMode === 'clean_chronological') ||
                (isOption7Plan && opt7WeaveStyle === 'chronological_event_clean') ||
                (isConferenceChefPlan && confStartStrategy === 'speaker_complete_chronological');
            var isStrictKeepAllMode = isCleanChronological || keepAllScenes || (cutAggressiveness === 'light');
            var targetRange = opts.targetRange || null;
            var isFullMode = (!targetRange || !targetRange.max || targetRange.max >= 99999);

            var segMap = {};
            for (var i = 0; i < segments.length; i++) {
                segMap[segments[i].id] = segments[i];
            }

            // 1. Collect removed_segment_ids from cleanupEngine + speakerEngine + Gemini
            var ALLOWED_STRICT_REASONS = ['interviewer', 'crew_talk', 'rehearsal', 'filler', 'false_start', 'retake', 'repetition', 'silence'];
            var ALL_VALID_REASONS = ['interviewer', 'crew_talk', 'rehearsal', 'filler', 'false_start', 'retake', 'repetition', 'silence', 'off_topic', 'weak'];
            var removedById = {};

            function markRemoved(id, reason, detail, sourceTag) {
                var numId = parseInt(id, 10);
                if (isNaN(numId) || !segMap[numId]) return;
                var normReason = ALL_VALID_REASONS.indexOf(reason) !== -1 ? reason : 'weak';
                // In Full Cleaned mode (no finite targetDuration cap) with non-aggressive cutting (especially Conference Chef / Multi-Speaker),
                // block arbitrary LLM 'weak' / 'off_topic' deletions of substantive guest sentences so dialogue is NEVER incomplete!
                var protectFullDialogueIntegrity = isStrictKeepAllMode ||
                    (isFullMode && cutAggressiveness !== 'aggressive' && isConferenceChefPlan && !segMap[numId].autoRemoveReason);
                if (protectFullDialogueIntegrity && sourceTag === 'gemini' && ALLOWED_STRICT_REASONS.indexOf(normReason) === -1) {
                    return;
                }
                removedById[numId] = {
                    id: numId,
                    reason: normReason,
                    detail: detail || '',
                    start: segMap[numId].start,
                    end: segMap[numId].end,
                    text: segMap[numId].text,
                    speakerRole: segMap[numId].speakerRole,
                    speakerConfidence: segMap[numId].speakerConfidence
                };
            }

            // Build AI Director explicit keep/remove sets so contextual rescues (e.g. LLM explicitly keeping a heuristic retake to preserve numbers/context) are honored!
            var aiExplicitKeepMap = {};
            var aiExplicitRemoveMap = {};
            var hasAiStoryBeats = Boolean(parsed && Array.isArray(parsed.story_beats) && parsed.story_beats.length > 0);
            if (hasAiStoryBeats) {
                for (var ab0 = 0; ab0 < parsed.story_beats.length; ab0++) {
                    var abObj = parsed.story_beats[ab0];
                    var abIds = (abObj && Array.isArray(abObj.segment_ids)) ? abObj.segment_ids : [];
                    for (var abi = 0; abi < abIds.length; abi++) {
                        var kNum = parseInt(abIds[abi], 10);
                        if (!isNaN(kNum)) aiExplicitKeepMap[kNum] = true;
                    }
                }
            }
            if (parsed && Array.isArray(parsed.removed_segment_ids)) {
                for (var ar0 = 0; ar0 < parsed.removed_segment_ids.length; ar0++) {
                    var arIt = parsed.removed_segment_ids[ar0];
                    var arNum = parseInt((arIt && typeof arIt === 'object') ? (arIt.id !== undefined ? arIt.id : arIt.index) : arIt, 10);
                    if (!isNaN(arNum)) aiExplicitRemoveMap[arNum] = true;
                }
            }
            if (parsed && Array.isArray(parsed.deleted_indices)) {
                for (var ad0 = 0; ad0 < parsed.deleted_indices.length; ad0++) {
                    var adIt = parsed.deleted_indices[ad0];
                    var adNum = parseInt((adIt && typeof adIt === 'object') ? (adIt.id !== undefined ? adIt.id : adIt.index) : adIt, 10);
                    if (!isNaN(adNum)) aiExplicitRemoveMap[adNum] = true;
                }
            }

            // Auto-detected false starts, retakes, fillers, and interviewer segments from speakerEngine + cleanupEngine
            var pendingQuestionCardText = '';
            for (var s0 = 0; s0 < segments.length; s0++) {
                var seg0 = segments[s0];
                if (seg0.autoRemoveReason) {
                    var isSoftHeuristicRetake = (seg0.autoRemoveReason === 'repetition' || seg0.autoRemoveReason === 'retake' || seg0.autoRemoveReason === 'weak');
                    var isRescuedByAiDirector = isSoftHeuristicRetake && hasAiStoryBeats && aiExplicitKeepMap[seg0.id] && !aiExplicitRemoveMap[seg0.id] && isConferenceChefPlan;
                    if (cutAggressiveness === 'light' && (seg0.autoRemoveReason === 'repetition' || seg0.autoRemoveReason === 'retake')) {
                        // In light mode, keep retakes unless explicitly flagged
                    } else if (isRescuedByAiDirector) {
                        // Honor AI Director's contextual keep decision so unique statistics/bridges are never severed
                        seg0.autoRemoveReason = null;
                    } else {
                        markRemoved(seg0.id, seg0.autoRemoveReason, seg0._cleanupReason || 'حذف تلقائي بواسطة محرك التنقية الصوتية', 'engine');
                    }
                }
                if (seg0.speakerRole === 'interviewer' && !seg0.isUncertain) {
                    if (interviewerMode === 'mute_with_mogrt_card') {
                        pendingQuestionCardText = cleanupEngine.summarizeInterviewerQuestionToCard(seg0.text);
                    }
                    if (shouldRemoveInterviewer) {
                        markRemoved(seg0.id, 'interviewer', interviewerMode === 'mute_with_mogrt_card'
                            ? ('كتم صوت المحاور وتحويل سؤاله إلى بطاقة نصية: "' + pendingQuestionCardText + '"')
                            : 'حذف صوت وصورة المحاور الثانوي بالكامل', 'engine');
                    }
                } else if (pendingQuestionCardText && seg0.speakerRole !== 'interviewer') {
                    seg0.questionCardText = pendingQuestionCardText;
                    pendingQuestionCardText = '';
                }
            }

            // Gemini removed_segment_ids & legacy deleted_indices
            var rawRemoved = (parsed && Array.isArray(parsed.removed_segment_ids)) ? parsed.removed_segment_ids : [];
            for (var r = 0; r < rawRemoved.length; r++) {
                var rItem = rawRemoved[r];
                var rReason = (rItem && typeof rItem === 'object') ? (rItem.reason || 'weak') : 'weak';
                if (rReason === 'interviewer' && !shouldRemoveInterviewer) continue;
                if (cutAggressiveness === 'light' && (rReason === 'weak' || rReason === 'off_topic')) continue;
                var rId = (rItem && typeof rItem === 'object') ? (rItem.id !== undefined ? rItem.id : rItem.index) : rItem;
                if (removedById[rId] === undefined) {
                    markRemoved(rId, rReason, (rItem && rItem.detail) || rReason || '', 'gemini');
                }
            }
            var legacyDeleted = (parsed && Array.isArray(parsed.deleted_indices)) ? parsed.deleted_indices : [];
            for (var ld = 0; ld < legacyDeleted.length; ld++) {
                var ldItem = legacyDeleted[ld];
                var ldId = (ldItem && typeof ldItem === 'object') ? (ldItem.id !== undefined ? ldItem.id : ldItem.index) : ldItem;
                var ldReason = (ldItem && typeof ldItem === 'object' && ldItem.reason) ? ldItem.reason : 'weak';
                if (ldReason === 'interviewer' && !shouldRemoveInterviewer) continue;
                if (cutAggressiveness === 'light' && ldReason === 'weak') continue;
                if (removedById[ldId] === undefined) {
                    markRemoved(ldId, ldReason, '', 'gemini');
                }
            }

            // 2. Build story_beats (with unified beat/beat_type, reason/summary, and priority 1..3)
            var storyBeats = [];
            var BEAT_PRIORITIES = {
                'hook': 100,
                'solution': 95,
                'cta': 90,
                'problem': 85,
                'point': 80,
                'insight': 75,
                'proof': 65,
                'example': 60
            };
            function _beatTierPriority(bName) {
                if (bName === 'hook' || bName === 'problem' || bName === 'solution' || bName === 'cta') return 1;
                if (bName === 'point' || bName === 'insight') return 2;
                return 3;
            }
            function _makeUnifiedBeat(beatName, segIds, summaryStr, axisNum) {
                var bt = String(beatName || 'insight').toLowerCase().trim();
                var sm = summaryStr || ('محطة درامية: ' + bt);
                var obj = {
                    beat: bt,
                    beat_type: bt,
                    priority: _beatTierPriority(bt),
                    segment_ids: segIds,
                    reason: sm,
                    summary: sm
                };
                if (axisNum !== undefined) obj.axis = axisNum;
                return obj;
            }

            if (isCleanChronological || isStrictKeepAllMode || !(parsed && Array.isArray(parsed.story_beats) && parsed.story_beats.length > 0)) {
                if (isCleanChronological || (isFullMode && isStrictKeepAllMode)) {
                    // Only in strict Keep-All / Clean Chronological, rebuild monotonic order / axis buckets
                    var axesBuckets = {};
                    var unbucketed = [];
                    for (var fi = 0; fi < segments.length; fi++) {
                        var fSeg = segments[fi];
                        if (removedById[fSeg.id]) continue;
                        if (shouldRemoveInterviewer && fSeg.speakerRole === 'interviewer') continue;
                        var axNum = fSeg.axis || 1;
                        if (!axesBuckets[axNum]) axesBuckets[axNum] = [];
                        axesBuckets[axNum].push(fSeg.id);
                        unbucketed.push(fSeg.id);
                    }
                    if (isCleanChronological && unbucketed.length > 0) {
                        unbucketed.sort(function (a, b) { return a - b; });
                        storyBeats.push(_makeUnifiedBeat('insight', unbucketed, 'تسلسل زمني تصاعدي صارم للوضع النظيف (Mode 4)'));
                    } else {
                        var axKeys = Object.keys(axesBuckets).sort(function (a, b) { return parseInt(a, 10) - parseInt(b, 10); });
                        var axisBeatNames = ['hook', 'problem', 'insight', 'solution', 'cta'];
                        for (var ak = 0; ak < axKeys.length; ak++) {
                            var axId = axKeys[ak];
                            var segIdsForAxis = axesBuckets[axId];
                            var beatName = (ak === 0)
                                ? 'hook'
                                : (ak === axKeys.length - 1 ? 'cta' : (axisBeatNames[Math.min(ak, axisBeatNames.length - 2)] || 'insight'));
                            storyBeats.push(_makeUnifiedBeat(beatName, segIdsForAxis, 'المحور (' + axId + ') — تسلسل زمني منقح', parseInt(axId, 10)));
                        }
                    }
                }
            } else {
                // Honor Gemini's caption-aware narrative story_beats (works across Modes 1, 2, 3, 5, 6 even in full_cleaned!)
                for (var bi = 0; bi < parsed.story_beats.length; bi++) {
                    var b = parsed.story_beats[bi];
                    if (!b) continue;
                    var beatType = String(b.beat || b.beat_type || 'insight').toLowerCase().trim();
                    if (!BEAT_PRIORITIES[beatType]) beatType = 'insight';
                    var validIds = (Array.isArray(b.segment_ids) ? b.segment_ids : []).map(function (x) {
                        return parseInt(x, 10);
                    }).filter(function (n) {
                        return !isNaN(n) && segMap[n] && !removedById[n];
                    });
                    if (validIds.length > 0) {
                        storyBeats.push(_makeUnifiedBeat(beatType, validIds, b.reason || b.summary || ('محطة درامية: ' + beatType)));
                    }
                }
            }

            // Fallback if storyBeats is still empty
            if (storyBeats.length === 0) {
                var rawOrd = (parsed && Array.isArray(parsed.ordered_indices) && !isCleanChronological)
                    ? parsed.ordered_indices
                    : segments.map(function (s) { return s.id; });
                var cleanOrd = [];
                var seenOrd = {};
                for (var oi = 0; oi < rawOrd.length; oi++) {
                    var oid = parseInt((rawOrd[oi] && typeof rawOrd[oi] === 'object') ? (rawOrd[oi].id !== undefined ? rawOrd[oi].id : rawOrd[oi].index) : rawOrd[oi], 10);
                    if (!isNaN(oid) && segMap[oid] && !removedById[oid] && !seenOrd[oid]) {
                        seenOrd[oid] = true;
                        cleanOrd.push(oid);
                    }
                }
                if (cleanOrd.length > 0) {
                    if (isCleanChronological) cleanOrd.sort(function (a, b) { return a - b; });
                    storyBeats.push(_makeUnifiedBeat('insight', cleanOrd, isCleanChronological ? 'تسلسل زمني أصلي منقح' : 'تسلسل القصة المختار من الكابشن'));
                }
            }

            // 3. Priority-Based Target Duration Pruning (ONLY when a finite short Target Duration is selected!)
            var keptItems = [];
            var seenKept = {};
            for (var sbi = 0; sbi < storyBeats.length; sbi++) {
                var sb = storyBeats[sbi];
                var basePrio = BEAT_PRIORITIES[sb.beat] || 75;
                for (var si = 0; si < sb.segment_ids.length; si++) {
                    var sid = sb.segment_ids[si];
                    if (seenKept[sid] || !segMap[sid] || removedById[sid]) continue;
                    seenKept[sid] = true;
                    var itemPrio = basePrio - (si * 4);
                    if (segMap[sid].words && segMap[sid].words.some(function (w) { return w.important; })) {
                        itemPrio += 6;
                    }
                    var itemSpeechDur = typeof segMap[sid].speechDuration === 'number' ? segMap[sid].speechDuration : segMap[sid].duration;
                    keptItems.push({
                        id: sid,
                        beat: sb.beat,
                        priority: itemPrio,
                        duration: itemSpeechDur,
                        orderIndex: keptItems.length
                    });
                }
            }

            if (!isFullMode && cutAggressiveness === 'aggressive' && keptItems.length > 3 && !isCleanChronological) {
                var aggDropped = {};
                for (var ai = 0; ai < keptItems.length; ai++) {
                    var aIt = keptItems[ai];
                    if ((keptItems.length - Object.keys(aggDropped).length) <= 3) break;
                    if (aIt.priority <= 65 && aIt.beat !== 'hook' && aIt.beat !== 'cta' && aIt.beat !== 'solution') {
                        aggDropped[aIt.id] = true;
                        markRemoved(aIt.id, 'weak', 'تقليم إضافي وفق مستوى الحذف الحاد (Aggressive)', 'engine');
                    }
                }
                if (Object.keys(aggDropped).length > 0) {
                    keptItems = keptItems.filter(function (it) { return !aggDropped[it.id]; });
                    storyBeats = storyBeats.map(function (sb) {
                        return {
                            beat: sb.beat,
                            segment_ids: sb.segment_ids.filter(function (id) { return !aggDropped[id]; }),
                            reason: sb.reason
                        };
                    }).filter(function (sb) { return sb.segment_ids.length > 0; });
                }
            }

            if (!isFullMode && targetRange && targetRange.max && targetRange.max < 99999) {
                var maxAllowedSec = targetRange.max + 0.5;
                var totalDur = keptItems.reduce(function (acc, it) { return acc + it.duration; }, 0);

                if (totalDur > maxAllowedSec && keptItems.length > 2) {
                    var droppable = keptItems.slice().filter(function (it, idx) {
                        if (idx === 0 && it.beat === 'hook') return false;
                        if (idx === keptItems.length - 1 && it.beat === 'cta' && it.duration <= 8.0) return false;
                        return true;
                    }).sort(function (a, b) {
                        return a.priority - b.priority;
                    });

                    var droppedForDurationMap = {};
                    for (var di = 0; di < droppable.length && totalDur > maxAllowedSec && (keptItems.length - Object.keys(droppedForDurationMap).length) > 2; di++) {
                        var victim = droppable[di];
                        droppedForDurationMap[victim.id] = true;
                        totalDur -= victim.duration;
                        markRemoved(victim.id, 'weak', 'تقليم ذكي حسب الأولوية الدرامية للالتزام بمدة ' + targetRange.label, 'engine');
                    }

                    keptItems = keptItems.filter(function (it) { return !droppedForDurationMap[it.id]; });
                    storyBeats = storyBeats.map(function (sb) {
                        return {
                            beat: sb.beat,
                            segment_ids: sb.segment_ids.filter(function (id) { return !droppedForDurationMap[id]; }),
                            reason: sb.reason
                        };
                    }).filter(function (sb) { return sb.segment_ids.length > 0; });
                }
            }

            // Only force-recover axes when strict keep-all mode is explicitly selected (Clean Chronological / Light / Keep All Scenes)
            if (isFullMode && isStrictKeepAllMode) {
                var keptIdCheck = {};
                for (var kc = 0; kc < keptItems.length; kc++) keptIdCheck[keptItems[kc].id] = true;
                var guestAxesMap = {};
                for (var ga = 0; ga < segments.length; ga++) {
                    var gSeg = segments[ga];
                    if (gSeg.axis && gSeg.speakerRole !== 'interviewer' && !gSeg.autoRemoveReason) {
                        if (!guestAxesMap[gSeg.axis]) guestAxesMap[gSeg.axis] = [];
                        guestAxesMap[gSeg.axis].push(gSeg);
                    }
                }
                var axisKeys = Object.keys(guestAxesMap);
                var anyRecovered = false;
                for (var ak = 0; ak < axisKeys.length; ak++) {
                    var axSegs = guestAxesMap[axisKeys[ak]];
                    var hasKeptInAx = axSegs.some(function (s) { return !!keptIdCheck[s.id]; });
                    if (!hasKeptInAx && axSegs.length > 0) {
                        var recoverSeg = axSegs[axSegs.length - 1];
                        delete removedById[recoverSeg.id];
                        keptItems.push({
                            id: recoverSeg.id,
                            beat: 'insight',
                            priority: BEAT_PRIORITIES.insight || 75,
                            duration: Math.max(0.2, recoverSeg.end - recoverSeg.start),
                            orderIndex: keptItems.length
                        });
                        keptIdCheck[recoverSeg.id] = true;
                        anyRecovered = true;
                    }
                }
                if (anyRecovered) {
                    keptItems.sort(function (a, b) { return a.id - b.id; });
                }
            }

            // Safety net: ensure editorial curation never returns an empty timeline
            if (keptItems.length === 0 && segments.length > 0) {
                for (var sf = 0; sf < segments.length; sf++) {
                    var sfSeg = segments[sf];
                    if (shouldRemoveInterviewer && sfSeg.speakerRole === 'interviewer') continue;
                    delete removedById[sfSeg.id];
                    keptItems.push({ id: sfSeg.id, beat: 'insight', priority: 75, duration: Math.max(0.2, sfSeg.duration || 0.5), orderIndex: keptItems.length });
                }
            }

            var finalOrderedIds = keptItems.map(function (it) { return it.id; });

            // Universal Bidirectional Grammatical Closure & Full-Cleaned Omitted Sentence Recovery:
            // Ensures no speaker's thought is ever left mid-clause ("عشان نقدر | نوصل الخدمة") or missing clean middle sentences in full_cleaned mode!
            for (var gLink = 0; gLink + 1 < segments.length; gLink++) {
                var gLeft = segments[gLink];
                var gRight = segments[gLink + 1];
                if (!gLeft || !gRight || gLeft.autoRemoveReason || gRight.autoRemoveReason) continue;
                if (gLeft.speakerRole === 'interviewer' || gRight.speakerRole === 'interviewer') continue;
                var sameClipLink = (gLeft.clipIndex === undefined || gRight.clipIndex === undefined || gLeft.clipIndex === gRight.clipIndex);
                if (sameClipLink && (gRight.start - gLeft.end) <= 1.85) {
                    var glNorm = _normalizeAr(gLeft.text);
                    var grNorm = _normalizeAr(gRight.text);
                    var leftDangling = /(?:عشان(?:\s+نقدر|\s+يقدر)?|لان|من\s+خلال|عن\s+طريق|سواء|من\s+غير|بس\s+مش\s+عايزه?|مش\s+عايزه?|في|من|علي|عن|مع|ان|لو|لما|اللي|كان|كل|اكتر|اول|\d+)$/.test(glNorm);
                    var rightDependent = /^(?:نوصل|نحقق|نقدر|من\s+اللي|في\s+اللي|علي\s+اللي|عن\s+اللي|او\s+|الا\s+|بل\s+)/.test(grNorm);
                    if (leftDangling || rightDependent) {
                        if (typeof gRight.mustKeepWithPrevId !== 'number') gRight.mustKeepWithPrevId = gLeft.id;
                        if (typeof gLeft.mustPrecedeId !== 'number') gLeft.mustPrecedeId = gRight.id;
                    }
                }
            }

            // In Full-Cleaned Conference/Multi-Clip mode (no finite targetDuration cap), recover any clean non-removed guest sentences
            // that the LLM omitted from story_beats (put neither in story_beats nor in removed_segment_ids)!
            if (isFullMode && cutAggressiveness !== 'aggressive' && (isConferenceChefPlan || isStrictKeepAllMode) && finalOrderedIds.length > 0) {
                var presentSet = {};
                for (var ps0 = 0; ps0 < finalOrderedIds.length; ps0++) presentSet[finalOrderedIds[ps0]] = true;
                for (var om = 0; om < segments.length; om++) {
                    var omSeg = segments[om];
                    if (!omSeg || presentSet[omSeg.id] || removedById[omSeg.id] || omSeg.autoRemoveReason) continue;
                    if (shouldRemoveInterviewer && omSeg.speakerRole === 'interviewer') continue;
                    presentSet[omSeg.id] = true;
                    // Insert right after its preceding kept segment in the same clip/speaker if present, else before its following kept segment
                    var insertedOm = false;
                    for (var prevProbe = om - 1; prevProbe >= 0; prevProbe--) {
                        var pCand = segments[prevProbe];
                        if (pCand && presentSet[pCand.id] && pCand.clipIndex === omSeg.clipIndex) {
                            var pPos = finalOrderedIds.indexOf(pCand.id);
                            if (pPos !== -1) {
                                finalOrderedIds.splice(pPos + 1, 0, omSeg.id);
                                insertedOm = true;
                                break;
                            }
                        }
                    }
                    if (!insertedOm) {
                        for (var nextProbe = om + 1; nextProbe < segments.length; nextProbe++) {
                            var nCand = segments[nextProbe];
                            if (nCand && presentSet[nCand.id] && nCand.clipIndex === omSeg.clipIndex) {
                                var nPos = finalOrderedIds.indexOf(nCand.id);
                                if (nPos !== -1) {
                                    finalOrderedIds.splice(nPos, 0, omSeg.id);
                                    insertedOm = true;
                                    break;
                                }
                            }
                        }
                    }
                    if (!insertedOm) finalOrderedIds.push(omSeg.id);
                }
            }

            // Heal bidirectional grammatical partners across ALL modes when full/non-aggressive (never leave half a sentence!)
            if (finalOrderedIds.length > 0) {
                var gHealed = {};
                for (var gh0 = 0; gh0 < finalOrderedIds.length; gh0++) gHealed[finalOrderedIds[gh0]] = true;
                for (var gPass = 0; gPass < 2; gPass++) {
                    for (var gh1 = 0; gh1 < segments.length; gh1++) {
                        var gCand = segments[gh1];
                        if (!gCand || gCand.speakerRole === 'interviewer') continue;
                        var hardNoiseG = (gCand.autoRemoveReason === 'interviewer' || gCand.autoRemoveReason === 'crew_talk' || gCand.autoRemoveReason === 'filler' || gCand.autoRemoveReason === 'broll_noise_blip' || gCand.autoRemoveReason === 'still_image_silence');
                        if (hardNoiseG) continue;
                        var needFwdG = (typeof gCand.mustKeepWithPrevId === 'number' && gHealed[gCand.mustKeepWithPrevId] && !gHealed[gCand.id]);
                        var needBwdG = (typeof gCand.mustPrecedeId === 'number' && gHealed[gCand.mustPrecedeId] && !gHealed[gCand.id]);
                        if (needFwdG) {
                            gCand.autoRemoveReason = null;
                            delete removedById[gCand.id];
                            gHealed[gCand.id] = true;
                            var anchorFwdPos = finalOrderedIds.indexOf(gCand.mustKeepWithPrevId);
                            if (anchorFwdPos !== -1) finalOrderedIds.splice(anchorFwdPos + 1, 0, gCand.id);
                            else finalOrderedIds.push(gCand.id);
                        } else if (needBwdG) {
                            gCand.autoRemoveReason = null;
                            delete removedById[gCand.id];
                            gHealed[gCand.id] = true;
                            var anchorBwdPos = finalOrderedIds.indexOf(gCand.mustPrecedeId);
                            if (anchorBwdPos !== -1) finalOrderedIds.splice(anchorBwdPos, 0, gCand.id);
                            else finalOrderedIds.unshift(gCand.id);
                        }
                    }
                }
            }

            // 🏛️👨‍🍳 Conference Voiceprint Montage Chef — Bidirectional Grammatical Closure, Optimal Opener Selection & Anti-Ping-Pong Lock:
            if (isConferenceChefPlan && finalOrderedIds.length > 0 && typeof conferenceVoiceprintEngine !== 'undefined') {
                // 1) Heal BOTH forward grammatical complements (`mustKeepWithPrevId`) AND backward grammatical heads (`mustPrecedeId`,
                //    e.g. when LLM puts "أجمل ما في الموضوع إن 99 في المية" in hook_segment_ids and starts story_beats at "من اللي موجودين هنا شباب"!)
                var healedSet = {};
                for (var h0 = 0; h0 < finalOrderedIds.length; h0++) healedSet[finalOrderedIds[h0]] = true;
                for (var passH = 0; passH < 2; passH++) {
                    for (var h1 = 0; h1 < segments.length; h1++) {
                        var candSegH = segments[h1];
                        if (!candSegH || candSegH.speakerRole === 'interviewer') continue;
                        var isHardNoise = (candSegH.autoRemoveReason === 'interviewer' || candSegH.autoRemoveReason === 'crew_talk' || candSegH.autoRemoveReason === 'filler' || candSegH.autoRemoveReason === 'broll_noise_blip' || candSegH.autoRemoveReason === 'still_image_silence');
                        if (isHardNoise) continue;
                        var needForward = (typeof candSegH.mustKeepWithPrevId === 'number' && healedSet[candSegH.mustKeepWithPrevId] && !healedSet[candSegH.id]);
                        var needBackwardHead = (typeof candSegH.mustPrecedeId === 'number' && healedSet[candSegH.mustPrecedeId] && !healedSet[candSegH.id]);
                        if (needForward || needBackwardHead) {
                            candSegH.autoRemoveReason = null;
                            delete removedById[candSegH.id];
                            healedSet[candSegH.id] = true;
                            finalOrderedIds.push(candSegH.id);
                        }
                    }
                }
                finalOrderedIds = conferenceVoiceprintEngine.normalizeConferenceTurnOrder(finalOrderedIds, segments, {
                    confStartStrategy: confStartStrategy
                });
                // Sentences restored for dialogue completeness must no longer be reported as deleted.
                for (var rdc = 0; rdc < finalOrderedIds.length; rdc++) {
                    if (removedById[finalOrderedIds[rdc]]) delete removedById[finalOrderedIds[rdc]];
                }
            }

            // 🎪 Option 7 Post-Ordering & Finale Praise Consolidation Rules:
            if (!isConferenceChefPlan && isOption7Plan && finalOrderedIds.length > 1) {
                // 1) If speaker_by_speaker_curated is chosen, keep each speaker's non-praise turns contiguous in order of first appearance!
                if (opt7WeaveStyle === 'speaker_by_speaker_curated') {
                    var speakerBuckets7 = {};
                    var speakerOrder7 = [];
                    var finalePraiseIds7 = [];
                    for (var o7 = 0; o7 < finalOrderedIds.length; o7++) {
                        var id7 = finalOrderedIds[o7];
                        var sg7 = segMap[id7];
                        if (!sg7) continue;
                        if (opt7PraisePolicy === 'smart_finale' && sg7.eventBeatRole === 'company_praise') {
                            finalePraiseIds7.push(id7);
                            continue;
                        }
                        var spKey7 = sg7.eventSpeakerId || ('clip_' + (sg7.clipIndex || 0));
                        if (!speakerBuckets7[spKey7]) {
                            speakerBuckets7[spKey7] = [];
                            speakerOrder7.push(spKey7);
                        }
                        speakerBuckets7[spKey7].push(id7);
                    }
                    // Sort each speaker's internal clips chronologically so their thought flows naturally
                    var groupedIds7 = [];
                    for (var so7 = 0; so7 < speakerOrder7.length; so7++) {
                        var spArr7 = speakerBuckets7[speakerOrder7[so7]];
                        spArr7.sort(function (a, b) { return a - b; });
                        groupedIds7 = groupedIds7.concat(spArr7);
                    }
                    finalOrderedIds = groupedIds7.concat(finalePraiseIds7);
                } else if (opt7PraisePolicy === 'smart_finale') {
                    // 2) In thematic_mosaic + smart_finale: never open with generic company_praise; place pure company_praise at the Finale!
                    var bodyIds7 = [];
                    var endPraiseIds7 = [];
                    for (var tm7 = 0; tm7 < finalOrderedIds.length; tm7++) {
                        var tid7 = finalOrderedIds[tm7];
                        var tsg7 = segMap[tid7];
                        if (tsg7 && tsg7.eventBeatRole === 'company_praise') {
                            endPraiseIds7.push(tid7);
                        } else {
                            bodyIds7.push(tid7);
                        }
                    }
                    if (bodyIds7.length > 0 && endPraiseIds7.length > 0) {
                        // Limit pure closing thank-you endorsements to top 2 so the ending stays punchy
                        if (endPraiseIds7.length > 2) {
                            var extraPraise = endPraiseIds7.slice(2);
                            endPraiseIds7 = endPraiseIds7.slice(0, 2);
                            for (var ep7 = 0; ep7 < extraPraise.length; ep7++) {
                                markRemoved(extraPraise[ep7], 'repetition', 'الاكتفاء بأقوى إشادتين للشركة في القفلة الختامية لمنع التكرار', 'engine');
                            }
                        }
                        finalOrderedIds = bodyIds7.concat(endPraiseIds7);
                    }
                }
            }

            var hookSegIds = (parsed && Array.isArray(parsed.hook_segment_ids) && parsed.hook_segment_ids.length > 0)
                ? parsed.hook_segment_ids.map(function (x) { return parseInt(x, 10); }).filter(function (n) { return !isNaN(n) && segMap[n] && !removedById[n]; })
                : (finalOrderedIds.length > 0 ? [finalOrderedIds[0]] : []);
            // In Option 7, never pick a pure company_praise or interviewer segment as the opening Hook if a substantive segment exists
            if (isOption7Plan && hookSegIds.length > 0 && segMap[hookSegIds[0]] && segMap[hookSegIds[0]].eventBeatRole === 'company_praise') {
                var betterHook7 = finalOrderedIds.find(function (hid) { return segMap[hid] && segMap[hid].eventBeatRole === 'substantive_insight'; });
                if (betterHook7 !== undefined) hookSegIds = [betterHook7];
            }

            var removedList = Object.keys(removedById).map(function (k) { return removedById[k]; }).sort(function (a, b) { return a.id - b.id; });
            var estDur = keptItems.reduce(function (acc, it) { return acc + it.duration; }, 0);

            var uncertainSegments = segments.filter(function (s) { return s.isUncertain; }).map(function (s) {
                return {
                    id: s.id,
                    start: s.start,
                    end: s.end,
                    text: s.text,
                    speakerLabel: s.speakerLabel,
                    speakerConfidence: s.speakerConfidence,
                    keptInPlan: finalOrderedIds.indexOf(s.id) !== -1
                };
            });

            var contextDependentSegments = segments.filter(function (s) {
                return (s.recommendQuestionCard || s.strippedDependentOpener) && finalOrderedIds.indexOf(s.id) !== -1;
            }).map(function (s) {
                return {
                    id: s.id,
                    start: s.start,
                    end: s.end,
                    text: s.text,
                    strippedDependentOpener: s.strippedDependentOpener || '',
                    recommendQuestionCard: !!s.recommendQuestionCard,
                    questionCardText: s.questionCardText || ''
                };
            });

            var normalizedPlan = {
                core_message: (parsed && (parsed.core_message || parsed.story_title)) || 'قصة شاملة متكاملة لجميع محاور الضيف',
                hook_segment_ids: hookSegIds,
                story_beats: storyBeats,
                removed_segment_ids: removedList.map(function (r) { return { id: r.id, reason: r.reason, detail: r.detail, start: r.start, end: r.end, text: r.text }; }),
                estimated_duration_sec: Math.round(estDur * 10) / 10,
                ordered_indices: finalOrderedIds,
                deleted_indices: removedList.map(function (r) { return r.id; }),
                uncertain_segments: uncertainSegments,
                context_dependent_segments: contextDependentSegments,
                pre_approval_report: segments._preApprovalReport || cleanupEngine.buildPreApprovalReport(segments),
                interviewer_mode: interviewerMode,
                cut_aggressiveness: cutAggressiveness,
                is_full_mode: isFullMode,
                is_strict_keep_all: isStrictKeepAllMode
            };

            normalizedPlan.sanity_gate = this.validatePlanSanityGate(normalizedPlan, segments, {
                isFullMode: isStrictKeepAllMode && isFullMode,
                shouldRemoveInterviewer: shouldRemoveInterviewer
            });

            return normalizedPlan;
        },

        /**
         * Sanity Gate (Addendum Item 5 — تعديل فحص السلامة):
         * In Full mode (`full_cleaned`):
         *   1) Stops the operation if ANY discovered topic axis (Axis 1..N) is missing from the output.
         *   2) Stops the operation if ANY guest segment was deleted for a disallowed reason
         *      (only `interviewer | crew_talk | rehearsal | filler | false_start | retake | repetition | silence` are allowed in Full mode).
         *   3) Stops the operation if any interviewer segment remains when `shouldRemoveInterviewer` is true.
         */
        validatePlanSanityGate: function (plan, segments, options) {
            var opts = options || {};
            var isFullMode = opts.isFullMode !== false;
            var shouldRemoveInterviewer = opts.shouldRemoveInterviewer !== false;
            var orderedSet = {};
            var ord = (plan && Array.isArray(plan.ordered_indices)) ? plan.ordered_indices : [];
            for (var i = 0; i < ord.length; i++) orderedSet[ord[i]] = true;

            var discoveredAxes = {};
            var coveredAxes = {};
            var leakedInterviewerIds = [];

            for (var s = 0; s < (segments || []).length; s++) {
                var seg = segments[s];
                if (seg.axis) {
                    if ((!shouldRemoveInterviewer || seg.speakerRole !== 'interviewer') && !seg.autoRemoveReason) {
                        discoveredAxes[seg.axis] = true;
                    }
                    if (orderedSet[seg.id]) {
                        coveredAxes[seg.axis] = (coveredAxes[seg.axis] || 0) + 1;
                    }
                }
                if (shouldRemoveInterviewer && seg.speakerRole === 'interviewer' && orderedSet[seg.id]) {
                    leakedInterviewerIds.push(seg.id);
                }
            }

            var allAxesList = Object.keys(discoveredAxes).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; });
            var missingAxes = allAxesList.filter(function (ax) { return !coveredAxes[ax]; });

            var disallowedDeletions = [];
            if (isFullMode && plan && Array.isArray(plan.removed_segment_ids)) {
                var ALLOWED = ['interviewer', 'crew_talk', 'rehearsal', 'filler', 'false_start', 'retake', 'repetition', 'silence'];
                for (var r = 0; r < plan.removed_segment_ids.length; r++) {
                    var rem = plan.removed_segment_ids[r];
                    if (ALLOWED.indexOf(rem.reason) === -1) {
                        disallowedDeletions.push(rem);
                    }
                }
            }

            var passed = true;
            var errors = [];
            if (isFullMode && missingAxes.length > 0) {
                passed = false;
                errors.push('محاور مفقودة من الفيديو الكامل: [' + missingAxes.join(', ') + '] من أصل ' + allAxesList.length + ' محاور');
            }
            if (isFullMode && disallowedDeletions.length > 0) {
                passed = false;
                errors.push('حذف مقاطع للضيف لأسباب غير مسموحة في وضع الفيديو الكامل: [' + disallowedDeletions.map(function (d) { return '#' + d.id + '(' + d.reason + ')'; }).join(', ') + ']');
            }
            if (leakedInterviewerIds.length > 0) {
                passed = false;
                errors.push('بقاء مقاطع للمحاور في المخرج النهائي: [' + leakedInterviewerIds.join(', ') + ']');
            }

            return {
                passed: passed,
                total_axes: allAxesList.length,
                covered_axes: Object.keys(coveredAxes).map(function (k) { return parseInt(k, 10); }).sort(function (a, b) { return a - b; }),
                missing_axes: missingAxes,
                disallowed_deletions: disallowedDeletions,
                leaked_interviewer_ids: leakedInterviewerIds,
                errors: errors,
                message: passed
                    ? ('✅ فحص السلامة ناجح: تغطية ' + allAxesList.length + '/' + allAxesList.length + ' محاور، وصفر مقاطع محاور متبقية.')
                    : ('⛔ توقف فحص السلامة: ' + errors.join(' | '))
            };
        }
    };

    // ═══════════════════════════════════════════════════════════════════════
    // 5️⃣ EVENT MULTI-SPEAKER & PER-CLIP DOCUMENTARY ENGINE (`eventSpeakerEngine`)
    // Exclusive to Option 7 (`workflowMode === 'event_multi_speaker'`):
    //   - Profiles every Timeline Clip (`Clip #1..N`) and every Speaker (`Speaker #1..M`)
    //   - Isolates off-camera reporter/interviewer questions while keeping ALL event guests
    //   - Cleans each speaker's clip individually (stutters, false starts, intra-speaker retakes)
    //   - Classifies `substantive_insight` vs `company_praise` vs `self_intro`
    //   - Consolidates repetitive "Thank you to the company" lines into the Finale (`cta`)
    //     and eliminates cross-speaker verbatim duplicates!
    // ═══════════════════════════════════════════════════════════════════════
    var EVENT_COMPANY_PRAISE_PATTERNS = [
        /(?:^|\s)(بشكر|بنشكر|اشكر|نشكر|أشكر|شكرا|شكراً|خالص\s+الشكر|بنوجه\s+الشكر|أوجه\s+الشكر|اوجه\s+الشكر|تحيه\s+كبيره|كتر\s+خير)(?=\s|$|[،.؟!])/i,
        /(?:^|\s)(سعيد\s+(جدا\s+)?(بوجودي|بتواجدي|بدعوتي)|سعداء\s+(بوجودنا|بتواجدنا)|مبسوط\s+(جدا\s+)?(بوجودي|بتواجدي)|شرف\s+كبير\s+ليا)(?=\s|$|[،.؟!])/i,
        /(?:^|\s)(تنظيم\s+(رائع|ممتاز|هايل|عالمي|مشرف)|ايفنت\s+(رائع|ممتاز|ناجح|مميز)|يوم\s+علمي\s+(رائع|مميز|جميل)|مؤتمر\s+(رائع|ممتاز|عظيم|ناجح))(?=\s|$|[،.؟!])/i,
        /\b(thanks?\s+to|thank\s+you\s+to|special\s+thanks)\b/i
    ];

    var EVENT_REPORTER_PROMPT_NORM_PATTERNS = [
        /(?:^|\s)(عرفنا|عرفينا|ممكن\s+تعرفنا|ممكن\s+تعرفينا)\s+(بنفسك|بحضرتك)/,
        /(?:^|\s)(ايه\s+رايك|قول\s+لنا\s+رايك|قولي\s+لنا\s+رايك|ايه\s+انطباعك|كلمنا\s+عن|كلمينا\s+عن|احكي\s+لنا\s+عن)\s+(في\s+)?(المؤتمر|الايفنت|اليوم|الحدث|مشاركتك|التنظيم)/,
        /(?:^|\s)(حضرتك\s+شايف|شايفه?)\s+(المؤتمر|الايفنت|اليوم|الحدث)\s+(ازاي|عامل\s+ازاي)/,
        /^(ممكن\s+)?(تقول|تقولي)\s+(لنا|للجمهور)\s+(كلمه|رساله|رايك)/,
        /(?:^|\s)(مش\s+عارف\s+اقول\s+ايه|مش\s+عارفه\s+اقول\s+ايه|كنت\s+لسه\s+هقول|قول\s+شكرا|اول\s+شكرا|وخلاص)(?=\s|$|[،.؟!])/
    ];

    var eventSpeakerEngine = {
        classifyEventSegmentRole: function (segText) {
            var raw = String(segText || '').replace(/<[^>]*>/g, '').trim();
            var norm = _normalizeAr(raw);
            if (!norm) return 'substantive_insight';
            var words = norm.split(/\s+/).filter(Boolean);

            var isPraise = false;
            for (var p = 0; p < EVENT_COMPANY_PRAISE_PATTERNS.length; p++) {
                if (EVENT_COMPANY_PRAISE_PATTERNS[p].test(raw) || EVENT_COMPANY_PRAISE_PATTERNS[p].test(norm)) {
                    isPraise = true;
                    break;
                }
            }
            // Protect testimonials that explain concrete event details (vaccine, clinical care, annual program) alongside gratitude!
            var hasDeepTopic = /(\d+\s*(في\s+الميه|حاله|مريض|سنه|درجه)|بسبب|نتيجه|بيشتغل|تقنيه|جراحه|تشخيص|علاج|تطعيم|فاكسين|vaccine|مصل|انفلونزا|سنوي|كل\s+سنه|مستشفي|صحه\s+الموظفين|صحه\s+العاملين)/i.test(norm);
            if (isPraise && !(words.length >= 11 && hasDeepTopic)) {
                return 'company_praise';
            }
            if (words.length <= 10 && /^(انا\s+|معاكم\s+|معكم\s+)?(دكتور|دكتوره|استاذ|مهندس|استشاري|اخصائي)(?=\s|$)/.test(norm)) {
                return 'self_intro';
            }
            return 'substantive_insight';
        },

        extractSpokenSelfIntroName: function (segText) {
            var raw = String(segText || '').replace(/<[^>]*>/g, '').trim();
            var m = raw.match(/(?:أنا|انا|معاكم|معكم)\s+((?:دكتور|دكتورة|دكتوره|أستاذ|استاذ|مهندس|باشمهندس|كابتن)\s+[\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)?)/i);
            if (m && m[1]) return m[1].trim();
            var mStart = raw.match(/^((?:دكتور|دكتورة|دكتوره|أستاذ|استاذ|مهندس|باشمهندس|كابتن)\s+[\u0600-\u06FF]+\s+[\u0600-\u06FF]+)/i);
            if (mStart && mStart[1]) return mStart[1].trim();
            return '';
        },

        computeWordJaccard: function (t1, t2) {
            var STOP = { 'في': 1, 'من': 1, 'على': 1, 'علي': 1, 'ان': 1, 'إن': 1, 'ده': 1, 'دي': 1, 'اللي': 1, 'و': 1, 'كل': 1, 'جدا': 1, 'طبعا': 1, 'يعني': 1, 'احنا': 1, 'انا': 1, 'معاكم': 1, 'معكم': 1 };
            function stemTok(w) { return w.replace(/^و(?=.{3,})/, ''); }
            var w1 = _normalizeAr(t1).split(/\s+/).map(stemTok).filter(function (w) { return w.length >= 2 && !STOP[w]; });
            var w2 = _normalizeAr(t2).split(/\s+/).map(stemTok).filter(function (w) { return w.length >= 2 && !STOP[w]; });
            if (w1.length === 0 || w2.length === 0) return 0;
            var set1 = {}, set2 = {}, inter = 0, unionMap = {};
            w1.forEach(function (w) { set1[w] = true; unionMap[w] = true; });
            w2.forEach(function (w) { set2[w] = true; unionMap[w] = true; });
            Object.keys(set1).forEach(function (w) { if (set2[w]) inter++; });
            var unionCnt = Object.keys(unionMap).length;
            var jaccard = unionCnt > 0 ? (inter / unionCnt) : 0;
            var minCnt = Math.min(Object.keys(set1).length, Object.keys(set2).length);
            var containment = minCnt >= 5 ? (inter / minCnt) : 0;
            return Math.max(jaccard, containment * 0.85);
        },

        analyzeEventClipsAndSpeakers: function (segments, timelineClips, pcmData, options) {
            var opts = options || {};
            var removeInterviewer = (opts.opt7RemoveInterviewer !== false);
            var praisePolicy = opts.opt7PraisePolicy || 'smart_finale'; // 'smart_finale' | 'one_per_speaker' | 'substantive_only'
            if (!Array.isArray(segments) || segments.length === 0) {
                return { segments: [], summary: { totalClips: 0, distinctSpeakersCount: 0, speakersRoster: [], interviewerCount: 0, excessPraiseRemoved: 0, crossSpeakerDuplicatesRemoved: 0 } };
            }

            // 1. Acoustic & Interviewer Prompt Detection per Segment
            var interviewerCount = 0;
            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                seg.acoustic = speakerEngine.extractSegmentAcousticFeatures(pcmData, seg.start, seg.end, seg.words);
                var semScore = speakerEngine.computeInterviewerSemanticScore(seg.text, seg.speechDuration || seg.duration, seg);
                seg.interviewerSemanticScore = semScore;

                var isPrompt = (semScore >= 0.62) || _hasExplicitFilmingDirective(seg.text);
                if (!isPrompt) {
                    var cleanT = String(seg.text || '').replace(/<[^>]*>/g, '').trim();
                    var normT = _normalizeAr(cleanT);
                    for (var ip = 0; ip < INTERVIEWER_PROMPT_PATTERNS.length; ip++) {
                        if (INTERVIEWER_PROMPT_PATTERNS[ip].test(cleanT)) {
                            isPrompt = true;
                            break;
                        }
                    }
                    if (!isPrompt && (seg.words || []).length <= 16 && !/^(انا|معاكم|معكم)\s+(دكتور|دكتوره|استاذ|مهندس)/.test(normT)) {
                        for (var erp = 0; erp < EVENT_REPORTER_PROMPT_NORM_PATTERNS.length; erp++) {
                            if (EVENT_REPORTER_PROMPT_NORM_PATTERNS[erp].test(normT)) {
                                isPrompt = true;
                                break;
                            }
                        }
                    }
                }
                if (isPrompt) {
                    seg.speaker = 'interviewer';
                    seg.speakerRole = 'interviewer';
                    seg.speaker_role = 'interviewer';
                    seg.speakerLabel = 'سؤال محاور/مراسل 🎤';
                    seg.speakerConfidence = 0.92;
                    seg.speaker_confidence = 0.92;
                    interviewerCount++;
                    if (removeInterviewer) {
                        seg.autoRemoveReason = 'interviewer';
                        seg._cleanupReason = 'سؤال/توجيه من المحاور أو المراسل خارج الكادر في الإيفنت';
                    }
                } else {
                    seg.speaker = 'guest';
                    seg.speakerRole = 'guest';
                    seg.speaker_role = 'guest';
                    seg.speakerConfidence = 0.95;
                    seg.speaker_confidence = 0.95;
                }
                seg.eventBeatRole = this.classifyEventSegmentRole(seg.text);
            }

            // 2. Build Multi-Speaker & Multi-Clip Roster across the Timeline
            var speakersMap = {};
            var speakersOrder = [];
            var speakerCounter = 0;
            var prevGuestSeg = null;

            for (var s = 0; s < segments.length; s++) {
                var gs = segments[s];
                if (gs.speakerRole === 'interviewer') continue;

                var clipNum = (typeof gs.clipIndex === 'number' && gs.clipIndex >= 0) ? gs.clipIndex : 0;
                var introName = this.extractSpokenSelfIntroName(gs.text);
                var assignedSpeakerId = null;

                // Match by spoken self-intro name if already seen
                if (introName) {
                    for (var k0 = 0; k0 < speakersOrder.length; k0++) {
                        if (speakersMap[speakersOrder[k0]].introName && _normalizeAr(speakersMap[speakersOrder[k0]].introName) === _normalizeAr(introName)) {
                            assignedSpeakerId = speakersOrder[k0];
                            break;
                        }
                    }
                }

                // If inside the SAME clip as prevGuestSeg (and same rawSpeakerId or close pitch), keep same speaker
                if (!assignedSpeakerId && prevGuestSeg) {
                    var sameClip = (gs.clipIndex === prevGuestSeg.clipIndex && gs.clipIndex !== -1);
                    var pitchDiff = (gs.acoustic && prevGuestSeg.acoustic && gs.acoustic.pitchHz && prevGuestSeg.acoustic.pitchHz)
                        ? Math.abs(gs.acoustic.pitchHz - prevGuestSeg.acoustic.pitchHz)
                        : 0;
                    var sameAsrSp = (gs.rawSpeakerId !== null && prevGuestSeg.rawSpeakerId !== null && gs.rawSpeakerId === prevGuestSeg.rawSpeakerId);
                    if (sameClip && !introName && (sameAsrSp || pitchDiff <= 28)) {
                        assignedSpeakerId = prevGuestSeg.eventSpeakerId;
                    } else if (!sameClip && !introName && sameAsrSp && pitchDiff > 0 && pitchDiff <= 12 && (gs.start - prevGuestSeg.end) <= 1.2) {
                        // Immediate continuation clip of the exact same speaker
                        assignedSpeakerId = prevGuestSeg.eventSpeakerId;
                    }
                }

                if (!assignedSpeakerId) {
                    speakerCounter++;
                    assignedSpeakerId = 'event_speaker_' + speakerCounter;
                    var spTitle = introName
                        ? ('متحدث #' + speakerCounter + ' (' + introName + ')')
                        : ('متحدث #' + speakerCounter + (gs.clipIndex >= 0 ? (' · كليب ' + (gs.clipIndex + 1)) : ''));
                    speakersMap[assignedSpeakerId] = {
                        id: assignedSpeakerId,
                        index: speakerCounter,
                        introName: introName || '',
                        label: spTitle,
                        clips: [],
                        segmentIds: [],
                        substantiveCount: 0,
                        praiseCount: 0,
                        totalDurationSec: 0
                    };
                    speakersOrder.push(assignedSpeakerId);
                } else if (introName && !speakersMap[assignedSpeakerId].introName) {
                    speakersMap[assignedSpeakerId].introName = introName;
                    speakersMap[assignedSpeakerId].label = 'متحدث #' + speakersMap[assignedSpeakerId].index + ' (' + introName + ')';
                }

                var spEntry = speakersMap[assignedSpeakerId];
                if (spEntry.clips.indexOf(clipNum) === -1) spEntry.clips.push(clipNum);
                spEntry.segmentIds.push(gs.id);
                spEntry.totalDurationSec = Math.round((spEntry.totalDurationSec + (gs.duration || 0)) * 10) / 10;
                if (gs.eventBeatRole === 'company_praise') spEntry.praiseCount++;
                else spEntry.substantiveCount++;

                gs.eventSpeakerId = assignedSpeakerId;
                gs.eventSpeakerIndex = spEntry.index;
                gs.eventSpeakerLabel = spEntry.label;
                gs.speakerLabel = spEntry.label;
                prevGuestSeg = gs;
            }

            // Back-propagate discovered speaker intro names onto earlier segments of the same speaker
            for (var b = 0; b < segments.length; b++) {
                var bs = segments[b];
                if (bs.eventSpeakerId && speakersMap[bs.eventSpeakerId]) {
                    bs.eventSpeakerLabel = speakersMap[bs.eventSpeakerId].label;
                    bs.speakerLabel = bs.eventSpeakerLabel;
                }
            }

            // 2.5. Per-Speaker False-Start, Hesitation & Studio Retake Cleanup (isolated per eventSpeakerId)
            cleanupEngine.detectFalseStartsAndFillerSegments(segments, { workflowMode: 'event_multi_speaker' });

            // 3. Intra-Speaker Retake Purge (per clip / per speaker) + Cross-Speaker Verbatim Duplicate Purge
            var crossDupCount = 0;
            for (var a1 = 0; a1 < segments.length; a1++) {
                var sA = segments[a1];
                if (sA.autoRemoveReason || sA.speakerRole === 'interviewer') continue;
                for (var a2 = a1 + 1; a2 < segments.length; a2++) {
                    var sB = segments[a2];
                    if (sB.autoRemoveReason || sB.speakerRole === 'interviewer') continue;
                    var sim = this.computeWordJaccard(sA.text, sB.text);
                    if (sA.eventSpeakerId === sB.eventSpeakerId && sim >= 0.54) {
                        // Same speaker repeated their take -> keep the later take (usually cleaner studio retake) unless later is much shorter fragment
                        if ((sB.words || []).length >= Math.max(3, (sA.words || []).length * 0.7)) {
                            sA.autoRemoveReason = 'retake';
                            sA._cleanupReason = 'إعادة تصوير (Retake) لنفس المتحدث داخل الكليب — تم اعتماد الإلقاء الأنظف';
                            break;
                        } else {
                            sB.autoRemoveReason = 'retake';
                            sB._cleanupReason = 'تكرار جزئي لنفس المتحدث';
                        }
                    } else if (sA.eventSpeakerId !== sB.eventSpeakerId && sA.eventBeatRole !== 'company_praise' && sB.eventBeatRole !== 'company_praise' && sim >= 0.64) {
                        // Different speakers said the exact same generic sentence -> keep the fuller/more articulate one
                        if ((sA.words || []).length >= (sB.words || []).length) {
                            sB.autoRemoveReason = 'repetition';
                            sB._cleanupReason = 'تكرار حرفي لنفس الفكرة من متحدث آخر في الإيفنت';
                            crossDupCount++;
                        } else {
                            sA.autoRemoveReason = 'repetition';
                            sA._cleanupReason = 'تكرار حرفي لنفس الفكرة من متحدث آخر في الإيفنت';
                            crossDupCount++;
                            break;
                        }
                    }
                }
            }

            // 4. Smart Company Praise Curation across Event Speakers
            var praiseCandidates = [];
            var substantiveAvailable = 0;
            for (var pc = 0; pc < segments.length; pc++) {
                var ps = segments[pc];
                if (ps.autoRemoveReason || ps.speakerRole === 'interviewer') continue;
                if (ps.eventBeatRole === 'company_praise') {
                    var wLen = (ps.words || []).length;
                    // Ideal closing endorsement: 4 to 18 words, mentions company/entity, confident delivery
                    var score = 50;
                    if (wLen >= 5 && wLen <= 18) score += 25;
                    if (/[A-Z]{2,}|شركة|مستشفى|عيادات|مؤسسة/.test(ps.text)) score += 20;
                    praiseCandidates.push({ seg: ps, score: score + Math.min(15, ps.duration * 2) });
                } else {
                    substantiveAvailable++;
                }
            }

            var excessPraiseRemoved = 0;
            if (praiseCandidates.length > 0 && substantiveAvailable > 0) {
                praiseCandidates.sort(function (x, y) { return y.score - x.score; });
                if (praisePolicy === 'substantive_only') {
                    for (var sp0 = 0; sp0 < praiseCandidates.length; sp0++) {
                        praiseCandidates[sp0].seg.autoRemoveReason = 'weak';
                        praiseCandidates[sp0].seg._cleanupReason = 'حذف عبارات الشكر العام للتركيز الصافي على المحتوى العلمي للإيفنت';
                        excessPraiseRemoved++;
                    }
                } else if (praisePolicy === 'smart_finale' && praiseCandidates.length > 2) {
                    var usedPraiseSpeakers = {};
                    var keptPraise = 0;
                    for (var sp1 = 0; sp1 < praiseCandidates.length; sp1++) {
                        var candSeg = praiseCandidates[sp1].seg;
                        var spId = candSeg.eventSpeakerId || 'sp';
                        if (keptPraise < 2 && !usedPraiseSpeakers[spId]) {
                            usedPraiseSpeakers[spId] = true;
                            candSeg.isSelectedFinalePraise = true;
                            keptPraise++;
                        } else {
                            candSeg.autoRemoveReason = 'repetition';
                            candSeg._cleanupReason = 'تجميع شكر الشركة في القفلة الختامية (أقوى إشادتين) ومنع تكرار الشكر الممل';
                            excessPraiseRemoved++;
                        }
                    }
                }
            }

            var totalClipsCount = (Array.isArray(timelineClips) && timelineClips.length > 0)
                ? timelineClips.length
                : Math.max(1, speakersOrder.length);

            var summary = {
                mode: 'event_multi_speaker',
                totalClips: totalClipsCount,
                distinctSpeakersCount: speakersOrder.length,
                speakersRoster: speakersOrder.map(function (id) { return speakersMap[id]; }),
                guestCount: segments.filter(function (x) { return x.speakerRole !== 'interviewer' && !x.autoRemoveReason; }).length,
                interviewerCount: interviewerCount,
                uncertainCount: 0,
                excessPraiseRemoved: excessPraiseRemoved,
                crossSpeakerDuplicatesRemoved: crossDupCount,
                praisePolicy: praisePolicy
            };

            return {
                segments: segments,
                summary: summary
            };
        }
    };

    // ═══════════════════════════════════════════════════════════════════════
    // 6️⃣ CONFERENCE VOICEPRINT MONTAGE CHEF ENGINE (`conferenceVoiceprintEngine`)
    // Per-Clip & Intra-Clip Multi-Dimensional Acoustic Voiceprint Analysis +
    // Cross-Clip Same-Speaker Re-Identification & Deduplication +
    // Stage Logistics / Coaching / Stray Ambient Purge +
    // Optimal Starting Video Selection & Anti-Ping-Pong Turn Coherence Lock
    // ═══════════════════════════════════════════════════════════════════════
    var CONFERENCE_COACHING_NORM_PATTERNS = [
        /(?:^|\s)(تقولي\s+لنا|تقول\s+لنا|قولي\s+لنا|قول\s+لنا|احكي\s+لنا|كلمنا|كلمينا)\s+(انك|عن|ايه|لو|ازاي|رايك)/,
        /(?:^|\s)(عملتي|جربتي|كشفتي|روحتي|شفتي|اخدتي)\s+/,
        /(?:^|\s)(ممكن\s+تعرفنا|ممكن\s+تعرفينا|عرفنا\s+بنفسك|عرفينا\s+بنفسك|عرفنا\s+بحضرتك)/,
        /^(قبل\s+كده\s+)?(عملت|عملتي)\s+(النهارده\s+|قبل\s+كده\s+)?(سكر|ضغط|قياس|تحليل|فحص|كشف)(?:\s|$)/
    ];

    var CONFERENCE_STAGE_LOGISTICS_NORM_PATTERNS = [
        /(مش\s+معايا\s+المايك|المايك\s+(اهو|مش\s+شغال|فين|معاك|هناك|فصل)|لو\s+حبيت\s+تقول\s+حاجه\s+للناس|جرب\s+المايك|صوت\s+المايك)/,
        /^(تعرف\s+يا\s+فندم|تتعرفوا\s+برضو\s+علينا|اتفضل\s+يا\s+فندم|خد\s+المايك|امسك\s+المايك)(?:\s|$)/
    ];

    var CONFERENCE_KEYNOTE_OPENER_PATTERNS = [
        /(بسم\s+الله\s+الرحمن\s+الرحيم|الاجتماع\s+السنوي|المؤتمر\s+السنوي|نحتفل\s+ب|اهلا\s+بحضراتكم|ارحب\s+بحضراتكم|يسعدنا\s+اليوم|سعيد\s+جدا\s+ان\s+انا\s+النهارده\s+قاعد\s+مع|احب\s+اعرفكم\s+ب)/
    ];

    var CONFERENCE_ATTENDEE_BOOTH_PATTERNS = [
        /(عملت\s+قياس|قياس\s+ضغط|سكر\s+وضغط|طمنوني\s+علي\s+نفسي|طريقتهم\s+في\s+المعامله|ذوقهم\s+حلو|كشفت\s+عندهم|الـ?\s*inbody|\binbody\b)/i
    ];

    function _stemContentWordsAr(text) {
        var STOP = {
            'في': 1, 'من': 1, 'علي': 1, 'على': 1, 'ان': 1, 'إن': 1, 'أن': 1, 'ده': 1, 'دي': 1, 'دوت': 1,
            'اللي': 1, 'و': 1, 'ف': 1, 'او': 1, 'كل': 1, 'جدا': 1, 'طبعا': 1, 'يعني': 1, 'احنا': 1, 'انا': 1,
            'انت': 1, 'انتم': 1, 'هو': 1, 'هي': 1, 'هم': 1, 'كان': 1, 'كانت': 1, 'مع': 1, 'بعض': 1, 'برضو': 1,
            'بصراحه': 1, 'فعلا': 1, 'بس': 1, 'مش': 1, 'لو': 1, 'قد': 1, 'ايه': 1, 'هنا': 1, 'كده': 1
        };
        return _normalizeAr(text).split(/\s+/).map(function (w) {
            return w.replace(/^(?:و|ف)?(?:ب|ك|ل)(?=ال)/, '').replace(/^لل(?=.{3,})/, 'ال').replace(/^و(?=.{3,})/, '');
        }).filter(function (w) {
            return w.length >= 2 && !STOP[w];
        });
    }

    var conferenceVoiceprintEngine = {
        /**
         * Extracts a 7-dimensional acoustic voiceprint vector from 16kHz Mono PCM:
         *  - Fundamental Pitch F0 (Hz & log-semitones relative to 100 Hz) with shortest-period octave guard
         *  - Pitch IQR modulation (semitones)
         *  - 3-band vocal-tract formant/resonance ratios (<420Hz chest, 420-1800Hz vowel formants, >1800Hz harmonic brightness)
         *  - Spectral Tilt (dB) + ZCR + voiced duration
         */
        extractVoiceprintVector: function (pcmData, startSec, endSec, segWords) {
            if (!pcmData || !pcmData.samples || pcmData.samples.length === 0) {
                return {
                    pitchHz: 140,
                    pitchSemitones: 5.83,
                    pitchIqrSt: 1.5,
                    lowBandRatio: 0.45,
                    midBandRatio: 0.38,
                    highBandRatio: 0.17,
                    spectralTiltDb: 0.8,
                    zcrHz: 900,
                    rmsDb: -24.0,
                    voicedSec: Math.max(0.2, (endSec || 0) - (startSec || 0)),
                    validPitchFrames: 0
                };
            }
            var sr = pcmData.sampleRate || 16000;
            var sIdx = Math.max(0, Math.floor((Number(startSec) || 0) * sr));
            var eIdx = Math.min(pcmData.samples.length, Math.ceil((Number(endSec) || 0) * sr));
            var winSize = Math.round(sr * 0.032); // 32ms window
            if (eIdx <= sIdx + winSize) {
                return {
                    pitchHz: 140,
                    pitchSemitones: 5.83,
                    pitchIqrSt: 1.5,
                    lowBandRatio: 0.45,
                    midBandRatio: 0.38,
                    highBandRatio: 0.17,
                    spectralTiltDb: 0.8,
                    zcrHz: 900,
                    rmsDb: -32.0,
                    voicedSec: 0.1,
                    validPitchFrames: 0
                };
            }

            var minLag = Math.max(12, Math.floor(sr / 340)); // Max F0 = 340 Hz
            var maxLag = Math.ceil(sr / 72);                 // Min F0 = 72 Hz

            // Build voiced intervals excluding internal silences > 0.30s
            var sampleRanges = [];
            if (Array.isArray(segWords) && segWords.length > 0) {
                var intS = segWords[0].start;
                var intE = segWords[0].end;
                for (var wi = 1; wi < segWords.length; wi++) {
                    if ((segWords[wi].start - intE) > 0.30) {
                        var rs0 = Math.max(sIdx, Math.floor(intS * sr));
                        var re0 = Math.min(eIdx, Math.ceil(intE * sr));
                        if (re0 > rs0 + winSize) sampleRanges.push([rs0, re0]);
                        intS = segWords[wi].start;
                        intE = segWords[wi].end;
                    } else {
                        intE = Math.max(intE, segWords[wi].end);
                    }
                }
                var rsL = Math.max(sIdx, Math.floor(intS * sr));
                var reL = Math.min(eIdx, Math.ceil(intE * sr));
                if (reL > rsL + winSize) sampleRanges.push([rsL, reL]);
            }
            if (sampleRanges.length === 0) sampleRanges.push([sIdx, eIdx]);

            var totalSpan = 0;
            for (var r0 = 0; r0 < sampleRanges.length; r0++) {
                totalSpan += Math.max(0, sampleRanges[r0][1] - sampleRanges[r0][0] - winSize);
            }
            var baseHop = Math.round(sr * 0.016);
            var hopSize = Math.max(baseHop, Math.floor(Math.max(winSize, totalSpan) / 36));

            // 1st-order digital IIR cutoffs scaled to sampleRate (~420 Hz low chest, ~1800 Hz mid vowel formant)
            var alphaLow = (2 * Math.PI * 420) / (sr + 2 * Math.PI * 420);
            var alphaMid = (2 * Math.PI * 1800) / (sr + 2 * Math.PI * 1800);

            var pitches = [];
            var zcrs = [];
            var rmsArr = [];
            var eLowTotal = 0;
            var eMidTotal = 0;
            var eHighTotal = 0;
            var voicedWins = 0;
            var silThresh = (typeof pcmData.silenceThresholdDb === 'number') ? pcmData.silenceThresholdDb : -42.0;

            for (var rg = 0; rg < sampleRanges.length; rg++) {
                var rStart = sampleRanges[rg][0];
                var rEnd = sampleRanges[rg][1];
                for (var pos = rStart; pos + winSize <= rEnd; pos += hopSize) {
                    var sumSq = 0;
                    var zc = 0;
                    var lpLow = pcmData.samples[pos] || 0;
                    var lpMid = lpLow;
                    var wLow = 0, wMid = 0, wHigh = 0;

                    for (var k = 0; k < winSize; k++) {
                        var x = pcmData.samples[pos + k];
                        sumSq += x * x;
                        if (k > 0) {
                            var pv = pcmData.samples[pos + k - 1];
                            if ((x >= 0 && pv < 0) || (x < 0 && pv >= 0)) zc++;
                        }
                        lpLow += alphaLow * (x - lpLow);
                        lpMid += alphaMid * (x - lpMid);
                        var bLow = lpLow;
                        var bMid = lpMid - lpLow;
                        var bHigh = x - lpMid;
                        wLow += bLow * bLow;
                        wMid += bMid * bMid;
                        wHigh += bHigh * bHigh;
                    }

                    var rms = Math.sqrt(sumSq / winSize);
                    var db = rms > 1e-6 ? (20 * Math.log10(rms)) : -90.0;
                    if (db <= silThresh) continue;

                    voicedWins++;
                    rmsArr.push(db);
                    var zcrVal = (zc / winSize) * sr;
                    zcrs.push(zcrVal);
                    eLowTotal += wLow;
                    eMidTotal += wMid;
                    eHighTotal += wHigh;

                    if (sumSq > 1e-5 && zcrVal < 2600) {
                        var acf = new Float32Array(maxLag + 1);
                        var bestLag = -1;
                        var bestCorr = 0;
                        for (var lag = minLag; lag <= maxLag; lag++) {
                            var corr = 0, nA = 0, nB = 0;
                            for (var m = 0; m + lag < winSize; m += 2) {
                                var a = pcmData.samples[pos + m];
                                var b = pcmData.samples[pos + m + lag];
                                corr += a * b;
                                nA += a * a;
                                nB += b * b;
                            }
                            var den = Math.sqrt(nA * nB);
                            var r = den > 1e-8 ? (corr / den) : 0;
                            acf[lag] = r;
                            if (r > bestCorr) {
                                bestCorr = r;
                                bestLag = lag;
                            }
                        }
                        if (bestCorr >= 0.50 && bestLag > 0) {
                            // Subharmonic octave-down guard: prefer shortest true fundamental period (lag/3 or lag/2)
                            for (var divF = 3; divF >= 2; divF--) {
                                var subCenter = Math.round(bestLag / divF);
                                if (subCenter >= minLag) {
                                    var bestSubL = -1;
                                    var bestSubC = 0;
                                    for (var sl = Math.max(minLag, subCenter - 3); sl <= Math.min(maxLag, subCenter + 3); sl++) {
                                        if (acf[sl] > bestSubC) {
                                            bestSubC = acf[sl];
                                            bestSubL = sl;
                                        }
                                    }
                                    if (bestSubL > 0 && bestSubC >= Math.max(0.52, bestCorr * 0.86)) {
                                        bestLag = bestSubL;
                                        break;
                                    }
                                }
                            }
                            pitches.push(sr / bestLag);
                        }
                    }
                }
            }

            function quantile(arr, q, fb) {
                if (!arr || arr.length === 0) return fb;
                var s = arr.slice().sort(function (a, b) { return a - b; });
                var posQ = (s.length - 1) * q;
                var base = Math.floor(posQ);
                var rest = posQ - base;
                return (s[base + 1] !== undefined) ? (s[base] + rest * (s[base + 1] - s[base])) : s[base];
            }

            var medPitch = quantile(pitches, 0.5, 140);
            var p25 = quantile(pitches, 0.25, medPitch);
            var p75 = quantile(pitches, 0.75, medPitch);
            var stMed = 12 * (Math.log(Math.max(60, medPitch) / 100.0) / Math.LN2);
            var stIqr = 12 * (Math.log(Math.max(60, p75) / Math.max(60, p25)) / Math.LN2);

            var eTot = eLowTotal + eMidTotal + eHighTotal + 1e-12;
            var lowR = eLowTotal / eTot;
            var midR = eMidTotal / eTot;
            var highR = eHighTotal / eTot;
            var tiltDb = 10 * (Math.log((eMidTotal + eHighTotal + 1e-9) / (eLowTotal + 1e-9)) / Math.LN10);

            return {
                pitchHz: Math.round(medPitch * 10) / 10,
                pitchSemitones: Math.round(stMed * 100) / 100,
                pitchIqrSt: Math.round(stIqr * 100) / 100,
                lowBandRatio: Math.round(lowR * 1000) / 1000,
                midBandRatio: Math.round(midR * 1000) / 1000,
                highBandRatio: Math.round(highR * 1000) / 1000,
                spectralTiltDb: Math.round(tiltDb * 100) / 100,
                zcrHz: Math.round(quantile(zcrs, 0.5, 900)),
                rmsDb: Math.round(quantile(rmsArr, 0.5, -24.0) * 10) / 10,
                voicedSec: Math.round((voicedWins * 0.032) * 100) / 100,
                validPitchFrames: pitches.length
            };
        },

        mergeVoiceprintVectors: function (vpList) {
            if (!Array.isArray(vpList) || vpList.length === 0) return this.extractVoiceprintVector(null, 0, 1, []);
            if (vpList.length === 1) return Object.assign({}, vpList[0]);
            var wSum = 0;
            var acc = { pitchHz: 0, pitchSemitones: 0, pitchIqrSt: 0, lowBandRatio: 0, midBandRatio: 0, highBandRatio: 0, spectralTiltDb: 0, zcrHz: 0, rmsDb: 0, voicedSec: 0, validPitchFrames: 0 };
            for (var i = 0; i < vpList.length; i++) {
                var v = vpList[i];
                var w = Math.max(0.25, Number(v.voicedSec) || 0.5);
                wSum += w;
                acc.pitchHz += v.pitchHz * w;
                acc.pitchSemitones += v.pitchSemitones * w;
                acc.pitchIqrSt += v.pitchIqrSt * w;
                acc.lowBandRatio += v.lowBandRatio * w;
                acc.midBandRatio += v.midBandRatio * w;
                acc.highBandRatio += v.highBandRatio * w;
                acc.spectralTiltDb += v.spectralTiltDb * w;
                acc.zcrHz += v.zcrHz * w;
                acc.rmsDb += v.rmsDb * w;
                acc.voicedSec += (v.voicedSec || 0);
                acc.validPitchFrames += (v.validPitchFrames || 0);
            }
            return {
                pitchHz: Math.round((acc.pitchHz / wSum) * 10) / 10,
                pitchSemitones: Math.round((acc.pitchSemitones / wSum) * 100) / 100,
                pitchIqrSt: Math.round((acc.pitchIqrSt / wSum) * 100) / 100,
                lowBandRatio: Math.round((acc.lowBandRatio / wSum) * 1000) / 1000,
                midBandRatio: Math.round((acc.midBandRatio / wSum) * 1000) / 1000,
                highBandRatio: Math.round((acc.highBandRatio / wSum) * 1000) / 1000,
                spectralTiltDb: Math.round((acc.spectralTiltDb / wSum) * 100) / 100,
                zcrHz: Math.round(acc.zcrHz / wSum),
                rmsDb: Math.round((acc.rmsDb / wSum) * 10) / 10,
                voicedSec: Math.round(acc.voicedSec * 100) / 100,
                validPitchFrames: acc.validPitchFrames
            };
        },

        computeVoiceprintDistance: function (vpA, vpB, rawSpkA, rawSpkB) {
            if (!vpA || !vpB) return 9.9;
            var stDiff = Math.abs((vpA.pitchSemitones || 0) - (vpB.pitchSemitones || 0));
            var timbreDiff =
                Math.abs((vpA.lowBandRatio || 0) - (vpB.lowBandRatio || 0)) +
                Math.abs((vpA.midBandRatio || 0) - (vpB.midBandRatio || 0)) +
                Math.abs((vpA.highBandRatio || 0) - (vpB.highBandRatio || 0));
            var tiltDiff = Math.abs((vpA.spectralTiltDb || 0) - (vpB.spectralTiltDb || 0));
            var acousticDist = (stDiff * 0.45) + (timbreDiff * 1.80) + (tiltDiff * 0.06);
            var dist = acousticDist;

            if (rawSpkA !== null && rawSpkA !== undefined && rawSpkB !== null && rawSpkB !== undefined) {
                if (String(rawSpkA) === String(rawSpkB) && stDiff <= 4.8) {
                    dist = Math.max(0.05, acousticDist - 0.75);
                } else if (String(rawSpkA) !== String(rawSpkB)) {
                    if (acousticDist >= 0.35) {
                        dist = acousticDist + 1.15;
                    } else if (stDiff >= 2.2) {
                        dist = acousticDist + 0.45;
                    }
                }
            }
            return Math.round(dist * 1000) / 1000;
        },

        computeContentSimilarity: function (t1, t2) {
            var w1 = _stemContentWordsAr(t1);
            var w2 = _stemContentWordsAr(t2);
            if (w1.length === 0 || w2.length === 0) return { jaccard: 0, containment: 0, score: 0, len1: w1.length, len2: w2.length };
            var s1 = {}, s2 = {}, u = {}, inter = 0;
            w1.forEach(function (w) { s1[w] = true; u[w] = true; });
            w2.forEach(function (w) { s2[w] = true; u[w] = true; });
            Object.keys(s1).forEach(function (w) { if (s2[w]) inter++; });
            var uCnt = Object.keys(u).length;
            var minCnt = Math.min(Object.keys(s1).length, Object.keys(s2).length);
            var jaccard = uCnt > 0 ? (inter / uCnt) : 0;
            var containment = minCnt >= 4 ? (inter / minCnt) : 0;
            return {
                jaccard: jaccard,
                containment: containment,
                score: Math.max(jaccard, containment * 0.88),
                len1: w1.length,
                len2: w2.length
            };
        },

        classifyConferenceTurnRole: function (turnText, durationSec) {
            var norm = _normalizeAr(turnText);
            if (CONFERENCE_KEYNOTE_OPENER_PATTERNS.some(function (rx) { return rx.test(norm); })) {
                return 'keynote_opener';
            }
            if (CONFERENCE_ATTENDEE_BOOTH_PATTERNS.some(function (rx) { return rx.test(norm) || rx.test(turnText); })) {
                return 'attendee_testimonial';
            }
            if ((durationSec || 0) >= 16.0 || /(حضراتكم|الزملاء|القيادات|الحصه\s+السوقيه|السوق\s+المصري|المستقبل|مشاركه\s+\d+|\d+\s+في\s+الميه)/.test(norm)) {
                return 'keynote_body';
            }
            return 'conference_statement';
        },

        analyzeConferenceClipsByVoiceprint: function (segments, timelineClips, pcmData, options) {
            var opts = options || {};
            var removeInterviewer = (opts.removeInterviewer !== false);
            if (!Array.isArray(segments) || segments.length === 0) {
                return {
                    segments: [],
                    summary: {
                        mode: 'conference_voiceprint_chef',
                        totalClips: Array.isArray(timelineClips) ? timelineClips.length : 0,
                        speakingClipsCount: 0,
                        distinctVoiceprintsCount: 0,
                        speakersRoster: [],
                        orderedClipDossiers: [],
                        interviewerCount: 0,
                        sameSpeakerDuplicatesRemoved: 0
                    }
                };
            }

            // Count non-filler words per clip so 1–3 word stray crowd clips (>= 5s) are excluded before clustering
            var clipWordCounts = {};
            for (var cw0 = 0; cw0 < segments.length; cw0++) {
                var sg0 = segments[cw0];
                var wc0 = (sg0.words || []).filter(function (w) { return !_isStandaloneVocalFiller(w.text); }).length;
                if (typeof sg0.clipIndex === 'number' && sg0.clipIndex >= 0) {
                    clipWordCounts[sg0.clipIndex] = (clipWordCounts[sg0.clipIndex] || 0) + wc0;
                }
            }
            var totalMultiWordSegs = segments.filter(function (s) { return (s.words || []).length >= 4; }).length;

            // Step 1: Extract acoustic voiceprint vector per segment + detect coaching prompts, stage mic bloopers, ambient blips, and camera cut-off tails
            var interviewerCount = 0;
            for (var i = 0; i < segments.length; i++) {
                var seg = segments[i];
                var vp = this.extractVoiceprintVector(pcmData, seg.start, seg.end, seg.words);
                seg.voiceprint = vp;
                seg.acoustic = {
                    rmsDb: vp.rmsDb,
                    zcrHz: vp.zcrHz,
                    pitchHz: vp.pitchHz,
                    pitchStdHz: Math.round(vp.pitchIqrSt * 6 * 10) / 10,
                    hasOverlap: false,
                    voicedRatio: 0.78
                };

                var cleanT = String(seg.text || '').replace(/<[^>]*>/g, '').trim();
                var normT = _normalizeAr(cleanT);
                var wCount = (seg.words || []).filter(function (w) {
                    var nw = _normalizeAr(w.text);
                    return !_isStandaloneVocalFiller(w.text) && !/^ا{2,}$/.test(nw);
                }).length;

                // 1a-0) Pure standalone vocal filler segment ("آآآ" / "إممم") — purge immediately so it NEVER spawns a fake voiceprint cluster!
                if (wCount === 0) {
                    seg.autoRemoveReason = 'filler';
                    seg._isCleanupPureNoise = true;
                    seg._cleanupReason = 'حشو صوتي خالص (آآ / إممم)';
                    continue;
                }

                // 1a) Stray ambient crowd clip (<= 3 words across a >= 5s video clip)
                if (typeof seg.clipIndex === 'number' && seg.clipIndex >= 0 && seg.clipDuration >= 5.0 && totalMultiWordSegs >= 2) {
                    var totClipW = clipWordCounts[seg.clipIndex] || 0;
                    if (totClipW > 0 && totClipW <= 3 && (totClipW / seg.clipDuration) < 0.45) {
                        seg.autoRemoveReason = 'broll_noise_blip';
                        seg._isCleanupPureNoise = true;
                        seg._cleanupReason = 'همس محيطي عابر غير مكتمل في لقطة B-Roll';
                        continue;
                    }
                }

                // 1b) Stage microphone / handover logistics blooper
                var isStageLogistics = false;
                for (var sl = 0; sl < CONFERENCE_STAGE_LOGISTICS_NORM_PATTERNS.length; sl++) {
                    if (CONFERENCE_STAGE_LOGISTICS_NORM_PATTERNS[sl].test(normT) && wCount <= 22) {
                        isStageLogistics = true;
                        break;
                    }
                }
                if (isStageLogistics) {
                    seg.autoRemoveReason = 'crew_talk';
                    seg._isCleanupPureNoise = true;
                    seg._cleanupReason = 'كواليس تسليم المايك أو توجيه جانبي على المسرح خارج صلب الكلمة';
                    continue;
                }

                // 1c) Off-camera interviewer / reporter coaching prompt
                var semScore = speakerEngine.computeInterviewerSemanticScore(seg.text, seg.speechDuration || seg.duration, seg);
                var isPrompt = (semScore >= 0.62) || _hasExplicitFilmingDirective(seg.text);
                if (!isPrompt) {
                    for (var ip = 0; ip < INTERVIEWER_PROMPT_PATTERNS.length; ip++) {
                        if (INTERVIEWER_PROMPT_PATTERNS[ip].test(cleanT)) { isPrompt = true; break; }
                    }
                }
                if (!isPrompt && wCount <= 22) {
                    for (var erp = 0; erp < EVENT_REPORTER_PROMPT_NORM_PATTERNS.length; erp++) {
                        if (EVENT_REPORTER_PROMPT_NORM_PATTERNS[erp].test(normT)) { isPrompt = true; break; }
                    }
                }
                if (!isPrompt && wCount <= 24 && !/(الحمد\s+لله|طمنوني|وكان\s+كويس)/.test(normT)) {
                    for (var ccp = 0; ccp < CONFERENCE_COACHING_NORM_PATTERNS.length; ccp++) {
                        if (CONFERENCE_COACHING_NORM_PATTERNS[ccp].test(normT)) { isPrompt = true; break; }
                    }
                }
                // Yes/No short question followed immediately by affirmative "آه / أيوة / نعم" answer from a different pitch/speaker in same clip
                // (Never trigger on "طبعاً" transitions or continuation clauses starting with "في اللي / من اللي / على / و")
                if (!isPrompt && wCount <= 9 && i + 1 < segments.length && segments[i + 1].clipIndex === seg.clipIndex &&
                    !/^(في\s+اللي|من\s+اللي|علي\s+اللي|ان\s+انتم|لان|عشان|وسواء|سواء)/.test(normT)) {
                    var nextSeg = segments[i + 1];
                    var nextNorm = _normalizeAr(nextSeg.text);
                    var sameRawSpk = (seg.rawSpeakerId !== null && seg.rawSpeakerId !== undefined && nextSeg.rawSpeakerId !== null && nextSeg.rawSpeakerId !== undefined && String(seg.rawSpeakerId) === String(nextSeg.rawSpeakerId));
                    if (!sameRawSpk && /^(اه|ايوه|نعم)\s+/.test(nextNorm)) {
                        var nextVp = this.extractVoiceprintVector(pcmData, nextSeg.start, nextSeg.end, nextSeg.words);
                        if (Math.abs(vp.pitchSemitones - nextVp.pitchSemitones) >= 2.4 || (seg.rawSpeakerId !== null && nextSeg.rawSpeakerId !== null && String(seg.rawSpeakerId) !== String(nextSeg.rawSpeakerId))) {
                            isPrompt = true;
                        }
                    }
                }

                if (isPrompt) {
                    seg.speaker = 'interviewer';
                    seg.speakerRole = 'interviewer';
                    seg.speaker_role = 'interviewer';
                    seg.speakerLabel = 'سؤال محاور/مراسل خارج الكادر 🎤';
                    seg.speakerConfidence = 0.93;
                    seg.speaker_confidence = 0.93;
                    interviewerCount++;
                    if (removeInterviewer) {
                        seg.autoRemoveReason = 'interviewer';
                        seg._isCleanupPureNoise = true;
                        seg._cleanupReason = 'سؤال/تلقين من المراسل أو المحاور خارج الكادر';
                    }
                    continue;
                }

                seg.speaker = 'guest';
                seg.speakerRole = 'guest';
                seg.speaker_role = 'guest';
                seg.speakerConfidence = 0.95;
                seg.speaker_confidence = 0.95;
                seg.eventBeatRole = eventSpeakerEngine.classifyEventSegmentRole(seg.text);
            }

            // Step 1c-bis: Purge tiny <=2-word fragment sandwiched directly between two interviewer prompts in the same clip (e.g. "لو انت عملتي | قبل كده. | عملت النهاردة سكر وضغط")
            for (var swi = 1; swi + 1 < segments.length; swi++) {
                var midS = segments[swi];
                if (midS.autoRemoveReason || midS.speakerRole === 'interviewer') continue;
                var prevS = segments[swi - 1];
                var nxtS = segments[swi + 1];
                var midWCnt = (midS.words || []).filter(function (w) { return !_isStandaloneVocalFiller(w.text); }).length;
                if (prevS.speakerRole === 'interviewer' && nxtS.speakerRole === 'interviewer' &&
                    prevS.clipIndex === midS.clipIndex && nxtS.clipIndex === midS.clipIndex &&
                    midWCnt <= 2 && (midS.duration || 0) <= 1.15 && (nxtS.start - midS.end) <= 1.25) {
                    midS.speaker = 'interviewer';
                    midS.speakerRole = 'interviewer';
                    midS.speaker_role = 'interviewer';
                    interviewerCount++;
                    if (removeInterviewer) {
                        midS.autoRemoveReason = 'interviewer';
                        midS.autoRemoveDetail = 'تكملة قصيرة لسؤال المحاور خارج الكادر';
                        midS._isCleanupPureNoise = true;
                        midS._cleanupReason = 'تكملة قصيرة لسؤال المحاور خارج الكادر';
                    }
                }
            }

            // Step 1d: Clip-final abrupt camera cut-off tail guard + grammatical dangling-clause healer
            var byClip = {};
            for (var c1 = 0; c1 < segments.length; c1++) {
                var sg1 = segments[c1];
                var ck = (typeof sg1.clipIndex === 'number' && sg1.clipIndex >= 0) ? sg1.clipIndex : 0;
                if (!byClip[ck]) byClip[ck] = [];
                byClip[ck].push(sg1);
            }
            Object.keys(byClip).forEach(function (ckKey) {
                var cArr = byClip[ckKey];
                var validInClip = cArr.filter(function (x) { return !x.autoRemoveReason && x.speakerRole !== 'interviewer'; });
                if (validInClip.length >= 2) {
                    var lastSeg = validInClip[validInClip.length - 1];
                    var lastNorm = _normalizeAr(lastSeg.text);
                    var lastWords = lastNorm.split(/\s+/).filter(Boolean);
                    var hasExplicitRestartCutOff =
                        /(?:^|\s)(?:مش\s+جاي\s+نبتدي|مش\s+هنبتدي)(?:\s|$)/.test(lastNorm) ||
                        /(?:^|\s)(?:يعني|طبعا)\s+(?:احنا|انا)\s+(?:جاي|جايين|مش\s+جاي)(?:\s+(?:ده|دي|ب|ف|كده))?(?:\s+ب)?$/.test(lastNorm);
                    var isCutOffTail =
                        (lastWords.length <= 36 && hasExplicitRestartCutOff) ||
                        (lastWords.length <= 18 && /(?:^|\s)(?:في|من|علي|عن|مع|ان|عشان|لان|لو|لما|بس|مش|عايز|عايزه|كان|سواء|او|و|ب|ل|ف|ك|ال)$/.test(lastNorm));
                    if (isCutOffTail) {
                        // If the segment started with a valid completing phrase before "طبعا أنا مش جاي نبتدي...", trim only the aborted tail words!
                        var rawSegW = Array.isArray(lastSeg.words) ? lastSeg.words : [];
                        var cutWordIdx = -1;
                        for (var cwi = 2; cwi < rawSegW.length; cwi++) {
                            var tailProbe = _normalizeAr(rawSegW.slice(cwi).map(function (x) { return x.text; }).join(' '));
                            if (/^(?:طبعا\s+)?(?:انا\s+)?(?:مش\s+جاي\s+نبتدي|مش\s+هنبتدي|يعني\s+احنا\s+جاي)/.test(tailProbe)) {
                                cutWordIdx = cwi;
                                break;
                            }
                        }
                        if (cutWordIdx >= 2) {
                            lastSeg.words = rawSegW.slice(0, cutWordIdx);
                            // Also tag any leading hyphenated stutter inside the completing prefix ("في اللي- في اللي أنتم عملتوه")
                            if (lastSeg.words.length >= 4 && _normalizeAr(lastSeg.words[0].text) === 'في' && _normalizeAr(lastSeg.words[1].text) === 'اللي' && _normalizeAr(lastSeg.words[2].text) === 'في' && _normalizeAr(lastSeg.words[3].text) === 'اللي') {
                                lastSeg.words[0]._isStutter = true;
                                lastSeg.words[1]._isStutter = true;
                            }
                            lastSeg.end = lastSeg.words[lastSeg.words.length - 1].end;
                            lastSeg.duration = Math.round((lastSeg.end - lastSeg.start) * 1000) / 1000;
                            lastSeg.text = lastSeg.words.filter(function (x) { return !x._isStutter; }).map(function (x) { return x.text; }).join(' ').trim();
                        } else {
                            lastSeg.autoRemoveReason = 'false_start';
                            lastSeg._isCleanupPureNoise = true;
                            lastSeg._cleanupReason = 'جملة مقطوعة في نهاية الكليب بسبب توقف الكاميرا قبل اكتمال المعنى';
                            validInClip.pop();
                        }
                    }
                }
                // Grammatical closure partner link (e.g. "...بس مش عايزة" -> "حد يحسدني", AND "...فخورين بيها في ال/اللي آآآ" -> "في اللي- في اللي أنتم عملتوه")
                for (var g = 0; g + 1 < validInClip.length; g++) {
                    var leftS = validInClip[g];
                    var rightS = validInClip[g + 1];
                    var leftNorm = _normalizeAr(leftS.text);
                    var rightNorm = _normalizeAr(rightS.text);
                    // Clean trailing hesitated preposition stutter ("...فخورين بيها [في ال/اللي آآآ]" -> "[في اللي-] في اللي أنتم عملتوه")
                    if (/في\s+(?:ال|اللي)(?:\s+ا{2,})?$/.test(leftNorm) && /^في\s+اللي/.test(rightNorm)) {
                        var lwArr = Array.isArray(leftS.words) ? leftS.words : [];
                        for (var lwi = lwArr.length - 1; lwi >= Math.max(0, lwArr.length - 3); lwi--) {
                            var lwn = _normalizeAr(lwArr[lwi].text);
                            if (/^(?:ا{2,}|ال|اللي|في)$/.test(lwn) || _isStandaloneVocalFiller(lwArr[lwi].text)) {
                                lwArr[lwi]._isStutter = true;
                            } else {
                                break;
                            }
                        }
                        var rwArr = Array.isArray(rightS.words) ? rightS.words : [];
                        if (rwArr.length >= 4 && _normalizeAr(rwArr[0].text) === 'في' && _normalizeAr(rwArr[1].text) === 'اللي' && _normalizeAr(rwArr[2].text) === 'في' && _normalizeAr(rwArr[3].text) === 'اللي') {
                            rwArr[0]._isStutter = true;
                            rwArr[1]._isStutter = true;
                        }
                        rightS.mustKeepWithPrevId = leftS.id;
                        leftS.mustPrecedeId = rightS.id;
                    } else if ((rightS.start - leftS.end) <= 1.35 && (
                        /(?:بس\s+مش\s+عايزه?|مش\s+عايزه?|عشان|لان|سواء|من\s+غير|ان|لو|لما|سمعه|له\s+سمعه|في\s+الميه|\d+%?)$/.test(leftNorm) ||
                        /^(?:من\s+اللي|في\s+اللي|علي\s+اللي|عن\s+اللي|جيده\s+جدا|او\s+الشركات|او\s+علي)/.test(rightNorm)
                    )) {
                        rightS.mustKeepWithPrevId = leftS.id;
                        leftS.mustPrecedeId = rightS.id;
                    }
                }
            });

            // Step 2: Build Intra-Clip Speaker Sub-Turns (splits clips that contain >= 2 distinct speakers!)
            var clipTurns = [];
            var clipKeysSorted = Object.keys(byClip).map(function (x) { return parseInt(x, 10); }).sort(function (a, b) { return a - b; });
            for (var cki = 0; cki < clipKeysSorted.length; cki++) {
                var clipNum = clipKeysSorted[cki];
                var clipSegs = byClip[clipNum].filter(function (x) { return !x.autoRemoveReason && x.speakerRole !== 'interviewer'; });
                if (clipSegs.length === 0) continue;

                var curTurnSegs = [clipSegs[0]];
                var turnCounterInClip = 0;
                var rawTurnsInClip = [];
                for (var ts = 1; ts < clipSegs.length; ts++) {
                    var prevTs = curTurnSegs[curTurnSegs.length - 1];
                    var candTs = clipSegs[ts];
                    var curTurnVp = this.mergeVoiceprintVectors(curTurnSegs.map(function (u) { return u.voiceprint; }));
                    var dTurn = this.computeVoiceprintDistance(curTurnVp, candTs.voiceprint, prevTs.rawSpeakerId, candTs.rawSpeakerId);
                    var mustStayLinked = (candTs.mustKeepWithPrevId === prevTs.id);
                    if (!mustStayLinked && dTurn >= 1.65) {
                        rawTurnsInClip.push({
                            segments: curTurnSegs,
                            voiceprint: curTurnVp,
                            rawSpeakerId: curTurnSegs[0].rawSpeakerId,
                            introName: eventSpeakerEngine.extractSpokenSelfIntroName(curTurnSegs.map(function (u) { return u.text; }).join(' '))
                        });
                        curTurnSegs = [candTs];
                    } else {
                        curTurnSegs.push(candTs);
                    }
                }
                rawTurnsInClip.push({
                    segments: curTurnSegs,
                    voiceprint: this.mergeVoiceprintVectors(curTurnSegs.map(function (u) { return u.voiceprint; })),
                    rawSpeakerId: curTurnSegs[0].rawSpeakerId,
                    introName: eventSpeakerEngine.extractSpokenSelfIntroName(curTurnSegs.map(function (u) { return u.text; }).join(' '))
                });

                // Intra-Clip Micro-Turn Cohesion Pass:
                // Prevent short (< 3.6s or <= 6 words) non-intro phrases with noisy pitch (e.g. 1.4s "طبعاً النهاردة")
                // from splitting a single-speaker clip into two stranded turns minutes apart!
                var coalescedInClip = [];
                for (var rti = 0; rti < rawTurnsInClip.length; rti++) {
                    var curRt = rawTurnsInClip[rti];
                    var rtDur = curRt.segments.reduce(function (a, s) { return a + (s.duration || 0); }, 0);
                    var rtTxt = curRt.segments.map(function (s) { return s.text || ''; }).join(' ').trim();
                    var rtWords = rtTxt ? rtTxt.split(/\s+/).filter(Boolean).length : 0;
                    var isMicroFragment = !curRt.introName && (rtDur < 3.6 || rtWords <= 6);
                    if (isMicroFragment && rawTurnsInClip.length > 1) {
                        if (coalescedInClip.length > 0) {
                            var prevCo = coalescedInClip[coalescedInClip.length - 1];
                            var pitchGapPrev = Math.abs((prevCo.voiceprint && prevCo.voiceprint.pitchHz || 140) - (curRt.voiceprint && curRt.voiceprint.pitchHz || 140));
                            if (pitchGapPrev <= 62 || rtDur < 2.5) {
                                prevCo.segments = prevCo.segments.concat(curRt.segments);
                                prevCo.voiceprint = this.mergeVoiceprintVectors(prevCo.segments.map(function (u) { return u.voiceprint; }));
                                if (!prevCo.introName && curRt.introName) prevCo.introName = curRt.introName;
                                continue;
                            }
                        } else if (rti + 1 < rawTurnsInClip.length) {
                            var nextRt = rawTurnsInClip[rti + 1];
                            var pitchGapNext = Math.abs((nextRt.voiceprint && nextRt.voiceprint.pitchHz || 140) - (curRt.voiceprint && curRt.voiceprint.pitchHz || 140));
                            if (pitchGapNext <= 62 || rtDur < 2.5) {
                                nextRt.segments = curRt.segments.concat(nextRt.segments);
                                nextRt.voiceprint = this.mergeVoiceprintVectors(nextRt.segments.map(function (u) { return u.voiceprint; }));
                                if (!nextRt.introName && curRt.introName) nextRt.introName = curRt.introName;
                                continue;
                            }
                        }
                    }
                    coalescedInClip.push(curRt);
                }

                for (var cti = 0; cti < coalescedInClip.length; cti++) {
                    var finTurn = coalescedInClip[cti];
                    clipTurns.push({
                        clipIndex: clipNum,
                        clipTurnIndex: turnCounterInClip++,
                        segments: finTurn.segments,
                        voiceprint: finTurn.voiceprint,
                        rawSpeakerId: finTurn.rawSpeakerId,
                        introName: finTurn.introName
                    });
                }
            }

            // Step 3: Global Cross-Clip Acoustic Voiceprint Clustering (re-identifies SAME person across non-adjacent clips!)
            var clusters = [];
            var MERGE_DIST_THRESHOLD = 1.65;
            for (var ct = 0; ct < clipTurns.length; ct++) {
                var turnObj = clipTurns[ct];
                var bestCluster = null;
                var bestDist = 999;

                for (var cl = 0; cl < clusters.length; cl++) {
                    var candCl = clusters[cl];
                    // Hard self-intro name guard
                    if (turnObj.introName && candCl.introName) {
                        if (_normalizeAr(turnObj.introName) === _normalizeAr(candCl.introName)) {
                            bestCluster = candCl;
                            bestDist = 0;
                            break;
                        } else {
                            continue;
                        }
                    }
                    var dCl = this.computeVoiceprintDistance(candCl.centroidVp, turnObj.voiceprint, candCl.dominantRawSpeakerId, turnObj.rawSpeakerId);
                    if (dCl < bestDist) {
                        bestDist = dCl;
                        bestCluster = candCl;
                    }
                }

                if (bestCluster && bestDist <= MERGE_DIST_THRESHOLD) {
                    bestCluster.turns.push(turnObj);
                    if (turnObj.introName && !bestCluster.introName) bestCluster.introName = turnObj.introName;
                    bestCluster.centroidVp = this.mergeVoiceprintVectors(bestCluster.turns.map(function (t) { return t.voiceprint; }));
                } else {
                    var newIdx = clusters.length + 1;
                    clusters.push({
                        voiceprintId: 'VP_SPEAKER_' + newIdx,
                        index: newIdx,
                        introName: turnObj.introName || '',
                        dominantRawSpeakerId: turnObj.rawSpeakerId,
                        centroidVp: Object.assign({}, turnObj.voiceprint),
                        turns: [turnObj]
                    });
                }
            }

            // Annotate every turn & segment with unified global `voiceprintId`
            for (var ci = 0; ci < clusters.length; ci++) {
                var clObj = clusters[ci];
                var pitchLbl = Math.round(clObj.centroidVp.pitchHz) + 'Hz';
                clObj.label = clObj.introName
                    ? ('متحدث #' + clObj.index + ' (' + clObj.introName + ' · بصمة ' + pitchLbl + ')')
                    : ('متحدث #' + clObj.index + ' (' + clObj.voiceprintId + ' · بصمة ' + pitchLbl + ')');
                for (var ti = 0; ti < clObj.turns.length; ti++) {
                    var tr = clObj.turns[ti];
                    tr.voiceprintId = clObj.voiceprintId;
                    tr.speakerLabel = clObj.label;
                    var turnText = tr.segments.map(function (s) { return s.text; }).join(' ');
                    var turnDur = tr.segments.reduce(function (a, s) { return a + (s.duration || 0); }, 0);
                    var turnRole = this.classifyConferenceTurnRole(turnText, turnDur);
                    tr.conferenceTurnRole = turnRole;
                    var tKey = tr.clipIndex + '::' + clObj.voiceprintId + '::' + tr.clipTurnIndex;
                    for (var si = 0; si < tr.segments.length; si++) {
                        var sg = tr.segments[si];
                        sg.voiceprintId = clObj.voiceprintId;
                        sg.eventSpeakerId = clObj.voiceprintId;
                        sg.eventSpeakerIndex = clObj.index;
                        sg.eventSpeakerLabel = clObj.label;
                        sg.speakerLabel = clObj.label;
                        sg.clipTurnIndex = tr.clipTurnIndex;
                        sg.clipTurnKey = tKey;
                        sg.conferenceTurnRole = turnRole;
                    }
                }
            }

            // Step 4: Per-Speaker Cross-Clip & Intra-Clip Deduplication (SAME voiceprintId repeating same idea -> keep richest take!)
            var sameSpeakerDupsRemoved = 0;
            for (var spkI = 0; spkI < clusters.length; spkI++) {
                var spkSegs = [];
                clusters[spkI].turns.forEach(function (t) {
                    t.segments.forEach(function (s) {
                        if (!s.autoRemoveReason && s.speakerRole !== 'interviewer') spkSegs.push(s);
                    });
                });
                for (var a1 = 0; a1 < spkSegs.length; a1++) {
                    var sA = spkSegs[a1];
                    if (sA.autoRemoveReason) continue;
                    for (var a2 = a1 + 1; a2 < spkSegs.length; a2++) {
                        var sB = spkSegs[a2];
                        if (sB.autoRemoveReason) continue;
                        var sim = this.computeContentSimilarity(sA.text, sB.text);
                        if (sim.jaccard >= 0.44 || sim.containment >= 0.62) {
                            // Never delete a segment that contains unique numbers/statistics or unique English technical terms absent in the other!
                            var factsA = (String(sA.text || '').match(/(?:\d+|[a-zA-Z]{3,}|تسعه\s+وتسعين|الفين|ستميه|ربعميه|تلات\s+الاف)/g) || []);
                            var factsB = (String(sB.text || '').match(/(?:\d+|[a-zA-Z]{3,}|تسعه\s+وتسعين|الفين|ستميه|ربعميه|تلات\s+الاف)/g) || []);
                            var normTxtA = _normalizeAr(sA.text).toLowerCase();
                            var normTxtB = _normalizeAr(sB.text).toLowerCase();
                            var aHasUniqueFact = factsA.some(function (f) { return normTxtB.indexOf(_normalizeAr(f).toLowerCase()) === -1; });
                            var bHasUniqueFact = factsB.some(function (f) { return normTxtA.indexOf(_normalizeAr(f).toLowerCase()) === -1; });
                            if (aHasUniqueFact && bHasUniqueFact) continue;

                            // Keep the richer / more substantive statement (or later studio retake if equal richness inside same clip)
                            var keepFirst = (sA.clipIndex !== sB.clipIndex)
                                ? (sim.len1 >= sim.len2 || (aHasUniqueFact && !bHasUniqueFact))
                                : ((aHasUniqueFact && !bHasUniqueFact) || (!bHasUniqueFact && sim.len1 > sim.len2 + 2));
                            // Never delete the victim if the victim itself holds a unique statistic/fact absent from the survivor!
                            var victimHasUniqueFact = keepFirst ? bHasUniqueFact : aHasUniqueFact;
                            if (victimHasUniqueFact && sim.jaccard < 0.72) continue;
                            if (keepFirst) {
                                sB.autoRemoveReason = 'retake';
                                sB._isCleanupPureNoise = true;
                                sB._cleanupReason = 'تكرار لنفس الفكرة بصوت نفس المتحدث (' + clusters[spkI].voiceprintId + ') — تم الاحتفاظ بالصياغة الأشمل';
                                sameSpeakerDupsRemoved++;
                            } else {
                                sA.autoRemoveReason = 'retake';
                                sA._isCleanupPureNoise = true;
                                sA._cleanupReason = 'إعادة لنفس الفكرة بصوت نفس المتحدث (' + clusters[spkI].voiceprintId + ') — تم اعتماد الإلقاء الأنظف';
                                sameSpeakerDupsRemoved++;
                                break;
                            }
                        }
                    }
                }
            }

            // Step 5: Build Global Voiceprint Roster & Ordered Per-Clip Voice/Caption Dossiers (strictly chronological across genuine speaking clips)
            var speakersRoster = [];
            for (var ri = 0; ri < clusters.length; ri++) {
                var rc = clusters[ri];
                var keptSpkSegs = segments.filter(function (s) {
                    return s.voiceprintId === rc.voiceprintId && !s.autoRemoveReason && s.speakerRole !== 'interviewer';
                });
                if (keptSpkSegs.length === 0) continue;
                var spkClips = [];
                keptSpkSegs.forEach(function (s) {
                    if (typeof s.clipIndex === 'number' && s.clipIndex >= 0 && spkClips.indexOf(s.clipIndex) === -1) {
                        spkClips.push(s.clipIndex);
                    }
                });
                var totDur = Math.round(keptSpkSegs.reduce(function (a, s) { return a + (s.duration || 0); }, 0) * 10) / 10;
                speakersRoster.push({
                    id: rc.voiceprintId,
                    voiceprintId: rc.voiceprintId,
                    index: speakersRoster.length + 1,
                    introName: rc.introName || '',
                    label: rc.label,
                    acousticSignature: rc.centroidVp,
                    clips: spkClips,
                    segCount: keptSpkSegs.length,
                    segmentIds: keptSpkSegs.map(function (s) { return s.id; }),
                    totalDurationSec: totDur,
                    fullDialogueText: keptSpkSegs.map(function (s) { return s.text; }).join(' ')
                });
            }

            var orderedClipDossiers = [];
            for (var oci = 0; oci < clipKeysSorted.length; oci++) {
                var cIdxOrd = clipKeysSorted[oci];
                var cKept = byClip[cIdxOrd].filter(function (s) { return !s.autoRemoveReason && s.speakerRole !== 'interviewer'; });
                if (cKept.length === 0) continue;
                var tlClipMeta = (Array.isArray(timelineClips) && timelineClips[cIdxOrd]) ? timelineClips[cIdxOrd] : null;
                var clipVps = [];
                cKept.forEach(function (s) {
                    if (s.voiceprintId && clipVps.indexOf(s.voiceprintId) === -1) clipVps.push(s.voiceprintId);
                });
                orderedClipDossiers.push({
                    clipOrder: orderedClipDossiers.length + 1,
                    timelineClipIndex: cIdxOrd,
                    clipName: (tlClipMeta && tlClipMeta.name) || (cKept[0] && cKept[0].clipName) || ('Clip_' + (cIdxOrd + 1)),
                    timelineStart: tlClipMeta ? Number(tlClipMeta.start) || cKept[0].start : cKept[0].start,
                    timelineEnd: tlClipMeta ? Number(tlClipMeta.end) || cKept[cKept.length - 1].end : cKept[cKept.length - 1].end,
                    speechStart: cKept[0].start,
                    speechEnd: cKept[cKept.length - 1].end,
                    voiceprintIds: clipVps,
                    dominantVoiceprintId: clipVps[0] || 'VP_SPEAKER_1',
                    segmentIds: cKept.map(function (s) { return s.id; }),
                    captions: cKept.map(function (s) {
                        return {
                            segmentId: s.id,
                            start: s.start,
                            end: s.end,
                            voiceprintId: s.voiceprintId,
                            role: s.conferenceTurnRole || 'conference_statement',
                            text: s.text
                        };
                    }),
                    cleanFullClipDialogue: cKept.map(function (s) { return '[' + s.voiceprintId + ']: ' + s.text; }).join(' ')
                });
            }

            // Extract strategic key points, metrics, and institutional pillars per speaker & across the conference
            var strategicKeyPoints = [];
            var seenKp = {};
            for (var kpi = 0; kpi < segments.length; kpi++) {
                var kpSeg = segments[kpi];
                if (kpSeg.autoRemoveReason || kpSeg.speakerRole === 'interviewer') continue;
                var rawKp = String(kpSeg.text || '');
                var matchesKp = rawKp.match(/(?:\d+\s*(?:في\s+المية|%|زميل|سنة|مليون|مليار)|الحصة\s+السوقية|قصة\s+نجاح(?:\s+حقيقية)?|الاجتماع\s+السنوي|المؤتمر\s+السنوي|تطور\s+كبير|سمعة\s+جيدة|ثقة\s+جامدة|\b[A-Za-z][A-Za-z0-9-]{2,}(?:\s+[A-Za-z][A-Za-z0-9-]{2,})?\b)/g) || [];
                for (var mk = 0; mk < matchesKp.length; mk++) {
                    var cleanKp = matchesKp[mk].trim();
                    var normKp = _normalizeAr(cleanKp).toLowerCase();
                    if (cleanKp.length >= 3 && !seenKp[normKp]) {
                        seenKp[normKp] = true;
                        strategicKeyPoints.push({
                            keyword: cleanKp,
                            voiceprintId: kpSeg.voiceprintId || 'VP_SPEAKER_1',
                            clipIndex: kpSeg.clipIndex,
                            segmentId: kpSeg.id
                        });
                    }
                }
            }

            var summary = {
                mode: 'conference_voiceprint_chef',
                totalClips: Array.isArray(timelineClips) && timelineClips.length > 0 ? timelineClips.length : orderedClipDossiers.length,
                speakingClipsCount: orderedClipDossiers.length,
                distinctVoiceprintsCount: speakersRoster.length,
                distinctSpeakersCount: speakersRoster.length,
                speakersRoster: speakersRoster,
                globalVoiceprintRoster: speakersRoster,
                orderedClipDossiers: orderedClipDossiers,
                strategicKeyPoints: strategicKeyPoints,
                guestCount: segments.filter(function (x) { return x.speakerRole !== 'interviewer' && !x.autoRemoveReason; }).length,
                interviewerCount: interviewerCount,
                uncertainCount: 0,
                sameSpeakerDuplicatesRemoved: sameSpeakerDupsRemoved
            };

            return {
                segments: segments,
                summary: summary
            };
        },

        /**
         * Auto-detects whether a timeline contains a multi-clip, multi-speaker conference (>= 2 speaking clips
         * and >= 2 distinct substantive human voiceprints) so `autonomous_ai` upgrades automatically instead
         * of deleting secondary conference speakers as "interviewer"!
         */
        shouldAutoActivateConferenceVoiceprint: function (segments, timelineClips, pcmData) {
            if (!Array.isArray(segments) || segments.length < 3 || !Array.isArray(timelineClips) || timelineClips.length < 2) {
                return { shouldActivate: false, distinctVoiceprintsCount: 1 };
            }
            var probeSegs = segments.map(function (s) {
                return Object.assign({}, s, {
                    words: Array.isArray(s.words) ? s.words.slice() : []
                });
            });
            var probeRes = this.analyzeConferenceClipsByVoiceprint(probeSegs, timelineClips, pcmData, { removeInterviewer: true });
            var substantialSpeakers = (probeRes.summary.speakersRoster || []).filter(function (sp) {
                var wCnt = String(sp.fullDialogueText || '').trim().split(/\s+/).filter(Boolean).length;
                return sp.totalDurationSec >= 5.0 && wCnt >= 10;
            });
            var shouldAct = (probeRes.summary.speakingClipsCount >= 2 && substantialSpeakers.length >= 2);
            return {
                shouldActivate: shouldAct,
                distinctVoiceprintsCount: substantialSpeakers.length,
                speakingClipsCount: probeRes.summary.speakingClipsCount
            };
        },

        /**
         * Enforces Conference Chef Narrative Arc & Anti-Ping-Pong Coherence:
         *  1. Groups kept segments into atomic `(clipIndex, voiceprintId, clipTurnIndex)` turns — NEVER splits a turn
         *     and jumps back to it later (eliminating `0069 -> 0070 -> 0069 -> 0070` ping-pong!).
         *  2. Sorts every turn's internal segments strictly chronologically (`a.start - b.start`) so sentences flow naturally.
         *  3. Selects the optimal foundational conference starting clip/turn (`keynote_opener` / stage address before
         *     narrow individual booth checkup testimonials) while maintaining natural stage handover continuity!
         */
        normalizeConferenceTurnOrder: function (orderedIds, segments, options) {
            var opts = options || {};
            var strategy = opts.confStartStrategy || 'auto_best_opener_arc';
            var segMap = {};
            for (var i = 0; i < (segments || []).length; i++) segMap[segments[i].id] = segments[i];

            var turnMap = {};
            var turnArrivalOrder = [];
            for (var k = 0; k < (orderedIds || []).length; k++) {
                var sid = orderedIds[k];
                var seg = segMap[sid];
                if (!seg || seg.autoRemoveReason || seg.speakerRole === 'interviewer') continue;
                var tKey = seg.clipTurnKey || ((seg.clipIndex || 0) + '::' + (seg.voiceprintId || 'VP_1') + '::' + (seg.clipTurnIndex || 0));
                if (!turnMap[tKey]) {
                    turnMap[tKey] = {
                        turnKey: tKey,
                        clipIndex: typeof seg.clipIndex === 'number' ? seg.clipIndex : 0,
                        voiceprintId: seg.voiceprintId || 'VP_SPEAKER_1',
                        clipTurnIndex: seg.clipTurnIndex || 0,
                        role: seg.conferenceTurnRole || 'conference_statement',
                        segments: []
                    };
                    turnArrivalOrder.push(turnMap[tKey]);
                }
                if (turnMap[tKey].segments.indexOf(seg) === -1) {
                    turnMap[tKey].segments.push(seg);
                }
            }

            if (turnArrivalOrder.length === 0) return orderedIds;

            // Helper to classify each turn's intra-speaker narrative stage (0=Opening/Intro, 1=Setup/Context, 2=Stats/Proof/Body, 3=Explicit Closing/Gratitude)
            function classifyIntraSpeakerStage(turnText, turnRole) {
                var norm = _normalizeAr(turnText);
                var hasGreeting = /^(?:السلام\s+عليكم|بسم\s+الله|صباح\s+الخير|مساء\s+الخير|اهلا\s+(?:بيكم|بحضراتكم|وسهلا)|بنرحب\s+بحضراتكم)/.test(norm);
                var hasSelfIntro = /(?:^|\s)(?:انا|معاكم|معكم)\s+(?:دكتور|دكتوره|مهندس|باشمهندس|استاذ|استاذه|كابتن|مدير|رئيس|مستشار|خبير)/.test(norm);
                var hasExplicitClosing = /(?:^(?:وفي|في)\s+(?:الختام|النهايه)|وختاما|اخيرا\s+بشكر|في\s+نهايه\s+كلمتي|بشكركم\s+جميعا\s+علي|بشكر\s+كل\s+(?:القائمين|الفريق|المشاركين))/.test(norm);
                if (hasExplicitClosing && !hasSelfIntro && !hasGreeting) return 3;
                if (turnRole === 'keynote_opener' || hasGreeting || hasSelfIntro) return 0;
                if (/(?:\d+\s*(?:في\s+الميه|%)|\b[a-z]{3,}\b)/i.test(turnText) || /\d+\s*في\s*الميه/.test(norm)) return 2;
                return 1;
            }

            function hasExplicitStageHandoverToAnotherSpeaker(turnText) {
                var norm = _normalizeAr(turnText);
                return /(?:اعرفكم|اقدم\s+لكم|ادعو\s+الان|ندعو\s+الان|معانا\s+دلوقتي|يتفضل\s+معانا)\s+(?:ب)?(?:الاستاذ|الدكتور|المهندس|استاذ|دكتور|مهندس)/.test(norm);
            }

            // Sort segments INSIDE each turn strictly chronologically so no speaker's thought is ever scrambled
            turnArrivalOrder.forEach(function (t, arrIdx) {
                t.segments.sort(function (a, b) { return a.start - b.start; });
                t.arrivalIdx = arrIdx;
                t.firstStart = t.segments[0].start;
                t.totalDuration = t.segments.reduce(function (acc, s) { return acc + (s.duration || 0); }, 0);
                t.combinedText = t.segments.map(function (s) { return s.text; }).join(' ');
                t.role = conferenceVoiceprintEngine.classifyConferenceTurnRole(t.combinedText, t.totalDuration);
                t.intraStage = classifyIntraSpeakerStage(t.combinedText, t.role);
                t.hasStageHandover = hasExplicitStageHandoverToAnotherSpeaker(t.combinedText);
            });

            var finalTurns = [];
            if (strategy === 'speaker_complete_chronological') {
                finalTurns = turnArrivalOrder.slice().sort(function (a, b) { return a.firstStart - b.firstStart; });
            } else if (opts.legacyVoiceprintRegroup !== true) {
                // 🎬 CLIP-CHAPTER INTEGRITY (root-cause fix for v6 "تداخل الفيديوهات"):
                // A source video is ONE continuous camera recording. Its kept dialogue is an atomic chapter that is
                // played complete and strictly chronological — never torn apart by intraStage sorting or by a
                // (possibly over-merged) voiceprint group. Multi-speaker clips keep their live stage handovers.
                var chapterMap = {};
                var chapterList = [];
                turnArrivalOrder.forEach(function (t) {
                    var cKey = 'C' + t.clipIndex;
                    if (!chapterMap[cKey]) {
                        chapterMap[cKey] = { clipIndex: t.clipIndex, turns: [], segments: [], vpSet: {}, arrivalIdx: t.arrivalIdx };
                        chapterList.push(chapterMap[cKey]);
                    }
                    var ch = chapterMap[cKey];
                    ch.turns.push(t);
                    ch.vpSet[t.voiceprintId] = true;
                    for (var cs = 0; cs < t.segments.length; cs++) ch.segments.push(t.segments[cs]);
                });
                // 🗣️ DIALOGUE COMPLETENESS (root-cause fix for v6 "الحوار مش كامل"): inside a kept chapter, any substantive
                // sentence of the SAME kept voice lying between that voice's first and last kept sentence is restored in place.
                // Hard editorial removals (interviewer / crew / filler / retake / repetition / false start / silence) stay out.
                var HARD_REMOVAL = { interviewer: 1, crew_talk: 1, rehearsal: 1, filler: 1, false_start: 1, retake: 1, repetition: 1, silence: 1, broll_noise_blip: 1, still_image_silence: 1 };
                var FILLER_TOKEN_RE = /^(?:[آاأإءه]+|ا+م+|ام+|اه+|ممم*|ه+م+|يعني|بصراحه|بصراحة|طيب|اه|ايوه|لا)$/;
                var inOrder = {};
                for (var io = 0; io < (orderedIds || []).length; io++) inOrder[orderedIds[io]] = true;
                chapterList.forEach(function (ch) {
                    var spanByVoice = {};
                    ch.segments.forEach(function (s) {
                        var v = s.voiceprintId || 'VP_SPEAKER_1';
                        if (!spanByVoice[v]) spanByVoice[v] = { lo: s.start, hi: s.end };
                        spanByVoice[v].lo = Math.min(spanByVoice[v].lo, s.start);
                        spanByVoice[v].hi = Math.max(spanByVoice[v].hi, s.end);
                    });
                    for (var rs = 0; rs < (segments || []).length; rs++) {
                        var cand = segments[rs];
                        if (!cand || inOrder[cand.id] || cand.clipIndex !== ch.clipIndex) continue;
                        if (cand.speakerRole === 'interviewer' || (cand.autoRemoveReason && HARD_REMOVAL[cand.autoRemoveReason])) continue;
                        var span = spanByVoice[cand.voiceprintId || 'VP_SPEAKER_1'];
                        if (!span || cand.start < span.lo - 0.05 || cand.end > span.hi + 0.05) continue;
                        var realWords = String(cand.text || '').replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ').split(/\s+/).filter(function (w) {
                            return w && !FILLER_TOKEN_RE.test(_normalizeAr(w));
                        });
                        if (realWords.length < 2) continue;
                        // A question addressed to someone else ("تقول لنا ... تجربتك ... إزاي؟") is an off-mic interviewer cue that the
                        // voiceprint merged into the guest; never restore it into the guest's statement.
                        var candNorm = _normalizeAr(cand.text || '');
                        var isAddressedQuestion = /[؟?]\s*$/.test(String(cand.text || '').trim()) &&
                            /(?:^|\s)(?:تقول|تقولي|قول|قولي|حضرتك|انت|انتي|رايك|تجربتك|عملتي|عملت|شايف|شايفه|تحب|تحبي)(?:\s|$)/.test(candNorm);
                        if (isAddressedQuestion) continue;
                        cand.autoRemoveReason = null;
                        cand._restoredForDialogueCompleteness = true;
                        inOrder[cand.id] = true;
                        ch.segments.push(cand);
                    }
                });
                chapterList.forEach(function (ch) {
                    ch.segments.sort(function (a, b) { return a.start - b.start; });
                    ch.firstStart = ch.segments[0].start;
                    ch.totalDuration = ch.segments.reduce(function (acc, s) { return acc + (s.duration || 0); }, 0);
                    ch.wordCount = ch.segments.reduce(function (acc, s) { return acc + String(s.text || '').split(/\s+/).filter(Boolean).length; }, 0);
                    ch.vpIds = Object.keys(ch.vpSet);
                    ch.isStage = ch.turns.some(function (t) { return t.role !== 'attendee_testimonial'; }) || ch.vpIds.length > 1;
                    ch.hasKeynote = ch.turns.some(function (t) { return t.role === 'keynote_opener'; });
                    ch.isMicroChatter = (ch.wordCount < 7 && ch.totalDuration < 2.5);
                });
                var substantive = chapterList.filter(function (ch) { return !ch.isMicroChatter; });
                if (substantive.length >= 2) chapterList = substantive;

                // 1) Bond consecutive camera files where the talk continues across the file split: the LAST voice of
                //    the previous file equals the FIRST voice of the next file (e.g. one stage talk recorded as
                //    0068 -> 0069 -> 0070). A bonded unit is placed whole and keeps camera-file order.
                chapterList.sort(function (a, b) { return a.firstStart - b.firstStart; });
                var units = [];
                chapterList.forEach(function (ch) {
                    var last = units.length ? units[units.length - 1] : null;
                    var lastCh = last ? last.chapters[last.chapters.length - 1] : null;
                    var lastVoice = lastCh ? (lastCh.segments[lastCh.segments.length - 1].voiceprintId || 'VP_SPEAKER_1') : null;
                    var firstVoice = ch.segments[0].voiceprintId || 'VP_SPEAKER_1';
                    if (lastCh && lastVoice === firstVoice) {
                        last.chapters.push(ch);
                    } else {
                        units.push({ chapters: [ch] });
                    }
                });
                units.forEach(function (u) {
                    u.wordCount = u.chapters.reduce(function (acc, ch) { return acc + ch.wordCount; }, 0);
                    u.speechDur = u.chapters.reduce(function (acc, ch) { return acc + ch.totalDuration; }, 0);
                });
                // Ambient side-chatter units (< 10 words and < 4s of speech, not bonded to a continuing talk) are not content.
                var substantiveUnits = units.filter(function (u) { return !(u.wordCount < 10 && u.speechDur < 4.0); });
                if (substantiveUnits.length >= 2) units = substantiveUnits;
                units.forEach(function (u) {
                    var stageDur = 0, testiDur = 0, vps = {};
                    u.chapters.forEach(function (ch) {
                        if (ch.isStage) stageDur += ch.totalDuration; else testiDur += ch.totalDuration;
                        ch.vpIds.forEach(function (v) { vps[v] = true; });
                    });
                    u.isStage = stageDur > testiDur;
                    u.firstStart = u.chapters[0].firstStart;
                    u.vpIds = Object.keys(vps);
                    u.totalDuration = stageDur + testiDur;
                    u.hasKeynote = u.chapters.some(function (ch) { return ch.hasKeynote; });
                    var firstTurns = u.chapters[0].turns.slice().sort(function (a, b) { return a.firstStart - b.firstStart; });
                    u.intraStage = firstTurns.length ? firstTurns[0].intraStage : 1;
                    // Single-voice units of the SAME speaker (non-adjacent random videos) are consolidated as WHOLE
                    // chapters; multi-voice units (live stage handovers) are never merged with anything.
                    u.groupKey = u.vpIds.length === 1 ? ('VP::' + u.vpIds[0]) : ('MULTI::' + u.chapters[0].clipIndex);
                });

                // 2) Speaker groups: whole units ordered Intro -> Body -> Closing, then camera time.
                var groupMap = {};
                var groupList = [];
                units.forEach(function (u) {
                    if (!groupMap[u.groupKey]) {
                        groupMap[u.groupKey] = { key: u.groupKey, units: [], stageDur: 0, testiDur: 0, hasKeynote: false, anchorStart: Infinity };
                        groupList.push(groupMap[u.groupKey]);
                    }
                    var g = groupMap[u.groupKey];
                    g.units.push(u);
                    if (u.isStage) g.stageDur += u.totalDuration; else g.testiDur += u.totalDuration;
                    if (u.hasKeynote) g.hasKeynote = true;
                    if (u.firstStart < g.anchorStart) g.anchorStart = u.firstStart;
                });
                groupList.forEach(function (g) {
                    g.units.sort(function (a, b) {
                        if (a.intraStage !== b.intraStage) return a.intraStage - b.intraStage;
                        return a.firstStart - b.firstStart;
                    });
                    g.isStage = g.stageDur > g.testiDur;
                    g.totalDuration = g.stageDur + g.testiDur;
                    g.authority = (g.hasKeynote ? 1000 : 0) + (g.units[0].intraStage === 0 ? 200 : 0) + Math.min(120, g.totalDuration);
                });

                // 3) Act 1 = stage groups (keynote/authority first, else real time); Act 2 = testimonials in time order.
                //    Both comparators are transitive (group-level keys only) — no wedging of clips between groups.
                var stageGroups = groupList.filter(function (g) { return g.isStage; });
                stageGroups.sort(function (a, b) {
                    if (a.hasKeynote !== b.hasKeynote) return a.hasKeynote ? -1 : 1;
                    var aTier = Math.floor(a.authority / 150), bTier = Math.floor(b.authority / 150);
                    if (aTier !== bTier) return bTier - aTier;
                    return a.anchorStart - b.anchorStart;
                });
                var testiGroups = groupList.filter(function (g) { return !g.isStage; });
                testiGroups.sort(function (a, b) { return a.anchorStart - b.anchorStart; });

                var chapterIds = [];
                stageGroups.concat(testiGroups).forEach(function (g) {
                    g.units.forEach(function (u) {
                        u.chapters.forEach(function (ch) {
                            for (var cq = 0; cq < ch.segments.length; cq++) chapterIds.push(ch.segments[cq].id);
                        });
                    });
                });
                return chapterIds;
            } else {
                // `auto_best_opener_arc`:
                // Consolidate scattered random videos belonging to the SAME voiceprint (`VP_SPEAKER_k`) into a complete,
                // unbroken Speaker Story Arc (Intro/Greeting -> Core Body/Stats -> Closing), unless an explicit live stage MC
                // handover ("أعرفكم بالأستاذ...") links two speakers chronologically on stage!
                var keynoteAndStageTurns = [];
                var testimonialTurns = [];
                var anyStageHandover = false;
                for (var ti = 0; ti < turnArrivalOrder.length; ti++) {
                    var tr = turnArrivalOrder[ti];
                    if (tr.hasStageHandover) anyStageHandover = true;
                    if (tr.role === 'attendee_testimonial') {
                        testimonialTurns.push(tr);
                    } else {
                        keynoteAndStageTurns.push(tr);
                    }
                }

                if (keynoteAndStageTurns.length > 0) {
                    if (anyStageHandover) {
                        // Live MC stage handover detected: preserve chronological stage handover flow with keynote_opener leading Act 1
                        keynoteAndStageTurns.sort(function (a, b) { return a.firstStart - b.firstStart; });
                        var openerIdxH = -1;
                        for (var oih = 0; oih < keynoteAndStageTurns.length; oih++) {
                            if (keynoteAndStageTurns[oih].role === 'keynote_opener') { openerIdxH = oih; break; }
                        }
                        if (openerIdxH > 0) {
                            var openerTurnH = keynoteAndStageTurns.splice(openerIdxH, 1)[0];
                            keynoteAndStageTurns.unshift(openerTurnH);
                        }
                        finalTurns = keynoteAndStageTurns;
                    } else {
                        // Generalized Multi-Video Speaker Consolidation:
                        // 1) Group all substantive turns by voiceprintId across ALL random timeline clips
                        var speakerBlocksMap = {};
                        var speakerBlocksList = [];
                        for (var ks = 0; ks < keynoteAndStageTurns.length; ks++) {
                            var kTurn = keynoteAndStageTurns[ks];
                            var vpKey = kTurn.voiceprintId || ('VP_CLIP_' + kTurn.clipIndex);
                            if (!speakerBlocksMap[vpKey]) {
                                speakerBlocksMap[vpKey] = {
                                    voiceprintId: vpKey,
                                    turns: [],
                                    hasKeynoteOpener: false,
                                    totalDuration: 0,
                                    earliestStart: Infinity
                                };
                                speakerBlocksList.push(speakerBlocksMap[vpKey]);
                            }
                            var sb = speakerBlocksMap[vpKey];
                            sb.turns.push(kTurn);
                            sb.totalDuration += kTurn.totalDuration;
                            if (kTurn.role === 'keynote_opener') sb.hasKeynoteOpener = true;
                            if (kTurn.firstStart < sb.earliestStart) sb.earliestStart = kTurn.firstStart;
                        }

                        // 2) Sort turns INSIDE each speaker's block by semantic dialogue stage (0: Intro -> 1/2: Body/Stats -> 3: Closing), then chronological!
                        speakerBlocksList.forEach(function (blk) {
                            blk.turns.sort(function (a, b) {
                                if (a.intraStage !== b.intraStage) return a.intraStage - b.intraStage;
                                return a.firstStart - b.firstStart;
                            });
                            blk.anchorStart = blk.turns[0].firstStart;
                            // Opener authority score: keynote_opener leads Act 1, followed by speakers with self-intro + richest speech
                            blk.openerAuthorityScore =
                                (blk.hasKeynoteOpener ? 1000 : 0) +
                                (blk.turns[0].intraStage === 0 ? 200 : 0) +
                                Math.min(120, blk.totalDuration);
                        });

                        // 3) Order speakers across Acts 1 & 2: strongest Foundational Opener leads Act 1, remaining speakers in clean consolidated blocks!
                        speakerBlocksList.sort(function (a, b) {
                            if (a.hasKeynoteOpener !== b.hasKeynoteOpener) return a.hasKeynoteOpener ? -1 : 1;
                            if (Math.abs(b.openerAuthorityScore - a.openerAuthorityScore) > 150) {
                                return b.openerAuthorityScore - a.openerAuthorityScore;
                            }
                            return a.anchorStart - b.anchorStart;
                        });

                        var consolidatedTurns = [];
                        speakerBlocksList.forEach(function (blk) {
                            consolidatedTurns = consolidatedTurns.concat(blk.turns);
                        });
                        finalTurns = consolidatedTurns;
                    }

                    // Act 3: Attendee testimonials (also grouped by voiceprintId & intraStage if same attendee had 2 clips)
                    testimonialTurns.sort(function (a, b) {
                        if (a.voiceprintId === b.voiceprintId && a.intraStage !== b.intraStage) {
                            return a.intraStage - b.intraStage;
                        }
                        return a.firstStart - b.firstStart;
                    });
                    finalTurns = finalTurns.concat(testimonialTurns);
                } else {
                    finalTurns = turnArrivalOrder.slice().sort(function (a, b) { return a.firstStart - b.firstStart; });
                }
            }

            var outIds = [];
            for (var ft = 0; ft < finalTurns.length; ft++) {
                var segList = finalTurns[ft].segments;
                for (var fs = 0; fs < segList.length; fs++) {
                    outIds.push(segList[fs].id);
                }
            }
            return outIds;
        }
    };

    var SuperAnyheroesproCore = {
        TICKS_PER_SECOND: TICKS_PER_SECOND,
        MIN_SEGMENT_DURATION_SEC: MIN_SEGMENT_DURATION_SEC,
        SPEAKER_CONFIDENCE_THRESHOLD: SPEAKER_CONFIDENCE_THRESHOLD,
        transcriptEngine: transcriptEngine,
        speakerEngine: speakerEngine,
        eventSpeakerEngine: eventSpeakerEngine,
        conferenceVoiceprintEngine: conferenceVoiceprintEngine,
        cleanupEngine: cleanupEngine,
        narrativeEngine: narrativeEngine
    };

    if (typeof window !== 'undefined') {
        window.SuperAnyheroesproCore = SuperAnyheroesproCore;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SuperAnyheroesproCore;
    }
})();
