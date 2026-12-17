'use strict';
// Studio metadata only. Neither discovery call requests a Premiere edit.
const {createTransport}=require('../plugin-src/bridge/chat-transport.cjs');
const {createService}=require('../plugin-src/bridge/chat-service.cjs');
(async()=>{
 const transport=createTransport();
 try {
  const service=createService({policy:require('../plugin-src/bridge/chat-policy.cjs'),actions:{cancel(){}},studio:transport.call});
  const result=await service.ask('/schema sync_clips_by_audio');
  if(result.kind!=='result'||!result.text.includes('clipFile')||!result.text.includes('referenceFile'))throw Error(result.text);
  const r=await transport.call('search_tools',{pattern:'^sync_clips_by_audio$',detail:'names',limit:1},'studio');
  if(!r.matches||r.matches.length!==1||r.matches[0].name!=='sync_clips_by_audio')throw Error('unexpected match');
  console.log('Studio service: live schema and exact-name search agree.');
 }finally{transport.close();}
})().catch(e=>{console.error('Studio:',e.code||e.message);process.exitCode=1;});
