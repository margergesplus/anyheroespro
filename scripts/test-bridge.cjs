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
test('anyheroes Core catalog is metadata only, not permission to execute', () => {
  const {engine,tools} = load('catalog.json');
  assert.equal(engine,'anyheroes Core');
  assert.equal(new Set(tools.map(t=>t.name)).size,453);
  const counts={};
  for(const t of tools){
    assert.ok(t.description && t.group && typeof t.authority==='string');
    assert.ok(!('handler' in t || 'enabled' in t || 'backend' in t));
    counts[t.status]=(counts[t.status]||0)+1;
  }
  assert.deepEqual(counts,{guarded:21,blocked:10,catalog:422});
  for (const t of tools) {
    if (/^Unavailable/.test(t.description)) assert.equal(t.status,'blocked',t.name);
    if (t.authority==='unsafe-script') assert.equal(t.status,'guarded',t.name);
  }
  assert.doesNotMatch(JSON.stringify(tools),/EXPERIMENTAL|premiere-pro-mcp|adobe-premiere-pro-mcp|MCP server/i);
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

test('Stopping a busy connector still picks up the final count and returns to idle',async()=>{
  const {host,bridge}=fixture();host.read=()=>({busy:true,count:4});await bridge.start('A');
  bridge.stop();host.read=()=>({busy:false,count:5});const state=bridge.refresh();
  assert.equal(state.busy,false);assert.equal(state.count,5);assert.equal(state.state,'stopped');
});
test('Periodic host check detects a lost host while the dialog is closed, without another command',async()=>{
  const {host,bridge}=fixture();await bridge.start('A');host.probe=async()=>{throw Error('unreachable')};
  assert.equal(typeof bridge.monitor,'function');await bridge.monitor();
  assert.equal(bridge.snapshot().state,'error');assert.equal(bridge.snapshot().project,'');
  host.probe=async()=>({project:'Back'}); await bridge.monitor();assert.equal(bridge.snapshot().project,'Back');
});
test('Reopening after a clean unload does not mistake our old heartbeat for an active connector',t=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'ahp-reload-'));
 const build=load('transport.cjs');const first=build({}, {},()=>{}), second=build({}, {},()=>{});
 t.after(()=>{first.stop();second.stop();fs.rmSync(dir,{recursive:true,force:true});});
 assert.ok(first.start(dir));first.stop();
 const state=JSON.parse(fs.readFileSync(path.join(dir,'bridge-heartbeat.json'))).state;
 assert.equal(state,'waiting');assert.ok(second.start(dir));
});
test('Stopping A never overrides a fresh owner in B; later foreign heartbeat yields before polling',async t=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'ahp-owner-'));const b=path.join(dir,'B');fs.mkdirSync(b);
 const beat=d=>path.join(d,'bridge-heartbeat.json');const foreign=JSON.stringify({state:'running',protocolVersion:1});
 const tr=load('transport.cjs')({}, {},()=>{});t.after(()=>{tr.stop();fs.rmSync(dir,{recursive:true,force:true});});
 fs.writeFileSync(beat(b),foreign);assert.ok(tr.start(dir));tr.stop();
 assert.equal(tr.start(b),false);assert.equal(fs.readFileSync(beat(b),'utf8'),foreign);
 assert.ok(tr.start(dir));fs.writeFileSync(beat(dir),foreign);assert.equal(tr.read().conflict,true);
 tr.stop();assert.equal(fs.readFileSync(beat(dir),'utf8'),foreign);
});
test('Automatic startup can be revoked even after a failed restore',async()=>{
 const {host,bridge}=fixture();bridge.setAuto(true);host.probe=async()=>{throw Error('offline')};
 await bridge.restore();assert.equal(bridge.snapshot().state,'error');
 assert.equal(bridge.snapshot().canSetAuto,true);bridge.setAuto(false);assert.equal(bridge.snapshot().auto,false);
});

test('A dedicated configuration migrates the former shared directory without auto-starting a different endpoint',()=>{
  const {resolveRoute}=load('connector.cjs');assert.equal(typeof resolveRoute,'function');
  const root=path.resolve('demo-bridge');const old=path.join(root,'legacy'),current=path.join(root,'dedicated'),other=path.join(root,'custom');
  const cfg={directory:current,legacyDirectory:old};
  assert.deepEqual(resolveRoute(cfg,old,''),{dir:current,migrate:true});
  assert.deepEqual(resolveRoute(cfg,other,''),{dir:other,migrate:false});
  assert.deepEqual(resolveRoute(cfg,current,''),{dir:current,migrate:false});
  assert.deepEqual(resolveRoute(cfg,'',old),{dir:current,migrate:true});
});
test('A legacy panel on a separate configured directory does not block the dedicated connector',()=>{
  const {isCompeting}=load('connector.cjs');assert.equal(typeof isCompeting,'function');
  const old=path.resolve('old'),current=path.resolve('current');const list=[{id:'com.mcp.premiere.cepbridge.panel',isActive:true}];
  assert.equal(isCompeting(list,current,old),false);assert.equal(isCompeting(list,old,old),true);
  assert.equal(isCompeting(list,current,''),true);
  assert.equal(isCompeting([{id:'com.mcp.premiere.bridge.headless',isActive:true}],current,old),true);
});
test('A running external connector is reported, never started or stopped by the embedded UI',async()=>{
 const {host,bridge,calls}=fixture();host.other=()=>true;const state=await bridge.start('demo');
 assert.equal(state.state,'external');assert.equal(state.project,'Demo');assert.equal(state.sequence,'Cut');
 assert.equal((await bridge.diagnose()).state,'external');assert.equal(calls.length,0);
});
test('Core connector has asynchronous delivery with opt-in extension actions and unsupported routes blocked',()=>{
 assert.equal(typeof load('panel-commands.cjs').deliver,'function');
 assert.equal(typeof load('extension-actions.cjs').listActions,'function');
 const tools=load('catalog.json').tools;
 assert.equal(tools.find(t=>t.name==='replace_clip_media').status,'blocked');
 assert.ok(!tools.find(t=>t.name==='call_extension_action'));
});

test('connection check failures stay closed and never expose private diagnostics',async()=>{
 for (const code of ['ETIMEDOUT','EPERM','EACCES']) {
  const {bridge,host}=fixture();
  host.start=()=>{throw Object.assign(Error('private directory'),{code});};
  const result=await bridge.start('demo');
  assert.equal(result.owned,false);assert.equal(result.state,'error');
  assert.equal(result.fault,'CHAT_SECURITY_BLOCKED');assert.doesNotMatch(JSON.stringify(result),/private directory/);
 }
 const {bridge,host}=fixture();
 host.start=()=>{throw Error('Could not verify the Windows ACL for bridge directory private: blocked');};
 assert.equal((await bridge.start('demo')).fault,'CHAT_SECURITY_BLOCKED');
});
