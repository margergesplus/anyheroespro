'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('plugin/index.html');
const main = read('plugin/js/main.js');
const pane = html.slice(html.lastIndexOf('<div', html.indexOf('id="tabSuperAnyheroespro"')), html.lastIndexOf('<div', html.indexOf('id="tabAnyheroesproMaster1"')));
const modes = ['autonomous_ai', 'interactive_review', 'anyheroespro_magic', 'clean_chronological', 'smart_multi_clip',
    'guest_only_story', 'event_multi_speaker', 'director_cut_v8', 'conference_voiceprint_chef', 'any_heroes_super_pro'];
const all = el => [el, ...el.children.flatMap(all)];
const withClass = (el, cls) => all(el).filter(n => n.classList.contains(cls));

// Small DOM surface for the actual Super markup. No CEP scripts, resources or host access.
class El extends EventTarget {
    constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.className = ''; this.style = {}; }
    get classList() { return { contains: k => this.className.split(/\s+/).includes(k), add: k => { this.className += ' ' + k; } }; }
    get firstElementChild() { return this.children[0]; }
    get lastElementChild() { return this.children.at(-1); }
    get nextElementSibling() { const a = this.parentElement.children; return a[a.indexOf(this) + 1]; }
    get textContent() { return (this.text || '') + this.children.map(n => n.textContent).join(''); }
    set textContent(value) { this.text = value; this.children = []; }
    insertBefore(el, ref) {
        const p = el.parentElement;
        if (p) p.children.splice(p.children.indexOf(el), 1);
        el.parentElement = this;
        this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, el);
        return el;
    }
    appendChild(el) { return this.insertBefore(el, null); }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    closest(t) { return this.tagName === t.toUpperCase() ? this : this.parentElement?.closest(t); }
    querySelectorAll(t) { return all(this).filter(n => t === 'input[name="superAnyheroesproWorkflowMode"]' ? n.name === 'superAnyheroesproWorkflowMode' : n.tagName === t.toUpperCase()); }
    querySelector(t) { return this.querySelectorAll(t)[0]; }
}
function parse(markup) {
    const root = new El('main');
    let node = root;
    for (const [, tag, attrs = '', end, text] of markup.matchAll(/<!--[\s\S]*?-->|<([a-z][\w-]*)(\s[^>]*)?>|<\/([a-z][\w-]*)>|([^<]+)/ig)) {
        if (text) { node.text = (node.text || '') + text.trim(); continue; }
        if (end) { if (node.tagName === end.toUpperCase()) node = node.parentElement; continue; }
        if (!tag) continue;
        const el = node.appendChild(new El(tag));
        for (const [, k, v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) {
            el.setAttribute(k, v);
            if (['id','value','name'].includes(k)) el[k] = v;
        }
        if (tag === 'input') el.checked = /\schecked\b/.test(attrs);
        if (!attrs.endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/.test(tag)) node = el;
    }
    return root;
}
function setup(lang = 'ar') {
    const root = parse(pane);
    const byId = id => all(root).find(n => n.id === id);
    const radios = () => root.querySelectorAll('input[name="superAnyheroesproWorkflowMode"]');
    const changes = [];
    const images = [];
    const observers = new Map();
    const document = Object.assign(new EventTarget(), {documentElement:{lang}, readyState: 'complete', createElement: tag => new El(tag), getElementById: byId});
    function language(lang) {
        document.documentElement.lang = lang;
        document.dispatchEvent(Object.assign(new Event('anyheroes:language'), {detail: {lang}}));
    }
    const window = {
        Image: class { constructor() { images.push(this); } },
        MutationObserver: class { constructor(fn) { this.fn = fn; } observe(el) { observers.set(el, this.fn); } }
    };
    function inject8() {
        // Parse the two literal HTML fragments the host injects between modes 7 & 9.
        const before = byId('superAnyheroesproModeCardConferenceChef');
        for (const name of ['card8','panel8']) {
            const source = main.split(`${name}.innerHTML =`)[1].split("';")[0] + "'";
            const markup = [...source.matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g,"'")).join('');
            const tag = name === 'card8' ? 'label' : 'div';
            const id = main.split(`${name}.id = '`)[1].split("'")[0];
            before.parentElement.insertBefore(parse(`<${tag} id="${id}">${markup}</${tag}>`).firstElementChild, before);
        }
        observers.get(before.parentElement)?.();
    }
    function mount() {
        const file = 'plugin-src/js/super-studio.js';
        if (fs.existsSync(path.join(__dirname, '..', file))) vm.runInNewContext(read(file), {window, document});
    }
    function select(value, event) {
        for (const radio of radios()) radio.checked = radio.value === value;
        if (event) radios().find(r => r.checked).dispatchEvent(new Event(event));
    }
    return {window, root, byId, radios, changes, observers, images, inject8, mount, select, language};
}

