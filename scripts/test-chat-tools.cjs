'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createRegistry}=require('../plugin-src/bridge/chat-tools.cjs');
function fixture(){
 const h={sequence:'src',working:false,rev:'a',calls:[],locks:[],permissions:{fullEditingAccess:true}};
 const state=()=>({context:{id:h.sequence,name:'Cut'},binding:'session:'+h.sequence,working:h.working,snap:{revision:h.rev,clips:[],tracks:[]},guard:{expected_project_path:'D:/private/project.prproj',expected_cep_target:{backend:'cep',sequence_id:h.sequence,project_document_id:'doc'}}});
 const actions={async target(){return state();},async inspect(name){h.calls.push(name);return {text:'3 clips',context:state().context};},
  async prepare(tool,args){h.calls.push(['prepare',tool,args]);return {spec:{id:tool,title:tool,detail:'details',tool},context:state().context};},
  async confirm(tool){h.calls.push(['approve',tool]);if(tool==='duplicate_sequence'){h.sequence='copy';h.working=true;}return {text:'verified',context:state().context};},cancel(){}};
 const transport={async describe(name){if(h.denyCheck)throw Object.assign(Error('private'),{code:'CHAT_SECURITY_BLOCKED'});return {name,inputSchema:{type:'object',properties:{track_index:{type:'integer'},track_type:{type:'string'},muted:{type:'boolean'}}}};},
  async readResource(uri){h.calls.push(uri);return {text:'workflow'};},
  async invoke(name,args,engine,write){h.calls.push([name,args,engine,write]);if(h.fault)throw Object.assign(Error('private'),{code:h.fault});
   if(!write)return {frames:5,path:'D:/private/file'};h.rev='b';return {verified:true};}};
 const shared={getSnapshot:()=>({permissions:h.permissions}),async withTimelineLock(owner,id,fn){h.locks.push(id);return fn({lockedSequenceId:id,assertSequenceUnchanged:async()=>{if(h.sequence!==id)throw Object.assign(Error(),{code:'SEQUENCE_CHANGED_ABORT'});}});}};
 h.tools=createRegistry({actions,transport,shared,snapshot:shared.getSnapshot,health:async()=>({healthy:true,recoveryRequired:h.blocked}),onRecovery:()=>h.recovery=true,onSecurity:code=>h.security=code});
 h.exec=(id,args={},o={})=>h.tools.execute(id,args,{chatId:'one',opId:'op'+h.calls.length,targetSequenceId:h.sequence,lang:'en',userText:'mute track 1',...o});
 h.native=(toolName,args={},o)=>h.exec('premiere.call_tool',{toolName,arguments:args,reason:'requested'},o);
 return h;
}
test('catalog search includes live schema, OpenAI-safe names, Studio and Core discovery, auto-reads no copy',async()=>{
 const h=fixture(),t=h.tools;
 for(const fn of t.getOpenAITools()){assert.match(fn.function.name,/^[a-zA-Z0-9_-]{1,64}$/);assert.ok(t.resolveToolIdFromOpenAIName(fn.function.name));}
 assert.ok(t.listTools().some(x=>x.id==='premiere.call_tool'));
 for(const query of ['mute_track','sync_clips_by_audio']){const r=await h.exec('premiere.search_tools',{query});assert.equal(r.result.tools[0].name,query);assert.ok(r.result.tools[0].inputSchema);}
 const r=await h.native('get_active_sequence');assert.equal(r.ok,true);assert.equal(r.result.frames,5);assert.doesNotMatch(JSON.stringify(r),/private/);assert.equal(h.locks.length,0);
 assert.equal((await h.exec('premiere.read_resource',{uri:'config://premiere-workflows'})).ok,true);
});
test('verified duplicate precedes first mutation under locks; reuse only that chat’s working copy',async()=>{
 const h=fixture();const r=await h.exec('add_marker',{time_seconds:1,name:'Review'},{userText:'Add a marker at 1'});
 assert.equal(r.status,'Verified Edit');assert.equal(r.result.newSequenceId,'copy');assert.deepEqual(h.locks,['src','copy']);
 const edit=await h.native('mute_track',{track_type:'audio',track_index:0,muted:true});assert.equal(edit.ok,true);
 assert.equal(h.calls.filter(x=>x[1]==='duplicate_sequence'&&x[0]==='approve').length,1);
 const sent=h.calls.find(x=>x[0]==='mute_track');assert.equal(sent[1].expected_cep_target.sequence_id,'copy');assert.equal(sent[1].expected_project_path,'D:/private/project.prproj');
});
test('a blocked connection check stops discovery instead of silently falling back to static descriptions',async()=>{
 const h=fixture();h.denyCheck=true;
 const result=await h.exec('premiere.search_tools',{query:'mute_track'});
 assert.equal(result.ok,false);assert.equal(result.errorCode,'CHAT_SECURITY_BLOCKED');
 assert.equal(h.security,'CHAT_SECURITY_BLOCKED');assert.equal(h.calls.length,0);
});
test('untrusted arguments, script routes, recovery, cancellation and read-only permissions cannot dispatch writes',async()=>{
 for(const [name,args] of [['execute_extendscript',{script:'x'}],['evaluate_expression',{}],['invoke_tool',{}],['call_extension_action',{}],['mute_track',{expected_project_path:'D:/x'}],['export_sequence',{}],['acknowledge_operation_recovery',{}],['made_up',{}]]){
  const h=fixture();const r=await h.native(name,args);assert.equal(r.ok,false,name);assert.equal(h.calls.length,0,name);
 }
 const h=fixture();h.permissions.fullEditingAccess=false;assert.equal((await h.native('mute_track')).status,'Proposed Plan');
 h.permissions.fullEditingAccess=true;h.blocked=true;assert.equal((await h.native('mute_track')).errorCode,'CHAT_RECOVERY');assert.ok(h.recovery);
 assert.equal((await h.native('mute_track',{},{signal:{aborted:true}})).errorCode,'TASK_CANCELLED');assert.equal(h.calls.length,0);
});
test('destructive tool ticket is single-use, identity bound; model cannot confirm itself',async()=>{
 const h=fixture();const args={track_index:0,track_type:'audio'};
 const r=await h.native('delete_track',args,{userText:'Delete the audio track',confirm:true});assert.equal(r.status,'Proposed Plan');assert.ok(r.ticket.id);assert.equal(h.calls.length,0);
 const result=await h.tools.confirm(r.ticket.id);assert.ok(result.ok);assert.equal(h.calls.filter(c=>c[0]==='delete_track').length,1);
 assert.equal((await h.tools.confirm(r.ticket.id)).ok,false);
 const w=fixture();const p=await w.native('delete_track',args,{userText:'Delete the audio track'});w.rev='changed';assert.equal((await w.tools.confirm(p.ticket.id)).ok,false);assert.equal(w.calls.length,0);
});
test('batch executes in order and aborts on first failure; cannot use batch to evade a gate',async()=>{
 const h=fixture();const r=await h.exec('premiere.batch',{steps:[{toolName:'get_active_sequence',arguments:{}},{toolName:'execute_extendscript',arguments:{}},{toolName:'mute_track',arguments:{}}]});
 assert.equal(r.ok,false);assert.ok(!h.calls.some(c=>c[0]==='mute_track'));assert.equal(h.locks.length,0);
});

