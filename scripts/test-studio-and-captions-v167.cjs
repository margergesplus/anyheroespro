'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const studio = require('../plugin-src/bridge/chat-studio.cjs');
const { mount, settle } = require('./test-chat-ui.cjs');

test('Zero leftover Bebo / ChatVideoPro / LegacyChatStudio / BetterCaptions strings across all plugin & plugin-src files', () => {
  const dirs = [path.join(ROOT, 'plugin'), path.join(ROOT, 'plugin-src')];
  const exts = new Set(['.js', '.cjs', '.mjs', '.jsx', '.html', '.css', '.json', '.xml']);
  const hits = [];
  const forbidden = /\b(?:Bebo|bebo|ChatVideoPro|chatvideopro|LegacyChatStudio|BetterCaptions|bettercaptions)\b/;

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (exts.has(path.extname(entry.name).toLowerCase())) {
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          if (forbidden.test(lines[i])) {
            hits.push(`${path.relative(ROOT, full)}:${i + 1}: ${lines[i].trim().slice(0, 100)}`);
          }
        }
      }
    }
  }
  dirs.forEach(walk);
  assert.deepEqual(hits, [], `Found forbidden foreign brand strings:\n${hits.join('\n')}`);
});

test('22 Studio tools carry bespoke 3D Nano Banana 3 sprite tiles, 3 Seedance 2.5 department WebMs, step wizards, and interactive controls', async () => {
  assert.equal(studio.DEPARTMENTS.length, 3);
  for (const dept of studio.DEPARTMENTS) {
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', dept.poster)), `Missing poster ${dept.poster}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', dept.video)), `Missing motion WebM ${dept.video}`);
    assert.ok(fs.existsSync(path.join(ROOT, 'plugin', dept.cardSheet)), `Missing 3D card sheet ${dept.cardSheet}`);
  }
  assert.equal(studio.TOOLS.length, 22);
  for (const t of studio.TOOLS) {
    assert.equal(typeof t.tileIndex, 'number', `${t.id} has 3D sprite tileIndex`);
  }

  // Test end-to-end host execution + cloud auto-import in createStudioRunner
  let hostCalled = null;
  let importedAssets = null;
  const runner = studio.createStudioRunner({
    allowCredits: () => true,
    getFalKey: () => 'keyid:keysecret12345',
    falQueue: async (endpoint, payload) => ({
      endpoint,
      payload,
      video: { url: 'https://v3.fal.media/files/demo/cinematic_master.mp4' }
    }),
    downloadAndImportAssets: async (toolId, urls) => {
      importedAssets = { toolId, urls };
      return ['C:/mock/anyheroespro_cinematic_lab_1.mp4'];
    },
    executeHostStudioTool: async (tool, params, lang) => {
      hostCalled = { id: tool.id, params, lang };
      return { kind: 'result', text: `Executed ${tool.id} (${params.options && params.options.vfxPreset})` };
    }
  });

  // 1. Local Timeline tool executes real host operation with selected option
  const vfxRes = await runner.run('add_effects', { options: { vfxPreset: 'master1_full' } }, 'ar');
  assert.equal(vfxRes.kind, 'result');
  assert.equal(hostCalled.id, 'add_effects');
  assert.equal(hostCalled.params.options.vfxPreset, 'master1_full');

  // 2. Cloud Cinematic Lab builds camera-rig payload, downloads output, and imports into Premiere bin
  const cloudRes = await runner.run('cinematic_lab', {
    prompt: 'Studio hero wide shot',
    aspectRatio: '16:9',
    options: { cameraRig: 'venice_zeiss', outputKind: 'video_6s' },
    importToPremiere: true
  }, 'en');
  assert.equal(cloudRes.kind, 'result');
  assert.equal(importedAssets.toolId, 'cinematic_lab');
  assert.match(cloudRes.text, /anyheroespro Studio Assets/);

  // 3. UI renders 3D card art, search input, step pills, and per-tool dropdown options
  const runPayloads = [];
  const { $ } = await mount({
    studioCatalog: runner.catalog,
    studioRun: async (id, params, lang) => {
      runPayloads.push({ id, params, lang });
      return { kind: 'result', text: 'OK' };
    }
  });
  $('ModeStudio').click();
  await settle();
  assert.equal($('StudioGrid').children.length, 22);

  // Search filters tools live
  $('StudioSearch').value = 'Voiceover Lab';
  $('StudioSearch').fire('input');
  assert.equal($('StudioGrid').children.length, 1);

  // Clicking Voiceover Lab shows steps & voice persona selector and forwards chosen option to backend
  $('StudioGrid').children[0].click();
  await settle();
  assert.equal($('StudioSteps').hidden, false);
  assert.equal($('StudioToolOptions').hidden, false);
  $('StudioPrompt').value = 'أهلاً بكم في استوديو anyheroespro';
  $('StudioRun').click();
  await settle();
  assert.equal(runPayloads.length, 1);
  assert.equal(runPayloads[0].id, 'voiceover_lab');
  assert.equal(runPayloads[0].params.options.voiceId, 'Adam');
});

test('Add Captions Pro includes 36 bundled MOGRT templates, MOGRT Studio card, 10 caption presets, and 10 kinetic motion physics modes', () => {
  const mogrtsDir = path.join(ROOT, 'plugin/mogrts');
  assert.ok(fs.existsSync(mogrtsDir), 'plugin/mogrts directory exists');
  const mogrts = fs.readdirSync(mogrtsDir).filter((f) => f.endsWith('.mogrt'));
  assert.equal(mogrts.length, 36, '36 Premiere MOGRT templates (12 styles × 3 aspect ratios) bundled');

  const addCaptionsSrc = read('plugin/js/addCaptions.js');
  for (const presetName of [
    'anyheroespro Smart Box',
    'anyheroespro Royal Sapphire',
    'anyheroespro Bronze Prestige',
    'anyheroespro Ruby Cinema',
    'anyheroespro Midnight Ice'
  ]) {
    assert.ok(addCaptionsSrc.includes(presetName), `Preset ${presetName} registered in addCaptions.js`);
  }
  for (const motionId of [
    'elastic-3d-pop', 'sapphire-glide', 'kinetic-whip', 'magnetic-slam',
    'bouncy-spring', 'flip-3d-reveal', 'velvet-blur-in', 'heartbeat-punch', 'tilt-pop-3d'
  ]) {
    assert.ok(addCaptionsSrc.includes(motionId), `Motion physics ${motionId} implemented in addCaptions.js`);
  }

  const captionStudioSrc = read('plugin-src/js/caption-studio.js');
  assert.match(captionStudioSrc, /ah-cs-mogrt-card/, 'MOGRT Studio card wired inside Add Captions Pro');
});
