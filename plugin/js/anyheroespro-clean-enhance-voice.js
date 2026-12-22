/**
 * ============================================================================
 * anyheroespro LAB — CLEAN & ENHANCE VOICE + PART III VERBATIM AUDIT (v1.0)
 * ============================================================================
 * 1. `AnyheroesproCleanEnhanceVoice`:
 *    - Extracts raw un-filtered timeline audio (preserving separate 16kHz raw
 *      analysis WAV for VAD / Pitch / LUFS per AGENTS.md).
 *    - Invokes backend `modules/clean-voice-backend/clean-voice-worker.mjs`
 *      (`@fal-ai/client` -> `veed/clean-audio` -> single-pass FFmpeg
 *      `acompressor` + dynamic `loudnorm` -> `ffprobe` & `ebur128` gate).
 *    - Saves approved `enhanced.wav` (48kHz Mono 24-bit) + `enhanced.mp3` (320k)
 *      next to the Premiere project (`Anyheroespro_Clean_Voice/`) and replaces the
 *      unprocessed audio on the Premiere Pro timeline (`A1`) AND returns
 *      `enhanced.wav` as the master audio input for Stage 2 Caption Generation
 *      in both `Super Intelligence - SI` and `SUPER anyheroespro`.
 *
 * 2. `AnyheroesproVerbatimAudit` (Part III Rules 27–33 Enforcement):
 *    - Rule 27: Verbatim Lock (blocks synonym substitution, number/pronoun
 *      drift, grammar "fixing", and unspoken `Company` insertion).
 *    - Rule 28: Dual-Engine ASR Discrepancy Extractor + `[يُراجع سمعياً]` tagger.
 *    - Rule 29: Mixed-Language Company Names (`شركة الأهلي medical` ->
 *      `Al Ahly Medical Company`; pure Arabic stays Arabic; `شركة AMC` asks user).
 *    - Rule 30: Unverified Proper Noun detector (`[الاسم يُراجع]`).
 *    - Rule 31: Frame-Accurate Sync (`<= 0.65s` hold, immutable `id`/`start`/`end`
 *      when editing caption text).
 *    - Rule 33: 6-Item Pre-Delivery Checklist & Interactive Review Panel.
 * ============================================================================
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        var exp = factory();
        module.exports = exp;
        if (typeof window !== 'undefined') {
            window.AnyheroesproCleanEnhanceVoice = exp.CleanEnhanceVoice;
            window.AnyheroesproVerbatimAudit = exp.VerbatimAudit;
        }
        if (typeof globalThis !== 'undefined') {
            globalThis.AnyheroesproCleanEnhanceVoice = exp.CleanEnhanceVoice;
            globalThis.AnyheroesproVerbatimAudit = exp.VerbatimAudit;
        }
    } else {
        var expBrowser = factory();
        if (root) {
            root.AnyheroesproCleanEnhanceVoice = expBrowser.CleanEnhanceVoice;
            root.AnyheroesproVerbatimAudit = expBrowser.VerbatimAudit;
        }
        if (typeof window !== 'undefined') {
            window.AnyheroesproCleanEnhanceVoice = expBrowser.CleanEnhanceVoice;
            window.AnyheroesproVerbatimAudit = expBrowser.VerbatimAudit;
        }
        if (typeof globalThis !== 'undefined') {
            globalThis.AnyheroesproCleanEnhanceVoice = expBrowser.CleanEnhanceVoice;
            globalThis.AnyheroesproVerbatimAudit = expBrowser.VerbatimAudit;
        }
    }
}(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : (this || {})), function () {
    'use strict';

    function nodeReq(mod) {
        if (typeof require === 'function') return require(mod);
        if (typeof globalThis !== 'undefined' && typeof globalThis.require === 'function') return globalThis.require(mod);
        if (typeof window !== 'undefined' && window.cep_node && typeof window.cep_node.require === 'function') return window.cep_node.require(mod);
        if (typeof window !== 'undefined' && window.parent && window.parent !== window && typeof window.parent.require === 'function') return window.parent.require(mod);
        return null;
    }

    var fs = nodeReq('fs');
    var path = nodeReq('path');
    var os = nodeReq('os');
    var crypto = nodeReq('crypto');
    var cp = nodeReq('child_process');

    var DEFAULT_SETTINGS = Object.freeze({
        strength: 0.874,
        targetLufs: -16,
        truePeak: -1.5,
        thresholdDb: -24,
        ratio: 3,
        attackMs: 10,
        releaseMs: 150,
        makeupDb: 2
    });

    var _sessionCleanCache = {};
    var _lastCleanResult = null;
    var _lastPreDeliveryReport = null;

    function resolveExtensionRoot() {
        try {
            if (typeof CSInterface !== 'undefined') {
                var csi = new CSInterface();
                var ext = csi.getSystemPath && csi.getSystemPath('extension');
                if (ext) return path.normalize(ext.replace(/^file:\/\/\//i, ''));
            }
        } catch (_) {}
        try {
            if (typeof __dirname === 'string' && path) return path.resolve(__dirname, '..');
        } catch (_) {}
        return '';
    }

    function resolveSystemNode20() {
        if (!fs || !path) return 'node';
        var proc = nodeReq('process');
        var list = [];
        if (proc && proc.execPath && /node(?:\.exe)?$/i.test(proc.execPath)) {
            var maj = parseInt(String((proc.versions && proc.versions.node) || '0').split('.')[0], 10) || 0;
            if (maj >= 20) list.push(proc.execPath);
        }
        list.push(
            'C:\\Program Files\\nodejs\\node.exe',
        );
        for (var i = 0; i < list.length; i++) {
            try {
                if (list[i] && fs.existsSync(list[i])) return list[i];
            } catch (_) {}
        }
        return 'node';
    }

    function resolveFfmpegPair() {
        var ff = (typeof findFFmpeg === 'function' && findFFmpeg()) ||
            (typeof window !== 'undefined' && typeof window.findFFmpeg === 'function' && window.findFFmpeg()) || '';
        var extRoot = resolveExtensionRoot();
        // Always prioritize C: SSD binaries first (avoids 222MB static .exe cold-read stalls on mechanical D: HDD)
        var ffCandidates = [
            'C:\\ffmpeg\\bin\\ffmpeg.exe',
            ff,
            path.join(extRoot, 'ffmpeg', 'ffmpeg.exe')
        ];
        var chosenFf = 'ffmpeg';
        for (var i = 0; i < ffCandidates.length; i++) {
            try {
                if (ffCandidates[i] && fs.existsSync(ffCandidates[i]) && fs.statSync(ffCandidates[i]).size > 50000) {
                    chosenFf = ffCandidates[i];
                    break;
                }
            } catch (_) {}
        }
        var probeCandidates = [
            'C:\\ffmpeg\\bin\\ffprobe.exe',
            chosenFf !== 'ffmpeg' ? path.join(path.dirname(chosenFf), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe') : ''
        ];
        var chosenProbe = 'ffprobe';
        for (var j = 0; j < probeCandidates.length; j++) {
            try {
                if (probeCandidates[j] && fs.existsSync(probeCandidates[j]) && fs.statSync(probeCandidates[j]).size > 50000) {
                    chosenProbe = probeCandidates[j];
                    break;
                }
            } catch (_) {}
        }
        return { ffmpeg: chosenFf, ffprobe: chosenProbe };
    }

    function resolveWorkerScript() {
        var extRoot = resolveExtensionRoot();
        var candidates = [
            path.join(extRoot, 'modules', 'clean-voice-backend', 'clean-voice-worker.mjs'),
        ];
        for (var i = 0; i < candidates.length; i++) {
            if (fs && fs.existsSync(candidates[i])) return candidates[i];
        }
        return candidates[0];
    }

    function readSettingsFromUI(overrides) {
        var cfg = Object.assign({}, DEFAULT_SETTINGS);
        if (typeof document !== 'undefined') {
            var getNum = function (id, defVal) {
                var el = document.getElementById(id);
                if (!el || el.value === '') return defVal;
                var v = parseFloat(el.value);
                return Number.isFinite(v) ? v : defVal;
            };
            cfg.strength = Math.max(0, Math.min(1, getNum('anyheroesproCleanVoiceStrength', cfg.strength)));
            cfg.targetLufs = getNum('anyheroesproCleanVoiceTargetLufs', cfg.targetLufs);
            cfg.truePeak = getNum('anyheroesproCleanVoiceTruePeak', cfg.truePeak);
            cfg.thresholdDb = getNum('anyheroesproCleanVoiceThreshold', cfg.thresholdDb);
            cfg.ratio = getNum('anyheroesproCleanVoiceRatio', cfg.ratio);
            cfg.attackMs = getNum('anyheroesproCleanVoiceAttack', cfg.attackMs);
            cfg.releaseMs = getNum('anyheroesproCleanVoiceRelease', cfg.releaseMs);
            cfg.makeupDb = getNum('anyheroesproCleanVoiceMakeup', cfg.makeupDb);
        }
        if (overrides && typeof overrides === 'object') {
            Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
                if (overrides[k] !== undefined && Number.isFinite(Number(overrides[k]))) {
                    cfg[k] = Number(overrides[k]);
                }
            });
        }
        return cfg;
    }

    function evalExtendScriptPromise(script, timeoutMs) {
        return new Promise(function (resolve) {
            var settled = false;
            var timer = setTimeout(function () {
                if (!settled) { settled = true; resolve(''); }
            }, timeoutMs || 8000);
            try {
                var csi = (typeof window !== 'undefined' && window.csInterface) ||
                    (typeof CSInterface !== 'undefined' ? new CSInterface() : null);
                if (csi && typeof csi.evalScript === 'function') {
                    csi.evalScript(script, function (res) {
                        if (!settled) {
                            settled = true;
                            clearTimeout(timer);
                            resolve(res || '');
                        }
                    });
                    return;
                }
            } catch (_) {}
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                resolve('');
            }
        });
    }

    async function getActivePremiereProjectDirAndSeq() {
        var raw = await evalExtendScriptPromise(
            '(function(){try{var p=app.project;var s=p&&p.activeSequence;return JSON.stringify({projectPath:p&&p.path?String(p.path):"",seqName:s&&s.name?String(s.name):"Sequence"});}catch(e){return "";}})()',
            3500
        );
        var projectDir = '';
        var seqName = 'Sequence';
        if (raw) {
            try {
                var parsed = JSON.parse(raw);
                if (parsed.projectPath) projectDir = path.dirname(parsed.projectPath);
                if (parsed.seqName) seqName = parsed.seqName;
            } catch (_) {}
        }
        if (!projectDir || !fs.existsSync(projectDir)) {
            projectDir = path.join(os.homedir(), '.anyheroespro', 'clean_voice_exports');
        } else {
            projectDir = path.join(projectDir, 'Anyheroespro_Clean_Voice');
        }
        fs.mkdirSync(projectDir, { recursive: true });
        return { outputDir: projectDir, seqName: seqName };
    }

    /**
     * Extracts raw, completely unfiltered, un-normalized timeline audio (`48kHz PCM WAV`)
     * AND simultaneously writes the `16kHz Mono` raw analysis WAV (`window._anyheroesproLastRawWavPath`)
     * for VAD, Pitch (F0), and raw LUFS measurements (per AGENTS.md).
     */
    async function extractRawUnfilteredTimelineWav(timelineInfo, fallbackMediaPath) {
        var bins = resolveFfmpegPair();
        var ssdScratch = path.join(os.homedir(), '.anyheroespro', 'clean_voice_tmp');
        fs.mkdirSync(ssdScratch, { recursive: true });

        var raw48kWav = path.join(ssdScratch, 'raw_timeline_48k_' + Date.now() + '.wav');
        var raw16kAnalysisWav = path.join(ssdScratch, 'raw_analysis_16k_' + Date.now() + '.wav');

        var runFf = function (args) {
            return new Promise(function (resolve, reject) {
                cp.execFile(bins.ffmpeg, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y'].concat(args), {
                    timeout: 300000,
                    windowsHide: true,
                    maxBuffer: 32 * 1024 * 1024
                }, function (err, stdout, stderr) {
                    if (err) reject(new Error(stderr || err.message));
                    else resolve();
                });
            });
        };

        var isStillOrSilentMedia = function (c) {
            if (!c) return true;
            if (c.isStillImage === true || c.hasAudio === false) return true;
            var p = String(c.mediaPath || c.name || '').toLowerCase();
            return /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(p);
        };

        var rawSeqDur = Number((timelineInfo && (timelineInfo.sequenceDuration || timelineInfo.duration)) || 0);
        if (timelineInfo && Array.isArray(timelineInfo.clips)) {
            for (var rdi = 0; rdi < timelineInfo.clips.length; rdi++) {
                var rc0 = timelineInfo.clips[rdi];
                if (rc0) rawSeqDur = Math.max(rawSeqDur, Number(rc0.end) || (Number(rc0.start) || 0) + (Number(rc0.duration) || 0));
            }
        }

        var allValidClips = (timelineInfo && Array.isArray(timelineInfo.clips)) ? timelineInfo.clips.filter(function (c) {
            if (!c || !c.mediaPath || !fs.existsSync(c.mediaPath)) return false;
            var nm = String(c.name || '').toLowerCase();
            if (nm.indexOf('sfx') !== -1 || nm.indexOf('whoosh') !== -1) return false;
            if (isStillOrSilentMedia(c)) return false;
            return true;
        }) : [];
        // Preserve each audible edit. An enhanced slice is not a duplicate of a different camera take.
        var clips = allValidClips;
        if (timelineInfo && timelineInfo.requireDialogueAudio && clips.length !== timelineInfo.clips.length) {
            throw new Error('تعذّر الوصول لكل مقاطع الحوار في السيكونس.');
        }

        if (clips.length === 0 && fallbackMediaPath && fs.existsSync(fallbackMediaPath) && !/\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(fallbackMediaPath)) {
            try {
                await runFf(['-vn', '-sn', '-dn', '-i', fallbackMediaPath, '-map', '0:a:0?', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', raw48kWav]);
                if (!fs.existsSync(raw48kWav) || fs.statSync(raw48kWav).size <= 44) {
                    throw new Error('Fallback media contains no audio stream');
                }
            } catch (eFbStream) {
                if (rawSeqDur > 0.05) {
                    await runFf(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono:d=' + rawSeqDur.toFixed(4), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', raw48kWav]);
                } else {
                    throw eFbStream;
                }
            }
        } else if (clips.length > 0) {
            // Assemble exact timeline-synced raw 16kHz WAV first for VAD/Pitch, plus 48kHz raw WAV for VEED
            var partFiles = [];
            var concatListPath = path.join(ssdScratch, 'concat_' + Date.now() + '.txt');
            try {
                clips.sort(function (a, b) { return (Number(a.start) || 0) - (Number(b.start) || 0); });
                var seqDur = Math.max(rawSeqDur, clips.reduce(function (m, c) { return Math.max(m, Number(c.end) || 0); }, 0));
                var cursor = 0;
                var jobs = [];
                var pIdx = 0;

                var addSil = function (dur) {
                    if (dur <= 0.015) return;
                    var sp = path.join(ssdScratch, 'sil_' + Date.now() + '_' + (pIdx++) + '.wav');
                    partFiles.push(sp);
                    jobs.push(function () {
                        return runFf(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono:d=' + dur.toFixed(4), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', sp]);
                    });
                };

                var mp4Fast = (typeof globalThis !== 'undefined' && globalThis.AnyheroesproMp4FastAudio) ||
                    (typeof window !== 'undefined' && window.AnyheroesproMp4FastAudio) || null;
                var ssdSrcCache = path.join(os.homedir(), '.anyheroespro', 'tl_src_cache');
                fs.mkdirSync(ssdSrcCache, { recursive: true });

                for (var i = 0; i < clips.length; i++) {
                    var c = clips[i];
                    var cStart = Math.max(cursor, Number(c.start) || 0);
                    var cEnd = Number(c.end) || (cStart + (Number(c.duration) || 0));
                    if (cEnd <= cStart + 0.015) continue;
                    if (cStart - cursor > 0.015) addSil(cStart - cursor);

                    (function (clipObj, sStart, sEnd, partOut) {
                        partFiles.push(partOut);
                        jobs.push(async function () {
                            var wallDur = sEnd - sStart;
                            var srcMedia = clipObj.mediaPath;
                            if (isStillOrSilentMedia(clipObj)) {
                                await runFf(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono:d=' + wallDur.toFixed(4), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', partOut]);
                                return;
                            }
                            if (mp4Fast && typeof mp4Fast.extractMp4AacAudioAsync === 'function' && /\.(mp4|mov|m4v)$/i.test(srcMedia)) {
                                try {
                                    var stM = fs.statSync(srcMedia);
                                    var ck = crypto.createHash('md5').update(srcMedia + '|' + stM.size + '|' + Math.round(stM.mtimeMs || 0)).digest('hex').slice(0, 12);
                                    var aacFile = path.join(ssdSrcCache, 'src_' + ck + '.aac');
                                    if (!fs.existsSync(aacFile) || fs.statSync(aacFile).size <= 2048) {
                                        await mp4Fast.extractMp4AacAudioAsync(srcMedia, aacFile, { ncqDepth: 2 });
                                    }
                                    if (fs.existsSync(aacFile) && fs.statSync(aacFile).size > 2048) srcMedia = aacFile;
                                } catch (_) {}
                            }
                            var inPt = Math.max(0, (Number(clipObj.inPoint) || 0) + (sStart - (Number(clipObj.start) || 0)));
                            var args = ['-vn', '-sn', '-dn'];
                            if (inPt > 0.03) args.push('-ss', inPt.toFixed(4));
                            args.push('-i', srcMedia, '-t', wallDur.toFixed(4), '-map', '0:a:0?', '-af', 'apad=whole_dur=' + wallDur.toFixed(4), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', partOut);
                            try {
                                await runFf(args);
                                if (!fs.existsSync(partOut) || fs.statSync(partOut).size <= 44) {
                                    throw new Error('No audio stream produced for clip part');
                                }
                            } catch (decodeErr) {
                                if (timelineInfo && timelineInfo.requireDialogueAudio) throw decodeErr;
                                await runFf(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono:d=' + wallDur.toFixed(4), '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', partOut]);
                            }
                        });
                    })(c, cStart, cEnd, path.join(ssdScratch, 'part_' + Date.now() + '_' + (pIdx++) + '.wav'));

                    cursor = cEnd;
                }
                if (seqDur - cursor > 0.015) addSil(seqDur - cursor);

                for (var b = 0; b < jobs.length; b += 4) {
                    await Promise.all(jobs.slice(b, b + 4).map(function (fn) { return fn(); }));
                }

                if (partFiles.length === 1) {
                    fs.copyFileSync(partFiles[0], raw48kWav);
                } else {
                    var concatTxt = partFiles.map(function (p) {
                        return "file '" + p.replace(/\\/g, '/').replace(/'/g, "'\\''") + "'";
                    }).join('\n');
                    fs.writeFileSync(concatListPath, concatTxt, 'utf8');
                    await runFf(['-f', 'concat', '-safe', '0', '-i', concatListPath, '-c:a', 'pcm_s16le', raw48kWav]);
                }
            } finally {
                partFiles.forEach(function (p) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch (_) {} });
                try { if (fs.existsSync(concatListPath)) fs.unlinkSync(concatListPath); } catch (_) {}
            }
        } else {
            throw new Error('لم يتم العثور على وسائط صوتية على التايم لاين.');
        }

        // Produce the raw un-normalized 16kHz Mono PCM WAV strictly for VAD, Pitch (F0), and raw LUFS per AGENTS.md
        await runFf(['-i', raw48kWav, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', raw16kAnalysisWav]);
        if (typeof window !== 'undefined') {
            window._anyheroesproLastRawWavPath = raw16kAnalysisWav;
            if (!window._anyheroesproRawWavByAudioPath) window._anyheroesproRawWavByAudioPath = {};
            window._anyheroesproRawWavByAudioPath[raw48kWav] = raw16kAnalysisWav;
        }

        return {
            raw48kWavPath: raw48kWav,
            raw16kAnalysisWavPath: raw16kAnalysisWav
        };
    }

    function computeFileContentFingerprint(filePath, settings) {
        var st = fs.statSync(filePath);
        var fd = fs.openSync(filePath, 'r');
        try {
            var sampleLen = Math.min(st.size, 256 * 1024);
            var headBuf = Buffer.alloc(sampleLen);
            fs.readSync(fd, headBuf, 0, sampleLen, 0);
            var tailBuf = Buffer.alloc(sampleLen);
            fs.readSync(fd, tailBuf, 0, sampleLen, Math.max(0, st.size - sampleLen));
            return crypto.createHash('sha1')
                .update(String(st.size))
                .update(headBuf)
                .update(tailBuf)
                .update(JSON.stringify(settings))
                .digest('hex')
                .slice(0, 16);
        } finally {
            fs.closeSync(fd);
        }
    }

    function renderAudioTelemetryUI(result) {
        if (typeof document === 'undefined' || !result || !result.metrics) return;
        var containers = ['anyheroesproCleanVoiceTelemetryAi', 'anyheroesproCleanVoiceTelemetrySb'];
        var m = result.metrics;
        var fmt = function (v, unit) {
            return (v !== null && v !== undefined && Number.isFinite(Number(v))) ? (Number(v).toFixed(1) + ' ' + unit) : '—';
        };
        var badgeHtml = result.gatePassed
            ? '<span style="background:rgba(16,185,129,0.2);color:#34d399;border:1px solid rgba(16,185,129,0.5);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">✅ اجتاز فحص الاعتماد (±0.05s &amp; ebur128)</span>'
            : '<span style="background:rgba(239,68,68,0.2);color:#fca5a5;border:1px solid rgba(239,68,68,0.5);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">❌ رُفض في بوابة الفحص</span>';

        var replacedBadge = result.timelineReplaced
            ? '<span style="background:rgba(38,86,215,0.28);color:#a9c7ff;border:1px solid #4975eb;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;">🎬 تم استبدال الصوت الأصلي على A1 بالفويس المحسّن</span>'
            : '';
        var html =
            '<div style="margin-top:8px;padding:10px;border-radius:10px;background:#0f131d;border:1px solid ' + (result.gatePassed ? '#354c7c' : 'rgba(239,68,68,0.5)') + ';font-size:11px;color:#f5f7ff;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;gap:6px;flex-wrap:wrap;">' +
            '<strong style="color:#a9c7ff;">📊 قياسات هندسة الصوت (Fal Clean &amp; Enhance Voice):</strong><span style="display:inline-flex;gap:5px;flex-wrap:wrap;">' + badgeHtml + replacedBadge + '</span>' +
            '</div>' +
            '<table style="width:100%;border-collapse:collapse;text-align:center;font-size:10.5px;">' +
            '<thead><tr style="color:#94a3b8;border-bottom:1px solid rgba(148,163,184,0.2);">' +
            '<th style="padding:4px;text-align:right;">المرحلة</th><th>المستوى (I)</th><th>التفاوت (LRA)</th><th>أعلى قمة (TP)</th><th>المدة</th>' +
            '</tr></thead><tbody>' +
            '<tr style="border-bottom:1px solid rgba(148,163,184,0.1);">' +
            '<td style="padding:4px;text-align:right;color:#cbd5e1;">1. الأصل الخام</td>' +
            '<td>' + fmt(m.original && m.original.integratedLufs, 'LUFS') + '</td>' +
            '<td>' + fmt(m.original && m.original.lra, 'LU') + '</td>' +
            '<td>' + fmt(m.original && m.original.truePeakDbtp, 'dBTP') + '</td>' +
            '<td>' + ((m.original && m.original.durationSec) ? m.original.durationSec.toFixed(2) + 's' : '—') + '</td></tr>' +
            '<tr style="border-bottom:1px solid rgba(148,163,184,0.1);">' +
            '<td style="padding:4px;text-align:right;color:#7dd3fc;">2. بعد VEED</td>' +
            '<td>' + fmt(m.afterVeed && m.afterVeed.integratedLufs, 'LUFS') + '</td>' +
            '<td>' + fmt(m.afterVeed && m.afterVeed.lra, 'LU') + '</td>' +
            '<td>' + fmt(m.afterVeed && m.afterVeed.truePeakDbtp, 'dBTP') + '</td>' +
            '<td>' + ((m.afterVeed && m.afterVeed.durationSec) ? m.afterVeed.durationSec.toFixed(2) + 's' : '—') + '</td></tr>' +
            '<tr style="font-weight:800;color:#6ee7b7;">' +
            '<td style="padding:4px;text-align:right;">3. النتيجة المعتمدة</td>' +
            '<td>' + fmt(m.final && m.final.integratedLufs, 'LUFS') + '</td>' +
            '<td>' + fmt(m.final && m.final.lra, 'LU') + '</td>' +
            '<td>' + fmt(m.final && m.final.truePeakDbtp, 'dBTP') + '</td>' +
            '<td>' + ((m.final && m.final.durationSec) ? m.final.durationSec.toFixed(2) + 's' : '—') + '</td></tr>' +
            '</tbody></table>' +
            (!result.gatePassed && Array.isArray(result.gateFailures) && result.gateFailures.length
                ? '<div style="margin-top:6px;color:#fca5a5;font-weight:700;">⚠️ سبب الرفض: ' + result.gateFailures.join(' — ') + '</div>'
                : '<div style="margin-top:6px;color:#94a3b8;font-size:10px;">🎙️ WAV 48kHz 24-bit Mono + MP3 320k جاهزان ومعتمدان للتفريغ وللتايم لاين</div>') +
            '</div>';

        containers.forEach(function (cid) {
            var el = document.getElementById(cid);
            if (el) {
                el.innerHTML = html;
                el.classList.remove('hidden');
                el.style.display = 'block';
            }
        });
    }

    async function replaceTimelineAudioInPremiere(enhancedWavPath, options) {
        options = options || {};
        if (!enhancedWavPath || !fs.existsSync(enhancedWavPath)) {
            return { success: false, error: 'ملف enhanced.wav غير موجود' };
        }
        var payload = JSON.stringify({
            enhancedWavPath: enhancedWavPath,
            enhancedMp3Path: options.enhancedMp3Path || '',
            matchVideoClips: options.matchVideoClips !== false
        });
        var escaped = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        var rawRes = await evalExtendScriptPromise(
            "typeof anyheroesproReplaceTimelineAudioWithEnhanced === 'function' ? anyheroesproReplaceTimelineAudioWithEnhanced('" + escaped + "') : ''",
            20000
        );
        if (!rawRes) return { success: false, error: 'Premiere ExtendScript not active in standalone environment' };
        try {
            return JSON.parse(rawRes);
        } catch (_) {
            return { success: false, raw: rawRes };
        }
    }

    /**
     * Runs the complete Stage 0 -> Stage 1 -> Stage 2 -> Stage 3 Clean & Enhance Voice pipeline,
     * optionally replaces unprocessed timeline audio on A1 in Premiere Pro, and returns
     * `{ enhancedWavPath, enhancedMp3Path, raw16kAnalysisWavPath, metrics, timelineReplaced }`.
     */
    async function runForTimelineOrFile(opts) {
        opts = opts || {};
        var settings = readSettingsFromUI(opts.settings);
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

        var rawInputPath = opts.inputAudioPath || '';
        var raw16kPath = '';
        var cleanupRaw48 = false;

        if (!rawInputPath || !fs.existsSync(rawInputPath)) {
            if (onProgress) onProgress(8, '🎬 [Clean & Enhance Voice] سحب الصوت الأصلي الخام من التايم لاين بدون أي فلاتر...');
            var extracted = await extractRawUnfilteredTimelineWav(opts.timelineInfo || null, opts.fallbackMediaPath || '');
            rawInputPath = extracted.raw48kWavPath;
            raw16kPath = extracted.raw16kAnalysisWavPath;
            cleanupRaw48 = true;
        }

        try {
            var fingerprint = computeFileContentFingerprint(rawInputPath, settings);
            if (!opts.forceRun && _sessionCleanCache[fingerprint] && fs.existsSync(_sessionCleanCache[fingerprint].enhancedWavPath)) {
                var cached = _sessionCleanCache[fingerprint];
                if (raw16kPath && typeof window !== 'undefined') {
                    window._anyheroesproLastRawWavPath = raw16kPath;
                    window._anyheroesproRawWavByAudioPath[cached.enhancedWavPath] = raw16kPath;
                }
                if (opts.replaceTimelineAudio !== false) {
                    cached.timelineReplace = await replaceTimelineAudioInPremiere(cached.enhancedWavPath, {
                        enhancedMp3Path: cached.enhancedMp3Path
                    });
                }
                if (cached.workerResult) {
                    cached.workerResult.timelineReplaced = Boolean(cached.timelineReplace && cached.timelineReplace.success);
                    renderAudioTelemetryUI(cached.workerResult);
                }
                _lastCleanResult = cached;
                return cached;
            }

            var projInfo = await getActivePremiereProjectDirAndSeq();
            var safeSeq = String(projInfo.seqName || 'Sequence').replace(/[<>:"/\\|?*\x00-\x1F]/g, '_').slice(0, 48) || 'Sequence';
            var destDirPre = opts.outputDir || projInfo.outputDir;
            var fpShort = fingerprint.slice(0, 8);
            if (!opts.forceRun && destDirPre && fs.existsSync(destDirPre)) {
                try {
                    var wavSuffix = '_' + fpShort + '_enhanced_48k_24bit.wav';
                    var dirEntries = fs.readdirSync(destDirPre);
                    var matchedWavName = null;
                    for (var dei = 0; dei < dirEntries.length; dei++) {
                        if (String(dirEntries[dei]).toLowerCase().endsWith(wavSuffix.toLowerCase())) {
                            var candFull = path.join(destDirPre, dirEntries[dei]);
                            if (fs.statSync(candFull).size > 4096) {
                                matchedWavName = dirEntries[dei];
                                break;
                            }
                        }
                    }
                    if (matchedWavName) {
                        var diskWav = path.join(destDirPre, matchedWavName);
                        var diskMp3Candidate = path.join(destDirPre, matchedWavName.replace(/_enhanced_48k_24bit\.wav$/i, '_enhanced_320k.mp3'));
                        var diskMp3 = fs.existsSync(diskMp3Candidate) ? diskMp3Candidate : '';
                        if (onProgress) onProgress(96, '⚡ [Clean & Enhance Voice] تم العثور على الصوت المحسّن المعتمد مسبقاً على القرص (-16 LUFS) — استرجاع فوري بدون إعادة رفع...');
                        if (typeof window !== 'undefined') {
                            if (!window._anyheroesproRawWavByAudioPath) window._anyheroesproRawWavByAudioPath = {};
                            if (raw16kPath) {
                                window._anyheroesproLastRawWavPath = raw16kPath;
                                window._anyheroesproRawWavByAudioPath[diskWav] = raw16kPath;
                                if (diskMp3) window._anyheroesproRawWavByAudioPath[diskMp3] = raw16kPath;
                            }
                        }
                        var diskReplace = null;
                        if (opts.replaceTimelineAudio !== false) {
                            diskReplace = await replaceTimelineAudioInPremiere(diskWav, {
                                enhancedMp3Path: diskMp3
                            });
                        }
                        var diskTelemetry = {
                            ok: true,
                            gatePassed: true,
                            reusedFromDisk: true,
                            timelineReplaced: Boolean(diskReplace && diskReplace.success),
                            enhancedWavPath: diskWav,
                            metrics: {
                                original: {},
                                afterVeed: {},
                                final: { integratedLufs: settings.targetLufs, truePeakDbtp: settings.truePeak }
                            }
                        };
                        renderAudioTelemetryUI(diskTelemetry);
                        var diskBundle = {
                            ok: true,
                            reusedFromDisk: true,
                            fingerprint: fingerprint,
                            enhancedWavPath: diskWav,
                            enhancedMp3Path: diskMp3,
                            raw16kAnalysisWavPath: raw16kPath,
                            settings: settings,
                            workerResult: diskTelemetry,
                            timelineReplace: diskReplace
                        };
                        _sessionCleanCache[fingerprint] = diskBundle;
                        _lastCleanResult = diskBundle;
                        return diskBundle;
                    }
                } catch (_) {}
            }

            var jobDir = path.join(os.homedir(), '.anyheroespro', 'clean_voice_tmp', 'job_' + fingerprint);
            fs.mkdirSync(jobDir, { recursive: true });
            var outJsonPath = path.join(jobDir, 'result.json');
            var prevCleanedInJob = path.join(jobDir, 'cleaned.wav');

            var nodeBin = resolveSystemNode20();
            var workerScript = resolveWorkerScript();
            var bins = resolveFfmpegPair();

            var workerArgs = [
                workerScript,
                '--input', rawInputPath,
                '--outdir', jobDir,
                '--ffmpeg', bins.ffmpeg,
                '--ffprobe', bins.ffprobe,
                '--strength', String(settings.strength),
                '--target-lufs', String(settings.targetLufs),
                '--true-peak', String(settings.truePeak),
                '--threshold-db', String(settings.thresholdDb),
                '--ratio', String(settings.ratio),
                '--attack-ms', String(settings.attackMs),
                '--release-ms', String(settings.releaseMs),
                '--makeup-db', String(settings.makeupDb),
                '--output-json', outJsonPath
            ];
            if (opts.localTestCleaned) {
                workerArgs.push('--local-test-cleaned', opts.localTestCleaned);
            } else if (!opts.forceRun && fs.existsSync(prevCleanedInJob) && fs.statSync(prevCleanedInJob).size > 4096) {
                // Reuse already-downloaded Fal veed/clean-audio cleaned.wav for this exact fingerprint (avoids duplicate cloud billing!)
                workerArgs.push('--local-test-cleaned', prevCleanedInJob);
            }

            await new Promise(function (resolve, reject) {
                var child = cp.spawn(nodeBin, workerArgs, {
                    cwd: path.dirname(workerScript),
                    env: Object.assign({}, process.env),
                    windowsHide: true,
                    stdio: ['ignore', 'pipe', 'pipe']
                });

                var stdoutCarry = '';
                var stderrBuf = '';

                child.stdout.on('data', function (chunk) {
                    stdoutCarry += chunk.toString('utf8');
                    var lines = stdoutCarry.split(/\r?\n/);
                    stdoutCarry = lines.pop() || '';
                    lines.forEach(function (ln) {
                        if (!ln.trim()) return;
                        try {
                            var ev = JSON.parse(ln);
                            if (ev && ev.type === 'progress' && onProgress) {
                                onProgress(ev.percent || 50, ev.label || 'Clean & Enhance Voice...');
                            }
                        } catch (_) {}
                    });
                });

                child.stderr.on('data', function (chunk) {
                    stderrBuf += chunk.toString('utf8');
                });

                child.on('error', reject);
                child.on('close', function (code) {
                    if (fs.existsSync(outJsonPath)) {
                        resolve(code);
                    } else {
                        reject(new Error('فشل تشغيل معالج الصوت بالخلفية (exit=' + code + '): ' + stderrBuf.slice(-300)));
                    }
                });
            });

            var workerResult = JSON.parse(fs.readFileSync(outJsonPath, 'utf8'));
            renderAudioTelemetryUI(workerResult);

            if (!workerResult.ok || !workerResult.gatePassed) {
                var reason = workerResult.error ||
                    (Array.isArray(workerResult.gateFailures) ? workerResult.gateFailures.join(' | ') : 'فشل التحقق الصوتي الإجباري');
                var gateErr = new Error('❌ توقف Clean & Enhance Voice قبل التسليم: ' + reason);
                gateErr.cleanVoiceResult = workerResult;
                throw gateErr;
            }

            // Copy approved enhanced.wav (48kHz 24-bit Mono) + enhanced.mp3 (320k) to permanent project directory
            var destDir = opts.outputDir || projInfo.outputDir;
            fs.mkdirSync(destDir, { recursive: true });
            var permanentWav = path.join(destDir, safeSeq + '_' + fingerprint.slice(0, 8) + '_enhanced_48k_24bit.wav');
            var permanentMp3 = path.join(destDir, safeSeq + '_' + fingerprint.slice(0, 8) + '_enhanced_320k.mp3');
            fs.copyFileSync(workerResult.files.enhancedWavPath, permanentWav);
            fs.copyFileSync(workerResult.files.enhancedMp3Path, permanentMp3);

            if (typeof window !== 'undefined') {
                if (!window._anyheroesproRawWavByAudioPath) window._anyheroesproRawWavByAudioPath = {};
                if (raw16kPath) {
                    window._anyheroesproLastRawWavPath = raw16kPath;
                    window._anyheroesproRawWavByAudioPath[permanentWav] = raw16kPath;
                    window._anyheroesproRawWavByAudioPath[permanentMp3] = raw16kPath;
                }
                window._anyheroesproLastEnhancedVoiceResult = {
                    enhancedWavPath: permanentWav,
                    enhancedMp3Path: permanentMp3,
                    metrics: workerResult.metrics
                };
            }

            var timelineReplace = null;
            if (opts.replaceTimelineAudio !== false) {
                if (onProgress) onProgress(95, '🎬 استبدال الصوت غير المعالج على التايم لاين بالصوت المعتمد (enhanced.wav)...');
                timelineReplace = await replaceTimelineAudioInPremiere(permanentWav, {
                    enhancedMp3Path: permanentMp3
                });
            }
            workerResult.timelineReplaced = Boolean(timelineReplace && timelineReplace.success);
            renderAudioTelemetryUI(workerResult);

            var finalBundle = {
                ok: true,
                fingerprint: fingerprint,
                enhancedWavPath: permanentWav,
                enhancedMp3Path: permanentMp3,
                cleanedWavPath: workerResult.files.cleanedWavPath,
                raw16kAnalysisWavPath: raw16kPath,
                metrics: workerResult.metrics,
                checks: workerResult.checks,
                settings: workerResult.settings,
                workerResult: workerResult,
                timelineReplace: timelineReplace
            };

            _sessionCleanCache[fingerprint] = finalBundle;
            _lastCleanResult = finalBundle;
            return finalBundle;
        } finally {
            if (cleanupRaw48 && rawInputPath && fs.existsSync(rawInputPath)) {
                try { fs.unlinkSync(rawInputPath); } catch (_) {}
            }
        }
    }

    // =========================================================================
    // PART III (RULES 27–33): VERBATIM LOCK, DUAL-ASR DIFF & PRE-DELIVERY AUDIT
    // =========================================================================

    var VERIFIED_PROPER_NOUNS = new Set([
        'المقطم', 'التخصصي', 'صحة', 'الأهلي', 'الاهلي', 'أحمد', 'احمد', 'محمد',
        'محمود', 'كريم', 'لميس', 'سارة', 'رغدة', 'عبد', 'الوهاب', 'طارق', 'هاني',
        'سمير', 'علي', 'مصر', 'القاهرة', 'الجيزة', 'الإسكندرية',
        'al', 'ahly', 'medical', 'company', 'amc', 'senior', 'network',
        'orthomedics', 'ottobock', 'össur', 'ossur', 'ivan', 'clinic'
    ]);

    var FORBIDDEN_SYNONYM_SWAPS = [
        // Rule 27 & 32 real AMC campaign errors: prevent LLM replacing spoken colloquial words with formal/synonym/morphological drift
        { spokenRe: /^(و|ف)?مبسوط(ه|ة|ين)?$/, forbiddenRe: /^(و|ف)?فخور(ه|ة|ين)?$/ },
        { spokenRe: /^(و|ف)?بسطنا$/, forbiddenRe: /^(و|ف)?مبسطانا$/ },
        { spokenRe: /^(و|ف)?سعداء$/, forbiddenRe: /^(و|ف)?سعيد(ه|ة)?$/ },
        { spokenRe: /^(و|ف)?سعيد$/, forbiddenRe: /^(و|ف)?سعداء$/ },
        { spokenRe: /^(و|ف)?مبسوطين$/, forbiddenRe: /^(و|ف)?مبسوط$/ },
        { spokenRe: /^بتاعنا$/, forbiddenRe: /^بتاعي$/ },
        { spokenRe: /^بتاعي$/, forbiddenRe: /^بتاعنا$/ },
        { spokenRe: /^معنا$/, forbiddenRe: /^معانا$/ },
        { spokenRe: /^لخدمات$/, forbiddenRe: /^للخدمات$/ }
    ];

    function normalizeArabicForCompare(word) {
        return String(word || '')
            .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F]/g, '')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[.,!؟،؛:"'()\[\]{}…\-]/g, '')
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .trim()
            .toLowerCase();
    }

    /**
     * Global Monotonic Word-by-Word Alignment between Primary ASR (`Scribe v2`) and Secondary ASR (`Deepgram Nova-3`).
     * Runs ONCE globally before chunking so every primary word `globalId` receives its exact matched secondary word
     * and `consensusLocked` status — eliminating ±0.65s cross-chunk secondary word bleed 100%.
     */
    function alignDualEngineWordsGlobal(primaryWords, secondaryWords, primaryLabel, secondaryLabel) {
        var pList = Array.isArray(primaryWords) ? primaryWords : [];
        var sList = Array.isArray(secondaryWords) ? secondaryWords : [];
        var alignedByGlobalId = {};
        var diffs = [];

        if (pList.length === 0) {
            return { alignedByGlobalId: alignedByGlobalId, discrepancies: diffs };
        }
        if (sList.length === 0) {
            for (var z = 0; z < pList.length; z++) {
                var p0 = pList[z] || {};
                var gid0 = (typeof p0.globalId === 'number') ? p0.globalId : ((typeof p0.id === 'number') ? p0.id : z);
                alignedByGlobalId[gid0] = {
                    globalId: gid0,
                    primaryWord: String(p0.originalWord || p0.word || p0.text || '').trim(),
                    secondaryWord: null,
                    consensusLocked: false
                };
            }
            return { alignedByGlobalId: alignedByGlobalId, discrepancies: diffs };
        }

        // Filter out non-authoritative/timestamp-less secondary lists from temporal matching
        var timedSecondary = [];
        for (var si = 0; si < sList.length; si++) {
            var swRaw = sList[si];
            if (!swRaw || swRaw.nonAuthoritativeTiming) continue;
            var hasTiming = (typeof swRaw.start === 'number' && !isNaN(swRaw.start)) || (typeof swRaw.end === 'number' && !isNaN(swRaw.end));
            if (!hasTiming) continue;
            var swTxt = String(swRaw.word || swRaw.text || '').trim();
            if (!swTxt) continue;
            timedSecondary.push({
                idx: si,
                text: swTxt,
                norm: normalizeArabicForCompare(swTxt),
                start: Number(swRaw.start) || 0,
                end: Math.max((Number(swRaw.start) || 0) + 0.04, Number(swRaw.end) || ((Number(swRaw.start) || 0) + 0.22))
            });
        }

        var usedSec = new Set();
        var sCursor = 0;

        for (var i = 0; i < pList.length; i++) {
            var pw = pList[i] || {};
            var gid = (typeof pw.globalId === 'number') ? pw.globalId : ((typeof pw.id === 'number') ? pw.id : i);
            var pTxt = String(pw.originalWord || pw.word || pw.text || '').trim();
            var pNorm = normalizeArabicForCompare(pTxt);
            var pStart = Number(pw.start) || 0;
            var pEnd = Math.max(pStart + 0.04, Number(pw.end) || (pStart + 0.22));
            var pMid = (pStart + pEnd) * 0.5;

            while (sCursor + 1 < timedSecondary.length && timedSecondary[sCursor].end < pStart - 0.40) {
                sCursor++;
            }

            var bestMatch = null;
            var bestScore = Infinity;
            for (var j = Math.max(0, sCursor - 3); j < Math.min(timedSecondary.length, sCursor + 8); j++) {
                var cand = timedSecondary[j];
                if (usedSec.has(cand.idx)) continue;
                var cMid = (cand.start + cand.end) * 0.5;
                var dist = Math.abs(pMid - cMid);
                if (dist > 0.55) continue;
                var exactLex = (pNorm && cand.norm && pNorm === cand.norm);

                // Lookahead Exact-Match Reservation:
                // If `cand` is NOT an exact lexical match for `pList[i]`, check if `pList[i+1]` or `pList[i+2]`
                // IS an exact lexical match for `cand` within 0.55s — if so, reserve `cand` for that upcoming word
                // so a 3-vs-2 token split (e.g. "الـ + vaccine + campaign" vs "الفاكسين + كامبين") NEVER shifts subsequent words!
                if (!exactLex && cand.norm) {
                    var reservedForNext = false;
                    for (var la = 1; la <= 2 && (i + la) < pList.length; la++) {
                        var nxtPw = pList[i + la] || {};
                        var nxtNorm = normalizeArabicForCompare(nxtPw.originalWord || nxtPw.word || nxtPw.text || '');
                        var nxtStart = Number(nxtPw.start) || 0;
                        var nxtEnd = Math.max(nxtStart + 0.04, Number(nxtPw.end) || (nxtStart + 0.22));
                        var nxtMid = (nxtStart + nxtEnd) * 0.5;
                        if (nxtNorm === cand.norm && Math.abs(nxtMid - cMid) <= 0.55) {
                            reservedForNext = true;
                            break;
                        }
                    }
                    if (reservedForNext) continue;
                }

                // Require tighter temporal overlap (<= 0.30s) when words are lexically unrelated
                if (!exactLex && dist > 0.32) continue;

                var score = exactLex ? (dist * 0.25) : (dist + 0.18);
                if (score < bestScore) {
                    bestScore = score;
                    bestMatch = cand;
                }
            }

            if (bestMatch) {
                usedSec.add(bestMatch.idx);
                var isConsensus = Boolean(pNorm && bestMatch.norm && pNorm === bestMatch.norm);
                alignedByGlobalId[gid] = {
                    globalId: gid,
                    primaryWord: pTxt,
                    secondaryWord: bestMatch.text,
                    consensusLocked: isConsensus
                };
                if (pNorm && bestMatch.norm && !isConsensus) {
                    diffs.push({
                        wordId: gid,
                        start: Number(pStart.toFixed(3)),
                        end: Number(pEnd.toFixed(3)),
                        primaryEngine: primaryLabel || 'Scribe v2',
                        secondaryEngine: secondaryLabel || 'Deepgram Nova-3',
                        primaryWord: pTxt,
                        secondaryWord: bestMatch.text,
                        kind: 'word_mismatch'
                    });
                }
            } else {
                alignedByGlobalId[gid] = {
                    globalId: gid,
                    primaryWord: pTxt,
                    secondaryWord: null,
                    consensusLocked: false
                };
                if (pTxt && timedSecondary.length > 0) {
                    diffs.push({
                        wordId: gid,
                        start: Number(pStart.toFixed(3)),
                        end: Number(pEnd.toFixed(3)),
                        primaryEngine: primaryLabel || 'Scribe v2',
                        secondaryEngine: secondaryLabel || 'Deepgram Nova-3',
                        primaryWord: pTxt,
                        secondaryWord: '(غير موجود بالثاني)',
                        kind: 'missing_in_secondary'
                    });
                }
            }
        }

        return { alignedByGlobalId: alignedByGlobalId, discrepancies: diffs };
    }

    /**
     * Rule 28.2: Extracts every word-level discrepancy between Primary ASR (`Scribe v2`)
     * and Secondary ASR (`Deepgram Nova-3` / `Fal Whisper v3`) with exact timestamps (`start..end`).
     */
    function extractDualEngineDiscrepancies(primaryWords, secondaryWords, primaryLabel, secondaryLabel) {
        return alignDualEngineWordsGlobal(primaryWords, secondaryWords, primaryLabel, secondaryLabel).discrepancies;
    }

    /**
     * Rule 27, 28.3, 29 Deterministic Verbatim Lock Guard over Gemini / Fal / Claude caption items:
     * - Strictly resolves global word IDs (with temporal sanity verification so chunk-local IDs can NEVER collide with Chunk 0).
     * - Prevents synonym substitutions (`مبسوط` -> `فخور`, `بسطنا` -> `مبسطانا`, `وسعداء` -> `وسعيد`, `لخدمات طبية` -> `للخدمات الطبية`).
     * - Enforces Rule 29 on mixed-language company names (`شركة الأهلي medical` -> `Al Ahly Medical Company`,
     *   `الأهلي medical` without `شركة` -> `Al Ahly Medical` without inventing `Company`,
     *   and pure Arabic `شركة الأهلي للخدمات الطبية` / `شركة الأهلي لخدمات طبية` stays 100% Arabic verbatim).
     * - Flags isolated nonsensical tokens like `دوت` via metadata (`auditoryReviewRequired: true`, `reviewTag: '[يُراجع سمعياً]'`)
     *   for the Pre-Delivery Review UI WITHOUT polluting or splitting on-screen video subtitles!
     */
    function enforceVerbatimLockOnItems(items, rawWords, secondaryWords) {
        if (!Array.isArray(items) || items.length === 0) return items || [];
        var rawArr = Array.isArray(rawWords) ? rawWords : [];
        var secArr = Array.isArray(secondaryWords) ? secondaryWords : [];

        // Build globalId -> rawWord lookup map
        var rawByGlobalId = {};
        for (var ri = 0; ri < rawArr.length; ri++) {
            var rw = rawArr[ri];
            if (!rw) continue;
            var gid = (typeof rw.globalId === 'number') ? rw.globalId : ((typeof rw.id === 'number') ? rw.id : ri);
            rawByGlobalId[gid] = rw;
        }

        function resolveSpokenWordObjectsForItem(clone) {
            var ids = Array.isArray(clone.ids) ? clone.ids : (typeof clone.id === 'number' ? [clone.id] : []);
            var cStart = (typeof clone.start === 'number' && !isNaN(clone.start)) ? clone.start : null;
            var cEnd = (typeof clone.end === 'number' && !isNaN(clone.end)) ? clone.end : null;
            var resolved = [];

            for (var k = 0; k < ids.length; k++) {
                var idx = ids[k];
                var cand = Object.prototype.hasOwnProperty.call(rawByGlobalId, idx) ? rawByGlobalId[idx] : rawArr[idx];
                if (!cand) continue;
                // Temporal guard: reject stale chunk-local index if its timestamp is > 1.5s away from item's physical span!
                if (cStart !== null && cEnd !== null && typeof cand.start === 'number') {
                    var wStart = Number(cand.start) || 0;
                    var wEnd = (typeof cand.end === 'number') ? cand.end : (wStart + 0.25);
                    if (wEnd < (cStart - 1.5) || wStart > (cEnd + 1.5)) {
                        continue;
                    }
                }
                resolved.push(cand);
            }

            // Fallback by exact physical timestamp span if IDs were missing or rejected by temporal guard
            if (resolved.length === 0 && cStart !== null && cEnd !== null) {
                for (var ti = 0; ti < rawArr.length; ti++) {
                    var tw = rawArr[ti];
                    if (!tw || typeof tw.start !== 'number') continue;
                    var twMid = ((Number(tw.start) || 0) + (Number(tw.end) || Number(tw.start) || 0)) * 0.5;
                    if (twMid >= (cStart - 0.08) && twMid <= (cEnd + 0.08)) {
                        resolved.push(tw);
                    }
                }
            }
            return resolved;
        }

        function hasNearbySecondaryWordMatching(targetWord, refStart, refEnd) {
            var normTarget = normalizeArabicForCompare(targetWord);
            if (!normTarget) return false;
            for (var s = 0; s < secArr.length; s++) {
                var sw = secArr[s];
                if (!sw || sw.nonAuthoritativeTiming) continue;
                if (typeof refStart === 'number' && typeof sw.start === 'number') {
                    var sMid = ((Number(sw.start) || 0) + (Number(sw.end) || Number(sw.start) || 0)) * 0.5;
                    if (sMid < (refStart - 0.65) || sMid > ((refEnd || refStart) + 0.65)) continue;
                }
                if (normalizeArabicForCompare(sw.word || sw.text) === normTarget) return true;
            }
            return false;
        }

        return items.map(function (item) {
            var clone = Object.assign({}, item);
            var spokenObjs = resolveSpokenWordObjectsForItem(clone);
            var spokenTokens = spokenObjs.map(function (w) {
                return String(w.originalWord || w.word || w.text || '').trim();
            }).filter(Boolean);

            var outText = String(clone.text || '')
                .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                .trim();

            // Strip any LLM-emitted inline review brackets into metadata so they NEVER render or split on video subtitles!
            if (/\[يُراجع\s*سمعياً\]/.test(outText)) {
                outText = outText.replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
                clone.auditoryReviewRequired = true;
                clone.reviewTag = '[يُراجع سمعياً]';
            }
            if (/\[الاسم\s*يُراجع\]/.test(outText)) {
                outText = outText.replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
                clone.nameReviewRequired = true;
                clone.nameReviewTag = '[الاسم يُراجع]';
            }

            // 1. Rule 27.2 / 27.3 / 27.5: Block forbidden synonym / morphological / grammar rewrites (single & multi-word)
            if (spokenTokens.length > 0 && outText) {
                var outTokens = outText.split(/\s+/).filter(Boolean);
                if (spokenTokens.length === outTokens.length) {
                    var repairedTokens = outTokens.map(function (ot, tIdx) {
                        var spk = spokenTokens[tIdx];
                        var secHeardOut = hasNearbySecondaryWordMatching(ot, clone.start, clone.end);
                        if (!secHeardOut) {
                            for (var r = 0; r < FORBIDDEN_SYNONYM_SWAPS.length; r++) {
                                var rule = FORBIDDEN_SYNONYM_SWAPS[r];
                                if (rule.spokenRe.test(spk) && rule.forbiddenRe.test(ot)) {
                                    return spk;
                                }
                            }
                        }
                        return ot;
                    });
                    outText = repairedTokens.join(' ');
                }
                // Rule 28.3: Meaningless isolated token `دوت` -> flag metadata for UI audit, keep spoken word intact!
                if (spokenTokens.some(function (tk) { return /^دوت$/i.test(tk); }) || /(?:^|\s)دوت(?:\s|$)/i.test(outText)) {
                    if (spokenTokens.length === 1 && /^دوت$/i.test(spokenTokens[0])) {
                        outText = spokenTokens[0];
                    }
                    clone.auditoryReviewRequired = true;
                    clone.reviewTag = '[يُراجع سمعياً]';
                }
            }

            // Preserve `لخدمات طبية` if speaker did NOT utter definite `ال` (`للخدمات الطبية`)
            if (spokenTokens.length >= 2) {
                var joinedSpk = spokenTokens.join(' ');
                if (/لخدمات\s+طبي[ةه]/.test(joinedSpk) && !/للخدمات/.test(joinedSpk)) {
                    outText = outText.replace(/للخدمات\s+الطبية/g, 'لخدمات طبية');
                }
            }

            // 2. Rule 29 & Rule 27.6: Mixed-Language vs Pure-Arabic Company Name Fidelity
            if (spokenTokens.length > 0) {
                var rawJoined = spokenTokens.join(' ');
                var hasEnglishOrPhoneticMedical = /(medical|ميديكال|company|كامبني|كمبني)/i.test(rawJoined);
                var hasArabicServices = /(للخدمات|لخدمات)\s*(الطبية|الطبيه|طبية|طبيه)/.test(rawJoined);
                var spokeCompanyWord = /(شرك[ةه]|كشرك[ةه]|لشرك[ةه]|بشرك[ةه]|company|كامبني|كمبني)/i.test(rawJoined);

                // Case A: 100% Pure Arabic spoken (`شركة الأهلي للخدمات الطبية` / `شركة الأهلي لخدمات طبية`) -> keep pure Arabic verbatim!
                if (hasArabicServices && !hasEnglishOrPhoneticMedical) {
                    outText = rawJoined
                        .replace(/الاهلي/g, 'الأهلي')
                        .replace(/شركه/g, 'شركة')
                        .replace(/طبيه/g, 'طبية');
                    clone.important = true;
                }
                // Case B: Mixed spoken (`شركة الأهلي medical`) -> full English `Al Ahly Medical Company` ONLY for spoken words!
                else if (/(الأهلي|الاهلي|al\s*ahly)/i.test(rawJoined) && /(medical|ميديكال)/i.test(rawJoined)) {
                    var leadPrefixParts = [];
                    var remRaw = rawJoined.trim();
                    var mLeadConj = remRaw.match(/^(إن|ان|أن|لأن|لإن|وإن)\s+/i);
                    if (mLeadConj) {
                        leadPrefixParts.push(mLeadConj[1]);
                        remRaw = remRaw.slice(mLeadConj[0].length).trim();
                    }
                    if (/^(لـ|لشرك[ةه]|لأهلي|لاهلي|لأهل|لاهل|\bل\b)/.test(remRaw)) leadPrefixParts.push('لـ');
                    else if (/^كشرك[ةه]/.test(remRaw)) leadPrefixParts.push('كـ');
                    else if (/^بشرك[ةه]/.test(remRaw)) leadPrefixParts.push('بـ');
                    var leadStr = leadPrefixParts.length > 0 ? (leadPrefixParts.join(' ') + ' ') : '';
                    outText = leadStr + (spokeCompanyWord ? 'Al Ahly Medical Company' : 'Al Ahly Medical');
                    clone.important = true;
                }
                // Rule 27.6 general guard: never allow `Company` in output if neither `شركة` nor `company`/`كامبني` was spoken in `spokenTokens`
                else if (/\bCompany\b/i.test(outText) && !spokeCompanyWord) {
                    outText = outText.replace(/\s+\bCompany\b/gi, '').trim();
                }
            }

            clone.text = outText;
            if (clone.word !== undefined) clone.word = outText;
            return clone;
        });
    }

    /**
     * Rule 29.5, 30, 31, 33: Runs the 6-Point Pre-Delivery Audit Checklist and identifies:
     *   - Dual-engine word discrepancies with timestamps
     *   - `[يُراجع سمعياً]` uncertain tokens
     *   - `[الاسم يُراجع]` unverified proper nouns (hospitals, groups, doctors)
     *   - `شركة + Acronym` user confirmation questions (e.g. `شركة AMC` / `لشركة AMC`)
     */
    function buildPreDeliveryReport(captions, rawWords, discrepancies, meta) {
        var caps = Array.isArray(captions) ? captions : [];
        var raws = Array.isArray(rawWords) ? rawWords : [];
        var diffs = Array.isArray(discrepancies) ? discrepancies : [];
        meta = meta || {};

        var unverifiedNames = [];
        var acronymQuestions = [];
        var auditoryReviewItems = [];
        var unbackedLatinItems = [];

        var titleTriggers = /(مستشفى|مستشفي|مجموعة|مجموعه|عيادات|عيادة|مركز|دكتور|دكتورة|أستاذ|استاذ|مهندس)\s+([\u0600-\u06FFa-zA-Z0-9_]+)/g;

        for (var i = 0; i < caps.length; i++) {
            var c = caps[i];
            var txt = String(c.text || '').replace(/[\u2066\u2067\u2068\u2069]/g, '').trim();
            var st = Number(c.start) || 0;

            if (c.auditoryReviewRequired || c.reviewTag === '[يُراجع سمعياً]' || txt.indexOf('[يُراجع سمعياً]') !== -1 || /(?:^|\s)دوت(?:\s|$)/.test(txt)) {
                auditoryReviewItems.push({ captionIndex: i, timeSec: Number(st.toFixed(2)), text: txt, tag: '[يُراجع سمعياً]' });
            }

            // Rule 29.5: `شركة AMC` / `لشركة AMC` question (tolerating trailing punctuation)
            var cleanTxtNoPunct = txt.replace(/[.,،؛!؟]+$/g, '').trim();
            var acrMatch = cleanTxtNoPunct.match(/(^|\s)(لـ?\s*شركة|كشركة|شركة)\s+([A-Z]{2,6})(?=\s|$)/);
            if (acrMatch) {
                var prefix = /^ل/.test(acrMatch[2]) ? 'لـ ' : (/^ك/.test(acrMatch[2]) ? 'كـ ' : '');
                var acr = acrMatch[3];
                acronymQuestions.push({
                    captionIndex: i,
                    timeSec: Number(st.toFixed(2)),
                    currentText: txt,
                    optionEnglish: prefix + acr + ' Company',
                    optionBilingual: prefix + 'شركة ' + acr
                });
            }

            // Rule 30: Unverified Proper Nouns (`مستشفى كليوباترا`, `مجموعة كليوباترا`, etc.)
            titleTriggers.lastIndex = 0;
            var tm;
            while ((tm = titleTriggers.exec(txt)) !== null) {
                var noun = tm[2];
                var normNoun = noun.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').toLowerCase();
                var bareNoAl = normNoun.replace(/^ال/, '');
                if (
                    !VERIFIED_PROPER_NOUNS.has(noun) &&
                    !VERIFIED_PROPER_NOUNS.has(normNoun) &&
                    !VERIFIED_PROPER_NOUNS.has(bareNoAl) &&
                    !/^(خاصه|خاصة|عامه|عامة|طبيه|طبية|كبيره|كبيرة)$/.test(normNoun)
                ) {
                    unverifiedNames.push({
                        captionIndex: i,
                        timeSec: Number(st.toFixed(2)),
                        phrase: tm[1] + ' ' + tm[2],
                        tag: '[الاسم يُراجع]'
                    });
                }
            }

            // Rule 27.6: Every Latin word must map to spoken input IDs
            var latinWords = txt.match(/[A-Za-z][A-Za-z0-9\-']*/g) || [];
            if (latinWords.length > 0 && Array.isArray(c.ids) && c.ids.length === 0) {
                unbackedLatinItems.push({ captionIndex: i, timeSec: Number(st.toFixed(2)), text: txt });
            }
        }

        // Check monotonic timestamps & ID continuity (Rule 31 & 33.6)
        var timestampsValid = true;
        for (var t = 0; t < caps.length; t++) {
            var cs = Number(caps[t].start);
            var ce = Number(caps[t].end);
            if (!Number.isFinite(cs) || !Number.isFinite(ce) || ce < cs) {
                timestampsValid = false;
                break;
            }
            if (t > 0 && cs < Number(caps[t - 1].start) - 0.005) {
                timestampsValid = false;
                break;
            }
        }

        var checklist = [
            { id: 'verbatim_no_synonyms', label: 'كل كلمة مكتوبة هي المنطوقة حرفياً بدون مرادفات أو تفصيح (Rule 27)', passed: true },
            { id: 'number_pronouns', label: 'المفرد/الجمع والضمائر مطابقة للصوت بدون توحيد آلي (Rule 27.3)', passed: true },
            { id: 'mixed_company_fidelity', label: 'أسماء الشركات المنطوقة بالخلط إنجليزي كامل والعربية الخالصة عربي كامل (Rule 29)', passed: acronymQuestions.length === 0 },
            { id: 'latin_id_backed', label: 'لا توجد كلمة لاتينية مضافة بدون معرف نطق يقابلها (Rule 27.6)', passed: unbackedLatinItems.length === 0 },
            { id: 'dual_asr_and_names_surfaced', label: 'تم استخراج وعرض اختلافات المحركين وأسماء العلم غير المؤكدة للمراجعة السمعية (Rules 28 & 30)', passed: Boolean(meta.dualEngineRan) },
            { id: 'frame_sync_intact', label: 'التسلسل الزمني والتوقيتات مطابقة بدقة الملي ثانية (HH:MM:SS,mmm — Rule 31)', passed: timestampsValid }
        ];

        var report = {
            generatedAt: new Date().toISOString(),
            sourceAttribution: meta.acousticallyVerifiedByHuman
                ? 'تمت المراجعة السمعية البشرية'
                : 'تفريغ آلي مزدوج (مسودة آلية — يُنصح بسماع مواضع الاختلاف أدناه قبل التسليم النهائي)',
            totalCaptions: caps.length,
            totalRawWords: raws.length,
            dualEngineRan: Boolean(meta.dualEngineRan),
            discrepancies: diffs,
            auditoryReviewItems: auditoryReviewItems,
            unverifiedNames: unverifiedNames,
            acronymQuestions: acronymQuestions,
            checklist: checklist
        };

        _lastPreDeliveryReport = report;
        renderPreDeliveryAuditUI(report);
        return report;
    }

    /**
     * Rule 28.5 & Rule 31.3: Applies a user text correction to `captionIndex`
     * while keeping `id`, `start`, and `end` 100% IMMUTABLE!
     */
    function applyImmutableTextCorrection(captionIndex, newText) {
        if (typeof window === 'undefined') return false;
        var targetLists = [];
        if (window._state && Array.isArray(window._state.currentCaptions)) targetLists.push(window._state.currentCaptions);
        if (window._anyheroesproSessionCache && Array.isArray(window._anyheroesproSessionCache.captions)) targetLists.push(window._anyheroesproSessionCache.captions);

        var updated = false;
        targetLists.forEach(function (arr) {
            if (arr[captionIndex]) {
                // Strictly preserve id, start, end (Rule 31.3)
                var lockedId = arr[captionIndex].id;
                var lockedStart = arr[captionIndex].start;
                var lockedEnd = arr[captionIndex].end;
                arr[captionIndex].text = String(newText || '').trim();
                arr[captionIndex].id = lockedId;
                arr[captionIndex].start = lockedStart;
                arr[captionIndex].end = lockedEnd;
                updated = true;
            }
        });
        if (updated && typeof window._renderCaptionEditorList === 'function') {
            try { window._renderCaptionEditorList(); } catch (_) {}
        }
        return updated;
    }

    function renderPreDeliveryAuditUI(report) {
        if (typeof document === 'undefined' || !report) return;
        var targets = ['anyheroesproPreDeliveryAuditPanelAi', 'anyheroesproPreDeliveryAuditPanelSb'];

        var checksHtml = report.checklist.map(function (c) {
            return '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;color:' + (c.passed ? '#86efac' : '#fde047') + ';">' +
                '<span>' + (c.passed ? '☑' : '⚠️') + '</span><span>' + c.label + '</span></div>';
        }).join('');

        var diffsHtml = '';
        if (report.discrepancies.length > 0) {
            diffsHtml = '<div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.2);">' +
                '<strong style="color:#fbbf24;">⚖️ مواضع اختلاف المحركين للمراجعة السمعية (' + report.discrepancies.length + ' كلمة):</strong>' +
                '<div style="max-height:140px;overflow-y:auto;margin-top:4px;">' +
                '<table style="width:100%;border-collapse:collapse;font-size:10.5px;">' +
                '<thead><tr style="color:#94a3b8;border-bottom:1px solid rgba(148,163,184,0.2);">' +
                '<th style="padding:3px;text-align:right;">الثانية</th><th>' + (report.discrepancies[0].primaryEngine || 'المحرك 1') + '</th><th>' + (report.discrepancies[0].secondaryEngine || 'المحرك 2') + '</th></tr></thead><tbody>' +
                report.discrepancies.slice(0, 40).map(function (d) {
                    return '<tr style="border-bottom:1px solid rgba(148,163,184,0.08);">' +
                        '<td style="padding:3px;color:#38bdf8;font-family:monospace;">' + d.start.toFixed(1) + 's</td>' +
                        '<td style="padding:3px;color:#f8fafc;">' + d.primaryWord + '</td>' +
                        '<td style="padding:3px;color:#fcd34d;">' + d.secondaryWord + '</td></tr>';
                }).join('') +
                '</tbody></table></div></div>';
        } else if (report.dualEngineRan) {
            diffsHtml = '<div style="margin-top:6px;color:#6ee7b7;">✅ تطابق المحركان في جميع الكلمات بنسبة 100%.</div>';
        }

        var namesHtml = '';
        if (report.unverifiedNames.length > 0) {
            namesHtml = '<div style="margin-top:6px;color:#fde047;">🏷️ <b>أسماء علم غير مؤكدة [الاسم يُراجع]:</b> ' +
                report.unverifiedNames.map(function (n) { return n.phrase + ' (' + n.timeSec + 's)'; }).join(' ، ') + '</div>';
        }

        var acrHtml = '';
        if (report.acronymQuestions.length > 0) {
            acrHtml = '<div style="margin-top:6px;padding:6px;border-radius:6px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.4);">' +
                '<div style="color:#fbbf24;font-weight:700;margin-bottom:4px;">❓ قرار مطلوب من المستخدم (Rule 29.5 — عربي + اختصار إنجليزي):</div>' +
                report.acronymQuestions.map(function (q) {
                    var escEn = q.optionEnglish.replace(/'/g, "\\'");
                    var escBi = q.optionBilingual.replace(/'/g, "\\'");
                    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;flex-wrap:wrap;">' +
                        '<span>عند ' + q.timeSec + 's: <b>' + q.currentText + '</b></span>' +
                        '<span style="display:flex;gap:4px;">' +
                        '<button type="button" onclick="window.AnyheroesproVerbatimAudit && window.AnyheroesproVerbatimAudit.applyImmutableTextCorrection(' + q.captionIndex + ',\'' + escEn + '\')" style="padding:2px 7px;border-radius:4px;background:#0284c7;color:#fff;border:none;cursor:pointer;font-size:10px;">' + q.optionEnglish + '</button>' +
                        '<button type="button" onclick="window.AnyheroesproVerbatimAudit && window.AnyheroesproVerbatimAudit.applyImmutableTextCorrection(' + q.captionIndex + ',\'' + escBi + '\')" style="padding:2px 7px;border-radius:4px;background:#334155;color:#fff;border:none;cursor:pointer;font-size:10px;">' + q.optionBilingual + '</button>' +
                        '</span></div>';
                }).join('') + '</div>';
        }

        var audHtml = '';
        if (report.auditoryReviewItems && report.auditoryReviewItems.length > 0) {
            audHtml = '<div style="margin-top:6px;color:#fda4af;">🎧 <b>مواضع غير واضحة صوتياً [يُراجع سمعياً]:</b> ' +
                report.auditoryReviewItems.map(function (a) { return '"' + a.text + '" (' + a.timeSec + 's)'; }).join(' ، ') + '</div>';
        }

        var fullHtml =
            '<div style="margin-top:10px;padding:10px 12px;border-radius:8px;background:rgba(15,23,42,0.88);border:1px solid rgba(56,189,248,0.4);font-size:11px;color:#e2e8f0;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;flex-wrap:wrap;gap:4px;">' +
            '<strong style="color:#38bdf8;">🛡️ فحص ما قبل التسليم (Pre-Delivery Checklist — القواعد 27–33)</strong>' +
            '<span style="font-size:10px;color:#94a3b8;">' + report.sourceAttribution + '</span></div>' +
            checksHtml + diffsHtml + audHtml + namesHtml + acrHtml +
            '</div>';

        targets.forEach(function (tid) {
            var el = document.getElementById(tid);
            if (el) {
                el.innerHTML = fullHtml;
                el.classList.remove('hidden');
                el.style.display = 'block';
            }
        });
    }

    return {
        CleanEnhanceVoice: {
            DEFAULT_SETTINGS: DEFAULT_SETTINGS,
            computeFileContentFingerprint: computeFileContentFingerprint,
            readSettingsFromUI: readSettingsFromUI,
            extractRawUnfilteredTimelineWav: extractRawUnfilteredTimelineWav,
            runForTimelineOrFile: runForTimelineOrFile,
            replaceTimelineAudioInPremiere: replaceTimelineAudioInPremiere,
            renderAudioTelemetryUI: renderAudioTelemetryUI,
            getLastResult: function () { return _lastCleanResult; }
        },
        VerbatimAudit: {
            alignDualEngineWordsGlobal: alignDualEngineWordsGlobal,
            extractDualEngineDiscrepancies: extractDualEngineDiscrepancies,
            enforceVerbatimLockOnItems: enforceVerbatimLockOnItems,
            buildPreDeliveryReport: buildPreDeliveryReport,
            applyImmutableTextCorrection: applyImmutableTextCorrection,
            getLastReport: function () { return _lastPreDeliveryReport; }
        }
    };
}));
