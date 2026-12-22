'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

class MockElement extends EventTarget {
  constructor(tag = 'div', cls = '') {
    super();
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.style = {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; }
    };
    this.disabled = false;
    this.hidden = false;
    this._text = '';
    this.className = cls;
  }
  get textContent() {
    return (this._text || '') + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children = [];
    this._text = String(v ?? '');
  }
  get firstElementChild() { return this.children[0] || null; }
  get firstChild() { return this.children[0] || null; }
  get parentNode() { return this.parentElement || null; }
  get classList() {
    return {
      contains: (x) => (this.className || '').split(/\s+/).includes(x),
      add: (x) => { if (!this.classList.contains(x)) this.className = ((this.className || '') + ' ' + x).trim(); },
      remove: (x) => { this.className = (this.className || '').split(/\s+/).filter((c) => c && c !== x).join(' '); },
      toggle: (x, force) => {
        const on = force === undefined ? !this.classList.contains(x) : !!force;
        if (on) this.classList.add(x); else this.classList.remove(x);
        return on;
      }
    };
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
    if (k === 'class') this.className = String(v);
    if (k === 'hidden') this.hidden = true;
  }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) {
    delete this.attrs[k];
    if (k === 'hidden') this.hidden = false;
  }
  insertBefore(el, ref) {
    if (el.parentElement) el.remove();
    el.parentElement = this;
    const idx = ref ? this.children.indexOf(ref) : -1;
    this.children.splice(idx >= 0 ? idx : this.children.length, 0, el);
    return el;
  }
  appendChild(el) { return this.insertBefore(el, null); }
  remove() {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
      this.parentElement = null;
    }
  }
  contains(el) { return el === this || !!(el && this.contains(el.parentElement)); }
  getClientRects() { return this.hidden ? [] : [{}]; }
  querySelectorAll(sel) {
    const out = [];
    const parts = sel.split(/,\s*/);
    const matches = (node) => parts.some((p) => {
      if (p.startsWith('.')) return node.classList.contains(p.slice(1));
      if (p.startsWith('#')) return node.id === p.slice(1);
      if (p.startsWith('[') && p.endsWith(']')) {
        const m = p.slice(1, -1).split('=');
        const attr = m[0];
        const val = m[1] ? m[1].replace(/^["']|["']$/g, '') : null;
        return val === null ? node.getAttribute(attr) !== null : node.getAttribute(attr) === val;
      }
      return node.tagName.toLowerCase() === p.toLowerCase();
    });
    const walk = (n) => {
      for (const c of n.children) {
        if (matches(c)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  scrollIntoView() {}
}

function mountMasterProgressEnv(lang = 'ar') {
  const ids = {};
  const doc = Object.assign(new EventTarget(), {
    documentElement: Object.assign(new MockElement('html'), { lang, dir: lang === 'en' ? 'ltr' : 'rtl' }),
    readyState: 'complete',
    createElement: (t) => {
      const el = new MockElement(t);
      const origSet = el.setAttribute.bind(el);
      el.setAttribute = (k, v) => {
        origSet(k, v);
        if (k === 'id') ids[String(v)] = el;
      };
      Object.defineProperty(el, 'id', {
        get() { return el._id || ''; },
        set(v) { el._id = String(v); ids[el._id] = el; }
      });
      return el;
    },
    getElementById: (id) => ids[id] || null
  });

  const main = doc.createElement('main');
  for (const m of [1, 2]) {
    const pane = doc.createElement('div');
    pane.id = `tabAnyheroesproMaster${m}`;
    const hero = doc.createElement('div');
    hero.className = 'ah-hero';
    const art = doc.createElement('div');
    art.className = 'ah-art';
    hero.appendChild(art);
    pane.appendChild(hero);

    const card = doc.createElement('section');
    card.className = 'card';
    const body = doc.createElement('div');
    body.className = 'card-body';
    const btn = doc.createElement('button');
    btn.id = `applyAnyheroesproMaster${m}Btn`;
    body.appendChild(btn);
    card.appendChild(body);
    pane.appendChild(card);
    main.appendChild(pane);
  }

  let nowMs = 100000;
  const win = Object.assign(new EventTarget(), {
    Date: { now: () => nowMs },
    setInterval: () => 101,
    clearInterval: () => {},
    requestAnimationFrame: (fn) => fn()
  });

  const code = read('plugin-src/js/master-progress.js');
  vm.runInNewContext(code, {
    window: win,
    document: doc,
    Date: win.Date,
    setInterval: win.setInterval,
    clearInterval: win.clearInterval,
    Event,
    CustomEvent
  });

  return {
    win,
    doc,
    ids,
    advanceClock(ms) { nowMs += ms; }
  };
}

test('Master 1 & Master 2 mount branded 6-stage HUDs, dock hero character during execution, tick ✓ completed stages, and compute elapsed + ETA', () => {
  const css = read('plugin-src/css/master-progress.css');
  assert.match(css, /#0a0b0e|#11141c|#171f30/i, 'Uses official anyheroespro dark surfaces');
  assert.match(css, /#2656d7|#4975eb/i, 'Uses Royal Sapphire primary progress gradient');
  assert.match(css, /#dfbd96/i, 'Uses Championship Bronze accent');

  const env = mountMasterProgressEnv('ar');
  const api = env.win.AnyheroesMasterProgress;
  assert.ok(api, 'window.AnyheroesMasterProgress is exposed');

  for (const m of [1, 2]) {
    const hud = env.ids[`ahpMaster${m}Hud`];
    assert.ok(hud, `Master ${m} HUD mounted`);
    assert.equal(hud.hidden, true, `Master ${m} HUD starts hidden before run`);
    const stageNodes = hud.querySelectorAll('.ahm-stage-node');
    assert.equal(stageNodes.length, 6, `Master ${m} has 6 structured pipeline stages`);
  }

  // Start Master 1 full pipeline run (expected ~12s baseline)
  const pane1 = env.ids.tabAnyheroesproMaster1;
  const hero1 = pane1.querySelector('.ah-hero');
  const slot1 = env.ids.ahpMaster1HeroSlot;

  api.start(1, 'full', { expectedTotalSec: 12 });
  const hud1 = env.ids.ahpMaster1Hud;
  assert.equal(hud1.hidden, false, 'Master 1 HUD becomes visible on start');
  assert.equal(slot1.contains(hero1), true, 'Loading character (.ah-hero) docks right beside percentage & timer inside Master 1 HUD');

  // Advance 3 seconds to Stage 3 (45%)
  env.advanceClock(3000);
  api.update(1, {
    percent: 45,
    stage: 3,
    headlineAr: 'تناغم الكلمات المفتاحية والإيقاع مع AI...',
    headlineEn: 'Harmonizing AI keywords and rhythm...',
    detailAr: 'ربط الزووم واللمعة والمؤثرات بالمللي ثانية'
  });

  assert.equal(env.ids.ahpMaster1Percent.textContent, '45');
  assert.equal(env.ids.ahpMaster1Elapsed.textContent, '00:03');
  assert.match(env.ids.ahpMaster1Eta.textContent, /\d{2}:\d{2}/, 'ETA countdown formatted as MM:SS');

  // Stages 1 & 2 must be marked done with ✓ checkmark; Stage 3 active; Stages 4–6 pending
  assert.equal(env.ids.ahpMaster1Stage1.classList.contains('is-done'), true);
  assert.equal(env.ids.ahpMaster1Stage2.classList.contains('is-done'), true);
  assert.match(env.ids.ahpMaster1Stage1Badge.textContent, /✓/);
  assert.match(env.ids.ahpMaster1Stage2Badge.textContent, /✓/);
  assert.equal(env.ids.ahpMaster1Stage3.classList.contains('is-active'), true);
  assert.equal(env.ids.ahpMaster1Stage4.classList.contains('is-done'), false);

  // Complete run at 100% -> all 6 stages get ✓ checkmark, ETA reaches 00:00, and character returns cleanly when closed/reset
  env.advanceClock(3000);
  api.complete(1, {
    headlineAr: 'اكتمل تطبيق Master 1 بنجاح 100%',
    headlineEn: 'Master 1 applied 100%'
  });
  assert.equal(env.ids.ahpMaster1Percent.textContent, '100');
  for (let s = 1; s <= 6; s++) {
    assert.equal(env.ids[`ahpMaster1Stage${s}`].classList.contains('is-done'), true, `Stage ${s} marked done`);
    assert.match(env.ids[`ahpMaster1Stage${s}Badge`].textContent, /✓/, `Stage ${s} displays checkmark`);
  }
  assert.equal(pane1.firstElementChild, hero1, 'Hero character Undocks back to top of Master 1 pane upon completion');
});

test('Master 1 & Master 2 backend pipelines in main.js and hostscript.jsx emit granular stage telemetry and wire template + build-bridge sync', () => {
  const mainJs = read('plugin/js/main.js');
  const hostJsx = read('plugin/jsx/hostscript.jsx');
  const templateHtml = read('plugin-src/index.template.html');
  const buildBridge = read('scripts/build-bridge.mjs');

  assert.match(templateHtml, /css\/master-progress\.css/, 'index.template.html loads master-progress.css');
  assert.match(templateHtml, /js\/master-progress\.js/, 'index.template.html loads master-progress.js');
  assert.match(buildBridge, /master-progress\.css/, 'build-bridge.mjs syncs master-progress.css');
  assert.match(buildBridge, /master-progress\.js/, 'build-bridge.mjs syncs master-progress.js');

  // Master 1 & Master 2 pipelines drive AnyheroesMasterProgress across all stages
  const m1Fn = mainJs.slice(mainJs.indexOf('function _executeAnyheroesproMaster1Pipeline'), mainJs.indexOf('function _initAnyheroesproMaster2'));
  const m2Fn = mainJs.slice(mainJs.indexOf('function _executeAnyheroesproMaster2Pipeline'), mainJs.indexOf('function _getAnyheroesproMaster3Config'));
  assert.match(m1Fn, /AnyheroesMasterProgress/, 'Master 1 pipeline drives AnyheroesMasterProgress');
  assert.match(m2Fn, /AnyheroesMasterProgress/, 'Master 2 pipeline drives AnyheroesMasterProgress');

  // ExtendScript Master pipeline returns structured stageTelemetry counts (clipsFramed, transitionsAdded, sfxPlaced, bgmApplied)
  assert.match(hostJsx, /stageTelemetry\s*:/, 'hostscript.jsx returns stageTelemetry from Master pipeline');
});

test('Super Intelligence replaces original timeline audio with Fal-enhanced voice when Clean & Enhance Voice option is selected and refreshes snapshot safely', () => {
  const mainJs = read('plugin/js/main.js');

  const genTimeline = mainJs.slice(
    mainJs.indexOf('async function _generateFromTimeline()'),
    mainJs.indexOf('async function _generateDeepgramOnly()')
  );
  const genDeepgram = mainJs.slice(
    mainJs.indexOf('async function _generateDeepgramOnly()'),
    mainJs.indexOf('async function _correctSrt()')
  );

  // Must NOT hardcode replaceTimelineAudio: false unconditionally when clean_enhance_veed is selected!
  assert.doesNotMatch(
    genTimeline,
    /replaceTimelineAudio\s*:\s*false\s*\}\s*;\s*\/\/\s*caption generation must not clear A1/,
    '_generateFromTimeline must honor clean_enhance_veed timeline audio replacement'
  );
  assert.match(
    genTimeline,
    /wantsFalCleanReplace|clean_enhance_veed/,
    '_generateFromTimeline enables replaceTimelineAudio when clean_enhance_veed is chosen'
  );
  assert.match(
    genDeepgram,
    /wantsFalCleanReplace|clean_enhance_veed/,
    '_generateDeepgramOnly enables replaceTimelineAudio when clean_enhance_veed is chosen'
  );

  // After _getOrExtractTimelineAudio replaces A1 with enhanced.wav, SI refreshes siRun.snapshot so _siConfirmSnapshot & sessionCache match the enhanced A1 track!
  const helperSlice = mainJs.slice(
    mainJs.indexOf('async function _getOrExtractTimelineAudio'),
    mainJs.indexOf('async function _siReadActiveAudio')
  );
  assert.match(
    helperSlice,
    /cleanRes\.timelineReplace\s*&&\s*cleanRes\.timelineReplace\.success[\s\S]*?_siReadActiveAudio\(\)/,
    'After replacing A1 audio in Premiere, _getOrExtractTimelineAudio refreshescleanVoiceOpts.snapshot via _siReadActiveAudio()'
  );
});
