// منطق تجميع الكلمات في Chunks
function chunkCaptions(words, wordsPerChunk = 3, maxGap = 0.5) {
    const chunks = [];
    let currentChunk = [];

    for (let i = 0; i < words.length; i++) {
        const word = words[i];
        currentChunk.push(word);

        const isLastWord = i === words.length - 1;
        const nextWord = !isLastWord ? words[i + 1] : null;
        const gapToNext = nextWord ? nextWord.start - word.end : 0;

        if (currentChunk.length >= wordsPerChunk || gapToNext > maxGap || isLastWord) {
            chunks.push({
                text: currentChunk.map(w => w.text).join(' '),
                start: currentChunk[0].start,
                end: currentChunk[currentChunk.length - 1].end,
                words: [...currentChunk]
            });
            currentChunk = [];
        }
    }
    return chunks;
}

// تحويل الثواني إلى صيغة SRT (HH:MM:SS,MS)
function formatTimeSRT(seconds) {
    const date = new Date(seconds * 1000);
    const hh = String(Math.floor(seconds / 3600)).padStart(2, '0');
    const mm = String(date.getUTCMinutes()).padStart(2, '0');
    const ss = String(date.getUTCSeconds()).padStart(2, '0');
    const ms = String(date.getUTCMilliseconds()).padStart(3, '0');
    return `${hh}:${mm}:${ss},${ms}`;
}

