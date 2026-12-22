'use strict';
// anyheroes Studio · Native 3-Department / 22-Tool Production, Post-Production & Audio Suite.
// Clean-room implementation backed by local engines (FFmpeg, HyperFrames, OpenMontage, rea-video, Earshot, Premiere Bridge)
// and personal BYOK cloud models (fal.ai, Google Gemini, Google Vertex AI, Deepgram).
const director = require('./chat-director.cjs');

const DEPARTMENTS = [
  {
    id: 'production',
    titleAr: 'قسم الإنتاج السينمائي',
    titleEn: 'Production Department',
    subtitleAr: 'إخراج المشاهد، تزامن الكاميرات، الكابشن، والموشن جرافيك المتكامل',
    subtitleEn: 'Scene direction, multi-cam sync, captions, and deterministic motion graphics',
    poster: 'assets/anyheroespro-studio-production.png',
    video: 'assets/anyheroespro-studio-production.webm'
  },
  {
    id: 'post',
    titleAr: 'قسم ما بعد الإنتاج والمؤثرات',
    titleEn: 'Post-Production Department',
    subtitleAr: 'عزل العناصر، إزالة العوائق، رفع الدقة 4K، إعادة الإضاءة، والتأطير الذكي',
    subtitleEn: 'Rotoscoping, clean-plate removal, 4K upscale, scene relighting, and smart reframing',
    poster: 'assets/anyheroespro-studio-post.png',
    video: 'assets/anyheroespro-studio-post.webm'
  },
  {
    id: 'audio',
    titleAr: 'قسم الهندسة الصوتية والدبلجة',
    titleEn: 'Audio Department',
    subtitleAr: 'صياغة السيناريو، التعليق الصوتي، المؤثرات، الموسيقى التصويرية، وفصل المسارات',
    subtitleEn: 'Script architecture, voiceover synthesis, acoustic SFX, scoring, and stem mastering',
    poster: 'assets/anyheroespro-studio-audio.png',
    video: 'assets/anyheroespro-studio-audio.webm'
  }
];

