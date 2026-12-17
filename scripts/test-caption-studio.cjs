'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the shipped markup without loading any host scripts, audio, or network resources.
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('plugin/index.html');
const panel = html.slice(html.lastIndexOf('<div', html.indexOf('id="tabAddCaptions"')), html.indexOf('id="resultSection"'));
const source = path.join(__dirname, '../plugin-src/js/caption-studio.js');
function mount(input = panel, lang = 'ar') {
    const ids = {}, observed = new Map();
    const byId = id => ids[id];
    class Element extends EventTarget {
        constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.style = {}; }
        get firstElementChild() { return this.children[0]; }
        get lastElementChild() { return this.children.at(-1); }
        get classList() { return {
            contains: x => (this.className || '').split(/\s+/).includes(x),
            add: x => { this.className = (this.className || '') + ' ' + x; }
        }; }
        setAttribute(k,v) { this.attrs[k] = String(v); if (k === 'class') this.className = v; if (k === 'id') { this.id = v; ids[v] = this; } }
        getAttribute(k) { return this.attrs[k] ?? null; }
        insertBefore(el, ref) { el.parentElement = this; this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, el); return el; }
        appendChild(el) { return this.insertBefore(el, null); }
        contains(el) { return el === this || !!(el && this.contains(el.parentElement)); }
        focus() { document.activeElement = this; }
        click() { this.dispatchEvent(new Event('click')); }
    }
    const document = Object.assign(new EventTarget(), {
        documentElement:{lang}, readyState:'complete', createElement:t=>new Element(t), getElementById:byId
    });
    let root = new Element('main');
    for (const [,tag,attrs='',end] of input.matchAll(/<!--[\s\S]*?-->|<([a-z][\w-]*)(\s[^>]*)?>|<\/([a-z][\w-]*)>/ig)) {
        if (end) { if (root.tagName === end.toUpperCase()) root = root.parentElement; continue; }
        if (!tag) continue;
        const node = root.appendChild(new Element(tag));
        for (const [,k,,v] of attrs.matchAll(/([\w-]+)=(["'])(.*?)\2/g)) node.setAttribute(k,v);
        if (!attrs.endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/.test(tag)) root = node;
    }
    let chats = 0;
    const window = {
        AnyheroesChatPro:{open(){ chats++; }}, g_captions_styled:{editedCaptions:{chunks:[]}},
        MutationObserver:class { constructor(fn) { this.fn=fn; } observe(el){ observed.set(el,this.fn); } }
    };
    const run = () => vm.runInNewContext(fs.existsSync(source) ? fs.readFileSync(source,'utf8') : '', {window, document});
    const native = {...ids};
    run();
    return {byId, native, run, window, document, chats:()=>chats, update:id=>observed.get(byId(id))()};
}
function group(el) {
    while (el && !el.getAttribute('data-cs-part')) el = el.parentElement;
    return el?.getAttribute('data-cs-part');
}

test('every inspector route reaches the native controls without reinitializing values or firing host actions', () => {
    const {byId, native, run, chats} = mount();
    const controls = byId('captions-graphics-controls');
    const nav = controls.firstElementChild;
    assert.equal(nav.tagName,'NAV','inspector navigation is available');
    assert.equal(controls.getAttribute('data-cs-view'), 'presets');
    run(); assert.equal(controls.firstElementChild,nav);
    const examples = {
        review:['captions-graphics-review-transcript-text','checkbox-captions-graphics-profanity'],
        presets:['container-caption-graphics-presets','checkbox-captions-adapt'],
        type:['select-captions-arabic-font','checkbox-captions-graphics-box','checkbox-captions-graphics-line-breaks'],
        motion:['checkbox-captions-graphics-animation','checkbox-captions-graphics-wiggle','checkbox-captions-graphics-timing'],
        delivery:['captions-type-container','captions-target-track-container','select-folder-captions']
    };
    assert.equal(nav.children.length,5);
    for (const key of Object.keys(examples)) {
        const button = nav.children.find(b => b.getAttribute('data-cs-route') === key);
        button.click();
        assert.equal(controls.getAttribute('data-cs-view'),key);
        assert.deepEqual(nav.children.filter(b=>b.getAttribute('aria-pressed')==='true'),[button]);
        for (const id of examples[key]) { assert.ok(native[id],id); assert.equal(group(native[id]),key,id); }
    }
    assert.equal(native['range-captions-graphics-horizontal-position'].getAttribute('value'),'50');
    assert.equal(native['button-captions-preview-transcript-stop'].classList.contains('hidden'),true);
    assert.equal(chats(),0);
});

test('empty-state action invokes Chat only when requested; actual transcript changes unmask the native canvas', () => {
    const {byId,chats,window,update} = mount();
    const stage = byId('captions-canvas-container');
    assert.equal(stage.getAttribute('data-cs-empty'),'true');
    stage.lastElementChild.lastElementChild.click(); assert.equal(chats(),1);
    window.g_captions_styled.editedCaptions.chunks.push({text:'صباح الخير'});
    update('captions-graphics-review-transcript-text');
    assert.equal(stage.getAttribute('data-cs-empty'),'false');
    assert.ok(stage.contains(byId('captions-canvas-container-canvas')));
});

test('declines to filter the panel if a required native section is absent', () => {
    const {byId} = mount(panel.replace('id="captions-type-container"',''));
    assert.equal(byId('captions-graphics-controls').getAttribute('data-cs-view'),null);
    assert.ok(!byId('tabAddCaptions').classList.contains('ah-cs'));
});

test('English at startup and live language changes update only inspector chrome, leaving edits and active route intact', () => {
    const {byId, document, chats, window} = mount(panel, 'en');
    const controls = byId('captions-graphics-controls');
    const nav = controls.firstElementChild;
    const ask = byId('captions-canvas-container').lastElementChild.lastElementChild;
    const play = byId('button-captions-preview-transcript-play');
    const switchLang = lang => document.dispatchEvent(Object.assign(new Event('anyheroes:language'), {detail:{lang}}));
    assert.equal(nav.getAttribute('dir'),'ltr');
    assert.equal(nav.children[1].lastElementChild.textContent,'Presets');
    assert.equal(play.getAttribute('aria-label'),'Play preview');
    assert.equal(ask.lastElementChild.textContent,'Open chat');
    nav.children[3].click();
    const words = [{text:'مراجعة | Presets'}];
    window.g_captions_styled.editedCaptions.chunks = words;
    const face = byId('select-captions-arabic-font');
    face.value = 'Cairo';
    switchLang('ar');
    assert.equal(nav.getAttribute('dir'),'rtl');
    assert.equal(nav.getAttribute('aria-label'),'لوحات التحكم بالكابشن');
    assert.deepEqual(nav.children.map(b => b.lastElementChild.textContent),['المراجعة','القوالب','التنسيق','الحركة','التصدير']);
    assert.equal(ask.lastElementChild.textContent,'فتح المحادثة');
    assert.equal(play.getAttribute('aria-label'),'تشغيل المعاينة');
    assert.equal(controls.getAttribute('data-cs-view'),'motion');
    switchLang('en');
    assert.equal(nav.children[3].lastElementChild.textContent,'Motion');
    assert.equal(nav.children[3].getAttribute('aria-pressed'),'true');
    assert.equal(face.value,'Cairo');
    assert.deepEqual(window.g_captions_styled.editedCaptions.chunks,[{text:'مراجعة | Presets'}]);
    assert.equal(chats(),0);
});