// توليد ملف SRT مع دعم الألوان والتمييز (HTML Tags)
function generateSRT(chunks, settings) {
    settings = settings || {};
    var textColor = settings.textColor || '#ffffff';
    var highlightColor = settings.highlightColor || '#fd7d00';
    
    // Safety Layer: Weld compound entities, clean repeated words, and enforce English Latin alphabet
    var weldFn = (typeof _weldCompoundEntities === 'function') ? _weldCompoundEntities : (typeof window !== 'undefined' && window._weldCompoundEntities ? window._weldCompoundEntities : null);
    var cleanFn = (typeof _cleanRepeatedWords === 'function') ? _cleanRepeatedWords : (typeof window !== 'undefined' && window._cleanRepeatedWords ? window._cleanRepeatedWords : null);
    var enforceFn = (typeof _enforceEnglishLatinDictionary === 'function') ? _enforceEnglishLatinDictionary : (typeof window !== 'undefined' && window._enforceEnglishLatinDictionary ? window._enforceEnglishLatinDictionary : null);
    var importantFn = (typeof _isImportantTerm === 'function') ? _isImportantTerm : (typeof window !== 'undefined' && window._isImportantTerm ? window._isImportantTerm : null);
    var francoFn = (typeof _convertFrancoToArabic === 'function') ? _convertFrancoToArabic : (typeof window !== 'undefined' && window._convertFrancoToArabic ? window._convertFrancoToArabic : null);

    var processedChunks = chunks || [];
    
    // Auto-detect Word-by-Word mode: if settings specify it, or if cues are overwhelmingly single words
    var isWordByWord = false;
    var isSmartRulesWordByWord = (settings.grouping === '5' || settings.smartRules === true);
    if (settings.wordByWord === true) {
        isWordByWord = true;
    } else if (processedChunks.length > 0 && !isSmartRulesWordByWord) {
        var sampleLen = Math.min(30, processedChunks.length);
        var singleWordCount = 0;
        for (var sc = 0; sc < sampleLen; sc++) {
            var sText = (processedChunks[sc].text || '').trim();
            if (sText && sText.split(/\s+/).length <= 1) {
                singleWordCount++;
            }
        }
        if ((singleWordCount / sampleLen) >= 0.70) {
            isWordByWord = true;
        }
    }

    // Only weld compound entities if NOT in pure word-by-word mode, OR if explicitly in smart rules word-by-word mode
    if ((!isWordByWord || isSmartRulesWordByWord) && weldFn) {
        processedChunks = weldFn(processedChunks);
    }

    // Anti-Repetition: Only deduplicate adjacent cues if NOT in pure word-by-word mode
    // In pure word-by-word mode, preserve 100% of spoken words including consecutive repetitions/stutters
    // In smart rules word-by-word mode, clean accidental stutters while preserving ALLOWED_REPEATS
    var dedupedChunks = [];
    for (var d = 0; d < processedChunks.length; d++) {
        var ch = processedChunks[d];
        var chText = (ch.text || '').trim();
        if (!chText) continue;
        // Clean broken starts even in word mode, without collapsing intentional repeats.
        if (typeof _anyheroesproCollapseStutterPhrase === 'function') chText = _anyheroesproCollapseStutterPhrase(chText);
        if (typeof _anyheroesproPercentRule === 'function') chText = _anyheroesproPercentRule(chText);
        if (francoFn) chText = francoFn(chText);
        if (cleanFn && (!isWordByWord || isSmartRulesWordByWord)) chText = cleanFn(chText);
        if (enforceFn) chText = enforceFn(chText);

        if ((!isWordByWord || isSmartRulesWordByWord) && dedupedChunks.length > 0) {
            var prevCh = dedupedChunks[dedupedChunks.length - 1];
            var prevChText = (prevCh.text || '').trim();
            if (cleanFn) prevChText = cleanFn(prevChText);
            if (enforceFn) prevChText = enforceFn(prevChText);

            if (chText.toLowerCase() === prevChText.toLowerCase() && (ch.start - prevCh.end) < 0.4) {
                // Legitimate Egyptian colloquial repeats (e.g. كده كده) check
                var isAllowed = false;
                var allowedList = (typeof ALLOWED_REPEATS !== 'undefined') ? ALLOWED_REPEATS : (typeof window !== 'undefined' && window.ALLOWED_REPEATS ? window.ALLOWED_REPEATS : []);
                for (var al = 0; al < allowedList.length; al++) {
                    if (chText === allowedList[al] || prevChText + ' ' + chText === allowedList[al]) { isAllowed = true; break; }
                }
                if (!isAllowed) {
                    prevCh.end = Math.max(prevCh.end, ch.end);
                    continue; // Skip the duplicate cue
                }
            }
        }
        dedupedChunks.push({
            start: ch.start,
            end: ch.end,
            text: chText,
            important: ch.important,
            words: ch.words
        });
    }

    // Safety Layer: Guarantee Zero Orphan Particles, Prepositions & Pronouns across all generated SRTs
    var orphanPassFn = (typeof enforceNoOrphansPass === 'function') ? enforceNoOrphansPass : (typeof window !== 'undefined' && window.enforceNoOrphansPass ? window.enforceNoOrphansPass : null);
    if (orphanPassFn) {
        dedupedChunks = orphanPassFn(dedupedChunks);
    } else {
        var orphanRegex = /^(ل|لـ|للـ|من|في|مع|عن|إلى|الي|على|علي|ب|بـ|ك|كـ|ما|يا|لا|ولا|و|ف|أنا|وأنا|وانا|هو|وهو|هي|وهي|إحنا|واحنا|احنا|انت|وانت|انتي|وانتي)$/i;
        var srtMerged = [];
        var sIdx = 0;
        while (sIdx < dedupedChunks.length) {
            var sCur = Object.assign({}, dedupedChunks[sIdx]);
            var sCurText = (sCur.text || '').trim();
            while (orphanRegex.test(sCurText) && (sIdx + 1 < dedupedChunks.length)) {
                var sNxt = dedupedChunks[sIdx + 1];
                var sNxtText = (sNxt.text || '').trim();
                sCurText = (/^(ل|لـ)$/i.test(sCurText) ? ("لـ " + sNxtText) : (sCurText + " " + sNxtText));
                sCur.text = sCurText;
                sCur.end = sNxt.end;
                sCur.important = sCur.important || sNxt.important;
                sIdx++;
            }
            sCurText = sCurText.replace(/(^|\s)ل\s+(\d+)/g, '$1لـ $2');
            sCur.text = sCurText;
            srtMerged.push(sCur);
            sIdx++;
        }
        if (srtMerged.length > 1 && orphanRegex.test((srtMerged[srtMerged.length - 1].text || '').trim())) {
            var sLast = srtMerged.pop();
            srtMerged[srtMerged.length - 1].end = sLast.end;
            srtMerged[srtMerged.length - 1].text = (srtMerged[srtMerged.length - 1].text + ' ' + sLast.text).trim();
        }
        dedupedChunks = srtMerged;
    }

    let srt = '';
    dedupedChunks.forEach((chunk, index) => {
        srt += `${index + 1}\n`;
        srt += `${formatTimeSRT(chunk.start)} --> ${formatTimeSRT(chunk.end)}\n`;
        
        let rawText = (chunk.text || '')
            .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
            .replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ')
            .replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ')
            .trim();
        if (francoFn) rawText = francoFn(rawText);
        if (cleanFn) rawText = cleanFn(rawText);
        if (enforceFn) rawText = enforceFn(rawText);
        if (settings && settings.embedBidiIsolates === true) {
            if (typeof formatBilingualCaptionsText === 'function') {
                rawText = formatBilingualCaptionsText(rawText);
            } else if (typeof window !== 'undefined' && typeof window.formatBilingualCaptionsText === 'function') {
                rawText = window.formatBilingualCaptionsText(rawText);
            }
        }

        // Write 100% clean plain UTF-8 text without HTML tags or raw U+2066/U+2069 tofu glyphs.
        let cleanLine = rawText.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        srt += `${cleanLine}\n\n`;
    });
    return srt;
}

