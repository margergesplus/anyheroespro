'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createActions} = require('../plugin-src/bridge/chat-actions.cjs');

const duplicate = 'duplicate_sequence', checkpoint = 'create_sequence_checkpoint';
const move = 'set_playhead_position', marker = 'add_marker', scale = 'set_clip_scale', volume = 'set_clip_volume';
const original = {id:'src',name:'Cut',videoTracks:1,audioTracks:1,end:10};
const copy = {id:'work',name:'Cut Copy',videoTracks:1,audioTracks:1,end:10};
const guard = {backend:'cep',project_document_id:'private-doc',sequence_id:'src'};
const time = {time_seconds:3};
const here = {time_seconds:'here',name:'مراجعة'};
const clips = ['video','audio'].map(type => ({id:type+'-node',source_id:'private-source',track_id:type+':0',
  start_ticks:'0',end_ticks:'2540160000000',in_ticks:'0',out_ticks:'2540160000000',identity:'host',enabled:true,nested:false}));
const motion = {displayName:'Motion',matchName:'AE.ADBE Motion'};
const level = {displayName:'Volume',matchName:'Internal Volume Stereo'};
const video = {nodeId:'video-node',name:'Private shot',start:0,end:10,mediaType:'Video'};
const audio = {nodeId:'audio-node',name:'Private audio',start:0,end:10,mediaType:'Audio'};

// Model only the external CEP responses. No network, project files, subprocesses or host connection.
function fixture() {
  const h = {clock:1000,active:original,path:'D:\\Private\\Film.prproj',document:'private-doc',
    sequences:[original],revision:'a',selected:[video],markers:[],playhead:1,scale:100,db:0,calls:[],writes:[]};
  async function call(name,args) {
    h.calls.push({name,args});
    const seq = h.active;
    if ([duplicate,checkpoint,'set_active_sequence',move,marker,scale,volume].includes(name)) h.writes.push({name,args});
    if (h.intercept) {
      const value = await h.intercept(name,args);
      if (value !== undefined) return value;
    }
    const isVideo = args.node_id === video.nodeId;
    switch(name) {
      case 'get_project_info': return {path:h.path,numSequences:h.sequences.length,activeSequence:seq};
      case 'inspect_timeline_snapshot': {
        const snapshot={backend:'cep',session_id:'private-session',project_id:h.document,sequence_id:seq.id,
          revision:'sha256:'+h.revision.repeat(64),frame_rate:{numerator:seq.id==='work'&&h.copyRate!==undefined?h.copyRate:25,denominator:1},
          completeness:{clips:!h.truncated},clips,tracks:['video','audio'].map(type=>({id:type+':0',type,index:0,locked:!!h.locked}))};
        return h.wrap ? h.wrap(snapshot) : snapshot;
      }
      case 'get_timeline_summary': return {id:seq.id,name:seq.name,durationSeconds:h.duration||10,totalClips:2,videoTrackCount:1,audioTrackCount:1,
        markerCount:h.markers.length,playheadSeconds:h.playhead,usedMedia:[{name:'Private source'}]};
      case 'list_sequences': return h.sequences.slice();
      case 'list_markers': return h.markers.slice();
      case 'get_timeline_gaps': return {gapCount:3};
      case 'get_offline_media': return {offlineCount:2,items:[{path:h.path}]};
      case 'get_selected_clips': return h.selected;
      case 'get_sequence_settings': return {id:seq.id,frameSizeHorizontal:1920,frameSizeVertical:1080};
      case 'list_sequence_tracks': return [{type:'video'},{type:'audio'}];
      case 'get_playhead_position': return {seconds:h.playhead};
      case 'get_clip_at_playhead': return {clipCount:1,clips:[video]};
      case 'inspect_edit_readiness': return {blockers:[1,2],warnings:[3]};
      case 'get_version_info': return {version:'25.2.3'};
      case 'get_sequence_count': return {count:h.sequences.length};
      case 'get_total_clip_count': return {total:2};
      case 'get_work_area': return {inSeconds:1,outSeconds:8};
      case 'get_clip_properties': return {...(isVideo ? video : audio),isSelected:true,trackIndex:0,
        trackType:isVideo?'video':'audio',effects:[isVideo?motion:level]};
      case 'get_effect_properties': return {effect:isVideo?'Motion':'Volume',matchName:(isVideo?motion:level).matchName,
        builtInComponent:true,trackType:isVideo?'video':'audio',properties:[
          {index:1,displayName:isVideo?'Scale':'Level',value:isVideo?h.scale:0.1,isTimeVarying:!!h.animated},
          {index:3,displayName:'Uniform Scale',value:!h.stretched,isTimeVarying:false}]};
      case 'get_clip_volume': return {volumeDb:h.db};
      case 'can_execute': return {enabled:!h.blocked,reasons:h.blocked?[{code:'TRACK_LOCKED'}]:[],evidenceAgeMs:12,
        state:{sequenceId:seq.id,target:args.arguments.node_id ? {nodeId:args.arguments.node_id,
          trackIndex:0,trackType:args.arguments.node_id===video.nodeId?'video':'audio',startTicks:'0',endTicks:'2540160000000'}:null}};
      case duplicate:
        h.sequences.push(copy);
        if(h.autoActivate) h.active=copy;
        return {duplicated:true,verified:true,originalId:seq.id,id:copy.id,name:copy.name};
      case checkpoint: {
        const saved={...copy,id:'backup',name:'[checkpoint] Cut - checkpoint - 20261025-000000Z'};
        h.sequences.push(saved);
        return {created:true,verified:true,original:seq,checkpoint:saved,originalReactivated:true};
      }
      case 'set_active_sequence': h.active=copy; return {active:true,verified:true,id:copy.id,name:copy.name};
      case move: h.playhead=Math.round(args.time_seconds*25)/25; return {verified:true,outcome:'verified',positionSeconds:h.playhead};
      case marker: h.markers.push({name:args.name,startSeconds:args.time_seconds,guid:'private-marker'});
        return {verified:true,added:true,timeSeconds:args.time_seconds,name:args.name,guid:'private-marker'};
      case scale: h.scale=args.scale; return {verified:true,scale:h.scale,uniformScale:true};
      case volume: h.db=args.volume_db; return {verified:true,volumeDb:h.db,clamped:false};
      default: throw Error('Unexpected call '+name);
    }
  }
  h.actions=createActions({call,now:()=>h.clock});
  h.run=async (name,args={})=>h.actions.confirm((await h.actions.prepare(name,args)).spec.id);
  return h;
}