const TOOLS = [
  // ── 1. PRODUCTION DEPARTMENT (8 tools) ──
  {
    id: 'cinematic_lab',
    department: 'production',
    mode: 'cloud',
    engine: 'fal.ai · Veo 3.1 / Nano Banana 3',
    badgeAr: 'سحابي · BYOK',
    badgeEn: 'Cloud · BYOK',
    titleAr: 'مختبر الإخراج السينمائي',
    titleEn: 'Cinematic Lab',
    descAr: 'توليد لقطات تغطية سينمائية وكادرات B-Roll مضبوطة الإضاءة والأبعاد لمشروعك.',
    descEn: 'Generate cinematic B-roll shots and atmospheric frames matched to your sequence aspect.',
    placeholderAr: 'صف اللقطة السينمائية المطلوبة… مثال: كادر ليلي سينمائي لاستوديو مونتاج بإضاءة زرقاء وذهبية',
    placeholderEn: 'Describe your shot, e.g. Anamorphic studio wide shot with sapphire and warm bronze rim light',
    falEndpoint: 'fal-ai/veo3.1/fast'
  },
  {
    id: 'multi_cam',
    department: 'production',
    mode: 'local',
    engine: 'Premiere Bridge · Sync',
    badgeAr: 'محلي · تايم لاين',
    badgeEn: 'Local · Timeline',
    titleAr: 'تزامن وتوليف الكاميرات',
    titleEn: 'Multi-Cam',
    descAr: 'تحليل موجات الصوت ومزامنة زوايا التصوير المتعددة وتوزيع القطع حسب المتحدث النشط.',
    descEn: 'Align camera angles via audio waveforms and plan speaker-driven angle switches.',
    placeholderAr: 'ملاحظات التزامن (اختياري)… مثال: زاوية المتحدث الرئيسي على V1 والضيف على V2',
    placeholderEn: 'Sync notes (optional), e.g. Host on V1, guest camera on V2',
    bridgeTools: ['plan_media_synchronization', 'plan_multicam_angle_switches', 'sync_clips_by_audio']
  },
  {
    id: 'motion_director',
    department: 'production',
    mode: 'cloud',
    engine: 'fal.ai · Seedance 2.5',
    badgeAr: 'سحابي · 3D حركي',
    badgeEn: 'Cloud · 3D Motion',
    titleAr: 'مخرج الحركة والكاميرا',
    titleEn: 'Motion Director',
    descAr: 'تصميم مسار الكاميرا وتحريك المشاهد الثابتة بانسيابية سينمائية عبر محرك Seedance 2.5.',
    descEn: 'Direct smooth camera trajectories and character motion via Seedance 2.5.',
    placeholderAr: 'صف حركة الكاميرا والمشهد… مثال: اقتراب تدريجي ناعم مع إضاءة خلفية دافئة',
    placeholderEn: 'Describe camera move, e.g. Slow dolly-in with volumetric rim light parallax',
    falEndpoint: 'bytedance/seedance-2.5/flash/text-to-video'
  },
  {
    id: 'ai_transitions',
    department: 'production',
    mode: 'cloud',
    engine: 'fal.ai · Veo 3.1 Morph',
    badgeAr: 'سحابي + بريمير',
    badgeEn: 'Cloud + Premiere',
    titleAr: 'انتقالات المشاهد الذكية',
    titleEn: 'AI Transitions',
    descAr: 'بناء انتقال بصري متدفق بين لقطتين أو تطبيق انتقالات السيكونس القياسية بدقة الهوامش.',
    descEn: 'Craft seamless morph bridges between shots or inspect handle-safe timeline transitions.',
    placeholderAr: 'صف الانتقال البصري المطلوب بين المشهدين…',
    placeholderEn: 'Describe the visual bridge between Scene A and Scene B…',
    falEndpoint: 'fal-ai/veo3.1/fast',
    bridgeTools: ['list_available_transitions', 'batch_add_transitions']
  },
  {
    id: 'avatar_studio',
    department: 'production',
    mode: 'local',
    engine: 'OpenMontage · Spokesperson',
    badgeAr: 'مسار إنتاج',
    badgeEn: 'Pipeline',
    titleAr: 'استوديو المتحدث الرقمي',
    titleEn: 'Avatar Studio',
    descAr: 'تجهيز خطة إنتاج متحدث رقمي مضبوط المخارج والتوقيت عبر مسار OpenMontage.',
    descEn: 'Configure a lip-synced digital presenter workflow via OpenMontage stages.',
    placeholderAr: 'اكتب نص الجملة الافتتاحية للمتحدث الرقمي والمنصة المستهدفة…',
    placeholderEn: 'Enter presenter script hook and target platform (Reels / YouTube)…',
    pipeline: 'avatar-spokesperson'
  },
  {
    id: 'captions_engine',
    department: 'production',
    mode: 'local',
    engine: 'Add Captions Pro · Option 5',
    badgeAr: 'محلي · فوري',
    badgeEn: 'Local · Instant',
    titleAr: 'محرك الكابشن السينمائي',
    titleEn: 'Captions Engine',
    descAr: 'تشغيل محرك Add Captions Pro المطور مع باليتات الألوان والتحكم الكامل بالموضع والحركة.',
    descEn: 'Open Add Captions Pro with full X/Y placement, branded palettes, and kinetic motion.',
    placeholderAr: 'اكتب ملاحظة ستايل الكابشن أو افتح استوديو الكابشن مباشرة…',
    placeholderEn: 'Optional style note or jump straight into Add Captions Pro…',
    tab: 'tabAddCaptions'
  },
  {
    id: 'reference_hub',
    department: 'production',
    mode: 'local',
    engine: 'rea-video + FFmpeg Scenes',
    badgeAr: 'محلي · تحليل مرجعي',
    badgeEn: 'Local · REA Video',
    titleAr: 'مركز تحليل المراجع',
    titleEn: 'Reference Hub',
    descAr: 'تفكيك الفيديو المرجعي لقطة بلقطة واستخراج لوحة المشاهد وإيقاع القص محليًا.',
    descEn: 'Decompose a local reference clip into timed shot boundaries and a visual storyboard.',
    placeholderAr: 'اضغط تشغيل لاختيار فيديو مرجعي من جهازك وتحليل إيقاعه…',
    placeholderEn: 'Run to pick a local reference video and generate its shot breakdown…',
    mediaAction: 'reference'
  },
  {
    id: 'motion_graphics',
    department: 'production',
    mode: 'local',
    engine: 'HyperFrames · GSAP HTML→Video',
    badgeAr: 'محلي · HyperFrames',
    badgeEn: 'Local · HyperFrames',
    titleAr: 'استوديو الموشن جرافيك',
    titleEn: 'Motion Graphics',
    descAr: 'تصميم وفحص بطاقات العناوين وشرائط التعريف المتحركة بدقة فريم حتمية عبر HyperFrames.',
    descEn: 'Author and lint deterministic GSAP HTML title cards and lower thirds via HyperFrames.',
    placeholderAr: 'اكتب نص العنوان المتحرك (حتى 48 حرفًا)… مثال: د. مينا · استشاري جراحة الأوعية',
    placeholderEn: 'Enter animated title card text (up to 48 characters)…',
    mediaAction: 'motion'
  },

  // ── 2. POST-PRODUCTION DEPARTMENT (8 tools) ──
  {
    id: 'rotoscope',
    department: 'post',
    mode: 'cloud',
    engine: 'fal.ai · SAM-3 Masking',
    badgeAr: 'سحابي · عزل ألفا',
    badgeEn: 'Cloud · Alpha Mask',
    titleAr: 'العزل الذكي للعناصر',
    titleEn: 'Rotoscope',
    descAr: 'فصل المتحدث أو المنتج عن الخلفية بدقة حواف عالية لوضع النصوص والخلفيات خلفه.',
    descEn: 'Isolate subjects or products cleanly for depth-layered titles and background swaps.',
    placeholderAr: 'حدد العنصر المطلوب عزله + رابط الصورة/الفيديو السحابي إن وجد… مثال: المتحدث الرئيسي',
    placeholderEn: 'Specify target subject to isolate (e.g. main speaker, product)…',
    falEndpoint: 'google/nano-banana-3'
  },
  {
    id: 'erase_objects',
    department: 'post',
    mode: 'cloud',
    engine: 'fal.ai · Nano Banana 3 Clean Plate',
    badgeAr: 'سحابي · تنظيف الكادر',
    badgeEn: 'Cloud · Clean Plate',
    titleAr: 'مسح العناصر غير المرغوبة',
    titleEn: 'Erase Objects',
    descAr: 'إزالة الميكروفونات الظاهرة أو الأسلاك أو العناصر المشتتة من الكادر مع ترميم الخلفية.',
    descEn: 'Remove stray boom mics, cables, or background distractions while preserving lighting.',
    placeholderAr: 'صف العنصر المراد إزالته والمنطقة المحيطة به…',
    placeholderEn: 'Describe the unwanted element to clean from the frame…',
    falEndpoint: 'google/nano-banana-3'
  },
  {
    id: 'add_effects',
    department: 'post',
    mode: 'local',
    engine: 'Master 1 + Gemini Omni 1.2',
    badgeAr: 'تايم لاين · مؤثرات',
    badgeEn: 'Timeline · VFX',
    titleAr: 'المؤثرات البصرية والسينمائية',
    titleEn: 'Add Effects',
    descAr: 'تطبيق إيقاع التقريب البصري واللمعات الانتقائية على الكلمات المفتاحية بدون مساس بالحوار.',
    descEn: 'Plan cadence-spaced emphasis zooms, subtle glints, and visual accents on key beats.',
    placeholderAr: 'حدد طابع المؤثرات المطلوب… مثال: تقريب هادئ كل 5 ثوانٍ مع الكلمات المفتاحية',
    placeholderEn: 'Describe accent cadence, e.g. 14% punch-in every 5s on key medical terms',
    tab: 'tabAnyheroesproMaster1',
    bridgeTools: ['plan_emphasis_zoom_keyframes', 'list_available_effects']
  },
  {
    id: 'reshoot',
    department: 'post',
    mode: 'cloud',
    engine: 'fal.ai · Kling 4.0 / Omni 1.2',
    badgeAr: 'سحابي · إعادة زاوية',
    badgeEn: 'Cloud · Restage',
    titleAr: 'إعادة تموضع اللقطة',
    titleEn: 'Reshoot',
    descAr: 'توليد زاوية كاميرا بديلة أو تعديل تكوين المشهد لكسر جمود اللقطة الطويلة.',
    descEn: 'Generate a complementary camera angle or restaged composition to break long takes.',
    placeholderAr: 'صف الزاوية البديلة المطلوبة… مثال: لقطة جانبية متوسطة بعمق ميدان ضحل',
    placeholderEn: 'Describe alternate camera angle, e.g. Medium 45-degree side angle, shallow DOF',
    falEndpoint: 'google/gemini-omni-flash/v1.2/text-to-video'
  },
  {
    id: 'upscale',
    department: 'post',
    mode: 'cloud',
    engine: 'fal.ai · Nano Banana 3 4K',
    badgeAr: 'سحابي · 4K فائق',
    badgeEn: 'Cloud · 4K Ultra',
    titleAr: 'رفع الدقة الفائق 4K',
    titleEn: 'Upscale',
    descAr: 'تعزيز حدة التفاصيل ورفع جودة الكادرات والصور المصغرة إلى 4K مع الحفاظ على الملامح.',
    descEn: 'Enhance fine texture clarity and upscale keyframes or graphics cleanly to 4K.',
    placeholderAr: 'صف الكادر أو الصورة المصغرة عالية الدقة المطلوب توليدها/ترقيتها بدقة 4K…',
    placeholderEn: 'Describe high-resolution 4K keyframe or hero still details…',
    falEndpoint: 'google/nano-banana-3',
    resolution: '4K'
  },
  {
    id: 'motion_capture',
    department: 'post',
    mode: 'local',
    engine: 'Premiere Bridge · Subject Track',
    badgeAr: 'محلي · تتبع ذكي',
    badgeEn: 'Local · Tracking',
    titleAr: 'تتبع الحركة والأداء',
    titleEn: 'Motion Capture',
    descAr: 'قياس ذروات الحركة في الكادر وبناء خطة تتبع المتحدث لإبقائه في مركز التركيز البصري.',
    descEn: 'Detect motion peaks and compute smooth active-speaker tracking keyframes.',
    placeholderAr: 'حدد هدف التتبع… مثال: إبقاء وجه المتحدث في الثلث العلوي من كادر 9:16',
    placeholderEn: 'Specify tracking target, e.g. Keep active speaker centered in 9:16 frame',
    bridgeTools: ['detect_motion_peaks', 'plan_active_speaker_reframe', 'compute_mask_fit_motion']
  },
  {
    id: 'relight_scene',
    department: 'post',
    mode: 'local',
    engine: 'Color Unify + Studio Relight',
    badgeAr: 'ألوان + إضاءة',
    badgeEn: 'Lumetri + Relight',
    titleAr: 'إعادة إضاءة وتلوين المشهد',
    titleEn: 'Relight Scene',
    descAr: 'توحيد توازن الأبيض والتعريض عبر Lumetri مع الحفاظ الكامل على لون البشرة والأبعاد الأصلية.',
    descEn: 'Match shot exposure and white balance via Lumetri scopes while protecting skin tones.',
    placeholderAr: 'اختر طابع الإضاءة واللون… مثال: سينمائي متوازن مع إضاءة حافة دافئة',
    placeholderEn: 'Specify lighting mood, e.g. Balanced studio key light with warm bronze rim',
    bridgeTools: ['read_video_scopes', 'plan_shot_match', 'color_correct']
  },
  {
    id: 'reframe',
    department: 'post',
    mode: 'local',
    engine: 'FFmpeg Fit + Auto Reframe',
    badgeAr: 'محلي · 9:16 / 16:9',
    badgeEn: 'Local · Multi-Aspect',
    titleAr: 'إعادة التأطير الذكي للمنصات',
    titleEn: 'Reframe',
    descAr: 'تحويل أبعاد الفيديو بين 16:9 و9:16 و1:1 مع فحص الهوامش الآمنة لمنصات Reels وShorts.',
    descEn: 'Adapt sequences cleanly across 9:16, 1:1, and 16:9 with platform safe-zone checks.',
    placeholderAr: 'حدد المنصة والمقاس المستهدف… مثال: Reels 9:16 بدون حواف سوداء',
    placeholderEn: 'Target aspect & platform, e.g. 9:16 Instagram Reels / YouTube Shorts',
    bridgeTools: ['get_sequence_settings', 'plan_active_speaker_reframe', 'auto_reframe_sequence']
  },

  // ── 3. AUDIO DEPARTMENT (6 tools) ──
  {
    id: 'story_scribe',
    department: 'audio',
    mode: 'local',
    engine: 'Master 2 · Story Architect',
    badgeAr: 'سرد · Master 2',
    badgeEn: 'Narrative · Master 2',
    titleAr: 'صائغ السرد والسيناريو',
    titleEn: 'Story Scribe',
    descAr: 'بناء هيكل القصة (خطاف 3–5 ثوانٍ، المشكلة، الشرح، والحل) وترتيب الاقتباسات الحرفية.',
    descEn: 'Structure hook, problem, insight, and CTA from verbatim timed quotes in Master 2.',
    placeholderAr: 'لخّص موضوع الفيديو والجمهور المستهدف لبناء خطة السرد…',
    placeholderEn: 'Summarize video topic and audience to draft a structured paper edit…',
    tab: 'tabAnyheroesproMaster2',
    bridgeTools: ['review_quote_paper_edit', 'plan_chapter_markers']
  },
  {
    id: 'voiceover_lab',
    department: 'audio',
    mode: 'cloud',
    engine: 'fal.ai · ElevenLabs v4',
    badgeAr: 'سحابي · تعليق صوتي',
    badgeEn: 'Cloud · Studio TTS',
    titleAr: 'مختبر التعليق الصوتي',
    titleEn: 'Voiceover Lab',
    descAr: 'توليد تعليق صوتي احترافي واضح النبرة باللغة العربية أو الإنجليزية بجودة بث إذاعي.',
    descEn: 'Synthesize broadcast-grade Arabic or English voiceover narration via ElevenLabs v4.',
    placeholderAr: 'اكتب النص المراد تسجيله صوتيًا بوضوح…',
    placeholderEn: 'Enter the exact narration script to synthesize…',
    falEndpoint: 'elevenlabs/tts/eleven-v4-turbo'
  },
  {
    id: 'sfx_studio',
    department: 'audio',
    mode: 'local',
    engine: 'Earshot 116-SFX + ElevenLabs v3',
    badgeAr: 'محلي · 116 مؤثر',
    badgeEn: 'Local · 116 SFX',
    titleAr: 'استوديو المؤثرات الصوتية',
    titleEn: 'SFX Studio',
    descAr: 'توزيع مؤثرات Earshot الانتقائية المحكمة على تراك A2 بين ‎-26 و‎-22 dB مع حماية الحوار.',
    descEn: 'Match and place selective Earshot acoustic accents on A2 (-26 to -22 dB) clear of speech.',
    placeholderAr: 'حدد نوع المؤثرات… مثال: انتقال ناعم Whoosh مع نبضة خفيفة عند ظهور الأرقام',
    placeholderEn: 'Describe SFX accents, e.g. Crisp whoosh on cuts and subtle pop on key stats',
    bridgeTools: ['detect_audio_transients', 'analyze_loudness', 'setup_ducking']
  },
  {
    id: 'music_composer',
    department: 'audio',
    mode: 'cloud',
    engine: 'fal.ai · ElevenLabs Music v2.5',
    badgeAr: 'سحابي · موسيقى',
    badgeEn: 'Cloud · Score',
    titleAr: 'مؤلف الموسيقى التصويرية',
    titleEn: 'Music Composer',
    descAr: 'تأليف خلفية موسيقية متوازنة تناسب إيقاع المشهد وجاهزة للخفض التلقائي تحت الكلام على A3.',
    descEn: 'Compose a tailored instrumental score ready for automatic dialogue ducking on track A3.',
    placeholderAr: 'صف طابع الموسيقى والإيقاع… مثال: موسيقى وثائقية هادئة دافئة بدون إيقاع صاخب',
    placeholderEn: 'Describe musical style and tempo, e.g. Warm minimal documentary underscore, 92 BPM',
    falEndpoint: 'elevenlabs/music/v2.5'
  },
  {
    id: 'stem_separation',
    department: 'audio',
    mode: 'local',
    engine: 'Clean & Enhance Voice · -14 LUFS',
    badgeAr: 'محلي · تنقية الصوت',
    badgeEn: 'Local · Voice Master',
    titleAr: 'فصل المسارات وتنقية الصوت',
    titleEn: 'Stem Separation',
    descAr: 'عزل الصوت البشري عن الضوضاء المحيطة ومعايرته عند هدف ‎-14 LUFS مع فحص الصمت محليًا.',
    descEn: 'Isolate spoken dialogue from room noise, inspect quiet spans, and target -14 LUFS.',
    placeholderAr: 'اضغط تشغيل لفحص مسار الصوت أو قياس فترات الصمت والضوضاء محليًا…',
    placeholderEn: 'Run to inspect audio streams or measure silence and dialogue clarity…',
    mediaAction: 'silence',
    bridgeTools: ['analyze_loudness', 'detect_silence']
  },
  {
    id: 'dubbing_studio',
    department: 'audio',
    mode: 'local',
    engine: 'OpenMontage · Localization Dub',
    badgeAr: 'دبلجة + ترجمة زمنية',
    badgeEn: 'Localization + Dub',
    titleAr: 'استوديو الدبلجة والترجمة الصوتية',
    titleEn: 'Dubbing Studio',
    descAr: 'تجهيز مسار الدبلجة والترجمة المتزامنة مع توقيت الجمل الأصلية مع مراجعة كل مرحلة.',
    descEn: 'Prepare a timestamp-locked localization and dubbing plan across target languages.',
    placeholderAr: 'حدد اللغة المستهدفة ونبرة المتحدث… مثال: دبلجة إنجليزية رسمية مع حفظ المصطلحات الطبية',
    placeholderEn: 'Specify target language and voice tone, e.g. Natural English dub preserving clinical terms',
    pipeline: 'localization-dub',
    tab: 'tabAddCaptions'
  }
];

