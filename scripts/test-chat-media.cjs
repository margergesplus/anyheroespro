'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const cp = require('child_process');
const {EventEmitter} = require('events');
const {PassThrough} = require('stream');
const {join} = path;
const source = join(__dirname, '../plugin-src/bridge/chat-media.cjs');
const {createMedia} = require(source);

// Explicit opt-in for a developer's known synthetic fixture. Never scan a user's media folder.
for (const action of ['probe','silence','pipeline','motion','reference']) {
  const enabled = (process.env.AH_MEDIA_SYNTHETIC_TESTS || '').split(',').includes(action);
  test('installed engines: '+action, {skip:!enabled}, async () => {
    const clip = join(os.tmpdir(),'anyheroes-qa-lab','media','clip_a.mp4');
    const res = await createMedia().run(action, action === 'motion' ? 'اختبار العنوان & Studio' : clip, 'en');
    console.log(res.text);
    assert.equal(res.kind, action === 'pipeline' ? 'plan':'result',res.text);
    if (action === 'probe') assert.match(res.text,/30 fps/);
    if (action === 'silence') assert.match(res.text,/0\.8\d* s/);
    if (action === 'pipeline') assert.match(res.text,/publish.*approval/i);
    if (action === 'motion') assert.match(res.text,/Warnings: 0/);
  });
}

function fixture(t, reply) {
  const home = fs.mkdtempSync(join(os.tmpdir(), 'ah-media-'));
  t.after(() => fs.rmSync(home, {recursive:true,force:true})); // this test's synthetic sandbox only
  t.mock.method(os, 'homedir', () => home);
  function file(name, content = 'fixture') {
    const dest = join(home, name);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, content, {flag: 'wx'});
    return dest;
  }
  const manifest = file('montage/pipeline_defs/talking-head.yaml', `name: talking-head
default_checkpoint_policy: guided
stages:
  - name: idea
    checkpoint_required: true
    human_approval_default: true
  - name: edit
    checkpoint_required: true
    human_approval_default: false
`);
  file('ff/scripts/probe.py'); file('ff/scripts/silence.py'); file('ff/scripts/scenes.py');
  file('hf/dist/vendor/npm/gsap@3.15.0/dist/gsap.min.js');
  const cfg = {node:file('node.exe'), python:file('python.exe'), ffmpeg:file('ffmpeg.exe'), ffprobe:file('ffprobe.exe'),
    ffmpegSkill:join(home, 'ff'), openMontage:join(home,'montage'), reaVideo:file('rea-video.exe'), hyperframes:file('hf/bin/hyperframes.mjs')};
  file('.anyheroespro/chat-engines.json', JSON.stringify(cfg));
  const video = file('فيديو (2) & test.mp4', Buffer.from('0000ftypisom0000'));
  const calls = [];
  t.mock.method(cp, 'spawn', (exe, args, options) => {
    const child = Object.assign(new EventEmitter(), {stdout:new PassThrough(), stderr:new PassThrough(), kill(){ child.stopped = true; child.emit('close', null); }});
    calls.push({exe, args, options, child});
    process.nextTick(() => {
      if (child.stopped || !reply) return;
      const answer = reply(exe, args, options);
      child.stdout.end(JSON.stringify(answer));
      child.stderr.end(); child.emit('close', 0);
    });
    return child;
  });
  return {home, manifest, cfg, calls, video, file, media:createMedia()};
}

test('file picker actions reject remote, relative, disguised playlist and non-media inputs before spawning', async t => {
  const {calls, media, file} = fixture(t);
  const fake = file('manifest.mp4', '#EXTM3U\n#EXT-X-VERSION:3');
  for (const f of ['https://example.invalid/a.mp4', 'file:///film.mov', '../film.mp4', '//server/share/a.wav', '\\\\server\\a.mp4', file('evil.cmd'), fake, {}, '']) {
    assert.equal((await media.run('probe', f)).kind, 'info');
  }
  for (const op of ['render','constructor','eval']) assert.equal((await media.run(op,'title')).kind,'info');
  assert.equal(calls.length, 0);
});

test('probe uses the configured skill without a shell, inherited secrets or executable input', async t => {
  const {media, calls, video, cfg} = fixture(t, () => ({duration:8,video:{width:1280,height:720,fps:30,codec:'h264'},audio:{codec:'aac',channels:2,sample_rate:48000}}));
  const result = await media.run('probe', video, 'en');
  assert.equal(result.kind, 'result', result.text);
  for (const part of ['1280','720','30','h264','aac','48000']) assert.ok(result.text.includes(part), result.text);
  assert.equal(calls[0].exe, cfg.python);
  assert.ok(calls[0].args.includes(join(cfg.ffmpegSkill,'scripts','probe.py')));
  assert.ok(calls[0].args.includes(video));
  assert.equal(calls[0].options.shell, false);
  assert.equal(calls[0].options.env.NODE_OPTIONS, undefined);
  assert.equal(calls[0].options.env.PYTHONPATH, undefined);
});

