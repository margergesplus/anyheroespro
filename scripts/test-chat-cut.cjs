'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createActions}=require('../plugin-src/bridge/chat-actions.cjs');
const split='split_clip', preview='preview_extended_edit_plan', duplicate='duplicate_sequence';
const ticks=n=>String(Math.round(n*254016000000));
const revision=c=>'sha256:'+c.repeat(64);
const input={time_seconds:4.021};
const source={id:'source',name:'Scene'},copy={id:'work',name:'Scene copy'};
const path='D:\\private\\Scene.prproj';
const args={time_seconds:4.04,track_index:1,track_type:'video'};
const guard={expected_project_path:path,expected_cep_target:{backend:'cep',sequence_id:'work',project_document_id:'doc',
  clip:{node_id:'private-node',track_type:'video',track_index:1,project_item_id:'media',start_ticks:ticks(2),end_ticks:ticks(7),in_ticks:ticks(10),out_ticks:ticks(15)}}};
const data={split:true,verified:true,timelineVerified:true,atSeconds:4.04,requestedSeconds:4.04,trackIndex:1,trackType:'video',splitClipCount:1,keyframeSemantics:'unverified'};
const effects=[{matchName:'AE.ADBE Motion',displayName:'Motion'},{matchName:'AE.ADBE Opacity',displayName:'Opacity'}];
// Core 1.33's CEP snapshot does NOT enumerate effects or transitions. Those require
// the component reads and native extended preview; the split preflight has no node_id.
async function fixture(work=true){
  const target={id:'private-node',identity:'host',source_id:'media',track_id:'video:1',linked_ids:[],effects:[],
    start_ticks:ticks(2),end_ticks:ticks(7),in_ticks:ticks(10),out_ticks:ticks(15),source_duration_ticks:null,
    reversed:false,speed:{numerator:1,denominator:1},enabled:true,nested:false};
  const h={active:source,sequences:[source],clock:100,path,calls:[],selected:[{nodeId:target.id,start:2,end:7,duration:5,mediaType:'Video'}],
    effects,receipt:data,snap:{schema_version:1,backend:'cep',session_id:'session',project_id:'doc',sequence_id:'source',
      revision:revision('a'),display_start_ticks:'0',frame_rate:{numerator:25,denominator:1},
      tracks:['video','video','audio'].map((type,i)=>({id:type+':'+(i%2),type,index:i%2,locked:false,muted:false,targeted:false,sync_locked:null})),
      clips:[target,{...target,id:'other',track_id:'video:0',source_id:'media2'}],markers:[],transitions:[],
      completeness:{clips:true,links:true,locks:true,effects:false,markers:false,transitions:false},pagination:{offset:0,total:2,next_offset:null}}};
  async function call(name,a){
    h.calls.push({name,args:structuredClone(a)});
    const s=h.snap;
    switch(name){
      case 'get_project_info':return {path:h.path,activeSequence:h.active,numSequences:h.sequences.length};
      case 'inspect_timeline_snapshot':return structuredClone(s);
      case 'get_timeline_summary':return {...h.active,durationSeconds:7,totalClips:s.clips.length,videoTrackCount:2,audioTrackCount:1,markerCount:0,playheadSeconds:3};
      case 'list_sequences':return h.sequences.slice();
      case duplicate:
        h.active=copy;h.sequences.push(copy);s.sequence_id=copy.id;
        return {...copy,duplicated:true,verified:true,originalId:source.id};
      case 'get_selected_clips':return h.selected;
      case 'get_clip_properties':return {...h.selected[0],trackType:h.type||'video',trackIndex:h.type?0:1,isSelected:true,
        inPoint:10,outPoint:15,isSpeedReversed:false,effects:h.effects,...h.props};
      case 'get_effect_properties':{
        const effect=h.effects.find(e=>e.matchName===a.effect_name);
        return {effect:effect.displayName,matchName:effect.matchName,builtInComponent:true,trackType:h.type||'video',
          properties:[{index:0,displayName:'Level',isTimeVarying:h.animated===effect.matchName,value:1}]};
      }
      case 'can_execute':return {enabled:!h.denied,evidenceAgeMs:1,reasons:[],state:{sequenceId:h.active.id,target:a.arguments.node_id?{
        nodeId:target.id,trackType:h.type||'video',trackIndex:h.type?0:1,startTicks:ticks(2),endTicks:ticks(7)}:null}};
      case preview:
        if(h.transition)throw Object.assign(Error('sensitive transition'),{code:'CHAT_REFUSED'});
        if(h.cancelDuringPreview)h.actions.cancel();
        if(h.onPreview)h.onPreview();
        return {confirmation_token:'private-token',expires_seconds:600,snapshot_revision:s.revision,steps:a.plan.steps,
          experimental_routes:[split],atomic:false,...h.preview};
      case split:{
        const left={...target,end_ticks:ticks(4.04),out_ticks:ticks(12.04)};
        const right={...target,id:'new-node',start_ticks:ticks(4.04),in_ticks:ticks(12.04)};
        s.clips.splice(0,1,left,right);s.pagination.total++;s.revision=revision('b');
        if(h.after)h.after(s);
        if(h.error)throw Object.assign(Error('sensitive'),h.error);
        return h.receipt;
      }
      default:throw Error('Unexpected route: '+name);
    }
  }
  h.actions=createActions({call,now:()=>h.clock});
  h.prepare=()=>h.actions.prepare(split,input,'en');
  h.by=n=>h.calls.filter(c=>c.name===n);
  if(work)await h.actions.confirm((await h.actions.prepare(duplicate)).spec.id);
  h.calls=[];
  return h;
}

