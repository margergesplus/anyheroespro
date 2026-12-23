// Build only the Bridge surface; never scan a CEP install or the user's data.
import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {approvedAssets,verifyAsset} from './panel-assets.mjs';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const src=join(root,'plugin-src','bridge');
const files=['chat-tools.cjs','chat-studio.cjs','chat-agent.cjs','chat-store.cjs','chat-director.cjs','chat-service.cjs','chat-actions.cjs','chat-transport.cjs','chat-policy.cjs','chat-media.cjs','view.cjs','controller.cjs','connector.cjs','engines.cjs','verified.json','montage-map.json','transport.cjs','bridge-directory-security.cjs','extension-actions.cjs','panel-commands.cjs','catalog.json','LICENSE'];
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
    status:t.status==='unsupported'||/^Unavailable/i.test(registry[t.name].description)?'blocked':'catalog',authority:t.authority.required,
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
  // This listener prepares a plan only. Its own clock must stop at the review
  // boundary, including errors, without finishing or cancelling a subsequent run.
  const start=source.indexOf("_safeAddListener('superAnyheroesproAnalyzeBtn', 'click', async function () {");
  const end=source.indexOf('function _renderSuperAnyheroesproStoryboard()',start);
  if(start<0||end<=start) throw Error('Missing Super analysis listener');
  let body=source.slice(start,end);
  if(!body.includes('var analysisClock = _sbTimerInterval;')){
    body=body.replace('_showSuperAnyheroespro3dProgress();',`_showSuperAnyheroespro3dProgress();
            var analysisClock = _sbTimerInterval;`)
      .replace(/_setStatus\('[^'\n]*تم إتمام الخطوة 5[^'\n]*', 'success'\);/,"_setStatus('الخطة جاهزة للمراجعة. التقطيع في الخطوة 6.', 'success');")
      .replace(/\n        \}(\s*\}\);\s*)$/,`\n        } finally {
            if (analysisClock != null && _sbTimerInterval === analysisClock) {
                clearInterval(analysisClock);
                _sbTimerInterval = null;
                var analysisStop = document.getElementById('superAnyheroesproCancelWrap');
                if (analysisStop) analysisStop.style.display = 'none';
            }
        }$1`);
  }
  if(!body.includes('var analysisClock = _sbTimerInterval;')||!body.includes('clearInterval(analysisClock);'))throw Error('Unexpected Super analysis lifecycle');
  source=source.slice(0,start)+body+source.slice(end);
    // Mode 8 preset referenced a checkbox id that does not exist.
    source = source.replace("document.getElementById('superAnyheroesproAutoCutSilences')","document.getElementById('superAnyheroesproAutoCutSilencesCheck')");

    // BYOK Credential Resolution: separate Google Gemini (AI Studio: `AIza...`) from Google Vertex AI (`AQ....` or JSON).
    const credFnPattern = /function _getGeminiCredentials\(\) \{[\s\S]*?\n\}/;
    if (!credFnPattern.test(source)) throw Error('Missing _getGeminiCredentials in main.js');
    source = source.replace(credFnPattern, () => `function _getGeminiCredentials() {
    var ks = (typeof window !== 'undefined' && window.AnyheroesproKeystore) ? window.AnyheroesproKeystore : null;
    var keys = (ks && typeof ks.loadKeys === 'function') ? ks.loadKeys() : ((typeof loadKeys === 'function') ? loadKeys() : {});
    var authModeEl = document.getElementById('geminiAuthMode');
    var authMode = (authModeEl && authModeEl.value) ? authModeEl.value : (keys.geminiAuthMode || 'api-key');
    var plainKey = (_state && _state.geminiKey && _state.geminiKey.indexOf('•') === -1) ? _state.geminiKey : (keys.gemini || '');
    var vApiKey = keys.vertexApiKey || '';
    var pathEl = document.getElementById('vertexKeyPath');
    var pathVal = (pathEl && pathEl.value && pathEl.value.trim()) ? pathEl.value.trim() : (keys.vertexKeyPath || ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : ''));
    var regionEl = document.getElementById('vertexRegion');
    var regionVal = regionEl ? regionEl.value : (keys.vertexRegion || 'us-central1');
    var hasVertexFile = false;
    try { hasVertexFile = !!(pathVal && require('fs').existsSync(pathVal)); } catch (_) {}
    if (authMode === 'vertex' && (vApiKey || hasVertexFile)) {
        return { authMode: 'vertex', vertexApiKey: vApiKey, vertexKeyPath: pathVal, vertexRegion: regionVal };
    }
    if (plainKey) {
        return plainKey;
    }
    if (vApiKey || hasVertexFile) {
        return { authMode: 'vertex', vertexApiKey: vApiKey, vertexKeyPath: pathVal, vertexRegion: regionVal };
    }
    return '';
}`);

    // BYOK Multimodal STT: allow standard Gemini API Key (`AIza...`) in transcribeAudioWithVertexGemini when no Vertex JSON is present.
    const vtxSttAuthBlock = `        var keyPath = (gmCreds && typeof gmCreds === 'object' && gmCreds.vertexKeyPath && fs.existsSync(gmCreds.vertexKeyPath))
            ? gmCreds.vertexKeyPath
            : ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '');
        var keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
        var now = Math.floor(Date.now() / 1000);
        var b64u = function (str) {
            return Buffer.from(str).toString('base64').replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_');
        };
        var hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
        var clm = b64u(JSON.stringify({
            iss: keyData.client_email,
            scope: 'https://www.googleapis.com/auth/cloud-platform',
            aud: keyData.token_uri || 'https://oauth2.googleapis.com/token',
            iat: now - 60,
            exp: now + 3500
        }));
        var signer = crypto.createSign('RSA-SHA256');
        signer.update(hdr + '.' + clm);
        var jwt = hdr + '.' + clm + '.' + signer.sign(keyData.private_key, 'base64').replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_');

        var tokResp = await _abortableFetch(keyData.token_uri || 'https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt
        });
        var tokJson = await tokResp.json();
        if (!tokJson.access_token) {
            throw new Error('فشل مصادقة Vertex AI: ' + JSON.stringify(tokJson));
        }`;

    const byokSttAuthBlock = `        var plainGeminiKeyStt = (typeof gmCreds === 'string' && gmCreds.trim() && gmCreds.indexOf('•') === -1 && !/^AQ\\./.test(gmCreds.trim()))
            ? gmCreds.trim()
            : ((typeof window !== 'undefined' && typeof window._readGeminiApiKeyUnified === 'function') ? window._readGeminiApiKeyUnified('') : '');
        var vertexApiKeyStt = (typeof gmCreds === 'string' && /^AQ\\./.test(gmCreds.trim()))
            ? gmCreds.trim()
            : ((gmCreds && typeof gmCreds === 'object' && gmCreds.vertexApiKey) ? gmCreds.vertexApiKey : ((typeof window !== 'undefined' && typeof window._readVertexApiKeyUnified === 'function') ? window._readVertexApiKeyUnified('') : ''));
        var keyPath = (gmCreds && typeof gmCreds === 'object' && gmCreds.vertexKeyPath && fs.existsSync(gmCreds.vertexKeyPath))
            ? gmCreds.vertexKeyPath
            : ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '');
        var wantsVertexStt = !!(gmCreds && typeof gmCreds === 'object' && gmCreds.authMode === 'vertex');
        var useVertexApiKeyStt = !!(vertexApiKeyStt && (wantsVertexStt || !plainGeminiKeyStt));
        var usePlainGeminiApiStt = !!(!useVertexApiKeyStt && plainGeminiKeyStt && !(wantsVertexStt && keyPath && fs.existsSync(keyPath)));
        var keyData = {};
        var tokJson = {};
        if (!usePlainGeminiApiStt && !useVertexApiKeyStt) {
            if (!keyPath || !fs.existsSync(keyPath)) {
                throw new Error('أضف مفتاح Deepgram أو Google Gemini أو Google Vertex AI كنص من 🔑 مفاتيح الربط لتفريغ الصوت.');
            }
            keyData = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
            var now = Math.floor(Date.now() / 1000);
            var b64u = function (str) {
                return Buffer.from(str).toString('base64').replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_');
            };
            var hdr = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
            var clm = b64u(JSON.stringify({
                iss: keyData.client_email,
                scope: 'https://www.googleapis.com/auth/cloud-platform',
                aud: keyData.token_uri || 'https://oauth2.googleapis.com/token',
                iat: now - 60,
                exp: now + 3500
            }));
            var signer = crypto.createSign('RSA-SHA256');
            signer.update(hdr + '.' + clm);
            var jwt = hdr + '.' + clm + '.' + signer.sign(keyData.private_key, 'base64').replace(/=/g, '').replace(/\\+/g, '-').replace(/\\//g, '_');

            var tokResp = await _abortableFetch(keyData.token_uri || 'https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt
            });
            tokJson = await tokResp.json();
            if (!tokJson.access_token) {
                throw new Error('فشل مصادقة Vertex AI: ' + JSON.stringify(tokJson));
            }
        }`;

    const prevByokAuth = /var plainGeminiKeyStt =[\s\S]*?throw new Error\('فشل مصادقة Vertex AI: ' \+ JSON\.stringify\(tokJson\)\);\n            \}\n        \}/;
    if (source.includes(vtxSttAuthBlock)) {
        source = source.replace(vtxSttAuthBlock, () => byokSttAuthBlock);
    } else if (prevByokAuth.test(source)) {
        source = source.replace(prevByokAuth, () => byokSttAuthBlock.trimStart());
    } else if (!source.includes('var useVertexApiKeyStt =')) {
        throw Error('Missing Vertex STT auth block in main.js');
    }

    const vtxSttFetchBlock = `        var url = 'https://us-central1-aiplatform.googleapis.com/v1/projects/' + projectId + '/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent';
        var gResp = await _abortableFetch(url, {
            method: 'POST',
            headers: {
                'Authorization': 'Bearer ' + tokJson.access_token,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });`;

    const byokSttFetchBlock = `        var url = useVertexApiKeyStt
            ? 'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent'
            : (usePlainGeminiApiStt
                ? 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
                : ('https://us-central1-aiplatform.googleapis.com/v1/projects/' + projectId + '/locations/us-central1/publishers/google/models/gemini-2.5-flash:generateContent'));
        var sttHeaders = useVertexApiKeyStt
            ? { 'x-goog-api-key': vertexApiKeyStt, 'Content-Type': 'application/json' }
            : (usePlainGeminiApiStt
                ? { 'x-goog-api-key': plainGeminiKeyStt, 'Content-Type': 'application/json' }
                : { 'Authorization': 'Bearer ' + tokJson.access_token, 'Content-Type': 'application/json' });
        var gResp = await _abortableFetch(url, {
            method: 'POST',
            headers: sttHeaders,
            body: JSON.stringify(requestBody)
        });`;

    const prevByokFetch = /var url = use(?:PlainGeminiApi|VertexApiKey)Stt[\s\S]*?body: JSON\.stringify\(requestBody\)\n        \}\);/;
    if (source.includes(vtxSttFetchBlock)) {
        source = source.replace(vtxSttFetchBlock, () => byokSttFetchBlock);
    } else if (prevByokFetch.test(source)) {
        source = source.replace(prevByokFetch, () => byokSttFetchBlock.trimStart());
    } else {
        throw Error('Missing Vertex STT fetch block in main.js');
    }

    return source;
}
export function bridgeLabels(html){
  // Stale inline handlers from the ported caption pane referenced a test helper that no longer ships.
  html=html.replaceAll(`test_84_load_captions_data('', true)`,`if(window.initAddCaptionsFromAnyheroespro) window.initAddCaptionsFromAnyheroespro(true)`);
  const dup='id="captions-result-preview"', first=html.indexOf(dup), second=first<0?-1:html.indexOf(dup,first+dup.length);
  if(second>0)html=html.slice(0,second)+'id="captions-result-preview-legacy"'+html.slice(second+dup.length);
  // Undo/Redo are bound once in addCaptions.js; inline duplicates fired twice per click.
  html=html.replace(/\s*onclick="g_captions_styled\.load(?:Previous|Next)EditedCaptions\(\)"/g,'');
  // ASS/XML export buttons have no exporter; show them as unavailable instead of silent no-ops.
  const off=' disabled aria-disabled="true" title="غير متاح في هذا الإصدار · Not available in this version"';
  for(const id of ['exportAssBtn','exportXmlBtn','directExportXmlBtn','directExportAssBtn']){
    const open=`<button id="${id}"`;
    // Idempotent: the shell sync re-reads its own output, so collapse any repeats first.
    while(html.includes(open+off+off))html=html.replace(open+off+off,open+off);
    if(!html.includes(open+off))html=html.replace(open+' ',open+off+' ');
  }
  const heroMarker='<!--@ANYHEROES_HERO-->';
  if(html.includes(heroMarker)){
    const hero=read(join(root,'plugin-src/hero.html'),'utf8').trim();
    if(html.split(heroMarker).length!==2 || !hero.startsWith('<template id="ahHeroMaster"') || !hero.endsWith('</template>'))throw Error('Hero template boundaries changed');
    html=html.replace(heroMarker,()=>hero);
  }
  const marker='<!--@ANYHEROES_CHAT-->';
  if(html.includes(marker)){
    const fragment=read(join(root,'plugin-src/chat.html'),'utf8').trim();
    if(html.split(marker).length!==2 || !fragment.startsWith('<dialog id="ahpChat"') || !fragment.endsWith('</dialog>'))throw Error('Chat shell boundaries changed');
    html=html.replace(marker,()=>fragment);
  }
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
  copyFileSync(join(root,'plugin-src/manifest.xml'),join(root,'plugin/CSXS/manifest.xml'));
  for(const name of ['js/keystore.js','js/keys-center.js','js/engine-failover.js','js/anyheroes-chat-activity.js','js/brand-icons.js','js/panel-identity.js','css/web-identity.css','css/anyheroespro-theme.css','js/super-studio.js','css/super-studio.css','css/master-progress.css','js/master-progress.js','css/hero.css','js/hero.js','css/caption-studio.css','js/caption-studio.js','css/anyheroes-chat-pro.css','js/anyheroes-chat-service.js','js/anyheroes-chat-pro.js','css/bridge.css','js/bridge-center.js','js/anyheroespro-montage-memory.js','js/anyheroespro-color-unify.js','js/anyheroespro-caption-realign.js','js/anyheroespro-recipes.js','js/anyheroespro-repair-brain.js'])copyFileSync(join(root,'plugin-src',name),join(root,'plugin',name));
  for(const item of approvedAssets.filter(x=>x.file==='anyheroespro-modes.png'||x.file==='anyheroespro-maker.png'||x.file.startsWith('anyheroespro-portrait.')||x.file.startsWith('anyheroespro-motion.')||x.file.startsWith('anyheroespro-studio-'))){
    const folder=join(root,'plugin-src/assets');verifyAsset(folder,item);
    copyFileSync(join(folder,item.file),join(root,'plugin/assets',item.file));
  }
  write(target,bridgeLabels(html));write(main,js);
}
export function copyBridge(){
  const out=join(root,'plugin','bridge');mkdirSync(out,{recursive:true});
  const shell=join(root,'plugin/js');mkdirSync(shell,{recursive:true});
  copyFileSync(join(root,'website/assets/js/brand-links.js'),join(shell,'brand-links.js'));
  const labels={};
  for(const group of ['shell','super','masters','intelligence','captions','runtime']){
    const rows=JSON.parse(read(join(root,'plugin-src/locales',group+'.json'),'utf8').replace(/^\uFEFF/,''));
    if(!rows.length||rows.some(row=>row.length!==3||row.some(v=>typeof v!=='string'||!v.trim())))throw Error('Incomplete UI labels: '+group);
    labels[group]=rows;
  }
  write(join(shell,'panel-labels.js'),'// Generated from plugin-src/locales. Static interface text only.\nwindow.AnyheroesLabels = '+JSON.stringify(labels).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')+';\n');
  for(const file of files)copyFileSync(join(src,file),join(out,file));
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv[2]==='--vendor') await vendor(resolve(process.argv[3]));
  else { copyBridge(); if (process.argv[2]==='--sync')syncShell(); }
}
