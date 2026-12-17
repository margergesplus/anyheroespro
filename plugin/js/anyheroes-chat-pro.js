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
            privacy: 'قد يتلقّى المزوّد رسالتك ومقتطفات من آخر محادثات الذكاء الاصطناعي وإحصاءات السيكونس دون معرّفات. قد تُطبّق رسوم. لا تعديل دون تأكيدك.',
            Prev: 'الصفحة السابقة', Next: 'الصفحة التالية', Pager: 'صفحات الأدوات', count: 'عدد الأدوات', page: 'الصفحة',
            user: 'أنت', info: 'معلومة', result: 'نتيجة', plan: 'اقتراح', reviewPlan: 'للمراجعة',
            modes: { read:'قراءة فقط', review:'يتطلّب تأكيدًا', guide:'إرشادات', local:'محلي', requires:'متطلبات إضافية', blocked:'غير متاح' },
            PlanLabel: 'أنت صاحب القرار. راجع التعديل أولًا.', Cancel: 'إلغاء', Confirm: 'تأكيد التنفيذ',
            Stop: 'إيقاف الانتظار', stopped: 'توقفت المتابعة. تحقّق من أي أمر أُرسل قبل إعادة المحاولة.',
            cancelled: 'تم إلغاء الطلب.', working: 'جارٍ العمل…', loading: 'جارٍ قراءة السيكونس…',
            unavailable: 'تعذّرت قراءة Premiere', NO_SEQUENCE: 'لا يوجد سيكونس نشط', NO_PROJECT: 'لا يوجد مشروع مفتوح',
            CEP_TIMEOUT: 'Premiere لا يردّ', stale: 'تغيّر الهدف أو تعذّرت قراءته. اطلب معاينة جديدة.', error: 'تعذّر إكمال الطلب. حاول مرة أخرى.',
            clips: 'مقاطع', tab: 'افتح اللوحة', failed: 'تعذّر التنفيذ'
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
            privacy: 'Your provider may receive this message, limited recent AI text and anonymized sequence counts. They may charge. No edits without confirmation.',
            Prev: 'Previous page', Next: 'Next page', Pager: 'Tool pages', count: 'Tools', page: 'Page',
            user: 'You', info: 'Info', result: 'Result', plan: 'Suggestion', reviewPlan: 'For review',
            modes: { read:'Read only', review:'Confirmation required', guide:'Guide', local:'Local', requires:'Requirements', blocked:'Unavailable' },
            PlanLabel: 'Your call. Review the change first.', Cancel: 'Cancel', Confirm: 'Confirm and apply',
            Stop: 'Stop waiting', stopped: 'Stopped waiting. Check any dispatched operation before retrying.',
            cancelled: 'Request cancelled.', working: 'Working…', loading: 'Reading sequence…',
            unavailable: 'Premiere unavailable', NO_SEQUENCE: 'No active sequence', NO_PROJECT: 'No project open',
            CEP_TIMEOUT: 'Premiere not responding', stale: 'Target changed or could not be verified. Request a new preview.', error: 'Could not complete your request. Try again.',
            clips: 'clips', tab: 'Open panel', failed: 'Request failed'
        }
    };
    let lang = /^en(?:-|$)/i.test(document.documentElement && document.documentElement.lang) ? 'en' : 'ar';
    let ai = false, busy = false, plan = null, drawer = '', context = null;
    let progressKey = '';
    let session = 0, refreshID = 0, refreshing = false, reading = null;
    let toolPage = 0, model = '';
    const modelKey = 'anyheroes.chat.model';
    const replyActions = [];
    const translatedLabels = new Map();
    let actionsLocked = false;
    let background = false, watcher = null, status = '', diagnostic = '';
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
    function message(value, kind, needsReview) {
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
            const key = needsReview ? 'reviewPlan' : outcome === 'error' ? 'failed' : outcome;
            translatedLabels.set(make(header, 'span', 'ahc-outcome', text(key)), key);
        }
        // Isolate each paragraph's direction. Messages and tool output are text, not markup.
        if (value) String(value).split(/\r?\n/).forEach(line => {
            make(row, 'p', 'ahc-line', line).dir = 'auto';
        });
        revealLatest();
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
        $('Privacy').hidden = $('ModelRow').hidden = !ai;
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
        const loading = refreshing && !background;
        $('Progress').hidden = !busy && !loading;
        if (loading && !busy) $('Progress').textContent = text('loading');
        $('Cancel').disabled = !plan || busy;
        $('Confirm').disabled = !plan || busy || refreshing;
        $('Stop').hidden = !busy && !loading;
        $('Send').disabled = locked || !input.value.trim();
        $('Reset').disabled = busy;
        $('Refresh').disabled = refreshing || locked;
        ['Tools', 'Add', 'AI', 'Model'].concat(prompts).forEach(k => { $(k).disabled = locked; });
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
    function showDrawer(next) {
        drawer = next;
        dialog.setAttribute('data-drawer', drawer);
        $('Drawer').hidden = !drawer;
        thread.hidden = !!drawer;
        $('Search').hidden = drawer !== 'Tools';
        $('Media').hidden = drawer !== 'Add';
        ['Tools','Add'].forEach(k => $(k).setAttribute('aria-expanded', String(k === drawer)));
        if (!drawer) return;
        $('DrawerTitle').textContent = text(drawer === 'Tools' ? 'ToolsText' : 'Add');
        if (drawer === 'Tools') { search(toolPage); $('Query').focus(); }
        else $('Probe').focus();
    }
    function language() {
        dialog.lang = lang;
        dialog.dir = lang === 'ar' ? 'rtl' : 'ltr';
        ['Lang','Kicker','Heading','Intro','ToolsText','AIText','PlanLabel','Confirm','Cancel','MediaNote','ModelLabel']
            .concat(prompts.concat(media).map(k => k + 'Text'), prompts.map(k => k + 'Hint')).forEach(k => { $(k).textContent = text(k); });
        ['Close','Reset','Refresh','Thread','Back','Add','Stop','Send','Input','Query','Pager','Prev','Next'].forEach(k => label(k, text(k)));
        label('Lang', text('language'));
        $('Log').setAttribute('aria-label', text('Thread'));
        $('Input').placeholder = text('Input');
        $('Query').placeholder = text('Query');
        translatedLabels.forEach((key, node) => { node.textContent = text(key); });
        if (busy && progressKey) $('Progress').textContent = text(progressKey);
        setAI(ai); sequence();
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
    function response(result) {
        if (!result) throw new Error(text('error'));
        if (result.context || ['NO_PROJECT','NO_SEQUENCE','CEP_TIMEOUT','CEP_ERROR'].includes(result.code)) {
            ++refreshID; refreshing = false; applyContext(result); sequence();
        }
        if (result.kind === 'error') return message(result.text || text('error'), 'error');
        const row = message(result.text, result.spec ? 'plan' : result.kind, !!result.spec);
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
        if (result.spec && result.spec.id) {
            plan = result.spec;
            $('Action').textContent = plan.title || plan.tool || '';
            $('Detail').textContent = plan.detail || '';
            $('ToolName').textContent = plan.tool || '';
        }
    }
    // A result from a dialog that has since closed must never revive an approval.
    async function request(title, execute, progress = 'working') {
        if (busy || plan) return;
        const token = session, requestLang = lang;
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
            const result = await execute(requestLang, note => {
                if (session === token && busy) {
                    progressKey = '';
                    $('Progress').textContent = note;
                }
            });
            if (session === token) response(result);
        } catch (error) {
            if (session === token) problem();
        } finally {
            if (session === token) {
                busy = false; sync(); revealLatest();
                if (plan) $('Cancel').focus();
                else input.focus();
            }
        }
    }
    function ask() {
        const value = input.value.trim();
        if (!value || busy || plan) return;
        input.value = ''; resize();
        const selected = ai ? model : undefined;
        return request(value, (lang, onProgress) => service().ask(value, {lang, ai, model:selected, onProgress}), ai ? 'thinking' : 'working');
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
            replyActions.length = 0;
            translatedLabels.clear();
            log.textContent = ''; $('Studio').hidden = false;
            input.value = $('Query').value = ''; resize();
        } else if (pending || dispatched) message(text(pending ? 'cancelled' : 'stopped'), 'reply');
    }
    function close() {
        stopWatching(); reset(false); dialog.close(); $('Btn').focus();
    }
    function open(name) {
        if (!dialog.open) {
            applyContext(null); language(); dialog.showModal(); resize(); input.focus();
            if (!name) refresh(true);
            if (service() && service().readContext && window.setInterval && watcher === null) watcher = window.setInterval(autoRefresh, 5000);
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
    $('Reset').addEventListener('click', () => { reset(true); refresh(true); input.focus(); });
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
        if (dispatched) message(text('stopped'), 'reply');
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
    ['Add','Tools'].forEach(k => $(k).addEventListener('click', () => showDrawer(drawer === k ? '' : k)));
    media.forEach(k => $(k).addEventListener('click', () => runMedia(k)));
    prompts.forEach(k => $(k).addEventListener('click', () => {
        const prompt = text(k + 'Command');
        request(prompt, (lang, onProgress) => service().ask(prompt, {lang, ai:false, onProgress}));
    }));
    window.AnyheroesChatPro = {open};
})();
