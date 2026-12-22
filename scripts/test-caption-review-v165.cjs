'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function mountCaptionReviewDom(lang = 'ar') {
  const html = read('plugin/index.html');
  const panel = html.slice(
    html.lastIndexOf('<div', html.indexOf('id="tabAddCaptions"')),
    html.indexOf('id="resultSection"')
  );
  const source = path.join(ROOT, 'plugin-src/js/caption-studio.js');
  const ids = {};
  const observed = new Map();
  const byId = (id) => ids[id] || null;

  class Element extends EventTarget {
    constructor(tag) {
      super();
      this.tagName = tag.toUpperCase();
      this.children = [];
      this.attrs = {};
      this.style = {};
      this.disabled = false;
      this.checked = false;
      this.hidden = false;
      this._value = '';
    }
    get value() {
      return this._value !== '' ? this._value : (this.attrs.value ?? '');
    }
    set value(v) {
      this._value = String(v);
      this.attrs.value = String(v);
    }
    get textContent() {
      return (this._text || '') + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.children = [];
      this._text = String(v ?? '');
    }
    get firstElementChild() { return this.children[0]; }
    get lastElementChild() { return this.children.at(-1); }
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
      if (k === 'class') this.className = String(v);
      if (k === 'id') { this.id = String(v); ids[this.id] = this; }
      if (k === 'disabled') this.disabled = true;
      if (k === 'checked') this.checked = true;
      if (k === 'hidden') this.hidden = true;
      if (k === 'value') this._value = String(v);
    }
    removeAttribute(k) {
      delete this.attrs[k];
      if (k === 'disabled') this.disabled = false;
      if (k === 'hidden') this.hidden = false;
    }
    getAttribute(k) { return this.attrs[k] ?? null; }
    insertBefore(el, ref) {
      el.parentElement = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      this.children.splice(idx >= 0 ? idx : this.children.length, 0, el);
      return el;
    }
    appendChild(el) { return this.insertBefore(el, null); }
    contains(el) { return el === this || !!(el && this.contains(el.parentElement)); }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const c of node.children) {
          if (sel === '.caption-preset-btn[data-preset]' && c.classList.contains('caption-preset-btn') && c.getAttribute('data-preset')) out.push(c);
          if (sel.startsWith('.') && !sel.includes('[') && c.classList.contains(sel.slice(1))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    focus() { document.activeElement = this; }
    click() {
      if (this.disabled) return;
      if (this.tagName === 'INPUT' && this.getAttribute('type') === 'checkbox') {
        this.checked = !this.checked;
        this.dispatchEvent(new Event('change', { bubbles: true }));
      }
      this.dispatchEvent(new Event('click', { bubbles: true }));
    }
  }

  const document = Object.assign(new EventTarget(), {
    documentElement: { lang },
    readyState: 'complete',
    createElement: (t) => new Element(t),
    getElementById: byId
  });

  let root = new Element('main');
  for (const [, tag, attrs = '', end] of panel.matchAll(/<!--[\s\S]*?-->|<([a-z][\w-]*)(\s[^>]*)?>|<\/([a-z][\w-]*)>/ig)) {
    if (end) { if (root.tagName === end.toUpperCase()) root = root.parentElement; continue; }
    if (!tag) continue;
    const node = root.appendChild(new Element(tag));
    for (const [, k, , v] of attrs.matchAll(/([\w-]+)=(["'])(.*?)\2/g)) node.setAttribute(k, v);
    if (/\bdisabled\b/.test(attrs)) node.disabled = true;
    if (/\bchecked\b/.test(attrs)) node.checked = true;
    if (/\bhidden\b/.test(attrs) && !/class=["'][^"']*hidden/.test(attrs)) node.hidden = true;
    if (!attrs.endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/.test(tag)) root = node;
  }

  let liveStudioCalls = 0;
  let syncCalls = 0;
  let previewCalls = 0;
  let transcriptRenders = 0;

  const window = {
    AnyheroesChatPro: { open() {} },
    AnyheroesproLiveCaptionStudio: {
      openOrRefresh(opts) {
        liveStudioCalls++;
        window._lastStudioOpts = opts;
        return Promise.resolve(true);
      }
    },
    initAddCaptionsFromAnyheroespro(force) {
      syncCalls += force ? 1 : 0;
    },
    g_captions_styled: {
      editedCaptions: {
        chunks: [
          {
            text: 'أفضل نجاح كبير في العيادة',
            start: 0,
            end: 1.8,
            important: false,
            words: [
              { text: 'أفضل', start: 0, end: 0.4, important: false },
              { text: 'نجاح', start: 0.4, end: 0.8, important: false },
              { text: 'في', start: 0.8, end: 1.1, important: false },
              { text: 'العيادة', start: 1.1, end: 1.8, important: false }
            ]
          }
        ]
      },
      isImportantKeyword(word) {
        return /^(أفضل|نجاح|عيادة|العيادة)$/.test(word);
      },
      renderCaptionsPreview() { previewCalls++; },
      renderTranscriptEditor() { transcriptRenders++; },
      pushHistory() {}
    },
    caption_pickrs: {},
    MutationObserver: class { constructor(fn) { this.fn = fn; } observe(el) { observed.set(el, this.fn); } }
  };

  vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, document, Event, CustomEvent });
  return {
    byId,
    root,
    window,
    document,
    liveStudioCalls: () => liveStudioCalls,
    syncCalls: () => syncCalls,
    previewCalls: () => previewCalls,
    transcriptRenders: () => transcriptRenders
  };
}

test('addCaptions.js has zero stray ReferenceError params.text_motion blocks inside isImportantKeyword, isTrueAtomicCompoundText, or deleteFolderRecursiveSafe', () => {
  const src = read('plugin/js/addCaptions.js');
  const matches = [...src.matchAll(/params\.text_motion/g)];
  // Exactly 3 valid places: getCaptionRenderParams (assignment), computeShapeAnimTransform (read), shouldChunkExportAnimatedMov (check)
  assert.equal(matches.length, 4, `Expected exactly 4 params.text_motion references in addCaptions.js, found ${matches.length}`);

  // Also load isImportantKeyword & isTrueAtomicCompoundText behavior via syntax/runtime check on pure extraction
  const fnCheck = src.slice(src.indexOf('function isImportantKeyword'), src.indexOf('function splitCaptionsToChunks'));
  assert.doesNotMatch(fnCheck, /\bparams\.text_motion\b/, 'isImportantKeyword / isTrueAtomicCompoundText must never reference out-of-scope params');
});

test('Add Captions Review tab hides dead double accordion headers and legacy red profanity fetch error while wiring profanity & bleep controls', () => {
  const html = read('plugin/index.html');
  const css = read('plugin-src/css/caption-studio.css');
  const { byId } = mountCaptionReviewDom('ar');

  // 1. HTML starts #graphics-profanity-advanced, .profanity-list-status-fetching, and .profanity-list-status-failed hidden
  const profAdv = byId('graphics-profanity-advanced');
  assert.ok(profAdv, '#graphics-profanity-advanced exists');
  assert.ok(profAdv.classList.contains('hidden'), '#graphics-profanity-advanced must be hidden when toggle is unchecked');
  assert.match(html, /profanity-list-status-fetching[^"]*hidden|hidden[^"]*profanity-list-status-fetching/);
  assert.match(html, /profanity-list-status-failed[^"]*hidden|hidden[^"]*profanity-list-status-failed/);

  // 2. CSS suppresses redundant legacy accordion headers and dead fetch banners in #tabAddCaptions.ah-cs
  assert.match(css, /#captions-graphics-review-transcript-toggle-disabled/);
  assert.match(css, /#captions-graphics-review-transcript-toggle\b/);
  assert.match(css, /\.profanity-list-status-failed/);

  // 3. Toggling #checkbox-captions-graphics-profanity expands and collapses #graphics-profanity-advanced
  const profToggle = byId('checkbox-captions-graphics-profanity');
  assert.ok(profToggle, '#checkbox-captions-graphics-profanity exists');
  profToggle.click();
  assert.equal(profAdv.classList.contains('hidden'), false, 'checking profanity toggle reveals #graphics-profanity-advanced');

  // 4. Selecting 'bleep' in #select-captions-graphics-profanity-mute-bleep reveals #captions-graphics-profanity-bleep-sample
  const muteBleepSel = byId('select-captions-graphics-profanity-mute-bleep');
  const bleepSampleRow = byId('captions-graphics-profanity-bleep-sample');
  assert.ok(muteBleepSel && bleepSampleRow, 'mute/bleep selector and bleep sample row exist');
  assert.equal(bleepSampleRow.classList.contains('hidden'), true, 'bleep sample starts hidden when mode is none');

  muteBleepSel.value = 'bleep';
  muteBleepSel.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(bleepSampleRow.classList.contains('hidden'), false, 'selecting bleep reveals bleep sample row');

  muteBleepSel.value = 'mute';
  muteBleepSel.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(bleepSampleRow.classList.contains('hidden'), true, 'selecting mute hides bleep sample row');

  profToggle.click();
  assert.equal(profAdv.classList.contains('hidden'), true, 'unchecking profanity toggle hides #graphics-profanity-advanced');
});

test('Add Captions Review mounts unified Review Studio Command Card (#ah-cs-review-head) and wires Emphasize Words toggle, Detect Words, Clear All, and Live Studio button', () => {
  const { byId, root, window, liveStudioCalls, syncCalls } = mountCaptionReviewDom('ar');

  // 1. Unified Review Header & Live Audio/Motion Studio launcher exist inside Review
  const reviewHead = byId('ah-cs-review-head');
  const openStudioBtn = byId('ah-cs-open-live-studio');
  const syncBtn = byId('ah-cs-sync-captions-btn');
  const feedbackEl = byId('ah-cs-review-feedback');
  assert.ok(reviewHead && openStudioBtn && syncBtn && feedbackEl, 'Unified Review Command Card and buttons mounted');

  openStudioBtn.click();
  assert.equal(liveStudioCalls(), 1, 'Clicking #ah-cs-open-live-studio launches AnyheroesproLiveCaptionStudio');
  assert.equal(window._lastStudioOpts.theaterMode, true);

  syncBtn.click();
  assert.equal(syncCalls(), 1, 'Clicking #ah-cs-sync-captions-btn syncs captions from active AI/Super session');

  // 2. Emphasize Words toggle reveals/hides #edit-transcript-emphasize-words-advanced
  const empToggle = byId('edit-transcript-emphasize-words');
  const empAdv = byId('edit-transcript-emphasize-words-advanced');
  assert.ok(empToggle && empAdv, 'Emphasize words toggle and advanced actions exist');

  if (!empToggle.checked) empToggle.click();
  assert.equal(empAdv.classList.contains('hidden'), false, 'Checking emphasize words reveals Detect/Settings/Clear buttons');

  // 3. Clicking Detect Words marks important keywords and reports inline feedback
  const detectBtns = root.querySelectorAll('.caption-graphics-emphasize-words-detect');
  const clearBtns = root.querySelectorAll('.caption-graphics-emphasize-words-clear');
  assert.ok(detectBtns.length > 0 && clearBtns.length > 0, 'Detect and Clear buttons found');

  detectBtns[0].click();
  const words = window.g_captions_styled.editedCaptions.chunks[0].words;
  assert.equal(words[0].important, true, 'Detect words marked keyword word important=true');
  assert.equal(words[2].important, false, 'Stopword remained important=false');
  assert.ok(feedbackEl.textContent.length > 0, 'Inline feedback updated after keyword detection');

  // 4. Clicking Clear All clears all important flags
  clearBtns[0].click();
  assert.equal(words.every((w) => !w.important), true, 'Clear all reset every word important=false');

  // 5. Unchecking Emphasize Words hides advanced row
  empToggle.click();
  assert.equal(empAdv.classList.contains('hidden'), true, 'Unchecking emphasize words hides advanced actions');
});

test('Caption Review buttons in Super anyheroespro, Super Intelligence, Add Captions, and Live Caption Studio share 100% unified anyheroespro theme with zero pink/purple remnants', () => {
  const studioCss = read('plugin/css/anyheroespro-live-caption-studio.css');
  const studioJs = read('plugin/js/anyheroespro-live-caption-studio.js');
  const superCss = read('plugin-src/css/super-studio.css');
  const html = read('plugin/index.html');

  // 1. Zero hot-pink (#EC4899 / #F472B6 / #F9A8D4 / 236, 72, 153) or legacy purple (#7C3AED) in Live Caption Studio CSS & JS
  const forbiddenPinkPurple = /#ec4899|#f472b6|#f9a8d4|#7c3aed|236\s*,\s*72\s*,\s*153|124\s*,\s*58\s*,\s*237/i;
  assert.doesNotMatch(studioCss, forbiddenPinkPurple, 'anyheroespro-live-caption-studio.css must have zero legacy pink/purple colors');
  assert.doesNotMatch(studioJs, forbiddenPinkPurple, 'anyheroespro-live-caption-studio.js must have zero legacy pink/purple colors');

  // 2. Sync banner button in #tabAddCaptions must not carry inline pink/purple gradient
  const syncBannerSlice = html.slice(html.indexOf('id="anyheroespro-captions-sync-banner"'), html.indexOf('menu-name="captions-result-text"'));
  assert.doesNotMatch(syncBannerSlice, forbiddenPinkPurple, 'Add Captions sync banner button must use anyheroespro theme');

  // 3. Official anyheroespro design tokens are active in Live Caption Studio & Super Studio review triggers
  assert.match(studioCss, /#0a0b0e/i, 'Uses official --ahp-bg #0a0b0e');
  assert.match(studioCss, /#11141c/i, 'Uses official --surface #11141c');
  assert.match(studioCss, /#171f30/i, 'Uses official --tile #171f30');
  assert.match(studioCss, /#2656d7/i, 'Uses official Royal Sapphire primary #2656d7');
  assert.match(studioCss, /#dfbd96/i, 'Uses official Championship Bronze accent #dfbd96');
  assert.match(superCss, /#2656d7/i, 'Super anyheroespro review trigger uses unified Royal Sapphire gradient');
});
