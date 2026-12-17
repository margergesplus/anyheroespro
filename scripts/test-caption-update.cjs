'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Offline panel: no require, network, files, Adobe host, or credentials in the VM.
function panel() {
  const ctx = vm.createContext({});
  ctx.window = ctx;
  for (const filename of ['gemini.js', 'captions.js', 'superAnyheroesproMontage.js', 'anyheroespro-multi-engine-asr.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../plugin/js', filename), 'utf8'), ctx, { filename });
  }
  return ctx;
}
const words = (...texts) => texts.map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4, ids: [i] }));

test('display removes broken Arabic starts, not full repeats, Latin compounds or ranges', () => {
  const p = panel();
  const srt = p.generateSRT(words('و-و-والسكر', 'ك–كويس', 'CAT-CAM', '20-30', 'سنة-سنة', 'كده', 'كده'), {wordByWord:true});
  assert.doesNotMatch(srt, /و-و-|ك–/);
  for (const value of ['والسكر','كويس','CAT-CAM','20-30','سنة-سنة']) assert.ok(srt.includes(value), value);
  assert.equal(srt.match(/كده/g).length, 2);
  assert.equal(p._sanitizeTextWithGoldenRules('ك ك كويس'), 'كويس');
  assert.equal(p._sanitizeTextWithGoldenRules('آآآ الـ، الفريق'), 'الفريق');
});

test('montage removes only the false start and protects the last 150 ms', () => {
  const p = panel(), input = words('ك-كويس');
  const cuts = p.SuperAnyheroesproMontage.detectStutters(input);
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].keep, 'كويس');
  assert.ok(cuts[0].end > 0 && cuts[0].end <= 0.25);
  assert.equal(input[0].text, 'ك-كويس');
  assert.equal(p.anyheroesproIntraWordStutterCuts([{text:'ك-كويس', start:1, end:1.13}]).length, 0);
  const samples = new Int16Array(1000).fill(5000); samples.fill(0, 200, 270);
  const [snapped] = p.anyheroesproIntraWordStutterCuts([{text:'ك-كويس',start:0,end:1}], {pcm:{sampleRate:1000,samples},fps:25});
  assert.equal(snapped.snapped, true);
  assert.ok(snapped.end >= 0.2 && snapped.end <= 0.27);
});

test('split and combined spoken percentages remain one normalized timed cue', () => {
  const p = panel();
  for (const [input, expected] of [[['99','في','المية'],'99 %'],[['٤٩','بالميه'],'٤٩ %'],[['12.5 في المائة'],'12.5 %']]) {
    const cues = p.applyAnyheroesproGoldenRulesDeterministic(words(...input), '5');
    assert.equal(cues.length, 1);
    assert.equal(cues[0].text, expected);
    assert.equal(cues[0].start, 0);
    assert.equal(cues[0].end, (input.length - 1) * 0.5 + 0.4);
    assert.equal(cues[0].isAtomicCompound, true);
  }
});

test('unsupported rewrites revert; spelling, dictionary and second-engine corrections survive', () => {
  const p = panel();
  assert.equal(typeof p.anyheroesproVerbatimTokenLock, 'function');
  assert.equal(p.anyheroesproVerbatimTokenLock('كتاب','علاج',[]), 'كتاب');
  assert.equal(p.anyheroesproVerbatimTokenLock('احمد','أحمد',[]), 'أحمد');
  assert.equal(p.anyheroesproVerbatimTokenLock('ليزر','Laser',[]), 'Laser');
  assert.equal(p.anyheroesproVerbatimTokenLock('كتاب','علاج',['علاج']), 'علاج');
});

test('coverage restores missing speech once with source timing, ID and review flag', () => {
  const p = panel(), input = words('صباح','جميل','فعلاً');
  assert.equal(typeof p.anyheroesproEnsureSpokenWordCoverage, 'function');
  const result = p.anyheroesproEnsureSpokenWordCoverage([input[0],input[2]], input);
  assert.equal(result.restored.length, 1);
  const cue = result.captions[1];
  assert.equal(cue.text, 'جميل'); assert.equal(cue.start, 0.5); assert.equal(cue.end, 0.9);
  assert.equal(cue.ids[0], 1); assert.equal(cue.auditoryReviewRequired,true);
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage(result.captions,input).restored.length, 0);
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([{text:'99 %',start:0,end:1.4}],words('99','في','المية')).restored.length, 0);
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([{text:'جديد',start:0,end:0.4}],words('قديم'), {secondaryWords:words('جديد')}).restored.length, 0);
});