test('split shows the reviewed frame on the working copy and dispatches the exact guarded native route once',async()=>{
  const h=await fixture(),{spec}=await h.prepare();
  assert.equal(spec.tool,split);assert.match(spec.title,/split/i);assert.match(spec.detail,/V2/);assert.match(spec.detail,/4\.04 s/);
  assert.match(spec.title+spec.detail,/experimental/i);assert.doesNotMatch(JSON.stringify(spec),/private|media|\.prproj/);
  assert.equal(h.by(split).length,0);
  const plan={project_path:path,snapshot:structuredClone(h.snap),steps:[{tool:split,clip_id:'private-node',args}]};
  assert.deepEqual(h.by(preview).map(c=>c.args),[{...guard,plan}]);
  const result=await h.actions.confirm(spec.id);
  assert.equal(result.context.clips,3);assert.match(result.text,/4\.04 s/);assert.match(result.text,/keyframe/i);
  assert.equal(h.by(preview).length,2);
  assert.deepEqual(h.by(split).map(c=>c.args),[{...args,...guard,idempotency_key:spec.id+'.split_clip'}]);
  assert.equal(h.by('can_execute').filter(c=>c.args.tool_name===split&&c.args.arguments.time_seconds===4.04).length,2);
  await assert.rejects(h.actions.confirm(spec.id),{code:'STALE_PROPOSAL'});
  assert.equal(h.by(split).length,1);
});

test('verified audio split in Arabic reconciles only positive handler evidence plus fresh readback',async()=>{
  const h=await fixture();h.type='audio';h.snap.clips[0].track_id='audio:0';h.selected[0].mediaType='Audio';
  h.effects=[{matchName:'Internal Volume Stereo',displayName:'Volume'}];
  h.error={code:'CHAT_UNVERIFIED',data:{...data,trackType:'audio',trackIndex:0}};
  const {spec}=await h.actions.prepare(split,input);assert.match(spec.title,/[\u0600-\u06ff]/);assert.match(spec.detail,/A1/);
  const result=await h.actions.confirm(spec.id);assert.match(result.text,/4\.04/);assert.match(result.text,/[\u0600-\u06ff]/);
  assert.equal(h.by(split)[0].args.track_type,'audio');
});

test('no original, guessed target, extra argument, boundary cut or sub-frame sliver',async()=>{
  const h=await fixture(false);
  for(const a of [{},null,{time_seconds:'here'},{time_seconds:Infinity},{...input,track_type:'audio'},{...input,node_id:'x'}])
    await assert.rejects(h.actions.prepare(split,a),{code:'INVALID_ARGUMENT'});
  assert.equal(h.calls.length,0);
  await assert.rejects(h.prepare(),{code:'WORKING_COPY_REQUIRED'});
  const w=await fixture();
  for(const time_seconds of [0,1,2,2.01,6.99,7,8])await assert.rejects(w.actions.prepare(split,{time_seconds}));
  assert.equal(w.by(preview).length,0);
});

