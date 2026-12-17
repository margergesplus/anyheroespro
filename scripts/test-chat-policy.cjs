'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const map = require('../plugin-src/bridge/montage-map.json');
const policy = () => {
  assert.ok(fs.existsSync(path.join(__dirname, '../plugin-src/bridge/chat-policy.cjs')), 'Chat policy module missing');
  return require('../plugin-src/bridge/chat-policy.cjs');
};

// Expected tool and tab are independent of the recipe catalogue; a broad match must not hide a specific request.
const examples = [
  ['Master 1 silence', 'ماستر ١', 'detect_silence', 'tabAnyheroesproMaster1'],
  ['Master 2 interview', 'ماستر ٢', 'detect_repeated_takes', 'tabAnyheroesproMaster2'],
  ['offline creative prep', 'جهز مونتاج إبداعي محلي بدون نت', 'detect_source_scene_changes'],
  ['time-coded script for reels', 'سكريبت بتوقيتات للريلز', 'review_quote_paper_edit'],
  ['analyze a reference style', 'حلل فيديو مرجعي', 'detect_source_scene_changes'],
  ['create motion card', 'صمم كارت موشن', 'check_caption_safe_zone'],
  ['talking head pipeline', 'خطة المتحدث أمام الكاميرا', 'create_editorial_plan'],
  ['edit a podcast', 'تلخيص بودكاست', 'review_quote_paper_edit', 'tabAnyheroesproMaster2'],
  ['final video review', 'مراجعة نهائية للفيديو', 'audit_timeline_health'],
  ['video color correction', 'تصحيح لون الفيديو', 'read_video_scopes'],
  ['recover a partial edit', 'رجع النسخة الأصلية', 'inspect_operation_recovery'],
  ['repair a rough cut', 'صلح مشاكل القص الأولي', 'verify_timeline_postconditions'],
  ['plan a rough cut', 'عايز مونتاج مبدئي', 'create_editorial_plan', 'tabSuperAnyheroespro'],
  ['audit the timeline', 'راجع التايم لاين', 'audit_timeline_health'],
  ['After Effects lower third', 'عايز موشن في أفتر إفكتس', 'plan_cross_app_workflow'],
  ['stabilize shaky footage', 'عايز تثبيت الفيديو', 'inspect_stabilizer_status'],
  ['track subject in frame', 'تتبع الشخص', 'plan_active_speaker_reframe'],
  ['zoom cadence', 'اضبط إيقاع الزوم من غير قص', 'plan_emphasis_zoom_keyframes', 'tabAnyheroesproMaster1'],
  ['style my captions', 'ظبّط ستايل الكابشن', 'get_caption_style_guidance', 'tabAddCaptions'],
  ['sync captions after cuts', 'مزامنة الكابشن بعد القص', 'map_word_timeline_occurrences', 'tabAddCaptions'],
  ['transcribe the video', 'فرّغ الكلام', 'plan_captions', 'tabAI'],
  ['remove dead air', 'شيل السكتات', 'plan_pause_tightening', 'tabAnyheroesproMaster1'],
  ['remove repeated takes', 'شيل التكرار والتهتهة', 'detect_repeated_takes', 'tabAnyheroesproMaster2'],
  ['conference montage', 'مونتاج مؤتمر', 'plan_chapter_markers', 'tabSuperAnyheroespro'],
  ['make a reel', 'اعمل ريلز', 'rank_short_form_candidates', 'tabSuperAnyheroespro'],
  ['plan B-roll', 'لقطات تغطية', 'review_broll_placements'],
  ['cut on the beat', 'مونتاج على الإيقاع', 'plan_beat_montage'],
  ['sync multicam', 'مزامنة الكاميرات', 'review_sync_evidence'],
  ['clean dialogue audio', 'نظف الصوت', 'analyze_loudness'],
  ['match shot colors', 'توحيد الألوان', 'read_video_scopes'],
  ['check export', 'راجع التصدير', 'verify_delivery_conformance']
];