test('typed reads produce bounded Arabic answers, not host dumps',async()=>{
  const h=fixture();
  const result=await h.actions.inspect();
  assert.deepEqual(result.context,{id:'src',name:'Cut',duration:10,clips:2,videoTracks:1,audioTracks:1,markers:0,playhead:1});
  const reads={get_timeline_summary:'10',get_timeline_gaps:'3',get_offline_media:'2',list_markers:'0',
    get_selected_clips:'1',get_sequence_settings:'1920',list_sequence_tracks:'1',get_playhead_position:'1',
    get_clip_at_playhead:'1',inspect_edit_readiness:'2',get_version_info:'25.2.3',get_sequence_count:'1',get_total_clip_count:'2',get_work_area:'8'};
  for (const name of Object.keys(reads)) {
    const answer=await h.actions.inspect(name);
    assert.match(answer.text,/[\u0600-\u06ff]/);
    assert.ok(answer.text.includes(reads[name]),name);
    assert.doesNotMatch(JSON.stringify(answer),/private|\.prproj|video-node/i);
  }
  assert.deepEqual(h.writes,[]);
});

test('English read, proposal and confirmation preserve guard behavior and concise gap samples',async()=>{
  const h=fixture();
  const en=await h.actions.inspect(undefined,'en');assert.match(en.text,/clips/i);
  h.intercept=n=>n==='get_timeline_gaps'?{gapCount:6,gaps:[1,2,3,4].map(gapStartSeconds=>({gapStartSeconds})),pagination:{nextOffset:4}}:undefined;
  const gaps=await h.actions.inspect('get_timeline_gaps','en');assert.match(gaps.text,/1 s.*2 s.*3 s/);assert.doesNotMatch(gaps.text,/4 s/);assert.match(gaps.text,/first|more/i);
  const {spec}=await h.actions.prepare(move,time,'en');assert.match(spec.title,/playhead/i);
  assert.equal(h.writes.length,0);const result=await h.actions.confirm(spec.id,'en');assert.match(result.text,/playhead/i);
  assert.equal(result.context.playhead,3);
});

