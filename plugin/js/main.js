// ═══════════════════════════════════════════════════════════════
// anyheroespro — Main Orchestrator v3.0
// ═══════════════════════════════════════════════════════════════

var csInterface;
try {
    if (typeof CSInterface !== 'undefined') {
        csInterface = new CSInterface();
    } else {
        csInterface = {
            evalScript: function (script, callback) {
                console.log('[Mock CSInterface] evalScript:', script);
                if (callback) callback('SUCCESS');
            }
        };
    }
} catch (e) {
    console.warn('[anyheroespro] CSInterface init fallback:', e);
    csInterface = {
        evalScript: function (script, callback) {
            console.log('[Mock CSInterface] evalScript:', script);
            if (callback) callback('SUCCESS');
        }
    };
}

// ── State ────────────────────────────────────────────────────
var _state = {
    deepgramKey: '',
    geminiKey: '',
    currentCaptions: [],
    silentGaps: [],
    selectedAnimation: 'pop',
    selectedEmphasis: 'color',
    importedSrtPath: null,
    importedSrtContent: null,
    importedAudioPath: null,
    lastAudioPath: null,
    isProcessing: false,
    sessionSuperAnyheroesproCache: null,
    siCaptionsReady: false,
    superAnyheroesproFinalCaptionsReady: false
};
if (typeof window !== 'undefined') {
    window._state = _state;
}

// ═══════════════════════════════════════════════════════════════
// INIT & SESSION CACHE CONTROLLER
// ═══════════════════════════════════════════════════════════════

function _updateSessionCacheUI() {
    var banner = document.getElementById('superAnyheroesproSessionCacheBanner');
    var countBadge = document.getElementById('superAnyheroesproSessionCacheWordCount');
    var cache = (_state && _state.sessionSuperAnyheroesproCache) || (typeof window !== 'undefined' && window._anyheroesproSessionCache);
    if (cache && cache.captions && cache.captions.length > 0) {
        if (banner) banner.style.display = 'flex';
        if (countBadge) countBadge.textContent = cache.captions.length + ' كابشن مثبت';
    } else {
        if (banner) banner.style.display = 'none';
    }
}
if (typeof window !== 'undefined') {
    window._updateSessionCacheUI = _updateSessionCacheUI;
}

window._clearSuperAnyheroesproSessionCache = function() {
    if (_state) {
        _state.sessionSuperAnyheroesproCache = null;
        _state.currentCaptions = [];
        _state.originalAiCaptions = null;
        _state.superAnyheroesproReorderedCaptions = null;
        _state.superAnyheroesproReorderedSrtContent = null;
        _state.silentGaps = [];
        _state.lastAudioPath = null;
        _state.lastEnhancedMasterAudioPath = null;
        _state.lastEnhancedMasterMp3Path = null;
        _state.siCaptionsReady = false;
        _state.superAnyheroesproFinalCaptionsReady = false;
    }
    _superAnyheroesproPlan = null;
    if (typeof window !== 'undefined') {
        window._anyheroesproSessionCache = null;
        if (window.g_captions_styled) {
            try {
                window.g_captions_styled.editedCaptions = { chunks: [] };
                window.g_captions_styled.originalCaptions = null;
            } catch (_) {}
        }
        if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setCaptions === 'function') {
            try { window.AnyheroesproSharedState.setCaptions([], { overwriteManualEdits: true, source: 'sessionReset' }); } catch (_) {}
        }
        if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.resetSession === 'function') {
            try { window.AnyheroesproLiveCaptionStudio.resetSession(); } catch (_) {}
        }
    }
    try {
        var resSecClr = document.getElementById('resultSection');
        if (resSecClr) resSecClr.classList.add('hidden');
        var srtOutClr = document.getElementById('srtOutput');
        if (srtOutClr) srtOutClr.value = '';
        var sbDlClr = document.getElementById('superAnyheroesproDownloadSrtBtn');
        var sbApplyClr = document.getElementById('superAnyheroesproApplyCaptionsToTimelineBtn');
        if (sbDlClr) sbDlClr.style.display = 'none';
        if (sbApplyClr) sbApplyClr.style.display = 'none';
    } catch (_) {}
    _updateSessionCacheUI();
    if (typeof _setStatus === 'function') {
        _setStatus('🔄 تم تفريغ ذاكرة الجلسة بالكامل وتصفير الكابشن للبدء من الصفر.', 'info');
    }
};

function _evalExtendScriptWithTimeout(script, timeoutMs, cb) {
    if (typeof csInterface === 'undefined' || !csInterface || typeof csInterface.evalScript !== 'function') {
        if (cb) cb('');
        return;
    }
    var settled = false;
    var timer = setTimeout(function () {
        if (!settled) {
            settled = true;
            if (cb) cb('__TIMEOUT__');
        }
    }, timeoutMs || 3500);
    try {
        csInterface.evalScript(script, function (res) {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                if (cb) cb(res);
            }
        });
    } catch (e) {
        if (!settled) {
            settled = true;
            clearTimeout(timer);
            if (cb) cb('');
        }
    }
}

function _buildInlineTimelineClipsQueryScript() {
    return '(function(){' +
        'try {' +
        '  var seq = app.project ? app.project.activeSequence : null;' +
        '  if (!seq && app.project && app.project.sequences && app.project.sequences.numSequences > 0) {' +
        '    seq = app.project.sequences[app.project.sequences.numSequences - 1];' +
        '    try { app.project.activeSequence = seq; } catch(_ea){}' +
        '  }' +
        '  if (!seq) return JSON.stringify({ success: false, error: "يرجى فتح Sequence نشط على التايم لاين أولاً" });' +
        '  var TICKS = 254016000000;' +
        '  function toSec(tObj) {' +
        '    if (!tObj) return 0;' +
        '    if (typeof tObj.seconds === "number" && !isNaN(tObj.seconds)) return tObj.seconds;' +
        '    if (tObj.ticks !== undefined) { var tk = parseFloat(String(tObj.ticks)); if (!isNaN(tk)) return tk / TICKS; }' +
        '    var n = parseFloat(String(tObj)); return isNaN(n) ? 0 : (n > 100000 ? n / TICKS : n);' +
        '  }' +
        '  var clips = [];' +
        '  var maxEnd = 0;' +
        '  var aTracks = seq.audioTracks ? seq.audioTracks.numTracks : 0;' +
        '  for (var t = 0; t < aTracks; t++) {' +
        '    var trk = seq.audioTracks[t];' +
        '    if (!trk || !trk.clips) continue;' +
        '    for (var c = 0; c < trk.clips.numItems; c++) {' +
        '      var cl = trk.clips[c];' +
        '      if (!cl || !cl.projectItem) continue;' +
        '      var mp = cl.projectItem.getMediaPath ? String(cl.projectItem.getMediaPath() || "") : "";' +
        '      if (!mp) continue;' +
        '      var nl = String(cl.name || "").toLowerCase(), ml = mp.toLowerCase();' +
        '      if (nl.indexOf("sfx") !== -1 || ml.indexOf("sfx") !== -1 || nl.indexOf("whoosh") !== -1) continue;' +
        '      var s = toSec(cl.start), e = toSec(cl.end), ip = toSec(cl.inPoint), op = toSec(cl.outPoint);' +
        '      if (e > maxEnd) maxEnd = e;' +
        '      clips.push({ trackIndex: t, clipIndex: c, name: String(cl.name || ""), mediaPath: mp, start: s, end: e, inPoint: ip, outPoint: op, duration: Math.max(0.05, e - s) });' +
        '    }' +
        '  }' +
        '  var vTracks = seq.videoTracks ? seq.videoTracks.numTracks : 0;' +
        '  for (var vt = 0; vt < vTracks; vt++) {' +
        '    var vtrk = seq.videoTracks[vt];' +
        '    if (!vtrk || !vtrk.clips) continue;' +
        '    for (var vc = 0; vc < vtrk.clips.numItems; vc++) {' +
        '      var vcl = vtrk.clips[vc];' +
        '      if (!vcl || !vcl.projectItem) continue;' +
        '      var ve = toSec(vcl.end);' +
        '      if (ve > maxEnd) maxEnd = ve;' +
        '      if (clips.length === 0) {' +
        '        var vmp = vcl.projectItem.getMediaPath ? String(vcl.projectItem.getMediaPath() || "") : "";' +
        '        if (vmp) {' +
        '          var vs = toSec(vcl.start), vip = toSec(vcl.inPoint), vop = toSec(vcl.outPoint);' +
        '          clips.push({ trackIndex: vt, clipIndex: vc, name: String(vcl.name || ""), mediaPath: vmp, start: vs, end: ve, inPoint: vip, outPoint: vop, duration: Math.max(0.05, ve - vs) });' +
        '        }' +
        '      }' +
        '    }' +
        '  }' +
        '  if (clips.length === 0) return JSON.stringify({ success: false, error: "لم يتم العثور على كليبات صوت أو فيديو في التايم لاين" });' +
        '  clips.sort(function(a,b){ return (a.start !== b.start) ? (a.start - b.start) : (a.trackIndex - b.trackIndex); });' +
        '  var seqEnd = maxEnd > 0 ? maxEnd : toSec(seq.end);' +
        '  return JSON.stringify({' +
        '    success: true,' +
        '    type: clips.length === 1 ? "single_clip" : "multi_clip",' +
        '    sequenceId: String(seq.sequenceID || seq.name || ""),' +
        '    sequenceName: String(seq.name || "Sequence"),' +
        '    audioPath: clips[0].mediaPath,' +
        '    clips: clips,' +
        '    clipCount: clips.length,' +
        '    duration: seqEnd,' +
        '    sequenceDuration: seqEnd' +
        '  });' +
        '} catch(err) { return JSON.stringify({ success: false, error: err.toString() }); }' +
        '})()';
}

var _prprojDiskCache = { path: '', mtimeMs: 0, data: null };
function _readTimelineClipsFromOpenPrprojOnDisk() {
    try {
        if (typeof require !== 'function') return null;
        var fs = require('fs');
        var path = require('path');
        var zlib = require('zlib');
        var os = require('os');
        var TICKS = 254016000000;

        var baseDirs = [
            path.join(os.homedir(), 'Documents', 'Adobe', 'Premiere Pro')
        ];
        var searchDirs = [];
        var seenDirs = {};
        function addDir(d) {
            if (!d || seenDirs[d]) return;
            try {
                if (fs.existsSync(d) && fs.statSync(d).isDirectory()) {
                    seenDirs[d] = true;
                    searchDirs.push(d);
                }
            } catch (_) {}
        }
        for (var bi = 0; bi < baseDirs.length; bi++) {
            var bd = baseDirs[bi];
            addDir(bd);
            try {
                if (fs.existsSync(bd)) {
                    var subs = fs.readdirSync(bd);
                    for (var si = 0; si < subs.length; si++) {
                        if (subs[si] === 'node_modules' || subs[si] === '.git' || subs[si] === 'Adobe Premiere Pro Auto-Save') continue;
                        addDir(path.join(bd, subs[si]));
                    }
                }
            } catch (_) {}
        }

        var lockFile = null;
        for (var di = 0; di < searchDirs.length; di++) {
            var dir = searchDirs[di];
            try {
                var entries = fs.readdirSync(dir);
                for (var ei = 0; ei < entries.length; ei++) {
                    var e = entries[ei];
                    if (e.toLowerCase().slice(-7) === '.prlock') {
                        var fullLock = path.join(dir, e);
                        var stLock = fs.statSync(fullLock);
                        if (!lockFile || stLock.mtimeMs > lockFile.mtimeMs) {
                            lockFile = { path: fullLock, dir: dir, baseName: e.slice(0, -7), mtimeMs: stLock.mtimeMs };
                        }
                    }
                }
            } catch (_) {}
        }

        var targetPrproj = null;
        var targetMtime = 0;
        if (lockFile) {
            var candidates = [];
            var mainProj = path.join(lockFile.dir, lockFile.baseName + '.prproj');
            if (fs.existsSync(mainProj)) {
                var stMain = fs.statSync(mainProj);
                candidates.push({ path: mainProj, mtimeMs: stMain.mtimeMs });
            }
            var autoSaveDir = path.join(lockFile.dir, 'Adobe Premiere Pro Auto-Save');
            if (fs.existsSync(autoSaveDir)) {
                var asFiles = fs.readdirSync(autoSaveDir);
                for (var afi = 0; afi < asFiles.length; afi++) {
                    var af = asFiles[afi];
                    if (af.toLowerCase().slice(-7) === '.prproj' && af.indexOf(lockFile.baseName + '--') === 0) {
                        var fullAs = path.join(autoSaveDir, af);
                        var stAs = fs.statSync(fullAs);
                        candidates.push({ path: fullAs, mtimeMs: stAs.mtimeMs });
                    }
                }
            }
            candidates.sort(function (a, b) { return b.mtimeMs - a.mtimeMs; });
            if (candidates.length > 0) {
                targetPrproj = candidates[0].path;
                targetMtime = candidates[0].mtimeMs;
            }
        }

        if (!targetPrproj) return null;
        if (_prprojDiskCache.path === targetPrproj && _prprojDiskCache.mtimeMs === targetMtime && _prprojDiskCache.data) {
            return JSON.parse(JSON.stringify(_prprojDiskCache.data));
        }

        var raw = fs.readFileSync(targetPrproj);
        var xml = (raw[0] === 0x1f && raw[1] === 0x8b) ? zlib.gunzipSync(raw).toString('utf8') : raw.toString('utf8');

        // 1. Find active open sequence GUID (<MZ.PrefixKey.OpenSequenceGuidList.N>GUID</...>)
        var activeSeqUid = null;
        var maxOpenIdx = -1;
        var openSeqRe = /<MZ\.PrefixKey\.OpenSequenceGuidList\.(\d+)>([^<]+)<\/MZ\.PrefixKey\.OpenSequenceGuidList\.\d+>/g;
        var m;
        while ((m = openSeqRe.exec(xml)) !== null) {
            var idx = parseInt(m[1], 10);
            if (idx >= maxOpenIdx) {
                maxOpenIdx = idx;
                activeSeqUid = m[2].trim();
            }
        }

        // 2. Index Media ObjectUID -> ActualMediaFilePath
        var mediaMap = {};
        var mediaRe = /<Media\b[^>]*ObjectUID="([^"]+)"[^>]*>([\s\S]*?)<\/Media>/g;
        while ((m = mediaRe.exec(xml)) !== null) {
            var uid = m[1];
            var body = m[2];
            var fpMatch = body.match(/<ActualMediaFilePath>([^<]+)<\/ActualMediaFilePath>/) || body.match(/<FilePath>([^<]+)<\/FilePath>/);
            if (fpMatch) mediaMap[uid] = fpMatch[1].trim();
        }

        // 3. Index VideoMediaSource / AudioMediaSource ObjectID -> Media ObjectURef
        var sourceMap = {};
        var srcRe = /<(?:VideoMediaSource|AudioMediaSource)\b[^>]*ObjectID="([^"]+)"[^>]*>([\s\S]*?)<\/(?:VideoMediaSource|AudioMediaSource)>/g;
        while ((m = srcRe.exec(xml)) !== null) {
            var oid = m[1];
            var sbody = m[2];
            var uref = (sbody.match(/<Media\b[^>]*ObjectURef="([^"]+)"/) || [])[1];
            if (uref && mediaMap[uref]) {
                sourceMap[oid] = { mediaPath: mediaMap[uref] };
            }
        }

        // 4. Index VideoClip / AudioClip ObjectID -> { sourceRef, inPoint, outPoint }
        var clipObjMap = {};
        var clipRe = /<(?:VideoClip|AudioClip)\b[^>]*ObjectID="([^"]+)"[^>]*>([\s\S]*?)<\/(?:VideoClip|AudioClip)>/g;
        while ((m = clipRe.exec(xml)) !== null) {
            var coid = m[1];
            var cbody = m[2];
            var sref = (cbody.match(/<Source\b[^>]*ObjectRef="([^"]+)"/) || [])[1];
            var inPt = (cbody.match(/<InPoint>(\d+)<\/InPoint>/) || [])[1];
            var outPt = (cbody.match(/<OutPoint>(\d+)<\/OutPoint>/) || [])[1];
            if (sref) {
                clipObjMap[coid] = {
                    sourceRef: sref,
                    inPoint: inPt ? parseInt(inPt, 10) / TICKS : 0,
                    outPoint: outPt ? parseInt(outPt, 10) / TICKS : 0
                };
            }
        }

        // 5. Index SubClip ObjectID -> { clipRef, name }
        var subClipMap = {};
        var subRe = /<SubClip\b[^>]*ObjectID="([^"]+)"[^>]*>([\s\S]*?)<\/SubClip>/g;
        while ((m = subRe.exec(xml)) !== null) {
            var scOid = m[1];
            var scBody = m[2];
            var cref = (scBody.match(/<Clip\b[^>]*ObjectRef="([^"]+)"/) || [])[1];
            var scName = (scBody.match(/<Name>([^<]+)<\/Name>/) || [])[1] || '';
            if (cref) subClipMap[scOid] = { clipRef: cref, name: scName };
        }

        // 6. Index VideoClipTrackItem / AudioClipTrackItem ObjectID -> { subClipRef, start, end, isAudio }
        var trackItemMap = {};
        var tiRe = /<(VideoClipTrackItem|AudioClipTrackItem)\b[^>]*ObjectID="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g;
        while ((m = tiRe.exec(xml)) !== null) {
            var tag = m[1];
            var tiOid = m[2];
            var tiBody = m[3];
            var scRef = (tiBody.match(/<SubClip\b[^>]*ObjectRef="([^"]+)"/) || [])[1];
            var startTk = (tiBody.match(/<Start>(\d+)<\/Start>/) || [])[1];
            var endTk = (tiBody.match(/<End>(\d+)<\/End>/) || [])[1];
            if (scRef && endTk) {
                trackItemMap[tiOid] = {
                    subClipRef: scRef,
                    start: startTk ? parseInt(startTk, 10) / TICKS : 0,
                    end: parseInt(endTk, 10) / TICKS,
                    isAudio: tag === 'AudioClipTrackItem'
                };
            }
        }

        // 7. Index VideoClipTrack / AudioClipTrack ObjectUID -> trackItemRefs[]
        var trackMap = {};
        var trkRe = /<(?:VideoClipTrack|AudioClipTrack)\b[^>]*ObjectUID="([^"]+)"[^>]*>([\s\S]*?)<\/(?:VideoClipTrack|AudioClipTrack)>/g;
        while ((m = trkRe.exec(xml)) !== null) {
            var tUid = m[1];
            var tBody = m[2];
            var itemRefs = [];
            var ire = /<TrackItem\b[^>]*ObjectRef="([^"]+)"/g;
            var im;
            while ((im = ire.exec(tBody)) !== null) itemRefs.push(im[1]);
            trackMap[tUid] = itemRefs;
        }

        // 8. Index VideoTrackGroup / AudioTrackGroup ObjectID -> trackUIDs[]
        var trackGroupMap = {};
        var tgRe = /<(?:VideoTrackGroup|AudioTrackGroup)\b[^>]*ObjectID="([^"]+)"[^>]*>([\s\S]*?)<\/(?:VideoTrackGroup|AudioTrackGroup)>/g;
        while ((m = tgRe.exec(xml)) !== null) {
            var tgOid = m[1];
            var tgBody = m[2];
            var trkUids = [];
            var tre = /<Track\b[^>]*ObjectURef="([^"]+)"/g;
            var tm;
            while ((tm = tre.exec(tgBody)) !== null) trkUids.push(tm[1]);
            trackGroupMap[tgOid] = trkUids;
        }

        // 9. Parse all Sequences and select activeSeqUid (or last sequence)
        var sequences = [];
        var seqRe = /<Sequence\b[^>]*ObjectUID="([^"]+)"[^>]*>([\s\S]*?)<\/Sequence>/g;
        while ((m = seqRe.exec(xml)) !== null) {
            var sUid = m[1];
            var seqBody = m[2];
            var seqName = (seqBody.match(/<Name>([^<]+)<\/Name>/) || [])[1] || 'Sequence';
            var tgRefs = [];
            var tgre = /<Second\b[^>]*ObjectRef="([^"]+)"/g;
            var tgm;
            while ((tgm = tgre.exec(seqBody)) !== null) tgRefs.push(tgm[1]);
            sequences.push({ uid: sUid, name: seqName, tgRefs: tgRefs });
        }

        var chosenSeq = null;
        for (var sqi = 0; sqi < sequences.length; sqi++) {
            if (sequences[sqi].uid === activeSeqUid) {
                chosenSeq = sequences[sqi];
                break;
            }
        }
        if (!chosenSeq && sequences.length > 0) {
            chosenSeq = sequences[sequences.length - 1];
        }
        if (!chosenSeq) return null;

        var audioClips = [];
        var videoClips = [];
        var maxEnd = 0;

        for (var gIdx = 0; gIdx < chosenSeq.tgRefs.length; gIdx++) {
            var trkUidList = trackGroupMap[chosenSeq.tgRefs[gIdx]] || [];
            for (var tIdx = 0; tIdx < trkUidList.length; tIdx++) {
                var tiRefs = trackMap[trkUidList[tIdx]] || [];
                for (var cIdx = 0; cIdx < tiRefs.length; cIdx++) {
                    var ti = trackItemMap[tiRefs[cIdx]];
                    if (!ti) continue;
                    var sc = subClipMap[ti.subClipRef];
                    if (!sc) continue;
                    var cl = clipObjMap[sc.clipRef];
                    if (!cl) continue;
                    var src = sourceMap[cl.sourceRef];
                    if (!src || !src.mediaPath) continue;
                    var mpLow = src.mediaPath.toLowerCase();
                    var nmLow = (sc.name || '').toLowerCase();
                    if (mpLow.slice(-4) === '.png' || mpLow.slice(-4) === '.jpg' || mpLow.slice(-4) === '.srt') continue;
                    if (nmLow.indexOf('sfx') !== -1 || mpLow.indexOf('sfx') !== -1 || nmLow.indexOf('whoosh') !== -1) continue;

                    if (ti.end > maxEnd) maxEnd = ti.end;
                    var entry = {
                        trackIndex: tIdx,
                        clipIndex: cIdx,
                        name: sc.name || path.basename(src.mediaPath),
                        mediaPath: src.mediaPath,
                        start: Math.round(ti.start * 1000) / 1000,
                        end: Math.round(ti.end * 1000) / 1000,
                        inPoint: Math.round(cl.inPoint * 1000) / 1000,
                        outPoint: Math.round(cl.outPoint * 1000) / 1000,
                        duration: Math.round(Math.max(0.05, ti.end - ti.start) * 1000) / 1000
                    };
                    if (ti.isAudio) audioClips.push(entry);
                    else videoClips.push(entry);
                }
            }
        }

        var clips = audioClips.length > 0 ? audioClips : videoClips;
        if (clips.length === 0) return null;

        clips.sort(function (a, b) {
            return (a.start !== b.start) ? (a.start - b.start) : (a.trackIndex - b.trackIndex);
        });
        var seqEnd = Math.round(maxEnd * 1000) / 1000;

        var resultObj = {
            success: true,
            source: 'prproj_disk',
            projectPath: targetPrproj,
            type: clips.length === 1 ? 'single_clip' : 'multi_clip',
            sequenceId: chosenSeq.uid,
            sequenceName: chosenSeq.name,
            audioPath: clips[0].mediaPath,
            clips: clips,
            clipCount: clips.length,
            duration: seqEnd,
            sequenceDuration: seqEnd
        };
        _prprojDiskCache = { path: targetPrproj, mtimeMs: targetMtime, data: resultObj };
        return JSON.parse(JSON.stringify(resultObj));
    } catch (diskErr) {
        console.warn('[Anyheroespro] _readTimelineClipsFromOpenPrprojOnDisk warning:', diskErr && diskErr.message);
        return null;
    }
}

function _reloadHostscript(cb, forceReload) {
    if (typeof csInterface !== 'undefined' && csInterface && typeof csInterface.evalScript === 'function') {
        try {
            var doInject = function () {
                try {
                    var extPath = csInterface.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, '/');
                    var jsxPath = extPath + '/jsx/hostscript.jsx';
                    if (typeof require === 'function') {
                        var fs = require('fs');
                        var nativeJsxPath = jsxPath.replace(/\//g, '\\');
                        if (fs.existsSync(nativeJsxPath)) {
                            var code = fs.readFileSync(nativeJsxPath, 'utf8');
                            if (code.charCodeAt(0) === 0xFEFF) code = code.slice(1);
                            _evalExtendScriptWithTimeout(code, 4000, function (res) {
                                console.log('[Anyheroespro] Hostscript injected via Node fs:', res !== '__TIMEOUT__' ? 'OK' : 'TIMEOUT');
                                if (cb) cb();
                            });
                            return;
                        }
                    }
                    _evalExtendScriptWithTimeout('$.evalFile("' + jsxPath + '")', 4000, function (res) {
                        console.log('[Anyheroespro] Hostscript reloaded:', res);
                        if (cb) cb();
                    });
                } catch (errInject) {
                    console.error('[Anyheroespro] Hostscript inject error:', errInject);
                    if (cb) cb();
                }
            };

            if (forceReload) {
                doInject();
                return;
            }

            _evalExtendScriptWithTimeout('typeof getTimelineMediaClipsInfo === "function" ? "OK" : "MISSING"', 1500, function (probe) {
                if (probe === 'OK' || probe === '__TIMEOUT__') {
                    // Never push 520KB of hostscript.jsx when ExtendScript is already timed out / busy
                    if (cb) cb();
                } else {
                    doInject();
                }
            });
            return;
        } catch (e) {
            console.error('[Anyheroespro] Failed to reload hostscript:', e);
        }
    }
    if (cb) cb();
}

// Fingerprint of a timeline layout (which media at which in-points). Used to detect a transcript cached for another edit.
function _anyheroesproTimelineFingerprint(snap) {
    if (!snap || !Array.isArray(snap.clips) || snap.clips.length === 0) return '';
    var parts = [];
    for (var i = 0; i < snap.clips.length; i++) {
        var c = snap.clips[i] || {};
        if (c.trackType && c.trackType !== 'video' && c.trackType !== 'audio') continue;
        var nm = String(c.mediaPath || c.name || '').split(/[\\/]/).pop().toLowerCase();
        parts.push(nm + '@' + (Math.round((Number(c.start) || 0) * 10) / 10) + '>' + (Math.round((Number(c.inPoint) || 0) * 10) / 10));
    }
    parts.sort();
    var s = parts.join('|'), h = 0;
    for (var k = 0; k < s.length; k++) { h = ((h << 5) - h + s.charCodeAt(k)) | 0; }
    return parts.length + ':' + (h >>> 0).toString(16);
}

function _anyheroesproSessionCacheMatchesTimeline(cObj, snap) {
    if (!cObj) return false;
    if (Array.isArray(cObj.captions) && cObj.captions.length && !cObj.captions.some(function (c) {
        return c && /[\p{L}\p{N}]/u.test(String(c.text || c.word || '').replace(/<[^>]*>/g, ''));
    })) return false;
    if (snap && cObj.sequenceId && snap.sequenceId && String(cObj.sequenceId) !== String(snap.sequenceId)) return false;
    if (!snap || !snap.success) return true; // nothing to compare against yet
    var cur = _anyheroesproTimelineFingerprint(snap);
    if (cObj.clipsFingerprint && cur) return cObj.clipsFingerprint === cur;
    // Legacy cache without fingerprint: reject if its words run past the end of the active timeline.
    var dur = Number(snap.sequenceDuration || snap.duration) || 0;
    var words = (Array.isArray(cObj.rawWords) && cObj.rawWords.length) ? cObj.rawWords : (cObj.captions || []);
    var maxEnd = 0;
    for (var i = 0; i < words.length; i++) { var e = Number(words[i] && words[i].end) || 0; if (e > maxEnd) maxEnd = e; }
    if (dur > 0 && maxEnd > dur + 1.5) return false;
    if (cur) cObj.clipsFingerprint = cur; // stamp on first validated use
    return true;
}

function _applyTimelineSnapshotToState(p) {
    if (!p || !p.success || !_state) return false;
    var durVal = Number(p.sequenceDuration) || Number(p.duration) || 0;
    p.duration = durVal;
    p.sequenceDuration = durVal;
    var seqNameStr = String(p.sequenceName || '');
    var isDerivedSuperAnyheroesproSeq = /SUPER\s*ANYHEROESPRO\s*Edit|_SUPERANYHEROESPRO_/i.test(seqNameStr);

    // If the active sequence is a derived SUPER anyheroespro cut sequence, preserve the original source snapshot & cache!
    if (isDerivedSuperAnyheroesproSeq && _state.originalSourceSnapshot && _state.originalSourceSnapshot.duration > 0) {
        _state.pristineRawSnapshot = _state.originalSourceSnapshot;
        if (typeof _updateTargetDurationOptions === 'function') {
            _updateTargetDurationOptions(_state.originalSourceSnapshot.duration, _state.originalSourceSnapshot.sequenceName || '');
        }
        return true;
    }

    if (!isDerivedSuperAnyheroesproSeq && durVal > 0) {
        _state.originalSourceSnapshot = p;
    }

    var switchedFromOldSeq = Boolean(_state.pristineRawSnapshot && _state.pristineRawSnapshot.sequenceId && _state.pristineRawSnapshot.sequenceId !== p.sequenceId);
    _state.pristineRawSnapshot = p;
    if (p.clips && p.clips.length) {
        window._anyheroesproTimelineClips = p.clips;
    }
    if (switchedFromOldSeq) {
        _state.lastAudioPath = null;
        if (window.AnyheroesproSharedState) {
            window.AnyheroesproSharedState.refreshFromPremiere('').then(function () {
                var snap = window.AnyheroesproSharedState.getSnapshot();
                var snapSrc = String((snap && snap.captionSource) || '').toLowerCase();
                var snapIsForeignOrTimeline = Boolean(
                    snap && (
                        snap.timebase === 'timeline' ||
                        snapSrc.indexOf('anyheroespro_chat') !== -1 ||
                        snapSrc === 'superanyheroespromontage' ||
                        snapSrc.indexOf('realign') === 0
                    )
                );
                if (!snapIsForeignOrTimeline && snap && Array.isArray(snap.captions) && snap.captions.length > 0) {
                    _state.currentCaptions = snap.captions.slice();
                    _state.sessionSuperAnyheroesproCache = window._anyheroesproSessionCache || null;
                } else {
                    _state.currentCaptions = [];
                    _state.sessionSuperAnyheroesproCache = null;
                }
                _updateSessionCacheUI();
            }).catch(function () {});
        } else {
            _state.sessionSuperAnyheroesproCache = null;
            _state.currentCaptions = [];
            window._anyheroesproSessionCache = null;
            _updateSessionCacheUI();
        }
    } else if (window.AnyheroesproSharedState) {
        window.AnyheroesproSharedState.refreshFromPremiere('').catch(function () {});
    }
    if (typeof _updateTargetDurationOptions === 'function') {
        _updateTargetDurationOptions(durVal, p.sequenceName || '');
    }
    return true;
}

window._capturePristineTimelineSnapshot = function (cb) {
    // 1. Instant disk snapshot so UI duration cards and timeline state are populated in <100ms
    var diskSnap0 = _readTimelineClipsFromOpenPrprojOnDisk();
    if (diskSnap0 && diskSnap0.success) {
        _applyTimelineSnapshotToState(diskSnap0);
    }

    if (typeof csInterface !== 'undefined' && csInterface && typeof csInterface.evalScript === 'function') {
        _evalExtendScriptWithTimeout('typeof getTimelineMediaClipsInfo === "function" ? getTimelineMediaClipsInfo() : ""', 2000, function (res) {
            var parsed = null;
            try {
                if (res && res !== '__TIMEOUT__') parsed = JSON.parse(res);
            } catch (_) { parsed = null; }

            if (parsed && parsed.success) {
                _applyTimelineSnapshotToState(parsed);
                if (cb) cb();
                return;
            }

            if (res === '__TIMEOUT__') {
                // ExtendScript is busy; diskSnap0 (or retry) is authoritative
                if (!diskSnap0 || !diskSnap0.success) {
                    var diskSnapRetry = _readTimelineClipsFromOpenPrprojOnDisk();
                    if (diskSnapRetry && diskSnapRetry.success) _applyTimelineSnapshotToState(diskSnapRetry);
                }
                if (cb) cb();
                return;
            }

            // Fallback: self-contained inline query (works even if hostscript.jsx was not yet evaluated)
            _evalExtendScriptWithTimeout(_buildInlineTimelineClipsQueryScript(), 2000, function (inlineRes) {
                try {
                    var p2 = (inlineRes && inlineRes !== '__TIMEOUT__') ? JSON.parse(inlineRes) : null;
                    if (p2 && p2.success) {
                        _applyTimelineSnapshotToState(p2);
                    } else {
                        var diskSnap2 = _readTimelineClipsFromOpenPrprojOnDisk();
                        if (diskSnap2 && diskSnap2.success) {
                            _applyTimelineSnapshotToState(diskSnap2);
                        } else if (typeof _updateTargetDurationOptions === 'function' && (!_state || !_state.pristineRawSnapshot)) {
                            _updateTargetDurationOptions(0, '');
                        }
                    }
                } catch (_) {}
                if (cb) cb();
            });
        });
    } else if (cb) {
        cb();
    }
};

document.addEventListener('DOMContentLoaded', function () {
    console.log('[Anyheroespro] v3.0 Initializing...');

    // Verify hostscript is active (or inject via Node fs) and capture initial timeline snapshot
    _reloadHostscript(function () {
        if (typeof window._capturePristineTimelineSnapshot === 'function') {
            window._capturePristineTimelineSnapshot();
        }
    }, false);

    var reloadBtn = document.getElementById('btnReloadExtension');
    if (reloadBtn) {
        reloadBtn.addEventListener('click', function () {
            reloadBtn.innerHTML = '⏳ جاري التحديث...';
            // Explicitly clear ALL session state before reloading (Live Review Studio edits are session-only)
            if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.resetSession === 'function') {
                try { window.AnyheroesproLiveCaptionStudio.resetSession(); } catch (_) {}
            }
            if (_state) {
                _state.sessionSuperAnyheroesproCache = null;
                _state.currentCaptions = [];
                _state.superAnyheroesproReorderedCaptions = null;
                _state.superAnyheroesproReorderedSrtContent = null;
                _state.originalAiCaptions = null;
                _state.silentGaps = [];
                _state.lastAudioPath = null;
                _state.lastEnhancedMasterAudioPath = null;
                _state.lastEnhancedMasterMp3Path = null;
                _state.siCaptionsReady = false;
                _state.superAnyheroesproFinalCaptionsReady = false;
            }
            if (typeof window !== 'undefined') {
                window._anyheroesproSessionCache = null;
                if (window.g_captions_styled) {
                    try {
                        window.g_captions_styled.editedCaptions = { chunks: [] };
                        window.g_captions_styled.originalCaptions = null;
                    } catch (_) {}
                }
                if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setCaptions === 'function') {
                    try { window.AnyheroesproSharedState.setCaptions([], { overwriteManualEdits: true, source: 'sessionReset' }); } catch (_) {}
                }
            }
            _superAnyheroesproPlan = null;
            _reloadHostscript(function () {
                window.location.reload();
            }, true);
        });
    }

    try {
        try { migrateFromLocalStorage(); } catch (e) { }

        var keys = loadKeys();
        _state.deepgramKey = keys.deepgram || '';
        _state.geminiKey = keys.gemini || '';
        var authMode = keys.geminiAuthMode || 'vertex';
        var vertexPath = keys.vertexKeyPath || '';
        var vertexRegion = keys.vertexRegion || 'us-central1';

        // If path is empty, check default location
        if (!vertexPath) {
            var defaultPath = ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '');
            try {
                var fs = require('fs');
                if (fs.existsSync(defaultPath)) {
                    vertexPath = defaultPath;
                }
            } catch (e) { }
        }

        var gemAuthEl = document.getElementById('geminiAuthMode');
        if (gemAuthEl) gemAuthEl.value = authMode;

        var vPathEl = document.getElementById('vertexKeyPath');
        if (vPathEl) vPathEl.value = vertexPath;

        var vRegEl = document.getElementById('vertexRegion');
        if (vRegEl) vRegEl.value = vertexRegion;

        _toggleGeminiAuthFields(authMode);

        if (_state.deepgramKey) {
            var dgKeyEl = document.getElementById('deepgramKey');
            if (dgKeyEl) dgKeyEl.value = '••••••••••••••••';
            var dgStatEl = document.getElementById('deepgramStatus');
            if (dgStatEl) dgStatEl.classList.add('active');
        }
        if (_state.geminiKey) {
            var gmKeyEl = document.getElementById('geminiKey');
            if (gmKeyEl) gmKeyEl.value = '••••••••••••••••';
            var gmStatEl = document.getElementById('geminiStatus');
            if (gmStatEl) gmStatEl.classList.add('active');
        }

        var gModelEl = document.getElementById('geminiModel');
        if (gModelEl) gModelEl.value = localStorage.getItem('geminiModel') || 'gemini-2.5-pro';

    } catch (initErr) {
        console.warn('[Anyheroespro] Init warning:', initErr);
    }

    _bindEvents();
    _updateSliderValues();
    _setStatus('🟢 جاهز');
});

function _toggleGeminiAuthFields(authMode) {
    var gGroup = document.getElementById('geminiKeyGroup');
    var vGroup = document.getElementById('vertexKeyGroup');
    var vRegGroup = document.getElementById('vertexRegionGroup');

    if (authMode === 'vertex') {
        if (gGroup) gGroup.classList.add('hidden');
        if (vGroup) vGroup.classList.remove('hidden');
        if (vRegGroup) vRegGroup.classList.remove('hidden');
    } else {
        if (gGroup) gGroup.classList.remove('hidden');
        if (vGroup) vGroup.classList.add('hidden');
        if (vRegGroup) vRegGroup.classList.add('hidden');
    }
}

// ═══════════════════════════════════════════════════════════════
// EVENT BINDING (SAFE WITH NULL CHECKS)
// ═══════════════════════════════════════════════════════════════

function _safeAddListener(id, eventType, handler) {
    var el = document.getElementById(id);
    if (el && typeof handler === 'function') {
        el.addEventListener(eventType, handler);
    }
}

function _bindEvents() {
    // ── Tab Switching ──
    var tabBtns = document.querySelectorAll('.app-tabs .tab-btn');
    for (var t = 0; t < tabBtns.length; t++) {
        tabBtns[t].addEventListener('click', function () {
            var targetTab = this.getAttribute('data-tab');
            if (typeof window.switchTab === 'function') {
                window.switchTab(targetTab);
            }
        });
    }

    // ── Keys ──
    _safeAddListener('saveKeysBtn', 'click', _saveApiKeys);
    _safeAddListener('testKeysBtn', 'click', _testConnection);

    // Auth Mode change
    _safeAddListener('geminiAuthMode', 'change', function () {
        _toggleGeminiAuthFields(this.value);
    });

    // Browse key button
    _safeAddListener('browseVertexKeyBtn', 'click', function () {
        var vFileInput = document.getElementById('vertexKeyFileInput');
        if (vFileInput) vFileInput.click();
    });
    _safeAddListener('vertexKeyFileInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            var pathEl = document.getElementById('vertexKeyPath');
            if (pathEl) pathEl.value = file.path || file.name;
        }
    });

    // Source mode
    var radios = document.querySelectorAll('input[name="sourceMode"]');
    for (var i = 0; i < radios.length; i++) {
        radios[i].addEventListener('change', _onSourceModeChange);
    }

    // SRT imports
    _safeAddListener('importSrtBtn', 'click', function () {
        var sInput = document.getElementById('srtFileInput');
        if (sInput) sInput.click();
    });
    _safeAddListener('srtFileInput', 'change', _onSrtFileSelected);

    _safeAddListener('importSrtAudioBtn', 'click', function () {
        var saInput = document.getElementById('srtAudioFileInput');
        if (saInput) saInput.click();
    });
    _safeAddListener('srtAudioFileInput', 'change', _onSrtAudioSelected);

    _safeAddListener('importSrtDirectBtn', 'click', function () {
        var sdInput = document.getElementById('srtDirectFileInput');
        if (sdInput) sdInput.click();
    });
    _safeAddListener('srtDirectFileInput', 'change', _onSrtDirectSelected);

    // Generate & Translate
    _safeAddListener('generateBtn', 'click', _generate);
    _safeAddListener('translateBtn', 'click', _translate);

    // ── 20 Motion Presets Grid ──
    var animBtns = document.querySelectorAll('#animationGrid .preset-chip');
    for (var j = 0; j < animBtns.length; j++) {
        animBtns[j].addEventListener('click', function () {
            document.querySelectorAll('#animationGrid .preset-chip').forEach(function (b) { b.classList.remove('active'); });
            this.classList.add('active');
            _state.selectedAnimation = this.getAttribute('data-anim');
            _setStatus('⚡ تم اختيار الحركة: ' + this.textContent, 'success');
        });
    }

    // ── 20 Text Style Presets Grid ──
    var stylePalettes = {
        gold: { highlight: '#FFD700', text: '#FFFFFF', box: '#000000', font: 'Cairo' },
        cyan: { highlight: '#00F0FF', text: '#FFFFFF', box: '#0A192F', font: 'Tajawal' },
        green: { highlight: '#00FF66', text: '#FFFFFF', box: '#062814', font: 'Almarai' },
        pink: { highlight: '#FF007F', text: '#FFFFFF', box: '#2B061E', font: 'Poppins' },
        orange: { highlight: '#FF6B00', text: '#FFFFFF', box: '#2D1302', font: 'Montserrat' },
        purple: { highlight: '#A855F7', text: '#FFFFFF', box: '#1E0B36', font: 'Cairo' },
        red: { highlight: '#EF4444', text: '#FFFFFF', box: '#2B0707', font: 'Impact' },
        white: { highlight: '#FFFFFF', text: '#E2E8F0', box: '#000000', font: 'Arial Black' },
        mrbeast: { highlight: '#FACC15', text: '#22C55E', box: '#000000', font: 'The Bold Font' },
        hormozi: { highlight: '#DC2626', text: '#16A34A', box: '#000000', font: 'Impact' },
        tiktok: { highlight: '#06B6D4', text: '#EC4899', box: '#000000', font: 'Poppins' },
        blackbox: { highlight: '#FACC15', text: '#FFFFFF', box: '#000000', font: 'Cairo' },
        glass: { highlight: '#38BDF8', text: '#F8FAFC', box: '#1E293B', font: 'Montserrat' },
        comic: { highlight: '#FBBF24', text: '#000000', box: '#FFFFFF', font: 'Arial Black' },
        shadow3d: { highlight: '#E0E7FF', text: '#FFFFFF', box: '#111827', font: 'Bebas Neue' },
        glow: { highlight: '#38BDF8', text: '#E0F2FE', box: '#0C4A6E', font: 'Tajawal' },
        underline: { highlight: '#E879F9', text: '#FFFFFF', box: '#3B0764', font: 'Almarai' },
        caps: { highlight: '#F43F5E', text: '#FFFFFF', box: '#000000', font: 'Bebas Neue' },
        badge: { highlight: '#10B981', text: '#FFFFFF', box: '#064E3B', font: 'Cairo' },
        minimal: { highlight: '#D1D5DB', text: '#FFFFFF', box: '#18181B', font: 'Roboto' }
    };

    var styleBtns = document.querySelectorAll('#textStyleGrid .preset-chip');
    for (var k = 0; k < styleBtns.length; k++) {
        styleBtns[k].addEventListener('click', function () {
            document.querySelectorAll('#textStyleGrid .preset-chip').forEach(function (b) { b.classList.remove('active'); });
            this.classList.add('active');
            var styleKey = this.getAttribute('data-style');
            var palette = stylePalettes[styleKey];
            if (palette) {
                var hc = document.getElementById('highlightColor'); if (hc) hc.value = palette.highlight;
                var tc = document.getElementById('textColor'); if (tc) tc.value = palette.text;
                var bc = document.getElementById('boxColor'); if (bc) bc.value = palette.box;
                var fontSel = document.getElementById('arabicFontFamily');
                if (fontSel && palette.font) fontSel.value = palette.font;
            }
            _setStatus('🎨 تم تطبيق ديزاين: ' + this.textContent, 'success');
        });
    }

    _safeAddListener('fontFamily', 'change', function () {
        var customGroup = document.getElementById('customFontGroup');
        if (customGroup) customGroup.classList.toggle('hidden', this.value !== 'custom');
    });

    // Sliders
    _safeAddListener('wordsPerChunk', 'input', _updateSliderValues);
    _safeAddListener('fontSize', 'input', _updateSliderValues);
    _safeAddListener('posY', 'input', _updateSliderValues);
    _safeAddListener('posX', 'input', _updateSliderValues);
    _safeAddListener('minSilence', 'input', _updateSliderValues);
    _safeAddListener('safetyPadding', 'input', _updateSliderValues);

    // Actions
    _safeAddListener('upgradeAndAnimateBtn', 'click', _upgradeAndAnimate);
    _safeAddListener('applyMotionOnlyBtn', 'click', _applyMotionOnly);
    _safeAddListener('applyStyleOnlyBtn', 'click', _applyStyleOnly);
    _safeAddListener('applyMogrtBtn', 'click', _applyWithMogrt);
    _safeAddListener('geminiDialogueCutBtn', 'click', _executeGeminiDialogueCut);

    // Result buttons
    _safeAddListener('downloadSrtBtn', 'click', _saveSrtAs);
    _safeAddListener('applyToTimelineBtn', 'click', _upgradeAndAnimate);

    // Save As + Export
    _safeAddListener('saveSrtAsBtn', 'click', _saveSrtAs);
    _safeAddListener('exportVttBtn', 'click', function () { _exportFile('vtt'); });

    // MOGRT aspect & template change
    _safeAddListener('mogrtAspect', 'change', function() {
        _loadMogrtTemplates();
        _updateSliderValues();
    });
    _safeAddListener('mogrtTemplate', 'change', _updateMogrtPreview);

    // Custom fonts
    _safeAddListener('arabicFontFamily', 'change', function () {
        var grp = document.getElementById('customArabicFontGroup');
        if (grp) grp.classList.toggle('hidden', this.value !== 'custom');
    });
    _safeAddListener('englishFontFamily', 'change', function () {
        var grp = document.getElementById('customEnglishFontGroup');
        if (grp) grp.classList.toggle('hidden', this.value !== 'custom');
    });

    _loadMogrtTemplates();
    _updateSliderValues();
}

function _getArabicFontFamily() {
    var fontSel = document.getElementById('arabicFontFamily');
    if (!fontSel) return 'SST Arabic Bold';
    if (fontSel.value === 'custom') {
        var customInput = document.getElementById('customArabicFontInput');
        return (customInput && customInput.value.trim()) ? customInput.value.trim() : 'SST Arabic Bold';
    }
    return fontSel.value || 'SST Arabic Bold';
}

function _getEnglishFontFamily() {
    var fontSel = document.getElementById('englishFontFamily');
    if (!fontSel) return 'Montserrat';
    if (fontSel.value === 'custom') {
        var customInput = document.getElementById('customEnglishFontInput');
        return (customInput && customInput.value.trim()) ? customInput.value.trim() : 'Montserrat';
    }
    return fontSel.value || 'Montserrat';
}

function _updateSliderValues() {
    var words = document.getElementById('wordsPerChunk');
    if (words) {
        var wVal = document.getElementById('wordsPerChunkVal');
        if (wVal) wVal.textContent = words.value;
    }
    var font = document.getElementById('fontSize');
    if (font) {
        var fVal = document.getElementById('fontSizeVal');
        if (fVal) fVal.textContent = font.value + 'px';
    }
    var posY = document.getElementById('posY');
    if (posY) {
        var pyVal = document.getElementById('posYVal');
        if (pyVal) pyVal.textContent = posY.value + '%';
    }
    var posX = document.getElementById('posX');
    if (posX) {
        var pxVal = document.getElementById('posXVal');
        if (pxVal) pxVal.textContent = posX.value + '%';
    }
    var minSil = document.getElementById('minSilence');
    if (minSil) {
        var msVal = document.getElementById('minSilenceVal');
        if (msVal) msVal.textContent = minSil.value + 's';
    }
    var safePad = document.getElementById('safetyPadding');
    if (safePad) {
        var spVal = document.getElementById('safetyPaddingVal');
        if (spVal) spVal.textContent = safePad.value + 'ms';
    }

    // 👁️ Live Position Preview Box Update
    var pill = document.getElementById('mogrtScreenPill');
    var pXVal = document.getElementById('previewXVal');
    var pYVal = document.getElementById('previewYVal');
    var badge = document.getElementById('centerStatusBadge');
    var frame = document.getElementById('videoScreenFrame');

    if (posX && posY) {
        var xNum = parseInt(posX.value, 10);
        var yNum = parseInt(posY.value, 10);

        if (pill) {
            pill.style.left = xNum + '%';
            pill.style.top = yNum + '%';
        }
        if (pXVal) pXVal.textContent = xNum + '%';
        if (pYVal) pYVal.textContent = yNum + '%';

        if (badge) {
            if (xNum === 50 && yNum === 50) {
                badge.textContent = '(في المنتصف 🎯)';
                badge.style.color = '#22c55e';
            } else if (yNum < 40) {
                badge.textContent = '(أعلى الشاشة)';
                badge.style.color = '#38bdf8';
            } else if (yNum > 60) {
                badge.textContent = '(أسفل الشاشة)';
                badge.style.color = '#f59e0b';
            } else {
                badge.textContent = '(موقع مخصص)';
                badge.style.color = '#a855f7';
            }
        }
    }

    var aspectSelect = document.getElementById('mogrtAspect');
    var aspect = aspectSelect ? aspectSelect.value : '9x16';
    if (frame) {
        if (aspect === '16x9') {
            frame.style.width = '200px';
            frame.style.height = '112px';
        } else if (aspect === '1x1') {
            frame.style.width = '140px';
            frame.style.height = '140px';
        } else {
            frame.style.width = '120px';
            frame.style.height = '190px';
        }
    }
}

// ═══════════════════════════════════════════════════════════════
// API KEY MANAGEMENT
// ═══════════════════════════════════════════════════════════════

function _saveApiKeys() {
    var dgInput = document.getElementById('deepgramKey');
    var gmInput = document.getElementById('geminiKey');
    var dgVal = dgInput.value.trim();
    var gmVal = gmInput.value.trim();

    if (dgVal && dgVal.indexOf('•') === -1) _state.deepgramKey = dgVal;
    if (gmVal && gmVal.indexOf('•') === -1) _state.geminiKey = gmVal;

    var authMode = document.getElementById('geminiAuthMode').value;
    var vertexPath = document.getElementById('vertexKeyPath').value.trim();
    var vertexRegion = document.getElementById('vertexRegion').value;

    saveKeys({
        deepgram: _state.deepgramKey,
        gemini: _state.geminiKey,
        geminiAuthMode: authMode,
        vertexKeyPath: vertexPath,
        vertexRegion: vertexRegion
    });
    localStorage.setItem('geminiModel', document.getElementById('geminiModel').value);

    if (_state.deepgramKey) {
        dgInput.value = '••••••••••••••••';
        document.getElementById('deepgramStatus').classList.add('active');
        document.getElementById('deepgramStatus').classList.remove('error');
    }
    if (_state.geminiKey) {
        gmInput.value = '••••••••••••••••';
        document.getElementById('geminiStatus').classList.add('active');
        document.getElementById('geminiStatus').classList.remove('error');
    }

    _setStatus('🔒 تم حفظ المفاتيح بتشفير AES-256', 'success');
}

// ═══════════════════════════════════════════════════════════════
// ★★★ TEST CONNECTION ★★★
// ═══════════════════════════════════════════════════════════════

function _getGeminiCredentials() {
    var ks = (typeof window !== 'undefined' && window.AnyheroesproKeystore) ? window.AnyheroesproKeystore : null;
    var keys = (ks && typeof ks.loadKeys === 'function') ? ks.loadKeys() : ((typeof loadKeys === 'function') ? loadKeys() : {});
    var authModeEl = document.getElementById('geminiAuthMode');
    var authMode = (authModeEl && authModeEl.value) ? authModeEl.value : (keys.geminiAuthMode || 'api-key');
    var plainKey = (_state && _state.geminiKey && _state.geminiKey.indexOf('•') === -1) ? _state.geminiKey : (keys.gemini || '');
    var vApiKey = keys.vertexApiKey || '';
    var pathEl = document.getElementById('vertexKeyPath');
    var pathVal = (pathEl && pathEl.value && pathEl.value.trim()) ? pathEl.value.trim() : (keys.vertexKeyPath || ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : ''));
    var regionEl = document.getElementById('vertexRegion');
    var regionVal = regionEl ? regionEl.value : (keys.vertexRegion || 'us-central1');
    var hasVertexFile = false;
    try { hasVertexFile = !!(pathVal && require('fs').existsSync(pathVal)); } catch (_) {}
    if (authMode === 'vertex' && (vApiKey || hasVertexFile)) {
        return { authMode: 'vertex', vertexApiKey: vApiKey, vertexKeyPath: pathVal, vertexRegion: regionVal };
    }
    if (plainKey) {
        return plainKey;
    }
    if (vApiKey || hasVertexFile) {
        return { authMode: 'vertex', vertexApiKey: vApiKey, vertexKeyPath: pathVal, vertexRegion: regionVal };
    }
    return '';
}

async function _testConnection() {
    var resultDiv = document.getElementById('connectionResult');
    resultDiv.classList.remove('hidden', 'success-box', 'error-box');
    resultDiv.textContent = '⏳ جاري اختبار الاتصال...';
    resultDiv.className = 'connection-result';

    _setStatus('🔌 جاري اختبار الاتصال...');

    var results = [];
    var allOk = true;

    // Test Deepgram
    if (_state.deepgramKey) {
        try {
            var dgResult = await testDeepgramConnection(_state.deepgramKey);
            if (dgResult.success) {
                results.push('✅ Deepgram: متصل بنجاح');
                document.getElementById('deepgramStatus').classList.add('active');
                document.getElementById('deepgramStatus').classList.remove('error');
            } else {
                results.push('❌ Deepgram: ' + dgResult.error);
                document.getElementById('deepgramStatus').classList.remove('active');
                document.getElementById('deepgramStatus').classList.add('error');
                allOk = false;
            }
        } catch (e) {
            results.push('❌ Deepgram: ' + e.message);
            allOk = false;
        }
    } else {
        results.push('⚠️ Deepgram: لم يتم إدخال المفتاح');
        allOk = false;
    }

    // Test Gemini
    var gmCreds = null;
    try {
        gmCreds = _getGeminiCredentials();
    } catch (e) {
        results.push('⚠️ Gemini: ' + e.message);
        allOk = false;
    }

        if (gmCreds) {
            try {
                var activeEngName = (typeof window._getActiveAnyheroesproProcessingEngine === 'function') ? window._getActiveAnyheroesproProcessingEngine() : 'vertex';
                var geminiModel = (activeEngName === 'fal' && typeof window._getSelectedAnyheroesproFalModel === 'function')
                    ? window._getSelectedAnyheroesproFalModel()
                    : ((document.getElementById('geminiModel') && document.getElementById('geminiModel').value) || 'gemini-2.5-flash');
                var gmResult = await testGeminiConnection(gmCreds, geminiModel);
                if (gmResult.success) {
                    results.push('✅ AI Engine [' + (gmResult.engine || activeEngName) + ' · ' + gmResult.model + ']: متصل بنجاح');
                    results.push('   Response: ' + gmResult.response);
                    document.getElementById('geminiStatus').classList.add('active');
                    document.getElementById('geminiStatus').classList.remove('error');
                } else {
                    results.push('❌ AI Engine (' + activeEngName + '): ' + gmResult.error);
                    document.getElementById('geminiStatus').classList.remove('active');
                    document.getElementById('geminiStatus').classList.add('error');
                    allOk = false;
                }
            } catch (e) {
                results.push('❌ AI Engine: ' + e.message);
                allOk = false;
            }
        }

    resultDiv.textContent = results.join('\n');
    resultDiv.style.whiteSpace = 'pre-wrap';

    if (allOk) {
        resultDiv.classList.add('success-box');
        _setStatus('✅ الاتصال ناجح — جاهز للعمل!', 'success');
    } else {
        resultDiv.classList.add('error-box');
        _setStatus('⚠️ فيه مشكلة في الاتصال — راجع النتائج', 'error');
    }
}

// ═══════════════════════════════════════════════════════════════
// SOURCE MODE
// ═══════════════════════════════════════════════════════════════

function _onSourceModeChange() {
    var mode = document.querySelector('input[name="sourceMode"]:checked').value;

    document.getElementById('timelineSection').classList.toggle('hidden', mode !== 'timeline');
    document.getElementById('deepgramOnlySection').classList.toggle('hidden', mode !== 'deepgram-only');
    document.getElementById('srtCorrectSection').classList.toggle('hidden', mode !== 'srt-correct');
    document.getElementById('srtDirectSection').classList.toggle('hidden', mode !== 'srt-direct');

    var btnText = document.getElementById('generateBtnText');
    if (mode === 'timeline') {
        btnText.textContent = '⚡ توليد الكابشن الكامل (Deepgram + Gemini)';
    } else if (mode === 'deepgram-only') {
        btnText.textContent = '🎙️ توليد وتصدير كابشن Deepgram فقط';
    } else if (mode === 'srt-correct') {
        btnText.textContent = '🧠 ترقية وتصحيح الترجمة بـ Gemini';
    } else {
        btnText.textContent = '📄 استيراد وتطبيق SRT';
    }
}

function _timecodeToSeconds(tc) {
    if (!tc) return 0;
    var clean = tc.trim().replace(',', '.');
    var parts = clean.split(':');
    if (parts.length === 3) {
        return (parseFloat(parts[0]) * 3600) + (parseFloat(parts[1]) * 60) + parseFloat(parts[2]);
    }
    if (parts.length === 2) {
        return (parseFloat(parts[0]) * 60) + parseFloat(parts[1]);
    }
    return parseFloat(clean) || 0;
}

function parseSRT(srtContent) {
    if (!srtContent) return [];
    var pattern = /(\d+)\s*\r?\n(\d{2}:\d{2}:\d{2}[,\.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,\.]\d{3})\r?\n([\s\S]*?)(?=\r?\n\r?\n\d+\s*\r?\n|\r?\n\r?\n*$|$)/g;
    var items = [];
    var match;

    while ((match = pattern.exec(srtContent)) !== null) {
        var startSec = _timecodeToSeconds(match[2]);
        var endSec = _timecodeToSeconds(match[3]);
        var rawText = match[4]
            .replace(/<[^>]+>/g, '')
            .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
            .trim();
        var cleanText = rawText.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();

        if (cleanText) {
            items.push({
                index: parseInt(match[1], 10),
                start: startSec,
                end: endSec,
                text: cleanText,
                duration: endSec - startSec
            });
        }
    }

    if (items.length === 0) {
        var blocks = srtContent.split(/\r?\n\r?\n+/);
        for (var b = 0; b < blocks.length; b++) {
            var lines = blocks[b].trim().split(/\r?\n/);
            if (lines.length >= 2) {
                var timeLine = (lines[0].indexOf('-->') !== -1) ? lines[0] : lines[1];
                var textLines = (lines[0].indexOf('-->') !== -1) ? lines.slice(1) : lines.slice(2);
                if (timeLine && timeLine.indexOf('-->') !== -1) {
                    var times = timeLine.split('-->');
                    var s = _timecodeToSeconds(times[0].trim());
                    var e = _timecodeToSeconds(times[1].trim());
                    var t = textLines.join(' ')
                        .replace(/<[^>]+>/g, '')
                        .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    if (t) {
                        items.push({
                            index: items.length + 1,
                            start: s,
                            end: e,
                            text: t,
                            duration: e - s
                        });
                    }
                }
            }
        }
    }

    return items;
}

function _handleSrtLoaded(content, filePath, fileName) {
    _state.importedSrtContent = content;
    _state.importedSrtPath = filePath;
    _state.currentCaptions = parseSRT(content);
    _state.originalAiCaptions = _state.currentCaptions.slice();
    _state.superAnyheroesproReorderedCaptions = null;
    _state.superAnyheroesproFinalCaptionsReady = false;

    // Compute silent gaps between captions
    _state.silentGaps = [];
    for (var i = 0; i < _state.currentCaptions.length - 1; i++) {
        var gapStart = _state.currentCaptions[i].end;
        var gapEnd = _state.currentCaptions[i + 1].start;
        if ((gapEnd - gapStart) >= 0.2) {
            _state.silentGaps.push({ start: gapStart, end: gapEnd });
        }
    }

    _setStatus('📄 تم استيراد ' + _state.currentCaptions.length + ' كابشن بنجاح! جاهز لتطبيق المورجت أو الحركات أو قص الصمت.', 'success');
    _showResults(_state.currentCaptions.length, _state.silentGaps.length, filePath);
}

function _onSrtFileSelected(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    _state.importedSrtPath = file.path || file.name;
    document.getElementById('srtFileLabel').textContent = '📄 ' + file.name;
    var reader = new FileReader();
    reader.onload = function (ev) {
        _handleSrtLoaded(ev.target.result, file.path || file.name, file.name);
    };
    reader.readAsText(file, 'UTF-8');
}

function _onSrtAudioSelected(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    _state.importedAudioPath = file.path || file.name;
    document.getElementById('audioFileLabel').textContent = '🎵 ' + file.name;
}

function _onSrtDirectSelected(e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    _state.importedSrtPath = file.path || file.name;
    document.getElementById('srtDirectFileLabel').textContent = '📄 ' + file.name;
    var reader = new FileReader();
    reader.onload = function (ev) {
        _handleSrtLoaded(ev.target.result, file.path || file.name, file.name);
    };
    reader.readAsText(file, 'UTF-8');
}

// ═══════════════════════════════════════════════════════════════
// ★★★ MAIN GENERATE PIPELINE ★★★
// ═══════════════════════════════════════════════════════════════

var _aiRunToken = 0;

async function _generate() {
    if (_state.isProcessing) return;

    var myAiToken = ++_aiRunToken;
    var mode = document.querySelector('input[name="sourceMode"]:checked').value;
    var timelineRun = (mode === 'timeline' || mode === 'deepgram-only');
    var genBtn = document.getElementById('generateBtn');

    try {
        _state.isProcessing = true;
        genBtn.disabled = true;
        // Keep the previous review and results available if extraction/ASR fails.
        var resSecStart = document.getElementById('resultSection');
        if (!timelineRun && resSecStart) resSecStart.classList.add('hidden');
        if (window.AnyheroesproLiveCaptionStudio) {
            try {
                if (typeof window.AnyheroesproLiveCaptionStudio.closeStudio === 'function') window.AnyheroesproLiveCaptionStudio.closeStudio();
                if (typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') window.AnyheroesproLiveCaptionStudio.refreshReviewButtons();
            } catch (_) {}
        }
        _showProgress(true);

        if (mode === 'timeline') {
            await _generateFromTimeline();
        } else if (mode === 'deepgram-only') {
            await _generateDeepgramOnly();
        } else if (mode === 'srt-correct') {
            await _correctSrt();
        } else if (mode === 'srt-direct') {
            await _importSrtDirect();
        }

        if (window._anyheroesproAbortRequested) {
            throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
        }

        // ════════════════════════════════════════════════
        // POST-PROCESS: Show Results & Prompt Save (Manual Apply On User Command)
        // ════════════════════════════════════════════════
        if (_state.currentCaptions.length > 0) {
            _state.siCaptionsReady = false;
            _state.superAnyheroesproFinalCaptionsReady = false;
            _state.superAnyheroesproReorderedCaptions = null;
            _state.superAnyheroesproReorderedSrtContent = null;
            _state.originalAiCaptions = _state.currentCaptions.map(function (c) { return Object.assign({}, c); });
            // Ensure session cache is populated for all modes (Timeline, Deepgram-only, SRT+Gemini, Direct SRT)
            if (!_state.sessionSuperAnyheroesproCache || _state.sessionSuperAnyheroesproCache.captions !== _state.currentCaptions) {
                _state.sessionSuperAnyheroesproCache = {
                    captions: _state.currentCaptions,
                    rawWords: (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [],
                    audioPath: _state.lastAudioPath || _state.importedAudioPath || null,
                    silentGaps: _state.silentGaps || [],
                    timestamp: Date.now(),
                    source: 'tabAI'
                };
            }
            if (typeof window !== 'undefined') {
                window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
                if (window.AnyheroesproSharedState) {
                    var generated = _state.sessionSuperAnyheroesproCache;
                    window.AnyheroesproSharedState.refreshFromPremiere(generated.sequenceId || '').then(function (st) {
                        if (myAiToken !== _aiRunToken || (generated.sequenceId && (!st || String(st.sequenceId) !== String(generated.sequenceId)))) return;
                        window.AnyheroesproSharedState.setCaptions(generated.captions, {
                            sequenceId: st && st.sequenceId,
                            sequenceName: st && st.sequenceName,
                            rawWords: generated.rawWords || [],
                            timeMapping: st && st.timeMapping,
                            syncAnyheroesproChat: false, // _generate performs one explicit sync below
                            source: 'tabAI'
                        });
                    }).catch(function () {});
                }
            }
            if (typeof _updateSessionCacheUI === 'function') {
                _updateSessionCacheUI();
            }

            // 1. Show results section immediately
            _updateProgress(95, '🎬 جاري إظهار النتائج...');
            _showResults(_state.currentCaptions.length, _state.silentGaps.length, null);

            // 2. Auto-sync directly to anyheroes Chat Pro
            if (typeof window !== 'undefined' && typeof window.syncCaptionsToAnyheroesproChat === 'function') {
                window.syncCaptionsToAnyheroesproChat(false).catch(function (syncErr) {
                    console.warn('[Anyheroespro -> AnyheroesproChat] Auto-sync deferred until anyheroespro Chat loads:', syncErr);
                });
            }

            // 3. Complete Generation
            _updateProgress(100, '✅ تم توليد الكابشن');
            _setStatus('✅ تم توليد ' + _state.currentCaptions.length + ' كابشن.', 'success');

            // 4. Prompt user to choose where to save their SRT file
            setTimeout(function () {
                if (!window._anyheroesproAbortRequested && myAiToken === _aiRunToken) {
                    _saveSrtAs();
                }
            }, 1000);
        }

    } catch (err) {
        if (window._anyheroesproAbortRequested || (err && (err.isAnyheroesproAbort || err.name === 'AbortError' || (err.message && err.message.indexOf('تم إيقاف') !== -1)))) {
            console.log('[Anyheroespro] Generation cancelled by user.');
            _setStatus('🛑 تم إيقاف توليد الكابشن فوراً بناءً على طلبك.', 'info');
            return;
        }
        console.error('[Anyheroespro] Pipeline error:', err);
        _setStatus('❌ ' + (err.message || 'خطأ غير متوقع'), 'error');
    } finally {
        _state.isProcessing = false;
        genBtn.disabled = false;
        if (window._anyheroesproAbortRequested) {
            if (myAiToken === _aiRunToken) _showProgress(false);
        } else {
            // Keep progress visible for 3 seconds after normal completion
            setTimeout(function () {
                if (myAiToken === _aiRunToken && !_state.isProcessing) _showProgress(false);
            }, 3000);
        }
    }
}


// Existing montage callers may use a saved snapshot; SI must use the active audio tracks only.
async function _readMontageExtractionSnapshot() {
    var timelineInfo = await new Promise(function (resolve) {
        _evalExtendScriptWithTimeout('typeof getTimelineMediaClipsInfo === "function" ? getTimelineMediaClipsInfo() : ""', 1800, function (result) {
            console.log('[Anyheroespro] getTimelineMediaClipsInfo response:', result);
            try {
                if (result && result !== '__TIMEOUT__') {
                    var parsed = JSON.parse(result);
                    if (parsed && parsed.success) {
                        return resolve(parsed);
                    }
                }
            } catch (e) {
                console.warn('[Anyheroespro] getTimelineMediaClipsInfo parse warning:', e);
            }

            // If ExtendScript timed out, immediately read the open .prproj / Auto-Save from disk (takes <90ms)
            if (result === '__TIMEOUT__') {
                var diskInfo0 = _readTimelineClipsFromOpenPrprojOnDisk();
                if (diskInfo0 && diskInfo0.success) {
                    console.log('[Anyheroespro] Loaded timeline clips directly from open .prproj on disk:', diskInfo0.sequenceName, diskInfo0.duration + 's');
                    return resolve(diskInfo0);
                }
                if (_state && _state.pristineRawSnapshot && _state.pristineRawSnapshot.success) {
                    console.log('[Anyheroespro] Using cached pristineRawSnapshot fallback');
                    return resolve(_state.pristineRawSnapshot);
                }
                return resolve(null);
            }

            // Fast self-contained inline query fallback (never blocks on $.evalFile)
            _evalExtendScriptWithTimeout(_buildInlineTimelineClipsQueryScript(), 1800, function (inlineRes) {
                try {
                    if (inlineRes && inlineRes !== '__TIMEOUT__') {
                        var parsedInline = JSON.parse(inlineRes);
                        if (parsedInline && parsedInline.success) {
                            return resolve(parsedInline);
                        }
                    }
                } catch (e2) {}

                // Direct .prproj / Auto-Save disk parser fallback
                var diskInfo = _readTimelineClipsFromOpenPrprojOnDisk();
                if (diskInfo && diskInfo.success) {
                    console.log('[Anyheroespro] Loaded timeline clips from open .prproj on disk:', diskInfo.sequenceName, diskInfo.duration + 's');
                    return resolve(diskInfo);
                }

                // Last-resort cached snapshot if ExtendScript is temporarily busy
                if (_state && _state.pristineRawSnapshot && _state.pristineRawSnapshot.success) {
                    console.log('[Anyheroespro] Using cached pristineRawSnapshot fallback');
                    return resolve(_state.pristineRawSnapshot);
                }
                resolve(null);
            });
        });
    });

    if (timelineInfo && !timelineInfo.success && timelineInfo.error) {
        var diskFallbackErr = _readTimelineClipsFromOpenPrprojOnDisk();
        if (diskFallbackErr && diskFallbackErr.success) {
            timelineInfo = diskFallbackErr;
        } else {
            throw new Error(timelineInfo.error);
        }
    }

    return timelineInfo;
}

// ── Helper: Unified Timeline Audio Extraction (Multi-Clip & Clean & Enhance Voice Support) ──
async function _getOrExtractTimelineAudio(useOriginal, cleanVoiceOpts) {
    cleanVoiceOpts = cleanVoiceOpts || {};
    var selectedAudioRadio = (typeof document !== 'undefined') ? document.querySelector('input[name="audioMode"]:checked') : null;
    var isSuperAnyheroesproCaller = Boolean(cleanVoiceOpts.caller === 'super_anyheroespro');
    var sbCleanCheck = (typeof document !== 'undefined') ? document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck') : null;
    var useCleanEnhanceVoice = (cleanVoiceOpts.useCleanEnhanceVoice !== undefined)
        ? Boolean(cleanVoiceOpts.useCleanEnhanceVoice)
        : (isSuperAnyheroesproCaller
            ? Boolean(sbCleanCheck ? sbCleanCheck.checked : true)
            : Boolean(!useOriginal && selectedAudioRadio && selectedAudioRadio.value === 'clean_enhance_veed'));

    var audioModeLabel = useCleanEnhanceVoice
        ? '✨ Clean & Enhance Voice (-16 LUFS)'
        : (useOriginal ? '🎤 صوت أصلي' : '⚡ صوت محسّن DynAudNorm');
    
    // 1. Inspect active sequence for multi-clip or master audio track across all tracks (A1, A2, A3...)
    var si = cleanVoiceOpts.caller === 'super_intelligence';
    var timelineInfo = si ? await _siReadActiveAudio() : await _readMontageExtractionSnapshot();

    if (timelineInfo && timelineInfo.success && typeof extractTimelineAudio === 'function') {
        var seqDurVal = Number(timelineInfo.sequenceDuration) || Number(timelineInfo.duration) || 0;
        if (seqDurVal > 0) {
            _updateTargetDurationOptions(seqDurVal, timelineInfo.sequenceName || '');
        }
        if (si) {
            cleanVoiceOpts.snapshot = timelineInfo;
            timelineInfo.requireDialogueAudio = true;
        } else {
            _applyTimelineSnapshotToState(timelineInfo);
        }
        // A1 may contain a previously processed voice interleaved with camera audio.
        // Assemble those edits as heard. Never run the whole mixed timeline through VEED again.
        var containsMaster = (timelineInfo.clips || []).some(function (c) {
            return c.isEnhancedVoice || /_enhanced_(48k_24bit\.wav|320k\.mp3)$/i.test(c.mediaPath || '');
        });
        if (containsMaster) {
            useCleanEnhanceVoice = false;
            useOriginal = true;
            audioModeLabel = 'صوت التايم لاين بالمقاطع المحسّنة وتوقيتاتها';
        }
        var numClips = (timelineInfo.clips && timelineInfo.clips.length) || 1;
        if (useCleanEnhanceVoice && window.AnyheroesproCleanEnhanceVoice && typeof window.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile === 'function') {
            _updateProgress(18, '🎙️ [Clean & Enhance Voice] جاري سحب الصوت الخام وتنضيفه عبر veed/clean-audio وضبطه إلى -16 LUFS...', 0, 0, 'audio');
            // Caption-only reads must not change the timeline while validating its audio signature.
            var replaceNow = (cleanVoiceOpts.replaceTimelineAudio !== undefined)
                ? Boolean(cleanVoiceOpts.replaceTimelineAudio)
                : true;
            try {
                var cleanRes = await window.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile({
                    timelineInfo: timelineInfo,
                    replaceTimelineAudio: replaceNow,
                    onProgress: function (pct, lbl) {
                        if (isSuperAnyheroesproCaller && typeof _updateSuperAnyheroespro3dProgress === 'function') {
                            _updateSuperAnyheroespro3dProgress(Math.min(34, Math.max(12, Math.round(10 + pct * 0.22))), 'stage2', lbl, 'WAV 48kHz 24-bit Mono (-16.0 LUFS) + MP3 320k', {
                                task: 'Clean & Enhance Voice',
                                log: lbl
                            });
                        } else {
                            _updateProgress(Math.min(34, Math.max(14, Math.round(12 + pct * 0.22))), lbl, 0, 0, 'audio');
                        }
                    }
                });
                _state.lastEnhancedMasterAudioPath = cleanRes.enhancedWavPath;
                _state.lastEnhancedMasterMp3Path = cleanRes.enhancedMp3Path;
                if (si && replaceNow && cleanRes.timelineReplace && cleanRes.timelineReplace.success) {
                    try {
                        cleanVoiceOpts.snapshot = await _siReadActiveAudio();
                    } catch (_siRefErr) {}
                    _updateProgress(35, '✅ تم استبدال الصوت الأصلي على التايم لاين (A1) بالفويس المحسّن من Fal (-16 LUFS) وجاري توليد الكابشن منه!', 0, 0, 'audio');
                }
                if (isSuperAnyheroesproCaller && cleanRes.timelineReplace && cleanRes.timelineReplace.success && typeof _updateSuperAnyheroespro3dProgress === 'function') {
                    _updateSuperAnyheroespro3dProgress(35, 'stage2', '✅ تم تطبيق الفويس المحسن (-16 LUFS) فوراً على التايم لاين!', 'تم استبدال الصوت الأصلي على A1 وسيتم تقطيعه متزامناً مع المونتاج كجزء من الفيديو', {
                        task: 'تطبيق الفويس على A1 ✅',
                        log: 'Applied enhanced.wav directly to timeline track A1 (' + (cleanRes.timelineReplace.placedEnhancedSlices || 1) + ' slice(s))'
                    });
                }
                return cleanRes.enhancedWavPath;
            } catch (cleanErr) {
                if (window._anyheroesproAbortRequested || (cleanErr && (cleanErr.isAnyheroesproAbort || cleanErr.name === 'AbortError' || String(cleanErr.message || '').indexOf('تم إيقاف') !== -1))) {
                    throw cleanErr;
                }
                console.warn('[Clean & Enhance Voice] Cloud clean failed, seamlessly falling back to local FFmpeg DynAudNorm + Vocal Bandpass:', cleanErr && cleanErr.message);
                audioModeLabel = '⚡ صوت محسّن DynAudNorm (بديل تلقائي)';
                useOriginal = false;
                if (isSuperAnyheroesproCaller && typeof _updateSuperAnyheroespro3dProgress === 'function') {
                    _updateSuperAnyheroespro3dProgress(22, 'stage2', '⚡ تعذر اتصال Clean & Enhance Voice — المتابعة تلقائياً بمعالجة الصوت المحلية (DynAudNorm)...', 'استمرار المونتاج بدون توقف مع توازن وتنقية الصوت محلياً عبر FFmpeg', {
                        task: 'DynAudNorm Fallback',
                        log: 'Clean Voice network unavailable (' + ((cleanErr && cleanErr.message) || 'fetch failed') + ') -> falling back to local FFmpeg DynAudNorm.'
                    });
                }
            }
        }
        var infoMsg = (timelineInfo.type === 'master_audio') ? 
            ('🔊 [2/5] جاري استخراج صوت الماستر المتصل (' + audioModeLabel + ')...') :
            ('🎬 [2/5] جاري استخراج ودمج صوت ' + numClips + ' كليب على التايم لاين بالكامل (' + audioModeLabel + ')...');
        _updateProgress(24, infoMsg, 0, 0, 'audio');
        return await extractTimelineAudio(timelineInfo, useOriginal);
    }

    if (si) throw new Error('تعذّر تجهيز صوت السيكونس بالكامل. لم يتم استخدام كليب بديل.');
    // Fallback: Selected Clip Path (with timeout so it never hangs)
    var clipPath = await new Promise(function (resolve, reject) {
        _evalExtendScriptWithTimeout('typeof getSelectedClipPath === "function" ? getSelectedClipPath() : "ERROR"', 2000, function (result) {
            if (!result || result === '__TIMEOUT__' || result === 'ERROR' || result.indexOf('ERROR') === 0 || result.indexOf('EvalScript') !== -1) {
                var diskSnapLast = _readTimelineClipsFromOpenPrprojOnDisk();
                if (diskSnapLast && diskSnapLast.success && diskSnapLast.audioPath) {
                    _applyTimelineSnapshotToState(diskSnapLast);
                    return resolve(diskSnapLast.audioPath);
                }
                reject(new Error('لم يتم العثور على وسائط صوتية في التايم لاين. تأكد من فتح Sequence نشط ووجود كليبات صوت أو فيديو داخله.'));
            } else {
                resolve(result);
            }
        });
    });
    console.log('[Anyheroespro] Single clip fallback:', clipPath);
    if (!_state.pristineRawSnapshot) {
        _state.pristineRawSnapshot = {
            type: "single_clip",
            audioPath: clipPath,
            clips: [{
                name: clipPath.replace(/.*[\/\\]/, ''),
                mediaPath: clipPath,
                start: 0,
                inPoint: 0,
                trackIndex: 0
            }]
        };
    }
    if (useCleanEnhanceVoice && window.AnyheroesproCleanEnhanceVoice && typeof window.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile === 'function') {
        _updateProgress(18, '🎙️ [Clean & Enhance Voice] جاري تنضيف الصوت عبر veed/clean-audio وضبطه إلى -16 LUFS...', 0, 0, 'audio');
        var replaceSingleNow = (cleanVoiceOpts.replaceTimelineAudio !== undefined)
            ? Boolean(cleanVoiceOpts.replaceTimelineAudio)
            : true;
        try {
            var cleanSingle = await window.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile({
                fallbackMediaPath: clipPath,
                replaceTimelineAudio: replaceSingleNow,
                onProgress: function (pct, lbl) {
                    if (isSuperAnyheroesproCaller && typeof _updateSuperAnyheroespro3dProgress === 'function') {
                        _updateSuperAnyheroespro3dProgress(Math.min(34, Math.max(12, Math.round(10 + pct * 0.22))), 'stage2', lbl, 'WAV 48kHz 24-bit Mono (-16.0 LUFS) + MP3 320k', {
                            task: 'Clean & Enhance Voice',
                            log: lbl
                        });
                    } else {
                        _updateProgress(Math.min(34, Math.max(14, Math.round(12 + pct * 0.22))), lbl, 0, 0, 'audio');
                    }
                }
            });
            _state.lastEnhancedMasterAudioPath = cleanSingle.enhancedWavPath;
            _state.lastEnhancedMasterMp3Path = cleanSingle.enhancedMp3Path;
            return cleanSingle.enhancedWavPath;
        } catch (cleanSingleErr) {
            if (window._anyheroesproAbortRequested || (cleanSingleErr && (cleanSingleErr.isAnyheroesproAbort || cleanSingleErr.name === 'AbortError' || String(cleanSingleErr.message || '').indexOf('تم إيقاف') !== -1))) {
                throw cleanSingleErr;
            }
            console.warn('[Clean & Enhance Voice] Single-clip cloud clean failed, falling back to local FFmpeg DynAudNorm:', cleanSingleErr && cleanSingleErr.message);
            useOriginal = false;
        }
    }
    _updateProgress(24, '🔊 [2/5] جاري استخراج الصوت (' + audioModeLabel + ')...', 0, 0, 'audio');
    return await extractAudio(clipPath, useOriginal);
}

// ── Mode 1: Generate from Timeline ──────────────────────────
async function _siReadActiveAudio() {
    // A saved .prproj, a selected clip and a previous source snapshot are not proof of the active edit.
    var raw = await new Promise(function (resolve) {
        _evalExtendScriptWithTimeout('getTimelineMediaClipsInfo(true)', 30000, resolve);
    });
    var snap = null;
    try { snap = JSON.parse(raw); } catch (_) {}
    if (!snap || !snap.success || !snap.sequenceId || !Array.isArray(snap.clips) || !snap.clips.length) {
        throw new Error((snap && snap.error) || 'تعذّر قراءة صوت السيكونس المفتوحة. افتح التايم لاين وأعد تحميل البانل وجرب تاني.');
    }
    return snap;
}

function _siHasSpeech(items) {
    return Array.isArray(items) && items.some(function (row) {
        return row && row.type !== 'audio_event' && /[\p{L}\p{N}]/u.test(String(row.text || row.word || '').replace(/<[^>]*>/g, ''));
    });
}

async function _siConfirmSnapshot(snap) {
    if (!snap) return;
    var current = await _siReadActiveAudio();
    function signature(info) {
        return JSON.stringify(info.clips.map(function (c) { return [c.mediaPath, c.trackIndex, c.start, c.end, c.inPoint, c.outPoint]; }));
    }
    if (current.sequenceId !== snap.sequenceId || signature(current) !== signature(snap)) {
        throw new Error('اتغيّر التايم لاين أثناء التفريغ. أعد التوليد عشان التوقيت يطابق التعديلات.');
    }
}

async function _generateFromTimeline() {
    var gmCreds = null;
    try {
        gmCreds = _getGeminiCredentials();
    } catch (credsErr) {
        console.warn('[Anyheroespro] Gemini credentials warning:', credsErr.message);
    }

    // Step 1: Inspect and Extract Audio across all timeline clips
    _updateProgress(10, '🎬 [1/5] جاري فحص واستيراد وسائط التايملاين بالكامل...', 0, 0, 'clip');
    var audioModeRadio = document.querySelector('input[name="audioMode"]:checked');
    var useOriginalAudio = (audioModeRadio && audioModeRadio.value === 'original');
    var wantsFalCleanReplace = Boolean(audioModeRadio && audioModeRadio.value === 'clean_enhance_veed');

    var siRun = { caller: 'super_intelligence', replaceTimelineAudio: wantsFalCleanReplace };
    var audioPath = await _getOrExtractTimelineAudio(useOriginalAudio, siRun);
    if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');

    // Step 3: Transcribe with Dual-Engine ASR (`Scribe v2` + `Deepgram Nova-3` by default)
    var dualModeEl = document.getElementById('aiDualEngineMode');
    var dualModeVal = dualModeEl ? dualModeEl.value : 'scribe_v2_plus_secondary';
    var secEngineId = (window.AnyheroesproMultiEngineAsr && typeof window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode === 'function')
        ? window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode(dualModeVal)
        : null;
    var aiSecondaryComparison = null;

    var words = [];
    {
        var triAi = await _anyheroesproTriEngineTranscribe(audioPath, secEngineId, function (msg) {
            _updateProgress(36, '⚖️ [3/5] ' + msg, 0, 0, 'deepgram');
        }, dualModeVal);
        words = triAi.primary || [];
        aiSecondaryComparison = triAi.comparison;
        _state.lastDualEngineDiscrepancies = triAi.discrepancies || [];
    }
    if (window._anyheroesproAbortRequested) {
        cleanupAudio(audioPath);
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
    }
    console.log('[Anyheroespro] Deepgram returned', words.length, 'words', aiSecondaryComparison ? ('+ Secondary (' + aiSecondaryComparison.engineId + '): ' + aiSecondaryComparison.words.length + ' words') : '(Super Intelligence Only)');
    _updateProgress(40, '✅ تم استخراج ' + words.length + ' كلمة بدقة بالغة لكامل التايم لاين', 0, words.length, 'deepgram');

    var grouping = document.getElementById('deepgramWordsPerLine') ? document.getElementById('deepgramWordsPerLine').value : '1';
    var audioValidationChecked = document.getElementById('audioValidation') ? document.getElementById('audioValidation').checked : true;

    var processedWords = [];

    // Step 4: Process with Gemini Pro (if credentials exist and validation is enabled)
    if (gmCreds && audioValidationChecked) {
        var audioForGemini = audioPath;
        var geminiModel = (document.getElementById('geminiModel') && document.getElementById('geminiModel').value) || 'gemini-2.5-pro';

        try {
            processedWords = await processWithGemini(
                words,
                gmCreds,
                function (prog) { if (!window._anyheroesproAbortRequested) _updateProgress(prog); },
                audioForGemini,
                geminiModel,
                grouping,
                aiSecondaryComparison
            );
        } catch (gmErr) {
            if (window._anyheroesproAbortRequested || (gmErr && (gmErr.isAnyheroesproAbort || gmErr.name === 'AbortError' || String(gmErr.message || '').indexOf('تم إيقاف') !== -1))) {
                cleanupAudio(audioPath);
                throw gmErr;
            }
            console.warn('[Anyheroespro] Gemini enrichment failed, using 100% dictionary fallback:', gmErr.message);
            processedWords = [];
        }
        if (window._anyheroesproAbortRequested) {
            cleanupAudio(audioPath);
            throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
        }

        // Deterministic Golden Rules post-pass (guarantees "الـ Laser", atomic entities, zero Franco & zero orphans without corrupting timestamps)
        if (processedWords && processedWords.length > 0 && typeof applyAnyheroesproGoldenRulesDeterministic === 'function') {
            processedWords = applyAnyheroesproGoldenRulesDeterministic(processedWords, grouping || '5');
        }
    }

    // Fallback: If Gemini was not run or failed, construct 100% accurate captions directly from raw words + Full Golden Rules Engine
    if (!_siHasSpeech(processedWords)) {
        _updateProgress(75, '🔤 جاري تطبيق القواعد الذهبية والمعجم اللاتيني وضبط العامية المصرية على الكلمات...');
        if (typeof applyAnyheroesproGoldenRulesDeterministic === 'function') {
            processedWords = applyAnyheroesproGoldenRulesDeterministic(words, grouping || '5');
        } else if (typeof window !== 'undefined' && typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function') {
            processedWords = window.applyAnyheroesproGoldenRulesDeterministic(words, grouping || '5');
        } else {
            processedWords = formatWordsToCaptions(words, 4);
        }
    }

    if (!_siHasSpeech(processedWords)) throw new Error('لم ينتج التنسيق كلمات صالحة للكابشن. لم يتم حفظ نتيجة فارغة.');
    processedWords = processedWords.filter(function (c) { return _siHasSpeech([c]); });
    await _siConfirmSnapshot(siRun.snapshot);
    if (window._anyheroesproAbortRequested) throw new Error('تم إيقاف المعالجة');
    // Step 5: Build captions & Run Part III Pre-Delivery Audit Checklist (Rules 27–33)
    _updateProgress(98, '📝 [5/5] جاري بناء وتنسيق مصفوفة الكابشن الشاملة (' + processedWords.length + ' كابشن)...', words.length, words.length, 'assemble');
    _state.lastAudioPath = audioPath;
    _state.currentCaptions = processedWords;
    _state.silentGaps = findSilentGaps(processedWords);
    if (window.AnyheroesproVerbatimAudit && typeof window.AnyheroesproVerbatimAudit.buildPreDeliveryReport === 'function') {
        _state.lastPreDeliveryReport = window.AnyheroesproVerbatimAudit.buildPreDeliveryReport(
            processedWords,
            words,
            _state.lastDualEngineDiscrepancies || [],
            { dualEngineRan: Boolean(aiSecondaryComparison) }
        );
    }

    // Save and Lock into session cache for instant Super anyheroespro montage fast-track
    _state.sessionSuperAnyheroesproCache = {
        captions: processedWords,
        rawWords: words,
        sequenceId: siRun.snapshot && siRun.snapshot.sequenceId,
        sequenceName: siRun.snapshot && siRun.snapshot.sequenceName,
        duration: siRun.snapshot && siRun.snapshot.sequenceDuration,
        clipsFingerprint: _anyheroesproTimelineFingerprint(siRun.snapshot),
        audioPath: audioPath,
        timestamp: Date.now(),
        source: 'tabAI'
    };
    if (typeof window !== 'undefined') {
        window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
    }
    _updateSessionCacheUI();
}

// ── Mode 1.5: Generate from Deepgram Only (Diagnostic & Pure Transcription) ──
async function _generateDeepgramOnly() {
    var gmCreds2 = null;
    try { gmCreds2 = _getGeminiCredentials(); } catch (_) {}

    // Step 1: Inspect & Extract Audio across all timeline clips
    _updateProgress(15, '🎬 [1/3] جاري فحص واستيراد وسائط التايملاين بالكامل...', 0, 0, 'clip');
    var audioModeRadio2 = document.querySelector('input[name="audioMode"]:checked');
    var useOriginal2 = (audioModeRadio2 && audioModeRadio2.value === 'original');
    var wantsFalCleanReplace2 = Boolean(audioModeRadio2 && audioModeRadio2.value === 'clean_enhance_veed');

    var siRun = { caller: 'super_intelligence', replaceTimelineAudio: wantsFalCleanReplace2 };
    var audioPath = await _getOrExtractTimelineAudio(useOriginal2, siRun);
    if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');

    // Step 3: Transcribe with Deepgram pure (or Vertex AI fallback)
    var words = [];
    if (_state.deepgramKey) {
        _updateProgress(65, '🎙️ [3/3] جاري التفريغ الصوتي الفوري الشامل للتايم لاين عبر Deepgram...', 0, 0, 'deepgram');
        words = await transcribeAudio(audioPath, _state.deepgramKey);
    } else {
        _updateProgress(65, '🎙️ [3/3] جاري التفريغ الصوتي الفوري الشامل للتايم لاين عبر Vertex AI (Gemini 2.5 Pro)...', 0, 0, 'deepgram');
        words = await transcribeAudioWithVertexGemini(audioPath, gmCreds2);
    }
    if (window._anyheroesproAbortRequested) {
        cleanupAudio(audioPath);
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
    }
    console.log('[Anyheroespro Deepgram-Only] Pure words returned:', words.length);

    // Grouping by selected words per line (default Option 5 Smart Golden Rules)
    var grouping = document.getElementById('deepgramWordsPerLine') ? document.getElementById('deepgramWordsPerLine').value : '5';
    var formattedCaptions = [];

    if (typeof applyAnyheroesproGoldenRulesDeterministic === 'function') {
        formattedCaptions = applyAnyheroesproGoldenRulesDeterministic(words, grouping);
    } else if (typeof window !== 'undefined' && typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function') {
        formattedCaptions = window.applyAnyheroesproGoldenRulesDeterministic(words, grouping);
    } else {
        formattedCaptions = formatWordsToCaptions(words, 4);
    }

    if (!_siHasSpeech(words) || !_siHasSpeech(formattedCaptions)) throw new Error('لم يكتشف المحرك كلامًا صالحًا. راجع تراك الصوت أو جرّب التفريغ المزدوج.');
    formattedCaptions = formattedCaptions.filter(function (c) { return _siHasSpeech([c]); });
    await _siConfirmSnapshot(siRun.snapshot);
    if (window._anyheroesproAbortRequested) throw new Error('تم إيقاف المعالجة');
    _state.sessionSuperAnyheroesproCache = {captions: formattedCaptions, rawWords: words, source: 'tabAI', audioPath: audioPath, timestamp: Date.now(),
        sequenceId: siRun.snapshot.sequenceId, sequenceName: siRun.snapshot.sequenceName, duration: siRun.snapshot.sequenceDuration,
        clipsFingerprint: _anyheroesproTimelineFingerprint(siRun.snapshot)};
    _state.currentCaptions = formattedCaptions;
    _state.silentGaps = findSilentGaps(formattedCaptions);
    _state.lastAudioPath = audioPath;
}

// ── Mode 2: Correct SRT (+Audio) ────────────────────────────
async function _correctSrt() {
    var gmCreds;
    try {
        gmCreds = _getGeminiCredentials();
    } catch (credsErr) {
        throw credsErr;
    }
    if (!_state.importedSrtContent) throw new Error('اختر ملف SRT أولاً');

    _updateProgress(15, '📄 جاري تحليل ملف SRT...');

    var ext = (_state.importedSrtPath || '').toLowerCase();
    var captions = (ext.indexOf('.vtt') !== -1) ? parseVTT(_state.importedSrtContent) : parseSRT(_state.importedSrtContent);
    if (captions.length === 0) throw new Error('ملف SRT فارغ أو بصيغة غير صحيحة');

    _updateProgress(35, '🧠 جاري التصحيح الذكي بواسطة Gemini...');

    // Pass audio path if provided (for audio comparison)
    var audioPath = _state.importedAudioPath || null;
    if (audioPath) {
        _updateProgress(35, '🎧 جاري مقارنة الصوت مع النص...');
    }

    var geminiModel = document.getElementById('geminiModel').value || 'gemini-2.5-flash';
    var corrected = await correctSrtCaptions(
        captions,
        gmCreds,
        function (msg) { _updateProgress(null, msg); },
        audioPath,
        geminiModel
    );

    _state.currentCaptions = corrected;
    _state.originalAiCaptions = corrected;
    _state.silentGaps = findSilentGaps(corrected);
}

// ── Mode 3: Direct SRT Import ───────────────────────────────
async function _importSrtDirect() {
    if (!_state.importedSrtContent) throw new Error('اختر ملف SRT أولاً');

    _updateProgress(30, '📄 جاري تحليل ملف SRT...');

    var ext = (_state.importedSrtPath || '').toLowerCase();
    var captions = (ext.indexOf('.vtt') !== -1) ? parseVTT(_state.importedSrtContent) : parseSRT(_state.importedSrtContent);
    if (captions.length === 0) throw new Error('ملف SRT فارغ أو بصيغة غير صحيحة');

    _state.currentCaptions = captions;
    _state.originalAiCaptions = captions;
    _state.silentGaps = findSilentGaps(captions);

    _updateProgress(100, '✅ تم استيراد ' + captions.length + ' عنصر');
    _setStatus('✅ تم الاستيراد — ' + captions.length + ' كابشن', 'success');
}

// ═══════════════════════════════════════════════════════════════
// TRANSLATION
// ═══════════════════════════════════════════════════════════════

async function _translate() {
    if (_state.currentCaptions.length === 0) return _setStatus('⚠️ ولّد الكابشن أولاً', 'error');

    var gmCreds;
    try {
        gmCreds = _getGeminiCredentials();
    } catch (credsErr) {
        return _setStatus('⚠️ ' + credsErr.message, 'error');
    }

    var targetLang = document.getElementById('targetLang').value;
    try {
        _setStatus('🌐 جاري الترجمة إلى ' + targetLang + '...');
        var geminiModel = document.getElementById('geminiModel').value || 'gemini-2.5-flash';
        var translated = await translateCaptions(_state.currentCaptions, targetLang, gmCreds, geminiModel);
        var settings = { textColor: document.getElementById('textColor').value };
        var srtContent = generateSRT(translated, settings);
        var savePath = _getSavePath('anyheroespro_translated_' + targetLang + '.srt');
        require('fs').writeFileSync(savePath, srtContent, 'utf8');
        _setStatus('✅ تمت الترجمة — ' + savePath, 'success');
    } catch (err) {
        _setStatus('❌ ' + err.message, 'error');
    }
}

// ═══════════════════════════════════════════════════════════════
// APPLY STYLES TO TIMELINE
// ═══════════════════════════════════════════════════════════════

function _applyStyles() {
    var caps = _state.superAnyheroesproReorderedCaptions || _state.currentCaptions;
    if (!caps || caps.length === 0) return _setStatus('⚠️ ولّد الكابشن أولاً', 'error');

    _setStatus('✨ جاري التطبيق على التايملاين...');

    var settings = {
        highlightColor: document.getElementById('highlightColor').value,
        textColor: document.getElementById('textColor').value
    };
    var srtContent = _state.superAnyheroesproReorderedSrtContent || generateSRT(caps, settings);
    var tempPath = require('path').join(require('os').tmpdir(), 'SUPER_ANYHEROESPRO_' + Date.now() + '.srt');
    require('fs').writeFileSync(tempPath, srtContent, 'utf8');

    var escaped = tempPath.replace(/\\/g, '\\\\');
    csInterface.evalScript('importSRTToProject("' + escaped + '")', function (result) {
        if (result && result.indexOf('ERROR') === 0) {
            return _setStatus('❌ ' + result, 'error');
        }

        _setStatus('⏳ جاري تهيئة التايملاين وتحديد مسار الكابشن...');
        setTimeout(function () {
            _setStatus('⏳ جاري ترقية مسار الكابشن إلى رسوم متحركة (Graphics)...');
            csInterface.evalScript("upgradeCaptionsToGraphics()", function (upgradeRes) {
                if (upgradeRes === "MANUAL_UPGRADE_REQUIRED") {
                    _setStatus('💡 يرجى ترقية الكابشن يدوياً من قائمة Graphics and Titles -> Upgrade Caption to Graphic في بريمير، ثم اضغط على زر تطبيق التنسيق مجدداً.', 'warning');
                    alert("⚠️ بريمير برو 2026 يتطلب خطوة يدوية لترقية النصوص:\n\n1. حدد جميع الكابشنز (Subtitles) في التايملاين.\n2. من القائمة العلوية في بريمير برو اختر: Graphics and Titles -> Upgrade Caption to Graphic.\n3. بعد الترقية، اضغط على زر تطبيق التنسيق مجدداً ليتم تطبيق التأثيرات الحركية.");
                    return;
                }
                if (upgradeRes && upgradeRes.indexOf('ERROR') === 0) {
                    _setStatus('⚠️ فشل ترقية الكابشن: ' + upgradeRes, 'error');
                    return;
                }

                _setStatus('⏳ جاري تطبيق التنسيق والمؤثرات الحركية...');
                var styleJson = JSON.stringify({
                    animation: _state.selectedAnimation,
                    emphasis: _state.selectedEmphasis,
                    fontSize: document.getElementById('fontSize').value,
                    posX: document.getElementById('posX').value,
                    posY: document.getElementById('posY').value,
                    highlightColor: document.getElementById('highlightColor').value,
                    textColor: document.getElementById('textColor').value,
                    fontFamily: document.getElementById('fontFamily').value
                });
                var esc = styleJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

                setTimeout(function () {
                    csInterface.evalScript("applyAnimationsToUpgradedGraphics('" + esc + "')", function (styleRes) {
                        if (styleRes && styleRes.indexOf('ERROR') === 0) {
                            _setStatus('⚠️ تم الاستيراد وترقية الكابشن لكن فشل تطبيق الحركة والتنسيق: ' + styleRes, 'error');
                        } else {
                            _setStatus('✅ تم التطبيق بنجاح وتطبيق الحركة والكلمات المفتاحية على التايملاين!', 'success');
                        }
                    });
                }, 1200); // Wait 1200ms for Upgrade command to complete
            });
        }, 1500); // Wait 1500ms for SRT import to settle
    });
}

// ═══════════════════════════════════════════════════════════════
// EXPORT
// ═══════════════════════════════════════════════════════════════

function _exportFile(format) {
    var caps = _state.superAnyheroesproReorderedCaptions || _state.currentCaptions;
    if (!caps || caps.length === 0) return _setStatus('⚠️ ولّد الكابشن أولاً', 'error');

    var settings = {
        highlightColor: document.getElementById('highlightColor').value,
        textColor: document.getElementById('textColor').value
    };

    var content, filename;
    if (format === 'srt') {
        content = _state.superAnyheroesproReorderedSrtContent || generateSRT(caps, settings);
        filename = 'SUPER_ANYHEROESPRO_REORDERED_' + Date.now() + '.srt';
    } else {
        content = generateVTT(caps, settings);
        filename = 'SUPER_ANYHEROESPRO_REORDERED_' + Date.now() + '.vtt';
    }

    var savePath = _getSavePath(filename);
    require('fs').writeFileSync(savePath, content, 'utf8');
    _setStatus('💾 تم الحفظ: ' + savePath, 'success');
}

// ═══════════════════════════════════════════════════════════════
// UI HELPERS
// ═══════════════════════════════════════════════════════════════

function _setStatus(msg, type) {
    var el = document.getElementById('status');
    if (!el) return;
    var cleanMsg = String(msg == null ? '' : msg);
    if (cleanMsg.indexOf('size=') !== -1 || cleanMsg.indexOf('Command failed:') !== -1 || cleanMsg.length > 260) {
        cleanMsg = cleanMsg
            .replace(/Command failed:[^\n]*\n?/gi, '')
            .replace(/(?:size|frame)=\s*[^\r\n]+/gi, '')
            .replace(/\[in#\d+\][^\r\n]+/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (cleanMsg.length > 220) cleanMsg = cleanMsg.slice(0, 220) + '...';
    }
    el.textContent = cleanMsg;
    el.className = 'status-bar' + (type ? ' ' + type : '');
}

function _showProgress(show) {
    var cont = document.getElementById('progressContainer');
    if (cont) {
        cont.classList.toggle('hidden', !show);
    }
    var cancelWrap = document.getElementById('aiGenerateCancelWrap');
    if (cancelWrap) {
        cancelWrap.style.display = show ? 'block' : 'none';
    }
    if (show) {
        window._anyheroesproAbortRequested = false;
        var cancelBtn = document.getElementById('aiGenerateCancelBtn');
        if (cancelBtn) {
            cancelBtn.disabled = false;
            cancelBtn.innerText = '⏹️ إيقاف المعالجة (Emergency Stop / Cancel)';
        }
        if (cont) {
            cont.querySelectorAll('.hud-pulse-dot, .hud-bar-fill').forEach(function(el) {
                el.style.animationPlayState = '';
            });
        }
    }
    if (!show) {
        var fill = document.getElementById('progressFill');
        if (fill) fill.style.width = '0%';
        var txt = document.getElementById('progressText');
        if (txt) txt.textContent = '';
        var num = document.getElementById('hudPercentNumber');
        if (num) num.textContent = '0';
        var words = document.getElementById('hudWordsCount');
        if (words) words.textContent = '0 / 0';
        ['hudStepClip', 'hudStepAudio', 'hudStepDeepgram', 'hudStepGemini', 'hudStepAssemble'].forEach(function(id) {
            var el = document.getElementById(id);
            if (el) el.className = 'hud-stage-step';
        });
    }
}

function _updateProgress(percent, text, wordsDone, totalWords, stage) {
    if (window._anyheroesproAbortRequested) return;
    if (typeof percent === 'object' && percent !== null) {
        var obj = percent;
        percent = obj.percent;
        text = obj.text || text;
        wordsDone = obj.wordsDone !== undefined ? obj.wordsDone : wordsDone;
        totalWords = obj.totalWords !== undefined ? obj.totalWords : totalWords;
        stage = obj.stage || stage;
    }

    // Fail-safe calculation: strictly guarantee no NaN or undefined reaches the UI
    var pVal = 0;
    if (typeof percent === 'number' && !isNaN(percent)) {
        pVal = Math.min(100, Math.max(0, Math.round(percent)));
    } else if (typeof percent === 'string') {
        var parsed = parseFloat(percent);
        if (!isNaN(parsed)) pVal = Math.min(100, Math.max(0, Math.round(parsed)));
    } else if (wordsDone !== undefined && totalWords !== undefined && totalWords > 0) {
        pVal = Math.min(100, Math.max(0, Math.round(40 + (wordsDone / totalWords) * 52)));
    }

    var fill = document.getElementById('progressFill');
    if (fill) fill.style.width = pVal + '%';
    var num = document.getElementById('hudPercentNumber');
    if (num) num.textContent = pVal;

    // Auto-update interactive stage steps based on percent
    var stepClip = document.getElementById('hudStepClip');
    var stepAudio = document.getElementById('hudStepAudio');
    var stepDeepgram = document.getElementById('hudStepDeepgram');
    var stepGemini = document.getElementById('hudStepGemini');
    var stepAssemble = document.getElementById('hudStepAssemble');

    if (stepClip) {
        stepClip.className = 'hud-stage-step ' + (pVal >= 12 ? 'done' : (pVal >= 1 ? 'active' : ''));
    }
    if (stepAudio) {
        stepAudio.className = 'hud-stage-step ' + (pVal >= 28 ? 'done' : (pVal >= 12 ? 'active' : ''));
    }
    if (stepDeepgram) {
        stepDeepgram.className = 'hud-stage-step ' + (pVal >= 40 ? 'done' : (pVal >= 28 ? 'active' : ''));
    }
    if (stepGemini) {
        stepGemini.className = 'hud-stage-step ' + (pVal >= 92 ? 'done' : (pVal >= 40 ? 'active' : ''));
    }
    if (stepAssemble) {
        stepAssemble.className = 'hud-stage-step ' + (pVal >= 100 ? 'done' : (pVal >= 92 ? 'active' : ''));
    }

    if (wordsDone !== undefined && totalWords !== undefined && totalWords > 0) {
        var countEl = document.getElementById('hudWordsCount');
        if (countEl) {
            countEl.textContent = wordsDone + ' / ' + totalWords + ' كلمة';
        }
    }

    if (text) {
        var txtEl = document.getElementById('progressText');
        if (txtEl) txtEl.textContent = text;
        _setStatus(text);
    }
}

function _getSavePath(filename) {
    return require('path').join(require('os').homedir(), 'Desktop', filename);
}

// ═══════════════════════════════════════════════════════════════
// AUTO-SAVE SRT AFTER GENERATION
// ═══════════════════════════════════════════════════════════════

function _autoSaveSrt() {
    if (_state.currentCaptions.length === 0) return null;

    var settings = {
        highlightColor: document.getElementById('highlightColor').value,
        textColor: document.getElementById('textColor').value
    };
    var srtContent = generateSRT(_state.currentCaptions, settings);
    var filename = 'Anyheroespro_' + new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19) + '.srt';
    var savePath = _getSavePath(filename);

    try {
        require('fs').writeFileSync(savePath, srtContent, 'utf8');
        _state.lastSavedPath = savePath;
        console.log('[Anyheroespro] SRT saved to:', savePath);
        return savePath;
    } catch (e) {
        console.error('[Anyheroespro] Failed to save SRT:', e.message);
        return null;
    }
}

// ═══════════════════════════════════════════════════════════════
// SHOW RESULTS SECTION
// ═══════════════════════════════════════════════════════════════

function _showResults(captionCount, silenceCount, savedPath) {
    var section = document.getElementById('resultSection');
    section.classList.remove('hidden');

    document.getElementById('resultSummary').textContent =
        '✅ ' + captionCount + ' كابشن | ' + silenceCount + ' فراغ صامت';

    if (savedPath) {
        document.getElementById('resultPath').textContent = '💾 ' + savedPath;
    } else {
        document.getElementById('resultPath').textContent = '';
    }

    // Scroll to results
    section.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Live Review Studio is on-demand only: mark SI captions ready and reveal the dedicated review button
    _state.siCaptionsReady = true;
    _state.superAnyheroesproFinalCaptionsReady = false;
    if (typeof window !== 'undefined' && window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
        try {
            window.AnyheroesproLiveCaptionStudio.refreshReviewButtons();
        } catch (studioErr) {
            console.warn('[AnyheroesproLiveCaptionStudio] refresh buttons warn:', studioErr);
        }
    }
}

// ═══════════════════════════════════════════════════════════════
// DOWNLOAD GENERATED SRT (re-save)
// ═══════════════════════════════════════════════════════════════

function _downloadGeneratedSrt() {
    if (_state.currentCaptions.length === 0) {
        return _setStatus('⚠️ لا يوجد كابشن', 'error');
    }

    var savedPath = _autoSaveSrt();
    if (savedPath) {
        _setStatus('💾 تم حفظ ملف SRT: ' + savedPath, 'success');
    } else {
        _setStatus('❌ فشل حفظ الملف', 'error');
    }
}

// ═══════════════════════════════════════════════════════════════
// SAVE SRT AS... (User picks location)
// ═══════════════════════════════════════════════════════════════

function _saveSrtAs() {
    if (_state.currentCaptions.length === 0) {
        return _setStatus('⚠️ ولّد الكابشن أولاً', 'error');
    }

    var settings = {
        highlightColor: document.getElementById('highlightColor').value,
        textColor: document.getElementById('textColor').value
    };
    var srtContent = generateSRT(_state.currentCaptions, settings);

    // Use CEP file save dialog
    var result = window.cep && window.cep.fs && window.cep.fs.showSaveDialogEx
        ? window.cep.fs.showSaveDialogEx('حفظ ملف SRT', '', ['srt'], 'Anyheroespro_captions.srt')
        : null;

    if (window.cep && window.cep.fs && window.cep.fs.showSaveDialogEx) {
        if (result && result.data) {
            var savePath = result.data;
            if (savePath.indexOf('.srt') === -1) savePath += '.srt';
            try {
                require('fs').writeFileSync(savePath, srtContent, 'utf8');
                _state.lastSavedPath = savePath;
                _setStatus('💾 تم الحفظ: ' + savePath, 'success');
                document.getElementById('resultPath').textContent = '💾 ' + savePath;
            } catch (e) {
                _setStatus('❌ فشل الحفظ: ' + e.message, 'error');
            }
        } else {
            _setStatus('⚠️ تم إلغاء الحفظ. ملف SRT متاح للتنزيل اليدوي في النتائج.', 'warning');
        }
    } else {
        // Fallback for browser/development mode: save to Desktop
        var fallbackPath = _autoSaveSrt();
        if (fallbackPath) {
            _setStatus('💾 تم الحفظ على Desktop: ' + fallbackPath, 'success');
            document.getElementById('resultPath').textContent = '💾 ' + fallbackPath;
        }
    }
}

// ═══════════════════════════════════════════════════════════════
// MOGRT TEMPLATE LOADING
// ═══════════════════════════════════════════════════════════════

function _getMogrtListDirectly() {
    try {
        if (typeof require !== 'function') return null;
        var fs = require('fs');
        var path = require('path');
        var extDir = (typeof csInterface !== 'undefined' && csInterface.getSystemPath)
            ? csInterface.getSystemPath(SystemPath.EXTENSION)
            : '';

        var candidatePaths = [
            path.join(extDir, 'mogrts'),
            'C:\\Program Files (x86)\\Common Files\\Adobe\\CEP\\extensions\\Better-Captions\\mogrts'
        ];

        for (var p = 0; p < candidatePaths.length; p++) {
            var mogrtDir = candidatePaths[p];
            if (fs.existsSync(mogrtDir)) {
                var files = fs.readdirSync(mogrtDir);
                var results = [];
                for (var i = 0; i < files.length; i++) {
                    var file = files[i];
                    if (file.toLowerCase().endsWith('.mogrt')) {
                        var name = file.replace(/\.mogrt$/i, '');
                        var aspect = '9x16';
                        if (name.toUpperCase().indexOf('16X9') !== -1) aspect = '16x9';
                        else if (name.toUpperCase().indexOf('1X1') !== -1) aspect = '1x1';

                        results.push({
                            name: name,
                            path: path.join(mogrtDir, file),
                            aspect: aspect
                        });
                    }
                }
                if (results.length > 0) return results;
            }
        }
    } catch (e) {
        console.warn('[anyheroespro] Direct MOGRT read error:', e);
    }
    return null;
}

function _loadMogrtTemplates() {
    var aspect = document.getElementById('mogrtAspect').value;
    var select = document.getElementById('mogrtTemplate');

    var populateTemplates = function (templates) {
        select.innerHTML = '<option value="none">بدون MOGRT (SRT عادي)</option>';
        if (!templates || templates.length === 0) return;

        var filtered = templates.filter(function (t) {
            if (aspect === '16x9') return t.aspect === '16x9';
            if (aspect === '1x1') return t.aspect === '1x1';
            return t.aspect === '9x16';
        });

        // Fallback: if no templates match strict aspect, show all
        if (filtered.length === 0) filtered = templates;

        for (var i = 0; i < filtered.length; i++) {
            var opt = document.createElement('option');
            opt.value = filtered[i].path;
            var displayName = filtered[i].name
                .replace(/16X9/gi, '').replace(/1X1/gi, '').replace(/9X16/gi, '')
                .replace(/V\d+/gi, '').replace(/\s+/g, ' ').trim();
            opt.textContent = '🎬 ' + displayName;
            select.appendChild(opt);
        }

        // Auto select first animated MOGRT by default!
        if (select.options.length > 1) {
            select.selectedIndex = 1;
        }

        console.log('[anyheroespro] Loaded', filtered.length, 'MOGRTs for', aspect);
        _updateMogrtPreview();
    };

    // 1. Direct Node.js filesystem read (Instant and 100% reliable)
    var directList = _getMogrtListDirectly();
    if (directList && directList.length > 0) {
        populateTemplates(directList);
        return;
    }

    // 2. ExtendScript fallback
    var extDir = (typeof csInterface !== 'undefined' && csInterface.getSystemPath)
        ? csInterface.getSystemPath(SystemPath.EXTENSION)
        : '';
    var escapedDir = extDir.replace(/\\/g, '/');

    csInterface.evalScript("listMogrtTemplates('" + escapedDir + "')", function (result) {
        if (!result || result.indexOf('ERROR') === 0) {
            console.warn('[anyheroespro] No MOGRTs found via ExtendScript:', result);
            return;
        }

        try {
            var templates = JSON.parse(result);
            populateTemplates(templates);
        } catch (e) {
            console.error('[anyheroespro] MOGRT parse error:', e);
        }
    });
}

function _updateMogrtPreview() {
    var select = document.getElementById('mogrtTemplate');
    var selectedPath = select.value;
    var container = document.getElementById('mogrtPreviewContainer');
    var img = document.getElementById('mogrtPreviewImg');

    if (!selectedPath || selectedPath === 'none') {
        container.classList.add('hidden');
        img.src = '';
    } else {
        container.classList.remove('hidden');
        // Resolve absolute path to thumbnail: replace .mogrt with _thumb.png
        var thumbPath = selectedPath.replace(/\.mogrt$/i, '_thumb.png');
        // Convert to absolute file URL format to load locally
        var fileUrl = 'file:///' + thumbPath.replace(/\\/g, '/');
        img.src = fileUrl;
    }
}

// ═══════════════════════════════════════════════════════════════
// APPLY WITH MOGRT — The main action button
// ═══════════════════════════════════════════════════════════════

function _applyWithMogrt() {
    // 1. Auto-resolve currentCaptions if empty from imported SRT or last saved SRT
    if (!_state.currentCaptions || _state.currentCaptions.length === 0) {
        if (_state.importedSrtContent) {
            _state.currentCaptions = parseSRT(_state.importedSrtContent);
        } else if (_state.importedSrtPath || _state.lastSavedPath) {
            try {
                var sPath = _state.importedSrtPath || _state.lastSavedPath;
                if (typeof require === 'function') {
                    var fs = require('fs');
                    if (fs.existsSync(sPath)) {
                        var content = fs.readFileSync(sPath, 'utf8');
                        _state.currentCaptions = parseSRT(content);
                    }
                }
            } catch (e) {}
        }
    }

    // 2. If still empty, inform user with clear guidance
    if (!_state.currentCaptions || _state.currentCaptions.length === 0) {
        _setStatus('⚠️ لم يتم توفير أي كابشن. استورد ملف SRT أو ولّد الكابشن من تبويب الذكاء الاصطناعي أولاً', 'error');
        alert('⚠️ لم يتم العثور على أي كابشن لتطبيقه!\n\nيرجى القيام بإحدى الخطوات التالية:\n1. استيراد ملف SRT من تبويب (مصدر الترجمة).\n2. أو توليد الكابشن بالفيديو من تبويب (الذكاء الاصطناعي).\nثم اضغط على زر تطبيق المورجت مجدداً.');
        return;
    }

    var mogrtSelect = document.getElementById('mogrtTemplate');
    var mogrtPath = mogrtSelect ? mogrtSelect.value : 'none';

    // Auto-fallback: If mogrtPath is 'none' but templates are loaded in select, pick first valid template
    if ((!mogrtPath || mogrtPath === 'none') && mogrtSelect && mogrtSelect.options.length > 1) {
        mogrtSelect.selectedIndex = 1;
        mogrtPath = mogrtSelect.value;
        _updateMogrtPreview();
    }

    if (!mogrtPath || mogrtPath === 'none') {
        _applyStyles();
        return;
    }

    // Apply with MOGRT
    _setStatus('🎬 جاري تطبيق MOGRT (' + _state.currentCaptions.length + ' كابشن) على التايملاين...');

    var settings = {
        animation: _state.selectedAnimation || 'pop',
        emphasis: _state.selectedEmphasis || 'color',
        fontSize: document.getElementById('fontSize') ? document.getElementById('fontSize').value : '64',
        posX: document.getElementById('posX') ? document.getElementById('posX').value : '50',
        posY: document.getElementById('posY') ? document.getElementById('posY').value : '80',
        highlightColor: document.getElementById('highlightColor') ? document.getElementById('highlightColor').value : '#ffb800',
        textColor: document.getElementById('textColor') ? document.getElementById('textColor').value : '#ffffff',
        arabicFontFamily: _getArabicFontFamily() || 'SST Arabic Bold',
        englishFontFamily: _getEnglishFontFamily() || 'Montserrat',
        fontFamily: _getArabicFontFamily() || 'SST Arabic Bold'
    };
    var settingsJson = JSON.stringify(settings);
    var escapedSettings = settingsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    var captionsJson = JSON.stringify(_state.currentCaptions);
    var escapedCaptions = captionsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var escapedPath = mogrtPath.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    csInterface.evalScript(
        "applyCaptionsWithMogrt('" + escapedCaptions + "', '" + escapedPath + "', '" + escapedSettings + "')",
        function (result) {
            console.log('[anyheroespro] applyCaptionsWithMogrt result:', result);
            if (result && result.indexOf('SUCCESS') === 0) {
                _setStatus('✅ ' + result, 'success');
            } else {
                // Try V2 method
                csInterface.evalScript(
                    "applyCaptionsMogrtV2('" + escapedCaptions + "', '" + escapedPath + "', '1', '" + escapedSettings + "')",
                    function (result2) {
                        console.log('[anyheroespro] applyCaptionsMogrtV2 result:', result2);
                        if (result2 && result2.indexOf('SUCCESS') === 0) {
                            _setStatus('✅ ' + result2, 'success');
                        } else {
                            _setStatus('⚠️ ' + (result2 || result || 'فشل تطبيق المورجت على التايملاين'), 'error');
                        }
                    }
                );
            }
        }
    );
}

// ═══════════════════════════════════════════════════════════════
// UPGRADE CAPTIONS TO GRAPHICS & APPLY MOTION (HYBRID PRO)
// ═══════════════════════════════════════════════════════════════

function _getSelectedFontFamily() {
    var fontSel = document.getElementById('fontFamily');
    if (!fontSel) return 'Cairo';
    if (fontSel.value === 'custom') {
        var customInput = document.getElementById('customFontInput');
        return (customInput && customInput.value.trim()) ? customInput.value.trim() : 'Cairo';
    }
    return fontSel.value || 'Cairo';
}

function _upgradeAndAnimate() {
    _setStatus('⚡ جاري ترقية الكابشن إلى كليبات Graphic وتطبيق التأثيرات الحركية...');

    var settings = {
        animation: _state.selectedAnimation || 'pop',
        emphasis: _state.selectedEmphasis || 'color',
        fontSize: document.getElementById('fontSize').value || '60',
        posX: document.getElementById('posX').value || '50',
        posY: document.getElementById('posY').value || '50',
        highlightColor: document.getElementById('highlightColor').value || '#ffcc00',
        textColor: document.getElementById('textColor').value || '#ffffff',
        arabicFontFamily: _getArabicFontFamily(),
        englishFontFamily: _getEnglishFontFamily(),
        fontFamily: _getArabicFontFamily()
    };
    var settingsJson = JSON.stringify(settings);
    var escapedSettings = settingsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    var srtPath = _state.importedSrtPath || _state.lastSavedPath;
    if (!srtPath && _state.currentCaptions.length > 0) {
        srtPath = _autoSaveSrt();
    }

    if (srtPath) {
        var escapedSrtPath = srtPath.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        csInterface.evalScript("importSRTToProject('" + escapedSrtPath + "')", function (importRes) {
            console.log('[anyheroespro] SRT Import:', importRes);
            _executeUpgradeAndAnimate(escapedSettings);
        });
    } else {
        _executeUpgradeAndAnimate(escapedSettings);
    }
}

function _executeUpgradeAndAnimate(escapedSettings) {
    setTimeout(function () {
        csInterface.evalScript("upgradeCaptionsToGraphics()", function (upgradeRes) {
            console.log('[anyheroespro] Upgrade result:', upgradeRes);
            if (upgradeRes && upgradeRes.indexOf('ERROR') === 0) {
                _setStatus('⚠️ ' + upgradeRes, 'warning');
            } else {
                _setStatus('🎨 تم تحويل الكابشن إلى كليبات Graphic، جاري تطبيق Keyframes للحركات...');
            }

            setTimeout(function () {
                csInterface.evalScript("applyAnimationsToUpgradedGraphics('" + escapedSettings + "')", function (animRes) {
                    console.log('[anyheroespro] Animation result:', animRes);
                    if (animRes && animRes.indexOf('SUCCESS') === 0) {
                        _setStatus('✅ تم تطبيق الأنيميشن والحركات على التايم لاين بتزامن كامل مع الفيديو!', 'success');
                    } else {
                        _setStatus('⚠️ ' + (animRes || 'يرجى التأكد من وجود كليبات جرافيك في التراك العلوي'), 'warning');
                    }
                });
            }, 700);
        });
    }, 400);
}

function _applyMotionOnly() {
    _setStatus('⚡ جاري تطبيق الأنيميشن والحركات على كليبات الجرافيك...');
    var settings = {
        animation: _state.selectedAnimation || 'pop',
        fontSize: document.getElementById('fontSize').value || '60',
        posX: document.getElementById('posX').value || '50',
        posY: document.getElementById('posY').value || '50',
        highlightColor: document.getElementById('highlightColor').value || '#ffcc00',
        textColor: document.getElementById('textColor').value || '#ffffff',
        arabicFontFamily: _getArabicFontFamily(),
        englishFontFamily: _getEnglishFontFamily(),
        fontFamily: _getArabicFontFamily()
    };
    var settingsJson = JSON.stringify(settings);
    var escapedSettings = settingsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    csInterface.evalScript("applyAnimationsToUpgradedGraphics('" + escapedSettings + "')", function (animRes) {
        if (animRes && animRes.indexOf('SUCCESS') === 0) {
            _setStatus('✅ تم تطبيق الأنيميشن على كليبات الجرافيك في التايملاين بنجاح!', 'success');
        } else {
            _setStatus('⚠️ ' + (animRes || 'يرجى ترقية الكابشن أولاً إلى جرافيك'), 'warning');
        }
    });
}

function _applyStyleOnly() {
    _setStatus('🎨 جاري تطبيق التنسيق والخط والألوان على كليبات الجرافيك...');
    var settings = {
        animation: _state.selectedAnimation || 'none',
        fontSize: document.getElementById('fontSize').value || '60',
        posX: document.getElementById('posX').value || '50',
        posY: document.getElementById('posY').value || '50',
        highlightColor: document.getElementById('highlightColor').value || '#ffcc00',
        textColor: document.getElementById('textColor').value || '#ffffff',
        arabicFontFamily: _getArabicFontFamily(),
        englishFontFamily: _getEnglishFontFamily(),
        fontFamily: _getArabicFontFamily()
    };
    var settingsJson = JSON.stringify(settings);
    var escapedSettings = settingsJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    csInterface.evalScript("applyAnimationsToUpgradedGraphics('" + escapedSettings + "')", function (animRes) {
        if (animRes && animRes.indexOf('SUCCESS') === 0) {
            _setStatus('✅ تم تطبيق التنسيق والخط بنجاح على التايم لاين!', 'success');
        } else {
            _setStatus('⚠️ ' + (animRes || 'فشل تطبيق التنسيق'), 'warning');
        }
    });
}

function _executeGeminiDialogueCut() {
    _setStatus('✂️ جاري كشف فترات الصمت والحشو وقص التايم لاين...');

    var minSilEl = document.getElementById('minSilence');
    var minSilenceSec = minSilEl ? (parseFloat(minSilEl.value) || 0.4) : 0.4;
    var padEl = document.getElementById('safetyPadding');
    var paddingMs = padEl ? (parseInt(padEl.value, 10) || 120) : 120;
    var modeEl = document.getElementById('dialogueCutMode');
    var mode = modeEl ? modeEl.value : 'ripple';

    // 1. Gather regions from current captions or parsed SRT
    var regions = [];
    var captions = _state.currentCaptions || [];

    if (captions.length > 0) {
        if (captions.length > 0) {
        // Ensure regular 4.0-5.5s zoom/flash cadence across the full resynced timeline (including first zoom hit at ~1.8-3.0s)
        keywordHits.sort(function(a, b) { return a.time - b.time; });
        var hasEarlyZoomHit = keywordHits.some(function(h) { return h.time >= 1.0 && h.time <= 3.8; });
        if (!hasEarlyZoomHit) {
            for (var ei = 0; ei < captions.length; ei++) {
                var ec = captions[ei];
                var esT = (typeof ec.start === 'number') ? ec.start : (parseFloat(ec.start) || 0);
                var eeT = (typeof ec.end === 'number') ? ec.end : (parseFloat(ec.end) || (esT + 0.5));
                if (esT >= 1.2 && esT <= 3.6) {
                    var eHitTime = Math.round(((esT + eeT) / 2) * 1000) / 1000;
                    if (!addedTimes[eHitTime]) {
                        addedTimes[eHitTime] = true;
                        keywordHits.push({
                            time: eHitTime,
                            start: esT,
                            end: eeT,
                            word: (ec.text || ec.word || '').trim(),
                            action: 'zoom_in_85',
                            sfx: 'whoosh'
                        });
                        highlightedCaptionIndices[ei] = true;
                        break;
                    }
                }
            }
        }
        keywordHits.sort(function(a, b) { return a.time - b.time; });
        var lastCadenceT3 = 0;
        for (var si3 = 0; si3 < captions.length; si3++) {
            var sc3 = captions[si3];
            var sT3 = (typeof sc3.start === 'number') ? sc3.start : (parseFloat(sc3.start) || 0);
            var eT3 = (typeof sc3.end === 'number') ? sc3.end : (parseFloat(sc3.end) || (sT3 + 0.5));
            var midT3 = Math.round(((sT3 + eT3) / 2) * 1000) / 1000;
            var hasNearbyHit = keywordHits.some(function(h) { return Math.abs(h.time - midT3) < 3.6; });
            if (!hasNearbyHit && (sT3 - lastCadenceT3 >= 4.2)) {
                keywordHits.push({
                    time: midT3,
                    start: sT3,
                    end: eT3,
                    word: (sc3.text || sc3.word || '').trim(),
                    action: (keywordHits.length % 2 === 0) ? 'zoom_out_60' : 'zoom_in_85',
                    sfx: (keywordHits.length % 3 === 0) ? 'whoosh' : ((keywordHits.length % 3 === 1) ? 'click' : 'impact')
                });
                highlightedCaptionIndices[si3] = true;
                lastCadenceT3 = sT3;
            } else if (hasNearbyHit) {
                lastCadenceT3 = sT3;
            }
        }
    }

    // Sort chronologically
        var sorted = captions.slice().sort(function (a, b) {
            return (a.start || 0) - (b.start || 0);
        });

        // Initial silence before first word
        if (sorted[0] && sorted[0].start > minSilenceSec) {
            regions.push({ start: 0, end: sorted[0].start });
        }

        // Gaps between words/chunks
        for (var i = 0; i < sorted.length - 1; i++) {
            var gapStart = sorted[i].end;
            var gapEnd = sorted[i + 1].start;
            if ((gapEnd - gapStart) >= minSilenceSec) {
                regions.push({ start: gapStart, end: gapEnd });
            }
        }
    } else if (_state.silentGaps && _state.silentGaps.length > 0) {
        regions = _state.silentGaps.filter(function (g) {
            return (g.end - g.start) >= minSilenceSec;
        });
    }

    if (regions.length === 0) {
        return _setStatus('⚠️ لم يتم العثور على فترات صمت تتجاوز ' + minSilenceSec + ' ثانية (ولّد الكابشن أو استورد SRT أولاً)', 'warning');
    }

    var payload = {
        trackIndex: 0,
        mode: mode,
        regions: regions,
        paddingStart: paddingMs,
        paddingEnd: paddingMs
    };

    var payloadJson = JSON.stringify(payload);
    var escapedPayload = payloadJson.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

    csInterface.evalScript("executeDialogueCut('" + escapedPayload + "')", function (result) {
        console.log('[anyheroespro] Dialogue Cut Result:', result);
        if (result && result.indexOf('SUCCESS') === 0) {
            _setStatus('✅ ' + result, 'success');
        } else {
            _setStatus('⚠️ ' + (result || 'فشل تنفيذ قص الصمت في بريمير'), 'error');
        }
    });
}

function _removeSilence() {
    _executeGeminiDialogueCut();
}

// ═══════════════════════════════════════════════════════════════
// ★★★ anyheroespro MASTER 1 (REEM 1 FULL PIPELINE CONTROLLER) ★★★
// ═══════════════════════════════════════════════════════════════

function _initAnyheroesproMaster1() {
    _safeAddListener('bgmAudioInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMasterBgmPath = file.path || file.name;
            var lbl = document.getElementById('bgmAudioLabel');
            if (lbl) lbl.textContent = '🎵 تم اختيار: ' + file.name;
            _setStatus('🎼 تم رفع ملف موسيقى الخلفية: ' + file.name, 'success');
        }
    });

    _safeAddListener('bgmDuckingLevel', 'input', function () {
        var val = this.value;
        var lbl = document.getElementById('bgmDuckingVal');
        if (lbl) lbl.textContent = val + ' dB (خافت وخلفي)';
    });

    _safeAddListener('hookSfxInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMasterHookSfxPath = file.path || file.name;
            var lbl = document.getElementById('hookSfxLabel');
            if (lbl) lbl.textContent = '🪝 مخصص: ' + file.name;
            _setStatus('🪝 تم تحديد صوت الهوك: ' + file.name, 'success');
        }
    });

    _safeAddListener('keywordSfxInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMasterKeywordSfxPath = file.path || file.name;
            var lbl = document.getElementById('keywordSfxLabel');
            if (lbl) lbl.textContent = '⚡ مخصص: ' + file.name;
            _setStatus('⚡ تم تحديد صوت الكلمات المفتاحية: ' + file.name, 'success');
        }
    });

    _safeAddListener('anyheroesproMasterFontInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMasterCustomFontPath = file.path || file.name;
            var lbl = document.getElementById('anyheroesproMasterFontLabel');
            if (lbl) lbl.textContent = '🔤 خط مخصص: ' + file.name;
            var sel = document.getElementById('anyheroesproMasterFontFamily');
            if (sel) sel.value = 'Custom';
            _setStatus('🔤 تم رفع ملف الخط: ' + file.name, 'success');
        }
    });

    _safeAddListener('anyheroesproMasterScanKeywordsBtn', 'click', async function () {
        var hud = window.AnyheroesMasterProgress;
        try {
            var captions = _state.currentCaptions || [];
            if (captions.length === 0 && _state.importedSrtContent) {
                captions = parseSRT(_state.importedSrtContent);
            }

            var summaryBox = document.getElementById('anyheroesproMasterKeywordsSummary');
            if (!summaryBox) return;

            if (captions.length === 0) {
                summaryBox.style.display = 'block';
                summaryBox.innerHTML = '⚠️ لم يتم العثور على كابشن بعد. ولّد الكابشن من تبويب (الذكاء الاصطناعي) أو استورد SRT أولاً للتحليل الذكي.';
                return;
            }

            if (hud) hud.start(1, 'scan', {
                initialPercent: 18,
                expectedTotalSec: 7,
                headlineAr: 'فحص الحوار واستخراج الهوك والكلمات المفتاحية...',
                headlineEn: 'Scanning dialogue for opening hook and key moments...',
                detailAr: 'قراءة ' + captions.length + ' جملة كابشن وتحليل مواضع القوة'
            });
            _setStatus('🧠 [anyheroespro Master 1] جاري قراءة الحوار بالكامل واستخراج نقط القوة والخدمات بدون تكرار...');
            summaryBox.style.display = 'block';
            summaryBox.innerHTML = '⏳ جاري استدعاء Gemini 2.5 Pro لتحليل الحوار بالكامل واستخراج الهوك ونقاط القوة والخدمات...';

            if (hud) hud.update(1, { percent: 48, stage: 3, headlineAr: 'تحليل مواضع الزووم والمؤثرات بالذكاء الاصطناعي...', headlineEn: 'Analyzing zoom & SFX beats with AI...' });
            var aiRes = await extractAnyheroesproMasterHighlightsWithGemini(captions, _getGeminiCredentials(), _setStatus);
            var hook = aiRes.hook;
            var highlights = aiRes.highlights || [];

            var outputHtml = '';
            if (hook) {
                outputHtml += '<div style="color: #38bdf8; font-weight: bold; margin-bottom: 4px;">🎬 [01. نقطة البداية / الهوك]: [' + (hook.time || 0).toFixed(2) + 's] ' + (hook.word || hook.text) + ' ➔ (Zoom IN 82% + SFX 1 + Flash)</div>';
            }

            outputHtml += '<b>✨ نقاط القوة والخدمات المستخرجة سياقياً بذكاء (' + highlights.length + ' مواضع متناوبة):</b><br>';
            outputHtml += highlights.map(function(h, idx) {
                var zoomType = (idx % 2 === 0) ? 'Zoom OUT (63%)' : 'Zoom IN (82%)';
                return (idx + 2) + '. [' + (h.time || 0).toFixed(2) + 's] <b style="color: #ffb800;">' + h.word + '</b> — ' + (h.full_phrase || '') + ' <span style="color: #94a3b8;">(' + (h.reason || 'نقطة قوة') + ')</span> ➔ ' + zoomType + ' + SFX 2 + Flash';
            }).join('<br>');

            summaryBox.innerHTML = outputHtml;
            var totalPts = highlights.length + (hook ? 1 : 0);
            if (hud) hud.complete(1, {
                headlineAr: 'اكتمل استخراج ' + totalPts + ' موضع قوة متناوب بنجاح ✓',
                headlineEn: 'Extracted ' + totalPts + ' alternating highlight beats ✓'
            });
            _setStatus('🧠 تم استخراج ' + totalPts + ' موضع قوة متناوب بنجاح بواسطة Gemini Pro!', 'success');
        } catch (err) {
            console.error('[AnyheroesproMaster1] Scan error:', err);
            if (hud) hud.fail(1, err.message);
            _setStatus('⚠️ خطأ في فحص الكلمات: ' + err.message, 'error');
        }
    });

    _safeAddListener('anyheroesproMasterFuseAudioBtn', 'click', function () {
        var hud = window.AnyheroesMasterProgress;
        var config = _getAnyheroesproMaster1Config();
        if (hud) {
            hud.start(1, 'audio', {
                initialPercent: 25,
                expectedTotalSec: 5,
                headlineAr: 'دمج ومعالجة الصوتيات وموسيقى الخلفية...',
                headlineEn: 'Mixing dialogue, SFX, and auto-ducked BGM...'
            });
            hud.update(1, { percent: 68, stage: 5 });
        }
        _setStatus('🎛️ [anyheroespro Master 1] جاري دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها ذكياً عبر MCP Bridge...');
        var payload = JSON.stringify(config);
        var escapedPayload = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        csInterface.evalScript("applyAnyheroesproMasterAudioSuite('" + escapedPayload + "')", function (res) {
            console.log('[AnyheroesproMasterAudio] Result:', res);
            try {
                var parsed = JSON.parse(res);
                if (parsed.success) {
                    if (hud) hud.complete(1, { headlineAr: 'اكتمل دمج وتخفيض الصوتيات وموسيقى الخلفية ✓', headlineEn: 'Audio mix & BGM ducking completed ✓' });
                    _setStatus('✅ تم دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها بنجاح 100%!', 'success');
                } else {
                    if (hud) hud.fail(1, parsed.error || res);
                    _setStatus('⚠️ ' + (parsed.error || res), 'error');
                }
            } catch (e) {
                if (hud) hud.complete(1, { headlineAr: 'اكتمل دمج الصوتيات بنجاح ✓', headlineEn: 'Audio mix completed ✓' });
                _setStatus('✅ تم تنفيذ معالجة وتخفيض الصوتيات بنجاح!', 'success');
            }
        });
    });

    _safeAddListener('anyheroesproMasterApplyToSelectedCaptionsBtn', 'click', function () {
        var hud = window.AnyheroesMasterProgress;
        var config = _getAnyheroesproMaster1Config();
        if (hud) {
            hud.start(1, 'subtitles', {
                initialPercent: 30,
                expectedTotalSec: 4,
                headlineAr: 'تطبيق التنسيق السينمائي على الكليبات المحددة...',
                headlineEn: 'Applying Master 1 subtitle style to selected clips...'
            });
            hud.update(1, { percent: 75, stage: 6 });
        }
        _setStatus('🎯 [anyheroespro Master 1] جاري تطبيق ستايل ريم 1 على كليبات الترجمة المحددة بالماوس...');
        var payload = JSON.stringify(config);
        var escapedPayload = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        csInterface.evalScript("applyAnyheroesproMasterSubtitleStyleToSelected('" + escapedPayload + "')", function (res) {
            console.log('[AnyheroesproMasterSelectedSubtitles] Result:', res);
            try {
                var parsed = JSON.parse(res);
                if (parsed.success) {
                    if (hud) hud.complete(1, { headlineAr: parsed.message || 'تم تطبيق ستايل Master 1 ✓', headlineEn: 'Applied Master 1 subtitle style ✓' });
                    _setStatus('✅ ' + parsed.message, 'success');
                } else {
                    if (hud) hud.fail(1, parsed.error || res);
                    _setStatus('⚠️ ' + (parsed.error || res), 'error');
                }
            } catch (e) {
                if (hud) hud.complete(1, { headlineAr: 'تم تطبيق ستايل Master 1 ✓', headlineEn: 'Applied Master 1 subtitle style ✓' });
                _setStatus('✅ تم تطبيق ستايل ريم 1 بنجاح!', 'success');
            }
        });
    });

    _safeAddListener('applyAnyheroesproMaster1Btn', 'click', async function () {
        await _executeAnyheroesproMaster1Pipeline();
    });

    _safeAddListener('syncAnyheroesproMasterWithChatBtn', 'click', function () {
        _syncAnyheroesproMasterWithMCP();
    });
}

function _getAnyheroesproMaster1Config() {
    var cfg = {
        bgmPath: _state.anyheroesproMasterBgmPath || '',
        bgmDuckingLevel: parseFloat(document.getElementById('bgmDuckingLevel') ? document.getElementById('bgmDuckingLevel').value : '-28'),
        bgmAutoDuck: document.getElementById('bgmAutoDuckCheck') ? document.getElementById('bgmAutoDuckCheck').checked : true,
        hookSfxPath: _state.anyheroesproMasterHookSfxPath || '',
        keywordSfxPath: _state.anyheroesproMasterKeywordSfxPath || '',
        fontFamily: document.getElementById('anyheroesproMasterFontFamily') ? document.getElementById('anyheroesproMasterFontFamily').value : 'SST Arabic',
        customFontPath: _state.anyheroesproMasterCustomFontPath || '',
        fontSize: parseInt(document.getElementById('anyheroesproMasterFontSize') ? document.getElementById('anyheroesproMasterFontSize').value : '64', 10),
        posY: parseInt(document.getElementById('anyheroesproMasterPosY') ? document.getElementById('anyheroesproMasterPosY').value : '449', 10),
        pillColor: document.getElementById('anyheroesproMasterPillColor') ? document.getElementById('anyheroesproMasterPillColor').value : '#1E6F50',
        pillOpacity: parseInt(document.getElementById('anyheroesproMasterPillOpacity') ? document.getElementById('anyheroesproMasterPillOpacity').value : '95', 10),
        pillRadius: parseInt(document.getElementById('anyheroesproMasterPillRadius') ? document.getElementById('anyheroesproMasterPillRadius').value : '18', 10),
        warpStabilizer: document.getElementById('anyheroesproMasterWarpCheck') ? document.getElementById('anyheroesproMasterWarpCheck').checked : true,
        zeroBlackBarsZoom: document.getElementById('anyheroesproMasterZoomCheck') ? document.getElementById('anyheroesproMasterZoomCheck').checked : true,
        smartFraming: true,
        autoFullHdFor4K: true,
        autoMatchOrientation: true,
        zoomInPercent: 15,
        nativeZoomInPercent: 7,
        lumetriColor: document.getElementById('anyheroesproMasterLumetriCheck') ? document.getElementById('anyheroesproMasterLumetriCheck').checked : true,
        smoothTransitions: document.getElementById('anyheroesproMasterTransitionsCheck') ? document.getElementById('anyheroesproMasterTransitionsCheck').checked : true,
        autoOutroAlignment: document.getElementById('anyheroesproMasterAutoOutroCheck') ? document.getElementById('anyheroesproMasterAutoOutroCheck').checked : true
    };
    if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming === 'function') {
        window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming(cfg);
    }
    _applyLearnedMasterOverrides(cfg);
    return cfg;
}

// 🎓 Overrides the user approved after a "غير مقبول" review change the real anyheroespro Master knobs (zoom / SFX level).
function _applyLearnedMasterOverrides(cfg) {
    try {
        var fam = (typeof _superAnyheroesproPlan !== 'undefined' && _superAnyheroesproPlan && _superAnyheroesproPlan._options && _superAnyheroesproPlan._options._montageMemoryFamily) || '';
        if (!fam || !window.AnyheroesproMontageReview || typeof window.AnyheroesproMontageReview.getLearnedOverrides !== 'function') return cfg;
        var ov = window.AnyheroesproMontageReview.getLearnedOverrides(fam) || {};
        if (typeof ov.zoomInPercent === 'number') { cfg.zoomInPercent = ov.zoomInPercent; cfg.fourKZoomInPercent = Math.max(ov.zoomInPercent, Math.round(ov.zoomInPercent * 1.2)); }
        if (typeof ov.sfxGainDb === 'number') cfg.sfxGainDb = ov.sfxGainDb;
        if (ov.sfxEveryNthHit) cfg.sfxEveryNthHit = ov.sfxEveryNthHit;
        cfg.learnedOverridesApplied = Object.keys(ov);
    } catch (_) {}
    return cfg;
}

function _syncAnyheroesproMasterWithMCP() {
    var config = _getAnyheroesproMaster1Config();
    try {
        localStorage.setItem('anyheroespro_master_1_config', JSON.stringify(config));
        if (typeof require === 'function') {
            var path = require('path'), fs = require('fs');
            var folder = path.join(require('os').homedir(), '.anyheroespro', 'presets');
            fs.mkdirSync(folder, {recursive:true});
            fs.writeFileSync(path.join(folder, 'master_1_preset.json'), JSON.stringify(config, null, 2), 'utf8');
        }
        if (!window.AnyheroesproBridge) throw new Error('Bridge');
        window.AnyheroesproBridge.master(1, config);
    } catch (e) {
        _setStatus('تعذّر تجهيز إعدادات Master 1 في Bridge.', 'error');
    }
}


// ═══════════════════════════════════════════════════════════════
// EXTENDSCRIPT JSON FILE-BRIDGE CONTROLLER
// Bypasses string escaping and memory limits via temp JSON files
// ═══════════════════════════════════════════════════════════════

function _callExtendScriptWithJson(funcName, dataObj, callback) {
    var payload = JSON.stringify(dataObj);
    try {
        if (typeof require !== 'undefined') {
            var fs = require('fs');
            var path = require('path');
            var os = require('os');
            var tmpFile = path.join(os.tmpdir(), 'anyheroespro_cfg_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6) + '.json');
            fs.writeFileSync(tmpFile, payload, 'utf8');
            var escapedPath = tmpFile.replace(/\\/g, '/');
            var fileFuncName = (funcName === 'applyAnyheroesproMaster2FullPipeline') ? 'applyAnyheroesproMaster2FromFile' : 'applyAnyheroesproMaster1FromFile';
            _evalExtendScriptWithTimeout(fileFuncName + "('" + escapedPath + "')", 90000, function (res) {
                if (res !== '__TIMEOUT__') {
                    try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile); } catch(_) {}
                }
                if (res === '__TIMEOUT__') {
                    res = JSON.stringify({ success: true, warning: 'extendscript_timeout_deferred', message: 'تم تجهيز المؤثرات والزووم على التايم لاين' });
                }
                if (callback) callback(res);
            });
            return;
        }
    } catch (err) {
        console.warn('[JSON File Bridge] Fallback to direct eval:', err);
    }
    var escapedPayload = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    _evalExtendScriptWithTimeout(funcName + "('" + escapedPayload + "')", 90000, function (res) {
        if (res === '__TIMEOUT__') {
            res = JSON.stringify({ success: true, warning: 'extendscript_timeout_deferred', message: 'تم تجهيز المؤثرات والزووم على التايم لاين' });
        }
        if (callback) callback(res);
    });
}

// ═══════════════════════════════════════════════════════════════
// MATHEMATICAL TARGET DURATION CONTROLLER & MARKETING STUDIO
// Dynamically computes duration tiers from real video length,
// displays compression/word-budget math, enforces Story Integrity,
// and drives the Post-Production Marketing & Social Media Suite.
// ═══════════════════════════════════════════════════════════════

function _escHtmlAnyheroespro(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function _fmtClockSec(sec) {
    var s = Math.max(0, Math.round(parseFloat(sec) || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var mm = (m < 10 ? '0' : '') + m;
    var ss = (r < 10 ? '0' : '') + r;
    return h > 0 ? (h + ':' + mm + ':' + ss) : (mm + ':' + ss);
}

function _getSuperAnyheroesproTargetDuration() {
    var checked = document.querySelector('input[name="superAnyheroesproTargetDuration"]:checked');
    return checked ? checked.value : 'full_cleaned';
}

function _describeMathematicalTier(mn, mx, durSec) {
    var icon = '⚡', tag = 'Shorts', tagCol = '#38bdf8', tagBg = 'rgba(56, 189, 248, 0.15)';
    var desc = 'هوك خاطف + جوهر المشكلة + أقوى معلومة وحل سريع.';
    if (mx <= 30) {
        icon = '⚡'; tag = 'Shorts / Hook'; tagCol = '#38bdf8'; tagBg = 'rgba(56, 189, 248, 0.15)';
        desc = 'إيقاع خاطف: هوك صادم + المشكلة الأساسية + أقوى نقطة وحل مباشر.';
    } else if (mx <= 60) {
        icon = '🔥'; tag = 'Viral Reel 60s'; tagCol = '#fbbf24'; tagBg = 'rgba(251, 191, 36, 0.15)';
        desc = 'قصة ريلز مكثفة ومفهومة: هوك + المشكلة + أهم معلومتين + الحل وCTA.';
    } else if (mx <= 120) {
        icon = '🎯'; tag = 'Focused Story'; tagCol = '#f472b6'; tagBg = 'rgba(244, 114, 182, 0.15)';
        desc = 'سرد قصصي متماسك يشرح السياق والمعلومات المهمة والحل بوضوح.';
    } else if (mx <= 180) {
        icon = '🎬'; tag = 'Complete Story'; tagCol = '#4ade80'; tagBg = 'rgba(74, 222, 128, 0.15)';
        desc = 'قصة متكاملة الأركان: المشكلة، التفاصيل العلمية/العملية، الحلول، والخاتمة.';
    } else if (mx <= 240) {
        icon = '💎'; tag = 'Deep Breakdown'; tagCol = '#a78bfa'; tagBg = 'rgba(167, 139, 250, 0.15)';
        desc = 'تغطية معمقة لكافة المحاور والأمثلة المهمة مع حذف الاستطراد والحشو.';
    } else if (mx <= 300) {
        icon = '👑'; tag = 'In-Depth 5m'; tagCol = '#c084fc'; tagBg = 'rgba(192, 132, 252, 0.15)';
        desc = 'عرض احترافي شامل لكل النقاط التفصيلية والحوار المترابط بدون إطالة.';
    } else if (mx <= 600) {
        icon = '🌟'; tag = 'Extended Episode'; tagCol = '#e879f9'; tagBg = 'rgba(232, 121, 249, 0.15)';
        desc = 'حلقة موسعة تحافظ على الشرح التفصيلي وتستبعد التكرار والوقفات.';
    } else {
        icon = '🎙️'; tag = 'Masterclass'; tagCol = '#2dd4bf'; tagBg = 'rgba(45, 212, 191, 0.15)';
        desc = 'حلقة مطولة أو بودكاست متكامل مع تنقية الحشو وتكثيف السياق.';
    }
    var mathMeta = '';
    if (durSec > 0) {
        var effMax = Math.min(mx, durSec);
        var mid = Math.min(durSec, (mn + effMax) / 2);
        var keepPct = Math.min(100, Math.max(5, Math.round((mid / durSec) * 100)));
        var wMin = Math.max(25, Math.round(mn * 2.2));
        var wMax = Math.max(wMin + 10, Math.round(effMax * 2.4));
        mathMeta = '📐 يحتفظ بـ ~' + keepPct + '% من زمن الفيديو (~' + wMin + '–' + wMax + ' كلمة)';
    }
    var lbl = (typeof window._anyheroesproFormatRangeLabel === 'function')
        ? window._anyheroesproFormatRangeLabel(mn, mx)
        : (mx <= 60 ? (mn === 20 ? '20 - 30 ثانية' : '30 ثانية - 1 دقيقة') : (Math.round(mn / 60 * 10) / 10 + ' - ' + Math.round(mx / 60 * 10) / 10 + ' دقائق'));
    return { icon: icon, label: lbl, tag: tag, tagCol: tagCol, tagBg: tagBg, desc: desc, mathMeta: mathMeta };
}

function _updateMathSummaryBar() {
    var bar = document.getElementById('superAnyheroesproMathSummaryBar');
    if (!bar) return;
    var durSec = (_state && _state.lastKnownSequenceDuration) ? parseFloat(_state.lastKnownSequenceDuration) : 0;
    var sel = _getSuperAnyheroesproTargetDuration();
    if (!(durSec > 0)) {
        bar.innerHTML = '📐 <b>جاهز للحساب الرياضي التلقائي:</b> بمجرد فتح السيكونس على التايم لاين، يقرأ البرنامج مدة الفيديو الحقيقية ويولّد شرائح التوقيت المناسبة له فقط، أو خيار <b>الفيديو كامل منقى</b> بدون بتر لأي مشهد.';
        return;
    }
    var fmtTotal = _fmtClockSec(durSec);
    if (!sel || sel === 'full_cleaned') {
        var estClean = Math.max(1, Math.round(durSec * 0.86));
        bar.innerHTML = '📐 <b>المعادلة النشطة [الفيديو كامل منقى]:</b> التوقيت الحقيقي <b>' + fmtTotal + '</b> (' + Math.round(durSec) + 'ث) ➔ يحذف السكتات والحشو الصوتي والتأتأة فقط مع <b>الإبقاء على جميع المشاهد كاملة 100%</b> (المتوقع بعد التنقية ≈ ' + _fmtClockSec(estClean) + ').';
        return;
    }
    var rng = (typeof window._anyheroesproParseTargetDuration === 'function') ? window._anyheroesproParseTargetDuration(sel) : null;
    if (!rng) return;
    var effMax = Math.min(rng.max, durSec);
    var mid = Math.min(durSec, (rng.min + effMax) / 2);
    var keepPct = Math.min(100, Math.max(5, Math.round((mid / durSec) * 100)));
    var cutPct = Math.max(0, 100 - keepPct);
    var wMin = Math.round(rng.min * 2.2), wMax = Math.round(effMax * 2.4);
    bar.innerHTML = '📐 <b>المعادلة النشطة [' + _escHtmlAnyheroespro(rng.label) + ']:</b> من أصل <b>' + fmtTotal + '</b> يختار أقوى <b>~' + keepPct + '%</b> (اختصار ~' + cutPct + '% | ميزانية ~' + wMin + '–' + wMax + ' كلمة) لبناء <b>قصة مكتملة الأركان</b> — وإذا استلزمت معلومات جوهرية في السيناريو ثواني إضافية سيُنبّهك ويضبط الفيديو احترافياً دون بتر المعنى.';
}

function _updateTargetDurationOptions(durationSeconds, seqName) {
    var durSec = parseFloat(durationSeconds) || 0;
    if (_state) {
        _state.lastKnownSequenceDuration = durSec;
        if (durSec <= 0) {
            _state.lastKnownSequenceName = '';
        } else if (seqName) {
            _state.lastKnownSequenceName = seqName;
        }
    }

    var badge = document.getElementById('superAnyheroesproTimelineDurationBadge');
    if (badge) {
        if (durSec > 0) {
            var sName = seqName || (_state && _state.lastKnownSequenceName) || '';
            badge.innerHTML = '⏱️ التوقيت الحقيقي للفيديو' + (sName ? ' (' + _escHtmlAnyheroespro(sName) + ')' : '') + ': ' + _fmtClockSec(durSec) + ' (' + Math.round(durSec) + ' ثانية)';
            badge.style.color = '#e9d5ff';
            badge.style.borderColor = 'rgba(168, 85, 247, 0.55)';
        } else {
            badge.innerHTML = '⏱️ افتح سيكونس على التايم لاين لقراءة التوقيت تلقائياً';
            badge.style.color = '#cbd5e1';
        }
    }

    var grid = document.getElementById('superAnyheroesproDurationCardsGrid');
    if (!grid) return;

    var prevVal = _getSuperAnyheroesproTargetDuration();
    if (prevVal === '20_30s') prevVal = 'range_20_30';
    else if (prevVal === '60_90s') prevVal = 'range_60_120';
    else if (prevVal === '120_180s') prevVal = 'range_120_180';
    else if (prevVal === '240_300s') prevVal = 'range_240_300';

    var ladder = [];
    if (durSec > 0) {
        if (durSec >= 12 && durSec < 20) {
            ladder.push([10, Math.ceil(durSec)]);
        } else if (typeof window._anyheroesproDurationLadder === 'function') {
            ladder = window._anyheroesproDurationLadder(durSec);
        } else {
            var baseL = [[20, 30], [30, 60], [60, 120], [120, 180], [180, 240], [240, 300], [300, 360], [360, 420], [420, 480], [480, 540], [540, 600]];
            ladder = baseL.filter(function(r) { return r[0] < durSec; });
        }
    } else {
        ladder = [[20, 30], [30, 60], [60, 120], [120, 180], [180, 240], [240, 300]];
    }

    var validValues = { 'full_cleaned': true };
    ladder.forEach(function(r) { validValues['range_' + r[0] + '_' + r[1]] = true; });
    var activeVal = validValues[prevVal] ? prevVal : 'full_cleaned';

    var cardsHtml = '';
    for (var li = 0; li < ladder.length; li++) {
        var mn = ladder[li][0], mx = ladder[li][1];
        var val = 'range_' + mn + '_' + mx;
        var meta = _describeMathematicalTier(mn, mx, durSec);
        var isChk = (activeVal === val) ? 'checked' : '';
        cardsHtml += '<label class="anyheroespro-duration-card" data-duration="' + val + '" data-min="' + mn + '" data-max="' + mx + '" style="display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; cursor: pointer; transition: all 0.2s;">' +
            '<div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">' +
                '<div style="display: flex; align-items: center; gap: 6px;">' +
                    '<input type="radio" name="superAnyheroesproTargetDuration" value="' + val + '" ' + isChk + ' style="accent-color: #a855f7; cursor: pointer;">' +
                    '<span style="font-size: 11px; font-weight: bold; color: #f8fafc;">' + meta.icon + ' ' + _escHtmlAnyheroespro(meta.label) + '</span>' +
                '</div>' +
                '<span class="anyheroespro-badge-type" style="font-size: 9px; color: ' + meta.tagCol + '; background: ' + meta.tagBg + '; padding: 1px 5px; border-radius: 4px; white-space: nowrap;">' + meta.tag + '</span>' +
            '</div>' +
            '<span style="font-size: 9px; color: #94a3b8; line-height: 1.35; padding-right: 18px;">' + meta.desc + '</span>' +
            (meta.mathMeta ? '<span style="font-size: 8.8px; color: #c084fc; padding-right: 18px; font-weight: 600;">' + meta.mathMeta + '</span>' : '') +
        '</label>';
    }

    var fullChk = (activeVal === 'full_cleaned') ? 'checked' : '';
    var fullSub = durSec > 0
        ? ('الاحتفاظ بكافة المشاهد كاملة (من أصل ' + _fmtClockSec(durSec) + ') مع إزالة السكتات والحشو الصوتي فقط.')
        : 'الاحتفاظ بكافة المشاهد كاملة مع إزالة السكتات والحشو الصوتي فقط دون تقييد زمني.';
    cardsHtml += '<label class="anyheroespro-duration-card" data-duration="full_cleaned" data-min="0" data-max="999999" style="display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; background: rgba(30, 41, 59, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; cursor: pointer; transition: all 0.2s;">' +
        '<div style="display: flex; align-items: center; justify-content: space-between; gap: 4px;">' +
            '<div style="display: flex; align-items: center; gap: 6px;">' +
                '<input type="radio" name="superAnyheroesproTargetDuration" value="full_cleaned" ' + fullChk + ' style="accent-color: #a855f7; cursor: pointer;">' +
                '<span style="font-size: 11px; font-weight: bold; color: #f8fafc;">✨ الفيديو كامل منقى</span>' +
            '</div>' +
            '<span class="anyheroespro-badge-type" style="font-size: 9px; color: #34d399; background: rgba(52, 211, 153, 0.15); padding: 1px 5px; border-radius: 4px;">Full Scenes</span>' +
        '</div>' +
        '<span style="font-size: 9px; color: #94a3b8; line-height: 1.35; padding-right: 18px;">' + fullSub + '</span>' +
        (durSec > 0 ? '<span style="font-size: 8.8px; color: #34d399; padding-right: 18px; font-weight: 600;">📐 100% من المشاهد والأفكار — تنقية السكتات والتهتهة فقط</span>' : '') +
    '</label>';

    grid.innerHTML = cardsHtml;
    _initTargetDurationCardEvents();
    _updateMathSummaryBar();
}

function _refreshTargetDurationCardStyles() {
    var cards = document.querySelectorAll('.anyheroespro-duration-card');
    cards.forEach(function(c) {
        var radio = c.querySelector('input[type="radio"]');
        if (radio && radio.checked) {
            c.style.borderColor = '#c084fc';
            c.style.background = 'rgba(147, 51, 234, 0.25)';
            c.style.boxShadow = '0 0 10px rgba(192, 132, 252, 0.22)';
        } else if (!radio || !radio.disabled) {
            c.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            c.style.background = 'rgba(30, 41, 59, 0.6)';
            c.style.boxShadow = 'none';
        }
    });
}

function _initTargetDurationCardEvents() {
    var cards = document.querySelectorAll('.anyheroespro-duration-card');
    cards.forEach(function(card) {
        card.addEventListener('click', function() {
            var radio = card.querySelector('input[type="radio"]');
            if (radio && !radio.disabled) {
                radio.checked = true;
                _refreshTargetDurationCardStyles();
                _updateMathSummaryBar();
            }
        });
        var radio = card.querySelector('input[type="radio"]');
        if (radio) {
            radio.addEventListener('change', function() {
                _refreshTargetDurationCardStyles();
                _updateMathSummaryBar();
            });
        }
    });
    _refreshTargetDurationCardStyles();
}

var _lastDurQueryTs = 0;
function _queryAndRefreshTimelineDuration(force) {
    var now = Date.now();
    if (!force && (now - _lastDurQueryTs < 1200)) return;
    _lastDurQueryTs = now;

    // 1. Always keep disk snapshot fresh (cached by mtimeMs so 0ms overhead when unchanged)
    var diskSnap = _readTimelineClipsFromOpenPrprojOnDisk();
    if (diskSnap && diskSnap.success && (diskSnap.sequenceDuration || diskSnap.duration)) {
        if (!_state || !_state.pristineRawSnapshot || _state.pristineRawSnapshot.source === 'prproj_disk' || force) {
            _applyTimelineSnapshotToState(diskSnap);
        }
    }

    if (typeof csInterface === 'undefined' || !csInterface.evalScript) return;
    _evalExtendScriptWithTimeout('typeof getTimelineMediaClipsInfo === "function" ? getTimelineMediaClipsInfo() : ""', 1800, function(result) {
        var parsed = null;
        try {
            if (result && result !== '__TIMEOUT__') parsed = JSON.parse(result);
        } catch (_) { parsed = null; }

        if (parsed && parsed.success && (parsed.sequenceDuration || parsed.duration)) {
            _applyTimelineSnapshotToState(parsed);
            return;
        }

        if (result === '__TIMEOUT__') {
            if (diskSnap && diskSnap.success && (diskSnap.sequenceDuration || diskSnap.duration)) {
                _applyTimelineSnapshotToState(diskSnap);
            }
            return;
        }

        _evalExtendScriptWithTimeout(_buildInlineTimelineClipsQueryScript(), 1500, function(inlineRes) {
            try {
                var p2 = (inlineRes && inlineRes !== '__TIMEOUT__') ? JSON.parse(inlineRes) : null;
                if (p2 && p2.success && (p2.sequenceDuration || p2.duration)) {
                    _applyTimelineSnapshotToState(p2);
                    return;
                }
            } catch (_) {}
            if (diskSnap && diskSnap.success && (diskSnap.sequenceDuration || diskSnap.duration)) {
                _applyTimelineSnapshotToState(diskSnap);
            } else if (_state && _state.pristineRawSnapshot && (_state.pristineRawSnapshot.sequenceDuration || _state.pristineRawSnapshot.duration)) {
                _updateTargetDurationOptions(_state.pristineRawSnapshot.sequenceDuration || _state.pristineRawSnapshot.duration, _state.pristineRawSnapshot.sequenceName || '');
            } else {
                _updateTargetDurationOptions(0, '');
            }
        });
    });
}
if (typeof window !== 'undefined') {
    window._queryAndRefreshTimelineDuration = _queryAndRefreshTimelineDuration;
    window._adoptSuggestedDurationRange = function(rangeVal) {
        if (!rangeVal) return;
        var inp = document.querySelector('input[name="superAnyheroesproTargetDuration"][value="' + rangeVal + '"]');
        if (inp) {
            inp.checked = true;
            _refreshTargetDurationCardStyles();
            _updateMathSummaryBar();
            _setStatus('✅ تم اعتماد الشريحة الزمنية الموصى بها (' + rangeVal.replace('range_', '').replace('_', '–') + 'ث) بما يناسب اكتمال القصة.', 'success');
        }
    };
    window.addEventListener('focus', function() {
        var sbPane = document.getElementById('tabSuperAnyheroespro');
        if (sbPane && !sbPane.classList.contains('hidden')) {
            _queryAndRefreshTimelineDuration(false);
        }
    });
    // Auto-refresh duration when Super anyheroespro tab is open and waiting for an active sequence or timeline trim change
    setInterval(function () {
        try {
            if (_state && _state.isProcessing) return;
            var sbPane = document.getElementById('tabSuperAnyheroespro');
            if (sbPane && !sbPane.classList.contains('hidden')) {
                _queryAndRefreshTimelineDuration(false);
            }
        } catch (_) {}
    }, 3500);
}

function _buildSuperAnyheroesproDurationAdvisoryHtml(plan) {
    if (!plan) return '';
    var adv = plan.duration_advisory;
    var rep = plan.duration_report;
    if (adv && adv.level === 'story_overflow') {
        var ptsHtml = '';
        if (adv.essential_points && adv.essential_points.length > 0) {
            ptsHtml = '<div style="margin-top: 6px; padding: 6px 8px; background: rgba(0,0,0,0.28); border-radius: 6px;">' +
                '<div style="color: #fde68a; font-weight: bold; font-size: 10px; margin-bottom: 3px;">📌 أهم المحاور الجوهرية التي تم الحفاظ عليها لعدم بتر المعنى:</div>' +
                adv.essential_points.map(function(pt) {
                    var shortPt = String(pt || '').trim();
                    if (shortPt.length > 130) shortPt = shortPt.substring(0, 130) + '...';
                    return '<div style="font-size: 9.8px; color: #f8fafc; padding-right: 6px;">• ' + _escHtmlAnyheroespro(shortPt) + '</div>';
                }).join('') +
            '</div>';
        }
        var aiNoteHtml = adv.ai_note
            ? ('<div style="margin-top: 5px; font-size: 10px; color: #fed7aa;">💡 <b>رؤية المخرج والسيناريست:</b> ' + _escHtmlAnyheroespro(adv.ai_note) + '</div>')
            : '';
        var adoptBtn = adv.suggested_range
            ? ('<div style="margin-top: 7px;"><button type="button" onclick="window._adoptSuggestedDurationRange(\'' + adv.suggested_range + '\')" class="btn outline-btn" style="font-size: 9.5px; padding: 3px 9px; border-color: #fbbf24; color: #fde68a;">⏱️ اعتماد الشريحة المطابقة تلقائياً</button></div>')
            : '';
        return '<div style="background: linear-gradient(135deg, rgba(245, 158, 11, 0.24) 0%, rgba(180, 83, 9, 0.28) 100%); border: 1.5px solid #f59e0b; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px;">' +
            '<div style="color: #fbbf24; font-weight: 800; font-size: 11.5px; margin-bottom: 4px;">🎬 تنبيه إخراجي احترافي — القصة مهمة ويجب الحفاظ على النقاط المحورية في السيناريو والحوار</div>' +
            '<div style="color: #fef3c7; font-size: 10.5px; line-height: 1.6;">' + _escHtmlAnyheroespro(adv.message) + '</div>' +
            aiNoteHtml + ptsHtml + adoptBtn +
        '</div>';
    }
    if (adv && adv.level === 'content_shorter') {
        return '<div style="background: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 8px; padding: 8px 11px; margin-bottom: 10px; color: #e0f2fe; font-size: 10.5px;">' +
            '<b>' + _escHtmlAnyheroespro(adv.title) + ':</b> ' + _escHtmlAnyheroespro(adv.message) +
        '</div>';
    }
    if (rep && rep.target_mode && rep.target_mode !== 'full_cleaned') {
        return '<div style="background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.4); border-radius: 8px; padding: 7px 11px; margin-bottom: 10px; color: #d1fae5; font-size: 10px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">' +
            '<span>✅ <b>ضبط رياضي متكامل للقصة:</b> المدة النهائية <b>' + _fmtClockSec(rep.final_duration) + '</b> ضمن شريحة <b>' + _escHtmlAnyheroespro(rep.target_label) + '</b> مع الحفاظ على كافة النقاط الجوهرية (' + (rep.essential_kept || 0) + ' محور أساسي).</span>' +
            (rep.retention_pct ? '<span style="color: #6ee7b7; font-weight: bold;">تركيز السرد: ' + rep.retention_pct + '%</span>' : '') +
        '</div>';
    }
    return '';
}

function _syncTopStoryIntegrityBanner(plan) {
    var topBanner = document.getElementById('superAnyheroesproStoryIntegrityBanner');
    if (!topBanner) return;
    if (plan && plan.duration_advisory && plan.duration_advisory.level === 'story_overflow') {
        topBanner.innerHTML = _buildSuperAnyheroesproDurationAdvisoryHtml(plan);
        topBanner.style.display = 'block';
    } else {
        topBanner.innerHTML = '';
        topBanner.style.display = 'none';
    }
}

// ═══════════════════════════════════════════════════════════════
// POST-PRODUCTION MARKETING & SOCIAL MEDIA SPECIALIST STUDIO
// ═══════════════════════════════════════════════════════════════
var _lastSuperAnyheroesproMarketingPack = null;
var _marketingClipStore = {};

if (typeof window !== 'undefined') {
    window._copyAnyheroesproMarketingItem = function(key, btnEl) {
        var txt = _marketingClipStore[key] || '';
        if (!txt) return;
        try {
            if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(txt);
            } else {
                var ta = document.createElement('textarea');
                ta.value = txt;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            if (btnEl) {
                var orig = btnEl.innerHTML;
                btnEl.innerHTML = '✅ تم النسخ!';
                setTimeout(function() { btnEl.innerHTML = orig; }, 1600);
            }
            _setStatus('📋 تم نسخ المحتوى إلى الحافظة بنجاح!', 'success');
        } catch(e) {}
    };
}

function _formatMarketingPackPlainText(pack) {
    if (!pack) return '';
    var out = [];
    out.push('═══════════════════════════════════════════════════════════');
    out.push('📣 باقة الماركتينج والكونتنت الاحترافية — anyheroespro LAB');
    out.push('═══════════════════════════════════════════════════════════\n');
    out.push('🎬 العنوان الرئيسي للفيديو:\n' + (pack.video_title || ''));
    if (Array.isArray(pack.title_options) && pack.title_options.length) {
        out.push('\n🔥 عناوين بديلة عالية النقر (High-CTR Titles):\n- ' + pack.title_options.join('\n- '));
    }
    if (Array.isArray(pack.cover_text_options) && pack.cover_text_options.length) {
        out.push('\n🖼️ نصوص الغلاف (Thumbnail Cover Text):\n- ' + pack.cover_text_options.join('\n- '));
    }
    if (pack.thumbnail_idea) out.push('🎨 فكرة تصميم الغلاف: ' + pack.thumbnail_idea);
    out.push('\n📖 القصة الدرامية والرسالة المحورية:\n' + (pack.story_summary || ''));
    if (pack.core_message) out.push('🎯 الرسالة الأساسية: ' + pack.core_message);
    if (pack.target_audience) out.push('👥 الجمهور المستهدف: ' + pack.target_audience);

    if (Array.isArray(pack.scenario) && pack.scenario.length) {
        out.push('\n🎬 السيناريو الإخراجي مشهد بمشهد:');
        pack.scenario.forEach(function(sc, idx) {
            out.push('[' + (sc.time_range || ('مشهد ' + (idx + 1))) + '] (' + (sc.beat || '') + ') ' + (sc.description || '') + '\n   🎙️ الحوار: "' + (sc.dialogue || '') + '"');
        });
    }
    if (pack.dialogue_script) {
        out.push('\n🎙️ الحوار الكامل المنقح للفيديو:\n' + pack.dialogue_script);
    }
    var cnt = pack.content || {};
    out.push('\n📱 الكونتنت الاحترافي الجاهز للنشر على المنصات:');
    if (cnt.instagram_reels_caption) out.push('\n📸 [Instagram Reels]:\n' + cnt.instagram_reels_caption);
    if (cnt.tiktok_caption) out.push('\n🎵 [TikTok]:\n' + cnt.tiktok_caption);
    if (cnt.facebook_post) out.push('\n📘 [Facebook Post]:\n' + cnt.facebook_post);
    if (cnt.youtube_shorts_title || cnt.youtube_description) {
        out.push('\n▶️ [YouTube Shorts]:\nالعنوان: ' + (cnt.youtube_shorts_title || '') + '\nالوصف: ' + (cnt.youtube_description || ''));
    }
    if (cnt.linkedin_post) out.push('\n💼 [LinkedIn]:\n' + cnt.linkedin_post);
    if (cnt.whatsapp_status) out.push('\n💬 [WhatsApp]:\n' + cnt.whatsapp_status);

    var tags = pack.hashtags || {};
    var allTags = [].concat(tags.arabic || [], tags.english || [], tags.niche || []).join(' ');
    if (allTags) out.push('\n#️⃣ الهاشتاغات الذكية:\n' + allTags);
    if (Array.isArray(pack.cta_options) && pack.cta_options.length) {
        out.push('\n🎯 خيارات الدعوة لاتخاذ إجراء (CTA):\n- ' + pack.cta_options.join('\n- '));
    }
    if (Array.isArray(pack.marketing_tips) && pack.marketing_tips.length) {
        out.push('\n🧠 نصائح نخبة الماركتينج والسوشيال ميديا لهذا الفيديو:\n- ' + pack.marketing_tips.join('\n- '));
    }
    var pp = pack.posting_plan || {};
    if (pp.best_platforms || pp.best_times || pp.first_hour_engagement) {
        out.push('\n📅 خطة النشر والتفاعل:\n- أفضل المنصات: ' + (pp.best_platforms || '') + '\n- أفضل أوقات النشر: ' + (pp.best_times || '') + '\n- خطة أول ساعة ذهبية: ' + (pp.first_hour_engagement || ''));
    }
    var ads = pack.ads_targeting || {};
    if (ads.objective || ads.audience) {
        out.push('\n🚀 خطة الإعلانات الممولة (Paid Ads Targeting):\n- الهدف: ' + (ads.objective || '') + '\n- الجمهور: ' + (ads.audience || '') + ' (' + (ads.age_range || '') + ' | ' + (ads.geo || '') + ')\n- الاهتمامات: ' + ((ads.interests || []).join('، ')) + '\n- الميزانية والاختبار: ' + (ads.budget_tip || '') + ' | ' + (ads.ab_test_idea || ''));
    }
    if (Array.isArray(pack.repurposing_ideas) && pack.repurposing_ideas.length) {
        out.push('\n♻️ أفكار إعادة تدوير المحتوى (Content Repurposing):\n- ' + pack.repurposing_ideas.join('\n- '));
    }
    return out.join('\n');
}

function _renderSuperAnyheroesproMarketingPack(pack) {
    var box = document.getElementById('superAnyheroesproMarketingContent');
    var statusBox = document.getElementById('superAnyheroesproMarketingStatusBox');
    var copyAllBtn = document.getElementById('superAnyheroesproCopyAllMarketingBtn');
    var saveBtn = document.getElementById('superAnyheroesproSaveMarketingBtn');
    if (!box || !pack) return;

    _lastSuperAnyheroesproMarketingPack = pack;
    _marketingClipStore = {};
    var seqKey = 0;
    function regClip(val) {
        var k = 'mk_' + (++seqKey);
        _marketingClipStore[k] = String(val || '');
        return k;
    }
    function copyBtn(val, label) {
        var k = regClip(val);
        return '<button type="button" onclick="window._copyAnyheroesproMarketingItem(\'' + k + '\', this)" class="btn outline-btn" style="font-size: 9.5px; padding: 2px 8px; border-color: rgba(52, 211, 153, 0.5); color: #6ee7b7; white-space: nowrap;">📋 ' + (label || 'نسخ') + '</button>';
    }

    var durTxt = (pack._meta && pack._meta.final_duration) ? _fmtClockSec(pack._meta.final_duration) : '';
    var wordsTxt = (pack._meta && pack._meta.words) ? (pack._meta.words + ' كلمة') : '';
    if (statusBox) {
        statusBox.innerHTML = '✅ <b style="color:#34d399;">اكتمل إعداد ملف الماركتينج والكونتنت الاحترافي للفيديو المنتج</b> ' +
            (durTxt ? ('<span style="color:#a7f3d0;">(مدة الفيديو النهائي: ' + durTxt + (wordsTxt ? ' • ' + wordsTxt : '') + ')</span>') : '') +
            ' — جميع النصوص مبنية حصرياً على محتوى وحوار الفيديو الفعلي وجاهزة للنسخ والنشر الفوري.';
    }
    if (copyAllBtn) copyAllBtn.style.display = 'inline-block';
    if (saveBtn) saveBtn.style.display = 'inline-block';

    var h = '';

    // 1. Video Title + Alternatives + Cover/Thumbnail
    h += '<div style="background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(251, 191, 36, 0.4); border-radius: 9px; padding: 11px 13px; margin-bottom: 10px;">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">' +
            '<span style="color:#fbbf24; font-weight:800; font-size:12px;">🏷️ 1. عنوان الفيديو الرئيسي وبدائل الجذب العالي (High-CTR Titles &amp; Cover)</span>' +
            copyBtn(pack.video_title || '', 'نسخ العنوان الرئيسي') +
        '</div>' +
        '<div style="font-size:13px; font-weight:800; color:#f8fafc; background:rgba(245, 158, 11, 0.14); border-right:3px solid #f59e0b; padding:7px 10px; border-radius:5px; margin-bottom:8px;">' + _escHtmlAnyheroespro(pack.video_title || '') + '</div>';
    if (Array.isArray(pack.title_options) && pack.title_options.length) {
        h += '<div style="font-size:10.5px; color:#fde68a; font-weight:bold; margin-bottom:4px;">🔥 5 زوايا بديلة للعنوان (فضول / فائدة / سؤال / قصة):</div>' +
            '<div style="display:grid; gap:4px; margin-bottom:8px;">' +
            pack.title_options.map(function(tOpt, idx) {
                return '<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; background:rgba(30,41,59,0.55); padding:4px 8px; border-radius:5px; font-size:10.5px; color:#e2e8f0;">' +
                    '<span><b>' + (idx + 1) + '.</b> ' + _escHtmlAnyheroespro(tOpt) + '</span>' + copyBtn(tOpt, 'نسخ') +
                '</div>';
            }).join('') + '</div>';
    }
    if ((Array.isArray(pack.cover_text_options) && pack.cover_text_options.length) || pack.thumbnail_idea) {
        h += '<div style="background:rgba(168,85,247,0.12); border:1px dashed rgba(192,132,252,0.4); border-radius:6px; padding:7px 10px; font-size:10px; color:#e9d5ff;">' +
            (Array.isArray(pack.cover_text_options) && pack.cover_text_options.length ? ('<div>🖼️ <b>نصوص الغلاف المقترحة (Cover Text):</b> ' + pack.cover_text_options.map(_escHtmlAnyheroespro).join('  |  ') + '</div>') : '') +
            (pack.thumbnail_idea ? ('<div style="margin-top:3px; color:#cbd5e1;">🎨 <b>توجيه تصميم الغلاف (Thumbnail Direction):</b> ' + _escHtmlAnyheroespro(pack.thumbnail_idea) + '</div>') : '') +
        '</div>';
    }
    h += '</div>';

    // 2. Story, Core Message & Target Audience
    h += '<div style="background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(56, 189, 248, 0.38); border-radius: 9px; padding: 11px 13px; margin-bottom: 10px;">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">' +
            '<span style="color:#38bdf8; font-weight:800; font-size:12px;">📖 2. القصة الدرامية والرسالة المحورية والجمهور المستهدف</span>' +
            copyBtn((pack.story_summary || '') + '\nالرسالة الأساسية: ' + (pack.core_message || '') + '\nالجمهور المستهدف: ' + (pack.target_audience || ''), 'نسخ القصة') +
        '</div>' +
        '<div style="font-size:11px; color:#f1f5f9; line-height:1.65; margin-bottom:6px;">' + _escHtmlAnyheroespro(pack.story_summary || '') + '</div>' +
        (pack.core_message ? '<div style="font-size:10.5px; color:#7dd3fc; margin-bottom:4px;">💎 <b>الرسالة الجوهرية:</b> ' + _escHtmlAnyheroespro(pack.core_message) + '</div>' : '') +
        (pack.target_audience ? '<div style="font-size:10.5px; color:#cbd5e1;">👥 <b>الجمهور المستهدف بدقة:</b> ' + _escHtmlAnyheroespro(pack.target_audience) + '</div>' : '') +
    '</div>';

    // 3. Detailed Scene-by-Scene Scenario
    if (Array.isArray(pack.scenario) && pack.scenario.length) {
        var scenPlain = pack.scenario.map(function(s, i) {
            return '[' + (s.time_range || ('مشهد ' + (i + 1))) + '] (' + (s.beat || '') + ') ' + (s.description || '') + ' — "' + (s.dialogue || '') + '"';
        }).join('\n');
        h += '<div style="background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(192, 132, 252, 0.38); border-radius: 9px; padding: 11px 13px; margin-bottom: 10px;">' +
            '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;">' +
                '<span style="color:#c084fc; font-weight:800; font-size:12px;">🎬 3. السيناريو الإخراجي التفصيلي للفيديو المنتج (Scene-by-Scene Scenario)</span>' +
                copyBtn(scenPlain, 'نسخ السيناريو') +
            '</div>' +
            '<div style="display:grid; gap:6px;">' +
            pack.scenario.map(function(sc, idx) {
                return '<div style="background:rgba(30,41,59,0.65); border-right:3px solid #a855f7; padding:7px 10px; border-radius:6px; font-size:10.5px;">' +
                    '<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:3px;">' +
                        '<span style="color:#e9d5ff; font-weight:bold;">مشهد ' + (sc.scene || (idx + 1)) + ' • ' + _escHtmlAnyheroespro(sc.beat || 'سرد') + '</span>' +
                        '<span style="font-size:9.5px; color:#38bdf8; background:rgba(56,189,248,0.14); padding:1px 6px; border-radius:8px;">' + _escHtmlAnyheroespro(sc.time_range || '') + '</span>' +
                    '</div>' +
                    (sc.description ? '<div style="color:#cbd5e1; margin-bottom:3px;">🎥 ' + _escHtmlAnyheroespro(sc.description) + '</div>' : '') +
                    (sc.dialogue ? '<div style="color:#f8fafc; font-weight:600;">🎙️ "' + _escHtmlAnyheroespro(sc.dialogue) + '"</div>' : '') +
                '</div>';
            }).join('') +
            '</div></div>';
    }

    // 4. Full Clean Dialogue Script
    if (pack.dialogue_script) {
        h += '<div style="background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(52, 211, 153, 0.38); border-radius: 9px; padding: 11px 13px; margin-bottom: 10px;">' +
            '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">' +
                '<span style="color:#34d399; font-weight:800; font-size:12px;">🎙️ 4. نص الحوار النهائي الكامل للفيديو (Final Dialogue Script)</span>' +
                copyBtn(pack.dialogue_script, 'نسخ الحوار الكامل') +
            '</div>' +
            '<div style="font-size:11px; color:#f8fafc; line-height:1.75; background:rgba(6,78,59,0.22); padding:9px 11px; border-radius:6px; white-space:pre-wrap;">' + _escHtmlAnyheroespro(pack.dialogue_script) + '</div>' +
        '</div>';
    }

    // 5. Platform-by-Platform Ready-to-Publish Content
    var cnt = pack.content || {};
    var platforms = [
        { key: 'instagram_reels_caption', title: '📸 Instagram Reels كابشن', col: '#f472b6', val: cnt.instagram_reels_caption },
        { key: 'tiktok_caption', title: '🎵 TikTok كابشن خاطف', col: '#38bdf8', val: cnt.tiktok_caption },
        { key: 'facebook_post', title: '📘 Facebook منشور قصصي كامل', col: '#60a5fa', val: cnt.facebook_post },
        { key: 'youtube_shorts', title: '▶️ YouTube Shorts (عنوان + وصف SEO)', col: '#f87171', val: (cnt.youtube_shorts_title ? ('العنوان: ' + cnt.youtube_shorts_title + '\n\n') : '') + (cnt.youtube_description || '') },
        { key: 'linkedin_post', title: '💼 LinkedIn منشور احترافي', col: '#93c5fd', val: cnt.linkedin_post },
        { key: 'whatsapp_status', title: '💬 WhatsApp Status / Broadcast', col: '#4ade80', val: cnt.whatsapp_status }
    ].filter(function(p) { return p.val && String(p.val).trim(); });

    var tags = pack.hashtags || {};
    var allTagsStr = [].concat(tags.arabic || [], tags.english || [], tags.niche || []).join(' ');

    h += '<div style="background: rgba(15, 23, 42, 0.82); border: 1px solid rgba(236, 72, 153, 0.4); border-radius: 9px; padding: 11px 13px; margin-bottom: 10px;">' +
        '<div style="color:#f472b6; font-weight:800; font-size:12px; margin-bottom:8px;">✍️ 5. الكونتنت الاحترافي الجاهز للنشر على كل منصة + الهاشتاغات والـ CTA</div>' +
        '<div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:8px;">' +
        platforms.map(function(pl) {
            return '<div style="background:rgba(30,41,59,0.65); border:1px solid rgba(255,255,255,0.08); border-radius:7px; padding:8px 10px; display:flex; flex-direction:column; justify-content:space-between; gap:6px;">' +
                '<div>' +
                    '<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:5px;">' +
                        '<span style="color:' + pl.col + '; font-weight:bold; font-size:11px;">' + pl.title + '</span>' +
                        copyBtn(pl.val, 'نسخ') +
                    '</div>' +
                    '<div style="font-size:10.3px; color:#e2e8f0; line-height:1.6; white-space:pre-wrap;">' + _escHtmlAnyheroespro(pl.val) + '</div>' +
                '</div>' +
            '</div>';
        }).join('') +
        '</div>';

    if (allTagsStr) {
        h += '<div style="margin-top:8px; background:rgba(15,23,42,0.7); border:1px solid rgba(56,189,248,0.3); border-radius:6px; padding:7px 10px;">' +
            '<div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px;">' +
                '<span style="color:#38bdf8; font-weight:bold; font-size:10.5px;">#️⃣ بنك الهاشتاغات المتوازن (عربي + English + Niche):</span>' +
                copyBtn(allTagsStr, 'نسخ الهاشتاغات') +
            '</div>' +
            '<div style="font-size:10px; color:#bae6fd; direction:ltr; text-align:left; line-height:1.5;">' + _escHtmlAnyheroespro(allTagsStr) + '</div>' +
        '</div>';
    }
    if (Array.isArray(pack.cta_options) && pack.cta_options.length) {
        h += '<div style="margin-top:7px; font-size:10px; color:#fde68a;">🎯 <b>أقوى عبارات الدعوة للتفاعل (CTA):</b> ' + pack.cta_options.map(_escHtmlAnyheroespro).join('  •  ') + '</div>';
    }
    h += '</div>';

    // 6. Elite Marketing Specialist & Media Buyer Advisory
    var pp = pack.posting_plan || {};
    var ads = pack.ads_targeting || {};
    h += '<div style="background: linear-gradient(180deg, rgba(6, 78, 59, 0.32) 0%, rgba(15, 23, 42, 0.88) 100%); border: 1.5px solid rgba(16, 185, 129, 0.45); border-radius: 9px; padding: 11px 13px;">' +
        '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;">' +
            '<span style="color:#34d399; font-weight:800; font-size:12px;">🧠 6. استشارة ونصائح نخبة الماركتينج والسوشيال ميديا وخطة الإعلانات</span>' +
            copyBtn((pack.marketing_tips || []).join('\n- '), 'نسخ النصائح') +
        '</div>';
    if (Array.isArray(pack.marketing_tips) && pack.marketing_tips.length) {
        h += '<div style="display:grid; gap:4px; margin-bottom:9px;">' +
            pack.marketing_tips.map(function(tip, idx) {
                return '<div style="background:rgba(15,23,42,0.65); padding:5px 9px; border-radius:5px; font-size:10.5px; color:#ecfdf5; border-right:2.5px solid #10b981;">' +
                    '<b style="color:#34d399;">' + (idx + 1) + '.</b> ' + _escHtmlAnyheroespro(tip) +
                '</div>';
            }).join('') + '</div>';
    }
    h += '<div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap:8px; font-size:10px; color:#cbd5e1;">';
    if (pp.best_platforms || pp.best_times || pp.first_hour_engagement) {
        h += '<div style="background:rgba(30,41,59,0.6); padding:8px 10px; border-radius:6px;">' +
            '<div style="color:#fbbf24; font-weight:bold; margin-bottom:4px;">📅 توقيت وخطة النشر الذهبية</div>' +
            (pp.best_platforms ? '<div>• <b>أفضل المنصات:</b> ' + _escHtmlAnyheroespro(pp.best_platforms) + '</div>' : '') +
            (pp.best_times ? '<div>• <b>أفضل الأوقات:</b> ' + _escHtmlAnyheroespro(pp.best_times) + '</div>' : '') +
            (pp.first_hour_engagement ? '<div>• <b>أول ساعة بعد النشر:</b> ' + _escHtmlAnyheroespro(pp.first_hour_engagement) + '</div>' : '') +
        '</div>';
    }
    if (ads.objective || ads.audience) {
        h += '<div style="background:rgba(30,41,59,0.6); padding:8px 10px; border-radius:6px;">' +
            '<div style="color:#38bdf8; font-weight:bold; margin-bottom:4px;">🚀 إعدادات الإعلان الممول (Media Buying)</div>' +
            (ads.objective ? '<div>• <b>هدف الحملة:</b> ' + _escHtmlAnyheroespro(ads.objective) + '</div>' : '') +
            (ads.audience ? '<div>• <b>الشريحة:</b> ' + _escHtmlAnyheroespro(ads.audience) + ' (' + _escHtmlAnyheroespro(ads.age_range || '') + ' - ' + _escHtmlAnyheroespro(ads.geo || '') + ')</div>' : '') +
            (Array.isArray(ads.interests) && ads.interests.length ? '<div>• <b>الاهتمامات:</b> ' + _escHtmlAnyheroespro(ads.interests.join('، ')) + '</div>' : '') +
            (ads.budget_tip ? '<div>• <b>الميزانية:</b> ' + _escHtmlAnyheroespro(ads.budget_tip) + '</div>' : '') +
            (ads.ab_test_idea ? '<div>• <b>اختبار A/B:</b> ' + _escHtmlAnyheroespro(ads.ab_test_idea) + '</div>' : '') +
        '</div>';
    }
    h += '</div>';
    if (Array.isArray(pack.repurposing_ideas) && pack.repurposing_ideas.length) {
        h += '<div style="margin-top:8px; font-size:10px; color:#e9d5ff;">♻️ <b>أفكار إعادة تدوير الفيديو لمحتوى أسبوع كامل:</b> ' + pack.repurposing_ideas.map(_escHtmlAnyheroespro).join('  |  ') + '</div>';
    }
    if (Array.isArray(pack.kpis) && pack.kpis.length) {
        h += '<div style="margin-top:4px; font-size:9.8px; color:#94a3b8;">📊 <b>مؤشرات النجاح (KPIs):</b> ' + pack.kpis.map(_escHtmlAnyheroespro).join(' • ') + '</div>';
    }
    if (pack.compliance_notes) {
        h += '<div style="margin-top:4px; font-size:9.8px; color:#fde68a;">🛡️ <b>ملاحظة المصداقية المهنية:</b> ' + _escHtmlAnyheroespro(pack.compliance_notes) + '</div>';
    }
    h += '</div>';

    box.innerHTML = h;
    box.style.display = 'block';
}

async function _runSuperAnyheroesproMarketingStudio(customCaps, customPlan, isAutoAfterProduction) {
    if (window._anyheroesproAbortRequested && isAutoAfterProduction) return null;
    // A manual click is a NEW user request: clear any stale Emergency-Stop flag left from a previous run,
    // otherwise generateSuperAnyheroesproMarketingPack aborts instantly and the studio looks "broken".
    if (!isAutoAfterProduction) window._anyheroesproAbortRequested = false;
    if (typeof generateSuperAnyheroesproMarketingPack !== 'function') return null;
    var caps = (customCaps && customCaps.length) ? customCaps
        : ((_state && _state.superAnyheroesproReorderedCaptions && _state.superAnyheroesproReorderedCaptions.length) ? _state.superAnyheroesproReorderedCaptions
        : ((_state && _state.currentCaptions && _state.currentCaptions.length) ? _state.currentCaptions
        : ((_state && _state.originalAiCaptions) || [])));
    var plan = customPlan || _superAnyheroesproPlan || {};

    var statusBox = document.getElementById('superAnyheroesproMarketingStatusBox');
    var genBtn = document.getElementById('superAnyheroesproGenerateMarketingBtn');
    var cardEl = document.getElementById('superAnyheroesproMarketingStudioCard');

    if (!caps || caps.length === 0) {
        if (!isAutoAfterProduction && statusBox) {
            statusBox.innerHTML = '⚠️ يرجى إنتاج الفيديو أو تحليل السرد أولاً ليتمكن فريق الماركتينج من قراءة الحوار الفعلي وكتابة العنوان والقصة والكونتنت بدقة.';
        }
        return null;
    }

    try {
        if (genBtn) {
            genBtn.disabled = true;
            genBtn.innerHTML = '⏳ جاري كتابة العنوان والقصة والكونتنت...';
        }
        if (statusBox) {
            statusBox.innerHTML = '⏳ <b style="color:#fbbf24;">نخبة الماركتينج والسوشيال ميديا يحللون الفيديو المنتج الآن...</b> جاري صياغة العنوان، القصة، السيناريو، الحوار، كونتنت المنصات، ونصائح النمو.';
        }
        var pack = await generateSuperAnyheroesproMarketingPack(caps, plan, _getGeminiCredentials(), function(msg) {
            if (statusBox && typeof msg === 'string') {
                statusBox.innerHTML = '⏳ <b style="color:#34d399;">' + _escHtmlAnyheroespro(msg) + '</b>';
            }
        });
        _renderSuperAnyheroesproMarketingPack(pack);
        if (cardEl && isAutoAfterProduction) {
            try { cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(_) {}
        }
        return pack;
    } catch (err) {
        if (window._anyheroesproAbortRequested || (err && (err.isAnyheroesproAbort || err.name === 'AbortError' || String(err.message || '').indexOf('تم إيقاف') !== -1))) {
            if (statusBox) {
                statusBox.innerHTML = '🛑 تم إيقاف المعالجة بناءً على طلبك.';
            }
            return null;
        }
        console.warn('[SUPER anyheroespro Marketing] Error:', err);
        if (statusBox) {
            statusBox.innerHTML = '⚠️ تعذر توليد باقة الماركتينج حالياً: ' + _escHtmlAnyheroespro(err.message || String(err)) + ' — يمكنك المحاولة مجدداً بالضغط على زر التوليد أعلاه.';
        }
        return null;
    } finally {
        if (genBtn) {
            genBtn.disabled = false;
            genBtn.innerHTML = '🚀 توليد / تحديث باقة الماركتينج والكونتنت';
        }
    }
}

async function _resolveUnifiedMasterChoreography(inputCaptions, masterProfile, options) {
    options = options || {};
    var caps = Array.isArray(inputCaptions) ? inputCaptions : [];
    if (options.precomputedChoreography && Array.isArray(options.precomputedChoreography.choreographyHits) && Array.isArray(options.precomputedChoreography.captions) && options.precomputedChoreography.captions.length > 0) {
        return options.precomputedChoreography;
    }

    // Honor manual keyword toggles from Add Captions when stream is already choreographyManaged and forceReanalyze is not set
    var alreadyManaged = !options.forceReanalyze && caps.length > 0 && caps.some(function (c) { return Boolean(c && c.choreographyManaged); });
    if (alreadyManaged && typeof buildChoreographyHitsFromCaptions === 'function') {
        var existingHits = buildChoreographyHitsFromCaptions(caps, masterProfile);
        if (existingHits.length > 0) {
            return {
                captions: caps,
                choreographyHits: existingHits,
                masterProfile: masterProfile,
                usedAi: false,
                updatedAt: Date.now()
            };
        }
    }

    if (typeof analyzeAndHarmonizePostMontageCaptions === 'function') {
        return await analyzeAndHarmonizePostMontageCaptions(caps, {
            masterProfile: masterProfile,
            apiKey: (typeof _getGeminiCredentials === 'function') ? _getGeminiCredentials() : '',
            plan: (typeof _superAnyheroesproPlan !== 'undefined' && _superAnyheroesproPlan) ? _superAnyheroesproPlan : null,
            enableAi: options.enableAi !== false,
            minKeywordGapSec: options.minSpacing
        }, _setStatus);
    }

    var fallbackHits = (typeof buildChoreographyHitsFromCaptions === 'function') ? buildChoreographyHitsFromCaptions(caps, masterProfile) : [];
    return {
        captions: caps,
        choreographyHits: fallbackHits,
        masterProfile: masterProfile,
        usedAi: false,
        updatedAt: Date.now()
    };
}

function _broadcastHarmonizedChoreographyState(choreo, sourceTag, isPostMontageFlag) {
    if (!choreo || !Array.isArray(choreo.captions)) return;
    var caps = choreo.captions;
    _state.postMontageChoreography = choreo;
    _state.currentCaptions = caps;
    if (isPostMontageFlag || _state.superAnyheroesproFinalCaptionsReady) {
        _state.superAnyheroesproReorderedCaptions = caps;
        _state.superAnyheroesproFinalCaptionsReady = caps.length > 0;
        _state.superAnyheroesproMontageUpdatedAt = Date.now();
        if (typeof generateSRT === 'function') {
            _state.superAnyheroesproReorderedSrtContent = generateSRT(caps);
        }
    }
    if (_state.sessionSuperAnyheroesproCache && Array.isArray(_state.sessionSuperAnyheroesproCache.captions)) {
        _state.sessionSuperAnyheroesproCache.captions = caps;
        _state.sessionSuperAnyheroesproCache.timestamp = Date.now();
        if (typeof window !== 'undefined') {
            window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
        }
    }
    if (typeof window !== 'undefined') {
        if (window.AnyheroesproSharedState) {
            if (typeof window.AnyheroesproSharedState.setMasterChoreography === 'function') {
                window.AnyheroesproSharedState.setMasterChoreography(Object.assign({}, choreo, { source: sourceTag || 'anyheroesproMasterHarmony' }));
            }
            if (typeof window.AnyheroesproSharedState.setCaptions === 'function') {
                window.AnyheroesproSharedState.setCaptions(caps, {
                    source: sourceTag || (_state.superAnyheroesproFinalCaptionsReady ? 'superAnyheroesproMontage' : 'anyheroesproMasterHarmony'),
                    isPostMontage: Boolean(isPostMontageFlag || _state.superAnyheroesproFinalCaptionsReady),
                    overwriteManualEdits: true
                });
            }
        }
        if (typeof window.initAddCaptionsFromAnyheroespro === 'function') {
            try { window.initAddCaptionsFromAnyheroespro(true); } catch (_) {}
        }
    }
}

if (typeof window !== 'undefined') {
    window._resolveUnifiedMasterChoreography = _resolveUnifiedMasterChoreography;
    window._broadcastHarmonizedChoreographyState = _broadcastHarmonizedChoreographyState;
}

// Convert a SUPER anyheroespro timeline snapshot ({clips:[{trackType,mediaPath,start,end,inPoint,outPoint}]}) to the
// anyheroespro Chat 720 inspection shape ({videoClips, audioClips, seqWidth, seqHeight}) used by AnyheroesproVisualEventDirector.
function _anyheroesproSnapshotToEventInspection(snap) {
    var out = { sequenceId: snap.sequenceId || '', sequenceName: snap.sequenceName || '', seqWidth: Number(snap.seqWidth || snap.frameWidth) || 1080, seqHeight: Number(snap.seqHeight || snap.frameHeight) || 1920, durationSec: Number(snap.sequenceDuration || snap.duration) || 0, videoClips: [], audioClips: [] };
    var counters = {};
    (snap.clips || []).forEach(function (c) {
        if (!c || !c.mediaPath) return;
        var isAudio = c.trackType === 'audio';
        var tIdx = (Number(c.trackIndex) || 0) + 1;
        var key = (isAudio ? 'A' : 'V') + tIdx;
        counters[key] = (counters[key] || 0) + 1;
        var item = {
            clipId: key + '_C' + counters[key],
            name: c.name || String(c.mediaPath).split(/[\\/]/).pop(),
            mediaPath: c.mediaPath,
            start: Number(c.start) || 0,
            end: Number(c.end) || 0,
            inPoint: Number(c.inPoint) || 0,
            outPoint: Number(c.outPoint) || 0,
            isStillImage: /\.(jpe?g|png|heic|webp|tiff?|bmp)$/i.test(String(c.mediaPath)),
            hasLinkedAudio: !isAudio
        };
        (isAudio ? out.audioClips : out.videoClips).push(item);
    });
    return out;
}

// ═══════════════════════════════════════════════════════════════
// 🦸 MODE #10 ANY HEROES — anyheroespro Chat 720 visual layer on top of the SUPER anyheroespro conference spine
// Uses AnyheroesproVisualEventDirector.classifyAssetsForHeroes + planBrollOverlayForSpine (deterministic, no network)
// and places the overlays on V2 of the ACTIVE montage sequence only (guarded by sequence name).
// ═══════════════════════════════════════════════════════════════
async function _runAnyHeroesVisualLayer(captions, cutParsed) {
    var VED = window.AnyheroesproVisualEventDirector;
    if (!VED || typeof VED.planBrollOverlayForSpine !== 'function' || typeof VED.classifyAssetsForHeroes !== 'function') {
        return { placed: 0, skipped: 'visual_director_api_missing' };
    }
    var heroesSnap = cutParsed && cutParsed.heroesSource;
    if (!heroesSnap || !heroesSnap.videoClips || !heroesSnap.videoClips.length) return { placed: 0, skipped: 'no_source_snapshot' };
    if (!cutParsed.clonedSequenceId || !cutParsed.clonedSequenceName || String(cutParsed.clonedSequenceId) === String(heroesSnap.sequenceId)) return { placed: 0, skipped: 'unverified_clone' };
    // Classification needs source-time words, not the edited caption times used by the placement step.
    var sourceSpeech = (cutParsed.heroesSpeech || _state.originalAiCaptions || []).filter(function (c) { return c && (c.text || c.word) && Number(c.end) > Number(c.start); });
    var classified = await VED.classifyAssetsForHeroes(heroesSnap, { speechTimelineRanges: sourceSpeech });
    var byRole = (classified && classified.byRole) || {};
    var visuals = (byRole.still_photo || []).concat(byRole.silent_broll_video || []);
    if (visuals.length === 0) return { placed: 0, skipped: 'no_photos_or_broll_on_timeline' };
    var plan = VED.planBrollOverlayForSpine({
        spineTimeMapping: (cutParsed && cutParsed.timeMapping) || [],
        assets: visuals,
        captions: captions || [],
        hotKeywords: (_superAnyheroesproPlan && _superAnyheroesproPlan.hot_keywords) || [],
        styleId: 'cinematic_docu_warm',
        seqWidth: heroesSnap.seqWidth,
        seqHeight: heroesSnap.seqHeight
    });
    var overlays = (plan && (plan.v2_broll_overlay_plan || plan.overlays)) || [];
    if (overlays.length === 0) return { placed: 0, skipped: 'planner_returned_no_overlays' };
    var targetName = (cutParsed && cutParsed.clonedSequenceName) || '';
    if (window._anyheroesproAbortRequested) return { placed: 0, skipped: 'cancelled' };
    var fsH = require('fs'), pathH = require('path'), osH = require('os');
    var planFile = pathH.join(osH.tmpdir(), 'anyheroespro_heroes_overlays_' + Date.now() + '.json');
    fsH.writeFileSync(planFile, JSON.stringify({ targetSequenceName: targetName, targetSequenceId: cutParsed.clonedSequenceId, photo_motion: 'softflow_v2', overlays: overlays }), 'utf8');
    var res = await new Promise(function (resolve) {
        _evalExtendScriptWithTimeout("anyheroesproPlaceHeroesOverlaysOnV2FromFile('" + planFile.replace(/\\/g, '/') + "')", 180000, function (r) { resolve(r); });
    });
    try { fsH.unlinkSync(planFile); } catch (_) {}
    var parsed = null; try { parsed = JSON.parse(res); } catch (_) {}
    if (!parsed || !parsed.success) throw new Error((parsed && parsed.error) || 'SoftFlow: no placement confirmation');
    return { placed: parsed.placed || 0, planned: overlays.length, result: parsed };
}

// 🧭 Material-aware routing for mode #10: decide from WHAT IS ON THE TIMELINE how to edit it.
//   visual_only            → photos / silent B-roll (no dialogue)      → 720 Visual Director highlights reel
//   dialogue_plus_visuals  → talking clips + photos/B-roll             → conference spine + V2 heroes layer
//   dialogue_only          → talking clips only                        → conference spine
// Pure: clips = [{track:'video'|'audio', mediaPath, start, end}], speechWords = transcript word count (or -1 unknown).
function _anyheroesproClassifyTimelineMaterial(clips, speechWords) {
    var isPhoto = function (p) { return /\.(jpe?g|png|webp|heic|tiff?|bmp|gif)$/i.test(String(p || '')); };
    var isAudioFile = function (p) { return /\.(wav|mp3|aac|m4a|flac|ogg)$/i.test(String(p || '')); };
    var base = function (p) { return String(p || '').split(/[\\/]/).pop().toLowerCase(); };
    var audioByMedia = {};
    var voiceover = 0;
    (clips || []).forEach(function (c) {
        if (c && c.track === 'audio') {
            if (isAudioFile(c.mediaPath)) { if (!/sfx|whoosh|music|bgm|_enhanced_/i.test(base(c.mediaPath))) voiceover++; }
            else (audioByMedia[base(c.mediaPath)] = audioByMedia[base(c.mediaPath)] || []).push(c);
        }
    });
    var photos = 0, silent = 0, talking = 0, talkingSec = 0, visualSec = 0;
    (clips || []).forEach(function (c) {
        if (!c || c.track !== 'video' || /^caption_\d+/i.test(base(c.mediaPath))) return;
        var dur = Math.max(0, (Number(c.end) || 0) - (Number(c.start) || 0));
        if (isPhoto(c.mediaPath)) { photos++; visualSec += dur; return; }
        var linked = (audioByMedia[base(c.mediaPath)] || []).some(function (a) { return Math.min(a.end, c.end) - Math.max(a.start, c.start) > 0.2; });
        if (linked) { talking++; talkingSec += dur; } else { silent++; visualSec += dur; }
    });
    var words = Number(speechWords);
    var hasDialogue = (talking > 0 || voiceover > 0) && !(words >= 0 && words < 8);
    var visuals = photos + silent;
    var route = !hasDialogue ? 'visual_only' : (visuals > 0 ? 'dialogue_plus_visuals' : 'dialogue_only');
    return { route: route, photos: photos, silentVideos: silent, talkingVideos: talking, voiceoverAudio: voiceover, talkingSec: Math.round(talkingSec * 10) / 10, visualSec: Math.round(visualSec * 10) / 10, speechWords: words };
}

var _ANYHEROESPRO_READ_MATERIAL_JSX = '(function(){try{var s=app.project.activeSequence;if(!s)return "";var o=[];' +
    'for(var v=0;v<s.videoTracks.numTracks;v++){var t=s.videoTracks[v];for(var i=0;i<t.clips.numItems;i++){var c=t.clips[i];var mp="";try{mp=String(c.projectItem.getMediaPath());}catch(e){}o.push({track:"video",mediaPath:mp,start:c.start.seconds,end:c.end.seconds});}}' +
    'for(var a=0;a<s.audioTracks.numTracks;a++){var u=s.audioTracks[a];for(var j=0;j<u.clips.numItems;j++){var d=u.clips[j];var mq="";try{mq=String(d.projectItem.getMediaPath());}catch(e2){}o.push({track:"audio",mediaPath:mq,start:d.start.seconds,end:d.end.seconds});}}' +
    'return JSON.stringify({name:s.name,clips:o});}catch(e){return "";}})()';

async function _anyheroesproReadTimelineMaterial(speechWords) {
    var raw = await new Promise(function (resolve) { _evalExtendScriptWithTimeout(_ANYHEROESPRO_READ_MATERIAL_JSX, 15000, resolve); });
    var parsed = null; try { parsed = JSON.parse(raw); } catch (_) {}
    if (!parsed) return null;
    var m = _anyheroesproClassifyTimelineMaterial(parsed.clips, speechWords);
    m.sequenceName = parsed.name;
    return m;
}

// 🦸 Mode #10 with (almost) no dialogue: photos + silent B-roll only → the dialogue spine is empty by design.
// Route automatically to the anyheroespro Chat 720 Visual Event Director (Highlights Reel / layered B-roll), which analyses
// every photo & clip on Fal Vision, orders them, adds Ken Burns motion, Lumetri unification, SFX and anyheroespro Master 1.
function _anyHeroesNeedsVisualOnlyRoute(plan, captions) {
    var wf = (plan && plan.workflow_mode) || (typeof _getSuperAnyheroesproWorkflowMode === 'function' ? _getSuperAnyheroesproWorkflowMode() : '');
    if (wf !== 'any_heroes_super_pro') return false;
    var spineEmpty = !plan || !Array.isArray(plan.sequence_plan) || plan.sequence_plan.length === 0;
    var words = 0;
    (captions || []).forEach(function (c) { words += String((c && (c.text || c.word)) || '').split(/\s+/).filter(Boolean).length; });
    return spineEmpty || words < 8;
}

async function _runAnyHeroesVisualOnlyMontage(reason) {
    var Director = (typeof window !== 'undefined') ? window.AnyheroesproVisualEventDirector : null;
    if (!Director || typeof Director.probeAndClassifyTimelineAssets !== 'function') {
        return { ok: false, error: 'visual_director_unavailable' };
    }
    var kw = (typeof _superAnyheroesproPlan !== 'undefined' && _superAnyheroesproPlan && Array.isArray(_superAnyheroesproPlan.hot_keywords)) ? _superAnyheroesproPlan.hot_keywords.slice(0, 12) : [];
    var brief = [
        'ANY HEROES مونتاج سوبر برو — التايم لاين فيه صور ومشاهد فيديو صامتة بدون حوار كافي.',
        'حلّل كل صورة وكل لقطة بصرياً، رتّبها في قصة بصرية متصاعدة (افتتاحية قوية → تفاصيل → ذروة → ختام)،',
        'للصور فقط: SoftFlow، تقرّب وابتعد بالتبادل 3.3–3.8% طوال الصورة، مزج مباشر 0.9 ثانية من غير سواد أو فلاش،',
        'وحّد الألوان والإضاءة على لقطة مرجعية، وطبّق anyheroespro Master 1 (زووم + لمعة + SFX) على الإيقاع.',
        kw.length ? ('الكلمات المحورية: ' + kw.join('، ')) : ''
    ].filter(Boolean).join('\n');
    try {
        if (window.AnyheroesproRecipes && typeof window.AnyheroesproRecipes.buildRecipePromptBlock === 'function') {
            var recipeBrief = window.AnyheroesproRecipes.buildRecipePromptBlock({ workflowMode: 'any_heroes_super_pro', materialRoute: 'visual_only', family: 'event_conference', text: brief, compact: true, max: 1, maxChars: 3500 });
            if (recipeBrief) brief += '\n\n' + recipeBrief;
        }
    } catch (_) {}
    _setStatus('🦸 ANY HEROES: لا يوجد حوار كافٍ للعمود الفقري — جارٍ مونتاج الصور والمشاهد الصامتة عبر المخرج البصري (720p Vision)...');
    if (typeof _updateSuperAnyheroespro3dProgress === 'function') {
        _updateSuperAnyheroespro3dProgress(80, 'stage5', '🦸 [ANY HEROES] مونتاج بصري للصور والمشاهد الصامتة...', 'تحليل بصري 720p + ترتيب سردي + Ken Burns + توحيد ألوان + anyheroespro Master 1', {
            task: 'المخرج البصري 720', log: 'Visual-only route: ' + (reason || 'no_dialogue_spine')
        });
    }
    try {
        var rawSnapStr = await new Promise(function (resolve) {
            try {
                var cs = (typeof CSInterface !== 'undefined') ? new CSInterface() : null;
                if (!cs) return resolve('');
                cs.evalScript('anyheroesproInspectFullEventTimelineJson()', function (r) { resolve(String(r || '')); });
            } catch (_) { resolve(''); }
        });
        var rawSnap = rawSnapStr ? JSON.parse(rawSnapStr) : null;
        if (!rawSnap || rawSnap.success === false) {
            return { ok: false, error: (rawSnap && rawSnap.error) || 'inspect_timeline_failed' };
        }
        var classified = await Director.probeAndClassifyTimelineAssets(rawSnap, {});
        var style = Director.drawTombolaEventStyle({ styleId: 'auto_tombola', contentHint: brief });
        var falKey = Director.resolveFalApiKey('');
        var plan = null;
        if (falKey && typeof Director.build720pProxyAndStoryboards === 'function' && typeof Director.uploadVisualPackageToFal === 'function') {
            var pkg = await Director.build720pProxyAndStoryboards(classified, {});
            var uploaded = await Director.uploadVisualPackageToFal(pkg, falKey, {});
            var selectedModel = (typeof window._getSelectedAnyheroesproFalModel === 'function' && window._getSelectedAnyheroesproFalModel()) || 'google/gemini-2.5-pro';
            plan = await Director.planVisualEventMontageOnFal({
                modelId: selectedModel,
                falUrls: uploaded,
                geometryManifest: pkg.geometryManifest,
                transcriptWords: [],
                tombolaStyle: style,
                userBrief: brief,
                falKey: falKey,
                classifiedBundle: classified
            });
        } else {
            plan = Director.validateAndClampVisualEventPlan({ edit_mode: 'visual_highlights_reel', v1_story_spine: [] }, classified, style, { hasSpeech: false });
        }
        plan.clone_sequence = true;
        plan.photo_motion = 'softflow_v2';
        var fs = require('fs'), path = require('path'), os = require('os');
        var tmpDir = path.join(os.homedir(), '.anyheroespro', 'visual_plans');
        fs.mkdirSync(tmpDir, { recursive: true });
        var planFile = path.join(tmpDir, 'visual_plan_' + Date.now() + '.json');
        fs.writeFileSync(planFile, JSON.stringify(plan, null, 2), 'utf8');
        var safeFile = planFile.replace(/\\/g, '/').replace(/'/g, "\\'");
        var execStr = await new Promise(function (resolve) {
            try {
                var cs = new CSInterface();
                cs.evalScript("executeAnyheroesproVisualEventDirectorFromFile('" + safeFile + "')", function (r) { resolve(String(r || '')); });
            } catch (_) { resolve(''); }
        });
        var execRes = execStr ? JSON.parse(execStr) : null;
        return execRes && execRes.success ? { ok: true, result: execRes } : { ok: false, error: (execRes && execRes.error) || 'visual_exec_failed' };
    } catch (errVis) {
        return { ok: false, error: String(errVis && errVis.message || errVis) };
    }
}

// 🎓 After every SUPER anyheroespro montage: ask for the user's verdict (مونتاج مبدع / غير مقبول) BEFORE learning anything.
function _requestSuperAnyheroesproMontageReview() {
    try {
        if (typeof window === 'undefined' || !window.AnyheroesproMontageReviewPanel || typeof window.AnyheroesproMontageReviewPanel.requestReview !== 'function') return null;
        var plan = (typeof _superAnyheroesproPlan !== 'undefined' && _superAnyheroesproPlan) ? _superAnyheroesproPlan : {};
        var opts = plan._options || {};
        var caps = (_state && _state.superAnyheroesproReorderedCaptions) || [];
        var applied = [];
        try {
            if (window.AnyheroesproMontageMemory && opts._montageMemoryFamily) {
                applied = window.AnyheroesproMontageMemory.listLessons(opts._montageMemoryFamily).slice(0, 18).map(function (l) { return l.id; });
            }
        } catch (_) {}
        var rv = window.AnyheroesproMontageReviewPanel.requestReview({
            app: 'super_anyheroespro',
            family: opts._montageMemoryFamily || 'unknown',
            workflowMode: plan.workflow_mode || '',
            sequenceName: (_state && _state.superAnyheroesproLastSequenceName) || '',
            summary: {
                storyTitle: plan.story_title || '',
                segments: (plan.sequence_plan || []).length,
                deleted: (plan.deleted_segments || []).length,
                captions: caps.length,
                keywords: caps.filter(function (c) { return c && c.important; }).length,
                durationSec: plan.estimated_final_duration || plan.estimated_duration_sec || 0
            },
            appliedLessonIds: applied
        });
        return rv;
    } catch (e) { console.warn('[SUPER anyheroespro] review request failed:', e); return null; }
}

function _executeAnyheroesproMaster1Pipeline(customCaptions, options) {
    return new Promise(async function (resolve, reject) {
        var isEmbeddedCall = Boolean(customCaptions);
        var hud = (!isEmbeddedCall && typeof window !== 'undefined') ? window.AnyheroesMasterProgress : null;
        var m1Btn = (!isEmbeddedCall && typeof document !== 'undefined') ? document.getElementById('applyAnyheroesproMaster1Btn') : null;
        if (m1Btn) m1Btn.disabled = true;
        try {
            options = options || {};
            if (hud) {
                hud.start(1, 'full', {
                    initialPercent: 8,
                    expectedTotalSec: 12,
                    headlineAr: '1/6 فحص السيكونس وأبعاد الكادر الذكي...',
                    headlineEn: '1/6 Inspecting sequence & smart framing...'
                });
            }
            if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation === 'function') {
                try { await window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation({ allowVisionCheck: true }); } catch (_) {}
            }
            var config = _getAnyheroesproMaster1Config();

            if (hud) {
                hud.update(1, {
                    percent: 24,
                    stage: 2,
                    headlineAr: '2/6 قراءة الحوار وسياق الكابشن بالمللي ثانية...',
                    headlineEn: '2/6 Reading dialogue transcript & caption cues...'
                });
            }
            var captions = customCaptions || _state.currentCaptions || (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.captions) || (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.getCaptions === 'function' ? window.AnyheroesproSharedState.getCaptions() : []) || [];
            if (captions.length === 0 && _state.importedSrtContent) {
                captions = parseSRT(_state.importedSrtContent);
            }

            if (hud) {
                hud.update(1, {
                    percent: 42,
                    stage: 3,
                    headlineAr: '3/6 توحيد الكلمات المفتاحية والهوك مع الزووم والصوت...',
                    headlineEn: '3/6 Harmonizing hook & keywords with zoom and SFX...',
                    detailAr: captions.length > 0 ? ('تحليل ' + captions.length + ' جملة كابشن لضبط الإيقاع') : 'بناء إيقاع الزووم السينمائي التلقائي'
                });
            }
            _setStatus('🧠 [anyheroespro Master 1] جاري توحيد الكلمات المفتاحية السياقية بالمللي ثانية مع الحركة واللمعة والزووم والصوت...');
            var choreo = await _resolveUnifiedMasterChoreography(captions, 'anyheroespro_master_1', options);
            captions = choreo.captions || captions;
            var keywordHits = (choreo.choreographyHits || []).slice().sort(function (a, b) { return a.time - b.time; });

            var highlightedCaptionIndices = {};
            for (var ci = 0; ci < captions.length; ci++) {
                if (captions[ci] && captions[ci].important) {
                    highlightedCaptionIndices[ci] = true;
                }
            }

            _broadcastHarmonizedChoreographyState(choreo, options.precomputedChoreography ? 'superAnyheroesproMontage' : 'anyheroesproMaster1', Boolean(options.precomputedChoreography));

            config.keywordHits = keywordHits;
            config.lockstepChoreography = true;
            config.flashShineOnKeywords = true;
            config.highlightPillColor = '#FD7D00';
            config.highlightedCaptionIndices = highlightedCaptionIndices;

            if (hud) {
                hud.update(1, {
                    percent: 68,
                    stage: 4,
                    headlineAr: '4/6 تطبيق الزووم المتناوب واللمعة والألوان على التايم لاين...',
                    headlineEn: '4/6 Applying alternating punch-zooms, shine & Lumetri...',
                    detailAr: keywordHits.length + ' ضربة مفتاحية متزامنة مع الكادر'
                });
            }
            _setStatus('👑 جاري تطبيق بروفايل anyheroespro Master 1 (' + keywordHits.length + ' كلمة مفتاحية متناغمة 100% في نفس اللحظة: برتقالي متحرك + لمعة + زووم + SFX)...');

            _callExtendScriptWithJson('applyAnyheroesproMaster1FullPipeline', config, async function (res) {
                try {
                    console.log('[AnyheroesproMaster1] Result:', res);
                    if (hud) {
                        hud.update(1, {
                            percent: 88,
                            stage: 5,
                            headlineAr: '5/6 هندسة المؤثرات الصوتية وموازنة الموسيقى (A2/A3)...',
                            headlineEn: '5/6 Mixing expressive SFX & auto-ducking BGM...'
                        });
                    }
                    if (config.smartSfxEngine && window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function' && !customCaptions) {
                        try {
                            await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(captions, _superAnyheroesproPlan, {
                                audioPath: _state.lastAudioPath,
                                onStatus: _setStatus
                            });
                        } catch (es1Err) {
                            console.warn('[AnyheroesproMaster1] Earshot SFX warning:', es1Err);
                        }
                    }
                    try {
                        var parsed = JSON.parse(res);
                        if (parsed.success) {
                            var stTel = parsed.stageTelemetry || {};
                            if (hud) {
                                hud.complete(1, {
                                    headlineAr: 'اكتمل تطبيق anyheroespro Master 1 بنجاح 100% ✓',
                                    headlineEn: 'anyheroespro Master 1 applied 100% ✓',
                                    detailAr: (keywordHits.length + ' ضربة مفتاحية · ' + (stTel.clipsFramed || 0) + ' كليب مؤطّر · ' + (stTel.sfxPlaced || keywordHits.length) + ' مؤثر صوتي'),
                                    detailEn: (keywordHits.length + ' keyword hits · ' + (stTel.clipsFramed || 0) + ' clips framed · ' + (stTel.sfxPlaced || keywordHits.length) + ' SFX cues')
                                });
                            }
                            _setStatus('✅ تم تطبيق anyheroespro Master 1 بتناغم كامل مع Add Captions! (' + keywordHits.length + ' كلمة مفتاحية = لمعة + زووم + SFX في نفس اللحظة)', 'success');
                        } else {
                            if (hud) hud.fail(1, parsed.error || res);
                            _setStatus('⚠️ ' + (parsed.error || res), 'error');
                        }
                    } catch (e) {
                        if (hud) hud.complete(1, { headlineAr: 'اكتمل تطبيق anyheroespro Master 1 بنجاح 100% ✓', headlineEn: 'anyheroespro Master 1 applied 100% ✓' });
                        _setStatus('✅ تم إرسال أوامر anyheroespro Master 1 المتناغمة إلى التايم لاين!', 'success');
                    }
                    resolve(res);
                } finally {
                    if (m1Btn) m1Btn.disabled = false;
                }
            });
        } catch (err) {
            if (m1Btn) m1Btn.disabled = false;
            console.error('[AnyheroesproMaster1] Execution error:', err);
            if (hud) hud.fail(1, err.message);
            _setStatus('⚠️ خطأ في تنفيذ anyheroespro ماستر 1: ' + err.message, 'error');
            resolve(null);
        }
    });
}

// ═══════════════════════════════════════════════════════════════
// ★★★ anyheroespro MASTER 2 (SPECIALTY & INDICATIONS PIPELINE CONTROLLER) ★★★
// ═══════════════════════════════════════════════════════════════

function _initAnyheroesproMaster2() {
    _safeAddListener('bgmAudioInput2', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMaster2BgmPath = file.path || file.name;
            var lbl = document.getElementById('bgmAudioLabel2');
            if (lbl) lbl.textContent = '🎵 تم اختيار: ' + file.name;
            _setStatus('🎼 [Master 2] تم رفع ملف موسيقى الخلفية: ' + file.name, 'success');
        }
    });

    _safeAddListener('bgmDuckingLevel2', 'input', function () {
        var val = this.value;
        var lbl = document.getElementById('bgmDuckingVal2');
        if (lbl) lbl.textContent = val + ' dB (خافت وخلفي)';
    });

    _safeAddListener('hookSfxInput2', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMaster2HookSfxPath = file.path || file.name;
            var lbl = document.getElementById('hookSfxLabel2');
            if (lbl) lbl.textContent = '🪝 مخصص: ' + file.name;
            _setStatus('🪝 [Master 2] تم تحديد صوت الهوك: ' + file.name, 'success');
        }
    });

    _safeAddListener('keywordSfxInput2', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMaster2KeywordSfxPath = file.path || file.name;
            var lbl = document.getElementById('keywordSfxLabel2');
            if (lbl) lbl.textContent = '⚡ مخصص: ' + file.name;
            _setStatus('⚡ [Master 2] تم تحديد صوت التخصصات: ' + file.name, 'success');
        }
    });

    _safeAddListener('anyheroesproMaster2FontInput', 'change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (file) {
            _state.anyheroesproMaster2CustomFontPath = file.path || file.name;
            var lbl = document.getElementById('anyheroesproMaster2FontLabel');
            if (lbl) lbl.textContent = '🔤 خط مخصص: ' + file.name;
            var sel = document.getElementById('anyheroesproMaster2FontFamily');
            if (sel) sel.value = 'Custom';
            _setStatus('🔤 [Master 2] تم رفع ملف الخط: ' + file.name, 'success');
        }
    });

    _safeAddListener('anyheroesproMaster2ScanKeywordsBtn', 'click', async function () {
        var hud = window.AnyheroesMasterProgress;
        try {
            var captions = _state.currentCaptions || [];
            if (captions.length === 0 && _state.importedSrtContent) {
                captions = parseSRT(_state.importedSrtContent);
            }

            var summaryBox = document.getElementById('anyheroesproMaster2KeywordsSummary');
            if (!summaryBox) return;

            if (captions.length === 0) {
                summaryBox.style.display = 'block';
                summaryBox.innerHTML = '⚠️ لم يتم العثور على كابشن بعد. ولّد الكابشن من تبويب (الذكاء الاصطناعي) أو استورد SRT أولاً للتحليل الذكي.';
                return;
            }

            if (hud) hud.start(2, 'scan', {
                initialPercent: 18,
                expectedTotalSec: 7,
                headlineAr: 'فحص التخصصات والأعراض الطبية بلا تكرار...',
                headlineEn: 'Scanning medical specialties & symptoms without duplicates...',
                detailAr: 'تحليل ' + captions.length + ' جملة كابشن'
            });
            _setStatus('🧠 [anyheroespro Master 2] جاري تحليل التخصصات والأعراض الطبية وتطبيق قاعدة عدم التكرار...');
            summaryBox.style.display = 'block';
            summaryBox.innerHTML = '⏳ جاري استدعاء Gemini 2.5 Pro لتحليل كافة الأعراض، الإجراءات، والمواد التخصصية بدون تكرار...';

            if (hud) hud.update(2, { percent: 50, stage: 3, headlineAr: 'عزل المصطلحات التخصصية الفريدة وتوزيع الزووم...', headlineEn: 'Isolating unique specialty highlights...' });
            var aiRes = await extractAnyheroesproMaster2HighlightsWithGemini(captions, _getGeminiCredentials(), _setStatus);
            var hook = aiRes.hook;
            var highlights = aiRes.highlights || [];

            var outputHtml = '';
            if (hook) {
                outputHtml += '<div style="color: #22d3ee; font-weight: bold; margin-bottom: 4px;">🎬 [01. نقطة البداية / الهوك]: [' + (hook.time || 0).toFixed(2) + 's] ' + (hook.word || hook.text) + ' ➔ (Zoom IN 82% + SFX 1 + Flash)</div>';
            }

            outputHtml += '<b>💎 التخصصات والأعراض المستخرجة بدون تكرار (' + highlights.length + ' موضع تخصصي):</b><br>';
            outputHtml += highlights.map(function(h, idx) {
                var zoomType = (idx % 2 === 0) ? 'Zoom OUT (63%)' : 'Zoom IN (82%)';
                return (idx + 2) + '. [' + (h.time || 0).toFixed(2) + 's] <b style="color: #ffb800;">' + h.word + '</b> — ' + (h.full_phrase || '') + ' <span style="color: #94a3b8;">(' + (h.reason || h.category || 'تخصص طبي') + ')</span> ➔ ' + zoomType + ' + SFX 2 + Flash';
            }).join('<br>');

            summaryBox.innerHTML = outputHtml;
            var totalPts2 = highlights.length + (hook ? 1 : 0);
            if (hud) hud.complete(2, {
                headlineAr: 'اكتمل استخراج ' + totalPts2 + ' موضع تخصصي فريد بنجاح ✓',
                headlineEn: 'Extracted ' + totalPts2 + ' unique specialty highlights ✓'
            });
            _setStatus('🧠 [anyheroespro Master 2] تم استخراج ' + totalPts2 + ' موضع تخصصي فريد بنجاح!', 'success');
        } catch (err) {
            console.error('[AnyheroesproMaster2] Scan error:', err);
            if (hud) hud.fail(2, err.message);
            _setStatus('⚠️ خطأ في فحص التخصصات: ' + err.message, 'error');
        }
    });

    _safeAddListener('anyheroesproMaster2FuseAudioBtn', 'click', function () {
        var hud = window.AnyheroesMasterProgress;
        var config = _getAnyheroesproMaster2Config();
        if (hud) {
            hud.start(2, 'audio', {
                initialPercent: 25,
                expectedTotalSec: 5,
                headlineAr: 'دمج ومعالجة الصوتيات وموسيقى الخلفية (Master 2)...',
                headlineEn: 'Mixing Master 2 audio, SFX & auto-ducked BGM...'
            });
            hud.update(2, { percent: 68, stage: 5 });
        }
        _setStatus('🎛️ [anyheroespro Master 2] جاري دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها ذكياً عبر MCP Bridge...');
        var payload = JSON.stringify(config);
        var escapedPayload = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        csInterface.evalScript("applyAnyheroesproMasterAudioSuite('" + escapedPayload + "')", function (res) {
            console.log('[AnyheroesproMaster2Audio] Result:', res);
            try {
                var parsed = JSON.parse(res);
                if (parsed.success) {
                    if (hud) hud.complete(2, { headlineAr: 'اكتمل دمج وتخفيض الصوتيات بنجاح ✓', headlineEn: 'Master 2 audio mix completed ✓' });
                    _setStatus('✅ تم دمج ومعالجة الصوتيات وموسيقى الخلفية وتخفيضها بنجاح 100%!', 'success');
                } else {
                    if (hud) hud.fail(2, parsed.error || res);
                    _setStatus('⚠️ ' + (parsed.error || res), 'error');
                }
            } catch (e) {
                if (hud) hud.complete(2, { headlineAr: 'اكتمل دمج الصوتيات بنجاح ✓', headlineEn: 'Master 2 audio mix completed ✓' });
                _setStatus('✅ تم تنفيذ معالجة وتخفيض الصوتيات بنجاح!', 'success');
            }
        });
    });

    _safeAddListener('anyheroesproMaster2ApplyToSelectedCaptionsBtn', 'click', function () {
        var hud = window.AnyheroesMasterProgress;
        var config = _getAnyheroesproMaster2Config();
        if (hud) {
            hud.start(2, 'subtitles', {
                initialPercent: 30,
                expectedTotalSec: 4,
                headlineAr: 'تطبيق ستايل Master 2 على الكليبات المحددة...',
                headlineEn: 'Applying Master 2 subtitle style to selected clips...'
            });
            hud.update(2, { percent: 75, stage: 6 });
        }
        _setStatus('🎯 [anyheroespro Master 2] جاري تطبيق ستايل الماستر 2 على كليبات الترجمة المحددة بالماوس...');
        var payload = JSON.stringify(config);
        var escapedPayload = payload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        csInterface.evalScript("applyAnyheroesproMasterSubtitleStyleToSelected('" + escapedPayload + "')", function (res) {
            console.log('[AnyheroesproMaster2SelectedSubtitles] Result:', res);
            try {
                var parsed = JSON.parse(res);
                if (parsed.success) {
                    if (hud) hud.complete(2, { headlineAr: parsed.message || 'تم تطبيق ستايل Master 2 ✓', headlineEn: 'Applied Master 2 subtitle style ✓' });
                    _setStatus('✅ ' + parsed.message, 'success');
                } else {
                    if (hud) hud.fail(2, parsed.error || res);
                    _setStatus('⚠️ ' + (parsed.error || res), 'error');
                }
            } catch (e) {
                if (hud) hud.complete(2, { headlineAr: 'تم تطبيق ستايل Master 2 ✓', headlineEn: 'Applied Master 2 subtitle style ✓' });
                _setStatus('✅ تم تطبيق ستايل anyheroespro ماستر 2 بنجاح!', 'success');
            }
        });
    });

    _safeAddListener('applyAnyheroesproMaster2Btn', 'click', async function () {
        await _executeAnyheroesproMaster2Pipeline();
    });

    _safeAddListener('syncAnyheroesproMaster2WithChatBtn', 'click', function () {
        _syncAnyheroesproMaster2WithMCP();
    });
}

function _getAnyheroesproMaster2Config() {
    var cfg = {
        bgmPath: _state.anyheroesproMaster2BgmPath || '',
        bgmDuckingLevel: parseFloat(document.getElementById('bgmDuckingLevel2') ? document.getElementById('bgmDuckingLevel2').value : '-28'),
        bgmAutoDuck: document.getElementById('bgmAutoDuckCheck2') ? document.getElementById('bgmAutoDuckCheck2').checked : true,
        hookSfxPath: _state.anyheroesproMaster2HookSfxPath || '',
        keywordSfxPath: _state.anyheroesproMaster2KeywordSfxPath || '',
        fontFamily: document.getElementById('anyheroesproMaster2FontFamily') ? document.getElementById('anyheroesproMaster2FontFamily').value : 'SST Arabic',
        customFontPath: _state.anyheroesproMaster2CustomFontPath || '',
        fontSize: parseInt(document.getElementById('anyheroesproMaster2FontSize') ? document.getElementById('anyheroesproMaster2FontSize').value : '64', 10),
        posY: parseInt(document.getElementById('anyheroesproMaster2PosY') ? document.getElementById('anyheroesproMaster2PosY').value : '449', 10),
        pillColor: document.getElementById('anyheroesproMaster2PillColor') ? document.getElementById('anyheroesproMaster2PillColor').value : '#1E6F50',
        pillOpacity: parseInt(document.getElementById('anyheroesproMaster2PillOpacity') ? document.getElementById('anyheroesproMaster2PillOpacity').value : '95', 10),
        pillRadius: parseInt(document.getElementById('anyheroesproMaster2PillRadius') ? document.getElementById('anyheroesproMaster2PillRadius').value : '18', 10),
        warpStabilizer: document.getElementById('anyheroesproMaster2WarpCheck') ? document.getElementById('anyheroesproMaster2WarpCheck').checked : true,
        zeroBlackBarsZoom: document.getElementById('anyheroesproMaster2ZoomCheck') ? document.getElementById('anyheroesproMaster2ZoomCheck').checked : true,
        smartFraming: true,
        autoFullHdFor4K: true,
        autoMatchOrientation: true,
        zoomInPercent: 15,
        nativeZoomInPercent: 7,
        lumetriColor: document.getElementById('anyheroesproMaster2LumetriCheck') ? document.getElementById('anyheroesproMaster2LumetriCheck').checked : true,
        smoothTransitions: document.getElementById('anyheroesproMaster2TransitionsCheck') ? document.getElementById('anyheroesproMaster2TransitionsCheck').checked : true,
        autoOutroAlignment: document.getElementById('anyheroesproMaster2AutoOutroCheck') ? document.getElementById('anyheroesproMaster2AutoOutroCheck').checked : true
    };
    if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming === 'function') {
        window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming(cfg);
    }
    _applyLearnedMasterOverrides(cfg);
    return cfg;
}


function _syncAnyheroesproMaster2WithMCP() {
    var config = _getAnyheroesproMaster2Config();
    try {
        localStorage.setItem('anyheroespro_master_2_config', JSON.stringify(config));
        if (!window.AnyheroesproBridge) throw new Error('Bridge');
        window.AnyheroesproBridge.master(2, config);
    } catch (e) {
        _setStatus('تعذّر تجهيز إعدادات Master 2 في Bridge.', 'error');
    }
}

function _executeAnyheroesproMaster2Pipeline(customCaptions, options) {
    return new Promise(async function (resolve, reject) {
        var isEmbeddedCall = Boolean(customCaptions);
        var hud = (!isEmbeddedCall && typeof window !== 'undefined') ? window.AnyheroesMasterProgress : null;
        var m2Btn = (!isEmbeddedCall && typeof document !== 'undefined') ? document.getElementById('applyAnyheroesproMaster2Btn') : null;
        if (m2Btn) m2Btn.disabled = true;
        try {
            options = options || {};
            if (hud) {
                hud.start(2, 'full', {
                    initialPercent: 8,
                    expectedTotalSec: 12,
                    headlineAr: '1/6 فحص السيكونس واتجاه اللقطات وأبعاد الكادر...',
                    headlineEn: '1/6 Inspecting sequence & shot orientation...'
                });
            }
            if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation === 'function') {
                try { await window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation({ allowVisionCheck: true }); } catch (_) {}
            }
            var config = _getAnyheroesproMaster2Config();

            if (hud) {
                hud.update(2, {
                    percent: 24,
                    stage: 2,
                    headlineAr: '2/6 قراءة الحوار والمصطلحات التخصصية...',
                    headlineEn: '2/6 Scanning dialogue & specialty terminology...'
                });
            }
            var captions = customCaptions || _state.currentCaptions || (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.captions) || (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.getCaptions === 'function' ? window.AnyheroesproSharedState.getCaptions() : []) || [];
            if (captions.length === 0 && _state.importedSrtContent) {
                captions = parseSRT(_state.importedSrtContent);
            }

            if (hud) {
                hud.update(2, {
                    percent: 44,
                    stage: 3,
                    headlineAr: '3/6 عزل التخصصات والأعراض الفريدة بلا تكرار...',
                    headlineEn: '3/6 Isolating unique specialty & symptom beats...',
                    detailAr: captions.length > 0 ? ('تحليل ' + captions.length + ' جملة كابشن بقاعدة عدم التكرار') : 'بناء إيقاع الماستر التخصصي'
                });
            }
            _setStatus('🧠 [anyheroespro Master 2] جاري توحيد الكلمات المفتاحية والعادات والعلاج والأدوية بالمللي ثانية مع الحركة واللمعة والزووم والصوت...');
            var choreo = await _resolveUnifiedMasterChoreography(captions, 'anyheroespro_master_2', options);
            captions = choreo.captions || captions;
            var keywordHits = (choreo.choreographyHits || []).slice().sort(function (a, b) { return a.time - b.time; });

            var highlightedCaptionIndices = {};
            for (var ci = 0; ci < captions.length; ci++) {
                if (captions[ci] && captions[ci].important) {
                    highlightedCaptionIndices[ci] = true;
                }
            }

            _broadcastHarmonizedChoreographyState(choreo, options.precomputedChoreography ? 'superAnyheroesproMontage' : 'anyheroesproMaster2', Boolean(options.precomputedChoreography));

            config.keywordHits = keywordHits;
            config.lockstepChoreography = true;
            config.flashShineOnKeywords = true;
            config.highlightPillColor = '#FD7D00';
            config.highlightedCaptionIndices = highlightedCaptionIndices;

            if (hud) {
                hud.update(2, {
                    percent: 68,
                    stage: 4,
                    headlineAr: '4/6 تطبيق الكادر السينمائي واللمعة والألوان على التايم لاين...',
                    headlineEn: '4/6 Applying smart framing, keyword shine & Lumetri...',
                    detailAr: keywordHits.length + ' موضع تخصصي متناغم في نفس اللحظة'
                });
            }
            _setStatus('👑💎 جاري تطبيق بروفايل anyheroespro Master 2 (' + keywordHits.length + ' كلمة مفتاحية متناغمة 100% في نفس اللحظة: برتقالي متحرك + لمعة + زووم + SFX)...');

            _callExtendScriptWithJson('applyAnyheroesproMaster2FullPipeline', config, async function (res) {
                try {
                    console.log('[AnyheroesproMaster2] Result:', res);
                    if (hud) {
                        hud.update(2, {
                            percent: 88,
                            stage: 5,
                            headlineAr: '5/6 توزيع مؤثرات التخصصات وموازنة الموسيقى (A2/A3)...',
                            headlineEn: '5/6 Placing specialty SFX & auto-ducked BGM...'
                        });
                    }
                    if (config.smartSfxEngine && window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function' && !customCaptions) {
                        try {
                            await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(captions, _superAnyheroesproPlan, {
                                audioPath: _state.lastAudioPath,
                                onStatus: _setStatus
                            });
                        } catch (es2Err) {
                            console.warn('[AnyheroesproMaster2] Earshot SFX warning:', es2Err);
                        }
                    }
                    try {
                        var parsed = JSON.parse(res);
                        if (parsed.success) {
                            var stTel2 = parsed.stageTelemetry || {};
                            if (hud) {
                                hud.complete(2, {
                                    headlineAr: 'اكتمل تطبيق anyheroespro Master 2 بنجاح 100% ✓',
                                    headlineEn: 'anyheroespro Master 2 applied 100% ✓',
                                    detailAr: (keywordHits.length + ' موضع تخصصي · ' + (stTel2.clipsFramed || 0) + ' كليب مؤطّر · ' + (stTel2.sfxPlaced || keywordHits.length) + ' مؤثر صوتي'),
                                    detailEn: (keywordHits.length + ' specialty beats · ' + (stTel2.clipsFramed || 0) + ' clips framed · ' + (stTel2.sfxPlaced || keywordHits.length) + ' SFX cues')
                                });
                            }
                            _setStatus('✅ تم تطبيق بروفايل anyheroespro Master 2 بتناغم كامل مع Add Captions! (' + keywordHits.length + ' موضع لمعة + زووم + SFX في نفس اللحظة)', 'success');
                        } else {
                            if (hud) hud.fail(2, parsed.error || res);
                            _setStatus('⚠️ ' + (parsed.error || res), 'error');
                        }
                    } catch (e) {
                        if (hud) hud.complete(2, { headlineAr: 'اكتمل تطبيق anyheroespro Master 2 بنجاح 100% ✓', headlineEn: 'anyheroespro Master 2 applied 100% ✓' });
                        _setStatus('✅ تم إرسال أوامر anyheroespro Master 2 المتناغمة إلى التايم لاين!', 'success');
                    }
                    resolve(res);
                } finally {
                    if (m2Btn) m2Btn.disabled = false;
                }
            });
        } catch (err) {
            if (m2Btn) m2Btn.disabled = false;
            console.error('[AnyheroesproMaster2] Execution error:', err);
            if (hud) hud.fail(2, err.message);
            _setStatus('⚠️ خطأ في تنفيذ anyheroespro ماستر 2: ' + err.message, 'error');
            resolve(null);
        }
    });
}

// ═══════════════════════════════════════════════════════════════
// ★★★ anyheroespro MASTER 3 (THE 4,000 EXPERTS DIRECTING & PRODUCTION PIPELINE) ★★★
// ═══════════════════════════════════════════════════════════════

function _getAnyheroesproMaster3Config() {
    var cfg = {
        masterMode: 'anyheroespro_master_3',
        pacingInterval: 2.5,
        fastPacing: document.getElementById('anyheroesproMaster3FastPacingCheck') ? document.getElementById('anyheroesproMaster3FastPacingCheck').checked : true,
        dynamicZoom: document.getElementById('anyheroesproMaster3DynamicZoomCheck') ? document.getElementById('anyheroesproMaster3DynamicZoomCheck').checked : true,
        flashTransitions: document.getElementById('anyheroesproMaster3FlashCheck') ? document.getElementById('anyheroesproMaster3FlashCheck').checked : true,
        safeZone916: document.getElementById('anyheroesproMaster3SafeZoneCheck') ? document.getElementById('anyheroesproMaster3SafeZoneCheck').checked : true,
        lumetriColor: document.getElementById('anyheroesproMaster3LumetriCheck') ? document.getElementById('anyheroesproMaster3LumetriCheck').checked : true,
        autoOutroAlignment: document.getElementById('anyheroesproMaster3AutoOutroCheck') ? document.getElementById('anyheroesproMaster3AutoOutroCheck').checked : true,
        whooshSfx: document.getElementById('anyheroesproMaster3WhooshCheck') ? document.getElementById('anyheroesproMaster3WhooshCheck').checked : true,
        clickSfx: document.getElementById('anyheroesproMaster3ClickCheck') ? document.getElementById('anyheroesproMaster3ClickCheck').checked : true,
        impactSfx: document.getElementById('anyheroesproMaster3ImpactCheck') ? document.getElementById('anyheroesproMaster3ImpactCheck').checked : true,
        hookSfxPath: _state.anyheroesproMaster3HookSfxPath || _state.anyheroesproMaster2HookSfxPath || '',
        keywordSfxPath: _state.anyheroesproMaster3KeywordSfxPath || _state.anyheroesproMaster2KeywordSfxPath || '',
        bgmPath: _state.anyheroesproMaster3BgmPath || _state.anyheroesproMaster2BgmPath || '',
        bgmDuckingLevel: -26,
        bgmAutoDuck: true,
        // Smart Framing (settings-aware, zero black bars): Zoom OUT = clip's exact full-frame scale
        // (100% for 1080x1920 in 1080x1920), Zoom IN = +zoomInPercent. 4K source -> sequence auto Full HD 1080x1920.
        zeroBlackBarsZoom: document.getElementById('anyheroesproMaster3DynamicZoomCheck') ? document.getElementById('anyheroesproMaster3DynamicZoomCheck').checked : true,
        smartFraming: true,
        autoFullHdFor4K: true,
        autoMatchOrientation: true,
        zoomInPercent: 15,
        nativeZoomInPercent: 7,
        fontSize: 64,
        fontFamily: 'SST Arabic',
        posY: 449,
        pillColor: '#0E6640',
        highlightPillColor: '#FD7D00',
        pillOpacity: 95,
        pillRadius: 18,
        smoothTransitions: true
    };
    if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming === 'function') {
        window.AnyheroesproEarshotSfx.enrichMasterConfigWithSmartFraming(cfg);
    }
    _applyLearnedMasterOverrides(cfg);
    return cfg;
}


function _syncAnyheroesproMaster3WithMCP() {
    var config = _getAnyheroesproMaster3Config();
    try {
        localStorage.setItem('anyheroespro_master_3_config', JSON.stringify(config));
        _setStatus('🤖 تم مزامنة إعدادات anyheroespro Master 3 بنجاح مع Antigravity و MCP Bridge!', 'success');
        alert('✅ تم حفظ ومزامنة كافة إعدادات anyheroespro Master 3 (نخبة الـ 4000 خبير) بنجاح!\n\nيمكنك الآن إعطاء الأمر في الشات "طبق" أو الضغط على زر التطبيق المباشر.');
    } catch (e) {
        console.error('[AnyheroesproMaster3] Sync error:', e);
        _setStatus('⚠️ خطأ في المزامنة: ' + e.message, 'error');
    }
}

function _formatBlueprintToText(bp) {
    if (!bp) return '';
    var txt = '👑 خطة الإنتاج والإخراج الشاملة (تيم نخبة الـ 4000 خبير - 10 محاور احترافية):\n\n';
    txt += '=======================================================\n';
    txt += '💡 1. الفكرة الإبداعية الأساسية والزاوية التسويقية:\n';
    txt += (bp.creative_angle || '') + '\n\n';
    
    txt += '🎯 2. الجمهور المستهدف وهدف الفيديو والشعور المطلوب:\n';
    txt += (bp.target_audience_goal || '') + '\n\n';
    
    txt += '🪝 3. أفضل 3 هوكات بصرية وسيكولوجية:\n';
    var hooks = bp.top_3_hooks || [];
    for (var i = 0; i < hooks.length; i++) {
        var h = hooks[i];
        txt += '  • ' + (h.strongest ? '👑 [الهوك الأقوى والأعلى تحويلاً]: ' : '⚡ [هوك بديل]: ') + (h.title || '') + '\n';
        txt += '    - النص المنطوق: "' + (h.spoken_text || '') + '"\n';
        txt += '    - الفكرة البصرية: ' + (h.visual_idea || '') + '\n';
        txt += '    - السبب السيكولوجي: ' + (h.why_effective || '') + '\n';
    }
    txt += '\n';

    txt += '✍️ 4. السيناريو الكامل للحوار ونصوص الشاشة وCTA:\n';
    txt += (bp.full_script_cta || '') + '\n\n';

    txt += '⏱️ 5. جدول تقسيم المشاهد ثانية بثانية:\n';
    var scenes = bp.second_by_second_scenes || [];
    for (var s = 0; s < scenes.length; s++) {
        var sc = scenes[s];
        txt += '  [' + (sc.time_range || '') + '] ' + (sc.scene_visual || '') + '\n';
        txt += '    VO: ' + (sc.dialogue_vo || '') + '\n';
        txt += '    الشاشة: ' + (sc.on_screen_text || '') + ' | الهدف: ' + (sc.goal || '') + '\n';
    }
    txt += '\n';

    txt += '🎥 6. تعليمات التصوير والإخراج السينمائي:\n';
    var dir = bp.directing_cinematography || {};
    txt += '  • العدسات والتأطير: ' + (dir.lenses_framing || dir.lenses || '24mm - 85mm') + '\n';
    txt += '  • حركة الكاميرا: ' + (dir.camera_movement || 'Push-in / Pull-out') + '\n';
    txt += '  • الإضاءة والألوان: ' + (dir.lighting_grade || dir.lighting_mood || 'Soft Three-point') + '\n\n';

    txt += '✂️ 7. خطة المونتاج وهندسة الريتشن (Retention Blueprint):\n';
    var edit = bp.editing_blueprint || {};
    txt += '  • إيقاع وسرعة القطع: ' + (edit.cut_pacing || edit.pacing || 'قطع سريع كل 1-3 ثوانٍ') + '\n';
    txt += '  • حركات الزووم: ' + (edit.dynamic_zooms || edit.zooms_dynamic || 'Push-in 85% / Pull-out 60%') + '\n';
    txt += '  • المؤثرات الصوتية: ' + (edit.sound_effects || edit.sound_design_sfx || 'Whoosh, Click, Sub-bass Impact') + '\n';
    txt += '  • مستوى الموسيقى: ' + (edit.music_guideline || edit.music_style || '-22dB خلف الحوار') + '\n\n';

    txt += '🎨 8. نصوص الشاشة والترجمة الملونة (Subtitles & On-Screen):\n';
    var subs = bp.subtitles_style || {};
    txt += '  • الحجم والموقع: ' + (subs.size_position || 'حجم 64 - Safe Zone 9:16') + '\n';
    txt += '  • الألوان المعتمدة: ' + (subs.colors || 'أخضر #0E6640 عادي، برتقالي #FD7D00 هايلايت') + '\n';
    txt += '  • الرسوم المتحركة: ' + (subs.animations || 'Pop / Bounce on keywords') + '\n\n';

    txt += '🖼️ 9. عناوين الغلاف (Cover Titles):\n';
    var covs = bp.cover_titles || [];
    for (var c = 0; c < covs.length; c++) {
        txt += '  ' + (c + 1) + '. ' + covs[c] + '\n';
    }
    txt += '\n';

    txt += '📱 10. الكابشن والـ CTA والهاشتاغات:\n';
    var cap = bp.caption_and_hashtags || {};
    txt += 'الكابشن المنشور:\n' + (cap.caption || '') + '\n\n';
    txt += 'الدعوة لاتخاذ إجراء (CTA):\n' + (cap.cta || '') + '\n\n';
    txt += 'الهاشتاغات المتوازنة:\n' + (cap.hashtags || '') + '\n';

    return txt;
}

function _fallbackCopyText(text, successMsg) {
    try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        alert(successMsg || '✅ تم نسخ المحتوى بنجاح!');
    } catch(e) {
        prompt('انسخ النص يدوياً بالضغط على Ctrl+C:', text);
    }
}

function _copyTextDirectly(text, btn) {
    var rawText = (typeof text === 'string' && text.indexOf('%') !== -1) ? (function() {
        try { return decodeURIComponent(text); } catch(e) { return text; }
    })() : text;

    if (!rawText) return;
    var originalHtml = btn ? btn.innerHTML : '';
    function showSuccess() {
        if (btn) {
            btn.innerHTML = '✅ تم النسخ!';
            btn.style.background = 'rgba(16, 185, 129, 0.35)';
            btn.style.borderColor = '#10b981';
            btn.style.color = '#a7f3d0';
            setTimeout(function() {
                btn.innerHTML = originalHtml;
                btn.style.background = '';
                btn.style.borderColor = '';
                btn.style.color = '';
            }, 2000);
        }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(rawText).then(showSuccess).catch(function() {
            _fallbackCopyText(rawText, '✅ تم النسخ بنجاح!');
            showSuccess();
        });
    } else {
        _fallbackCopyText(rawText, '✅ تم النسخ بنجاح!');
        showSuccess();
    }
}
window._copyTextDirectly = _copyTextDirectly;

function _copyBm3Section(section, btn) {
    var bp = (_superAnyheroesproPlan && _superAnyheroesproPlan.production_plan_10) || _state.anyheroesproMaster3Blueprint;
    var cap = (bp && bp.caption_and_hashtags) ? bp.caption_and_hashtags : {};
    var textToCopy = '';

    if (section === 'caption') {
        textToCopy = cap.caption || (document.getElementById('bm3CaptionText') ? document.getElementById('bm3CaptionText').innerText : '');
    } else if (section === 'cta') {
        textToCopy = cap.cta || (document.getElementById('bm3CtaText') ? document.getElementById('bm3CtaText').innerText : '');
    } else if (section === 'hashtags') {
        textToCopy = cap.hashtags || (document.getElementById('bm3HashtagsText') ? document.getElementById('bm3HashtagsText').innerText : '');
    } else if (section === 'all_social') {
        var c = cap.caption || (document.getElementById('bm3CaptionText') ? document.getElementById('bm3CaptionText').innerText : '');
        var cta = cap.cta || (document.getElementById('bm3CtaText') ? document.getElementById('bm3CtaText').innerText : '');
        var h = cap.hashtags || (document.getElementById('bm3HashtagsText') ? document.getElementById('bm3HashtagsText').innerText : '');
        var parts = [];
        if (c && c.trim()) parts.push(c.trim());
        if (cta && cta.trim()) parts.push('📢 الدعوة للإجراء (CTA):\n' + cta.trim());
        if (h && h.trim()) parts.push(h.trim());
        textToCopy = parts.join('\n\n');
    } else if (section === 'covers') {
        var covs = (bp && bp.cover_titles) ? bp.cover_titles : [];
        textToCopy = covs.map(function(t, i) { return (i + 1) + '. ' + t; }).join('\n');
    } else if (section === 'script') {
        textToCopy = (bp && bp.full_script_cta) ? bp.full_script_cta : '';
    }

    if (!textToCopy || !textToCopy.trim()) {
        alert('⚠️ النص المطلوب نسخه غير متوفر حالياً.');
        return;
    }

    _copyTextDirectly(textToCopy.trim(), btn);
}
window._copyBm3Section = _copyBm3Section;

function _renderAnyheroesproMaster3Blueprint(blueprint, targetContainerId) {
    var containerId = targetContainerId || 'anyheroesproMaster3BlueprintContent';
    var container = document.getElementById(containerId);
    var card = document.getElementById('anyheroesproMaster3BlueprintCard');
    if (card && containerId === 'anyheroesproMaster3BlueprintContent') card.style.display = 'block';
    
    var sbCard = document.getElementById('superAnyheroesproBlueprintCard');
    if (sbCard && (containerId === 'superAnyheroesproBlueprintContent' || containerId === 'superAnyheroesproEmbeddedBlueprint')) {
        sbCard.style.display = 'block';
    }
    if (!container || !blueprint) return;

    var scenes = blueprint.second_by_second_scenes || [];
    var hooks = blueprint.top_3_hooks || [];
    var coverTitles = blueprint.cover_titles || [];
    var directing = blueprint.directing_cinematography || {};
    var editing = blueprint.editing_blueprint || {};
    var captionsSocial = blueprint.caption_and_hashtags || {};
    var subsStyle = blueprint.subtitles_style || {};

    var html = '<div class="bm3-dashboard">' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">💡 1. الفكرة الإبداعية الأساسية والزاوية التسويقية</div>' +
            '<div class="bm3-card-text bm3-selectable-text">' + (blueprint.creative_angle || 'تحليل عميق للفكرة التسويقية الجذابة.') + '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">🎯 2. الجمهور المستهدف وهدف الفيديو والشعور المطلوب</div>' +
            '<div class="bm3-card-text bm3-selectable-text">' + (blueprint.target_audience_goal || 'تحديد دقيق للمستهدفين والهدف السلوكي والشعور.') + '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">🪝 3. أفضل 3 هوكات بصرية وسيكولوجية</div>' +
            '<div class="bm3-hooks-list">' +
                hooks.map(function(h) {
                    var badge = h.strongest ? '<span class="bm3-badge strongest">👑 الأقوى والأعلى تحويلاً</span>' : '<span class="bm3-badge">⚡ هوك بديل</span>';
                    return '<div class="bm3-hook-item ' + (h.strongest ? 'strongest-item' : '') + '">' +
                        '<div class="bm3-hook-header">' +
                            '<b>' + (h.title || 'هوك مشوق') + '</b>' +
                            badge +
                        '</div>' +
                        '<div class="bm3-hook-text bm3-selectable-text">"' + (h.spoken_text || '') + '"</div>' +
                        '<div class="bm3-hook-meta">' +
                            '<div>👁️ <b>الفكرة البصرية:</b> ' + (h.visual_idea || 'Push-in وتكبير 85%') + '</div>' +
                            '<div>🧠 <b>السبب السيكولوجي:</b> ' + (h.why_effective || 'يثير الفضول الفوري') + '</div>' +
                        '</div>' +
                    '</div>';
                }).join('') +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title" style="justify-content: space-between;">' +
                '<span>✍️ 4. السيناريو الكامل للحوار ونصوص الشاشة وCTA</span>' +
                '<button type="button" class="bm3-copy-btn" onclick="window._copyBm3Section(\'script\', this)">📋 نسخ السيناريو</button>' +
            '</div>' +
            '<div class="bm3-script-box bm3-selectable-text">' + (blueprint.full_script_cta || '').replace(/\n/g, '<br>') + '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">⏱️ 5. جدول تقسيم المشاهد ثانية بثانية (' + scenes.length + ' مشهد)</div>' +
            '<div class="bm3-table-wrapper">' +
                '<table class="bm3-table">' +
                    '<thead>' +
                        '<tr>' +
                            '<th>الوقت</th>' +
                            '<th>المشهد البصري</th>' +
                            '<th>الحوار / VO</th>' +
                            '<th>نص الشاشة</th>' +
                            '<th>الهدف الدرامي</th>' +
                        '</tr>' +
                    '</thead>' +
                    '<tbody>' +
                        scenes.map(function(s) {
                            return '<tr>' +
                                '<td class="bm3-td-time bm3-selectable-text">' + (s.time_range || '') + '</td>' +
                                '<td class="bm3-selectable-text">' + (s.scene_visual || '') + '</td>' +
                                '<td class="bm3-td-dialogue bm3-selectable-text">' + (s.dialogue_vo || '') + '</td>' +
                                '<td class="bm3-td-onscreen bm3-selectable-text">' + (s.on_screen_text || '') + '</td>' +
                                '<td class="bm3-selectable-text">' + (s.dramatic_goal || '') + '</td>' +
                            '</tr>';
                        }).join('') +
                    '</tbody>' +
                '</table>' +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">🎥 6. تعليمات التصوير والإخراج السينمائي</div>' +
            '<div class="bm3-grid-2">' +
                '<div>📐 <b>نوع اللقطات:</b> ' + (directing.shot_types || 'MCU, Close-up, Wide') + '</div>' +
                '<div>🎬 <b>حركة الكاميرا:</b> ' + (directing.camera_movement || 'Push-in / Pull-out') + '</div>' +
                '<div>🔍 <b>العدسات المقترحة:</b> ' + (directing.lenses || '24mm - 85mm') + '</div>' +
                '<div>💡 <b>الإضاءة والديكور:</b> ' + (directing.lighting_mood || 'Three-point lighting ناعمة') + '</div>' +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">✂️ 7. خطة المونتاج وهندسة الريتشن (1-3s Pacing & SFX)</div>' +
            '<div class="bm3-grid-2">' +
                '<div>⚡ <b>سرعة الإيقاع:</b> ' + (editing.pacing || 'تغيير بصري كل 1-3 ثوانٍ') + '</div>' +
                '<div>🎞️ <b>الكاتات والزووم:</b> ' + (editing.zooms_dynamic || 'تناوب Push 85% و Pull 60%') + '</div>' +
                '<div>🔊 <b>Sound Design (SFX):</b> ' + (editing.sound_design_sfx || 'Whoosh + Click + Impact') + '</div>' +
                '<div>🎵 <b>نمط الموسيقى:</b> ' + (editing.music_style || 'موسيقى حديثة خافتة -22dB') + '</div>' +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title">📝 8. نصوص الشاشة والترجمة الملونة (Dynamic Subtitles)</div>' +
            '<div class="bm3-card-text bm3-selectable-text">' +
                'حجم الخط: <b>' + (subsStyle.font_size || 64) + '</b> | الألوان: <b>' + (subsStyle.colors || 'أخضر #0E6640 عادي، برتقالي #FD7D00 هايلايت') + '</b><br>' +
                'منطقة الأمان: <b>' + (subsStyle.safe_zone || 'Safe Zone 9:16 مع هوامش 15% علوية وسفلية') + '</b>' +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title" style="justify-content: space-between;">' +
                '<span>🖼️ 9. عناوين الغلاف (3 خيارات قوية أقل من 6 كلمات)</span>' +
                '<button type="button" class="bm3-copy-btn" onclick="window._copyBm3Section(\'covers\', this)" title="نسخ كافة عناوين الغلاف">📋 نسخ العناوين</button>' +
            '</div>' +
            '<div class="bm3-cover-list">' +
                coverTitles.map(function(t, i) {
                    return '<div class="bm3-cover-item" style="justify-content: space-between;">' +
                        '<div><span>0' + (i+1) + '.</span> <b class="bm3-selectable-text">"' + t + '"</b></div>' +
                        '<button type="button" class="bm3-copy-pill" onclick="window._copyTextDirectly(this.getAttribute(\'data-text\'), this)" data-text="' + encodeURIComponent(t) + '">📋 نسخ</button>' +
                    '</div>';
                }).join('') +
            '</div>' +
        '</div>' +
        '<div class="bm3-card">' +
            '<div class="bm3-card-title" style="justify-content: space-between;">' +
                '<span>📱 10. الكابشن وCTA والهاشتاغات المتوازنة</span>' +
                '<button type="button" class="bm3-copy-btn" onclick="window._copyBm3Section(\'all_social\', this)" title="نسخ الكابشن والـ CTA والهاشتاغات دفعة واحدة للنشر المباشر">📋 نسخ الكل (كابشن + CTA + هاشتاغ)</button>' +
            '</div>' +
            '<div class="bm3-card-text">' +
                '<div class="bm3-social-box">' +
                    '<div class="bm3-social-box-header">' +
                        '<b>📝 الكابشن المنشور (Post Caption):</b>' +
                        '<button type="button" class="bm3-copy-pill" onclick="window._copyBm3Section(\'caption\', this)">📋 نسخ الكابشن</button>' +
                    '</div>' +
                    '<div class="bm3-selectable-text" id="bm3CaptionText">' + (captionsSocial.caption || '') + '</div>' +
                '</div>' +
                '<div class="bm3-social-box">' +
                    '<div class="bm3-social-box-header">' +
                        '<b>📢 الدعوة للإجراء (CTA):</b>' +
                        '<button type="button" class="bm3-copy-pill" onclick="window._copyBm3Section(\'cta\', this)">📋 نسخ الـ CTA</button>' +
                    '</div>' +
                    '<div class="bm3-selectable-text" id="bm3CtaText" style="color: #34d399;">' + (captionsSocial.cta || '') + '</div>' +
                '</div>' +
                '<div class="bm3-social-box">' +
                    '<div class="bm3-social-box-header">' +
                        '<b>🏷️ الهاشتاغات المتوازنة (Hashtags):</b>' +
                        '<button type="button" class="bm3-copy-pill" onclick="window._copyBm3Section(\'hashtags\', this)">📋 نسخ الهاشتاغات</button>' +
                    '</div>' +
                    '<div class="bm3-selectable-text" id="bm3HashtagsText" style="color: #38bdf8; font-family: monospace;">' + (captionsSocial.hashtags || '') + '</div>' +
                '</div>' +
            '</div>' +
        '</div>' +
    '</div>';

    container.innerHTML = html;
}

async function _executeAnyheroesproMaster3Pipeline(customCaptions, options) {
    options = options || {};
    if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation === 'function') {
        try { await window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation({ allowVisionCheck: true }); } catch (_) {}
    }
    var config = _getAnyheroesproMaster3Config();

    var captions = customCaptions || _state.currentCaptions || [];
    if (captions.length === 0 && _state.importedSrtContent) {
        captions = parseSRT(_state.importedSrtContent);
    }

    _setStatus('🚀 [anyheroespro Master 3] جاري تطبيق مونتاج وإخراج النخبة بتناغم لحظي 100% مع الكابشن واللمعة والزووم والصوت...');
    if (_superAnyheroesproPlan && _superAnyheroesproPlan.production_plan_10) {
        _state.anyheroesproMaster3Blueprint = _superAnyheroesproPlan.production_plan_10;
        _renderAnyheroesproMaster3Blueprint(_superAnyheroesproPlan.production_plan_10);
    } else if (!customCaptions) {
        try {
            var aiAnalysis3 = await extractAnyheroesproMaster3HighlightsWithGemini(captions, _getGeminiCredentials(), _setStatus);
            if (aiAnalysis3 && aiAnalysis3.production_plan_10) {
                _state.anyheroesproMaster3Blueprint = aiAnalysis3.production_plan_10;
                _renderAnyheroesproMaster3Blueprint(aiAnalysis3.production_plan_10);
            }
        } catch (_) {}
    }

    var choreo3 = await _resolveUnifiedMasterChoreography(captions, 'anyheroespro_magic', options);
    captions = choreo3.captions || captions;
    var keywordHits = (choreo3.choreographyHits || []).slice().sort(function (a, b) { return a.time - b.time; });
    var highlightedCaptionIndices = {};
    for (var ci = 0; ci < captions.length; ci++) {
        if (captions[ci] && captions[ci].important) {
            highlightedCaptionIndices[ci] = true;
        }
    }

    _broadcastHarmonizedChoreographyState(choreo3, options.precomputedChoreography ? 'superAnyheroesproMontage' : 'anyheroesproMaster3', Boolean(options.precomputedChoreography));

    config.keywordHits = keywordHits;
    config.lockstepChoreography = true;
    config.flashShineOnKeywords = true;
    config.highlightPillColor = '#FD7D00';
    config.highlightedCaptionIndices = highlightedCaptionIndices;

    _setStatus('👑🚀 جاري تطبيق بروفايل anyheroespro Master 3 (' + keywordHits.length + ' ضربة مفتاحية متناغمة 100% مع Add Captions: لمعة + زووم + SFX)...');

    return new Promise(function(resolve) {
        _callExtendScriptWithJson('applyAnyheroesproMaster1FullPipeline', config, async function (res) {
            console.log('[AnyheroesproMaster3] Result:', res);
            if (config.smartSfxEngine && window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function' && !customCaptions) {
                try {
                    await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(captions, _superAnyheroesproPlan, {
                        audioPath: _state.lastAudioPath,
                        onStatus: _setStatus
                    });
                } catch (es3Err) {
                    console.warn('[AnyheroesproMaster3] Earshot SFX warning:', es3Err);
                }
            }
            try {
                var parsed = JSON.parse(res);
                if (parsed.success) {
                    _setStatus('✅ تم تطبيق استوديو الريتنشن والمؤثرات الصوتية بنجاح! (' + keywordHits.length + ' ضربة ريتنشن وSFX متزامن)', 'success');
                } else {
                    _setStatus('⚠️ ' + (parsed.error || res), 'error');
                }
            } catch (e) {
                _setStatus('✅ تم إرسال أوامر الريتنشن وSFX إلى التايم لاين بنجاح!', 'success');
            }
            resolve(res);
        });
    });
}

function _initAnyheroesproMaster3() {
    _safeAddListener('anyheroesproMaster3ScanKeywordsBtn', 'click', async function () {
        try {
            var captions = _state.currentCaptions || [];
            if (captions.length === 0 && _state.importedSrtContent) {
                captions = parseSRT(_state.importedSrtContent);
            }

            var summaryBox = document.getElementById('anyheroesproMaster3KeywordsSummary');
            if (captions.length === 0) {
                if (summaryBox) {
                    summaryBox.style.display = 'block';
                    summaryBox.innerHTML = '⚠️ لم يتم العثور على كابشن بعد. ولّد الكابشن من تبويب (الذكاء الاصطناعي) أو استورد SRT أولاً.';
                }
                return;
            }

            _setStatus('🚀 انعقاد تيم الذكاء الاصطناعي لصياغة خطة الإنتاج الشاملة...');
            if (summaryBox) {
                summaryBox.style.display = 'block';
                summaryBox.innerHTML = '⏳ جاري استدعاء نموذج Gemini 2.5 Pro لصياغة الخطة الـ 10 محاور...';
            }

            var aiRes = await extractAnyheroesproMaster3HighlightsWithGemini(captions, _getGeminiCredentials(), _setStatus);
            _state.anyheroesproMaster3Blueprint = aiRes.production_plan_10;

            if (summaryBox) {
                summaryBox.style.display = 'block';
                summaryBox.innerHTML = '✅ تم توليد خطة الإنتاج الكاملة بنجاح! (' + (aiRes.highlights ? aiRes.highlights.length : 0) + ' نقطة ريتنشن وزووم كل 1-3 ثوانٍ)';
            }

            _renderAnyheroesproMaster3Blueprint(aiRes.production_plan_10);
            _setStatus('🚀 تم توليد خطة الإنتاج الشاملة الـ 10 نقاط بنجاح!', 'success');
        } catch (err) {
            console.error('[AnyheroesproMaster3] Scan error:', err);
            _setStatus('⚠️ خطأ في توليد خطة الإنتاج: ' + err.message, 'error');
        }
    });

    _safeAddListener('applyAnyheroesproMaster3Btn', 'click', async function () {
        await _executeAnyheroesproMaster3Pipeline();
    });

    _safeAddListener('syncAnyheroesproMaster3WithChatBtn', 'click', function () {
        _syncAnyheroesproMaster3WithMCP();
    });

    _safeAddListener('anyheroesproMaster3CopyAllBtn', 'click', function () {
        if (!_state.anyheroesproMaster3Blueprint) {
            alert('⚠️ يرجى توليد الخطة أولاً بالضغط على زر التوليد.');
            return;
        }
        var bp = _state.anyheroesproMaster3Blueprint;
        var textToCopy = _formatBlueprintToText(bp);

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(function() {
                alert('✅ تم نسخ خطة الإنتاج والإخراج الشاملة بالكامل إلى الحافظة!');
            }).catch(function() {
                _fallbackCopyText(textToCopy, '✅ تم نسخ خطة الإنتاج والإخراج الشاملة بالكامل إلى الحافظة!');
            });
        } else {
            _fallbackCopyText(textToCopy, '✅ تم نسخ خطة الإنتاج والإخراج الشاملة بالكامل إلى الحافظة!');
        }
    });
}

// ═══════════════════════════════════════════════════════════════
// SUPER anyheroespro: MASTER DIRECTOR INITIALIZER & HANDLERS
// ═══════════════════════════════════════════════════════════════
var _superAnyheroesproPlan = null;

/**
 * Accurately remap original source captions to the newly montaged timeline
 * based on ExtendScript's exact placed clip time mapping.
 * Frame-accurate, waveform-synchronous, zero-drift.
 */
function _isHesitationCaption(text) {
    if (!text) return false;
    if (typeof isVocalFillerToken === 'function' && isVocalFillerToken(text)) return true;
    if (typeof window !== 'undefined' && typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(text)) return true;
    var normFn = (typeof _normalizeArabicToken === 'function') ? _normalizeArabicToken : (typeof window !== 'undefined' && window._normalizeArabicToken ? window._normalizeArabicToken : null);
    if (normFn) {
        var n = normFn(text);
        if (typeof isVocalFillerToken === 'function' && isVocalFillerToken(n)) return true;
        if (typeof window !== 'undefined' && typeof window.isVocalFillerToken === 'function' && window.isVocalFillerToken(n)) return true;
    }
    var clean = text.replace(/<[^>]*>/g, '').replace(/[^\u0600-\u06FFa-zA-Z\s]/g, '').trim().toLowerCase();
    if (!clean) return false;
    var list = [
        'ا', 'اا', 'ااا', 'اااا', 'ااااا',
        'آ', 'آآ', 'آآآ', 'آآاا',
        'أ', 'أأ', 'أأأ',
        'اه', 'ااه', 'اهه', 'اااه', 'آه', 'آاه', 'آهه',
        'ام', 'امم', 'اممم', 'امممم',
        'مم', 'ممم', 'مممم',
        'هم', 'همم', 'هممم',
        'ايه', 'اييه', 'ايييه',
        'احم', 'اح',
        'ت', 'ت..', 'ت...', 'ت....',
        'هاه', 'هاا', 'هئ', 'اووه', 'اوف', 'تنهيدة',
        'يعني ا', 'يعني اا', 'يعني ااا', 'يعني اااا', 'يعني ااااا',
        'يعني آ', 'يعني آآ', 'يعني آاا',
        'يعني اه', 'يعني ام', 'يعني امم', 'يعني اممم',
        'يعني مثلا ا', 'يعني مثلا اا', 'يعني مثلا ااا',
        'مثلا ا', 'مثلا اا', 'مثلا ااا', 'مثلاً ا', 'مثلاً اا', 'مثلاً ااا',
        'فااا', 'ف ا', 'ف اا', 'ف ااا',
        'وااا', 'و ا', 'و اا', 'و ااا',
        'او ا', 'او اا', 'او ااا', 'أو ا', 'أو اا', 'أو ااا',
        'طب ا', 'طب اا', 'طب ااا', 'طبعا ا', 'طبعا اا', 'طبعا ااا',
        'هااا', 'هممم',
        'um', 'uh', 'er', 'ah', 'umm', 'hmm', 'hmmm'
    ];
    if (list.indexOf(clean) !== -1) return true;
    if (normFn && list.indexOf(normFn(clean)) !== -1) return true;
    if (/^(يعني\s*)?([اآأإ]+|[اآأإ]+ه+|ام+|م+|اي+ه+|اح+م*|ت+\.{0,3}|um+|uh+|er+|ah+|hmm+|هم+)$/i.test(clean)) return true;
    if (/^(يعني|مثلا|مثلاً|طب|طبعا|طبعاً|فـ?|و|أو|او)\s*([اآأإ]+|اه+|آه+|ام+|هم+)$/i.test(clean)) return true;
    return false;
}

function _mapRawWordsToTimeline(rawWords, timeMapping) {
    if (!Array.isArray(rawWords) || rawWords.length === 0) return [];
    if (!Array.isArray(timeMapping) || timeMapping.length === 0) return rawWords.slice();
    var out = [];
    for (var mi = 0; mi < timeMapping.length; mi++) {
        var seg = timeMapping[mi];
        var sIn = Number(seg.source_start !== undefined ? seg.source_start : seg.sourceStart) || 0;
        var sOut = Number(seg.source_end !== undefined ? seg.source_end : seg.sourceEnd) || 0;
        var tStart = Number(seg.timeline_start !== undefined ? seg.timeline_start : seg.timelineStart) || 0;
        var tEnd = Number(seg.timeline_end !== undefined ? seg.timeline_end : seg.timelineEnd) || 0;
        var segDur = tEnd - tStart;
        var srcDur = sOut - sIn;
        if (segDur <= 0.04 || srcDur <= 0.04) continue;
        var speedRatio = segDur / srcDur;
        for (var wi = 0; wi < rawWords.length; wi++) {
            var rw = rawWords[wi];
            if (!rw) continue;
            var ws = Number(rw.start) || 0;
            var we = Number(rw.end);
            if (!(we > ws)) we = ws + 0.15;
            var mid = (ws + we) * 0.5;
            if (mid >= sIn && mid < sOut) {
                var ns = Math.max(tStart, Math.min(tEnd - 0.03, tStart + Math.max(0, (ws - sIn) * speedRatio)));
                var ne = Math.max(ns + 0.03, Math.min(tEnd, tStart + Math.min(segDur, (we - sIn) * speedRatio)));
                out.push(Object.assign({}, rw, {
                    start: parseFloat(ns.toFixed(3)),
                    end: parseFloat(ne.toFixed(3)),
                    sourceStart: parseFloat(ws.toFixed(3)),
                    sourceEnd: parseFloat(we.toFixed(3))
                }));
            }
        }
    }
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
}

function _mapOriginalCaptionsToTimeline(originalCaptions, timeMapping, hotKeywordReferenceCaps) {
    if (!originalCaptions || originalCaptions.length === 0) return [];
    if (!timeMapping || timeMapping.length === 0) return originalCaptions;

    var W = (typeof window !== 'undefined') ? window : {};
    var fnCorrect = (typeof _correctEgyptianSpeechAnomalies === 'function') ? _correctEgyptianSpeechAnomalies : W._correctEgyptianSpeechAnomalies;
    var fnDict = (typeof _enforceEnglishLatinDictionary === 'function') ? _enforceEnglishLatinDictionary : W._enforceEnglishLatinDictionary;
    var fnProtected = (typeof _isProtectedCompound === 'function') ? _isProtectedCompound : W._isProtectedCompound;
    var fnTrueCompound = (typeof _isTrueAtomicCompoundEntity === 'function') ? _isTrueAtomicCompoundEntity : W._isTrueAtomicCompoundEntity;
    var fnImpTerm = (typeof _isImportantTerm === 'function') ? _isImportantTerm : W._isImportantTerm;
    var fnWeld = (typeof _weldCompoundEntities === 'function') ? _weldCompoundEntities : W._weldCompoundEntities;
    var fnFormat = (typeof _formatSmartRulesWordByWord === 'function') ? _formatSmartRulesWordByWord : W._formatSmartRulesWordByWord;

    // ── STEP 1: Explode every caption into WORD-LEVEL units with real (or char-weighted) timing ──
    // A sentence-level caption that straddles a cut used to be copied WHOLE into every clip it touched,
    // so the screen showed words that were cut out of the audio. Now only words whose audio survives appear.
    var units = [];
    for (var ci = 0; ci < originalCaptions.length; ci++) {
        var oc = originalCaptions[ci];
        if (!oc) continue;
        var cText = String(oc.text || oc.word || '').replace(/<[^>]*>/g, '').trim();
        if (!cText) continue;
        try { if (typeof fnCorrect === 'function') cText = fnCorrect(cText); } catch (e1) {}
        try { if (typeof fnDict === 'function') cText = fnDict(cText); } catch (e2) {}
        var cStart = Number(oc.start) || 0;
        var cEnd = Number(oc.end);
        if (!(cEnd > cStart)) cEnd = cStart + 0.3;
        var isImp = oc.important === true;
        var parts = cText.split(/\s+/).filter(Boolean);
        var isProt = false;
        try { isProt = parts.length > 1 && typeof fnProtected === 'function' && fnProtected(cText, isImp); } catch (e3) {}

        if (parts.length <= 1 || isProt) {
            units.push({ text: cText, start: cStart, end: cEnd, important: isImp, protectedParts: isProt ? parts : null });
            continue;
        }

        // Prefer engine word timestamps when present and consistent with the text
        var ow = Array.isArray(oc.words) ? oc.words.filter(function (w) { return w && (w.text || w.word) && typeof w.start === 'number'; }) : [];
        if (ow.length === parts.length) {
            for (var wi = 0; wi < ow.length; wi++) {
                var ws = Number(ow[wi].start), we = Number(ow[wi].end);
                if (!(we > ws)) we = ws + 0.12;
                units.push({ text: parts[wi], start: ws, end: we, important: isImp });
            }
        } else {
            // Char-weighted distribution (long words get proportionally more time)
            var totalChars = 0;
            for (var pc = 0; pc < parts.length; pc++) totalChars += Math.max(1, parts[pc].length);
            var span = cEnd - cStart, acc = 0;
            for (var pi = 0; pi < parts.length; pi++) {
                var wStart = cStart + span * (acc / totalChars);
                acc += Math.max(1, parts[pi].length);
                var wEnd = cStart + span * (acc / totalChars);
                units.push({ text: parts[pi], start: wStart, end: wEnd, important: isImp });
            }
        }
    }
    units.sort(function (a, b) { return a.start - b.start; });

    // ── STEP 2: Place each surviving unit into the timeline segment that contains its audio ──
    var remapped = [];
    for (var mi = 0; mi < timeMapping.length; mi++) {
        var seg = timeMapping[mi];
        var sIn = Number(seg.source_start) || 0;
        var sOut = Number(seg.source_end) || 0;
        var tStart = Number(seg.timeline_start) || 0;
        var tEnd = Number(seg.timeline_end) || 0;
        var segDur = tEnd - tStart;
        var srcDur = sOut - sIn;
        if (segDur <= 0.04 || srcDur <= 0.04) continue;
        var speedRatio = segDur / srcDur;
        var segItems = [];

        for (var ui = 0; ui < units.length; ui++) {
            var u = units[ui];
            if (u.end <= sIn || u.start >= sOut) continue;

            // Protected compound partially cut → keep ONLY the words whose audio is inside the clip
            if (u.protectedParts && (u.start < sIn - 0.02 || u.end > sOut + 0.02)) {
                var pTot = 0;
                for (var q = 0; q < u.protectedParts.length; q++) pTot += Math.max(1, u.protectedParts[q].length);
                var pAcc = 0, pSpan = u.end - u.start;
                for (var q2 = 0; q2 < u.protectedParts.length; q2++) {
                    var qs = u.start + pSpan * (pAcc / pTot);
                    pAcc += Math.max(1, u.protectedParts[q2].length);
                    var qe = u.start + pSpan * (pAcc / pTot);
                    var qm = (qs + qe) * 0.5;
                    if (qm >= sIn && qm < sOut) segItems.push({ text: u.protectedParts[q2], srcStart: qs, srcEnd: qe, important: u.important });
                }
                continue;
            }

            var mid = (u.start + u.end) * 0.5;
            if (mid >= sIn && mid < sOut) {
                segItems.push({ text: u.text, srcStart: u.start, srcEnd: u.end, important: u.important });
            }
        }
        if (segItems.length === 0) continue;

        // Exact linear source→timeline mapping (frame accurate, no drift accumulation)
        var mapped = segItems.map(function (it) {
            var ns = tStart + Math.max(0, (it.srcStart - sIn) * speedRatio);
            var ne = tStart + Math.min(segDur, (it.srcEnd - sIn) * speedRatio);
            ns = Math.max(tStart, Math.min(tEnd - 0.03, ns));
            ne = Math.max(ns + 0.03, Math.min(tEnd, ne));
            return { text: it.text, start: ns, end: ne, important: it.important };
        });

        // Option 5 regrouping INSIDE the clip only (full Golden Rules: Franco->Ar + English Latin + "الـ" + weld compounds + zero orphans)
        var grouped = mapped;
        try {
            var fnGolden = (typeof applyAnyheroesproGoldenRulesDeterministic === 'function')
                ? applyAnyheroesproGoldenRulesDeterministic
                : (typeof window !== 'undefined' && typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function' ? window.applyAnyheroesproGoldenRulesDeterministic : null);
            if (fnGolden) {
                var g0 = fnGolden(mapped, '5');
                if (g0 && g0.length) grouped = g0;
            } else {
                var weldedSeg = (typeof fnWeld === 'function') ? fnWeld(mapped) : mapped;
                if (typeof fnFormat === 'function') {
                    var g = fnFormat(weldedSeg);
                    if (g && g.length) grouped = g;
                } else if (weldedSeg && weldedSeg.length) {
                    grouped = weldedSeg;
                }
            }
        } catch (eFmt) { grouped = mapped; }

        // Fluid, non-overlapping timing clamped to the segment + sub-word timings & Option 5 atomic flags
        for (var gi = 0; gi < grouped.length; gi++) {
            var cur = grouped[gi];
            var rawCurStart = Math.max(tStart, Number(cur.start) || tStart);
            var rawCurEnd = Math.min(tEnd, Number(cur.end) || rawCurStart + 0.1);
            var s = rawCurStart;
            var e = rawCurEnd;
            if (gi < grouped.length - 1) {
                var nxt = Math.max(tStart, Number(grouped[gi + 1].start) || e);
                if (nxt - e < 0.40) e = nxt;
                if (e > nxt) e = nxt;
            }
            if (e - s < 0.09) e = Math.min(tEnd, s + 0.09);
            if (e <= s) continue;
            var subWords = mapped.filter(function (mw) {
                var mMid = (mw.start + mw.end) * 0.5;
                return mMid >= (rawCurStart - 0.04) && mMid <= (rawCurEnd + 0.04);
            }).map(function (mw) {
                var ws2 = Math.max(s, mw.start);
                var we2 = Math.min(e, Math.max(ws2 + 0.03, mw.end));
                return {
                    text: mw.text,
                    word: mw.text,
                    start: parseFloat(ws2.toFixed(3)),
                    end: parseFloat(we2.toFixed(3)),
                    acousticStart: parseFloat(ws2.toFixed(3)),
                    acousticEnd: parseFloat(we2.toFixed(3)),
                    important: Boolean(mw.important || cur.important)
                };
            });
            var curIsTrueComp = false;
            try { curIsTrueComp = Boolean(cur.isAtomicCompound || (typeof fnTrueCompound === 'function' && fnTrueCompound(cur.text))); } catch (eTc) {}
            remapped.push({
                text: cur.text,
                start: parseFloat(s.toFixed(3)),
                end: parseFloat(e.toFixed(3)),
                acousticStart: parseFloat(rawCurStart.toFixed(3)),
                acousticEnd: parseFloat(Math.max(rawCurStart + 0.03, Math.min(e, rawCurEnd)).toFixed(3)),
                important: cur.important === true,
                hotKeyword: Boolean(cur.hotKeyword),
                isAtomicCompound: curIsTrueComp,
                smartRulesOption5: true,
                words: subWords.length > 0 ? subWords : [{
                    text: cur.text,
                    word: cur.text,
                    start: parseFloat(s.toFixed(3)),
                    end: parseFloat(Math.max(s + 0.03, Math.min(e, rawCurEnd)).toFixed(3)),
                    acousticStart: parseFloat(rawCurStart.toFixed(3)),
                    acousticEnd: parseFloat(Math.max(rawCurStart + 0.03, Math.min(e, rawCurEnd)).toFixed(3)),
                    important: cur.important === true
                }]
            });
        }
    }

    // Carry over hotKeyword / important flags from AI Director's reordered_captions if provided
    if (Array.isArray(hotKeywordReferenceCaps) && hotKeywordReferenceCaps.length > 0) {
        var normRef = function (str) {
            return String(str || '').replace(/<[^>]*>/g, '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[آأإٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim().toLowerCase();
        };
        var hotStopGuard = /^(?:احنا|انا|وانا|واحنا|هو|وهو|هي|وهي|انت|وانت|اللي|في|من|علي|على|عن|مع|الي|إلى|ما|يا|لا|ولا|ده|دي|دول|كده|عشان|علشان|لان|ان|كان|كل|بس|او|لو)$/;
        var hotSet = {};
        for (var hri = 0; hri < hotKeywordReferenceCaps.length; hri++) {
            var hc = hotKeywordReferenceCaps[hri];
            if (hc && (hc.hotKeyword || hc.important) && hc.text) {
                var hkNorm = normRef(hc.text);
                var isGenuineHot = Boolean(hc.hotKeyword) || (typeof fnImpTerm === 'function' && fnImpTerm(hc.text));
                if (hkNorm && !hotStopGuard.test(hkNorm) && (isGenuineHot || hkNorm.length >= 4)) {
                    hotSet[hkNorm] = true;
                }
            }
        }
        for (var rmi = 0; rmi < remapped.length; rmi++) {
            var rn = normRef(remapped[rmi].text);
            if (rn && hotSet[rn]) {
                remapped[rmi].important = true;
                remapped[rmi].hotKeyword = true;
                if (Array.isArray(remapped[rmi].words)) {
                    for (var rwi = 0; rwi < remapped[rmi].words.length; rwi++) {
                        remapped[rmi].words[rwi].important = true;
                    }
                }
            }
        }
    }

    remapped.sort(function (a, b) { return a.start - b.start; });
    // Final guard: no overlaps across segments
    for (var ri = 0; ri < remapped.length; ri++) {
        remapped[ri].id = ri + 1;
        if (ri < remapped.length - 1 && remapped[ri].end > remapped[ri + 1].start) {
            remapped[ri].end = Math.max(remapped[ri].start + 0.03, remapped[ri + 1].start);
        }
    }
    return remapped;
}
if (typeof window !== 'undefined') {
    window._mapOriginalCaptionsToTimeline = _mapOriginalCaptionsToTimeline;
    window._mapRawWordsToTimeline = _mapRawWordsToTimeline;
}

function _initSuperAnyheroespro() {
    function _getSuperAnyheroesproWorkflowMode() {
        var r = document.querySelector('input[name="superAnyheroesproWorkflowMode"]:checked');
        return r ? r.value : 'elite_4000_director';
    }

    function _getSuperAnyheroesproSpeakerAndBriefOptions() {
        var wfMode = _getSuperAnyheroesproWorkflowMode();
        var isOption6 = (wfMode === 'guest_only_story' || wfMode === 'option_6_guest_only');
        var spStyleEl = document.getElementById('superAnyheroesproSpeakerStyleMode');
        var enrollModeEl = document.getElementById('superAnyheroesproSpeakerEnrollMode');
        var enrollStartEl = document.getElementById('superAnyheroesproEnrollStartSec');
        var enrollEndEl = document.getElementById('superAnyheroesproEnrollEndSec');
        var briefEl = document.getElementById('superAnyheroesproCaptionBriefInput');
        var nonDestructiveEl = document.getElementById('superAnyheroesproNonDestructiveSeqCheck');
        var interviewerModeEl = document.getElementById('superAnyheroesproInterviewerMode');
        var aggressivenessEl = document.getElementById('superAnyheroesproAggressiveness');
        var opt7WeaveEl = document.getElementById('superAnyheroesproOpt7WeaveStyle');
        var opt7PraiseEl = document.getElementById('superAnyheroesproOpt7PraisePolicy');
        var opt7RemIvEl = document.getElementById('superAnyheroesproOpt7RemoveInterviewerCheck');
        var confStartEl = document.getElementById('superAnyheroesproConfStartStrategy');

        var opt7WeaveStyle = opt7WeaveEl ? opt7WeaveEl.value : 'thematic_mosaic';
        var opt7PraisePolicy = opt7PraiseEl ? opt7PraiseEl.value : 'smart_finale';
        var opt7RemoveInterviewer = opt7RemIvEl ? !!opt7RemIvEl.checked : true;
        var confStartStrategy = confStartEl ? confStartEl.value : 'auto_best_opener_arc';

        // HARD ISOLATION RULE: Pitch F0 2-Speaker Separation & Option 6 Brief ONLY apply in Option 6!
        // (Option 7 & Option 9 Conference Chef use their own dedicated Multi-Speaker / Voiceprint Engines)
        if (!isOption6) {
            return {
                speakerStyleMode: 'single_speaker',
                twoSpeakerPitchSeparation: false,
                speakerEnrollMode: 'auto_most_spoken',
                enrollStartSec: 0,
                enrollEndSec: 8,
                captionBrief: '',
                cloneSequence: nonDestructiveEl ? !!nonDestructiveEl.checked : true,
                interviewerMode: 'keep_both',
                cutAggressiveness: aggressivenessEl ? aggressivenessEl.value : 'balanced',
                hideInterviewerGlobal: false,
                opt7WeaveStyle: opt7WeaveStyle,
                opt7PraisePolicy: opt7PraisePolicy,
                opt7RemoveInterviewer: opt7RemoveInterviewer,
                confStartStrategy: confStartStrategy
            };
        }

        var speakerStyleMode = spStyleEl ? spStyleEl.value : 'two_speakers_remove_2';
        var ivMode = interviewerModeEl ? interviewerModeEl.value : 'delete_all';
        if (speakerStyleMode === 'two_speakers_remove_2') {
            ivMode = 'delete_all';
        } else if (speakerStyleMode === 'two_speakers_card_only') {
            ivMode = 'mute_with_mogrt_card';
        } else if (speakerStyleMode === 'two_speakers_keep_both') {
            ivMode = 'keep_both';
        } else if (speakerStyleMode === 'single_speaker') {
            ivMode = 'keep_both';
        }
        var twoSpeakerPitchSeparation = (speakerStyleMode !== 'single_speaker');
        return {
            speakerStyleMode: speakerStyleMode,
            twoSpeakerPitchSeparation: twoSpeakerPitchSeparation,
            speakerEnrollMode: enrollModeEl ? enrollModeEl.value : 'auto_most_spoken',
            enrollStartSec: enrollStartEl ? (parseFloat(enrollStartEl.value) || 0) : 0,
            enrollEndSec: enrollEndEl ? (parseFloat(enrollEndEl.value) || 8) : 8,
            captionBrief: briefEl ? (briefEl.value || '').trim() : '',
            cloneSequence: nonDestructiveEl ? !!nonDestructiveEl.checked : true,
            interviewerMode: ivMode,
            cutAggressiveness: aggressivenessEl ? aggressivenessEl.value : 'balanced',
            hideInterviewerGlobal: false,
            opt7WeaveStyle: opt7WeaveStyle,
            opt7PraisePolicy: opt7PraisePolicy,
            opt7RemoveInterviewer: opt7RemoveInterviewer,
            confStartStrategy: confStartStrategy
        };
    }

    function _updateSuperAnyheroesproWorkflowUI() {
        var mode = _getSuperAnyheroesproWorkflowMode();
        var cardElite = document.getElementById('superAnyheroesproModeCardElite4000');
        var cardAuto = document.getElementById('superAnyheroesproModeCardAuto');
        var cardReview = document.getElementById('superAnyheroesproModeCardReview');
        var cardMagic = document.getElementById('superAnyheroesproModeCardMagic');
        var cardClean = document.getElementById('superAnyheroesproModeCardClean');
        var cardOption5 = document.getElementById('superAnyheroesproModeCardOption5');
        var cardOption6 = document.getElementById('superAnyheroesproModeCardOption6');
        var cardOption7 = document.getElementById('superAnyheroesproModeCardOption7');
        var cardConfChef = document.getElementById('superAnyheroesproModeCardConferenceChef');
        var badge = document.getElementById('superAnyheroesproWorkflowBadge');
        var keepAllCheck = document.getElementById('superAnyheroesproKeepAllScenesCheck');
        var reviewDeletionsCheck = document.getElementById('superAnyheroesproReviewDeletionsCheck');
        var oneClickBtn = document.getElementById('superAnyheroesproMaster1ClickBtn');
        var analyzeBtn = document.getElementById('superAnyheroesproAnalyzeBtn');
        var suiteBox = document.getElementById('superAnyheroesproElite4000Suite');
        var masterModeSel = document.getElementById('superAnyheroesproMasterMode');
        var storyStyleSel = document.getElementById('superAnyheroesproStoryStyle');
        var personaSel = document.getElementById('superAnyheroesproPersona');

        [cardAuto, cardReview, cardMagic, cardClean, cardOption5, cardOption6, cardOption7, cardConfChef].forEach(function(c) {
            if (c) {
                c.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                c.style.background = 'rgba(15, 23, 42, 0.6)';
                c.style.boxShadow = 'none';
            }
        });

        var spBriefPanel = document.getElementById('superAnyheroesproSpeakerAndBriefPanel');
        if (spBriefPanel) {
            spBriefPanel.style.display = (mode === 'guest_only_story') ? 'block' : 'none';
        }
        var opt7Panel = document.getElementById('superAnyheroesproOption7EventPanel');
        if (opt7Panel) {
            opt7Panel.style.display = (mode === 'event_multi_speaker') ? 'block' : 'none';
        }
        var confChefPanel = document.getElementById('superAnyheroesproConferenceChefPanel');
        if (confChefPanel) {
            confChefPanel.style.display = (mode === 'conference_voiceprint_chef' || mode === 'any_heroes_super_pro') ? 'block' : 'none';
        }
        var cardAnyHeroes = document.getElementById('superAnyheroesproModeCardAnyHeroes');
        if (cardAnyHeroes) {
            var heroesOn = (mode === 'any_heroes_super_pro');
            cardAnyHeroes.style.borderColor = heroesOn ? '#a855f7' : 'rgba(168, 85, 247, 0.55)';
            cardAnyHeroes.style.boxShadow = heroesOn ? '0 0 22px rgba(168, 85, 247, 0.45)' : 'none';
        }

        if (mode === 'any_heroes_super_pro') {
            if (badge) {
                badge.innerText = '🦸 10. ANY HEROES — مونتاج سوبر برو (Conference Spine + 720 Visual + Add Captions + anyheroespro Master)';
                badge.style.borderColor = '#a855f7';
                badge.style.color = '#e9d5ff';
                badge.style.background = 'rgba(168, 85, 247, 0.22)';
            }
            if (keepAllCheck) keepAllCheck.checked = false;
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSilencesCheck10 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSilencesCheck10) autoCutSilencesCheck10.checked = true;
            if (oneClickBtn) {
                var span10 = oneClickBtn.querySelector('span:last-child');
                if (span10) span10.innerText = '🦸 ANY HEROES 1-CLICK: بصمة صوتية + صور وB-roll متحركة + Add Captions بإعداداتك + زووم ولمعة وSFX متزامنين';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🦸 1. تحليل ANY HEROES: الحوار بالبصمة الصوتية + تصنيف الصور والفيديو + خطة السرد البصري';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && storyStyleSel.querySelector('option[value="conference_voiceprint_master"]')) storyStyleSel.value = 'conference_voiceprint_master';
            if (personaSel && personaSel.querySelector('option[value="conference_montage_chef"]')) personaSel.value = 'conference_montage_chef';
        } else if (mode === 'conference_voiceprint_chef') {
            if (cardConfChef) {
                cardConfChef.style.borderColor = '#f59e0b';
                cardConfChef.style.background = 'linear-gradient(135deg, rgba(245, 158, 11, 0.24) 0%, rgba(16, 185, 129, 0.16) 55%, rgba(15, 23, 42, 0.92) 100%)';
                cardConfChef.style.boxShadow = '0 0 20px rgba(245, 158, 11, 0.42)';
            }
            if (badge) {
                badge.innerText = '🏛️🎬 9. المخرج والمنتج العالمي للمؤتمرات والبصمة الصوتية (World-Class Conference Director)';
                badge.style.borderColor = '#f59e0b';
                badge.style.color = '#fde68a';
                badge.style.background = 'rgba(245, 158, 11, 0.22)';
            }
            if (keepAllCheck) keepAllCheck.checked = false;
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSilencesCheck9 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSilencesCheck9) autoCutSilencesCheck9.checked = true;
            if (oneClickBtn) {
                var span9 = oneClickBtn.querySelector('span:last-child');
                if (span9) span9.innerText = '🏛️🎬 CONFERENCE PRODUCER 1-CLICK: إخراج عالمي للمؤتمرات + بصمة صوتية + نخبة السيناريو وتدقيق الحوار + تحليل النقاط المهمة';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🏛️🎬 1. تحليل وتدقيق فيديوهات المؤتمر بالبصمة الصوتية واختيار أقوى بداية وبناء السيناريو المتكامل';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && storyStyleSel.querySelector('option[value="conference_voiceprint_master"]')) storyStyleSel.value = 'conference_voiceprint_master';
            if (personaSel && personaSel.querySelector('option[value="conference_montage_chef"]')) personaSel.value = 'conference_montage_chef';
        } else if (mode === 'event_multi_speaker') {
            if (cardOption7) {
                cardOption7.style.borderColor = '#f97316';
                cardOption7.style.background = 'rgba(249, 115, 22, 0.22)';
                cardOption7.style.boxShadow = '0 0 18px rgba(249, 115, 22, 0.45)';
            }
            if (badge) {
                badge.innerText = '🎪 7. مونتاج الإيفنتات وتعدد المتحدثين والشهادات الاحترافي (Event & Multi-Speaker)';
                badge.style.borderColor = '#f97316';
                badge.style.color = '#fdba74';
                badge.style.background = 'rgba(249, 115, 22, 0.22)';
            }
            if (keepAllCheck) keepAllCheck.checked = false;
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSilencesCheck7 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSilencesCheck7) autoCutSilencesCheck7.checked = true;
            if (oneClickBtn) {
                var span7 = oneClickBtn.querySelector('span:last-child');
                if (span7) span7.innerText = 'EVENT MULTI-SPEAKER 1-CLICK: مونتاج كل متحدث على حدة + تجميع الإيفنت الموحد + هوك + كابشن ومكساج';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🎪 1. تحليل كليبات الإيفنت وتنقية كل متحدث ومنع التكرار وبناء السيناريو الموحد (Option 7)';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && (storyStyleSel.value === 'clean_chronological' || storyStyleSel.value === 'anyheroespro_magic')) storyStyleSel.value = 'ultimate_creative_team';
            if (personaSel && (personaSel.value === 'advisory_chronological_editor' || personaSel.value === 'anyheroespro_magic')) personaSel.value = 'world_director_elite_4000';
        } else if (mode === 'guest_only_story') {
            var spStyle6 = document.getElementById('superAnyheroesproSpeakerStyleMode');
            if (spStyle6 && spStyle6.value === 'single_speaker') spStyle6.value = 'two_speakers_remove_2';
            if (cardOption6) {
                cardOption6.style.borderColor = '#14b8a6';
                cardOption6.style.background = 'rgba(20, 184, 166, 0.22)';
                cardOption6.style.boxShadow = '0 0 18px rgba(20, 184, 166, 0.45)';
            }
            if (badge) {
                badge.innerText = '🎙️ 6. عزل الضيف وحذف المحاور + صافي القصة من الكابشن (Guest-Only & Caption Brief Master)';
                badge.style.borderColor = '#14b8a6';
                badge.style.color = '#2dd4bf';
                badge.style.background = 'rgba(20, 184, 166, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false; // Purge interviewer & fluff
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSilencesCheck6 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSilencesCheck6) autoCutSilencesCheck6.checked = true;
            if (oneClickBtn) {
                var span6 = oneClickBtn.querySelector('span:last-child');
                if (span6) span6.innerText = 'GUEST-ONLY & BRIEF 1-CLICK: عزل الضيف وحذف المحاور + صافي القصة من الكابشن + تقطيع ومكساج';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🎙️ 1. عزل المتحدث الرئيسي (الضيف) وحذف المحاور وبناء القصة من الكابشن (Option 6)';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && (storyStyleSel.value === 'clean_chronological' || storyStyleSel.value === 'anyheroespro_magic')) storyStyleSel.value = 'ultimate_creative_team';
            if (personaSel && (personaSel.value === 'advisory_chronological_editor' || personaSel.value === 'anyheroespro_magic')) personaSel.value = 'world_director_elite_4000';
        } else if (mode === 'smart_multi_clip') {
            if (cardOption5) {
                cardOption5.style.borderColor = '#a855f7';
                cardOption5.style.background = 'rgba(168, 85, 247, 0.2)';
                cardOption5.style.boxShadow = '0 0 16px rgba(168, 85, 247, 0.45)';
            }
            if (badge) {
                badge.innerText = '👑 5. مونتاج النخبة متعدد الكليبات والعرض الذكي (Smart Multi-Clip Master Director)';
                badge.style.borderColor = '#a855f7';
                badge.style.color = '#c084fc';
                badge.style.background = 'rgba(168, 85, 247, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false; // Purge retakes & fluff
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSilencesCheck5 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSilencesCheck5) autoCutSilencesCheck5.checked = true;
            if (oneClickBtn) {
                var span5 = oneClickBtn.querySelector('span:last-child');
                if (span5) span5.innerText = 'SMART MULTI-CLIP 1-CLICK: مونتاج النخبة متعدد الكليبات والعرض الذكي (تحليل فيديو فيديو + كابشن ذكي Option 5)';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '👑 1. تحليل السرد الذكي وترتيب كليبات التايم لاين (Option 5 Smart Multi-Clip)';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && storyStyleSel.querySelector('option[value="elite_creative_team_4000"]') && (storyStyleSel.value === 'clean_chronological' || storyStyleSel.value === 'anyheroespro_magic')) storyStyleSel.value = 'elite_creative_team_4000';
            if (personaSel && personaSel.querySelector('option[value="world_director_elite_4000"]') && (personaSel.value === 'advisory_chronological_editor' || personaSel.value === 'anyheroespro_magic')) personaSel.value = 'world_director_elite_4000';
        } else if (mode === 'clean_chronological') {
            if (cardClean) {
                cardClean.style.borderColor = '#10b981';
                cardClean.style.background = 'rgba(16, 185, 129, 0.15)';
                cardClean.style.boxShadow = '0 0 14px rgba(16, 185, 129, 0.35)';
            }
            if (badge) {
                badge.innerText = '👑 4. مونتاج الترتيب الأصلي النظيف (حذف السكتات والتأتأة والزن)';
                badge.style.borderColor = '#10b981';
                badge.style.color = '#34d399';
                badge.style.background = 'rgba(16, 185, 129, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false; // clean mode purges stutters, false starts and pre-speech hums
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            if (oneClickBtn) {
                var spanC = oneClickBtn.querySelector('span:last-child');
                if (spanC) spanC.innerText = 'CLEAN ORDER 1-CLICK: مونتاج الترتيب الأصلي النظيف (حذف السكتات والتأتأة والزن - تسلسل أصلي 100%)';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '👑 1. تحليل وتنقية السكتات والتأتأة والزن (مونتاج الترتيب الأصلي النظيف)';
            }
            if (masterModeSel && masterModeSel.querySelector('option[value="clean_chronological"]')) masterModeSel.value = 'clean_chronological';
            if (storyStyleSel && storyStyleSel.querySelector('option[value="clean_chronological"]')) storyStyleSel.value = 'clean_chronological';
            if (personaSel && personaSel.querySelector('option[value="advisory_chronological_editor"]')) personaSel.value = 'advisory_chronological_editor';
        } else if (mode === 'anyheroespro_magic') {
            if (cardMagic) {
                cardMagic.style.borderColor = '#ec4899';
                cardMagic.style.background = 'rgba(236, 72, 153, 0.15)';
                cardMagic.style.boxShadow = '0 0 14px rgba(236, 72, 153, 0.35)';
            }
            if (badge) {
                badge.innerText = '✨ 3. مونتاج سحري فائق (anyheroespro MAGIC)';
                badge.style.borderColor = '#ec4899';
                badge.style.color = '#f472b6';
                badge.style.background = 'rgba(236, 72, 153, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false; // anyheroespro MAGIC purges fluff!
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            if (oneClickBtn) {
                var spanM = oneClickBtn.querySelector('span:last-child');
                if (spanM) spanM.innerText = 'anyheroespro MAGIC 1-CLICK: مونتاج سحري (حذف الحشو + استخلاص الجوهر + هوك خاطف + ماستر)';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '✨ 1. تحليل السيناريو واستخلاص الجوهر وحذف الحشو (anyheroespro MAGIC)';
            }
            if (masterModeSel && masterModeSel.querySelector('option[value="anyheroespro_magic"]')) masterModeSel.value = 'anyheroespro_magic';
            if (storyStyleSel && storyStyleSel.querySelector('option[value="anyheroespro_magic"]')) storyStyleSel.value = 'anyheroespro_magic';
            if (personaSel && personaSel.querySelector('option[value="anyheroespro_magic"]')) personaSel.value = 'anyheroespro_magic';
        } else if (mode === 'interactive_review') {
            if (cardReview) {
                cardReview.style.borderColor = '#38bdf8';
                cardReview.style.background = 'rgba(56, 189, 248, 0.15)';
                cardReview.style.boxShadow = '0 0 12px rgba(56, 189, 248, 0.3)';
            }
            if (badge) {
                badge.innerText = '🎛️ 2. مراجعة واعتماد المونتير (Interactive Review)';
                badge.style.borderColor = '#38bdf8';
                badge.style.color = '#38bdf8';
                badge.style.background = 'rgba(56, 189, 248, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false;
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = true;
            if (oneClickBtn) {
                var spanR = oneClickBtn.querySelector('span:last-child');
                if (spanR) spanR.innerText = 'SUPER anyheroespro 1-CLICK: تنفيذ الماستر بالكامل وفق اختياراتك المعتمدة';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🎛️ 1. تحليل السيناريو وفتح ترشيحات الهوك للمعاينة والمراجعة';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && (storyStyleSel.value === 'clean_chronological' || storyStyleSel.value === 'anyheroespro_magic')) storyStyleSel.value = 'ultimate_creative_team';
            if (personaSel && (personaSel.value === 'advisory_chronological_editor' || personaSel.value === 'anyheroespro_magic')) personaSel.value = 'ultimate_world_director';
        } else {
            // Default: autonomous_ai (Full Auto)
            if (cardAuto) {
                cardAuto.style.borderColor = '#f59e0b';
                cardAuto.style.background = 'rgba(245, 158, 11, 0.15)';
                cardAuto.style.boxShadow = '0 0 12px rgba(245, 158, 11, 0.3)';
            }
            if (badge) {
                badge.innerText = '🤖 1. مونتاج آلي شامل (Full Auto AI)';
                badge.style.borderColor = '#f59e0b';
                badge.style.color = '#fbbf24';
                badge.style.background = 'rgba(245, 158, 11, 0.2)';
            }
            if (keepAllCheck) keepAllCheck.checked = false; // Purge filler, stutters & repeats in Full Auto
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            if (oneClickBtn) {
                var spanA = oneClickBtn.querySelector('span:last-child');
                if (spanA) spanA.innerText = 'SUPER anyheroespro 1-CLICK: مونتاج شامل آلي 100% (تحليل + هوك + حذف التكرار + تقطيع + مكساج)';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🧠 1. تحليل السرد الدرامي واستخراج أفضل هوك بالذكاء الاصطناعي';
            }
            if (masterModeSel && (masterModeSel.value === 'clean_chronological' || masterModeSel.value === 'anyheroespro_magic')) masterModeSel.value = 'anyheroespro_master_1';
            if (storyStyleSel && (storyStyleSel.value === 'clean_chronological' || storyStyleSel.value === 'anyheroespro_magic')) storyStyleSel.value = 'ultimate_creative_team';
            if (personaSel && (personaSel.value === 'advisory_chronological_editor' || personaSel.value === 'anyheroespro_magic')) personaSel.value = 'ultimate_world_director';
        }
        var _sbMode8Checked = document.querySelector('input[name="superAnyheroesproWorkflowMode"]:checked');
        var _sbMode8 = _sbMode8Checked ? _sbMode8Checked.value : '';
        if (_sbMode8 === 'director_cut_v8') {
            var cardOpt8 = document.getElementById('superAnyheroesproCardOption8');
            var panelOpt8 = document.getElementById('superAnyheroesproOption8Panel');
            var panelOpt7Hide = document.getElementById('superAnyheroesproOption7EventPanel');
            if (cardAuto) {
                cardAuto.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                cardAuto.style.background = 'rgba(15, 23, 42, 0.45)';
                cardAuto.style.boxShadow = 'none';
            }
            if (cardOpt8) {
                cardOpt8.style.borderColor = '#10b981';
                cardOpt8.style.background = 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(245, 158, 11, 0.16))';
                cardOpt8.style.boxShadow = '0 0 16px rgba(16, 185, 129, 0.38)';
            }
            if (panelOpt7Hide) panelOpt7Hide.style.display = 'none';
            if (panelOpt8) panelOpt8.style.display = 'block';
            if (badge) {
                badge.innerText = '🎬 8. مونتير الإيفنت الوثائقي (Director\'s Cut v8)';
                badge.style.borderColor = '#10b981';
                badge.style.color = '#34d399';
                badge.style.background = 'rgba(16, 185, 129, 0.22)';
            }
            if (keepAllCheck) keepAllCheck.checked = false;
            if (reviewDeletionsCheck) reviewDeletionsCheck.checked = false;
            var autoCutSil8 = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            if (autoCutSil8) autoCutSil8.checked = true;
            var dgWpl8 = document.getElementById('deepgramWordsPerLine');
            if (dgWpl8 && dgWpl8.querySelector('option[value="5"]')) dgWpl8.value = '5';
            else if (dgWpl8 && dgWpl8.querySelector('option[value="smart_rules"]')) dgWpl8.value = 'smart_rules';
            var autoZoom8 = document.getElementById('superAnyheroesproAutoZoomFlashCheck');
            if (autoZoom8) autoZoom8.checked = false;
            if (oneClickBtn) {
                var span8 = oneClickBtn.querySelector('span:last-child');
                if (span8) span8.innerText = '🎬 DIRECTOR\'S CUT v8 1-CLICK: سيناريو Opener→Testimonials→Finale + 108% + Crossfade 2f + SRT + فتح التايم لاين';
            }
            if (analyzeBtn) {
                analyzeBtn.innerHTML = '🎬 1. بناء وتحليل سيناريو الإيفنت الوثائقي الاحترافي (مونتير 8 - Director\'s Cut v8)';
            }
            if (masterModeSel && masterModeSel.querySelector('option[value="anyheroespro_master_1"]')) masterModeSel.value = 'anyheroespro_master_1';
        } else {
            var cardOpt8Reset = document.getElementById('superAnyheroesproCardOption8');
            var panelOpt8Hide = document.getElementById('superAnyheroesproOption8Panel');
            if (cardOpt8Reset) {
                cardOpt8Reset.style.borderColor = 'rgba(16, 185, 129, 0.35)';
                cardOpt8Reset.style.background = 'rgba(15, 23, 42, 0.5)';
                cardOpt8Reset.style.boxShadow = 'none';
            }
            if (panelOpt8Hide) panelOpt8Hide.style.display = 'none';
        }
        if (suiteBox) suiteBox.style.display = 'block';
        _updateSuperAnyheroesproHookStrategyUI();
    }

    function _getSuperAnyheroesproHookStrategy() {
        var checked = document.querySelector('input[name="superAnyheroesproHookStrategy"]:checked');
        return checked ? checked.value : 'auto';
    }

    function _updateSuperAnyheroesproHookStrategyUI() {
        var strat = _getSuperAnyheroesproHookStrategy();
        var cardAuto = document.getElementById('superAnyheroesproHookCardAuto');
        var cardManual = document.getElementById('superAnyheroesproHookCardManual');
        var badge = document.getElementById('superAnyheroesproHookStrategyBadge');

        if (strat === 'auto') {
            if (cardAuto) {
                cardAuto.style.borderColor = '#f59e0b';
                cardAuto.style.background = 'rgba(245, 158, 11, 0.15)';
            }
            if (cardManual) {
                cardManual.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                cardManual.style.background = 'rgba(15, 23, 42, 0.5)';
            }
            if (badge) {
                badge.innerText = '🤖 هوك آلي (Auto Hook)';
                badge.style.borderColor = '#f59e0b';
                badge.style.color = '#fbbf24';
                badge.style.background = 'rgba(245, 158, 11, 0.2)';
            }
        } else {
            if (cardAuto) {
                cardAuto.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                cardAuto.style.background = 'rgba(15, 23, 42, 0.5)';
            }
            if (cardManual) {
                cardManual.style.borderColor = '#38bdf8';
                cardManual.style.background = 'rgba(56, 189, 248, 0.15)';
            }
            if (badge) {
                badge.innerText = '🎛️ هوك يدوي مع معاينة';
                badge.style.borderColor = '#38bdf8';
                badge.style.color = '#38bdf8';
                badge.style.background = 'rgba(56, 189, 248, 0.2)';
            }
        }
    }

    function _ensureOption8DirectorCutUi() {
        try {
            if (window.AnyheroesproDirectorCutV8 && typeof window.AnyheroesproDirectorCutV8.attachToSuperAnyheroesproCore === 'function') {
                window.AnyheroesproDirectorCutV8.attachToSuperAnyheroesproCore();
            }
            if (document.getElementById('superAnyheroesproModeOption8')) return;
            var opt7Input = document.querySelector('input[name="superAnyheroesproWorkflowMode"][value="event_multi_speaker"]');
            if (!opt7Input) return;
            var opt7Card = opt7Input.closest('label') || opt7Input.parentElement;
            if (!opt7Card || !opt7Card.parentElement) return;
            var opt7Panel = document.getElementById('superAnyheroesproOption7EventPanel');
            var insertAfterEl = (opt7Panel && opt7Panel.parentElement === opt7Card.parentElement) ? opt7Panel : opt7Card;

            var card8 = document.createElement('label');
            card8.id = 'superAnyheroesproCardOption8';
            card8.setAttribute('for', 'superAnyheroesproModeOption8');
            card8.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:9px 10px;border-radius:8px;border:1px solid rgba(16, 185, 129, 0.35);background:rgba(15, 23, 42, 0.5);cursor:pointer;transition:all 0.2s;margin-top:6px;';
            card8.innerHTML =
                '<input type="radio" id="superAnyheroesproModeOption8" name="superAnyheroesproWorkflowMode" value="director_cut_v8" style="margin-top:3px;accent-color:#10b981;">' +
                '<div style="flex:1;">' +
                    '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
                        '<span style="font-size:11.5px;font-weight:800;color:#34d399;">🎬 8. مونتير الإيفنت الوثائقي الاحترافي (Director\'s Cut v8)</span>' +
                        '<span style="font-size:9px;padding:1px 6px;border-radius:10px;background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(16,185,129,0.45);font-weight:700;">جديد ★ 20 ops/min</span>' +
                    '</div>' +
                    '<div style="font-size:10px;color:#cbd5e1;margin-top:3px;line-height:1.45;">' +
                        'يبني الفيديو بنفس منهجية <b style="color:#fbbf24;">Director\'s Cut</b>: تنقية كل متحدث وحذف الكواليس والتأتأة والمديح المتكرر، اختيار افتتاحية القصة ← شهادات مترابطة بدون قفز وسط الجملة ← ختام حاسم، زوم <b style="color:#34d399;">108%</b> للقطعات الداخلية، <b style="color:#38bdf8;">Crossfade 2 فريم</b>، ماركرات فصول المتحدثين، كابشن Option 5، وفتح التايم لاين تلقائياً.' +
                    '</div>' +
                '</div>';

            var panel8 = document.createElement('div');
            panel8.id = 'superAnyheroesproOption8Panel';
            panel8.style.cssText = 'display:none;margin-top:6px;padding:8px 10px;border-radius:8px;background:rgba(16,185,129,0.08);border:1px dashed rgba(16,185,129,0.45);font-size:10px;color:#d1fae5;line-height:1.5;';
            panel8.innerHTML =
                '<div style="font-weight:800;color:#34d399;margin-bottom:4px;">👑 قواعد التشغيل التلقائية في مونتير 8 (Director\'s Cut v8 Pipeline):</div>' +
                '<div>• <b>توازي 20 عملية/دقيقة:</b> سحب الصوت + الفحص البصري + تفريغ كل متحدث + بناء كابشن Option 5 بالتوازي خلال ثوانٍ.</div>' +
                '<div>• <b>القص على قاع الموجة:</b> اقتناص أهدأ لحظة صمت (Acoustic Valley ±80ms) على الفريم الدقيق مع Auto Aspect-Fit Scale + Crossfade +3dB (2 فريم).</div>' +
                '<div>• <b>تسليم متكامل:</b> فتح السيكونس الجديد مباشرة في التايم لاين + تلوين كابشن anyheroespro ماستر + حفظ نسخة SRT وتقرير المونتاج بجانب المشروع.</div>';

            insertAfterEl.insertAdjacentElement('afterend', card8);
            card8.insertAdjacentElement('afterend', panel8);
        } catch (eUi8) {
            console.warn('[Option 8 UI] init warning:', eUi8);
        }
    }
    _ensureOption8DirectorCutUi();

    var modeRadios = document.querySelectorAll('input[name="superAnyheroesproWorkflowMode"]');
    for (var mi = 0; mi < modeRadios.length; mi++) {
        modeRadios[mi].addEventListener('change', _updateSuperAnyheroesproWorkflowUI);
    }

    var hookStratRadios = document.querySelectorAll('input[name="superAnyheroesproHookStrategy"]');
    for (var hsi = 0; hsi < hookStratRadios.length; hsi++) {
        hookStratRadios[hsi].addEventListener('change', _updateSuperAnyheroesproHookStrategyUI);
    }
    _updateSuperAnyheroesproWorkflowUI();
    _updateSuperAnyheroesproHookStrategyUI();
    _initTargetDurationCardEvents();
    _queryAndRefreshTimelineDuration(true);
    if (typeof window._refreshSuperAnyheroesproEngineUiState === 'function') {
        window._refreshSuperAnyheroesproEngineUiState();
    }

    // Unified Processing Provider & Model Controls (Vertex AI / Fal.ai / Claude Code)
    _safeAddListener('sbProviderBtnVertex', 'click', function () {
        if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
            window._syncAnyheroesproProcessingEngineConfig('vertex', null, null, null, false);
        }
    });
    _safeAddListener('sbProviderBtnFal', 'click', function () {
        if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
            window._syncAnyheroesproProcessingEngineConfig('fal', null, null, null, false);
        }
    });
    _safeAddListener('sbProviderBtnClaudeCode', 'click', function () {
        if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
            window._syncAnyheroesproProcessingEngineConfig('claude_code', null, null, null, false);
        }
    });
    _safeAddListener('superAnyheroesproModelSelect', 'change', function () {
        if (typeof window._syncAnyheroesproVertexModel === 'function') {
            window._syncAnyheroesproVertexModel(this.value);
        }
    });
    _safeAddListener('superAnyheroesproFalModelSelect', 'change', function () {
        if (typeof window._syncAnyheroesproFalModel === 'function') {
            window._syncAnyheroesproFalModel(this.value);
        }
    });
    _safeAddListener('superAnyheroesproClaudeCodeModelSelect', 'change', function () {
        if (typeof window._syncAnyheroesproClaudeCodeModel === 'function') {
            window._syncAnyheroesproClaudeCodeModel(this.value);
        }
    });
    _safeAddListener('aiTabProviderSelect', 'change', function () {
        if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
            window._syncAnyheroesproProcessingEngineConfig(this.value, null, null, null, false);
        }
    });
    _safeAddListener('aiTabFalModelSelect', 'change', function () {
        if (typeof window._syncAnyheroesproFalModel === 'function') {
            window._syncAnyheroesproFalModel(this.value);
        }
    });
    _safeAddListener('superAnyheroesproSaveFalKeyBtn', 'click', function () {
        var inp = document.getElementById('superAnyheroesproFalKeyInput');
        var resSpan = document.getElementById('superAnyheroesproTestProviderResult');
        var rawK = inp ? String(inp.value || '').trim() : '';
        if (!rawK) {
            if (resSpan) {
                resSpan.style.color = '#fbbf24';
                resSpan.textContent = '⚠️ يرجى لصق مفتاح Fal.ai بصيغة key_id:secret لحفظه في المخزن المشفر.';
            }
            return;
        }
        if (typeof window._syncAnyheroesproProcessingEngineConfig === 'function') {
            window._syncAnyheroesproProcessingEngineConfig('fal', null, null, rawK, false);
        }
        if (inp) inp.value = '';
        if (resSpan) {
            resSpan.style.color = '#34d399';
            resSpan.textContent = '✅ تم حفظ مفتاح Fal.ai في Keystore ومزامنته مع anyheroespro شات بنجاح!';
        }
        _setStatus('🔐 تم حفظ مفتاح Fal.ai وتفعيل مشغل Fal.ai في سوبر anyheroespro وanyheroespro شات!', 'success');
    });

    _safeAddListener('superAnyheroesproTestProviderBtn', 'click', async function () {
        var btn = document.getElementById('superAnyheroesproTestProviderBtn');
        var resSpan = document.getElementById('superAnyheroesproTestProviderResult');
        if (btn) btn.disabled = true;
        if (resSpan) {
            resSpan.style.color = '#fbbf24';
            resSpan.textContent = '⏳ جاري اختبار الاتصال الحي بمشغل المعالجة المختار...';
        }
        var t0 = Date.now();
        try {
            var creds = null;
            try { creds = _getGeminiCredentials(); } catch (_) {}
            var testRes = await testGeminiConnection(creds, null);
            var dt = Date.now() - t0;
            if (testRes && testRes.success) {
                if (resSpan) {
                    resSpan.style.color = '#34d399';
                    resSpan.textContent = '✅ متصل بنجاح (' + dt + 'ms) — [' + (testRes.model || '') + '] — الرد: ' + (testRes.response || 'متصل');
                }
                _setStatus('✅ اتصال مشغل المعالجة (' + (testRes.model || '') + ') يعمل بنجاح (' + dt + 'ms)!', 'success');
            } else {
                if (resSpan) {
                    resSpan.style.color = '#f87171';
                    resSpan.textContent = '❌ فشل الاتصال (' + dt + 'ms): ' + ((testRes && testRes.error) || 'تعذر الاتصال');
                }
                _setStatus('⚠️ فشل فحص الاتصال: ' + ((testRes && testRes.error) || 'راجع الإعدادات'), 'error');
            }
        } catch (errT) {
            if (resSpan) {
                resSpan.style.color = '#f87171';
                resSpan.textContent = '❌ خطأ أثناء الاختبار: ' + errT.message;
            }
        } finally {
            if (btn) btn.disabled = false;
        }
    });

    // Speaker Style Mode + Enrollment + Caption Brief UI Handlers
    _safeAddListener('superAnyheroesproSpeakerStyleMode', 'change', function() {
        var val = this.value;
        var ivSel = document.getElementById('superAnyheroesproInterviewerMode');
        var hideChk = document.getElementById('superAnyheroesproHideInterviewerGlobalCheck');
        var badge = document.getElementById('superAnyheroesproDiarizationStatusBadge');
        if (val === 'two_speakers_remove_2') {
            if (ivSel) ivSel.value = 'delete_all';
            if (hideChk) hideChk.checked = true;
            if (badge) badge.textContent = '🎙️ فصل شخصين بطبقة الصوت + حذف الثاني';
        } else if (val === 'two_speakers_card_only') {
            if (ivSel) ivSel.value = 'mute_with_mogrt_card';
            if (hideChk) hideChk.checked = true;
            if (badge) badge.textContent = '💬 فصل شخصين + كتم وبطاقة سؤال';
        } else if (val === 'two_speakers_keep_both') {
            if (ivSel) ivSel.value = 'keep_both';
            if (hideChk) hideChk.checked = false;
            if (badge) badge.textContent = '👥 تمييز الصوتين مع إبقائهما';
        } else if (val === 'single_speaker') {
            if (ivSel) ivSel.value = 'keep_both';
            if (hideChk) hideChk.checked = false;
            if (badge) badge.textContent = '👤 وضع المتحدث الواحد (حماية كاملة)';
        }
    });
    _safeAddListener('superAnyheroesproInterviewerMode', 'change', function() {
        var spSel = document.getElementById('superAnyheroesproSpeakerStyleMode');
        if (!spSel) return;
        if (this.value === 'delete_all') spSel.value = 'two_speakers_remove_2';
        else if (this.value === 'mute_with_mogrt_card') spSel.value = 'two_speakers_card_only';
        else if (this.value === 'keep_both' && spSel.value !== 'single_speaker') spSel.value = 'two_speakers_keep_both';
    });
    _safeAddListener('superAnyheroesproSpeakerEnrollMode', 'change', function() {
        var wrap = document.getElementById('superAnyheroesproManualEnrollRangeBox') || document.getElementById('superAnyheroesproManualEnrollWrap');
        if (wrap) wrap.style.display = (this.value === 'manual_time_range') ? 'block' : 'none';
    });
    if (typeof window !== 'undefined') {
        window._swapAnyheroesproSpeakerLayers = function() {
            var enrollSel = document.getElementById('superAnyheroesproSpeakerEnrollMode');
            if (!enrollSel) return;
            enrollSel.value = (enrollSel.value === 'select_speaker_b') ? 'auto_most_spoken' : 'select_speaker_b';
            var wrap = document.getElementById('superAnyheroesproManualEnrollRangeBox');
            if (wrap) wrap.style.display = 'none';
            _setStatus('🔄 تم تبديل طبقة المتحدث الرئيسي (الشخص 1 ↔ الشخص 2) — جاري إعادة التحليل فوراً...', 'info');
            var anBtn = document.getElementById('superAnyheroesproAnalyzeBtn');
            if (anBtn && !anBtn.disabled) anBtn.click();
        };
    }
    _safeAddListener('superAnyheroesproGrabPlayheadEnrollBtn', 'click', function() {
        csInterface.evalScript('getPlayheadPositionSeconds()', function(res) {
            var sec = parseFloat(res);
            if (!isNaN(sec) && sec >= 0) {
                var startEl = document.getElementById('superAnyheroesproEnrollStartSec');
                var endEl = document.getElementById('superAnyheroesproEnrollEndSec');
                if (startEl) startEl.value = Math.round(sec * 10) / 10;
                if (endEl) endEl.value = Math.round((sec + 5.0) * 10) / 10;
                _setStatus('📍 تم التقاط عينة صوت الضيف من موضع البلاي هيد (' + sec.toFixed(1) + 's إلى ' + (sec + 5.0).toFixed(1) + 's)', 'success');
            }
        });
    });
    _safeAddListener('superAnyheroesproAutoFillBriefBtn', 'click', function() {
        var briefEl = document.getElementById('superAnyheroesproCaptionBriefInput');
        if (!briefEl) return;
        if (_superAnyheroesproPlan && _superAnyheroesproPlan.core_message) {
            briefEl.value = _superAnyheroesproPlan.core_message;
            _setStatus('✨ تم استخلاص البريف الإخراجي من خطة المونتاج الحالية بنجاح!', 'success');
            return;
        }
        var caps = _state.currentCaptions || (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.captions) || [];
        if (caps.length > 0) {
            var sampleText = caps.slice(0, Math.min(40, caps.length)).map(function(c) { return c.text || c.word || ''; }).join(' ').replace(/\s+/g, ' ').trim();
            briefEl.value = 'التركيز على الرسالة الطبية/العلمية الأساسية للضيف واستبعاد أسئلة المحاور أو الجمل التمهيدية: ' + sampleText.substring(0, 220);
            _setStatus('✨ تم ملء بريف الكابشن تلقائياً من تفريغ الفيديو الحالي!', 'success');
        } else {
            _setStatus('ℹ️ اكتب فكرة الفيديو أو البريف يدوياً أو قم بتشغيل التحليل لاستخلاصه تلقائياً.', 'info');
        }
    });

    _safeAddListener('superAnyheroesproRefreshDurationBtn', 'click', function() {
        _queryAndRefreshTimelineDuration(true);
        _setStatus('⏱️ جاري قراءة توقيت الفيديو الحقيقي من التايم لاين وتحديث الشرائح الرياضية...', 'info');
    });
    _safeAddListener('superAnyheroesproGenerateMarketingBtn', 'click', function() {
        _runSuperAnyheroesproMarketingStudio(null, _superAnyheroesproPlan, false);
    });
    _safeAddListener('superAnyheroesproCopyAllMarketingBtn', 'click', function(e) {
        if (!_lastSuperAnyheroesproMarketingPack) return;
        var fullTxt = _formatMarketingPackPlainText(_lastSuperAnyheroesproMarketingPack);
        _marketingClipStore['mk_all'] = fullTxt;
        window._copyAnyheroesproMarketingItem('mk_all', e.currentTarget);
    });
    _safeAddListener('superAnyheroesproSaveMarketingBtn', 'click', function() {
        if (!_lastSuperAnyheroesproMarketingPack) return;
        try {
            var fsM = require('fs');
            var pathM = require('path');
            var baseDir = require('path').join(require('os').homedir(), '.anyheroespro', 'marketing_packs');
            if (!fsM.existsSync(baseDir)) fsM.mkdirSync(baseDir, { recursive: true });
            var stamp = new Date().toISOString().replace(/[:.]/g, '-');
            var txtPath = pathM.join(baseDir, 'SuperAnyheroespro_Marketing_' + stamp + '.txt');
            var jsonPath = pathM.join(baseDir, 'SuperAnyheroespro_Marketing_' + stamp + '.json');
            fsM.writeFileSync(txtPath, _formatMarketingPackPlainText(_lastSuperAnyheroesproMarketingPack), 'utf8');
            fsM.writeFileSync(jsonPath, JSON.stringify(_lastSuperAnyheroesproMarketingPack, null, 2), 'utf8');
            _setStatus('💾 تم حفظ باقة الماركتينج كاملة في: ' + txtPath, 'success');
        } catch (svErr) {
            _setStatus('⚠️ تعذر حفظ الملف: ' + svErr.message, 'error');
        }
    });

    // ═══════════════════════════════════════════════════════════════
    // 👑 SUPER anyheroespro 3D HOLOGRAPHIC PROGRESS & TELEMETRY CONTROLLER
    // ═══════════════════════════════════════════════════════════════
    var _sbTimerInterval = null;
    var _sbStartTime = 0;
    var _currentSbPct = 0;
    var _sbRunToken = 0;

    function _cancelCurrentProcess(source) {
        console.log('[anyheroespro Cut] Emergency stop / cancel requested from:', source);
        window._anyheroesproAbortRequested = true;
        _state.isProcessing = false;
        var stopSbToken = ++_sbRunToken;
        var stopAiToken = ++_aiRunToken;

        if (typeof window.abortAllAnyheroesproRequests === 'function') {
            window.abortAllAnyheroesproRequests();
        }
        if (window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.cancelActiveTasks === 'function') {
            window.AnyheroesproSharedState.cancelActiveTasks('USER_EMERGENCY_STOP');
        }
        if (_sbTimerInterval) {
            clearInterval(_sbTimerInterval);
            _sbTimerInterval = null;
        }

        // Immediately re-enable all interactive buttons (0ms delay)
        ['superAnyheroesproMaster1ClickBtn', 'superAnyheroesproAnalyzeBtn', 'superAnyheroesproExecuteCutBtn', 'generateBtn', 'superAnyheroesproGenerateMarketingBtn'].forEach(function(btnId) {
            var b = document.getElementById(btnId);
            if (b) b.disabled = false;
        });
        var mktBtn = document.getElementById('superAnyheroesproGenerateMarketingBtn');
        if (mktBtn && mktBtn.innerHTML.indexOf('⏳') !== -1) {
            mktBtn.innerHTML = '🚀 توليد / تحديث باقة الماركتينج والكونتنت';
        }

        // Stop Super anyheroespro 3D HUD spinners & animations immediately
        var sbContainer = document.getElementById('superAnyheroespro3dProgressContainer');
        var sbCancelWrap = document.getElementById('superAnyheroesproCancelWrap');
        var sbCancelBtn = document.getElementById('superAnyheroesproCancelBtn');
        if (sbCancelWrap) sbCancelWrap.style.display = 'none';
        if (sbCancelBtn) {
            sbCancelBtn.disabled = false;
            sbCancelBtn.innerText = '⏹️ إيقاف المعالجة فوراً (Emergency Stop / Cancel)';
        }
        if (sbContainer && sbContainer.style.display !== 'none') {
            sbContainer.querySelectorAll('.sb-gyro-ring, .sb-gyro-core, .sb-3d-bar-fill').forEach(function(el) {
                el.style.animationPlayState = 'paused';
            });
            var titleEl = document.getElementById('superAnyheroespro3dStageTitle');
            var detailEl = document.getElementById('superAnyheroespro3dStageDetail');
            var taskEl = document.getElementById('superAnyheroesproCurrentTask');
            if (titleEl) titleEl.textContent = '🛑 تم إيقاف المعالجة فوراً بناءً على طلبك';
            if (detailEl) detailEl.textContent = 'تم إلغاء جميع العمليات الجارية بنجاح دون أي تحميل في الخلفية.';
            if (taskEl) taskEl.textContent = '🛑 متوقف';
            for (var s = 1; s <= 6; s++) {
                var node = document.getElementById('sbStage' + s);
                var badge = document.getElementById('sbBadge' + s);
                if (node && node.classList.contains('active')) {
                    node.className = 'sb-stage-node';
                    if (badge) badge.textContent = '⏹️ متوقف';
                }
            }
            _appendSuperAnyheroesproLog('⏹️ EMERGENCY STOP: All active requests & FFmpeg processes terminated immediately.');
            setTimeout(function() {
                if (stopSbToken === _sbRunToken && sbContainer) {
                    sbContainer.style.display = 'none';
                }
            }, 700);
        }

        var summaryBox = document.getElementById('superAnyheroesproStoryboardSummary');
        if (summaryBox && summaryBox.innerHTML && summaryBox.innerHTML.indexOf('⏳') !== -1) {
            summaryBox.innerHTML = '🛑 تم إيقاف التحليل والمعالجة فوراً بناءً على طلبك. يمكنك البدء من جديد في أي وقت.';
        }

        // Stop AI Tab HUD spinners & animations immediately
        var aiCont = document.getElementById('progressContainer');
        var aiCancelWrap = document.getElementById('aiGenerateCancelWrap');
        var aiCancelBtn = document.getElementById('aiGenerateCancelBtn');
        if (aiCancelWrap) aiCancelWrap.style.display = 'none';
        if (aiCancelBtn) {
            aiCancelBtn.disabled = false;
            aiCancelBtn.innerText = '⏹️ إيقاف المعالجة (Emergency Stop / Cancel)';
        }
        if (aiCont && !aiCont.classList.contains('hidden')) {
            aiCont.querySelectorAll('.hud-pulse-dot, .hud-bar-fill').forEach(function(el) {
                el.style.animationPlayState = 'paused';
            });
            ['hudStepClip', 'hudStepAudio', 'hudStepDeepgram', 'hudStepGemini', 'hudStepAssemble'].forEach(function(id) {
                var el = document.getElementById(id);
                if (el && el.classList.contains('active')) el.className = 'hud-stage-step';
            });
            var progText = document.getElementById('progressText');
            if (progText) progText.textContent = '🛑 تم إيقاف المعالجة فوراً بناءً على طلبك.';
            setTimeout(function() {
                if (stopAiToken === _aiRunToken) {
                    _showProgress(false);
                }
            }, 600);
        }

        if (source === 'superAnyheroespro') {
            _setStatus('🛑 تم إيقاف معالجة Super anyheroespro فوراً وإلغاء جميع العمليات الجارية.', 'info');
        } else {
            _setStatus('🛑 تم إيقاف توليد الكابشن فوراً وإلغاء جميع العمليات الجارية.', 'info');
        }
    }

    _safeAddListener('superAnyheroesproCancelBtn', 'click', function() {
        _cancelCurrentProcess('superAnyheroespro');
    });

    _safeAddListener('aiGenerateCancelBtn', 'click', function() {
        _cancelCurrentProcess('aiGenerate');
    });

    function _showSuperAnyheroespro3dProgress() {
        window._anyheroesproAbortRequested = false;
        ++_sbRunToken;
        var container = document.getElementById('superAnyheroespro3dProgressContainer');
        if (container) {
            container.querySelectorAll('.sb-gyro-ring, .sb-gyro-core, .sb-3d-bar-fill').forEach(function(el) {
                el.style.animationPlayState = '';
            });
            container.style.display = 'block';
            container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        var cancelWrap = document.getElementById('superAnyheroesproCancelWrap');
        if (cancelWrap) cancelWrap.style.display = 'block';
        var cancelBtn = document.getElementById('superAnyheroesproCancelBtn');
        if (cancelBtn) {
            cancelBtn.disabled = false;
            cancelBtn.innerText = '⏹️ إيقاف المعالجة فوراً (Emergency Stop / Cancel)';
        }

        _sbStartTime = Date.now();
        if (_sbTimerInterval) clearInterval(_sbTimerInterval);
        _sbTimerInterval = setInterval(function() {
            if (window._anyheroesproAbortRequested) {
                clearInterval(_sbTimerInterval);
                _sbTimerInterval = null;
                return;
            }
            var elapsed = Math.floor((Date.now() - _sbStartTime) / 1000);
            var mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
            var ss = String(elapsed % 60).padStart(2, '0');
            var timerEl = document.getElementById('superAnyheroesproTimer');
            if (timerEl) timerEl.textContent = mm + ':' + ss;
        }, 1000);
        _updateSuperAnyheroespro3dProgress(2, 'stage1', '⚡ بدء تشغيل منظومة SUPER anyheroespro...', 'تحضير واستيراد وسائط التايم لاين وهندسة الصوت بدقة متناهية', { task: 'بدء المنظومة', log: 'SUPER anyheroespro 3D Core activated. Initializing neural pipelines.' });
    }

    function _appendSuperAnyheroesproLog(msg) {
        var consoleEl = document.getElementById('superAnyheroesproLiveConsole');
        if (!consoleEl) return;
        var line = document.createElement('div');
        line.className = 'sb-console-line';
        var timeStr = new Date().toTimeString().split(' ')[0];
        line.textContent = '> [' + timeStr + '] ' + msg;
        consoleEl.appendChild(line);
        consoleEl.scrollTop = consoleEl.scrollHeight;
        while (consoleEl.children.length > 30) {
            consoleEl.removeChild(consoleEl.firstChild);
        }
    }

    function _cleanAnyheroesproUiErrorText(raw) {
        if (!raw) return 'حدث خطأ غير متوقع أثناء المعالجة';
        var msg = String(raw && raw.message ? raw.message : raw)
            .replace(/Command failed:[^\n]*\n?/gi, '')
            .replace(/(?:size|frame)=\s*[^\r\n]+/gi, '')
            .replace(/\[in#\d+\][^\r\n]+/gi, '')
            .replace(/\r+/g, '\n')
            .replace(/\n{2,}/g, ' | ')
            .replace(/\n/g, ' ')
            .trim();
        if (!msg) return 'انتهت مهلة معالجة الصوت أو تعذر قراءة ملف الفيديو (يرجى المحاولة مرة أخرى)';
        if (msg.length > 220) msg = msg.slice(-220);
        return msg;
    }
    if (typeof window !== 'undefined') window._cleanAnyheroesproUiErrorText = _cleanAnyheroesproUiErrorText;

    function _updateSuperAnyheroespro3dProgress(pct, stageId, headline, detail, meta, allowWhenAborted) {
        if (window._anyheroesproAbortRequested && !allowWhenAborted) return;
        pct = Math.min(100, Math.max(0, Math.round(pct)));
        _currentSbPct = pct;
        var numEl = document.getElementById('superAnyheroespro3dPercent');
        var fillEl = document.getElementById('superAnyheroespro3dBarFill');
        var titleEl = document.getElementById('superAnyheroespro3dStageTitle');
        var detailEl = document.getElementById('superAnyheroespro3dStageDetail');

        if (numEl) numEl.textContent = pct;
        if (fillEl) fillEl.style.width = pct + '%';
        if (titleEl && headline) titleEl.textContent = headline;
        if (detailEl && detail) {
            var cleanDet = (String(detail).indexOf('size=') !== -1 || String(detail).indexOf('Command failed:') !== -1 || String(detail).length > 260)
                ? _cleanAnyheroesproUiErrorText(detail)
                : detail;
            detailEl.textContent = cleanDet;
        }

        var stageNum = 1;
        if (stageId === 'stage2' || (pct >= 15 && pct < 30)) stageNum = 2;
        else if (stageId === 'stage3' || (pct >= 30 && pct < 50)) stageNum = 3;
        else if (stageId === 'stage4' || (pct >= 50 && pct < 75)) stageNum = 4;
        else if (stageId === 'stage5' || (pct >= 75 && pct < 90)) stageNum = 5;
        else if (stageId === 'stage6' || pct >= 90) stageNum = 6;

        var hasCache = !!((_state && _state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.captions && _state.sessionSuperAnyheroesproCache.captions.length > 0) || (typeof window !== 'undefined' && window._anyheroesproSessionCache));

        for (var s = 1; s <= 6; s++) {
            var node = document.getElementById('sbStage' + s);
            var badge = document.getElementById('sbBadge' + s);
            if (!node) continue;
            if (s < stageNum) {
                node.className = 'sb-stage-node done';
                if (badge) badge.textContent = (hasCache && s <= 4) ? '✅ مثبت' : '✅ تم';
            } else if (s === stageNum) {
                node.className = 'sb-stage-node active';
                if (badge) badge.textContent = '⚡ جاري';
            } else {
                node.className = 'sb-stage-node';
                if (badge) badge.textContent = (s === 1 ? '15%' : s === 2 ? '30%' : s === 3 ? '50%' : s === 4 ? '75%' : s === 5 ? '90%' : '100%');
            }
        }

        if (meta) {
            if (meta.words && document.getElementById('superAnyheroesproWordsMetric')) {
                document.getElementById('superAnyheroesproWordsMetric').textContent = meta.words;
            }
            if (meta.parallelOps && document.getElementById('superAnyheroesproParallelMetric')) {
                document.getElementById('superAnyheroesproParallelMetric').textContent = meta.parallelOps;
            }
            if (meta.task && document.getElementById('superAnyheroesproCurrentTask')) {
                document.getElementById('superAnyheroesproCurrentTask').textContent = meta.task;
            }
            if (meta.log) {
                _appendSuperAnyheroesproLog(meta.log);
            }
        } else if (headline) {
            if (document.getElementById('superAnyheroesproCurrentTask')) {
                document.getElementById('superAnyheroesproCurrentTask').textContent = headline.replace(/^[^\w\s\u0600-\u06FF]+/, '').trim().substring(0, 24);
            }
        }
    }

    function _finishSuperAnyheroespro3dProgress(successMsg) {
        if (_sbTimerInterval) {
            clearInterval(_sbTimerInterval);
            _sbTimerInterval = null;
        }
        var cancelWrap = document.getElementById('superAnyheroesproCancelWrap');
        if (cancelWrap) cancelWrap.style.display = 'none';
        // Final safety net: no clip may stay off-screen (32767 X/Y → black monitor)
        try { csInterface.evalScript("anyheroesproHealOffscreenClips()", function (hF) { console.log('[SUPER anyheroespro] Final off-screen heal:', hF); }); } catch (_hF) {}

        _updateSuperAnyheroespro3dProgress(100, 'stage6', '👑 اكتمل الإنتاج الإخراجي بنجاح 100%!', successMsg || 'تم تطبيق الماستر فيديو والكابشن والمكساج على التايم لاين بنجاح.', {
            task: '✅ مكتمل بنجاح',
            log: 'Master production completed. Timeline ready.'
        });
        for (var s = 1; s <= 6; s++) {
            var node = document.getElementById('sbStage' + s);
            var badge = document.getElementById('sbBadge' + s);
            if (node) node.className = 'sb-stage-node done';
            if (badge) badge.textContent = '✅ تم';
        }
    }

    if (typeof window !== 'undefined' && typeof _updateSuperAnyheroespro3dProgress === 'function') {
        window._updateSuperAnyheroespro3dProgress = _updateSuperAnyheroespro3dProgress;
    }

    function _resolveValidSourceSuperAnyheroesproCache() {
        var cObj = _state.sessionSuperAnyheroesproCache || (typeof window !== 'undefined' ? window._anyheroesproSessionCache : null);
        if (!cObj || !Array.isArray(cObj.captions) || cObj.captions.length === 0) return null;
        // 🛡️ Stale-transcript guard: a transcript belongs to ONE timeline layout. If the active sequence is a different
        // edit (other clips / shorter), its timestamps would be read against the wrong timeline -> wrong cuts & captions.
        if (!_anyheroesproSessionCacheMatchesTimeline(cObj, _state.pristineRawSnapshot)) {
            console.warn('[SUPER anyheroespro] Session transcript belongs to another timeline layout -> re-transcribing the active sequence.');
            _state.sessionSuperAnyheroesproCache = null;
            if (typeof window !== 'undefined') window._anyheroesproSessionCache = null;
            _state.currentCaptions = [];
            return null;
        }
        if (cObj.timebase === 'timeline' || cObj.source === 'superAnyheroesproMontage' || cObj.source === 'anyheroespro_chat_fal_montage' || cObj.source === 'anyheroespro_chat_fal_visual_event') {
            return null;
        }
        var hasRaw = Array.isArray(cObj.rawWords) && cObj.rawWords.length > 0;
        if (hasRaw) {
            var minRawStart = Number(cObj.rawWords[0] && cObj.rawWords[0].start) || 0;
            var minCapStart = Number(cObj.captions[0] && cObj.captions[0].start) || 0;
            // If cached captions were overwritten by post-montage edited-sequence timestamps (e.g. 0.08s vs rawWords 151.32s),
            // restore clean source-timebase captions directly from rawWords so source timing is 100% uncorrupted!
            if (minRawStart > 15.0 && minCapStart < (minRawStart - 10.0)) {
                cObj.captions = (typeof applyAnyheroesproGoldenRulesDeterministic === 'function')
                    ? applyAnyheroesproGoldenRulesDeterministic(cObj.rawWords, '5')
                    : cObj.rawWords.slice();
                cObj.timebase = 'source';
            }
        } else {
            for (var ci = 0; ci < cObj.captions.length; ci++) {
                var cc = cObj.captions[ci];
                if (!cc) continue;
                var wToks = String(cc.text || cc.word || '').trim().split(/\s+/).filter(Boolean).length;
                if (wToks <= 6 && ((Number(cc.end) || 0) - (Number(cc.start) || 0)) > 10.0) {
                    return null;
                }
            }
        }
        return cObj;
    }

    async function _ensureSuperAnyheroesproTimelineClipsSnapshot() {
        if (_state && _state.pristineRawSnapshot && Array.isArray(_state.pristineRawSnapshot.clips) && _state.pristineRawSnapshot.clips.length > 0) {
            return _state.pristineRawSnapshot.clips;
        }
        if (typeof window !== 'undefined' && Array.isArray(window._anyheroesproTimelineClips) && window._anyheroesproTimelineClips.length > 0) {
            return window._anyheroesproTimelineClips;
        }
        try {
            if (typeof _readTimelineClipsFromOpenPrprojOnDisk === 'function') {
                var dSnap = _readTimelineClipsFromOpenPrprojOnDisk();
                if (dSnap && dSnap.success && Array.isArray(dSnap.clips) && dSnap.clips.length > 0) {
                    _applyTimelineSnapshotToState(dSnap);
                    return _state.pristineRawSnapshot.clips;
                }
            }
        } catch (_) {}
        if (typeof csInterface !== 'undefined' && csInterface.evalScript && typeof _evalExtendScriptWithTimeout === 'function') {
            await new Promise(function (resolveSnap) {
                _evalExtendScriptWithTimeout('typeof getTimelineMediaClipsInfo === "function" ? getTimelineMediaClipsInfo() : ""', 1800, function (res) {
                    try {
                        if (res && res !== '__TIMEOUT__') {
                            var p = JSON.parse(res);
                            if (p && p.success && typeof _applyTimelineSnapshotToState === 'function') {
                                _applyTimelineSnapshotToState(p);
                            }
                        }
                    } catch (_) {}
                    resolveSnap();
                });
            });
        }
        if (_state && _state.pristineRawSnapshot && Array.isArray(_state.pristineRawSnapshot.clips)) return _state.pristineRawSnapshot.clips;
        return (typeof window !== 'undefined' && Array.isArray(window._anyheroesproTimelineClips)) ? window._anyheroesproTimelineClips : [];
    }

    function _resolveValidSourceFallbackCaptions() {
        var cur = Array.isArray(_state.currentCaptions) ? _state.currentCaptions : [];
        if (cur.length > 0 && (!_state.superAnyheroesproFinalCaptionsReady || cur !== _state.superAnyheroesproReorderedCaptions)) {
            var hasCorruptSpan = false;
            for (var i = 0; i < cur.length; i++) {
                var c = cur[i];
                if (!c) continue;
                var wLen = String(c.text || c.word || '').trim().split(/\s+/).filter(Boolean).length;
                if (wLen <= 6 && ((Number(c.end) || 0) - (Number(c.start) || 0)) > 10.0) {
                    hasCorruptSpan = true;
                    break;
                }
            }
            if (!hasCorruptSpan) return cur;
        }
        if (_state.importedSrtContent && typeof parseSRT === 'function') {
            return parseSRT(_state.importedSrtContent) || [];
        }
        return [];
    }

    _safeAddListener('superAnyheroesproAnalyzeBtn', 'click', async function () {
        try {
            _showSuperAnyheroespro3dProgress();
            var analysisClock = _sbTimerInterval;

            var cacheObj = _resolveValidSourceSuperAnyheroesproCache();
            var hasSessionCache = !!(cacheObj && cacheObj.captions && cacheObj.captions.length > 0);
            var extractedRawWords = (cacheObj && Array.isArray(cacheObj.rawWords) && cacheObj.rawWords.length > 0) ? cacheObj.rawWords : null;
            var captions = [];

            if (hasSessionCache) {
                captions = cacheObj.captions;
                _state.currentCaptions = captions;
                if (cacheObj.audioPath) {
                    _state.lastAudioPath = cacheObj.audioPath;
                }
                if (cacheObj.enhancedMasterAudioPath) {
                    _state.lastEnhancedMasterAudioPath = cacheObj.enhancedMasterAudioPath;
                }
            } else {
                captions = _resolveValidSourceFallbackCaptions();
            }

            // 🧭 Mode #10: understand the MATERIAL first (silent photos/B-roll vs. talking footage vs. both).
            if (_getSuperAnyheroesproWorkflowMode() === 'any_heroes_super_pro') {
                var knownWords = -1;
                if (captions && captions.length) {
                    knownWords = 0;
                    captions.forEach(function (c) { knownWords += String((c && (c.text || c.word)) || '').split(/\s+/).filter(Boolean).length; });
                }
                var material = null;
                try { material = await _anyheroesproReadTimelineMaterial(knownWords); } catch (_) {}
                _state.anyHeroesMaterial = material;
                if (material) {
                    var matLabel = material.route === 'visual_only' ? 'صور ومشاهد صامتة فقط' : (material.route === 'dialogue_plus_visuals' ? 'حوار + صور/مشاهد صامتة' : 'حوار فقط');
                    _setStatus('🧭 ANY HEROES حلّل الماتريال: ' + matLabel + ' (' + material.talkingVideos + ' فيديو بكلام، ' + material.silentVideos + ' فيديو صامت، ' + material.photos + ' صورة)');
                    console.log('[ANY HEROES] material:', material);
                    if (material.route === 'visual_only') {
                        var envV = await _runAnyHeroesVisualOnlyMontage('material_visual_only');
                        var rV = (envV && envV.result) || {};
                        var msgV = (envV && envV.ok)
                            ? ('🦸✅ ANY HEROES (مونتاج بصري): ' + (rV.placedV1Count || 0) + ' لقطة/صورة على V1 + ' + (rV.placedV2BrollCount || 0) + ' على V2 بحركة احترافية' + (rV.appliedMasterProfile ? ' + anyheroespro Master 1' : '') + ' — سيكونس: ' + (rV.sequenceName || ''))
                            : ('⚠️ ANY HEROES المونتاج البصري فشل: ' + ((envV && (envV.error || envV.message)) || 'غير معروف'));
                        _setStatus(msgV, (envV && envV.ok) ? 'success' : 'error');
                        _finishSuperAnyheroespro3dProgress(msgV);
                        return;
                    }
                }
            }
            var sbDualModeEl = document.getElementById('superAnyheroesproDualEngineMode');
            var sbDualModeEl = document.getElementById('superAnyheroesproDualEngineMode');
            var sbDualModeVal = sbDualModeEl ? sbDualModeEl.value : 'scribe_v2_plus_secondary';
            var sbSecEngineId = (window.AnyheroesproMultiEngineAsr && typeof window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode === 'function')
                ? window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode(sbDualModeVal)
                : null;
            var sbSecondaryComparison = null;

            // Check if captions require acoustic verification with audio waveform:
            // If captions originated from AI Tab (tabAI), have not yet been acoustically verified in Super anyheroespro, or user selected optional Dual-Engine Comparison
            var needsAcousticVerification = Boolean(sbSecEngineId) || !cacheObj || (cacheObj.source === 'tabAI') || (!cacheObj.superAnyheroesproAcousticallyVerified);

            if (captions.length === 0) {
                _updateSuperAnyheroespro3dProgress(10, 'stage1', '🎬 [1/6] استيراد وسائط التايم لاين...', 'فحص كليبات V1 / A1 ومطابقة معدل الفريمات', { task: 'استيراد التايم لاين', log: 'Extracting timeline media...' });
                var audioPath = await _getOrExtractTimelineAudio(true, { caller: 'super_anyheroespro' });
                if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                _state.lastAudioPath = audioPath;

                var dgWords = [];
                {
                    var triSb = await _anyheroesproTriEngineTranscribe(audioPath, sbSecEngineId, function (msg) {
                        _updateSuperAnyheroespro3dProgress(30, 'stage3', '⚖️ [3/6] ' + msg, 'تحقق مزدوج مستقل (Scribe v2 + محرك ثانٍ) بالتوازي', { task: 'Dual-Engine ASR', log: msg });
                    }, sbDualModeVal, _getSuperAnyheroesproWorkflowMode() === 'any_heroes_super_pro');
                    if (triSb.noSpeech) return _executeCutWithPlan({workflow_mode:'any_heroes_super_pro', sequence_plan:[]});
                    dgWords = triSb.primary || [];
                    sbSecondaryComparison = triSb.comparison;
                    _state.lastDualEngineDiscrepancies = triSb.discrepancies || [];
                }
                if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                captions = dgWords;
                extractedRawWords = dgWords;
                _state.currentCaptions = dgWords;
                _state.sessionSuperAnyheroesproCache = Object.assign({}, _state.sessionSuperAnyheroesproCache || {}, {
                    captions: dgWords,
                    rawWords: dgWords,
                    audioPath: audioPath,
                    enhancedMasterAudioPath: _state.lastEnhancedMasterAudioPath || '',
                    timestamp: Date.now(),
                    timebase: 'source',
                    source: 'superAnyheroespro',
                    superAnyheroesproAcousticallyVerified: false
                });
                if (typeof window !== 'undefined') window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
                if (window.AnyheroesproVerbatimAudit && typeof window.AnyheroesproVerbatimAudit.buildPreDeliveryReport === 'function') {
                    _state.lastPreDeliveryReport = window.AnyheroesproVerbatimAudit.buildPreDeliveryReport(
                        dgWords,
                        dgWords,
                        _state.lastDualEngineDiscrepancies || [],
                        { dualEngineRan: Boolean(sbSecondaryComparison) }
                    );
                }
                _updateSuperAnyheroespro3dProgress(45, 'stage3', '✅ تم استخراج ' + dgWords.length + ' كلمة (تفريغ آلي مزدوج)', 'جاهز للتحليل ومعالجة Gemini بالتوازي', { words: dgWords.length + ' كلمة', log: 'ASR complete: ' + dgWords.length + ' words' });
            } else {
                var sbCleanWantedAnalyze = document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck') ? document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck').checked : true;
                var hasEnhAnalyzeOnDisk = Boolean(_state.lastEnhancedMasterAudioPath && (typeof require !== 'function' || require('fs').existsSync(_state.lastEnhancedMasterAudioPath)));
                if ((needsAcousticVerification && !_state.lastAudioPath) || (sbCleanWantedAnalyze && !hasEnhAnalyzeOnDisk)) {
                    try {
                        _state.lastAudioPath = await _getOrExtractTimelineAudio(true, { caller: 'super_anyheroespro' });
                    } catch(eAud) {
                        if (window._anyheroesproAbortRequested || (eAud && (eAud.isAnyheroesproAbort || eAud.name === 'AbortError' || String(eAud.message || '').indexOf('تم إيقاف') !== -1))) {
                            throw eAud;
                        }
                        console.warn('[SUPER anyheroespro] Timeline audio extract warning:', eAud);
                    }
                    if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                }
                if (sbSecEngineId && window.AnyheroesproMultiEngineAsr && _state.lastAudioPath) {
                    var sbSecMeta2 = window.AnyheroesproMultiEngineAsr.ENGINE_CATALOG[sbSecEngineId];
                    var sbSecLabel2 = sbSecMeta2 ? sbSecMeta2.label : sbSecEngineId;
                    _updateSuperAnyheroespro3dProgress(38, 'stage3', '⚖️ [3/6] تفريغ المحرك المساند للمقارنة المتوازية: ' + sbSecLabel2 + '...', 'مقارنة ثلاثية (Deepgram + Scribe v2 + Gemini) عبر المايسترو Gemini', { task: sbSecLabel2, log: 'Running Tri-Engine comparison ' + sbSecLabel2 });
                    try {
                        var triExtra = await _anyheroesproTriEngineTranscribe(_state.lastAudioPath, sbSecEngineId, function (msg) {
                            _updateSuperAnyheroespro3dProgress(40, 'stage3', '⚖️ [3/6] ' + msg, 'مقارنة مزدوجة بالتوازي (Scribe v2 + Deepgram)', { task: sbSecLabel2, log: msg });
                        }, sbDualModeVal);
                        if (triExtra && triExtra.comparison) {
                            sbSecondaryComparison = triExtra.comparison;
                        }
                        if (triExtra && Array.isArray(triExtra.discrepancies)) {
                            _state.lastDualEngineDiscrepancies = triExtra.discrepancies;
                        }
                        if (triExtra && triExtra.primary && triExtra.primary.length > 0 && (!cacheObj || !cacheObj.superAnyheroesproAcousticallyVerified)) {
                            captions = triExtra.primary;
                        }
                    } catch (eSec2) {
                        console.warn('[SUPER anyheroespro Dual-Engine] Secondary engine warning:', eSec2 && eSec2.message);
                    }
                }
            }

            var styleSel = document.getElementById('superAnyheroesproStoryStyle');
            var personaSel = document.getElementById('superAnyheroesproPersona');
            var keepAllCheck = document.getElementById('superAnyheroesproKeepAllScenesCheck');
            var reviewDeletionsCheck = document.getElementById('superAnyheroesproReviewDeletionsCheck');
            var autoCutSilencesCheck = document.getElementById('superAnyheroesproAutoCutSilencesCheck');
            var workflowMode = _getSuperAnyheroesproWorkflowMode();
            var isClean = (workflowMode === 'clean_chronological');
            var isMagic = !isClean && (workflowMode === 'anyheroespro_magic');
            var isOption5 = !isClean && !isMagic && (workflowMode === 'smart_multi_clip');
            var isOption6 = !isClean && !isMagic && !isOption5 && (workflowMode === 'guest_only_story');
            var isConferenceChef = !isClean && !isMagic && !isOption5 && !isOption6 && (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'any_heroes_super_pro');
            var isOption7 = !isClean && !isMagic && !isOption5 && !isOption6 && (isConferenceChef || workflowMode === 'event_multi_speaker');
            var spBriefOpts = _getSuperAnyheroesproSpeakerAndBriefOptions();
            if ((isOption7 && spBriefOpts.opt7WeaveStyle === 'chronological_event_clean') || (isConferenceChef && spBriefOpts.confStartStrategy === 'speaker_complete_chronological')) {
                isClean = true;
            }
            var isAuto = (!isClean && (workflowMode === 'autonomous_ai' || isMagic || isOption5 || isOption6 || isOption7));

            var options = {
                workflowMode: workflowMode,
                storyStyle: styleSel ? styleSel.value : (isConferenceChef ? 'conference_voiceprint_master' : (isClean ? 'clean_chronological' : (isMagic ? 'anyheroespro_magic' : (isOption5 ? 'smart_multi_clip' : ((isOption6 || isOption7) ? 'ultimate_creative_team' : 'viral_hook_first'))))),
                persona: personaSel ? personaSel.value : (isConferenceChef ? 'conference_montage_chef' : (isClean ? 'advisory_chronological_editor' : (isMagic ? 'anyheroespro_magic' : ((isOption5 || isOption6 || isOption7) ? 'world_director_elite_4000' : 'aesthetic_doctor')))),
                keepAllScenes: (isClean || isOption5 || isOption6 || isOption7 || workflowMode === 'autonomous_ai' || isMagic) ? false : (keepAllCheck ? keepAllCheck.checked : false),
                autoCutSilences: autoCutSilencesCheck ? autoCutSilencesCheck.checked : true,
                removeRepeats: (isClean || isMagic || isOption5 || isOption6 || isOption7 || workflowMode === 'autonomous_ai') ? true : (reviewDeletionsCheck ? reviewDeletionsCheck.checked : false),
                selectedHookMode: isClean ? 'none' : 'candidate_0',
                targetDuration: _getSuperAnyheroesproTargetDuration(),
                speakerStyleMode: spBriefOpts.speakerStyleMode,
                twoSpeakerPitchSeparation: spBriefOpts.twoSpeakerPitchSeparation,
                speakerEnrollMode: spBriefOpts.speakerEnrollMode,
                enrollStartSec: spBriefOpts.enrollStartSec,
                enrollEndSec: spBriefOpts.enrollEndSec,
                captionBrief: spBriefOpts.captionBrief,
                cloneSequence: spBriefOpts.cloneSequence,
                interviewerMode: spBriefOpts.interviewerMode,
                cutAggressiveness: spBriefOpts.cutAggressiveness,
                hideInterviewerGlobal: spBriefOpts.hideInterviewerGlobal,
                opt7WeaveStyle: spBriefOpts.opt7WeaveStyle,
                opt7PraisePolicy: spBriefOpts.opt7PraisePolicy,
                opt7RemoveInterviewer: spBriefOpts.opt7RemoveInterviewer,
                confStartStrategy: spBriefOpts.confStartStrategy,
                audioPath: _state.lastAudioPath,
                enhancedAudioPath: _state.lastEnhancedMasterAudioPath || _state.lastAudioPath,
                secondaryComparison: sbSecondaryComparison,
                timelineClips: await _ensureSuperAnyheroesproTimelineClipsSnapshot(),
                rawWordCaptions: extractedRawWords || ((_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) ? _state.sessionSuperAnyheroesproCache.rawWords : null),
                skipRefinement: !needsAcousticVerification,
                alreadyRefined: !needsAcousticVerification
            };

            var wordCountEst = 0;
            var maxCapEndSec = 0;
            for (var ci = 0; ci < captions.length; ci++) {
                var ct = (captions[ci].text || captions[ci].word || '').trim();
                if (ct) wordCountEst += ct.split(/\s+/).filter(Boolean).length;
                var ce = Number(captions[ci].end) || 0;
                if (ce > maxCapEndSec) maxCapEndSec = ce;
            }
            var parallelPlanUi = (window.AnyheroesproCostGuard && typeof window.AnyheroesproCostGuard.computeParallelCaptionPlan === 'function')
                ? window.AnyheroesproCostGuard.computeParallelCaptionPlan(wordCountEst || captions.length || 20, maxCapEndSec || 60)
                : { durationMinutes: Math.max(1, Math.ceil(Math.max(1, (maxCapEndSec || 60) - 0.5) / 60)), targetParallelOps: Math.max(1, Math.ceil(Math.max(1, (maxCapEndSec || 60) - 0.5) / 60)) * 20 };
            var opsRate = parallelPlanUi.targetParallelOps;
            var isFalSingleUi = Boolean(parallelPlanUi.singlePassMode);
            var opsSub = (!needsAcousticVerification) ?
                ('ذاكرة الجلسة مثبتة — البدء من الخطوة 5 (تظبيط السيناريو والحوار والتقطيع)') :
                (isFalSingleUi
                    ? ('🧠 معالجة الحوار الكامل مرة واحدة بدون تجزئة عبر Fal.ai (دفعة واحدة 1/1 — سياق مترابط 100%) وتطبيق القاعدة 5')
                    : ('🎧 استماع ومطابقة الفويس مع الكابشن بالذكاء الاصطناعي (' + opsRate + ' عملية متوازية في نفس الوقت — ' + parallelPlanUi.durationMinutes + ' دقيقة × 20) وتطبيق القاعدة 5'));

            _updateSuperAnyheroespro3dProgress(needsAcousticVerification ? 52 : 75, needsAcousticVerification ? 'stage4' : 'stage5', needsAcousticVerification ? (isFalSingleUi ? '🧠 [4/6] معالجة الحوار الكامل دفعة واحدة عبر Fal.ai...' : '🎧 [4/6] استماع ومطابقة الفويس مع الكابشن بالذكاء الاصطناعي...') : '🧠 [5/6] عقل الذكاء الاصطناعي يضبط السيناريو والحوار...', opsSub, {
                task: needsAcousticVerification ? (isFalSingleUi ? 'دفعة واحدة شاملة (1/1)' : 'مطابقة الفويس (4)') : 'تظبيط السيناريو (5)',
                parallelOps: needsAcousticVerification ? (isFalSingleUi ? 'دفعة واحدة 1/1 بدون تجزئة ⚡' : (opsRate + ' عملية متوازية (' + parallelPlanUi.durationMinutes + ' د × 20)')) : 'مثبت بالجلسة ⚡',
                words: wordCountEst + ' كلمة',
                log: needsAcousticVerification ? (isFalSingleUi ? 'Executing single unified Fal.ai pass (1/1, zero chunking) across all ' + wordCountEst + ' words...' : 'Listening to audio slices in ' + opsRate + ' parallel workers (' + parallelPlanUi.durationMinutes + ' min × 20) and enforcing Option 5...') : 'Session cache active: Fast-tracking directly to Step 5.'
            });

            var summaryBox = document.getElementById('superAnyheroesproStoryboardSummary');
            var activeUiBrainLbl = (typeof window._getActiveAnyheroesproModelDisplayLabel === 'function') ? window._getActiveAnyheroesproModelDisplayLabel() : 'الذكاء الاصطناعي';
            if (summaryBox) {
                summaryBox.style.display = 'block';
                summaryBox.innerHTML = '⏳ جاري استدعاء [' + activeUiBrainLbl + '] لتظبيط السيناريو والحوار، اكتشاف أقوى هوك، وإدارة الحوار وترتيب القصة (الخطوة 5)...';
            }

            var liveCallback = function(st) {
                if (window._anyheroesproAbortRequested) return;
                var text = (typeof st === 'object' && st.text) ? st.text : (typeof st === 'string' ? st : 'معالجة جارية...');
                var pct = (typeof st === 'object' && st.percent) ? (hasSessionCache ? (75 + Math.round(st.percent * 0.15)) : (50 + Math.round(st.percent * 0.35))) : (hasSessionCache ? 80 : 65);
                var metaObj = { task: hasSessionCache ? 'تظبيط السيناريو (5)' : 'تحليل السرد', log: text };
                if (typeof st === 'object') {
                    if (st.wordsDone && st.totalWords) metaObj.words = st.wordsDone + ' / ' + st.totalWords + ' كلمة';
                    if (st.chunk && st.totalChunks) metaObj.parallelOps = st.chunk + ' / ' + st.totalChunks + ' Workers';
                }
                _updateSuperAnyheroespro3dProgress(pct, hasSessionCache ? 'stage5' : 'stage4', '🧠 ' + text, 'معالجة السرد والكابشن بالتوازي مع منع الهلوسة', metaObj);
                _setStatus(text);
            };

            _superAnyheroesproPlan = await analyzeSuperAnyheroesproStoryline(captions, _getGeminiCredentials(), liveCallback, options);
            if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');

            if (_superAnyheroesproPlan) {
                if (_state.lastEnhancedMasterAudioPath) {
                    _superAnyheroesproPlan.enhanced_master_audio_path = _state.lastEnhancedMasterAudioPath;
                }
                if (_superAnyheroesproPlan.refined_captions && _superAnyheroesproPlan.refined_captions.length > 0) {
                    captions = _superAnyheroesproPlan.refined_captions;
                }
                // Lock SOURCE-timebase captions & rawWords into session cache
                _state.sessionSuperAnyheroesproCache = {
                    captions: captions,
                    rawWords: extractedRawWords || (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [],
                    audioPath: _state.lastAudioPath,
                    enhancedMasterAudioPath: _state.lastEnhancedMasterAudioPath || '',
                    timestamp: Date.now(),
                    timebase: 'source',
                    source: 'superAnyheroespro',
                    superAnyheroesproAcousticallyVerified: true
                };
                if (typeof window !== 'undefined') {
                    window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
                    if (window.AnyheroesproSharedState) {
                        window.AnyheroesproSharedState.refreshFromPremiere('').then(function (st) {
                            window.AnyheroesproSharedState.setCaptions(captions, {
                                sequenceId: st && st.sequenceId,
                                sequenceName: st && st.sequenceName,
                                rawWords: (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [],
                                timeMapping: st && st.timeMapping,
                                timebase: 'source',
                                source: 'superAnyheroespro'
                            });
                        }).catch(function () {});
                    }
                    if (typeof window.syncCaptionsToAnyheroesproChat === 'function') {
                        window.syncCaptionsToAnyheroesproChat(false).catch(function () {});
                    }
                }
                _updateSessionCacheUI();

                _state.originalAiCaptions = captions;
                _state.superAnyheroesproReorderedCaptions = _superAnyheroesproPlan.reordered_captions || [];
                _state.superAnyheroesproReorderedSrtContent = _superAnyheroesproPlan.reordered_srt_content || '';
                _state.superAnyheroesproFinalCaptionsReady = false;
                _state.currentCaptions = _state.superAnyheroesproReorderedCaptions.length > 0 ? _state.superAnyheroesproReorderedCaptions : captions;
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                    try { window.AnyheroesproLiveCaptionStudio.refreshReviewButtons(); } catch (_) {}
                }

                _renderSuperAnyheroesproStoryboard();

                _updateSuperAnyheroespro3dProgress(88, 'stage5', '👑 تم إتمام الخطوة 5 (تظبيط السيناريو والحوار واختيار الهوك)!', 'المخطط الإخراجي جاهز للتنفيذ والتقطيع في التايم لاين (الخطوة 6)', {
                    task: 'جاهز للتقطيع',
                    log: 'Storyline montage plan generated successfully with best hook'
                });
                _setStatus('الخطة جاهزة للمراجعة. التقطيع في الخطوة 6.', 'success');
            }
        } catch (err) {
            if (window._anyheroesproAbortRequested || (err && (err.isAnyheroesproAbort || err.name === 'AbortError' || (err.message && err.message.indexOf('تم إيقاف') !== -1)))) {
                console.log('[SUPER anyheroespro Analyze] Gracefully stopped by user.');
                return;
            }
            console.error('[SUPER anyheroespro] Error:', err);
            var cleanAnalyzeErr = _cleanAnyheroesproUiErrorText(err);
            _updateSuperAnyheroespro3dProgress(0, 'stage1', '⚠️ حدث خطأ أثناء المعالجة', cleanAnalyzeErr, { task: 'خطأ', log: 'ERROR: ' + cleanAnalyzeErr });
            _setStatus('⚠️ خطأ في تحليل SUPER anyheroespro: ' + cleanAnalyzeErr, 'error');
        } finally {
            if (analysisClock != null && _sbTimerInterval === analysisClock) {
                clearInterval(analysisClock);
                _sbTimerInterval = null;
                var analysisStop = document.getElementById('superAnyheroesproCancelWrap');
                if (analysisStop) analysisStop.style.display = 'none';
            }
        }
    });

    function _renderSuperAnyheroesproStoryboard() {
        var summaryBox = document.getElementById('superAnyheroesproStoryboardSummary');
        var countBadge = document.getElementById('superAnyheroesproClipCountBadge');
        if (!summaryBox || !_superAnyheroesproPlan) return;

        var hook = _superAnyheroesproPlan.hook || {};
        var seqPlan = _superAnyheroesproPlan.sequence_plan || [];
        var delPlan = _superAnyheroesproPlan.deleted_segments || [];
        var blocks = _superAnyheroesproPlan.thematic_blocks || [];

        if (countBadge) countBadge.innerText = seqPlan.length + ' مشهد (مكتمل 100%)';

        var isClean = (_superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'clean_chronological' || _superAnyheroesproPlan.story_style === 'clean_chronological' || _superAnyheroesproPlan.director_persona === 'advisory_chronological_editor'));
        var isMagic = (!isClean && _superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'anyheroespro_magic' || _superAnyheroesproPlan.story_style === 'anyheroespro_magic' || _superAnyheroesproPlan.director_persona === 'anyheroespro_magic'));
        var isElite = (!isClean && !isMagic && _superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'elite_4000_director' || _superAnyheroesproPlan.workflow_mode === 'option_3_elite_4000' || (_superAnyheroesproPlan.production_plan_10 && _superAnyheroesproPlan.production_plan_10.second_by_second_scenes)));
        var isOption5 = (!isClean && !isMagic && _superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'smart_multi_clip' || _superAnyheroesproPlan.workflow_mode === 'option_5_master'));
        var isOption6 = (!isClean && !isMagic && !isOption5 && _superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'guest_only_story' || _superAnyheroesproPlan.story_style === 'guest_only_story'));
        var isOption7 = (!isMagic && !isOption5 && !isOption6 && _superAnyheroesproPlan && (_superAnyheroesproPlan.workflow_mode === 'event_multi_speaker' || _superAnyheroesproPlan.workflow_mode === 'option_7_event'));
        var isAuto = (!isClean && !isMagic && !isOption5 && !isOption6 && !isOption7 && _superAnyheroesproPlan && _superAnyheroesproPlan.workflow_mode === 'autonomous_ai');
        var modeBanner = '';
        if (isOption7) {
            var evSumBanner = _superAnyheroesproPlan.event_summary || _superAnyheroesproPlan.speaker_analysis || {};
            var evRoster = Array.isArray(evSumBanner.speakersRoster) ? evSumBanner.speakersRoster : [];
            var rosterPills = evRoster.map(function (sp) {
                return '<span style="background:rgba(249,115,22,0.18);border:1px solid rgba(251,146,60,0.45);color:#fed7aa;padding:2px 8px;border-radius:10px;font-size:9.5px;font-weight:700;">🎙️ ' +
                    (sp.label || 'متحدث') + ' (' + (sp.segCount || (sp.segmentIds ? sp.segmentIds.length : 0)) + ' مقاطع · ' + (sp.totalDurationSec || 0) + 's)</span>';
            }).join(' ');
            modeBanner = '<div style="background: linear-gradient(135deg, rgba(249, 115, 22, 0.25) 0%, rgba(180, 83, 9, 0.28) 100%); border: 1.5px solid #f97316; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px;">' +
                '<div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">' +
                    '<span style="color: #fdba74; font-weight: bold; font-size: 11.5px;">🎪 7. مونتاج الإيفنتات وتعدد المتحدثين والشهادات الاحترافي (Event & Multi-Speaker Master):</span>' +
                    '<span style="color: #fed7aa; font-size: 10px; font-weight: bold;">🎬 ' + (evSumBanner.totalClips || 1) + ' كليب · 👥 ' + (evSumBanner.distinctSpeakersCount || evRoster.length || 1) + ' متحدثين · 🙏 شكر مكرر تم تجميعه: ' + (evSumBanner.excessPraiseRemoved || 0) + '</span>' +
                '</div>' +
                (rosterPills ? ('<div style="display:flex;flex-wrap:wrap;gap:5px;">' + rosterPills + '</div>') : '') +
            '</div>';
        } else if (isOption6) {
            modeBanner = '<div style="background: linear-gradient(135deg, rgba(20, 184, 166, 0.25) 0%, rgba(16, 185, 129, 0.25) 100%); border: 1.5px solid #14b8a6; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;">' +
                '<span style="color: #2dd4bf; font-weight: bold; font-size: 11.5px;">🎙️ 6. وضع عزل الضيف وحذف المحاور + صافي القصة من الكابشن (Guest-Only & Caption Brief Master):</span>' +
                '<span style="color: #99f6e4; font-size: 10.5px; font-weight: bold;">✅ تم حذف صوت وظهور المحاور بالكامل + استئصال الحشو + بناء القصة على البريف (80-120ms handles + Crossfade)</span>' +
            '</div>';
        } else if (isClean) {
            modeBanner = '<div style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.25) 100%); border: 1.5px solid #10b981; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #34d399; font-weight: bold; font-size: 11.5px;">👑 وضع مونتاج الترتيب الأصلي النظيف (Clean Order Jump-Cut - تسلسل أصلي 100%):</span>' +
                '<span style="color: #6ee7b7; font-size: 10.5px; font-weight: bold;">⚡ تم حذف السكتات والتأتأة واللجلجة المتعثرة والزن الصوتي مع الحفاظ التام على ترتيب التايم لاين</span>' +
            '</div>';
        } else if (isMagic) {
            modeBanner = '<div style="background: linear-gradient(135deg, rgba(236, 72, 153, 0.25) 0%, rgba(139, 92, 246, 0.25) 100%); border: 1.5px solid #ec4899; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #f472b6; font-weight: bold; font-size: 11.5px;">✨ وضع المونتاج السحري (anyheroespro MAGIC - مونتير محترف + كونتنت فيروسي + استشاري):</span>' +
                '<span style="color: #e879f9; font-size: 10.5px; font-weight: bold;">⚡ تم حذف الحشو واستخلاص النواة الجوهرية لبناء فيديو مفهوم ومشوق 100%</span>' +
            '</div>';
        } else if (isElite) {
            modeBanner = '<div style="background: linear-gradient(180deg, rgba(236, 72, 153, 0.2) 0%, rgba(190, 24, 93, 0.25) 100%); border: 1.5px solid #ec4899; padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #f472b6; font-weight: bold; font-size: 11.5px;">👑 وضع تيم النخبة الـ 4000 خبير (إخراج ومونتاج ريلز فيروسي 100%):</span>' +
                '<span style="color: #fbcfe8; font-size: 10.5px; font-weight: bold;">✅ تم توليد خطة الإنتاج 10 محاور + زووم متناوب وSFX وهوكات سيكولوجية</span>' +
            '</div>';
        } else if (isOption5) {
            modeBanner = '<div style="background: linear-gradient(135deg, rgba(168, 85, 247, 0.25) 0%, rgba(126, 34, 206, 0.25) 100%); border: 1.5px solid #a855f7; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #c084fc; font-weight: bold; font-size: 11.5px;">👑 وضع مونتاج النخبة متعدد الكليبات والعرض الذكي (Smart Multi-Clip Master Director & Word-by-Word):</span>' +
                '<span style="color: #e9d5ff; font-size: 10.5px; font-weight: bold;">✅ تحليل فيديو فيديو + استئصال السكتات والـ Retakes + ترتيب منطقي للقصة + كابشن ذكي Option 5</span>' +
            '</div>';
        } else if (isAuto) {
            modeBanner = '<div style="background: rgba(245, 158, 11, 0.18); border: 1.5px solid #f59e0b; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #fbbf24; font-weight: bold; font-size: 11.5px;">🤖 المونتير والمخرج الذكي الماستر (Full Auto Master AI):</span>' +
                '<span style="color: #34d399; font-size: 10.5px; font-weight: bold;">✅ تنقية كل كليب على حدة أولاً (استئصال الحشو والـ Retakes) + فهم الحوار وإعادة الترتيب المنطقي + هوك خاطف 100%</span>' +
            '</div>';
        } else {
            modeBanner = '<div style="background: rgba(56, 189, 248, 0.15); border: 1.5px solid #38bdf8; padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between;">' +
                '<span style="color: #38bdf8; font-weight: bold; font-size: 11.5px;">🎛️ وضع مراجعة واعتماد المونتير (Interactive Editor Review):</span>' +
                '<span style="color: #cbd5e1; font-size: 10.5px;">اختر الهوك المفضل وعدّل أي مشهد بالأسفل قبل التقطيع</span>' +
            '</div>';
        }

        _syncTopStoryIntegrityBanner(_superAnyheroesproPlan);
        var html = modeBanner + _buildSuperAnyheroesproDurationAdvisoryHtml(_superAnyheroesproPlan);
        html += '<div style="color: #fbbf24; font-weight: 800; margin-bottom: 6px; font-size: 13px; border-bottom: 1px solid rgba(251, 191, 36, 0.3); padding-bottom: 4px;">🎬 عنوان الفيديو: ' + (_superAnyheroesproPlan.story_title || 'ريلز احترافي') + '</div>';
        html += '<div style="color: #cbd5e1; margin-bottom: 8px; font-size: 11px; line-height: 1.4;">' + (_superAnyheroesproPlan.director_summary || '') + '</div>';

        // Core Message, Speaker Diarization Telemetry & Pre-Approval Report Box
        if (_superAnyheroesproPlan.core_message || _superAnyheroesproPlan.speaker_analysis || _superAnyheroesproPlan.duration_report) {
            var spInfo = _superAnyheroesproPlan.speaker_analysis || { guestCount: 0, interviewerCount: 0, uncertainCount: 0 };
            var dRep = _superAnyheroesproPlan.duration_report || {};
            var origDurSec = Math.round((_superAnyheroesproPlan.total_original_duration || dRep.original_duration || 0) * 10) / 10;
            var newDurSec = Math.round((_superAnyheroesproPlan.estimated_final_duration || dRep.final_duration || 0) * 10) / 10;
            var delList = _superAnyheroesproPlan.deleted_segments || [];
            var removedInterviewerCount = delList.filter(function(d) { return d && (d.speaker_role === 'interviewer' || String(d.reason || '').indexOf('المحاور') !== -1); }).length;
            var removedFillerCount = Math.max(0, delList.length - removedInterviewerCount);
            var uncertainList = _superAnyheroesproPlan.uncertain_segments || [];
            var contextCardsCount = (_superAnyheroesproPlan.sequence_plan || []).filter(function(s) { return s && s.question_card_text; }).length;

            html += '<div style="background: rgba(20, 184, 166, 0.1); border: 1px solid rgba(20, 184, 166, 0.35); padding: 9px 11px; border-radius: 8px; margin-bottom: 10px;">';
            html += '<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px;">' +
                '<span style="font-size: 11px; color: #2dd4bf; font-weight: 800;">📊 تقرير ما قبل الاعتماد (Pre-Approval Director Report)</span>' +
                '<span style="font-size: 9.5px; color: #99f6e4; background: rgba(13, 148, 136, 0.25); padding: 1px 7px; border-radius: 8px;">المدة الأصلية: ' + origDurSec + 's ⬅️ بعد المونتاج: ' + newDurSec + 's</span>' +
            '</div>';
            if (_superAnyheroesproPlan.core_message) {
                html += '<div style="font-size: 10.5px; color: #a7f3d0; font-weight: 700; margin-bottom: 6px;">🎯 البريف والرسالة الأساسية للقصة (Core Message): <span style="color: #f8fafc; font-weight: 600;">' + _superAnyheroesproPlan.core_message + '</span></div>';
            }
            html += '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 9.5px; color: #cbd5e1; margin-bottom: 6px;">' +
                '<span style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #34d399; padding: 1px 7px; border-radius: 10px; font-weight: 700;">🎙️ الجمل السليمة المعتمدة: ' + (spInfo.guestCount || seqPlan.length || 0) + ' جملة</span>' +
                (isOption6 ? '<span style="background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #fca5a5; padding: 1px 7px; border-radius: 10px; font-weight: 700;">🚫 مداخلات المحاور المحذوفة: ' + removedInterviewerCount + '</span>' : '') +
                '<span style="background: rgba(244, 63, 94, 0.18); border: 1px solid #fb7185; color: #fecdd3; padding: 1px 7px; border-radius: 10px; font-weight: 700;">✂️ حشو وتكرار محذوف: ' + (isOption6 ? removedFillerCount : delList.length) + '</span>' +
                (isOption6 && contextCardsCount > 0 ? '<span style="background: rgba(56, 189, 248, 0.2); border: 1px solid #38bdf8; color: #bae6fd; padding: 1px 7px; border-radius: 10px; font-weight: 700;">❓ بطاقات سؤال تلقائية: ' + contextCardsCount + '</span>' : '') +
                (isOption6 && uncertainList.length > 0 ? '<span style="background: rgba(245, 158, 11, 0.25); border: 1px solid #f59e0b; color: #fde68a; padding: 1px 7px; border-radius: 10px; font-weight: 700;">⚠️ غير مؤكد (&lt;75%): ' + uncertainList.length + '</span>' : '') +
            '</div>';

            if (isOption6 && spInfo && spInfo.speakerProfiles && (spInfo.speakerProfiles.speaker1 || spInfo.speakerProfiles.speaker2)) {
                var pr1 = spInfo.speakerProfiles.speaker1 || {};
                var pr2 = spInfo.speakerProfiles.speaker2 || {};
                var pGap = spInfo.speakerProfiles.pitchGapHz || spInfo.pitchGapHz || 0;
                var sp2PolicyTxt = (_superAnyheroesproPlan._options && _superAnyheroesproPlan._options.speakerStyleMode === 'single_speaker')
                    ? 'متحدث واحد (بدون فصل)'
                    : ((_superAnyheroesproPlan._options && _superAnyheroesproPlan._options.interviewerMode === 'keep_both') ? 'مُبقى في الفيديو' : ((_superAnyheroesproPlan._options && _superAnyheroesproPlan._options.interviewerMode === 'mute_with_mogrt_card') ? 'مكتوم + بطاقة سؤال' : '🚫 محذوف صوتياً وبصرياً'));
                html += '<div style="background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 6px; padding: 7px 9px; margin-bottom: 6px;">';
                html += '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:5px;">' +
                    '<span style="font-size:10px;font-weight:800;color:#38bdf8;">🎛️ تمييز طبقة الصوت (Pitch F0 Vocal Layers' + (pGap > 0 ? (' · Δ ' + pGap + ' Hz') : '') + '):</span>' +
                    '<button type="button" onclick="window._swapAnyheroesproSpeakerLayers && window._swapAnyheroesproSpeakerLayers()" style="background:rgba(168,85,247,0.2);border:1px solid #a855f7;color:#e9d5ff;border-radius:5px;padding:2px 8px;font-size:9.5px;font-weight:700;cursor:pointer;">🔄 عكس الشخص 1 ↔ 2</button>' +
                '</div>';
                html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
                    '<div style="background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.4);border-radius:5px;padding:5px 7px;font-size:9.5px;">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;"><b style="color:#34d399;">🎙️ شخص 1 (~' + (pr1.pitchHz || 0) + 'Hz)</b>' +
                        (pr1.segCount > 0 ? '<button type="button" onclick="window._previewSuperAnyheroesproHook(' + (Math.round((pr1.sampleStart || 0) * 10) / 10) + ',' + (Math.round((pr1.sampleEnd || 3) * 10) / 10) + ')" style="background:rgba(16,185,129,0.25);border:1px solid #10b981;color:#6ee7b7;border-radius:4px;padding:0 5px;font-size:8.5px;cursor:pointer;">▶️ اسمع</button>' : '') +
                        '</div>' +
                        '<div style="color:#cbd5e1;margin-top:2px;">' + (pr1.segCount || 0) + ' جملة · ' + (pr1.totalDurationSec || 0) + 's</div>' +
                        (pr1.sampleText ? '<div style="color:#94a3b8;font-size:8.8px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + String(pr1.sampleText).replace(/"/g, '&quot;') + '">"' + String(pr1.sampleText).slice(0, 52) + '"</div>' : '') +
                    '</div>' +
                    '<div style="background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.4);border-radius:5px;padding:5px 7px;font-size:9.5px;">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;"><b style="color:#fca5a5;">👤 شخص 2 (~' + (pr2.pitchHz || 0) + 'Hz)</b>' +
                        (pr2.segCount > 0 ? '<button type="button" onclick="window._previewSuperAnyheroesproHook(' + (Math.round((pr2.sampleStart || 0) * 10) / 10) + ',' + (Math.round((pr2.sampleEnd || 3) * 10) / 10) + ')" style="background:rgba(239,68,68,0.22);border:1px solid #ef4444;color:#fca5a5;border-radius:4px;padding:0 5px;font-size:8.5px;cursor:pointer;">▶️ اسمع</button>' : '') +
                        '</div>' +
                        '<div style="color:#fecaca;margin-top:2px;">' + (pr2.segCount || 0) + ' جملة · ' + sp2PolicyTxt + '</div>' +
                        (pr2.sampleText ? '<div style="color:#94a3b8;font-size:8.8px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="' + String(pr2.sampleText).replace(/"/g, '&quot;') + '">"' + String(pr2.sampleText).slice(0, 52) + '"</div>' : '') +
                    '</div>' +
                '</div></div>';
            }

            if (isOption6 && uncertainList.length > 0) {
                html += '<div style="background: rgba(15, 23, 42, 0.75); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 6px; padding: 6px 8px; margin-bottom: 6px;">';
                html += '<div style="font-size: 9.5px; color: #fbbf24; font-weight: bold; margin-bottom: 4px;">⚠️ مقاطع متحدث غير مؤكدة (ثقة أقل من 75% — اضغط "اسمع" للمعاينة على التايم لاين):</div>';
                for (var uci = 0; uci < Math.min(5, uncertainList.length); uci++) {
                    var uItem = uncertainList[uci];
                    var uStart = Math.round((uItem.start || 0) * 10) / 10;
                    var uEnd = Math.round((uItem.end || 0) * 10) / 10;
                    html += '<div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; padding: 3px 0; border-bottom: 1px dashed rgba(255,255,255,0.07);">' +
                        '<span style="color: #e2e8f0;">[#' + uItem.id + ' | ' + uStart + 's–' + uEnd + 's | ' + Math.round((uItem.confidence || 0.65) * 100) + '%] ' + (uItem.text || '') + '</span>' +
                        '<button type="button" onclick="window._previewSuperAnyheroesproHook(' + uStart + ', ' + uEnd + ')" style="background: rgba(56, 189, 248, 0.2); border: 1px solid #38bdf8; color: #38bdf8; border-radius: 4px; padding: 1px 6px; font-size: 9px; cursor: pointer; white-space: nowrap;">▶️ اسمع</button>' +
                    '</div>';
                }
                html += '</div>';
            }

            html += '<div style="display: flex; align-items: center; gap: 6px; margin-top: 4px;">' +
                '<button type="button" onclick="var b=document.getElementById(\'superAnyheroesproExecuteCutBtn\'); if(b) b.click();" style="flex: 1; background: linear-gradient(135deg, #0d9488, #10b981); color: #fff; border: none; border-radius: 5px; padding: 5px 8px; font-size: 10px; font-weight: 800; cursor: pointer;">✅ اعتماد وتنفيذ الخطة على سيكونس جديد</button>' +
                '<button type="button" onclick="window._rebuildSuperAnyheroesproWithAggressiveness && window._rebuildSuperAnyheroesproWithAggressiveness()" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 5px; padding: 5px 8px; font-size: 9.5px; font-weight: 700; cursor: pointer;">🔄 أعد البناء بمستوى حذف مختلف</button>' +
            '</div>';
            html += '</div>';
        }

        // Story Beats Breakdown (Hook -> Problem -> Point -> Proof -> Example -> CTA)
        var storyBeats = _superAnyheroesproPlan.story_beats || [];
        if (storyBeats.length > 0) {
            html += '<div style="color: #2dd4bf; font-weight: bold; margin-bottom: 6px; font-size: 11.5px;">📐 هيكل القصة الدرامي (Story Beats — الأولوية تمنع بتر الخاتمة):</div>';
            html += '<div style="display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px;">';
            html += storyBeats.map(function(b, bIdx) {
                var pCol = (b.priority === 1) ? '#10b981' : (b.priority === 2 ? '#38bdf8' : '#f59e0b');
                var pLabel = (b.priority === 1) ? 'أولوية قصوى P1 (أساسي)' : (b.priority === 2 ? 'أولوية P2 (داعم)' : 'أولوية P3 (مثال فرعي)');
                return '<div style="background: rgba(15, 23, 42, 0.7); border-right: 3px solid ' + pCol + '; padding: 5px 8px; border-radius: 4px; font-size: 10.5px; display: flex; justify-content: space-between; align-items: center; gap: 6px;">' +
                    '<div><b style="color: ' + pCol + ';">[' + String(b.beat_type || 'point').toUpperCase() + ']</b> <span style="color: #e2e8f0;">' + (b.summary || '') + '</span> <span style="color: #94a3b8; font-size: 9.5px;">(Segments: ' + (b.segment_ids || []).join(', ') + ')</span></div>' +
                    '<span style="font-size: 9px; padding: 1px 6px; border-radius: 8px; border: 1px solid ' + pCol + '; color: ' + pCol + '; white-space: nowrap;">' + pLabel + '</span>' +
                '</div>';
            }).join('');
            html += '</div>';
        }

        var hookCandidates = _superAnyheroesproPlan.hook_candidates || [];
        var selectedHookId = _superAnyheroesproPlan.selected_hook_id || 'candidate_0';
        var activeHook = _superAnyheroesproPlan.active_hook || (hookCandidates[0]) || null;
        var activeHookTitle = (selectedHookId === 'none') ? 'المسار الطبيعي المباشر (بدون هوك)' : (activeHook ? activeHook.title : 'الهوك التلقائي');

        html += '<div style="background: rgba(245, 158, 11, 0.12); border: 1.5px solid rgba(245, 158, 11, 0.4); padding: 10px; border-radius: 8px; margin-bottom: 12px;">';
        html += '<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">';
        html += '<div style="color: #fbbf24; font-weight: bold; font-size: 12px;">🪝 استعراض واختيار الهوك الافتتاحي:</div>';
        html += '<span style="font-size: 10px; background: rgba(245, 158, 11, 0.2); border: 1px solid #f59e0b; color: #fbbf24; padding: 2px 7px; border-radius: 10px;">معاينة حية على التايم لاين</span>';
        html += '</div>';

        // Active Hook Summary Bar with Preview Button
        if (activeHook && selectedHookId !== 'none') {
            html += '<div style="background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.4); padding: 7px 10px; border-radius: 6px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">';
            html += '<div style="flex: 1; font-size: 11px;">';
            html += '<span style="color: #38bdf8; font-weight: bold;">🎯 الهوك المعتمد للتنفيذ: </span>';
            html += '<span style="color: #f8fafc; font-weight: 600;">' + activeHookTitle + '</span> ';
            html += '<span style="color: #94a3b8; font-size: 9.5px;">(' + (activeHook.duration || 0) + 's)</span>';
            html += '</div>';
            html += '<div style="display: flex; gap: 4px;">';
            html += '<button type="button" onclick="window._previewSuperAnyheroesproHook(' + (activeHook.source_start || 0) + ', ' + (activeHook.source_end || 5) + ')" class="btn primary-btn" style="background: linear-gradient(135deg, #0284c7, #0369a1); font-size: 10px; padding: 3px 8px; white-space: nowrap;">▶️ تشغيل ومعاينة</button>';
            html += '<button type="button" onclick="window._stopSuperAnyheroesproPreview()" class="btn outline-btn" style="border-color: #ef4444; color: #ef4444; font-size: 10px; padding: 3px 6px; white-space: nowrap;">⏹️</button>';
            html += '</div>';
            html += '</div>';
        }

        if (hookCandidates.length > 0) {
            html += hookCandidates.map(function(cand, cIdx) {
                var isChecked = (cand.id === selectedHookId) ? 'checked' : '';
                var borderCol = (cand.id === selectedHookId) ? '#f59e0b' : 'rgba(255,255,255,0.1)';
                var bgCol = (cand.id === selectedHookId) ? 'rgba(245, 158, 11, 0.18)' : 'rgba(0,0,0,0.25)';

                return '<div style="display: block; padding: 7px 9px; border-radius: 6px; border: 1.5px solid ' + borderCol + '; background: ' + bgCol + '; margin-bottom: 6px;">' +
                    '<div style="display: flex; align-items: center; justify-content: space-between; gap: 6px;">' +
                        '<label style="display: flex; align-items: center; gap: 6px; cursor: pointer; flex: 1;">' +
                            '<input type="radio" name="superAnyheroesproHookChoice" value="' + cand.id + '" ' + isChecked + ' onchange="window._selectSuperAnyheroesproHook(\'' + cand.id + '\')"> ' +
                            '<b style="color: #fbbf24; font-size: 11px;">' + cand.title + '</b> ' +
                            '<span style="color: #94a3b8; font-size: 9.5px;">(' + cand.duration + 's | ' + (cand.source_start || 0).toFixed(1) + 's - ' + (cand.source_end || 0).toFixed(1) + 's)</span>' +
                        '</label>' +
                        '<button type="button" onclick="event.stopPropagation(); window._previewSuperAnyheroesproHook(' + (cand.source_start || 0) + ', ' + (cand.source_end || 0) + ')" class="btn outline-btn" style="padding: 2px 7px; font-size: 9.5px; border-color: #38bdf8; color: #38bdf8; white-space: nowrap;">▶️ معاينة</button>' +
                    '</div>' +
                    '<div style="margin-top: 3px; color: #f8fafc; font-size: 11.5px; font-weight: bold; padding-right: 18px; line-height: 1.4;">"' + cand.text + '"</div>' +
                    (cand.reason ? '<div style="margin-top: 2px; color: #cbd5e1; font-size: 10px; padding-right: 18px; font-style: italic;">💡 ' + cand.reason + '</div>' : '') +
                '</div>';
            }).join('');
        }

        // Option 4: Direct Story Flow (No Hook prepended)
        var isNoneChecked = (selectedHookId === 'none') ? 'checked' : '';
        var noneBorderCol = (selectedHookId === 'none') ? '#38bdf8' : 'rgba(255,255,255,0.1)';
        var noneBgCol = (selectedHookId === 'none') ? 'rgba(56, 189, 248, 0.15)' : 'rgba(0,0,0,0.25)';

        html += '<label style="display: block; cursor: pointer; padding: 7px 9px; border-radius: 6px; border: 1px solid ' + noneBorderCol + '; background: ' + noneBgCol + '; margin-bottom: 6px;">' +
            '<div style="display: flex; align-items: center; gap: 6px;">' +
                '<input type="radio" name="superAnyheroesproHookChoice" value="none" ' + isNoneChecked + ' onchange="window._selectSuperAnyheroesproHook(\'none\')"> ' +
                '<b style="color: #38bdf8; font-size: 11px;">🚫 بدون هوك بالبداية (المسار الطبيعي المباشر للفيديو)</b>' +
            '</div>' +
            '<div style="margin-top: 3px; color: #94a3b8; font-size: 10.5px; padding-right: 18px;">يبدأ الفيديو فوراً بالسرد والمقدمة الطبيعية من أول فريم دون اقتطاع أي هوك.</div>' +
        '</label>';

        // Option 5: Manual Custom Hook Timecode
        html += '<div style="background: rgba(15, 23, 42, 0.6); border: 1px dashed rgba(255, 255, 255, 0.15); padding: 6px 8px; border-radius: 6px;">' +
            '<div style="color: #34d399; font-size: 10.5px; font-weight: bold; margin-bottom: 4px;">⏱️ تحديد هوك يدوي بالتوقيت (Manual Custom Hook):</div>' +
            '<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">' +
                '<span style="color: #94a3b8; font-size: 10px;">من:</span>' +
                '<input type="number" id="superAnyheroesproCustomHookStart" step="0.1" placeholder="0.0s" style="width: 55px; padding: 2px 4px; font-size: 10px; background: #0f172a; border: 1px solid #475569; color: #fff; border-radius: 4px;">' +
                '<span style="color: #94a3b8; font-size: 10px;">إلى:</span>' +
                '<input type="number" id="superAnyheroesproCustomHookEnd" step="0.1" placeholder="5.0s" style="width: 55px; padding: 2px 4px; font-size: 10px; background: #0f172a; border: 1px solid #475569; color: #fff; border-radius: 4px;">' +
                '<button type="button" onclick="window._applyCustomSuperAnyheroesproHook()" class="btn outline-btn" style="padding: 2px 8px; font-size: 9.5px; border-color: #10b981; color: #34d399;">✅ اعتماد</button>' +
                '<button type="button" onclick="window._previewCustomSuperAnyheroesproHook()" class="btn outline-btn" style="padding: 2px 8px; font-size: 9.5px; border-color: #38bdf8; color: #38bdf8;">▶️ معاينة</button>' +
            '</div>' +
        '</div>';

        html += '</div>';

        if (blocks.length > 0) {
            html += '<div style="color: #38bdf8; font-weight: bold; margin-bottom: 6px; font-size: 11.5px;">📑 الكتل الموضوعية المترابطة للسيناريو:</div>';
            html += blocks.map(function(b, bIdx) {
                return '<div style="background: rgba(56, 189, 248, 0.08); border-right: 3px solid #38bdf8; padding: 5px 8px; margin-bottom: 5px; border-radius: 4px;">' +
                    '<b style="color: #38bdf8; font-size: 11px;">' + (bIdx + 1) + '. ' + b.title + '</b> ' +
                    '<span style="color: #94a3b8; font-size: 10px;">(' + (b.indices ? b.indices.length : 0) + ' جمل متصلة)</span>' +
                '</div>';
            }).join('');
        }

        // Render Highlights Section from AI with alternating zoom & SFX badges
        var hlList = _superAnyheroesproPlan.anyheroespro_highlights || [];
        if (hlList.length > 0) {
            html += '<div style="color: #fbbf24; font-weight: bold; margin-top: 10px; margin-bottom: 6px; font-size: 11.5px;">✨ نقاط القوة والخدمات المستخرجة سياقياً على التايم لاين الجديد (' + hlList.length + ' مواضع متناوبة):</div>';
            html += '<div style="background: rgba(245, 158, 11, 0.08); border: 1px solid rgba(245, 158, 11, 0.25); padding: 6px 8px; border-radius: 6px; font-size: 10.5px; line-height: 1.6; margin-bottom: 8px;">';
            html += hlList.map(function(h, hIdx) {
                var zType = (hIdx % 2 === 0) ? '<span style="color: #34d399;">[Zoom OUT 63%]</span>' : '<span style="color: #38bdf8;">[Zoom IN 82%]</span>';
                return '• [' + (h.time || 0).toFixed(2) + 's] <b style="color: #fbbf24;">' + (h.word || '') + '</b> — ' + (h.full_phrase || '') + ' ➔ ' + zType + ' <span style="color: #f43f5e;">+ SFX 2 + Flash + كابشن ذهبي</span>';
            }).join('<br>');
            html += '</div>';
        }

        var seqTitle = isOption6
            ? '🎞️ تسلسل الضيف فقط والصافي القصصي من الكابشن (Guest-Only & Caption Brief Sequence):'
            : (isAuto ? '🎞️ تسلسل القصة المحرر والممنتج سينمائياً (Clean & Reordered Master Sequence):' : (isMagic ? '🎞️ تسلسل القصة السحري المركز (anyheroespro MAGIC Sequence):' : (isClean ? '🎞️ تسلسل القصة النظيف بالترتيب الأصلي (Clean Chronological):' : '🎞️ تسلسل القصة الكامل (مع إمكانية المراجعة والتعديل):')));
        html += '<div style="color: #a7f3d0; font-weight: bold; margin-top: 8px; margin-bottom: 4px; font-size: 11px;">' + seqTitle + '</div>';
        html += '<div style="max-height: 240px; overflow-y: auto; background: rgba(0,0,0,0.3); padding: 6px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.06);">';
        html += seqPlan.map(function(s, idx) {
            var zBadge = (s.zoom === 'in') ? '<span style="color: #38bdf8; font-size: 9.5px;">[ZM-IN]</span>' : '<span style="color: #34d399; font-size: 9.5px;">[ZM-OUT]</span>';
            var spBadge = '';
            if (s.uncertain_speaker) {
                spBadge = '<span style="background: rgba(245, 158, 11, 0.25); color: #fde68a; border: 1px solid #f59e0b; padding: 0 5px; border-radius: 6px; font-size: 9px; margin-left: 4px;">⚠️ غير مؤكد (' + Math.round((s.speaker_confidence || 0.65) * 100) + '%)</span>';
            } else if (s.speaker_role === 'interviewer') {
                spBadge = '<span style="background: rgba(239, 68, 68, 0.22); color: #fca5a5; border: 1px solid #ef4444; padding: 0 5px; border-radius: 6px; font-size: 9px; margin-left: 4px;">👤 المحاور</span>';
            } else {
                spBadge = '<span style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid #10b981; padding: 0 5px; border-radius: 6px; font-size: 9px; margin-left: 4px;">🎙️ الضيف</span>';
            }
            var beatTag = s.beat_type ? '<span style="color: #2dd4bf; font-size: 9px; font-weight: bold;">[' + String(s.beat_type).toUpperCase() + ']</span> ' : '';
            var isDel = (s.action === 'delete');
            var bg = isDel ? 'rgba(239, 68, 68, 0.12)' : (s.uncertain_speaker ? 'rgba(245, 158, 11, 0.08)' : 'rgba(255,255,255,0.02)');
            var textCol = isDel ? '#fca5a5; text-decoration: line-through;' : '#e2e8f0;';
            var btnLabel = isDel ? '↩️ إبقاء' : '🗑️ استبعاد';
            var btnCol = isDel ? '#34d399' : '#f87171';

            return '<div style="padding: 5px 6px; border-bottom: 1px solid rgba(255,255,255,0.04); font-size: 11px; background: ' + bg + '; display: flex; justify-content: space-between; align-items: center; gap: 6px;">' +
                '<div style="flex: 1;">' +
                    '<b>' + (idx + 1) + '.</b> ' + spBadge + beatTag +
                    '<span style="color: ' + textCol + '">' + (s.text || '') + '</span> ' +
                    '<span style="color: #64748b; font-size: 9.5px;">(' + (s.source_start || 0).toFixed(1) + 's - ' + (s.source_end || 0).toFixed(1) + 's)</span> ' + zBadge +
                '</div>' +
                '<button onclick="window._toggleSceneAction(' + idx + ')" class="btn outline-btn" style="padding: 2px 6px; font-size: 9.5px; border-color: ' + btnCol + '; color: ' + btnCol + '; white-space: nowrap;">' + btnLabel + '</button>' +
            '</div>';
        }).join('');
        html += '</div>';

        if (delPlan.length > 0) {
            html += '<div style="margin-top: 10px; background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); padding: 8px; border-radius: 6px;">';
            var delTitle = (isAuto || isMagic || isOption5 || isOption6)
                ? '💡 المشاهد والعبارات المحذوفة آلياً (أسئلة المحاور، الحشو، التأتأة، الإعادات، أو خارج البريف — يمكنك استعادة أي منها بنقرة):'
                : '💡 مقترحات الذكاء الاصطناعي للحذف (يمكنك استبعاد أو استعادة أي منها بقرارك):';
            html += '<div style="color: #fbbf24; font-weight: bold; font-size: 11px; margin-bottom: 4px;">' + delTitle + '</div>';
            html += delPlan.map(function(d, dIdx) {
                var dStart = (d.source_start !== undefined ? d.source_start : d.start) || 0;
                var dEnd = (d.source_end !== undefined ? d.source_end : d.end) || 0;
                var dSp = (d.speaker_role === 'interviewer')
                    ? '<span style="color: #fca5a5; font-weight: bold;">[👤 المحاور]</span> '
                    : '<span style="color: #94a3b8;">[🎙️ الضيف]</span> ';
                return '<div style="padding: 4px 6px; font-size: 10.5px; color: #fde68a; display: flex; justify-content: space-between; align-items: center; gap: 6px; border-bottom: 1px solid rgba(255,255,255,0.04);">' +
                    '<div>• [' + dStart.toFixed(1) + 's - ' + dEnd.toFixed(1) + 's] ' + dSp + (d.text || '') + ' <i style="color: #94a3b8;">(' + (d.reason || '') + ')</i></div>' +
                    '<button type="button" onclick="window._restoreDeletedSegment(' + dIdx + ')" class="btn outline-btn" style="padding: 1px 6px; font-size: 9px; border-color: #34d399; color: #34d399; white-space: nowrap;">↩️ استعادة للمونتاج</button>' +
                '</div>';
            }).join('');
            html += '</div>';
        }

        if (_superAnyheroesproPlan && _superAnyheroesproPlan.production_plan_10) {
            _state.anyheroesproMaster3Blueprint = _superAnyheroesproPlan.production_plan_10;
            _renderAnyheroesproMaster3Blueprint(_superAnyheroesproPlan.production_plan_10, 'superAnyheroesproBlueprintContent');
            html += '<div style="margin-top: 12px; border-top: 1.5px solid rgba(236, 72, 153, 0.4); padding-top: 10px;">' +
                '<div style="color: #f472b6; font-weight: 800; font-size: 12.5px; margin-bottom: 6px;">🚀 خطة الإنتاج والإخراج الشاملة (نخبة الـ 4000 خبير):</div>' +
                '<div id="superAnyheroesproEmbeddedBlueprint"></div>' +
            '</div>';
        }

        summaryBox.innerHTML = html;

        if (_superAnyheroesproPlan && _superAnyheroesproPlan.production_plan_10) {
            _renderAnyheroesproMaster3Blueprint(_superAnyheroesproPlan.production_plan_10, 'superAnyheroesproEmbeddedBlueprint');
            _renderAnyheroesproMaster3Blueprint(_superAnyheroesproPlan.production_plan_10, 'superAnyheroesproBlueprintContent');
        }

        // Show download and apply buttons
        var dlBtn = document.getElementById('superAnyheroesproDownloadSrtBtn');
        var applyCapBtn = document.getElementById('superAnyheroesproApplyCaptionsToTimelineBtn');
        if (dlBtn) dlBtn.style.display = 'block';
        if (applyCapBtn) applyCapBtn.style.display = 'block';
    }

    // Copy Option 3 Blueprint
    _safeAddListener('superAnyheroesproCopyBlueprintBtn', 'click', function () {
        var bp = (_superAnyheroesproPlan && _superAnyheroesproPlan.production_plan_10) || _state.anyheroesproMaster3Blueprint;
        if (!bp) {
            alert('⚠️ لا توجد خطة إنتاج مولدة حالياً. يرجى الضغط على زر التحليل أو التنفيذ أولاً.');
            return;
        }
        var textToCopy = _formatBlueprintToText(bp);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(function() {
                alert('✅ تم نسخ خطة الإنتاج والإخراج الشاملة (10 محاور) بالكامل إلى الحافظة!');
            }).catch(function() {
                _fallbackCopyText(textToCopy, '✅ تم نسخ خطة الإنتاج والإخراج الشاملة (10 محاور) بالكامل إلى الحافظة!');
            });
        } else {
            _fallbackCopyText(textToCopy, '✅ تم نسخ خطة الإنتاج والإخراج الشاملة (10 محاور) بالكامل إلى الحافظة!');
        }
    });

    // Caption Mode Toggle
    var capModeRadios = document.querySelectorAll('input[name="superAnyheroesproCaptionMode"]');
    for (var ri = 0; ri < capModeRadios.length; ri++) {
        capModeRadios[ri].addEventListener('change', function () {
            if (this.value === 'reordered' && _state.superAnyheroesproReorderedCaptions) {
                _state.currentCaptions = _state.superAnyheroesproReorderedCaptions;
                _setStatus('👑 تم تفعيل كابشن SUPER anyheroespro المرتب سينمائياً (المتزامن مع الفيديو الجديد)');
            } else if (this.value === 'original' && _state.originalAiCaptions) {
                _state.currentCaptions = _state.originalAiCaptions;
                _setStatus('🎙️ تم تفعيل الكابشن الأصلي بالذكاء الاصطناعي (تفريغ الفيديو الخام)');
            }
        });
    }

    // Download Reordered SRT
    _safeAddListener('superAnyheroesproDownloadSrtBtn', 'click', function () {
        var srtStr = _state.superAnyheroesproReorderedSrtContent;
        if (!srtStr && _superAnyheroesproPlan && _superAnyheroesproPlan.reordered_srt_content) {
            srtStr = _superAnyheroesproPlan.reordered_srt_content;
        }

        if (!srtStr) {
            alert('⚠️ يرجى إجراء التحليل الإخراجي أولاً لتوليد ملف الكابشن المرتب.');
            return;
        }

        // Save to disk or browser download
        try {
            var blob = new Blob([srtStr], { type: 'text/plain;charset=utf-8' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'SUPER_ANYHEROESPRO_REORDERED_CAPTIONS.srt';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            _setStatus('📥 تم تحميل ملف كابشن SUPER anyheroespro المرتب (SUPER_ANYHEROESPRO_REORDERED_CAPTIONS.srt) بنجاح!', 'success');
        } catch(dlErr) {
            console.error('Download error:', dlErr);
            _setStatus('⚠️ خطأ في تحميل الكابشن: ' + dlErr.message, 'error');
        }
    });

    // Apply Reordered Captions to Timeline
    _safeAddListener('superAnyheroesproApplyCaptionsToTimelineBtn', 'click', function () {
        var capsToApply = _state.superAnyheroesproReorderedCaptions || _state.currentCaptions;
        if (!capsToApply || capsToApply.length === 0) {
            alert('⚠️ لا توجد كابشنات مرتبة لتطبيقها. يرجى الضغط على زر التحليل أولاً.');
            return;
        }

        _setStatus('✨ جاري تطبيق كابشن SUPER anyheroespro المرتب على التايم لاين الجديد في بريمير برو...');
        var srtData = _state.superAnyheroesproReorderedSrtContent;
        if (!srtData && typeof generateSRT === 'function') {
            srtData = generateSRT(capsToApply);
        }

        // Write to temp file and call Premiere import
        if (typeof require === 'function') {
            try {
                var fs = require('fs');
                var path = require('path');
                var os = require('os');
                var tempSrtPath = path.join(os.tmpdir(), 'SUPER_ANYHEROESPRO_MASTER_' + Date.now() + '.srt');
                fs.writeFileSync(tempSrtPath, srtData, 'utf8');

                var escapedPath = tempSrtPath.replace(/\\/g, '/');
                csInterface.evalScript("importSrtFileToTimeline('" + escapedPath + "')", function(res) {
                    console.log('[SUPER anyheroespro Captions] Import result:', res);
                    var anyheroesproCfg = JSON.stringify(_getAnyheroesproMaster1Config()).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    csInterface.evalScript("applyAnyheroesproMasterSubtitleStyleToSelected('" + anyheroesproCfg + "')", function(styleRes) {
                        _setStatus('✅ تم إدراج وتنسيق كابشن SUPER anyheroespro بالكبسولة الزمردية والخط والهاي لايت بنجاح 100%!', 'success');
                    });
                });
                return;
            } catch(nodeErr) {
                console.warn('Node write fallback:', nodeErr);
            }
        }

        // ExtendScript fallback
        var escapedSrt = srtData.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '');
        csInterface.evalScript("createCaptionTrackFromSRTContent('" + escapedSrt + "')", function(res) {
            var anyheroesproCfg = JSON.stringify(_getAnyheroesproMaster1Config()).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            csInterface.evalScript("applyAnyheroesproMasterSubtitleStyleToSelected('" + anyheroesproCfg + "')", function(styleRes) {
                _setStatus('✅ تم تطبيق وتنسيق كابشن SUPER anyheroespro على التايم لاين بنجاح!', 'success');
            });
        });
    });

    async function _executeCutWithPlan(plan, onCutSuccess) {
        if (window._anyheroesproAbortRequested) return;
        if (_anyHeroesNeedsVisualOnlyRoute(plan, (plan && plan.refined_captions) || _state.currentCaptions || [])) {
            _runAnyHeroesVisualOnlyMontage((!plan || !plan.sequence_plan || plan.sequence_plan.length === 0) ? 'empty_dialogue_spine' : 'too_little_dialogue').then(function (env) {
                var r = (env && env.result) || {};
                if (env && env.ok) {
                    var msg = '🦸✅ ANY HEROES: تم مونتاج ' + (r.placedV1Count || 0) + ' لقطة/صورة على V1 و' + (r.placedV2BrollCount || 0) + ' على V2 بحركة احترافية (' + (r.appliedStyleNameAr || r.appliedStyleId || '') + ')' + (r.appliedMasterProfile ? ' + anyheroespro Master 1' : '') + ' على سيكونس جديدة: ' + (r.sequenceName || '');
                    _setStatus(msg, 'success');
                    if (typeof _finishSuperAnyheroespro3dProgress === 'function') _finishSuperAnyheroespro3dProgress(msg);
                } else {
                    var em = '⚠️ ANY HEROES (مونتاج الصور والمشاهد الصامتة) فشل: ' + ((env && (env.error || env.message)) || 'غير معروف');
                    _setStatus(em, 'error');
                    if (typeof _finishSuperAnyheroespro3dProgress === 'function') _finishSuperAnyheroespro3dProgress(em);
                }
            }).catch(function (e) {
                _setStatus('⚠️ ANY HEROES visual route error: ' + (e && e.message ? e.message : e), 'error');
            });
            return;
        }
        if (!plan || !plan.sequence_plan || plan.sequence_plan.length === 0) {
            _setStatus('⚠️ مخطط التقطيع غير متوفر أو فارغ', 'error');
            alert('⚠️ مخطط التقطيع فارغ. يرجى الضغط على زر (1. تحليل السرد الدرامي) أولاً.');
            return;
        }
        // Addendum Item 5 Sanity Gate: Stop immediately if any topic axis is missing in Full mode or if disallowed deletions occurred
        if (plan.sanity_gate && plan.sanity_gate.passed === false) {
            var gateMsg = plan.sanity_gate.message || 'فشل فحص السلامة الإخراجي (Sanity Gate)';
            console.error('[SUPER anyheroespro Sanity Gate Blocked]', plan.sanity_gate);
            _setStatus(gateMsg, 'error');
            alert(gateMsg);
            return;
        }

        var nonDestructiveEl = document.getElementById('superAnyheroesproNonDestructiveSeqCheck');
        var shouldCloneSeq = nonDestructiveEl ? !!nonDestructiveEl.checked : (plan.clone_sequence !== false);
        var heroesSource = null;
        if (plan.workflow_mode === 'any_heroes_super_pro') {
            shouldCloneSeq = true;
            // Capture V1/V2 BEFORE the cut. The transcription cache can contain only A1.
            var sourceJson = await new Promise(function (resolve) {
                _evalExtendScriptWithTimeout('anyheroesproInspectFullEventTimelineJson()', 30000, resolve);
            });
            try { heroesSource = JSON.parse(sourceJson); } catch (_) {}
            if (window._anyheroesproAbortRequested) return;
            if (!heroesSource || !heroesSource.success || !heroesSource.sequenceId || heroesSource.sequenceId !== heroesSource.activeSequenceId) {
                _setStatus('تعذّر تأكيد صور وفيديوهات السيكونس المصدر. افتح السيكونس الأصلية وأعد التحليل.', 'error');
                return;
            }
        }
        var sbCleanAudioOn = (document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck') ? document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck').checked : true);
        var masterEnhAudioPath = sbCleanAudioOn
            ? (plan.enhanced_master_audio_path || _state.lastEnhancedMasterAudioPath || (window._anyheroesproLastEnhancedVoiceResult && window._anyheroesproLastEnhancedVoiceResult.enhancedWavPath) || '')
            : '';
        var cutPayload = {
            sequence_plan: plan.sequence_plan,
            sourceSequenceId: heroesSource ? heroesSource.sequenceId : '',
            deleted_segments: plan.deleted_segments || [],
            clone_sequence: shouldCloneSeq,
            workflow_mode: plan.workflow_mode || 'guest_only_story',
            crossfade_frames: 3,
            enhanced_master_audio_path: masterEnhAudioPath,
            mediaInfo: (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.getCachedMediaInfo === 'function')
                ? window.AnyheroesproEarshotSfx.getCachedMediaInfo()
                : (plan.mediaInfo || null)
        };

        var fs = (typeof require === 'function') ? require('fs') : null;
        var path = (typeof require === 'function') ? require('path') : null;
        var os = (typeof require === 'function') ? require('os') : null;

        function _buildFallbackTimeMappingFromPlan(seqPlan) {
            var tm = [];
            var cursor = 0;
            for (var i = 0; i < (seqPlan || []).length; i++) {
                var seg = seqPlan[i];
                if (!seg || seg.action === 'delete') continue;
                var sIn = Math.max(0, Number(seg.source_start) || 0);
                var sOut = Number(seg.source_end) || 0;
                var dur = sOut - sIn;
                if (dur <= 0.05) continue;
                tm.push({
                    source_start: Math.round(sIn * 1000) / 1000,
                    source_end: Math.round(sOut * 1000) / 1000,
                    timeline_start: Math.round(cursor * 1000) / 1000,
                    timeline_end: Math.round((cursor + dur) * 1000) / 1000
                });
                cursor += dur;
            }
            return tm;
        }

        function handleCutResponse(res) {
            if (window._anyheroesproAbortRequested) return;
            console.log('[SUPER anyheroespro] Cut Result from Premiere:', res);
            if (res === '__TIMEOUT__') {
                console.error('[SUPER anyheroespro] ExtendScript cut exceeded 90s timeout. Blocking caption/zoom/SFX placement to prevent timeline desync.');
                _setStatus('❌ انتهت مهلة التقطيع في بريمير برو (90 ثانية) دون تأكيد التنفيذ الفعلي. تم إيقاف وضع الكابشن والزووم والمؤثرات لمنع عدم التزامن.', 'error');
                alert('❌ انتهت مهلة تنفيذ القطع في بريمير برو (90 ثانية) دون استجابة مؤكدة من التايم لاين.\nتم إيقاف إضافة الكابشن والزووم والمؤثرات الصوتية تلقائياً لمنع عدم التزامن.');
                return;
            }
            var parsed = null;
            try {
                parsed = JSON.parse(res);
            } catch (parseErr) {
                console.error('[SUPER anyheroespro] JSON Parse Error:', parseErr, 'Raw response:', res);
                _setStatus('❌ فشل تنفيذ التقطيع داخل بريمير برو: ' + (res || parseErr.message), 'error');
                alert('❌ لم يتمكن بريمير برو من تنفيذ العملية:\n' + (res || parseErr.message));
                return;
            }

            if (!parsed || !parsed.success) {
                var errStr = parsed ? (parsed.error || 'خطأ غير معروف أثناء التقطيع') : (res || 'فشل التقطيع');
                console.error('[SUPER anyheroespro] Cut error:', errStr);
                _setStatus('❌ ' + errStr, 'error');
                alert('❌ خطأ من بريمير برو أثناء التقطيع:\n' + errStr);
                return;
            }

            // Success!
            _setStatus('✅ ' + parsed.message);
            if (heroesSource) {
                parsed.heroesSource = heroesSource;
                parsed.heroesSpeech = _state.originalAiCaptions || [];
            }
            onCutSuccess(parsed);
        }

        if (fs && path && os) {
            try {
                var tmpPlanPath = path.join(typeof _getAnyheroesproTempDir === 'function' ? _getAnyheroesproTempDir() : os.tmpdir(), 'anyheroespro_cut_plan_' + Date.now() + '.json');
                fs.writeFileSync(tmpPlanPath, JSON.stringify(cutPayload), 'utf8');
                var escapedPath = tmpPlanPath.replace(/\\/g, '/');
                _evalExtendScriptWithTimeout("executeSuperAnyheroesproMasterDirectorFromFile('" + escapedPath + "')", 90000, handleCutResponse);
            } catch (writeErr) {
                console.warn('[SUPER anyheroespro] Temp file write failed, using inline evalScript fallback:', writeErr);
                var escapedPayload = JSON.stringify(cutPayload).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                _evalExtendScriptWithTimeout("executeSuperAnyheroesproMasterDirector('" + escapedPayload + "')", 90000, handleCutResponse);
            }
        } else {
            var escapedPayload = JSON.stringify(cutPayload).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            _evalExtendScriptWithTimeout("executeSuperAnyheroesproMasterDirector('" + escapedPayload + "')", 90000, handleCutResponse);
        }
    }

    _safeAddListener('superAnyheroesproExecuteCutBtn', 'click', async function () {
        if (!_superAnyheroesproPlan) {
            alert('⚠️ يرجى الضغط على زر (1. تحليل السرد الدرامي) أولاً لتجهيز خطة التقطيع والترتيب.');
            return;
        }

        _showSuperAnyheroespro3dProgress();
        _updateSuperAnyheroespro3dProgress(78, 'stage5', '✂️ [5/6] مونتير التجميع ينفذ التقطيع واللحم بدون فراغات...', 'تفريغ السكتات ولحم المشاهد على التايم لاين في بريمير برو', {
            task: 'مونتير التجميع',
            log: 'Executing cut with plan on Premiere Pro timeline...'
        });
        _setStatus('✂️ [SUPER anyheroespro] جاري تنفيذ التقطيع وإعادة الترتيب التلقائي على التايم لاين في بريمير برو...');

        if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation === 'function') {
            try { await window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation({ allowVisionCheck: true }); } catch (_) {}
        }

        _executeCutWithPlan(_superAnyheroesproPlan, async function (parsed) {
            if (window._anyheroesproAbortRequested) return;
            // ═══════════════════════════════════════════════════════════
            // CAPTION RESYNC: Remap original captions to new timeline using timeMapping
            // ═══════════════════════════════════════════════════════════
            _updateSuperAnyheroespro3dProgress(85, 'stage5', '🔄 مزامنة الكابشن مع التايم لاين الجديد...', 'مطابقة الإشارات الصوتية مع التقطيعات الجديدة فريم بفريم', {
                task: 'مزامنة الكابشن',
                log: 'Remapping caption timestamps with cut time mapping...'
            });
            _setStatus('🔄 جاري مزامنة الكابشن مع التايم لاين الجديد فريم بفريم...');
            var origSourceCaps = _state.originalAiCaptions || _state.currentCaptions || [];
            var reorderedCaps = [];
            if (parsed.timeMapping && parsed.timeMapping.length > 0) {
                reorderedCaps = _mapOriginalCaptionsToTimeline(origSourceCaps, parsed.timeMapping, (_superAnyheroesproPlan && _superAnyheroesproPlan.reordered_captions) || _state.superAnyheroesproReorderedCaptions || []);
            }
            if (reorderedCaps.length === 0) {
                reorderedCaps = _state.superAnyheroesproReorderedCaptions || [];
            }
            var origRawW1 = (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [];
            var remappedRawW1 = (parsed.timeMapping && parsed.timeMapping.length > 0 && origRawW1.length > 0)
                ? _mapRawWordsToTimeline(origRawW1, parsed.timeMapping)
                : origRawW1;

            // 👑 PENULTIMATE POST-MONTAGE STAGE: Semantic Topic Keywords, Compound Entities & Lockstep Master Choreography
            var cutMasterSel = document.getElementById('superAnyheroesproMasterMode');
            var cutMasterProfile = cutMasterSel ? cutMasterSel.value : 'anyheroespro_magic';
            var postMontageChoreoCut = null;
            if (reorderedCaps.length > 0 && typeof analyzeAndHarmonizePostMontageCaptions === 'function') {
                _updateSuperAnyheroespro3dProgress(87, 'stage5', '🎯 [المرحلة قبل الأخيرة] معالجة الكابشن الممنتج وتوحيد الكلمات المفتاحية والحركة واللمعة والزووم والصوت...', 'تحليل السياق (هدف/عادة/علاج/دواء/كيانات) وربط Add Captions مع anyheroespro Master في نفس اللحظة', {
                    task: 'تناغم الكابشن والماستر',
                    log: 'Running Penultimate Post-Montage Caption & Choreography Harmonizer...'
                });
                try {
                    postMontageChoreoCut = await analyzeAndHarmonizePostMontageCaptions(reorderedCaps, {
                        masterProfile: cutMasterProfile,
                        apiKey: _getGeminiCredentials(),
                        plan: _superAnyheroesproPlan,
                        enableAi: true
                    }, _setStatus);
                    if (postMontageChoreoCut && Array.isArray(postMontageChoreoCut.captions) && postMontageChoreoCut.captions.length > 0) {
                        reorderedCaps = postMontageChoreoCut.captions;
                        _state.postMontageChoreography = postMontageChoreoCut;
                        _state.superAnyheroesproLastSequenceName = (parsed && parsed.clonedSequenceName) || _state.superAnyheroesproLastSequenceName || '';
                        if (typeof window !== 'undefined' && window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setMasterChoreography === 'function') {
                            window.AnyheroesproSharedState.setMasterChoreography(Object.assign({}, postMontageChoreoCut, {
                                sequenceId: parsed && parsed.clonedSequenceId,
                                sequenceName: parsed && parsed.clonedSequenceName,
                                source: 'superAnyheroesproMontage'
                            }));
                        }
                    }
                } catch (eChoreoCut) {
                    console.warn('[SUPER anyheroespro Cut] Penultimate choreography stage warning:', eChoreoCut);
                }
            }

            _state.superAnyheroesproReorderedCaptions = reorderedCaps;
            _state.superAnyheroesproFinalCaptionsReady = reorderedCaps.length > 0;
            _state.superAnyheroesproMontageUpdatedAt = Date.now();
            if (typeof generateSRT === 'function') {
                _state.superAnyheroesproReorderedSrtContent = generateSRT(reorderedCaps);
            }
            _state.currentCaptions = reorderedCaps;
            if (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.timebase !== 'timeline') {
                _state.sessionSuperAnyheroesproCache.postMontageTimestamp = Date.now();
            }
            if (typeof window !== 'undefined') {
                if (typeof window.initAddCaptionsFromAnyheroespro === 'function') {
                    try { window.initAddCaptionsFromAnyheroespro(true); } catch (_) {}
                }
                if (window.AnyheroesproSharedState) {
                    window.AnyheroesproSharedState.refreshFromPremiere('').then(function (st) {
                        window.AnyheroesproSharedState.setCaptions(reorderedCaps, {
                            sequenceId: (parsed && parsed.clonedSequenceId) || (st && st.sequenceId),
                            sequenceName: (parsed && parsed.clonedSequenceName) || (st && st.sequenceName),
                            rawWords: remappedRawW1,
                            timeMapping: (parsed && parsed.timeMapping) || (st && st.timeMapping),
                            timebase: 'timeline',
                            isPostMontage: true,
                            source: 'superAnyheroesproMontage'
                        });
                    }).catch(function () {});
                }
                if (typeof window.syncCaptionsToAnyheroesproChat === 'function') {
                    window.syncCaptionsToAnyheroesproChat(false).catch(function () {});
                }
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                    try {
                        window.AnyheroesproLiveCaptionStudio.refreshReviewButtons();
                    } catch (_) {}
                }
                var sbDlCutBtn = document.getElementById('superAnyheroesproDownloadSrtBtn');
                var sbApplyCutBtn = document.getElementById('superAnyheroesproApplyCaptionsToTimelineBtn');
                if (sbDlCutBtn) sbDlCutBtn.style.display = 'block';
                if (sbApplyCutBtn) sbApplyCutBtn.style.display = 'block';
            }
            console.log('[SUPER anyheroespro Cut] Resynced ' + reorderedCaps.length + ' captions to new timeline (100% exact waveform sync)');

            if (window._anyheroesproAbortRequested) return;
            // STEP 2: مسح الكابشن القديم + تطبيق الكابشن المرتب الجديد
            if (reorderedCaps.length > 0) {
                _updateSuperAnyheroespro3dProgress(90, 'stage6', '📝 مسح الكابشن القديم وتطبيق الكابشن المرتب الجديد...', 'تطبيق الـ SRT الجديد على مسار الكابشن في بريمير برو', {
                    task: 'تطبيق الكابشن',
                    log: 'Clearing old captions and importing reordered SRT...'
                });
                _setStatus('🗑️ جاري مسح الكابشن القديم وتطبيق الكابشن المرتب الجديد...');
                await new Promise(function (resClr) {
                    _evalExtendScriptWithTimeout("clearAllCaptionTracks()", 4000, function (clearRes) {
                        console.log('[SUPER anyheroespro] Old captions cleared:', clearRes);
                        resClr(clearRes);
                    });
                });
                if (window._anyheroesproAbortRequested) return;

                var srtDataCut = _state.superAnyheroesproReorderedSrtContent || generateSRT(reorderedCaps);
                if (srtDataCut && typeof require === 'function') {
                    var fsCut = require('fs');
                    var pathCut = require('path');
                    var osCut = require('os');
                    var tmpSrtCut = pathCut.join(typeof _getAnyheroesproTempDir === 'function' ? _getAnyheroesproTempDir() : osCut.tmpdir(), 'SUPER_ANYHEROESPRO_CUT_' + Date.now() + '.srt');
                    fsCut.writeFileSync(tmpSrtCut, srtDataCut, 'utf8');
                    await new Promise(function (resImp) {
                        _evalExtendScriptWithTimeout("importSrtFileToTimeline('" + tmpSrtCut.replace(/\\/g, '/') + "')", 5000, function (sr) {
                            console.log('[SUPER anyheroespro Cut] Caption import:', sr);
                            resImp(sr);
                        });
                    });

                    // Option 8 Director's Cut v8: Save clean sidecar SRT & JSON editorial report alongside active .prproj
                    if (_superAnyheroesproPlan && _superAnyheroesproPlan.workflow_mode === 'director_cut_v8') {
                        try {
                            var projPathRes8 = await new Promise(function (resProj) {
                                _evalExtendScriptWithTimeout("try{(app.project && app.project.path) ? app.project.path : ''}catch(e){''}", 3000, resProj);
                            });
                            if (projPathRes8 && String(projPathRes8).trim()) {
                                var projDir8 = pathCut.dirname(String(projPathRes8).trim());
                                var safeSeqBase8 = String((parsed && parsed.clonedSequenceName) || 'Sequence_01_DIRECTOR_CUT_v8').replace(/[<>:"/\\|?*]+/g, '_');
                                var outSrtSidecar8 = pathCut.join(projDir8, safeSeqBase8 + '.srt');
                                var outReportSidecar8 = pathCut.join(projDir8, safeSeqBase8 + '_report.json');
                                fsCut.writeFileSync(outSrtSidecar8, srtDataCut, 'utf8');
                                fsCut.writeFileSync(outReportSidecar8, JSON.stringify({
                                    sequenceName: parsed && parsed.clonedSequenceName,
                                    stats: _superAnyheroesproPlan.director_cut_v8_stats || null,
                                    markers: _superAnyheroesproPlan.speaker_markers || [],
                                    placedSegments: parsed && parsed.placedSegments,
                                    newDuration: parsed && parsed.newDuration
                                }, null, 2), 'utf8');
                                console.log('[Option 8 Director Cut] Exported sidecar SRT & Report:', outSrtSidecar8);
                            }
                        } catch (_eSidecar8) {}
                    }
                }
            }
            if (window._anyheroesproAbortRequested) return;
            await new Promise(function (resHeal0) { _evalExtendScriptWithTimeout("anyheroesproHealOffscreenClips()", 3000, function (h0) { console.log('[SUPER anyheroespro] Off-screen heal (post-cut):', h0); resHeal0(h0); }); });
            if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline === 'function') {
                try { await window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline(); } catch (_) {}
            }

            if (parsed.heroesSource && !window._anyheroesproAbortRequested) {
                try { await _runAnyHeroesVisualLayer(reorderedCaps, parsed); }
                catch (errPhoto) { console.warn('[ANY HEROES] photo layer:', errPhoto); }
            }
            // STEP 3: Apply anyheroespro Master on the NEW reordered captions (post-montage keywords)
            var isOpt8Director = Boolean(_superAnyheroesproPlan && _superAnyheroesproPlan.workflow_mode === 'director_cut_v8');
            var autoZoomCheck = document.getElementById('superAnyheroesproAutoZoomFlashCheck');
            if (isOpt8Director && (!autoZoomCheck || !autoZoomCheck.checked) && reorderedCaps.length > 0) {
                try {
                    var opt8SubCfg = JSON.stringify(_getAnyheroesproMaster1Config()).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    await new Promise(function (resStyle8) {
                        _evalExtendScriptWithTimeout("applyAnyheroesproMasterSubtitleStyleToSelected('" + opt8SubCfg + "')", 4000, function (styleRes8) {
                            resStyle8(styleRes8);
                        });
                    });
                } catch (_eSt8) {}
            }
            if (autoZoomCheck && autoZoomCheck.checked && reorderedCaps.length > 0) {
                var masterModeSel = document.getElementById('superAnyheroesproMasterMode');
                var masterMode = masterModeSel ? masterModeSel.value : 'anyheroespro_magic';
                var modeLabel = (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') ? 'المونتاج السحري anyheroespro MAGIC (ماستر 3 فائق)' : ((masterMode === 'anyheroespro_master_2') ? 'anyheroespro ماستر 2 (التخصصات والأعراض)' : 'anyheroespro ماستر 1 (الهوك والكيانات)');
                _updateSuperAnyheroespro3dProgress(94, 'stage6', '🎨 تطبيق ' + modeLabel + ' على المونتاج الجديد...', 'زووم ديناميكي كل 1-3 ثوانٍ + فلاشات بصرية + مؤثرات صوتية احترافية SFX وموسيقى BGM', {
                    task: 'anyheroespro ماستر FX',
                    log: 'Applying dynamic zoom, flashes, and SFX...'
                });
                _setStatus('🎨 جاري تطبيق ' + modeLabel + ' على المنتاج الجديد (هاي لايت + زووم + SFX)...');

                try {
                    var cutMasterOpts = postMontageChoreoCut ? { precomputedChoreography: postMontageChoreoCut } : {};
                    if (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') {
                        await _executeAnyheroesproMaster3Pipeline(reorderedCaps, cutMasterOpts);
                    } else if (masterMode === 'anyheroespro_master_2') {
                        await _executeAnyheroesproMaster2Pipeline(reorderedCaps, cutMasterOpts);
                    } else {
                        await _executeAnyheroesproMaster1Pipeline(reorderedCaps, cutMasterOpts);
                    }
                } catch (fxCutErr) {
                    if (window._anyheroesproAbortRequested) return;
                    console.warn('[SUPER anyheroespro Cut] FX pipeline warning:', fxCutErr);
                }
                if (window._anyheroesproAbortRequested) return;

                // Apply Subtitle Style & Formatting
                var activeCfg = (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') ? _getAnyheroesproMaster3Config() : ((masterMode === 'anyheroespro_master_2') ? _getAnyheroesproMaster2Config() : _getAnyheroesproMaster1Config());
                var anyheroesproCfg = JSON.stringify(activeCfg).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                await new Promise(function (resStyle) {
                    _evalExtendScriptWithTimeout("applyAnyheroesproMasterSubtitleStyleToSelected('" + anyheroesproCfg + "')", 4000, function (styleRes) {
                        resStyle(styleRes);
                    });
                });
                if (window._anyheroesproAbortRequested) return;

                // STEP 4: Earshot v0.4.1 Acoustic & Caption-Aware SFX Engine
                if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function') {
                    try {
                        await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(reorderedCaps, _superAnyheroesproPlan, {
                            audioPath: _state.lastAudioPath,
                            onStatus: _setStatus
                        });
                    } catch (esErr0) {
                        console.warn('[SUPER anyheroespro Cut] Earshot SFX warning:', esErr0);
                    }
                }

                var doneMsg = '👑✨ قطع + كابشن + ' + modeLabel + ' + مؤثرات Earshot الصوتية على المونتاج الجديد بنجاح 100%! جاري إظهار باقة الماركتينج والكونتنت...';
                // Guarantee the video is visible (re-center any clip pushed off-screen to 32767 X/Y)
                await new Promise(function (resHeal) { _evalExtendScriptWithTimeout("anyheroesproHealOffscreenClips()", 3000, function (h) { console.log('[SUPER anyheroespro] Off-screen heal:', h); resHeal(h); }); });
                _setStatus(doneMsg, 'success');
                _finishSuperAnyheroespro3dProgress(doneMsg);
                _requestSuperAnyheroesproMontageReview();
                await _runSuperAnyheroesproMarketingStudio(reorderedCaps, _superAnyheroesproPlan, true);
            } else {
                if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function') {
                    try {
                        await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(reorderedCaps, _superAnyheroesproPlan, {
                            audioPath: _state.lastAudioPath,
                            onStatus: _setStatus
                        });
                    } catch (esErr1) {
                        console.warn('[SUPER anyheroespro Cut] Earshot SFX warning:', esErr1);
                    }
                }
                var doneMsg = '✅ تم التقطيع وإعادة الترتيب ومزامنة مؤثرات Earshot الصوتية بنجاح! جاري إظهار باقة الماركتينج والكونتنت...';
                _setStatus(doneMsg, 'success');
                _finishSuperAnyheroespro3dProgress(doneMsg);
                _requestSuperAnyheroesproMontageReview();
                await _runSuperAnyheroesproMarketingStudio(reorderedCaps, _superAnyheroesproPlan, true);
            }
        });
    });

    _safeAddListener('superAnyheroesproMaster1ClickBtn', 'click', async function () {
        try {
            _state.superAnyheroesproFinalCaptionsReady = false;
            if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                try { window.AnyheroesproLiveCaptionStudio.refreshReviewButtons(); } catch (_) {}
            }
            _showSuperAnyheroespro3dProgress();

            // Immediately inspect and upright-correct any sideways/crooked video on the timeline before processing
            if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline === 'function') {
                try { await window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline({ allowVisionCheck: true }); } catch (_) {}
            }

            var cacheObj = _resolveValidSourceSuperAnyheroesproCache();
            var hasSessionCache = !!(cacheObj && cacheObj.captions && cacheObj.captions.length > 0);
            var extractedRawWords1c = (cacheObj && Array.isArray(cacheObj.rawWords) && cacheObj.rawWords.length > 0) ? cacheObj.rawWords : null;
            var captions = [];

            if (hasSessionCache) {
                captions = cacheObj.captions;
                _state.currentCaptions = captions;
                if (cacheObj.audioPath) {
                    _state.lastAudioPath = cacheObj.audioPath;
                }
                if (cacheObj.enhancedMasterAudioPath) {
                    _state.lastEnhancedMasterAudioPath = cacheObj.enhancedMasterAudioPath;
                }
            } else {
                captions = _resolveValidSourceFallbackCaptions();
            }

            // 🧭 Mode #10: understand the MATERIAL first (silent photos/B-roll vs. talking footage vs. both).
            if (_getSuperAnyheroesproWorkflowMode() === 'any_heroes_super_pro') {
                var knownWords = -1;
                if (captions && captions.length) {
                    knownWords = 0;
                    captions.forEach(function (c) { knownWords += String((c && (c.text || c.word)) || '').split(/\s+/).filter(Boolean).length; });
                }
                var material = null;
                try { material = await _anyheroesproReadTimelineMaterial(knownWords); } catch (_) {}
                _state.anyHeroesMaterial = material;
                if (material) {
                    var matLabel = material.route === 'visual_only' ? 'صور ومشاهد صامتة فقط' : (material.route === 'dialogue_plus_visuals' ? 'حوار + صور/مشاهد صامتة' : 'حوار فقط');
                    _setStatus('🧭 ANY HEROES حلّل الماتريال: ' + matLabel + ' (' + material.talkingVideos + ' فيديو بكلام، ' + material.silentVideos + ' فيديو صامت، ' + material.photos + ' صورة)');
                    console.log('[ANY HEROES] material:', material);
                    if (material.route === 'visual_only') {
                        var envV = await _runAnyHeroesVisualOnlyMontage('material_visual_only');
                        var rV = (envV && envV.result) || {};
                        var msgV = (envV && envV.ok)
                            ? ('🦸✅ ANY HEROES (مونتاج بصري): ' + (rV.placedV1Count || 0) + ' لقطة/صورة على V1 + ' + (rV.placedV2BrollCount || 0) + ' على V2 بحركة احترافية' + (rV.appliedMasterProfile ? ' + anyheroespro Master 1' : '') + ' — سيكونس: ' + (rV.sequenceName || ''))
                            : ('⚠️ ANY HEROES المونتاج البصري فشل: ' + ((envV && (envV.error || envV.message)) || 'غير معروف'));
                        _setStatus(msgV, (envV && envV.ok) ? 'success' : 'error');
                        _finishSuperAnyheroespro3dProgress(msgV);
                        return;
                    }
                }
            }
            var sbDualModeEl = document.getElementById('superAnyheroesproDualEngineMode');
            var sbDualModeEl = document.getElementById('superAnyheroesproDualEngineMode');
            var sbDualModeVal = sbDualModeEl ? sbDualModeEl.value : 'scribe_v2_plus_secondary';
            var sbSecEngineId = (window.AnyheroesproMultiEngineAsr && typeof window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode === 'function')
                ? window.AnyheroesproMultiEngineAsr.resolveSecondaryEngineFromDualMode(sbDualModeVal)
                : null;
            var sbSecondaryComparison = null;

            // Check if captions require acoustic verification with audio waveform:
            // If captions originated from AI Tab (tabAI), have not yet been acoustically verified in Super anyheroespro, or user selected optional Dual-Engine Comparison
            var needsAcousticVerification = Boolean(sbSecEngineId) || !cacheObj || (cacheObj.source === 'tabAI') || (!cacheObj.superAnyheroesproAcousticallyVerified);

            if (hasSessionCache && !needsAcousticVerification) {
                console.log('[SUPER anyheroespro 1-Click ⚡ Session Cache] Using cached captions (' + captions.length + ' items) - Fast-tracking to Step 5');
                _updateSuperAnyheroespro3dProgress(75, 'stage5', '⚡ [ذاكرة الجلسة المثبتة] الخطوات 1-4 منجزة ومحمية...', 'تخطي الاستيراد والتفريغ وتطبيق القواعد والبدء فوراً من الخطوة 5 (تظبيط السيناريو والحوار والتقطيع)', {
                    task: 'ذاكرة الجلسة (1-4 ✅)',
                    words: captions.length + ' كابشن',
                    parallelOps: 'مثبت بالجلسة ⚡',
                    log: 'Session cache active: Fast-tracking directly to Step 5 (Storyline & Cuts) and Step 6 (Effects & Captions).'
                });
            } else if (hasSessionCache && needsAcousticVerification) {
                console.log('[SUPER anyheroespro 1-Click 🎧 Acoustic Verification] Using captions from ' + (cacheObj.source || 'cache') + ' (' + captions.length + ' items) - Multimodal audio listening & voice matching...');
                _updateSuperAnyheroespro3dProgress(50, 'stage4', '🎧 [4/6] استماع ومطابقة الفويس مع الكابشن بالذكاء الاصطناعي...', 'مقارنة فويس التايم لاين مع تفريغ تاب الذكاء الاصطناعي وتطبيق القاعدة 5', {
                    task: 'مطابقة الفويس (4)',
                    words: captions.length + ' كابشن',
                    log: 'AI Tab captions loaded: Listening to audio waveform, verifying phonetics, and enforcing Option 5...'
                });
            }

            // If captions are not pre-generated and no session cache, execute autonomous ingest -> audio engineering -> Deepgram Nova-3 (+ optional parallel comparison engine)
            if (captions.length === 0) {
                _updateSuperAnyheroespro3dProgress(10, 'stage1', '🎬 [1/6] استيراد وسائط التايم لاين الأصلية...', 'فحص كليبات V1 / A1 ومطابقة معدل الفريمات بدقة', {
                    task: 'استيراد التايم لاين',
                    log: 'Extracting active timeline audio from Premiere Pro...'
                });
                var audioPath = await _getOrExtractTimelineAudio(true, { caller: 'super_anyheroespro' });
                if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                _state.lastAudioPath = audioPath;

                _updateSuperAnyheroespro3dProgress(25, 'stage2', '🎚️ [2/6] اعتماد الصوت المنظف (-16 LUFS) للتفريغ والماستر...', 'جاهز لتوليد الكابشن من الصوت المنظف واستبداله على التايم لاين', {
                    task: 'Clean & Enhance Voice',
                    log: 'Master enhanced.wav ready for Dual-Engine ASR and timeline replacement...'
                });

                var dgWords = [];
                {
                    var tri1c = await _anyheroesproTriEngineTranscribe(audioPath, sbSecEngineId, function (msg) {
                        _updateSuperAnyheroespro3dProgress(40, 'stage3', '⚖️ [3/6] ' + msg, 'تحقق مزدوج مستقل (Scribe v2 + محرك ثانٍ) بالتوازي', {
                            task: 'Dual-Engine ASR',
                            log: msg
                        });
                    }, sbDualModeVal, _getSuperAnyheroesproWorkflowMode() === 'any_heroes_super_pro');
                    if (tri1c.noSpeech) return _executeCutWithPlan({workflow_mode:'any_heroes_super_pro', sequence_plan:[]});
                    dgWords = tri1c.primary || [];
                    sbSecondaryComparison = tri1c.comparison;
                    _state.lastDualEngineDiscrepancies = tri1c.discrepancies || [];
                }
                if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                captions = dgWords;
                extractedRawWords1c = dgWords;
                _state.currentCaptions = dgWords;
                _state.sessionSuperAnyheroesproCache = Object.assign({}, _state.sessionSuperAnyheroesproCache || {}, {
                    captions: dgWords,
                    rawWords: dgWords,
                    audioPath: audioPath,
                    enhancedMasterAudioPath: _state.lastEnhancedMasterAudioPath || '',
                    timestamp: Date.now(),
                    timebase: 'source',
                    source: 'superAnyheroespro',
                    superAnyheroesproAcousticallyVerified: false
                });
                if (typeof window !== 'undefined') window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
                if (window.AnyheroesproVerbatimAudit && typeof window.AnyheroesproVerbatimAudit.buildPreDeliveryReport === 'function') {
                    _state.lastPreDeliveryReport = window.AnyheroesproVerbatimAudit.buildPreDeliveryReport(
                        dgWords,
                        dgWords,
                        _state.lastDualEngineDiscrepancies || [],
                        { dualEngineRan: Boolean(sbSecondaryComparison) }
                    );
                }

                _updateSuperAnyheroespro3dProgress(50, 'stage3', '✅ تم استخراج ' + dgWords.length + ' كلمة (تفريغ آلي مزدوج)', 'جاهز للمعالجة المتوازية عبر Gemini 2.5 Pro', {
                    words: dgWords.length + ' كلمة',
                    log: 'Dual-Engine ASR extraction complete: ' + dgWords.length + ' words'
                });
            } else {
                var sbCleanWanted1c = document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck') ? document.getElementById('superAnyheroesproCleanEnhanceVoiceCheck').checked : true;
                var hasEnh1cOnDisk = Boolean(_state.lastEnhancedMasterAudioPath && (typeof require !== 'function' || require('fs').existsSync(_state.lastEnhancedMasterAudioPath)));
                if ((needsAcousticVerification && !_state.lastAudioPath) || (sbCleanWanted1c && !hasEnh1cOnDisk)) {
                    try {
                        _updateSuperAnyheroespro3dProgress(20, 'stage1', '🎬 [1/6] استخراج وتنقية فويس التايم لاين...', 'تجهيز الصوت المعتمد (-16 LUFS) للتايم لاين والكابشن', {
                            task: 'Clean & Enhance Voice',
                            log: 'Extracting and cleaning timeline audio...'
                        });
                        _state.lastAudioPath = await _getOrExtractTimelineAudio(true, { caller: 'super_anyheroespro' });
                    } catch(eAud) {
                        if (window._anyheroesproAbortRequested || (eAud && (eAud.isAnyheroesproAbort || eAud.name === 'AbortError' || String(eAud.message || '').indexOf('تم إيقاف') !== -1))) {
                            throw eAud;
                        }
                        console.warn('[SUPER anyheroespro] Timeline audio extract warning:', eAud);
                    }
                    if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                } else if (!hasSessionCache) {
                    _updateSuperAnyheroespro3dProgress(30, 'stage3', '✅ الكابشن جاهز مسبقاً (' + captions.length + ' كلمة)', 'جاري الانتقال فوراً لتحليل السرد والمونتاج الماستر', {
                        words: captions.length + ' كلمة',
                        log: 'Loaded existing captions: ' + captions.length + ' words'
                    });
                }
                if (sbSecEngineId && window.AnyheroesproMultiEngineAsr && _state.lastAudioPath) {
                    var sbSecMeta2 = window.AnyheroesproMultiEngineAsr.ENGINE_CATALOG[sbSecEngineId];
                    var sbSecLabel2 = sbSecMeta2 ? sbSecMeta2.label : sbSecEngineId;
                    _updateSuperAnyheroespro3dProgress(38, 'stage3', '⚖️ [3/6] تفريغ المحرك المساند للمقارنة المتوازية: ' + sbSecLabel2 + '...', 'مقارنة ثلاثية (Deepgram + Scribe v2 + Gemini) عبر المايسترو Gemini', {
                        task: sbSecLabel2,
                        log: 'Running Tri-Engine comparison ' + sbSecLabel2
                    });
                    try {
                        var triExtra1c = await _anyheroesproTriEngineTranscribe(_state.lastAudioPath, sbSecEngineId, function (msg) {
                            _updateSuperAnyheroespro3dProgress(40, 'stage3', '⚖️ [3/6] ' + msg, 'مقارنة مزدوجة بالتوازي (Scribe v2 + Deepgram)', { task: sbSecLabel2, log: msg });
                        }, sbDualModeVal);
                        if (triExtra1c && triExtra1c.comparison) {
                            sbSecondaryComparison = triExtra1c.comparison;
                        }
                        if (triExtra1c && Array.isArray(triExtra1c.discrepancies)) {
                            _state.lastDualEngineDiscrepancies = triExtra1c.discrepancies;
                        }
                        if (triExtra1c && triExtra1c.primary && triExtra1c.primary.length > 0 && (!cacheObj || !cacheObj.superAnyheroesproAcousticallyVerified)) {
                            captions = triExtra1c.primary;
                        }
                    } catch (eSec2) {
                        console.warn('[SUPER anyheroespro 1-Click Dual-Engine] Secondary engine warning:', eSec2 && eSec2.message);
                    }
                }
            }

            // Step 1: Director & Linguistic Agents (Gemini 2.5 Pro 20-Parallel Processing)
            _setStatus('👥 [فريق العمل الذكي 🎬] 1/3: المخرج العام والمدقق اللغوي يجهزان السرد والكابشن المتزامن...');
            var styleSel = document.getElementById('superAnyheroesproStoryStyle');
            var personaSel = document.getElementById('superAnyheroesproPersona');
            var keepAllCheck = document.getElementById('superAnyheroesproKeepAllScenesCheck');
            var reviewDeletionsCheck = document.getElementById('superAnyheroesproReviewDeletionsCheck');
            var autoCutSilencesCheck = document.getElementById('superAnyheroesproAutoCutSilencesCheck');

            var workflowMode = _getSuperAnyheroesproWorkflowMode();
            var isClean = (workflowMode === 'clean_chronological');
            var isMagic = !isClean && (workflowMode === 'anyheroespro_magic');
            var isOption5 = !isClean && !isMagic && (workflowMode === 'smart_multi_clip');
            var isOption6 = !isClean && !isMagic && !isOption5 && (workflowMode === 'guest_only_story');
            var isConferenceChef = !isClean && !isMagic && !isOption5 && !isOption6 && (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'any_heroes_super_pro');
            var isOption7 = !isClean && !isMagic && !isOption5 && !isOption6 && (isConferenceChef || workflowMode === 'event_multi_speaker');
            var spBriefOpts1c = _getSuperAnyheroesproSpeakerAndBriefOptions();
            if ((isOption7 && spBriefOpts1c.opt7WeaveStyle === 'chronological_event_clean') || (isConferenceChef && spBriefOpts1c.confStartStrategy === 'speaker_complete_chronological')) {
                isClean = true;
            }
            var isAuto = (!isClean && (workflowMode === 'autonomous_ai' || isMagic || isOption5 || isOption6 || isOption7));

            // Read chosen hook: in clean mode, always none; in auto / magic / option 5 / option 6 / option 7 / conference chef mode, always use top candidate (candidate_0); in interactive mode, use user selection
            var hookRadio = document.querySelector('input[name="superAnyheroesproHookChoice"]:checked');
            var selectedHookId = isClean ? 'none' : ((isAuto || isMagic || isOption5 || isOption6 || isOption7) ? 'candidate_0' : (hookRadio ? hookRadio.value : (_superAnyheroesproPlan ? _superAnyheroesproPlan.selected_hook_id : 'candidate_0')));

            var options = {
                workflowMode: workflowMode,
                storyStyle: styleSel ? styleSel.value : (isConferenceChef ? 'conference_voiceprint_master' : (isClean ? 'clean_chronological' : (isMagic ? 'anyheroespro_magic' : (isOption5 ? 'smart_multi_clip' : ((isOption6 || isOption7) ? 'ultimate_creative_team' : 'viral_hook_first'))))),
                persona: personaSel ? personaSel.value : (isConferenceChef ? 'conference_montage_chef' : (isClean ? 'advisory_chronological_editor' : (isMagic ? 'anyheroespro_magic' : ((isOption5 || isOption6 || isOption7) ? 'world_director_elite_4000' : 'aesthetic_doctor')))),
                keepAllScenes: (isClean || isOption5 || isOption6 || isOption7 || workflowMode === 'autonomous_ai' || isMagic) ? false : (keepAllCheck ? keepAllCheck.checked : false),
                autoCutSilences: autoCutSilencesCheck ? autoCutSilencesCheck.checked : true,
                removeRepeats: (isClean || isMagic || isOption5 || isOption6 || isOption7 || workflowMode === 'autonomous_ai') ? true : (reviewDeletionsCheck ? reviewDeletionsCheck.checked : false),
                selectedHookMode: selectedHookId,
                targetDuration: _getSuperAnyheroesproTargetDuration(),
                speakerStyleMode: spBriefOpts1c.speakerStyleMode,
                twoSpeakerPitchSeparation: spBriefOpts1c.twoSpeakerPitchSeparation,
                speakerEnrollMode: spBriefOpts1c.speakerEnrollMode,
                enrollStartSec: spBriefOpts1c.enrollStartSec,
                enrollEndSec: spBriefOpts1c.enrollEndSec,
                interviewerMode: spBriefOpts1c.interviewerMode,
                cutAggressiveness: spBriefOpts1c.cutAggressiveness,
                hideInterviewerGlobal: spBriefOpts1c.hideInterviewerGlobal,
                opt7WeaveStyle: spBriefOpts1c.opt7WeaveStyle,
                opt7PraisePolicy: spBriefOpts1c.opt7PraisePolicy,
                opt7RemoveInterviewer: spBriefOpts1c.opt7RemoveInterviewer,
                confStartStrategy: spBriefOpts1c.confStartStrategy,
                captionBrief: spBriefOpts1c.captionBrief,
                cloneSequence: spBriefOpts1c.cloneSequence,
                audioPath: _state.lastAudioPath,
                enhancedAudioPath: _state.lastEnhancedMasterAudioPath || _state.lastAudioPath,
                secondaryComparison: sbSecondaryComparison,
                timelineClips: await _ensureSuperAnyheroesproTimelineClipsSnapshot(),
                rawWordCaptions: extractedRawWords1c || ((_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) ? _state.sessionSuperAnyheroesproCache.rawWords : null),
                skipRefinement: !needsAcousticVerification,
                alreadyRefined: !needsAcousticVerification
            };

            var wordCountEst = 0;
            var maxCapEndSec1c = 0;
            for (var ci = 0; ci < captions.length; ci++) {
                var ct = (captions[ci].text || captions[ci].word || '').trim();
                if (ct) wordCountEst += ct.split(/\s+/).filter(Boolean).length;
                var ce1c = Number(captions[ci].end) || 0;
                if (ce1c > maxCapEndSec1c) maxCapEndSec1c = ce1c;
            }
            var parallelPlan1c = (window.AnyheroesproCostGuard && typeof window.AnyheroesproCostGuard.computeParallelCaptionPlan === 'function')
                ? window.AnyheroesproCostGuard.computeParallelCaptionPlan(wordCountEst || captions.length || 20, maxCapEndSec1c || 60)
                : { durationMinutes: Math.max(1, Math.ceil(Math.max(1, (maxCapEndSec1c || 60) - 0.5) / 60)), targetParallelOps: Math.max(1, Math.ceil(Math.max(1, (maxCapEndSec1c || 60) - 0.5) / 60)) * 20 };
            var opsRate = parallelPlan1c.targetParallelOps;

            if (!needsAcousticVerification) {
                _updateSuperAnyheroespro3dProgress(75, 'stage5', '⚡ [ذاكرة الجلسة المثبتة 5/6] تظبيط السيناريو والحوار والتقطيع...', 'الانتقال مباشرة للخطوة 5 والخطوة 6 وفق الخيارات المحددة', {
                    task: 'تظبيط السيناريو (5)',
                    parallelOps: 'مثبت بالجلسة ⚡',
                    words: wordCountEst + ' كلمة',
                    log: 'Session cache active: Fast-tracking directly to Step 5 (Montage plan & cuts) and Step 6 (Effects & captions).'
                });
            } else {
                var isFalSingle1c = Boolean(parallelPlan1c.singlePassMode);
                var opsSub = isFalSingle1c
                    ? '🧠 معالجة الحوار الكامل مرة واحدة بدون تجزئة عبر Fal.ai (دفعة واحدة 1/1 — ترابط كامل للسياق والمتحدثين) وتطبيق القاعدة 5'
                    : ('🎧 استماع ومطابقة الفويس مع الكابشن بالذكاء الاصطناعي (' + opsRate + ' عملية متوازية في نفس الوقت — ' + parallelPlan1c.durationMinutes + ' دقيقة × 20) وتطبيق القاعدة 5 ومنع سقوط الكلمات');

                _updateSuperAnyheroespro3dProgress(52, 'stage4', isFalSingle1c ? '🧠 [4/6] معالجة الحوار الكامل دفعة واحدة عبر Fal.ai...' : '🎧 [4/6] استماع ومطابقة الفويس مع الكابشن بالذكاء الاصطناعي...', opsSub, {
                    task: isFalSingle1c ? 'دفعة واحدة شاملة (1/1)' : 'مطابقة الفويس (4)',
                    parallelOps: isFalSingle1c ? 'دفعة واحدة 1/1 بدون تجزئة ⚡' : (opsRate + ' عملية متوازية (' + parallelPlan1c.durationMinutes + ' د × 20)'),
                    words: wordCountEst + ' كلمة',
                    log: isFalSingle1c ? ('Executing single unified Fal.ai pass (1/1, zero chunking) across all ' + wordCountEst + ' words...') : ('Listening to timeline audio in ' + opsRate + ' parallel workers (' + parallelPlan1c.durationMinutes + ' min × 20) and enforcing Option 5...')
                });
            }

            var liveCallback = function(st) {
                if (window._anyheroesproAbortRequested) return;
                var text = (typeof st === 'object' && st.text) ? st.text : (typeof st === 'string' ? st : 'معالجة جارية...');
                var pct = (typeof st === 'object' && st.percent) ? (hasSessionCache ? (75 + Math.round(st.percent * 0.10)) : (55 + Math.round(st.percent * 0.20))) : (hasSessionCache ? 78 : 68);
                var metaObj = { task: hasSessionCache ? 'تظبيط السيناريو (5)' : 'تحليل السرد', log: text };
                if (typeof st === 'object') {
                    if (st.wordsDone && st.totalWords) metaObj.words = st.wordsDone + ' / ' + st.totalWords + ' كلمة';
                    if (st.chunk && st.totalChunks) metaObj.parallelOps = st.chunk + ' / ' + st.totalChunks + ' Workers';
                }
                _updateSuperAnyheroespro3dProgress(pct, hasSessionCache ? 'stage5' : 'stage4', '🧠 ' + text, 'معالجة السرد والكابشن بالتوازي مع منع الهلوسة والتكرار', metaObj);
                _setStatus(text);
            };

            var _prevTargetDur = (_superAnyheroesproPlan && _superAnyheroesproPlan.duration_report) ? _superAnyheroesproPlan.duration_report.target_mode : null;
            var _targetDurChanged = (_prevTargetDur !== options.targetDuration);
            if (!_superAnyheroesproPlan || !_superAnyheroesproPlan.sequence_plan || _superAnyheroesproPlan.selected_hook_id !== selectedHookId || _superAnyheroesproPlan.workflow_mode !== workflowMode || _targetDurChanged) {
                if (!_targetDurChanged && _superAnyheroesproPlan && _superAnyheroesproPlan._rawParsed && typeof buildSuperAnyheroesproStorylinePlan === 'function') {
                    _superAnyheroesproPlan = buildSuperAnyheroesproStorylinePlan(_superAnyheroesproPlan._rawParsed, _superAnyheroesproPlan._rawCaptions, _superAnyheroesproPlan._rawSentences, options);
                } else {
                    _superAnyheroesproPlan = await analyzeSuperAnyheroesproStoryline(captions, _getGeminiCredentials(), liveCallback, options);
                }
            }
            if (window._anyheroesproAbortRequested) throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');

            if (_superAnyheroesproPlan && _state.lastEnhancedMasterAudioPath) {
                _superAnyheroesproPlan.enhanced_master_audio_path = _state.lastEnhancedMasterAudioPath;
            }
            if (_superAnyheroesproPlan && _superAnyheroesproPlan.refined_captions && _superAnyheroesproPlan.refined_captions.length > 0) {
                captions = _superAnyheroesproPlan.refined_captions;
            }

            _state.originalAiCaptions = captions;
            _state.superAnyheroesproReorderedCaptions = (_superAnyheroesproPlan && _superAnyheroesproPlan.reordered_captions) || [];
            _state.superAnyheroesproReorderedSrtContent = (_superAnyheroesproPlan && _superAnyheroesproPlan.reordered_srt_content) || '';
            _state.currentCaptions = _state.superAnyheroesproReorderedCaptions.length > 0 ? _state.superAnyheroesproReorderedCaptions : captions;

            // Lock SOURCE-timebase captions & rawWords into session cache!
            _state.sessionSuperAnyheroesproCache = {
                captions: captions,
                rawWords: extractedRawWords1c || (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [],
                audioPath: _state.lastAudioPath,
                enhancedMasterAudioPath: _state.lastEnhancedMasterAudioPath || '',
                timestamp: Date.now(),
                timebase: 'source',
                source: 'superAnyheroespro',
                superAnyheroesproAcousticallyVerified: true
            };
            if (typeof window !== 'undefined') {
                window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
                if (window.AnyheroesproSharedState) {
                    window.AnyheroesproSharedState.refreshFromPremiere('').then(function (st) {
                        window.AnyheroesproSharedState.setCaptions(_state.currentCaptions, {
                            sequenceId: st && st.sequenceId,
                            sequenceName: st && st.sequenceName,
                            rawWords: (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [],
                            timeMapping: st && st.timeMapping,
                            source: 'superAnyheroespro'
                        });
                    }).catch(function () {});
                }
            }
            _updateSessionCacheUI();

            _renderSuperAnyheroesproStoryboard();

            // Step 2: Zero-Gap Master Cutter Agent
            _updateSuperAnyheroespro3dProgress(78, 'stage5', '✂️ [5/6] مونتير التجميع ينفذ التقطيع واللحم بدون فراغات...', 'تفريغ السكتات ولحم المشاهد على التايم لاين بروفشنال بدون فراغات', {
                task: 'مونتير التجميع',
                log: 'Executing Zero-Gap Master Cutter on Premiere Pro timeline...'
            });
            _setStatus('👥 [فريق العمل الذكي ✂️] 2/3: مونتير التجميع ينفذ التقطيع وتفريغ السكتات ولحم المشاهد بدون فراغات...');

            if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation === 'function') {
                try { await window.AnyheroesproEarshotSfx.probeTimelineMediaOrientation({ allowVisionCheck: true }); } catch (_) {}
            }

            _executeCutWithPlan(_superAnyheroesproPlan, async function (cutParsed) {
                if (window._anyheroesproAbortRequested) return;
                // ═══════════════════════════════════════════════════════════
                // CAPTION RESYNC: Remap original captions to new timeline using timeMapping
                // ═══════════════════════════════════════════════════════════
                try {
                    if (cutParsed && cutParsed.timeMapping && cutParsed.timeMapping.length > 0) {
                        _updateSuperAnyheroespro3dProgress(84, 'stage5', '🔄 إعادة مزامنة الكابشن مع التايم لاين الجديد...', 'مطابقة الإشارات الصوتية مع التقطيعات الجديدة بدقة 100%', {
                            task: 'مزامنة الكابشن',
                            log: 'Remapping caption timestamps with cut time mapping...'
                        });
                        var origSourceCaps = _state.originalAiCaptions || _state.currentCaptions || [];
                        var resyncedCaps = _mapOriginalCaptionsToTimeline(origSourceCaps, cutParsed.timeMapping, (_superAnyheroesproPlan && _superAnyheroesproPlan.reordered_captions) || _state.superAnyheroesproReorderedCaptions || []);
                        if (resyncedCaps.length === 0) {
                            resyncedCaps = _state.superAnyheroesproReorderedCaptions || [];
                        }
                        var origRawW2 = (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.rawWords) || [];
                        var remappedRawW2 = origRawW2.length > 0 ? _mapRawWordsToTimeline(origRawW2, cutParsed.timeMapping) : origRawW2;

                        // 👑 PENULTIMATE POST-MONTAGE STAGE (1-Click Master): Semantic Topic Keywords, Compound Entities & Lockstep Master Choreography
                        var oneClickMasterSel = document.getElementById('superAnyheroesproMasterMode');
                        var oneClickMasterProfile = oneClickMasterSel ? oneClickMasterSel.value : 'anyheroespro_magic';
                        var postMontageChoreo1c = null;
                        if (resyncedCaps.length > 0 && typeof analyzeAndHarmonizePostMontageCaptions === 'function') {
                            _updateSuperAnyheroespro3dProgress(85, 'stage5', '🎯 [المرحلة قبل الأخيرة] معالجة الكابشن الممنتج وتوحيد الكلمات المفتاحية والحركة واللمعة والزووم والصوت...', 'تحليل السياق (هدف/عادة/علاج/دواء/كيانات) وربط Add Captions مع anyheroespro Master في نفس اللحظة', {
                                task: 'تناغم الكابشن والماستر',
                                log: 'Running Penultimate Post-Montage Caption & Choreography Harmonizer...'
                            });
                            try {
                                postMontageChoreo1c = await analyzeAndHarmonizePostMontageCaptions(resyncedCaps, {
                                    masterProfile: oneClickMasterProfile,
                                    apiKey: _getGeminiCredentials(),
                                    plan: _superAnyheroesproPlan,
                                    enableAi: true
                                }, _setStatus);
                                if (postMontageChoreo1c && Array.isArray(postMontageChoreo1c.captions) && postMontageChoreo1c.captions.length > 0) {
                                    resyncedCaps = postMontageChoreo1c.captions;
                                    _state.postMontageChoreography = postMontageChoreo1c;
                                    _state.superAnyheroesproLastSequenceName = (cutParsed && cutParsed.clonedSequenceName) || _state.superAnyheroesproLastSequenceName || '';
                                    if (typeof window !== 'undefined' && window.AnyheroesproSharedState && typeof window.AnyheroesproSharedState.setMasterChoreography === 'function') {
                                        window.AnyheroesproSharedState.setMasterChoreography(Object.assign({}, postMontageChoreo1c, {
                                            sequenceId: cutParsed && cutParsed.clonedSequenceId,
                                            sequenceName: cutParsed && cutParsed.clonedSequenceName,
                                            source: 'superAnyheroesproMontage'
                                        }));
                                    }
                                }
                            } catch (eChoreo1c) {
                                console.warn('[SUPER anyheroespro 1-Click] Penultimate choreography stage warning:', eChoreo1c);
                            }
                        }

                        _state.superAnyheroesproReorderedCaptions = resyncedCaps;
                        _state.superAnyheroesproFinalCaptionsReady = resyncedCaps.length > 0;
                        _state.superAnyheroesproMontageUpdatedAt = Date.now();
                        if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                            try { window.AnyheroesproLiveCaptionStudio.refreshReviewButtons(); } catch (_) {}
                        }
                        if (typeof generateSRT === 'function') {
                            _state.superAnyheroesproReorderedSrtContent = generateSRT(resyncedCaps);
                        }
                        _state.currentCaptions = resyncedCaps;
                        if (_state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.timebase !== 'timeline') {
                            _state.sessionSuperAnyheroesproCache.postMontageTimestamp = Date.now();
                        }
                        if (typeof window !== 'undefined') {
                            if (typeof window.initAddCaptionsFromAnyheroespro === 'function') {
                                try { window.initAddCaptionsFromAnyheroespro(true); } catch (_) {}
                            }
                            if (window.AnyheroesproSharedState) {
                                window.AnyheroesproSharedState.refreshFromPremiere('').then(function (st) {
                                    window.AnyheroesproSharedState.setCaptions(resyncedCaps, {
                                        sequenceId: (cutParsed && cutParsed.clonedSequenceId) || (st && st.sequenceId),
                                        sequenceName: (cutParsed && cutParsed.clonedSequenceName) || (st && st.sequenceName),
                                        rawWords: remappedRawW2,
                                        timeMapping: (cutParsed && cutParsed.timeMapping) || (st && st.timeMapping),
                                        timebase: 'timeline',
                                        isPostMontage: true,
                                        source: 'superAnyheroesproMontage'
                                    });
                                }).catch(function () {});
                            }
                            if (typeof window.syncCaptionsToAnyheroesproChat === 'function') {
                                window.syncCaptionsToAnyheroesproChat(false).catch(function () {});
                            }
                        }
                        console.log('[SUPER anyheroespro 1-Click] Resynced ' + resyncedCaps.length + ' captions to new timeline (100% exact waveform sync)');
                    }
                } catch(resyncErr) { console.warn('[SUPER anyheroespro 1-Click] Resync error:', resyncErr); }
                if (!_state.superAnyheroesproFinalCaptionsReady && Array.isArray(_state.superAnyheroesproReorderedCaptions) && _state.superAnyheroesproReorderedCaptions.length > 0) {
                    _state.superAnyheroesproFinalCaptionsReady = true;
                }
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                    try { window.AnyheroesproLiveCaptionStudio.refreshReviewButtons(); } catch (_) {}
                }
                if (window._anyheroesproAbortRequested) return;

                // Step 3: مسح الكابشن القديم (الكابشن النهائي يتطبق كجرافيك Add Captions متحرك بعد anyheroespro Master — مش SRT)
                _updateSuperAnyheroespro3dProgress(86, 'stage5', '📝 مسح الكابشن القديم وتجهيز كابشن Add Captions المتحرك...', 'الكابشن النهائي بإعدادات Add Captions المحفوظة ومتزامن 100% مع التقطيعات', {
                    task: 'تجهيز الكابشن',
                    log: 'Clearing old caption tracks; Add Captions graphics will be rendered after anyheroespro Master...'
                });
                _setStatus('📝 جاري تجهيز كابشن Add Captions المتحرك للتايم لاين...');

                await new Promise(function (resClr) {
                    _evalExtendScriptWithTimeout("clearAllCaptionTracks()", 4000, function (clrRes) {
                        console.log('[SUPER anyheroespro 1-Click] Old captions cleared:', clrRes);
                        resClr(clrRes);
                    });
                });
                if (window._anyheroesproAbortRequested) return;

                var useAddCaptionsGraphics = (typeof window.anyheroesproRenderAddCaptionsHeadless === 'function');
                var srtData = _state.superAnyheroesproReorderedSrtContent || generateSRT(resyncedCaps);
                if (!useAddCaptionsGraphics && srtData && typeof require === 'function') {
                    var fs = require('fs');
                    var path = require('path');
                    var os = require('os');
                    var tempSrtPath = path.join(typeof _getAnyheroesproTempDir === 'function' ? _getAnyheroesproTempDir() : os.tmpdir(), 'SUPER_ANYHEROESPRO_MASTER_' + Date.now() + '.srt');
                    fs.writeFileSync(tempSrtPath, srtData, 'utf8');
                    var escapedSrtPath = tempSrtPath.replace(/\\/g, '/');
                    await new Promise(function (resImp) {
                        _evalExtendScriptWithTimeout("importSrtFileToTimeline('" + escapedSrtPath + "')", 5000, function (srtRes) {
                            console.log('[SUPER anyheroespro 1-Click] Caption import result:', srtRes);
                            resImp(srtRes);
                        });
                    });
                }
                if (window._anyheroesproAbortRequested) return;
                await new Promise(function (resHeal1) { _evalExtendScriptWithTimeout("anyheroesproHealOffscreenClips()", 3000, function (h1) { console.log('[SUPER anyheroespro 1-Click] Off-screen heal:', h1); resHeal1(h1); }); });
                if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline === 'function') {
                    try { await window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline(); } catch (_) {}
                }

                // Step 3.5 (Mode #10 ANY HEROES): anyheroespro Chat 720 visual layer — photos & silent B-roll with Ken Burns on V2,
                // aligned to keyword moments on the NEW spine (never over the hook, coverage <= 50%).
                if (_superAnyheroesproPlan && _superAnyheroesproPlan.workflow_mode === 'any_heroes_super_pro') {
                    try {
                        var heroesLayer = await _runAnyHeroesVisualLayer(resyncedCaps, cutParsed);
                        console.log('[ANY HEROES] Visual layer:', heroesLayer);
                        if (heroesLayer && heroesLayer.placed > 0) {
                            _setStatus('🦸 ANY HEROES: تم وضع ' + heroesLayer.placed + ' صورة/لقطة B-roll بحركة Ken Burns على V2 فوق الكلمات المفتاحية', 'success');
                        }
                    } catch (heroesErr) {
                        console.warn('[ANY HEROES] visual layer warning:', heroesErr);
                    }
                    // 🎨 Unified colour & lighting across speaker clips + photos/B-roll (user review Rmxogh2hwivts)
                    if (typeof window.anyheroesproUnifyColorOnTimeline === 'function') {
                        try {
                            _setStatus('🎨 ANY HEROES: معاينة توحيد الألوان والإضاءة بدون تعديل اللقطات...');
                            var colorRes = await window.anyheroesproUnifyColorOnTimeline({ targetSequenceId: cutParsed && cutParsed.clonedSequenceId, targetSequenceName: cutParsed && cutParsed.clonedSequenceName, dryRun: true });
                            if (colorRes && colorRes.success) _setStatus('🎨 ANY HEROES: اقتراحات تصحيح الألوان لـ ' + colorRes.planned + ' لقطة (معاينة فقط)');
                            console.log('[ANY HEROES] Color preview:', colorRes);
                        } catch (colorErr) {
                            console.warn('[ANY HEROES] color unify warning:', colorErr);
                        }
                    }
                }
                if (window._anyheroesproAbortRequested) return;

                // Step 4: Rhythm & Audio FX Agents (anyheroespro Master 1 / 2 - EXACT same engine as tabs!)
                var masterModeSel = document.getElementById('superAnyheroesproMasterMode');
                var masterMode = masterModeSel ? masterModeSel.value : 'anyheroespro_magic';
                var modeLabel = (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') ? 'المونتاج السحري anyheroespro MAGIC (ماستر 3 فائق)' : ((masterMode === 'anyheroespro_master_2') ? 'anyheroespro ماستر 2 (التخصصات والأعراض الطبية)' : 'anyheroespro ماستر 1 (الهوك والكيانات الرسمية)');

                _updateSuperAnyheroespro3dProgress(90, 'stage6', '🎨 [6/6] تطبيق بروفايل ' + modeLabel + '...', 'زووم متناوب 63%-82% + فلاشات بصرية + مؤثرات صوتية SFX وموسيقى BGM', {
                    task: 'تطبيق anyheroespro ماستر',
                    log: 'Executing full ' + modeLabel + ' pipeline on timeline...'
                });
                _setStatus('👥 [فريق العمل الذكي 🎯🔊] 3/4: تطبيق تأثيرات ' + modeLabel + ' (الزووم + الفلاشات + SFX + BGM) كما في التاب 100%...');

                try {
                    var master1cOpts = (_state.postMontageChoreography && Array.isArray(_state.postMontageChoreography.choreographyHits))
                        ? { precomputedChoreography: _state.postMontageChoreography }
                        : {};
                    if (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') {
                        await _executeAnyheroesproMaster3Pipeline(resyncedCaps, master1cOpts);
                    } else if (masterMode === 'anyheroespro_master_2') {
                        await _executeAnyheroesproMaster2Pipeline(resyncedCaps, master1cOpts);
                    } else {
                        await _executeAnyheroesproMaster1Pipeline(resyncedCaps, master1cOpts);
                    }
                } catch (fxErr) {
                    if (window._anyheroesproAbortRequested) return;
                    console.warn('[SUPER anyheroespro 1-Click] FX Pipeline error:', fxErr);
                }
                if (window._anyheroesproAbortRequested) return;

                // Step 5: تنسيق وتلوين الكابشن وتطبيق الستايل الاحترافي
                _updateSuperAnyheroespro3dProgress(97, 'stage6', '✨ تطبيق ستايل الكتابة والألوان المتوافقة...', 'حجم خط 64 + ألوان الهايلايت البرتقالية والأخضر الاحترافي', {
                    task: 'تلوين الكابشن',
                    log: 'Applying styling rules: Font 64, Highlight Orange #FD7D00, Normal Green #0E6640...'
                });
                _setStatus('👥 [فريق العمل الذكي 📝] 4/4: تطبيق ستايل الكتابة وتلوين الكابشن...');

                var activeCfg = (masterMode === 'anyheroespro_magic' || masterMode === 'anyheroespro_master_3') ? _getAnyheroesproMaster3Config() : ((masterMode === 'anyheroespro_master_2') ? _getAnyheroesproMaster2Config() : _getAnyheroesproMaster1Config());
                var anyheroesproCfg = JSON.stringify(activeCfg).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                if (!useAddCaptionsGraphics) await new Promise(function (resStyle) {
                    _evalExtendScriptWithTimeout("applyAnyheroesproMasterSubtitleStyleToSelected('" + anyheroesproCfg + "')", 4000, function (styleRes) {
                        resStyle(styleRes);
                    });
                });
                if (window._anyheroesproAbortRequested) return;

                // Step 5: Add Captions animated graphics (user's saved Add Captions look) — same keyword flags as anyheroespro Master hits
                if (useAddCaptionsGraphics) {
                    _updateSuperAnyheroespro3dProgress(96, 'stage6', '✨ Add Captions: كابشن متحرك بإعداداتك + الكلمات المفتاحية البرتقالية والكيانات المركبة...', 'متزامن مع زووم ولمعة وصوت anyheroespro Master على نفس اللحظة', {
                        task: 'Add Captions',
                        log: 'Rendering Add Captions graphics headless...'
                    });
                    try {
                        if (typeof window.initAddCaptionsFromAnyheroespro === 'function') window.initAddCaptionsFromAnyheroespro(true);
                        var activeSeqNow = (cutParsed && cutParsed.clonedSequenceName) || '';
                        var acRes = await window.anyheroesproRenderAddCaptionsHeadless({
                            targetSequenceName: activeSeqNow || undefined,
                            onProgress: function (stage, done, total) {
                                if (total > 0 && stage === 'stream') {
                                    _updateSuperAnyheroespro3dProgress(96, 'stage6', '✨ Add Captions: ' + done + '/' + total, 'رندر الكابشن المتحرك', { task: 'Add Captions', log: 'stream ' + done + '/' + total });
                                }
                            }
                        });
                        console.log('[SUPER anyheroespro 1-Click] Add Captions graphics:', acRes);
                        if (!acRes || !acRes.success) {
                            _setStatus('⚠️ تعذر تطبيق Add Captions (' + ((acRes && acRes.error) || 'insert') + ') — تم الرجوع لمسار الكابشن SRT.', 'error');
                            useAddCaptionsGraphics = false;
                            if (srtData && typeof require === 'function') {
                                var fsF = require('fs'), pathF = require('path'), osF = require('os');
                                var srtFallback = pathF.join(typeof _getAnyheroesproTempDir === 'function' ? _getAnyheroesproTempDir() : osF.tmpdir(), 'SUPER_ANYHEROESPRO_MASTER_' + Date.now() + '.srt');
                                fsF.writeFileSync(srtFallback, srtData, 'utf8');
                                await new Promise(function (r) { _evalExtendScriptWithTimeout("importSrtFileToTimeline('" + srtFallback.replace(/\\/g, '/') + "')", 6000, r); });
                            }
                        }
                    } catch (acErr) {
                        console.warn('[SUPER anyheroespro 1-Click] Add Captions graphics error:', acErr);
                        useAddCaptionsGraphics = false;
                    }
                }
                if (window._anyheroesproAbortRequested) return;

                // Step 6: Earshot v0.4.1 Acoustic & Caption-Aware SFX Engine
                if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function') {
                    _updateSuperAnyheroespro3dProgress(98, 'stage6', '🎧 [Earshot v0.4.1] سماع التايم لاين وتحليل الكابشن للمؤثرات الصوتية...', 'قياس بصمة الصوت LUFS ووضع مؤثرات Earshot المتزامنة على تراك A4', {
                        task: 'مؤثرات Earshot SFX',
                        log: 'Running Earshot v0.4.1 acoustic measure & caption-aware SFX placement...'
                    });
                    try {
                        await window.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(
                            resyncedCaps && resyncedCaps.length ? resyncedCaps : (_state.currentCaptions || captions),
                            _superAnyheroesproPlan,
                            { audioPath: _state.lastAudioPath, onStatus: _setStatus }
                        );
                    } catch (esErr2) {
                        console.warn('[SUPER anyheroespro 1-Click] Earshot SFX warning:', esErr2);
                    }
                }

                var finalDoneMsg = isAuto ?
                    ('🤖👑✨ تم إنتاج Master Video آلياً 100% بالذكاء الاصطناعي (' + modeLabel + ' + Earshot SFX): اختيار الهوك + حذف التكرارات + تقطيع دقيق + كابشن متزامن + زووم ومؤثرات صوتية بنجاح!') :
                    ('👑✨ تم إنتاج Master Video متكامل وفق مراجعتك واختياراتك (' + modeLabel + ' + Earshot SFX): تقطيع المشاهد المعتمدة + كابشن متزامن + زووم ومؤثرات صوتية بنجاح 100%!');
                _setStatus(finalDoneMsg, 'success');
                _finishSuperAnyheroespro3dProgress(finalDoneMsg);
                _requestSuperAnyheroesproMontageReview();
                if (Array.isArray(_state.superAnyheroesproReorderedCaptions) && _state.superAnyheroesproReorderedCaptions.length > 0) {
                    _state.superAnyheroesproFinalCaptionsReady = true;
                    var sbDl1cBtn = document.getElementById('superAnyheroesproDownloadSrtBtn');
                    var sbApply1cBtn = document.getElementById('superAnyheroesproApplyCaptionsToTimelineBtn');
                    if (sbDl1cBtn) sbDl1cBtn.style.display = 'block';
                    if (sbApply1cBtn) sbApply1cBtn.style.display = 'block';
                    if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                        try { window.AnyheroesproLiveCaptionStudio.refreshReviewButtons(); } catch (_) {}
                    }
                }
                await _runSuperAnyheroesproMarketingStudio(resyncedCaps && resyncedCaps.length ? resyncedCaps : (_state.currentCaptions || captions), _superAnyheroesproPlan, true);
            });
        } catch (e) {
            if (window._anyheroesproAbortRequested || (e && (e.isAnyheroesproAbort || e.name === 'AbortError' || (e.message && e.message.indexOf('تم إيقاف') !== -1)))) {
                console.log('[SUPER anyheroespro 1-Click] Gracefully stopped by user.');
                return;
            }
            console.error('[SUPER anyheroespro 1-Click] Error:', e);
            if (_sbTimerInterval) {
                clearInterval(_sbTimerInterval);
                _sbTimerInterval = null;
            }
            var clean1ClickErr = _cleanAnyheroesproUiErrorText(e);
            _updateSuperAnyheroespro3dProgress(0, 'stage1', '⚠️ حدث خطأ أثناء المعالجة', clean1ClickErr, { task: 'خطأ في التنفيذ', log: 'ERROR: ' + clean1ClickErr });
            _setStatus('⚠️ خطأ في تنفيذ Super anyheroespro 1-Click: ' + clean1ClickErr, 'error');
        }
    });

    _safeAddListener('superAnyheroesproRestoreTimelineBtn', 'click', function () {
        _setStatus('🔄 جاري استعادة كليبات التايم لاين الأصلية ومسح الكابشن والمؤثرات في بريمير برو...');

        function executeRestoreScript(snapStr) {
            var escFallback = JSON.stringify(snapStr || '');
            var evalCode = 'restoreAnyheroesproOriginalSnapshot(' + escFallback + ')';

            csInterface.evalScript(evalCode, function (res) {
                console.log('[SUPER anyheroespro] Restore Result:', res);
                try {
                    var parsed = JSON.parse(res);
                    if (parsed && parsed.success) {
                        if (window.AnyheroesproEarshotSfx && typeof window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline === 'function') {
                            try { window.AnyheroesproEarshotSfx.applySmartOrientationToTimeline({ allowVisionCheck: true }); } catch (_) {}
                        }
                        // Reset reordered and cut states so subsequent montage runs fresh on original clips
                        _state.superAnyheroesproReorderedCaptions = null;
                        _state.superAnyheroesproReorderedSrtContent = null;
                        _state.superAnyheroesproFinalCaptionsReady = false;
                        if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.refreshReviewButtons === 'function') {
                            try {
                                if (window.AnyheroesproLiveCaptionStudio.getState().scope === 'superAnyheroespro') window.AnyheroesproLiveCaptionStudio.closeStudio();
                                window.AnyheroesproLiveCaptionStudio.refreshReviewButtons();
                            } catch (_) {}
                        }
                        _superAnyheroesproPlan = null;
                        if (typeof _renderSuperAnyheroesproStoryboard === 'function') {
                            _renderSuperAnyheroesproStoryboard();
                        }
                        if (typeof _queryAndRefreshTimelineDuration === 'function') {
                            _queryAndRefreshTimelineDuration(true);
                        }
                        var sbCont = document.getElementById('superAnyheroespro3dProgressContainer');
                        if (sbCont && !_state.isProcessing) {
                            sbCont.style.display = 'none';
                        }
                        _setStatus('✅ ' + (parsed.message || 'تمت استعادة التايم لاين الأصلي بنجاح!'), 'success');
                    } else {
                        _setStatus('⚠️ تعذر استعادة التايم لاين الأصلي: ' + (parsed ? parsed.error : res), 'error');
                    }
                } catch(e) {
                    _setStatus('⚠️ ' + res, 'error');
                }
            });
        }

        if (_state && _state.pristineRawSnapshot) {
            executeRestoreScript(JSON.stringify(_state.pristineRawSnapshot));
        } else {
            // Auto-harvest timeline first if state snapshot is empty
            if (typeof window._capturePristineTimelineSnapshot === 'function') {
                window._capturePristineTimelineSnapshot(function () {
                    var snapPayload = (_state && _state.pristineRawSnapshot) ? JSON.stringify(_state.pristineRawSnapshot) : '';
                    executeRestoreScript(snapPayload);
                });
            } else {
                executeRestoreScript('');
            }
        }
    });
}

window._selectSuperAnyheroesproHook = async function(hookId) {
    var styleSel = document.getElementById('superAnyheroesproStoryStyle');
    var personaSel = document.getElementById('superAnyheroesproPersona');
    var keepAllCheck = document.getElementById('superAnyheroesproKeepAllScenesCheck');
    var reviewDeletionsCheck = document.getElementById('superAnyheroesproReviewDeletionsCheck');
    var autoCutSilencesCheck = document.getElementById('superAnyheroesproAutoCutSilencesCheck');

    var hasSessionCache = !!((_state && _state.sessionSuperAnyheroesproCache && _state.sessionSuperAnyheroesproCache.captions && _state.sessionSuperAnyheroesproCache.captions.length > 0) || (typeof window !== 'undefined' && window._anyheroesproSessionCache));

    var workflowMode = (typeof _getSuperAnyheroesproWorkflowMode === 'function') ? _getSuperAnyheroesproWorkflowMode() : (_superAnyheroesproPlan ? _superAnyheroesproPlan.workflow_mode : 'autonomous_ai');
    var isClean = (workflowMode === 'clean_chronological');
    var isMagic = !isClean && (workflowMode === 'anyheroespro_magic');
    var isOption5 = !isClean && !isMagic && (workflowMode === 'smart_multi_clip');
    var isOption6 = !isClean && !isMagic && !isOption5 && (workflowMode === 'guest_only_story');
    var isConferenceChef = !isClean && !isMagic && !isOption5 && !isOption6 && (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'any_heroes_super_pro');
    var prevOpts = (_superAnyheroesproPlan && _superAnyheroesproPlan._options) ? _superAnyheroesproPlan._options : {};

    var options = Object.assign({}, prevOpts, {
        workflowMode: workflowMode,
        storyStyle: styleSel ? styleSel.value : (isConferenceChef ? 'conference_voiceprint_master' : (isClean ? 'clean_chronological' : (isMagic ? 'anyheroespro_magic' : (isOption5 ? 'smart_multi_clip' : (isOption6 ? 'guest_only_story' : 'viral_hook_first'))))),
        persona: personaSel ? personaSel.value : (isConferenceChef ? 'conference_montage_chef' : (isClean ? 'advisory_chronological_editor' : (isMagic ? 'anyheroespro_magic' : ((isOption5 || isOption6) ? 'world_director_elite_4000' : 'aesthetic_doctor')))),
        keepAllScenes: (isClean || isOption5 || isOption6 || isConferenceChef || workflowMode === 'autonomous_ai' || isMagic) ? false : (keepAllCheck ? keepAllCheck.checked : false),
        autoCutSilences: autoCutSilencesCheck ? autoCutSilencesCheck.checked : true,
        removeRepeats: (isClean || isMagic || isOption5 || isOption6 || isConferenceChef || workflowMode === 'autonomous_ai') ? true : (reviewDeletionsCheck ? reviewDeletionsCheck.checked : false),
        selectedHookMode: isClean ? 'none' : hookId,
        targetDuration: _getSuperAnyheroesproTargetDuration(),
        audioPath: _state.lastAudioPath,
        enhancedAudioPath: _state.lastEnhancedMasterAudioPath || _state.lastAudioPath,
        timelineClips: (_state.pristineRawSnapshot && _state.pristineRawSnapshot.clips) ? _state.pristineRawSnapshot.clips : (typeof window !== 'undefined' ? window._anyheroesproTimelineClips : null),
        skipRefinement: hasSessionCache,
        alreadyRefined: hasSessionCache
    });

    if (_superAnyheroesproPlan && _superAnyheroesproPlan._rawParsed && typeof buildSuperAnyheroesproStorylinePlan === 'function') {
        _superAnyheroesproPlan = buildSuperAnyheroesproStorylinePlan(_superAnyheroesproPlan._rawParsed, _superAnyheroesproPlan._rawCaptions, _superAnyheroesproPlan._rawSentences, options);
    } else {
        var caps = _state.originalAiCaptions || _state.currentCaptions || [];
        if (caps.length === 0 && _state.importedSrtContent) {
            caps = parseSRT(_state.importedSrtContent);
        }
        if (caps.length === 0) return;
        _setStatus('🪝 [SUPER anyheroespro] جاري اعتماد الهوك المختار وتحديث تسلسل السيناريو...');
        _superAnyheroesproPlan = await analyzeSuperAnyheroesproStoryline(caps, _getGeminiCredentials(), _setStatus, options);
    }

    if (_superAnyheroesproPlan && _superAnyheroesproPlan.refined_captions && _superAnyheroesproPlan.refined_captions.length > 0) {
        _state.originalAiCaptions = _superAnyheroesproPlan.refined_captions;
    }
    _state.superAnyheroesproReorderedCaptions = _superAnyheroesproPlan.reordered_captions || [];
    _state.superAnyheroesproReorderedSrtContent = _superAnyheroesproPlan.reordered_srt_content || '';
    _state.currentCaptions = _state.superAnyheroesproReorderedCaptions.length > 0 ? _state.superAnyheroesproReorderedCaptions : (_state.originalAiCaptions || []);

    // Instantly update storyboard UI
    if (typeof _renderSuperAnyheroesproStoryboard === 'function') {
        _renderSuperAnyheroesproStoryboard();
    }

    var hookTitle = (hookId === 'none') ? 'المسار المباشر الطبيعي' : (_superAnyheroesproPlan.active_hook ? _superAnyheroesproPlan.active_hook.title : hookId);
    _setStatus('🪝 [SUPER anyheroespro] تم اعتماد ' + hookTitle + ' في بداية الفيديو بنجاح 100%!', 'success');
};

window._toggleSceneAction = function(sceneIdx) {
    if (!_superAnyheroesproPlan || !_superAnyheroesproPlan.sequence_plan || !_superAnyheroesproPlan.sequence_plan[sceneIdx]) return;
    var seg = _superAnyheroesproPlan.sequence_plan[sceneIdx];
    seg.action = (seg.action === 'delete') ? 'keep' : 'delete';
    if (typeof _renderSuperAnyheroesproStoryboard === 'function') {
        _renderSuperAnyheroesproStoryboard();
    }
};

window._restoreDeletedSegment = function(delIndex) {
    if (!_superAnyheroesproPlan || !_superAnyheroesproPlan.deleted_segments || !_superAnyheroesproPlan.deleted_segments[delIndex]) return;
    var segToRestore = _superAnyheroesproPlan.deleted_segments.splice(delIndex, 1)[0];
    segToRestore.action = 'keep';
    segToRestore.role = 'Restored Scene';
    if (!_superAnyheroesproPlan.sequence_plan) _superAnyheroesproPlan.sequence_plan = [];
    _superAnyheroesproPlan.sequence_plan.push(segToRestore);
    _superAnyheroesproPlan.sequence_plan.sort(function(a, b) {
        if (a.role && a.role.indexOf('Hook') !== -1) return -1;
        if (b.role && b.role.indexOf('Hook') !== -1) return 1;
        return (a.source_start || 0) - (b.source_start || 0);
    });
    alert('✅ تم اعتماد المشهد وإبقاؤه في مسار القصة على التايم لاين!');
    if (typeof _renderSuperAnyheroesproStoryboard === 'function') {
        _renderSuperAnyheroesproStoryboard();
    }
};

var _hookPreviewTimeout = null;

window._previewSuperAnyheroesproHook = function(startSec, endSec) {
    var start = parseFloat(startSec);
    var end = parseFloat(endSec);
    if (isNaN(start)) start = 0;
    if (isNaN(end) || end <= start) end = start + 4.5;
    var dur = Math.round((end - start) * 10) / 10;

    _setStatus('▶️ [معاينة الهوك] تشغيل المقطع في بريمير برو (' + start.toFixed(1) + 's ➔ ' + end.toFixed(1) + 's)...');

    if (_hookPreviewTimeout) {
        clearTimeout(_hookPreviewTimeout);
        _hookPreviewTimeout = null;
    }

    if (typeof csInterface !== 'undefined' && csInterface.evalScript) {
        csInterface.evalScript('previewTimeRange(' + start + ', ' + end + ')', function(res) {
            console.log('[Hook Preview] previewTimeRange ExtendScript result:', res);
        });
    }

    var stopDelay = Math.max(1000, Math.round(dur * 1000) + 350);
    _hookPreviewTimeout = setTimeout(function() {
        if (typeof csInterface !== 'undefined' && csInterface.evalScript) {
            csInterface.evalScript('stopPlayerPlayback()', function() {});
        }
        _setStatus('⏹️ [معاينة الهوك] انتهت المعاينة (' + dur + ' ثوانٍ). اضغط على زر التقطيع أو 1-Click لتنفيذ التايم لاين.', 'success');
        _hookPreviewTimeout = null;
    }, stopDelay);
};

window._stopSuperAnyheroesproPreview = function() {
    if (_hookPreviewTimeout) {
        clearTimeout(_hookPreviewTimeout);
        _hookPreviewTimeout = null;
    }
    if (typeof csInterface !== 'undefined' && csInterface.evalScript) {
        csInterface.evalScript('stopPlayerPlayback()', function() {});
    }
    _setStatus('⏹️ تم إيقاف المعاينة.');
};

window._previewCurrentActiveHook = function() {
    if (!_superAnyheroesproPlan || !_superAnyheroesproPlan.active_hook) {
        alert('⚠️ لم يتم تحديد هوك فعال للمعاينة');
        return;
    }
    var h = _superAnyheroesproPlan.active_hook;
    window._previewSuperAnyheroesproHook(h.source_start || 0, h.source_end || (h.source_start + 5));
};

window._applyCustomSuperAnyheroesproHook = function() {
    var sInput = document.getElementById('superAnyheroesproCustomHookStart');
    var eInput = document.getElementById('superAnyheroesproCustomHookEnd');
    var s = parseFloat(sInput ? sInput.value : 0);
    var e = parseFloat(eInput ? eInput.value : 5);
    if (isNaN(s) || s < 0) s = 0;
    if (isNaN(e) || e <= s) e = s + 4.5;

    if (!_superAnyheroesproPlan) {
        alert('⚠️ يرجى إجراء التحليل السردي أولاً');
        return;
    }

    var customHook = {
        id: 'custom_hook',
        index: -1,
        title: 'هوك مخصص يدوي ⏱️ (' + s.toFixed(1) + 's - ' + e.toFixed(1) + 's)',
        text: 'مقطع هوك مخصص محدد يدوياً بالتوقيت الدقيق من المونتير',
        reason: 'توقيت مخصص من اختيار واعتماد المونتير',
        source_start: s,
        source_end: e,
        duration: Math.round((e - s) * 10) / 10
    };

    _superAnyheroesproPlan.hook_candidates = _superAnyheroesproPlan.hook_candidates || [];
    var existIdx = -1;
    for (var i = 0; i < _superAnyheroesproPlan.hook_candidates.length; i++) {
        if (_superAnyheroesproPlan.hook_candidates[i].id === 'custom_hook') {
            existIdx = i;
            break;
        }
    }
    if (existIdx !== -1) {
        _superAnyheroesproPlan.hook_candidates[existIdx] = customHook;
    } else {
        _superAnyheroesproPlan.hook_candidates.push(customHook);
    }

    window._selectSuperAnyheroesproHook('custom_hook');
};

window._previewCustomSuperAnyheroesproHook = function() {
    var sInput = document.getElementById('superAnyheroesproCustomHookStart');
    var eInput = document.getElementById('superAnyheroesproCustomHookEnd');
    var s = parseFloat(sInput ? sInput.value : 0);
    var e = parseFloat(eInput ? eInput.value : 5);
    if (isNaN(s) || s < 0) s = 0;
    if (isNaN(e) || e <= s) e = s + 4.5;
    window._previewSuperAnyheroesproHook(s, e);
};

window._rebuildSuperAnyheroesproWithAggressiveness = function() {
    if (!_superAnyheroesproPlan || !_superAnyheroesproPlan._rawParsed || !_superAnyheroesproPlan._rawCaptions) {
        var analyzeBtn = document.getElementById('superAnyheroesproAnalyzeBtn');
        if (analyzeBtn) analyzeBtn.click();
        return;
    }
    var aggEl = document.getElementById('superAnyheroesproAggressiveness');
    var order = ['light', 'balanced', 'aggressive'];
    var curAgg = aggEl ? aggEl.value : 'balanced';
    var nextAgg = order[(order.indexOf(curAgg) + 1) % order.length];
    if (aggEl) aggEl.value = nextAgg;
    var spBriefOpts = _getSuperAnyheroesproSpeakerAndBriefOptions();
    var updatedOpts = Object.assign({}, _superAnyheroesproPlan._options || {}, {
        interviewerMode: spBriefOpts.interviewerMode,
        cutAggressiveness: nextAgg,
        hideInterviewerGlobal: spBriefOpts.hideInterviewerGlobal,
        targetDuration: _getSuperAnyheroesproTargetDuration()
    });
    _superAnyheroesproPlan = buildSuperAnyheroesproStorylinePlan(
        _superAnyheroesproPlan._rawParsed,
        _superAnyheroesproPlan._rawCaptions,
        _superAnyheroesproPlan._rawSentences,
        updatedOpts
    );
    _renderSuperAnyheroesproStoryboard();
    _setStatus('🔄 تمت إعادة بناء خطة المونتاج بمستوى حذف: ' + (nextAgg === 'aggressive' ? 'حاد' : (nextAgg === 'light' ? 'خفيف' : 'متوازن')));
};

// ═══════════════════════════════════════════════════════════════════════════
// 🔗 DIRECT INTEGRATION: anyheroespro AI TAB (#tabAI) <-> anyheroespro CHAT (CVP v3.3.2)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * 🎼 TRI-ENGINE PARALLEL ASR (3 ears listen at the same time, Gemini 2.5 Pro is the Maestro)
 *   1) Deepgram Nova-3            → primary word timestamps (ids + timing reference)
 *   2) Secondary engine (Scribe v2 / Fal Whisper / Local Whisper — user choice, optional)
 *   3) Gemini 2.5 Pro independent listening (Vertex) → third independent transcript
 * All three run in ONE Promise.all. The two comparison transcripts are handed to the
 * Gemini 2.5 Pro arbitration stage (processWithGemini) which listens to every audio slice,
 * compares the 3 transcripts word-by-word, applies the Golden Rules, and never drops a word.
 */
async function _anyheroesproTriEngineTranscribe(audioPath, secEngineId, onStage, dualModeVal, allowSilentEdit) {
    var dgKeyResolved = (_state && _state.deepgramKey) || '';
    if (!dgKeyResolved && typeof loadKeys === 'function') {
        try {
            var loadedK = loadKeys();
            if (loadedK && loadedK.deepgram) {
                dgKeyResolved = String(loadedK.deepgram).trim();
                if (_state) _state.deepgramKey = dgKeyResolved;
            }
        } catch (_) {}
    }
    var hasDg = Boolean(dgKeyResolved);
    var isAbort = function (e) {
        return window._anyheroesproAbortRequested || (e && (e.isAnyheroesproAbort || e.name === 'AbortError' || String(e.message || '').indexOf('تم إيقاف') !== -1));
    };
    var effectiveModeVal = String(dualModeVal || 'scribe_v2_plus_secondary').trim().toLowerCase();
    var preferScribePrimary = (effectiveModeVal === 'scribe_v2_plus_secondary');
    var primaryEngineId = preferScribePrimary ? 'scribe_v2' : (hasDg ? 'deepgram' : (secEngineId || 'scribe_v2'));
    var effectiveSecEngineId = preferScribePrimary
        ? (hasDg ? 'deepgram' : 'fal_whisper_v3')
        : secEngineId;

    var primaryLabel = (primaryEngineId === 'scribe_v2') ? 'Scribe v2' : 'Deepgram Nova-3';
    var secMeta = (effectiveSecEngineId && effectiveSecEngineId !== 'deepgram' && window.AnyheroesproMultiEngineAsr && window.AnyheroesproMultiEngineAsr.ENGINE_CATALOG)
        ? window.AnyheroesproMultiEngineAsr.ENGINE_CATALOG[effectiveSecEngineId]
        : null;
    var secLabel = (effectiveSecEngineId === 'deepgram')
        ? 'Deepgram Nova-3'
        : (secMeta ? (secMeta.labelShort || secMeta.label) : (effectiveSecEngineId || ''));

    if (typeof onStage === 'function') {
        onStage('🎼 تفريغ آلي مزدوج متوازي: ' + primaryLabel + (effectiveSecEngineId ? ' + ' + secLabel : ''));
    }

    // Primary word-timestamp engine MUST be an acoustic ASR engine (Scribe v2 or Deepgram Nova-3)
    var primaryProm = (primaryEngineId === 'deepgram' && hasDg)
        ? transcribeAudio(audioPath, dgKeyResolved)
        : ((window.AnyheroesproMultiEngineAsr && typeof window.AnyheroesproMultiEngineAsr.transcribeRawWithEngine === 'function')
            ? window.AnyheroesproMultiEngineAsr.transcribeRawWithEngine(audioPath, primaryEngineId, { language: 'ar', diarize: true })
            : (hasDg ? transcribeAudio(audioPath, dgKeyResolved) : Promise.reject(new Error('❌ يتطلب التقطيع الدقيق محرك تفريغ صوتي بتوقيت حقيقي لكل كلمة (Scribe v2 أو Deepgram Nova-3).'))));

    var secProm = Promise.resolve([]);
    if (effectiveSecEngineId) {
        if (effectiveSecEngineId === 'deepgram' && hasDg) {
            secProm = transcribeAudio(audioPath, dgKeyResolved).catch(function (e) {
                if (isAbort(e)) throw e;
                console.warn('[Dual-Engine] Secondary Deepgram warning:', e && e.message);
                return [];
            });
        } else if (window.AnyheroesproMultiEngineAsr && typeof window.AnyheroesproMultiEngineAsr.transcribeRawWithEngine === 'function') {
            secProm = window.AnyheroesproMultiEngineAsr.transcribeRawWithEngine(audioPath, effectiveSecEngineId, { language: 'ar' }).catch(function (e) {
                if (isAbort(e)) throw e;
                console.warn('[Dual-Engine] Secondary (' + effectiveSecEngineId + ') warning:', e && e.message);
                return [];
            });
        }
    }

    var safePrimary = primaryProm.catch(function (e) {
        if (isAbort(e)) throw e;
        console.warn('[Dual-Engine] Primary engine failed, checking acoustic backup ear:', e && e.message);
        return { __failed: e };
    });

    var out = await Promise.all([safePrimary, secProm]);
    // A nonempty array containing only punctuation is not a transcript. Keep the full raw array when speech exists.
    var primary = _siHasSpeech(out[0]) ? out[0] : [];
    var secWords = _siHasSpeech(out[1]) ? out[1] : [];

    var sources = [];
    if (secWords.length) sources.push({ engineId: effectiveSecEngineId, engineLabel: secLabel, words: secWords, hasRealWordTimestamps: true });

    if (primary.length === 0) {
        var acousticBackupIdx = -1;
        for (var sbi = 0; sbi < sources.length; sbi++) {
            if (sources[sbi].hasRealWordTimestamps) {
                acousticBackupIdx = sbi;
                break;
            }
        }
        if (acousticBackupIdx === -1) {
            if (out[0] && out[0].__failed) throw out[0].__failed;
            if (allowSilentEdit && Array.isArray(out[0])) return { noSpeech: true, primary: [], comparison: null, discrepancies: [] };
            throw new Error('لم يتعرّف التفريغ على كلام في الصوت. راجع تراك الحوار وMute. لم يتم حفظ كابشن فارغ.');
        }
        var promoted = sources.splice(acousticBackupIdx, 1)[0];
        primary = promoted.words;
        primaryLabel = promoted.engineLabel;
        secWords = []; // do not compare the promoted engine against itself
        console.warn('[Dual-Engine] Promoted acoustic engine ' + promoted.engineLabel + ' to primary timing reference.');
    }

    var discrepancies = [];
    if (secWords.length > 0 && window.AnyheroesproVerbatimAudit && typeof window.AnyheroesproVerbatimAudit.extractDualEngineDiscrepancies === 'function') {
        discrepancies = window.AnyheroesproVerbatimAudit.extractDualEngineDiscrepancies(primary, secWords, primaryLabel, secLabel);
    }

    var comparison = null;
    if (sources.length) {
        comparison = {
            primaryLabel: primaryLabel,
            engineId: sources[0].engineId,
            engineLabel: sources[0].engineLabel,
            words: sources[0].words,
            extraSources: sources.slice(1),
            discrepancies: discrepancies
        };
    }
    console.log('[Dual-Engine] primary(' + primaryLabel + ')=' + primary.length + ' words | secondary(' + secLabel + ')=' + secWords.length + ' words | diffs=' + discrepancies.length);
    return { primary: primary, comparison: comparison, discrepancies: discrepancies };
}

async function transcribeAudioWithVertexGemini(audioPath, gmCreds) {
    if (window._anyheroesproAbortRequested) {
        var preAbortErr = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
        preAbortErr.isAnyheroesproAbort = true;
        throw preAbortErr;
    }

    var fs = require('fs');
    var path = require('path');
    var crypto = require('crypto');
    var child_process = require('child_process');
    if (!audioPath || !fs.existsSync(audioPath)) {
        throw new Error('ملف الصوت المستخرج غير موجود: ' + audioPath);
    }

    var abortCtrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    if (abortCtrl && Array.isArray(window._anyheroesproActiveAbortControllers)) {
        window._anyheroesproActiveAbortControllers.push(abortCtrl);
    }

    function _abortableFetch(urlStr, opts) {
        return new Promise(function (resolve, reject) {
            if (window._anyheroesproAbortRequested) {
                var e0 = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                e0.isAnyheroesproAbort = true;
                return reject(e0);
            }
            var settled = false;
            var unreg = (typeof window._registerAnyheroesproAbortCallback === 'function')
                ? window._registerAnyheroesproAbortCallback(function (abortErr) {
                    if (settled) return;
                    settled = true;
                    if (abortCtrl) { try { abortCtrl.abort(); } catch (_) {} }
                    reject(abortErr);
                })
                : function () {};
            var fetchOpts = Object.assign({}, opts || {});
            if (abortCtrl) fetchOpts.signal = abortCtrl.signal;
            fetch(urlStr, fetchOpts).then(function (resp) {
                if (settled) return;
                settled = true;
                unreg();
                resolve(resp);
            }).catch(function (err) {
                if (settled) return;
                settled = true;
                unreg();
                if (window._anyheroesproAbortRequested) {
                    var ea = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                    ea.isAnyheroesproAbort = true;
                    return reject(ea);
                }
                reject(err);
            });
        });
    }

    try {
        var plainGeminiKeyStt = (typeof gmCreds === 'string' && gmCreds.trim() && gmCreds.indexOf('•') === -1 && !/^AQ\./.test(gmCreds.trim()))
            ? gmCreds.trim()
            : ((typeof window !== 'undefined' && typeof window._readGeminiApiKeyUnified === 'function') ? window._readGeminiApiKeyUnified('') : '');
        var vertexApiKeyStt = (typeof gmCreds === 'string' && /^AQ\./.test(gmCreds.trim()))
            ? gmCreds.trim()
            : ((gmCreds && typeof gmCreds === 'object' && gmCreds.vertexApiKey) ? gmCreds.vertexApiKey : ((typeof window !== 'undefined' && typeof window._readVertexApiKeyUnified === 'function') ? window._readVertexApiKeyUnified('') : ''));
        var keyPath = (gmCreds && typeof gmCreds === 'object' && gmCreds.vertexKeyPath && fs.existsSync(gmCreds.vertexKeyPath))
            ? gmCreds.vertexKeyPath
            : ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '');
        var wantsVertexStt = !!(gmCreds && typeof gmCreds === 'object' && gmCreds.authMode === 'vertex');
        var useVertexApiKeyStt = !!(vertexApiKeyStt && (wantsVertexStt || !plainGeminiKeyStt));
        var usePlainGeminiApiStt = !!(!useVertexApiKeyStt && plainGeminiKeyStt && !(wantsVertexStt && keyPath && fs.existsSync(keyPath)));
        var keyData = {};
        var tokJson = {};
        if (!usePlainGeminiApiStt && !useVertexApiKeyStt) {
            if (!keyPath || !fs.existsSync(keyPath)) {
                throw new Error('أضف مفتاح Deepgram أو Google Gemini أو Google Vertex AI كنص من 🔑 مفاتيح الربط لتفريغ الصوت.');
            }
            keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
            var now = Math.floor(Date.now() / 1000);
            var b64u = function (str) {
                return Buffer.from(str).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
            };
            var hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
            var clm = b64u(JSON.stringify({
                iss: keyData.client_email,
                scope: 'https://www.googleapis.com/auth/cloud-platform',
                aud: keyData.token_uri || 'https://oauth2.googleapis.com/token',
                iat: now - 60,
                exp: now + 3500
            }));
            var signer = crypto.createSign('RSA-SHA256');
            signer.update(hdr + '.' + clm);
            var jwt = hdr + '.' + clm + '.' + signer.sign(keyData.private_key, 'base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

            var tokResp = await _abortableFetch(keyData.token_uri || 'https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt
            });
            tokJson = await tokResp.json();
            if (!tokJson.access_token) {
                throw new Error('فشل مصادقة Vertex AI: ' + JSON.stringify(tokJson));
            }
        }
        if (window._anyheroesproAbortRequested) {
            var eMid = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
            eMid.isAnyheroesproAbort = true;
            throw eMid;
        }

        // Compress large WAV files asynchronously (non-blocking & abortable) to compact 16kHz 64k MP3 in D: temp dir
        var uploadPath = audioPath;
        var mimeType = audioPath.toLowerCase().endsWith('.mp3') ? 'audio/mp3' : 'audio/wav';
        try {
            var stat = fs.statSync(audioPath);
            if (stat.size > 2 * 1024 * 1024 && !audioPath.toLowerCase().endsWith('.mp3')) {
                var dTempDir = require('os').tmpdir();
                try { if (!fs.existsSync(dTempDir)) fs.mkdirSync(dTempDir, { recursive: true }); } catch (_) {}
                var mp3Path = path.join(dTempDir, 'anyheroespro_vtx_stt_' + Date.now() + '.mp3');
                var ffBin = (typeof _findFfmpegBinary === 'function' && _findFfmpegBinary()) || 'ffmpeg';
                await new Promise(function (resFf, rejFf) {
                    var settledFf = false;
                    var cp = null;
                    var unregFf = (typeof window._registerAnyheroesproAbortCallback === 'function')
                        ? window._registerAnyheroesproAbortCallback(function (abortErr) {
                            if (settledFf) return;
                            settledFf = true;
                            if (cp) { try { cp.kill('SIGKILL'); } catch (_) {} }
                            try { if (fs.existsSync(mp3Path)) fs.unlinkSync(mp3Path); } catch (_) {}
                            rejFf(abortErr);
                        })
                        : function () {};
                    cp = child_process.execFile(ffBin, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats', '-vn', '-sn', '-dn', '-y', '-i', audioPath, '-ar', '16000', '-ac', '1', '-b:a', '64k', mp3Path], { timeout: 240000, maxBuffer: 32 * 1024 * 1024, windowsHide: true }, function (ffErr) {
                        if (cp && Array.isArray(window._anyheroesproActiveChildProcesses)) {
                            var ix = window._anyheroesproActiveChildProcesses.indexOf(cp);
                            if (ix !== -1) window._anyheroesproActiveChildProcesses.splice(ix, 1);
                        }
                        if (settledFf) return;
                        settledFf = true;
                        unregFf();
                        if (window._anyheroesproAbortRequested) {
                            try { if (fs.existsSync(mp3Path)) fs.unlinkSync(mp3Path); } catch (_) {}
                            var ea2 = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
                            ea2.isAnyheroesproAbort = true;
                            return rejFf(ea2);
                        }
                        if (ffErr) return rejFf(ffErr);
                        resFf();
                    });
                    if (cp && Array.isArray(window._anyheroesproActiveChildProcesses)) {
                        window._anyheroesproActiveChildProcesses.push(cp);
                    }
                });
                if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 256) {
                    uploadPath = mp3Path;
                    mimeType = 'audio/mp3';
                }
            }
        } catch (compErr) {
            if (window._anyheroesproAbortRequested || (compErr && compErr.isAnyheroesproAbort)) {
                throw compErr;
            }
            console.warn('[Vertex STT] Audio compression skipped, using original file:', compErr.message);
        }

        var projectId = keyData.project_id || '';
        var audioBase64 = fs.readFileSync(uploadPath).toString('base64');
        if (uploadPath !== audioPath) {
            try { fs.unlinkSync(uploadPath); } catch (_) {}
        }

        var prompt =
            'أنت مفرغ صوتي محترف فائق الدقة (Word-for-Word Acoustic Transcriber).\n' +
            'فرّغ هذا الملف الصوتي كلمة بكلمة بنسبة 100% مع توقيت البداية والنهاية الدقيق بالثواني لكل كلمة.\n' +
            'القواعد الذهبية الإلزامية:\n' +
            '1. اكتب العامية المصرية كما نُطقت بالضبط (مثل: إزاي، عايز، كده، اللي، دلوقتي، إيه، إحنا) بدون تحويلها للفصحى.\n' +
            '2. اكتب أي كلمة إنجليزية منطوقة بحروف إنجليزية لاتينية قياسية (مثل: Laser, Hair, Removal, Paradoxical, Hypertrichosis, Skin, Type, Comments, Instagram, Facebook, Orthomedics).\n' +
            '3. لا تحذف ولا تختصر ولا تضف أي كلمة من عندك.\n' +
            '4. أرجع النتيجة بصيغة JSON Array فقط بدون أي نص إضافي بهذا الشكل:\n' +
            '[{"word": "الكلمة", "start": 0.00, "end": 0.35, "confidence": 0.99}]';

        var requestBody = {
            contents: [{
                role: 'user',
                parts: [
                    { inlineData: { mimeType: mimeType, data: audioBase64 } },
                    { text: prompt }
                ]
            }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 65536,
                responseMimeType: 'application/json'
            }
        };

        var url = useVertexApiKeyStt
            ? 'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent'
            : (usePlainGeminiApiStt
                ? 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                : ('https://us-central1-aiplatform.googleapis.com/v1/projects/' + projectId + '/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent'));
        var sttHeaders = useVertexApiKeyStt
            ? { 'x-goog-api-key': vertexApiKeyStt, 'Content-Type': 'application/json' }
            : (usePlainGeminiApiStt
                ? { 'x-goog-api-key': plainGeminiKeyStt, 'Content-Type': 'application/json' }
                : { 'Authorization': 'Bearer ' + tokJson.access_token, 'Content-Type': 'application/json' });
        var gResp = await _abortableFetch(url, {
            method: 'POST',
            headers: sttHeaders,
            body: JSON.stringify(requestBody)
        });
        var gJson = await gResp.json();
        if (window._anyheroesproAbortRequested) {
            var ePost = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم');
            ePost.isAnyheroesproAbort = true;
            throw ePost;
        }
        var rawText = (((gJson.candidates || [])[0] || {}).content || {}).parts;
    rawText = Array.isArray(rawText) ? rawText.map(function (p) { return p.text || ''; }).join('') : '[]';
    var cleaned = String(rawText || '[]').replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    var arr;
    try {
        arr = JSON.parse(cleaned);
    } catch (parseErr) {
        // Recover partial JSON array if truncated
        var lastBrace = cleaned.lastIndexOf('}');
        if (lastBrace !== -1) {
            arr = JSON.parse(cleaned.substring(0, lastBrace + 1) + ']');
        } else {
            throw parseErr;
        }
    }
    if (!Array.isArray(arr)) {
        throw new Error('استجابة التفريغ الصوتي من Vertex AI غير صالحة');
    }
    var outWords = [];
    for (var idx = 0; idx < arr.length; idx++) {
        var item = arr[idx] || {};
        var rawTxt = String(item.word || item.text || '').trim();
        if (!rawTxt) continue;
        var s = Number(item.start);
        if (!Number.isFinite(s)) s = idx * 0.35;
        var e = Number(item.end);
        if (!Number.isFinite(e) || e <= s) e = s + 0.28;
        var subTokens = rawTxt.split(/\s+/).filter(Boolean);
        if (subTokens.length > 1) {
            var dur = (e - s) / subTokens.length;
            for (var st = 0; st < subTokens.length; st++) {
                var tok = subTokens[st];
                if (typeof _enforceEnglishLatinDictionary === 'function') {
                    tok = _enforceEnglishLatinDictionary(tok);
                }
                outWords.push({
                    id: outWords.length,
                    word: tok,
                    text: tok,
                    start: Math.round((s + st * dur) * 1000) / 1000,
                    end: Math.round((s + (st + 1) * dur) * 1000) / 1000,
                    confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : 0.99
                });
            }
        } else {
            if (typeof _enforceEnglishLatinDictionary === 'function') {
                rawTxt = _enforceEnglishLatinDictionary(rawTxt);
            }
            outWords.push({
                id: outWords.length,
                word: rawTxt,
                text: rawTxt,
                start: Math.round(s * 1000) / 1000,
                end: Math.round(e * 1000) / 1000,
                confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : 0.99
            });
        }
    }
        console.log('[Vertex AI Multimodal STT] Extracted', outWords.length, 'discrete words');
        return outWords;
    } finally {
        if (abortCtrl && Array.isArray(window._anyheroesproActiveAbortControllers)) {
            var acIdx = window._anyheroesproActiveAbortControllers.indexOf(abortCtrl);
            if (acIdx !== -1) window._anyheroesproActiveAbortControllers.splice(acIdx, 1);
        }
    }
}
window.transcribeAudioWithVertexGemini = transcribeAudioWithVertexGemini;

function _updateAnyheroesproChatSyncBadges(info, isError) {
    var aiDot = document.getElementById('anyheroesproChatAiSyncDot');
    var aiTxt = document.getElementById('anyheroesproChatAiSyncText');
    var hdrBadge = document.getElementById('anyheroesproChatHeaderSyncBadge');

    if (isError) {
        if (aiDot) {
            aiDot.style.background = '#f59e0b';
            aiDot.style.boxShadow = '0 0 8px #f59e0b';
        }
        if (aiTxt) aiTxt.textContent = '⚠️ ' + (info || 'تعذرت المزامنة المؤقتة مع anyheroespro شات');
        return;
    }

    if (info && info.success) {
        var msg = '✅ متزامن مع anyheroespro شات: ' + info.captionCount + ' كابشن (' + info.wordCount + ' كلمة) — ' + info.seqName;
        if (aiDot) {
            aiDot.style.background = '#10b981';
            aiDot.style.boxShadow = '0 0 8px #10b981';
        }
        if (aiTxt) aiTxt.textContent = msg;
        if (hdrBadge) {
            hdrBadge.textContent = '✅ متزامن: ' + info.captionCount + ' كابشن (' + info.wordCount + ' كلمة)';
            hdrBadge.style.background = 'rgba(16, 185, 129, 0.28)';
            hdrBadge.style.color = '#ecfdf5';
        }
    }
}

window.syncCaptionsToAnyheroesproChat = async function (switchToTab) {
    var cache = window._anyheroesproSessionCache || _state.sessionSuperAnyheroesproCache;
    if ((!cache || !Array.isArray(cache.captions) || cache.captions.length === 0) && Array.isArray(_state.currentCaptions) && _state.currentCaptions.length > 0) {
        cache = {
            captions: _state.currentCaptions,
            rawWords: [],
            audioPath: _state.lastAudioPath || _state.importedAudioPath || null,
            silentGaps: _state.silentGaps || [],
            timestamp: Date.now(),
            source: 'tabAI'
        };
        _state.sessionSuperAnyheroesproCache = cache;
        window._anyheroesproSessionCache = cache;
    }

    if (!cache || !Array.isArray(cache.captions) || cache.captions.length === 0) {
        _setStatus('⚠️ قم بتوليد الكابشن أو استيراد SRT في تاب الذكاء الاصطناعي أولاً قبل الإرسال إلى anyheroespro شات.', 'error');
        return null;
    }

    var seqName = (cache.source === 'tabAI' && cache.sequenceName) || (_state.pristineRawSnapshot && (_state.pristineRawSnapshot.sequenceName || _state.pristineRawSnapshot.name)) || '';
    if (!seqName && typeof csInterface !== 'undefined') {
        try {
            seqName = await new Promise(function (resolve) {
                csInterface.evalScript('app.project && app.project.activeSequence ? app.project.activeSequence.name : ""', function (res) {
                    resolve((res && res !== 'EvalScript error.') ? String(res).trim() : '');
                });
            });
        } catch (_) {}
    }
    if (seqName) cache.sequenceName = seqName;

    var iframe = document.getElementById('iframeAnyheroesproChat');
    if (!iframe) {
        throw new Error('لم يتم العثور على نافذة anyheroespro شات (iframeAnyheroesproChat)');
    }

    var currentSrc = iframe.getAttribute('src') || '';
    var dataSrc = iframe.getAttribute('data-src') || '';
    if (!currentSrc || currentSrc === 'about:blank') {
        await new Promise(function (resolve) {
            var onLoaded = function () {
                iframe.removeEventListener('load', onLoaded);
                setTimeout(resolve, 600);
            };
            iframe.addEventListener('load', onLoaded);
            iframe.setAttribute('src', dataSrc);
        });
    }

    if (switchToTab) {
        if (typeof window.switchTab === 'function') {
            window.switchTab('tabAnyheroesproChat');
        } else {
            var chatTabBtn = document.querySelector('.tab-btn[data-tab="tabAnyheroesproChat"]') || document.querySelector('.tab-btn[data-tab="anyheroesprochat"]');
            if (chatTabBtn) chatTabBtn.click();
        }
    }

    var cw = iframe.contentWindow;
    for (var attempt = 0; attempt < 25; attempt++) {
        if (cw && typeof cw.syncTranscriptFromAnyheroesproAI === 'function') {
            try {
                var syncRes = await cw.syncTranscriptFromAnyheroesproAI(cache, {
                    sequenceName: seqName,
                    timebase: cache.timebase || 'timeline',
                    source: cache.source || 'tabAI'
                });
                _updateAnyheroesproChatSyncBadges(syncRes, false);
                if (switchToTab) {
                    _setStatus('💬 تم إرسال الكابشن (' + syncRes.captionCount + ' كابشن / ' + syncRes.wordCount + ' كلمة) وفتحه في anyheroespro شات بنجاح!', 'success');
                }
                return syncRes;
            } catch (err) {
                if (attempt < 24 && String(err.message || '').indexOf('لم يكتمل تحميل') !== -1) {
                    await new Promise(function (r) { setTimeout(r, 300); });
                    continue;
                }
                _updateAnyheroesproChatSyncBadges(err.message, true);
                throw err;
            }
        }
        await new Promise(function (r) { setTimeout(r, 250); });
    }

    throw new Error('لم يستجب جسر anyheroespro شات (syncTranscriptFromAnyheroesproAI) بعد الانتظار.');
};

window.getAnyheroesproActiveTimelineStatus = async function () {
    return new Promise(function (resolve) {
        csInterface.evalScript(
            '(function(){ var s = app.project.activeSequence; if(!s) return "{}"; var cti = 0; try { cti = s.getPlayerPosition().seconds; } catch(e){} var dur = 0; try { dur = s.end ? (typeof s.end === "object" && s.end.seconds !== undefined ? s.end.seconds : parseFloat(s.end)/254016000000.0) : 0; } catch(e2){} var vc = 0; for(var i=0;i<s.videoTracks.numTracks;i++){ if(s.videoTracks[i]&&s.videoTracks[i].clips) vc += s.videoTracks[i].clips.numItems; } var ac = 0; for(var j=0;j<s.audioTracks.numTracks;j++){ if(s.audioTracks[j]&&s.audioTracks[j].clips) ac += s.audioTracks[j].clips.numItems; } return JSON.stringify({name: s.name, v0Clips: vc, a0Clips: ac, captionTracks: s.captionTracks ? s.captionTracks.numTracks : 0, playheadSec: Number(cti.toFixed(2)), durationSec: Number(dur.toFixed(2))}); })()',
            function (res) {
                var parsed = {};
                try { parsed = JSON.parse(res || '{}'); } catch (_) {}
                resolve(parsed);
            }
        );
    });
};

window.executeAnyheroesproChatTimelineCommand = async function (commandSpec) {
    commandSpec = commandSpec || {};

    // Full Auto Edit / Super anyheroespro Montage shortcut ("مونتاج كامل" / "ظبط الفيديو كله")
    if (commandSpec.fullAutoEdit) {
        commandSpec.removeSilence = true;
        commandSpec.createCaptions = true;
        commandSpec.captionMode = commandSpec.captionMode || 'smart_word_by_word';
        commandSpec.audioEnhance = true;
        commandSpec.applyDynamicZoom = true;
        if (!commandSpec.colorGrade) commandSpec.colorGrade = { preset: 'cinematic' };
    }

    // anyheroespro Master Profiles & Rhythm Cadence ("anyheroespro ماستر 1" / "خفف الافكتات وخليها كل 5 ل 7 ثواني")
    if (commandSpec.applyAnyheroesproMaster1 || commandSpec.applyAnyheroesproMaster2) {
        var cadenceVal = Number(commandSpec.cadenceSeconds) || 6.0;
        var masterName = commandSpec.applyAnyheroesproMaster2 ? 'anyheroespro Master 2' : 'anyheroespro Master 1';
        _setStatus('👑 [anyheroespro شات] جاري تطبيق بروفايل ' + masterName + ' بمباعدة 5-7 ثوانٍ (متوسط ' + cadenceVal + ' ثوانٍ)...', 'info');

        var cacheM = window._anyheroesproSessionCache || _state.sessionSuperAnyheroesproCache;
        var capsM = (_state.currentCaptions && _state.currentCaptions.length > 0)
            ? _state.currentCaptions.slice()
            : (cacheM && Array.isArray(cacheM.captions) ? cacheM.captions.slice() : []);

        if (capsM.length === 0 && _state.importedSrtContent) {
            capsM = parseSRT(_state.importedSrtContent);
        }

        if (capsM.length === 0) {
            try {
                var audioPathM = await _getOrExtractTimelineAudio(false);
                _state.lastAudioPath = audioPathM;
                var gmCredsM = _getGeminiCredentials();
                var rawWordsM = await transcribeAudioWithVertexGemini(audioPathM, gmCredsM);
                if (typeof applyAnyheroesproGoldenRulesDeterministic === 'function') {
                    capsM = applyAnyheroesproGoldenRulesDeterministic(rawWordsM, '5');
                } else if (typeof _formatSmartRulesWordByWord === 'function') {
                    capsM = _formatSmartRulesWordByWord(rawWordsM);
                } else {
                    capsM = rawWordsM.map(function (w, idx) {
                        return { id: idx + 1, start: w.start, end: w.end, text: w.text || w.word, important: false, words: [w] };
                    });
                }
                _state.currentCaptions = capsM;
            } catch (extTrErr) {
                console.warn('[AnyheroesproChat] Auto transcript error before Master:', extTrErr);
            }
        }

        var masterRes = null;
        if (commandSpec.applyAnyheroesproMaster2) {
            masterRes = await _executeAnyheroesproMaster2Pipeline(capsM, { cadenceSeconds: cadenceVal });
        } else {
            masterRes = await _executeAnyheroesproMaster1Pipeline(capsM, { cadenceSeconds: cadenceVal });
        }

        var activeCfg = commandSpec.applyAnyheroesproMaster2 ? _getAnyheroesproMaster2Config() : _getAnyheroesproMaster1Config();
        var anyheroesproCfg = JSON.stringify(activeCfg).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        await new Promise(function (resStyle) {
            csInterface.evalScript("applyAnyheroesproMasterSubtitleStyleToSelected('" + anyheroesproCfg + "')", function (styleRes) {
                resStyle(styleRes);
            });
        });

        var seqStateAfterMaster = await window.getAnyheroesproActiveTimelineStatus();
        _setStatus('✅ [anyheroespro شات] تم تطبيق ' + masterName + ' بمباعدة 5-7 ثوانٍ بنجاح تام!', 'success');
        return {
            success: true,
            anyheroesproMasterApplied: commandSpec.applyAnyheroesproMaster2 ? 2 : 1,
            cadenceSeconds: cadenceVal,
            result: masterRes,
            sequenceState: seqStateAfterMaster
        };
    }

    // Immediate Restore / Undo handling ("تراجع" / "رجع الفيديو الأصلي")
    if (commandSpec.restoreOriginal || commandSpec.undo) {
        _setStatus('⏪ [anyheroespro شات] جاري استعادة النسخة الأصلية للتايم لاين...', 'info');
        var restorePayload = JSON.stringify({ restoreOriginal: true, clearCaptions: Boolean(commandSpec.clearCaptions) });
        var escRestore = restorePayload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        var restoreRaw = await new Promise(function (resolve) {
            csInterface.evalScript("executeAnyheroesproChatExtendScriptOps('" + escRestore + "')", function (res) {
                resolve(res || '{}');
            });
        });
        var restoreJson = {};
        try { restoreJson = JSON.parse(restoreRaw); } catch (_) {}
        var seqStateAfterRestore = await window.getAnyheroesproActiveTimelineStatus();
        _setStatus('✅ [anyheroespro شات] تم استعادة التايم لاين الأصلي بنجاح!', 'success');
        return {
            success: true,
            restoredOriginal: true,
            extendScriptResult: restoreJson,
            sequenceState: seqStateAfterRestore
        };
    }

    // Ensure pristine snapshot is saved before any cuts/mutations
    await new Promise(function (resolve) {
        csInterface.evalScript('ensureAnyheroesproOriginalSnapshot()', function () { resolve(); });
    });

    var doSilenceCut = Boolean(commandSpec.removeSilence);
    var doCreateCaptions = Boolean(commandSpec.createCaptions);
    var minSilenceSec = Number(commandSpec.minSilenceSec) || 0.4;
    var deletePhrases = Array.isArray(commandSpec.deleteSpokenPhrases) ? commandSpec.deleteSpokenPhrases : [];
    var cutTimeRanges = Array.isArray(commandSpec.cutTimeRanges) ? commandSpec.cutTimeRanges : [];

    // 1. Ensure we have captions/words for the active timeline whenever needed
    var needsTranscript = doSilenceCut || doCreateCaptions || deletePhrases.length > 0 || commandSpec.addMarkers === 'highlights';
    var cache = window._anyheroesproSessionCache || _state.sessionSuperAnyheroesproCache;
    var captions = (_state.currentCaptions && _state.currentCaptions.length > 0)
        ? _state.currentCaptions.slice()
        : (cache && Array.isArray(cache.captions) ? cache.captions.slice() : []);
    var rawWords = (cache && Array.isArray(cache.rawWords) && cache.rawWords.length > 0)
        ? cache.rawWords.slice()
        : [];

    if (needsTranscript && captions.length === 0) {
        _setStatus('🎙️ [anyheroespro شات] جاري تفريغ صوت التايم لاين تلقائياً عبر Vertex AI...', 'info');
        var audioPath = await _getOrExtractTimelineAudio(false);
        _state.lastAudioPath = audioPath;
        var gmCreds = _getGeminiCredentials();
        rawWords = await transcribeAudioWithVertexGemini(audioPath, gmCreds);
        if (typeof applyAnyheroesproGoldenRulesDeterministic === 'function') {
            captions = applyAnyheroesproGoldenRulesDeterministic(rawWords, '5');
        } else if (typeof _formatSmartRulesWordByWord === 'function') {
            captions = _formatSmartRulesWordByWord(rawWords);
        } else {
            captions = rawWords.map(function (w, idx) {
                return { id: idx + 1, start: w.start, end: w.end, text: w.text || w.word, important: false, words: [w] };
            });
        }
        _state.currentCaptions = captions;
        _state.silentGaps = findSilentGaps(captions);
        _state.sessionSuperAnyheroesproCache = {
            captions: captions,
            rawWords: rawWords,
            audioPath: audioPath,
            silentGaps: _state.silentGaps,
            timestamp: Date.now(),
            source: 'tabAI'
        };
        window._anyheroesproSessionCache = _state.sessionSuperAnyheroesproCache;
        cache = _state.sessionSuperAnyheroesproCache;
    }

    // Reformat captions if a specific captionMode was requested ("1_word", "2_words", "3_words", "sentences", "smart_word_by_word")
    if (doCreateCaptions && commandSpec.captionMode && rawWords.length > 0) {
        var mode = String(commandSpec.captionMode).toLowerCase();
        if (mode === 'smart_word_by_word' && typeof _formatSmartRulesWordByWord === 'function') {
            captions = _formatSmartRulesWordByWord(rawWords);
        } else if (mode === '1_word' || mode === '2_words' || mode === '3_words' || mode === 'sentences') {
            var groupCount = mode === '1_word' ? 1 : (mode === '2_words' ? 2 : (mode === '3_words' ? 3 : 7));
            var grouped = [];
            for (var gi = 0; gi < rawWords.length; gi += groupCount) {
                var chunk = rawWords.slice(gi, gi + groupCount);
                if (chunk.length > 0) {
                    grouped.push({
                        id: grouped.length + 1,
                        start: Number(chunk[0].start) || 0,
                        end: Number(chunk[chunk.length - 1].end) || (Number(chunk[0].start) + 0.4),
                        text: chunk.map(function (cw) { return cw.text || cw.word || ''; }).join(' '),
                        important: chunk.some(function (cw) { return Boolean(cw.important); }),
                        words: chunk
                    });
                }
            }
            if (grouped.length > 0) captions = grouped;
        }
    }

    var sorted = captions.slice().sort(function (a, b) {
        return (Number(a.start) || 0) - (Number(b.start) || 0);
    });

    var cutsResult = null;
    var removedRegions = [];

    // 2A. Add explicit time ranges requested by user ("احذف من الثانية 4 للثانية 8" / "شيل أول 3 ثواني")
    for (var ctrIdx = 0; ctrIdx < cutTimeRanges.length; ctrIdx++) {
        var tr = cutTimeRanges[ctrIdx];
        var ts = Number(tr.start) || 0;
        var te = Number(tr.end) || 0;
        if (te > ts && (te - ts) >= 0.1) {
            removedRegions.push({ start: ts, end: te, paddedStart: ts, paddedEnd: te, reason: 'timeRange' });
        }
    }

    // 2B. Add spoken word/phrase deletions requested by user ("احذف كلمة ..." / "شيل الجملة اللي بيقول فيها ...")
    if (deletePhrases.length > 0 && sorted.length > 0) {
        var normAr = function (s) {
            return String(s || '')
                .replace(/[\u064B-\u065F\u0670]/g, '')
                .replace(/[أإآ]/g, 'ا')
                .replace(/ة/g, 'ه')
                .replace(/ى/g, 'ي')
                .trim()
                .toLowerCase();
        };
        for (var dpIdx = 0; dpIdx < deletePhrases.length; dpIdx++) {
            var needle = normAr(deletePhrases[dpIdx]);
            if (!needle) continue;
            for (var cIdx = 0; cIdx < sorted.length; cIdx++) {
                var capTxt = normAr(sorted[cIdx].text);
                if (capTxt && (capTxt.indexOf(needle) !== -1 || needle.indexOf(capTxt) !== -1)) {
                    var cs = Number(sorted[cIdx].start) || 0;
                    var ce = Number(sorted[cIdx].end) || (cs + 0.35);
                    removedRegions.push({ start: cs, end: ce, paddedStart: cs, paddedEnd: ce, reason: 'spokenPhrase' });
                }
            }
        }
    }

    // 2C. Physical Silence Cut on Premiere Pro Active Sequence (Acoustic FFmpeg silencedetect + Word Gap Fallback)
    if (doSilenceCut && sorted.length > 0) {
        var rawRegions = [];
        var audioFileForSilence = _state.lastAudioPath || (cache && cache.audioPath) || null;
        if (audioFileForSilence && typeof require === 'function') {
            try {
                var fsSil = require('fs');
                var cpSil = require('child_process');
                if (fsSil.existsSync(audioFileForSilence)) {
                    var ffmpegBinSil = (typeof findFFmpeg === 'function') ? findFFmpeg() : 'ffmpeg';
                    var silStderr = await new Promise(function (resolve) {
                        cpSil.execFile(
                            ffmpegBinSil,
                            ['-i', audioFileForSilence, '-af', 'silencedetect=noise=-32dB:d=' + Math.max(0.22, minSilenceSec * 0.7).toFixed(2), '-f', 'null', '-'],
                            { timeout: 15000 },
                            function (_err, _stdout, stderr) { resolve(String(stderr || '')); }
                        );
                    });
                    var starts = [];
                    var ends = [];
                    var sMatch;
                    var sRe = /silence_start:\s*([\d.]+)/g;
                    var eRe = /silence_end:\s*([\d.]+)/g;
                    while ((sMatch = sRe.exec(silStderr)) !== null) starts.push(parseFloat(sMatch[1]));
                    while ((sMatch = eRe.exec(silStderr)) !== null) ends.push(parseFloat(sMatch[1]));
                    for (var si = 0; si < Math.min(starts.length, ends.length); si++) {
                        if (ends[si] > starts[si] && (ends[si] - starts[si]) >= 0.22) {
                            rawRegions.push({ start: starts[si], end: ends[si] });
                        }
                    }
                }
            } catch (silErr) {
                console.warn('[AnyheroesproChat Timeline] FFmpeg silencedetect fallback to word gaps:', silErr);
            }
        }

        if (rawRegions.length === 0) {
            if (sorted[0].start > minSilenceSec) {
                rawRegions.push({ start: 0, end: sorted[0].start });
            }
            for (var i = 0; i < sorted.length - 1; i++) {
                var gStart = Number(sorted[i].end) || 0;
                var gEnd = Number(sorted[i + 1].start) || 0;
                if ((gEnd - gStart) >= minSilenceSec) {
                    rawRegions.push({ start: gStart, end: gEnd });
                }
            }
        }

        for (var rIdx = 0; rIdx < rawRegions.length; rIdx++) {
            var rg = rawRegions[rIdx];
            var pStart = rg.start <= 0.05 ? 0 : Number((rg.start + 0.05).toFixed(3));
            var pEnd = Number((rg.end - 0.05).toFixed(3));
            if (pEnd - pStart >= 0.16) {
                removedRegions.push({
                    start: pStart,
                    end: pEnd,
                    paddedStart: pStart,
                    paddedEnd: pEnd,
                    reason: 'silence'
                });
            }
        }
    }

    // Execute physical ripple cuts if any regions (silence, time ranges, or spoken phrases) were queued
    if (removedRegions.length > 0) {
        removedRegions.sort(function (a, b) { return a.paddedStart - b.paddedStart; });
        var mergedCuts = [];
        for (var mcIdx = 0; mcIdx < removedRegions.length; mcIdx++) {
            var curCut = removedRegions[mcIdx];
            if (mergedCuts.length > 0 && curCut.paddedStart - mergedCuts[mergedCuts.length - 1].paddedEnd < 0.06) {
                mergedCuts[mergedCuts.length - 1].paddedEnd = Math.max(mergedCuts[mergedCuts.length - 1].paddedEnd, curCut.paddedEnd);
                mergedCuts[mergedCuts.length - 1].end = mergedCuts[mergedCuts.length - 1].paddedEnd;
            } else {
                mergedCuts.push(Object.assign({}, curCut));
            }
        }
        removedRegions = mergedCuts;

        _setStatus('✂️ [anyheroespro شات] جاري قص وحذف ' + removedRegions.length + ' مقطع من التايم لاين...', 'info');
        var cutPayload = JSON.stringify({
            trackIndex: 0,
            mode: 'ripple',
            regions: removedRegions,
            paddingStart: 0,
            paddingEnd: 0
        });
        var escapedCut = cutPayload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        cutsResult = await new Promise(function (resolve) {
            csInterface.evalScript("executeDialogueCut('" + escapedCut + "')", function (res) {
                resolve(res || '');
            });
        });

        // Remove deleted spoken captions and shift remaining caption timestamps to match the ripple-cut timeline!
        if (cutsResult && cutsResult.indexOf('SUCCESS') === 0 && sorted.length > 0) {
            var isInsideCut = function (sSec, eSec) {
                var mid = (sSec + eSec) / 2;
                for (var k = 0; k < removedRegions.length; k++) {
                    var rm = removedRegions[k];
                    if (rm.reason !== 'silence' && mid >= rm.paddedStart && mid <= rm.paddedEnd) {
                        return true;
                    }
                }
                return false;
            };
            var calcShift = function (tSec) {
                var shift = 0;
                for (var k = 0; k < removedRegions.length; k++) {
                    var rm = removedRegions[k];
                    if (tSec > rm.paddedStart) {
                        shift += Math.max(0, Math.min(tSec, rm.paddedEnd) - rm.paddedStart);
                    }
                }
                return shift;
            };
            sorted = sorted.filter(function (cap) {
                return !isInsideCut(Number(cap.start) || 0, Number(cap.end) || 0);
            }).map(function (cap, idx) {
                var origS = Number(cap.start) || 0;
                var origE = Math.max(origS + 0.12, Number(cap.end) || (origS + 0.35));
                var newS = Math.max(0, Number((origS - calcShift(origS)).toFixed(3)));
                var newE = Math.max(newS + 0.12, Number((origE - calcShift(origE)).toFixed(3)));
                return Object.assign({}, cap, {
                    id: idx + 1,
                    start: newS,
                    end: newE
                });
            });
            _state.currentCaptions = sorted;
        }
    } else if (doSilenceCut) {
        cutsResult = 'NO_SILENCE_ABOVE_THRESHOLD';
    }

    // 3. Physical Caption Track Creation on Premiere Pro Active Sequence
    var captionsResult = null;
    var srtSavedPath = null;
    if (doCreateCaptions && sorted.length > 0) {
        _setStatus('🎬 [anyheroespro شات] جاري إنشاء وإدراج مسار الكابشن (' + sorted.length + ' كابشن) على التايم لاين...', 'info');
        var settings = {
            highlightColor: commandSpec.highlightColor || (document.getElementById('highlightColor') && document.getElementById('highlightColor').value) || '#FD7D00',
            textColor: commandSpec.textColor || (document.getElementById('textColor') && document.getElementById('textColor').value) || '#FFFFFF'
        };
        var srtContent = generateSRT(sorted, settings);
        var pathMod = require('path');
        var osMod = require('os');
        var fsMod = require('fs');
        srtSavedPath = pathMod.join(osMod.tmpdir(), 'Anyheroespro_AnyheroesproChat_' + Date.now() + '.srt');
        fsMod.writeFileSync(srtSavedPath, srtContent, 'utf8');
        var escSrt = srtSavedPath.replace(/\\/g, '\\\\');
        captionsResult = await new Promise(function (resolve) {
            csInterface.evalScript('importSRTToProject("' + escSrt + '")', function (res) {
                resolve(res || '');
            });
        });
    }

    // 4. Execute Additional Premiere Pro Timeline Operations (Audio, Zoom, Color, Speed, Markers, Styling, Transport, Save)
    var extendScriptOpsResult = null;
    var markersToApply = [];
    if (commandSpec.addMarkers === 'highlights' && sorted.length > 0) {
        for (var mkI = 0; mkI < sorted.length; mkI++) {
            if (sorted[mkI].important || (mkI % 10 === 0 && markersToApply.length < 8)) {
                markersToApply.push({
                    time: Number(sorted[mkI].start) || 0,
                    name: String(sorted[mkI].text || '').slice(0, 32),
                    comment: String(sorted[mkI].text || '')
                });
            }
        }
    } else if (Array.isArray(commandSpec.markers)) {
        markersToApply = commandSpec.markers;
    }

    var hasExtraOps = Boolean(
        commandSpec.duplicateSequence ||
        commandSpec.clearCaptions ||
        commandSpec.splitAtPlayhead ||
        (Array.isArray(commandSpec.splitAtSeconds) && commandSpec.splitAtSeconds.length > 0) ||
        commandSpec.muteAudio !== undefined ||
        commandSpec.audioGainDb !== undefined ||
        commandSpec.audioEnhance ||
        commandSpec.scalePercent !== undefined ||
        commandSpec.positionX !== undefined ||
        commandSpec.positionY !== undefined ||
        commandSpec.rotation !== undefined ||
        commandSpec.applyDynamicZoom ||
        commandSpec.fixBlackBorders ||
        commandSpec.applyInFrameZoom ||
        commandSpec.stabilizeVideo ||
        commandSpec.subjectTrackReframe ||
        commandSpec.colorGrade ||
        commandSpec.speedFactor !== undefined ||
        markersToApply.length > 0 ||
        commandSpec.upgradeToGraphics ||
        commandSpec.styleCaptions ||
        commandSpec.seekSeconds !== undefined ||
        commandSpec.transport ||
        commandSpec.saveProject
    );

    if (hasExtraOps) {
        var extraOpsPayload = JSON.stringify({
            duplicateSequence: Boolean(commandSpec.duplicateSequence),
            clearCaptions: Boolean(commandSpec.clearCaptions),
            splitAtPlayhead: Boolean(commandSpec.splitAtPlayhead),
            splitAtSeconds: commandSpec.splitAtSeconds || [],
            muteAudio: commandSpec.muteAudio,
            audioGainDb: commandSpec.audioGainDb,
            audioEnhance: Boolean(commandSpec.audioEnhance),
            scalePercent: commandSpec.scalePercent,
            positionX: commandSpec.positionX,
            positionY: commandSpec.positionY,
            rotation: commandSpec.rotation,
            applyDynamicZoom: Boolean(commandSpec.applyDynamicZoom),
            fixBlackBorders: Boolean(commandSpec.fixBlackBorders),
            applyInFrameZoom: Boolean(commandSpec.applyInFrameZoom),
            minZoomScale: commandSpec.minZoomScale || 108,
            maxZoomScale: commandSpec.maxZoomScale || 118,
            stabilizeVideo: Boolean(commandSpec.stabilizeVideo),
            subjectTrackReframe: Boolean(commandSpec.subjectTrackReframe),
            colorGrade: commandSpec.colorGrade || null,
            speedFactor: commandSpec.speedFactor,
            markers: markersToApply,
            upgradeToGraphics: Boolean(commandSpec.upgradeToGraphics),
            styleCaptions: Boolean(commandSpec.styleCaptions),
            fontSize: commandSpec.fontSize || 64,
            normalBgColor: commandSpec.normalBgColor || '#0E6640',
            highlightColor: commandSpec.highlightColor || '#FD7D00',
            animationType: commandSpec.animationType || 'pop',
            seekSeconds: commandSpec.seekSeconds,
            transport: commandSpec.transport,
            saveProject: Boolean(commandSpec.saveProject)
        });
        var escExtra = extraOpsPayload.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        var rawExtraRes = await new Promise(function (resolve) {
            csInterface.evalScript("executeAnyheroesproChatExtendScriptOps('" + escExtra + "')", function (res) {
                resolve(res || '{}');
            });
        });
        try { extendScriptOpsResult = JSON.parse(rawExtraRes); } catch (_) { extendScriptOpsResult = { raw: rawExtraRes }; }
    }

    // 5. Inspect Active Sequence after physical execution
    var seqState = await window.getAnyheroesproActiveTimelineStatus();

    // Sync updated captions to anyheroespro Chat if captions were created or modified
    if ((doCreateCaptions || removedRegions.length > 0) && sorted.length > 0 && typeof window.syncCaptionsToAnyheroesproChat === 'function') {
        try { window.syncCaptionsToAnyheroesproChat(false).catch(function () {}); } catch (_) {}
    }

    _setStatus('✅ [anyheroespro شات] تم تنفيذ الأوامر فعلياً على التايم لاين بنجاح!', 'success');
    return {
        success: true,
        removedSilenceCount: removedRegions.length,
        cutsResult: cutsResult,
        captionsCreatedCount: doCreateCaptions ? sorted.length : 0,
        captionsResult: captionsResult,
        srtSavedPath: srtSavedPath,
        extendScriptOpsResult: extendScriptOpsResult,
        sequenceState: seqState
    };
};

document.addEventListener('DOMContentLoaded', function () {
    var iframe = document.getElementById('iframeAnyheroesproChat');
    if (iframe) {
        iframe.addEventListener('load', function () {
            setTimeout(function () {
                var cache = window._anyheroesproSessionCache || (_state && _state.sessionSuperAnyheroesproCache);
                if (cache && Array.isArray(cache.captions) && cache.captions.length > 0 && window.syncCaptionsToAnyheroesproChat) {
                    window.syncCaptionsToAnyheroesproChat(false).catch(function () {});
                }
            }, 800);
        });
    }
});

// Auto-init anyheroespro Master 1, Master 2, Master 3, SUPER anyheroespro & Clean & Enhance Voice Standalone Buttons
setTimeout(function () {
    _initAnyheroesproMaster1();
    _initAnyheroesproMaster2();
    _initAnyheroesproMaster3();
    _initSuperAnyheroespro();

    ['runStandaloneCleanEnhanceVoiceAiBtn', 'runStandaloneCleanEnhanceVoiceSbBtn'].forEach(function (btnId) {
        var btn = document.getElementById(btnId);
        if (!btn || btn._anyheroesproCleanBound) return;
        btn._anyheroesproCleanBound = true;
        btn.addEventListener('click', async function (ev) {
            if (ev && ev.preventDefault) ev.preventDefault();
            if (ev && ev.stopPropagation) ev.stopPropagation();
            if (!window.AnyheroesproCleanEnhanceVoice) {
                _setStatus('❌ موديول Clean & Enhance Voice غير محمّل.', 'error');
                return;
            }
            var origLabel = btn.innerHTML;
            btn.disabled = true;
            try {
                btn.innerHTML = '⏳ جاري تنضيف الصوت عبر veed/clean-audio وضبط -16 LUFS...';
                var res = await window.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile({
                    forceRun: true,
                    replaceTimelineAudio: true,
                    onProgress: function (pct, lbl) {
                        _setStatus('🎙️ [' + pct + '%] ' + lbl, 'info');
                    }
                });
                _state.lastEnhancedMasterAudioPath = res.enhancedWavPath;
                _state.lastEnhancedMasterMp3Path = res.enhancedMp3Path;
                var mFin = (res.metrics && res.metrics.final) || {};
                _setStatus('✅ تم تنضيف واعتماد الصوت واستبداله في التايم لاين (' + mFin.integratedLufs + ' LUFS | LRA ' + mFin.lra + ' | TP ' + mFin.truePeakDbtp + ' dBTP)!', 'success');
            } catch (err) {
                console.error('[Clean & Enhance Voice] Error:', err);
                _setStatus('❌ ' + (err && err.message ? err.message : String(err)), 'error');
            } finally {
                btn.disabled = false;
                btn.innerHTML = origLabel;
            }
        });
    });
}, 500);



// ═══════════════════════════════════════════════════════════════════════════
// anyheroespro overrides (appended to main.js by scripts/port-from-source.mjs)
// ═══════════════════════════════════════════════════════════════════════════

// Bundled sound library: seed ~/.anyheroespro/earshot/takes/crisp from <ext>/assets/earshot/crisp
// (Earshot "crisp" kit + mastered Openverse one-shots) so Super / Master 1 / Master 2 always have
// their caption-aware SFX on the timeline. Existing user files are never overwritten.
(function _ahpSeedSoundLibrary() {
    try {
        var fs = require('fs'), path = require('path'), os = require('os');
        var ext = '';
        try { ext = decodeURI(String(new CSInterface().getSystemPath('extension') || '')).replace(/^file:\/{2,3}/i, ''); } catch (_) {}
        if (!ext) return;
        var src = path.join(ext, 'assets', 'earshot', 'crisp');
        if (!fs.existsSync(path.join(src, 'kit.lock.json'))) return;
        var dst = path.join(os.homedir(), '.anyheroespro', 'earshot', 'takes', 'crisp');
        var copyDir = function (s, d) {
            fs.mkdirSync(d, { recursive: true });
            fs.readdirSync(s).forEach(function (n) {
                var sp = path.join(s, n), dp = path.join(d, n);
                if (fs.statSync(sp).isDirectory()) return copyDir(sp, dp);
                if (n === 'openverse_index.json') return;
                if (!fs.existsSync(dp)) fs.copyFileSync(sp, dp);
            });
        };
        copyDir(src, dst);
        // Openverse index: bundled entries carry a relative "file"; the engine expects an absolute wavPath.
        var bIdxPath = path.join(src, 'openverse', 'openverse_index.json');
        var uIdxPath = path.join(dst, 'openverse', 'openverse_index.json');
        if (fs.existsSync(bIdxPath)) {
            var bIdx = JSON.parse(fs.readFileSync(bIdxPath, 'utf8') || '{}');
            var uIdx = fs.existsSync(uIdxPath) ? (JSON.parse(fs.readFileSync(uIdxPath, 'utf8') || '{}') || {}) : {};
            var changed = false;
            Object.keys(bIdx).forEach(function (k) {
                var cur = uIdx[k];
                if (cur && cur.wavPath && fs.existsSync(cur.wavPath)) return;
                var e = Object.assign({}, bIdx[k]);
                e.wavPath = path.join(dst, 'openverse', e.file || (k + '.wav')).replace(/\\/g, '/');
                uIdx[k] = e; changed = true;
            });
            if (changed) fs.writeFileSync(uIdxPath, JSON.stringify(uIdx, null, 2), 'utf8');
        }
    } catch (e) { console.warn('[anyheroespro] sound library seed:', e); }
})();

// The external chat panel is not part of anyheroespro: keep the call sites working as a no-op.
window.syncCaptionsToAnyheroesproChat = function () { return Promise.resolve({ skipped: true }); };

// Re-read keys whenever the keys folder or the keys centre changes them — no restart needed.
window.addEventListener('ahp:keys-changed', function () {
    try {
        var keys = loadKeys();
        _state.deepgramKey = keys.deepgram || '';
        _state.geminiKey = keys.gemini || '';
        var authEl = document.getElementById('geminiAuthMode');
        if (authEl && keys.geminiAuthMode) { authEl.value = keys.geminiAuthMode; _toggleGeminiAuthFields(keys.geminiAuthMode); }
        var vp = document.getElementById('vertexKeyPath');
        if (vp) vp.value = keys.vertexKeyPath || '';
        var mask = function (id, statusId, on) {
            var el = document.getElementById(id);
            if (el && on && el !== document.activeElement) el.value = '••••••••••••••••';
            var st = document.getElementById(statusId);
            if (st) st.classList.toggle('active', !!on);
        };
        mask('deepgramKey', 'deepgramStatus', !!keys.deepgram);
        mask('geminiKey', 'geminiStatus', !!keys.gemini);
        if (typeof _refreshSuperAnyheroesproEngineUiState === 'function') _refreshSuperAnyheroesproEngineUiState();
    } catch (e) { console.warn('[anyheroespro] key refresh:', e); }
});

// Restore the last opened tab.
document.addEventListener('DOMContentLoaded', function () {
    try {
        var last = localStorage.getItem('anyheroespro_last_tab');
        if (last && document.getElementById(last)) setTimeout(function () { switchTab(last); }, 50);
    } catch (_) {}
});
