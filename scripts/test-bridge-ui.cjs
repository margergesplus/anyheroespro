const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'..','plugin-src');
function model(){const f=path.join(dir,'bridge','view.cjs'); assert.ok(fs.existsSync(f),'Missing bridge search model');return require(f);}
test('Header control precedes Keys without adding an engine tab; accessible modal returns focus',()=>{
 for(const f of ['index.template.html','../plugin/index.html']){
  const html=fs.readFileSync(path.join(dir,f),'utf8');
  assert.equal((html.match(/class="tab-btn ahp-tab(?: active)?"/g)||[]).length,6);
  assert.equal((html.match(/id="ahpBridgeBtn"/g)||[]).length,1);
  assert.ok(html.indexOf('id="ahpBridgeBtn"')<html.indexOf('id="ahpKeysBtn"'));
  assert.match(html,/<dialog id="ahpBridge"/);assert.match(html,/js\/bridge-center.js/);
 }
 const ui=fs.readFileSync(path.join(dir,'js/bridge-center.js'),'utf8');
 assert.match(ui,/trigger\.focus\(/);assert.match(ui,/showModal\(/);
 assert.doesNotMatch(ui,/evalScript|\.innerHTML|\.exec\(|spawn\(/);
});
test('Arabic and English queries narrow the catalog, statuses filter, catalog availability is not execution',()=>{
 const v=model();const tools=require('../plugin-src/bridge/catalog.json').tools;
 const has=(q,n)=>v.search(tools,q,'','').some(t=>t.name===n);
 assert.ok(has('تصدير','export_sequence'));assert.ok(has('صوت','adjust_audio_levels'));assert.ok(has('قص','trim_clip'));
 assert.ok(has('تحريك','add_keyframe'));assert.ok(has('كابشن','create_caption_track'));assert.ok(has('keyframe','add_keyframe'));
 assert.equal(v.search(tools,'','','catalog').length,422);assert.equal(v.search(tools,'','','blocked').length,10);assert.equal(v.search(tools,'','audio','').length,23);
 assert.equal(v.search(tools,'zzzz_no_such_tool_93827','','').length,0);
 assert.match(v.handoff(tools.find(t=>t.name==='replace_clip_media')),/replace_clip/);
 assert.match(v.handoff(tools.find(t=>t.name==='execute_extendscript')),/working sequence clone/);
 assert.match(v.handoff(tools.find(t=>t.name==='trim_clip')),/trim_clip/);
});
test('Master handoff is a settings-only allowlist, never local files, captions or keys',()=>{
 const v=model();for(const i of [1,2]){
  const result=v.preset(i,{bgmDuckingLevel:-23,fontSize:72,warpStabilizer:true,bgmPath:'private',fontFamily:'C:/private',other:'private',mediaInfo:{text:'private'}});
  assert.equal(result.master,i); assert.equal(result.settings.fontSize,72);assert.equal(result.settings.bgmDuckingLevel,-23);
  assert.doesNotMatch(JSON.stringify(result),/private/);
 }
});

test('Preserve Master 1 private preset file, wire both actual buttons and keep five existing engines',()=>{
 const js=fs.readFileSync(path.join(dir,'../plugin/js/main.js'),'utf8');
 assert.ok(js.includes('master_1_preset.json'));
 for(const i of [1,2])assert.ok(js.includes('AnyheroesproBridge.master('+i+', config)'));
 const html=fs.readFileSync(path.join(dir,'../plugin/index.html'),'utf8');
 assert.ok(html.includes('تجهيز إعدادات Master 2 في Bridge'));
});

test('Studio catalog contains only complementary tools with anyheroes routing; live-verified badge comes from real checks only',()=>{
 const view=model(), main=require('../plugin-src/bridge/catalog.json').tools;
 assert.equal(typeof view.extraTools,'function');const extra=view.extraTools();
 assert.equal(extra.length,11);assert.equal(new Set(main.concat(extra).map(t=>t.name)).size,464);
 assert.ok(extra.every(t=>t.engine==='studio'));
 const sync=view.search(extra,'مزامنة الصوت','','')[0];assert.equal(sync.name,'sync_clips_by_audio');
 assert.match(view.handoff(sync),/anyheroes Studio/);assert.match(view.handoff(sync),/omit apply/);
 assert.match(view.handoff(extra.find(t=>t.name==='invoke_tool')),/working sequence clone/);
 const verified=require('../plugin-src/bridge/verified.json');
 const map=require('../plugin-src/bridge/montage-map.json');
 assert.ok(verified.receipts.verify_premiere_connection.observed);
 const all=view.decorate(main.concat(extra),verified,map);
 assert.ok(all.every(t=>typeof view.handoff(t)==='string' && view.handoff(t).length>20),'All tools require guidance including protected and unavailable routes');
 const reads=Object.keys(verified.receipts).filter(n=>verified.receipts[n].mode==='host-read').sort();
 assert.deepEqual(all.filter(t=>t.status==='verified').map(t=>t.name).sort(),reads);
 assert.equal(all.filter(t=>t.status==='blocked').length,10);
 assert.ok(all.every(t=>t.status!=='verified'||t.authority==='inspect'));
 assert.equal(view.search(all,'','','studio').length,11);
 assert.ok(!all.some(t=>/experimental|unsupported|companion|supported|limited/.test(t.status)));
 assert.doesNotMatch(JSON.stringify(all)+JSON.stringify(view.handoff(all[0])),/premiere-pro-mcp|adobe-premiere|EXPERIMENTAL|Premiere MCP/i);
});
test('Visible plugin text never names third-party MCP packages or versions',()=>{
 const root=path.join(dir,'..');
 for(const f of ['plugin-src/js/bridge-center.js','plugin-src/index.template.html','plugin/index.html','plugin/js/bridge-center.js','plugin-src/bridge/view.cjs','README.md','docs/USER_GUIDE.md','docs/USER_GUIDE.ar.md'])
  assert.doesNotMatch(fs.readFileSync(path.join(root,f),'utf8'),/premiere-pro-mcp|Premiere Pro MCP|Premiere MCP|adobe-premiere-pro-mcp|MCP 1\.3|1\.33\.0/i,f);
});
