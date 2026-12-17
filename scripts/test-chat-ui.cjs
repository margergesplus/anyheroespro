const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const settle = () => new Promise(resolve => setImmediate(resolve));
const plan = { kind: 'plan', text: 'Ready', spec: {id: 'p-1', title: 'Marker', detail: '00:01', tool: 'add_marker'} };

// CEP is not a test dependency. Drive the real fragment/controller at their DOM and service boundaries.
async function mount(overrides = {}, globals = {}, initialLang = '') {
    const src = file => {
        const full = path.join(__dirname, '../plugin-src', file);
        assert.ok(fs.existsSync(full), `Missing chat component: ${file}`);
        return fs.readFileSync(full, 'utf8');
    };
    const fragment = src('chat.html');
    const ids = {};
    class Element extends EventTarget {
        constructor(tag = '') { super(); this.tagName = tag.toUpperCase(); this.style = {}; this.children = []; this.attrs = {}; this.value = ''; }
        setAttribute(name, value) { this.attrs[name] = String(value); }
        getAttribute(name) { return this.attrs[name]; }
        set textContent(value) { this.children = []; this.text = value; }
        get textContent() { return (this.text || '') + this.children.map(n => n.textContent).join(''); }
        appendChild(node) { this.children.push(node); return node; }
        focus() { document.activeElement = this; }
        showModal() { this.open = true; }
        close() { this.open = false; this.fire('close'); }
        fire(type, props = {}) { this.dispatchEvent(Object.assign(new Event(type, {cancelable: true}), props)); }
        click() { if (!this.disabled) this.fire('click'); }
    }
    for (const [, id, rest] of fragment.matchAll(/<\w+[^>]*?\sid="([^"]+)"([^>]*)>/g)) {
        assert.ok(!ids[id], 'Duplicate id: ' + id);
        ids[id] = new Element(); ids[id].hidden = /\bhidden\b/.test(rest);
    }
    ids.ahpChatBtn = new Element();
    const document = Object.assign(new EventTarget(), {
        documentElement:{lang:initialLang}, readyState:'complete', createElement:tag => new Element(tag),
        createElementNS:(_,tag)=>new Element(tag), getElementById:id => ids[id]
    });
    const service = {provider: () => 'Text model', cancel() {}, refresh: async () => ({context:{name:'Cut A', clips:0, duration:61}}), ...overrides};
    const window = {AnyheroesChatService:service, document, CustomEvent, ...globals};
    if (globals.AnyheroesBrandIcons === true) vm.runInNewContext(src('js/brand-icons.js'), {window,document});
    vm.runInNewContext(src('js/anyheroes-chat-pro.js'), {window, document, CustomEvent});
    ids.ahpChatBtn.click(); await settle();
    const $ = key => ids['ahpChat' + key];
    function type(text) { $('Input').value = text; $('Input').fire('input'); }
    return { $, type, window, document };
}

// Share this lightweight DOM with the chat layout suite without running the same cases twice.
module.exports = {mount, settle};
if (require.main !== module) return;

test('RTL defaults, live context, keyboard send, multiline, AI opt-in and focus restoration', async () => {
    const sent = [];
    const {$, type, document} = await mount({ask: async (msg, o) => {sent.push([msg, o.lang, o.ai]); return {text:'<b>plain</b>'};}});
    assert.equal($('').open, true); assert.equal($('').dir, 'rtl');
    assert.equal($('Sequence').textContent, 'Cut A'); assert.match($('Meta').textContent, /01:01/);
    assert.equal(document.activeElement, $('Input'));
    type(' \n '); assert.equal($('Send').disabled, true);
    type('  مرحبا '); $('Input').fire('keydown', {key:'Enter', shiftKey:true});
    $('Input').fire('keydown', {key:'Enter', isComposing:true}); assert.equal(sent.length, 0);
    $('Input').fire('keydown', {key:'Enter'}); await settle();
    assert.match($('Log').textContent, /<b>plain<\/b>/);
    $('Lang').click(); assert.equal($('').dir, 'ltr');
    $('AI').click(); assert.equal($('Privacy').hidden, false); assert.match($('Privacy').textContent, /may charge/i);
    type('draft'); $('Send').click(); await settle();
    assert.deepEqual(sent, [['مرحبا','ar',false],['draft','en',true]]);
    $('Close').click(); assert.equal(document.activeElement, $('Btn'));
    $('Btn').click(); assert.equal($('AI').getAttribute('aria-pressed'), 'false');
});

