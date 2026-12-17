'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../plugin-src/js/anyheroes-chat-service.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const tools = [{type:'function',function:{name:'lookup',description:'Find a clip',parameters:{
    type:'object', $schema:'draft', additionalProperties:false, required:['key'], properties:{
        key:{type:['null','string'],minLength:1,maxLength:12,pattern:'[a-z]',format:'uri',default:'a',examples:['b']},
        pattern:{type:'array',items:{type:'string',format:'enum',enum:['one','two']}},
        when:{type:'string',format:'date-time'}
    }
}}}];
const messages = [{role:'system',content:'Instructions'},{role:'user',content:'Find clip A'}];
const falReply = {choices:[{message:{role:'assistant',content:null,tool_calls:[{id:'abc',type:'function',function:{name:'lookup',arguments:'{"key":"A"}'}}]}}],usage:{total_tokens:12}};
function setup() {
    const requests = [], responses = [], charges = [], transport = {call:(name,args) => ({name,args}),close(){}};
    const permissions = {fullEditingAccess:true,allowPaidExternalCredits:true};
    const state = {permissions};
    const store = {marker:'local'};
    const modules = {
        service:{createService:deps => deps}, director:require('../plugin-src/bridge/chat-director.cjs'),
        actions:{createActions:deps => deps}, media:{createMedia:() => ({})}, policy:{},
        transport:{createTransport:() => transport}, store:{createStore:() => store}
    };
    const w = {
        CSInterface:function(){this.getSystemPath = () => '/fixture';}, addEventListener(){},
        require:file => file === 'path' ? path : modules[path.basename(file, '.cjs').slice(5)],
        AnyheroesproSharedState:{getSnapshot:() => state}, AnyheroesChatActivity:{},
        AnyheroesStudio:{openMode:id => id === 'interactive_review'},
        AnyheroesproCostGuard:{checkSpendCapOrThrow(){},estimateVertexCallCostUsd:() => 0.001, recordUsage:x => charges.push(x)},
        AnyheroesproKeystore:{hasKeys:() => ({fal:true,vertex:true}),getFalKey:() => 'fixture-key'},
        __AHP_VERTEX_JSON:() => 'fixture-path',
        _getVertexAccessToken:async key => key === 'fixture-path' ? {token:'fixture-token',projectId:'test-project'} : null,
        _getActiveAnyheroesproProcessingEngine:() => 'vertex',
        _getSelectedAnyheroesproVertexModel:() => 'models/gemini-4-argon',
        _getSelectedAnyheroesproFalModel:() => 'openai/o3-mini',
        fetch:async(url,options) => {
            requests.push({url,...options,body:JSON.parse(options.body)});
            const next = responses.shift();
            if (next instanceof Error) throw next;
            return {ok:!!next && !next.error, status:next?.error ? 403 : 200, json:async() => next};
        }
    };
    w.window = w;
    vm.runInNewContext(source, w);
    return {w, deps:w.AnyheroesChatService, requests, responses, state, charges, transport, store};
}

test('fal receives unmodified OpenAI tool rounds, exact model, and no temperature for reasoning', async () => {
    const {deps,requests,responses,w} = setup();
    assert.equal(typeof deps.complete,'function');
    const signal = new AbortController().signal;
    const req = {messages,tools,temperature:0.2,tool_choice:'auto'};
    responses.push(falReply, falReply, falReply);
    const result = await deps.complete(req,{model:'openai/gpt-6.3-astra',lang:'en',signal});
    assert.deepEqual(plain(result),falReply);
    assert.equal(requests[0].url,'https://fal.run/openrouter/router/openai/v1/chat/completions');
    assert.equal(requests[0].headers.Authorization,'Key fixture-key');
    assert.equal(requests[0].signal,signal);
    assert.deepEqual(requests[0].body,{messages,tools,tool_choice:'auto',model:'openai/gpt-6.3-astra'});
    assert.equal(req.temperature,0.2);
    const next = {...req,messages:[...messages,result.choices[0].message,{role:'tool',tool_call_id:'abc',content:'{"count":2}'}]};
    await deps.complete(next,{model:'openai/gpt-4.1-mini'});
    assert.deepEqual(requests[1].body,{...next,model:'openai/gpt-4.1-mini'});
    w._getActiveAnyheroesproProcessingEngine = () => 'fal';
    await deps.complete(next,{model:'panel'});
    assert.equal(requests[2].body.model,'openai/o3-mini');
    assert.ok(!('temperature' in requests[2].body));
});

