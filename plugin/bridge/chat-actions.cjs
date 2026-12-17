'use strict';
// Local CEP only. No free-form calls, simulated success, Undo, save, render or recovery retries.
// A checkpoint is never an editing target. Only this session's freshly proven duplicate is.
const {randomBytes,createHash} = require('crypto');
const duplicate='duplicate_sequence', checkpoint='create_sequence_checkpoint', activate='set_active_sequence';
const move='set_playhead_position', marker='add_marker', scale='set_clip_scale', volume='set_clip_volume';
const summary='get_timeline_summary', ttl=90000, split='split_clip', ticksPerSecond=254016000000;
const clear='clear_timeline',remove='remove_from_timeline',maxClear=1000; // Core inline snapshot ceiling
const recovery=e=>e&&['CHAT_RECOVERY','HOST_RECOVERY_REQUIRED'].includes(e.code);
const fields=new Map([[clear,[]],[duplicate,[]],[checkpoint,[]],[move,['time_seconds']],[marker,['time_seconds','name']],
  [scale,['scale']],[volume,['volume_db']],[split,['time_seconds']]]);
const fail=code=>{throw Object.assign(new Error(code),{code});};
function requireThat(ok,code='HOST_UNVERIFIED'){if(!ok)fail(code);}
const identity=id=>typeof id==='string' && id.length<=512 && !!id.trim() && !/^(null|undefined)$/i.test(id);
const near=(a,b,tolerance=0.00001)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
const fingerprint=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const unsafe=/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069<>\\/]/;
const shown=name=>typeof name==='string' && !unsafe.test(name) ? name.slice(0,100) : 'التسلسل النشط';
function count(n){requireThat(Number.isSafeInteger(n)&&n>=0);return n;}
function list(items){requireThat(Array.isArray(items));return items;}
function seconds(n,en){requireThat(Number.isFinite(n)&&n>=0);return Number(n.toFixed(3))+(en?' s':' ث');}
function gapSummary(r,_,en){
  const total=count(r.gapCount),gaps=(r.gaps||[]).slice(0,3);
  const samples=gaps.map(g=>seconds(g.gapStartSeconds,en)).join(en?', ':'، ');
  const more=total>gaps.length||Number.isInteger(r.pagination&&r.pagination.nextOffset);
  return (en?'Timeline gaps: ':'الفجوات بين المقاطع: ')+total+(samples?' · '+samples:'')+
    (more?(en?' · More gaps not shown.':' · لم تُعرض كل الفجوات.'):'');
}
// Core 1.33 inline reads return the snapshot directly. Accept a wrapped copy only
// when every repeated identity field agrees. Never request or read output files.
function snapshotData(data){
  requireThat(data&&typeof data==='object'&&!Array.isArray(data));
  if(!Object.prototype.hasOwnProperty.call(data,'snapshot'))return data;
  const snap=data.snapshot;
  requireThat(snap&&typeof snap==='object'&&!Array.isArray(snap)&&!data.content_omitted&&!('snapshot' in snap));
  for(const key of ['schema_version','backend','project_id','sequence_id','session_id','revision']){
    if(key in data)requireThat(data[key]===snap[key]);
  }
  if('frame_rate' in data)requireThat(sameRate(data.frame_rate,snap.frame_rate));
  return snap;
}
function sameRate(a,b){return a&&b&&a.numerator===b.numerator&&a.denominator===b.denominator;}
// Match Core's seconds → integer ticks → nearest sequence frame, including ties.
function frameTime(value,rate){
  const frameTicks=Math.round(ticksPerSecond*rate.denominator/rate.numerator);
  const requestedTicks=Math.round(value*ticksPerSecond);
  requireThat(frameTicks>0&&Number.isSafeInteger(requestedTicks),'INVALID_ARGUMENT');
  return Math.round(requestedTicks/frameTicks)*frameTicks/ticksPerSecond;
}
function validate(tool,args){
  const keys=fields.get(tool);
  requireThat(keys,'UNSUPPORTED');
  const valid=ok=>requireThat(ok,'INVALID_ARGUMENT');
  valid(args && Object.getPrototypeOf(args)===Object.prototype && Reflect.ownKeys(args).length===keys.length);
  const result={};
  for(const key of keys){
    const field=Object.getOwnPropertyDescriptor(args,key);
    valid(field && 'value' in field);result[key]=field.value;
  }
  const t=result.time_seconds;
  if(tool===move||tool===marker||tool===split) valid((tool===marker&&t==='here')||(Number.isFinite(t)&&t>=0));
  if(tool===marker) valid(typeof result.name==='string'&&result.name.trim()&&result.name.length<=80&&!unsafe.test(result.name));
  if(tool===scale) valid(Number.isFinite(result.scale)&&result.scale>=1&&result.scale<=400);
  if(tool===volume) valid(Number.isFinite(result.volume_db)&&result.volume_db>=-60&&result.volume_db<=15);
  return result;
}

