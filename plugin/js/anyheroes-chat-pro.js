(function () {
    'use strict';
    const $ = key => document.getElementById('ahpChat' + key);
    const dialog = $(''), input = $('Input'), log = $('Log'), thread = $('Thread');
    if (!dialog) return;
    const service = () => window.AnyheroesChatService;
    const media = ['Probe', 'Silence', 'Reference', 'Pipeline', 'Motion'];
    const prompts = ['Summary', 'Gaps', 'Copy'];
    const copy = {
        ar: {
            Kicker: 'مساعد المونتاج', thinking: 'جارٍ التفكير…',
            Heading: 'كل لقطة لها دور.', Intro: 'اسأل عن التايم لاين، راجع إيقاع المشاهد، أو جرّب فكرة جديدة على نسخة مستقلة.',
            SummaryText: 'نظرة على المونتاج', SummaryHint: 'المدة وعدد مقاطع الفيديو والصوت', SummaryCommand: 'لخّص السيكونس',
            GapsText: 'أين ينقطع المشهد؟', GapsHint: 'حدّد مواضع الفراغات بين المقاطع', GapsCommand: 'اعرض الفجوات',
            CopyText: 'ابدأ نسخة بديلة', CopyHint: 'راجع طلب النسخ قبل ما تغيّر أي حاجة', CopyCommand: 'أنشئ نسخة عمل',
            ToolsText: 'الأدوات', AIText: 'ذكاء نصّي', Lang: 'EN', language: 'English',
            Close: 'إغلاق المحادثة', Reset: 'محادثة جديدة', Refresh: 'تحديث السيكونس', Thread: 'المحادثة',
            Back: 'العودة إلى المحادثة', Add: 'أدوات الوسائط', Send: 'إرسال',
            Input: 'اسأل عن مونتاجك… مثال: عندي كام كليب؟', Query: 'ابحث عن أداة، مثل: زوم أو ماركر…', noTools: 'لا توجد نتائج. جرّب كلمة أخرى.',
            MediaNote: 'تعمل هذه الأدوات محليًا ولا ترسل رسالتك للذكاء الاصطناعي.',
            ProbeText: 'اختر ملفًا لفحص خصائصه', SilenceText: 'اختر ملفًا لاكتشاف فترات الصمت',
            ReferenceText: 'اختر فيديو مرجعيًا لتحليله', PipelineText: 'استعرض مراحل الإنتاج',
            MotionText: 'حوّل نص الرسالة إلى قالب عنوان وافحصه', needTitle: 'اكتب العنوان في خانة الرسالة ثم اختر أداة العنوان.',
            ModelLabel: 'النموذج', panelModel: 'نموذج اللوحة', AIHint: 'لاختيار نموذج عبر fal.ai، فعّل «ذكاء نصّي» ثم اختر النموذج.',
            privacy: 'تُحفظ المحادثات محليًا. قد يتلقّى المزوّد رسالتك وملخص المحادثة وأحدث الرسائل وبيانات السيكونس ومقتطفات الكابشن ونتائج الأدوات. قد تُطبّق رسوم. يمكن تعديل نسخة العمل تلقائيًا. العمليات الخطرة تتطلّب تأكيدك.',
            Sessions: 'المحادثات', NewChat: 'محادثة جديدة', SessionDismiss: 'إلغاء', rename: 'تغيير الاسم', remove: 'حذف', save: 'حفظ',
            deletePrompt: 'حذف هذه المحادثة نهائيًا؟', unnamed: 'بدون عنوان', noHistory: 'لا توجد محادثات محفوظة.', historyLoading: 'جارٍ تحميل المحادثات…', historyFailed: 'تعذّر الوصول إلى المحادثات. حاول مرة أخرى.',
            AdvancedText: 'أدوات متقدمة', AdvancedHint: 'طلب أدوات متقدمة حسب صلاحيات المحرك.', Activity: 'نشاط الأدوات', cues: 'مقاطع كابشن', steps: 'خطوات',
            unsaved: 'تعذّر حفظ الرد في سجل المحادثة.',
            risk: 'عملية خطرة قد لا يمكن التراجع عنها. راجع الهدف قبل التأكيد.',
            timeline: 'قراءة التايم لاين', model: 'جارٍ استشارة النموذج', tool: 'تشغيل أداة', step_done: 'انتهت الخطوة', done: 'انتهت المعالجة',
            proposed:'خطة مقترحة', applied:'تعديل مطبّق', verified:'تعديل تم التحقق منه', review:'تحتاج إلى مراجعة', unsupported:'فشلت أو غير مدعومة',
            Prev: 'الصفحة السابقة', Next: 'الصفحة التالية', Pager: 'صفحات الأدوات', count: 'عدد الأدوات', page: 'الصفحة',
            user: 'أنت', info: 'معلومة', result: 'نتيجة', plan: 'اقتراح', reviewPlan: 'للمراجعة',
            modes: { read:'قراءة فقط', review:'يتطلّب تأكيدًا', guide:'إرشادات', local:'محلي', requires:'متطلبات إضافية', blocked:'غير متاح' },
            PlanLabel: 'أنت صاحب القرار. راجع التعديل أولًا.', Cancel: 'إلغاء', Confirm: 'تأكيد التنفيذ',
            Stop: 'إيقاف الانتظار', stopped: 'توقفت المتابعة. تحقّق من أي أمر أُرسل قبل إعادة المحاولة.',
            cancelled: 'تم إلغاء الطلب.', working: 'جارٍ العمل…', loading: 'جارٍ قراءة السيكونس…',
            unavailable: 'تعذّرت قراءة Premiere', NO_SEQUENCE: 'لا يوجد سيكونس نشط', NO_PROJECT: 'لا يوجد مشروع مفتوح',
            CEP_TIMEOUT: 'Premiere لا يردّ', stale: 'تغيّر الهدف أو تعذّرت قراءته. اطلب معاينة جديدة.', error: 'تعذّر إكمال الطلب. حاول مرة أخرى.',
            clips: 'مقاطع', tab: 'افتح اللوحة', failed: 'تعذّر التنفيذ',
            ModeChat: 'المحادثة', ModeStudio: 'الاستوديو · 22',
            DeptAll: 'كل الأقسام (22)', DeptProd: 'الإنتاج (8)', DeptPost: 'ما بعد الإنتاج (8)', DeptAudio: 'الهندسة الصوتية (6)',
            StudioBackText: 'كل الأدوات', StudioAspectLabel: 'الأبعاد', StudioRun: 'تشغيل الأداة',
            StudioSearch: 'ابحث في 22 أداة استوديو…', StudioImportText: 'استيراد لبريمير',
            StudioCaptureText: 'التقاط فريم المؤشر الحالي', StudioPickText: 'أو اختيار صورة من الجهاز',
            studioTag: 'استوديو anyheroespro المتكامل · 3D'
        },
        en: {
            Kicker: 'Editorial assistant', thinking: 'Thinking…',
            Heading: 'Give every shot a purpose.', Intro: 'Explore the timeline, check the pacing, or try a new direction on a separate cut.',
            SummaryText: 'Your cut at a glance', SummaryHint: 'See duration and video and audio clip counts', SummaryCommand: 'Summarize sequence',
            GapsText: 'Find breaks in the cut', GapsHint: 'Locate gaps between clips on your tracks', GapsCommand: 'Find gaps',
            CopyText: 'Try an alternate cut', CopyHint: 'Preview a working copy before you commit', CopyCommand: 'Create working copy',
            ToolsText: 'Tools', AIText: 'Text AI', Lang: 'عربي', language: 'العربية',
            Close: 'Close chat', Reset: 'New chat', Refresh: 'Refresh sequence', Thread: 'Conversation',
            Back: 'Back to chat', Add: 'Media tools', Send: 'Send',
            Input: 'Ask about your cut, e.g. How many clips?', Query: 'Search tools, e.g. zoom or marker…', noTools: 'No results. Try another keyword.',
            MediaNote: 'These local actions never send your message to AI.',
            ProbeText: 'Choose a file to inspect', SilenceText: 'Choose a file to detect silence',
            ReferenceText: 'Choose a reference video to analyze', PipelineText: 'View production pipeline',
            MotionText: 'Build and check a title template from your draft', needTitle: 'Type a title in the composer, then choose the title tool.',
            ModelLabel: 'Model', panelModel: 'Panel default', AIHint: 'To use a fal.ai model, enable Text AI and choose a model.',
            privacy: 'Chats are saved locally. Your provider may charge and receive your message, summary, recent chat, sequence data, caption excerpts and tool results. Context may not be anonymous. Working copies can be edited automatically. Destructive actions require confirmation.',
            Sessions: 'Conversations', NewChat: 'New chat', SessionDismiss: 'Cancel', rename: 'Rename', remove: 'Delete', save: 'Save',
            deletePrompt: 'Permanently delete this conversation?', unnamed: 'Untitled', noHistory: 'No saved conversations yet.', historyLoading: 'Loading conversations…', historyFailed: 'Could not access conversations. Please try again.',
            AdvancedText: 'Advanced tools', AdvancedHint: 'Requests advanced tools; engine permissions still apply.', Activity: 'Tool activity', cues: 'cues', steps: 'steps',
            unsaved: 'This reply was not saved to your conversation history.',
            risk: 'This action may be irreversible. Check the target before confirming.',
            timeline: 'Reading timeline', model: 'Contacting model', tool: 'Running tool', step_done: 'Step finished', done: 'Turn complete',
            proposed:'Proposed Plan', applied:'Applied Edit', verified:'Verified Edit', review:'Needs Review', unsupported:'Failed / Unsupported',
            Prev: 'Previous page', Next: 'Next page', Pager: 'Tool pages', count: 'Tools', page: 'Page',
            user: 'You', info: 'Info', result: 'Result', plan: 'Suggestion', reviewPlan: 'For review',
            modes: { read:'Read only', review:'Confirmation required', guide:'Guide', local:'Local', requires:'Requirements', blocked:'Unavailable' },
            PlanLabel: 'Your call. Review the change first.', Cancel: 'Cancel', Confirm: 'Confirm and apply',
            Stop: 'Stop waiting', stopped: 'Stopped waiting. Check any dispatched operation before retrying.',
            cancelled: 'Request cancelled.', working: 'Working…', loading: 'Reading sequence…',
            unavailable: 'Premiere unavailable', NO_SEQUENCE: 'No active sequence', NO_PROJECT: 'No project open',
            CEP_TIMEOUT: 'Premiere not responding', stale: 'Target changed or could not be verified. Request a new preview.', error: 'Could not complete your request. Try again.',
            clips: 'clips', tab: 'Open panel', failed: 'Request failed',
            ModeChat: 'Chat', ModeStudio: 'Studio · 22',
            DeptAll: 'All Tools (22)', DeptProd: 'Production (8)', DeptPost: 'Post-Production (8)', DeptAudio: 'Audio (6)',
            StudioBackText: 'All tools', StudioAspectLabel: 'Aspect', StudioRun: 'Run Studio Tool',
            StudioSearch: 'Search 22 Studio tools…', StudioImportText: 'Import to Premiere',
            StudioCaptureText: 'Capture current playhead frame', StudioPickText: 'Or pick local image',
            studioTag: 'anyheroespro 3D Studio Suite'
        }
    };
    let lang = /^en(?:-|$)/i.test(document.documentElement && document.documentElement.lang) ? 'en' : 'ar';
    let ai = false, busy = false, plan = null, drawer = '', context = null;
    let progressKey = '';
    let session = 0, refreshID = 0, refreshing = false, reading = null;
    let toolPage = 0, model = '';
    const modelKey = 'anyheroes.chat.model', advancedKey = 'anyheroes.chat.advanced';
    let chatId;
    let advanced = false, historyVersion = 0, historyEdit = null, historyBusy = false;
    let liveEvents = [];
    try { advanced = window.localStorage.getItem(advancedKey) === 'true'; } catch (_) { /* Off by default. */ }
    const statuses = new Map([['Proposed Plan','proposed'],['Applied Edit','applied'],['Verified Edit','verified'],['Needs Review','review'],['Failed / Unsupported','unsupported']]);
    const replyActions = [];
    const translatedLabels = new Map();
    let actionsLocked = false;
    let background = false, watcher = null, status = '', diagnostic = '';
    let studioView = false, studioDept = 'all', activeStudioTool = null, studioBusy = false, studioOptionValues = {};
    const FALLBACK_DEPTS = [
        {id:'production',titleAr:'استوديو الإخراج والإنتاج السينمائي',titleEn:'Cinema Direction & Production Studio',subtitleAr:'ابتكار الكادرات بالعدسات السينمائية، تزامن الكاميرات، المتحدث الرقمي، الكابشن، والموشن جرافيك الحتمي',subtitleEn:'Camera & lens master shots, multi-angle sync, digital presenter, kinetic captions, and motion graphics',cardSheet:'assets/anyheroespro-studio-cards-prod.png',sheetCols:4},
        {id:'post',titleAr:'مختبر المؤثرات البصرية وما بعد الإنتاج',titleEn:'VFX, Color & Post-Production Lab',subtitleAr:'عزل العناصر بالليزر، تنظيف الكادر، ترقية 4K الفائقة، تتبع الحركة، إعادة إضاءة المشاهد، والتأطير الذكي',subtitleEn:'Alpha subject isolation, clean-plate erase, 4K upscale, motion tracking, relighting, and smart reframing',cardSheet:'assets/anyheroespro-studio-cards-post.png',sheetCols:4},
        {id:'audio',titleAr:'جناح الهندسة الصوتية والسرد والدبلجة',titleEn:'Acoustic Mastering, Story & Dubbing Suite',subtitleAr:'تفريغ وسرد متعدد اللغات، تعليق صوتي إذاعي، مؤثرات Earshot السينمائية، تأليف موسيقي، وفصل المسارات -16 LUFS',subtitleEn:'Multilingual story transcription, broadcast voiceovers, Earshot SFX, custom scoring, and stem isolation',cardSheet:'assets/anyheroespro-studio-cards-audio.png',sheetCols:3}
    ];
    function getStudioCatalog() {
        const chat = service();
        try {
            if (chat && typeof chat.studioCatalog === 'function') {
                const cat = chat.studioCatalog();
                if (cat && Array.isArray(cat.tools) && cat.tools.length) return cat;
            }
        } catch (_) {}
        return {departments: FALLBACK_DEPTS, tools: []};
    }
    function syncStudioBanners() {
        if (!$('StudioHub')) return;
        const cat = getStudioCatalog();
        const depts = cat.departments || FALLBACK_DEPTS;
        const map = [['production','Prod'],['post','Post'],['audio','Audio']];
        map.forEach(([id, key]) => {
            const d = depts.find(x => x.id === id) || FALLBACK_DEPTS[0];
            if ($('Banner' + key + 'Tag')) $('Banner' + key + 'Tag').textContent = text('studioTag');
            if ($('Banner' + key + 'Title')) $('Banner' + key + 'Title').textContent = lang === 'en' ? d.titleEn : d.titleAr;
            if ($('Banner' + key + 'Sub')) $('Banner' + key + 'Sub').textContent = lang === 'en' ? d.subtitleEn : d.subtitleAr;
        });
        const shown = studioDept === 'post' ? 'Post' : (studioDept === 'audio' ? 'Audio' : 'Prod');
        ['Prod','Post','Audio'].forEach(k => {
            if ($('Banner' + k)) $('Banner' + k).hidden = k !== shown;
        });
        [['all','DeptAll'],['production','DeptProd'],['post','DeptPost'],['audio','DeptAudio']].forEach(([d, k]) => {
            if ($(k)) $(k).setAttribute('aria-pressed', String(studioDept === d));
        });
    }
    function renderStudioToolControls(tool) {
        const stepsBox = $('StudioSteps');
        if (stepsBox) {
            stepsBox.textContent = '';
            const steps = lang === 'en' ? tool.stepsEn : tool.stepsAr;
            if (Array.isArray(steps) && steps.length) {
                stepsBox.hidden = false;
                steps.forEach((st, idx) => {
                    const pill = make(stepsBox, 'span', 'ahc-step-pill', `${idx + 1}. ${st}`);
                    if (idx === 0) pill.setAttribute('data-active', 'true');
                });
            } else {
                stepsBox.hidden = true;
            }
        }
        const optBox = $('StudioToolOptions');
        if (optBox) {
            optBox.textContent = '';
            if (Array.isArray(tool.controls) && tool.controls.length) {
                optBox.hidden = false;
                tool.controls.forEach(ctrl => {
                    const wrap = make(optBox, 'div', 'ahc-tool-opt-field');
                    const lbl = make(wrap, 'label', 'ahc-tool-opt-label', lang === 'en' ? ctrl.labelEn : ctrl.labelAr);
                    const sel = make(wrap, 'select', 'ahc-tool-opt-select');
                    const domId = 'ahpStudioOpt_' + ctrl.id;
                    sel.id = domId;
                    lbl.setAttribute('for', domId);
                    (ctrl.options || []).forEach(optDef => {
                        const o = make(sel, 'option', '', lang === 'en' ? optDef[2] : optDef[1]);
                        o.value = optDef[0];
                    });
                    if (studioOptionValues[ctrl.id] && (ctrl.options || []).some(o => o[0] === studioOptionValues[ctrl.id])) {
                        sel.value = studioOptionValues[ctrl.id];
                    } else if (ctrl.options && ctrl.options[0]) {
                        sel.value = studioOptionValues[ctrl.id] = ctrl.options[0][0];
                    }
                    sel.addEventListener('change', () => { studioOptionValues[ctrl.id] = sel.value; });
                });
            } else {
                optBox.hidden = true;
            }
        }
        const srcBar = $('StudioSourceBar');
        if (srcBar) {
            srcBar.hidden = !(tool.canCapturePlayheadFrame || tool.acceptsLocalImage);
        }
    }
    function openStudioWorkspace(tool) {
        activeStudioTool = tool;
        studioOptionValues = {};
        if (!$('StudioWork')) return;
        $('StudioGrid').hidden = !!tool;
        $('StudioWork').hidden = !tool;
        if (!tool) return;
        $('StudioWorkTitle').textContent = lang === 'en' ? tool.titleEn : tool.titleAr;
        $('StudioWorkEngine').textContent = tool.engine || '';
        $('StudioWorkDesc').textContent = lang === 'en' ? tool.descEn : tool.descAr;
        $('StudioPrompt').placeholder = (lang === 'en' ? tool.placeholderEn : tool.placeholderAr) || '';
        renderStudioToolControls(tool);
        $('StudioOutput').textContent = '';
        $('StudioOutput').setAttribute('data-kind', '');
        $('StudioPrompt').focus();
    }
    function renderStudioGrid() {
        if (!$('StudioGrid')) return;
        syncStudioBanners();
        const cat = getStudioCatalog();
        const list = $('StudioGrid');
        list.textContent = '';
        const q = ($('StudioSearch') && $('StudioSearch').value || '').trim().toLowerCase();
        const filtered = (cat.tools || []).filter(t => {
            if (studioDept !== 'all' && t.department !== studioDept) return false;
            if (!q) return true;
            const hay = `${t.id} ${t.titleAr} ${t.titleEn} ${t.descAr} ${t.descEn} ${t.engine}`.toLowerCase();
            return hay.includes(q);
        });
        filtered.forEach((tool, idxInList) => {
            const card = make(list, 'button', 'ahc-studio-card');
            card.type = 'button';
            card.setAttribute('data-tool', tool.id);
            card.setAttribute('data-dept', tool.department);
            card.setAttribute('data-mode', tool.mode || 'local');
            const sheet = tool.cardSheet || (tool.department === 'post' ? 'assets/anyheroespro-studio-cards-post.png' : (tool.department === 'audio' ? 'assets/anyheroespro-studio-cards-audio.png' : 'assets/anyheroespro-studio-cards-prod.png'));
            const cols = Number(tool.sheetCols) || (tool.department === 'audio' ? 3 : 4);
            const idx = Number(tool.tileIndex) || 0;
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const xPct = cols > 1 ? Math.round((col / (cols - 1)) * 10000) / 100 : 0;
            const yPct = row * 100;

            const top = make(card, 'div', 'ahc-card-top');
            const lens = make(top, 'span', 'ahc-card-lens');
            lens.setAttribute('aria-hidden', 'true');
            const art = make(lens, 'span', 'ahc-card-art');
            art.style.backgroundImage = `url("${sheet}")`;
            art.style.backgroundSize = `${cols * 100}% 200%`;
            art.style.backgroundPosition = `${xPct}% ${yPct}%`;

            const headMeta = make(top, 'div', 'ahc-card-head-meta');
            const metaRow = make(headMeta, 'div', 'ahc-card-meta-row');
            const toolNo = String((cat.tools || []).indexOf(tool) + 1 || (idxInList + 1)).padStart(2, '0');
            const numSpan = make(metaRow, 'span', 'ahc-card-no', toolNo);
            numSpan.dir = 'ltr';
            make(metaRow, 'span', 'ahc-card-badge', lang === 'en' ? (tool.badgeEn || tool.mode) : (tool.badgeAr || tool.mode)).dir = 'auto';
            make(headMeta, 'strong', 'ahc-card-title', lang === 'en' ? tool.titleEn : tool.titleAr).dir = 'auto';

            const body = make(card, 'div', 'ahc-card-body');
            make(body, 'p', 'ahc-card-desc', lang === 'en' ? tool.descEn : tool.descAr).dir = 'auto';
            make(body, 'span', 'ahc-card-engine', tool.engine || '').dir = 'ltr';
            card.addEventListener('click', () => { if (!busy && !studioBusy) openStudioWorkspace(tool); });
        });
        if (activeStudioTool) {
            $('StudioWorkTitle').textContent = lang === 'en' ? activeStudioTool.titleEn : activeStudioTool.titleAr;
            $('StudioWorkEngine').textContent = activeStudioTool.engine || '';
            $('StudioWorkDesc').textContent = lang === 'en' ? activeStudioTool.descEn : activeStudioTool.descAr;
            $('StudioPrompt').placeholder = (lang === 'en' ? activeStudioTool.placeholderEn : activeStudioTool.placeholderAr) || '';
            renderStudioToolControls(activeStudioTool);
        }
    }
    function setStudioView(openStudio) {
        if (busy || plan || studioBusy) return;
        if (openStudio && drawer) showDrawer('');
        studioView = !!openStudio;
        dialog.setAttribute('data-view', studioView ? 'studio' : 'chat');
        if ($('ModeChat')) $('ModeChat').setAttribute('aria-pressed', String(!studioView));
        if ($('ModeStudio')) $('ModeStudio').setAttribute('aria-pressed', String(studioView));
        if ($('StudioHub')) $('StudioHub').hidden = !studioView;
        thread.hidden = studioView || !!drawer;
        if (studioView) {
            renderStudioGrid();
            if (activeStudioTool) $('StudioPrompt').focus();
            else if ($('StudioGrid').children[0]) $('StudioGrid').children[0].focus();
        } else if (!drawer) {
            input.focus();
        }
    }
    async function runStudioActiveTool() {
        if (!activeStudioTool || busy || studioBusy || plan) return;
        const chat = service();
        if (!chat || typeof chat.studioRun !== 'function') return;
        studioBusy = true;
        $('StudioRun').disabled = true;
        $('Progress').hidden = false;
        $('Progress').textContent = text('working');
        const out = $('StudioOutput');
        out.textContent = '';
        out.setAttribute('data-kind', '');
        try {
            const res = await chat.studioRun(activeStudioTool.id, {
                prompt: $('StudioPrompt').value.trim(),
                aspectRatio: $('StudioAspect') ? $('StudioAspect').value : '16:9',
                options: Object.assign({}, studioOptionValues),
                importToPremiere: $('StudioImportCheck') ? $('StudioImportCheck').checked : true,
                capturePlayhead: $('StudioCaptureFrame') && !$('StudioSourceBar').hidden ? $('StudioCaptureFrame').checked : false,
                useLocalFile: $('StudioPickLocal') && !$('StudioSourceBar').hidden ? $('StudioPickLocal').checked : false
            }, lang);
            const body = (res && (res.reply || res.text)) || text('error');
            const isErr = !res || res.kind === 'error';
            out.setAttribute('data-kind', isErr ? 'error' : 'result');
            renderText(out, body, false);
            if (!isErr && Array.isArray(res.tools)) {
                res.tools.forEach(name => {
                    const chip = make(out, 'button', 'ahc-link', name);
                    chip.type = 'button';
                    chip.dir = 'ltr';
                    chip.addEventListener('click', () => { setStudioView(false); selectTool(name); });
                });
            }
            if (!isErr && res.tab) {
                const jump = make(out, 'button', 'ahc-link', res.tabLabel || text('tab'));
                jump.type = 'button';
                jump.dir = 'auto';
                jump.addEventListener('click', () => {
                    if (typeof window.switchTab === 'function') { close(); window.switchTab(res.tab); }
                });
            }
        } catch (_) {
            out.setAttribute('data-kind', 'error');
            out.textContent = text('error');
        } finally {
            studioBusy = false;
            $('StudioRun').disabled = false;
            if (!busy && !refreshing) $('Progress').hidden = true;
        }
    }
    const text = key => copy[lang][key];
    function label(key, value) {
        $(key).title = value;
        $(key).setAttribute('aria-label', value);
    }
    function make(parent, tag, className, value) {
        const node = document.createElement(tag);
        node.className = className;
        if (value != null) node.textContent = String(value);
        parent.appendChild(node);
        return node;
    }
    function action(parent, value, fn) {
        const button = make(parent, 'button', 'ahc-link', value);
        button.type = 'button';
        if (parent !== $('Results')) {
            button.disabled = actionsLocked;
            replyActions.push(button);
        }
        button.addEventListener('click', () => { if (!busy && !plan) fn(); });
        return button;
    }
    // The browser clamps short replies to the bottom; long ones start at their heading.
    function revealLatest() {
        const row = log.children[log.children.length - 1];
        thread.scrollTop = plan || !row ? thread.scrollHeight : Math.max(0, row.offsetTop - 12);
    }
    function inlineText(parent, line) {
        // Deliberately small markdown subset; no HTML, links, images or executable attributes.
        const tokens = /`([^`\n]+)`|\*\*([^*\n]+)\*\*/g;
        let cursor = 0, match;
        while ((match = tokens.exec(line))) {
            if (match.index > cursor) make(parent, 'span', '', line.slice(cursor, match.index));
            make(parent, match[1] ? 'code' : 'strong', '', match[1] || match[2]);
            cursor = tokens.lastIndex;
        }
        if (!cursor) parent.textContent = line;
        else if (cursor < line.length) make(parent, 'span', '', line.slice(cursor));
    }
    function renderText(row, value, user) {
        let list, code;
        for (const line of String(value).split(/\r?\n/)) {
            if (user) { make(row, 'p', 'ahc-line', line).dir = 'auto'; continue; }
            if (/^\s*```/.test(line)) {
                list = null;
                code = code ? null : make(make(row,'pre','ahc-code'), 'code', '');
                continue;
            }
            if (code) { code.textContent += (code.textContent ? '\n' : '') + line; continue; }
            const bullet = /^\s*([-*+] |\d+[.)] )(.+)$/.exec(line);
            const tag = bullet && (/^\d/.test(bullet[1]) ? 'ol' : 'ul');
            if (!tag) list = null;
            else if (!list || list.tagName !== tag.toUpperCase()) list = make(row, tag, 'ahc-list');
            const block = list ? make(list,'li','') : make(row,'p','ahc-line');
            block.dir = 'auto';
            inlineText(block, bullet ? bullet[2] : line);
        }
    }
    function message(value, kind, needsReview, badge, restoring = false) {
        $('Studio').hidden = true;
        const user = kind === 'user';
        const outcome = ['plan','result','error'].includes(kind) ? kind : 'info';
        const row = make(log, 'article', 'ahc-msg ' + (user ? 'ahc-user' : kind === 'error' ? 'ahc-error' : 'ahc-reply'));
        const header = make(row, 'header', 'ahc-by');
        const author = make(header, 'strong', 'ahc-author', user ? text('user') : 'Chat Pro');
        author.dir = 'auto';
        if (user) translatedLabels.set(author, 'user');
        if (!user) {
            row.setAttribute('data-outcome', outcome);
            const key = badge || (needsReview ? 'reviewPlan' : outcome === 'error' ? 'failed' : outcome);
            translatedLabels.set(make(header, 'span', 'ahc-outcome', text(key)), key);
        }
        if (value) renderText(row, value, user);
        if (!restoring) revealLatest();
        return row;
    }
    function problem() { message(text('error'), 'error'); }
    function forgetConversation() {
        const chat = service();
        if (chat && typeof chat.resetConversation === 'function') chat.resetConversation();
    }
    function providerIcon(label) {
        const icons = window.AnyheroesBrandIcons;
        if (!icons) return null;
        try {
            const key = icons.forLabel(label);
            return key ? icons.svg(key, {size:16}) : null;
        } catch (_) { return null; }
    }
    function showModelIcon() {
        const slot = $('ModelIcon');
        slot.hidden = true;
        slot.textContent = '';
        if (!window.AnyheroesBrandIcons || !ai) return;
        try {
            const option = Array.from($('Model').children).find(item => item.value === model);
            if (!option) return;
            let label = option.textContent;
            if (model === 'panel') {
                label = service().provider();
                // Display-only fallback for panel engines that don't support text routing.
                if (label === 'Local' && typeof window._getActiveAnyheroesproProcessingEngine === 'function') {
                    const engine = window._getActiveAnyheroesproProcessingEngine();
                    label = {vertex:'Vertex AI', fal:'fal.ai', claude_code:'Claude'}[engine];
                }
            }
            const svg = providerIcon(label);
            if (!svg) return;
            slot.appendChild(svg);
            slot.hidden = false;
        } catch (_) { /* Branding is optional; never block the native selector. */ }
    }
    function loadModels() {
        const select = $('Model'), chat = service();
        let choices;
        try { if (chat && chat.models) choices = chat.models(); } catch (_) { /* Fall back to the panel provider. */ }
        if (!Array.isArray(choices) || !choices.length) {
            let provider;
            try { provider = chat && chat.provider && chat.provider(); } catch (_) { /* Provider unknown. */ }
            choices = [{id:'panel',label:provider || text('panelModel')}];
        }
        let preferred = model;
        if (!preferred) {
            try { preferred = window.localStorage.getItem(modelKey); } catch (_) { /* Storage is optional in CEP. */ }
        }
        select.textContent = '';
        choices.forEach(item => {
            make(select, 'option', '', item.label || item.id).value = item.id;
        });
        const next = choices.some(item => item.id === preferred) ? preferred : choices[0].id;
        if (model && next !== model) forgetConversation();
        select.value = model = next;
        showModelIcon();
    }
    function setAI(enabled) {
        ai = enabled;
        $('AI').setAttribute('aria-pressed', String(ai));
        $('Privacy').hidden = $('ModelRow').hidden = $('AgentSettings').hidden = !ai;
        $('Advanced').setAttribute('aria-pressed', String(advanced));
        if (ai) loadModels();
        $('Privacy').textContent = text('privacy');
        const hint = $('AIHint'), hintText = text('AIHint');
        hint.hidden = ai;
        const fal = !ai && providerIcon('fal.ai');
        if (fal && hintText.includes('fal.ai')) {
            const [before, after] = hintText.split('fal.ai');
            hint.textContent = before;
            hint.appendChild(fal);
            make(hint, 'bdi', '', 'fal.ai').dir = 'ltr';
            make(hint, 'span', '', after);
        } else hint.textContent = hintText;
        $('AI').title = text(ai ? 'privacy' : 'AIHint');
        $('AI').setAttribute('aria-describedby', ai ? 'ahpChatPrivacy' : 'ahpChatAIHint ahpChatPrivacy');
    }
    function sync() {
        const locked = busy || !!plan;
        $('Plan').hidden = !plan;
        dialog.setAttribute('data-review',String(!!plan));
        const loading = refreshing && !background;
        $('Progress').hidden = !busy && !loading;
        if (loading && !busy) $('Progress').textContent = text('loading');
        $('Cancel').disabled = !plan || busy;
        $('Confirm').disabled = !plan || busy || refreshing;
        $('Stop').hidden = !busy && !loading;
        $('Send').disabled = locked || !input.value.trim();
        $('Reset').disabled = busy || historyBusy;
        $('Refresh').disabled = refreshing || locked;
        ['Tools', 'Add', 'AI', 'Model', 'Advanced', 'Sessions'].concat(prompts).forEach(k => { $(k).disabled = locked; });
        if (locked !== actionsLocked) {
            actionsLocked = locked;
            replyActions.forEach(button => { button.disabled = locked; });
        }
        log.setAttribute('aria-busy', String(busy));
        input.readOnly = !!plan;
    }
    function resize() {
        input.dir = input.value ? 'auto' : dialog.dir;
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
        sync();
    }
    function clock(value) {
        const seconds = Math.floor(value);
        const hours = Math.floor(seconds / 3600);
        const pad = n => ('0' + n).slice(-2);
        return (hours ? hours + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
    }
    function sequence() {
        const ctx = context || {}, parts = [];
        if (Number.isFinite(ctx.duration) && ctx.duration >= 0) parts.push(clock(ctx.duration));
        if (Number.isFinite(ctx.clips)) parts.push(ctx.clips + ' ' + text('clips'));
        const state = ['NO_SEQUENCE','NO_PROJECT','CEP_TIMEOUT'].includes(status) ? status : 'unavailable';
        $('Sequence').textContent = ctx.name || text(refreshing && !background ? 'loading' : state);
        $('Sequence').title = ctx.name || diagnostic;
        $('Meta').textContent = parts.join(' · ');
    }
    function applyContext(result) {
        const next = result && result.context;
        if (plan && (!next || !context || next.id !== context.id)) {
            cancel(); message(text('stale'), 'reply');
        }
        context = next || null;
        status = result && result.code;
        diagnostic = result && result.kind === 'error' ? result.text : '';
    }
    function refresh(quiet, silent) {
        if (busy || refreshing || !dialog.open) return;
        reading = readSequence(quiet, silent);
    }
    async function readSequence(quiet, silent) {
        const token = ++refreshID;
        refreshing = true; background = !!silent;
        if (!silent) sequence();
        sync();
        try {
            // Native header probes never launch a CLI, change pending Core plans, or inherit a cancelled job.
            const chat = service();
            const result = await (chat.readContext ? chat.readContext(lang) : chat.refresh(lang));
            if (token !== refreshID) return;
            applyContext(result);
            if (!quiet && result && result.kind === 'error') message(result.text || text('error'), 'error');
        } catch (error) {
            if (token !== refreshID) return;
            applyContext(null);
            if (!quiet) problem();
        } finally {
            if (token === refreshID) { refreshing = background = false; sequence(); sync(); }
        }
    }
    function autoRefresh() {
        if (dialog.open && !document.hidden && service() && service().readContext) refresh(true, true);
    }
    function stopWatching() {
        if (watcher !== null) window.clearInterval(watcher);
        watcher = null;
    }
    if (window.addEventListener) {
        window.addEventListener('focus', autoRefresh);
        window.addEventListener('unload', stopWatching);
    }
    if (document.addEventListener) document.addEventListener('visibilitychange', autoRefresh);
    function toolCard(tool) {
        const button = action($('Results'), '', () => selectTool(tool.name));
        const description = lang === 'ar' && tool.ar || tool.description;
        const stage = lang === 'ar' ? tool.stageLabelAr : tool.stageLabelEn;
        const mode = tool.mode || tool.status;
        make(button, 'bdi', 'ahc-tool-name', tool.name).dir = 'ltr';
        if (description) {
            make(button, 'span', 'ahc-tool-description', description).dir = 'auto';
            button.title = description;
        }
        const meta = make(button, 'span', 'ahc-tool-meta');
        if (mode) {
            const badge = make(meta, 'span', 'ahc-mode', text('modes')[mode] || mode);
            badge.setAttribute('data-mode', mode);
        }
        if (tool.engine) make(meta, 'bdi', 'ahc-engine', tool.engine).dir = 'ltr';
        if (stage) make(button, 'span', 'ahc-stage', stage).dir = 'auto';
    }
    function search(page) {
        const query = $('Query').value.trim(), list = $('Results'), chat = service();
        $('Query').dir = query ? 'auto' : dialog.dir;
        list.setAttribute('aria-label', text('ToolsText'));
        $('Pager').hidden = true;
        list.textContent = '';
        list.scrollTop = 0;
        try {
            const data = chat.list ? chat.list(query, page, lang) : {items:chat.search(query), page:0, pages:1};
            toolPage = data.page;
            const total = data.total == null ? data.items.length : data.total;
            const pageText = (toolPage + 1) + ' / ' + data.pages;
            $('Page').textContent = pageText;
            $('Pager').hidden = data.pages < 2;
            $('Prev').disabled = toolPage <= 0;
            $('Next').disabled = toolPage + 1 >= data.pages;
            $('ResultCount').textContent = text('count') + ': ' + total;
            if (data.pages > 1) make($('ResultCount'), 'span', 'ahc-sr', ' · ' + text('page') + ' ' + pageText);
            if (!data.items.length) list.textContent = text('noTools');
            data.items.forEach(toolCard);
        } catch (_) {
            $('ResultCount').textContent = text('error');
            $('Pager').hidden = true;
            list.textContent = '';
        }
    }
    function changePage(step) {
        search(toolPage + step);
        if ($('Results').children.length) $('Results').children[0].focus();
        else $('Query').focus();
    }
    function clearThread() {
        replyActions.length = 0;
        translatedLabels.clear();
        log.textContent = '';
        $('Studio').hidden = true;
        $('Activity').textContent = '';
        $('Activity').hidden = true;
        $('SessionTitle').hidden = true;
        chatId = undefined;
    }
    function setChat(chat) {
        chatId = chat.id;
        $('SessionTitle').textContent = chat.title || '';
        $('SessionTitle').hidden = !chat.title;
        // Saved messages are a transcript only. Never restore a live ticket or executable actions.
        for (const item of chat.messages || []) {
            if (item.role === 'user') message(item.content, 'user', false, null, true);
            else if (item.role === 'assistant') {
                const row = message(item.content, 'info', false, null, true);
                eventCards(row, item.toolEvents);
            }
        }
        $('Studio').hidden = log.children.length > 0;
        revealLatest();
    }
    function historyButton(parent, title, fn, className) {
        const button = make(parent, 'button', className, title);
        button.type = 'button';
        button.addEventListener('click', () => { if (!historyBusy && drawer === 'Sessions') fn(); });
        return button;
    }
    function historyEditor(item, remove) {
        historyEdit = item ? {item, remove} : null;
        $('SessionEditor').hidden = !item;
        $('HistoryStatus').textContent = '';
        $('SessionList').hidden = !!item;
        $('NewChat').hidden = !!item;
        if (!item) return;
        $('SessionPrompt').textContent = remove ? text('deletePrompt') + ' ' + (item.title || text('unnamed')) : text('rename');
        $('SessionName').hidden = !!remove;
        $('SessionName').value = item.title || '';
        $('SessionApply').textContent = text(remove ? 'remove' : 'save');
        $('SessionApply').setAttribute('data-danger', String(remove));
        $(remove ? 'SessionDismiss' : 'SessionName').focus();
    }
    function historyLock(value) {
        historyBusy = value;
        $('History').setAttribute('aria-busy', String(value));
        $('SessionName').readOnly = value;
        ['SessionApply','SessionDismiss','NewChat','Reset'].forEach(id => { $(id).disabled = value; });
    }
    async function historyJob(kind, item) {
        if (historyBusy || busy || plan) return;
        const version = ++historyVersion, store = service().chats;
        historyLock(true);
        $('HistoryStatus').textContent = text('historyLoading');
        try {
            if (kind === 'new' || kind === 'load') {
                const chat = await (kind === 'new' ? store.create() : store.load(item.id));
                if (version !== historyVersion) return;
                if (!chat || !chat.id || (item && chat.id !== item.id)) throw Error('Invalid conversation');
                reset(true); setChat(chat); refresh(true); input.focus(); return;
            }
            if (kind === 'rename' || kind === 'remove') {
                const title = $('SessionName').value.trim().slice(0,60);
                if (kind === 'rename' && !title) { $('HistoryStatus').textContent = text('rename'); $('SessionName').focus(); return; }
                const saved = await (kind === 'remove' ? store.remove(item.id) : store.rename(item.id,title));
                if (saved === false || saved === null) throw Error('Not saved');
                if (chatId === item.id) {
                    if (kind === 'remove') { clearThread(); $('Studio').hidden = false; forgetConversation(); }
                    else { $('SessionTitle').textContent = title; $('SessionTitle').hidden = false; }
                }
                if (version !== historyVersion) return;
                historyEditor(null);
            }
            const list = $('SessionList');
            list.textContent = '';
            const rows = await store.list();
            if (version !== historyVersion) return;
            const updated = row => Number(row.updatedAt) || Date.parse(row.updatedAt) || 0;
            rows.slice().sort((a,b) => updated(b)-updated(a)).forEach(row => {
                const group = make(list, 'div', 'ahc-session');
                const title = row.title || text('unnamed');
                const open = historyButton(group,title,()=>historyJob('load',row),'ahc-resume');
                open.dir = 'auto';
                open.setAttribute('aria-current',String(chatId === row.id));
                for (const key of ['rename','remove']) {
                    const button = historyButton(group,text(key),()=>historyEditor(row,key === 'remove'),'ahc-session-action');
                    button.setAttribute('aria-label',text(key) + ': ' + title);
                }
            });
            $('HistoryStatus').textContent = rows.length ? '' : text('noHistory');
        } catch (_) {
            if (version === historyVersion) $('HistoryStatus').textContent = text('historyFailed');
        } finally {
            if (version === historyVersion) historyLock(false);
        }
    }
    function showDrawer(next, historyAction = 'list') {
        if (next && studioView) {
            studioView = false;
            dialog.setAttribute('data-view', 'chat');
            if ($('ModeChat')) $('ModeChat').setAttribute('aria-pressed', 'true');
            if ($('ModeStudio')) $('ModeStudio').setAttribute('aria-pressed', 'false');
            if ($('StudioHub')) $('StudioHub').hidden = true;
        }
        if (drawer === 'Sessions' && next !== drawer) {
            ++historyVersion; historyLock(false); historyEditor(null);
        }
        drawer = next;
        dialog.setAttribute('data-drawer', drawer);
        $('Drawer').hidden = !drawer;
        thread.hidden = !!drawer || studioView;
        $('Search').hidden = drawer !== 'Tools';
        $('Media').hidden = drawer !== 'Add';
        $('History').hidden = drawer !== 'Sessions';
        ['Tools','Add','Sessions'].forEach(k => $(k).setAttribute('aria-expanded', String(k === drawer)));
        if (!drawer) return;
        $('DrawerTitle').textContent = text(drawer === 'Tools' ? 'ToolsText' : drawer);
        if (drawer === 'Tools') { search(toolPage); $('Query').focus(); }
        else if (drawer === 'Sessions') {
            $('Back').focus();
            if (historyEdit) {
                const draft = $('SessionName').value;
                historyEditor(historyEdit.item,historyEdit.remove);
                $('SessionName').value = draft;
            } else historyJob(historyAction);
        } else $('Probe').focus();
    }
    function language() {
        dialog.lang = lang;
        dialog.dir = lang === 'ar' ? 'rtl' : 'ltr';
        $('Sessions').hidden = !(service() && service().chats);
        ['Lang','Kicker','Heading','Intro','ToolsText','AIText','PlanLabel','Confirm','Cancel','MediaNote','ModelLabel','AdvancedText','AdvancedHint','NewChat','SessionDismiss']
            .concat(prompts.concat(media).map(k => k + 'Text'), prompts.map(k => k + 'Hint')).forEach(k => { $(k).textContent = text(k); });
        ['ModeChat','ModeStudio','DeptAll','DeptProd','DeptPost','DeptAudio','StudioBackText','StudioAspectLabel','StudioRun','StudioImportText','StudioCaptureText','StudioPickText'].forEach(k => {
            if ($(k)) $(k).textContent = text(k);
        });
        if ($('StudioSearch')) {
            $('StudioSearch').placeholder = text('StudioSearch');
            label('StudioSearch', text('StudioSearch'));
        }
        ['Close','Reset','Refresh','Thread','Back','Add','Stop','Send','Input','Query','Pager','Prev','Next','Sessions','Activity'].forEach(k => label(k, text(k)));
        if (plan && plan.ticket) $('PlanLabel').textContent = text('risk');
        label('Lang', text('language'));
        $('Log').setAttribute('aria-label', text('Thread'));
        $('Input').placeholder = text('Input');
        $('Query').placeholder = text('Query');
        translatedLabels.forEach((key, node) => { node.textContent = text(key); });
        if (busy && progressKey) $('Progress').textContent = text(progressKey);
        setAI(ai); sequence();
        renderStudioGrid();
        if (drawer) showDrawer(drawer);
    }
    function changeLanguage(next, notify) {
        if ((next !== 'en' && next !== 'ar') || next === lang) return;
        lang = next;
        language();
        if (dialog.open) resize();
        // Update locally first: the document might immediately echo the same event.
        if (notify && document.dispatchEvent && window.CustomEvent) {
            document.dispatchEvent(new window.CustomEvent('anyheroes:language', {detail:{lang}}));
        }
    }
    function statusKey(event) {
        return event.ok === false && event.status !== 'Proposed Plan' && event.status !== 'Needs Review'
            ? 'unsupported' : statuses.get(event.status) || 'review';
    }
    function receiptSummary(event) {
        if (event.errorCode) return event.errorCode;
        const result = event.result;
        if (result == null || typeof result !== 'object') return result == null ? event.verification : result;
        // Never dump a raw host response, paths, arguments, or identifiers into the thread.
        for (const key of ['summary','text','message']) if (typeof result[key] === 'string' && result[key]) return result[key];
        for (const key of ['clips','cues']) if (Number.isFinite(result[key])) return result[key] + ' ' + text(key);
        if (Array.isArray(result.steps)) return result.steps.length + ' ' + text('steps');
        return event.verification;
    }
    function eventCards(row, events) {
        if (!Array.isArray(events)) return;
        for (const event of events) {
            if (!event || !event.toolId) continue;
            const card = make(row, 'div', 'ahc-receipt');
            const key = statusKey(event);
            card.setAttribute('data-state', key);
            make(card, 'bdi', 'ahc-receipt-name', event.toolId).dir = 'ltr';
            translatedLabels.set(make(card, 'span', 'ahc-tag', text(key)), key);
            const excerpt = receiptSummary(event);
            if (excerpt != null && typeof excerpt !== 'object') {
                const summary = String(excerpt);
                make(card,'span','ahc-receipt-detail',summary.length > 240 ? summary.slice(0,237) + '…' : summary).dir = 'auto';
            }
        }
    }
    function liveLine(event, receipt) {
        if (!event) return;
        const lane = $('Activity');
        const phase = ['thinking','timeline','model','tool','step_done','done','error'].includes(event.phase) ? event.phase : 'working';
        const state = receipt ? statusKey(event) : phase;
        // The service emits a status phase immediately after the full receipt.
        if (phase === 'step_done' && liveEvents.length && liveEvents[liveEvents.length - 1].toolId === event.toolId) return;
        const label = receipt ? text(state) : event.text || text(phase);
        lane.hidden = false;
        const line = make(lane,'div','ahc-step');
        line.setAttribute('data-state',state);
        if (event.toolId && event.toolId !== label) make(line,'bdi','ahc-receipt-name',event.toolId).dir = 'ltr';
        make(line,'span',receipt ? 'ahc-tag' : '',label).dir = 'auto';
        if (!receipt) {
            progressKey = event.text ? '' : phase;
            $('Progress').textContent = label;
        }
        thread.scrollTop = thread.scrollHeight;
    }
    function response(result, receipts) {
        if (!result) throw new Error(text('error'));
        if (result.context || ['NO_PROJECT','NO_SEQUENCE','CEP_TIMEOUT','CEP_ERROR'].includes(result.code)) {
            ++refreshID; refreshing = false; applyContext(result); sequence();
        }
        if (result.chatId) chatId = result.chatId;
        const failed = result.kind === 'error' || result.status === 'Failed / Unsupported' ||
            (result.errorCode && result.errorCode !== 'CONFIRMATION_REQUIRED');
        const ticket = !failed && result.ticket && result.ticket.id && result.ticket;
        // The local adapter still returns kind/text/spec; agent proposals must have a service ticket.
        const legacyPreview = result.kind && result.text && result.spec;
        const pending = !failed && (ticket || legacyPreview);
        const events = Array.isArray(result.toolEvents) && result.toolEvents.length ? result.toolEvents : receipts;
        const badge = failed ? (result.status === 'Needs Review' ? 'review' : result.status ? 'unsupported' : 'failed')
            : ticket ? 'proposed' : statuses.get(result.status);
        const kind = pending ? 'plan' : failed ? 'error'
            : badge === 'verified' ? 'result' : badge === 'proposed' ? 'plan' : badge ? 'info' : result.kind;
        const row = message(result.reply || result.text || (kind === 'error' ? text('error') : ''), kind, !!pending, badge);
        eventCards(row, events);
        if (result.storageError) translatedLabels.set(make(row,'p','ahc-warning',text('unsaved')), 'unsaved');
        if (kind === 'error') return;
        if (Array.isArray(result.tools)) result.tools.forEach(name => {
            action(row, name, () => selectTool(name)).dir = 'ltr';
        });
        if (result.tab) {
            const destination = action(row, result.tabLabel || text('tab'), () => {
                const studio = window.AnyheroesStudio;
                if (result.modeId && studio && typeof studio.openMode === 'function') {
                    close(); return studio.openMode(result.modeId);
                }
                if (typeof window.switchTab !== 'function') return problem();
                close(); window.switchTab(result.tab);
            });
            destination.dir = 'auto';
            if (!result.tabLabel) translatedLabels.set(destination, 'tab');
        }
        if (pending && pending.id) {
            plan = ticket ? {id:ticket.id, title:ticket.title, detail:ticket.detail, tool:ticket.toolId, ticket:true} : result.spec;
            $('Plan').setAttribute('data-danger',String(!!ticket));
            $('PlanLabel').textContent = text(ticket ? 'risk' : 'PlanLabel');
            $('Action').textContent = plan.title || plan.tool || text('reviewPlan');
            $('Detail').textContent = plan.detail || '';
            $('ToolName').textContent = plan.tool || '';
        }
    }
    // A result from a dialog that has since closed must never revive an approval.
    async function request(title, execute, progress = 'working') {
        if (busy || plan) return;
        const token = ++session, requestLang = lang;
        liveEvents = [];
        const current = () => session === token && busy;
        const callbacks = {
            onProgress(note) { if (current()) { progressKey = ''; $('Progress').textContent = note; } },
            onActivity(event) { if (current()) liveLine(event, false); },
            onEvent(event) {
                if (current() && event && event.toolId) { liveEvents.push(event); liveLine(event,true); }
            }
        };
        $('Activity').textContent = ''; $('Activity').hidden = true;
        showDrawer('');
        if (title) message(title, 'user');
        busy = true;
        progressKey = progress;
        $('Progress').textContent = text(progressKey);
        sync();
        try {
            // Reads and commands use one serial host service; don't race a slow open/refresh.
            if (refreshing) await reading;
            if (session !== token) return;
            const result = await execute(requestLang, callbacks, current);
            if (current()) response(result,liveEvents);
        } catch (error) {
            if (current()) eventCards(message(text('error'),'error'),liveEvents);
        } finally {
            if (session === token) {
                liveEvents = [];
                busy = false; $('Activity').hidden = true; sync(); revealLatest();
                if (plan) $('Cancel').focus();
                else input.focus();
            }
        }
    }
    function sendText(value, useAI) {
        const selected = useAI ? model : undefined;
        const allowAdvanced = useAI && advanced;
        return request(value, async (lang, callbacks, current) => {
            const chat = service();
            if (chat.chats && !chatId) {
                const created = await chat.chats.create();
                if (!current()) return;
                if (!created || !created.id) throw Error('No conversation ID');
                chatId = created.id;
            }
            return chat.ask(value, Object.assign({lang,chatId,ai:useAI,advanced:allowAdvanced,model:selected},callbacks));
        }, useAI ? 'thinking' : 'working');
    }
    function ask() {
        const value = input.value.trim();
        if (!value || busy || plan) return;
        input.value = ''; resize();
        return sendText(value, ai);
    }
    function selectTool(name) { return request(name, lang => service().tool(name, lang)); }
    function runMedia(key) {
        const value = key === 'Motion' ? input.value.trim() : undefined;
        if (value === '') {
            showDrawer(''); message(text('needTitle'), 'reply'); input.focus(); return;
        }
        request(text(key + 'Text'), lang => service().media(key.toLowerCase(), value, lang));
    }
    function cancel() {
        plan = null;
        $('Activity').hidden = true;
        try { service().cancel(); } catch (_) { problem(); }
        sync();
    }
    function reset(clear) {
        const dispatched = busy && !refreshing;
        ++session; ++refreshID; refreshing = background = busy = false;
        const pending = !!plan;
        cancel(); showDrawer(''); setAI(false); forgetConversation();
        if (clear) {
            toolPage = 0;
            clearThread(); $('Studio').hidden = false;
            input.value = $('Query').value = ''; resize();
        } else if (pending || dispatched) eventCards(message(text(pending ? 'cancelled' : 'stopped'), 'reply'),liveEvents);
        liveEvents = [];
    }
    function close() {
        stopWatching(); reset(false); dialog.close(); $('Btn').focus();
    }
    function open(name) {
        if (!dialog.open) {
            studioView = false; activeStudioTool = null; studioDept = 'all';
            dialog.setAttribute('data-view', 'chat');
            if ($('ModeChat')) $('ModeChat').setAttribute('aria-pressed', 'true');
            if ($('ModeStudio')) $('ModeStudio').setAttribute('aria-pressed', 'false');
            if ($('StudioHub')) $('StudioHub').hidden = true;
            if ($('StudioWork')) $('StudioWork').hidden = true;
            if ($('StudioGrid')) $('StudioGrid').hidden = false;
            thread.hidden = false;
            applyContext(null); language(); dialog.showModal(); resize(); input.focus();
            if (!name) refresh(true);
            if (service() && service().readContext && window.setInterval && watcher === null) watcher = window.setInterval(autoRefresh, 5000);
        } else if (name && studioView) {
            setStudioView(false);
        }
        if (name) return selectTool(name);
    }
    function back() {
        const key = drawer;
        showDrawer(''); resize(); $(key).focus();
    }
    $('Btn').addEventListener('click', () => open());
    $('Close').addEventListener('click', close);
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        if (drawer) back(); else close();
    });
    function newChat() {
        if (service() && service().chats && !plan) {
            if (drawer !== 'Sessions') return showDrawer('Sessions','new');
            return historyJob('new');
        }
        reset(true); refresh(true); input.focus();
    }
    $('Reset').addEventListener('click', newChat);
    $('NewChat').addEventListener('click', newChat);
    $('SessionDismiss').addEventListener('click', () => { historyEditor(null); $('NewChat').focus(); });
    $('SessionApply').addEventListener('click', () => {
        if (historyEdit) historyJob(historyEdit.remove ? 'remove' : 'rename',historyEdit.item);
    });
    $('SessionName').addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing && historyEdit && !historyEdit.remove) {
            event.preventDefault(); historyJob('rename',historyEdit.item);
        }
    });
    $('Advanced').addEventListener('click', () => {
        if (!ai || busy || plan) return;
        advanced = !advanced;
        $('Advanced').setAttribute('aria-pressed',String(advanced));
        try { window.localStorage.setItem(advancedKey,String(advanced)); } catch (_) { /* Session only. */ }
    });
    $('Refresh').addEventListener('click', () => refresh(false));
    $('Lang').addEventListener('click', () => changeLanguage(lang === 'ar' ? 'en' : 'ar', true));
    if (document.addEventListener) document.addEventListener('anyheroes:language', event => {
        changeLanguage(event.detail && event.detail.lang, false);
    });
    $('AI').addEventListener('click', () => {
        if (ai) forgetConversation();
        setAI(!ai); input.focus();
    });
    $('Model').addEventListener('change', () => {
        if (!ai || $('Model').value === model) return;
        forgetConversation();
        model = $('Model').value;
        showModelIcon();
        try { window.localStorage.setItem(modelKey, model); } catch (_) { /* Session only. */ }
    });
    $('Send').addEventListener('click', ask);
    $('Stop').addEventListener('click', () => {
        if (!busy && !refreshing) return;
        const dispatched = busy && !refreshing;
        ++session; ++refreshID;
        refreshing = background = busy = false;
        cancel(); sequence();
        if (dispatched) eventCards(message(text('stopped'), 'reply'),liveEvents);
        liveEvents = [];
        input.focus();
    });
    $('Back').addEventListener('click', back);
    $('Prev').addEventListener('click', () => changePage(-1));
    $('Next').addEventListener('click', () => changePage(1));
    $('Query').addEventListener('input', () => search(0));
    $('Query').addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing && $('Results').children.length) {
            event.preventDefault(); $('Results').children[0].click();
        }
    });
    input.addEventListener('input', resize);
    input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault(); ask();
        }
    });
    $('Confirm').addEventListener('click', () => {
        if (!plan || busy || refreshing) return;
        const id = plan.id;
        plan = null;
        request('', () => service().confirm(id));
    });
    $('Cancel').addEventListener('click', () => {
        cancel(); message(text('cancelled'), 'reply'); input.focus();
    });
    ['Add','Tools','Sessions'].forEach(k => $(k).addEventListener('click', () => showDrawer(drawer === k ? '' : k)));
    if ($('ModeChat')) $('ModeChat').addEventListener('click', () => setStudioView(false));
    if ($('ModeStudio')) $('ModeStudio').addEventListener('click', () => setStudioView(true));
    [['all','DeptAll'],['production','DeptProd'],['post','DeptPost'],['audio','DeptAudio']].forEach(([dept, key]) => {
        if ($(key)) $(key).addEventListener('click', () => {
            studioDept = dept;
            activeStudioTool = null;
            if ($('StudioWork')) $('StudioWork').hidden = true;
            if ($('StudioGrid')) $('StudioGrid').hidden = false;
            renderStudioGrid();
        });
    });
    if ($('StudioBack')) $('StudioBack').addEventListener('click', () => openStudioWorkspace(null));
    if ($('StudioRun')) $('StudioRun').addEventListener('click', runStudioActiveTool);
    if ($('StudioSearch')) $('StudioSearch').addEventListener('input', renderStudioGrid);
    media.forEach(k => $(k).addEventListener('click', () => runMedia(k)));
    prompts.forEach(k => $(k).addEventListener('click', () => {
        const prompt = text(k + 'Command');
        sendText(prompt,false);
    }));
    window.AnyheroesChatPro = {open, openStudio: () => { open(); setStudioView(true); }};
})();
