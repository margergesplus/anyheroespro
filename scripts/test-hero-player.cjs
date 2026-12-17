const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../plugin-src/js/hero.js'),'utf8');
const template=fs.readFileSync(path.join(__dirname,'../plugin-src/hero.html'),'utf8');
const sources=new Map([...template.matchAll(/<source data-reaction="(\w+)" src="([^"]+)"/g)].map(([,name,src])=>[name,src]));
class El extends EventTarget {
 constructor(tag='div'){super();this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};const c=new Set();this.classList={toggle(k,force){if(force===undefined?!c.has(k):force)c.add(k);else c.delete(k)},contains:k=>c.has(k),add:k=>c.add(k),remove:k=>c.delete(k)};this.style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};}
 get firstChild(){return this.children[0]}
 get parentNode(){return this.parent}
 appendChild(child){return this.insertBefore(child,null)}
 insertBefore(child,before){if(child.parent)child.remove();child.parent=this;child.removed=false;this.children.splice(before?this.children.indexOf(before):this.children.length,0,child);return child}
 cloneNode(){const f=new El('span');f.className='ah-figure';return f;}
 querySelectorAll(sel){const found=[];for(const c of this.children){if(sel.split(/,\s*/).some(s=>s==='.'+c.className||s==='#'+c.id||s===c.tagName.toLowerCase()))found.push(c);found.push(...c.querySelectorAll(sel));}return found}
 querySelector(sel){if(sel.startsWith('[data-reaction=')){const src=sources.get(sel.match(/"([a-z]+)"/)[1]);return src?{getAttribute:()=>src}:null;}return this.querySelectorAll(sel)[0]||null;}
 contains(child){return this===child||this.children.some(c=>c.contains(child))}
 getAttribute(k){return this.attrs[k]}
 setAttribute(k,v){this.attrs[k]=String(v)}
 removeAttribute(k){if(k==='data-act')delete this.dataset.act;else delete this.attrs[k]}
 getClientRects(){return [{}]}
 remove(){this.removed=true;if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null}
}
function attachSuper(ids){
 const html=fs.readFileSync(path.join(__dirname,'../plugin/index.html'),'utf8');
 const start=html.indexOf('<div id="superAnyheroespro3dProgressContainer"');assert.ok(start>0);
 const stack=[ids.tabSuperAnyheroespro];
 for(const [tag,end,name,attrs] of html.slice(start).matchAll(/<(\/?)(div|span|button)\b([^>]*)>/g)){
   if(end){stack.pop();if(stack.length===1)break;continue;}
   const item=stack.at(-1).appendChild(new El(name));stack.push(item);
   item.className=attrs.match(/class="([^" ]+)/)?.[1]||'';
   item.id=attrs.match(/id="([^"]+)/)?.[1];if(item.id)ids[item.id]=item;
 }
 ids.superAnyheroespro3dProgressContainer.style.display='none';
 ids.runStandaloneCleanEnhanceVoiceSbBtn=new El('button');
}
function runtime(reduce=false,{modern=true,play,superHud=false,lang='ar'}={}){const videos=[],d=new El(),w=new El(),byId={},nav=new El(),pref=new El();let selection='tabAddCaptions';
 pref.matches=reduce;w.matchMedia=()=>pref;const content=new El();content.firstElementChild=new El();byId.ahHeroMaster={content};for(const n of ['tabSuperAnyheroespro','tabAI','tabAddCaptions','tabAnyheroesproMaster1'])byId[n]=new El();
 if(superHud)attachSuper(byId);
 d.documentElement=new El('html');d.documentElement.lang=lang;
 byId['button-add-captions-graphics-go']=new El('button');
 d.getElementById=k=>byId[k];d.querySelector=sel=>sel==='.ahp-tabs'?nav:sel==='.ahp-tab.active'?{dataset:{tab:selection}}:null;
 d.createElement=t=>{const e=new El(t);if(t==='video'){
   e.canPlayType=()=> 'probably';e.readyState=0;e.videoWidth=0;e.videoHeight=0;e.starts=0;
   e.play=()=>{e.starts++;return play?play(e):Promise.resolve()};e.pause=()=>{e.stopped=true};e.load=()=>{};
   if(modern)e.requestVideoFrameCallback=fn=>{e.frame=fn;return 1};
   videos.push(e);
 }return e};
 const storage=new Map();const context={window:w,document:d,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},MutationObserver:class{constructor(fn){this.fn=fn}observe(el){el.changed=this.fn}}};
 vm.runInNewContext(code,context);
 return {videos,ids:byId,language:lang=>d.dispatchEvent(Object.assign(new Event('anyheroes:language'),{detail:{lang}})),tab:n=>{selection=n;nav.changed()},pref,storage,card:()=>byId[selection].querySelector('.ah-hero'),hide:()=>{d.hidden=true;d.dispatchEvent(new Event('visibilitychange'))},toggle:()=>byId[selection].querySelector('.ah-motion').dispatchEvent(new Event('click'))};}