// Project paths, raw media, selection IDs, marker comments and diagnostics never leave this boundary.
const answers=new Map([
  [summary,(_,c,en)=>en?`${c.name} · ${seconds(c.duration,true)} · ${c.clips} clips · ${c.videoTracks} video and ${c.audioTracks} audio tracks · ${c.markers} markers.`:
    `${c.name} · ${seconds(c.duration)} · ${c.clips} مقطع · ${c.videoTracks} فيديو و${c.audioTracks} صوت · ${c.markers} علامة.`],
  ['get_timeline_gaps',gapSummary],
  ['list_markers',(r,_,en)=>(en?'Sequence markers: ':'علامات التسلسل: ')+list(r).length],
  ['get_offline_media',(r,_,en)=>(en?'Offline media: ':'ملفات الوسائط غير المتصلة: ')+count(r.offlineCount)],
  ['get_selected_clips',(r,_,en)=>(en?'Selected clips: ':'المقاطع المحددة: ')+list(r).length],
  ['get_sequence_settings',(r,_,en)=>(en?'Resolution: ':'دقة التسلسل: ')+`${count(r.frameSizeHorizontal)} × ${count(r.frameSizeVertical)}`],
  ['list_sequence_tracks',(r,_,en)=>{
    const video=list(r).filter(t=>t.type==='video').length,audio=r.filter(t=>t.type==='audio').length;
    return en?`Tracks: ${video} video, ${audio} audio.`:`مسارات الفيديو: ${video}، الصوت: ${audio}.`;
  }],
  ['get_playhead_position',(r,_,en)=>(en?'Playhead: ':'المؤشر عند ')+seconds(r.seconds,en)],
  ['get_clip_at_playhead',(r,_,en)=>(en?'Clips at playhead: ':'المقاطع عند المؤشر: ')+count(r.clipCount)],
  ['inspect_edit_readiness',(r,_,en)=>en?`Sequence check: ${list(r.blockers).length} blockers, ${list(r.warnings).length} warnings.`:
    `فحص التسلسل: ${list(r.blockers).length} عائق، ${list(r.warnings).length} تنبيه.`],
  ['get_version_info',(r,_,en)=>{requireThat(typeof r.version==='string' && /^[\d.]{1,30}$/.test(r.version));return (en?'Premiere version: ':'إصدار Premiere: ')+r.version;}],
  ['get_sequence_count',(r,_,en)=>(en?'Project sequences: ':'تسلسلات المشروع: ')+count(r.count)],
  ['get_total_clip_count',(r,_,en)=>(en?'Total clips: ':'إجمالي المقاطع: ')+count(r.total)],
  ['get_work_area',(r,_,en)=>r.inSeconds===null||r.outSeconds===null?(en?'Work area unavailable.':'حدود منطقة العمل غير متاحة.'):
    (en?'Work area: ':'منطقة العمل: ')+`${seconds(r.inSeconds,en)} – ${seconds(r.outSeconds,en)}`]
]);

// QE razors the track, not a node. Bind a single spanning clip and predict both
// timeline AND source edges with integer ticks; no overlapping or linked targets.
function splitBoundaries({snap,context},id,seconds){
  const ok=pass=>requireThat(pass,'SELECTION_REQUIRED');
  const clip=snap.clips.find(c=>c.id===id),page=snap.pagination;
  // Core's QE timecode formatter does not compensate for a nonzero sequence zeroPoint.
  ok(snap.schema_version===1&&snap.display_start_ticks==='0'&&snap.completeness.links===true&&snap.completeness.locks===true
    // Core caps inline inspection at 1,000 clips. Reserve a slot for the new segment.
    &&snap.clips.length<1000&&page&&page.total===snap.clips.length&&page.offset===0&&page.next_offset===null
    &&snap.tracks.every(t=>t.id===`${t.type}:${t.index}`)&&new Set(snap.tracks.map(t=>t.id)).size===snap.tracks.length
    &&new Set(snap.clips.map(c=>c.id)).size===snap.clips.length
    &&snap.clips.every(c=>c.identity==='host'&&identity(c.id)&&Array.isArray(c.linked_ids)&&!c.linked_ids.includes(id))
    &&clip.linked_ids.length===0&&clip.reversed===false&&clip.speed&&clip.speed.numerator===1&&clip.speed.denominator===1
    &&list(clip.effects).length===0);
  const read=value=>{ok(typeof value==='string'&&/^\d+$/.test(value)&&Number.isSafeInteger(Number(value)));return Number(value);};
  const start=read(clip.start_ticks),end=read(clip.end_ticks),source=read(clip.in_ticks),out=read(clip.out_ticks);
  const frame=ticksPerSecond*snap.frame_rate.denominator/snap.frame_rate.numerator;
  ok(Number.isSafeInteger(frame)&&frame>0&&end-start===out-source&&end>start);
  const at=Math.round(seconds*ticksPerSecond);
  requireThat(Number.isSafeInteger(at)&&at%frame===0&&at-start>=frame&&end-at>=frame&&seconds<=context.duration,'INVALID_ARGUMENT');
  ok(!snap.clips.some(c=>c!==clip&&c.track_id===clip.track_id&&read(c.start_ticks)<end&&read(c.end_ticks)>start));
  const sourceAt=String(source+(at-start));
  return {left:{...clip,end_ticks:String(at),out_ticks:sourceAt},right:{...clip,start_ticks:String(at),in_ticks:sourceAt}};
}