test('ambiguous, linked, animated, transitioning, unmeasured and non-plain clips fail closed',async()=>{
  for(const change of [h=>h.selected=[],h=>h.selected.push(h.selected[0]),h=>h.snap.tracks[1].locked=true,
    h=>h.snap.completeness.links=false,h=>h.snap.completeness.locks=false,h=>h.snap.clips[0].linked_ids=['other'],
    h=>h.snap.clips[1].linked_ids=['private-node'],h=>h.snap.clips[1].track_id='video:1',h=>h.snap.clips[0].nested=true,
    h=>h.snap.clips[0].speed={numerator:2,denominator:1},h=>h.snap.clips[0].reversed=true,h=>h.props={inPoint:0},
    h=>h.snap.clips[0].out_ticks=ticks(16),h=>h.animated='AE.ADBE Opacity',h=>h.effects=[effects[0],effects[0]],
    h=>h.effects=[{matchName:'AE.ADBE Graphic Group',displayName:'Vector Motion'}],h=>h.transition=true,h=>h.denied=true,
    h=>h.snap.display_start_ticks=ticks(3600),h=>h.snap.tracks.push({...h.snap.tracks[1],id:'another'}),
    h=>h.preview={steps:[]},h=>h.preview={snapshot_revision:revision('f')},h=>h.preview={confirmation_token:''}]){
    const h=await fixture();change(h);
    await assert.rejects(h.prepare(),undefined,String(change));assert.equal(h.by(split).length,0);
  }
});

test('the post-cut snapshot must still fit Core’s 1,000 clip inline inspection limit',async()=>{
  const h=await fixture();
  for(let i=2;i<1000;i++)h.snap.clips.push({...h.snap.clips[1],id:`node-${i}`});
  h.snap.pagination.total=1000;
  await assert.rejects(h.prepare());assert.equal(h.by(preview).length,0);
});

test('recheck the snapshot, selection, transition preview, consent and session before writing',async()=>{
  for(const change of [h=>h.path='D:\\Other.prproj',h=>h.snap.session_id='different',h=>h.snap.project_id='other',
    h=>h.snap.revision=revision('c'),h=>h.snap.clips[1].enabled=false,h=>h.selected=[],h=>h.transition=true,
    h=>h.onPreview=()=>{h.selected=[];},h=>h.onPreview=()=>{h.snap.session_id='new';},
    h=>h.onPreview=()=>{h.snap.clips[0].linked_ids=['other'];},
    h=>h.cancelDuringPreview=true,h=>h.clock+=90000,h=>h.animated='AE.ADBE Motion',h=>h.denied=true]){
    const h=await fixture(),{spec}=await h.prepare();change(h);
    await assert.rejects(h.actions.confirm(spec.id),undefined,String(change));assert.equal(h.by(split).length,0);
  }
});

test('partial, unknown or inconsistent results require inspection, clear working proof and never retry',async()=>{
  for(const change of [h=>h.error={code:'CHAT_RECOVERY',data},h=>h.error={code:'CHAT_TIMEOUT'},h=>h.error={code:'CHAT_UNVERIFIED'},
    h=>h.receipt={...data,splitClipCount:2},h=>h.receipt={...data,atSeconds:4},h=>h.receipt={...data,outcome:'committed_unverified'},
    h=>h.after=s=>s.revision=revision('a'),h=>h.after=s=>s.session_id='other',h=>h.after=s=>s.clips[1].in_ticks=ticks(12),
    h=>h.after=s=>s.clips[1].source_id='wrong',h=>h.after=s=>s.clips[0].end_ticks=ticks(4),h=>h.after=s=>s.clips[2].enabled=false,
    h=>h.after=s=>s.clips[1].id=s.clips[0].id,h=>h.after=s=>s.clips[1].linked_ids=['other'],h=>h.after=s=>s.tracks[1].locked=true]){
    const h=await fixture(),{spec}=await h.prepare();change(h);
    await assert.rejects(h.actions.confirm(spec.id),{code:h.error?.code==='CHAT_RECOVERY'?'CHAT_RECOVERY':'HOST_UNVERIFIED'},String(change));
    assert.ok(h.calls.slice(h.calls.findIndex(c=>c.name===split)+1).some(c=>c.name==='inspect_timeline_snapshot'));
    await assert.rejects(h.actions.confirm(spec.id),{code:'STALE_PROPOSAL'});
    await assert.rejects(h.prepare(),{code:'WORKING_COPY_REQUIRED'});assert.equal(h.by(split).length,1);
  }
});

test('recoverable host refusal from a guarded split still gets independent readback, not generic uncertainty',async()=>{
 const h=await fixture(),{spec}=await h.prepare();h.error={code:'HOST_RECOVERY_REQUIRED'};
 await assert.rejects(h.actions.confirm(spec.id),{code:'CHAT_RECOVERY'});
 assert.equal(h.by(split).length,1);assert.ok(h.calls.slice(h.calls.findIndex(c=>c.name===split)+1).some(c=>c.name==='inspect_timeline_snapshot'));
});
