// ═══════════════════════════════════════════════════════════════
// anyheroespro — Font Manager & OpenType Metadata Parser v1.0
// Extracts TrueType/OpenType metadata (PostScript name, Family, Subfamily)
// and manages permanent custom font uploads for Arabic & English.
// ═══════════════════════════════════════════════════════════════

(function(root, factory) {
    var exp = factory();
    if (typeof window !== 'undefined') {
        window.FontManager = exp;
    }
    if (typeof global !== 'undefined') {
        global.FontManager = exp;
    }
    if (typeof module === 'object' && module.exports) {
        module.exports = exp;
    }
    if (root) {
        root.FontManager = exp;
    }
}(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : this), function() {

    var STORAGE_KEY_AR = 'anyheroespro_custom_arabic_font';
    var STORAGE_KEY_EN = 'anyheroespro_custom_english_font';

    /**
     * Parses the 'name' table of a TrueType / OpenType font buffer.
     * Extracts Family Name (1), Subfamily (2), Full Name (4), and PostScript Name (6).
     * @param {ArrayBuffer|Buffer} buffer
     * @returns {Object} { familyName, styleName, fullName, postScriptName }
     */
    function parseFontNames(buffer) {
        var view = new DataView(buffer instanceof ArrayBuffer ? buffer : buffer.buffer, buffer.byteOffset, buffer.byteLength);
        
        var numTables = view.getUint16(4);
        var nameTableOffset = 0;
        var nameTableLength = 0;

        for (var i = 0; i < numTables; i++) {
            var offset = 12 + i * 16;
            var tag = String.fromCharCode(
                view.getUint8(offset),
                view.getUint8(offset + 1),
                view.getUint8(offset + 2),
                view.getUint8(offset + 3)
            );
            if (tag === 'name') {
                nameTableOffset = view.getUint32(offset + 8);
                nameTableLength = view.getUint32(offset + 12);
                break;
            }
        }

        if (!nameTableOffset) {
            return null;
        }

        var count = view.getUint16(nameTableOffset + 2);
        var stringOffset = nameTableOffset + view.getUint16(nameTableOffset + 4);

        var names = {};

        for (var n = 0; n < count; n++) {
            var recOffset = nameTableOffset + 6 + n * 12;
            var platformID = view.getUint16(recOffset);
            var encodingID = view.getUint16(recOffset + 2);
            var languageID = view.getUint16(recOffset + 4);
            var nameID = view.getUint16(recOffset + 6);
            var length = view.getUint16(recOffset + 8);
            var offsetInString = view.getUint16(recOffset + 10);

            var strPos = stringOffset + offsetInString;
            var str = '';

            // UTF-16BE (Macintosh Unicode or Windows Unicode)
            if (platformID === 0 || (platformID === 3 && (encodingID === 1 || encodingID === 10))) {
                for (var b = 0; b < length; b += 2) {
                    str += String.fromCharCode(view.getUint16(strPos + b));
                }
            } else {
                // Latin / ASCII
                for (var b = 0; b < length; b++) {
                    str += String.fromCharCode(view.getUint8(strPos + b));
                }
            }

            str = str.trim();
            if (str && !names[nameID]) {
                names[nameID] = str;
            }
        }

        return {
            familyName: names[1] || names[4] || 'CustomFont',
            styleName: names[2] || 'Regular',
            fullName: names[4] || names[1] || 'CustomFont Regular',
            postScriptName: names[6] || names[4] || names[1] || 'CustomFont'
        };
    }

    /**
     * Injects or updates a dynamic @font-face rule in the document head.
     * @param {string} fontId 'custom-arabic-font' or 'custom-english-font'
     * @param {string} fontPath Local file path or data URI
     */
    function injectFontFace(fontId, fontPath, optionalAliases) {
        var styleEl = document.getElementById('style-' + fontId);
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'style-' + fontId;
            document.head.appendChild(styleEl);
        }

        var normalizedUrl = fontPath.replace(/\\/g, '/');
        var dataUri = normalizedUrl;
        var fontBuffer = null;

        if (typeof require === 'function' && fontPath.indexOf('data:') !== 0) {
            try {
                var fs = require('fs');
                if (fs.existsSync(fontPath)) {
                    fontBuffer = fs.readFileSync(fontPath);
                    var ext = fontPath.split('.').pop().toLowerCase();
                    var mime = (ext === 'otf') ? 'font/otf' : (ext === 'woff2' ? 'font/woff2' : 'font/ttf');
                    dataUri = 'data:' + mime + ';base64,' + fontBuffer.toString('base64');
                }
            } catch (err) {
                console.warn('[FontManager DataUri warn]', err);
            }
        }

        if (dataUri.indexOf('data:') !== 0 && dataUri.indexOf('file://') !== 0) {
            dataUri = 'file:///' + dataUri;
        }

        var families = [fontId];
        if (Array.isArray(optionalAliases)) {
            optionalAliases.forEach(function (alias) {
                if (alias && families.indexOf(alias) === -1) families.push(alias);
            });
        }

        var cssRules = '';
        families.forEach(function (fam) {
            cssRules += '@font-face {\n' +
                        '    font-family: "' + fam + '";\n' +
                        '    src: url("' + dataUri + '");\n' +
                        '    font-weight: 100 900;\n' +
                        '    font-style: normal;\n' +
                        '}\n';
        });

        styleEl.textContent = cssRules;

        if (window.FontFace) {
            try {
                families.forEach(function (fam) {
                    var source = fontBuffer ? fontBuffer : 'url(' + dataUri + ')';
                    var ff = new FontFace(fam, source, { weight: '100 900', style: 'normal' });
                    ff.load().then(function (loaded) {
                        document.fonts.add(loaded);
                    }).catch(function (e) {
                        console.warn('[FontFace load warn]', fam, e);
                    });
                });
            } catch (ffErr) {
                console.warn('[FontFace error]', ffErr);
            }
        }
    }

    /**
     * Saves uploaded font file to persistent directory and stores config.
     * @param {File} file HTML File object
     * @param {string} type 'arabic' or 'english'
     * @returns {Promise<Object>} Font details { familyName, postScriptName, filePath }
     */
    async function installCustomFont(file, type) {
        return new Promise(function(resolve, reject) {
            var reader = new FileReader();
            reader.onload = function(e) {
                try {
                    var buffer = e.target.result;
                    var meta = parseFontNames(buffer) || {
                        familyName: file.name.replace(/\.[^.]+$/, ''),
                        styleName: 'Regular',
                        fullName: file.name.replace(/\.[^.]+$/, ''),
                        postScriptName: file.name.replace(/\.[^.]+$/, '').replace(/\s+/g, '-')
                    };

                    var ext = file.name.split('.').pop() || 'ttf';
                    var fileName = 'custom_' + type + '_' + Date.now() + '.' + ext;
                    
                    var targetDir = '';
                    if (typeof require === 'function') {
                        var path = require('path');
                        var fs = require('fs');
                        var os = require('os');
                        
                        // Save in extension fonts/ or AppData
                        targetDir = path.join(os.homedir(), '.anyheroespro', 'fonts');
                        if (!fs.existsSync(targetDir)) {
                            fs.mkdirSync(targetDir, { recursive: true });
                        }

                        var targetPath = path.join(targetDir, fileName);
                        fs.writeFileSync(targetPath, Buffer.from(buffer));
                        meta.filePath = targetPath;

                        // Also copy to Windows User Fonts directory if on Windows
                        try {
                            var winFontsDir = path.join(os.homedir(), 'AppData', 'Local', 'Microsoft', 'Windows', 'Fonts');
                            if (fs.existsSync(winFontsDir)) {
                                var winFontTarget = path.join(winFontsDir, file.name);
                                fs.writeFileSync(winFontTarget, Buffer.from(buffer));
                            }
                        } catch (winFontErr) {
                            console.warn('[FontManager] Windows font copy:', winFontErr.message);
                        }
                    } else {
                        meta.filePath = file.name;
                    }

                    // Store in localStorage
                    var storageKey = (type === 'arabic') ? STORAGE_KEY_AR : STORAGE_KEY_EN;
                    localStorage.setItem(storageKey, JSON.stringify(meta));

                    // Inject CSS font face with aliases
                    if (meta.filePath) {
                        var fontId = 'Anyheroespro' + (type === 'arabic' ? 'Arabic' : 'English') + 'Font';
                        var aliases = [
                            (type === 'arabic' ? 'CustomArabicFont' : 'CustomEnglishFont'),
                            meta.familyName,
                            meta.fullName,
                            meta.postScriptName
                        ];
                        injectFontFace(fontId, meta.filePath, aliases);
                    }

                    // Broadcast font update to other tabs if registered
                    if (typeof window !== 'undefined' && typeof window._onCustomFontUpdated === 'function') {
                        try { window._onCustomFontUpdated(type, meta); } catch(ex){}
                    }

                    resolve(meta);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = reject;
            reader.readAsArrayBuffer(file);
        });
    }

    /**
     * Loads currently active custom font from local storage.
     * @param {string} type 'arabic' or 'english'
     * @returns {Object|null}
     */
    function getActiveFont(type) {
        try {
            var storageKey = (type === 'arabic') ? STORAGE_KEY_AR : STORAGE_KEY_EN;
            var json = (typeof localStorage !== 'undefined' && localStorage.getItem) ? localStorage.getItem(storageKey) : null;
            if (json) return JSON.parse(json);

            // Auto-fallback: Scan disk if localStorage is empty
            if (typeof require === 'function') {
                var path = require('path');
                var fs = require('fs');
                var os = require('os');
                var targetDir = path.join(os.homedir(), '.anyheroespro', 'fonts');
                if (fs.existsSync(targetDir)) {
                    var files = fs.readdirSync(targetDir);
                    var prefix = 'custom_' + type + '_';
                    var matched = files.filter(function(f) { return f.indexOf(prefix) === 0; }).sort().reverse();
                    if (matched.length > 0) {
                        var filePath = path.join(targetDir, matched[0]);
                        var buf = fs.readFileSync(filePath);
                        var meta = parseFontNames(buf) || {
                            familyName: (type === 'arabic' ? 'GE SS Two Bold' : 'FoundrySterling-BoldCE'),
                            fullName: (type === 'arabic' ? 'GE SS Two Bold' : 'FoundrySterling-BoldCE'),
                            postScriptName: (type === 'arabic' ? 'GESSTwoBold-Bold' : 'FoundrySterling-BoldCE')
                        };
                        meta.filePath = filePath;
                        if (typeof localStorage !== 'undefined' && localStorage.setItem) {
                            localStorage.setItem(storageKey, JSON.stringify(meta));
                        }
                        return meta;
                    }
                }
            }
            return null;
        } catch (e) {
            return null;
        }
    }

    /**
     * Initializes loaded fonts on startup.
     */
    function init() {
        var arFont = getActiveFont('arabic');
        if (arFont && arFont.filePath) {
            var aliasesAr = ['CustomArabicFont', arFont.familyName, arFont.fullName, arFont.postScriptName];
            injectFontFace('AnyheroesproArabicFont', arFont.filePath, aliasesAr);
        }

        var enFont = getActiveFont('english');
        if (enFont && enFont.filePath) {
            var aliasesEn = ['CustomEnglishFont', enFont.familyName, enFont.fullName, enFont.postScriptName];
            injectFontFace('AnyheroesproEnglishFont', enFont.filePath, aliasesEn);
        }
    }

    return {
        parseFontNames: parseFontNames,
        installCustomFont: installCustomFont,
        getActiveFont: getActiveFont,
        injectFontFace: injectFontFace,
        init: init
    };
}));
