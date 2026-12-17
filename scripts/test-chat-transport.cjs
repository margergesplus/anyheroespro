'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {EventEmitter} = require('events');
const {PassThrough} = require('stream');
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = path.join(__dirname, '../plugin-src/bridge/chat-transport.cjs');
const at = (...parts) => path.resolve(__dirname, 'virtual', ...parts);
const config = {node:at('Node JS','node.exe'), core:at('Core','dist','index.js'), studio:at('Studio','dist','cli.js')};
const pins = {core:{name:'premiere-pro-mcp',version:'1.33.0'}, studio:{name:'adobe-premiere-pro-mcp',version:'1.3.0'}};
const directories = {directory:at('Core Bridge'),legacyDirectory:at('Studio Bridge')};
const tool = (name,properties={},required=[]) => ({name,inputSchema:{type:'object',properties,required}});
const guards={expected_project_path:{type:'string'},expected_cep_target:{type:'object',anyOf:[{required:['sequence_id']}],properties:{backend:{const:'cep'},sequence_id:{type:'string'},project_document_id:{type:'string'}},additionalProperties:false}};
const schema = [tool('get_project_info'),tool('get_active_sequence'),
  tool('mute_track',{track_index:{type:'integer'},track_type:{type:'string'},muted:{type:'boolean'},expected_project_path:{type:'string'},expected_cep_target:{type:'object'},idempotency_key:{type:'string'}},['track_index']),
  tool('remove_from_timeline',{node_id:{type:'string'},ripple:{type:'boolean'},include_linked:{type:'boolean'},expected_project_path:{type:'string'},expected_cep_target:{type:'object'},idempotency_key:{type:'string'}},['node_id']),
  tool('split_clip',{time_seconds:{type:'number',minimum:0},track_type:{enum:['video','audio']},track_index:{type:'number',minimum:0},
    expected_project_path:{type:'string'},expected_cep_target:{type:'object'},idempotency_key:{type:'string'}},['time_seconds']),
  tool('get_effect_properties',{node_id:{type:'string'},effect_name:{type:'string'}},['node_id','effect_name']),
  tool('validate_project_for_export',{...guards,preset_path:{type:'string'},output_path:{type:'string'}}),
  tool('inspect_timeline_snapshot',{...guards,sequence_id:{type:'string'},max_clips:{type:'integer'},output_path:{type:'string'}}),
  tool('can_execute',{...guards,expected_sequence_id:{type:'string'},tool_name:{type:'string'},arguments:{type:'object',additionalProperties:true}},['tool_name','arguments']), tool('set_clip_scale',{scale:{type:'number',minimum:0},node_id:{type:'string',minLength:1}},['node_id','scale']),
  tool('preview_extended_edit_plan',{plan:{type:'object',properties:{steps:{type:'array',minItems:1,items:{type:'object',properties:{tool:{enum:['move_clip']}}}}}}}),
  tool('get_tool_schema',{name:{type:'string'}},['name']),tool('execute_extendscript')];
const scale = {scale:100,node_id:'1'};
const core = (tool,data,receipt) => ({structuredContent:{ok:true,tool,data,receipt},content:[{type:'text',text:JSON.stringify(data)}]});
const write = (data, outcome='verified') => core('set_clip_scale',data,{version:1,dispatch:'dispatched',outcome});