test('model output cannot substitute an unsupported word or lose a spoken word', async () => {
  const p = panel(), input = words('صباح','جميل','فعلاً');
  p._processChunk = async () => ({words:[{...input[0],text:'طريق'},input[2]]});
  const out = await p.processWithGemini(input, null, null, null, null, '1');
  assert.equal(Array.from(out, c => c.text).join(' '), 'صباح جميل فعلاً');
  assert.equal(out.coverageReport.restoredCount, 1);
});

test('coverage does not reinstate false starts or genuine glossary substitutions', () => {
  const p = panel();
  assert.equal(typeof p.anyheroesproEnsureSpokenWordCoverage, 'function');
  const original = words('ك-كويس','آآآ','ليزر','99','بالمائة');
  const caps = [{text:'كويس',start:0,end:0.4},{text:'Laser',start:1,end:1.4},{text:'99 %',start:1.5,end:2.4}];
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage(caps,original).restored.length,0);
});

test('coverage distinguishes intentional repeats and ignores a discarded letter run', () => {
  const p = panel();
  const repeat = words('كده','كده');
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([repeat[0]],repeat).restored.length,1);
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([{text:'كويس', start:1,end:1.4}],words('ك','ك','كويس')).restored.length,0);
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([{text:'بالاجتماع', start:0.5,end:0.9}],words('الـ،','بالاجتماع')).restored.length,0);
});

test('spoken percentage source tokens are retained once through local ASR and SRT', async () => {
  const p = panel();
  const input = words('٩٩','في','المائة');
  const out = await p.AnyheroesproMultiEngineAsr.applyAnyheroesproGoldenRulesParallel(input, null, '5');
  assert.equal(out.coverageReport.restoredCount, 0);
  assert.equal(out.length,1);
  assert.deepEqual(Array.from(out[0].ids),[0,1,2]);
  assert.match(p.generateSRT(out, {grouping:'5'}), /٩٩ %/);
});

test('local ASR path checks the final display and preserves review metadata after regrouping', async () => {
  const p = panel(), input = words('صباح', 'جميل', 'فعلاً');
  const rules = p.applyAnyheroesproGoldenRulesDeterministic;
  // Simulate one upstream omission. The second pass uses the real grouping engine.
  p.applyAnyheroesproGoldenRulesDeterministic = (cues, grp) => rules(cues === input ? [cues[0], cues[2]] : cues, grp);
  const out = await p.AnyheroesproMultiEngineAsr.applyAnyheroesproGoldenRulesParallel(input, null, '5');
  assert.ok(out.some(c => c.text.includes('جميل') && c.auditoryReviewRequired));
  assert.equal(out.coverageReport.restoredCount, 1);
});

test('estimated intra-word boundaries cannot cut audio without a measured pause', () => {
  const p=panel(), input=words('ك-كويس','بالليل');
  const detector=p.SuperAnyheroesproMontage;
  const candidates=detector.detectStutters(input);
  assert.equal(candidates[0].snapped,false);
  const result=detector.buildCutMap([], candidates,input,{});
  assert.equal(result.cutRegions.length,0);
  assert.equal(result.reviewCuts.length,1);
  assert.equal(result.speechSegments[0].start,0);
  const measured={...candidates[0],snapped:true};
  const overlapping=detector.buildCutMap([{start:0.08,end:0.38,type:'silence'}],[measured],input,{});
  assert.equal(overlapping.cutRegions.length,0);
  assert.equal(overlapping.reviewCuts.length,1);
});

test('a clean detector result does not fall through to destructive legacy guesses',()=>{
 const p=panel();
 for (const sample of [['إيه'],['٣','٤'],['كده','كده'],['واحدة','واحدة']]) {
  const input=words(...sample);
  assert.equal(p.SuperAnyheroesproMontage.detectStutters(input).length,0,sample.join(' '));
 }
});
