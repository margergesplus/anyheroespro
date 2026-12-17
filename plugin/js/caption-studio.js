// Enhance the native caption editor in place. No CEP calls, duplicate inputs or settings writes.
(function () {
    'use strict';
    function mount() {
        var get = function (id) { return document.getElementById(id); };
        var pane = get('tabAddCaptions');
        var controls = get('captions-graphics-controls');
        if (!pane || pane.classList.contains('ah-cs') || !controls) return;

        var review = get('captions-graphics-review-transcript-container-wrapper');
        var transcript = get('captions-graphics-review-transcript-text');
        var presets = get('container-caption-graphics-presets');
        var stage = get('captions-canvas-container');
        var delivery = get('captions-type-container');
        var display = get('select-captions-display-mode');
        if (!review || !transcript || !stage || !delivery || !presets || !display) return;

        // Only partition direct children of known boundaries. Keep ancestor chains and
        // sibling order intact for native label, color picker, toggle and menu handlers.
        function childOf(parent, node) {
            while (node && node.parentElement !== parent) node = node.parentElement;
            return node;
        }
        var settings = childOf(controls, display);
        var library = childOf(controls, presets);
        if (!settings || !library || settings === library || review.parentElement !== controls ||
            delivery.parentElement !== settings) return;
        var motion = ['animation','wiggle','tilt','timing'].map(function (key) {
            return childOf(settings, get('checkbox-captions-graphics-' + key));
        });
        var languageFilter = childOf(settings, get('checkbox-captions-graphics-profanity'));
        var output = false;
        Array.prototype.forEach.call(settings.children, function (block) {
            if (block === delivery) output = true;
            if (block.tagName === 'HR') return;
            var name = output ? 'delivery' : motion.indexOf(block) >= 0 ? 'motion' :
                block === languageFilter ? 'review' : 'type';
            block.setAttribute('data-cs-part', name);
        });
        review.setAttribute('data-cs-part','review');
        library.setAttribute('data-cs-part','presets');
        settings.classList.add('cs-settings');
        var routes = [
            ['review', 'المراجعة', 'Review', 'M4 5h16v14H4z M7 9h10M7 13h6'],
            ['presets', 'القوالب', 'Presets', 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
            ['type', 'التنسيق', 'Type', 'M4 8V5h16v3M12 5v14M8 19h8'],
            ['motion', 'الحركة', 'Motion', 'M2 9h4M2 15h4M9 4l12 8-12 8z'],
            ['delivery', 'التصدير', 'Export', 'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6']
        ];
        // Restrict localization to the chrome we create. Do not scan editable captions,
        // preset names, font selectors or any renderer inputs for translated strings.
        var translations = [];
        function make(tag, cls, ar, en) {
            var node = document.createElement(tag);
            node.className = cls;
            if (ar) translations.push({node:node, ar:ar, en:en});
            return node;
        }
        // Only local, fixed SVG paths pass here. Caption text and names stay in native nodes.
        function icon(path) {
            return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' + path + '"/></svg>';
        }
        var nav = make('nav','cs-nav');
        translations.push({node:nav, aria:true, ar:'لوحات التحكم بالكابشن', en:'Caption inspectors'});
        function select(key) {
            controls.setAttribute('data-cs-view',key);
            Array.prototype.forEach.call(nav.children, function (button) {
                button.setAttribute('aria-pressed',button.getAttribute('data-cs-route') === key);
            });
        }
        routes.forEach(function (route) {
            var button = make('button','cs-route');
            button.type = 'button';
            button.setAttribute('data-cs-route',route[0]);
            button.innerHTML = icon(route[3]);
            button.appendChild(make('span','',route[1],route[2]));
            button.addEventListener('click', function () { select(route[0]); });
            nav.appendChild(button);
        });
        controls.insertBefore(nav,controls.firstElementChild);
        select('presets');

        function label(id, ar, en) {
            var el = get(id);
            if (el && !el.getAttribute('aria-label')) translations.push({node:el, aria:true, ar:ar, en:en});
        }
        label('button-captions-preview-transcript-play','تشغيل المعاينة','Play preview');
        label('button-captions-preview-transcript-stop','إيقاف المعاينة','Stop preview');
        label('range-captions-preview-transcript-progress','موضع المعاينة','Preview position');
        label('button-add-captions-graphics-go-export-options','خيارات التصدير','Export options');
        label('captions-canvas-container-canvas','معاينة الكابشن','Caption preview');
        label('btn-style-generator-open','توليد عشوائي','Randomize style');
        label('clear-captions-style','إعادة الضبط','Reset style');

        // This placeholder never draws onto the export canvas or intercepts loaded media.
        if (window.MutationObserver) {
            var empty = make('div','cs-empty');
            var graphic = make('div','cs-empty-art');
            graphic.innerHTML = icon('M2 8V4h5M17 4h5v4M2 16v4h5M17 20h5v-4M5 12h.1M8 10v4M11 7v10M14 9v6M17 11v2M20 12h.1');
            empty.appendChild(graphic);
            empty.appendChild(make('strong','','ابدأ بإضافة النص','Add your transcript'));
            empty.appendChild(make('span','','زامن التفريغ لمعاينة الكابشن هنا','Sync your transcript to preview captions.'));
            var ask = make('button','cs-ask');
            ask.type = 'button';
            ask.innerHTML = icon('M3 4h18v13H9l-6 4zM7 9h10M7 12h6');
            ask.appendChild(make('span','','فتح المحادثة','Open chat'));
            ask.addEventListener('click', function () {
                if (window.AnyheroesChatPro && window.AnyheroesChatPro.open) window.AnyheroesChatPro.open();
            });
            empty.appendChild(ask);
            stage.appendChild(empty);
            function refresh() {
                var engine = window.g_captions_styled;
                var chunks = engine && engine.editedCaptions && engine.editedCaptions.chunks;
                var blank = Array.isArray(chunks) && !chunks.length;
                stage.setAttribute('data-cs-empty',blank);
                pane.setAttribute('data-cs-empty',blank);
                ask.hidden = !window.AnyheroesChatPro || typeof window.AnyheroesChatPro.open !== 'function';
            }
            var observer = new window.MutationObserver(refresh);
            observer.observe(transcript, {childList:true});
            observer.observe(pane, {attributes:true, attributeFilter:['class']});
            refresh();
        }
        function localize(event) {
            var requested = (event && event.detail && event.detail.lang) || document.documentElement.lang;
            var lang = /^en(?:-|$)/i.test(requested) ? 'en' : 'ar';
            var dir = lang === 'en' ? 'ltr' : 'rtl';
            pane.setAttribute('data-cs-lang',lang);
            nav.setAttribute('dir',dir);
            if (empty) empty.setAttribute('dir',dir);
            translations.forEach(function (entry) {
                if (entry.aria) entry.node.setAttribute('aria-label',entry[lang]);
                else entry.node.textContent = entry[lang];
            });
        }
        localize();
        document.addEventListener('anyheroes:language',localize);
        pane.classList.add('ah-cs');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount);
    else mount();
}());
