'use strict';
// anyheroes Chat Pro · command boundary. Text, model output and tool descriptions
// are never code. Only explicit local intents can request a reviewed mutation.
const view=require('./view.cjs');
const director=require('./chat-director.cjs');
const map=require('./montage-map.json');
const rows=view.decorate(require('./catalog.json').tools.concat(view.extraTools()),require('./verified.json'),map);
const catalog=new Map(rows.map(t=>[t.name,t]));
const reads=new Set(('get_timeline_summary get_timeline_gaps list_markers get_offline_media get_selected_clips get_sequence_settings list_sequence_tracks get_playhead_position get_clip_at_playhead inspect_edit_readiness get_version_info get_sequence_count get_total_clip_count get_work_area').split(' '));
const clear='clear_timeline';
const operations=new Set([clear,'duplicate_sequence','create_sequence_checkpoint','add_marker','set_playhead_position','set_clip_scale','set_clip_volume','split_clip']);
const readIntents=[
 [/^(?:(?:لخص|افحص|اعرض|هات|اقرا|ملخص|summari[sz]e|inspect|show) )?(?:ال)?(?:تايم ?لاين|سيك[و]?انس|سيك[و]?نس|تسلسل|(?:active )?sequence|timeline)(?: الحالي[هة]?| summary)?$/, 'get_timeline_summary'],
 [/^(?:(?:اعرض|هات|افحص|حدد|اكتشف|find|show|list|check) )?(?:ال)?(?:فجوات|فراغات|(?:timeline )?gaps)(?: في التايم لاين)?$/, 'get_timeline_gaps'],
 [/^(?:(?:اعرض|هات|show|list) )?(?:ال)?(?:ماركرات|ماركرز|علامات|markers)$/, 'list_markers'],
 [/^(?:(?:اعرض|هات|افحص|show|find) )?(?:ال)?(?:ميديا الناقص[هة]|ملفات المفقود[هة]|offline media|missing media)$/, 'get_offline_media'],
 [/^(?:(?:اعرض|هات|show|list) )?(?:ال)?(?:كليبات المحدد[هة]|تحديد|selected clips|selection)$/, 'get_selected_clips'],
 [/^(?:كام كليب|عدد الكليبات|clip count|how many clips)$/, 'get_total_clip_count'],
 [/^(?:كام سيكوانس|عدد السيكوانسات|sequence count)$/, 'get_sequence_count'],
 [/^(?:مكان المؤشر|المؤشر فين|playhead|playhead position)$/, 'get_playhead_position'],
 [/^(?:اعدادات السيكوانس|sequence settings)$/, 'get_sequence_settings'],
 [/^(?:اعرض التراكات|التراكات|tracks|list tracks)$/, 'list_sequence_tracks'],
 [/^(?:راجع الجاهزي[هة]|افحص الجاهزي[هة]|فحص الجاهزي[هة]|check readiness|audit timeline)$/, 'inspect_edit_readiness']
];
const errors={
 EDIT_OFF:['صلاحيات اللوحة للقراءة فقط. لم أرسل أي تعديل.','Panel is read-only. No edit was sent.'],
 CREDITS_OFF:['إعدادات التكلفة تمنع الطلب المدفوع. الأوامر المحلية متاحة.','Paid requests are disabled in panel settings. Local commands still work.'],
 HOST_BLOCKED:['Premiere مش جاهز. راجع أي نافذة مفتوحة أو عملية شغالة، ثم حدّث السيكوانس.','Premiere is not ready. Check dialogs or work in progress, then refresh.'],
 NO_SEQUENCE:['افتح مشروع وسيكوانس في Premiere.','Open a project and sequence in Premiere.'],
 UNSAVED_PROJECT:['احفظ المشروع أولًا ثم أعد المعاينة.','Save the project before previewing changes.'],
 WORKING_COPY_REQUIRED:['لازم نسخة عمل مؤكدة. اكتب «أنشئ نسخة عمل» ثم راجعها.','Type “Create working copy” and review it first.'],
 SELECTION_REQUIRED:['حدّد كليب واحد من النوع المطلوب على نسخة العمل.','Select one matching clip on the working copy.'],
 STALE_PROPOSAL:['الخطة انتهت أو الهدف اتغيّر. اطلب معاينة جديدة.','Plan expired or target changed. Request a fresh preview.'],
 PREFLIGHT_FAILED:['فحص الجاهزية لم يؤكد أمان الخطوة. راجع الهدف والصلاحيات.','Preflight did not confirm this action. Check target and permissions.'],
 INVALID_ARGUMENT:['راجع القيمة والتوقيت وحدود السيكوانس.','Check the value, time and sequence bounds.'],
 BUSY:['فيه طلب قيد التنفيذ. انتظر النتيجة قبل طلب جديد.','Another request is in progress.'],
 CHAT_CONFIG:['مسارات المحركات المحلية تحتاج إعداد. راجع إعدادات Chat Pro.','Check local engine configuration for Chat Pro.'],
 CHAT_DENIED:['الأداة غير متاحة للتنفيذ من الشات.','This action is not enabled in chat.'],
 HOST_UNVERIFIED:['النتيجة مش مؤكدة؛ افحص التايم لاين قبل أي محاولة جديدة.','Outcome uncertain. Inspect the timeline before any retry.'],
 TRACK_LOCKED:['فيه تراك مقفول أو حالة القفل مش واضحة. مش هافرّغ النسخة جزئيًا. راجع التراكات الأول.','A track is locked or its lock state is unknown. Review the tracks before clearing the copy.'],
 TIMELINE_EMPTY:['التايم لاين مفيهوش كليبات صوت أو فيديو.','There are no video or audio clips to clear.'],
 CLEAR_LIMIT:['الحد الأقصى ١٠٠٠ كليب عشان نقدر نتحقق من كل كليب.','A complete review is limited to 1,000 clips.'],
 CHAT_RECOVERY:['فيه استرداد معلّق في Premiere مانع التعديلات. افتح Bridge → Connect وراجع الاسترداد وحالة التايم لاين قبل أي تعديل.','Pending recovery in Premiere blocks edits. Open Bridge → Connect to review recovery and inspect the timeline.'],
 CHAT_REFUSED:['المحرك رفض الطلب. افحص اتصال Bridge والهدف الحالي.','Request refused. Check Bridge and the current target.'],
 CHAT_TIMEOUT:['انتهت مهلة المحرك. افحص الحالة قبل إعادة الطلب.','Timed out. Inspect the current state before retrying.'],
 AI_OFF:['اختار Vertex AI أو fal.ai واضبط مفتاحه من الإعدادات. الأوامر المحلية متاحة.','Select and configure Vertex AI or fal.ai. Local commands remain available.'],
 AI_ERROR:['تعذر رد المزوّد المختار. راجع الاتصال والرصيد. لم أبدّل المزوّد.','Selected provider unavailable. Check connection and budget. No fallback.'],
 CANCELLED:['توقفت المتابعة. لو فيه أمر اتبعت، افحص نتيجته قبل التكرار.','Stopped waiting. Check any dispatched operation before retrying.'],
 MEDIA_ERROR:['تعذر فحص الملف أو تشغيل الأداة المحلية. راجع النوع ومسارات الأدوات.','Could not process this local file. Check file type and tool paths.']
};
function norm(s){return s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065Fـ]/g,'').replace(/[٠-٩]/g,v=>String(v.charCodeAt(0)-1632)).replace(/٫/g,'.').replace(/٪/g,'%').replace(/\s+/g,' ').trim();}
function time(v){
 if(!/^\d{1,6}(?::[0-5]\d){0,2}(?:\.\d{1,3})?$/.test(v))return NaN;
 return v.split(':').reduce((sum,x)=>sum*60+Number(x),0);
}
function edit(q){
 if(director.clearIntent.test(q))return [clear,{}];
 const split=q.match(/^(?:اقسم|قسم|افصل|اقطع|split|cut)(?: (?:الكليب|المقطع|the clip|clip|the selected clip))?(?: المحدد)? (?:عند|at) (?:الثاني[هة] )?([0-9:.]+)(?: ?(?:s|ث|ثاني[هة]))?$/);
 if(split&&Number.isFinite(time(split[1])))return ['split_clip',{time_seconds:time(split[1])}];
 if(/^(?:(?:اعمل|انشئ|جهز|خد) نسخ[هة](?: عمل| من السيكوانس)?|انسخ السيكوانس|create working copy|duplicate sequence|duplicate_sequence)$/.test(q))return ['duplicate_sequence',{}];
 if(/^(?:(?:اعمل|انشئ|خد) نقط[هة] (?:رجوع|استعاد[هة])|(?:create )?checkpoint|create_sequence_checkpoint)$/.test(q))return ['create_sequence_checkpoint',{}];
 const target=q.match(/^(add marker|(?:حط(?:لي| لي)?|اضف|ضيف(?:لي| لي)?|ضع) (?:ماركر|علام[هة])|go to|move playhead to|روح|انقل المؤشر)(?: (?:عند(?: الثاني[هة])?|الى|لثاني[هة]|الثاني[هة]|at))? (هنا|here|[\d.:]+)(?: ?(?:s|ث|ثاني[هة]))?$/);
 if(target){const marker=/marker|ماركر|علام/.test(target[1]);const n=time(target[2]);
  if(Number.isFinite(n)||(marker&&/^(here|هنا)$/.test(target[2])))return marker?['add_marker',{time_seconds:Number.isFinite(n)?n:'here',name:'anyheroes • Review'}]:['set_playhead_position',{time_seconds:n}];}
 const scale=q.match(/^(?:set scale|اضبط الزوم|زوم|اضبط الحجم) (?:على )?(\d{1,3}(?:\.\d{1,2})?)\s*%$/);
 if(scale&&+scale[1]>0)return ['set_clip_scale',{scale:+scale[1]}];
 const vol=q.match(/^(?:set volume|اضبط الصوت|مستوى الصوت) (?:على )?([+-]?\d{1,2}(?:\.\d{1,2})?)\s*(?:db|ديسيبل)$/);
 if(vol)return ['set_clip_volume',{volume_db:+vol[1]}];
 return null;
}
const pickLang=(lang,ar,en)=>lang==='en'?en:ar;
const isRecovery=code=>['CHAT_RECOVERY','HOST_RECOVERY_REQUIRED','abandoned_process_lease'].includes(code);
function problem(code,lang){const msg=errors[isRecovery(code)?'CHAT_RECOVERY':code]||(code==='CHAT_UNVERIFIED'?errors.HOST_UNVERIFIED:['تعذر إكمال الطلب. افحص اتصال Premiere من Bridge.','Request unavailable. Check Premiere in Bridge.']);return {kind:'error',text:msg[lang==='en'?1:0]};}
function info(text,extra){return Object.assign({kind:'info',text},extra);}
function list(query,page=0){
 const q=String(query||'').trim().slice(0,128).toLowerCase();
 const exact=catalog.get(q);
 const alias=norm(q).replace(/(^|\s)(?:ال)?(?:ماركر(?:ز|ات)?|علامات|علامه|علامة)(?=\s|$)/g,'$1marker');
 const ranked=exact?[exact]:view.search(rows,alias,'','');
 const total=ranked.length,pages=Math.ceil(total/20);
 page=Math.max(0,Math.min(Number.isInteger(page)?page:0,pages-1));
 const items=ranked.slice(page*20,page*20+20).map(t=>{
  const mode=t.run.gate!=='review'?(t.status==='blocked'?'blocked':t.status==='requires'?'requires':'guide'):
   reads.has(t.name)?'read':operations.has(t.name)?'review':['get_tool_schema','search_tools'].includes(t.name)?'local':'guide';
  return {name:t.name,ar:t.ar||view.labels[t.name]||t.roleAr,description:t.description,status:t.status,mode,engine:t.engine,stageLabelAr:t.stageLabelAr,stageLabelEn:t.stageLabelEn};
 });
 return {total,pages,page,items};
}
function search(query){return list(query).items;
}
function explain(t,l){
 const r=t.run,ar=l!=='en';
 const state={blocked:['غير متاحة','Unavailable'],requires:['متطلبات ناقصة','Prerequisite missing'],guarded:['محمية','Protected'],retest:['تحتاج إعادة اختبار','Retest required'],review:['دليل أداة، بدون تنفيذ','Guidance only, not executed']}[r.gate];
 const parts=[t.name+' · '+(state||['—','—'])[ar?0:1],r.reason,ar?t.roleAr:t.description,t.track,view.contractText(r),r.gate==='blocked'?'':r.before,r.check];
 return info(parts.filter(Boolean).join('\n'));
}
function related(q,base={},suggestions=[]){
 const refs=/احذف|امسح|شيل|كليب|مقطع|افكت|زوم|صوت|\b(?:delete|remove|cut|clip|effect|audio|volume|zoom)\b/i.test(q)?
  ['get_selected_clips','get_timeline_summary','inspect_edit_readiness']:
  /تصدير|صدر|رندر|export|render/.test(q)?['inspect_edit_readiness','get_offline_media','get_timeline_gaps']:
  ['get_timeline_summary','inspect_edit_readiness','get_selected_clips'];
 const usable=n=>reads.has(n)&&catalog.get(n)?.run.gate==='review';
 const tools=[...new Set([...(base.tools||[]),...suggestions,...refs].filter(usable))].slice(0,base.tab?2:3);
 return {...base,tools};
}
const requestedChange=q=>/^(?:please |عايز |لو سمحت )?(?:احذف|امسح|فضي|شيل|حط|ضيف|اضف|طبق|اعمل|قص|صدر|قسم|غير|ظبط|clear\b|remove\b|delete\b|apply\b|edit\b|make\b|export\b|render\b|add\b|set\b|cut\b|trim\b|split\b)/i.test(q)&&!/[?؟]/.test(q);
function createService(deps){
 const {actions,policy}=deps;
 function failed(code,l){
  if(isRecovery(code)&&deps.onRecovery)deps.onRecovery('HOST_RECOVERY_REQUIRED');
  return problem(code,l);
 }
 let pending=null,active=null,history=[],historyKey='';
 function resetConversation(){history=[];historyKey='';}
 function remember(user,reply){
  if(director.isPrivate(user)||director.isPrivate(reply))return;
  history=history.concat([{role:'user',text:user.slice(0,600)},{role:'model',text:reply.slice(0,900)}]).slice(-6);
 }
 const provider=()=>typeof deps.provider==='function'?deps.provider():'Local';
 function cancel(){pending=null;actions.cancel();if(active){active.cancelled=true;if(active.media&&deps.media)deps.media.cancel();}}
 async function job(l,work,isConfirmation,media){
  if(active)return problem('BUSY',l);
  if(!isConfirmation){pending=null;actions.cancel();}
  const ticket=active={cancelled:false,media};
  try{const result=await work(ticket);
   if(ticket.cancelled){actions.cancel();return problem('CANCELLED',l);}
   if(!result||!result.text)return problem('HOST_UNVERIFIED',l);
   if(result.spec)pending={id:result.spec.id,lang:l,sequenceId:result.context&&result.context.id,remaining:ticket.remaining||[]};
   return result;
  }catch(err){return failed(ticket.cancelled?'CANCELLED':media?'MEDIA_ERROR':err.code,l);}
  finally{active=null;}
 }
 function permission(key){
  if(!deps.snapshot)return true;
  const s=deps.snapshot();
  if(!s||s.permissions&&s.permissions[key]!==true)return false;
  return key!=='fullEditingAccess'||!s.currentLockOwner;
 }
 async function checkHost(){
  const current=active;
  if(deps.health){
   const h=await deps.health();
   if([h,h&&h.shared,h&&h.recovery].some(v=>v&&(v.recoveryRequired===true||v.reason==='abandoned_process_lease'||v.code==='HOST_RECOVERY_REQUIRED')))
    throw Object.assign(new Error('CHAT_RECOVERY'),{code:'CHAT_RECOVERY'});
   if(!h||h.healthy!==true||h.busyOperations>0||h.pendingCommands>0)throw Object.assign(new Error('HOST_BLOCKED'),{code:'HOST_BLOCKED'});
  }
  if(current&&current.cancelled)throw Object.assign(new Error('CANCELLED'),{code:'CANCELLED'});
 }
 async function read(n,l){
  const entry=catalog.get(n);
  if(!reads.has(n)||!entry||entry.authority!=='inspect'||entry.run.gate!=='review'||entry.engine!=='core')return problem('CHAT_DENIED',l);
  if(deps.readContext&&deps.nativeReads&&deps.nativeReads.has(n))return deps.readContext(l);
  await checkHost();
  const result=await actions.inspect(n,l);
  return Object.assign({kind:'result'},result);
 }
 // Native reads may veto a mismatched target, never authorize a mutation or replace Core's checks.
 async function checkTarget(id,l){
  if(!deps.readContext)return null;
  const current=await deps.readContext(l);
  if(!id||!current||!current.context||current.context.id!==id||!active||active.cancelled){
   actions.cancel();
   return current&&current.kind==='error'?current:problem('STALE_PROPOSAL',l);
  }
  return null;
 }
 async function propose(n,args,l){
  // clear_timeline is a local composition, not a catalog or free-form host route.
  const t=catalog.get(n===clear?'remove_from_timeline':n);if(!operations.has(n)||!t||t.authority!=='edit'||t.run.gate!=='review'||t.engine!=='core')return problem('CHAT_DENIED',l);
  if(!permission('fullEditingAccess'))return problem('EDIT_OFF',l);
  await checkHost();
  if(!permission('fullEditingAccess'))return problem('EDIT_OFF',l);
  const {spec,context}=await actions.prepare(n,args,l);
  if(!spec||!spec.id||spec.tool!==n)return problem('HOST_UNVERIFIED',l);
  const mismatch=await checkTarget(context&&context.id,l);if(mismatch)return mismatch;
  return {kind:'plan',context,spec,text:pickLang(l,'راجع الهدف والتغيير قبل التأكيد. لسه مفيش أي تعديل.','Review the target and change. Nothing has been applied yet.')};
 }
 async function startPlan(tool,args,l,ticket){
  try{return await propose(tool,args,l);}
  catch(err){
   if(tool!==clear||err.code!=='WORKING_COPY_REQUIRED'||ticket.cancelled)throw err;
   const copy=await propose('duplicate_sequence',{},l);
   if(copy.spec){
    ticket.remaining=[{tool:clear,args:{}}];
    copy.text=pickLang(l,'١. أنشئ نسخة عمل وافتحها. ٢. احذف كل كليبات الفيديو والصوت من النسخة فقط. كل خطوة بتأكيد منفصل؛ الأصل وملفات المصدر مش هيتغيّروا.',
     '1. Create and open a working copy. 2. Clear all video and audio clips from the copy only. Each step needs separate confirmation. The original and source files stay intact.');
   }
   return copy;
  }
 }
 async function named(name,l){
  const t=catalog.get(name);if(!t)return problem('CHAT_DENIED',l);
  if(t.run.gate!=='review')return explain(t,l);
  if(reads.has(name))return read(name,l);
  if(name==='create_sequence_checkpoint'||name==='duplicate_sequence')return propose(name,{},l);
  const examples={split_clip:'اقسم الكليب المحدد عند 00:12 / split clip at 00:12',set_clip_scale:'set scale 110%',set_clip_volume:'set volume -4 dB',add_marker:'add marker 00:12',set_playhead_position:'go to 00:12',get_tool_schema:'/schema sync_clips_by_audio',search_tools:'/tools audio'};
  const out=explain(t,l);if(examples[name])out.text+='\n'+pickLang(l,'مثال: ','Example: ')+examples[name];return out;
 }
 async function checkCaptions(l){
  const result=await read('get_timeline_summary',l);if(result.kind==='error')return result;
  const {context}=result,snap=deps.snapshot&&deps.snapshot();
  if(!snap||!context||!context.id||String(snap.sequenceId)!==String(context.id)||!Array.isArray(snap.captions)||!snap.captions.length)return info(pickLang(l,'مفيش كابشن مرتبط بالسيكوانس الحالية في ذاكرة اللوحة. ده مش دليل إن التايم لاين فاضي.','No matching caption session. This does not prove the timeline has no captions.'),{context,tab:'tabAI'});
  let invalid=0,overlaps=0,review=0,previous=0;
  for(const c of snap.captions){if(!c||!Number.isFinite(c.start)||!Number.isFinite(c.end)||c.start<0||c.end<=c.start||!String(c.text||'').trim()){invalid++;continue;}
   if(c.start<previous-.001)overlaps++;previous=Math.max(c.end,previous);if(c.auditoryReviewRequired)review++;
  }
  return {context,kind:'result',tab:'tabAddCaptions',text:pickLang(l,`ذاكرة الكابشن: ${snap.captions.length} شريحة، ${overlaps} تداخل، ${invalid} غير صالح، ${review} للمراجعة السمعية. الفحص مش معاينة للرندر.`,`Panel captions: ${snap.captions.length} cues, ${overlaps} overlaps, ${invalid} invalid, ${review} flagged for listening. Render not checked.`)};
 }
 function ask(input,opts){
  opts=opts||{};const l=opts.lang==='en'?'en':'ar';const say=(ar,en)=>pickLang(l,ar,en);
  if(active&&active.cancelled&&norm(String(input||''))==='/help')return Promise.resolve(info(say('الأمر السابق بيتوقف. تقدر تبحث عن الأدوات الآن، أو تطلب «لخّص السيكونس» بعد انتهاء القراءة.','Stopping the previous request. Browse Tools now, or try Summarize sequence once it finishes.')));
  return job(l,async ticket=>{
   const text=String(input||'').trim();if(!text||text.length>4000)return problem('INVALID_ARGUMENT',l);
   const q=norm(text),progress=(ar,en)=>{if(opts.onProgress)opts.onProgress(say(ar,en));};
   if(q==='/help'||q==='مساعده'||q==='مساعدة'||q==='help'||/^(?:اهلا|مرحبا|hello|hi|السلام عليكم|بتعمل ايه|what can you do)[؟?!.]*$/.test(q))return info(say('جرّب: لخّص السيكونس · اعرض الفجوات · أنشئ نسخة عمل · حط ماركر هنا · روح 00:12 · راجع الكابشن. اختار + لتحليل ملف محلي.','Try: Summarize sequence · Find gaps · Create working copy · Add marker here · Go to 00:12 · /captions. Use + to analyze a local file.'),{tools:['get_timeline_summary','inspect_edit_readiness','duplicate_sequence']});
   if(/^\/schema [a-z0-9_]+$/.test(q)){
    const name=q.slice(8),t=catalog.get(name);if(!t)return problem('CHAT_DENIED',l);
    if(t.engine!=='studio')return explain(t,l);
    const data=await deps.studio('get_tool_schema',{name},'studio');if(!data||data.name!==name||!data.inputSchema)return problem('HOST_UNVERIFIED',l);
    return {kind:'result',text:name+' · Studio\n'+say('الحقول المطلوبة: ','Required: ')+(data.inputSchema.required||[]).join(', ')+'\n'+Object.keys(data.inputSchema.properties||{}).join(', ')};
   }
   if(q.startsWith('/tools ')||q==='/tools'||q.startsWith('ابحث عن اداة ')){
    const found=list(q.replace(/^(?:\/tools|ابحث عن اداة)\s*/,''));return info(say('عدد النتائج: '+found.total+' · تصفّح كل الصفحات من زر الأدوات.','Found '+found.total+' · Browse all pages in Tools.'),{tools:found.items.map(t=>t.name)});
   }
   if(q==='/captions'||/^(?:راجع|افحص) (?:ال)?كابشن$|^check captions$/.test(q))return checkCaptions(l);
   if(catalog.has(q))return named(q,l);
   const hit=readIntents.find(([pattern])=>pattern.test(q.replace(/[?؟]$/,'')));
   if(hit){progress('باقرأ السيكوانس…','Reading sequence…');return read(hit[1],l);}
   const action=edit(q);if(action){progress('باثبّت الهدف وأراجع المدخلات…','Checking targets…');return startPlan(action[0],action[1],l,ticket);}
   if(deps.timelineQuestion&&deps.timelineQuestion(q))return read('get_timeline_summary',l);
   const mode=director.workflow(q,l),change=requestedChange(q);
   const fallback=()=>related(q,info(change?say('مش متاح تنفيذ الطلب ده مباشرة. مفيش تعديل اتعمل. اختار فحص مناسب:','This edit is not available directly. No changes made. Try one of these checks:'):
    say('محتاج تفاصيل أكتر. اختار فحص أو اكتب /help.','Please add a detail, choose a check or type /help.')));
   const suggestion=policy.recipe(text,l)||(mode?{kind:'plan',text:say('اختر إعدادات المونتاج وراجع الخطة قبل القص.','Choose the editing settings and review the cut first.'),tools:[]}:null);
   if(mode&&suggestion)Object.assign(suggestion,mode);
   if(opts.ai===true){
    if(director.isPrivate(text))return info(say('احذف المسارات أو بيانات الدخول من الرسالة الأول. لم تُرسل.','Remove local paths or credentials. Message not sent.'));
    const model=opts.model||'panel';
    if(!director.models().some(x=>x.id===model))return problem('AI_OFF',l);
    if(!permission('allowPaidExternalCredits'))return problem('CREDITS_OFF',l);
    if(!deps.ai)return problem('AI_OFF',l);
    const family=/مؤتمر|conference/i.test(text)?'event_conference':'doctor_tips';
    const playbook=deps.playbook?deps.playbook(family):map.stages.map(s=>s.order+') '+s.en+' ['+s.defaultTrack+'] ← '+rows.filter(t=>t.stage===s.id&&t.run.gate==='review'&&reads.has(t.name)).map(t=>t.name).join(', ')).join('\n');
    const state=deps.readContext?await deps.readContext(l):null;
    if(ticket.cancelled)return problem('CANCELLED',l);
    const context=state&&state.context?Object.assign({},state.context):null;
    const key=JSON.stringify([model,model==='panel'?provider():'fal',context&&context.id,l]);
    if(key!==historyKey){resetConversation();historyKey=key;}
    const rules=director.plannerPrompt(policy.prompt({lang:l,family,playbook}),context,[...reads],[...operations]);
    progress('بافهم طلبك وباختار الخطوة المناسبة…','Planning your edit…');
    if(!permission('allowPaidExternalCredits'))return problem('CREDITS_OFF',l);
    let answer;try{answer=await deps.ai(rules,text,{model,history:history.map(x=>({...x}))});}catch(err){
     const failed=problem(err.code==='AI_OFF'?'AI_OFF':'AI_ERROR',l);
     if(mode&&suggestion&&!ticket.cancelled&&historyKey===key)return related(q,{...suggestion,text:failed.text+'\n'+say('المسار المحلي متاح: ','Local option: ')+suggestion.text});
     return failed;
    }
    if(ticket.cancelled||historyKey!==key||typeof answer!=='string'||!answer.trim())return problem('AI_ERROR',l);
    const proposal=director.decode(answer,q,reads,operations);
    if(proposal.invalid)return fallback();
    const steps=proposal.steps;
    if(steps.length){
     const next=steps[0];
     if(deps.readContext){const mismatch=await checkTarget(context&&context.id,l);if(mismatch)return mismatch;}
     if(reads.has(next.tool))return read(next.tool,l);
     progress('براجع هوية السيكوانس ونطاق التعديل…','Checking sequence and targets…');
     const result=await startPlan(next.tool,next.args,l,ticket);
     if(result.spec){
      if(context&&result.context.id!==context.id){actions.cancel();return problem('STALE_PROPOSAL',l);}
      if(!ticket.remaining)ticket.remaining=steps.slice(1);
      if(ticket.remaining.length)result.text+='\n'+say('الخطوات بالترتيب، كل خطوة بتأكيد منفصل: ','Each step requires review: ')+steps.map(x=>x.tool).join(' → ');
     }
     return result;
    }
    const reply=String(proposal.reply||'').replace(/^(?:اقتراح فقط[،,]? بدون تنفيذ|advice only\.? no action taken)\s*:\s*/i,'').trim().slice(0,6000);
    const meaningful=reply&&norm(reply)!==q&&!director.isPrivate(proposal.reply);
    if(!meaningful)return suggestion?related(q,suggestion):{...fallback(),kind:'plan'};
    const target=director.workflow(q,l,proposal.mode);
    remember(text,reply);
    if(!change&&!target&&!suggestion)return info(reply);
    const out={kind:'plan',text:reply+(change?say('\nمفيش تعديل اتعمل.','\nNo changes made.') : ''),
      tools:suggestion&&suggestion.tools,tab:suggestion&&suggestion.tab,...target};
    return related(q,out,proposal.suggestions);
   }
   if(suggestion)return related(q,suggestion);
   return fallback();
  });
 }
 async function confirm(id){
  const entry=pending,l=entry?entry.lang:'ar';
  if(!entry||entry.id!==id){pending=null;actions.cancel();return problem('STALE_PROPOSAL',l);}
  pending=null;
  return job(l,async ticket=>{
   if(!permission('fullEditingAccess')){actions.cancel();return problem('EDIT_OFF',l);}
   await checkHost();
   const mismatch=await checkTarget(entry.sequenceId,l);if(mismatch)return mismatch;
   if(!permission('fullEditingAccess')){actions.cancel();return problem('EDIT_OFF',l);}
   const completed=Object.assign({kind:'result'},await actions.confirm(id,l));
   if(!entry.remaining.length||ticket.cancelled||completed.kind!=='result'||!completed.context||!completed.context.id)return completed;
   const next=entry.remaining[0];
   // Never inherit consent. A verified change may only be followed by a fresh preview.
   const stop=msg=>{actions.cancel();return {...completed,text:completed.text+'\n'+pickLang(l,'توقّفت الخطة قبل الخطوة التالية: ','Plan stopped before next step: ')+msg};};
   try{
    const stale=await checkTarget(completed.context.id,l);if(stale)return stop(stale.text);
    const result=await propose(next.tool,next.args,l);
    if(!result.spec)return stop(result.text);
    if(result.context.id!==completed.context.id)return stop(problem('STALE_PROPOSAL',l).text);
    ticket.remaining=entry.remaining.slice(1);
    return {...result,text:completed.text+'\n'+result.text};
   }catch(err){return stop(failed(err.code,l).text);}
  },true);
 }
 function media(action,input,l){return job(l,async ticket=>{
  if(!['probe','silence','reference','motion','pipeline'].includes(action))return problem('CHAT_DENIED',l);
  if(['probe','silence','reference'].includes(action)){input=await deps.pick(action,l);if(!input||ticket.cancelled)return info(pickLang(l,'لم يتم اختيار ملف.','No file selected.'));}
  return deps.media.run(action,action==='pipeline'?'':input,l||'ar');
 },false,true);}
 return {provider,ask,confirm,cancel,media,search,list,models:director.models,resetConversation,refresh:l=>job(l,()=>read('get_timeline_summary',l)),tool:(n,l)=>job(l,()=>named(n,l))};
}
module.exports={createService};