test('all ten original radios retain labels, handlers and native descriptions, including runtime mode 8', () => {
    const s = setup(); s.inject8();
    const original = s.radios();
    const labels = original.map(r => r.closest('label'));
    const descriptions = labels.map(l => l.lastElementChild.textContent);
    assert.deepEqual(original.map(r => r.value), modes);
    original.forEach(r => r.addEventListener('change', () => s.changes.push(r.value)));
    s.mount(); s.mount();
    assert.equal(withClass(s.root,'ahs-face').length, 10);
    assert.equal(s.radios().length, 10);
    assert.equal(s.radios().find(r => r.checked).value, 'conference_voiceprint_chef');
    assert.deepEqual(s.changes, []);
    const views = new Set();
    s.radios().forEach((radio, i) => {
        const label = radio.closest('label');
        assert.equal(radio, original[i]); assert.equal(label, labels[i]);
        assert.equal(label.getAttribute('data-ah-mode'), modes[i]);
        assert.match(radio.getAttribute('aria-label'), /[ء-ي]/);
        views.add(withClass(label,'ahs-art')[0].innerHTML);
        s.select(radio.value, 'change');
        const info = withClass(s.root,'ahs-info').filter(n => !n.hidden);
        assert.equal(info.length, 1);
        assert.ok(info[0].textContent.includes(descriptions[i]), radio.value);
        assert.ok(info[0].querySelector('details'));
    });
    assert.deepEqual(s.changes, modes);
    assert.equal(views.size, 10);
});

test('late insertion, input and native workflow updates follow checked state without fabricating a default', () => {
    const s = setup(); s.mount(); s.inject8();
    const current = () => withClass(s.root, 'ahs-info').filter(n => !n.hidden).map(n => n.getAttribute('data-ah-info'));
    assert.equal(withClass(s.root, 'ahs-art').length, 10);
    s.select('director_cut_v8', 'input'); assert.deepEqual(current(), ['director_cut_v8']);
    assert.ok(s.byId('superAnyheroesproOption8Panel').closest('details'));
    s.select('guest_only_story'); s.observers.get(s.byId('superAnyheroesproWorkflowBadge'))();
    assert.deepEqual(current(), ['guest_only_story']);
    s.select(null); s.observers.get(s.byId('superAnyheroesproWorkflowBadge'))();
    assert.deepEqual(current(), []);
});

test('each radio explains its purpose before selection and points to its own current summary', () => {
    const s = setup(); s.mount(); s.inject8();
    const hints = new Set();
    for (const radio of s.radios()) {
        const card = radio.closest('label');
        const hint = s.byId(radio.getAttribute('aria-describedby'));
        assert.ok(hint && hint.closest('label') === card, radio.value);
        assert.match(hint.textContent, /[\p{Script=Arabic}\p{M}]+\s+[\p{Script=Arabic}\p{M}]+/u);
        assert.notEqual(hint.textContent, withClass(card, 'ahs-title')[0].textContent);
        hints.add(hint.textContent);
        s.select(radio.value, 'input');
        const summary = s.byId(radio.getAttribute('aria-controls'));
        assert.equal(summary.getAttribute('data-ah-info'), radio.value);
        assert.equal(summary.hidden, false);
        assert.equal(withClass(summary, 'ahs-selected')[0].textContent, withClass(card, 'ahs-title')[0].textContent);
        assert.ok(withClass(summary, 'ahs-description')[0].textContent.length > hint.textContent.length);
    }
    assert.equal(hints.size, 10);
});

test('refresh preserves the current disclosure but switching away collapses it, including mode 8', () => {
    const s = setup(); s.mount(); s.inject8();
    s.select('director_cut_v8', 'input');
    const details = s.byId('superAnyheroesproOption8Panel').closest('details');
    details.open = true;
    s.observers.get(s.byId('superAnyheroesproWorkflowBadge'))();
    assert.equal(details.open, true);
    s.select('guest_only_story', 'change');
    assert.equal(details.open, false);
    s.select('director_cut_v8', 'change');
    assert.equal(details.open, false);
});

