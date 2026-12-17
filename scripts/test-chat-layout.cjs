const test = require('node:test');
const assert = require('node:assert/strict');
const {mount, settle} = require('./test-chat-ui.cjs');

const tools = Array.from({length:41}, (_, i) => ({
    name:'tool_' + i, description:'Inspect clip ' + i, ar:'فحص المقطع ' + i,
    stageLabelAr:'المراجعة', stageLabelEn:'Review', engine:'studio', mode:i === 40 ? 'review' : 'read'
}));
function list(query, page) {
    const rows = tools.filter(t => t.name.includes(query));
    return {items:rows.slice(page * 20, page * 20 + 20), total:rows.length, page, pages:Math.ceil(rows.length / 20)};
}

test('The entire catalog is reachable, announcing the total and the active page, without selecting anything by default', async () => {
    const selected = [];
    const {$} = await mount({list, tool:async (name, lang) => {selected.push([name,lang]);return {kind:'info', text:'details'};}});
    $('Tools').click();
    assert.match($('ResultCount').textContent,/41/);
    assert.equal($('Results').children.length,20);
    const first = $('Results').children[0].textContent;
    for (const phrase of ['tool_0','فحص المقطع','المراجعة','studio','قراءة']) assert.ok(first.toLowerCase().includes(phrase),first);
    assert.ok($('Prev').disabled && !$('Next').disabled);
    $('Next').click(); $('Lang').click();
    assert.match($('Results').textContent,/Inspect clip 20/);
    $('Next').click();
    assert.ok($('Next').disabled && !$('Prev').disabled);
    assert.match($('Page').textContent,/3.*3/);
    assert.match($('Results').textContent,/confirm|review/i);
    assert.deepEqual(selected,[]);
    $('Results').children[0].click(); await settle();
    assert.deepEqual(selected,[['tool_40','en']]);
});

test('A new filter resets pagination; empty search results cannot dispatch an old tool', async () => {
    let calls = 0;
    const {$} = await mount({list, tool:async () => {calls++; return {kind:'info'};}});
    $('Tools').click();
    assert.match($('ResultCount').textContent,/41/);
    $('Next').click(); $('Prev').click(); $('Next').click();
    $('Query').value = 'tool_1'; $('Query').fire('input');
    assert.match($('ResultCount').textContent,/11/);
    assert.equal($('Results').children.length,11); assert.equal($('Pager').hidden,true);
    $('Query').value = 'none'; $('Query').fire('input');
    assert.match($('ResultCount').textContent,/0/); assert.match($('Results').textContent,/لا توجد/);
    $('Query').fire('keydown',{key:'Enter'}); await settle(); assert.equal(calls,0);
});

const models = () => [{id:'panel',label:'Panel default'},{id:'m2',label:'Second model'}];
test('AI choice is opt-in; selection survives reopen, consent does not, and the prior context is cleared', async () => {
    const sent = [], storage = new Map(); let resets = 0;
    const localStorage = {setItem:(k,v) => storage.set(k,v), getItem:k => storage.get(k)};
    const {$,type} = await mount({models,resetConversation(){resets++;}, ask:async (_,opts) => {
        sent.push([opts.ai,opts.model]);return {kind:'info',text:'reply'};
    }}, {localStorage});
    $('Lang').click(); $('AI').click();
    assert.match($('Privacy').textContent,/recent/i); assert.match($('Privacy').textContent,/anonym/i);
    assert.match($('Privacy').textContent,/confirm/i); assert.match($('Privacy').textContent,/may charge/i);
    assert.equal($('ModelRow').hidden,false); assert.equal($('Model').value,'panel');
    assert.match($('Model').textContent,/Second model/);
    $('Model').value = 'm2'; $('Model').fire('change'); assert.equal(resets,1);
    type('text'); $('Send').click(); await settle();
    $('AI').click(); assert.equal(resets,2); assert.equal($('ModelRow').hidden,true);
    type('offline'); $('Send').click(); await settle();
    assert.deepEqual(sent,[[true,'m2'],[false,undefined]]);
    $('Reset').click(); await settle(); assert.equal(resets,3);
    $('Close').click(); assert.equal(resets,4);
    const reopened = await mount({models},{localStorage});
    assert.equal(reopened.$('ModelRow').hidden,true);
    reopened.$('AI').click(); assert.equal(reopened.$('Model').value,'m2');
});

