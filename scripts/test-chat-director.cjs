'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createService}=require('../plugin-src/bridge/chat-service.cjs');
const policy=require('../plugin-src/bridge/chat-policy.cjs');
const marker={tool:'add_marker',args:{time_seconds:12,name:'Review'}};
function fixture(output,extra={}){
 const ctx={id:'private-id',name:'PRIVATE SEQUENCE',duration:41,clips:10,videoClips:6,audioClips:4,videoTracks:3,audioTracks:2};
 const calls=[],outbound=[];let serial=0;
 const actions={cancel(){},async inspect(t){calls.push(t);return {context:ctx,text:'read back'}},async prepare(t,args){calls.push([t,args]);return {context:ctx,spec:{id:String(++serial),title:t,detail:'real preview',tool:t}}},async confirm(id){calls.push('approved '+id);return {context:ctx,text:'verified '+id}}};
 const service=createService({actions,policy,readContext:async()=>({kind:'result',context:ctx}),ai:async(...args)=>{outbound.push(args);return typeof output==='function'?output():JSON.stringify(output)},...extra});
 return {s:service,calls,ctx,outbound};
}
test('the entire 464-entry catalogue is paged, grouped, and never a claim of 464 executable edits',()=>{
 const {s}=fixture({});const first=s.list('',0,'ar');assert.equal(first.total,464);assert.equal(first.pages,24);let rows=[];for(let n=0;n<first.pages;n++)rows.push(...s.list('',n).items);
 assert.equal(new Set(rows.map(x=>x.name)).size,464);assert.equal(s.list('',999).page,23);assert.equal(s.list('nonsenseXYZ').total,0);
 for(const t of rows)assert.ok(t.mode&&t.stageLabelAr&&t.stageLabelEn&&t.engine);
 assert.equal(s.list('split_clip').items[0].mode,'review');assert.equal(s.list('replace_clip_media').items[0].mode,'blocked');assert.equal(s.list('get_project_info').items[0].mode,'guide');
});
test('model picker only accepts known ids and passes the selected fal route; respects disabled permission',async()=>{
 const {s,outbound}=fixture({reply:'Idea',steps:[]});assert.ok(s.models().some(x=>x.id==='openai/gpt-6.3-astra'));assert.ok(s.models().length>=4);
 await s.ask('Help me pace this film',{ai:true,model:'openai/gpt-6.3-astra'});assert.equal(outbound[0][2].model,'openai/gpt-6.3-astra');
 assert.equal((await s.ask('Help me pace this film',{ai:true,model:'arbitrary/route'})).kind,'error');assert.equal(outbound.length,1);
});
test('Astra proposes a named operation, never grants approval and never receives identifiers',async()=>{
 const {s,calls,outbound}=fixture({reply:'I did it',steps:[marker]});const response=await s.ask('محتاج تحطلي علامة عند الثانية اتناشر',{ai:true});
 assert.equal(response.spec.tool,'add_marker');assert.deepEqual(calls,[['add_marker',marker.args]]);assert.doesNotMatch(response.text,/I did it/);assert.match(JSON.stringify(outbound),/videoClips/);assert.doesNotMatch(JSON.stringify(outbound),/PRIVATE SEQUENCE|private-id/);assert.match(outbound[0][0],/add_marker/);
 await s.confirm(response.spec.id);assert.equal(calls[1],'approved 1');
});
test('multi-step flow prepares each proposal only after explicit confirmation and binds it to the same target',async()=>{
 const {s,calls}=fixture({reply:'plan',steps:[{tool:'duplicate_sequence',args:{}},marker]});const a=await s.ask('اعمل لي نسخة وحط علامة عند 12 ثانية',{ai:true});assert.equal(a.spec.tool,'duplicate_sequence');assert.equal(calls.length,1);
 const b=await s.confirm(a.spec.id);assert.equal(b.spec.tool,'add_marker');assert.equal(calls.length,3);assert.match(b.text,/verified 1/);
 const c=await s.confirm(b.spec.id);assert.equal(c.kind,'result');assert.equal(calls[3],'approved 2');assert.equal((await s.confirm(b.spec.id)).kind,'error');
});
test('reject unsafe model output before dispatch, even as a later step; no mutation plan for negative or explanatory requests',async()=>{
 for(const bad of [{tool:'execute_extendscript',args:{}},{tool:'delete_track',args:{}},{tool:'set_clip_volume',args:{volume_db:120}},{tool:'split_clip',args:{time_seconds:'12'}},{...marker,args:{...marker.args,node_id:'guess'}},{tool:'invoke_tool',args:{}}]){
  const {s,calls}=fixture({steps:[marker,bad]});assert.ok(!(await s.ask('اعمل علامة عند 12',{ai:true})).spec);assert.deepEqual(calls,[]);
 }
 for(const q of ['لا تضيف علامة عند 12','هل ينفع أحط علامة؟','إزاي أحط علامة للمراجعة','Explain markers','What is a marker?','اقترح فكرة لفيديو']){
  const {s,calls}=fixture({steps:[marker]});assert.ok(!(await s.ask(q,{ai:true})).spec,q);assert.deepEqual(calls,[]);
 }
});
test('split uses sequence time, not guessed source limits, and broad commands lead to native workflow choices',async()=>{
 const {s,calls}=fixture(null);const r=await s.ask('اقسم الكليب المحدد عند ٠٠:١٢٫٥');assert.equal(r.spec.tool,'split_clip');assert.deepEqual(calls[0],['split_clip',{time_seconds:12.5}]);s.cancel();
 for(const [text,id] of [['مونتاج مؤتمر','conference_voiceprint_chef'],['عايز مونتاج يخلي الضيف بس','guest_only_story'],['شيل السكتات','clean_chronological']]){const plan=await s.ask(text);assert.equal(plan.modeId,id,text);assert.equal(plan.tab,'tabSuperAnyheroespro');assert.equal(plan.kind,'plan')}
});
test('bounded session context clears across sequence changes, explicit reset, and sensitive input; repeats are not presented as answers',async()=>{
 let answer={reply:'Focus on the interview.',steps:[]};const {s,outbound,ctx}=fixture(()=>JSON.stringify(answer));
 await s.ask('First note',{ai:true});await s.ask('Now explain',{ai:true});assert.match(JSON.stringify(outbound[1]),/First note/);
 ctx.id='new';await s.ask('Second note',{ai:true});assert.doesNotMatch(JSON.stringify(outbound[2]),/First note/);
 s.resetConversation();answer={reply:'Just echo',steps:[]};const r=await s.ask('Just echo',{ai:true});assert.doesNotMatch(r.text,/Just echo/);assert.doesNotMatch(JSON.stringify(outbound[3]),/Second note/);
 await s.ask('fal_sk_'+'x'.repeat(32),{ai:true});assert.equal(outbound.length,4);
});
test('late model or changing target cannot become a new proposal',async()=>{
 let release;const {s,ctx,calls}=fixture(()=>new Promise(done=>release=done));const req=s.ask('ضع علامة بعد 12 ثانية',{ai:true});await new Promise(done=>setImmediate(done));ctx.id='other';release(JSON.stringify({reply:'preview',steps:[marker]}));assert.equal((await req).kind,'error');assert.equal(calls.length,0);
});

