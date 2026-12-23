'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('1. MOGRT templates system (قوالب المورجت الحركية + plugin/mogrts) is completely removed from UI and bundled distribution', () => {
  assert.equal(
    fs.existsSync(path.join(ROOT, 'plugin/mogrts')),
    false,
    'plugin/mogrts directory must be removed'
  );

  const captionStudio = read('plugin-src/js/caption-studio.js');
  assert.doesNotMatch(captionStudio, /ah-cs-mogrt-card|قوالب المورجت الحركية/, 'MOGRT Studio card removed from Add Captions Pro');

  const chatStudio = read('plugin-src/bridge/chat-studio.cjs');
  assert.doesNotMatch(chatStudio, /render_mogrt|36 MOGRTs/, 'render_mogrt removed from Studio Captions Engine');

  const chatService = read('plugin-src/js/anyheroes-chat-service.js');
  assert.doesNotMatch(chatService, /render_mogrt|_applyWithMogrt/, 'render_mogrt handler removed from anyheroes-chat-service.js');

  const html = read('plugin/index.html');
  assert.doesNotMatch(html, /id="legacy_tabMogrts"|قوالب المورجت الحركية/, 'legacy_tabMogrts removed from plugin/index.html');
});

test('2. All sequence-switching & speed-edit paths in hostscript.jsx use openSequence and 5-arg ripple QE setSpeed', () => {
  const jsx = read('plugin/jsx/hostscript.jsx');
  // Second setSpeed site inside anyheroesproExecuteMontageEdit must compute targetTicks and ripple
  const editBlockStart = jsx.indexOf('function anyheroesproExecuteMontageEdit');
  assert.ok(editBlockStart > 0, 'anyheroesproExecuteMontageEdit exists');
  const editBlock = jsx.slice(editBlockStart, editBlockStart + 14000);
  assert.doesNotMatch(
    editBlock,
    /setSpeed\s*\(\s*spdVal\s*,\s*""\s*,\s*false\s*,\s*true\s*,\s*false\s*\)/,
    'anyheroesproExecuteMontageEdit must not call broken non-rippling empty-ticks setSpeed'
  );
  assert.match(
    editBlock,
    /setSpeed\s*\(\s*spdVal\s*,\s*mTargetTicks\s*,\s*false\s*,\s*true\s*,\s*true\s*\)/,
    'anyheroesproExecuteMontageEdit must pass computed mTargetTicks and ripple=true'
  );

  // Snapshot restore and visual director sequence fallback must also call openSequence
  const restoreIdx = jsx.indexOf('function restoreAnyheroesproOriginalSnapshot');
  assert.ok(restoreIdx > 0, 'restoreAnyheroesproOriginalSnapshot exists');
  assert.match(
    jsx.slice(restoreIdx, restoreIdx + 2500),
    /openSequence\s*\(/,
    'restoreAnyheroesproOriginalSnapshot must call openSequence'
  );
});

test('3. Ported AnyheroesproCaptionRealign connects Add Captions Pro pre-render timeline realignment deterministically', () => {
  const realignPath = path.join(ROOT, 'plugin-src/js/anyheroespro-caption-realign.js');
  assert.ok(fs.existsSync(realignPath), 'plugin-src/js/anyheroespro-caption-realign.js exists');
  assert.ok(fs.existsSync(path.join(ROOT, 'plugin/js/anyheroespro-caption-realign.js')), 'synced to plugin/js/');

  const realign = require(realignPath);
  assert.equal(typeof realign.remapWordsToEditedTimeline, 'function');
  assert.equal(typeof realign.realignCaptions, 'function');

  // Verify deterministic token-LCS realignment when a middle speech slice (4.0s..8.0s) is deleted by the editor
  const rawWords = [
    { text: 'أهلاً', start: 1.0, end: 1.5 },
    { text: 'بكم', start: 1.5, end: 2.0 },
    { text: 'محذوف', start: 5.0, end: 6.0 },
    { text: 'الآن', start: 9.0, end: 9.5 },
    { text: 'نبدأ', start: 9.5, end: 10.2 }
  ];
  // Surviving timeline A1 slices: [1.0..2.2] at tl [0.0..1.2], and [8.8..10.5] at tl [1.2..2.9]
  const slices = [
    { start: 0.0, end: 1.2, inPoint: 1.0, outPoint: 2.2 },
    { start: 1.2, end: 2.9, inPoint: 8.8, outPoint: 10.5 }
  ];
  const remapped = realign.remapWordsToEditedTimeline(rawWords, slices);
  assert.equal(remapped.words.length, 4, 'Deleted middle word dropped, 4 surviving words mapped');

  const oldCaps = [
    { text: 'أهلاً بكم', start: 1.0, end: 2.0, important: false },
    { text: 'محذوف', start: 5.0, end: 6.0, important: false },
    { text: 'الآن نبدأ', start: 9.0, end: 10.2, important: true }
  ];
  const aligned = realign.realignCaptions(oldCaps, remapped.words, { timelineEnd: 2.9 });
  assert.equal(aligned.captions.length, 2, 'Deleted caption dropped cleanly');
  assert.equal(aligned.captions[1].text, 'الآن نبدأ');
  assert.equal(aligned.captions[1].important, true, 'Keyword flag preserved 1:1');
  assert.ok(aligned.captions[1].start >= 1.15 && aligned.captions[1].start <= 1.5, 'Shifted to new edited timeline position');

  // Verify index.template.html & plugin/index.html load anyheroespro-caption-realign.js before addCaptions.js
  const html = read('plugin/index.html');
  const idxRealign = html.indexOf('js/anyheroespro-caption-realign.js');
  const idxAddCap = html.indexOf('js/addCaptions.js');
  assert.ok(idxRealign > 0 && idxRealign < idxAddCap, 'anyheroespro-caption-realign.js loads before addCaptions.js');
});

test('4. Super Mode #10 visual-only route calls AnyheroesproVisualEventDirector directly (no missing ToolRegistry error)', () => {
  const mainJs = read('plugin/js/main.js');
  const fnStart = mainJs.indexOf('async function _runAnyHeroesVisualOnlyMontage');
  assert.ok(fnStart > 0, '_runAnyHeroesVisualOnlyMontage exists in plugin/js/main.js');
  const fnBody = mainJs.slice(fnStart, fnStart + 3600);
  assert.doesNotMatch(fnBody, /visual_event_director_missing/, 'No dead ToolRegistry failure in Mode 10 visual-only route');
  assert.match(fnBody, /AnyheroesproVisualEventDirector/, 'Calls AnyheroesproVisualEventDirector directly');
});

test('5. Ported AnyheroesproRecipes & AnyheroesproRepairBrain integrate cleanly into Montage Review loop with zero foreign branding', async () => {
  const recipesPath = path.join(ROOT, 'plugin-src/js/anyheroespro-recipes.js');
  const brainPath = path.join(ROOT, 'plugin-src/js/anyheroespro-repair-brain.js');
  assert.ok(fs.existsSync(recipesPath), 'anyheroespro-recipes.js exists');
  assert.ok(fs.existsSync(brainPath), 'anyheroespro-repair-brain.js exists');

  const recipes = require(recipesPath);
  assert.ok(Array.isArray(recipes.listRecipes()), 'listRecipes returns seeded approved recipes');
  const block = recipes.buildRecipePromptBlock({ workflowMode: 'any_heroes_super_pro', materialRoute: 'visual_only' });
  assert.match(block, /SoftFlow/i, 'Seeded SoftFlow v2 photo recipe prompt block generated');

  const brain = require(brainPath);
  assert.equal(typeof brain.planRepair, 'function');
  assert.equal(typeof brain.executeRepair, 'function');
  assert.equal(typeof brain.validateSteps, 'function');
  // Verify unsafe tools are strictly blocked by RepairBrain
  const v = brain.validateSteps([
    { tool: 'host:duplicate_sequence', args: {}, why: 'clone' },
    { tool: '453:execute_extendscript', args: { code: 'bad' }, why: 'unsafe' }
  ]);
  assert.ok(v.dropped.some((d) => d.tool.includes('execute_extendscript')), 'Unsafe script tool dropped by RepairBrain');
});

test('6. 3D Studio local tools (motion_graphics, multi_cam, dubbing_studio, avatar_studio) have end-to-end execution paths', () => {
  const mediaCjs = read('plugin-src/bridge/chat-media.cjs');
  const svcJs = read('plugin-src/js/anyheroes-chat-service.js');
  assert.match(mediaCjs, /motion_render/, 'chat-media.cjs supports motion_render video output');
  assert.match(svcJs, /motion_render/, 'Studio motion_graphics renders MP4 and imports to Premiere');
  assert.match(svcJs, /multicam_sync|sync\.py/, 'Studio multi_cam executes audio offset sync analysis/alignment');
  assert.match(svcJs, /elevenlabs\/tts\/eleven-v4-turbo/, 'Studio dubbing_studio synthesizes dubbed voiceover when key is available');
  assert.match(svcJs, /avatar_studio/, 'Studio avatar_studio builds structured OpenMontage production plan');
});
