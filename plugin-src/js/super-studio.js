// Super is a view over the host's radios, not a second workflow controller.
(function () {
    'use strict';
    // Stable sprite indexes: Director's Cut is injected later by the host, not always present.
    function mode(slot, title, hint, description, icon, name) {
        return {slot:slot, title:title, hint:hint, description:description, icon:icon, name:name};
    }
    var modes = {
        autonomous_ai: mode(1,"النسخة الأولى","مونتاج تلقائي","ينقّي الحوار ويختار افتتاحية من المادة الخام، ثم يجمع المشاهد في نسخة جاهزة للمراجعة.","M27 4 9 27h13l-2 17 19-25H26z","First Cut"),
        interactive_review: mode(2,"غرفة المراجعة","راجع الحذف","اختر الافتتاحية بنفسك وراجع كل حذف مقترح قبل اعتماد المونتاج.","M17 9H9v34h30V9h-8M17 5h14v8H17zM15 27l7 7 12-15","Review Room"),
        anyheroespro_magic: mode(3,"خلاصة القصة","أهم الجمل","ينتقي الجمل التي تخدم الفكرة الرئيسية ويستبعد التكرار والاستطراد.","M23 4Q23 23 4 23q19 0 19 20 0-20 20-20Q23 23 23 4ZM37 4v10M32 9h10","Story Select"),
        clean_chronological: mode(4,"تنقية الحوار","قصّ السكتات","يختصر السكتات والتأتأة ويحافظ على ترتيب الكلام والمشاهد كما سُجّلت.","M8 6l27 26M40 6 13 32M17 36a6 6 0 1 1-12 0 6 6 0 0 1 12 0M43 36a6 6 0 1 1-12 0 6 6 0 0 1 12 0","Clean Cut"),
        smart_multi_clip: mode(5,"توليف اللقطات","دمج المقاطع","يراجع التسجيلات المتفرقة ويرتّب اللقطات حسب المعنى لتكوين قصة واحدة.","M5 15h29v25H5zM10 10h29v25M15 5h29v25M17 22l9 5-9 5z","Multi-Cut"),
        guest_only_story: mode(6,"صوت الضيف","إجابات فقط","يستبعد أسئلة المحاور ويربط إجابات الضيف مع الحفاظ على سياقها.","M17 12a7 7 0 0 1 14 0v10a7 7 0 0 1-14 0zM10 21a14 14 0 0 0 28 0M24 35v8M16 43h16","Guest Focus"),
        event_multi_speaker: mode(7,"أصوات الحدث","جمع الشهادات","يجمع شهادات المشاركين حسب محاور الحدث ويقلّل تكرار الفكرة بين المتحدثين.","M5 7h27v19H15l-8 6v-6H5zM35 15h8v19h-3v7l-9-7H18v-4M12 15h13","Event Voices"),
        director_cut_v8: mode(8,"السرد الوثائقي","بناء الفصول","يرتّب الشهادات في فصول وينتقل بين المتحدثين من دون قطع تسلسل الفكرة.","M5 18h38v24H5zM5 18 3 10 40 3l2 8zM12 9l6 6M26 6l6 6M5 26h38M12 34h15","Documentary"),
        conference_voiceprint_chef: mode(9,"منصّة المؤتمر","تمييز الأصوات","يميّز صوت كل متحدث ويجمع مداخلاته في فصول مع الحفاظ على ترتيب المنصّة.","M5 21v6M11 14v20M18 6v36M25 16v16M32 10v28M39 18v12M44 21v6","Conference"),
        any_heroes_super_pro: mode(10,"الإخراج المتكامل","نصّ ومؤثرات","يجمع الحوار واللقطات المساندة والكابشن والمؤثرات في نسخة واحدة للمراجعة.","M5 13l10 8 9-15 9 15 10-8-6 21H11zM12 41h24","Signature Cut")
    };
    var englishModes = {
        autonomous_ai: ['Auto edit', 'Clean up dialogue, pick an opening and assemble the footage into a first cut for review.'],
        interactive_review: ['Check cuts', 'Choose the opening and review each suggested cut before committing the edit.'],
        anyheroespro_magic: ['Key lines', 'Keep the lines that carry the story and remove tangents and repetition.'],
        clean_chronological: ['Trim pauses', 'Shorten pauses and stumbles without changing the order of speech or footage.'],
        smart_multi_clip: ['Join clips', 'Arrange clips from separate recordings by meaning to tell one story.'],
        guest_only_story: ['Answers only', 'Remove the interview questions while keeping each answer in context.'],
        event_multi_speaker: ['Group quotes', 'Group speakers by topic and trim repeated points across the event.'],
        director_cut_v8: ['Chapters', 'Build chapters from interviews and move between speakers without breaking the narrative.'],
        conference_voiceprint_chef: ['Voice ID', 'Identify speakers by voice and group their contributions in presentation order.'],
        any_heroes_super_pro: ['Full edit', 'Combine dialogue, B-roll, captions and effects into one cut for review.']
    };
    var english = document.documentElement && document.documentElement.lang === 'en';
    var translations = [];
    function localize(update) {
        translations.push(update);
        update(english);
    }
    function textPair(node, ar, en) {
        localize(function (isEn) { node.textContent = isEn ? en : ar; });
    }
    function make(tag, cls, text) {
        var el = document.createElement(tag);
        el.className = cls;
        if (text) el.textContent = text;
        return el;
    }
    // Fixed illustration data only. No host text or user input is parsed as HTML.
    function scene(path) {
        return '<svg viewBox="0 0 48 48" focusable="false" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">'+
            '<path d="'+path+'"/></svg>';
    }
    function disclosure(title, cls, en) {
        var details = make('details', cls);
        var summary = make('summary', 'ahs-summary');
        var heading = make('span', 'ahs-heading');
        textPair(heading, title, en);
        summary.appendChild(heading);
        details.appendChild(summary);
        return details;
    }
    function get(key) { return document.getElementById('superAnyheroespro' + key); }

    function organizeActions(body) {
        var buttons = ['Master1ClickBtn', 'AnalyzeBtn', 'ExecuteCutBtn', 'RestoreTimelineBtn'].map(get);
        if (!buttons.every(function (b) { return b && b.parentElement.parentElement === body; })) return;
        var actions = make('div', 'ahs-actions');
        actions.setAttribute('role', 'group');
        localize(function (en) { actions.setAttribute('aria-label', en ? 'Edit actions' : 'تنفيذ المونتاج'); });
        body.insertBefore(actions, buttons[1].parentElement);
        buttons.forEach(function (button) { actions.appendChild(button.parentElement); });

        // The host rewrites the two idle labels on every workflow change. Leave other
        // messages and the last span (which the host updates directly) intact.
        function shorten(button, caption, enCaption, enTip, idle) {
            var nativeTip = '';
            function update() {
                var node = button === buttons[0] ? button.lastElementChild : button;
                if (!node || node.children.length) return;
                var original = node.textContent.trim();
                if (original !== caption && original !== enCaption) {
                    // The shell can translate an idle caption before this view mounts.
                    var dictionary = window.AnyheroesLabels && window.AnyheroesLabels.super;
                    var row = dictionary && dictionary.find(function (entry) {
                        return idle.test(entry[0]) && (entry[1] === original || entry[2] === original);
                    });
                    if (!row && !idle.test(original)) return;
                    nativeTip = row ? row[1] : original;
                }
                var target = english ? enCaption : caption;
                button.title = english ? enTip : nativeTip || caption;
                if (original !== target) node.textContent = target;
            }
            localize(update);
            if (window.MutationObserver) {
                new window.MutationObserver(update).observe(button, {subtree:true, childList:true, characterData:true});
            }
        }
        shorten(buttons[0], 'بدء المونتاج بنقرة واحدة', 'Start one-click edit', 'Run the full edit with your selected workflow and settings.', /1-CLICK:/i);
        shorten(buttons[1], '١. تحليل السرد', '1. Analyze', 'Analyze the footage and prepare an edit plan.', /^[^\d]*1\.\s/);
        shorten(buttons[2], '٢. تنفيذ القصّ', '2. Apply cuts', 'Apply the edit plan to the Premiere timeline.', /^[^\d]*2\.\s/);
        shorten(buttons[3], 'استعادة التايم لاين الأصلي', 'Restore original timeline', 'Restore the original clips and remove generated captions and effects.', /استعادة كليبات/);
    }

    function organize(pane, section) {
        var body = section.parentElement;
        // Only wrap the original setting blocks. Leave actions, progress, cache and review bars live.
        function fold(title, en, keys) {
            var parts = keys.map(function (key) {
                var el = get(key);
                while (el && el.parentElement !== body) el = el.parentElement;
                return el;
            });
            if (!parts[0] || parts.indexOf(section) !== -1) return;
            var details = disclosure(title, 'ahs-settings', en);
            body.insertBefore(details, parts[0]);
            parts.forEach(function (el) { if (el && el.parentElement === body) details.appendChild(el); });
            return details;
        }
        var title = pane.querySelector('h3');
        if (title) {
            title.textContent = '';
            var heading = make('span', 'ahs-heading');
            textPair(heading, 'استوديو المونتاج', 'Editing studio');
            title.appendChild(heading);
            var signature = make('span','ahs-brand','SUPER');
            signature.dir = 'ltr';
            title.appendChild(signature);
        }
        var engine = get('EngineSelectorCard');
        var intro = engine && engine.nextElementSibling;
        var model = get('ActiveModelBadge');
        var processing = fold('محرك المعالجة', 'Processing engine', ['EngineSelectorCard']);
        if (processing) {
            body.insertBefore(processing, section.nextElementSibling);
            if (model) processing.firstElementChild.appendChild(model);
            if (intro && intro.classList.contains('info-box')) processing.appendChild(intro);
        }
        function keepNoticesVisible(disclosure, notices) {
            if (!disclosure) return;
            var ref = disclosure.nextElementSibling;
            notices.forEach(function (el) {
                if (el && el.closest('details') === disclosure) body.insertBefore(el, ref);
            });
        }
        var timing = fold('المدة والافتتاحية', 'Duration & opening', ['TargetDurationContainer', 'HookStrategyBadge']);
        keepNoticesVisible(timing, [get('StoryIntegrityBanner')]);
        fold('الإخراج والقص والمؤثرات', 'Editing & effects', ['MasterMode', 'KeepAllScenesCheck', 'Elite4000Suite']);
        var audio = fold('الصوت والتفريغ والكابشن', 'Audio, transcript & captions', ['CleanEnhanceVoiceCheck', 'DualEngineMode', 'CapModeOriginal']);
        keepNoticesVisible(audio, [document.getElementById('anyheroesproCleanVoiceTelemetrySb'),
            document.getElementById('anyheroesproPreDeliveryAuditPanelSb'), get('ReviewCaptionsBar')]);

        organizeActions(body);
        [['ClipCountBadge', 'مخطط اللقطات', 'Storyboard'], ['CopyBlueprintBtn', 'خطة الإنتاج والإخراج', 'Production plan'],
            ['GenerateMarketingBtn', 'محتوى النشر والتسويق', 'Publishing & marketing']].forEach(function (entry) {
            var anchor = get(entry[0]);
            var card = anchor && anchor.closest('section');
            var heading = card && card.querySelector('h3');
            if (heading && card !== body.parentElement && !heading.children.length) {
                heading.classList.add('ahs-heading');
                textPair(heading, entry[1], entry[2]);
            }
        });
        // Keep the native, mode-dependent display logic on the OUTER panels.
        [['ConferenceChefPanel', 'إعدادات المؤتمر والبصمة الصوتية', 'Conference & voice matching'],
            ['Option7EventPanel', 'إعدادات الفعالية والمتحدثين', 'Event & speaker settings'],
            ['SpeakerAndBriefPanel', 'إعدادات الضيف وملخّص القصة', 'Guest & story brief']].forEach(function (entry) {
            var panel = get(entry[0]);
            if (!panel || panel.parentElement !== section) return;
            var details = disclosure(entry[1], 'ahs-settings', entry[2]);
            while (panel.firstElementChild) details.appendChild(panel.firstElementChild);
            panel.appendChild(details);
            panel.classList.add('ahs-conditional');
        });
    }
    function mount() {
        var pane = document.getElementById('tabSuperAnyheroespro');
        var first = get('ModeCardAuto');
        var badge = get('WorkflowBadge');
        if (!pane || !first || !badge || pane.classList.contains('ahs-studio')) return;
        var grid = first.parentElement;
        var section = grid.parentElement;
        if (badge.parentElement.parentElement !== section) return;
        var info = make('div', 'ahs-current');
        info.setAttribute('aria-live', 'polite');
        section.insertBefore(info, grid.nextElementSibling);
        var entries = [];
        localize(function (en) {
            grid.dir = pane.dir = en ? 'ltr' : 'rtl';
            grid.setAttribute('aria-label', en ? 'Editing workflow' : 'أسلوب المونتاج');
        });
        function refresh() {
            entries.forEach(function (item) {
                item.info.hidden = !item.radio.checked;
                if (item.info.hidden && item.details.open) item.details.open = false;
            });
        }
        function enhance(radio) {
            var data = modes[radio.value];
            var label = radio.closest('label');
            if (!Object.prototype.hasOwnProperty.call(modes, radio.value) || !label || label.parentElement !== grid || label.getAttribute('data-ah-mode')) return;
            var number = data.slot < 10 ? '0' + data.slot : '10';
            var block = make('div', 'ahs-info');
            block.id = 'ahs-info-' + data.slot;
            block.setAttribute('data-ah-info', radio.value);
            var headline = make('div', 'ahs-headline');
            var marker = make('span', 'ahs-marker', number);
            marker.dir = 'ltr';
            marker.setAttribute('aria-hidden', 'true');
            headline.appendChild(marker);
            var selected = make('strong', 'ahs-selected');
            headline.appendChild(selected);
            var name = make('span', 'ahs-name');
            name.dir = 'ltr';
            headline.appendChild(name);
            block.appendChild(headline);
            var description = make('p', 'ahs-description');
            block.appendChild(description);
            var details = disclosure('تفاصيل المونتاج', 'ahs-full', 'Workflow details');
            // Preserve the very same input, label, description nodes, IDs and attached handlers.
            label.insertBefore(radio, label.firstElementChild);
            while (radio.nextElementSibling) details.appendChild(radio.nextElementSibling);
            block.appendChild(details);
            info.appendChild(block);
            var face = make('span', 'ahs-face');
            var index = make('span', 'ahs-no', number);
            index.dir = 'ltr';
            index.setAttribute('aria-hidden', 'true');
            face.appendChild(index);
            var art = make('span', 'ahs-art');
            art.setAttribute('aria-hidden', 'true');
            art.setAttribute('data-instrument', String(data.slot));
            art.innerHTML = scene(data.icon);
            art.style.backgroundPosition = ((data.slot - 1) % 5 * 25) + '% ' + (data.slot > 5 ? '100%' : '0%');
            var lens = make('span', 'ahs-lens');
            lens.appendChild(art);
            face.appendChild(lens);
            var title = make('span', 'ahs-title');
            face.appendChild(title);
            var hint = make('span', 'ahs-hint');
            hint.id = 'ahs-hint-' + data.slot;
            face.appendChild(hint);
            label.appendChild(face);
            label.setAttribute('data-ah-mode', radio.value);
            var copy = englishModes[radio.value];
            localize(function (en) {
                title.textContent = selected.textContent = en ? data.name : data.title;
                hint.textContent = en ? copy[0] : data.hint;
                description.textContent = en ? copy[1] : data.description;
                name.textContent = en ? copy[0] : data.name;
                label.title = title.textContent + ' · ' + hint.textContent;
                radio.setAttribute('aria-label', data.slot + '. ' + title.textContent);
            });
            radio.setAttribute('aria-describedby', hint.id);
            radio.setAttribute('aria-controls', block.id);
            entries.push({radio: radio, info: block, details: details});
            radio.addEventListener('input', refresh);
            radio.addEventListener('change', refresh);
        }
        function scan() {
            Array.prototype.forEach.call(grid.querySelectorAll('input[name="superAnyheroesproWorkflowMode"]'), enhance);
            var panel = get('Option8Panel');
            var current = entries.filter(function (item) { return item.radio.value === 'director_cut_v8'; })[0];
            if (panel && panel.parentElement === grid && current) current.details.appendChild(panel);
            refresh();
        }
        scan();
        if (!entries.length) return;
        grid.classList.add('ahs-grid');
        grid.setAttribute('role','radiogroup');
        document.addEventListener('anyheroes:language', function (event) {
            var lang = event.detail && event.detail.lang;
            if ((lang !== 'ar' && lang !== 'en') || english === (lang === 'en')) return;
            english = lang === 'en';
            translations.forEach(function (update) { update(english); });
        });
        badge.parentElement.hidden = true;
        badge.parentElement.classList.add('ahs-legacy-title');
        section.classList.add('ahs-selector');
        pane.classList.add('ahs-studio');
        organize(pane, section);
        var hud = get('3dProgressContainer'), stop = get('CancelWrap'), stage = get('3dStageTitle');
        var standalone = [document.getElementById('runStandaloneCleanEnhanceVoiceSbBtn'), get('GenerateMarketingBtn'), get('TestProviderBtn')];
        function busy() {
            var running = hud && stop && hud.style.display === 'block' && stop.style.display === 'block';
            // Analyze-only may leave the HUD expanded while awaiting a separate Apply.
            var reviewed = stage && /تم إتمام الخطوة 5|step 5 (?:completed|complete)/i.test(window.AnyheroesSourceText ? window.AnyheroesSourceText(stage) : stage.textContent);
            return !!(running && !reviewed && !window._anyheroesproAbortRequested) ||
                standalone.some(function (button) { return button && button.disabled; });
        }
        // Only block competing user activations. Host callbacks trigger their own clicks
        // (including Analyze → Apply) and must retain control over disabled state.
        pane.addEventListener('click', function (event) {
            if (!event.isTrusted || !busy()) return;
            var button = event.target.closest('button');
            if (!button || button === get('CancelBtn') || button.classList.contains('ah-motion')) return;
            if (button.id && !/^(?:runStandaloneCleanEnhanceVoiceSbBtn|superAnyheroespro(?:Master1Click|Analyze|ExecuteCut|RestoreTimeline|GenerateMarketing|TestProvider|ApplyCaptionsToTimeline|AutoFillBrief)Btn)$/.test(button.id)) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
        // Explicit navigation only: use the original radio's click/change path, never a run button.
        window.AnyheroesStudio = {
            openMode: function (id) {
                if (busy() || typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(modes, id) || typeof window.switchTab !== 'function') return false;
                var item = entries.find(function (entry) { return entry.radio.value === id; });
                var label = item && item.radio.closest('label');
                if (!label || label.parentElement !== grid || item.radio.disabled) return false;
                try { window.switchTab(pane.id); } catch (_) { return false; }
                if (pane.classList.contains('hidden') || item.radio.disabled) return false;
                if (!item.radio.checked) item.radio.click();
                if (!item.radio.checked) return false;
                refresh();
                if (item.radio.focus) item.radio.focus();
                return true;
            }
        };
        if (window.MutationObserver) {
            new window.MutationObserver(scan).observe(grid, {childList:true});
            // Native workflow refreshes update the badge even when no change event was sent.
            new window.MutationObserver(refresh).observe(badge, {subtree:true, childList:true, characterData:true});
            new window.MutationObserver(refresh).observe(pane, {attributes:true, attributeFilter:['class']});
        }
        if (window.Image) {
            var sheet = new window.Image();
            sheet.onload = function () {
                if (sheet.naturalWidth * 2 === sheet.naturalHeight * 5) grid.classList.add('ahs-illustrated');
            };
            sheet.src = 'assets/anyheroespro-modes.png';
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
    else mount();
}());