test('arbitrary operations, extra fields, invalid args never reach the host',async()=>{
  const h=fixture();
  for (const name of ['execute_extendscript','undo','constructor','__proto__','set_active_sequence',['duplicate_sequence']]) {
    await assert.rejects(h.actions.inspect(name),{code:'UNSUPPORTED'});
    await assert.rejects(h.actions.prepare(name,{}),{code:'UNSUPPORTED'});
  }
  for(const [name,args] of [[move,{time_seconds:'1'}],[move,{time_seconds:NaN}],[marker,{...here,name:'\n'}],
    [marker,{...here,node_id:'x'}],[duplicate,{sequence_id:'other'}],[scale,{scale:0}],[volume,{volume_db:80}],[checkpoint,null]]) {
    await assert.rejects(h.actions.prepare(name,args),{code:'INVALID_ARGUMENT'});
  }
  assert.equal(h.calls.length,0);
});

test('active sequence and saved project required; timeline must be complete for review',async()=>{
  const h=fixture(); h.active=null;
  await assert.rejects(h.actions.prepare(duplicate),{code:'NO_SEQUENCE'});
  h.active=original; h.path=''; await assert.rejects(h.actions.prepare(move,time),{code:'UNSAVED_PROJECT'});
  h.path='D:/Private/test.prproj'; h.truncated=true; await assert.rejects(h.actions.prepare(duplicate));
  h.truncated=false; h.document='undefined'; await assert.rejects(h.actions.prepare(duplicate));
  assert.deepEqual(h.writes,[]);
});

test('consistent wrapped snapshots carry the same guarded identity as direct snapshots',async()=>{
  const h=fixture();
  h.wrap=snapshot=>({snapshot,project_id:snapshot.project_id,sequence_id:snapshot.sequence_id,session_id:snapshot.session_id,
    revision:snapshot.revision,backend:'cep',content_omitted:false});
  const {spec}=await h.actions.prepare(move,time);h.wrap=null;
  assert.equal((await h.actions.confirm(spec.id)).context.playhead,3);
  assert.deepEqual(h.writes[0].args.expected_cep_target,guard);
});

test('inconsistent wrapper or nested identity stops review',async()=>{
  for(const field of ['backend','session_id','project_id','sequence_id','revision']){
    const h=fixture();h.wrap=snapshot=>({...snapshot,snapshot:{...snapshot,[field]:'conflict'}});
    await assert.rejects(h.actions.prepare(move,time),{code:'HOST_UNVERIFIED'});
    assert.equal(h.writes.length,0);
  }
});

test('clone frame grid must be readable and match source before authorizing edits',async()=>{
  for(const copyRate of [30,0,null]){
    const h=fixture();h.copyRate=copyRate;
    await assert.rejects(h.run(duplicate),{code:'HOST_UNVERIFIED'});
    h.copyRate=25;
    await assert.rejects(h.actions.prepare(marker,here),{code:'WORKING_COPY_REQUIRED'});
  }
});

test('non-structural writes must not hide a concurrent structural change',async()=>{
  for(const [tool,args] of [[marker,here],[volume,{volume_db:-2}]]){
    const h=fixture();await h.run(duplicate);h.selected=[audio];
    h.intercept=n=>{if(n===tool)h.revision='b';};
    await assert.rejects(h.run(tool,args),{code:'HOST_UNVERIFIED'});
    await assert.rejects(h.actions.prepare(marker,here),{code:'WORKING_COPY_REQUIRED'});
  }
});

