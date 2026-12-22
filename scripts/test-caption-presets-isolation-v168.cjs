'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function mountFullAddCaptionsHarness(lang = 'ar') {
  const html = read('plugin/index.html');
  const panel = html.slice(
    html.lastIndexOf('<div', html.indexOf('id="tabAddCaptions"')),
    html.indexOf('id="resultSection"')
  );

  // Clean up any accidental blank attributes in multi-line tags aren't needed, just fix parseFragmentInto regex below
  const ids = {};
  const allElements = [];
  const observed = new Map();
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
        ops.push({ op: 'save' });
      },
      restore() {
        const prev = stack.pop();
        if (prev) Object.assign(this, prev);
        ops.push({ op: 'restore' });
      },
      clearRect() { ops.push({ op: 'clearRect' }); },
      fillRect(x, y, w, h) { ops.push({ op: 'fillRect', fillStyle: this.fillStyle, x, y, w, h }); },
      strokeRect(x, y, w, h) { ops.push({ op: 'strokeRect', strokeStyle: this.strokeStyle, x, y, w, h }); },
      beginPath() { this._pathArcTo = 0; ops.push({ op: 'beginPath' }); },
      closePath() { ops.push({ op: 'closePath' }); },
      moveTo() {},
      lineTo() {},
      arcTo() { this._pathArcTo = (this._pathArcTo || 0) + 1; },
      arc() {},
      clip() {},
      fill() {
        ops.push({
          op: 'fillShape',
          fillStyle: this.fillStyle,
          isRoundedBox: (this._pathArcTo || 0) >= 4
        });
      },
      stroke() { ops.push({ op: 'strokeShape', strokeStyle: this.strokeStyle }); },
      translate() {},
      rotate() {},
      scale() {},
      measureText(txt) { return { width: Math.max(12, String(txt || '').length * 22) }; },
      fillText(text, x, y) { ops.push({ op: 'fillText', text, fillStyle: this.fillStyle, globalAlpha: this.globalAlpha, x, y }); },
      strokeText(text, x, y) { ops.push({ op: 'strokeText', text, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, x, y }); },
      createLinearGradient() { return { kind: 'linearGradient', stops: [], addColorStop(p, c) { this.stops.push([p, c]); } }; },
      createRadialGradient() { return { kind: 'radialGradient', stops: [], addColorStop(p, c) { this.stops.push([p, c]); } }; },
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
    getContext() {
      if (!this._ctx) this._ctx = createMockCanvasContext(this);
      return this._ctx;
    }
    get type() {
      return (this.attrs.type || (this.tagName === 'SELECT' ? 'select-one' : '')).toLowerCase();
    }
    set type(v) {
      this.setAttribute('type', v);
    }
    get name() {
      return this.attrs.name || '';
    }
    set name(v) {
      this.setAttribute('name', v);
    }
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
        for (const c of this.children) {
          if (c.tagName === 'OPTION') c._selected = (c.value === this._value);
        }
      }
    }
    get innerHTML() {
      return this._innerHTML;
    }
    set innerHTML(htmlStr) {
      this._innerHTML = String(htmlStr ?? '');
      this.children = [];
      parseFragmentInto(this, this._innerHTML);
    }
    get textContent() {
      return (this._text || '') + this.children.map((c) => c.textContent).join('');
    }
    set textContent(v) {
      this.children = [];
      this._text = String(v ?? '');
    }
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
          for (const el of allElements) {
            if (el !== this && el.type === 'radio' && el.name === this.name) el.checked = false;
          }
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
        if (this.name) {
          for (const el of allElements) {
            if (el !== this && el.type === 'radio' && el.name === this.name) el.checked = false;
          }
        }
        fireDomAndJq(this, 'change');
      }
      fireDomAndJq(this, 'click');
    }
  }

  function decodeEntities(s) {
    return String(s || '')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }

  function parseFragmentInto(parent, markup) {
    let cur = parent;
    for (const [full, tag, attrs = '', end] of markup.matchAll(/<!--[\s\S]*?-->|<([a-z][\w-]*)(\s(?:[^>"']|"[^"]*"|'[^']*')*)?>|<\/([a-z][\w-]*)>|([^<]+)/ig)) {
      if (full.startsWith('<!--')) continue;
      if (!tag && !end) {
        if (cur && full.trim() && cur.children.length === 0) {
          cur._text = (cur._text || '') + decodeEntities(full.trim());
        }
        continue;
      }
      if (end) {
        if (cur !== parent && cur.tagName === end.toUpperCase()) cur = cur.parentElement || parent;
        continue;
      }
      const node = cur.appendChild(new Element(tag));
      for (const [, k, , v] of attrs.matchAll(/([\w-]+)=(["'])(.*?)\2/g)) {
        node.setAttribute(k, decodeEntities(v));
      }
      if (/\bdisabled\b/i.test(attrs.replace(/([:\w-]+)=["'][^"']*["']/g, ''))) node.disabled = true;
      if (/\bchecked\b/i.test(attrs)) node.setAttribute('checked', 'checked');
      if (/\bselected\b/i.test(attrs)) node._selected = true;
      if (/\bhidden\b/i.test(attrs) && !/class=["'][^"']*hidden/i.test(attrs)) node.hidden = true;
      if (!attrs.trim().endsWith('/') && !/^(input|img|br|hr|source|link|meta)$/i.test(tag)) {
        cur = node;
      }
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
    for (const idM of rest.matchAll(/#([\w-]+)/g)) {
      if (el.id !== idM[1]) return false;
    }
    for (const clsM of rest.matchAll(/\.([\w-]+)/g)) {
      if (!el.classList.contains(clsM[1])) return false;
    }
    for (const pseudoM of rest.matchAll(/:(checked|checkbox)/g)) {
      if (pseudoM[1] === 'checked' && !el.checked) return false;
      if (pseudoM[1] === 'checkbox' && !(el.tagName === 'INPUT' && el.type === 'checkbox')) return false;
    }
    for (const attrM of rest.matchAll(/\[([\w-]+)(?:([*^$]?=)["']?([^"'\]]*)["']?)?\]/g)) {
      const [, attrName, op, expected] = attrM;
      const actual = attrName === 'id' ? (el.id || '') : (el.getAttribute(attrName) ?? '');
      if (!op) {
        if (el.getAttribute(attrName) === null && !(attrName === 'id' && el.id)) return false;
      } else if (op === '=' && actual !== expected) return false;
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
      if (i === chain.length - 1) {
        if (!matchesSimple(cur, chain[i])) return false;
      } else {
        let anc = cur.parentElement;
        while (anc && !matchesSimple(anc, chain[i])) anc = anc.parentElement;
        if (!anc) return false;
        cur = anc;
      }
    }
    return true;
  }

  function matchesSelector(el, sel) {
    return String(sel).split(',').some((s) => matchesCompound(el, s.trim()));
  }

  const document = Object.assign(new EventTarget(), {
    documentElement: { lang },
    readyState: 'complete',
    body: new Element('body'),
    createElement: (t) => new Element(t),
    getElementById: byId,
    querySelector: (sel) => document.body.querySelector(sel),
    querySelectorAll: (sel) => document.body.querySelectorAll(sel),
    execCommand: () => true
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
        if (item.delegate) {
          if (matchesSelector(el, item.delegate)) item.fn.call(el, ev);
        } else if (cur === el || baseType === 'input' || baseType === 'change' || baseType === 'click') {
          if (!item.delegate && cur === el) item.fn.call(cur, ev);
        }
      }
      cur = cur.parentElement;
    }
  }

  function jqSelect(sel, rootNode) {
    if (!sel) return [];
    if (typeof sel === 'function') { sel(); return []; }
    if (sel === document || sel === window) return [sel];
    if (sel instanceof Element) return [sel];
    if (Array.isArray(sel)) return sel;
    const str = String(sel).trim();
    if (/^#[\w-]+$/.test(str) && !rootNode) {
      const found = byId(str.slice(1));
      return found ? [found] : [];
    }
    return (rootNode || document.body).querySelectorAll(str);
  }

  function $(sel) {
    const nodes = jqSelect(sel);
    const api = {
      length: nodes.length,
      each(fn) { nodes.forEach((n, idx) => fn.call(n, idx, n)); return api; },
      find(sub) {
        const subNodes = [];
        nodes.forEach((n) => {
          if (n.querySelectorAll) {
            for (const c of n.querySelectorAll(sub)) if (!subNodes.includes(c)) subNodes.push(c);
          }
        });
        return $(subNodes);
      },
      val(v) {
        if (v === undefined) return nodes[0] ? nodes[0].value : undefined;
        nodes.forEach((n) => { n.value = v; });
        return api;
      },
      text(v) {
        if (v === undefined) return nodes[0] ? nodes[0].textContent : '';
        nodes.forEach((n) => { n.textContent = v; });
        return api;
      },
      html(v) {
        if (v === undefined) return nodes[0] ? nodes[0].innerHTML : '';
        nodes.forEach((n) => { n.innerHTML = v; });
        return api;
      },
      prop(k, v) {
        if (v === undefined) return nodes[0] ? nodes[0][k] : undefined;
        nodes.forEach((n) => {
          n[k] = v;
          if (k === 'checked' && v && n.type === 'radio' && n.name) {
            for (const el of allElements) {
              if (el !== n && el.type === 'radio' && el.name === n.name) el.checked = false;
            }
          }
        });
        return api;
      },
      attr(k, v) {
        if (v === undefined) return nodes[0] ? nodes[0].getAttribute(k) : undefined;
        nodes.forEach((n) => n.setAttribute(k, v));
        return api;
      },
      data(k) {
        if (!nodes[0]) return undefined;
        const camel = String(k).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        return nodes[0].dataset[camel] ?? nodes[0].getAttribute('data-' + k);
      },
      is(checkSel) {
        if (!nodes[0]) return false;
        return matchesSelector(nodes[0], checkSel);
      },
      hasClass(c) { return nodes[0] ? nodes[0].classList.contains(c) : false; },
      addClass(cls) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.add(c))); return api; },
      removeClass(cls) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.remove(c))); return api; },
      toggleClass(cls, force) { String(cls).split(/\s+/).filter(Boolean).forEach((c) => nodes.forEach((n) => n.classList.toggle(c, force))); return api; },
      css(propOrObj, val) {
        if (typeof propOrObj === 'string' && val === undefined) return nodes[0] ? nodes[0].style[propOrObj] : '';
        nodes.forEach((n) => {
          if (typeof propOrObj === 'object') Object.assign(n.style, propOrObj);
          else n.style[propOrObj] = val;
        });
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
        if (!events) {
          nodes.forEach((n) => { n._jqEvents = {}; });
          return api;
        }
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
      trigger(evType) {
        nodes.forEach((n) => { if (n instanceof Element) fireDomAndJq(n, evType); });
        return api;
      },
      focus() { if (nodes[0] && nodes[0].focus) nodes[0].focus(); return api; },
      ready(fn) { fn(); return api; }
    };
    nodes.forEach((n, idx) => { api[idx] = n; });
    return api;
  }

  class MockPickr {
    constructor(opts) {
      this._hex = String(opts.default || '#FFFFFF').toUpperCase();
      this._handlers = {};
    }
    on(ev, fn) {
      this._handlers[ev] = this._handlers[ev] || [];
      this._handlers[ev].push(fn);
    }
    setColor(val, silent) {
      if (!val) return;
      this._hex = String(val).toUpperCase();
      const colorObj = this.getColor();
      if (!silent && this._handlers.change) {
        this._handlers.change.forEach((fn) => fn(colorObj));
      }
    }
    getColor() {
      const hex = this._hex;
      return { toHEXA: () => ({ toString: () => hex }) };
    }
    hide() {}
  }

  const storage = new Map();
  const localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k)
  };

  const alerts = [];
  const window = Object.assign(new EventTarget(), {
    document,
    localStorage,
    $,
    jQuery: $,
    Pickr: { create: (opts) => new MockPickr(opts) },
    AnyheroesChatPro: { open() {} },
    AnyheroesproLiveCaptionStudio: { openOrRefresh: () => Promise.resolve(true) },
    MutationObserver: class { constructor(fn) { this.fn = fn; } observe(el) { observed.set(el, this.fn); } },
    Image: class { set src(v) { this._src = v; } },
    alert: (msg) => alerts.push(String(msg)),
    confirm: () => true,
    Event,
    CustomEvent,
    setTimeout,
    clearTimeout
  });
  window.window = window;

  const sandbox = {
    window,
    document,
    localStorage,
    $,
    jQuery: $,
    Pickr: window.Pickr,
    MutationObserver: window.MutationObserver,
    Image: window.Image,
    Event,
    CustomEvent,
    alert: window.alert,
    confirm: window.confirm,
    console,
    setTimeout,
    clearTimeout,
    Buffer,
    process,
    require,
    __dirname: path.join(ROOT, 'plugin/js')
  };

  vm.runInNewContext(read('plugin/js/addCaptions.js'), sandbox, { filename: 'addCaptions.js' });
  vm.runInNewContext(read('plugin-src/js/caption-studio.js'), sandbox, { filename: 'caption-studio.js' });

  // Seed realistic 6-word Arabic transcript with 1 important keyword
  const sampleWords = [
    { text: 'عندهم', start: 0.0, end: 0.35, important: false },
    { text: 'مشكلة', start: 0.35, end: 0.70, important: true },
    { text: 'بسيطة', start: 0.70, end: 1.05, important: false },
    { text: 'جداً', start: 1.05, end: 1.35, important: false },
    { text: 'في', start: 1.35, end: 1.55, important: false },
    { text: 'العيادة', start: 1.55, end: 2.00, important: false }
  ];
  const initParams = window.g_captions_styled.getCaptionRenderParams();
  window.g_captions_styled.originalCaptions = sampleWords;
  window.g_captions_styled.editedCaptions.chunks = window.g_captions_styled.splitCaptionsToChunks(sampleWords, initParams);

  function clickPreset(partialOrExactName) {
    const btns = byId('container-caption-graphics-presets').querySelectorAll('.caption-preset-btn[data-preset]');
    const btn = btns.find((b) => b.getAttribute('data-preset') === partialOrExactName) ||
      btns.find((b) => (b.getAttribute('data-preset') || '').includes(partialOrExactName));
    assert.ok(btn, `Preset button "${partialOrExactName}" must exist`);
    btn.click();
    return btn;
  }

  function renderSampleFrame(chunkIdx = 0, wordIdx = 0) {
    const canvas = byId('captions-canvas-container-canvas');
    const ctx = canvas.getContext('2d');
    ctx.ops.length = 0;
    const params = window.g_captions_styled.getCaptionRenderParams();
    const chunk = window.g_captions_styled.editedCaptions.chunks[chunkIdx] || {
      text: 'عندهم مشكلة بسيطة',
      start: 0,
      end: 1.1,
      important: false,
      words: sampleWords.slice(0, 3)
    };
    window.g_captions_styled.drawCaptionChunkOnContext(ctx, chunk, wordIdx, params, 1080, 1920, {
      chunkIndex: chunkIdx,
      elapsedSec: 0.25,
      durationSec: 1.0,
      wordElapsedSec: 0.15,
      wordDurationSec: 0.35,
      isPlaying: false
    });
    return { ops: [...ctx.ops], params, chunk };
  }

  return { byId, window, document, $, clickPreset, renderSampleFrame, alerts };
}

test('Switching from Smart Box / Box follow to Hormozi or Outline leaves ZERO background box or karaoke pill bleed', () => {
  const { window, clickPreset, renderSampleFrame } = mountFullAddCaptionsHarness('ar');

  // 1. Activate Smart Box (moving karaoke-box pill + white text, NO full-phrase background box!)
  clickPreset('anyheroespro Smart Box');
  const smartFrame = renderSampleFrame(0, 0);
  assert.equal(smartFrame.params.box, false, 'Smart Box keeps full-phrase background box OFF so only the moving pill renders');
  assert.equal(smartFrame.params.display_mode, 'karaoke-box');
  assert.ok(
    smartFrame.ops.some((o) => o.op === 'fillShape' && o.isRoundedBox),
    'Smart Box draws rounded 3D moving active-word pill shape'
  );

  // 2. Activate Box follow (purple animation_box = true)
  clickPreset('Box follow');
  const boxFollowFrame = renderSampleFrame(0, 0);
  assert.equal(boxFollowFrame.params.animation_box, true);
  assert.equal(boxFollowFrame.params.animation_box_colour.toUpperCase(), '#8B5CF6');

  // 3. Switch to Hormozi -> must have ZERO box, ZERO animation_box, ZERO karaoke-box pill drawn on canvas!
  clickPreset('Hormozi');
  const hormoziFrame = renderSampleFrame(0, 0);
  assert.equal(hormoziFrame.params.box, false, 'Hormozi disables phrase box');
  assert.equal(hormoziFrame.params.animation_box, false, 'Hormozi clears Box follow animation_box');
  assert.equal(hormoziFrame.params.animation_box_pop, false, 'Hormozi clears Smart Box animation_box_pop');
  assert.equal(hormoziFrame.params.keyword_glow, false, 'Hormozi clears Smart Box 3D box keyword_glow');
  assert.notEqual(
    window.g_captions_styled ? window.g_captions_styled.getEffectiveDisplayMode(hormoziFrame.params) : hormoziFrame.params.display_mode,
    'karaoke-box',
    'Hormozi must NOT stay trapped in karaoke-box mode'
  );
  assert.equal(hormoziFrame.params.animation_highlight, true, 'Hormozi enables yellow active word highlight');
  assert.equal(hormoziFrame.params.animation_highlight_colour.toUpperCase(), '#FFD600');
  assert.equal(
    hormoziFrame.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox).length,
    0,
    'Hormozi must draw ZERO background boxes or active-word karaoke pills on canvas'
  );

  // 4. Switch to Outline -> must use #00E5FF cyan text (not overridden by previous #FFFFFF normal_font_colour), ZERO yellow highlight bleed, ZERO boxes!
  clickPreset('Outline');
  const outlineFrame = renderSampleFrame(0, 0);
  assert.equal(outlineFrame.params.box, false);
  assert.equal(outlineFrame.params.animation_box, false);
  assert.equal(outlineFrame.params.animation_highlight, false, 'Outline clears Hormozi yellow highlight');
  assert.equal(outlineFrame.params.outline, true);
  assert.equal(outlineFrame.params.outline_width, 8);
  assert.equal(outlineFrame.params.normal_font_colour.toUpperCase(), '#00E5FF', 'Outline normal_font_colour reflects #00E5FF cyan');
  assert.equal(
    outlineFrame.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox).length,
    0,
    'Outline draws ZERO background boxes on canvas'
  );
  const textFills = outlineFrame.ops.filter((o) => o.op === 'fillText');
  assert.ok(textFills.length > 0 && textFills.every((t) => String(t.fillStyle).toUpperCase() === '#00E5FF'), 'All Outline words render in #00E5FF cyan');
});