function decode(video){
 Object.assign(video,{readyState:2,videoWidth:320,videoHeight:320});
 video.dispatchEvent(new Event('loadeddata'));
 video.readyState=4;video.dispatchEvent(new Event('canplay'));
}
function playing(video){video.dispatchEvent(new Event('playing'))}
function visible(card){return card.classList.contains('ah-playing')}

test('captions and Master 1 keep a still portrait until playback presents a decoded frame',()=>{
 const r=runtime();
 for(const [i,source] of ['caption.webm','focus.webm'].entries()){
   if(i)r.tab('tabAnyheroesproMaster1');
   const v=r.videos[i],card=r.card();
   assert.equal(v.src,'assets/anyheroespro-motion.'+source);assert.ok(v.muted && v.defaultMuted && v.playsInline && !v.autoplay);
   assert.equal(v.starts,0,'do not start playback while media is empty');
   assert.ok(!visible(card));assert.equal(card.dataset.act,undefined,'fallback must not run a competing animation');
   assert.equal(v.parent,card.querySelector('.ah-art'),'movie must sit outside the pointer-tilted portrait');
   decode(v);assert.equal(v.starts,1);playing(v);
   assert.ok(!visible(card),'playing is not a compositor frame');
   v.frame();assert.ok(visible(card));
   v.dispatchEvent(new Event('ended'));assert.ok(!visible(card));assert.equal(card.dataset.act,undefined);
 }
});
test('older CEP waits for a decoded, playing video and restores the portrait on a buffer underrun',()=>{
 const r=runtime(false,{modern:false}),v=r.videos[0],card=r.card();
 decode(v);assert.ok(!visible(card));playing(v);assert.ok(visible(card));
 v.readyState=1;v.dispatchEvent(new Event('waiting'));assert.ok(!visible(card));
 v.readyState=4;playing(v);assert.ok(visible(card));assert.equal(v.starts,1);
 v.dispatchEvent(new Event('error'));assert.ok(!visible(card));assert.ok(v.removed);
});
test('delayed frame callbacks cannot replace a new tab or revive motion after pause',()=>{
 const r=runtime(),v=r.videos[0],old=r.card();decode(v);playing(v);const late=v.frame;
 r.tab('tabAnyheroesproMaster1');const next=r.videos[1],card=r.card();
 assert.equal(typeof late,'function');late();assert.ok(!visible(old)&&!visible(card));decode(next);playing(next);const wake=next.frame;
 r.toggle();wake();assert.ok(!visible(card));assert.ok(next.removed && next.stopped);
});
test('a stale callback during rebuffering cannot remove the poster',()=>{
 const r=runtime(),v=r.videos[0],card=r.card();decode(v);playing(v);const first=v.frame;
 v.dispatchEvent(new Event('waiting'));assert.equal(typeof first,'function');first();assert.ok(!visible(card));
 playing(v);v.frame();assert.ok(visible(card));
});
test('playback rejection keeps a static fallback, not a second animation or decoder',async()=>{
 const r=runtime(false,{play:()=>Promise.reject(new Error('autoplay blocked'))});
 const v=r.videos[0],card=r.card();decode(v);await Promise.resolve();
 assert.ok(v.removed && v.stopped);assert.ok(!visible(card));assert.equal(card.dataset.act,undefined);
 assert.equal(r.videos.length,1);
});
test('one active muted player: tab switch, delayed events, ended and hidden page release the right instance',()=>{
 const r=runtime();const a=r.videos[0];assert.ok(a.muted);assert.equal(a.src,'assets/anyheroespro-motion.caption.webm');r.tab('tabAI');const b=r.videos[1];assert.ok(a.removed&&a.stopped);assert.equal(b.src,'assets/anyheroespro-motion.audio.webm');a.dispatchEvent(new Event('error'));assert.ok(!b.removed);b.dispatchEvent(new Event('ended'));assert.ok(b.removed&&b.stopped);r.tab('tabSuperAnyheroespro');r.hide();assert.ok(r.videos.at(-1).stopped);
});
test('reduced motion prevents decoding and the global pause setting stops an active clip',()=>{
 const a=runtime(true);a.tab('tabAI');assert.equal(a.videos.length,0);
 const b=runtime();b.toggle();assert.ok(b.videos[0].stopped);b.tab('tabAI');assert.equal(b.videos.length,1);b.toggle();assert.equal(b.videos.length,2);b.pref.matches=true;b.pref.dispatchEvent(new Event('change'));assert.ok(b.videos[1].stopped);
});

