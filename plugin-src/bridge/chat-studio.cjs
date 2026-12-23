'use strict';
// anyheroes Studio · Native 3-Department / 22-Tool Production, Post-Production & Audio Suite.
// Full Frontend + Backend parity backed by local engines (FFmpeg, HyperFrames, OpenMontage, rea-video, Earshot, Premiere Bridge, ExtendScript)
// and personal BYOK cloud models (fal.ai, Google Gemini, Google Vertex AI, Deepgram).
const director = require('./chat-director.cjs');

const DEPARTMENTS = [
  {
    id: 'production',
    titleAr: 'استوديو الإخراج والإنتاج السينمائي',
    titleEn: 'Cinema Direction & Production Studio',
    subtitleAr: 'ابتكار الكادرات بالعدسات السينمائية، تزامن الكاميرات، المتحدث الرقمي، الكابشن، والموشن جرافيك الحتمي',
    subtitleEn: 'Camera & lens master shots, multi-angle sync, digital presenter, kinetic captions, and deterministic motion graphics',
    poster: 'assets/anyheroespro-studio-production.png',
    video: 'assets/anyheroespro-studio-production.webm',
    cardSheet: 'assets/anyheroespro-studio-cards-prod.png',
    sheetCols: 4
  },
  {
    id: 'post',
    titleAr: 'مختبر المؤثرات البصرية وما بعد الإنتاج',
    titleEn: 'VFX, Color & Post-Production Lab',
    subtitleAr: 'عزل العناصر بالليزر، تنظيف الكادر، ترقية 4K الفائقة، تتبع الحركة، إعادة إضاءة المشاهد، والتأطير الذكي',
    subtitleEn: 'Alpha subject isolation, clean-plate object erase, 4K crystal upscale, motion tracking, studio relighting, and smart reframing',
    poster: 'assets/anyheroespro-studio-post.png',
    video: 'assets/anyheroespro-studio-post.webm',
    cardSheet: 'assets/anyheroespro-studio-cards-post.png',
    sheetCols: 4
  },
  {
    id: 'audio',
    titleAr: 'جناح الهندسة الصوتية والسرد والدبلجة',
    titleEn: 'Acoustic Mastering, Story & Dubbing Suite',
    subtitleAr: 'تفريغ وسرد متعدد اللغات، تعليق صوتي إذاعي، مؤثرات Earshot السينمائية، تأليف موسيقي، وفصل المسارات -16 LUFS',
    subtitleEn: 'Multilingual story transcription, broadcast voiceovers, 116-cue Earshot SFX, custom scoring, and -16 LUFS stem isolation',
    poster: 'assets/anyheroespro-studio-audio.png',
    video: 'assets/anyheroespro-studio-audio.webm',
    cardSheet: 'assets/anyheroespro-studio-cards-audio.png',
    sheetCols: 3
  }
];

