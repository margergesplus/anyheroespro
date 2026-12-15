/**
 * ============================================================================
 * anyheroespro LAB — FAL.AI 720P VISUAL EVENT & 12-STYLE TOMBOLA DIRECTOR
 * ============================================================================
 * 100% Additive Standalone Visual & Multi-Layer Event Montage Engine for
 * `anyheroespro Chat Pro` (`montage.fal_visual_event_director`).
 *
 * - Classifies mixed timeline dumps (`talking_video`, `silent_broll_video`,
 *   `still_photo`, `voiceover_audio`) and probes true native source geometry
 *   (`4K / 1080p / High-Res Photo`) + FFmpeg `signalstats` luminance (`YAVG`).
 * - Generates a headless `720p` proxy MP4 + `720p` multi-frame storyboard JPEG
 *   sheets without blocking Premiere Pro UI, and uploads them to `Fal.ai CDN v3`.
 * - Draws from a 12-Style Backend Creative "Tombola" Engine (non-repeating
 *   shuffled session bag) and plans an Adaptive Multi-Layer (`V1 / V2`) edit
 *   across ANY selectable `Fal.ai` model (`Gemini` via `video_url` + `image_url`,
 *   `GPT-6` & `Claude Opus 5.5` via `image_url` storyboards + geometry ledger).
 * - Clamps zoom/Ken Burns strictly to each clip's original native resolution
 *   headroom and guarantees zero black bars (`overscan_factor`) and `<= 50%`
 *   `V2` coverage over visible talking speakers.
 * ============================================================================
 */