test('shared state resolved after panel startup, not captured before installation',async()=>{
 let shared,seq='source';const deps={get shared(){return shared;},snapshot:()=>({permissions:{fullEditingAccess:true}}),
 actions:{target:async()=>({context:{id:seq},snap:{revision:'rev'},binding:seq,working:seq==='copy'}),
 prepare:async n=>({context:{id:seq},spec:{id:'p',tool:n}}),confirm:async()=>{seq='copy';return {context:{id:seq},text:'ok'};}}};
 const t=createRegistry(deps);shared={withTimelineLock:(_,id,fn)=>fn({assertSequenceUnchanged:async()=>{assert.equal(id,seq);}})};
 assert.equal((await t.execute('duplicate_sequence',{},{targetSequenceId:'source'})).status,'Verified Edit');
});
test('requested actions must bind to the tool: cannot silently substitute an unrelated edit or mutation on questions',async()=>{
 for(const [name,args,userText] of [['add_marker',{time_seconds:5,name:'x'},'Zoom to 110%'],['set_clip_volume',{volume_db:12},'Add marker here'],['clear_timeline',{},'clear selected clips'],['set_clip_scale',{scale:300},'Can I zoom to 300%?']]){
  const h=fixture(),r=await h.exec(name,args,{userText});assert.equal(r.ok,false,name);assert.equal(h.calls.length,0);
 }
});
test('ordinary generic edits never claim field verification from a revision delta alone',async()=>{
 const h=fixture(),r=await h.native('mute_track',{track_type:'audio',track_index:0,muted:true});assert.equal(r.status,'Applied Edit');
});
test('batch honors inaccessible and cross-sequence targets before any implicit copy',async()=>{
 const h=fixture();const r=await h.native('mute_track',{sequence_id:'other'});assert.equal(r.ok,false);assert.equal(h.calls.length,0);
});

