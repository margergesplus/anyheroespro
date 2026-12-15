// ═══════════════════════════════════════════════════════════════
// anyheroespro — Arabic Reshaper & Bidirectional Engine v2.0
// Solves disconnected Arabic letters & reversed text in Premiere Pro
// ═══════════════════════════════════════════════════════════════

(function(root, factory) {
    var exp = factory();
    if (typeof window !== 'undefined') {
        window.ArabicReshaper = exp;
    }
    if (typeof global !== 'undefined') {
        global.ArabicReshaper = exp;
    }
    if (typeof module === 'object' && module.exports) {
        module.exports = exp;
    }
    if (root) {
        root.ArabicReshaper = exp;
    }
}(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this), function() {

    // Arabic Character Map: [Isolated, Final, Initial, Medial]
    var ARABIC_CHARS = {
        0x0621: [0xFE80, 0xFE80, 0xFE80, 0xFE80], // Hamza
        0x0622: [0xFE81, 0xFE82, 0xFE81, 0xFE82], // Alef with Madda
        0x0623: [0xFE83, 0xFE84, 0xFE83, 0xFE84], // Alef with Hamza Above
        0x0624: [0xFE85, 0xFE86, 0xFE85, 0xFE86], // Waw with Hamza
        0x0625: [0xFE87, 0xFE88, 0xFE87, 0xFE88], // Alef with Hamza Below
        0x0626: [0xFE89, 0xFE8A, 0xFE8B, 0xFE8C], // Yeh with Hamza
        0x0627: [0xFE8D, 0xFE8E, 0xFE8D, 0xFE8E], // Alef
        0x0628: [0xFE8F, 0xFE90, 0xFE91, 0xFE92], // Beh
        0x0629: [0xFE93, 0xFE94, 0xFE93, 0xFE94], // Teh Marbuta
        0x062A: [0xFE95, 0xFE96, 0xFE97, 0xFE98], // Teh
        0x062B: [0xFE99, 0xFE9A, 0xFE9B, 0xFE9C], // Theh
        0x062C: [0xFE9D, 0xFE9E, 0xFE9F, 0xFEA0], // Jeem
        0x062D: [0xFEA1, 0xFEA2, 0xFEA3, 0xFEA4], // Hah
        0x062E: [0xFEA5, 0xFEA6, 0xFEA7, 0xFEA8], // Khah
        0x062F: [0xFEA9, 0xFEAA, 0xFEA9, 0xFEAA], // Dal
        0x0630: [0xFEAB, 0xFEAC, 0xFEAB, 0xFEAC], // Thal
        0x0631: [0xFEAD, 0xFEAE, 0xFEAD, 0xFEAE], // Reh
        0x0632: [0xFEAF, 0xFEB0, 0xFEAF, 0xFEB0], // Zain
        0x0633: [0xFEB1, 0xFEB2, 0xFEB3, 0xFEB4], // Seen
        0x0634: [0xFEB5, 0xFEB6, 0xFEB7, 0xFEB8], // Sheen
        0x0635: [0xFEB9, 0xFEBA, 0xFEBB, 0xFEBC], // Sad
        0x0636: [0xFEBD, 0xFEBE, 0xFEBF, 0xFEC0], // Dad
        0x0637: [0xFEC1, 0xFEC2, 0xFEC3, 0xFEC4], // Tah
        0x0638: [0xFEC5, 0xFEC6, 0xFEC7, 0xFEC8], // Zah
        0x0639: [0xFEC9, 0xFECA, 0xFECB, 0xFECC], // Ain
        0x063A: [0xFECD, 0xFECE, 0xFECF, 0xFED0], // Ghain
        0x0641: [0xFED1, 0xFED2, 0xFED3, 0xFED4], // Feh
        0x0642: [0xFED5, 0xFED6, 0xFED7, 0xFED8], // Qaf
        0x0643: [0xFED9, 0xFEDA, 0xFEDB, 0xFEDC], // Kaf
        0x0644: [0xFEDD, 0xFEDE, 0xFEDF, 0xFEE0], // Lam
        0x0645: [0xFEE1, 0xFEE2, 0xFEE3, 0xFEE4], // Meem
        0x0646: [0xFEE5, 0xFEE6, 0xFEE7, 0xFEE8], // Noon
        0x0647: [0xFEE9, 0xFEEA, 0xFEEB, 0xFEEC], // Heh
        0x0648: [0xFEED, 0xFEEE, 0xFEED, 0xFEEE], // Waw
        0x0649: [0xFEEF, 0xFEF0, 0xFBE8, 0xFBE9], // Alef Maksura
        0x064A: [0xFEF1, 0xFEF2, 0xFEF3, 0xFEF4], // Yeh
        0x067E: [0xFB56, 0xFB57, 0xFB58, 0xFB59], // Peh
        0x0686: [0xFB7A, 0xFB7B, 0xFB7C, 0xFB7D], // Tcheh
        0x0698: [0xFB8A, 0xFB8B, 0xFB8A, 0xFB8B], // Jeh
        0x06AF: [0xFB92, 0xFB93, 0xFB94, 0xFB95]  // Gaf
    };

    // Non-connecting on the left side (after)
    var NON_CONNECTING_LEFT = [
        0x0621, 0x0622, 0x0623, 0x0624, 0x0625, 0x0627,
        0x0629, 0x062F, 0x0630, 0x0631, 0x0632, 0x0648,
        0x0698
    ];

    // Lam-Alef Ligatures
    var LAM_ALEF = {
        0x0622: [0xFEF5, 0xFEF6], // Madda
        0x0623: [0xFEF7, 0xFEF8], // Hamza Above
        0x0625: [0xFEF9, 0xFEFA], // Hamza Below
        0x0627: [0xFEFB, 0xFEFC]  // Plain Alef
    };

    function isArabicChar(code) {
        return (code >= 0x0600 && code <= 0x06FF) || (code >= 0xFB50 && code <= 0xFDFF) || (code >= 0xFE70 && code <= 0xFEFF);
    }

    function isTashkeel(code) {
        return (code >= 0x064B && code <= 0x065F) || code === 0x0670;
    }

    /**
     * Connects isolated Arabic characters into connected form based on context.
     * @param {string} text 
     * @returns {string} Reshaped text with correct connected glyphs
     */
    function reshape(text) {
        if (!text || typeof text !== 'string') return '';
        if (!/[\u0600-\u06FF]/.test(text)) return text;

        var codes = [];
        for (var i = 0; i < text.length; i++) {
            var c = text.charCodeAt(i);
            if (!isTashkeel(c)) {
                codes.push(c);
            }
        }

        var reshaped = [];
        var len = codes.length;

        for (var i = 0; i < len; i++) {
            var curr = codes[i];

            if (!ARABIC_CHARS[curr]) {
                reshaped.push(String.fromCharCode(curr));
                continue;
            }

            // Check Lam-Alef
            if (curr === 0x0644 && i + 1 < len && LAM_ALEF[codes[i + 1]]) {
                var alefType = codes[i + 1];
                var prevCanConnect = (i > 0 && ARABIC_CHARS[codes[i - 1]] && NON_CONNECTING_LEFT.indexOf(codes[i - 1]) === -1);
                var ligForm = prevCanConnect ? LAM_ALEF[alefType][1] : LAM_ALEF[alefType][0];
                reshaped.push(String.fromCharCode(ligForm));
                i++; // Skip alef
                continue;
            }

            var prevConnects = false;
            if (i > 0) {
                var prev = codes[i - 1];
                if (ARABIC_CHARS[prev] && NON_CONNECTING_LEFT.indexOf(prev) === -1) {
                    prevConnects = true;
                }
            }

            var nextConnects = false;
            if (i + 1 < len) {
                var next = codes[i + 1];
                if (ARABIC_CHARS[next] && next !== 0x0621) {
                    nextConnects = true;
                }
            }

            // Determine form: 0 = Isolated, 1 = Final, 2 = Initial, 3 = Medial
            var formIdx = 0;
            if (prevConnects && nextConnects && NON_CONNECTING_LEFT.indexOf(curr) === -1) {
                formIdx = 3; // Medial
            } else if (prevConnects) {
                formIdx = 1; // Final
            } else if (nextConnects && NON_CONNECTING_LEFT.indexOf(curr) === -1) {
                formIdx = 2; // Initial
            } else {
                formIdx = 0; // Isolated
            }

            var forms = ARABIC_CHARS[curr];
            var glyph = forms ? forms[formIdx] : curr;
            reshaped.push(String.fromCharCode(glyph));
        }

        return reshaped.join('');
    }

    /**
     * Fixes RTL text ordering for systems that render Arabic Left-to-Right.
     * Preserves English words and numbers in correct LTR direction.
     * @param {string} text 
     * @returns {string} Reordered string ready for LTR text frames
     */
    function reverseForLTR(text) {
        if (!text || typeof text !== 'string') return '';
        if (!/[\u0600-\u06FF\uFE70-\uFEFF]/.test(text)) return text;

        // Tokenize into Arabic clusters and non-Arabic clusters (numbers/English words)
        var tokens = [];
        var currentToken = '';
        var currentType = null; // 'ar' or 'other'

        for (var i = 0; i < text.length; i++) {
            var char = text.charAt(i);
            var code = text.charCodeAt(i);
            var isAr = isArabicChar(code);

            if (currentType === null) {
                currentType = isAr ? 'ar' : 'other';
                currentToken += char;
            } else if ((isAr && currentType === 'ar') || (!isAr && currentType === 'other')) {
                currentToken += char;
            } else {
                tokens.push({ text: currentToken, type: currentType });
                currentToken = char;
                currentType = isAr ? 'ar' : 'other';
            }
        }
        if (currentToken) {
            tokens.push({ text: currentToken, type: currentType });
        }

        // Reverse overall token order and reverse individual Arabic segments
        var result = [];
        for (var t = tokens.length - 1; t >= 0; t--) {
            var tok = tokens[t];
            if (tok.type === 'ar') {
                var reversedAr = tok.text.split('').reverse().join('');
                result.push(reversedAr);
            } else {
                // Keep Latin words / numbers intact
                result.push(tok.text);
            }
        }

        return result.join('');
    }

    /**
     * Full Arabic Fix: Reshape characters + Reorder RTL
     * @param {string} text 
     * @param {boolean} needsReverse - Whether to reverse characters for LTR text renderers (default true)
     * @returns {string} Fixed Arabic text ready for Premiere Pro
     */
    function fixArabic(text, needsReverse) {
        if (!text || typeof text !== 'string') return '';
        var reshaped = reshape(text);
        if (needsReverse !== false) {
            return reverseForLTR(reshaped);
        }
        return reshaped;
    }

    /**
     * BiDi Isolate Engine: Wraps Latin / English terms in Unicode directional isolates
     * (\u2066 LRI and \u2069 PDI) inside RTL Arabic sentences to prevent Latin words from
     * jumping, flipping, or disrupting word order on Premiere Pro timeline text layers.
     * @param {string} text - Caption text
     * @param {string} dir - Direction ('rtl' or 'ltr')
     * @returns {string} Direction-isolated caption text
     */
    function formatBilingualCaptionsText(text, dir) {
        if (!text || typeof text !== 'string') return '';
        var hasArabic = /[\u0600-\u06FF]/.test(text);
        var hasLatin = /[a-zA-Z0-9]/.test(text);
        if (!hasArabic || !hasLatin) return text;
        return text.replace(/([a-zA-Z0-9]+(?:[\s\-_&()+/.][a-zA-Z0-9]+)*)/g, function(match) {
            if (match.startsWith('\u2066') && match.endsWith('\u2069')) return match;
            return '\u2066' + match + '\u2069';
        });
    }

    if (typeof window !== 'undefined') {
        window.formatBilingualCaptionsText = formatBilingualCaptionsText;
    }

    return {
        reshape: reshape,
        reverseForLTR: reverseForLTR,
        fixArabic: fixArabic,
        formatBilingualCaptionsText: formatBilingualCaptionsText,
        isArabicChar: isArabicChar
    };
}));