const TOOLS = [
  // ── 1. PRODUCTION DEPARTMENT (8 tools, 4x2 sprite sheet) ──
  {
    id: 'cinematic_lab',
    department: 'production',
    tileIndex: 0,
    mode: 'cloud',
    engine: 'fal.ai · Veo 3.1 / Nano Banana 3',
    badgeAr: 'سحابي · كاميرا وعدسات',
    badgeEn: 'Cloud · Camera & Lens',
    titleAr: 'مختبر الإخراج السينمائي',
    titleEn: 'Cinematic Lab',
    descAr: 'توليد لقطات ماستر سينمائية وكادرات B-Roll باختيار الكاميرا والعدسة وفتحة الإضاءة مع الاستيراد المباشر لبريمير.',
    descEn: 'Create high-fidelity master shots and B-roll with cinema camera, lens, and aperture presets imported straight to Premiere.',
    placeholderAr: 'صف المشهد السينمائي… مثال: كادر عريض لاستوديو حديث بإضاءة زرقاء ملكية وحواف برونزية دافئة',
    placeholderEn: 'Describe your master shot, e.g. Wide studio frame with royal sapphire key light and warm bronze rim light',
    falEndpoint: 'fal-ai/veo3.1/fast',
    stepsAr: ['وصف المشهد', 'الكاميرا والعدسة', 'التوليد والاستيراد'],
    stepsEn: ['Describe', 'Configure Rig', 'Generate & Import'],
    controls: [
      {
        id: 'cameraRig',
        labelAr: 'الكاميرا والعدسة',
        labelEn: 'Camera & Lens',
        options: [
          ['arri_cooke', 'ARRI Alexa 35 · Cooke Anamorphic f/2.0', 'ARRI Alexa 35 · Cooke Anamorphic f/2.0'],
          ['venice_zeiss', 'Sony Venice 2 · Zeiss Supreme Prime f/1.4', 'Sony Venice 2 · Zeiss Supreme Prime f/1.4'],
          ['red_panavision', 'RED V-Raptor 8K · Panavision C-Series f/2.8', 'RED V-Raptor 8K · Panavision C-Series f/2.8'],
          ['c500_canon', 'Canon EOS C500 II · K35 Vintage Prime f/1.8', 'Canon EOS C500 II · K35 Vintage Prime f/1.8']
        ]
      },
      {
        id: 'outputKind',
        labelAr: 'نوع المخرج',
        labelEn: 'Output Type',
        options: [
          ['video_6s', 'فيديو سينمائي متحرك (Veo 3.1 · 6s)', 'Cinematic Video Clip (Veo 3.1 · 6s)'],
          ['still_2k', 'كادر مرجعي فائق الدقة (Nano Banana 3 · 2K)', 'Master Still Frame (Nano Banana 3 · 2K)']
        ]
      }
    ]
  },
  {
    id: 'multi_cam',
    department: 'production',
    tileIndex: 1,
    mode: 'local',
    engine: 'Premiere Timeline · Multi-Angle Sync',
    badgeAr: 'محلي · تزامن زوايا',
    badgeEn: 'Local · Multi-Angle',
    titleAr: 'تزامن وتوليف الكاميرات',
    titleEn: 'Multi-Cam',
    descAr: 'فحص ومزامنة زوايا التصوير المتعددة صوتيًا وتطبيق إيقاع القطع المتبادل بين الكاميرات على نسخة عمل آمنة.',
    descEn: 'Inspect and align multiple camera tracks by audio waveform and apply speaker-driven angle cuts on a working copy.',
    placeholderAr: 'ملاحظات الزوايا (اختياري)… مثال: الكاميرا الرئيسية V1 وزاوية الضيف القريبة V2',
    placeholderEn: 'Angle notes (optional), e.g. Main wide angle on V1, close-up guest angle on V2',
    stepsAr: ['فحص التراكات', 'إيقاع التبديل', 'تنفيذ المزامنة'],
    stepsEn: ['Inspect Tracks', 'Switch Cadence', 'Sync & Apply'],
    hostOperation: 'multicam_sync',
    bridgeTools: ['plan_media_synchronization', 'plan_multicam_angle_switches', 'sync_clips_by_audio'],
    controls: [
      {
        id: 'switchStyle',
        labelAr: 'أسلوب التبديل',
        labelEn: 'Switch Pattern',
        options: [
          ['speaker_active', 'تبديل ذكي حسب المتحدث النشط (4–6 ثوانٍ)', 'Active Speaker Cadence (4–6s)'],
          ['fast_dialogue', 'حوار تفاعلي سريع (2.5–4 ثوانٍ)', 'Fast Dialogue Ping-Pong (2.5–4s)'],
          ['cinematic_hold', 'تثبيت سينمائي متأنٍ (6–9 ثوانٍ)', 'Measured Cinematic Hold (6–9s)']
        ]
      }
    ]
  },
  {
    id: 'motion_director',
    department: 'production',
    tileIndex: 2,
    mode: 'cloud',
    engine: 'fal.ai · Seedance 2.5 Camera Rig',
    badgeAr: 'سحابي · مسار كاميرا 3D',
    badgeEn: 'Cloud · 3D Camera Move',
    titleAr: 'مخرج الحركة والكاميرا',
    titleEn: 'Motion Director',
    descAr: 'تحريك الكادرات والصور الثابتة بمسارات كاميرا سينمائية احترافية (Dolly, Orbit, Crane, FPV) عبر محرك Seedance 2.5.',
    descEn: 'Animate stills or scenes with precision 3D camera trajectories (Dolly, Orbit, Crane, FPV) via Seedance 2.5.',
    placeholderAr: 'صف المشهد أو ارفع صورة محليًا لتحريك الكاميرا داخلها…',
    placeholderEn: 'Describe the scene or attach a local still frame to direct camera movement…',
    falEndpoint: 'bytedance/seedance-2.5/flash/text-to-video',
    acceptsLocalImage: true,
    stepsAr: ['الكادر أو الوصف', 'مسار الكاميرا', 'الرندر والاستيراد'],
    stepsEn: ['Frame / Prompt', 'Camera Trajectory', 'Render & Import'],
    controls: [
      {
        id: 'cameraMove',
        labelAr: 'حركة الكاميرا',
        labelEn: 'Camera Movement',
        options: [
          ['dolly_in', 'دفع سينمائي للأمام (Smooth Dolly-In)', 'Smooth Dolly-In Push'],
          ['orbit_arc', 'دوران مداري ثلاثي الأبعاد (360° Parallax Orbit)', '3D Parallax Orbit Arc'],
          ['crane_reveal', 'رافعة سينمائية للأعلى (Crane Reveal Up)', 'Cinematic Crane Reveal'],
          ['handheld_docu', 'كاميرا وثائقية حية متزنة (Organic Handheld)', 'Balanced Documentary Handheld']
        ]
      }
    ]
  },
  {
    id: 'ai_transitions',
    department: 'production',
    tileIndex: 3,
    mode: 'local',
    engine: 'Premiere Transitions + Veo 3.1 Morph',
    badgeAr: 'تايم لاين + سحابي',
    badgeEn: 'Timeline + Cloud Morph',
    titleAr: 'انتقالات المشاهد الذكية',
    titleEn: 'AI Transitions',
    descAr: 'تطبيق انتقالات احترافية متزامنة بين مشاهد التايم لاين فورًا أو توليد جسر انتقال بصري سحابي بين لقطتين.',
    descEn: 'Apply handle-safe smooth transitions across timeline cuts immediately or generate a cloud morph bridge.',
    placeholderAr: 'وصف جسر الانتقال البصري (اختياري عند التوليد السحابي)…',
    placeholderEn: 'Visual bridge prompt (optional when generating cloud morph)…',
    falEndpoint: 'fal-ai/veo3.1/fast',
    hostOperation: 'apply_transitions',
    bridgeTools: ['list_available_transitions', 'batch_add_transitions'],
    stepsAr: ['نوع الانتقال', 'التطبيق على السيكونس'],
    stepsEn: ['Transition Style', 'Apply to Sequence'],
    controls: [
      {
        id: 'transitionStyle',
        labelAr: 'نمط الانتقال',
        labelEn: 'Transition Mode',
        options: [
          ['local_smooth_dissolve', 'دمج سينمائي ناعم فوري على التايم لاين (Cross Dissolve · 8f)', 'Timeline Smooth Dissolve (Instant · 8 frames)'],
          ['local_flash_zoom', 'انتقال زووم ولمعة إيقاعية (Master 1 Punch & Glint)', 'Timeline Master Punch & Glint'],
          ['cloud_veo_morph', 'توليد جسر انتقال سحابي بالذكاء الاصطناعي (Veo 3.1 · BYOK)', 'Cloud AI Morph Bridge (Veo 3.1 · BYOK)']
        ]
      }
    ]
  },
  {
    id: 'avatar_studio',
    department: 'production',
    tileIndex: 4,
    mode: 'local',
    engine: 'OpenMontage · Presenter & Lip-Sync',
    badgeAr: 'مسار متحدث رقمي',
    badgeEn: 'Presenter Pipeline',
    titleAr: 'استوديو المتحدث الرقمي',
    titleEn: 'Avatar Studio',
    descAr: 'بناء وتجهيز مسار فيديو متحدث رقمي متكامل (النص، النبرة الصوتية، وتقسيم المشاهد) عبر محرك OpenMontage.',
    descEn: 'Build a complete talking-presenter production script, voice cue sheet, and stage plan via OpenMontage.',
    placeholderAr: 'اكتب نص رسالة المتحدث الرقمي (الهوك + الفكرة + الدعوة للإجراء)…',
    placeholderEn: 'Enter presenter script (hook, core message, and call to action)…',
    pipeline: 'avatar-spokesperson',
    hostOperation: 'openmontage_plan',
    stepsAr: ['النص والمنصة', 'شخصية المتحدث', 'بناء خطة الإنتاج'],
    stepsEn: ['Script & Format', 'Presenter Persona', 'Build Production Plan'],
    controls: [
      {
        id: 'personaStyle',
        labelAr: 'طابع المتحدث',
        labelEn: 'Presenter Style',
        options: [
          ['executive_studio', 'رسمي تنفيذي داخل استوديو إضاءة داكنة', 'Executive Dark-Studio Presenter'],
          ['medical_consultant', 'استشاري طبي موثوق وهادئ النبرة', 'Trusted Clinical & Medical Presenter'],
          ['dynamic_creator', 'صانع محتوى حيوي سريع الإيقاع (UGC / Reels)', 'Dynamic Social Reels Creator']
        ]
      }
    ]
  },
  {
    id: 'captions_engine',
    department: 'production',
    tileIndex: 5,
    mode: 'local',
    engine: 'Add Captions Pro · 3D Kinetic Shader',
    badgeAr: 'محلي · فوري للتايم لاين',
    badgeEn: 'Local · Direct Render',
    titleAr: 'محرك الكابشن السينمائي',
    titleEn: 'Captions Engine',
    descAr: 'تطبيق الكابشن المنسّق بالباليتة المختارة مع حركة الكلمات المميزة مباشرة على السيكونس، أو فتح Add Captions Pro.',
    descEn: 'Render styled 3D kinetic captions directly onto the active sequence, or open Add Captions Pro.',
    placeholderAr: 'ملاحظة اختيارية أو اضغط تشغيل لتطبيق الكابشن النشط مباشرة…',
    placeholderEn: 'Optional note, or click Run to apply active captions directly to your timeline…',
    tab: 'tabAddCaptions',
    hostOperation: 'captions_engine_run',
    stepsAr: ['اختيار القالب', 'التطبيق أو فتح المحرر'],
    stepsEn: ['Select Style', 'Render or Open Studio'],
    controls: [
      {
        id: 'captionAction',
        labelAr: 'وضع التنفيذ',
        labelEn: 'Execution Action',
        options: [
          ['render_emerald', 'تطبيق كابشن 3D الأخضر والأورنج الأساسي على التايم لاين الآن', 'Render Classic Emerald & Orange 3D Captions Now'],
          ['render_sapphire', 'تطبيق كابشن هوية الموقع (Royal Sapphire & Bronze) الآن', 'Render Website Royal Sapphire & Bronze Captions Now'],
          ['open_inspector', 'فتح لوحة تحرير Add Captions Pro الكاملة', 'Open Full Add Captions Pro Inspector']
        ]
      }
    ]
  },
  {
    id: 'reference_hub',
    department: 'production',
    tileIndex: 6,
    mode: 'local',
    engine: 'rea-video + FFmpeg Storyboard',
    badgeAr: 'محلي · تحليل مرجعي',
    badgeEn: 'Local · REA Video',
    titleAr: 'مركز تحليل المراجع',
    titleEn: 'Reference Hub',
    descAr: 'تفكيك أي فيديو مرجعي على جهازك عبر rea-video + FFmpeg لاستخراج حدود اللقطات، متوسط سرعة القص، ولوحة المشاهد.',
    descEn: 'Decompose any local reference video via rea-video + FFmpeg into timed shot boundaries, pacing stats, and a visual contact sheet.',
    placeholderAr: 'اضغط تشغيل لاختيار فيديو مرجعي من جهازك (أو توليد لوحة مرجعية سحابية)…',
    placeholderEn: 'Click Run to pick a local reference video for offline shot decomposition…',
    mediaAction: 'reference',
    stepsAr: ['اختيار المرجع', 'تحليل اللقطات والإيقاع'],
    stepsEn: ['Pick Reference', 'Shot & Pacing Breakdown'],
    controls: [
      {
        id: 'refMode',
        labelAr: 'نوع التحليل',
        labelEn: 'Analysis Mode',
        options: [
          ['local_decompose', 'تفكيك فيديو مرجعي محلي (rea-video + لوحة مشاهد بدون رفع)', 'Offline Reference Video Decomposition (rea-video)'],
          ['timeline_rea_audit', 'فحص وتصنيف لقطات التايم لاين الحالي (11-Class REA Taxonomy)', 'Audit Active Premiere Timeline Clips (REA Taxonomy)']
        ]
      }
    ]
  },
  {
    id: 'motion_graphics',
    department: 'production',
    tileIndex: 7,
    mode: 'local',
    engine: 'HyperFrames · GSAP HTML→Video',
    badgeAr: 'محلي · رندر وإدراج',
    badgeEn: 'Local · Render & Place',
    titleAr: 'استوديو الموشن جرافيك',
    titleEn: 'Motion Graphics',
    descAr: 'تصميم وفحص ورندر بطاقات العناوين وشرائط التعريف (Lower Thirds) بشفافية واستيرادها مباشرة لتراك الجرافيك في بريمير.',
    descEn: 'Author, lint, and render deterministic GSAP lower thirds and title cards via HyperFrames and import straight into Premiere.',
    placeholderAr: 'اكتب نص العنوان المتحرك (حتى 60 حرفًا)… مثال: د. مينا · استشاري جراحة الأوعية الدموية',
    placeholderEn: 'Enter title or lower-third text (up to 60 characters)…',
    mediaAction: 'motion',
    hostOperation: 'hyperframes_render',
    stepsAr: ['نص البطاقة', 'قالب الحركة', 'الفحص والرندر لبريمير'],
    stepsEn: ['Card Text', 'Motion Template', 'Lint, Render & Import'],
    controls: [
      {
        id: 'mographTemplate',
        labelAr: 'قالب الجرافيك',
        labelEn: 'Graphic Template',
        options: [
          ['lower_third_sapphire', 'شريط تعريف سافير وبرونز (Royal Sapphire Lower Third)', 'Royal Sapphire & Bronze Lower Third'],
          ['hero_title_card', 'بطاقة عنوان افتتاحي سينمائي (Cinema Center Title)', 'Cinematic Center Opener Card'],
          ['callout_emerald', 'بطاقة معلومة / رقم مميز (Emerald & Orange Callout)', 'Emerald & Orange Key Stat Callout']
        ]
      }
    ]
  },

  // ── 2. POST-PRODUCTION DEPARTMENT (8 tools, 4x2 sprite sheet) ──
  {
    id: 'rotoscope',
    department: 'post',
    tileIndex: 0,
    mode: 'cloud',
    engine: 'fal.ai · SAM-3 Subject Isolation',
    badgeAr: 'سحابي · عزل ألفا',
    badgeEn: 'Cloud · Alpha Cutout',
    titleAr: 'العزل الذكي للعناصر',
    titleEn: 'Rotoscope',
    descAr: 'تصدير فريم من المؤشر الحالي في بريمير أو اختيار صورة، وعزل المتحدث/المنتج بطبقات شفافة لإضافة النصوص خلفه.',
    descEn: 'Capture the current Premiere playhead frame or pick an image, isolate the subject cleanly into alpha layers, and import to Premiere.',
    placeholderAr: 'حدد العنصر المطلوب عزله… مثال: المتحدث الرئيسي في مقدمة الكادر',
    placeholderEn: 'Specify the subject to isolate, e.g. Main speaker in foreground',
    falEndpoint: 'google/nano-banana-3/layer-decomposition',
    acceptsLocalImage: true,
    canCapturePlayheadFrame: true,
    stepsAr: ['التقاط/اختيار الكادر', 'تحديد العنصر', 'العزل والاستيراد'],
    stepsEn: ['Capture / Pick Frame', 'Target Subject', 'Isolate & Import']
  },
  {
    id: 'erase_objects',
    department: 'post',
    tileIndex: 1,
    mode: 'cloud',
    engine: 'fal.ai · Nano Banana 3 Clean Plate',
    badgeAr: 'سحابي · تنظيف الكادر',
    badgeEn: 'Cloud · Clean Plate',
    titleAr: 'مسح العناصر غير المرغوبة',
    titleEn: 'Erase Objects',
    descAr: 'إزالة الميكروفونات الظاهرة أو الأسلاك أو العناصر المشتتة من فريم السيكونس مع ترميم الإضاءة والخلفية تلقائيًا.',
    descEn: 'Remove stray mics, cables, or unwanted background distractions from a captured sequence frame with natural clean-plate fill.',
    placeholderAr: 'صف العنصر المراد مسحه من الكادر… مثال: احذف سلك المايك الظاهر يمين الشاشة',
    placeholderEn: 'Describe the object to erase, e.g. Remove visible boom mic on top right edge',
    falEndpoint: 'google/nano-banana-3/edit',
    acceptsLocalImage: true,
    canCapturePlayheadFrame: true,
    stepsAr: ['اختيار الكادر', 'تحديد العنصر الممسوح', 'توليد Clean Plate'],
    stepsEn: ['Select Frame', 'Describe Removal', 'Generate Clean Plate']
  },
  {
    id: 'add_effects',
    department: 'post',
    tileIndex: 2,
    mode: 'local',
    engine: 'Master 1 VFX + Premiere Motion',
    badgeAr: 'تايم لاين · تنفيذ فوري',
    badgeEn: 'Timeline · Live VFX',
    titleAr: 'المؤثرات البصرية والسينمائية',
    titleEn: 'Add Effects',
    descAr: 'تطبيق حزمة المؤثرات السينمائية (زووم متناوب بدون حواف سوداء + لمعة الكلمات المفتاحية + مؤثرات صوتية) مباشرة على السيكونس.',
    descEn: 'Apply alternating punch-zooms, keyword specular glints, and lockstep audio accents directly to the active Premiere sequence.',
    placeholderAr: 'ملاحظات الإيقاع (اختياري)… مثال: تقريب بصري كل 5 ثوانٍ مع لمعة ناعمة',
    placeholderEn: 'Optional cadence notes, e.g. Gentle 14% punch-in every 5 seconds',
    tab: 'tabAnyheroesproMaster1',
    hostOperation: 'apply_vfx_preset',
    bridgeTools: ['plan_emphasis_zoom_keyframes', 'list_available_effects'],
    stepsAr: ['اختيار حزمة المؤثرات', 'التطبيق على السيكونس'],
    stepsEn: ['Select VFX Pack', 'Apply to Timeline'],
    controls: [
      {
        id: 'vfxPreset',
        labelAr: 'حزمة المؤثرات',
        labelEn: 'Effects Package',
        options: [
          ['master1_full', 'بروفايل Master 1 الكامل (زووم متناوب + لمعة + SFX)', 'Full Master 1 Choreography (Zoom + Shine + SFX)'],
          ['smart_speed_music_safe', 'تسريع التحميل الذكي (تحت 3 دقائق) مع حماية الموسيقى 1.0x وخفضها وقت الكلام', 'Smart Speed-Ramp (<3 Min) + 1.0x Music Safe-Ducking'],
          ['dynamic_zoom_only', 'زووم ديناميكي متناوب داخل الكادر بدون حواف سوداء', 'In-Frame Dynamic Alternating Zoom (Zero Black Bars)'],
          ['warp_stabilize', 'تثبيت اهتزاز الكاميرا (Warp Stabilizer · 20% Smooth)', 'Camera Shake Stabilization (Warp Stabilizer)']
        ]
      }
    ]
  },
  {
    id: 'reshoot',
    department: 'post',
    tileIndex: 3,
    mode: 'cloud',
    engine: 'fal.ai · Gemini Omni 1.2 Restage',
    badgeAr: 'سحابي · إعادة زاوية',
    badgeEn: 'Cloud · Restage Shot',
    titleAr: 'إعادة تموضع اللقطة',
    titleEn: 'Reshoot',
    descAr: 'توليد زاوية كاميرا بديلة أو تعديل تكوين فريم من التايم لاين لكسر جمود اللقطات الطويلة واستيراده لبريمير.',
    descEn: 'Restage a captured sequence frame into a fresh complementary camera angle to break up long talking takes.',
    placeholderAr: 'صف الزاوية البديلة المطلوبة… مثال: لقطة جانبية بزاوية 35 درجة بعمق ميدان سينمائي ضحل',
    placeholderEn: 'Describe the new angle, e.g. 35-degree medium side profile with shallow cinematic depth of field',
    falEndpoint: 'google/gemini-omni-flash/v1.2/text-to-video',
    acceptsLocalImage: true,
    canCapturePlayheadFrame: true,
    stepsAr: ['لقطة المصدر', 'توجيه الزاوية الجديدة', 'التوليد والاستيراد'],
    stepsEn: ['Source Shot', 'Restage Prompt', 'Generate & Import']
  },
  {
    id: 'upscale',
    department: 'post',
    tileIndex: 4,
    mode: 'cloud',
    engine: 'fal.ai · Nano Banana 3 4K Upsample',
    badgeAr: 'سحابي + محلي · 4K',
    badgeEn: 'Cloud + Local · 4K',
    titleAr: 'رفع الدقة الفائق 4K',
    titleEn: 'Upscale',
    descAr: 'ترقية دقة الفريمات والصور المصغرة إلى 4K فائقة الوضوح عبر Nano Banana 3 أو شحذ التفاصيل محليًا عبر FFmpeg.',
    descEn: 'Upsample sequence frames and thumbnails to razor-sharp 4K via Nano Banana 3 or run local FFmpeg Lanczos sharpening.',
    placeholderAr: 'تفاصيل إضافية لتعزيز الحدة (أو اتركه فارغًا لترقية فريم المؤشر الحالي إلى 4K)…',
    placeholderEn: 'Optional detail hint (or leave blank to upscale current playhead frame to 4K)…',
    falEndpoint: 'google/nano-banana-3/upsample',
    resolution: '4K',
    acceptsLocalImage: true,
    canCapturePlayheadFrame: true,
    stepsAr: ['المصدر والدقة', 'الترقية والاستيراد'],
    stepsEn: ['Source & Target', 'Upscale & Import'],
    controls: [
      {
        id: 'upscaleEngine',
        labelAr: 'محرك الترقية',
        labelEn: 'Upscale Engine',
        options: [
          ['cloud_4k', 'ترقية ذكية 4K عبر Nano Banana 3 (فريم المؤشر أو صورة)', 'Cloud AI 4K Upsample (Nano Banana 3)'],
          ['local_ffmpeg_4k', 'ترقية محلية فورية 4K Lanczos + Unsharp عبر FFmpeg (مجاني)', 'Local FFmpeg 4K Lanczos + Detail Sharpen (Free)']
        ]
      }
    ]
  },
  {
    id: 'motion_capture',
    department: 'post',
    tileIndex: 5,
    mode: 'local',
    engine: 'Premiere Subject Tracking & Center-Lock',
    badgeAr: 'محلي · تتبع المتحدث',
    badgeEn: 'Local · Subject Track',
    titleAr: 'تتبع الحركة والأداء',
    titleEn: 'Motion Capture',
    descAr: 'توسيط وتتبع المتحدث تلقائيًا داخل الكادر عبر Auto Reframe وضبط نقاط الارتكاز لمنع خروج الوجه في الريلز.',
    descEn: 'Center-lock and track the active speaker across timeline clips via Auto Reframe and normalized motion anchors.',
    placeholderAr: 'هدف التتبع (اختياري)… مثال: تثبيت المتحدث في منتصف كادر 9:16',
    placeholderEn: 'Tracking note (optional), e.g. Keep active speaker centered in 9:16 vertical frame',
    hostOperation: 'subject_tracking',
    bridgeTools: ['detect_motion_peaks', 'plan_active_speaker_reframe', 'compute_mask_fit_motion'],
    stepsAr: ['تحديد نمط التتبع', 'التطبيق على كليبات الفيديو'],
    stepsEn: ['Tracking Mode', 'Apply to Video Clips']
  },
  {
    id: 'relight_scene',
    department: 'post',
    tileIndex: 6,
    mode: 'local',
    engine: 'Lumetri Color Unify & Studio Relight',
    badgeAr: 'تايم لاين · إضاءة وألوان',
    badgeEn: 'Timeline · Lumetri Grade',
    titleAr: 'إعادة إضاءة وتلوين المشهد',
    titleEn: 'Relight Scene',
    descAr: 'تطبيق بروفايلات الإضاءة والتلوين السينمائي (Lumetri Color) وتوحيد التعريض وحرارة اللون عبر جميع لقطات السيكونس.',
    descEn: 'Apply broadcast Lumetri lighting & color presets or auto-unify exposure and white balance across sequence clips.',
    placeholderAr: 'ملاحظة لونية إضافية (اختياري)…',
    placeholderEn: 'Optional color note…',
    hostOperation: 'relight_lumetri',
    bridgeTools: ['read_video_scopes', 'plan_shot_match', 'color_correct'],
    stepsAr: ['اختيار طابع الإضاءة', 'تطبيق التلوين على السيكونس'],
    stepsEn: ['Lighting Mood', 'Grade Active Sequence'],
    controls: [
      {
        id: 'lightingPreset',
        labelAr: 'طابع الإضاءة واللون',
        labelEn: 'Lighting & Grade Preset',
        options: [
          ['cinematic', 'سينمائي احترافي متوازن (Cinematic Studio Contrast)', 'Cinematic Studio Contrast'],
          ['warm', 'ساعة ذهبية دافئة مع حماية لون البشرة (Golden Hour Warm)', 'Golden Hour Warm Skin-Safe'],
          ['cool', 'تقني حديث نقي (Modern Sapphire Cool)', 'Modern Sapphire Tech Cool'],
          ['bright', 'تفتيح المشاهد المظلمة وإبراز التفاصيل (Studio Key Fill +0.55)', 'Bright Studio Key Fill (+0.55 EV)'],
          ['auto_unify', 'تحليل وتوحيد ألوان الكاميرات المتعددة تلقائيًا (Color Unify)', 'Auto Multi-Shot Color Unify Preview']
        ]
      }
    ]
  },
  {
    id: 'reframe',
    department: 'post',
    tileIndex: 7,
    mode: 'local',
    engine: 'Smart Framing + Zero Black Bars',
    badgeAr: 'محلي · 9:16 / 16:9 / 1:1',
    badgeEn: 'Local · Smart Aspect',
    titleAr: 'إعادة التأطير الذكي للمنصات',
    titleEn: 'Reframe',
    descAr: 'تحويل أبعاد السيكونس وضبط مقاس وتدوير جميع اللقطات تلقائيًا لملء الشاشة بنسبة 100% بدون أي حواف سوداء.',
    descEn: 'Adapt sequence dimensions across 9:16, 16:9, and 1:1 while computing exact cover scale with zero black borders.',
    placeholderAr: 'ملاحظة المنصة المستهدفة (Reels / TikTok / YouTube)…',
    placeholderEn: 'Target platform note (Reels / TikTok / YouTube)…',
    hostOperation: 'smart_reframe',
    bridgeTools: ['get_sequence_settings', 'plan_active_speaker_reframe', 'auto_reframe_sequence'],
    stepsAr: ['المقاس المستهدف', 'ضبط السيكونس وملء الكادر'],
    stepsEn: ['Target Aspect', 'Resize & Cover-Fit'],
    controls: [
      {
        id: 'reframeTarget',
        labelAr: 'أبعاد المنصة',
        labelEn: 'Target Dimensions',
        options: [
          ['9:16', 'عمودي ريلز وشورتس (1080×1920 · 9:16 Zero Black Bars)', 'Vertical Reels / Shorts (1080×1920 · 9:16)'],
          ['16:9', 'أفقي يوتيوب وسينما (1920×1080 · 16:9 Full HD)', 'Landscape YouTube / Cinema (1920×1080 · 16:9)'],
          ['1:1', 'مربع سوشيال ميديا (1080×1080 · 1:1 Square)', 'Social Feed Square (1080×1080 · 1:1)']
        ]
      }
    ]
  },

  // ── 3. AUDIO DEPARTMENT (6 tools, 3x2 sprite sheet) ──
  {
    id: 'story_scribe',
    department: 'audio',
    tileIndex: 0,
    mode: 'local',
    engine: 'Multi-Engine ASR (Scribe v2 + Nova-3)',
    badgeAr: 'تفريغ وسرد · 99+ لغة',
    badgeEn: 'Transcribe & Story · 99+ Langs',
    titleAr: 'صائغ السرد والتفريغ الزمني',
    titleEn: 'Story Scribe',
    descAr: 'تفريغ صوت التايم لاين حرفيًا بالمللي ثانية مع القواعد الذهبية واستخراج هيكل القصة (الهوك، المحاور، والخاتمة).',
    descEn: 'Transcribe active timeline dialogue word-for-word with Golden Rules and build a timed story paper-edit.',
    placeholderAr: 'توجيه السرد (اختياري)… مثال: ركّز على استخراج أقوى جملة افتتاحية للموضوع الطبي',
    placeholderEn: 'Optional story brief, e.g. Highlight strongest clinical hook in first 5 seconds',
    tab: 'tabAnyheroesproMaster2',
    hostOperation: 'story_scribe_transcribe',
    bridgeTools: ['review_quote_paper_edit', 'plan_chapter_markers'],
    stepsAr: ['محرك التفريغ', 'التفريغ وبناء السرد'],
    stepsEn: ['ASR Engine', 'Transcribe & Map Story'],
    controls: [
      {
        id: 'asrEngine',
        labelAr: 'محرك التفريغ',
        labelEn: 'Transcription Engine',
        options: [
          ['scribe_v2', 'Scribe v2 عالي الدقة + القواعد الذهبية (موصى به)', 'Scribe v2 High-Precision + Golden Rules'],
          ['fal_whisper_v3', 'Whisper v3 السريع + القواعد الذهبية', 'Fast Whisper v3 + Golden Rules'],
          ['local_whisper_large_v3', 'Whisper large-v3 المحلي على جهازك (خصوصية 100%)', 'Local Whisper large-v3 (100% Offline Private)']
        ]
      }
    ]
  },
  {
    id: 'voiceover_lab',
    department: 'audio',
    tileIndex: 1,
    mode: 'cloud',
    engine: 'fal.ai · ElevenLabs v4 Broadcast TTS',
    badgeAr: 'سحابي · تعليق صوتي + استيراد',
    badgeEn: 'Cloud · Studio TTS + Import',
    titleAr: 'مختبر التعليق الصوتي',
    titleEn: 'Voiceover Lab',
    descAr: 'توليد تعليق صوتي احترافي بالعربية أو الإنجليزية باختيار الخامة الصوتية، وتنزيله واستيراده مباشرة لمشروع بريمير.',
    descEn: 'Synthesize broadcast Arabic or English voiceovers with selectable voice personas, downloaded and imported into Premiere.',
    placeholderAr: 'اكتب النص المراد تسجيله صوتيًا بوضوح…',
    placeholderEn: 'Enter the exact narration script to synthesize…',
    falEndpoint: 'elevenlabs/tts/eleven-v4-turbo',
    stepsAr: ['كتابة النص', 'اختيار الصوت', 'التوليد والاستيراد لبريمير'],
    stepsEn: ['Script', 'Voice Persona', 'Synthesize & Import'],
    controls: [
      {
        id: 'voiceId',
        labelAr: 'الخامة الصوتية',
        labelEn: 'Voice Persona',
        options: [
          ['Adam', 'آدم — رخيم وثائقي وإعلاني (Adam · Documentary Deep)', 'Adam — Deep Documentary & Commercial'],
          ['Rachel', 'راشيل — دافئ وواضح للسرد الطبي والتعليمي (Rachel · Clear Warm)', 'Rachel — Warm Educational & Clinical'],
          ['Brian', 'براين — هادئ وموثوق للعروض الرسمية (Brian · Calm Authority)', 'Brian — Calm Executive Authority'],
          ['Sarah', 'سارة — حيوي وعصري للريلز والسوشيال (Sarah · Bright Social)', 'Sarah — Bright Social & Reels']
        ]
      }
    ]
  },
  {
    id: 'sfx_studio',
    department: 'audio',
    tileIndex: 2,
    mode: 'local',
    engine: 'Earshot 116-SFX + Fal Sound Design',
    badgeAr: 'تايم لاين · 116 مؤثر جاهز',
    badgeEn: 'Timeline · 116 Earshot SFX',
    titleAr: 'استوديو المؤثرات الصوتية',
    titleEn: 'SFX Studio',
    descAr: 'توزيع مؤثرات Earshot السينمائية (116 مؤثر مدمج) تلقائيًا على تراك A2 بتزامن الكلمات والقطع، أو توليد مؤثر سحابي مخصص.',
    descEn: 'Place selective Earshot acoustic accents (116 bundled cues) onto track A2 synced to keywords/cuts, or generate custom cloud foley.',
    placeholderAr: 'وصف المؤثر المخصص (اختياري عند اختيار التوليد السحابي)… مثال: Cinematic deep sub whoosh',
    placeholderEn: 'Custom foley prompt (required only for cloud SFX generation)…',
    falEndpoint: 'fal-ai/elevenlabs/sound-effects',
    hostOperation: 'earshot_auto_sfx',
    bridgeTools: ['detect_audio_transients', 'analyze_loudness', 'setup_ducking'],
    stepsAr: ['وضع المؤثرات', 'التوزيع أو التوليد والاستيراد'],
    stepsEn: ['SFX Mode', 'Place on A2 or Generate'],
    controls: [
      {
        id: 'sfxAction',
        labelAr: 'طريقة التنفيذ',
        labelEn: 'SFX Action',
        options: [
          ['local_earshot_a2', 'توزيع ذكي فوري من مكتبة Earshot (116 مؤثر) على تراك A2 (-22 dB)', 'Auto-Place Bundled Earshot SFX on Track A2 (Offline)'],
          ['cloud_custom_sfx', 'توليد مؤثر صوتي مخصص من النص عبر السحابة واستيراده لبريمير', 'Generate Custom Text-to-SFX in Cloud & Import']
        ]
      }
    ]
  },
  {
    id: 'music_composer',
    department: 'audio',
    tileIndex: 3,
    mode: 'cloud',
    engine: 'fal.ai · ElevenLabs Music v2.5',
    badgeAr: 'سحابي · موسيقى + خفض تلقائي',
    badgeEn: 'Cloud · Score + Auto-Duck',
    titleAr: 'مؤلف الموسيقى التصويرية',
    titleEn: 'Music Composer',
    descAr: 'تأليف خلفية موسيقية أوركسترالية أو إلكترونية مناسبة لإيقاع الفيديو واستيرادها جاهزة لتراك A3 مع خفض الصوت تحت الكلام.',
    descEn: 'Compose custom instrumental background music matched to your edit mood and import ready for auto-ducking on track A3.',
    placeholderAr: 'صف طابع الموسيقى والإيقاع… مثال: موسيقى بيانو ووتريات دافئة هادئة لفيديو طبي ملهم، 92 BPM',
    placeholderEn: 'Describe score mood and tempo, e.g. Warm minimal piano and strings underscore for documentary, 92 BPM',
    falEndpoint: 'elevenlabs/music/v2.5',
    stepsAr: ['تفاصيل المقطوعة', 'الطابع الموسيقي', 'التأليف والاستيراد'],
    stepsEn: ['Score Details', 'Musical Genre', 'Compose & Import'],
    controls: [
      {
        id: 'musicStyle',
        labelAr: 'الطابع الموسيقي',
        labelEn: 'Musical Style',
        options: [
          ['cinematic_warm', 'وثائقي سينمائي دافئ (Warm Cinematic Underscore)', 'Warm Cinematic Underscore'],
          ['modern_tech_pulse', 'تقني حديث متزن (Minimal Modern Tech Pulse)', 'Minimal Modern Tech Pulse'],
          ['uplifting_corporate', 'ملهم وإيجابي للشركات والعيادات (Uplifting Prestige)', 'Uplifting Corporate & Medical'],
          ['dramatic_tension', 'درامي عميق ومشوق (Deep Dramatic Pulse)', 'Deep Dramatic Tension']
        ]
      }
    ]
  },
  {
    id: 'stem_separation',
    department: 'audio',
    tileIndex: 4,
    mode: 'local',
    engine: 'Clean & Enhance Voice · -16 LUFS + FFmpeg',
    badgeAr: 'عزل الصوت + استبدال A1',
    badgeEn: 'Voice Isolate + A1 Replace',
    titleAr: 'فصل المسارات وتنقية الصوت',
    titleEn: 'Stem Separation',
    descAr: 'عزل الصوت البشري من الضوضاء والموسيقى وضبطه عند ‎-16 LUFS مع استبدال تراك A1 في بريمير، أو فحص الصمت محليًا.',
    descEn: 'Isolate clean spoken vocals at -16 LUFS and replace raw A1 timeline audio, or measure quiet intervals offline.',
    placeholderAr: 'ملاحظة اختيارية… اختر الوضع واضغط تشغيل للتنفيذ الفوري',
    placeholderEn: 'Optional note… pick isolation mode and click Run',
    mediaAction: 'silence',
    hostOperation: 'clean_voice_stems',
    bridgeTools: ['analyze_loudness', 'detect_silence'],
    stepsAr: ['اختيار المسار', 'العزل والمعايرة'],
    stepsEn: ['Select Mode', 'Isolate & Master'],
    controls: [
      {
        id: 'stemMode',
        labelAr: 'وضع العزل والتنقية',
        labelEn: 'Isolation Mode',
        options: [
          ['timeline_clean_replace_a1', 'عزل وتنقية صوت التايم لاين (-16 LUFS) واستبدال الصوت الأصلي على A1', 'Clean & Isolate Timeline Voice (-16 LUFS) + Replace A1'],
          ['local_file_silence_probe', 'فحص ملف صوت/فيديو محلي واكتشاف فترات الصمت (FFmpeg أوفلاين)', 'Offline File Silence & Stream Inspection (FFmpeg)']
        ]
      }
    ]
  },
  {
    id: 'dubbing_studio',
    department: 'audio',
    tileIndex: 5,
    mode: 'local',
    engine: 'AI Timed Translation + Voiceover Dub',
    badgeAr: 'ترجمة زمنية + دبلجة',
    badgeEn: 'Timed Translate + Dub',
    titleAr: 'استوديو الدبلجة والترجمة الصوتية',
    titleEn: 'Dubbing Studio',
    descAr: 'ترجمة الكابشن الحالي زمنيًا إلى اللغة المستهدفة مع الحفاظ على التوقيت والمصطلحات وتوليد مسار الدبلجة الصوتية.',
    descEn: 'Translate active session captions to your target language with locked timestamps and optional synthesized dubbing.',
    placeholderAr: 'أدخل نصًا خاصًا للدبلجة أو اتركه فارغًا لترجمة ودبلجة كابشن السيكونس الحالي…',
    placeholderEn: 'Enter custom text to dub, or leave blank to translate & dub active sequence captions…',
    pipeline: 'localization-dub',
    tab: 'tabAddCaptions',
    hostOperation: 'dubbing_translate',
    stepsAr: ['اللغة المستهدفة', 'الترجمة الزمنية والدبلجة'],
    stepsEn: ['Target Language', 'Timed Translate & Dub'],
    controls: [
      {
        id: 'targetLang',
        labelAr: 'اللغة المستهدفة',
        labelEn: 'Target Language',
        options: [
          ['en', 'English (الإنجليزية الاحترافية)', 'English (Broadcast Natural)'],
          ['ar', 'العربية (فصحى / عامية راقية واضحة)', 'Arabic (Clear Broadcast)'],
          ['fr', 'Français (الفرنسية)', 'French (Français)'],
          ['de', 'Deutsch (الألمانية)', 'German (Deutsch)'],
          ['es', 'Español (الإسبانية)', 'Spanish (Español)'],
          ['tr', 'Türkçe (التركية)', 'Turkish (Türkçe)']
        ]
      }
    ]
  }
];

