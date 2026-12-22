// Audit the on-disk distribution, not just the current Git diff. No network or installed data.
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const repo=dirname(dirname(fileURLToPath(import.meta.url)));
const panel=resolve(process.argv[2] || join(repo,'plugin'));
const read=file=>readFileSync(join(panel,file),'utf8');
const assets=join(panel,'assets');
const files=[];
function walk(folder, prefix='') {
  for(const item of readdirSync(folder,{withFileTypes:true})){
    const name=prefix+item.name;
    if(item.isDirectory())walk(join(folder,item.name),name+'/');
    else {assert(item.isFile(),`Not a regular file: ${name}`);files.push(name);}
  }
}
walk(assets);
const html=read('index.html').replace(/<!--[\s\S]*?-->/g,'');
const refs=new Set();
for(const m of html.matchAll(/\b(?:src(?:-up|-down)?|href|poster)\s*=\s*['"](?:\.\/)?assets\/([^"'?#]+)(?:[?#][^"']*)?['"]/gi)) refs.add(decodeURIComponent(m[1]));
for(const m of read('CSXS/manifest.xml').matchAll(/>\.\/assets\/([^<]+)</g))refs.add(m[1]);
for(const d of ['js','css','jsx','bridge']) for(const f of readdirSync(join(panel,d))){
  const text=read(d+'/'+f);
  if(d!=='bridge')assert(!/\.select2\s*\(/.test(text),'Select2 call needs a dependency review');
  for(const m of text.matchAll(/assets\/((?:(?:images|safe-zones|videos)\/[\w ./-]+|anyheroespro-studio-[\w.-]+)\.(?:png|svg|gif|webp|webm|mp4))/gi))refs.add(m[1]);
}
const expected=[...refs];
const json=file=>{expected.push(file);return JSON.parse(read('assets/'+file));};
for(const item of Object.values(json('remotion_sfx/remotion_sfx_catalog.json')))expected.push('remotion_sfx/'+item.file);
for(const role of Object.values(json('earshot/crisp/kit.lock.json').roles))for(const take of role?.takes||[])expected.push('earshot/crisp/'+take.file);
for(const item of Object.values(json('earshot/crisp/openverse/openverse_index.json')))expected.push('earshot/crisp/openverse/'+item.file);
expected.push('earshot/CREDITS.md','sfx/SFX_03.mp3','sfx/SFX_03.wav','sfx/SFX_08.mp3');
const unused=files.filter(f=>!expected.includes(f)),missing=expected.filter(f=>!files.includes(f));
assert(!unused.length&&!missing.length,`Unreferenced: ${unused.length} (${unused.slice(0,6)}); missing: ${missing}`);
assert.equal(files.filter(f=>/\.(wav|mp3)$/.test(f)).length,116);
assert.equal(files.filter(f=>f.startsWith('videos/')).length,11);
assert(!files.some(f=>/\.(gif|webp|mp4|icns)$/i.test(f)));
for(const f of files)assert(lstatSync(join(assets,f)).size>0,`Empty asset: ${f}`);
const {approvedAssets,verifyAsset}=await import('./panel-assets.mjs');
assert.deepEqual(files.sort(),approvedAssets.map(a=>a.file).sort());
for(const item of approvedAssets)verifyAsset(assets,item);
console.log(`OK: ${files.length} approved assets; ${refs.size} UI references; 116 sound files; no orphans or missing assets.`);
