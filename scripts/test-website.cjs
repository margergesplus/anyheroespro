'use strict';
// Static delivery contracts for both Pages and the Squarespace code block. No network.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const site = path.join(root, 'website');
const read = file => fs.readFileSync(path.join(site, file), 'utf8');
const html = read('index.html');
const attrs = name => [...html.matchAll(new RegExp(`\\s${name}="([^"]+)"`, 'g'))].map(match => match[1]);
const ids = attrs('id');

test('static preview links to setup without advertising an unpublished download', () => {
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(schema.softwareVersion, '1.6.2');
  assert.deepEqual(attrs('data-panel-version'), [schema.softwareVersion]);
  const md = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.doesNotMatch(md, /Download v1\.6\.3|anyheroespro-v1\.6\.3\.zip/);
  assert.match(md, /releases\/download\/v1\.6\.2\/anyheroespro-v1\.6\.2\.zip/);
  assert.equal(schema.downloadUrl, undefined);
  const stableZip = 'https://github.com/margergesplus/anyheroespro/releases/download/v1.6.2/anyheroespro-v1.6.2.zip';
  assert.ok(html.includes(`id="stableZip" href="${stableZip}"`));
  assert.ok(fs.readFileSync(path.join(root,'squarespace/code-block.html'),'utf8').includes(`id="stableZip" href="${stableZip}"`));
  assert.ok(!attrs('href').some(href => href.includes('/releases/latest')));
  assert.equal(html.match(/id="downloadBtn" href="([^"]+)"/)[1], '#install');
  assert.ok(html.includes('v' + schema.softwareVersion));
});

test('links, accessibility relationships and contact field names survive embedding', () => {
  assert.equal(new Set(ids).size, ids.length, 'duplicate ID');
  const refs = attrs('href').filter(link => link.startsWith('#')).map(link => link.slice(1));
  for (const id of [...refs, ...attrs('for'), ...attrs('aria-controls'), ...attrs('aria-labelledby'), ...attrs('aria-describedby')]) {
    for (const item of id.split(/\s+/)) assert.ok(ids.includes(item), `missing target ${item}`);
  }
  for (const id of ['contactForm','formStatus','langBtn','navlinks','downloadBtn','engines','how','rules','captions','paxel','paxelStage','paxelImage','paxelToggle','keys','stack','install','faq','contact','chat','bridge']) assert.ok(ids.includes(id), id);
  for (const name of ['name','email','topic','message','website']) assert.ok(attrs('name').includes(name), name);
});

test('every visible bilingual label resolves, including controls and playback state', () => {
  const window = {};
  vm.runInNewContext(read('assets/js/i18n.js'), { window });
  const { ar, en } = window.AHP_I18N;
  for (const key of [...attrs('data-i18n'), ...attrs('data-label')]) assert.ok(ar[key]?.trim(), key);
  for (const key of ['pause','play','motion.error','st.mailto','copied','copy','err.name_required','err.email_invalid','err.message_too_short']) {
    assert.ok(ar[key] && en[key], key);
  }
});

const reactions = { cut:'motion', chat:'thinking', audio:'audio', load:'loading', bridge:'link', arrange:'arrange', focus:'focus', caption:'caption', export:'export', review:'done' };

test('only the selected reaction is requested; all ten clips and the still ship with the site', () => {
  assert.equal((html.match(/<video\b/g) || []).length, 1);
  assert.ok(!/<(?:video|source)\b[^>]*\ssrc=/.test(html), 'do not eagerly download video on reduced motion');
  const clips = attrs('data-src');
  assert.deepEqual(attrs('data-scene'), Object.keys(reactions));
  assert.deepEqual(clips.map(x => path.basename(x)), Object.values(reactions).map(key => `anyheroespro-motion.${key}.webm`));
  assert.equal(html.match(/id="sceneIndex">([^<]+)/)[1], '01 / 10');
  const portrait = attrs('src').find(x => x.endsWith('/anyheroespro-portrait.png'));
  assert.ok(portrait, 'still fallback');
  for (const asset of [...clips, portrait]) {
    assert.ok(asset.startsWith('assets/'), `must be CDN-rewritable: ${asset}`);
    const shipped = fs.readFileSync(path.join(site, asset));
    assert.ok(shipped.equals(fs.readFileSync(path.join(root, 'plugin/assets', path.basename(asset)))), asset);
  }
});