const TOOL_MAP = new Map(TOOLS.map((t) => [t.id, t]));
const DEPT_MAP = new Map(DEPARTMENTS.map((d) => [d.id, d]));

function decorateToolForClient(tool) {
  const dept = DEPT_MAP.get(tool.department) || DEPARTMENTS[0];
  return Object.assign({}, tool, {
    cardSheet: dept.cardSheet,
    sheetCols: dept.sheetCols,
    sheetRows: 2
  });
}

function buildFalPayload(tool, params, hostedImageUrl) {
  const prompt = String(params.prompt || '').trim();
  const ar = String(params.aspectRatio || '16:9');
  const opt = (params.options && typeof params.options === 'object') ? params.options : {};

  if (tool.id === 'voiceover_lab') {
    return {
      endpoint: 'elevenlabs/tts/eleven-v4-turbo',
      payload: {
        text: prompt,
        voice: opt.voiceId || 'Adam'
      }
    };
  }
  if (tool.id === 'sfx_studio') {
    return {
      endpoint: 'fal-ai/elevenlabs/sound-effects',
      payload: {
        text: prompt || 'Clean cinematic whoosh transition accent',
        duration_seconds: 3.5
      }
    };
  }
  if (tool.id === 'music_composer') {
    const styleHints = {
      cinematic_warm: 'warm cinematic documentary piano and soft strings underscore, no vocals',
      modern_tech_pulse: 'clean modern minimal electronic tech pulse underscore, no vocals',
      uplifting_corporate: 'uplifting warm prestige corporate acoustic and ambient underscore, no vocals',
      dramatic_tension: 'deep dramatic cinematic pulsing underscore, no vocals'
    };
    const hint = styleHints[opt.musicStyle] || styleHints.cinematic_warm;
    return {
      endpoint: 'elevenlabs/music/v2.5',
      payload: {
        prompt: prompt ? `${prompt} (${hint})` : hint,
        instrumental: true
      }
    };
  }
  if (tool.id === 'cinematic_lab') {
    const rigLabels = {
      arri_cooke: 'Shot on ARRI Alexa 35 with Cooke Anamorphic lens f/2.0, shallow depth of field, natural film grain',
      venice_zeiss: 'Shot on Sony Venice 2 with Zeiss Supreme Prime f/1.4, crisp full-frame cinema optics',
      red_panavision: 'Shot on RED V-Raptor 8K with Panavision C-Series anamorphic f/2.8, rich dynamic range',
      c500_canon: 'Shot on Canon EOS C500 Mark II with vintage K35 Prime f/1.8, warm organic highlights'
    };
    const rigPrompt = `${prompt}. ${rigLabels[opt.cameraRig] || rigLabels.arri_cooke}`;
    if (opt.outputKind === 'still_2k') {
      return {
        endpoint: 'google/nano-banana-3',
        payload: { prompt: rigPrompt, aspect_ratio: ar, resolution: '2K', num_images: 1, output_format: 'png' }
      };
    }
    return {
      endpoint: 'fal-ai/veo3.1/fast',
      payload: { prompt: rigPrompt, aspect_ratio: ar === '9:16' ? '9:16' : '16:9', duration: '6s', generate_audio: false }
    };
  }
  if (tool.id === 'motion_director') {
    const moveHints = {
      dolly_in: 'Smooth motorized dolly-in camera movement toward the subject with subtle 3D parallax',
      orbit_arc: 'Fluid 3D orbital arc camera movement around the subject with volumetric light parallax',
      crane_reveal: 'Smooth cinema crane upward reveal movement maintaining crisp focus',
      handheld_docu: 'Subtle organic stabilized documentary handheld camera breathing movement'
    };
    const fullPrompt = `${prompt || 'Cinematic studio shot'}. ${moveHints[opt.cameraMove] || moveHints.dolly_in}`;
    if (hostedImageUrl) {
      return {
        endpoint: 'bytedance/seedance-2.5/flash/image-to-video',
        payload: { prompt: fullPrompt, image_url: hostedImageUrl, duration: 5 }
      };
    }
    return {
      endpoint: 'bytedance/seedance-2.5/flash/text-to-video',
      payload: { prompt: fullPrompt, aspect_ratio: ar, duration: 5 }
    };
  }
  if (tool.id === 'rotoscope') {
    if (hostedImageUrl) {
      return {
        endpoint: 'google/nano-banana-3/layer-decomposition',
        payload: { image_url: hostedImageUrl, num_layers: 4, resolution: '2K', prompt: prompt || 'Isolate foreground subject cleanly' }
      };
    }
    return {
      endpoint: 'google/nano-banana-3',
      payload: { prompt: `${prompt || 'Isolated studio subject'}, clean solid dark background, crisp rim light`, aspect_ratio: ar, resolution: '2K', num_images: 1, output_format: 'png' }
    };
  }
  if (tool.id === 'erase_objects') {
    if (hostedImageUrl) {
      return {
        endpoint: 'google/nano-banana-3/edit',
        payload: { prompt: prompt || 'Remove unwanted distraction and reconstruct clean natural background', image_urls: [hostedImageUrl], aspect_ratio: ar, resolution: '2K', output_format: 'png' }
      };
    }
    return {
      endpoint: 'google/nano-banana-3',
      payload: { prompt: `${prompt}, clean unobstructed studio background plate`, aspect_ratio: ar, resolution: '2K', num_images: 1, output_format: 'png' }
    };
  }
  if (tool.id === 'reshoot') {
    if (hostedImageUrl) {
      return {
        endpoint: 'google/gemini-omni-flash/v1.2/image-to-video',
        payload: { prompt: prompt || 'Complementary 35-degree cinema side angle with smooth motion', image_url: hostedImageUrl, aspect_ratio: ar, duration: 6, resolution: '1080p' }
      };
    }
    return {
      endpoint: 'google/gemini-omni-flash/v1.2/text-to-video',
      payload: { prompt, aspect_ratio: ar, duration: 6, resolution: '1080p' }
    };
  }
  if (tool.id === 'upscale') {
    if (hostedImageUrl) {
      return {
        endpoint: 'google/nano-banana-3/upsample',
        payload: { image_url: hostedImageUrl, resolution: '4K' }
      };
    }
    return {
      endpoint: 'google/nano-banana-3',
      payload: { prompt: prompt || 'Ultra-sharp 4K cinema master frame', aspect_ratio: ar, resolution: '4K', num_images: 1, output_format: 'png' }
    };
  }

  return {
    endpoint: tool.falEndpoint || 'fal-ai/veo3.1/fast',
    payload: { prompt, aspect_ratio: ar === '9:16' ? '9:16' : '16:9', duration: '6s', generate_audio: false }
  };
}

