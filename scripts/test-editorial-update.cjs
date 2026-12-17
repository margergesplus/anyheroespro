// Offline fixtures: execute the CEP reader against a simulated timeline, never touch Premiere or media.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r/g, '');
const file = 'js/anyheroespro-color-unify.js';
const template = read('plugin-src/index.template.html');
const scripts = [...template.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
assert(scripts.includes(file) && scripts.indexOf(file) < scripts.indexOf('js/main.js'), 'Mode 10 needs the color planner loaded before main');
const code = read('plugin/' + file);
assert.equal(code, read('plugin-src/' + file), 'shipped planner should match source');
function clip(name, start, duration, offset = 0) {
    return { name, start: { seconds: start }, end: { seconds: start + duration },
        inPoint: { seconds: offset }, outPoint: { seconds: offset + duration },
        projectItem: { getMediaPath: () => path.resolve(name) } };
}
const track = (...clips) => ({ clips: Object.assign(clips, { numItems: clips.length }) });
const tracks = [track(clip('talk.mov', 0, 10, 11)), track(clip('still.jpg', 3, 1), clip('caption_1.mov', 5, 2)), track(clip('overlay.mov', 1, 3))];
const seq = { name: 'Clone', sequenceID: '42', videoTracks: Object.assign(tracks, { numTracks: tracks.length }) };
const probes = [], host = { app: { project: { activeSequence: seq } } };
const panel = { findFFmpeg: () => 'ffmpeg', csInterface: { evalScript(script, cb) { cb(vm.runInNewContext(script, host)); } } };
const deps = { path, fs: { existsSync: () => true }, child_process: { execFile(cmd, args, opts, cb) {
    probes.push(args);
    const movie = args.includes(path.resolve('talk.mov'));
    const levels = { YAVG: movie ? 120 : 30, UAVG: 128, VAVG: movie ? 128 : 180, SATAVG: movie ? 20 : 4 };
    cb(null, Object.entries(levels).map(([k,v]) => `lavfi.signalstats.${k}=${v}`).join('\n'), '');
} } };
vm.runInNewContext(code, { window: panel, setTimeout, clearTimeout, require: name => deps[name] });
const plan = panel.AnyheroesproColorUnify.planColorUnification;
const ref = { key: 'hero', kind: 'video', yAvg: 120, uAvg: 128, vAvg: 128, satAvg: 20 };
const result = plan([ref, { ...ref, key: 'bright', yAvg: 220, satAvg: 80 }, { ...ref, key: 'bad', uAvg: null }]);
assert.equal(result.stats.assets, 2);
assert(result.perAsset.hero.noop);
assert.equal(result.perAsset.bright.exposure, -0.8);
assert.equal(result.perAsset.bright.saturation, 90);
assert.equal(plan([]).reference, null);
const target = { targetSequenceName: seq.name, targetSequenceId: seq.sequenceID };
const preview = panel.anyheroesproUnifyColorOnTimeline;
(async () => {
    assert.equal((await preview({targetSequenceName: seq.name})).success, false);
    assert.equal((await preview({...target, targetSequenceId: '43'})).success, false);
    assert.equal((await preview({...target, targetSequenceName: 'Other'})).success, false);
    assert.equal(probes.length, 0, 'unverified targets must not be scanned');
    const out = await preview(target);
    assert(out.success && out.previewOnly);
    assert.equal(out.planned, 1);
    assert.equal(out.applied, 0);
    assert.equal(out.reference.key, '0:0');
    assert.equal(out.perAsset['1:0'].exposure, 0.8);
    assert.equal(out.perAsset['1:0'].temperature, -14);
    assert.equal(out.perAsset['1:0'].tint, -9);
    assert.equal(out.perAsset['1:0'].saturation, 114);
    assert.equal(probes.length, 2, 'skip captions and tracks above V2');
    assert.equal(probes[0][probes[0].indexOf('-ss') + 1], '16.00');
    assert(!probes[1].includes('-ss'), 'still images have no seek point');
    const stale = preview(target);
    seq.sequenceID = '43';
    assert.equal((await stale).error, 'preview_stale', 'switches during probing invalidate even same-name previews');
    seq.sequenceID = '42';
    deps.child_process.execFile = (cmd, args, opts, cb) => cb(new Error('unavailable'));
    assert.equal((await preview(target)).error, 'no_measured_clips');
    console.log('Mode 10 preview: target guards, stale timeline, failed probes, track filtering, midpoint, reference and correction caps passed.');
})().catch(err => { console.error(err); process.exitCode = 1; });