(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (root) {
        root.AnyheroesproVisualEventDirector = api;
    }
    if (typeof window !== 'undefined') {
        window.AnyheroesproVisualEventDirector = api;
    }
    if (typeof globalThis !== 'undefined') {
        globalThis.AnyheroesproVisualEventDirector = api;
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
    var https = nodeReq('https');
    var urlMod = nodeReq('url');

    // ========================================================================
    // 1. THE 12-STYLE BACKEND CREATIVE "TOMBOLA" ENGINE
    // ========================================================================
    var ANYHEROESPRO_EVENT_TOMBOLA_STYLES = Object.freeze([
        Object.freeze({
            id: 'cinematic_docu_warm',
            nameAr: 'سينمائي وثائقي دافئ (Documentary Prestige)',
            nameEn: 'Cinematic Documentary Warm',
            creativeDirection: 'Documentary Prestige',
            suitableDomains: ['general', 'event', 'medical', 'corporate', 'interview'],
            brollDurRangeSec: [3.0, 4.4],
            highlightsCutRangeSec: [2.2, 3.4],
            photoKenBurnsModes: ['ken_burns_push', 'pan_right_zoom', 'ken_burns_pull'],
            v1ZoomAlternation: ['slow_push_in', 'steady_wide', 'gentle_pull_out'],
            defaultZoomPct4k: 14,
            defaultZoomPct1080: 8,
            maxTiltDeg: 0,
            transitionStyle: 'cross_dissolve_soft',
            shineFlashOpacity: 14,
            sfxRoles: ['whoosh_cinematic', 'impact_soft'],
            lumetriProfile: { exposure: 0.08, contrast: 8, highlights: -10, shadows: 8, whites: 4, blacks: -2, temperature: 0.6, tint: 0.1, saturation: 103, sharpen: 6 },
            promptDirectiveAr: 'إيقاع سينمائي دافئ ووقور؛ لقطات B-Roll وصور متأنية (3 إلى 4.4 ثانية) مع دفع بطيء للكاميرا وإضاءة ذهبية دافئة.'
        }),
        Object.freeze({
            id: 'viral_fast_punch',
            nameAr: 'ريلز سريع خاطف (Viral High-Retention)',
            nameEn: 'Viral Fast Punch',
            creativeDirection: 'Viral Reels High-Retention',
            suitableDomains: ['general', 'event', 'social', 'vlog', 'marketing'],
            brollDurRangeSec: [1.5, 2.5],
            highlightsCutRangeSec: [1.3, 2.2],
            photoKenBurnsModes: ['ken_burns_fast_push', 'pan_left_zoom', 'ken_burns_pull'],
            v1ZoomAlternation: ['punch_in', 'wide_reset', 'punch_in_alt'],
            defaultZoomPct4k: 22,
            defaultZoomPct1080: 12,
            maxTiltDeg: 0,
            transitionStyle: 'whip_cut_punch',
            shineFlashOpacity: 24,
            sfxRoles: ['whoosh_fast', 'pop', 'impact'],
            lumetriProfile: { exposure: 0.12, contrast: 12, highlights: -6, shadows: 4, whites: 8, blacks: -4, temperature: 0.2, tint: 0, saturation: 108, sharpen: 10 },
            promptDirectiveAr: 'إيقاع ريلز خاطف عالي الاحتفاظ بالمشاهد؛ تبديل بصري سريع (1.5 إلى 2.5 ثانية) على الأفعال القوية مع زووم تبادلي حاد وSFX نشط.'
        }),
        Object.freeze({
            id: 'luxury_event_gold',
            nameAr: 'فخامة المؤتمرات والافتتاحات (Luxury Gala Gold)',
            nameEn: 'Luxury Event Gold',
            creativeDirection: 'Gala & Corporate Luxury',
            suitableDomains: ['general', 'event', 'corporate', 'medical', 'launch'],
            brollDurRangeSec: [2.6, 3.9],
            highlightsCutRangeSec: [2.0, 3.1],
            photoKenBurnsModes: ['ken_burns_pull', 'ken_burns_push', 'pan_right_zoom'],
            v1ZoomAlternation: ['silky_pull_out', 'slow_push_in', 'steady_wide'],
            defaultZoomPct4k: 16,
            defaultZoomPct1080: 10,
            maxTiltDeg: 0,
            transitionStyle: 'flash_shimmer_cut',
            shineFlashOpacity: 22,
            sfxRoles: ['shimmer', 'riser', 'whoosh_silk'],
            lumetriProfile: { exposure: 0.10, contrast: 10, highlights: -8, shadows: 6, whites: 10, blacks: -4, temperature: 0.75, tint: 0.15, saturation: 104, sharpen: 8 },
            promptDirectiveAr: 'إخراج فاخر للافتتاحات والمؤتمرات؛ كشف بصري حريري (Zoom-Out Reveal) للصور واللقطات الفخمة مع لمعة ضوئية ذهبية.'
        }),
        Object.freeze({
            id: 'modern_tech_clean',
            nameAr: 'تقني عصري فائق النقاء (Modern Tech Clean)',
            nameEn: 'Modern Tech Clean',
            creativeDirection: 'Tech & Product Launch',
            suitableDomains: ['general', 'tech', 'medical', 'corporate', 'product'],
            brollDurRangeSec: [2.0, 3.2],
            highlightsCutRangeSec: [1.6, 2.6],
            photoKenBurnsModes: ['ken_burns_push', 'ken_burns_pull'],
            v1ZoomAlternation: ['geometric_push_in', 'wide_reset'],
            defaultZoomPct4k: 18,
            defaultZoomPct1080: 11,
            maxTiltDeg: 0,
            transitionStyle: 'precision_cut',
            shineFlashOpacity: 16,
            sfxRoles: ['click_digital', 'whoosh_clean'],
            lumetriProfile: { exposure: 0.14, contrast: 9, highlights: -8, shadows: 6, whites: 8, blacks: -2, temperature: -0.4, tint: 0, saturation: 102, sharpen: 12 },
            promptDirectiveAr: 'إخراج تقني نظيف ومتوازن هندسياً؛ تقطيع دقيق متزامن مع الحقائق والأرقام والأجهزة مع نقاء لوني نهاري بارد وحدّة عالية.'
        }),
        Object.freeze({
            id: 'emotional_story_arc',
            nameAr: 'سرد إنساني مؤثر (Emotional Story Arc)',
            nameEn: 'Emotional Story Arc',
            creativeDirection: 'Human & Testimonial Arc',
            suitableDomains: ['general', 'testimonial', 'medical', 'event', 'interview'],
            brollDurRangeSec: [3.4, 4.8],
            highlightsCutRangeSec: [2.5, 3.8],
            photoKenBurnsModes: ['ken_burns_push', 'pan_left_zoom'],
            v1ZoomAlternation: ['breathing_push_in', 'steady_wide'],
            defaultZoomPct4k: 12,
            defaultZoomPct1080: 7,
            maxTiltDeg: 0,
            transitionStyle: 'gentle_dissolve',
            shineFlashOpacity: 10,
            sfxRoles: ['swell_warm', 'whoosh_soft'],
            lumetriProfile: { exposure: 0.08, contrast: 5, highlights: -15, shadows: 12, whites: 3, blacks: 1, temperature: 0.45, tint: 0.1, saturation: 101, sharpen: 4 },
            promptDirectiveAr: 'سرد قصصي إنساني دافئ؛ تنفّس بصري هادئ يبرز تعابير الوجه واللقطات الشعورية مع نعومة في الإضاءة وتدرج لطيف.'
        }),
        Object.freeze({
            id: 'trendy_kinetic_pop',
            nameAr: 'تريندي حركي ديناميكي (Trendy Kinetic Pop)',
            nameEn: 'Trendy Kinetic Pop',
            creativeDirection: 'TikTok / Shorts Kinetic',
            suitableDomains: ['general', 'social', 'event', 'vlog', 'lifestyle'],
            brollDurRangeSec: [1.5, 2.4],
            highlightsCutRangeSec: [1.2, 2.0],
            photoKenBurnsModes: ['ken_burns_tilt_push', 'ken_burns_tilt_pull', 'pan_right_zoom'],
            v1ZoomAlternation: ['punch_in', 'punch_out', 'punch_in_alt'],
            defaultZoomPct4k: 24,
            defaultZoomPct1080: 13,
            maxTiltDeg: 1.2,
            transitionStyle: 'kinetic_flash_pop',
            shineFlashOpacity: 26,
            sfxRoles: ['pop', 'whoosh_fast', 'riser'],
            lumetriProfile: { exposure: 0.20, contrast: 11, highlights: -6, shadows: 8, whites: 8, blacks: -3, temperature: 0.15, tint: 0.05, saturation: 110, sharpen: 10 },
            promptDirectiveAr: 'إخراج تريندي حركي مفعم بالحيوية؛ نقلات بصرية سريعة وصور بحركة Ken Burns مع ميلان سينمائي طفيف آمن (±1.2°) وألوان مشرقة.'
        }),
        Object.freeze({
            id: 'editorial_magazine_chic',
            nameAr: 'تحريري أنيق كالمجلات العالمية (Editorial Magazine Chic)',
            nameEn: 'Editorial Magazine Chic',
            creativeDirection: 'Editorial & Lifestyle',
            suitableDomains: ['general', 'lifestyle', 'fashion', 'event', 'beauty', 'medical'],
            brollDurRangeSec: [2.4, 3.6],
            highlightsCutRangeSec: [1.9, 2.9],
            photoKenBurnsModes: ['pan_left_zoom', 'pan_right_zoom', 'ken_burns_pull'],
            v1ZoomAlternation: ['smooth_glide_in', 'steady_wide', 'silky_pull_out'],
            defaultZoomPct4k: 15,
            defaultZoomPct1080: 9,
            maxTiltDeg: 0,
            transitionStyle: 'shutter_flash_chic',
            shineFlashOpacity: 20,
            sfxRoles: ['camera_shutter', 'whoosh_silk'],
            lumetriProfile: { exposure: 0.12, contrast: 6, highlights: -12, shadows: 10, whites: 5, blacks: 3, temperature: 0.3, tint: 0.12, saturation: 98, sharpen: 7 },
            promptDirectiveAr: 'أسلوب المجلات العالمية الأنيق؛ استعراض رشيق للصور الفوتوغرافية واللقطات الجمالية مع لمسة شاتر كاميرا وظلال فيلمية ناعمة.'
        }),
        Object.freeze({
            id: 'energetic_vlog_dynamic',
            nameAr: 'فلوج وكواليس حيوي (Energetic Creator Vlog)',
            nameEn: 'Energetic Vlog Dynamic',
            creativeDirection: 'Creator Vlog & BTS',
            suitableDomains: ['general', 'vlog', 'event', 'social'],
            brollDurRangeSec: [1.8, 2.9],
            highlightsCutRangeSec: [1.5, 2.4],
            photoKenBurnsModes: ['ken_burns_fast_push', 'pan_right_zoom'],
            v1ZoomAlternation: ['punch_in', 'wide_reset', 'gentle_pull_out'],
            defaultZoomPct4k: 20,
            defaultZoomPct1080: 12,
            maxTiltDeg: 0.6,
            transitionStyle: 'reactive_cut',
            shineFlashOpacity: 18,
            sfxRoles: ['whoosh_fast', 'click_digital', 'pop'],
            lumetriProfile: { exposure: 0.15, contrast: 9, highlights: -7, shadows: 7, whites: 6, blacks: -2, temperature: 0.1, tint: 0, saturation: 106, sharpen: 8 },
            promptDirectiveAr: 'إخراج كواليس وفلوج تفاعلي طبيعي؛ ربط عفوي وسلس بين المتحدث ولقطات الحدث والصور التلقائية بإضاءة نهارية مشرقة.'
        }),
        Object.freeze({
            id: 'medical_authority_trust',
            nameAr: 'مرجعية طبية وعلمية موثوقة (Medical & Expert Authority)',
            nameEn: 'Medical Authority Trust',
            creativeDirection: 'Clinical & Expert Authority',
            suitableDomains: ['medical', 'corporate', 'interview', 'general'],
            brollDurRangeSec: [2.8, 4.2],
            highlightsCutRangeSec: [2.2, 3.2],
            photoKenBurnsModes: ['ken_burns_push', 'ken_burns_pull'],
            v1ZoomAlternation: ['measured_push_in', 'steady_wide'],
            defaultZoomPct4k: 16,
            defaultZoomPct1080: 9,
            maxTiltDeg: 0,
            transitionStyle: 'clean_studio_cut',
            shineFlashOpacity: 14,
            sfxRoles: ['chime_clean', 'whoosh_clean'],
            lumetriProfile: { exposure: 0.14, contrast: 7, highlights: -10, shadows: 8, whites: 8, blacks: -1, temperature: 0.0, tint: 0.05, saturation: 102, sharpen: 9 },
            promptDirectiveAr: 'إخراج طبي وعلمي رصين يبعث الثقة؛ توضيح بصري دقيق للمفاهيم الطبية بالصور والـ B-Roll على V2 مع توازن لوني طبيعي للبشرة.'
        }),
        Object.freeze({
            id: 'dramatic_contrast_impact',
            nameAr: 'درامي عميق عالي التأثير (Dramatic Contrast Impact)',
            nameEn: 'Dramatic Contrast Impact',
            suitableDomains: ['general', 'documentary', 'event', 'story'],
            creativeDirection: 'High-Stakes Documentary',
            brollDurRangeSec: [2.2, 3.6],
            highlightsCutRangeSec: [1.7, 2.8],
            photoKenBurnsModes: ['ken_burns_push', 'ken_burns_pull'],
            v1ZoomAlternation: ['tension_push_in', 'snap_wide'],
            defaultZoomPct4k: 20,
            defaultZoomPct1080: 11,
            maxTiltDeg: 0,
            transitionStyle: 'impact_flash_cut',
            shineFlashOpacity: 22,
            sfxRoles: ['impact', 'riser', 'whoosh_cinematic'],
            lumetriProfile: { exposure: 0.05, contrast: 15, highlights: -8, shadows: -3, whites: 8, blacks: -5, temperature: -0.15, tint: 0, saturation: 104, sharpen: 10 },
            promptDirectiveAr: 'إخراج درامي مشوق؛ بناء تصاعدي للتوتر البصري مع تباين عميق وضربات صوتية وضوئية عند نقاط التحول الجوهرية.'
        }),
        Object.freeze({
            id: 'festival_celebration_vibe',
            nameAr: 'احتفالي ومهرجانات مبهجة (Festival & Celebration Vibe)',
            nameEn: 'Festival Celebration Vibe',
            creativeDirection: 'Live Event & Celebration',
            suitableDomains: ['event', 'festival', 'launch', 'social'],
            brollDurRangeSec: [1.4, 2.5],
            highlightsCutRangeSec: [1.2, 2.1],
            photoKenBurnsModes: ['ken_burns_tilt_push', 'pan_left_zoom', 'pan_right_zoom'],
            v1ZoomAlternation: ['punch_in', 'silky_pull_out', 'punch_in_alt'],
            defaultZoomPct4k: 23,
            defaultZoomPct1080: 13,
            maxTiltDeg: 1.0,
            transitionStyle: 'celebration_glow_cut',
            shineFlashOpacity: 28,
            sfxRoles: ['shimmer', 'riser', 'pop', 'whoosh_fast'],
            lumetriProfile: { exposure: 0.18, contrast: 11, highlights: -6, shadows: 8, whites: 10, blacks: -3, temperature: 0.8, tint: 0.15, saturation: 110, sharpen: 9 },
            promptDirectiveAr: 'أجواء احتفالية نابضة بالحياة؛ إبراز تفاعل الجمهور ولحظات البهجة والصور الجماعية بإيقاع سريع وتوهج دافئ.'
        }),
        Object.freeze({
            id: 'minimalist_nordic_clarity',
            nameAr: 'بساطة عصرية مشرقة (Minimalist Nordic Clarity)',
            nameEn: 'Minimalist Nordic Clarity',
            creativeDirection: 'Minimalist Modern Clarity',
            suitableDomains: ['general', 'medical', 'architecture', 'lifestyle', 'corporate'],
            brollDurRangeSec: [3.0, 4.4],
            highlightsCutRangeSec: [2.2, 3.4],
            photoKenBurnsModes: ['ken_burns_push', 'pan_right_zoom'],
            v1ZoomAlternation: ['linear_glide_in', 'steady_wide'],
            defaultZoomPct4k: 13,
            defaultZoomPct1080: 8,
            maxTiltDeg: 0,
            transitionStyle: 'airy_clean_cut',
            shineFlashOpacity: 12,
            sfxRoles: ['click_tactile', 'whoosh_soft'],
            lumetriProfile: { exposure: 0.22, contrast: 5, highlights: -10, shadows: 10, whites: 8, blacks: 2, temperature: -0.1, tint: 0, saturation: 96, sharpen: 7 },
            promptDirectiveAr: 'بساطة إسكندنافية مشرقة؛ مساحات تنفّس بصرية هادئة، انسياب كاميرا خطي ناعم، وإضاءة مشرقة نقية عالية الرقي.'
        })
    ]);

    var _tombolaBag = [];
    var _lastDrawnStyleId = '';

    function _secureRandomInt(maxExclusive) {
        if (maxExclusive <= 1) return 0;
        if (crypto && typeof crypto.randomBytes === 'function') {
            var val = crypto.randomBytes(4).readUInt32BE(0);
            return val % maxExclusive;
        }
        return Math.floor(Math.random() * maxExclusive);
    }

    function _refillTombolaBag() {
        var indices = [];
        for (var i = 0; i < ANYHEROESPRO_EVENT_TOMBOLA_STYLES.length; i++) indices.push(i);
        for (var j = indices.length - 1; j > 0; j--) {
            var k = _secureRandomInt(j + 1);
            var tmp = indices[j];
            indices[j] = indices[k];
            indices[k] = tmp;
        }
        // Prevent immediate boundary repeat when bag refills
        if (indices.length > 1 && ANYHEROESPRO_EVENT_TOMBOLA_STYLES[indices[0]].id === _lastDrawnStyleId) {
            var swapIdx = 1 + _secureRandomInt(indices.length - 1);
            var t0 = indices[0];
            indices[0] = indices[swapIdx];
            indices[swapIdx] = t0;
        }
        _tombolaBag = indices;
    }

    function drawTombolaEventStyle(options) {
        var opts = options || {};
        if (opts.resetBag) {
            _tombolaBag = [];
            _lastDrawnStyleId = '';
        }
        var requestedId = String(opts.styleId || opts.stylePreset || '').trim().toLowerCase();
        if (requestedId && requestedId !== 'auto' && requestedId !== 'auto_tombola' && requestedId !== 'tombola') {
            for (var i = 0; i < ANYHEROESPRO_EVENT_TOMBOLA_STYLES.length; i++) {
                if (ANYHEROESPRO_EVENT_TOMBOLA_STYLES[i].id === requestedId) {
                    _lastDrawnStyleId = ANYHEROESPRO_EVENT_TOMBOLA_STYLES[i].id;
                    return ANYHEROESPRO_EVENT_TOMBOLA_STYLES[i];
                }
            }
        }
        if (_tombolaBag.length === 0) {
            _refillTombolaBag();
        }
        var pickedBagPos = 0;
        var hint = String(opts.contentHint || '').trim().toLowerCase();
        if (hint && !opts.pureRandomTombola && _tombolaBag.length > 1) {
            for (var b = 0; b < _tombolaBag.length; b++) {
                var candidate = ANYHEROESPRO_EVENT_TOMBOLA_STYLES[_tombolaBag[b]];
                if (Array.isArray(candidate.suitableDomains) && candidate.suitableDomains.indexOf(hint) !== -1) {
                    pickedBagPos = b;
                    break;
                }
            }
        }
        var styleIdx = _tombolaBag.splice(pickedBagPos, 1)[0];
        var chosen = ANYHEROESPRO_EVENT_TOMBOLA_STYLES[styleIdx] || ANYHEROESPRO_EVENT_TOMBOLA_STYLES[0];
        _lastDrawnStyleId = chosen.id;
        return chosen;
    }

    // ========================================================================
    // 2. SSD-FIRST FFMPEG / FFPROBE RESOLUTION & PARALLEL RUNNER
    // ========================================================================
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

    function resolveFfmpegPair() {
        var extRoot = resolveExtensionRoot();
        var winFf = (typeof window !== 'undefined' && typeof window.findFFmpeg === 'function') ? window.findFFmpeg() : '';
        var ffCandidates = [
            'C:\\ffmpeg\\bin\\ffmpeg.exe',
            winFf,
            path ? path.join(extRoot, 'ffmpeg', 'ffmpeg.exe') : ''
        ];
        var chosenFf = 'ffmpeg';
        for (var i = 0; i < ffCandidates.length; i++) {
            try {
                if (ffCandidates[i] && fs && fs.existsSync(ffCandidates[i])) {
                    chosenFf = ffCandidates[i];
                    break;
                }
            } catch (_) {}
        }
        var ffDir = (path && chosenFf !== 'ffmpeg') ? path.dirname(chosenFf) : '';
        var fpCandidates = [
            ffDir ? path.join(ffDir, 'ffprobe.exe') : '',
            'C:\\ffmpeg\\bin\\ffprobe.exe',
            path ? path.join(extRoot, 'ffmpeg', 'ffprobe.exe') : ''
        ];
        var chosenFp = 'ffprobe';
        for (var j = 0; j < fpCandidates.length; j++) {
            try {
                if (fpCandidates[j] && fs && fs.existsSync(fpCandidates[j])) {
                    chosenFp = fpCandidates[j];
                    break;
                }
            } catch (_) {}
        }
        return { ffmpeg: chosenFf, ffprobe: chosenFp };
    }

    function execFileAsync(bin, args, timeoutMs) {
        return new Promise(function (resolve, reject) {
            if (!cp) return reject(new Error('Node child_process unavailable'));
            cp.execFile(bin, args, {
                timeout: timeoutMs || 60000,
                maxBuffer: 16 * 1024 * 1024,
                windowsHide: true
            }, function (err, stdout, stderr) {
                if (err) {
                    err.stderr = stderr;
                    err.stdout = stdout;
                    return reject(err);
                }
                resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
            });
        });
    }

    async function mapParallel(items, concurrency, workerFn) {
        var results = new Array(items.length);
        var idx = 0;
        var limit = Math.max(1, Math.min(concurrency || 4, items.length || 1));
        var workers = [];
        for (var w = 0; w < limit; w++) {
            workers.push((async function () {
                while (idx < items.length) {
                    var cur = idx++;
                    results[cur] = await workerFn(items[cur], cur);
                }
            })());
        }
        await Promise.all(workers);
        return results;
    }

    // ========================================================================
    // 3. NATIVE SOURCE GEOMETRY, LUMINANCE PROBE & 4-ROLE ASSET CLASSIFIER
    // ========================================================================
    function _isStillImagePath(p) {
        return /\.(?:jpe?g|png|webp|bmp|tiff?|gif)$/i.test(String(p || '').trim());
    }

    function _isAudioOnlyPath(p) {
        return /\.(?:wav|mp3|m4a|aac|flac|ogg|opus|aiff?)$/i.test(String(p || '').trim());
    }

    async function _probeSingleMediaFile(mediaPath, sampleTimeSec, bins, clipSpan) {
        var info = {
            exists: false,
            rawWidth: 0,
            rawHeight: 0,
            rotationDeg: 0,
            hasVideoStream: false,
            hasAudioStream: false,
            isImageCodec: _isStillImagePath(mediaPath),
            is10BitOrHigher: false,
            pixFmt: '',
            durationSec: 0,
            bitRateKbps: 0,
            videoCodec: '',
            luminanceYavg: 126,
            luminanceYlow: 32,
            luminanceYhigh: 205,
            uAvg: 128,
            vAvg: 128,
            saturationAvg: 24,
            sharpnessScore: 14,
            qualityGrade: 'good',
            colorCast: 'neutral',
            exposureClass: 'balanced'
        };
        if (!mediaPath || !fs || !fs.existsSync(mediaPath)) return info;
        info.exists = true;

        if (clipSpan && Number(clipSpan.nativeWidth) > 0 && Number(clipSpan.nativeHeight) > 0) {
            info.hasVideoStream = true;
            info.rawWidth = Number(clipSpan.nativeWidth);
            info.rawHeight = Number(clipSpan.nativeHeight);
            info.hasAudioStream = Boolean(clipSpan.hasLinkedAudio);
            if (clipSpan.isStillImage || _isStillImagePath(mediaPath)) {
                info.isImageCodec = true;
            }
        }

        try {
            var pr = await execFileAsync(bins.ffprobe, [
                '-v', 'error',
                '-probesize', '2000000',
                '-analyzeduration', '1500000',
                '-show_streams',
                '-show_format',
                '-of', 'json',
                mediaPath
            ], 12000);
            var parsed = JSON.parse(pr.stdout || '{}');
            var streams = Array.isArray(parsed.streams) ? parsed.streams : [];
            for (var i = 0; i < streams.length; i++) {
                var st = streams[i];
                if (!st) continue;
                var isAttachedThumb = Boolean(st.disposition && Number(st.disposition.attached_pic) === 1);
                if (st.codec_type === 'video' && !isAttachedThumb && !info.hasVideoStream) {
                    info.hasVideoStream = true;
                    info.rawWidth = Number(st.width) || 0;
                    info.rawHeight = Number(st.height) || 0;
                    info.videoCodec = String(st.codec_name || '').toLowerCase();
                    info.pixFmt = String(st.pix_fmt || '').toLowerCase();
                    if (/10|12|16|p010/.test(info.pixFmt)) {
                        info.is10BitOrHigher = true;
                    }
                    if (/^(?:mjpeg|png|webp|bmp|tiff|gif|ppm)$/i.test(info.videoCodec) && (_isStillImagePath(mediaPath) || Number(st.nb_frames) === 1)) {
                        info.isImageCodec = true;
                    }
                    var rot = 0;
                    if (st.tags && st.tags.rotate) rot = Number(st.tags.rotate) || 0;
                    if (Array.isArray(st.side_data_list)) {
                        for (var sd = 0; sd < st.side_data_list.length; sd++) {
                            if (st.side_data_list[sd] && st.side_data_list[sd].rotation !== undefined) {
                                rot = Number(st.side_data_list[sd].rotation) || rot;
                            }
                        }
                    }
                    info.rotationDeg = rot;
                    if (Math.abs(rot) === 90 || Math.abs(rot) === 270) {
                        var tmpW = info.rawWidth;
                        info.rawWidth = info.rawHeight;
                        info.rawHeight = tmpW;
                    }
                } else if (st.codec_type === 'audio') {
                    info.hasAudioStream = true;
                }
            }
            if (parsed.format) {
                if (parsed.format.duration) info.durationSec = Number(parsed.format.duration) || 0;
                if (parsed.format.bit_rate) info.bitRateKbps = Math.round((Number(parsed.format.bit_rate) || 0) / 1000);
            }
        } catch (_) {}

        // Original-frame analytical probe (normalized to 8-bit 0..255 yuv420p so 10-bit HEVC DJI OsmoPocket3 / D-Log M
        // never misreports YAVG~520 as overexposed!) + UAVG/VAVG chrominance cast + spatial edge sharpness!
        if (info.hasVideoStream) {
            try {
                var spanIn = (clipSpan && isFinite(clipSpan.inPoint)) ? Math.max(0, Number(clipSpan.inPoint)) : 0;
                var spanOut = (clipSpan && isFinite(clipSpan.outPoint) && clipSpan.outPoint > spanIn)
                    ? Number(clipSpan.outPoint)
                    : Math.max(spanIn + 0.5, info.durationSec || (sampleTimeSec * 2) || 1.0);
                var spanDur = Math.max(0.2, spanOut - spanIn);

                var samplePoints = (info.isImageCodec || (clipSpan && clipSpan.singlePointFast))
                    ? [info.isImageCodec ? 0 : Math.max(0, sampleTimeSec || (spanIn + spanDur * 0.5))]
                    : (spanDur >= 6.0
                        ? [spanIn + spanDur * 0.18, spanIn + spanDur * 0.52, spanIn + spanDur * 0.84]
                        : [Math.max(0, sampleTimeSec || (spanIn + spanDur * 0.5))]);

                var probeArgs = ['-nostdin', '-hide_banner', '-nostats'];
                var filterInputs = [];
                for (var sp = 0; sp < samplePoints.length; sp++) {
                    if (!info.isImageCodec) {
                        probeArgs.push('-noaccurate_seek', '-ss', Math.max(0, samplePoints[sp]).toFixed(2));
                    }
                    probeArgs.push('-i', mediaPath);
                    filterInputs.push('[' + sp + ':v:0]trim=end_frame=1,setpts=PTS-STARTPTS,scale=640:-2,format=yuv420p[p' + sp + ']');
                }

                var lumRes;
                if (samplePoints.length === 1) {
                    lumRes = await execFileAsync(bins.ffmpeg, probeArgs.concat([
                        '-an', '-dn', '-sn',
                        '-map', '0:v:0',
                        '-vf', 'scale=640:-2,format=yuv420p,signalstats,metadata=print:file=-',
                        '-frames:v', '1',
                        '-f', 'null', '-'
                    ]), 15000);
                } else {
                    var multiFilter = filterInputs.join(';') + ';' +
                        samplePoints.map(function (_, ix) { return '[p' + ix + ']'; }).join('') +
                        'concat=n=' + samplePoints.length + ':v=1:a=0,signalstats,metadata=print:file=-';
                    lumRes = await execFileAsync(bins.ffmpeg, probeArgs.concat([
                        '-an', '-dn', '-sn',
                        '-filter_complex', multiFilter,
                        '-frames:v', String(samplePoints.length),
                        '-f', 'null', '-'
                    ]), 15000);
                }

                var combinedOut = (lumRes.stdout || '') + '\n' + (lumRes.stderr || '');
                function avgMatches(re, fallback) {
                    var vals = [];
                    var m;
                    while ((m = re.exec(combinedOut)) !== null) {
                        var v = parseFloat(m[1]);
                        if (isFinite(v)) vals.push(v);
                    }
                    if (vals.length === 0) return fallback;
                    var sum = vals.reduce(function (a, b) { return a + b; }, 0);
                    return Number((sum / vals.length).toFixed(2));
                }

                info.luminanceYavg = avgMatches(/lavfi\.signalstats\.YAVG=([0-9.]+)/g, 126);
                info.luminanceYlow = avgMatches(/lavfi\.signalstats\.YLOW=([0-9.]+)/g, 32);
                info.luminanceYhigh = avgMatches(/lavfi\.signalstats\.YHIGH=([0-9.]+)/g, 205);
                info.uAvg = avgMatches(/lavfi\.signalstats\.UAVG=([0-9.]+)/g, 128);
                info.vAvg = avgMatches(/lavfi\.signalstats\.VAVG=([0-9.]+)/g, 128);
                info.saturationAvg = avgMatches(/lavfi\.signalstats\.SATAVG=([0-9.]+)/g, 24);

                // Compute dynamic range + spatial contrast sharpness proxy from YHIGH-YLOW & native resolution
                var dynSpread = Math.max(0, info.luminanceYhigh - info.luminanceYlow);
                var resFactor = Math.min(1.45, Math.max(0.65, Math.min(info.rawWidth || 1920, info.rawHeight || 1080) / 1080));
                var yBitBonus = info.is10BitOrHigher ? 4 : 0;
                info.sharpnessScore = Number(Math.min(100, Math.max(5, (dynSpread * 0.34 * resFactor) + yBitBonus)).toFixed(1));

                if (info.sharpnessScore >= 52 && Math.max(info.rawWidth, info.rawHeight) >= 2500) info.qualityGrade = 'ultra_sharp';
                else if (info.sharpnessScore >= 26) info.qualityGrade = 'good';
                else if (info.sharpnessScore >= 14) info.qualityGrade = 'soft_needs_sharpen';
                else info.qualityGrade = 'low_quality';

                if (info.luminanceYavg < 74) info.exposureClass = 'underexposed';
                else if (info.luminanceYavg > 196) info.exposureClass = 'overexposed';
                else info.exposureClass = 'balanced';

                // Chrominance color cast relative to 8-bit neutral (U=128, V=128)
                var uDelta = info.uAvg - 128.0; // +U = Blue/Cool, -U = Yellow/Warm
                var vDelta = info.vAvg - 128.0; // +V = Red/Warm,  -V = Cyan/Cool
                var warmIndex = vDelta - uDelta;
                if (warmIndex > 4.2) info.colorCast = 'warm';
                else if (warmIndex < -4.2) info.colorCast = 'cool';
                else info.colorCast = 'neutral';
            } catch (_) {}
        }
        return info;
    }

    function _computeResolutionSafeZoom(rawW, rawH, seqW, seqH, isStillPhoto) {
        var sW = Math.max(320, Number(seqW) || 1920);
        var sH = Math.max(320, Number(seqH) || 1080);
        var rW = Math.max(1, Number(rawW) || sW);
        var rH = Math.max(1, Number(rawH) || sH);

        // Cover scale in Premiere Pro Motion.Scale units (100 = 1:1 native pixels on sequence)
        var coverScalePct = Number((Math.max(sW / rW, sH / rH) * 100).toFixed(2));
        var pixelHeadroomRatio = Math.min(rW / sW, rH / sH);

        var maxSafeZoomPct = 12;
        if (isStillPhoto) {
            maxSafeZoomPct = pixelHeadroomRatio >= 1.3 ? 28 : (pixelHeadroomRatio >= 1.0 ? 18 : 12);
        } else if (pixelHeadroomRatio >= 1.85) {
            // 4K (3840x2160 or 2160x3840) inside 1080p sequence -> lossless +35% punch-in
            maxSafeZoomPct = 35;
        } else if (pixelHeadroomRatio >= 1.3) {
            // 2.7K / 1440p inside 1080p -> +24%
            maxSafeZoomPct = 24;
        } else if (pixelHeadroomRatio >= 0.95) {
            // 1080p inside 1080p -> capped at +15% to preserve crisp detail
            maxSafeZoomPct = 15;
        } else {
            // 720p or smaller upscaled into 1080p -> gentle +8% max
            maxSafeZoomPct = 8;
        }

        return {
            coverScalePct: coverScalePct,
            pixelHeadroomRatio: Number(pixelHeadroomRatio.toFixed(3)),
            maxSafeZoomPct: maxSafeZoomPct
        };
    }

    function _overlapsSpeechRange(startSec, endSec, ranges) {
        if (!Array.isArray(ranges) || ranges.length === 0) return false;
        for (var i = 0; i < ranges.length; i++) {
            var r = ranges[i];
            if (!r) continue;
            var rs = Number(r.start) || 0;
            var re = Number(r.end) || 0;
            var ov = Math.min(endSec, re) - Math.max(startSec, rs);
            if (ov >= 0.16) return true;
        }
        return false;
    }

    /**
     * Maps timeline-anchored speech tokens/captions into clip-local utterance windows [sourceIn .. sourceOut],
     * automatically trimming dead pre-roll/post-roll camera setup air and splitting internal silences > 1.35s.
     */
    function _computeClipUtteranceWindows(cStart, cEnd, cIn, cOut, speechRanges) {
        if (!Array.isArray(speechRanges) || speechRanges.length === 0) {
            return { wordCount: 0, totalSpeechSec: 0, windows: [], previewText: '' };
        }
        var localHits = [];
        var wordsText = [];
        for (var i = 0; i < speechRanges.length; i++) {
            var r = speechRanges[i];
            if (!r) continue;
            var rs = Number(r.start) || 0;
            var re = Math.max(rs + 0.06, Number(r.end) || (rs + 0.25));
            var ovS = Math.max(cStart, rs);
            var ovE = Math.min(cEnd, re);
            if (ovE - ovS < 0.05) continue;
            var txt = String(r.text || r.word || '').trim();
            if (!txt) continue;
            var tokCount = txt.split(/\s+/).filter(Boolean).length;
            wordsText.push(txt);
            var spkRaw = (r.speaker_id !== undefined ? r.speaker_id : (r.speakerId !== undefined ? r.speakerId : r.speaker));
            localHits.push({
                sIn: cIn + Math.max(0, ovS - cStart),
                sOut: Math.min(cOut, cIn + Math.max(0.08, ovE - cStart)),
                tokens: Math.max(1, tokCount),
                text: txt,
                speakerId: (spkRaw === undefined || spkRaw === null) ? '' : String(spkRaw)
            });
        }
        if (localHits.length === 0) {
            return { wordCount: 0, totalSpeechSec: 0, windows: [], previewText: '' };
        }
        localHits.sort(function (a, b) { return a.sIn - b.sIn; });
        var totalWords = 0;
        var merged = [];
        for (var h = 0; h < localHits.length; h++) {
            var hit = localHits[h];
            totalWords += hit.tokens;
            var padIn = Math.max(cIn, hit.sIn - 0.18);
            var padOut = Math.min(cOut, hit.sOut + 0.24);
            var prevW = merged.length > 0 ? merged[merged.length - 1] : null;
            // B8: a speaker change starts a new utterance window (interviewer vs. guest stay separable)
            var spkChanged = Boolean(prevW && hit.speakerId && prevW.speakerId && hit.speakerId !== prevW.speakerId);
            if (!prevW || spkChanged || padIn - prevW.sourceOut > 1.35) {
                merged.push({ sourceIn: padIn, sourceOut: padOut, texts: [hit.text], speakerId: hit.speakerId, spkCounts: {} });
                if (hit.speakerId) merged[merged.length - 1].spkCounts[hit.speakerId] = hit.tokens;
            } else {
                prevW.sourceOut = Math.max(prevW.sourceOut, padOut);
                prevW.texts.push(hit.text);
                if (hit.speakerId) {
                    prevW.spkCounts[hit.speakerId] = (prevW.spkCounts[hit.speakerId] || 0) + hit.tokens;
                    if (!prevW.speakerId) prevW.speakerId = hit.speakerId;
                }
            }
        }
        var cleanWindows = [];
        var speechSec = 0;
        for (var m = 0; m < merged.length; m++) {
            var w = merged[m];
            var wDur = w.sourceOut - w.sourceIn;
            if (wDur < 0.65 && (cOut - cIn) >= 1.2) {
                w.sourceOut = Math.min(cOut, w.sourceIn + 0.9);
                wDur = w.sourceOut - w.sourceIn;
            }
            if (wDur >= 0.45) {
                cleanWindows.push({
                    sourceIn: Number(w.sourceIn.toFixed(3)),
                    sourceOut: Number(w.sourceOut.toFixed(3)),
                    durationSec: Number(wDur.toFixed(3)),
                    text: (w.texts || []).join(' ').trim(),
                    speakerId: w.speakerId || ''
                });
                speechSec += wDur;
            }
        }
        return {
            wordCount: totalWords,
            totalSpeechSec: Number(speechSec.toFixed(3)),
            windows: cleanWindows,
            previewText: wordsText.join(' ').slice(0, 220)
        };
    }

    async function probeAndClassifyTimelineAssets(rawSnapshot, options) {
        var opts = options || {};
        var snap = rawSnapshot || {};
        var seqW = Number(snap.seqWidth) || 1920;
        var seqH = Number(snap.seqHeight) || 1080;
        var vClips = Array.isArray(snap.videoClips) ? snap.videoClips : [];
        var aClips = Array.isArray(snap.audioClips) ? snap.audioClips : [];
        var speechRanges = Array.isArray(opts.speechTimelineRanges) ? opts.speechTimelineRanges : [];
        var hasExplicitSpeechMap = speechRanges.length > 0;
        var bins = resolveFfmpegPair();

        // Deduplicate file probes by mediaPath (reuse Premiere native metadata + throttled concurrency=3 to prevent HDD head thrashing!)
        var uniqueMap = {};
        var uniqueList = [];
        var allRaw = vClips.concat(aClips);
        var isMultiClipHeavy = vClips.length >= 10;
        for (var i = 0; i < allRaw.length; i++) {
            var rawIt = allRaw[i];
            var mp = String((rawIt && rawIt.mediaPath) || '').trim();
            if (mp && !uniqueMap[mp]) {
                var cIn0 = Math.max(0, Number(rawIt.inPoint) || 0);
                var cOut0 = Math.max(cIn0 + 0.5, Number(rawIt.outPoint) || 1);
                var midSample = Math.max(0, (cIn0 + cOut0) * 0.5);
                uniqueMap[mp] = {
                    mediaPath: mp,
                    sampleTimeSec: midSample,
                    inPoint: cIn0,
                    outPoint: cOut0,
                    nativeWidth: Number(rawIt.nativeWidth) || 0,
                    nativeHeight: Number(rawIt.nativeHeight) || 0,
                    isStillImage: Boolean(rawIt.isStillImage),
                    hasLinkedAudio: Boolean(rawIt.hasLinkedAudio),
                    singlePointFast: isMultiClipHeavy,
                    probe: null
                };
                uniqueList.push(uniqueMap[mp]);
            }
        }

        var probedFilesDone = 0;
        await mapParallel(uniqueList, isMultiClipHeavy ? 3 : 6, async function (entry) {
            entry.probe = await _probeSingleMediaFile(entry.mediaPath, entry.sampleTimeSec, bins, {
                inPoint: entry.inPoint,
                outPoint: entry.outPoint,
                nativeWidth: entry.nativeWidth,
                nativeHeight: entry.nativeHeight,
                isStillImage: entry.isStillImage,
                hasLinkedAudio: entry.hasLinkedAudio,
                singlePointFast: entry.singlePointFast
            });
            probedFilesDone++;
            if (typeof opts.onProgress === 'function') {
                try { opts.onProgress(probedFilesDone, uniqueList.length, path ? path.basename(entry.mediaPath) : ''); } catch (_) {}
            }
        });

        var assets = [];
        var linkedVideoMediaAtStart = {};
        var visualMaxEndSec = 0;
        var audioMaxEndSec = 0;

        for (var vi = 0; vi < vClips.length; vi++) {
            var vc = vClips[vi];
            if (!vc) continue;
            var vPath = String(vc.mediaPath || '').trim();
            var prInfo = (uniqueMap[vPath] && uniqueMap[vPath].probe) || {
                rawWidth: seqW, rawHeight: seqH, hasVideoStream: true, hasAudioStream: Boolean(vc.hasLinkedAudio),
                isImageCodec: Boolean(vc.isStillImage || _isStillImagePath(vPath)),
                is10BitOrHigher: false, videoCodec: '',
                luminanceYavg: 126, luminanceYlow: 32, luminanceYhigh: 205,
                uAvg: 128, vAvg: 128, saturationAvg: 24,
                sharpnessScore: 28, qualityGrade: 'good', colorCast: 'neutral', exposureClass: 'balanced'
            };
            var isPhoto = Boolean(vc.isStillImage || prInfo.isImageCodec || _isStillImagePath(vPath));
            var cStart = Number(vc.start) || 0;
            var cEnd = Math.max(cStart + 0.1, Number(vc.end) || (cStart + 2.0));
            if (cEnd > visualMaxEndSec) visualMaxEndSec = cEnd;
            var cIn = Math.max(0, Number(vc.inPoint) || 0);
            var cOut = Math.max(cIn + 0.1, Number(vc.outPoint) || (cIn + (cEnd - cStart)));

            var clipDurSec = Number((cEnd - cStart).toFixed(3));
            var isMicroBlip = !isPhoto && vClips.length >= 4 && clipDurSec < 0.85;
            var hasAudio = !isPhoto && Boolean(vc.hasLinkedAudio || prInfo.hasAudioStream);
            var uttInfo = (!isPhoto && !isMicroBlip && hasExplicitSpeechMap)
                ? _computeClipUtteranceWindows(cStart, cEnd, cIn, cOut, speechRanges)
                : { wordCount: 0, totalSpeechSec: 0, windows: [], previewText: '' };

            var hasSpeech = false;
            if (!isPhoto && !isMicroBlip && hasAudio) {
                hasSpeech = hasExplicitSpeechMap
                    ? (uttInfo.wordCount >= 2 || uttInfo.totalSpeechSec >= 0.85)
                    : true;
            }

            var role = isPhoto
                ? 'still_photo'
                : (isMicroBlip ? 'accidental_blip' : (hasSpeech ? 'talking_video' : 'silent_broll_video'));
            var zoomMeta = _computeResolutionSafeZoom(prInfo.rawWidth || seqW, prInfo.rawHeight || seqH, seqW, seqH, isPhoto);

            var clipId = String(vc.clipId || ('V' + ((Number(vc.trackIndex) || 0) + 1) + '_C' + (vi + 1)));
            linkedVideoMediaAtStart[vPath + '@' + cStart.toFixed(2) + '@' + cEnd.toFixed(1)] = clipId;

            assets.push({
                clipId: clipId,
                assetRole: role,
                trackType: 'video',
                trackIndex: Number(vc.trackIndex) || 0,
                name: String(vc.name || (path ? path.basename(vPath) : clipId)),
                mediaPath: vPath,
                nodeId: String(vc.nodeId || ''),
                inPoint: Number(cIn.toFixed(3)),
                outPoint: Number(cOut.toFixed(3)),
                timelineStart: Number(cStart.toFixed(3)),
                timelineEnd: Number(cEnd.toFixed(3)),
                durationSec: clipDurSec,
                rawWidth: prInfo.rawWidth || seqW,
                rawHeight: prInfo.rawHeight || seqH,
                videoCodec: prInfo.videoCodec || '',
                is10BitOrHigher: Boolean(prInfo.is10BitOrHigher),
                isWirelessMonoMic: Boolean(vc.isWirelessMonoMic),
                orientation: (prInfo.rawHeight > prInfo.rawWidth) ? 'vertical' : ((prInfo.rawWidth > prInfo.rawHeight) ? 'landscape' : 'square'),
                coverScalePct: zoomMeta.coverScalePct,
                pixelHeadroomRatio: zoomMeta.pixelHeadroomRatio,
                maxSafeZoomPct: zoomMeta.maxSafeZoomPct,
                luminanceYavg: prInfo.luminanceYavg,
                luminanceYlow: prInfo.luminanceYlow !== undefined ? prInfo.luminanceYlow : 32,
                luminanceYhigh: prInfo.luminanceYhigh !== undefined ? prInfo.luminanceYhigh : 205,
                uAvg: prInfo.uAvg !== undefined ? prInfo.uAvg : 128,
                vAvg: prInfo.vAvg !== undefined ? prInfo.vAvg : 128,
                saturationAvg: prInfo.saturationAvg,
                sharpnessScore: prInfo.sharpnessScore !== undefined ? prInfo.sharpnessScore : 28,
                qualityGrade: prInfo.qualityGrade || 'good',
                colorCast: prInfo.colorCast || 'neutral',
                exposureClass: prInfo.exposureClass,
                hasAudioStream: hasAudio,
                hasSpokenDialogue: hasSpeech,
                spokenWordCount: uttInfo.wordCount,
                utteranceWindows: uttInfo.windows,
                transcriptPreview: uttInfo.previewText
            });
        }

        // Classify standalone voiceover / dialogue / soundtrack audio clips not already represented by a linked video clip
        for (var ai = 0; ai < aClips.length; ai++) {
            var ac = aClips[ai];
            if (!ac) continue;
            var aPath = String(ac.mediaPath || '').trim();
            var aStart = Number(ac.start) || 0;
            var aEnd = Math.max(aStart + 0.1, Number(ac.end) || (aStart + 2.0));
            if (aEnd > audioMaxEndSec) audioMaxEndSec = aEnd;
            if (linkedVideoMediaAtStart[aPath + '@' + aStart.toFixed(2) + '@' + aEnd.toFixed(1)]) continue;
            var aProbe = (uniqueMap[aPath] && uniqueMap[aPath].probe) || { hasVideoStream: false, hasAudioStream: true };
            if (aProbe.hasVideoStream && !_isAudioOnlyPath(aPath)) {
                var dupVid = assets.some(function (x) {
                    return x.mediaPath === aPath && Math.abs(x.timelineStart - aStart) < 0.15 && Math.abs(x.timelineEnd - aEnd) < 1.0;
                });
                if (dupVid) continue;
            }
            var aId = String(ac.clipId || ('A' + ((Number(ac.trackIndex) || 0) + 1) + '_VO' + (ai + 1)));
            var overhangsVisual = visualMaxEndSec > 0 && (aEnd > visualMaxEndSec + 2.0);
            assets.push({
                clipId: aId,
                assetRole: 'voiceover_audio',
                trackType: 'audio',
                trackIndex: Number(ac.trackIndex) || 0,
                name: String(ac.name || (path ? path.basename(aPath) : aId)),
                mediaPath: aPath,
                nodeId: String(ac.nodeId || ''),
                inPoint: Number((Number(ac.inPoint) || 0).toFixed(3)),
                outPoint: Number((Number(ac.outPoint) || (aEnd - aStart)).toFixed(3)),
                timelineStart: Number(aStart.toFixed(3)),
                timelineEnd: Number(aEnd.toFixed(3)),
                durationSec: Number((aEnd - aStart).toFixed(3)),
                overhangsVisualTimeline: overhangsVisual,
                rawWidth: 0,
                rawHeight: 0,
                orientation: 'audio',
                coverScalePct: 100,
                pixelHeadroomRatio: 1,
                maxSafeZoomPct: 0,
                luminanceYavg: 0,
                uAvg: 128,
                vAvg: 128,
                saturationAvg: 0,
                sharpnessScore: 0,
                qualityGrade: 'audio',
                colorCast: 'n/a',
                exposureClass: 'n/a',
                hasAudioStream: true,
                hasSpokenDialogue: hasExplicitSpeechMap ? _overlapsSpeechRange(aStart, Math.min(aEnd, visualMaxEndSec || aEnd), speechRanges) : true
            });
        }

        if (audioMaxEndSec === 0 && visualMaxEndSec > 0) {
            for (var avCheck = 0; avCheck < assets.length; avCheck++) {
                if (assets[avCheck].trackType === 'video' && assets[avCheck].hasAudioStream && assets[avCheck].timelineEnd > audioMaxEndSec) {
                    audioMaxEndSec = assets[avCheck].timelineEnd;
                }
            }
        }

        // Compute Sequence Reference Color & Exposure Anchor for Cross-Clip Shot Matching (توحيد الألوان والإضاءة)
        var visualOnly = assets.filter(function (a) { return a.trackType === 'video'; });
        var anchorPool = visualOnly.filter(function (a) { return a.exposureClass === 'balanced'; });
        if (anchorPool.length === 0) anchorPool = visualOnly;

        function medianOf(arr, fallback) {
            if (!arr || arr.length === 0) return fallback;
            var sorted = arr.slice().sort(function (x, y) { return x - y; });
            var mid = Math.floor(sorted.length / 2);
            return sorted.length % 2 !== 0 ? sorted[mid] : Number(((sorted[mid - 1] + sorted[mid]) * 0.5).toFixed(2));
        }

        var medY = medianOf(anchorPool.map(function (a) { return a.luminanceYavg || 126; }), 126);
        var medU = medianOf(anchorPool.map(function (a) { return a.uAvg !== undefined ? a.uAvg : 128; }), 128);
        var medV = medianOf(anchorPool.map(function (a) { return a.vAvg !== undefined ? a.vAvg : 128; }), 128);
        var medSat = medianOf(anchorPool.map(function (a) { return a.saturationAvg || 24; }), 24);
        var medSharp = medianOf(anchorPool.map(function (a) { return a.sharpnessScore || 28; }), 28);

        // Blend sequence median gently toward cinema neutral (Y=128, U=128, V=128) so an entire overly-blue shoot still neutralizes cleanly
        var sequenceColorAnchor = {
            targetYavg: Number((medY * 0.55 + 128.0 * 0.45).toFixed(2)),
            targetUavg: Number((medU * 0.35 + 128.0 * 0.65).toFixed(2)),
            targetVavg: Number((medV * 0.35 + 128.0 * 0.65).toFixed(2)),
            targetSatAvg: Number(Math.max(18, Math.min(55, medSat)).toFixed(2)),
            medianSharpness: Number(medSharp.toFixed(1))
        };

        var counts = {
            talking_video: assets.filter(function (a) { return a.assetRole === 'talking_video'; }).length,
            silent_broll_video: assets.filter(function (a) { return a.assetRole === 'silent_broll_video'; }).length,
            still_photo: assets.filter(function (a) { return a.assetRole === 'still_photo'; }).length,
            voiceover_audio: assets.filter(function (a) { return a.assetRole === 'voiceover_audio'; }).length,
            accidental_blip: assets.filter(function (a) { return a.assetRole === 'accidental_blip'; }).length
        };

        var hasOverhangingAudio = Boolean(visualMaxEndSec > 0 && audioMaxEndSec > (visualMaxEndSec + 2.0));

        return {
            sequenceId: String(snap.sequenceId || ''),
            sequenceName: String(snap.sequenceName || 'Active_Sequence'),
            seqWidth: seqW,
            seqHeight: seqH,
            durationSec: Number(snap.durationSec) || Math.max(visualMaxEndSec, audioMaxEndSec) || 0,
            visualDurationSec: Number(visualMaxEndSec.toFixed(3)),
            audioDurationSec: Number(audioMaxEndSec.toFixed(3)),
            hasOverhangingAudio: hasOverhangingAudio,
            overhangingAudioDeltaSec: hasOverhangingAudio ? Number((audioMaxEndSec - visualMaxEndSec).toFixed(3)) : 0,
            sequenceColorAnchor: sequenceColorAnchor,
            hasSpokenDialogue: (counts.talking_video + counts.voiceover_audio) > 0 || speechRanges.length > 0,
            counts: counts,
            assets: assets
        };
    }

    // ========================================================================
    // 4. HEADLESS FFMPEG 720P PROXY MP4 + 720P STORYBOARD CONTACT SHEETS
    // ========================================================================
    function _compute720pDimensions(seqW, seqH) {
        var w = Math.max(320, Number(seqW) || 1920);
        var h = Math.max(320, Number(seqH) || 1080);
        if (w >= h) {
            var outW = Math.round((w / h) * 720);
            if (outW % 2 !== 0) outW += 1;
            return { width: outW, height: 720 };
        }
        var outH = Math.round((h / w) * 720);
        if (outH % 2 !== 0) outH += 1;
        return { width: 720, height: outH };
    }

    function _resolveFastSsdTempRoot() {
        try {
            var proc = nodeReq('process');
            var localApp = proc && proc.env && proc.env.LOCALAPPDATA;
            if (localApp && path && fs) {
                var cTmp = path.join(localApp, 'Temp');
                if (fs.existsSync(cTmp)) return cTmp;
            }
        } catch (_) {}
        return (os && typeof os.tmpdir === 'function') ? os.tmpdir() : '.';
    }

    /**
     * Computes adaptive multi-window proxy slices for any clip (from 1.5s B-Roll up to 555s+ 4K DJI continuous takes)
     * so long clips sample distributed windows across their ENTIRE [inPoint..outPoint] span while 30+ clip event
     * timelines stay within a compact <= 45s total 720p proxy budget.
     */
    function computeAdaptiveProxyWindows(asset, totalVisualCount, totalVisualDurSec, maxSegmentOverrideSec) {
        var nAssets = Math.max(1, Number(totalVisualCount) || 1);
        var cIn = Math.max(0, Number(asset && asset.inPoint) || 0);
        var rawDur = Math.max(0.4, Number(asset && asset.durationSec) || ((Number(asset && asset.outPoint) || (cIn + 2.0)) - cIn));
        var isPhoto = Boolean(asset && asset.assetRole === 'still_photo');

        if (isPhoto) {
            var photoDur = nAssets >= 16 ? 0.9 : (nAssets >= 8 ? 1.2 : 1.8);
            return [{ windowIndex: 0, sourceIn: 0, duration: Number(Math.min(photoDur, rawDur).toFixed(2)) }];
        }

        // Total proxy target budget across the whole timeline: ~36-44s max
        var targetTotalBudgetSec = nAssets === 1 ? 16.0 : (nAssets <= 6 ? 28.0 : 42.0);
        var perClipBudgetSec = maxSegmentOverrideSec
            ? Math.min(Number(maxSegmentOverrideSec), Math.max(1.1, targetTotalBudgetSec / nAssets))
            : Math.max(1.15, Math.min(14.0, targetTotalBudgetSec / nAssets));

        // Short clip fits in a single window
        if (rawDur <= Math.max(14.0, perClipBudgetSec * 1.6)) {
            var singleDur = Math.max(0.5, Math.min(perClipBudgetSec, rawDur));
            var startOffset = (rawDur > singleDur * 1.8) ? Math.max(0, (rawDur - singleDur) * 0.25) : 0;
            return [{
                windowIndex: 0,
                sourceIn: Number((cIn + startOffset).toFixed(2)),
                duration: Number(singleDur.toFixed(2))
            }];
        }

        // Long continuous take (e.g. 60s, 103.8s, or 555.5s DJI clip!): distribute 2..5 windows from 0% to 92%!
        var winCount = rawDur >= 240 ? (nAssets <= 3 ? 5 : 3) : (rawDur >= 45 ? (nAssets <= 8 ? 4 : 2) : 2);
        if (perClipBudgetSec < 2.0 && winCount > 2) winCount = 2;
        var eachWinDur = Math.max(0.85, Math.min(3.2, perClipBudgetSec / winCount));
        var windows = [];
        for (var w = 0; w < winCount; w++) {
            var frac = winCount === 1 ? 0 : (w / (winCount - 1)) * 0.90;
            var wStart = cIn + Math.min(Math.max(0, rawDur - eachWinDur), rawDur * frac);
            windows.push({
                windowIndex: w,
                sourceIn: Number(wStart.toFixed(2)),
                duration: Number(eachWinDur.toFixed(2))
            });
        }
        return windows;
    }

    async function build720pProxyAndStoryboards(classifiedBundle, options) {
        var opts = options || {};
        var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
        var bins = resolveFfmpegPair();
        var seqW = Number(classifiedBundle && classifiedBundle.seqWidth) || 1920;
        var seqH = Number(classifiedBundle && classifiedBundle.seqHeight) || 1080;
        var dim720 = _compute720pDimensions(seqW, seqH);
        var workDir = opts.tempDir || fs.mkdtempSync(path.join(_resolveFastSsdTempRoot(), 'anyheroespro_720p_proxy_'));
        if (!fs.existsSync(workDir)) fs.mkdirSync(workDir, { recursive: true });

        var visualAssets = ((classifiedBundle && classifiedBundle.assets) || []).filter(function (a) {
            return a && a.trackType === 'video' && a.mediaPath && fs.existsSync(a.mediaPath);
        });
        if (visualAssets.length === 0) {
            throw new Error('لا توجد مقاطع فيديو أو صور مرئية صالحة على التايم لاين لبناء بروكسي 720p.');
        }

        var vfScalePad = 'scale=' + dim720.width + ':' + dim720.height + ':force_original_aspect_ratio=decrease,pad=' +
            dim720.width + ':' + dim720.height + ':(ow-iw)/2:(oh-ih)/2:black,setsar=1,format=yuv420p';

        var totalVisualDur = Number(classifiedBundle.visualDurationSec || classifiedBundle.durationSec) || 30;
        var heavyMultiClipMode = visualAssets.length >= 10 || visualAssets.some(function (a) {
            return Boolean(a.is10BitOrHigher) && Math.max(a.rawWidth || 0, a.rawHeight || 0) >= 2500 && ((Number(a.durationSec) || 0) >= 15 || visualAssets.length >= 4);
        });

        var proxyCursorSec = 0;
        var proxyTimelineMap = [];
        var completedClips = 0;

        // 4A. Encode per-asset normalized 720p MP4 proxy segments + keyframe JPEGs in parallel (100% Drop-Frame Timecode Immune!)
        var segTasks = await mapParallel(visualAssets, heavyMultiClipMode ? 6 : 4, async function (asset, idx) {
            var windows = computeAdaptiveProxyWindows(asset, visualAssets.length, totalVisualDur, opts.maxSegmentProxySec);
            var extractedFrames = [];
            var windowSegments = [];

            // Extract distributed keyframes first via fast I-frame seek (-skip_frame nokey)
            var kfPoints = [];
            for (var wi = 0; wi < windows.length; wi++) {
                kfPoints.push(windows[wi].sourceIn + (asset.assetRole === 'still_photo' ? 0 : Math.min(0.2, windows[wi].duration * 0.25)));
            }
            if (windows.length === 1 && asset.assetRole !== 'still_photo' && asset.durationSec >= 4.0 && visualAssets.length <= 14) {
                kfPoints.push(asset.inPoint + asset.durationSec * 0.55);
                kfPoints.push(Math.max(asset.inPoint, asset.outPoint - 0.2));
            }

            for (var fi = 0; fi < kfPoints.length; fi++) {
                var fPath = path.join(workDir, 'frame_' + String(idx).padStart(3, '0') + '_' + fi + '.jpg');
                var kfArgs = ['-nostdin', '-y', '-hide_banner', '-loglevel', 'error'];
                if (asset.assetRole !== 'still_photo') {
                    kfArgs.push('-noaccurate_seek', '-ss', Math.max(0, kfPoints[fi]).toFixed(2));
                }
                kfArgs.push(
                    '-i', asset.mediaPath,
                    '-an', '-dn', '-sn',
                    '-map', '0:v:0',
                    '-vf', vfScalePad,
                    '-frames:v', '1', '-q:v', '5',
                    fPath
                );
                try {
                    await execFileAsync(bins.ffmpeg, kfArgs, 15000);
                    if (fs.existsSync(fPath)) {
                        extractedFrames.push({
                            framePath: fPath,
                            clipId: asset.clipId,
                            assetRole: asset.assetRole,
                            sourceTimeSec: Number(kfPoints[fi].toFixed(2)),
                            rawResolution: asset.rawWidth + 'x' + asset.rawHeight
                        });
                    }
                } catch (_) {}
            }

            // Build normalized 720p proxy MP4 window(s) — ALWAYS passing `-dn -map_metadata -1 -write_tmcd 0`
            // so 29.97/59.94fps DJI OsmoPocket3 / Mavic SMPTE Drop-Frame Timecode NEVER conflicts with 12/15fps proxy!
            if (heavyMultiClipMode && extractedFrames.length > 0) {
                // Turbo Keyframe-Proxy mode for large 28+ 3K/4K 10-bit HEVC DJI timelines (< 0.35s per clip instead of 12s!)
                for (var hwi = 0; hwi < windows.length; hwi++) {
                    var hw = windows[hwi];
                    var srcImg = (extractedFrames[hwi] && extractedFrames[hwi].framePath) || extractedFrames[0].framePath;
                    var hSegPath = path.join(workDir, 'seg_' + String(idx).padStart(3, '0') + '_' + hwi + '.mp4');
                    await execFileAsync(bins.ffmpeg, [
                        '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
                        '-loop', '1', '-t', hw.duration.toFixed(2), '-i', srcImg,
                        '-f', 'lavfi', '-t', hw.duration.toFixed(2), '-i', 'anullsrc=channel_layout=mono:sample_rate=16000',
                        '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
                        '-vf', 'fps=12,format=yuv420p',
                        '-map', '0:v:0', '-map', '1:a:0',
                        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-b:a', '48k', '-ar', '16000', '-ac', '1',
                        '-shortest',
                        hSegPath
                    ], 25000);
                    windowSegments.push({ segPath: hSegPath, segDur: hw.duration, sourceIn: hw.sourceIn, sourceOut: Number((hw.sourceIn + hw.duration).toFixed(2)) });
                }
            } else {
                for (var mwi = 0; mwi < windows.length; mwi++) {
                    var mw = windows[mwi];
                    var segPath = path.join(workDir, 'seg_' + String(idx).padStart(3, '0') + '_' + mwi + '.mp4');
                    var ffArgs = ['-nostdin', '-y', '-hide_banner', '-loglevel', 'error'];
                    if (asset.assetRole === 'still_photo') {
                        ffArgs.push(
                            '-loop', '1', '-t', mw.duration.toFixed(2), '-i', asset.mediaPath,
                            '-f', 'lavfi', '-t', mw.duration.toFixed(2), '-i', 'anullsrc=channel_layout=mono:sample_rate=16000',
                            '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
                            '-vf', vfScalePad + ',fps=15',
                            '-map', '0:v:0', '-map', '1:a:0'
                        );
                    } else if (asset.hasAudioStream) {
                        ffArgs.push(
                            '-ss', String(mw.sourceIn || 0), '-t', mw.duration.toFixed(2), '-i', asset.mediaPath,
                            '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
                            '-vf', vfScalePad + ',fps=15',
                            '-af', 'aresample=16000,pan=mono|c0=c0',
                            '-map', '0:v:0', '-map', '0:a:0?'
                        );
                    } else {
                        ffArgs.push(
                            '-ss', String(mw.sourceIn || 0), '-t', mw.duration.toFixed(2), '-i', asset.mediaPath,
                            '-f', 'lavfi', '-t', mw.duration.toFixed(2), '-i', 'anullsrc=channel_layout=mono:sample_rate=16000',
                            '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
                            '-vf', vfScalePad + ',fps=15',
                            '-map', '0:v:0', '-map', '1:a:0'
                        );
                    }
                    ffArgs.push(
                        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '29', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-b:a', '48k', '-ar', '16000', '-ac', '1',
                        '-shortest',
                        segPath
                    );
                    try {
                        await execFileAsync(bins.ffmpeg, ffArgs, 60000);
                    } catch (_segErr) {
                        // Resilient fallback: encode from extracted keyframe + silent audio so a corrupt stream never aborts the whole event
                        var fbSrc = (extractedFrames[0] && extractedFrames[0].framePath) || asset.mediaPath;
                        await execFileAsync(bins.ffmpeg, [
                            '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
                            '-loop', '1', '-t', mw.duration.toFixed(2), '-i', fbSrc,
                            '-f', 'lavfi', '-t', mw.duration.toFixed(2), '-i', 'anullsrc=channel_layout=mono:sample_rate=16000',
                            '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
                            '-vf', vfScalePad + ',fps=15',
                            '-map', '0:v:0', '-map', '1:a:0',
                            '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30', '-pix_fmt', 'yuv420p',
                            '-c:a', 'aac', '-b:a', '48k', '-ar', '16000', '-ac', '1',
                            '-shortest',
                            segPath
                        ], 25000);
                    }
                    windowSegments.push({ segPath: segPath, segDur: mw.duration, sourceIn: mw.sourceIn, sourceOut: Number((mw.sourceIn + mw.duration).toFixed(2)) });
                }
            }

            completedClips++;
            if (onProgress) {
                try { onProgress(completedClips, visualAssets.length, asset.name || asset.clipId); } catch (_) {}
            }

            return {
                asset: asset,
                windowSegments: windowSegments,
                frames: extractedFrames
            };
        });

        // 4B. Concatenate normalized 720p segments into timeline_proxy_720p.mp4
        var concatTxtPath = path.join(workDir, 'proxy_concat.txt');
        var concatLines = [];
        var allFrames = [];
        for (var s = 0; s < segTasks.length; s++) {
            var stItem = segTasks[s];
            var wSegs = stItem.windowSegments || [];
            for (var wsIdx = 0; wsIdx < wSegs.length; wsIdx++) {
                var wSeg = wSegs[wsIdx];
                var escapedSeg = wSeg.segPath.replace(/\\/g, '/').replace(/'/g, "'\\''");
                concatLines.push("file '" + escapedSeg + "'");
                proxyTimelineMap.push({
                    clipId: stItem.asset.clipId,
                    windowIndex: wsIdx,
                    windowsTotalForClip: wSegs.length,
                    assetRole: stItem.asset.assetRole,
                    proxyStartSec: Number(proxyCursorSec.toFixed(2)),
                    proxyEndSec: Number((proxyCursorSec + wSeg.segDur).toFixed(2)),
                    sampledSourceWindowIn: wSeg.sourceIn,
                    sampledSourceWindowOut: wSeg.sourceOut,
                    originalSourceIn: stItem.asset.inPoint,
                    originalSourceOut: stItem.asset.outPoint,
                    originalTimelineStart: stItem.asset.timelineStart,
                    originalTimelineEnd: stItem.asset.timelineEnd,
                    nativeResolution: stItem.asset.rawWidth + 'x' + stItem.asset.rawHeight,
                    maxSafeZoomPct: stItem.asset.maxSafeZoomPct,
                    luminanceYavg: stItem.asset.luminanceYavg,
                    uAvg: stItem.asset.uAvg,
                    vAvg: stItem.asset.vAvg,
                    sharpnessScore: stItem.asset.sharpnessScore,
                    qualityGrade: stItem.asset.qualityGrade,
                    colorCast: stItem.asset.colorCast,
                    exposureClass: stItem.asset.exposureClass
                });
                proxyCursorSec += wSeg.segDur;
            }
            for (var kf = 0; kf < stItem.frames.length; kf++) allFrames.push(stItem.frames[kf]);
        }
        fs.writeFileSync(concatTxtPath, concatLines.join('\n'), 'utf8');

        var proxyVideoPath = path.join(workDir, 'timeline_proxy_720p.mp4');
        await execFileAsync(bins.ffmpeg, [
            '-nostdin', '-y', '-hide_banner', '-loglevel', 'error',
            '-f', 'concat', '-safe', '0', '-i', concatTxtPath,
            '-dn', '-map_metadata', '-1', '-write_tmcd', '0',
            '-c', 'copy',
            '-movflags', '+faststart',
            proxyVideoPath
        ], 45000);

        // 4C. Tile keyframes into 720p Storyboard Contact Sheets (up to 9 frames per 3x3 720p sheet)
        var storyboardPaths = [];
        var framesPerSheet = 9;
        var sheetFrameLedger = [];
        for (var p = 0; p < allFrames.length; p += framesPerSheet) {
            var batch = allFrames.slice(p, p + framesPerSheet);
            var sheetIdx = storyboardPaths.length + 1;
            var sheetPath = path.join(workDir, 'storyboard_720p_sheet_' + sheetIdx + '.jpg');

            var cols = batch.length <= 1 ? 1 : (batch.length <= 4 ? 2 : 3);
            var rows = Math.ceil(batch.length / cols);
            var cellW = Math.floor(dim720.width / cols);
            var cellH = Math.floor(dim720.height / rows);
            if (cellW % 2 !== 0) cellW -= 1;
            if (cellH % 2 !== 0) cellH -= 1;

            var tileInputs = ['-y', '-hide_banner', '-loglevel', 'error'];
            var filterParts = [];
            var xstackInputs = [];
            for (var bi = 0; bi < batch.length; bi++) {
                tileInputs.push('-i', batch[bi].framePath);
                filterParts.push('[' + bi + ':v]scale=' + cellW + ':' + cellH + ':force_original_aspect_ratio=decrease,pad=' + cellW + ':' + cellH + ':(ow-iw)/2:(oh-ih)/2:black[c' + bi + ']');
                xstackInputs.push('[c' + bi + ']');
            }
            // Pad missing grid cells with black if needed for xstack / or build clean xstack coordinates
            var finalFilter = '';
            if (batch.length === 1) {
                finalFilter = '[0:v]scale=' + dim720.width + ':' + dim720.height + ':force_original_aspect_ratio=decrease,pad=' + dim720.width + ':' + dim720.height + ':(ow-iw)/2:(oh-ih)/2:black[vout]';
            } else {
                var layoutCoords = [];
                for (var li = 0; li < batch.length; li++) {
                    var r = Math.floor(li / cols);
                    var c = li % cols;
                    layoutCoords.push((c * cellW) + '_' + (r * cellH));
                }
                finalFilter = filterParts.join(';') + ';' + xstackInputs.join('') +
                    'xstack=inputs=' + batch.length + ':layout=' + layoutCoords.join('|') + ':fill=black,' +
                    'scale=' + dim720.width + ':' + dim720.height + '[vout]';
            }

            tileInputs.push('-filter_complex', finalFilter, '-map', '[vout]', '-frames:v', '1', '-q:v', '4', sheetPath);
            await execFileAsync(bins.ffmpeg, tileInputs, 25000);
            storyboardPaths.push(sheetPath);

            sheetFrameLedger.push({
                sheetIndex: sheetIdx,
                gridLayout: cols + 'x' + rows,
                cellsReadingOrderLeftToRightTopToBottom: batch.map(function (bf, cellIdx) {
                    return {
                        cellNumber: cellIdx + 1,
                        clipId: bf.clipId,
                        assetRole: bf.assetRole,
                        sourceTimeSec: bf.sourceTimeSec,
                        nativeResolution: bf.rawResolution
                    };
                })
            });
        }

        var geometryManifest = {
            sequenceName: classifiedBundle.sequenceName,
            sequenceMasterResolution: seqW + 'x' + seqH,
            uploadedProxyResolution: dim720.width + 'x' + dim720.height,
            visualDurationSec: classifiedBundle.visualDurationSec || classifiedBundle.durationSec || 0,
            audioDurationSec: classifiedBundle.audioDurationSec || 0,
            hasOverhangingAudio: Boolean(classifiedBundle.hasOverhangingAudio),
            overhangingAudioDeltaSec: classifiedBundle.overhangingAudioDeltaSec || 0,
            sequenceColorAnchor: classifiedBundle.sequenceColorAnchor || null,
            importantNotice: 'The 720p video and 720p storyboard sheets are low-bandwidth visual proxies ONLY. Premiere Pro execution runs on the TRUE native original files below — respect each asset maxSafeZoomPct and per-clip colorCast/exposureClass!',
            counts: classifiedBundle.counts,
            hasSpokenDialogue: classifiedBundle.hasSpokenDialogue,
            proxyTimelineMap: proxyTimelineMap,
            storyboardSheetsLedger: sheetFrameLedger,
            originalAssets: classifiedBundle.assets.map(function (a) {
                return {
                    clipId: a.clipId,
                    assetRole: a.assetRole,
                    name: a.name,
                    inPoint: a.inPoint,
                    outPoint: a.outPoint,
                    durationSec: a.durationSec,
                    nativeWidth: a.rawWidth,
                    nativeHeight: a.rawHeight,
                    orientation: a.orientation,
                    coverScalePct: a.coverScalePct,
                    maxSafeZoomPct: a.maxSafeZoomPct,
                    luminanceYavg: a.luminanceYavg,
                    uAvg: a.uAvg,
                    vAvg: a.vAvg,
                    sharpnessScore: a.sharpnessScore,
                    qualityGrade: a.qualityGrade,
                    colorCast: a.colorCast,
                    exposureClass: a.exposureClass,
                    hasSpokenDialogue: a.hasSpokenDialogue,
                    spokenWordCount: a.spokenWordCount || 0,
                    utteranceWindows: a.utteranceWindows || [],
                    transcriptPreview: a.transcriptPreview || ''
                };
            })
        };

        return {
            proxyVideoPath: proxyVideoPath,
            storyboardPaths: storyboardPaths,
            proxyWidth: dim720.width,
            proxyHeight: dim720.height,
            geometryManifest: geometryManifest
        };
    }

    // ========================================================================
    // 5. FAL.AI KEYSTORE RESOLVER, CDN v3 UPLOAD & MULTIMODAL PLANNER
    // ========================================================================
    function resolveFalApiKey(explicitKey) {
        if (typeof explicitKey === 'string' && explicitKey.trim()) return explicitKey.trim();
        try {
            if (typeof window !== 'undefined') {
                if (typeof window.__anyheroesproGetFalKey === 'function') {
                    var k0 = window.__anyheroesproGetFalKey();
                    if (k0 && String(k0).trim()) return String(k0).trim();
                }
                var ks = window.AnyheroesproKeystore || (window.parent && window.parent !== window && window.parent.AnyheroesproKeystore);
                if (ks && typeof ks.getFalKey === 'function') {
                    var k1 = ks.getFalKey();
                    if (k1 && String(k1).trim()) return String(k1).trim();
                }
            }
        } catch (_) {}
        try {
            var proc = nodeReq('process');
            if (proc && proc.env && proc.env.FAL_KEY && String(proc.env.FAL_KEY).trim()) {
                return String(proc.env.FAL_KEY).trim();
            }
        } catch (_) {}
        try {
            if (fs && path && os && crypto) {
                var home = os.homedir();
                var hostUser = os.hostname() + '_' + os.userInfo().username;
                var candidates = [
                    { file: path.join(home, '.anyheroespro', 'keys.enc'), seed: 'Anyheroespro_v2_' + hostUser },
                    { file: path.join(home, '.anyheroespro', 'keys.enc'), seed: 'Anyheroespro_v2_' + hostUser }
                ];
                for (var i = 0; i < candidates.length; i++) {
                    var c = candidates[i];
                    if (fs.existsSync(c.file)) {
                        var stored = JSON.parse(fs.readFileSync(c.file, 'utf8'));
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
            }
        } catch (_) {}
        return '';
    }

    function _uploadBufferToFalCdnOnce(buf, fileName, contentType, falKey) {
        return new Promise(function (resolve, reject) {
            if (!https || !urlMod || !buf || !falKey) {
                return reject(new Error('Fal.ai CDN upload prerequisites missing'));
            }
            var settled = false;
            var req = null;
            var putReq = null;
            var hardTimer = setTimeout(function () {
                finishErr(new Error('Fal CDN upload hard timeout (115s)'));
            }, 115000);

            function finishOk(urlVal) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                resolve(urlVal);
            }
            function finishErr(err) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                try { if (req) req.destroy(); } catch (_) {}
                try { if (putReq) putReq.destroy(); } catch (_) {}
                reject(err instanceof Error ? err : new Error(String(err || 'Fal CDN upload failed')));
            }

            var initBody = Buffer.from(JSON.stringify({
                file_name: fileName,
                content_type: contentType
            }), 'utf8');
            req = https.request({
                hostname: 'rest.alpha.fal.ai',
                path: '/storage/upload/initiate?storage_type=fal-cdn-v3',
                method: 'POST',
                family: 4,
                headers: {
                    'Authorization': 'Key ' + falKey,
                    'Content-Type': 'application/json',
                    'Content-Length': initBody.length,
                    'Accept-Encoding': 'identity',
                    'Connection': 'close'
                },
                timeout: 25000,
                // B20 SECURITY NOTE: TLS verification is disabled because some CEP/Windows hosts lack the Fal CA chain (corporate proxy / old OpenSSL). Kept as-is to avoid breaking uploads; re-enable (remove this line) once the host trust store is fixed.
                rejectUnauthorized: false
            }, function (res) {
                var chunks = [];
                var initHandled = false;
                res.on('data', function (c) { chunks.push(c); });

                function handleInitDone(closeOrErr) {
                    if (initHandled || settled) return;
                    var rawTxt = '';
                    try { rawTxt = Buffer.concat(chunks).toString('utf8'); } catch (_) {}
                    var initJson = null;
                    if (rawTxt && rawTxt.trim()) {
                        try { initJson = JSON.parse(rawTxt); } catch (_) { initJson = null; }
                    }
                    if (initJson && res.statusCode < 400 && initJson.upload_url && initJson.file_url) {
                        initHandled = true;
                        startPutStream(initJson);
                        return;
                    }
                    initHandled = true;
                    if (!closeOrErr) {
                        return finishErr(new Error('Fal CDN initiate HTTP ' + res.statusCode + ': ' + rawTxt.slice(0, 160)));
                    }
                    finishErr(closeOrErr instanceof Error ? closeOrErr : new Error('Fal CDN initiate closed early (' + res.statusCode + ')'));
                }

                function startPutStream(initJson) {
                    try {
                        var parsed = new urlMod.URL(initJson.upload_url);
                        putReq = https.request({
                            hostname: parsed.hostname,
                            port: parsed.port || 443,
                            path: parsed.pathname + parsed.search,
                            method: 'PUT',
                            family: 4,
                            headers: {
                                'Content-Type': contentType,
                                'Content-Length': buf.length,
                                'Accept-Encoding': 'identity',
                                'Connection': 'close'
                            },
                            timeout: 85000,
                            // B20 SECURITY NOTE: TLS verification is disabled because some CEP/Windows hosts lack the Fal CA chain (corporate proxy / old OpenSSL). Kept as-is to avoid breaking uploads; re-enable (remove this line) once the host trust store is fixed.
                            rejectUnauthorized: false
                        }, function (putRes) {
                            var putHandled = false;
                            putRes.resume();
                            function handlePutDone(putCloseOrErr) {
                                if (putHandled || settled) return;
                                putHandled = true;
                                if (putRes.statusCode >= 200 && putRes.statusCode < 300) {
                                    return finishOk(initJson.file_url);
                                }
                                if (putCloseOrErr instanceof Error) return finishErr(putCloseOrErr);
                                finishErr(new Error('Fal CDN PUT HTTP ' + putRes.statusCode));
                            }
                            putRes.on('end', function () { handlePutDone(null); });
                            putRes.on('close', function () { handlePutDone(new Error('Fal CDN PUT closed prematurely')); });
                            putRes.on('aborted', function () { handlePutDone(new Error('Fal CDN PUT aborted')); });
                            putRes.on('error', function (e) { handlePutDone(e); });
                        });
                        putReq.on('error', finishErr);
                        putReq.on('timeout', function () { finishErr(new Error('Fal CDN PUT timeout')); });
                        putReq.write(buf);
                        putReq.end();
                    } catch (e) {
                        finishErr(e);
                    }
                }

                res.on('end', function () { handleInitDone(null); });
                res.on('close', function () { handleInitDone(new Error('Fal CDN initiate closed prematurely')); });
                res.on('aborted', function () { handleInitDone(new Error('Fal CDN initiate aborted')); });
                res.on('error', function (e) { handleInitDone(e); });
            });
            req.on('error', finishErr);
            req.on('timeout', function () { finishErr(new Error('Fal CDN initiate timeout')); });
            req.write(initBody);
            req.end();
        });
    }

    async function _uploadBufferToFalCdn(buf, fileName, contentType, falKey) {
        if (typeof window !== 'undefined' && typeof window._uploadBufferToFalCdnStorage === 'function') {
            return window._uploadBufferToFalCdnStorage(buf, fileName, contentType, falKey);
        }
        try {
            return await _uploadBufferToFalCdnOnce(buf, fileName, contentType, falKey);
        } catch (e1) {
            if (/HTTP 4\d\d/.test(String(e1 && e1.message))) throw e1;
            return _uploadBufferToFalCdnOnce(buf, fileName, contentType, falKey);
        }
    }

    function _detectAudioOrVideoMime(filePath, fallbackMime) {
        var p = String(filePath || '').toLowerCase();
        if (/\.mp3$/.test(p)) return 'audio/mpeg';
        if (/\.wav$/.test(p)) return 'audio/wav';
        if (/\.m4a$/.test(p)) return 'audio/mp4';
        if (/\.ogg$/.test(p)) return 'audio/ogg';
        if (/\.flac$/.test(p)) return 'audio/flac';
        if (/\.aac$/.test(p)) return 'audio/aac';
        if (/\.mp4$/.test(p)) return 'video/mp4';
        if (/\.jpe?g$/.test(p)) return 'image/jpeg';
        if (/\.png$/.test(p)) return 'image/png';
        return fallbackMime || 'application/octet-stream';
    }

    async function uploadAudioFileToFalCdn(audioFilePath, falKey) {
        if (!falKey) throw new Error('مفتاح Fal.ai غير متوفر لرفع الصوت.');
        if (!audioFilePath || !fs || !fs.existsSync(audioFilePath)) {
            throw new Error('ملف الصوت غير موجود للرفع إلى Fal.ai: ' + audioFilePath);
        }
        var mime = _detectAudioOrVideoMime(audioFilePath, 'audio/mpeg');
        var baseName = path ? path.basename(audioFilePath) : 'timeline_dialogue.mp3';
        if (!/\.(?:mp3|wav|m4a|ogg|flac|aac)$/i.test(baseName)) {
            baseName = baseName.replace(/\.[^.]+$/, '') + '.mp3';
        }
        var buf = fs.readFileSync(audioFilePath);
        return _uploadBufferToFalCdn(buf, baseName, mime, falKey);
    }

    async function uploadVisualPackageToFal(localPkg, falKey, extraAudioPath, uploadOpts) {
        if (!falKey) throw new Error('مفتاح Fal.ai غير متوفر للرفع السحابي.');
        var uOpts = uploadOpts || {};
        var onUpProg = typeof uOpts.onProgress === 'function' ? uOpts.onProgress : null;
        var preAudioUrl = (uOpts.preUploadedAudioUrl && /^https?:\/\//i.test(String(uOpts.preUploadedAudioUrl)))
            ? String(uOpts.preUploadedAudioUrl)
            : '';

        var proxyPath = localPkg.proxyVideoPath;
        var proxyBuf = fs.readFileSync(proxyPath);
        var isAudioPrimary = /\.(?:mp3|wav|m4a|ogg|flac|aac)$/i.test(String(proxyPath || ''));
        var primaryFileName = isAudioPrimary
            ? (path ? path.basename(proxyPath) : 'timeline_dialogue.mp3')
            : 'timeline_proxy_720p.mp4';
        var primaryMime = isAudioPrimary
            ? _detectAudioOrVideoMime(proxyPath, 'audio/mpeg')
            : 'video/mp4';
        var manifestBuf = Buffer.from(JSON.stringify(localPkg.geometryManifest, null, 2), 'utf8');

        var sbList = localPkg.storyboardPaths || [];
        var needsAudioUpload = Boolean(!preAudioUrl && extraAudioPath && fs.existsSync(extraAudioPath));
        var totalUploads = 2 + sbList.length + (needsAudioUpload ? 1 : 0);
        var doneUploads = 0;

        function trackUp(promise, label) {
            return promise.then(function (val) {
                doneUploads++;
                if (onUpProg) {
                    try { onUpProg(doneUploads, totalUploads, label); } catch (_) {}
                }
                return val;
            });
        }

        var tasks = [
            trackUp(_uploadBufferToFalCdn(proxyBuf, primaryFileName, primaryMime, falKey), primaryFileName),
            trackUp(_uploadBufferToFalCdn(manifestBuf, 'native_geometry_manifest.json', 'application/json', falKey), 'native_geometry_manifest.json')
        ];

        var sbPromises = sbList.map(function (sp, idx) {
            var sbName = 'storyboard_720p_' + (idx + 1) + '.jpg';
            return trackUp(_uploadBufferToFalCdn(fs.readFileSync(sp), sbName, 'image/jpeg', falKey), sbName);
        });

        var audioPromise = preAudioUrl
            ? Promise.resolve(preAudioUrl)
            : (needsAudioUpload
                ? trackUp(uploadAudioFileToFalCdn(extraAudioPath, falKey), path ? path.basename(extraAudioPath) : 'dialogue.mp3')
                : Promise.resolve(''));

        var coreUrls = await Promise.all(tasks);
        var sbUrls = await Promise.all(sbPromises);
        var audUrl = await audioPromise;

        return {
            falProxyVideoUrl: coreUrls[0],
            falManifestUrl: coreUrls[1],
            falStoryboardUrls: sbUrls,
            falAudioUrl: audUrl
        };
    }

    function buildFalVisualDirectorPayload(params) {
        var p = params || {};
        var modelId = String(p.modelId || 'google/gemini-4-neon').trim();
        var falUrls = p.falUrls || {};
        var manifest = p.geometryManifest || {};
        var words = Array.isArray(p.transcriptWords) ? p.transcriptWords : [];
        var style = p.tombolaStyle || ANYHEROESPRO_EVENT_TOMBOLA_STYLES[0];
        var userBrief = String(p.userBrief || '').trim();

        var supportsVideoUrl = /^google\/gemini/i.test(modelId);
        var supportsInputAudio = /^(?:google\/gemini|openai\/gpt-4o-audio)/i.test(modelId);
        var isFixedTempModel = /(?:^|\/)(?:gpt-6(?:\.\d+)?|gpt-5\.(?:2-thinking|6)|o1|o3|o4|deepseek-r1)/i.test(modelId);

        var sysPrompt =
            'أنت مخرج سينمائي ومونتير إيفنتات عالمي ومهندس ألوان وإضاءة وموشن جرافيك داخل نظام anyheroespro Chat Pro.\n' +
            'مهمتك: تحليل حزمة التايم لاين المرئية المرفوعة بجودة بروكسي 720p + خريطة الأبعاد الحقيقية للملفات الأصلية (4K / 1080p / صور عالية الدقة) + مستوى الإضاءة الفعلي (YAVG) + نص الحوار الموقّت (إن وُجد)، ثم إصدار خطة مونتاج احترافية بصيغة JSON نقي فقط.\n\n' +
            '🎯 القواعد الإخراجية والعلمية الملزمة:\n' +
            '1) نظام الطبقات الاحترافي التكيفي (Adaptive V1 / V2 — Zero Audio Blackouts):\n' +
            '   - تجاهل تماماً أي لقطة مصنفة `accidental_blip` (< 0.85 ثانية ضغطة كاميرا خاطئة) ولا تضعها على V1 أو V2 أبداً!\n' +
            '   - إذا وُجد حوار منطوق (`hasSpokenDialogue: true`): اجعل `edit_mode: "layered_story_broll"`؛ ابنِ العمود الفقري السردي المتصل على `v1_spine_plan` من مقاطع `talking_video` باستخدام نوافذ الكلام المنطوقة النظيفة `utteranceWindows` دون بتر الجمل في منتصف الكلمة ودون تحويل إيفنت حواري طويل إلى 30 ثانية عشوائية! يُمنع منعاً باتاً وضع الصور الثابتة `still_photo` في منتصف `v1_spine_plan` حتى لا تحدث فجوات صمت سوداء في الصوت A1!\n' +
            '   - انسج جميع الصور الثابتة (`still_photo`) ولقطات الـ B-Roll البصرية (`silent_broll_video`) فوق المتحدث على الطبقة `v2_broll_overlay_plan` موزعة بالتساوي على امتداد الفيديو بالكامل (من البداية حتى النهاية، وليس متكتلة في أول 25 ثانية!) في اللحظات المطابقة لمعنى الحوار، مع ترك وجه المتحدث ظاهراً في أول 2.0 ثانية (الهوك) والنقاط المحورية والخاتمة (تغطية V2 لا تتجاوز 50% من زمن المتحدث).\n' +
            '   - استبعد الإعادات (retakes) المتكررة وأسئلة المحاور من `v1_spine_plan` واحتفظ بآخر إعادة مكتملة فقط (كل كلمة بالنص تحمل وسم المتحدث [speaker_x]).\n' +
            '   - إذا خلا التايم لاين من الكلام المنطوق (`hasSpokenDialogue: false`): اجعل `edit_mode: "visual_highlights_reel"` ورتّب أجمل اللقطات والصور على `v1_spine_plan` كفيلم Highlights إيقاعي متصاعد.\n' +
            '2) احترام الدقة الأصلية الحقيقية لكل ملف (`maxSafeZoomPct`):\n' +
            '   - الفيديو المرفوع لك هو بروكسي 720p للمشاهدة فقط، بينما التنفيذ في Premiere Pro يتم على الملفات الأصلية!\n' +
            '   - لا تتجاوز أبداً قيمة `maxSafeZoomPct` لكل `clipId` (ملفات 4K تسمح بزووم حتى 35%، بينما 1080p لا تتجاوز 15%).\n' +
            '3) تطبيق البروفايل الإبداعي المختار من محرك التمبولا (`' + style.id + '` — ' + style.nameAr + '):\n' +
            '   - التوجيه الفني: ' + style.promptDirectiveAr + '\n' +
            '   - مدة لقطات الـ B-Roll والصور على V2: بين ' + style.brollDurRangeSec[0] + ' و ' + style.brollDurRangeSec[1] + ' ثانية.\n' +
            '4) تصحيح الإضاءة والألوان (`lumetri_adjustments`): عالج أي لقطة مظلمة (`underexposed`) برفع `exposure` و`shadows`، وأي لقطة ساطعة (`overexposed`) بخفض `highlights` بما ينسجم مع ألوان الستايل.\n' +
            '5) ⏱️ الأساس الزمني الإلزامي (TIME-BASE CONTRACT):\n' +
            '   - TIME-BASE: all transcript timestamps, `v2_broll_overlay_plan[].timeline_start/timeline_end` and `sfx_plan[].time` are ORIGINAL timeline seconds (the same clock as the transcript and as each asset originalTimelineStart/End). The engine converts them to the new edited spine automatically — NEVER pre-compute new-spine times.\n' +
            '   - `source_in`/`source_out` are MEDIA seconds of that clip and MUST lie inside the clip window [inPoint, outPoint] from the geometry manifest (NOT 0-based, NOT 720p proxy seconds).\n' +
            '   - V2 overlays must stay out of the first 2.0 seconds of the spine (speaker hook) and cover <= 50% of the talking time.\n\n' +
            'أعد JSON فقط بهذا الشكل الدقيق:\n' +
            '{\n' +
            '  "edit_mode": "layered_story_broll" | "visual_highlights_reel",\n' +
            '  "story_summary_ar": "ملخص القصة والإخراج",\n' +
            '  "v1_spine_plan": [\n' +
            '    { "clip_id": "V1_C1", "source_in": "<media sec >= inPoint>", "source_out": "<media sec <= outPoint>", "role": "hook|body|payoff|visual_beat", "zoom_mode": "punch_in|slow_push_in|silky_pull_out|steady_wide", "target_zoom_pct": 16, "lumetri_adjustments": { "exposure": 0.1, "contrast": 10, "highlights": -8, "shadows": 8, "temperature": 0.4, "saturation": 104, "sharpen": 8 }, "transition": "cut|cross_dissolve|flash_cut" }\n' +
            '  ],\n' +
            '  "v2_broll_overlay_plan": [\n' +
            '    { "clip_id": "V1_C3", "source_in": "<media sec >= inPoint>", "source_out": "<media sec <= outPoint>", "timeline_start": "<ORIGINAL timeline sec>", "timeline_end": "<ORIGINAL timeline sec>", "motion_preset": "ken_burns_push|ken_burns_pull|pan_left_zoom|pan_right_zoom|ken_burns_tilt_push", "target_zoom_pct": 18, "flash_accent": true, "semantic_match_reason": "سبب التوافق مع الكلام" }\n' +
            '  ],\n' +
            '  "sfx_plan": [\n' +
            '    { "time": "<ORIGINAL timeline sec>", "sfx_role": "whoosh|pop|impact|shimmer|riser|camera_shutter", "gain_db": -16 }\n' +
            '  ],\n' +
            '  "hot_keywords": ["كلمة مفتاحية 1", "كلمة مفتاحية 2"]\n' +
            '}';

        // Build full-timeline stratified transcript digest (ORIGINAL timeline seconds, with speaker ids — B8)
        function _spk(w) {
            var s = w && (w.speaker_id !== undefined ? w.speaker_id : (w.speakerId !== undefined ? w.speakerId : w.speaker));
            return (s === undefined || s === null || s === '') ? '' : String(s);
        }
        var stepStride = words.length > 1400 ? Math.ceil(words.length / 1400) : 1;
        var transcriptCompact = '';
        if (stepStride === 1) {
            var lastSpk = null;
            transcriptCompact = words.map(function (w) {
                var sp = _spk(w);
                var tag = (sp && sp !== lastSpk) ? ('[' + sp + '] ') : '';
                if (sp) lastSpk = sp;
                return tag + '[' + Number(w.start || 0).toFixed(2) + '-' + Number(w.end || 0).toFixed(2) + '] ' + String(w.word || w.text || '').trim();
            }).join(' ');
        } else {
            var groupedLines = [];
            for (var gi = 0; gi < words.length; gi += 10) {
                var chunk = words.slice(gi, gi + 10);
                var gs = Number(chunk[0].start || 0).toFixed(2);
                var ge = Number(chunk[chunk.length - 1].end || chunk[0].start || 0).toFixed(2);
                var gSpk = _spk(chunk[0]);
                groupedLines.push((gSpk ? '[' + gSpk + '] ' : '') + '[' + gs + '-' + ge + 's] ' + chunk.map(function (x) { return String(x.word || x.text || '').trim(); }).join(' '));
            }
            transcriptCompact = groupedLines.join(' | ').slice(0, 18000);
        }

        var userText =
            '🎬 طلب المستخدم: ' + (userBrief || 'منتج التايم لاين والصور والفيديوهات والـ B-Roll باحترافية عالمية') + '\n' +
            '🎲 ستايل التمبولا النشط: ' + style.id + ' (' + style.nameAr + ')\n' +
            '☁️ روابط الحزمة السحابية على Fal.ai:\n' +
            '- 720p Proxy Video: ' + (falUrls.falProxyVideoUrl || 'local') + '\n' +
            '- Geometry Manifest: ' + (falUrls.falManifestUrl || 'inline') + '\n' +
            (falUrls.falAudioUrl ? ('- Timeline Master Audio: ' + falUrls.falAudioUrl + '\n') : '') +
            '\n📐 خريطة الأبعاد الحقيقية والإضاءة للملفات الأصلية (Native Source Geometry & Luminance):\n' +
            JSON.stringify(manifest) +
            (transcriptCompact ? ('\n\n📝 النص المنطوق بالتوقيت الزمني (ORIGINAL timeline seconds):\n' + transcriptCompact) : '\n\n📝 لا يوجد حوار منطوق على التايم لاين (رتّب مونتاج Highlights بصري إيقاعي).');

        var userContent = [{ type: 'text', text: userText }];

        if (supportsVideoUrl && falUrls.falProxyVideoUrl) {
            userContent.push({
                type: 'video_url',
                video_url: { url: falUrls.falProxyVideoUrl }
            });
        }
        var sbList = Array.isArray(falUrls.falStoryboardUrls) ? falUrls.falStoryboardUrls : [];
        for (var i = 0; i < sbList.length; i++) {
            if (sbList[i]) {
                userContent.push({
                    type: 'image_url',
                    image_url: { url: sbList[i] }
                });
            }
        }
        if (supportsInputAudio && p.audioBase64) {
            userContent.push({
                type: 'input_audio',
                input_audio: { data: p.audioBase64, format: p.audioFormat || 'wav' }
            });
        }

        var outPayload = {
            model: modelId,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: sysPrompt },
                { role: 'user', content: userContent }
            ]
        };
        if (isFixedTempModel) {
            outPayload.max_completion_tokens = 16384;
        } else {
            outPayload.temperature = 0.2;
            outPayload.max_tokens = 16384;
        }
        return outPayload;
    }

    function _parseOrRepairDirectorJson(rawText) {
        var content = String(rawText || '').trim();
        content = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        var firstBrace = content.indexOf('{');
        if (firstBrace !== -1) content = content.slice(firstBrace);
        var lastBrace = content.lastIndexOf('}');
        if (lastBrace > 0) {
            try {
                return JSON.parse(content.slice(0, lastBrace + 1));
            } catch (_) {}
        }
        try {
            return JSON.parse(content);
        } catch (_) {}
        // Attempt structural bracket closure repair if truncated mid-stream
        var repaired = content.replace(/,\s*$/, '');
        var quoteCount = (repaired.match(/(?<!\\)"/g) || []).length;
        if (quoteCount % 2 !== 0) repaired += '"';
        repaired = repaired.replace(/:\s*$/, ': null').replace(/,\s*$/, '');
        var stack = [];
        var inStr = false;
        var esc = false;
        for (var i = 0; i < repaired.length; i++) {
            var ch = repaired[i];
            if (esc) { esc = false; continue; }
            if (ch === '\\') { esc = true; continue; }
            if (ch === '"') { inStr = !inStr; continue; }
            if (inStr) continue;
            if (ch === '{') stack.push('}');
            else if (ch === '[') stack.push(']');
            else if ((ch === '}' || ch === ']') && stack.length > 0 && stack[stack.length - 1] === ch) {
                stack.pop();
            }
        }
        while (stack.length > 0) repaired += stack.pop();
        return JSON.parse(repaired);
    }

    function _callFalOpenRouterJsonNodeOnce(payloadStr, falKey, timeoutMs) {
        return new Promise(function (resolve, reject) {
            if (!https || !falKey) return reject(new Error('Fal.ai OpenRouter connection prerequisites missing'));
            var settled = false;
            var req = null;
            var maxMs = Math.max(15000, Number(timeoutMs) || 125000);
            var hardTimer = setTimeout(function () {
                finishErr(new Error('Fal OpenRouter visual director hard timeout (' + Math.round(maxMs / 1000) + 's)'));
            }, maxMs);

            function finishOk(resVal) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                resolve(resVal);
            }
            function finishErr(err) {
                if (settled) return;
                settled = true;
                clearTimeout(hardTimer);
                try { if (req) req.destroy(); } catch (_) {}
                reject(err instanceof Error ? err : new Error(String(err || 'Fal OpenRouter request failed')));
            }

            var bodyBuf = Buffer.from(payloadStr, 'utf8');
            req = https.request({
                hostname: 'fal.run',
                path: '/openrouter/router/openai/v1/chat/completions',
                method: 'POST',
                family: 4,
                headers: {
                    'Authorization': 'Key ' + falKey,
                    'Content-Type': 'application/json',
                    'Content-Length': bodyBuf.length,
                    'Accept-Encoding': 'identity',
                    'Connection': 'close'
                },
                timeout: maxMs - 3000,
                // B20 SECURITY NOTE: TLS verification is disabled because some CEP/Windows hosts lack the Fal CA chain (corporate proxy / old OpenSSL). Kept as-is to avoid breaking uploads; re-enable (remove this line) once the host trust store is fixed.
                rejectUnauthorized: false
            }, function (res) {
                var chunks = [];
                res.on('data', function (c) { chunks.push(c); });

                function completeOrSalvage(closeOrErr) {
                    if (settled) return;
                    var rawStr = '';
                    try { rawStr = Buffer.concat(chunks).toString('utf8'); } catch (_) {}
                    if (res.statusCode >= 400) {
                        return finishErr(new Error('Fal OpenRouter HTTP ' + res.statusCode + ': ' + rawStr.slice(0, 260)));
                    }
                    if (rawStr && rawStr.trim()) {
                        try {
                            var parsed = JSON.parse(rawStr);
                            var msg = (((parsed.choices || [])[0] || {}).message) || {};
                            var planObj = _parseOrRepairDirectorJson(msg.content || '{}');
                            return finishOk({ plan: planObj, usage: parsed.usage || null });
                        } catch (parseErr) {
                            if (!closeOrErr) {
                                return finishErr(new Error('Failed to parse Fal Visual Director JSON: ' + parseErr.message));
                            }
                        }
                    }
                    finishErr(closeOrErr instanceof Error ? closeOrErr : new Error('Fal OpenRouter stream closed early (' + rawStr.length + ' chars)'));
                }

                res.on('end', function () { completeOrSalvage(null); });
                res.on('close', function () { completeOrSalvage(new Error('Fal OpenRouter stream closed without end')); });
                res.on('aborted', function () { completeOrSalvage(new Error('Fal OpenRouter stream aborted')); });
                res.on('error', function (e) { completeOrSalvage(e); });
            });
            req.on('error', finishErr);
            req.on('timeout', function () { finishErr(new Error('Fal OpenRouter visual director timeout')); });
            req.write(bodyBuf);
            req.end();
        });
    }

    async function _callFalOpenRouterJson(payload, falKey) {
        if (!falKey) throw new Error('Fal.ai OpenRouter connection prerequisites missing');
        var payloadStr = JSON.stringify(payload);
        var isLiveCepChromium = (typeof window !== 'undefined' && typeof window.fetch === 'function' && typeof AbortController === 'function') &&
            ((typeof process !== 'undefined' && process.versions && Boolean(process.versions.cep)) || Boolean(window.__adobe_cep__));

        if (isLiveCepChromium) {
            var ctrl = new AbortController();
            var fTimer = null;
            try {
                var fetchRace = await Promise.race([
                    window.fetch('https://fal.run/openrouter/router/openai/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            'Authorization': 'Key ' + falKey,
                            'Content-Type': 'application/json'
                        },
                        body: payloadStr,
                        signal: ctrl.signal
                    }),
                    new Promise(function (_, rej) {
                        fTimer = setTimeout(function () {
                            try { ctrl.abort(); } catch (_) {}
                            rej(new Error('Fal OpenRouter fetch timeout (120s)'));
                        }, 120000);
                    })
                ]);
                if (fTimer) clearTimeout(fTimer);
                var fTxt = await fetchRace.text();
                if (!fetchRace.ok) {
                    throw new Error('Fal OpenRouter HTTP ' + fetchRace.status + ': ' + fTxt.slice(0, 260));
                }
                var fParsed = JSON.parse(fTxt || '{}');
                var fMsg = (((fParsed.choices || [])[0] || {}).message) || {};
                if (fMsg.content) {
                    return { plan: _parseOrRepairDirectorJson(fMsg.content), usage: fParsed.usage || null };
                }
            } catch (fetchErr) {
                if (fTimer) clearTimeout(fTimer);
                if (/HTTP 4\d\d/.test(String(fetchErr && fetchErr.message))) throw fetchErr;
                // Fall through seamlessly to hardened Node https.request transport
            }
        }

        try {
            return await _callFalOpenRouterJsonNodeOnce(payloadStr, falKey, 125000);
        } catch (nodeErr1) {
            if (/HTTP 4\d\d/.test(String(nodeErr1 && nodeErr1.message))) throw nodeErr1;
            return _callFalOpenRouterJsonNodeOnce(payloadStr, falKey, 125000);
        }
    }

    // ========================================================================
    // 6. DETERMINISTIC RESOLUTION-SAFE ZOOM, OVERSCAN & V1/V2 VALIDATOR
    // ========================================================================
    /**
     * Per-Clip Original-Frame Shot Matching & Cross-Clip Color/Lighting Unification (`توحيد الألوان والإضاءة لكل لقطة`)
     * Computes deterministic exposure, dynamic range, white-balance (Temperature & Tint from UAVG/VAVG chrominance delta),
     * saturation harmony, and sharpness recovery per clip against `sequenceColorAnchor` + creative Tombola look.
     */
    function _mergeLumetriWithExposureRecovery(asset, aiLum, styleProfile, sequenceColorAnchor) {
        var base = Object.assign({}, (styleProfile && styleProfile.lumetriProfile) || {});
        var custom = aiLum || {};
        var anchor = sequenceColorAnchor || { targetYavg: 128, targetUavg: 128, targetVavg: 128, targetSatAvg: 24, medianSharpness: 28 };

        var out = {
            exposure: typeof custom.exposure === 'number' ? custom.exposure : (base.exposure || 0),
            contrast: typeof custom.contrast === 'number' ? custom.contrast : (base.contrast || 8),
            highlights: typeof custom.highlights === 'number' ? custom.highlights : (base.highlights || -8),
            shadows: typeof custom.shadows === 'number' ? custom.shadows : (base.shadows || 6),
            whites: typeof custom.whites === 'number' ? custom.whites : (base.whites || 5),
            blacks: typeof custom.blacks === 'number' ? custom.blacks : (base.blacks || -2),
            temperature: typeof custom.temperature === 'number' ? custom.temperature : (base.temperature || 0),
            tint: typeof custom.tint === 'number' ? custom.tint : (base.tint || 0),
            saturation: typeof custom.saturation === 'number' ? custom.saturation : (base.saturation || 103),
            sharpen: typeof custom.sharpen === 'number' ? custom.sharpen : (base.sharpen || 8)
        };

        if (asset && asset.trackType === 'video') {
            // 1. Proportional Per-Clip Exposure & Dynamic Range Unification toward Anchor
            var clipY = typeof asset.luminanceYavg === 'number' ? asset.luminanceYavg : anchor.targetYavg;
            var yDiff = anchor.targetYavg - clipY; // positive -> clip darker than anchor; negative -> brighter
            if (asset.exposureClass === 'underexposed' || yDiff > 18) {
                var lift = Math.min(0.85, Math.max(0.25, (yDiff / 95.0)));
                out.exposure = Number(Math.min(0.90, (out.exposure || 0) + lift).toFixed(2));
                out.shadows = Math.max(14, Math.round(out.shadows + Math.min(20, yDiff * 0.22)));
            } else if (asset.exposureClass === 'overexposed' || yDiff < -18) {
                var pull = Math.min(0.75, Math.max(0.20, (Math.abs(yDiff) / 105.0)));
                out.exposure = Number(Math.max(-0.85, (out.exposure || 0) - pull).toFixed(2));
                out.highlights = Math.min(-16, Math.round(out.highlights - Math.min(22, Math.abs(yDiff) * 0.24)));
            } else if (Math.abs(yDiff) > 6) {
                out.exposure = Number(((out.exposure || 0) + (yDiff / 140.0)).toFixed(2));
            }

            // 2. Cross-Clip White-Balance Shot Matching (UAVG = Cb Blue-Yellow, VAVG = Cr Red-Cyan)
            // Warm cast has V > anchorV and/or U < anchorU -> apply negative (cooler) Temperature delta
            // Cool cast has U > anchorU and/or V < anchorV -> apply positive (warmer) Temperature delta
            var clipU = typeof asset.uAvg === 'number' ? asset.uAvg : anchor.targetUavg;
            var clipV = typeof asset.vAvg === 'number' ? asset.vAvg : anchor.targetVavg;
            var uErr = clipU - anchor.targetUavg; // + means too blue/cool
            var vErr = clipV - anchor.targetVavg; // + means too red/warm
            var warmExcess = vErr - uErr;         // + means clip is warmer than anchor; - means clip is cooler than anchor

            if (Math.abs(warmExcess) > 1.5) {
                var tempComp = Math.max(-22, Math.min(22, -warmExcess * 0.85));
                out.temperature = Number(((out.temperature || 0) + tempComp).toFixed(2));
            }
            // Green/Magenta Tint unification (orthogonal chroma axis uErr + vErr)
            var magentaExcess = (uErr + vErr) * 0.5;
            if (Math.abs(magentaExcess) > 2.0) {
                var tintComp = Math.max(-14, Math.min(14, -magentaExcess * 0.55));
                out.tint = Number(((out.tint || 0) + tintComp).toFixed(2));
            }

            // 3. Per-Clip Saturation Unification
            if (typeof asset.saturationAvg === 'number' && anchor.targetSatAvg > 0) {
                var satErr = anchor.targetSatAvg - asset.saturationAvg;
                if (Math.abs(satErr) > 6) {
                    out.saturation = Math.round(Math.max(88, Math.min(122, out.saturation + satErr * 0.35)));
                }
            }

            // 4. Original-Frame Image Quality & Sharpness Compensation
            if (asset.qualityGrade === 'soft_needs_sharpen' || asset.qualityGrade === 'low_quality') {
                out.sharpen = Math.max(16, Math.min(26, (out.sharpen || 8) + 10));
            } else if (asset.qualityGrade === 'ultra_sharp') {
                out.sharpen = Math.min(10, out.sharpen || 6);
            }
        }
        return out;
    }

    // ========================================================================
    // 6-PRE. TIME-BASE, SOURCE-RANGE, RETAKE & CAPTION HELPERS (B2/B3/B4/B5/B6/B8)
    // ========================================================================
    var MAX_V2_COVERAGE_RATIO = 0.50;   // B11: prompt & validator agree (<= 50% of visible talking time)
    var HOOK_PROTECT_SEC = 2.0;         // B11: speaker face stays visible in the opening hook

    function _round3(x) {
        return Number((Number(x) || 0).toFixed(3));
    }

    /**
     * B3: Resolves an AI-provided source range into the clip's own MEDIA window [inPoint, outPoint].
     * Accepted interpretations (first match wins): media seconds -> original timeline seconds ->
     * 720p proxy seconds (via proxyTimelineMap) -> 0-based clip-relative seconds -> clamped fallback.
     */
    function resolveAiSourceRange(ref, aiIn, aiOut, options) {
        var o = options || {};
        var inPt = Math.max(0, Number(ref && ref.inPoint) || 0);
        var outPt = Number(ref && ref.outPoint);
        var clipDur = Number(ref && ref.durationSec) || 0;
        if (!(outPt > inPt)) outPt = inPt + Math.max(0.5, clipDur || 2.0);
        var span = outPt - inPt;
        var tlS = Number(ref && ref.timelineStart);
        var hasTl = ref && ref.timelineStart !== undefined && ref.timelineStart !== null && isFinite(tlS);
        var tlE = hasTl ? (Number(ref.timelineEnd) || (tlS + span)) : NaN;
        var a = Number(aiIn);
        var b = Number(aiOut);
        if (!isFinite(a)) a = inPt;
        var hasB = isFinite(b) && b > a;
        var reqDur = hasB ? (b - a) : NaN;
        var eps = 0.05;
        var basis = 'clamped';
        var mappedIn = a;

        if (a >= inPt - eps && a <= outPt + eps) {
            basis = 'media';
            mappedIn = a;
        } else if (hasTl && a >= tlS - eps && a <= tlE + eps) {
            basis = 'original_timeline';
            mappedIn = inPt + (a - tlS);
        } else {
            var pm = Array.isArray(o.proxyTimelineMap) ? o.proxyTimelineMap : [];
            var pHit = null;
            for (var i = 0; i < pm.length; i++) {
                var e = pm[i];
                if (!e || e.clipId !== (ref && ref.clipId)) continue;
                if (a >= Number(e.proxyStartSec) - eps && a <= Number(e.proxyEndSec) + eps) { pHit = e; break; }
            }
            if (pHit) {
                basis = 'proxy';
                mappedIn = Number(pHit.sampledSourceWindowIn !== undefined ? pHit.sampledSourceWindowIn : inPt) + (a - Number(pHit.proxyStartSec));
            } else if (a >= -eps && a <= span + eps) {
                basis = 'clip_relative';
                mappedIn = inPt + a;
            } else {
                basis = 'clamped';
                mappedIn = a < inPt ? inPt : Math.max(inPt, outPt - (hasB ? reqDur : Math.min(span, 2.0)));
            }
        }

        var minLen = Math.min(0.45, span);
        var sIn = Math.max(inPt, Math.min(mappedIn, outPt - minLen));
        var sOut = hasB ? (sIn + reqDur) : outPt;
        sOut = Math.max(sIn + minLen, Math.min(outPt, sOut));
        if (sOut - sIn < minLen) sIn = Math.max(inPt, sOut - minLen);
        var clamped = Math.abs(sIn - mappedIn) > 0.002 || (hasB && Math.abs((sOut - sIn) - reqDur) > 0.002);
        return { source_in: _round3(sIn), source_out: _round3(sOut), basis: basis, clamped: clamped };
    }

    function _normWordsForSimilarity(text) {
        return String(text || '')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[آأإٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
            .toLowerCase()
            .replace(/[^\u0600-\u06FFa-z0-9\s]/g, ' ')
            .split(/\s+/).filter(Boolean);
    }

    function _jaccard(aTokens, bTokens) {
        if (!aTokens.length || !bTokens.length) return 0;
        var setA = {};
        var setB = {};
        var i;
        for (i = 0; i < aTokens.length; i++) setA[aTokens[i]] = true;
        for (i = 0; i < bTokens.length; i++) setB[bTokens[i]] = true;
        var inter = 0;
        var uni = 0;
        var k;
        for (k in setA) { if (Object.prototype.hasOwnProperty.call(setA, k)) { uni++; if (setB[k]) inter++; } }
        for (k in setB) { if (Object.prototype.hasOwnProperty.call(setB, k) && !setA[k]) uni++; }
        return uni > 0 ? inter / uni : 0;
    }

    /**
     * B8: Drops interviewer turns (explicit dropSpeakerIds) and consecutive near-identical retakes
     * (Jaccard > threshold of normalized words) keeping the LAST complete take.
     * items: [{ text, speakerId, ... }] in timeline order.
     */
    function dedupeRetakeWindows(items, options) {
        var o = options || {};
        var thr = typeof o.threshold === 'number' ? o.threshold : 0.8;
        var lookahead = Math.max(1, Number(o.lookahead) || 2);
        var dropSpk = {};
        (Array.isArray(o.dropSpeakerIds) ? o.dropSpeakerIds : []).forEach(function (s) { if (s) dropSpk[String(s)] = true; });
        var list = Array.isArray(items) ? items : [];
        var dropped = [];
        var alive = [];
        for (var i = 0; i < list.length; i++) {
            var it = list[i];
            if (!it) continue;
            if (it.speakerId && dropSpk[String(it.speakerId)]) {
                dropped.push({ item: it, reason: 'interviewer_speaker', keptItem: null, similarity: 0 });
                continue;
            }
            alive.push(it);
        }
        var removed = new Array(alive.length);
        for (var a = 0; a < alive.length; a++) {
            if (removed[a]) continue;
            var ta = _normWordsForSimilarity(alive[a].text);
            if (ta.length < 3) continue;
            for (var b = a + 1; b < alive.length && b <= a + lookahead; b++) {
                if (removed[b]) continue;
                if (alive[a].speakerId && alive[b].speakerId && alive[a].speakerId !== alive[b].speakerId) continue;
                var tb = _normWordsForSimilarity(alive[b].text);
                if (tb.length < 3) continue;
                var sim = _jaccard(ta, tb);
                if (sim > thr) {
                    // Keep the LAST take unless it is clearly incomplete (fewer than 80% of the earlier take's words)
                    if (tb.length >= ta.length * 0.8) {
                        removed[a] = true;
                        dropped.push({ item: alive[a], reason: 'retake_duplicate', keptItem: alive[b], similarity: Number(sim.toFixed(3)) });
                        break;
                    } else {
                        removed[b] = true;
                        dropped.push({ item: alive[b], reason: 'incomplete_retake', keptItem: alive[a], similarity: Number(sim.toFixed(3)) });
                    }
                }
            }
        }
        var kept = alive.filter(function (_, idx) { return !removed[idx]; });
        return { kept: kept, dropped: dropped };
    }

    function _largestFreeGap(occupied, rangeStart, rangeEnd, pad) {
        var p = Number(pad) || 0;
        var occ = (occupied || []).map(function (x) { return { s: Number(x.timeline_start) - p, e: Number(x.timeline_end) + p }; })
            .sort(function (x, y) { return x.s - y.s; });
        var best = null;
        var cursor = rangeStart;
        for (var i = 0; i <= occ.length; i++) {
            var nextS = i < occ.length ? occ[i].s : rangeEnd;
            var gs = cursor;
            var ge = Math.min(rangeEnd, nextS);
            if (ge - gs > 0 && (!best || (ge - gs) > best.len + 1e-9)) best = { start: gs, end: ge, len: ge - gs };
            if (i < occ.length) cursor = Math.max(cursor, occ[i].e);
        }
        return best;
    }

    /**
     * B4: Converts the executor timeMapping {clipId, sourceStart, sourceEnd, newStart, newEnd} (MEDIA time)
     * into ORIGINAL-timeline mapping {source_start, source_end, timeline_start, timeline_end}.
     * Also accepts entries already in the original-timeline schema.
     */
    function convertSpineTimeMappingToOriginal(timeMapping, assets) {
        var byId = {};
        (Array.isArray(assets) ? assets : []).forEach(function (a) { if (a && a.clipId) byId[a.clipId] = a; });
        var out = [];
        (Array.isArray(timeMapping) ? timeMapping : []).forEach(function (m) {
            if (!m) return;
            if (m.source_start !== undefined && m.timeline_start !== undefined) {
                out.push({
                    clipId: m.clipId || '',
                    source_start: _round3(m.source_start),
                    source_end: _round3(m.source_end),
                    timeline_start: _round3(m.timeline_start),
                    timeline_end: _round3(m.timeline_end)
                });
                return;
            }
            var a = byId[m.clipId];
            var tlBase = (m.clipTimelineStart !== undefined && m.clipTimelineStart !== null && isFinite(Number(m.clipTimelineStart)))
                ? Number(m.clipTimelineStart)
                : (a ? Number(a.timelineStart) : NaN);
            var inBase = (m.clipInPoint !== undefined && m.clipInPoint !== null && isFinite(Number(m.clipInPoint)))
                ? Number(m.clipInPoint)
                : (a ? Number(a.inPoint) || 0 : NaN);
            if (!isFinite(tlBase) || !isFinite(inBase)) return;
            if (a && a.assetRole === 'still_photo') return; // photos carry no dialogue audio
            var srcS = Number(m.sourceStart) || 0;
            var srcE = Number(m.sourceEnd) || srcS;
            out.push({
                clipId: m.clipId || '',
                source_start: _round3(tlBase + (srcS - inBase)),
                source_end: _round3(tlBase + (srcE - inBase)),
                timeline_start: _round3(m.newStart),
                timeline_end: _round3(m.newEnd)
            });
        });
        return out;
    }

    function _explodeCaptionsToWords(captions) {
        var units = [];
        (Array.isArray(captions) ? captions : []).forEach(function (c) {
            if (!c) return;
            var txt = String(c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
            if (!txt) return;
            var cs = Number(c.start) || 0;
            var ce = Number(c.end);
            if (!(ce > cs)) ce = cs + 0.3;
            var imp = c.important === true;
            var parts = txt.split(/\s+/).filter(Boolean);
            var ow = Array.isArray(c.words) ? c.words.filter(function (w) { return w && (w.text || w.word) && isFinite(Number(w.start)); }) : [];
            if (ow.length === parts.length && parts.length > 0) {
                ow.forEach(function (w, i) {
                    var ws = Number(w.start);
                    var we = Number(w.end);
                    if (!(we > ws)) we = ws + 0.12;
                    units.push({ text: parts[i], start: ws, end: we, important: imp || Boolean(w.important), speaker_id: w.speaker_id || c.speaker_id });
                });
                return;
            }
            var totalChars = 0;
            parts.forEach(function (p) { totalChars += Math.max(1, p.length); });
            var acc = 0;
            parts.forEach(function (p) {
                var ws2 = cs + (ce - cs) * (acc / totalChars);
                acc += Math.max(1, p.length);
                var we2 = cs + (ce - cs) * (acc / totalChars);
                units.push({ text: p, start: ws2, end: we2, important: imp, speaker_id: c.speaker_id });
            });
        });
        return units;
    }

    /**
     * B4: Word-level caption remap into the new spine. Every WORD is remapped on its own; words whose audio
     * was cut are dropped; survivors are regrouped with the Option-5 Golden Rules builder.
     */
    function remapCaptionsToSpineWordLevel(params) {
        var p = params || {};
        var mapping = convertSpineTimeMappingToOriginal(p.timeMapping, p.assets);
        var words = [];
        if (Array.isArray(p.rawWords) && p.rawWords.length > 0) {
            p.rawWords.forEach(function (w) {
                if (!w) return;
                var t = String(w.text || w.word || '').trim();
                if (!t) return;
                var ws = Number(w.start) || 0;
                var we = Number(w.end);
                if (!(we > ws)) we = ws + 0.12;
                words.push({ text: t, start: ws, end: we, important: Boolean(w.important), speaker_id: w.speaker_id });
            });
        } else {
            words = _explodeCaptionsToWords(p.captions);
        }
        words.sort(function (x, y) { return x.start - y.start; });

        var kept = [];
        var dropped = 0;
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            var mid = (w.start + w.end) / 2;
            var seg = null;
            for (var k = 0; k < mapping.length; k++) {
                if (mid >= mapping[k].source_start && mid < mapping[k].source_end) { seg = mapping[k]; break; }
            }
            if (!seg) { dropped++; continue; }
            var ns = seg.timeline_start + Math.max(0, w.start - seg.source_start);
            var ne = seg.timeline_start + Math.min(seg.source_end - seg.source_start, w.end - seg.source_start);
            ns = Math.max(seg.timeline_start, Math.min(seg.timeline_end - 0.03, ns));
            ne = Math.max(ns + 0.03, Math.min(seg.timeline_end, ne));
            kept.push({ text: w.text, word: w.text, start: _round3(ns), end: _round3(ne), important: w.important, speaker_id: w.speaker_id });
        }

        var golden = typeof p.goldenRulesFn === 'function'
            ? p.goldenRulesFn
            : ((typeof window !== 'undefined' && window && typeof window.applyAnyheroesproGoldenRulesDeterministic === 'function')
                ? window.applyAnyheroesproGoldenRulesDeterministic
                : ((typeof globalThis !== 'undefined' && typeof globalThis.applyAnyheroesproGoldenRulesDeterministic === 'function') ? globalThis.applyAnyheroesproGoldenRulesDeterministic : null));
        var grouped = null;
        var usedGolden = false;
        if (golden && kept.length > 0) {
            try {
                grouped = golden(kept.map(function (x) { return Object.assign({}, x); }), '5');
                usedGolden = Array.isArray(grouped) && grouped.length > 0;
            } catch (_) { grouped = null; }
        }
        if (!usedGolden) {
            grouped = kept.map(function (x) { return { text: x.text, start: x.start, end: x.end, important: x.important }; });
        }
        grouped = grouped.filter(function (c) { return c && String(c.text || '').trim(); })
            .sort(function (x, y) { return (Number(x.start) || 0) - (Number(y.start) || 0); })
            .map(function (c, idx) { return Object.assign({}, c, { id: idx + 1, start: _round3(c.start), end: _round3(c.end) }); });
        return { captions: grouped, keptWords: kept, keptWordCount: kept.length, droppedWordCount: dropped, mapping: mapping, usedGoldenRules: usedGolden };
    }

    /**
     * B5: Decides whether existing captions may be reused for the inspected sequence.
     */
    function validateReusableCaptions(captions, ctx) {
        var c = ctx || {};
        var list = Array.isArray(captions) ? captions : [];
        if (list.length === 0) return { ok: false, reason: 'empty' };
        if (c.tagSequenceId && c.sequenceId && String(c.tagSequenceId) !== String(c.sequenceId)) {
            return { ok: false, reason: 'sequence_mismatch' };
        }
        if (c.inspectedParentOfClone && !c.tagSequenceId) {
            return { ok: false, reason: 'untagged_captions_while_inspecting_parent_of_clone' };
        }
        if (c.timebase && c.timebase !== 'timeline' && c.timebase !== 'original') {
            return { ok: false, reason: 'foreign_timebase' };
        }
        var dur = Number(c.durationSec) || 0;
        var maxEnd = 0;
        for (var i = 0; i < list.length; i++) {
            var e = Number(list[i] && (list[i].end !== undefined ? list[i].end : list[i].start)) || 0;
            if (e > maxEnd) maxEnd = e;
        }
        if (dur > 0 && maxEnd > dur + 1.0) return { ok: false, reason: 'outside_sequence_duration', maxEnd: maxEnd, durationSec: dur };
        return { ok: true, reason: 'ok', maxEnd: maxEnd };
    }

    function _readWavDurationSec(fp) {
        if (!fs) return 0;
        var fd = null;
        try {
            fd = fs.openSync(fp, 'r');
            var head = Buffer.alloc(4096);
            var n = fs.readSync(fd, head, 0, 4096, 0);
            if (n < 44 || head.toString('ascii', 0, 4) !== 'RIFF' || head.toString('ascii', 8, 12) !== 'WAVE') return 0;
            var off = 12;
            var byteRate = 0;
            while (off + 8 <= n) {
                var id = head.toString('ascii', off, off + 4);
                var sz = head.readUInt32LE(off + 4);
                if (id === 'fmt ') byteRate = head.readUInt32LE(off + 16);
                if (id === 'data') {
                    if (!byteRate) return 0;
                    var dataLen = sz;
                    try {
                        var st = fs.statSync(fp);
                        if (!dataLen || dataLen === 0xFFFFFFFF || off + 8 + dataLen > st.size) dataLen = st.size - (off + 8);
                    } catch (_) {}
                    return dataLen / byteRate;
                }
                off += 8 + sz + (sz % 2);
            }
        } catch (_) {
        } finally {
            if (fd !== null) { try { fs.closeSync(fd); } catch (_) {} }
        }
        return 0;
    }

    /**
     * B6: Picks the Clean & Enhance Voice master (enhanced.wav) when it exists and its duration matches the
     * inspected timeline (enhanced master time == ORIGINAL timeline time).
     */
    async function resolveEnhancedMasterAudioPath(params) {
        var p = params || {};
        var cands = Array.isArray(p.candidates) ? p.candidates : [];
        var expected = Number(p.expectedDurationSec) || 0;
        var lastReason = 'no_candidate';
        for (var i = 0; i < cands.length; i++) {
            var fp = cands[i] ? String(cands[i]) : '';
            if (!fp) continue;
            if (!fs || !fs.existsSync(fp)) { lastReason = 'missing_file'; continue; }
            var dur = /\.wav$/i.test(fp) ? _readWavDurationSec(fp) : 0;
            if (!(dur > 0)) {
                try {
                    var bins = resolveFfmpegPair();
                    var pr = await execFileAsync(bins.ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', fp], 8000);
                    dur = Number(String(pr.stdout || '').trim()) || 0;
                } catch (_) { dur = 0; }
            }
            if (expected > 0 && dur > 0) {
                var tooShort = dur < expected * 0.9 - 1.0;
                var tooLong = dur > expected * 1.1 + 2.0;
                if (tooShort || tooLong) { lastReason = 'duration_mismatch (' + dur.toFixed(2) + 's vs timeline ' + expected.toFixed(2) + 's)'; continue; }
            }
            return { path: fp, durationSec: dur, reason: dur > 0 ? 'ok' : 'duration_unverified' };
        }
        return { path: '', durationSec: 0, reason: lastReason };
    }

    function _computeSafeOverscanFactor(tiltDeg, panNormDelta, aspectRatio) {
        var rad = Math.abs(Number(tiltDeg) || 0) * Math.PI / 180;
        var ar = Math.max(1.0, Number(aspectRatio) || (16 / 9));
        var rotMargin = rad > 0 ? (Math.cos(rad) + ar * Math.sin(rad)) : 1.0;
        var panMargin = 1.0 + Math.abs(Number(panNormDelta) || 0) * 2.2;
        return Number(Math.max(1.0, rotMargin * panMargin).toFixed(4));
    }

    function validateAndClampVisualEventPlan(rawPlan, classifiedBundle, tombolaStyle, options) {
        var opts = options || {};
        var style = tombolaStyle || ANYHEROESPRO_EVENT_TOMBOLA_STYLES[0];
        var bundle = classifiedBundle || { seqWidth: 1920, seqHeight: 1080, assets: [] };
        var assets = Array.isArray(bundle.assets) ? bundle.assets : [];
        var assetById = {};
        for (var i = 0; i < assets.length; i++) {
            if (assets[i] && assets[i].clipId) assetById[assets[i].clipId] = assets[i];
        }

        var nonBlipAssets = assets.filter(function (a) {
            if (!a) return false;
            if (a.assetRole === 'accidental_blip') return false;
            if (a.trackType === 'video' && a.assetRole !== 'still_photo' && assets.length >= 4 && Number(a.durationSec) > 0 && Number(a.durationSec) < 0.85) {
                return false;
            }
            return true;
        });

        var talkingAssets = nonBlipAssets.filter(function (a) { return a.assetRole === 'talking_video'; });
        var voAssets = nonBlipAssets.filter(function (a) { return a.assetRole === 'voiceover_audio'; });
        var brollAndPhotos = nonBlipAssets.filter(function (a) { return a.assetRole === 'silent_broll_video' || a.assetRole === 'still_photo'; });
        var visualAssets = nonBlipAssets.filter(function (a) { return a.trackType === 'video'; });

        var hasSpeech = opts.hasSpeech !== undefined
            ? Boolean(opts.hasSpeech)
            : Boolean(bundle.hasSpokenDialogue && (talkingAssets.length > 0 || voAssets.length > 0));

        var editMode = hasSpeech ? 'layered_story_broll' : 'visual_highlights_reel';
        var seqAspect = Math.max(bundle.seqWidth || 1920, bundle.seqHeight || 1080) / Math.max(1, Math.min(bundle.seqWidth || 1920, bundle.seqHeight || 1080));

        // Compute total real spoken utterance content budget across talking_video clips
        var totalUtteranceBudgetSec = 0;
        for (var ubi = 0; ubi < talkingAssets.length; ubi++) {
            var ta = talkingAssets[ubi];
            if (Array.isArray(ta.utteranceWindows) && ta.utteranceWindows.length > 0) {
                for (var uwi = 0; uwi < ta.utteranceWindows.length; uwi++) {
                    var uw = ta.utteranceWindows[uwi];
                    totalUtteranceBudgetSec += Math.max(0, (Number(uw.sourceOut) || 0) - (Number(uw.sourceIn) || 0));
                }
            } else {
                totalUtteranceBudgetSec += Math.max(0, Number(ta.durationSec) || 0);
            }
        }

        // 6A. Build or validate V1 Spine Plan (rejecting <0.85s accidental blips & rescuing mid-speech still photos to V2!)
        // B3: every AI source_in/out is resolved into the clip's own media window [inPoint, outPoint]
        var proxyMap = Array.isArray(opts.proxyTimelineMap) ? opts.proxyTimelineMap : [];
        var sourceRemapLog = [];
        var retakeDedupeLog = [];
        var rawV1 = (rawPlan && Array.isArray(rawPlan.v1_spine_plan)) ? rawPlan.v1_spine_plan : [];
        var rescuedPhotosForV2 = [];
        var validV1 = [];

        function buildV1Seg(ref, sIn, sOut, role, zoomMode, targetZoom, aiLum, transition) {
            var isPh = ref.assetRole === 'still_photo';
            var tlBase = Number(ref.timelineStart);
            var inPt = Number(ref.inPoint) || 0;
            var hasTl = isFinite(tlBase) && ref.timelineStart !== undefined && ref.timelineStart !== null;
            var origS = hasTl ? (isPh ? tlBase : tlBase + (sIn - inPt)) : null;
            return {
                clip_id: ref.clipId,
                node_id: ref.nodeId,
                original_media_path: ref.mediaPath,
                asset_role: ref.assetRole,
                source_in: _round3(sIn),
                source_out: _round3(sOut),
                duration_sec: _round3(sOut - sIn),
                clip_in_point: isPh ? null : inPt,
                clip_out_point: isPh ? null : (Number(ref.outPoint) || null),
                clip_timeline_start: hasTl ? tlBase : null,
                orig_timeline_start: origS === null ? null : _round3(origS),
                orig_timeline_end: origS === null ? null : _round3(origS + (sOut - sIn)),
                role: role,
                zoom_mode: zoomMode,
                cover_scale_pct: ref.coverScalePct,
                target_zoom_pct: targetZoom,
                max_safe_zoom_pct: ref.maxSafeZoomPct,
                overscan_factor: 1.0,
                lumetri_adjustments: _mergeLumetriWithExposureRecovery(ref, aiLum, style, bundle.sequenceColorAnchor),
                transition: transition
            };
        }

        for (var v1i = 0; v1i < rawV1.length; v1i++) {
            var item = rawV1[v1i];
            var ref = item && assetById[item.clip_id];
            if (!ref) continue;
            if (/timeline_proxy_720p\.mp4$/i.test(ref.mediaPath || '')) continue;
            // Reject accidental camera shutter blips (< 0.85s)
            if (ref.assetRole === 'accidental_blip' || (ref.trackType === 'video' && ref.assetRole !== 'still_photo' && assets.length >= 4 && Number(ref.durationSec) > 0 && Number(ref.durationSec) < 0.85)) {
                continue;
            }
            // In spoken layered_story_broll mode, NEVER drop silent still_photo onto V1 (causes dead-audio blackouts on A1!) -> rescue to V2!
            if (editMode === 'layered_story_broll' && talkingAssets.length > 0 && ref.assetRole === 'still_photo') {
                rescuedPhotosForV2.push(ref);
                continue;
            }

            var sIn, sOut;
            if (ref.assetRole === 'still_photo') {
                sIn = Math.max(0, Number(item.source_in) || 0);
                sOut = Math.min(Math.max(4.0, sIn + 4.0), Math.max(sIn + 0.45, Number(item.source_out) || (sIn + (ref.durationSec || 2.5))));
            } else {
                var rr = resolveAiSourceRange(ref,
                    item.source_in !== undefined ? item.source_in : ref.inPoint,
                    item.source_out !== undefined ? item.source_out : ref.outPoint,
                    { proxyTimelineMap: proxyMap });
                sIn = rr.source_in;
                sOut = rr.source_out;
                if (rr.basis !== 'media' || rr.clamped) {
                    sourceRemapLog.push({ layer: 'v1', clip_id: ref.clipId, ai_source_in: item.source_in, ai_source_out: item.source_out, basis: rr.basis, source_in: sIn, source_out: sOut });
                }
            }

            var defZoom = ref.maxSafeZoomPct >= 25 ? style.defaultZoomPct4k : style.defaultZoomPct1080;
            var reqZoom = typeof item.target_zoom_pct === 'number' ? item.target_zoom_pct : defZoom;
            var clampedZoom = Number(Math.max(0, Math.min(ref.maxSafeZoomPct, reqZoom)).toFixed(2));
            var zoomMode = String(item.zoom_mode || style.v1ZoomAlternation[validV1.length % style.v1ZoomAlternation.length] || 'slow_push_in');

            validV1.push(buildV1Seg(ref, sIn, sOut,
                String(item.role || (validV1.length === 0 ? 'hook' : 'body')),
                zoomMode, clampedZoom, item.lumetri_adjustments,
                String(item.transition || style.transitionStyle)));
        }

        // Anti-Butchering Guardrail: if spoken dialogue event has >= 45s of real speech utterances,
        // NEVER allow an under-informed/hallucinated 31s snippet plan (< 35% of real utterances) to throw away 90% of the speakers' dialogue!
        var plannedV1DurCheck = validV1.reduce(function (acc, s) { return acc + (Number(s.duration_sec) || 0); }, 0);
        var needsUtteranceRebuild = validV1.length === 0 ||
            (editMode === 'layered_story_broll' && talkingAssets.length > 0 && totalUtteranceBudgetSec >= 45 && plannedV1DurCheck < totalUtteranceBudgetSec * 0.35);

        if (needsUtteranceRebuild) {
            validV1 = [];
            var spineCandidates = editMode === 'layered_story_broll'
                ? (talkingAssets.length > 0 ? talkingAssets : (voAssets.length > 0 ? voAssets : visualAssets))
                : visualAssets;
            var cutRange = style.highlightsCutRangeSec || [1.8, 2.8];
            var flatSpine = [];

            for (var fi = 0; fi < spineCandidates.length; fi++) {
                var fa = spineCandidates[fi];
                // Use clean acoustic utterance windows when available (trims dead air, camera setup pauses & trailing silence)
                if (editMode === 'layered_story_broll' && Array.isArray(fa.utteranceWindows) && fa.utteranceWindows.length > 0) {
                    for (var uIdx = 0; uIdx < fa.utteranceWindows.length; uIdx++) {
                        var uwSeg = fa.utteranceWindows[uIdx];
                        var uIn = Math.max(0, Number(uwSeg.sourceIn) || 0);
                        var uOut = Math.min(fa.outPoint || (fa.inPoint + fa.durationSec), Math.max(uIn + 0.6, Number(uwSeg.sourceOut) || (uIn + 2.0)));
                        if (uOut - uIn < 0.55) continue;
                        flatSpine.push({ fa: fa, sIn: uIn, sOut: uOut, text: String(uwSeg.text || ''), speakerId: String(uwSeg.speakerId || '') });
                    }
                } else {
                    var fIn = fa.inPoint || 0;
                    // Trim 0.25s camera button shake on raw long unsegmented takes > 6s
                    if (editMode === 'layered_story_broll' && (fa.durationSec || 0) > 6.0) {
                        fIn = Number((fIn + 0.20).toFixed(3));
                    }
                    var targetDur = editMode === 'visual_highlights_reel'
                        ? Math.min(fa.durationSec || cutRange[1], cutRange[0] + ((fi % 2) * (cutRange[1] - cutRange[0])))
                        : Math.max(0.8, (fa.durationSec || 2.5) - ((fa.durationSec || 0) > 6.0 ? 0.45 : 0));
                    var fOut = Number(Math.min(fa.outPoint || (fa.inPoint + (fa.durationSec || targetDur)), fIn + Math.max(0.6, targetDur)).toFixed(3));
                    flatSpine.push({ fa: fa, sIn: fIn, sOut: fOut, text: '', speakerId: '' });
                }
            }

            // B8: drop interviewer turns (when known) + consecutive near-identical retakes -> keep LAST complete take
            if (editMode === 'layered_story_broll') {
                var dd = dedupeRetakeWindows(flatSpine, { dropSpeakerIds: opts.dropSpeakerIds });
                flatSpine = dd.kept;
                retakeDedupeLog = dd.dropped.map(function (d) {
                    return {
                        clip_id: d.item.fa.clipId,
                        source_in: _round3(d.item.sIn),
                        source_out: _round3(d.item.sOut),
                        reason: d.reason,
                        kept_clip_id: d.keptItem ? d.keptItem.fa.clipId : '',
                        kept_source_in: d.keptItem ? _round3(d.keptItem.sIn) : null,
                        similarity: d.similarity
                    };
                });
            }

            for (var fk = 0; fk < flatSpine.length; fk++) {
                var fsg = flatSpine[fk];
                var fDefZoom = fsg.fa.maxSafeZoomPct >= 25 ? style.defaultZoomPct4k : style.defaultZoomPct1080;
                validV1.push(buildV1Seg(fsg.fa, fsg.sIn, fsg.sOut,
                    fk === 0 ? 'hook' : (fk === flatSpine.length - 1 ? 'payoff' : 'body'),
                    style.v1ZoomAlternation[fk % style.v1ZoomAlternation.length],
                    Math.min(fsg.fa.maxSafeZoomPct, fDefZoom), null, style.transitionStyle));
            }
        }

        // Compute contiguous V1 timeline windows (NEW spine time) + visible talking ranges
        var totalV1Dur = 0;
        var talkingWindows = [];
        for (var tw = 0; tw < validV1.length; tw++) {
            validV1[tw].timeline_start = Number(totalV1Dur.toFixed(3));
            totalV1Dur += validV1[tw].duration_sec;
            validV1[tw].timeline_end = Number(totalV1Dur.toFixed(3));
            if (validV1[tw].asset_role === 'talking_video') {
                talkingWindows.push({ start: validV1[tw].timeline_start, end: validV1[tw].timeline_end });
            }
        }
        var totalVisibleTalkingSec = talkingWindows.reduce(function (acc, w) { return acc + (w.end - w.start); }, 0);
        // B11: prompt & code agree -> V2 <= 50% of visible talking time, first 2.0s hook keeps the speaker's face
        var maxAllowedV2OverTalkingSec = totalVisibleTalkingSec > 0 ? (totalVisibleTalkingSec * MAX_V2_COVERAGE_RATIO) : totalV1Dur;
        var hookProtectUntilSec = totalVisibleTalkingSec > 0 ? Math.min(HOOK_PROTECT_SEC, Math.max(0.45, totalVisibleTalkingSec * 0.20)) : 0;

        function talkingOverlap(s, e) {
            var ov = 0;
            for (var k = 0; k < talkingWindows.length; k++) {
                ov += Math.max(0, Math.min(e, talkingWindows[k].end) - Math.max(s, talkingWindows[k].start));
            }
            return ov;
        }
        function trimEndToTalkingBudget(s, e, remaining) {
            var end = e;
            for (var it = 0; it < 8; it++) {
                var ov = talkingOverlap(s, end);
                if (ov <= remaining + 1e-6) break;
                end = end - (ov - remaining);
            }
            return Number(end.toFixed(3));
        }

        // B2: AI V2/SFX times are ORIGINAL timeline seconds -> convert into NEW spine time via the V1 spine mapping
        var v2InputTimeBase = opts.v2TimeBase === 'spine' ? 'spine' : 'original';
        function origToSpine(t, snapForward) {
            var tt = Number(t);
            if (!isFinite(tt)) return null;
            if (v2InputTimeBase === 'spine') {
                return (tt >= 0 && tt <= totalV1Dur) ? { time: tt, segIdx: -1, snapped: false } : null;
            }
            for (var q = 0; q < validV1.length; q++) {
                var sg = validV1[q];
                if (sg.orig_timeline_start === null || sg.orig_timeline_start === undefined) continue;
                if (tt >= sg.orig_timeline_start - 0.02 && tt <= sg.orig_timeline_end + 0.02) {
                    var mapped = sg.timeline_start + (tt - sg.orig_timeline_start);
                    return { time: Number(Math.max(sg.timeline_start, Math.min(sg.timeline_end, mapped)).toFixed(3)), segIdx: q, snapped: false };
                }
            }
            if (!snapForward) return null;
            var best = null;
            var bestIdx = -1;
            for (var q2 = 0; q2 < validV1.length; q2++) {
                var sg2 = validV1[q2];
                if (sg2.orig_timeline_start === null || sg2.orig_timeline_start === undefined) continue;
                if (sg2.orig_timeline_start > tt && (!best || sg2.orig_timeline_start < best.orig_timeline_start)) {
                    best = sg2;
                    bestIdx = q2;
                }
            }
            return best ? { time: best.timeline_start, segIdx: bestIdx, snapped: true } : null;
        }

        // 6B. Validate, Convert, De-Cluster & Clamp V2 B-Roll & Still Photo Overlays Across Full Timeline Arc
        var rawV2In = (rawPlan && Array.isArray(rawPlan.v2_broll_overlay_plan)) ? rawPlan.v2_broll_overlay_plan.slice() : [];
        // Reject accidental <0.85s micro-blips
        rawV2In = rawV2In.filter(function (ov) {
            var r = ov && assetById[ov.clip_id];
            if (!r) return false;
            if (r.assetRole === 'accidental_blip') return false;
            if (r.trackType === 'video' && r.assetRole !== 'still_photo' && assets.length >= 4 && Number(r.durationSec) > 0 && Number(r.durationSec) < 0.85) return false;
            return true;
        });
        var aiV2 = [];
        var v2DroppedByTimeBase = 0;
        for (var cv = 0; cv < rawV2In.length; cv++) {
            var ovIn0 = rawV2In[cv];
            var origStart = ovIn0.timeline_start !== undefined && ovIn0.timeline_start !== null ? Number(ovIn0.timeline_start) : 0;
            var origEndRaw = Number(ovIn0.timeline_end);
            var origDur = (isFinite(origEndRaw) && origEndRaw > origStart) ? (origEndRaw - origStart) : (style.brollDurRangeSec[0] || 2.2);
            var sMap = origToSpine(origStart, true);
            if (!sMap) { v2DroppedByTimeBase++; continue; }
            var eMap = isFinite(origEndRaw) ? origToSpine(origEndRaw, false) : null;
            var spEnd = (eMap && eMap.segIdx === sMap.segIdx && !sMap.snapped && eMap.time > sMap.time) ? eMap.time : (sMap.time + origDur);
            aiV2.push(Object.assign({}, ovIn0, {
                timeline_start: Number(sMap.time.toFixed(3)),
                timeline_end: Number(spEnd.toFixed(3)),
                _orig_timeline_start: origStart
            }));
        }

        // Detect clustered V2 bug (e.g. 6 photos crammed into 0..28s of a 170s-525s event!) or empty V2
        // B10: rescued V1 photos no longer force the AI semantic plan to be discarded (they are merged into gaps below)
        var maxAiV2Start = aiV2.reduce(function (mx, ov) { return Math.max(mx, Number(ov && ov.timeline_start) || 0); }, 0);
        var isV2BunchedEarly = (editMode === 'layered_story_broll' && totalV1Dur >= 40 && aiV2.length > 0 && maxAiV2Start < totalV1Dur * 0.42);
        var useFallbackV2 = false;
        var v2Queue = aiV2;

        if ((editMode === 'layered_story_broll' && aiV2.length === 0 && brollAndPhotos.length > 0 && totalV1Dur > 1.2) || isV2BunchedEarly) {
            // Build rich pool of all available still_photo + silent_broll_video cutaways (not already occupying V1)
            var usedOnV1Map = {};
            for (var uv = 0; uv < validV1.length; uv++) usedOnV1Map[validV1[uv].clip_id] = true;
            var cutawayPool = [];
            var seenCutaway = {};
            var pushCutawayCandidate = function (cand) {
                if (!cand || !cand.clipId || seenCutaway[cand.clipId] || usedOnV1Map[cand.clipId]) return;
                if (cand.assetRole === 'accidental_blip') return;
                seenCutaway[cand.clipId] = true;
                cutawayPool.push(cand);
            };
            // Prefer the AI's own semantic choices first, then interleave silent B-roll videos and still photos
            for (var rvi = 0; rvi < aiV2.length; rvi++) {
                var exAsset = assetById[aiV2[rvi].clip_id];
                if (exAsset) pushCutawayCandidate(exAsset);
            }
            var poolPhotos = brollAndPhotos.filter(function (a) { return a.assetRole === 'still_photo'; }).concat(rescuedPhotosForV2);
            var poolBrollVids = brollAndPhotos.filter(function (a) { return a.assetRole === 'silent_broll_video' && (a.durationSec || 0) >= 1.4; });
            var maxPoolLen = Math.max(poolPhotos.length, poolBrollVids.length);
            for (var pi = 0; pi < maxPoolLen; pi++) {
                if (pi < poolBrollVids.length) pushCutawayCandidate(poolBrollVids[pi]);
                if (pi < poolPhotos.length) pushCutawayCandidate(poolPhotos[pi]);
            }

            if (cutawayPool.length > 0 && totalV1Dur > 1.2) {
                useFallbackV2 = true;
                v2Queue = [];
                var safeStartWindow = Math.max(1.2, hookProtectUntilSec + 0.45);
                var safeEndWindow = Math.max(safeStartWindow + 1.5, totalV1Dur - Math.min(3.5, totalV1Dur * 0.06));
                var usableSpan = Math.max(1.5, safeEndWindow - safeStartWindow);
                // Cap cutaway count so spacing feels editorial & breathable (~1 cutaway every 6.5s..14s on long events)
                var maxEditorialCutaways = totalV1Dur >= 60
                    ? Math.min(cutawayPool.length, Math.max(6, Math.floor(totalV1Dur / 8.5)))
                    : cutawayPool.length;
                var selectedCutaways = cutawayPool.slice(0, maxEditorialCutaways);
                var slotStep = usableSpan / Math.max(1, selectedCutaways.length);

                for (var bi = 0; bi < selectedCutaways.length; bi++) {
                    var ba = selectedCutaways[bi];
                    var slotOrigin = safeStartWindow + (bi * slotStep);
                    var prefDur = ba.assetRole === 'still_photo'
                        ? Math.min(3.4, Math.max(2.4, style.brollDurRangeSec[1] || 3.2))
                        : Math.min(ba.durationSec || 3.2, Math.max(2.2, style.brollDurRangeSec[1] || 3.4));
                    var bDur = Number(Math.min(prefDur, Math.max(1.2, slotStep * 0.62)).toFixed(3));
                    var cStartV2 = Number(Math.min(safeEndWindow - bDur, slotOrigin).toFixed(3));
                    if (cStartV2 < safeStartWindow) cStartV2 = Number(safeStartWindow.toFixed(3));
                    var cEndV2 = Number(Math.min(totalV1Dur - 0.2, cStartV2 + bDur).toFixed(3));
                    if (cEndV2 - cStartV2 < 0.8) continue;
                    var bIn = ba.assetRole === 'still_photo'
                        ? 0
                        : Math.max(0, Number(((ba.inPoint || 0) + Math.max(0, ((ba.durationSec || bDur) - bDur) * 0.25)).toFixed(3)));
                    var aiMatch = null;
                    for (var am = 0; am < aiV2.length; am++) { if (aiV2[am].clip_id === ba.clipId) { aiMatch = aiV2[am]; break; } }
                    v2Queue.push({
                        clip_id: ba.clipId,
                        source_in: bIn,
                        source_out: Number((bIn + (cEndV2 - cStartV2)).toFixed(3)),
                        timeline_start: cStartV2,
                        timeline_end: cEndV2,
                        motion_preset: style.photoKenBurnsModes[bi % style.photoKenBurnsModes.length],
                        flash_accent: true,
                        semantic_match_reason: (aiMatch && aiMatch.semantic_match_reason) ? String(aiMatch.semantic_match_reason) : 'توزيع بصري متوازن على امتداد القصة'
                    });
                }
            }
        }

        function buildV2Item(ov, ovRef, tStart, tEnd, idx) {
            var durOv = Number((tEnd - tStart).toFixed(3));
            var isPh = ovRef.assetRole === 'still_photo';
            var ovIn;
            var ovOut;
            var inPt = Number(ovRef.inPoint) || 0;
            var outPt = Number(ovRef.outPoint) || (inPt + (Number(ovRef.durationSec) || durOv));
            if (isPh) {
                ovIn = Math.max(0, Number(ov.source_in) || 0);
                ovOut = Number((ovIn + durOv).toFixed(3));
            } else {
                var reqIn = (ov.source_in !== undefined && ov.source_in !== null) ? Number(ov.source_in) : inPt;
                var rr2 = resolveAiSourceRange(ovRef, reqIn, reqIn + durOv, { proxyTimelineMap: proxyMap });
                if (rr2.basis !== 'media' || rr2.clamped) {
                    sourceRemapLog.push({ layer: 'v2', clip_id: ovRef.clipId, ai_source_in: ov.source_in, basis: rr2.basis, source_in: rr2.source_in });
                }
                ovIn = rr2.source_in;
                var avail = Math.max(0, outPt - inPt);
                if (durOv > avail) durOv = Number(avail.toFixed(3));
                if (ovIn + durOv > outPt) ovIn = Math.max(inPt, outPt - durOv);
                ovOut = Number((ovIn + durOv).toFixed(3));
            }
            if (durOv < 0.4) return null;

            var motionPreset = String(ov.motion_preset || style.photoKenBurnsModes[idx % style.photoKenBurnsModes.length] || 'ken_burns_push');
            var usesTilt = /tilt/i.test(motionPreset) || style.maxTiltDeg > 0;
            var tiltDeg = usesTilt ? (style.maxTiltDeg || 1.2) * (idx % 2 === 0 ? 1 : -1) : 0;
            var panDelta = /pan_left|pan_right/i.test(motionPreset) ? 0.02 : (isPh ? 0.012 : 0);
            var overscanFactor = _computeSafeOverscanFactor(tiltDeg, panDelta, seqAspect);
            var reqOvZoom = typeof ov.target_zoom_pct === 'number'
                ? ov.target_zoom_pct
                : (isPh ? 16 : style.defaultZoomPct4k);
            var clampedOvZoom = Number(Math.max(4, Math.min(ovRef.maxSafeZoomPct, reqOvZoom)).toFixed(2));

            return {
                clip_id: ovRef.clipId,
                node_id: ovRef.nodeId,
                original_media_path: ovRef.mediaPath,
                asset_role: ovRef.assetRole,
                is_still_photo: isPh,
                source_in: Number(ovIn.toFixed(3)),
                source_out: ovOut,
                clip_in_point: isPh ? null : inPt,
                clip_out_point: isPh ? null : outPt,
                timeline_start: Number(tStart.toFixed(3)),
                timeline_end: Number((tStart + durOv).toFixed(3)),
                duration_sec: durOv,
                motion_preset: motionPreset,
                cover_scale_pct: ovRef.coverScalePct,
                target_zoom_pct: clampedOvZoom,
                max_safe_zoom_pct: ovRef.maxSafeZoomPct,
                tilt_deg: Number(tiltDeg.toFixed(2)),
                pan_norm_delta: panDelta,
                overscan_factor: overscanFactor,
                flash_accent: ov.flash_accent !== false,
                shine_opacity: style.shineFlashOpacity,
                lumetri_adjustments: _mergeLumetriWithExposureRecovery(ovRef, ov.lumetri_adjustments, style, bundle.sequenceColorAnchor),
                semantic_match_reason: String(ov.semantic_match_reason || ''),
                time_base: 'spine'
            };
        }

        var validV2 = [];
        var usedV2TalkingSec = 0;
        var lastV2End = 0;

        v2Queue.sort(function (a, b) { return (Number(a.timeline_start) || 0) - (Number(b.timeline_start) || 0); });

        for (var v2i = 0; v2i < v2Queue.length; v2i++) {
            var ov = v2Queue[v2i];
            var ovRef = ov && assetById[ov.clip_id];
            if (!ovRef || ovRef.trackType !== 'video') continue;
            if (/timeline_proxy_720p\.mp4$/i.test(ovRef.mediaPath || '')) continue;

            var tStart = Math.max(lastV2End, Number(ov.timeline_start) || 0);
            if (totalVisibleTalkingSec > 0 && tStart < hookProtectUntilSec) {
                tStart = hookProtectUntilSec;
            }
            var tEnd = Math.min(totalV1Dur, Number(ov.timeline_end) || (tStart + style.brollDurRangeSec[0]));
            if (tEnd - tStart < 0.45) continue;

            // Enforce <= 50% speaker coverage budget measured ONLY over visible talking_video spans
            if (totalVisibleTalkingSec > 0) {
                var remainingBudget = maxAllowedV2OverTalkingSec - usedV2TalkingSec;
                if (remainingBudget < 0.45) break;
                tEnd = trimEndToTalkingBudget(tStart, tEnd, remainingBudget);
                if (tEnd - tStart < 0.45) continue;
            }

            var builtV2 = buildV2Item(ov, ovRef, tStart, tEnd, validV2.length);
            if (!builtV2) continue;
            usedV2TalkingSec += talkingOverlap(builtV2.timeline_start, builtV2.timeline_end);
            validV2.push(builtV2);
            lastV2End = builtV2.timeline_end + 0.25;
        }

        // B10: merge rescued V1 photos into free V2 gaps (keeps the AI's semantic overlays intact)
        var mergedRescuedCount = 0;
        if (!useFallbackV2 && rescuedPhotosForV2.length > 0 && totalV1Dur > 1.2) {
            var rescuedSeen = {};
            for (var rp = 0; rp < rescuedPhotosForV2.length; rp++) {
                var rRef = rescuedPhotosForV2[rp];
                if (!rRef || rescuedSeen[rRef.clipId]) continue;
                rescuedSeen[rRef.clipId] = true;
                if (validV2.some(function (x) { return x.clip_id === rRef.clipId; })) continue;
                var prefPhotoDur = Math.min(3.4, Math.max(2.4, style.brollDurRangeSec[1] || 3.2));
                var gap = _largestFreeGap(validV2, Math.max(hookProtectUntilSec, 0), totalV1Dur - 0.3, 0.25);
                if (!gap || gap.len < 1.2 + 0.5) break;
                var gDur = Math.min(prefPhotoDur, gap.len - 0.5);
                var gStart = gap.start + (gap.len - gDur) / 2;
                var gEnd = gStart + gDur;
                if (totalVisibleTalkingSec > 0) {
                    var remB = maxAllowedV2OverTalkingSec - usedV2TalkingSec;
                    if (remB < 0.8) break;
                    gEnd = trimEndToTalkingBudget(gStart, gEnd, remB);
                    if (gEnd - gStart < 0.8) break;
                }
                var builtR = buildV2Item({
                    clip_id: rRef.clipId,
                    source_in: 0,
                    flash_accent: true,
                    semantic_match_reason: 'صورة منقولة من V1 إلى فجوة V2 (حماية الصوت A1)'
                }, rRef, gStart, gEnd, validV2.length);
                if (!builtR) continue;
                usedV2TalkingSec += talkingOverlap(builtR.timeline_start, builtR.timeline_end);
                validV2.push(builtR);
                validV2.sort(function (a, b) { return a.timeline_start - b.timeline_start; });
                mergedRescuedCount++;
            }
        }

        // 6C. Validate & Enrich A2 SFX Plan (B2: ORIGINAL timeline seconds -> spine time; SFX inside cut gaps are dropped)
        var rawSfx = (rawPlan && Array.isArray(rawPlan.sfx_plan)) ? rawPlan.sfx_plan : [];
        var validSfx = [];
        for (var si = 0; si < rawSfx.length; si++) {
            var sf = rawSfx[si];
            if (!sf) continue;
            var sfMap = origToSpine(sf.time, false);
            if (!sfMap) continue;
            var stTime = sfMap.time;
            if (!isFinite(stTime) || stTime < 0.15 || stTime > totalV1Dur - 0.1) continue;
            validSfx.push({
                time: Number(stTime.toFixed(3)),
                sfx_role: String(sf.sfx_role || style.sfxRoles[validSfx.length % style.sfxRoles.length] || 'whoosh'),
                gain_db: Math.max(-28, Math.min(-10, Number(sf.gain_db) || -16))
            });
        }
        if (validSfx.length === 0) {
            for (var v2s = 0; v2s < validV2.length; v2s++) {
                if (validV2[v2s].timeline_start >= 0.2) {
                    validSfx.push({
                        time: validV2[v2s].timeline_start,
                        sfx_role: style.sfxRoles[v2s % style.sfxRoles.length] || 'whoosh',
                        gain_db: -16
                    });
                }
            }
        }

        // 6D. Standalone / Overhanging A1 Audio Bed Plan (Preserves standalone A1 soundtrack/VO & trims overhang cleanly to V1 end on cloned sequence!)
        var a1AudioBedPlan = null;
        var v1HasLinkedTalkingAudio = validV1.some(function (v1Seg) {
            var aRef = assetById[v1Seg.clip_id];
            return Boolean(aRef && aRef.trackType === 'video' && aRef.hasAudioStream && v1Seg.asset_role === 'talking_video');
        });
        if (voAssets.length > 0 && totalV1Dur > 0.2) {
            var primaryBed = voAssets[0];
            if (!v1HasLinkedTalkingAudio || bundle.hasOverhangingAudio) {
                var bedSourceIn = Math.max(0, Number(primaryBed.inPoint) || 0);
                var bedAvail = Math.max(0.5, (Number(primaryBed.outPoint) || primaryBed.durationSec || totalV1Dur) - bedSourceIn);
                var targetBedDur = Number(Math.min(totalV1Dur, bedAvail).toFixed(3));
                a1AudioBedPlan = {
                    place_on_a1: !v1HasLinkedTalkingAudio,
                    trim_to_visual_end: true,
                    clip_id: primaryBed.clipId,
                    node_id: primaryBed.nodeId || '',
                    original_media_path: primaryBed.mediaPath || '',
                    name: primaryBed.name || '',
                    source_in: bedSourceIn,
                    source_out: Number((bedSourceIn + targetBedDur).toFixed(3)),
                    target_duration_sec: Number(totalV1Dur.toFixed(3)),
                    original_audio_duration_sec: bundle.audioDurationSec || primaryBed.durationSec || 0,
                    original_visual_duration_sec: bundle.visualDurationSec || totalV1Dur,
                    fade_out_sec: Math.min(1.5, Number((totalV1Dur * 0.15).toFixed(2)))
                };
            }
        }

        return {
            edit_mode: editMode,
            story_summary_ar: String((rawPlan && rawPlan.story_summary_ar) || ('مونتاج تكيفي متعدد الطبقات وتوحيد ألوان بستايل ' + style.nameAr)),
            applied_style: {
                id: style.id,
                nameAr: style.nameAr,
                nameEn: style.nameEn,
                creativeDirection: style.creativeDirection
            },
            sequence_width: bundle.seqWidth || 1920,
            sequence_height: bundle.seqHeight || 1080,
            sequence_color_anchor: bundle.sequenceColorAnchor || null,
            total_planned_duration_sec: Number(totalV1Dur.toFixed(3)),
            v1_spine_plan: validV1,
            v2_broll_overlay_plan: validV2,
            a1_audio_bed_plan: a1AudioBedPlan,
            sfx_plan: validSfx,
            hot_keywords: Array.isArray(rawPlan && rawPlan.hot_keywords) ? rawPlan.hot_keywords : [],
            time_base: 'spine',
            v2_time_base: 'spine',
            ai_v2_input_time_base: v2InputTimeBase,
            v2_coverage_policy: { max_ratio: MAX_V2_COVERAGE_RATIO, hook_protect_sec: Number(hookProtectUntilSec.toFixed(3)), used_talking_sec: Number(usedV2TalkingSec.toFixed(3)) },
            v2_dropped_outside_spine_count: v2DroppedByTimeBase,
            v2_fallback_even_spacing: useFallbackV2,
            rescued_photos_merged_count: mergedRescuedCount,
            source_range_remaps: sourceRemapLog,
            retake_dedupe: retakeDedupeLog
        };
    }

    async function planVisualEventMontageOnFal(params) {
        var p = params || {};
        var style = p.tombolaStyle || drawTombolaEventStyle({ styleId: p.stylePreset, contentHint: p.contentHint });
        var payload = buildFalVisualDirectorPayload({
            modelId: p.modelId || 'google/gemini-3.1-pro-preview',
            falUrls: p.falUrls || {},
            geometryManifest: p.geometryManifest || {},
            transcriptWords: p.transcriptWords || [],
            tombolaStyle: style,
            userBrief: p.userBrief || '',
            audioBase64: p.audioBase64 || '',
            audioFormat: p.audioFormat || 'wav'
        });

        var aiOut = await _callFalOpenRouterJson(payload, p.falKey);
        var validated = validateAndClampVisualEventPlan(
            aiOut.plan,
            p.classifiedBundle,
            style,
            {
                hasSpeech: (p.transcriptWords && p.transcriptWords.length > 0) || (p.classifiedBundle && p.classifiedBundle.hasSpokenDialogue),
                proxyTimelineMap: (p.geometryManifest && Array.isArray(p.geometryManifest.proxyTimelineMap)) ? p.geometryManifest.proxyTimelineMap : [],
                dropSpeakerIds: p.dropSpeakerIds || []
            }
        );
        validated.fal_usage = aiOut.usage || null;
        validated.fal_model_used = payload.model;
        return validated;
    }

    // ========================================================================
    // 8. "ANY HEROES" REUSABLE API (SUPER anyheroespro mode #10) — deterministic, zero network
    // ========================================================================
    /**
     * Probes & classifies every timeline asset (talking_video / silent_broll_video / still_photo /
     * voiceover_audio / accidental_blip) via probeAndClassifyTimelineAssets and adds role buckets.
     */
    async function classifyAssetsForHeroes(rawSnap, opts) {
        var cls = await probeAndClassifyTimelineAssets(rawSnap, opts || {});
        var byRole = { talking_video: [], silent_broll_video: [], still_photo: [], voiceover_audio: [], accidental_blip: [] };
        (cls.assets || []).forEach(function (a) {
            if (!a) return;
            if (!byRole[a.assetRole]) byRole[a.assetRole] = [];
            byRole[a.assetRole].push(a);
        });
        cls.byRole = byRole;
        return cls;
    }

    function _normKeyword(s) {
        return _normWordsForSimilarity(s).join(' ');
    }

    /**
     * Deterministic V2 overlay plan (photos + silent B-roll with Ken Burns) for an already-built dialogue spine.
     * params:
     *  - spineTimeMapping: [{source_start,source_end,timeline_start,timeline_end}] (original-timeline -> spine)
     *                      or executor format [{clipId,sourceStart,sourceEnd,newStart,newEnd}] (media -> spine)
     *  - assets: classified assets (probeAndClassifyTimelineAssets / classifyAssetsForHeroes .assets)
     *  - captions: captions in NEW spine time (default) — set captionsTimeBase:'original' to convert them
     *  - hotKeywords: [string] extra keywords to anchor overlays on
     *  - styleId: Tombola style id (default luxury_event_gold)
     * Returns { time_base:'spine', v2_broll_overlay_plan:[...], sfx_plan:[...], coverage_sec, ... }.
     * Rules: no overlay inside the first 2.0s hook, coverage <= 50% of the spine, no overlaps, B-roll media
     * stays inside its own [inPoint,outPoint] window, overlays start on keyword times when available.
     */
    function planBrollOverlayForSpine(params) {
        var p = params || {};
        var style = drawTombolaEventStyle({ styleId: p.styleId || 'luxury_event_gold' });
        if (p.styleId && style.id !== String(p.styleId).toLowerCase()) {
            style = ANYHEROESPRO_EVENT_TOMBOLA_STYLES.filter(function (s) { return s.id === 'luxury_event_gold'; })[0] || ANYHEROESPRO_EVENT_TOMBOLA_STYLES[0];
        }
        var assets = Array.isArray(p.assets) ? p.assets : [];
        var mapping = convertSpineTimeMappingToOriginal(p.spineTimeMapping, assets)
            .filter(function (m) { return m.timeline_end > m.timeline_start; })
            .sort(function (a, b) { return a.timeline_start - b.timeline_start; });
        var totalDur = mapping.reduce(function (mx, m) { return Math.max(mx, m.timeline_end); }, 0);
        if (!(totalDur > 0) && Number(p.spineDurationSec) > 0) totalDur = Number(p.spineDurationSec);
        var seqW = Number(p.seqWidth) || 1920;
        var seqH = Number(p.seqHeight) || 1080;
        var seqAspect = Math.max(seqW, seqH) / Math.max(1, Math.min(seqW, seqH));
        var coverageRatio = typeof p.maxCoverageRatio === 'number' ? Math.min(MAX_V2_COVERAGE_RATIO, p.maxCoverageRatio) : MAX_V2_COVERAGE_RATIO;
        var hook = Math.min(HOOK_PROTECT_SEC, Math.max(0, totalDur * 0.5));
        var budget = totalDur * coverageRatio;
        var empty = {
            time_base: 'spine', style_id: style.id, total_spine_duration_sec: _round3(totalDur), hook_protect_sec: hook,
            coverage_sec: 0, coverage_ratio: 0, max_coverage_ratio: coverageRatio, keyword_anchors_used: [],
            v2_broll_overlay_plan: [], sfx_plan: []
        };
        if (!(totalDur > hook + 1.0)) return empty;

        // 1. Deterministic cutaway pool: interleave silent B-roll and still photos (input order), skip blips & proxies
        var vids = [];
        var photos = [];
        var seen = {};
        assets.forEach(function (a) {
            if (!a || !a.clipId || seen[a.clipId]) return;
            if (/timeline_proxy_720p|storyboard_720p_sheet/i.test(String(a.mediaPath || ''))) return;
            if (a.assetRole === 'still_photo') { seen[a.clipId] = true; photos.push(a); }
            else if (a.assetRole === 'silent_broll_video' && (Number(a.durationSec) || 0) >= 0.85) { seen[a.clipId] = true; vids.push(a); }
        });
        var pool = [];
        for (var pi = 0; pi < Math.max(vids.length, photos.length); pi++) {
            if (pi < vids.length) pool.push(vids[pi]);
            if (pi < photos.length) pool.push(photos[pi]);
        }
        if (pool.length === 0) return empty;

        // 2. Keyword anchors (important captions or hot keyword matches), in spine time
        var hotNorm = (Array.isArray(p.hotKeywords) ? p.hotKeywords : []).map(_normKeyword).filter(Boolean);
        var anchors = [];
        (Array.isArray(p.captions) ? p.captions : []).forEach(function (c) {
            if (!c) return;
            var txt = String(c.text || c.word || '');
            var n = _normKeyword(txt);
            var isHot = c.important === true || c.hotKeyword === true || hotNorm.some(function (h) { return h && n && (n.indexOf(h) !== -1 || h.indexOf(n) !== -1 && n.length >= 4); });
            if (!isHot) return;
            var t = Number(c.start);
            if (!isFinite(t)) return;
            if (p.captionsTimeBase === 'original') {
                var hit = null;
                for (var k = 0; k < mapping.length; k++) {
                    if (t >= mapping[k].source_start && t < mapping[k].source_end) { hit = mapping[k]; break; }
                }
                if (!hit) return;
                t = hit.timeline_start + (t - hit.source_start);
            }
            anchors.push({ time: _round3(t), keyword: txt.trim() });
        });
        anchors.sort(function (a, b) { return a.time - b.time; });

        var minGap = 1.5;   // breathing room so the speaker's face reappears between cutaways
        var maxOverlays = Math.max(1, Math.min(pool.length, Math.floor(totalDur / 6)));
        var placed = [];
        var used = 0;
        var poolIdx = 0;

        function prefDurFor(a) {
            var rng = style.brollDurRangeSec || [2.4, 3.4];
            if (a.assetRole === 'still_photo') return Math.min(3.4, Math.max(2.4, (rng[0] + rng[1]) / 2));
            return Math.max(1.2, Math.min(Number(a.durationSec) || rng[1], rng[1]));
        }
        function fits(s, e) {
            if (s < hook - 1e-6 || e > totalDur - 0.2 + 1e-6 || e - s < 0.8) return false;
            for (var q = 0; q < placed.length; q++) {
                if (s < placed[q].timeline_end + minGap && e > placed[q].timeline_start - minGap) return false;
            }
            return true;
        }
        function place(a, s, dur, reason, keyword) {
            var remaining = budget - used;
            var d = Math.min(dur, remaining, totalDur - 0.2 - s);
            if (d < 0.8) return false;
            var e = s + d;
            if (!fits(s, e)) return false;
            var isPh = a.assetRole === 'still_photo';
            var inPt = Number(a.inPoint) || 0;
            var outPt = Number(a.outPoint) || (inPt + (Number(a.durationSec) || d));
            var sIn = 0;
            if (!isPh) {
                if (outPt - inPt < d) { d = Math.max(0.8, outPt - inPt); e = s + d; }
                sIn = Math.min(outPt - d, inPt + Math.max(0, ((outPt - inPt) - d) * 0.25));
                sIn = Math.max(inPt, sIn);
            }
            var idx = placed.length;
            var motion = style.photoKenBurnsModes[idx % style.photoKenBurnsModes.length] || 'ken_burns_push';
            var usesTilt = /tilt/i.test(motion);
            var tilt = usesTilt ? (style.maxTiltDeg || 1.0) * (idx % 2 === 0 ? 1 : -1) : 0;
            var pan = /pan_left|pan_right/i.test(motion) ? 0.02 : (isPh ? 0.012 : 0);
            var reqZoom = isPh ? 16 : (style.defaultZoomPct1080 || 10);
            var maxSafe = Number(a.maxSafeZoomPct) || (isPh ? 12 : 8);
            placed.push({
                clip_id: a.clipId,
                node_id: a.nodeId || '',
                original_media_path: a.mediaPath || '',
                name: a.name || '',
                asset_role: a.assetRole,
                is_still_photo: isPh,
                source_in: _round3(sIn),
                source_out: _round3(sIn + d),
                clip_in_point: isPh ? null : inPt,
                clip_out_point: isPh ? null : outPt,
                timeline_start: _round3(s),
                timeline_end: _round3(e),
                duration_sec: _round3(d),
                motion_preset: motion,
                cover_scale_pct: a.coverScalePct || 100,
                target_zoom_pct: Number(Math.max(4, Math.min(maxSafe, reqZoom)).toFixed(2)),
                max_safe_zoom_pct: maxSafe,
                tilt_deg: Number(tilt.toFixed(2)),
                pan_norm_delta: pan,
                overscan_factor: _computeSafeOverscanFactor(tilt, pan, seqAspect),
                flash_accent: true,
                shine_opacity: style.shineFlashOpacity,
                lumetri_adjustments: _mergeLumetriWithExposureRecovery(a, null, style, p.sequenceColorAnchor || null),
                semantic_match_reason: reason,
                keyword: keyword || '',
                time_base: 'spine'
            });
            used += d;
            return true;
        }

        // 3. Keyword-aligned placements
        var anchorsUsed = [];
        for (var ai = 0; ai < anchors.length && placed.length < maxOverlays && poolIdx < pool.length; ai++) {
            var an = anchors[ai];
            var s0 = Math.max(hook, an.time);
            var cand = pool[poolIdx];
            if (place(cand, s0, prefDurFor(cand), 'مزامنة مع الكلمة المفتاحية: ' + an.keyword, an.keyword)) {
                anchorsUsed.push({ time: an.time, keyword: an.keyword, clip_id: cand.clipId });
                poolIdx++;
            }
        }

        // 4. Fill remaining pool into the largest free non-hook gaps (even editorial rhythm)
        var guard = 0;
        while (placed.length < maxOverlays && poolIdx < pool.length && budget - used >= 0.8 && guard++ < 64) {
            var nextA = pool[poolIdx];
            var want = Math.min(prefDurFor(nextA), budget - used);
            var gap = _largestFreeGap(placed, hook, totalDur - 0.2, minGap);
            if (!gap || gap.len < want) break;
            var sG = gap.start + (gap.len - want) / 2;
            if (!place(nextA, sG, want, 'توزيع بصري متوازن على فجوة بدون كلمات مفتاحية', '')) break;
            poolIdx++;
        }

        placed.sort(function (a, b) { return a.timeline_start - b.timeline_start; });
        var sfx = placed.map(function (o, i) {
            return { time: o.timeline_start, sfx_role: style.sfxRoles[i % style.sfxRoles.length] || 'whoosh', gain_db: -18 };
        });
        return {
            time_base: 'spine',
            style_id: style.id,
            total_spine_duration_sec: _round3(totalDur),
            hook_protect_sec: hook,
            coverage_sec: _round3(used),
            coverage_ratio: Number((used / totalDur).toFixed(4)),
            max_coverage_ratio: coverageRatio,
            keyword_anchors_used: anchorsUsed,
            v2_broll_overlay_plan: placed,
            sfx_plan: sfx
        };
    }

    return {
        ANYHEROESPRO_EVENT_TOMBOLA_STYLES: ANYHEROESPRO_EVENT_TOMBOLA_STYLES,
        drawTombolaEventStyle: drawTombolaEventStyle,
        resolveFalApiKey: resolveFalApiKey,
        resolveFfmpegPair: resolveFfmpegPair,
        probeAndClassifyTimelineAssets: probeAndClassifyTimelineAssets,
        computeAdaptiveProxyWindows: computeAdaptiveProxyWindows,
        build720pProxyAndStoryboards: build720pProxyAndStoryboards,
        uploadAudioFileToFalCdn: uploadAudioFileToFalCdn,
        uploadVisualPackageToFal: uploadVisualPackageToFal,
        buildFalVisualDirectorPayload: buildFalVisualDirectorPayload,
        validateAndClampVisualEventPlan: validateAndClampVisualEventPlan,
        planVisualEventMontageOnFal: planVisualEventMontageOnFal,
        // B2/B3/B4/B5/B6/B8 helpers
        resolveAiSourceRange: resolveAiSourceRange,
        dedupeRetakeWindows: dedupeRetakeWindows,
        convertSpineTimeMappingToOriginal: convertSpineTimeMappingToOriginal,
        remapCaptionsToSpineWordLevel: remapCaptionsToSpineWordLevel,
        validateReusableCaptions: validateReusableCaptions,
        resolveEnhancedMasterAudioPath: resolveEnhancedMasterAudioPath,
        MAX_V2_COVERAGE_RATIO: MAX_V2_COVERAGE_RATIO,
        HOOK_PROTECT_SEC: HOOK_PROTECT_SEC,
        // SUPER anyheroespro mode #10 "ANY HEROES" API
        classifyAssetsForHeroes: classifyAssetsForHeroes,
        planBrollOverlayForSpine: planBrollOverlayForSpine
    };
}));
