'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = file => fs.readFileSync(path.join(__dirname, '../plugin-src', file), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const tracks = (...counts) => Object.assign(counts.map(numItems => ({clips:{numItems}})), {numTracks:counts.length});
const cut = () => ({sequenceID:'B', id:'wrong', name:'قصّة | B', end:'15558480000000',
    videoTracks:tracks(0,2,1), audioTracks:tracks(1,0,4)});

// Execute the adapter's actual fixed query against Premiere-shaped objects without a host or ExtendScript JSON.
function panel({node = false, evalScript, actions, timers, connectionFailure} = {}) {
    const project = {path:'', activeSequence:cut(), sequences:[{sequenceID:'A'}]};
    const scripts = [], external = [];
    const cs = {getSystemPath:() => '/panel', evalScript(script, cb) {
        scripts.push(script);
        if (evalScript) return evalScript(script,cb);
        cb(vm.runInNewContext(script, {app:{project}, JSON:undefined}));
    }};
    const ctx = Object.assign(new EventTarget(), {CSInterface:function () {return cs;}, setTimeout, clearTimeout,
        AnyheroesproSharedState:{getSnapshot:() => ({permissions:{fullEditingAccess:true,allowPaidExternalCredits:true}})},
        _getActiveAnyheroesproProcessingEngine:() => 'vertex', _getSelectedAnyheroesproVertexModel:() => 'fixture',
        AnyheroesproKeystore:{hasKeys:() => ({vertex:true})}, _callGeminiRaw:async (_,body) => { external.push(body); return 'Advice'; }}, timers);
    if (node) ctx.require = file => {
        if (file === 'path') return path;
        const name = path.basename(file);
        if (name === 'chat-transport.cjs') return {createTransport:() => ({call:async n => {external.push(n); if(connectionFailure)throw connectionFailure; return {healthy:true};},close(){}})};
        if (name === 'chat-store.cjs') return {createStore:()=>null}; // legacy local-mode fixture, never persist to the real profile
        if (name === 'chat-media.cjs') return {createMedia:() => ({})};
        if (name === 'chat-actions.cjs' && actions) return {createActions:() => actions};
        return require('../plugin-src/bridge/' + name);
    };
    ctx.window = ctx;
    vm.runInNewContext(source('js/anyheroes-chat-service.js'),ctx);
    return {ctx, service:ctx.AnyheroesChatService, project, external, scripts};
}
test('transport refusal reaches Connect as a single safe security event',async()=>{
  const {ctx,service,external}=panel({node:true,connectionFailure:Object.assign(Error('private path'),{code:'CHAT_SECURITY_BLOCKED'})});
  ctx.CustomEvent=CustomEvent;
  ctx.document=new EventTarget();
  const notices=[];
  ctx.document.addEventListener('anyheroes:security',e=>notices.push(e.detail.reason));
  const result=await service.ask('create working copy',{lang:'en'});
  assert.match(result.text,/Request access/);
  assert.deepEqual(notices,['CHAT_SECURITY_BLOCKED']);
  assert.deepEqual(external,['get_bridge_telemetry']);
});
for (const node of [false,true]) {
    test('native timeline reads count every track without a saved path; Node=' + node, async () => {
        const {service,project,external,scripts} = panel({node});
        const result = await service.refresh('en');
        assert.equal(result.kind,'result');
        assert.deepEqual(JSON.parse(JSON.stringify(result.context)), {id:'B', name:'قصّة | B', duration:61.25,
            clips:8, videoTracks:3, audioTracks:3, videoClips:3, audioClips:5});
        for (const q of ['لخّص السيكونس','إيه اللي على التايم لاين؟','شايف الفيديو؟','فيه صوت في السيكوانس؟','عندي كام كليب؟']) {
            const answer = await service.ask(q,{ai:true});
            assert.equal(answer.kind,'result',q); assert.match(answer.text,/فيديو/); assert.match(answer.text,/صوت/);
        }
        for (const q of ["What's on my timeline?", 'Can you see the video?', 'How many clips are in this sequence?', 'Summarize sequence']) {
            const answer = await service.ask(q,{lang:'en',ai:true});
            assert.equal(answer.kind,'result',q); assert.match(answer.text,/3 video/i); assert.match(answer.text,/5 audio/i);
        }
        assert.equal((await service.tool('get_timeline_summary','en')).kind,'result');
        project.activeSequence = Object.assign(cut(),{sequenceID:'C',videoTracks:tracks(0),audioTracks:tracks(2),end:{seconds:11}});
        const changed = (await service.refresh()).context;
        assert.equal(changed.id,'C'); assert.equal(changed.duration,11); assert.equal(changed.videoClips,0); assert.equal(changed.clips,2);
        assert.deepEqual(external,[]); assert.equal(new Set(scripts).size,1);
        if (!node) {
            assert.equal((await service.ask('create working copy')).kind,'error');
            assert.equal((await service.confirm('x')).kind,'error');
        } else {
            await service.ask('Explain a J cut',{ai:true});
            assert.equal(external.length,1); assert.doesNotMatch(JSON.stringify(external),/قصّة/);
        }
    });
}
test('no active sequence, empty sequence, broken collections and transport errors have distinct outcomes', async () => {
    const {service,project} = panel();
    project.activeSequence = null;
    assert.equal((await service.refresh()).code,'NO_SEQUENCE');
    project.activeSequence = Object.assign(cut(),{videoTracks:tracks(),audioTracks:tracks(0),end:'0'});
    assert.equal((await service.refresh()).context.clips,0);
    project.activeSequence.audioTracks[0].clips.numItems = undefined;
    assert.equal((await service.refresh()).code,'CEP_ERROR');
    for (const value of ['EvalScript error.', 'ACTIVE|A|LEAK|0|1|0|-1|0', 'ACTIVE|B|bad%|4|3|0|0|0']) {
        const error = await panel({evalScript:(s,cb) => cb(value)}).service.refresh('en');
        assert.equal(error.code,'CEP_ERROR'); assert.doesNotMatch(error.text,/LEAK|No active sequence/i);
    }
});
test('timeout, late receipt and re-entry cannot replay a stale sequence', async () => {
    let timeout; const callbacks = [];
    const {service} = panel({evalScript:(s,cb) => callbacks.push(cb),timers:{setTimeout(fn){timeout=fn;},clearTimeout(){}}});
    const read = service.refresh('en'); await settle();
    assert.equal(typeof timeout,'function'); timeout(); assert.equal((await read).code,'CEP_TIMEOUT');
    const latest = service.refresh('en'); await settle();
    callbacks[0]('ACTIVE|A|Old|3|1|0|1|0'); callbacks[1]('ACTIVE|B|New|3|1|0|2|0');
    assert.equal((await latest).context.id,'B');
});
test('a different active sequence after preview blocks confirmation without replacing Core checks', async () => {
    const calls = [];
    const {service,project,external} = panel({node:true,actions:{cancel(){},
        prepare:async tool => ({context:{id:'B'},spec:{tool,id:'token'}}),
        confirm:async () => {calls.push('write'); return {text:'ok'};}}});
    const plan = await service.ask('create working copy'); assert.equal(plan.kind,'plan');
    project.activeSequence.sequenceID = 'A';
    assert.equal((await service.confirm(plan.spec.id)).kind,'error'); assert.deepEqual(calls,[]);
    project.activeSequence.sequenceID = 'B';
    assert.equal((await service.confirm(plan.spec.id)).kind,'error');
    const fresh = await service.ask('create working copy'); assert.equal((await service.confirm(fresh.spec.id)).kind,'result');
    assert.deepEqual(calls,['write']); assert.ok(external.filter(n => n==='get_bridge_telemetry').length >= 3);
});