test('An invalid local preference never selects an unavailable model, and cannot break the composer', async () => {
    const sent = [];
    const {$,type} = await mount({models:()=>[{id:'active',label:'Available'}],ask:async (_,o)=>{sent.push(o.model);return {text:'OK'};}},
        {localStorage:{getItem:()=> 'obsolete', setItem(){throw Error('unavailable');}}});
    $('AI').click(); type('test'); $('Send').click(); await settle();
    assert.deepEqual(sent,['active']);
});

test('Responses distinguish both speakers and show actual outcomes, never treating suggestions or errors as completed edits', async () => {
    const {$,type} = await mount({ask:async kind => ({kind,text:'السطر الأول\n<img> literal'})});
    for (const [kind, label] of [['plan','اقتراح'],['result','نتيجة'],['error','تعذّر'],['info','معلومة']]) {
        type(kind); $('Send').click(); await settle();
        const [user,reply] = $('Log').children.slice(-2);
        assert.match(user.textContent,/أنت/); assert.match(reply.textContent,/Chat Pro/);
        assert.ok(reply.textContent.includes(label),reply.textContent);
        assert.equal(reply.getAttribute('data-outcome'),kind);
        assert.match(reply.textContent,/<img> literal/);
        assert.equal(reply.children.filter(n=>n.tagName==='P' && n.dir==='auto').length,2);
        assert.equal($('Plan').hidden,true);
    }
});

test('Long responses open at their beginning, not at the last few lines', async () => {
    let finish;
    const {$,type,document} = await mount({ask:()=>new Promise(resolve=>{finish=resolve;})});
    const createElement = document.createElement;
    document.createElement = tag => Object.assign(createElement(tag), {offsetTop:$('Thread').scrollHeight});
    $('Thread').scrollHeight = 450; $('Thread').clientHeight = 250;
    type('review'); $('Send').click(); await settle();
    const append = $('Log').appendChild.bind($('Log'));
    $('Log').appendChild = node => { $('Thread').scrollHeight = 1600; return append(node); };
    finish({kind:'info', text:'Start\n' + 'Long response\n'.repeat(60)}); await settle();
    const top = $('Thread').scrollTop;
    assert.ok(top <= 450 && top > 300, 'first lines of the response are not in view');
});

test('Older services still identify the active provider while using the panel model', async () => {
    const sent = [];
    const {$,type} = await mount({provider:()=> 'Active provider', ask:async (_,opts)=>{sent.push(opts.model);return {kind:'info',text:'advice'};}});
    $('AI').click(); assert.match($('Model').textContent,/Active provider/);
    type('ask'); $('Send').click(); await settle();
    assert.deepEqual(sent,['panel']);
});

test('A labelled destination opens only on click, preferring the specific studio mode to its containing tab', async () => {
    const routed = [];
    const {$,type,window} = await mount({ask:async () => ({kind:'info',text:'Details',tab:'settings',tabLabel:'Open editor',modeId:'review'})});
    window.AnyheroesStudio = {openMode:id=>routed.push([id,$('').open])};
    window.switchTab = id => routed.push([id,$('').open]);
    type('navigate'); $('Send').click(); await settle();
    const button = $('Log').children.at(-1).children.at(-1);
    assert.equal(button.textContent,'Open editor'); assert.deepEqual(routed,[]);
    button.click(); assert.deepEqual(routed,[['review',false]]);
});