test('only a fresh confirmed intent can move the playhead; arguments and preview are isolated',async()=>{
  const h=fixture(), args={time_seconds:3.009};
  const plan=await h.actions.prepare(move,args);
  assert.match(plan.spec.id,/^[0-9a-f]{32}$/);
  assert.equal(plan.spec.tool,move);
  assert.doesNotMatch(JSON.stringify(plan),/private|\.prproj/i);
  assert.deepEqual(h.writes,[]);
  args.time_seconds=9; plan.context.id='other'; plan.spec.tool='undo';
  const result=await h.actions.confirm(plan.spec.id);
  assert.equal(result.context.playhead,3);
  assert.equal(h.writes[0].args.time_seconds,3.009);
  assert.deepEqual(h.writes[0].args.expected_cep_target,guard);
  assert.equal(h.writes[0].args.expected_project_path,h.path);
  const checks=h.calls.filter(c=>c.name==='can_execute');
  assert.equal(checks.length,2);
  assert.deepEqual(checks[1].args.arguments,{time_seconds:3.009});
  assert.equal(checks[1].args.expected_sequence_id,'src');
  await assert.rejects(h.actions.confirm(plan.spec.id),{code:'STALE_PROPOSAL'});
  assert.equal(h.writes.length,1);
});

for(const change of ['expired','cancelled','project','document','sequence','playhead','revision','denied','replaced','during preflight']) {
  test('no dispatch after '+change,async()=>{
    const h=fixture(), {spec}=await h.actions.prepare(move,time);
    switch(change) {
      case 'expired': h.clock+=121000; break;
      case 'cancelled': h.actions.cancel(); break;
      case 'project': h.path='D:/other.prproj'; break;
      case 'document': h.document='other'; break;
      case 'sequence': h.active=copy; break;
      case 'playhead': h.playhead=2; break;
      case 'revision': h.revision='b'; break;
      case 'denied': h.blocked=true; break;
      case 'replaced': await h.actions.prepare(checkpoint); break;
      case 'during preflight': h.intercept=n=>{if(n==='can_execute')h.actions.cancel();}; break;
    }
    await assert.rejects(h.actions.confirm(spec.id));
    assert.deepEqual(h.writes,[]);
  });
}

test('checkpoint readback requires a newly enumerated sequence and original still active',async()=>{
  const h=fixture(); assert.equal((await h.run(checkpoint)).context.id,'src');
  assert.deepEqual(h.writes.map(w=>w.name),[checkpoint]);
  h.intercept=n=>n===checkpoint?{created:true,verified:true,originalReactivated:true,original,checkpoint:copy}:undefined;
  await assert.rejects(h.run(checkpoint),{code:'HOST_UNVERIFIED'});
});

test('clone activation is only for the new ID; guards target the original until activation',async()=>{
  const h=fixture();
  assert.equal((await h.run(duplicate)).context.id,'work');
  assert.deepEqual(h.writes.map(w=>[w.name,w.args.sequence_id,w.args.expected_cep_target]),[[duplicate,'src',guard],['set_active_sequence','work',guard]]);
  const auto=fixture(); auto.autoActivate=true; await auto.run(duplicate);
  assert.equal(auto.writes.length,1);
});

test('an existing ID, unexpected active sequence, or missing activation readback never authorizes edits',async()=>{
  for(const failure of ['existing','unexpected','activation']) {
    const h=fixture();
    if(failure==='existing') h.sequences.push(copy);
    h.intercept=n=>{
      if(failure==='unexpected' && n===duplicate) h.active={...copy,id:'other'};
      if(failure==='activation' && n==='set_active_sequence') return {verified:true,active:true,id:'work'};
    };
    await assert.rejects(h.run(duplicate),{code:'HOST_UNVERIFIED'});
    h.active=copy; await assert.rejects(h.actions.prepare(marker,here),{code:'WORKING_COPY_REQUIRED'});
    assert.equal(h.writes.length,failure==='activation'?2:1);
  }
});

test('manual copy names do not authorize timeline changes; proof is session and project specific',async()=>{
  const h=fixture(); h.active=copy;
  for(const [name,args] of [[marker,here],[scale,{scale:120}],[volume,{volume_db:-6}]]) {
    await assert.rejects(h.actions.prepare(name,args),{code:'WORKING_COPY_REQUIRED'});
  }
  h.active=original; await h.run(duplicate); h.document='another';
  await assert.rejects(h.actions.prepare(marker,here),{code:'WORKING_COPY_REQUIRED'});
});

