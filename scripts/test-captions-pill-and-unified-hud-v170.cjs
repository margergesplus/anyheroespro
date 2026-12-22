'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ── 1. Add Captions Pro Moving-Pill & Exact Color Fidelity Harness ──
function mountAddCaptionsEngine(lang = 'ar') {
  const html = read('plugin/index.html');
  const panel = html.slice(
    html.lastIndexOf('<div', html.indexOf('id="tabAddCaptions"')),
    html.indexOf('id="resultSection"')
  );

  const ids = {};
  const allElements = [];
  const byId = (id) => ids[id] || null;

  function createMockCanvasContext(canvas) {
    const ops = [];
    const stack = [];
    const ctx = {
      canvas,
      ops,
      fillStyle: '#000000',
      strokeStyle: '#000000',
      lineWidth: 1,
      lineJoin: 'round',
      font: '16px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
      shadowColor: 'transparent',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      direction: 'ltr',
      letterSpacing: '0px',
      wordSpacing: '0px',
      filter: 'none',
      _lastBoxBounds: null,
      save() {
        stack.push({
          fillStyle: this.fillStyle,
          strokeStyle: this.strokeStyle,
          lineWidth: this.lineWidth,
          font: this.font,
          globalAlpha: this.globalAlpha,
          shadowColor: this.shadowColor,
          shadowBlur: this.shadowBlur,
          shadowOffsetX: this.shadowOffsetX,
          shadowOffsetY: this.shadowOffsetY,
          filter: this.filter
        });
      },
      restore() {
        const prev = stack.pop();
        if (prev) Object.assign(this, prev);
      },
      clearRect() { ops.length = 0; },
      fillRect(x, y, w, h) { ops.push({ op: 'fillRect', fillStyle: this.fillStyle, x, y, w, h }); },
      strokeRect() {},
      beginPath() { this._pathArcTo = 0; this._minX = Infinity; this._maxX = -Infinity; },
      closePath() {},
      moveTo(x) { if (typeof x === 'number') { this._minX = Math.min(this._minX, x); this._maxX = Math.max(this._maxX, x); } },
      lineTo(x) { if (typeof x === 'number') { this._minX = Math.min(this._minX, x); this._maxX = Math.max(this._maxX, x); } },
      arcTo(x1, y1, x2) {
        this._pathArcTo = (this._pathArcTo || 0) + 1;
        if (typeof x1 === 'number') { this._minX = Math.min(this._minX, x1); this._maxX = Math.max(this._maxX, x1); }
        if (typeof x2 === 'number') { this._minX = Math.min(this._minX, x2); this._maxX = Math.max(this._maxX, x2); }
      },
      arc() {},
      clip() {},
      fill() {
        ops.push({
          op: 'fillShape',
          fillStyle: this.fillStyle,
          shadowColor: this.shadowColor,
          isRoundedBox: (this._pathArcTo || 0) >= 4,
          spanW: Number.isFinite(this._maxX - this._minX) ? (this._maxX - this._minX) : 0
        });
      },
      stroke() { ops.push({ op: 'strokeShape', strokeStyle: this.strokeStyle }); },
      translate() {},
      rotate() {},
      scale() {},
      measureText(txt) { return { width: Math.max(14, String(txt || '').length * 24) }; },
      fillText(text, x, y) { ops.push({ op: 'fillText', text, fillStyle: this.fillStyle, globalAlpha: this.globalAlpha, x, y }); },
      strokeText(text, x, y) { ops.push({ op: 'strokeText', text, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, x, y }); },
      createLinearGradient() {
        return {
          kind: 'linearGradient',
          stops: [],
          addColorStop(p, c) { this.stops.push([p, c]); }
        };
      },
      createRadialGradient() {
        return {
          kind: 'radialGradient',
          stops: [],
          addColorStop(p, c) { this.stops.push([p, c]); }
        };
      },
      drawImage() {},
      getImageData(x, y, w, h) { return { data: new Uint8ClampedArray(Math.max(4, w * h * 4)) }; }
    };
    return ctx;
  }

  class Element extends EventTarget {
    constructor(tag) {
      super();
      this.tagName = String(tag || 'div').toUpperCase();
      this.children = [];
      this.attrs = {};
      this.style = {};
      this.dataset = {};
      this.disabled = false;
      this.checked = false;
      this.hidden = false;
      this._value = '';
      this._innerHTML = '';
      this._jqEvents = {};
      allElements.push(this);
      if (this.tagName === 'CANVAS') {
        this.width = 1080;
        this.height = 1920;
        this._ctx = createMockCanvasContext(this);
      }
    }
    getContext() { if (!this._ctx) this._ctx = createMockCanvasContext(this); return this._ctx; }
    get type() { return (this.attrs.type || (this.tagName === 'SELECT' ? 'select-one' : '')).toLowerCase(); }
    set type(v) { this.setAttribute('type', v); }
    get name() { return this.attrs.name || ''; }
    set name(v) { this.setAttribute('name', v); }
    get value() {
      if (this.tagName === 'SELECT') {
        if (this._value !== '') return this._value;
        const opts = this.children.filter((c) => c.tagName === 'OPTION');
        const sel = opts.find((o) => o._selected) || opts[0];
        return sel ? sel.value : '';
      }
      return this._value !== '' ? this._value : (this.attrs.value ?? '');
    }
    set value(v) {
      this._value = String(v ?? '');
      this.attrs.value = this._value;
      if (this.tagName === 'SELECT') {
        for (const c of this.children) if (c.tagName === 'OPTION') c._selected = (c.value === this._value);
      }
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(htmlStr) {
      this._innerHTML = String(htmlStr ?? '');
      this.children = [];
      parseFragmentInto(this, this._innerHTML);
    }
    get textContent() { return (this._text || '') + this.children.map((c) => c.textContent).join(''); }
    set textContent(v) { this.children = []; this._text = String(v ?? ''); }
    get firstElementChild() { return this.children[0] || null; }
    get lastElementChild() { return this.children.at(-1) || null; }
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
      const sv = String(v);
      this.attrs[k] = sv;
      if (k === 'class') this.className = sv;
      if (k === 'id') { this.id = sv; ids[sv] = this; }
      if (k === 'disabled') this.disabled = true;
      if (k === 'checked') {
        this.checked = true;
        if (this.type === 'radio' && this.name) {
          for (const el of allElements) if (el !== this && el.type === 'radio' && el.name === this.name) el.checked = false;
        }
      }
      if (k === 'selected') this._selected = true;
      if (k === 'hidden') this.hidden = true;
      if (k === 'value') this._value = sv;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = sv;
      }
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
    matches(sel) { return matchesSelector(this, sel); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) {
      const parts = String(sel).split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const walk = (node) => {
        for (const c of node.children) {
          if (parts.some((p) => matchesCompound(c, p))) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    focus() { document.activeElement = this; }
    click() {
      if (this.disabled) return;
      if (this.tagName === 'INPUT' && this.type === 'checkbox') {
        this.checked = !this.checked;
        fireDomAndJq(this, 'change');
      } else if (this.tagName === 'INPUT' && this.type === 'radio') {
        this.checked = true;
        if (this.name) for (const el of allElements) if (el !== this && el.type === 'radio' && el.name === this.name) el.checked = false;
        fireDomAndJq(this, 'change');
      }
      fireDomAndJq(this, 'click');
    }
  }

  function parseFragmentInto(parent, markup) {
    let cur = parent;
    for (const [full, tag, attrs = '', end] of markup.matchAll(/<!--[\s\S]*?-->|<([a-z][\w-]*)(\s(?:[^>"']|"[^"]*"|'[^']*')*)?>|<\/([a-z][\w-]*)>|([^<]+)/ig)) {
      if (full.startsWith('<!--')) continue;
      if (!tag && !end) {
        if (cur && full.trim() && cur.children.length === 0) cur._text = (cur._text || '') + full.trim();
        continue;
      }
      if (end) {
        if (cur !== parent && cur.tagName === end.toUpperCase()) cur = cur.parentElement || parent;
        continue;
      }
      const node = cur.appendChild(new Element(tag));
      for (const [, k, , v] of attrs.matchAll(/([\w-]+)=(["'])(.*?)\2/g)) node.setAttribute(k, v);
      if (/\bdisabled\b/i.test(attrs.replace(/([:\w-]+)=["'][^"']*["']/g, ''))) node.disabled = true;
      if (/\bchecked\b/i.test(attrs)) node.setAttribute('checked', 'checked');
      if (/\bselected\b/i.test(attrs)) node._selected = true;
      if (/\bhidden\b/i.test(attrs) && !/class=["'][^"']*hidden/i.test(attrs)) node.hidden = true;
      if (!attrs.trim().endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/i.test(tag)) cur = node;
    }
  }

  function matchesSimple(el, token) {
    if (!el || !el.tagName || !token) return false;
    if (token === '*') return true;
    if (token === ':checkbox') return el.tagName === 'INPUT' && el.type === 'checkbox';
    if (token === ':checked') return !!el.checked;
    let rest = token;
    const tagMatch = rest.match(/^[a-zA-Z][\w-]*/);
    if (tagMatch) {
      if (el.tagName !== tagMatch[0].toUpperCase()) return false;
      rest = rest.slice(tagMatch[0].length);
    }
    for (const idM of rest.matchAll(/#([\w-]+)/g)) if (el.id !== idM[1]) return false;
    for (const clsM of rest.matchAll(/\.([\w-]+)/g)) if (!el.classList.contains(clsM[1])) return false;
    for (const pseudoM of rest.matchAll(/:(checked|checkbox)/g)) {
      if (pseudoM[1] === 'checked' && !el.checked) return false;
      if (pseudoM[1] === 'checkbox' && !(el.tagName === 'INPUT' && el.type === 'checkbox')) return false;
    }
    for (const attrM of rest.matchAll(/\[([\w-]+)(?:([*^$]?=)["']?([^"'\]]*)["']?)?\]/g)) {
      const [, attrName, op, expected] = attrM;
      const actual = attrName === 'id' ? (el.id || '') : (el.getAttribute(attrName) ?? '');
      if (!op) { if (el.getAttribute(attrName) === null && !(attrName === 'id' && el.id)) return false; }
      else if (op === '=' && actual !== expected) return false;
      else if (op === '^=' && !actual.startsWith(expected)) return false;
      else if (op === '$=' && !actual.endsWith(expected)) return false;
      else if (op === '*=' && !actual.includes(expected)) return false;
    }
    return true;
  }
  function matchesCompound(el, selector) {
    const chain = selector.trim().split(/\s+/);
    let cur = el;
    for (let i = chain.length - 1; i >= 0; i--) {
      if (i === chain.length - 1) { if (!matchesSimple(cur, chain[i])) return false; }
      else {
        let anc = cur.parentElement;
        while (anc && !matchesSimple(anc, chain[i])) anc = anc.parentElement;
        if (!anc) return false;
        cur = anc;
      }
    }
    return true;
  }
  function matchesSelector(el, sel) { return String(sel).split(',').some((s) => matchesCompound(el, s.trim())); }

  const document = Object.assign(new EventTarget(), {
    documentElement: { lang },
    readyState: 'complete',
    body: new Element('body'),
    createElement: (t) => new Element(t),
    getElementById: byId,
    querySelector: (sel) => document.body.querySelector(sel),
    querySelectorAll: (sel) => document.body.querySelectorAll(sel)
  });
  parseFragmentInto(document.body, panel);

  function fireDomAndJq(el, eventType) {
    const baseType = String(eventType).split('.')[0];
    const ev = new Event(baseType, { bubbles: true });
    el.dispatchEvent(ev);
    let cur = el;
    while (cur) {
      const list = (cur._jqEvents && cur._jqEvents[baseType]) || [];
      for (const item of [...list]) {
        if (item.delegate) { if (matchesSelector(el, item.delegate)) item.fn.call(el, ev); }
        else if (cur === el) item.fn.call(cur, ev);
      }
      cur = cur.parentElement;
    }
  }

  function $(sel) {
    if (!sel) return { length: 0 };
    if (typeof sel === 'function') { sel(); return { length: 0 }; }
    const nodes = (sel === document || sel === window)
      ? [sel]
      : (sel instanceof Element ? [sel] : (Array.isArray(sel) ? sel : (/^#[\w-]+$/.test(String(sel).trim()) ? (byId(String(sel).trim().slice(1)) ? [byId(String(sel).trim().slice(1))] : []) : document.body.querySelectorAll(String(sel)))));
    const api = {
      length: nodes.length,
      each(fn) { nodes.forEach((n, idx) => fn.call(n, idx, n)); return api; },
      find(sub) {
        const subNodes = [];
        nodes.forEach((n) => { if (n.querySelectorAll) for (const c of n.querySelectorAll(sub)) if (!subNodes.includes(c)) subNodes.push(c); });
        return $(subNodes);
      },
      val(v) { if (v === undefined) return nodes[0] ? nodes[0].value : undefined; nodes.forEach((n) => { n.value = v; }); return api; },
      text(v) { if (v === undefined) return nodes[0] ? nodes[0].textContent : ''; nodes.forEach((n) => { n.textContent = v; }); return api; },
      html(v) { if (v === undefined) return nodes[0] ? nodes[0].innerHTML : ''; nodes.forEach((n) => { n.innerHTML = v; }); return api; },
      prop(k, v) {
        if (v === undefined) return nodes[0] ? nodes[0][k] : undefined;
        nodes.forEach((n) => {
          n[k] = v;
          if (k === 'checked' && v && n.type === 'radio' && n.name) {
            for (const el of allElements) if (el !== n && el.type === 'radio' && el.name === n.name) el.checked = false;
          }
        });
        return api;
      },
      attr(k, v) { if (v === undefined) return nodes[0] ? nodes[0].getAttribute(k) : undefined; nodes.forEach((n) => n.setAttribute(k, v)); return api; },
      data(k) {
        if (!nodes[0]) return undefined;
        const camel = String(k).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        return nodes[0].dataset[camel] ?? nodes[0].getAttribute('data-' + k);
      },
      is(checkSel) { return nodes[0] ? matchesSelector(nodes[0], checkSel) : false; },
      hasClass(c) { return nodes[0] ? nodes[0].classList.contains(c) : false; },
      addClass(cls) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.add(c))); return api; },
      removeClass(cls) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.remove(c))); return api; },
      toggleClass(cls, force) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.toggle(c, force))); return api; },
      css(propOrObj, val) {
        if (typeof propOrObj === 'string' && val === undefined) return nodes[0] ? nodes[0].style[propOrObj] : '';
        nodes.forEach((n) => { if (typeof propOrObj === 'object') Object.assign(n.style, propOrObj); else n.style[propOrObj] = val; });
        return api;
      },
      on(events, maybeDelegate, handler) {
        const fn = typeof maybeDelegate === 'function' ? maybeDelegate : handler;
        const delegate = typeof maybeDelegate === 'string' ? maybeDelegate : null;
        String(events).split(/\s+/).filter(Boolean).forEach((evSpec) => {
          const [base, ns = ''] = evSpec.split('.');
          nodes.forEach((n) => {
            if (!n._jqEvents) n._jqEvents = {};
            if (!n._jqEvents[base]) n._jqEvents[base] = [];
            n._jqEvents[base].push({ ns, delegate, fn });
          });
        });
        return api;
      },
      off(events) {
        if (!events) { nodes.forEach((n) => { n._jqEvents = {}; }); return api; }
        String(events).split(/\s+/).filter(Boolean).forEach((evSpec) => {
          const [base, ns = ''] = evSpec.split('.');
          nodes.forEach((n) => {
            if (!n._jqEvents || !n._jqEvents[base]) return;
            if (!ns) n._jqEvents[base] = [];
            else n._jqEvents[base] = n._jqEvents[base].filter((it) => it.ns !== ns);
          });
        });
        return api;
      },
      trigger(evType) { nodes.forEach((n) => { if (n instanceof Element) fireDomAndJq(n, evType); }); return api; },
      ready(fn) { fn(); return api; }
    };
    nodes.forEach((n, idx) => { api[idx] = n; });
    return api;
  }

  class MockPickr {
    constructor(opts) { this._hex = String(opts.default || '#FFFFFF').toUpperCase(); this._handlers = {}; }
    on(ev, fn) { this._handlers[ev] = this._handlers[ev] || []; this._handlers[ev].push(fn); }
    setColor(val, silent) { if (!val) return; this._hex = String(val).toUpperCase(); if (!silent && this._handlers.change) this._handlers.change.forEach((fn) => fn(this.getColor())); }
    getColor() { const hex = this._hex; return { toHEXA: () => ({ toString: () => hex }) }; }
    hide() {}
  }

  const storage = new Map();
  const localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k)
  };
  const window = Object.assign(new EventTarget(), {
    document, localStorage, $, jQuery: $,
    Pickr: { create: (opts) => new MockPickr(opts) },
    AnyheroesChatPro: { open() {} },
    AnyheroesproLiveCaptionStudio: { openOrRefresh: () => Promise.resolve(true) },
    MutationObserver: class { constructor(fn) { this.fn = fn; } observe() {} },
    Image: class {},
    alert: () => {},
    confirm: () => true,
    Event, CustomEvent, setTimeout, clearTimeout
  });
  window.window = window;

  const sandbox = {
    window, document, localStorage, $, jQuery: $,
    Pickr: window.Pickr, MutationObserver: window.MutationObserver, Image: window.Image,
    Event, CustomEvent, alert: window.alert, confirm: window.confirm,
    console, setTimeout, clearTimeout, Buffer, process, require,
    __dirname: path.join(ROOT, 'plugin/js')
  };
  vm.runInNewContext(read('plugin/js/addCaptions.js'), sandbox, { filename: 'addCaptions.js' });
  vm.runInNewContext(read('plugin-src/js/caption-studio.js'), sandbox, { filename: 'caption-studio.js' });

  function clickPreset(namePart) {
    const btns = byId('container-caption-graphics-presets').querySelectorAll('.caption-preset-btn[data-preset]');
    const btn = btns.find((b) => (b.getAttribute('data-preset') || '').includes(namePart));
    assert.ok(btn, `Preset "${namePart}" exists`);
    btn.click();
    return btn;
  }

  function renderChunk(words, activeIdx = 0) {
    const canvas = byId('captions-canvas-container-canvas');
    const ctx = canvas.getContext('2d');
    ctx.ops.length = 0;
    const params = window.g_captions_styled.getCaptionRenderParams();
    const chunk = {
      text: words.map((w) => w.text).join(' '),
      start: 0,
      end: 1.2,
      important: words.every((w) => !!w.important),
      words
    };
    window.g_captions_styled.drawCaptionChunkOnContext(ctx, chunk, activeIdx, params, 1080, 1920, {
      chunkIndex: 0,
      elapsedSec: 0.25,
      durationSec: 1.2,
      wordElapsedSec: 0.20,
      wordDurationSec: 0.40,
      isPlaying: false
    });
    return { ops: [...ctx.ops], params };
  }

  return { byId, window, clickPreset, renderChunk };
}

test('Smart Box & Royal Sapphire render ONLY the single moving active-word pill over pure white text (NO full-phrase background box) and match exact chosen colors symmetrically', () => {
  const { clickPreset, renderChunk, byId } = mountAddCaptionsEngine('ar');

  const threeNormalWords = [
    { text: 'اللي', start: 0.0, end: 0.4, important: false },
    { text: 'ممكن', start: 0.4, end: 0.8, important: false },
    { text: 'تستخدمها', start: 0.8, end: 1.2, important: false }
  ];

  // 1. Smart Box: box checkbox MUST be false (no full-phrase green bar behind the 3 words!), display_mode='karaoke-box'
  clickPreset('anyheroespro Smart Box');
  const smart = renderChunk(threeNormalWords, 0);
  assert.equal(smart.params.box, false, 'Smart Box must NOT enable full-phrase background box behind the entire line');
  assert.equal(smart.params.display_mode, 'karaoke-box');
  // In draw3DGlassyBox, 1 pill draws exactly 2 fillShape calls (1 drop-shadow roundedRect + 1 gradient body roundedRect).
  // If a full-phrase background box were ALSO drawn, there would be 4 fillShape calls and wide spanW (>450px)!
  const smartRoundedFills = smart.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox);
  assert.equal(smartRoundedFills.length, 2, 'Smart Box draws ONLY 1 moving 3D pill around the active word (0 full-phrase background boxes)');
  assert.ok(smartRoundedFills.every((f) => f.spanW < 260), `Moving pill spans only active word ("اللي"), not the full 3-word phrase (got spanW=${smartRoundedFills[0] && smartRoundedFills[0].spanW})`);
  // All 3 words are pure white #FFFFFF
  const smartTexts = smart.ops.filter((o) => o.op === 'fillText');
  assert.equal(smartTexts.length, 3);
  assert.ok(smartTexts.every((t) => String(t.fillStyle).toUpperCase() === '#FFFFFF'), 'All words in Smart Box render in pure white #FFFFFF');

  // 2. Royal Sapphire: ZERO green box bleed! Moving active-word pill uses symmetric Royal Sapphire (#1D49C6) gradient, and keyword pill uses symmetric Bronze-Amber (#D97706)
  clickPreset('anyheroespro Royal Sapphire');
  const sapphireNormal = renderChunk(threeNormalWords, 0);
  assert.equal(sapphireNormal.params.box, false, 'Royal Sapphire must NOT draw a full-phrase background container box');
  const saphRoundedFills = sapphireNormal.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox);
  assert.equal(saphRoundedFills.length, 2, 'Royal Sapphire draws ONLY the single moving active-word 3D pill');
  const saphGradFill = saphRoundedFills.find((f) => f.fillStyle && f.fillStyle.kind === 'linearGradient');
  assert.ok(saphGradFill, 'Royal Sapphire moving pill uses 3D linearGradient');
  const saphStops = JSON.stringify(saphGradFill.fillStyle.stops);
  assert.ok(saphStops.toUpperCase().includes('#1D49C6'), `Royal Sapphire moving pill center stop MUST be exact #1D49C6 (got ${saphStops})`);
  assert.ok(!saphStops.toUpperCase().includes('#0E6640') && !saphStops.includes('14,102,64'), 'ZERO emerald green bleed inside Royal Sapphire!');

  // Keyword word in Royal Sapphire uses exact #D97706 Bronze-Amber
  const sapphireKw = renderChunk([{ text: 'نجاح', start: 0, end: 0.5, important: true }], 0);
  const kwGradFill = sapphireKw.ops.find((o) => o.op === 'fillShape' && o.fillStyle && o.fillStyle.kind === 'linearGradient');
  assert.ok(JSON.stringify(kwGradFill.fillStyle.stops).toUpperCase().includes('#D97706'), 'Royal Sapphire keyword pill uses exact #D97706');

  // 3. Clicking a Branded Palette button in #ah-cs-palette-bar keeps moving-pill karaoke-box WITHOUT turning on full-phrase background box!
  byId('ah-cs-palette-ruby-hero').click();
  const ruby = renderChunk(threeNormalWords, 0);
  assert.equal(ruby.params.box, false, 'Branded palette keeps moving-pill mode without full-phrase background bar');
  const rubyRounded = ruby.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox);
  assert.equal(rubyRounded.length, 2, 'Ruby palette renders only the single moving pill');
});

test('Unified 6-stage Master-style Production HUD mounts and runs across Master 1, Master 2, Super anyheroespro, Super Intelligence, and Add Captions Pro with %, Elapsed, ETA, and ✓ checkmarks', () => {
  const ids = {};
  class MockEl extends EventTarget {
    constructor(tag = 'div', cls = '') {
      super();
      this.tagName = tag.toUpperCase();
      this.className = cls;
      this.children = [];
      this.attrs = {};
      this.style = {};
      this.hidden = false;
      this._text = '';
    }
    get id() { return this._id || ''; }
    set id(v) { this._id = String(v); ids[this._id] = this; }
    get textContent() { return (this._text || '') + this.children.map((c) => c.textContent).join(''); }
    set textContent(v) { this.children = []; this._text = String(v ?? ''); }
    get firstElementChild() { return this.children[0] || null; }
    get parentNode() { return this.parentElement || null; }
    get classList() {
      return {
        contains: (x) => (this.className || '').split(/\s+/).includes(x),
        add: (x) => { if (!this.classList.contains(x)) this.className = ((this.className || '') + ' ' + x).trim(); },
        remove: (x) => { this.className = (this.className || '').split(/\s+/).filter((c) => c && c !== x).join(' '); }
      };
    }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; if (k === 'class') this.className = v; }
    getAttribute(k) { return this.attrs[k] ?? null; }
    removeAttribute(k) { delete this.attrs[k]; }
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
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.children) {
          if (sel.startsWith('.') && c.classList.contains(sel.slice(1))) out.push(c);
          else if (sel.startsWith('#') && c.id === sel.slice(1)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    scrollIntoView() {}
  }

  let nowMs = 50000;
  const doc = Object.assign(new EventTarget(), {
    documentElement: Object.assign(new MockEl('html'), { lang: 'ar', dir: 'rtl' }),
    readyState: 'complete',
    createElement: (t) => new MockEl(t),
    getElementById: (id) => ids[id] || null
  });

  // Create all 5 processing panes with .ah-hero characters and native containers
  const paneConfigs = [
    ['tabAnyheroesproMaster1', 1, 'ahpMaster1'],
    ['tabAnyheroesproMaster2', 2, 'ahpMaster2'],
    ['tabSuperAnyheroespro', 'super', 'ahpSuper'],
    ['tabAI', 'ai', 'ahpAI'],
    ['tabAddCaptions', 'captions', 'ahpCaptions']
  ];
  for (const [paneId] of paneConfigs) {
    const pane = doc.createElement('div');
    pane.id = paneId;
    const hero = doc.createElement('div');
    hero.className = 'ah-hero';
    pane.appendChild(hero);
    const card = doc.createElement('section');
    card.className = 'card';
    pane.appendChild(card);
  }

  const win = Object.assign(new EventTarget(), {
    Date: { now: () => nowMs },
    setInterval: () => 202,
    clearInterval: () => {},
    MutationObserver: class { observe() {} }
  });

  vm.runInNewContext(read('plugin-src/js/master-progress.js'), {
    window: win,
    document: doc,
    Date: win.Date,
    setInterval: win.setInterval,
    clearInterval: win.clearInterval,
    MutationObserver: win.MutationObserver,
    Event,
    CustomEvent
  });

  const api = win.AnyheroesMasterProgress;
  assert.ok(api, 'AnyheroesMasterProgress exposed');

  for (const [paneId, key, prefix] of paneConfigs) {
    const hud = ids[`${prefix}Hud`];
    assert.ok(hud, `${paneId} mounts unified 6-stage Master-style HUD (#${prefix}Hud)`);
    assert.equal(hud.querySelectorAll('.ahm-stage-node').length, 6, `${paneId} HUD displays 6 explicit background stages`);

    api.start(key, 'full', { expectedTotalSec: 15, headlineAr: `بدء معالجة ${paneId}` });
    assert.equal(hud.hidden, false, `${paneId} HUD opens on start`);

    nowMs += 4000;
    api.update(key, { percent: 55, stage: 3, headlineAr: 'جاري المعالجة المتوازية في الخلفية...' });
    assert.equal(ids[`${prefix}Percent`].textContent, '55');
    assert.equal(ids[`${prefix}Elapsed`].textContent, '00:04');
    assert.match(ids[`${prefix}Eta`].textContent, /\d{2}:\d{2}/, `${paneId} computes live ETA`);
    assert.equal(ids[`${prefix}Stage1`].classList.contains('is-done'), true);
    assert.equal(ids[`${prefix}Stage2`].classList.contains('is-done'), true);
    assert.equal(ids[`${prefix}Stage3`].classList.contains('is-active'), true);

    api.complete(key, { headlineAr: 'اكتملت المعالجة بنجاح 100%' });
    assert.equal(ids[`${prefix}Percent`].textContent, '100');
    assert.equal(ids[`${prefix}Eta`].textContent, '00:00');
    for (let s = 1; s <= 6; s++) {
      assert.equal(ids[`${prefix}Stage${s}`].classList.contains('is-done'), true, `${prefix} stage ${s} done`);
    }
  }
});
