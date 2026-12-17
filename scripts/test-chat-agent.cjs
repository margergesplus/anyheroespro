'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createAgent}=require('../plugin-src/bridge/chat-agent.cjs');
const call=(name,id='one',args='{}')=>({id,type:'function',function:{name,arguments:args}});
const completion=(content,tool_calls)=>({choices:[{message:{role:'assistant',content,tool_calls}}]});
function fixture(replies,exec){
 const requests=[],calls=[],events=[],activity=[];
 const tools={getOpenAITools:()=>[{type:'function',function:{name:'timeline__summary'}}],resolveToolIdFromOpenAIName:n=>n.replace('__','.'),
  async execute(name,args,opts){calls.push([name,args,opts.targetSequenceId]);return exec?exec(name,args,opts):{ok:true,toolId:name,status:'Needs Review',result:{clips:3}};}};
 const agent=createAgent({tools,complete:async req=>{requests.push(structuredClone(req));return replies.shift();}});
 const run=options=>agent.runTurn({chatId:'c',userText:'show timeline',context:{id:'a',duration:50},model:'panel',lang:'en',onEvent:e=>events.push(e),onActivity:e=>activity.push(e),...options});
 return {run,requests,calls,events,activity};
}
test('round trip native calls, retain signatures, advance target after copy and emit live activity',async()=>{
 const tc={...call('duplicate_sequence'),thoughtSignature:'abc'};
 const h=fixture([completion(null,[tc]),completion(null,[call('timeline__summary','two')]),completion('Three clips.')],n=>({ok:true,toolId:n,status:'Verified Edit',result:{newSequenceId:'copy',clips:3}}));
 const r=await h.run({userText:'Duplicate the sequence'});
 assert.equal(r.reply,'Three clips.');assert.equal(h.requests.length,3);assert.equal(r.toolEvents.length,2);
 assert.deepEqual(h.calls,[['duplicate_sequence',{},'a'],['timeline.summary',{},'copy']]);
 assert.equal(h.requests[1].messages.at(-1).role,'tool');assert.equal(h.requests[1].messages.at(-1).tool_call_id,'one');
 assert.equal(h.requests[1].messages.at(-2).tool_calls[0].thoughtSignature,'abc');assert.ok(h.requests[0].tools.length);
 assert.equal(h.events.length,2);assert.ok(h.activity.some(e=>e.phase==='step_done'));assert.equal(h.activity.at(-1).phase,'done');
});
test('require a tool only once for an ignored direct imperative; questions and negations never force a call',async()=>{
 for(const [text,retry] of [['امسح التايم لاين',true],['Add a marker',true],['هل امسح التايم لاين؟',false],['لا تحذف حاجة',false],['How can I cut?',false],['Do not delete a track',false]]){
  const h=fixture([completion('ok'),completion('clarify')]);await h.run({userText:text});
  assert.equal(h.requests.length,retry?2:1,text);if(retry)assert.equal(h.requests[1].tool_choice,'required');
 }
});
test('break immediately on ticket, recovery, changed target or cancellation; no dispatch for malformed arguments',async()=>{
 for(const result of [{ok:false,ticket:{id:'t'},status:'Proposed Plan'},{ok:false,errorCode:'CHAT_RECOVERY'},{ok:false,errorCode:'CHAT_SECURITY_BLOCKED'},{ok:false,errorCode:'SEQUENCE_CHANGED_ABORT'},{ok:false,errorCode:'TASK_CANCELLED'}]){
  const h=fixture([completion(null,[call('first'),call('second','two')])],()=>result);const r=await h.run();
  assert.equal(h.calls.length,1);assert.equal(h.requests.length,1);assert.equal(r.pendingTicket?.id,result.ticket?.id);
 }
 const bad=fixture([completion(null,[call('first','one','{')])]);await bad.run();assert.equal(bad.calls.length,0);
 const aborted=fixture([]);await aborted.run({signal:{aborted:true}});assert.equal(aborted.requests.length,0);
});
test('bounded to ten rounds and eight history messages; no file paths, ids or private context',async()=>{
 const h=fixture(Array.from({length:12},(_,i)=>completion(null,[call('timeline__summary','id'+i)])));
 const r=await h.run({summary:'old summary',context:{id:'private-id',name:'private-name',clips:4,captionPreview:'abc'.repeat(4000)},history:Array.from({length:12},(_,i)=>({role:'user',content:'old message '+i}))});
 assert.equal(h.requests.length,10);assert.equal(h.calls.length,10);assert.equal(r.status,'Needs Review');
 const prompt=h.requests[0].messages;assert.equal(prompt.filter(m=>m.role==='user').length,9);assert.match(prompt[0].content,/old summary/);
 assert.doesNotMatch(prompt[0].content,/private-id|private-name/);assert.ok(prompt[0].content.includes('abc'));assert.ok(!prompt[0].content.includes('abc'.repeat(2001)));
});