function proposal(tool,context,args,selection,en){
  let title,detail;
  if(en)switch(tool){
    case clear: title='Clear all clips from the working copy';detail=`${selection.video} video + ${selection.audio} audio. Removes timeline clips only, not source files. Stops on error; removal may be partial.`;break;
    case duplicate: title='Create and open a working copy';detail='The original stays intact. Audio routing is not checked.';break;
    case checkpoint: title='Create a checkpoint';detail='Add a backup sequence and keep the current one active.';break;
    case move: title='Move playhead';detail=`To ${seconds(args.time_seconds,true)}, rounded to the nearest frame.`;break;
    case marker: title='Add marker';detail=`“${args.name}” at ${seconds(args.time_seconds,true)}, rounded to the nearest frame.`;break;
    case split: title='Split selected clip (experimental QE)';detail=`${selection.label} · Timeline: ${seconds(args.time_seconds,true)} (nearest frame). No footage removed. Keyframe behavior unverified.`;break;
    case scale: title='Change video scale';detail=`${selection.label} · ${selection.value}% → ${args.scale}%`;break;
    case volume: title='Change audio level';detail=`${selection.label} · ${selection.value} dB → ${args.volume_db} dB`;break;
  }else switch(tool){
    case clear: title='تفريغ نسخة العمل من كل الكليبات';detail=`${selection.video} فيديو + ${selection.audio} صوت. من التايم لاين فقط، مش من ملفات المصدر. لو حصل خطأ ممكن الحذف يكون جزئي.`;break;
    case duplicate: title='إنشاء نسخة عمل وفتحها';detail='يبقى الأصل دون تعديل. توجيه الصوت غير مفحوص.';break;
    case checkpoint: title='إنشاء نقطة استعادة';detail='نسخة احتياطية داخل المشروع مع إبقاء التسلسل الحالي نشطًا.';break;
    case move: title='تحريك المؤشر';detail=`إلى ${seconds(args.time_seconds)}، لأقرب إطار.`;break;
    case marker: title='إضافة علامة';detail=`«${args.name}» عند ${seconds(args.time_seconds)}، لأقرب إطار.`;break;
    case split: title='تقسيم المقطع المحدد (QE تجريبي)';detail=`${selection.label} · عند ${seconds(args.time_seconds)} على التايم لاين، لأقرب إطار. لا يُحذف محتوى ولا يُضمن توزيع الإطارات المفتاحية.`;break;
    case scale: title='تغيير حجم الفيديو';detail=`${selection.label} · ${selection.value}% ← ${args.scale}%`;break;
    case volume: title='تغيير مستوى الصوت';detail=`${selection.label} · ${selection.value} dB ← ${args.volume_db} dB`;break;
  }
  return {id:randomBytes(16).toString('hex'),title,detail:`${context.name} · ${detail}`,tool};
}