test('Switching across Reveal on black, Small text, One word, and back to Royal Sapphire / Smart Box isolates colors, shape styles, opacity, and word grouping 100%', () => {
  const { byId, window, clickPreset, renderSampleFrame } = mountFullAddCaptionsHarness('ar');

  // 1. Reveal on black: black flat rounded box (#000000), reveal=true (future words dimmed), NO emerald/blue 3D glassy pill
  clickPreset('Reveal on black');
  const revealFrame = renderSampleFrame(0, 0);
  assert.equal(revealFrame.params.box, true);
  assert.equal(revealFrame.params.normal_box_colour.toUpperCase(), '#000000', 'Reveal on black box is #000000, not shadowed by emerald #0E6640');
  assert.notEqual(revealFrame.params.shape_style, '3d-glassy', 'Reveal on black uses flat rounded box, not 3D glassy dome');
  assert.equal(revealFrame.params.animation_reveal, true);
  assert.equal(window.g_captions_styled.getEffectiveDisplayMode(revealFrame.params), 'plain', 'Reveal on black does not draw a karaoke active pill');

  // 2. Switch to Royal Sapphire: must clear animation_reveal (zero 30% opacity bleed!) and restore 3D glassy Royal Sapphire + Bronze
  clickPreset('anyheroespro Royal Sapphire');
  const sapphireFrame = renderSampleFrame(0, 0);
  assert.equal(sapphireFrame.params.animation_reveal, false, 'Royal Sapphire clears Reveal on black dimming');
  assert.equal(sapphireFrame.params.shape_style, '3d-glassy');
  assert.equal(sapphireFrame.params.display_mode, 'karaoke-box');
  assert.equal(sapphireFrame.params.normal_box_colour.toUpperCase(), '#1D49C6');
  assert.equal(sapphireFrame.params.keyword_box_colour.toUpperCase(), '#D97706');
  const sapphireTexts = sapphireFrame.ops.filter((o) => o.op === 'fillText');
  assert.ok(sapphireTexts.every((t) => t.globalAlpha >= 0.99), 'Zero 30% reveal opacity bleed on Royal Sapphire words');

  // 3. Switch to One word: max_words_per_line=1 re-partitions chunks to 1 word per chunk, gold #FFB800 text, ZERO box even in word-by-word mode
  clickPreset('One word');
  const oneWordChunks = window.g_captions_styled.editedCaptions.chunks;
  assert.ok(oneWordChunks.length >= 5, `One word preset re-partitioned 6 words into 1-word chunks (got ${oneWordChunks.length})`);
  assert.ok(oneWordChunks.every((c) => c.words.length === 1), 'Every chunk in One word preset has 1 word');
  const oneWordFrame = renderSampleFrame(0, 0);
  assert.equal(oneWordFrame.params.box, false);
  assert.equal(oneWordFrame.params.normal_font_colour.toUpperCase(), '#FFB800');
  assert.equal(
    oneWordFrame.ops.filter((o) => o.op === 'fillShape' && o.isRoundedBox).length,
    0,
    'One word draws ZERO background box when box=false'
  );

  // 4. Switch to Small text: max_words_per_line=6 re-partitions back into compact multi-word subtitle line, #111827 dark slate box, animation=false
  clickPreset('Small text');
  const smallChunks = window.g_captions_styled.editedCaptions.chunks;
  assert.equal(smallChunks.length, 1, 'Small text (max 6 words, uniform subtitle style) re-merged the 6 words into 1 clean subtitle line');
  const smallFrame = renderSampleFrame(0, 0);
  assert.equal(smallFrame.params.normal_box_colour.toUpperCase(), '#111827');
  assert.equal(smallFrame.params.animation, false);
  assert.equal(smallFrame.params.text_motion, 'none', 'Small text sets text_motion to none so static export is clean');

  // 5. Switch back to Smart Box (Golden Standard): 100% pristine Classic Emerald #0E6640 + Orange #FD7D00 + 3D Glassy + Elastic Pop
  clickPreset('anyheroespro Smart Box');
  const restoredSmart = renderSampleFrame(0, 0);
  assert.equal(restoredSmart.params.display_mode, 'karaoke-box');
  assert.equal(restoredSmart.params.shape_style, '3d-glassy');
  assert.equal(restoredSmart.params.normal_box_colour.toUpperCase(), '#0E6640');
  assert.equal(restoredSmart.params.normal_font_colour.toUpperCase(), '#FFFFFF');
  assert.equal(restoredSmart.params.keyword_box_colour.toUpperCase(), '#FD7D00');
  assert.equal(restoredSmart.params.keyword_font_colour.toUpperCase(), '#FFFFFF');
  assert.equal(restoredSmart.params.text_motion, 'elastic-3d-pop');
  assert.equal(byId('ah-cs-pos-y-num').value, '66', 'Caption Studio Y-position synced to preset vertical_position 66');
});