test('A follow-up plan requires fresh confirmation and keeps suggested tools locked until reviewed', async () => {
    const applied = [], selected = [];
    const {$,type} = await mount({
        ask:async()=>({kind:'plan',text:'Review first',spec:{id:'first',tool:'one',title:'Step 1'}}),
        confirm:async id=>{
            applied.push(id);
            return id === 'first' ? {kind:'result',text:'Review next',spec:{id:'next',tool:'two',title:'Step 2'},tools:['inspect']} : {kind:'result',text:'Reviewed'};
        },
        tool:async name=>{selected.push(name);return {kind:'info',text:'Details'};}
    });
    type('review'); $('Send').click(); await settle();
    $('Confirm').click(); await settle();
    assert.deepEqual(applied,['first']); assert.equal($('Action').textContent,'Step 2');
    assert.equal($('Plan').hidden,false);
    const row = $('Log').children.at(-1);
    assert.equal(row.getAttribute('data-outcome'),'plan');
    const suggestion = row.children.at(-1);
    assert.equal(suggestion.disabled,true); suggestion.click(); await settle(); assert.deepEqual(selected,[]);
    $('Confirm').click(); await settle();
    assert.deepEqual(applied,['first','next']); assert.equal($('Plan').hidden,true);
    assert.equal(suggestion.disabled,false); suggestion.click(); await settle(); assert.deepEqual(selected,['inspect']);
});

test('The local composer explains how to choose a fal model without enabling AI', async () => {
    const {$} = await mount({models});
    assert.match($('AI').title,/fal\.ai/i);
    assert.equal($('AI').getAttribute('aria-pressed'),'false');
    assert.equal($('AIHint').hidden,false); assert.match($('AIHint').textContent,/نموذج/);
    $('Lang').click(); assert.match($('AIHint').textContent,/model/i);
    $('AI').click(); assert.equal($('AIHint').hidden,true);
    $('AI').click(); assert.equal($('AIHint').hidden,false);
});

test('Chat starts in the document language and follows the panel without echo or lost AI selection', async () => {
    const requests = [], events = [];
    const {$,document,type} = await mount({models,list,ask:async (_,o)=>{
        requests.push([o.lang,o.ai,o.model]); return {kind:'info',text:'OK'};
    }},{},'en');
    assert.equal($('').dir,'ltr'); assert.equal($('Send').getAttribute('aria-label'),'Send');
    assert.match($('Kicker').textContent,/editor|timeline|studio/i);
    document.addEventListener('anyheroes:language', e=>events.push(e.detail.lang));
    const signal = lang=>document.dispatchEvent(new CustomEvent('anyheroes:language',{detail:{lang}}));
    $('AI').click(); $('Model').value='m2'; $('Model').fire('change'); type('keep this draft');
    $('Tools').click(); $('Next').click(); signal('ar');
    assert.equal($('').dir,'rtl'); assert.match($('Kicker').textContent,/[\u0600-\u06ff]/);
    assert.match($('Results').textContent,/فحص المقطع 20/); assert.match($('Next').title,/التالية/);
    assert.deepEqual(events,['ar']); $('Back').click();
    assert.equal($('Input').value,'keep this draft'); assert.equal($('Model').value,'m2');
    assert.equal($('AI').getAttribute('aria-pressed'),'true'); assert.match($('Privacy').textContent,/رسوم/);
    $('Send').click(); await settle(); assert.deepEqual(requests,[['ar',true,'m2']]);
    $('Lang').click(); assert.deepEqual(events,['ar','en']); assert.equal($('').lang,'en');
    assert.match($('Log').textContent,/You/); assert.match($('Log').textContent,/Info/);
    signal('de'); assert.equal($('').lang,'en');
    $('Close').click(); signal('ar'); $('Btn').click(); await settle(); assert.equal($('').lang,'ar');
    assert.deepEqual(events,['ar','en','de','ar']);
});

test('An active AI request drives the hero thinking cue until a real status update, without restarting it on language changes', async()=>{
    let finish, progress, count = 0;
    const {$,document,type} = await mount({models,ask:(_,o)=>new Promise(resolve=>{
        count++; finish=resolve; progress=o.onProgress;
    })},{},'en');
    $('AI').click(); type('draft'); $('Send').click(); await settle();
    assert.match($('Progress').textContent,/thinking/i); assert.equal($('Log').getAttribute('aria-busy'),'true');
    document.dispatchEvent(new CustomEvent('anyheroes:language',{detail:{lang:'ar'}}));
    assert.match($('Progress').textContent,/تفكير/); assert.equal(count,1);
    progress('Studio status'); $('Lang').click(); assert.equal($('Progress').textContent,'Studio status');
    finish({kind:'info',text:'Answer'}); await settle();
    assert.equal($('Progress').hidden,true); assert.equal($('Log').getAttribute('aria-busy'),'false');
});

