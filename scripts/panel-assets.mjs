// Release boundary: no directory-wide imports from development installs.
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync, lstatSync} from 'node:fs';
import {join, dirname, basename} from 'node:path';

export const approvedAssets = JSON.parse(readFileSync(new URL('./panel-assets.json', import.meta.url),'utf8'));
const studio='remotion_sfx/remotion_sfx_catalog.json';
function digest(file,bytes){
  const content=/\.(?:json|js|svg|md)$/.test(file) ? bytes.toString('utf8').replace(/\r\n/g,'\n') : bytes;
  return createHash('sha256').update(content).digest('hex');
}
function check(item,bytes){
  if(digest(item.file,bytes)!==item.sha256)throw Error(`Unreviewed asset content: ${item.file}`);
}
function load(root,file){
  if(!/^[\w .-]+(?:\/[\w .-]+)*$/.test(file)||file.split('/').some(n=>n==='.'||n==='..'))throw Error('Invalid asset name');
  let full=root;
  for(const part of file.split('/')){
    full=join(full,part);
    if(lstatSync(full).isSymbolicLink())throw Error(`Linked asset: ${file}`);
  }
  return readFileSync(full);
}
export function verifyAsset(root,item){check(item,load(root,item.file));}
export function prepareAssets(source,shell){
  const entries=approvedAssets.map(item=>{
    const f=item.file;
    const dir=/^(?:sfx|earshot)\//.test(f)?shell:join(f.startsWith('anyheroespro-')?shell:source,'assets');
    let bytes=load(dir,f);
    if(f===studio){
      const catalog=JSON.parse(bytes.toString('utf8'));
      for(const [id,it] of Object.entries(catalog)){
        it.file=basename(String(it.wavPath||it.backupWavPath||it.file||id+'.wav').replace(/\\/g,'/'));
        delete it.wavPath;delete it.backupWavPath;
      }
      bytes=Buffer.from(JSON.stringify(catalog,null,2));
    }
    check(item,bytes);
    return [f,bytes];
  });
  // Validate all inputs before the port replaces any previous build output.
  return destination=>{
    for(const [file,bytes] of entries){
      const out=join(destination,file);mkdirSync(dirname(out),{recursive:true});writeFileSync(out,bytes);
    }
  };
}
export function cleanAssetMarkup(html){
  return html.replace(/^[ \t]*<!-- <img id="captions-safe-zone-linkedin-zone"[^\n]*-->[ \t]*\r?\n/gm,'');
}
