'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const view=require('../plugin-src/bridge/view.cjs'), map=require('../plugin-src/bridge/montage-map.json');
const verified=require('../plugin-src/bridge/verified.json'), history=require('./tool-history.json');
const raw=require('../plugin-src/bridge/catalog.json').tools.concat(view.extraTools());
const all=view.decorate(raw,verified,map);

test('prior list membership and individual outcomes filter independently from gate and proof',()=>{
  const select=(h,status='',stage='')=>view.search(all,'','',status,stage,h);
  assert.equal(select('listed').length,426);
  assert.equal(select('unlisted').length,38);
  assert.equal(select('no-record').length,6);
  assert.equal(select('failed').length,28);
  assert.deepEqual(select('partial-failed','retest','s3_cutting').map(t=>t.name),['unnest_sequence']);
  assert.ok(select('failed','blocked').some(t=>t.name==='add_text_overlay'));
  assert.equal(select('conflict','verified').length,3,'old conflict, later read receipts');
  for(const key of new Set(Object.values(history).map(x=>x.history))){
    const names=Object.keys(history).filter(n=>history[n].history===key);
    assert.deepEqual(select(key).map(t=>t.name).sort(),names.sort(),key);
  }
});

test('history and proof searches use both languages and never manufacture receipts',()=>{
  for(const [q,n] of [['محاكاة','predict_timeline_edit'],['simulation','inspect_film_editorial_workflow'],['معاينة فقط','ripple_delete'],['مسح سابق','find_items_by_media_path'],['فشل سابق','move_clip'],['other engine','find_project_item_by_name'],[verified.receipts.ping.receiptHash.slice(0,12),'ping']]){
    assert.ok(view.search(all,q).some(t=>t.name===n),q);
  }
  const plain=view.decorate(raw,{},map);
  assert.equal(view.search(plain,verified.receipts.ping.receiptHash.slice(0,12)).length,0);
  assert.equal(view.search(plain,'','','verified').length,0);
});

