/**
 * ============================================================================
 * anyheroespro LAB — MULTI-ENGINE ASR & GOLDEN-RULES ORCHESTRATOR (v1.0)
 * ============================================================================
 * Unifies:
 *   1. Instant Zero-AME Timeline WAV Extraction (16kHz Mono PCM RIFF/WAVE +
 *      Vocal Bandpass 80Hz-8kHz + DynAudNorm) — eliminates 30s/300s AME hangs.
 *   2. Four Real ASR Engines for Arabic + Bilingual English/Egyptian Speech:
 *      - `super_intelligence`    : Deepgram Nova-3 (with Vertex Gemini fallback)
 *      - `fal_whisper_v3`        : FAST — Fal Whisper v3 (`fal-ai/whisper`)
 *      - `scribe_v2`             : RECOMMENDED — ElevenLabs Scribe v2 (`fal-ai/elevenlabs/speech-to-text/scribe-v2`)
 *      - `local_whisper_large_v3`: PRIVATE — Local Whisper (`large-v3` via faster-whisper / whisper-cli)
 *   3. 100% anyheroespro Intelligence Multi-Tier Parallel Gemini 2.5 Pro Verification
 *      (20 / 40 / 60 parallel workers + Option 5 Smart Rules + Bilingual Dict +
 *      Zero Franco + Zero Orphans + Strict Entity Boundaries) on ALL engines.
 *   4. Optional Dual-Engine Parallel Comparison (`Promise.all([Deepgram, Secondary])`
 *      -> Acoustic Arbitration inside parallel Gemini 2.5 Pro workers).
 *   5. Strict Caption Scope Isolation: Studio/anyheroespro Chat captions bind ONLY to
 *      `AnyheroesproSharedState.setChatCaptions(...)` without overwriting `#tabSuperAnyheroespro`.
 * ============================================================================
 */
