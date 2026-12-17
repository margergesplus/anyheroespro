const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../plugin/js/main.js'),'utf8');
const handler=src.slice(src.indexOf("_safeAddListener('superAnyheroesproAnalyzeBtn', 'click', async"),src.indexOf('function _renderSuperAnyheroesproStoryboard()'));
test('analysis stops its own clock and stop control on success, abort and failure without completing the edit',()=>{
 assert.match(handler,/_showSuperAnyheroespro3dProgress\(\);\s*var analysisClock = _sbTimerInterval;/);
 assert.match(handler,/_updateSuperAnyheroespro3dProgress\(88, 'stage5'/);
 assert.doesNotMatch(handler,/الخطوة 5[^\n]+100%/);
 const cleanup=handler.slice(handler.lastIndexOf('} finally {')+11,handler.lastIndexOf('\n        }'));
 for(const current of [32,47,null]){
  const wrap={style:{display:'block'}},cleared=[];const ctx={analysisClock:32,_sbTimerInterval:current,clearInterval:t=>cleared.push(t),document:{getElementById:k=>{assert.equal(k,'superAnyheroesproCancelWrap');return wrap}}};
  vm.runInNewContext(cleanup,ctx);assert.deepEqual(cleared,current===32?[32]:[]);assert.equal(ctx._sbTimerInterval,current===32?null:current);assert.equal(wrap.style.display,current===32?'none':'block');
 }
});
