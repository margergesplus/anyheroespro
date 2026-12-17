const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const view=require('../plugin-src/bridge/view.cjs'), map=require('../plugin-src/bridge/montage-map.json'), qa=require('../plugin-src/bridge/verified.json');
const raw=require('../plugin-src/bridge/catalog.json').tools.concat(view.extraTools());
const all=view.decorate(raw,qa,map), by=name=>all.find(t=>t.name===name);
test('Every route has engine-specific arguments, scope, verification and history',()=>{
 assert.equal(map.schemaVersion,2);assert.equal(Object.keys(map.tools).length,464);
 for(const t of all){const r=t.run;assert.equal(r.engine,t.engine,t.name);assert.ok(r.history && r.check && r.before && r.scope && r.contractHash.length===64,t.name);for(const k of r.required)assert.ok(r.inputs[k],t.name+':'+k);assert.ok(view.handoff(t,map).includes(r.check));}
 assert.equal(all.filter(t=>t.run.listedBefore).length,426);
 assert.deepEqual(by('move_clip').run.required,['node_id','new_start_seconds']);assert.equal(by('move_clip').run.inputs.new_start_seconds,'number');
 assert.deepEqual(by('build_brand_spot_from_mogrt_and_assets').run.required,['sequenceName','assetPaths']);
 assert.match(by('create_caption_track').track,/native/i);assert.doesNotMatch(by('create_caption_track').track,/V3/);
 assert.match(view.handoff(by('trim_clip'),map),/new_in_seconds.*new_out_seconds/);
 assert.match(view.handoff(by('apply_edit_plan'),map),/preview_edit_plan/);
});
test('Unavailable, sensitive and preview-only paths cannot inherit a live badge',()=>{
 for(const n of ['reverse_clip','speed_change','set_clip_speed_qe','replace_clip_media','add_text_overlay','set_poster_frame','import_edl','nest_clips','apply_lut','export_aaf']){
  assert.equal(by(n).status,'blocked',n);assert.match(view.handoff(by(n),map),/DO NOT RUN/);
 }
 for(const n of ['invoke_tool','relink_media','acknowledge_operation_recovery','execute_extendscript','transcribe_audio','start_batch_encode'])assert.equal(by(n).status,'guarded',n);
 for(const n of ['sync_clips_by_audio','ripple_delete','ripple_remove_timeline_ranges','predict_timeline_edit','inspect_film_editorial_workflow','verify_caption_render_evidence'])assert.notEqual(by(n).status,'verified',n);
 assert.match(view.handoff(by('sync_clips_by_audio'),map),/omit apply/);assert.equal(by('sync_clips_by_audio').status,'local');
 assert.equal(by('get_project_info').status,'verified'); assert.equal(by('get_project_info').run.scope,'read');
 assert.ok(!view.decorate(raw,raw.map(t=>t.name),map).some(t=>t.status==='verified'));
 for(const bad of [{},{...qa.receipts.ping,engine:'studio'},{...qa.receipts.ping,mode:'preview'},{...qa.receipts.ping,contractHash:'bad'},{...qa.receipts.ping,observed:''}])assert.notEqual(view.decorate([by('ping')],{receipts:{ping:bad}},map)[0].status,'verified');
});
test('Default runtime prompt includes actual policy and never promotes protected routes',()=>{
 const mem=require('../plugin/js/anyheroespro-montage-memory.js');mem._setMemDirForTests(fs.mkdtempSync(path.join(os.tmpdir(),'anyheroes-memory-')));mem._setMirrorDirsForTests([]);
 const p=mem.buildPromptAddendum('doctor_tips'); assert.match(p,/verify_premiere_connection/);assert.match(p,/2-3/);assert.match(p,/0\.35/);assert.match(p,/N %/);assert.match(p,/-14 LUFS/);assert.doesNotMatch(p,/transcribe_audio|add_text_overlay/);
 assert.equal(mem.getToolGuidance('move_clip').run.inputs.node_id,'string');assert.ok(!mem.recommendToolsForStage('s4_framing').some(t=>t.name==='speed_change'));
 assert.ok(!mem.getToolGuidance('constructor'));assert.deepEqual(map,require('../plugin/bridge/montage-map.json'));
});

test('prior failed edits stay out of automatic recommendations, even with a stale receipt',()=>{
 const mem=require('../plugin/js/anyheroespro-montage-memory.js');
 assert.ok(!mem.recommendToolsForStage('s3_cutting').some(t=>['move_clip','unnest_sequence'].includes(t.name)));
 for(const n of ['move_clip','unnest_sequence','add_caption_graphics','export_sequence_review_frames'])assert.match(view.handoff(by(n),map),/retest/i);
 const swapped=structuredClone(qa);swapped.receipts.get_sequence_count=swapped.receipts.ping;
 assert.notEqual(view.decorate([by('get_sequence_count')],swapped,map)[0].status,'verified');
});

test('destructive requests keep project-wide guardrails and unavailable is not a transport error',()=>{
 const msg=view.handoff(by('delete_project_item'),map);
 assert.match(msg,/DO NOT RUN/);assert.match(msg,/separate project copy/);assert.match(msg,/expected_project_path/);
 const ui=fs.readFileSync(path.join(__dirname,'../plugin-src/js/bridge-center.js'),'utf8');
 assert.equal((ui.match(/\bblocked:\[/g)||[]).length,1);
 assert.doesNotMatch(view.handoff(by('verify_premiere_connection'),map),/Before host access: verify_premiere_connection/);
});

test('Director package separates enhancement from mastered A1 and preserves conference chronology',()=>{
 const prompt=fs.readFileSync(path.join(__dirname,'../plugin/js/gemini.js'),'utf8');
 assert.doesNotMatch(prompt,/Audio has already been cleaned & mastered to -16 LUFS/);
 assert.match(prompt,/conference_chronology/);
 assert.match(prompt,/49 %/);
});

test('operation-specific targeting and conference exceptions survive the playbook',()=>{
 assert.match(by('get_playhead_position').track,/sequence/i);
 assert.ok(!by('get_playhead_position').rules.includes('R_INTRA_FILLER'));
 assert.match(by('add_transition').run.check,/midpoint/);
 assert.match(view.handoff(by('add_keyframe'),map),/get_value_at_time/);
 const mem=require('../plugin/js/anyheroespro-montage-memory.js');
 mem._setMemDirForTests(fs.mkdtempSync(path.join(os.tmpdir(),'anyheroes-event-')));mem._setMirrorDirsForTests([]);
 const p=mem.buildPromptAddendum('event_conference'); assert.match(p,/1\.10/);assert.doesNotMatch(p,/0\.35s/);
});