test('Bridge tool opens a preview only; approval is single-use and guarded against Enter', async () => {
    const applied = [];
    const {$, window, type} = await mount({tool: async name => name === 'add_marker' && plan,
        confirm: async id => {applied.push(id); return {text:'Done'};}});
    window.AnyheroesChatPro.open('add_marker'); await settle();
    assert.equal($('Plan').hidden, false); assert.equal($('Detail').textContent,'00:01');
    type('other'); $('Input').fire('keydown', {key:'Enter'}); assert.deepEqual(applied, []);
    $('Confirm').click(); $('Confirm').click(); await settle();
    assert.deepEqual(applied, ['p-1']); assert.equal($('Plan').hidden,true);
    assert.match($('Log').textContent,/Done/);
});

test('Tool search stays local, cancel discards approval, navigation is opt-in', async () => {
    let cancelled = 0; const tabs = [];
    const {$, window, type} = await mount({search: q => q === 'بحث' ? [{name:'add_marker',ar:'علامة'}] : [],
        tool: async () => plan, cancel() {cancelled++;}, ask: async () => ({text:'Captions', tab:'tabAddCaptions'})});
    window.switchTab = id => tabs.push([id, $('').open]);
    $('Tools').click(); $('Query').value = 'بحث'; $('Query').fire('input');
    assert.match($('Results').textContent,/add_marker/); $('Results').children[0].click(); await settle();
    $('Cancel').click(); assert.equal(cancelled, 1); assert.equal($('Plan').hidden, true);
    type('cc'); $('Send').click(); await settle(); assert.deepEqual(tabs, []);
    $('Log').children.at(-1).children.at(-1).click(); assert.deepEqual(tabs, [['tabAddCaptions',false]]);
});

test('A progress update locks duplicate requests and a failed service unlocks the composer', async () => {
    let reject, asks = 0;
    const {$, type} = await mount({ask: (_,o) => {asks++; o.onProgress('Reading'); return new Promise((_,r) => { reject = r; });}});
    type('read'); $('Send').click(); await settle(); assert.equal($('Progress').textContent,'Reading');
    type('next'); $('Send').click(); assert.equal(asks, 1);
    reject(new Error('private path')); await settle(); assert.equal($('Send').disabled, false);
    assert.doesNotMatch($('Log').textContent, /private path/);
    assert.match($('Log').textContent, /تعذّر/);
});

test('Media actions never forward drafts to AI or pass text to native file actions', async () => {
    const calls = [];
    const {$, type} = await mount({media: async (...args) => { calls.push(args); return {text:'OK'}; }});
    $('AI').click(); type('My title'); $('Add').click(); $('Probe').click(); await settle();
    assert.equal($('Input').value, 'My title'); $('Add').click(); $('Motion').click(); await settle();
    assert.deepEqual(calls, [['probe',undefined,'ar'],['motion','My title','ar']]);
});

test('A late plan cannot become actionable after closing and reopening the chat', async () => {
    let finish;
    const {$, type} = await mount({ask: () => new Promise(resolve => {finish = resolve;})});
    type('marker'); $('Send').click(); await settle(); $('Close').click(); $('Btn').click(); finish(plan); await settle();
    assert.equal($('Plan').hidden, true);
});

test('A direct Bridge handoff runs only the named command, with no competing read', async () => {
    let reads = 0;
    const {$,window} = await mount({refresh: async () => {reads++;return {};}, tool: async () => ({text:'Offline tool info'})});
    $('Close').click(); await window.AnyheroesChatPro.open('get_tool_schema');
    assert.match($('Log').textContent,/Offline tool info/); assert.equal(reads,1);
});

