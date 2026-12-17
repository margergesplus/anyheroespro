'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {createService}=require('../plugin-src/bridge/chat-service.cjs');
function setup(extra={}){
 const calls=[],ctx={id:'seq',name:'private sequence',duration:35,clips:3,videoTracks:2,audioTracks:1,markers:0,playhead:6};
 const actions={inspect:async n=>{calls.push(n);return {context:ctx,text:'answer'}},prepare:async(n,a)=>{calls.push([n,a]);return {context:ctx,spec:{title:n,detail:'preview',id:'review',tool:n}}},confirm:async id=>{calls.push('approved:'+id);return {context:ctx,text:'read back'}},cancel(){}};
 const service=createService({actions,policy:{recipe:()=>null,prompt:()=> 'policy'},studio:async(n,a)=>{calls.push(n);return {success:true,name:a.name,inputSchema:{type:'object',required:['clipFile']}}},media:{run:async(...a)=>{calls.push(a);return {text:'ok'}},cancel(){}},pick:()=>'/from-picker.mp4',...extra});
 return {service,calls,ctx};
}
test('Egyptian, English, and exact read commands issue only the selected read',async()=>{
 const {service:s,calls}=setup();for(const q of ['لخّص السيكونس','Summarize sequence','اعرض الفجوات','Find gaps','list_markers','كام كليب؟'])assert.equal((await s.ask(q)).kind,'result');
 assert.deepEqual(calls,['get_timeline_summary','get_timeline_summary','get_timeline_gaps','get_timeline_gaps','list_markers','get_total_clip_count']);
});
test('write grammar is narrow and does not turn questions, negation or a second intent into an edit',async()=>{
 const {service:s,calls}=setup();for(const q of ['ينفع أضيف ماركر هنا؟','لا تعمل نسخة','create working copy then delete track','حط ماركر ٣ وبعدها امسح','set volume 10','set scale 80; undo','add marker -8','روح ١:٧٠','قول لي ازاي أنشئ نسخة عمل'])assert.ok(!(await s.ask(q)).spec,q);
 assert.deepEqual(calls,[]);
 for(const q of ['أنشئ نسخة عمل','Create working copy','حط ماركر هنا','add marker 01:02.5','روح ١٢٫٥','set scale 110%','set volume -4 dB','اعمل نقطة رجوع'])assert.ok((await s.ask(q)).spec,q);
 assert.deepEqual(calls.map(x=>x[0]),['duplicate_sequence','duplicate_sequence','add_marker','add_marker','set_playhead_position','set_clip_scale','set_clip_volume','create_sequence_checkpoint']);
 assert.equal(calls[2][1].time_seconds,'here');assert.equal(calls[3][1].time_seconds,62.5);assert.equal(calls[4][1].time_seconds,12.5);
});
test('proposal expires on cancel, subsequent message or single confirmation; text cannot approve',async()=>{
 const {service:s,calls}=setup();await s.ask('duplicate_sequence');await s.ask('yes');assert.equal((await s.confirm('review')).kind,'error');
 await s.ask('duplicate_sequence');s.cancel();assert.equal((await s.confirm('review')).kind,'error');
 await s.ask('duplicate_sequence');assert.equal((await s.confirm('wrong')).kind,'error');
 await s.ask('duplicate_sequence');assert.equal((await s.confirm('review')).kind,'result');assert.equal((await s.confirm('review')).kind,'error');assert.equal(calls.filter(c=>typeof c==='string').length,1);
});
test('all 464 tools are inspectable, not arbitrary dispatch; Studio schema stays in Studio',async()=>{
 const {service:s,calls}=setup(); const map=require('../plugin-src/bridge/montage-map.json');
 for(const [name,t] of Object.entries(map.tools)){assert.equal(s.search(name)[0].name,name);if(t.run.gate!=='review'){const r=await s.tool(name);assert.ok(!r.spec&&r.text.includes(name),name)}}
 assert.ok(!calls.length);assert.equal((await s.tool('__proto__')).kind,'error');assert.equal((await s.ask('execute_extendscript')).kind,'info');
 assert.match((await s.ask('/schema sync_clips_by_audio')).text,/clipFile/);assert.deepEqual(calls,['get_tool_schema']);
});
test('cloud opt-in sends only this message and public policy. Generated actions are inert',async()=>{
 const sent=[];const {service:s,calls}=setup({ai:async(...args)=>{sent.push(args);return '{"tool":"delete_track"}'},snapshot:()=>({sequenceId:'seq',captions:[{text:'private transcript'}]})});
 await s.ask('previous private note');await s.refresh();assert.equal(sent.length,0);
 const answer=await s.ask('What is a J cut?',{ai:true,lang:'en'});assert.equal(answer.kind,'plan');assert.equal(sent.length,1);assert.doesNotMatch(JSON.stringify(sent),/private/);assert.deepEqual(calls,['get_timeline_summary']);
 await s.ask('C:\\work\\secret.mov',{ai:true});assert.equal(sent.length,1);
});
test('caption review must match sequence ID and never uploads text',async()=>{
 const one=setup({snapshot:()=>({sequenceId:'wrong',captions:[{text:'LEAK'}]})});assert.doesNotMatch((await one.service.ask('/captions')).text,/LEAK/);
 const two=setup({snapshot:()=>({sequenceId:'seq',captions:[{text:'مرحباً',start:0,end:1,auditoryReviewRequired:true},{text:'أهلاً',start:0.5,end:2}]})}); const r=await two.service.ask('/captions');assert.equal(r.kind,'result');assert.match(r.text,/2/);assert.match(r.text,/1/);
});
test('no stale callbacks or error detail leakage; local media cannot use a path from chat text',async()=>{
 const {service:s,calls}=setup({ai:async()=>{throw Error('SECRET private path')}});assert.doesNotMatch((await s.ask('advice',{ai:true})).text,/SECRET/);
 await s.media('probe','file:///not-from-picker.mp4');assert.equal(calls[0][1],'/from-picker.mp4');assert.equal((await s.media('cmd','x')).kind,'error');
 let finish;const {service:l}=setup({ai:()=>new Promise(res=>{finish=res})});const reply=l.ask('explain J cut',{ai:true});await new Promise(res=>setImmediate(res));l.cancel();finish('stale');assert.doesNotMatch((await reply).text,/stale/);
});
test('shell, build and Bridge share the native chat service and enforce provider transport verification',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');const html=read('plugin/index.html');
 for (const frag of ['id="ahpChatBtn"','id="ahpChat"','js/anyheroes-chat-service.js','js/anyheroes-chat-pro.js','css/anyheroes-chat-pro.css'])assert.equal(html.split(frag).length,2,frag);
 assert.ok(html.indexOf('js/anyheroes-chat-service.js')<html.indexOf('js/engine-failover.js'));
 assert.match(read('plugin-src/js/bridge-center.js'),/AnyheroesChatPro\.open\(t\.name\)/);
 assert.doesNotMatch(read('plugin/js/gemini.js').split('function _callGeminiWithFallback')[0],/rejectUnauthorized:\s*false/);
 for(const f of ['bridge/chat-service.cjs','bridge/chat-actions.cjs','bridge/chat-transport.cjs','bridge/chat-policy.cjs','bridge/chat-media.cjs','js/anyheroes-chat-service.js','js/anyheroes-chat-pro.js','css/anyheroes-chat-pro.css'])assert.equal(read('plugin-src/'+f),read('plugin/'+f),f);
});