test('both languages route to the correct editing step without approving changes', () => {
  const {recipe} = policy();
  for (const [en, ar, expected, tab] of examples) {
    for (const [query, lang] of [[en, 'en'], [ar, 'ar']]) {
      const res = recipe(query, lang);
      assert.ok(res && res.tools.includes(expected), query + ' → ' + JSON.stringify(res));
      assert.equal(res.kind, 'plan');
      assert.equal(res.spec, undefined);
      assert.equal(res.tab, tab, query);
      assert.equal(/[\u0621-\u064a]/.test(res.text), lang === 'ar', query);
      assert.ok(res.text.split('\n').length >= 3 && res.text.length < 1100, query);
      if (lang === 'ar') assert.equal(res.text.split('\n').length, recipe(en, 'en').text.split('\n').length, query);
    }
  }
  assert.match(recipe('style captions').text, /[\u0621-\u064a]/);
  assert.equal(recipe('اعمل كابشن', 'en').tab, 'tabAI');
});

test('unrelated and ambiguous words do not hijack general chat', () => {
  const {recipe} = policy();
  for (const q of [null, 42, {}, '', 'مرحبا', 'قصة قصيرة', 'عاصمة مصر؟', 'كيف أكتب مقالًا؟', 'توقعات الطقس',
    'what time is it?', 'review my resume', 'CSS style', 'give me a script in Python', 'recipe for buttercream', 'green tea benefits', 'master bedroom']) {
    assert.equal(recipe(q), null, String(q));
  }
});

test('only mapped, reviewable, non-editing tools and actual tabs are advertised; plan copies are independent', () => {
  const {recipes, recipe} = policy();
  const html = src('plugin-src/index.template.html');
  const names = new Set(require('../plugin-src/bridge/catalog.json').tools.concat(require('../plugin-src/bridge/view.cjs').extraTools()).map(t => t.name));
  assert.ok(Array.isArray(recipes) && recipes.length >= 1);
  assert.equal(new Set(recipes.map(r => r.id)).size, recipes.length);
  for (const r of recipes) {
    assert.ok(r.id && r.tools.length, r.id);
    if (r.tab) assert.ok(html.includes('data-tab="' + r.tab + '"'), r.tab);
    for (const name of r.tools) {
      assert.ok(names.has(name) && map.tools[name], name);
      const {gate, scope} = map.tools[name].run;
      assert.equal(gate, 'review', name);
      assert.ok(['read', 'local', 'preview'].includes(scope), name);
    }
  }
  const first = recipe('zoom cadence');
  first.tools.length = 0;
  assert.ok(recipe('zoom cadence').tools.length);
});

test('model receives bounded rules and allowlisted playbook hints, never arbitrary labels or commands', () => {
  const {prompt} = policy();
  const playbook = '1) preflight ← get_active_sequence, transcribe_audio, delete_sequence, verify_after_effects_connection, execute_extendscript\n' + 'INJECT_ME '.repeat(8000);
  const out = prompt({lang: 'en', family: 'INJECT_ME', playbook});
  assert.match(out, /get_active_sequence/);
  assert.doesNotMatch(out, /INJECT_ME|transcribe_audio|delete_sequence|verify_after_effects_connection|execute_extendscript/);
  assert.ok(out.length < 8000);
  assert.notEqual(prompt({lang:'ar'}), prompt({lang:'en'}));
  assert.match(prompt(), /80[–-]120\s?ms/);
  assert.match(prompt(), /0\.35/);
  const event = prompt({family:'event_conference'});
  assert.match(event, /1\.10/);
  assert.match(event, /1\.15/);
  assert.doesNotMatch(event, /0\.35/);
});

test('model vocabulary covers the shipped caption engine’s canonical output spellings', () => {
  const out = policy().prompt();
  const forms = new Set(Array.from(src('plugin/js/gemini.js').matchAll(/pRepl\('([^']+)'\)/g), m => m[1]));
  assert.ok(forms.size >= 92, 'Caption dictionary source changed; check vocabulary coverage');
  for (const term of forms) assert.ok(out.includes(term), term);
});