test('Active preset card selection, branded palette bar, and custom saved presets stay 100% synchronized with zero conflicting active highlights', () => {
  const { byId, clickPreset } = mountFullAddCaptionsHarness('ar');

  const presetsContainer = byId('container-caption-graphics-presets');
  const pEmerald = byId('ah-cs-palette-classic-emerald');
  const pSapphire = byId('ah-cs-palette-royal-sapphire');

  // 1. Selecting Royal Sapphire preset marks ONLY Royal Sapphire preset button active AND highlights matching Royal Sapphire palette button
  const sapphireBtn = clickPreset('anyheroespro Royal Sapphire');
  const activeAfterSapphire = presetsContainer.querySelectorAll('.caption-preset-btn[data-preset]').filter((b) => b.getAttribute('aria-pressed') === 'true');
  assert.equal(activeAfterSapphire.length, 1, 'Exactly one preset card is marked aria-pressed="true"');
  assert.equal(activeAfterSapphire[0], sapphireBtn);
  assert.equal(pSapphire.getAttribute('aria-pressed'), 'true', 'Royal Sapphire palette button synced to aria-pressed=true');
  assert.equal(pEmerald.getAttribute('aria-pressed'), 'false', 'Classic Emerald palette button cleared');

  // 2. Selecting Hormozi (no-box yellow highlight preset) marks ONLY Hormozi active and clears all box-palette aria-pressed flags
  const hormoziBtn = clickPreset('Hormozi');
  const activeAfterHormozi = presetsContainer.querySelectorAll('.caption-preset-btn[data-preset]').filter((b) => b.getAttribute('aria-pressed') === 'true');
  assert.equal(activeAfterHormozi.length, 1);
  assert.equal(activeAfterHormozi[0], hormoziBtn);
  assert.equal(pSapphire.getAttribute('aria-pressed'), 'false', 'Box palette highlight cleared when non-box Hormozi preset is active');
  assert.equal(pEmerald.getAttribute('aria-pressed'), 'false');

  // 3. Clicking a branded palette while on Hormozi cleanly activates moving-pill karaoke-box mode (box=false, display_mode=karaoke-box) without yellow Hormozi highlight bleed
  pEmerald.click();
  assert.equal(byId('checkbox-captions-graphics-box').checked, false, 'Clicking a branded palette keeps full-phrase background box OFF (moving pill only)');
  assert.equal(byId('select-captions-display-mode').value, 'karaoke-box', 'Clicking a branded palette activates moving karaoke-box mode');
  assert.equal(byId('checkbox-captions-graphics-animation-highlight').checked, false, 'Clicking palette clears conflicting Hormozi text highlight');

  // 4. Saving a custom preset captures full selector/Pickr state and restores it cleanly even after switching to a completely different preset
  byId('checkbox-captions-graphics-box').checked = true;
  byId('range-captions-graphics-font-size').value = '88';
  byId('input-captions-normal-box-colour').value = '#123456';
  byId('new-graphics-captions-preset-name').value = 'My Studio Look';
  byId('button-new-graphics-captions-preset-save').click();

  // Switch away to Outline
  clickPreset('Outline');
  assert.equal(byId('checkbox-captions-graphics-box').checked, false);
  assert.equal(byId('range-captions-graphics-font-size').value, '82');

  // Switch back to saved custom preset -> must restore font-size 88 and box #123456 with box=true!
  clickPreset('My Studio Look');
  assert.equal(byId('range-captions-graphics-font-size').value, '88', 'Custom saved preset restores font size 88');
  assert.equal(byId('checkbox-captions-graphics-box').checked, true, 'Custom saved preset restores box=true');
  assert.equal(byId('input-captions-normal-box-colour').value.toUpperCase(), '#123456', 'Custom saved preset restores custom box color');
});
