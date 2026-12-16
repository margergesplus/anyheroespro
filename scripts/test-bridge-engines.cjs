const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path');
const engines=require('../plugin-src/bridge/engines.cjs');
function folder(){return fs.mkdtempSync(path.join(os.tmpdir(),'ahp-eng-'));}
function beat(dir,value,ageMs){
  const file=path.join(dir,'bridge-heartbeat.json');fs.writeFileSync(file,JSON.stringify(value));
  if(ageMs){const t=new Date(Date.now()-ageMs);fs.utimesSync(file,t,t);}
}
test('1.33 headless heartbeat is live only while fresh and running',()=>{
  const d=folder();
  assert.equal(engines.read(d,'v133').state,'missing');
  beat(d,{protocolVersion:1,state:'running'});
  assert.deepEqual(engines.read(d,'v133'),{state:'live',dir:d,kind:'v133'});
  beat(d,{protocolVersion:1,state:'waiting'});assert.equal(engines.read(d,'v133').state,'stopped');
  beat(d,{protocolVersion:1,state:'running'},60000);assert.equal(engines.read(d,'v133').state,'stale');
});
test('1.3.0 heartbeat uses its own timestamp and started flag',()=>{
  const d=folder();
  beat(d,{t:Date.now(),started:true,scriptOkAt:Date.now()});assert.equal(engines.read(d,'v130').state,'live');
  beat(d,{t:Date.now(),started:false});assert.equal(engines.read(d,'v130').state,'stopped');
  beat(d,{t:Date.now()-60000,started:true});assert.equal(engines.read(d,'v130').state,'stale');
});
test('Bad or oversized heartbeat is reported, never thrown',()=>{
  const d=folder();fs.writeFileSync(path.join(d,'bridge-heartbeat.json'),'{bad');
  assert.equal(engines.read(d,'v133').state,'invalid');
  fs.writeFileSync(path.join(d,'bridge-heartbeat.json'),'x'.repeat(9000));
  assert.equal(engines.read(d,'v133').state,'invalid');
  assert.equal(engines.read('relative/dir','v133').state,'invalid');
  assert.equal(engines.read('','v133').state,'missing');
});
test('List reads only the configured folders, never touching files',()=>{
  const a=folder(),b=folder();beat(a,{state:'running'});beat(b,{t:Date.now(),started:true});
  const before=fs.readdirSync(a).concat(fs.readdirSync(b));
  const list=engines.list({directory:a,legacyDirectory:b});
  assert.deepEqual(list.map(e=>[e.kind,e.state]),[['v133','live'],['v130','live']]);
  assert.deepEqual(fs.readdirSync(a).concat(fs.readdirSync(b)),before);
  assert.deepEqual(engines.list({}),[]);
});
test('Bridge dialog shows engine card with live status region; build ships engines.cjs',()=>{
  const root=path.join(__dirname,'..');
  for(const f of ['plugin-src/index.template.html','plugin/index.html']){
    const html=fs.readFileSync(path.join(root,f),'utf8');
    assert.match(html,/id="brEngines"/);
  }
  assert.match(fs.readFileSync(path.join(root,'scripts/build-bridge.mjs'),'utf8'),/'engines\.cjs'/);
  assert.match(fs.readFileSync(path.join(root,'scripts/build-bridge.mjs'),'utf8'),/'verified\.json'/);
  assert.ok(fs.existsSync(path.join(root,'plugin/bridge/verified.json')));
  assert.ok(fs.existsSync(path.join(root,'plugin/bridge/engines.cjs')));
  const ui=fs.readFileSync(path.join(root,'plugin-src/js/bridge-center.js'),'utf8');
  assert.match(ui,/engines\.cjs/);assert.doesNotMatch(ui,/\.innerHTML/);
});
