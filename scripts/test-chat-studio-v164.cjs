'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const studioModulePath = path.join(__dirname, '../plugin-src/bridge/chat-studio.cjs');
const director = require('../plugin-src/bridge/chat-director.cjs');
const { mount, settle } = require('./test-chat-ui.cjs');

test('Studio catalog exposes 3 departments and all 22 branded tools with zero Bebo/ChatVideoPro references', () => {
  assert.ok(fs.existsSync(studioModulePath), 'chat-studio.cjs must exist');
  const studio = require(studioModulePath);
  assert.equal(Array.isArray(studio.DEPARTMENTS), true);
  assert.deepEqual(studio.DEPARTMENTS.map(d => d.id), ['production', 'post', 'audio']);
  for (const dept of studio.DEPARTMENTS) {
    assert.ok(dept.titleAr && dept.titleEn && dept.subtitleAr && dept.subtitleEn, dept.id);
    assert.match(dept.poster, /^assets\/anyheroespro-studio-(?:production|post|audio)\.png$/);
    assert.match(dept.video, /^assets\/anyheroespro-studio-(?:production|post|audio)\.webm$/);
  }

  assert.equal(Array.isArray(studio.TOOLS), true);
  assert.equal(studio.TOOLS.length, 22);
  assert.equal(studio.TOOLS.filter(t => t.department === 'production').length, 8);
  assert.equal(studio.TOOLS.filter(t => t.department === 'post').length, 8);
  assert.equal(studio.TOOLS.filter(t => t.department === 'audio').length, 6);

  const expectedIds = [
    'cinematic_lab', 'multi_cam', 'motion_director', 'ai_transitions',
    'avatar_studio', 'captions_engine', 'reference_hub', 'motion_graphics',
    'rotoscope', 'erase_objects', 'add_effects', 'reshoot',
    'upscale', 'motion_capture', 'relight_scene', 'reframe',
    'story_scribe', 'voiceover_lab', 'sfx_studio', 'music_composer',
    'stem_separation', 'dubbing_studio'
  ];
  assert.deepEqual(studio.TOOLS.map(t => t.id), expectedIds);

  const serialized = JSON.stringify({ depts: studio.DEPARTMENTS, tools: studio.TOOLS });
  assert.doesNotMatch(serialized, /\bbebo\b|chatvideopro|video chat pro/i);
});

test('Studio runner enforces credit/privacy guards for cloud tools while running local tools offline', async () => {
  const studio = require(studioModulePath);
  let credits = false;
  const falCalls = [];
  const runner = studio.createStudioRunner({
    allowCredits: () => credits,
    getFalKey: () => 'testkeyid:testkeysecret12345',
    falQueue: async (endpoint, payload) => {
      falCalls.push({ endpoint, payload });
      return { video: { url: 'https://v3.fal.media/files/demo/shot.mp4' }, images: [{ url: 'https://v3.fal.media/files/demo/frame.png' }] };
    },
    hyperframesMotion: async (title, lang) => ({ kind: 'result', text: `HyperFrames · ${title} · ${lang}` })
  });

  // Local HyperFrames motion graphics works even when paid credits are disabled
  const localRes = await runner.run('motion_graphics', { prompt: 'عنوان احترافي' }, 'ar');
  assert.equal(localRes.kind, 'result');
  assert.match(localRes.text, /HyperFrames/);
  assert.equal(falCalls.length, 0);

  // Cloud Cinematic Lab refuses when paid credits are off
  const blocked = await runner.run('cinematic_lab', { prompt: 'Dramatic wide shot of studio', aspectRatio: '16:9' }, 'en');
  assert.equal(blocked.kind, 'error');
  assert.equal(blocked.code, 'CREDITS_OFF');
  assert.equal(falCalls.length, 0);

  // Rejects prompts leaking local paths or raw API keys
  credits = true;
  const leaked = await runner.run('cinematic_lab', { prompt: 'Use file D:\\secret\\clip.mp4' }, 'en');
  assert.equal(leaked.kind, 'error');
  assert.equal(leaked.code, 'PRIVATE_INPUT');
  assert.equal(falCalls.length, 0);

  // Executes cleanly when credits enabled and prompt is safe
  const cloudRes = await runner.run('cinematic_lab', { prompt: 'Anamorphic neon rain street at night', aspectRatio: '16:9' }, 'ar');
  assert.equal(cloudRes.kind, 'result');
  assert.equal(falCalls.length, 1);
  assert.match(falCalls[0].endpoint, /veo3\.1|nano-banana-3/);
});