(function () {
    'use strict';

    var WORKSPACE_WHISPER_SCRIPT = '';

    function getRequiredFalKeyFromKeystore() {
        try {
            if (typeof process !== 'undefined' && process.env && typeof process.env.FAL_KEY === 'string' && process.env.FAL_KEY.trim().indexOf(':') !== -1) {
                return process.env.FAL_KEY.trim();
            }
            if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.requireFalKey === 'function') {
                return window.AnyheroesproKeystore.requireFalKey();
            }
            if (typeof loadKeys === 'function') {
                var lk = loadKeys();
                if (lk && typeof lk.fal === 'string' && lk.fal.trim()) {
                    return lk.fal.trim();
                }
            }
            var n = getNodeDeps();
            var crypto = (typeof window !== 'undefined' && window.require) ? window.require('crypto') : require('crypto');
            var home = n.os.homedir();
            var hostUser = n.os.hostname() + '_' + n.os.userInfo().username;
            var candidates = [
                { file: n.path.join(home, '.anyheroespro', 'keys.enc'), seed: 'Anyheroespro_v2_' + hostUser },
                { file: n.path.join(home, '.anyheroespro', 'keys.enc'), seed: 'Anyheroespro_v2_' + hostUser }
            ];
            for (var i = 0; i < candidates.length; i++) {
                var c = candidates[i];
                if (n.fs.existsSync(c.file)) {
                    var stored = JSON.parse(n.fs.readFileSync(c.file, 'utf8'));
                    var derived = crypto.createHash('sha256').update(c.seed).digest();
                    var decipher = crypto.createDecipheriv('aes-256-gcm', derived, Buffer.from(stored.iv, 'hex'));
                    decipher.setAuthTag(Buffer.from(stored.tag, 'hex'));
                    var dec = decipher.update(stored.data, 'hex', 'utf8') + decipher.final('utf8');
                    var parsed = JSON.parse(dec);
                    if (parsed && typeof parsed.fal === 'string' && parsed.fal.trim()) {
                        return parsed.fal.trim();
                    }
                }
            }
            var appData = (typeof process !== 'undefined' && process.env && process.env.APPDATA) || n.path.join(home, 'AppData', 'Roaming');
            var cvpSettings = '';
            if (n.fs.existsSync(cvpSettings)) {
                var cvpObj = JSON.parse(n.fs.readFileSync(cvpSettings, 'utf8'));
                var cvpK = String((cvpObj && (cvpObj.falApiKey || cvpObj.userFalApiKey || cvpObj.falKey)) || '').trim();
                if (cvpK) return cvpK;
            }
        } catch (err) {
            if (err && err.message && err.message.indexOf('مفتاح fal.ai') !== -1) throw err;
        }
        throw new Error('مفتاح fal.ai غير موجود في المخزن المشفر (Keystore). يرجى إدخال المفتاح في الإعدادات أولاً.');
    }

    var ENGINE_CATALOG = Object.freeze({
        super_intelligence: {
            id: 'super_intelligence',
            studioId: 'super-intelligence',
            labelAr: '1. سوبر إنتليجنس (Super Intelligence — Deepgram Nova-3 + Gemini 2.5 Pro)',
            labelShort: 'Super Intelligence (Deepgram Nova-3)',
            badge: 'PRIMARY 👑'
        },
        fal_whisper_v3: {
            id: 'fal_whisper_v3',
            studioId: 'fal-whisper-v3',
            labelAr: '2. FAST — Fal Whisper v3 (+ قواعد anyheroespro إنتليجنس الذهبية)',
            labelShort: 'FAST — Fal Whisper v3',
            badge: 'FAST ⚡'
        },
        scribe_v2: {
            id: 'scribe_v2',
            studioId: 'fal-scribe-v2',
            labelAr: '3. RECOMMENDED — Scribe v2 (+ قواعد anyheroespro إنتليجنس الذهبية)',
            labelShort: 'RECOMMENDED — Scribe v2',
            badge: 'RECOMMENDED 🎯'
        },
        local_whisper_large_v3: {
            id: 'local_whisper_large_v3',
            studioId: 'local-whisper',
            labelAr: '4. PRIVATE — Local Whisper large-v3 (+ قواعد anyheroespro إنتليجنس الذهبية)',
            labelShort: 'PRIVATE — Local Whisper (large-v3)',
            badge: 'PRIVATE 🔒'
        }
    });

    function getNodeDeps() {
        var req = (typeof window !== 'undefined' && window.require) ||
            (typeof cep_node !== 'undefined' && cep_node.require) ||
            (typeof require === 'function' ? require : null);
        if (!req) throw new Error('Node.js require is unavailable in CEP context');
        return {
            fs: req('fs'),
            path: req('path'),
            os: req('os'),
            https: req('https'),
            http: req('http'),
            url: req('url'),
            cp: req('child_process')
        };
    }

    function normalizeEngineId(rawEngine) {
        if (!rawEngine) return null;
        var s = String(rawEngine).trim().toLowerCase();
        if (!s || s === 'ask' || s === 'prompt' || s === 'choose') return null;

        if (
            s === 'super_intelligence' || s === 'super-intelligence' || s === 'si' ||
            s === 'deepgram' || s === 'nova-3' || s === 'nova3' ||
            s.indexOf('سوبر انتليجنس') !== -1 || s.indexOf('سوبر إنتليجنس') !== -1 ||
            s.indexOf('anyheroespro انتليجنس') !== -1 || s.indexOf('ديب جرام') !== -1 ||
            s === '1'
        ) {
            return 'super_intelligence';
        }
        if (
            s === 'fal_whisper_v3' || s === 'fal-whisper-v3' || s === 'whisper_v3' ||
            s === 'whisper-v3' || s === 'fal_whisper' || s === 'fast' ||
            (s.indexOf('fal') !== -1 && s.indexOf('whisper') !== -1) ||
            s.indexOf('ويسبير فال') !== -1 || s.indexOf('فال ويسبير') !== -1 ||
            s === '2'
        ) {
            return 'fal_whisper_v3';
        }
        if (
            s === 'scribe_v2' || s === 'fal-scribe-v2' || s === 'scribe-v2' ||
            s === 'scribe' || s === 'elevenlabs' || s === 'recommended' ||
            s.indexOf('سكرايب') !== -1 ||
            s === '3'
        ) {
            return 'scribe_v2';
        }
        if (
            s === 'local_whisper_large_v3' || s === 'local-whisper' || s === 'local_whisper' ||
            s === 'whisper_local' || s === 'large-v3' || s === 'large_v3' || s === 'private' ||
            s.indexOf('لوكال') !== -1 || s.indexOf('محلي') !== -1 ||
            (s.indexOf('local') !== -1 && s.indexOf('whisper') !== -1) ||
            s === '4'
        ) {
            return 'local_whisper_large_v3';
        }
        return null;
    }

    function detectEngineFromUserText(text) {
        if (!text) return null;
        var raw = String(text);
        var lower = raw.toLowerCase();
        var normAr = raw
            .replace(/[أإآ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .toLowerCase();

        if (/(scribe\s*v?2|سكرايب)/i.test(normAr)) return 'scribe_v2';
        if (/(local\s*whisper|whisper\s*local|large[\s_-]*v3|لوكال\s*ويسبير|ويسبير\s*محلي|المحلي)/i.test(normAr)) return 'local_whisper_large_v3';
        if (/(fal\s*whisper|whisper\s*v3|فال\s*ويسبير|ويسبير\s*3|fast\s*whisper)/i.test(normAr)) return 'fal_whisper_v3';
        if (/(super\s*intelligence|deepgram|nova[\s_-]*3|سوبر\s*انتليجنس|anyheroespro\s*انتليجنس|ديب\s*جرام)/i.test(normAr)) return 'super_intelligence';

        // Standalone numeric reply after prompt ("1" / "2" / "3" / "4" or "رقم 2" / "الخيار 3")
        var numMatch = normAr.trim().match(/^(?:رقم\s*|الخيار\s*|خيار\s*|اختار\s*)?([1-4]|[١-٤])$/);
        if (numMatch) {
            var digit = numMatch[1]
                .replace('١', '1')
                .replace('٢', '2')
                .replace('٣', '3')
                .replace('٤', '4');
            return normalizeEngineId(digit);
        }
        if (lower.indexOf('whisper') !== -1 && lower.indexOf('local') === -1) return 'fal_whisper_v3';
        return null;
    }

    function resolveFfmpegBin() {
        var n = getNodeDeps();
        if (typeof window._findFFmpeg === 'function') {
            var b = window._findFFmpeg();
            if (b) return b;
        }
        var candidates = [
            'C:\\ffmpeg\\bin\\ffmpeg.exe',
            'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe',
            n.path.join(n.os.homedir(), 'scoop', 'shims', 'ffmpeg.exe')
        ];
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (n.fs.existsSync(candidates[i])) return candidates[i];
            } catch (_) {}
        }
        return 'ffmpeg';
    }

    function runExecFile(bin, args, timeoutMs) {
        var n = getNodeDeps();
        var finalArgs = Array.isArray(args) ? args.slice() : [];
        if (String(bin || '').toLowerCase().indexOf('ffmpeg') !== -1 && finalArgs.indexOf('-nostats') === -1) {
            finalArgs = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats'].concat(finalArgs);
        }
        return new Promise(function (resolve, reject) {
            n.cp.execFile(bin, finalArgs, {
                timeout: timeoutMs || 240000,
                maxBuffer: 32 * 1024 * 1024,
                windowsHide: true
            }, function (err, stdout, stderr) {
                if (err) {
                    if (err.message) {
                        err.message = String(err.message)
                            .replace(/Command failed:[^\n]*\n?/gi, '')
                            .replace(/(?:size|frame)=\s*[^\r\n]+/gi, '')
                            .replace(/\[in#\d+\][^\r\n]+/gi, '')
                            .trim() || 'FFmpeg execution failed';
                    }
                    err.stderr = stderr;
                    err.stdout = stdout;
                    reject(err);
                } else {
                    resolve({ stdout: stdout || '', stderr: stderr || '' });
                }
            });
        });
    }

    function evalPremiereScriptWithTimeout(script, timeoutMs) {
        return new Promise(function (resolve) {
            var done = false;
            var timer = setTimeout(function () {
                if (done) return;
                done = true;
                resolve('');
            }, timeoutMs || 6000);

            try {
                var csi = window.csInterface || (typeof CSInterface !== 'undefined' ? new CSInterface() : null);
                if (csi && typeof csi.evalScript === 'function') {
                    csi.evalScript(script, function (res) {
                        if (done) return;
                        done = true;
                        clearTimeout(timer);
                        resolve(res || '');
                    });
                    return;
                }
                if (window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === 'function') {
                    window.__adobe_cep__.evalScript(script, function (res) {
                        if (done) return;
                        done = true;
                        clearTimeout(timer);
                        resolve(res || '');
                    });
                    return;
                }
            } catch (_) {}
            if (!done) {
                done = true;
                clearTimeout(timer);
                resolve('');
            }
        });
    }

    /**
     * Ensures canonical 44-byte RIFF/WAVE PCM header (formatTag=1, channels=1,
     * sampleRate=16000, bitsPerSample=16, blockAlign=2) with exact data byte length,
     * stripping any non-standard LIST/INFO/JUNK metadata chunks if FFmpeg wrote any.
     */
    function normalizeCanonicalRiffWavHeader(wavPath) {
        var n = getNodeDeps();
        var buf = n.fs.readFileSync(wavPath);
        if (buf.length < 44) return;
        if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') return;

        // Locate 'fmt ' and 'data' chunks
        var pos = 12;
        var fmtChunk = null;
        var dataOffset = -1;
        var dataSize = 0;
        while (pos + 8 <= buf.length) {
            var id = buf.toString('latin1', pos, pos + 4);
            var sz = buf.readUInt32LE(pos + 4);
            var bodyStart = pos + 8;
            if (id === 'fmt ' && sz >= 16 && bodyStart + 16 <= buf.length) {
                fmtChunk = buf.slice(bodyStart, bodyStart + 16);
            } else if (id === 'data') {
                dataOffset = bodyStart;
                dataSize = (sz === 0xffffffff || bodyStart + sz > buf.length)
                    ? (buf.length - bodyStart)
                    : sz;
                break;
            }
            if (sz === 0xffffffff) break;
            pos = bodyStart + sz + (sz & 1);
        }

        if (!fmtChunk || dataOffset < 0) return;
        // If already canonical 44-byte header with exact size, nothing to rewrite
        if (dataOffset === 44 && buf.readUInt32LE(40) === dataSize && buf.readUInt32LE(4) === (36 + dataSize)) {
            return;
        }

        var pcmBytes = buf.slice(dataOffset, dataOffset + dataSize);
        // Ensure sample alignment (blockAlign = 2 bytes for 16-bit mono)
        var alignedLen = pcmBytes.length - (pcmBytes.length % 2);
        var hdr = Buffer.alloc(44);
        hdr.write('RIFF', 0, 'latin1');
        hdr.writeUInt32LE(36 + alignedLen, 4);
        hdr.write('WAVE', 8, 'latin1');
        hdr.write('fmt ', 12, 'latin1');
        hdr.writeUInt32LE(16, 16);
        hdr.writeUInt16LE(1, 20);      // PCM = 1
        hdr.writeUInt16LE(1, 22);      // Mono = 1
        hdr.writeUInt32LE(16000, 24);  // 16000 Hz
        hdr.writeUInt32LE(32000, 28);  // byteRate = 16000 * 2
        hdr.writeUInt16LE(2, 32);      // blockAlign = 2
        hdr.writeUInt16LE(16, 34);     // bitsPerSample = 16
        hdr.write('data', 36, 'latin1');
        hdr.writeUInt32LE(alignedLen, 40);

        n.fs.writeFileSync(wavPath, Buffer.concat([hdr, pcmBytes.slice(0, alignedLen)]));
    }

    async function collectActiveTimelineAudioSegments(opts) {
        opts = opts || {};
        var n = getNodeDeps();
        var seqName = 'Sequence';
        var seqDuration = Number(opts.expectedDurationSec) || 0;
        var frameRate = 25;
        var clips = [];

        // Fast pure-DOM ExtendScript scan (<80ms, ZERO Adobe Media Encoder / app.encoder!)
        var fastDomScanScript = '(function(){' +
            'try {' +
            '  var seq = app.project.activeSequence;' +
            '  if (!seq && app.project.sequences && app.project.sequences.numSequences > 0) seq = app.project.sequences[0];' +
            '  if (!seq) return JSON.stringify({ success: false });' +
            '  var TICKS = 254016000000;' +
            '  var dur = 0;' +
            '  try { if (seq.end) dur = parseFloat(seq.end.ticks || seq.end) / TICKS; } catch(_){}' +
            '  var tb = parseFloat(seq.timebase) || 0;' +
            '  var fps = tb > 120 ? (Math.round((TICKS / tb) * 1000) / 1000) : (tb > 0 ? tb : 25);' +
            '  var collectTrack = function(tr) {' +
            '    var arr = [];' +
            '    if (!tr || !tr.clips) return arr;' +
            '    for (var c = 0; c < tr.clips.numItems; c++) {' +
            '      var cl = tr.clips[c];' +
            '      if (!cl || !cl.projectItem || typeof cl.projectItem.getMediaPath !== "function") continue;' +
            '      var mp = cl.projectItem.getMediaPath();' +
            '      if (!mp) continue;' +
            '      var st = Number(cl.start.seconds) || 0;' +
            '      var en = Number(cl.end.seconds) || 0;' +
            '      var inp = Number(cl.inPoint.seconds) || 0;' +
            '      var outp = Number(cl.outPoint.seconds) || 0;' +
            '      var wall = Math.max(0.001, en - st);' +
            '      var src = Math.max(0.001, outp - inp);' +
            '      var spd = Math.abs(src / wall - 1) > 0.02 ? (src / wall) : 1;' +
            '      arr.push({ mediaPath: mp, start: st, end: en, inPoint: inp, speed: spd });' +
            '    }' +
            '    return arr;' +
            '  };' +
            '  var chosen = [];' +
            '  for (var a = 0; a < seq.audioTracks.numTracks; a++) {' +
            '    var aArr = collectTrack(seq.audioTracks[a]);' +
            '    if (aArr.length > 0) { chosen = aArr; break; }' +
            '  }' +
            '  if (chosen.length === 0) {' +
            '    for (var v = 0; v < seq.videoTracks.numTracks; v++) {' +
            '      var vArr = collectTrack(seq.videoTracks[v]);' +
            '      if (vArr.length > 0) { chosen = vArr; break; }' +
            '    }' +
            '  }' +
            '  return JSON.stringify({ success: true, sequenceName: String(seq.name || "Sequence"), duration: dur, frameRate: fps, clips: chosen });' +
            '} catch(e) { return JSON.stringify({ success: false, error: String(e) }); }' +
            '})()';

        var rawStr = await evalPremiereScriptWithTimeout(fastDomScanScript, 4000);
        if (rawStr) {
            try {
                var parsed = JSON.parse(rawStr);
                if (parsed && parsed.success) {
                    seqName = parsed.sequenceName || seqName;
                    seqDuration = Number(parsed.duration || seqDuration) || seqDuration;
                    frameRate = Number(parsed.frameRate || 25) || 25;
                    if (Array.isArray(parsed.clips)) {
                        clips = parsed.clips;
                    }
                }
            } catch (_) {}
        }

        // Fallback to AnyheroesproSharedState snapshot if ExtendScript was busy
        if (clips.length === 0 && window.AnyheroesproSharedState) {
            var snap = window.AnyheroesproSharedState.getSnapshot();
            if (snap && snap.activeSequence) {
                seqName = snap.activeSequence.name || seqName;
                seqDuration = Number(snap.activeSequence.durationSec || seqDuration) || seqDuration;
                frameRate = Number(snap.activeSequence.fps || frameRate) || frameRate;
                var allAud = Array.isArray(snap.activeSequence.audioClips) ? snap.activeSequence.audioClips : [];
                var a1Only = allAud.filter(function (c) { return Number(c.trackIndex || 0) === 0; });
                var srcArr = a1Only.length > 0 ? a1Only : (allAud.length > 0 ? allAud : (snap.activeSequence.videoClips || []));
                clips = srcArr.map(function (c) {
                    return {
                        mediaPath: c.mediaPath || '',
                        start: Number(c.timelineStart !== undefined ? c.timelineStart : c.start) || 0,
                        end: Number(c.timelineEnd !== undefined ? c.timelineEnd : c.end) || 0,
                        inPoint: Number(c.sourceStart !== undefined ? c.sourceStart : c.inPoint) || 0,
                        speed: Number(c.speed) > 0 ? Number(c.speed) : 1
                    };
                });
            }
        }

        var n = getNodeDeps();
        clips = clips.filter(function (c) {
            return c.mediaPath && c.end > c.start + 0.01 && n.fs.existsSync(c.mediaPath);
        });
        clips.sort(function (a, b) { return a.start - b.start; });

        var maxClipEnd = clips.reduce(function (m, c) { return Math.max(m, c.end); }, 0);
        if (!seqDuration || seqDuration <= 0) seqDuration = maxClipEnd || 10;

        var rangeStart = (opts.useInOutRange && Number.isFinite(Number(opts.inPointSec)) && Number(opts.inPointSec) > 0)
            ? Number(opts.inPointSec)
            : 0;
        var rangeEnd = (opts.useInOutRange && Number.isFinite(Number(opts.outPointSec)) && Number(opts.outPointSec) > rangeStart)
            ? Number(opts.outPointSec)
            : seqDuration;

        return {
            seqName: seqName,
            frameRate: frameRate,
            seqDuration: seqDuration,
            rangeStart: rangeStart,
            rangeEnd: Math.max(rangeStart + 0.25, rangeEnd),
            clips: clips
        };
    }

    /**
     * Extracts active Premiere timeline audio directly to `destWavPath` via FFmpeg
     * with 16000Hz Mono PCM_S16LE + Vocal Bandpass (80Hz-8kHz) + DynAudNorm,
     * bypassing Adobe Media Encoder 100%.
     */
    async function extractTimelineWavDirect(destWavPath, opts) {
        opts = opts || {};
        var n = getNodeDeps();
        var ffBin = resolveFfmpegBin();
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

        if (onProgress) {
            onProgress({ stage: 'exporting_audio', label: 'Extracting timeline audio directly via FFmpeg (Zero-AME)…', percent: 12 });
        }

        var info = await collectActiveTimelineAudioSegments(opts);
        var targetDur = Math.max(0.25, info.rangeEnd - info.rangeStart);
        var destDir = n.path.dirname(destWavPath);
        if (!n.fs.existsSync(destDir)) {
            n.fs.mkdirSync(destDir, { recursive: true });
        }

        var tempParts = [];
        var concatTxtPath = n.path.join(n.os.tmpdir(), 'anyheroespro_wav_concat_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) + '.txt');
        var goldenFilter = opts.rawAudio
            ? 'aresample=16000'
            : 'highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15:m=12.0:p=0.95';

        try {
            var cursor = info.rangeStart;
            var partIdx = 0;
            var sliceJobs = [];

            var queueSilenceJob = function (durSec) {
                if (durSec <= 0.015) return;
                var silPart = n.path.join(n.os.tmpdir(), 'anyheroespro_sil_' + Date.now() + '_' + (partIdx++) + '.wav');
                tempParts.push(silPart);
                sliceJobs.push(function () {
                    return runExecFile(ffBin, [
                        '-f', 'lavfi',
                        '-i', 'anullsrc=r=16000:cl=mono:d=' + durSec.toFixed(4),
                        '-ac', '1', '-ar', '16000', '-acodec', 'pcm_s16le',
                        '-y', silPart
                    ], 30000);
                });
            };

            for (var i = 0; i < info.clips.length; i++) {
                var clp = info.clips[i];
                if (clp.end <= cursor + 0.01) continue;
                if (clp.start >= info.rangeEnd - 0.01) break;

                var segStart = Math.max(cursor, clp.start);
                var segEnd = Math.min(info.rangeEnd, clp.end);
                if (segEnd - segStart <= 0.015) continue;

                if (segStart - cursor > 0.015) {
                    queueSilenceJob(segStart - cursor);
                }

                (function (cObj, sStart, sEnd, cPart) {
                    tempParts.push(cPart);
                    sliceJobs.push(async function () {
                        var spd = (cObj.speed && cObj.speed > 0) ? cObj.speed : 1;
                        var srcIn = Math.max(0, cObj.inPoint + (sStart - cObj.start) * spd);
                        var wallDur = sEnd - sStart;
                        var srcDur = wallDur * spd;
                        try {
                            var afChain = [];
                            if (Math.abs(spd - 1.0) > 0.015) {
                                var clampedSpd = Math.max(0.5, Math.min(2.0, spd));
                                afChain.push('atempo=' + clampedSpd.toFixed(4));
                            }
                            afChain.push('apad=whole_dur=' + wallDur.toFixed(4));
                            var sliceArgs = ['-vn', '-sn', '-dn'];
                            if (srcIn > 0.05) {
                                sliceArgs.push('-ss', srcIn.toFixed(4));
                            }
                            sliceArgs.push(
                                '-i', cObj.mediaPath,
                                '-map', '0:a:0?',
                                '-af', afChain.join(','),
                                '-t', wallDur.toFixed(4),
                                '-ac', '1', '-ar', '16000', '-acodec', 'pcm_s16le',
                                '-y', cPart
                            );
                            await runExecFile(ffBin, sliceArgs, 240000);
                        } catch (_) {
                            await runExecFile(ffBin, [
                                '-f', 'lavfi',
                                '-i', 'anullsrc=r=16000:cl=mono:d=' + wallDur.toFixed(4),
                                '-ac', '1', '-ar', '16000', '-acodec', 'pcm_s16le',
                                '-y', cPart
                            ], 30000);
                        }
                    });
                })(clp, segStart, segEnd, n.path.join(n.os.tmpdir(), 'anyheroespro_clp_' + Date.now() + '_' + (partIdx++) + '.wav'));

                cursor = segEnd;
            }

            if (info.rangeEnd - cursor > 0.015 || tempParts.length === 0) {
                queueSilenceJob(Math.max(0.05, info.rangeEnd - cursor));
            }

            // Execute clip audio extractions in parallel batches of 6 for <4s multi-clip export
            for (var bStart = 0; bStart < sliceJobs.length; bStart += 6) {
                var batch = sliceJobs.slice(bStart, bStart + 6).map(function (fn) { return fn(); });
                await Promise.all(batch);
            }

            if (onProgress) {
                onProgress({ stage: 'exporting_audio', label: 'Normalizing 16kHz vocal waveform (DynAudNorm)…', percent: 22 });
            }

            if (tempParts.length === 1) {
                await runExecFile(ffBin, [
                    '-i', tempParts[0],
                    '-af', goldenFilter,
                    '-t', targetDur.toFixed(4),
                    '-map_metadata', '-1',
                    '-fflags', '+bitexact',
                    '-ac', '1', '-ar', '16000', '-acodec', 'pcm_s16le',
                    '-y', destWavPath
                ], 90000);
            } else {
                var listBody = tempParts.map(function (p) {
                    return "file '" + p.replace(/\\/g, '/').replace(/'/g, "'\\''") + "'";
                }).join('\n');
                n.fs.writeFileSync(concatTxtPath, listBody, 'utf8');

                await runExecFile(ffBin, [
                    '-f', 'concat', '-safe', '0',
                    '-i', concatTxtPath,
                    '-af', goldenFilter,
                    '-t', targetDur.toFixed(4),
                    '-map_metadata', '-1',
                    '-fflags', '+bitexact',
                    '-ac', '1', '-ar', '16000', '-acodec', 'pcm_s16le',
                    '-y', destWavPath
                ], 120000);
            }

            normalizeCanonicalRiffWavHeader(destWavPath);
            var st = n.fs.statSync(destWavPath);
            return {
                ok: true,
                audioPath: destWavPath.replace(/\\/g, '/'),
                sizeBytes: st.size,
                durationSec: targetDur,
                seqName: info.seqName,
                frameRate: info.frameRate
            };
        } finally {
            for (var t = 0; t < tempParts.length; t++) {
                try { if (n.fs.existsSync(tempParts[t])) n.fs.unlinkSync(tempParts[t]); } catch (_) {}
            }
            try { if (n.fs.existsSync(concatTxtPath)) n.fs.unlinkSync(concatTxtPath); } catch (_) {}
        }
    }

    /**
     * Direct hook for LegacyChatStudio's `window.__anyheroesproExtractActiveTimelineAudio`
     * in `9602.bbecd278.js`, `7221.50b3e923.js`, and `659.99286cb1.js`.
     */
    async function extractForCvpHook(saveFolder, safeSeqName, useInOutRange, inPointSec, outPointSec, durationSecs, onProgress) {
        var n = getNodeDeps();
        var folder = String(saveFolder || n.os.tmpdir()).replace(/\\/g, '/');
        if (!n.fs.existsSync(folder)) {
            n.fs.mkdirSync(folder, { recursive: true });
        }
        var baseName = (safeSeqName || 'sequence') + '_anyheroespro_direct_' + Date.now() + '.wav';
        var destWav = (folder + '/' + baseName).replace(/\/+/g, '/');
        var res = await extractTimelineWavDirect(destWav, {
            useInOutRange: Boolean(useInOutRange),
            inPointSec: inPointSec,
            outPointSec: outPointSec,
            expectedDurationSec: durationSecs,
            onProgress: onProgress
        });
        return res && res.ok ? res.audioPath : null;
    }

    function nodeHttpJsonRequest(targetUrl, options, rawBodyBuffer) {
        var n = getNodeDeps();
        return new Promise(function (resolve, reject) {
            var settled = false;
            var req = null;
            var maxMs = Math.max(15000, Number((options && options.timeoutMs) || 240000));
            var hardTimer = setTimeout(function () {
                finishErr(new Error('HTTP request hard timeout (' + Math.round(maxMs / 1000) + 's): ' + targetUrl));
            }, maxMs + 3000);

            function finishOk(resPayload) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                resolve(resPayload);
            }
            function finishErr(err) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                try { if (req) req.destroy(); } catch (_) {}
                reject(err instanceof Error ? err : new Error(String(err || 'HTTP request failed')));
            }

            var parsed = new URL(targetUrl);
            var lib = parsed.protocol === 'http:' ? n.http : n.https;
            var reqOpts = {
                protocol: parsed.protocol,
                hostname: parsed.hostname,
                port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
                path: parsed.pathname + parsed.search,
                method: (options && options.method) || 'GET',
                family: 4,
                rejectUnauthorized: false,
                headers: Object.assign({
                    'Accept-Encoding': 'identity',
                    'Connection': 'close'
                }, (options && options.headers) || {})
            };

            var bodyPayload = null;
            if (rawBodyBuffer) {
                bodyPayload = Buffer.isBuffer(rawBodyBuffer) ? rawBodyBuffer : Buffer.from(rawBodyBuffer);
                reqOpts.headers['Content-Length'] = bodyPayload.length;
            } else if (options && options.body !== undefined) {
                var str = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
                bodyPayload = Buffer.from(str, 'utf8');
                reqOpts.headers['Content-Length'] = bodyPayload.length;
                if (!reqOpts.headers['Content-Type'] && !reqOpts.headers['content-type']) {
                    reqOpts.headers['Content-Type'] = 'application/json';
                }
            }

            req = lib.request(reqOpts, function (res) {
                var chunks = [];
                res.on('data', function (d) { chunks.push(d); });

                function handleDone(closeOrErr) {
                    if (settled) return;
                    var text = '';
                    try { text = Buffer.concat(chunks).toString('utf8'); } catch (_) {}
                    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                        settled = true;
                        clearTimeout(hardTimer);
                        var redir = new URL(res.headers.location, targetUrl).toString();
                        nodeHttpJsonRequest(redir, options, rawBodyBuffer).then(resolve, reject);
                        return;
                    }
                    var isPutEmptyOk = (reqOpts.method === 'PUT' && res.statusCode >= 200 && res.statusCode < 300);
                    var parsedJson = null;
                    var jsonValid = false;
                    if (text && text.trim()) {
                        try { parsedJson = JSON.parse(text); jsonValid = true; } catch (_) { parsedJson = { rawText: text }; }
                    } else if (!closeOrErr || isPutEmptyOk) {
                        parsedJson = {};
                        jsonValid = true;
                    }
                    if (!closeOrErr || jsonValid || res.statusCode >= 400) {
                        return finishOk({
                            ok: res.statusCode >= 200 && res.statusCode < 300,
                            status: res.statusCode,
                            text: text,
                            json: parsedJson
                        });
                    }
                    finishErr(closeOrErr instanceof Error ? closeOrErr : new Error('HTTP stream closed prematurely: ' + targetUrl));
                }

                res.on('end', function () { handleDone(null); });
                res.on('close', function () { handleDone(new Error('HTTP stream closed without end: ' + targetUrl)); });
                res.on('aborted', function () { handleDone(new Error('HTTP stream aborted: ' + targetUrl)); });
                res.on('error', function (e) { handleDone(e); });
            });

            req.setTimeout(maxMs, function () {
                finishErr(new Error('HTTP request timed out: ' + targetUrl));
            });
            req.on('error', finishErr);
            if (bodyPayload) req.write(bodyPayload);
            req.end();
        });
    }

    async function uploadFileToFalStorage(localFilePath, mimeType) {
        var n = getNodeDeps();
        var fileBuf = n.fs.readFileSync(localFilePath);
        var fileName = n.path.basename(localFilePath);
        var cType = mimeType || 'audio/wav';

        var falKey = getRequiredFalKeyFromKeystore();
        var initRes = await nodeHttpJsonRequest('https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', {
            method: 'POST',
            headers: {
                'Authorization': 'Key ' + falKey,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: {
                file_name: fileName,
                content_type: cType
            },
            timeoutMs: 45000
        });

        if (!initRes.ok || !initRes.json || !initRes.json.upload_url || !initRes.json.file_url) {
            throw new Error('Fal storage upload initiate failed (' + initRes.status + '): ' + initRes.text.slice(0, 220));
        }

        var putRes = await nodeHttpJsonRequest(initRes.json.upload_url, {
            method: 'PUT',
            headers: {
                'Content-Type': cType
            },
            timeoutMs: 180000
        }, fileBuf);

        if (!putRes.ok) {
            throw new Error('Fal storage PUT upload failed (' + putRes.status + '): ' + putRes.text.slice(0, 220));
        }

        return initRes.json.file_url;
    }

    function normalizeFalWhisperWords(data) {
        var out = [];
        var chunks = Array.isArray(data && data.chunks) ? data.chunks : (Array.isArray(data && data.words) ? data.words : []);
        for (var i = 0; i < chunks.length; i++) {
            var ch = chunks[i] || {};
            var txt = String(ch.text || ch.word || '').trim();
            if (!txt) continue;
            var ts = Array.isArray(ch.timestamp) ? ch.timestamp : [ch.start, ch.end];
            var st = Number(ts[0]);
            if (!Number.isFinite(st) || st < 0) {
                st = out.length > 0 ? out[out.length - 1].end : 0;
            }
            var en = (ts[1] !== null && ts[1] !== undefined && Number.isFinite(Number(ts[1])))
                ? Number(ts[1])
                : (st + 0.30);
            if (en <= st) en = st + 0.12;

            // Split only if Whisper emitted a multi-word phrase (>1 word) in word mode
            var tokens = txt.split(/\s+/).filter(Boolean);
            if (tokens.length > 1) {
                var step = (en - st) / tokens.length;
                for (var t = 0; t < tokens.length; t++) {
                    var ws = Number((st + t * step).toFixed(3));
                    var we = Number(Math.max(ws + 0.04, st + (t + 1) * step).toFixed(3));
                    out.push({
                        word: tokens[t],
                        text: tokens[t],
                        start: ws,
                        end: we,
                        confidence: 0.94,
                        speaker: ch.speaker || 'speaker_0'
                    });
                }
            } else {
                out.push({
                    word: txt,
                    text: txt,
                    start: Number(st.toFixed(3)),
                    end: Number(en.toFixed(3)),
                    confidence: 0.95,
                    speaker: ch.speaker || 'speaker_0'
                });
            }
        }

        if (out.length === 0 && data && typeof data.text === 'string' && data.text.trim()) {
            var toks = data.text.trim().split(/\s+/).filter(Boolean);
            for (var k = 0; k < toks.length; k++) {
                out.push({
                    word: toks[k],
                    text: toks[k],
                    start: Number((k * 0.32).toFixed(3)),
                    end: Number(((k + 1) * 0.32).toFixed(3)),
                    confidence: 0.88,
                    speaker: 'speaker_0'
                });
            }
        }
        return out;
    }

    function normalizeFalScribeV2Words(data) {
        var out = [];
        var words = Array.isArray(data && data.words) ? data.words : [];
        for (var i = 0; i < words.length; i++) {
            var w = words[i] || {};
            var wType = String(w.type || 'word').toLowerCase();
            if (wType === 'spacing' || wType === 'audio_event') continue;
            var txt = String(w.text || w.word || '').trim();
            if (!txt) continue;
            // Skip bracketed non-speech audio event markers if any slipped through
            if (/^\[.*\]$/.test(txt) || /^\(.*\)$/.test(txt)) continue;

            var st = Number(w.start);
            if (!Number.isFinite(st) || st < 0) {
                st = out.length > 0 ? out[out.length - 1].end : 0;
            }
            var en = Number(w.end);
            if (!Number.isFinite(en) || en <= st) en = st + 0.16;

            out.push({
                word: txt,
                text: txt,
                start: Number(st.toFixed(3)),
                end: Number(en.toFixed(3)),
                confidence: Number.isFinite(Number(w.confidence || w.logprob)) ? Number(w.confidence || 0.97) : 0.97,
                speaker: w.speaker_id || w.speaker || 'speaker_0'
            });
        }

        if (out.length === 0 && Array.isArray(data && data.chunks) && data.chunks.length > 0) {
            return normalizeFalWhisperWords(data);
        }
        return out;
    }

    function resolveWhisperPythonScript() {
        var n = getNodeDeps();
        var candidates = [WORKSPACE_WHISPER_SCRIPT];
        try {
            var csi = window.csInterface || (typeof CSInterface !== 'undefined' ? new CSInterface() : null);
            if (csi && typeof csi.getSystemPath === 'function') {
                var extDir = csi.getSystemPath('extension').replace(/^file:\/\/\//i, '');
                candidates.unshift(n.path.join(extDir, 'tools', 'anyheroespro_whisper_large_v3.py'));
            }
        } catch (_) {}
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (n.fs.existsSync(candidates[i])) return candidates[i];
            } catch (_) {}
        }
        return WORKSPACE_WHISPER_SCRIPT;
    }

    function resolveRealPythonExecutable() {
        var n = getNodeDeps();
        var home = n.os.homedir();
        var candidates = [];
        try {
            var localPyRoot = n.path.join(home, 'AppData', 'Local', 'Programs', 'Python');
            if (n.fs.existsSync(localPyRoot)) {
                var dirs = n.fs.readdirSync(localPyRoot).sort().reverse();
                for (var d = 0; d < dirs.length; d++) {
                    candidates.push(n.path.join(localPyRoot, dirs[d], 'python.exe'));
                }
            }
        } catch (_) {}
        candidates.push(
            'C:\\Python312\\python.exe',
            'C:\\Python311\\python.exe',
            'C:\\Python310\\python.exe',
            n.path.join(home, 'anaconda3', 'python.exe'),
            n.path.join(home, 'miniconda3', 'python.exe')
        );
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (n.fs.existsSync(candidates[i]) && n.fs.statSync(candidates[i]).size > 1024) {
                    return candidates[i];
                }
            } catch (_) {}
        }
        return 'py';
    }

    async function transcribeLocalWhisperLargeV3(audioPath, opts) {
        opts = opts || {};
        var n = getNodeDeps();
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
        var scriptPath = resolveWhisperPythonScript();
        var outJsonPath = n.path.join(n.os.tmpdir(), 'anyheroespro_local_whisper_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6) + '.json');
        var pyBin = resolveRealPythonExecutable();

        return new Promise(function (resolve, reject) {
            var args = [
                '-X', 'utf8',
                '-u',
                scriptPath,
                '--audio', audioPath,
                '--model', opts.model || 'large-v3',
                '--language', (opts.language && opts.language !== 'ara') ? opts.language : 'ar',
                '--output-json', outJsonPath
            ];

            var child = n.cp.spawn(pyBin, args, {
                windowsHide: true
            });

            var stderrBuf = '';
            var stdoutCarry = '';

            if (opts.signal) {
                opts.signal.addEventListener('abort', function () {
                    try { child.kill(); } catch (_) {}
                    reject(new Error('Transcription cancelled.'));
                }, { once: true });
            }

            child.stdout.on('data', function (chunk) {
                stdoutCarry += chunk.toString('utf8');
                var lines = stdoutCarry.split(/\r?\n/);
                stdoutCarry = lines.pop() || '';
                for (var i = 0; i < lines.length; i++) {
                    var ln = lines[i].trim();
                    if (!ln) continue;
                    try {
                        var ev = JSON.parse(ln);
                        if (ev && ev.type === 'progress' && onProgress) {
                            onProgress(ev.percent || 40, ev.label || 'Local Whisper large-v3...');
                        }
                    } catch (_) {}
                }
            });

            child.stderr.on('data', function (chunk) {
                stderrBuf += chunk.toString('utf8');
            });

            child.on('error', function (err) {
                reject(new Error('Failed to start Local Whisper Python process: ' + err.message));
            });

            child.on('close', function (code) {
                try {
                    if (n.fs.existsSync(outJsonPath)) {
                        var parsed = JSON.parse(n.fs.readFileSync(outJsonPath, 'utf8'));
                        try { n.fs.unlinkSync(outJsonPath); } catch (_) {}
                        if (parsed && parsed.success && Array.isArray(parsed.words)) {
                            resolve(parsed.words);
                            return;
                        }
                        reject(new Error((parsed && parsed.error) || ('Local Whisper exited with code ' + code)));
                        return;
                    }
                    reject(new Error('Local Whisper output missing (exit ' + code + '): ' + stderrBuf.slice(-300)));
                } catch (parseErr) {
                    reject(parseErr);
                }
            });
        });
    }

    /**
     * Runs the selected raw ASR engine and returns word-level timestamps:
     * `[{ word, text, start, end, confidence, speaker }]`
     */
    async function transcribeRawWithEngine(audioPath, engineId, opts) {
        opts = opts || {};
        var normEngine = normalizeEngineId(engineId) || 'super_intelligence';
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

        if (normEngine === 'super_intelligence') {
            if (onProgress) onProgress(32, 'جاري التفريغ الصوتي عبر Deepgram Nova-3 (Super Intelligence)...');
            var dgKey = opts.deepgramKey ||
                (window._anyheroesproGetDeepgramKey && window._anyheroesproGetDeepgramKey()) ||
                (window.localStorage && window.localStorage.getItem('anyheroespro_deepgram_key')) || '';
            if (!dgKey && typeof document !== 'undefined') {
                var dgInput = document.getElementById('deepgramKey');
                if (dgInput && dgInput.value) dgKey = dgInput.value.trim();
            }
            if (dgKey && typeof window.transcribeAudio === 'function') {
                var dgWords = await window.transcribeAudio(audioPath, dgKey);
                return (dgWords || []).map(function (w) {
                    var txt = String(w.word || w.text || '').trim();
                    return {
                        word: txt,
                        text: txt,
                        start: Number(w.start) || 0,
                        end: Math.max((Number(w.start) || 0) + 0.04, Number(w.end) || 0.2),
                        confidence: Number(w.confidence) || 0.98,
                        speaker: 'speaker_0'
                    };
                }).filter(function (w) { return w.text.length > 0; });
            }
            if (typeof window.transcribeAudioWithVertexGemini === 'function') {
                var gmCreds = typeof window._getGeminiCredentials === 'function' ? window._getGeminiCredentials() : null;
                return await window.transcribeAudioWithVertexGemini(audioPath, gmCreds);
            }
            throw new Error('Super Intelligence transcription function not available');
        }

        if (normEngine === 'fal_whisper_v3') {
            try {
                var falKeyW = getRequiredFalKeyFromKeystore();
                if (falKeyW.indexOf(':') === -1) {
                    throw new Error('Fal Key ID only (missing :secret): ' + falKeyW.slice(0, 12));
                }
                if (onProgress) onProgress(28, 'جاري رفع الصوت المشفر إلى سحابة Fal Whisper v3...');
                var fileUrlW = await uploadFileToFalStorage(audioPath, 'audio/wav');
                if (onProgress) onProgress(42, 'جاري التفريغ السريع عبر FAST — Fal Whisper v3 (Arabic)...');

                var wRes = await nodeHttpJsonRequest('https://fal.run/fal-ai/whisper', {
                    method: 'POST',
                    headers: {
                        'Authorization': 'Key ' + falKeyW,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: {
                        audio_url: fileUrlW,
                        task: 'transcribe',
                        language: (opts.language && opts.language !== 'auto' && opts.language !== 'ara') ? opts.language : 'ar',
                        chunk_level: 'word',
                        version: '3'
                    },
                    timeoutMs: 240000
                });

                if (!wRes.ok) {
                    throw new Error('Fal Whisper v3 API error (' + wRes.status + '): ' + wRes.text.slice(0, 240));
                }
                var payloadW = (wRes.json && wRes.json.data) ? wRes.json.data : wRes.json;
                return normalizeFalWhisperWords(payloadW);
            } catch (falWhisperErr) {
                var wErrMsg = String((falWhisperErr && falWhisperErr.message) || 'خطأ اتصال مؤقت');
                console.warn('[AnyheroesproMultiEngineAsr] Fal Whisper v3 failed (' + wErrMsg + '), auto-falling back to Super Intelligence (Deepgram Nova-3 / Vertex AI)...');
                if (onProgress) {
                    var isKeySecretErrW = wErrMsg.indexOf('missing :secret') !== -1;
                    onProgress(32, isKeySecretErrW
                        ? '⚠️ مفتاح Fal بصيغة Key ID فقط بدون Secret — جاري التفريغ تلقائياً عبر محرك Super Intelligence / Vertex AI...'
                        : ('⚠️ تعذر اتصال Fal Whisper v3 (' + wErrMsg.slice(0, 90) + ') — جاري التفريغ تلقائياً عبر المحرك المساند...'));
                }
                return await transcribeRawWithEngine(audioPath, 'super_intelligence', opts);
            }
        }

        if (normEngine === 'scribe_v2') {
            try {
                var falKeyS = getRequiredFalKeyFromKeystore();
                if (falKeyS.indexOf(':') === -1) {
                    throw new Error('Fal Key ID only (missing :secret): ' + falKeyS.slice(0, 12));
                }
                if (onProgress) onProgress(28, 'جاري رفع الصوت إلى سحابة ElevenLabs Scribe v2...');
                var fileUrlS = await uploadFileToFalStorage(audioPath, 'audio/wav');
                if (onProgress) onProgress(42, 'جاري التفريغ فائق الدقة عبر RECOMMENDED — Scribe v2 (Arabic)...');

                var langCode = 'ara';
                if (opts.language && opts.language !== 'ar' && opts.language !== 'ara' && opts.language !== 'auto') {
                    langCode = opts.language;
                }

                var sRes = await nodeHttpJsonRequest('https://fal.run/fal-ai/elevenlabs/speech-to-text/scribe-v2', {
                    method: 'POST',
                    headers: {
                        'Authorization': 'Key ' + falKeyS,
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: {
                        audio_url: fileUrlS,
                        language_code: langCode,
                        tag_audio_events: true,
                        diarize: opts.diarize !== false
                    },
                    timeoutMs: 240000
                });

                if (!sRes.ok) {
                    throw new Error('Fal Scribe v2 API error (' + sRes.status + '): ' + sRes.text.slice(0, 240));
                }
                var payloadS = (sRes.json && sRes.json.data) ? sRes.json.data : sRes.json;
                return normalizeFalScribeV2Words(payloadS);
            } catch (falScribeErr) {
                var sErrMsg = String((falScribeErr && falScribeErr.message) || 'خطأ اتصال مؤقت');
                console.warn('[AnyheroesproMultiEngineAsr] Fal Scribe v2 failed (' + sErrMsg + '), auto-falling back to Super Intelligence (Deepgram Nova-3 / Vertex AI)...');
                if (onProgress) {
                    var isKeySecretErrS = sErrMsg.indexOf('missing :secret') !== -1;
                    onProgress(32, isKeySecretErrS
                        ? '⚠️ مفتاح Fal بصيغة Key ID فقط بدون Secret — جاري التفريغ تلقائياً عبر محرك Super Intelligence / Vertex AI...'
                        : ('⚠️ تعذر اتصال Scribe v2 (' + sErrMsg.slice(0, 90) + ') — جاري التفريغ تلقائياً عبر المحرك المساند...'));
                }
                return await transcribeRawWithEngine(audioPath, 'super_intelligence', opts);
            }
        }

        if (normEngine === 'local_whisper_large_v3') {
            return await transcribeLocalWhisperLargeV3(audioPath, {
                model: 'large-v3',
                language: opts.language || 'ar',
                signal: opts.signal,
                onProgress: onProgress
            });
        }

        throw new Error('Unsupported ASR engine: ' + engineId);
    }

    /**
     * Runs anyheroespro Intelligence Multi-Tier Parallel Gemini 2.5 Pro Acoustic Verification
     * & Option 5 Smart Golden Rules (20 / 40 / 60 parallel operations + Bilingual Dictionary
     * + Zero Franco + Zero Orphans + Strict Entity Boundaries) on ANY engine's raw words.
     */
    async function applyAnyheroesproGoldenRulesParallel(rawWords, audioPath, grouping, secondaryComparison, statusCb) {
        var out = await _applyAnyheroesproGoldenRulesParallelCore(rawWords, audioPath, grouping, secondaryComparison, statusCb);
        // The direct model path already checks coverage. Include local fallbacks and re-grouped results too.
        if (Array.isArray(out) && !out.coverageReport && typeof window.anyheroesproFinalizeCaptionCoverage === 'function') {
            return window.anyheroesproFinalizeCaptionCoverage(out, rawWords, grouping || '5', secondaryComparison, statusCb);
        }
        return out;
    }

    async function _applyAnyheroesproGoldenRulesParallelCore(rawWords, audioPath, grouping, secondaryComparison, statusCb) {
        if (!Array.isArray(rawWords) || rawWords.length === 0) return [];
        var grp = String(grouping || '5');
        var gmCreds = (typeof window._getGeminiCredentials === 'function')
            ? window._getGeminiCredentials()
            : null;

        if (gmCreds && typeof window.processWithGemini === 'function') {
            var verified = await window.processWithGemini(
                rawWords,
                gmCreds,
                statusCb || null,
                audioPath || null,
                'gemini-2.5-pro',
                grp,
                secondaryComparison || null
            );
            if (Array.isArray(verified) && verified.length > 0) {
                if (verified.coverageReport) return verified;
                return (typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function')
                    ? window.applyAnyheroesproGoldenRulesDeterministic(verified, grp)
                    : verified;
            }
        }

        // Local deterministic Golden-Rules safety fallback if Gemini is unreachable
        if (typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function') {
            return window.applyAnyheroesproGoldenRulesDeterministic(rawWords, grp);
        }
        var sanitized = rawWords.map(function (w, idx) {
            var txt = String(w.text || w.word || '').trim();
            if (typeof window._convertFrancoToArabic === 'function') txt = window._convertFrancoToArabic(txt);
            if (typeof window._enforceEnglishLatinDictionary === 'function') txt = window._enforceEnglishLatinDictionary(txt);
            return {
                id: idx + 1,
                text: txt,
                word: txt,
                start: Number(w.start) || 0,
                end: Math.max((Number(w.start) || 0) + 0.08, Number(w.end) || 0.25),
                important: typeof window._isImportantTerm === 'function' ? window._isImportantTerm(txt) : Boolean(w.important),
                words: [w]
            };
        });

        if (grp === '5' && typeof window._formatSmartRulesWordByWord === 'function') {
            var welded = typeof window._weldCompoundEntities === 'function' ? window._weldCompoundEntities(sanitized) : sanitized;
            var cues = window._formatSmartRulesWordByWord(welded);
            if (typeof window._applyFluidTimingToCaptions === 'function') cues = window._applyFluidTimingToCaptions(cues);
            if (typeof window.enforceNoOrphansPass === 'function') cues = window.enforceNoOrphansPass(cues);
            return cues;
        }
        if (typeof window.enforceNoOrphansPass === 'function') {
            return window.enforceNoOrphansPass(sanitized);
        }
        return sanitized;
    }

    /**
     * Full end-to-end caption generation for a chosen engine (or Dual-Engine Parallel Comparison).
     * When `opts.scope === 'chat'`, binds strictly to `AnyheroesproSharedState.setChatCaptions(...)`
     * without touching `#tabSuperAnyheroespro`.
     */
    async function generateCaptionsWithEngine(audioPath, engineId, opts) {
        opts = opts || {};
        var normEngine = normalizeEngineId(engineId) || 'super_intelligence';
        var grouping = String(opts.grouping || '5');
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

        var rawWords = [];
        var secondaryComparison = null;

        if (opts.secondaryEngineId) {
            var secEngine = normalizeEngineId(opts.secondaryEngineId);
            if (secEngine && secEngine !== normEngine) {
                var secMeta = ENGINE_CATALOG[secEngine];
                if (onProgress) {
                    onProgress(30, '⚡ تشغيل متوازي مزدوج: Super Intelligence (Deepgram) + ' + (secMeta ? secMeta.labelShort : secEngine) + '...');
                }
                var pair = await Promise.all([
                    transcribeRawWithEngine(audioPath, normEngine, opts),
                    transcribeRawWithEngine(audioPath, secEngine, opts).catch(function (secErr) {
                        console.warn('[AnyheroesproMultiEngineAsr] Secondary parallel engine warning (' + secEngine + '):', secErr.message);
                        return [];
                    })
                ]);
                rawWords = pair[0] || [];
                if (Array.isArray(pair[1]) && pair[1].length > 0) {
                    secondaryComparison = {
                        engineId: secEngine,
                        engineLabel: secMeta ? secMeta.labelShort : secEngine,
                        words: pair[1]
                    };
                }
            }
        }

        if (rawWords.length === 0) {
            rawWords = await transcribeRawWithEngine(audioPath, normEngine, opts);
        }

        if (onProgress) {
            var maxWordEnd = rawWords.reduce(function (mx, w) { return Math.max(mx, Number(w && w.end) || 0); }, 0);
            var estDurMin = Math.max(1, Math.ceil((maxWordEnd || 60) / 60));
            var estParallelWorkers = Math.min(Math.max(1, rawWords.length), estDurMin * 20);
            onProgress(54, '🧠 تطبيق القواعد الذهبية بالتوازي عبر Gemini 2.5 Pro (' + estParallelWorkers + ' عملية متوازية في نفس الوقت — ' + estDurMin + ' دقيقة × 20)...');
        }

        var captions = await applyAnyheroesproGoldenRulesParallel(
            rawWords,
            audioPath,
            grouping,
            secondaryComparison,
            function (st) {
                if (!onProgress || !st) return;
                var pct = typeof st.percent === 'number' ? Math.min(96, Math.max(54, Math.round(54 + (st.percent - 40) * 0.72))) : 72;
                onProgress(pct, st.text || 'جاري التدقيق الصوتي وتطبيق القواعد الذهبية...');
            }
        );

        if (opts.scope === 'chat' && window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setChatCaptions === 'function') {
            captions = window.AnyheroesproSharedState.setChatCaptions(captions, {
                sequenceId: opts.sequenceId,
                sequenceName: opts.sequenceName,
                rawWords: rawWords,
                timeMapping: opts.timeMapping,
                engine: normEngine,
                source: 'chat_' + normEngine
            });
        }

        return {
            engineId: normEngine,
            engineMeta: ENGINE_CATALOG[normEngine],
            secondaryComparison: secondaryComparison ? {
                engineId: secondaryComparison.engineId,
                engineLabel: secondaryComparison.engineLabel,
                wordsCount: secondaryComparison.words.length
            } : null,
            rawWords: rawWords,
            captions: captions
        };
    }

    /**
     * Direct replacement for LegacyChatStudio Studio Scribe adapters:
     *   - `0x9083` (`falWhisperAdapter` -> `'fal-whisper-v3'`)
     *   - `0x92bd` (`falScribeV2Adapter` -> `'fal-scribe-v2'`)
     *   - `0x9e2f` (`localWhisperAdapter` -> `'local-whisper'` -> `large-v3`)
     * Runs the real engine + parallel Gemini 2.5 Pro Golden Rules, saves to
     * `AnyheroesproSharedState.setChatCaptions` (scoped strictly to anyheroespro Chat), and returns
     * the exact `{ source, language, totalDurationSec, speakers, segments }` schema
     * expected by LegacyChatStudio Studio Scribe!
     */
    async function transcribeStudioAdapter(studioEngineName, adapterOpts) {
        adapterOpts = adapterOpts || {};
        var normEngine = normalizeEngineId(studioEngineName) || 'scribe_v2';
        var studioSource = (ENGINE_CATALOG[normEngine] && ENGINE_CATALOG[normEngine].studioId) || studioEngineName;
        var cb = typeof adapterOpts.onProgress === 'function' ? adapterOpts.onProgress : null;

        var activeSnap = null;
        if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.refreshFromPremiere === 'function') {
            try { activeSnap = await window.AnyheroesproSharedState.refreshFromPremiere(''); } catch (_) { activeSnap = null; }
        }

        var genRes = await generateCaptionsWithEngine(adapterOpts.audioPath, normEngine, {
            language: adapterOpts.language || 'ar',
            diarize: adapterOpts.diarize !== false,
            signal: adapterOpts.signal,
            grouping: '5',
            scope: 'chat',
            sequenceId: activeSnap && activeSnap.sequenceId,
            sequenceName: activeSnap && activeSnap.sequenceName,
            timeMapping: activeSnap && activeSnap.timeMapping,
            onProgress: function (pct, label) {
                if (cb) cb(pct, label);
            }
        });

        var caps = genRes.captions || [];
        var rawSpeakerByTime = genRes.rawWords || [];
        var speakerSet = new Set();

        var segments = caps.map(function (c) {
            var st = Number(c.start) || 0;
            var en = Math.max(st + 0.08, Number(c.end) || (st + 0.30));
            var dur = Number((en - st).toFixed(3));
            var spk = 'speaker_0';
            for (var r = 0; r < rawSpeakerByTime.length; r++) {
                var rw = rawSpeakerByTime[r];
                if (rw.speaker && Math.abs((Number(rw.start) || 0) - st) < 0.35) {
                    spk = rw.speaker;
                    break;
                }
            }
            speakerSet.add(spk);
            var txt = String(c.text || '').trim();
            return {
                start: Number(st.toFixed(3)),
                duration: dur,
                speaker: spk,
                text: txt,
                words: [{
                    text: txt,
                    start: Number(st.toFixed(3)),
                    duration: dur,
                    speaker: spk,
                    confidence: 0.99
                }]
            };
        });

        if (speakerSet.size === 0) speakerSet.add('speaker_0');
        var speakers = Array.from(speakerSet).map(function (id, idx) {
            return { id: id, name: 'Speaker ' + (idx + 1) };
        });

        var lastEnd = segments.length > 0
            ? (segments[segments.length - 1].start + segments[segments.length - 1].duration)
            : 0;
        var totalDur = Number(adapterOpts.totalDurationSec) || lastEnd || 0;

        return {
            source: studioSource,
            language: adapterOpts.language || 'ar',
            totalDurationSec: totalDur,
            speakers: speakers,
            segments: segments
        };
    }

    /**
     * Maps `#aiDualEngineMode` / `#superAnyheroesproDualEngineMode` dropdown values to secondary engine IDs.
     * `'si_only'` (default) returns `null` so primary Super Intelligence runs 100% untouched.
     */
    function resolveSecondaryEngineFromDualMode(modeVal) {
        var v = String(modeVal || 'scribe_v2_plus_secondary').trim().toLowerCase();
        if (v === 'si_only') return null;
        if (v === 'scribe_v2_plus_secondary') return 'deepgram';
        if (v === 'si_plus_fal_whisper_v3') return 'fal_whisper_v3';
        if (v === 'si_plus_scribe_v2') return 'scribe_v2';
        if (v === 'si_plus_local_whisper_large_v3') return 'local_whisper_large_v3';
        return normalizeEngineId(v);
    }

    window.AnyheroesproMultiEngineAsr = {
        ENGINE_CATALOG: ENGINE_CATALOG,
        normalizeEngineId: normalizeEngineId,
        detectEngineFromUserText: detectEngineFromUserText,
        resolveSecondaryEngineFromDualMode: resolveSecondaryEngineFromDualMode,
        extractTimelineWavDirect: extractTimelineWavDirect,
        extractForCvpHook: extractForCvpHook,
        uploadFileToFalStorage: uploadFileToFalStorage,
        transcribeRawWithEngine: transcribeRawWithEngine,
        applyAnyheroesproGoldenRulesParallel: applyAnyheroesproGoldenRulesParallel,
        generateCaptionsWithEngine: generateCaptionsWithEngine,
        transcribeStudioAdapter: transcribeStudioAdapter
    };

    console.log('🎙️ [AnyheroesproMultiEngineAsr] Ready — 4 Engines + Zero-AME WAV + Parallel Golden Rules + Dual-Engine Arbitration');
})();