test('service stores turns, rolls up summaries and never calls a paid model after revocation',async()=>{
 const {createService}=require('../plugin-src/bridge/chat-service.cjs');const records=new Map(),reqs=[];
 const store={list:()=>[...records.values()],load:id=>records.get(id),create(title){const r={id:'c',title,messages:[]};records.set(r.id,r);return r;},
  append(id,msg){const r=this.load(id);r.messages.push(msg);return r;},setSummary(id,s,n){Object.assign(this.load(id),{contextSummary:s,contextSummaryMessageCount:n});}};
 const permissions={allowPaidExternalCredits:true,fullEditingAccess:false};
 const service=createService({actions:{cancel(){}},policy:require('../plugin-src/bridge/chat-policy.cjs'),store,snapshot:()=>({permissions}),
  readContext:async()=>({context:{id:'seq',clips:2}}),complete:async req=>{reqs.push(req);return completion(req.tools?.length?'answer':'summary');}});
 const first=await service.ask('How is it?',{lang:'en',model:'panel'});assert.equal(first.chatId,'c');assert.equal(first.reply,'answer');
 for(let i=0;i<2;i++)await service.ask('what now '+i,{lang:'en',chatId:'c'});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(service.chats.load('c').messages.length,6);assert.equal(service.chats.load('c').contextSummary,'summary');
 permissions.allowPaidExternalCredits=false;await service.ask('what now?',{chatId:'c',lang:'en'});assert.equal(reqs.length,4);
});

test('activity API reports phases and forgets a completed stream on the next turn',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');const ctx={window:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../plugin-src/js/anyheroes-chat-activity.js'),'utf8'),ctx);
 const a=ctx.window.AnyheroesChatActivity;a.set('thinking','start');a.set('tool','work',55);assert.equal(a.get().percent,55);
 a.end('done','end');assert.equal(a.get().phase,'done');a.set('thinking','new');assert.equal(a.get().steps.length,1);
});