test('A queued Bridge selection waits for the shared read without changing the selected language', async () => {
    let release, reading = true;
    const {$,window} = await mount({
        refresh: () => new Promise(resolve => { release = () => {reading = false; resolve({context:{name:'Cut B'}});}; }),
        tool: async (name,lang) => reading ? {kind:'error', text:'busy'} : {text:name + ' ' + lang}
    });
    window.AnyheroesChatPro.open('get_sequence_settings'); $('Lang').click(); release(); await settle();
    assert.match($('Log').textContent,/get_sequence_settings ar/);
});

test('Stopping while waiting cancels the request and never dispatches a queued cloud message', async () => {
    let release, sent = 0, cancelled = 0;
    const {$,type} = await mount({cancel(){cancelled++;}, refresh: () => new Promise(resolve => {release = resolve;}),
        ask: async () => { sent++; return {text:'sent'}; }});
    $('AI').click(); type('draft'); $('Send').click(); await settle();
    assert.ok($('Stop') && !$('Stop').hidden); $('Stop').click(); release({}); await settle();
    assert.equal(cancelled,1); assert.equal(sent,0); assert.equal($('Progress').hidden,true);
});

test('Initial sequence reads can be stopped; a late receipt does not overwrite the new context', async () => {
    let release, count = 0;
    const {$} = await mount({refresh: () => ++count === 1 ? new Promise(resolve => {release = resolve;}) : {context:{name:'Latest'}}});
    assert.equal($('Stop').hidden,false); $('Stop').click(); $('Refresh').click(); await settle();
    release({context:{name:'Stale'}}); await settle();
    assert.equal($('Sequence').textContent,'Latest'); assert.equal($('Stop').hidden,true);
});

test('Shared chat service: quick local reads do not trigger AI, text opt-in does, marker preview stays unconfirmed', async () => {
    const {createService} = require('../plugin-src/bridge/chat-service.cjs');
    const calls = [];
    const service = createService({policy:{recipe:()=>null,prompt:()=> 'policy'},ai: async (_, msg) => {calls.push(msg);return 'advice';},
        actions:{inspect:async n=>{calls.push(n);return {text:'OK',context:{name:'Sequence'}};},cancel(){},
            prepare:async (n,args)=>{calls.push([n,args.time_seconds]); return plan;}, confirm:async ()=>{calls.push('confirmed');return {text:'done'};}}
    });
    const {$, type} = await mount(service);
    $('AI').click(); $('Gaps').click(); await settle();
    type('Explain a match cut'); $('Send').click(); await settle();
    type('حط ماركر هنا'); $('Send').click(); await settle();
    assert.equal($('Plan').hidden,false); $('Cancel').click();
    assert.deepEqual(calls,['get_timeline_summary','get_timeline_gaps','Explain a match cut',['add_marker','here']]);
});

test('Arabic and English search reports result count and labels tools for assistive technology',async()=>{
 const {$,type}=await mount({search:()=>[{name:'add_marker',ar:'إضافة علامة'}]});
 $('Tools').click(); $('Query').value='علامة';$('Query').dispatchEvent(new Event('input'));
 assert.match($('ResultCount').textContent,/1/);assert.match($('Results').getAttribute('aria-label'),/الأدوات/);
 $('Lang').click();assert.match($('ResultCount').textContent,/1/);assert.equal($('').lang,'en');
});

test('studio chat uses outcome-led copy while both languages dispatch the original local intents',async()=>{
 const sent=[];const {$}=await mount({ask:async(q,opts)=>{sent.push([q,opts.ai]);return {kind:'info',text:'ready'}}});
 assert.match($('Heading').textContent,/لقطة/);assert.match($('Intro').textContent,/التايم لاين/);
 for(const lang of ['ar','en']){
  for(const k of ['Summary','Gaps','Copy']){assert.ok($(k+'Hint').textContent.length>8);$(k).click();await settle()}
  $('Lang').click();
 }
 assert.deepEqual(sent,[['لخّص السيكونس',false],['اعرض الفجوات',false],['أنشئ نسخة عمل',false],['Summarize sequence',false],['Find gaps',false],['Create working copy',false]]);
});