test('hidden panes do not keep a previous movie; motion remount and keyboard activation are safe',()=>{
 const r=runtime();const player=r.videos[0];player.dispatchEvent(new Event('error'));assert.ok(player.stopped&&player.removed);
 r.tab('tabSuperAnyheroespro');assert.ok(r.videos.length===2);r.tab('tabAI');assert.ok(r.videos[1].stopped);assert.ok(!r.videos[2].stopped);
});

function superPanel(){
 const r=runtime(false,{superHud:true}),s=r.ids; r.tab('tabSuperAnyheroespro');
 const pane=s.tabSuperAnyheroespro,hud=s.superAnyheroespro3dProgressContainer,card=r.card();
 const title=s.superAnyheroespro3dStageTitle,cancel=s.superAnyheroesproCancelWrap;
 function report(pct,headline='جاري معالجة الصوت'){
   hud.style.display='block';cancel.style.display='block';s.superAnyheroespro3dPercent.textContent=String(pct);
   title.textContent=headline;title.changed();
 }
 return {r,s,card,hud,pane,cancel,report};
}
test('Super has a single native percentage, a single artwork and no spinning crown during a run',()=>{
 const {r,s,pane,hud,card,report}=superPanel(),art=card.querySelector('.ah-art');
 const slot=hud.querySelector('.sb-3d-gyro-wrap'),track=hud.querySelector('.sb-3d-bar-track');
 report(19);assert.ok(slot.contains(art));assert.equal(pane.querySelectorAll('.ah-art').length,1);
 assert.equal(hud.querySelectorAll('.sb-gyro-ring,.sb-gyro-core').length,0);
 assert.equal(card.querySelector('.ah-reading').textContent||'','');assert.equal(track.getAttribute('role'),'progressbar');
 assert.equal(track.getAttribute('aria-valuenow'),'19');assert.equal(s.superAnyheroespro3dPercent.textContent,'19');
 const active=r.videos.at(-1);assert.ok(active.loop && art.contains(active));
 report(20);assert.equal(track.getAttribute('aria-valuenow'),'20');assert.equal(r.videos.at(-1),active);
 assert.ok(hud.contains(s.superAnyheroesproCancelBtn));assert.equal(s.superAnyheroesproCancelBtn.parentNode,s.superAnyheroesproCancelWrap);
 const log=s.superAnyheroesproLiveConsole;assert.equal(log.parentNode.tagName,'DETAILS');assert.equal(log.parentNode.firstChild.tagName,'SUMMARY');
 assert.equal(log.getAttribute('tabindex'),'0');assert.equal(s.superAnyheroespro3dStageTitle.getAttribute('role'),'status');
});
test('Super moves its only artwork back for standalone processing and reuses it in the next timeline run',()=>{
 const {r,s,pane,hud,card,cancel,report}=superPanel(),art=card.querySelector('.ah-art');
 report(19);assert.ok(hud.contains(art));const first=r.videos.at(-1);
 cancel.style.display='none';cancel.changed();assert.ok(first.stopped);
 const clean=s.runStandaloneCleanEnhanceVoiceSbBtn;clean.disabled=true;clean.changed();
 assert.ok(!hud.contains(art)&&pane.contains(art));assert.equal(card.parentNode,pane);assert.ok(card.classList.contains('ah-working'));
 assert.ok(hud.hidden,'stale progress cannot compete with standalone job');assert.ok(r.videos.at(-1).loop);
 clean.disabled=false;clean.changed();assert.ok(!hud.hidden);assert.ok(hud.contains(art));
 hud.style.display='none';hud.changed();assert.equal(card.parentNode,pane);
 report(36);assert.ok(hud.contains(art));assert.equal(pane.querySelectorAll('.ah-art').length,1);
 assert.equal(hud.querySelectorAll('details').length,1);
});
test('a recoverable voice warning never hides the native Stop button behind standalone work',()=>{
 const {s,hud,report}=superPanel();s.runStandaloneCleanEnhanceVoiceSbBtn.disabled=true;
 report(22,'تعذر اتصال Clean & Enhance Voice — المتابعة تلقائياً بمعالجة الصوت المحلية');
 assert.ok(!hud.hidden);assert.ok(hud.contains(s.superAnyheroesproCancelBtn));
});