exports.createActions=function createActions({call,now=Date.now}){
  let pending=null,working=null,busy=false,generation=0;
  function cancel(){++generation;pending=null;}
  async function exclusive(fn){
    requireThat(!busy,'BUSY');busy=true;
    try{return await fn();}finally{busy=false;}
  }
  function fresh(plan){
    const age=now()-plan.time;
    requireThat(plan.generation===generation && age>=0 && age<ttl,'STALE_PROPOSAL');
  }
  // get_project_info does not expose documentID. Reads bind the saved path and active ID;
  // every write additionally requires a complete canonical snapshot and stable server session.
  async function state(full,clearing=false){
    const project=await call('get_project_info',{});
    const active=project&&project.activeSequence;
    requireThat(active&&identity(active.id)&&active.id.length<=128,'NO_SEQUENCE');
    const path=project.path;
    requireThat(typeof path==='string' && /^(?:[a-z]:[\\/]|\/|\\\\)/i.test(path),'UNSAVED_PROJECT');
    const target={backend:'cep',sequence_id:active.id};
    const guard={expected_project_path:path,expected_cep_target:target};
    let snap,binding;
    if(full){
      snap=snapshotData(await call('inspect_timeline_snapshot',{...guard,sequence_id:active.id}));
      if(clearing&&snap.pagination&&snap.pagination.total>maxClear)fail('CLEAR_LIMIT');
      const rate=snap.frame_rate;
      requireThat(rate&&Number.isSafeInteger(rate.numerator)&&Number.isSafeInteger(rate.denominator)
        &&rate.denominator>0&&rate.numerator>=rate.denominator);
      requireThat(snap&&snap.backend==='cep'&&snap.sequence_id===active.id&&identity(snap.project_id)&&identity(snap.session_id)
        &&snap.completeness&&snap.completeness.clips===true&&/^sha256:[0-9a-f]{64}$/.test(snap.revision));
      target.project_document_id=snap.project_id;
      binding=fingerprint([path,snap.project_id,snap.session_id,active.id]);
    }
    const data=await call(summary,guard);
    requireThat(data&&data.id===active.id&&data.name===active.name&&Number.isFinite(data.durationSeconds)&&data.durationSeconds>=0
      &&Number.isFinite(data.playheadSeconds)&&data.playheadSeconds>=0);
    const context={id:active.id,name:shown(data.name),duration:data.durationSeconds,clips:count(data.totalClips),
      videoTracks:count(data.videoTrackCount),audioTracks:count(data.audioTrackCount),markers:count(data.markerCount),playhead:data.playheadSeconds};
    if(full)requireThat(list(snap.clips).length===context.clips);
    return {context,guard,snap,binding,sequenceCount:project.numSequences,structure:fingerprint([binding,snap&&snap.revision,snap&&snap.frame_rate,data.name,context.duration,context.clips,context.videoTracks,context.audioTracks])};
  }
  async function inspect(name=summary,lang){
    const format=answers.get(name);requireThat(format,'UNSUPPORTED');
    const {context,guard}=await state(false);
    const result=name===summary?context:await call(name,guard);
    requireThat(result&&(!result.id||result.id===context.id));
    return {context,text:format(result,context,lang==='en')};
  }

  async function sequences(s){
    const entries=list(await call('list_sequences',s.guard));
    requireThat(entries.length===s.sequenceCount&&entries.every(e=>identity(e.id))&&new Set(entries.map(e=>e.id)).size===entries.length
      &&entries.some(e=>e.id===s.context.id)&&!entries.some(e=>e.id!==s.context.id&&e.name===s.context.id));
    return entries;
  }
  // Reject multi-selection (including linked A/V), locked tracks, nested clips, animated
  // levels and non-uniform scale. Never guess localized effect or parameter indices.
  async function selected(s,tool,en){
    const ok=value=>requireThat(value,'SELECTION_REQUIRED');
    const selection=list(await call('get_selected_clips',s.guard));
    ok(selection.length===1&&identity(selection[0].nodeId));
    const node_id=selection[0].nodeId;
    const matches=s.snap.clips.filter(c=>c.id===node_id);
    const clip=matches[0];
    ok(matches.length===1&&clip.identity==='host'&&clip.enabled===true&&clip.nested===false&&identity(clip.source_id));
    const track=list(s.snap.tracks).find(t=>t.id===clip.track_id);
    const type=tool===split&&track?track.type:tool===scale?'video':'audio',video=type==='video';
    ok(track&&['audio','video'].includes(type)&&track.type===type&&track.locked===false&&Number.isInteger(track.index)&&track.index>=0&&track.index<=255);
    const exact={node_id,project_item_id:clip.source_id,track_type:type,track_index:track.index};
    for(const k of ['start_ticks','end_ticks','in_ticks','out_ticks']){
      ok(typeof clip[k]==='string'&&/^-?\d{1,30}$/.test(clip[k]));exact[k]=clip[k];
    }
    const guard={...s.guard,expected_cep_target:{...s.guard.expected_cep_target,clip:exact}};
    const props=await call('get_clip_properties',{...guard,node_id});
    ok(props&&props.nodeId===node_id&&props.trackType===type&&props.trackIndex===track.index&&props.isSelected===true
      &&props.start===selection[0].start&&props.end===selection[0].end);
    const label=`${video?'V':'A'}${track.index+1} · ${seconds(props.start,en)} – ${seconds(props.end,en)}`;
    if(tool===split){
      ok(near(props.start,Number(clip.start_ticks)/ticksPerSecond)&&near(props.end,Number(clip.end_ticks)/ticksPerSecond)
        &&near(props.inPoint,Number(clip.in_ticks)/ticksPerSecond)&&near(props.outPoint,Number(clip.out_ticks)/ticksPerSecond)
        &&[false,0].includes(props.isSpeedReversed));
      // Core's snapshot has effects:[] even on animated clips. Inspect every component by unique match name.
      const components=list(props.effects),seen=new Set(),values=[];
      const intrinsic=video?/^AE\.ADBE (Motion|Opacity|Time Remapping)$/:/^(Internal (Volume|Channel Volume|Audio Balance|Balance|Audio Panner|Panner)\b.*|audio(Volume|ChannelVolume|Panner)|AE\.ADBE (Volume|Channel Volume|Panner))$/;
      ok(components.length<=8);
      for(const component of components){
        const name=component.matchName;
        ok(identity(name)&&intrinsic.test(name)&&!seen.has(name));seen.add(name);
        const effect=await call('get_effect_properties',{...guard,node_id,effect_name:name});
        ok(effect&&effect.matchName===name&&effect.effect===component.displayName&&effect.trackType===type&&effect.builtInComponent===true
          &&list(effect.properties).every(p=>p.isTimeVarying===false));
        values.push(effect);
      }
      return {guard,node_id,label,effects:fingerprint(values)};
    }
    const components=list(props.effects).filter(e=>video?e.matchName==='AE.ADBE Motion'||e.displayName==='Motion':
      /^Internal Volume/.test(e.matchName)||['Volume','Volumen'].includes(e.displayName));
    ok(components.length===1&&identity(components[0].matchName));
    const effect=await call('get_effect_properties',{...guard,node_id,effect_name:components[0].matchName});
    ok(effect&&effect.trackType===type&&effect.builtInComponent===true&&effect.matchName===components[0].matchName&&effect.effect===components[0].displayName);
    const one=names=>{
      const params=list(effect.properties).filter(p=>names.includes(p.displayName));
      ok(params.length===1&&params[0].isTimeVarying===false);return params[0];
    };
    if(video)ok([true,1].includes(one(['Uniform Scale','Escala uniforme']).value));
    const prop=one(video?['Scale','Scale Height','Escala','Altura de escala']:['Level','Nivel']);
    ok(Number.isFinite(prop.value)&&Number.isInteger(prop.index)&&prop.index>=0&&prop.index<=255);
    exact.effect={match_name:effect.matchName,display_name:effect.effect,parameter_index:prop.index,parameter_name:prop.displayName};
    const value=video?prop.value:(await call('get_clip_volume',{...guard,node_id})).volumeDb;
    ok(Number.isFinite(value));
    return {guard,node_id,value,label};
  }
  // Only the private clear controller can build removal requests. Never accept a node ID from chat.
  function clearTargets(s){
    const {clips,tracks,pagination,completeness}=s.snap;
    requireThat(clips.length,'TIMELINE_EMPTY');
    requireThat(clips.length<=maxClear,'CLEAR_LIMIT');
    requireThat(completeness.locks===true&&completeness.links===true&&pagination&&pagination.offset===0
      &&pagination.next_offset===null&&pagination.total===clips.length&&list(tracks).length===s.context.videoTracks+s.context.audioTracks
      &&new Set(tracks.map(t=>t.id)).size===tracks.length&&new Set(clips.map(c=>c.id)).size===clips.length,'PREFLIGHT_FAILED');
    let video=0;
    const jobs=clips.map(c=>{
      const t=tracks.find(t=>t.id===c.track_id);
      requireThat(t&&['video','audio'].includes(t.type)&&Number.isInteger(t.index)&&t.index>=0&&t.index<=255
        &&t.id===`${t.type}:${t.index}`&&c.identity==='host'&&identity(c.id)&&identity(c.source_id)&&Array.isArray(c.linked_ids),'PREFLIGHT_FAILED');
      requireThat(t.locked===false,'TRACK_LOCKED');
      if(t.type==='video')video++;
      const clip={node_id:c.id,project_item_id:c.source_id,track_type:t.type,track_index:t.index};
      for(const key of ['start_ticks','end_ticks','in_ticks','out_ticks']){
        requireThat(typeof c[key]==='string'&&/^\d{1,30}$/.test(c[key]),'PREFLIGHT_FAILED');clip[key]=c[key];
      }
      return {tool:remove,args:{node_id:c.id,ripple:false,include_linked:false},
        guard:{...s.guard,expected_cep_target:{...s.guard.expected_cep_target,clip}}};
    });
    s.selection={video,audio:jobs.length-video};s.jobs=jobs.reverse();
  }
  async function review(tool,input,en){
    const s=await state(true,tool===clear),args={...input};
    if(tool===clear){
      requireThat(s.context.clips>0,'TIMELINE_EMPTY');
      if(working===s.binding)clearTargets(s);
    }
    if([marker,scale,volume,split,clear].includes(tool))requireThat(working===s.binding,'WORKING_COPY_REQUIRED');
    if(args.time_seconds==='here')args.time_seconds=s.context.playhead;
    if('time_seconds' in args)requireThat(args.time_seconds<=s.context.duration,'INVALID_ARGUMENT');
    if(tool===duplicate||tool===checkpoint){
      s.entries=await sequences(s);
      if(tool===duplicate) args.sequence_id=s.context.id;
      else args.include_snapshot=false;
    }
    if(tool===split){
      args.time_seconds=frameTime(args.time_seconds,s.snap.frame_rate);
      s.selection=await selected(s,tool,en);
      const target=s.selection.guard.expected_cep_target.clip;
      args.track_index=target.track_index;args.track_type=target.track_type;
      s.cut=splitBoundaries(s,s.selection.node_id,args.time_seconds);
    }
    if(tool===marker){
      args.time_seconds=frameTime(args.time_seconds,s.snap.frame_rate);
      requireThat(args.time_seconds<=s.context.duration,'INVALID_ARGUMENT');
      s.markers=list(await call('list_markers',s.guard));
      requireThat(s.markers.length===s.context.markers&&!s.markers.some(m=>m.name===args.name&&near(m.startSeconds,args.time_seconds)),'INVALID_ARGUMENT');
    }
    if(tool===scale||tool===volume){
      s.selection=await selected(s,tool,en);args.node_id=s.selection.node_id;
    }
    const guard=s.selection&&s.selection.guard||s.guard;
    const hash=fingerprint([s.structure,s.context,s.entries,s.markers,s.selection,args,(s.cut||s.jobs)&&s.snap]);
    return {s,hash,tool,args,guard};
  }
  async function preflight({tool,args,guard,s}){
    // A complete snapshot proves every affected track unlocked. Preflight the first
    // exact command here, then revalidate each subsequent target just before use.
    if(tool===clear)return preflight(s.jobs[0]);
    // Native can_execute validates the unwrapped business arguments. The server consumes
    // the two guard fields on the outer invocation, not inside its arguments object.
    const target=guard.expected_cep_target;
    const r=await call('can_execute',{...guard,tool_name:tool,arguments:args,expected_sequence_id:target.sequence_id});
    const ok=pass=>requireThat(pass,'PREFLIGHT_FAILED');
    ok(r&&r.enabled===true&&Array.isArray(r.reasons)&&!r.reasons.length&&r.state&&r.state.sequenceId===target.sequence_id
      &&Number.isFinite(r.evidenceAgeMs)&&r.evidenceAgeMs>=0&&r.evidenceAgeMs<30000);
    const c=target.clip,t=r.state.target;
    if(tool===split){
      // can_execute resolves targets only from node_id/clip_id, neither accepted by split_clip.
      // Check the exact clip separately and require Core's live transition inspection last.
      ok(t===null);
      await preflight({tool:'get_clip_properties',args:{node_id:c.node_id},guard});
      const steps=[{tool,clip_id:c.node_id,args}];
      const plan={project_path:guard.expected_project_path,snapshot:s.snap,steps};
      const proof=await call('preview_extended_edit_plan',{...guard,plan});
      // Only use the inspected step, not compound apply (which needs filesystem authority).
      ok(proof&&identity(proof.confirmation_token)&&proof.snapshot_revision===s.snap.revision&&proof.atomic===false
        &&proof.expires_seconds>0&&fingerprint(proof.experimental_routes||[])===fingerprint([split])
        &&fingerprint(proof.steps||[])===fingerprint(steps));
      // A preview is not a lock. Recheck the single selection and the canonical
      // revision on the same Core session before even offering this intent.
      const selectedNow=list(await call('get_selected_clips',guard));
      ok(selectedNow.length===1&&selectedNow[0].nodeId===c.node_id);
      const snap=snapshotData(await call('inspect_timeline_snapshot',{...guard,sequence_id:target.sequence_id,expected_revision:s.snap.revision}));
      ok(fingerprint(snap)===fingerprint(s.snap));
      return;
    }
    if(c)ok(t&&t.nodeId===c.node_id&&t.trackType===c.track_type&&t.trackIndex===c.track_index&&t.startTicks===c.start_ticks&&t.endTicks===c.end_ticks);
  }
  function prepare(tool,args={},lang){
    return exclusive(async()=>{
      cancel();
      const plan={generation,time:now(),tool,input:validate(tool,args),en:lang==='en'};
      const reviewed=await review(tool,plan.input,plan.en);
      await preflight(reviewed);fresh(plan);
      const {context,selection}=reviewed.s;
      const spec=proposal(tool,context,reviewed.args,selection,plan.en);
      pending={...plan,id:spec.id,hash:reviewed.hash};
      return {context,spec};
    });
  }
  async function write({tool,args,guard},plan){
    fresh(plan);
    let receipt;
    try{receipt=await call(tool,{...args,...guard,idempotency_key:plan.id+'.'+tool});}
    catch(error){
      if(recovery(error))throw error;
      // Core can lack a generic mutation receipt even though the handler verified its
      // result. These handlers also have a separate, targeted readback below.
      requireThat(error&&error.code==='CHAT_UNVERIFIED'&&!error.recoveryRequired&&[duplicate,checkpoint,activate,scale,split].includes(tool));
      receipt=error.data;
    }
    requireThat(receipt&&receipt.verified===true&&!receipt.recoveryRequired&&(!receipt.outcome||receipt.outcome==='verified'));
    return receipt;
  }
  async function verifyCopy(reviewed,receipt,plan,en){
    const {s,tool}=reviewed,isWork=tool===duplicate;
    const newSeq=isWork?receipt:receipt.checkpoint;
    requireThat(newSeq&&identity(newSeq.id)&&identity(newSeq.name)&&!s.entries.some(e=>e.id===newSeq.id||e.name===newSeq.id));
    requireThat(isWork?receipt.duplicated===true&&receipt.originalId===s.context.id:
      receipt.created===true&&receipt.original.id===s.context.id&&receipt.originalReactivated===true);
    let after=await state(true);
    requireThat(after.guard.expected_project_path===s.guard.expected_project_path&&after.snap.project_id===s.snap.project_id
      &&after.snap.session_id===s.snap.session_id&&(after.context.id===s.context.id||isWork&&after.context.id===newSeq.id));
    const entries=await sequences(after);
    requireThat(entries.length===s.entries.length+1&&s.entries.every(e=>entries.some(a=>a.id===e.id&&a.name===e.name))
      &&entries.some(e=>e.id===newSeq.id&&e.name===newSeq.name));
    if(after.context.id===s.context.id)requireThat(after.structure===s.structure);
    if(!isWork)return {context:after.context,text:en?'Checkpoint created. The original sequence is still active.':'تحققت من إنشاء نقطة الاستعادة وبقاء التسلسل الأصلي نشطًا.'};
    if(after.context.id!==newSeq.id){
      const activation={tool:activate,args:{sequence_id:newSeq.id},guard:s.guard};
      await preflight(activation);
      const opened=await write(activation,plan);
      requireThat(opened.active===true&&opened.id===newSeq.id);
      after=await state(true);
    }
    requireThat(after.context.id===newSeq.id&&sameRate(after.snap.frame_rate,s.snap.frame_rate)
      &&after.context.name===shown(newSeq.name)&&after.binding===fingerprint([
      s.guard.expected_project_path,s.snap.project_id,s.snap.session_id,newSeq.id])&&after.context.clips===s.context.clips
      &&after.context.videoTracks===s.context.videoTracks&&after.context.audioTracks===s.context.audioTracks&&near(after.context.duration,s.context.duration));
    requireThat(generation===plan.generation);
    working=after.binding;
    return {context:after.context,text:en?`Opened working copy: ${after.context.name}. Audio routing was not checked.`:`تم إنشاء نسخة العمل وفتحها: ${after.context.name}. لم يتم فحص توجيه الصوت.`};
  }
  async function structuralWrite(job,plan){
    try{return await write(job,plan);}
    catch(error){
      // Read only, even after a lost receipt. Never infer success or retry the mutation.
      try{await state(true);}catch(readError){if(recovery(readError))throw readError;}
      throw error;
    }
  }
  async function applyClear({s},plan,en){
    let prior=s.snap,verifiedAt=plan.time;
    for(let i=0;i<s.jobs.length;i++){
      const job=s.jobs[i],id=job.args.node_id;
      requireThat(generation===plan.generation&&working===s.binding);
      if(i)await preflight(job);
      const latest=snapshotData(await call('inspect_timeline_snapshot',{...s.guard,sequence_id:s.context.id,expected_revision:prior.revision}));
      requireThat(fingerprint(latest)===fingerprint(prior));
      // Preserve the consent deadline for dispatch. A long-running batch must
      // make verified progress within the same timeout, never resume after a stall.
      const step={...plan,id:plan.id+'.clear.'+i,time:verifiedAt};
      const r=await structuralWrite(job,step);
      const snap=snapshotData(await call('inspect_timeline_snapshot',{...s.guard,sequence_id:s.context.id}));
      requireThat(r.removed===true&&r.linkedPartnersRemoved===0&&list(r.removedClipIds).length===1&&r.removedClipIds[0]===id
        &&snap.revision!==prior.revision&&/^sha256:[0-9a-f]{64}$/.test(snap.revision));
      const clips=prior.clips.filter(c=>c.id!==id).map(c=>({...c,linked_ids:c.linked_ids.filter(link=>link!==id)}));
      const expected={...prior,revision:snap.revision,clips,pagination:{...prior.pagination,total:clips.length}};
      requireThat(clips.length===prior.clips.length-1&&fingerprint(snap)===fingerprint(expected));
      if(i+1<s.jobs.length){fresh(step);verifiedAt=now();}
      prior=snap;
    }
    const after=await state(true);
    requireThat(after.binding===s.binding&&after.context.clips===0&&fingerprint(after.snap)===fingerprint(prior));
    return {context:after.context,text:en?`Cleared ${s.jobs.length} clips from ${after.context.name}. Verified 0 timeline clips. Source files unchanged.`:
      `حذفت ${s.jobs.length} كليب من نسخة العمل «${after.context.name}» فقط. تحققت إن المتبقي 0 كليب. ملفات المصدر زي ما هي.`};
  }
  async function applySplit(reviewed,plan,en){
    const {s,args}=reviewed;
    // A lost/partial reply still warrants a fresh read, never a retry. Only an
    // affirmative handler result can be reconciled with independent structural proof.
    const r=await structuralWrite(reviewed,plan);
    const after=await state(true),a=after.snap,b=s.snap;
    requireThat(r&&r.split===true&&r.timelineVerified===true&&r.splitClipCount===1&&r.keyframeSemantics==='unverified'
      &&r.atSeconds===args.time_seconds&&r.requestedSeconds===args.time_seconds&&r.trackIndex===args.track_index&&r.trackType===args.track_type);
    requireThat(after.binding===s.binding&&a.revision!==b.revision&&after.context.clips===s.context.clips+1
      &&after.context.name===s.context.name&&after.context.markers===s.context.markers&&near(after.context.duration,s.context.duration)
      &&after.context.videoTracks===s.context.videoTracks&&after.context.audioTracks===s.context.audioTracks);
    const {left,right}=s.cut;
    const halves=a.clips.filter(c=>c.track_id===left.track_id&&(c.start_ticks===left.start_ticks||c.start_ticks===right.start_ticks));
    requireThat(halves.length===2&&halves.every(c=>identity(c.id))&&new Set(a.clips.map(c=>c.id)).size===a.clips.length);
    // Premiere may replace either ID. All other identities, links, tracks, clip
    // properties and tick ranges must match the predicted canonical snapshot.
    const clips=b.clips.slice();
    clips.splice(clips.findIndex(c=>c.id===left.id),1,{...left,id:halves[0].id},{...right,id:halves[1].id});
    const expected={...b,clips,revision:a.revision,pagination:{...b.pagination,total:clips.length}};
    requireThat(fingerprint(a)===fingerprint(expected));
    return {context:after.context,text:en?`Split at ${seconds(r.atSeconds,true)} on the working copy. Both segments verified; keyframe behavior unverified.`:
      `تم تقسيم المقطع عند ${seconds(r.atSeconds)} في نسخة العمل. تحققت من حدود الجزأين فقط، وليس من توزيع الإطارات المفتاحية.`};
  }
  async function verifyChange({s,tool,args},receipt,en){
    const after=await state(true);
    // Core 1.33 canonical revisions exclude markers and effect parameter values.
    // A revision delta here is unexpected; verify the requested field separately.
    requireThat(s.structure===after.structure);
    let text;
    if(tool===move||tool===marker){
      const rate=s.snap.frame_rate,frame=rate.denominator/rate.numerator;
      requireThat(Number.isFinite(frame)&&frame>0&&frame<=1);
      const actual=tool===move?receipt.positionSeconds:receipt.timeSeconds;
      requireThat(near(actual,args.time_seconds,tool===marker?0.00001:frame/2+0.00001));
      if(tool===move){
        const pos=await call('get_playhead_position',after.guard);
        requireThat(near(pos.seconds,actual)&&near(after.context.playhead,actual));
        text=en?`Playhead moved to ${seconds(actual,true)}.`:`انتقل المؤشر إلى ${seconds(actual)}.`;
      }else{
        const marks=list(await call('list_markers',after.guard));
        const found=marks.filter(m=>m.name===args.name&&near(m.startSeconds,actual));
        requireThat(receipt.added===true&&receipt.name===args.name&&marks.length===s.markers.length+1&&marks.length===after.context.markers
          &&found.length===1&&(!receipt.guid||receipt.guid===found[0].guid)&&!s.markers.some(m=>m.name===args.name&&near(m.startSeconds,actual)));
        text=en?`Added “${args.name}” at ${seconds(actual,true)} on the working copy.`:`أضفت علامة «${args.name}» عند ${seconds(actual)} في نسخة العمل.`;
      }
    }else{
      const observed=await selected(after,tool),video=tool===scale;
      const requested=video?args.scale:args.volume_db;
      requireThat(fingerprint(observed.guard)===fingerprint(s.selection.guard)&&near(observed.value,requested,0.001)
        &&(video?receipt.uniformScale===true&&near(receipt.scale,requested):!receipt.clamped&&near(receipt.volumeDb,requested,0.001)));
      text=en?(video?`Video scale set to ${requested}%.`:`Volume set to ${requested} dB.`):video?`تم ضبط حجم الفيديو على ${requested}%.`:`تم ضبط مستوى الصوت على ${requested} dB.`;
    }
    return {context:after.context,text};
  }
  function confirm(id,lang){
    return exclusive(async()=>{
      const plan=pending;pending=null;
      requireThat(plan&&plan.id===id,'STALE_PROPOSAL');fresh(plan);
      const en=lang===undefined?plan.en:lang==='en';
      const reviewed=await review(plan.tool,plan.input,plan.en);
      requireThat(plan.hash===reviewed.hash,'STALE_PROPOSAL');
      await preflight(reviewed);fresh(plan);
      try{
        if(plan.tool===clear)return await applyClear(reviewed,plan,en);
        if(plan.tool===split)return await applySplit(reviewed,plan,en);
        const receipt=await write(reviewed,plan);
        if(plan.tool===duplicate||plan.tool===checkpoint)return await verifyCopy(reviewed,receipt,plan,en);
        return await verifyChange(reviewed,receipt,en);
      }catch(error){working=null;fail(recovery(error)?'CHAT_RECOVERY':'HOST_UNVERIFIED');}
    });
  }
  // Privileged agent-only evidence. Never serialize this to a provider or a chat transcript.
  async function target(){const current=await state(true);return {...current,working:working===current.binding};}
  function forgetWorking(){cancel();working=null;}
  return {inspect,prepare,confirm,cancel,target,forgetWorking};
};
