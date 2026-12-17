const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const html=read('plugin/index.html');
test('panel inherits website tokens, brand links and primary action styling',()=>{
 const css=read('plugin/css/web-identity.css'),site=read('website/assets/css/site.css');
 for(const token of ['--ahp-bg','--surface','--line','--ink','--ice','--blue','--bronze','--body','--mono'])assert.ok(css.includes(site.match(new RegExp(token+':[^;]+;'))[0]),token);
 assert.ok(css.includes('linear-gradient(115deg,#2656d7,#315dd1)'));assert.ok(css.includes('prefers-reduced-motion'));
 for(const file of ['css/web-identity.css','js/brand-links.js','js/panel-labels.js','js/panel-identity.js'])assert.ok(html.includes('"'+file+'"'),file);
 assert.equal(read('plugin/js/brand-links.js'),read('website/assets/js/brand-links.js'));
 const window={};vm.runInNewContext(read('plugin/js/brand-links.js'),{window});const rows=window.AnyheroesBrandLinks;
 for(const brand of ['ANYHEROES','MarGerges Plus'])assert.ok(rows.filter(x=>x.brand===brand).length>=9);
 assert.ok(rows.every(x=>/^(?:https:\/\/|mailto:)/.test(x.url)));
 assert.match(html,/id="ahpLocale"/);assert.match(html,/id="ahpConnect"/);
});
test('all static engine label sources have reversible pairs and no HTML rendering',()=>{
 const window={};vm.runInNewContext(read('plugin/js/panel-labels.js'),{window});const packs=window.AnyheroesLabels;
 let total=0;for(const [key,name] of Object.entries({tabSuperAnyheroespro:'super',tabAnyheroesproMaster1:'masters',tabAnyheroesproMaster2:'masters',tabAI:'intelligence',tabAddCaptions:'captions'})){
 const data=packs[name];assert.ok(data.length>20);const bySource=new Map(data.map(t=>[t[0],t]));assert.equal(data.length,bySource.size);
 for(const t of data){assert.equal(t.length,3);assert.ok(t.every(x=>typeof x==='string'&&x.trim()),JSON.stringify(t));}
 const part=html.split('<main class="main-content">')[1].split('</main>')[0].split(/(?=<div class="tab-pane)/).find(s=>s.includes('id="'+key+'"')).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi,'').replace(/<(\w+)[^>]*translate="no"[^>]*>[\s\S]*?<\/\1>/g,'');
 const sources=[...part.matchAll(/>([^<>]+)</g),...part.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/gi)].map(m=>m[1].trim().replace(/\s+/g,' ')).filter(t=>/[\u0600-\u06ffA-Za-z]/.test(t));
 const missing=[...new Set(sources.filter(t=>!bySource.has(t)&&!packs.shell.some(r=>r[0]===t)))];assert.deepEqual(missing,[],key+' missing: '+missing.slice(0,3));total+=new Set(sources).size;
 }assert.ok(total>700);const js=read('plugin/js/panel-identity.js');assert.doesNotMatch(js,/\.innerHTML\s*=|\.value\s*=|evalScript/);assert.match(js,/anyheroes:language/);assert.match(js,/contenteditable/);assert.match(js,/WeakMap/);
});
test('About tab names ANYHEROES and MarGerges Plus with every official channel and brand icons',()=>{
 assert.match(html,/id="ahpAboutBtn"[^>]*aria-controls="tabAbout"/);assert.doesNotMatch(html,/data-tab="tabAbout"/);assert.match(html,/id="tabAbout"/);
 for(const b of ['ANYHEROES','MarGerges Plus'])assert.ok(html.includes('data-about-brand="'+b+'"'),b);
 assert.match(html,/assets\/anyheroespro-maker\.png/);
 assert.ok(html.indexOf('js/brand-icons.js')<html.indexOf('js/panel-identity.js'));
 const js=read('plugin/js/panel-identity.js');assert.match(js,/data-about-brand/);assert.match(js,/AnyheroesBrandIcons/);assert.match(js,/openURLInDefaultBrowser/);assert.match(js,/ahpAboutBtn/);
 assert.equal(read('plugin/js/brand-icons.js'),read('website/assets/js/brand-icons.js'));
});
