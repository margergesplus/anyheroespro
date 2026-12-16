// Build only the Bridge surface; never scan a CEP install or the user's data.
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const src=join(root,'plugin-src','bridge');
const files=['controller.cjs','connector.cjs','transport.cjs','bridge-directory-security.cjs','panel-commands.cjs','catalog.json','LICENSE'];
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
async function vendor(dir){
  const {name,version}=JSON.parse(read(join(dir,'package.json'),'utf8'));
  if(name!=='premiere-pro-mcp'||version!=='1.32.0') throw Error('Expected premiere-pro-mcp 1.32.0');
  const load=f=>import(pathToFileURL(join(dir,'dist',f)).href);
  const {collectTools}=await load('server.js');
  const {resolveCapabilities}=await load('security/capabilities.js');
  const {buildToolCapabilityReport}=await load('tool-capability-report.js');
  const caps=resolveCapabilities(); const registry=collectTools({},caps);
  const report=buildToolCapabilityReport(registry,caps);
  if(report.total!==453) throw Error('Unexpected catalog size');
  const tools=report.tools.map(t=>({name:t.name,group:groups.find(([,re])=>re.test(t.name))?.[0]||'project',status:t.status,backend:t.backend,
    authority:t.authority.required,minimumPremiereVersion:t.minimumPremiereVersion,
    description:registry[t.name].description.split(/(?<=\.)\s/)[0].slice(0,360)}));
  const data=JSON.stringify({version,tools},null,2)+'\n';
  if(/(?:\b[A-Z]:[\\/]|\/Users\/|\/home\/|PRIVATE KEY|\bAIza\w{20})/i.test(data)) throw Error('Nonportable metadata');
  mkdirSync(src,{recursive:true});write(join(src,'catalog.json'),data);
  copyFileSync(join(dir,'LICENSE'),join(src,'LICENSE'));
  for(const f of ['panel-commands.cjs','bridge-directory-security.cjs'])copyFileSync(join(dir,'cep-plugin',f),join(src,f));
  // Keep the official 1.32.0 CEP command protocol and directory validation unchanged.
  // Exclude panel chrome, automatic startup, updater and device-specific defaults.
  const code=read(join(dir,'cep-plugin','main.js'),'utf8').replace(/\r\n/g,'\n');
  function part(a,b){const i=code.indexOf(a),j=code.indexOf(b,i+1);if(i<0||j<=i) throw Error('Connector source layout changed: '+a);return code.slice(i,j);}
  const transport=`// Adapted from premiere-pro-mcp 1.32.0 cep-plugin/main.js (MIT, see LICENSE).\nmodule.exports = function createTransport(cs, window, log) {\nvar MCPPanelCommands = require('./panel-commands.cjs');\nvar MCPBridgeDirectorySecurity = require('./bridge-directory-security.cjs');\nvar document = { getElementById: function () { return null; } };\n`+part('var bridgeRunning','// ---- Logging')+part('function nodeRequire','function defaultBridgeDirectory')+part('function ensureDir','// ---- Bridge Control')+`
return {
  validate: ensureDir,
  start: function (dir) {
    tempDir = dir;
    if (bridgeRunning || commandInFlight || bridgeStopRequested()) return false;
    bridgeRunning = true;
    startBridgeHeartbeat();
    pollInterval = setInterval(function () { if (bridgeRunning) processCommands(); }, POLL_MS);
    return true;
  },
  stop: function () {
    bridgeRunning = false;
    clearInterval(pollInterval);
    pollInterval = null;
    stopBridgeHeartbeat();
    // Leave other panels and their saved stop state alone. Heartbeat ages out naturally.
  },
  read: function () {
    return {count:commandCount, queued:bridgeRunning ? listCommandFiles().length : 0, busy:commandInFlight, stopped:bridgeStopRequested()};
  }
};
};\n`;
  write(join(src,'transport.cjs'),transport);
  console.log(version,report.byStatus);
}
export function copyBridge(){
  const out=join(root,'plugin','bridge');mkdirSync(out,{recursive:true});
  for(const file of files)copyFileSync(join(src,file),join(out,file));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]==='--vendor') await vendor(resolve(process.argv[3]));
  else copyBridge();
}
