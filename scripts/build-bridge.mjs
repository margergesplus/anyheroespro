// Build only the Bridge surface; never scan a CEP install or the user's data.
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const src=join(root,'plugin-src','bridge');
const files=['view.cjs','controller.cjs','connector.cjs','engines.cjs','verified.json','montage-map.json','transport.cjs','bridge-directory-security.cjs','extension-actions.cjs','panel-commands.cjs','catalog.json','LICENSE'];
const groups=[
 ['captions',/caption|transcri|subtitle|scribe|filler_word|retake|dialogue|quote_paper|word_mute/],
 ['audio',/audio|music|ducking|volume|pan$|silence|loudness|beat|sound/],
 ['transitions',/transition/],['color',/color|lut\b|lumetri|scope/],
 ['motion',/mogrt|graphics|title|motion|keyframe|opacity|scale|rotation|position|text_overlay|anchor|stabiliz|reframe|effect|blend|crop|after_effects/],
 ['delivery',/export|delivery|render|encoder|encode|qc|conformance|publish|handoff|interchange|xml|edl|aaf|otio|turnover/],
 ['diagnostics',/verify_premiere|bridge|^ping|capabilit|version|diagnos|operation|connection|workspace|system|health|readiness|extension|execute_extend|expression|dom_object/],
 ['planning',/plan|workflow|editorial|review|predict|analy|montage|highlight|emphasis|reaction|candidate|assistant|demo|spot|sync|broll/],
 ['timeline',/track|sequence|clip|timeline|play|marker|slip|slide|ripple|trim|razor|edit|speed|freeze|snap|selection|undo|redo|overwrite|cut|nest/]
];
// anyheroes wording: drop upstream maturity labels and package names, keep the first useful sentence.
export function clean(text){
  let s=String(text).replace(/^EXPERIMENTAL\s*(\((?:[^()]|\([^()]*\))*\))?\s*[:.]?\s*/i,'').replace(/\bthrough experimental\b/gi,'through').replace(/\busing the experimental\b/gi,'using the').replace(/\bexperimental\s+/gi,'');
  s=s.replace(/\bthis MCP server process\b/g,'this anyheroes engine').replace(/\bMCP server\b/g,'anyheroes engine').replace(/\bthe MCP call\b/g,'the request').replace(/\bMCP routes\b/g,'anyheroes routes');
  return (s.split(/(?<=\.)\s/)[0]||s).slice(0,360);
}
async function vendor(dir){
  const {name,version}=JSON.parse(read(join(dir,'package.json'),'utf8'));
  if(name!=='premiere-pro-mcp'||version!=='1.33.0') throw Error('Expected premiere-pro-mcp 1.33.0');
  const load=f=>import(pathToFileURL(join(dir,'dist',f)).href);
  const {collectTools}=await load('server.js');
  const {resolveCapabilities}=await load('security/capabilities.js');
  const {buildToolCapabilityReport}=await load('tool-capability-report.js');
  const caps=resolveCapabilities(); const registry=collectTools({},caps);
  const report=buildToolCapabilityReport(registry,caps);
  if(report.total!==453) throw Error('Unexpected catalog size');
  const tools=report.tools.map(t=>({name:t.name,group:groups.find(([,re])=>re.test(t.name))?.[0]||'project',
    status:t.status==='unsupported'?'guarded':'ready',authority:t.authority.required,
    description:clean(registry[t.name].description)}));
  const data=JSON.stringify({engine:'anyheroes Core',tools},null,2)+'\n';
  if(/(?:\b[A-Z]:[\\/]|\/Users\/|\/home\/|PRIVATE KEY|\bAIza\w{20})/i.test(data)) throw Error('Nonportable metadata');
  mkdirSync(src,{recursive:true});write(join(src,'catalog.json'),data);
  copyFileSync(join(dir,'LICENSE'),join(src,'LICENSE'));
  for(const f of ['panel-commands.cjs','extension-actions.cjs','bridge-directory-security.cjs'])copyFileSync(join(dir,'cep-plugin',f),join(src,f));
  // Keep the upstream CEP command protocol and directory validation unchanged.
  // Exclude panel chrome, automatic startup, updater and device-specific defaults.
  const code=read(join(dir,'cep-plugin','main.js'),'utf8').replace(/\r\n/g,'\n');
  function part(a,b){const i=code.indexOf(a),j=code.indexOf(b,i+1);if(i<0||j<=i) throw Error('Connector source layout changed: '+a);return code.slice(i,j);}
  const transport=`// anyheroes Core transport. Adapted from MIT-licensed code; see LICENSE.\nmodule.exports = function createTransport(cs, window, log) {\nvar MCPPanelCommands = require('./panel-commands.cjs');\nvar MCPBridgeDirectorySecurity = require('./bridge-directory-security.cjs');\nvar document = { getElementById: function () { return null; } };\n`+part('var bridgeRunning','// ---- Logging')+part('function nodeRequire','function defaultBridgeDirectory')+part('function ensureDir','// ---- Bridge Control')
    .replace('protocolVersion: 1,','protocolVersion: 1, listener: ENGINE_ID,')
    .replace('if (!tempDir) return;', 'if (!tempDir || conflict || (published && !ownsHeartbeat())) return;')
    .replace('fs.renameSync(stagedPath, heartbeatPath);','fs.renameSync(stagedPath, heartbeatPath); published = true;')
    .replace('if (bridgeStopRequested()) return;', 'if (bridgeStopRequested() || !ownsHeartbeat()) return;')+`
// Match the owner per folder. A foreign writer wins, even during a reconnect.
var conflict = false, published = false;
function heartbeat(dir) {
  try {
    var file = path.join(dir, 'bridge-heartbeat.json');
    var stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 4096) throw Error('Invalid connector heartbeat');
    var value = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {listener:value.listener, live:value.state==='running' && Date.now()-stat.mtimeMs<3500};
  } catch(e) { if(e.code==='ENOENT')return {};throw e; }
}
function ownsHeartbeat() {
  if (conflict) return false;
  try { conflict = heartbeat(tempDir).listener !== ENGINE_ID; }
  catch (_) { conflict = true; }
  return !conflict;
}
return {
  validate: ensureDir,
  occupied: function(dir) { return heartbeat(dir).live; },
  start: function (dir) {
    if (bridgeRunning || commandInFlight || heartbeat(dir).live) return false;
    tempDir = dir;
    if (bridgeStopRequested()) return false;
    conflict = false; published = false;
    bridgeRunning = true;
    startBridgeHeartbeat();
    if (!published || !ownsHeartbeat()) { bridgeRunning=false; stopBridgeHeartbeat();return false; }
    pollInterval = setInterval(function () { if (bridgeRunning) processCommands(); }, POLL_MS);
    return true;
  },
  stop: function () {
    bridgeRunning = false;
    clearInterval(pollInterval);
    pollInterval = null;
    stopBridgeHeartbeat();
    if (published && ownsHeartbeat()) writeBridgeHeartbeat();
    published = false;
  },
  read: function () {
    return {count:commandCount, queued:bridgeRunning ? listCommandFiles().length : 0, busy:commandInFlight, stopped:bridgeStopRequested(), conflict:bridgeRunning && !ownsHeartbeat()};
  }
};
};\n`;
  for(const marker of ['listener: ENGINE_ID','bridgeStopRequested() || !ownsHeartbeat()', 'published = true;', 'published && !ownsHeartbeat()']){
    if(!transport.includes(marker))throw Error('Ownership patch did not apply: '+marker);
  }
  write(join(src,'transport.cjs'),transport);
  console.log(version,report.byStatus);
}
export function integrateMaster(source){
  for(const i of [1,2]){
    const fn='_syncAnyheroesproMaster'+(i===2?'2':'')+'WithMCP';
    const pattern=new RegExp('function '+fn+'\\(\\) \\{[\\s\\S]*?\\n\\}');
    if(!pattern.test(source))throw Error('Missing preset hook: '+fn);
    source=source.replace(pattern,()=>`function ${fn}() {
    var config = _getAnyheroesproMaster${i}Config();
    try {
        localStorage.setItem('anyheroespro_master_${i}_config', JSON.stringify(config));
        ${i===1?`if (typeof require === 'function') {
            var path = require('path'), fs = require('fs');
            var folder = path.join(require('os').homedir(), '.anyheroespro', 'presets');
            fs.mkdirSync(folder, {recursive:true});
            fs.writeFileSync(path.join(folder, 'master_1_preset.json'), JSON.stringify(config, null, 2), 'utf8');
        }
        `:''}if (!window.AnyheroesproBridge) throw new Error('Bridge');
        window.AnyheroesproBridge.master(${i}, config);
    } catch (e) {
        _setStatus('تعذّر تجهيز إعدادات Master ${i} في Bridge.', 'error');
    }
}`);
  }
  return source;
}
export function bridgeLabels(html){
  return html.replace('🤖 مزامنة الإعدادات مع Antigravity Chat (MCP Bridge)','تجهيز إعدادات Master 1 في Bridge')
    .replace('🤖 مزامنة إعدادات Master 2 مع Antigravity Chat (MCP Bridge)','تجهيز إعدادات Master 2 في Bridge');
}
// Update shell sections only, preserving generated engine panes from the last approved port.
function syncShell(){
  const template=read(join(root,'plugin-src/index.template.html'),'utf8');
  const target=join(root,'plugin/index.html'); const old=read(target,'utf8');
  const start='<!--@@BEGIN-PORTED-->',end='<!--@@END-PORTED-->';
  for(const s of [template,old])if(s.split(start).length!==2||s.split(end).length!==2||s.indexOf(end)<s.indexOf(start))throw Error('Panel boundaries changed');
  const html=template.slice(0,template.indexOf(start))+old.slice(old.indexOf(start),old.indexOf(end))+template.slice(template.indexOf(end));
  const main=join(root,'plugin/js/main.js');const js=integrateMaster(read(main,'utf8'));
  for(const name of ['css/bridge.css','js/bridge-center.js'])copyFileSync(join(root,'plugin-src',name),join(root,'plugin',name));
  write(target,bridgeLabels(html));write(main,js);
}
export function copyBridge(){
  const out=join(root,'plugin','bridge');mkdirSync(out,{recursive:true});
  for(const file of files)copyFileSync(join(src,file),join(out,file));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]==='--vendor') await vendor(resolve(process.argv[3]));
  else { copyBridge(); if (process.argv[2]==='--sync')syncShell(); }
}