// Only the browser provides radio activation and a host tab switcher in production.
function navigation(s) {
    const tabs = [], started = [];
    s.window.switchTab = id => {
        tabs.push(id);
        const pane = s.byId(id);
        pane.className = pane.className.replace(/\bhidden\b/g, '');
    };
    for (const button of s.root.querySelectorAll('button')) button.click = () => started.push(button.id);
    for (const radio of s.radios()) {
        radio.click = () => s.select(radio.value, 'change');
        radio.addEventListener('change', () => s.changes.push(radio.value));
    }
    return {tabs, started};
}

test('openMode navigates and activates the existing radio once without starting any work', () => {
    const s = setup(); s.mount(); s.inject8();
    const {tabs, started} = navigation(s);
    assert.equal(typeof s.window.AnyheroesStudio?.openMode, 'function');
    for (const id of modes) {
        assert.equal(s.window.AnyheroesStudio.openMode(id), true, id);
        assert.deepEqual(s.radios().filter(r => r.checked).map(r => r.value), [id]);
        assert.equal(withClass(s.root, 'ahs-info').find(n => !n.hidden).getAttribute('data-ah-info'), id);
    }
    assert.equal(s.window.AnyheroesStudio.openMode('any_heroes_super_pro'), true);
    assert.equal(tabs[0], 'tabSuperAnyheroespro');
    assert.deepEqual(s.changes, modes);
    assert.deepEqual(started, []);
});

test('openMode refuses unknown, unavailable and disabled modes before changing tabs or selection', () => {
    const s = setup(); s.mount();
    assert.equal(typeof s.window.AnyheroesStudio?.openMode, 'function');
    const {openMode} = s.window.AnyheroesStudio;
    assert.equal(openMode('autonomous_ai'), false); // No native navigation available.
    const {tabs} = navigation(s);
    s.radios()[0].disabled = true;
    for (const id of [null, 1, ['guest_only_story'], 'toString', 'director_cut_v8', 'autonomous_ai', 'Guest Focus', 'guest_only_story ']) {
        assert.equal(openMode(id), false);
    }
    assert.deepEqual(tabs, []);
    assert.deepEqual(s.changes, []);
    s.window.switchTab = () => { throw new Error('navigation unavailable'); };
    assert.equal(openMode('guest_only_story'), false);
    s.window.switchTab = () => {}; // The host did not open the pane.
    assert.equal(openMode('guest_only_story'), false);
    assert.deepEqual(s.radios().filter(r => r.checked).map(r => r.value), ['conference_voiceprint_chef']);
});

test('artwork waits for the correct aspect and keeps stable positions across deferred injection', () => {
    const s = setup(); s.mount();
    const art = () => withClass(s.root, 'ahs-art').map(n => n.style.backgroundPosition);
    assert.equal(art()[7], '75% 100%'); // #9 still occupies the ninth slot before #8 is injected.
    const image = s.images[0];
    assert.equal(image.src, 'assets/anyheroespro-modes.png');
    Object.assign(image, {naturalWidth: 800, naturalHeight: 800}); image.onload();
    assert.equal(withClass(s.root, 'ahs-illustrated').length, 0);
    Object.assign(image, {naturalWidth: 1600, naturalHeight: 640}); image.onload();
    assert.equal(withClass(s.root, 'ahs-illustrated').length, 1);
    s.inject8();
    assert.deepEqual(art(), ['0% 0%','25% 0%','50% 0%','75% 0%','100% 0%', '0% 100%','25% 100%','50% 100%','75% 100%','100% 100%']);
});

test('native actions stay concise after host updates while progress text and disabled states survive', () => {
    const s = setup();
    const actions = ['Master1ClickBtn', 'AnalyzeBtn', 'ExecuteCutBtn', 'RestoreTimelineBtn'].map(key => s.byId('superAnyheroespro' + key));
    const [master, analyze, execute] = actions;
    const label = master.lastElementChild;
    execute.disabled = true;
    s.mount();
    const bar = withClass(s.root, 'ahs-actions')[0];
    assert.ok(bar);
    assert.deepEqual(bar.querySelectorAll('button').map(b => b.id), actions.map(b => b.id));
    assert.equal(master.lastElementChild, label);
    assert.equal(execute.disabled, true);
    assert.ok(actions.every(b => b.textContent.length < 38 && b.title));
    for (const [button, node, text] of [[master,label,'GUEST-ONLY & BRIEF 1-CLICK: عزل الضيف وحذف المحاور'],
        [analyze,analyze,'🎙️ 1. عزل المتحدث الرئيسي وحذف المحاور وبناء القصة من الكابشن']]) {
        const caption = node.textContent;
        node.textContent = text;
        s.observers.get(button)();
        assert.equal(node.textContent, caption);
        assert.equal(button.title, text);
        node.textContent = 'جاري تحليل الحوار…';
        s.observers.get(button)();
        assert.equal(node.textContent, 'جاري تحليل الحوار…');
    }
    for (const key of ['CancelWrap', '3dProgressContainer', 'ReviewCaptionsBar', 'TimelinePlanContainer']) {
        assert.ok(!all(bar).includes(s.byId('superAnyheroespro' + key)), key);
    }
});

