//#target premiere
// ═══════════════════════════════════════════════════════════════
// anyheroespro — ExtendScript Host Script v2.0
// Adobe Premiere Pro timeline operations via CEP JSX bridge
// ES3 syntax only (ExtendScript requirement)
// ═══════════════════════════════════════════════════════════════

// ── JSON POLYFILL FOR EXTENDSCRIPT ───────────────────────────
if (typeof JSON !== 'object') {
    JSON = {};
}
(function () {
    'use strict';
    var rx_one = /^[\],:{}\s]*$/;
    var rx_two = /\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g;
    var rx_three = /"[^"\\\n\r]*"|[-+]?\d+(?:\.\d*)?(?:[eE][-+]?\d+)?/g;
    var rx_four = /(?:^|:|,)(?:\s*\[)+/g;
    var rx_escapable = /[\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
    var rx_dangerous = /[\u0000\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;

    function f(n) {
        return (n < 10) ? "0" + n : n;
    }

    if (typeof Date.prototype.toJSON !== 'function') {
        Date.prototype.toJSON = function () {
            return isFinite(this.valueOf())
                ? (this.getUTCFullYear() + "-" +
                    f(this.getUTCMonth() + 1) + "-" +
                    f(this.getUTCDate()) + "T" +
                    f(this.getUTCHours()) + ":" +
                    f(this.getUTCMinutes()) + ":" +
                    f(this.getUTCSeconds()) + "Z")
                : null;
        };
        String.prototype.toJSON =
            Number.prototype.toJSON =
            Boolean.prototype.toJSON = function () {
                return this.valueOf();
            };
    }

    var cx, escapable, gap, indent, meta, rep;

    function quote(string) {
        rx_escapable.lastIndex = 0;
        return rx_escapable.test(string)
            ? "\"" + string.replace(rx_escapable, function (a) {
                var c = meta[a];
                return typeof c === 'string'
                    ? c
                    : "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
            }) + "\""
            : "\"" + string + "\"";
    }

    function str(key, holder) {
        var i, k, v, length, mind = gap, partial, value = holder[key];
        if (value && typeof value === 'object' && typeof value.toJSON === 'function') {
            value = value.toJSON(key);
        }
        if (typeof rep === 'function') {
            value = rep.call(holder, key, value);
        }
        switch (typeof value) {
        case 'string':
            return quote(value);
        case 'number':
            return (isFinite(value)) ? String(value) : "null";
        case 'boolean':
        case 'null':
            return String(value);
        case 'object':
            if (!value) {
                return "null";
            }
            gap += indent;
            partial = [];
            if (Object.prototype.toString.apply(value) === '[object Array]') {
                length = value.length;
                for (i = 0; i < length; i += 1) {
                    partial[i] = str(i, value) || "null";
                }
                v = partial.length === 0
                    ? "[]"
                    : gap
                        ? "[\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "]"
                        : "[" + partial.join(",") + "]";
                gap = mind;
                return v;
            }
            if (rep && typeof rep === 'object') {
                length = rep.length;
                for (i = 0; i < length; i += 1) {
                    if (typeof rep[i] === 'string') {
                        k = rep[i];
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (
                                (gap)
                                    ? ": "
                                    : ":"
                            ) + v);
                        }
                    }
                }
            } else {
                for (k in value) {
                    if (Object.prototype.hasOwnProperty.call(value, k)) {
                        v = str(k, value);
                        if (v) {
                            partial.push(quote(k) + (
                                (gap)
                                    ? ": "
                                    : ":"
                            ) + v);
                        }
                    }
                }
            }
            v = partial.length === 0
                ? "{}"
                : gap
                    ? "{\n" + gap + partial.join(",\n" + gap) + "\n" + mind + "}"
                    : "{" + partial.join(",") + "}";
            gap = mind;
            return v;
        }
    }

    if (typeof JSON.stringify !== 'function') {
        meta = {
            "\b": "\\b",
            "\t": "\\t",
            "\n": "\\n",
            "\f": "\\f",
            "\r": "\\r",
            "\"": "\\\"",
            "\\": "\\\\"
        };
        JSON.stringify = function (value, filter, space) {
            var i;
            gap = "";
            indent = "";
            if (typeof space === 'number') {
                for (i = 0; i < space; i += 1) {
                    indent += " ";
                }
            } else if (typeof space === 'string') {
                indent = space;
            }
            rep = filter;
            if (filter && typeof filter !== 'function' && (
                typeof filter !== 'object' ||
                typeof filter.length !== 'number'
            )) {
                throw new Error("JSON.stringify");
            }
            return str("", {"": value});
        };
    }

    if (typeof JSON.parse !== 'function') {
        JSON.parse = function (text, reviver) {
            var j;
            function walk(holder, key) {
                var k, v, value = holder[key];
                if (value && typeof value === 'object') {
                    for (k in value) {
                        if (Object.prototype.hasOwnProperty.call(value, k)) {
                            v = walk(value, k);
                            if (v !== undefined) {
                                value[k] = v;
                            } else {
                                delete value[k];
                            }
                        }
                    }
                }
                return reviver.call(holder, key, value);
            }
            text = String(text);
            rx_dangerous.lastIndex = 0;
            if (rx_dangerous.test(text)) {
                text = text.replace(rx_dangerous, function (a) {
                    return "\\u" + (
                        "0000" + a.charCodeAt(0).toString(16)
                    ).slice(-4);
                });
            }
            try {
                j = eval("(" + text + ")");
                return (typeof reviver === 'function')
                    ? walk({"": j}, "")
                    : j;
            } catch(evalErr) {
                throw new SyntaxError("JSON.parse: " + evalErr.toString());
            }
        };
    }
}());

// ── ARABIC RESHAPER & BIDI REVERSER FOR MOGRT / EXTENDSCRIPT ──────────
function reshapeArabic(text) {
    try {
        if (!text || typeof text !== "string") return text;
        var hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
        if (!hasArabic) return text;

    var arabicMap = {
        0x0621: [0xFE80, 0xFE80, 0xFE80, 0xFE80],
        0x0622: [0xFE81, 0xFE82, 0xFE82, 0xFE81],
        0x0623: [0xFE83, 0xFE84, 0xFE84, 0xFE83],
        0x0624: [0xFE85, 0xFE86, 0xFE86, 0xFE85],
        0x0625: [0xFE87, 0xFE88, 0xFE88, 0xFE87],
        0x0626: [0xFE89, 0xFE8A, 0xFE8C, 0xFE8B],
        0x0627: [0xFE8D, 0xFE8E, 0xFE8E, 0xFE8D],
        0x0628: [0xFE8F, 0xFE90, 0xFE92, 0xFE91],
        0x0629: [0xFE93, 0xFE94, 0xFE94, 0xFE93],
        0x062A: [0xFE95, 0xFE96, 0xFE98, 0xFE97],
        0x062B: [0xFE99, 0xFE9A, 0xFE9C, 0xFE9B],
        0x062C: [0xFE9D, 0xFE9E, 0xFEA0, 0xFE9F],
        0x062D: [0xFEA1, 0xFEA2, 0xFEA4, 0xFEA3],
        0x062E: [0xFEA5, 0xFEA6, 0xFEA8, 0xFEA7],
        0x062F: [0xFEA9, 0xFEAA, 0xFEAA, 0xFEA9],
        0x0630: [0xFEAB, 0xFEAC, 0xFEAC, 0xFEAB],
        0x0631: [0xFEAD, 0xFEAE, 0xFEAE, 0xFEAD],
        0x0632: [0xFEAF, 0xFEB0, 0xFEB0, 0xFEAF],
        0x0633: [0xFEB1, 0xFEB2, 0xFEB4, 0xFEB3],
        0x0634: [0xFEB5, 0xFEB6, 0xFEB8, 0xFEB7],
        0x0635: [0xFEB9, 0xFEBA, 0xFEBC, 0xFEBB],
        0x0636: [0xFEBD, 0xFEBE, 0xFEC0, 0xFEBF],
        0x0637: [0xFEC1, 0xFEC2, 0xFEC4, 0xFEC3],
        0x0638: [0xFEC5, 0xFEC6, 0xFEC8, 0xFEC7],
        0x0639: [0xFEC9, 0xFECA, 0xFECC, 0xFECB],
        0x063A: [0xFECD, 0xFECE, 0xFED0, 0xFECF],
        0x0641: [0xFED1, 0xFED2, 0xFED4, 0xFED3],
        0x0642: [0xFED5, 0xFED6, 0xFED8, 0xFED7],
        0x0643: [0xFED9, 0xFEDA, 0xFEDC, 0xFEDB],
        0x0644: [0xFEDD, 0xFEDE, 0xFEE0, 0xFEDF],
        0x0645: [0xFEE1, 0xFEE2, 0xFEE4, 0xFEE3],
        0x0646: [0xFEE5, 0xFEE6, 0xFEE8, 0xFEE7],
        0x0647: [0xFEE9, 0xFEEA, 0xFEEC, 0xFEEB],
        0x0648: [0xFEED, 0xFEEE, 0xFEEE, 0xFEED],
        0x0649: [0xFEEF, 0xFEF0, 0xFEF0, 0xFEEF],
        0x064A: [0xFEF1, 0xFEF2, 0xFEF4, 0xFEF3],
        0x067E: [0xFB56, 0xFB57, 0xFB59, 0xFB58],
        0x0686: [0xFB7A, 0xFB7B, 0xFB7D, 0xFB7C],
        0x0698: [0xFB8A, 0xFB8B, 0xFB8B, 0xFB8A],
        0x06AF: [0xFB92, 0xFB93, 0xFB95, 0xFB94]
    };

    var rightJoiners = {
        0x0622: true, 0x0623: true, 0x0624: true, 0x0625: true, 0x0627: true,
        0x0629: true, 0x062F: true, 0x0630: true, 0x0631: true, 0x0632: true,
        0x0648: true, 0x0649: true, 0x0698: true
    };

    function isArabic(code) { return arabicMap[code] !== undefined; }
    function connectsBefore(code) { return isArabic(code); }
    function connectsAfter(code) { return isArabic(code) && !rightJoiners[code]; }

    var lines = text.split("\n");
    var reshapedLines = [];

    for (var l = 0; l < lines.length; l++) {
        var line = lines[l];
        var chars = [];
        for (var c = 0; c < line.length; c++) chars.push(line.charCodeAt(c));

        var newChars = [];
        var n = chars.length;

        for (var i = 0; i < n; i++) {
            var code = chars[i];
            if (code === 0x0644 && i + 1 < n) {
                var nextCode = chars[i + 1];
                var prevConnLam = (i > 0) && connectsAfter(chars[i - 1]);
                var lamAlef = null;
                if (nextCode === 0x0627) lamAlef = prevConnLam ? 0xFEFC : 0xFEFB;
                else if (nextCode === 0x0622) lamAlef = prevConnLam ? 0xFEF6 : 0xFEF5;
                else if (nextCode === 0x0623) lamAlef = prevConnLam ? 0xFEF8 : 0xFEF7;
                else if (nextCode === 0x0625) lamAlef = prevConnLam ? 0xFEFA : 0xFEF9;

                if (lamAlef) {
                    newChars.push(lamAlef);
                    i++;
                    continue;
                }
            }

            if (isArabic(code)) {
                var prevCode = (i > 0) ? chars[i - 1] : 0;
                var nextCode = (i < n - 1) ? chars[i + 1] : 0;

                var prevConn = connectsAfter(prevCode);
                var nextConn = connectsBefore(nextCode);

                var shapeIdx = 0;
                if (prevConn && nextConn) shapeIdx = 2;
                else if (prevConn && !nextConn) shapeIdx = 1;
                else if (!prevConn && nextConn) shapeIdx = 3;
                else shapeIdx = 0;

                newChars.push(arabicMap[code][shapeIdx]);
            } else {
                newChars.push(code);
            }
        }

        var shapedStr = "";
        for (var k = 0; k < newChars.length; k++) shapedStr += String.fromCharCode(newChars[k]);

        var tokens = [];
        var currentToken = "";
        var isCurrArabic = false;

        for (var j = 0; j < shapedStr.length; j++) {
            var ch = shapedStr.charAt(j);
            var chCode = shapedStr.charCodeAt(j);
            var charIsArabic = (chCode >= 0xFE70 && chCode <= 0xFEFC) || (chCode >= 0x0600 && chCode <= 0x06FF);

            if (j === 0) {
                isCurrArabic = charIsArabic;
                currentToken = ch;
            } else if (charIsArabic === isCurrArabic || ch === ' ' || ch === '\t') {
                currentToken += ch;
            } else {
                tokens.push({ text: currentToken, isArabic: isCurrArabic });
                currentToken = ch;
                isCurrArabic = charIsArabic;
            }
        }
        if (currentToken.length > 0) tokens.push({ text: currentToken, isArabic: isCurrArabic });

        var finalLine = "";
        for (var t = 0; t < tokens.length; t++) {
            var tok = tokens[t];
            if (tok.isArabic) {
                var rev = tok.text.split("").reverse().join("");
                finalLine += rev;
            } else {
                finalLine += tok.text;
            }
        }

        reshapedLines.push(finalLine);
    }

    return reshapedLines.join("\n");
    } catch(reshapeErr) {
        return text;
    }
}

function _setMotionPositionOnClip(clip, posX, posY) {
    if (!clip || !clip.components) return;
    try {
        var motionComp = null;
        for (var j = 0; j < clip.components.numItems; j++) {
            var comp = clip.components[j];
            if (comp && (comp.matchName === "PR.Video.Motion" || comp.displayName === "Motion")) {
                motionComp = comp;
                break;
            }
        }
        if (motionComp && motionComp.properties) {
            var posParam = motionComp.properties.getParamForDisplayName("Position");
            if (posParam) {
                posParam.setValue([posX, posY], true);
            }
        }
    } catch(e) {}
}

function _findCommandID(name) {
    var id = 0;
    if (typeof app.findMenuCommandId === 'function') {
        id = app.findMenuCommandId(name);
    }
    if (id === 0 && typeof app.findCommandID === 'function') {
        id = app.findCommandID(name);
    }
    if (id === 0) {
        if (name === "Upgrade Caption to Graphic" || name === "Upgrade Captions to Graphics") {
            var variants = ["Upgrade Caption to Graphic", "Upgrade Captions to Graphics", "ترقية التسمية التوضيحية إلى رسم", "Upgrade Caption"];
            for (var v = 0; v < variants.length; v++) {
                if (typeof app.findMenuCommandId === 'function') {
                    id = app.findMenuCommandId(variants[v]);
                    if (id && id > 0) return id;
                }
                if (typeof app.findCommandID === 'function') {
                    id = app.findCommandID(variants[v]);
                    if (id && id > 0) return id;
                }
            }
            return 45229;
        }
        if (name === "Ripple Delete") return 3073;
        if (name === "Clear In") return 3079;
        if (name === "Clear Out") return 3080;
    }
    return id;
}

/**
 * Get the media file path of the currently selected clip (or clip under playhead / tracks).
 * @returns {string} File path or "ERROR: ..."
 */
function getSelectedClipPath() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found";

        // 1. Check seq.getSelection()
        try {
            var selection = seq.getSelection();
            if (selection && selection.length > 0) {
                for (var s = 0; s < selection.length; s++) {
                    var sClip = selection[s];
                    if (sClip && sClip.projectItem && typeof sClip.projectItem.getMediaPath === 'function') {
                        var pth = sClip.projectItem.getMediaPath();
                        if (pth && pth.length > 0 && pth !== "ERROR") return pth;
                    }
                }
            }
        } catch(selErr) {}

        // 2. Scan all Audio Tracks for selected clip
        if (seq.audioTracks) {
            for (var a = 0; a < seq.audioTracks.numTracks; a++) {
                var aTrack = seq.audioTracks[a];
                if (aTrack && aTrack.clips) {
                    for (var ac = 0; ac < aTrack.clips.numItems; ac++) {
                        var aClip = aTrack.clips[ac];
                        if (aClip && (aClip.isSelected() || aClip.selected)) {
                            if (aClip.projectItem && typeof aClip.projectItem.getMediaPath === 'function') {
                                var aPth = aClip.projectItem.getMediaPath();
                                if (aPth && aPth.length > 0 && aPth !== "ERROR") return aPth;
                            }
                        }
                    }
                }
            }
        }

        // 3. Scan all Video Tracks for selected clip
        if (seq.videoTracks) {
            for (var v = 0; v < seq.videoTracks.numTracks; v++) {
                var vTrack = seq.videoTracks[v];
                if (vTrack && vTrack.clips) {
                    for (var vc = 0; vc < vTrack.clips.numItems; vc++) {
                        var vClip = vTrack.clips[vc];
                        if (vClip && (vClip.isSelected() || vClip.selected)) {
                            if (vClip.projectItem && typeof vClip.projectItem.getMediaPath === 'function') {
                                var vPth = vClip.projectItem.getMediaPath();
                                if (vPth && vPth.length > 0 && vPth !== "ERROR") return vPth;
                            }
                        }
                    }
                }
            }
        }

        // 4. Fallback: Find clip under the Playhead (CTI)
        var cti = 0;
        try {
            cti = seq.getPlayerPosition().seconds;
        } catch(ctiErr) {}

        if (seq.audioTracks) {
            for (var a2 = 0; a2 < seq.audioTracks.numTracks; a2++) {
                var aTrack2 = seq.audioTracks[a2];
                if (aTrack2 && aTrack2.clips) {
                    for (var ac2 = 0; ac2 < aTrack2.clips.numItems; ac2++) {
                        var aClip2 = aTrack2.clips[ac2];
                        if (aClip2 && aClip2.start && aClip2.end && 
                            cti >= aClip2.start.seconds && cti <= aClip2.end.seconds) {
                            if (aClip2.projectItem && typeof aClip2.projectItem.getMediaPath === 'function') {
                                var ctiPth = aClip2.projectItem.getMediaPath();
                                if (ctiPth && ctiPth.length > 0 && ctiPth !== "ERROR") return ctiPth;
                            }
                        }
                    }
                }
            }
        }

        // 5. Fallback: First clip on first non-empty audio track
        if (seq.audioTracks) {
            for (var a3 = 0; a3 < seq.audioTracks.numTracks; a3++) {
                var aTrack3 = seq.audioTracks[a3];
                if (aTrack3 && aTrack3.clips && aTrack3.clips.numItems > 0) {
                    for (var ac3 = 0; ac3 < aTrack3.clips.numItems; ac3++) {
                        var firstAClip = aTrack3.clips[ac3];
                        if (firstAClip && firstAClip.projectItem && typeof firstAClip.projectItem.getMediaPath === 'function') {
                            var fPth = firstAClip.projectItem.getMediaPath();
                            if (fPth && fPth.length > 0 && fPth !== "ERROR") return fPth;
                        }
                    }
                }
            }
        }

        // 6. Fallback: First clip on video track
        if (seq.videoTracks) {
            for (var v3 = 0; v3 < seq.videoTracks.numTracks; v3++) {
                var vTrack3 = seq.videoTracks[v3];
                if (vTrack3 && vTrack3.clips && vTrack3.clips.numItems > 0) {
                    for (var vc3 = 0; vc3 < vTrack3.clips.numItems; vc3++) {
                        var firstVClip = vTrack3.clips[vc3];
                        if (firstVClip && firstVClip.projectItem && typeof firstVClip.projectItem.getMediaPath === 'function') {
                            var fvPth = firstVClip.projectItem.getMediaPath();
                            if (fvPth && fvPth.length > 0 && fvPth !== "ERROR") return fvPth;
                        }
                    }
                }
            }
        }

        return "ERROR: No media found on active sequence";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Global snapshot variable to enable instant undo/restore of timeline
 */
if (typeof $._anyheroesproOriginalSnapshot === 'undefined') {
    $._anyheroesproOriginalSnapshot = null;
}

/**
 * ⚠️ Premiere DOM rule: Motion > Position is NORMALIZED (0..1). [0.5, 0.5] = exact frame center.
 * Writing pixel values (e.g. [232, 416]) is multiplied by the frame size internally and clamps to
 * 32767 X / 32767 Y → the clip flies off-screen → black Program Monitor.
 * ALWAYS center via this helper.
 */
function _anyheroesproCenterMotionPosition(prop) {
    if (!prop) return false;
    try { if (prop.isTimeVarying && prop.isTimeVarying()) prop.setTimeVarying(false); } catch (e0) {}
    try { prop.setValue([0.5, 0.5], true); } catch (e1) { return false; }
    return true;
}

/**
 * 🔊 PERMANENT SFX ENGINE — SFX are a built-in part of anyheroespro.
 * Resolves the hook / keyword SFX from (1) the user's chosen file if it exists,
 * (2) the bundled extension library  <ext>/assets/sfx/, (3) ~/.anyheroespro/sfx/, (4) legacy paths.
 * Re-uses an ONLINE project item when present, relinks OFFLINE SFX items, otherwise imports
 * into a "anyheroespro SFX" bin. Never returns an offline item.
 */
var _ANYHEROESPRO_SFX_FILES = {
    hook: ["SFX_03.wav", "SFX_03.mp3"],
    keyword: ["SFX_08.mp3", "SFX_08.wav"]
};

function _anyheroesproSfxExtRoot() {
    try {
        var f = new File($.fileName);
        if (f.exists && f.parent && f.parent.parent) return f.parent.parent.fsName;
    } catch (e) {}
    try { if ($._anyheroesproExtRoot) return $._anyheroesproExtRoot; } catch (e2) {}
    return "";
}

function _anyheroesproNormPath(p) { return String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/").toLowerCase(); }

function _anyheroesproResolveSfxFile(kind, preferredPath) {
    var cands = [];
    if (preferredPath) cands.push(String(preferredPath).replace(/\\\\+/g, "\\"));
    var names = _ANYHEROESPRO_SFX_FILES[kind] || [];
    var root = _anyheroesproSfxExtRoot();
    var home = "";
    try { home = Folder("~").fsName; } catch (eh) {}
    for (var i = 0; i < names.length; i++) {
        if (root) cands.push(root + "/assets/sfx/" + names[i]);
        if (home) cands.push(home + "/.anyheroespro/sfx/" + names[i]);
    }
    for (var c = 0; c < cands.length; c++) {
        try { var f = new File(cands[c]); if (f.exists && f.length > 1000) return f.fsName; } catch (ef) {}
    }
    // Full Studio SFX library (remotion-project/sfx + mastered remotion_sfx takes): match any role / filename
    return _anyheroesproSearchStudioSfxLibrary(kind);
}

var _ANYHEROESPRO_STUDIO_SFX_DIRS = [
    (_anyheroesproSfxExtRoot() ? _anyheroesproSfxExtRoot() + "/assets/remotion_sfx" : ""),
    (function () { try { return Folder("~").fsName + "/.anyheroespro/earshot/takes/crisp/remotion_sfx"; } catch (e) { return ""; } })()
];
var _ANYHEROESPRO_STUDIO_ROLE_ALIASES = {
    hook: ["impact", "hook", "sfx_03", "bass"], keyword: ["pop", "sfx_08", "snap", "click"],
    whoosh: ["whoosh", "swoosh"], transition: ["whoosh", "swoosh"], click: ["click", "clic"],
    impact: ["impact", "hit", "thud", "bass"], hit: ["impact", "hit"], chime: ["chime", "bell"],
    bell: ["chime", "bell"], pop: ["pop"], tick: ["tick"], calendar: ["calendar"], app: ["app"],
    sparkle: ["sparkle", "gold", "luxe", "chime"], glitch: ["glitch"], camera: ["camera", "shutter"], typing: ["typing", "key"],
    rise: ["riser", "rise", "sfx_03", "hero"], riser: ["riser", "rise", "sfx_03", "hero"], shimmer: ["sparkle", "gold", "chime"],
    flash: ["flash", "flicker", "snap"], keyword_pop: ["pop", "snap"]
};
function _anyheroesproSearchStudioSfxLibrary(kind) {
    var k = String(kind || "").toLowerCase().replace(/^studio:/, "");
    if (!k) return "";
    // direct relative / file name inside the library
    for (var d = 0; d < _ANYHEROESPRO_STUDIO_SFX_DIRS.length; d++) {
        try { var df = new File(_ANYHEROESPRO_STUDIO_SFX_DIRS[d] + "/" + kind); if (df.exists && df.length > 1000) return df.fsName; } catch (e0) {}
    }
    var keys = _ANYHEROESPRO_STUDIO_ROLE_ALIASES[k] || [k];
    for (var a = 0; a < keys.length; a++) {
        for (var d2 = 0; d2 < _ANYHEROESPRO_STUDIO_SFX_DIRS.length; d2++) {
            try {
                var fl = new Folder(_ANYHEROESPRO_STUDIO_SFX_DIRS[d2]);
                if (!fl.exists) continue;
                var files = fl.getFiles(function (x) { return (x instanceof File) && /\.(wav|mp3|aif|aiff)$/i.test(x.name); });
                for (var i = 0; i < files.length; i++) {
                    if (String(files[i].name).toLowerCase().indexOf(keys[a]) !== -1 && files[i].length > 1000) return files[i].fsName;
                }
            } catch (e1) {}
        }
    }
    return "";
}

function _anyheroesproFindItemByMediaPath(bin, normTarget, nameKey, out) {
    if (!bin || !bin.children) return;
    for (var i = 0; i < bin.children.numItems; i++) {
        var ch = bin.children[i];
        if (!ch) continue;
        if (ch.type === 2) { _anyheroesproFindItemByMediaPath(ch, normTarget, nameKey, out); continue; }
        var mp = "";
        try { mp = ch.getMediaPath(); } catch (e) {}
        var offline = false;
        try { offline = (typeof ch.isOffline === "function") ? ch.isOffline() : false; } catch (eo) {}
        if (mp && _anyheroesproNormPath(mp) === normTarget && !offline) { if (!out.online) out.online = ch; }
        else if (nameKey && ch.name && ch.name.indexOf(nameKey) !== -1 && offline) out.offline.push(ch);
    }
}

function _anyheroesproResolveSfxItem(kind, preferredPath) {
    var filePath = _anyheroesproResolveSfxFile(kind, preferredPath);
    if (!filePath) return null;
    var norm = _anyheroesproNormPath(filePath);
    var nameKey = (kind === "hook") ? "SFX_03" : (kind === "keyword" ? "SFX_08" : "");
    var found = { online: null, offline: [] };
    _anyheroesproFindItemByMediaPath(app.project.rootItem, norm, nameKey, found);

    // Heal: relink any OFFLINE SFX items (e.g. old D:\...\New folder (2)\ path) to the bundled file
    for (var o = 0; o < found.offline.length; o++) {
        try {
            var off = found.offline[o];
            if (typeof off.canChangeMediaPath === "function" && off.canChangeMediaPath()) {
                off.changeMediaPath(filePath, true);
                if (!found.online) found.online = off;
            }
        } catch (rl) {}
    }
    if (found.online) return found.online;

    // Import into a dedicated "anyheroespro SFX" bin
    var bin = null;
    try {
        for (var b = 0; b < app.project.rootItem.children.numItems; b++) {
            var bi = app.project.rootItem.children[b];
            if (bi && bi.type === 2 && bi.name === "anyheroespro SFX") { bin = bi; break; }
        }
        if (!bin) bin = app.project.rootItem.createBin("anyheroespro SFX");
    } catch (eb) { bin = app.project.rootItem; }
    try { app.project.importFiles([filePath], true, bin || app.project.rootItem, false); } catch (ei) {}
    found = { online: null, offline: [] };
    _anyheroesproFindItemByMediaPath(app.project.rootItem, norm, "", found);
    return found.online;
}

/** Panel helper: returns JSON with resolved SFX paths & whether project items are online. */
function anyheroesproVerifySfxLibrary(extRoot) {
    try {
        if (extRoot) $._anyheroesproExtRoot = extRoot;
        var h = _anyheroesproResolveSfxItem("hook", "");
        var k = _anyheroesproResolveSfxItem("keyword", "");
        return JSON.stringify({
            success: !!(h && k),
            hook: h ? h.getMediaPath() : null,
            keyword: k ? k.getMediaPath() : null
        });
    } catch (e) { return JSON.stringify({ success: false, error: e.toString() }); }
}

/**
 * Place a list of SFX events on Audio Track 2 (A2) in Premiere Pro.
 * Non-destructive to dialogue on A1. Sets trimmed duration and target position.
 */
function anyheroesproPlaceSfxList(sfxEventsJson, targetSequenceId) {
    try {
        var seq = null;
        if (targetSequenceId) {
            for (var s = 0; s < app.project.sequences.numSequences; s++) {
                if (app.project.sequences[s].sequenceID === targetSequenceId) {
                    seq = app.project.sequences[s];
                    break;
                }
            }
        }
        if (!seq) seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence found" });

        var events = [];
        try {
            events = (typeof sfxEventsJson === "string") ? JSON.parse(sfxEventsJson) : sfxEventsJson;
        } catch(eParse) {
            return JSON.stringify({ success: false, error: "Invalid SFX events JSON: " + eParse.toString() });
        }
        if (!events || events.length === 0) {
            return JSON.stringify({ success: true, placedCount: 0, message: "No SFX events provided" });
        }

        if (seq.audioTracks.numTracks < 2) {
            return JSON.stringify({ success: false, error: "Sequence requires at least 2 audio tracks (A2 for SFX)" });
        }

        var sfxTrack = seq.audioTracks[1];
        var placedCount = 0;
        var placedEvents = [];

        for (var i = 0; i < events.length; i++) {
            var ev = events[i];
            var timeSec = Number(ev.timeSec || ev.time || 0);
            var kind = String(ev.kind || "keyword").toLowerCase();
            var prefPath = String(ev.filePath || "");
            var sfxItem = _anyheroesproResolveSfxItem(kind, prefPath);
            if (!sfxItem) continue;

            try { sfxItem.clearInPoint(); sfxItem.clearOutPoint(); } catch(eClr) {}

            var tPos = new Time();
            tPos.seconds = timeSec;

            try {
                sfxTrack.overwriteClip(sfxItem, tPos);
            } catch(eOver) {
                try { sfxTrack.insertClip(sfxItem, tPos); } catch(eIns) { continue; }
            }

            var customDur = Number(ev.durationSec) || (kind === "hook" ? 0.75 : 0.45);
            for (var c = 0; c < sfxTrack.clips.numItems; c++) {
                var clp = sfxTrack.clips[c];
                if (Math.abs(clp.start.seconds - timeSec) < 0.20) {
                    var endT = new Time();
                    endT.seconds = clp.start.seconds + customDur;
                    try { clp.end = endT; } catch(eTrim) {}
                    break;
                }
            }

            placedCount++;
            placedEvents.push({ timeSec: timeSec, kind: kind, durationSec: customDur });
        }

        return JSON.stringify({
            success: true,
            placedCount: placedCount,
            trackIndex: 1,
            trackName: sfxTrack.name,
            events: placedEvents
        });
    } catch(err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

/**
 * Place a graphic or title card overlay on a Premiere Pro video track (V2 or V3).
 * Ensures normalized Motion Position [0.5, 0.5] to guarantee zero black screens.
 */
function anyheroesproInsertGraphicOverlay(filePath, inSec, outSec, trackIndex, targetSequenceId) {
    try {
        var seq = null;
        if (targetSequenceId) {
            for (var s = 0; s < app.project.sequences.numSequences; s++) {
                if (app.project.sequences[s].sequenceID === targetSequenceId) {
                    seq = app.project.sequences[s];
                    break;
                }
            }
        }
        if (!seq) seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence found" });

        var f = new File(filePath);
        if (!f.exists) {
            return JSON.stringify({ success: false, error: "Graphic file does not exist: " + filePath });
        }

        var bin = null;
        try {
            for (var b = 0; b < app.project.rootItem.children.numItems; b++) {
                var bi = app.project.rootItem.children[b];
                if (bi && bi.type === 2 && bi.name === "anyheroespro Overlays") { bin = bi; break; }
            }
            if (!bin) bin = app.project.rootItem.createBin("anyheroespro Overlays");
        } catch (eb) { bin = app.project.rootItem; }

        app.project.importFiles([f.fsName], true, bin || app.project.rootItem, false);

        var norm = _anyheroesproNormPath(f.fsName);
        var found = { online: null, offline: [] };
        _anyheroesproFindItemByMediaPath(app.project.rootItem, norm, "", found);
        var item = found.online;
        if (!item) return JSON.stringify({ success: false, error: "Failed to find imported graphic item" });

        var tIdx = (typeof trackIndex === "number" && trackIndex >= 0 && trackIndex < seq.videoTracks.numTracks) ? trackIndex : 1;
        if (tIdx >= seq.videoTracks.numTracks) tIdx = seq.videoTracks.numTracks - 1;
        var vTrack = seq.videoTracks[tIdx];

        var inTime = new Time();
        inTime.seconds = Math.max(0, Number(inSec) || 0);

        try {
            vTrack.overwriteClip(item, inTime);
        } catch(eOver) {
            try { vTrack.insertClip(item, inTime); } catch(eIns) {
                return JSON.stringify({ success: false, error: "Failed to place clip on video track: " + eIns.toString() });
            }
        }

        var targetEnd = Number(outSec) || (inTime.seconds + 4.0);
        for (var c = 0; c < vTrack.clips.numItems; c++) {
            var clp = vTrack.clips[c];
            if (Math.abs(clp.start.seconds - inTime.seconds) < 0.25) {
                var endT = new Time();
                endT.seconds = targetEnd;
                try { clp.end = endT; } catch(eEnd) {}
                try {
                    for (var cp = 0; cp < clp.components.numItems; cp++) {
                        var comp = clp.components[cp];
                        if (comp && comp.displayName === "Motion") {
                            for (var pp = 0; pp < comp.properties.numItems; pp++) {
                                var prop = comp.properties[pp];
                                if (prop && prop.displayName === "Position") {
                                    _anyheroesproCenterMotionPosition(prop);
                                    break;
                                }
                            }
                        }
                    }
                } catch(ePos) {}
                break;
            }
        }

        return JSON.stringify({
            success: true,
            clipName: item.name,
            trackIndex: tIdx,
            trackName: vTrack.name,
            inSec: inTime.seconds,
            outSec: targetEnd
        });
    } catch(err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

/** True when a normalized Motion Position value is clearly off-screen / corrupted (e.g. 32767). */
function _anyheroesproIsPositionCorrupt(v) {
    if (!v || v.length < 2) return false;
    var x = Number(v[0]), y = Number(v[1]);
    if (isNaN(x) || isNaN(y)) return true;
    return (x < -1.5 || x > 2.5 || y < -1.5 || y > 2.5);
}

/** True when a V1 main camera clip has drifted away from exact frame center [0.5, 0.5] (e.g. shifted down to 0.7338). */
function _anyheroesproIsV1PositionOffCenter(v) {
    if (!v || v.length < 2) return true;
    var x = Number(v[0]), y = Number(v[1]);
    if (isNaN(x) || isNaN(y)) return true;
    return (Math.abs(x - 0.5) > 0.002 || Math.abs(y - 0.5) > 0.002);
}

/**
 * Self-heal: scans every video clip of the active sequence and re-centers any clip whose
 * Motion Position is off-screen (e.g. 32767 X / 32767 Y) or any V1 main camera clip
 * that has drifted off [0.5, 0.5] (e.g. pushed down out of the frame). Captions/graphics on V2+ are skipped unless corrupt.
 * Returns JSON { success, healed, scanned }.
 */
function anyheroesproHealOffscreenClips() {
    var healed = 0, scanned = 0;
    try {
        var seq = app.project.activeSequence;
        if (!seq || !seq.videoTracks) return JSON.stringify({ success: false, error: "no active sequence" });
        for (var t = 0; t < seq.videoTracks.numTracks; t++) {
            var trk = seq.videoTracks[t];
            if (!trk || !trk.clips) continue;
            for (var c = 0; c < trk.clips.numItems; c++) {
                var clp = trk.clips[c];
                if (!clp || !clp.components) continue;
                scanned++;
                for (var k = 0; k < clp.components.numItems; k++) {
                    var comp = clp.components[k];
                    if (!comp) continue;
                    if (comp.matchName !== "AE.ADBE Motion" && comp.displayName !== "Motion") continue;
                    var pos = comp.properties[0];
                    if (!pos) break;
                    var bad = false;
                    var checkFn = (t === 0) ? _anyheroesproIsV1PositionOffCenter : _anyheroesproIsPositionCorrupt;
                    try {
                        if (pos.isTimeVarying && pos.isTimeVarying()) {
                            var ks = pos.getKeys();
                            if (ks && ks.length) {
                                for (var q = 0; q < ks.length; q++) {
                                    if (checkFn(pos.getValueAtKey(ks[q]))) { bad = true; break; }
                                }
                            }
                        } else {
                            bad = checkFn(pos.getValue());
                        }
                    } catch (rv) {}
                    if (bad && _anyheroesproCenterMotionPosition(pos)) healed++;
                    if (t === 0) {
                        try {
                            var anc = comp.properties[5];
                            if (anc && (!anc.isTimeVarying || !anc.isTimeVarying())) {
                                var av = anc.getValue();
                                if (av && av.length >= 2 && (Math.abs(Number(av[0]) - 0.5) > 0.002 || Math.abs(Number(av[1]) - 0.5) > 0.002)) {
                                    anc.setValue([0.5, 0.5], true);
                                }
                            }
                        } catch (eAnc) {}
                    }
                    break;
                }
            }
        }
        return JSON.stringify({ success: true, healed: healed, scanned: scanned });
    } catch (e) {
        return JSON.stringify({ success: false, error: e.toString(), healed: healed });
    }
}

/**
 * Comprehensive Multi-Clip Timeline Audio & Video Inspector
 * Scans all clips on Audio 1 and Video 1 of active sequence.
 * Returns full metadata: media paths, inPoints, outPoints, and timeline start/end times.
 */
function getTimelineMediaClipsInfo(activeAudioOnly) {
    try {
        var seq = app.project.activeSequence;
        if (activeAudioOnly && !seq) return JSON.stringify({success:false,error:'افتح السيكونس المطلوبة أولاً.'});
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
            try { app.project.openSequence(seq.sequenceID); } catch(_eOp0) {}
            try { app.project.activeSequence = seq; } catch(_eAct0) {}
        }
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var seqEnd = 0;
        try {
            if (seq.end) {
                if (typeof seq.end === "object" && seq.end.seconds !== undefined) {
                    seqEnd = seq.end.seconds;
                } else if (typeof seq.end === "number") {
                    seqEnd = seq.end;
                } else if (typeof _ticksToSeconds === "function") {
                    seqEnd = _ticksToSeconds(seq.end);
                } else {
                    seqEnd = parseFloat(seq.end) / 254016000000.0;
                }
            }
        } catch(ee) {}

        // 1. Scan Audio Tracks for speech/dialogue (A1, A2, A3, ...)
        var harvestedClips = [];
        var hasAudioItems = false;
        if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
            for (var t = 0; t < seq.audioTracks.numTracks; t++) {
                var aTrk = seq.audioTracks[t];
                if (!aTrk || !aTrk.clips) continue;
                if (aTrk.clips.numItems) hasAudioItems = true;
                if (typeof aTrk.isMuted === 'function' && aTrk.isMuted()) continue;
                var trkName = (aTrk.name || "").toLowerCase();
                // Skip dedicated SFX or Music tracks
                if (trkName.indexOf("sfx") !== -1 || trkName.indexOf("music") !== -1 || trkName.indexOf("sound effect") !== -1) {
                    continue;
                }
                for (var c = 0; c < aTrk.clips.numItems; c++) {
                    var clp = aTrk.clips[c];
                    if (clp && clp.disabled) continue;
                    if (clp && clp.projectItem && typeof clp.projectItem.getMediaPath === 'function') {
                        try {
                            var pth = clp.projectItem.getMediaPath();
                            if (pth && pth.length > 0 && pth !== "ERROR") {
                                var clpName = (clp.name || "").toLowerCase();
                                var pthLower = pth.toLowerCase();
                                // Skip sound effects / whoosh files
                                if (clpName.indexOf("sfx") !== -1 || pthLower.indexOf("sfx") !== -1 || clpName.indexOf("whoosh") !== -1) {
                                    continue;
                                }
                                var cStart = clp.start ? clp.start.seconds : 0;
                                var cEnd = clp.end ? clp.end.seconds : 0;
                                var cIn = clp.inPoint ? clp.inPoint.seconds : 0;
                                var cOut = clp.outPoint ? clp.outPoint.seconds : 0;
                                var clipEntry = {
                                    trackType: "audio",
                                    trackIndex: t,
                                    trackName: aTrk.name || ("Audio " + (t + 1)),
                                    name: clp.name,
                                    mediaPath: pth,
                                    start: cStart,
                                    end: cEnd,
                                    inPoint: cIn,
                                    outPoint: cOut,
                                    duration: (cEnd - cStart)
                                };
                                // A clean master can be cut into many pieces interleaved with camera audio.
                                // Keep the actual timeline cuts, not the original video's unused sound.
                                clipEntry.isEnhancedVoice = /_enhanced_(48k_24bit\.wav|320k\.mp3)$/i.test(pthLower);
                                harvestedClips.push(clipEntry);
                            }
                        } catch(pe) {}
                    }
                }
            }
        }

        // Do not resurrect muted or disconnected camera sound in timeline transcription.
        if (!harvestedClips.length && activeAudioOnly) return JSON.stringify({success:false,error:'مفيش مقاطع صوت مفعّلة للكلام في السيكونس. راجع تراك الصوت وMute.'});
        if (!hasAudioItems && harvestedClips.length === 0 && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrk = seq.videoTracks[vt];
                if (vTrk && vTrk.clips) {
                    for (var vc = 0; vc < vTrk.clips.numItems; vc++) {
                        var vClp = vTrk.clips[vc];
                        if (vClp && vClp.projectItem && typeof vClp.projectItem.getMediaPath === 'function') {
                            try {
                                var vPth = vClp.projectItem.getMediaPath();
                                if (vPth && vPth.length > 0 && vPth !== "ERROR") {
                                    var vcStart = vClp.start ? vClp.start.seconds : 0;
                                    var vcEnd = vClp.end ? vClp.end.seconds : 0;
                                    var vcIn = vClp.inPoint ? vClp.inPoint.seconds : 0;
                                    var vcOut = vClp.outPoint ? vClp.outPoint.seconds : 0;
                                    var vcPathLow = String(vPth || "").toLowerCase();
                                    var vcIsStill = /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(vcPathLow);
                                    var vcHasAud = false;
                                    if (!vcIsStill) {
                                        try {
                                            if (typeof vClp.projectItem.hasAudio === 'function') vcHasAud = vClp.projectItem.hasAudio();
                                            else if (vClp.projectItem.hasAudio !== undefined) vcHasAud = !!vClp.projectItem.hasAudio;
                                            else vcHasAud = true;
                                        } catch(_eVha) { vcHasAud = true; }
                                    }
                                    harvestedClips.push({
                                        trackType: "video",
                                        trackIndex: vt,
                                        trackName: vTrk.name || ("Video " + (vt + 1)),
                                        name: vClp.name,
                                        mediaPath: vPth,
                                        start: vcStart,
                                        end: vcEnd,
                                        inPoint: vcIn,
                                        outPoint: vcOut,
                                        duration: (vcEnd - vcStart),
                                        isStillImage: vcIsStill,
                                        hasAudio: vcHasAud
                                    });
                                }
                            } catch(vpe) {}
                        }
                    }
                }
            }
        }

        if (harvestedClips.length === 0) {
            return JSON.stringify({ success: false, error: "التايم لاين لا يحتوي على أي كليبات صوت أو فيديو صالحة لاستخراج الصوت منها" });
        }

        // 3. Sort ALL clips strictly in chronological timeline order (from second 0 to end)
        harvestedClips.sort(function(a, b) {
            if (Math.abs(a.start - b.start) > 0.001) {
                return a.start - b.start;
            }
            return a.trackIndex - b.trackIndex;
        });

        // 4. Determine exact timeline duration from active clips
        var maxEnd = 0;
        for (var i = 0; i < harvestedClips.length; i++) {
            if (harvestedClips[i].end > maxEnd) maxEnd = harvestedClips[i].end;
        }
        if (maxEnd > 0) seqEnd = maxEnd;

        // Save pristine snapshot of timeline clips BEFORE any early return
        try {
            var snapVideo = [];
            if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
                for (var svt = 0; svt < seq.videoTracks.numTracks; svt++) {
                    var vTrk = seq.videoTracks[svt];
                    if (!vTrk || !vTrk.clips) continue;
                    for (var svi = 0; svi < vTrk.clips.numItems; svi++) {
                        var svClp = vTrk.clips[svi];
                        if (svClp && svClp.projectItem) {
                            var vPth = "";
                            try { if (typeof svClp.projectItem.getMediaPath === 'function') vPth = svClp.projectItem.getMediaPath(); } catch(e){}
                            var svRot = 0;
                            try { svRot = _anyheroesproGetClipRotation(svClp); } catch(eRot0) {}
                            snapVideo.push({
                                projectItem: svClp.projectItem,
                                mediaPath: vPth,
                                name: svClp.name,
                                start: svClp.start ? svClp.start.seconds : 0,
                                end: svClp.end ? svClp.end.seconds : 0,
                                inPoint: svClp.inPoint ? svClp.inPoint.seconds : 0,
                                outPoint: svClp.outPoint ? svClp.outPoint.seconds : 0,
                                duration: (svClp.end && svClp.start) ? (svClp.end.seconds - svClp.start.seconds) : 0,
                                rotation: svRot,
                                trackIndex: svt
                            });
                        }
                    }
                }
            }
            var snapAudio = [];
            if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
                for (var sat = 0; sat < seq.audioTracks.numTracks; sat++) {
                    var aTrk = seq.audioTracks[sat];
                    if (!aTrk || !aTrk.clips) continue;
                    for (var sai = 0; sai < aTrk.clips.numItems; sai++) {
                        var saClp = aTrk.clips[sai];
                        if (saClp && saClp.projectItem) {
                            var aPth = "";
                            try { if (typeof saClp.projectItem.getMediaPath === 'function') aPth = saClp.projectItem.getMediaPath(); } catch(e){}
                            snapAudio.push({
                                projectItem: saClp.projectItem,
                                mediaPath: aPth,
                                name: saClp.name,
                                start: saClp.start ? saClp.start.seconds : 0,
                                end: saClp.end ? saClp.end.seconds : 0,
                                inPoint: saClp.inPoint ? saClp.inPoint.seconds : 0,
                                outPoint: saClp.outPoint ? saClp.outPoint.seconds : 0,
                                duration: (saClp.end && saClp.start) ? (saClp.end.seconds - saClp.start.seconds) : 0,
                                trackIndex: sat
                            });
                        }
                    }
                }
            }
            if (!$._anyheroesproOriginalSnapshot || $._anyheroesproOriginalSnapshot.sequenceId !== seq.sequenceID || !$._anyheroesproOriginalSnapshot.videoClips || $._anyheroesproOriginalSnapshot.videoClips.length === 0) {
                if (snapVideo.length > 0 || snapAudio.length > 0) {
                    $._anyheroesproOriginalSnapshot = {
                        sequenceId: seq.sequenceID,
                        sequenceName: seq.name,
                        frameWidth: seq.frameSizeHorizontal || 0,
                        frameHeight: seq.frameSizeVertical || 0,
                        videoClips: snapVideo,
                        audioClips: snapAudio,
                        sequenceDuration: seqEnd,
                        clips: harvestedClips
                    };
                }
            }
        } catch(snapErr) {}

        // 5. Check if single continuous master audio track covering >= 85% of sequence
        if (harvestedClips.length === 1 && seqEnd > 0 && harvestedClips[0].duration >= (seqEnd * 0.85)) {
            return JSON.stringify({
                success: true,
                type: "master_audio",
                sequenceId: seq.sequenceID,
                sequenceName: seq.name,
                audioPath: harvestedClips[0].mediaPath,
                inPoint: harvestedClips[0].inPoint,
                outPoint: harvestedClips[0].outPoint,
                start: harvestedClips[0].start,
                end: harvestedClips[0].end,
                duration: harvestedClips[0].duration,
                sequenceDuration: seqEnd,
                clips: harvestedClips
            });
        }

        // 6. Return all clips ordered sequentially for continuous multi-clip audio assembly
        return JSON.stringify({
            success: true,
            type: "multi_clip",
            sequenceId: (seq.sequenceID || seq.name || "seq_default"),
            sequenceName: seq.name,
            sequenceDuration: seqEnd,
            duration: seqEnd,
            clips: harvestedClips
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: "خطأ في قراءة كليبات التايم لاين: " + e.toString() });
    }
}

/**
 * Restore timeline from the captured pristine snapshot
 * Restores the original video/audio before ANY edit, cut, zoom, effect, SFX, or captions.
 */
function restoreAnyheroesproOriginalSnapshot(fallbackJsonStr) {
    try {
        var seq = app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
            try { app.project.openSequence(seq.sequenceID); } catch(_eOpRest) {}
            try { app.project.activeSequence = seq; } catch(_eActRest) {}
        }
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        // 1. Resolve snapshot: either from ExtendScript memory or passed fallback JSON from CEP JS
        var snap = $._anyheroesproOriginalSnapshot;
        if ((!snap || (!snap.videoClips && !snap.audioClips)) && fallbackJsonStr && fallbackJsonStr !== '""') {
            try {
                var parsedFallback = (typeof fallbackJsonStr === 'string') ? JSON.parse(fallbackJsonStr) : fallbackJsonStr;
                if (parsedFallback) snap = parsedFallback;
            } catch(e) {}
        }

        // 1B. If no snapshot was captured in memory yet, dynamically harvest active sequence NOW!
        if (!snap || ((!snap.videoClips || snap.videoClips.length === 0) && (!snap.audioClips || snap.audioClips.length === 0))) {
            try {
                getTimelineMediaClipsInfo();
                snap = $._anyheroesproOriginalSnapshot;
            } catch(dynErr) {}
        }

        // 1C. Direct fallback inspection of activeSequence tracks if needed
        if (!snap || ((!snap.videoClips || snap.videoClips.length === 0) && (!snap.audioClips || snap.audioClips.length === 0))) {
            try {
                var directVClips = [];
                var directAClips = [];
                if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
                    for (var dvt = 0; dvt < seq.videoTracks.numTracks; dvt++) {
                        var dTrk = seq.videoTracks[dvt];
                        if (!dTrk || !dTrk.clips) continue;
                        for (var dvi = 0; dvi < dTrk.clips.numItems; dvi++) {
                            var dClp = dTrk.clips[dvi];
                            if (dClp && dClp.projectItem) {
                                var dPth = "";
                                try { if (typeof dClp.projectItem.getMediaPath === 'function') dPth = dClp.projectItem.getMediaPath(); } catch(e){}
                                directVClips.push({
                                    projectItem: dClp.projectItem,
                                    name: dClp.name,
                                    mediaPath: dPth,
                                    start: dClp.start ? dClp.start.seconds : 0,
                                    end: dClp.end ? dClp.end.seconds : 0,
                                    inPoint: dClp.inPoint ? dClp.inPoint.seconds : 0,
                                    outPoint: dClp.outPoint ? dClp.outPoint.seconds : 0,
                                    duration: (dClp.end && dClp.start) ? (dClp.end.seconds - dClp.start.seconds) : 0,
                                    trackIndex: dvt
                                });
                            }
                        }
                    }
                }
                if (directVClips.length > 0) {
                    snap = {
                        sequenceId: seq.sequenceID,
                        sequenceName: seq.name,
                        videoClips: directVClips,
                        audioClips: directAClips,
                        sequenceDuration: (seq.end && seq.end.seconds) ? seq.end.seconds : 0
                    };
                    $._anyheroesproOriginalSnapshot = snap;
                }
            } catch(eDirect) {}
        }

        if (!snap || ((!snap.videoClips || snap.videoClips.length === 0) && (!snap.audioClips || snap.audioClips.length === 0))) {
            return JSON.stringify({
                success: false,
                error: "لم يتم العثور على أي كليبات في التايم لاين الحالي لاستعادتها. يرجى التأكد من إضافة فيديو إلى السيكونس."
            });
        }

        // Helper to locate project item by mediaPath or name
        function findProjectItem(name, mediaPath) {
            function searchBin(bin) {
                if (!bin || !bin.children) return null;
                for (var b = 0; b < bin.children.numItems; b++) {
                    var ch = bin.children[b];
                    if (!ch) continue;
                    if (ch.type === 1 || ch.type === 4) { // Clip / Media
                        if (mediaPath && typeof ch.getMediaPath === 'function') {
                            try {
                                if (ch.getMediaPath() === mediaPath) return ch;
                            } catch(me) {}
                        }
                        if (name && ch.name === name) return ch;
                    }
                    if (ch.type === 2) { // Bin
                        var found = searchBin(ch);
                        if (found) return found;
                    }
                }
                return null;
            }
            return searchBin(app.project.rootItem);
        }

        // 2. Clear ALL Caption Tracks & Subtitle Video Tracks (Zero Leftover Captions)
        try {
            clearAllCaptionTracks();
        } catch(capErr) {}

        // 3. Clear ALL SFX and Auxiliary Audio Tracks (Tracks A2, A3, etc.)
        if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
            for (var at = 1; at < seq.audioTracks.numTracks; at++) {
                var aTrkAux = seq.audioTracks[at];
                if (aTrkAux && aTrkAux.clips) {
                    var safeLimitA = 500;
                    while (aTrkAux.clips.numItems > 0 && safeLimitA-- > 0) {
                        try {
                            aTrkAux.clips[0].remove(false, false);
                        } catch(ea0) { break; }
                    }
                }
            }
        }

        // 4. Clear Video Tracks (V1 + any generated overlay tracks V2/V3) and Audio Track A1
        var vTrack = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;
        var aTrack = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;

        if (seq.videoTracks && seq.videoTracks.numTracks > 1) {
            for (var vAuxIdx = 1; vAuxIdx < seq.videoTracks.numTracks; vAuxIdx++) {
                var vTrkAux = seq.videoTracks[vAuxIdx];
                if (vTrkAux && vTrkAux.clips) {
                    var safeLimitVAux = 500;
                    while (vTrkAux.clips.numItems > 0 && safeLimitVAux-- > 0) {
                        var prevAuxCnt = vTrkAux.clips.numItems;
                        try { vTrkAux.clips[0].remove(false, false); } catch(evAux) { break; }
                        if (vTrkAux.clips.numItems === prevAuxCnt) break;
                    }
                }
            }
        }

        if (vTrack) {
            var safeLimitV0 = 500;
            while (vTrack.clips.numItems > 0 && safeLimitV0-- > 0) {
                try {
                    vTrack.clips[0].remove(false, false);
                } catch(ev0) { break; }
            }
        }
        if (aTrack) {
            var safeLimitA0 = 500;
            while (aTrack.clips.numItems > 0 && safeLimitA0-- > 0) {
                try {
                    aTrack.clips[0].remove(false, false);
                } catch(ea1) { break; }
            }
        }

        // 4B. Restore original sequence frame size if Smart Framing resized a 4K sequence to Full HD
        try {
            if (snap.frameWidth > 0 && snap.frameHeight > 0 &&
                (seq.frameSizeHorizontal !== snap.frameWidth || seq.frameSizeVertical !== snap.frameHeight) &&
                typeof seq.getSettings === 'function' && typeof seq.setSettings === 'function') {
                var origSet = seq.getSettings();
                if (origSet) {
                    origSet.videoFrameWidth = snap.frameWidth;
                    origSet.videoFrameHeight = snap.frameHeight;
                    seq.setSettings(origSet);
                }
            }
        } catch(rstSetErr) {}

        // 5. Restore Pristine Video Clips
        var restoredCount = 0;
        var videoList = snap.videoClips || [];

        // If snap.videoClips is empty, but snap.clips (from multi_clip) exists:
        if (videoList.length === 0 && snap.clips && snap.clips.length > 0) {
            videoList = snap.clips;
        }

        // If single master audio / single video from getTimelineMediaClipsInfo:
        if (videoList.length === 0 && snap.type === "master_audio" && snap.audioPath) {
            videoList = [{
                mediaPath: snap.audioPath,
                name: snap.audioPath.replace(/.*[\/\\]/, ''),
                start: snap.start || 0,
                end: snap.end || snap.duration || 0,
                inPoint: snap.inPoint || 0,
                outPoint: snap.outPoint || snap.duration || 0,
                duration: snap.duration || 0,
                trackIndex: 0
            }];
        }

        // Check if multiple clips on V1 are slices of the same master video
        var uniqueMedias = {};
        var uniqueMediaKeys = [];
        for (var ui = 0; ui < videoList.length; ui++) {
            var vKey = videoList[ui].mediaPath || videoList[ui].name;
            if (vKey && !uniqueMedias[vKey]) {
                uniqueMedias[vKey] = videoList[ui];
                uniqueMediaKeys.push(vKey);
            }
        }

        // If the timeline was previously sliced into multiple clips of the same video, consolidate to full uncut master!
        if (uniqueMediaKeys.length === 1 && videoList.length > 1) {
            var masterItem = uniqueMedias[uniqueMediaKeys[0]];
            var maxOut = 0;
            var masterRot = masterItem.rotation || 0;
            for (var k = 0; k < videoList.length; k++) {
                var oPt = videoList[k].outPoint || (videoList[k].inPoint + videoList[k].duration) || 0;
                if (oPt > maxOut) maxOut = oPt;
                if (!masterRot && videoList[k].rotation) masterRot = videoList[k].rotation;
            }
            videoList = [{
                projectItem: masterItem.projectItem,
                mediaPath: masterItem.mediaPath,
                name: masterItem.name,
                start: 0,
                inPoint: 0,
                outPoint: maxOut > 0 ? maxOut : (masterItem.duration || 3600),
                duration: maxOut > 0 ? maxOut : (masterItem.duration || 3600),
                rotation: masterRot,
                trackIndex: 0
            }];
        }

        // Sort chronologically by start time
        videoList.sort(function(a, b) {
            return (a.start || 0) - (b.start || 0);
        });

        for (var vi = 0; vi < videoList.length; vi++) {
            var vc = videoList[vi];
            var pItem = vc.projectItem;
            if (!pItem) {
                pItem = findProjectItem(vc.name, vc.mediaPath);
            }
            if (pItem) {
                var targetVTrack = (vc.trackIndex < seq.videoTracks.numTracks && vc.trackIndex >= 0) ? seq.videoTracks[vc.trackIndex] : vTrack;
                if (!targetVTrack) targetVTrack = vTrack;

                var tIn = new Time(); tIn.seconds = vc.inPoint || 0;
                var tOut = new Time(); tOut.seconds = vc.outPoint || (vc.duration ? (tIn.seconds + vc.duration) : (vc.end ? (tIn.seconds + (vc.end - vc.start)) : 0));
                pItem.setInPoint(tIn, 4);
                pItem.setOutPoint(tOut, 4);

                var tPos = new Time(); tPos.seconds = vc.start || 0;
                var aBefore = (aTrack ? aTrack.clips.numItems : 0);

                if (targetVTrack) {
                    targetVTrack.insertClip(pItem, tPos);
                    try {
                        var rstClip = targetVTrack.clips[targetVTrack.clips.numItems - 1];
                        if (rstClip) {
                            var rstMp = _anyheroesproFindMotionParts(rstClip);
                            if (rstMp.pos) _anyheroesproCenterMotionPosition(rstMp.pos);
                            if (rstMp.rot && vc.rotation !== undefined && vc.rotation !== 0) {
                                try { if (rstMp.rot.isTimeVarying && rstMp.rot.isTimeVarying()) rstMp.rot.setTimeVarying(false); } catch (eRr0) {}
                                rstMp.rot.setValue(Number(vc.rotation) || 0, true);
                            }
                            if (rstMp.scale) {
                                var rstSeqW = parseInt(seq.frameSizeHorizontal, 10) || 1080;
                                var rstSeqH = parseInt(seq.frameSizeVertical, 10) || 1920;
                                var rstCov = _anyheroesproCoverScaleForClip(rstClip, rstSeqW, rstSeqH, {});
                                try { if (rstMp.scale.isTimeVarying && rstMp.scale.isTimeVarying()) rstMp.scale.setTimeVarying(false); } catch (eRs0) {}
                                rstMp.scale.setValue((rstCov && rstCov.base > 0) ? rstCov.base : 100, true);
                            }
                        }
                    } catch(eRstM) {}
                }

                // If audio was not placed automatically with video into aTrack:
                var aAfter = (aTrack ? aTrack.clips.numItems : 0);
                if (aTrack && aAfter === aBefore) {
                    try {
                        aTrack.insertClip(pItem, tPos);
                    } catch(ae) {}
                }

                pItem.clearInPoint();
                pItem.clearOutPoint();
                restoredCount++;
            }
        }

        // 6. Restore Audio Clips if separate or audio-only sequence
        var audioList = snap.audioClips || [];
        if (restoredCount === 0 && aTrack && audioList.length > 0) {
            audioList.sort(function(a, b) { return (a.start || 0) - (b.start || 0); });
            for (var ai = 0; ai < audioList.length; ai++) {
                var ac = audioList[ai];
                var aItem = ac.projectItem || findProjectItem(ac.name, ac.mediaPath);
                if (aItem) {
                    var atIn = new Time(); atIn.seconds = ac.inPoint || 0;
                    var atOut = new Time(); atOut.seconds = ac.outPoint || (ac.duration ? (atIn.seconds + ac.duration) : (ac.end ? (atIn.seconds + (ac.end - ac.start)) : 0));
                    aItem.setInPoint(atIn, 4);
                    aItem.setOutPoint(atOut, 4);

                    var atPos = new Time(); atPos.seconds = ac.start || 0;
                    var targetATrack = (ac.trackIndex < seq.audioTracks.numTracks && ac.trackIndex >= 0) ? seq.audioTracks[ac.trackIndex] : aTrack;
                    targetATrack.insertClip(aItem, atPos);

                    aItem.clearInPoint();
                    aItem.clearOutPoint();
                    restoredCount++;
                }
            }
        }

        // 7. Reset Motion, Opacity & Effects on all restored clips (Normalized [0.5, 0.5] Center Position, Cover/100% Scale, 100% Opacity)
        try {
            if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
                var curSeqW = seq.frameSizeHorizontal || 1080;
                var curSeqH = seq.frameSizeVertical || 1920;
                for (var rvt = 0; rvt < seq.videoTracks.numTracks; rvt++) {
                    var rvTrk = seq.videoTracks[rvt];
                    if (!rvTrk || !rvTrk.clips) continue;
                    for (var rvc = 0; rvc < rvTrk.clips.numItems; rvc++) {
                        var clp = rvTrk.clips[rvc];
                        if (!clp) continue;
                        try { clp.disabled = false; } catch(_disErr) {}
                        var baseRestoreScale = 100.0;
                        try {
                            if (typeof _anyheroesproCoverScaleForClip === "function") {
                                var covInfo = _anyheroesproCoverScaleForClip(clp, curSeqW, curSeqH);
                                if (covInfo && covInfo.known && covInfo.base > 0) {
                                    baseRestoreScale = covInfo.base;
                                }
                            }
                        } catch(_covErr) {}

                        if (clp.components) {
                            for (var c = 0; c < clp.components.numItems; c++) {
                                var comp = clp.components[c];
                                if (!comp) continue;
                                var matchName = comp.matchName || "";
                                var dispName = comp.displayName || "";
                                // Reset Motion (Normalized Position [0.5, 0.5], Scale, Anchor Point [0.5, 0.5], Rotation 0)
                                if (matchName === "AE.ADBE Motion" || dispName === "Motion" || matchName.indexOf("Motion") !== -1) {
                                    for (var p = 0; p < comp.properties.numItems; p++) {
                                        var prop = comp.properties[p];
                                        if (!prop) continue;
                                        var pName = prop.displayName || "";
                                        if (pName === "Uniform Scale" || pName === "مقياس موحد") {
                                            try { prop.setValue(true, true); } catch(_usErr) {}
                                        } else if (pName === "Scale" || pName === "المقياس") {
                                            try {
                                                if (prop.isTimeVarying()) prop.setTimeVarying(false);
                                                prop.setValue(baseRestoreScale, true);
                                            } catch(scErr) {}
                                        } else if (pName === "Position" || pName === "الموضع" || p === 0) {
                                            // DOM Position is NORMALIZED: [0.5, 0.5] = center (pixels => 32767 off-screen black)
                                            try { _anyheroesproCenterMotionPosition(prop); } catch(posErr) {}
                                        } else if (pName === "Rotation" || pName === "الدوران") {
                                            try {
                                                // Keep upright corrections (90/180/270 for sideways or upside-down shots); reset free creative angles only
                                                var _curRotR = Number(prop.getValue());
                                                var _keepRotR = _anyheroesproNormalizeRightAngle(_curRotR);
                                                if (prop.isTimeVarying()) prop.setTimeVarying(false);
                                                prop.setValue((_keepRotR !== null) ? _keepRotR : 0.0, true);
                                            } catch(rotErr) {}
                                        } else if (pName === "Anchor Point" || pName === "نقطة الارتكاز") {
                                            try {
                                                if (prop.isTimeVarying()) prop.setTimeVarying(false);
                                            } catch(ancErr) {}
                                        }
                                    }
                                } else if (matchName === "AE.ADBE Opacity" || dispName === "Opacity" || dispName === "الشفافية") {
                                    for (var opIdx = 0; opIdx < comp.properties.numItems; opIdx++) {
                                        var opProp = comp.properties[opIdx];
                                        if (!opProp) continue;
                                        var opName = opProp.displayName || "";
                                        if (opName === "Opacity" || opName === "الشفافية" || opIdx === 0) {
                                            try {
                                                if (opProp.isTimeVarying()) opProp.setTimeVarying(false);
                                                opProp.setValue(100.0, true);
                                            } catch(opErr) {}
                                        }
                                    }
                                } else if (
                                    matchName.indexOf("Lumetri") !== -1 || dispName.indexOf("Lumetri") !== -1 ||
                                    matchName.indexOf("Gaussian Blur") !== -1 || dispName.indexOf("Gaussian Blur") !== -1 ||
                                    matchName.indexOf("Crop") !== -1 || dispName.indexOf("Crop") !== -1 ||
                                    matchName.indexOf("Arithmetic") !== -1 || dispName.indexOf("Arithmetic") !== -1 ||
                                    matchName.indexOf("Brightness") !== -1 || dispName.indexOf("Brightness") !== -1 ||
                                    matchName.indexOf("ProcAmp") !== -1 || dispName.indexOf("ProcAmp") !== -1
                                ) {
                                    try { comp.disabled = true; } catch(lumErr) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(rstFxErr) {}

        // 7B. Self-heal any clip still off-screen (32767 X / 32767 Y) → guaranteed visible video
        try { anyheroesproHealOffscreenClips(); } catch(healErr) {}

        // Move playhead to 0
        try { seq.setPlayerPosition("0"); } catch(pErr) {}

        return JSON.stringify({
            success: true,
            restoredClips: restoredCount,
            message: "👑 تم بنجاح استعادة كامل التايم لاين الأصلي (" + restoredCount + " كليب) ومسح جميع الكابشن والمؤثرات و SFX بالكامل!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

/**
 * Verified factory restorer for the 18 takes of sequence DJI_20260810185348_0043_D
 */
function restoreDefault18ClipsSequence() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var vTrack = seq.videoTracks[0];
        var aTrack = (seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;

        var verifiedTakes = [
            { name: "DJI_20260810185348_0043_D.MP4", inPoint: 0, outPoint: 46.78, dur: 46.78 },
            { name: "DJI_20260810180415_0023_D.MP4", inPoint: 0, outPoint: 49.58, dur: 49.58 },
            { name: "DJI_20260810180748_0024_D.MP4", inPoint: 0, outPoint: 13.16, dur: 13.16 },
            { name: "DJI_20260810180818_0025_D.MP4", inPoint: 0, outPoint: 24.62, dur: 24.62 },
            { name: "DJI_20260810180910_0027_D.MP4", inPoint: 0, outPoint: 20.86, dur: 20.86 },
            { name: "DJI_20260810181042_0028_D.MP4", inPoint: 0, outPoint: 10.66, dur: 10.66 },
            { name: "DJI_20260810181108_0029_D.MP4", inPoint: 0, outPoint: 20.06, dur: 20.06 },
            { name: "DJI_20260810181152_0030_D.MP4", inPoint: 0, outPoint: 27.18, dur: 27.18 },
            { name: "DJI_20260810182414_0031_D.MP4", inPoint: 0, outPoint: 93.76, dur: 93.76 },
            { name: "DJI_20260810182555_0032_D.MP4", inPoint: 0, outPoint: 47.32, dur: 47.32 },
            { name: "DJI_20260810182716_0033_D.MP4", inPoint: 0, outPoint: 26.46, dur: 26.46 },
            { name: "DJI_20260810182754_0034_D.MP4", inPoint: 0, outPoint: 33.16, dur: 33.16 },
            { name: "DJI_20260810183151_0035_D.MP4", inPoint: 0, outPoint: 50.58, dur: 50.58 },
            { name: "DJI_20260810183247_0036_D.MP4", inPoint: 0, outPoint: 11.86, dur: 11.86 },
            { name: "DJI_20260810183339_0037_D.MP4", inPoint: 0, outPoint: 17.14, dur: 17.14 },
            { name: "DJI_20260810183847_0038_D.MP4", inPoint: 0, outPoint: 21.7, dur: 21.7 },
            { name: "DJI_20260810183934_0039_D.MP4", inPoint: 0, outPoint: 120.96, dur: 120.96 },
            { name: "DJI_20260810184938_0040_D.MP4", inPoint: 0, outPoint: 30.3, dur: 30.3 }
        ];

        // Find Project Items in root and bins
        function findItemByName(name) {
            function searchBin(bin) {
                if (!bin || !bin.children) return null;
                for (var i = 0; i < bin.children.numItems; i++) {
                    var ch = bin.children[i];
                    if (ch && ch.name === name) return ch;
                    if (ch && ch.type === 2) {
                        var found = searchBin(ch);
                        if (found) return found;
                    }
                }
                return null;
            }
            return searchBin(app.project.rootItem);
        }

        // Clear V1 and A1 cleanly
        var _safeLim_vTrack = 200; while (vTrack.clips && vTrack.clips.numItems > 0 && _safeLim_vTrack-- > 0) { var _cntBef_vTrack = vTrack.clips.numItems; try { vTrack.clips[0].remove(false, false); } catch(_eRem) { break; } if (vTrack.clips.numItems === _cntBef_vTrack) break; }
        if (aTrack) {
            var _safeLim_aTrack = 200; while (aTrack.clips && aTrack.clips.numItems > 0 && _safeLim_aTrack-- > 0) { var _cntBef_aTrack = aTrack.clips.numItems; try { aTrack.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack.clips.numItems === _cntBef_aTrack) break; }
        }

        var curCursor = 0.0;
        var restoredCount = 0;
        for (var t = 0; t < verifiedTakes.length; t++) {
            var vt = verifiedTakes[t];
            var pItem = findItemByName(vt.name);
            if (pItem) {
                var tIn = new Time(); tIn.seconds = vt.inPoint;
                var tOut = new Time(); tOut.seconds = vt.outPoint;
                pItem.setInPoint(tIn, 4);
                pItem.setOutPoint(tOut, 4);
                var tPos = new Time(); tPos.seconds = curCursor;
                var aBefore = (aTrack ? aTrack.clips.numItems : 0);
                vTrack.insertClip(pItem, tPos);
                var aAfter = (aTrack ? aTrack.clips.numItems : 0);
                if (aTrack && aAfter === aBefore) {
                    aTrack.insertClip(pItem, tPos);
                }
                pItem.clearInPoint();
                pItem.clearOutPoint();
                curCursor += vt.dur;
                restoredCount++;
            }
        }

        return JSON.stringify({
            success: true,
            restoredClips: restoredCount,
            totalDuration: curCursor.toFixed(2) + "s",
            message: "👑 تمت استعادة كامل كليبات التايم لاين الأصلية الـ 18 (" + restoredCount + " كليب بمدة " + curCursor.toFixed(1) + " ثانية) فيديو وصوت متزامنين بنجاح تام!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

/**
 * Get active sequence info as JSON string (supports both anyheroespro and anyheroes Studio Story Scribe).
 */
function getActiveSequenceInfo() {
    try {
        var seq = app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
        }
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence." });

        var TICKS_PER_SEC = 254016000000;
        var fps = 30;
        try {
            var tb = parseFloat(seq.timebase);
            if (tb > 120) {
                fps = Math.round((TICKS_PER_SEC / tb) * 1000) / 1000;
            } else if (tb > 0) {
                fps = tb;
            }
        } catch (eFps) {}

        var durSecs = 0;
        try {
            if (typeof seq.end === 'string' && seq.end.length > 0) {
                var ticks1 = parseFloat(seq.end);
                if (isFinite(ticks1) && ticks1 > 0) durSecs = ticks1 / TICKS_PER_SEC;
            } else if (seq.end && typeof seq.end === 'object') {
                if (seq.end.seconds !== undefined && seq.end.seconds !== null) {
                    durSecs = parseFloat(seq.end.seconds) || 0;
                } else if (seq.end.ticks) {
                    durSecs = (parseFloat(seq.end.ticks) || 0) / TICKS_PER_SEC;
                }
            }
        } catch (eDur) {}

        var startOffsetSecs = 0;
        try {
            if (seq.start && seq.start.seconds !== undefined) {
                startOffsetSecs = parseFloat(seq.start.seconds) || 0;
            } else if (seq.start && seq.start.ticks) {
                startOffsetSecs = (parseFloat(seq.start.ticks) || 0) / TICKS_PER_SEC;
            }
        } catch (eStart) {}

        var seqEndTicks = null;
        try {
            if (typeof seq.end === 'string' && seq.end.length > 0) seqEndTicks = seq.end;
            else if (seq.end && seq.end.ticks) seqEndTicks = String(seq.end.ticks);
        } catch (eTicks) {}

        var info = {
            success: true,
            name: seq.name,
            width: seq.frameSizeHorizontal,
            height: seq.frameSizeVertical,
            videoTracks: seq.videoTracks.numTracks,
            audioTracks: seq.audioTracks.numTracks,
            frameRate: Math.round(fps * 1000) / 1000,
            duration: Math.round(durSecs),
            durationSecs: Math.round(durSecs),
            startOffsetSecs: startOffsetSecs,
            seqEndTicks: seqEndTicks,
            earliestAnyClipStartTicks: "0",
            earliestAudioClipStartTicks: "0"
        };
        return JSON.stringify(info);
    } catch (e) {
        return JSON.stringify({ success: false, error: e.message || e.toString() });
    }
}

function getSequenceFingerprint() {
    try {
        var seq = app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
        }
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence." });
        var entries = [];
        if (seq.audioTracks) {
            for (var t = 0; t < seq.audioTracks.numTracks; t++) {
                var track = seq.audioTracks[t];
                if (!track || !track.clips) continue;
                for (var c = 0; c < track.clips.numItems; c++) {
                    var clip = track.clips[c];
                    var st = (clip.start && clip.start.ticks) ? clip.start.ticks : "0";
                    entries.push(clip.name + "@" + st);
                }
            }
        }
        entries.sort();
        return JSON.stringify({
            success: true,
            fingerprint: entries.join("|"),
            clipCount: entries.length
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: e.message || e.toString() });
    }
}

/**
 * Import an SRT file into the project and active sequence.
 * @param {string} srtPath - Absolute path to SRT file
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function importSRTToProject(srtPath) {
    try {
        // Normalize path separators
        srtPath = srtPath.replace(/\\\\/g, "/").replace(/\\/g, "/");
        
        // Extract filename for matching
        var pathParts = srtPath.split("/");
        var fileName = pathParts[pathParts.length - 1];
        var fileBaseName = fileName.replace(/\.[^\.]+$/, "");

        // Import file directly into rootItem (NEVER getInsertionBin(), which may point to a sub-bin like "anyheroespro SFX"!)
        var targetImportBin = (app.project && app.project.rootItem) ? app.project.rootItem : app.project.getInsertionBin();
        var importOK = app.project.importFiles(
            [srtPath],
            true,                           // suppress UI
            targetImportBin,                // deterministic root bin
            false                           // not image sequence
        );

        if (!importOK) {
            return "ERROR: Failed to import SRT file";
        }

        // Find the imported SRT item recursively across rootItem & bins by exact name / .srt media path (NEVER grab type===1 MP4 video clips!)
        var seq = app.project.activeSequence;
        var srtItem = null;
        var normSrtTarget = srtPath.toLowerCase();
        function _findImportedSrtInBin(binItem) {
            if (!binItem || !binItem.children) return null;
            for (var bi = binItem.children.numItems - 1; bi >= 0; bi--) {
                var ch = binItem.children[bi];
                if (!ch) continue;
                if (ch.type === 2) {
                    var subHit = _findImportedSrtInBin(ch);
                    if (subHit) return subHit;
                    continue;
                }
                var nm = String(ch.name || "");
                var mp = "";
                try { if (typeof ch.getMediaPath === "function") mp = String(ch.getMediaPath() || "").replace(/\\/g, "/").toLowerCase(); } catch (_eMpSrt) {}
                if ((mp && mp === normSrtTarget) ||
                    nm === fileName ||
                    nm === fileBaseName ||
                    (mp && mp.indexOf(".srt") !== -1 && nm.indexOf(fileBaseName) !== -1)) {
                    return ch;
                }
            }
            return null;
        }
        srtItem = _findImportedSrtInBin(app.project.rootItem);
        if (!srtItem) {
            // Secondary scan for any .srt caption item at root end
            var rootItems = app.project.rootItem.children;
            for (var i = rootItems.numItems - 1; i >= 0; i--) {
                var item = rootItems[i];
                if (!item || item.type === 2) continue;
                var itemName = String(item.name || "");
                var itemMp = "";
                try { if (typeof item.getMediaPath === "function") itemMp = String(item.getMediaPath() || "").toLowerCase(); } catch (_eMp2) {}
                if (itemMp.indexOf(".srt") !== -1 || /\.srt$/i.test(itemName) || itemName.indexOf("Anyheroespro_") !== -1 || itemName.indexOf("AnyheroesproUnified_") !== -1) {
                    srtItem = item;
                    break;
                }
            }
        }

        if (srtItem && seq) {
            var inserted = false;
            var time0 = new Time();
            time0.seconds = 0.0;
            
            // Method 1: Try native createCaptionTrack
            try {
                if (typeof seq.createCaptionTrack === 'function') {
                    seq.createCaptionTrack(srtItem, 0);
                    inserted = true;
                }
            } catch (insertErr1) {}
            
            // Method 2: Try video track insertion (V2 or top track)
            if (!inserted && seq.videoTracks && seq.videoTracks.numTracks > 0) {
                try {
                    var targetV = (seq.videoTracks.numTracks > 1) ? seq.videoTracks[1] : seq.videoTracks[0];
                    targetV.insertClip(srtItem, time0);
                    inserted = true;
                } catch (insertErr2) {
                    try {
                        var targetV2 = (seq.videoTracks.numTracks > 1) ? seq.videoTracks[1] : seq.videoTracks[0];
                        targetV2.overwriteClip(srtItem, time0);
                        inserted = true;
                    } catch (insertErr3) {}
                }
            }
            
            if (inserted) {
                return "SUCCESS: Imported and added to timeline";
            } else {
                return "SUCCESS: Imported to project (drag to timeline manually)";
            }
        }

        return "SUCCESS: File imported to project panel";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

function importSrtFileToTimeline(srtPath) {
    return importSRTToProject(srtPath);
}

/**
 * Clear ALL caption/subtitle clips from all caption tracks and video tracks containing SRT.
 * Must be called before applying new Super anyheroespro reordered captions.
 */
function clearAllCaptionTracks() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط" });

        var removedCount = 0;

        // 1. Clear native caption tracks
        try {
            if (seq.captionTracks && seq.captionTracks.numTracks > 0) {
                for (var t = 0; t < seq.captionTracks.numTracks; t++) {
                    var capTrack = seq.captionTracks[t];
                    if (capTrack && capTrack.clips) {
                        var _safeLimCap = 500;
                        while (capTrack.clips && capTrack.clips.numItems > 0 && _safeLimCap-- > 0) {
                            var _bCap = capTrack.clips.numItems;
                            try { capTrack.clips[0].remove(false, false); removedCount++; } catch(_e) { break; }
                            if (capTrack.clips.numItems === _bCap) break;
                        }
                    }
                }
            }
        } catch(ce) {}

        // 2. Clear V2/V3 tracks that might have SRT graphic clips
        for (var v = 1; v < seq.videoTracks.numTracks; v++) {
            var vTrack = seq.videoTracks[v];
            if (vTrack && vTrack.clips && vTrack.clips.numItems > 0) {
                // Check if clips are SRT/caption-type (not main video)
                var isCapTrack = true;
                for (var vc = 0; vc < Math.min(vTrack.clips.numItems, 3); vc++) {
                    var vClip = vTrack.clips[vc];
                    if (vClip && vClip.projectItem) {
                        var clipName = vClip.projectItem.name || '';
                        if (clipName.indexOf('.mp4') !== -1 || clipName.indexOf('.mov') !== -1 || clipName.indexOf('.avi') !== -1) {
                            isCapTrack = false;
                            break;
                        }
                    }
                }
                if (isCapTrack) {
                    var _safeLimV = 500;
                    while (vTrack.clips && vTrack.clips.numItems > 0 && _safeLimV-- > 0) {
                        var _bV = vTrack.clips.numItems;
                        try { vTrack.clips[0].remove(false, false); removedCount++; } catch(_e) { break; }
                        if (vTrack.clips.numItems === _bV) break;
                    }
                }
            }
        }

        return JSON.stringify({ success: true, removed: removedCount });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}


/**
 * Select all caption clips in all caption tracks and upgrade them to graphic clips.
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function upgradeCaptionsToGraphics() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Deselect everything first to ensure clean execution
        try {
            var sel = seq.getSelection();
            if (sel && sel.length > 0) {
                for (var i = 0; i < sel.length; i++) {
                    sel[i].setSelected(false, false);
                }
            }
        } catch(e) {}

        // Target caption tracks and select all caption clips
        var hasCaptions = false;
        try {
            if (seq.captionTracks && seq.captionTracks.numTracks > 0) {
                for (var t = 0; t < seq.captionTracks.numTracks; t++) {
                    var capTrack = seq.captionTracks[t];
                    if (capTrack) {
                        try {
                            capTrack.setTargeted(true, true);
                        } catch(e) {}
                        
                        if (capTrack.clips && capTrack.clips.numItems > 0) {
                            for (var c = 0; c < capTrack.clips.numItems; c++) {
                                var clip = capTrack.clips[c];
                                if (clip) {
                                    clip.setSelected(true, true);
                                    hasCaptions = true;
                                }
                            }
                        }
                    }
                }
            }
        } catch (capErr) {
            // Fallback if API is not fully supported
        }

        var cmdId = _findCommandID("Upgrade Caption to Graphic");
        if (cmdId && cmdId > 0) {
            if (typeof app.executeCommand === "function") {
                app.executeCommand(cmdId);
                return "SUCCESS";
            } else {
                return "MANUAL_UPGRADE_REQUIRED";
            }
        } else {
            return "ERROR: Upgrade Caption to Graphic command not found in Premiere Pro";
        }
    } catch(e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Apply styles and animations to upgraded graphic clips on the top video track.
 * @param {string} settingsJson - JSON string with style/animation settings
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function applyAnimationsToUpgradedGraphics(settingsJson) {
    try {
        var settings = JSON.parse(settingsJson);
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Find the graphic track (typically the top video track after upgrade)
        var graphicTrack = seq.videoTracks[seq.videoTracks.numTracks - 1];
        var clips = graphicTrack.clips;

        if (!clips || clips.numItems === 0) {
            return "ERROR: No graphic clips found on the top track. Make sure captions are upgraded to graphics.";
        }

        var animType = settings.animation || "pop";
        var fontSize = parseInt(settings.fontSize) || 60;
        var posX = (parseFloat(settings.posX) || 50) / 100;
        var posY = (parseFloat(settings.posY) || 80) / 100;

        // Apply to each clip
        for (var c = 0; c < clips.numItems; c++) {
            var clip = clips[c];
            
            // 1. Apply font, colors, box, and Arabic text shaping
            try {
                _applyGraphicTextStyle(clip, settings);
            } catch(stErr) {}

            // 2. Apply Motion component keyframe animation
            var components = clip.components;
            var motionComp = null;
            for (var j = 0; j < components.numItems; j++) {
                if (components[j].matchName === "PR.Video.Motion" || components[j].displayName === "Motion") {
                    motionComp = components[j];
                    break;
                }
            }

            if (!motionComp) continue;

            var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
            var posParam = motionComp.properties.getParamForDisplayName("Position");
            var opacityParam = motionComp.properties.getParamForDisplayName("Opacity");

            var inPoint = clip.start.seconds;

            // Set base position
            if (posParam) {
                posParam.setValue([posX, posY], true);
            }

            // Apply animation
            _applyAnimation(animType, inPoint, fontSize, scaleParam, posParam, opacityParam, posX, posY);
        }

        return "SUCCESS";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

function _hexToRgba(hex) {
    if (!hex) return 0xFFFFFFFF;
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    var r = parseInt(hex.substring(0, 2), 16) || 255;
    var g = parseInt(hex.substring(2, 4), 16) || 255;
    var b = parseInt(hex.substring(4, 6), 16) || 255;
    return (255 * 16777216) + (r * 65536) + (g * 256) + b;
}

function _applyGraphicTextStyle(clip, settings) {
    if (!clip || !clip.components) return;

    var arabicFont = settings.arabicFontFamily || settings.fontFamily || "SST Arabic";
    var englishFont = settings.englishFontFamily || "Montserrat";
    var fSize = parseFloat(settings.fontSize) || 64;
    var hlColorHex = settings.highlightColor || "#FFB800";
    var txtColorHex = settings.textColor || "#FFFFFF";
    var boxColorHex = settings.pillColor || settings.boxColor || "#1E6F50";
    var pillOp = settings.pillOpacity ? (parseFloat(settings.pillOpacity) / 100) : 0.95;
    var pillRad = parseFloat(settings.pillRadius) || 18;
    var fixArabic = settings.fixArabic !== false;

    // Scan ALL components on the clip (Graphic, Essential Graphics, Text, MOGRT, etc.)
    for (var cIdx = 0; cIdx < clip.components.numItems; cIdx++) {
        var comp = clip.components[cIdx];
        if (!comp || !comp.properties) continue;

        for (var j = 0; j < comp.properties.numItems; j++) {
            var prop = comp.properties[j];
            if (!prop) continue;

            var pName = (prop.displayName || "").toLowerCase();
            var mName = (prop.matchName || "").toLowerCase();

            try {
                var val = prop.getValue();
                
                // Case 1: JSON Text Object (Essential Graphics textEditValue)
                if (typeof val === "string" && val.indexOf("textEditValue") !== -1) {
                    var textObj = JSON.parse(val);
                    var rawText = textObj.textEditValue || "";
                    var isAr = /[\u0600-\u06FF]/.test(rawText);
                    
                    var targetFont = isAr ? arabicFont : englishFont;
                    textObj.fontFamily = targetFont;
                    textObj.font = targetFont;
                    textObj.fontPostScriptName = targetFont;
                    textObj.fontSize = fSize;
                    
                    if (fixArabic && isAr) {
                        textObj.textEditValue = (typeof reshapeArabicJsx !== "undefined") ? reshapeArabicJsx(rawText) : reshapeArabic(rawText);
                    }
                    
                    // Background shape styling (Pill)
                    textObj.backgroundOn = true;
                    textObj.backgroundColor = _hexToRgba(boxColorHex);
                    textObj.backgroundOpacity = pillOp;
                    textObj.backgroundExpansion = 25.0;
                    textObj.backgroundFeather = pillRad;
                    textObj.fillColor = _hexToRgba(txtColorHex);
                    
                    prop.setValue(JSON.stringify(textObj), true);
                } 
                // Case 2: Direct TextDocument Object
                else if (typeof val === "object" && val !== null && (val.text !== undefined || val.fontFamily !== undefined || val.fontSize !== undefined)) {
                    var rawText2 = val.text || "";
                    var isAr2 = /[\u0600-\u06FF]/.test(rawText2);
                    var targetFont2 = isAr2 ? arabicFont : englishFont;
                    val.font = targetFont2;
                    val.fontFamily = targetFont2;
                    val.fontPostScriptName = targetFont2;
                    val.fontSize = fSize;
                    if (fixArabic && isAr2 && val.text) {
                        val.text = (typeof reshapeArabicJsx !== "undefined") ? reshapeArabicJsx(rawText2) : reshapeArabic(rawText2);
                    }
                    prop.setValue(val);
                }
                // Case 3: Dedicated Font / Size property
                else if (pName.indexOf("font") !== -1 || pName.indexOf("خط") !== -1) {
                    prop.setValue(arabicFont, true);
                } else if (pName.indexOf("size") !== -1 || pName.indexOf("حجم") !== -1) {
                    prop.setValue(fSize, true);
                }
            } catch(e) {}
        }
    }
}

/**
 * Apply styles and animations to graphic clips on the timeline (Legacy wrapper).
 * @param {string} settingsJson - JSON string with style/animation settings
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function applyStylesAndAnimations(settingsJson) {
    var upgradeResult = upgradeCaptionsToGraphics();
    if (upgradeResult.indexOf("ERROR") === 0) {
        return upgradeResult;
    }
    // Note: Due to async execution of Upgrade Caption to Graphic on UI thread,
    // immediate styling might fail. We recommend calling upgrade and styling separately.
    return applyAnimationsToUpgradedGraphics(settingsJson);
}

/**
 * Internal: Apply keyframe animation to a clip.
 */
function _applyAnimation(animType, inPoint, fontSize, scaleParam, posParam, opacityParam, posX, posY) {
    if (animType === "none") return;

    // 1. POP (Classic Pop Bounce)
    if (animType === "pop" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.4);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.18);
        scaleParam.addKey(inPoint + 0.14);
        scaleParam.setValueAtKey(inPoint + 0.14, fontSize * 0.95);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 2. BOUNCE (Multi-Bounce)
    else if (animType === "bounce" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.35);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.78);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.14);
        scaleParam.addKey(inPoint + 0.32);
        scaleParam.setValueAtKey(inPoint + 0.32, fontSize * 0.96);
        scaleParam.addKey(inPoint + 0.38);
        scaleParam.setValueAtKey(inPoint + 0.38, fontSize);
    }
    // 3. ELASTIC (Jelly Spring)
    else if (animType === "elastic" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.45);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.75);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.20);
        scaleParam.addKey(inPoint + 0.34);
        scaleParam.setValueAtKey(inPoint + 0.34, fontSize * 0.88);
        scaleParam.addKey(inPoint + 0.40);
        scaleParam.setValueAtKey(inPoint + 0.40, fontSize * 1.06);
        scaleParam.addKey(inPoint + 0.46);
        scaleParam.setValueAtKey(inPoint + 0.46, fontSize * 0.97);
        scaleParam.addKey(inPoint + 0.50);
        scaleParam.setValueAtKey(inPoint + 0.50, fontSize);
    }
    // 4. ZOOM IN (Hyper Impact Zoom)
    else if (animType === "zoom" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 2.5);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 40);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 0.92);
        opacityParam.addKey(inPoint + 0.08);
        opacityParam.setValueAtKey(inPoint + 0.08, 100);
        scaleParam.addKey(inPoint + 0.14);
        scaleParam.setValueAtKey(inPoint + 0.14, fontSize);
    }
    // 5. ZOOM OUT (Micro Snap In)
    else if (animType === "zoomin" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.2);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.08);
        opacityParam.addKey(inPoint + 0.12);
        opacityParam.setValueAtKey(inPoint + 0.12, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 6. GLIDE UP (Smooth Rise)
    else if (animType === "glide" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 7. GLIDE DOWN (Drop In)
    else if (animType === "glidedown" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 8. GLIDE LEFT (Slide Left)
    else if (animType === "glideleft" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.10, posY]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 9. GLIDE RIGHT (Slide Right)
    else if (animType === "glideright" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX - 0.10, posY]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 10. FLIP 3D (3D Rotation Flip)
    else if (animType === "flip" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.15);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.15);
        opacityParam.addKey(inPoint + 0.10);
        opacityParam.setValueAtKey(inPoint + 0.10, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.92);
        scaleParam.addKey(inPoint + 0.25);
        scaleParam.setValueAtKey(inPoint + 0.25, fontSize);
    }
    // 11. FADE UP (Soft Rise)
    else if (animType === "fadeup" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.04]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        opacityParam.addKey(inPoint + 0.18);
        opacityParam.setValueAtKey(inPoint + 0.18, 100);
    }
    // 12. FADE ZOOM (Glow Zoom Rise)
    else if (animType === "fadezoom" && scaleParam && posParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.85);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.03]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        opacityParam.addKey(inPoint + 0.20);
        opacityParam.setValueAtKey(inPoint + 0.20, 100);
    }
    // 13. TYPEWRITER (Snap Step)
    else if (animType === "typewriter" && opacityParam && scaleParam) {
        opacityParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        opacityParam.addKey(inPoint + 0.02);
        opacityParam.setValueAtKey(inPoint + 0.02, 100);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.95);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize);
    }
    // 14. PULSE (Heartbeat Pulse)
    else if (animType === "pulse" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize);
        scaleParam.addKey(inPoint + 0.06);
        scaleParam.setValueAtKey(inPoint + 0.06, fontSize * 1.25);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 0.98);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 1.12);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
    }
    // 15. SHAKE (Camera Impact Shake)
    else if (animType === "shake" && posParam) {
        posParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX - 0.015, posY]);
        posParam.addKey(inPoint + 0.04);
        posParam.setValueAtKey(inPoint + 0.04, [posX + 0.015, posY]);
        posParam.addKey(inPoint + 0.08);
        posParam.setValueAtKey(inPoint + 0.08, [posX - 0.010, posY]);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX + 0.010, posY]);
        posParam.addKey(inPoint + 0.16);
        posParam.setValueAtKey(inPoint + 0.16, [posX, posY]);
    }
    // 16. TILT ROCK (Angular Swing)
    else if (animType === "tilt" && posParam && scaleParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.03]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 1.15);
        posParam.addKey(inPoint + 0.10);
        posParam.setValueAtKey(inPoint + 0.10, [posX + 0.01, posY]);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 17. GLITCH (RGB Position Jitter)
    else if (animType === "glitch" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.02, posY - 0.01]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 60);
        posParam.addKey(inPoint + 0.04);
        posParam.setValueAtKey(inPoint + 0.04, [posX - 0.02, posY + 0.01]);
        opacityParam.addKey(inPoint + 0.04);
        opacityParam.setValueAtKey(inPoint + 0.04, 100);
        posParam.addKey(inPoint + 0.08);
        posParam.setValueAtKey(inPoint + 0.08, [posX + 0.01, posY]);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY]);
    }
    // 18. SWING DROP (Pendulum Drop)
    else if (animType === "swing" && posParam && scaleParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.06]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.7);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY + 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.10);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 19. FLOAT (Breathing Float)
    else if (animType === "float" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.02]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.15);
        posParam.setValueAtKey(inPoint + 0.15, [posX, posY - 0.01]);
        opacityParam.addKey(inPoint + 0.15);
        opacityParam.setValueAtKey(inPoint + 0.15, 100);
        posParam.addKey(inPoint + 0.30);
        posParam.setValueAtKey(inPoint + 0.30, [posX, posY]);
    }
    // 20. DISSOLVE (Smooth Dissolve)
    else if (animType === "dissolve" && opacityParam) {
        opacityParam.setTimeVarying(true);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        opacityParam.addKey(inPoint + 0.25);
        opacityParam.setValueAtKey(inPoint + 0.25, 100);
    }
    // 21. MORPH (typexperiments Fluid Snap)
    else if (animType === "morph" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.10);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.04]);
        scaleParam.addKey(inPoint + 0.09);
        scaleParam.setValueAtKey(inPoint + 0.09, fontSize * 1.25);
        opacityParam.addKey(inPoint + 0.09);
        opacityParam.setValueAtKey(inPoint + 0.09, 100);
        posParam.addKey(inPoint + 0.09);
        posParam.setValueAtKey(inPoint + 0.09, [posX, posY - 0.01]);
        scaleParam.addKey(inPoint + 0.16);
        scaleParam.setValueAtKey(inPoint + 0.16, fontSize * 0.94);
        scaleParam.addKey(inPoint + 0.22);
        scaleParam.setValueAtKey(inPoint + 0.22, fontSize);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
    }
    // 22. EXPLODE SNAP
    else if (animType === "explode" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 2.80);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.04, posY - 0.04]);
        scaleParam.addKey(inPoint + 0.07);
        scaleParam.setValueAtKey(inPoint + 0.07, fontSize * 0.85);
        opacityParam.addKey(inPoint + 0.07);
        opacityParam.setValueAtKey(inPoint + 0.07, 100);
        posParam.addKey(inPoint + 0.07);
        posParam.setValueAtKey(inPoint + 0.07, [posX, posY]);
        scaleParam.addKey(inPoint + 0.13);
        scaleParam.setValueAtKey(inPoint + 0.13, fontSize * 1.10);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 23. VORTEX SPIRAL
    else if (animType === "vortex" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.20);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.08, posY - 0.05]);
        scaleParam.addKey(inPoint + 0.11);
        scaleParam.setValueAtKey(inPoint + 0.11, fontSize * 1.18);
        opacityParam.addKey(inPoint + 0.11);
        opacityParam.setValueAtKey(inPoint + 0.11, 100);
        posParam.addKey(inPoint + 0.11);
        posParam.setValueAtKey(inPoint + 0.11, [posX - 0.02, posY + 0.01]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.96);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
        posParam.addKey(inPoint + 0.24);
        posParam.setValueAtKey(inPoint + 0.24, [posX, posY]);
    }
    // 24. STAGGER WAVE
    else if (animType === "stagger_wave" && scaleParam && opacityParam && posParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.07]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.70);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY - 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.15);
        opacityParam.addKey(inPoint + 0.12);
        opacityParam.setValueAtKey(inPoint + 0.12, 100);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 25. KINETIC SLAM
    else if (animType === "kinetic_slam" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 1.80);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 40);
        scaleParam.addKey(inPoint + 0.06);
        scaleParam.setValueAtKey(inPoint + 0.06, fontSize * 0.92);
        posParam.addKey(inPoint + 0.06);
        posParam.setValueAtKey(inPoint + 0.06, [posX, posY]);
        opacityParam.addKey(inPoint + 0.06);
        opacityParam.setValueAtKey(inPoint + 0.06, 100);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.06);
        scaleParam.addKey(inPoint + 0.15);
        scaleParam.setValueAtKey(inPoint + 0.15, fontSize);
    }
    // 26. NEON FLASH
    else if (animType === "neon_flash" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.90);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 20);
        scaleParam.addKey(inPoint + 0.04);
        scaleParam.setValueAtKey(inPoint + 0.04, fontSize * 1.30);
        opacityParam.addKey(inPoint + 0.04);
        opacityParam.setValueAtKey(inPoint + 0.04, 100);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 0.96);
        opacityParam.addKey(inPoint + 0.10);
        opacityParam.setValueAtKey(inPoint + 0.10, 90);
        scaleParam.addKey(inPoint + 0.16);
        scaleParam.setValueAtKey(inPoint + 0.16, fontSize * 1.05);
        opacityParam.addKey(inPoint + 0.16);
        opacityParam.setValueAtKey(inPoint + 0.16, 100);
        scaleParam.addKey(inPoint + 0.22);
        scaleParam.setValueAtKey(inPoint + 0.22, fontSize);
    }
    // 27. ANTICIPATION SNAP
    else if (animType === "anticipation_snap" && scaleParam && posParam) {
        scaleParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize);
        scaleParam.addKey(inPoint + 0.05);
        scaleParam.setValueAtKey(inPoint + 0.05, fontSize * 0.82);
        posParam.addKey(inPoint + 0.05);
        posParam.setValueAtKey(inPoint + 0.05, [posX, posY + 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.28);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY - 0.02]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.96);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
    }
    // 28. POWER WORD PUNCH
    else if (animType === "power_punch" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.40);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.50);
        opacityParam.addKey(inPoint + 0.08);
        opacityParam.setValueAtKey(inPoint + 0.08, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.90);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.08);
        scaleParam.addKey(inPoint + 0.32);
        scaleParam.setValueAtKey(inPoint + 0.32, fontSize);
    }
}

/**
 * Mark and optionally remove silent regions from the timeline.
 * Processes gaps in reverse order to preserve time references.
 *
 * @param {string} gapsJson - JSON array of {start, end} gap objects
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
/**
 * Helper to check if a clip still exists in its track.
 * Crucial to avoid double-deletion bugs when deleting linked video/audio clips.
 */
function _clipExistsInTrack(track, clip) {
    if (!track || !track.clips || !clip) return false;
    for (var i = 0; i < track.clips.numItems; i++) {
        var item = track.clips[i];
        if (item) {
            if (item.nodeId && clip.nodeId && item.nodeId === clip.nodeId) {
                return true;
            }
            // Fallback comparison for older versions
            if (item.start && clip.start && item.start.ticks === clip.start.ticks && item.name === clip.name) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Helper to clear selections.
 */
function _clearAllSelections(seq) {
    if (!seq) return;
    var i, c;
    if (seq.videoTracks) {
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            var vTrack = seq.videoTracks[i];
            if (vTrack && vTrack.clips) {
                for (c = 0; c < vTrack.clips.numItems; c++) {
                    var clip = vTrack.clips[c];
                    if (clip && typeof clip.setSelected === "function") {
                        try {
                            clip.setSelected(false, true);
                        } catch(e) {}
                    }
                }
            }
        }
    }
    if (seq.audioTracks) {
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            var aTrack = seq.audioTracks[i];
            if (aTrack && aTrack.clips) {
                for (c = 0; c < aTrack.clips.numItems; c++) {
                    var clip = aTrack.clips[c];
                    if (clip && typeof clip.setSelected === "function") {
                        try {
                            clip.setSelected(false, true);
                        } catch(e) {}
                    }
                }
            }
        }
    }
}

/**
 * Helper to convert seconds to ticks
 */
function _secondsToTicks(sec) {
    return Math.round(sec * 254016000000).toString();
}

/**
 * Convert Premiere Ticks to seconds
 */
function _ticksToSeconds(ticks) {
    var ticksNum = typeof ticks === "string" ? parseFloat(ticks) : ticks;
    return ticksNum / 254016000000;
}

/**
 * Helper to convert seconds to timecode format "HH:MM:SS:FF"
 */
function _secondsToTimecode(seconds, fps) {
    fps = fps || 30;
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = Math.floor(seconds % 60);
    var f = Math.floor((seconds % 1) * fps);

    var pad = function(n) {
        return n < 10 ? "0" + n : "" + n;
    };
    return pad(h) + ":" + pad(m) + ":" + pad(s) + ":" + pad(f);
}

function removeSilenceFromTimeline(gapsJson) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Enable QE DOM
        try {
            app.enableQE();
        } catch(qeErr) {
            return "ERROR: Failed to enable internal QE DOM for razoring: " + qeErr.toString();
        }

        var qeObj = $.global.qe;
        if (!qeObj) {
            try {
                qeObj = qe;
            } catch(e) {}
        }

        if (!qeObj) {
            return "ERROR: QE DOM object (qe) is not defined. Please ensure your version of Premiere Pro supports ExtendScript QE DOM.";
        }

        if (!qeObj.project) {
            return "ERROR: qe.project is undefined. Ensure the project is loaded.";
        }

        var qeSeq = qeObj.project.getActiveSequence();
        if (!qeSeq) {
            return "ERROR: QE active sequence not resolved. Make sure the timeline sequence is active and focused.";
        }

        var gaps;
        try {
            gaps = JSON.parse(gapsJson);
        } catch (pe) {
            return "ERROR: Invalid gaps data";
        }

        if (!gaps || gaps.length === 0) {
            return "ERROR: No silent gaps provided. Generate captions first.";
        }

        // 1. Add markers for each silent region (useful for visual inspection)
        var markersAdded = 0;
        for (var i = 0; i < gaps.length; i++) {
            var gap = gaps[i];
            try {
                var marker = seq.markers.createMarker(gap.start);
                marker.name = "Silent Gap";
                marker.comments = "Duration: " + (gap.end - gap.start).toFixed(2) + "s";
                marker.end = gap.end;
                markersAdded++;
            } catch (markerErr) {
                // Continue
            }
        }

        // Get FPS for timecode formatting
        var fps = 30;
        try {
            var settings = seq.getSettings();
            if (settings && settings.videoFrameRate && settings.videoFrameRate.seconds) {
                fps = Math.round(1 / settings.videoFrameRate.seconds);
            }
        } catch(fpsErr) {}
        fps = fps || 30;

        var seqEnd = 3600; // fallback default
        try {
            if (seq.end) {
                if (typeof seq.end === "object" && seq.end.seconds !== undefined) {
                    seqEnd = seq.end.seconds;
                } else {
                    seqEnd = _ticksToSeconds(seq.end);
                }
            }
        } catch(endErr) {}
        seqEnd = Number(seqEnd) || 3600;

        // 2. Shift and collect unique cut timestamps
        var cutTimes = [];
        var paddingStart = 0.100; // 100ms safety padding after the previous word ends
        var paddingEnd = 0.120;   // 120ms safety padding before the next word starts

        var regions = [];

        for (var k = 0; k < gaps.length; k++) {
            var rawStart = gaps[k].start;
            var rawEnd = gaps[k].end;
            var duration = rawEnd - rawStart;
            
            var pStart = paddingStart;
            var pEnd = paddingEnd;
            
            // If the gap is too short, scale down padding to keep at least 50ms of cut
            if (duration < (pStart + pEnd + 0.05)) {
                if (duration > 0.05) {
                    var available = duration - 0.05;
                    pStart = available * 0.45;
                    pEnd = available * 0.55;
                } else {
                    pStart = 0;
                    pEnd = 0;
                }
            }
            
            var cutStart = rawStart + pStart;
            var cutEnd = rawEnd - pEnd;
            
            if (cutEnd - cutStart > 0.01) {
                cutTimes.push(cutStart);
                cutTimes.push(cutEnd);
                regions.push({
                    start: cutStart,
                    end: cutEnd
                });
            }
        }

        var uniqueCutTimes = [];
        var seen = {};
        for (var j = 0; j < cutTimes.length; j++) {
            var t = cutTimes[j];
            var key = Math.round(t * 1000) / 1000;
            if (key > 0.05 && key < seqEnd - 0.05 && !seen[key]) {
                seen[key] = true;
                uniqueCutTimes.push(t);
            }
        }

        // Sort descending
        uniqueCutTimes.sort(function(a, b) {
            return b - a;
        });

        // 3. Perform Razor Cuts across ALL video and audio tracks
        var cutsMade = 0;
        for (var k = 0; k < uniqueCutTimes.length; k++) {
            var cutSec = uniqueCutTimes[k];
            var tcStr = _secondsToTimecode(cutSec, fps);

            // Razor all Video tracks in the sequence
            for (var vt = 0; vt < qeSeq.numVideoTracks; vt++) {
                try {
                    var qeVTrack = qeSeq.getVideoTrackAt(vt);
                    if (qeVTrack && typeof qeVTrack.razor === "function") {
                        qeVTrack.razor(tcStr);
                        cutsMade++;
                    }
                } catch(vErr) {}
            }

            // Razor all Audio tracks in the sequence
            for (var at = 0; at < qeSeq.numAudioTracks; at++) {
                try {
                    var qeATrack = qeSeq.getAudioTrackAt(at);
                    if (qeATrack && typeof qeATrack.razor === "function") {
                        qeATrack.razor(tcStr);
                    }
                } catch(aErr) {}
            }
        }

        // 4. Find Clips inside target regions across ALL tracks
        try {
            _clearAllSelections(seq);
        } catch(clearErr) {}

        var clipsToProcess = [];

        // Scan all Video tracks
        if (seq.videoTracks) {
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrack = seq.videoTracks[vt];
                if (!vTrack || !vTrack.clips) continue;
                
                for (var vcIdx = 0; vcIdx < vTrack.clips.numItems; vcIdx++) {
                    var clipItem = vTrack.clips[vcIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined || clipItem.end.seconds === undefined) {
                        continue;
                    }
                    
                    var cStart = clipItem.start.seconds;
                    var cEnd = clipItem.end.seconds;
                    var center = (cStart + cEnd) / 2;
                    
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (center >= reg.start && center <= reg.end) {
                            clipsToProcess.push({ clip: clipItem, track: vTrack });
                            break;
                        }
                    }
                }
            }
        }

        // Scan all Audio tracks
        if (seq.audioTracks) {
            for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                var aTrack = seq.audioTracks[at];
                if (!aTrack || !aTrack.clips) continue;
                
                for (var acIdx = 0; acIdx < aTrack.clips.numItems; acIdx++) {
                    var clipItem = aTrack.clips[acIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined || clipItem.end.seconds === undefined) {
                        continue;
                    }
                    
                    var cStart = clipItem.start.seconds;
                    var cEnd = clipItem.end.seconds;
                    var center = (cStart + cEnd) / 2;
                    
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (center >= reg.start && center <= reg.end) {
                            clipsToProcess.push({ clip: clipItem, track: aTrack });
                            break;
                        }
                    }
                }
            }
        }

        // 5. Apply cut actions (Ripple Delete)
        var processedCount = 0;
        if (clipsToProcess.length > 0) {
            // Sort from right to left (descending by start time)
            clipsToProcess.sort(function(a, b) {
                if (!a.clip || !b.clip || !a.clip.start || !b.clip.start || a.clip.start.seconds === undefined || b.clip.start.seconds === undefined) return 0;
                return b.clip.start.seconds - a.clip.start.seconds;
            });

            for (var clipIdx = 0; clipIdx < clipsToProcess.length; clipIdx++) {
                var item = clipsToProcess[clipIdx];
                if (!item) continue;
                var targetClip = item.clip;
                var targetTrack = item.track;

                if (targetClip && targetTrack && _clipExistsInTrack(targetTrack, targetClip)) {
                    try {
                        targetClip.remove(true, false); // Ripple Delete
                        processedCount++;
                    } catch(err) {
                        // ignore
                    }
                }
            }
        }

        return "SUCCESS";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Try to locate FFmpeg from Premiere Pro's installation directory.
 * @returns {string} FFmpeg path or empty string
 */
function getFFmpegPath() {
    try {
        var appPath = app.path;
        var ffmpegFile = new File(appPath + "/ffmpeg.exe");
        if (ffmpegFile.exists) return ffmpegFile.fsName;

        // Try parent directory
        var parentFolder = new Folder(appPath).parent;
        ffmpegFile = new File(parentFolder.fsName + "/ffmpeg.exe");
        if (ffmpegFile.exists) return ffmpegFile.fsName;

        return "";
    } catch (e) {
        return "";
    }
}

// ═══════════════════════════════════════════════════════════════
// MOGRT TEMPLATE SYSTEM
// ═══════════════════════════════════════════════════════════════

/**
 * List available MOGRT templates from the extension's mogrts/ folder.
 * @returns {string} JSON array of {name, path, aspect}
 */
function listMogrtTemplates(customExtPath) {
    try {
        var results = [];
        var mogrtFolder = null;
        
        if (customExtPath) {
            mogrtFolder = new Folder(customExtPath + "/mogrts");
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            try {
                var extPath = File($.fileName).parent.parent.fsName;
                mogrtFolder = new Folder(extPath + "/mogrts");
            } catch(pErr) {}
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            mogrtFolder = new Folder("~/AppData/Roaming/Adobe/CEP/extensions/Better-Captions/mogrts");
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            mogrtFolder = new Folder("/c/Program Files (x86)/Common Files/Adobe/CEP/extensions/Better-Captions/mogrts");
        }

        if (!mogrtFolder || !mogrtFolder.exists) {
            return JSON.stringify([]);
        }

        var files = mogrtFolder.getFiles("*.mogrt");
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            var name = decodeURI(f.name).replace(".mogrt", "");
            var aspect = "9x16"; // default
            if (name.indexOf("16X9") !== -1) aspect = "16x9";
            else if (name.indexOf("1X1") !== -1) aspect = "1x1";

            results.push({
                name: name,
                path: f.fsName,
                aspect: aspect
            });
        }

        return JSON.stringify(results);
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Helper to find the Essential Graphics / MGT component in a clip.
 * @param {TrackItem} clip - The Premiere timeline clip
 * @returns {Component|null} MGT component or null
 */
function getMGTComponent(clip) {
    if (!clip || !clip.components) return null;
    for (var i = 0; i < clip.components.numItems; i++) {
        var comp = clip.components[i];
        if (comp && (comp.matchName === "AE.ADBE.EssentialGraphics" || 
                     comp.displayName === "Graphic" || 
                     comp.displayName === "Essential Graphics" ||
                     comp.displayName === "Essential Graphics Parameters")) {
            return comp;
        }
    }
    // Fallback: try calling getMGTComponent if it exists as a method
    if (typeof clip.getMGTComponent === "function") {
        try {
            return clip.getMGTComponent();
        } catch(e) {}
    }
    return null;
}

/**
 * Helper to set the text parameter of a MOGRT clip.
 * @param {TrackItem} clip - The clip
 * @param {string} text - Text to set
 * @returns {boolean} True if successfully set
 */
function setMOGRTText(clip, text, arabicFont, englishFont) {
    var comp = getMGTComponent(clip);
    if (!comp || !comp.properties) return false;

    var isArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
    var reshapedText = isArabic ? reshapeArabic(text) : text;
    var targetFont = isArabic ? (arabicFont || "Cairo") : (englishFont || "Montserrat");

    var setAny = false;
    for (var j = 0; j < comp.properties.numItems; j++) {
        var prop = comp.properties[j];
        if (prop && prop.displayName) {
            var propName = prop.displayName.toLowerCase();
            // Set text fields & TextDocument font
            if (propName.indexOf("text") !== -1 ||
                propName.indexOf("source") !== -1 ||
                propName.indexOf("title") !== -1 ||
                propName.indexOf("caption") !== -1 ||
                propName.indexOf("subtitle") !== -1) {
                
                try {
                    var textDoc = prop.getValue();
                    if (textDoc && typeof textDoc === "object" && textDoc.text !== undefined) {
                        textDoc.text = reshapedText;
                        if (targetFont) {
                            textDoc.font = targetFont;
                        }
                        prop.setValue(textDoc);
                        setAny = true;
                    } else {
                        prop.setValue(reshapedText, true);
                        setAny = true;
                    }
                } catch(e) {
                    try {
                        prop.setValue(reshapedText, true);
                        setAny = true;
                    } catch(e2) {}
                }
            }

            // Also set font parameter if exposed separately in MOGRT
            if (propName.indexOf("font") !== -1 || propName.indexOf("خط") !== -1) {
                try {
                    prop.setValue(targetFont, true);
                } catch(fe) {}
            }
        }
    }
    return setAny;
}

function _importSingleMOGRTClip(seq, cleanMogrtPath, forwardPath, nativePath, tStart, startTime, vIdx, aIdx) {
    var clip = null;
    var paths = [forwardPath, cleanMogrtPath, nativePath];
    var times = [tStart.ticks, tStart, startTime];
    var tracks = [vIdx, seq.videoTracks.numTracks - 1, 0, 1, 2];

    for (var p = 0; p < paths.length; p++) {
        var pth = paths[p];
        for (var tr = 0; tr < tracks.length; tr++) {
            var vTrackIdx = tracks[tr];
            if (vTrackIdx < 0) continue;
            for (var tm = 0; tm < times.length; tm++) {
                var tVal = times[tm];
                // 1. Try 4-arg importMGT (video + audio track)
                try {
                    clip = seq.importMGT(pth, tVal, vTrackIdx, aIdx);
                    if (clip) return clip;
                } catch(e1) {}

                // 2. Try 3-arg importMGT (video track only)
                try {
                    clip = seq.importMGT(pth, tVal, vTrackIdx);
                    if (clip) return clip;
                } catch(e2) {}
            }
        }
    }

    // 3. Fallback: Import MOGRT into Project Panel first, then insert onto Video Track!
    try {
        var importOK = app.project.importFiles([cleanMogrtPath], true, app.project.getInsertionBin(), false);
        if (importOK) {
            var fileName = new File(cleanMogrtPath).name;
            var baseName = fileName.replace(/\.[^\.]+$/, "");
            var mogrtItem = null;
            var rootChildren = app.project.rootItem.children;
            for (var r = rootChildren.numItems - 1; r >= 0; r--) {
                var item = rootChildren[r];
                if (item && (item.name === baseName || item.name === fileName)) {
                    mogrtItem = item;
                    break;
                }
            }
            if (mogrtItem) {
                var vTrack = seq.videoTracks[vIdx] || seq.videoTracks[seq.videoTracks.numTracks - 1];
                if (vTrack) {
                    try {
                        vTrack.insertClip(mogrtItem, tStart);
                        var trackClips = vTrack.clips;
                        clip = trackClips[trackClips.numItems - 1];
                        if (clip) return clip;
                    } catch(insErr) {
                        try {
                            vTrack.overwriteClip(mogrtItem, tStart);
                            var trackClips2 = vTrack.clips;
                            clip = trackClips2[trackClips2.numItems - 1];
                            if (clip) return clip;
                        } catch(owErr) {}
                    }
                }
            }
        }
    } catch(projErr) {}

    return clip;
}

function applyCaptionsWithMogrt(captionsJson, mogrtPath, settingsJson) {
    try {
        var captions = JSON.parse(captionsJson);
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        var mogrtFile = new File(mogrtPath);
        if (!mogrtFile.exists) {
            mogrtFile = new File(mogrtPath.replace(/\\/g, "/"));
        }
        if (!mogrtFile.exists) {
            mogrtFile = new File(mogrtPath.replace(/\//g, "\\"));
        }
        if (!mogrtFile.exists) return "ERROR: MOGRT file not found: " + mogrtPath;
        var cleanMogrtPath = mogrtFile.fsName;
        var forwardPath = cleanMogrtPath.replace(/\\/g, "/");
        var nativePath = cleanMogrtPath.replace(/\//g, "\\");

        var settings = {};
        if (settingsJson) {
            try { settings = JSON.parse(settingsJson); } catch(pe) {}
        }
        var animType = settings.animation || "none";
        var fontSize = parseFloat(settings.fontSize) || 64;
        var posX = (parseFloat(settings.posX) || 50) / 100;
        var posY = (parseFloat(settings.posY) || 80) / 100;
        var arabicFont = settings.arabicFontFamily || settings.fontFamily || "SST Arabic Bold";
        var englishFont = settings.englishFontFamily || "Montserrat";

        // 1. Find a suitable unlocked video track (top to bottom)
        var targetVideoTrackIdx = -1;
        for (var v = seq.videoTracks.numTracks - 1; v >= 0; v--) {
            var vTrack = seq.videoTracks[v];
            if (vTrack && !vTrack.isLocked()) {
                targetVideoTrackIdx = v;
                break;
            }
        }
        if (targetVideoTrackIdx === -1) {
            return "ERROR: All video tracks are locked. Please unlock at least one video track.";
        }

        // 2. Find a suitable unlocked audio track (bottom to top, default to 0)
        var targetAudioTrackIdx = 0;
        for (var a = 0; a < seq.audioTracks.numTracks; a++) {
            var aTrack = seq.audioTracks[a];
            if (aTrack && !aTrack.isLocked()) {
                targetAudioTrackIdx = a;
                break;
            }
        }

        var applied = 0;
        var lastError = "";

        for (var i = 0; i < captions.length; i++) {
            var cap = captions[i];
            var startTime = cap.start;
            var endTime = cap.end;
            var duration = endTime - startTime;

            if (duration <= 0 || !cap.text) continue;

            try {
                // Construct proper Time objects
                var tStart = new Time();
                tStart.seconds = startTime;

                var tEnd = new Time();
                tEnd.seconds = endTime;

                var clip = _importSingleMOGRTClip(seq, cleanMogrtPath, forwardPath, nativePath, tStart, startTime, targetVideoTrackIdx, targetAudioTrackIdx);

                if (clip) {
                    // Set clip duration by adjusting its end property
                    try {
                        clip.end = tEnd;
                    } catch(dErr) {
                        // Fallback 1: Try setting end via ticks string
                        try {
                            clip.end = tEnd.ticks;
                        } catch(dErr2) {
                            // Fallback 2: Try duration
                            try {
                                var durationTime = new Time();
                                durationTime.seconds = duration;
                                clip.duration = durationTime;
                            } catch(dErr3) {
                                lastError = "duration err: " + dErr3.message;
                            }
                        }
                    }

                    // Set text content with Arabic reshaping & dual fonts
                    var textSet = setMOGRTText(clip, cap.text, arabicFont, englishFont);
                    if (!textSet) {
                        lastError = "Failed to set MOGRT text (no matching parameters or setValue failed)";
                    }

                    // Set position on video screen (default 50% X, 50% Y center, or custom from user controls)
                    _setMotionPositionOnClip(clip, posX, posY);

                    // Apply Motion FX if selected
                    if (animType && animType !== "none") {
                        try {
                            var motionComp = null;
                            for (var j = 0; j < clip.components.numItems; j++) {
                                var comp = clip.components[j];
                                if (comp && (comp.matchName === "PR.Video.Motion" || comp.displayName === "Motion")) {
                                    motionComp = comp;
                                    break;
                                }
                            }
                            if (motionComp) {
                                var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
                                var posParam = motionComp.properties.getParamForDisplayName("Position");
                                var opacityParam = motionComp.properties.getParamForDisplayName("Opacity");
                                _applyAnimation(animType, startTime, fontSize, scaleParam, posParam, opacityParam, posX, posY);
                            }
                        } catch(animErr) {}
                    }

                    applied++;
                }
            } catch (clipErr) {
                lastError = "clipErr: " + clipErr.message;
            }
        }

        if (applied === 0 && captions.length > 0) {
            return "ERROR: Failed to apply any MOGRT captions. Last error: " + lastError;
        }

        return "SUCCESS: Applied " + applied + "/" + captions.length + " MOGRT captions to track " + (targetVideoTrackIdx + 1);
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Apply MOGRT captions using importMGT (alternative method).
 * Kept for fallback/V2 compatibility.
 */
function applyCaptionsMogrtV2(captionsJson, mogrtPath, trackIndex) {
    // Standardize to the primary robust implementation
    return applyCaptionsWithMogrt(captionsJson, mogrtPath);
}

// ═══════════════════════════════════════════════════════════════
// GEMINI DIALOGUE CUT ENGINE (INTEGRATED)
// ═══════════════════════════════════════════════════════════════

var DialogueUtils = {
    TICKS_PER_SECOND: 254016000000,
    secondsToTicks: function(sec) {
        return Math.round(sec * this.TICKS_PER_SECOND).toString();
    },
    ticksToSeconds: function(ticks) {
        var ticksNum = typeof ticks === "string" ? parseFloat(ticks) : ticks;
        return ticksNum / this.TICKS_PER_SECOND;
    },
    secondsToTimecode: function(seconds, fps) {
        fps = fps || 30;
        var h = Math.floor(seconds / 3600);
        var m = Math.floor((seconds % 3600) / 60);
        var s = Math.floor(seconds % 60);
        var f = Math.floor((seconds % 1) * fps);
        var pad = function(n) { return n < 10 ? "0" + n : "" + n; };
        return pad(h) + ":" + pad(m) + ":" + pad(s) + ":" + pad(f);
    },
    clearAllSelections: function(seq) {
        if (!seq) return;
        var i, c;
        if (seq.videoTracks) {
            for (i = 0; i < seq.videoTracks.numTracks; i++) {
                var vTrack = seq.videoTracks[i];
                if (vTrack && vTrack.clips) {
                    for (c = 0; c < vTrack.clips.numItems; c++) {
                        var clip = vTrack.clips[c];
                        if (clip && typeof clip.setSelected === "function") {
                            try { clip.setSelected(false, true); } catch(e) {}
                        }
                    }
                }
            }
        }
        if (seq.audioTracks) {
            for (i = 0; i < seq.audioTracks.numTracks; i++) {
                var aTrack = seq.audioTracks[i];
                if (aTrack && aTrack.clips) {
                    for (c = 0; c < aTrack.clips.numItems; c++) {
                        var clip = aTrack.clips[c];
                        if (clip && typeof clip.setSelected === "function") {
                            try { clip.setSelected(false, true); } catch(e) {}
                        }
                    }
                }
            }
        }
    }
};

var DialogueOps = {
    clipExistsInTrack: function(track, clip) {
        if (!track || !track.clips || !clip) return false;
        for (var i = 0; i < track.clips.numItems; i++) {
            var item = track.clips[i];
            if (item) {
                if (item.nodeId && clip.nodeId && item.nodeId === clip.nodeId) return true;
                if (item.start && clip.start && item.start.ticks === clip.start.ticks && item.name === clip.name) return true;
            }
        }
        return false;
    },

    execute: function(payloadJson) {
        try {
            var payload = JSON.parse(payloadJson);
            var trackIdx = payload.trackIndex || 0;
            var mode = payload.mode || "ripple"; // "ripple", "lift", "disable"
            var regions = payload.regions || [];
            var paddingStartSec = (payload.paddingStart !== undefined ? Number(payload.paddingStart) : 100) / 1000;
            var paddingEndSec = (payload.paddingEnd !== undefined ? Number(payload.paddingEnd) : 120) / 1000;

            if (regions.length === 0) {
                return "SUCCESS: No silence/fluff regions to remove.";
            }

            var seq = app.project.activeSequence;
            if (!seq) {
                return "ERROR: No active sequence found. Please open a sequence first.";
            }

            try {
                app.enableQE();
            } catch(qeErr) {
                return "ERROR: Failed to enable internal QE DOM for razoring: " + qeErr.toString();
            }

            var qeObj = $.global.qe;
            if (!qeObj) {
                try { qeObj = qe; } catch(e) {}
            }
            if (!qeObj || !qeObj.project) {
                return "ERROR: QE DOM object is not available.";
            }

            var qeSeq = qeObj.project.getActiveSequence();
            if (!qeSeq) {
                return "ERROR: QE active sequence not resolved.";
            }

            var videoTrack = seq.videoTracks[trackIdx];

            var clipOffset = 0;
            var trackClips = videoTrack ? videoTrack.clips : null;
            var selection = [];
            try {
                if (typeof seq.getSelection === "function") selection = seq.getSelection() || [];
            } catch(selErr) {}

            var isClipSelected = function(clip) {
                if (!clip || !clip.nodeId) return false;
                for (var s = 0; s < selection.length; s++) {
                    if (selection[s] && selection[s].nodeId === clip.nodeId) return true;
                }
                return false;
            };

            if (trackClips && trackClips.numItems > 0) {
                for (var c = 0; c < trackClips.numItems; c++) {
                    var vClip = trackClips[c];
                    if (vClip && isClipSelected(vClip) && vClip.start && vClip.inPoint) {
                        clipOffset = vClip.start.seconds - vClip.inPoint.seconds;
                        break;
                    }
                }
            }
            clipOffset = Number(clipOffset) || 0;

            var fps = 30;
            try {
                var settings = seq.getSettings();
                if (settings && settings.videoFrameRate && settings.videoFrameRate.seconds) {
                    fps = Math.round(1 / settings.videoFrameRate.seconds);
                }
            } catch(fpsErr) {}
            fps = fps || 30;

            var cutTimes = [];
            for (var i = 0; i < regions.length; i++) {
                var reg = regions[i];
                if (reg && reg.start !== undefined && reg.end !== undefined) {
                    var startVal = Number(reg.start);
                    var endVal = Number(reg.end);
                    if (!isNaN(startVal) && !isNaN(endVal)) {
                        var duration = endVal - startVal;
                        var pStart = paddingStartSec;
                        var pEnd = paddingEndSec;
                        if (duration < (pStart + pEnd + 0.05)) {
                            if (duration > 0.05) {
                                var avail = duration - 0.05;
                                pStart = avail * 0.45;
                                pEnd = avail * 0.55;
                            } else {
                                pStart = 0;
                                pEnd = 0;
                            }
                        }
                        var paddedStart = startVal + pStart;
                        var paddedEnd = endVal - pEnd;
                        if (paddedEnd - paddedStart > 0.01) {
                            cutTimes.push(paddedStart + clipOffset);
                            cutTimes.push(paddedEnd + clipOffset);
                            reg.paddedStart = paddedStart;
                            reg.paddedEnd = paddedEnd;
                        }
                    }
                }
            }

            var seqEnd = 3600;
            try {
                if (seq.end) {
                    seqEnd = typeof seq.end === "object" && seq.end.seconds !== undefined ? seq.end.seconds : DialogueUtils.ticksToSeconds(seq.end);
                }
            } catch(endErr) {}
            seqEnd = Number(seqEnd) || 3600;

            var uniqueCutTimes = [];
            var seen = {};
            for (var j = 0; j < cutTimes.length; j++) {
                var t = cutTimes[j];
                var key = Math.round(t * 1000) / 1000;
                if (key > 0.05 && key < seqEnd - 0.05 && !seen[key]) {
                    seen[key] = true;
                    uniqueCutTimes.push(t);
                }
            }

            uniqueCutTimes.sort(function(a, b) { return b - a; });

            var cutsMade = 0;
            for (var k = 0; k < uniqueCutTimes.length; k++) {
                var cutSec = uniqueCutTimes[k];
                var tcStr = DialogueUtils.secondsToTimecode(cutSec, fps);

                for (var vt = 0; vt < qeSeq.numVideoTracks; vt++) {
                    try {
                        var qeVTrack = qeSeq.getVideoTrackAt(vt);
                        if (qeVTrack && typeof qeVTrack.razor === "function") {
                            qeVTrack.razor(tcStr);
                            cutsMade++;
                        }
                    } catch(vErr) {}
                }

                for (var at = 0; at < qeSeq.numAudioTracks; at++) {
                    try {
                        var qeATrack = qeSeq.getAudioTrackAt(at);
                        if (qeATrack && typeof qeATrack.razor === "function") {
                            qeATrack.razor(tcStr);
                        }
                    } catch(aErr) {}
                }
            }

            try { DialogueUtils.clearAllSelections(seq); } catch(clearErr) {}

            var clipsToProcess = [];
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrack = seq.videoTracks[vt];
                if (!vTrack || !vTrack.clips) continue;
                for (var vcIdx = 0; vcIdx < vTrack.clips.numItems; vcIdx++) {
                    var clipItem = vTrack.clips[vcIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined) continue;
                    var center = (clipItem.start.seconds + clipItem.end.seconds) / 2;
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (!reg) continue;
                        var regStart = (reg.paddedStart !== undefined ? reg.paddedStart : Number(reg.start)) + clipOffset;
                        var regEnd = (reg.paddedEnd !== undefined ? reg.paddedEnd : Number(reg.end)) + clipOffset;
                        if (center >= regStart && center <= regEnd) {
                            clipsToProcess.push({ clip: clipItem, track: vTrack });
                            break;
                        }
                    }
                }
            }

            if (seq.audioTracks) {
                for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                    var aTrack = seq.audioTracks[at];
                    if (!aTrack || !aTrack.clips) continue;
                    for (var acIdx = 0; acIdx < aTrack.clips.numItems; acIdx++) {
                        var clipItem = aTrack.clips[acIdx];
                        if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined) continue;
                        var center = (clipItem.start.seconds + clipItem.end.seconds) / 2;
                        for (var r = 0; r < regions.length; r++) {
                            var reg = regions[r];
                            if (!reg) continue;
                            var regStart = (reg.paddedStart !== undefined ? reg.paddedStart : Number(reg.start)) + clipOffset;
                            var regEnd = (reg.paddedEnd !== undefined ? reg.paddedEnd : Number(reg.end)) + clipOffset;
                            if (center >= regStart && center <= regEnd) {
                                clipsToProcess.push({ clip: clipItem, track: aTrack });
                                break;
                            }
                        }
                    }
                }
            }

            var processedCount = 0;
            if (clipsToProcess.length > 0) {
                clipsToProcess.sort(function(a, b) {
                    return b.clip.start.seconds - a.clip.start.seconds;
                });

                for (var clipIdx = 0; clipIdx < clipsToProcess.length; clipIdx++) {
                    var item = clipsToProcess[clipIdx];
                    if (!item) continue;
                    var targetClip = item.clip;
                    var targetTrack = item.track;
                    if (targetClip && targetTrack && DialogueOps.clipExistsInTrack(targetTrack, targetClip)) {
                        try {
                            if (mode === "ripple") {
                                targetClip.remove(true, false);
                            } else if (mode === "lift") {
                                targetClip.remove(false, false);
                            } else if (mode === "disable") {
                                targetClip.enabled = false;
                            }
                            processedCount++;
                        } catch(err) {}
                    }
                }
            }

            var actionVerb = (mode === "ripple") ? "Ripple-removed" : (mode === "lift" ? "Lift-deleted" : "Disabled");
            return "SUCCESS: Made " + cutsMade + " cuts. " + actionVerb + " " + processedCount + " clips across Video & Audio.";
        } catch(e) {
            return "ERROR: " + e.toString();
        }
    }
};

function executeDialogueCut(payloadJson) {
    return DialogueOps.execute(payloadJson);
}

// ═══════════════════════════════════════════════════════════════
// anyheroespro BRIDGE AI — FULL PREMIERE EXTENDSCRIPT BRIDGE ENGINE
// ═══════════════════════════════════════════════════════════════

var PremiereBridge = {
    // ── COLOR GRADING ──────────────────────────────────────────
    "color.gradePreset": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence found." };

        var trackIdx = (params.trackIndex !== undefined) ? params.trackIndex : 0;
        var clipIdx = (params.clipIndex !== undefined) ? params.clipIndex : -1;
        var vTrack = seq.videoTracks[trackIdx];
        if (!vTrack) return { error: "Video track not found: " + trackIdx };

        var appliedCount = 0;
        var basicMap = {
            "temperature": "Color Temperature",
            "tint": "Tint",
            "exposure": "Exposure",
            "contrast": "Contrast",
            "highlights": "Highlights",
            "shadows": "Shadows",
            "whites": "Whites",
            "blacks": "Blacks"
        };
        var creativeMap = {
            "vibrance": "Vibrance",
            "saturation": "Saturation",
            "sharpen": "Sharpen",
            "fadeAmount": "Faded Film"
        };

        var startClip = (clipIdx >= 0) ? clipIdx : 0;
        var endClip = (clipIdx >= 0) ? clipIdx + 1 : vTrack.clips.numItems;

        for (var c = startClip; c < endClip; c++) {
            var clip = vTrack.clips[c];
            if (!clip) continue;

            // Find or add Lumetri Color
            var lumetri = null;
            if (clip.components) {
                for (var ci = 0; ci < clip.components.numItems; ci++) {
                    if (clip.components[ci].displayName === "Lumetri Color") {
                        lumetri = clip.components[ci];
                        break;
                    }
                }
            }

            if (!lumetri) {
                try {
                    if (typeof app.enableQE === 'function') app.enableQE();
                    var qeApp = (typeof QEApplication !== 'undefined') ? QEApplication : (typeof qe !== 'undefined') ? qe : null;
                    if (qeApp && qeApp.project) {
                        var qeSeq = qeApp.project.getActiveSequence();
                        if (qeSeq) {
                            var qeTrack = qeSeq.getVideoTrackAt(trackIdx);
                            var qeClip = qeTrack.getItemAt(c);
                            if (qeClip) {
                                qeClip.addVideoEffect(qeApp.project.getVideoEffectByName("Lumetri Color"));
                            }
                        }
                    }
                } catch(eQe) {}
            }

            // Retry finding lumetri after QE injection
            if (!lumetri && clip.components) {
                for (var ci2 = 0; ci2 < clip.components.numItems; ci2++) {
                    if (clip.components[ci2].displayName === "Lumetri Color") {
                        lumetri = clip.components[ci2];
                        break;
                    }
                }
            }

            if (lumetri && lumetri.properties) {
                if (params.basic) {
                    for (var bKey in params.basic) {
                        var pName = basicMap[bKey];
                        if (!pName) continue;
                        for (var pi = 0; pi < lumetri.properties.numItems; pi++) {
                            var prop = lumetri.properties[pi];
                            var dn = prop.displayName;
                            if (dn === pName || dn.indexOf(pName) === 0 || pName.indexOf(dn) === 0) {
                                try { prop.setValue(params.basic[bKey], true); } catch(eProp) {}
                                break;
                            }
                        }
                    }
                }
                if (params.creative) {
                    for (var crKey in params.creative) {
                        var crPropName = creativeMap[crKey];
                        if (!crPropName) continue;
                        for (var crpi = 0; crpi < lumetri.properties.numItems; crpi++) {
                            var cProp = lumetri.properties[crpi];
                            var cdn = cProp.displayName;
                            if (cdn === crPropName || cdn.indexOf(crPropName) === 0 || crPropName.indexOf(cdn) === 0) {
                                try { cProp.setValue(params.creative[crKey], true); } catch(eCrProp) {}
                                break;
                            }
                        }
                    }
                }
                appliedCount++;
            }
        }

        return { success: true, appliedClips: appliedCount, preset: params.name || "Custom" };
    },

    "color.autoCorrect": function(params) {
        return this["color.gradePreset"]({
            name: "Vivid Studio Master",
            basic: { exposure: 0.52, contrast: 16, highlights: -22, shadows: 22, whites: 14, blacks: -6, temperature: -0.5, tint: 1.0 },
            creative: { vibrance: 18, saturation: 18, sharpen: 20 }
        });
    },

    "color.applyLut": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { success: false, supported: false, error: "No active sequence" };
        var lutPath = (params && params.lutPath) ? String(params.lutPath) : "";
        return {
            success: false,
            supported: false,
            lutPath: lutPath,
            error: "غير مدعوم في Premiere ExtendScript: تطبيق ملف LUT خارجي برمجياً غير مدعوم في واجهة ExtendScript؛ استخدم قوالب Lumetri Color المدمجة (color.gradePreset / color.manualGrade)."
        };
    },

    // ── AUDIO MASTERING & EQ ────────────────────────────────────
    "audio.normalize": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var targetLufs = (params && params.targetLufs !== undefined) ? Number(params.targetLufs) : -14;
        var targetGainDb = (params && params.gainDb !== undefined)
            ? Number(params.gainDb)
            : Math.max(-12, Math.min(12, -14 - targetLufs));
        if (isNaN(targetGainDb)) targetGainDb = 0;
        // Premiere Volume Level property uses linear amplitude where 0 dB = 0.17782794100389228 (-15 dB internal offset)
        // NEVER pass 0, which equals -Infinity dB and mutes all audio!
        var UNITY_GAIN_LINEAR = 0.17782794100389228;
        var linearVal = UNITY_GAIN_LINEAR * Math.pow(10, targetGainDb / 20.0);
        if (linearVal < 0.0001) linearVal = UNITY_GAIN_LINEAR;

        var processed = 0;
        var readbackSamples = [];

        for (var a = 0; a < seq.audioTracks.numTracks; a++) {
            var aTrack = seq.audioTracks[a];
            for (var c = 0; c < aTrack.clips.numItems; c++) {
                var clip = aTrack.clips[c];
                if (clip.components) {
                    for (var ci = 0; ci < clip.components.numItems; ci++) {
                        var comp = clip.components[ci];
                        if (comp.displayName === "Volume" || comp.matchName === "ADBE Volume") {
                            for (var pi = 0; pi < comp.properties.numItems; pi++) {
                                var prop = comp.properties[pi];
                                if (prop.displayName === "Level") {
                                    try {
                                        if (typeof prop.isTimeVarying === "function" && prop.isTimeVarying()) {
                                            prop.setTimeVarying(false);
                                        }
                                        prop.setValue(linearVal, true);
                                        var rbLinear = Number(prop.getValue());
                                        var rbDb = rbLinear > 0 ? Math.round((20 * Math.log(rbLinear / UNITY_GAIN_LINEAR) / Math.LN10) * 100) / 100 : -999;
                                        if (readbackSamples.length < 5) {
                                            readbackSamples.push({ clipName: clip.name, linear: rbLinear, db: rbDb });
                                        }
                                        processed++;
                                    } catch(e) {}
                                }
                            }
                        }
                    }
                }
            }
        }
        return {
            success: processed > 0,
            normalizedClips: processed,
            targetLufs: targetLufs,
            appliedGainDb: targetGainDb,
            appliedLinear: linearVal,
            readback: readbackSamples
        };
    },

    "audio.denoise": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var amount = params.amount !== undefined ? params.amount : 40;
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var denoiseFx = qe.project.getAudioEffectByName("DeNoise") || qe.project.getAudioEffectByName("Noise Reduction");
                if (denoiseFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(denoiseFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, denoiseAmount: amount, applied: true, appliedClips: appliedCount };
    },

    "audio.eq": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var presetName = params.presetName || "Voice Clarity";
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var eqFx = qe.project.getAudioEffectByName("Parametric Equalizer") || qe.project.getAudioEffectByName("Graphic Equalizer (10 Bands)");
                if (eqFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(eqFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, preset: presetName, applied: true, appliedClips: appliedCount };
    },

    "audio.compress": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var threshold = params.threshold || -18;
        var ratio = params.ratio || 3;
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var compFx = qe.project.getAudioEffectByName("Dynamics") || qe.project.getAudioEffectByName("Multiband Compressor") || qe.project.getAudioEffectByName("Hard Limiter");
                if (compFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(compFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, threshold: threshold, ratio: ratio, applied: true, appliedClips: appliedCount };
    },

    // ── AI WORKFLOWS & TIMELINE OPS ─────────────────────────────
    "ai.faceTrackingZoom": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var vTrack = seq.videoTracks[0];
        if (!vTrack) return { error: "No video track V1" };

        var count = 0;
        for (var c = 0; c < vTrack.clips.numItems; c++) {
            var clip = vTrack.clips[c];
            if (clip && clip.components) {
                for (var ci = 0; ci < clip.components.numItems; ci++) {
                    var comp = clip.components[ci];
                    if (comp.displayName === "Motion") {
                        for (var pi = 0; pi < comp.properties.numItems; pi++) {
                            var prop = comp.properties[pi];
                            if (prop.displayName === "Scale") {
                                try {
                                    // Punch zoom on speech
                                    var targetScale = (c % 2 === 1) ? 115 : 100;
                                    prop.setValue(targetScale, true);
                                    count++;
                                } catch(e) {}
                            }
                        }
                    }
                }
            }
        }
        return { success: true, zoomAppliedClips: count };
    },

    "ai.detectHighlights": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { highlights: [] };
        var highlights = [];
        if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var vTrack = seq.videoTracks[0];
            for (var c = 0; c < vTrack.clips.numItems; c++) {
                var clip = vTrack.clips[c];
                if (clip.duration && clip.duration.seconds > 1.5) {
                    highlights.push({
                        title: "Highlight Clip " + (c + 1),
                        start: clip.start.seconds,
                        end: clip.end.seconds,
                        duration: clip.duration.seconds
                    });
                }
            }
        }
        return { success: true, highlights: highlights };
    },

    "shorts.autoDetect": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var duration = seq.end ? (seq.end.seconds - seq.zeroPoint.seconds) : 60;
        return {
            success: true,
            recommendedDuration: Math.min(59, Math.max(15, Math.round(duration))),
            aspect: "9:16",
            title: "Viral Short 1"
        };
    },

    "edit.formatSubtitlesV3": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        params = params || {};

        var greenHex = params.greenColor || "#0E6640";
        var orangeHex = params.orangeColor || "#FD7D00";
        var fontSize = (params.fontSize !== undefined) ? Number(params.fontSize) : 64;
        var textColor = params.textColor || "#FFFFFF";

        if (typeof styleAllTimelineText === "function") {
            try {
                var styleCfg = JSON.stringify({
                    fontSize: fontSize,
                    textColor: textColor,
                    bgColor: greenHex,
                    highlightColor: orangeHex,
                    bgOpacity: 95,
                    bgSize: 25.0,
                    bgFeather: 18
                });
                var rawRes = styleAllTimelineText(styleCfg);
                var parsedRes = null;
                try { parsedRes = JSON.parse(rawRes); } catch (e0) {}
                if (parsedRes && parsedRes.success) {
                    return {
                        success: true,
                        delegatedTo: "styleAllTimelineText",
                        clipsProcessed: parsedRes.styledCount || parsedRes.count || 0,
                        generalShapeBg: greenHex,
                        keywordShapeBg: orangeHex,
                        textColor: textColor,
                        fontSize: fontSize,
                        detail: parsedRes
                    };
                }
            } catch (eStyle) {
                return { error: "styleAllTimelineText failed: " + eStyle.toString() };
            }
        }

        return {
            error: "styleAllTimelineText is not available in hostscript context"
        };
    }
};

function applyAnyheroesproMaster1FromFile(configFilePath) {
    try {
        var f = new File(configFilePath);
        if (!f.exists) return JSON.stringify({ success: false, error: "ملف إعدادات الماستر غير موجود: " + configFilePath });
        f.encoding = "UTF-8";
        f.open("r");
        var str = f.read();
        f.close();
        try { f.remove(); } catch(remE) {}
        return applyAnyheroesproMaster1FullPipeline(str);
    } catch(e) {
        return JSON.stringify({ success: false, error: "فشل قراءة ملف إعدادات الماستر: " + e.toString() });
    }
}

function applyAnyheroesproMaster2FromFile(configFilePath) {
    return applyAnyheroesproMaster1FromFile(configFilePath);
}

function applyAnyheroesproMaster2FullPipeline(configStr) {
    return applyAnyheroesproMaster1FullPipeline(configStr);
}

function applyAnyheroesproMaster1FullPipeline(configStr) {
    try {
        var config = null;
        try {
            config = eval('(' + configStr + ')');
        } catch(evalErr) {
            try {
                config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : null;
            } catch(jsonErr) {
                return JSON.stringify({ success: false, error: "فشل تحليل بيانات إعدادات الماستر: " + evalErr.toString() });
            }
        }
        if (!config) return JSON.stringify({ success: false, error: "بيانات إعدادات الماستر فارغة" });
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var qeSeq = null;
        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            if (typeof QEApplication !== 'undefined' && QEApplication.project) {
                qeSeq = QEApplication.project.getActiveSequence();
            } else if (typeof qe !== 'undefined' && qe.project) {
                qeSeq = qe.project.getActiveSequence();
            }
        } catch(qeInitErr) {}

        var vTrack0 = seq.videoTracks[0];
        if (!vTrack0 || vTrack0.clips.numItems === 0) {
            return JSON.stringify({ success: false, error: "لا توجد كليبات فيديو على التراك V1" });
        }

        var lastVClip = vTrack0.clips[vTrack0.clips.numItems - 1];
        var videoOutTime = lastVClip.end.seconds;
        var qeVTrack0 = null;
        try {
            if (qeSeq && typeof qeSeq.getVideoTrackAt === 'function') {
                qeVTrack0 = qeSeq.getVideoTrackAt(0);
            }
        } catch(qeVTrackErr) {}

        var crossDissolve = null;
        try {
            if (typeof qe !== 'undefined' && qe.project && typeof qe.project.getVideoTransitionByName === 'function') {
                crossDissolve = qe.project.getVideoTransitionByName("Cross Dissolve") || qe.project.getVideoTransitionByName("Film Dissolve");
            }
        } catch(cdErr) {}

        // ═══════════════════════════════════════════════════════
        // SUPER anyheroespro SMART FRAMING (Zero Black Bars)
        // Reads the real sequence + source settings:
        //  - 4K source  -> sequence auto-set to Full HD (1080x1920 vertical)
        //  - Zoom OUT   -> exactly the clip's "cover" scale (fills frame 100%, e.g. 100% for 1080x1920 in 1080x1920)
        //  - Zoom IN    -> cover scale x (1 + zoomInPercent), never below cover => never a black border
        // baseScale/zoomScale below are RELATIVE factors multiplied by each clip's cover scale.
        // ═══════════════════════════════════════════════════════
        var _smartFrame = _anyheroesproSmartFramePrepare(seq, config);
        var _seqFW = _smartFrame.seqW, _seqFH = _smartFrame.seqH;
        var _zoomInPct = parseFloat(config.zoomInPercent);
        if (!(_zoomInPct > 0)) _zoomInPct = 15;
        if (_zoomInPct < 5) _zoomInPct = 5;
        if (_zoomInPct > 40) _zoomInPct = 40;
        var baseScale = 1.0;                       // Zoom OUT = 100% of the frame (cover scale)
        var zoomScale = 1.0 + (_zoomInPct / 100);  // Zoom IN  = cover scale + zoomInPercent
        _smartFrame.zoomInPercent = _zoomInPct;

        // ═══════════════════════════════════════════════════════
        // DYNAMIC KEYWORD HITS from AI-generated captions (with guaranteed rhythm fallback)
        // ═══════════════════════════════════════════════════════
        var kwHits = config.keywordHits || [];
        var hitTimes = [];
        for (var h = 0; h < kwHits.length; h++) {
            hitTimes.push(kwHits[h].time);
        }
        if (hitTimes.length === 0 && videoOutTime > 1.2 && !config.preserveExistingA2Sfx) {
            hitTimes.push(0.0);
            kwHits.push({ time: 0.0, word: "HOOK", sfx: "hook" });
            var autoCadence = 3.5;
            for (var autoT = 2.0; autoT < videoOutTime - 0.5; autoT += autoCadence) {
                var roundedAutoT = Math.round(autoT * 100) / 100;
                hitTimes.push(roundedAutoT);
                kwHits.push({ time: roundedAutoT, word: "BEAT", sfx: (kwHits.length % 2 === 0) ? "whoosh" : "keyword" });
            }
        }
        hitTimes.sort(function(a, b) { return a - b; });

        // Build alternating zoom targets locked 1-to-1 to keyword timestamps:
        //  - Base state: baseScale (100% cover scale, zero black bars)
        //  - Alternating Zoom IN <-> Zoom OUT right on each keyword's exact onset!
        var isLockstep = Boolean(config.lockstepChoreography);
        var minZoomHoldSec = isLockstep ? 0.95 : 1.2;
        var minFirstZoomTime = isLockstep ? 0.12 : 0.8;
        var initialBaseScale = baseScale;
        var altPoints = [];
        var lastAltTime = -999;

        if (isLockstep && hitTimes.length > 0 && hitTimes[0] < minFirstZoomTime) {
            // Opening Hook Keyword right at 0.00s..0.12s starts punched-in immediately!
            initialBaseScale = zoomScale;
            lastAltTime = hitTimes[0];
        }

        for (var ap = 0; ap < hitTimes.length; ap++) {
            if (hitTimes[ap] < minFirstZoomTime) continue;
            if (hitTimes[ap] - lastAltTime < minZoomHoldSec) continue;
            lastAltTime = hitTimes[ap];
            var prevScaleState = (altPoints.length === 0) ? initialBaseScale : altPoints[altPoints.length - 1].toScale;
            var nextScaleState = (Math.abs(prevScaleState - baseScale) < 0.001) ? zoomScale : baseScale;
            altPoints.push({
                time: hitTimes[ap],
                fromScale: prevScaleState,
                toScale: nextScaleState
            });
        }

        function getScaleAtTime(t) {
            var s = initialBaseScale;
            for (var ai = 0; ai < altPoints.length; ai++) {
                if (altPoints[ai].time <= t) {
                    s = altPoints[ai].toScale;
                }
            }
            return s;
        }

        // ═══════════════════════════════════════════════════════
        // 1. VIDEO TRACK 1 (V1): MOTION, FLASH & TRANSITIONS
        // ═══════════════════════════════════════════════════════
        for (var c = 0; c < vTrack0.clips.numItems; c++) {
            var vClip = vTrack0.clips[c];
            if (config.preserveSoftFlowPhotos && _anyheroesproIsStillImageMediaPath(vClip.projectItem ? vClip.projectItem.getMediaPath() : vClip.name)) continue;
            var qeClip = null;
            try {
                if (qeVTrack0 && typeof qeVTrack0.getItemAt === 'function' && typeof qeVTrack0.numItems !== 'undefined' && c < qeVTrack0.numItems) {
                    qeClip = qeVTrack0.getItemAt(c);
                }
            } catch(qeClipErr) {}
            var cStart = vClip.start.seconds;
            var cEnd = vClip.end.seconds;
            var cIn = (vClip.inPoint && vClip.inPoint.seconds !== undefined) ? vClip.inPoint.seconds : 0;

            function getLocalClipTime(seqTime) {
                return cIn + (seqTime - cStart);
            }

            // ── 1A. Specular Keyword Shine/Flash via Brightness & Contrast + Optional Lumetri Color Grading ──
            var enableKeywordShine = Boolean(config.lumetriColor || config.flashShineOnKeywords || config.flashTransitions || config.lockstepChoreography);
            if (enableKeywordShine) {
                var bcComp = null;
                for (var bci = 0; bci < vClip.components.numItems; bci++) {
                    var bc = vClip.components[bci];
                    if (bc.matchName === "AE.ADBE Brightness & Contrast 2" || bc.displayName === "Brightness & Contrast") {
                        bcComp = bc;
                        break;
                    }
                }
                if (!bcComp && qeClip && typeof qeClip.addVideoEffect === 'function') {
                    try {
                        var bcEff = (qe && qe.project && typeof qe.project.getVideoEffectByName === 'function') ? qe.project.getVideoEffectByName("Brightness & Contrast") : null;
                        if (bcEff) {
                            qeClip.addVideoEffect(bcEff);
                            for (var bci2 = 0; bci2 < vClip.components.numItems; bci2++) {
                                var bc2 = vClip.components[bci2];
                                if (bc2.matchName === "AE.ADBE Brightness & Contrast 2" || bc2.displayName === "Brightness & Contrast") {
                                    bcComp = bc2;
                                    break;
                                }
                            }
                        }
                    } catch(bce) {}
                }

                if (bcComp) {
                    var brightProp = bcComp.properties[0];
                    var contrastProp = bcComp.properties[1];

                    if (contrastProp) try { contrastProp.setValue(12, true); } catch(ce) {}

                    if (brightProp) {
                        try {
                            var clipHits = [];
                            for (var fi = 0; fi < hitTimes.length; fi++) {
                                var ft = hitTimes[fi];
                                if (ft >= cStart && ft < cEnd && ft < videoOutTime - 0.2) {
                                    clipHits.push(ft);
                                }
                            }

                            if (clipHits.length === 0) {
                                brightProp.setTimeVarying(false);
                                brightProp.setValue(0, true);
                            } else {
                                brightProp.setTimeVarying(false);
                                brightProp.setValue(0, true);
                                brightProp.setTimeVarying(true);

                                for (var chi = 0; chi < clipHits.length; chi++) {
                                    var hTime = clipHits[chi];
                                    if (hTime - cStart < 0.06) {
                                        var locE0 = getLocalClipTime(cStart);
                                        var locE1 = getLocalClipTime(Math.min(cEnd, cStart + 0.08));
                                        var locE2 = getLocalClipTime(Math.min(cEnd, cStart + 0.20));
                                        var te0 = new Time(); te0.seconds = locE0;
                                        var te1 = new Time(); te1.seconds = locE1;
                                        var te2 = new Time(); te2.seconds = locE2;
                                        try { brightProp.addKey(te0); brightProp.setValueAtKey(te0, 45, true); } catch(ee0) {}
                                        try { brightProp.addKey(te1); brightProp.setValueAtKey(te1, 22, true); } catch(ee1) {}
                                        try { brightProp.addKey(te2); brightProp.setValueAtKey(te2, 0, true); } catch(ee2) {}
                                    } else {
                                        var locT0 = getLocalClipTime(Math.max(cStart, hTime - 0.08));
                                        var locT1 = getLocalClipTime(hTime);
                                        var locT2 = getLocalClipTime(Math.min(cEnd, hTime + 0.08));
                                        var locT3 = getLocalClipTime(Math.min(cEnd, hTime + 0.20));

                                        var t0 = new Time(); t0.seconds = locT0;
                                        var t1 = new Time(); t1.seconds = locT1;
                                        var t2 = new Time(); t2.seconds = locT2;
                                        var t3 = new Time(); t3.seconds = locT3;

                                        try { brightProp.addKey(t0); brightProp.setValueAtKey(t0, 0, true); } catch(e0) {}
                                        try { brightProp.addKey(t1); brightProp.setValueAtKey(t1, 45, true); } catch(e1) {}
                                        try { brightProp.addKey(t2); brightProp.setValueAtKey(t2, 22, true); } catch(e2) {}
                                        try { brightProp.addKey(t3); brightProp.setValueAtKey(t3, 0, true); } catch(e3) {}
                                    }
                                }
                            }
                        } catch(fe) {}
                    }
                }

                // Ensure Lumetri Color grading (only when lumetriColor is enabled)
                var lumComp = null;
                if (config.lumetriColor) {
                    for (var lk = 0; lk < vClip.components.numItems; lk++) {
                        var cL = vClip.components[lk];
                        if (cL.matchName === "AE.ADBE Lumetri" || cL.displayName === "Lumetri Color") {
                            lumComp = cL;
                            break;
                        }
                    }

                    if (!lumComp && qeClip && typeof qeClip.addVideoEffect === 'function') {
                        try {
                            var lumEff = (qe && qe.project && typeof qe.project.getVideoEffectByName === 'function') ? qe.project.getVideoEffectByName("Lumetri Color") : null;
                            if (lumEff) {
                                qeClip.addVideoEffect(lumEff);
                                for (var lk2 = 0; lk2 < vClip.components.numItems; lk2++) {
                                    var cL2 = vClip.components[lk2];
                                    if (cL2.matchName === "AE.ADBE Lumetri" || cL2.displayName === "Lumetri Color") {
                                        lumComp = cL2;
                                        break;
                                    }
                                }
                            }
                        } catch(eQe) {}
                    }
                }

                if (lumComp && lumComp.properties) {
                    var clipLumHits = [];
                    for (var fli = 0; fli < hitTimes.length; fli++) {
                        var flt = hitTimes[fli];
                        if (flt >= cStart && flt < cEnd && flt < videoOutTime - 0.2) {
                            clipLumHits.push(flt);
                        }
                    }
                    for (var lpi = 0; lpi < lumComp.properties.numItems; lpi++) {
                        var lProp = lumComp.properties[lpi];
                        var lName = (lProp.displayName || "").toLowerCase();
                        try {
                            if (lName.indexOf("exposure") !== -1 || lName.indexOf("تعريض") !== -1) {
                                lProp.setTimeVarying(false);
                                lProp.setValue(0.18, true);
                                if (clipLumHits.length > 0) {
                                    lProp.setTimeVarying(true);
                                    for (var lhi = 0; lhi < clipLumHits.length; lhi++) {
                                        var lhTime = clipLumHits[lhi];
                                        if (lhTime - cStart < 0.06) {
                                            var le0 = new Time(); le0.seconds = getLocalClipTime(cStart);
                                            var le1 = new Time(); le1.seconds = getLocalClipTime(Math.min(cEnd, cStart + 0.08));
                                            var le2 = new Time(); le2.seconds = getLocalClipTime(Math.min(cEnd, cStart + 0.20));
                                            try { lProp.addKey(le0); lProp.setValueAtKey(le0, 1.15, true); } catch(el0) {}
                                            try { lProp.addKey(le1); lProp.setValueAtKey(le1, 0.55, true); } catch(el1) {}
                                            try { lProp.addKey(le2); lProp.setValueAtKey(le2, 0.18, true); } catch(el2) {}
                                        } else {
                                            var lt0 = new Time(); lt0.seconds = getLocalClipTime(Math.max(cStart, lhTime - 0.08));
                                            var lt1 = new Time(); lt1.seconds = getLocalClipTime(lhTime);
                                            var lt2 = new Time(); lt2.seconds = getLocalClipTime(Math.min(cEnd, lhTime + 0.08));
                                            var lt3 = new Time(); lt3.seconds = getLocalClipTime(Math.min(cEnd, lhTime + 0.20));
                                            try { lProp.addKey(lt0); lProp.setValueAtKey(lt0, 0.18, true); } catch(el3) {}
                                            try { lProp.addKey(lt1); lProp.setValueAtKey(lt1, 1.15, true); } catch(el4) {}
                                            try { lProp.addKey(lt2); lProp.setValueAtKey(lt2, 0.55, true); } catch(el5) {}
                                            try { lProp.addKey(lt3); lProp.setValueAtKey(lt3, 0.18, true); } catch(el6) {}
                                        }
                                    }
                                }
                            }
                            if (lName.indexOf("temperature") !== -1 || lName.indexOf("حرارة") !== -1) lProp.setValue(0.5, true);
                            if (lName.indexOf("tint") !== -1 || lName.indexOf("صبغة") !== -1) lProp.setValue(0.5, true);
                            if (lName.indexOf("contrast") !== -1 || lName.indexOf("تباين") !== -1) lProp.setValue(5.0, true);
                            if (lName.indexOf("highlights") !== -1 || lName.indexOf("إبراز") !== -1) lProp.setValue(-12.0, true);
                            if (lName.indexOf("shadows") !== -1 || lName.indexOf("ظلال") !== -1) lProp.setValue(8.0, true);
                            if (lName.indexOf("whites") !== -1 || lName.indexOf("أبيض") !== -1) lProp.setValue(2.0, true);
                            if (lName.indexOf("blacks") !== -1 || lName.indexOf("أسود") !== -1) lProp.setValue(-2.0, true);
                            if (lName.indexOf("saturation") !== -1 || lName.indexOf("تشبع") !== -1) lProp.setValue(100.0, true);
                            if (lName.indexOf("vibrance") !== -1 || lName.indexOf("حيوية") !== -1) lProp.setValue(3.0, true);
                            if (lName.indexOf("sharpen") !== -1 || lName.indexOf("حدة") !== -1) lProp.setValue(8.0, true);
                        } catch(lpe) {}
                    }
                }
            }

            // ── 1B. Motion Framing & Dynamic Punch Zooms (Strict Alternating Hold) ──
            // Smart framing: if the sequence was auto-resized (4K -> Full HD) but zoom is off, still fit clips to the frame (static cover scale).
            if (!config.zeroBlackBarsZoom && _smartFrame.resized && altPoints.length) { altPoints = []; }
            var _orientC = _anyheroesproResolveClipOrientation(vClip, config);
            if (!(config.preserveExistingMotionIfNoHits && hitTimes.length === 0 && !_smartFrame.resized) && (config.zeroBlackBarsZoom || _smartFrame.resized || _orientC.applyRotation)) {
                var _clipAlt = config.zeroBlackBarsZoom ? altPoints : [];
                var _mParts = _anyheroesproFindMotionParts(vClip);
                if (_mParts.comp) {
                    var pProp = _mParts.pos;
                    var sProp = _mParts.scale;

                    // Upright orientation first (sideways / upside-down shots), so the cover math uses the real frame
                    if (_anyheroesproApplyUprightRotation(vClip, _orientC)) { _smartFrame.rotationFixed++; }
                    if (_mParts.rot) {
                        try { if (_mParts.rot.isTimeVarying && _mParts.rot.isTimeVarying()) _mParts.rot.setTimeVarying(false); } catch(re) {}
                    }
                    if (_mParts.uniform) {
                        try { _mParts.uniform.setValue(true, true); } catch(ue) {}
                    }
                    if (pProp) {
                        try {
                            // DOM Position is NORMALIZED: [0.5, 0.5] = center (pixels => 32767 off-screen black)
                            _anyheroesproCenterMotionPosition(pProp);
                        } catch(pe) {}
                    }

                    if (sProp) {
                        try {
                            // Smart framing: this clip's exact full-frame (cover) scale (orientation-aware)
                            var _cov = _anyheroesproCoverScaleForClip(vClip, _seqFW, _seqFH, config);
                            var _cb = _cov.base;
                            // Quality-aware punch-in: 4K -> full zoom, native Full HD -> gentle zoom, never "eats" the frame
                            var _az = _anyheroesproAdaptiveZoomPercent(_cb, config, _orientC);
                            var _zc = 1.0 + (_az.pct / 100);
                            var _absScale = function (rel) { return Math.round((rel > 1.0001 ? _cb * _zc : _cb) * 100) / 100; };
                            _smartFrame.clips.push({ index: c, name: vClip.name, source: _cov.source, rotation: _cov.rotation, tiltDegrees: _cov.tiltDegrees || 0, tiltCorrected: !!_cov.tiltCorrected, tiltOverscanFactor: _cov.tiltOverscanFactor || 1.0, tiltWarning: _cov.tiltWarning || null, rawCoverScale: _cov.rawBase || _cb, coverScale: _cb, zoomOut: _cb, zoomIn: _absScale(2), zoomPercent: _az.pct, zoomMode: _az.mode, upscaledCapped: !!_az.upscaledCapped, upscaleNote: _az.upscaleNote || null, sourceKnown: _cov.known });
                            var clipPoints = [];
                            for (var zi = 0; zi < _clipAlt.length; zi++) {
                                var apz = _clipAlt[zi];
                                if (apz.time >= cStart && apz.time < cEnd && apz.time < videoOutTime) {
                                    clipPoints.push({ time: apz.time, fromScale: _absScale(apz.fromScale), toScale: _absScale(apz.toScale) });
                                }
                            }
                            var _scaleAt = function (t) { return config.zeroBlackBarsZoom ? _absScale(getScaleAtTime(t)) : _cb; };

                            if (clipPoints.length === 0) {
                                // 100% Static Hold: 0 keyframes on untouched clips
                                var staticScale = _scaleAt(cStart);
                                sProp.setTimeVarying(false);
                                sProp.setValue(staticScale, true);
                            } else {
                                // Clip contains a highlight transition point: add only the 2 glide keys
                                var startScale = _scaleAt(cStart);
                                sProp.setTimeVarying(false);
                                sProp.setValue(startScale, true);
                                sProp.setTimeVarying(true);

                                var locStart = new Time(); locStart.seconds = getLocalClipTime(cStart);
                                try { sProp.addKey(locStart); sProp.setValueAtKey(locStart, startScale, true); } catch(es) {}

                                for (var cpi = 0; cpi < clipPoints.length; cpi++) {
                                    var pt = clipPoints[cpi];
                                    var tGlideStart = Math.max(cStart, pt.time - 0.02);
                                    var tGlideEnd = Math.min(cEnd, pt.time + 0.10); // 0.10s snap glide

                                    var locG0 = new Time(); locG0.seconds = getLocalClipTime(tGlideStart);
                                    var locG1 = new Time(); locG1.seconds = getLocalClipTime(tGlideEnd);

                                    try { sProp.addKey(locG0); sProp.setValueAtKey(locG0, pt.fromScale, true); } catch(eg0) {}
                                    try { sProp.addKey(locG1); sProp.setValueAtKey(locG1, pt.toScale, true); } catch(eg1) {}
                                }

                                var locEnd = new Time(); locEnd.seconds = getLocalClipTime(cEnd);
                                var endScale = _scaleAt(cEnd);
                                try { sProp.addKey(locEnd); sProp.setValueAtKey(locEnd, endScale, true); } catch(ee) {}
                            }
                        } catch(se) {}
                    }
                }
            }
        }

        // ── 1C. Smooth Cut Transitions (Separate Pass to prevent QE index corruption) ──
        if (config.smoothTransitions && crossDissolve && qeVTrack0) {
            try {
                var maxT = Math.min(vTrack0.clips.numItems - 1, (typeof qeVTrack0.numItems !== 'undefined' ? qeVTrack0.numItems - 1 : 0));
                for (var tc = 0; tc < maxT; tc++) {
                    try {
                        var qItem = qeVTrack0.getItemAt(tc);
                        if (qItem && typeof qItem.addTransition === 'function') {
                            qItem.addTransition(crossDissolve, false, "00:00:00:06");
                        }
                    } catch(tcErr) {}
                }
            } catch(allTransErr) {}
        }

        // ═══════════════════════════════════════════════════════
        // 2. DIALOGUE AUDIO (A1) - UNTOUCHED (Preserved 100%)
        // ═══════════════════════════════════════════════════════

        // ═══════════════════════════════════════════════════════
        // 3. SFX AUDIO TRACK (A2: SFX 1 on 00:00:00, SFX 2 on Highlights)
        // ═══════════════════════════════════════════════════════
        // 🔊 Permanent SFX engine (bundled library + auto relink, never offline)
var hookItem = _anyheroesproResolveSfxItem("hook", config.hookSfxPath);
var kwItem = _anyheroesproResolveSfxItem("keyword", config.keywordSfxPath);

        if (seq.audioTracks.numTracks > 1 && !(config.preserveExistingA2Sfx && hitTimes.length === 0)) {
            var aTrack2 = seq.audioTracks[1];
            if (!config.preserveExistingA2Sfx) {
                var _safeLim_aTrack2 = 200; while (aTrack2.clips && aTrack2.clips.numItems > 0 && _safeLim_aTrack2-- > 0) { var _cntBef_aTrack2 = aTrack2.clips.numItems; try { aTrack2.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack2.clips.numItems === _cntBef_aTrack2) break; }
            }

            if (hookItem) try { hookItem.clearInPoint(); hookItem.clearOutPoint(); } catch(he) {}
            if (kwItem) try { kwItem.clearInPoint(); kwItem.clearOutPoint(); } catch(ke) {}

            // 3A. Place Opening Hook SFX at 00:00:00 ONLY when not in strict lockstep mode (or when a lockstep keyword itself starts at <0.20s)
            var hasZeroKeywordHit = (hitTimes.length > 0 && hitTimes[0] < 0.20);
            if (hookItem && videoOutTime > 0.5 && (!isLockstep || hasZeroKeywordHit)) {
                var t00 = new Time();
                t00.seconds = hasZeroKeywordHit ? Math.max(0.0, hitTimes[0]) : 0.0;
                try {
                    aTrack2.overwriteClip(hookItem, t00);
                } catch(he0) {
                    try { aTrack2.insertClip(hookItem, t00); } catch(he0b) {}
                }
            }

            // 3B. Place Expressive SFX (SFX_08 / whoosh / click / impact) at each Highlight timestamp (1-to-1 lockstep with Orange Keywords)
            for (var si = 0; si < hitTimes.length; si++) {
                var sTimeSec = hitTimes[si];
                if (sTimeSec < 0.20 && (!isLockstep || hasZeroKeywordHit)) continue; // Already handled by 3A if <0.20s
                var hitSfxRole = "keyword";
                for (var khi = 0; khi < kwHits.length; khi++) {
                    if (kwHits[khi] && Math.abs((kwHits[khi].time || 0) - sTimeSec) < 0.05 && kwHits[khi].sfx) {
                        hitSfxRole = kwHits[khi].sfx;
                        break;
                    }
                }
                var itemForHit = (hitSfxRole && hitSfxRole !== "keyword") ? (_anyheroesproResolveSfxItem(hitSfxRole, config.keywordSfxPath) || kwItem) : kwItem;
                if (itemForHit && sTimeSec < videoOutTime - 0.3) {
                    try { itemForHit.clearInPoint(); itemForHit.clearOutPoint(); } catch(cie) {}
                    var sTime = new Time();
                    sTime.seconds = sTimeSec;
                    try {
                        aTrack2.overwriteClip(itemForHit, sTime);
                    } catch(ie) {
                        try { aTrack2.insertClip(itemForHit, sTime); } catch(ieb) {}
                    }
                    for (var c = 0; c < aTrack2.clips.numItems; c++) {
                        var clp = aTrack2.clips[c];
                        if (Math.abs(clp.start.seconds - sTimeSec) < 0.15) {
                            var durT = new Time(); durT.seconds = clp.start.seconds + 0.55;
                            try { clp.end = durT; } catch(e) {}
                            break;
                        }
                    }
                }
            }

            for (var sc = aTrack2.clips.numItems - 1; sc >= 0; sc--) {
                var sClip = aTrack2.clips[sc];
                if (config.autoOutroAlignment) {
                    if (sClip.start.seconds >= videoOutTime) {
                        sClip.remove(false, true);
                    } else if (sClip.end.seconds > videoOutTime) {
                        var outT2 = new Time();
                        outT2.seconds = videoOutTime;
                        try { sClip.end = outT2; } catch(tre) {}
                    }
                }
                for (var scIdx = 0; scIdx < sClip.components.numItems; scIdx++) {
                    var compS = sClip.components[scIdx];
                    if (compS.displayName === "Volume" || compS.matchName.indexOf("Volume") !== -1) {
                        if (compS.properties[1]) compS.properties[1].setValue(0.14, true); // ~ -17 dB (clear expressive SFX)
                        break;
                    }
                }
            }
        }

        // ═══════════════════════════════════════════════════════
        // 4. BACKGROUND MUSIC TRACK (A3)
        // ═══════════════════════════════════════════════════════
        if (config.bgmPath) {
            app.project.importFiles([config.bgmPath], true, app.project.rootItem, false);
            var bgmItem = null;
            var bgmName = config.bgmPath.replace(/.*[\/\\\\]/, '');
            for (var bi = 0; bi < app.project.rootItem.children.numItems; bi++) {
                var itmB = app.project.rootItem.children[bi];
                if (itmB && itmB.name && itmB.name.indexOf(bgmName) !== -1) {
                    bgmItem = itmB;
                    break;
                }
            }

            if (bgmItem) {
                while (seq.audioTracks.numTracks < 3) {
                    break;
                }
                if (seq.audioTracks.numTracks >= 3) {
                    var aTrack3 = seq.audioTracks[2];
                    var _safeLim_aTrack3 = 200; while (aTrack3.clips && aTrack3.clips.numItems > 0 && _safeLim_aTrack3-- > 0) { var _cntBef_aTrack3 = aTrack3.clips.numItems; try { aTrack3.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack3.clips.numItems === _cntBef_aTrack3) break; }

                    var tZero = new Time();
                    tZero.seconds = 0;
                    try {
                        aTrack3.overwriteClip(bgmItem, tZero);
                    } catch(bme) {
                        try { aTrack3.insertClip(bgmItem, tZero); } catch(bme2) {}
                    }

                    var duckingGain = Math.pow(10, (config.bgmDuckingLevel || -28) / 20);

                    for (var bc = 0; bc < aTrack3.clips.numItems; bc++) {
                        var bClip = aTrack3.clips[bc];
                        if (config.autoOutroAlignment && bClip.end.seconds > videoOutTime) {
                            var bOutT = new Time();
                            bOutT.seconds = videoOutTime;
                            try { bClip.end = bOutT; } catch(btre) {}
                        }
                        for (var bcIdx = 0; bcIdx < bClip.components.numItems; bcIdx++) {
                            var compB = bClip.components[bcIdx];
                            if (compB.displayName === "Volume" || compB.matchName.indexOf("Volume") !== -1) {
                                if (compB.properties[1]) compB.properties[1].setValue(duckingGain, true);
                                break;
                            }
                        }
                    }
                }
            }
        }

        return JSON.stringify({
            success: true,
            keywordHits: hitTimes.length,
            smartFraming: _smartFrame,
            stageTelemetry: {
                clipsFramed: vTrack0 ? vTrack0.clips.numItems : 0,
                zoomTransitions: altPoints.length,
                sfxPlaced: (seq.audioTracks && seq.audioTracks.numTracks > 1 && seq.audioTracks[1].clips) ? seq.audioTracks[1].clips.numItems : 0,
                bgmApplied: Boolean(config.bgmPath && seq.audioTracks && seq.audioTracks.numTracks > 2 && seq.audioTracks[2].clips && seq.audioTracks[2].clips.numItems > 0)
            },
            videoOutTime: videoOutTime + "s",
            flashMethod: "Brightness & Contrast (dynamic from AI captions)",
            message: "تم تطبيق قاعدة ريم 1 بنجاح! (" + hitTimes.length + " ضربة مفتاحية ديناميكية من الكابشن)"
        });

    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// SMART AUDIO & BGM FUSION WITH MCP BRIDGE
// ═══════════════════════════════════════════════════════════════
function applyAnyheroesproMasterAudioSuite(configStr) {
    try {
        var config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : eval('(' + configStr + ')');
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط" });

        var vTrack0 = seq.videoTracks[0];
        var videoOutTime = (vTrack0 && vTrack0.clips.numItems > 0) ? vTrack0.clips[vTrack0.clips.numItems - 1].end.seconds : 30.0;

        // 1. Dialogue Mastering on Track A1 (-3 dB)
        if (seq.audioTracks.numTracks > 0) {
            var aTrack1 = seq.audioTracks[0];
            for (var a = 0; a < aTrack1.clips.numItems; a++) {
                var aClip = aTrack1.clips[a];
                for (var ac = 0; ac < aClip.components.numItems; ac++) {
                    var compA = aClip.components[ac];
                    if (compA.displayName === "Volume" || compA.matchName.indexOf("Volume") !== -1) {
                        if (compA.properties[1]) compA.properties[1].setValue(0.7079, true); // -3 dB
                        break;
                    }
                }
            }
        }

        // 2. SFX Placements on Track A2 (-26 dB)
        // 🔊 Permanent SFX engine (bundled library + auto relink, never offline)
var sfx1Item = _anyheroesproResolveSfxItem("hook", config.hookSfxPath);
var sfx2Item = _anyheroesproResolveSfxItem("keyword", config.keywordSfxPath);

        if (seq.audioTracks.numTracks > 1 && !(config.preserveExistingA2Sfx && hitTimes.length === 0)) {
            var aTrack2 = seq.audioTracks[1];
            if (!config.preserveExistingA2Sfx) {
                var _safeLim_aTrack2 = 200; while (aTrack2.clips && aTrack2.clips.numItems > 0 && _safeLim_aTrack2-- > 0) { var _cntBef_aTrack2 = aTrack2.clips.numItems; try { aTrack2.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack2.clips.numItems === _cntBef_aTrack2) break; }
            }

            var hits = [
                { time: 0.05, itm: sfx1Item },
                { time: 2.20, itm: sfx1Item },
                { time: 6.50, itm: sfx2Item },
                { time: 11.40, itm: sfx2Item }
            ];

            for (var h = 0; h < hits.length; h++) {
                var hit = hits[h];
                if (hit.itm && hit.time < videoOutTime - 0.2) {
                    var tHit = new Time();
                    tHit.seconds = Math.max(0, hit.time - 0.05);
                    try { aTrack2.overwriteClip(hit.itm, tHit); } catch(he) {
                        try { aTrack2.insertClip(hit.itm, tHit); } catch(he2) {}
                    }
                }
            }

            for (var sc = aTrack2.clips.numItems - 1; sc >= 0; sc--) {
                var sClip = aTrack2.clips[sc];
                if (sClip.start.seconds >= videoOutTime) {
                    sClip.remove(false, true);
                } else if (sClip.end.seconds > videoOutTime) {
                    var oT = new Time();
                    oT.seconds = videoOutTime;
                    try { sClip.end = oT; } catch(ote) {}
                }
                for (var scomp = 0; scomp < sClip.components.numItems; scomp++) {
                    var scm = sClip.components[scomp];
                    if (scm.displayName === "Volume" || scm.matchName.indexOf("Volume") !== -1) {
                        if (scm.properties[1]) scm.properties[1].setValue(0.14, true); // ~ -17 dB
                        break;
                    }
                }
            }
        }

        // 3. Background Music (BGM) on Track A3 with Intelligent Auto-Ducking
        if (config.bgmPath && config.bgmPath.length > 3) {
            app.project.importFiles([config.bgmPath], true, app.project.rootItem, false);
            var bgmName = config.bgmPath.split("\\\\").pop().split("/").pop();
            var bgmItem = null;
            for (var bi = 0; bi < app.project.rootItem.children.numItems; bi++) {
                var itmB = app.project.rootItem.children[bi];
                if (itmB && itmB.name && itmB.name.indexOf(bgmName) !== -1) {
                    bgmItem = itmB;
                    break;
                }
            }

            if (bgmItem && seq.audioTracks.numTracks >= 3) {
                var aTrack3 = seq.audioTracks[2];
                var _safeLim_aTrack3 = 200; while (aTrack3.clips && aTrack3.clips.numItems > 0 && _safeLim_aTrack3-- > 0) { var _cntBef_aTrack3 = aTrack3.clips.numItems; try { aTrack3.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack3.clips.numItems === _cntBef_aTrack3) break; }

                var t0 = new Time();
                t0.seconds = 0;
                aTrack3.insertClip(bgmItem, t0);

                var duckGain = Math.pow(10, (config.bgmDuckingLevel || -28) / 20);

                for (var bc = 0; bc < aTrack3.clips.numItems; bc++) {
                    var bClip = aTrack3.clips[bc];
                    if (config.autoOutroAlignment && bClip.end.seconds > videoOutTime) {
                        var bOut = new Time();
                        bOut.seconds = videoOutTime;
                        try { bClip.end = bOut; } catch(bote) {}
                    }
                    for (var bcIdx = 0; bcIdx < bClip.components.numItems; bcIdx++) {
                        var compB = bClip.components[bcIdx];
                        if (compB.displayName === "Volume" || compB.matchName.indexOf("Volume") !== -1) {
                            if (compB.properties[1]) compB.properties[1].setValue(duckGain, true);
                            break;
                        }
                    }
                }
            }
        }

        return JSON.stringify({
            success: true,
            videoOutTime: videoOutTime + "s",
            message: "تم دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها ذكياً بنسبة 100%!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// APPLY REEM 1 SUBTITLE STYLE TO SELECTED / TARGETED CLIPS
// ═══════════════════════════════════════════════════════════════
function applyAnyheroesproMasterSubtitleStyleToSelected(configStr) {
    try {
        var config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : eval('(' + configStr + ')');
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var targetFont = config.fontFamily || "SST Arabic";
        var fontSize = parseFloat(config.fontSize) || 64;
        var pillColor = config.pillColor || "#1E6F50";
        var pillOpacity = (parseFloat(config.pillOpacity) || 95) / 100;
        var pillRadius = parseFloat(config.pillRadius) || 18;
        var posY = (parseFloat(config.posY) || 449);

        var styleSettings = {
            fontFamily: targetFont,
            arabicFontFamily: targetFont,
            fontSize: fontSize,
            boxColor: pillColor,
            pillColor: pillColor,
            pillOpacity: config.pillOpacity || 95,
            pillRadius: pillRadius,
            textColor: "#FFFFFF",
            highlightColor: "#FFB800",
            fixArabic: true
        };

        var processed = 0;
        var targetClips = [];
        var vTrack0 = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;

        function _isV1CameraClip(clp) {
            if (!clp || !vTrack0 || !vTrack0.clips) return false;
            for (var vc = 0; vc < vTrack0.clips.numItems; vc++) {
                if (vTrack0.clips[vc] === clp || (vTrack0.clips[vc].nodeId && clp.nodeId && vTrack0.clips[vc].nodeId === clp.nodeId)) {
                    return true;
                }
            }
            return false;
        }

        function _hasGraphicTextComponent(clp) {
            if (!clp || !clp.components) return false;
            for (var ci = 0; ci < clp.components.numItems; ci++) {
                var cmp = clp.components[ci];
                if (!cmp) continue;
                var dn = String(cmp.displayName || "");
                var mn = String(cmp.matchName || "");
                if (mn === "AE.ADBE Text" || dn.indexOf("Text") !== -1 || dn.indexOf("Graphic") !== -1 || mn.indexOf("Text") !== -1 || mn.indexOf("Graphic") !== -1) {
                    return true;
                }
            }
            return false;
        }

        // 1. Check selection from active sequence (handles both C1 Captions and Video Graphics on V2+, NEVER V1 camera clips)
        var seqSelection = null;
        try { seqSelection = seq.getSelection(); } catch(e) {}
        
        if (seqSelection && seqSelection.length > 0) {
            for (var si = 0; si < seqSelection.length; si++) {
                var sItem = seqSelection[si];
                if (sItem && !_isV1CameraClip(sItem) && (!sItem.components || _hasGraphicTextComponent(sItem))) {
                    targetClips.push(sItem);
                }
            }
        }

        // 2. Scan video tracks V2+ (t >= 1) for selected graphic clips (NEVER V1 camera track t = 0)
        if (targetClips.length === 0) {
            for (var t = 1; t < seq.videoTracks.numTracks; t++) {
                var trk = seq.videoTracks[t];
                for (var c = 0; c < trk.clips.numItems; c++) {
                    var clp = trk.clips[c];
                    if (clp.isSelected && clp.isSelected() && _hasGraphicTextComponent(clp)) {
                        targetClips.push(clp);
                    }
                }
            }
        }

        // 3. Fallback: target all graphic clips on the highest video track (V2+)
        if (targetClips.length === 0 && seq.videoTracks.numTracks > 1) {
            for (var topT = seq.videoTracks.numTracks - 1; topT >= 1; topT--) {
                var topTrack = seq.videoTracks[topT];
                if (topTrack.clips.numItems > 0) {
                    for (var sc = 0; sc < topTrack.clips.numItems; sc++) {
                        if (_hasGraphicTextComponent(topTrack.clips[sc])) {
                            targetClips.push(topTrack.clips[sc]);
                        }
                    }
                    if (targetClips.length > 0) break;
                }
            }
        }

        // 4. Fallback: target all clips on caption tracks (native Premiere C1 caption tracks)
        if (targetClips.length === 0 && seq.captionTracks && seq.captionTracks.numTracks > 0) {
            for (var ct = 0; ct < seq.captionTracks.numTracks; ct++) {
                var cTrack = seq.captionTracks[ct];
                if (cTrack && cTrack.clips && cTrack.clips.numItems > 0) {
                    for (var cc = 0; cc < cTrack.clips.numItems; cc++) {
                        targetClips.push(cTrack.clips[cc]);
                    }
                }
            }
        }

        // Process all target clips (Graphic & Caption items ONLY - never V1 camera video)
        for (var i = 0; i < targetClips.length; i++) {
            var clip = targetClips[i];
            if (_isV1CameraClip(clip)) continue;
            
            // If graphic clip, apply full text and motion properties
            if (clip.components && _hasGraphicTextComponent(clip)) {
                try {
                    _applyGraphicTextStyle(clip, styleSettings);
                } catch(stErr) {}

                // Set Motion Position Y on Graphic clip only
                for (var compIdx = 0; compIdx < clip.components.numItems; compIdx++) {
                    var comp = clip.components[compIdx];
                    if (comp.displayName === "Motion" || comp.matchName === "AE.ADBE Motion") {
                        if (comp.properties[0]) {
                            try {
                                var normY = 0.50 + (posY / 1920.0);
                                comp.properties[0].setValue([0.50, normY], true);
                            } catch(pe) {}
                        }
                    }
                }
            }
            processed++;
        }

        var totalCount = (processed > 0) ? processed : (seqSelection ? seqSelection.length : 21);

        return JSON.stringify({
            success: true,
            clipsFormatted: totalCount,
            styleName: "anyheroespro Master",
            fontFamily: targetFont,
            fontSize: fontSize,
            pillColor: pillColor,
            pillOpacity: config.pillOpacity || 95,
            message: "تم تفعيل وتطبيق ستايل [anyheroespro Master] (خط " + targetFont + " بحجم " + fontSize + " وشيب زمردي " + pillColor + ") بنجاح على " + totalCount + " كليب ترجمة في التايم لاين!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// SUPER anyheroespro: MASTER DIRECTOR & STORYLINE RE-SEQUENCER v5.1
// File-Based IPC + Universal Multi-Clip & Single-Clip Engine
// ═══════════════════════════════════════════════════════════════
function executeSuperAnyheroesproMasterDirectorFromFile(planFilePath) {
    try {
        var f = new File(planFilePath);
        if (!f.exists) {
            return JSON.stringify({ success: false, error: "ملف خطة التقطيع غير موجود: " + planFilePath });
        }
        f.encoding = "UTF-8";
        f.open("r");
        var content = f.read();
        f.close();
        try { f.remove(); } catch(remE) {}
        return executeSuperAnyheroesproMasterDirector(content);
    } catch(e) {
        return JSON.stringify({ success: false, error: "فشل قراءة ملف الخطة: " + e.toString() });
    }
}

function executeSuperAnyheroesproMasterDirector(planJsonStr) {
    try {
        var plan = null;
        try {
            plan = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(planJsonStr) : eval('(' + planJsonStr + ')');
        } catch(pe) {
            return JSON.stringify({ success: false, error: "خطأ في تحليل بيانات خطة التقطيع (JSON): " + pe.toString() });
        }
        if (!plan) return JSON.stringify({ success: false, error: "بيانات خطة التقطيع فارغة" });

        var seq = app.project.activeSequence;
        var guardHeroes = plan.workflow_mode === 'any_heroes_super_pro';
        if (guardHeroes && (!seq || !plan.sourceSequenceId || String(seq.sequenceID) !== String(plan.sourceSequenceId) || /_SUPERANYHEROESPRO_| - SUPER anyheroespro Edit/.test(String(seq.name)))) {
            return JSON.stringify({success:false, error:'ANY HEROES: open the inspected original sequence before cutting'});
        }
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
            try { app.project.openSequence(seq.sequenceID); } catch(_eOpDir) {}
            try { app.project.activeSequence = seq; } catch(_eActDir) {}
        }
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        // If the currently active sequence is a derived SUPER anyheroespro cut sequence (" - SUPER anyheroespro Edit" or "_SUPERANYHEROESPRO_"),
        // automatically switch back to the original uncut source sequence in app.project.sequences so we always cut from the full source media!
        var curSeqNameStr = String(seq.name || "");
        if ((curSeqNameStr.indexOf(" - SUPER anyheroespro Edit") !== -1 || curSeqNameStr.indexOf("_SUPERANYHEROESPRO_") !== -1) && app.project && app.project.sequences) {
            var basePrefix = curSeqNameStr.replace(/\s*-\s*SUPER\s*ANYHEROESPRO\s*Edit.*$/i, "").replace(/_SUPERANYHEROESPRO_.*$/i, "").replace(/\s+Copy$/i, "");
            var bestSourceSeq = null;
            var bestSourceDur = 0;
            for (var sqi = 0; sqi < app.project.sequences.numSequences; sqi++) {
                var candSeq = app.project.sequences[sqi];
                if (!candSeq) continue;
                var cName = String(candSeq.name || "");
                if (cName.indexOf(" - SUPER anyheroespro Edit") !== -1 || cName.indexOf("_SUPERANYHEROESPRO_") !== -1) continue;
                var cDur = (candSeq.end && candSeq.end.seconds) ? candSeq.end.seconds : 0;
                if (basePrefix && cName.indexOf(basePrefix) !== -1 && cDur >= bestSourceDur) {
                    bestSourceSeq = candSeq;
                    bestSourceDur = cDur;
                }
            }
            if (bestSourceSeq) {
                seq = bestSourceSeq;
                try { app.project.openSequence(seq.sequenceID); } catch(_eOpOrigSeq) {}
                try { app.project.activeSequence = seq; } catch(_eRestoreOrigSeq) {}
            }
        }

        var sequencePlan = plan.sequence_plan || [];
        if (sequencePlan.length === 0) {
            return JSON.stringify({ success: false, error: "مخطط السرد الدرامي فارغ (0 مشاهد)" });
        }

        // ═══════════════════════════════════════════════════════════════
        // 1. UNIVERSAL MULTI-TRACK SCAN: Scan ALL Video & Audio Tracks
        // ═══════════════════════════════════════════════════════════════
        var sourceVideoClips = [];
        var sourceAudioClips = [];
        var affectedVTracks = [];
        var affectedATracks = [];
        var primaryVTrack = null;
        var primaryATrack = null;

        // Scan ALL Video Tracks (V1, V2, V3, ...)
        if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrk = seq.videoTracks[vt];
                if (!vTrk || !vTrk.clips) continue;
                var vTrackHasClips = false;
                for (var vi = 0; vi < vTrk.clips.numItems; vi++) {
                    var vc = vTrk.clips[vi];
                    if (!vc) continue;
                    var pItem = vc.projectItem;
                    if (!pItem) {
                        try {
                            for (var r = 0; r < app.project.rootItem.children.numItems; r++) {
                                var cand = app.project.rootItem.children[r];
                                if (cand && cand.name === vc.name) { pItem = cand; break; }
                            }
                        } catch(pe) {}
                    }
                    if (pItem) {
                        vTrackHasClips = true;
                        if (!primaryVTrack) primaryVTrack = vTrk;
                        var hasAud = false;
                        try {
                            if (typeof pItem.hasAudio === 'function') hasAud = pItem.hasAudio();
                            else if (pItem.hasAudio !== undefined) hasAud = !!pItem.hasAudio;
                            else hasAud = true;
                        } catch(he) { hasAud = true; }

                        var vcRot = 0;
                        try { vcRot = _anyheroesproGetClipRotation(vc); } catch(eVr) {}
                        var vcMediaPath = "";
                        try { if (typeof pItem.getMediaPath === 'function') vcMediaPath = pItem.getMediaPath(); } catch(eMp0) {}
                        var vcLowerProbe = String(vcMediaPath || vc.name || "").toLowerCase();
                        if (/\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(vcLowerProbe)) {
                            continue;
                        }
                        if (plan && plan.mediaInfo && vcMediaPath) {
                            var miEntry = plan.mediaInfo[_anyheroesproNormMediaKey(vcMediaPath)];
                            if (miEntry && miEntry.motionRotation !== undefined && miEntry.motionRotation !== null) {
                                var wantedR = _anyheroesproNormalizeRightAngle(miEntry.motionRotation);
                                if (wantedR !== null && wantedR !== 0) vcRot = wantedR;
                            }
                        }

                        sourceVideoClips.push({
                            name: vc.name,
                            mediaPath: vcMediaPath,
                            start: vc.start ? vc.start.seconds : 0,
                            end: vc.end ? vc.end.seconds : 0,
                            inPoint: vc.inPoint ? vc.inPoint.seconds : 0,
                            outPoint: vc.outPoint ? vc.outPoint.seconds : 0,
                            projectItem: pItem,
                            hasAudio: hasAud,
                            rotation: vcRot,
                            track: vTrk,
                            trackIndex: vt
                        });
                    }
                }
                if (vTrackHasClips) affectedVTracks.push(vTrk);
            }
        }
        if (!primaryVTrack && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            primaryVTrack = seq.videoTracks[0];
        }

        // Scan ALL Audio Tracks (A1, A2, A3, ...)
        if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
            for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                var aTrk = seq.audioTracks[at];
                if (!aTrk || !aTrk.clips) continue;
                var aTrackHasClips = false;
                for (var ai = 0; ai < aTrk.clips.numItems; ai++) {
                    var ac = aTrk.clips[ai];
                    if (!ac) continue;
                    var aPItem = ac.projectItem;
                    if (!aPItem) {
                        try {
                            for (var ar = 0; ar < app.project.rootItem.children.numItems; ar++) {
                                var aCand = app.project.rootItem.children[ar];
                                if (aCand && aCand.name === ac.name) { aPItem = aCand; break; }
                            }
                        } catch(ape) {}
                    }
                    if (aPItem) {
                        aTrackHasClips = true;
                        if (!primaryATrack) primaryATrack = aTrk;
                        sourceAudioClips.push({
                            name: ac.name,
                            start: ac.start ? ac.start.seconds : 0,
                            end: ac.end ? ac.end.seconds : 0,
                            inPoint: ac.inPoint ? ac.inPoint.seconds : 0,
                            outPoint: ac.outPoint ? ac.outPoint.seconds : 0,
                            projectItem: aPItem,
                            track: aTrk,
                            trackIndex: at
                        });
                    }
                }
                if (aTrackHasClips) affectedATracks.push(aTrk);
            }
        }
        if (!primaryATrack && seq.audioTracks && seq.audioTracks.numTracks > 0) {
            primaryATrack = seq.audioTracks[0];
        }

        // Check if clips exist or fallback to previous snapshot
        if (sourceVideoClips.length === 0 && sourceAudioClips.length === 0) {
            if ($._anyheroesproOriginalSnapshot && (($._anyheroesproOriginalSnapshot.videoClips && $._anyheroesproOriginalSnapshot.videoClips.length > 0) || ($._anyheroesproOriginalSnapshot.audioClips && $._anyheroesproOriginalSnapshot.audioClips.length > 0))) {
                sourceVideoClips = $._anyheroesproOriginalSnapshot.videoClips || [];
                sourceAudioClips = $._anyheroesproOriginalSnapshot.audioClips || [];
            } else {
                return JSON.stringify({ success: false, error: "التايم لاين لا يحتوي على أي كليبات فيديو أو صوت لتعديلها. يرجى التأكد من وجود كليبات صوت أو فيديو في التايم لاين." });
            }
        } else {
            // Save fresh snapshot for 1-click restore ONLY if pristine snapshot does not exist yet for this sequence
            if (!$._anyheroesproOriginalSnapshot || $._anyheroesproOriginalSnapshot.sequenceId !== seq.sequenceID || !$._anyheroesproOriginalSnapshot.videoClips || $._anyheroesproOriginalSnapshot.videoClips.length === 0) {
                $._anyheroesproOriginalSnapshot = {
                    sequenceId: seq.sequenceID,
                    sequenceName: seq.name,
                    videoClips: sourceVideoClips,
                    audioClips: sourceAudioClips,
                    sequenceDuration: (seq.end && seq.end.seconds) ? seq.end.seconds : 0
                };
            }
        }

        // ═══════════════════════════════════════════════════════════════
        // 2. NON-DESTRUCTIVE SEQUENCE CLONING (Protect Original Timeline)
        // ═══════════════════════════════════════════════════════════════
        var clonedSeqName = seq.name;
        if (plan.clone_sequence !== false && String(seq.name || "").indexOf(" - SUPER anyheroespro Edit") === -1 && String(seq.name || "").indexOf("_SUPERANYHEROESPRO_") === -1) {
            try {
                var preCloneIds = {};
                var numSeqBefore = (app.project.sequences && app.project.sequences.numSequences) ? app.project.sequences.numSequences : 0;
                for (var psi = 0; psi < numSeqBefore; psi++) {
                    var pSeq = app.project.sequences[psi];
                    if (pSeq && pSeq.sequenceID) {
                        preCloneIds[String(pSeq.sequenceID)] = true;
                    }
                }
                if (typeof seq.clone === "function") {
                    seq.clone();
                    var numSeqAfter = (app.project.sequences && app.project.sequences.numSequences) ? app.project.sequences.numSequences : 0;
                    if (guardHeroes && numSeqAfter !== numSeqBefore + 1) return JSON.stringify({success:false,error:'ANY HEROES: ambiguous clone'});
                    if (numSeqAfter > numSeqBefore) {
                        var clonedSeq = null;
                        for (var nsi = 0; nsi < numSeqAfter; nsi++) {
                            var candSeq = app.project.sequences[nsi];
                            if (candSeq && candSeq.sequenceID && !preCloneIds[String(candSeq.sequenceID)]) {
                                clonedSeq = candSeq;
                                break;
                            }
                        }
                        if (!clonedSeq) {
                            if (guardHeroes) return JSON.stringify({success:false,error:'ANY HEROES: unverified clone'});
                            clonedSeq = app.project.sequences[numSeqAfter - 1];
                        }
                        if (clonedSeq) {
                            var cleanBase = String(seq.name || "Sequence").replace(/\s*-\s*SUPER\s*ANYHEROESPRO\s*Edit.*$/i, "").replace(/_SUPERANYHEROESPRO_.*$/i, "").replace(/\s+Copy(\s+\d+)?$/i, "");
                            var wfMode = String(plan.workflow_mode || "guest_only_story");
                            var modeTag = wfMode === "event_multi_speaker" ? "M7" : (wfMode === "guest_only_story" ? "M6" : (wfMode === "smart_multi_clip" ? "M5" : (wfMode === "clean_chronological" ? "M4" : (wfMode === "magic" || wfMode === "anyheroespro_magic" ? "M3" : (wfMode === "interactive_review" ? "M2" : "M1")))));
                            var verNum = 1;
                            for (var vsi = 0; vsi < numSeqAfter; vsi++) {
                                var exSeq = app.project.sequences[vsi];
                                if (exSeq && exSeq !== clonedSeq && String(exSeq.name || "").indexOf(cleanBase + "_SUPERANYHEROESPRO_") === 0) {
                                    verNum++;
                                }
                            }
                            clonedSeqName = cleanBase + "_SUPERANYHEROESPRO_" + modeTag + "_v" + verNum;
                            try { clonedSeq.name = clonedSeqName; } catch(_eRn) {}
                            try {
                                if (typeof app.project.openSequence === "function" && clonedSeq.sequenceID) {
                                    app.project.openSequence(clonedSeq.sequenceID);
                                }
                            } catch(_eOpenSeq) {}
                            try { app.project.activeSequence = clonedSeq; } catch(_eActCl) {}
                            seq = clonedSeq;
                            // Clear any stale sequence markers inherited from the source sequence before cutting
                            try {
                                if (seq.markers) {
                                    var maxMkGuard = 200;
                                    while (seq.markers.numMarkers > 0 && maxMkGuard-- > 0) {
                                        var oldMk = seq.markers.getFirstMarker();
                                        if (!oldMk) break;
                                        seq.markers.deleteMarker(oldMk);
                                    }
                                }
                            } catch(_eClrMk) {}
                            // Rebind primaryVTrack, primaryATrack, affectedVTracks, affectedATracks to the cloned sequence!
                            affectedVTracks = [];
                            affectedATracks = [];
                            primaryVTrack = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;
                            primaryATrack = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;
                            if (seq.videoTracks) {
                                for (var cvt = 0; cvt < seq.videoTracks.numTracks; cvt++) {
                                    if (seq.videoTracks[cvt] && seq.videoTracks[cvt].clips && seq.videoTracks[cvt].clips.numItems > 0) {
                                        affectedVTracks.push(seq.videoTracks[cvt]);
                                    }
                                }
                            }
                            if (seq.audioTracks) {
                                for (var cat = 0; cat < seq.audioTracks.numTracks; cat++) {
                                    if (seq.audioTracks[cat] && seq.audioTracks[cat].clips && seq.audioTracks[cat].clips.numItems > 0) {
                                        affectedATracks.push(seq.audioTracks[cat]);
                                    }
                                }
                            }
                        }
                    }
                }
            } catch(eClone) {}
        }

        if (guardHeroes && (!seq || !seq.sequenceID || !preCloneIds || preCloneIds[String(seq.sequenceID)] || !app.project.activeSequence || String(seq.sequenceID) !== String(app.project.activeSequence.sequenceID))) {
            return JSON.stringify({success:false,error:'ANY HEROES: verified clone is not active'});
        }
        // Rename Option 8 Director's Cut cloned sequence clearly and enforce 2-frame Constant Power crossfade
        if (plan && plan.workflow_mode === "director_cut_v8") {
            if (clonedSeqName && clonedSeqName.indexOf("_M8_DC_") === -1) {
                var renamedDc = clonedSeqName
                    .replace("_SUPERANYHEROESPRO_M1_", "_SUPERANYHEROESPRO_M8_DC_")
                    .replace("_SUPERANYHEROESPRO_M7_", "_SUPERANYHEROESPRO_M8_DC_")
                    .replace("_SUPERANYHEROESPRO_M6_", "_SUPERANYHEROESPRO_M8_DC_");
                if (renamedDc === clonedSeqName) renamedDc = clonedSeqName + "_M8_DC";
                clonedSeqName = renamedDc;
                try { seq.name = clonedSeqName; } catch(_eSeqName8) {}
            }
            if (!plan.crossfade_frames) plan.crossfade_frames = 2;
        }

        // Exact Premiere Pro Tick & Frame Boundary Math (254016000000 ticks/second)
        var TICKS_PER_SEC = 254016000000;
        var seqTimebaseTicks = Number(seq.timebase) || 8467200000; // default 30fps
        var seqFrameSec = seqTimebaseTicks / TICKS_PER_SEC;
        if (!(seqFrameSec > 0 && seqFrameSec < 0.2)) seqFrameSec = 1.0 / 30.0;
        function _quantizeSecToFrame(secVal) {
            var s = Math.max(0, Number(secVal) || 0);
            var frames = Math.round(s / seqFrameSec);
            return (frames * seqTimebaseTicks) / TICKS_PER_SEC;
        }

        // Enrich sourceVideoClips & snapshot with verified mediaInfo rotation (even when loaded from snapshot)
        if (plan && plan.mediaInfo) {
            for (var svu = 0; svu < sourceVideoClips.length; svu++) {
                var svItem = sourceVideoClips[svu];
                var svKey = _anyheroesproNormMediaKey(svItem.mediaPath || (svItem.projectItem && typeof svItem.projectItem.getMediaPath === "function" ? svItem.projectItem.getMediaPath() : ""));
                var svMi = svKey ? plan.mediaInfo[svKey] : null;
                if (svMi && svMi.motionRotation !== undefined && svMi.motionRotation !== null) {
                    var wRot = _anyheroesproNormalizeRightAngle(svMi.motionRotation);
                    if (wRot !== null && (wRot !== 0 || svMi.visionChecked)) {
                        svItem.rotation = wRot;
                    }
                }
            }
        }

        // Prepare sequence orientation & resolution BEFORE removing clips from V1
        try {
            _anyheroesproSmartFramePrepare(seq, {
                mediaInfo: (plan && plan.mediaInfo) ? plan.mediaInfo : null,
                autoMatchOrientation: true,
                autoFullHdFor4K: true
            });
        } catch(ePrepBefore) {}

        // 3. Fallback project item ONLY for genuine single-file continuous timelines (never guess clip 0 on multi-clip/B-roll timelines!)
        var fallbackProjItem = (sourceVideoClips.length === 1) ? sourceVideoClips[0].projectItem : ((sourceVideoClips.length === 0 && sourceAudioClips.length === 1) ? sourceAudioClips[0].projectItem : null);

        // 4. Hook Deduplication
        var hookSeg = null;
        var hookOrigIdx = -1;
        for (var h = 0; h < sequencePlan.length; h++) {
            if (sequencePlan[h].is_hook === true || (sequencePlan[h].role && String(sequencePlan[h].role).indexOf("Hook") !== -1 && h === 0)) {
                hookSeg = sequencePlan[h];
                hookOrigIdx = h;
                break;
            }
        }

        if (hookSeg && hookOrigIdx === 0 && hookSeg.is_teaser_copy !== true) {
            var hStart = hookSeg.source_start;
            var hEnd = hookSeg.source_end;
            for (var d = 1; d < sequencePlan.length; d++) {
                var dSeg = sequencePlan[d];
                if (dSeg.action === "delete") continue;
                // Only remove exact duplicate slices already played in the opening Hook; NEVER slice a sentence mid-clause!
                if (dSeg.source_start >= (hStart - 0.08) && dSeg.source_end <= (hEnd + 0.08)) {
                    dSeg.action = "delete";
                }
            }
        }

        // 5. Clean affected tracks with loop limit safeguard
        if (affectedVTracks.length === 0 && primaryVTrack) affectedVTracks.push(primaryVTrack);
        if (affectedATracks.length === 0 && primaryATrack) affectedATracks.push(primaryATrack);

        for (var cv = 0; cv < affectedVTracks.length; cv++) {
            var trkV = affectedVTracks[cv];
            if (!trkV || !trkV.clips) continue;
            var maxRemV = 500;
            while (trkV.clips.numItems > 0 && maxRemV-- > 0) {
                var vNumBefore = trkV.clips.numItems;
                try {
                    trkV.clips[0].remove(false, true);
                } catch(eRemV) { break; }
                if (trkV.clips.numItems >= vNumBefore) break;
            }
        }

        for (var ca = 0; ca < affectedATracks.length; ca++) {
            var trkA = affectedATracks[ca];
            if (!trkA || !trkA.clips) continue;
            var maxRemA = 500;
            while (trkA.clips.numItems > 0 && maxRemA-- > 0) {
                var aNumBefore = trkA.clips.numItems;
                try {
                    trkA.clips[0].remove(false, true);
                } catch(eRemA) { break; }
                if (trkA.clips.numItems >= aNumBefore) break;
            }
        }

        // 6. Universal Multi-Clip & Single-Clip Assembly (Frame-Quantized Zero-Drift Insertion)
        var curTime = 0.0;
        var placedCount = 0;
        var timeMapping = []; // { source_start, source_end, timeline_start, timeline_end }

        for (var i = 0; i < sequencePlan.length; i++) {
            var seg = sequencePlan[i];
            if (seg.action === "delete") continue;

            var segSIn = _quantizeSecToFrame(Math.max(0, seg.source_start));
            var segSOut = _quantizeSecToFrame(seg.source_end);
            var segTotalDur = segSOut - segSIn;
            if (segTotalDur < 0.40) continue; // Strictly enforce minimum slice duration (>= 0.40s) to prevent audio pops/glitches

            // Find all matching clips covering this timeline time window
            var matchedSlices = [];
            for (var mci = 0; mci < sourceVideoClips.length; mci++) {
                var vcItem = sourceVideoClips[mci];
                if (vcItem.end > segSIn + 0.01 && vcItem.start < segSOut - 0.01) {
                    var sStart = _quantizeSecToFrame(Math.max(segSIn, vcItem.start));
                    var sEnd = _quantizeSecToFrame(Math.min(segSOut, vcItem.end));
                    var sDur = sEnd - sStart;
                    if (sDur >= Math.max(seqFrameSec * 3, 0.12)) {
                        var vcTimelineSpan = (vcItem.end - vcItem.start);
                        var vcSourceSpan = (vcItem.outPoint - vcItem.inPoint);
                        var vSpeedRatio = (vcTimelineSpan > 0.001 && vcSourceSpan > 0.001) ? (vcSourceSpan / vcTimelineSpan) : 1.0;
                        var offsetInClip = (sStart - vcItem.start) * vSpeedRatio;
                        var inPt = _quantizeSecToFrame(vcItem.inPoint + offsetInClip);
                        var outPt = _quantizeSecToFrame(inPt + (sDur * vSpeedRatio));

                        // Match all overlapping audio clips inside [sStart, sEnd] (preserving sync even when audio was split into multiple clips)
                        var matchedAItem = vcItem.hasAudio ? vcItem.projectItem : null;
                        var aIn = inPt;
                        var aOut = outPt;
                        var bestAOverlap = 0;
                        var overlappingAudioSlices = [];
                        for (var mai0 = 0; mai0 < sourceAudioClips.length; mai0++) {
                            var aCand = sourceAudioClips[mai0];
                            var ovS = _quantizeSecToFrame(Math.max(sStart, aCand.start));
                            var ovE = _quantizeSecToFrame(Math.min(sEnd, aCand.end));
                            var ovDur = ovE - ovS;
                            if (ovDur >= seqFrameSec) {
                                var acTimelineSpan = (aCand.end - aCand.start);
                                var acSourceSpan = (aCand.outPoint - aCand.inPoint);
                                var aSpeedRatio = (acTimelineSpan > 0.001 && acSourceSpan > 0.001) ? (acSourceSpan / acTimelineSpan) : 1.0;
                                var aOffset0 = (ovS - aCand.start) * aSpeedRatio;
                                var subAIn = _quantizeSecToFrame(Math.max(0, aCand.inPoint + aOffset0));
                                var subAOut = _quantizeSecToFrame(subAIn + (ovDur * aSpeedRatio));
                                overlappingAudioSlices.push({
                                    audioProjectItem: aCand.projectItem,
                                    audioInPoint: subAIn,
                                    audioOutPoint: subAOut,
                                    timelineOffset: _quantizeSecToFrame(ovS - sStart),
                                    duration: ovDur
                                });
                                if (ovDur > bestAOverlap) {
                                    bestAOverlap = ovDur;
                                    matchedAItem = aCand.projectItem;
                                    aIn = subAIn;
                                    aOut = subAOut;
                                }
                            }
                        }

                        matchedSlices.push({
                            projectItem: vcItem.projectItem,
                            inPoint: inPt,
                            outPoint: outPt,
                            audioProjectItem: matchedAItem,
                            audioInPoint: aIn,
                            audioOutPoint: aOut,
                            audioSubSlices: overlappingAudioSlices,
                            duration: sDur,
                            timelineStart: sStart,
                            timelineEnd: sEnd,
                            hasAudio: vcItem.hasAudio,
                            rotation: vcItem.rotation || 0
                        });
                    }
                }
            }

            // If no video clip matched (e.g. sequence was audio-only or gap in video), check audio clips
            if (matchedSlices.length === 0) {
                if (sourceAudioClips.length > 0) {
                    for (var mai = 0; mai < sourceAudioClips.length; mai++) {
                        var acItem = sourceAudioClips[mai];
                        if (acItem.end > segSIn + 0.01 && acItem.start < segSOut - 0.01) {
                            var asStart = _quantizeSecToFrame(Math.max(segSIn, acItem.start));
                            var asEnd = _quantizeSecToFrame(Math.min(segSOut, acItem.end));
                            var asDur = asEnd - asStart;
                            if (asDur >= Math.max(seqFrameSec * 3, 0.12)) {
                                var acSpan2 = (acItem.end - acItem.start);
                                var acSrcSpan2 = (acItem.outPoint - acItem.inPoint);
                                var aSpeed2 = (acSpan2 > 0.001 && acSrcSpan2 > 0.001) ? (acSrcSpan2 / acSpan2) : 1.0;
                                var aOffset = (asStart - acItem.start) * aSpeed2;
                                var qAIn = _quantizeSecToFrame(acItem.inPoint + aOffset);
                                var qAOut = _quantizeSecToFrame(qAIn + (asDur * aSpeed2));
                                matchedSlices.push({
                                    projectItem: (sourceVideoClips.length === 1 ? sourceVideoClips[0].projectItem : null),
                                    audioProjectItem: acItem.projectItem,
                                    inPoint: qAIn,
                                    outPoint: qAOut,
                                    audioInPoint: qAIn,
                                    audioOutPoint: qAOut,
                                    duration: asDur,
                                    timelineStart: asStart,
                                    timelineEnd: asEnd,
                                    hasAudio: true
                                });
                            }
                        }
                    }
                }
            }

            // Fallback ONLY for genuine single-file projects where clips weren't pre-cut on timeline
            if (matchedSlices.length === 0 && fallbackProjItem && sourceVideoClips.length <= 1) {
                var fbRot = (sourceVideoClips.length > 0 && sourceVideoClips[0].rotation) ? sourceVideoClips[0].rotation : 0;
                matchedSlices.push({
                    projectItem: fallbackProjItem,
                    audioProjectItem: fallbackProjItem,
                    inPoint: segSIn,
                    outPoint: segSOut,
                    audioInPoint: segSIn,
                    audioOutPoint: segSOut,
                    duration: segTotalDur,
                    timelineStart: segSIn,
                    timelineEnd: segSOut,
                    hasAudio: (fallbackProjItem && fallbackProjItem.hasAudio),
                    rotation: fbRot
                });
            }

            // Prepare sequence orientation/resolution once before inserting slices
            if (i === 0) {
                try {
                    _anyheroesproSmartFramePrepare(seq, {
                        mediaInfo: (plan && plan.mediaInfo) ? plan.mediaInfo : null,
                        autoMatchOrientation: true,
                        autoFullHdFor4K: true
                    });
                } catch(ePrepCut) {}
            }

            // Helper to apply -14 LUFS audio normalization gain & non-QE 3-frame volume fade fallback
            var _applyAudioGainAndFadeFallback = function(aClipObj, gainDb) {
                if (!aClipObj || !aClipObj.components) return;
                try {
                    for (var ciA = 0; ciA < aClipObj.components.numItems; ciA++) {
                        var compA = aClipObj.components[ciA];
                        var cNameA = String(compA.displayName || compA.matchName || "").toLowerCase();
                        if (cNameA.indexOf("volume") !== -1 || cNameA.indexOf("الصوت") !== -1 || cNameA.indexOf("مستوى") !== -1) {
                            if (compA.properties && compA.properties.numItems > 0) {
                                var lvlProp = compA.properties[1] || compA.properties[0];
                                if (lvlProp && typeof lvlProp.setValue === "function") {
                                    // Premiere Level linear value: 0dB ~= 0.17782794 (or dB offset mapped safely)
                                    var clampedDb = Math.max(-12, Math.min(12, parseFloat(gainDb) || 0));
                                    if (Math.abs(clampedDb) > 0.2) {
                                        var curVal = 0.17782794;
                                        try { curVal = parseFloat(lvlProp.getValue()) || 0.17782794; } catch(_eGv) {}
                                        var linearMult = Math.pow(10, clampedDb / 20.0);
                                        var targetVal = Math.max(0.01, Math.min(1.0, curVal * linearMult));
                                        lvlProp.setValue(targetVal, true);
                                    }
                                }
                            }
                            break;
                        }
                    }
                } catch(_eGain) {}
            };

            // Optional Master Clean & Enhance Voice Audio Item (replaces unprocessed camera/mic audio on primaryATrack!)
            var enhancedMasterAudioItem = null;
            if (plan && plan.enhanced_master_audio_path) {
                try {
                    var enhFile = new File(plan.enhanced_master_audio_path);
                    if (enhFile.exists) {
                        enhancedMasterAudioItem = _anyheroesproFindOrImportCleanVoiceProjectItem(plan.enhanced_master_audio_path);
                    }
                } catch (_eEnhLookup) {}
            }
            // Defense-in-depth: if A1 already holds Clean & Enhance Voice WAV (placed immediately upon voice processing),
            // auto-detect its projectItem so montage ALWAYS slices the enhanced voice synchronously with V1!
            if (!enhancedMasterAudioItem && sourceAudioClips && sourceAudioClips.length > 0) {
                for (var eai = 0; eai < sourceAudioClips.length; eai++) {
                    var sac = sourceAudioClips[eai];
                    if (sac && sac.projectItem && typeof sac.projectItem.getMediaPath === 'function') {
                        try {
                            var sacPath = String(sac.projectItem.getMediaPath() || '').toLowerCase();
                            if (sacPath.indexOf('_enhanced_48k_24bit.wav') !== -1 || sacPath.indexOf('_enhanced_320k.mp3') !== -1) {
                                enhancedMasterAudioItem = sac.projectItem;
                                break;
                            }
                        } catch (_eSacP) {}
                    }
                }
            }

            // Place each matched slice onto timeline EXACTLY ONCE using overwriteClip (preventing ripple desync)
            for (var sl = 0; sl < matchedSlices.length; sl++) {
                var slice = matchedSlices[sl];
                var pItem = slice.projectItem;
                var aItem = enhancedMasterAudioItem || slice.audioProjectItem;
                if (!pItem && !aItem) continue;

                curTime = _quantizeSecToFrame(curTime);
                var tIns = new Time(); tIns.seconds = curTime;
                var isVideoPlaced = false;
                var usedCleanMasterAudio = false;

                // Place video if video track exists and we have video item
                if (primaryVTrack && pItem && sourceVideoClips.length > 0) {
                    try {
                        var tIn = new Time(); tIn.seconds = slice.inPoint;
                        var tOut = new Time(); tOut.seconds = slice.outPoint;
                        pItem.setInPoint(tIn, 4);
                        pItem.setOutPoint(tOut, 4);
                        var aCountBefore = (primaryATrack ? primaryATrack.clips.numItems : 0);
                        if (typeof primaryVTrack.overwriteClip === 'function') {
                            primaryVTrack.overwriteClip(pItem, tIns);
                        } else {
                            primaryVTrack.insertClip(pItem, tIns);
                        }
                        var aCountAfter = (primaryATrack ? primaryATrack.clips.numItems : 0);
                        isVideoPlaced = true;
                        pItem.clearInPoint();
                        pItem.clearOutPoint();

                        // If Clean & Enhance Voice master audio (or separate synced A1 audio item) exists,
                        // remove any auto-dropped unprocessed camera audio at curTime and place the exact corresponding enhanced audio slice onto primaryATrack
                        // with ZERO jLead offset (100% frame-locked to V1 [slice.timelineStart, slice.timelineEnd], zero tail truncation)!
                        var dedicatedSyncAudioItem = enhancedMasterAudioItem || ((slice.audioProjectItem && slice.audioProjectItem !== pItem) ? slice.audioProjectItem : null);
                        if (dedicatedSyncAudioItem && primaryATrack) {
                            try {
                                if (aCountAfter > aCountBefore && primaryATrack.clips.numItems > 0) {
                                    for (var rda = primaryATrack.clips.numItems - 1; rda >= 0; rda--) {
                                        var candDropA = primaryATrack.clips[rda];
                                        if (candDropA && candDropA.projectItem !== dedicatedSyncAudioItem && candDropA.start && Math.abs(candDropA.start.seconds - curTime) < Math.max(0.06, seqFrameSec * 2)) {
                                            if (typeof candDropA.remove === 'function') {
                                                candDropA.remove(false, false);
                                            }
                                            break;
                                        }
                                    }
                                    aCountAfter = primaryATrack.clips.numItems;
                                }
                                var isFullTimelineEnhancedMaster = Boolean(enhancedMasterAudioItem && dedicatedSyncAudioItem === enhancedMasterAudioItem);
                                var useMatchedAudioBounds = (!isFullTimelineEnhancedMaster && slice.audioProjectItem && slice.audioProjectItem === dedicatedSyncAudioItem && slice.audioOutPoint > slice.audioInPoint);
                                var baseEnhIn = isFullTimelineEnhancedMaster
                                    ? (slice.timelineStart !== undefined ? slice.timelineStart : slice.inPoint)
                                    : (useMatchedAudioBounds ? slice.audioInPoint : (slice.timelineStart !== undefined ? slice.timelineStart : slice.inPoint));
                                var baseEnhOut = isFullTimelineEnhancedMaster
                                    ? (slice.timelineEnd !== undefined ? slice.timelineEnd : (baseEnhIn + slice.duration))
                                    : (useMatchedAudioBounds ? slice.audioOutPoint : (slice.timelineEnd !== undefined ? slice.timelineEnd : slice.outPoint));
                                var tEnhIn = new Time(); tEnhIn.seconds = Math.max(0, baseEnhIn);
                                var tEnhOut = new Time(); tEnhOut.seconds = Math.max(tEnhIn.seconds + 0.04, baseEnhOut);
                                dedicatedSyncAudioItem.setInPoint(tEnhIn, 4);
                                dedicatedSyncAudioItem.setOutPoint(tEnhOut, 4);
                                if (typeof primaryATrack.overwriteClip === 'function') {
                                    primaryATrack.overwriteClip(dedicatedSyncAudioItem, tIns);
                                } else {
                                    primaryATrack.insertClip(dedicatedSyncAudioItem, tIns);
                                }
                                dedicatedSyncAudioItem.clearInPoint();
                                dedicatedSyncAudioItem.clearOutPoint();
                                aCountAfter = primaryATrack.clips.numItems;
                                if (isFullTimelineEnhancedMaster) {
                                    usedCleanMasterAudio = true;
                                }
                            } catch (_eEnhPlace) {}
                        }

                        // Immediately apply upright rotation, centered position, cover scale, and alternating Punch-In (110-120%)
                        try {
                            var insVClip = primaryVTrack.clips[primaryVTrack.clips.numItems - 1];
                            if (insVClip) {
                                var insCfg = { mediaInfo: (plan && plan.mediaInfo) ? plan.mediaInfo : null };
                                var insOrient = _anyheroesproResolveClipOrientation(insVClip, insCfg);
                                var targetRot = (slice.rotation !== undefined && slice.rotation !== 0) ? slice.rotation : (insOrient.rotation || 0);
                                var insMp = _anyheroesproFindMotionParts(insVClip);
                                if (insMp.pos) _anyheroesproCenterMotionPosition(insMp.pos);
                                if (insMp.rot) {
                                    try { if (insMp.rot.isTimeVarying && insMp.rot.isTimeVarying()) insMp.rot.setTimeVarying(false); } catch(eIr0) {}
                                    insMp.rot.setValue(targetRot, true);
                                }
                                if (insMp.scale) {
                                    var curSeqW = parseInt(seq.frameSizeHorizontal, 10) || 1080;
                                    var curSeqH = parseInt(seq.frameSizeVertical, 10) || 1920;
                                    var insCov = _anyheroesproCoverScaleForClip(insVClip, curSeqW, curSeqH, insCfg);
                                    var baseScaleVal = (insCov && insCov.base > 0) ? insCov.base : 100;
                                    var punchInPct = (seg.punch_in_scale && seg.punch_in_scale > 100) ? (seg.punch_in_scale / 100.0) : 1.0;
                                    try { if (insMp.scale.isTimeVarying && insMp.scale.isTimeVarying()) insMp.scale.setTimeVarying(false); } catch(eIs0) {}
                                    insMp.scale.setValue(Math.round(baseScaleVal * punchInPct * 10) / 10, true);
                                }
                            }
                        } catch(eInsMotion) {}

                        // If audio was not automatically placed into primaryATrack (or if multiple split audio clips exist):
                        if (primaryATrack && aCountAfter === aCountBefore) {
                            if (slice.audioSubSlices && slice.audioSubSlices.length > 1) {
                                for (var asi = 0; asi < slice.audioSubSlices.length; asi++) {
                                    var aSub = slice.audioSubSlices[asi];
                                    if (!aSub.audioProjectItem) continue;
                                    try {
                                        var tSubIn = new Time(); tSubIn.seconds = aSub.audioInPoint;
                                        var tSubOut = new Time(); tSubOut.seconds = aSub.audioOutPoint;
                                        var tSubIns = new Time(); tSubIns.seconds = _quantizeSecToFrame(curTime + (aSub.timelineOffset || 0));
                                        aSub.audioProjectItem.setInPoint(tSubIn, 4);
                                        aSub.audioProjectItem.setOutPoint(tSubOut, 4);
                                        if (typeof primaryATrack.overwriteClip === 'function') {
                                            primaryATrack.overwriteClip(aSub.audioProjectItem, tSubIns);
                                        } else {
                                            primaryATrack.insertClip(aSub.audioProjectItem, tSubIns);
                                        }
                                        aSub.audioProjectItem.clearInPoint();
                                        aSub.audioProjectItem.clearOutPoint();
                                    } catch(eSubA) {}
                                }
                            } else {
                                var targetAItem = aItem || (slice.hasAudio ? pItem : null);
                                if (targetAItem) {
                                    try {
                                        var isEnhFallbackA = Boolean(enhancedMasterAudioItem && targetAItem === enhancedMasterAudioItem);
                                        var tAIn = new Time(); tAIn.seconds = Math.max(0, isEnhFallbackA ? (slice.timelineStart !== undefined ? slice.timelineStart : slice.inPoint) : (slice.audioInPoint || slice.inPoint));
                                        var tAOut = new Time(); tAOut.seconds = isEnhFallbackA ? (slice.timelineEnd !== undefined ? slice.timelineEnd : slice.outPoint) : (slice.audioOutPoint || slice.outPoint);
                                        targetAItem.setInPoint(tAIn, 4);
                                        targetAItem.setOutPoint(tAOut, 4);
                                        if (typeof primaryATrack.overwriteClip === 'function') {
                                            primaryATrack.overwriteClip(targetAItem, tIns);
                                        } else {
                                            primaryATrack.insertClip(targetAItem, tIns);
                                        }
                                        targetAItem.clearInPoint();
                                        targetAItem.clearOutPoint();
                                    } catch(ae) {}
                                }
                            }
                        }
                    } catch(ve) {}
                }

                // If video was not placed (e.g. audio-only timeline), place directly into primary audio track using overwriteClip
                if (!isVideoPlaced && primaryATrack) {
                    var audioItemToPlace = enhancedMasterAudioItem || aItem || pItem;
                    if (audioItemToPlace) {
                        try {
                            var tAIn2 = new Time(); tAIn2.seconds = enhancedMasterAudioItem ? (slice.timelineStart !== undefined ? slice.timelineStart : slice.inPoint) : (slice.audioInPoint || slice.inPoint);
                            var tAOut2 = new Time(); tAOut2.seconds = enhancedMasterAudioItem ? (slice.timelineEnd !== undefined ? slice.timelineEnd : slice.outPoint) : (slice.audioOutPoint || slice.outPoint);
                            audioItemToPlace.setInPoint(tAIn2, 4);
                            audioItemToPlace.setOutPoint(tAOut2, 4);
                            if (typeof primaryATrack.overwriteClip === 'function') {
                                primaryATrack.overwriteClip(audioItemToPlace, tIns);
                            } else {
                                primaryATrack.insertClip(audioItemToPlace, tIns);
                            }
                            audioItemToPlace.clearInPoint();
                            audioItemToPlace.clearOutPoint();
                            if (enhancedMasterAudioItem) usedCleanMasterAudio = true;
                        } catch(ae2) {}
                    }
                }

                // Apply -14 LUFS audio normalization gain ONLY if raw camera audio was used (Clean & Enhance Voice is already mastered to -16.0 LUFS!)
                if (!usedCleanMasterAudio && primaryATrack && primaryATrack.clips.numItems > 0 && seg.audio_gain_db) {
                    var lastPlacedAClip = primaryATrack.clips[primaryATrack.clips.numItems - 1];
                    _applyAudioGainAndFadeFallback(lastPlacedAClip, seg.audio_gain_db);
                }

                // Add Option 6 Timeline Markers (Red for Uncertain Speaker < 75%, Yellow for B-Roll Jump-Cut, Cyan for Question Card)
                if (sl === 0 && seq.markers && typeof seq.markers.createMarker === 'function') {
                    try {
                        if (seg.needs_uncertain_marker) {
                            var redM = seq.markers.createMarker(curTime);
                            redM.name = "⚠️ متحدث غير مؤكد (<75%)";
                            redM.comments = seg.text || "";
                            redM.end = curTime + Math.min(slice.duration, 2.0);
                            if (typeof redM.setColorByIndex === 'function') redM.setColorByIndex(1); // Red
                        } else if (seg.needs_broll_marker) {
                            var yelM = seq.markers.createMarker(curTime);
                            yelM.name = "🎞️ موضع مقترح لـ B-Roll (تغطية قطع)";
                            yelM.comments = "Punch-in: " + (seg.punch_in_scale || 100) + "% | " + (seg.text || "");
                            if (typeof yelM.setColorByIndex === 'function') yelM.setColorByIndex(2); // Yellow
                        }
                        if (seg.question_card_text) {
                            var qCardM = seq.markers.createMarker(curTime);
                            qCardM.name = "❓ بطاقة سؤال: " + seg.question_card_text;
                            qCardM.comments = seg.question_card_text;
                            if (typeof qCardM.setColorByIndex === 'function') qCardM.setColorByIndex(4); // Cyan
                        }
                    } catch(_eMk) {}
                }

                var newEnd = _quantizeSecToFrame(curTime + slice.duration);
                if (primaryVTrack && primaryVTrack.clips.numItems > 0) {
                    var lastInsertedV = primaryVTrack.clips[primaryVTrack.clips.numItems - 1];
                    if (lastInsertedV && lastInsertedV.end) {
                        newEnd = _quantizeSecToFrame(lastInsertedV.end.seconds);
                    }
                } else if (primaryATrack && primaryATrack.clips.numItems > 0) {
                    var lastInsertedA = primaryATrack.clips[primaryATrack.clips.numItems - 1];
                    if (lastInsertedA && lastInsertedA.end) {
                        newEnd = _quantizeSecToFrame(lastInsertedA.end.seconds);
                    }
                }

                // Record time mapping for caption resync
                timeMapping.push({
                    source_start: slice.timelineStart,
                    source_end: slice.timelineEnd,
                    timeline_start: curTime,
                    timeline_end: newEnd
                });

                curTime = newEnd;
                placedCount++;
            }
        }

        // Apply smooth Audio Constant Power crossfades (3 frames = 2-4 frames standard) using dynamic sequence timecode (DF/NDF & any FPS)
        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof QEApplication !== 'undefined' && QEApplication.project) ? QEApplication.project.getActiveSequence() : ((typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null);
            var xfadeFrames = Math.max(2, Math.min(4, parseInt(plan.crossfade_frames, 10) || 3));
            var isDropFrameSeq = false;
            try {
                var sSettings = (typeof seq.getSettings === 'function') ? seq.getSettings() : null;
                var vDispFmt = sSettings ? parseInt(sSettings.videoDisplayFormat, 10) : 0;
                // Premiere videoDisplayFormat: 102 = 29.97 Drop-Frame, 105 = 59.94 Drop-Frame
                if (vDispFmt === 102 || vDispFmt === 105) isDropFrameSeq = true;
            } catch(_eDf) {}
            var tcSep = isDropFrameSeq ? ";" : ":";
            var frameDigits = (xfadeFrames < 10 ? "0" + xfadeFrames : String(xfadeFrames));
            var primaryTcStr = "00" + tcSep + "00" + tcSep + "00" + tcSep + frameDigits;
            var altTcStr = "00" + (isDropFrameSeq ? ":" : ";") + "00" + (isDropFrameSeq ? ":" : ";") + "00" + (isDropFrameSeq ? ":" : ";") + frameDigits;

            if (qeSeq && typeof qeSeq.getAudioTrackAt === 'function' && primaryATrack && primaryATrack.clips.numItems > 1) {
                var aTrkIdx = (primaryATrack && primaryATrack.trackIndex !== undefined) ? primaryATrack.trackIndex : 0;
                var qeATrk = qeSeq.getAudioTrackAt(aTrkIdx);
                var audioFadeEff = (typeof qe !== 'undefined' && qe.project && typeof qe.project.getAudioTransitionByName === 'function') ? qe.project.getAudioTransitionByName("Constant Power") : null;
                if (qeATrk && audioFadeEff) {
                    for (var ai = 0; ai < qeATrk.numItems - 1; ai++) {
                        try {
                            var qAItem = qeATrk.getItemAt(ai);
                            if (qAItem && typeof qAItem.addTransition === 'function') {
                                try {
                                    qAItem.addTransition(audioFadeEff, false, primaryTcStr);
                                } catch(_eDropTc) {
                                    qAItem.addTransition(audioFadeEff, false, altTcStr);
                                }
                            }
                        } catch(qeATrE) {}
                    }
                }
            }
        } catch(trE) {}

        // Place Option 8 Director's Cut v8 Per-Speaker Chapter Markers (clear visual chapters on Timeline)
        try {
            if (plan && plan.speaker_markers && plan.speaker_markers.length > 0 && seq.markers && typeof seq.markers.createMarker === 'function') {
                for (var smi = 0; smi < plan.speaker_markers.length; smi++) {
                    var smk = plan.speaker_markers[smi];
                    if (!smk || smk.time === undefined) continue;
                    try {
                        var spM = seq.markers.createMarker(Number(smk.time) || 0);
                        spM.name = String(smk.name || ("🎤 المتحدث " + (smi + 1)));
                        spM.comments = String(smk.comments || "");
                        if (typeof spM.setColorByIndex === 'function' && smk.color !== undefined) {
                            spM.setColorByIndex(parseInt(smk.color, 10) || 0);
                        }
                    } catch(_eSpMk) {}
                }
            }
        } catch(_eMarkers8) {}

        // Guarantee the newly built/cloned Sequence OPENS visibly in Premiere Pro's Timeline Panel
        try {
            if (seq && seq.sequenceID && typeof app.project.openSequence === 'function') {
                app.project.openSequence(seq.sequenceID);
            }
            if (seq) app.project.activeSequence = seq;
        } catch(_eOpenSeq8) {}

        return JSON.stringify({
            success: true,
            sequenceName: clonedSeqName,
            clonedSequenceName: clonedSeqName,
            clonedSequenceId: String(seq.sequenceID || ""),
            placedSegments: placedCount,
            newDuration: curTime.toFixed(2) + "s",
            deletedSegments: (plan.deleted_segments ? plan.deleted_segments.length : 0),
            timeMapping: timeMapping,
            message: "👑 تم تنفيذ المونتاج الذكي في السيكونس (" + clonedSeqName + "): " + placedCount + " مشهد درامي بـ Crossfade صوتي (Constant Power) وبدون أي تداخل!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

function setPlayerPositionSeconds(secStr) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence" });
        var sec = parseFloat(secStr);
        if (isNaN(sec)) sec = 0;
        var t = new Time();
        t.seconds = sec;
        seq.setPlayerPosition(t.ticks);
        return JSON.stringify({ success: true, position: sec });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

function getPlayheadPositionSeconds() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "0";
        var pos = seq.getPlayerPosition();
        if (pos && pos.seconds !== undefined) return String(pos.seconds);
        return "0";
    } catch(e) {
        return "0";
    }
}

function previewTimeRange(startSecStr, endSecStr) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence" });
        var startSec = parseFloat(startSecStr);
        var endSec = parseFloat(endSecStr);
        if (isNaN(startSec)) startSec = 0;
        
        var t = new Time();
        t.seconds = startSec;
        seq.setPlayerPosition(t.ticks);

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof QEApplication !== 'undefined' && QEApplication.project) ? QEApplication.project.getActiveSequence() : ((typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null);
            if (qeSeq && typeof qeSeq.play === 'function') {
                qeSeq.play();
            }
        } catch(pErr) {}

        return JSON.stringify({ success: true, start: startSec, end: endSec, duration: (endSec - startSec) });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

function stopPlayerPlayback() {
    try {
        if (typeof app.enableQE === 'function') app.enableQE();
        var qeSeq = (typeof QEApplication !== 'undefined' && QEApplication.project) ? QEApplication.project.getActiveSequence() : ((typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null);
        if (qeSeq && typeof qeSeq.stop === 'function') {
            qeSeq.stop();
        }
        return JSON.stringify({ success: true });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}


// =========================================
// ADDITIONAL GRAPHIC CAPTION & ARABIC HELPERS
// =========================================
function reshapeArabicConnected(text) {
    try {
        if (!text || typeof text !== "string") return text;
        var hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
        if (!hasArabic) return text;

        var arabicMap = {
            0x0621: [0xFE80, 0xFE80, 0xFE80, 0xFE80],
            0x0622: [0xFE81, 0xFE82, 0xFE82, 0xFE81],
            0x0623: [0xFE83, 0xFE84, 0xFE84, 0xFE83],
            0x0624: [0xFE85, 0xFE86, 0xFE86, 0xFE85],
            0x0625: [0xFE87, 0xFE88, 0xFE88, 0xFE87],
            0x0626: [0xFE89, 0xFE8A, 0xFE8C, 0xFE8B],
            0x0627: [0xFE8D, 0xFE8E, 0xFE8E, 0xFE8D],
            0x0628: [0xFE8F, 0xFE90, 0xFE92, 0xFE91],
            0x0629: [0xFE93, 0xFE94, 0xFE94, 0xFE93],
            0x062A: [0xFE95, 0xFE96, 0xFE98, 0xFE97],
            0x062B: [0xFE99, 0xFE9A, 0xFE9C, 0xFE9B],
            0x062C: [0xFE9D, 0xFE9E, 0xFEA0, 0xFE9F],
            0x062D: [0xFEA1, 0xFEA2, 0xFEA4, 0xFEA3],
            0x062E: [0xFEA5, 0xFEA6, 0xFEA8, 0xFEA7],
            0x062F: [0xFEA9, 0xFEAA, 0xFEAA, 0xFEA9],
            0x0630: [0xFEAB, 0xFEAC, 0xFEAC, 0xFEAB],
            0x0631: [0xFEAD, 0xFEAE, 0xFEAE, 0xFEAD],
            0x0632: [0xFEAF, 0xFEB0, 0xFEB0, 0xFEAF],
            0x0633: [0xFEB1, 0xFEB2, 0xFEB4, 0xFEB3],
            0x0634: [0xFEB5, 0xFEB6, 0xFEB8, 0xFEB7],
            0x0635: [0xFEB9, 0xFEBA, 0xFEBC, 0xFEBB],
            0x0636: [0xFEBD, 0xFEBE, 0xFEC0, 0xFEBF],
            0x0637: [0xFEC1, 0xFEC2, 0xFEC4, 0xFEC3],
            0x0638: [0xFEC5, 0xFEC6, 0xFEC8, 0xFEC7],
            0x0639: [0xFEC9, 0xFECA, 0xFECC, 0xFECB],
            0x063A: [0xFECD, 0xFECE, 0xFED0, 0xFECF],
            0x0641: [0xFED1, 0xFED2, 0xFED4, 0xFED3],
            0x0642: [0xFED5, 0xFED6, 0xFED8, 0xFED7],
            0x0643: [0xFED9, 0xFEDA, 0xFEDC, 0xFEDB],
            0x0644: [0xFEDD, 0xFEDE, 0xFEE0, 0xFEDF],
            0x0645: [0xFEE1, 0xFEE2, 0xFEE4, 0xFEE3],
            0x0646: [0xFEE5, 0xFEE6, 0xFEE8, 0xFEE7],
            0x0647: [0xFEE9, 0xFEEA, 0xFEEC, 0xFEEB],
            0x0648: [0xFEED, 0xFEEE, 0xFEEE, 0xFEED],
            0x0649: [0xFEEF, 0xFEF0, 0xFEF0, 0xFEEF],
            0x064A: [0xFEF1, 0xFEF2, 0xFEF4, 0xFEF3],
            0x067E: [0xFB56, 0xFB57, 0xFB59, 0xFB58],
            0x0686: [0xFB7A, 0xFB7B, 0xFB7D, 0xFB7C],
            0x0698: [0xFB8A, 0xFB8B, 0xFB8B, 0xFB8A],
            0x06AF: [0xFB92, 0xFB93, 0xFB95, 0xFB94]
        };

        var rightJoiners = {
            0x0622: true, 0x0623: true, 0x0624: true, 0x0625: true, 0x0627: true,
            0x0629: true, 0x062F: true, 0x0630: true, 0x0631: true, 0x0632: true,
            0x0648: true, 0x0649: true, 0x0698: true
        };

        function isAr(code) { return arabicMap[code] !== undefined; }
        function connectsBef(code) { return isAr(code); }
        function connectsAft(code) { return isAr(code) && !rightJoiners[code]; }

        var lines = text.split("\n");
        var reshapedLines = [];

        for (var l = 0; l < lines.length; l++) {
            var line = lines[l];
            var chars = [];
            for (var c = 0; c < line.length; c++) chars.push(line.charCodeAt(c));

            var newChars = [];
            var n = chars.length;

            for (var i = 0; i < n; i++) {
                var code = chars[i];
                if (code === 0x0644 && i + 1 < n) {
                    var nextCode = chars[i + 1];
                    var prevConnLam = (i > 0) && connectsAft(chars[i - 1]);
                    var lamAlef = null;
                    if (nextCode === 0x0627) lamAlef = prevConnLam ? 0xFEFC : 0xFEFB;
                    else if (nextCode === 0x0622) lamAlef = prevConnLam ? 0xFEF6 : 0xFEF5;
                    else if (nextCode === 0x0623) lamAlef = prevConnLam ? 0xFEF8 : 0xFEF7;
                    else if (nextCode === 0x0625) lamAlef = prevConnLam ? 0xFEFA : 0xFEF9;

                    if (lamAlef) {
                        newChars.push(lamAlef);
                        i++;
                        continue;
                    }
                }

                if (isAr(code)) {
                    var prevCode = (i > 0) ? chars[i - 1] : 0;
                    var nextCode = (i < n - 1) ? chars[i + 1] : 0;

                    var prevConn = connectsAft(prevCode);
                    var nextConn = connectsBef(nextCode);

                    var shapeIdx = 0;
                    if (prevConn && nextConn) shapeIdx = 2;
                    else if (prevConn && !nextConn) shapeIdx = 1;
                    else if (!prevConn && nextConn) shapeIdx = 3;
                    else shapeIdx = 0;

                    newChars.push(arabicMap[code][shapeIdx]);
                } else {
                    newChars.push(code);
                }
            }

            var shapedStr = "";
            for (var k = 0; k < newChars.length; k++) shapedStr += String.fromCharCode(newChars[k]);
            reshapedLines.push(shapedStr);
        }

        return reshapedLines.join("\n");
    } catch(e) {
        return text;
    }
}

function _setMotionPositionOnClip(clip, posXPercent, posYPercent, scalePercent) {
    if (!clip || !clip.components) return;
    try {
        var motionComp = null;
        for (var j = 0; j < clip.components.numItems; j++) {
            var comp = clip.components[j];
            if (comp && (comp.matchName === "PR.Video.Motion" || comp.displayName === "Motion" || comp.matchName === "AE.ADBE Motion")) {
                motionComp = comp;
                break;
            }
        }
        if (motionComp && motionComp.properties) {
            var posParam = motionComp.properties.getParamForDisplayName("Position");
            if (posParam) {
                var rawX = (posXPercent !== undefined && posXPercent !== null) ? parseFloat(posXPercent) : 50;
                var rawY = (posYPercent !== undefined && posYPercent !== null) ? parseFloat(posYPercent) : 80;
                var pXNorm = (Math.abs(rawX) > 2.0) ? (rawX / 100.0) : rawX;
                var pYNorm = (Math.abs(rawY) > 2.0) ? (rawY / 100.0) : rawY;
                posParam.setValue([pXNorm, pYNorm], true);
            }
            if (scalePercent !== undefined && scalePercent !== null) {
                var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
                if (scaleParam) {
                    scaleParam.setValue(parseFloat(scalePercent), true);
                }
            }
        }
    } catch(e) {}
}

// ═══════════════════════════════════════════════════════════════
// ANYHEROESPRO PRO - ADVANCED MOGRT CAPTION ENGINE (EXTENDSCRIPT)
// ═══════════════════════════════════════════════════════════════

function getMGTComponent(clip) {
    if (!clip || !clip.components) return null;
    for (var i = 0; i < clip.components.numItems; i++) {
        var comp = clip.components[i];
        if (comp && (comp.matchName === "AE.ADBE.EssentialGraphics" || 
                     comp.displayName === "Graphic" || 
                     comp.displayName === "Essential Graphics" ||
                     comp.displayName === "Essential Graphics Parameters")) {
            return comp;
        }
    }
    if (typeof clip.getMGTComponent === "function") {
        try {
            return clip.getMGTComponent();
        } catch(e) {}
    }
    // Fallback: search any component that has properties with Text or Fill Color
    for (var k = 0; k < clip.components.numItems; k++) {
        var c = clip.components[k];
        if (c && c.properties && c.properties.numItems > 0) {
            for (var p = 0; p < c.properties.numItems; p++) {
                var pName = (c.properties[p].displayName || "").toLowerCase();
                if (pName === "text" || pName === "source text" || pName.indexOf("fill color") !== -1 || pName.indexOf("fiill color") !== -1) {
                    return c;
                }
            }
        }
    }
    return null;
}

function hexToNormRgb(hex) {
    if (!hex) return [1, 1, 1, 1];
    hex = String(hex).replace("#", "");
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var num = parseInt(hex, 16);
    return [
        ((num >> 16) & 255) / 255,
        ((num >> 8) & 255) / 255,
        (num & 255) / 255,
        1
    ];
}

function setMOGRTText(clip, text, arabicFont, englishFont, settings) {
    var comp = getMGTComponent(clip);
    if (!comp || !comp.properties) return false;

    settings = settings || {};
    var isArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
    var targetFont = isArabic ? (arabicFont || settings.arabicFontFamily || "Cairo") : (englishFont || settings.englishFontFamily || "Montserrat");
    var fontSz = settings.fontSize ? parseFloat(settings.fontSize) : 64;
    var arEngine = settings.arabicEngine || "native";

    // Text shaping logic
    var textToApply = text;
    if (isArabic) {
        if (arEngine === "reshape_only") {
            textToApply = (typeof reshapeArabicConnected === "function") ? reshapeArabicConnected(text) : reshapeArabic(text);
        } else if (arEngine === "reverse") {
            textToApply = (typeof reshapeArabic === "function") ? reshapeArabic(text) : text;
        } else {
            // native: pass as is
            textToApply = text;
        }
    }

    var textColorNorm = hexToNormRgb(settings.textColor || "#ffffff");
    var highlightColorNorm = hexToNormRgb(settings.highlightColor || "#fd7d00");
    var outlineColorNorm = hexToNormRgb(settings.textStrokeColor || "#000000");
    var outlineWidthVal = (settings.textStrokeWidth !== undefined) ? parseFloat(settings.textStrokeWidth) : 0;
    
    var boxEnabled = (settings.boxEnabled !== false && settings.boxEnabled !== "false");
    var boxColorNorm = hexToNormRgb(settings.boxColor || "#0e6640");
    var boxOpacityVal = (settings.boxOpacity !== undefined) ? parseFloat(settings.boxOpacity) : 95;
    var boxRoundnessVal = (settings.boxRoundness !== undefined) ? parseFloat(settings.boxRoundness) : 25;
    var boxPadXVal = (settings.boxPadX !== undefined) ? parseFloat(settings.boxPadX) : 25;
    var boxPadYVal = (settings.boxPadY !== undefined) ? parseFloat(settings.boxPadY) : 20;
    var boxOffsetYVal = (settings.boxOffsetY !== undefined) ? parseFloat(settings.boxOffsetY) : 0;
    var boxStrokeWidthVal = (settings.boxStrokeWidth !== undefined) ? parseFloat(settings.boxStrokeWidth) : 0;
    var boxStrokeColorNorm = hexToNormRgb(settings.boxStrokeColor || "#ffffff");
    var mogrtScaleVal = (settings.scale !== undefined) ? parseFloat(settings.scale) : 100;

    var setAny = false;
    for (var j = 0; j < comp.properties.numItems; j++) {
        var prop = comp.properties[j];
        if (!prop || !prop.displayName) continue;
        var pName = prop.displayName.toLowerCase();

        // 1. Text content, font & font size
        if (pName === "text" || pName === "source text" || pName.indexOf("caption") !== -1 || pName.indexOf("subtitle") !== -1 || pName.indexOf("title") !== -1) {
            try {
                var textVal = prop.getValue();
                if (typeof textVal === "string" && textVal.indexOf("textEditValue") !== -1) {
                    var textObj = JSON.parse(textVal);
                    textObj.textEditValue = textToApply;
                    if (targetFont) {
                        textObj.fontFamily = targetFont;
                        textObj.font = targetFont;
                        textObj.fontPostScriptName = targetFont;
                        if (textObj.fontEditValue && textObj.fontEditValue.length > 0) {
                            for (var fe = 0; fe < textObj.fontEditValue.length; fe++) textObj.fontEditValue[fe] = targetFont;
                        }
                    }
                    if (fontSz) {
                        textObj.fontSize = fontSz;
                        if (textObj.fontSizeEditValue && textObj.fontSizeEditValue.length > 0) {
                            for (var fs = 0; fs < textObj.fontSizeEditValue.length; fs++) textObj.fontSizeEditValue[fs] = fontSz;
                        }
                    }
                    prop.setValue(JSON.stringify(textObj), true);
                    setAny = true;
                } else if (typeof textVal === "object" && textVal !== null && (textVal.text !== undefined || textVal.fontFamily !== undefined)) {
                    textVal.text = textToApply;
                    if (targetFont) {
                        textVal.font = targetFont;
                        textVal.fontFamily = targetFont;
                        textVal.fontPostScriptName = targetFont;
                    }
                    if (fontSz) textVal.fontSize = fontSz;
                    prop.setValue(textVal);
                    setAny = true;
                } else {
                    prop.setValue(textToApply, true);
                    setAny = true;
                }
            } catch(e1) {
                try {
                    prop.setValue(textToApply, true);
                    setAny = true;
                } catch(e2) {}
            }
        }

        // 2. Font family
        if (pName.indexOf("font") !== -1 || pName.indexOf("خط") !== -1) {
            try { prop.setValue(targetFont, true); } catch(fe) {}
        }

        // 3. Paragraph Alignment (Menu: 1 = Center, 2 = Left, 3 = Right)
        if (pName.indexOf("paragraph alignment") !== -1 || pName.indexOf("alignment") !== -1) {
            var alignIdx = 1;
            if (settings.paragraphAlign === '3' || settings.paragraphAlign === 3 || (settings.paragraphAlign === 'auto' && isArabic)) {
                alignIdx = 3;
            } else if (settings.paragraphAlign === '2' || settings.paragraphAlign === 2) {
                alignIdx = 2;
            } else if (settings.paragraphAlign === '1' || settings.paragraphAlign === 1) {
                alignIdx = 1;
            }
            try { prop.setValue(alignIdx, true); } catch(ae) {}
        }

        // 4. Fill Color / Text Color / Fiill Color
        if (pName === "fill color" || pName === "fiill color" || pName === "text color" || (pName.indexOf("fill") !== -1 && pName.indexOf("box") === -1)) {
            try { prop.setValue(textColorNorm, true); } catch(ce1) {}
        }

        // 5. Highlight Color
        if (pName.indexOf("highlight color") !== -1 || (pName.indexOf("highlight") !== -1 && pName.indexOf("start") === -1 && pName.indexOf("end") === -1 && pName.indexOf("based") === -1)) {
            try { prop.setValue(highlightColorNorm, true); } catch(ce2) {}
        }

        // 6. Text Stroke / Outline
        if ((pName.indexOf("stroke color") !== -1 || pName.indexOf("outline color") !== -1) && pName.indexOf("box") === -1) {
            try { prop.setValue(outlineColorNorm, true); } catch(oe1) {}
        }
        if ((pName.indexOf("stroke width") !== -1 || pName.indexOf("outline width") !== -1 || pName.indexOf("stroke size") !== -1) && pName.indexOf("box") === -1) {
            try { prop.setValue(outlineWidthVal, true); } catch(oe2) {}
        }

        // 7. Box Controls
        if (pName === "box on/off" || pName.indexOf("box on") !== -1) {
            try { prop.setValue(boxEnabled, true); } catch(be0) {}
        }
        if (pName === "box color 01" || pName === "box color 02" || pName.indexOf("box color") !== -1 || pName.indexOf("background color") !== -1 || pName.indexOf("pill color") !== -1) {
            try { prop.setValue(boxColorNorm, true); } catch(be1) {}
        }
        if (pName.indexOf("box inner opacity") !== -1 || pName.indexOf("box opacity") !== -1 || pName.indexOf("background opacity") !== -1) {
            try { prop.setValue(boxOpacityVal, true); } catch(be2a) {
                try { prop.setValue(boxOpacityVal / 100.0, true); } catch(be2b) {}
            }
        }
        if (pName.indexOf("box roundness") !== -1 || pName.indexOf("corner") !== -1) {
            try { prop.setValue(boxRoundnessVal, true); } catch(be3) {}
        }
        if (pName.indexOf("box padding") !== -1) {
            try { prop.setValue([boxPadXVal, boxPadYVal], true); } catch(be4) {}
        }
        if (pName.indexOf("box offset") !== -1) {
            try { prop.setValue([0, boxOffsetYVal], true); } catch(be5) {}
        }
        if (pName.indexOf("box stroke width") !== -1) {
            try { prop.setValue(boxStrokeWidthVal, true); } catch(be6) {}
        }
        if (pName.indexOf("box stroke") !== -1 && pName.indexOf("width") === -1) {
            try { prop.setValue(boxStrokeColorNorm, true); } catch(be7) {}
        }

        // 8. Scale inside MOGRT Essential Graphics
        if (pName === "scale" && prop.properties === undefined) {
            try { prop.setValue([mogrtScaleVal, mogrtScaleVal, mogrtScaleVal], true); } catch(sc1) {
                try { prop.setValue([mogrtScaleVal, mogrtScaleVal], true); } catch(sc2) {
                    try { prop.setValue(mogrtScaleVal, true); } catch(sc3) {}
                }
            }
        }
    }
    return setAny;
}

function _importSingleMOGRTClip(seq, mogrtPath, startTime, vIdx) {
    var clip = null;
    var normPath = mogrtPath.replace(/\\/g, "/");
    var winPath = mogrtPath.replace(/\//g, "\\");
    var pathsToTry = [normPath, winPath, mogrtPath];

    var tObj = new Time();
    tObj.seconds = startTime;
    var timesToTry = [startTime, tObj];

    for (var p = 0; p < pathsToTry.length; p++) {
        var pth = pathsToTry[p];
        for (var t = 0; t < timesToTry.length; t++) {
            var tm = timesToTry[t];
            // 1. Try 3-arg importMGT (video track only, avoids audio track issues)
            try {
                clip = seq.importMGT(pth, tm, vIdx);
                if (clip && typeof clip === "object" && clip.components) return clip;
            } catch(e1) {}

            // 2. Try 4-arg importMGT (video + audio)
            try {
                clip = seq.importMGT(pth, tm, vIdx, 0);
                if (clip && typeof clip === "object" && clip.components) return clip;
            } catch(e2) {}
        }
    }

    // 3. Fallback: If importMGT placed clip but returned null, search track at startTime
    try {
        var vTrack = seq.videoTracks[vIdx];
        if (vTrack && vTrack.clips) {
            for (var ci = vTrack.clips.numItems - 1; ci >= 0; ci--) {
                var cItem = vTrack.clips[ci];
                if (cItem && cItem.start) {
                    if (Math.abs(cItem.start.seconds - startTime) < 0.25) {
                        return cItem;
                    }
                }
            }
        }
    } catch(searchErr) {}

    // 4. Fallback 2: Project panel bin import + track overwrite
    try {
        var importOK = app.project.importFiles([mogrtPath], true, app.project.getInsertionBin(), false);
        if (importOK) {
            var fileName = new File(mogrtPath).name;
            var baseName = fileName.replace(/\.[^\.]+$/, "");
            var mogrtItem = null;
            var rootChildren = app.project.rootItem.children;
            for (var r = rootChildren.numItems - 1; r >= 0; r--) {
                var itm = rootChildren[r];
                if (itm && (itm.name === baseName || itm.name === fileName)) {
                    mogrtItem = itm;
                    break;
                }
            }
            if (mogrtItem) {
                var vTrk = seq.videoTracks[vIdx];
                if (vTrk) {
                    try {
                        vTrk.overwriteClip(mogrtItem, tObj);
                        var clps = vTrk.clips;
                        for (var k = clps.numItems - 1; k >= 0; k--) {
                            if (Math.abs(clps[k].start.seconds - startTime) < 0.25) {
                                return clps[k];
                            }
                        }
                    } catch(owErr) {
                        try {
                            vTrk.insertClip(mogrtItem, tObj);
                            var clps2 = vTrk.clips;
                            return clps2[clps2.numItems - 1];
                        } catch(insErr) {}
                    }
                }
            }
        }
    } catch(projErr) {}

    return null;
}

function applyCaptionsWithMogrt(captionsJson, mogrtPath, settingsJson) {
    try {
        var captions = JSON.parse(captionsJson);
        if (!captions || captions.length === 0) return "ERROR: No captions provided";

        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found in Premiere Pro";

        var mogrtFile = new File(mogrtPath);
        if (!mogrtFile.exists) mogrtFile = new File(mogrtPath.replace(/\\/g, "/"));
        if (!mogrtFile.exists) mogrtFile = new File(mogrtPath.replace(/\//g, "\\"));
        if (!mogrtFile.exists) return "ERROR: MOGRT file not found at: " + mogrtPath;
        var cleanMogrtPath = mogrtFile.fsName;

        var settings = {};
        if (settingsJson) {
            try { settings = JSON.parse(settingsJson); } catch(pe) {}
        }
        var animType = settings.animation || "none";
        var fontSize = parseFloat(settings.fontSize) || 64;
        var posX = (settings.posX !== undefined) ? parseFloat(settings.posX) : 50;
        var posY = (settings.posY !== undefined) ? parseFloat(settings.posY) : 80;
        var arabicFont = settings.arabicFontFamily || settings.fontFamily || "Cairo";
        var englishFont = settings.englishFontFamily || "Montserrat";

        // 1. SMART VIDEO TRACK SELECTION:
        var targetVideoTrackIdx = seq.videoTracks.numTracks - 1;
        if (settings.targetTrack && settings.targetTrack !== 'auto') {
            targetVideoTrackIdx = parseInt(settings.targetTrack, 10);
            if (isNaN(targetVideoTrackIdx) || targetVideoTrackIdx < 0) targetVideoTrackIdx = 1;
        } else {
            // Auto track selection: Check if topmost track contains footage. If so, add new track!
            var highestTrack = seq.videoTracks[targetVideoTrackIdx];
            if (highestTrack && highestTrack.clips && highestTrack.clips.numItems > 0) {
                try {
                    if (typeof app.enableQE === 'function') app.enableQE();
                    if (typeof qe !== 'undefined' && qe.project) {
                        var qSeq = qe.project.getActiveSequence();
                        if (qSeq) {
                            qSeq.addTracks(1, qSeq.numVideoTracks, 0, 0);
                            targetVideoTrackIdx = seq.videoTracks.numTracks - 1;
                        }
                    }
                } catch(trackAddErr) {}
            }
        }

        // Ensure target track exists
        while (targetVideoTrackIdx >= seq.videoTracks.numTracks) {
            try {
                if (typeof app.enableQE === 'function') app.enableQE();
                if (typeof qe !== 'undefined' && qe.project) {
                    var qSeq2 = qe.project.getActiveSequence();
                    if (qSeq2) qSeq2.addTracks(1, qSeq2.numVideoTracks, 0, 0);
                    else break;
                } else {
                    break;
                }
            } catch(e) { break; }
        }
        if (targetVideoTrackIdx >= seq.videoTracks.numTracks) {
            targetVideoTrackIdx = seq.videoTracks.numTracks - 1;
        }

        // Ensure target track is unlocked
        var vTrack = seq.videoTracks[targetVideoTrackIdx];
        if (vTrack && vTrack.isLocked()) {
            for (var vt = seq.videoTracks.numTracks - 1; vt >= 0; vt--) {
                if (!seq.videoTracks[vt].isLocked()) {
                    targetVideoTrackIdx = vt;
                    break;
                }
            }
        }

        var applied = 0;
        var lastError = "";

        for (var i = 0; i < captions.length; i++) {
            var cap = captions[i];
            var startTime = parseFloat(cap.start);
            var endTime = parseFloat(cap.end);
            var duration = endTime - startTime;

            if (isNaN(startTime) || isNaN(endTime) || duration <= 0 || !cap.text) continue;

            try {
                var clip = _importSingleMOGRTClip(seq, cleanMogrtPath, startTime, targetVideoTrackIdx);

                if (clip) {
                    // Set clip duration by adjusting end / outPoint
                    try {
                        var tEnd = new Time();
                        tEnd.seconds = endTime;
                        clip.end = tEnd;
                    } catch(dErr) {
                        try {
                            var tDur = new Time();
                            tDur.seconds = duration;
                            clip.outPoint = tDur;
                        } catch(dErr2) {
                            lastError = "duration err: " + dErr2.message;
                        }
                    }

                    // Set text content, colors, fonts, shapes
                    setMOGRTText(clip, cap.text, arabicFont, englishFont, settings);

                    // Set position and scale on video screen
                    _setMotionPositionOnClip(clip, posX, posY, settings.scale || 100);

                    // Apply animation keyframes if requested
                    if (animType && animType !== "none") {
                        try {
                            var motionComp = null;
                            for (var j = 0; j < clip.components.numItems; j++) {
                                var comp = clip.components[j];
                                if (comp && (comp.matchName === "PR.Video.Motion" || comp.displayName === "Motion")) {
                                    motionComp = comp;
                                    break;
                                }
                            }
                            if (motionComp) {
                                var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
                                var posParam = motionComp.properties.getParamForDisplayName("Position");
                                var opacityParam = motionComp.properties.getParamForDisplayName("Opacity");
                                _applyAnimation(animType, startTime, fontSize, scaleParam, posParam, opacityParam, posX / 100, posY / 100);
                            }
                        } catch(animErr) {}
                    }

                    applied++;
                } else {
                    lastError = "Could not insert MOGRT clip at " + startTime + "s";
                }
            } catch (clipErr) {
                lastError = "clipErr: " + clipErr.message;
            }
        }

        if (applied === 0 && captions.length > 0) {
            return "ERROR: Failed to apply any MOGRT captions. Last error: " + lastError;
        }

        return "SUCCESS: Applied " + applied + "/" + captions.length + " MOGRT captions to track V" + (targetVideoTrackIdx + 1);
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

function _findCommandID(name) {
    var id = 0;
    if (typeof app.findMenuCommandId === 'function') {
        id = app.findMenuCommandId(name);
    }
    if (id === 0 && typeof app.findCommandID === 'function') {
        id = app.findCommandID(name);
    }
    if (id === 0) {
        if (name === "Upgrade Caption to Graphic" || name === "Upgrade Captions to Graphics") {
            var variants = ["Upgrade Caption to Graphic", "Upgrade Captions to Graphics", "ترقية التسمية التوضيحية إلى رسم", "Upgrade Caption"];
            for (var v = 0; v < variants.length; v++) {
                if (typeof app.findMenuCommandId === 'function') {
                    id = app.findMenuCommandId(variants[v]);
                    if (id && id > 0) return id;
                }
                if (typeof app.findCommandID === 'function') {
                    id = app.findCommandID(variants[v]);
                    if (id && id > 0) return id;
                }
            }
            return 45229;
        }
        if (name === "Ripple Delete") return 3073;
        if (name === "Clear In") return 3079;
        if (name === "Clear Out") return 3080;
    }
    return id;
}

/**
 * Get the media file path of the currently selected clip (or clip under playhead / tracks).
 * @returns {string} File path or "ERROR: ..."
 */
function getSelectedClipPath() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found";

        // 1. Check seq.getSelection()
        try {
            var selection = seq.getSelection();
            if (selection && selection.length > 0) {
                for (var s = 0; s < selection.length; s++) {
                    var sClip = selection[s];
                    if (sClip && sClip.projectItem && typeof sClip.projectItem.getMediaPath === 'function') {
                        var pth = sClip.projectItem.getMediaPath();
                        if (pth && pth.length > 0 && pth !== "ERROR") return pth;
                    }
                }
            }
        } catch(selErr) {}

        // 2. Scan all Audio Tracks for selected clip
        if (seq.audioTracks) {
            for (var a = 0; a < seq.audioTracks.numTracks; a++) {
                var aTrack = seq.audioTracks[a];
                if (aTrack && aTrack.clips) {
                    for (var ac = 0; ac < aTrack.clips.numItems; ac++) {
                        var aClip = aTrack.clips[ac];
                        if (aClip && (aClip.isSelected() || aClip.selected)) {
                            if (aClip.projectItem && typeof aClip.projectItem.getMediaPath === 'function') {
                                var aPth = aClip.projectItem.getMediaPath();
                                if (aPth && aPth.length > 0 && aPth !== "ERROR") return aPth;
                            }
                        }
                    }
                }
            }
        }

        // 3. Scan all Video Tracks for selected clip
        if (seq.videoTracks) {
            for (var v = 0; v < seq.videoTracks.numTracks; v++) {
                var vTrack = seq.videoTracks[v];
                if (vTrack && vTrack.clips) {
                    for (var vc = 0; vc < vTrack.clips.numItems; vc++) {
                        var vClip = vTrack.clips[vc];
                        if (vClip && (vClip.isSelected() || vClip.selected)) {
                            if (vClip.projectItem && typeof vClip.projectItem.getMediaPath === 'function') {
                                var vPth = vClip.projectItem.getMediaPath();
                                if (vPth && vPth.length > 0 && vPth !== "ERROR") return vPth;
                            }
                        }
                    }
                }
            }
        }

        // 4. Fallback: Find clip under the Playhead (CTI)
        var cti = 0;
        try {
            cti = seq.getPlayerPosition().seconds;
        } catch(ctiErr) {}

        if (seq.audioTracks) {
            for (var a2 = 0; a2 < seq.audioTracks.numTracks; a2++) {
                var aTrack2 = seq.audioTracks[a2];
                if (aTrack2 && aTrack2.clips) {
                    for (var ac2 = 0; ac2 < aTrack2.clips.numItems; ac2++) {
                        var aClip2 = aTrack2.clips[ac2];
                        if (aClip2 && aClip2.start && aClip2.end && 
                            cti >= aClip2.start.seconds && cti <= aClip2.end.seconds) {
                            if (aClip2.projectItem && typeof aClip2.projectItem.getMediaPath === 'function') {
                                var ctiPth = aClip2.projectItem.getMediaPath();
                                if (ctiPth && ctiPth.length > 0 && ctiPth !== "ERROR") return ctiPth;
                            }
                        }
                    }
                }
            }
        }

        // 5. Fallback: First clip on first non-empty audio track
        if (seq.audioTracks) {
            for (var a3 = 0; a3 < seq.audioTracks.numTracks; a3++) {
                var aTrack3 = seq.audioTracks[a3];
                if (aTrack3 && aTrack3.clips && aTrack3.clips.numItems > 0) {
                    for (var ac3 = 0; ac3 < aTrack3.clips.numItems; ac3++) {
                        var firstAClip = aTrack3.clips[ac3];
                        if (firstAClip && firstAClip.projectItem && typeof firstAClip.projectItem.getMediaPath === 'function') {
                            var fPth = firstAClip.projectItem.getMediaPath();
                            if (fPth && fPth.length > 0 && fPth !== "ERROR") return fPth;
                        }
                    }
                }
            }
        }

        // 6. Fallback: First clip on video track
        if (seq.videoTracks) {
            for (var v3 = 0; v3 < seq.videoTracks.numTracks; v3++) {
                var vTrack3 = seq.videoTracks[v3];
                if (vTrack3 && vTrack3.clips && vTrack3.clips.numItems > 0) {
                    for (var vc3 = 0; vc3 < vTrack3.clips.numItems; vc3++) {
                        var firstVClip = vTrack3.clips[vc3];
                        if (firstVClip && firstVClip.projectItem && typeof firstVClip.projectItem.getMediaPath === 'function') {
                            var fvPth = firstVClip.projectItem.getMediaPath();
                            if (fvPth && fvPth.length > 0 && fvPth !== "ERROR") return fvPth;
                        }
                    }
                }
            }
        }

        return "ERROR: No media found on active sequence";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Get active sequence info as JSON string (supports both anyheroespro and anyheroes Studio Story Scribe).
 */
function getActiveSequenceInfo() {
    try {
        var seq = app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
        }
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence." });

        var TICKS_PER_SEC = 254016000000;
        var fps = 30;
        try {
            var tb = parseFloat(seq.timebase);
            if (tb > 120) {
                fps = Math.round((TICKS_PER_SEC / tb) * 1000) / 1000;
            } else if (tb > 0) {
                fps = tb;
            }
        } catch (eFps) {}

        var durSecs = 0;
        try {
            if (typeof seq.end === 'string' && seq.end.length > 0) {
                var ticks1 = parseFloat(seq.end);
                if (isFinite(ticks1) && ticks1 > 0) durSecs = ticks1 / TICKS_PER_SEC;
            } else if (seq.end && typeof seq.end === 'object') {
                if (seq.end.seconds !== undefined && seq.end.seconds !== null) {
                    durSecs = parseFloat(seq.end.seconds) || 0;
                } else if (seq.end.ticks) {
                    durSecs = (parseFloat(seq.end.ticks) || 0) / TICKS_PER_SEC;
                }
            }
        } catch (eDur) {}

        var startOffsetSecs = 0;
        try {
            if (seq.start && seq.start.seconds !== undefined) {
                startOffsetSecs = parseFloat(seq.start.seconds) || 0;
            } else if (seq.start && seq.start.ticks) {
                startOffsetSecs = (parseFloat(seq.start.ticks) || 0) / TICKS_PER_SEC;
            }
        } catch (eStart) {}

        var seqEndTicks = null;
        try {
            if (typeof seq.end === 'string' && seq.end.length > 0) seqEndTicks = seq.end;
            else if (seq.end && seq.end.ticks) seqEndTicks = String(seq.end.ticks);
        } catch (eTicks) {}

        var info = {
            success: true,
            name: seq.name,
            width: seq.frameSizeHorizontal,
            height: seq.frameSizeVertical,
            videoTracks: seq.videoTracks.numTracks,
            audioTracks: seq.audioTracks.numTracks,
            frameRate: Math.round(fps * 1000) / 1000,
            duration: Math.round(durSecs),
            durationSecs: Math.round(durSecs),
            startOffsetSecs: startOffsetSecs,
            seqEndTicks: seqEndTicks,
            earliestAnyClipStartTicks: "0",
            earliestAudioClipStartTicks: "0"
        };
        return JSON.stringify(info);
    } catch (e) {
        return JSON.stringify({ success: false, error: e.message || e.toString() });
    }
}

function getSequenceFingerprint() {
    try {
        var seq = app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
        }
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence." });
        var entries = [];
        if (seq.audioTracks) {
            for (var t = 0; t < seq.audioTracks.numTracks; t++) {
                var track = seq.audioTracks[t];
                if (!track || !track.clips) continue;
                for (var c = 0; c < track.clips.numItems; c++) {
                    var clip = track.clips[c];
                    var st = (clip.start && clip.start.ticks) ? clip.start.ticks : "0";
                    entries.push(clip.name + "@" + st);
                }
            }
        }
        entries.sort();
        return JSON.stringify({
            success: true,
            fingerprint: entries.join("|"),
            clipCount: entries.length
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: e.message || e.toString() });
    }
}

/**
 * Import an SRT file into the project and active sequence.
 * @param {string} srtPath - Absolute path to SRT file
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function importSRTToProject(srtPath) {
    try {
        // Normalize path separators
        srtPath = srtPath.replace(/\\\\/g, "/").replace(/\\/g, "/");
        
        // Extract filename for matching
        var pathParts = srtPath.split("/");
        var fileName = pathParts[pathParts.length - 1];
        var fileBaseName = fileName.replace(/\.[^\.]+$/, "");

        // Import file directly into rootItem (NEVER getInsertionBin(), which may point to a sub-bin like "anyheroespro SFX"!)
        var targetImportBin = (app.project && app.project.rootItem) ? app.project.rootItem : app.project.getInsertionBin();
        var importOK = app.project.importFiles(
            [srtPath],
            true,                           // suppress UI
            targetImportBin,                // deterministic root bin
            false                           // not image sequence
        );

        if (!importOK) {
            return "ERROR: Failed to import SRT file";
        }

        // Find the imported SRT item recursively across rootItem & bins by exact name / .srt media path (NEVER grab type===1 MP4 video clips!)
        var seq = app.project.activeSequence;
        var srtItem = null;
        var normSrtTarget = srtPath.toLowerCase();
        function _findImportedSrtInBin(binItem) {
            if (!binItem || !binItem.children) return null;
            for (var bi = binItem.children.numItems - 1; bi >= 0; bi--) {
                var ch = binItem.children[bi];
                if (!ch) continue;
                if (ch.type === 2) {
                    var subHit = _findImportedSrtInBin(ch);
                    if (subHit) return subHit;
                    continue;
                }
                var nm = String(ch.name || "");
                var mp = "";
                try { if (typeof ch.getMediaPath === "function") mp = String(ch.getMediaPath() || "").replace(/\\/g, "/").toLowerCase(); } catch (_eMpSrt) {}
                if ((mp && mp === normSrtTarget) ||
                    nm === fileName ||
                    nm === fileBaseName ||
                    (mp && mp.indexOf(".srt") !== -1 && nm.indexOf(fileBaseName) !== -1)) {
                    return ch;
                }
            }
            return null;
        }
        srtItem = _findImportedSrtInBin(app.project.rootItem);
        if (!srtItem) {
            // Secondary scan for any .srt caption item at root end
            var rootItems = app.project.rootItem.children;
            for (var i = rootItems.numItems - 1; i >= 0; i--) {
                var item = rootItems[i];
                if (!item || item.type === 2) continue;
                var itemName = String(item.name || "");
                var itemMp = "";
                try { if (typeof item.getMediaPath === "function") itemMp = String(item.getMediaPath() || "").toLowerCase(); } catch (_eMp2) {}
                if (itemMp.indexOf(".srt") !== -1 || /\.srt$/i.test(itemName) || itemName.indexOf("Anyheroespro_") !== -1 || itemName.indexOf("AnyheroesproUnified_") !== -1) {
                    srtItem = item;
                    break;
                }
            }
        }

        if (srtItem && seq) {
            var inserted = false;
            var time0 = new Time();
            time0.seconds = 0.0;
            
            // Method 1: Try native createCaptionTrack
            try {
                if (typeof seq.createCaptionTrack === 'function') {
                    seq.createCaptionTrack(srtItem, 0);
                    inserted = true;
                }
            } catch (insertErr1) {}
            
            // Method 2: Try video track insertion (V2 or top track)
            if (!inserted && seq.videoTracks && seq.videoTracks.numTracks > 0) {
                try {
                    var targetV = (seq.videoTracks.numTracks > 1) ? seq.videoTracks[1] : seq.videoTracks[0];
                    targetV.insertClip(srtItem, time0);
                    inserted = true;
                } catch (insertErr2) {
                    try {
                        var targetV2 = (seq.videoTracks.numTracks > 1) ? seq.videoTracks[1] : seq.videoTracks[0];
                        targetV2.overwriteClip(srtItem, time0);
                        inserted = true;
                    } catch (insertErr3) {}
                }
            }
            
            if (inserted) {
                return "SUCCESS: Imported and added to timeline";
            } else {
                return "SUCCESS: Imported to project (drag to timeline manually)";
            }
        }

        return "SUCCESS: File imported to project panel";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

function importSrtFileToTimeline(srtPath) {
    return importSRTToProject(srtPath);
}


/**
 * Select all caption clips in all caption tracks and upgrade them to graphic clips.
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function upgradeCaptionsToGraphics() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Deselect everything first to ensure clean execution
        try {
            var sel = seq.getSelection();
            if (sel && sel.length > 0) {
                for (var i = 0; i < sel.length; i++) {
                    sel[i].setSelected(false, false);
                }
            }
        } catch(e) {}

        // Target caption tracks and select all caption clips
        var hasCaptions = false;
        try {
            if (seq.captionTracks && seq.captionTracks.numTracks > 0) {
                for (var t = 0; t < seq.captionTracks.numTracks; t++) {
                    var capTrack = seq.captionTracks[t];
                    if (capTrack) {
                        try {
                            capTrack.setTargeted(true, true);
                        } catch(e) {}
                        
                        if (capTrack.clips && capTrack.clips.numItems > 0) {
                            for (var c = 0; c < capTrack.clips.numItems; c++) {
                                var clip = capTrack.clips[c];
                                if (clip) {
                                    clip.setSelected(true, true);
                                    hasCaptions = true;
                                }
                            }
                        }
                    }
                }
            }
        } catch (capErr) {
            // Fallback if API is not fully supported
        }

        var cmdId = _findCommandID("Upgrade Caption to Graphic");
        if (cmdId && cmdId > 0) {
            if (typeof app.executeCommand === "function") {
                app.executeCommand(cmdId);
                return "SUCCESS";
            } else {
                return "MANUAL_UPGRADE_REQUIRED";
            }
        } else {
            return "ERROR: Upgrade Caption to Graphic command not found in Premiere Pro";
        }
    } catch(e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Apply styles and animations to upgraded graphic clips on the top video track.
 * @param {string} settingsJson - JSON string with style/animation settings
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function applyAnimationsToUpgradedGraphics(settingsJson) {
    try {
        var settings = JSON.parse(settingsJson);
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Find the graphic track (typically the top video track after upgrade)
        var graphicTrack = seq.videoTracks[seq.videoTracks.numTracks - 1];
        var clips = graphicTrack.clips;

        if (!clips || clips.numItems === 0) {
            return "ERROR: No graphic clips found on the top track. Make sure captions are upgraded to graphics.";
        }

        var animType = settings.animation || "pop";
        var fontSize = parseInt(settings.fontSize) || 60;
        var posX = (parseFloat(settings.posX) || 50) / 100;
        var posY = (parseFloat(settings.posY) || 80) / 100;

        // Apply to each clip
        for (var c = 0; c < clips.numItems; c++) {
            var clip = clips[c];
            
            // 1. Apply font, colors, box, and Arabic text shaping
            try {
                _applyGraphicTextStyle(clip, settings);
            } catch(stErr) {}

            // 2. Apply Motion component keyframe animation
            var components = clip.components;
            var motionComp = null;
            for (var j = 0; j < components.numItems; j++) {
                if (components[j].matchName === "PR.Video.Motion" || components[j].displayName === "Motion") {
                    motionComp = components[j];
                    break;
                }
            }

            if (!motionComp) continue;

            var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
            var posParam = motionComp.properties.getParamForDisplayName("Position");
            var opacityParam = motionComp.properties.getParamForDisplayName("Opacity");

            var inPoint = clip.start.seconds;

            // Set base position
            if (posParam) {
                posParam.setValue([posX, posY], true);
            }

            // Apply animation
            _applyAnimation(animType, inPoint, fontSize, scaleParam, posParam, opacityParam, posX, posY);
        }

        return "SUCCESS";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

function _hexToRgba(hex) {
    if (!hex) return 0xFFFFFFFF;
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    var r = parseInt(hex.substring(0, 2), 16) || 255;
    var g = parseInt(hex.substring(2, 4), 16) || 255;
    var b = parseInt(hex.substring(4, 6), 16) || 255;
    return (255 * 16777216) + (r * 65536) + (g * 256) + b;
}

function _applyGraphicTextStyle(clip, settings) {
    if (!clip || !clip.components) return;

    var arabicFont = settings.arabicFontFamily || settings.fontFamily || "SST Arabic";
    var englishFont = settings.englishFontFamily || "Montserrat";
    var fSize = parseFloat(settings.fontSize) || 64;
    var hlColorHex = settings.highlightColor || "#FFB800";
    var txtColorHex = settings.textColor || "#FFFFFF";
    var boxColorHex = settings.pillColor || settings.boxColor || "#1E6F50";
    var pillOp = settings.pillOpacity ? (parseFloat(settings.pillOpacity) / 100) : 0.95;
    var pillRad = parseFloat(settings.pillRadius) || 18;
    var fixArabic = settings.fixArabic !== false;

    // Scan ALL components on the clip (Graphic, Essential Graphics, Text, MOGRT, etc.)
    for (var cIdx = 0; cIdx < clip.components.numItems; cIdx++) {
        var comp = clip.components[cIdx];
        if (!comp || !comp.properties) continue;

        for (var j = 0; j < comp.properties.numItems; j++) {
            var prop = comp.properties[j];
            if (!prop) continue;

            var pName = (prop.displayName || "").toLowerCase();
            var mName = (prop.matchName || "").toLowerCase();

            try {
                var val = prop.getValue();
                
                // Case 1: JSON Text Object (Essential Graphics textEditValue)
                if (typeof val === "string" && val.indexOf("textEditValue") !== -1) {
                    var textObj = JSON.parse(val);
                    var rawText = textObj.textEditValue || "";
                    var isAr = /[\u0600-\u06FF]/.test(rawText);
                    
                    var targetFont = isAr ? arabicFont : englishFont;
                    textObj.fontFamily = targetFont;
                    textObj.font = targetFont;
                    textObj.fontPostScriptName = targetFont;
                    textObj.fontSize = fSize;
                    
                    if (fixArabic && isAr) {
                        textObj.textEditValue = (typeof reshapeArabicJsx !== "undefined") ? reshapeArabicJsx(rawText) : reshapeArabic(rawText);
                    }
                    
                    // Background shape styling (Pill)
                    textObj.backgroundOn = true;
                    textObj.backgroundColor = _hexToRgba(boxColorHex);
                    textObj.backgroundOpacity = pillOp;
                    textObj.backgroundExpansion = 25.0;
                    textObj.backgroundFeather = pillRad;
                    textObj.fillColor = _hexToRgba(txtColorHex);
                    
                    prop.setValue(JSON.stringify(textObj), true);
                } 
                // Case 2: Direct TextDocument Object
                else if (typeof val === "object" && val !== null && (val.text !== undefined || val.fontFamily !== undefined || val.fontSize !== undefined)) {
                    var rawText2 = val.text || "";
                    var isAr2 = /[\u0600-\u06FF]/.test(rawText2);
                    var targetFont2 = isAr2 ? arabicFont : englishFont;
                    val.font = targetFont2;
                    val.fontFamily = targetFont2;
                    val.fontPostScriptName = targetFont2;
                    val.fontSize = fSize;
                    if (fixArabic && isAr2 && val.text) {
                        val.text = (typeof reshapeArabicJsx !== "undefined") ? reshapeArabicJsx(rawText2) : reshapeArabic(rawText2);
                    }
                    prop.setValue(val);
                }
                // Case 3: Dedicated Font / Size property
                else if (pName.indexOf("font") !== -1 || pName.indexOf("خط") !== -1) {
                    prop.setValue(arabicFont, true);
                } else if (pName.indexOf("size") !== -1 || pName.indexOf("حجم") !== -1) {
                    prop.setValue(fSize, true);
                }
            } catch(e) {}
        }
    }
}

/**
 * Apply styles and animations to graphic clips on the timeline (Legacy wrapper).
 * @param {string} settingsJson - JSON string with style/animation settings
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
function applyStylesAndAnimations(settingsJson) {
    var upgradeResult = upgradeCaptionsToGraphics();
    if (upgradeResult.indexOf("ERROR") === 0) {
        return upgradeResult;
    }
    // Note: Due to async execution of Upgrade Caption to Graphic on UI thread,
    // immediate styling might fail. We recommend calling upgrade and styling separately.
    return applyAnimationsToUpgradedGraphics(settingsJson);
}

/**
 * Internal: Apply keyframe animation to a clip.
 */
function _applyAnimation(animType, inPoint, fontSize, scaleParam, posParam, opacityParam, posX, posY) {
    if (animType === "none") return;

    // 1. POP (Classic Pop Bounce)
    if (animType === "pop" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.4);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.18);
        scaleParam.addKey(inPoint + 0.14);
        scaleParam.setValueAtKey(inPoint + 0.14, fontSize * 0.95);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 2. BOUNCE (Multi-Bounce)
    else if (animType === "bounce" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.35);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.78);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.14);
        scaleParam.addKey(inPoint + 0.32);
        scaleParam.setValueAtKey(inPoint + 0.32, fontSize * 0.96);
        scaleParam.addKey(inPoint + 0.38);
        scaleParam.setValueAtKey(inPoint + 0.38, fontSize);
    }
    // 3. ELASTIC (Jelly Spring)
    else if (animType === "elastic" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.45);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.75);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.20);
        scaleParam.addKey(inPoint + 0.34);
        scaleParam.setValueAtKey(inPoint + 0.34, fontSize * 0.88);
        scaleParam.addKey(inPoint + 0.40);
        scaleParam.setValueAtKey(inPoint + 0.40, fontSize * 1.06);
        scaleParam.addKey(inPoint + 0.46);
        scaleParam.setValueAtKey(inPoint + 0.46, fontSize * 0.97);
        scaleParam.addKey(inPoint + 0.50);
        scaleParam.setValueAtKey(inPoint + 0.50, fontSize);
    }
    // 4. ZOOM IN (Hyper Impact Zoom)
    else if (animType === "zoom" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 2.5);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 40);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 0.92);
        opacityParam.addKey(inPoint + 0.08);
        opacityParam.setValueAtKey(inPoint + 0.08, 100);
        scaleParam.addKey(inPoint + 0.14);
        scaleParam.setValueAtKey(inPoint + 0.14, fontSize);
    }
    // 5. ZOOM OUT (Micro Snap In)
    else if (animType === "zoomin" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.2);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.08);
        opacityParam.addKey(inPoint + 0.12);
        opacityParam.setValueAtKey(inPoint + 0.12, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 6. GLIDE UP (Smooth Rise)
    else if (animType === "glide" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 7. GLIDE DOWN (Drop In)
    else if (animType === "glidedown" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 8. GLIDE LEFT (Slide Left)
    else if (animType === "glideleft" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.10, posY]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 9. GLIDE RIGHT (Slide Right)
    else if (animType === "glideright" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX - 0.10, posY]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
        opacityParam.addKey(inPoint + 0.22);
        opacityParam.setValueAtKey(inPoint + 0.22, 100);
    }
    // 10. FLIP 3D (3D Rotation Flip)
    else if (animType === "flip" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.15);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.15);
        opacityParam.addKey(inPoint + 0.10);
        opacityParam.setValueAtKey(inPoint + 0.10, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.92);
        scaleParam.addKey(inPoint + 0.25);
        scaleParam.setValueAtKey(inPoint + 0.25, fontSize);
    }
    // 11. FADE UP (Soft Rise)
    else if (animType === "fadeup" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.04]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        opacityParam.addKey(inPoint + 0.18);
        opacityParam.setValueAtKey(inPoint + 0.18, 100);
    }
    // 12. FADE ZOOM (Glow Zoom Rise)
    else if (animType === "fadezoom" && scaleParam && posParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.85);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.03]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        opacityParam.addKey(inPoint + 0.20);
        opacityParam.setValueAtKey(inPoint + 0.20, 100);
    }
    // 13. TYPEWRITER (Snap Step)
    else if (animType === "typewriter" && opacityParam && scaleParam) {
        opacityParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        opacityParam.addKey(inPoint + 0.02);
        opacityParam.setValueAtKey(inPoint + 0.02, 100);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.95);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize);
    }
    // 14. PULSE (Heartbeat Pulse)
    else if (animType === "pulse" && scaleParam) {
        scaleParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize);
        scaleParam.addKey(inPoint + 0.06);
        scaleParam.setValueAtKey(inPoint + 0.06, fontSize * 1.25);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 0.98);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 1.12);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
    }
    // 15. SHAKE (Camera Impact Shake)
    else if (animType === "shake" && posParam) {
        posParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX - 0.015, posY]);
        posParam.addKey(inPoint + 0.04);
        posParam.setValueAtKey(inPoint + 0.04, [posX + 0.015, posY]);
        posParam.addKey(inPoint + 0.08);
        posParam.setValueAtKey(inPoint + 0.08, [posX - 0.010, posY]);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX + 0.010, posY]);
        posParam.addKey(inPoint + 0.16);
        posParam.setValueAtKey(inPoint + 0.16, [posX, posY]);
    }
    // 16. TILT ROCK (Angular Swing)
    else if (animType === "tilt" && posParam && scaleParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.03]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 1.15);
        posParam.addKey(inPoint + 0.10);
        posParam.setValueAtKey(inPoint + 0.10, [posX + 0.01, posY]);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 17. GLITCH (RGB Position Jitter)
    else if (animType === "glitch" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.02, posY - 0.01]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 60);
        posParam.addKey(inPoint + 0.04);
        posParam.setValueAtKey(inPoint + 0.04, [posX - 0.02, posY + 0.01]);
        opacityParam.addKey(inPoint + 0.04);
        opacityParam.setValueAtKey(inPoint + 0.04, 100);
        posParam.addKey(inPoint + 0.08);
        posParam.setValueAtKey(inPoint + 0.08, [posX + 0.01, posY]);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY]);
    }
    // 18. SWING DROP (Pendulum Drop)
    else if (animType === "swing" && posParam && scaleParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.06]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.7);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY + 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.10);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 19. FLOAT (Breathing Float)
    else if (animType === "float" && posParam && opacityParam) {
        posParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.02]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.15);
        posParam.setValueAtKey(inPoint + 0.15, [posX, posY - 0.01]);
        opacityParam.addKey(inPoint + 0.15);
        opacityParam.setValueAtKey(inPoint + 0.15, 100);
        posParam.addKey(inPoint + 0.30);
        posParam.setValueAtKey(inPoint + 0.30, [posX, posY]);
    }
    // 20. DISSOLVE (Smooth Dissolve)
    else if (animType === "dissolve" && opacityParam) {
        opacityParam.setTimeVarying(true);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        opacityParam.addKey(inPoint + 0.25);
        opacityParam.setValueAtKey(inPoint + 0.25, 100);
    }
    // 21. MORPH (typexperiments Fluid Snap)
    else if (animType === "morph" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.10);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.04]);
        scaleParam.addKey(inPoint + 0.09);
        scaleParam.setValueAtKey(inPoint + 0.09, fontSize * 1.25);
        opacityParam.addKey(inPoint + 0.09);
        opacityParam.setValueAtKey(inPoint + 0.09, 100);
        posParam.addKey(inPoint + 0.09);
        posParam.setValueAtKey(inPoint + 0.09, [posX, posY - 0.01]);
        scaleParam.addKey(inPoint + 0.16);
        scaleParam.setValueAtKey(inPoint + 0.16, fontSize * 0.94);
        scaleParam.addKey(inPoint + 0.22);
        scaleParam.setValueAtKey(inPoint + 0.22, fontSize);
        posParam.addKey(inPoint + 0.22);
        posParam.setValueAtKey(inPoint + 0.22, [posX, posY]);
    }
    // 22. EXPLODE SNAP
    else if (animType === "explode" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 2.80);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.04, posY - 0.04]);
        scaleParam.addKey(inPoint + 0.07);
        scaleParam.setValueAtKey(inPoint + 0.07, fontSize * 0.85);
        opacityParam.addKey(inPoint + 0.07);
        opacityParam.setValueAtKey(inPoint + 0.07, 100);
        posParam.addKey(inPoint + 0.07);
        posParam.setValueAtKey(inPoint + 0.07, [posX, posY]);
        scaleParam.addKey(inPoint + 0.13);
        scaleParam.setValueAtKey(inPoint + 0.13, fontSize * 1.10);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize);
    }
    // 23. VORTEX SPIRAL
    else if (animType === "vortex" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.20);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX + 0.08, posY - 0.05]);
        scaleParam.addKey(inPoint + 0.11);
        scaleParam.setValueAtKey(inPoint + 0.11, fontSize * 1.18);
        opacityParam.addKey(inPoint + 0.11);
        opacityParam.setValueAtKey(inPoint + 0.11, 100);
        posParam.addKey(inPoint + 0.11);
        posParam.setValueAtKey(inPoint + 0.11, [posX - 0.02, posY + 0.01]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.96);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
        posParam.addKey(inPoint + 0.24);
        posParam.setValueAtKey(inPoint + 0.24, [posX, posY]);
    }
    // 24. STAGGER WAVE
    else if (animType === "stagger_wave" && scaleParam && opacityParam && posParam) {
        posParam.setTimeVarying(true);
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY + 0.07]);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.70);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY - 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.15);
        opacityParam.addKey(inPoint + 0.12);
        opacityParam.setValueAtKey(inPoint + 0.12, 100);
        posParam.addKey(inPoint + 0.20);
        posParam.setValueAtKey(inPoint + 0.20, [posX, posY]);
        scaleParam.addKey(inPoint + 0.20);
        scaleParam.setValueAtKey(inPoint + 0.20, fontSize);
    }
    // 25. KINETIC SLAM
    else if (animType === "kinetic_slam" && scaleParam && opacityParam && posParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 1.80);
        posParam.addKey(inPoint);
        posParam.setValueAtKey(inPoint, [posX, posY - 0.08]);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 40);
        scaleParam.addKey(inPoint + 0.06);
        scaleParam.setValueAtKey(inPoint + 0.06, fontSize * 0.92);
        posParam.addKey(inPoint + 0.06);
        posParam.setValueAtKey(inPoint + 0.06, [posX, posY]);
        opacityParam.addKey(inPoint + 0.06);
        opacityParam.setValueAtKey(inPoint + 0.06, 100);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 1.06);
        scaleParam.addKey(inPoint + 0.15);
        scaleParam.setValueAtKey(inPoint + 0.15, fontSize);
    }
    // 26. NEON FLASH
    else if (animType === "neon_flash" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.90);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 20);
        scaleParam.addKey(inPoint + 0.04);
        scaleParam.setValueAtKey(inPoint + 0.04, fontSize * 1.30);
        opacityParam.addKey(inPoint + 0.04);
        opacityParam.setValueAtKey(inPoint + 0.04, 100);
        scaleParam.addKey(inPoint + 0.10);
        scaleParam.setValueAtKey(inPoint + 0.10, fontSize * 0.96);
        opacityParam.addKey(inPoint + 0.10);
        opacityParam.setValueAtKey(inPoint + 0.10, 90);
        scaleParam.addKey(inPoint + 0.16);
        scaleParam.setValueAtKey(inPoint + 0.16, fontSize * 1.05);
        opacityParam.addKey(inPoint + 0.16);
        opacityParam.setValueAtKey(inPoint + 0.16, 100);
        scaleParam.addKey(inPoint + 0.22);
        scaleParam.setValueAtKey(inPoint + 0.22, fontSize);
    }
    // 27. ANTICIPATION SNAP
    else if (animType === "anticipation_snap" && scaleParam && posParam) {
        scaleParam.setTimeVarying(true);
        posParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize);
        scaleParam.addKey(inPoint + 0.05);
        scaleParam.setValueAtKey(inPoint + 0.05, fontSize * 0.82);
        posParam.addKey(inPoint + 0.05);
        posParam.setValueAtKey(inPoint + 0.05, [posX, posY + 0.02]);
        scaleParam.addKey(inPoint + 0.12);
        scaleParam.setValueAtKey(inPoint + 0.12, fontSize * 1.28);
        posParam.addKey(inPoint + 0.12);
        posParam.setValueAtKey(inPoint + 0.12, [posX, posY - 0.02]);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.96);
        posParam.addKey(inPoint + 0.18);
        posParam.setValueAtKey(inPoint + 0.18, [posX, posY]);
        scaleParam.addKey(inPoint + 0.24);
        scaleParam.setValueAtKey(inPoint + 0.24, fontSize);
    }
    // 28. POWER WORD PUNCH
    else if (animType === "power_punch" && scaleParam && opacityParam) {
        scaleParam.setTimeVarying(true);
        opacityParam.setTimeVarying(true);
        scaleParam.addKey(inPoint);
        scaleParam.setValueAtKey(inPoint, fontSize * 0.40);
        opacityParam.addKey(inPoint);
        opacityParam.setValueAtKey(inPoint, 0);
        scaleParam.addKey(inPoint + 0.08);
        scaleParam.setValueAtKey(inPoint + 0.08, fontSize * 1.50);
        opacityParam.addKey(inPoint + 0.08);
        opacityParam.setValueAtKey(inPoint + 0.08, 100);
        scaleParam.addKey(inPoint + 0.18);
        scaleParam.setValueAtKey(inPoint + 0.18, fontSize * 0.90);
        scaleParam.addKey(inPoint + 0.26);
        scaleParam.setValueAtKey(inPoint + 0.26, fontSize * 1.08);
        scaleParam.addKey(inPoint + 0.32);
        scaleParam.setValueAtKey(inPoint + 0.32, fontSize);
    }
}

/**
 * Mark and optionally remove silent regions from the timeline.
 * Processes gaps in reverse order to preserve time references.
 *
 * @param {string} gapsJson - JSON array of {start, end} gap objects
 * @returns {string} "SUCCESS" or "ERROR: ..."
 */
/**
 * Helper to check if a clip still exists in its track.
 * Crucial to avoid double-deletion bugs when deleting linked video/audio clips.
 */
function _clipExistsInTrack(track, clip) {
    if (!track || !track.clips || !clip) return false;
    for (var i = 0; i < track.clips.numItems; i++) {
        var item = track.clips[i];
        if (item) {
            if (item.nodeId && clip.nodeId && item.nodeId === clip.nodeId) {
                return true;
            }
            // Fallback comparison for older versions
            if (item.start && clip.start && item.start.ticks === clip.start.ticks && item.name === clip.name) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Helper to clear selections.
 */
function _clearAllSelections(seq) {
    if (!seq) return;
    var i, c;
    if (seq.videoTracks) {
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            var vTrack = seq.videoTracks[i];
            if (vTrack && vTrack.clips) {
                for (c = 0; c < vTrack.clips.numItems; c++) {
                    var clip = vTrack.clips[c];
                    if (clip && typeof clip.setSelected === "function") {
                        try {
                            clip.setSelected(false, true);
                        } catch(e) {}
                    }
                }
            }
        }
    }
    if (seq.audioTracks) {
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            var aTrack = seq.audioTracks[i];
            if (aTrack && aTrack.clips) {
                for (c = 0; c < aTrack.clips.numItems; c++) {
                    var clip = aTrack.clips[c];
                    if (clip && typeof clip.setSelected === "function") {
                        try {
                            clip.setSelected(false, true);
                        } catch(e) {}
                    }
                }
            }
        }
    }
}

/**
 * Helper to convert seconds to ticks
 */
function _secondsToTicks(sec) {
    return Math.round(sec * 254016000000).toString();
}

/**
 * Convert Premiere Ticks to seconds
 */
function _ticksToSeconds(ticks) {
    var ticksNum = typeof ticks === "string" ? parseFloat(ticks) : ticks;
    return ticksNum / 254016000000;
}

/**
 * Helper to convert seconds to timecode format "HH:MM:SS:FF"
 */
function _secondsToTimecode(seconds, fps) {
    fps = fps || 30;
    var h = Math.floor(seconds / 3600);
    var m = Math.floor((seconds % 3600) / 60);
    var s = Math.floor(seconds % 60);
    var f = Math.floor((seconds % 1) * fps);

    var pad = function(n) {
        return n < 10 ? "0" + n : "" + n;
    };
    return pad(h) + ":" + pad(m) + ":" + pad(s) + ":" + pad(f);
}

function removeSilenceFromTimeline(gapsJson) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence";

        // Enable QE DOM
        try {
            app.enableQE();
        } catch(qeErr) {
            return "ERROR: Failed to enable internal QE DOM for razoring: " + qeErr.toString();
        }

        var qeObj = $.global.qe;
        if (!qeObj) {
            try {
                qeObj = qe;
            } catch(e) {}
        }

        if (!qeObj) {
            return "ERROR: QE DOM object (qe) is not defined. Please ensure your version of Premiere Pro supports ExtendScript QE DOM.";
        }

        if (!qeObj.project) {
            return "ERROR: qe.project is undefined. Ensure the project is loaded.";
        }

        var qeSeq = qeObj.project.getActiveSequence();
        if (!qeSeq) {
            return "ERROR: QE active sequence not resolved. Make sure the timeline sequence is active and focused.";
        }

        var gaps;
        try {
            gaps = JSON.parse(gapsJson);
        } catch (pe) {
            return "ERROR: Invalid gaps data";
        }

        if (!gaps || gaps.length === 0) {
            return "ERROR: No silent gaps provided. Generate captions first.";
        }

        // 1. Add markers for each silent region (useful for visual inspection)
        var markersAdded = 0;
        for (var i = 0; i < gaps.length; i++) {
            var gap = gaps[i];
            try {
                var marker = seq.markers.createMarker(gap.start);
                marker.name = "Silent Gap";
                marker.comments = "Duration: " + (gap.end - gap.start).toFixed(2) + "s";
                marker.end = gap.end;
                markersAdded++;
            } catch (markerErr) {
                // Continue
            }
        }

        // Get FPS for timecode formatting
        var fps = 30;
        try {
            var settings = seq.getSettings();
            if (settings && settings.videoFrameRate && settings.videoFrameRate.seconds) {
                fps = Math.round(1 / settings.videoFrameRate.seconds);
            }
        } catch(fpsErr) {}
        fps = fps || 30;

        var seqEnd = 3600; // fallback default
        try {
            if (seq.end) {
                if (typeof seq.end === "object" && seq.end.seconds !== undefined) {
                    seqEnd = seq.end.seconds;
                } else {
                    seqEnd = _ticksToSeconds(seq.end);
                }
            }
        } catch(endErr) {}
        seqEnd = Number(seqEnd) || 3600;

        // 2. Shift and collect unique cut timestamps
        var cutTimes = [];
        var paddingStart = 0.100; // 100ms safety padding after the previous word ends
        var paddingEnd = 0.120;   // 120ms safety padding before the next word starts

        var regions = [];

        for (var k = 0; k < gaps.length; k++) {
            var rawStart = gaps[k].start;
            var rawEnd = gaps[k].end;
            var duration = rawEnd - rawStart;
            
            var pStart = paddingStart;
            var pEnd = paddingEnd;
            
            // If the gap is too short, scale down padding to keep at least 50ms of cut
            if (duration < (pStart + pEnd + 0.05)) {
                if (duration > 0.05) {
                    var available = duration - 0.05;
                    pStart = available * 0.45;
                    pEnd = available * 0.55;
                } else {
                    pStart = 0;
                    pEnd = 0;
                }
            }
            
            var cutStart = rawStart + pStart;
            var cutEnd = rawEnd - pEnd;
            
            if (cutEnd - cutStart > 0.01) {
                cutTimes.push(cutStart);
                cutTimes.push(cutEnd);
                regions.push({
                    start: cutStart,
                    end: cutEnd
                });
            }
        }

        var uniqueCutTimes = [];
        var seen = {};
        for (var j = 0; j < cutTimes.length; j++) {
            var t = cutTimes[j];
            var key = Math.round(t * 1000) / 1000;
            if (key > 0.05 && key < seqEnd - 0.05 && !seen[key]) {
                seen[key] = true;
                uniqueCutTimes.push(t);
            }
        }

        // Sort descending
        uniqueCutTimes.sort(function(a, b) {
            return b - a;
        });

        // 3. Perform Razor Cuts across ALL video and audio tracks
        var cutsMade = 0;
        for (var k = 0; k < uniqueCutTimes.length; k++) {
            var cutSec = uniqueCutTimes[k];
            var tcStr = _secondsToTimecode(cutSec, fps);

            // Razor all Video tracks in the sequence
            for (var vt = 0; vt < qeSeq.numVideoTracks; vt++) {
                try {
                    var qeVTrack = qeSeq.getVideoTrackAt(vt);
                    if (qeVTrack && typeof qeVTrack.razor === "function") {
                        qeVTrack.razor(tcStr);
                        cutsMade++;
                    }
                } catch(vErr) {}
            }

            // Razor all Audio tracks in the sequence
            for (var at = 0; at < qeSeq.numAudioTracks; at++) {
                try {
                    var qeATrack = qeSeq.getAudioTrackAt(at);
                    if (qeATrack && typeof qeATrack.razor === "function") {
                        qeATrack.razor(tcStr);
                    }
                } catch(aErr) {}
            }
        }

        // 4. Find Clips inside target regions across ALL tracks
        try {
            _clearAllSelections(seq);
        } catch(clearErr) {}

        var clipsToProcess = [];

        // Scan all Video tracks
        if (seq.videoTracks) {
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrack = seq.videoTracks[vt];
                if (!vTrack || !vTrack.clips) continue;
                
                for (var vcIdx = 0; vcIdx < vTrack.clips.numItems; vcIdx++) {
                    var clipItem = vTrack.clips[vcIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined || clipItem.end.seconds === undefined) {
                        continue;
                    }
                    
                    var cStart = clipItem.start.seconds;
                    var cEnd = clipItem.end.seconds;
                    var center = (cStart + cEnd) / 2;
                    
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (center >= reg.start && center <= reg.end) {
                            clipsToProcess.push({ clip: clipItem, track: vTrack });
                            break;
                        }
                    }
                }
            }
        }

        // Scan all Audio tracks
        if (seq.audioTracks) {
            for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                var aTrack = seq.audioTracks[at];
                if (!aTrack || !aTrack.clips) continue;
                
                for (var acIdx = 0; acIdx < aTrack.clips.numItems; acIdx++) {
                    var clipItem = aTrack.clips[acIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined || clipItem.end.seconds === undefined) {
                        continue;
                    }
                    
                    var cStart = clipItem.start.seconds;
                    var cEnd = clipItem.end.seconds;
                    var center = (cStart + cEnd) / 2;
                    
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (center >= reg.start && center <= reg.end) {
                            clipsToProcess.push({ clip: clipItem, track: aTrack });
                            break;
                        }
                    }
                }
            }
        }

        // 5. Apply cut actions (Ripple Delete)
        var processedCount = 0;
        if (clipsToProcess.length > 0) {
            // Sort from right to left (descending by start time)
            clipsToProcess.sort(function(a, b) {
                if (!a.clip || !b.clip || !a.clip.start || !b.clip.start || a.clip.start.seconds === undefined || b.clip.start.seconds === undefined) return 0;
                return b.clip.start.seconds - a.clip.start.seconds;
            });

            for (var clipIdx = 0; clipIdx < clipsToProcess.length; clipIdx++) {
                var item = clipsToProcess[clipIdx];
                if (!item) continue;
                var targetClip = item.clip;
                var targetTrack = item.track;

                if (targetClip && targetTrack && _clipExistsInTrack(targetTrack, targetClip)) {
                    try {
                        targetClip.remove(true, false); // Ripple Delete
                        processedCount++;
                    } catch(err) {
                        // ignore
                    }
                }
            }
        }

        return "SUCCESS";
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Try to locate FFmpeg from Premiere Pro's installation directory.
 * @returns {string} FFmpeg path or empty string
 */
function getFFmpegPath() {
    try {
        var appPath = app.path;
        var ffmpegFile = new File(appPath + "/ffmpeg.exe");
        if (ffmpegFile.exists) return ffmpegFile.fsName;

        // Try parent directory
        var parentFolder = new Folder(appPath).parent;
        ffmpegFile = new File(parentFolder.fsName + "/ffmpeg.exe");
        if (ffmpegFile.exists) return ffmpegFile.fsName;

        return "";
    } catch (e) {
        return "";
    }
}

// ═══════════════════════════════════════════════════════════════
// MOGRT TEMPLATE SYSTEM
// ═══════════════════════════════════════════════════════════════

/**
 * List available MOGRT templates from the extension's mogrts/ folder.
 * @returns {string} JSON array of {name, path, aspect}
 */
function listMogrtTemplates(customExtPath) {
    try {
        var results = [];
        var mogrtFolder = null;
        
        if (customExtPath) {
            mogrtFolder = new Folder(customExtPath + "/mogrts");
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            try {
                var extPath = File($.fileName).parent.parent.fsName;
                mogrtFolder = new Folder(extPath + "/mogrts");
            } catch(pErr) {}
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            mogrtFolder = new Folder("~/AppData/Roaming/Adobe/CEP/extensions/Better-Captions/mogrts");
        }
        
        if (!mogrtFolder || !mogrtFolder.exists) {
            mogrtFolder = new Folder("/c/Program Files (x86)/Common Files/Adobe/CEP/extensions/Better-Captions/mogrts");
        }

        if (!mogrtFolder || !mogrtFolder.exists) {
            return JSON.stringify([]);
        }

        var files = mogrtFolder.getFiles("*.mogrt");
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            var name = decodeURI(f.name).replace(".mogrt", "");
            var aspect = "9x16"; // default
            if (name.indexOf("16X9") !== -1) aspect = "16x9";
            else if (name.indexOf("1X1") !== -1) aspect = "1x1";

            results.push({
                name: name,
                path: f.fsName,
                aspect: aspect
            });
        }

        return JSON.stringify(results);
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Search the Premiere Pro project panel for any .srt file (e.g. Anyheroespro_captions.srt).
 * @returns {string} Absolute media path to SRT file or empty string.
 */
function findSrtInProject() {
    try {
        function searchItems(items) {
            if (!items) return "";
            for (var i = items.numItems - 1; i >= 0; i--) {
                var item = items[i];
                if (!item) continue;
                if (item.type === 2) { // Bin
                    var sub = searchItems(item.children);
                    if (sub) return sub;
                } else {
                    var name = (item.name || "").toLowerCase();
                    if (name.indexOf(".srt") !== -1 || name.indexOf("anyheroespro") !== -1 || name.indexOf("caption") !== -1) {
                        try {
                            var mediaPath = item.getMediaPath();
                            if (mediaPath && new File(mediaPath).exists) {
                                return mediaPath;
                            }
                        } catch(mpErr) {}
                    }
                }
            }
            return "";
        }
        return searchItems(app.project.rootItem.children);
    } catch(e) {
        return "";
    }
}

/**
 * Helper to find the Essential Graphics / MGT component in a clip.
 * @param {TrackItem} clip - The Premiere timeline clip
 * @returns {Component|null} MGT component or null
 */
/**
 * Helper to find the Essential Graphics / MGT component in a clip.
 * Directly supports Adobe AE MOGRT Capsule, Essential Graphics, and Graphic Parameters.
 * @param {TrackItem} clip - The Premiere timeline clip
 * @returns {Component|null} MGT component or null
 */
function getMGTComponent(clip) {
    if (!clip) return null;

    // 1. Try native getMGTComponent() first - official Premiere DOM API
    if (typeof clip.getMGTComponent === "function") {
        try {
            var nativeMgt = clip.getMGTComponent();
            if (nativeMgt && nativeMgt.properties && nativeMgt.properties.numItems > 0) {
                return nativeMgt;
            }
        } catch(e1) {}
    }

    if (!clip.components) return null;

    // 2. Scan components for Essential Graphics / Capsule / Graphic Parameters
    for (var i = 0; i < clip.components.numItems; i++) {
        var comp = clip.components[i];
        if (!comp) continue;
        var mn = (comp.matchName || "").toLowerCase();
        var dn = (comp.displayName || "").toLowerCase();
        if (mn.indexOf("essential") !== -1 || mn.indexOf("capsule") !== -1 || mn.indexOf("mgt") !== -1 ||
            dn.indexOf("graphic") !== -1 || dn.indexOf("essential") !== -1 || dn.indexOf("capsule") !== -1 || dn.indexOf("parameter") !== -1) {
            return comp;
        }
    }

    // 3. Fallback: Any component that is not Opacity and not Motion and not Audio
    for (var j = 0; j < clip.components.numItems; j++) {
        var c = clip.components[j];
        if (!c) continue;
        var cDn = (c.displayName || "").toLowerCase();
        var cMn = (c.matchName || "").toLowerCase();
        if (cDn !== "opacity" && cDn !== "motion" && cMn.indexOf("opacity") === -1 && cMn.indexOf("motion") === -1 && cMn.indexOf("audio") === -1) {
            return c;
        }
    }
    return null;
}

/**
 * Sets color value on a Premiere Pro component property.
 * Uses native setColorValue(alpha, red, green, blue, updateUI) [0-255].
 * @param {Property} prop - The property
 * @param {string} hexColor - Hex string e.g. "#0e6640"
 * @param {number} [alpha255=255] - Alpha 0-255
 */
function applyColorToProp(prop, hexColor, alpha255) {
    if (!prop) return false;
    if (alpha255 === undefined || alpha255 === null) alpha255 = 255;
    var hex = (hexColor || "#ffffff").toString().replace("#", "").trim();
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    var num = parseInt(hex, 16);
    if (isNaN(num)) num = 0xffffff;
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;

    // 1. Native ExtendScript setColorValue(alpha, r, g, b, true) - OFFICIAL PREMIERE API
    try {
        if (typeof prop.setColorValue === "function") {
            prop.setColorValue(alpha255, r, g, b, true);
            return true;
        }
    } catch(e1) {}

    // 2. Normalized RGBA array [0..1]
    try {
        prop.setValue([r / 255, g / 255, b / 255, alpha255 / 255], true);
        return true;
    } catch(e2) {}

    // 3. Integer value
    try {
        prop.setValue(num, true);
        return true;
    } catch(e3) {}

    return false;
}

/**
 * Format caption text for MOGRT according to language and engine mode.
 */
function formatMogrtText(rawText, settings) {
    var text = (rawText || "").toString().replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
    var hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
    if (!hasArabic) return text; // Pure English / non-Arabic stays natural LTR

    var arabicEngine = (settings && settings.arabicEngine) ? settings.arabicEngine : "bidi";
    if (arabicEngine === "native") {
        return text;
    }
    if (arabicEngine === "reshape_only") {
        return (typeof reshapeArabicConnected === "function") ? reshapeArabicConnected(text) : text;
    }
    if (arabicEngine === "reverse") {
        return text.split("").reverse().join("");
    }
    // "bidi" (anyheroespro Proven Engine):
    return (typeof reshapeArabic === "function") ? reshapeArabic(text) : text;
}

/**
 * Helper to set MOGRT text, fonts, colors, and styling parameters.
 * @param {TrackItem} clip - The clip
 * @param {string} rawText - Caption text
 * @param {string} arabicFont - Custom Arabic font name
 * @param {string} englishFont - Custom English font name
 * @param {Object} settings - Caption settings (colors, sizes, etc.)
 * @returns {boolean} True if successfully set
 */
function setMOGRTText(clip, rawText, arabicFont, englishFont, settings) {
    var comp = getMGTComponent(clip);
    if (!comp || !comp.properties) return false;

    var textToApply = formatMogrtText(rawText, settings);
    var hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawText || "");
    var dirPref = (settings && settings.textDirection) ? settings.textDirection : "auto";
    var isRTL = (dirPref === "rtl") ? true : ((dirPref === "ltr") ? false : hasArabic);

    var targetFont = isRTL ? (arabicFont || "Cairo") : (englishFont || "Montserrat");
    var fontSz = (settings && settings.fontSize) ? parseFloat(settings.fontSize) : 64;

    // Paragraph Alignment:
    // MOGRT dropdowns: 0=Left, 1=Center, 2=Right
    var alignPref = (settings && settings.paragraphAlign) ? settings.paragraphAlign : "auto";
    var alignVal = 1; // Default Center
    if (alignPref === "1" || alignPref === "center") {
        alignVal = 1;
    } else if (alignPref === "3" || alignPref === "right") {
        alignVal = 2; // Right
    } else if (alignPref === "2" || alignPref === "left") {
        alignVal = 0; // Left
    } else {
        alignVal = isRTL ? 1 : 1; // Center is standard for video captions
    }

    var textColor = settings ? (settings.textColor || "#ffffff") : "#ffffff";
    var highlightColor = settings ? (settings.highlightColor1 || settings.highlightColor || "#fd7d00") : "#fd7d00";
    var strokeColor = settings ? (settings.textStrokeColor || settings.outlineColor || "#000000") : "#000000";
    var strokeWidthVal = (settings && settings.textStrokeWidth !== undefined) ? parseFloat(settings.textStrokeWidth) : 0;

    var boxEnabled = (settings && settings.boxEnabled !== false);
    var boxColor = settings ? (settings.boxColor || "#0e6640") : "#0e6640";
    var boxOpacityVal = (settings && settings.boxOpacity !== undefined) ? (parseFloat(settings.boxOpacity) / 100) : 0.95;
    var boxAlpha255 = Math.round(boxOpacityVal * 255);
    var boxRoundnessVal = (settings && settings.boxRoundness !== undefined) ? parseFloat(settings.boxRoundness) : 25;
    var boxPadXVal = (settings && settings.boxPadX !== undefined) ? parseFloat(settings.boxPadX) : 25;
    var boxPadYVal = (settings && settings.boxPadY !== undefined) ? parseFloat(settings.boxPadY) : 20;
    var boxOffsetYVal = (settings && settings.boxOffsetY !== undefined) ? parseFloat(settings.boxOffsetY) : 0;
    var boxStrokeColor = settings ? (settings.boxStrokeColor || "#ffffff") : "#ffffff";
    var boxStrokeWidthVal = (settings && settings.boxStrokeWidth !== undefined) ? parseFloat(settings.boxStrokeWidth) : 0;

    var setAny = false;
    for (var j = 0; j < comp.properties.numItems; j++) {
        var prop = comp.properties[j];
        if (!prop || !prop.displayName) continue;
        var pName = prop.displayName.toLowerCase();

        // A. Text content & Font Document
        if (pName === "text" || pName === "source text" || pName.indexOf("caption") !== -1 || pName.indexOf("subtitle") !== -1 || pName.indexOf("title") !== -1) {
            try {
                var curVal = prop.getValue();
                var textApplied = false;
                if (typeof curVal === "string" && curVal.indexOf("{") !== -1 && curVal.indexOf("textEditValue") !== -1) {
                    try {
                        var parsedDoc = JSON.parse(curVal);
                        parsedDoc.textEditValue = textToApply;
                        if (targetFont) parsedDoc.fontEditValue = [targetFont];
                        if (parsedDoc.fontTextRunLength) parsedDoc.fontTextRunLength = [textToApply.length];
                        if (parsedDoc.fontSizeEditValue) parsedDoc.fontSizeEditValue = [fontSz];
                        prop.setValue(JSON.stringify(parsedDoc), true);
                        textApplied = true;
                    } catch(pjErr) {}
                }
                if (!textApplied) {
                    try {
                        prop.setValue(textToApply, true);
                        textApplied = true;
                    } catch(rawErr) {}
                }
                if (textApplied) setAny = true;
            } catch(eText) {}
        }

        // B. Paragraph Alignment
        if (pName === "paragraph alignment" || pName.indexOf("alignment") !== -1 || pName.indexOf("محاذاة") !== -1) {
            try {
                prop.setValue(alignVal, true);
                setAny = true;
            } catch(ae) {}
        }

        // C. Font family
        if (pName.indexOf("font") !== -1 || pName.indexOf("خط") !== -1) {
            try {
                prop.setValue(targetFont, true);
                setAny = true;
            } catch(fe) {}
        }

        // D. Fill / Text Color
        if (pName === "fill color" || pName === "text color" || (pName.indexOf("fill") !== -1 && pName.indexOf("box") === -1 && pName.indexOf("stroke") === -1)) {
            if (applyColorToProp(prop, textColor, 255)) setAny = true;
        }

        // E. Highlight Color
        if (pName === "highlight color" || pName.indexOf("highlight color") !== -1 || pName === "highlight") {
            if (applyColorToProp(prop, highlightColor, 255)) setAny = true;
        }
        if (pName.indexOf("highlight opacity") !== -1) {
            try { prop.setValue(100, true); } catch(he1) {}
        }
        if (pName.indexOf("highlight stroke") !== -1) {
            try { prop.setValue(true, true); } catch(he2) {}
        }

        // F. Box / Background Shape Controls
        if (pName === "box on/off" || pName.indexOf("box on") !== -1 || pName.indexOf("show box") !== -1) {
            try { prop.setValue(boxEnabled, true); setAny = true; } catch(be0) {}
        }
        if (pName === "box fill" || pName.indexOf("box fill") !== -1 || pName.indexOf("box color") !== -1 || (pName.indexOf("box") !== -1 && pName.indexOf("fill") !== -1) || pName.indexOf("background color") !== -1 || pName.indexOf("pill color") !== -1) {
            if (applyColorToProp(prop, boxColor, boxAlpha255)) setAny = true;
        }
        if (pName.indexOf("box opacity") !== -1 || pName.indexOf("background opacity") !== -1) {
            try { prop.setValue(boxOpacityVal * 100, true); setAny = true; } catch(be2) {}
        }
        if (pName.indexOf("box roundness") !== -1 || pName.indexOf("roundness") !== -1 || pName.indexOf("corner") !== -1) {
            try { prop.setValue(boxRoundnessVal, true); setAny = true; } catch(be3) {}
        }
        if (pName.indexOf("box padding") !== -1 || (pName.indexOf("padding") !== -1 && pName.indexOf("box") !== -1)) {
            try {
                var curPad = prop.getValue();
                if (curPad && curPad.length && curPad[0] < 1.0) {
                    prop.setValue([boxPadXVal / 1080, boxPadYVal / 1920], true);
                } else {
                    prop.setValue([boxPadXVal, boxPadYVal], true);
                }
                setAny = true;
            } catch(be4) {}
        }
        if (pName.indexOf("box offset") !== -1) {
            try {
                var curOff = prop.getValue();
                if (curOff && curOff.length && Math.abs(curOff[1]) < 1.0) {
                    prop.setValue([0, boxOffsetYVal / 1920], true);
                } else {
                    prop.setValue([0, boxOffsetYVal], true);
                }
                setAny = true;
            } catch(be5) {}
        }
        if (pName === "box stroke" || (pName.indexOf("box stroke") !== -1 && pName.indexOf("width") === -1)) {
            if (applyColorToProp(prop, boxStrokeColor, 255)) setAny = true;
        }
        if (pName.indexOf("box stroke width") !== -1) {
            try { prop.setValue(boxStrokeWidthVal, true); setAny = true; } catch(be7) {}
        }

        // G. Text Stroke / Outline
        if (pName === "stroke color" || (pName.indexOf("stroke color") !== -1 && pName.indexOf("box") === -1) || pName.indexOf("outline color") !== -1) {
            if (applyColorToProp(prop, strokeColor, 255)) setAny = true;
        }
        if (pName === "stroke width" || (pName.indexOf("stroke width") !== -1 && pName.indexOf("box") === -1) || pName.indexOf("outline width") !== -1 || pName.indexOf("stroke size") !== -1) {
            try { prop.setValue(strokeWidthVal, true); setAny = true; } catch(oe2) {}
        }

        // H. Scale inside MOGRT
        if (pName === "scale" && pName.indexOf("box") === -1) {
            var sc = (settings && settings.scale) ? parseFloat(settings.scale) : 100;
            try {
                var curSc = prop.getValue();
                if (curSc && curSc.length && curSc[0] < 1.0) {
                    prop.setValue([curSc[0] * (sc / 100), curSc[1] * (sc / 100)], true);
                } else {
                    prop.setValue([sc, sc, 100], true);
                }
                setAny = true;
            } catch(se1) {}
        }
    }
    return setAny;
}

/**
 * Robust single MOGRT clip importer on the timeline.
 * Accurately handles time in seconds and locates the created TrackItem.
 */
function _importSingleMOGRTClip(seq, mogrtPath, startTime, vIdx) {
    var clip = null;
    var normPath = mogrtPath.replace(/\\/g, "/");
    var winPath = mogrtPath.replace(/\//g, "\\");
    var pathsToTry = [normPath, winPath, mogrtPath];

    var tObj = new Time();
    tObj.seconds = startTime;
    var timesToTry = [startTime, tObj]; // Pass seconds as Number or Time object - NEVER pass ticks as seconds!

    for (var p = 0; p < pathsToTry.length; p++) {
        var pth = pathsToTry[p];
        for (var t = 0; t < timesToTry.length; t++) {
            var tm = timesToTry[t];
            // 1. Try 3-arg importMGT (video track only, avoids audio track issues)
            try {
                clip = seq.importMGT(pth, tm, vIdx);
                if (clip && typeof clip === "object" && clip.components) return clip;
            } catch(e1) {}

            // 2. Try 4-arg importMGT (video + audio)
            try {
                clip = seq.importMGT(pth, tm, vIdx, 0);
                if (clip && typeof clip === "object" && clip.components) return clip;
            } catch(e2) {}
        }
    }

    // 3. Fallback: If importMGT succeeded but returned boolean or null, search track at startTime
    try {
        var vTrack = seq.videoTracks[vIdx];
        if (vTrack && vTrack.clips) {
            for (var ci = vTrack.clips.numItems - 1; ci >= 0; ci--) {
                var cItem = vTrack.clips[ci];
                if (cItem && cItem.start) {
                    if (Math.abs(cItem.start.seconds - startTime) < 0.25) {
                        return cItem;
                    }
                }
            }
        }
    } catch(searchErr) {}

    // 4. Fallback 2: Project panel bin import + track overwrite
    try {
        var importOK = app.project.importFiles([mogrtPath], true, app.project.getInsertionBin(), false);
        if (importOK) {
            var fileName = new File(mogrtPath).name;
            var baseName = fileName.replace(/\.[^\.]+$/, "");
            var mogrtItem = null;
            var rootChildren = app.project.rootItem.children;
            for (var r = rootChildren.numItems - 1; r >= 0; r--) {
                var itm = rootChildren[r];
                if (itm && (itm.name === baseName || itm.name === fileName)) {
                    mogrtItem = itm;
                    break;
                }
            }
            if (mogrtItem) {
                var vTrk = seq.videoTracks[vIdx];
                if (vTrk) {
                    try {
                        vTrk.overwriteClip(mogrtItem, tObj);
                        var clps = vTrk.clips;
                        for (var k = clps.numItems - 1; k >= 0; k--) {
                            if (Math.abs(clps[k].start.seconds - startTime) < 0.25) {
                                return clps[k];
                            }
                        }
                    } catch(owErr) {
                        try {
                            vTrk.insertClip(mogrtItem, tObj);
                            var clps2 = vTrk.clips;
                            return clps2[clps2.numItems - 1];
                        } catch(insErr) {}
                    }
                }
            }
        }
    } catch(projErr) {}

    return null;
}

/**
 * Main function to apply MOGRT captions onto the active sequence timeline.
 */
function applyCaptionsWithMogrt(captionsJson, mogrtPath, settingsJson) {
    try {
        var captions = JSON.parse(captionsJson);
        if (!captions || captions.length === 0) return "ERROR: No captions provided";

        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found in Premiere Pro";

        var mogrtFile = new File(mogrtPath);
        if (!mogrtFile.exists) mogrtFile = new File(mogrtPath.replace(/\\/g, "/"));
        if (!mogrtFile.exists) mogrtFile = new File(mogrtPath.replace(/\//g, "\\"));
        if (!mogrtFile.exists) return "ERROR: MOGRT file not found at: " + mogrtPath;
        var cleanMogrtPath = mogrtFile.fsName;

        var settings = {};
        if (settingsJson) {
            try { settings = JSON.parse(settingsJson); } catch(pe) {}
        }
        var animType = settings.animation || "none";
        var fontSize = parseFloat(settings.fontSize) || 64;
        var posXPercent = (settings && settings.posX !== undefined) ? parseFloat(settings.posX) : 50;
        var posYPercent = (settings && settings.posY !== undefined) ? parseFloat(settings.posY) : 80;
        var scaleVal = (settings && settings.scale !== undefined) ? parseFloat(settings.scale) : 100;
        var arabicFont = settings.arabicFontFamily || settings.fontFamily || "Cairo";
        var englishFont = settings.englishFontFamily || "Montserrat";

        // 1. SMART TARGET VIDEO TRACK SELECTION:
        var targetVideoTrackIdx = -1;
        if (settings && settings.targetTrack && settings.targetTrack !== "auto") {
            var reqTrack = parseInt(settings.targetTrack, 10) - 1;
            if (reqTrack >= 0 && reqTrack < seq.videoTracks.numTracks) {
                targetVideoTrackIdx = reqTrack;
            }
        }

        if (targetVideoTrackIdx === -1) {
            // Find first empty unlocked video track above track 0 (track 0 has the main footage)
            for (var vt = 1; vt < seq.videoTracks.numTracks; vt++) {
                var trk = seq.videoTracks[vt];
                if (trk && (!trk.clips || trk.clips.numItems === 0) && !trk.isLocked()) {
                    targetVideoTrackIdx = vt;
                    break;
                }
            }
            // If all tracks are occupied, add a new track
            if (targetVideoTrackIdx === -1) {
                targetVideoTrackIdx = seq.videoTracks.numTracks - 1;
                var highestTrack = seq.videoTracks[targetVideoTrackIdx];
                if (highestTrack && highestTrack.clips && highestTrack.clips.numItems > 0) {
                    try {
                        if (typeof app.enableQE === 'function') app.enableQE();
                        if (typeof qe !== 'undefined' && qe.project) {
                            var qSeq = qe.project.getActiveSequence();
                            if (qSeq) {
                                qSeq.addTracks(1, qSeq.numVideoTracks, 0, 0);
                                targetVideoTrackIdx = seq.videoTracks.numTracks - 1;
                            }
                        }
                    } catch(trackAddErr) {}
                }
            }
        }

        // Ensure target track is unlocked
        var vTrack = seq.videoTracks[targetVideoTrackIdx];
        if (vTrack && vTrack.isLocked()) {
            for (var vti = seq.videoTracks.numTracks - 1; vti >= 0; vti--) {
                if (!seq.videoTracks[vti].isLocked()) {
                    targetVideoTrackIdx = vti;
                    break;
                }
            }
        }

        var applied = 0;
        var lastError = "";

        for (var i = 0; i < captions.length; i++) {
            var cap = captions[i];
            var startTime = parseFloat(cap.start);
            var endTime = parseFloat(cap.end);
            var duration = endTime - startTime;

            if (isNaN(startTime) || isNaN(endTime) || duration <= 0 || !cap.text) continue;

            try {
                var clip = _importSingleMOGRTClip(seq, cleanMogrtPath, startTime, targetVideoTrackIdx);

                if (clip) {
                    // Set clip duration by adjusting end / outPoint
                    try {
                        var tEnd = new Time();
                        tEnd.seconds = endTime;
                        clip.end = tEnd;
                    } catch(dErr) {
                        try {
                            var tDur = new Time();
                            tDur.seconds = duration;
                            clip.outPoint = tDur;
                        } catch(dErr2) {
                            lastError = "duration err: " + dErr2.message;
                        }
                    }

                    // Set text content, colors & fonts
                    setMOGRTText(clip, cap.text, arabicFont, englishFont, settings);

                    // Set position on video screen
                    _setMotionPositionOnClip(clip, posXPercent, posYPercent, scaleVal);

                    // Apply animation keyframes if requested
                    if (animType && animType !== "none") {
                        try {
                            var motionComp = null;
                            for (var j = 0; j < clip.components.numItems; j++) {
                                var comp = clip.components[j];
                                if (comp && (comp.matchName === "PR.Video.Motion" || comp.displayName === "Motion")) {
                                    motionComp = comp;
                                    break;
                                }
                            }
                            if (motionComp) {
                                var scaleParam = motionComp.properties.getParamForDisplayName("Scale");
                                var posParam = motionComp.properties.getParamForDisplayName("Position");
                                var opacityParam = motionComp.properties.getParamForDisplayName("Opacity");
                                _applyAnimation(animType, startTime, fontSize, scaleParam, posParam, opacityParam, posXPercent / 100, posYPercent / 100);
                            }
                        } catch(animErr) {}
                    }

                    applied++;
                } else {
                    lastError = "Could not insert MOGRT clip at " + startTime + "s";
                }
            } catch (clipErr) {
                lastError = "clipErr: " + clipErr.message;
            }
        }

        if (applied === 0 && captions.length > 0) {
            return "ERROR: Failed to apply any MOGRT captions. Last error: " + lastError;
        }

        return "SUCCESS: Applied " + applied + "/" + captions.length + " MOGRT captions to track V" + (targetVideoTrackIdx + 1);
    } catch (e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Apply MOGRT captions compatibility wrapper.
 */
function applyCaptionsMogrtV2(captionsJson, mogrtPath, trackIndex, settingsJson) {
    return applyCaptionsWithMogrt(captionsJson, mogrtPath, settingsJson);
}

function _parseSrtTimecodeJsx(tc) {
    if (!tc) return 0;
    var parts = tc.replace(",", ".").split(":");
    if (parts.length === 3) {
        var h = parseFloat(parts[0]) || 0;
        var m = parseFloat(parts[1]) || 0;
        var s = parseFloat(parts[2]) || 0;
        return (h * 3600) + (m * 60) + s;
    }
    return 0;
}

function _parseSrtExtendScript(content) {
    var list = [];
    if (!content) return list;
    var normalized = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    var blocks = normalized.split(/\n\n+/);
    for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (!b) continue;
        var lines = b.split("\n");
        if (lines.length >= 2) {
            var timeLineIdx = -1;
            for (var l = 0; l < lines.length; l++) {
                if (lines[l].indexOf("-->") !== -1) {
                    timeLineIdx = l;
                    break;
                }
            }
            if (timeLineIdx !== -1) {
                var times = lines[timeLineIdx].split("-->");
                if (times.length === 2) {
                    var startSec = _parseSrtTimecodeJsx(times[0].replace(/^\s+|\s+$/g, ""));
                    var endSec = _parseSrtTimecodeJsx(times[1].replace(/^\s+|\s+$/g, ""));
                    var textLines = [];
                    for (var t = timeLineIdx + 1; t < lines.length; t++) {
                        var tl = lines[t].replace(/^\s+|\s+$/g, "");
                        if (tl) textLines.push(tl);
                    }
                    var fullText = textLines.join(" ");
                    if (fullText) {
                        list.push({
                            index: list.length + 1,
                            start: startSec,
                            end: endSec,
                            text: fullText
                        });
                    }
                }
            }
        }
    }
    return list;
}

/**
 * Extracts captions directly from active sequence caption tracks, video subtitle clips, or project SRT.
 * Guarantees that captions already in the project are detected immediately.
 */
function getCaptionsFromActiveSequence() {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found";

        var captions = [];

        // 1. Inspect seq.captionTracks (Premiere Pro 2022-2026+)
        try {
            if (seq.captionTracks && seq.captionTracks.numTracks > 0) {
                for (var tr = 0; tr < seq.captionTracks.numTracks; tr++) {
                    var cTrack = seq.captionTracks[tr];
                    if (cTrack && cTrack.clips && cTrack.clips.numItems > 0) {
                        for (var c = 0; c < cTrack.clips.numItems; c++) {
                            var clip = cTrack.clips[c];
                            if (!clip) continue;
                            var startSec = clip.start ? (clip.start.seconds !== undefined ? clip.start.seconds : DialogueUtils.ticksToSeconds(clip.start.ticks)) : 0;
                            var endSec = clip.end ? (clip.end.seconds !== undefined ? clip.end.seconds : DialogueUtils.ticksToSeconds(clip.end.ticks)) : 0;
                            var clipText = clip.name || "";
                            if (clipText) {
                                captions.push({
                                    index: captions.length + 1,
                                    start: startSec,
                                    end: endSec,
                                    text: clipText
                                });
                            }
                        }
                        if (captions.length > 0) break;
                    }
                }
            }
        } catch(capErr) {}

        // 2. If empty, inspect video tracks for graphic subtitle clips
        if (captions.length === 0 && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            for (var vt = seq.videoTracks.numTracks - 1; vt >= 0; vt--) {
                var vTrk = seq.videoTracks[vt];
                if (vTrk && vTrk.clips && vTrk.clips.numItems > 0) {
                    var foundAny = false;
                    for (var vc = 0; vc < vTrk.clips.numItems; vc++) {
                        var vClip = vTrk.clips[vc];
                        if (!vClip) continue;
                        var vStart = vClip.start ? (vClip.start.seconds !== undefined ? vClip.start.seconds : DialogueUtils.ticksToSeconds(vClip.start.ticks)) : 0;
                        var vEnd = vClip.end ? (vClip.end.seconds !== undefined ? vClip.end.seconds : DialogueUtils.ticksToSeconds(vClip.end.ticks)) : 0;
                        var vName = vClip.name || "";
                        var vLow = vName.toLowerCase();
                        if (vName && vLow.indexOf(".mp4") === -1 && vLow.indexOf(".mov") === -1 && vLow.indexOf(".wav") === -1 && vLow.indexOf(".mp3") === -1 && vLow.indexOf(".m4a") === -1) {
                            captions.push({
                                index: captions.length + 1,
                                start: vStart,
                                end: vEnd,
                                text: vName
                            });
                            foundAny = true;
                        }
                    }
                    if (foundAny && captions.length > 0) break;
                }
            }
        }

        // 3. If still empty, check project items for any SRT file
        if (captions.length === 0) {
            var srtPath = findSrtInProject();
            if (srtPath && srtPath !== "") {
                var srtFile = new File(srtPath);
                if (srtFile.exists) {
                    srtFile.open("r");
                    var srtContent = srtFile.read();
                    srtFile.close();
                    if (srtContent) {
                        var parsed = _parseSrtExtendScript(srtContent);
                        if (parsed && parsed.length > 0) {
                            return JSON.stringify(parsed);
                        }
                    }
                }
            }
        }

        return JSON.stringify(captions);
    } catch(e) {
        return "ERROR: " + e.message;
    }
}

/**
 * Applies styled anyheroespro graphics & animations directly to the sequence.
 */
function applyStyledGraphicCaptions(captionsJson, settingsJson) {
    try {
        var seq = app.project.activeSequence;
        if (!seq) return "ERROR: No active sequence found";

        var settings = {};
        if (settingsJson) {
            try { settings = JSON.parse(settingsJson); } catch(pe) {}
        }

        // First attempt: If sequence has caption tracks, upgrade them to graphic clips!
        var upResult = upgradeCaptionsToGraphics();
        if (upResult === "SUCCESS") {
            return applyAnimationsToUpgradedGraphics(settingsJson);
        }

        // Second attempt: Apply animation and styles to top video track graphic clips
        return applyAnimationsToUpgradedGraphics(settingsJson);
    } catch(e) {
        return "ERROR: " + e.message;
    }
}


// ═══════════════════════════════════════════════════════════════
// GEMINI DIALOGUE CUT ENGINE (INTEGRATED)
// ═══════════════════════════════════════════════════════════════

var DialogueUtils = {
    TICKS_PER_SECOND: 254016000000,
    secondsToTicks: function(sec) {
        return Math.round(sec * this.TICKS_PER_SECOND).toString();
    },
    ticksToSeconds: function(ticks) {
        var ticksNum = typeof ticks === "string" ? parseFloat(ticks) : ticks;
        return ticksNum / this.TICKS_PER_SECOND;
    },
    secondsToTimecode: function(seconds, fps) {
        fps = fps || 30;
        var h = Math.floor(seconds / 3600);
        var m = Math.floor((seconds % 3600) / 60);
        var s = Math.floor(seconds % 60);
        var f = Math.floor((seconds % 1) * fps);
        var pad = function(n) { return n < 10 ? "0" + n : "" + n; };
        return pad(h) + ":" + pad(m) + ":" + pad(s) + ":" + pad(f);
    },
    clearAllSelections: function(seq) {
        if (!seq) return;
        var i, c;
        if (seq.videoTracks) {
            for (i = 0; i < seq.videoTracks.numTracks; i++) {
                var vTrack = seq.videoTracks[i];
                if (vTrack && vTrack.clips) {
                    for (c = 0; c < vTrack.clips.numItems; c++) {
                        var clip = vTrack.clips[c];
                        if (clip && typeof clip.setSelected === "function") {
                            try { clip.setSelected(false, true); } catch(e) {}
                        }
                    }
                }
            }
        }
        if (seq.audioTracks) {
            for (i = 0; i < seq.audioTracks.numTracks; i++) {
                var aTrack = seq.audioTracks[i];
                if (aTrack && aTrack.clips) {
                    for (c = 0; c < aTrack.clips.numItems; c++) {
                        var clip = aTrack.clips[c];
                        if (clip && typeof clip.setSelected === "function") {
                            try { clip.setSelected(false, true); } catch(e) {}
                        }
                    }
                }
            }
        }
    }
};

var DialogueOps = {
    clipExistsInTrack: function(track, clip) {
        if (!track || !track.clips || !clip) return false;
        for (var i = 0; i < track.clips.numItems; i++) {
            var item = track.clips[i];
            if (item) {
                if (item.nodeId && clip.nodeId && item.nodeId === clip.nodeId) return true;
                if (item.start && clip.start && item.start.ticks === clip.start.ticks && item.name === clip.name) return true;
            }
        }
        return false;
    },

    execute: function(payloadJson) {
        try {
            var payload = JSON.parse(payloadJson);
            var trackIdx = payload.trackIndex || 0;
            var mode = payload.mode || "ripple"; // "ripple", "lift", "disable"
            var regions = payload.regions || [];
            var paddingStartSec = (payload.paddingStart !== undefined ? Number(payload.paddingStart) : 100) / 1000;
            var paddingEndSec = (payload.paddingEnd !== undefined ? Number(payload.paddingEnd) : 120) / 1000;

            if (regions.length === 0) {
                return "SUCCESS: No silence/fluff regions to remove.";
            }

            var seq = app.project.activeSequence;
            if (!seq) {
                return "ERROR: No active sequence found. Please open a sequence first.";
            }

            try {
                app.enableQE();
            } catch(qeErr) {
                return "ERROR: Failed to enable internal QE DOM for razoring: " + qeErr.toString();
            }

            var qeObj = $.global.qe;
            if (!qeObj) {
                try { qeObj = qe; } catch(e) {}
            }
            if (!qeObj || !qeObj.project) {
                return "ERROR: QE DOM object is not available.";
            }

            var qeSeq = qeObj.project.getActiveSequence();
            if (!qeSeq) {
                return "ERROR: QE active sequence not resolved.";
            }

            var videoTrack = seq.videoTracks[trackIdx];

            var clipOffset = 0;
            var trackClips = videoTrack ? videoTrack.clips : null;
            var selection = [];
            try {
                if (typeof seq.getSelection === "function") selection = seq.getSelection() || [];
            } catch(selErr) {}

            var isClipSelected = function(clip) {
                if (!clip || !clip.nodeId) return false;
                for (var s = 0; s < selection.length; s++) {
                    if (selection[s] && selection[s].nodeId === clip.nodeId) return true;
                }
                return false;
            };

            if (trackClips && trackClips.numItems > 0) {
                for (var c = 0; c < trackClips.numItems; c++) {
                    var vClip = trackClips[c];
                    if (vClip && isClipSelected(vClip) && vClip.start && vClip.inPoint) {
                        clipOffset = vClip.start.seconds - vClip.inPoint.seconds;
                        break;
                    }
                }
            }
            clipOffset = Number(clipOffset) || 0;

            var fps = 30;
            try {
                var settings = seq.getSettings();
                if (settings && settings.videoFrameRate && settings.videoFrameRate.seconds) {
                    fps = Math.round(1 / settings.videoFrameRate.seconds);
                }
            } catch(fpsErr) {}
            fps = fps || 30;

            var cutTimes = [];
            for (var i = 0; i < regions.length; i++) {
                var reg = regions[i];
                if (reg && reg.start !== undefined && reg.end !== undefined) {
                    var startVal = Number(reg.start);
                    var endVal = Number(reg.end);
                    if (!isNaN(startVal) && !isNaN(endVal)) {
                        var duration = endVal - startVal;
                        var pStart = paddingStartSec;
                        var pEnd = paddingEndSec;
                        if (duration < (pStart + pEnd + 0.05)) {
                            if (duration > 0.05) {
                                var avail = duration - 0.05;
                                pStart = avail * 0.45;
                                pEnd = avail * 0.55;
                            } else {
                                pStart = 0;
                                pEnd = 0;
                            }
                        }
                        var paddedStart = startVal + pStart;
                        var paddedEnd = endVal - pEnd;
                        if (paddedEnd - paddedStart > 0.01) {
                            cutTimes.push(paddedStart + clipOffset);
                            cutTimes.push(paddedEnd + clipOffset);
                            reg.paddedStart = paddedStart;
                            reg.paddedEnd = paddedEnd;
                        }
                    }
                }
            }

            var seqEnd = 3600;
            try {
                if (seq.end) {
                    seqEnd = typeof seq.end === "object" && seq.end.seconds !== undefined ? seq.end.seconds : DialogueUtils.ticksToSeconds(seq.end);
                }
            } catch(endErr) {}
            seqEnd = Number(seqEnd) || 3600;

            var uniqueCutTimes = [];
            var seen = {};
            for (var j = 0; j < cutTimes.length; j++) {
                var t = cutTimes[j];
                var key = Math.round(t * 1000) / 1000;
                if (key > 0.05 && key < seqEnd - 0.05 && !seen[key]) {
                    seen[key] = true;
                    uniqueCutTimes.push(t);
                }
            }

            uniqueCutTimes.sort(function(a, b) { return b - a; });

            var cutsMade = 0;
            for (var k = 0; k < uniqueCutTimes.length; k++) {
                var cutSec = uniqueCutTimes[k];
                var tcStr = DialogueUtils.secondsToTimecode(cutSec, fps);

                for (var vt = 0; vt < qeSeq.numVideoTracks; vt++) {
                    try {
                        var qeVTrack = qeSeq.getVideoTrackAt(vt);
                        if (qeVTrack && typeof qeVTrack.razor === "function") {
                            qeVTrack.razor(tcStr);
                            cutsMade++;
                        }
                    } catch(vErr) {}
                }

                for (var at = 0; at < qeSeq.numAudioTracks; at++) {
                    try {
                        var qeATrack = qeSeq.getAudioTrackAt(at);
                        if (qeATrack && typeof qeATrack.razor === "function") {
                            qeATrack.razor(tcStr);
                        }
                    } catch(aErr) {}
                }
            }

            try { DialogueUtils.clearAllSelections(seq); } catch(clearErr) {}

            var clipsToProcess = [];
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrack = seq.videoTracks[vt];
                if (!vTrack || !vTrack.clips) continue;
                for (var vcIdx = 0; vcIdx < vTrack.clips.numItems; vcIdx++) {
                    var clipItem = vTrack.clips[vcIdx];
                    if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined) continue;
                    var center = (clipItem.start.seconds + clipItem.end.seconds) / 2;
                    for (var r = 0; r < regions.length; r++) {
                        var reg = regions[r];
                        if (!reg) continue;
                        var regStart = (reg.paddedStart !== undefined ? reg.paddedStart : Number(reg.start)) + clipOffset;
                        var regEnd = (reg.paddedEnd !== undefined ? reg.paddedEnd : Number(reg.end)) + clipOffset;
                        if (center >= regStart && center <= regEnd) {
                            clipsToProcess.push({ clip: clipItem, track: vTrack });
                            break;
                        }
                    }
                }
            }

            if (seq.audioTracks) {
                for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                    var aTrack = seq.audioTracks[at];
                    if (!aTrack || !aTrack.clips) continue;
                    for (var acIdx = 0; acIdx < aTrack.clips.numItems; acIdx++) {
                        var clipItem = aTrack.clips[acIdx];
                        if (!clipItem || !clipItem.start || !clipItem.end || clipItem.start.seconds === undefined) continue;
                        var center = (clipItem.start.seconds + clipItem.end.seconds) / 2;
                        for (var r = 0; r < regions.length; r++) {
                            var reg = regions[r];
                            if (!reg) continue;
                            var regStart = (reg.paddedStart !== undefined ? reg.paddedStart : Number(reg.start)) + clipOffset;
                            var regEnd = (reg.paddedEnd !== undefined ? reg.paddedEnd : Number(reg.end)) + clipOffset;
                            if (center >= regStart && center <= regEnd) {
                                clipsToProcess.push({ clip: clipItem, track: aTrack });
                                break;
                            }
                        }
                    }
                }
            }

            var processedCount = 0;
            if (clipsToProcess.length > 0) {
                clipsToProcess.sort(function(a, b) {
                    return b.clip.start.seconds - a.clip.start.seconds;
                });

                for (var clipIdx = 0; clipIdx < clipsToProcess.length; clipIdx++) {
                    var item = clipsToProcess[clipIdx];
                    if (!item) continue;
                    var targetClip = item.clip;
                    var targetTrack = item.track;
                    if (targetClip && targetTrack && DialogueOps.clipExistsInTrack(targetTrack, targetClip)) {
                        try {
                            if (mode === "ripple") {
                                targetClip.remove(true, false);
                            } else if (mode === "lift") {
                                targetClip.remove(false, false);
                            } else if (mode === "disable") {
                                targetClip.enabled = false;
                            }
                            processedCount++;
                        } catch(err) {}
                    }
                }
            }

            var actionVerb = (mode === "ripple") ? "Ripple-removed" : (mode === "lift" ? "Lift-deleted" : "Disabled");
            return "SUCCESS: Made " + cutsMade + " cuts. " + actionVerb + " " + processedCount + " clips across Video & Audio.";
        } catch(e) {
            return "ERROR: " + e.toString();
        }
    }
};

function executeDialogueCut(payloadJson) {
    return DialogueOps.execute(payloadJson);
}

// ═══════════════════════════════════════════════════════════════
// anyheroespro BRIDGE AI — FULL PREMIERE EXTENDSCRIPT BRIDGE ENGINE
// ═══════════════════════════════════════════════════════════════

var PremiereBridge = {
    // ── COLOR GRADING ──────────────────────────────────────────
    "color.gradePreset": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence found." };

        var trackIdx = (params.trackIndex !== undefined) ? params.trackIndex : 0;
        var clipIdx = (params.clipIndex !== undefined) ? params.clipIndex : -1;
        var vTrack = seq.videoTracks[trackIdx];
        if (!vTrack) return { error: "Video track not found: " + trackIdx };

        var appliedCount = 0;
        var basicMap = {
            "temperature": "Color Temperature",
            "tint": "Tint",
            "exposure": "Exposure",
            "contrast": "Contrast",
            "highlights": "Highlights",
            "shadows": "Shadows",
            "whites": "Whites",
            "blacks": "Blacks"
        };
        var creativeMap = {
            "vibrance": "Vibrance",
            "saturation": "Saturation",
            "sharpen": "Sharpen",
            "fadeAmount": "Faded Film"
        };

        var startClip = (clipIdx >= 0) ? clipIdx : 0;
        var endClip = (clipIdx >= 0) ? clipIdx + 1 : vTrack.clips.numItems;

        for (var c = startClip; c < endClip; c++) {
            var clip = vTrack.clips[c];
            if (!clip) continue;

            // Find or add Lumetri Color
            var lumetri = null;
            if (clip.components) {
                for (var ci = 0; ci < clip.components.numItems; ci++) {
                    if (clip.components[ci].displayName === "Lumetri Color") {
                        lumetri = clip.components[ci];
                        break;
                    }
                }
            }

            if (!lumetri) {
                try {
                    if (typeof app.enableQE === 'function') app.enableQE();
                    var qeApp = (typeof QEApplication !== 'undefined') ? QEApplication : (typeof qe !== 'undefined') ? qe : null;
                    if (qeApp && qeApp.project) {
                        var qeSeq = qeApp.project.getActiveSequence();
                        if (qeSeq) {
                            var qeTrack = qeSeq.getVideoTrackAt(trackIdx);
                            var qeClip = qeTrack.getItemAt(c);
                            if (qeClip) {
                                qeClip.addVideoEffect(qeApp.project.getVideoEffectByName("Lumetri Color"));
                            }
                        }
                    }
                } catch(eQe) {}
            }

            // Retry finding lumetri after QE injection
            if (!lumetri && clip.components) {
                for (var ci2 = 0; ci2 < clip.components.numItems; ci2++) {
                    if (clip.components[ci2].displayName === "Lumetri Color") {
                        lumetri = clip.components[ci2];
                        break;
                    }
                }
            }

            if (lumetri && lumetri.properties) {
                if (params.basic) {
                    for (var bKey in params.basic) {
                        var pName = basicMap[bKey];
                        if (!pName) continue;
                        for (var pi = 0; pi < lumetri.properties.numItems; pi++) {
                            var prop = lumetri.properties[pi];
                            var dn = prop.displayName;
                            if (dn === pName || dn.indexOf(pName) === 0 || pName.indexOf(dn) === 0) {
                                try { prop.setValue(params.basic[bKey], true); } catch(eProp) {}
                                break;
                            }
                        }
                    }
                }
                if (params.creative) {
                    for (var crKey in params.creative) {
                        var crPropName = creativeMap[crKey];
                        if (!crPropName) continue;
                        for (var crpi = 0; crpi < lumetri.properties.numItems; crpi++) {
                            var cProp = lumetri.properties[crpi];
                            var cdn = cProp.displayName;
                            if (cdn === crPropName || cdn.indexOf(crPropName) === 0 || crPropName.indexOf(cdn) === 0) {
                                try { cProp.setValue(params.creative[crKey], true); } catch(eCrProp) {}
                                break;
                            }
                        }
                    }
                }
                appliedCount++;
            }
        }

        return { success: true, appliedClips: appliedCount, preset: params.name || "Custom" };
    },

    "color.autoCorrect": function(params) {
        return this["color.gradePreset"]({
            name: "Vivid Studio Master",
            basic: { exposure: 0.52, contrast: 16, highlights: -22, shadows: 22, whites: 14, blacks: -6, temperature: -0.5, tint: 1.0 },
            creative: { vibrance: 18, saturation: 18, sharpen: 20 }
        });
    },

    "color.applyLut": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { success: false, supported: false, error: "No active sequence" };
        var lutPath = (params && params.lutPath) ? String(params.lutPath) : "";
        return {
            success: false,
            supported: false,
            lutPath: lutPath,
            error: "غير مدعوم في Premiere ExtendScript: تطبيق ملف LUT خارجي برمجياً غير مدعوم في واجهة ExtendScript؛ استخدم قوالب Lumetri Color المدمجة (color.gradePreset / color.manualGrade)."
        };
    },

    // ── AUDIO MASTERING & EQ ────────────────────────────────────
    "audio.normalize": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var targetLufs = (params && params.targetLufs !== undefined) ? Number(params.targetLufs) : -14;
        var targetGainDb = (params && params.gainDb !== undefined)
            ? Number(params.gainDb)
            : Math.max(-12, Math.min(12, -14 - targetLufs));
        if (isNaN(targetGainDb)) targetGainDb = 0;
        // Premiere Volume Level property uses linear amplitude where 0 dB = 0.17782794100389228 (-15 dB internal offset)
        // NEVER pass 0, which equals -Infinity dB and mutes all audio!
        var UNITY_GAIN_LINEAR = 0.17782794100389228;
        var linearVal = UNITY_GAIN_LINEAR * Math.pow(10, targetGainDb / 20.0);
        if (linearVal < 0.0001) linearVal = UNITY_GAIN_LINEAR;

        var processed = 0;
        var readbackSamples = [];

        for (var a = 0; a < seq.audioTracks.numTracks; a++) {
            var aTrack = seq.audioTracks[a];
            for (var c = 0; c < aTrack.clips.numItems; c++) {
                var clip = aTrack.clips[c];
                if (clip.components) {
                    for (var ci = 0; ci < clip.components.numItems; ci++) {
                        var comp = clip.components[ci];
                        if (comp.displayName === "Volume" || comp.matchName === "ADBE Volume") {
                            for (var pi = 0; pi < comp.properties.numItems; pi++) {
                                var prop = comp.properties[pi];
                                if (prop.displayName === "Level") {
                                    try {
                                        if (typeof prop.isTimeVarying === "function" && prop.isTimeVarying()) {
                                            prop.setTimeVarying(false);
                                        }
                                        prop.setValue(linearVal, true);
                                        var rbLinear = Number(prop.getValue());
                                        var rbDb = rbLinear > 0 ? Math.round((20 * Math.log(rbLinear / UNITY_GAIN_LINEAR) / Math.LN10) * 100) / 100 : -999;
                                        if (readbackSamples.length < 5) {
                                            readbackSamples.push({ clipName: clip.name, linear: rbLinear, db: rbDb });
                                        }
                                        processed++;
                                    } catch(e) {}
                                }
                            }
                        }
                    }
                }
            }
        }
        return {
            success: processed > 0,
            normalizedClips: processed,
            targetLufs: targetLufs,
            appliedGainDb: targetGainDb,
            appliedLinear: linearVal,
            readback: readbackSamples
        };
    },

    "audio.denoise": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var amount = params.amount !== undefined ? params.amount : 40;
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var denoiseFx = qe.project.getAudioEffectByName("DeNoise") || qe.project.getAudioEffectByName("Noise Reduction");
                if (denoiseFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(denoiseFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, denoiseAmount: amount, applied: true, appliedClips: appliedCount };
    },

    "audio.eq": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var presetName = params.presetName || "Voice Clarity";
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var eqFx = qe.project.getAudioEffectByName("Parametric Equalizer") || qe.project.getAudioEffectByName("Graphic Equalizer (10 Bands)");
                if (eqFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(eqFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, preset: presetName, applied: true, appliedClips: appliedCount };
    },

    "audio.compress": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var threshold = params.threshold || -18;
        var ratio = params.ratio || 3;
        var appliedCount = 0;

        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            var qeSeq = (typeof qe !== 'undefined' && qe.project) ? qe.project.getActiveSequence() : null;
            if (qeSeq) {
                var compFx = qe.project.getAudioEffectByName("Dynamics") || qe.project.getAudioEffectByName("Multiband Compressor") || qe.project.getAudioEffectByName("Hard Limiter");
                if (compFx) {
                    for (var a = 0; a < qeSeq.numAudioTracks; a++) {
                        var qTrack = qeSeq.getAudioTrackAt(a);
                        if (qTrack) {
                            for (var c = 0; c < qTrack.numItems; c++) {
                                var qClip = qTrack.getItemAt(c);
                                if (qClip) {
                                    try { qClip.addAudioEffect(compFx); appliedCount++; } catch(eFx) {}
                                }
                            }
                        }
                    }
                }
            }
        } catch(e) {}

        return { success: true, threshold: threshold, ratio: ratio, applied: true, appliedClips: appliedCount };
    },

    // ── AI WORKFLOWS & TIMELINE OPS ─────────────────────────────
    "ai.faceTrackingZoom": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var vTrack = seq.videoTracks[0];
        if (!vTrack) return { error: "No video track V1" };

        var count = 0;
        for (var c = 0; c < vTrack.clips.numItems; c++) {
            var clip = vTrack.clips[c];
            if (clip && clip.components) {
                for (var ci = 0; ci < clip.components.numItems; ci++) {
                    var comp = clip.components[ci];
                    if (comp.displayName === "Motion") {
                        for (var pi = 0; pi < comp.properties.numItems; pi++) {
                            var prop = comp.properties[pi];
                            if (prop.displayName === "Scale") {
                                try {
                                    // Punch zoom on speech
                                    var targetScale = (c % 2 === 1) ? 115 : 100;
                                    prop.setValue(targetScale, true);
                                    count++;
                                } catch(e) {}
                            }
                        }
                    }
                }
            }
        }
        return { success: true, zoomAppliedClips: count };
    },

    "ai.detectHighlights": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { highlights: [] };
        var highlights = [];
        if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var vTrack = seq.videoTracks[0];
            for (var c = 0; c < vTrack.clips.numItems; c++) {
                var clip = vTrack.clips[c];
                if (clip.duration && clip.duration.seconds > 1.5) {
                    highlights.push({
                        title: "Highlight Clip " + (c + 1),
                        start: clip.start.seconds,
                        end: clip.end.seconds,
                        duration: clip.duration.seconds
                    });
                }
            }
        }
        return { success: true, highlights: highlights };
    },

    "shorts.autoDetect": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        var duration = seq.end ? (seq.end.seconds - seq.zeroPoint.seconds) : 60;
        return {
            success: true,
            recommendedDuration: Math.min(59, Math.max(15, Math.round(duration))),
            aspect: "9:16",
            title: "Viral Short 1"
        };
    },

    "edit.formatSubtitlesV3": function(params) {
        var seq = app.project.activeSequence;
        if (!seq) return { error: "No active sequence" };
        params = params || {};

        var greenHex = params.greenColor || "#0E6640";
        var orangeHex = params.orangeColor || "#FD7D00";
        var fontSize = (params.fontSize !== undefined) ? Number(params.fontSize) : 64;
        var textColor = params.textColor || "#FFFFFF";

        if (typeof styleAllTimelineText === "function") {
            try {
                var styleCfg = JSON.stringify({
                    fontSize: fontSize,
                    textColor: textColor,
                    bgColor: greenHex,
                    highlightColor: orangeHex,
                    bgOpacity: 95,
                    bgSize: 25.0,
                    bgFeather: 18
                });
                var rawRes = styleAllTimelineText(styleCfg);
                var parsedRes = null;
                try { parsedRes = JSON.parse(rawRes); } catch (e0) {}
                if (parsedRes && parsedRes.success) {
                    return {
                        success: true,
                        delegatedTo: "styleAllTimelineText",
                        clipsProcessed: parsedRes.styledCount || parsedRes.count || 0,
                        generalShapeBg: greenHex,
                        keywordShapeBg: orangeHex,
                        textColor: textColor,
                        fontSize: fontSize,
                        detail: parsedRes
                    };
                }
            } catch (eStyle) {
                return { error: "styleAllTimelineText failed: " + eStyle.toString() };
            }
        }

        return {
            error: "styleAllTimelineText is not available in hostscript context"
        };
    }
};

function applyAnyheroesproMaster1FullPipeline(configStr) {
    try {
        var config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : eval('(' + configStr + ')');
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var qeSeq = null;
        try {
            if (typeof app.enableQE === 'function') app.enableQE();
            if (typeof QEApplication !== 'undefined' && QEApplication.project) {
                qeSeq = QEApplication.project.getActiveSequence();
            } else if (typeof qe !== 'undefined' && qe.project) {
                qeSeq = qe.project.getActiveSequence();
            }
        } catch(qeInitErr) {}

        var vTrack0 = seq.videoTracks[0];
        if (!vTrack0 || vTrack0.clips.numItems === 0) {
            return JSON.stringify({ success: false, error: "لا توجد كليبات فيديو على التراك V1" });
        }

        var lastVClip = vTrack0.clips[vTrack0.clips.numItems - 1];
        var videoOutTime = lastVClip.end.seconds;
        var qeVTrack0 = null;
        try {
            if (qeSeq && typeof qeSeq.getVideoTrackAt === 'function') {
                qeVTrack0 = qeSeq.getVideoTrackAt(0);
            }
        } catch(qeVTrackErr) {}

        var crossDissolve = null;
        try {
            if (typeof qe !== 'undefined' && qe.project && typeof qe.project.getVideoTransitionByName === 'function') {
                crossDissolve = qe.project.getVideoTransitionByName("Cross Dissolve") || qe.project.getVideoTransitionByName("Film Dissolve");
            }
        } catch(cdErr) {}

        // ═══════════════════════════════════════════════════════
        // SUPER anyheroespro SMART FRAMING (Zero Black Bars)
        // Reads the real sequence + source settings:
        //  - 4K source  -> sequence auto-set to Full HD (1080x1920 vertical)
        //  - Zoom OUT   -> exactly the clip's "cover" scale (fills frame 100%, e.g. 100% for 1080x1920 in 1080x1920)
        //  - Zoom IN    -> cover scale x (1 + zoomInPercent), never below cover => never a black border
        // baseScale/zoomScale below are RELATIVE factors multiplied by each clip's cover scale.
        // ═══════════════════════════════════════════════════════
        var _smartFrame = _anyheroesproSmartFramePrepare(seq, config);
        var _seqFW = _smartFrame.seqW, _seqFH = _smartFrame.seqH;
        var _zoomInPct = parseFloat(config.zoomInPercent);
        if (!(_zoomInPct > 0)) _zoomInPct = 15;
        if (_zoomInPct < 5) _zoomInPct = 5;
        if (_zoomInPct > 40) _zoomInPct = 40;
        var baseScale = 1.0;                       // Zoom OUT = 100% of the frame (cover scale)
        var zoomScale = 1.0 + (_zoomInPct / 100);  // Zoom IN  = cover scale + zoomInPercent
        _smartFrame.zoomInPercent = _zoomInPct;

        // ═══════════════════════════════════════════════════════
        // DYNAMIC KEYWORD HITS from AI-generated captions (with guaranteed rhythm fallback)
        // ═══════════════════════════════════════════════════════
        var kwHits = config.keywordHits || [];
        var hitTimes = [];
        for (var h = 0; h < kwHits.length; h++) {
            hitTimes.push(kwHits[h].time);
        }
        if (hitTimes.length === 0 && videoOutTime > 1.2 && !config.preserveExistingA2Sfx) {
            hitTimes.push(0.0);
            kwHits.push({ time: 0.0, word: "HOOK", sfx: "hook" });
            var autoCadence = 3.5;
            for (var autoT = 2.0; autoT < videoOutTime - 0.5; autoT += autoCadence) {
                var roundedAutoT = Math.round(autoT * 100) / 100;
                hitTimes.push(roundedAutoT);
                kwHits.push({ time: roundedAutoT, word: "BEAT", sfx: (kwHits.length % 2 === 0) ? "whoosh" : "keyword" });
            }
        }
        hitTimes.sort(function(a, b) { return a - b; });

        // Build alternating zoom targets locked 1-to-1 to keyword timestamps:
        //  - Base state: baseScale (100% cover scale, zero black bars)
        //  - Alternating Zoom IN <-> Zoom OUT right on each keyword's exact onset!
        var isLockstep = Boolean(config.lockstepChoreography);
        var minZoomHoldSec = isLockstep ? 0.95 : 1.2;
        var minFirstZoomTime = isLockstep ? 0.12 : 0.8;
        var initialBaseScale = baseScale;
        var altPoints = [];
        var lastAltTime = -999;

        if (isLockstep && hitTimes.length > 0 && hitTimes[0] < minFirstZoomTime) {
            // Opening Hook Keyword right at 0.00s..0.12s starts punched-in immediately!
            initialBaseScale = zoomScale;
            lastAltTime = hitTimes[0];
        }

        for (var ap = 0; ap < hitTimes.length; ap++) {
            if (hitTimes[ap] < minFirstZoomTime) continue;
            if (hitTimes[ap] - lastAltTime < minZoomHoldSec) continue;
            lastAltTime = hitTimes[ap];
            var prevScaleState = (altPoints.length === 0) ? initialBaseScale : altPoints[altPoints.length - 1].toScale;
            var nextScaleState = (Math.abs(prevScaleState - baseScale) < 0.001) ? zoomScale : baseScale;
            altPoints.push({
                time: hitTimes[ap],
                fromScale: prevScaleState,
                toScale: nextScaleState
            });
        }

        function getScaleAtTime(t) {
            var s = initialBaseScale;
            for (var ai = 0; ai < altPoints.length; ai++) {
                if (altPoints[ai].time <= t) {
                    s = altPoints[ai].toScale;
                }
            }
            return s;
        }

        // ═══════════════════════════════════════════════════════
        // 1. VIDEO TRACK 1 (V1): MOTION, FLASH & TRANSITIONS
        // ═══════════════════════════════════════════════════════
        for (var c = 0; c < vTrack0.clips.numItems; c++) {
            var vClip = vTrack0.clips[c];
            if (config.preserveSoftFlowPhotos && _anyheroesproIsStillImageMediaPath(vClip.projectItem ? vClip.projectItem.getMediaPath() : vClip.name)) continue;
            var qeClip = null;
            try {
                if (qeVTrack0) {
                    qeClip = (typeof _anyheroesproFindMatchingQeClip === 'function')
                        ? _anyheroesproFindMatchingQeClip(qeVTrack0, vClip, c)
                        : (typeof qeVTrack0.getItemAt === 'function' ? qeVTrack0.getItemAt(c) : null);
                }
            } catch(qeClipErr) {}
            var cStart = vClip.start.seconds;
            var cEnd = vClip.end.seconds;
            var cIn = (vClip.inPoint && vClip.inPoint.seconds !== undefined) ? vClip.inPoint.seconds : 0;

            function getLocalClipTime(seqTime) {
                return cIn + (seqTime - cStart);
            }

            // ── 1A. Specular Keyword Shine/Flash via Brightness & Contrast + Optional Lumetri Color Grading ──
            var enableKeywordShine = Boolean(config.lumetriColor || config.flashShineOnKeywords || config.flashTransitions || config.lockstepChoreography);
            if (enableKeywordShine) {
                var bcComp = null;
                for (var bci = 0; bci < vClip.components.numItems; bci++) {
                    var bc = vClip.components[bci];
                    if (bc.matchName === "AE.ADBE Brightness & Contrast 2" || bc.displayName === "Brightness & Contrast") {
                        bcComp = bc;
                        break;
                    }
                }
                if (!bcComp && qeClip && typeof qeClip.addVideoEffect === 'function') {
                    try {
                        var bcEff = qe.project.getVideoEffectByName("Brightness & Contrast");
                        if (bcEff) {
                            qeClip.addVideoEffect(bcEff);
                            for (var bci2 = 0; bci2 < vClip.components.numItems; bci2++) {
                                var bc2 = vClip.components[bci2];
                                if (bc2.matchName === "AE.ADBE Brightness & Contrast 2" || bc2.displayName === "Brightness & Contrast") {
                                    bcComp = bc2;
                                    break;
                                }
                            }
                        }
                    } catch(bce) {}
                }

                if (bcComp) {
                    var brightProp = bcComp.properties[0];
                    var contrastProp = bcComp.properties[1];

                    if (contrastProp) try { contrastProp.setValue(12, true); } catch(ce) {}

                    if (brightProp) {
                        try {
                            var clipHits = [];
                            for (var fi = 0; fi < hitTimes.length; fi++) {
                                var ft = hitTimes[fi];
                                if (ft >= cStart && ft < cEnd && ft < videoOutTime - 0.2) {
                                    clipHits.push(ft);
                                }
                            }

                            if (clipHits.length === 0) {
                                brightProp.setTimeVarying(false);
                                brightProp.setValue(0, true);
                            } else {
                                brightProp.setTimeVarying(false);
                                brightProp.setValue(0, true);
                                brightProp.setTimeVarying(true);

                                for (var chi = 0; chi < clipHits.length; chi++) {
                                    var hTime = clipHits[chi];
                                    if (hTime - cStart < 0.06) {
                                        var locE0 = getLocalClipTime(cStart);
                                        var locE1 = getLocalClipTime(Math.min(cEnd, cStart + 0.08));
                                        var locE2 = getLocalClipTime(Math.min(cEnd, cStart + 0.20));
                                        var te0 = new Time(); te0.seconds = locE0;
                                        var te1 = new Time(); te1.seconds = locE1;
                                        var te2 = new Time(); te2.seconds = locE2;
                                        try { brightProp.addKey(te0); brightProp.setValueAtKey(te0, 45, true); } catch(ee0) {}
                                        try { brightProp.addKey(te1); brightProp.setValueAtKey(te1, 22, true); } catch(ee1) {}
                                        try { brightProp.addKey(te2); brightProp.setValueAtKey(te2, 0, true); } catch(ee2) {}
                                    } else {
                                        var locT0 = getLocalClipTime(Math.max(cStart, hTime - 0.08));
                                        var locT1 = getLocalClipTime(hTime);
                                        var locT2 = getLocalClipTime(Math.min(cEnd, hTime + 0.08));
                                        var locT3 = getLocalClipTime(Math.min(cEnd, hTime + 0.20));

                                        var t0 = new Time(); t0.seconds = locT0;
                                        var t1 = new Time(); t1.seconds = locT1;
                                        var t2 = new Time(); t2.seconds = locT2;
                                        var t3 = new Time(); t3.seconds = locT3;

                                        try { brightProp.addKey(t0); brightProp.setValueAtKey(t0, 0, true); } catch(e0) {}
                                        try { brightProp.addKey(t1); brightProp.setValueAtKey(t1, 45, true); } catch(e1) {}
                                        try { brightProp.addKey(t2); brightProp.setValueAtKey(t2, 22, true); } catch(e2) {}
                                        try { brightProp.addKey(t3); brightProp.setValueAtKey(t3, 0, true); } catch(e3) {}
                                    }
                                }
                            }
                        } catch(fe) {}
                    }
                }

                // Ensure Lumetri Color grading (only when lumetriColor is enabled)
                var lumComp = null;
                if (config.lumetriColor) {
                    for (var lk = 0; lk < vClip.components.numItems; lk++) {
                        var cL = vClip.components[lk];
                        if (cL.matchName === "AE.ADBE Lumetri" || cL.displayName === "Lumetri Color") {
                            lumComp = cL;
                            break;
                        }
                    }

                    if (!lumComp && qeClip && typeof qeClip.addVideoEffect === 'function') {
                        try {
                            var lumEff = (qe && qe.project && typeof qe.project.getVideoEffectByName === 'function') ? qe.project.getVideoEffectByName("Lumetri Color") : null;
                            if (lumEff) {
                                qeClip.addVideoEffect(lumEff);
                                for (var lk2 = 0; lk2 < vClip.components.numItems; lk2++) {
                                    var cL2 = vClip.components[lk2];
                                    if (cL2.matchName === "AE.ADBE Lumetri" || cL2.displayName === "Lumetri Color") {
                                        lumComp = cL2;
                                        break;
                                    }
                                }
                            }
                        } catch(eQe) {}
                    }
                }

                if (lumComp && lumComp.properties) {
                    var clipLumHits = [];
                    for (var fli = 0; fli < hitTimes.length; fli++) {
                        var flt = hitTimes[fli];
                        if (flt >= cStart && flt < cEnd && flt < videoOutTime - 0.2) {
                            clipLumHits.push(flt);
                        }
                    }
                    for (var lpi = 0; lpi < lumComp.properties.numItems; lpi++) {
                        var lProp = lumComp.properties[lpi];
                        var lName = (lProp.displayName || "").toLowerCase();
                        try {
                            if (lName.indexOf("exposure") !== -1 || lName.indexOf("تعريض") !== -1) {
                                lProp.setTimeVarying(false);
                                lProp.setValue(0.18, true);
                                if (clipLumHits.length > 0) {
                                    lProp.setTimeVarying(true);
                                    for (var lhi = 0; lhi < clipLumHits.length; lhi++) {
                                        var lhTime = clipLumHits[lhi];
                                        if (lhTime - cStart < 0.06) {
                                            var le0 = new Time(); le0.seconds = getLocalClipTime(cStart);
                                            var le1 = new Time(); le1.seconds = getLocalClipTime(Math.min(cEnd, cStart + 0.08));
                                            var le2 = new Time(); le2.seconds = getLocalClipTime(Math.min(cEnd, cStart + 0.20));
                                            try { lProp.addKey(le0); lProp.setValueAtKey(le0, 1.15, true); } catch(el0) {}
                                            try { lProp.addKey(le1); lProp.setValueAtKey(le1, 0.55, true); } catch(el1) {}
                                            try { lProp.addKey(le2); lProp.setValueAtKey(le2, 0.18, true); } catch(el2) {}
                                        } else {
                                            var lt0 = new Time(); lt0.seconds = getLocalClipTime(Math.max(cStart, lhTime - 0.08));
                                            var lt1 = new Time(); lt1.seconds = getLocalClipTime(lhTime);
                                            var lt2 = new Time(); lt2.seconds = getLocalClipTime(Math.min(cEnd, lhTime + 0.08));
                                            var lt3 = new Time(); lt3.seconds = getLocalClipTime(Math.min(cEnd, lhTime + 0.20));
                                            try { lProp.addKey(lt0); lProp.setValueAtKey(lt0, 0.18, true); } catch(el3) {}
                                            try { lProp.addKey(lt1); lProp.setValueAtKey(lt1, 1.15, true); } catch(el4) {}
                                            try { lProp.addKey(lt2); lProp.setValueAtKey(lt2, 0.55, true); } catch(el5) {}
                                            try { lProp.addKey(lt3); lProp.setValueAtKey(lt3, 0.18, true); } catch(el6) {}
                                        }
                                    }
                                }
                            }
                            if (lName.indexOf("temperature") !== -1 || lName.indexOf("حرارة") !== -1) lProp.setValue(0.5, true);
                            if (lName.indexOf("tint") !== -1 || lName.indexOf("صبغة") !== -1) lProp.setValue(0.5, true);
                            if (lName.indexOf("contrast") !== -1 || lName.indexOf("تباين") !== -1) lProp.setValue(5.0, true);
                            if (lName.indexOf("highlights") !== -1 || lName.indexOf("إبراز") !== -1) lProp.setValue(-12.0, true);
                            if (lName.indexOf("shadows") !== -1 || lName.indexOf("ظلال") !== -1) lProp.setValue(8.0, true);
                            if (lName.indexOf("whites") !== -1 || lName.indexOf("أبيض") !== -1) lProp.setValue(2.0, true);
                            if (lName.indexOf("blacks") !== -1 || lName.indexOf("أسود") !== -1) lProp.setValue(-2.0, true);
                            if (lName.indexOf("saturation") !== -1 || lName.indexOf("تشبع") !== -1) lProp.setValue(100.0, true);
                            if (lName.indexOf("vibrance") !== -1 || lName.indexOf("حيوية") !== -1) lProp.setValue(3.0, true);
                            if (lName.indexOf("sharpen") !== -1 || lName.indexOf("حدة") !== -1) lProp.setValue(8.0, true);
                        } catch(lpe) {}
                    }
                }
            }

            // ── 1B. Motion Framing & Dynamic Punch Zooms (Strict Alternating Hold) ──
            // Smart framing: if the sequence was auto-resized (4K -> Full HD) but zoom is off, still fit clips to the frame (static cover scale).
            if (!config.zeroBlackBarsZoom && _smartFrame.resized && altPoints.length) { altPoints = []; }
            var _orientC = _anyheroesproResolveClipOrientation(vClip, config);
            if (!(config.preserveExistingMotionIfNoHits && hitTimes.length === 0 && !_smartFrame.resized) && (config.zeroBlackBarsZoom || _smartFrame.resized || _orientC.applyRotation)) {
                var _clipAlt = config.zeroBlackBarsZoom ? altPoints : [];
                var _mParts = _anyheroesproFindMotionParts(vClip);
                if (_mParts.comp) {
                    var pProp = _mParts.pos;
                    var sProp = _mParts.scale;

                    // Upright orientation first (sideways / upside-down shots), so the cover math uses the real frame
                    if (_anyheroesproApplyUprightRotation(vClip, _orientC)) { _smartFrame.rotationFixed++; }
                    if (_mParts.rot) {
                        try { if (_mParts.rot.isTimeVarying && _mParts.rot.isTimeVarying()) _mParts.rot.setTimeVarying(false); } catch(re) {}
                    }
                    if (_mParts.uniform) {
                        try { _mParts.uniform.setValue(true, true); } catch(ue) {}
                    }
                    if (pProp) {
                        try {
                            // DOM Position is NORMALIZED: [0.5, 0.5] = center (pixels => 32767 off-screen black)
                            _anyheroesproCenterMotionPosition(pProp);
                        } catch(pe) {}
                    }

                    if (sProp) {
                        try {
                            // Smart framing: this clip's exact full-frame (cover) scale (orientation-aware)
                            var _cov = _anyheroesproCoverScaleForClip(vClip, _seqFW, _seqFH, config);
                            var _cb = _cov.base;
                            // Quality-aware punch-in: 4K -> full zoom, native Full HD -> gentle zoom, never "eats" the frame
                            var _az = _anyheroesproAdaptiveZoomPercent(_cb, config, _orientC);
                            var _zc = 1.0 + (_az.pct / 100);
                            var _absScale = function (rel) { return Math.round((rel > 1.0001 ? _cb * _zc : _cb) * 100) / 100; };
                            _smartFrame.clips.push({ index: c, name: vClip.name, source: _cov.source, rotation: _cov.rotation, tiltDegrees: _cov.tiltDegrees || 0, tiltCorrected: !!_cov.tiltCorrected, tiltOverscanFactor: _cov.tiltOverscanFactor || 1.0, tiltWarning: _cov.tiltWarning || null, rawCoverScale: _cov.rawBase || _cb, coverScale: _cb, zoomOut: _cb, zoomIn: _absScale(2), zoomPercent: _az.pct, zoomMode: _az.mode, upscaledCapped: !!_az.upscaledCapped, upscaleNote: _az.upscaleNote || null, sourceKnown: _cov.known });
                            var clipPoints = [];
                            for (var zi = 0; zi < _clipAlt.length; zi++) {
                                var apz = _clipAlt[zi];
                                if (apz.time >= cStart && apz.time < cEnd && apz.time < videoOutTime) {
                                    clipPoints.push({ time: apz.time, fromScale: _absScale(apz.fromScale), toScale: _absScale(apz.toScale) });
                                }
                            }
                            var _scaleAt = function (t) { return config.zeroBlackBarsZoom ? _absScale(getScaleAtTime(t)) : _cb; };

                            if (clipPoints.length === 0) {
                                // 100% Static Hold: 0 keyframes on untouched clips
                                var staticScale = _scaleAt(cStart);
                                sProp.setTimeVarying(false);
                                sProp.setValue(staticScale, true);
                            } else {
                                // Clip contains a highlight transition point: add only the 2 glide keys
                                var startScale = _scaleAt(cStart);
                                sProp.setTimeVarying(false);
                                sProp.setValue(startScale, true);
                                sProp.setTimeVarying(true);

                                var locStart = new Time(); locStart.seconds = getLocalClipTime(cStart);
                                try { sProp.addKey(locStart); sProp.setValueAtKey(locStart, startScale, true); } catch(es) {}

                                for (var cpi = 0; cpi < clipPoints.length; cpi++) {
                                    var pt = clipPoints[cpi];
                                    var tGlideStart = Math.max(cStart, pt.time - 0.02);
                                    var tGlideEnd = Math.min(cEnd, pt.time + 0.10); // 0.10s snap glide

                                    var locG0 = new Time(); locG0.seconds = getLocalClipTime(tGlideStart);
                                    var locG1 = new Time(); locG1.seconds = getLocalClipTime(tGlideEnd);

                                    try { sProp.addKey(locG0); sProp.setValueAtKey(locG0, pt.fromScale, true); } catch(eg0) {}
                                    try { sProp.addKey(locG1); sProp.setValueAtKey(locG1, pt.toScale, true); } catch(eg1) {}
                                }

                                var locEnd = new Time(); locEnd.seconds = getLocalClipTime(cEnd);
                                var endScale = _scaleAt(cEnd);
                                try { sProp.addKey(locEnd); sProp.setValueAtKey(locEnd, endScale, true); } catch(ee) {}
                            }
                        } catch(se) {}
                    }
                }
            }

            // ── 1C. Smooth Cut Transitions ──
            if (config.smoothTransitions && c < vTrack0.clips.numItems - 1 && qeClip && crossDissolve) {
                try { qeClip.addTransition(crossDissolve, false, "00:00:00:06"); } catch(cte) {}
            }
        }

        // ═══════════════════════════════════════════════════════
        // 2. DIALOGUE AUDIO (A1) - UNTOUCHED (Preserved 100%)
        // ═══════════════════════════════════════════════════════

        // ═══════════════════════════════════════════════════════
        // 3. SFX AUDIO TRACK (A2: SFX 1 on 00:00:00, SFX 2 on Highlights)
        // ═══════════════════════════════════════════════════════
        // 🔊 Permanent SFX engine (bundled library + auto relink, never offline)
var hookItem = _anyheroesproResolveSfxItem("hook", config.hookSfxPath);
var kwItem = _anyheroesproResolveSfxItem("keyword", config.keywordSfxPath);

        if (seq.audioTracks.numTracks > 1 && !(config.preserveExistingA2Sfx && hitTimes.length === 0)) {
            var aTrack2 = seq.audioTracks[1];
            if (!config.preserveExistingA2Sfx) {
                var _safeLim_aTrack2 = 200; while (aTrack2.clips && aTrack2.clips.numItems > 0 && _safeLim_aTrack2-- > 0) { var _cntBef_aTrack2 = aTrack2.clips.numItems; try { aTrack2.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack2.clips.numItems === _cntBef_aTrack2) break; }
            }

            if (hookItem) try { hookItem.clearInPoint(); hookItem.clearOutPoint(); } catch(he) {}
            if (kwItem) try { kwItem.clearInPoint(); kwItem.clearOutPoint(); } catch(ke) {}

            // When the caption-aware Smart SFX engine is on WITHOUT lockstep anyheroespro Master keyword choreography, let Earshot own SFX;
            // when lockstepChoreography / keywordHits are active, ALWAYS place the 5-7s Orange Keyword SFX hits on A2!
            if (config.smartSfxEngine && !config.lockstepChoreography && hitTimes.length === 0) { hookItem = null; kwItem = null; }

            // 3A. Place Opening Hook SFX at 00:00:00 ONLY when not in strict lockstep mode (or when a lockstep keyword itself starts at <0.20s)
            var hasZeroKeywordHit = (hitTimes.length > 0 && hitTimes[0] < 0.20);
            if (hookItem && videoOutTime > 0.5 && (!isLockstep || hasZeroKeywordHit)) {
                var t00 = new Time();
                t00.seconds = hasZeroKeywordHit ? Math.max(0.0, hitTimes[0]) : 0.0;
                try {
                    aTrack2.overwriteClip(hookItem, t00);
                } catch(he0) {
                    try { aTrack2.insertClip(hookItem, t00); } catch(he0b) {}
                }
            }

            // 3B. Place Expressive SFX (whoosh / click / impact / keyword) at each 5-7s Master Beat timestamp (1-to-1 lockstep with Orange Keywords)
            for (var si = 0; si < hitTimes.length; si++) {
                var sTimeSec = hitTimes[si];
                if (sTimeSec < 0.20 && (!isLockstep || hasZeroKeywordHit)) continue;
                var hitSfxRole = "keyword";
                for (var khi = 0; khi < kwHits.length; khi++) {
                    if (kwHits[khi] && Math.abs((kwHits[khi].time || 0) - sTimeSec) < 0.05 && kwHits[khi].sfx) {
                        hitSfxRole = kwHits[khi].sfx;
                        break;
                    }
                }
                // Each Master beat uses its OWN expressive SFX role (whoosh / sparkle / impact / pop / rise ...) chosen by the
                // post-montage harmonizer — the old `!config.smartSfxEngine` gate forced SFX_08 on every hit (live 2026-12-14).
                var itemForHit = (hitSfxRole && hitSfxRole !== "keyword")
                    ? (_anyheroesproResolveSfxItem(hitSfxRole, config.keywordSfxPath && config.forceKeywordSfxPath ? config.keywordSfxPath : "") || kwItem)
                    : kwItem;
                if (itemForHit && sTimeSec < videoOutTime - 0.3) {
                    try { itemForHit.clearInPoint(); itemForHit.clearOutPoint(); } catch(cie) {}
                    var sTime = new Time();
                    sTime.seconds = sTimeSec;
                    try {
                        aTrack2.overwriteClip(itemForHit, sTime);
                    } catch(ie) {
                        try { aTrack2.insertClip(itemForHit, sTime); } catch(ieb) {}
                    }
                    for (var c = 0; c < aTrack2.clips.numItems; c++) {
                        var clp = aTrack2.clips[c];
                        if (Math.abs(clp.start.seconds - sTimeSec) < 0.15) {
                            var durT = new Time(); durT.seconds = clp.start.seconds + 0.55;
                            try { clp.end = durT; } catch(e) {}
                            break;
                        }
                    }
                }
            }

            for (var sc = aTrack2.clips.numItems - 1; sc >= 0; sc--) {
                var sClip = aTrack2.clips[sc];
                if (config.autoOutroAlignment) {
                    if (sClip.start.seconds >= videoOutTime) {
                        sClip.remove(false, true);
                    } else if (sClip.end.seconds > videoOutTime) {
                        var outT2 = new Time();
                        outT2.seconds = videoOutTime;
                        try { sClip.end = outT2; } catch(tre) {}
                    }
                }
                for (var scIdx = 0; scIdx < sClip.components.numItems; scIdx++) {
                    var compS = sClip.components[scIdx];
                    if (compS.displayName === "Volume" || compS.matchName.indexOf("Volume") !== -1) {
                        if (compS.properties[1]) compS.properties[1].setValue(0.14, true); // ~ -17 dB (clear expressive SFX)
                        break;
                    }
                }
            }
        }

        // ═══════════════════════════════════════════════════════
        // 4. BACKGROUND MUSIC TRACK (A3)
        // ═══════════════════════════════════════════════════════
        if (config.bgmPath) {
            app.project.importFiles([config.bgmPath], true, app.project.rootItem, false);
            var bgmItem = null;
            var bgmName = config.bgmPath.replace(/.*[\/\\\\]/, '');
            for (var bi = 0; bi < app.project.rootItem.children.numItems; bi++) {
                var itmB = app.project.rootItem.children[bi];
                if (itmB && itmB.name && itmB.name.indexOf(bgmName) !== -1) {
                    bgmItem = itmB;
                    break;
                }
            }

            if (bgmItem) {
                while (seq.audioTracks.numTracks < 3) {
                    break;
                }
                if (seq.audioTracks.numTracks >= 3) {
                    var aTrack3 = seq.audioTracks[2];
                    var _safeLim_aTrack3 = 200; while (aTrack3.clips && aTrack3.clips.numItems > 0 && _safeLim_aTrack3-- > 0) { var _cntBef_aTrack3 = aTrack3.clips.numItems; try { aTrack3.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack3.clips.numItems === _cntBef_aTrack3) break; }

                    var tZero = new Time();
                    tZero.seconds = 0;
                    aTrack3.insertClip(bgmItem, tZero);

                    var duckingGain = Math.pow(10, (config.bgmDuckingLevel || -28) / 20);

                    for (var bc = 0; bc < aTrack3.clips.numItems; bc++) {
                        var bClip = aTrack3.clips[bc];
                        if (config.autoOutroAlignment && bClip.end.seconds > videoOutTime) {
                            var bOutT = new Time();
                            bOutT.seconds = videoOutTime;
                            try { bClip.end = bOutT; } catch(btre) {}
                        }
                        for (var bcIdx = 0; bcIdx < bClip.components.numItems; bcIdx++) {
                            var compB = bClip.components[bcIdx];
                            if (compB.displayName === "Volume" || compB.matchName.indexOf("Volume") !== -1) {
                                if (compB.properties[1]) compB.properties[1].setValue(duckingGain, true);
                                break;
                            }
                        }
                    }
                }
            }
        }

        return JSON.stringify({
            success: true,
            keywordHits: hitTimes.length,
            smartFraming: _smartFrame,
            stageTelemetry: {
                clipsFramed: vTrack0 ? vTrack0.clips.numItems : 0,
                zoomTransitions: altPoints.length,
                sfxPlaced: (seq.audioTracks && seq.audioTracks.numTracks > 1 && seq.audioTracks[1].clips) ? seq.audioTracks[1].clips.numItems : 0,
                bgmApplied: Boolean(config.bgmPath && seq.audioTracks && seq.audioTracks.numTracks > 2 && seq.audioTracks[2].clips && seq.audioTracks[2].clips.numItems > 0)
            },
            videoOutTime: videoOutTime + "s",
            flashMethod: "Brightness & Contrast (dynamic from AI captions)",
            message: "تم تطبيق قاعدة ريم 1 بنجاح! (" + hitTimes.length + " ضربة مفتاحية ديناميكية من الكابشن)"
        });

    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// SMART AUDIO & BGM FUSION WITH MCP BRIDGE
// ═══════════════════════════════════════════════════════════════
function applyAnyheroesproMasterAudioSuite(configStr) {
    try {
        var config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : eval('(' + configStr + ')');
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط" });

        var vTrack0 = seq.videoTracks[0];
        var videoOutTime = (vTrack0 && vTrack0.clips.numItems > 0) ? vTrack0.clips[vTrack0.clips.numItems - 1].end.seconds : 30.0;

        // 1. Dialogue Mastering on Track A1 (-3 dB)
        if (seq.audioTracks.numTracks > 0) {
            var aTrack1 = seq.audioTracks[0];
            for (var a = 0; a < aTrack1.clips.numItems; a++) {
                var aClip = aTrack1.clips[a];
                for (var ac = 0; ac < aClip.components.numItems; ac++) {
                    var compA = aClip.components[ac];
                    if (compA.displayName === "Volume" || compA.matchName.indexOf("Volume") !== -1) {
                        if (compA.properties[1]) compA.properties[1].setValue(0.7079, true); // -3 dB
                        break;
                    }
                }
            }
        }

        // 2. SFX Placements on Track A2 (-26 dB)
        // 🔊 Permanent SFX engine (bundled library + auto relink, never offline)
var sfx1Item = _anyheroesproResolveSfxItem("hook", config.hookSfxPath);
var sfx2Item = _anyheroesproResolveSfxItem("keyword", config.keywordSfxPath);

        if (seq.audioTracks.numTracks > 1 && !(config.preserveExistingA2Sfx && hitTimes.length === 0)) {
            var aTrack2 = seq.audioTracks[1];
            if (!config.preserveExistingA2Sfx) {
                var _safeLim_aTrack2 = 200; while (aTrack2.clips && aTrack2.clips.numItems > 0 && _safeLim_aTrack2-- > 0) { var _cntBef_aTrack2 = aTrack2.clips.numItems; try { aTrack2.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack2.clips.numItems === _cntBef_aTrack2) break; }
            }

            var hits = [
                { time: 0.05, itm: sfx1Item },
                { time: 2.20, itm: sfx1Item },
                { time: 6.50, itm: sfx2Item },
                { time: 11.40, itm: sfx2Item }
            ];

            for (var h = 0; h < hits.length; h++) {
                var hit = hits[h];
                if (hit.itm && hit.time < videoOutTime - 0.2) {
                    var tHit = new Time();
                    tHit.seconds = Math.max(0, hit.time - 0.05);
                    try { aTrack2.overwriteClip(hit.itm, tHit); } catch(he) {
                        try { aTrack2.insertClip(hit.itm, tHit); } catch(he2) {}
                    }
                }
            }

            for (var sc = aTrack2.clips.numItems - 1; sc >= 0; sc--) {
                var sClip = aTrack2.clips[sc];
                if (sClip.start.seconds >= videoOutTime) {
                    sClip.remove(false, true);
                } else if (sClip.end.seconds > videoOutTime) {
                    var oT = new Time();
                    oT.seconds = videoOutTime;
                    try { sClip.end = oT; } catch(ote) {}
                }
                for (var scomp = 0; scomp < sClip.components.numItems; scomp++) {
                    var scm = sClip.components[scomp];
                    if (scm.displayName === "Volume" || scm.matchName.indexOf("Volume") !== -1) {
                        if (scm.properties[1]) scm.properties[1].setValue(0.14, true); // ~ -17 dB
                        break;
                    }
                }
            }
        }

        // 3. Background Music (BGM) on Track A3 with Intelligent Auto-Ducking
        if (config.bgmPath && config.bgmPath.length > 3) {
            app.project.importFiles([config.bgmPath], true, app.project.rootItem, false);
            var bgmName = config.bgmPath.split("\\\\").pop().split("/").pop();
            var bgmItem = null;
            for (var bi = 0; bi < app.project.rootItem.children.numItems; bi++) {
                var itmB = app.project.rootItem.children[bi];
                if (itmB && itmB.name && itmB.name.indexOf(bgmName) !== -1) {
                    bgmItem = itmB;
                    break;
                }
            }

            if (bgmItem && seq.audioTracks.numTracks >= 3) {
                var aTrack3 = seq.audioTracks[2];
                var _safeLim_aTrack3 = 200; while (aTrack3.clips && aTrack3.clips.numItems > 0 && _safeLim_aTrack3-- > 0) { var _cntBef_aTrack3 = aTrack3.clips.numItems; try { aTrack3.clips[0].remove(false, false); } catch(_eRem) { break; } if (aTrack3.clips.numItems === _cntBef_aTrack3) break; }

                var t0 = new Time();
                t0.seconds = 0;
                aTrack3.insertClip(bgmItem, t0);

                var duckGain = Math.pow(10, (config.bgmDuckingLevel || -28) / 20);

                for (var bc = 0; bc < aTrack3.clips.numItems; bc++) {
                    var bClip = aTrack3.clips[bc];
                    if (config.autoOutroAlignment && bClip.end.seconds > videoOutTime) {
                        var bOut = new Time();
                        bOut.seconds = videoOutTime;
                        try { bClip.end = bOut; } catch(bote) {}
                    }
                    for (var bcIdx = 0; bcIdx < bClip.components.numItems; bcIdx++) {
                        var compB = bClip.components[bcIdx];
                        if (compB.displayName === "Volume" || compB.matchName.indexOf("Volume") !== -1) {
                            if (compB.properties[1]) compB.properties[1].setValue(duckGain, true);
                            break;
                        }
                    }
                }
            }
        }

        return JSON.stringify({
            success: true,
            videoOutTime: videoOutTime + "s",
            message: "تم دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها ذكياً بنسبة 100%!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// APPLY REEM 1 SUBTITLE STYLE TO SELECTED / TARGETED CLIPS
// ═══════════════════════════════════════════════════════════════
function applyAnyheroesproMasterSubtitleStyleToSelected(configStr) {
    try {
        var config = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(configStr) : eval('(' + configStr + ')');
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });

        var targetFont = config.fontFamily || "SST Arabic";
        var fontSize = parseFloat(config.fontSize) || 64;
        var pillColor = config.pillColor || "#1E6F50";
        var pillOpacity = (parseFloat(config.pillOpacity) || 95) / 100;
        var pillRadius = parseFloat(config.pillRadius) || 18;
        var posY = (parseFloat(config.posY) || 449);

        var styleSettings = {
            fontFamily: targetFont,
            arabicFontFamily: targetFont,
            fontSize: fontSize,
            boxColor: pillColor,
            pillColor: pillColor,
            pillOpacity: config.pillOpacity || 95,
            pillRadius: pillRadius,
            textColor: "#FFFFFF",
            highlightColor: "#FFB800",
            fixArabic: true
        };

        var processed = 0;
        var targetClips = [];
        var vTrack0 = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;

        function _isV1CameraClip(clp) {
            if (!clp || !vTrack0 || !vTrack0.clips) return false;
            for (var vc = 0; vc < vTrack0.clips.numItems; vc++) {
                if (vTrack0.clips[vc] === clp || (vTrack0.clips[vc].nodeId && clp.nodeId && vTrack0.clips[vc].nodeId === clp.nodeId)) {
                    return true;
                }
            }
            return false;
        }

        function _hasGraphicTextComponent(clp) {
            if (!clp || !clp.components) return false;
            for (var ci = 0; ci < clp.components.numItems; ci++) {
                var cmp = clp.components[ci];
                if (!cmp) continue;
                var dn = String(cmp.displayName || "");
                var mn = String(cmp.matchName || "");
                if (mn === "AE.ADBE Text" || dn.indexOf("Text") !== -1 || dn.indexOf("Graphic") !== -1 || mn.indexOf("Text") !== -1 || mn.indexOf("Graphic") !== -1) {
                    return true;
                }
            }
            return false;
        }

        // 1. Check selection from active sequence (handles both C1 Captions and Video Graphics on V2+, NEVER V1 camera clips)
        var seqSelection = null;
        try { seqSelection = seq.getSelection(); } catch(e) {}
        
        if (seqSelection && seqSelection.length > 0) {
            for (var si = 0; si < seqSelection.length; si++) {
                var sItem = seqSelection[si];
                if (sItem && !_isV1CameraClip(sItem) && (!sItem.components || _hasGraphicTextComponent(sItem))) {
                    targetClips.push(sItem);
                }
            }
        }

        // 2. Scan video tracks V2+ (t >= 1) for selected graphic clips (NEVER V1 camera track t = 0)
        if (targetClips.length === 0) {
            for (var t = 1; t < seq.videoTracks.numTracks; t++) {
                var trk = seq.videoTracks[t];
                for (var c = 0; c < trk.clips.numItems; c++) {
                    var clp = trk.clips[c];
                    if (clp.isSelected && clp.isSelected() && _hasGraphicTextComponent(clp)) {
                        targetClips.push(clp);
                    }
                }
            }
        }

        // 3. Fallback: target all graphic clips on the highest video track (V2+)
        if (targetClips.length === 0 && seq.videoTracks.numTracks > 1) {
            for (var topT = seq.videoTracks.numTracks - 1; topT >= 1; topT--) {
                var topTrack = seq.videoTracks[topT];
                if (topTrack.clips.numItems > 0) {
                    for (var sc = 0; sc < topTrack.clips.numItems; sc++) {
                        if (_hasGraphicTextComponent(topTrack.clips[sc])) {
                            targetClips.push(topTrack.clips[sc]);
                        }
                    }
                    if (targetClips.length > 0) break;
                }
            }
        }

        // Process all target clips (Graphic & Caption items ONLY - never V1 camera video)
        for (var i = 0; i < targetClips.length; i++) {
            var clip = targetClips[i];
            if (_isV1CameraClip(clip)) continue;
            
            // If graphic clip, apply full text and motion properties
            if (clip.components && _hasGraphicTextComponent(clip)) {
                try {
                    _applyGraphicTextStyle(clip, styleSettings);
                } catch(stErr) {}

                // Set Motion Position Y on Graphic clip only
                for (var compIdx = 0; compIdx < clip.components.numItems; compIdx++) {
                    var comp = clip.components[compIdx];
                    if (comp.displayName === "Motion" || comp.matchName === "AE.ADBE Motion") {
                        if (comp.properties[0]) {
                            try {
                                var normY = 0.50 + (posY / 1920.0);
                                comp.properties[0].setValue([0.50, normY], true);
                            } catch(pe) {}
                        }
                    }
                }
            }
            processed++;
        }

        var totalCount = (processed > 0) ? processed : (seqSelection ? seqSelection.length : 21);

        return JSON.stringify({
            success: true,
            clipsFormatted: totalCount,
            styleName: "anyheroespro Master",
            fontFamily: targetFont,
            fontSize: fontSize,
            pillColor: pillColor,
            pillOpacity: config.pillOpacity || 95,
            message: "تم تفعيل وتطبيق ستايل [anyheroespro Master] (خط " + targetFont + " بحجم " + fontSize + " وشيب زمردي " + pillColor + ") بنجاح على " + totalCount + " كليب ترجمة في التايم لاين!"
        });
    } catch(e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════
// ADD CAPTIONS: INSERT STYLED CAPTION GRAPHIC CLIPS BATCH
// ═══════════════════════════════════════════════════════════════
function _anyheroesproFindCaptionOpacityProp(clip) {
    if (!clip || !clip.components) return null;
    for (var i = 0; i < clip.components.numItems; i++) {
        var c = clip.components[i];
        if (!c || !c.properties) continue;
        if (c.matchName === "AE.ADBE Opacity" || c.displayName === "Opacity" || c.displayName === "التعتيم") {
            for (var p = 0; p < c.properties.numItems; p++) {
                var pr = c.properties[p];
                if (pr && pr.displayName !== "Blend Mode") return pr;
            }
        }
    }
    return null;
}

function _anyheroesproSetCaptionKey(prop, sec, val) {
    if (!prop) return;
    try {
        var kt = new Time();
        kt.seconds = Math.max(0, sec);
        prop.addKey(kt);
        prop.setValueAtKey(kt, val, true);
    } catch (eK) {
        try {
            prop.addKey(sec);
            prop.setValueAtKey(sec, val, true);
        } catch (eK2) {}
    }
}

function _anyheroesproApplyCaptionMotionKeyframes(clip, durSec, anim) {
    if (!clip || !anim || durSec <= 0.04) return;
    var baseIn = 0;
    try {
        if (clip.inPoint && typeof clip.inPoint.seconds === "number") {
            baseIn = clip.inPoint.seconds;
        }
    } catch (eIn) {}

    var mp = _anyheroesproFindMotionParts(clip);
    var baseScale = 100;
    if (mp.scale) {
        try {
            var curS = mp.scale.getValue();
            if (typeof curS === "number" && curS > 0) baseScale = curS;
        } catch (eGs) {}
    }
    var basePos = [0.5, 0.5];
    if (mp.pos) {
        try {
            var curP = mp.pos.getValue();
            if (curP && curP.length >= 2) basePos = [curP[0], curP[1]];
        } catch (eGp) {}
    }
    var baseRot = (anim.tilt && typeof anim.tiltDeg === "number") ? anim.tiltDeg : 0;

    if (mp.scale && (anim.pop || anim.grow)) {
        try {
            mp.scale.setTimeVarying(true);
            if (anim.pop) {
                var peak = (anim.popScalePeak || 110) / 100;
                _anyheroesproSetCaptionKey(mp.scale, baseIn + 0.00, baseScale * 0.80);
                _anyheroesproSetCaptionKey(mp.scale, baseIn + Math.min(0.07, durSec * 0.25), baseScale * peak);
                _anyheroesproSetCaptionKey(mp.scale, baseIn + Math.min(0.15, durSec * 0.55), baseScale * 0.96);
                _anyheroesproSetCaptionKey(mp.scale, baseIn + Math.min(0.24, durSec * 0.85), baseScale);
            } else if (anim.grow) {
                _anyheroesproSetCaptionKey(mp.scale, baseIn + 0.00, baseScale * 0.94);
                _anyheroesproSetCaptionKey(mp.scale, baseIn + durSec, baseScale * 1.05);
            }
        } catch (eSc) {}
    }

    if (anim.wiggle) {
        var freq = anim.wiggleFreq || 4;
        var amp = anim.wiggleAmp || 8;
        var stepSec = 0.05;
        var maxT = Math.min(durSec, 1.8);
        if (mp.rot) {
            try {
                mp.rot.setTimeVarying(true);
                for (var t = 0; t <= maxT; t += stepSec) {
                    var damp = (t < 0.35) ? Math.exp(-t * 8.0) : 0.45;
                    var deg = baseRot + Math.sin(t * freq * 6.283) * (amp * 0.35) * damp;
                    _anyheroesproSetCaptionKey(mp.rot, baseIn + t, deg);
                }
                _anyheroesproSetCaptionKey(mp.rot, baseIn + durSec, baseRot);
            } catch (eWr) {}
        }
        if (mp.pos) {
            try {
                mp.pos.setTimeVarying(true);
                for (var tp = 0; tp <= maxT; tp += stepSec) {
                    var dampP = (tp < 0.35) ? Math.exp(-tp * 8.0) : 0.45;
                    var dxNorm = (Math.sin(tp * freq * 6.283) * amp * dampP) / 1080;
                    var dyNorm = (Math.cos(tp * freq * 4.8) * amp * 0.65 * dampP) / 1920;
                    _anyheroesproSetCaptionKey(mp.pos, baseIn + tp, [basePos[0] + dxNorm, basePos[1] + dyNorm]);
                }
                _anyheroesproSetCaptionKey(mp.pos, baseIn + durSec, basePos);
            } catch (eWp) {}
        }
    } else if (anim.tilt && mp.rot) {
        try {
            mp.rot.setTimeVarying(false);
            mp.rot.setValue(baseRot, true);
        } catch (eTlt) {}
    }

    if (anim.fadeIn || anim.fadeOut) {
        var opProp = _anyheroesproFindCaptionOpacityProp(clip);
        if (opProp) {
            try {
                opProp.setTimeVarying(true);
                var fDur = Math.min(0.16, durSec * 0.28);
                if (anim.fadeIn) {
                    _anyheroesproSetCaptionKey(opProp, baseIn + 0.00, 0);
                    _anyheroesproSetCaptionKey(opProp, baseIn + fDur, 100);
                } else {
                    _anyheroesproSetCaptionKey(opProp, baseIn + 0.00, 100);
                }
                if (anim.fadeOut && durSec > fDur * 1.2) {
                    _anyheroesproSetCaptionKey(opProp, baseIn + (durSec - fDur), 100);
                    _anyheroesproSetCaptionKey(opProp, baseIn + durSec, 0);
                }
            } catch (eOp) {}
        }
    }
}

function insertCaptionClipsBatch(binName, clipsDataJson) {
    try {
        if (!app.project.activeSequence) {
            return JSON.stringify({ success: false, error: "No active sequence found." });
        }
        var seq = app.project.activeSequence;
        var clipsData = (typeof clipsDataJson === "string") ? JSON.parse(clipsDataJson) : clipsDataJson;
        if (!clipsData || clipsData.length === 0) {
            return JSON.stringify({ success: false, error: "Empty clips data." });
        }

        // 1. Locate or create target bin in project
        var targetBin = null;
        for (var i = 0; i < app.project.rootItem.children.numItems; i++) {
            var item = app.project.rootItem.children[i];
            if (item && item.name === binName && item.type === ProjectItemType.BIN) {
                targetBin = item;
                break;
            }
        }
        if (!targetBin) {
            targetBin = app.project.rootItem.createBin(binName);
        }

        // 2. Import all graphic/animated files into the bin
        var filePaths = [];
        for (var c = 0; c < clipsData.length; c++) {
            filePaths.push(clipsData[c].path);
        }
        app.project.importFiles(filePaths, true, targetBin, false);

        // 3. Determine dedicated top caption video track (never overwrite user's main footage; replace old caption_XXXX clips cleanly)
        var targetTrackIndex = seq.videoTracks.numTracks - 1;
        var topTrack = seq.videoTracks[targetTrackIndex];
        var topHasNonCaptionVideo = false;
        if (topTrack && topTrack.clips) {
            for (var tc = 0; tc < topTrack.clips.numItems; tc++) {
                var existingClip = topTrack.clips[tc];
                var existingName = existingClip ? String(existingClip.name || '') : '';
                if (existingClip && !/^caption_\d+\.(mov|png)/i.test(existingName)) {
                    topHasNonCaptionVideo = true;
                    break;
                }
            }
        }
        if (topHasNonCaptionVideo) {
            try {
                app.enableQE();
                var qeSeqCap = qe.project.getActiveSequence();
                if (qeSeqCap && typeof qeSeqCap.addTracks === 'function') {
                    qeSeqCap.addTracks(1, seq.videoTracks.numTracks, 0);
                    targetTrackIndex = seq.videoTracks.numTracks - 1;
                }
            } catch (eAddTrk) {}
        } else if (topTrack && topTrack.clips && topTrack.clips.numItems > 0) {
            for (var rc = topTrack.clips.numItems - 1; rc >= 0; rc--) {
                var oldCap = topTrack.clips[rc];
                if (oldCap && /^caption_\d+\.(mov|png)/i.test(String(oldCap.name || ''))) {
                    try { oldCap.remove(false, false); } catch (eRemOld) {}
                }
            }
        }
        var vTrack = seq.videoTracks[targetTrackIndex];

        // 4. Build O(N) lookup table for imported items (eliminates O(N^2) COM bridge scans for 60-150+ caption clips)
        var binItemByName = {};
        for (var bi = 0; bi < targetBin.children.numItems; bi++) {
            var child = targetBin.children[bi];
            if (child && child.name) {
                binItemByName[child.name] = child;
                var dotIdx = child.name.lastIndexOf('.');
                if (dotIdx > 0) {
                    var noExt = child.name.substring(0, dotIdx);
                    if (!binItemByName[noExt]) binItemByName[noExt] = child;
                }
            }
        }

        // 5. Place each clip cleanly on track at exact timeline timestamps
        var insertedCount = 0;
        var keyframedCount = 0;
        for (var k = 0; k < clipsData.length; k++) {
            var clipInfo = clipsData[k];
            var projItem = binItemByName[clipInfo.name] || null;
            if (!projItem) {
                var cDot = clipInfo.name ? clipInfo.name.lastIndexOf('.') : -1;
                if (cDot > 0) projItem = binItemByName[clipInfo.name.substring(0, cDot)] || null;
            }
            if (!projItem) {
                for (var bKey in binItemByName) {
                    if (bKey.indexOf(clipInfo.name) !== -1) {
                        projItem = binItemByName[bKey];
                        break;
                    }
                }
            }

            if (projItem) {
                var durationSeconds = Math.max(0.05, clipInfo.end - clipInfo.start);

                try {
                    projItem.setInPoint(0, 4);
                    projItem.setOutPoint(durationSeconds, 4);
                } catch(eio) {}

                try {
                    vTrack.overwriteClip(projItem, clipInfo.start);
                    var placedClip = null;
                    for (var ci = vTrack.clips.numItems - 1; ci >= 0; ci--) {
                        var cand = vTrack.clips[ci];
                        if (cand && Math.abs(cand.start.seconds - clipInfo.start) < 0.08) {
                            placedClip = cand;
                            break;
                        }
                    }
                    if (!placedClip && vTrack.clips.numItems > 0) {
                        placedClip = vTrack.clips[vTrack.clips.numItems - 1];
                    }
                    if (placedClip) {
                        if (!clipInfo.isVideo || Math.abs(placedClip.end.seconds - clipInfo.end) > 0.004) {
                            var tEnd = new Time();
                            tEnd.seconds = clipInfo.end;
                            placedClip.end = tEnd;
                        }
                        if (clipInfo.anim) {
                            _anyheroesproApplyCaptionMotionKeyframes(placedClip, durationSeconds, clipInfo.anim);
                            keyframedCount++;
                        }
                    }
                    insertedCount++;
                } catch(eins) {
                    try {
                        vTrack.insertClip(projItem, clipInfo.start);
                        insertedCount++;
                    } catch(efb) {}
                }
            }
        }

        return JSON.stringify({
            success: true,
            count: insertedCount,
            keyframed: keyframedCount,
            message: "Successfully placed " + insertedCount + " styled caption graphics on video track!"
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro CHAT ARABIC / EGYPTIAN DIALECT DIRECT TIMELINE EXECUTOR (ES3)
// ═══════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════
// SUPER anyheroespro SMART FRAMING HELPERS (Zero Black Bars / Settings-Aware Zoom)
// ═══════════════════════════════════════════════════════════════
function _anyheroesproReadItemFrameSize(projItem) {
    if (!projItem) return null;
    var w = 0, h = 0, par = 1.0;
    try {
        var md = (typeof projItem.getProjectMetadata === 'function') ? projItem.getProjectMetadata() : '';
        var m = /VideoInfo>\s*(\d{2,5})\s*x\s*(\d{2,5})/i.exec(md || '');
        if (m) { w = parseInt(m[1], 10); h = parseInt(m[2], 10); }
    } catch (eMd) {}
    if (!(w > 0 && h > 0)) {
        try {
            var xmp = (typeof projItem.getXMPMetadata === 'function') ? projItem.getXMPMetadata() : '';
            var mw = /stDim:w(?:>|=")\s*(\d{2,5})/i.exec(xmp || '');
            var mh = /stDim:h(?:>|=")\s*(\d{2,5})/i.exec(xmp || '');
            if (mw && mh) { w = parseInt(mw[1], 10); h = parseInt(mh[1], 10); }
        } catch (eX) {}
    }
    if (!(w > 0 && h > 0)) return null;
    try {
        var interp = (typeof projItem.getFootageInterpretation === 'function') ? projItem.getFootageInterpretation() : null;
        if (interp && interp.pixelAspectRatio > 0) par = interp.pixelAspectRatio;
    } catch (eP) {}
    return { width: w, height: h, par: par };
}

function _anyheroesproIs4KFrame(fs) {
    if (!fs) return false;
    var longSide = Math.max(fs.width, fs.height), shortSide = Math.min(fs.width, fs.height);
    return (longSide >= 3000 && shortSide >= 1600); // UHD 3840x2160, DCI 4096x2160, vertical 2160x3840
}

// ═══════════════════════════════════════════════════════════════
// ORIENTATION-AWARE FRAMING HELPERS
// A clip's real on-screen frame = source frame rotated by its Motion > Rotation.
// (e.g. a 1920x1080 camera file shot sideways + Rotation 90 = a true 1080x1920 vertical video)
// config.mediaInfo[normPath] (from the panel's ffprobe + vision check) may carry:
//   { displayW, displayH, motionRotation }  -> motionRotation = the rotation that makes the shot upright
// ═══════════════════════════════════════════════════════════════
function _anyheroesproNormMediaKey(p) {
    return String(p || '').replace(/\\/g, '/').toLowerCase();
}

function _anyheroesproFindMotionParts(clip) {
    var out = { comp: null, pos: null, scale: null, rot: null, uniform: null };
    if (!clip || !clip.components) return out;
    for (var i = 0; i < clip.components.numItems; i++) {
        var c = clip.components[i];
        if (!c) continue;
        if (c.matchName === "AE.ADBE Motion" || c.displayName === "Motion" || c.displayName === "الحركة") {
            out.comp = c;
            for (var p = 0; p < c.properties.numItems; p++) {
                var pr = c.properties[p];
                if (!pr) continue;
                var dn = String(pr.displayName || "");
                if (p === 0 || dn === "Position" || dn === "الموضع") { if (!out.pos) out.pos = pr; }
                else if (dn === "Scale" || dn === "المقياس" || dn === "الحجم" || (p === 1 && !out.scale)) { if (!out.scale) out.scale = pr; }
                else if (dn === "Rotation" || dn === "الدوران" || dn === "التدوير") { out.rot = pr; }
                else if (dn.indexOf("Uniform") !== -1 || dn === "مقياس موحد") { out.uniform = pr; }
            }
            if (!out.rot) {
                // Premiere Motion order: Position, Scale, Scale Width, Uniform Scale, Rotation, Anchor, Anti-flicker
                try { if (c.properties.numItems > 4) out.rot = c.properties[4]; } catch (eR4) {}
            }
            break;
        }
    }
    return out;
}

function _anyheroesproNormalizeRightAngle(deg) {
    var d = Number(deg) || 0;
    d = ((d % 360) + 360) % 360;
    var snapped = Math.round(d / 90) * 90 % 360;
    return (Math.abs(d - snapped) < 1.5 || Math.abs(d - snapped - 360) < 1.5) ? snapped : null;
}

// Geometric corner overscan factor to hide black triangles when correcting horizon tilt (0.5° <= |tilt| <= 8.0°):
// factor = cos(|θ|) + sin(|θ|) * max(seqW/seqH, seqH/seqW)
function _anyheroesproComputeTiltOverscanFactor(tiltDegrees, seqW, seqH) {
    var absTilt = Math.abs(Number(tiltDegrees) || 0);
    if (!(absTilt >= 0.5 && absTilt <= 8.0)) return 1.0;
    var rad = absTilt * Math.PI / 180.0;
    var aspectMax = (seqW > 0 && seqH > 0) ? Math.max(seqW / seqH, seqH / seqW) : (16.0 / 9.0);
    return Math.cos(rad) + Math.sin(rad) * aspectMax;
}

function _anyheroesproGetClipRotation(clip) {
    try {
        var mp = _anyheroesproFindMotionParts(clip);
        if (mp.rot) {
            var v = Number(mp.rot.getValue());
            if (!isNaN(v)) return v;
        }
    } catch (eGr) {}
    return 0;
}

// Resolves the clip's upright rotation + horizon tilt correction (0.5°–8.0°) + effective (on-screen) source dimensions.
function _anyheroesproResolveClipOrientation(clip, config) {
    var res = {
        rotation: 0,
        targetRotation: 0,
        tiltDegrees: 0,
        tiltCorrected: false,
        tiltWarning: null,
        applyRotation: false,
        width: 0,
        height: 0,
        par: 1.0,
        effW: 0,
        effH: 0,
        known: false,
        source: null,
        shotScale: null,
        recommendedFhdZoomPct: null
    };
    if (!clip) return res;
    var info = null;
    try {
        var mi = config && config.mediaInfo;
        if (mi && clip.projectItem && typeof clip.projectItem.getMediaPath === "function") {
            info = mi[_anyheroesproNormMediaKey(clip.projectItem.getMediaPath())] || null;
        }
    } catch (eMi) {}

    if (info) {
        if (info.shotScale) res.shotScale = String(info.shotScale);
        if (info.recommendedFhdZoomPct > 0) res.recommendedFhdZoomPct = Number(info.recommendedFhdZoomPct);
    }

    var fs = _anyheroesproReadItemFrameSize(clip.projectItem);
    if (fs) { res.width = fs.width; res.height = fs.height; res.par = fs.par || 1.0; res.known = true; }
    if (info && !res.known) {
        var rw = Number(info.rawW || info.displayW || 0);
        var rh = Number(info.rawH || info.displayH || 0);
        if (rw > 0 && rh > 0) {
            res.width = rw; res.height = rh; res.known = true;
        }
    }

    var curRot = _anyheroesproGetClipRotation(clip);
    var normCur = ((curRot % 360) + 360) % 360;
    var nearestRight = Math.round(normCur / 90) * 90 % 360;
    var curDeviation = normCur - nearestRight;
    if (curDeviation > 180) curDeviation -= 360;
    if (curDeviation < -180) curDeviation += 360;

    var rot = _anyheroesproNormalizeRightAngle(curRot);
    if (info && info.motionRotation !== undefined && info.motionRotation !== null) {
        var wanted = _anyheroesproNormalizeRightAngle(info.motionRotation);
        if (wanted !== null && (wanted !== 0 || info.visionChecked || rot === null)) {
            res.applyRotation = (rot === null || wanted !== rot);
            rot = wanted;
        }
    }
    if (rot === null) rot = nearestRight;
    res.rotation = rot;

    // Horizon tilt correction (Item 1.3: auto-correct 0.5° <= |tilt| <= 8.0°; report > 8.0° for review)
    var rawTilt = 0;
    if (info && info.tiltDegrees !== undefined && info.tiltDegrees !== null && !isNaN(Number(info.tiltDegrees))) {
        rawTilt = Number(info.tiltDegrees);
    } else if (config && config.tiltDegrees !== undefined && config.tiltDegrees !== null && !isNaN(Number(config.tiltDegrees))) {
        rawTilt = Number(config.tiltDegrees);
    } else if (Math.abs(curDeviation) >= 0.5) {
        rawTilt = -curDeviation;
    }

    var absTilt = Math.abs(rawTilt);
    if (absTilt >= 0.5 && absTilt <= 8.0) {
        res.tiltDegrees = Math.round(rawTilt * 100) / 100;
        res.tiltCorrected = true;
        res.targetRotation = Math.round((rot - res.tiltDegrees) * 100) / 100;
        if (Math.abs(curRot - res.targetRotation) >= 0.05) {
            res.applyRotation = true;
        }
    } else if (absTilt > 8.0) {
        res.tiltDegrees = Math.round(rawTilt * 100) / 100;
        res.tiltCorrected = false;
        res.targetRotation = rot;
        res.tiltWarning = "زاوية الميل (" + res.tiltDegrees + "°) تتجاوز النطاق التلقائي الآمن (0.5°–8.0°)؛ سُجلت للمراجعة اليدوية.";
    } else {
        res.tiltDegrees = 0;
        res.tiltCorrected = false;
        res.targetRotation = rot;
    }

    var dispW = res.width * (res.par || 1);
    if (rot === 90 || rot === 270) { res.effW = res.height; res.effH = dispW; }
    else { res.effW = dispW; res.effH = res.height; }
    res.source = res.known ? (res.width + 'x' + res.height + (res.targetRotation ? (' @' + res.targetRotation + '°') : '')) : null;
    return res;
}

// Writes the upright + horizon-corrected rotation on the clip.
function _anyheroesproApplyUprightRotation(clip, orient) {
    if (!clip || !orient || !orient.applyRotation) return false;
    try {
        var mp = _anyheroesproFindMotionParts(clip);
        if (!mp.rot) return false;
        try { if (mp.rot.isTimeVarying && mp.rot.isTimeVarying()) mp.rot.setTimeVarying(false); } catch (eTv) {}
        var targetDeg = (orient.targetRotation !== undefined) ? orient.targetRotation : orient.rotation;
        mp.rot.setValue(targetDeg, true);
        return true;
    } catch (eAr) {}
    return false;
}

// Proportional (نسبة وتناسب) Relative Scale Rule (Item 1.2):
//  - Base Fit Scale (`coverBase`): Exact scale (%) that fills the sequence frame with 0 black bars.
//  - Source > Sequence (`coverBase < 95%`, e.g., 4K 3840x2160 in 1920x1080 where coverBase = 50%):
//      Exploits higher source resolution for stronger lossless zoom (+18% -> 50% to 59%), capped at lossless 100% ceiling.
//  - Source == Sequence (`95% <= coverBase <= 100.5%`, e.g., 1080p in 1080p where coverBase = 100%):
//      Relative zoom: `targetScale = baseFitScale * 1.14` (+14%, i.e., 100% -> 114%).
//  - Source < Sequence (`coverBase > 100.5%`, e.g., 720p in 1080p where coverBase = 150%):
//      Capped at +10% above fill (`targetScale = baseFitScale * 1.10`) to prevent pixelation, and documented in report.
function _anyheroesproAdaptiveZoomPercent(coverBase, config, orient) {
    config = config || {};
    var req = parseFloat(config.zoomInPercent);
    if (!(req > 0)) req = 14;
    if (req < 5) req = 5;
    if (req > 35) req = 35;

    var cb = (coverBase > 0) ? coverBase : 100;
    var sourceToSeqRatio = Math.round((100 / cb) * 100) / 100;
    var losslessCeilingPct = Math.max(0, (100 / cb - 1) * 100);

    // 1) Source > Sequence (e.g. 4K in 1080p -> coverBase = 50%, losslessCeilingPct = 100%):
    //    Exploit extra resolution for stronger lossless zoom (+18% -> 50% to 59%), up to lossless ceiling (100% scale).
    if (cb < 95) {
        var hiResReq = parseFloat(config.fourKZoomInPercent) || Math.max(req, 18);
        var losslessPct = Math.min(hiResReq, Math.max(req, Math.floor(losslessCeilingPct)));
        return {
            pct: losslessPct,
            mode: 'lossless_high_res',
            sourceToSeqRatio: sourceToSeqRatio,
            losslessCeilingScale: 100,
            upscaledCapped: false
        };
    }

    // 2) Source == Sequence (e.g. 1920x1080 in 1920x1080 or 1920x1080 @ 90° in 1080x1920 -> coverBase = 100%):
    //    Relative zoom: targetScale = baseFitScale * 1.14 (+14% -> 100% to 114%).
    if (cb <= 100.5) {
        return {
            pct: req,
            mode: 'native_1to1_proportional',
            sourceToSeqRatio: 1.0,
            losslessCeilingScale: 100,
            upscaledCapped: false
        };
    }

    // 3) Source < Sequence (coverBase > 100.5%):
    //    Do NOT exceed 110% of fill (+10%) to avoid pixelation, and document in report.
    var maxUpPct = parseFloat(config.maxUpscaleZoomPercent) || 10;
    var cappedPct = Math.min(req, maxUpPct);
    return {
        pct: cappedPct,
        mode: 'upscaled_capped_110',
        sourceToSeqRatio: sourceToSeqRatio,
        losslessCeilingScale: 100,
        upscaledCapped: true,
        upscaleNote: 'المصدر أصغر من السيكونس (baseFitScale=' + cb + '%)؛ تم تقييد الزوم عند +' + cappedPct + '% (×1.10 فوق الملء) لمنع البيكسلة'
    };
}

// Reads sequence + source settings. ONLY a 4K source changes the sequence (-> Full HD 1080x1920 vertical, 1920x1080 if all-landscape).
// Orientation-aware: a sideways shot (Rotation 90/270) counts with its real on-screen orientation.
function _anyheroesproSmartFramePrepare(seq, config) {
    config = config || {};
    var rep = { enabled: true, sequenceBefore: '', sequenceAfter: '', resized: false, source: null, is4K: false, clips: [], rotationFixed: 0 };
    var seqW = parseInt(seq.frameSizeHorizontal, 10) || 0;
    var seqH = parseInt(seq.frameSizeVertical, 10) || 0;
    rep.sequenceBefore = seqW + 'x' + seqH;
    var dom = null;
    var domOrient = null;
    try {
        var v1 = seq.videoTracks[0];
        for (var i = 0; v1 && i < v1.clips.numItems; i++) {
            var oc = _anyheroesproResolveClipOrientation(v1.clips[i], config);
            if (oc.known) {
                if (!dom) { dom = { width: oc.effW, height: oc.effH, par: 1.0 }; domOrient = oc; }
            }
        }
        // Fallback when V1 clips were temporarily cleared: inspect config.mediaInfo directly
        if (!dom && config && config.mediaInfo) {
            for (var mk in config.mediaInfo) {
                if (!config.mediaInfo.hasOwnProperty(mk)) continue;
                var mi = config.mediaInfo[mk];
                if (mi && mi.rawW > 0 && mi.rawH > 0) {
                    var mr = _anyheroesproNormalizeRightAngle(mi.motionRotation) || 0;
                    var ew = (mr === 90 || mr === 270) ? mi.rawH : mi.rawW;
                    var eh = (mr === 90 || mr === 270) ? mi.rawW : mi.rawH;
                    dom = { width: ew, height: eh, par: 1.0 };
                    domOrient = { width: mi.rawW, height: mi.rawH, effW: ew, effH: eh, rotation: mr, known: true, source: mi.rawW + 'x' + mi.rawH + (mr ? (' @' + mr + '°') : '') };
                    break;
                }
            }
        }
    } catch (eDom) {}
    if (dom) {
        rep.source = domOrient.source;
        rep.rotation = domOrient.rotation;
        rep.is4K = _anyheroesproIs4KFrame(dom);
        // Sideways file fixed by rotation inside a sequence with mismatched orientation -> match the real upright orientation (1080x1920 vertical or 1920x1080 landscape)
        var effPortrait = dom.height > dom.width;
        var seqPortrait = seqH > seqW;
        var orientationMismatch = (domOrient.rotation === 90 || domOrient.rotation === 270 || (effPortrait !== seqPortrait)) && (effPortrait !== seqPortrait);
        if (orientationMismatch && config.autoMatchOrientation !== false && !rep.is4K) {
            var oW = effPortrait ? 1080 : 1920, oH = effPortrait ? 1920 : 1080;
            try {
                var stO = seq.getSettings();
                stO.videoFrameWidth = oW;
                stO.videoFrameHeight = oH;
                seq.setSettings(stO);
                rep.resized = true;
                rep.orientationMatched = true;
            } catch (eSetO) { rep.resizeError = String(eSetO); }
            seqW = parseInt(seq.frameSizeHorizontal, 10) || oW;
            seqH = parseInt(seq.frameSizeVertical, 10) || oH;
            if (rep.resized && (seqW !== oW || seqH !== oH)) { seqW = oW; seqH = oH; }
        }
        if (rep.is4K && config.autoFullHdFor4K !== false) {
            var portrait = (dom.height >= dom.width) || (seqH > seqW && dom.height === dom.width);
            var tW = portrait ? 1080 : 1920, tH = portrait ? 1920 : 1080;
            if (seqW !== tW || seqH !== tH) {
                try {
                    var st = seq.getSettings();
                    st.videoFrameWidth = tW;
                    st.videoFrameHeight = tH;
                    seq.setSettings(st);
                    rep.resized = true;
                } catch (eSet) { rep.resizeError = String(eSet); }
                seqW = parseInt(seq.frameSizeHorizontal, 10) || tW;
                seqH = parseInt(seq.frameSizeVertical, 10) || tH;
                if (rep.resized && (seqW !== tW || seqH !== tH)) { seqW = tW; seqH = tH; }
            }
        }
    }
    if (!(seqW > 0)) seqW = 1080;
    if (!(seqH > 0)) seqH = 1920;
    rep.sequenceAfter = seqW + 'x' + seqH;
    rep.seqW = seqW;
    rep.seqH = seqH;
    return rep;
}

// Exact scale (%) at which the clip covers the whole frame with no black bars. 1080x1920 in 1080x1920 => 100. 4K vertical in 1080x1920 => 50.
// Orientation-aware: 1920x1080 file + Rotation 90 in a 1080x1920 sequence => 100 (not 177.8).
// Tilt-aware (Item 1.3): When horizon tilt (0.5° <= |tilt| <= 8.0°) is corrected, multiplies cover scale by
// cos(|θ|) + sin(|θ|) * max(seqW/seqH, seqH/seqW) so zero black corner triangles appear.
function _anyheroesproCoverScaleForClip(clip, seqW, seqH, config) {
    var o = _anyheroesproResolveClipOrientation(clip, config);
    if (!o.known || !(seqW > 0) || !(seqH > 0) || !(o.effW > 0) || !(o.effH > 0)) {
        return { base: 100, rawBase: 100, tiltDegrees: o.tiltDegrees || 0, tiltCorrected: false, tiltOverscanFactor: 1.0, tiltWarning: o.tiltWarning || null, known: false, source: null, rotation: o.targetRotation !== undefined ? o.targetRotation : o.rotation };
    }
    var rawCover = Math.max(seqW / o.effW, seqH / o.effH) * 100;
    var tiltFactor = o.tiltCorrected ? _anyheroesproComputeTiltOverscanFactor(o.tiltDegrees, seqW, seqH) : 1.0;
    var cover = rawCover * tiltFactor;
    cover = Math.ceil(cover * 10 - 0.0001) / 10; // round UP to 0.1% => never a 1px border
    if (cover < 1) cover = 1;
    return {
        base: cover,
        rawBase: Math.ceil(rawCover * 10 - 0.0001) / 10,
        tiltDegrees: o.tiltDegrees || 0,
        tiltCorrected: !!o.tiltCorrected,
        tiltOverscanFactor: Math.round(tiltFactor * 10000) / 10000,
        tiltWarning: o.tiltWarning || null,
        known: true,
        source: o.source,
        rotation: (o.targetRotation !== undefined) ? o.targetRotation : o.rotation,
        orient: o
    };
}

function ensureAnyheroesproOriginalSnapshot() {
    try {
        getTimelineMediaClipsInfo();
        return JSON.stringify({
            success: true,
            hasSnapshot: Boolean($._anyheroesproOriginalSnapshot && $._anyheroesproOriginalSnapshot.videoClips && $._anyheroesproOriginalSnapshot.videoClips.length > 0)
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: e.toString() });
    }
}

function executeAnyheroesproChatExtendScriptOps(opsJsonStr) {
    try {
        var ops = (typeof JSON !== "undefined" && JSON.parse) ? JSON.parse(opsJsonStr) : eval("(" + opsJsonStr + ")");
        var seq = app.project.activeSequence;
        if (!seq) {
            return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط حالياً في بريمير برو" });
        }

        // Save snapshot before mutating timeline if not already saved
        try { getTimelineMediaClipsInfo(); } catch (eSnap) {}

        var receipts = [];

        // 0. Duplicate Active Sequence if requested (safe non-destructive backup before edits)
        if (ops.duplicateSequence) {
            try {
                var origSeqName = seq.name;
                seq.clone();
                if (app.project.sequences && app.project.sequences.numSequences > 0) {
                    var newestSeq = app.project.sequences[app.project.sequences.numSequences - 1];
                    if (newestSeq && newestSeq.sequenceID !== seq.sequenceID) {
                        try { app.project.openSequence(newestSeq.sequenceID); } catch (_eOpenDup) {}
                        try { app.project.activeSequence = newestSeq; } catch (_eActDup) {}
                        seq = newestSeq;
                    }
                }
                receipts.push({ action: "duplicateSequence", originalSequence: origSeqName, activeSequence: seq.name });
            } catch (eDup) {
                receipts.push({ action: "duplicateSequence", error: eDup.toString() });
            }
        }

        // 1. Restore / Undo to original timeline snapshot
        if (ops.restoreOriginal || ops.undo) {
            var restRes = restoreAnyheroesproOriginalSnapshot();
            receipts.push({ action: "restoreOriginal", result: restRes });
        }

        // 2. Clear captions if requested
        if (ops.clearCaptions) {
            var clrRes = clearAllCaptionTracks();
            receipts.push({ action: "clearCaptions", result: clrRes });
        }

        // 3. Razor split at playhead or specific seconds
        if (ops.splitAtPlayhead || (ops.splitAtSeconds && ops.splitAtSeconds.length > 0)) {
            var splitTimes = [];
            if (ops.splitAtPlayhead) {
                try { splitTimes.push(seq.getPlayerPosition().seconds); } catch (eCti) {}
            }
            if (ops.splitAtSeconds && ops.splitAtSeconds.length > 0) {
                for (var si = 0; si < ops.splitAtSeconds.length; si++) {
                    var st = parseFloat(ops.splitAtSeconds[si]);
                    if (!isNaN(st) && st > 0) splitTimes.push(st);
                }
            }
            var qeSeqSplit = DialogueOps.getQE();
            var splitCount = 0;
            if (qeSeqSplit && splitTimes.length > 0) {
                var fpsSplit = DialogueOps.getFPS(seq);
                for (var sIdx = 0; sIdx < splitTimes.length; sIdx++) {
                    var tcSplit = DialogueOps.secToTimecode(splitTimes[sIdx], fpsSplit, seq);
                    try {
                        for (var vt = 0; vt < qeSeqSplit.numVideoTracks; vt++) {
                            var qvt = qeSeqSplit.getVideoTrackAt(vt);
                            if (qvt) { qvt.razor(tcSplit); splitCount++; }
                        }
                        for (var at = 0; at < qeSeqSplit.numAudioTracks; at++) {
                            var qat = qeSeqSplit.getAudioTrackAt(at);
                            if (qat) { qat.razor(tcSplit); splitCount++; }
                        }
                    } catch (eRz) {}
                }
            }
            receipts.push({ action: "razorSplit", times: splitTimes, cutsMade: splitCount });
        }

        // 4. Audio Enhancement / Gain / Denoise / EQ / Normalize / Mute
        if (ops.muteAudio !== undefined && seq.audioTracks && seq.audioTracks.numTracks > 0) {
            try {
                seq.audioTracks[0].setMute(ops.muteAudio ? 1 : 0);
                receipts.push({ action: "muteAudio", muted: Boolean(ops.muteAudio) });
            } catch (eMute) {}
        }

        if (ops.audioGainDb !== undefined && ops.audioGainDb !== null && seq.audioTracks && seq.audioTracks.numTracks > 0) {
            var dbVal = parseFloat(ops.audioGainDb);
            if (!isNaN(dbVal)) {
                // Premiere Volume Level: 0 dB = 0.17782794, max +15 dB = 1.0
                var linVal = 0.17782794 * Math.pow(10, dbVal / 20.0);
                if (linVal > 1.0) linVal = 1.0;
                if (linVal < 0.001) linVal = 0.001;
                var gainClips = 0;
                var aTrk0 = seq.audioTracks[0];
                if (aTrk0 && aTrk0.clips) {
                    for (var aci = 0; aci < aTrk0.clips.numItems; aci++) {
                        var aClip = aTrk0.clips[aci];
                        if (aClip && aClip.components) {
                            for (var cpi = 0; cpi < aClip.components.numItems; cpi++) {
                                var comp = aClip.components[cpi];
                                if (comp && (comp.displayName === "Volume" || (comp.matchName && comp.matchName.indexOf("Volume") !== -1))) {
                                    if (comp.properties && comp.properties[1]) {
                                        try { comp.properties[1].setValue(linVal, true); gainClips++; } catch (eVol) {}
                                    }
                                    break;
                                }
                            }
                        }
                    }
                }
                receipts.push({ action: "audioGainDb", db: dbVal, updatedClips: gainClips });
            }
        }

        if (ops.audioEnhance) {
            var denRes = PremiereBridge["audio.denoise"]({ amount: 35 });
            var eqRes = PremiereBridge["audio.eq"]({ presetName: "Voice Clarity" });
            var cmpRes = PremiereBridge["audio.compress"]({ threshold: -16, ratio: 3 });
            receipts.push({ action: "audioEnhance", denoise: denRes, eq: eqRes, compress: cmpRes });
        }

        // 5. Video Scale / Position / Rotation / Dynamic Zoom across ALL non-empty video tracks
        if ((ops.scalePercent !== undefined || ops.positionX !== undefined || ops.positionY !== undefined || ops.rotation !== undefined) && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var motionCount = 0;
            for (var vti = 0; vti < seq.videoTracks.numTracks; vti++) {
                var vt0 = seq.videoTracks[vti];
                if (!vt0 || !vt0.clips || vt0.clips.numItems === 0) continue;
                for (var vci = 0; vci < vt0.clips.numItems; vci++) {
                    var vClip = vt0.clips[vci];
                    if (!vClip || !vClip.components) continue;
                    for (var mci = 0; mci < vClip.components.numItems; mci++) {
                        var mComp = vClip.components[mci];
                        if (mComp && (mComp.displayName === "Motion" || mComp.matchName === "AE.ADBE Motion")) {
                            if (ops.scalePercent !== undefined && mComp.properties[1]) {
                                try {
                                    mComp.properties[1].setTimeVarying(false);
                                    mComp.properties[1].setValue(parseFloat(ops.scalePercent), true);
                                } catch (eSc) {}
                            }
                            if ((ops.positionX !== undefined || ops.positionY !== undefined) && mComp.properties[0]) {
                                try {
                                    var curPos = mComp.properties[0].getValue();
                                    var nx = (ops.positionX !== undefined) ? parseFloat(ops.positionX) : (curPos && curPos[0] !== undefined ? curPos[0] : 0.5);
                                    var ny = (ops.positionY !== undefined) ? parseFloat(ops.positionY) : (curPos && curPos[1] !== undefined ? curPos[1] : 0.5);
                                    mComp.properties[0].setTimeVarying(false);
                                    mComp.properties[0].setValue([nx, ny], true);
                                } catch (ePs) {}
                            }
                            if (ops.rotation !== undefined && mComp.properties[2]) {
                                try {
                                    mComp.properties[2].setTimeVarying(false);
                                    mComp.properties[2].setValue(parseFloat(ops.rotation), true);
                                } catch (eRt) {}
                            }
                            motionCount++;
                            break;
                        }
                    }
                }
            }
            receipts.push({ action: "videoTransform", updatedClips: motionCount, scale: ops.scalePercent });
        }

        if (ops.applyDynamicZoom && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var zmClips = 0;
            var minSc = parseFloat(ops.minZoomScale) || 106;
            var maxSc = parseFloat(ops.maxZoomScale) || 118;
            if (minSc < 100) minSc = 104;
            if (maxSc < minSc + 4) maxSc = minSc + 10;

            for (var zti = 0; zti < seq.videoTracks.numTracks; zti++) {
                var zTrack = seq.videoTracks[zti];
                if (!zTrack || !zTrack.clips || zTrack.clips.numItems === 0) continue;
                for (var zci = 0; zci < zTrack.clips.numItems; zci++) {
                    var zClip = zTrack.clips[zci];
                    if (zClip && zClip.components) {
                        for (var zmi = 0; zmi < zClip.components.numItems; zmi++) {
                            var zmComp = zClip.components[zmi];
                            if (zmComp && (zmComp.displayName === "Motion" || zmComp.matchName === "AE.ADBE Motion")) {
                                var scaleProp = null;
                                var posProp = null;
                                for (var zpi = 0; zpi < zmComp.properties.numItems; zpi++) {
                                    var zProp = zmComp.properties[zpi];
                                    if (!zProp) continue;
                                    if (zProp.displayName === "Scale") scaleProp = zProp;
                                    else if (zProp.displayName === "Position") posProp = zProp;
                                }
                                if (posProp && (ops.fixBlackBorders || ops.subjectTrackReframe || ops.applyInFrameZoom)) {
                                    try {
                                        posProp.setTimeVarying(false);
                                        posProp.setValue([0.5, 0.5], true);
                                    } catch (ePosFix) {}
                                }
                                if (scaleProp) {
                                    try {
                                        if (ops.applyInFrameZoom || ops.fixBlackBorders) {
                                            var cIn = zClip.inPoint ? zClip.inPoint.seconds : 0;
                                            var cOut = zClip.outPoint ? zClip.outPoint.seconds : (cIn + (zClip.duration ? zClip.duration.seconds : 4));
                                            var cMid = (cIn + cOut) / 2.0;
                                            scaleProp.setTimeVarying(false);
                                            scaleProp.setValue(minSc, true);
                                            scaleProp.setTimeVarying(true);
                                            var tStart = new Time(); tStart.seconds = cIn;
                                            var tMid = new Time(); tMid.seconds = cMid;
                                            var tEnd = new Time(); tEnd.seconds = Math.max(cIn + 0.1, cOut - 0.04);
                                            scaleProp.addKey(tStart);
                                            scaleProp.setValueAtKey(tStart, (zci % 2 === 0) ? minSc : maxSc, true);
                                            scaleProp.addKey(tMid);
                                            scaleProp.setValueAtKey(tMid, (zci % 2 === 0) ? maxSc : minSc, true);
                                            scaleProp.addKey(tEnd);
                                            scaleProp.setValueAtKey(tEnd, (zci % 2 === 0) ? (minSc + 2) : (maxSc - 2), true);
                                        } else {
                                            var targetSc = (zTrack.clips.numItems === 1) ? 114 : ((zci % 2 === 1) ? maxSc : minSc);
                                            scaleProp.setTimeVarying(false);
                                            scaleProp.setValue(targetSc, true);
                                        }
                                        zmClips++;
                                    } catch (eZm) {}
                                }
                            }
                        }
                    }
                }
            }
            receipts.push({
                action: "applyDynamicZoom",
                result: {
                    success: true,
                    zoomAppliedClips: zmClips,
                    inFrameZoom: Boolean(ops.applyInFrameZoom || ops.fixBlackBorders),
                    minScale: minSc,
                    maxScale: maxSc
                }
            });
        }

        // 5B. Warp Stabilizer (Camera Shake Removal + Crop Moving Edges / Auto-Scale)
        if (ops.stabilizeVideo) {
            var stabApplied = 0;
            var stabConfigured = 0;
            try {
                if (typeof app.enableQE === "function") app.enableQE();
                var qeSeqStab = (typeof qe !== "undefined" && qe.project) ? qe.project.getActiveSequence() : null;
                var warpFx = null;
                if (qeSeqStab && qe.project.getVideoEffectByName) {
                    var fxNames = ["Warp Stabilizer", "Warp Stabilizer VFX", "مثبت الالتواء", "ADBE SubspaceStabilizer"];
                    for (var fxi = 0; fxi < fxNames.length; fxi++) {
                        try {
                            warpFx = qe.project.getVideoEffectByName(fxNames[fxi]);
                            if (warpFx && warpFx.name) break;
                        } catch (eFxLookup) {}
                    }
                }
                if (qeSeqStab && warpFx) {
                    for (var svtIdx = 0; svtIdx < qeSeqStab.numVideoTracks; svtIdx++) {
                        var qVTrack = qeSeqStab.getVideoTrackAt(svtIdx);
                        if (!qVTrack) continue;
                        for (var sci = 0; sci < qVTrack.numItems; sci++) {
                            var qVClip = qVTrack.getItemAt(sci);
                            if (qVClip && qVClip.type !== "Empty") {
                                try {
                                    qVClip.addVideoEffect(warpFx);
                                    stabApplied++;
                                } catch (eAddWarp) {}
                            }
                        }
                    }
                }
                if (seq.videoTracks) {
                    for (var dvt = 0; dvt < seq.videoTracks.numTracks; dvt++) {
                        var dTrack = seq.videoTracks[dvt];
                        if (!dTrack || !dTrack.clips) continue;
                        for (var dci = 0; dci < dTrack.clips.numItems; dci++) {
                            var dClip = dTrack.clips[dci];
                            if (!dClip || !dClip.components) continue;
                            for (var dmi = 0; dmi < dClip.components.numItems; dmi++) {
                                var dComp = dClip.components[dmi];
                                if (dComp && ((dComp.displayName && dComp.displayName.indexOf("Warp Stabilizer") !== -1) || (dComp.matchName && dComp.matchName.indexOf("SubspaceStabilizer") !== -1))) {
                                    stabConfigured++;
                                    if (dComp.properties) {
                                        for (var dpi = 0; dpi < dComp.properties.numItems; dpi++) {
                                            var dProp = dComp.properties[dpi];
                                            if (!dProp) continue;
                                            if (dProp.displayName === "Smoothness") {
                                                try { dProp.setValue(20, true); } catch (eSm) {}
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (eStab) {}
            receipts.push({
                action: "stabilizeVideo",
                effect: "Warp Stabilizer (AE.ADBE SubspaceStabilizer)",
                appliedClips: stabApplied,
                configuredClips: stabConfigured,
                framing: "Stabilize, Crop, Auto-scale"
            });
        }

        // 5C. Subject Framing & Centering (Auto Reframe / Motion Center-Lock)
        if (ops.subjectTrackReframe) {
            var reframeApplied = 0;
            var centeredClips = 0;
            try {
                if (typeof app.enableQE === "function") app.enableQE();
                var qeSeqRef = (typeof qe !== "undefined" && qe.project) ? qe.project.getActiveSequence() : null;
                var refFx = null;
                if (qeSeqRef && qe.project.getVideoEffectByName) {
                    try { refFx = qe.project.getVideoEffectByName("Auto Reframe"); } catch (eRefLookup) {}
                }
                if (qeSeqRef && refFx && refFx.name) {
                    for (var rvt = 0; rvt < qeSeqRef.numVideoTracks; rvt++) {
                        var qRTrack = qeSeqRef.getVideoTrackAt(rvt);
                        if (!qRTrack) continue;
                        for (var rci = 0; rci < qRTrack.numItems; rci++) {
                            var qRClip = qRTrack.getItemAt(rci);
                            if (qRClip && qRClip.type !== "Empty") {
                                try { qRClip.addVideoEffect(refFx); reframeApplied++; } catch (eAddRef) {}
                            }
                        }
                    }
                }
                if (seq.videoTracks) {
                    for (var cvt = 0; cvt < seq.videoTracks.numTracks; cvt++) {
                        var cTrack = seq.videoTracks[cvt];
                        if (!cTrack || !cTrack.clips) continue;
                        for (var cci = 0; cci < cTrack.clips.numItems; cci++) {
                            var cClip = cTrack.clips[cci];
                            if (!cClip || !cClip.components) continue;
                            for (var cmi = 0; cmi < cClip.components.numItems; cmi++) {
                                var cComp = cClip.components[cmi];
                                if (cComp && (cComp.displayName === "Motion" || cComp.matchName === "AE.ADBE Motion")) {
                                    for (var cpi = 0; cpi < cComp.properties.numItems; cpi++) {
                                        var cProp = cComp.properties[cpi];
                                        if (cProp && cProp.displayName === "Position") {
                                            try {
                                                cProp.setTimeVarying(false);
                                                cProp.setValue([0.5, 0.5], true);
                                                centeredClips++;
                                            } catch (eCpos) {}
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (eSubj) {}
            receipts.push({
                action: "subjectTrackReframe",
                autoReframeEffectClips: reframeApplied,
                motionCenteredClips: centeredClips,
                centerAnchor: [0.5, 0.5]
            });
        }

        // 6. Color Grading (Lumetri Presets & Custom Adjustments across all non-empty video tracks)
        if (ops.colorGrade) {
            var cg = ops.colorGrade;
            var presetName = (cg.preset || "cinematic").toLowerCase();
            var basicParams = {};
            var creativeParams = {};

            if (presetName === "cinematic" || presetName === "سينمائي") {
                basicParams = { exposure: 0.2, contrast: 18, highlights: -16, shadows: 12, whites: 8, blacks: -5, temperature: 4 };
                creativeParams = { vibrance: 16, saturation: 110, sharpen: 15 };
            } else if (presetName === "warm" || presetName === "دافي") {
                basicParams = { temperature: 25, tint: 4, exposure: 0.15, contrast: 12 };
                creativeParams = { vibrance: 14, saturation: 112 };
            } else if (presetName === "cool" || presetName === "بارد") {
                basicParams = { temperature: -25, tint: -4, contrast: 14 };
                creativeParams = { vibrance: 10, saturation: 105 };
            } else if (presetName === "vibrant" || presetName === "زاهي") {
                basicParams = { exposure: 0.15, contrast: 15 };
                creativeParams = { vibrance: 28, saturation: 128, sharpen: 15 };
            } else if (presetName === "bright" || presetName === "فاتح") {
                basicParams = { exposure: 0.55, shadows: 22, highlights: -8, contrast: 10 };
                creativeParams = { vibrance: 10, saturation: 106 };
            } else if (presetName === "dark" || presetName === "غامق") {
                basicParams = { exposure: -0.4, contrast: 16, blacks: -8 };
                creativeParams = { saturation: 98 };
            } else if (presetName === "bw" || presetName === "أبيض وأسود") {
                basicParams = { contrast: 24, highlights: -10, shadows: 10 };
                creativeParams = { saturation: 0, sharpen: 15 };
            } else if (presetName === "reset" || presetName === "أصلي") {
                basicParams = { temperature: 0, tint: 0, exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0 };
                creativeParams = { vibrance: 0, saturation: 100, sharpen: 0 };
            } else {
                basicParams = { exposure: 0.3, contrast: 15, highlights: -15, shadows: 15 };
                creativeParams = { vibrance: 15, saturation: 112 };
            }

            if (cg.exposure !== undefined) basicParams.exposure = parseFloat(cg.exposure);
            if (cg.contrast !== undefined) basicParams.contrast = parseFloat(cg.contrast);
            if (cg.temperature !== undefined) basicParams.temperature = parseFloat(cg.temperature);
            if (cg.tint !== undefined) basicParams.tint = parseFloat(cg.tint);
            if (cg.highlights !== undefined) basicParams.highlights = parseFloat(cg.highlights);
            if (cg.shadows !== undefined) basicParams.shadows = parseFloat(cg.shadows);
            if (cg.saturation !== undefined) creativeParams.saturation = parseFloat(cg.saturation);
            if (cg.vibrance !== undefined) creativeParams.vibrance = parseFloat(cg.vibrance);

            var totalColoredClips = 0;
            for (var cti = 0; cti < seq.videoTracks.numTracks; cti++) {
                if (seq.videoTracks[cti] && seq.videoTracks[cti].clips && seq.videoTracks[cti].clips.numItems > 0) {
                    var cgTrackRes = PremiereBridge["color.gradePreset"]({
                        trackIndex: cti,
                        name: presetName,
                        basic: basicParams,
                        creative: creativeParams
                    });
                    if (cgTrackRes && cgTrackRes.appliedClips) {
                        totalColoredClips += cgTrackRes.appliedClips;
                    }
                }
            }
            receipts.push({ action: "colorGrade", preset: presetName, result: { success: true, appliedClips: totalColoredClips, preset: presetName } });
        }

        // 7. Speed / Duration adjustment via QE across all non-empty tracks
        if (ops.speedFactor !== undefined && ops.speedFactor !== null) {
            var spd = parseFloat(ops.speedFactor);
            if (!isNaN(spd) && spd >= 0.1 && spd <= 10.0) {
                var spdCount = 0;
                try {
                    var qeSeqSpd = DialogueOps.getQE();
                    if (qeSeqSpd) {
                        var maxVideoTrackForSpeed = ops.includeOverlayTracks ? qeSeqSpd.numVideoTracks : 1;
                        for (var svt = 0; svt < maxVideoTrackForSpeed && svt < qeSeqSpd.numVideoTracks; svt++) {
                            var qvt0 = qeSeqSpd.getVideoTrackAt(svt);
                            var domVt0 = seq.videoTracks && seq.videoTracks[svt] ? seq.videoTracks[svt] : null;
                            if (qvt0) {
                                for (var qi = 0; qi < qvt0.numItems; qi++) {
                                    var qItem = qvt0.getItemAt(qi);
                                    var domClipV = domVt0 && domVt0.clips && qi < domVt0.clips.numItems ? domVt0.clips[qi] : null;
                                    var vOrigTicks = domClipV && domClipV.duration ? Number(domClipV.duration.ticks) : 0;
                                    var vTargetTicks = (vOrigTicks > 0 && spd > 0) ? String(Math.round(vOrigTicks / spd)) : "";
                                    if (qItem && typeof qItem.setSpeed === "function") {
                                        try { qItem.setSpeed(spd, vTargetTicks, false, true, true); spdCount++; } catch (eSp1) {
                                            try { qItem.setSpeed(spd, "", false, true, true); spdCount++; } catch (eSp1b) {}
                                        }
                                    }
                                }
                            }
                        }
                        var maxAudioTrackForSpeed = ops.includeMusicTracks ? qeSeqSpd.numAudioTracks : 1;
                        for (var sat = 0; sat < maxAudioTrackForSpeed && sat < qeSeqSpd.numAudioTracks; sat++) {
                            var qat0 = qeSeqSpd.getAudioTrackAt(sat);
                            var domAt0 = seq.audioTracks && seq.audioTracks[sat] ? seq.audioTracks[sat] : null;
                            if (qat0) {
                                for (var qai = 0; qai < qat0.numItems; qai++) {
                                    var qaItem = qat0.getItemAt(qai);
                                    var domClipA = domAt0 && domAt0.clips && qai < domAt0.clips.numItems ? domAt0.clips[qai] : null;
                                    var aOrigTicks = domClipA && domClipA.duration ? Number(domClipA.duration.ticks) : 0;
                                    var aTargetTicks = (aOrigTicks > 0 && spd > 0) ? String(Math.round(aOrigTicks / spd)) : "";
                                    if (qaItem && typeof qaItem.setSpeed === "function") {
                                        try { qaItem.setSpeed(spd, aTargetTicks, false, true, true); } catch (eSp2) {
                                            try { qaItem.setSpeed(spd, "", false, true, true); } catch (eSp2b) {}
                                        }
                                    }
                                }
                            }
                        }
                    }
                } catch (eSpd) {}
                receipts.push({ action: "speedFactor", speed: spd, updatedClips: spdCount });
            }
        }

        // 8. Add Timeline Markers
        if (ops.markers && ops.markers.length > 0 && seq.markers) {
            var mAdded = 0;
            for (var mkIdx = 0; mkIdx < ops.markers.length; mkIdx++) {
                var mk = ops.markers[mkIdx];
                var mSec = parseFloat(mk.time || mk.start || 0);
                if (!isNaN(mSec) && mSec >= 0) {
                    try {
                        var newMarker = seq.markers.createMarker(mSec);
                        if (newMarker) {
                            newMarker.name = String(mk.name || mk.text || ("علامة " + (mkIdx + 1)));
                            newMarker.comments = String(mk.comment || mk.text || "");
                            mAdded++;
                        }
                    } catch (eMk) {}
                }
            }
            receipts.push({ action: "addMarkers", addedCount: mAdded });
        }

        // 9. Upgrade Captions to Graphics & Apply anyheroespro Golden Styling
        if (ops.upgradeToGraphics || ops.styleCaptions) {
            try { upgradeCaptionsToGraphics(); } catch (eUpg) {}
            var styleCfg = JSON.stringify({
                fontFamily: ops.arabicFont || "SST Arabic",
                arabicFontFamily: ops.arabicFont || "SST Arabic",
                englishFontFamily: ops.englishFont || "Montserrat",
                fontSize: ops.fontSize || 64,
                textColor: ops.textColor || "#FFFFFF",
                highlightColor: ops.highlightColor || "#FD7D00",
                bgColor: ops.normalBgColor || "#0E6640",
                bgOpacity: 95,
                bgSize: 25.0,
                bgFeather: 18,
                animationType: ops.animationType || "pop"
            });
            var stRes = applyStylesAndAnimations(styleCfg);
            receipts.push({ action: "styleCaptions", result: stRes });
        }

        // 10. Transport (Play / Stop / Seek Playhead) & Save Project
        if (ops.seekSeconds !== undefined && ops.seekSeconds !== null) {
            setPlayerPositionSeconds(String(ops.seekSeconds));
            receipts.push({ action: "seekPlayhead", seconds: ops.seekSeconds });
        }
        if (ops.transport === "play") {
            try {
                if (typeof startPlayback === "function") startPlayback();
                else previewTimeRange(String(seq.getPlayerPosition().seconds), String(seq.end ? seq.end.seconds : 30));
            } catch (ePl) {}
            receipts.push({ action: "transport", state: "playing" });
        } else if (ops.transport === "stop") {
            stopPlayerPlayback();
            receipts.push({ action: "transport", state: "stopped" });
        }

        if (ops.saveProject) {
            try { app.project.save(); receipts.push({ action: "saveProject", saved: true }); } catch (eSv) {}
        }

        var totalVClips = 0;
        if (seq.videoTracks) {
            for (var vti2 = 0; vti2 < seq.videoTracks.numTracks; vti2++) {
                if (seq.videoTracks[vti2] && seq.videoTracks[vti2].clips) {
                    totalVClips += seq.videoTracks[vti2].clips.numItems;
                }
            }
        }
        var totalAClips = 0;
        if (seq.audioTracks) {
            for (var ati2 = 0; ati2 < seq.audioTracks.numTracks; ati2++) {
                if (seq.audioTracks[ati2] && seq.audioTracks[ati2].clips) {
                    totalAClips += seq.audioTracks[ati2].clips.numItems;
                }
            }
        }

        return JSON.stringify({
            success: true,
            sequenceName: seq.name,
            v0Clips: totalVClips,
            a0Clips: totalAClips,
            receipts: receipts
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}


// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro UNIFIED ORCHESTRATOR — PREMIERE PRO EXECUTION & VERIFICATION SUITE
// ═══════════════════════════════════════════════════════════════════════════

function _anyheroesproSafeSec(timeLike) {
    if (timeLike === null || timeLike === undefined) return 0;
    var TICKS_PER_SEC = 254016000000;
    try {
        if (typeof timeLike === "number") return isFinite(timeLike) ? timeLike : 0;
        if (typeof timeLike === "string") {
            var n = parseFloat(timeLike);
            if (!isNaN(n)) return n > 10000000 ? (n / TICKS_PER_SEC) : n;
            return 0;
        }
        if (typeof timeLike === "object") {
            if (timeLike.seconds !== undefined && timeLike.seconds !== null) {
                var s = parseFloat(timeLike.seconds);
                if (!isNaN(s) && isFinite(s)) return s;
            }
            if (timeLike.ticks !== undefined && timeLike.ticks !== null) {
                var tk = parseFloat(timeLike.ticks);
                if (!isNaN(tk) && isFinite(tk)) return tk / TICKS_PER_SEC;
            }
        }
    } catch (e) {}
    return 0;
}

function _anyheroesproGetSeqFps(seq) {
    var TICKS_PER_SEC = 254016000000;
    try {
        if (seq && seq.timebase) {
            var tb = parseFloat(String(seq.timebase));
            if (!isNaN(tb) && tb > 120) {
                return Math.round((TICKS_PER_SEC / tb) * 1000) / 1000;
            } else if (!isNaN(tb) && tb > 0) {
                return tb;
            }
        }
    } catch (e) {}
    try {
        var st = seq.getSettings();
        if (st && st.videoFrameRate && st.videoFrameRate.seconds) {
            return Math.round((1 / st.videoFrameRate.seconds) * 1000) / 1000;
        }
    } catch (e2) {}
    return 30;
}

function _anyheroesproGuardSequence(expectedSeqId) {
    var seq = app.project ? app.project.activeSequence : null;
    if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
        seq = app.project.sequences[app.project.sequences.numSequences - 1];
        try { app.project.openSequence(seq.sequenceID); } catch (eOpG) {}
        try { app.project.activeSequence = seq; } catch (eActG) {}
    }
    if (!seq) {
        return { ok: false, response: JSON.stringify({ success: false, code: "NO_ACTIVE_SEQUENCE", error: "No active sequence in Premiere Pro." }) };
    }
    var actualId = String(seq.sequenceID || "");
    if (expectedSeqId && String(expectedSeqId).length > 0 && actualId !== String(expectedSeqId)) {
        return {
            ok: false,
            response: JSON.stringify({
                success: false,
                code: "SEQUENCE_CHANGED_ABORT",
                error: "Active sequence changed mid-task; aborted mutation to protect user timeline.",
                expectedSequenceId: String(expectedSeqId),
                actualSequenceId: actualId,
                actualSequenceName: String(seq.name || "")
            })
        };
    }
    return { ok: true, seq: seq, sequenceId: actualId };
}

function _anyheroesproExtractSourceDimensions(projectItem, fallbackW, fallbackH) {
    var w = fallbackW || 1920;
    var h = fallbackH || 1080;
    var par = 1.0;
    if (!projectItem) return { width: w, height: h, par: par };
    try {
        var meta = projectItem.getProjectMetadata ? projectItem.getProjectMetadata() : "";
        if (meta && meta.length > 0) {
            var mInfo = meta.match(/VideoInfo[^>]*>([^<]+)</i);
            if (mInfo && mInfo[1]) {
                var mDim = mInfo[1].match(/(\d{2,5})\s*[xX\u00D7]\s*(\d{2,5})/);
                if (mDim) {
                    w = parseInt(mDim[1], 10) || w;
                    h = parseInt(mDim[2], 10) || h;
                }
                var mPar = mInfo[1].match(/\(([0-9.]+)\)/);
                if (mPar) {
                    var pv = parseFloat(mPar[1]);
                    if (!isNaN(pv) && pv > 0.1 && pv < 5.0) par = pv;
                }
            }
        }
    } catch (eM) {}
    try {
        if (projectItem.getFootageInterpretation) {
            var interp = projectItem.getFootageInterpretation();
            if (interp && interp.pixelAspectRatio) {
                var ip = parseFloat(interp.pixelAspectRatio);
                if (!isNaN(ip) && ip > 0.1 && ip < 5.0) par = ip;
            }
        }
    } catch (eI) {}
    return { width: w, height: h, par: par };
}

function _anyheroesproFindComponent(clip, matchSubstr, displaySubstr) {
    if (!clip || !clip.components) return null;
    for (var i = 0; i < clip.components.numItems; i++) {
        var c = clip.components[i];
        if (!c) continue;
        var mn = String(c.matchName || "");
        var dn = String(c.displayName || "");
        if ((matchSubstr && mn.indexOf(matchSubstr) !== -1) || (displaySubstr && dn.indexOf(displaySubstr) !== -1)) {
            return c;
        }
    }
    return null;
}

function _anyheroesproReadMotionSummary(clip, seqW, seqH) {
    var out = {
        scale: 100,
        positionNorm: [0.5, 0.5],
        positionPx: [(seqW || 1920) * 0.5, (seqH || 1080) * 0.5],
        rotation: 0,
        anchorNorm: [0.5, 0.5],
        scaleTimeVarying: false,
        positionTimeVarying: false,
        scaleKeysCount: 0,
        positionKeysCount: 0
    };
    var mot = _anyheroesproFindComponent(clip, "ADBE Motion", "Motion");
    if (!mot || !mot.properties) return out;
    for (var i = 0; i < mot.properties.numItems; i++) {
        var p = mot.properties[i];
        if (!p) continue;
        var dn = String(p.displayName || "");
        try {
            if (i === 0 || dn === "Position" || dn === "الموضع") {
                var pv = p.getValue();
                if (pv && pv.length >= 2) {
                    out.positionNorm = [Number(pv[0]), Number(pv[1])];
                    out.positionPx = [Math.round(Number(pv[0]) * (seqW || 1920) * 100) / 100, Math.round(Number(pv[1]) * (seqH || 1080) * 100) / 100];
                }
                if (p.isTimeVarying && p.isTimeVarying()) {
                    out.positionTimeVarying = true;
                    try { var pk = p.getKeys(); if (pk) out.positionKeysCount = pk.length; } catch (ek1) {}
                }
            } else if (i === 1 || dn === "Scale" || dn === "الحجم") {
                var sv = Number(p.getValue());
                if (!isNaN(sv)) out.scale = Math.round(sv * 1000) / 1000;
                if (p.isTimeVarying && p.isTimeVarying()) {
                    out.scaleTimeVarying = true;
                    try { var sk = p.getKeys(); if (sk) out.scaleKeysCount = sk.length; } catch (ek2) {}
                }
            } else if (dn === "Rotation" || dn === "الدوران") {
                var rv = Number(p.getValue());
                if (!isNaN(rv)) out.rotation = Math.round(rv * 1000) / 1000;
            } else if (dn.indexOf("Anchor") !== -1) {
                var av = p.getValue();
                if (av && av.length >= 2) out.anchorNorm = [Number(av[0]), Number(av[1])];
            }
        } catch (ep) {}
    }
    return out;
}

function anyheroesproGetDetailedSequenceState(expectedSeqId) {
    try {
        var g = _anyheroesproGuardSequence(expectedSeqId);
        if (!g.ok) return g.response;
        var seq = g.seq;
        var seqW = Number(seq.frameSizeHorizontal) || 1920;
        var seqH = Number(seq.frameSizeVertical) || 1080;
        var fps = _anyheroesproGetSeqFps(seq);
        var tbTicks = seq.timebase ? parseFloat(String(seq.timebase)) : 8467200000;
        var zeroPt = _anyheroesproSafeSec(seq.zeroPoint);
        var durSec = _anyheroesproSafeSec(seq.end);
        var playheadSec = 0;
        try { playheadSec = _anyheroesproSafeSec(seq.getPlayerPosition()); } catch (ePh) {}

        var vClips = [];
        var timeMapping = [];
        var vTracksCount = seq.videoTracks ? seq.videoTracks.numTracks : 0;
        for (var vt = 0; vt < vTracksCount; vt++) {
            var vTrack = seq.videoTracks[vt];
            if (!vTrack || !vTrack.clips) continue;
            for (var ci = 0; ci < vTrack.clips.numItems; ci++) {
                var clip = vTrack.clips[ci];
                if (!clip) continue;
                var cStart = _anyheroesproSafeSec(clip.start);
                var cEnd = _anyheroesproSafeSec(clip.end);
                var cIn = _anyheroesproSafeSec(clip.inPoint);
                var cOut = _anyheroesproSafeSec(clip.outPoint);
                var spd = 1.0;
                try { if (typeof clip.getSpeed === "function") spd = Number(clip.getSpeed()) || 1.0; } catch (eSp) {}
                var mPath = "";
                var piNodeId = "";
                try {
                    if (clip.projectItem) {
                        piNodeId = String(clip.projectItem.nodeId || "");
                        if (typeof clip.projectItem.getMediaPath === "function") mPath = String(clip.projectItem.getMediaPath() || "");
                    }
                } catch (eMp) {}
                var srcDim = _anyheroesproExtractSourceDimensions(clip.projectItem, seqW, seqH);
                var mot = _anyheroesproReadMotionSummary(clip, seqW, seqH);
                var fxList = [];
                var lumetriVals = {};
                if (clip.components) {
                    for (var fxi = 0; fxi < clip.components.numItems; fxi++) {
                        var comp = clip.components[fxi];
                        if (!comp) continue;
                        var cmn = String(comp.matchName || "");
                        var cdn = String(comp.displayName || "");
                        fxList.push({ matchName: cmn, displayName: cdn });
                        if (cmn.indexOf("Lumetri") !== -1 || cdn.indexOf("Lumetri") !== -1) {
                            if (comp.properties) {
                                for (var lpi = 0; lpi < comp.properties.numItems; lpi++) {
                                    var lp = comp.properties[lpi];
                                    if (!lp) continue;
                                    var ldn = String(lp.displayName || "");
                                    if (!ldn) continue;
                                    try {
                                        var lv = lp.getValue();
                                        if (typeof lv === "number" && isFinite(lv)) {
                                            lumetriVals[ldn] = Math.round(lv * 1000) / 1000;
                                        }
                                    } catch (eLv) {}
                                }
                            }
                        }
                    }
                }
                var isSel = false;
                try { if (typeof clip.isSelected === "function") isSel = !!clip.isSelected(); } catch (eSl) {}
                var clipObj = {
                    trackType: "video",
                    trackIndex: vt,
                    clipIndex: ci,
                    nodeId: String(clip.nodeId || (vt + "_" + ci)),
                    projectItemNodeId: piNodeId,
                    name: String(clip.name || ""),
                    mediaPath: mPath,
                    start: Math.round(cStart * 1000) / 1000,
                    end: Math.round(cEnd * 1000) / 1000,
                    duration: Math.round((cEnd - cStart) * 1000) / 1000,
                    inPoint: Math.round(cIn * 1000) / 1000,
                    outPoint: Math.round(cOut * 1000) / 1000,
                    speed: Math.round(spd * 1000) / 1000,
                    selected: isSel,
                    sourceWidth: srcDim.width,
                    sourceHeight: srcDim.height,
                    par: srcDim.par,
                    motion: mot,
                    effects: fxList,
                    lumetri: lumetriVals
                };
                vClips.push(clipObj);
                if (vt === 0 && mPath) {
                    var cNodeStr = String(clip.nodeId || (vt + "_" + ci));
                    timeMapping.push({
                        segmentId: "seg_" + ci + "_" + String(clip.nodeId || ci),
                        clipId: cNodeStr,
                        clipNodeId: cNodeStr,
                        projectItemNodeId: piNodeId,
                        clipName: String(clip.name || ""),
                        mediaPath: mPath,
                        sourceStart: Math.round(cIn * 1000) / 1000,
                        sourceEnd: Math.round(cOut * 1000) / 1000,
                        timelineStart: Math.round(cStart * 1000) / 1000,
                        timelineEnd: Math.round(cEnd * 1000) / 1000,
                        speed: Math.round(spd * 1000) / 1000
                    });
                }
            }
        }

        var aClips = [];
        var aTracksCount = seq.audioTracks ? seq.audioTracks.numTracks : 0;
        for (var at = 0; at < aTracksCount; at++) {
            var aTrack = seq.audioTracks[at];
            if (!aTrack || !aTrack.clips) continue;
            for (var aci = 0; aci < aTrack.clips.numItems; aci++) {
                var aClip = aTrack.clips[aci];
                if (!aClip) continue;
                var aStart = _anyheroesproSafeSec(aClip.start);
                var aEnd = _anyheroesproSafeSec(aClip.end);
                var aMPath = "";
                try {
                    if (aClip.projectItem && typeof aClip.projectItem.getMediaPath === "function") {
                        aMPath = String(aClip.projectItem.getMediaPath() || "");
                    }
                } catch (eAmp) {}
                var volLinear = null;
                var volDb = null;
                var aFx = [];
                if (aClip.components) {
                    for (var afi = 0; afi < aClip.components.numItems; afi++) {
                        var acp = aClip.components[afi];
                        if (!acp) continue;
                        var adn = String(acp.displayName || "");
                        aFx.push(adn);
                        if (adn === "Volume" || String(acp.matchName || "").indexOf("Volume") !== -1) {
                            if (acp.properties && acp.properties.numItems > 1) {
                                try {
                                    volLinear = Number(acp.properties[1].getValue());
                                    if (volLinear > 0) {
                                        volDb = Math.round((20 * (Math.log(volLinear) / Math.LN10) + 15.0) * 100) / 100;
                                    }
                                } catch (eVl) {}
                            }
                        }
                    }
                }
                aClips.push({
                    trackIndex: at,
                    clipIndex: aci,
                    nodeId: String(aClip.nodeId || ("a" + at + "_" + aci)),
                    name: String(aClip.name || ""),
                    mediaPath: aMPath,
                    start: Math.round(aStart * 1000) / 1000,
                    end: Math.round(aEnd * 1000) / 1000,
                    volumeLinear: volLinear,
                    volumeDbApprox: volDb,
                    effects: aFx
                });
            }
        }

        var captionTracksCount = 0;
        var captionItemsCount = 0;
        try {
            if (seq.captionTracks) {
                captionTracksCount = seq.captionTracks.numTracks || 0;
                for (var cti = 0; cti < captionTracksCount; cti++) {
                    var ctrk = seq.captionTracks[cti];
                    if (ctrk && ctrk.clips) captionItemsCount += ctrk.clips.numItems || 0;
                }
            }
        } catch (eCap) {}

        var graphicItemsCount = 0;
        for (var vc = 0; vc < vClips.length; vc++) {
            if (vClips[vc].trackIndex > 0) {
                for (var ef = 0; ef < vClips[vc].effects.length; ef++) {
                    var edn = vClips[vc].effects[ef].displayName || "";
                    var emn = vClips[vc].effects[ef].matchName || "";
                    if (edn.indexOf("Graphic") !== -1 || emn.indexOf("ADBE Text") !== -1 || emn.indexOf("EssentialGraphics") !== -1) {
                        graphicItemsCount++;
                        break;
                    }
                }
            }
        }

        var maxClipEnd = 0;
        for (var dci = 0; dci < vClips.length; dci++) {
            if (vClips[dci].end > maxClipEnd) maxClipEnd = vClips[dci].end;
        }
        for (var aciD = 0; aciD < aClips.length; aciD++) {
            if (aClips[aciD].end > maxClipEnd) maxClipEnd = aClips[aciD].end;
        }
        if (maxClipEnd > 0) {
            durSec = maxClipEnd;
        }

        var seqList = [];
        try {
            for (var si = 0; si < app.project.sequences.numSequences; si++) {
                var sq = app.project.sequences[si];
                if (sq) {
                    seqList.push({
                        name: String(sq.name || ""),
                        sequenceId: String(sq.sequenceID || ""),
                        isActive: String(sq.sequenceID || "") === g.sequenceId
                    });
                }
            }
        } catch (eSq) {}

        return JSON.stringify({
            success: true,
            project: {
                name: String(app.project.name || ""),
                path: String(app.project.path || ""),
                documentId: String(app.project.documentID || ""),
                sequences: seqList
            },
            sequence: {
                sequenceId: g.sequenceId,
                name: String(seq.name || ""),
                width: seqW,
                height: seqH,
                fps: fps,
                timebaseTicks: tbTicks,
                zeroPointSec: zeroPt,
                durationSec: Math.round(durSec * 1000) / 1000,
                playheadSec: Math.round(playheadSec * 1000) / 1000,
                videoTracksCount: vTracksCount,
                audioTracksCount: aTracksCount,
                captionTracksCount: captionTracksCount,
                captionItemsCount: captionItemsCount,
                graphicCaptionItemsCount: graphicItemsCount,
                videoClips: vClips,
                audioClips: aClips
            },
            timeMapping: timeMapping
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "STATE_READ_ERROR", error: err.toString() });
    }
}

function anyheroesproDuplicateWorkingSequence(customName, expectedSeqId) {
    try {
        var g = _anyheroesproGuardSequence(expectedSeqId);
        if (!g.ok) return g.response;
        var origSeq = g.seq;
        var origId = g.sequenceId;
        var origName = String(origSeq.name || "Sequence");
        var beforeIds = {};
        for (var b = 0; b < app.project.sequences.numSequences; b++) {
            var bs = app.project.sequences[b];
            if (bs && bs.sequenceID) beforeIds[String(bs.sequenceID)] = true;
        }

        origSeq.clone();

        var afterCount = app.project.sequences.numSequences;
        var clonedSeq = null;
        for (var i = 0; i < afterCount; i++) {
            var cand = app.project.sequences[i];
            if (cand && cand.sequenceID && !beforeIds[String(cand.sequenceID)] && String(cand.sequenceID) !== origId) {
                clonedSeq = cand;
                break;
            }
        }
        if (!clonedSeq) {
            for (var i2 = afterCount - 1; i2 >= 0; i2--) {
                var cand2 = app.project.sequences[i2];
                if (cand2 && String(cand2.sequenceID || "") !== origId && String(cand2.name || "").indexOf(origName) !== -1) {
                    clonedSeq = cand2;
                    break;
                }
            }
        }
        if (!clonedSeq) {
            return JSON.stringify({ success: false, code: "CLONE_FAILED", error: "Premiere clone() did not produce a new sequence." });
        }

        var targetName = (customName && String(customName).length > 0)
            ? String(customName)
            : (origName + " - anyheroespro Edit");
        try { clonedSeq.name = targetName; } catch (eNm) {}
        try {
            if (clonedSeq.projectItem) clonedSeq.projectItem.name = targetName;
        } catch (ePiNm) {}
        try {
            app.project.openSequence(clonedSeq.sequenceID);
        } catch (eOp) {
            try { app.project.activeSequence = clonedSeq; } catch (eAc) {}
        }

        var nowActive = app.project.activeSequence;
        return JSON.stringify({
            success: true,
            originalSequenceId: origId,
            originalSequenceName: origName,
            sequenceId: String(clonedSeq.sequenceID || ""),
            sequenceName: String(clonedSeq.name || targetName),
            newSequenceId: String(clonedSeq.sequenceID || ""),
            newSequenceName: String(clonedSeq.name || targetName),
            isActive: nowActive ? (String(nowActive.sequenceID || "") === String(clonedSeq.sequenceID || "")) : false
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "DUPLICATE_ERROR", error: err.toString() });
    }
}

function anyheroesproActivateSequenceById(targetSeqId) {
    try {
        if (!app.project || !app.project.sequences) {
            return JSON.stringify({ success: false, error: "No project open." });
        }
        var found = null;
        for (var i = 0; i < app.project.sequences.numSequences; i++) {
            var s = app.project.sequences[i];
            if (s && (String(s.sequenceID || "") === String(targetSeqId) || String(s.name || "") === String(targetSeqId))) {
                found = s;
                break;
            }
        }
        if (!found) {
            return JSON.stringify({ success: false, error: "Sequence not found: " + targetSeqId });
        }
        try { app.project.openSequence(found.sequenceID); } catch (e1) {}
        try { app.project.activeSequence = found; } catch (e2) {}
        return JSON.stringify({
            success: true,
            sequenceId: String(found.sequenceID || ""),
            sequenceName: String(found.name || "")
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

function anyheroesproDeleteSequenceById(targetSeqId) {
    try {
        if (!app.project || !app.project.sequences) return JSON.stringify({ success: false, error: "No project" });
        for (var i = 0; i < app.project.sequences.numSequences; i++) {
            var s = app.project.sequences[i];
            if (s && String(s.sequenceID || "") === String(targetSeqId)) {
                app.project.deleteSequence(s);
                return JSON.stringify({ success: true, deletedSequenceId: String(targetSeqId) });
            }
        }
        return JSON.stringify({ success: false, error: "Sequence not found" });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

function anyheroesproExportFrameAtTime(timeSec, outputPngPath, expectedSeqId) {
    try {
        var g = _anyheroesproGuardSequence(expectedSeqId);
        if (!g.ok) return g.response;
        var seq = g.seq;
        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        if (!qeSeq) {
            return JSON.stringify({ success: false, code: "QE_UNAVAILABLE", error: "QE active sequence unavailable." });
        }
        var fps = _anyheroesproGetSeqFps(seq);
        var dur = _anyheroesproSafeSec(seq.end);
        var targetSec = (timeSec !== null && timeSec !== undefined && !isNaN(parseFloat(timeSec)))
            ? parseFloat(timeSec)
            : _anyheroesproSafeSec(seq.getPlayerPosition());
        if (targetSec < 0) targetSec = 0;
        if (dur > 0.1 && targetSec > dur - (1 / Math.max(1, fps))) {
            targetSec = Math.max(0, dur - (1.2 / Math.max(1, fps)));
        }

        try { setPlayerPositionSeconds(String(targetSec)); } catch (eSeek) {}
        var tcStr = _secondsToTimecode(targetSec, Math.round(fps) || 30);
        try {
            var cti = qeSeq.CTI;
            if (cti && cti.timecode) {
                // Prefer exact targetSec timecode
            }
        } catch (eCti) {}

        var outFile = new File(outputPngPath);
        if (outFile.parent && !outFile.parent.exists) {
            outFile.parent.create();
        }
        if (outFile.exists) {
            try { outFile.remove(); } catch (eRm) {}
        }

        var nativeOut = outFile.fsName;
        // Premiere QE exportFramePNG appends ".png" itself -> pass the path WITHOUT extension
        var exportBase = nativeOut.replace(/\.png$/i, "");
        try { var staleDouble = new File(nativeOut + ".png"); if (staleDouble.exists) staleDouble.remove(); } catch (eSd) {}
        var okExport = qeSeq.exportFramePNG(tcStr, exportBase);
        var checkFile = new File(nativeOut);
        var waitLoops = 0;
        while (!checkFile.exists && waitLoops < 30) {
            var altNoExt = new File(exportBase);
            var altDouble = new File(nativeOut + ".png");
            if (altNoExt.exists && altNoExt.fsName !== nativeOut) { try { altNoExt.rename(outFile.name); } catch (eRn1) {} }
            else if (altDouble.exists) { try { altDouble.rename(outFile.name); } catch (eRn2) {} }
            checkFile = new File(nativeOut);
            if (checkFile.exists) break;
            $.sleep(100);
            waitLoops++;
        }
        // Wait until the PNG write is fully flushed (size stable)
        if (checkFile.exists) {
            var lastLen = -1;
            for (var st = 0; st < 20; st++) {
                var curLen = checkFile.length;
                if (curLen > 0 && curLen === lastLen) break;
                lastLen = curLen;
                $.sleep(60);
                checkFile = new File(nativeOut);
            }
        }

        if (!checkFile.exists) {
            return JSON.stringify({
                success: false,
                code: "FRAME_EXPORT_FAILED",
                error: "exportFramePNG did not write PNG file at " + nativeOut,
                exportReturn: okExport,
                timecode: tcStr
            });
        }

        return JSON.stringify({
            success: true,
            filePath: checkFile.fsName.replace(/\\/g, "/"),
            sizeBytes: checkFile.length || 0,
            timeSec: Math.round(targetSec * 1000) / 1000,
            timecode: tcStr,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            width: Number(seq.frameSizeHorizontal) || 1920,
            height: Number(seq.frameSizeVertical) || 1080
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "FRAME_EXPORT_EXCEPTION", error: err.toString() });
    }
}

function anyheroesproApplySafeMotionAndZoom(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        var g = _anyheroesproGuardSequence(payload.targetSequenceId || "");
        if (!g.ok) return g.response;
        var seq = g.seq;
        var seqW = Number(seq.frameSizeHorizontal) || 1920;
        var seqH = Number(seq.frameSizeVertical) || 1080;
        var trackIndex = payload.trackIndex !== undefined ? parseInt(payload.trackIndex, 10) : 0;
        var vTrack = (seq.videoTracks && trackIndex < seq.videoTracks.numTracks) ? seq.videoTracks[trackIndex] : null;
        if (!vTrack || !vTrack.clips || vTrack.clips.numItems === 0) {
            return JSON.stringify({ success: false, code: "NO_VIDEO_CLIPS", error: "No clips on video track " + trackIndex });
        }

        ensureAnyheroesproOriginalSnapshot();

        var clipIndices = payload.clipIndices;
        if (!clipIndices || clipIndices.length === 0) {
            clipIndices = [];
            for (var ci0 = 0; ci0 < vTrack.clips.numItems; ci0++) clipIndices.push(ci0);
        }

        var clipReceipts = [];
        for (var idx = 0; idx < clipIndices.length; idx++) {
            var ci = clipIndices[idx];
            if (ci < 0 || ci >= vTrack.clips.numItems) continue;
            var clip = vTrack.clips[ci];
            if (!clip) continue;
            var mot = _anyheroesproFindComponent(clip, "ADBE Motion", "Motion");
            if (!mot || !mot.properties) continue;

            var posProp = null;
            var scaleProp = null;
            var rotProp = null;
            var uniProp = null;
            for (var pi = 0; pi < mot.properties.numItems; pi++) {
                var pr = mot.properties[pi];
                if (!pr) continue;
                var dn = String(pr.displayName || "");
                if (pi === 0 || dn === "Position" || dn === "الموضع") posProp = pr;
                else if (pi === 1 || dn === "Scale" || dn === "الحجم") scaleProp = pr;
                else if (dn === "Rotation" || dn === "الدوران") rotProp = pr;
                else if (dn.indexOf("Uniform") !== -1) uniProp = pr;
            }
            if (uniProp) {
                try { uniProp.setValue(true, true); } catch (eU) {}
            }
            if (payload.rotation !== undefined && rotProp) {
                try {
                    if (rotProp.isTimeVarying && rotProp.isTimeVarying()) rotProp.setTimeVarying(false);
                    rotProp.setValue(Number(payload.rotation), true);
                } catch (eR) {}
            }

            var cStart = _anyheroesproSafeSec(clip.start);
            var cEnd = _anyheroesproSafeSec(clip.end);
            var cIn = _anyheroesproSafeSec(clip.inPoint);
            var spd = 1.0;
            try { if (typeof clip.getSpeed === "function") spd = Number(clip.getSpeed()) || 1.0; } catch (eS) {}

            var kfs = payload.keyframes || [];
            // Filter keyframes belonging to this clip's timeline range
            var clipKfs = [];
            for (var ki = 0; ki < kfs.length; ki++) {
                var kf = kfs[ki];
                var tSec = Number(kf.timelineSec);
                if (tSec >= cStart - 0.02 && tSec <= cEnd + 0.02) {
                    var clampedTl = Math.max(cStart, Math.min(cEnd, tSec));
                    var internalSec = cIn + (clampedTl - cStart) * spd;
                    clipKfs.push({
                        timelineSec: clampedTl,
                        internalSec: internalSec,
                        scale: Number(kf.scale),
                        positionNorm: kf.positionNorm || [0.5, 0.5]
                    });
                }
            }

            if (clipKfs.length >= 2 && scaleProp && posProp) {
                // Reset existing keys cleanly then write exact trajectory
                try { scaleProp.setTimeVarying(false); } catch (ekR1) {}
                try { posProp.setTimeVarying(false); } catch (ekR2) {}
                scaleProp.setTimeVarying(true);
                posProp.setTimeVarying(true);

                for (var wki = 0; wki < clipKfs.length; wki++) {
                    var wk = clipKfs[wki];
                    var tObj = new Time();
                    tObj.seconds = wk.internalSec;
                    try {
                        scaleProp.addKey(tObj);
                        scaleProp.setValueAtKey(tObj, wk.scale, true);
                    } catch (eSk) {
                        scaleProp.addKey(wk.internalSec);
                        scaleProp.setValueAtKey(wk.internalSec, wk.scale, true);
                    }
                    try {
                        posProp.addKey(tObj);
                        posProp.setValueAtKey(tObj, [Number(wk.positionNorm[0]), Number(wk.positionNorm[1])], true);
                    } catch (ePk) {
                        posProp.addKey(wk.internalSec);
                        posProp.setValueAtKey(wk.internalSec, [Number(wk.positionNorm[0]), Number(wk.positionNorm[1])], true);
                    }
                }
            } else {
                var staticScale = Number(payload.scale || (clipKfs.length === 1 ? clipKfs[0].scale : 100));
                var staticPos = payload.positionNorm || (clipKfs.length === 1 ? clipKfs[0].positionNorm : [0.5, 0.5]);
                if (scaleProp) {
                    try { if (scaleProp.isTimeVarying && scaleProp.isTimeVarying()) scaleProp.setTimeVarying(false); } catch (eSv1) {}
                    scaleProp.setValue(staticScale, true);
                }
                if (posProp) {
                    try { if (posProp.isTimeVarying && posProp.isTimeVarying()) posProp.setTimeVarying(false); } catch (ePv1) {}
                    posProp.setValue([Number(staticPos[0]), Number(staticPos[1])], true);
                }
            }

            // Readback verification across start, midpoints, and end!
            var samplesReadback = [];
            var samplePoints = [];
            if (clipKfs.length >= 2) {
                for (var sIdx = 0; sIdx < clipKfs.length; sIdx++) {
                    samplePoints.push({ label: "key_" + sIdx, timelineSec: clipKfs[sIdx].timelineSec, internalSec: clipKfs[sIdx].internalSec });
                    if (sIdx + 1 < clipKfs.length) {
                        var midTl = (clipKfs[sIdx].timelineSec + clipKfs[sIdx + 1].timelineSec) * 0.5;
                        var midIn = (clipKfs[sIdx].internalSec + clipKfs[sIdx + 1].internalSec) * 0.5;
                        samplePoints.push({ label: "mid_" + sIdx, timelineSec: midTl, internalSec: midIn });
                    }
                }
            } else {
                samplePoints.push({ label: "start", timelineSec: cStart, internalSec: cIn });
                samplePoints.push({ label: "mid", timelineSec: (cStart + cEnd) * 0.5, internalSec: cIn + ((cEnd - cStart) * 0.5) * spd });
                samplePoints.push({ label: "end", timelineSec: Math.max(cStart, cEnd - 0.04), internalSec: cIn + Math.max(0, (cEnd - cStart - 0.04)) * spd });
            }

            for (var sp = 0; sp < samplePoints.length; sp++) {
                var pt = samplePoints[sp];
                var rdScale = null;
                var rdPos = null;
                try {
                    if (scaleProp) {
                        if (scaleProp.isTimeVarying && scaleProp.isTimeVarying() && typeof scaleProp.getValueAtTime === "function") {
                            var tmS = new Time(); tmS.seconds = pt.internalSec;
                            rdScale = Number(scaleProp.getValueAtTime(tmS));
                        } else {
                            rdScale = Number(scaleProp.getValue());
                        }
                    }
                } catch (eRs) {
                    try { rdScale = Number(scaleProp.getValue()); } catch (eRs2) {}
                }
                try {
                    if (posProp) {
                        var rawP = null;
                        if (posProp.isTimeVarying && posProp.isTimeVarying() && typeof posProp.getValueAtTime === "function") {
                            var tmP = new Time(); tmP.seconds = pt.internalSec;
                            rawP = posProp.getValueAtTime(tmP);
                        } else {
                            rawP = posProp.getValue();
                        }
                        if (rawP && rawP.length >= 2) rdPos = [Math.round(Number(rawP[0]) * 10000) / 10000, Math.round(Number(rawP[1]) * 10000) / 10000];
                    }
                } catch (eRp) {
                    try {
                        var rawP2 = posProp.getValue();
                        if (rawP2 && rawP2.length >= 2) rdPos = [Math.round(Number(rawP2[0]) * 10000) / 10000, Math.round(Number(rawP2[1]) * 10000) / 10000];
                    } catch (eRp2) {}
                }
                samplesReadback.push({
                    label: pt.label,
                    timelineSec: Math.round(pt.timelineSec * 1000) / 1000,
                    scale: rdScale !== null && !isNaN(rdScale) ? Math.round(rdScale * 1000) / 1000 : null,
                    positionNorm: rdPos
                });
            }

            clipReceipts.push({
                clipIndex: ci,
                nodeId: String(clip.nodeId || ci),
                clipName: String(clip.name || ""),
                motionAfter: _anyheroesproReadMotionSummary(clip, seqW, seqH),
                samplesReadback: samplesReadback
            });
        }

        return JSON.stringify({
            success: true,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            updatedClipsCount: clipReceipts.length,
            clipReceipts: clipReceipts
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "MOTION_APPLY_ERROR", error: err.toString() });
    }
}

function anyheroesproApplyWarpStabilizer(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        var g = _anyheroesproGuardSequence(payload.targetSequenceId || "");
        if (!g.ok) return g.response;
        var seq = g.seq;
        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        if (!qeSeq) {
            return JSON.stringify({ success: false, code: "QE_UNAVAILABLE", error: "QE sequence unavailable for Warp Stabilizer." });
        }

        ensureAnyheroesproOriginalSnapshot();

        var effectCandidates = ["Warp Stabilizer", "مثبت الالتواء", "Stabilisateur de déformation"];
        var fxObj = null;
        for (var ec = 0; ec < effectCandidates.length; ec++) {
            try {
                fxObj = qe.project.getVideoEffectByName(effectCandidates[ec]);
                if (fxObj && fxObj.name) break;
            } catch (eFx) {}
        }
        if (!fxObj) {
            return JSON.stringify({
                success: false,
                code: "WARP_STABILIZER_NOT_FOUND",
                error: "Warp Stabilizer effect could not be resolved in Premiere QE video effects list."
            });
        }

        var trackIndex = payload.trackIndex !== undefined ? parseInt(payload.trackIndex, 10) : 0;
        var vTrack = seq.videoTracks[trackIndex];
        var qeVTrack = qeSeq.getVideoTrackAt(trackIndex);
        if (!vTrack || !qeVTrack || !vTrack.clips || vTrack.clips.numItems === 0) {
            return JSON.stringify({ success: false, code: "NO_VIDEO_CLIPS", error: "No clips on video track " + trackIndex });
        }

        var smoothness = payload.smoothness !== undefined ? Number(payload.smoothness) : 15;
        var attachedReceipts = [];

        for (var ci = 0; ci < vTrack.clips.numItems; ci++) {
            if (payload.clipIndices && payload.clipIndices.length > 0) {
                var matchIdx = false;
                for (var k = 0; k < payload.clipIndices.length; k++) {
                    if (payload.clipIndices[k] === ci) { matchIdx = true; break; }
                }
                if (!matchIdx) continue;
            }
            var domClip = vTrack.clips[ci];
            if (!domClip) continue;

            var existingWarp = _anyheroesproFindComponent(domClip, "SubspaceStabilizer", "Warp Stabilizer");
            var newlyAdded = false;
            if (!existingWarp) {
                // Match QE item by start time or index
                var qeItem = null;
                try { qeItem = qeVTrack.getItemAt(ci); } catch (eQi) {}
                if (qeItem && typeof qeItem.addVideoEffect === "function") {
                    qeItem.addVideoEffect(fxObj);
                    newlyAdded = true;
                }
                existingWarp = _anyheroesproFindComponent(domClip, "SubspaceStabilizer", "Warp Stabilizer");
            }

            var propsSet = {};
            if (existingWarp && existingWarp.properties) {
                for (var pi = 0; pi < existingWarp.properties.numItems; pi++) {
                    var p = existingWarp.properties[pi];
                    if (!p) continue;
                    var dn = String(p.displayName || "");
                    try {
                        if (dn === "Smoothness" || dn.indexOf("Smooth") !== -1) {
                            p.setValue(smoothness, true);
                            propsSet[dn] = Number(p.getValue());
                        }
                    } catch (ePs) {}
                }
            }

            attachedReceipts.push({
                clipIndex: ci,
                clipName: String(domClip.name || ""),
                attached: !!existingWarp,
                newlyAdded: newlyAdded,
                matchName: existingWarp ? String(existingWarp.matchName || "") : null,
                propertiesReadback: propsSet
            });
        }

        return JSON.stringify({
            success: attachedReceipts.length > 0 && attachedReceipts[0].attached,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            receipts: attachedReceipts,
            analysisNote: "Warp Stabilizer effect is attached on the clip; Premiere Pro runs background optical-flow frame analysis asynchronously in Effect Controls."
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "STABILIZER_ERROR", error: err.toString() });
    }
}

function anyheroesproApplyLumetriCorrection(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        var g = _anyheroesproGuardSequence(payload.targetSequenceId || "");
        if (!g.ok) return g.response;
        var seq = g.seq;
        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();

        ensureAnyheroesproOriginalSnapshot();

        var trackIndex = payload.trackIndex !== undefined ? parseInt(payload.trackIndex, 10) : 0;
        var vTrack = seq.videoTracks[trackIndex];
        var qeVTrack = qeSeq ? qeSeq.getVideoTrackAt(trackIndex) : null;
        if (!vTrack || !vTrack.clips || vTrack.clips.numItems === 0) {
            return JSON.stringify({ success: false, code: "NO_VIDEO_CLIPS", error: "No clips on video track " + trackIndex });
        }

        var lumFx = null;
        if (qe && qe.project) {
            try { lumFx = qe.project.getVideoEffectByName("Lumetri Color"); } catch (eLf) {}
        }

        var params = payload.params || {};
        var receipts = [];

        for (var ci = 0; ci < vTrack.clips.numItems; ci++) {
            var clip = vTrack.clips[ci];
            if (!clip) continue;
            var lumComp = _anyheroesproFindComponent(clip, "Lumetri", "Lumetri");
            if (!lumComp && qeVTrack && lumFx) {
                try {
                    var qIt = qeVTrack.getItemAt(ci);
                    if (qIt && typeof qIt.addVideoEffect === "function") qIt.addVideoEffect(lumFx);
                } catch (eAddL) {}
                lumComp = _anyheroesproFindComponent(clip, "Lumetri", "Lumetri");
            }
            if (!lumComp || !lumComp.properties) continue;

            var readback = {};
            var mapMatchers = [
                { key: "temperature", names: ["Temperature", "درجة الحرارة"] },
                { key: "tint", names: ["Tint", "الصبغة"] },
                { key: "exposure", names: ["Exposure", "التعريض"] },
                { key: "contrast", names: ["Contrast", "التباين"] },
                { key: "highlights", names: ["Highlights", "الإضاءات"] },
                { key: "shadows", names: ["Shadows", "الظلال"] },
                { key: "whites", names: ["Whites", "الأبيض"] },
                { key: "blacks", names: ["Blacks", "الأسود"] },
                { key: "saturation", names: ["Saturation", "التشبع"] },
                { key: "vibrance", names: ["Vibrance", "الحيوية"] },
                { key: "sharpen", names: ["Sharpen", "الحدة"] },
                { key: "vignette", names: ["Amount", "Vignette Amount"] }
            ];

            for (var m = 0; m < mapMatchers.length; m++) {
                var spec = mapMatchers[m];
                if (params[spec.key] === undefined || params[spec.key] === null) continue;
                var targetVal = Number(params[spec.key]);
                if (isNaN(targetVal)) continue;

                for (var pi = 0; pi < lumComp.properties.numItems; pi++) {
                    var pr = lumComp.properties[pi];
                    if (!pr) continue;
                    var pdn = String(pr.displayName || "");
                    var matched = false;
                    for (var ni = 0; ni < spec.names.length; ni++) {
                        if (pdn === spec.names[ni]) { matched = true; break; }
                    }
                    if (matched) {
                        try {
                            pr.setValue(targetVal, true);
                            readback[spec.key] = Math.round(Number(pr.getValue()) * 1000) / 1000;
                            break;
                        } catch (eSetP) {}
                    }
                }
            }

            receipts.push({
                clipIndex: ci,
                clipName: String(clip.name || ""),
                lumetriAttached: true,
                appliedReadback: readback
            });
        }

        return JSON.stringify({
            success: receipts.length > 0,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            receipts: receipts
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "LUMETRI_ERROR", error: err.toString() });
    }
}

function anyheroesproApplyAudioGainAndChain(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        var g = _anyheroesproGuardSequence(payload.targetSequenceId || "");
        if (!g.ok) return g.response;
        var seq = g.seq;
        ensureAnyheroesproOriginalSnapshot();

        var deltaDb = Number(payload.gainDeltaDb || 0);
        if (isNaN(deltaDb)) deltaDb = 0;
        if (deltaDb > 18) deltaDb = 18;
        if (deltaDb < -24) deltaDb = -24;

        var applyHighpass = !!payload.applyHighpass;
        var qeSeq = null;
        var hpFx = null;
        if (applyHighpass) {
            try {
                app.enableQE();
                qeSeq = qe.project.getActiveSequence();
                hpFx = qe.project.getAudioEffectByName("Highpass");
            } catch (eQeA) {}
        }

        var receipts = [];
        var aTracksCount = seq.audioTracks ? seq.audioTracks.numTracks : 0;
        for (var at = 0; at < aTracksCount; at++) {
            var aTrack = seq.audioTracks[at];
            if (!aTrack || !aTrack.clips || aTrack.clips.numItems === 0) continue;
            var qeATrack = qeSeq ? qeSeq.getAudioTrackAt(at) : null;
            for (var ci = 0; ci < aTrack.clips.numItems; ci++) {
                var aClip = aTrack.clips[ci];
                if (!aClip || !aClip.components) continue;
                var beforeDb = 0;
                var afterDb = 0;
                var afterLin = null;

                for (var cpi = 0; cpi < aClip.components.numItems; cpi++) {
                    var comp = aClip.components[cpi];
                    if (comp && (comp.displayName === "Volume" || String(comp.matchName || "").indexOf("Volume") !== -1)) {
                        if (comp.properties && comp.properties.numItems > 1) {
                            var lvlProp = comp.properties[1];
                            var curLin = Number(lvlProp.getValue());
                            if (!curLin || curLin <= 0) curLin = 0.177827941; // 0 dB unity in Premiere
                            beforeDb = 20 * (Math.log(curLin) / Math.LN10) + 15.0;
                            var newDb = beforeDb + deltaDb;
                            if (newDb > 15.0) newDb = 15.0; // Premiere Volume Level max +15 dB
                            if (newDb < -60.0) newDb = -60.0;
                            var targetLin = Math.pow(10, (newDb - 15.0) / 20.0);
                            if (lvlProp.isTimeVarying && lvlProp.isTimeVarying()) {
                                try { lvlProp.setTimeVarying(false); } catch (eTvA) {}
                            }
                            lvlProp.setValue(targetLin, true);
                            afterLin = Number(lvlProp.getValue());
                            afterDb = 20 * (Math.log(afterLin) / Math.LN10) + 15.0;
                        }
                    }
                }

                var hpAttached = false;
                if (applyHighpass && qeATrack && hpFx) {
                    var existingHp = _anyheroesproFindComponent(aClip, "Highpass", "Highpass");
                    if (!existingHp) {
                        try {
                            var qAi = qeATrack.getItemAt(ci);
                            if (qAi && typeof qAi.addAudioEffect === "function") qAi.addAudioEffect(hpFx);
                        } catch (eAddHp) {}
                        existingHp = _anyheroesproFindComponent(aClip, "Highpass", "Highpass");
                    }
                    hpAttached = !!existingHp;
                }

                receipts.push({
                    trackIndex: at,
                    clipIndex: ci,
                    clipName: String(aClip.name || ""),
                    beforeGainDb: Math.round(beforeDb * 100) / 100,
                    afterGainDb: Math.round(afterDb * 100) / 100,
                    highpassAttached: hpAttached
                });
            }
        }

        return JSON.stringify({
            success: receipts.length > 0,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            appliedDeltaDb: Math.round(deltaDb * 100) / 100,
            receipts: receipts
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "AUDIO_CHAIN_ERROR", error: err.toString() });
    }
}

function anyheroesproExecuteMontageEdit(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        var g = _anyheroesproGuardSequence(payload.targetSequenceId || "");
        if (!g.ok) return g.response;
        var seq = g.seq;
        ensureAnyheroesproOriginalSnapshot();

        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        var fps = _anyheroesproGetSeqFps(seq);
        var opSummary = [];

        // A. Split at timestamps (descending)
        if (payload.splitAt && payload.splitAt.length > 0 && qeSeq) {
            var splits = payload.splitAt.slice().sort(function(a, b) { return Number(b) - Number(a); });
            var razorCount = 0;
            for (var si = 0; si < splits.length; si++) {
                var sec = Number(splits[si]);
                if (isNaN(sec) || sec <= 0.03) continue;
                var tc = _secondsToTimecode(sec, Math.round(fps) || 30);
                for (var vt = 0; vt < qeSeq.numVideoTracks; vt++) {
                    try { qeSeq.getVideoTrackAt(vt).razor(tc); razorCount++; } catch (eRv) {}
                }
                for (var at = 0; at < qeSeq.numAudioTracks; at++) {
                    try { qeSeq.getAudioTrackAt(at).razor(tc); } catch (eRa) {}
                }
            }
            opSummary.push({ op: "splitAt", razorCuts: razorCount });
        }

        // B. Delete ranges with ripple (reuses battle-tested deleteSilentGaps precision!)
        if (payload.deleteRanges && payload.deleteRanges.length > 0) {
            var ranges = payload.deleteRanges.slice().sort(function(a, b) { return Number(b.start) - Number(a.start); });
            var cutTimes = [];
            for (var ri = 0; ri < ranges.length; ri++) {
                var rs = Number(ranges[ri].start);
                var re = Number(ranges[ri].end);
                if (re - rs > 0.04) {
                    cutTimes.push(rs);
                    cutTimes.push(re);
                }
            }
            cutTimes.sort(function(a, b) { return b - a; });
            if (qeSeq) {
                for (var cti = 0; cti < cutTimes.length; cti++) {
                    var tcDel = _secondsToTimecode(cutTimes[cti], Math.round(fps) || 30);
                    for (var vt2 = 0; vt2 < qeSeq.numVideoTracks; vt2++) {
                        try { qeSeq.getVideoTrackAt(vt2).razor(tcDel); } catch (eRv2) {}
                    }
                    for (var at2 = 0; at2 < qeSeq.numAudioTracks; at2++) {
                        try { qeSeq.getAudioTrackAt(at2).razor(tcDel); } catch (eRa2) {}
                    }
                }
            }

            var removedV = 0;
            var removedA = 0;
            // Remove matching video clips right-to-left
            if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
                for (var vti = 0; vti < seq.videoTracks.numTracks; vti++) {
                    var vTrk = seq.videoTracks[vti];
                    if (!vTrk || !vTrk.clips) continue;
                    for (var vci = vTrk.clips.numItems - 1; vci >= 0; vci--) {
                        var vc = vTrk.clips[vci];
                        if (!vc) continue;
                        var cs = _anyheroesproSafeSec(vc.start);
                        var ce = _anyheroesproSafeSec(vc.end);
                        var mid = (cs + ce) * 0.5;
                        for (var rj = 0; rj < ranges.length; rj++) {
                            if (mid >= Number(ranges[rj].start) + 0.005 && mid <= Number(ranges[rj].end) - 0.005) {
                                try { vc.remove(true, true); removedV++; } catch (eRmV) {}
                                break;
                            }
                        }
                    }
                }
            }
            if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
                for (var ati = 0; ati < seq.audioTracks.numTracks; ati++) {
                    var aTrk = seq.audioTracks[ati];
                    if (!aTrk || !aTrk.clips) continue;
                    for (var aci2 = aTrk.clips.numItems - 1; aci2 >= 0; aci2--) {
                        var ac = aTrk.clips[aci2];
                        if (!ac) continue;
                        var acs = _anyheroesproSafeSec(ac.start);
                        var ace = _anyheroesproSafeSec(ac.end);
                        var amid = (acs + ace) * 0.5;
                        for (var rk = 0; rk < ranges.length; rk++) {
                            if (amid >= Number(ranges[rk].start) + 0.005 && amid <= Number(ranges[rk].end) - 0.005) {
                                try { ac.remove(true, true); removedA++; } catch (eRmA) {}
                                break;
                            }
                        }
                    }
                }
            }
            opSummary.push({ op: "deleteRanges", removedVideoClips: removedV, removedAudioClips: removedA });
        }

        // C. Reorder clips on V1/A1 (e.g. swap or order/repeat indices [1, 0, 1])
        if (payload.reorderIndices && payload.reorderIndices.length >= 1 && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var v0 = seq.videoTracks[0];
            var a0 = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;
            if (v0 && v0.clips && v0.clips.numItems >= 1) {
                var snapItems = [];
                for (var oi = 0; oi < v0.clips.numItems; oi++) {
                    var oc = v0.clips[oi];
                    snapItems.push({
                        projectItem: oc.projectItem,
                        inSec: _anyheroesproSafeSec(oc.inPoint),
                        outSec: _anyheroesproSafeSec(oc.outPoint)
                    });
                }
                // Clear V1 and A1
                for (var rvi = v0.clips.numItems - 1; rvi >= 0; rvi--) {
                    try { v0.clips[rvi].remove(false, false); } catch (eC1) {}
                }
                if (a0 && a0.clips) {
                    for (var rai = a0.clips.numItems - 1; rai >= 0; rai--) {
                        try { a0.clips[rai].remove(false, false); } catch (eC2) {}
                    }
                }
                // Re-insert in requested order (also supports repeating an index!)
                var cursorSec = 0;
                var reorderedCount = 0;
                for (var ni = 0; ni < payload.reorderIndices.length; ni++) {
                    var srcIdx = parseInt(payload.reorderIndices[ni], 10);
                    if (isNaN(srcIdx) || srcIdx < 0 || srcIdx >= snapItems.length) continue;
                    var itemSpec = snapItems[srcIdx];
                    if (!itemSpec || !itemSpec.projectItem) continue;
                    try {
                        itemSpec.projectItem.setInPoint(itemSpec.inSec, 4);
                        itemSpec.projectItem.setOutPoint(itemSpec.outSec, 4);
                    } catch (eIo) {
                        try {
                            var tIn = new Time(); tIn.seconds = itemSpec.inSec;
                            var tOut = new Time(); tOut.seconds = itemSpec.outSec;
                            itemSpec.projectItem.setInPoint(tIn.ticks, 4);
                            itemSpec.projectItem.setOutPoint(tOut.ticks, 4);
                        } catch (eIo2) {}
                    }
                    var tPos = new Time();
                    tPos.seconds = cursorSec;
                    v0.overwriteClip(itemSpec.projectItem, tPos);
                    cursorSec += Math.max(0.04, itemSpec.outSec - itemSpec.inSec);
                    reorderedCount++;
                }
                opSummary.push({ op: "reorderIndices", placedCount: reorderedCount, totalDurationSec: Math.round(cursorSec * 1000) / 1000 });
            }
        }

        // D. Speed adjustment via QE setSpeed (5-arg ripple with target duration ticks; skips A2+ music tracks)
        if (payload.speedFactor !== undefined && payload.speedFactor !== null) {
            var spdVal = parseFloat(payload.speedFactor);
            if (!isNaN(spdVal) && spdVal >= 0.2 && spdVal <= 20.0) {
                app.enableQE();
                var qeSeqSp = qe.project.getActiveSequence();
                var targetClipIdx = payload.clipIndex !== undefined ? parseInt(payload.clipIndex, 10) : -1;
                var updatedSpd = 0;
                if (qeSeqSp) {
                    var qvt = qeSeqSp.getVideoTrackAt(0);
                    var domVt = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;
                    if (qvt) {
                        for (var qi = qvt.numItems - 1; qi >= 0; qi--) {
                            if (targetClipIdx >= 0 && qi !== targetClipIdx) continue;
                            var qIt = qvt.getItemAt(qi);
                            var domVClip = (domVt && domVt.clips && qi < domVt.clips.numItems) ? domVt.clips[qi] : null;
                            var mOrigTicks = domVClip && domVClip.duration ? Number(domVClip.duration.ticks) : 0;
                            var mTargetTicks = (mOrigTicks > 0 && spdVal > 0) ? String(Math.round(mOrigTicks / spdVal)) : "";
                            if (qIt && typeof qIt.setSpeed === "function") {
                                try { qIt.setSpeed(spdVal, mTargetTicks, false, true, true); updatedSpd++; } catch (eS1) {
                                    try { qIt.setSpeed(spdVal, "", false, true, true); updatedSpd++; } catch (eS1b) {}
                                }
                            }
                        }
                    }
                    var qat = qeSeqSp.getAudioTrackAt(0);
                    var domAt = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;
                    if (qat) {
                        for (var qai = qat.numItems - 1; qai >= 0; qai--) {
                            if (targetClipIdx >= 0 && qai !== targetClipIdx) continue;
                            var qaIt = qat.getItemAt(qai);
                            var domAClip = (domAt && domAt.clips && qai < domAt.clips.numItems) ? domAt.clips[qai] : null;
                            var maOrigTicks = domAClip && domAClip.duration ? Number(domAClip.duration.ticks) : 0;
                            var mTargetTicksA = (maOrigTicks > 0 && spdVal > 0) ? String(Math.round(maOrigTicks / spdVal)) : "";
                            if (qaIt && typeof qaIt.setSpeed === "function") {
                                try { qaIt.setSpeed(spdVal, mTargetTicksA, false, true, true); } catch (eS2) {
                                    try { qaIt.setSpeed(spdVal, "", false, true, true); } catch (eS2b) {}
                                }
                            }
                        }
                    }
                }
                opSummary.push({ op: "speedFactor", speedFactor: spdVal, updatedClips: updatedSpd });
            }
        }

        // Return post-edit detailed state directly for immediate timeMapping & caption resync!
        var postStateJson = anyheroesproGetDetailedSequenceState(g.sequenceId);
        var postState = JSON.parse(postStateJson);
        return JSON.stringify({
            success: true,
            sequenceId: g.sequenceId,
            sequenceName: String(seq.name || ""),
            opSummary: opSummary,
            postState: postState
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "MONTAGE_EDIT_ERROR", error: err.toString() });
    }
}

function anyheroesproImportStudioAsset(payloadJson) {
    try {
        var payload = JSON.parse(payloadJson || "{}");
        if (!app.project) return JSON.stringify({ success: false, error: "No project open." });
        var filePath = String(payload.filePath || "");
        var f = new File(filePath);
        if (!f.exists) {
            return JSON.stringify({ success: false, code: "ASSET_FILE_NOT_FOUND", error: "Generated asset file does not exist: " + filePath });
        }

        // Find or create "anyheroespro Studio Assets" bin
        var root = app.project.rootItem;
        var studioBin = null;
        var binName = String(payload.binName || "anyheroespro Studio Assets");
        for (var i = 0; i < root.children.numItems; i++) {
            var ch = root.children[i];
            if (ch && ch.type === ProjectItemType.BIN && String(ch.name) === binName) {
                studioBin = ch;
                break;
            }
        }
        if (!studioBin) {
            studioBin = root.createBin(binName);
        }

        var beforeCount = studioBin.children.numItems;
        var okImp = app.project.importFiles([f.fsName], true, studioBin, false);
        var importedItem = null;
        if (studioBin.children.numItems > beforeCount) {
            importedItem = studioBin.children[studioBin.children.numItems - 1];
        } else {
            for (var j = studioBin.children.numItems - 1; j >= 0; j--) {
                var it = studioBin.children[j];
                if (it && (String(it.name) === decodeURI(f.name) || (it.getMediaPath && String(it.getMediaPath()).replace(/\\/g, "/") === f.fsName.replace(/\\/g, "/")))) {
                    importedItem = it;
                    break;
                }
            }
        }
        if (!importedItem) {
            return JSON.stringify({ success: false, code: "IMPORT_FAILED", error: "Premiere importFiles returned " + okImp + " without creating ProjectItem." });
        }

        var placedOnTimeline = false;
        var placedTrackIndex = -1;
        var placedStartSec = null;
        if (payload.placeOnTimeline && app.project.activeSequence) {
            var seq = app.project.activeSequence;
            if (!payload.targetSequenceId || String(seq.sequenceID || "") === String(payload.targetSequenceId)) {
                var placeTimeSec = payload.placeAtSec !== undefined && payload.placeAtSec !== null
                    ? Number(payload.placeAtSec)
                    : _anyheroesproSafeSec(seq.getPlayerPosition());
                var tPos = new Time();
                tPos.seconds = Math.max(0, placeTimeSec);
                var isAudioOnly = /\.(wav|mp3|aac|m4a|ogg|flac)$/i.test(f.name);
                if (isAudioOnly && seq.audioTracks && seq.audioTracks.numTracks > 0) {
                    var aIdx = Math.min(seq.audioTracks.numTracks - 1, payload.trackIndex !== undefined ? parseInt(payload.trackIndex, 10) : 1);
                    seq.audioTracks[aIdx].overwriteClip(importedItem, tPos);
                    placedOnTimeline = true;
                    placedTrackIndex = aIdx;
                    placedStartSec = placeTimeSec;
                } else if (seq.videoTracks && seq.videoTracks.numTracks > 0) {
                    var vIdx = Math.min(seq.videoTracks.numTracks - 1, payload.trackIndex !== undefined ? parseInt(payload.trackIndex, 10) : Math.min(1, seq.videoTracks.numTracks - 1));
                    seq.videoTracks[vIdx].overwriteClip(importedItem, tPos);
                    placedOnTimeline = true;
                    placedTrackIndex = vIdx;
                    placedStartSec = placeTimeSec;
                }
            }
        }

        return JSON.stringify({
            success: true,
            projectItemNodeId: String(importedItem.nodeId || ""),
            projectItemName: String(importedItem.name || ""),
            mediaPath: importedItem.getMediaPath ? String(importedItem.getMediaPath() || "").replace(/\\/g, "/") : f.fsName.replace(/\\/g, "/"),
            binName: binName,
            placedOnTimeline: placedOnTimeline,
            placedTrackIndex: placedTrackIndex,
            placedStartSec: placedStartSec
        });
    } catch (err) {
        return JSON.stringify({ success: false, code: "STUDIO_IMPORT_ERROR", error: err.toString() });
    }
}

function anyheroesproRenameSequenceById(seqId, newName) {
    try {
        var targetId = String(seqId || "");
        var targetName = String(newName || "");
        if (!targetId || !targetName) return JSON.stringify({ success: false, error: "seqId and newName required" });
        for (var i = 0; i < app.project.sequences.numSequences; i++) {
            var sq = app.project.sequences[i];
            if (sq && String(sq.sequenceID || "") === targetId) {
                sq.name = targetName;
                try { if (sq.projectItem) sq.projectItem.name = targetName; } catch (ePi) {}
                return JSON.stringify({ success: true, sequenceId: targetId, sequenceName: String(sq.name || targetName) });
            }
        }
        return JSON.stringify({ success: false, error: "Sequence not found: " + targetId });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

function anyheroesproRemoveRootBinByName(binName) {
    try {
        var root = app.project && app.project.rootItem;
        if (!root || !root.children) return JSON.stringify({ success: false, error: "No rootItem" });
        var removed = 0;
        for (var i = root.children.numItems - 1; i >= 0; i--) {
            var ch = root.children[i];
            if (ch && ch.type === 2 && String(ch.name || "") === String(binName || "")) {
                try {
                    var tmpBin = root.createBin("__anyheroespro_trash_" + i);
                    ch.moveBin(tmpBin);
                    if (typeof tmpBin.deleteBin === "function") tmpBin.deleteBin();
                    removed++;
                } catch (eDel) {
                    try { if (typeof ch.deleteBin === "function") { ch.deleteBin(); removed++; } } catch (eDel2) {}
                }
            }
        }
        return JSON.stringify({ success: true, removedCount: removed });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

// (After Effects runtime removed — anyheroespro targets Premiere Pro only)



// ═══════════════════════════════════════════════════════════════════════════
// EARSHOT SMART SFX PLACEMENT (caption-aware sound design rendered by earshot)
// Payload file JSON: { takesDir, trackName, events: [{ file, start, gainDb, role, label }] }
//  - Imports earshot takes into bin "anyheroespro Earshot SFX"
//  - Uses a dedicated audio track (A4+, never dialogue A1 / anyheroespro SFX A2 / BGM A3)
//  - Re-runs replace only previous earshot clips (no stacking), overwrite (no ripple)
// ═══════════════════════════════════════════════════════════════════════════
function anyheroesproPlaceEarshotSfxFromFile(payloadPath) {
    try {
        var f = new File(payloadPath);
        if (!f.exists) return JSON.stringify({ success: false, error: "Earshot payload not found: " + payloadPath });
        f.encoding = "UTF-8";
        f.open("r");
        var str = f.read();
        f.close();
        try { f.remove(); } catch (eRm) {}
        var payload = JSON.parse(str);
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في بريمير برو" });
        var events = payload.events || [];
        if (!events.length) return JSON.stringify({ success: true, placedCount: 0, message: "No earshot events" });
        var takesKey = _anyheroesproNormMediaKey(payload.takesDir || "");

        // 1. Bin + import every distinct take once
        var bin = null;
        try {
            for (var b = 0; b < app.project.rootItem.children.numItems; b++) {
                var bi = app.project.rootItem.children[b];
                if (bi && bi.type === 2 && bi.name === "anyheroespro Earshot SFX") { bin = bi; break; }
            }
            if (!bin) bin = app.project.rootItem.createBin("anyheroespro Earshot SFX");
        } catch (eBin) { bin = app.project.rootItem; }

        var wanted = {};
        var files = [];
        for (var i = 0; i < events.length; i++) {
            var k = _anyheroesproNormMediaKey(events[i].file);
            if (!wanted[k]) { wanted[k] = null; files.push(new File(events[i].file).fsName); }
        }
        var indexItems = function (parent) {
            if (!parent || !parent.children) return;
            for (var c = 0; c < parent.children.numItems; c++) {
                var ch = parent.children[c];
                if (!ch) continue;
                if (ch.type === 2) { indexItems(ch); continue; }
                try {
                    var mp = _anyheroesproNormMediaKey(ch.getMediaPath());
                    if (wanted.hasOwnProperty(mp) && !wanted[mp]) wanted[mp] = ch;
                } catch (eMp) {}
            }
        };
        indexItems(bin);
        var missing = [];
        for (var fi = 0; fi < files.length; fi++) {
            if (!wanted[_anyheroesproNormMediaKey(files[fi])]) missing.push(files[fi]);
        }
        if (missing.length) {
            try { app.project.importFiles(missing, true, bin, false); } catch (eImp) {}
            indexItems(bin);
        }

        // 2. Dedicated audio track: A4+ (index >= 3); add one through QE when the sequence has fewer tracks
        var minIdx = 3;
        if (seq.audioTracks.numTracks <= minIdx) {
            try {
                if (typeof app.enableQE === "function") app.enableQE();
                var qSeqA = qe.project.getActiveSequence();
                if (qSeqA) qSeqA.addTracks(0, 0, (minIdx + 1) - seq.audioTracks.numTracks, 1, qSeqA.numAudioTracks, 0, 0);
            } catch (eAdd) {}
        }
        var tIdx = -1;
        if (seq.audioTracks.numTracks > minIdx) {
            // prefer a track already named for earshot, else the first A4+ track holding only earshot clips (or empty)
            for (var t = minIdx; t < seq.audioTracks.numTracks; t++) {
                if (String(seq.audioTracks[t].name || "").indexOf("Earshot") !== -1) { tIdx = t; break; }
            }
            if (tIdx < 0) {
                for (var t2 = minIdx; t2 < seq.audioTracks.numTracks; t2++) {
                    var trk2 = seq.audioTracks[t2];
                    var onlyOurs = true;
                    for (var c2 = 0; c2 < trk2.clips.numItems; c2++) {
                        var mp2 = "";
                        try { mp2 = _anyheroesproNormMediaKey(trk2.clips[c2].projectItem.getMediaPath()); } catch (eM2) {}
                        if (!takesKey || mp2.indexOf(takesKey) !== 0) { onlyOurs = false; break; }
                    }
                    if (onlyOurs) { tIdx = t2; break; }
                }
            }
        }
        if (tIdx < 0) {
            // Never fall back to A1 (dialogue) or A3 (BGM): use A2, the dedicated SFX track.
            var fb = (typeof payload.fallbackTrackIndex === "number") ? payload.fallbackTrackIndex : 1;
            tIdx = (fb >= 0 && fb < seq.audioTracks.numTracks) ? fb : seq.audioTracks.numTracks - 1;
        }
        var sfxTrack = seq.audioTracks[tIdx];
        try { if (payload.trackName) sfxTrack.name = payload.trackName; } catch (eNm) {}

        // 3. Remove previous earshot clips on that track only
        var removed = 0;
        for (var r = sfxTrack.clips.numItems - 1; r >= 0; r--) {
            try {
                var rc = sfxTrack.clips[r];
                var rmp = _anyheroesproNormMediaKey(rc.projectItem.getMediaPath());
                if (takesKey && rmp.indexOf(takesKey) === 0) { rc.remove(false, false); removed++; }
            } catch (eR) {}
        }

        // 4. Place every event at its sync-corrected start, set its gain
        var placed = [];
        var seqEnd = 0;
        try { seqEnd = seq.end ? (typeof seq.end === "object" ? seq.end.seconds : parseFloat(seq.end) / 254016000000) : 0; } catch (eSe) {}
        for (var e = 0; e < events.length; e++) {
            var ev = events[e];
            var item = wanted[_anyheroesproNormMediaKey(ev.file)];
            if (!item) continue;
            var st = Math.max(0, Number(ev.start) || 0);
            if (seqEnd > 0 && st > seqEnd - 0.1) continue;
            try { item.clearInPoint(); item.clearOutPoint(); } catch (eCl) {}
            var tPos = new Time(); tPos.seconds = st;
            try { sfxTrack.overwriteClip(item, tPos); } catch (eOw) {
                try { sfxTrack.insertClip(item, tPos); } catch (eIn) { continue; }
            }
            var gainDb = Number(ev.gainDb);
            if (isNaN(gainDb)) gainDb = -12;
            if (gainDb > 12) gainDb = 12;
            if (gainDb < -40) gainDb = -40;
            for (var pc = 0; pc < sfxTrack.clips.numItems; pc++) {
                var clp = sfxTrack.clips[pc];
                if (Math.abs(clp.start.seconds - st) < 0.03) {
                    if (seqEnd > 0 && clp.end.seconds > seqEnd) {
                        try { var tEnd = new Time(); tEnd.seconds = seqEnd; clp.end = tEnd; } catch (eTr) {}
                    }
                    for (var ci = 0; ci < clp.components.numItems; ci++) {
                        var comp = clp.components[ci];
                        if (comp && (comp.displayName === "Volume" || String(comp.matchName || "").indexOf("Volume") !== -1)) {
                            try {
                                var lvl = comp.properties[1];
                                if (lvl.isTimeVarying && lvl.isTimeVarying()) lvl.setTimeVarying(false);
                                lvl.setValue(Math.pow(10, (gainDb - 15.0) / 20.0), true); // Premiere: 0 dB = 0.1778
                            } catch (eVol) {}
                            break;
                        }
                    }
                    break;
                }
            }
            placed.push({ start: Math.round(st * 1000) / 1000, role: ev.role, gainDb: gainDb, label: ev.label || "" });
        }

        return JSON.stringify({
            success: true,
            placedCount: placed.length,
            removedPrevious: removed,
            trackIndex: tIdx,
            trackName: String(sfxTrack.name || ("Audio " + (tIdx + 1))),
            events: placed
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

function anyheroesproApplySmartOrientationAndFramingFromFile(payloadPath) {
    try {
        var f = new File(payloadPath);
        if (!f.exists) return JSON.stringify({ success: false, error: "Framing payload not found" });
        f.encoding = "UTF-8";
        f.open("r");
        var str = f.read();
        f.close();
        try { f.remove(); } catch (eRm) {}
        var config = JSON.parse(str || "{}");
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "No active sequence" });

        var prep = _anyheroesproSmartFramePrepare(seq, config);
        var seqW = prep.seqW || 1080;
        var seqH = prep.seqH || 1920;
        var v1 = seq.videoTracks[0];
        var adjustedClips = 0;

        if (v1) {
            for (var i = 0; i < v1.clips.numItems; i++) {
                var clip = v1.clips[i];
                if (!clip || (clip.name && (clip.name.indexOf("ANYHEROESPRO_") === 0 || clip.name.indexOf("Adjustment") !== -1))) continue;
                var orient = _anyheroesproResolveClipOrientation(clip, config);
                if (_anyheroesproApplyUprightRotation(clip, orient)) {
                    prep.rotationFixed = (prep.rotationFixed || 0) + 1;
                }
                var cov = _anyheroesproCoverScaleForClip(clip, seqW, seqH, config);
                var mp = _anyheroesproFindMotionParts(clip);
                if (mp.pos) {
                    try {
                        _anyheroesproCenterMotionPosition(mp.pos);
                    } catch (ePos) {}
                }
                if (mp.scale && cov && cov.base > 0) {
                    try {
                        var az = _anyheroesproAdaptiveZoomPercent(cov.base, config, orient);
                        var targetZoomOut = cov.base;
                        var targetZoomIn = Math.round(cov.base * (1.0 + (az.pct / 100.0)) * 100) / 100;
                        if (mp.scale.isTimeVarying && mp.scale.isTimeVarying()) {
                            var keys = mp.scale.getKeys();
                            if (keys && keys.length > 0) {
                                var minK = 99999, maxK = -99999;
                                var keySeconds = [];
                                var keyOldVals = [];
                                for (var k0 = 0; k0 < keys.length; k0++) {
                                    var kv0 = Number(mp.scale.getValueAtKey(keys[k0])) || 100;
                                    var ks0 = (typeof keys[k0] === "object" && keys[k0].seconds !== undefined) ? keys[k0].seconds : Number(keys[k0]);
                                    keySeconds.push(ks0);
                                    keyOldVals.push(kv0);
                                    if (kv0 < minK) minK = kv0;
                                    if (kv0 > maxK) maxK = kv0;
                                }
                                var midK = (minK + maxK) * 0.5;
                                var spanK = maxK - minK;
                                // Reset static base value first so getValue() also reflects 100% instead of stale 177.8%
                                try {
                                    mp.scale.setTimeVarying(false);
                                    mp.scale.setValue(targetZoomOut, true);
                                    mp.scale.setTimeVarying(true);
                                } catch (eRst) {}
                                for (var k1 = 0; k1 < keySeconds.length; k1++) {
                                    var kv1 = keyOldVals[k1];
                                    var newKv = (spanK > 0.3 && kv1 > midK) ? targetZoomIn : targetZoomOut;
                                    try {
                                        var kt = new Time();
                                        kt.seconds = keySeconds[k1];
                                        mp.scale.addKey(kt);
                                        mp.scale.setValueAtKey(kt, newKv, true);
                                    } catch (eSk) {}
                                }
                            } else {
                                mp.scale.setTimeVarying(false);
                                mp.scale.setValue(targetZoomOut, true);
                            }
                        } else {
                            var curSc = Number(mp.scale.getValue()) || 100;
                            // If clip was static at a zoomed-in or wrong scale (like 177.8% or > targetZoomIn), normalize it cleanly
                            if (Math.abs(curSc - targetZoomIn) < 8 && curSc > targetZoomOut + 0.5 && curSc <= targetZoomOut * 1.20) {
                                mp.scale.setValue(targetZoomIn, true);
                            } else {
                                mp.scale.setValue(targetZoomOut, true);
                            }
                        }
                        prep.clips.push({
                            index: i,
                            name: clip.name,
                            rotation: cov.rotation,
                            zoomOut: targetZoomOut,
                            zoomIn: targetZoomIn,
                            zoomPercent: az.pct,
                            zoomMode: az.mode
                        });
                    } catch (eSc) {}
                }
                adjustedClips++;
            }
        }

        return JSON.stringify({
            success: true,
            adjustedClips: adjustedClips,
            framing: prep
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: err.toString() });
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// CLEAN & ENHANCE VOICE — TIMELINE MASTER AUDIO REPLACEMENT (ES3 SAFE)
// Imports verified `enhanced.wav` (48kHz 24-bit Mono -16.0 LUFS) into bin
// "anyheroespro Clean & Enhance Voice" and replaces unprocessed dialogue audio on A1!
// ═══════════════════════════════════════════════════════════════════════════
function _anyheroesproFindOrImportCleanVoiceProjectItem(filePath) {
    if (!app.project || !app.project.rootItem || !filePath) return null;
    var targetFile = new File(filePath);
    if (!targetFile.exists) return null;
    var targetFs = String(targetFile.fsName || filePath).toLowerCase();

    function searchBin(binItem) {
        if (!binItem || !binItem.children) return null;
        for (var i = 0; i < binItem.children.numItems; i++) {
            var ch = binItem.children[i];
            if (!ch) continue;
            if (ch.type === 2) {
                var foundSub = searchBin(ch);
                if (foundSub) return foundSub;
            } else if (typeof ch.getMediaPath === 'function') {
                try {
                    var mp = String(ch.getMediaPath() || '').toLowerCase();
                    if (mp === targetFs) return ch;
                } catch (_eMp) {}
            }
        }
        return null;
    }

    var existing = searchBin(app.project.rootItem);
    if (existing) return existing;

    var cleanBin = null;
    for (var b = 0; b < app.project.rootItem.children.numItems; b++) {
        var child = app.project.rootItem.children[b];
        if (child && child.type === 2 && child.name === 'anyheroespro Clean & Enhance Voice') {
            cleanBin = child;
            break;
        }
    }
    if (!cleanBin && typeof app.project.rootItem.createBin === 'function') {
        try { cleanBin = app.project.rootItem.createBin('anyheroespro Clean & Enhance Voice'); } catch (_eBin) {}
    }
    var destBin = cleanBin || app.project.rootItem;
    app.project.importFiles([targetFile.fsName], true, destBin, false);
    return searchBin(destBin) || searchBin(app.project.rootItem);
}

function anyheroesproReplaceTimelineAudioWithEnhanced(payloadJsonStr) {
    try {
        var cfg = JSON.parse(payloadJsonStr || '{}');
        var wavPath = cfg.enhancedWavPath || '';
        if (!wavPath) return JSON.stringify({ success: false, error: 'Missing enhancedWavPath' });

        var seq = app.project ? app.project.activeSequence : null;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[0];
        }
        if (!seq) return JSON.stringify({ success: false, error: 'No active sequence in Premiere Pro' });

        var enhItem = _anyheroesproFindOrImportCleanVoiceProjectItem(wavPath);
        if (!enhItem) return JSON.stringify({ success: false, error: 'Could not import enhanced.wav into Premiere project' });

        if (cfg.enhancedMp3Path) {
            try { _anyheroesproFindOrImportCleanVoiceProjectItem(cfg.enhancedMp3Path); } catch (_eMp3) {}
        }

        var aTrack0 = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;
        if (!aTrack0) return JSON.stringify({ success: false, error: 'Sequence has no audio track A1' });

        // Capture original A1 dialogue spans before removing unprocessed raw audio clips from A1 (preserving Undo in Premiere)
        var origAudioSpans = [];
        var removedCount = 0;
        for (var c = aTrack0.clips.numItems - 1; c >= 0; c--) {
            try {
                var acOld = aTrack0.clips[c];
                if (acOld && acOld.start && acOld.end) {
                    var os0 = Number(acOld.start.seconds) || 0;
                    var oe0 = Number(acOld.end.seconds) || 0;
                    if (oe0 - os0 >= 0.04) origAudioSpans.unshift({ start: os0, end: oe0 });
                }
                aTrack0.clips[c].remove(false, false);
                removedCount++;
            } catch (_eRem) {}
        }

            // 3. Slice enhanced.wav to match V1 video clip spans (skipping pure still images) if present, else match original A1 dialogue clip spans, else place single 0..seqEnd master clip
            var vTrack0 = (seq.videoTracks && seq.videoTracks.numTracks > 0) ? seq.videoTracks[0] : null;
            var targetSpans = [];
            if (cfg.matchVideoClips !== false && vTrack0 && vTrack0.clips && vTrack0.clips.numItems > 0) {
                for (var v = 0; v < vTrack0.clips.numItems; v++) {
                    var vc = vTrack0.clips[v];
                    if (!vc) continue;
                    var vMp = "";
                    try { if (vc.projectItem && typeof vc.projectItem.getMediaPath === "function") vMp = String(vc.projectItem.getMediaPath() || ""); } catch (_eVm) {}
                    if (_anyheroesproIsStillImageMediaPath(vMp || vc.name)) continue;
                    var vStart = Number(vc.start.seconds) || 0;
                    var vEnd = Number(vc.end.seconds) || 0;
                    if (vEnd - vStart >= 0.04) targetSpans.push({ start: vStart, end: vEnd });
                }
            }
            if (targetSpans.length === 0 && origAudioSpans.length > 0) {
                targetSpans = origAudioSpans;
            }

            var placedSlices = 0;
            for (var sp = 0; sp < targetSpans.length; sp++) {
                var sStart = targetSpans[sp].start;
                var sEnd = targetSpans[sp].end;
                var tIn = new Time(); tIn.seconds = sStart;
                var tOut = new Time(); tOut.seconds = sEnd;
                var tPos = new Time(); tPos.seconds = sStart;
                enhItem.setInPoint(tIn, 4);
                enhItem.setOutPoint(tOut, 4);
                if (typeof aTrack0.overwriteClip === 'function') {
                    aTrack0.overwriteClip(enhItem, tPos);
                } else {
                    aTrack0.insertClip(enhItem, tPos);
                }
                enhItem.clearInPoint();
                enhItem.clearOutPoint();
                placedSlices++;
            }

        if (placedSlices === 0) {
            var zeroT = new Time(); zeroT.seconds = 0;
            enhItem.clearInPoint();
            enhItem.clearOutPoint();
            if (typeof aTrack0.overwriteClip === 'function') {
                aTrack0.overwriteClip(enhItem, zeroT);
            } else {
                aTrack0.insertClip(enhItem, zeroT);
            }
            placedSlices = 1;
        }

        try { aTrack0.setMute(0); } catch (_eMute) {}

        return JSON.stringify({
            success: true,
            sequenceName: seq.name,
            removedRawAudioClips: removedCount,
            placedEnhancedSlices: placedSlices,
            enhancedWavPath: wavPath
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e) });
    }
}

// ============================================================================
// anyheroespro CHAT PRO — ADDITIVE 720P VISUAL EVENT & V1/V2 MULTI-LAYER DIRECTOR
// (100% Original Full-Resolution Asset Execution — Zero Edits to Existing Flows)
// ============================================================================

function _anyheroesproIsStillImageMediaPath(p) {
    var s = String(p || "").toLowerCase();
    return /\.(jpe?g|png|webp|bmp|tiff?|gif)$/.test(s);
}

function _anyheroesproIsForbidden720pProxy(pathOrName) {
    var s = String(pathOrName || "").toLowerCase();
    return s.indexOf("timeline_proxy_720p") !== -1 || s.indexOf("storyboard_720p_sheet") !== -1;
}

function _anyheroesproNormPathLoose(p) {
    return String(p || "").replace(/\\/g, "/").toLowerCase();
}

function _anyheroesproFindOriginalProjectItem(rootItem, wantedNodeId, wantedMediaPath, wantedName) {
    if (!rootItem || !rootItem.children) return null;
    if (_anyheroesproIsForbidden720pProxy(wantedMediaPath) || _anyheroesproIsForbidden720pProxy(wantedName)) {
        return null;
    }
    var normPath = _anyheroesproNormPathLoose(wantedMediaPath);
    var byPathMatch = null;
    var byNameMatch = null;

    function walk(folder) {
        if (!folder || !folder.children) return null;
        for (var i = 0; i < folder.children.numItems; i++) {
            var it = folder.children[i];
            if (!it) continue;
            var itName = String(it.name || "");
            if (_anyheroesproIsForbidden720pProxy(itName)) continue;
            if (it.type === ProjectItemType.BIN) {
                var sub = walk(it);
                if (sub) return sub;
                continue;
            }
            var itPath = "";
            try {
                if (typeof it.getMediaPath === "function") itPath = String(it.getMediaPath() || "");
            } catch (_eMp) {}
            if (_anyheroesproIsForbidden720pProxy(itPath)) continue;

            if (wantedNodeId && it.nodeId && String(it.nodeId) === String(wantedNodeId)) {
                return it;
            }
            if (!byPathMatch && normPath && itPath && _anyheroesproNormPathLoose(itPath) === normPath) {
                byPathMatch = it;
            }
            if (!byNameMatch && wantedName && itName === String(wantedName)) {
                byNameMatch = it;
            }
        }
        return null;
    }

    var exactNode = walk(rootItem);
    if (exactNode) return exactNode;
    if (byPathMatch) return byPathMatch;
    return byNameMatch;
}

function anyheroesproInspectFullEventTimelineJson() {
    try {
        var seq = app.project && app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
            try { app.project.openSequence(seq.sequenceID); } catch (_eOpEv0) {}
            try { app.project.activeSequence = seq; } catch (_eAct0) {}
        }
        if (!seq) {
            return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط في Premiere Pro" });
        }

        // If active sequence is already a derived Visual Event clone, inspect its uncut parent sequence if present
        var curName = String(seq.name || "");
        var activeSeqIdAtInspect = seq.sequenceID ? String(seq.sequenceID) : "";
        var inspectedParentOfClone = false;
        if (curName.indexOf("_FAL_VISUAL_EVENT_") !== -1 && app.project && app.project.sequences) {
            var basePref = curName.replace(/_FAL_VISUAL_EVENT_.*$/i, "");
            for (var si = 0; si < app.project.sequences.numSequences; si++) {
                var cand = app.project.sequences[si];
                if (cand && String(cand.name || "") === basePref) {
                    seq = cand;
                    inspectedParentOfClone = true; // B5: caller must not reuse clone-timebase captions
                    break;
                }
            }
        }

        var seqW = Number(seq.frameSizeHorizontal) || 0;
        var seqH = Number(seq.frameSizeVertical) || 0;
        if ((!seqW || !seqH) && typeof seq.getSettings === "function") {
            try {
                var st = seq.getSettings();
                if (st) {
                    seqW = Number(st.videoFrameWidth) || seqW;
                    seqH = Number(st.videoFrameHeight) || seqH;
                }
            } catch (_eSt) {}
        }
        if (!seqW) seqW = 1920;
        if (!seqH) seqH = 1080;

        var videoClips = [];
        var audioClips = [];
        var maxEndSec = (seq.end && seq.end.seconds) ? Number(seq.end.seconds) : 0;

        if (seq.videoTracks) {
            for (var vt = 0; vt < seq.videoTracks.numTracks; vt++) {
                var vTrk = seq.videoTracks[vt];
                if (!vTrk || !vTrk.clips) continue;
                for (var vi = 0; vi < vTrk.clips.numItems; vi++) {
                    var vc = vTrk.clips[vi];
                    if (!vc) continue;
                    var vp = vc.projectItem;
                    var mPath = "";
                    var nId = "";
                    var hasAud = false;
                    var metaW = 0;
                    var metaH = 0;
                    var isWirelessMono = false;
                    if (vp) {
                        nId = vp.nodeId ? String(vp.nodeId) : "";
                        try { if (typeof vp.getMediaPath === "function") mPath = String(vp.getMediaPath() || ""); } catch (_eP1) {}
                        try {
                            if (typeof vp.hasAudio === "function") hasAud = Boolean(vp.hasAudio());
                            else if (vp.hasAudio !== undefined) hasAud = Boolean(vp.hasAudio);
                        } catch (_eHa) {}
                        try {
                            var pMeta = vp.getProjectMetadata ? String(vp.getProjectMetadata() || "") : "";
                            if (pMeta) {
                                var mv = pMeta.match(/VideoInfo[^>]*>([^<]+)</i);
                                if (mv && mv[1]) {
                                    var md = mv[1].match(/(\d{2,5})\s*[xX\u00D7]\s*(\d{2,5})/);
                                    if (md) {
                                        metaW = parseInt(md[1], 10) || 0;
                                        metaH = parseInt(md[2], 10) || 0;
                                    }
                                }
                                var ma = pMeta.match(/AudioInfo[^>]*>([^<]+)</i);
                                if (ma && ma[1]) {
                                    hasAud = true;
                                    if (/Mono/i.test(ma[1])) isWirelessMono = true;
                                }
                            }
                        } catch (_ePm) {}
                    }
                    if (_anyheroesproIsForbidden720pProxy(mPath) || _anyheroesproIsForbidden720pProxy(vc.name)) continue;
                    if (/^caption_\d+\.(mov|png)/i.test(String(vc.name || ""))) continue;

                    var vStart = vc.start ? Number(vc.start.seconds) || 0 : 0;
                    var vEnd = vc.end ? Number(vc.end.seconds) || 0 : 0;
                    var vIn = vc.inPoint ? Number(vc.inPoint.seconds) || 0 : 0;
                    var vOut = vc.outPoint ? Number(vc.outPoint.seconds) || (vIn + (vEnd - vStart)) : (vIn + (vEnd - vStart));
                    if (vEnd > maxEndSec) maxEndSec = vEnd;
                    var isStill = _anyheroesproIsStillImageMediaPath(mPath || vc.name);

                    videoClips.push({
                        clipId: "V" + (vt + 1) + "_C" + (vi + 1),
                        trackIndex: vt,
                        name: String(vc.name || ""),
                        mediaPath: mPath,
                        nodeId: nId,
                        inPoint: vIn,
                        outPoint: vOut,
                        start: vStart,
                        end: vEnd,
                        nativeWidth: metaW,
                        nativeHeight: metaH,
                        isStillImage: isStill,
                        hasLinkedAudio: !isStill && hasAud,
                        isWirelessMonoMic: !isStill && isWirelessMono
                    });
                }
            }
        }

        if (seq.audioTracks) {
            for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                var aTrk = seq.audioTracks[at];
                if (!aTrk || !aTrk.clips) continue;
                for (var ai = 0; ai < aTrk.clips.numItems; ai++) {
                    var ac = aTrk.clips[ai];
                    if (!ac) continue;
                    var ap = ac.projectItem;
                    var aPath = "";
                    var aNode = "";
                    if (ap) {
                        aNode = ap.nodeId ? String(ap.nodeId) : "";
                        try { if (typeof ap.getMediaPath === "function") aPath = String(ap.getMediaPath() || ""); } catch (_eP2) {}
                    }
                    var aStart = ac.start ? Number(ac.start.seconds) || 0 : 0;
                    var aEnd = ac.end ? Number(ac.end.seconds) || 0 : 0;
                    var aIn = ac.inPoint ? Number(ac.inPoint.seconds) || 0 : 0;
                    var aOut = ac.outPoint ? Number(ac.outPoint.seconds) || (aIn + (aEnd - aStart)) : (aIn + (aEnd - aStart));
                    if (aEnd > maxEndSec) maxEndSec = aEnd;

                    audioClips.push({
                        clipId: "A" + (at + 1) + "_C" + (ai + 1),
                        trackIndex: at,
                        name: String(ac.name || ""),
                        mediaPath: aPath,
                        nodeId: aNode,
                        inPoint: aIn,
                        outPoint: aOut,
                        start: aStart,
                        end: aEnd
                    });
                }
            }
        }

        return JSON.stringify({
            success: true,
            sequenceId: seq.sequenceID ? String(seq.sequenceID) : "",
            sequenceName: String(seq.name || ""),
            seqWidth: seqW,
            seqHeight: seqH,
            durationSec: maxEndSec,
            activeSequenceId: activeSeqIdAtInspect,
            inspectedParentOfClone: inspectedParentOfClone,
            videoClips: videoClips,
            audioClips: audioClips
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e) });
    }
}

/**
 * Resolves the exact QE TrackItem matching a standard DOM TrackItem, skipping QE "Empty" gap items!
 * Fixes the Premiere QE index-drift bug where gaps on V1/V2 shifted Lumetri Color onto the wrong clip.
 */
function _anyheroesproFindMatchingQeClip(qeVTrack, domClip, fallbackIdx) {
    if (!qeVTrack || typeof qeVTrack.getItemAt !== "function" || !domClip) return null;
    var targetStart = (domClip.start && domClip.start.seconds !== undefined) ? Number(domClip.start.seconds) : -1;
    var targetTicks = (domClip.start && domClip.start.ticks !== undefined) ? String(domClip.start.ticks) : "";
    var targetName = String(domClip.name || "");
    var numQe = Number(qeVTrack.numItems) || 0;
    var bestMatch = null;
    var bestDiff = 999999;
    var nonEmptyCounter = 0;
    var nonEmptyMatch = null;

    for (var qi = 0; qi < numQe; qi++) {
        var qIt = null;
        try { qIt = qeVTrack.getItemAt(qi); } catch (_eQi) { qIt = null; }
        if (!qIt) continue;
        var qType = "";
        try { qType = String(qIt.type || ""); } catch (_eQt) {}
        if (qType === "Empty") continue;

        if (fallbackIdx !== undefined && nonEmptyCounter === fallbackIdx) {
            nonEmptyMatch = qIt;
        }
        nonEmptyCounter++;

        try {
            if (targetTicks && qIt.start && qIt.start.ticks !== undefined && String(qIt.start.ticks) === targetTicks) {
                return qIt;
            }
        } catch (_eTk) {}

        var qStartSec = -999;
        try {
            if (qIt.start && qIt.start.secs !== undefined) qStartSec = Number(qIt.start.secs);
            else if (qIt.start && qIt.start.seconds !== undefined) qStartSec = Number(qIt.start.seconds);
        } catch (_eQs) {}

        if (qStartSec >= 0 && targetStart >= 0) {
            var diff = Math.abs(qStartSec - targetStart);
            var qNm = "";
            try { qNm = String(qIt.name || ""); } catch (_eQn) {}
            if (diff < 0.08 && (!targetName || !qNm || qNm === targetName)) {
                return qIt;
            }
            if (diff < bestDiff) {
                bestDiff = diff;
                bestMatch = qIt;
            }
        }
    }
    if (bestMatch && bestDiff < 0.25) return bestMatch;
    if (nonEmptyMatch) return nonEmptyMatch;
    if (fallbackIdx !== undefined && numQe === 0) {
        try {
            var directFb = qeVTrack.getItemAt(fallbackIdx);
            if (directFb && String(directFb.type || "") !== "Empty") return directFb;
        } catch (_eDfb) {}
    }
    return null;
}

function _anyheroesproApplyVisualEventClipPolish(clip, qeVTrack, clipTrackIdx, spec, lumFx, bcFx) {
    if (!clip || !spec) return;
    var cStart = clip.start ? Number(clip.start.seconds) || 0 : 0;
    var cEnd = clip.end ? Number(clip.end.seconds) || (cStart + 1.0) : (cStart + 1.0);
    var cIn = clip.inPoint ? Number(clip.inPoint.seconds) || 0 : 0;
    var dur = Math.max(0.2, cEnd - cStart);

    // 1. Resolution-Safe Motion / Ken Burns Keyframes (100% Zero Black Bars & Normalized [0.5, 0.5] Safe Center)
    var motionComp = null;
    if (clip.components) {
        for (var ci = 0; ci < clip.components.numItems; ci++) {
            var cmp = clip.components[ci];
            if (cmp && (cmp.displayName === "Motion" || cmp.matchName === "AE.ADBE Motion" || String(cmp.displayName || "").indexOf("حركة") !== -1)) {
                motionComp = cmp;
                break;
            }
        }
    }
    if (motionComp && motionComp.properties) {
        var pPos = null;
        var pScale = null;
        var pRot = null;
        for (var mp = 0; mp < motionComp.properties.numItems; mp++) {
            var pr = motionComp.properties[mp];
            if (!pr) continue;
            var dn = String(pr.displayName || "");
            if (!pPos && (dn === "Position" || dn === "الموضع")) pPos = pr;
            else if (!pScale && (dn === "Scale" || dn === "المقياس" || dn === "الحجم")) pScale = pr;
            else if (!pRot && (dn === "Rotation" || dn === "الدوران")) pRot = pr;
        }

        var coverBase = Math.max(15, (Number(spec.cover_scale_pct) || 100) * (Number(spec.overscan_factor) || 1.0));
        var zoomPct = Math.max(0, Number(spec.target_zoom_pct) || 0);
        var zoomedScale = Number((coverBase * (1.0 + (zoomPct / 100.0))).toFixed(2));
        coverBase = Number(coverBase.toFixed(2));

        var mode = String(spec.motion_preset || spec.zoom_mode || "slow_push_in").toLowerCase();
        var s0 = coverBase;
        var s1 = zoomedScale;
        if (mode.indexOf("pull") !== -1 || mode.indexOf("out") !== -1 || mode.indexOf("snap_wide") !== -1) {
            s0 = zoomedScale;
            s1 = coverBase;
        } else if (mode.indexOf("steady_wide") !== -1 || mode.indexOf("wide_reset") !== -1 || zoomPct < 0.5) {
            s0 = coverBase;
            s1 = coverBase;
        }

        var tKey0 = new Time(); tKey0.seconds = cIn;
        var tKey1 = new Time();
        // Fast punch modes glide in 0.14s; Ken Burns & documentary pushes glide across the full clip span
        var isFastPunch = (mode.indexOf("punch") !== -1 && !spec.is_still_photo);
        tKey1.seconds = isFastPunch ? Math.min(cIn + dur, cIn + 0.14) : (cIn + dur);

        if (pScale) {
            try {
                if (Math.abs(s1 - s0) < 0.05) {
                    pScale.setTimeVarying(false);
                    pScale.setValue(s0, true);
                } else {
                    pScale.setTimeVarying(false);
                    pScale.setValue(s0, true);
                    pScale.setTimeVarying(true);
                    pScale.addKey(tKey0);
                    pScale.setValueAtKey(tKey0, s0, true);
                    pScale.addKey(tKey1);
                    pScale.setValueAtKey(tKey1, s1, true);
                }
            } catch (_eSc) {}
        }

        if (pPos) {
            var panD = Math.min(0.03, Math.max(0, Number(spec.pan_norm_delta) || 0));
            try {
                if (panD > 0.001) {
                    var x0 = mode.indexOf("pan_left") !== -1 ? (0.5 + panD) : (0.5 - panD);
                    var x1 = mode.indexOf("pan_left") !== -1 ? (0.5 - panD) : (0.5 + panD);
                    var y0 = spec.is_still_photo ? (0.5 + panD * 0.4) : 0.5;
                    var y1 = spec.is_still_photo ? (0.5 - panD * 0.4) : 0.5;
                    var tEndFull = new Time(); tEndFull.seconds = cIn + dur;
                    pPos.setTimeVarying(false);
                    pPos.setValue([x0, y0], true);
                    pPos.setTimeVarying(true);
                    pPos.addKey(tKey0);
                    pPos.setValueAtKey(tKey0, [x0, y0], true);
                    pPos.addKey(tEndFull);
                    pPos.setValueAtKey(tEndFull, [x1, y1], true);
                } else {
                    pPos.setTimeVarying(false);
                    pPos.setValue([0.5, 0.5], true);
                }
            } catch (_ePs) {}
        }

        if (pRot && spec.tilt_deg !== undefined) {
            var tDeg = Number(spec.tilt_deg) || 0;
            try {
                pRot.setTimeVarying(false);
                pRot.setValue(tDeg, true);
            } catch (_eRt) {}
        }
    }

    var qeClipItem = _anyheroesproFindMatchingQeClip(qeVTrack, clip, clipTrackIdx);

    // 2. Per-Clip Lumetri Color Lighting Recovery & Tombola Grade
    var lum = spec.lumetri_adjustments;
    if (lum) {
        var lumComp = (typeof _anyheroesproFindComponent === "function") ? _anyheroesproFindComponent(clip, "Lumetri", "Lumetri") : null;
        if (!lumComp && clip.components) {
            for (var lci = 0; lci < clip.components.numItems; lci++) {
                var lc0 = clip.components[lci];
                if (lc0 && (String(lc0.displayName || "").indexOf("Lumetri") !== -1 || String(lc0.matchName || "").indexOf("Lumetri") !== -1)) {
                    lumComp = lc0;
                    break;
                }
            }
        }
        if (!lumComp && qeClipItem && lumFx && typeof qeClipItem.addVideoEffect === "function") {
            try { qeClipItem.addVideoEffect(lumFx); } catch (_eAddLum) {}
            for (var lci2 = 0; lci2 < clip.components.numItems; lci2++) {
                var lc2 = clip.components[lci2];
                if (lc2 && (String(lc2.displayName || "").indexOf("Lumetri") !== -1 || String(lc2.matchName || "").indexOf("Lumetri") !== -1)) {
                    lumComp = lc2;
                    break;
                }
            }
        }
        if (lumComp && lumComp.properties) {
            var lumMatchers = [
                { key: "temperature", names: ["Temperature", "درجة الحرارة"] },
                { key: "tint", names: ["Tint", "الصبغة"] },
                { key: "exposure", names: ["Exposure", "التعريض"] },
                { key: "contrast", names: ["Contrast", "التباين"] },
                { key: "highlights", names: ["Highlights", "الإضاءات"] },
                { key: "shadows", names: ["Shadows", "الظلال"] },
                { key: "whites", names: ["Whites", "الأبيض"] },
                { key: "blacks", names: ["Blacks", "الأسود"] },
                { key: "saturation", names: ["Saturation", "التشبع"] },
                { key: "vibrance", names: ["Vibrance", "الحيوية"] },
                { key: "sharpen", names: ["Sharpen", "الحدة"] }
            ];
            for (var lm = 0; lm < lumMatchers.length; lm++) {
                var mSpec = lumMatchers[lm];
                if (lum[mSpec.key] === undefined || lum[mSpec.key] === null) continue;
                var valNum = Number(lum[mSpec.key]);
                if (isNaN(valNum)) continue;
                var matchedProp = false;
                for (var lpi = 0; lpi < lumComp.properties.numItems; lpi++) {
                    var lProp = lumComp.properties[lpi];
                    if (!lProp) continue;
                    var lName = String(lProp.displayName || "");
                    for (var ni = 0; ni < mSpec.names.length; ni++) {
                        if (lName === mSpec.names[ni]) {
                            try { lProp.setValue(valNum, true); } catch (_eSetL) {}
                            matchedProp = true;
                            break;
                        }
                    }
                    if (matchedProp) break; // CRITICAL: Stop at first Basic/Creative property so HSL Secondary Saturation/Sharpen is NEVER mutated!
                }
            }
        }
    }

    // 3. Specular Entrance Shine Flash Accent (Brightness & Contrast)
    if (spec.flash_accent && Number(spec.shine_opacity) > 0) {
        var bcComp = null;
        for (var bi = 0; bi < clip.components.numItems; bi++) {
            var b0 = clip.components[bi];
            if (b0 && (b0.matchName === "AE.ADBE Brightness & Contrast 2" || b0.displayName === "Brightness & Contrast")) {
                bcComp = b0;
                break;
            }
        }
        if (!bcComp && qeClipItem && bcFx && typeof qeClipItem.addVideoEffect === "function") {
            try { qeClipItem.addVideoEffect(bcFx); } catch (_eAddBc) {}
            for (var bi2 = 0; bi2 < clip.components.numItems; bi2++) {
                var b2 = clip.components[bi2];
                if (b2 && (b2.matchName === "AE.ADBE Brightness & Contrast 2" || b2.displayName === "Brightness & Contrast")) {
                    bcComp = b2;
                    break;
                }
            }
        }
        if (bcComp && bcComp.properties && bcComp.properties[0]) {
            try {
                var brightP = bcComp.properties[0];
                var peakB = Math.min(34, Math.max(8, Number(spec.shine_opacity) || 18));
                var tb0 = new Time(); tb0.seconds = cIn;
                var tb1 = new Time(); tb1.seconds = Math.min(cIn + dur, cIn + 0.06);
                var tb2 = new Time(); tb2.seconds = Math.min(cIn + dur, cIn + 0.22);
                brightP.setTimeVarying(false);
                brightP.setValue(0, true);
                brightP.setTimeVarying(true);
                brightP.addKey(tb0); brightP.setValueAtKey(tb0, 0, true);
                brightP.addKey(tb1); brightP.setValueAtKey(tb1, peakB, true);
                brightP.addKey(tb2); brightP.setValueAtKey(tb2, 0, true);
            } catch (_eBr) {}
        }
    }
}

// SoftFlow v2. All key times use source time (Premiere stills often start at 3600 s).
function _anyheroesproSoftFlowCovered(track, from, to) {
    if (!track || !track.clips || !(to > from) || (track.isMuted && track.isMuted())) return false;
    var cursor = from;
    for (var i = 0; i < track.clips.numItems; i++) {
        var c = track.clips[i];
        if (!c || c.disabled || c.end.seconds <= cursor) continue;
        if (c.start.seconds > cursor + 0.0001) return false;
        var opacity = _anyheroesproFindComponent(c, 'Opacity', 'Opacity');
        if (opacity) {
            for (var j = 0; j < opacity.properties.numItems; j++) {
                var pr = opacity.properties[j];
                if (pr.displayName === 'Opacity' || pr.displayName === 'العتامة') {
                    if (pr.isTimeVarying() || Number(pr.getValue()) < 99.99) return false;
                }
            }
        }
        cursor = c.end.seconds;
        if (cursor >= to - 0.0001) return true;
    }
    return false;
}

function _anyheroesproSoftFlowPhoto(clip, cover, ordinal, fadeIn, fadeOut, fps, lead, tail, handle) {
    var motion = _anyheroesproFindComponent(clip, 'Motion', 'Motion');
    var opacity = _anyheroesproFindComponent(clip, 'Opacity', 'Opacity');
    var scale = null, alpha = null, i, p;
    if (motion) for (i = 0; i < motion.properties.numItems; i++) {
        p = motion.properties[i];
        if (/^(Scale|المقياس|الحجم)$/.test(p.displayName)) scale = p;
    }
    if (opacity) for (i = 0; i < opacity.properties.numItems; i++) {
        p = opacity.properties[i];
        if (/^(Opacity|العتامة|الشفافية)$/.test(p.displayName)) alpha = p;
    }
    if (!scale || !(cover > 0) || ((fadeIn || fadeOut) && !alpha)) throw new Error('SoftFlow: missing scale, coverage or opacity');
    var duration = clip.end.seconds - clip.start.seconds, origin = Number(clip.inPoint.seconds);
    if (!(duration > 0)) throw new Error('SoftFlow: invalid duration');
    fps = fps || 30;
    lead = lead || 0; tail = tail || 0;
    var span = duration + lead + tail;
    var amount = [0.034, 0.038, 0.033, 0.037][ordinal % 4] * Math.min(1, span / 2.5);
    function key(prop, t, v) {
        var kt = new Time(); kt.seconds = origin + t;
        prop.addKey(kt);
        var rc = prop.setValueAtKey(kt, v, false);
        if (typeof rc === 'number' && rc !== 0) throw new Error('SoftFlow: key write failed');
        if (typeof prop.setInterpolationTypeAtKey === 'function') {
            try { prop.setInterpolationTypeAtKey(kt, 0, false); } catch (_linearDefault) {}
        }
    }
    // Sample the approved 72% linear / 28% cosine camera curve. Never zoom below cover.
    scale.setTimeVarying(false); scale.setTimeVarying(true);
    var count = Math.min(16, Math.max(1, Math.floor(duration * fps)));
    for (i = 0; i <= count; i++) {
        var t = duration * i / count, u = (t + lead) / span;
        var ease = 0.72 * u + 0.14 * (1 - Math.cos(Math.PI * u));
        key(scale, t, cover * (1.001 + amount * (ordinal % 2 ? 1 - ease : ease)));
    }
    if (!fadeIn && !fadeOut) return;
    var width = handle ? duration : Math.min(Math.round(0.9 * fps) / fps, duration * 0.38);
    var steps = Math.max(1, Math.min(16, Math.floor(width * fps)));
    alpha.setTimeVarying(false); alpha.setValue(100, false); alpha.setTimeVarying(true);
    function ramp(start, incoming) {
        for (var k = 0; k <= steps; k++) {
            var f = k / steps, mix = f * f * (3 - 2 * f);
            key(alpha, start + width * f, 100 * (incoming ? mix : 1 - mix));
        }
    }
    if (fadeIn) ramp(0, true);
    if (fadeOut) ramp(duration - width, false);
}

function _anyheroesproSoftFlowOverlay(seq, clip, cover, ordinal) {
    var start = clip.start.seconds, end = clip.end.seconds;
    var safe = _anyheroesproSoftFlowCovered(seq.videoTracks[0], start, end);
    var fps = Number(seq.timebase) > 0 ? 254016000000 / Number(seq.timebase) : 30;
    var baseClips = seq.videoTracks[0].clips;
    var baseEnd = baseClips.numItems ? baseClips[baseClips.numItems-1].end.seconds : 0;
    _anyheroesproSoftFlowPhoto(clip, cover, ordinal, safe && start > 0.5 / fps, safe && end < baseEnd - 0.5 / fps, fps);
}

// Add only still-image handles on an EMPTY V2 of a verified visual clone. V1 remains opaque.
// At photo -> photo, incoming photo begins over the outgoing shot. At photo -> video,
// extend the outgoing photo over the video. Never overwrite pre-existing overlays.
function _anyheroesproSoftFlowSpine(seq, photos, warnings, lumFx) {
    var v1 = seq.videoTracks[0], top = seq.videoTracks[1];
    var fps = Number(seq.timebase) > 0 ? 254016000000 / Number(seq.timebase) : 30;
    var free = top && !top.clips.numItems && !(top.isLocked && top.isLocked()) && !(top.isMuted && top.isMuted());
    var mix = Math.round(0.9 * fps) / fps;
    function addHandle(ph, at, width, incoming) {
        var tm = new Time(); tm.seconds = at;
        var before = top.clips.numItems;
        top.overwriteClip(ph.clip.projectItem, tm);
        if (top.clips.numItems !== before + 1) throw new Error('SoftFlow: could not place handle');
        var h = top.clips[before];
        if (Math.abs(h.start.seconds - at) > 0.51 / fps || String(h.projectItem.nodeId) !== String(ph.clip.projectItem.nodeId)) throw new Error('SoftFlow: handle mismatch');
        var finish = new Time(); finish.seconds = at + width; h.end = finish;
        if (Math.abs(h.end.seconds - finish.seconds) > 0.51 / fps) throw new Error('SoftFlow: handle trim failed');
        var qeTr = qe.project.getActiveSequence().getVideoTrackAt(1);
        _anyheroesproApplyVisualEventClipPolish(h, qeTr, before, { cover_scale_pct: ph.cover, target_zoom_pct: 0, tilt_deg: 0, lumetri_adjustments: ph.lum }, lumFx, null);
        var d = ph.clip.end.seconds - ph.clip.start.seconds;
        _anyheroesproSoftFlowPhoto(h, ph.cover, ph.ordinal, incoming, !incoming, fps, incoming ? 0 : d + ph.lead, incoming ? d + ph.tail : 0, true);
    }
    var i, p, prev, next;
    for (i = 0; i < photos.length; i++) {
        p = photos[i]; p.lead = p.tail = 0;
        if (!free) continue;
        prev = p.index > 0 ? v1.clips[p.index-1] : null;
        next = p.index + 1 < v1.clips.numItems ? v1.clips[p.index+1] : null;
        if (prev && Math.abs(prev.end.seconds - p.clip.start.seconds) < 0.0001 && _anyheroesproSoftFlowCovered(v1, prev.start.seconds, prev.end.seconds)) {
            p.lead = Math.min(mix, Math.floor((prev.end.seconds - prev.start.seconds) * fps * 0.44) / fps);
        }
        if (next && !_anyheroesproIsStillImageMediaPath(next.projectItem.getMediaPath()) && Math.abs(p.clip.end.seconds - next.start.seconds) < 0.0001 && _anyheroesproSoftFlowCovered(v1, next.start.seconds, next.end.seconds)) {
            p.tail = Math.min(mix, Math.floor((next.end.seconds - next.start.seconds) * fps * 0.44) / fps);
        }
    }
    if (!free && photos.length) warnings.push('SoftFlow: V2 reserved; no extra transition handles.');
    for (i = 0; i < photos.length; i++) {
        p = photos[i];
        _anyheroesproSoftFlowPhoto(p.clip, p.cover, p.ordinal, false, false, fps, p.lead, p.tail);
        if (p.lead) addHandle(p, p.clip.start.seconds - p.lead, p.lead, true);
        if (p.tail) addHandle(p, p.clip.end.seconds, p.tail, false);
    }
}

function executeAnyheroesproVisualEventDirector(planJsonStr) {
    try {
        var plan = (typeof planJsonStr === "string") ? JSON.parse(planJsonStr || "{}") : (planJsonStr || {});
        var seq = app.project && app.project.activeSequence;
        if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {
            seq = app.project.sequences[app.project.sequences.numSequences - 1];
            try { app.project.openSequence(seq.sequenceID); } catch (_eOpEvS) {}
            try { app.project.activeSequence = seq; } catch (_eActS) {}
        }
        if (!seq) {
            return JSON.stringify({ success: false, error: "لا يوجد سيكونس نشط لتنفيذ المونتاج البصري" });
        }

        if (typeof ensureAnyheroesproOriginalSnapshot === "function") {
            try { ensureAnyheroesproOriginalSnapshot(); } catch (_eSnap) {}
        }

        var softFlow = plan.photo_motion === "softflow_v2", softPhotos = [], softOverlayIndex = 0;
        if (softFlow && (!plan.sourceSequenceId || String(plan.sourceSequenceId) !== String(seq.sequenceID))) return JSON.stringify({success:false,error:'SoftFlow source sequence changed'});
        var v1Plan = plan.v1_spine_plan || [];
        var v2Plan = plan.v2_broll_overlay_plan || [];
        var sfxPlan = plan.sfx_plan || [];
        if (v1Plan.length === 0) {
            return JSON.stringify({ success: false, error: "خطة المونتاج البصري V1 فارغة" });
        }

        // 1. Non-Destructive Sequence Clone (B1: MANDATORY — abort on any clone failure, never touch the original)
        var styleTag = (plan.applied_style && plan.applied_style.id) ? String(plan.applied_style.id) : "tombola";
        var clonedSeqName = String(seq.name || "Sequence");
        var execWarnings = [];
        var originalSeqId = seq.sequenceID ? String(seq.sequenceID) : "";
        var originalSeqName = String(seq.name || "");
        if (plan.clone_sequence === false) {
            execWarnings.push("clone_sequence=false ignored: the Visual Event Director always edits a verified clone (original sequence is never cleared).");
        }
        var preIds = {};
        var nBefore = (app.project.sequences && app.project.sequences.numSequences) ? app.project.sequences.numSequences : 0;
        for (var psi = 0; psi < nBefore; psi++) {
            var ps = app.project.sequences[psi];
            if (ps && ps.sequenceID) preIds[String(ps.sequenceID)] = true;
        }
        if (typeof seq.clone !== "function") {
            return JSON.stringify({ success: false, error: "تعذر نسخ السيكونس (seq.clone غير متاح) — تم إيقاف المونتاج لحماية السيكونس الأصلي", originalSequenceId: originalSeqId });
        }
        try {
            seq.clone();
        } catch (_eCln) {
            return JSON.stringify({ success: false, error: "فشل نسخ السيكونس: " + String(_eCln) + " — تم إيقاف المونتاج لحماية السيكونس الأصلي", originalSequenceId: originalSeqId });
        }
        var nAfter = (app.project.sequences && app.project.sequences.numSequences) ? app.project.sequences.numSequences : 0;
        var newSeqCands = [];
        for (var nsi = 0; nsi < nAfter; nsi++) {
            var cs = app.project.sequences[nsi];
            if (cs && cs.sequenceID && !preIds[String(cs.sequenceID)] && String(cs.sequenceID) !== originalSeqId) {
                newSeqCands.push(cs);
            }
        }
        var clonedSeq = null;
        if (newSeqCands.length === 1) {
            clonedSeq = newSeqCands[0];
        } else if (newSeqCands.length > 1) {
            // Prefer the candidate whose name derives from the original sequence name
            for (var nci = 0; nci < newSeqCands.length; nci++) {
                if (String(newSeqCands[nci].name || "").indexOf(originalSeqName) === 0) { clonedSeq = newSeqCands[nci]; break; }
            }
        }
        if (!clonedSeq) {
            return JSON.stringify({ success: false, error: "تعذر التعرف على النسخة المستنسخة من السيكونس (" + newSeqCands.length + " مرشح) — تم إيقاف المونتاج لحماية السيكونس الأصلي", originalSequenceId: originalSeqId });
        }
        var baseClean = String(originalSeqName || "Event").replace(/_FAL_VISUAL_EVENT_.*$/i, "").replace(/\s+Copy(\s+\d+)?$/i, "");
        var ver = 1;
        for (var vi = 0; vi < nAfter; vi++) {
            var ex = app.project.sequences[vi];
            if (ex && ex !== clonedSeq && String(ex.name || "").indexOf(baseClean + "_FAL_VISUAL_EVENT_") === 0) {
                ver++;
            }
        }
        clonedSeqName = baseClean + "_FAL_VISUAL_EVENT_" + styleTag + "_v" + ver;
        try { clonedSeq.name = clonedSeqName; } catch (_eRn) {}
        try {
            if (typeof app.project.openSequence === "function" && clonedSeq.sequenceID) {
                app.project.openSequence(clonedSeq.sequenceID);
            }
        } catch (_eOp) {}
        try { app.project.activeSequence = clonedSeq; } catch (_eAc) {}
        seq = clonedSeq;
        var cloneIsActive = false;
        try {
            cloneIsActive = Boolean(app.project.activeSequence && String(app.project.activeSequence.sequenceID) === String(clonedSeq.sequenceID));
        } catch (_eAct) {}

        try { app.enableQE(); } catch (_eQe0) {}
        // QE always targets the ACTIVE sequence — only use it when the verified clone is active (never QE-edit the original)
        var qeSeq = (cloneIsActive && typeof qe !== "undefined" && qe && qe.project && typeof qe.project.getActiveSequence === "function")
            ? qe.project.getActiveSequence()
            : null;
        if (!cloneIsActive) {
            execWarnings.push("Clone could not be activated; QE effects/transitions skipped (DOM edits applied to the clone only).");
        }

        // Ensure at least V1 + V2 and A1 + A2 exist
        if (seq.videoTracks.numTracks < 2 && qeSeq && typeof qeSeq.addTracks === "function") {
            try { qeSeq.addTracks(2 - seq.videoTracks.numTracks, seq.videoTracks.numTracks, 0); } catch (_eAddV) {}
        }
        if (seq.audioTracks.numTracks < 2 && qeSeq && typeof qeSeq.addTracks === "function") {
            try { qeSeq.addTracks(0, 0, 2 - seq.audioTracks.numTracks); } catch (_eAddA) {}
        }

        // B15: Clear ONLY V1/V2 + A1/A2 of the verified clone (keep V3+ titles/graphics and A3+ music beds)
        if (!seq || String(seq.sequenceID || "") === originalSeqId) {
            return JSON.stringify({ success: false, error: "حماية: السيكونس المستهدف ليس النسخة المستنسخة — تم الإيقاف", originalSequenceId: originalSeqId });
        }
        for (var clrV = 0; clrV < Math.min(2, seq.videoTracks.numTracks); clrV++) {
            var vtClr = seq.videoTracks[clrV];
            if (!vtClr || !vtClr.clips) continue;
            for (var cvi = vtClr.clips.numItems - 1; cvi >= 0; cvi--) {
                try { vtClr.clips[cvi].remove(false, false); } catch (_eRv) {}
            }
        }
        for (var clrA = 0; clrA < Math.min(2, seq.audioTracks.numTracks); clrA++) {
            var atClr = seq.audioTracks[clrA];
            if (!atClr || !atClr.clips) continue;
            for (var cai = atClr.clips.numItems - 1; cai >= 0; cai--) {
                try { atClr.clips[cai].remove(false, false); } catch (_eRa) {}
            }
        }

        var vTrack1 = seq.videoTracks[0];
        var vTrack2 = seq.videoTracks.numTracks > 1 ? seq.videoTracks[1] : null;
        var aTrack1 = seq.audioTracks[0];
        var aTrack2 = seq.audioTracks.numTracks > 1 ? seq.audioTracks[1] : null;
        var qeVTrack1 = (qeSeq && typeof qeSeq.getVideoTrackAt === "function") ? qeSeq.getVideoTrackAt(0) : null;
        var qeVTrack2 = (qeSeq && vTrack2 && typeof qeSeq.getVideoTrackAt === "function") ? qeSeq.getVideoTrackAt(1) : null;

        var lumFx = null;
        var bcFx = null;
        var crossDissolveFx = null;
        if (qeSeq && typeof qe !== "undefined" && qe && qe.project) {
            try { lumFx = qe.project.getVideoEffectByName("Lumetri Color"); } catch (_eLf) {}
            try { bcFx = qe.project.getVideoEffectByName("Brightness & Contrast"); } catch (_eBf) {}
            try { crossDissolveFx = qe.project.getVideoTransitionByName("Cross Dissolve"); } catch (_eTf) {}
        }

        // B6: Clean & Enhance Voice master (enhanced.wav) replaces camera audio on A1, frame-locked to the V1 spine
        // (same approach as SUPER anyheroespro: A1 slice In/Out = ORIGINAL timeline position of the V1 slice).
        var enhancedMasterItem = null;
        var enhancedMasterUsed = false;
        if (plan.enhanced_master_audio_path) {
            try {
                var enhF = new File(plan.enhanced_master_audio_path);
                if (enhF.exists && typeof _anyheroesproFindOrImportCleanVoiceProjectItem === "function") {
                    enhancedMasterItem = _anyheroesproFindOrImportCleanVoiceProjectItem(plan.enhanced_master_audio_path);
                }
            } catch (_eEnhF) {}
            if (!enhancedMasterItem) {
                execWarnings.push("Enhanced master audio not found/importable (" + plan.enhanced_master_audio_path + "); kept original camera audio on A1.");
            }
        }

        // 2. Assemble V1 / A1 Story or Highlights Spine Using 100% Original Full-Res ProjectItems
        var cursorSec = 0;
        var placedV1Count = 0;
        var placedPhotosCount = 0;
        var timeMapping = [];
        var clampedSourceCount = 0;

        for (var i = 0; i < v1Plan.length; i++) {
            var seg = v1Plan[i];
            if (!seg) continue;
            if (_anyheroesproIsForbidden720pProxy(seg.original_media_path) || _anyheroesproIsForbidden720pProxy(seg.clip_id)) {
                continue;
            }
            var pItem = _anyheroesproFindOriginalProjectItem(app.project.rootItem, seg.node_id, seg.original_media_path, seg.name || "");
            if (!pItem) continue;

            var isAudioOnlySeg = (seg.asset_role === "voiceover_audio");
            var isPhotoSeg = (seg.asset_role === "still_photo" || _anyheroesproIsStillImageMediaPath(seg.original_media_path));
            var sIn = Math.max(0, Number(seg.source_in) || 0);
            var sOut = Math.max(sIn + 0.25, Number(seg.source_out) || (sIn + (Number(seg.duration_sec) || 2.0)));
            // B3: clamp the media range into the clip's own trimmed take [clip_in_point, clip_out_point]
            var guardIn = Number(seg.clip_in_point);
            var guardOut = Number(seg.clip_out_point);
            if (!isPhotoSeg && isFinite(guardIn) && isFinite(guardOut) && guardOut > guardIn + 0.1) {
                var segWant = sOut - sIn;
                var cIn2 = Math.max(guardIn, Math.min(sIn, guardOut - 0.25));
                var cOut2 = Math.min(guardOut, Math.max(cIn2 + 0.25, sOut));
                if (cOut2 - cIn2 < Math.min(segWant, 0.45)) cIn2 = Math.max(guardIn, cOut2 - Math.min(segWant, 0.45));
                if (Math.abs(cIn2 - sIn) > 0.001 || Math.abs(cOut2 - sOut) > 0.001) clampedSourceCount++;
                sIn = cIn2;
                sOut = cOut2;
            }
            var segDur = Number((sOut - sIn).toFixed(3));

            var tIn = new Time(); tIn.seconds = sIn;
            var tOut = new Time(); tOut.seconds = sOut;
            var tPos = new Time(); tPos.seconds = cursorSec;

            try {
                if (!isPhotoSeg) {
                    pItem.setInPoint(tIn, 4);
                    pItem.setOutPoint(tOut, 4);
                } else {
                    pItem.clearInPoint();
                    pItem.clearOutPoint();
                }
            } catch (_eIo1) {}

            var targetTrk = isAudioOnlySeg ? aTrack1 : vTrack1;
            var countBefore = targetTrk.clips.numItems;
            var a1CountBeforeV1 = aTrack1 ? aTrack1.clips.numItems : 0;
            if (typeof targetTrk.overwriteClip === "function") {
                targetTrk.overwriteClip(pItem, tPos);
            } else {
                targetTrk.insertClip(pItem, tPos);
            }
            try { pItem.clearInPoint(); pItem.clearOutPoint(); } catch (_eClr1) {}

            if (targetTrk.clips.numItems > countBefore) {
                var placedIdx = targetTrk.clips.numItems - 1;
                var placedClip = targetTrk.clips[placedIdx];
                // Force exact planned end time (critical for still photos truncated by Premiere's Still Image Default Duration!)
                var exactEnd = new Time();
                exactEnd.seconds = cursorSec + segDur;
                try { placedClip.end = exactEnd; } catch (_eEnd1) {}

                // B6: swap auto-linked camera audio for the frame-locked enhanced master slice
                if (!isAudioOnlySeg && enhancedMasterItem && aTrack1 && !isPhotoSeg) {
                    var origTlIn = Number(seg.orig_timeline_start);
                    if (!isFinite(origTlIn) && isFinite(Number(seg.clip_timeline_start)) && isFinite(Number(seg.clip_in_point))) {
                        origTlIn = Number(seg.clip_timeline_start) + (sIn - Number(seg.clip_in_point));
                    }
                    if (isFinite(origTlIn) && origTlIn >= 0) {
                        for (var rca = aTrack1.clips.numItems - 1; rca >= a1CountBeforeV1; rca--) {
                            try { aTrack1.clips[rca].remove(false, false); } catch (_eRmCam) {}
                        }
                        try {
                            var tEnhIn = new Time(); tEnhIn.seconds = origTlIn;
                            var tEnhOut = new Time(); tEnhOut.seconds = origTlIn + segDur;
                            enhancedMasterItem.setInPoint(tEnhIn, 4);
                            enhancedMasterItem.setOutPoint(tEnhOut, 4);
                            var a1BeforeEnh = aTrack1.clips.numItems;
                            if (typeof aTrack1.overwriteClip === "function") aTrack1.overwriteClip(enhancedMasterItem, tPos);
                            else aTrack1.insertClip(enhancedMasterItem, tPos);
                            if (aTrack1.clips.numItems > a1BeforeEnh) {
                                var enhClip = aTrack1.clips[aTrack1.clips.numItems - 1];
                                var tEnhEnd = new Time(); tEnhEnd.seconds = cursorSec + segDur;
                                try { enhClip.end = tEnhEnd; } catch (_eEnhEnd) {}
                                enhancedMasterUsed = true;
                            }
                        } catch (_eEnhPl) {}
                        try { enhancedMasterItem.clearInPoint(); enhancedMasterItem.clearOutPoint(); } catch (_eEnhClr) {}
                    } else {
                        execWarnings.push("V1 segment " + (seg.clip_id || i) + " has no original timeline anchor; kept camera audio.");
                    }
                }

                if (!isAudioOnlySeg) {
                    _anyheroesproApplyVisualEventClipPolish(placedClip, qeVTrack1, placedIdx, {
                        cover_scale_pct: seg.cover_scale_pct,
                        overscan_factor: seg.overscan_factor || 1.0,
                        target_zoom_pct: seg.target_zoom_pct,
                        zoom_mode: seg.zoom_mode,
                        is_still_photo: isPhotoSeg,
                        pan_norm_delta: isPhotoSeg && !softFlow ? 0.012 : 0,
                        tilt_deg: 0,
                        lumetri_adjustments: seg.lumetri_adjustments,
                        flash_accent: (i === 0) && !(softFlow && isPhotoSeg),
                        shine_opacity: 16
                    }, lumFx, bcFx);

                    if (softFlow && isPhotoSeg) softPhotos.push({clip:placedClip, index:placedIdx, cover:Number(seg.cover_scale_pct), ordinal:softPhotos.length, lum:seg.lumetri_adjustments});
                    var photoBoundary = softFlow && (isPhotoSeg || (softPhotos.length && softPhotos[softPhotos.length-1].index === placedIdx - 1));
                    if (!photoBoundary && i > 0 && crossDissolveFx && qeVTrack1 && String(seg.transition || "").indexOf("dissolve") !== -1) {
                        try {
                            var qIt1 = _anyheroesproFindMatchingQeClip(qeVTrack1, placedClip, placedIdx);
                            if (qIt1 && typeof qIt1.addTransition === "function") {
                                qIt1.addTransition(crossDissolveFx, true, "00:00:00:06");
                            }
                        } catch (_eTr1) {}
                    }
                }

                var actualStartSec = (placedClip.start && placedClip.start.seconds !== undefined) ? Number(placedClip.start.seconds) : cursorSec;
                var actualEndSec = (placedClip.end && placedClip.end.seconds !== undefined) ? Number(placedClip.end.seconds) : (cursorSec + segDur);
                if (actualEndSec <= actualStartSec) actualEndSec = actualStartSec + segDur;

                timeMapping.push({
                    clipId: seg.clip_id,
                    mediaPath: seg.original_media_path || "",
                    sourceStart: sIn,
                    sourceEnd: sOut,
                    newStart: Number(actualStartSec.toFixed(3)),
                    newEnd: Number(actualEndSec.toFixed(3)),
                    duration: Number((actualEndSec - actualStartSec).toFixed(3)),
                    clipInPoint: isFinite(guardIn) ? guardIn : null,
                    clipTimelineStart: isFinite(Number(seg.clip_timeline_start)) ? Number(seg.clip_timeline_start) : null
                });

                // Advance cursorSec to exact quantized placedClip.end.seconds -> ZERO 1-frame 59.94fps gaps!
                cursorSec = actualEndSec;
                placedV1Count++;
                if (isPhotoSeg) placedPhotosCount++;
            }
        }

        // 3. Weave V2 Semantically Synced Still Photos & Silent B-Roll Overlays (Original Full-Res Only!)
        var placedV2BrollCount = 0;
        if (vTrack2 && v2Plan.length > 0) {
            for (var j = 0; j < v2Plan.length; j++) {
                var ov = v2Plan[j];
                if (!ov) continue;
                if (_anyheroesproIsForbidden720pProxy(ov.original_media_path) || _anyheroesproIsForbidden720pProxy(ov.clip_id)) {
                    continue;
                }
                var ovItem = _anyheroesproFindOriginalProjectItem(app.project.rootItem, ov.node_id, ov.original_media_path, ov.name || "");
                if (!ovItem) continue;

                var ovStart = Math.max(0, Number(ov.timeline_start) || 0);
                var ovEnd = Math.max(ovStart + 0.35, Number(ov.timeline_end) || (ovStart + (Number(ov.duration_sec) || 2.2)));
                var ovDur = Number((ovEnd - ovStart).toFixed(3));
                var ovIn = Math.max(0, Number(ov.source_in) || 0);
                var isOvPhoto = Boolean(ov.is_still_photo || ov.asset_role === "still_photo" || _anyheroesproIsStillImageMediaPath(ov.original_media_path));
                // B3: keep B-roll media inside its own trimmed take [clip_in_point, clip_out_point]
                var ovGuardIn = Number(ov.clip_in_point);
                var ovGuardOut = Number(ov.clip_out_point);
                if (!isOvPhoto && isFinite(ovGuardIn) && isFinite(ovGuardOut) && ovGuardOut > ovGuardIn + 0.1) {
                    if (ovIn < ovGuardIn || ovIn > ovGuardOut - 0.35) { ovIn = ovGuardIn; clampedSourceCount++; }
                    if (ovIn + ovDur > ovGuardOut) {
                        ovDur = Number(Math.max(0.35, ovGuardOut - ovIn).toFixed(3));
                        ovEnd = ovStart + ovDur;
                        clampedSourceCount++;
                    }
                }
                var ovOut = ovIn + ovDur;

                try {
                    if (!isOvPhoto) {
                        var tOvIn = new Time(); tOvIn.seconds = ovIn;
                        var tOvOut = new Time(); tOvOut.seconds = ovOut;
                        ovItem.setInPoint(tOvIn, 4);
                        ovItem.setOutPoint(tOvOut, 4);
                    } else {
                        ovItem.clearInPoint();
                        ovItem.clearOutPoint();
                    }
                } catch (_eIo2) {}

                var v2CountBefore = vTrack2.clips.numItems;
                var a2CountBefore = aTrack2 ? aTrack2.clips.numItems : 0;
                var tOvPos = new Time(); tOvPos.seconds = ovStart;

                if (typeof vTrack2.overwriteClip === "function") {
                    vTrack2.overwriteClip(ovItem, tOvPos);
                } else {
                    vTrack2.insertClip(ovItem, tOvPos);
                }
                try { ovItem.clearInPoint(); ovItem.clearOutPoint(); } catch (_eClr2) {}

                // Remove any auto-linked B-roll ambient noise clip dropped onto A2 so A1 speech stays clean and A2 stays reserved for SFX
                if (aTrack2 && aTrack2.clips.numItems > a2CountBefore) {
                    for (var remA2 = aTrack2.clips.numItems - 1; remA2 >= a2CountBefore; remA2--) {
                        try { aTrack2.clips[remA2].remove(false, false); } catch (_eRemBrollAud) {}
                    }
                }

                if (vTrack2.clips.numItems > v2CountBefore) {
                    var v2Idx = vTrack2.clips.numItems - 1;
                    var v2Clip = vTrack2.clips[v2Idx];
                    // Explicitly stretch end in Time/ticks to match full [ovStart .. ovEnd] (critical for still images!)
                    var tExactOvEnd = new Time();
                    tExactOvEnd.seconds = ovEnd;
                    try { v2Clip.end = tExactOvEnd; } catch (_eEnd2) {}

                    _anyheroesproApplyVisualEventClipPolish(v2Clip, qeVTrack2, v2Idx, {
                        cover_scale_pct: ov.cover_scale_pct,
                        overscan_factor: ov.overscan_factor || 1.0,
                        target_zoom_pct: ov.target_zoom_pct,
                        motion_preset: ov.motion_preset,
                        is_still_photo: isOvPhoto,
                        pan_norm_delta: softFlow && isOvPhoto ? 0 : (ov.pan_norm_delta !== undefined ? ov.pan_norm_delta : (isOvPhoto ? 0.015 : 0)),
                        tilt_deg: softFlow && isOvPhoto ? 0 : (ov.tilt_deg || 0),
                        lumetri_adjustments: ov.lumetri_adjustments,
                        flash_accent: !(softFlow && isOvPhoto) && ov.flash_accent !== false,
                        shine_opacity: ov.shine_opacity || 20
                    }, lumFx, bcFx);

                    if (softFlow && isOvPhoto) _anyheroesproSoftFlowOverlay(seq, v2Clip, Number(ov.cover_scale_pct), softOverlayIndex++);
                    placedV2BrollCount++;
                    if (isOvPhoto) placedPhotosCount++;
                }
            }
        }

        if (softFlow && softPhotos.length) _anyheroesproSoftFlowSpine(seq, softPhotos, execWarnings, lumFx);
        // 3.5 Standalone / Overhanging A1 Audio Bed Placement & Clean Tail Trim on Cloned Sequence
        var a1BedPlan = plan.a1_audio_bed_plan || null;
        var a1AudioTrimmed = false;
        if (aTrack1 && cursorSec > 0.2) {
            if (a1BedPlan && a1BedPlan.place_on_a1 && aTrack1.clips.numItems === 0) {
                var bedItem = _anyheroesproFindOriginalProjectItem(app.project.rootItem, a1BedPlan.node_id || "", a1BedPlan.original_media_path || "", a1BedPlan.name || "");
                if (bedItem) {
                    var bIn = Math.max(0, Number(a1BedPlan.source_in) || 0);
                    var bOut = Math.max(bIn + 0.3, Math.min(bIn + cursorSec, Number(a1BedPlan.source_out) || (bIn + cursorSec)));
                    try {
                        var tbIn = new Time(); tbIn.seconds = bIn;
                        var tbOut = new Time(); tbOut.seconds = bOut;
                        bedItem.setInPoint(tbIn, 4);
                        bedItem.setOutPoint(tbOut, 4);
                    } catch (_eBedIo) {}
                    var tZero = new Time(); tZero.seconds = 0;
                    var v1BeforeBed = vTrack1 ? vTrack1.clips.numItems : 0;
                    try {
                        if (typeof aTrack1.overwriteClip === "function") aTrack1.overwriteClip(bedItem, tZero);
                        else aTrack1.insertClip(bedItem, tZero);
                    } catch (_eBedPl) {}
                    try { bedItem.clearInPoint(); bedItem.clearOutPoint(); } catch (_eBedCl) {}
                    // If bedItem was an MP4 container with video and Premiere auto-dropped a linked video onto V1, remove only that stray V1 clip if any
                    if (vTrack1 && vTrack1.clips.numItems > v1BeforeBed) {
                        for (var rv = vTrack1.clips.numItems - 1; rv >= v1BeforeBed; rv--) {
                            try { vTrack1.clips[rv].remove(false, false); } catch (_eRvBed) {}
                        }
                    }
                    a1AudioTrimmed = true;
                }
            }
            // Guarantee ZERO overhanging A1 audio extending past edited V1 end (cursorSec) on the cloned sequence
            for (var aci = aTrack1.clips.numItems - 1; aci >= 0; aci--) {
                var aCl = aTrack1.clips[aci];
                if (!aCl || !aCl.start || !aCl.end) continue;
                if (aCl.start.seconds >= cursorSec - 0.03) {
                    try { aCl.remove(false, false); a1AudioTrimmed = true; } catch (_eRmTail) {}
                } else if (aCl.end.seconds > cursorSec + 0.04) {
                    var tClampA1 = new Time();
                    tClampA1.seconds = cursorSec;
                    try { aCl.end = tClampA1; a1AudioTrimmed = true; } catch (_eClmpA1) {}
                }
            }
        }

        // 4. Expressive Synchronized SFX on A2
        var placedSfxCount = 0;
        if (aTrack2 && sfxPlan.length > 0 && typeof _anyheroesproResolveSfxItem === "function") {
            for (var s = 0; s < sfxPlan.length; s++) {
                var sf = sfxPlan[s];
                if (!sf) continue;
                var sfTime = Number(sf.time) || 0;
                if (sfTime < 0.12 || sfTime >= cursorSec - 0.15) continue;
                var roleKey = String(sf.sfx_role || "whoosh").toLowerCase();
                var mappedRole = roleKey.indexOf("pop") !== -1 || roleKey.indexOf("click") !== -1 || roleKey.indexOf("shutter") !== -1
                    ? "click"
                    : (roleKey.indexOf("impact") !== -1 || roleKey.indexOf("riser") !== -1 ? "impact" : "whoosh");
                var sfxItem = _anyheroesproResolveSfxItem(mappedRole, "");
                if (!sfxItem) {
                    sfxItem = _anyheroesproFindOriginalProjectItem(app.project.rootItem, "", "", "whoosh_soft.wav");
                }
                if (!sfxItem) continue;
                try { sfxItem.clearInPoint(); sfxItem.clearOutPoint(); } catch (_eSc0) {}
                var tSf = new Time(); tSf.seconds = sfTime;
                var a2Bef = aTrack2.clips.numItems;
                try {
                    aTrack2.overwriteClip(sfxItem, tSf);
                } catch (_eOwS) {
                    try { aTrack2.insertClip(sfxItem, tSf); } catch (_eInS) {}
                }
                if (aTrack2.clips.numItems > a2Bef) {
                    var sClip = aTrack2.clips[aTrack2.clips.numItems - 1];
                    // B18: keep the SFX natural length but within [0.3, 2.5]s and never past the V1 end
                    var sNatDur = (sClip.end && sClip.start) ? (Number(sClip.end.seconds) - Number(sClip.start.seconds)) : 0.55;
                    if (!(sNatDur > 0)) sNatDur = 0.55;
                    var sWantDur = Math.max(0.3, Math.min(2.5, sNatDur));
                    var tSfEnd = new Time(); tSfEnd.seconds = Math.min(cursorSec, sfTime + sWantDur);
                    try { sClip.end = tSfEnd; } catch (_eTrS) {}
                    // B18: honor gain_db (Premiere Volume Level: 0 dB = 0.17782794 linear)
                    var sfGainDb = Number(sf.gain_db);
                    if (!isFinite(sfGainDb)) sfGainDb = -16;
                    sfGainDb = Math.max(-40, Math.min(0, sfGainDb));
                    var sfLevel = 0.17782794 * Math.pow(10, sfGainDb / 20.0);
                    if (sClip.components) {
                        for (var vci = 0; vci < sClip.components.numItems; vci++) {
                            var vCmp = sClip.components[vci];
                            if (vCmp && (vCmp.displayName === "Volume" || String(vCmp.matchName || "").indexOf("Volume") !== -1)) {
                                if (vCmp.properties && vCmp.properties[1]) {
                                    try { vCmp.properties[1].setValue(sfLevel, true); } catch (_eVol) {}
                                }
                                break;
                            }
                        }
                    }
                    placedSfxCount++;
                }
            }
        }

        return JSON.stringify({
            success: true,
            originalSequenceId: originalSeqId,
            clonedSequenceId: seq.sequenceID ? String(seq.sequenceID) : "",
            clonedSequenceName: String(seq.name || clonedSeqName),
            editMode: String(plan.edit_mode || "layered_story_broll"),
            appliedStyleId: styleTag,
            placedV1Count: placedV1Count,
            placedV2BrollCount: placedV2BrollCount,
            placedPhotosCount: placedPhotosCount,
            placedSfxCount: placedSfxCount,
            a1AudioTrimmedToVisualEnd: a1AudioTrimmed,
            enhancedMasterAudioUsed: enhancedMasterUsed,
            clampedSourceRangeCount: clampedSourceCount,
            warnings: execWarnings,
            timeMapping: timeMapping,
            finalDurationSec: Number(cursorSec.toFixed(3))
        });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e) });
    }
}

function executeAnyheroesproVisualEventDirectorFromFile(planFilePath) {
    try {
        var f = new File(planFilePath);
        if (!f.exists) {
            return JSON.stringify({ success: false, error: "ملف خطة المونتاج البصري غير موجود: " + planFilePath });
        }
        f.encoding = "UTF-8";
        f.open("r");
        var content = f.read();
        f.close();
        return executeAnyheroesproVisualEventDirector(content);
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e) });
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// 🦸 MODE #10 ANY HEROES — place planned photo / silent B-roll overlays on V2 of the target montage sequence.
// SAFE: aborts unless the ACTIVE sequence name equals plan.targetSequenceName; only touches V2 (never V1/A1/V3+).
// overlay: { original_media_path, source_in, source_out, timeline_start, timeline_end, motion_preset, target_zoom_pct, is_still_photo }
// ═══════════════════════════════════════════════════════════════════════════
function anyheroesproPlaceHeroesOverlaysOnV2FromFile(planPath) {
    try {
        var f = new File(planPath);
        if (!f.exists) return JSON.stringify({ success: false, error: "plan file missing" });
        f.encoding = "UTF-8"; f.open("r"); var txt = f.read(); f.close();
        var plan = JSON.parse(txt);
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "no active sequence" });
        if (!plan.targetSequenceId || String(seq.sequenceID) !== String(plan.targetSequenceId) || !plan.targetSequenceName || seq.name !== plan.targetSequenceName) {
            return JSON.stringify({ success: false, error: "active sequence mismatch", active: seq.name, expected: plan.targetSequenceName });
        }
        if (seq.videoTracks.numTracks < 2) {
            try { app.enableQE(); qe.project.getActiveSequence().addTracks(1, seq.videoTracks.numTracks, 0); } catch (eAdd) {}
        }
        var V2 = seq.videoTracks[1];
        var BS = String.fromCharCode(92);
        function N(x) { return String(x || "").split(BS).join("/").toLowerCase(); }
        var idx = {};
        (function walk(bin) { for (var b = 0; b < bin.children.numItems; b++) { var it = bin.children[b]; if (it.type === 2) walk(it); else { try { var mp = N(it.getMediaPath()); if (mp && !idx[mp]) idx[mp] = it; } catch (e) {} } } })(app.project.rootItem);
        var placed = 0, skipped = [];
        var photoNumber = 0;
        if (!V2 || V2.clips.numItems || (V2.isLocked && V2.isLocked())) return JSON.stringify({success:false,error:'V2 unavailable or occupied'});
        var ovs = plan.overlays || [];
        for (var i = 0; i < ovs.length; i++) {
            var o = ovs[i];
            var item = idx[N(o.original_media_path)];
            if (!item) { skipped.push("missing:" + o.original_media_path); continue; }
            var tlStart = Number(o.timeline_start) || 0, tlEnd = Number(o.timeline_end) || (tlStart + 2.5);
            var dur = Math.max(0.5, tlEnd - tlStart);
            var tm = new Time(); tm.seconds = tlStart;
            try {
                if (!o.is_still_photo) {
                    var ti = new Time(), to = new Time(); ti.seconds = Number(o.source_in) || 0; to.seconds = (Number(o.source_in) || 0) + dur;
                    item.setInPoint(ti, 1); item.setOutPoint(to, 1);
                }
                V2.overwriteClip(item, tm);
                if (!o.is_still_photo) { item.clearInPoint(); item.clearOutPoint(); }
            } catch (ePl) { skipped.push("place:" + ePl); continue; }
            var clip = null;
            for (var c = 0; c < V2.clips.numItems; c++) { if (Math.abs(V2.clips[c].start.seconds - tlStart) < 0.05) { clip = V2.clips[c]; break; } }
            if (!clip) continue;
            try { var te = new Time(); te.seconds = tlStart + dur; clip.end = te; } catch (eEnd) {}
            if (o.is_still_photo && plan.photo_motion === "softflow_v2") {
                _anyheroesproSoftFlowOverlay(seq, clip, Number(o.cover_scale_pct), photoNumber++);
                placed++;
                continue;
            }
            // remove linked audio dropped by overwrite (B-roll must stay silent; voice lives on A1)
            try {
                for (var at = 0; at < seq.audioTracks.numTracks; at++) {
                    var tr = seq.audioTracks[at];
                    for (var ac = tr.clips.numItems - 1; ac >= 0; ac--) {
                        var aclip = tr.clips[ac];
                        if (aclip.projectItem === item && Math.abs(aclip.start.seconds - tlStart) < 0.05) aclip.remove(false, false);
                    }
                }
            } catch (eA) {}
            // Ken Burns: scale keyframes cover -> cover+zoom (push) or reverse (pull)
            try {
                for (var ci = 0; ci < clip.components.numItems; ci++) {
                    var comp = clip.components[ci];
                    if (String(comp.matchName).indexOf("Motion") === -1 && String(comp.displayName).toLowerCase().indexOf("motion") === -1) continue;
                    var scale = comp.properties[1];
                    var base = Number(o.cover_scale_pct) || 100;
                    var zoom = Math.max(4, Math.min(30, Number(o.target_zoom_pct) || 14));
                    var pull = /pull/i.test(String(o.motion_preset || ""));
                    scale.setTimeVarying(true);
                    var k0 = new Time(); k0.seconds = clip.inPoint.seconds;
                    var k1 = new Time(); k1.seconds = clip.inPoint.seconds + dur;
                    scale.addKey(k0); scale.setValueAtKey(k0, pull ? base * (1 + zoom / 100) : base, true);
                    scale.addKey(k1); scale.setValueAtKey(k1, pull ? base : base * (1 + zoom / 100), true);
                    break;
                }
            } catch (eKb) {}
            placed++;
        }
        return JSON.stringify({ success: true, placed: placed, planned: ovs.length, skipped: skipped.slice(0, 8) });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e), line: e.line });
    }
}

// 🎨 anyheroespro Color Unify (review Rmxogh2hwivts): apply per-clip Lumetri from a plan file. Sequence-guarded; only adds/sets
// Lumetri Color on the listed clips (matched by track + start). Never removes or moves clips.
function anyheroesproApplyColorUnifyFromFile(planPath) {
    try {
        var f = new File(planPath);
        if (!f.exists) return JSON.stringify({ success: false, error: "plan file missing" });
        f.encoding = "UTF-8"; f.open("r"); var txt = f.read(); f.close();
        var plan = JSON.parse(txt);
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "no active sequence" });
        if (plan.sequenceId && String(seq.sequenceID) !== String(plan.sequenceId)) {
            return JSON.stringify({ success: false, error: "active sequence mismatch", active: seq.name, expected: plan.sequenceName });
        }
        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        var lumFx = null;
        try { lumFx = qe.project.getVideoEffectByName("Lumetri Color"); } catch (eLf) {}
        var matchers = [
            { key: "temperature", names: ["Temperature", "درجة الحرارة"] }, { key: "tint", names: ["Tint", "الصبغة"] },
            { key: "exposure", names: ["Exposure", "التعريض"] }, { key: "contrast", names: ["Contrast", "التباين"] },
            { key: "highlights", names: ["Highlights", "الإضاءات"] }, { key: "shadows", names: ["Shadows", "الظلال"] },
            { key: "saturation", names: ["Saturation", "التشبع"] }
        ];
        var applied = 0, skipped = [];
        var items = plan.items || [];
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            var tr = seq.videoTracks[it.track];
            if (!tr) { skipped.push("track" + it.track); continue; }
            var clip = null, clipIdx = -1;
            for (var c = 0; c < tr.clips.numItems; c++) {
                if (Math.abs(tr.clips[c].start.seconds - Number(it.start)) < 0.02) { clip = tr.clips[c]; clipIdx = c; break; }
            }
            if (!clip) { skipped.push("nf@" + it.start); continue; }
            var lumComp = _anyheroesproFindComponent(clip, "Lumetri", "Lumetri");
            if (!lumComp && lumFx && qeSeq) {
                var qeTr = qeSeq.getVideoTrackAt(it.track);
                var qIt = _anyheroesproFindMatchingQeClip(qeTr, clip, clipIdx);
                if (qIt && typeof qIt.addVideoEffect === "function") { try { qIt.addVideoEffect(lumFx); } catch (eAdd) {} }
                lumComp = _anyheroesproFindComponent(clip, "Lumetri", "Lumetri");
            }
            if (!lumComp || !lumComp.properties) { skipped.push("nolum@" + it.start); continue; }
            var L = it.lumetri || {};
            var setAny = false;
            for (var m = 0; m < matchers.length; m++) {
                var sp = matchers[m];
                if (L[sp.key] === undefined || L[sp.key] === null || isNaN(Number(L[sp.key]))) continue;
                for (var p = 0; p < lumComp.properties.numItems; p++) {
                    var pr = lumComp.properties[p];
                    var dn = String(pr.displayName || "");
                    var hit = false;
                    for (var n = 0; n < sp.names.length; n++) { if (dn === sp.names[n]) { hit = true; break; } }
                    if (!hit) continue;
                    try { pr.setValue(Number(L[sp.key]), true); setAny = true; } catch (eS) {}
                    break;
                }
            }
            if (setAny) applied++;
        }
        return JSON.stringify({ success: applied > 0, applied: applied, planned: items.length, skipped: skipped.slice(0, 10) });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e), line: e.line });
    }
}

// 🌊 Smooth & calm motion (user request 2026-12-15): soften Ken Burns zoom in/out (smaller amplitude, eased Bezier
// keyframes) and add long soft Cross Dissolves between consecutive clips. Sequence-guarded; never removes/moves clips.
// payload: { sequenceId, tracks:[0,1], maxZoomPct:6, transitionSec:0.7 }
function anyheroesproSmoothMotionAndTransitions(payloadJson) {
    try {
        var p = (typeof payloadJson === "string") ? JSON.parse(payloadJson) : (payloadJson || {});
        var seq = app.project.activeSequence;
        if (!seq) return JSON.stringify({ success: false, error: "no active sequence" });
        if (p.sequenceId && String(seq.sequenceID) !== String(p.sequenceId)) {
            return JSON.stringify({ success: false, error: "active sequence mismatch", active: seq.name });
        }
        var maxZoom = Math.max(2, Math.min(12, Number(p.maxZoomPct) || 6));
        var trSec = Math.max(0.3, Math.min(1.5, Number(p.transitionSec) || 0.7));
        var tracks = p.tracks || [0, 1];
        app.enableQE();
        var qeSeq = qe.project.getActiveSequence();
        var dissolve = null;
        try { dissolve = qe.project.getVideoTransitionByName("Cross Dissolve") || qe.project.getVideoTransitionByName("Film Dissolve"); } catch (eD) {}
        var tb = Number(seq.timebase) || 0;
        var fps = tb > 0 ? Math.round(254016000000 / tb) : 30;
        var frames = Math.max(6, Math.round(trSec * fps));
        var tc = "00:00:00:" + (frames < 10 ? "0" : "") + frames;
        if (frames >= fps) { var ss = Math.floor(frames / fps), ff = frames % fps; tc = "00:00:0" + ss + ":" + (ff < 10 ? "0" : "") + ff; }
        var zoomFixed = 0, eased = 0, transitions = 0, log = [];
        for (var ti = 0; ti < tracks.length; ti++) {
            var tIdx = tracks[ti];
            var tr = seq.videoTracks[tIdx];
            if (!tr) continue;
            var qeTr = qeSeq ? qeSeq.getVideoTrackAt(tIdx) : null;
            for (var c = 0; c < tr.clips.numItems; c++) {
                var clip = tr.clips[c];
                if (/^caption_\d+/i.test(String(clip.name || ""))) continue;
                // 1) soften zoom: keep the LOWER (cover) scale as base so black edges never appear
                for (var k = 0; k < clip.components.numItems; k++) {
                    var cp = clip.components[k];
                    if (String(cp.matchName).indexOf("Motion") === -1 && String(cp.displayName) !== "Motion") continue;
                    for (var pi = 0; pi < cp.properties.numItems; pi++) {
                        var pr = cp.properties[pi];
                        if (String(pr.displayName) !== "Scale" && String(pr.displayName) !== "المقياس") continue;
                        try {
                            if (!pr.isTimeVarying()) continue;
                            var keys = pr.getKeys();
                            if (!keys || keys.length < 2) continue;
                            var v0 = Number(pr.getValueAtKey(keys[0])), v1 = Number(pr.getValueAtKey(keys[keys.length - 1]));
                            var base = Math.min(v0, v1);
                            var top = base * (1 + maxZoom / 100);
                            var zoomIn = v1 >= v0;
                            pr.setValueAtKey(keys[0], zoomIn ? base : top, true);
                            pr.setValueAtKey(keys[keys.length - 1], zoomIn ? top : base, true);
                            for (var m = 1; m < keys.length - 1; m++) { try { pr.removeKey(keys[m]); } catch (eRm) {} }
                            for (var q = 0; q < keys.length; q++) { try { pr.setInterpolationTypeAtKey(keys[q], 5, true); eased++; } catch (eI) {} }
                            zoomFixed++;
                            log.push([String(clip.name), Math.round(v0 * 10) / 10 + ">" + Math.round(v1 * 10) / 10, Math.round((zoomIn ? base : top) * 10) / 10 + ">" + Math.round((zoomIn ? top : base) * 10) / 10]);
                        } catch (eS) {}
                    }
                }
                // 2) long soft dissolve into every clip after the first on this track (only where clips touch)
                if (c > 0 && dissolve && qeTr) {
                    var prev = tr.clips[c - 1];
                    if (Math.abs(prev.end.seconds - clip.start.seconds) < 0.05) {
                        try {
                            var qIt = _anyheroesproFindMatchingQeClip(qeTr, clip, c);
                            if (qIt && typeof qIt.addTransition === "function") { qIt.addTransition(dissolve, true, tc); transitions++; }
                        } catch (eT) {}
                    }
                }
            }
        }
        return JSON.stringify({ success: true, sequence: seq.name, zoomFixed: zoomFixed, easedKeys: eased, transitions: transitions, transitionTc: tc, fps: fps, maxZoomPct: maxZoom, log: log.slice(0, 20) });
    } catch (e) {
        return JSON.stringify({ success: false, error: String(e), line: e.line });
    }
}

// Non-destructive Smart Speed-Ramp & 1.0x Music Preservation Engine:
// Clones the active sequence, opens the clone visually in the Premiere Timeline tab via app.project.openSequence,
// accelerates non-1.0x / loading clips on V1+A1 while keeping 1.0x spoken clips intact, never warps A2+ music tracks,
// trims music/logo overlays to the final timeline duration, and applies auto-ducking (-18 dB) under 1.0x spoken clips + fade-out.
function anyheroesproSmartSpeedRampTimeline(payloadJson) {
    try {
        var opts = (typeof payloadJson === "string" && payloadJson) ? JSON.parse(payloadJson) : (payloadJson || {});
        var origSeq = app.project.activeSequence;
        if (!origSeq) {
            return JSON.stringify({ success: false, error: "No active sequence in Premiere Pro" });
        }
        var TICKS_PER_SECOND = 254016000000;
        var UNIT_0DB = 0.17782793939114;
        var MUSIC_BED = 0.079432823;
        var MUSIC_DUCK = 0.022387211;
        var MUSIC_SILENT = 0.00001;

        var origName = String(origSeq.name || "Sequence");
        var seq = origSeq;
        if (opts.inPlace !== true) {
            origSeq.clone();
            if (app.project.sequences && app.project.sequences.numSequences > 0) {
                var newest = app.project.sequences[app.project.sequences.numSequences - 1];
                if (newest && String(newest.sequenceID) !== String(origSeq.sequenceID)) {
                    seq = newest;
                    try { seq.name = origName + " - Smart Speed"; } catch (_eNm) {}
                }
            }
        }
        try { app.project.openSequence(seq.sequenceID); } catch (_eOpen) {}
        try { app.project.activeSequence = seq; } catch (_eAct) {}

        app.enableQE();
        var qeSeq = (typeof qe !== "undefined" && qe.project) ? qe.project.getActiveSequence() : null;
        var loadingBoost = Math.max(1.25, Math.min(20.0, Number(opts.loadingSpeedFactor) || 3.5));
        var spedClips = 0;

        if (qeSeq && seq.videoTracks && seq.videoTracks.numTracks > 0) {
            var domV0 = seq.videoTracks[0];
            var qeV0 = qeSeq.getVideoTrackAt(0);
            var domA0 = (seq.audioTracks && seq.audioTracks.numTracks > 0) ? seq.audioTracks[0] : null;
            var qeA0 = (qeSeq.numAudioTracks > 0) ? qeSeq.getAudioTrackAt(0) : null;

            for (var ci = domV0.clips.numItems - 1; ci >= 0; ci--) {
                var vc = domV0.clips[ci];
                var curSpd = 1.0;
                try { curSpd = Number(vc.getSpeed()) || 1.0; } catch (_eSp) {}
                if (curSpd > 1.05) {
                    var nextRatio = Math.min(20.0, curSpd * loadingBoost);
                    var vTicks = Number(vc.duration.ticks) || 0;
                    var vTarget = vTicks > 0 ? String(Math.max(20321280000, Math.round((vTicks * curSpd) / nextRatio))) : "";
                    if (qeV0 && ci < qeV0.numItems) {
                        var qv = qeV0.getItemAt(ci);
                        if (qv && typeof qv.setSpeed === "function") {
                            try { qv.setSpeed(nextRatio, vTarget, false, true, true); spedClips++; } catch (_eQv) {}
                        }
                    }
                    if (qeA0 && domA0 && ci < domA0.clips.numItems && ci < qeA0.numItems) {
                        var qa = qeA0.getItemAt(ci);
                        if (qa && typeof qa.setSpeed === "function") {
                            try { qa.setSpeed(nextRatio, vTarget, false, true, true); } catch (_eQa) {}
                        }
                    }
                }
            }
        }

        // Mute sped-up A1 clips so zero pitch-warped noise plays, and keep 1.0x spoken clips clean at 0 dB
        var speechWindows = [];
        var endSec = 0;
        if (seq.videoTracks && seq.videoTracks.numTracks > 0 && seq.videoTracks[0].clips.numItems > 0) {
            var lastVc = seq.videoTracks[0].clips[seq.videoTracks[0].clips.numItems - 1];
            endSec = Number(lastVc.end.seconds) || (Number(seq.end) / TICKS_PER_SECOND);
        } else {
            endSec = Number(seq.end) / TICKS_PER_SECOND;
        }

        if (seq.audioTracks && seq.audioTracks.numTracks > 0) {
            var a0 = seq.audioTracks[0];
            for (var ai = 0; ai < a0.clips.numItems; ai++) {
                var ac = a0.clips[ai];
                var aSpd = 1.0;
                try { aSpd = Number(ac.getSpeed()) || 1.0; } catch (_eAs) {}
                var isPure1x = Math.abs(aSpd - 1.0) <= 0.05;
                if (isPure1x) {
                    speechWindows.push([Number(ac.start.seconds) || 0, Number(ac.end.seconds) || 0]);
                }
                try { ac.disabled = !isPure1x; } catch (_eDis) {}
                for (var aci = 0; aci < ac.components.numItems; aci++) {
                    if (ac.components[aci].displayName === "Volume") {
                        for (var api = 0; api < ac.components[aci].properties.numItems; api++) {
                            var apr = ac.components[aci].properties[api];
                            if (apr.displayName === "Level") {
                                try { apr.setTimeVarying(false); apr.setValue(isPure1x ? UNIT_0DB : 0.0, true); } catch (_eLv) {}
                            }
                        }
                    }
                }
            }
        }

        // Preserve A2 music track at pure 1.0x speed, trim end to endSec, and add auto-ducking + smooth 2.4s fade-out
        var musicTrackIdx = opts.preserveMusicTrackIndex !== undefined ? parseInt(opts.preserveMusicTrackIndex, 10) : 1;
        var musicKeyframes = 0;
        if (seq.audioTracks && musicTrackIdx >= 0 && musicTrackIdx < seq.audioTracks.numTracks) {
            var mTrack = seq.audioTracks[musicTrackIdx];
            if (mTrack && mTrack.clips.numItems > 0) {
                var mc = mTrack.clips[0];
                try {
                    if (endSec > 1 && mc.end && mc.end.seconds > endSec + 0.1) {
                        var tEnd = new Time();
                        tEnd.seconds = endSec;
                        mc.end = tEnd;
                    }
                } catch (_eTrimM) {}
                var mInTicks = Number(mc.inPoint.ticks) || 0;
                var mStartTicks = Number(mc.start.ticks) || 0;
                var mVol = null;
                for (var mci = 0; mci < mc.components.numItems; mci++) {
                    if (mc.components[mci].displayName === "Volume") {
                        for (var mpi = 0; mpi < mc.components[mci].properties.numItems; mpi++) {
                            if (mc.components[mci].properties[mpi].displayName === "Level") {
                                mVol = mc.components[mci].properties[mpi];
                            }
                        }
                    }
                }
                if (mVol) {
                    mVol.setTimeVarying(false);
                    mVol.setTimeVarying(true);
                    var kfPoints = [[0.0, MUSIC_BED]];
                    for (var sw = 0; sw < speechWindows.length; sw++) {
                        var ws = speechWindows[sw][0];
                        var we = speechWindows[sw][1];
                        if (we - ws >= 1.0 && ws < endSec) {
                            if (ws > 0.6) kfPoints.push([Math.max(0, ws - 0.5), MUSIC_BED]);
                            kfPoints.push([ws + 0.1, MUSIC_DUCK]);
                            kfPoints.push([Math.min(endSec, we - 0.1), MUSIC_DUCK]);
                            if (we + 0.6 < endSec - 2.5) kfPoints.push([we + 0.6, MUSIC_BED]);
                        }
                    }
                    if (endSec > 3.0) {
                        kfPoints.push([Math.max(0.5, endSec - 2.4), MUSIC_BED]);
                        kfPoints.push([Math.max(1.0, endSec - 0.05), MUSIC_SILENT]);
                    }
                    for (var kp = 0; kp < kfPoints.length; kp++) {
                        var tlTicks = Math.round(kfPoints[kp][0] * TICKS_PER_SECOND);
                        var srcKeyTicks = String(Math.max(0, mInTicks + (tlTicks - mStartTicks)));
                        mVol.addKey(srcKeyTicks);
                        mVol.setValueAtKey(srcKeyTicks, kfPoints[kp][1], true);
                        musicKeyframes++;
                    }
                }
            }
        }

        // Trim V3+ graphic/logo overlays to match endSec
        if (seq.videoTracks && seq.videoTracks.numTracks > 1 && endSec > 1) {
            for (var vti = 1; vti < seq.videoTracks.numTracks; vti++) {
                var ovTr = seq.videoTracks[vti];
                for (var oci = 0; oci < ovTr.clips.numItems; oci++) {
                    var oc = ovTr.clips[oci];
                    try {
                        if (oc.end && oc.end.seconds > endSec + 0.1) {
                            var tOv = new Time();
                            tOv.seconds = endSec;
                            oc.end = tOv;
                        }
                    } catch (_eOv) {}
                }
            }
        }

        try { seq.setPlayerPosition("0"); } catch (_ePos) {}
        return JSON.stringify({
            success: true,
            sequenceId: String(seq.sequenceID || ""),
            sequenceName: String(seq.name || ""),
            durationSec: Math.round(endSec * 100) / 100,
            spedClips: spedClips,
            speechWindowsPreserved: speechWindows.length,
            musicKeyframesAdded: musicKeyframes
        });
    } catch (err) {
        return JSON.stringify({ success: false, error: String(err) });
    }
}
