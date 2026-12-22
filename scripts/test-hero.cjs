const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'), read=f=>fs.readFileSync(path.join(root,f),'utf8');
const panels=['tabSuperAnyheroespro','tabAnyheroesproMaster1','tabAnyheroesproMaster2','tabAI','tabAddCaptions','ahpBridge','ahpChat'];
test('emblem reactions cover every panel with distinct idle poses and preserve native event boundaries',()=>{
 const api={exports:{}};
 const code=read('plugin-src/js/hero.js');
 vm.runInNewContext(code,{module:api});const hero=api.exports;
 assert.equal(new Set(panels.map(key=>hero.scenes[key].pose)).size,7);
 assert.equal(hero.action('generateBtn'),'listen');assert.equal(hero.action('superAnyheroesproExecuteCutBtn'),'cut');
 assert.equal(hero.action('anyheroesproMaster2ScanKeywordsBtn'),'scan'); assert.equal(hero.action('applyAnyheroesproMaster1Btn'),'focus');
 assert.equal(hero.action('button-captions-preview-transcript-play'),'play');assert.equal(hero.action('brCheck'),'link');
 assert.equal(hero.action('ahpChatCancel'),'pause');assert.equal(hero.action('unknown'),'');
 assert.equal(hero.notice('tasks_cancelled'),'pause');assert.equal(hero.notice('captions_set'),'caption');assert.equal(hero.notice('task_progress'),'scan');
 assert.equal(hero.notice('not-a-result'),'');
 assert.doesNotMatch(code,/evalScript|\.click\(|\.innerHTML|setInterval|fetch\(|child_process|\.value\s*=/);
 assert.match(code,/prefers-reduced-motion/);assert.match(code,/visibilitychange/);
});
test('compiled shell embeds one local master asset; no generated-asset dependencies or duplicate IDs',()=>{
 const html=read('plugin/index.html'),glyph=read('plugin-src/hero.html').trim();
 assert.ok(html.includes(glyph));assert.equal(html.split('id="ahHeroMaster"').length,2);
 const ids=[...glyph.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(ids.length,new Set(ids).size);
 assert.doesNotMatch(glyph,/https?:|<script|onload|onclick/i);assert.match(glyph,/linearGradient/);assert.match(glyph,/ah-visor/);
 for(const f of ['css/hero.css','js/hero.js']){assert.equal(read('plugin-src/'+f),read('plugin/'+f));assert.ok(html.includes(f));}
 const css=read('plugin/css/hero.css');assert.match(css,/prefers-reduced-motion/);assert.match(css,/perspective/);assert.doesNotMatch(css,/infinite/);
 for(const p of panels)assert.ok(html.includes('id="'+p+'"'));
});

test('inspector choices have different gestures; repeated bridge repaint is not an animation event',()=>{
 const ctx={module:{exports:{}}};const code=read('plugin-src/js/hero.js');vm.runInNewContext(code,ctx);
 const api=ctx.module.exports;
 assert.deepEqual(['review','presets','type','motion','delivery'].map(k=>api.route(k)),['scan','arrange','caption','focus','play']);
 assert.equal(api.route('untrusted'),'');assert.ok(code.includes('oldValue!==status.dataset.state'));
 assert.ok(code.includes('data-cs-route'));
});

test('2K identity uses a bounded local PNG with native SVG fallback, not an online runtime',()=>{
 const html=read('plugin/index.html');const code=read('plugin-src/js/hero.js');
 assert.match(html,/assets\/anyheroespro-portrait\.png/); assert.match(code,/ah-portrait-ready/);
 const png=fs.readFileSync(path.join(root,'plugin/assets/anyheroespro-portrait.png'));
 assert.equal(png.readUInt32BE(16),480);assert.equal(png.readUInt32BE(20),480);assert.equal(png[25],6);
 assert.ok(png.length>10000&&png.length<900000);
});

test('loading, thinking, editing, mixing, connection and verified completion have distinct local video reactions',()=>{
 const ctx={module:{exports:{}}};const code=read('plugin-src/js/hero.js');vm.runInNewContext(code,ctx);
 const api=ctx.module.exports;const expected=['loading','thinking','motion','audio','link','done'];
 assert.deepEqual(['loading','thinking','cut','listen','link','done'].map(x=>api.clip(x)),expected);
 assert.equal(api.clip('pause'),'');assert.equal(api.clip('unknown'),'');assert.equal(api.clip('constructor'),'');
 assert.equal(api.phase('جارٍ قراءة السيكونس…'),'loading');assert.equal(api.phase('Preparing advice…'),'thinking');
 assert.equal(api.phase('جارٍ تجهيز الصوت'),'listen');assert.equal(api.phase('Verification failed'),'pause');
 assert.match(code,/\.pause\(\)/);assert.match(code,/\.muted\s*=\s*true/);
 assert.match(code,/ahpChatProgress/);assert.match(code,/aria-busy/);
 const approved=JSON.parse(read('scripts/panel-assets.json'));
 const hashes=new Set();for(const name of expected){
  const file='anyheroespro-motion.'+name+'.webm';const entry=approved.find(x=>x.file===file);assert.ok(entry,file);
  const bytes=fs.readFileSync(path.join(root,'plugin/assets',file));assert.equal(bytes.readUInt32BE(0),0x1a45dfa3);assert.ok(bytes.length<2000000);
  assert.equal(entry.sha256,require('crypto').createHash('sha256').update(bytes).digest('hex'));hashes.add(entry.sha256);
  assert.ok(read('plugin/index.html').includes('assets/'+file));
 }assert.equal(hashes.size,expected.length);
});

test('release bundles the 2D grid and all independent 3D busy performances',()=>{
 const html=read('plugin/index.html'),manifest=JSON.parse(read('scripts/panel-assets.json'));
 const files=['anyheroespro-modes.png',...['caption','focus','arrange','export'].map(n=>'anyheroespro-motion.'+n+'.webm')];
 const sha=new Set();for(const file of files){
   assert.ok(html.includes('assets/'+file),file);const buf=fs.readFileSync(path.join(root,'plugin/assets',file));
   const digest=require('crypto').createHash('sha256').update(buf).digest('hex');sha.add(digest);assert.equal(manifest.find(m=>m.file===file).sha256,digest);
   if(file.endsWith('.png')){assert.equal(buf.readUInt32BE(16)*2,buf.readUInt32BE(20)*5);assert.equal(buf[25],6);}else assert.equal(buf.readUInt32BE(0),0x1a45dfa3);
 }assert.equal(sha.size,5);
 for(const ext of ['css','js']){const f=ext+'/super-studio.'+ext;assert.equal(read('plugin-src/'+f),read('plugin/'+f));assert.ok(html.includes(f));}
 assert.equal(read('plugin/CSXS/manifest.xml'),read('plugin-src/manifest.xml'));assert.match(html,/>v1\.6\.4</);
});
