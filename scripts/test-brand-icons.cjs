'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const test = require('node:test'), assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const keys = 'openai gemini googlecloud anthropic claude fal deepgram elevenlabs facebook instagram x linkedin pinterest behance dribbble vimeo soundcloud tumblr youtube tiktok threads github email website ycombinator'.split(' ');
// Check command arity and finite coordinates without depending on a browser or npm.
function validPath(d) {
  const arity = {M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0};
  assert.match(d,/^[Mm][\dMmZzLlHhVvCcSsQqTtAaEe.,+\s-]{12,}$/);
  for (const group of d.match(/[MmZzLlHhVvCcSsQqTtAa][^MmZzLlHhVvCcSsQqTtAa]*/g)) {
    const step=arity[group[0].toUpperCase()];
    const values=group.slice(1).match(/[+-]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][+-]?\d+)?/g) || [];
    assert.ok(values.every(v=>Number.isFinite(Number(v))));
    // Arc flags may be combined with the following coordinate (e.g. 0112).
    if (step !== 7) assert.ok(step ? values.length>=step && values.length%step===0 : !values.length,group);
  }
}
function load() {
  const context = {window:{}};
  vm.runInNewContext(read('plugin-src/js/brand-icons.js'), context);
  return {icons:context.window.AnyheroesBrandIcons,context};
}
test('CEP and website provide one DOM-free brand API', () => {
  const file = 'plugin-src/js/brand-icons.js';
  assert.ok(fs.existsSync(path.join(__dirname,'..',file)), 'Missing shared icon set');
  const bytes = file => fs.readFileSync(path.join(__dirname, '..', file));
  assert.deepEqual(bytes(file),bytes('website/assets/js/brand-icons.js'));
  assert.doesNotMatch(read(file), /innerHTML/);
  const {icons} = load();
  assert.deepEqual(Array.from(icons.list,i=>i.key).sort(),keys.slice().sort());
  for (const key of keys) {
    const icon = icons.get(key);
    assert.equal(icon.key,key); assert.ok(icon.label);
    assert.equal(icon.viewBox,'0 0 24 24'); assert.match(icon.color,/^#[a-f0-9]{6}$/i);
    validPath(icon.path);
    assert.equal(icons.forLabel(icon.label),key,icon.label);
    for (const suffix of ['', '-mono']) {
      const name = `${key}${suffix}.svg`, svg = read('media/brand/'+name);
      assert.deepEqual(bytes('website/assets/img/brand/'+name),bytes('media/brand/'+name),name);
      assert.ok(svg.includes(`d="${icon.path}"`),name);
      assert.ok(svg.includes(`fill="${suffix ? '#ffffff' : icon.color}"`),name);
      assert.match(svg,/viewBox="0 0 24 24"/); assert.doesNotMatch(svg,/script|foreignObject|href=/i);
    }
    assert.equal(icons.markup(key,24),read(`media/brand/${key}-mono.svg`).trim());
  }
});
test('X keeps its data identity and plain label', () => {
  const {icons}=load();
  assert.equal(icons.get('x').label,'X');
  assert.equal(icons.forLabel('X'),'x');
  assert.equal(icons.displayLabel('X'),'X');
  assert.equal(icons.forLabel(icons.displayLabel('X')),'x');
  for (const label of ['LinkedIn Company','X (Twitter)','GitHub']) assert.equal(icons.displayLabel(label),label);
});
test('LinkedIn uses an inset lowercase in rather than the old capital initials', () => {
  const icon=load().icons.get('linkedin');
  assert.equal(icon.color,'#0a66c2');
  assert.notEqual(icon.path,'M3 4H6V17H13V20H3ZM16 4H19V20H16Z');
  assert.equal(icon.path.match(/Z/gi).length,4,'rounded square, i dot, i stem, n');
});
test('all social links, chat models and aliases resolve by identity, not gateway', () => {
  const {icons,context} = load();
  vm.runInNewContext(read('website/assets/js/brand-links.js'),context);
  for (const {label} of context.window.AnyheroesBrandLinks) {
    assert.equal(icons.forLabel(label),label.toLowerCase().replace(' company',''),label);
  }
  const models = require('../plugin-src/bridge/chat-director.cjs').models();
  assert.equal(models.length,17);
  for (const {id,label} of models) {
    const key = id === 'panel' ? null : id.startsWith('openai/') ? 'openai' : id.startsWith('vertex-api/') ? 'googlecloud' : id.startsWith('anthropic/') ? 'claude' : id.startsWith('x-ai/') ? 'x' : 'gemini';
    assert.equal(icons.forLabel(label),key,label);
    assert.equal(icons.forLabel(id),key,id);
  }
  for (const [label,key] of Object.entries({'GPT-6.3 Astra':'openai',ChatGPT:'openai','Gemini 2.5 Pro':'gemini','Vertex AI':'googlecloud','fal.ai':'fal',Claude:'claude',Email:'email',Website:'website',GitHub:'github','Y Combinator':'ycombinator','YC Paxel':'ycombinator',unknown:null,constructor:null,'Example text':null})) assert.equal(icons.forLabel(label),key,label);
});
test('SVG titles remain plain text, decorative defaults are hidden, markup is size-safe', () => {
  const {icons,context} = load();
  context.window.document = context.document = {createElementNS(ns,name){
    assert.equal(ns,'http://www.w3.org/2000/svg');
    return {name, attrs:{}, children:[], setAttribute(k,v){this.attrs[k]=String(v);},appendChild(c){this.children.push(c);}};
  }};
  for (const key of keys) {
    assert.equal(icons.svg(key).children[0].attrs.fill,'#ffffff',key);
    assert.equal(icons.svg(key,{color:'brand'}).children[0].attrs.fill,icons.get(key).color,key);
    assert.match(icons.markup(key),/fill="#ffffff"/);
  }
  const a=icons.svg('youtube');
  assert.equal(a.name,'svg'); assert.equal(a.attrs.width,'16'); assert.equal(a.attrs['aria-hidden'],'true');
  const title='<test>&', b=icons.svg('youtube',{title,size:27});
  assert.equal(b.attrs.width,'27'); assert.notEqual(b.attrs['aria-hidden'],'true');
  assert.equal(b.children[0].name,'title'); assert.equal(b.children[0].textContent,title);
  assert.equal(b.children[1].attrs.d,icons.get('youtube').path);
  assert.doesNotMatch(icons.markup('youtube','2" onclick="bad'),/onclick/);
  assert.equal(icons.get('__proto__'),null);assert.equal(icons.svg('constructor'),null);assert.equal(icons.markup('missing'), '');
});
