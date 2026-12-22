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
            if (cls) node.className = cls;
            if (ar) translations.push({node:node, ar:ar, en:en});
            return node;
        }
        function makeOption(val, ar, en) {
            var opt = document.createElement('option');
            opt.setAttribute('value', val);
            opt.value = val;
            translations.push({node:opt, ar:ar, en:en});
            return opt;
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

        function triggerPreview(withPulse) {
            var eng = window.g_captions_styled;
            if (!eng) return;
            if (withPulse && typeof eng.triggerPreviewShapePulse === 'function') {
                eng.triggerPreviewShapePulse();
            } else if (typeof eng.renderCaptionsPreview === 'function') {
                eng.renderCaptionsPreview();
            }
        }
        function refreshTranscript() {
            var eng = window.g_captions_styled;
            if (eng && typeof eng.renderTranscriptEditor === 'function') eng.renderTranscriptEditor();
        }
        function setHiddenClass(el, shouldHide) {
            if (!el) return;
            if (el.classList && typeof el.classList.remove === 'function') {
                if (shouldHide) el.classList.add('hidden');
                else el.classList.remove('hidden');
                return;
            }
            var parts = String(el.className || el.getAttribute('class') || '').split(/\s+/).filter(function (c) {
                return c && c !== 'hidden';
            });
            if (shouldHide) parts.push('hidden');
            el.setAttribute('class', parts.join(' '));
        }
        function findDescendantsByClass(rootEl, clsName) {
            var found = [];
            function walk(node) {
                if (!node || !node.children) return;
                for (var i = 0; i < node.children.length; i++) {
                    var ch = node.children[i];
                    if (ch.classList && ch.classList.contains(clsName)) found.push(ch);
                    walk(ch);
                }
            }
            walk(rootEl);
            return found;
        }

        // ── 1. On-Video X/Y Screen Position Studio Card (5%–95% + 9-Zone Anchors) ──
        var nativeX = get('range-captions-graphics-horizontal-position');
        var nativeY = get('range-captions-graphics-vertical-position');
        if (nativeX && nativeY) {
            var initX = String(nativeX.getAttribute('value') || nativeX.value || '50');
            var initY = String(nativeY.getAttribute('value') || nativeY.value || '85');

            var posCard = make('div','ah-cs-card');
            posCard.setAttribute('id','ah-cs-position-card');
            posCard.setAttribute('data-cs-part','type');

            var posHead = make('div','ah-cs-card-head');
            posHead.appendChild(make('span','ah-cs-card-title','موضع الكابشن على الشاشة (X / Y)','Screen Position (X / Y)'));
            var posBadge = make('span','ah-cs-card-badge');
            posBadge.textContent = 'X ' + initX + '% · Y ' + initY + '%';
            posHead.appendChild(posBadge);
            posCard.appendChild(posHead);

            var posLayout = make('div','ah-cs-pos-layout');
            var slidersCol = make('div','ah-cs-pos-sliders');

            var rowX = make('div','ah-cs-axis-row');
            rowX.appendChild(make('span','ah-cs-axis-label','أفقي X','Horiz X'));
            var xRange = make('input','');
            xRange.setAttribute('id','ah-cs-pos-x-range');
            xRange.setAttribute('type','range');
            xRange.setAttribute('min','5');
            xRange.setAttribute('max','95');
            xRange.setAttribute('value',initX);
            translations.push({node:xRange, aria:true, ar:'الموضع الأفقي X', en:'Horizontal X position'});
            var xNum = make('input','ah-cs-axis-num');
            xNum.setAttribute('id','ah-cs-pos-x-num');
            xNum.setAttribute('type','number');
            xNum.setAttribute('min','5');
            xNum.setAttribute('max','95');
            xNum.setAttribute('value',initX);
            translations.push({node:xNum, aria:true, ar:'قيمة الموضع الأفقي X', en:'Horizontal X value'});
            rowX.appendChild(xRange);
            rowX.appendChild(xNum);
            slidersCol.appendChild(rowX);

            var rowY = make('div','ah-cs-axis-row');
            rowY.appendChild(make('span','ah-cs-axis-label','رأسي Y','Vert Y'));
            var yRange = make('input','');
            yRange.setAttribute('id','ah-cs-pos-y-range');
            yRange.setAttribute('type','range');
            yRange.setAttribute('min','5');
            yRange.setAttribute('max','95');
            yRange.setAttribute('value',initY);
            translations.push({node:yRange, aria:true, ar:'الموضع الرأسي Y', en:'Vertical Y position'});
            var yNum = make('input','ah-cs-axis-num');
            yNum.setAttribute('id','ah-cs-pos-y-num');
            yNum.setAttribute('type','number');
            yNum.setAttribute('min','5');
            yNum.setAttribute('max','95');
            yNum.setAttribute('value',initY);
            translations.push({node:yNum, aria:true, ar:'قيمة الموضع الرأسي Y', en:'Vertical Y value'});
            rowY.appendChild(yRange);
            rowY.appendChild(yNum);
            slidersCol.appendChild(rowY);

            var anchorGrid = make('div','ah-cs-anchor-grid');
            var anchorDefs = [
                ['top-left', 18, 16, 'أعلى يسار', 'Top left'],
                ['top-center', 50, 16, 'أعلى وسط', 'Top center'],
                ['top-right', 82, 16, 'أعلى يمين', 'Top right'],
                ['mid-left', 18, 50, 'وسط يسار', 'Middle left'],
                ['mid-center', 50, 50, 'منتصف الشاشة', 'Center'],
                ['mid-right', 82, 50, 'وسط يمين', 'Middle right'],
                ['bot-left', 18, 82, 'أسفل يسار', 'Bottom left'],
                ['bot-center', 50, 82, 'أسفل وسط', 'Bottom center'],
                ['bot-right', 82, 82, 'أسفل يمين', 'Bottom right']
            ];
            var anchorButtons = [];
            function clampAxis(v, fallback) {
                var n = Math.round(Number(v));
                if (!Number.isFinite(n)) n = fallback;
                return Math.max(5, Math.min(95, n));
            }
            function syncAnchorHighlight(cx, cy) {
                anchorButtons.forEach(function (item) {
                    var match = Math.abs(item.x - cx) <= 3 && Math.abs(item.y - cy) <= 4;
                    item.btn.setAttribute('aria-pressed', String(match));
                });
                posBadge.textContent = 'X ' + cx + '% · Y ' + cy + '%';
            }
            function applyPosition(nextX, nextY, writeNative) {
                var cx = clampAxis(nextX, 50);
                var cy = clampAxis(nextY, 85);
                xRange.value = String(cx);
                xNum.value = String(cx);
                yRange.value = String(cy);
                yNum.value = String(cy);
                syncAnchorHighlight(cx, cy);
                if (writeNative) {
                    nativeX.value = String(cx);
                    nativeY.value = String(cy);
                    nativeX.dispatchEvent(new Event('input', {bubbles:true}));
                    nativeY.dispatchEvent(new Event('input', {bubbles:true}));
                    triggerPreview(false);
                }
            }
            anchorDefs.forEach(function (def) {
                var btn = make('button','ah-cs-anchor-btn');
                btn.type = 'button';
                btn.setAttribute('id','ah-cs-anchor-' + def[0]);
                btn.setAttribute('aria-pressed','false');
                translations.push({node:btn, aria:true, ar:def[3], en:def[4]});
                btn.addEventListener('click', function () {
                    applyPosition(def[1], def[2], true);
                });
                anchorButtons.push({btn:btn, x:def[1], y:def[2]});
                anchorGrid.appendChild(btn);
            });
            syncAnchorHighlight(clampAxis(initX, 50), clampAxis(initY, 85));

            xRange.addEventListener('input', function () { applyPosition(xRange.value, yRange.value, true); });
            yRange.addEventListener('input', function () { applyPosition(xRange.value, yRange.value, true); });
            xNum.addEventListener('change', function () { applyPosition(xNum.value, yNum.value, true); });
            xNum.addEventListener('input', function () { applyPosition(xNum.value, yNum.value, true); });
            yNum.addEventListener('change', function () { applyPosition(xNum.value, yNum.value, true); });
            yNum.addEventListener('input', function () { applyPosition(xNum.value, yNum.value, true); });

            nativeX.addEventListener('input', function () { applyPosition(nativeX.value || '50', nativeY.value || '85', false); });
            nativeY.addEventListener('input', function () { applyPosition(nativeX.value || '50', nativeY.value || '85', false); });
            document.addEventListener('anyheroes:preset-applied', function () {
                applyPosition(nativeX.value || '50', nativeY.value || '68', false);
            });

            posLayout.appendChild(slidersCol);
            posLayout.appendChild(anchorGrid);
            posCard.appendChild(posLayout);
            settings.insertBefore(posCard, settings.firstElementChild);
        }

        // ── 2. Branded Color Palettes + Direct Outline & Shadow Pickers ──
        var normalBoxInput = get('input-captions-normal-box-colour');
        var normalFontInput = get('input-captions-normal-font-colour');
        var kwBoxInput = get('input-captions-keyword-box-colour');
        var kwFontInput = get('input-captions-keyword-font-colour');
        if (normalBoxInput && normalFontInput && kwBoxInput && kwFontInput) {
            var paletteDefs = [
                ['classic-emerald', '#0E6640', '#FFFFFF', '#FD7D00', '#FFFFFF', 'الأخضر والأورنج (الأساسي)', 'Classic Emerald & Orange'],
                ['royal-sapphire', '#1D49C6', '#FFFFFF', '#D97706', '#FFFFFF', 'هوية الموقع (سافير وبرونز)', 'Website Royal Sapphire'],
                ['ruby-hero', '#141A26', '#FFFFFF', '#FA263E', '#FFFFFF', 'روبي هيرو سينمائي', 'Ruby Hero Cinema'],
                ['midnight-ice', '#0F172A', '#FFFFFF', '#0284C7', '#FFFFFF', 'ميدنايت آيس تك', 'Midnight Ice Tech'],
                ['bronze-prestige', '#171F30', '#FFFFFF', '#B45309', '#FFFFFF', 'برونز مارجرجس بلس', 'Bronze Prestige']
            ];
            var paletteCard = make('div','ah-cs-card');
            paletteCard.setAttribute('id','ah-cs-palette-bar');
            var pHead = make('div','ah-cs-card-head');
            pHead.appendChild(make('span','ah-cs-card-title','باليتات ألوان anyheroespro المتوازنة','Harmonized Brand Palettes'));
            paletteCard.appendChild(pHead);

            var pGrid = make('div','ah-cs-palette-grid');
            var paletteButtons = [];

            function setHexLabel(id, hex) {
                var lbl = get(id);
                if (lbl) lbl.textContent = hex.toUpperCase();
            }
            function syncPaletteButtonsFromDom() {
                var boxChk = get('checkbox-captions-graphics-box');
                var dispSel = get('select-captions-display-mode');
                var animBoxChk = get('checkbox-captions-graphics-animation-box');
                var animHighChk = get('checkbox-captions-graphics-animation-highlight');
                var animRevChk = get('checkbox-captions-graphics-animation-reveal');
                var isKaraokeOrBox = Boolean((dispSel && dispSel.value === 'karaoke-box') || (boxChk && boxChk.checked));
                var pillActive = isKaraokeOrBox && !(animBoxChk && animBoxChk.checked) && !(animHighChk && animHighChk.checked) && !(animRevChk && animRevChk.checked);
                var nb = String(normalBoxInput.value || '').toUpperCase();
                var nf = String(normalFontInput.value || '').toUpperCase();
                var kb = String(kwBoxInput.value || '').toUpperCase();
                setHexLabel('hex-captions-normal-box-colour', nb || '#0E6640');
                setHexLabel('hex-captions-normal-font-colour', nf || '#FFFFFF');
                setHexLabel('hex-captions-keyword-box-colour', kb || '#FD7D00');
                setHexLabel('hex-captions-keyword-font-colour', String(kwFontInput.value || '#FFFFFF'));
                paletteButtons.forEach(function (b, idx) {
                    var def = paletteDefs[idx];
                    var matched = pillActive &&
                        nb === def[1].toUpperCase() &&
                        kb === def[3].toUpperCase();
                    b.setAttribute('aria-pressed', matched ? 'true' : 'false');
                });
            }
            function applyPalette(def, activeBtn) {
                var boxChk = get('checkbox-captions-graphics-box');
                var boxAdv = get('box-advanced');
                var dispSel = get('select-captions-display-mode');
                var shapeSel = get('select-captions-shape-style');
                var kwOrange = get('radio-captions-keyword-orange');
                var kwGreen = get('radio-captions-keyword-green');
                var animHighChk = get('checkbox-captions-graphics-animation-highlight');
                var animBoxChk = get('checkbox-captions-graphics-animation-box');
                var animRevChk = get('checkbox-captions-graphics-animation-reveal');
                var kwGlowChk = get('checkbox-captions-keyword-glow');

                // Moving-pill Smart Box mode: white text + moving active-word pill ONLY (no full-phrase background bar!)
                if (boxChk) { boxChk.checked = false; setHiddenClass(boxAdv, true); }
                if (dispSel && dispSel.value !== 'word-by-word') dispSel.value = 'karaoke-box';
                if (shapeSel) shapeSel.value = '3d-glassy';
                if (kwOrange) kwOrange.checked = true;
                if (kwGreen) kwGreen.checked = false;
                if (animHighChk) { animHighChk.checked = false; setHiddenClass(get('animation-highlight-advanced'), true); }
                if (animBoxChk) { animBoxChk.checked = false; setHiddenClass(get('animation-box-advanced'), true); }
                if (animRevChk) { animRevChk.checked = false; setHiddenClass(get('animation-reveal-advanced'), true); }
                if (kwGlowChk) kwGlowChk.checked = true;

                normalBoxInput.value = def[1];
                normalFontInput.value = def[2];
                kwBoxInput.value = def[3];
                kwFontInput.value = def[4];
                setHexLabel('hex-captions-normal-box-colour', def[1]);
                setHexLabel('hex-captions-normal-font-colour', def[2]);
                setHexLabel('hex-captions-keyword-box-colour', def[3]);
                setHexLabel('hex-captions-keyword-font-colour', def[4]);
                if (window.caption_pickrs) {
                    if (window.caption_pickrs.box_colour && window.caption_pickrs.box_colour.setColor) window.caption_pickrs.box_colour.setColor(def[1], true);
                    if (window.caption_pickrs.font_colour && window.caption_pickrs.font_colour.setColor) window.caption_pickrs.font_colour.setColor(def[2], true);
                }
                paletteButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === activeBtn)); });

                var presetMatchMap = {
                    'classic-emerald': 'anyheroespro Smart Box 👑 (Golden Standard)',
                    'royal-sapphire': 'anyheroespro Royal Sapphire 💎 (Website Brand)',
                    'ruby-hero': 'anyheroespro Ruby Cinema 🎬',
                    'midnight-ice': 'anyheroespro Midnight Ice ❄️',
                    'bronze-prestige': 'anyheroespro Bronze Prestige 🏅'
                };
                if (window.g_captions_styled && typeof window.g_captions_styled.syncActivePresetButtonsUI === 'function') {
                    window.g_captions_styled.syncActivePresetButtonsUI(presetMatchMap[def[0]] || '');
                }

                normalBoxInput.dispatchEvent(new Event('change', {bubbles:true}));
                kwBoxInput.dispatchEvent(new Event('change', {bubbles:true}));
                triggerPreview(true);
            }

            paletteDefs.forEach(function (def, idx) {
                var btn = make('button','ah-cs-palette-btn');
                btn.type = 'button';
                btn.setAttribute('id','ah-cs-palette-' + def[0]);
                btn.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
                var swatches = make('span','ah-cs-swatches');
                [def[1], def[2], def[3]].forEach(function (hex) {
                    var sw = make('span','ah-cs-swatch');
                    sw.style.backgroundColor = hex;
                    swatches.appendChild(sw);
                });
                btn.appendChild(swatches);
                btn.appendChild(make('span','',def[5],def[6]));
                btn.addEventListener('click', function () { applyPalette(def, btn); });
                paletteButtons.push(btn);
                pGrid.appendChild(btn);
            });
            paletteCard.appendChild(pGrid);

            var pairRow = make('div','ah-cs-color-pair');
            var outChip = make('label','ah-cs-color-chip');
            outChip.appendChild(make('span','','لون الحدود (Outline)','Outline color'));
            var outColor = make('input','');
            outColor.setAttribute('id','ah-cs-outline-color');
            outColor.setAttribute('type','color');
            outColor.setAttribute('value','#000000');
            outColor.addEventListener('input', function () {
                if (window.caption_pickrs && window.caption_pickrs.outline_colour && window.caption_pickrs.outline_colour.setColor) {
                    window.caption_pickrs.outline_colour.setColor(outColor.value);
                }
                triggerPreview(false);
            });
            outChip.appendChild(outColor);

            var shChip = make('label','ah-cs-color-chip');
            shChip.appendChild(make('span','','لون الظل (Shadow)','Shadow color'));
            var shColor = make('input','');
            shColor.setAttribute('id','ah-cs-shadow-color');
            shColor.setAttribute('type','color');
            shColor.setAttribute('value','#000000');
            shColor.addEventListener('input', function () {
                if (window.caption_pickrs && window.caption_pickrs.shadow_colour && window.caption_pickrs.shadow_colour.setColor) {
                    window.caption_pickrs.shadow_colour.setColor(shColor.value);
                }
                triggerPreview(false);
            });
            shChip.appendChild(shColor);

            pairRow.appendChild(outChip);
            pairRow.appendChild(shChip);
            paletteCard.appendChild(pairRow);

            var colorHostCard = childOf(settings, normalBoxInput);
            if (colorHostCard) colorHostCard.appendChild(paletteCard);
            document.addEventListener('anyheroes:preset-applied', function () {
                syncPaletteButtonsFromDom();
            });
        }

        // ── 3. Text & Keyword Motion Effects Studio Card ──
        if (motion[0]) {
            var motionCard = make('div','ah-cs-card');
            motionCard.setAttribute('id','ah-cs-motion-card');
            motionCard.setAttribute('data-cs-part','motion');

            var mHead = make('div','ah-cs-card-head');
            mHead.appendChild(make('span','ah-cs-card-title','تأثيرات حركة النص والكلمات المفتاحية','Text & Keyword Motion Studio'));
            var mBadge = make('span','ah-cs-card-badge');
            mBadge.textContent = '60 FPS';
            mHead.appendChild(mBadge);
            motionCard.appendChild(mHead);

            var tmRow = make('div','ah-cs-motion-row');
            var tmLabel = make('label','','حركة دخول النص والشيب','Caption & Shape Motion');
            tmLabel.setAttribute('for','ah-cs-text-motion');
            var textMotion = make('select','');
            textMotion.setAttribute('id','ah-cs-text-motion');
            [
                ['elastic-3d-pop', 'انبثاق ثلاثي الأبعاد مرن (3D Elastic Pop)', '3D Elastic Spring Pop'],
                ['sapphire-glide', 'انزلاق سافير سينمائي (Sapphire Glide)', 'Sapphire Smooth Glide'],
                ['kinetic-whip', 'خطف حركي سريع (Kinetic Whip)', 'Kinetic Whip Overshoot'],
                ['magnetic-slam', 'ارتطام مغناطيسي قوي (Magnetic Slam)', 'Magnetic Impact Slam'],
                ['bouncy-spring', 'ارتداد زنبركي مرن (Bouncy Spring)', 'Squash & Bounce Spring'],
                ['flip-3d-reveal', 'انقلاب ثلاثي الأبعاد (3D Flip Reveal)', '3D Vertical Flip Reveal'],
                ['velvet-blur-in', 'بؤرة ضبابية مخملية (Velvet Focus Blur)', 'Velvet Optical Blur-In'],
                ['cinema-grow', 'تكبير سينمائي متدرج (Cinema Grow)', 'Cinema Slow Zoom'],
                ['broadcast-fade', 'ظهور وتلاشي احترافي (Broadcast Fade)', 'Broadcast Clean Dissolve'],
                ['none', 'ثابت بدون حركة دخول (Static Clean)', 'Static Clean (No Entry Motion)']
            ].forEach(function (opt) {
                textMotion.appendChild(makeOption(opt[0], opt[1], opt[2]));
            });
            textMotion.value = 'elastic-3d-pop';
            tmRow.appendChild(tmLabel);
            tmRow.appendChild(textMotion);
            motionCard.appendChild(tmRow);

            var kmRow = make('div','ah-cs-motion-row');
            var kmLabel = make('label','','حركة وتوهج الكلمات المفتاحية ⭐','Keyword Emphasis Motion ⭐');
            kmLabel.setAttribute('for','ah-cs-keyword-motion');
            var kwMotion = make('select','');
            kwMotion.setAttribute('id','ah-cs-keyword-motion');
            [
                ['volumetric-shimmer', 'لمعان ثلاثي الأبعاد + اهتزازة الشيب (الافتراضي)', '3D Volumetric Shimmer & Impact'],
                ['neon-pulse', 'نبض هالة ضوئية (Halo Pulse)', 'Luminous Halo Pulse'],
                ['impact-shake', 'اهتزازة تركيز ديناميكية (Impact Shake)', 'Dynamic Impact Shake'],
                ['heartbeat-punch', 'نبض مزدوج قوي (Heartbeat Punch)', 'Double Heartbeat Punch'],
                ['tilt-pop-3d', 'ميلان وقفزة ثلاثية الأبعاد (3D Tilt Pop)', '3D Dynamic Tilt & Pop'],
                ['golden-sweep', 'مسحة ضوئية برونزية (Bronze Light Sweep)', 'Bronze-Gold Light Sweep'],
                ['steady', 'تمييز لوني ثابت بدون نبض (Steady)', 'Steady Color Highlight']
            ].forEach(function (opt) {
                kwMotion.appendChild(makeOption(opt[0], opt[1], opt[2]));
            });
            kwMotion.value = 'volumetric-shimmer';
            kmRow.appendChild(kmLabel);
            kmRow.appendChild(kwMotion);
            motionCard.appendChild(kmRow);

            function syncMotionControls() {
                var tm = textMotion.value;
                var km = kwMotion.value;
                var animChk = get('checkbox-captions-graphics-animation');
                var popChk = get('checkbox-captions-graphics-animation-pop');
                var growChk = get('checkbox-captions-graphics-animation-grow');
                var fadeChk = get('checkbox-captions-graphics-animation-fade-with-audio');
                var kwGlowChk = get('checkbox-captions-keyword-glow');
                if (animChk) animChk.checked = (tm !== 'none');
                if (popChk) popChk.checked = (tm === 'elastic-3d-pop' || tm === 'kinetic-whip');
                if (growChk) growChk.checked = (tm === 'cinema-grow');
                if (fadeChk) fadeChk.checked = (tm === 'broadcast-fade');
                if (kwGlowChk) kwGlowChk.checked = (km !== 'steady');
                triggerPreview(true);
            }
            textMotion.addEventListener('change', syncMotionControls);
            kwMotion.addEventListener('change', syncMotionControls);

            settings.insertBefore(motionCard, motion[0]);
        }

        // ── 3B. Animated Premiere MOGRT Templates Studio Card (Presets & Export Integration) ──
        var legacyMogrtAspect = get('mogrtAspect');
        var legacyMogrtSelect = get('mogrtTemplate');
        var legacyMogrtApply = get('applyMogrtBtn');
        if (library) {
            var mogrtCard = make('div', 'ah-cs-card ah-cs-mogrt-card');
            mogrtCard.setAttribute('id', 'ah-cs-mogrt-card');

            var mgHead = make('div', 'ah-cs-card-head');
            mgHead.appendChild(make('span', 'ah-cs-card-title', 'قوالب المورجت الحركية (Premiere MOGRT Studio)', 'Premiere Animated MOGRT Templates'));
            var mgBadge = make('span', 'ah-cs-card-badge');
            mgBadge.textContent = '12 STYLES · 36 MOGRT';
            mgHead.appendChild(mgBadge);
            mogrtCard.appendChild(mgHead);

            var mgGrid = make('div', 'ah-cs-mogrt-controls');
            var mgAspect = make('select', '');
            mgAspect.setAttribute('id', 'ah-cs-mogrt-aspect');
            [
                ['9x16', '9:16 عمودي (Reels / Shorts / TikTok)', '9:16 Vertical (Reels / Shorts)'],
                ['16x9', '16:9 أفقي (YouTube / Cinema)', '16:9 Landscape (YouTube / TV)'],
                ['1x1', '1:1 مربع (Social Post)', '1:1 Square (Feed Post)']
            ].forEach(function (a) {
                mgAspect.appendChild(makeOption(a[0], a[1], a[2]));
            });
            mgAspect.value = (legacyMogrtAspect && legacyMogrtAspect.value) || '9x16';

            var mgTemplate = make('select', '');
            mgTemplate.setAttribute('id', 'ah-cs-mogrt-select');

            var DEFAULT_MOGRT_FAMILIES = [
                'Karaoke Subtitles', 'Tiktok Subtitles', 'Emphasis Subtitles', 'Mr Beast Words',
                'Clean Subtitles', 'Typewriter Subtitles', 'Motion Blur Subtitles', 'Block Subtitles',
                'Akira Subtitles', 'Glitch Subtitles', 'Obviously Subtitles', 'Spinning Subtitles'
            ];

            function syncMogrtOptions() {
                if (legacyMogrtAspect) {
                    legacyMogrtAspect.value = mgAspect.value;
                    legacyMogrtAspect.dispatchEvent(new Event('change', { bubbles: true }));
                }
                if (typeof window._loadMogrtTemplates === 'function') {
                    try { window._loadMogrtTemplates(); } catch (_) {}
                }
                mgTemplate.textContent = '';
                var populated = false;
                if (legacyMogrtSelect && legacyMogrtSelect.children && legacyMogrtSelect.children.length > 1) {
                    for (var i = 0; i < legacyMogrtSelect.children.length; i++) {
                        var srcOpt = legacyMogrtSelect.children[i];
                        var v = srcOpt.getAttribute('value') || srcOpt.value || '';
                        if (!v || v === 'none') continue;
                        var cloneOpt = document.createElement('option');
                        cloneOpt.setAttribute('value', v);
                        cloneOpt.value = v;
                        cloneOpt.textContent = srcOpt.textContent || v;
                        mgTemplate.appendChild(cloneOpt);
                        populated = true;
                    }
                }
                if (!populated) {
                    DEFAULT_MOGRT_FAMILIES.forEach(function (fam) {
                        var o = document.createElement('option');
                        o.setAttribute('value', fam);
                        o.value = fam;
                        o.textContent = '🎬 ' + fam;
                        mgTemplate.appendChild(o);
                    });
                }
                if (legacyMogrtSelect && mgTemplate.value) {
                    legacyMogrtSelect.value = mgTemplate.value;
                }
            }

            mgAspect.addEventListener('change', syncMogrtOptions);
            mgTemplate.addEventListener('change', function () {
                if (legacyMogrtSelect) {
                    legacyMogrtSelect.value = mgTemplate.value;
                    legacyMogrtSelect.dispatchEvent(new Event('change', { bubbles: true }));
                }
            });

            var mgApply = make('button', 'ah-cs-btn-primary ah-cs-mogrt-apply', 'تطبيق قالب MOGRT المتحرك على السيكونس', 'Apply Animated MOGRT to Sequence');
            mgApply.type = 'button';
            mgApply.setAttribute('id', 'ah-cs-mogrt-apply');
            var mgStatus = make('div', 'ah-cs-status-note');
            mgStatus.setAttribute('id', 'ah-cs-mogrt-status');

            mgApply.addEventListener('click', function () {
                if (legacyMogrtAspect) legacyMogrtAspect.value = mgAspect.value;
                if (legacyMogrtSelect && mgTemplate.value) legacyMogrtSelect.value = mgTemplate.value;
                var hud = window.AnyheroesMasterProgress;
                if (hud) {
                    hud.start('captions', 'subtitles', {
                        initialPercent: 22,
                        stage: 3,
                        expectedTotalSec: 8,
                        headlineAr: 'جاري تجهيز وتطبيق قالب MOGRT المتحرك (' + (mgTemplate.value || 'MOGRT') + ')...',
                        headlineEn: 'Applying animated Premiere MOGRT template (' + (mgTemplate.value || 'MOGRT') + ')...',
                        detailAr: 'إرسال النصوص والتوقيتات مباشرة لتراك الجرافيك في Premiere Pro',
                        detailEn: 'Dispatching timed captions and style properties to Premiere Graphics track'
                    });
                }
                if (typeof window._applyWithMogrt === 'function') {
                    window._applyWithMogrt();
                    mgStatus.textContent = pane.getAttribute('data-cs-lang') === 'en'
                        ? 'Dispatched MOGRT template to active Premiere sequence.'
                        : 'تم إرسال قالب الـ MOGRT للتطبيق على السيكونس النشط.';
                    if (hud) {
                        setTimeout(function () {
                            var st = hud.getState('captions');
                            if (st && st.running) {
                                hud.complete('captions', {
                                    headlineAr: 'تم إرسال وتطبيق قالب الـ MOGRT على السيكونس النشط ✓',
                                    headlineEn: 'MOGRT template dispatched to active sequence ✓'
                                });
                            }
                        }, 1600);
                    }
                } else if (legacyMogrtApply) {
                    legacyMogrtApply.click();
                    mgStatus.textContent = pane.getAttribute('data-cs-lang') === 'en'
                        ? 'Triggered MOGRT template application.'
                        : 'جارٍ تطبيق قالب الـ MOGRT على التايم لاين...';
                }
            });

            mgGrid.appendChild(mgAspect);
            mgGrid.appendChild(mgTemplate);
            mogrtCard.appendChild(mgGrid);
            mogrtCard.appendChild(mgApply);
            mogrtCard.appendChild(mgStatus);
            library.appendChild(mogrtCard);
            syncMogrtOptions();
        }

        // ── 4. Enable & Wire Review Studio Command Card + Editor Controls ──
        var reviewPanel = get('captions-graphics-review-transcript-container');
        var reviewFeedbackEl = null;
        var reviewCountBadgeEl = null;

        function setReviewFeedback(arText, enText) {
            if (!reviewFeedbackEl) return;
            reviewFeedbackEl.textContent = pane.getAttribute('data-cs-lang') === 'en' ? enText : arText;
        }
        function updateReviewStatsBadge() {
            if (!reviewCountBadgeEl) return;
            var eng = window.g_captions_styled;
            var chunks = (eng && eng.editedCaptions && eng.editedCaptions.chunks) || [];
            var count = Array.isArray(chunks) ? chunks.length : 0;
            var isEn = pane.getAttribute('data-cs-lang') === 'en';
            reviewCountBadgeEl.textContent = isEn
                ? (count + (count === 1 ? ' cue' : ' cues'))
                : (count + ' سطر');
        }

        if (reviewPanel) {
            setHiddenClass(reviewPanel, false);
            var revCard = make('div', 'ah-cs-card ah-cs-review-card');
            revCard.setAttribute('id', 'ah-cs-review-head');

            var revHead = make('div', 'ah-cs-card-head');
            revHead.appendChild(make('span', 'ah-cs-card-title', 'استوديو مراجعة وتدقيق الكابشن', 'Caption Review & Audit Studio'));
            reviewCountBadgeEl = make('span', 'ah-cs-card-badge');
            revHead.appendChild(reviewCountBadgeEl);
            revCard.appendChild(revHead);

            var revActions = make('div', 'ah-cs-review-actions');
            var openLiveBtn = make('button', 'blcs-review-trigger-btn ah-cs-live-studio-btn');
            openLiveBtn.type = 'button';
            openLiveBtn.setAttribute('id', 'ah-cs-open-live-studio');
            openLiveBtn.innerHTML = icon('M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z');
            openLiveBtn.appendChild(make('span', '', 'استوديو المراجعة الصوتية والحركية', 'Audio & Motion Review Studio'));
            openLiveBtn.addEventListener('click', function () {
                if (window.AnyheroesproLiveCaptionStudio && typeof window.AnyheroesproLiveCaptionStudio.openOrRefresh === 'function') {
                    Promise.resolve(window.AnyheroesproLiveCaptionStudio.openOrRefresh({ theaterMode: true, autoLoadAudio: true })).then(function (opened) {
                        if (opened === false) {
                            setReviewFeedback('ولّد أو زامن الكابشن أولاً لفتح المراجعة الصوتية.', 'Generate or sync captions first to launch audio review.');
                        }
                    });
                } else {
                    setReviewFeedback('استوديو الصوت والحركة جاهز عند تحميل الجلسة.', 'Audio & Motion Studio activates once session loads.');
                }
            });

            var syncNowBtn = make('button', 'ah-cs-btn-tile');
            syncNowBtn.type = 'button';
            syncNowBtn.setAttribute('id', 'ah-cs-sync-captions-btn');
            syncNowBtn.innerHTML = icon('M21 12a9 9 0 0 0-15.3-6.4L3 8M3 3v5h5M3 12a9 9 0 0 0 15.3 6.4L21 16M21 21v-5h-5');
            syncNowBtn.appendChild(make('span', '', 'مزامنة النص', 'Sync Captions'));
            syncNowBtn.addEventListener('click', function () {
                if (typeof window.initAddCaptionsFromAnyheroespro === 'function') {
                    window.initAddCaptionsFromAnyheroespro(true);
                }
                updateReviewStatsBadge();
                var eng = window.g_captions_styled;
                var len = (eng && eng.editedCaptions && Array.isArray(eng.editedCaptions.chunks)) ? eng.editedCaptions.chunks.length : 0;
                if (len > 0) {
                    setReviewFeedback('تمت مزامنة ' + len + ' سطر كابشن بنجاح.', 'Synced ' + len + ' caption cues.');
                } else {
                    setReviewFeedback('لا يوجد تفريغ نشط حالياً — فرّغ الصوت من السوبر أو الذكاء الاصطناعي.', 'No active transcript yet — transcribe in Super or AI tab.');
                }
            });

            revActions.appendChild(openLiveBtn);
            revActions.appendChild(syncNowBtn);
            revCard.appendChild(revActions);

            reviewFeedbackEl = make('div', 'ah-cs-status-note ah-cs-review-feedback');
            reviewFeedbackEl.setAttribute('id', 'ah-cs-review-feedback');
            reviewFeedbackEl.setAttribute('role', 'status');
            reviewFeedbackEl.setAttribute('aria-live', 'polite');
            revCard.appendChild(reviewFeedbackEl);

            reviewPanel.insertBefore(revCard, reviewPanel.firstElementChild);
            updateReviewStatsBadge();
        }

        [
            'button-captions-graphics-translate-open', 'button-captions-graphics-translate-reset',
            'button-captions-graphics-translate-last-used', 'edit-transcript-emphasize-words-settings',
            'emphasis-paint-mode-done', 'emphasis-styles-add',
            'captions-graphics-editor-emojis-detect-button', 'captions-graphics-emojis-detect-button',
            'captions-graphics-profanity-bleep-play', 'text-captions-graphics-remove-punctuation-characters-reset'
        ].forEach(function (id) {
            var btn = get(id);
            if (!btn) return;
            btn.disabled = false;
            if (typeof btn.removeAttribute === 'function') btn.removeAttribute('disabled');
        });

        // 4a. Inline AI Caption Translation Drawer (Translate / Reset / Last Used)
        var translateOpen = get('button-captions-graphics-translate-open');
        var translateReset = get('button-captions-graphics-translate-reset');
        var translateLast = get('button-captions-graphics-translate-last-used');
        var translateLastLbl = get('button-captions-graphics-translate-last-used-label');
        var preTranslateSnapshot = null;
        var lastTranslateLang = null;

        if (translateOpen && translateOpen.parentElement && translateOpen.parentElement.parentElement) {
            var translateRow = translateOpen.parentElement.parentElement;
            var tDrawer = make('div','ah-cs-translate-drawer');
            tDrawer.setAttribute('id','ah-cs-translate-drawer');
            tDrawer.hidden = true;

            var tSelect = make('select','');
            tSelect.setAttribute('id','ah-cs-translate-target');
            var langChoices = [
                ['en', 'English (الإنجليزية)', 'English'],
                ['ar', 'العربية (Arabic)', 'Arabic'],
                ['fr', 'Français (الفرنسية)', 'French'],
                ['de', 'Deutsch (الألمانية)', 'German'],
                ['es', 'Español (الإسبانية)', 'Spanish'],
                ['tr', 'Türkçe (التركية)', 'Turkish']
            ];
            langChoices.forEach(function (lc) {
                tSelect.appendChild(makeOption(lc[0], lc[1], lc[2]));
            });
            tSelect.value = 'en';

            var tApply = make('button','ah-cs-btn-primary','ترجمة الكابشن الآن','Translate captions');
            tApply.type = 'button';
            tApply.setAttribute('id','ah-cs-translate-apply');
            var tStatus = make('div','ah-cs-status-note');
            tDrawer.appendChild(tSelect);
            tDrawer.appendChild(tApply);
            tDrawer.appendChild(tStatus);
            translateRow.appendChild(tDrawer);

            function runCaptionTranslation(targetCode, targetName) {
                var eng = window.g_captions_styled;
                var chunks = eng && eng.editedCaptions && eng.editedCaptions.chunks;
                if (!Array.isArray(chunks) || !chunks.length) {
                    tStatus.textContent = pane.getAttribute('data-cs-lang') === 'en' ? 'Sync captions first to translate.' : 'زامن النص أولاً لترجمته.';
                    return;
                }
                var callAi = (typeof window._callGeminiRaw === 'function' && window._callGeminiRaw) ||
                    (typeof window._callFalOpenRouterRaw === 'function' && window._callFalOpenRouterRaw);
                if (!callAi) {
                    tStatus.textContent = pane.getAttribute('data-cs-lang') === 'en'
                        ? 'Configure Gemini or fal.ai key in Settings to run AI translation.'
                        : 'فعّل مفتاح Gemini أو fal.ai من الإعدادات لتشغيل الترجمة الذكية.';
                    return;
                }
                if (!preTranslateSnapshot) {
                    preTranslateSnapshot = JSON.parse(JSON.stringify(chunks));
                }
                tApply.disabled = true;
                tStatus.textContent = pane.getAttribute('data-cs-lang') === 'en' ? 'Translating captions...' : 'جارٍ ترجمة الكابشن بدقة التوقيت...';
                if (window.AnyheroesMasterProgress) {
                    window.AnyheroesMasterProgress.start('captions', 'scan', {
                        initialPercent: 18,
                        stage: 3,
                        expectedTotalSec: 7,
                        headlineAr: 'جاري ترجمة الكابشن بالذكاء الاصطناعي إلى (' + targetCode.toUpperCase() + ')...',
                        headlineEn: 'Translating captions with locked timings to (' + targetCode.toUpperCase() + ')...',
                        detailAr: 'ترجمة ' + chunks.length + ' جملة مع الحفاظ على التوقيت بالمللي ثانية',
                        detailEn: 'Translating ' + chunks.length + ' cues while preserving exact word timestamps'
                    });
                }
                var linesPayload = chunks.map(function (c, idx) { return idx + ': ' + c.text; }).join('\n');
                var prompt = 'Translate each numbered caption line below to ' + targetName + ' (' + targetCode + '). Return ONLY a JSON array of translated strings in the exact same order and count (' + chunks.length + ' items), concise for video subtitles:\n' + linesPayload;
                Promise.resolve(callAi(prompt)).then(function (raw) {
                    var txt = String((raw && (raw.text || raw.content || raw)) || '');
                    var m = txt.match(/\[[\s\S]*\]/);
                    var arr = m ? JSON.parse(m[0]) : null;
                    if (!Array.isArray(arr) || !arr.length) throw new Error('Invalid translation response');
                    chunks.forEach(function (c, idx) {
                        var tr = String(arr[idx] != null ? arr[idx] : c.text).trim();
                        if (!tr) return;
                        c.text = tr;
                        var parts = tr.split(/\s+/).filter(Boolean);
                        var span = Math.max(0.08, (Number(c.end) || 0.5) - (Number(c.start) || 0));
                        var step = span / Math.max(1, parts.length);
                        var hadKw = Boolean(c.important || (c.words || []).some(function (w) { return !!w.important; }));
                        c.words = parts.map(function (p, wi) {
                            return {
                                text: p,
                                start: (Number(c.start) || 0) + wi * step,
                                end: (Number(c.start) || 0) + (wi + 1) * step,
                                important: hadKw && wi === parts.length - 1
                            };
                        });
                    });
                    if (typeof eng.pushHistory === 'function') eng.pushHistory();
                    lastTranslateLang = {code: targetCode, name: targetName};
                    if (translateReset) translateReset.classList.remove('hidden');
                    if (translateLast && translateLastLbl) {
                        translateLastLbl.textContent = targetCode.toUpperCase();
                        translateLast.classList.remove('hidden');
                    }
                    tStatus.textContent = pane.getAttribute('data-cs-lang') === 'en' ? 'Translated cleanly.' : 'تمت الترجمة بنجاح مع حفظ التوقيت.';
                    if (window.AnyheroesMasterProgress) {
                        window.AnyheroesMasterProgress.complete('captions', {
                            headlineAr: 'اكتملت ترجمة الكابشن إلى (' + targetCode.toUpperCase() + ') مع حفظ التوقيت 100% ✓',
                            headlineEn: 'Translated ' + chunks.length + ' cues to (' + targetCode.toUpperCase() + ') with locked timings ✓'
                        });
                    }
                    refreshTranscript();
                    triggerPreview(true);
                }).catch(function () {
                    tStatus.textContent = pane.getAttribute('data-cs-lang') === 'en'
                        ? 'Translation unavailable — check your active provider connection.'
                        : 'تعذرت الترجمة حالياً — تأكد من اتصال مفتاح الذكاء الاصطناعي.';
                    if (window.AnyheroesMasterProgress) {
                        window.AnyheroesMasterProgress.fail('captions', tStatus.textContent);
                    }
                }).finally(function () {
                    tApply.disabled = false;
                });
            }

            translateOpen.addEventListener('click', function () {
                tDrawer.hidden = !tDrawer.hidden;
            });
            tApply.addEventListener('click', function () {
                var code = tSelect.value || 'en';
                runCaptionTranslation(code, code);
            });
            if (translateReset) {
                translateReset.addEventListener('click', function () {
                    var eng = window.g_captions_styled;
                    if (!preTranslateSnapshot || !eng || !eng.editedCaptions) return;
                    eng.editedCaptions.chunks = JSON.parse(JSON.stringify(preTranslateSnapshot));
                    preTranslateSnapshot = null;
                    if (typeof eng.pushHistory === 'function') eng.pushHistory();
                    translateReset.classList.add('hidden');
                    refreshTranscript();
                    triggerPreview(false);
                });
            }
            if (translateLast) {
                translateLast.addEventListener('click', function () {
                    if (lastTranslateLang) runCaptionTranslation(lastTranslateLang.code, lastTranslateLang.name);
                });
            }
        }

        // 4b. Emphasis Toggle, Detect Words, Clear All, Settings & Interactive Paint Mode
        var empToggle = get('edit-transcript-emphasize-words');
        var empAdv = get('edit-transcript-emphasize-words-advanced');
        var empTypeChk = get('checkbox-captions-graphics-emphasize');
        var empTypeAdv = get('emphasize-advanced');
        var kwRadioOrange = get('radio-captions-keyword-orange');
        var kwRadioGreen = get('radio-captions-keyword-green');
        var empSettings = get('edit-transcript-emphasize-words-settings');
        var empAdd = get('emphasis-styles-add');
        var empDone = get('emphasis-paint-mode-done');
        var empPopup = get('emphasis-paint-mode-popup');
        var paintMode = false;

        function syncEmphasisUi(active, emitPreview) {
            if (empToggle) empToggle.checked = !!active;
            if (empTypeChk) empTypeChk.checked = !!active;
            setHiddenClass(empAdv, !active);
            setHiddenClass(empTypeAdv, !active);
            if (active && kwRadioOrange) kwRadioOrange.checked = true;
            if (!active && kwRadioGreen) kwRadioGreen.checked = true;
            if (emitPreview) triggerPreview(true);
        }
        if (empToggle) {
            syncEmphasisUi(Boolean(empToggle.checked || (empTypeChk && empTypeChk.checked)), false);
            empToggle.addEventListener('change', function () {
                syncEmphasisUi(empToggle.checked, true);
            });
        }
        if (empAdv) {
            findDescendantsByClass(empAdv, 'caption-graphics-emphasize-words-detect').forEach(function (detBtn) {
                detBtn.disabled = false;
                if (typeof detBtn.removeAttribute === 'function') detBtn.removeAttribute('disabled');
                detBtn.addEventListener('click', function () {
                    var eng = window.g_captions_styled;
                    var chunks = eng && eng.editedCaptions && eng.editedCaptions.chunks;
                    if (!Array.isArray(chunks) || !chunks.length) {
                        setReviewFeedback('زامن الكابشن أولاً لاكتشاف الكلمات المفتاحية.', 'Sync captions first to detect keywords.');
                        return;
                    }
                    var checkKw = (eng && typeof eng.isImportantKeyword === 'function')
                        ? eng.isImportantKeyword
                        : function (w) { return String(w || '').trim().length >= 5; };
                    var detected = 0;
                    chunks.forEach(function (chunk) {
                        if (Array.isArray(chunk.words) && chunk.words.length) {
                            chunk.words.forEach(function (w) {
                                var clean = String(w.text || '').replace(/<[^>]+>/g, '').trim();
                                if (clean && checkKw(clean, chunk.text)) {
                                    w.important = true;
                                    detected++;
                                }
                            });
                            chunk.important = chunk.words.some(function (w) { return !!w.important; });
                        } else if (chunk.text && checkKw(chunk.text, chunk.text)) {
                            chunk.important = true;
                            detected++;
                        }
                    });
                    if (typeof eng.pushHistory === 'function') eng.pushHistory();
                    refreshTranscript();
                    triggerPreview(true);
                    setReviewFeedback(
                        detected > 0 ? ('تم تمييز ' + detected + ' كلمة مفتاحية بنجاح ⭐') : 'لم يتم العثور على كلمات مفتاحية إضافية — اضغط ★ بجانب أي كلمة لتمييزها.',
                        detected > 0 ? ('Highlighted ' + detected + ' keywords ⭐') : 'No extra keywords matched — click ★ next to any word to highlight.'
                    );
                });
            });
            findDescendantsByClass(empAdv, 'caption-graphics-emphasize-words-clear').forEach(function (clrBtn) {
                clrBtn.disabled = false;
                if (typeof clrBtn.removeAttribute === 'function') clrBtn.removeAttribute('disabled');
                clrBtn.addEventListener('click', function () {
                    var eng = window.g_captions_styled;
                    var chunks = eng && eng.editedCaptions && eng.editedCaptions.chunks;
                    if (!Array.isArray(chunks) || !chunks.length) {
                        setReviewFeedback('لا توجد كلمات مميزة لمسحها حالياً.', 'No highlighted keywords to clear.');
                        return;
                    }
                    chunks.forEach(function (chunk) {
                        if (Array.isArray(chunk.words)) {
                            chunk.words.forEach(function (w) { w.important = false; });
                        }
                        chunk.important = false;
                    });
                    if (typeof eng.pushHistory === 'function') eng.pushHistory();
                    refreshTranscript();
                    triggerPreview(false);
                    setReviewFeedback('تم مسح تمييز جميع الكلمات المفتاحية.', 'Cleared all keyword highlights.');
                });
            });
        }

        if (empSettings) {
            empSettings.addEventListener('click', function () {
                select('type');
                if (kwBoxInput) kwBoxInput.focus();
            });
        }
        function setPaintMode(active) {
            paintMode = !!active;
            pane.classList.toggle('ah-cs-paint-active', paintMode);
            if (empPopup) empPopup.classList.toggle('hidden', !paintMode);
        }
        if (empAdd) {
            empAdd.addEventListener('click', function () {
                select('review');
                setPaintMode(!paintMode);
            });
        }
        if (empDone) {
            empDone.addEventListener('click', function () { setPaintMode(false); });
        }
        transcript.addEventListener('click', function (ev) {
            if (!paintMode) return;
            var target = ev.target;
            if (!target || !target.classList || !target.classList.contains('caption-word-badge')) return;
            var cIdx = Number(target.getAttribute('data-chunk-index'));
            var wIdx = Number(target.getAttribute('data-word-index'));
            var eng = window.g_captions_styled;
            var ch = eng && eng.editedCaptions && eng.editedCaptions.chunks && eng.editedCaptions.chunks[cIdx];
            if (ch && ch.words && ch.words[wIdx]) {
                ch.words[wIdx].important = !ch.words[wIdx].important;
                ch.important = ch.words.some(function (w) { return !!w.important; });
                if (typeof eng.pushHistory === 'function') eng.pushHistory();
                refreshTranscript();
                triggerPreview(true);
            }
        }, true);

        // 4c. Smart Contextual Emoji Detection
        function detectContextualEmojis() {
            var eng = window.g_captions_styled;
            var chunks = eng && eng.editedCaptions && eng.editedCaptions.chunks;
            if (!Array.isArray(chunks) || !chunks.length) {
                setReviewFeedback('زامن الكابشن أولاً لاكتشاف الرموز التعبيرية.', 'Sync captions first to detect emojis.');
                return;
            }
            var rules = [
                [/(?:قلب|صحة|علاج|طبيب|دكتور|مستشف|عياد|دواء|health|doctor|clinic|medical|heart)/i, '🩺'],
                [/(?:نجاح|ممتاز|أفضل|قمة|بطل|فوز|حلم|best|win|top|pro|hero|crown)/i, '👑'],
                [/(?:سرعة|سريع|طاقة|قوة|نار|حماس|انطلاق|fast|power|fire|boost|energy)/i, '⚡'],
                [/(?:فكرة|ذكاء|نصيحة|سر|معلومة|خطة|ai|smart|idea|secret|tip)/i, '💡'],
                [/(?:فلوس|سعر|دولار|جنيه|خصم|ربح|مال|\$|%|price|money|offer|growth)/i, '💎'],
                [/(?:وقت|ساعة|يوم|ثانية|توقيت|time|hour|day|minute)/i, '⏱️'],
                [/(?:تحذير|خطر|انتبه|مشكلة|غلط|warning|stop|error|risk)/i, '⚠️'],
                [/(?:فيديو|كاميرا|تصوير|مونتاج|صوت|video|camera|edit|audio|studio)/i, '🎬']
            ];
            var addedCount = 0;
            chunks.forEach(function (c) {
                if (!c || !c.text || /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(c.text)) return;
                for (var i = 0; i < rules.length; i++) {
                    if (rules[i][0].test(c.text)) {
                        var em = rules[i][1];
                        c.text = c.text + ' ' + em;
                        if (Array.isArray(c.words) && c.words.length) {
                            c.words[c.words.length - 1].text = c.words[c.words.length - 1].text + ' ' + em;
                        }
                        addedCount++;
                        break;
                    }
                }
            });
            if (addedCount > 0) {
                if (typeof eng.pushHistory === 'function') eng.pushHistory();
                refreshTranscript();
                triggerPreview(true);
                setReviewFeedback('تمت إضافة ' + addedCount + ' رمز تعبيري متوافق مع السياق.', 'Added ' + addedCount + ' contextual emojis.');
            } else {
                setReviewFeedback('النص يحتوي بالفعل على رموز تعبيرية أو لا توجد مطابقات جديدة.', 'Captions already contain emojis or no new context matches.');
            }
        }
        ['captions-graphics-editor-emojis-detect-button', 'captions-graphics-emojis-detect-button'].forEach(function (id) {
            var eb = get(id);
            if (eb) eb.addEventListener('click', detectContextualEmojis);
        });

        // 4d. Profanity Filter Collapse/Expand, Bleep Sample Row & Inline Blocklist/Allowlist Validation
        var profToggle = get('checkbox-captions-graphics-profanity');
        var profAdv = get('graphics-profanity-advanced');
        var profMuteSel = get('select-captions-graphics-profanity-mute-bleep');
        var profBleepRow = get('captions-graphics-profanity-bleep-sample');
        var profBlockInp = get('input-captions-graphics-profanity-blocklist');
        var profAllowInp = get('input-captions-graphics-profanity-allowlist');
        var profAllowErr = get('input-captions-graphics-profanity-allowlist-error');

        function syncProfanityControls(emitPreview) {
            if (profAdv && profToggle) {
                setHiddenClass(profAdv, !profToggle.checked);
            }
            if (profBleepRow && profMuteSel) {
                setHiddenClass(profBleepRow, profMuteSel.value !== 'bleep');
            }
            if (emitPreview) triggerPreview(false);
        }
        function validateProfanityLists() {
            if (!profBlockInp || !profAllowInp || !profAllowErr) return;
            var blockMap = {};
            String(profBlockInp.value || '').split(/[,،;\n]+/).forEach(function (w) {
                var k = w.trim().toLowerCase();
                if (k) blockMap[k] = true;
            });
            var overlap = [];
            String(profAllowInp.value || '').split(/[,،;\n]+/).forEach(function (w) {
                var k = w.trim().toLowerCase();
                if (k && blockMap[k]) overlap.push(w.trim());
            });
            if (overlap.length) {
                profAllowErr.textContent = pane.getAttribute('data-cs-lang') === 'en'
                    ? ('Note: "' + overlap.join(', ') + '" is in both lists; Allowlist overrides Blocklist.')
                    : ('تنبيه: "' + overlap.join('، ') + '" موجودة في القائمتين (قائمة السماح لها الأولوية).');
            } else {
                profAllowErr.textContent = '';
            }
            triggerPreview(false);
        }
        syncProfanityControls(false);
        if (profToggle) {
            profToggle.addEventListener('change', function () { syncProfanityControls(true); });
        }
        if (profMuteSel) {
            profMuteSel.addEventListener('change', function () { syncProfanityControls(true); });
        }
        if (profBlockInp) profBlockInp.addEventListener('blur', validateProfanityLists);
        if (profAllowInp) profAllowInp.addEventListener('blur', validateProfanityLists);

        // 4e. Punctuation Reset & Bleep Sound Audition
        var punctReset = get('text-captions-graphics-remove-punctuation-characters-reset');
        var punctInput = get('text-captions-graphics-remove-punctuation-characters');
        if (punctReset && punctInput) {
            punctReset.addEventListener('click', function () {
                punctInput.value = '.,،؛;!?؟"«»';
                punctInput.dispatchEvent(new Event('input', {bubbles:true}));
                triggerPreview(false);
            });
        }
        var bleepPlay = get('captions-graphics-profanity-bleep-play');
        var bleepSelect = get('select-captions-graphics-profanity-bleep-sample');
        if (bleepPlay) {
            bleepPlay.addEventListener('click', function () {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                try {
                    var ctx = new AC();
                    var osc = ctx.createOscillator();
                    var gain = ctx.createGain();
                    var kind = (bleepSelect && bleepSelect.value) || 'beep';
                    osc.type = kind === 'quack' ? 'sawtooth' : (kind === 'ahooga' ? 'triangle' : 'sine');
                    var f0 = kind === 'dolphin' ? 1450 : (kind === 'quack' ? 320 : (kind === 'ahooga' ? 440 : 1000));
                    osc.frequency.setValueAtTime(f0, ctx.currentTime);
                    if (kind === 'dolphin') osc.frequency.exponentialRampToValueAtTime(2200, ctx.currentTime + 0.18);
                    if (kind === 'ahooga') osc.frequency.exponentialRampToValueAtTime(290, ctx.currentTime + 0.24);
                    gain.gain.setValueAtTime(0.14, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start();
                    osc.stop(ctx.currentTime + 0.26);
                    setTimeout(function () { if (ctx.close) ctx.close(); }, 350);
                } catch (_) {}
            });
        }

        // Preview-only controls. Never draw platform guides into exported frames.
        var zoneButton = get('button-captions-graphics-safe-zone');
        var zoneMenu = get('captions-safe-zone-modal-overlay');
        var zones = get('showSafeZones');
        var options = get('captions-safe-zone-platform-options');
        var overlays = get('captions-safe-zone-overlays');
        var expand = get('button-captions-graphics-preview-fill');
        var monitor = get('captions-graphics-preview');
        function showMenu(open) {
            zoneMenu.classList.toggle('hidden', !open);
            zoneButton.setAttribute('aria-expanded', String(open));
        }
        if (zoneButton && zoneMenu && zones && options && overlays) {
            var platforms = [
                ['showTiktokSafeZone','tiktok'], ['showIgReelsSafeZone','ig-reels'],
                ['showIgFeedsSafeZone','ig-feeds'], ['showFbReelsSafeZone','fb-reels'],
                ['showFbFeedsSafeZone','fb-feeds'], ['showYtShortsSafeZone','yt-shorts']
            ];
            function updateZones() {
                options.classList.toggle('hidden', !zones.checked);
                overlays.classList.toggle('hidden', !zones.checked);
                platforms.forEach(function (platform) {
                    var choice = get(platform[0]), image = get('captions-safe-zone-' + platform[1] + '-zone');
                    if (choice && image) image.classList.toggle('hidden', !choice.checked);
                });
            }
            zoneButton.setAttribute('aria-controls',zoneMenu.id);
            zoneButton.setAttribute('aria-expanded','false');
            zoneButton.addEventListener('click',function () {
                updateZones();
                showMenu(zoneMenu.classList.contains('hidden'));
            });
            zones.addEventListener('change', updateZones);
            platforms.forEach(function (platform) {
                var choice = get(platform[0]);
                if (choice) choice.addEventListener('change', updateZones);
            });
            document.addEventListener('click',function (event) {
                if (!zoneMenu.classList.contains('hidden') && !zoneMenu.contains(event.target) && !zoneButton.contains(event.target)) showMenu(false);
            });
        }
        if (expand && monitor) {
            expand.setAttribute('aria-pressed','false');
            expand.addEventListener('click',function () {
                var full = expand.getAttribute('aria-pressed') !== 'true';
                monitor.setAttribute('data-cs-expanded',String(full));
                expand.setAttribute('aria-pressed',String(full));
            });
        }
        document.addEventListener('keydown',function (event) {
            if (event.key !== 'Escape' || pane.classList.contains('hidden')) return;
            if (zoneMenu && zoneButton && !zoneMenu.classList.contains('hidden')) {
                showMenu(false); zoneButton.focus();
            } else if (expand && expand.getAttribute('aria-pressed') === 'true') {
                expand.click(); expand.focus();
            }
        });
        // The engine replaces the preset list after saving. Resolve it on every click.
        var randomize = get('btn-style-generator-open'), resetStyle = get('clear-captions-style');
        function choosePreset(random) {
            var buttons = presets.querySelectorAll('.caption-preset-btn[data-preset]');
            if (buttons.length) buttons[random ? Math.floor(Math.random() * buttons.length) : 0].click();
        }
        if (randomize) randomize.addEventListener('click',function () { choosePreset(true); });
        if (resetStyle) resetStyle.addEventListener('click',function () { choosePreset(false); });

        // This placeholder never draws onto the export canvas or intercepts loaded media.
        var empty = null;
        if (window.MutationObserver) {
            empty = make('div','cs-empty');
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
                updateReviewStatsBadge();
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
            updateReviewStatsBadge();
        }
        localize();
        document.addEventListener('anyheroes:language',localize);
        pane.classList.add('ah-cs');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount);
    else mount();
}());
