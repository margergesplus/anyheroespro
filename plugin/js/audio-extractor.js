// ═══════════════════════════════════════════════════════════════
// anyheroespro — Audio Extractor v3.0
// FFmpeg wrapper + fallback to Premiere's ExtendScript export
// ═══════════════════════════════════════════════════════════════

var _childProcess, _fsAudio, _pathAudio, _osAudio;
try {
    _childProcess = require('child_process');
    _fsAudio = require('fs');
    _pathAudio = require('path');
    _osAudio = require('os');
} catch(e) {
    console.error('[AudioExtractor] CRITICAL: require failed:', e.message);
}

/**
 * Search for FFmpeg everywhere possible.
 */
function findFFmpeg() {
    var locations = [];

    // 0. Highest Priority: verified real binaries on this machine (never the 0-byte WindowsApps alias)
    locations.push('C:\\ffmpeg\\bin\\ffmpeg.exe');
    try {
        if (_osAudio && typeof _osAudio.homedir === 'function') {
            locations.push(_pathAudio.join(_osAudio.homedir(), '.anyheroespro', 'ffmpeg', 'ffmpeg.exe'));
            var wgRoot = _pathAudio.join(_osAudio.homedir(), 'AppData', 'Local', 'Microsoft', 'WinGet', 'Packages');
            if (_fsAudio.existsSync(wgRoot)) {
                _fsAudio.readdirSync(wgRoot).forEach(function (pkg) {
                    if (!/ffmpeg/i.test(pkg)) return;
                    var pkgDir = _pathAudio.join(wgRoot, pkg);
                    try {
                        _fsAudio.readdirSync(pkgDir).forEach(function (sub) {
                            locations.push(_pathAudio.join(pkgDir, sub, 'bin', 'ffmpeg.exe'));
                        });
                    } catch (_s) {}
                });
            }
        }
    } catch(e) {}

    locations.push('C:\\Program Files (x86)\\Common Files\\Adobe\\CEP\\extensions\\anyheroespro\\ffmpeg\\ffmpeg.exe');
    locations.push('C:\\Program Files (x86)\\Common Files\\Adobe\\CEP\\extensions\\anyheroespro\\ffmpeg\\ffmpeg-8.1.1-essentials_build\\bin\\ffmpeg.exe');

    // Extension's own bundled FFmpeg
    try {
        if (typeof __dirname !== 'undefined' && __dirname) {
            locations.push(_pathAudio.resolve(__dirname, 'ffmpeg', 'ffmpeg.exe'));
            locations.push(_pathAudio.resolve(__dirname, '..', 'ffmpeg', 'ffmpeg.exe'));
            locations.push(_pathAudio.resolve(__dirname, '..', 'ffmpeg', 'ffmpeg-8.1.1-essentials_build', 'bin', 'ffmpeg.exe'));
            locations.push(_pathAudio.resolve(__dirname, 'ffmpeg', 'ffmpeg-8.1.1-essentials_build', 'bin', 'ffmpeg.exe'));
        }
    } catch(e) {}

    locations.push('C:\\ffmpeg\\bin\\ffmpeg.exe');
    locations.push('C:\\ffmpeg\\ffmpeg.exe');
    locations.push('C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe');


    for (var j = 0; j < locations.length; j++) {
        try {
            if (_fsAudio.existsSync(locations[j])) {
                var sz = _fsAudio.statSync(locations[j]).size;
                if (sz > 50000) { // must be real binary, not 0-byte execution alias
                    return locations[j];
                }
            }
        } catch(e) {}
    }

    // Last resort: resolve a REAL binary from PATH via where.exe (skip 0-byte aliases)
    try {
        var out = _childProcess.execSync('where.exe ffmpeg', { windowsHide: true, timeout: 4000 }).toString();
        var cands = out.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        for (var w = 0; w < cands.length; w++) {
            try { if (_fsAudio.statSync(cands[w]).size > 50000) return cands[w]; } catch (_w) {}
        }
    } catch (eW) {}

    return 'ffmpeg';
}

function _isAudioFormat(filePath) {
    var ext = _pathAudio.extname(filePath).toLowerCase();
    return ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac', '.wma'].indexOf(ext) !== -1;
}

function _isAudioAborted() {
    return typeof window !== 'undefined' && !!window._anyheroesproAbortRequested;
}

function _audioAbortErr() {
    var e = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    e.isAnyheroesproAbort = true;
    return e;
}

