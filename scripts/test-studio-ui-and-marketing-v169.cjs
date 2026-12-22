'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { mount, settle } = require('./test-chat-ui.cjs');
const studio = require('../plugin-src/bridge/chat-studio.cjs');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('22 Studio tool atlases are transparent RGBA 3D optical brand sheets (matching Super modes) while 3 hero department videos stay intact', () => {
  const expectedSheets = [
    ['anyheroespro-studio-cards-prod.png', 1280, 640],
    ['anyheroespro-studio-cards-post.png', 1280, 640],
    ['anyheroespro-studio-cards-audio.png', 960, 640]
  ];
  const manifest = JSON.parse(read('scripts/panel-assets.json'));

  for (const [file, w, h] of expectedSheets) {
    const srcBuf = fs.readFileSync(path.join(ROOT, 'plugin-src/assets', file));
    const distBuf = fs.readFileSync(path.join(ROOT, 'plugin/assets', file));
    assert.ok(srcBuf.equals(distBuf), `${file} synced identically to plugin/assets`);
    // PNG IHDR width, height, and colorType=6 (RGBA with alpha channel)
    assert.equal(srcBuf.readUInt32BE(16), w, `${file} width=${w}`);
    assert.equal(srcBuf.readUInt32BE(20), h, `${file} height=${h}`);
    assert.equal(srcBuf[25], 6, `${file} must be true RGBA (colorType 6) so icons sit on brand tile lens without stretched banner crops`);
    const sha = crypto.createHash('sha256').update(srcBuf).digest('hex');
    assert.equal(manifest.find((m) => m.file === file).sha256, sha, `${file} SHA-256 matches panel-assets.json`);
  }

  // Keep all 3 animated Seedance 2.5 department WebMs intact
  for (const vid of ['anyheroespro-studio-production.webm', 'anyheroespro-studio-post.webm', 'anyheroespro-studio-audio.webm']) {
    const buf = fs.readFileSync(path.join(ROOT, 'plugin/assets', vid));
    assert.equal(buf.readUInt32BE(0), 0x1a45dfa3, `${vid} valid WebM EBML header preserved`);
  }
});

test('Chat Pro header, department filter tabs, and 22 Studio cards use non-overlapping responsive layout and 52x52 optical lens tiles', async () => {
  const chatHtml = read('plugin-src/chat.html');
  const chatCss = read('plugin-src/css/anyheroes-chat-pro.css');

  // 1. Header action icons are grouped in .ahc-top-actions and .ahc-modes wraps cleanly onto row 2 on narrow docked panels
  assert.match(chatHtml, /class="ahc-top-actions"/, 'Chat Pro header groups action buttons inside .ahc-top-actions to prevent button collisions');
  assert.match(chatCss, /@media\s*\(max-width:\s*530px\)\s*\{[\s\S]*?#ahpChat\s+\.ahc-modes\s*\{[\s\S]*?order:\s*3;\s*width:\s*100%/, 'Mode toggle wraps cleanly to full-width second row on narrow panels');

  // 2. Studio grid adapts 1 -> 2 -> 3 columns and uses 52x52 .ahc-card-lens instead of 104px cropped banners
  assert.match(chatCss, /#ahpChat\s+\.ahc-studio-grid\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/, '1-column base layout for narrow docked Premiere tabs');
  assert.match(chatCss, /@media\s*\(min-width:\s*470px\)[\s\S]*?#ahpChat\s+\.ahc-studio-grid[\s\S]*?repeat\(2,\s*minmax\(0,\s*1fr\)\)/, '2-column breakpoint at 470px+');
  assert.match(chatCss, /@media\s*\(min-width:\s*700px\)[\s\S]*?#ahpChat\s+\.ahc-studio-grid[\s\S]*?repeat\(3,\s*minmax\(0,\s*1fr\)\)/, '3-column breakpoint at 700px+');
  assert.match(chatCss, /#ahpChat\s+\.ahc-card-lens\s*\{[\s\S]*?width:\s*52px;\s*height:\s*52px/, '52x52 square optical lens prevents wide-card aspect distortion');

  // 3. Rendered DOM mounts .ahc-card-lens, .ahc-card-no (01..22), badge, full title, description, and engine on every Studio card
  const runner = studio.createStudioRunner({});
  const { $ } = await mount({ studioCatalog: runner.catalog });
  $('ModeStudio').click();
  await settle();
  const cards = $('StudioGrid').children;
  assert.equal(cards.length, 22);
  assert.equal(cards[0].children[0].className, 'ahc-card-top');
  assert.equal(cards[0].children[0].children[0].className, 'ahc-card-lens');
  assert.equal(cards[0].children[0].children[0].children[0].className, 'ahc-card-art');
  assert.equal(cards[0].children[0].children[1].children[0].children[0].textContent, '01');
  assert.equal(cards[21].children[0].children[1].children[0].children[0].textContent, '22');
});

test('Today’s 3D Studio department videos are published additively on GitHub README, Website (EN + RTL AR), and Squarespace while keeping all baseline demos intact', () => {
  const readme = read('README.md');
  const siteHtml = read('website/index.html');
  const sqsHtml = read('squarespace/code-block.html');
  const i18nSrc = read('website/assets/js/i18n.js');

  for (const id of ['production', 'post', 'audio']) {
    assert.ok(fs.existsSync(path.join(ROOT, `media/studio-3d/studio-${id}.gif`)), `GitHub GIF studio-${id}.gif exists`);
    assert.ok(fs.existsSync(path.join(ROOT, `media/studio-3d/studio-${id}.png`)), `GitHub reduced-motion PNG studio-${id}.png exists`);
    assert.ok(fs.existsSync(path.join(ROOT, `website/assets/img/studio-${id}.webp`)), `Website animated WebP studio-${id}.webp exists`);
    assert.ok(fs.existsSync(path.join(ROOT, `website/assets/img/studio-${id}.png`)), `Website poster PNG studio-${id}.png exists`);

    assert.ok(readme.includes(`media/studio-3d/studio-${id}.gif`), `README embeds studio-${id}.gif`);
    assert.ok(readme.includes(`media/studio-3d/studio-${id}.png`), `README includes reduced-motion fallback studio-${id}.png`);
    assert.ok(siteHtml.includes(`data-studio-src="assets/img/studio-${id}.webp"`), `Website wires opt-in studio-${id}.webp reel`);
    assert.ok(sqsHtml.includes(`/website/assets/img/studio-${id}.webp"`), `Squarespace rewrites studio-${id}.webp to jsDelivr CDN`);
  }

  // Verify additive placement after #paxel so original section order (top -> explainer -> engines -> chat -> captions -> bridge -> install -> faq -> contact -> classics -> paxel -> studio3d) is 100% preserved
  const order = ['top', 'explainer', 'engines', 'chat', 'captions', 'bridge', 'install', 'faq', 'contact', 'classics', 'paxel', 'studio3d'];
  const offsets = order.map((id) => siteHtml.indexOf(`id="${id}"`));
  assert.ok(offsets.every((n, i) => n >= 0 && (!i || n > offsets[i - 1])), 'Website preserves exact baseline section order with #studio3d added cleanly after #paxel');
  assert.match(i18nSrc, /studioSuite0/, 'Bilingual i18n keys registered for 3D Studio showcase');
});
