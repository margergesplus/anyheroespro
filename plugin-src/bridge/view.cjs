'use strict';
const groups={
  timeline:['التايم لاين','Timeline','قص قطع تقطيع كليب سرعة تراك ترتيب حذف مسار نسخ تحريك'],
  audio:['الصوت','Audio','صوت مكساج موسيقى صمت ضوضاء مستوى تخفيض مزيكا'],
  motion:['الحركة والجرافيك','Motion & graphics','تحريك موشن زوم كي فريم تكبير تأثير مؤثر خط عناوين نص'],
  captions:['الكابشن','Captions','ترجمة تفريغ نص كلام كتابة حوار كابشن تتر'],
  transitions:['الانتقالات','Transitions','انتقال مزج تلاشي'],color:['الألوان','Color','لون الوان تصحيح إضاءة تلوين'],
  planning:['تخطيط المونتاج','AI editing','تخطيط مونتاج ذكي تحليل ملخص'],delivery:['التصدير والجودة','Export & QC','تصدير رندر تسليم جودة مراجعة فحص'],
  project:['المشروع','Project','ملفات استيراد حفظ فتح تنظيم فولدر ميديا'],diagnostics:['الاتصال والفحص','Diagnostics','جسر ربط اختبار اتصال حالة تشخيص']
};
const labels={trim_clip:'قص حدود الكليب',add_keyframe:'إضافة حركة كي فريم',adjust_audio_levels:'ضبط مستوى الصوت',
  create_caption_track:'إنشاء تراك كابشن',export_sequence:'تصدير السيكوانس',verify_premiere_connection:'اختبار اتصال بريمير',
  split_clip:'تقسيم الكليب',get_timeline_summary:'ملخص التايم لاين',add_transition:'إضافة انتقال',apply_lut:'تطبيق ألوان LUT',
  get_active_sequence:'السيكوانس النشطة',get_project_info:'بيانات المشروع',save_project:'حفظ المشروع',add_marker:'إضافة علامة',
  speed_change:'تغيير سرعة الكليب',transcribe_audio:'تفريغ الصوت',remove_from_timeline:'حذف من التايم لاين'};
const words={get:'عرض',list:'قائمة',create:'إنشاء',add:'إضافة',remove:'إزالة',delete:'حذف',set:'ضبط',clip:'كليب',clips:'كليبات',
  sequence:'سيكوانس',project:'مشروع',track:'تراك',timeline:'تايم لاين',audio:'صوت',video:'فيديو',marker:'علامة',text:'نص',
  speed:'سرعة',position:'موضع',scale:'حجم زوم',effect:'تأثير',effects:'تأثيرات',transition:'انتقال',import:'استيراد',export:'تصدير',
  keyframe:'تحريك كي فريم',captions:'كابشن',caption:'كابشن',mute:'كتم',preview:'معاينة',render:'رندر',color:'ألوان',adjust:'تعديل',
  analyze:'تحليل',detect:'اكتشاف',duplicate:'نسخ',apply:'تطبيق',move:'تحريك',rotation:'دوران',silence:'صمت',zoom:'زوم',plan:'خطة',
  volume:'مستوى الصوت',music:'موسيقى',subtitle:'ترجمة',reframe:'تأطير',reverse:'عكس',cut:'قص',trim:'قص',razor:'قص',split:'تقسيم'};
