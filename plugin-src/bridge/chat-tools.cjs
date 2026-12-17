'use strict';
const {randomBytes}=require('crypto');
const director=require('./chat-director.cjs'),view=require('./view.cjs'),map=require('./montage-map.json');
const rows=require('./catalog.json').tools.concat(view.extraTools());
const catalog=new Map(rows.map(t=>[t.name,{...t,engine:t.engine||'core'}]));
const readNames=('get_timeline_summary get_timeline_gaps list_markers get_offline_media get_selected_clips get_sequence_settings list_sequence_tracks get_playhead_position get_clip_at_playhead inspect_edit_readiness get_version_info get_sequence_count get_total_clip_count get_work_area').split(' ');
const typed={duplicate_sequence:{},create_sequence_checkpoint:{},clear_timeline:{},add_marker:{time_seconds:{type:['number','string']},name:{type:'string'}},set_playhead_position:{time_seconds:{type:'number'}},split_clip:{time_seconds:{type:'number'}},set_clip_scale:{scale:{type:'number'}},set_clip_volume:{volume_db:{type:'number'}}};
const plan='Proposed Plan',verified='Verified Edit',applied='Applied Edit',review='Needs Review',failed='Failed / Unsupported';
const catastrophic=/^(?:clear_timeline|close_project|delete_sequence|close_sequence|delete_bin|delete_(?:multiple_)?project_items?|delete_track|delete_preview_files|consolidate_.+|remove_selected_clips|delete_marker|remove_from_timeline)$/;
const projectWide=/^(?:.*_project_item.*|.*_bin|.*_metadata.*|.*_proxy|.*_proxies|set_workspace|set_footage_interpretation|set_override_.*|create_sequence.*|create_smart_bin|move_items_to_bin|set_item_in_out|clear_item_in_out|set_graphics_white_luminance|set_transcode_on_ingest|set_scratch_disk_path|manage_project_context|refresh_media|set_color_label)$/;
const advanced=/^(?:execute_extendscript|evaluate_expression|call_extension_action|open_extension|export_.*|encode_.*|.*_to_render_queue|start_batch_encode|import_.*|apply_after_effects_.*|apply_send_clip_.*|set_xmp_metadata|manage_proxies|set_offline|relink_media|replace_clip_media)$/;
// These would override the session/target guard or recover/undo independent edits.
const prohibited=new Set(['invoke_tool','acknowledge_operation_recovery','undo','redo','multiple_undo','set_active_sequence','open_project','create_project','apply_edit_plan','apply_extended_edit_plan','apply_scene_review_workflow','apply_spot_workflow_plan','apply_stacked_camera_edit']);
const id=()=>randomBytes(16).toString('hex');
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const own=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);
const fail=code=>{throw Object.assign(Error(code),{code});};
const ensure=(value,code='INVALID_ARGUMENT')=>{if(!value)fail(code);};
const answer=(toolId,status,result,verification='')=>({ok:true,toolId,status,verification,result});
const negative=(toolId,code,status=failed)=>({ok:false,toolId,status,verification:'',errorCode:code,error:code});
const schema=(properties={},required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const string={type:'string'},nativeArgs={type:'object',additionalProperties:true};
const route=schema({toolName:string,arguments:nativeArgs,reason:string},['toolName']);
const check=opts=>{if(opts.signal?.aborted)fail('TASK_CANCELLED');};
function safeInput(input){
 ensure(obj(input));
 const raw=JSON.stringify(input,(k,v)=>{
   ensure(!['__proto__','prototype','constructor','expected_cep_target','expected_project_path','idempotency_key','confirmation_token','confirmDestructive','approved_workspace_path'].includes(k));
   ensure(!['function','undefined','symbol'].includes(typeof v)&&(typeof v!=='number'||Number.isFinite(v)));return v;
 });
 ensure(raw.length<=128000);return JSON.parse(raw);
}
function restrictedInputs(v){
 if(typeof v==='string')return director.isPrivate(v);
 return !!v&&typeof v==='object'&&Object.entries(v).some(([k,x])=>/(?:path|paths|file|files|folder|directory|script|expression)$/i.test(k)||restrictedInputs(x));
}
function publicResult(v,depth=0){
 if(depth>=8)return '[bounded]';
 if(typeof v==='string')return director.isPrivate(v)?'[private]':v.slice(0,2500);
 if(Array.isArray(v))return v.slice(0,60).map(x=>publicResult(x,depth+1));
 if(!obj(v))return v;
 const out={};for(const [k,x] of Object.entries(v).slice(0,80)){
  if(/(?:path|secret|password|credential|authorization|token|base64|private.?key|api.?key|script|__proto__|constructor|prototype)/i.test(k))continue;
  out[k]=publicResult(x,depth+1);
 }
 return out;
}
function validate(args,s){
 ensure(obj(args));
 for(const k of s.required||[])ensure(own(args,k));
 for(const [k,v] of Object.entries(args)){
  const p=s.properties?.[k];if(!p){ensure(s.additionalProperties!==false);continue;}
  if(p.type)ensure([].concat(p.type).some(t=>t==='integer'?Number.isInteger(v):t==='array'?Array.isArray(v):t==='object'?obj(v):typeof v===t));
  if(p.enum)ensure(p.enum.includes(v));
  if(typeof v==='number')ensure(!(v<p.minimum||v>p.maximum));
 }
}
function createRegistry(deps){
 const {actions,transport}=deps,registry=new Map(),names=new Map();
 const snapshot=()=>deps.snapshot?.()||deps.shared?.getSnapshot?.()||{};
 let pending=null,ownerChat=null,ownerBinding=null,running=false;
 function registerTool(spec){
  const key=spec?.id?.replace(/\./g,'__');
  ensure(key&&/^[a-zA-Z0-9_-]{1,64}$/.test(key)&&!names.has(key)&&!registry.has(spec.id));
  registry.set(spec.id,{...spec,inputSchema:spec.inputSchema||schema()});names.set(key,spec.id);
 }
 const listTools=()=>Array.from(registry.values(),({id,description,inputSchema})=>({id,description,inputSchema}));
 const getOpenAITools=()=>listTools().map(t=>({type:'function',function:{name:t.id.replace(/\./g,'__'),description:t.description,parameters:t.inputSchema}}));
 const resolveToolIdFromOpenAIName=n=>names.get(n)||(registry.has(n)?n:null);
 for(const n of readNames)registerTool({id:n,description:catalog.get(n)?.description||n,read:true});
 for(const [n,props] of Object.entries(typed))registerTool({id:n,inputSchema:schema(props),description:n==='clear_timeline'?'Clear all timeline clips only on a working copy, after explicit review.':n==='split_clip'?'Split one selected clip at timeline seconds.':catalog.get(n)?.description||n,typed:true});
 registerTool({id:'timeline.summary',description:'Active timeline duration, tracks and clip counts.',read:true});
 registerTool({id:'captions.status',description:'Count captions held by the current panel for this sequence.',read:true});
 registerTool({id:'montage.open_mode',description:'Open a native editing workspace. Does not run a montage.',inputSchema:schema({modeId:{type:'string',enum:director.modeIds}})});
 registerTool({id:'premiere.search_tools',description:'Search the full Core and Studio catalog for a tool name, live argument schema and restrictions.',inputSchema:schema({query:string,limit:{type:'integer',minimum:1,maximum:20}},['query'])});
 registerTool({id:'premiere.call_tool',description:'Use a catalog tool by exact name. Supply only business arguments; never supply guards or approvals.',inputSchema:route});
 registerTool({id:'premiere.read_resource',description:'Read one premiere:// or config:// resource provided by Core.',inputSchema:schema({uri:string})});
 registerTool({id:'premiere.batch',description:'Run up to eight ordered named calls. Stops on error, ticket or target change.',inputSchema:schema({steps:{type:'array',items:route,minItems:1,maxItems:8}})});
 async function search({query,limit=8},opts){
  const terms=query.toLowerCase().trim().slice(0,120).split(/[ _-]+/).filter(Boolean);
  const ranking=Array.from(catalog.values(),t=>{
    const text=(t.description+' '+(map.tools[t.name]?.roleAr||'')).toLowerCase();
    return {t,score:!terms.length?1:t.name===query?999:terms.reduce((n,w)=>n+(t.name.includes(w)?10:text.includes(w)?1:0),0)};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit);
  const tools=[];
  for(const {t} of ranking){
   check(opts);let live;
   try{live=await transport.describe(t.name,t.engine);}catch(e){if(e.code==='CHAT_RECOVERY'||e.code==='CHAT_SECURITY_BLOCKED')throw e;}
   const fallback=map.tools[t.name]?.run;
   const raw=live?.inputSchema||{required:fallback?.required,properties:fallback?.inputs};
   const properties=Object.fromEntries(Object.entries(raw.properties||{}).filter(([k])=>!['expected_project_path','expected_cep_target','idempotency_key'].includes(k)));
   tools.push({name:t.name,description:t.description,engine:t.engine,authority:t.authority,available:!!live,gate:fallback?.gate,
     ticket:catastrophic.test(t.name),inputSchema:{type:'object',properties,required:raw.required||[]}});
  }
  return {total:catalog.size,tools};
 }
 function permitted(){return snapshot().permissions?.fullEditingAccess===true;}
 async function ready(opts){
   check(opts);ensure(permitted(),'EDIT_OFF');
   if(deps.health){
     const h=await deps.health();
     if(h?.recoveryRequired||h?.shared?.recoveryRequired||h?.reason==='abandoned_process_lease')fail('CHAT_RECOVERY');
     ensure(h?.healthy===true&&!h.busyOperations&&!h.pendingCommands,'HOST_BLOCKED');
   }
   check(opts);
 }
 async function target(opts){
   const s=await actions.target();check(opts);
   ensure(opts.targetSequenceId&&s.context.id===opts.targetSequenceId,'SEQUENCE_CHANGED_ABORT');return s;
 }
 async function withLock(s,opts,run,copy=false){
   const shared=deps.shared; // loaded after the chat adapter in the CEP shell
   ensure(typeof shared?.withTimelineLock==='function','LOCK_UNAVAILABLE');
   return shared.withTimelineLock('anyheroes.chat.agent',s.context.id,async lock=>{
    const assert=async()=>{check(opts);ensure(permitted(),'EDIT_OFF');await lock.assertSequenceUnchanged();check(opts);};
    await assert();const live=await target(opts);
    ensure(live.binding===s.binding&&live.snap.revision===s.snap.revision,'SEQUENCE_CHANGED_ABORT');
    const result=await run(assert);
    if(!copy)await assert();
    return result;
   });
 }
 async function runTyped(name,args,s,opts){
   return withLock(s,opts,async assert=>{
     const p=await actions.prepare(name,args,opts.lang);
     ensure(p.context.id===s.context.id&&p.spec.tool===name,'SEQUENCE_CHANGED_ABORT');
     await assert();const out=await actions.confirm(p.spec.id,opts.lang);
     ensure(out?.context?.id&&out.text,'HOST_UNVERIFIED');return out;
   },name==='duplicate_sequence');
 }
 async function mutate(name,args,opts,s,typedTool,spec){
   const original=s,chat=opts.chatId||'session';let nextId;
   if(name==='duplicate_sequence'||!s.working||ownerChat!==chat||ownerBinding!==s.binding){
     const out=await runTyped('duplicate_sequence',{},s,opts);
     ensure(out.context.id!==s.context.id,'HOST_UNVERIFIED');
     opts.progress.newSequenceId=out.context.id;
     opts={...opts,targetSequenceId:out.context.id};s=await target(opts);
     ensure(s.working,'HOST_UNVERIFIED');ownerBinding=s.binding;ownerChat=chat;nextId=s.context.id;
     if(name==='duplicate_sequence')return answer(name,verified,{text:out.text,newSequenceId:nextId},'Working copy verified');
   }
   check(opts);ensure(s.working&&ownerBinding===s.binding&&ownerChat===chat,'SEQUENCE_CHANGED_ABORT');
   if(typedTool){
     const out=await runTyped(name,args,s,opts);
     return answer(name,verified,{text:out.text,...(nextId?{newSequenceId:nextId}:{})},'Typed handler and independent postcondition checks');
   }
   const engine=spec.engine,guard={...s.guard,expected_cep_target:{...s.guard.expected_cep_target}};
   // Never target the previous sequence or reuse its node IDs. Resolve a clip on
   // the proven duplicate only when its source and complete ranges match uniquely.
   args={...args};
   for(const k of ['sequence_id','sequenceId'])if(own(args,k)){
    ensure(args[k]===original.context.id,'SEQUENCE_CHANGED_ABORT');args[k]=s.context.id;
   }
   if(nextId)for(const k of ['node_id','clipId'])if(own(args,k)){
    const previous=original.snap.clips.find(c=>c.id===args[k]);
    const found=s.snap.clips.filter(c=>c.identity==='host'&&['source_id','track_id','start_ticks','end_ticks','in_ticks','out_ticks'].every(key=>previous&&previous[key]===c[key]));
    ensure(found.length===1,'PREFLIGHT_FAILED');args[k]=found[0].id;
   }
   if(args.node_id!==undefined){
    const clips=s.snap.clips.filter(c=>c.id===args.node_id);const clip=clips[0],track=s.snap.tracks.find(t=>t.id===clip?.track_id);
    ensure(clips.length===1&&clip.identity==='host'&&track?.locked===false,'PREFLIGHT_FAILED');
    guard.expected_cep_target.clip={node_id:clip.id,project_item_id:clip.source_id,track_index:track.index,track_type:track.type,
      start_ticks:clip.start_ticks,end_ticks:clip.end_ticks,in_ticks:clip.in_ticks,out_ticks:clip.out_ticks};
   }
   const data=await withLock(s,opts,async assert=>{
     const input=engine==='core'?{...args,...guard,idempotency_key:id()}:args;
     const r=await transport.invoke(name,input,engine,true,{signal:opts.signal,advanced:opts.advanced,beforeDispatch:assert});
     ensure(r&&r.verified!==false&&!r.error&&!r.recoveryRequired,'HOST_UNVERIFIED');return r;
   });
   const after=await target(opts);ensure(after.binding===s.binding,'HOST_UNVERIFIED');
   const changed=after.snap.revision!==s.snap.revision;
   // A changed revision is structural evidence, not proof of a requested field.
   return answer(name,applied,{...publicResult(data),...(nextId?{newSequenceId:nextId}:{})},
     changed?'Host receipt and sequence revision changed; no render proof':'Host receipt, identity rechecked; field not independently observed');
 }
 async function routeTool(name,args,opts,approved){
   check(opts);const typedTool=own(typed,name),spec=catalog.get(name);
   ensure(typedTool||spec,'CHAT_DENIED');
   ensure(!prohibited.has(name)&&spec?.status!=='blocked','CHAT_DENIED');
   const limited=advanced.test(name)||['filesystem','export','unsafe-script'].includes(spec?.authority)||restrictedInputs(args);
   ensure(!limited||opts.advanced===true,'ADVANCED_REQUIRED');
   if(typedTool)validate(args,schema(typed[name]));
   const write=typedTool||spec.authority!=='inspect'||limited||args.apply===true||args.start_if_missing===true;
   if(!write&&readNames.includes(name)&&!Object.keys(args).length){
    const out=await actions.inspect(name,opts.lang);
    if(opts.targetSequenceId)ensure(out.context.id===opts.targetSequenceId,'SEQUENCE_CHANGED_ABORT');
    return answer(name,review,{text:out.text},'Current host read');
   }
   if(!write){
     const data=await transport.invoke(name,args,spec.engine,false,{signal:opts.signal});
     return answer(name,review,publicResult(data),'Current host read');
   }
   if(!permitted()||opts.allowMutation===false)return negative(name,'EDIT_OFF',plan);
   if(typedTool&&(opts.userText||name==='clear_timeline'))ensure(director.matchesEdit(name,args,opts.userText),'CHAT_DENIED');
   if(args.sequence_id!==undefined||args.sequenceId!==undefined)ensure((args.sequence_id??args.sequenceId)===opts.targetSequenceId,'SEQUENCE_CHANGED_ABORT');
   await ready(opts);
   if(!typedTool){
    const live=await transport.describe(name,spec.engine);
    validate(args,{...live.inputSchema,additionalProperties:false});
   }
   const s=await target(opts);
   const node=args.node_id??args.clipId;
   if(node!==undefined)ensure(s.snap.clips.some(c=>c.id===node&&c.identity==='host'),'PREFLIGHT_FAILED');
   if(approved)ensure(approved.binding===s.binding&&approved.revision===s.snap.revision,'STALE_PROPOSAL');
   if(!approved&&(catastrophic.test(name)||!typedTool&&projectWide.test(name)||limited||map.tools[name]?.run?.gate==='guarded')){
    const ticket={id:id(),toolId:name,title:opts.lang==='en'?'Review destructive action':'راجع الإجراء الحساس',
      detail:`${name} · ${s.context.name} · ${name==='clear_timeline'?s.context.clips:JSON.stringify(publicResult(args)).slice(0,350)}`};
    pending={id:ticket.id,name,args,opts:{...opts},binding:s.binding,revision:s.snap.revision,time:Date.now()};
    return {...negative(name,'CONFIRMATION_REQUIRED',plan),ticket};
   }
   const progress={};
   try{return await mutate(name,args,{...opts,progress},s,typedTool,spec);}
   catch(error){
    const result=failure(name,error);
    if(progress.newSequenceId){
      result.status=review;result.result={workingCopyCreated:true,newSequenceId:progress.newSequenceId};
      result.verification='Working copy verified; requested edit did not fully verify.';
    }
    return result;
   }
 }
 async function dispatch(toolId,input,opts){
  check(opts);const spec=registry.get(toolId);ensure(spec,'CHAT_DENIED');
  const args=safeInput(input);validate(args,spec.inputSchema);
  if(toolId==='premiere.search_tools')return answer(toolId,review,await search(args,opts),'Local catalog and live schemas');
  if(toolId==='premiere.read_resource'){
   ensure(/^(?:premiere|config):\/\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(args.uri),'CHAT_DENIED');
   return answer(toolId,review,publicResult(await transport.readResource(args.uri)),'Core resource');
  }
  if(toolId==='premiere.batch'){
   ensure(args.steps.length&&args.steps.length<=8);
   const steps=[];let targetSequenceId=opts.targetSequenceId;
   for(const step of args.steps){
     validate(step,route);const r=await dispatch('premiere.call_tool',step,{...opts,targetSequenceId});
     steps.push(r);if(!r.ok)return {...r,steps};if(r.result?.newSequenceId)targetSequenceId=r.result.newSequenceId;
   }
   return answer(toolId,steps[steps.length-1].status,{steps,...(targetSequenceId!==opts.targetSequenceId?{newSequenceId:targetSequenceId}:{})},'Ordered receipts, not atomic');
  }
  if(toolId==='premiere.call_tool')return routeTool(args.toolName,args.arguments===undefined?{}:safeInput(args.arguments),opts);
  if(toolId==='montage.open_mode'){
   ensure(typeof deps.openMode==='function','CHAT_UNAVAILABLE');ensure(await deps.openMode(args.modeId)!==false,'CHAT_UNAVAILABLE');return answer(toolId,review,{modeId:args.modeId},'Navigation only');
  }
  if(toolId==='captions.status'){
   const s=snapshot(),match=!!opts.targetSequenceId&&s.sequenceId===opts.targetSequenceId;
   return answer(toolId,review,{matched:match,cues:match&&Array.isArray(s.captions)?s.captions.length:0},'Panel memory only');
  }
  if(spec.execute){ensure(spec.read===true||spec.annotations?.readOnlyHint===true,'CHAT_DENIED');return answer(toolId,review,publicResult(await spec.execute(args,opts)),'Registered read');}
  return routeTool(toolId==='timeline.summary'?'get_timeline_summary':toolId,args,opts);
 }
 function failure(name,error){
   let code=error?.code;
   if(!/^[A-Z][A-Z_]{1,60}$/.test(code||''))code='CHAT_UNAVAILABLE';
   if(['CHAT_RECOVERY','HOST_RECOVERY_REQUIRED'].includes(code)){code='CHAT_RECOVERY';deps.onRecovery?.('HOST_RECOVERY_REQUIRED');}
   if(code==='CHAT_SECURITY_BLOCKED')deps.onSecurity?.(code);
   const unsure=['CHAT_UNVERIFIED','HOST_UNVERIFIED','CHAT_TIMEOUT','CHAT_RECOVERY','SEQUENCE_CHANGED_ABORT'].includes(code);
   if(unsure||code==='CHAT_SECURITY_BLOCKED'){ownerChat=ownerBinding=null;actions?.forgetWorking?.();}
   return {...negative(name,code,unsure?review:code==='EDIT_OFF'?plan:failed),mutation:true};
 }
 async function execute(toolId,args={},opts={}){
   if(running)return negative(toolId,'BUSY');running=true;pending=null;
   try{return await dispatch(toolId,args,opts);}catch(e){return failure(toolId,e);}finally{running=false;}
 }
 async function confirm(ticketId){
   const p=pending;pending=null;
   if(running||!p||p.id!==ticketId||Date.now()-p.time>=90000||Date.now()<p.time)return negative('confirm','STALE_PROPOSAL');
   running=true;
   try{return await routeTool(p.name,p.args,p.opts,p);}catch(e){return failure(p.name,e);}finally{running=false;}
 }
 function cancel(){pending=null;actions?.cancel?.();}
 return {registerTool,listTools,getOpenAITools,resolveToolIdFromOpenAIName,execute,confirm,cancel};
}
module.exports={createRegistry};
