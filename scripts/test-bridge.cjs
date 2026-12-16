const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'..','plugin-src','bridge');
function load(name) {
  const file = path.join(root,name);
  assert.ok(fs.existsSync(file), `Missing Bridge component: ${name}`);
  return require(file);
}
test('Complete 1.32 catalog is metadata only, not permission to execute', () => {
  const {version,tools} = load('catalog.json');
  assert.equal(version,'1.32.0');
  assert.equal(new Set(tools.map(t=>t.name)).size,453);
  const counts={};
  for(const t of tools){
    assert.ok(t.description && t.backend && t.group && typeof t.authority==='string');
    assert.ok(!('handler' in t || 'enabled' in t));
    counts[t.status]=(counts[t.status]||0)+1;
  }
  assert.deepEqual(counts,{supported:391,limited:1,experimental:60,unsupported:1});
});
function fixture(){
  const calls=[]; const prefs={};
  const host={probe:async()=>({project:'Demo',sequence:'Cut'}),other:()=>false,
    start:(dir,auto)=>{calls.push(['start',dir,auto]);return true},stop:()=>calls.push(['stop']),
    read:()=>({count:0,queued:0,busy:false,stopped:false})};
  const bridge=load('controller.cjs').create(host,{get:k=>prefs[k],set:(k,v)=>{prefs[k]=v}});
  return {host,bridge,calls,prefs};
}
test('No automatic listener before opt-in; repeated start does not spawn a second worker',async()=>{
  const {bridge,calls}=fixture(); await bridge.restore();assert.equal(calls.length,0);
  await Promise.all([bridge.start('demo'),bridge.start('demo')]);assert.equal(calls.length,1);
  assert.equal(bridge.snapshot().state,'running');assert.equal(bridge.snapshot().sequence,'Cut');
  await bridge.stop();await bridge.restore(); assert.equal(bridge.snapshot().state,'stopped');assert.equal(calls.length,2);
});
test('Offline host and another active connector both prevent starting',async()=>{
  const {bridge,host,calls}=fixture();host.other=()=>true;await bridge.start('demo');
  assert.equal(bridge.snapshot().state,'external');assert.equal(calls.length,0);
  host.other=()=>false;host.probe=async()=>{throw Error('offline')};await bridge.start('demo');
  assert.equal(bridge.snapshot().state,'error');assert.equal(calls.length,0);
});
test('Saved stop cannot be overridden by automatic start; directory rejection fails closed',async()=>{
  const {bridge,host}=fixture();await bridge.start('demo');host.read=()=>({stopped:true});
  await bridge.diagnose();assert.equal(bridge.snapshot().state,'stopped');
  host.start=()=>{throw Error('local private details')}; await bridge.start('demo');
  assert.equal(bridge.snapshot().state,'error');assert.doesNotMatch(JSON.stringify(bridge.snapshot()),/private details/);
});
test('Stop during a pending probe wins and no host listener is activated',async()=>{
  const {bridge,host,calls}=fixture();let done;host.probe=()=>new Promise(r=>{done=r});
  const pending=bridge.start('demo');await Promise.resolve(); await bridge.stop();done({});await pending;
  assert.equal(bridge.snapshot().state,'stopped');assert.equal(calls.length,0);
});

test('CEP probe only reads state, and detects another active connector before starting',async()=>{
  const api=load('connector.cjs');const listeners={};let requested;
  const win={localStorage:{getItem:()=>null,setItem(){}},setInterval:()=>1,clearInterval(){},addEventListener:(k,f)=>{listeners[k]=f;}};
  const cs={evalScript:(q,cb)=>{requested=q;cb(JSON.stringify({project:'One',sequence:'Two'}));},getExtensions:()=>[{id:'com.mcp.premiere.bridge.panel',isActive:true}]};
  const b=api.attach(win,cs);assert.equal((await b.diagnose()).sequence,'Two');
  assert.match(requested,/activeSequence/);assert.doesNotMatch(requested,/save|remove|import|overwrite/i);
  assert.equal((await b.start()).state,'external');listeners.unload();
});

test('Actual CEP transport: private synthetic queue delivers one read-only reply; stop leaves no worker', async t=>{
  const os=require('node:os');const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ahp-cep-test-'));
  const calls=[];const tr=load('transport.cjs')({evalScript:(q,cb)=>{calls.push(q);cb('{"success":true}');}}, {},()=>{});
  t.after(()=>{tr.stop();fs.rmSync(dir,{recursive:true,force:true});});
  assert.equal(tr.start(dir),true);assert.equal(tr.start(dir),false);
  const q='(function(){return JSON.stringify({success:true});}())';
  fs.writeFileSync(path.join(dir,'cmd_100.jsx'),q);
  await new Promise((resolve,reject)=>{const deadline=setTimeout(()=>{clearInterval(timer);reject(Error('no reply'));},3500);
    const timer=setInterval(()=>{if(!fs.existsSync(path.join(dir,'res_100.json')))return;clearTimeout(deadline);clearInterval(timer);resolve();},30);});
  assert.deepEqual(calls,[q]);assert.equal(tr.read().count,1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'res_100.json'))).success,true);tr.stop();
  fs.writeFileSync(path.join(dir,'bridge-stopped.json'),'{}');assert.equal(tr.start(dir),false);
});