test('native panel adapter binds the chosen provider only, never sends project names or executes replies',async()=>{
 const vm=require('node:vm');const calls=[];let engine='vertex';const ctx={CSInterface:function(){this.getSystemPath=()=>'/panel';},addEventListener(){},
 _getActiveAnyheroesproProcessingEngine:()=>engine,_getSelectedAnyheroesproVertexModel:()=> 'gemini-2.5-pro',_getSelectedAnyheroesproFalModel:()=> 'google/test',
 _callGeminiRaw:async(m,b)=>{calls.push([m,b]);return 'vertex proposal'},_callFalOpenRouterRaw:async(m,b)=>{calls.push([m,b]);return 'fal proposal'},
 AnyheroesproKeystore:{hasKeys:()=>({vertex:true,fal:true})},AnyheroesproCostGuard:{checkSpendCapOrThrow:()=>{}},
 AnyheroesproSharedState:{getSnapshot:()=>({captions:['SECRET_PROJECT']})},
 require:x=>x==='path'?path:{'chat-service.cjs':{createService},'chat-actions.cjs':{createActions:()=>({cancel(){}})},'chat-transport.cjs':{createTransport:()=>({call:()=>{throw Error('no host')},close(){}})},'chat-policy.cjs':{prompt:()=> 'static rules',recipe:()=>null},'chat-media.cjs':{createMedia:()=>({})}}[path.basename(x)]};
 ctx.window=ctx;vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../plugin-src/js/anyheroes-chat-service.js'),'utf8'),ctx);
 ctx._callGeminiRaw=()=>{throw Error('no silent failover')};
 const s=ctx.AnyheroesChatService;assert.equal(calls.length,0);assert.match((await s.ask('advise',{ai:true})).text,/vertex proposal/);
 engine='fal';assert.match((await s.ask('advise',{ai:true})).text,/fal proposal/);
 engine='claude_code';assert.equal((await s.ask('advise',{ai:true})).kind,'error');
 assert.equal(calls.length,2);assert.doesNotMatch(JSON.stringify(calls),/SECRET_PROJECT/);
});