function mount(ctx) {
    class El extends EventTarget {
        constructor() { super(); this.value=''; this.style={}; this.children=[]; }
        appendChild(c) { this.children.push(c); }
        setAttribute() {} focus() {} showModal() {this.open=true;} close() {this.open=false;}
        click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
    }
    const ids = new Map();
    const $ = id => {if (!ids.has(id)) ids.set(id,new El()); return ids.get(id);};
    ctx.document = {getElementById:id => $(id.slice(7)), createElement:() => new El()};
    vm.runInNewContext(source('js/anyheroes-chat-pro.js'),ctx);
    $('Btn').click();
    return $;
}
test('open chat refreshes on focus, never presents a connection failure as no sequence or reads on close', async () => {
    const {ctx,project,scripts} = panel();
    const $ = mount(ctx); await settle();
    assert.equal($('Sequence').textContent,'قصّة | B'); assert.match($('Meta').textContent,/01:01/);
    $('Lang').click(); project.activeSequence = null;
    ctx.dispatchEvent(new Event('focus')); await settle(); assert.match($('Sequence').textContent,/no active sequence/i);
    project.activeSequence = {}; ctx.dispatchEvent(new Event('focus')); await settle();
    assert.match($('Sequence').textContent,/unavailable|cannot|could not/i);
    $('Close').click(); const n = scripts.length; ctx.dispatchEvent(new Event('focus')); await settle(); assert.equal(scripts.length,n);
});
test('silent native refresh expires a plan on changed target', async () => {
    const {ctx,project} = panel({node:true,actions:{cancel(){},prepare:async tool => ({context:{id:'B'},spec:{tool,id:'token'}})}});
    const $ = mount(ctx); await settle();
    $('Copy').click(); await settle(); assert.equal($('Plan').hidden,false);
    project.activeSequence.sequenceID = 'X'; project.activeSequence.name = 'Different';
    ctx.dispatchEvent(new Event('focus')); await settle();
    assert.equal($('Plan').hidden,true); assert.equal($('Confirm').disabled,true); assert.equal($('Sequence').textContent,'Different');
    $('Close').click();
});