test('studio switches English and Arabic in place, including late mode 8, tips, actions and settings', () => {
    const s = setup('en'); s.mount(); s.inject8();
    const grid = withClass(s.root, 'ahs-grid')[0];
    const caption = s.byId('superAnyheroesproCaptionBriefInput');
    const model = s.byId('superAnyheroesproActiveModelBadge');
    const original = s.radios();
    const brief = 'إجابة الضيف • my own words';
    caption.value = brief;
    s.select('director_cut_v8', 'change');
    const details = s.byId('superAnyheroesproOption8Panel').closest('details');
    details.open = true;
    const analyze = s.byId('superAnyheroesproAnalyzeBtn');
    const ar = /[ء-ي]/;
    assert.equal(grid.dir, 'ltr');
    for (const lang of ['en','ar','en']) {
        s.language(lang);
        const english = lang === 'en';
        assert.equal(grid.dir, english ? 'ltr' : 'rtl');
        assert.equal(ar.test(grid.getAttribute('aria-label')), !english);
        for (const cls of ['ahs-title','ahs-hint','ahs-description','ahs-selected','ahs-heading','ahs-summary']) {
            const labels = withClass(s.root, cls);
            assert.ok(labels.length, cls);
            for (const el of labels) assert.equal(ar.test(el.textContent), !english, `${cls}: ${el.textContent}`);
        }
        for (const radio of s.radios()) {
            assert.equal(ar.test(radio.getAttribute('aria-label')), !english);
            assert.equal(ar.test(radio.closest('label').title), !english);
        }
        for (const button of withClass(s.root, 'ahs-actions')[0].querySelectorAll('button')) {
            assert.equal(ar.test(button.textContent), !english);
            assert.equal(ar.test(button.title), !english);
        }
        assert.equal(caption.value, brief);
        assert.equal(s.byId('superAnyheroesproActiveModelBadge'), model);
        assert.equal(details.open, true);
        assert.equal(original[7].checked, true);
        assert.ok(s.radios().every((r,i) => r === original[i]));
    }
    analyze.textContent = '🎙️ 1. عزل المتحدث الرئيسي وحذف المحاور وبناء القصة من الكابشن';
    s.observers.get(analyze)();
    assert.doesNotMatch(analyze.textContent + analyze.title, ar);
    analyze.textContent = 'Working…'; s.language('ar');
    assert.equal(analyze.textContent, 'Working…');
});

test('actions already translated by the static shell can still switch languages with accurate tooltips', () => {
    const dictionary = JSON.parse(read('plugin-src/locales/super.json').replace(/^\uFEFF/, ''));
    for (const start of ['ar','en']) {
        const s = setup(start);
        s.window.AnyheroesLabels = {super:dictionary};
        const buttons = ['Master1ClickBtn','AnalyzeBtn','ExecuteCutBtn','RestoreTimelineBtn'].map(key => s.byId('superAnyheroespro' + key));
        for (const button of buttons) {
            const target = button.lastElementChild || button;
            const row = dictionary.find(([source]) => source === target.textContent.trim());
            assert.ok(row, button.id);
            target.textContent = row[start === 'en' ? 2 : 1];
        }
        s.mount();
        for (const lang of [start, start === 'en' ? 'ar' : 'en']) {
            s.language(lang);
            for (const b of buttons) {
                assert.ok(b.title && b.textContent.length < 38, b.id);
                assert.equal(/[ء-ي]/.test(b.textContent), lang === 'ar', b.id);
                assert.equal(/[ء-ي]/.test(b.title), lang === 'ar', b.id);
            }
        }
    }
});

