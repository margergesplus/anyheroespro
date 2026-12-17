'use strict';
// Explicit smoke test, never in CI. No tool name or payload comes from the CLI.
// Does not dispatch edits, acknowledge recovery, or print project or file names.
const assert=require('node:assert/strict');
const {createTransport}=require('../plugin-src/bridge/chat-transport.cjs');
async function check(){
 const session=createTransport();
 try{
  const call=session.call;
  const health=await call('get_bridge_telemetry',{});
  console.log('Preflight:',health.healthy,health.blocking&&health.blocking.state);
  if(!health.healthy||health.busyOperations||health.pendingCommands)throw Error('Premiere is busy or disconnected; no host command sent');
  const ready=await call('verify_premiere_connection',{});
  console.log('Connection scope:',ready.overall,ready.backend,ready.components&&ready.components.map(c=>c.code));
  assert.ok(ready.overall==='ready'&&ready.safeCheck&&ready.safeCheck.readOnly===true,'Host is not ready for a guarded read');
  const initial=await call('get_project_info',{});
  const id=initial.activeSequence&&initial.activeSequence.id;
  assert.ok(initial.path&&id,'Open a saved project and active sequence to run this check');
  const guard={expected_project_path:initial.path,expected_cep_target:{backend:'cep',sequence_id:id}};
  const summary=await call('get_timeline_summary',guard);
  const total=await call('get_total_clip_count',guard);
  assert.ok(summary.id===id&&Number.isFinite(summary.durationSeconds)&&total.total===summary.totalClips,'Readbacks disagree');
  console.log('Core: readiness, project identity, guarded timeline and clip count agree.');
  if(!process.argv.includes('--transport-only')){
   const {createService}=require('../plugin-src/bridge/chat-service.cjs');
   const actions=require('../plugin-src/bridge/chat-actions.cjs').createActions({call});
   const service=createService({actions,policy:require('../plugin-src/bridge/chat-policy.cjs'),studio:call});
   for(const q of ['لخّص السيكونس','Find gaps','list_markers','get_sequence_settings','list_sequence_tracks','get_playhead_position','get_total_clip_count','get_sequence_count','get_work_area','get_clip_at_playhead','get_selected_clips','get_version_info','get_offline_media','inspect_edit_readiness']){
    const result=await service.ask(q); if(result.kind!=='result')throw Error('No verified read for '+q+' '+result.text);
    assert.ok(result.context&&result.context.id===id&&!result.spec,'Unexpected target or write proposal');console.log('Read:',q,'OK');
   }
   const proposal=await service.ask('أنشئ نسخة عمل');
   service.cancel();
   console.log('Preview ONLY:',proposal.spec&&proposal.spec.tool==='duplicate_sequence'?'proposal prepared then cancelled':proposal.text);
   assert.ok(proposal.spec&&proposal.spec.tool==='duplicate_sequence'&&proposal.context.id===id,'Working copy preview not verified; nothing confirmed');
  }
  const last=await call('get_project_info',guard);
  assert.ok(initial.path===last.path&&id===last.activeSequence.id&&initial.numSequences===last.numSequences,'Active project or sequence changed');
  const schema=await call('get_tool_schema',{name:'sync_clips_by_audio'},'studio');
  assert.ok(schema.name==='sync_clips_by_audio'&&schema.inputSchema.required.includes('clipFile'),'Studio contract unavailable');
  console.log('Studio: sync contract confirmed. No edits dispatched.');
 }finally{session.close();}
}
check().catch(e=>{console.error('Check stopped:',e.code==='ERR_ASSERTION'?e.message:(e.code||e.message));process.exitCode=1;});