test('Director models retain openai/gpt-6.3-astra first and include 2026 Gemini 4, Claude 5, and Omni 1.2 models', () => {
  const list = director.models();
  assert.equal(list[0].id, 'openai/gpt-6.3-astra');
  for (const id of [
    'openai/gpt-6.3-astra', 'openai/gpt-4.1-mini', 'openai/gpt-4.1',
    'google/gemini-4-neon', 'google/gemini-4-carbon', 'google/gemini-omni-1.2-flash',
    'google/gemini-2.5-flash', 'google/gemini-2.5-pro',
    'anthropic/claude-opus-5.5', 'gemini-api/gemini-2.5-pro',
    'vertex-api/gemini-2.5-pro', 'panel'
  ]) {
    assert.ok(list.some(m => m.id === id), `Missing model ${id}`);
  }
});

test('Chat Pro UI keeps Chat default on open, switches cleanly to 22-tool Studio hub, filters departments, and launches a tool workspace', async () => {
  const studio = require(studioModulePath);
  const runs = [];
  const { $, document } = await mount({
    studioCatalog: () => ({ departments: studio.DEPARTMENTS, tools: studio.TOOLS }),
    studioRun: async (toolId, params, lang) => {
      runs.push([toolId, params, lang]);
      return { kind: 'result', text: `Studio executed: ${toolId}`, tab: toolId === 'captions_engine' ? 'tabAddCaptions' : undefined };
    }
  });

  // Default state on open: Chat mode active, composer input focused
  assert.equal(document.activeElement, $('Input'));
  assert.ok($('ModeChat') && $('ModeStudio'), 'Mode switcher buttons exist');
  assert.equal($('ModeChat').getAttribute('aria-pressed'), 'true');
  assert.equal($('ModeStudio').getAttribute('aria-pressed'), 'false');
  assert.equal($('StudioHub').hidden, true);

  // Switch to Studio platform
  $('ModeStudio').click();
  await settle();
  assert.equal($('ModeStudio').getAttribute('aria-pressed'), 'true');
  assert.equal($('StudioHub').hidden, false);
  assert.equal($('Thread').hidden, true);

  // Filter by Audio department (6 tools)
  $('DeptAudio').click();
  await settle();
  assert.equal($('StudioGrid').children.length, 6);

  // Filter All (22 tools across 3 department sections or cards)
  $('DeptAll').click();
  await settle();
  assert.equal($('StudioGrid').children.length, 22);

  // Open a tool workspace (Motion Graphics) and execute
  const mgIndex = studio.TOOLS.findIndex(t => t.id === 'motion_graphics');
  $('StudioGrid').children[mgIndex].click();
  await settle();
  assert.equal($('StudioWork').hidden, false);
  $('StudioPrompt').value = 'شريط عنوان احترافي';
  $('StudioRun').click();
  await settle();
  assert.equal(runs.length, 1);
  assert.equal(runs[0][0], 'motion_graphics');
  assert.equal(runs[0][1].prompt, 'شريط عنوان احترافي');
  assert.match($('StudioOutput').textContent, /Studio executed: motion_graphics/);

  // Language switch localizes Studio Hub without losing open workspace
  $('Lang').click();
  assert.equal($('').dir, 'ltr');
  assert.equal($('StudioHub').hidden, false);

  // Switch back to Chat restores thread and input focus
  $('ModeChat').click();
  assert.equal($('StudioHub').hidden, true);
  assert.equal($('Thread').hidden, false);
});
