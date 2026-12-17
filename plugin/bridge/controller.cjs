'use strict';
// Lifecycle, independent of CEP. Only explicit Start can opt a user into background listening.
exports.create = function create(host, prefs) {
  const events = [];
  let state = 'stopped', owned = false, generation = 0, fault = '', context = {};
  let dir = prefs.get('dir') || '', last = {count:0, queued:0, busy:false};
  function record(code) {
    events.unshift({time:Date.now(),code});
    if (events.length > 80) events.pop();
  }
  function snapshot() {
    return {state, fault, dir, project:context.project || '', sequence:context.sequence || '',
      count:last.count || 0, busy:!!last.busy, queued:last.queued || 0, owned,
      auto:prefs.get('auto') === '1', canSetAuto:owned || prefs.get('auto')==='1', events:events.slice()};
  }
  function refresh() {
    if (owned || last.busy) {
      last = host.read();
      if (owned && last.conflict) yieldListener();
      else if (owned && last.stopped) stop();
    }
    return snapshot();
  }
  function stop() {
    ++generation;
    if (owned) { host.stop(); last=host.read(); }
    owned = false; state = 'stopped'; fault = ''; context = {}; last.queued=0;
    prefs.set('auto','0'); record('stopped'); return snapshot();
  }
  function yieldListener() {
    stop();state='external';record(state);return snapshot();
  }
  async function monitor() {
    if (!owned || last.busy) return snapshot();
    return diagnose(true);
  }
  function fail(code) {
    fault = code; state = 'error'; context = {}; record(code); return snapshot();
  }
  async function start(folder, automatic) {
    if (owned || state === 'starting') return snapshot();
    const run = ++generation;
    state = 'starting'; fault = ''; context = {};
    const target = String(folder || dir).trim();
    let info;
    try { info = await host.probe(); }
    catch (_) { return run === generation ? fail('host') : snapshot(); }
    if (run !== generation) return snapshot();
    try {
      if (host.other(target)) {context=info;state='external';record(state);return snapshot();}
      const started = host.start(target, !!automatic);
      if (!started) return fail('blocked');
      owned = true; dir = target; context = info; state = 'running';
      prefs.set('dir',dir); record(state); return refresh();
    } catch (error) {
      const denied = ['EPERM','EACCES','ETIMEDOUT','CHAT_SECURITY_BLOCKED'].includes(error?.code) ||
        /Could not verify the Windows ACL for bridge directory|Windows ACL check timed out|bridge directory security check (?:failed|blocked|denied)/i.test(error?.message || '');
      return fail(denied ? 'CHAT_SECURITY_BLOCKED' : 'directory');
    }
  }
  async function diagnose(background) {
    if (state === 'starting') return snapshot();
    const run=++generation;
    let info;
    try {info=await host.probe();} catch (_) {return run===generation?fail('host'):snapshot();}
    if(run!==generation)return snapshot();
    let external=false;
    if(!owned && state==='external'){
      try { external=host.other(dir); } catch(_){return fail('directory');}
    }
    context=info;fault='';state=owned?'running':external?'external':'stopped';if(!background)record('checked');return refresh();
  }
  async function reconnect(folder) {
    if(host.read().busy) {record('busy');return snapshot();}
    const auto = prefs.get('auto'); stop();prefs.set('auto',auto || '0');return start(folder);
  }
  return {snapshot,refresh,start,stop,reconnect,diagnose,monitor,yieldListener,record,
    restore:()=>prefs.get('auto')==='1'?start(dir,true):snapshot(),
    setAuto:on=>{prefs.set('auto',on?'1':'0');return snapshot();},
    clear:()=>{events.length=0;return snapshot();},
    dispose:()=>{++generation;if(owned)host.stop();owned=false;state='stopped';}
  };
};
