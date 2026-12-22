'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

function mountCaptionDom(lang = 'ar') {
  const html = read('plugin/index.html');
  const panel = html.slice(html.lastIndexOf('<div', html.indexOf('id="tabAddCaptions"')), html.indexOf('id="resultSection"'));
  const source = path.join(__dirname, '../plugin-src/js/caption-studio.js');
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
      if (k === 'value') this._value = String(v);
    }
    removeAttribute(k) {
      delete this.attrs[k];
      if (k === 'disabled') this.disabled = false;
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
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    focus() { document.activeElement = this; }
    click() { if (!this.disabled) this.dispatchEvent(new Event('click', { bubbles: true })); }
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
    if (!attrs.endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/.test(tag)) root = node;
  }

  let previewCalls = 0;
  const window = {
    AnyheroesChatPro: { open() {} },
    g_captions_styled: {
      editedCaptions: { chunks: [{ text: 'مرحباً بكم', start: 0, end: 1.2, words: [{ text: 'مرحباً', start: 0, end: 0.6 }, { text: 'بكم', start: 0.6, end: 1.2 }] }] },
      renderCaptionsPreview() { previewCalls++; },
      pushHistory() {}
    },
    caption_pickrs: {},
    MutationObserver: class { constructor(fn) { this.fn = fn; } observe(el) { observed.set(el, this.fn); } }
  };

  vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, document, Event, CustomEvent });
  return { byId, window, document, previewCalls: () => previewCalls };
}

test('Broken empty preview img attribute is eliminated and CSS hides empty img tags + prevents horizontal flex-col wrapping in Review', () => {
  const html = read('plugin/index.html');
  const css = read('plugin-src/css/caption-studio.css');

  // Preview image must not carry src="" that triggers Chromium broken-image icon
  const imgTag = html.match(/<img[^>]*id="captions-canvas-container-img"[^>]*>/);
  assert.ok(imgTag, 'captions-canvas-container-img exists');
  assert.doesNotMatch(imgTag[0], /\ssrc=""/);

  // CSS hides empty/src-less img elements inside Add Captions
  assert.match(css, /img:not\(\[src\]\)|img\[src=""\]/);

  // Transcript review container explicitly locks flex-wrap: nowrap and vertical column flow
  const reviewRule = css.match(/#tabAddCaptions\.ah-cs\s+#captions-graphics-review-transcript-text\s*\{([^}]+)\}/);
  assert.ok(reviewRule, 'review transcript rule exists');
  assert.match(reviewRule[1], /flex-wrap\s*:\s*nowrap/i);
  assert.match(reviewRule[1], /overflow-x\s*:\s*hidden/i);
});

test('On-video X/Y screen position controls preserve native startup 50% and sync sliders, numeric inputs, and 9-zone anchors', () => {
  const { byId } = mountCaptionDom('ar');
  const nativeX = byId('range-captions-graphics-horizontal-position');
  const nativeY = byId('range-captions-graphics-vertical-position');
  assert.equal(nativeX.getAttribute('value'), '50', 'native X value stays 50 on mount');

  const xRange = byId('ah-cs-pos-x-range');
  const yRange = byId('ah-cs-pos-y-range');
  const xNum = byId('ah-cs-pos-x-num');
  const yNum = byId('ah-cs-pos-y-num');
  const topCenter = byId('ah-cs-anchor-top-center');
  const midRight = byId('ah-cs-anchor-mid-right');

  assert.ok(xRange && yRange && xNum && yNum && topCenter && midRight, 'X/Y sliders, numeric inputs, and 9-zone anchors mounted');

  // Dragging X slider updates native horizontal position and numeric box
  xRange.value = '28';
  xRange.dispatchEvent(new Event('input'));
  assert.equal(nativeX.value, '28');
  assert.equal(xNum.value, '28');

  // Entering Y numeric input updates native vertical position and Y slider
  yNum.value = '18';
  yNum.dispatchEvent(new Event('change'));
  assert.equal(nativeY.value, '18');
  assert.equal(yRange.value, '18');

  // Clicking 9-zone anchor snaps both X and Y cleanly
  topCenter.click();
  assert.equal(nativeX.value, '50');
  assert.equal(nativeY.value, '16');

  midRight.click();
  assert.equal(nativeX.value, '82');
  assert.equal(nativeY.value, '50');
});

test('Branded color palettes keep Classic Emerald (#0E6640/#FFFFFF/#FD7D00) as locked default and switch cleanly to Royal Sapphire website palette', () => {
  const { byId } = mountCaptionDom('ar');
  const normalBox = byId('input-captions-normal-box-colour');
  const normalFont = byId('input-captions-normal-font-colour');
  const kwBox = byId('input-captions-keyword-box-colour');
  const kwFont = byId('input-captions-keyword-font-colour');

  // Default locked palette on mount
  assert.equal(normalBox.value.toUpperCase(), '#0E6640');
  assert.equal(normalFont.value.toUpperCase(), '#FFFFFF');
  assert.equal(kwBox.value.toUpperCase(), '#FD7D00');
  assert.equal(kwFont.value.toUpperCase(), '#FFFFFF');

  const pClassic = byId('ah-cs-palette-classic-emerald');
  const pSapphire = byId('ah-cs-palette-royal-sapphire');
  const pRuby = byId('ah-cs-palette-ruby-hero');
  assert.ok(pClassic && pSapphire && pRuby, 'Branded palette buttons exist');

  // Switch to Palette 2: Official Website Royal Sapphire + Bronze-Gold (with pure crisp #FFFFFF white text)
  pSapphire.click();
  assert.equal(normalBox.value.toUpperCase(), '#1D49C6');
  assert.equal(normalFont.value.toUpperCase(), '#FFFFFF');
  assert.equal(kwBox.value.toUpperCase(), '#D97706');
  assert.equal(kwFont.value.toUpperCase(), '#FFFFFF');

  // Switch back to Palette 1: Locked Classic Signature
  pClassic.click();
  assert.equal(normalBox.value.toUpperCase(), '#0E6640');
  assert.equal(normalFont.value.toUpperCase(), '#FFFFFF');
  assert.equal(kwBox.value.toUpperCase(), '#FD7D00');
  assert.equal(kwFont.value.toUpperCase(), '#FFFFFF');
});

test('Motion effect selectors and previously disabled editor buttons are active and wired', () => {
  const { byId } = mountCaptionDom('ar');
  const textMotion = byId('ah-cs-text-motion');
  const kwMotion = byId('ah-cs-keyword-motion');
  assert.ok(textMotion && kwMotion, 'Text and keyword motion selectors mounted');

  for (const id of [
    'button-captions-graphics-translate-open',
    'edit-transcript-emphasize-words-settings',
    'captions-graphics-editor-emojis-detect-button',
    'captions-graphics-emojis-detect-button',
    'captions-graphics-profanity-bleep-play',
    'text-captions-graphics-remove-punctuation-characters-reset'
  ]) {
    const btn = byId(id);
    assert.ok(btn, id);
    assert.equal(btn.disabled, false, `${id} should be enabled`);
  }
});