test('A long tool description, badges and stage occupy separate rows in both languages', async()=>{
    const tool = {name:'inspect_' + 'long_identifier_'.repeat(8),ar:'افحص المقطع '.repeat(24),
        description:'Review the timeline metadata. '.repeat(24),stageLabelAr:'المراجعة الأخيرة',stageLabelEn:'Final review',engine:'core',mode:'guide'};
    const {$} = await mount({list:()=>({items:[tool],total:1,page:0,pages:1})});
    $('Tools').click();
    for (const [description,stage] of [[tool.ar,tool.stageLabelAr],[tool.description,tool.stageLabelEn]]) {
        const card = $('Results').children[0];
        assert.deepEqual(card.children.map(n=>n.className),['ahc-tool-name','ahc-tool-description','ahc-tool-meta','ahc-stage']);
        assert.equal(card.children[0].textContent,tool.name);
        assert.equal(card.children[1].textContent,description);
        assert.equal(card.children[2].children.length,2);
        assert.equal(card.children[3].textContent,stage);
        $('Lang').click();
    }
});

test('Catalog CSS keeps intrinsic rows at 320/420/760px and confines the two-line description', ()=>{
    const css = require('node:fs').readFileSync(require('node:path').join(__dirname,'../plugin-src/css/anyheroes-chat-pro.css'),'utf8');
    const declarations = selector=>{
        const start = css.indexOf(selector + ' {');
        assert.notEqual(start,-1,selector);
        return Object.fromEntries(css.slice(css.indexOf('{',start)+1,css.indexOf('}',start)).split(';').filter(s=>s.includes(':')).map(s=>s.split(':').map(t=>t.trim().replace(/\s*!important$/,''))));
    };
    const grid = declarations('\n#ahpChatResults');
    const card = declarations('#ahpChatResults > button.ahc-link');
    const description = declarations('#ahpChatResults .ahc-tool-description');
    assert.equal(grid['grid-auto-rows'],'max-content');
    assert.equal(grid.gap,'8px'); assert.equal(card.gap,'8px');
    assert.equal(card.height,'auto'); assert.equal(card['max-height'],'none'); assert.equal(card.overflow,'hidden');
    assert.equal(description['-webkit-line-clamp'],'2'); assert.equal(description.overflow,'hidden');
    assert.equal(grid['grid-template-columns'],'minmax(0,1fr)');
    const breakpoint = css.match(/@media\s*\(min-width:\s*(\d+)px\)\s*\{\s*#ahpChatResults\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,1fr\)\)/);
    assert.ok(breakpoint,'provide two equal, shrinkable columns at larger panel widths');
    assert.deepEqual([320,420,519,520,760].map(width=>width>=Number(breakpoint[1])?2:1),[1,1,1,2,2]);
});

test('The native selector displays the selected model brand and resolves Panel via the current provider',async()=>{
    const {models} = require('../plugin-src/bridge/chat-director.cjs');
    let provider = 'Vertex AI';
    let engine = 'claude_code';
    const sent = [];
    const {$,window,type} = await mount({models,provider:()=>provider,ask:async (_,opts)=>{
        sent.push(opts.model); return {kind:'info',text:'ok'};
    }},{AnyheroesBrandIcons:true,_getActiveAnyheroesproProcessingEngine:()=>engine});
    const check = brand => {
        const [svg] = $('ModelIcon').children;
        assert.equal(svg && svg.tagName,'SVG',brand);
        assert.equal(svg.getAttribute('width'),'16');
        assert.equal(svg.children[0].getAttribute('d'),window.AnyheroesBrandIcons.get(brand).path);
    };
    $('AI').click();
    assert.ok($('ModelIcon') && !$('ModelIcon').hidden,'render the initial brand');
    check('openai');
    for (const [id,brand] of [['openai/gpt-6.3-astra','openai'],['openai/gpt-4.1','openai'],['openai/gpt-4.1-mini','openai'],
        ['google/gemini-2.5-flash','gemini'],['google/gemini-2.5-pro','gemini'],['panel','googlecloud']]) {
        $('Model').value = id; $('Model').fire('change');
        check(brand);
    }
    provider = 'fal.ai'; $('AI').click(); $('AI').click(); check('fal');
    provider = 'Claude'; $('Lang').click(); check('claude');
    provider = 'Local'; $('Lang').click(); check('claude');
    engine = 'vertex'; $('Lang').click(); check('googlecloud');
    engine = 'fal'; $('Lang').click(); check('fal');
    engine = 'other'; $('Lang').click(); assert.equal($('ModelIcon').hidden,true);
    assert.equal($('Model').value,'panel');
    type('ask'); $('Send').click(); await settle(); assert.deepEqual(sent,['panel']);
});

test('The local fal.ai hint has a decorative provider logo without changing the text or enabling AI', async()=>{
    const {$,window} = await mount({}, {AnyheroesBrandIcons:true});
    for (const lang of ['ar','en']) {
        assert.equal($('').lang,lang);
        const logo = $('AIHint').children.find(child=>child.tagName==='SVG');
        assert.ok(logo,'show fal.ai logo');
        assert.equal(logo.children[0].getAttribute('d'),window.AnyheroesBrandIcons.get('fal').path);
        assert.equal(logo.getAttribute('aria-hidden'),'true');
        assert.equal($('AIHint').textContent,$('AI').title);
        assert.equal($('AI').getAttribute('aria-pressed'),'false');
        $('Lang').click();
    }
});

function all(node, tag) {
    return node.children.flatMap(child => [child, ...all(child, tag)]).filter(child => child.tagName === tag);
}
function memoryChats() {
    const entries = [
        {id:'a', title:'Older', updatedAt:10, messages:[]},
        {id:'b', title:'Recent', updatedAt:20, messages:[
            {role:'user',content:'**original**'},
            {role:'assistant',content:'**Summary**\n- first\n- `second`',toolEvents:[{toolId:'timeline.summary',status:'Verified Edit',ok:true}]},
            {role:'assistant',content:'Prior request',ticket:{id:'spent',toolId:'delete_sequence'}}
        ]}
    ];
    return {entries, list:async()=>entries.slice(), load:async id=>entries.find(row=>row.id===id),
        create:async()=>{const row = {id:'new',title:'Fresh',messages:[],updatedAt:30}; entries.push(row); return row;},
        rename:async(id,title)=>{entries.find(row=>row.id===id).title=title;},
        remove:async id=>{entries.splice(entries.findIndex(row=>row.id===id),1);}};
}

test('Resume sorts stored sessions, restores only visible history, never revives approval, and uses chat IDs on later turns',async()=>{
    const chats=memoryChats(), sent=[];
    const {$,type}=await mount({chats,models,ask:async (_,o)=>{sent.push([o.chatId,o.ai]);return {chatId:o.chatId,reply:'**Reply**'};}},{},'en');
    assert.ok($('Sessions') && !$('Sessions').hidden,'history available');
    $('Sessions').click(); await settle();
    const rows=$('SessionList').children;
    assert.equal(rows.length,2); assert.match(rows[0].textContent,/Recent/);
    all(rows[0],'BUTTON')[0].click(); await settle();
    assert.equal($('Drawer').hidden,true); assert.equal($('Plan').hidden,true);
    assert.equal($('Log').children.length,3); assert.match($('Log').textContent,/\*\*original\*\*/);
    assert.match($('Log').textContent,/timeline.summary/); assert.equal(all($('Log'),'LI').length,2);
    assert.equal($('AI').getAttribute('aria-pressed'),'false');
    $('AI').click(); type('continue'); $('Send').click(); await settle();
    $('Sessions').click(); await settle(); $('NewChat').click(); await settle();
    assert.equal($('Log').children.length,0); assert.equal($('Studio').hidden,false);
    type('new'); $('Send').click(); await settle(); assert.deepEqual(sent,[['b',true],['new',false]]);
});

test('History rename uses plain text and deletion requires a second explicit action for the chosen ID',async()=>{
    const chats=memoryChats(), {$}=await mount({chats},{},'en');
    assert.ok($('Sessions'),'history control'); $('Sessions').click(); await settle();
    const buttons=()=>all($('SessionList').children[0],'BUTTON');
    buttons()[1].click(); $('SessionName').value='  <b>My cut</b> '; $('SessionApply').click(); await settle();
    assert.equal(chats.entries[1].title,'<b>My cut</b>'); assert.match($('SessionList').textContent,/<b>My cut<\/b>/);
    buttons()[2].click(); assert.equal(chats.entries.length,2); assert.match($('SessionPrompt').textContent,/My cut/);
    $('SessionDismiss').click(); assert.equal(chats.entries.length,2);
    buttons()[2].click(); $('SessionApply').click(); $('SessionApply').click(); await settle();
    assert.deepEqual(chats.entries.map(c=>c.id),['a']);
});

test('A late session load cannot replace the draft after leaving history', async()=>{
    let resolve; const chats=memoryChats(); chats.load=()=>new Promise(r=>{resolve=r;});
    const {$,type}=await mount({chats}); type('current');
    assert.ok($('Sessions'),'history control'); $('Sessions').click(); await settle();
    all($('SessionList'),'BUTTON')[0].click(); $('Back').click(); resolve(chats.entries[1]); await settle();
    assert.equal($('Input').value,'current'); assert.equal($('Log').children.length,0);
});

test('Agent markdown is safe and semantic; event status is independent of text claims',async()=>{
    const {$,type}=await mount({models,ask:async()=>({reply:'**Title** <img src=x>\n1. `test`\n2. Next\n```js\n<b>Hello</b>\n```',
        status:'Needs Review',toolEvents:[{toolId:'inspect',status:'Failed / Unsupported',errorCode:'UNSUPPORTED'}]})},{},'en');
    $('AI').click(); type('read'); $('Send').click(); await settle();
    const row=$('Log').children.at(-1);
    assert.match(row.textContent,/Title <img src=x>/); assert.equal(all(row,'IMG').length,0);
    assert.ok(all(row,'STRONG').some(n=>n.textContent==='Title')); assert.equal(all(row,'OL').length,1);
    assert.equal(all(row,'LI').length,2); assert.equal(all(row,'CODE').length,2); assert.match(row.textContent,/<b>Hello<\/b>/);
    assert.match(row.textContent,/Needs Review/); assert.match(row.textContent,/UNSUPPORTED/);
    assert.notEqual(row.getAttribute('data-outcome'),'result'); assert.equal($('Plan').hidden,true);
});

test('Live tool phases and chips update while pending; late callbacks after Stop cannot change history or re-enable confirmation',async()=>{
    let options, release, stops=0;
    const {$,type}=await mount({models,cancel(){stops++;},ask:(_,o)=>new Promise(r=>{options=o;release=r;})},{},'en');
    $('AI').click(); type('act'); $('Send').click(); await settle();
    assert.equal(typeof options.onActivity,'function'); assert.equal(typeof options.onEvent,'function');
    options.onActivity({phase:'timeline'}); options.onActivity({phase:'tool',toolId:'timeline.summary'});
    options.onEvent({toolId:'timeline.summary',status:'Verified Edit',ok:true,result:'3 clips'});
    assert.equal($('Activity').hidden,false); assert.match($('Activity').textContent,/timeline/i);
    assert.match($('Activity').textContent,/Verified Edit/);
    $('Stop').click(); assert.equal(stops,1); assert.equal($('Activity').hidden,true);
    options.onEvent({toolId:'stale',status:'Verified Edit'}); release({reply:'expired',ticket:{id:'old'}}); await settle();
    assert.doesNotMatch($('Log').textContent,/expired|stale/); assert.equal($('Plan').hidden,true);
});

test('Ticket preview is single-use, keyed to its exact ID, and only verified results produce completion',async()=>{
    const sent=[], approved=[];
    const {$,type}=await mount({models,ask:async (_,opts)=>{
        sent.push(opts.chatId);
        return sent.length===1 ? {chatId:'created',status:'Proposed Plan',ticket:{id:'t1',toolId:'delete_sequence',detail:'Cut B'},reply:'Please review'} : {reply:'No edit',status:'Proposed Plan'};
    },confirm:async id=>{approved.push(id);return {status:'Verified Edit',reply:'Confirmed',toolEvents:[{toolId:'delete_sequence',status:'Verified Edit',result:'Cut B'}]};}},{},'en');
    $('AI').click(); type('request'); $('Send').click(); await settle();
    assert.equal($('Plan').hidden,false); assert.match($('ToolName').textContent,/delete_sequence/);
    assert.match($('Detail').textContent,/Cut B/); assert.equal(approved.length,0);
    $('Confirm').click(); $('Confirm').click(); await settle();
    assert.deepEqual(approved,['t1']); assert.equal($('Plan').hidden,true);
    assert.equal($('Log').children.at(-1).getAttribute('data-outcome'),'result');
    type('again'); $('Send').click(); await settle(); assert.equal(sent[1],'created'); assert.equal($('Plan').hidden,true);
});

test('Advanced access is opt-in and persisted, never forces AI on, and callbacks do not leak across consecutive turns', async()=>{
    const storage=new Map(), localStorage={getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)};
    const requests=[];
    const service={models,ask:async(_,opts)=>{
        requests.push(opts);
        const receipt={toolId:'some_tool',status:'Applied Edit',ok:true,result:{summary:'Gain changed'}};
        if (opts.onEvent) opts.onEvent(receipt);
        return {reply:'Checked',toolEvents:[receipt],status:'Applied Edit'};
    }};
    const {$,type}=await mount(service,{localStorage},'en');
    assert.ok($('Advanced'),'show an opt-in control'); assert.equal($('Advanced').getAttribute('aria-pressed'),'false');
    $('AI').click(); type('first'); $('Send').click(); await settle();
    assert.equal(requests[0].advanced,false); assert.equal(($('Log').textContent.match(/some_tool/g)||[]).length,1);
    assert.match($('Log').textContent,/Gain changed/); assert.notEqual($('Log').children.at(-1).getAttribute('data-outcome'),'result');
    $('Advanced').click(); type('second'); $('Send').click(); await settle(); assert.equal(requests[1].advanced,true);
    const next=await mount(service,{localStorage},'en'); assert.equal(next.$('AI').getAttribute('aria-pressed'),'false');
    assert.equal(next.$('Advanced').getAttribute('aria-pressed'),'true');
});

test('First send creates one chat before routing; cancelling during session creation prevents dispatch',async()=>{
    const calls=[], chats=memoryChats(); let release;
    chats.create=()=>new Promise(r=>{release=r;});
    const {$,type}=await mount({chats,models,ask:async (_,o)=>{calls.push(o.chatId);return {reply:'answer'};}});
    $('AI').click(); type('ask'); $('Send').click(); await settle();
    assert.deepEqual(calls,[]); $('Stop').click(); release({id:'aborted'}); await settle(); assert.deepEqual(calls,[]);
    type('ask'); $('Send').click(); await settle(); release({id:'first'}); await settle();
    type('continue'); $('Send').click(); await settle(); assert.deepEqual(calls,['first','first']);
});

test('Failed agent responses never enable an embedded ticket or report success',async()=>{
    const {$,type}=await mount({models,ask:async()=>({reply:'Not permitted',status:'Failed / Unsupported',ticket:{id:'no',toolId:'delete_track'}})},{},'en');
    $('AI').click(); type('request'); $('Send').click(); await settle();
    assert.equal($('Plan').hidden,true);
    assert.equal($('Log').children.at(-1).getAttribute('data-outcome'),'error');
});

test('An interrupted agent keeps receipts already received and ignores late callbacks during a later turn',async()=>{
    const pending=[];
    const {$,type}=await mount({models,ask:(_,opts)=>new Promise(resolve=>pending.push({opts,resolve}))},{},'en');
    $('AI').click(); type('one'); $('Send').click(); await settle();
    pending[0].opts.onEvent({toolId:'applied_tool',ok:true,status:'Applied Edit'});
    $('Stop').click(); assert.match($('Log').textContent,/applied_tool/);
    type('two'); $('Send').click(); await settle();
    pending[0].opts.onActivity({phase:'model',text:'obsolete'}); pending[0].resolve({reply:'obsolete'});
    await settle(); assert.doesNotMatch($('Progress').textContent,/obsolete/);
    pending[1].resolve({reply:'current'}); await settle();
    assert.match($('Log').textContent,/current/); assert.doesNotMatch($('Log').textContent,/obsolete/);
});

test('Failed history refresh cannot leave stale delete controls exposed or leak an error path',async()=>{
    const chats=memoryChats(), {$}=await mount({chats},{},'en');
    $('Sessions').click(); await settle(); $('Back').click();
    chats.list=async()=>{throw Error('sensitive storage path');};
    $('Sessions').click(); await settle(); assert.match($('HistoryStatus').textContent,/Could not/);
    assert.doesNotMatch($('HistoryStatus').textContent,/sensitive/); assert.equal($('SessionList').children.length,0);
});

test('Local previews retain their own approval when the service also provides reply',async()=>{
    const {$,type}=await mount({ask:async()=>({kind:'plan',text:'Preview',reply:'Preview',spec:{id:'preview',title:'Review',tool:'add_marker'}})});
    type('local preview'); $('Send').click(); await settle();
    assert.equal($('Plan').hidden,false); assert.equal($('ToolName').textContent,'add_marker');
});

test('V2 reply metadata cannot turn a legacy spec into an actionable ticket',async()=>{
    const {$,type}=await mount({models,ask:async()=>({status:'Proposed Plan',reply:'Review',spec:{id:'legacy',tool:'delete_sequence'}})});
    $('AI').click(); type('proposal'); $('Send').click(); await settle();
    assert.equal($('Plan').hidden,true); assert.equal($('Confirm').disabled,true);
});

test('Active chat deletion clears the transcript and does not reuse the removed session ID',async()=>{
    const chats=memoryChats(), sent=[];
    const {$,type}=await mount({chats,ask:async(_,o)=>{sent.push(o.chatId);return {reply:'answer'};}});
    $('Sessions').click(); await settle(); all($('SessionList'),'BUTTON')[0].click(); await settle();
    assert.match($('Log').textContent,/Prior request/);
    $('Sessions').click(); await settle(); all($('SessionList'),'BUTTON')[2].click(); $('SessionApply').click(); await settle();
    $('Back').click(); assert.equal($('Log').children.length,0); assert.equal($('Studio').hidden,false);
    type('again'); $('Send').click(); await settle(); assert.deepEqual(sent,['new']);
});

test('Missing history service hides session controls; local requests never receive Advanced access',async()=>{
    const sent=[];
    const {$,type}=await mount({ask:async(_,opts)=>{sent.push([opts.ai,opts.advanced]);return {text:'local'};}},
        {localStorage:{getItem:k=>k==='anyheroes.chat.advanced'?'true':null}});
    assert.equal($('Sessions').hidden,true); assert.equal($('AgentSettings').hidden,true);
    type('local'); $('Send').click(); await settle(); assert.deepEqual(sent,[[false,false]]);
});

test('Object receipts show short metrics or verification, not raw payloads or private fields',async()=>{
    const {$,type}=await mount({ask:async()=>({reply:'Read',status:'Needs Review',toolEvents:[
        {toolId:'timeline.summary',status:'Needs Review',ok:true,result:{clips:42,secret:'internal'}},
        {toolId:'marker',status:'Verified Edit',ok:true,result:{},verification:'Re-read marker'}
    ]})},{},'en');
    type('summary'); $('Send').click(); await settle();
    assert.match($('Log').textContent,/42/); assert.match($('Log').textContent,/Re-read marker/);
    assert.doesNotMatch($('Log').textContent,/internal|\[object Object\]/);
});

test('A reply that could not be stored stays visible with an explicit storage warning',async()=>{
    const {$,type}=await mount({ask:async()=>({reply:'Answer still visible',storageError:true,status:'Needs Review'})},{},'en');
    type('question'); $('Send').click(); await settle();
    assert.match($('Log').textContent,/Answer still visible/); assert.match($('Log').textContent,/not saved|could not save/i);
    $('Lang').click(); assert.match($('Log').textContent,/حفظ/);
});