test('Vertex uses panel project and alias, normalizes nested schemas and replays signatures and grouped tool outputs', async () => {
    const {deps,requests,responses,charges} = setup();
    assert.equal(typeof deps.complete,'function');
    const request = {messages,tools,tool_choice:{type:'function',function:{name:'lookup'}},temperature:0,max_tokens:120};
    responses.push({candidates:[{content:{parts:[
        {thought:true,text:'private reasoning'}, {text:'Looking'},
        {functionCall:{name:'lookup',args:{key:'A'}},thoughtSignature:'signed-A'},
        {functionCall:{name:'lookup',args:{key:'B'}}}
    ]}}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:3,totalTokenCount:12}},
    {candidates:[{content:{parts:[{text:'Found '},{text:'both.'}]}}]});
    const result = await deps.complete(request,{model:'panel'});
    assert.equal(requests[0].url,'https://us-central1-aiplatform.googleapis.com/v1/projects/test-project/locations/us-central1/publishers/google/models/gemini-2.5-pro:generateContent');
    assert.equal(requests[0].headers.Authorization,'Bearer fixture-token');
    const body = requests[0].body;
    assert.deepEqual(body.systemInstruction,{parts:[{text:'Instructions'}]});
    assert.deepEqual(body.contents,[{role:'user',parts:[{text:'Find clip A'}]}]);
    assert.deepEqual(body.generationConfig,{temperature:0,maxOutputTokens:120});
    assert.deepEqual(body.toolConfig.functionCallingConfig,{mode:'ANY',allowedFunctionNames:['lookup']});
    assert.deepEqual(body.tools[0].functionDeclarations,[{name:'lookup',description:'Find a clip',parameters:{
        type:'object',required:['key'],properties:{key:{type:'string'},pattern:{type:'array',items:{type:'string',format:'enum',enum:['one','two']}},when:{type:'string',format:'date-time'}}
    }}]);
    assert.equal(tools[0].function.parameters.properties.key.default,'a');
    const message = result.choices[0].message;
    assert.equal(message.content,'Looking');
    const [a,b] = message.tool_calls;
    assert.ok(a.id && b.id && a.id !== b.id);
    assert.equal(a.thoughtSignature,'signed-A');
    assert.deepEqual(plain(a.function),{name:'lookup',arguments:'{"key":"A"}'});
    assert.deepEqual(plain(result.usage),{prompt_tokens:9,completion_tokens:3,total_tokens:12});
    assert.equal(charges[0].costUsd,0.001);
    const replay = plain(message);
    delete replay.tool_calls[0].thoughtSignature; // Older history persists OpenAI fields only.
    const next = await deps.complete({messages:[...messages,replay,
        {role:'tool',tool_call_id:a.id,content:'{"found":true}'},
        {role:'tool',tool_call_id:b.id,content:'not found'}],tools,tool_choice:'auto'},{model:'panel'});
    assert.deepEqual(requests[1].body.contents.slice(1),[
        {role:'model',parts:[{text:'Looking'},{functionCall:{name:'lookup',args:{key:'A'}},thoughtSignature:'signed-A'},{functionCall:{name:'lookup',args:{key:'B'}}}]},
        {role:'user',parts:[{functionResponse:{name:'lookup',response:{found:true}}},{functionResponse:{name:'lookup',response:{result:'not found'}}}]}
    ]);
    assert.equal(next.choices[0].message.content,'Found both.');
});

test('no paid call without permission, spend clearance, valid route, credentials or active signal', async () => {
    const {deps,requests,state,w} = setup();
    assert.equal(typeof deps.complete,'function');
    const run = (model='openai/gpt-4.1-mini',signal) => deps.complete({messages},{model,signal});
    state.permissions.allowPaidExternalCredits = false;
    await assert.rejects(run(),{code:'CREDITS_OFF'});
    state.permissions.allowPaidExternalCredits = true;
    w.AnyheroesproCostGuard.checkSpendCapOrThrow = () => {throw Error('private ledger');};
    await assert.rejects(run(),{code:'CREDITS_OFF'});
    w.AnyheroesproCostGuard.checkSpendCapOrThrow = () => {};
    const controller = new AbortController(); controller.abort();
    await assert.rejects(run('panel',controller.signal),{code:'AI_ERROR'});
    await assert.rejects(run('invalid/model'),{code:'AI_OFF'});
    w.AnyheroesproKeystore.getFalKey = () => '';
    await assert.rejects(run(),{code:'AI_OFF'});
    w._getVertexAccessToken = async () => {state.permissions.allowPaidExternalCredits = false;return {token:'mock',projectId:'test-project'};};
    await assert.rejects(run('panel'),{code:'CREDITS_OFF'});
    state.permissions.allowPaidExternalCredits = true;
    w.__AHP_VERTEX_JSON = () => '';
    await assert.rejects(run('panel'),{code:'AI_OFF'});
    w._getActiveAnyheroesproProcessingEngine = () => 'claude_code';
    await assert.rejects(run('panel'),{code:'AI_OFF'});
    assert.equal(requests.length,0);
});