// قراءة ملف SRT
function parseSRT(srtContent) {
    const chunks = [];
    const blocks = srtContent.trim().split(/\n\s*\n/);
    
    blocks.forEach(block => {
        const lines = block.split('\n');
        if (lines.length >= 3) {
            const timeLine = lines[1];
            const textLines = lines.slice(2).join(' ');
            const [startStr, endStr] = timeLine.split(' --> ');
            
            if (!startStr || !endStr) return;

            const parseTime = (str) => {
                const parts = str.split(',');
                if (parts.length !== 2) return 0;
                const hms = parts[0].split(':');
                if (hms.length !== 3) return 0;
                return parseInt(hms[0]) * 3600 + parseInt(hms[1]) * 60 + parseInt(hms[2]) + parseInt(parts[1]) / 1000;
            };

            const hasFontTag = /<font[^>]*color=['"]?([^'">]+)['"]?[^>]*>/i.test(textLines);
            const cleanText = textLines
                .replace(/<[^>]+>/g, '')
                .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                .replace(/\s+/g, ' ')
                .trim();
            const W = (typeof window !== 'undefined') ? window : {};
            const fnImpTerm = (typeof _isImportantTerm === 'function') ? _isImportantTerm : W._isImportantTerm;
            const fnAddCapKw = (W.g_captions_styled && typeof W.g_captions_styled.isImportantKeyword === 'function') ? W.g_captions_styled.isImportantKeyword : null;
            const fnTrueCompound = (typeof _isTrueAtomicCompoundEntity === 'function') ? _isTrueAtomicCompoundEntity : W._isTrueAtomicCompoundEntity;
            let matchesSessionHotKw = false;
            try {
                const stRef = (typeof _state !== 'undefined' && _state) ? _state : W._state;
                const hotArr = stRef && stRef._superAnyheroesproPlan && Array.isArray(stRef._superAnyheroesproPlan.hot_keywords) ? stRef._superAnyheroesproPlan.hot_keywords : [];
                if (hotArr.length > 0 && cleanText) {
                    const normTxt = cleanText.toLowerCase();
                    matchesSessionHotKw = hotArr.some(hk => {
                        const kw = String((hk && (hk.word || hk.keyword || hk)) || '').trim().toLowerCase();
                        return kw.length >= 2 && (normTxt === kw || normTxt.indexOf(kw) !== -1);
                    });
                }
            } catch (_) {}
            const isAtomicCompound = Boolean(typeof fnTrueCompound === 'function' && fnTrueCompound(cleanText));
            const inferredImportant = Boolean(
                matchesSessionHotKw ||
                (typeof fnImpTerm === 'function' && fnImpTerm(cleanText)) ||
                (typeof fnAddCapKw === 'function' && fnAddCapKw(cleanText, cleanText))
            );
            const isImportant = hasFontTag || /important/i.test(textLines) || inferredImportant;
            const wordsList = cleanText.split(/\s+/).filter(Boolean).map(w => {
                const wordImp = isImportant || Boolean(
                    (typeof fnImpTerm === 'function' && fnImpTerm(w)) ||
                    (typeof fnAddCapKw === 'function' && fnAddCapKw(w, cleanText))
                );
                return {
                    text: w,
                    important: wordImp,
                    isImportant: wordImp
                };
            });
            
            chunks.push({
                start: parseTime(startStr),
                end: parseTime(endStr),
                text: cleanText,
                important: isImportant,
                isAtomicCompound: isAtomicCompound,
                words: wordsList
            });
        }
    });
    return chunks;
}

// العثور على الفراغات الصامتة
function findSilentGaps(chunks, threshold = 0.4) {
    const gaps = [];
    for (let i = 0; i < chunks.length - 1; i++) {
        const currentEnd = chunks[i].end;
        const nextStart = chunks[i + 1].start;
        if (nextStart - currentEnd >= threshold) {
            gaps.push({ start: currentEnd, end: nextStart });
        }
    }
    return gaps;
}