test('silence lists bounded ranges including an open end without editing', async t => {
  const {media,calls,video} = fixture(t, () => ({input_duration:8,silences:[[1.2,2],[7,null]]}));
  const result = await media.run('silence',video);
  assert.equal(result.kind, 'result', result.text);
  assert.match(result.text,/صمت/); assert.match(result.text,/1\.2/); assert.match(result.text,/8\.0/);
  assert.ok(calls[0].args.includes('--list'));
  assert.ok(!calls[0].args.includes('--overwrite'));
});

test('guided approval gates follow changes to the local YAML; no script is launched', async t => {
  const {calls, media, manifest} = fixture(t);
  const result = await media.run('pipeline', 'ignored','en');
  assert.equal(result.kind, 'plan'); assert.match(result.text, /idea.*approval/i); assert.match(result.text,/edit.*checkpoint/i);
  assert.doesNotMatch(result.text,/publish/);
  fs.appendFileSync(manifest,'  - name: publish\n    checkpoint_required: true\n    human_approval_default: true\n');
  assert.match((await media.run('pipeline',null)).text,/publish/);
  assert.equal(calls.length,0);
});

test('timings and an offline storyboard are isolated and generated without model analysis', async t => {
  const {media, calls, video, cfg} = fixture(t, (exe, args) => {
    if (args[0] === 'tiles') {
      const out = args[args.indexOf('-o') + 1];
      fs.writeFileSync(out, Buffer.from([255,216,255,217]), {flag:'wx'});
      return {tiles:[out], times:[0,3]};
    }
    return {duration:8,scene_count:2,scenes:[{start:0,end:3},{start:3,end:8}]};
  });
  const result = await media.run('reference',video,'en');
  assert.equal(result.kind,'result', result.text);
  assert.match(result.text,/2/); assert.match(result.text,/\.jpg/); assert.match(result.text,/\.csv/);
  assert.ok(calls[0].args.includes(join(cfg.ffmpegSkill,'scripts','scenes.py')));
  assert.equal(calls[1].exe,cfg.reaVideo); assert.equal(calls[1].args[0],'tiles');
  assert.ok(calls[1].args.includes(video));
  assert.notEqual(calls[1].options.cwd, path.dirname(video));
});

test('motion escapes Arabic title text, lints a fresh offline project each time and never renders', async t => {
  const {media, calls, cfg} = fixture(t, () => ({ok:true, errors:0}));
  for (const bad of ['', 'x'.repeat(49), 'line\nbreak']) assert.equal((await media.run('motion',bad)).kind,'info');
  for (let i=0;i<2;i++) {
    const result = await media.run('motion','اختبار <script> & "title"','en');
    assert.equal(result.kind,'result',result.text);
    const {args,options,exe} = calls[i];
    assert.equal(exe,cfg.node); assert.ok(args.includes(cfg.hyperframes)); assert.ok(args.includes('lint'));
    assert.equal(options.env.DO_NOT_TRACK,'1'); assert.equal(options.env.HYPERFRAMES_NO_UPDATE_CHECK,'1');
    const entry = join(options.cwd,'index.html');
    assert.ok(result.text.includes(entry));
    const root=fs.readFileSync(entry,'utf8');
    const scene=root.match(/data-composition-src="([^"]+)"/);
    const html=root+(scene ? fs.readFileSync(join(options.cwd,scene[1]),'utf8') : '');
    assert.match(html,/اختبار &lt;script&gt; &amp;/); assert.match(html,/dir="auto"/);
    assert.doesNotMatch(html,/https?:|اختبار <script>/); assert.match(html,/__timelines/);
    assert.ok(fs.existsSync(join(options.cwd,'gsap.min.js')));
  }
  assert.notEqual(calls[0].options.cwd,calls[1].options.cwd); assert.equal(calls.length,2);
});

test('malformed output and lint errors cannot be mistaken for successful work', async t => {
  const {media,video} = fixture(t, () => ({ok:false,errors:1}));
  for (const op of ['probe','silence','reference','motion']) assert.equal((await media.run(op,op==='motion'?'Title':video)).kind,'info');
});

test('cancel terminates the job and prevents the next tool from running', async t => {
  const {media,calls,video} = fixture(t);
  const pending = media.run('reference',video,'en');
  assert.equal((await media.run('probe',video,'en')).kind,'info');
  media.cancel();
  assert.match((await pending).text,/cancel/i); assert.equal(calls.length,1); assert.equal(calls[0].child.stopped,true);
});
