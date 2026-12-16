#!/usr/bin/env node
/**
 * port-from-bebo.mjs — builds plugin/ (anyheroespro CEP panel) from a READ-ONLY Bebo Cut Pro Lab install.
 *
 *   node scripts/port-from-bebo.mjs "<path to Bebo Cut Pro Lab>"
 *
 * Keeps exactly five tabs (Super, Master 1, Master 2, Super Intelligence, Add Captions) with their
 * original logic, renames every Bebo identifier/string/path to anyheroespro, removes personal
 * paths and embedded credentials, drops all third-party panels (chatvideopro, firecut, transcriptstudio,
 * plugins_ae, MCP, AE), and rebuilds the shell (header, tab bar, keys centre, theme).
 * The source folder is never written to.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, statSync, existsSync, rmSync } from 'node:fs';
import { join, dirname, extname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyBridge, integrateMaster, bridgeLabels } from './build-bridge.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] || 'C:/Users/abanoub.lotfy/AppData/Roaming/Adobe/CEP/extensions/Bebo Cut Pro Lab';
const OUT = join(ROOT, 'plugin');
const SHELL = join(ROOT, 'plugin-src'); // hand-written anyheroespro files (keystore, keys UI, theme, manifest)
if (!existsSync(join(SRC, 'index.html'))) throw new Error('Source not found: ' + SRC);

const problems = [];
const read = p => readFileSync(join(SRC, p), 'utf8');

/* ───────────────────────── 1. naming ───────────────────────── */
const RENAMES = [
  // product names (visible)
  [/Bebo Cut Pro Lab/g, 'anyheroespro'], [/Bebo Cut Pro/g, 'anyheroespro'], [/BEBO CUT PRO/g, 'anyheroespro'],
  [/SUPER BEBO/g, 'SUPER anyheroespro'], [/Super Bebo/g, 'Super anyheroespro'], [/super bebo/g, 'super anyheroespro'],
  [/سوبر بيبو/g, 'سوبر anyheroespro'], [/بيبو/g, 'anyheroespro'],
  // composite identifiers
  [/BeboCutProLab/g, 'Anyheroespro'], [/BeboCutPro/g, 'Anyheroespro'], [/BeboCut/g, 'Anyheroespro'],
  [/bebo_cut_pro/g, 'anyheroespro'], [/bebocut-lab/g, 'anyheroespro'], [/bebocut/g, 'anyheroespro'], [/BEBOCUT/g, 'ANYHEROESPRO'],
  [/SUPER_BEBO/g, 'SUPER_ANYHEROESPRO'], [/SUPERBEBO/g, 'SUPERANYHEROESPRO'], [/SuperBebo/g, 'SuperAnyheroespro'],
  [/superBebo/g, 'superAnyheroespro'], [/super-bebo/g, 'super-anyheroespro'], [/superbebo/g, 'superanyheroespro'],
  // a standalone word followed by text is prose ("Bebo Master 1", "BEBO MAGIC")
  [/\bBebo (?=[A-Za-z0-9\u0600-\u06FF(👑💎])/g, 'anyheroespro '], [/\bBEBO (?=[A-Za-z0-9\u0600-\u06FF(👑💎])/g, 'anyheroespro '],
  // everything else is an identifier: keep it a valid one
  [/Bebo/g, 'Anyheroespro'], [/BEBO/g, 'ANYHEROESPRO'], [/bebo/g, 'anyheroespro'],
  // third-party leftovers
  [/FireCut/g, 'anyheroespro'], [/firecut/g, 'ahp'], [/FIRECUT/g, 'ANYHEROESPRO'],
  [/-www\.DominosTarget\.com/g, ''], [/www\.DominosTarget\.com/g, ''],
  [/ChatVideoPro/g, 'LegacyChatStudio'], [/chatvideopro/g, 'legacychatstudio'], [/TranscriptStudio/g, 'LegacyDanceStudio'], [/transcriptstudio/g, 'legacydancestudio'],
  [/\|\| 'mshclinics'/g, "|| ''"], [/mshclinics/g, 'your-gcp-project'],
];
const renameText = s => RENAMES.reduce((acc, [re, to]) => acc.replace(re, to), s);
const renameFile = n => renameText(n);

/* ───────────────────────── 2. sanitising ───────────────────────── */
const PERSONAL = /abanoub\.lotfy|[A-Za-z]:\\\\(?:1-6-2026|New [Ff]older|5467867|Master)|[A-Za-z]:\/(?:1-6-2026|Master)|[A-Za-z]:\\(?:1-6-2026|New [Ff]older)|client_secret_\d|ahdafsoft/;
const VERTEX_LITERAL = /'D:\\\\1-6-2026\\\\CODE PRO\\\\key\\\\gemini-key\.json'/g;
const VERTEX_CALL = "((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '')";

function sanitize(text, file) {
  text = text.replace(VERTEX_LITERAL, VERTEX_CALL);
  const out = [];
  for (const line of text.split('\n')) {
    if (PERSONAL.test(line) || /plugins_ae/.test(line)) {
      const t = line.trim();
      // comment lines that only mention a personal path: drop them
      if (/^(\*(?!\/)|\/\/|#)/.test(t) && !t.includes('*/')) continue;
      // pure candidate-list entries / pushes: drop the line
      if (/^['"][^'"]*['"]\s*,?\s*\r?$/.test(t) || /^\w+(\.\w+)*\.push\(.*\);?\s*\r?$/.test(t) || /^path\.join\(.*\),?\s*\r?$/.test(t)
        || /^>\s*-\s*\[.*\]\(file:\/\/\/.*\)\s*\r?$/.test(t)) continue;
      // assignments / returns / ternary tails: neutralise the literal
      const neutral = line
        .replace(/(=\s*)'[^']*'(\s*;)/, "$1''$2").replace(/(=\s*)"[^"]*"(\s*;)/, '$1""$2')
        .replace(/(return\s+)'[^']*'(\s*;)/, "$1''$2")
        .replace(/(:\s*)'[^']*'(\s*;)/, "$1''$2");
      if (neutral !== line && !PERSONAL.test(neutral)) { out.push(neutral); continue; }
      out.push(line);
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

/* ───────────────────────── 3. targeted patches (each must match) ───────────────────────── */
function patch(text, file, pairs) {
  for (const [from, to, min = 1] of pairs) {
    const n = typeof from === 'string' ? text.split(from).length - 1 : (text.match(from) || []).length;
    if (n < min) problems.push(`${file}: patch target not found → ${String(from).slice(0, 90)}`);
    text = typeof from === 'string' ? text.split(from).join(to) : text.replace(from, typeof to === 'string' ? () => to : to);
  }
  return text;
}

const HOME_DIR = "require('path').join(require('os').homedir(), '.anyheroespro'";
const JS_PATCHES = {
  'main.js': [
    ["'🎬 جاري إظهار النتائج ومزامنة anyheroespro شات...'", "'🎬 جاري إظهار النتائج...'"],
    ["'✅ تم توليد الكابشن وربطه مباشرة بـ anyheroespro شات!'", "'✅ تم توليد الكابشن بنجاح!'", 0],
    [" كابشن ومزامنته مباشرة مع anyheroespro شات (anyheroespro Chat)!'", " كابشن بنجاح!'", 0],
    ["'🟢 جاهز — اختر قالب المورجت أو الحركة واضغط تطبيق'", "'🟢 جاهز'", 1],
    [/var presetPath = '';/, `var presetPath = ${HOME_DIR}, 'presets', 'master_1_preset.json'); try { require('fs').mkdirSync(require('path').dirname(presetPath), { recursive: true }); } catch (_) {}`],
    [/var baseDir = '';/, `var baseDir = ${HOME_DIR}, 'marketing_packs');`],
    [/var dTempDir = '';/, "var dTempDir = require('os').tmpdir();"],
    ["iframe.getAttribute('data-src') || 'plugins_ae/legacychatstudio/panel.html'", "iframe.getAttribute('data-src') || ''"],
    // upstream (2026-12-15) dropped the declaration when it added the material-routing block → "sbDualModeEl is not defined"
    [/(\n(\s*))var sbDualModeVal = sbDualModeEl \? /g,
      (m, nl, ind) => `${nl}var sbDualModeEl = document.getElementById('superAnyheroesproDualEngineMode');${nl}var sbDualModeVal = sbDualModeEl ? `, 2],
  ],
  'gemini.js': [
    [/path\.join\(appData, 'LegacyChatStudio', 'settings\.json'\)/g, "''", 3],
  ],
  'anyheroespro-multi-engine-asr.js': [
    [/n\.path\.join\(appData, 'LegacyChatStudio', 'settings\.json'\)/g, "''"],
    ["n.path.join(extDir, '.agents', 'tools', 'anyheroespro_whisper_large_v3.py')", "n.path.join(extDir, 'tools', 'anyheroespro_whisper_large_v3.py')"],
  ],
  'deepgram.js': [
    ["try { process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; } catch(e) {}", '// TLS verification stays ON (anyheroespro security policy)'],
  ],
  'anyheroespro-earshot-sfx.js': [
    [/(candidates\.push\(path\.join\(__dirname, '\.\.', 'assets', 'remotion_sfx', 'remotion_sfx_catalog\.json'\)[^\n]*\n)/,
      m => m + `                try { var _ahpCs = new CSInterface(); var _ahpExt = decodeURI(String(_ahpCs.getSystemPath('extension') || '')).replace(/^file:\\/{2,3}/, ''); if (_ahpExt) candidates.unshift(path.join(_ahpExt, 'assets', 'remotion_sfx', 'remotion_sfx_catalog.json').replace(/\\\\/g, '/')); } catch (_) {}\n`],
    [/_remotionCatalogCache = parsed;/,
      "Object.keys(parsed).forEach(function (k) { var it = parsed[k]; if (it && it.file) { it.wavPath = path.join(path.dirname(candidates[i]), it.file).replace(/\\\\/g, '/'); it.backupWavPath = it.wavPath; } }); _remotionCatalogCache = parsed;"],
  ],
};

const JSX_PATCHES = [
  [/var _ANYHEROESPRO_STUDIO_SFX_DIRS = \[[\s\S]*?\];/,
    'var _ANYHEROESPRO_STUDIO_SFX_DIRS = [\n    (_anyheroesproSfxExtRoot() ? _anyheroesproSfxExtRoot() + "/assets/remotion_sfx" : ""),\n    (function () { try { return Folder("~").fsName + "/.anyheroespro/earshot/takes/crisp/remotion_sfx"; } catch (e) { return ""; } })()\n];'],
];

/* ───────────────────────── 4. file plan ───────────────────────── */
const JS_KEEP = [
  'director-cut-v8.js', 'mp4-fast-audio.js', 'font-manager.js', 'audio-extractor.js', 'deepgram.js',
  'bebo-montage-memory.js', 'bebo-montage-review.js', 'bebo-montage-review-panel.js', 'super-bebo-core.js',
  'gemini.js', 'superBeboMontage.js', 'captions.js', 'arabic-reshaper.js', 'addCaptions.js',
  'bebo-shared-state.js', 'bebo-multi-engine-asr.js', 'bebo-visual-event-director.js', 'bebo-rea-video-engine.js',
  'bebo-clean-enhance-voice.js', 'bebo-earshot-sfx.js', 'main.js', 'bebo-live-caption-studio.js', 'CSInterface.js',
];
const CSS_KEEP = ['style.css', 'addCaptions.css', 'bebo-live-caption-studio.css'];
const ASSET_DIRS = ['images', 'safe-zones', 'videos', 'remotion_sfx']; // sfx + earshot come clean from plugin-src
const ASSET_FILES = ['js/jquery-2.0.3.min.js', 'js/select2.full.js', 'js/pickr.min.js'];
const TEXT_EXT = new Set(['.js', '.jsx', '.css', '.html', '.json', '.md', '.mjs', '.py', '.xml', '.txt', '.svg']);

function writeOut(rel, content) {
  const p = join(OUT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content);
}
function copyTree(srcRel, dstRel) {
  const s = join(SRC, srcRel);
  for (const name of readdirSync(s)) {
    const sp = join(s, name);
    const st = statSync(sp);
    const dn = renameFile(name);
    if (st.isDirectory()) { copyTree(join(srcRel, name), join(dstRel, dn)); continue; }
    if (/\.bak/.test(name)) continue;
    const ext = extname(name).toLowerCase();
    if (TEXT_EXT.has(ext) && ext !== '.svg') writeOut(join(dstRel, dn), sanitize(renameText(readFileSync(sp, 'utf8')), name));
    else { mkdirSync(join(OUT, dstRel), { recursive: true }); copyFileSync(sp, join(OUT, dstRel, dn)); }
  }
}

/* ───────────────────────── 5. build ───────────────────────── */
for (const d of ['js', 'jsx', 'css', 'assets', 'modules', 'tools', 'docs', 'CSXS']) rmSync(join(OUT, d), { recursive: true, force: true });
rmSync(join(OUT, 'index.html'), { force: true });

// js
for (const f of JS_KEEP) {
  const outName = renameFile(f);
  let t = sanitize(renameText(read('js/' + f)), outName);
  if (JS_PATCHES[outName]) t = patch(t, outName, JS_PATCHES[outName]);
  if (outName === 'main.js') t = integrateMaster(t) + '\n\n' + readFileSync(join(SHELL, 'main-overrides.js'), 'utf8');
  if (problems.length && !t) problems.push('empty ' + outName);
  writeOut('js/' + outName, t);
}
// keystore + shell scripts (hand-written)
for (const f of readdirSync(join(SHELL, 'js'))) copyFileSync(join(SHELL, 'js', f), (mkdirSync(join(OUT, 'js'), { recursive: true }), join(OUT, 'js', f)));

// Bundled Premiere connector is independent of the source panel's local configuration.
copyBridge();
// jsx: hostscript only, minus the After Effects runtime block
{
  let lines = renameText(read('jsx/hostscript.jsx')).split('\n');
  const a = lines.findIndex(l => l.includes('AFTER EFFECTS INTEGRATED EXTENDSCRIPT RUNTIME'));
  const b = lines.findIndex((l, i) => i > a && l.includes('Hostscript AE init exception'));
  if (a < 0 || b < 0) problems.push('hostscript: AE block markers not found');
  else {
    let end = b; while (end < lines.length && !/^\}\)\(\);/.test(lines[end].trim())) end++;
    lines.splice(a - 1, end - a + 2, '// (After Effects runtime removed — anyheroespro targets Premiere Pro only)');
  }
  let t = sanitize(lines.join('\n'), 'hostscript.jsx');
  t = patch(t, 'hostscript.jsx', JSX_PATCHES);
  writeOut('jsx/hostscript.jsx', t);
}
// css
for (const f of CSS_KEEP) writeOut('css/' + renameFile(f), sanitize(renameText(read('css/' + f)), f));
for (const f of readdirSync(join(SHELL, 'css'))) copyFileSync(join(SHELL, 'css', f), join(OUT, 'css', f));
// assets
for (const d of ASSET_DIRS) copyTree('assets/' + d, 'assets/' + d);
for (const f of ASSET_FILES) { mkdirSync(join(OUT, 'assets/js'), { recursive: true }); copyFileSync(join(SRC, 'assets', f), join(OUT, 'assets', f)); }
// remotion catalog → relative file names
{
  const p = join(OUT, 'assets/remotion_sfx/remotion_sfx_catalog.json');
  const cat = JSON.parse(readFileSync(join(SRC, 'assets/remotion_sfx/remotion_sfx_catalog.json'), 'utf8'));
  for (const k of Object.keys(cat)) {
    const it = cat[k];
    if (it && typeof it === 'object') {
      it.file = basename(String(it.wavPath || it.backupWavPath || k + '.wav').replace(/\\/g, '/'));
      delete it.wavPath; delete it.backupWavPath;
    }
  }
  writeFileSync(p, JSON.stringify(cat, null, 2));
}
for (const f of readdirSync(join(SHELL, 'assets'))) copyFileSync(join(SHELL, 'assets', f), join(OUT, 'assets', f));
// sound library (metadata-stripped, no website names): hook/keyword SFX + Earshot crisp kit + Openverse one-shots
function copyShellTree(srcAbs, dstRel) {
  for (const name of readdirSync(srcAbs)) {
    const sp = join(srcAbs, name);
    if (statSync(sp).isDirectory()) { copyShellTree(sp, join(dstRel, name)); continue; }
    mkdirSync(join(OUT, dstRel), { recursive: true });
    copyFileSync(sp, join(OUT, dstRel, name));
  }
}
copyShellTree(join(SHELL, 'sfx'), 'assets/sfx');
copyShellTree(join(SHELL, 'earshot'), 'assets/earshot');
mkdirSync(join(OUT, 'keys'), { recursive: true });
for (const f of readdirSync(join(SHELL, 'keys'))) copyFileSync(join(SHELL, 'keys', f), join(OUT, 'keys', f));
// clean-voice backend (no node_modules — installed by scripts/install.*)
for (const f of ['clean-voice-worker.mjs', 'package.json', 'package-lock.json'])
  writeOut('modules/clean-voice-backend/' + f, sanitize(renameText(read('modules/clean-voice-backend/' + f)), f));
// local whisper tool
{
  let py = renameText(read('.agents/tools/bebo_whisper_large_v3.py'));
  py = py.replace(/def resolve_model_cache_dir\(\):[\s\S]*?return fallback\n/,
    'def resolve_model_cache_dir():\n    root = os.path.join(os.path.expanduser("~"), ".anyheroespro", "models", "faster-whisper")\n    os.makedirs(root, exist_ok=True)\n    return root\n');
  writeOut('tools/anyheroespro_whisper_large_v3.py', sanitize(py, 'whisper.py'));
}
// rules → docs (shipped with the panel, also used by the website)
writeOut('docs/EDITING_DOCTRINE.md', sanitize(renameText(read('EDITING_DOCTRINE.md')), 'doctrine'));
writeOut('docs/MASTER_CAPTION_RULESET.md', sanitize(renameText(read('MASTER_CAPTION_RULESET.md')), 'ruleset'));
writeOut('docs/RULES_CONSTITUTION.md', sanitize(renameText(read('.agents/AGENTS.md')), 'agents'));
// manifest + debug
writeOut('CSXS/manifest.xml', readFileSync(join(SHELL, 'manifest.xml'), 'utf8'));
writeOut('.debug', readFileSync(join(SHELL, 'debug.xml'), 'utf8'));

/* ───────────────────────── 6. index.html ───────────────────────── */
{
  const L = read('index.html').split('\n');
  const slice = (a, b) => L.slice(a - 1, b);
  const find = (re, from = 0) => { const i = L.findIndex((l, k) => k >= from && re.test(l)); if (i < 0) problems.push('index: marker not found ' + re); return i + 1; };
  // pane boundaries (located by id, ends computed by div balance)
  const paneEnd = start => {
    let depth = 0;
    for (let i = start - 1; i < L.length; i++) {
      depth += (L[i].match(/<div\b/g) || []).length - (L[i].match(/<\/div>/g) || []).length;
      if (depth === 0) return i + 1;
    }
    problems.push('index: unbalanced pane at ' + start); return start;
  };
  const panes = ['tabSuperBebo', 'tabBeboMaster1', 'tabBeboMaster2', 'tabAI', 'tabAddCaptions'].map(id => {
    const s = find(new RegExp(`<div class="tab-pane[^"]*" id="${id}"`));
    return { id, s, e: paneEnd(s) };
  });
  const remove = new Set();
  // tabAI: replace the Bebo-Chat bridge block with just the Live Studio button
  const ai = panes[3];
  const bridgeStart = find(/id="beboChatAiTabBridge"/, ai.s - 1);
  const bridgeEnd = paneEndFrom(bridgeStart);
  function paneEndFrom(s) { let d = 0; for (let i = s - 1; i < L.length; i++) { d += (L[i].match(/<div\b/g) || []).length - (L[i].match(/<\/div>/g) || []).length; if (d === 0) return i + 1; } return s; }
  const liveBtnStart = find(/id="openLiveCaptionStudioAiBtn"/, bridgeStart - 1);
  const liveBtnEnd = L.findIndex((l, k) => k >= liveBtnStart - 1 && /<\/button>/.test(l)) + 1;
  // Add Captions: drop external help/tutorial links (each "open-link" block)
  const ac = panes[4];
  const openLinkBlocks = [];
  for (let i = ac.s - 1; i < ac.e; i++) if (/class="open-link\b/.test(L[i]) || (/^\s*<div\s*$/.test(L[i]) && /class="open-link\b/.test(L[i + 1] || ''))) {
    const end = paneEndFrom(i + 1); openLinkBlocks.push([i + 1, end]); i = end - 1;
  }
  for (const [a, b] of openLinkBlocks) for (let k = a; k <= b; k++) remove.add(k);

  const paneHtml = p => {
    const out = [];
    for (let k = p.s; k <= p.e; k++) {
      if (remove.has(k)) continue;
      if (k === bridgeStart) { out.push('<div class="ahp-inline-actions">', ...slice(liveBtnStart, liveBtnEnd), '</div>'); continue; }
      if (k > bridgeStart && k <= bridgeEnd) continue;
      out.push(L[k - 1]);
    }
    return out.join('\n');
  };
  const resultsStart = find(/id="resultSection"/);
  const resultsEnd = L.findIndex((l, k) => k >= resultsStart && /<\/section>/.test(l)) + 1;
  const results = slice(resultsStart, resultsEnd).filter(l => !/openInBeboChatResultBtn/.test(l)).join('\n');
  // Hidden settings host: main.js reads caption style / MOGRT inputs that lived in the dropped
  // Style / MOGRT / Motion tabs. They stay in the DOM (invisible, no tab button) so every engine keeps
  // its exact defaults and bindings.
  const legacy = ['tabMogrts', 'tabMotion', 'tabStyle'].map(id => {
    const s = find(new RegExp(`<div class="tab-pane[^"]*" id="${id}"`));
    return slice(s, paneEnd(s)).join('\n').replace(/class="tab-pane hidden" id="/, 'class="ahp-legacy-host" id="legacy_');
  }).join('\n');

  const shell = readFileSync(join(SHELL, 'index.template.html'), 'utf8');
  let html = shell
    .replace('<!--@PANE_SUPER-->', () => paneHtml(panes[0]))
    .replace('<!--@PANE_MASTER1-->', () => paneHtml(panes[1]))
    .replace('<!--@PANE_MASTER2-->', () => paneHtml(panes[2]))
    .replace('<!--@PANE_SI-->', () => paneHtml(panes[3]))
    .replace('<!--@PANE_CAPTIONS-->', () => paneHtml(panes[4]))
    .replace('<!--@RESULTS-->', () => results)
    .replace('<!--@LEGACY_HOST-->', () => legacy);
  // the template's own markers use anyheroespro names already; rename only the ported fragments
  const parts = html.split(/(<!--@@BEGIN-PORTED-->[\s\S]*?<!--@@END-PORTED-->)/);
  html = parts.map(p => (p.startsWith('<!--@@BEGIN-PORTED-->') ? sanitize(renameText(p), 'index') : p)).join('');
  html = html.replace(/(<option value="vertex"[^>]*>)[^<]*(<\/option>)/, '$1🌟 Google Vertex AI (Service Account JSON)$2');
  writeOut('index.html', bridgeLabels(html));
}

/* ───────────────────────── 7. verification ───────────────────────── */
const SECRET = [/AIza[0-9A-Za-z_\-]{30,}/, /\bsk-[A-Za-z0-9_\-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /['"][0-9a-f]{40}['"]/];
function walk(dir, fn) { for (const n of readdirSync(dir)) { const p = join(dir, n); statSync(p).isDirectory() ? walk(p, fn) : fn(p); } }
let files = 0;
walk(OUT, p => {
  files++;
  if (/[\\/]keys[\\/]/.test(p)) return;
  const ext = extname(p).toLowerCase();
  if (!TEXT_EXT.has(ext)) { if (/bebo|dominos/i.test(basename(p))) problems.push('file name: ' + relative(OUT, p)); return; }
  const t = readFileSync(p, 'utf8');
  const rel = relative(OUT, p);
  if (/assets[\\/]js[\\/]/.test(rel)) return; // vendored jquery/select2/pickr
  t.split('\n').forEach((line, i) => {
    if (PERSONAL.test(line)) problems.push(`personal path ${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
    if (/bebo/i.test(line)) problems.push(`bebo left ${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
    if (/DominosTarget|chatvideopro|transcriptstudio|plugins_ae/i.test(line)) problems.push(`3rd-party ref ${rel}:${i + 1}: ${line.trim().slice(0, 120)}`);
    for (const re of SECRET) if (re.test(line)) problems.push(`secret-like ${rel}:${i + 1}`);
  });
});
if (problems.length) {
  console.error(`✖ ${problems.length} problem(s):\n` + problems.slice(0, 80).join('\n'));
  process.exit(1);
}
console.log(`✔ plugin/ built from Bebo Cut Pro Lab (read-only): ${files} files, 0 problems`);
