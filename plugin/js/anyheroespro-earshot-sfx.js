/**
 * ============================================================================
 * anyheroespro LAB — EARSHOT v0.4.1 + OPENVERSE API SFX & SMART FRAMING (v2.0)
 * ============================================================================
 * 1. Smart Video Orientation & Proportional (نسبة وتناسب) Framing Inspector:
 *    - Detects sideways/upside-down clips visually via Gemini Vision (`_callGeminiRaw`)
 *      + Premiere project cross-check + ffprobe stream rotation / Display Matrix.
 *    - Automatically rotates sideways clips upright (e.g. +90° clockwise) and matches
 *      sequence dimensions (1080x1920 vertical vs 1920x1080 landscape).
 *    - Proportional Zoom In / Zoom Out (`نسبة وتناسب`):
 *        * 4K sources (3840x2160 / 2160x3840) in Full HD sequence:
 *          Zoom Out = 50% (full frame), Zoom In = 56%–57% (+12% to +14% lossless headroom).
 *        * Native Full HD sources (1080x1920, including 1920x1080 DSLR clips rotated 90°):
 *          Zoom Out = 100% (full frame, zero crop), Zoom In = 103.5% (+3.5% for close/medium
 *          shots) or 105% (+5% for wide shots) so details & faces are never eaten!
 *
 * 2. Openverse Audio API (`https://api.openverse.org/v1/audio/`) + Earshot v0.4.1 Engine:
 *    - Queries `https://api.openverse.org/v1/audio/` for scene-expressive sound effects
 *      matching the caption semantics (heartbeat/medical, bell chime/solution, whoosh/question,
 *      pop/numbers, impact/hook, notification/CTA).
 *    - Masters downloaded audio via FFmpeg into clean 48kHz one-shot WAVs inside
 *      `earshot measure <wav> --json` (`onset_s`, `peak_s`, `lufs_i`), and places them at their
 *      exact caption timestamps on Premiere Pro track `"anyheroespro Earshot SFX"` (A4).
 * ============================================================================
 */