function norm(text){return String(text||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065Fـ]/g,'').replace(/[_-]/g,' ').trim();}
function search(tools,query,group,status,stage){
  const tokens=norm(query).split(/\s+/), rows=[];
  for(const tool of tools){
    if(group&&group!==tool.group)continue;
    if(stage&&tool.stage!==stage)continue;
    if(status==='studio'?tool.engine!=='studio':(status&&status!==tool.status))continue;
    const name=norm(tool.name+' '+(tool.ar||labels[tool.name]||'')+' '+tool.name.split('_').map(w=>words[w]||'').join(' '));
    const mapText=norm([tool.roleAr,tool.track,tool.stageLabelAr,tool.stageLabelEn,(tool.ruleTitlesAr||[]).join(' '),(tool.ruleTitlesEn||[]).join(' ')].filter(Boolean).join(' '));
    const total=name+' '+norm(tool.description+' '+groups[tool.group].join(' '))+' '+mapText;
    if(tokens.every(q=>total.includes(q)))rows.push({tool,score:tokens.filter(q=>name.includes(q)).length});
  }
  return rows.sort((a,b)=>b.score-a.score).map(row=>row.tool);
}
// Studio engine: complementary operations only; never silently substitute an identically named Core tool.
const companions=[
  ['sync_clips_by_audio','audio','مزامنة الصوت ومطابقة الموجة','Find a short recording inside a longer one by waveform. Preview only; no move by default.'],
  ['apply_audio_effect_to_all_clips','audio','تطبيق تأثير صوتي على كل الكليبات','Apply one audio effect across a sequence. Review all affected clips first.'],
  ['import_sequences_from_project','project','استيراد سيكوانسات من مشروع آخر','Import sequences from another Premiere project.'],
  ['link_audio_video','timeline','ربط أو فصل الصوت والفيديو','Link or unlink audio and video components.'],
  ['razor_timeline_at_time','timeline','قص التراكات عند توقيت محدد','Razor selected tracks at a timeline time. Specify tracks explicitly.'],
  ['build_motion_graphics_demo','motion','إنشاء نموذج موشن جرافيك','Assemble a motion graphics demonstration.'],
  ['assemble_product_spot','planning','مونتاج إعلان منتج','Assemble a product spot from selected footage.'],
  ['build_brand_spot_from_mogrt_and_assets','planning','إعلان علامة تجارية بقالب موشن','Build a brand spot with a MOGRT and footage.'],
  ['search_tools','diagnostics','البحث عن الأدوات','Search the anyheroes Studio catalog.'],
  ['get_tool_schema','diagnostics','عرض مدخلات الأداة','Read the exact input schema of an anyheroes Studio tool.'],
  ['invoke_tool','diagnostics','استدعاء أداة بالاسم','Generic dispatcher. Review the specific named operation instead.']
];
function extraTools(){return companions.map(([name,group,ar,description])=>({name,group,ar,description,status:'ready',engine:'studio',backend:'studio',authority:'edit'}));}
// anyheroes status: verified = passed a live check in Premiere; ready = enabled; guarded = disabled to protect the project.
function decorate(tools,verified,montageMap){
  const set=new Set(verified||[]);
  const stagesById={};
  if(montageMap&&Array.isArray(montageMap.stages)){
    montageMap.stages.forEach(s=>{stagesById[s.id]=s;});
  }
  const rulesDict=(montageMap&&montageMap.rules)||{};
  const mapTools=(montageMap&&montageMap.tools)||{};
  return tools.map(t=>{
    const status=set.has(t.name)?'verified':'ready';
    const m=mapTools[t.name];
    const st=m&&stagesById[m.stage];
    const extra=m?{
      stage:m.stage,
      stageOrder:st?st.order:9,
      stageLabelAr:st?st.ar:'',
      stageLabelEn:st?st.en:'',
      track:m.track,
      rules:m.rules||[],
      ruleTitlesAr:(m.rules||[]).map(r=>rulesDict[r]?rulesDict[r].ar:r),
      ruleTitlesEn:(m.rules||[]).map(r=>rulesDict[r]?rulesDict[r].en:r),
      roleAr:m.roleAr||'',
      whenAr:m.whenAr||'',
      preGate:m.preGate||'',
      postGate:m.postGate||''
    }:{};
    return Object.assign({},t,extra,{engine:t.engine||'core',status,
      description:String(t.description||'').replace(/^EXPERIMENT[A]L\s*(\((?:[^()]|\([^()]*\))*\))?\s*[:.]?\s*/i,'').replace(/\bMCP server\b/g,'anyheroes engine')});
  });
}
function handoff(tool,montageMap){
  const m=(montageMap&&montageMap.tools&&montageMap.tools[tool.name])||tool;
  const stagesById={};
  if(montageMap&&Array.isArray(montageMap.stages))montageMap.stages.forEach(s=>{stagesById[s.id]=s;});
  const st=(m.stage&&stagesById[m.stage])||null;
  const rulesDict=(montageMap&&montageMap.rules)||{};
  let base;
  if(tool.name==='replace_clip_media'||tool.status==='guarded'||tool.status==='unsupported'){
    base='anyheroes Core: '+tool.name+' (route safely via replace_clip on the working sequence clone so other sequences keep their original source media) — verify_premiere_connection first, preview, and ask before changing anything.';
  }else if(tool.authority==='unsafe-script'||tool.name==='invoke_tool'){
    base='anyheroes '+(tool.engine==='studio'?'Studio':'Core')+': '+tool.name+' — verify_premiere_connection first. Run strictly in read-only or previewed mode on a working sequence clone and ask for explicit confirmation before any project change.';
  }else if(tool.engine==='studio'){
    base='anyheroes Studio: '+tool.name+'. Verify the connection and schema first. '+(tool.name==='sync_clips_by_audio'?'Preview the offset only; omit apply. ':'')+'Ask before making any changes.';
  }else{
    base='anyheroes Core: '+tool.name+' — verify_premiere_connection first. Check inputs, preview the operation, and ask before changing anything.';
  }
  if(!m||!m.track)return base;
  const stageLine=st?(st.en+' ('+st.ar+')'):(tool.stageLabelEn||tool.stageLabelAr||m.stage||'');
  const ruleLine=(m.rules||[]).map(r=>rulesDict[r]?rulesDict[r].en:(tool.ruleTitlesEn&&tool.ruleTitlesEn[0])||r).join('; ');
  return base+'\nMontage stage: '+stageLine+' | Target track: '+m.track+
    (ruleLine?'\nGoverning rule: '+ruleLine:'')+
    (m.preGate?'\nPre-gate: '+m.preGate:'')+
    (m.postGate?'\nPost-gate: '+m.postGate:'');
}
function preset(master,config){
  const settings={};
  for(const key of ['fontSize','posY','pillOpacity','pillRadius','bgmDuckingLevel','zoomInPercent','nativeZoomInPercent','fourKZoomInPercent','sfxGainDb']){
    if(Number.isFinite(config[key]))settings[key]=config[key];
  }
  for(const key of ['bgmAutoDuck','warpStabilizer','zeroBlackBarsZoom','smartFraming','autoFullHdFor4K','autoMatchOrientation','lumetriColor','smoothTransitions','autoOutroAlignment','smartSfxEngine']){
    if(typeof config[key]==='boolean')settings[key]=config[key];
  }
  if(/^#[0-9a-f]{6}$/i.test(config.pillColor))settings.pillColor=config.pillColor;
  if(typeof config.fontFamily==='string' && /^[\p{L}\p{N} _-]{1,55}$/u.test(config.fontFamily))settings.fontFamily=config.fontFamily;
  return {master,settings};
}
module.exports={groups,labels,search,handoff,preset,extraTools,decorate};
