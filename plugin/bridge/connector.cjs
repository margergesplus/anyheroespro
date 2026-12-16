'use strict';
// CEP adapter. Leave authority, script construction and argument checks to the local MCP server.
const fs = require('fs'), path = require('path'), os = require('os');
const createTransport = require('./transport.cjs');
const {create} = require('./controller.cjs');
const known = ['com.mcp.premiere.bridge.panel','com.mcp.premiere.bridge.headless','com.mcp.premiere.cepbridge.panel'];
const query = '(function(){var p=app.project;var s=p&&p.activeSequence;return JSON.stringify({project:p?String(p.name||""):"",sequence:s?String(s.name||""):""});}())';
function probe(cs) {
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Host timeout')),4500);
    try {cs.evalScript(query, raw=>{
      clearTimeout(timer);
      try {
        const data=JSON.parse(raw);
        if(typeof data.project!=='string'||typeof data.sequence!=='string')throw Error('Host');
        resolve({project:data.project.slice(0,256),sequence:data.sequence.slice(0,256)});
      } catch(e){reject(e);}
    });} catch(e){clearTimeout(timer);reject(e);}
  });
}
function localConfig(){
  try {
    const data=JSON.parse(fs.readFileSync(path.join(os.homedir(),'.anyheroespro','bridge.json'),'utf8'));
    if(data && typeof data.directory==='string' && path.isAbsolute(data.directory))return data;
  }catch(_){}
  return {};
}
function sameDir(a,b){
  if(!a || !b || typeof a!=='string' || typeof b!=='string')return false;
  return path.relative(path.resolve(a),path.resolve(b))==='';
}
// Only migrate a known legacy selection. Never start listening at a changed location on old consent.
function resolveRoute(config,saved,env){
  const prior=saved||env;
  const migrate=!!config.directory && sameDir(prior,config.legacyDirectory) && !sameDir(prior,config.directory);
  const dir=migrate?config.directory:(prior||config.directory||path.join(os.tmpdir(),'premiere-mcp-bridge'));
  return {dir,migrate};
}
function isCompeting(list,dir,legacy){
  return list.some(item=>item && item.isActive===true && known.includes(item.id) &&
    (item.id!==known[2] || !legacy || sameDir(dir,legacy)));
}
exports.resolveRoute=resolveRoute;
exports.localConfig=localConfig;
exports.isCompeting=isCompeting;
exports.attach=function attach(win,cs){
  const storage=win.localStorage;
  const prefix='ahp.bridge.v1.';
  const local={};
  const prefs={get(k){try{return storage.getItem(prefix+k)||local[k];}catch(_){return local[k];}},
    set(k,v){local[k]=v;try{storage.setItem(prefix+k,v);}catch(_){}}};
  const config=localConfig();
  const route=resolveRoute(config,prefs.get('dir'),process.env.PREMIERE_TEMP_DIR);
  if(route.migrate)prefs.set('auto','0');
  if(route.migrate || !prefs.get('dir'))prefs.set('dir',route.dir);
  let controller,validated='';
  const transport=createTransport(cs,win,(message,level)=>{
    controller.record(level==='cmd'?'request':level==='ok'?'reply':'failed');
  });
  function otherPanel(dir){
    return isCompeting(cs.getExtensions(known),dir,config.legacyDirectory);
  }
  const adapter={
    probe:()=>probe(cs),
    other(dir){
      if(sameDir(dir,config.legacyDirectory) || otherPanel(dir))return true;
      if(!path.isAbsolute(dir)||/^[/\\]{2}/.test(dir)||path.resolve(dir)===path.parse(dir).root)throw Error('Local directory required');
      validated=transport.validate(dir);
      return transport.occupied(validated);
    },
    start(dir){
      if(!validated||path.resolve(dir)!==validated)return false;
      // Do not silently execute queued commands from an earlier session or clear a sibling's explicit Stop.
      if(fs.readdirSync(validated).some(n=>/^cmd_.*\.jsx$/i.test(n)))return false;
      return transport.start(validated);
    },
    stop(){transport.stop();},
    read:()=>transport.read()
  };
  controller=create(adapter,prefs);
  let nextCheck=0;
  const interval=win.setInterval(()=>{
    const state=controller.refresh();
    if(!state.owned)return;
    try { if(otherPanel(state.dir)){controller.yieldListener();return;} }
    catch(_){controller.stop();controller.record('host');return;}
    if(Date.now()>=nextCheck){nextCheck=Date.now()+12000;controller.monitor();}
  },2500);
  win.addEventListener('unload',()=>{win.clearInterval(interval);controller.dispose();});
  return controller;
};