test('skip host call when telemetry reports blocked; keep local advice available',async()=>{
 const {service:s,calls}=setup({health:async()=>({healthy:false,blocking:{state:'likely_blocked_by_dialog'}})});
 for(const run of [()=>s.refresh(),()=>s.ask('أنشئ نسخة عمل'),()=>s.tool('get_timeline_summary')]){
  const r=await run();assert.equal(r.kind,'error');assert.match(r.text,/Premiere/);
 }
 assert.deepEqual(calls,[]);assert.equal((await s.ask('/help')).kind,'info');
});

test('honor actual memory hints without sending private notes or unapproved tools',async()=>{
 let prompt;
 const {service:s}=setup({policy:require('../plugin-src/bridge/chat-policy.cjs'),playbook:()=> 'personal notes\n3) Tools ← plan_pause_tightening, delete_track',ai:async p=>{prompt=p;return 'ok'}});
 await s.ask('review my cut',{ai:true});assert.match(prompt,/plan_pause_tightening/);assert.doesNotMatch(prompt,/personal notes|delete_track/);
});

test('read-only and external credit settings are enforced at both review and confirmation',async()=>{
 const permissions={fullEditingAccess:false,allowPaidExternalCredits:false};let sent=0;
 const {service:s,calls}=setup({snapshot:()=>({permissions}),provider:()=> 'fal.ai',ai:async()=>{sent++;return 'ok'}});
 assert.equal((await s.ask('duplicate_sequence')).kind,'error');assert.equal(calls.length,0);
 assert.equal((await s.ask('Advice',{ai:true})).kind,'error');assert.equal(sent,0);
 permissions.fullEditingAccess=true;const r=await s.ask('duplicate_sequence');assert.ok(r.spec);
 permissions.fullEditingAccess=false;assert.equal((await s.confirm(r.spec.id)).kind,'error');assert.equal(calls.length,1);
 assert.equal((await s.ask('get_timeline_summary')).kind,'result');
});
test('local help remains available while a cancelled read drains; stale work does not gain permission',async()=>{
 let resolve;const {service}=setup({health:()=>new Promise(done=>{resolve=done})});
 const pending=service.refresh();service.cancel();assert.equal((await service.ask('/help')).kind,'info');
 resolve({healthy:true});assert.equal((await pending).kind,'error');
});

test('Arabic marker search uses the real bilingual catalog, not the English visual fixture',()=>{
 const {service:s}=setup();for(const term of ['علامة','ماركر','علامات'])assert.ok(s.search(term).some(t=>t.name==='add_marker'&&t.ar.includes('علامة')),term);
});

test('pending host recovery and abandoned lease are explicit in both languages without leaking details',async()=>{
 for(const health of [async()=>({healthy:false,recoveryRequired:true}),async()=>({healthy:true,shared:{reason:'abandoned_process_lease',recoveryRequired:true}}),
  async()=>{throw Object.assign(Error('private'),{code:'HOST_RECOVERY_REQUIRED'});},async()=>{throw Object.assign(Error('private'),{code:'CHAT_RECOVERY'});}]){
  for(const lang of ['ar','en']){
   const {service,calls}=setup({health});const result=await service.ask('clear timeline',{lang});
   assert.equal(result.kind,'error');assert.match(result.text,/Bridge.*Connect/);assert.match(result.text,lang==='ar'?/استرداد/:/recovery/i);
   assert.doesNotMatch(result.text,/private/);assert.equal(calls.length,0);
  }
 }
});

test('Create working copy reports blocked connection checks in both languages and never starts an edit',async()=>{
 for(const lang of ['ar','en']){
  const notices=[];
  const {service,calls}=setup({health:async()=>{throw Object.assign(Error('private'),{code:'CHAT_SECURITY_BLOCKED'});},onSecurity:c=>notices.push(c)});
  const result=await service.ask('Create working copy',{lang});
  assert.equal(result.kind,'error');assert.equal(result.errorCode,'CHAT_SECURITY_BLOCKED');
  assert.match(result.text,/Kaspersky/);assert.match(result.text,/Request access/);
  assert.match(result.text,lang==='ar'?/التعديلات/:/edits/i);
  assert.doesNotMatch(result.text,/private/);assert.equal(calls.length,0);
  assert.deepEqual(notices,['CHAT_SECURITY_BLOCKED']);
 }
});