test('website monitor reflects the real video clock and scene, not a simulated job percentage',()=>{
 const r=runtime(),card=r.card(),v=r.videos[0];
 assert.ok(card.querySelector('.ah-orbit'));assert.equal(card.querySelector('.ah-counter').textContent,'08 / 10');
 const transport=card.querySelector('.ah-transport');assert.ok(transport.contains(card.querySelector('.ah-motion')));
 decode(v);playing(v);v.frame();v.currentTime=1.2;v.duration=3;v.dispatchEvent(new Event('timeupdate'));
 assert.equal(transport.querySelector('.ah-time').textContent,'00:01.2');
 assert.equal(transport.querySelector('.ah-played').style.width,'40%');
 r.tab('tabAnyheroesproMaster1');assert.equal(r.card().querySelector('.ah-counter').textContent,'07 / 10');
 assert.equal(transport.querySelector('.ah-time').textContent,'00:00.0');
 v.dispatchEvent(new Event('timeupdate'));assert.equal(transport.querySelector('.ah-played').style.width,'0%');
});
test('language changes update the running job, motion preference and direction without restarting playback',()=>{
 const r=runtime(false,{lang:'en'}),card=r.card(),line=card.querySelector('.ah-line');
 assert.match(line.textContent,/caption/i);assert.equal(line.dir,'ltr');
 const btn=r.ids['button-add-captions-graphics-go'];btn.disabled=true;btn.textContent='Export | 19% |';btn.changed();
 const movie=r.videos.at(-1);assert.ok(movie.src.endsWith('.export.webm'));assert.equal(card.querySelector('.ah-counter').textContent,'09 / 10');
 const stage=card.querySelector('.ah-stage');assert.match(stage.textContent,/export/i);assert.equal(stage.dir,'ltr');
 r.language('ar');assert.match(stage.textContent,/تصدير/);assert.equal(stage.dir,'rtl');assert.equal(line.lang,'ar');
 r.language('en');assert.equal(r.videos.at(-1),movie);assert.equal(card.querySelector('.ah-reading').textContent,'19%');
 assert.match(card.querySelector('.ah-motion').getAttribute('aria-label'),/pause/i);
 r.toggle();assert.match(card.querySelector('.ah-motion').getAttribute('aria-label'),/play|resume/i);
});
test('Super scrolls into view once per active run, with localized HUD and no duplicate clock or player',()=>{
 const {r,hud,card,cancel,report}=superPanel(),scrolls=[];hud.scrollIntoView=o=>scrolls.push(o);
 report(2,'Preparing media');report(19);report(44,'تحليل المشاهد');
 assert.equal(scrolls.length,1);assert.equal(scrolls[0].block,'start');
 assert.equal(card.querySelector('.ah-counter').textContent,'02 / 10');
 r.language('en');assert.match(hud.querySelector('.ah-log-title').textContent,/log/i);assert.equal(hud.dir,'ltr');
 cancel.style.display='none';cancel.changed();r.tab('tabAI');report(12);assert.equal(scrolls.length,1);
 r.tab('tabSuperAnyheroespro');assert.equal(scrolls.length,2);assert.equal(hud.querySelectorAll('.ah-art').length,1);
});
test('pose mapping keeps working, reply and review distinct and reserves cut for editing',()=>{
 const api={exports:{}};vm.runInNewContext(code,{module:api});const {clip,phase}=api.exports;
 assert.equal(clip('wave'),'thinking');assert.equal(phase('Preparing media'),'loading');
 assert.equal(phase('جارٍ استيراد وسائط التايم لاين'),'loading');assert.equal(phase('Exporting captions'),'export');
 assert.equal(phase('Verifying the connection'),'link');assert.equal(phase('Applying zoom and framing'),'focus');
 assert.equal(phase('Reordering scenes'),'arrange');assert.equal(phase('تفريغ الحوار'),'listen');
});