function _sanitizeFFmpegErrorMessage(rawMsg) {
    if (!rawMsg) return 'فشل تنفيذ FFmpeg أثناء استخراج الصوت';
    var msg = String(rawMsg)
        .replace(/Command failed:[^\n]*\n?/gi, '')
        .replace(/(?:size|frame)=\s*[^\r\n]+/gi, '')
        .replace(/\[in#\d+\][^\r\n]+/gi, '')
        .replace(/\r+/g, '\n')
        .replace(/\n{2,}/g, '\n')
        .trim();
    if (!msg) return 'انتهت مهلة استخراج الصوت أو تعذر قراءة مسار الصوت من الفيديو';
    if (msg.length > 260) msg = msg.slice(-260);
    return msg;
}

function _runAbortableFFmpeg(ffmpegPath, args, execOpts) {
    return new Promise(function(resolve, reject) {
        if (_isAudioAborted()) {
            return reject(_audioAbortErr());
        }
        var finalArgs = Array.isArray(args) ? args.slice() : [];
        if (finalArgs.indexOf('-nostats') === -1) {
            finalArgs = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats'].concat(finalArgs);
        }
        var userOpts = execOpts || {};
        var minTimeout = (userOpts.timeout && userOpts.timeout < 30000) ? userOpts.timeout : Math.max(Number(userOpts.timeout) || 0, 300000);
        var opts = Object.assign({
            windowsHide: true,
            maxBuffer: 1024 * 1024 * 32
        }, userOpts, { timeout: minTimeout });
        var settled = false;
        var cp = null;
        var cleanup = function() {
            if (typeof window !== 'undefined') {
                if (typeof window._unregisterAnyheroesproAbortCallback === 'function') window._unregisterAnyheroesproAbortCallback(onAb);
                if (typeof window._unregisterAnyheroesproChildProcess === 'function') window._unregisterAnyheroesproChildProcess(cp);
            }
        };
        var onAb = function() {
            if (settled) return;
            settled = true;
            cleanup();
            if (cp) { try { cp.kill('SIGKILL'); } catch(_) {} }
            reject(_audioAbortErr());
        };
        if (typeof window !== 'undefined' && typeof window._registerAnyheroesproAbortCallback === 'function') {
            window._registerAnyheroesproAbortCallback(onAb);
        }
        cp = _childProcess.execFile(ffmpegPath, finalArgs, opts, function(err) {
            cleanup();
            if (settled) return;
            settled = true;
            if (_isAudioAborted()) {
                return reject(_audioAbortErr());
            }
            if (err) {
                err.message = _sanitizeFFmpegErrorMessage(err.message || err.stderr || '');
                return reject(err);
            }
            resolve();
        });
        if (typeof window !== 'undefined' && typeof window._registerAnyheroesproChildProcess === 'function') {
            window._registerAnyheroesproChildProcess(cp);
        }
    });
}

/**
 * Extract audio via FFmpeg — Professional Dynamic Speech Normalizer (DynAudNorm + Vocal Bandpass).
 * Continuously balances syllable loudness, boosts quiet/whispered speech, and cleans hum/hiss.
 */
async function _extractWithFFmpeg(ffmpegPath, mediaPath, tempPath) {
    if (_isAudioAborted()) throw _audioAbortErr();
    var speechFilter = 'highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15:m=12.0:p=0.95';
    var fastArgs = [
        '-vn', '-sn', '-dn',
        '-i', mediaPath,
        '-map', '0:a:0?',
        '-af', speechFilter,
        '-acodec', 'libmp3lame',
        '-b:a', '128k',
        '-ar', '16000',
        '-ac', '1',
        '-y',
        tempPath
    ];

    console.log('[AudioExtractor] 🎙️ Professional Dynamic Speech Normalizer Extraction:', tempPath);

    try {
        await _runAbortableFFmpeg(ffmpegPath, fastArgs, { timeout: 300000, maxBuffer: 1024 * 1024 * 32 });
    } catch (err) {
        if (_isAudioAborted() || (err && err.isAnyheroesproAbort)) throw _audioAbortErr();
        console.warn('[AudioExtractor] DynAudNorm MP3 failed, retrying raw WAV fallback:', err.message);
        var rawPath = tempPath.replace(/\.mp3$/i, '.wav');
        var rawArgs = ['-vn', '-sn', '-dn', '-i', mediaPath, '-map', '0:a:0?', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', '-y', rawPath];
        await _runAbortableFFmpeg(ffmpegPath, rawArgs, { timeout: 300000 });
        return rawPath;
    }

    if (!_fsAudio.existsSync(tempPath) || _fsAudio.statSync(tempPath).size < 500) {
        throw new Error('Audio output file empty or missing');
    }

    console.log('[AudioExtractor] ✅ Extracted Pristine Speech MP3:', (_fsAudio.statSync(tempPath).size / 1024 / 1024).toFixed(1), 'MB');
    return tempPath;
}

/**
 * Extract ORIGINAL audio — No volume boost, no filters.
 * Pure 16kHz mono conversion for clean Deepgram transcription.
 */
async function _extractOriginalWithFFmpeg(ffmpegPath, mediaPath, tempPath) {
    if (_isAudioAborted()) throw _audioAbortErr();
    var rawArgs = [
        '-vn', '-sn', '-dn',
        '-i', mediaPath,
        '-map', '0:a:0?',
        '-acodec', 'libmp3lame',
        '-b:a', '128k',
        '-ar', '16000',
        '-ac', '1',
        '-y',
        tempPath
    ];

    console.log('[AudioExtractor] 🎤 Original Audio Extraction (No Boost, No Filters):', tempPath);

    await _runAbortableFFmpeg(ffmpegPath, rawArgs, { timeout: 300000, maxBuffer: 1024 * 1024 * 32 });

    if (!_fsAudio.existsSync(tempPath) || _fsAudio.statSync(tempPath).size < 500) {
        throw new Error('Audio output file empty or missing');
    }

    console.log('[AudioExtractor] ✅ Extracted Original MP3:', (_fsAudio.statSync(tempPath).size / 1024 / 1024).toFixed(1), 'MB');
    return tempPath;
}

/**
 * Download FFmpeg portable automatically.
 */
function _downloadFFmpeg() {
    return new Promise(function(resolve, reject) {
        var ffmpegDir = _pathAudio.join(_osAudio.homedir(), '.anyheroespro', 'ffmpeg');
        var ffmpegExe = _pathAudio.join(ffmpegDir, 'ffmpeg.exe');

        // Clean up any corrupt zip file left behind
        try {
            var oldZip = _pathAudio.join(ffmpegDir, 'ffmpeg.zip');
            if (_fsAudio.existsSync(oldZip)) {
                _fsAudio.unlinkSync(oldZip);
            }
        } catch(ze) {}

        // Already downloaded?
        if (_fsAudio.existsSync(ffmpegExe)) {
            var sz = _fsAudio.statSync(ffmpegExe).size;
            if (sz > 50000) {
                console.log('[AudioExtractor] Using cached FFmpeg:', ffmpegExe);
                return resolve(ffmpegExe);
            }
        }


        // Create directory
        try {
            _fsAudio.mkdirSync(ffmpegDir, { recursive: true });
        } catch(e) {}

        console.log('[AudioExtractor] ⬇ Downloading FFmpeg...');

        var _https = require('https');
        var url = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip';

        // Use PowerShell to download and extract (more reliable for large files)
        var ps = [
            '$ProgressPreference = "SilentlyContinue"',
            '$zip = "' + _pathAudio.join(ffmpegDir, 'ffmpeg.zip').replace(/\\/g, '\\\\') + '"',
            '$dir = "' + ffmpegDir.replace(/\\/g, '\\\\') + '"',
            'Invoke-WebRequest -Uri "' + url + '" -OutFile $zip -UseBasicParsing',
            'Expand-Archive -Path $zip -DestinationPath $dir -Force',
            'Get-ChildItem -Path $dir -Recurse -Filter "ffmpeg.exe" | ForEach-Object { Copy-Item $_.FullName "$dir\\ffmpeg.exe" -Force }',
            'Remove-Item $zip -Force -ErrorAction SilentlyContinue'
        ].join('; ');

        _childProcess.exec('powershell -Command "' + ps + '"', {
            timeout: 120000
        }, function(err) {
            if (err) {
                console.error('[AudioExtractor] Download failed:', err.message);
                return reject(new Error('فشل تحميل FFmpeg تلقائياً'));
            }

            if (_fsAudio.existsSync(ffmpegExe)) {
                console.log('[AudioExtractor] ✅ FFmpeg downloaded to:', ffmpegExe);
                resolve(ffmpegExe);
            } else {
                reject(new Error('FFmpeg download completed but exe not found'));
            }
        });
    });
}

/**
 * Main: Extract audio from media file to 16kHz mono MP3.
 * @param {string} mediaPath - Path to input media file
 * @param {boolean} useOriginal - If true, extract without volume boost/filters (original audio)
 */
function extractAudio(mediaPath, useOriginal) {
    return new Promise(async function(resolve, reject) {
        if (!_fsAudio.existsSync(mediaPath)) {
            return reject(new Error('الملف غير موجود: ' + mediaPath));
        }

        var suffix = useOriginal ? 'original' : 'enhanced';
        var tempPath = _pathAudio.join(
            _osAudio.tmpdir(),
            'anyheroespro_audio_' + suffix + '_' + Date.now() + '.mp3'
        );

        // Step 1: Try to find FFmpeg
        var ffmpegPath = findFFmpeg();

        if (ffmpegPath) {
            try {
                var extractFn = useOriginal ? _extractOriginalWithFFmpeg : _extractWithFFmpeg;
                var result = await extractFn(ffmpegPath, mediaPath, tempPath);
                return resolve(result);
            } catch(e) {
                if (_isAudioAborted() || (e && e.isAnyheroesproAbort)) {
                    return reject(_audioAbortErr());
                }
                console.warn('[AudioExtractor] FFmpeg failed:', ffmpegPath, e.message);
                if (typeof window !== 'undefined') window._anyheroesproLastFFmpegError = (e && e.message) ? e.message : String(e);
            }
        }

        if (_isAudioAborted()) {
            return reject(_audioAbortErr());
        }

        // Step 2: FFmpeg not found — try auto-download
        console.log('[AudioExtractor] FFmpeg not found locally, attempting auto-download...');
        try {
            var downloadedPath = await _downloadFFmpeg();
            var extractFn2 = useOriginal ? _extractOriginalWithFFmpeg : _extractWithFFmpeg;
            var result2 = await extractFn2(downloadedPath, mediaPath, tempPath);
            return resolve(result2);
        } catch(e2) {
            console.error('[AudioExtractor] Auto-download failed:', e2.message);
        }

        // Step 3: If file is already audio format, use it directly
        if (_isAudioFormat(mediaPath)) {
            console.log('[AudioExtractor] Using original audio file as fallback');
            return resolve(mediaPath);
        }

        // Final: All methods failed — surface the REAL ffmpeg error instead of a misleading "not found"
        var realErr = (typeof window !== 'undefined' && window._anyheroesproLastFFmpegError) ? window._anyheroesproLastFFmpegError : '';
        if (ffmpegPath && ffmpegPath !== 'ffmpeg' && realErr) {
            return reject(new Error('فشل FFmpeg أثناء استخراج الصوت (' + ffmpegPath + '):\n' + realErr.substring(0, 400)));
        }
        reject(new Error(
            'FFmpeg غير موجود على الجهاز.\n' +
            'حمّل FFmpeg من: https://ffmpeg.org/download.html\n' +
            'وحط ffmpeg.exe في: C:\\ffmpeg\\bin\\\n' +
            'أو ثبته من Chocolatey: choco install ffmpeg'
        ));
    });
}

/**
 * Clean up temp audio file.
 */
function cleanupAudio(tempPath) {
    try {
        if (tempPath &&
            (tempPath.indexOf('anyheroespro_audio_') !== -1 || tempPath.indexOf('anyheroespro_slice_') !== -1) &&
            _fsAudio.existsSync(tempPath)) {
            _fsAudio.unlinkSync(tempPath);
        }
    } catch(e) {}
}

/**
 * Slice audio using FFmpeg to a specific start and end time.
 */
function sliceAudio(inputPath, startTime, endTime) {
    return new Promise(function(resolve, reject) {
        if (!_childProcess) return reject(new Error('Node.js child_process not available'));
        if (!_fsAudio.existsSync(inputPath)) return reject(new Error('Input audio file not found'));

        var ffmpegPath = findFFmpeg();
        if (!ffmpegPath) return reject(new Error('FFmpeg not found'));

        var ext = _pathAudio.extname(inputPath);
        var outputPath = _pathAudio.join(
            _osAudio.tmpdir(),
            'anyheroespro_slice_' + Date.now() + '_' + Math.floor(Math.random() * 1000) + ext
        );
        var duration = Math.max(0.1, endTime - startTime);

        var args = [
            '-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats',
            '-vn', '-sn', '-dn',
            '-ss', startTime.toFixed(3),
            '-i', inputPath,
            '-t', duration.toFixed(3),
            '-c', 'copy',
            '-y',
            outputPath
        ];

        console.log('[AudioExtractor] Slicing audio:', startTime, 'to', endTime, '| args:', args.join(' '));

        _childProcess.execFile(ffmpegPath, args, { windowsHide: true }, function(err) {
            if (err) {
                // If codec copy fails (e.g. for some audio formats), retry with re-encoding
                console.warn('[AudioExtractor] Slicing copy failed, retrying with re-encode...');
                var fallbackArgs = [
                    '-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats',
                    '-vn', '-sn', '-dn',
                    '-ss', startTime.toFixed(3),
                    '-i', inputPath,
                    '-t', duration.toFixed(3),
                    '-y',
                    outputPath
                ];
                _childProcess.execFile(ffmpegPath, fallbackArgs, { windowsHide: true }, function(err2) {
                    if (err2) return reject(err2);
                    resolve(outputPath);
                });
            } else {
                resolve(outputPath);
            }
        });
    });
}

/**
 * Extract full continuous audio for an entire timeline sequence (single or multi-clip).
 * Guaranteed 100% time synchronization from 0.0s to sequence duration.
 * @param {Object} timelineInfo - Output from getTimelineMediaClipsInfo()
 * @param {boolean} useOriginal - Audio filter mode
 */
async function extractTimelineAudio(timelineInfo, useOriginal) {
    if (!timelineInfo || !timelineInfo.success) {
        throw new Error(timelineInfo ? timelineInfo.error : 'بيانات التايم لاين غير متوفرة');
    }

    var rawClips = Array.isArray(timelineInfo.clips) ? timelineInfo.clips.slice() : [];
    if (rawClips.length === 0 && timelineInfo.audioPath) {
        var fbDur = Number(timelineInfo.duration) || Number(timelineInfo.sequenceDuration) || 0;
        var fbIn = Number(timelineInfo.inPoint) || 0;
        var fbOut = Number(timelineInfo.outPoint) || (fbDur > 0 ? fbIn + fbDur : 0);
        rawClips.push({
            name: 'Master Audio',
            mediaPath: timelineInfo.audioPath,
            start: Number(timelineInfo.start) || 0,
            end: Number(timelineInfo.end) || fbDur,
            inPoint: fbIn,
            outPoint: fbOut,
            duration: fbDur
        });
    }
    if (rawClips.length === 0) {
        throw new Error('لا توجد كليبات وسائط على التايم لاين لاستخراج الصوت منها');
    }

    // 2. Filter out non-speech sound effects (SFX / Music / Whoosh)
    var clips = rawClips.filter(function(c) {
        var name = (c.name || '').toLowerCase();
        var media = (c.mediaPath || '').toLowerCase();
        if (name.indexOf('sfx') !== -1 || media.indexOf('sfx') !== -1) return false;
        if (name.indexOf('whoosh') !== -1 || media.indexOf('whoosh') !== -1) return false;
        return true;
    });
    if (clips.length === 0) clips = rawClips; // Fallback if all clips were filtered

    var ffmpegPath = findFFmpeg();
    if (!ffmpegPath) {
        ffmpegPath = await _downloadFFmpeg();
    }

    // 3. Single-Clip or Contiguous Same-Source Optimization (respecting exact timeline inPoint -> outPoint!)
    var allSameMedia = clips.length > 0 && clips.every(function(c) { return c.mediaPath === clips[0].mediaPath; });
    var startsAtZero = (Number(clips[0].start) || 0) <= 0.08;
    var isContiguous = allSameMedia && startsAtZero && clips.every(function(c, idx) {
        if (idx === 0) return true;
        return Math.abs((Number(c.inPoint) || 0) - (Number(clips[idx - 1].outPoint) || 0)) < 0.20;
    });

    if (allSameMedia && isContiguous) {
        var minIn = Math.max(0, Number(clips[0].inPoint) || 0);
        var lastClip = clips[clips.length - 1];
        var maxOut = Number(lastClip.outPoint) || 0;
        var clipSpanDur = (maxOut > minIn)
            ? (maxOut - minIn)
            : clips.reduce(function(acc, c) {
                var d = Number(c.duration) || Math.max(0, (Number(c.end) || 0) - (Number(c.start) || 0));
                return acc + d;
            }, 0);
        if (!(clipSpanDur > 0.1)) {
            clipSpanDur = Number(timelineInfo.sequenceDuration) || Number(timelineInfo.duration) || 0;
        }

        if (clipSpanDur > 0.1) {
            console.log('[AudioExtractor] 🎬 Extracting exact timeline range from media:', clips[0].mediaPath, 'In:', minIn.toFixed(3), 'Duration:', clipSpanDur.toFixed(3) + 's');

            var suffix = useOriginal ? 'original' : 'enhanced';
            var mediaStat = null;
            try { if (_fsAudio.existsSync(clips[0].mediaPath)) mediaStat = _fsAudio.statSync(clips[0].mediaPath); } catch (_) {}
            var safeMediaId = String(clips[0].mediaPath || '').toLowerCase().replace(/[^a-z0-9]/g, '_').slice(-48);
            var cacheKey = safeMediaId + '_' + (mediaStat ? Math.round(mediaStat.size / 1024) : 0) + '_' + minIn.toFixed(2) + '_' + clipSpanDur.toFixed(2) + '_' + suffix;
            var tempMasterPath = _pathAudio.join(_osAudio.tmpdir(), 'anyheroespro_tlcache_' + cacheKey + '.mp3');
            if (_fsAudio.existsSync(tempMasterPath) && _fsAudio.statSync(tempMasterPath).size > 2000) {
                console.log('[AudioExtractor] ⚡ Instant Disk Cache Hit (' + clipSpanDur.toFixed(2) + 's):', tempMasterPath);
                return tempMasterPath;
            }
            var singlePassFilter = useOriginal ? null : 'highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15:m=12.0:p=0.95';

            // Place -vn -sn -dn BEFORE -i and -t AFTER -i so FFmpeg skips video demuxing on 1.8GB MP4s with edit lists (3.5s vs 60s+)!
            var singleArgs = ['-vn', '-sn', '-dn'];
            if (minIn > 0.05) {
                singleArgs.push('-ss', minIn.toFixed(3));
            }
            singleArgs.push(
                '-i', clips[0].mediaPath,
                '-t', clipSpanDur.toFixed(3),
                '-map', '0:a:0?'
            );
            if (singlePassFilter) {
                singleArgs.push('-af', singlePassFilter);
            }
            singleArgs.push('-acodec', 'libmp3lame', '-b:a', '128k', '-ar', '16000', '-ac', '1', '-y', tempMasterPath);

            try {
                await _runAbortableFFmpeg(ffmpegPath, singleArgs, { timeout: 300000 });
            } catch (ffErr) {
                if (singlePassFilter) {
                    var fbSingleArgs = ['-vn', '-sn', '-dn'];
                    if (minIn > 0.05) {
                        fbSingleArgs.push('-ss', minIn.toFixed(3));
                    }
                    fbSingleArgs.push(
                        '-i', clips[0].mediaPath,
                        '-t', clipSpanDur.toFixed(3),
                        '-map', '0:a:0?',
                        '-acodec', 'libmp3lame', '-b:a', '128k', '-ar', '16000', '-ac', '1', '-y', tempMasterPath
                    );
                    await _runAbortableFFmpeg(ffmpegPath, fbSingleArgs, { timeout: 300000 });
                } else {
                    throw ffErr;
                }
            }

            if (_fsAudio.existsSync(tempMasterPath) && _fsAudio.statSync(tempMasterPath).size > 500) {
                console.log('[AudioExtractor] ✅ Exact Timeline Range Extracted (' + clipSpanDur.toFixed(2) + 's):', tempMasterPath);
                return tempMasterPath;
            }
        } else if (clips.length === 1) {
            console.log('[AudioExtractor] 🎬 Single clip without explicit trim bounds, extracting full media:', clips[0].mediaPath);
            return await extractAudio(clips[0].mediaPath, useOriginal);
        }
    }

    // 5. Multi-Source / Non-Contiguous Assembly:
    // Extract raw uncompressed WAV slices with fast audio-only demux (-vn -sn -dn before -i)
    // and apply Golden Rule audio enhancement in a SINGLE PASS on the complete stitched audio!
    var tempDir = _pathAudio.join(_osAudio.tmpdir(), 'anyheroespro_timeline_extract_' + Date.now());
    try { _fsAudio.mkdirSync(tempDir, { recursive: true }); } catch(me) {}

    var partFiles = [];
    console.log('[AudioExtractor] 🎬 Multi-Clip Audio Extraction: processing ' + clips.length + ' clips across timeline...');

    var _osPar = require('os');
    var _pathPar = require('path');
    var _fsPar = require('fs');
    var _cpPar = require('child_process');
    var _cryptoPar = require('crypto');
    var _parFfmpeg = (typeof findFFmpeg === 'function') ? findFFmpeg() : 'ffmpeg';
    var _anyheroesproSsdM4aMap = (typeof window !== 'undefined' && window._anyheroesproSsdAudioCacheMap) ? window._anyheroesproSsdAudioCacheMap : {};
    var _rawPartWavs = [];

    // ⚡ Parallel Pre-Extraction of Unique HDD/Slow Media Audio Tracks to SSD (.m4a stream copy)
    // Eliminates >40s HDD MP4 demux hangs by copying compressed audio streams concurrently (up to 20 ops/min workers).
    var _uniquePaths = [];
    var _seenSrcMap = {};
    for (var upi = 0; upi < clips.length; upi++) {
        var uPath = clips[upi] && clips[upi].mediaPath;
        if (uPath && !_seenSrcMap[uPath] && _fsPar.existsSync(uPath)) {
            _seenSrcMap[uPath] = true;
            _uniquePaths.push(uPath);
        }
    }

    if (_uniquePaths.length > 0) {
        var _homePar = (_osPar && typeof _osPar.homedir === 'function') ? _osPar.homedir() : '';
        var _ssdCacheDir = _homePar
            ? _pathPar.join(_homePar, '.anyheroespro', 'tl_src_cache')
            : _pathPar.join(_osPar.tmpdir(), 'anyheroespro_tl_src_cache');
        try { if (!_fsPar.existsSync(_ssdCacheDir)) _fsPar.mkdirSync(_ssdCacheDir, { recursive: true }); } catch (_) {}

        var _mp4FastMod = (typeof globalThis !== 'undefined' && globalThis.AnyheroesproMp4FastAudio)
            ? globalThis.AnyheroesproMp4FastAudio
            : ((typeof window !== 'undefined' && window.AnyheroesproMp4FastAudio) ? window.AnyheroesproMp4FastAudio : null);
        if (!_mp4FastMod && typeof require === 'function') {
            try {
                var _mp4Req = require('./mp4-fast-audio.js');
                _mp4FastMod = (_mp4Req && _mp4Req.extractMp4AacAudioAsync) ? _mp4Req : ((typeof globalThis !== 'undefined' && globalThis.AnyheroesproMp4FastAudio) || (typeof window !== 'undefined' && window.AnyheroesproMp4FastAudio) || null);
            } catch (_) {}
        }

        var _maxParWorkers = Math.min(_uniquePaths.length, 4);
        var _donePre = 0;
        var _nextPre = 0;

        var _runPreWorker = async function () {
            while (true) {
                if (_isAudioAborted()) throw _audioAbortErr();
                var uIdx = _nextPre++;
                if (uIdx >= _uniquePaths.length) return;
                var srcMedia = _uniquePaths[uIdx];
                if (!_anyheroesproSsdM4aMap[srcMedia] || !_fsPar.existsSync(_anyheroesproSsdM4aMap[srcMedia])) {
                    try {
                        var stMedia = _fsPar.statSync(srcMedia);
                        var cacheKey = _cryptoPar.createHash('md5').update(srcMedia + '|' + stMedia.size + '|' + Math.round(stMedia.mtimeMs || 0)).digest('hex').slice(0, 12);
                        var ssdAacTarget = _pathPar.join(_ssdCacheDir, 'src_' + cacheKey + '.aac');
                        var ssdM4aTarget = _pathPar.join(_ssdCacheDir, 'src_' + cacheKey + '.m4a');

                        if (_fsPar.existsSync(ssdAacTarget) && _fsPar.statSync(ssdAacTarget).size > 2048) {
                            _anyheroesproSsdM4aMap[srcMedia] = ssdAacTarget;
                        } else if (_fsPar.existsSync(ssdM4aTarget) && _fsPar.statSync(ssdM4aTarget).size > 4096) {
                            _anyheroesproSsdM4aMap[srcMedia] = ssdM4aTarget;
                        } else {
                            // 1. Fast Pure-Node MP4/MOV moov->AAC extraction (<50ms, skips 99% video bytes!)
                            var fastOk = false;
                            if (_mp4FastMod && typeof _mp4FastMod.extractMp4AacAudioAsync === 'function' && /\.(mp4|mov|m4v)$/i.test(srcMedia)) {
                                var fastRes = await _mp4FastMod.extractMp4AacAudioAsync(srcMedia, ssdAacTarget, { ncqDepth: 2 });
                                if (fastRes && fastRes.ok && _fsPar.existsSync(ssdAacTarget) && _fsPar.statSync(ssdAacTarget).size > 2048) {
                                    _anyheroesproSsdM4aMap[srcMedia] = ssdAacTarget;
                                    fastOk = true;
                                }
                            }
                            // 2. Fallback to FFmpeg stream copy only for non-MP4 / non-AAC sources
                            if (!fastOk) {
                                await new Promise(function (resCopy) {
                                    var proc = _cpPar.spawn(_parFfmpeg, [
                                        '-nostdin', '-hide_banner', '-loglevel', 'error',
                                        '-i', srcMedia,
                                        '-vn', '-sn', '-dn',
                                        '-map', '0:a:0',
                                        '-c:a', 'copy',
                                        '-y', ssdM4aTarget
                                    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
                                    var finished = false;
                                    var tmr = setTimeout(function () {
                                        if (!finished) {
                                            finished = true;
                                            try { proc.kill('SIGKILL'); } catch (_) {}
                                            try { if (_fsPar.existsSync(ssdM4aTarget) && _fsPar.statSync(ssdM4aTarget).size <= 4096) _fsPar.unlinkSync(ssdM4aTarget); } catch (_) {}
                                            resCopy();
                                        }
                                    }, 45000);
                                    if (proc && proc.on) {
                                        proc.on('close', function (code) {
                                            if (finished) return;
                                            finished = true;
                                            clearTimeout(tmr);
                                            if (code === 0 && _fsPar.existsSync(ssdM4aTarget) && _fsPar.statSync(ssdM4aTarget).size > 4096) {
                                                _anyheroesproSsdM4aMap[srcMedia] = ssdM4aTarget;
                                            }
                                            resCopy();
                                        });
                                        proc.on('error', function () {
                                            if (finished) return;
                                            finished = true;
                                            clearTimeout(tmr);
                                            resCopy();
                                        });
                                    } else {
                                        clearTimeout(tmr);
                                        resCopy();
                                    }
                                });
                            }
                        }
                    } catch (_eCache) {}
                }
                _donePre++;
                var _progFnPre = (typeof _updateSuperAnyheroespro3dProgress === 'function')
                    ? _updateSuperAnyheroespro3dProgress
                    : ((typeof window !== 'undefined' && typeof window._updateSuperAnyheroespro3dProgress === 'function') ? window._updateSuperAnyheroespro3dProgress : null);
                if (_progFnPre && !_isAudioAborted()) {
                    var pctPre = 11 + Math.round((_donePre / _uniquePaths.length) * 11);
                    _progFnPre(pctPre, 'stage1', '⚡ [1/6] سحب صوت ' + _donePre + ' / ' + _uniquePaths.length + ' فيديو بالتوازي على الـ SSD...', 'نسخ مسار الصوت المضغوط بسرعة 20x/min لتفادي بطء الهارد', {
                        task: 'استخراج متوازي (' + _donePre + '/' + _uniquePaths.length + ')',
                        log: 'Parallel SSD audio stream-copy: ' + _donePre + '/' + _uniquePaths.length + ' (' + _pathPar.basename(srcMedia) + ')'
                    });
                }
            }
        };

        var _preWorkers = [];
        for (var pw = 0; pw < _maxParWorkers; pw++) _preWorkers.push(_runPreWorker());
        await Promise.all(_preWorkers);
        if (typeof window !== 'undefined') window._anyheroesproSsdAudioCacheMap = _anyheroesproSsdM4aMap;
    }

    var timelineCursor = 0.0;
    for (var i = 0; i < clips.length; i++) {
        if (_isAudioAborted()) throw _audioAbortErr();
        var c = clips[i];
        var _progFnLoop = (typeof _updateSuperAnyheroespro3dProgress === 'function')
            ? _updateSuperAnyheroespro3dProgress
            : ((typeof window !== 'undefined' && typeof window._updateSuperAnyheroespro3dProgress === 'function') ? window._updateSuperAnyheroespro3dProgress : null);
        if (_progFnLoop && !_isAudioAborted()) {
            var pctClips = 22 + Math.round(((i + 1) / clips.length) * 4);
            _progFnLoop(pctClips, 'stage1', '🎬 [1/6] تجهيز شرائح التايم لاين (' + (i + 1) + ' / ' + clips.length + ' كليب)...', 'تحويل الشرائح إلى WAV خام 16kHz وربط الفريمات', {
                task: 'تحويل شريحة ' + (i + 1) + ' / ' + clips.length,
                log: 'Decoding slice ' + (i + 1) + ' of ' + clips.length + ' (' + (c.name || 'clip') + ')...'
            });
        }
        var cStart = Math.max(0, c.start || 0);
        var cEnd = Math.max(cStart, c.end || 0);

        // Skip clips that are completely covered by previously processed audio
        if (cEnd <= timelineCursor + 0.05) {
            continue;
        }

        // Gap detection: fill empty space on timeline with pristine silence
        if (cStart > timelineCursor + 0.04) {
            var gapDur = cStart - timelineCursor;
            var gapPath = _pathAudio.join(tempDir, 'gap_' + (i < 10 ? '0' + i : i) + '.wav');
            var gapArgs = ['-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', gapDur.toFixed(3), '-y', gapPath];
            try { await _runAbortableFFmpeg(ffmpegPath, gapArgs, { timeout: 15000 }); } catch(ge) {
                if (_isAudioAborted() || (ge && ge.isAnyheroesproAbort)) throw _audioAbortErr();
            }
            if (_fsAudio.existsSync(gapPath) && _fsAudio.statSync(gapPath).size > 100) {
                partFiles.push(gapPath);
            }
            timelineCursor = cStart;
        }

        var leadSkip = Math.max(0, timelineCursor - cStart);
        var inSec = Math.max(0, (c.inPoint || 0) + leadSkip);
        var outSec = c.outPoint ? c.outPoint : (c.inPoint + (cEnd - cStart));
        var dur = Math.max(0.05, outSec - inSec);

        var partPath = _pathAudio.join(tempDir, 'part_' + (i < 10 ? '0' + i : i) + '.wav');

        var isStillOrSilentPart = !!(c.isStillImage === true || c.hasAudio === false || /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(String(c.mediaPath || c.name || '')));
        if (isStillOrSilentPart || !_fsAudio.existsSync(c.mediaPath)) {
            if (!isStillOrSilentPart) {
                console.warn('[AudioExtractor] Media path not found on disk, using silent buffer:', c.mediaPath);
            }
            var silArgsMissing = ['-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', dur.toFixed(3), '-y', partPath];
            try { await _runAbortableFFmpeg(ffmpegPath, silArgsMissing, { timeout: 15000 }); } catch(se0) {
                if (_isAudioAborted() || (se0 && se0.isAnyheroesproAbort)) throw _audioAbortErr();
            }
        } else {
            // Audio-only index seeking: place -vn -sn -dn before -i and -t after -i for instant audio slice extraction
            var _fastSrcPath = (_anyheroesproSsdM4aMap && _anyheroesproSsdM4aMap[c.mediaPath] && _fsPar.existsSync(_anyheroesproSsdM4aMap[c.mediaPath])) ? _anyheroesproSsdM4aMap[c.mediaPath] : c.mediaPath;
            var args = (_fastSrcPath !== c.mediaPath) ? [] : ['-vn', '-sn', '-dn'];
            if (inSec > 0.05) {
                args.push('-ss', inSec.toFixed(3));
            }
            if (_fastSrcPath !== c.mediaPath) {
                args.push(
                    '-i', _fastSrcPath,
                    '-t', dur.toFixed(3),
                    '-acodec', 'pcm_s16le',
                    '-ar', '16000',
                    '-ac', '1',
                    '-y', partPath
                );
            } else {
                args.push(
                    '-i', c.mediaPath,
                    '-t', dur.toFixed(3),
                    '-map', '0:a:0?',
                    '-acodec', 'pcm_s16le',
                    '-ar', '16000',
                    '-ac', '1',
                    '-y', partPath
                );
            }
            if (partPath && _rawPartWavs.indexOf(partPath) === -1) {
                _rawPartWavs.push(partPath);
            }

            try {
                await _runAbortableFFmpeg(ffmpegPath, args, { timeout: 180000 });
            } catch (err) {
                if (_isAudioAborted() || (err && err.isAnyheroesproAbort)) throw _audioAbortErr();
                console.warn('[AudioExtractor] Part ' + i + ' extraction failed, using silent fallback:', err.message);
                var silArgs = ['-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono', '-t', dur.toFixed(3), '-y', partPath];
                try { await _runAbortableFFmpeg(ffmpegPath, silArgs, { timeout: 15000 }); } catch(se1) {
                    if (_isAudioAborted() || (se1 && se1.isAnyheroesproAbort)) throw _audioAbortErr();
                }
            }
        }

        if (_fsAudio.existsSync(partPath) && _fsAudio.statSync(partPath).size > 100) {
            partFiles.push(partPath);
        }
        timelineCursor += dur;
    }

    if (_isAudioAborted()) throw _audioAbortErr();

    if (partFiles.length === 0) {
        throw new Error('فشل استخراج مقاطع الصوت لكليبات التايم لاين');
    }

    // Write concat file list
    var listPath = _pathAudio.join(tempDir, 'concat_list.txt');
    var listContent = partFiles.map(function(p) { return "file '" + p.replace(/\\/g, '/') + "'"; }).join('\n');
    _fsAudio.writeFileSync(listPath, listContent, 'utf8');

    // Stitch raw uncompressed audio
    var rawStitchedPath = _pathAudio.join(tempDir, 'raw_stitched.wav');
    try {
        await _runAbortableFFmpeg(ffmpegPath, ['-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', '-y', rawStitchedPath], { timeout: 90000 });
    } catch (err) {
        if (_isAudioAborted() || (err && err.isAnyheroesproAbort)) throw _audioAbortErr();
        throw new Error('فشل دمج المقاطع الصوتية: ' + err.message);
    }

    // Single Full-Pass Enhancement on the complete stitched timeline audio
    var finalAudioPath = _pathAudio.join(_osAudio.tmpdir(), 'anyheroespro_timeline_master_' + Date.now() + '.mp3');
    var fullPassFilter = useOriginal ? null : 'highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15:m=12.0:p=0.95';

    var finalArgs = ['-i', rawStitchedPath];
    if (fullPassFilter) {
        finalArgs.push('-af', fullPassFilter);
    }
    finalArgs.push('-acodec', 'libmp3lame', '-b:a', '128k', '-ar', '16000', '-ac', '1', '-y', finalAudioPath);

    try {
        await _runAbortableFFmpeg(ffmpegPath, finalArgs, { timeout: 90000 });
    } catch (err) {
        if (_isAudioAborted() || (err && err.isAnyheroesproAbort)) throw _audioAbortErr();
        throw new Error('فشل معالجة الصوت المجمّع: ' + err.message);
    }

    // Persist fast concatenated Raw Un-Normalized 16kHz PCM WAV (Dual Audio Protocol: VAD/Pitch/LUFS without DynAudNorm)
    try {
        var _validRawParts = _rawPartWavs.filter(function (p) {
            try { return p && _fsPar.existsSync(p) && _fsPar.statSync(p).size > 44; } catch (_) { return false; }
        });
        if (_validRawParts.length > 0) {
            var _rawOutWav = _pathPar.join(_osPar.tmpdir(), 'anyheroespro_tl_raw_unnorm_' + Date.now() + '.wav');
            if (_validRawParts.length === 1) {
                _fsPar.copyFileSync(_validRawParts[0], _rawOutWav);
            } else {
                var _rawListTxt = _pathPar.join(_osPar.tmpdir(), 'anyheroespro_tl_raw_list_' + Date.now() + '.txt');
                _fsPar.writeFileSync(_rawListTxt, _validRawParts.map(function (p) { return "file '" + p.replace(/'/g, "'\\''") + "'"; }).join('\n'), 'utf8');
                _cpPar.execFileSync(_parFfmpeg, ['-f', 'concat', '-safe', '0', '-i', _rawListTxt, '-c', 'copy', '-y', _rawOutWav], { timeout: 15000, windowsHide: true });
                try { _fsPar.unlinkSync(_rawListTxt); } catch (_) {}
            }
            if (_fsPar.existsSync(_rawOutWav) && _fsPar.statSync(_rawOutWav).size > 44 && typeof window !== 'undefined') {
                window._anyheroesproLastRawWavPath = _rawOutWav;
                window._anyheroesproRawWavByAudioPath = window._anyheroesproRawWavByAudioPath || {};
                if (finalAudioPath) window._anyheroesproRawWavByAudioPath[finalAudioPath] = _rawOutWav;
            }
        }
    } catch (_eRawConcat) {}

    console.log('[AudioExtractor] ✅ Full Multi-Clip Timeline Audio Stitched with Single-Pass Enhancement:', finalAudioPath);
    return finalAudioPath;
}

if (typeof window !== 'undefined') {
    window.findFFmpeg = findFFmpeg;
    window.extractAudio = extractAudio;
    window.extractTimelineAudio = extractTimelineAudio;
    window.sliceAudio = sliceAudio;
    window.cleanupAudio = cleanupAudio;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        findFFmpeg: findFFmpeg,
        extractAudio: extractAudio,
        extractTimelineAudio: extractTimelineAudio,
        sliceAudio: sliceAudio,
        cleanupAudio: cleanupAudio
    };
}