function summarizeAssetUrls(data) {
  const urls = [];
  if (data && data.video && typeof data.video.url === 'string') urls.push(data.video.url);
  if (data && data.audio && typeof data.audio.url === 'string') urls.push(data.audio.url);
  if (data && data.audio_file && typeof data.audio_file.url === 'string') urls.push(data.audio_file.url);
  if (data && data.image && typeof data.image.url === 'string') urls.push(data.image.url);
  if (data && Array.isArray(data.images)) {
    for (const im of data.images) if (im && typeof im.url === 'string') urls.push(im.url);
  }
  if (data && Array.isArray(data.layers)) {
    for (const ly of data.layers) {
      const u = (ly && ly.url) || (ly && ly.image && ly.image.url);
      if (typeof u === 'string') urls.push(u);
    }
  }
  return urls.slice(0, 6);
}

function createStudioRunner(deps = {}) {
  const pick = (lang, ar, en) => (lang === 'en' ? en : ar);
  const err = (code, lang, ar, en) => ({ kind: 'error', code, text: pick(lang, ar, en) });

  async function run(toolId, rawParams = {}, lang = 'ar') {
    const tool = TOOL_MAP.get(String(toolId || ''));
    if (!tool) {
      return err('CHAT_DENIED', lang, 'أداة الاستوديو غير موجودة.', 'Studio tool not found.');
    }
    const params = rawParams && typeof rawParams === 'object' ? rawParams : {};
    const opt = (params.options && typeof params.options === 'object') ? params.options : {};
    const prompt = String(params.prompt || '').trim();
    if (prompt.length > 2000) {
      return err('INVALID_ARGUMENT', lang, 'الوصف طويل جداً (الحد الأقصى 2000 حرف).', 'Prompt exceeds 2,000 characters.');
    }
    if (prompt && director.isPrivate(prompt)) {
      return err(
        'PRIVATE_INPUT',
        lang,
        'احذف المسارات المحلية أو المفاتيح السرية من الوصف أولاً. لم يُرسل الطلب.',
        'Remove local file paths or API keys from the prompt first. Request was not sent.'
      );
    }

    // Check if a dual-mode tool explicitly selected its Cloud or Local path
    const wantsCloudOnLocalTool =
      (tool.id === 'ai_transitions' && opt.transitionStyle === 'cloud_veo_morph') ||
      (tool.id === 'sfx_studio' && opt.sfxAction === 'cloud_custom_sfx');
    const wantsLocalOnCloudTool =
      (tool.id === 'upscale' && opt.upscaleEngine === 'local_ffmpeg_4k');

    // 1. Local HyperFrames Motion Graphics (Lint + Optional Render & Premiere Import)
    if (tool.id === 'motion_graphics' && !wantsCloudOnLocalTool) {
      const title = (prompt || pick(lang, 'عنوان anyheroespro الاحترافي', 'anyheroespro Studio Title')).slice(0, 60);
      if (typeof deps.executeHostStudioTool === 'function') {
        const hostRes = await deps.executeHostStudioTool(tool, Object.assign({}, params, { prompt: title }), lang);
        if (hostRes) return hostRes;
      }
      if (typeof deps.hyperframesMotion === 'function') {
        return deps.hyperframesMotion(title.slice(0, 48), lang);
      }
      if (deps.media && typeof deps.media.run === 'function') {
        return deps.media.run('motion', title.slice(0, 48), lang);
      }
      return {
        kind: 'result',
        text: pick(
          lang,
          `استوديو الموشن جرافيك · HyperFrames جاهز لبناء البطاقة: «${title}».`,
          `Motion Graphics · HyperFrames ready for title: "${title}".`
        )
      };
    }

    // 2. Local File Picker Media Actions (Reference Hub offline video decomposition / Stem offline silence)
    if (
      (tool.id === 'reference_hub' && opt.refMode !== 'timeline_rea_audit') ||
      (tool.id === 'stem_separation' && opt.stemMode === 'local_file_silence_probe')
    ) {
      if (typeof deps.runLocalMedia === 'function') {
        return deps.runLocalMedia(tool.mediaAction, lang);
      }
    }

    // 3. Direct Premiere Pro Host / Local Backend Studio Execution (Full End-to-End Execution!)
    if ((tool.mode === 'local' && !wantsCloudOnLocalTool) || wantsLocalOnCloudTool) {
      if (typeof deps.executeHostStudioTool === 'function') {
        const executed = await deps.executeHostStudioTool(tool, params, lang);
        if (executed) return executed;
      }
      if (tool.pipeline === 'talking-head' && deps.media && typeof deps.media.run === 'function') {
        return deps.media.run('pipeline', '', lang);
      }
      const title = lang === 'en' ? tool.titleEn : tool.titleAr;
      const desc = lang === 'en' ? tool.descEn : tool.descAr;
      const note = prompt
        ? pick(lang, `\nالتوجيه المسجّل: «${prompt.slice(0, 240)}»`, `\nRecorded brief: "${prompt.slice(0, 240)}"`)
        : '';
      const stageInfo = tool.pipeline
        ? pick(
            lang,
            `\nمسار OpenMontage (${tool.pipeline}): ١. الفكرة والنص ← ٢. خطة المشاهد ← ٣. الأصول الصوتية والبصرية ← ٤. المونتاج والمراجعة على نسخة عمل مستقلة.`,
            `\nOpenMontage pipeline (${tool.pipeline}): 1. Script & hook -> 2. Scene plan -> 3. Audio/visual assets -> 4. Review on a verified working copy.`
          )
        : pick(
            lang,
            '\nجاهز للتطبيق الآمن على نسخة عمل مستقلة في Premiere Pro مع فحص الهوامش والتزامن.',
            '\nReady for safe execution on a verified Premiere Pro working copy with sync and handle checks.'
          );
      return {
        kind: 'plan',
        text: `${title} · ${tool.engine}\n${desc}${note}${stageInfo}`,
        tools: Array.isArray(tool.bridgeTools) ? tool.bridgeTools.slice(0, 3) : undefined,
        tab: tool.tab,
        tabLabel: tool.tab
          ? pick(
              lang,
              tool.tab === 'tabAddCaptions' ? 'افتح استوديو Add Captions Pro' : 'افتح مساحة العمل المختصة',
              tool.tab === 'tabAddCaptions' ? 'Open Add Captions Pro' : 'Open dedicated workspace'
            )
          : undefined
      };
    }

    // 4. Paid Cloud BYOK Tools (fal.ai 2026 Media & Audio Suite + Auto-Download & Premiere Project Import!)
    const allowed = typeof deps.allowCredits === 'function' ? deps.allowCredits() : false;
    if (!allowed) {
      return err(
        'CREDITS_OFF',
        lang,
        'هذه الأداة السحابية تتطلب تفعيل السماح بالرصيد السحابي (Paid Credits) من إعدادات اللوحة.',
        'This cloud Studio tool requires Paid External Credits to be enabled in panel permissions.'
      );
    }
    const needsTextPrompt = !tool.canCapturePlayheadFrame || (!params.capturePlayhead && !params.useLocalFile);
    if (!prompt && needsTextPrompt) {
      return err(
        'INVALID_ARGUMENT',
        lang,
        'اكتب وصف المشهد أو الصوت المطلوب أولاً قبل التشغيل السحابي.',
        'Enter a clear visual or audio prompt before running this cloud tool.'
      );
    }
    const falKey = typeof deps.getFalKey === 'function' ? String(deps.getFalKey() || '').trim() : '';
    if (!falKey || typeof deps.falQueue !== 'function') {
      return err(
        'AI_OFF',
        lang,
        'أضف مفتاح fal.ai الكامل (key_id:key_secret) من 🔑 مفاتيح الربط لتشغيل التوليد السحابي.',
        'Configure your personal fal.ai key (key_id:key_secret) in Connection Keys to run cloud generation.'
      );
    }

    let hostedImageUrl = '';
    if ((params.capturePlayhead || params.useLocalFile) && typeof deps.prepareCloudSourceImage === 'function') {
      hostedImageUrl = await deps.prepareCloudSourceImage({
        capturePlayhead: Boolean(params.capturePlayhead),
        useLocalFile: Boolean(params.useLocalFile),
        lang
      });
    }

    const built = buildFalPayload(tool, params, hostedImageUrl);
    const data = await deps.falQueue(built.endpoint, built.payload);
    const urls = summarizeAssetUrls(data);

    let imported = [];
    if (urls.length && params.importToPremiere !== false && typeof deps.downloadAndImportAssets === 'function') {
      try {
        imported = await deps.downloadAndImportAssets(tool.id, urls, {
          placeOnTimeline: Boolean(params.placeOnTimeline)
        });
      } catch (_) {}
    } else if (Array.isArray(data && data.importedPaths)) {
      imported = data.importedPaths;
    }

    const title = lang === 'en' ? tool.titleEn : tool.titleAr;
    const lines = [
      `${title} · ${built.endpoint}`,
      pick(lang, 'تم إنجاز التوليد السحابي بنجاح عبر حسابك الشخصي.', 'Cloud generation completed via your personal account.')
    ];
    if (imported.length) {
      lines.push(
        pick(
          lang,
          `✓ تم تنزيل واستيراد (${imported.length}) أصل مباشرة داخل مشروع Premiere Pro (مجلد anyheroespro Studio Assets).`,
          `✓ Downloaded and imported (${imported.length}) asset(s) into Premiere Pro bin "anyheroespro Studio Assets".`
        )
      );
    }
    if (urls.length) {
      lines.push(...urls);
    }
    return {
      kind: 'result',
      text: lines.join('\n'),
      tools: Array.isArray(tool.bridgeTools) ? tool.bridgeTools.slice(0, 2) : undefined
    };
  }

  return {
    catalog: () => ({
      departments: DEPARTMENTS.map((d) => Object.assign({}, d)),
      tools: TOOLS.map(decorateToolForClient)
    }),
    run
  };
}

module.exports = {
  DEPARTMENTS,
  TOOLS,
  TOOL_MAP,
  buildFalPayload,
  createStudioRunner
};
