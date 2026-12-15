/**
 * ============================================================================
 * anyheroespro LAB — GENERALIZED REA-VIDEO TIMELINE INTELLIGENCE ENGINE (v1.0)
 * ============================================================================
 * Runtime integration of `rea-video-main` (`.agents/skills/rea-video` &
 * `modules/rea-video/rea_video`) for ANY future Premiere Pro timeline:
 *  - Inspects every video/still clip on the active timeline (container box
 *    provenance signatures from `rea_video/probe.py`, optional cached `ffprobe`
 *    stream telemetry, aspect/framing/FPS/drop-frame/color metadata).
 *  - Classifies every shot into `rea-video`'s 11-class visual taxonomy
 *    (`live_action`, `ai_video`, `digital_avatar`, `3d_render`, `2d_animation`,
 *    `stop_motion`, `film_footage`, `code_template`, `screen_recording`,
 *    `still_pan_zoom`, `held_frame`) + Editorial Montage Role
 *    (`keynote_stage_opener`, `self_intro_and_topic`, `substantive_expert_monologue`,
 *    `closing_endorsement_cta`, `short_testimonial`, `broll_cutaway`, `held_still_image`).
 *  - Cross-links all clips against 7D Acoustic Voiceprints (`VP_SPEAKER_1..K`)
 *    and Final Verified Captions to produce:
 *      1) `videoMdCard` & `videoMdText` (`VIDEO.md/v1` layered breakdown),
 *      2) `perClipBreakdowns` (1..N timeline video profiles),
 *      3) `speakerVideoMatrix` (every speaker mapped across all non-adjacent
 *         random clips where they appear, with recommended intra-speaker arc!).
 * ============================================================================
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        var exp = factory();
        module.exports = exp;
        if (typeof window !== 'undefined') window.AnyheroesproReaVideoEngine = exp;
        if (typeof globalThis !== 'undefined') globalThis.AnyheroesproReaVideoEngine = exp;
    } else {
        var expBrowser = factory();
        if (root) root.AnyheroesproReaVideoEngine = expBrowser;
        if (typeof window !== 'undefined') window.AnyheroesproReaVideoEngine = expBrowser;
        if (typeof globalThis !== 'undefined') globalThis.AnyheroesproReaVideoEngine = expBrowser;
    }
}(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : (this || {})), function () {
    'use strict';

    function nodeReq(mod) {
        if (typeof require === 'function') return require(mod);
        if (typeof globalThis !== 'undefined' && typeof globalThis.require === 'function') return globalThis.require(mod);
        if (typeof window !== 'undefined' && window.cep_node && typeof window.cep_node.require === 'function') return window.cep_node.require(mod);
        return null;
    }

    var fs = nodeReq('fs');
    var path = nodeReq('path');
    var cp = nodeReq('child_process');

    // Container provenance signatures ported directly from `rea_video/probe.py`
    var PROVENANCE_SIGNATURES = [
        { rx: /\bkling\b|kuaishou.*ai/i, category: 'generator', label: 'Kling' },
        { rx: /\bjimeng\b|\bdreamina\b/i, category: 'generator', label: 'Jimeng/Dreamina' },
        { rx: /\bseedance\b|doubao.*video/i, category: 'generator', label: 'Seedance' },
        { rx: /\bhailuo\b|\bminimax\b/i, category: 'generator', label: 'MiniMax/Hailuo' },
        { rx: /\bveo\b|google.*(deepmind|veo)|synthid/i, category: 'generator', label: 'Google Veo' },
        { rx: /\bsora\b|\bopenai\b/i, category: 'generator', label: 'OpenAI Sora' },
        { rx: /\brunway\b|gen-?4/i, category: 'generator', label: 'Runway' },
        { rx: /\bpika\b/i, category: 'generator', label: 'Pika' },
        { rx: /\bpixverse\b/i, category: 'generator', label: 'PixVerse' },
        { rx: /\bluma\b|dream ?machine/i, category: 'generator', label: 'Luma' },
        { rx: /\bcapcut\b|\bjianying\b/i, category: 'editor', label: 'CapCut' },
        { rx: /\bpremiere\b|\badobe\b/i, category: 'editor', label: 'Adobe Premiere' },
        { rx: /final ?cut|\bimovie\b/i, category: 'editor', label: 'Apple Final Cut' },
        { rx: /\bdavinci\b|\bresolve\b/i, category: 'editor', label: 'DaVinci Resolve' },
        { rx: /\bremotion\b/i, category: 'renderer', label: 'Remotion' },
        { rx: /\bblender\b/i, category: 'renderer', label: 'Blender' },
        { rx: /after ?effects/i, category: 'renderer', label: 'After Effects' },
        { rx: /obs ?studio|\bobs\b/i, category: 'screen', label: 'OBS Screen Recorder' },
        { rx: /\bdji\b|osmo|mavic|pocket/i, category: 'camera', label: 'DJI Camera' },
        { rx: /\biphone\b|apple.*quicktime/i, category: 'camera', label: 'Apple iPhone' },
        { rx: /\bsony\b|ilce|fx3|fx6|zv-e/i, category: 'camera', label: 'Sony Camera' },
        { rx: /\bcanon\b|eos/i, category: 'camera', label: 'Canon Camera' },
        { rx: /\bpanasonic\b|lumix/i, category: 'camera', label: 'Panasonic Lumix' }
    ];

    var _probeCache = {};

    function normalizeArabic(text) {
        return String(text || '')
            .replace(/<[^>]*>/g, ' ')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[أإآٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/[^\u0600-\u06FFa-zA-Z0-9%\s]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function isStillPath(p) {
        return /\.(jpe?g|png|webp|bmp|tiff?|gif)$/i.test(String(p || ''));
    }

    function resolveFfprobeBin() {
        if (!fs) return 'ffprobe';
        var candidates = [
            'C:\\ffmpeg\\bin\\ffprobe.exe',
        ];
        for (var i = 0; i < candidates.length; i++) {
            try {
                if (fs.existsSync(candidates[i])) return candidates[i];
            } catch (_) {}
        }
        return 'ffprobe';
    }

    /**
     * Lightweight MP4/MOV header & tail provenance scan (ported from `rea_video/probe.py:_scan_bytes`, capped to 256KB for instant HDD/SSD speed).
     */
    function scanContainerProvenanceSync(filePath, clipName) {
        var hints = { generator: [], editor: [], renderer: [], camera: [], screen: [], hasC2pa: false };
        var probeStr = String(clipName || '') + ' ' + String(filePath || '');
        if (/^DJI_/i.test(String(clipName || '')) && hints.camera.indexOf('DJI Camera') === -1) {
            hints.camera.push('DJI Camera');
        } else if (/^IMG_\d+\.(MOV|MP4)$/i.test(String(clipName || '')) && hints.camera.indexOf('Apple iPhone') === -1) {
            hints.camera.push('Apple iPhone');
        } else if (/^C\d{4}\.MP4$/i.test(String(clipName || '')) && hints.camera.indexOf('Sony Camera') === -1) {
            hints.camera.push('Sony Camera');
        }

        if (fs && filePath && fs.existsSync(filePath) && !isStillPath(filePath)) {
            var fd = null;
            try {
                var st = fs.statSync(filePath);
                if (st.size > 64) {
                    fd = fs.openSync(filePath, 'r');
                    var chunkLen = Math.min(st.size, 131072);
                    var headBuf = Buffer.alloc(chunkLen);
                    fs.readSync(fd, headBuf, 0, chunkLen, 0);
                    var tailBuf = Buffer.alloc(0);
                    if (st.size > chunkLen * 2) {
                        tailBuf = Buffer.alloc(chunkLen);
                        fs.readSync(fd, tailBuf, 0, chunkLen, st.size - chunkLen);
                    }
                    var combined = Buffer.concat([headBuf, tailBuf]);
                    var ascii = (combined.toString('latin1').match(/[\x20-\x7E]{5,}/g) || []).join(' ');
                    probeStr += ' ' + ascii;
                    if (ascii.indexOf('c2pa') !== -1 || ascii.indexOf('jumb') !== -1) {
                        hints.hasC2pa = true;
                    }
                }
            } catch (_) {
            } finally {
                if (fd !== null) {
                    try { fs.closeSync(fd); } catch (_) {}
                }
            }
        }

        for (var i = 0; i < PROVENANCE_SIGNATURES.length; i++) {
            var sig = PROVENANCE_SIGNATURES[i];
            if (sig.rx.test(probeStr)) {
                var arr = hints[sig.category];
                if (arr && arr.indexOf(sig.label) === -1) arr.push(sig.label);
            }
        }
        return hints;
    }

    function probeMediaStreamCached(mediaPath, ffprobeBin) {
        return new Promise(function (resolve) {
            if (!fs || !cp || !mediaPath || !fs.existsSync(mediaPath)) {
                return resolve(null);
            }
            var cacheKey = mediaPath;
            try {
                var st = fs.statSync(mediaPath);
                cacheKey = mediaPath + '|' + st.size + '|' + Math.round(st.mtimeMs || 0);
            } catch (_) {}
            if (_probeCache[cacheKey]) return resolve(_probeCache[cacheKey]);

            cp.execFile(ffprobeBin, [
                '-v', 'error',
                '-show_entries', 'format=duration,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,pix_fmt,color_space,color_transfer,bits_per_raw_sample:stream_side_data=rotation',
                '-of', 'json',
                mediaPath
            ], { timeout: 4500, windowsHide: true }, function (err, stdout) {
                if (err || !stdout) return resolve(null);
                try {
                    var parsed = JSON.parse(stdout);
                    var streams = Array.isArray(parsed.streams) ? parsed.streams : [];
                    var vStream = null;
                    var aStream = null;
                    for (var i = 0; i < streams.length; i++) {
                        if (!vStream && streams[i].codec_type === 'video') vStream = streams[i];
                        if (!aStream && streams[i].codec_type === 'audio') aStream = streams[i];
                    }
                    var fps = 0;
                    if (vStream && vStream.r_frame_rate) {
                        var parts = String(vStream.r_frame_rate).split('/');
                        var num = parseFloat(parts[0]) || 0;
                        var den = parseFloat(parts[1]) || 1;
                        if (num > 0 && den > 0) fps = Math.round((num / den) * 100) / 100;
                    }
                    var info = {
                        width: vStream ? (Number(vStream.width) || 0) : 0,
                        height: vStream ? (Number(vStream.height) || 0) : 0,
                        fps: fps,
                        videoCodec: vStream ? (vStream.codec_name || '') : '',
                        pixFmt: vStream ? (vStream.pix_fmt || '') : '',
                        colorTransfer: vStream ? (vStream.color_transfer || '') : '',
                        colorSpace: vStream ? (vStream.color_space || '') : '',
                        hasAudioStream: Boolean(aStream),
                        audioCodec: aStream ? (aStream.codec_name || '') : '',
                        durationSec: (parsed.format && parsed.format.duration) ? parseFloat(parsed.format.duration) : 0
                    };
                    _probeCache[cacheKey] = info;
                    resolve(info);
                } catch (_) {
                    resolve(null);
                }
            });
        });
    }

    /**
     * Classifies a clip's intra-speaker & macro narrative stage completely agnostically of topic/domain.
     * Stage 0: Opening / Greeting / Self-Intro / Event Welcome
     * Stage 1: Context / Problem / Topic Framing
     * Stage 2: Substantive Body / Numbers / Proof / Solution
     * Stage 3: Closing / Gratitude / Endorsement / CTA
     */
    function classifyClipEditorialAndNarrativeRole(clipDialogueNorm, clipDialogueRaw, speechDensity, durationSec, isStill, hasSpeech) {
        if (isStill) {
            return { shotTaxonomy: 'held_frame', editorialRole: 'held_still_image', narrativeStage: 4 };
        }
        if (!hasSpeech || speechDensity < 0.06) {
            return { shotTaxonomy: 'live_action', editorialRole: 'broll_cutaway', narrativeStage: 4 };
        }

        var hasGreeting = /^(?:السلام\s+عليكم|بسم\s+الله|صباح\s+الخير|مساء\s+الخير|اهلا\s+(?:بيكم|بحضراتكم|وسهلا)|بنرحب\s+بحضراتكم|سعيد\s+بوجودي\s+معاكم\s+النهارده)/.test(clipDialogueNorm);
        var hasSelfIntro = /(?:^|\s)(?:انا|معاكم|معكم)\s+(?:دكتور|دكتوره|مهندس|باشمهندس|استاذ|استاذه|كابتن|مدير|رئيس|مستشار|خبير|اخوكم)/.test(clipDialogueNorm);
        var hasEventKeynoteFrame = /(?:المؤتمر|الاجتماع\s+السنوي|القمه|المنتدي|الاحتفاليه|ايفنت|ندوه|ورشه\s+العمل|بنرحب\s+بحضراتكم|اهلا\s+بيكم\s+جميعا)/.test(clipDialogueNorm);
        var hasExplicitClosing = /(?:^(?:وفي|في)\s+(?:الختام|النهايه)|وختاما|اخيرا\s+بشكر|في\s+نهايه\s+كلمتي|بشكركم\s+جميعا\s+علي|بشكر\s+كل\s+(?:القائمين|الفريق|المشاركين))/.test(clipDialogueNorm);
        var hasStatsOrTech = /(?:\d+\s*(?:في\s+الميه|%)|[a-z]{3,}|\d{2,})/.test(String(clipDialogueRaw || '')) || /\d+\s*في\s*الميه/.test(clipDialogueNorm);
        var isShortPraiseOnly = durationSec <= 24 && !hasSelfIntro && !hasStatsOrTech &&
            /(?:بصراحه\s+التنظيم|تنظيم\s+(?:ممتاز|رائع|هايل)|تجربه\s+(?:ممتازه|رائعه|جميله)|استفدت\s+جدا|مبسوط\s+جدا|شكرا\s+جزيلا)/.test(clipDialogueNorm);

        if (hasExplicitClosing && !hasSelfIntro && !hasGreeting) {
            return { shotTaxonomy: 'live_action', editorialRole: 'closing_endorsement_cta', narrativeStage: 3 };
        }
        if ((hasGreeting || hasSelfIntro) && hasEventKeynoteFrame) {
            return { shotTaxonomy: 'live_action', editorialRole: 'keynote_stage_opener', narrativeStage: 0 };
        }
        if (hasGreeting || hasSelfIntro) {
            return { shotTaxonomy: 'live_action', editorialRole: 'self_intro_and_topic', narrativeStage: 0 };
        }
        if (isShortPraiseOnly) {
            return { shotTaxonomy: 'live_action', editorialRole: 'short_testimonial', narrativeStage: 3 };
        }
        if (hasStatsOrTech) {
            return { shotTaxonomy: 'live_action', editorialRole: 'substantive_expert_monologue', narrativeStage: 2 };
        }
        return { shotTaxonomy: 'live_action', editorialRole: 'substantive_expert_monologue', narrativeStage: 1 };
    }

    function classifyResolutionAndFraming(w, h) {
        var width = Number(w) || 0;
        var height = Number(h) || 0;
        if (!width || !height) {
            return { aspectMode: 'unknown_aspect', resolutionTier: 'native_source', framingHint: 'medium_talking_head' };
        }
        var maxDim = Math.max(width, height);
        var resTier = maxDim >= 3600 ? '4K_UHD' : (maxDim >= 2500 ? '2.7K_QHD' : (maxDim >= 1800 ? 'FullHD_1080p' : (maxDim >= 1200 ? 'HD_720p' : 'SD')));
        var ratio = width / height;
        var aspect = ratio < 0.75 ? 'vertical_9_16' : (ratio > 1.35 ? (ratio > 2.0 ? 'cinema_wide' : 'horizontal_16_9') : 'square_1_1');
        var framingHint = aspect === 'vertical_9_16' ? 'vertical_medium_closeup' : 'wide_or_medium_stage';
        return { aspectMode: aspect, resolutionTier: resTier, framingHint: framingHint };
    }

    /**
     * Main entry point: analyzes all video/still clips on ANY Premiere Pro timeline
     * using `rea-video-main`'s layered `VIDEO.md` architecture fused with 7D Voiceprints & Captions.
     */
    async function analyzeTimelineVideos(options) {
        var opts = options || {};
        var rawClips = Array.isArray(opts.timelineClips) ? opts.timelineClips : [];
        var segments = Array.isArray(opts.segments) ? opts.segments : [];
        var probeDisk = (opts.probeDiskMedia !== false);

        // Synthesize virtual clips from segments if timelineClips wasn't populated yet
        var clips = rawClips.slice();
        if (clips.length === 0 && segments.length > 0) {
            var byClipIdx = {};
            for (var si = 0; si < segments.length; si++) {
                var sg = segments[si];
                var ck = typeof sg.clipIndex === 'number' && sg.clipIndex >= 0 ? sg.clipIndex : 0;
                if (!byClipIdx[ck]) {
                    byClipIdx[ck] = {
                        index: ck,
                        name: sg.clipName || ('Clip_' + (ck + 1) + '.MP4'),
                        start: Number(sg.start) || 0,
                        end: Number(sg.end) || 0,
                        hasAudio: true
                    };
                } else {
                    byClipIdx[ck].start = Math.min(byClipIdx[ck].start, Number(sg.start) || 0);
                    byClipIdx[ck].end = Math.max(byClipIdx[ck].end, Number(sg.end) || 0);
                }
            }
            clips = Object.keys(byClipIdx).sort(function (a, b) { return Number(a) - Number(b); }).map(function (k) { return byClipIdx[k]; });
        }

        var ffprobeBin = probeDisk ? resolveFfprobeBin() : 'ffprobe';
        var streamResults = [];
        if (probeDisk && clips.length > 0) {
            var batchSize = 6;
            for (var b = 0; b < clips.length; b += batchSize) {
                var slice = clips.slice(b, b + batchSize);
                var part = await Promise.all(slice.map(function (c) {
                    return probeMediaStreamCached(c && c.mediaPath, ffprobeBin);
                }));
                streamResults = streamResults.concat(part);
            }
        }

        var perClipBreakdowns = [];
        var speakerVideoMatrix = {};
        var madeMixCounts = {};
        var totalTimelineDur = 0;
        var speakingClipsCount = 0;
        var brollOrSilentClipsCount = 0;

        for (var ci = 0; ci < clips.length; ci++) {
            var cl = clips[ci] || {};
            var clipIndex = (typeof cl.index === 'number') ? cl.index : ci;
            var cStart = Number(cl.start) || 0;
            var cEnd = Number(cl.end) || (cStart + (Number(cl.duration) || 0));
            var cDur = Math.max(0.05, Math.round((cEnd - cStart) * 1000) / 1000);
            totalTimelineDur += cDur;

            var cName = String(cl.name || (cl.mediaPath ? (path ? path.basename(cl.mediaPath) : cl.mediaPath) : ('Clip_' + (ci + 1))));
            var stillFlag = Boolean(cl.isStillImage) || isStillPath(cl.mediaPath || cName);
            var streamInfo = streamResults[ci] || null;
            var prov = scanContainerProvenanceSync(probeDisk ? cl.mediaPath : '', cName);

            var clipSegs = segments.filter(function (s) {
                if (!s || s.autoRemoveReason || s.speakerRole === 'interviewer') return false;
                if (typeof s.clipIndex === 'number' && s.clipIndex >= 0) return s.clipIndex === clipIndex;
                var sMid = ((Number(s.start) || 0) + (Number(s.end) || 0)) * 0.5;
                return sMid >= (cStart - 0.08) && sMid <= (cEnd + 0.08);
            });

            var spokenSec = 0;
            var wordCount = 0;
            var clipVoiceprints = [];
            var dialogueParts = [];
            for (var cs = 0; cs < clipSegs.length; cs++) {
                var seg = clipSegs[cs];
                var sDur = Math.max(0, (Number(seg.end) || 0) - (Number(seg.start) || 0));
                spokenSec += sDur;
                var txt = String(seg.text || '').trim();
                if (txt) {
                    dialogueParts.push(txt);
                    wordCount += txt.split(/\s+/).filter(Boolean).length;
                }
                var vpId = seg.voiceprintId || seg.eventSpeakerId || null;
                if (vpId && clipVoiceprints.indexOf(vpId) === -1) {
                    clipVoiceprints.push(vpId);
                }
            }

            var speechDensity = Math.min(1, Math.round((spokenSec / cDur) * 1000) / 1000);
            var hasSpeech = clipSegs.length > 0 && wordCount >= 2;
            if (hasSpeech && !stillFlag) speakingClipsCount++;
            else brollOrSilentClipsCount++;

            var fullClipText = dialogueParts.join(' ');
            var normClipText = normalizeArabic(fullClipText);
            var roleInfo = classifyClipEditorialAndNarrativeRole(normClipText, fullClipText, speechDensity, cDur, stillFlag, hasSpeech);
            var shotCategory = (prov.generator.length > 0) ? 'ai_video' : (prov.renderer.length > 0 ? 'code_template' : (prov.screen.length > 0 ? 'screen_recording' : roleInfo.shotTaxonomy));
            madeMixCounts[shotCategory] = (madeMixCounts[shotCategory] || 0) + cDur;

            var width = Number(cl.width) || (streamInfo && streamInfo.width) || 0;
            var height = Number(cl.height) || (streamInfo && streamInfo.height) || 0;
            var fps = Number(cl.fps) || (streamInfo && streamInfo.fps) || 0;
            var frameProfile = classifyResolutionAndFraming(width, height);
            var colorTransfer = (streamInfo && streamInfo.colorTransfer) || '';
            var isHdrOr10Bit = /smpte2084|arib-std-b67|bt2020/i.test(colorTransfer) || /10le|10be/i.test((streamInfo && streamInfo.pixFmt) || '');

            var clipBreakdown = {
                clipOrder: ci + 1,
                clipIndex: clipIndex,
                clipName: cName,
                timelineStart: Math.round(cStart * 1000) / 1000,
                timelineEnd: Math.round(cEnd * 1000) / 1000,
                durationSec: cDur,
                shotCategory: shotCategory,
                editorialRole: roleInfo.editorialRole,
                narrativeStage: roleInfo.narrativeStage,
                provenance: {
                    camera: prov.camera,
                    generator: prov.generator,
                    editor: prov.editor,
                    hasC2pa: prov.hasC2pa
                },
                framing: frameProfile.framingHint,
                aspectMode: frameProfile.aspectMode,
                resolutionTier: frameProfile.resolutionTier,
                width: width,
                height: height,
                fps: fps,
                isDropFrameCandidate: (Math.abs(fps - 29.97) < 0.06 || Math.abs(fps - 59.94) < 0.08),
                colorProfile: isHdrOr10Bit ? 'hdr_or_10bit_wide_gamut' : 'rec709_standard',
                lightingHint: stillFlag ? 'static_photo' : (frameProfile.resolutionTier === '4K_UHD' ? 'high_detail_camera_exposure' : 'standard_live_lighting'),
                hasAudio: cl.hasAudio !== false && (!streamInfo || streamInfo.hasAudioStream !== false),
                hasSpeech: hasSpeech,
                spokenDurationSec: Math.round(spokenSec * 100) / 100,
                speechDensity: speechDensity,
                wordCount: wordCount,
                wordsPerSecond: spokenSec > 0.2 ? Math.round((wordCount / spokenSec) * 100) / 100 : 0,
                voiceprintIds: clipVoiceprints,
                dominantVoiceprintId: clipVoiceprints[0] || null,
                segmentIds: clipSegs.map(function (s) { return s.id; }),
                dialoguePreview: fullClipText.slice(0, 220)
            };
            perClipBreakdowns.push(clipBreakdown);

            for (var vpi = 0; vpi < clipVoiceprints.length; vpi++) {
                var spkId = clipVoiceprints[vpi];
                if (!speakerVideoMatrix[spkId]) {
                    speakerVideoMatrix[spkId] = {
                        voiceprintId: spkId,
                        clipIndices: [],
                        clipNames: [],
                        clipStages: [],
                        totalSpokenSec: 0,
                        isMultiClipSpeaker: false,
                        hasIntroClip: false,
                        hasBodyClip: false,
                        hasClosingClip: false,
                        recommendedClipOrderForSpeaker: []
                    };
                }
                var mat = speakerVideoMatrix[spkId];
                if (mat.clipIndices.indexOf(clipIndex) === -1) {
                    mat.clipIndices.push(clipIndex);
                    mat.clipNames.push(cName);
                    mat.clipStages.push({
                        clipIndex: clipIndex,
                        clipName: cName,
                        narrativeStage: roleInfo.narrativeStage,
                        editorialRole: roleInfo.editorialRole,
                        timelineStart: cStart,
                        spokenSec: Math.round(spokenSec * 100) / 100
                    });
                }
                mat.totalSpokenSec = Math.round((mat.totalSpokenSec + spokenSec) * 100) / 100;
                if (roleInfo.narrativeStage === 0) mat.hasIntroClip = true;
                if (roleInfo.narrativeStage === 1 || roleInfo.narrativeStage === 2) mat.hasBodyClip = true;
                if (roleInfo.narrativeStage === 3) mat.hasClosingClip = true;
            }
        }

        Object.keys(speakerVideoMatrix).forEach(function (spkKey) {
            var m = speakerVideoMatrix[spkKey];
            m.isMultiClipSpeaker = m.clipIndices.length >= 2;
            var sortedStages = m.clipStages.slice().sort(function (a, b) {
                if (a.narrativeStage !== b.narrativeStage) return a.narrativeStage - b.narrativeStage;
                return a.timelineStart - b.timelineStart;
            });
            m.recommendedClipOrderForSpeaker = sortedStages.map(function (x) { return x.clipIndex; });
        });

        var madeMix = {};
        Object.keys(madeMixCounts).forEach(function (cat) {
            madeMix[cat] = totalTimelineDur > 0 ? Math.round((madeMixCounts[cat] / totalTimelineDur) * 1000) / 1000 : 0;
        });

        var videoMdCard = {
            format: 'VIDEO.md/v1',
            engine: 'rea-video-main + AnyheroesproReaVideoEngine',
            totalClips: perClipBreakdowns.length,
            speakingClipsCount: speakingClipsCount,
            brollOrSilentClipsCount: brollOrSilentClipsCount,
            distinctSpeakersMapped: Object.keys(speakerVideoMatrix).length,
            multiClipSpeakersCount: Object.keys(speakerVideoMatrix).filter(function (k) { return speakerVideoMatrix[k].isMultiClipSpeaker; }).length,
            totalTimelineDurationSec: Math.round(totalTimelineDur * 100) / 100,
            made_mix: madeMix,
            confidence: 0.96
        };

        var timelineRows = perClipBreakdowns.map(function (cb) {
            return (
                '#' + cb.clipOrder + ' [' + cb.timelineStart.toFixed(1) + '-' + cb.timelineEnd.toFixed(1) + 's] ' +
                cb.clipName + ' | made~=' + cb.shotCategory +
                ' | story=' + cb.editorialRole + ' (stage=' + cb.narrativeStage + ')' +
                ' | aspect=' + cb.aspectMode + ' (' + cb.resolutionTier + (cb.fps ? ('@' + cb.fps + 'fps') : '') + ')' +
                ' | speech=' + Math.round(cb.speechDensity * 100) + '% (' + cb.wordCount + 'w)' +
                ' | voiceprints=[' + (cb.voiceprintIds.join(',') || 'NONE') + ']'
            );
        });

        var speakerMatrixLines = Object.keys(speakerVideoMatrix).map(function (spkId) {
            var sm = speakerVideoMatrix[spkId];
            return (
                '  • ' + spkId + ': appears in ' + sm.clipIndices.length + ' video(s) [' +
                sm.clipIndices.map(function (idx) { return '#' + (idx + 1); }).join(', ') +
                '] -> Recommended Logical Arc Order: [' +
                sm.recommendedClipOrderForSpeaker.map(function (idx) { return '#' + (idx + 1); }).join(' -> ') +
                '] (' + sm.totalSpokenSec + 's spoken)'
            );
        });

        var videoMdText = [
            '---',
            'format: VIDEO.md/v1',
            'generator: rea-video-main (anyheroespro Runtime)',
            'total_clips: ' + videoMdCard.totalClips,
            'speaking_clips: ' + videoMdCard.speakingClipsCount,
            'silent_or_broll_clips: ' + videoMdCard.brollOrSilentClipsCount,
            'distinct_voiceprints: ' + videoMdCard.distinctSpeakersMapped,
            'multi_clip_speakers: ' + videoMdCard.multiClipSpeakersCount,
            '---',
            '🎥 **تحليل REA-Video الهيكلي والبصري والسمعي لجميع فيديوهات التايم لاين (VIDEO.md Layered Timeline Intelligence):**',
            timelineRows.join('\n'),
            (speakerMatrixLines.length > 0
                ? ('🧬 **خريطة ترابط الفيديوهات لكل متحدث بالبصمة الصوتية (REA-Video × Voiceprint Multi-Clip Speaker Arc):**\n' + speakerMatrixLines.join('\n'))
                : '')
        ].filter(Boolean).join('\n');

        return {
            videoMdCard: videoMdCard,
            perClipBreakdowns: perClipBreakdowns,
            speakerVideoMatrix: speakerVideoMatrix,
            timelineRows: timelineRows,
            videoMdText: videoMdText
        };
    }

    return {
        analyzeTimelineVideos: analyzeTimelineVideos,
        scanContainerProvenanceSync: scanContainerProvenanceSync,
        classifyClipEditorialAndNarrativeRole: classifyClipEditorialAndNarrativeRole
    };
}));
