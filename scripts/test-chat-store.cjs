'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {createStore, historyFor, needsSummary} = require('../plugin-src/bridge/chat-store.cjs');

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'anyheroes-test-chats-'));
  t.after(() => fs.rmSync(directory, {recursive:true, force:true}));
  return {directory, store:createStore({directory}), reopen:()=>createStore({directory})};
}
const user = content => ({role:'user', content});

test('sessions persist, sort newest first even within one tick, and retain explicit titles', t => {
  const {store, reopen} = fixture(t);
  t.mock.method(Date, 'now', () => 1700000000000);
  const a = store.create(), b = store.create('Pinned');
  assert.match(a.id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.deepEqual(store.list().map(s=>s.id), [b.id, a.id]);
  store.append(a.id, {role:'assistant', content:'Hello'});
  const updated = store.append(a.id, user('رتب المقاطع؟ ثم ادمجها.'), {sequenceId:'sequence-123'});
  assert.equal(updated.title, 'رتب المقاطع؟');
  assert.equal(updated.sequenceId, 'sequence-123');
  assert.ok(updated.updatedAt > a.updatedAt && updated.sortOrder > b.sortOrder);
  assert.ok(updated.messages.every(m => m.timestamp && m.id));
  assert.notEqual(updated.messages[0].id, updated.messages[1].id);
  assert.deepEqual(reopen().load(a.id), updated);
  assert.deepEqual(reopen().list()[0], {id:a.id,title:updated.title,updatedAt:updated.updatedAt,sortOrder:updated.sortOrder,messageCount:2,lastMessage:'رتب المقاطع؟ ثم ادمجها.'});
  const titled=store.append(b.id, {...user('Changed?'),sequenceId:'seq-7'});
  assert.equal(titled.title,'Pinned');
  assert.equal(titled.sequenceId,'seq-7');
  assert.equal(titled.messages[0].sequenceId,undefined);
  store.rename(a.id, 'Cut');
  assert.equal(reopen().append(a.id,user('Later')).title, 'Cut');
  assert.equal(store.remove(b.id),true);
  assert.equal(reopen().load(b.id),null);
  assert.equal(store.append(b.id, user('stale turn')),null);
  assert.equal(store.list().length,1);
});

test('sensitive values and raw tool payloads never reach disk, while messages remain', t => {
  const {store,directory} = fixture(t);
  const c = store.create();
  store.append(c.id, user('Cut C:\\Users\\example\\private clip.mov'), {sequenceId:'/home/example/private'});
  const event = {toolId:'timeline.summary',status:'Verified Edit',ok:true,errorCode:'OK'};
  store.append(c.id, {role:'assistant',content:'Result: sk-testONLY1234567890',raw:'RAW_PAYLOAD',toolEvents:[
    {...event,arguments:{args:'RAW_PAYLOAD'},result:'RAW_PAYLOAD',ticket:'RAW_PAYLOAD'},
    {...event,toolId:'file:///tmp/private',errorCode:'password=private',status:'Bearer testONLY1234567890'}
  ]});
  store.rename(c.id,'/Users/example/private');
  const loaded = store.setSummary(c.id,'authorization: private',2);
  assert.equal(loaded.messages.length,2);
  assert.ok(loaded.messages.every(m=>m.content.includes('[removed]')));
  assert.equal(loaded.contextSummary,'[removed]');
  assert.deepEqual(loaded.messages[1].toolEvents[0],event);
  assert.doesNotMatch(fs.readFileSync(path.join(directory,c.id+'.json'),'utf8'), /private|example|testONLY|RAW_PAYLOAD|arguments|ticket/i);
  assert.throws(()=>store.append(c.id,{role:'system',content:'Not a chat message'}));
  const long=store.create();
  const bounded=store.append(long.id,user('a'.repeat(20001)));
  assert.equal(bounded.title.length,60);
  assert.equal(bounded.messages[0].content.length,20000);
});

test('corrupt, mismatched and non-chat files are not listed; invalid ids cannot touch sibling paths', t => {
  const {store,directory}=fixture(t);
  const c=store.create();
  for(const content of ['{broken','{}',JSON.stringify(c),JSON.stringify({...c,messages:[null]})]){
    fs.writeFileSync(path.join(directory,crypto.randomUUID()+'.json'),content);
  }
  for(const id of ['../outside','..\\other','bad',null,{},'a'.repeat(35)+'/',c.id+'\n']){
    assert.equal(store.load(id),null);
    assert.equal(store.remove(id),false);
    assert.equal(store.rename(id,'renamed'),null);
  }
  assert.deepEqual(store.list().map(s=>s.id),[c.id]);
});

test('rolling summary advances only after six more messages; stale callbacks cannot undo later turns', t=>{
  const {store,reopen}=fixture(t);
  let c=store.create();
  for(let i=1;i<=6;i++){
    c=store.append(c.id,user('m'+i));
    assert.equal(needsSummary(c),i===6);
  }
  c=store.setSummary(c.id,'first six',6);
  assert.equal(needsSummary(c),false);
  for(let i=7;i<=12;i++){
    c=store.append(c.id,user('m'+i));
    assert.equal(needsSummary(c),i===12);
  }
  store.setSummary(c.id,'first twelve',12);
  reopen().setSummary(c.id,'late',6);
  const final=store.load(c.id);
  assert.equal(final.contextSummaryMessageCount,12);
  assert.deepEqual(historyFor(final),{summary:'first twelve',messages:['m5','m6','m7','m8','m9','m10','m11','m12'].map(user)});
  assert.deepEqual(historyFor(final,0).messages,[]);
  assert.deepEqual(historyFor(final,1).messages,[user('m12')]);
});

test('a newer same-id write wins during staging and failed rename leaves the original complete',t=>{
  const {directory,store,reopen}=fixture(t);
  const c=store.create('original'), other=reopen();
  const write=fs.writeFileSync;
  const hook=t.mock.method(fs,'writeFileSync',function(...args){
    write(...args);
    hook.mock.restore();
    other.rename(c.id,'newer');
  });
  store.rename(c.id,'stale');
  assert.equal(store.load(c.id).title,'newer');
  t.mock.method(fs,'renameSync',()=>{throw Error('Cannot publish');});
  assert.throws(()=>store.rename(c.id,'unpublished'),/Cannot publish/);
  assert.equal(store.load(c.id).title,'newer');
  assert.deepEqual(fs.readdirSync(directory),[c.id+'.json']);
});

test('lazy construction and listing do not create the history folder',t=>{
  const {directory}=fixture(t);
  const folder=path.join(directory,'new');
  const store=createStore({directory:folder});
  assert.equal(fs.existsSync(folder),false);
  assert.deepEqual(store.list(),[]);
  assert.equal(fs.existsSync(folder),false);
});

test('inline secret removal preserves nearby text and hides multiline private material',t=>{
  const {store}=fixture(t);
  const {id}=store.create();
  const first=store.append(id,user('Review sk-testONLY1234567890 before export'));
  assert.equal(first.messages[0].content,'Review [removed] before export');
  const pem=['-----BEGIN','PRIVATE KEY-----'].join(' '),pemEnd=['-----END','PRIVATE KEY-----'].join(' ');
  const second=store.append(id,user('first\n'+pem+'\nPRIVATE_MATERIAL\n'+pemEnd+'\nlast'));
  assert.equal(second.messages[1].content,'first\n[removed]\nlast');
  const third=store.append(id,user('password:\nSENSITIVE_VALUE'));
  assert.doesNotMatch(third.messages[2].content,/SENSITIVE_VALUE/);
});

test('partial write failure leaves neither truncated JSON nor staging residue',t=>{
  const {store,directory}=fixture(t);
  const {id}=store.create('original');
  const write=fs.writeFileSync;
  t.mock.method(fs,'writeFileSync',function(file){write(file,'partial');throw Error('Full disk');});
  assert.throws(()=>store.rename(id,'truncated'),/Full disk/);
  assert.equal(store.load(id).title,'original');
  assert.deepEqual(fs.readdirSync(directory),[id+'.json']);
});
