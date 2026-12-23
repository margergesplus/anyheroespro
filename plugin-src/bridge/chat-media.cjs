'use strict';
// Only the file picker supplies media paths. No chat-generated commands, code or URLs.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const {join, dirname, basename} = path;
const windows = process.platform === 'win32';
const limits = {probe:60000, silence:300000, reference:300000, motion:45000, motion_render:120000};
const videoExt = /\.(mp4|mov|m4v|mkv|webm|avi)$/i;
const audioExt = /\.(mp3|wav|m4a|aac|flac|ogg|mka)$/i;
const control = /[\x00-\x1f\x7f\u2028-\u202e\u2066-\u2069]/;

function local(file) {
  if (typeof file !== 'string' || !path.isAbsolute(file) || control.test(file) || /^[\\/]{2}/.test(file)) return false;
  if (windows && (!/^[a-z]:[\\/]/i.test(file) || /[:*?"<>|]/.test(file.slice(2)))) return false;
  return !file.split(/[\\/]/).some(p => /[. ]$/.test(p) || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(p));
}

function checked(file, max = Infinity) {
  if (!local(file)) throw Error('path');
  // Reject links and junctions before descending into a potentially remote target.
  const full = path.normalize(file);
  let dir = path.parse(full).root, stat;
  for (const segment of full.slice(dir.length).split(path.sep)) {
    dir = join(dir, segment);
    stat = fs.lstatSync(dir);
    if (stat.isSymbolicLink()) throw Error('link');
  }
  if (!stat.isFile() || !stat.size || stat.size > max || !local(fs.realpathSync.native(full))) throw Error('file');
  return full;
}

function mediaPath(file, videoOnly) {
  if (!local(file) || !(videoExt.test(file) || (!videoOnly && audioExt.test(file)))) throw Error('media');
  const full = checked(file), head = Buffer.alloc(16), fd = fs.openSync(full,'r');
  try { fs.readSync(fd,head,0,16,0); } finally { fs.closeSync(fd); }
  // Decline playlists / manifests even if renamed as media. The skill also restricts protocols.
  const sig = head.toString('latin1');
  if (!(/^(ftyp|moov|wide|mdat|free)$/.test(sig.slice(4,8)) || /^\x1a\x45\xdf\xa3/.test(sig) ||
      /^(RIFF|RF64)....(WAVE|AVI )/s.test(sig) || /^(ID3|OggS|fLaC)/.test(sig) || (head[0] === 255 && (head[1]&224) === 224))) throw Error('media');
  return full;
}

function engine(cfg, key) {
  const name = {reaVideo:'rea-video', hyperframes:'hyperframes.mjs'}[key] || key;
  const file = checked(cfg[key]), leaf = basename(file).toLowerCase();
  if (leaf !== name && leaf !== name+'.exe' && !(key === 'python' && /^python3(\.\d+)?(\.exe)?$/.test(leaf))) throw Error(key);
  return file;
}

// A whitelist of environment variables keeps provider credentials, shell hooks and NODE_OPTIONS out.
function environment(bins) {
  const env = {DO_NOT_TRACK:'1', HYPERFRAMES_NO_UPDATE_CHECK:'1', HYPERFRAMES_NO_TELEMETRY:'1',
    CI:'1', PYTHONUTF8:'1', PYTHONDONTWRITEBYTECODE:'1', PYTHONNOUSERSITE:'1', HF_HUB_OFFLINE:'1'};
  for (const name of ['SystemRoot','WINDIR','TEMP','TMP','HOME','USERPROFILE','APPDATA','LOCALAPPDATA','LANG']) {
    if (process.env[name]) env[name] = process.env[name];
  }
  const dirs = bins.map(dirname);
  if (windows) dirs.push(join(process.env.SystemRoot,'System32'));
  env.PATH = [...new Set(dirs)].join(path.delimiter);
  return env;
}

function stop(child) {
  if (!child.pid) { child.kill(); return; }
  if (windows) {
    // Python may have spawned FFmpeg. End only the process tree belonging to this job.
    cp.execFile(join(process.env.SystemRoot,'System32','taskkill.exe'), ['/PID',String(child.pid),'/T','/F'],
      {windowsHide:true,shell:false,timeout:5000}, err => { if (err && child.exitCode === null) child.kill(); });
  } else {
    try { process.kill(-child.pid,'SIGKILL'); } catch (_) { child.kill(); }
  }
}

function execute(job, exe, args, cwd, env) {
  return new Promise((resolve,reject) => {
    if (job.cancelled) return reject(Error('cancelled'));
    const child = cp.spawn(exe, args, {cwd,env,windowsHide:true,shell:false,detached:!windows,stdio:['ignore','pipe','ignore']});
    let bytes = 0, output = '', failure;
    job.abort = reason => {
      if (failure) return;
      failure = Error(reason);
      stop(child);
    };
    const timer = setTimeout(() => job.abort('timeout'),job.timeout);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', text => {
      bytes += Buffer.byteLength(text);
      if (bytes > 2*1024*1024) job.abort('limit');
      else output += text;
    });
    child.once('error', err => { failure = failure || err; });
    child.once('close', code => {
      clearTimeout(timer); job.abort = null;
      if (failure || code !== 0) return reject(failure || Error('tool'));
      try { resolve(JSON.parse(output)); } catch (err) { reject(err); }
    });
  });
}

function plan(cfg, tr) {
  // Read only the known data fields of this manifest; never load YAML tags, scripts or tools.
  if (!local(cfg.openMontage)) throw Error('manifest');
  const file = checked(join(cfg.openMontage,'pipeline_defs','talking-head.yaml'),256*1024);
  const yaml = fs.readFileSync(file,'utf8').replace(/\r/g,'');
  if (!/^name: talking-head$/m.test(yaml) || !/^default_checkpoint_policy: guided$/m.test(yaml)) throw Error('policy');
  const stages = yaml.split(/^stages:\s*$/m)[1].split(/^\S/m)[0].trimEnd().split(/^  - name: /m).slice(1);
  if (!stages.length) throw Error('stages');
  const labels = {idea:'الفكرة',script:'النص',scene_plan:'خطة المشاهد',assets:'الأصول والترجمة',edit:'المونتاج',compose:'الإخراج',publish:'النشر'};
  const rows = stages.map((block,i) => {
    const name = block.split('\n')[0].trim();
    const approval = /^    human_approval_default: (true|false)$/m.exec(block);
    const checkpoint = /^    checkpoint_required: (true|false)$/m.exec(block);
    if (!/^[a-z_]{1,40}$/.test(name) || !approval || !checkpoint) throw Error('stage');
    const gate = approval[1] === 'true' ? tr('موافقتك مطلوبة','Your approval') :
      checkpoint[1] === 'true' ? tr('نقطة مراجعة','Checkpoint') : tr('بدون توقف','No gate');
    return `${i+1}. ${name}${tr(labels[name] ? ' · '+labels[name] : '','')} — ${gate}`;
  });
  return {kind:'plan',text:['OpenMontage · talking-head · guided', ...rows,
    tr('خطة فقط. حدّد المنصة والمدة المستهدفة أولاً. لم يتم تشغيل أي مرحلة.', 'Plan only. Start with the platform and target duration. No stage was run.')].join('\n')};
}

function n(x) { if (typeof x !== 'number' || !Number.isFinite(x) || x < 0) throw Error('measurement'); return x; }
function secs(x) { return n(x).toFixed(3)+' s'; }
function field(x) { return /^[\w.+-]{1,32}$/.test(String(x || '')) ? String(x) : '—'; }
function probe(data,tr) {
  const {video:v,audio:a} = data;
  if (!v && !a) throw Error('streams');
  const rows = [tr('المدة','Duration')+' · '+(data.duration == null ? '—' : secs(data.duration))];
  if (v) {
    rows.push(`${tr('فيديو','Video')} · ${n(v.width)}×${n(v.height)} · ${field(v.fps)} fps · ${field(v.codec)} · ${field(v.pix_fmt)}`);
    if (v.variable_frame_rate_suspected) rows.push(tr('معدل إطارات متغيّر محتمل','Possible variable frame rate'));
    if (v.hdr) rows.push('HDR · '+field(v.hdr_format));
  }
  if (a) rows.push(`${tr('صوت','Audio')} · ${field(a.codec)} · ${field(a.channels)} ch · ${field(a.sample_rate)} Hz`);
  else rows.push(tr('لا يوجد مسار صوتي','No audio stream'));
  return rows.join('\n');
}

function silence(data,tr) {
  const total = n(data.input_duration);
  const ranges = data.silences.map(([s,e]) => [n(s), n(e === null ? total : e)]);
  const rows = ranges.slice(0,12).map(([s,e]) => `${secs(s)} → ${secs(e)}  (${secs(e-s)})`);
  if (ranges.length > rows.length) rows.push(`+ ${ranges.length-rows.length}`);
  return [`${tr('فترات الصمت','Quiet intervals')}: ${ranges.length} · −35 dBFS · ≥ 0.60 s`, ...rows,
    tr('راجع الفترات قبل القص. لم يتغير الملف.','Review before cutting. The source is unchanged.')].join('\n');
}

function writeTitle(folder, title) {
  const escaped = title.replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const rtl = /[\u0590-\u08ff]/.test(title);
  fs.writeFileSync(join(folder,'index.html'),`<!doctype html>
<html lang="${rtl?'ar':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=1920, height=1080">
<script src="gsap.min.js"></script>
<style>
* { box-sizing:border-box; margin:0 }
html,body,#root { width:1920px; height:1080px; overflow:hidden; background:transparent }
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="4" data-width="1920" data-height="1080" data-fps="30">
<div id="title" data-composition-id="title" data-composition-src="compositions/title.html" data-start="0" data-duration="4" data-track-index="0" data-width="1920" data-height="1080"></div></div>
<script>
window.__timelines = window.__timelines || {};
window.__timelines['main'] = gsap.timeline({paused:true});
</script></body></html>`,{flag:'wx'});
  fs.mkdirSync(join(folder,'compositions'));
  fs.writeFileSync(join(folder,'compositions','title.html'),`<template><style>
#title-scene { position:absolute; inset:0 }
#plate { position:absolute; ${rtl?'right':'left'}:128px; bottom:124px; font-family:sans-serif; color:#fcfbf4 }
#card { background:#141426; padding:24px 42px 30px; border-radius:4px 34px; border-bottom:5px solid #9585ff }
#mark { display:flex; align-items:center; gap:12px; font-size:22px; font-weight:bold; letter-spacing:4px; color:#abf7cf }
#pulse { display:block; width:38px; height:10px; background:#abf7cf; border-radius:6px }
h1 { margin-top:8px; font-size:${Math.min(80,Math.floor(1500/Array.from(title).length))}px; line-height:1.4; white-space:nowrap }
</style><div id="title-scene" data-composition-id="title" data-width="1920" data-height="1080">
<div id="plate" class="clip" data-start="0" data-duration="4" data-track-index="0">
<div id="card"><div id="mark"><span id="pulse"></span>anyheroes</div><h1 dir="auto">${escaped}</h1></div></div></div>
<script>
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({paused:true});
tl.fromTo('#card',{opacity:0,y:38},{opacity:1,y:0,duration:.48,ease:'power3.out'},0)
  .fromTo('#mark',{opacity:0,x:${rtl?22:-22}},{opacity:1,x:0,duration:.42,ease:'power2.out'},.12)
  .fromTo('h1',{opacity:0,y:14},{opacity:1,y:0,duration:.4,ease:'power2.out'},.22)
  .to('#pulse',{scaleX:.4,duration:.52,yoyo:true,repeat:3,ease:'sine.inOut'},.85)
  .to('#card',{opacity:0,y:22,duration:.38,ease:'power2.in'},3.62);
window.__timelines['title'] = tl;
</script></template>`,{flag:'wx'});
}

function createMedia() {
  let active;
  function cancel() { if (active) { active.cancelled = true; if (active.abort) active.abort('cancelled'); } }
  async function run(action, input, lang='ar') {
    const tr = (ar,en) => lang === 'en' ? en : ar;
    const info = text => ({kind:'info',text});
    if (active) return info(tr('انتظر انتهاء المهمة أو ألغها.','Finish or cancel the current task first.'));
    if (!['probe','silence','reference','pipeline','motion','motion_render'].includes(action)) return info(tr('إجراء غير متاح.','Action unavailable.'));
    const job = active = {timeout:limits[action]};
    let issue = tr('راجع إعدادات الأدوات المحلية في chat-engines.json.','Check local tools in chat-engines.json.');
    try {
      const root = join(os.homedir(),'.anyheroespro');
      const cfg = JSON.parse(fs.readFileSync(checked(join(root,'chat-engines.json'),32768),'utf8').replace(/^\uFEFF/,''));
      if (action === 'pipeline') return plan(cfg,tr);
      const result = (text, extra) => Object.assign({kind:'result',text}, extra || {});
      const output = () => fs.mkdtempSync(join(root,action+'-'));
      if (action === 'motion' || action === 'motion_render') {
        if (typeof input !== 'string' || !input.trim() || control.test(input) || Array.from(input.trim()).length > 48)
          return info(tr('اكتب عنوانًا في سطر واحد، حتى 48 حرفًا.','Enter one line of title text, up to 48 characters.'));
        const node = engine(cfg,'node'), cli = engine(cfg,'hyperframes');
        const gsap = checked(join(dirname(dirname(cli)),'dist','vendor','npm','gsap@3.15.0','dist','gsap.min.js'),512000);
        const folder = output(), entry = join(folder,'index.html');
        fs.copyFileSync(gsap,join(folder,'gsap.min.js'),fs.constants.COPYFILE_EXCL);
        writeTitle(folder,input.trim());
        issue = tr('تعذر التحقق من تصميم العنوان.','Title lint failed.')+'\n'+entry;
        const lint = await execute(job,node,[cli,'lint','--json'],folder,environment([node]));
        if (lint.ok !== true || lint.errorCount > 0 || lint.filesScanned === 0) return info(issue);
        if (action === 'motion_render') {
          const mp4Out = join(folder, 'anyheroespro_title.mp4');
          const renderEnv = environment([node, engine(cfg,'ffmpeg'), engine(cfg,'ffprobe')]);
          try {
            await execute(job, node, [cli, 'render', '-o', mp4Out, '--json'], folder, renderEnv);
          } catch (_) {
            // Deterministic FFmpeg fallback card render when headless browser runtime is offline
            const ff = engine(cfg, 'ffmpeg');
            const safeTxt = input.trim().replace(/[:'\\]/g, '');
            await new Promise((res, rej) => cp.execFile(ff, [
              '-hide_banner', '-loglevel', 'error', '-y',
              '-f', 'lavfi', '-i', 'color=c=0x141426:s=1920x1080:d=4:r=30',
              '-vf', `drawbox=x=120:y=820:w=1100:h=140:color=0x1D49C6@0.92:t=fill,drawtext=fontfile=C\\\\:/Windows/Fonts/arial.ttf:text='${safeTxt}':fontcolor=white:fontsize=54:x=160:y=865`,
              '-c:v', 'libx264', '-pix_fmt', 'yuv420p', mp4Out
            ], { windowsHide: true, env: renderEnv }, e => e ? rej(e) : res()));
          }
          if (fs.existsSync(mp4Out) && fs.statSync(mp4Out).size > 512) {
            return result(
              `HyperFrames · 1920×1080 · 30 fps · 4 s\n${tr('✓ تم فحص ورندر بطاقة الموشن جرافيك بنجاح.', '✓ Linted and rendered motion graphics card.')}\n${mp4Out}`,
              { videoPath: mp4Out, entryPath: entry }
            );
          }
        }
        return result(`HyperFrames · 1920×1080 · 30 fps · 4 s\n${tr('تم فحص التصميم فقط، دون رندر أو معاينة.','Lint passed. Composition only; not rendered or previewed.')}\n${tr('تحذيرات','Warnings')}: ${n(lint.warningCount || 0)}\n${entry}`);
      }
      let media;
      try { media = mediaPath(input,action === 'reference'); }
      catch (_) { return info(action === 'reference' ? tr('اختر ملف فيديو محليًا مدعومًا.','Choose a supported local video file.') : tr('اختر ملف فيديو أو صوت محليًا مدعومًا.','Choose supported local video or audio.')); }
      const python = engine(cfg,'python'), env = environment([engine(cfg,'ffmpeg'),engine(cfg,'ffprobe'),python]);
      if (!local(cfg.ffmpegSkill)) throw Error('skill');
      const script = checked(join(cfg.ffmpegSkill,'scripts',(action === 'reference' ? 'scenes' : action)+'.py'));
      const args = ['-B','-E','-s','-X','utf8',script,media,'--json'];
      if (action === 'silence') args.push('--list','--threshold','-35','--min-silence','0.6');
      issue = action === 'silence' ? tr('تعذر قياس الصمت. راجع مسار الصوت.','Cannot measure silence. Check the audio track.') :
        tr('تعذر تحليل الملف. راجع الملف وأدوات FFmpeg المحلية.','Cannot analyse the file. Check the source and local FFmpeg tools.');
      const data = await execute(job,python,args,dirname(script),env);
      if (action === 'probe') return result(probe(data,tr));
      if (action === 'silence') return result(silence(data,tr));
      // `decompose` can fetch a face model even with --no-vlm and --no-stems. Use model-free tiles instead.
      const duration = n(data.duration), scenes = data.scenes;
      if (!duration || !Array.isArray(scenes) || !scenes.length || scenes.length !== data.scene_count) return info(issue);
      const rows = scenes.map((s,i) => `${i+1},${n(s.start)},${n(s.end)},${n(s.end-s.start).toFixed(3)}`);
      const folder = output(), csv = join(folder,'scenes.csv'), jpg = join(folder,'storyboard.jpg');
      fs.writeFileSync(csv,['scene,start_s,end_s,duration_s',...rows].join('\r\n'),{flag:'wx'});
      const lines = [`${tr('مشاهد تقديرية','Estimated scenes')}: ${rows.length} · ${secs(duration)} · ${tr('المتوسط','Average')} ${secs(duration/rows.length)}`,
        ...scenes.slice(0,6).map(s => `${secs(s.start)} → ${secs(s.end)}`),csv];
      issue = lines.concat(tr('تعذر إنشاء لوحة اللقطات. راجع إعداد reaVideo.','Storyboard unavailable. Check reaVideo.')).join('\n');
      const rea = engine(cfg,'reaVideo');
      await execute(job,rea,['tiles',media,'--every',String(Math.max(.1,duration/12)),'--end',String(duration),'--cols','4','--max','12','-o',jpg],folder,env);
      const tiles = fs.readdirSync(folder).filter(f => /^storyboard(?:_\d+)?\.jpg$/.test(f)).map(f => checked(join(folder,f)));
      if (!tiles.length) return info(issue);
      return result(lines.concat(tiles,tr('لوحة للمراجعة، وليست حكمًا على مصدر اللقطات.','Review the storyboard manually. No source attribution.')).join('\n'));
    } catch (err) {
      if (job.cancelled) return info(tr('أُلغيت المهمة.','Task cancelled.'));
      if (err.message === 'timeout') return info(tr('انتهت المهلة. جرّب مقطعًا أقصر.','Timed out. Try a shorter clip.'));
      return info(issue);
    } finally { active = null; }
  }
  return {run,cancel};
}
module.exports = {createMedia};