test('current native adapter sends the selected model to fal without provider fallback',async()=>{
 const fs=require('fs'),vm=require('vm'),path=require('path');const seen=[];
 const ctx={setTimeout,clearTimeout,CSInterface:function(){this.evalScript=(_,cb)=>cb('ACTIVE|unit|Name|60|3|3|40|42');this.getSystemPath=()=>path.resolve(__dirname,'../plugin-src')},require,addEventListener(){},
 AnyheroesproSharedState:{getSnapshot:()=>({permissions:{allowPaidExternalCredits:true,fullEditingAccess:false}})},AnyheroesproKeystore:{hasKeys:()=>({fal:true})},_getActiveAnyheroesproProcessingEngine:()=> 'vertex',_callGeminiRaw:()=>{throw Error('wrong provider')},_callFalOpenRouterRaw:async(id,req)=>{seen.push([id,req]);return JSON.stringify({reply:'Use a match cut.',steps:[]})}};
 ctx.window=ctx;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../plugin-src/js/anyheroes-chat-service.js'),'utf8'),ctx);
 const s=ctx.AnyheroesChatService;const r=await s.ask('كيف أربط مشهدين؟',{ai:true,model:'openai/gpt-6.3-astra'});assert.match(r.text,/match cut/);assert.equal(seen[0][0],'openai/gpt-6.3-astra');assert.match(JSON.stringify(seen),/videoClips/);assert.doesNotMatch(JSON.stringify(seen),/PRIVATE SEQUENCE|\bName\b/);
});

test('Egyptian shortcuts work locally; no implied consent or AI call',async()=>{
 const {s,calls,outbound}=fixture(null);const r=await s.ask('حطلي ماركر عند الثانية ١٢');assert.equal(r.spec.tool,'add_marker');assert.equal(calls[0][1].time_seconds,12);assert.equal(outbound.length,0);
});
test('an unknown envelope cannot smuggle a valid action; AI failure keeps the local studio link',async()=>{
 const {s,calls}=fixture({reply:'plan',steps:[marker],confirmed:true});assert.ok(!(await s.ask('عايز علامة عند 12',{ai:true})).spec);assert.equal(calls.length,0);
 const offline=fixture(null,{ai:async()=>{throw Error('offline')}});const r=await offline.s.ask('شيل السكتات',{ai:true});assert.equal(r.modeId,'clean_chronological');assert.equal(r.tab,'tabSuperAnyheroespro');assert.equal(offline.calls.length,0);
});
