// Drive the real event listeners with a small CEP DOM boundary, no Premiere or media access.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname,'../plugin-src/js/hero.js'),'utf8');
const [superTab, m1, m2, ai, captions, bridge, chat] = ['tabSuperAnyheroespro','tabAnyheroesproMaster1','tabAnyheroesproMaster2','tabAI','tabAddCaptions','ahpBridge','ahpChat'];

class Element extends EventTarget {
    constructor(tag = 'div', name = '') {
        super(); this.tagName = tag.toUpperCase(); this.children = []; this.dataset = {};
        this.textContent = ''; this.attrs = {}; this.disabled = this.hidden = false;
        this.style = {setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};
        this.classes = new Set(); this.className = name;
        this.classList = {contains:k=>this.classes.has(k), add:k=>this.classes.add(k), remove:k=>this.classes.delete(k),
            toggle:(k,on=!this.classes.has(k))=>on ? this.classes.add(k) : this.classes.delete(k)};
    }
    set className(v){this.classes = new Set(v.split(' '))}
    get firstChild(){return this.children[0]}
    setAttribute(k,v){this.attrs[k]=String(v)}
    getAttribute(k){return this.attrs[k]}
    removeAttribute(k){delete this.attrs[k]; if(k==='data-act')delete this.dataset.act}
    getClientRects(){return this.hidden || this.parentNode && !this.parentNode.getClientRects().length ? [] : [{}]}
    appendChild(child){return this.insertBefore(child,null)}
    insertBefore(child,before){child.remove();child.parentNode=this;this.children.splice(before?this.children.indexOf(before):this.children.length,0,child);return child}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(el=>el!==this);this.parentNode=null}
    cloneNode(){return new Element('span','ah-figure')}
    contains(child){return child===this || this.children.some(el=>el.contains(child))}
    querySelectorAll(){return []}
    querySelector(sel){for(const el of this.children){if(sel==='#'+el.id || el.classList.contains(sel.slice(1)))return el;const hit=el.querySelector(sel);if(hit)return hit}return null}
    closest(sel){return sel==='button,input,select,[role="button"]' ? this : this.parentNode}
}
function panel(tab,missing=[]){
    const d = new Element(), w = new Element(), nav = new Element(), pref = new Element(), ids = {}, videos = [];
    const add = (id,parent=d,tag)=>{const el=parent.appendChild(new Element(tag));el.id=id;ids[id]=el;return el};
    for(const id of [superTab,m1,m2,ai,captions,bridge,chat])add(id,d,id===chat||id===bridge?'dialog':'div');
    for(const id of ['runStandaloneCleanEnhanceVoiceAiBtn','runStandaloneCleanEnhanceVoiceSbBtn','superAnyheroesproGenerateMarketingBtn','superAnyheroesproTestProviderBtn'])add(id);
    add('ahpKeysModal').hidden=true;
    const content = add('ahHeroMaster').content = new Element(); content.firstElementChild=new Element();
    content.querySelector=s=>{const key=s.match(/"(\w+)"/)[1];return missing.includes(key)?null:{getAttribute:()=>key+'.webm'}};
    ids[superTab].appendChild(new Element('div','card-header'));
    for(const id of ['status','generateBtn','progressContainer','progressText','hudPercentNumber','aiGenerateCancelWrap','superAnyheroesproCancelWrap','superAnyheroespro3dProgressContainer','superAnyheroespro3dPercent','superAnyheroespro3dStageTitle','button-add-captions-graphics-go','brCheck','brQueue','brStatus','brRetry'])add(id);
    ids.progressContainer.className='hidden'; ids.superAnyheroespro3dProgressContainer.style.display='none';
    add('brTitle',ids[bridge].appendChild(new Element()).appendChild(new Element()));
    for(const id of ['ahpChatTitle','ahpChatStudio','ahpChatLog'])add(id,ids[chat]);
    add('ahpChatProgress',ids[chat].appendChild(new Element('div','ahc-activity'))).hidden=true;
    d.documentElement = new Element(); d.getElementById=id=>ids[id];
    d.querySelector=sel=>sel==='.ahp-tabs'?nav:sel==='.ahp-tab.active'?{dataset:{tab}}:sel==='#ahpChat[open]'&&tab===chat?ids[chat]:sel==='#ahpBridge[open]'&&tab===bridge?ids[bridge]:null;
    d.createElement=tag=>{const el=new Element(tag);if(tag==='video'){
        el.play=()=>{el.dispatchEvent(new Event('playing'));return Promise.resolve()}; el.pause=()=>{el.stopped=true};el.load=()=>{};
        el.canPlayType=()=>'probably';videos.push(el);
    }return el};
    w.matchMedia=()=>pref;
    vm.runInNewContext(code,{document:d,window:w,MutationObserver:class{constructor(fn){this.fn=fn} observe(el){
        el.notify=(props={})=>this.fn([{target:el,addedNodes:[],...props}]);
        el.notifyLegacy=records=>this.fn(Object.assign(records,{flatMap:undefined}));
    }}});
    return {ids,videos,pref, d, w, switchTo(id){tab=id;nav.notify()},
        active(){const live=videos.filter(v=>!v.stopped);assert.ok(live.length<=1);return live[0]},
        busy(src){const v=this.active();assert.equal(v?.src,src+'.webm');assert.ok(v.loop && v.muted);return v},
        status(text,kind=''){ids.status.className='status-bar '+kind;ids.status.textContent=text;ids.status.notify()},
        shared(reason,detail){w.dispatchEvent(Object.assign(new Event('anyheroespro:shared-state-updated'),{detail:{reason,detail}}))},
        click(id){const button=add(id,ids[tab],'button');const event=new Event('click');Object.defineProperty(event,'target',{value:button});d.dispatchEvent(event)},
        hide(hidden){d.hidden=hidden;d.dispatchEvent(new Event('visibilitychange'))}};
}
test('AI mirrors actual HUD readings; unrelated gestures and repeated reports do not restart playback',()=>{
    const r=panel(ai), s=r.ids, card=s[ai].querySelector('.ah-hero');
    s.generateBtn.disabled=true;s.progressContainer.className='hud-progress-card';s.hudPercentNumber.textContent='36';s.progressText.textContent='تحليل الصوت';s.progressContainer.notify?.();
    const movie=r.busy('audio');assert.ok(card.classList.contains('ah-working'));assert.equal(card.querySelector('.ah-reading').textContent,'36%');
    s.hudPercentNumber.textContent='38';s.hudPercentNumber.notify();r.click('exportBtn');r.shared('captions_set');r.status('تم حفظ إعدادات','success');
    assert.equal(card.querySelector('.ah-reading').textContent,'38%');assert.equal(r.active(),movie);
    r.hide(true);assert.ok(movie.stopped);r.hide(false);r.busy('audio');
    s.generateBtn.disabled=false;s.generateBtn.notify();assert.ok(!card.classList.contains('ah-working'));assert.ok(!r.active()?.loop);
});
test('Super analysis ends at plan-ready 88%; cancellation stops a second job and cannot be revived by stale updates',()=>{
    const r=panel(superTab),s=r.ids, title=s.superAnyheroespro3dStageTitle, card=s[superTab].querySelector('.ah-hero');
    s.superAnyheroespro3dProgressContainer.style.display='block';s.superAnyheroesproCancelWrap.style.display='block';
    const stage=(n,text)=>{s.superAnyheroespro3dPercent.textContent=String(n);title.textContent=text;title.notify?.()};
    stage(52,'تحليل السرد');r.busy('thinking');stage(88,'👑 تم إتمام الخطوة 5 (تظبيط السيناريو والحوار واختيار الهوك)!');
    r.status('👑 تم إتمام الخطوة 5 بنجاح 100%! جاهز للخطوة 6.','success');assert.ok(!card.classList.contains('ah-working'));
    stage(78,'[5/6] مونتير التجميع ينفذ التقطيع');r.busy('motion');r.shared('tasks_cancelled');assert.ok(!r.active()?.loop);
    stage(81,'تنفيذ التقطيع');r.shared('task_progress',{progress:81,statusText:'مزامنة'});assert.ok(!r.active()?.loop);
});
test('Masters use their own poses, never parse marketing percentages, and release on terminal status',()=>{
    const r=panel(m1);
    r.status('🧠 [anyheroespro Master 1] جاري توحيد الكلمات المفتاحية مع الزووم والصوت...');r.busy('focus');
    r.status('جاري تطبيق بروفايل anyheroespro Master 1 (كلمات متناغمة 100% في نفس اللحظة)...');
    assert.equal(r.ids[m1].querySelector('.ah-reading').textContent,'');
    r.switchTo(m2);assert.ok(!r.active()?.loop);r.switchTo(m1);r.busy('focus');
    r.status('تم تطبيق بروفايل anyheroespro Master 1','success');assert.ok(!r.active()?.loop);
    r.switchTo(m2);r.status('🧠 [anyheroespro Master 2] جاري توحيد الكلمات المفتاحية...');r.busy('arrange');
    r.status('خطأ في تنفيذ ماستر 2','error');assert.ok(!r.active());
});
test('Caption alignment, export and insertion display only the corresponding live metric',()=>{
    const r=panel(captions),btn=r.ids['button-add-captions-graphics-go'];
    const report=text=>{btn.textContent=text;btn.notify?.()};btn.disabled=true;report('🎯 مطابقة الكابشن مع التايم لاين بعد تعديلاتك...');r.busy('caption');
    report('⚡ تصدير بالتوازي (4/20 | 20% | 3 عملية متوازية)...');r.busy('export');assert.equal(r.ids[captions].querySelector('.ah-reading').textContent,'20%');
    report('جاري تركيب الكابشن على تايم لاين Premiere (20 كليب)...');r.busy('caption');assert.equal(r.ids[captions].querySelector('.ah-reading').textContent,'');
    btn.disabled=false;report('إضافة الكابشن');assert.ok(!r.active()?.loop);
});
test('Chat busy art stays with the progress line, survives preference changes, and stops on cancel',()=>{
    const r=panel(chat), p=r.ids.ahpChatProgress,log=r.ids.ahpChatLog;
    p.textContent='Reading sequence…';p.hidden=false;p.notify();assert.ok(p.parentNode.contains(r.busy('loading')));
    log.setAttribute('aria-busy','true');p.textContent='Preparing advice…';p.notify();const v=r.busy('thinking');
    r.click('ahpChatTools');p.notify();assert.equal(r.active(),v);
    r.pref.matches=true;r.pref.dispatchEvent(new Event('change'));assert.ok(!r.active());r.pref.matches=false;r.pref.dispatchEvent(new Event('change'));r.busy('thinking');
    p.hidden=true;log.setAttribute('aria-busy','false');p.notify();assert.ok(!r.active()?.loop);
});
test('CEP 9: the last message wins without Array.flatMap, even with a trailing text mutation',()=>{
    const r=panel(chat),log=r.ids.ahpChatLog;
    const earlier=new Element('div','ahc-msg ahc-error'), reply=new Element('div','ahc-msg ahc-reply');
    reply.setAttribute('data-outcome','result');
    log.notifyLegacy([{addedNodes:[earlier]},{addedNodes:[reply,{}]},{addedNodes:[]}]);
    assert.equal(r.active().src,'done.webm');
});
test('Bridge animates starting/diagnostics, not the connected idle state or repeated paint',()=>{
    const r=panel(bridge),s=r.ids;s.brStatus.dataset.state='starting';s.brStatus.notify({oldValue:'idle'});const v=r.busy('link');
    s.brStatus.notify({oldValue:'starting'});assert.equal(r.active(),v);
    s.brStatus.dataset.state='running';s.brStatus.notify({oldValue:'starting'});assert.ok(!r.active()?.loop);
    s.brCheck.disabled=true;s.brCheck.notify();r.busy('link');s.brCheck.disabled=false;s.brCheck.notify();assert.ok(!r.active()?.loop);
});
test('A covering settings dialog pauses playback and closing it restores only the current job',()=>{
    const r=panel(m2), modal=r.ids.ahpKeysModal;r.status('[anyheroespro Master 2] جاري توحيد الكلمات');r.busy('arrange');
    modal.hidden=false;modal.notify?.();assert.ok(!r.active());modal.hidden=true;modal.notify();r.busy('arrange');
});
test('Cancellation suppresses delayed HUD text until a fresh generation starts',()=>{
    const r=panel(ai),s=r.ids;s.generateBtn.disabled=true;s.progressContainer.className='';s.progressContainer.notify();r.busy('audio');
    r.shared('tasks_cancelled');s.hudPercentNumber.textContent='60';s.hudPercentNumber.notify();assert.ok(!r.active());
    s.generateBtn.disabled=false;s.generateBtn.notify();s.generateBtn.disabled=true;s.generateBtn.notify();r.busy('audio');
    s.hudPercentNumber.textContent='NaN';s.hudPercentNumber.notify();assert.equal(s[ai].querySelector('.ah-reading').textContent,'');
});
test('A canceled caption job cannot resume on queued text alone',()=>{
    const r=panel(captions),btn=r.ids['button-add-captions-graphics-go'];btn.disabled=true;btn.notify();r.busy('caption');
    r.shared('tasks_cancelled');btn.textContent='⚡ تصدير بالتوازي (4/20 | 20% | 3 عملية متوازية)...';btn.notify();assert.ok(!r.active());
    btn.disabled=false;btn.notify();btn.disabled=true;btn.notify();r.busy('export');
});
test('Secondary jobs show their own pose without replacing an active Super timeline pass',()=>{
    const r=panel(superTab),s=r.ids;
    const busy=(id,disabled)=>{s[id].disabled=disabled;s[id].notify?.()};
    busy('superAnyheroesproGenerateMarketingBtn',true);r.busy('thinking');busy('superAnyheroesproGenerateMarketingBtn',false);assert.ok(!r.active());
    busy('superAnyheroesproTestProviderBtn',true);r.busy('link');busy('superAnyheroesproTestProviderBtn',false);
    s.superAnyheroespro3dProgressContainer.style.display='block';s.superAnyheroesproCancelWrap.style.display='block';
    s.superAnyheroespro3dStageTitle.textContent='تنفيذ التقطيع';s.superAnyheroespro3dStageTitle.notify();const v=r.busy('motion');
    busy('runStandaloneCleanEnhanceVoiceSbBtn',true);assert.equal(r.active(),v);
    s.superAnyheroesproCancelWrap.style.display='none';s.superAnyheroesproCancelWrap.notify();r.busy('audio');
    busy('runStandaloneCleanEnhanceVoiceSbBtn',false);assert.ok(!r.active());
    r.switchTo(ai);busy('runStandaloneCleanEnhanceVoiceAiBtn',true);r.busy('audio');busy('runStandaloneCleanEnhanceVoiceAiBtn',false);assert.ok(!r.active());
});
test('Missing optional videos fall back locally with no second decoder',()=>{
    const r=panel(m1,['focus']);r.status('[anyheroespro Master 1] جاري توحيد الكلمات');r.busy('thinking');
});
