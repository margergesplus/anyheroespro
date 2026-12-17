/** Mode 10: preview bounded color adjustments, never write grades or change the timeline. */
(function (root) {
    'use strict';
    var CAPS = { exposure: 0.8, temperature: 14, tint: 9, satMin: 90, satMax: 114 };

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function r2(v) { return Math.round(v * 100) / 100; }
    function median(arr) { var s = arr.slice().sort(function (a, b) { return a - b; }); var m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; }

    function pickReference(assets) {
        var vids = assets.filter(function (a) { return a.kind !== 'photo' && isFinite(a.yAvg); });
        var pool = vids.length ? vids : assets.slice();
        if (!pool.length) return null;
        var medY = median(pool.map(function (a) { return a.yAvg; }));
        var medU = median(pool.map(function (a) { return a.uAvg; }));
        var medV = median(pool.map(function (a) { return a.vAvg; }));
        // hero shot = most screen time among well-exposed, near-neutral clips; else the clip closest to the group median
        var good = pool.filter(function (a) { return a.yAvg >= 85 && a.yAvg <= 165 && Math.abs((a.vAvg - 128) - (a.uAvg - 128)) < 14; });
        var cand = good.length ? good : pool;
        cand.sort(function (a, b) {
            var sa = (a.weightSec || 0) - (Math.abs(a.yAvg - medY) + Math.abs(a.uAvg - medU) + Math.abs(a.vAvg - medV)) * 0.15;
            var sb = (b.weightSec || 0) - (Math.abs(b.yAvg - medY) + Math.abs(b.uAvg - medU) + Math.abs(b.vAvg - medV)) * 0.15;
            return sb - sa;
        });
        return cand[0];
    }

    function correctionFor(a, ref, opts) {
        opts = opts || {};
        var dY = ref.yAvg - a.yAvg;                 // + clip darker than reference
        var dU = a.uAvg - ref.uAvg, dV = a.vAvg - ref.vAvg;
        var warmExcess = dV - dU;                   // + clip warmer than reference
        var magentaExcess = (dU + dV) / 2;          // + clip more magenta; - greener
        var out = { exposure: 0, temperature: 0, tint: 0, saturation: 100, contrast: 0, highlights: 0, shadows: 0 };
        if (Math.abs(dY) > 4) out.exposure = r2(clamp(dY / 70, -CAPS.exposure, CAPS.exposure));
        if (dY > 18) out.shadows = Math.round(clamp(dY * 0.3, 0, 18));
        if (dY < -18) out.highlights = Math.round(clamp(dY * 0.35, -20, 0));
        if (Math.abs(warmExcess) > 1.5) out.temperature = r2(clamp(-warmExcess * 0.9, -CAPS.temperature, CAPS.temperature));
        if (Math.abs(magentaExcess) > 2) out.tint = r2(clamp(-magentaExcess * 0.6, -CAPS.tint, CAPS.tint));
        if (a.satAvg > 1 && ref.satAvg > 1) {
            var ratio = ref.satAvg / a.satAvg;
            // skin/brand safety: photos are often punchier — never push saturation outside a narrow window
            out.saturation = Math.round(clamp(100 * (1 + (ratio - 1) * 0.6), CAPS.satMin, CAPS.satMax));
        }
        if (a.kind === 'photo') out.contrast = Math.round(clamp((a.yHigh - a.yLow) > 0 && (ref.yHigh - ref.yLow) > 0 ? ((ref.yHigh - ref.yLow) - (a.yHigh - a.yLow)) * 0.12 : 0, -10, 10));
        var tiny = Math.abs(out.exposure) < 0.06 && Math.abs(out.temperature) < 1.5 && Math.abs(out.tint) < 1.5 && Math.abs(out.saturation - 100) < 3 && !out.contrast;
        out.noop = tiny;
        return out;
    }

    function planColorUnification(assets, opts) {
        opts = opts || {};
        var list = (assets || []).filter(function (a) { return a && a.key && [a.yAvg, a.uAvg, a.vAvg].every(function (n) { return Number.isFinite(n) && n >= 0 && n <= 255; }); });
        var ref = opts.referenceKey ? (list.filter(function (a) { return a.key === opts.referenceKey; })[0] || pickReference(list)) : pickReference(list);
        if (!ref) return { reference: null, perAsset: {}, stats: { assets: 0, corrected: 0 } };
        // Saturation target = median of the speaker/video clips (one flat log clip must not desaturate everything).
        var vidSats = list.filter(function (a) { return a.kind !== 'photo' && a.satAvg > 0; }).map(function (a) { return a.satAvg; });
        if (vidSats.length >= 3) ref = Object.assign({}, ref, { satAvg: median(vidSats) });
        var per = Object.create(null), corrected = 0, spreadBefore = [], spreadAfter = [];
        list.forEach(function (a) {
            var c = a.key === ref.key ? { exposure: 0, temperature: 0, tint: 0, saturation: 100, contrast: 0, highlights: 0, shadows: 0, noop: true, reference: true } : correctionFor(a, ref, opts);
            per[a.key] = c;
            if (!c.noop) corrected++;
            spreadBefore.push(Math.abs(ref.yAvg - a.yAvg));
            spreadAfter.push(Math.abs(ref.yAvg - (a.yAvg + c.exposure * 70)));
        });
        return {
            reference: { key: ref.key, kind: ref.kind, yAvg: ref.yAvg, uAvg: ref.uAvg, vAvg: ref.vAvg, satAvg: ref.satAvg },
            perAsset: per,
            stats: { assets: list.length, corrected: corrected, lumaSpreadBefore: r2(median(spreadBefore)), lumaSpreadAfter: r2(median(spreadAfter)) }
        };
    }

    // Read just the two picture tracks. The panel never sends a write command to the host.
    function readPictureTracks() {
        var seq = app.project.activeSequence;
        if (!seq) return '';
        var clips = [];
        for (var v = 0; v < Math.min(2, seq.videoTracks.numTracks); v++) {
            var track = seq.videoTracks[v];
            for (var i = 0; i < track.clips.numItems; i++) {
                var clip = track.clips[i];
                if (/^caption_\d+/i.test(String(clip.name || ''))) continue;
                try {
                    clips.push({ key: v + ':' + i, mediaPath: String(clip.projectItem.getMediaPath()),
                        start: clip.start.seconds, end: clip.end.seconds,
                        inPoint: clip.inPoint.seconds, outPoint: clip.outPoint.seconds });
                } catch (_) { /* Generated items have no source file. */ }
            }
        }
        return JSON.stringify({ id: String(seq.sequenceID || ''), name: seq.name, clips: clips });
    }

    function snapshot() {
        return new Promise(function (resolve) {
            var timer = setTimeout(function () { resolve(''); }, 4000);
            try {
                var cs = root.csInterface || new CSInterface();
                cs.evalScript('(function(){try{return (' + readPictureTracks.toString() + ')();}catch(e){return "";}})()', function (text) {
                    clearTimeout(timer);
                    resolve(text);
                });
            } catch (_) { clearTimeout(timer); resolve(''); }
        });
    }

    function measure(ffmpeg, job, timeout) {
        return new Promise(function (resolve) {
            var args = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file,pipe'];
            if (!job.photo) args.push('-ss', job.at.toFixed(2));
            args.push('-i', job.file, '-an', '-frames:v', '1', '-vf',
                'scale=320:-2,format=yuv420p,signalstats,metadata=print:file=-', '-f', 'null', '-');
            require('child_process').execFile(ffmpeg, args, { windowsHide: true, timeout: timeout }, function (err, stdout) {
                if (err) return resolve(null);
                function value(key) {
                    var m = new RegExp('signalstats\\.' + key + '=([0-9.]+)').exec(stdout);
                    return m ? Number(m[1]) : NaN;
                }
                resolve({ yAvg: value('YAVG'), uAvg: value('UAVG'), vAvg: value('VAVG'),
                    satAvg: value('SATAVG'), yLow: value('YLOW'), yHigh: value('YHIGH') });
            });
        });
    }

    async function preview(opts) {
        opts = opts || {};
        if (!opts.targetSequenceId || !opts.targetSequenceName) return { success: false, error: 'missing_clone_identity' };
        var before = await snapshot();
        var tl;
        try { tl = JSON.parse(before); } catch (_) { return { success: false, error: 'no_active_sequence' }; }
        if (!tl || tl.id !== String(opts.targetSequenceId) || tl.name !== opts.targetSequenceName) {
            return { success: false, error: 'active_sequence_mismatch' };
        }
        var ffmpeg = typeof root.findFFmpeg === 'function' && root.findFFmpeg();
        if (!ffmpeg) return { success: false, error: 'ffmpeg_unavailable' };
        var fs = require('fs'), path = require('path'), jobs = Object.create(null), weights = Object.create(null);
        var clips = tl.clips.filter(function (clip) {
            var file = clip.mediaPath;
            var photo = /\.(jpe?g|png|webp|heic|tiff?|bmp)$/i.test(file);
            if (!photo && !/\.(mp4|mov|mxf|m4v|avi|webm|mkv|mts|m2ts)$/i.test(file)) return false;
            if (!path.isAbsolute(file) || !fs.existsSync(file) || !(clip.end > clip.start)) return false;
            var at = photo ? 0 : (clip.inPoint + clip.outPoint) / 2;
            if (!Number.isFinite(at) || at < 0) return false;
            var key = file + '|' + at.toFixed(2);
            clip.job = jobs[key] || (jobs[key] = { file: file, at: at, photo: photo });
            weights[file] = (weights[file] || 0) + clip.end - clip.start;
            return true;
        });
        // Bound optional work on long sequences; no unprobed shot is treated as measured.
        var keys = Object.keys(jobs), next = 0, deadline = Date.now() + 12000;
        async function worker() {
            while (next < keys.length && !root._anyheroesproAbortRequested) {
                var remaining = deadline - Date.now();
                if (remaining <= 0) break;
                var job = jobs[keys[next++]];
                job.stats = await measure(ffmpeg, job, Math.min(remaining, 5000));
            }
        }
        await Promise.all([worker(), worker(), worker()]);
        if (root._anyheroesproAbortRequested || before !== await snapshot()) return { success: false, error: 'preview_stale' };
        var assets = clips.filter(function (c) { return c.job.stats; }).map(function (c) {
            return Object.assign({ key: c.key, kind: c.job.photo ? 'photo' : 'video', weightSec: weights[c.mediaPath] }, c.job.stats);
        });
        var plan = planColorUnification(assets, opts);
        if (!plan.reference) return { success: false, error: 'no_measured_clips' };
        return Object.assign(plan, { success: true, previewOnly: true, applied: 0, planned: plan.stats.corrected,
            unmeasured: clips.length - plan.stats.assets, sequenceId: tl.id });
    }

    root.AnyheroesproColorUnify = { planColorUnification: planColorUnification };
    root.anyheroesproUnifyColorOnTimeline = preview;
})(window);