test('same name on the nearest 25 fps frame refuses a marker before dispatch',async()=>{
  const h=fixture();await h.run(duplicate);
  h.markers.push({name:'Note',startSeconds:1});
  await assert.rejects(h.run(marker,{name:'Note',time_seconds:1.010}),{code:'INVALID_ARGUMENT'});
  assert.equal(h.writes.length,2);
});

test('marker preview, preflight and dispatch share the exact rounded frame',async()=>{
  const h=fixture();await h.run(duplicate);
  const {spec}=await h.actions.prepare(marker,{name:'Note',time_seconds:1.020},'en');
  assert.match(spec.detail,/1\.04 s/);
  await h.actions.confirm(spec.id);
  const checks=h.calls.filter(c=>c.name==='can_execute'&&c.args.tool_name===marker);
  assert.deepEqual(checks.map(c=>c.args.arguments.time_seconds),[1.04,1.04]);
  assert.equal(h.writes[2].args.time_seconds,1.04);
});

test('marker rounded past a partial last frame never reaches the host',async()=>{
  const h=fixture();h.duration=9.99;await h.run(duplicate);
  await assert.rejects(h.run(marker,{name:'Note',time_seconds:9.989}),{code:'INVALID_ARGUMENT'});
  assert.equal(h.writes.length,2);
});

test('marker here resolves during review, binds current CTI and requires a new matching point',async()=>{
  const h=fixture(); await h.run(duplicate);
  const plan=await h.actions.prepare(marker,here); h.playhead=5;
  await assert.rejects(h.actions.confirm(plan.spec.id));
  assert.equal((await h.run(marker,here)).context.markers,1);
  const write=h.writes[2]; assert.equal(write.args.time_seconds,5);
  assert.equal(write.args.name,here.name); assert.equal(write.args.expected_cep_target.sequence_id,'work');
  h.intercept=n=>n===marker?{verified:true,added:true,name:'B',timeSeconds:6}:undefined;
  await assert.rejects(h.run(marker,{time_seconds:6,name:'B'}),{code:'HOST_UNVERIFIED'});
});

test('single selected video / audio writes bind exact host source, effect and ranges',async()=>{
  const h=fixture(); await h.run(duplicate);
  const plan=await h.actions.prepare(scale,{scale:110});
  assert.doesNotMatch(JSON.stringify(plan),/private|video-node/i);
  await h.actions.confirm(plan.spec.id);
  assert.deepEqual(h.writes[2].args.expected_cep_target.clip,{node_id:'video-node',project_item_id:'private-source',track_type:'video',track_index:0,
    start_ticks:'0',end_ticks:'2540160000000',in_ticks:'0',out_ticks:'2540160000000',
    effect:{match_name:'AE.ADBE Motion',display_name:'Motion',parameter_index:1,parameter_name:'Scale'}});
  h.selected=[audio]; await h.run(volume,{volume_db:-6});
  assert.equal(h.writes[3].args.node_id,'audio-node'); assert.equal(h.writes[3].args.volume_db,-6);
  const plan2=await h.actions.prepare(volume,{volume_db:-2}); h.db=-3;
  await assert.rejects(h.actions.confirm(plan2.spec.id));
  assert.equal(h.writes.length,4);
});

test('selection, automation, track, and preflight ambiguity stop edits',async()=>{
  const h=fixture(); await h.run(duplicate);
  const request=()=>h.actions.prepare(scale,{scale:120});
  for(const selection of [[],[video,audio],[audio]]) {h.selected=selection;await assert.rejects(request());}
  h.selected=[video];
  for(const flag of ['locked','animated','stretched','blocked']) {h[flag]=true;await assert.rejects(request());h[flag]=false;}
  const plan=await request(); h.selected=[]; await assert.rejects(h.actions.confirm(plan.spec.id));
  h.selected=[video]; h.intercept=n=>n==='can_execute'?{enabled:true,reasons:[],state:{sequenceId:'work',target:null}}:undefined;
  await assert.rejects(request()); assert.equal(h.writes.length,2);
});

