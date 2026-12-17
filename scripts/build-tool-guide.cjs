'use strict';
// Offline build. Supply the installed schema root explicitly. Never fetch project, media or account data.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'), bridge=path.join(root,'plugin-src/bridge');
const view=require('../plugin-src/bridge/view.cjs'), catalog=require('../plugin-src/bridge/catalog.json');
const map=require('../plugin-src/bridge/montage-map.json'), history=require('./tool-history.json');

const sha=v=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const blocked={
 add_text_overlay:'Use add_title for a title, or import_media then create_caption_track for subtitles.',
 apply_lut:'Browse the LUT in Lumetri manually. Compare decoded before/after frames and read_video_scopes.',
 export_aaf:'Use File > Export > AAF or a separately confirmed authenticated UXP exporter. Inspect the delivered AAF.',
 import_edl:'Validate CMX3600 first. Convert to FCP7 XML separately, review interchange loss and use import_fcp_xml.',
 nest_clips:'Nest manually on a duplicate. create_subsequence alone does not replace the selection.',
 replace_clip_media:'For one occurrence only, preview replace_clip on a working sequence clone. Never substitute project-wide relinking.',
 set_poster_frame:'Set the poster frame manually in the Project panel and visually confirm.',
 reverse_clip:'Use Speed/Duration manually on a duplicate and verify direction via get_clip_speed.',
 speed_change:'Use Speed/Duration manually. set_clip_duration trims; it does not change playback speed.',
 set_clip_speed_qe:'Do not use QE for speed. Use the manual Speed/Duration dialog and get_clip_speed.'
};
const guarded={
 delete_project_item:'Use find_item_usages before deletion. A sequence clone cannot isolate project item deletion.',
 delete_multiple_project_items:'Review find_item_usages for every item. Never delete from the original project.',
 acknowledge_operation_recovery:'inspect_operation_recovery and compare actual state. Only the user may confirm reconciliation; never auto-acknowledge.',
 start_batch_encode:'Inspect the entire shared queue. Do not launch unrelated jobs. Prefer one isolated export_sequence.',
 relink_media:'CEP may hang. Do not use unsafe relink. Review all project-item usages; use manual Link Media or an authenticated supported route.',
 transcribe_audio:'External upload to ElevenLabs may include video and incur charges. Prefer local transcription. No upload without explicit informed approval.',
 invoke_tool:'Use search_tools and get_tool_schema; prefer a named typed tool. Never dispatch an unchecked payload.',
 execute_extendscript:'Prefer a named typed operation. Do not execute arbitrary scripts.',evaluate_expression:'Prefer typed reads. Do not evaluate arbitrary expressions.',
 scene_edit_detection:'Source markers affect every use. Prefer detect_source_scene_changes on the approved media; never automatically apply scene cuts.',
 open_extension:'Opening another extension is not proof it ran. User review required.',
 undo:'Project-wide history: require expected_undo_stack_index and inspect actual timeline state.',
 redo:'Require expected_undo_stack_index and compare exact state; do not replay unrelated edits.',
 multiple_undo:'Verify the exact stack index, count and user permission before affecting project-wide history.'
};
const prerequisites={
 verify_after_effects_connection:'Connector refused before dispatch. Resolve the host directory permission issue with the owner before rechecking.',
 detect_scene_edits:'Authenticated UXP and explicit non-undoable approval. Prefer detect_source_scene_changes for analysis only.',
 prepare_transcript_workflow:'Authenticated UXP and user service consent. Check status by operation_id. Accepted is not complete.',
 import_mogrt_from_library:'Require the exact signed-in library and template names. Prefer reviewed local import_mogrt if available.',
 import_ae_comps:'Require a compatible saved project, exact comp and working Dynamic Link. Verify a new bin item.'
};
const preview={apply_edit_plan:'preview_edit_plan',apply_extended_edit_plan:'preview_extended_edit_plan',apply_scene_review_workflow:'preview_scene_review_workflow',apply_stacked_camera_edit:'preview_stacked_camera_edit',apply_spot_workflow_plan:'preview_motion_graphics_demo / preview_product_spot / preview_brand_spot',apply_after_effects_render_handoff:'preview_after_effects_render_handoff',apply_send_clip_to_after_effects:'preview_send_clip_to_after_effects',apply_mogrt_premiere_handoff:'preview_mogrt_premiere_handoff',create_mogrt_recipe:'preview_mogrt_recipe',create_mogrt_batch:'preview_mogrt_batch',enqueue_after_effects_render:'preview_after_effects_render',publish_mogrt_to_library:'preview_mogrt_library_publish'};
const details={
 detect_silence:['تحليل الصمت على الخام، بتوقيت المصدر وليس السيكوانس.','Raw PCM; set min_duration_seconds=0.35 and noise_threshold_db from measured noise floor +5–6 dB.','Check intervals against the waveform. Map source ranges to timeline before proposing cuts.'],
 analyze_loudness:['قياس الحوار الخام قبل ضبط الكسب.','Use raw dialogue, target_lufs=-14 for A1.','Compare integrated LUFS and true peak with a decoded measurement; remeasure after gain.'],
 sync_clips_by_audio:['حساب إزاحة الملف الأقصر داخل المرجع؛ لا تحريك تلقائي.','Preview only; omit apply. referenceFile must contain clipFile.','Require confident=true and check offset against a transient. applied=false is analysis only.'],
 move_clip:['نقل الكليب مع الحفاظ على فرق التوقيت بين الصورة والصوت.','Read linked items, transitions and destination. new_start_seconds is absolute, not a relative UXP delta.','Compare every linked start/end tick, source In/Out and neighbors. Stop on rejected or uncertain moves.'],
 trim_clip:['تشذيب طرف واحد من المصدر والتحقق من انعكاسه على التايم لاين.','Read source handles, links and transitions. Supply exactly one of new_in_seconds or new_out_seconds.','Read both source and timeline edges. The opposite edge and sync must be preserved.'],
 set_clip_duration:['تغيير طول الكليب وليس سرعة العرض.','Choose duration_seconds or end_seconds, check source handles and keyframe policy.','Re-read duration, linked end times and playback speed.'],
 ripple_delete:['معاينة إغلاق الفراغ الناتج عن حذف كليب محدد.','Use dry_run=true; inspect sync locks, affected tracks and transitions before separate approval.','Dry run is not deletion. Compare actual source continuity, track displacement and neighbors.'],
 ripple_remove_timeline_ranges:['مراجعة وقص نطاقات زمنية بعد التأكد من كل التراكات المتأثرة.','Dry run first; review ranges, scope and range_content. Use only its exact reviewed confirmation_token.','Verify linked offsets and neighbors; retime_caption_file on a copy. Never retry uncertain edits.'],
 unnest_sequence:['فك سيكوانس متداخلة فقط عند تطابق توقيت المصدر وشبكة الفريمات.','Refuse trimmed, linked or retimed nests. Check source ranges and frame grids.','Inspect actual inserted clips and exact ticks even after failure; partial changes are possible.'],
 create_caption_track:['إنشاء مسار ترجمة أصلي من ملف مستورد، وليس جرافيك على V3.','Review SRT/VTT, then import_media and use the actual item_id for imported captions. Check start_seconds.','Verify the track and cue timing visually. Empty read_sequence_captions is not proof of absence.'],
 add_caption_graphics:['كابشن جرافيك على تراك فيديو فارغ مع فحص مدة كل كلمة.','Use reviewed plan_path or transcript, an empty video track, verified MOGRT text_fields and no automatic replacement.','Read each end and check rendered text, overlaps and safe zone. Stop if duration was not applied.'],
 add_keyframe:['تسجيل مفتاح حركة في النطاق المرئي للكليب.','Check list_clip_effects and map_keyframe_time_domain. Do not mix source and clip-relative seconds.','Compare get_keyframes and get_value_at_time at the exact visible time.'],
 verify_caption_render_evidence:['مراجعة تطابق الكابشن مع فريمات الرندر الفعلية.','Require actual rendered frames and genuine reviewer evidence; never fabricate observations.','Match cue timing, text, visibility and safe area; a declaration alone is insufficient.'],
 setup_ducking:['خفض الموسيقى تحت الكلام فقط على A3.','Constrain ducking_windows to the clip and specify ducked_db per window.','Read automation and listen across both fades; check dialogue loudness separately.'],
 compute_mask_fit_motion:['حساب حجم ومكان العنصر داخل الماسك دون تغيير الكليب.','Read source geometry, mask controls and subject bounds.','Check proposed geometry; never report a scale change from a calculation.'],
 add_adjustment_layer:['طبقة ضبط منفصلة على تراك فيديو خالٍ.','Check host support, playhead, free target track and duration.','Require new node, get_clip_adjustment_layer=true, correct range and decoded image.'],
 set_clip_pan:['ضبط البان في تراك صوت يدعم التحكم.','Read channel layout and pan control before editing.','Require actual pan readback, not just volume; verify stereo channels.'],
 set_project_panel_metadata:['تعديل حقل موجود ببيانات المشروع.','Read exact field schema and back up the prior value.','Compare get_project_panel_metadata with requested field; a mismatched value is failure.'],
 attach_custom_property:['إضافة خاصية للسيكوانس ومراجعة بياناتها.','Identify the sequence project item and save its XMP before editing.','Check the actual property ID and value in get_xmp_metadata.'],
 set_work_area:['ضبط نطاق العمل على حدود فريمات صحيحة.','Read work-area enable state and original bounds.','Re-read get_work_area and is_work_area_enabled. Unchanged writes are not proof.'],
 consolidate_and_transfer:['تجميع نسخة مشروع بوسائطها في مجلد جديد.','Use an isolated copy, fresh output folder and free space.','Open the new project separately, verify linked files and offline count. A return code is insufficient.'],
 export_sequence:['تصدير نسخة مراجعة بالإعداد المحدد.','Validate preset, extension, In/Out, online media and a new output path.','Decode video and audio, verify duration within one frame, channel layout and platform contract.'],
 read_sequence_captions:['استعلام عن قدرة المحرك على قراءة الترجمة.','Confirm native captions versus graphics.','Report enumeration limits; empty results cannot establish no captions.'],
 plan_pause_tightening:['اقتراح تقصير الوقفات دون حذف الكلمات أو تنفيذ القص.','Use revision-bound word_timeline and the raw silence map.','Check boundaries and breathing room; no timeline mutation from this plan.'],
 razor_timeline_at_time:['فصل التراكات المختارة صراحة عند توقيت محدد.','Specify track arrays explicitly; omitted arrays may affect every track.','Compare piece counts, linked audio, unchanged neighbors and timing.']
};
const stageChecks={s1_safety:'Re-read project, sequence or item identity and compare the exact changed field.',s2_intake:'Verify source identity, time domain and stream or transcript coverage.',s3_cutting:'Compare before/after snapshots, links, source continuity, ticks and untouched neighbors.',s4_framing:'Read affected properties and inspect rendered frame bounds before and after.',s5_captions:'Compare cue text, timing, duration and rendered safe area against surviving words.',s6_audio:'Read audio properties and measure decoded dialogue and peaks.',s7_color:'Inspect decoded start, midpoint and end frames; compare scopes and avoid black flashes.',s8_delivery:'Check actual output, decoded duration, audio, visible frames and required delivery contract.'};
function typeOf(p){if(Array.isArray(p.type))return p.type.join('/');return p.enum?p.enum.join('/'):(p.type||[...(p.oneOf||p.anyOf||[])].map(x=>x.type).filter(Boolean).join('/')||'schema');}
function route(t,params,description,entry,cap){
 const n=t.name,engine=t.engine||'core',inputs=Object.fromEntries(Object.entries(params.properties).map(([k,v])=>[k,typeOf(v)]));
 const ae=/^(verify_after_effects_connection|inspect_after_effects_.*|preview_after_effects_render_handoff|preview_send_clip_to_after_effects|apply_after_effects_render_handoff|apply_send_clip_to_after_effects|create_mogrt_batch|create_mogrt_recipe|enqueue_after_effects_render)$/.test(n);
 const retest=['failed','partial-failed'].includes(history[n].history);
 const reason=blocked[n]||guarded[n]||prerequisites[n]||(retest&&!ae?'Retest only in an isolated disposable project: previous verification failed. Inspect state before any retry.':'')||(ae?'Requires verify_after_effects_connection and a reviewed workspace; last connector check refused before dispatch.':'');
 const gate=blocked[n]?'blocked':guarded[n]||/^delete_|^set_offline$|^consolidate_duplicates$|^close_project$/.test(n)?'guarded':ae||prerequisites[n]?'requires':retest?'retest':'review';
 const plan=/^(preview_|plan_)/.test(n)||['create_editorial_plan','create_context_edit_plan','compute_mask_fit_motion'].includes(n);
 const local=cap?.backend==='local'||['sync_clips_by_audio','search_tools','get_tool_schema'].includes(n)||/^(detect_silence|analyze_loudness|detect_beats|detect_audio_transients|detect_source_scene_changes|inspect_media_streams|read_video_scopes)$/.test(n);
 const output=/^(retime_caption_file|build_caption_artifact|publish_mogrt_to_library|generate_media_contact_sheet|normalize_loudness_file|save_workflow_checkpoint|start_local_analysis_job)$/.test(n);
 const scope=blocked[n]?'unavailable':output?'output':n==='match_frame'?'change':plan?'preview':local?'local':t.authority==='inspect'?'read':t.authority==='export'?'output':'change';
 const before=details[n]?.[1]||(plan?'Bind the current revision and review the exact proposal; preview grants no permission.':local?'Use only approved inputs, verify file and revision identity, and avoid overwrites.':scope==='read'?'Confirm target and scope. Follow pagination; do not infer missing data.':'Verify project and sequence IDs, backup, clone and inspect all affected targets.');
 const check=blocked[n]?'Verify the approved alternative independently. Never report this operation as performed.':details[n]?.[2]||(/^export_sequence_.*review_frames$/.test(n)?'Verify every expected still exists and decodes, time coverage, and restoration of In/Out.':plan?'Check proposed ranges, revision and conflicts. No edit is proved.':scope==='read'||local?'Check '+n+' result fields, completeness and source identity against independent evidence.':stageChecks[entry.stage]);
 const risk=cap?.status==='experimental'||/^EXPERIMENTAL/i.test(description)?'build-dependent':cap?.status==='limited'?'limited':'check-current-host';
 return {engine,scope,gate,reason,risk,required:params.required||[],inputs,contractHash:sha(params),before:(preview[n]?'First '+preview[n]+'; use its exact reviewed token once, only after explicit approval. ':'')+before,check,...history[n]};
}
async function build(){
 const [schemas,provider]=process.argv.slice(2); if(!schemas||!provider)throw Error('Usage: node scripts/build-tool-guide.cjs <schema-root> <core-package>');
 const load=f=>import(require('url').pathToFileURL(path.resolve(provider,'dist',f)).href);
 if(require(path.resolve(provider,'package.json')).version!=='1.33.0')throw Error('Review provider change first');
 const {collectTools}=await load('server.js'),{resolveCapabilities}=await load('security/capabilities.js'),{buildToolCapabilityReport}=await load('tool-capability-report.js');
 const caps=resolveCapabilities(),reg=collectTools({},caps),report=buildToolCapabilityReport(reg,caps).tools;
 const tools=catalog.tools.concat(view.extraTools()); if(report.length!==453||tools.length!==464)throw Error('Unexpected toolset');
 map.schemaVersion=2;
 map.rules.R_WORD_INTEGRITY={ar:'احتفظ بالتفريغ الخام؛ راجع الكلمات الناقصة قبل القص، واحمِ آخر محاولة كاملة والتكرار المقصود. النسبة N % كيان واحد للعرض فقط.',en:'Keep raw words. Check timed coverage before cuts. Preserve the last complete attempt and emphasis. Display N % atomically.',source:'plugin/docs/RULES_CONSTITUTION.md §8'};
 map.rules.R_READBACK={ar:'المعاينة ليست تنفيذًا. افحص النتيجة المستقلة وتوقف عند أي تغيير جزئي قبل إعادة المحاولة.',en:'Preview is not execution. Verify independent evidence and stop on any partial change.',source:'docs/TOOL_AUDIT.ar.md'};
 for(const st of map.stages)st.coreRules=[...new Set([...st.coreRules,...([2,3,5].includes(st.order)?['R_WORD_INTEGRITY']:[]),'R_READBACK'])];
 for(const t of tools){
  const n=t.name,m=map.tools[n],cap=report.find(x=>x.name===n);if(!m||!history[n]||(!t.engine&&!cap))throw Error('Missing binding '+n);
  const schema=require(path.resolve(schemas,t.engine?'adobe-premiere-pro-mcp-v11':'premiere-pro-mcp-v19',n+'.json'));
  const params=schema.parameters||(n==='build_brand_spot_from_mogrt_and_assets'&&require('./studio-brand-schema.json'));
  if(!params?.properties||schema.name!==n||(/^Unavailable/i.test(schema.description)&&!blocked[n]))throw Error('Review contract '+n);
  if(n==='start_batch_encode'){m.stage='s8_delivery';m.track='Shared Media Encoder queue';m.rules=['R_POST_EARSHOT_QC'];}
  if(n==='create_caption_track'||n==='read_sequence_captions')m.track='Native caption track';
  if(n==='setup_ducking')m.track='A3 BGM';
  if(['build_caption_artifact','retime_caption_file','check_captions','check_caption_safe_zone'].includes(n))m.track='Caption artifact / local file';
  if(n==='transcribe_audio')m.track='Approved media only / external upload';
  if(n==='verify_premiere_connection'||n==='ping')m.track='Connector only';
  if(n==='trim_clip')t.description='Trim one source edge only. Refuse attached transitions or unreadable transition collections.';
  if(n==='ripple_delete')t.description='Preview or remove a clip and close the gap across the reviewed scope.';
  if(n==='ripple_remove_timeline_ranges')t.description='Preview or close reviewed ranges on participating tracks using a bound token.';
  if(n==='verify_after_effects_connection'){m.stage='s1_safety';m.track='Connector only';m.rules=['R_READBACK'];}
  if(n==='add_adjustment_layer')m.track='V3+ / free video track';
  if(n==='get_sequence_count')m.track='Project / sequences';
  if(/^(get|set|clear)_(playhead_position|work_area|sequence_in_out_points)$|^(is_work_area_enabled|get_next_edit_point|navigate_playhead|move_playhead_to_edit|play_timeline|stop_playback)$/.test(n)){
   m.track='Sequence / CTI or range';m.rules=['R_READBACK'];
  }
  if(/^(get_source_monitor_.*|open_in_source|close_source_monitor|close_all_source_clips|set_source_in_out|play_source_monitor)$/.test(n)){
   m.track='Source Monitor / source time';m.rules=['R_READBACK'];
  }
  if(/^(get_clip_at_.*|get_linked_items|get_clip_links|set_clip_selection)$/.test(n)){
   m.track='Sequence / requested tracks and linked items';m.rules=['R_READBACK'];
  }
  if(n==='preview_extended_edit_plan')t.description='Preview bound edits and refuse attached or unreadable transitions. Do not remove transitions without review.';
  if(n==='set_clip_duration')t.description='Change one visible duration with an explicit source-range and keyframe check; not a speed change.';
  if(n==='replace_clip_media')m.track='Project media / all usages';
  if(n==='add_text_overlay')m.track='Title or native captions';
  if(n==='compute_mask_fit_motion')t.description='Calculate scale and position for a subject inside an existing mask; no edit.';
  const r=m.run=route(t,params,schema.description,m,cap);
  if(!t.engine)t.status=['blocked','guarded'].includes(r.gate)?r.gate:'catalog';
  m.track=m.track.replace(/^Analysis \/ /,'');
  if(r.scope==='local'||r.scope==='preview')m.track='Analysis / '+m.track;
  if(['s2_intake','s3_cutting','s5_captions'].includes(m.stage)&&m.rules.some(id=>id!=='R_READBACK'))m.rules=[...new Set(m.rules.concat('R_WORD_INTEGRITY'))];
  m.rules=[...new Set(m.rules.concat('R_READBACK'))];
  const kind={unavailable:'غير متاح في المسار الحالي',preview:'تخطيط ومعاينة فقط',read:'استعلام وفحص',local:'معالجة محلية',change:'عملية تتطلب مراجعة',output:'إخراج يتطلب تحققًا'}[r.scope];
  m.roleAr=details[n]?.[0]||`${kind}: ${t.ar||view.labels[n]||n} — ${m.track}.`;
  m.whenAr=map.stages.find(s=>s.id===m.stage).goalAr;
  m.preGate=r.gate==='blocked'?'المسار غير متاح؛ راجع البديل ولا تنفذ الأمر.':r.gate!=='review'?'توقف لحين مراجعة القيد والموافقة اللازمة.':r.scope==='read'?'ثبّت هوية الهدف ونطاق القراءة.':r.scope==='local'||r.scope==='preview'?'راجع المدخلات والإصدار ولا تستنتج أن التايم لاين تغيّر.':'تحقق من الهوية والنسخة الاحتياطية وحدود التأثير قبل الموافقة.';
  m.postGate=r.gate==='blocked'?'لا تسجل تنفيذًا؛ اختبر البديل بشكل مستقل.':r.scope==='preview'?'راجع الاقتراح؛ لا تسجل تعديلًا.':r.scope==='read'||r.scope==='local'?'طابق النتيجة مع دليل مستقل ضمن نطاقها.':'تحقق من النتيجة الفعلية؛ عند الفشل الجزئي توقف ولا تكرر تلقائيًا.';
 }
 const json=JSON.stringify(map,null,2).replace(/2-4 (فريمات|frame)/g,'2-3 $1')+'\n';
 if(/(?:\b[A-Z]:[\\/]|\/Users\/|\/home\/|PRIVATE KEY|\bAIza\w{20})/i.test(json))throw Error('Nonportable data');
 fs.writeFileSync(path.join(bridge,'montage-map.json'),json);fs.writeFileSync(path.join(bridge,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
}
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1;});