(function () {
    'use strict';

    var USER_HOME = (typeof process !== 'undefined' && process.env && (process.env.USERPROFILE || process.env.HOME))
        ? (process.env.USERPROFILE || process.env.HOME).replace(/\\/g, '/')
        : '';

    var EARSHOT_ROOT = USER_HOME + '/.anyheroespro/earshot';
    var EARSHOT_PYTHON = EARSHOT_ROOT + '/.venv/Scripts/python.exe';
    var EARSHOT_KIT_JSON = EARSHOT_ROOT + '/kits/anyheroespro_crisp.json';
    var EARSHOT_TAKES_DIR = EARSHOT_ROOT + '/takes/crisp';
    var EARSHOT_LOCK_PATH = EARSHOT_TAKES_DIR + '/kit.lock.json';
    var ORIENTATION_CACHE_PATH = EARSHOT_ROOT + '/media_orientation_cache.json';
    var REMOTION_SFX_DIR = EARSHOT_TAKES_DIR + '/remotion_sfx';
    var REMOTION_CATALOG_PATH = REMOTION_SFX_DIR + '/remotion_sfx_catalog.json';
    var WORKSPACE_REMOTION_CATALOG_PATH = '';
    var WORKSPACE_REMOTION_SRC_DIR = '';
    var OPENVERSE_RAW_CACHE_DIR = EARSHOT_ROOT + '/openverse_cache';
    var OPENVERSE_WAV_DIR = EARSHOT_TAKES_DIR + '/openverse';
    var OPENVERSE_INDEX_PATH = OPENVERSE_WAV_DIR + '/openverse_index.json';
    var OPENVERSE_API_BASE = 'https://api.openverse.org/v1';
    var WORKSPACE_EARSHOT_SRC = '';

    var _mediaInfoCache = {};
    var _orientationDiskLoaded = false;
    var _remotionCatalogCache = null;
    var _cachedKitLock = null;
    var _openverseIndexCache = null;
    var _lastEarshotReport = null;
    var _csiInstance = null;

    function _getCsi() {
        if (window.csInterface && typeof window.csInterface.evalScript === 'function') {
            return window.csInterface;
        }
        if (!_csiInstance && typeof CSInterface !== 'undefined') {
            try { _csiInstance = new CSInterface(); } catch (_) {}
        }
        return _csiInstance;
    }

    function _getReq() {
        return (window.cep_node && window.cep_node.require) || window.require || (typeof require !== 'undefined' ? require : null);
    }

    function _normPath(p) {
        return String(p || '').replace(/\\/g, '/').toLowerCase();
    }

    function _evalExtendScript(script, timeoutMs) {
        return new Promise(function (resolve) {
            var done = false;
            var timer = setTimeout(function () {
                if (!done) {
                    done = true;
                    resolve('__TIMEOUT__');
                }
            }, timeoutMs || 6000);

            function finish(res) {
                if (!done) {
                    done = true;
                    clearTimeout(timer);
                    resolve(res || '');
                }
            }

            try {
                if (typeof window._evalExtendScriptWithTimeout === 'function') {
                    window._evalExtendScriptWithTimeout(script, timeoutMs || 6000, finish);
                    return;
                }
                var csi = _getCsi();
                if (csi && typeof csi.evalScript === 'function') {
                    csi.evalScript(script, finish);
                } else if (window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === 'function') {
                    window.__adobe_cep__.evalScript(script, finish);
                } else {
                    finish('');
                }
            } catch (e) {
                finish('');
            }
        });
    }

    function _runCmd(bin, args, timeoutMs, cwd) {
        return new Promise(function (resolve) {
            var req = _getReq();
            if (!req) {
                return resolve({ code: -1, stdout: '', stderr: 'Node require unavailable' });
            }
            try {
                var cp = req('child_process');
                var fs = req('fs');
                var validCwd = (cwd && fs.existsSync(cwd)) ? cwd : undefined;
                var child = cp.spawn(bin, args || [], {
                    windowsHide: true,
                    cwd: validCwd
                });
                var out = '', err = '';
                var finished = false;
                var timer = setTimeout(function () {
                    if (!finished) {
                        finished = true;
                        try { child.kill(); } catch (_) {}
                        resolve({ code: -2, stdout: out, stderr: err || 'Timeout' });
                    }
                }, timeoutMs || 20000);

                if (child.stdout) child.stdout.on('data', function (d) { out += d.toString(); });
                if (child.stderr) child.stderr.on('data', function (d) { err += d.toString(); });
                child.on('close', function (code) {
                    if (!finished) {
                        finished = true;
                        clearTimeout(timer);
                        resolve({ code: code, stdout: out, stderr: err });
                    }
                });
                child.on('error', function (e) {
                    if (!finished) {
                        finished = true;
                        clearTimeout(timer);
                        resolve({ code: -3, stdout: out, stderr: e ? e.message : 'Spawn error' });
                    }
                });
            } catch (ex) {
                resolve({ code: -4, stdout: '', stderr: ex.message || String(ex) });
            }
        });
    }

    function _findFFprobe() {
        var req = _getReq();
        if (!req) return 'ffprobe';
        var fs = req('fs');
        var candidates = [
            'C:/ffmpeg/bin/ffprobe.exe',
            'C:/Program Files/ffmpeg/bin/ffprobe.exe',
            'C:/ProgramData/chocolatey/bin/ffprobe.exe'
        ];
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (fs.existsSync(candidates[i])) return candidates[i];
            } catch (_) {}
        }
        return 'ffprobe';
    }

    function _findFFmpeg() {
        if (typeof window.findFFmpeg === 'function') {
            try {
                var f = window.findFFmpeg();
                if (f) return f;
            } catch (_) {}
        }
        var req = _getReq();
        if (!req) return 'ffmpeg';
        var fs = req('fs');
        var candidates = [
            'C:/ffmpeg/bin/ffmpeg.exe',
            'C:/Program Files/ffmpeg/bin/ffmpeg.exe',
            'C:/ProgramData/chocolatey/bin/ffmpeg.exe'
        ];
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (fs.existsSync(candidates[i])) return candidates[i];
            } catch (_) {}
        }
        return 'ffmpeg';
    }

    function _normalizeRightAngle(deg) {
        if (deg === undefined || deg === null || isNaN(Number(deg))) return 0;
        var d = ((Math.round(Number(deg)) % 360) + 360) % 360;
        if (Math.abs(d - 90) <= 8) return 90;
        if (Math.abs(d - 180) <= 8) return 180;
        if (Math.abs(d - 270) <= 8) return 270;
        return 0;
    }

    function _updateEarshotUiStatus(html, borderColor) {
        try {
            var el = document.getElementById('superAnyheroesproEarshotStatus');
            if (el) {
                el.style.display = 'block';
                el.innerHTML = html;
                if (borderColor) el.style.borderColor = borderColor;
            }
        } catch (_) {}
    }

    // =========================================================================
    // 1. SMART VIDEO ORIENTATION & PROPORTIONAL (نسبة وتناسب) FRAMING INSPECTOR
    // =========================================================================

    function _loadOrientationDiskCache() {
        if (_orientationDiskLoaded) return _mediaInfoCache;
        _orientationDiskLoaded = true;
        var req = _getReq();
        if (!req) return _mediaInfoCache;
        var fs = req('fs');
        try {
            if (fs.existsSync(ORIENTATION_CACHE_PATH)) {
                var diskObj = JSON.parse(fs.readFileSync(ORIENTATION_CACHE_PATH, 'utf8') || '{}');
                for (var k in diskObj) {
                    if (Object.prototype.hasOwnProperty.call(diskObj, k) && diskObj[k] && diskObj[k].visionChecked) {
                        _mediaInfoCache[k] = diskObj[k];
                    }
                }
            }
        } catch (_) {}
        return _mediaInfoCache;
    }

    function _saveOrientationDiskCache() {
        var req = _getReq();
        if (!req) return;
        var fs = req('fs');
        try {
            if (!fs.existsSync(EARSHOT_ROOT)) fs.mkdirSync(EARSHOT_ROOT, { recursive: true });
            fs.writeFileSync(ORIENTATION_CACHE_PATH, JSON.stringify(_mediaInfoCache, null, 2), 'utf8');
        } catch (_) {}
    }

    /**
     * Queries Premiere Pro for active sequence clips AND checks if any other sequence
     * in the project (or `$._anyheroesproOriginalSnapshot`) already has clips/rotations.
     */
    async function _queryPremiereSequenceOrientationData() {
        var jsx = '(function(){' +
            'try {' +
            '  if (!app.project || !app.project.activeSequence) return JSON.stringify({error:"no_active_seq"});' +
            '  var activeSeq = app.project.activeSequence;' +
            '  var st = activeSeq.getSettings();' +
            '  var knownRotByPath = {};' +
            '  for (var s = 0; s < app.project.sequences.numSequences; s++) {' +
            '    var sq = app.project.sequences[s];' +
            '    for (var vt = 0; vt < sq.videoTracks.numTracks; vt++) {' +
            '      var tr = sq.videoTracks[vt];' +
            '      for (var ci = 0; ci < tr.clips.numItems; ci++) {' +
            '        var cp = tr.clips[ci];' +
            '        var mp = (cp.projectItem && cp.projectItem.getMediaPath) ? cp.projectItem.getMediaPath() : "";' +
            '        if (!mp) continue;' +
            '        var key = String(mp).replace(/\\\\/g, "/").toLowerCase();' +
            '        if (cp.components) {' +
            '          for (var k = 0; k < cp.components.numItems; k++) {' +
            '            var comp = cp.components[k];' +
            '            if (comp.displayName === "Motion" || comp.matchName === "AE.ADBE Motion") {' +
            '              for (var p = 0; p < comp.properties.numItems; p++) {' +
            '                var pr = comp.properties[p];' +
            '                var dn = (pr.displayName || "").toLowerCase();' +
            '                if (dn.indexOf("rotation") !== -1 || dn.indexOf("دوران") !== -1 || p === 4) {' +
            '                  var rv = Number(pr.getValue());' +
            '                  if (!isNaN(rv) && Math.abs(rv) >= 45) knownRotByPath[key] = rv;' +
            '                }' +
            '              }' +
            '            }' +
            '          }' +
            '        }' +
            '      }' +
            '    }' +
            '  }' +
            '  var clips = [];' +
            '  for (var vt2 = 0; vt2 < activeSeq.videoTracks.numTracks; vt2++) {' +
            '    var tr2 = activeSeq.videoTracks[vt2];' +
            '    for (var ci2 = 0; ci2 < tr2.clips.numItems; ci2++) {' +
            '      var cp2 = tr2.clips[ci2];' +
            '      if (cp2.name && (cp2.name.indexOf("ANYHEROESPRO_") === 0 || cp2.name.indexOf("Adjustment") !== -1)) continue;' +
            '      var mp2 = (cp2.projectItem && cp2.projectItem.getMediaPath) ? cp2.projectItem.getMediaPath() : "";' +
            '      if (!mp2) continue;' +
            '      var key2 = String(mp2).replace(/\\\\/g, "/").toLowerCase();' +
            '      var curRot = 0;' +
            '      if (cp2.components) {' +
            '        for (var k2 = 0; k2 < cp2.components.numItems; k2++) {' +
            '          var comp2 = cp2.components[k2];' +
            '          if (comp2.displayName === "Motion" || comp2.matchName === "AE.ADBE Motion") {' +
            '            for (var p2 = 0; p2 < comp2.properties.numItems; p2++) {' +
            '              var pr2 = comp2.properties[p2];' +
            '              var dn2 = (pr2.displayName || "").toLowerCase();' +
            '              if (dn2.indexOf("rotation") !== -1 || dn2.indexOf("دوران") !== -1 || p2 === 4) {' +
            '                curRot = Number(pr2.getValue()) || 0;' +
            '              }' +
            '            }' +
            '          }' +
            '        }' +
            '      }' +
            '      clips.push({' +
            '        name: cp2.name,' +
            '        mediaPath: mp2,' +
            '        normPath: key2,' +
            '        inSec: cp2.inPoint ? cp2.inPoint.seconds : 0,' +
            '        outSec: cp2.outPoint ? cp2.outPoint.seconds : 5,' +
            '        currentRotation: curRot,' +
            '        projectKnownRotation: (knownRotByPath[key2] !== undefined) ? knownRotByPath[key2] : curRot' +
            '      });' +
            '    }' +
            '  }' +
            '  if (clips.length === 0 && typeof $._anyheroesproOriginalSnapshot === "object" && $._anyheroesproOriginalSnapshot && $._anyheroesproOriginalSnapshot.videoClips) {' +
            '    var vc = $._anyheroesproOriginalSnapshot.videoClips;' +
            '    for (var vi = 0; vi < vc.length; vi++) {' +
            '      var vci = vc[vi];' +
            '      var vmp = (vci.projectItem && vci.projectItem.getMediaPath) ? vci.projectItem.getMediaPath() : "";' +
            '      if (!vmp) continue;' +
            '      var vkey = String(vmp).replace(/\\\\/g, "/").toLowerCase();' +
            '      clips.push({' +
            '        name: vci.name || "Clip",' +
            '        mediaPath: vmp,' +
            '        normPath: vkey,' +
            '        inSec: vci.inSec || 0,' +
            '        outSec: vci.outSec || 5,' +
            '        currentRotation: vci.motionRotation || 0,' +
            '        projectKnownRotation: (knownRotByPath[vkey] !== undefined) ? knownRotByPath[vkey] : (vci.motionRotation || 0)' +
            '      });' +
            '    }' +
            '  }' +
            '  return JSON.stringify({' +
            '    seqName: activeSeq.name,' +
            '    seqW: st ? st.videoFrameWidth : 1080,' +
            '    seqH: st ? st.videoFrameHeight : 1920,' +
            '    clips: clips' +
            '  });' +
            '} catch(e) { return JSON.stringify({error: e.toString()}); }' +
            '})()';

        var raw = await _evalExtendScript(jsx, 5000);
        try {
            return JSON.parse(raw || '{}');
        } catch (_) {
            return { error: 'parse_error' };
        }
    }

    /**
     * Uses Gemini Vision (`_callGeminiRaw` from `js/gemini.js`) on an extracted raw video frame
     * to visually understand:
     *   1) `clockwise_rotation_needed` (0, 90, 180, or 270) so a sideways speaker stands upright.
     *   2) `shot_scale` ("closeup", "medium", or "wide") to calculate proportional (نسبة وتناسب)
     *      zoom-in percentage (`recommended_fhd_zoom_pct`, e.g. 3.5% for close-up Full HD).
     */
    async function _detectVisualUprightRotationAndShotWithGemini(mediaPath, sampleSec) {
        var fallback = { rotation: 0, shotScale: 'closeup', recommendedFhdZoomPct: 14, verified: false };
        var req = _getReq();
        var rawCaller = (typeof _callGeminiRaw === 'function')
            ? _callGeminiRaw
            : (typeof window !== 'undefined' && typeof window._callGeminiRaw === 'function' ? window._callGeminiRaw : null);
        if (!req || !rawCaller) {
            return fallback;
        }
        var fs = req('fs');
        var path = req('path');
        var os = req('os');

        var tmpFrame = path.join(os.tmpdir(), 'anyheroespro_orient_' + Date.now() + '.jpg');
        try {
            var ffmpeg = _findFFmpeg();
            var seek = Math.max(0.4, Math.min(8.0, Number(sampleSec) || 1.8)).toFixed(2);
            await _runCmd(ffmpeg, [
                '-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats',
                '-an', '-sn', '-dn',
                '-y', '-ss', seek, '-i', mediaPath,
                '-frames:v', '1', '-vf', 'scale=540:-1', '-q:v', '3', tmpFrame
            ], 20000);

            if (!fs.existsSync(tmpFrame)) return fallback;
            var b64 = fs.readFileSync(tmpFrame).toString('base64');
            try { fs.unlinkSync(tmpFrame); } catch (_) {}

            var prompt = 'You are an elite cinematographer and video director inspecting a raw camera video frame.\n' +
                'Analyze TWO things about the person/subject in this frame:\n' +
                '1. `clockwise_rotation_needed` (0, 90, 180, or 270): What clockwise rotation in degrees in Adobe Premiere Pro makes the person stand naturally upright?\n' +
                '   - If the person is already upright (head at top): 0\n' +
                '   - If the person is lying sideways with their head pointing to the LEFT (9 O\'clock) and body to the right: rotating +90 degrees clockwise makes them stand upright -> 90\n' +
                '   - If the person is upside-down (head at bottom): 180\n' +
                '   - If the person is lying sideways with their head pointing to the RIGHT (3 O\'clock): rotating +270 (-90) degrees clockwise makes them stand upright -> 270\n' +
                '2. `shot_scale` ("closeup", "medium", or "wide") and `recommended_fhd_zoom_pct` (number between 3.0 and 5.5):\n' +
                '   - If the speaker is framed close or medium-close (head & shoulders fill a large portion of the frame), on a 1080x1920 Full HD timeline we must NOT zoom in heavily or we will crop/eat their face -> set `shot_scale`: "closeup" and `recommended_fhd_zoom_pct`: 3.5.\n' +
                '   - If the speaker is framed wide with lots of room around them -> set `shot_scale`: "wide" and `recommended_fhd_zoom_pct`: 5.0.\n' +
                'Return ONLY valid JSON: {"clockwise_rotation_needed": 90, "shot_scale": "closeup", "recommended_fhd_zoom_pct": 3.5}';

            var body = {
                contents: [{
                    role: 'user',
                    parts: [
                        { inlineData: { mimeType: 'image/jpeg', data: b64 } },
                        { text: prompt }
                    ]
                }],
                generationConfig: {
                    temperature: 0.0,
                    maxOutputTokens: 1024,
                    responseMimeType: 'application/json',
                    thinkingConfig: { thinkingBudget: 0 }
                }
            };

            var textOut = '';
            try {
                textOut = await rawCaller('gemini-2.5-flash', body);
            } catch (_) {
                delete body.generationConfig.thinkingConfig;
                textOut = await rawCaller('gemini-2.5-flash', body);
            }
            var m = String(textOut || '').match(/\{[\s\S]*\}/);
            if (m) {
                var parsed = JSON.parse(m[0]);
                var rot = _normalizeRightAngle(parsed.clockwise_rotation_needed);
                var sc = String(parsed.shot_scale || 'closeup').toLowerCase();
                var zPct = Number(parsed.recommended_fhd_zoom_pct);
                if (!(zPct >= 10.0 && zPct <= 20.0)) {
                    zPct = (sc === 'wide') ? 15.0 : 14.0;
                }
                return {
                    rotation: rot,
                    shotScale: sc,
                    recommendedFhdZoomPct: zPct,
                    verified: true
                };
            }
        } catch (e) {
            try { if (fs.existsSync(tmpFrame)) fs.unlinkSync(tmpFrame); } catch (_) {}
            console.warn('[AnyheroesproOrientation] Vision check warning:', e.message || e);
        }
        return fallback;
    }

    /**
     * Probes all video clips in the active sequence for true dimensions, upright orientation,
     * and proportional shot scale. Caches results by normalized file path (in memory + on disk).
     */
    async function probeTimelineMediaOrientation(options) {
        options = options || {};
        _loadOrientationDiskCache();
        var toggleEl = document.getElementById('superAnyheroesproSmartOrientationCheck');
        if (toggleEl && !toggleEl.checked && !options.force) {
            return _mediaInfoCache;
        }

        var seqData = await _queryPremiereSequenceOrientationData();
        if (!seqData || !Array.isArray(seqData.clips) || seqData.clips.length === 0) {
            return _mediaInfoCache;
        }

        var ffprobe = _findFFprobe();
        var seenPaths = {};
        var updatedDisk = false;

        for (var i = 0; i < seqData.clips.length; i++) {
            var clip = seqData.clips[i];
            var normKey = clip.normPath || _normPath(clip.mediaPath);
            if (!normKey || seenPaths[normKey]) continue;
            seenPaths[normKey] = true;

            var cached = _mediaInfoCache[normKey];
            var curRot = _normalizeRightAngle(clip.currentRotation);
            var projRot = _normalizeRightAngle(clip.projectKnownRotation);

            if (cached && cached.visionChecked && !options.forceVision) {
                if (curRot !== 0) cached.motionRotation = curRot;
                else if (projRot !== 0 && cached.motionRotation === 0) cached.motionRotation = projRot;
                if (!(cached.recommendedFhdZoomPct >= 10)) cached.recommendedFhdZoomPct = 14;
                var cSwap = (cached.motionRotation === 90 || cached.motionRotation === 270);
                cached.displayW = cSwap ? cached.rawH : cached.rawW;
                cached.displayH = cSwap ? cached.rawW : cached.rawH;
                continue;
            }

            var rawW = 1920, rawH = 1080, streamRot = 0;
            var pRes = await _runCmd(ffprobe, [
                '-v', 'quiet',
                '-print_format', 'json',
                '-show_streams',
                '-select_streams', 'v:0',
                clip.mediaPath
            ], 6000);

            if (pRes && pRes.stdout) {
                try {
                    var info = JSON.parse(pRes.stdout);
                    var st = info.streams && info.streams[0];
                    if (st) {
                        rawW = parseInt(st.width, 10) || 1920;
                        rawH = parseInt(st.height, 10) || 1080;
                        if (st.tags && st.tags.rotate !== undefined) {
                            streamRot = _normalizeRightAngle(st.tags.rotate);
                        }
                        if (!streamRot && Array.isArray(st.side_data_list)) {
                            for (var sd = 0; sd < st.side_data_list.length; sd++) {
                                if (st.side_data_list[sd].rotation !== undefined) {
                                    streamRot = _normalizeRightAngle(st.side_data_list[sd].rotation);
                                    break;
                                }
                            }
                        }
                    }
                } catch (_) {}
            }

            var resolvedRot = curRot || projRot || streamRot || 0;
            var shotScale = (cached && cached.shotScale) ? cached.shotScale : 'closeup';
            var recommendedFhdZoomPct = (cached && cached.recommendedFhdZoomPct >= 10) ? cached.recommendedFhdZoomPct : 14;
            var visionChecked = Boolean(cached && cached.visionChecked);

            // Visually inspect 1 frame via Gemini Vision when orientation is 0° on a clip OR when force/allowVisionCheck is enabled
            if (options.allowVisionCheck !== false && (!visionChecked || resolvedRot === 0 || options.forceVision)) {
                var sampleMid = Math.max(0.8, Math.min(4.0, ((Number(clip.inSec) || 0) + (Number(clip.outSec) || 2.5)) / 2));
                var vCheck = await _detectVisualUprightRotationAndShotWithGemini(clip.mediaPath, sampleMid);
                if (vCheck && vCheck.verified) {
                    visionChecked = true;
                    shotScale = vCheck.shotScale || 'closeup';
                    recommendedFhdZoomPct = (vCheck.recommendedFhdZoomPct >= 10) ? vCheck.recommendedFhdZoomPct : 14;
                    if (vCheck.rotation === 90 || vCheck.rotation === 180 || vCheck.rotation === 270) {
                        resolvedRot = vCheck.rotation;
                        console.log('[AnyheroesproOrientation] Gemini Vision auto-detected crooked/sideways clip:', clip.name, '-> +' + resolvedRot + '° clockwise (' + shotScale + ', zoom +' + recommendedFhdZoomPct + '%)');
                    } else if (streamRot === 0 && projRot === 0) {
                        resolvedRot = 0;
                    }
                }
            }

            var swap = (resolvedRot === 90 || resolvedRot === 270);
            var dispW = swap ? rawH : rawW;
            var dispH = swap ? rawW : rawH;
            var maxDim = Math.max(dispW, dispH);
            var minDim = Math.min(dispW, dispH);

            _mediaInfoCache[normKey] = {
                mediaPath: clip.mediaPath,
                rawW: rawW,
                rawH: rawH,
                displayW: dispW,
                displayH: dispH,
                streamRotation: streamRot,
                motionRotation: resolvedRot,
                shotScale: shotScale,
                recommendedFhdZoomPct: recommendedFhdZoomPct,
                visionChecked: visionChecked,
                is4K: (maxDim >= 3000 && minDim >= 1600),
                isNativeFullHD: (maxDim <= 2000 && minDim <= 1150)
            };
            updatedDisk = true;
        }

        if (updatedDisk) {
            _saveOrientationDiskCache();
        }

        return _mediaInfoCache;
    }

    function getCachedMediaInfo() {
        _loadOrientationDiskCache();
        return _mediaInfoCache;
    }

    /**
     * Attaches orientation & proportional (نسبة وتناسب) zoom config onto any anyheroespro Master 1/2/3 config object.
     * - 4K in Full HD (50% cover) -> +18% lossless zoom-in (50% -> 59%, within 100% lossless ceiling)
     * - Native Full HD (100% cover) -> +14% proportional zoom-in (100% -> 114%, targetScale = baseFitScale * 1.14)
     * - Source < Sequence (>100% cover) -> capped at +10% (baseFitScale * 1.10) to avoid pixelation
     */
    function enrichMasterConfigWithSmartFraming(config) {
        if (!config) return config;
        var toggleEl = document.getElementById('superAnyheroesproSmartOrientationCheck');
        var enabled = toggleEl ? toggleEl.checked : true;
        config.smartFraming = enabled;
        config.autoFullHdFor4K = enabled;
        config.autoMatchOrientation = enabled;
        config.zoomInPercent = 14;          // Relative zoom: targetScale = baseFitScale * 1.14 (+14%)
        config.nativeZoomInPercent = 14;    // 100% -> 114% on 1:1 Full HD
        config.fourKZoomInPercent = 18;     // 50% -> 59% (+18% lossless zoom on 4K in 1080p)
        config.maxUpscaleZoomPercent = 10;  // Max +10% (1.10x) when source < sequence to prevent pixelation
        config.mediaInfo = _mediaInfoCache;
        // Caption-aware Smart SFX engine owns SFX placement -> anyheroespro Master skips its fixed SFX_03/SFX_08 pattern on A2
        var sfxToggle = document.getElementById('superAnyheroesproEarshotSfxCheck');
        config.smartSfxEngine = Boolean((sfxToggle ? sfxToggle.checked : true) && _loadRemotionStudioCatalog());
        return config;
    }

    async function applySmartOrientationToTimeline(options) {
        options = options || {};
        var toggleEl = document.getElementById('superAnyheroesproSmartOrientationCheck');
        if (toggleEl && !toggleEl.checked && !options.force) {
            return { skipped: true };
        }
        await probeTimelineMediaOrientation(options);
        var req = _getReq();
        if (!req) return { skipped: true };
        var fs = req('fs');
        var path = req('path');
        var os = req('os');
        var cfg = enrichMasterConfigWithSmartFraming({});
        var tmpFile = path.join(os.tmpdir(), 'anyheroespro_smart_orient_' + Date.now() + '.json');
        try {
            fs.writeFileSync(tmpFile, JSON.stringify(cfg), 'utf8');
            var raw = await _evalExtendScript("anyheroesproApplySmartOrientationAndFramingFromFile('" + tmpFile.replace(/\\/g, '/') + "')", 6000);
            try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (_) {}
            return JSON.parse(raw || '{}');
        } catch (e) {
            try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (_) {}
            return { success: false, error: e.message || String(e) };
        }
    }

    // =========================================================================
    // 2. OPENVERSE AUDIO API (`https://api.openverse.org/v1/audio/`) PLUGIN
    //    Scene-Expressive SFX Search, Download, FFmpeg One-Shot Mastering & Cache
    // =========================================================================

    function _loadOpenverseIndex() {
        if (_openverseIndexCache) return _openverseIndexCache;
        var req = _getReq();
        if (!req) return {};
        var fs = req('fs');
        try {
            if (fs.existsSync(OPENVERSE_INDEX_PATH)) {
                _openverseIndexCache = JSON.parse(fs.readFileSync(OPENVERSE_INDEX_PATH, 'utf8') || '{}');
                return _openverseIndexCache;
            }
        } catch (_) {}
        _openverseIndexCache = {};
        return _openverseIndexCache;
    }

    function _saveOpenverseIndex(idx) {
        _openverseIndexCache = idx || {};
        var req = _getReq();
        if (!req) return;
        var fs = req('fs');
        try {
            if (!fs.existsSync(OPENVERSE_WAV_DIR)) fs.mkdirSync(OPENVERSE_WAV_DIR, { recursive: true });
            fs.writeFileSync(OPENVERSE_INDEX_PATH, JSON.stringify(_openverseIndexCache, null, 2), 'utf8');
        } catch (_) {}
    }

    function _httpGetBuffer(urlStr, timeoutMs, maxRedirects) {
        return new Promise(function (resolve, reject) {
            var req = _getReq();
            if (!req) return reject(new Error('Node require unavailable'));
            if (maxRedirects === undefined) maxRedirects = 4;
            if (maxRedirects < 0) return reject(new Error('Too many redirects'));

            try {
                var mod = urlStr.indexOf('https:') === 0 ? req('https') : req('http');
                var parsedUrl = new URL(urlStr);
                var opts = {
                    hostname: parsedUrl.hostname,
                    port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
                    path: parsedUrl.pathname + (parsedUrl.search || ''),
                    method: 'GET',
                    headers: {
                        'User-Agent': 'Anyheroespro/3.5 (https://anyheroespro.local; AI Video Editor)',
                        'Accept': 'application/json, audio/*, */*'
                    }
                };
                var done = false;
                var timer = setTimeout(function () {
                    if (!done) {
                        done = true;
                        try { request.destroy(); } catch (_) {}
                        reject(new Error('HTTP timeout: ' + urlStr));
                    }
                }, timeoutMs || 10000);

                var request = mod.request(opts, function (res) {
                    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers && res.headers.location) {
                        clearTimeout(timer);
                        done = true;
                        var nextUrl = res.headers.location;
                        if (nextUrl.indexOf('http') !== 0) {
                            nextUrl = parsedUrl.protocol + '//' + parsedUrl.host + nextUrl;
                        }
                        res.resume();
                        _httpGetBuffer(nextUrl, timeoutMs, maxRedirects - 1).then(resolve).catch(reject);
                        return;
                    }
                    if (res.statusCode < 200 || res.statusCode >= 300) {
                        clearTimeout(timer);
                        done = true;
                        res.resume();
                        reject(new Error('HTTP ' + res.statusCode + ' for ' + urlStr));
                        return;
                    }
                    var chunks = [];
                    res.on('data', function (c) { chunks.push(c); });
                    res.on('end', function () {
                        if (!done) {
                            done = true;
                            clearTimeout(timer);
                            resolve(Buffer.concat(chunks));
                        }
                    });
                });
                request.on('error', function (err) {
                    if (!done) {
                        done = true;
                        clearTimeout(timer);
                        reject(err);
                    }
                });
                request.end();
            } catch (ex) {
                reject(ex);
            }
        });
    }

    /**
     * Searches `https://api.openverse.org/v1/audio/` for expressive sound effects.
     * Ranks short, punchy sound effects (`duration <= 10000 ms`) with direct audio URLs first.
     */
    async function searchOpenverseAudio(query, options) {
        options = options || {};
        var q = String(query || '').trim();
        if (!q) return [];
        var pageSize = options.pageSize || 15;
        var apiUrl = OPENVERSE_API_BASE + '/audio/?q=' + encodeURIComponent(q) + '&page_size=' + pageSize;
        try {
            var buf = await _httpGetBuffer(apiUrl, options.timeoutMs || 8000);
            var data = JSON.parse(buf.toString('utf8') || '{}');
            var results = Array.isArray(data.results) ? data.results : [];
            // Score & sort candidates so short, real sound effects come first
            var scored = [];
            for (var i = 0; i < results.length; i++) {
                var item = results[i];
                if (!item || !item.url) continue;
                var durMs = Number(item.duration) || 0;
                // Skip very long music tracks (> 25 seconds)
                if (durMs > 25000) continue;
                var ft = String(item.filetype || '').toLowerCase();
                var score = 50;
                if (durMs >= 150 && durMs <= 3500) score += 45;
                else if (durMs > 3500 && durMs <= 8000) score += 25;
                else if (durMs > 8000 && durMs <= 15000) score += 10;
                if (ft === 'wav' || ft === 'mp3' || ft === 'ogg' || ft === 'flac') score += 15;
                if (item.category === 'sound_effect' || item.category === 'sound') score += 25;
                scored.push({
                    score: score,
                    id: item.id,
                    title: item.title || q,
                    url: item.url,
                    durationMs: durMs,
                    filetype: ft || 'mp3',
                    creator: item.creator || 'Openverse Creator',
                    license: item.license || 'cc0',
                    foreignLandingUrl: item.foreign_landing_url || ''
                });
            }
            scored.sort(function (a, b) { return b.score - a.score; });
            return scored;
        } catch (e) {
            console.warn('[AnyheroesproOpenverse] API search warning for "' + q + '":', e.message || e);
            return [];
        }
    }

    /**
     * Maps a caption's Arabic/English meaning to a scene-expressive Openverse SFX query + slug.
     */
    function _resolveOpenverseScenePreset(capText, category, role) {
        var txt = String(capText || '').trim();
        var lower = txt.toLowerCase();

        // 1. Medical / Clinical / Heart / Blood / Brain / Nerves / Pain / Orthopedics
        if (/(قلب|شرايين|شريان|دم|نبض|مخ|أعصاب|عصب|ألم|وجع|ضغط|سكر|القدم السكري|أطراف صناعية|مفصل|ركبة|كاحل|رباط صليبي|غضروف|عمود فقري|جلطة|نزيف|basilar|blood flow|carotid|stroke|vascular|doppler|ultrasound|prosthesis|socket|surgery|complications|hypertrichosis)/i.test(lower)) {
            return {
                slug: 'scene_medical_pulse',
                query: 'heartbeat pulse sound',
                fallbackQuery: 'beep monitor sound',
                labelAr: 'مؤثر نبض طبي معبر عن المشهد (Openverse Medical Pulse)',
                maxDurSec: 1.35,
                gainDb: -14.5
            };
        }

        // 2. Danger / Warning / Problem / Error / Mistake
        if (/(خطر|كارثة|مشكلة|غلط|خطأ|إصابة|قطع|تلف|مضاعفات|حذار|احذر|ممنوع|فشل|human error|error|danger|warning)/i.test(lower)) {
            return {
                slug: 'scene_warning_impact',
                query: 'dramatic hit sound effect',
                fallbackQuery: 'alert beep sound',
                labelAr: 'مؤثر تنبيه درامي معبر عن المشهد (Openverse Alert Impact)',
                maxDurSec: 1.25,
                gainDb: -14.0
            };
        }

        // 3. Positive Solution / Hospital / Clinic / Doctor / Recovery / Brand
        if (category === 'solution_confirm' || /(الحل|علاج|شفاء|بنجاح|أفضل|الأفضل|نصيحة|مستشفى|عيادة|عيادات|دكتور|دكتورة|شركة الأهلي|المقطم|al ahly|orthomedics|ottobock|össur|ivan clinic|best solution|back support|long term quality|after service)/i.test(lower)) {
            return {
                slug: 'scene_solution_chime',
                query: 'bell chime sound effect',
                fallbackQuery: 'ding notification sound',
                labelAr: 'رنين إيجابي معبر عن الحل أو الكيان الطبي (Openverse Chime)',
                maxDurSec: 1.40,
                gainDb: -14.5
            };
        }

        // 4. Numbers / Dates / Percentages / Money / Offers
        if (category === 'number_stat' || /(\d+\s*[\/\-:]\s*\d+|\d+\s*(%|في المية|جنيه|دولار|يوم|أسبوع|سنة|درجة)|\b\d{2,}\b|خصم|سعر|عرض|offer|discount)/i.test(lower)) {
            return {
                slug: 'scene_number_pop',
                query: 'pop click sound effect',
                fallbackQuery: 'button click sound',
                labelAr: 'مؤثر رقمي خاطف لإبراز الأرقام والنسب (Openverse Digital Pop)',
                maxDurSec: 0.85,
                gainDb: -15.0
            };
        }

        // 5. Questions / Transitions / Mystery / How / Why
        if (category === 'transition_whoosh' || category === 'scene_cut' || /[؟?]/.test(txt) || /^(طيب|طب|لكن|ولكن|بس|المفاجأة|وفجأة|الفرق|عشان كده|إزاي|ليه|هل|سر|السر)(\s|$)/.test(txt)) {
            return {
                slug: 'scene_transition_whoosh',
                query: 'whoosh transition sound',
                fallbackQuery: 'swoosh sound effect',
                labelAr: 'مؤثر انتقال هوائي معبر عن التحول أو السؤال (Openverse Whoosh)',
                maxDurSec: 1.10,
                gainDb: -14.5
            };
        }

        // 6. Social Media / CTA / Camera / Lifestyle / Fashion
        if (/(انستجرام|فيسبوك|واتساب|تيك توك|يوتيوب|تواصل|احجز|ابعت|فولو|لايك|شير|instagram|facebook|whatsapp|tiktok|youtube|follow|share|like|subscribe|high heels|heels|laser|botox|filler|hydrafacial|dermapen|collagen)/i.test(lower)) {
            return {
                slug: 'scene_social_shutter',
                query: 'camera shutter click',
                fallbackQuery: 'pop notification sound',
                labelAr: 'مؤثر تفاعلي معبر عن السوشيال ميديا أو الـ CTA (Openverse Pop/Shutter)',
                maxDurSec: 0.95,
                gainDb: -15.0
            };
        }

        // 7. Opening Hook Impact
        if (category === 'hook_impact' || role === 'hit') {
            return {
                slug: 'scene_hook_hit',
                query: 'cinematic impact hit',
                fallbackQuery: 'bass drop sound',
                labelAr: 'ضربة افتتاحية سينمائية للهوك من Openverse (Openverse Hook Hit)',
                maxDurSec: 1.35,
                gainDb: -13.5
            };
        }

        return null;
    }

    /**
     * Downloads, trims, normalizes, and measures a scene-expressive SFX from Openverse API
     * (`https://api.openverse.org/v1/audio/`), caching the mastered 48kHz WAV one-shot on disk.
     */
    async function ensureOpenverseSceneSfxTake(preset) {
        if (!preset || !preset.slug) return null;
        var req = _getReq();
        if (!req) return null;
        var fs = req('fs');
        var path = req('path');

        var index = _loadOpenverseIndex();
        var existing = index[preset.slug];
        if (existing && existing.wavPath && fs.existsSync(existing.wavPath)) {
            return existing;
        }

        try {
            if (!fs.existsSync(OPENVERSE_RAW_CACHE_DIR)) fs.mkdirSync(OPENVERSE_RAW_CACHE_DIR, { recursive: true });
            if (!fs.existsSync(OPENVERSE_WAV_DIR)) fs.mkdirSync(OPENVERSE_WAV_DIR, { recursive: true });
        } catch (_) {}

        var candidates = await searchOpenverseAudio(preset.query, { pageSize: 15, timeoutMs: 7000 });
        if ((!candidates || candidates.length === 0) && preset.fallbackQuery) {
            candidates = await searchOpenverseAudio(preset.fallbackQuery, { pageSize: 15, timeoutMs: 7000 });
        }
        if (!candidates || candidates.length === 0) return null;

        var ffmpeg = _findFFmpeg();
        var maxDur = Number(preset.maxDurSec) || 1.25;
        var fadeStart = Math.max(0.25, Number((maxDur - 0.35).toFixed(2)));

        // Try the top 3 ranked candidates until one downloads & converts cleanly
        for (var i = 0; i < Math.min(3, candidates.length); i++) {
            var cand = candidates[i];
            try {
                var ext = (cand.filetype || 'mp3').replace(/[^a-z0-9]/gi, '') || 'mp3';
                var rawPath = path.join(OPENVERSE_RAW_CACHE_DIR, preset.slug + '_' + cand.id.substring(0, 8) + '.' + ext).replace(/\\/g, '/');
                var wavPath = (OPENVERSE_WAV_DIR + '/' + preset.slug + '.wav').replace(/\\/g, '/');

                if (!fs.existsSync(rawPath)) {
                    var audioBuf = await _httpGetBuffer(cand.url, 9000);
                    if (!audioBuf || audioBuf.length < 512) continue;
                    fs.writeFileSync(rawPath, audioBuf);
                }

                // Master into a clean 48kHz stereo 16-bit WAV one-shot with leading-silence strip & smooth fade-out
                var afChain = 'silenceremove=start_periods=1:start_threshold=-42dB,' +
                    'highpass=f=60,lowpass=f=14000,' +
                    'dynaudnorm=f=100:g=7:p=0.85,' +
                    'afade=t=in:st=0:d=0.015,' +
                    'afade=t=out:st=' + fadeStart + ':d=0.35';

                await _runCmd(ffmpeg, [
                    '-y', '-i', rawPath,
                    '-t', String(maxDur),
                    '-af', afChain,
                    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le',
                    wavPath
                ], 10000);

                if (fs.existsSync(wavPath) && fs.statSync(wavPath).size > 2000) {
                    var metrics = await measureTimelineAudio(wavPath);
                    var rawDur = Number(metrics && metrics.dur_s);
                    var durS = (rawDur > 0.05 && rawDur <= maxDur + 0.5) ? rawDur : maxDur;
                    var entry = {
                        slug: preset.slug,
                        query: preset.query,
                        wavPath: wavPath,
                        openverseId: cand.id,
                        openverseTitle: cand.title,
                        openverseCreator: cand.creator,
                        openverseLicense: cand.license,
                        openverseUrl: cand.foreignLandingUrl || cand.url,
                        dur_s: durS,
                        onset_s: 0.02,
                        peak_s: Math.min(0.22, durS * 0.35),
                        end_s: Math.max(0.15, durS - 0.05),
                        lufs_i: metrics.lufs_i || -16.0
                    };
                    index[preset.slug] = entry;
                    _saveOpenverseIndex(index);
                    console.log('[AnyheroesproOpenverse] Downloaded & mastered scene SFX:', preset.slug, '->', cand.title, '(' + durS.toFixed(2) + 's)');
                    return entry;
                }
            } catch (dlErr) {
                console.warn('[AnyheroesproOpenverse] Candidate download/convert retry:', dlErr.message || dlErr);
            }
        }
        return null;
    }

    // =========================================================================
    // 3. EARSHOT v0.4.1 ENGINE — KIT LOADER, AUDIO MEASURE & CAPTION SFX PLANNER
    // =========================================================================

    /**
     * Loads the rendered Earshot `kit.lock.json` (64 24-bit/48kHz takes across 18 roles).
     * If not yet rendered on disk, invokes `earshot kit init` + `earshot kit render` automatically.
     */
    async function ensureKitRendered(presetName) {
        presetName = presetName || 'crisp';
        var req = _getReq();
        if (!req) return null;
        var fs = req('fs');

        if (_cachedKitLock && _cachedKitLock.roles) {
            return _cachedKitLock;
        }

        try {
            if (fs.existsSync(EARSHOT_LOCK_PATH)) {
                var raw = fs.readFileSync(EARSHOT_LOCK_PATH, 'utf8');
                var parsed = JSON.parse(raw);
                if (parsed && parsed.roles) {
                    _cachedKitLock = parsed;
                    return _cachedKitLock;
                }
            }
        } catch (e) {
            console.warn('[AnyheroesproEarshot] Lock read warning:', e);
        }

        // Render kit via earshot CLI if missing
        try {
            if (fs.existsSync(EARSHOT_PYTHON)) {
                if (!fs.existsSync(EARSHOT_KIT_JSON)) {
                    await _runCmd(EARSHOT_PYTHON, ['-m', 'earshot', 'kit', 'init', presetName, '-o', EARSHOT_KIT_JSON, '--force'], 25000, WORKSPACE_EARSHOT_SRC);
                }
                await _runCmd(EARSHOT_PYTHON, ['-m', 'earshot', 'kit', 'render', EARSHOT_KIT_JSON, '-o', EARSHOT_TAKES_DIR], 60000, WORKSPACE_EARSHOT_SRC);
                if (fs.existsSync(EARSHOT_LOCK_PATH)) {
                    _cachedKitLock = JSON.parse(fs.readFileSync(EARSHOT_LOCK_PATH, 'utf8'));
                    return _cachedKitLock;
                }
            }
        } catch (err) {
            console.warn('[AnyheroesproEarshot] Auto kit render error:', err);
        }
        return null;
    }

    /**
     * Runs `python -m earshot measure <audioPath> --json` to inspect real dialogue loudness,
     * peak, crest factor, and spectral centroid so SFX takes are mixed speech-first.
     */
    async function measureTimelineAudio(audioPath) {
        var fallback = {
            dur_s: 30,
            peak_db: -3.0,
            rms_db: -18.0,
            lufs_i: -16.5,
            lufs_m_max: -13.0,
            crest_db: 15.0,
            centroid_hz: 1450.0
        };
        var req = _getReq();
        if (!req || !audioPath) return fallback;
        var fs = req('fs');
        if (!fs.existsSync(audioPath) || !fs.existsSync(EARSHOT_PYTHON)) return fallback;

        var res = await _runCmd(EARSHOT_PYTHON, ['-m', 'earshot', 'measure', audioPath, '--json'], 15000, WORKSPACE_EARSHOT_SRC);
        if (res && res.code === 0 && res.stdout) {
            try {
                var m = JSON.parse(res.stdout.trim());
                if (m && typeof m.rms_db === 'number') return m;
            } catch (_) {}
        }
        return fallback;
    }

    /**
     * Classifies a caption chunk's semantic intent (Arabic & English) into an Earshot role:
     *   - 'hit' / 'drop'          : Opening hook or dramatic statement
     *   - 'whoosh.short'          : Scene cut, fast transition, or contrast ("لكن", "وفجأة", "الفرق")
     *   - 'tick.crisp' / 'pop'    : Numbers, percentages, dates, measurements ("20/9", "49 في المية", "50 جنيه")
     *   - 'click.confirm' / 'bell': Solutions, positive results, hospital/company names, CTAs
     *   - 'land' / 'snap'         : Medical/technical English terms & highlighted keywords (`important: true`)
     *   - 'land.light' / 'text'   : Soft conversational beat filler
     */
    function _classifyCaptionToEarshotRole(capText, isImportant, index, totalCaps, timeSec) {
        var txt = String(capText || '').trim();
        var lower = txt.toLowerCase();

        // 1. Opening Hook (first 1.6s of timeline)
        if (index === 0 || timeSec <= 1.2) {
            return {
                role: 'hit',
                align: 'onset',
                category: 'hook_impact',
                reasonAr: 'ضربة هوك افتتاحية خاطفة لجذب الانتباه (Impact Hit)'
            };
        }

        // 2. Numbers, Dates, Percentages, Durations, Measurements
        if (/(\d+\s*[\/\-:]\s*\d+|\d+\s*(%|في المية|جنيه|دولار|يوم|أسبوع|سنة|درجة|ملي|سم|كيلو|ساعة|دقيقة)|\b\d{2,}\b)/.test(txt)) {
            return {
                role: 'tick.crisp',
                align: 'onset',
                category: 'number_stat',
                reasonAr: 'نبضة رقمية دقيقة لإبراز الأرقام والنسب والتواريخ (Crisp Tick)'
            };
        }

        // 3. Transitions, Turns, Questions & Contrast Cues
        if (/[؟?]/.test(txt) || /^(طيب|طب|لكن|ولكن|بس|المفاجأة|وفجأة|الفرق|عشان كده|إزاي|ليه|هل|أولاً|ثانياً|ثالثاً|أهم حاجة|سر|السر|كارثة|خطر)(\s|$)/.test(txt)) {
            return {
                role: 'whoosh.short',
                align: 'peak',
                category: 'transition_whoosh',
                reasonAr: 'انتقال هوائي متزامن مع ذروة السؤال أو التحول الدرامي (Tight Whoosh)'
            };
        }

        // 3B. Medical diagnostics / scans / tests -> camera focus / data ping
        if (/(sonar|سونار|أشعة|اشعة|تحليل|تحاليل|منظار|فحص|الفحص|scan|x-ray|mri|doppler|ultrasound|دوبلر)/i.test(lower)) {
            return {
                role: 'tick.crisp',
                align: 'onset',
                category: 'diagnostic_scan',
                reasonAr: 'مؤثر فحص/تشخيص طبي (Camera Focus / Data Ping)'
            };
        }

        // 3C. Disease / medical problem words -> subtle tension accent
        if (/(السمنة|سمنة|حصوات|حصوة|التهاب|عدوى|أمراض|مرض|تكسير|كوليسترول|الكوليسترول|سكر|ضغط|جلطة|ورم|نزيف|ألم|وجع|مضاعفات|خطر|خطير)/.test(txt)) {
            return {
                role: 'land',
                align: 'onset',
                category: 'medical_problem',
                reasonAr: 'لمسة توتر خفيفة عند ذكر المرض أو المشكلة الطبية (Tension Accent)'
            };
        }

        // 3D. Healthy advice / prevention -> warm positive accent
        if (/(نصيحة|ناخد بالنا|خلي بالك|الرياضة|رياضة|صحي|صحية|بنتجنب|نتجنب|تجنب|لازم|مهم|بتحافظ|نحافظ|أحافظ|الوقاية)/.test(txt)) {
            return {
                role: 'click.confirm',
                align: 'onset',
                category: 'healthy_advice',
                reasonAr: 'لمسة إيجابية دافئة عند النصيحة أو الوقاية (Warm Advice Accent)'
            };
        }

        // 4. Positive Results, Solutions, Clinics, Companies & CTAs
        if (/(الحل|النتيجة|الشفاء|بنجاح|أفضل|الأفضل|نصيحة|تواصل|احجز|ابعت|مستشفى|عيادة|عيادات|شركة الأهلي|المقطم|al ahly|orthomedics|ottobock|össur|ivan clinic|best solution|follow|subscribe|whatsapp|instagram)/i.test(lower)) {
            return {
                role: (index >= totalCaps - 3) ? 'bell' : 'click.confirm',
                align: 'onset',
                category: 'solution_confirm',
                reasonAr: 'نغمة تأكيد وثقة عند ذكر الحل أو الكيان الطبي أو الدعوة للإجراء (Confirm Bell/Chime)'
            };
        }

        // 5. English Technical/Medical Terms or Highlighted Keywords (important: true)
        if (isImportant || /[A-Za-z]{3,}/.test(txt)) {
            return {
                role: (index % 2 === 0) ? 'pop' : 'land',
                align: 'onset',
                category: 'keyword_emphasis',
                reasonAr: 'إبراز صوتي ناعم للكلمة المفتاحية أو المصطلح التخصصي (Pop / Land Accent)'
            };
        }

        // 6. Gentle conversational beat
        return {
            role: 'land.light',
            align: 'onset',
            category: 'rhythm_pulse',
            reasonAr: 'نبضة إيقاعية خفيفة للحفاظ على تماسك انتباه المشاهد (Light Pulse)'
        };
    }

    /**
     * Word-level captions (Option 5) carry one word each, so a single caption rarely reveals
     * the meaning. Build a short spoken-phrase window (this caption + following words within ~1.8s).
     */
    function _captionContextText(captions, idx) {
        var base = captions[idx];
        if (!base) return '';
        var t0 = Number(base.start) || 0;
        var parts = [];
        for (var k = idx; k < captions.length && parts.length < 6; k++) {
            var ck = captions[k];
            if (k > idx && (Number(ck.start) || 0) - t0 > 1.8) break;
            var w = String(ck.text || ck.word || '').trim();
            if (w) parts.push(w);
        }
        return parts.join(' ');
    }

    /**
     * Builds a complete, sample-accurate Earshot cue list from post-montage captions,
     * montage cut boundaries, and `kit.lock.json` take measurements.
     */
    function planCaptionAwareEarshotEvents(captions, plan, kitLock, audioMetrics, options) {
        options = options || {};
        if (!kitLock || !kitLock.roles) return [];
        captions = Array.isArray(captions) ? captions : [];
        if (captions.length === 0) return [];

        var firstStart = Math.max(0, Number(captions[0].start) || 0);
        var lastEnd = Math.max(firstStart + 1, Number(captions[captions.length - 1].end) || 30);
        var totalDur = Math.max(lastEnd, Number(audioMetrics && audioMetrics.dur_s) || lastEnd);

        // Adaptive spacing: short reels (<45s) get an accent every ~3.0s; longer videos every ~4.2s
        var minSpacingSec = options.minSpacingSec || (totalDur <= 45 ? 3.0 : (totalDur <= 90 ? 3.8 : 4.6));
        var maxEvents = options.maxEvents || Math.min(28, Math.max(5, Math.ceil(totalDur / 3.2)));

        // Speech-first gain calibration using earshot measure dialogue loudness
        var dialogueLufs = (audioMetrics && typeof audioMetrics.lufs_i === 'number' && isFinite(audioMetrics.lufs_i))
            ? audioMetrics.lufs_i
            : -16.5;
        var baseGainOffsetDb = Math.max(-6.0, Math.min(2.0, (dialogueLufs - (-16.0)) * 0.5));

        var candidates = [];

        // A. Always include Opening Hook at caption[0]
        var c0 = captions[0];
        var hookStart = Math.max(0, Number(c0.start) || 0);
        if (hookStart > 1.0) hookStart = 0.0;
        candidates.push({
            cueTime: hookStart,
            captionIndex: 0,
            text: _captionContextText(captions, 0) || 'Hook',
            role: 'hit',
            align: 'onset',
            category: 'hook_impact',
            reasonAr: 'ضربة الهوك الافتتاحي في أول ثانية (Opening Hook Impact)',
            priority: 100
        });

        // B. Add scene cut transitions from Super anyheroespro plan (`kept_segments`) if present
        var segs = (plan && Array.isArray(plan.kept_segments)) ? plan.kept_segments : [];
        if (segs.length > 1) {
            var accumSec = 0;
            for (var s = 0; s < segs.length - 1; s++) {
                var segDur = Math.max(0, (Number(segs[s].end) || 0) - (Number(segs[s].start) || 0));
                accumSec += segDur;
                if (accumSec > 1.8 && accumSec < totalDur - 1.2) {
                    candidates.push({
                        cueTime: Number(accumSec.toFixed(3)),
                        captionIndex: -1,
                        text: 'قطع مشهدي #' + (s + 1),
                        role: (s === 0) ? 'drop' : 'whoosh.short',
                        align: (s === 0) ? 'onset' : 'peak',
                        category: 'scene_cut',
                        reasonAr: (s === 0) ? 'انتقال عميق بعد الهوك مباشرة (Hook-to-Body Drop)' : 'انتقال صوتي ناعم عند قطع المشهد (Scene Cut Whoosh)',
                        priority: 85
                    });
                }
            }
        }

        // C. Scan all captions for semantic & highlighted cues
        for (var i = 1; i < captions.length; i++) {
            var cap = captions[i];
            var cStart = Math.max(0, Number(cap.start) || 0);
            if (cStart <= 0.8 || cStart >= totalDur - 0.6) continue;

            var txt = _captionContextText(captions, i);
            if (!txt) continue;

            var isImp = Boolean(cap.important);
            if (!isImp && Array.isArray(cap.words)) {
                for (var w = 0; w < cap.words.length; w++) {
                    if (cap.words[w] && cap.words[w].important) {
                        isImp = true;
                        break;
                    }
                }
            }

            var cls = _classifyCaptionToEarshotRole(txt, isImp, i, captions.length, cStart);
            var priority = 40;
            if (cls.category === 'solution_confirm') priority = 90;
            else if (cls.category === 'number_stat') priority = 88;
            else if (cls.category === 'diagnostic_scan') priority = 86;
            else if (cls.category === 'transition_whoosh') priority = 82;
            else if (cls.category === 'medical_problem') priority = 80;
            else if (isImp) priority = 78;
            else if (cls.category === 'healthy_advice') priority = 74;
            else if (/[A-Za-z]{3,}/.test(txt)) priority = 72;

            if (priority >= 70) {
                candidates.push({
                    cueTime: Number(cStart.toFixed(3)),
                    captionIndex: i,
                    text: txt,
                    role: cls.role,
                    align: cls.align,
                    category: cls.category,
                    reasonAr: cls.reasonAr,
                    priority: priority
                });
            }
        }

        // Sort by priority descending first to pick non-overlapping high-value cues, then sort chronologically
        var byPriority = candidates.slice().sort(function (a, b) {
            if (b.priority !== a.priority) return b.priority - a.priority;
            return a.cueTime - b.cueTime;
        });

        var selected = [];
        // Same-meaning cooldown: a topic word repeated in every sentence (e.g. "حصوات") must not trigger the same kind of sound each time
        var categoryCooldownSec = { medical_problem: 14, healthy_advice: 12, keyword_emphasis: 9, rhythm_pulse: 10, transition_whoosh: 7, diagnostic_scan: 10 };
        for (var p = 0; p < byPriority.length; p++) {
            var cand = byPriority[p];
            var tooClose = false;
            for (var j = 0; j < selected.length; j++) {
                var dt = Math.abs(cand.cueTime - selected[j].cueTime);
                if (dt < minSpacingSec) {
                    tooClose = true;
                    break;
                }
                var cdSec = categoryCooldownSec[cand.category];
                if (cdSec && selected[j].category === cand.category && dt < cdSec) {
                    tooClose = true;
                    break;
                }
            }
            if (!tooClose) {
                selected.push(cand);
                if (selected.length >= maxEvents) break;
            }
        }

        selected.sort(function (a, b) { return a.cueTime - b.cueTime; });

        // Rhythm gap filler: if there is a gap > 6.5s with spoken captions, insert a subtle accent
        var filled = [];
        for (var f = 0; f < selected.length; f++) {
            if (f > 0) {
                var prevT = filled[filled.length - 1].cueTime;
                var nextT = selected[f].cueTime;
                while (nextT - prevT >= 11.0 && filled.length < maxEvents) {
                    var targetT = prevT + 6.0;
                    var bestCap = null, bestIdx = -1, bestDiff = 999;
                    for (var ci = 0; ci < captions.length; ci++) {
                        var st = Number(captions[ci].start) || 0;
                        if (st >= prevT + minSpacingSec && st <= nextT - minSpacingSec) {
                            var d = Math.abs(st - targetT);
                            if (d < bestDiff) {
                                bestDiff = d;
                                bestCap = captions[ci];
                                bestIdx = ci;
                            }
                        }
                    }
                    if (bestCap && bestDiff <= 2.2) {
                        var fStart = Number((Number(bestCap.start) || targetT).toFixed(3));
                        var fTxt = _captionContextText(captions, bestIdx);
                        var fCls = _classifyCaptionToEarshotRole(fTxt, Boolean(bestCap.important), bestIdx, captions.length, fStart);
                        // Respect the same-meaning cooldown for filler cues too -> downgrade to a barely-there pulse
                        var fCd = categoryCooldownSec[fCls.category];
                        if (fCd) {
                            var pool2 = filled.concat(selected);
                            for (var q = 0; q < pool2.length; q++) {
                                if (pool2[q].category === fCls.category && Math.abs(pool2[q].cueTime - fStart) < fCd) {
                                    fCls = { role: 'land.light', align: 'onset', category: 'rhythm_pulse', reasonAr: 'نبضة إيقاعية خفيفة للحفاظ على انتباه المشاهد (Light Pulse)' };
                                    break;
                                }
                            }
                        }
                        filled.push({
                            cueTime: fStart,
                            captionIndex: bestIdx,
                            text: fTxt,
                            role: fCls.role,
                            align: fCls.align,
                            category: fCls.category,
                            reasonAr: fCls.reasonAr,
                            priority: 55
                        });
                        prevT = fStart;
                    } else {
                        break;
                    }
                }
            }
            filled.push(selected[f]);
        }

        // Map each cue to a concrete WAV take from `kit.lock.json`, cycling takes (take_1, take_2, take_3)
        // and aligning by `onset_s`, `peak_s`, or `end_s`!
        var roleCounters = {};
        var finalEvents = [];

        var roleVolumeMapDb = {
            'hit': -13.5,
            'drop': -14.0,
            'whoosh.short': -14.5,
            'whoosh.long': -15.0,
            'pop': -15.0,
            'land': -15.5,
            'land.light': -17.0,
            'tick.crisp': -15.5,
            'tick': -16.0,
            'click.confirm': -14.5,
            'click': -16.0,
            'snap': -15.0,
            'bell': -14.5,
            'text': -17.5
        };

        for (var e = 0; e < filled.length; e++) {
            var item = filled[e];
            var roleKey = item.role;
            if (!kitLock.roles[roleKey] || !Array.isArray(kitLock.roles[roleKey].takes) || kitLock.roles[roleKey].takes.length === 0) {
                roleKey = kitLock.roles['pop'] ? 'pop' : Object.keys(kitLock.roles)[0];
            }
            var roleEntry = kitLock.roles[roleKey];
            var takes = roleEntry.takes;
            var count = roleCounters[roleKey] || 0;
            roleCounters[roleKey] = count + 1;

            var take = takes[count % takes.length];
            var takeFileRel = String(take.file || take.path || '').replace(/\\/g, '/');
            var takePath = EARSHOT_TAKES_DIR + '/' + takeFileRel;

            var syncOffsetSec = Number(take.onset_s) || 0;
            if (item.align === 'peak') {
                syncOffsetSec = Number(take.peak_s) || syncOffsetSec;
            } else if (item.align === 'end') {
                syncOffsetSec = Number(take.end_s) || syncOffsetSec;
            }

            var timelineStartSec = Math.max(0, Number((item.cueTime - syncOffsetSec).toFixed(4)));
            var roleBaseDb = (roleVolumeMapDb[roleKey] !== undefined) ? roleVolumeMapDb[roleKey] : -15.5;
            var volumeDb = Number(Math.max(-22.0, Math.min(-11.0, roleBaseDb + baseGainOffsetDb)).toFixed(1));

            finalEvents.push({
                index: e + 1,
                cueTime: item.cueTime,
                start: timelineStartSec,
                syncOffsetSec: Number(syncOffsetSec.toFixed(4)),
                align: item.align || 'onset',
                durationSec: Number(take.dur_s) || 0.25,
                role: roleKey,
                recipe: roleEntry.sound || roleEntry.recipe || roleKey,
                category: item.category,
                text: item.text,
                label: item.text,
                reasonAr: item.reasonAr,
                volumeDb: volumeDb,
                gainDb: volumeDb,
                file: takePath,
                path: takePath,
                source: 'earshot',
                takeSeed: take.seed
            });
        }

        return finalEvents;
    }

    /**
     * Loads the acoustically analyzed 46-sound Studio SFX Catalog from `remotion-project\sfx`
     * or fallback `assets/remotion_sfx/remotion_sfx_catalog.json`).
     */
    function _loadRemotionStudioCatalog() {
        if (_remotionCatalogCache) return _remotionCatalogCache;
        var req = _getReq();
        if (!req) return null;
        var fs = req('fs');
        var path = req('path');
        var candidates = [
            REMOTION_CATALOG_PATH,
            WORKSPACE_REMOTION_CATALOG_PATH
        ];
        try {
            if (typeof __dirname !== 'undefined') {
                candidates.push(path.join(__dirname, '..', 'assets', 'remotion_sfx', 'remotion_sfx_catalog.json').replace(/\\/g, '/'));
                try { var _ahpCs = new CSInterface(); var _ahpExt = decodeURI(String(_ahpCs.getSystemPath('extension') || '')).replace(/^file:\/{2,3}/, ''); if (_ahpExt) candidates.unshift(path.join(_ahpExt, 'assets', 'remotion_sfx', 'remotion_sfx_catalog.json').replace(/\\/g, '/')); } catch (_) {}
            }
        } catch (_) {}

        for (var i = 0; i < candidates.length; i++) {
            try {
                if (fs.existsSync(candidates[i])) {
                    var parsed = JSON.parse(fs.readFileSync(candidates[i], 'utf8') || '{}');
                    if (parsed && Object.keys(parsed).length > 0) {
                        Object.keys(parsed).forEach(function (k) { var it = parsed[k]; if (it && it.file) { it.wavPath = path.join(path.dirname(candidates[i]), it.file).replace(/\\/g, '/'); it.backupWavPath = it.wavPath; } }); _remotionCatalogCache = parsed;
                        return _remotionCatalogCache;
                    }
                }
            } catch (_) {}
        }
        return null;
    }

    /**
     * Selects the most expressive Studio SFX from the 46-sound `remotion-project\sfx` catalog
     * for a given caption/scene event, rotating across takes within each semantic family so
     * consecutive cues never repeat the same file.
     */
    function _selectRemotionStudioSfxForEvent(ev, index, totalEvents, familyCounters, catalog) {
        if (!ev || !catalog) return null;
        var txt = String(ev.text || '').trim();
        var lower = txt.toLowerCase();
        var cat = ev.category || '';
        var family = 'keyword_emphasis';
        var pool = [];
        var alignMode = ev.align || 'onset';

        // 1. Opening Hook (first cue or hook_impact)
        if (index === 0 || cat === 'hook_impact') {
            family = 'hook_impact';
            pool = ['impact_bass_1', 'sfx_03_hook_riser', 'sfx_11_thud_hit'];
            alignMode = 'onset';
        }
        // 2. Scene Cut Transitions (`cat === 'scene_cut'`)
        else if (cat === 'scene_cut' || /^قطع مشهدي/.test(txt)) {
            family = 'transition_whoosh';
            pool = [
                'sfx_whoosh_deep',
                'whoosh_fast',
                'realestate_whoosh_5',
                'sfx_04_mid_whoosh',
                'sfx_12_fast_swoosh',
                'gold_whoosh_1',
                'realestate_whoosh_1',
                'sfx_01_swoosh_hit',
                'whoosh_cinematic'
            ];
            alignMode = 'peak';
        }
        // 3. Prestige Entities: Hospitals, Clinics, Companies, Doctors, Brands
        else if (/(مستشفى|عيادة|عيادات|دكتور|دكتورة|أستاذ|شركة الأهلي|المقطم|صحة|al ahly|orthomedics|ottobock|össur|ivan clinic|senior medical)/i.test(lower)) {
            family = 'luxury_brand_shine';
            pool = ['sparkle_luxury', 'gold_hero_1', 'luxe_hero_gold_1', 'gold_hero_3', 'brand_clic'];
            alignMode = 'onset';
        }
        // 3B. Diagnostics / scans / tests (Sonar, أشعة, تحاليل, فحص)
        else if (cat === 'diagnostic_scan') {
            family = 'diagnostic_scan';
            pool = ['camera_bip', 'ping_data', 'sfx_app_modern', 'flash_flicker'];
            alignMode = 'onset';
        }
        // 3C. Disease / medical problem -> subtle tension (not alarm every time)
        else if (cat === 'medical_problem') {
            family = 'medical_problem';
            pool = ['glitch_subtle', 'impact_picto_4', 'sfx_11_thud_hit', 'error_warning', 'sfx_17_dramatic_swell'];
            alignMode = 'onset';
        }
        // 3D. Healthy advice / prevention -> warm positive accent
        else if (cat === 'healthy_advice') {
            family = 'healthy_advice';
            pool = ['sfx_chime_warm', 'bouncy_pop_2', 'chime_positive', 'sfx_trendy_pop_1'];
            alignMode = 'onset';
        }
        // 3E. Gentle rhythm filler -> barely-there texture
        else if (cat === 'rhythm_pulse') {
            family = 'rhythm_pulse';
            pool = ['click_soft', 'sfx_pop_bubble', 'sfx_trendy_pop_2', 'brand_clic'];
            alignMode = 'onset';
        }
        // 3. Warnings, Danger, Pain, Mistakes, Medical Complications
        else if (/(خطر|كارثة|مشكلة|غلط|خطأ|إصابة|قطع|تلف|ألم|وجع|مضاعفات|حذار|احذر|ممنوع|فشل|التهاب|ورم|نزيف|جلطة|human error|error|danger|warning|complications|stroke)/i.test(lower)) {
            family = 'warning_dramatic';
            pool = ['error_warning', 'glitch_punchy', 'sfx_17_dramatic_swell', 'impact_bass_2', 'glitch_subtle'];
            alignMode = 'onset';
        }
        // 4. Positive Solutions, Treatment, Recovery, Best Advice
        else if (cat === 'solution_confirm' || /(الحل|علاج|شفاء|بنجاح|أفضل|الأفضل|نصيحة|مهم جدا|مهم جداً|النتيجة|ممتاز|سليم|طبيعي|best solution|back support|long term quality|after service)/i.test(lower)) {
            family = 'solution_confirm';
            pool = ['sfx_chime_warm', 'chime_positive', 'bouncy_pop_1', 'bouncy_pop_2', 'sparkle_luxury'];
            alignMode = 'onset';
        }
        // 5. Dates, Durations, Time, Appointments ("20/9", "يوم", "أسبوع", "شهر", "سنة", "ساعة")
        else if (/(\d+\s*[\/\-:]\s*\d+|(يوم|أسبوع|أسبوعين|شهر|شهور|سنة|سنين|ساعة|دقيقة|ثانية|فترة|مدة|مواعيد))/.test(lower)) {
            family = 'date_time_stat';
            pool = ['sfx_calendar_date', 'sfx_tick_1', 'sfx_tick_2', 'key_press'];
            alignMode = 'onset';
        }
        // 6. Numbers, Percentages, Measurements, Prices
        else if (cat === 'number_stat' || /(\d+\s*(%|في المية|جنيه|دولار|درجة|ملي|سم|كيلو)|\b\d+\b)/.test(lower)) {
            family = 'number_stat';
            pool = ['ping_data', 'sfx_tick_1', 'sfx_tick_2', 'click_crisp', 'key_press'];
            alignMode = 'onset';
        }
        // 7. Social Media, Follow, Share, Booking, Camera/Visual Focus, CTA
        else if (/(انستجرام|فيسبوك|واتساب|تيك توك|يوتيوب|تواصل|احجز|ابعت|فولو|لايك|شير|صورة|فيديو|كاميرا|فحص|أشعة|instagram|facebook|whatsapp|tiktok|youtube|follow|share|like|subscribe|doppler|ultrasound)/i.test(lower)) {
            family = 'social_camera_cta';
            pool = ['notification_cta', 'camera_bip', 'flash_flicker', 'sfx_trendy_pop_1', 'brand_clic'];
            alignMode = 'onset';
        }
        // 8. Enumerations, Lists & Steps ("أولاً", "ثانياً", "ثالثاً", "خطوة")
        else if (/^(أولاً|ثانياً|ثالثاً|أولا|ثانيا|ثالثا|رقم واحد|رقم اتنين|أول حاجة|تاني حاجة|خطوة)/.test(txt)) {
            family = 'typing_list';
            pool = ['typing_burst', 'click_crisp', 'brand_clic', 'sfx_05_crisp_snap'];
            alignMode = 'onset';
        }
        // 9. Questions, Contrasts, Dramatic Turns & Scene Cuts
        else if (cat === 'transition_whoosh' || cat === 'scene_cut' || /[؟?]/.test(txt) || /^(طيب|طب|لكن|ولكن|بس|المفاجأة|وفجأة|الفرق|عشان كده|إزاي|ليه|هل|سر|السر)(\s|$)/.test(txt)) {
            family = 'transition_whoosh';
            pool = [
                'sfx_whoosh_deep',
                'whoosh_fast',
                'realestate_whoosh_5',
                'sfx_04_mid_whoosh',
                'sfx_12_fast_swoosh',
                'gold_whoosh_1',
                'realestate_whoosh_1',
                'sfx_01_swoosh_hit',
                'whoosh_cinematic'
            ];
            alignMode = 'peak';
        }
        // 10. Medical/Technical English Terms & Highlighted Keywords
        else {
            family = 'keyword_emphasis';
            pool = [
                'sfx_app_modern',
                'sfx_trendy_pop_1',
                'sfx_trendy_pop_2',
                'impact_picto_1',
                'impact_picto_4',
                'sfx_05_crisp_snap',
                'pop_clean',
                'sfx_pop_bubble',
                'bouncy_pop_1',
                'click_soft'
            ];
            alignMode = 'onset';
        }

        var req = _getReq();
        var fs = req ? req('fs') : null;
        var validItems = [];
        for (var p = 0; p < pool.length; p++) {
            var item = catalog[pool[p]];
            if (!item) continue;
            var resolvedWav = item.wavPath;
            if (fs && !fs.existsSync(resolvedWav) && item.backupWavPath && fs.existsSync(item.backupWavPath)) {
                resolvedWav = item.backupWavPath;
            }
            if (!fs || fs.existsSync(resolvedWav)) {
                validItems.push({ item: item, wavPath: resolvedWav });
            }
        }
        if (validItems.length === 0) return null;

        var c = familyCounters[family] || 0;
        familyCounters[family] = c + 1;
        var chosen = validItems[c % validItems.length];
        return {
            id: chosen.item.id,
            family: family,
            alignMode: alignMode,
            wavPath: chosen.wavPath,
            sourceRelPath: chosen.item.sourceRelPath,
            dur_s: Number(chosen.item.dur_s) || 0.6,
            onset_s: Number(chosen.item.onset_s) || 0.0,
            peak_s: Number(chosen.item.peak_s) || 0.05,
            rms_db: (typeof chosen.item.rms_db === 'number') ? chosen.item.rms_db : -20.0,
            peak_db: (typeof chosen.item.peak_db === 'number') ? chosen.item.peak_db : -3.0,
            labelAr: chosen.item.labelAr || 'مؤثر صوتي احترافي معبر عن المشهد'
        };
    }

    /**
     * Enriches planned SFX cues with:
     *   2. Scene-expressive SFX from Openverse Audio API (`https://api.openverse.org/v1/audio/`) as secondary fallback/enrichment.
     */
    async function enrichEventsWithOpenverseSceneSfx(events, audioMetrics, options) {
        options = options || {};
        if (!Array.isArray(events) || events.length === 0) return { events: events, openverseCount: 0, studioCount: 0 };

        var dialogueLufs = (audioMetrics && typeof audioMetrics.lufs_i === 'number' && isFinite(audioMetrics.lufs_i))
            ? audioMetrics.lufs_i
            : -16.5;
        var baseGainOffsetDb = Math.max(-5.0, Math.min(2.0, (dialogueLufs - (-16.0)) * 0.5));

        var catalog = _loadRemotionStudioCatalog();
        var familyCounters = {};
        var studioCount = 0;

        if (catalog) {
            for (var sIdx = 0; sIdx < events.length; sIdx++) {
                var evStudio = events[sIdx];
                var studioMatch = _selectRemotionStudioSfxForEvent(evStudio, sIdx, events.length, familyCounters, catalog);
                if (!studioMatch || !studioMatch.wavPath) continue;

                var syncOff = (studioMatch.alignMode === 'peak')
                    ? Math.min(0.35, Number(studioMatch.peak_s) || 0.08)
                    : Math.min(0.15, Number(studioMatch.onset_s) || 0.0);
                var stTime = Math.max(0, Number((evStudio.cueTime - syncOff).toFixed(4)));

                // Calibrate gain from the measured PEAK of each studio WAV so quiet takes (e.g. -14 dB peak gold/bouncy)
                // are lifted and loud bass impacts (-1 dB peak) are tamed: every accent lands at a family target peak under speech.
                var familyPeakTarget = {
                    hook_impact: -7.0,
                    warning_dramatic: -9.5,
                    transition_whoosh: -10.5,
                    luxury_brand_shine: -11.0,
                    solution_confirm: -11.0,
                    social_camera_cta: -11.5,
                    number_stat: -12.0,
                    date_time_stat: -12.0,
                    typing_list: -13.0,
                    diagnostic_scan: -11.5,
                    medical_problem: -12.5,
                    healthy_advice: -12.0,
                    rhythm_pulse: -16.0,
                    keyword_emphasis: -12.0
                };
                var tgtPeak = (familyPeakTarget[studioMatch.family] !== undefined) ? familyPeakTarget[studioMatch.family] : -12.0;
                var calibratedGainDb = Math.max(-20.0, Math.min(12.0, (tgtPeak - studioMatch.peak_db) + baseGainOffsetDb));
                var finalGainDb = Number(calibratedGainDb.toFixed(1));

                evStudio.file = studioMatch.wavPath;
                evStudio.path = studioMatch.wavPath;
                evStudio.start = stTime;
                evStudio.align = studioMatch.alignMode;
                evStudio.syncOffsetSec = Number(syncOff.toFixed(4));
                evStudio.durationSec = Number(studioMatch.dur_s) || 0.65;
                evStudio.gainDb = finalGainDb;
                evStudio.volumeDb = finalGainDb;
                evStudio.source = 'remotion_studio';
                evStudio.studioId = studioMatch.id;
                evStudio.studioRelPath = studioMatch.sourceRelPath;
                evStudio.role = 'studio:' + studioMatch.id;
                evStudio.reasonAr = studioMatch.labelAr + ' [' + studioMatch.sourceRelPath + ']';
                studioCount++;
            }
        }

        if (options.useOpenverse === false || studioCount === events.length) {
            return { events: events, openverseCount: 0, studioCount: studioCount };
        }

        // Identify distinct scene presets needed across any remaining non-studio events
        var neededPresetsBySlug = {};
        var eventPresets = [];
        for (var i = 0; i < events.length; i++) {
            var ev = events[i];
            if (ev.source === 'remotion_studio') {
                eventPresets.push(null);
                continue;
            }
            var preset = _resolveOpenverseScenePreset(ev.text, ev.category, ev.role);
            eventPresets.push(preset);
            if (preset && !neededPresetsBySlug[preset.slug]) {
                neededPresetsBySlug[preset.slug] = preset;
            }
        }

        var slugs = Object.keys(neededPresetsBySlug);
        var resolvedTakesBySlug = {};
        await Promise.all(slugs.map(async function (slug) {
            try {
                var takeInfo = await ensureOpenverseSceneSfxTake(neededPresetsBySlug[slug]);
                if (takeInfo && takeInfo.wavPath) {
                    resolvedTakesBySlug[slug] = takeInfo;
                }
            } catch (e) {
                console.warn('[AnyheroesproOpenverse] Preset resolve warning:', slug, e);
            }
        }));

        var openverseCount = 0;
        var lastSlugUsed = '';
        for (var j = 0; j < events.length; j++) {
            var ev2 = events[j];
            if (ev2.source === 'remotion_studio') continue;
            var pr = eventPresets[j];
            if (!pr) continue;
            var ovTake = resolvedTakesBySlug[pr.slug];
            if (!ovTake || !ovTake.wavPath) continue;

            if (pr.slug === lastSlugUsed && (j % 2 === 1)) {
                continue;
            }
            lastSlugUsed = pr.slug;

            var syncOffset = (ev2.align === 'peak') ? (Number(ovTake.peak_s) || 0.12) : (Number(ovTake.onset_s) || 0.02);
            var stSec = Math.max(0, Number((ev2.cueTime - syncOffset).toFixed(4)));
            var gDb = Number(Math.max(-21.0, Math.min(-11.5, (pr.gainDb || -14.5) + baseGainOffsetDb)).toFixed(1));

            ev2.file = ovTake.wavPath;
            ev2.path = ovTake.wavPath;
            ev2.start = stSec;
            ev2.syncOffsetSec = Number(syncOffset.toFixed(4));
            ev2.durationSec = Number(ovTake.dur_s) || pr.maxDurSec || 1.1;
            ev2.gainDb = gDb;
            ev2.volumeDb = gDb;
            ev2.source = 'openverse';
            ev2.openverseTitle = ovTake.openverseTitle;
            ev2.openverseUrl = ovTake.openverseUrl;
            ev2.openverseLicense = ovTake.openverseLicense;
            ev2.role = 'openverse:' + pr.slug.replace('scene_', '');
            ev2.reasonAr = pr.labelAr + ' [' + (ovTake.openverseTitle || pr.query) + ']';
            openverseCount++;
        }

        return { events: events, openverseCount: openverseCount, studioCount: studioCount };
    }

    /**
     * End-to-End Post-Montage Studio SFX (`remotion-project\sfx`) + Earshot + Openverse Runner:
     *   1. Loads/renders the 64-take Earshot `crisp` kit (`kit.lock.json`).
     *   2. Measures the timeline dialogue WAV with `earshot measure`.
     *   3. Plans caption-aware & cut-aware SFX events with sample-accurate sync offsets.
     *   4. Selects the best expressive sound from the 46-sound `remotion-project\sfx` Studio Catalog
     *      (plus Openverse & Earshot fallback) and places all takes on `"anyheroespro Earshot SFX"` (A4).
     */
    async function runPostMontageEarshotSfx(captions, plan, options) {
        options = options || {};
        var toggleEl = document.getElementById('superAnyheroesproEarshotSfxCheck');
        if (toggleEl && !toggleEl.checked && !options.force) {
            return { skipped: true, reason: 'disabled_by_user' };
        }

        var onStatus = typeof options.onStatus === 'function' ? options.onStatus : function () {};
        var req = _getReq();
        if (!req) {
            return { success: false, error: 'Node require unavailable' };
        }
        var fs = req('fs');
        var path = req('path');
        var os = req('os');

        // Persist every outcome (success or early exit) so a silent skip can never happen again.
        function _finishRun(report, uiHtml, uiColor) {
            report.finishedAt = new Date().toISOString();
            _lastEarshotReport = report;
            try {
                if (!fs.existsSync(EARSHOT_ROOT)) fs.mkdirSync(EARSHOT_ROOT, { recursive: true });
                fs.writeFileSync(EARSHOT_ROOT + '/last_sfx_run.json', JSON.stringify(report, null, 2), 'utf8');
            } catch (_) {}
            if (uiHtml) _updateEarshotUiStatus(uiHtml, uiColor);
            console.log('[AnyheroesproSmartSFX] Run result:', report);
            return report;
        }

        // Pick the first NON-EMPTY caption list (an empty array is truthy and used to silently skip everything).
        var capCandidates = [captions].concat(Array.isArray(options.fallbackCaptions) ? options.fallbackCaptions : []);
        if (window._state) {
            capCandidates.push(window._state.superAnyheroesproReorderedCaptions, window._state.currentCaptions, window._state.originalAiCaptions);
        }
        if (window._anyheroesproSessionCache && Array.isArray(window._anyheroesproSessionCache.captions)) {
            capCandidates.push(window._anyheroesproSessionCache.captions);
        }
        if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.getSnapshot === 'function') {
            try {
                var snapCaps = window.AnyheroesproSharedState.getSnapshot();
                if (snapCaps) {
                    if (Array.isArray(snapCaps.captions)) capCandidates.push(snapCaps.captions);
                    if (Array.isArray(snapCaps.chatCaptions)) capCandidates.push(snapCaps.chatCaptions);
                }
            } catch (_) {}
        }
        captions = [];
        for (var cc = 0; cc < capCandidates.length; cc++) {
            if (Array.isArray(capCandidates[cc]) && capCandidates[cc].length > 0) { captions = capCandidates[cc]; break; }
        }
        if (captions.length === 0) {
            return _finishRun(
                { success: false, placedCount: 0, error: 'no_captions' },
                '⚠️ <b>لم يتم وضع مؤثرات صوتية:</b> لا يوجد كابشن متزامن مع المونتاج الجديد. شغّل التفريغ/الكابشن أولاً ثم أعد المحاولة.',
                'rgba(239, 68, 68, 0.45)'
            );
        }

        _updateEarshotUiStatus(
            '⏳ <b style="color:#38bdf8;">مكتبة مؤثرات الاستوديو (Remotion Studio SFX + Earshot) تعمل الآن:</b> جاري قراءة الكابشن والمشهد ووضع أدق المؤثرات الصوتية المعبرة في مكانها...',
            'rgba(56, 189, 248, 0.45)'
        );
        onStatus('🎧 [Remotion Studio SFX + Earshot] جاري تحليل الكابشن ووضع المؤثرات الصوتية المعبرة في مكانها...');

        var kitLock = await ensureKitRendered('crisp');
        if (!kitLock || !kitLock.roles) {
            var errMsg = 'تعذر تحميل مكتبة أصوات Earshot (kit.lock.json)';
            return _finishRun({ success: false, placedCount: 0, error: 'kit_missing' }, '⚠️ ' + errMsg, 'rgba(239, 68, 68, 0.45)');
        }

        var audioPath = options.audioPath || (window._state && window._state.lastAudioPath) || '';
        var audioMetrics = await measureTimelineAudio(audioPath);

        var events = planCaptionAwareEarshotEvents(captions, plan, kitLock, audioMetrics, options);
        if (!events || events.length === 0) {
            return _finishRun(
                { success: true, placedCount: 0, captionCount: captions.length, events: [] },
                'ℹ️ لم يتم العثور على نقاط كابشن كافية لوضع المؤثرات الصوتية.',
                'rgba(148, 163, 184, 0.35)'
            );
        }

        // Enrich scene cues with the 46 mastered Studio SFX (`remotion-project\sfx`) + Openverse fallback
        var ovEnriched = await enrichEventsWithOpenverseSceneSfx(events, audioMetrics, options);
        events = ovEnriched.events;
        var openverseCount = ovEnriched.openverseCount || 0;
        var studioCount = ovEnriched.studioCount || 0;

        var payload = {
            trackIndex: (typeof options.trackIndex === 'number') ? options.trackIndex : 3, // A4 ("anyheroespro Earshot SFX")
            fallbackTrackIndex: 1, // A2 (SFX track) — never A1 dialogue / A3 BGM
            trackName: 'anyheroespro Earshot SFX',
            takesDir: EARSHOT_TAKES_DIR,
            clearExisting: options.clearExisting !== false,
            audioMetrics: audioMetrics,
            events: events
        };

        var tmpFile = path.join(os.tmpdir(), 'anyheroespro_earshot_payload_' + Date.now() + '.json');
        fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
        var escapedPath = tmpFile.replace(/\\/g, '/');

        // Importing many WAVs + placing them can take well over 10s in Premiere
        var rawRes = await _evalExtendScript("anyheroesproPlaceEarshotSfxFromFile('" + escapedPath + "')", 60000);
        try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch (_) {}

        var parsed = {};
        try {
            parsed = JSON.parse(rawRes || '{}');
        } catch (_) {
            parsed = { success: false, placedCount: 0, error: 'host_response: ' + String(rawRes).substring(0, 200) };
        }
        if (parsed.success === false) {
            return _finishRun(
                { success: false, placedCount: 0, error: parsed.error || 'host_error', captionCount: captions.length, events: events },
                '⚠️ <b>تعذر وضع المؤثرات على التايم لاين:</b> ' + String(parsed.error || rawRes || '').substring(0, 160),
                'rgba(239, 68, 68, 0.45)'
            );
        }

        var placedCount = (typeof parsed.placedCount === 'number') ? parsed.placedCount : 0;
        var roleSummary = events.slice(0, 6).map(function (ev) {
            var isStudio = (ev.source === 'remotion_studio');
            var isOv = (ev.source === 'openverse');
            var bg = isStudio ? 'rgba(245,158,11,0.18)' : (isOv ? 'rgba(168,85,247,0.18)' : 'rgba(16,185,129,0.15)');
            var bd = isStudio ? 'rgba(245,158,11,0.45)' : (isOv ? 'rgba(168,85,247,0.45)' : 'rgba(16,185,129,0.35)');
            var fg = isStudio ? '#fde68a' : (isOv ? '#e9d5ff' : '#a7f3d0');
            var tag = isStudio ? ('🎬 ' + (ev.studioId || ev.role)) : (isOv ? ('🌐 ' + (ev.openverseTitle || ev.role).substring(0, 16)) : ('🎛️ ' + ev.role));
            return '<span style="display:inline-block; background:' + bg + '; border:1px solid ' + bd + '; color:' + fg + '; border-radius:5px; padding:1px 6px; margin:2px; font-size:9.5px;">' +
                '⏱️ ' + ev.cueTime.toFixed(1) + 's • <b>' + tag + '</b> (' + (ev.text || '').substring(0, 18) + ')' +
                '</span>';
        }).join(' ');

        var lufsStr = (audioMetrics && typeof audioMetrics.lufs_i === 'number') ? audioMetrics.lufs_i.toFixed(1) + ' LUFS' : '-16.0 LUFS';
        _updateEarshotUiStatus(
            '✅ <b style="color:#34d399;">تم تطبيق مؤثرات الاستوديو الاحترافية (Remotion Studio SFX + Earshot) بنجاح!</b> ' +
            'تم وضع <b>' + placedCount + ' مؤثر صوتي معبر</b> (' + studioCount + ' من مكتبة Remotion Studio SFX) على تراك <b>' + (parsed.trackName || 'anyheroespro Earshot SFX (A4)') + '</b> ' +
            '(بصمة الحوار: <span style="color:#38bdf8;">' + lufsStr + '</span>):<br>' +
            '<div style="margin-top:4px;">' + roleSummary + (events.length > 6 ? ' <span style="color:#94a3b8; font-size:9.5px;">+' + (events.length - 6) + ' مؤثرات أخرى</span>' : '') + '</div>',
            'rgba(16, 185, 129, 0.5)'
        );

        return _finishRun({
            success: Boolean(parsed.success !== false),
            placedCount: placedCount,
            studioCount: studioCount,
            openverseCount: openverseCount,
            captionCount: captions.length,
            trackIndex: parsed.trackIndex !== undefined ? parsed.trackIndex : 3,
            trackName: parsed.trackName || 'anyheroespro Earshot SFX',
            audioMetrics: audioMetrics,
            events: events
        });
    }

    /**
     * ⚡ Parallel Pre-Warmer for Timeline Media Orientation & Vision Checks (`20 ops/min` Golden Rule)
     * Deduplicates unique media paths across all timeline clips and runs ffprobe + fast embedded MJPEG
     * thumbnail extraction (+ Gemini Vision check when allowed) concurrently before delegating.
     */
    async function probeTimelineMediaOrientationParallel(options) {
        options = options || {};
        try {
            var req = _getReq();
            var fs = req ? req('fs') : null;
            var path = req ? req('path') : null;
            var os = req ? req('os') : null;
            if (!_orientationDiskLoaded && fs && fs.existsSync(ORIENTATION_CACHE_PATH)) {
                try {
                    var rawDisk = JSON.parse(fs.readFileSync(ORIENTATION_CACHE_PATH, 'utf8') || '{}');
                    Object.keys(rawDisk).forEach(function (k) { _mediaInfoCache[k] = rawDisk[k]; });
                    _orientationDiskLoaded = true;
                } catch (_) {}
            }

            if (typeof _queryPremiereSequenceOrientationData === 'function' && fs && path && os) {
                var seqData = await _queryPremiereSequenceOrientationData();
                if (seqData && Array.isArray(seqData.clips) && seqData.clips.length > 0) {
                    var seenNorm = {};
                    var toProbe = [];
                    for (var ci = 0; ci < seqData.clips.length; ci++) {
                        var c = seqData.clips[ci];
                        if (!c || !c.mediaPath) continue;
                        var nKey = _normPath(c.mediaPath);
                        if (!nKey || seenNorm[nKey]) continue;
                        seenNorm[nKey] = true;
                        var cached = _mediaInfoCache[nKey];
                        var needsVision = Boolean(options.allowVisionCheck) && (!cached || !cached.visionChecked);
                        if (!cached || options.forceRefresh || needsVision) {
                            if (fs.existsSync(c.mediaPath)) {
                                toProbe.push({ clip: c, normKey: nKey, cached: cached });
                            }
                        }
                    }

                    if (toProbe.length > 0) {
                        var ffprobe = (typeof _findFFprobe === 'function') ? _findFFprobe() : 'ffprobe';
                        var ffmpeg = (typeof _findFFmpeg === 'function') ? _findFFmpeg() : 'ffmpeg';
                        var maxWorkers = Math.min(toProbe.length, 20);
                        var nextIdx = 0;
                        var doneCount = 0;
                        var updatedAny = false;

                        var worker = async function () {
                            while (true) {
                                if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) return;
                                var idx = nextIdx++;
                                if (idx >= toProbe.length) return;
                                var item = toProbe[idx];
                                var mPath = item.clip.mediaPath;
                                var entry = Object.assign({
                                    mediaPath: mPath,
                                    rawW: 0,
                                    rawH: 0,
                                    displayW: 0,
                                    displayH: 0,
                                    streamRotation: 0,
                                    motionRotation: item.clip.rotation || 0,
                                    shotScale: 'medium',
                                    recommendedFhdZoomPct: 14,
                                    visionChecked: false,
                                    is4K: false,
                                    isNativeFullHD: false
                                }, item.cached || {});

                                // 1. Run ffprobe (or keep cached dimensions if already known)
                                if (!(entry.rawW > 0 && entry.rawH > 0) || options.forceRefresh) {
                                    var prRes = await _runCmd(ffprobe, [
                                        '-v', 'error',
                                        '-select_streams', 'v:0',
                                        '-show_entries', 'stream=width,height:stream_tags=rotate',
                                        '-show_entries', 'stream_side_data=rotation',
                                        '-of', 'json',
                                        mPath
                                    ], 10000);
                                    if (prRes && prRes.code === 0 && prRes.stdout) {
                                        try {
                                            var pJson = JSON.parse(prRes.stdout);
                                            var st = (pJson.streams && pJson.streams[0]) || {};
                                            entry.rawW = parseInt(st.width, 10) || entry.rawW || 0;
                                            entry.rawH = parseInt(st.height, 10) || entry.rawH || 0;
                                            var rot = 0;
                                            if (st.tags && st.tags.rotate !== undefined) rot = parseInt(st.tags.rotate, 10) || 0;
                                            if (!rot && Array.isArray(st.side_data_list)) {
                                                for (var sdi = 0; sdi < st.side_data_list.length; sdi++) {
                                                    if (st.side_data_list[sdi] && st.side_data_list[sdi].rotation !== undefined) {
                                                        rot = parseInt(st.side_data_list[sdi].rotation, 10) || 0;
                                                        break;
                                                    }
                                                }
                                            }
                                            entry.streamRotation = ((rot % 360) + 360) % 360;
                                            var swapDims = (entry.streamRotation === 90 || entry.streamRotation === 270);
                                            entry.displayW = swapDims ? entry.rawH : entry.rawW;
                                            entry.displayH = swapDims ? entry.rawW : entry.rawH;
                                            entry.is4K = (Math.max(entry.rawW, entry.rawH) > 2200);
                                            entry.isNativeFullHD = !entry.is4K && (Math.max(entry.rawW, entry.rawH) >= 1900);
                                        } catch (_) {}
                                    }
                                }

                                // 2. Vision orientation + shot-scale check (fast embedded MJPEG thumbnail first, else quick seek)
                                if (options.allowVisionCheck && !entry.visionChecked && typeof _detectVisualUprightRotationAndShotWithGemini === 'function') {
                                    var frameTmp = path.join(os.tmpdir(), 'anyheroespro_vis_par_' + Date.now() + '_' + idx + '.jpg');
                                    try {
                                        var thumbRes = await _runCmd(ffmpeg, ['-y', '-i', mPath, '-map', '0:v:1', '-frames:v', '1', '-c:v', 'copy', frameTmp], 5000);
                                        if (!thumbRes || thumbRes.code !== 0 || !fs.existsSync(frameTmp) || fs.statSync(frameTmp).size < 1024) {
                                            await _runCmd(ffmpeg, ['-y', '-ss', '0.5', '-noaccurate_seek', '-i', mPath, '-frames:v', '1', '-vf', 'scale=480:-1', '-q:v', '6', frameTmp], 9000);
                                        }
                                        if (fs.existsSync(frameTmp) && fs.statSync(frameTmp).size >= 1024) {
                                            var vOut = await _detectVisualUprightRotationAndShotWithGemini(frameTmp, entry);
                                            if (vOut && typeof vOut === 'object') {
                                                if (vOut.motionRotation !== undefined && vOut.motionRotation !== null) entry.motionRotation = vOut.motionRotation;
                                                if (vOut.shotScale) entry.shotScale = vOut.shotScale;
                                                if (typeof vOut.recommendedFhdZoomPct === 'number') entry.recommendedFhdZoomPct = vOut.recommendedFhdZoomPct;
                                                entry.visionChecked = true;
                                            }
                                        }
                                    } catch (_) {}
                                    try { if (fs.existsSync(frameTmp)) fs.unlinkSync(frameTmp); } catch (_) {}
                                }

                                _mediaInfoCache[item.normKey] = entry;
                                updatedAny = true;
                                doneCount++;
                                var progFn = (typeof window !== 'undefined' && typeof window._updateSuperAnyheroespro3dProgress === 'function')
                                    ? window._updateSuperAnyheroespro3dProgress
                                    : null;
                                if (progFn) {
                                    progFn(10 + Math.round((doneCount / toProbe.length) * 2), 'stage1', '🔭 [1/6] فحص أبعاد واتجاه ' + doneCount + ' / ' + toProbe.length + ' كليب بالتوازي...', 'مطابقة الفريمات والأبعاد بدون تأخير (Parallel Probe)', {
                                        task: 'فحص ' + doneCount + ' / ' + toProbe.length,
                                        log: 'Parallel media orientation probe: ' + doneCount + '/' + toProbe.length + ' (' + path.basename(mPath) + ')'
                                    });
                                }
                            }
                        };

                        var workers = [];
                        for (var w = 0; w < maxWorkers; w++) workers.push(worker());
                        await Promise.all(workers);

                        if (updatedAny && fs) {
                            try {
                                var dirName = path.dirname(ORIENTATION_CACHE_PATH);
                                if (!fs.existsSync(dirName)) fs.mkdirSync(dirName, { recursive: true });
                                fs.writeFileSync(ORIENTATION_CACHE_PATH, JSON.stringify(_mediaInfoCache, null, 2), 'utf8');
                                _orientationDiskLoaded = true;
                            } catch (_) {}
                        }
                    }
                }
            }
        } catch (eParProbe) {
            console.warn('[AnyheroesproEarshotSfx] Parallel orientation pre-warm warning:', eParProbe && eParProbe.message);
        }
        return await probeTimelineMediaOrientation(options);
    }

    window.AnyheroesproEarshotSfx = {
        probeTimelineMediaOrientation: probeTimelineMediaOrientationParallel,
        applySmartOrientationToTimeline: applySmartOrientationToTimeline,
        getCachedMediaInfo: getCachedMediaInfo,
        enrichMasterConfigWithSmartFraming: enrichMasterConfigWithSmartFraming,
        loadRemotionStudioCatalog: _loadRemotionStudioCatalog,
        searchOpenverseAudio: searchOpenverseAudio,
        ensureOpenverseSceneSfxTake: ensureOpenverseSceneSfxTake,
        ensureKitRendered: ensureKitRendered,
        measureTimelineAudio: measureTimelineAudio,
        planCaptionAwareEarshotEvents: planCaptionAwareEarshotEvents,
        enrichEventsWithOpenverseSceneSfx: enrichEventsWithOpenverseSceneSfx,
        runPostMontageEarshotSfx: runPostMontageEarshotSfx,
        getLastReport: function () { return _lastEarshotReport; }
    };
})();
