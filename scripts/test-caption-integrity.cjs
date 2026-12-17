'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function panel() {
  const ctx = vm.createContext({});
  ctx.window = ctx;
  for (const filename of ['gemini.js', 'superAnyheroesproMontage.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../plugin/js', filename), 'utf8'), ctx, { filename });
  }
  return ctx;
}
const words = (...texts) => texts.map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4, ids: [i] }));

test('a broken prefix does not turn emphatic speech into a whole-word timeline cut', () => {
  const p = panel();
  for (const pair of [['ك-كده','كده'], ['كده','ك-كده'], ['ح-حبة','حبة']]) {
    const input = words(...pair);
    const cuts = p.SuperAnyheroesproMontage.detectStutters(input);
    assert.equal(cuts.length, 1);
    const broken = input.find(w => w.text.includes('-'));
    assert.equal(cuts[0].keep, broken.text.split('-')[1]);
    assert.equal(cuts[0].start, broken.start);
    assert.ok(cuts[0].end <= broken.end - 0.15);
  }
});

test('verbatim lock and coverage distinguish signed numbers and decimal separators from punctuation', () => {
  const p = panel();
  for (const [raw, wrong] of [['1.5','15'], ['-1.5','-15'], ['+2,5','+25'], ['−١٫٥','١٫٥'], ['.5','5'], ['١.٥','١٥'], ['+5','5']]) {
    assert.equal(p.anyheroesproVerbatimTokenLock(raw, wrong, []), raw);
    const result = p.anyheroesproEnsureSpokenWordCoverage(words(wrong), words(raw));
    assert.deepEqual(Array.from(result.restored, r => r.text), [raw]);
  }
  assert.equal(p.anyheroesproVerbatimTokenLock('1.5', '1.5.', []), '1.5.');
});

test('timeline tagging does not confuse different numbers or treat a digit as a broken letter', () => {
  const p = panel();
  for (const pair of [['-5','5'], ['1.5','15'], ['-1.5','+1.5'], ['٣','٤']]) {
    assert.ok(p.detectAndTagStutters(words(...pair)).every(w => !w._isStutter), pair.join(' '));
  }
});

test('one displayed word cannot cover both occurrences of a hesitant emphatic pair', () => {
  const p = panel(), input = words('كده','ك-كده');
  for (const cue of [input[1], {text:'كده',start:0,end:0.9}]) {
    const out = p.anyheroesproEnsureSpokenWordCoverage([cue], input);
    assert.equal(out.restored.length, 1);
    assert.deepEqual(Array.from(out.captions, c => c.start), [0,0.5]);
  }
  assert.equal(p.anyheroesproEnsureSpokenWordCoverage([{text:'كده كده',start:0,end:0.9}], input).restored.length, 0);
});

test('do not reinsert a discarded letter when splitting a cue around a missing word', () => {
  const p = panel(), input = words('صباح','ك','ك','كويس','جميل','فعلاً');
  const cue = {text:'صباح كويس فعلاً', ids:[0,3,5], start:0, end:2.9};
  const out = p.anyheroesproFinalizeCaptionCoverage([cue],input,'5');
  assert.equal(Array.from(out, c => c.text).join(' '),'صباح كويس جميل فعلاً');
  assert.deepEqual(Array.from(out, c => Array.from(c.ids)).flat(), [0,3,4,5]);
});

for (const mode of ['1','2','3','5']) {
  test(`mode ${mode}: restore an interior omission once in source order and preserve IDs`, () => {
    const p = panel(), input = words('صباح','جميل','فعلاً');
    const cue = { text:'صباح فعلاً', ids:[0,2], start:0, end:1.4 };
    const out = p.anyheroesproFinalizeCaptionCoverage([cue], input, mode);
    assert.equal(Array.from(out, c => c.text).join(' '), 'صباح جميل فعلاً');
    assert.deepEqual(Array.from(out, c => Array.from(c.ids)).flat(), [0,1,2]);
    assert.equal(out.coverageReport.restoredCount, 1);
    assert.ok(out.some(c => c.text.includes('جميل') && c.auditoryReviewRequired));
    assert.equal(out[0].start, 0);
    assert.equal(out[out.length - 1].end, 1.4);
    assert.equal(p.anyheroesproEnsureSpokenWordCoverage(out, input).restored.length, 0);
    assert.equal(cue.end, 1.4);
  });
}

test('repair a spanning cue without IDs from timed words, keeping corrected display forms', () => {
  const p = panel(), input = words('احمد','جاء','صباحاً','اليوم');
  const cue = { text:'أحمد اليوم', start:0, end:1.9 };
  const checked = p.anyheroesproEnsureSpokenWordCoverage([cue], input);
  assert.deepEqual(Array.from(checked.captions, c => [c.text,c.start,c.end,Array.from(c.ids || [])]), [
    ['أحمد',0,0.4,[0]],['جاء',0.5,0.9,[1]],['صباحاً',1,1.4,[2]],['اليوم',1.5,1.9,[3]]
  ]);
});