test('trusted competing actions and mode navigation stop while busy; internal calls and Stop are unaffected', () => {
    const s = setup();
    const pane = s.byId('tabSuperAnyheroespro');
    // The Node DOM fixture cannot manufacture a trusted click or bubble it from the button.
    let guard;
    pane.addEventListener = (type, fn, capture) => { if (type === 'click' && capture) guard = fn; };
    s.mount(); navigation(s);
    const hud = s.byId('superAnyheroespro3dProgressContainer');
    const cancel = s.byId('superAnyheroesproCancelWrap');
    const click = (target, isTrusted = true) => {
        let prevented = false, stopped = false;
        guard({target,isTrusted,preventDefault(){ prevented = true; },stopImmediatePropagation(){ stopped = true; }});
        return prevented && stopped;
    };
    assert.equal(typeof guard, 'function');
    hud.style.display = cancel.style.display = 'block';
    for (const key of ['Master1ClickBtn','AnalyzeBtn','ExecuteCutBtn','RestoreTimelineBtn','GenerateMarketingBtn']) {
        const button = s.byId('superAnyheroespro' + key);
        assert.equal(click(button.lastElementChild || button), true, key);
        assert.equal(click(button, false), false, key);
        assert.ok(!button.disabled, key);
    }
    assert.equal(click(s.byId('superAnyheroesproCancelBtn')), false);
    assert.equal(s.window.AnyheroesStudio.openMode('guest_only_story'), false);
    const restore = s.byId('superAnyheroesproRestoreTimelineBtn');
    s.byId('superAnyheroespro3dStageTitle').textContent = 'Step 5 complete';
    assert.equal(click(restore), false); // Analysis-only completion can precede cleanup.
    cancel.style.display = 'none'; // Finished HUD remains on screen.
    assert.equal(click(restore), false);
    const standalone = s.byId('runStandaloneCleanEnhanceVoiceSbBtn');
    standalone.disabled = true; assert.equal(click(restore), true);
    standalone.disabled = false; assert.equal(click(restore), false);
    assert.equal(s.window.AnyheroesStudio.openMode('guest_only_story'), true);
});

test('settings fold in place; work, session and review actions stay available', () => {
    const s = setup(); s.inject8();
    const before = all(s.root).filter(n => n.id);
    s.mount();
    for (const el of before) assert.equal(s.byId(el.id), el, el.id);
    for (const key of ['ModelSelect','MasterMode','CleanEnhanceVoiceCheck','DurationCardsGrid','CapModeOriginal']) {
        assert.ok(s.byId('superAnyheroespro' + key).closest('details'), key);
    }
    for (const key of ['Master1ClickBtn','ExecuteCutBtn','AnalyzeBtn','ReviewCaptionsBar','SessionCacheBanner','RestoreTimelineBtn', 'StoryIntegrityBanner']) {
        assert.ok(!s.byId('superAnyheroespro' + key).closest('details'), key);
    }
    for (const id of ['anyheroesproCleanVoiceTelemetrySb','anyheroesproPreDeliveryAuditPanelSb']) {
        assert.ok(!s.byId(id).closest('details'), id);
        assert.ok(s.byId(id).classList.contains('hidden'), id);
    }
});

test('studio instrument cards preserve the ten native intents with no character bodies or duplicated illustration IDs',()=>{
 const s=setup();s.inject8();s.mount();
 const titles=withClass(s.root,'ahs-title').map(t=>t.textContent);
 assert.deepEqual(titles,['النسخة الأولى','غرفة المراجعة','خلاصة القصة','تنقية الحوار','توليف اللقطات','صوت الضيف','أصوات الحدث','السرد الوثائقي','منصّة المؤتمر','الإخراج المتكامل']);
 const icons=withClass(s.root,'ahs-art');assert.equal(icons.length,10);
 icons.forEach((el,i)=>{assert.doesNotMatch(el.innerHTML,/ahs-mask|ah-glove|ah-visor|ah-torso|ah-head/);assert.match(el.innerHTML,/viewBox="0 0 48 48"/);assert.equal(el.getAttribute('data-instrument'),String(i+1));});
 const css=read('plugin-src/css/super-studio.css');assert.match(css,/prefers-reduced-motion/);assert.match(css,/\.ah-motion-off/);assert.doesNotMatch(css,/ahs-fly|ahs-nod|ahs-wave|infinite/);
 for(const mode of modes)assert.ok(css.includes('[data-ah-mode="'+mode+'"]'),mode);
});