test('native-only panel updates while visible, bounds probes and discards callbacks from a closed session', async () => {
    const callbacks = []; let tick, stopped = false;
    const {ctx} = panel({node:true,evalScript:(_,cb) => callbacks.push(cb), timers:{
        setInterval(fn,delay) {assert.ok(delay>=2000); tick=fn; return 1;}, clearInterval() {stopped=true;}
    }});
    const $ = mount(ctx); await settle(); tick(); tick(); ctx.dispatchEvent(new Event('focus'));
    assert.equal(callbacks.length,1);
    $('Close').click(); assert.equal(stopped,true); $('Btn').click(); await settle();
    assert.equal(callbacks.length,2); callbacks[1]('ACTIVE|B|Latest|3|1|1|0|1'); await settle();
    callbacks[0]('ACTIVE|A|Old|3|1|0|1|0'); await settle(); assert.equal($('Sequence').textContent,'Latest');
    ctx.document.hidden=true; tick(); assert.equal(callbacks.length,2);
    ctx.document.hidden=false; tick(); tick(); assert.equal(callbacks.length,3);
    callbacks[2]('NO_SEQUENCE'); await settle(); $('Close').click();
});
test('local presence requests stay local, open editorial questions still use explicit opt-in', async () => {
    const {service,external} = panel({node:true});
    for (const q of ['حاسس بالسكونس؟', 'شايف الفيديو اللي عندي ع التايم لاين؟', 'شايف ايه؟', 'انت شايف السيكونس دلوقتي؟', 'انت شايف ايه؟','ليه مش شايف الفيديو على التايملاين؟','ما الموجود في الخط الزمني؟','What do you see?', 'Are there any clips?', 'Do I have audio?']) {
        assert.equal((await service.ask(q,{ai:true})).kind,'result',q);
    }
    assert.deepEqual(external,[]);
    for (const q of ['What is audio ducking?','What is a video transition?', 'ايه افضل طريقة لمونتاج الفيديو؟','إزاي أعمل مونتاج للفيديو؟']) {
        assert.match((await service.ask(q,{lang:'en',ai:true})).text,/Advice/,q);
    }
    assert.equal(external.length,4);
});

test('pending recovery blocks preview and approval while native information remains available', async () => {
    const {createService} = require('../plugin-src/bridge/chat-service.cjs');
    const writes = []; let blocked=true;
    const service = createService({health:async () => {
        if (blocked) throw Object.assign(new Error('private'),{code:'CHAT_RECOVERY'});
        return {healthy:true};
    },actions:{cancel(){}, prepare:async tool => ({spec:{id:'p',tool},context:{id:'B'}}),confirm:async () => writes.push('write')},
    nativeReads:new Set(['get_timeline_summary']),readContext:panel().service.readContext});
    assert.equal((await service.refresh()).kind,'result');
    assert.match((await service.ask('create working copy')).text,/استرداد/);
    blocked=false; const p = await service.ask('create working copy',{lang:'en'});
    blocked=true; const result = await service.confirm(p.spec.id);
    assert.equal(result.kind,'error'); assert.match(result.text,/recovery/i); assert.doesNotMatch(result.text,/private/);
    blocked=false; assert.equal((await service.confirm(p.spec.id)).kind,'error'); assert.deepEqual(writes,[]);
});

test('UI adapter notifies Bridge once per pending recovery, without host diagnostics or false alarms',async()=>{
    const doc=new EventTarget(), events=[];
    doc.addEventListener('anyheroes:recovery',e=>events.push([e.detail.reason,Object.keys(e.detail),e.bubbles]));
    let code='HOST_RECOVERY_REQUIRED';
    const actions={cancel(){},prepare:async()=>{throw Object.assign(Error('private project details'),{code});}};
    const {service}=panel({node:true,actions,timers:{document:doc,CustomEvent}});
    const r=await service.ask('clear timeline',{lang:'en'});
    assert.match(r.text,/Bridge.*Connect/);
    assert.deepEqual(events,[['HOST_RECOVERY_REQUIRED',['reason'],true]]);
    code='CHAT_RECOVERY';await service.ask('create working copy');assert.equal(events.length,2);
    code='CHAT_REFUSED';await service.ask('create working copy');assert.equal(events.length,2);
});