test('verified identity may only reconcile a transport warning with independent readback',async()=>{
  const h=fixture(); h.intercept=n=>{
    if(n!==duplicate) return;
    h.sequences.push(copy); h.active=copy;
    throw Object.assign(Error('receipt'),{code:'CHAT_UNVERIFIED',data:{verified:true,duplicated:true,originalId:'src',id:'work',name:'Cut Copy'}});
  };
  assert.equal((await h.run(duplicate)).context.id,'work');
  assert.equal(h.writes.length,1);
});

test('inconsistent or incomplete write receipts never retry or report success',async()=>{
  for(const fault of ['timeout','inconclusive','false readback','no receipt']) {
    const h=fixture(); const {spec}=await h.actions.prepare(move,time);
    h.intercept=n=>{
      if(n!==move) return;
      if(fault==='timeout') throw Error('Private host details');
      if(fault==='inconclusive') throw Object.assign(Error(),{code:'CHAT_UNVERIFIED',data:{verified:true,recoveryRequired:true}});
      if(fault==='no receipt') return null;
      return {verified:true,positionSeconds:3};
    };
    await assert.rejects(h.actions.confirm(spec.id),{code:'HOST_UNVERIFIED'});
    await assert.rejects(h.actions.confirm(spec.id)); assert.equal(h.writes.length,1);
  }
});