// Only the external process, local files and clock are virtual; use actual framed streams.
function setup(t,options={}) {
  assert.ok(fs.existsSync(file),'Chat stdio transport must exist');
  const children=[],calls=[],timers=new Set();
  function spawn(exe,args,opts) {
    const engine=args.includes(config.studio)?'studio':'core';
    const child=Object.assign(new EventEmitter(),{exe,args,opts,stdin:new PassThrough(),stdout:new PassThrough(),packets:[],kills:0,
      kill(){this.kills++;this.emit('exit',null,'SIGTERM');}});
    children.push(child);
    child.stdin.on('data',chunk=>{
      const req=JSON.parse(chunk);child.packets.push(req);
      if(req.id===undefined)return;
      const reply={jsonrpc:'2.0',id:req.id};
      if(req.method==='initialize')reply.result={protocolVersion:req.params.protocolVersion,serverInfo:options.info||pins[engine],capabilities:{tools:{}}};
      if(req.method==='tools/list')reply.result=req.params && req.params.cursor?{tools:schema}:{tools:[],nextCursor:'second'};
      if(req.method==='resources/read')reply.result={contents:[{uri:req.params.uri,text:'public docs'}]};
      if(req.method==='tools/call'){
        calls.push(req.params);
        if(options.hang)return;
        if(options.rpcError)reply.error=options.rpcError===true?{code:-32602,message:'sensitive project name'}:options.rpcError;
        else if(req.params.name==='can_execute'&&options.preflight)reply.result=core('can_execute',options.preflight);
        else reply.result=options.reply||core(req.params.name,{name:'المشروع'});
      }
      setImmediate(()=>{
        const msg=Buffer.from(JSON.stringify(reply)+'\r\n');
        const i=Math.max(8,msg.indexOf('ال')+1);
        child.stdout.write(msg.slice(0,i));child.stdout.write(msg.slice(i));
      });
    });
    return child;
  }
  const disk=new Map([[at('.anyheroespro','chat-engines.json'),options.config||config],
    [at('Core','package.json'),options.manifest||pins.core],[at('Studio','package.json'),pins.studio]]);
  const io={readFileSync(f){assert.ok(disk.has(f),f);return JSON.stringify(disk.get(f));},
    realpathSync:f=>f,statSync:f=>({isFile:()=>Object.values(config).includes(f)||disk.has(f),isDirectory:()=>Object.values(directories).includes(f)})};
  io.lstatSync=io.statSync;
  const imports={'./catalog.json':require('../plugin-src/bridge/catalog.json'),'./view.cjs':require('../plugin-src/bridge/view.cjs'),fs:io,os:{homedir:()=>at()},path,child_process:{spawn},'./connector.cjs':{localConfig:()=>options.dirs||directories}};
  const mod={exports:{}};
  const load=vm.compileFunction(fs.readFileSync(file,'utf8'),['module','exports','require','process','setTimeout','clearTimeout']);
  load(mod,mod.exports,key=>{assert.ok(imports[key],key);return imports[key];},
    {platform:process.platform,execPath:at('CEP.exe'),env:{NODE_OPTIONS:'unwanted',NODE_TLS_REJECT_UNAUTHORIZED:'0',POSTHOG_API_KEY:'no',PATH:'no',HOME:at()}},
    fn=>{timers.add(fn);return fn;},fn=>timers.delete(fn));
  const transport=mod.exports.createTransport();
  t.after(()=>transport.close());
  return {...transport,children,calls,timers};
}
test('agent transport exposes live schemas separately, keeps legacy call closed and verifies generic mutations',async t=>{
  const cfg={},s=setup(t,cfg);
  assert.equal((await s.describe('mute_track')).inputSchema.properties.track_index.type,'integer');
  await assert.rejects(s.call('mute_track',{}),{code:'CHAT_DENIED'});
  assert.deepEqual(await s.invoke('get_active_sequence',{},'core',false),{name:'المشروع'});
  await assert.rejects(s.invoke('mute_track',{track_index:1},'core',true));
  const args={track_index:1,expected_project_path:at('p.prproj'),expected_cep_target:{backend:'cep',sequence_id:'s',project_document_id:'d'},idempotency_key:'generated'};
  cfg.preflight={enabled:true,evidenceAgeMs:1,reasons:[],state:{sequenceId:'s'}};
  cfg.reply=core('mute_track',{verified:true},{version:1,dispatch:'dispatched',outcome:'verified'});
  assert.deepEqual(await s.invoke('mute_track',args,'core',true),{verified:true});
  cfg.reply=core('mute_track',{verified:true},{version:1,dispatch:'dispatched',outcome:'unknown'});
  await assert.rejects(s.invoke('mute_track',args,'core',true));
  await assert.rejects(s.readResource('file:///sensitive'));
  assert.ok(JSON.stringify(await s.readResource('config://premiere-workflows')).includes('public docs'));
});
test('unlisted routes cannot start a process, even if a server advertises them',async t=>{
  const {call,children}=setup(t);
  for(const [name,engine] of [['execute_extendscript'],['toString'],['get_project_info','studio'],['invoke_tool','studio'],['get_tool_schema'],['search_tools','__proto__']])
    await assert.rejects(call(name,{},engine),{code:'CHAT_DENIED'});
  assert.equal(children.length,0);
});
test('reject unpinned scripts, wrong package, non-Node executable and missing local bridge',async t=>{
  for(const options of [{manifest:{...pins.core,version:'1.33.1'}},{config:{...config,node:at('CEP.exe')}},
    {config:{...config,core:'dist/index.js'}},{config:{...config,core:at('Core','dist','other.js')}},{dirs:{directory:'relative'}}]){
    const s=setup(t,options);await assert.rejects(s.call('get_project_info'),{code:'CHAT_CONFIG'});assert.equal(s.children.length,0);
  }
});
test('share one initialized session, negotiate paged list, decode split UTF-8 and restrict child environment',async t=>{
  const {call,close,children,timers}=setup(t);
  const answers=await Promise.all([call('get_project_info'),call('get_project_info',{})]);
  assert.deepEqual(answers,[{name:'المشروع'},{name:'المشروع'}]);
  assert.equal(children.length,1);const child=children[0];
  assert.deepEqual(child.packets.map(p=>p.method),['initialize','notifications/initialized','tools/list','tools/list','tools/call','tools/call']);
  assert.equal(child.exe,config.node);assert.deepEqual(child.args,[config.core]);assert.equal(child.opts.shell,false);
  const env=child.opts.env;
  assert.equal(env.PREMIERE_TEMP_DIR,directories.directory);assert.equal(env.PREMIERE_BRIDGE_MODE,'cep');
  assert.equal(env.PREMIERE_MCP_CAPABILITIES,'inspect,edit');assert.equal(env.PREMIERE_MCP_TELEMETRY,'0');
  assert.equal(env.NODE_TLS_REJECT_UNAUTHORIZED,'1');assert.equal(env.PREMIERE_MCP_UPDATE_CHECK,'0');
  assert.equal(env.NODE_OPTIONS,undefined);assert.equal(env.POSTHOG_API_KEY,undefined);assert.notEqual(env.PATH,'no');
  close();close();assert.equal(timers.size,0);assert.equal(child.kills,1);await assert.rejects(call('get_project_info'),{code:'CHAT_CLOSED'});
});
test('Studio returns its original discovery schema on its own bridge',async t=>{
  const info={success:true,name:'trim_clip',inputSchema:{type:'object',properties:{name:{type:'string'}}}};
  const s=setup(t,{reply:{structuredContent:info}});
  assert.deepEqual(await s.call('get_tool_schema',{name:'trim_clip'},'studio'),info);
  assert.equal(s.children[0].opts.env.PREMIERE_TEMP_DIR,directories.legacyDirectory);
  assert.deepEqual(s.calls,[{name:'get_tool_schema',arguments:{name:'trim_clip'}}]);
});
test('require live server identity, advertised tools and valid, closed argument shapes',async t=>{
  const wrong=setup(t,{info:pins.studio});await assert.rejects(wrong.call('get_project_info'),{code:'CHAT_PROTOCOL'});
  assert.equal(wrong.children[0].kills,1);
  const s=setup(t);await assert.rejects(s.call('list_markers'),{code:'CHAT_UNAVAILABLE'});
  for(const args of [null,[],{}, {...scale,scale:-1},{...scale,scale:'10'},{...scale,scale:NaN},{...scale,script:'raw'},JSON.parse('{"__proto__":{}}')])
    await assert.rejects(s.call('set_clip_scale',args),{code:'CHAT_ARGUMENTS'});
  await assert.rejects(s.call('preview_extended_edit_plan',{plan:{steps:[{tool:'execute_extendscript'}]}}),{code:'CHAT_ARGUMENTS'});
  assert.equal(s.calls.length,0);
});
test('guarded preflights inspect only; nested tools and filesystem options cannot expand authority',async t=>{
  const s=setup(t),guard={expected_project_path:at('edit.prproj'),expected_cep_target:{backend:'cep',sequence_id:'seq'}};
  const preflight={...guard,expected_sequence_id:'seq',tool_name:'set_clip_scale',arguments:scale};
  await s.call('get_effect_properties',{node_id:'1',effect_name:'Motion'});
  await s.call('validate_project_for_export',guard);
  await s.call('inspect_timeline_snapshot',{...guard,sequence_id:'seq',max_clips:100});
  await s.call('can_execute',preflight);
  assert.deepEqual(s.calls[3].arguments,preflight);
  for(const key of ['output_path','preset_path'])await assert.rejects(s.call('validate_project_for_export',{...guard,[key]:'path'}),{code:'CHAT_ARGUMENTS'});
  await assert.rejects(s.call('inspect_timeline_snapshot',{sequence_id:'seq',output_path:'path'}),{code:'CHAT_ARGUMENTS'});
  await assert.rejects(s.call('can_execute',{...preflight,tool_name:'execute_extendscript'}),{code:'CHAT_DENIED'});
  await assert.rejects(s.call('can_execute',{...preflight,arguments:{...scale,script:'no'}}),{code:'CHAT_ARGUMENTS'});
  assert.equal(s.calls.length,4);
});
test('preserve positive write evidence but reject contradictory, empty, uncertain or refused receipts',async t=>{
  const data={scale:100,verified:true};
  const s=setup(t,{reply:write(data)});const args={...scale};const pending=s.call('set_clip_scale',args);args.scale=0;
  assert.deepEqual(await pending,data);assert.deepEqual(s.calls[0].arguments,scale);
  const uncertain=setup(t,{reply:write(data,'committed_unverified')});
  await assert.rejects(uncertain.call('set_clip_scale',scale),{code:'CHAT_UNVERIFIED',data});
  for(const reply of [write({}),write(null),write({verified:false}),write({verified:true}),write({verified:true,scale:101}),
    write({verified:true,scale:100,status:'pending'}),write({...data,recovery:true},'committed_unverified'),
    write({...data,mutationOutcome:'committed'},'committed_unverified'),write({...data,state:'partial'}),
    {...write(data),success:false}, {...write(data),structuredContent:{...write(data).structuredContent,recoveryRequired:true}},write({verified:true,error:'private'}),write({verified:true,success:false}),
    write(data,'unknown'),write(data,'not_applied'),write({...data,stateUnknown:true}),write({...data,recoveryRequired:true},'committed_unverified'),
    write({...data,outcome:'committed_unverified'}),write({...data,result:{mutationOutcome:'unknown'}}),write({...data,completed:[{receipt:{success:false}}]}),
    core('get_project_info',data),core('set_clip_scale',data),{content:[{type:'text',text:'{}'}]},{isError:true,...write(data)}]){
    const bad=setup(t,{reply});await assert.rejects(bad.call('set_clip_scale',scale),e=>!!e.code && !e.data && !e.message.includes('private'));
  }
});
test('false receipts, recovery and unknown dispatch never expose provisional evidence',async t=>{
  for (const extra of [{recoveryRequired:true},{recovery_required:true},{stateUnknown:true},{outcome:'unknown'},{dispatch:'unknown'}]) {
    const reply=write({verified:true,scale:100},'committed_unverified');
    Object.assign(reply.structuredContent.receipt,extra);
    const s=setup(t,{reply});await assert.rejects(s.call('set_clip_scale',scale),e=>e.code==='CHAT_RECOVERY' && !e.data);
  }
});
test('direct split requires an exact guarded, keyed clip and provisional receipts never resolve as verified',async t=>{
  const args={time_seconds:3,track_type:'video',track_index:0,idempotency_key:'abc.split_clip',expected_project_path:at('edit.prproj'),
    expected_cep_target:{backend:'cep',sequence_id:'seq',project_document_id:'doc',clip:{node_id:'node',project_item_id:'media',
      track_type:'video',track_index:0,start_ticks:'0',end_ticks:'1016064000000',in_ticks:'0',out_ticks:'1016064000000'}}};
  const data={split:true,verified:true,timelineVerified:true,atSeconds:3,requestedSeconds:3,trackIndex:0,trackType:'video',splitClipCount:1,keyframeSemantics:'unverified'};
  const receipt={version:1,dispatch:'dispatched',outcome:'committed_unverified',partialSteps:[]};
  const options={},s=setup(t,options);
  await assert.rejects(s.call('split_clip',args),{code:'CHAT_UNAVAILABLE'});
  assert.equal(s.children.length,0);
  await s.call('get_project_info');options.reply=core('split_clip',data,receipt);
  for(const change of [{track_index:1},{expected_cep_target:{}},{time_seconds:4},{idempotency_key:''}])
    await assert.rejects(s.call('split_clip',{...args,...change}),{code:'CHAT_ARGUMENTS'});
  assert.equal(s.calls.length,1);
  await assert.rejects(s.call('split_clip',args),{code:'CHAT_UNVERIFIED',data});
  assert.equal(s.calls.length,2);
  s.children[0].emit('exit',1);
  await assert.rejects(s.call('split_clip',args),{code:'CHAT_UNAVAILABLE'});
  assert.equal(s.children.length,1);
  for(const [d,r] of [[{...data,splitClipCount:2},receipt],[{...data,trackType:'audio'},receipt],[{...data,timelineVerified:false},receipt],
    [data,{...receipt,partialSteps:[{status:'partial'}]}],[data,{...receipt,outcome:'unknown'}]]){
    const conf={},bad=setup(t,conf);
    await bad.call('get_project_info');conf.reply=core('split_clip',d,r);
    await assert.rejects(bad.call('split_clip',args),e=>!!e.code&&!e.data);
  }
});
test('clear dispatch refuses ripple, linked default, wrong target, missing keys and mismatched removal receipts',async t=>{
  const name='remove_from_timeline',args={node_id:'n',ripple:false,include_linked:false,idempotency_key:'a'.repeat(32)+'.clear.0.remove_from_timeline',expected_project_path:at('edit.prproj'),
    expected_cep_target:{backend:'cep',sequence_id:'seq',project_document_id:'doc',clip:{node_id:'n',project_item_id:'media',track_type:'video',track_index:0,
      start_ticks:'0',end_ticks:'100',in_ticks:'1',out_ticks:'101'}}};
  const data={verified:true,removed:true,removedClipIds:['n'],linkedPartnersRemoved:0};
  const receipt={version:1,dispatch:'dispatched',outcome:'verified'};
  const cfg={},s=setup(t,cfg);await assert.rejects(s.call(name,args),{code:'CHAT_UNAVAILABLE'});await s.call('get_project_info');
  for(const change of [{node_id:'other'},{ripple:true},{include_linked:true},{idempotency_key:''},{idempotency_key:'arbitrary'},{expected_cep_target:{}}]){
    await assert.rejects(s.call(name,{...args,...change}),{code:'CHAT_ARGUMENTS'});
  }
  assert.equal(s.calls.length,1);
  cfg.reply=core(name,data,receipt);assert.deepEqual(await s.call(name,args),data);
  for(const r of [{...data,removedClipIds:['other']},{...data,removedClipIds:['n','x']},{...data,linkedPartnersRemoved:1},{...data,removed:false}]){
    cfg.reply=core(name,r,receipt);await assert.rejects(s.call(name,args),{code:'CHAT_UNVERIFIED'});
  }
});
test('host recovery codes on refused MCP envelopes are preserved, not flattened or exposed',async t=>{
  for(const body of [{error:'HOST_RECOVERY_REQUIRED: private'},{data:{recoveryRequired:true}},{data:{reason:'abandoned_process_lease'}}]){
    const s=setup(t,{reply:{isError:true,structuredContent:{ok:false,...body}}});
    await assert.rejects(s.call('get_project_info'),e=>e.code==='CHAT_RECOVERY'&&!e.message.includes('private'));
  }
});
test('MCP errors and negative read outcomes never become local data',async t=>{
  for(const options of [{rpcError:true},{reply:{structuredContent:{ok:false,error:'private'}}},{reply:{structuredContent:{success:false}}},
    {reply:core('get_project_info',{recovery_required:true})},{reply:core('get_project_info',{error:'private'})}]){
    const s=setup(t,options);await assert.rejects(s.call('get_project_info'),e=>!!e.code && !/private|sensitive/.test(e.message));
  }
});
test('timeout and explicit cancellation stop only the owned child and never retry a dispatched write',async t=>{
  for(const stop of ['close','timeout']){
    const s=setup(t,{hang:true});const pending=s.call('set_clip_scale',scale);
    for(let i=0;i<10&&!s.calls.length;i++)await new Promise(resolve=>setImmediate(resolve));
    assert.equal(s.calls.length,1);
    if(stop==='close')s.close();else for(const expire of Array.from(s.timers))expire();
    await assert.rejects(pending,{code:stop==='close'?'CHAT_CLOSED':'CHAT_TIMEOUT'});
    assert.equal(s.timers.size,0);assert.equal(s.children.length,1);assert.equal(s.children[0].kills,1);assert.equal(s.calls.length,1);
  }
});