test('context or arguments cannot retarget a Studio mutation or hide unsafe paths inside nested data',async()=>{
 for(const [name,args] of [['razor_timeline_at_time',{sequenceId:'other'}],['apply_effect',{properties:{path:'D:/private/p'}}],
   ['set_clip_properties',{node_id:'other'}],['delete_track',{sequence_id:'other'}],['mute_track',{outside:true}]]){
  const h=fixture(),r=await h.native(name,args);assert.equal(r.ok,false,name);assert.equal(h.calls.length,0,name);
 }
});
test('first mutation must not silently re-use old clip IDs or lose the verified duplicate outcome',async()=>{
 const h=fixture();const r=await h.exec('set_clip_scale',{scale:150},{userText:'Set scale 120%'});
 assert.equal(r.ok,false);assert.equal(h.calls.length,0);
});
test('registry reports blocked script before duplicating even when advanced is requested',async()=>{
 const h=fixture();const r=await h.native('execute_extendscript',{script:'x'},{advanced:true});
 assert.equal(r.ok,false);assert.equal(h.calls.length,0);
});

test('failed edit after automatic duplication reports the copy and does not retry',async()=>{
 const h=fixture();h.fault='CHAT_UNVERIFIED';const r=await h.native('mute_track',{track_index:0,muted:true});
 assert.equal(r.ok,false);assert.equal(r.status,'Needs Review');assert.equal(r.result?.workingCopyCreated,true);assert.equal(r.result?.newSequenceId,'copy');
 assert.equal(h.calls.filter(x=>x[0]==='mute_track').length,1);
});
test('registration allows trusted read-only extensions and protects model-supplied guard fields',async()=>{
 const h=fixture();let calls=0;
 h.tools.registerTool({id:'inspect.example',description:'read',annotations:{readOnlyHint:true},execute:()=>{calls++;return {clips:5};}});
 assert.equal((await h.exec('inspect.example')).result?.clips,5);assert.equal(calls,1);
 assert.equal((await h.exec('inspect.example',{expected_project_path:'x'})).ok,false);assert.equal(calls,1);
});
test('do not send invented sequence identities, temporal controls or project-wide actions without review',async()=>{
 for(const [name,args] of [['set_clip_properties',{node_id:'not-selected'}],['set_active_sequence',{sequence_id:'src'}],['create_bin',{}]]){
  const h=fixture();const r=await h.native(name,args);assert.equal(r.ok,false);assert.equal(h.calls.length,0);
 }
});