test('Vertex refuses a changed panel provider or cancellation while its token is pending', async () => {
    for (const abort of [false,true]) {
        const {w,deps,requests} = setup();
        const controller = new AbortController();
        w._getVertexAccessToken = async () => {
            if (abort) controller.abort();
            else w._getActiveAnyheroesproProcessingEngine = () => 'fal';
            return {projectId:'test-project',token:'fixture-token'};
        };
        await assert.rejects(deps.complete({messages},{model:'panel',signal:controller.signal}), {code:abort ? 'AI_ERROR' : 'AI_OFF'});
        assert.equal(requests.length,0);
    }
});

test('malformed fal tool calls cannot travel with a valid first tool or a text answer', async () => {
    const {deps,responses} = setup();
    for (const call of [{function:{name:'read'}}, {id:'b',function:{name:'read',arguments:'[1]'}},
        {id:'b',function:{name:'read',arguments:'bad json'}}, falReply.choices[0].message.tool_calls[0]]) {
        responses.push({choices:[{message:{role:'assistant',content:'Ready',tool_calls:[falReply.choices[0].message.tool_calls[0],call]}}]});
        await assert.rejects(deps.complete({messages,tools},{model:'openai/gpt-4.1-mini'}),{code:'AI_ERROR'});
    }
});

test('provider and malformed-response failures are sanitized and never rerouted', async () => {
    const {deps,responses,requests} = setup();
    assert.equal(typeof deps.complete,'function');
    responses.push(new Error('fixture-key'),{error:'private'},{choices:[]},{candidates:[{content:{parts:[]}}]});
    for (const model of ['openai/gpt-4.1-mini','openai/gpt-4.1-mini','openai/gpt-4.1-mini','panel']) {
        await assert.rejects(deps.complete({messages},{model}),{code:'AI_ERROR',message:'AI_ERROR'});
    }
    assert.equal(requests.length,4);
});

test('shared state resolves lazily when the panel attaches or replaces it after chat setup', () => {
    const {deps,w} = setup();
    delete w.AnyheroesproSharedState;
    assert.equal(deps.shared, undefined);
    w.AnyheroesproSharedState = {getSnapshot:() => ({permissions:{fullEditingAccess:false}})};
    assert.equal(deps.shared, w.AnyheroesproSharedState);
    assert.equal(deps.snapshot().permissions.fullEditingAccess,false);
});

test('studio navigation fails clearly until openMode is available and propagates its boolean result', () => {
    const {deps,w} = setup();
    const studio = w.AnyheroesStudio;
    for (const unavailable of [undefined, {}]) {
        w.AnyheroesStudio = unavailable;
        assert.throws(() => deps.openMode('interactive_review'),{code:'CHAT_UNAVAILABLE'});
    }
    w.AnyheroesStudio = studio;
    assert.equal(deps.openMode('interactive_review'),true);
    assert.equal(deps.openMode('unknown'),false);
});

test('service wiring forwards the shared state and transport; write permission accepts only the agent’s own lock', () => {
    const {deps,w,state,transport,store} = setup();
    assert.equal(deps.shared,w.AnyheroesproSharedState);
    assert.equal(deps.activity,w.AnyheroesChatActivity);
    assert.equal(deps.transport,transport);
    assert.equal(deps.store,store);
    assert.equal(deps.openMode('interactive_review'),true);
    state.currentLockOwner = 'different.owner';
    assert.throws(() => deps.actions.call('add_marker',{}),{code:'EDIT_OFF'});
    state.currentLockOwner = 'anyheroes.chat.agent';
    assert.equal(deps.actions.call('add_marker',{}).name,'add_marker');
    state.permissions.fullEditingAccess = false;
    assert.throws(() => deps.actions.call('add_marker',{}),{code:'EDIT_OFF'});
});