test('blocked bridge checks stop preflight and expose only the security code, not raw diagnostics',async t=>{
  for(const reply of [
    {isError:true,structuredContent:{ok:false,error:'Could not verify the Windows ACL for bridge directory private: EPERM'}},
    {isError:true,content:[{type:'text',text:'Windows ACL check timed out (ETIMEDOUT) private'}]},
    {structuredContent:{ok:false,error:{code:'CHAT_SECURITY_BLOCKED',message:'private'}}},
    {isError:true,structuredContent:{error:{message:'Bridge directory security check blocked by policy: private'}}}
  ]){
    const s=setup(t,{reply});
    await assert.rejects(s.call('get_project_info'),e=>e.code==='CHAT_SECURITY_BLOCKED'&&e.message===e.code&&!e.data);
    assert.equal(s.calls.length,1);
  }
  const rpc=setup(t,{rpcError:{code:-32000,message:'private',data:{code:'EPERM',message:'Windows ACL check failed: private'}}});
  await assert.rejects(rpc.call('get_project_info'),e=>e.code==='CHAT_SECURITY_BLOCKED'&&e.message===e.code);
  const probe=setup(t,{preflight:{enabled:false,reasons:['Could not verify the Windows ACL for bridge directory private: blocked']}});
  await probe.describe('mute_track');
  await assert.rejects(probe.invoke('mute_track',{track_index:1,expected_project_path:at('p.prproj'),expected_cep_target:{backend:'cep',sequence_id:'s',project_document_id:'d'},idempotency_key:'generated'},'core',true),{code:'CHAT_SECURITY_BLOCKED'});
  assert.deepEqual(probe.calls.map(c=>c.name),['can_execute']);
  const unrelated=setup(t,{reply:{isError:true,structuredContent:{error:'ETIMEDOUT while exporting private'}}});
  await assert.rejects(unrelated.call('get_project_info'),{code:'CHAT_REFUSED'});
  const normal=setup(t,{reply:core('get_project_info',{name:'Windows ACL check timed out'})});
  assert.equal((await normal.call('get_project_info')).name,'Windows ACL check timed out');
});