const TOOL_MAP = new Map(TOOLS.map((t) => [t.id, t]));

function buildFalPayload(tool, params) {
  const prompt = String(params.prompt || '').trim();
  const ar = String(params.aspectRatio || '16:9');
  if (tool.id === 'voiceover_lab') {
    return { text: prompt };
  }
  if (tool.id === 'music_composer') {
    return { prompt, instrumental: params.instrumental !== false };
  }
  if (tool.falEndpoint === 'google/nano-banana-3') {
    return {
      prompt,
      aspect_ratio: ar,
      resolution: tool.resolution || '2K',
      num_images: 1,
      output_format: 'png'
    };
  }
  if (tool.falEndpoint.includes('veo3.1')) {
    return {
      prompt,
      aspect_ratio: ar === '9:16' ? '9:16' : '16:9',
      duration: '6s',
      generate_audio: false
    };
  }
  return {
    prompt,
    aspect_ratio: ar,
    duration: 5
  };
}

function summarizeAssetUrls(data) {
  const urls = [];
  if (data && data.video && typeof data.video.url === 'string') urls.push(data.video.url);
  if (data && data.audio && typeof data.audio.url === 'string') urls.push(data.audio.url);
  if (data && data.audio_file && typeof data.audio_file.url === 'string') urls.push(data.audio_file.url);
  if (data && Array.isArray(data.images)) {
    for (const im of data.images) if (im && typeof im.url === 'string') urls.push(im.url);
  }
  return urls.slice(0, 4);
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

    // 1. Local HyperFrames Motion Graphics
    if (tool.mediaAction === 'motion') {
      const title = prompt || pick(lang, 'عنوان anyheroespro الاحترافي', 'anyheroespro Studio Title');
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
          `استوديو الموشن جرافيك · HyperFrames جاهز لبناء البطاقة: «${title.slice(0, 48)}».`,
          `Motion Graphics · HyperFrames ready for title: "${title.slice(0, 48)}".`
        )
      };
    }

    // 2. Local File Picker Media Actions (rea-video Reference Hub / FFmpeg Stem Silence)
    if (tool.mediaAction === 'reference' || tool.mediaAction === 'silence') {
      if (typeof deps.runLocalMedia === 'function') {
        return deps.runLocalMedia(tool.mediaAction, lang);
      }
      const header = lang === 'en' ? `${tool.titleEn} · ${tool.engine}` : `${tool.titleAr} · ${tool.engine}`;
      return {
        kind: 'plan',
        tools: tool.bridgeTools || [],
        text: pick(
          lang,
          `${header}\nاختر ملف وسائط محلياً من جهازك لتشغيل التحليل بدون رفع سحابي.`,
          `${header}\nChoose a local media file to run offline analysis with zero cloud upload.`
        )
      };
    }

    // 3. Local Premiere / OpenMontage / Panel Workspace Tools
    if (tool.mode === 'local') {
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

    // 4. Paid Cloud BYOK Tools (fal.ai 2026 Media & Audio Suite)
    const allowed = typeof deps.allowCredits === 'function' ? deps.allowCredits() : false;
    if (!allowed) {
      return err(
        'CREDITS_OFF',
        lang,
        'هذه الأداة السحابية تتطلب تفعيل السماح بالرصيد السحابي (Paid Credits) من إعدادات اللوحة.',
        'This cloud Studio tool requires Paid External Credits to be enabled in panel permissions.'
      );
    }
    if (!prompt) {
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

    const payload = buildFalPayload(tool, params);
    const data = await deps.falQueue(tool.falEndpoint, payload);
    const urls = summarizeAssetUrls(data);
    const title = lang === 'en' ? tool.titleEn : tool.titleAr;
    const lines = [
      `${title} · ${tool.engine}`,
      pick(lang, 'تم إنجاز التوليد السحابي بنجاح عبر حسابك الشخصي.', 'Cloud generation completed via your personal account.')
    ];
    if (urls.length) {
      lines.push(...urls);
    }
    if (Array.isArray(data && data.importedPaths) && data.importedPaths.length) {
      lines.push(pick(lang, `تم الاستيراد إلى مشروع Premiere (${data.importedPaths.length}).`, `Imported into Premiere project (${data.importedPaths.length}).`));
    }
    return {
      kind: 'result',
      text: lines.join('\n'),
      tools: Array.isArray(tool.bridgeTools) ? tool.bridgeTools.slice(0, 2) : undefined
    };
  }

  return {
    catalog: () => ({ departments: DEPARTMENTS.slice(), tools: TOOLS.slice() }),
    run
  };
}

module.exports = {
  DEPARTMENTS,
  TOOLS,
  TOOL_MAP,
  createStudioRunner
};
