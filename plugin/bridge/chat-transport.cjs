'use strict';
// Local-only MCP client. Never accept executables, directories or tool routes from chat.
const fs = require('fs'), path = require('path'), os = require('os');
const {spawn} = require('child_process');
const {localConfig} = require('./connector.cjs');
const pins = {
  core: {name:'premiere-pro-mcp', version:'1.33.0', entries:['index.js']},
  studio: {name:'adobe-premiere-pro-mcp', version:'1.3.0', entries:['index.js','cli.js']}
};
const writes = new Set([
  'create_sequence_checkpoint','duplicate_sequence','add_marker','set_playhead_position',
  'set_active_sequence','set_clip_scale','set_clip_volume','split_clip','remove_from_timeline','apply_edit_plan','apply_extended_edit_plan'
]);
const allowed = {
  core: new Set([
    'get_bridge_telemetry','verify_premiere_connection','get_project_info','get_timeline_summary','get_sequence_settings',
    'list_sequence_tracks','get_playhead_position','get_timeline_gaps','get_offline_media','get_selected_clips',
    'list_markers','get_clip_at_playhead','get_work_area','get_total_clip_count','get_sequence_count',
    'inspect_edit_readiness','get_clip_properties','get_clip_volume','get_clip_speed','get_version_info',
    'can_execute','list_sequences','get_effect_properties','validate_project_for_export',
    'inspect_timeline_snapshot','preview_edit_plan','preview_extended_edit_plan',
    'verify_timeline_postconditions',...writes
  ]),
  studio: new Set(['search_tools','get_tool_schema'])
};
const version = '2025-11-25';
const own = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
function fault(code) { return Object.assign(new Error(code),{code}); }
function local(p) {
  return typeof p === 'string' && path.isAbsolute(p) && !/^[/\\]{2}/.test(p) &&
    (process.platform !== 'win32' || /^[a-z]:[/\\][^:]*$/i.test(p));
}
function json(file) { return JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')); }
function checkPin(info,pin) { return record(info) && info.name === pin.name && info.version === pin.version; }
function launch(engine) {
  const pin = pins[engine];
  let node, entry, directory;
  try {
    const config = json(path.join(os.homedir(),'.anyheroespro','chat-engines.json'));
    const bridge = localConfig();
    node = config.node;
    entry = config[engine];
    directory = engine === 'core' ? bridge.directory : bridge.legacyDirectory;
    if (![node,entry,directory].every(local) || directory === path.parse(directory).root ||
        !fs.statSync(directory).isDirectory() || !fs.lstatSync(entry).isFile() || !fs.statSync(node).isFile()) throw fault('CHAT_CONFIG');
    node = fs.realpathSync(node);
    entry = fs.realpathSync(entry);
    const dist = path.dirname(entry);
    if (!local(node) || !/^node(?:\.exe)?$/i.test(path.basename(node)) || !local(entry) ||
        path.basename(dist) !== 'dist' || !pin.entries.includes(path.basename(entry)) ||
        !checkPin(json(path.join(path.dirname(dist),'package.json')),pin)) throw fault('CHAT_CONFIG');
  } catch (_) { throw fault('CHAT_CONFIG'); }
  const env = {
    PREMIERE_TEMP_DIR:directory, PREMIERE_BRIDGE_MODE:'cep', PREMIERE_MCP_CAPABILITIES:'inspect,edit',
    PREMIERE_MCP_TELEMETRY:'0', PREMIERE_MCP_UPDATE_CHECK:'0', NODE_TLS_REJECT_UNAUTHORIZED:'1'
  };
  for (const key of ['SystemRoot','WINDIR','TEMP','TMP','TMPDIR','HOME','USERPROFILE','LOCALAPPDATA','APPDATA']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  try {
    return spawn(node,[entry],{cwd:path.dirname(entry),env,windowsHide:true,shell:false,stdio:['pipe','pipe','ignore']});
  } catch (_) { throw fault('CHAT_UNAVAILABLE'); }
}

// Validate the request snapshot, not the caller's possibly mutable object. The engine
// still validates cross-field rules, identity guards and single-use preview tokens.
function snapshot(args) {
  try {
    if (!record(args)) throw fault('CHAT_ARGUMENTS');
    const text = JSON.stringify(args,(key,value) => {
      if (['__proto__','constructor','prototype'].includes(key) ||
          ['undefined','symbol','function'].includes(typeof value) ||
          (typeof value === 'number' && !Number.isFinite(value))) throw fault('CHAT_ARGUMENTS');
      return value;
    });
    if (text.length > 4*1024*1024) throw fault('CHAT_ARGUMENTS');
    const copy = JSON.parse(text);
    if (record(copy)) return copy;
  } catch (_) { /* no raw arguments in errors */ }
  throw fault('CHAT_ARGUMENTS');
}
function matches(value,schema,depth) {
  if (!record(schema) || depth > 48) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (own(schema,'const') && value !== schema.const) return false;
  if (schema.anyOf && !schema.anyOf.some(s => matches(value,s,depth+1))) return false;
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value;
  if (schema.type && ![].concat(schema.type).some(t => t === type || (t === 'integer' && Number.isInteger(value)))) return false;
  if (type === 'number') return !(value < schema.minimum || value > schema.maximum);
  if (type === 'string') return !(value.length < schema.minLength || value.length > schema.maxLength) &&
    (!schema.pattern || new RegExp(schema.pattern).test(value));
  if (type === 'array') return !(value.length < schema.minItems || value.length > schema.maxItems) &&
    (!schema.items || value.every(v => matches(v,schema.items,depth+1)));
  if (type === 'object') {
    if ((schema.required || []).some(k => !own(value,k))) return false;
    const props = schema.properties || {};
    for (const k of Object.keys(value)) {
      if (own(props,k)) { if (!matches(value[k],props[k],depth+1)) return false; }
      else if (!depth || schema.additionalProperties === false) return false;
    }
  }
  return true;
}

// Follow control envelopes only: arbitrary project metadata and Studio's returned
// JSON schemas are not receipts. Never expose an engine error string in chat.
function evidence(value,writing,depth=0) {
  if (depth > 32) throw fault('CHAT_PROTOCOL');
  if (Array.isArray(value)) { value.forEach(v => evidence(v,writing,depth+1)); return; }
  if (!record(value)) return;
  const states = [value.outcome,value.mutationOutcome,value.mutation_outcome,value.state,value.status,value.dispatch];
  if (value.recovery === true || value.recoveryRequired || value.recovery_required || value.stateUnknown || value.state_unknown ||
      states.some(s => /^(?:unknown(?:_outcome)?|recovery(?:_required)?)$/i.test(s))) throw fault('CHAT_RECOVERY');
  if (value.ok === false || value.success === false || value.isError || value.error ||
      states.some(s => ['failed','not_applied','not_dispatched','refused','rejected'].includes(s))) throw fault('CHAT_REFUSED');
  if (states.includes('committed_unverified') || (writing && (value.verified === false || value.applied === false ||
      states.some(s => ['pending','partial','unverified','committed','queued'].includes(s)))))
    throw fault('CHAT_UNVERIFIED');
  for (const key of ['data','result','receipt','steps','partialSteps','operations','completed']) {
    if (own(value,key)) evidence(value[key],writing,depth+1);
  }
}
function acknowledged(name,data,args) {
  if (data.verified !== true || (own(data,'outcome') && data.outcome !== 'verified')) return false;
  const id = v => typeof v === 'string' && !!v.trim();
  switch (name) {
    case 'create_sequence_checkpoint': return data.created === true && record(data.checkpoint) && id(data.checkpoint.id) &&
      record(data.original) && id(data.original.id) && data.original.id !== data.checkpoint.id;
    case 'duplicate_sequence': return data.duplicated === true && id(data.originalId) && id(data.id) && data.originalId !== data.id;
    case 'set_active_sequence': return data.active === true && id(data.id);
    case 'add_marker': return data.added === true && Number.isFinite(data.timeSeconds);
    case 'set_playhead_position': return Number.isFinite(data.positionSeconds);
    case 'set_clip_scale': return Number.isFinite(data.scale) && data.scale === args.scale;
    case 'set_clip_volume': return Number.isFinite(data.volumeDb) && data.clamped !== true;
    case 'remove_from_timeline': return data.removed === true && data.linkedPartnersRemoved === 0 &&
      Array.isArray(data.removedClipIds) && data.removedClipIds.length === 1 && data.removedClipIds[0] === args.node_id;
    case 'split_clip': return data.split === true && data.timelineVerified === true && data.splitClipCount === 1 &&
      data.trackIndex === args.track_index && data.trackType === args.track_type && data.requestedSeconds === args.time_seconds &&
      data.atSeconds === args.time_seconds && data.keyframeSemantics === 'unverified';
    case 'apply_edit_plan': return data.applied === true && Array.isArray(data.operations) && data.operations.length > 0 &&
      data.operations.every(step => step && step.verified === true);
    case 'apply_extended_edit_plan': return Array.isArray(data.completed) && data.completed.length > 0 &&
      data.completed.every(step => step && step.receipt && step.receipt.success === true && step.receipt.data && step.receipt.data.verified === true);
    default: return false;
  }
}
// Recognize only failed connection checks, never an ordinary timeout or user/project text.
function securityBlocked(error) {
  const fields = record(error) ? [error.code,error.message,error.reason,error.error] : [error];
  return fields.some(s => typeof s==='string' &&
    /\b(?:CHAT_SECURITY_BLOCKED|HOST_SECURITY_BLOCKED|BRIDGE_SECURITY_BLOCKED|Could not verify the Windows ACL for bridge directory|Windows ACL check (?:timed out|failed|blocked|denied)|bridge directory security check (?:failed|blocked|denied))\b/i.test(s));
}
function blockedEnvelope(result) {
  if (!record(result)) return false;
  const body=result.structuredContent;
  const failed=v=>record(v)&&(v.isError||v.error||v.success===false||v.ok===false);
  if (!failed(result)&&!failed(body)&&!failed(body?.data)) return false;
  return [result,result.error,body,body?.error,body?.data,body?.data?.error].some(securityBlocked)||
    (Array.isArray(result.content)&&result.content.some(c=>c?.type==='text'&&securityBlocked(c.text)));
}
function recoverySignal(v) {
  if (!record(v)) return false;
  return v.recoveryRequired===true || v.recovery_required===true || [v.code,v.error,v.reason,v.message].some(s=>
    typeof s==='string' && /\b(?:HOST_RECOVERY_REQUIRED|abandoned(?:[_ ]process)?[_ ]lease)\b/i.test(s));
}
function normalize(name,args,result) {
  const body=result&&result.structuredContent;
  if ([result,result&&result.error,body,body&&body.error,body&&body.data,body&&body.data&&body.data.shared].some(recoverySignal)) throw fault('CHAT_RECOVERY');
  if (!writes.has(name)&&blockedEnvelope(result)) throw fault('CHAT_SECURITY_BLOCKED');
  if (!record(result) || result.isError || result.error || result.success === false || result.ok === false) throw fault('CHAT_REFUSED');
  if (!record(body)) throw fault('CHAT_PROTOCOL');
  const writing = writes.has(name);
  const {receipt,...payload} = body;
  evidence(payload,writing);
  if (allowed.studio.has(name)) {
    if (body.success !== true) throw fault('CHAT_REFUSED');
    return body;
  }
  if (body.ok !== true || body.tool !== name || body.data == null) throw fault('CHAT_PROTOCOL');
  const data = body.data;
  if (name==='can_execute'&&Array.isArray(data.reasons)&&data.reasons.some(securityBlocked)) throw fault('CHAT_SECURITY_BLOCKED');
  if (!writing) { evidence(receipt,false); return data; }
  if (!record(data) || !Object.keys(data).length || !record(receipt) || receipt.version !== 1) throw fault('CHAT_UNVERIFIED');
  const {outcome,...rest} = receipt;
  evidence(rest,true);
  if (receipt.dispatch !== 'dispatched' || !acknowledged(name,data,args)) throw fault('CHAT_UNVERIFIED');
  if (outcome === 'committed_unverified') {
    // Core 1.33 reports this even on several handlers with identity-only readback.
    // Give the controller evidence to reconcile, never a successful write or retry.
    const err = fault('CHAT_UNVERIFIED');
    if (['create_sequence_checkpoint','duplicate_sequence','set_active_sequence','set_clip_scale','split_clip'].includes(name)) err.data = data;
    throw err;
  }
  evidence(receipt,true);
  if (outcome !== 'verified') throw fault('CHAT_UNVERIFIED');
  return data;
}

function session(engine) {
  const child = launch(engine), pending = new Map(), schemas = new Map(), metadata = new Map();
  let sequence = 0, buffer = '', failure;
  function stop(code,exited=false) {
    if (failure) return;
    failure = fault(code);
    for (const job of pending.values()) { clearTimeout(job.timer); job.reject(failure); }
    pending.clear();
    if (!exited) {
      try { child.stdin.end(); } catch (_) {}
      try { child.kill(); } catch (_) {}
    }
  }
  const offline = () => stop('CHAT_UNAVAILABLE');
  child.once('error',offline);
  child.once('exit',() => stop('CHAT_UNAVAILABLE',true));
  child.stdin.on('error',offline);
  child.stdout.on('error',offline);
  child.stdout.once('end',offline);
  child.stdout.setEncoding('utf8');
  child.stdout.on('data',chunk => {
    if (failure) return;
    buffer += chunk;
    if (buffer.length > 32*1024*1024) return stop('CHAT_PROTOCOL');
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0,end).trim();
      buffer = buffer.slice(end+1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch (_) { return stop('CHAT_PROTOCOL'); }
      if (!record(msg) || msg.jsonrpc !== '2.0') return stop('CHAT_PROTOCOL');
      if (!own(msg,'id') && typeof msg.method === 'string') {
        if (msg.method === 'notifications/tools/list_changed') return stop('CHAT_UNAVAILABLE');
        continue;
      }
      const job = pending.get(msg.id);
      if (!job || msg.method || own(msg,'result') === own(msg,'error')) return stop('CHAT_PROTOCOL');
      pending.delete(msg.id); clearTimeout(job.timer);
      if (own(msg,'error')) {
        const controls=[msg.error,msg.error?.data,msg.error?.data?.error];
        job.reject(fault(controls.some(recoverySignal)?'CHAT_RECOVERY':controls.some(securityBlocked)?(job.writing?'CHAT_UNVERIFIED':'CHAT_SECURITY_BLOCKED'):'CHAT_REFUSED'));
      }
      else job.resolve(msg.result);
    }
  });
  function send(frame) {
    if (failure) throw failure;
    try { child.stdin.write(JSON.stringify({jsonrpc:'2.0',...frame})+'\n'); }
    catch (_) { offline(); throw failure; }
  }
  function request(method,params,writing=false) {
    if (failure) return Promise.reject(failure);
    return new Promise((resolve,reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => stop('CHAT_TIMEOUT'),method === 'tools/call' ? 60000 : 20000);
      pending.set(id,{resolve,reject,timer,writing});
      send({id,method,params});
    });
  }
  async function initialize() {
    const info = await request('initialize',{protocolVersion:version,capabilities:{},clientInfo:{name:'anyheroes-chat-pro',version:'1.0.0'}});
    if (!info || info.protocolVersion !== version || !checkPin(info.serverInfo,pins[engine]) ||
        !info.capabilities || !record(info.capabilities.tools)) throw fault('CHAT_PROTOCOL');
    send({method:'notifications/initialized'});
    const cursors = new Set();
    let cursor;
    do {
      const page = await request('tools/list',cursor ? {cursor} : {});
      if (!page || !Array.isArray(page.tools)) throw fault('CHAT_PROTOCOL');
      for (const tool of page.tools) {
        if (!tool || typeof tool.name!=='string' || !/^[a-z][a-z0-9_]{0,127}$/.test(tool.name)) continue;
        if (schemas.has(tool.name) || !tool.inputSchema || tool.inputSchema.type !== 'object') throw fault('CHAT_PROTOCOL');
        metadata.set(tool.name,{name:tool.name,inputSchema:tool.inputSchema,annotations:tool.annotations||{}});
        schemas.set(tool.name,tool.inputSchema);
      }
      cursor = page.nextCursor;
      if (cursor && (typeof cursor !== 'string' || cursors.has(cursor) || cursors.size >= 64)) throw fault('CHAT_PROTOCOL');
      cursors.add(cursor);
    } while (cursor);
  }
  function validate(name,args,preflighting=false) {
    if (!schemas.has(name)) throw fault('CHAT_UNAVAILABLE');
    if (!matches(args,schemas.get(name),0)) throw fault('CHAT_ARGUMENTS');
    if (name==='remove_from_timeline') {
      if (args.ripple!==false || args.include_linked!==false || !args.node_id || 'allow_large_ripple' in args || 'large_ripple_threshold' in args) throw fault('CHAT_ARGUMENTS');
      if (!preflighting) {
        const t=args.expected_cep_target,c=t&&t.clip;
        const id=s=>typeof s==='string' && !!s.trim();
        if (!local(args.expected_project_path) || !/^[a-f0-9]{32}\.clear\.\d{1,3}\.remove_from_timeline$/.test(args.idempotency_key) || !t || t.backend!=='cep' || !id(t.sequence_id) ||
            !id(t.project_document_id) || !c || c.node_id!==args.node_id || !id(c.project_item_id) || !['video','audio'].includes(c.track_type) ||
            !Number.isInteger(c.track_index) || c.track_index<0 || c.track_index>255 ||
            !['start_ticks','end_ticks','in_ticks','out_ticks'].every(k=>typeof c[k]==='string' && /^\d{1,30}$/.test(c[k]))) throw fault('CHAT_ARGUMENTS');
      }
    }
    if (name === 'split_clip' && !preflighting) {
      // Native split has track-wide defaults. Never dispatch those defaults, or an unbound razor.
      const target=args.expected_cep_target, c=target && target.clip;
      const id=v=>typeof v==='string' && !!v.trim();
      const cut=Math.round(args.time_seconds*254016000000);
      if (!local(args.expected_project_path) || !id(args.idempotency_key) || !target || target.backend!=='cep' ||
          !id(target.project_document_id) || !id(target.sequence_id) || !c || !id(c.node_id) || !id(c.project_item_id) ||
          !['video','audio'].includes(args.track_type) || !Number.isInteger(args.track_index) || args.track_index<0 ||
          c.track_type!==args.track_type || c.track_index!==args.track_index || !Number.isSafeInteger(cut) ||
          !['start_ticks','end_ticks','in_ticks','out_ticks'].every(k=>typeof c[k]==='string' && /^\d+$/.test(c[k]) && Number.isSafeInteger(Number(c[k]))) ||
          !(Number(c.start_ticks)<cut && cut<Number(c.end_ticks))) throw fault('CHAT_ARGUMENTS');
    }
    if (name === 'validate_project_for_export' && Object.keys(args).some(k => !['expected_project_path','expected_cep_target'].includes(k)))
      throw fault('CHAT_ARGUMENTS');
    if (name === 'inspect_timeline_snapshot' && ('output_path' in args || 'approved_workspace_path' in args))
      throw fault('CHAT_ARGUMENTS');
    if (name === 'can_execute') {
      if (!allowed.core.has(args.tool_name) || args.tool_name === 'can_execute') throw fault('CHAT_DENIED');
      validate(args.tool_name,args.arguments,true);
    }
  }
  const ready = initialize().catch(err => { stop(err.code || 'CHAT_PROTOCOL'); throw failure; });
  return {
    get stopped(){ return !!failure; },
    close:() => stop('CHAT_CLOSED'),
    async describe(name){await ready;if(!metadata.has(name))throw fault('CHAT_UNAVAILABLE');return snapshot(metadata.get(name));},
    async resource(uri){
      await ready;
      if(typeof uri!=='string'||!/^(?:premiere|config):\/\/[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(uri))throw fault('CHAT_DENIED');
      const data=await request('resources/read',{uri});
      if(!data||!Array.isArray(data.contents)||!data.contents.every(c=>c.uri===uri&&typeof c.text==='string'))throw fault('CHAT_PROTOCOL');
      return data.contents.map(c=>c.text).join('\n').slice(0,16000);
    },
    async invoke(name,args,writing,options){
      await ready;
      if (!schemas.has(name)||!matches(args,schemas.get(name),0))throw fault('CHAT_ARGUMENTS');
      if (options.signal&&options.signal.aborted)throw fault('TASK_CANCELLED');
      if (writing&&engine==='core'){
        const t=args.expected_cep_target;
        if(!local(args.expected_project_path)||!t||t.backend!=='cep'||!t.sequence_id||!t.project_document_id||!args.idempotency_key)throw fault('CHAT_ARGUMENTS');
        const {expected_cep_target,expected_project_path,idempotency_key,...business}=args;
        const check={tool_name:name,arguments:business,expected_cep_target,expected_project_path,expected_sequence_id:t.sequence_id};
        if(!schemas.has('can_execute')||!matches(check,schemas.get('can_execute'),0))throw fault('CHAT_UNAVAILABLE');
        const probe=normalize('can_execute',check,await request('tools/call',{name:'can_execute',arguments:check}));
        if(probe.enabled!==true||!Array.isArray(probe.reasons)||probe.reasons.length||!probe.state||probe.state.sequenceId!==t.sequence_id||
           !Number.isFinite(probe.evidenceAgeMs)||probe.evidenceAgeMs<0||probe.evidenceAgeMs>=30000)throw fault('PREFLIGHT_FAILED');
      }
      if(options.beforeDispatch)await options.beforeDispatch();
      if(options.signal&&options.signal.aborted)throw fault('TASK_CANCELLED');
      const reply=await request('tools/call',{name,arguments:args},writing);
      if(engine==='studio'){
        const data=reply&&reply.structuredContent;
        if(!writing&&blockedEnvelope(reply))throw fault('CHAT_SECURITY_BLOCKED');
        if(!data||reply.isError||data.success!==true)throw fault('CHAT_REFUSED');
        evidence(data,writing);return data;
      }
      if(!writing)return normalize(name,args,reply);
      const body=reply&&reply.structuredContent;
      if(!body||body.ok!==true||reply.isError||body.tool!==name||!record(body.data)){
        if(blockedEnvelope(reply))throw fault('CHAT_UNVERIFIED');
        return normalize(name,args,reply);
      }
      const receipt=body.receipt;
      if(!record(receipt)||receipt.version!==1||receipt.dispatch!=='dispatched'||receipt.outcome!=='verified'){
        evidence(body,true);throw fault('CHAT_UNVERIFIED');
      }
      evidence(body,true);return body.data;
    },
    async call(name,args) {
      await ready;
      if (failure) throw failure;
      validate(name,args);
      return normalize(name,args,await request('tools/call',{name,arguments:args},writes.has(name)));
    }
  };
}
function createTransport() {
  const sessions = new Map();
  let closed = false;
  function client(engine,writing=false){
    if(closed)throw fault('CHAT_CLOSED');
    if(typeof engine!=='string'||!own(allowed,engine))throw fault('CHAT_DENIED');
    if(!sessions.has(engine)||sessions.get(engine).stopped){
      if(writing)throw fault('CHAT_UNAVAILABLE');
      sessions.set(engine,session(engine));
    }
    return sessions.get(engine);
  }
  return {
    async describe(name,engine='core'){return client(engine).describe(name);},
    async readResource(uri){return client('core').resource(uri);},
    // Agent calls must pass through the private classified registry. The original
    // panel .call() API below retains its independent, smaller allowlist.
    async invoke(name,args,engine='core',writing=false,options={}){
      const spec=agentCatalog().get(name);
      if(!spec||spec.engine!==engine||!writing&&spec.authority!=='inspect'||spec.status==='blocked'||
        ['invoke_tool','acknowledge_operation_recovery','execute_extendscript','evaluate_expression','call_extension_action'].includes(name))throw fault('CHAT_DENIED');
      if(['filesystem','export','unsafe-script'].includes(spec.authority)&&options.advanced!==true)throw fault('CHAT_DENIED');
      return client(engine,writing).invoke(name,snapshot(args),writing,options);
    },
    async call(name,args={},engine='core') {
      if (closed) throw fault('CHAT_CLOSED');
      if (typeof engine !== 'string' || !own(allowed,engine) || !allowed[engine].has(name)) throw fault('CHAT_DENIED');
      const copy = snapshot(args);
      if (!sessions.has(engine) || sessions.get(engine).stopped) {
        // Never carry a structural edit from a dead preview session into a replacement process.
        if (name==='split_clip'||name==='remove_from_timeline') throw fault('CHAT_UNAVAILABLE');
        sessions.set(engine,session(engine));
      }
      return sessions.get(engine).call(name,copy);
    },
    close() {
      closed = true;
      for (const client of sessions.values()) client.close();
      sessions.clear();
    }
  };
}
let classified;
function agentCatalog(){
  if(!classified){
    const rows=require('./catalog.json').tools.concat(require('./view.cjs').extraTools());
    classified=new Map(rows.map(t=>[t.name,{...t,engine:t.engine||'core'}]));
  }
  return classified;
}
module.exports = {createTransport};
