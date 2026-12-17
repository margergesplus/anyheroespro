// Local UI state only. No model reasoning, host payloads or timers are retained.
(function(w){
  'use strict';
  const phases=['thinking','timeline','model','tool','step_done','done','error'];
  const terminal=p=>p==='done'||p==='error'||p==='idle';
  let state={phase:'idle',message:'',percent:null,seq:0,startedAt:0,updatedAt:0,steps:[]};
  function get(){return {...state,steps:state.steps.map(s=>({...s}))};}
  function set(phase,message,percent){
    if(!phases.includes(phase))return get();
    const now=Date.now(),fresh=terminal(state.phase),text=String(message||'').slice(0,160);
    state={phase,message:text,percent:Number.isFinite(percent)?Math.max(0,Math.min(100,Math.round(percent))):null,
      seq:state.seq+1,startedAt:fresh?now:state.startedAt,updatedAt:now,
      steps:(fresh?[]:state.steps).concat({phase,message:text,at:now}).slice(-40)};
    return get();
  }
  function end(status,text){return status==='error'?set('error',text):set('done',text,100);}
  function newStreamState(now=Date.now()){return {start:now,lastSeq:state.seq,lastEmitAt:now};}
  function nextHeartbeatLine(cursor,now=Date.now()){
    if(!cursor||!state.message)return null;
    const changed=cursor.lastSeq!==state.seq;
    if(!changed&&(terminal(state.phase)||now-cursor.lastEmitAt<5000))return null;
    cursor.lastSeq=state.seq;cursor.lastEmitAt=now;
    return state.message+(changed?'':` · ${Math.floor((now-cursor.start)/1000)}s`);
  }
  w.AnyheroesChatActivity=Object.freeze({get,set,end,newStreamState,nextHeartbeatLine,PULSE_MS:5000});
})(window);