function memory(){const c={id:'id',messages:[]};return {create:()=>c,load:()=>c,append(_,msg){c.messages.push(msg);return c;}};}
test('service cancellation disarms a late pending provider call and stops the agent before dispatch',async()=>{
 const {createService}=require('../plugin-src/bridge/chat-service.cjs');let resolve,signal;const reads=[];
 const service=createService({actions:{cancel(){},inspect:async()=>reads.push('read')},store:memory(),snapshot:()=>({permissions:{allowPaidExternalCredits:true}}),
  complete:async(_,o)=>{signal=o.signal;return new Promise(done=>resolve=done);}});
 const op=service.ask('Show timeline',{lang:'en',chatId:'id'});await new Promise(done=>setImmediate(done));service.cancel();
 assert.equal(signal.aborted,true);resolve(completion(null,[call('timeline__summary')]));const out=await op;
 assert.equal(out.errorCode,'TASK_CANCELLED');assert.deepEqual(reads,[]);
});
test('service exposes a real, single-use UI ticket and stores confirmed outcome only after confirmation',async()=>{
 const {createService}=require('../plugin-src/bridge/chat-service.cjs');const writes=[],store=memory();let seq='s';
 const permissions={allowPaidExternalCredits:true,fullEditingAccess:true};
 const service=createService({store,snapshot:()=>({permissions}),shared:{withTimelineLock:(_,id,fn)=>fn({assertSequenceUnchanged:async()=>assert.equal(seq,id)})},
  actions:{cancel(){},target:async()=>({working:seq==='work',binding:seq,context:{id:seq,name:'Cut',clips:2},snap:{revision:'rev'}}),
   prepare:async t=>({context:{id:seq},spec:{tool:t,id:t}}),confirm:async t=>{writes.push(t);seq='work';return {context:{id:seq},text:'verified'};}},
  readContext:async()=>({context:{id:seq}}),complete:async()=>completion(null,[call('clear_timeline')])});
 const reply=await service.ask('clear timeline',{chatId:'id',lang:'en'});assert.ok(reply.ticket?.id);assert.equal(reply.status,'Proposed Plan');assert.deepEqual(writes,[]);
 const result=await service.confirm(reply.ticket.id);assert.equal(result.status,'Verified Edit');assert.deepEqual(writes,['duplicate_sequence','clear_timeline']);
 assert.equal(store.load().messages.at(-1).role,'assistant');await service.confirm(reply.ticket.id);assert.equal(writes.length,2);
});

test('read-only, failed or incomplete operations cannot be converted to an unqualified success',async()=>{
 const h=fixture([completion(null,[call('mute_track')])],()=>({toolId:'mute_track',ok:false,status:'Proposed Plan',errorCode:'EDIT_OFF'}));
 assert.equal((await h.run({userText:'Mute track 1'})).status,'Proposed Plan');
 const p=fixture([completion(null,[call('first')]),completion(null,[call('second','two')]),completion('done')],name=>({toolId:name,status:name==='first'?'Verified Edit':'Needs Review',ok:true,result:{}}));
 assert.equal((await p.run({userText:'Mute track 1'})).status,'Verified Edit');
});

test('preserve a verified reply even if the store loses the session before writing the assistant message',async()=>{
 const {createService}=require('../plugin-src/bridge/chat-service.cjs');const store=memory(),append=store.append;
 store.append=(id,msg)=>msg.role==='assistant'?null:append(id,msg);
 const s=createService({actions:{cancel(){}},store,snapshot:()=>({permissions:{allowPaidExternalCredits:true}}),complete:async()=>completion('answer')});
 const reply=await s.ask('What is a tracking shot?',{lang:'en'});assert.equal(reply.reply,'answer');assert.equal(reply.storageError,true);
});
test('large receipts remain valid OpenAI tool-result JSON and do not leak opaque session identifiers',async()=>{
 const h=fixture([completion(null,[call('timeline__summary')]),completion('ok')],()=>({ok:true,status:'Needs Review',toolId:'get_timeline_summary',result:{newSequenceId:'host-private-sequence',text:'x'.repeat(21000)}}));
 await h.run();const raw=h.requests[1].messages.at(-1).content;assert.doesNotThrow(()=>JSON.parse(raw));assert.doesNotMatch(raw,/host-private-sequence/);
});

test('a copy committed before a failed edit remains visible in the user reply',async()=>{
 const h=fixture([completion(null,[call('mute_track')])],()=>({toolId:'mute_track',ok:false,status:'Needs Review',errorCode:'CHAT_UNVERIFIED',result:{workingCopyCreated:true,newSequenceId:'copy'}}));
 const out=await h.run({userText:'Mute track 1'});assert.equal(out.status,'Needs Review');assert.match(out.reply,/working copy/i);
});
