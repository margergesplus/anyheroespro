const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('montage-map.json covers all 464 tools across 8 ordered stages with tracks, rules and safety gates', () => {
  const mapFile = path.join(root, 'plugin-src', 'bridge', 'montage-map.json');
  assert.ok(fs.existsSync(mapFile), 'Missing plugin-src/bridge/montage-map.json');
  const shippedFile = path.join(root, 'plugin', 'bridge', 'montage-map.json');
  assert.ok(fs.existsSync(shippedFile), 'Missing plugin/bridge/montage-map.json');

  const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
  const catalog = require('../plugin-src/bridge/catalog.json').tools;
  const view = require('../plugin-src/bridge/view.cjs');
  const allTools = catalog.concat(view.extraTools());
  assert.equal(allTools.length, 464);

  assert.equal(Array.isArray(map.stages) && map.stages.length, 8, 'Expected 8 ordered montage stages');
  const stageIds = new Set();
  map.stages.forEach((s, idx) => {
    assert.equal(s.order, idx + 1);
    assert.ok(s.id && s.ar && s.en && s.defaultTrack && Array.isArray(s.coreRules) && s.coreRules.length > 0);
    stageIds.add(s.id);
  });

  assert.ok(map.rules && Object.keys(map.rules).length >= 10, 'Expected governing editing & caption rules dictionary');
  for (const [rid, r] of Object.entries(map.rules)) {
    assert.ok(r.ar && r.en && r.source, `Incomplete rule ${rid}`);
  }

  assert.ok(map.tools && typeof map.tools === 'object');
  const mappedNames = Object.keys(map.tools);
  assert.equal(mappedNames.length, 464, 'Every one of the 464 tools must be mapped');

  for (const t of allTools) {
    const entry = map.tools[t.name];
    assert.ok(entry, `Unmapped tool: ${t.name}`);
    assert.ok(stageIds.has(entry.stage), `Invalid stage ${entry.stage} on ${t.name}`);
    assert.ok(typeof entry.track === 'string' && entry.track.length >= 2, `Missing track on ${t.name}`);
    assert.ok(Array.isArray(entry.rules) && entry.rules.length >= 1, `Missing rules on ${t.name}`);
    for (const rid of entry.rules) assert.ok(map.rules[rid], `Unknown rule ${rid} on ${t.name}`);
    assert.ok(typeof entry.roleAr === 'string' && entry.roleAr.length >= 8, `Missing roleAr on ${t.name}`);
    assert.ok(typeof entry.preGate === 'string' && entry.preGate.length >= 5, `Missing preGate on ${t.name}`);
    assert.ok(typeof entry.postGate === 'string' && entry.postGate.length >= 5, `Missing postGate on ${t.name}`);
  }

  assert.doesNotMatch(
    JSON.stringify(map),
    /premiere-pro-mcp|Premiere Pro MCP|Premiere MCP|adobe-premiere-pro-mcp|MCP 1\.3|1\.33\.0|EXPERIMENTAL/i
  );
});

test('view.cjs decorates tools with montage map, filters by stage, searches role/rules, and embeds rule guidance in handoff', () => {
  const view = require('../plugin-src/bridge/view.cjs');
  const catalog = require('../plugin-src/bridge/catalog.json').tools;
  const verified = require('../plugin-src/bridge/verified.json');
  const map = require('../plugin-src/bridge/montage-map.json');

  const decorated = view.decorate(catalog.concat(view.extraTools()), verified, map);
  assert.equal(decorated.length, 464);

  const trim = decorated.find(t => t.name === 'trim_clip');
  assert.ok(trim.stage && trim.track && trim.roleAr && Array.isArray(trim.rules) && trim.rules.length > 0);

  for (const s of map.stages) {
    const stageTools = view.search(decorated, '', '', '', s.id);
    assert.ok(stageTools.length > 0, `Stage ${s.id} should have mapped tools`);
    assert.ok(stageTools.every(t => t.stage === s.id));
  }

  const handoffText = view.handoff(trim, map);
  assert.ok(handoffText.includes(trim.track), 'Handoff must include target track');
  assert.ok(handoffText.includes(trim.stageLabelEn || map.stages.find(s => s.id === trim.stage).en) || handoffText.includes(map.stages.find(s => s.id === trim.stage).ar));
  assert.doesNotMatch(handoffText, /premiere-pro-mcp|adobe-premiere|Premiere MCP/i);
});

test('Bridge UI integrates montage map tab and stage filter; MontageMemory exposes operational tool playbook', () => {
  for (const rel of ['plugin-src/index.template.html', 'plugin/index.html']) {
    const html = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(html, /id="brStage"/);
    assert.match(html, /data-page="map"/);
    assert.match(html, /id="br-map"/);
  }
  const ui = fs.readFileSync(path.join(root, 'plugin-src/js/bridge-center.js'), 'utf8');
  assert.match(ui, /montage-map\.json/);
  assert.doesNotMatch(ui, /\.innerHTML/);

  const mem = require('../plugin/js/anyheroespro-montage-memory.js');
  assert.equal(typeof mem.getMontageToolMap, 'function');
  assert.equal(typeof mem.getToolGuidance, 'function');
  assert.equal(typeof mem.recommendToolsForStage, 'function');
  assert.equal(typeof mem.buildToolPlaybookPrompt, 'function');

  const g = mem.getToolGuidance('trim_clip');
  assert.ok(g && g.stage && g.track && Array.isArray(g.rules) && g.rules.length > 0);
  const stage3 = mem.recommendToolsForStage('s3_cutting');
  assert.ok(Array.isArray(stage3) && stage3.some(t => t.name === 'trim_clip' || t.name === 'split_clip'));
  mem._setMemDirForTests(fs.mkdtempSync(path.join(require('node:os').tmpdir(),'anyheroes-playbook-')));
  mem._setMirrorDirsForTests([]);
  const playbook = mem.buildToolPlaybookPrompt('doctor_tips');
  assert.match(playbook, /V1/);
  assert.match(playbook, /-14 LUFS|LUFS/);

  const docPath = path.join(root, 'docs', 'MONTAGE_TOOL_MAP.ar.md');
  assert.ok(fs.existsSync(docPath), 'Missing docs/MONTAGE_TOOL_MAP.ar.md');
  const doc = fs.readFileSync(docPath, 'utf8');
  assert.ok(doc.includes('trim_clip') && doc.includes('sync_clips_by_audio') && doc.includes('-14 LUFS'));
  assert.doesNotMatch(doc, /premiere-pro-mcp|Premiere Pro MCP|Premiere MCP|adobe-premiere-pro-mcp|1\.33\.0|EXPERIMENTAL/i);
});