// Resolve official channels from the two columns in the project's support table, not from the UI.
const brands = ['ANYHEROES', 'MarGerges Plus'];
const support = fs.readFileSync(path.join(root,'README.md'), 'utf8').split(/\r?\n/)
  .filter(line => /^\| (?:<picture>.*?<\/picture> )?(Email|Web|Facebook|Instagram|X|LinkedIn|Pinterest|YouTube|Behance|Vimeo)\b/.test(line) || line.includes('](https://x.com/'));
function official(brand) {
  const urls = support.flatMap(row => [...row.split('|')[brands.indexOf(brand)+2].matchAll(/\]\(([^)]+)\)/g)].map(m => m[1]));
  urls.push('https://github.com/margergesplus' + (brand === 'ANYHEROES' ? '/anyheroespro' : ''));
  return urls.sort();
}

function channelIcon(label) {
  return `assets/img/brand/${label.split(' ')[0].toLowerCase()}-mono.svg`;
}

test('both public channel lists remain visible and complete without JavaScript', () => {
  const footer = html.split('<footer')[1].split('</footer>')[0];
  assert.equal(footer.includes('<details>'), false, 'do not hide channels behind closed disclosure widgets');
  for (const brand of brands) {
    const group = footer.match(new RegExp(`<nav data-brand-links="${brand}" aria-label="${brand} channels" dir="ltr">([\\s\\S]*?)</nav>`));
    assert.ok(group, brand);
    assert.deepEqual([...group[1].matchAll(/href="([^"]+)"/g)].map(m => m[1]).sort(), official(brand));
    const links = [...group[1].matchAll(/<a\b([^>]*)>(<img [^>]+>)([^<]*)<\/a>/g)];
    assert.equal(links.length,official(brand).length);
    assert.equal(links.filter(([,attributes]) => attributes.includes('href="https://x.com/')).length, 1);
    for (const [,attributes,icon,platform] of links) {
      if (attributes.includes('href="https://x.com/')) {
        assert.equal(platform, '');
        assert.ok(attributes.includes(`aria-label="X — ${brand}"`));
        assert.ok(icon.includes(channelIcon('X')));
        assert.match(icon, /width="22" height="22"/);
        continue;
      }
      assert.ok(attributes.includes(`aria-label="${platform} — ${brand}"`), `${platform} — ${brand}`);
      assert.doesNotMatch(attributes + icon, /aria-labelledby=|role=/);
      assert.ok(icon.includes(`src="${channelIcon(platform)}"`));
      assert.match(icon,/alt=""/);
      assert.match(icon,/width="16" height="16"/);
    }
  }
});

test('shared channel records cover all 19 project profiles, official emails, site and GitHub', () => {
  const scripts = attrs('src').map(src => src.split('?')[0]).filter(src => src.endsWith('.js'));
  assert.ok(scripts.includes('assets/js/brand-links.js'), 'missing shared links');
  assert.ok(scripts.includes('assets/js/brand-icons.js'), 'missing icon library');
  assert.ok(scripts.indexOf('assets/js/brand-icons.js') < scripts.indexOf('assets/js/site.js'));
  assert.ok(scripts.indexOf('assets/js/brand-links.js') < scripts.indexOf('assets/js/site.js'));
  const window = {};
  vm.runInNewContext(read('assets/js/brand-links.js'), {window});
  const links = Array.from(window.AnyheroesBrandLinks);
  assert.equal(links.length, 25);
  for (const brand of brands) {
    const records = links.filter(link => link.brand === brand);
    assert.deepEqual(records.map(link => link.url).sort(), official(brand));
    assert.equal(records.find(link => link.url.startsWith('https://x.com/')).label, 'X');
    assert.equal(new Set(records.map(link => link.label.trim())).size, records.length);
    assert.ok(records.every(link => link.label.trim()));
  }
});

test('dark website uses white monochrome artwork for every brand, including LinkedIn', () => {
  const paths = new Set(attrs('src').filter(src => src.startsWith('assets/img/brand/')));
  assert.ok(paths.has(channelIcon('LinkedIn')));
  for (const src of paths) {
    assert.match(src, /-mono\.svg$/);
    const svg = read(src);
    assert.match(svg, /<path\b/);
    const fills = [...svg.matchAll(/\bfill="([^"]+)"/g)].map(m => m[1]);
    assert.ok(fills.some(color => /^#fff(?:fff)?$/i.test(color)), `${src}: ${fills}`);
    assert.ok(fills.every(color => /^(#fff(?:fff)?|none)$/i.test(color)), `${src}: ${fills}`);
  }
});

test('provider names keep decorative 16px icons outside translated text', () => {
  const body = html.split('<body>')[1];
  const names = new Map([['GPT-6.3 Astra','openai'],['fal.ai','fal'],['GitHub','github'],['Vertex AI','googlecloud'],['OpenAI GPT-6.3 Astra','openai'],['Claude','claude'],['Gemini','gemini'],['Deepgram','deepgram'],['ElevenLabs','elevenlabs'],['Y Combinator','ycombinator']]);
  for (const [label,key] of names) {
    const icon = `<img class="brand-icon" src="assets/img/brand/${key}-mono.svg" alt="" width="16" height="16">`;
    assert.ok(body.includes(icon + label), `missing ${label}`);
  }
  for (const [,tag,contents] of body.matchAll(/<([a-z0-9]+)\b[^>]*data-i18n="[^"]+"[^>]*>([\s\S]*?)<\/\1>/g)) {
    assert.ok(!contents.includes('class="brand-icon"'), `language change would remove icon in ${tag}`);
  }
});

const chapters = ['super','chat','bridge','captions','masters','language'];

test('GitHub and both site builds keep one X per account and add classic reels outside the original tour', () => {
  const md = fs.readFileSync(path.join(root,'README.md'),'utf8');
  const row = md.split('\n').find(line => line.startsWith('| ') && line.includes('https://x.com/'));
  assert.match(row, /x\.svg" width="22" height="22" alt="X"><\/picture> \|/);
  assert.equal(row.match(/https:\/\/x\.com\//g).length, 2);
  const embed = fs.readFileSync(path.join(root, 'squarespace/code-block.html'), 'utf8');
  for (const file of ['hero','engines','captions','release-150/hero']) {
    const original = `media/${file}.gif`;
    const reel = `assets/img/classic-${file.replace('/hero','')}.gif`;
    assert.ok(md.includes(`src="${original}"`), original);
    assert.ok(html.includes(`data-reel-src="${reel}"`), reel);
    assert.ok(embed.includes(`@main/website/${reel}"`));
    assert.ok(fs.readFileSync(path.join(root,original)).equals(fs.readFileSync(path.join(site,reel))));
  }
  for (const key of ['hero', ...chapters.map(k => 'explain-'+k),'paxel-certificate']) assert.ok(md.includes(`media/release-151/${key}.gif`));
  for (const page of [html,embed]) {
    assert.equal((page.match(/x-mono\.svg" alt="" width="22" height="22"><\/a>/g)||[]).length,2);
    const order = ['top','explainer','engines','chat','captions','bridge','install','faq','contact','classics','paxel'];
    const offsets = order.map(id => page.indexOf(`id="${id}"`));
    assert.ok(offsets.every((n,i) => n >= 0 && (!i || n > offsets[i-1])));
    assert.match(page, /id="install" class="band"/);
    assert.match(page, /class="container section split" id="faq"/);
  }
});
const chapterPath = (key,ext) => `assets/img/explain-${key}.${ext}`;

test('six explainer chapters expose CDN-rewritable images, with only the first still in HTML', () => {
  assert.deepEqual(attrs('data-explain'), chapters);
  assert.deepEqual(attrs('data-motion-src'), chapters.map(key => chapterPath(key,'webp')));
  assert.deepEqual(attrs('data-poster-src'), chapters.map(key => chapterPath(key,'png')));
  assert.deepEqual(attrs('src').filter(src => src.includes('explain-')), [chapterPath('super','png')]);
  const image = html.match(/<img [^>]*id="explainImage"[^>]*>/)[0];
  assert.match(image,/loading="lazy"/);
  for (const button of html.matchAll(/<button [^>]*data-explain="([^"]+)"[^>]*>/g)) {
    assert.ok(button[0].includes(`aria-pressed="${button[1] === 'super'}"`));
    assert.match(button[0], /aria-controls="explainStage"/);
  }
});

// Exercise the actual runtime with an offline media/DOM boundary. No browser or host calls.
async function loadSite({ reduce = false, release = null, saveData = false, oldEmbed = false } = {}) {
  class Element extends EventTarget {
    dataset = {}; style = {}; attrs = {}; classList = new Set();
    constructor() { super(); this.classList.remove = this.classList.delete; this.classList.toggle = (name,on) => on ? this.classList.add(name) : this.classList.delete(name); }
    setAttribute(name, value) { this.attrs[name] = String(value); }
    getAttribute(name) { return this.attrs[name]; }
    querySelector(selector) { return nodes[selector] || null; }
    querySelectorAll(selector) {
      if (selector === '[data-scene]') return scenes;
      if (selector === '[data-explain]') return explain;
      if (selector === '[data-reel-src]') return reels;
      if (selector === '[data-brand-links]') return channels;
      if (selector === '[data-i18n]') return [nodes['#sceneCopy'],nodes['#downloadLabel'],nodes['#releaseStatus'],nodes['#explainCaption'],nodes['#explainToggle'],nodes['#explainError']].filter(el => el.dataset.i18n);
      if (selector === '[data-label]') return nodes['#toggleMotion'].dataset.label ? [nodes['#toggleMotion']] : [];
      return [];
    }
    focus() { document.activeElement = this; }
    prepend(child) { this.children = [child,...(this.children || [])]; }
    replaceChildren(...children) { this.children = children; }
    click() { this.dispatchEvent(new Event('click')); }
  }
  const nodes = Object.fromEntries(['#showcase','video','#toggleMotion','use','.track span','#time','#motionError','#sceneIndex','#sceneCopy','#langBtn','#langBtn span','#statVersion','#downloadBtn','#downloadLabel','#releaseStatus'].map(key => [key, new Element()]));
  for (const id of ['explainer','explainCaption','explainImage','explainToggle','explainIndex','explainError','paxel','paxelImage','paxelToggle','paxelCaption']) nodes['#'+id] = new Element();
  const paxelImgMatch = html.match(/<img [^>]*id="paxelImage"[^>]*>/);
  if (paxelImgMatch) {
    nodes['#paxelImage'].dataset.paxelMotion = paxelImgMatch[0].match(/data-paxel-motion="([^"]+)"/)[1];
    nodes['#paxelImage'].dataset.paxelPoster = paxelImgMatch[0].match(/data-paxel-poster="([^"]+)"/)[1];
    nodes['#paxelImage'].src = nodes['#paxelImage'].dataset.paxelPoster;
  }
  const explain = attrs('data-explain').map((key,i) => Object.assign(new Element(), { dataset:{ explain:key, motionSrc:attrs('data-motion-src')[i], posterSrc:attrs('data-poster-src')[i] } }));
  const reels = attrs('data-reel-src').map((src, i) => {
    const image = new Element(), button = new Element(), label = new Element();
    nodes['#reel'+i] = image;
    image.setAttribute('src',src.replace('.gif','.png'));
    image.src = image.getAttribute('src');
    button.setAttribute('aria-controls','reel'+i);
    button.querySelector = key => key === 'span' ? label : null;
    button.dataset.reelSrc = src;
    return button;
  });
  const media = Object.assign(new EventTarget(), {matches:reduce});
  nodes['#stableZip'] = new Element();
  nodes['#packageBtn'] = new Element();
  nodes['#statVersion'].textContent = html.match(/id="statVersion">([^<]+)/)[1];
  nodes['.ahp-site'] = Object.assign(new Element(), {dataset:{edition:attrs('data-edition')[0], panelVersion:attrs('data-panel-version')[0]}});
  nodes['#downloadBtn'].href = html.match(/id="downloadBtn" href="([^"]+)"/)[1];
  for (const id of ['sceneCopy','downloadLabel','releaseStatus','explainCaption','explainToggle']) {
    const match = html.match(new RegExp(`id="${id}"[^>]*data-i18n="([^"]+)">([^<]+)`));
    if (match) { nodes['#'+id].dataset.i18n = match[1]; nodes['#'+id].textContent = match[2]; }
  }
  const scenes = attrs('data-scene').map((scene, i) => Object.assign(new Element(), { dataset:{ scene, src:attrs('data-src')[i] } }));
  const channels = brands.map(brandLinks => Object.assign(new Element(), { dataset:{ brandLinks }, children:[] }));
  const video = nodes.video;
  video.play = async () => { video.paused = false; video.dispatchEvent(new Event('playing')); };
  video.pause = () => { video.paused = true; };
  Object.defineProperty(video, 'src', { get:() => video.getAttribute('src'), set:v => video.setAttribute('src', v) });
  const root = new Element();
  const document = Object.assign(new Element(), { documentElement:root, getElementById:() => null, createElement:() => new Element() });
  if (oldEmbed) {
    const base = 'https://cdn.jsdelivr.net/gh/margergesplus/anyheroespro@main/website/';
    const next = Object.assign(new Element(), { localName:'div', attributes:[] });
    const asset = Object.assign(new Element(), { localName:'button', attributes:[{ name:'data-src', value:attrs('data-src').at(-1) }] });
    next.querySelector = selector => ['#showcase','#contactForm'].includes(selector) ? new Element() : null;
    const chapter = Object.assign(new Element(), {localName:'button', attributes:[{name:'data-motion-src',value:chapterPath('chat','webp')},{name:'data-poster-src',value:chapterPath('chat','png')}]});
    const logo = Object.assign(new Element(), {localName:'img',attributes:[{name:'src',value:channelIcon('GitHub')}]});
    next.querySelectorAll = selector => selector === '*' ? [asset,chapter,logo] : selector === '[data-explain]' ? explain : scenes;
    nodes['.ahp-site'] = new Element();
    root.querySelectorAll = selector => selector === '[data-scene]' ? scenes.slice(0,6) : Element.prototype.querySelectorAll.call(root,selector);
    root.replaceChildren = site => { if (site === next) { root.lastAsset = asset.getAttribute('data-src'); root.chapter = chapter.attrs; root.logo = logo.getAttribute('src'); } };
    document.currentScript = { src:base + 'assets/js/site.js' };
    document.getElementById = id => id === 'ahp-root' ? root : null;
    document.createElement = tag => tag === 'template' ? { content:{ querySelector:() => next } } : new Element();
  }
  const context = vm.createContext({ AbortController, setTimeout, clearTimeout, window:{ matchMedia:() => media }, navigator:{ language:'en', connection:{ saveData } }, document,
    fetch:async url => ({ ok:!url.endsWith('/latest') || !!release, text:async () => html, json:() => url.endsWith('/latest') ? release : {} }) });
  if (attrs('src').includes('assets/js/brand-icons.js') && fs.existsSync(path.join(site,'assets/js/brand-icons.js'))) vm.runInContext(read('assets/js/brand-icons.js'), context);
  if (attrs('src').includes('assets/js/brand-links.js')) vm.runInContext(read('assets/js/brand-links.js'), context);
  vm.runInContext(read('assets/js/i18n.js'), context);
  await vm.runInContext(read('assets/js/site.js'), context);
  await new Promise(resolve => setImmediate(resolve));
  return { nodes, root, scenes, document, video, channels, explain, media, reels };
}

test('both footer groups restore missing slots with descriptive working links even after a locale switch', async () => {
  const {channels,nodes} = await loadSite();
  nodes['#langBtn'].click();
  for (const group of channels) {
    const brand = group.dataset.brandLinks;
    assert.deepEqual(group.children.map(a => a.href).sort(), official(brand));
    for (const link of group.children) {
      if (link.href.startsWith('https://x.com/')) {
        assert.equal(link.textContent, '');
        assert.equal(link.getAttribute('aria-label'), `X — ${brand}`);
        assert.equal(link.children.length, 1);
        assert.equal(link.children[0].src, channelIcon('X'));
        assert.equal(link.children[0].width, 22);
        assert.equal(link.children[0].height, 22);
        continue;
      }
      assert.ok(link.textContent);
      assert.equal(link.getAttribute('aria-label'),`${link.textContent} — ${brand}`);
      assert.equal(link.getAttribute('aria-labelledby'),undefined);
      assert.equal(link.children?.length,1);
      const [icon] = link.children;
      assert.equal(icon.src, channelIcon(link.textContent));
      assert.equal(icon.alt,'');
      assert.equal(icon.width,16);
      assert.equal(icon.height,16);
    }
  }
});

test('classic motion is opt-in and independent of both original players', async () => {
  const {nodes,scenes,explain,reels,media,video} = await loadSite({saveData:true});
  scenes[2].click(); explain[3].click();
  const initial = [video.src, nodes['#explainImage'].src, nodes['#sceneIndex'].textContent];
  assert.equal(reels.length,4);
  for (const [i,button] of reels.entries()) {
    const img = nodes['#reel'+i], poster = img.src;
    assert.match(poster,/\.png$/);
    button.click(); assert.equal(img.src,button.dataset.reelSrc);
    assert.equal(button.querySelector('span').textContent,'Show still');
    button.click(); assert.equal(img.src,poster);
    button.click(); img.dispatchEvent(new Event('error')); assert.equal(img.src,poster);
    button.click(); media.dispatchEvent(Object.assign(new Event('change'),{matches:true}));
    assert.equal(img.src,poster);
    assert.deepEqual([video.src,nodes['#explainImage'].src,nodes['#sceneIndex'].textContent],initial);
  }
});

test('chapter selection keeps imagery, index, translated caption and pressed state together', async () => {
  const {nodes,explain} = await loadSite();
  assert.equal(explain.length,6);
  const captions = new Set();
  for (const [i,button] of explain.entries()) {
    button.click();
    assert.equal(nodes['#explainImage'].src,chapterPath(chapters[i],'webp'));
    assert.equal(nodes['#explainIndex'].textContent,`0${i+1} / 06`);
    assert.deepEqual(explain.filter(el => el.getAttribute('aria-pressed') === 'true'), [button]);
    captions.add(nodes['#explainCaption'].textContent);
    nodes['#langBtn'].click();
    assert.match(nodes['#explainCaption'].textContent,/\p{Script=Arabic}/u);
    nodes['#langBtn'].click();
    assert.match(nodes['#explainCaption'].textContent,/[a-z] /);
  }
  assert.equal(captions.size,6);
});

test('keyboard moves focus with mirrored arrows and supports Home and End', async () => {
  const {nodes,explain,document} = await loadSite();
  assert.equal(explain.length,6);
  const press = (from,key,to) => {
    explain[from].dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key}));
    assert.equal(document.activeElement,explain[to]);
    assert.equal(explain[to].getAttribute('aria-pressed'),'true');
  };
  press(0,'ArrowRight',1);
  press(1,'End',5);
  press(5,'Home',0);
  nodes['#langBtn'].click();
  press(0,'ArrowRight',5);
  press(5,'ArrowLeft',0);
});

test('explainer respects reduced motion and data saver; toggling and media failure restore the right poster', async () => {
  for (const options of [{reduce:true},{saveData:true}]) {
    const {nodes,explain,media} = await loadSite(options);
    const img = nodes['#explainImage'], toggle = nodes['#explainToggle'];
    assert.equal(img.src,chapterPath('super','png'));
    explain[1].click();
    assert.equal(img.src,chapterPath('chat','png'));
    toggle.click();
    assert.equal(img.src,chapterPath('chat','webp'));
    media.dispatchEvent(Object.assign(new Event('change'),{matches:true}));
    assert.equal(img.src,chapterPath('chat','png'));
    toggle.click();
    img.dispatchEvent(new Event('error'));
    assert.equal(img.src,chapterPath('chat','png'));
    img.dispatchEvent(new Event('error'));
    assert.equal(img.hidden,true);
    assert.equal(nodes['#explainError'].hidden,false);
    explain[2].click();
    assert.equal(img.hidden,false);
    assert.equal(nodes['#explainError'].hidden,true);
  }
});

test('reduced motion avoids autoplay; playback, captions and localized controls follow scene selection', async () => {
  const { nodes, root, scenes, video, document } = await loadSite({ reduce:true });
  assert.equal(video.src, undefined);
  scenes[2].click();
  assert.equal(video.src, undefined);
  nodes['#toggleMotion'].click();
  assert.ok(video.src.endsWith('.audio.webm'));
  assert.equal(video.paused, false);
  nodes['#langBtn'].click();
  assert.equal(root.dir, 'rtl');
  assert.match(nodes['#sceneCopy'].textContent, /الحوار/);
  assert.match(nodes['#toggleMotion'].getAttribute('aria-label'), /إيقاف/);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(video.paused, true);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(video.paused, false);
  nodes['#toggleMotion'].click();
  scenes[4].click();
  assert.equal(video.paused, true);
  nodes['#toggleMotion'].click();
  assert.ok(video.src.endsWith('.link.webm'));
});

test('an older six-scene Squarespace shell upgrades its relative media using the trusted CDN', async () => {
  const { root } = await loadSite({oldEmbed:true});
  const base = 'https://cdn.jsdelivr.net/gh/margergesplus/anyheroespro@main/website/assets/img/';
  assert.equal(root.lastAsset, base+'anyheroespro-motion.done.webm');
  assert.equal(root.logo,base+'brand/github-mono.svg');
  assert.equal(root.chapter['data-motion-src'], base+'explain-chat.webp');
  assert.equal(root.chapter['data-poster-src'], base+'explain-chat.png');
});

test('all reactions select one scene, update the index and keep bilingual descriptions', async () => {
  const { scenes, nodes, video } = await loadSite();
  assert.equal(scenes.length, 10);
  for (const [index, scene] of scenes.entries()) {
    scene.click();
    assert.ok(video.src.endsWith(`.${reactions[scene.dataset.scene]}.webm`));
    assert.equal(nodes['#sceneIndex'].textContent, `${String(index+1).padStart(2,'0')} / 10`);
    assert.deepEqual(scenes.filter(button => button.getAttribute('aria-pressed') === 'true'), [scene]);
    const caption = nodes['#sceneCopy'];
    assert.match(caption.textContent, /[a-z] /);
    nodes['#langBtn'].click();
    assert.match(caption.textContent, /\p{Script=Arabic}/u);
    nodes['#langBtn'].click();
  }
});

test('data saver requires opt-in and media errors return to a localized still', async () => {
  const { scenes, nodes, video } = await loadSite({ saveData:true });
  assert.equal(video.src, undefined);
  nodes['#toggleMotion'].click();
  video.error = { code:4 };
  video.dispatchEvent(new Event('error'));
  assert.equal(nodes['#showcase'].classList.has('playing'), false);
  assert.equal(nodes['#motionError'].hidden, false);
  scenes.at(-1).click();
  assert.equal(nodes['#motionError'].hidden, true);
  assert.equal(video.paused, true);
});

const download = tag => `https://github.com/margergesplus/anyheroespro/releases/download/${tag}/app.zip`;
const published = tag => ({ tag_name:tag, assets:[{ name:'app.zip', browser_download_url:download(tag) }] });

test('404, stale, draft, incomplete and misdirected releases leave setup as the fallback', async () => {
  const release = published('v1.6.3');
  for (const result of [null, published('v1.6.1'), {...release,draft:true}, {...release,prerelease:true},
    {...release,assets:[]}, {...release,assets:published('v1.6.2').assets},
    {...release,assets:[{name:'app.zip',browser_download_url:download('v1.6.3').replace('app.zip','../other.zip')}] }]) {
    const { nodes } = await loadSite({ release:result });
    assert.equal(nodes['#downloadBtn'].href, '#install');
    assert.equal(nodes['#statVersion'].textContent, 'v1.6.2');
    assert.equal(nodes['#downloadLabel'].dataset.i18n, 'setup');
    assert.notEqual(nodes['#stableZip'].hidden, true);
  }
});

test('only a published package at or above the preview version enables the localized download', async () => {
  for (const tag of ['v1.6.2','v1.6.3','v1.10.0']) {
    const { nodes } = await loadSite({ release:published(tag) });
    assert.equal(nodes['#downloadBtn'].href, download(tag));
    assert.equal(nodes['#stableZip'].hidden,true);
    assert.equal(nodes['#statVersion'].textContent, tag);
    assert.match(nodes['#downloadLabel'].textContent, /Download/);
    nodes['#langBtn'].click();
    assert.match(nodes['#downloadLabel'].textContent, /تنزيل/);
    assert.match(nodes['#releaseStatus'].textContent, /\p{Script=Arabic}/u);
  }
});

test('title, YC Paxel motion showcase and motion state follow the chosen language and controls', async () => {
  assert.ok(html.includes('https://paxel.ycombinator.com/results/bxgplxpl'), 'Report #1 link');
  assert.ok(html.includes('https://paxel.ycombinator.com/results/dyvbgk1l'), 'Report #2 link');
  assert.ok(html.includes('https://paxel.ycombinator.com/results/sdfk1jtj'), 'Report #3 merged 101-session link');
  assert.ok(fs.existsSync(path.join(site, 'assets/img/paxel-certificate.webp')), 'Paxel animated WebP');
  assert.ok(fs.existsSync(path.join(site, 'assets/img/paxel-certificate.png')), 'Paxel poster PNG');
  const {nodes,document}=await loadSite({reduce:true});
  assert.match(document.title,/anyheroespro v1\.6\.2/);
  assert.equal(nodes['#paxelImage'].src, 'assets/img/paxel-certificate.png');
  nodes['#paxelToggle'].click();
  assert.equal(nodes['#paxelImage'].src, 'assets/img/paxel-certificate.webp');
  assert.equal(nodes['#toggleMotion'].getAttribute('aria-pressed'),'false');
  nodes['#langBtn'].click();assert.match(document.title,/مونتاج/);
  nodes['#toggleMotion'].click();assert.equal(nodes['#toggleMotion'].getAttribute('aria-pressed'),'true');
});