const clear='clear_timeline',remove='remove_from_timeline';
async function clearFixture(){
  const h=fixture();await h.run(duplicate);h.calls=[];h.writes=[];
  h.remaining=clips.map((c,i)=>({...c,linked_ids:[clips[1-i].id]}));h.removals=[];
  h.wrap=s=>({...s,schema_version:1,session_id:h.session||s.session_id,
    completeness:{...s.completeness,links:true,locks:true},clips:structuredClone(h.remaining),
    pagination:{offset:0,total:h.remaining.length,next_offset:null}});
  h.intercept=(n,a)=>{
    if(n==='get_timeline_summary')return {...h.active,totalClips:h.remaining.length,videoTrackCount:1,audioTrackCount:1,
      durationSeconds:h.remaining.length?10:0,markerCount:0,playheadSeconds:0};
    if(n!==remove)return;
    h.removals.push(a);const index=h.removals.length;
    const receipt={removed:true,verified:true,removedClipIds:[a.node_id],linkedPartnersRemoved:0};
    if(!h.noop){h.remaining=h.remaining.filter(c=>c.id!==a.node_id).map(c=>({...c,linked_ids:[]}));h.revision=index===1?'b':'c';}
    if(h.afterRemove)h.afterRemove(index,receipt);
    return receipt;
  };
  return h;
}
test('clear requires the confirmed session copy, exact non-ripple targets, separate keys and final empty readback',async()=>{
  const original=fixture();await assert.rejects(original.actions.prepare(clear),{code:'WORKING_COPY_REQUIRED'});
  await assert.rejects(original.actions.prepare(clear,{node_id:'x'}),{code:'INVALID_ARGUMENT'});
  await assert.rejects(original.actions.prepare(remove,{node_id:'x'}),{code:'UNSUPPORTED'});
  const h=await clearFixture();const {spec}=await h.actions.prepare(clear,{},'en');
  assert.equal(spec.tool,clear);assert.match(spec.detail,/Cut Copy/);assert.match(spec.detail,/1 video.*1 audio/i);
  assert.doesNotMatch(JSON.stringify(spec),/private|node|prproj/i);assert.equal(h.removals.length,0);
  const result=await h.actions.confirm(spec.id);assert.equal(result.context.clips,0);assert.match(result.text,/0/);
  assert.equal(h.removals.length,2);assert.equal(new Set(h.removals.map(a=>a.idempotency_key)).size,2);
  assert.deepEqual(new Set(h.removals.map(a=>a.node_id)),new Set(['audio-node','video-node']));
  for(const a of h.removals){
    const type=a.node_id.split('-')[0];assert.equal(a.ripple,false);assert.equal(a.include_linked,false);
    assert.equal(a.expected_project_path,h.path);assert.ok(a.idempotency_key);
    assert.deepEqual(a.expected_cep_target,{...guard,sequence_id:'work',clip:{node_id:a.node_id,project_item_id:'private-source',
      track_type:type,track_index:0,start_ticks:'0',end_ticks:'2540160000000',in_ticks:'0',out_ticks:'2540160000000'}});
    assert.ok(h.calls.some(c=>c.name==='can_execute'&&c.args.tool_name===remove&&c.args.arguments.node_id===a.node_id));
  }
  await assert.rejects(h.actions.confirm(spec.id),{code:'STALE_PROPOSAL'});
  await assert.rejects(h.actions.prepare(clear),{code:'TIMELINE_EMPTY'});
});
test('clear refuses locked or unknown tracks, incomplete snapshots, oversized or changed targets and stale confirmation',async()=>{
  const h=await clearFixture();h.locked=true;await assert.rejects(h.actions.prepare(clear),{code:'TRACK_LOCKED'});
  for(const change of [w=>w.truncated=true,w=>w.clock+=90000,w=>w.session='changed',w=>w.active=original,w=>w.document='changed',
    w=>w.remaining[1].id=w.remaining[0].id,w=>w.remaining[1].in_ticks='10',w=>w.remaining[0].track_id='foo',w=>w.blocked=true,w=>w.actions.cancel()]){
    const w=await clearFixture();const {spec}=await w.actions.prepare(clear);change(w);
    await assert.rejects(w.actions.confirm(spec.id),undefined,String(change));assert.equal(w.removals.length,0);
  }
  const big=await clearFixture();big.remaining=Array.from({length:1001},(_,i)=>({...clips[0],id:String(i),linked_ids:[]}));
  await assert.rejects(big.actions.prepare(clear),{code:'CLEAR_LIMIT'});
});
test('clear stops after the first inconsistent or uncertain write, never retries and invalidates working proof',async()=>{
  for(const change of [(h,r)=>r.removedClipIds=['someone-else'],(h,r)=>r.linkedPartnersRemoved=1,(h,r)=>r.verified=false,
    h=>h.remaining.push({...h.remaining[0],id:'extra'}),h=>h.session='new',h=>h.locked=true,h=>h.actions.cancel(),h=>h.clock+=90000,
    h=>{throw Object.assign(Error('lost'),{code:'CHAT_TIMEOUT'});},h=>h.remaining[0].out_ticks='1000']){
    const h=await clearFixture();const {spec}=await h.actions.prepare(clear);
    h.afterRemove=(_,r)=>change(h,r);
    await assert.rejects(h.actions.confirm(spec.id),{code:'HOST_UNVERIFIED'},String(change));
    assert.equal(h.removals.length,1);await assert.rejects(h.actions.confirm(spec.id),{code:'STALE_PROPOSAL'});
    assert.ok(h.calls.slice(h.calls.findIndex(x=>x.name===remove)+1).some(x=>x.name==='inspect_timeline_snapshot'));
  }
  const h=await clearFixture();h.noop=true;await assert.rejects(h.run(clear),{code:'HOST_UNVERIFIED'});assert.equal(h.removals.length,1);
  await assert.rejects(h.actions.prepare(clear),{code:'WORKING_COPY_REQUIRED'});
});
test('recovery signals remain visible across write and verification boundaries',async()=>{
  const h=await clearFixture();h.afterRemove=()=>{throw Object.assign(Error('private'),{code:'CHAT_RECOVERY'});};
  await assert.rejects(h.run(clear),{code:'CHAT_RECOVERY'});assert.equal(h.removals.length,1);
  const d=fixture();d.intercept=n=>{if(n===duplicate)throw Object.assign(Error('private'),{code:'CHAT_RECOVERY'});};
  await assert.rejects(d.run(duplicate),{code:'CHAT_RECOVERY'});
});

test('agent target exposes working proof only for the active, verified session binding',async()=>{
 const h=fixture();assert.equal((await h.actions.target()).working,false);await h.run(duplicate);
 assert.equal((await h.actions.target()).working,true);h.document='other';assert.equal((await h.actions.target()).working,false);
});