// Mount the real Bridge controller with the template IDs, without CEP, transport or timers.
function mount(initialLanguage='ar'){
  const root=path.join(__dirname,'../plugin-src'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
  class Element extends EventTarget {
    constructor(){super();this.dataset={};this.attrs={};this.value='';this.textContent='';}
    setAttribute(k,v){this.attrs[k]=String(v);}
    set textContent(value){this.children=[];this.text=String(value);}
    get textContent(){return this.text+this.children.map(c=>c.textContent).join(' ');}
    appendChild(child){this.children.push(child);return child;}
    showModal(){this.open=true;}
    focus(){document.activeElement=this;}
  }
  const template=read('index.template.html');
  const ids=Object.fromEntries([...template.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const tabs=[...template.matchAll(/data-page="([^"]+)"/g)].map(m=>{const tab=new Element();tab.dataset.page=m[1];return tab;});
  ids.ahpBridge.querySelectorAll=q=>q==='[data-page]'?tabs:[];
  ids.ahpBridge.querySelector=()=>new Element();
  const document=Object.assign(new EventTarget(),{documentElement:{lang:initialLanguage},getElementById:id=>ids[id],createElement:()=>new Element()});
  const window=new EventTarget();
  vm.runInNewContext(read('js/bridge-center.js'),{window,document,CustomEvent,setInterval(){},CSInterface:class {getSystemPath(){return root;}},
    require(id){if(id==='path'||/\.(json|cjs)$/.test(id)&&['view.cjs','catalog.json','verified.json','montage-map.json'].includes(path.basename(id)))return require(id);throw Error('Offline');}});
  const tab=name=>tabs.find(t=>t.dataset.page===name).onclick();
  ids.ahpBridgeBtn.onclick();tab('tools');
  function query(value){ids.brQuery.value=value;ids.brQuery.oninput();return ids.brResults.children[0];}
  return {ids,query,document,window,tab};
}

test('Connect retains the last recovery refusal, without acknowledging it or exposing raw host data',()=>{
  const {ids,document,window,tab}=mount('en');
  const emit=detail=>document.dispatchEvent(new CustomEvent('anyheroes:recovery',{detail}));
  emit({reason:'HOST_RECOVERY_REQUIRED',message:'private source path'});tab('home');
  const banner=ids.brRecovery;
  assert.ok(banner&&!banner.hidden&&/unfinished operation/i.test(banner.textContent));
  assert.match(banner.textContent,/sequence/i);
  assert.doesNotMatch(banner.textContent,/private source path/);
  ids.brLang.onclick();assert.match(banner.textContent,/السيكوانس/);
  emit({reason:'CHAT_REFUSED'});assert.equal(banner.hidden,false);
  emit({recoveryRequired:false});assert.equal(banner.hidden,true);
  window.dispatchEvent(new CustomEvent('anyheroes:recovery',{detail:{reason:'CHAT_RECOVERY'}}));assert.equal(banner.hidden,false);
  assert.equal(banner.children.length,0,'advisory text only');
});

test('Bridge shows the actual outcome, the gate, and the receipt without claiming a live edit',()=>{
  const {ids,query}=mount();
  assert.match(ids.brInfo.textContent,/تم اختبارها.*426/);
  assert.match(ids.brInfo.textContent,/خارج القائمة السابقة: 38/);
  assert.match(ids.brInfo.textContent,/تحتاج إعادة اختبار: 12/);
  assert.match(ids.brInfo.textContent,/27/);
  assert.match(ids.brInfo.textContent,/\b7\b/);
  assert.match(query('move_clip').children[0].textContent,/فشل سابق/);
  assert.match(query('trim_clip').children[0].textContent,/تم اختبارها/);
  assert.match(query('predict_timeline_edit').children[0].textContent,/محاكاة/);
  assert.match(query('replace_clip_media').children[0].textContent,/غير متاح/);
  assert.match(query('relink_media').children[0].textContent,/محمية/);
  assert.match(query('sync_clips_by_audio').children[0].textContent,/فحص محلي/);
  ids.brLang.onclick();
  const read=query('get_clip_adjustment_layer');
  assert.match(read.children[0].textContent,/Verified read/);
  assert.match(read.children[0].textContent,/conflict/i,'previous result remains visible beside the verified read');
  assert.ok(read.textContent.includes(verified.receipts.get_clip_adjustment_layer.checkedOn));
  assert.ok(read.textContent.includes(verified.receipts.get_clip_adjustment_layer.receiptHash.slice(0,12)));
  assert.match(query('ripple_delete').children[0].textContent,/preview only/i);
  assert.match(query('import_mogrt_from_library').children[0].textContent,/needs setup.*not tested yet/i);
});

test('Bridge keeps history focus and selection, announces results and clears stale filters on stage navigation',()=>{
  const {ids,document,tab}=mount();
  assert.ok(ids.brHistory.attrs['aria-label']);assert.equal(ids.brInfo.attrs.role,'status');
  assert.ok(ids.brHistory.children.some(o=>o.value==='listed'&&o.textContent.includes('426')));
  ids.brHistory.focus();ids.brHistory.value='simulation';ids.brHistory.onchange();
  assert.equal(document.activeElement,ids.brHistory);assert.equal(ids.brResults.children.length,2);
  ids.brLang.onclick();assert.equal(ids.brHistory.value,'simulation');
  tab('map');const card=ids.brStageCards.children[0];
  assert.match(card.textContent,/prior list/i);assert.match(card.textContent,/verified read/i);
  card.children.at(-1).onclick();assert.equal(ids.brHistory.value,'');assert.equal(ids.brStage.value,'s1_safety');
  assert.equal(document.activeElement,ids.brQuery);
});

test('Bridge listens to app language without echoing; local toggles emit exactly once',()=>{
  const {document,ids,query}=mount();const events=[];
  assert.equal(mount('en').ids.ahpBridge.lang,'en','adopt the initial panel language before any event');
  document.addEventListener('anyheroes:language',e=>events.push(e.detail.lang));
  const emit=lang=>document.dispatchEvent(new CustomEvent('anyheroes:language',{detail:{lang}}));
  ids.brHistory.value='failed';ids.brHistory.onchange();query('move_clip');
  emit('en');assert.equal(ids.ahpBridge.lang,'en');assert.equal(ids.ahpBridge.dir,'ltr');
  assert.equal(ids.brHistory.value,'failed');assert.equal(ids.brQuery.value,'move_clip');
  assert.match(ids.brResults.children[0].children[0].textContent,/past failure/i);
  assert.deepEqual(events,['en']);
  ids.brLang.onclick();assert.equal(ids.ahpBridge.lang,'ar');assert.equal(ids.ahpBridge.dir,'rtl');
  assert.deepEqual(events,['en','ar']);
  emit('invalid');assert.equal(ids.ahpBridge.lang,'ar');assert.equal(events.length,3);
});

test('confirmed receipt and history are both visible before expanding; filter counts use the displayed set',()=>{
  const {ids,query}=mount();ids.brLang.onclick();
  assert.match(query('get_clip_adjustment_layer').children[0].textContent,/conflict/i);
  assert.match(query('get_active_sequence').children[0].textContent,/prior sweep/i);
  assert.match(query('unnest_sequence').children[0].textContent,/partial change/i);
  query('');ids.brHistory.value='unlisted';ids.brHistory.onchange();
  assert.match(ids.brInfo.textContent,/Tested \(prior list\): 0/);
  assert.match(ids.brInfo.textContent,/Outside prior list: 38/);
  assert.match(ids.brInfo.textContent,/Verified read: 0/);
  assert.match(ids.brInfo.textContent,/Local check: 0/);
  assert.match(ids.brInfo.textContent,/Retest needed: 12/);
});

test('Tested is explicit, historical, and distinct from read receipts and gated failed attempts',()=>{
  const {ids,query}=mount('en');
  assert.match(ids.brInfo.textContent,/Tested \(prior list\): 426.*Outside prior list: 38/);
  const edit=query('trim_clip');
  assert.match(edit.children[0].textContent,/\bTested\b/);
  assert.equal(edit.children[0].children[1].children[0].dataset.level,'tested');
  assert.match(edit.textContent,/previous session.*Premiere updates/i);
  assert.doesNotMatch(edit.children[0].textContent,/verified/i);
  assert.match(query('move_clip').children[0].textContent,/Retest needed.*Past failure/);
  assert.doesNotMatch(query('move_clip').children[0].textContent,/not tested/i);
  assert.match(query('get_project_info').children[0].textContent,/Verified read.*2026-12-17/);
  assert.match(query('sync_clips_by_audio').children[0].textContent,/Local check/);
  assert.match(query('add_text_overlay').children[0].textContent,/Unavailable.*Past failure/);
});

test('Connect displays a localized security advisory separately from a pending recovery',()=>{
  const {document,ids,tab}=mount('en');
  document.dispatchEvent(new CustomEvent('anyheroes:security',{detail:{reason:'CHAT_SECURITY_BLOCKED',message:'private path'}}));
  tab('home');
  assert.ok(ids.brSecurity&&!ids.brSecurity.hidden);
  assert.match(ids.brSecurity.textContent,/Request access/);
  assert.match(ids.brSecurity.textContent,/Kaspersky/);
  assert.doesNotMatch(ids.brSecurity.textContent,/private path/);
  assert.equal(ids.brRecovery.hidden,true);
  ids.brLang.onclick();assert.match(ids.brSecurity.textContent,/التعديلات/);
  assert.equal(ids.brSecurity.children.length,0);
});
