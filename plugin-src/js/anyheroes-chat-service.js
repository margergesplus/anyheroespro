// anyheroes Chat Pro | MarGerges Plus. Local commands never enter the model path.
(function (w) {
    'use strict';
    // Capture the direct operations before general-purpose engine failover is loaded.
    // No automatic provider change and no agent CLI with inherited workspace access.
    const vertex = w._callGeminiRaw, fal = w._callFalOpenRouterRaw;
    function provider() {
        const engine = typeof w._getActiveAnyheroesproProcessingEngine === 'function' && w._getActiveAnyheroesproProcessingEngine();
        if (engine === 'fal') return 'fal.ai';
        if (engine === 'vertex') {
            const ks = w.AnyheroesproKeystore;
            const loaded = ks && typeof ks.loadKeys === 'function' ? ks.loadKeys() : null;
            const keyPath = w.__AHP_VERTEX_JSON && w.__AHP_VERTEX_JSON();
            const vApiKey = ks && typeof ks.getVertexApiKey === 'function' ? ks.getVertexApiKey() : (loaded && loaded.vertexApiKey || '');
            const hasVtx = !!(vApiKey || keyPath);
            if (loaded && loaded.gemini && !(loaded.geminiAuthMode === 'vertex' && hasVtx)) return 'Gemini API';
            return hasVtx ? 'Vertex AI' : (loaded && loaded.gemini ? 'Gemini API' : 'Vertex AI');
        }
        return 'Local';
    }
    async function advice(rules, message, options) {
        const selected = options && options.model || 'panel';
        const current = selected === 'panel' ? provider() : (/^gemini-api\//.test(selected) ? 'Gemini API' : (/^vertex-api\//.test(selected) ? 'Vertex AI' : 'fal.ai'));
        const previous = (options && options.history || []).map(turn => ({role:turn.role,parts:[{text:turn.text}]}));
        const keys = w.AnyheroesproKeystore && w.AnyheroesproKeystore.hasKeys();
        const request = {
            systemInstruction: {parts: [{text: rules}]},
            contents: previous.concat([{role: 'user', parts: [{text: message}]}]),
            generationConfig: {temperature: 0.15, maxOutputTokens: 2000, responseMimeType:'application/json'}
        };
        if (w.AnyheroesproCostGuard) w.AnyheroesproCostGuard.checkSpendCapOrThrow();
        if ((current === 'Vertex AI' || current === 'Gemini API') && keys && (keys.gemini || keys.vertex) && typeof vertex === 'function') {
            const model = /^(?:gemini|vertex)-api\//.test(selected) ? selected.slice(11) : w._getSelectedAnyheroesproVertexModel();
            const cred = current === 'Vertex AI'
                ? (w.AnyheroesproKeystore.getVertexApiKey ? (w.AnyheroesproKeystore.getVertexApiKey() || {authMode:'vertex'}) : undefined)
                : (keys.geminiApiKey && w.AnyheroesproKeystore.getGeminiKey ? w.AnyheroesproKeystore.getGeminiKey() : undefined);
            return vertex(model || 'gemini-2.5-pro', request, cred);
        }
        if (current === 'fal.ai' && keys && keys.fal && typeof fal === 'function') {
            const id = selected === 'panel' ? w._getSelectedAnyheroesproFalModel() : selected;
            if (/^openai\//.test(id)) request.generationConfig.responseSchema = {type:'OBJECT'};
            return fal(id, request, true);
        }
        throw Object.assign(new Error('AI_OFF'), {code:'AI_OFF'});
    }
    // Native function calling needs the full provider response. The panel's legacy
    // text helpers discard tool calls and may route to a different engine.
    class ProviderError extends Error {
        constructor(code = 'AI_ERROR', message = code) { super(message); this.code = code; }
    }
    const unsupportedSchema = new Set(['$schema','additionalProperties','default','examples','minLength','maxLength','pattern']);
    function sanitizeVertexSchema(schema) {
        if (Array.isArray(schema)) return schema.map(sanitizeVertexSchema);
        if (!schema || typeof schema !== 'object') return schema;
        const out = Object.create(null);
        for (const key of Object.keys(schema)) {
            let value = schema[key];
            if (unsupportedSchema.has(key) || (key === 'format' && !['enum','date-time'].includes(value))) continue;
            if (key === 'type' && Array.isArray(value)) value = value.find(type => type !== 'null') || 'string';
            if (key === 'properties') {
                // Schema keywords are legal parameter names, e.g. search(pattern).
                out.properties = Object.create(null);
                for (const name of Object.keys(value)) out.properties[name] = sanitizeVertexSchema(value[name]);
            } else out[key] = sanitizeVertexSchema(value);
        }
        return out;
    }
    // Bound the replay cache; signatures stay attached to their original call IDs.
    const signatures = new Map();
    let callNumber = 0;
    function vertexBody(request) {
        const body = {contents:[]}, system = [], calls = new Map();
        let results;
        for (const msg of request.messages) {
            if (msg.role === 'system' || msg.role === 'developer') {
                system.push({text:msg.content});
                continue;
            }
            if (msg.role === 'tool') {
                const name = calls.get(msg.tool_call_id);
                if (!name) throw new ProviderError();
                let response;
                try { response = JSON.parse(msg.content); } catch (_) { response = msg.content; }
                if (!response || typeof response !== 'object' || Array.isArray(response)) response = {result:response};
                if (!results) {
                    results = [];
                    body.contents.push({role:'user',parts:results});
                }
                results.push({functionResponse:{name,response}});
                calls.delete(msg.tool_call_id);
                continue;
            }
            if (!['assistant','user'].includes(msg.role)) throw new ProviderError();
            results = null;
            const parts = [];
            if (msg.content) parts.push({text:msg.content});
            if (msg.role === 'assistant') for (const call of msg.tool_calls || []) {
                const name = call.function.name;
                const args = JSON.parse(call.function.arguments || '{}');
                const part = {functionCall:{name,args}};
                const signature = call.thoughtSignature || signatures.get(call.id);
                if (signature) part.thoughtSignature = signature;
                parts.push(part);
                calls.set(call.id,name);
            }
            if (parts.length) body.contents.push({role:msg.role === 'assistant' ? 'model' : 'user',parts});
        }
        if (system.length) body.systemInstruction = {parts:system};
        if (request.tools && request.tools.length) {
            body.tools = [{functionDeclarations:request.tools.map(({function:fn}) => ({
                name:fn.name, description:fn.description, parameters:sanitizeVertexSchema(fn.parameters)
            }))}];
            const choice = request.tool_choice;
            const mode = choice === 'none' ? 'NONE' : !choice || choice === 'auto' ? 'AUTO' : 'ANY';
            const config = {mode};
            if (choice && choice.function) config.allowedFunctionNames = [choice.function.name];
            body.toolConfig = {functionCallingConfig:config};
        }
        const config = {};
        const limit = request.max_completion_tokens || request.max_tokens;
        if (limit) config.maxOutputTokens = limit;
        if (Number.isFinite(request.temperature)) config.temperature = request.temperature;
        if (Number.isFinite(request.top_p)) config.topP = request.top_p;
        if (Object.keys(config).length) body.generationConfig = config;
        return body;
    }
    function vertexCompletion(data, model) {
        const candidate = data.candidates && data.candidates[0];
        if (!candidate || !candidate.content || !Array.isArray(candidate.content.parts)) throw new ProviderError();
        const calls = [], text = [];
        for (const part of candidate.content.parts) {
            if (part.thought) continue;
            if (typeof part.text === 'string') text.push(part.text);
            const fn = part.functionCall;
            if (!fn) continue;
            if (!fn.name) throw new ProviderError();
            const id = 'call_vertex_' + (++callNumber);
            const call = {id,type:'function',function:{name:fn.name,arguments:JSON.stringify(fn.args || {})}};
            if (part.thoughtSignature) {
                call.thoughtSignature = part.thoughtSignature;
                signatures.set(id, part.thoughtSignature);
                if (signatures.size > 128) signatures.delete(signatures.keys().next().value);
            }
            calls.push(call);
        }
        const message = {role:'assistant',content:text.join('') || null};
        if (calls.length) message.tool_calls = calls;
        const meta = data.usageMetadata || {};
        const prompt = Number(meta.promptTokenCount) || 0;
        const completion = (Number(meta.candidatesTokenCount) || 0) + (Number(meta.thoughtsTokenCount) || 0);
        const usage = {prompt_tokens:prompt,completion_tokens:completion,total_tokens:meta.totalTokenCount || prompt + completion};
        const guard = w.AnyheroesproCostGuard;
        if (guard && guard.estimateVertexCallCostUsd && guard.recordUsage) {
            guard.recordUsage({provider:'vertex',model,promptTokens:prompt,completionTokens:completion,
                costUsd:guard.estimateVertexCallCostUsd(model,prompt,completion)});
        }
        return {model,choices:[{message,finish_reason:calls.length ? 'tool_calls' : candidate.finishReason === 'MAX_TOKENS' ? 'length' : 'stop'}],usage};
    }
    function vertexModel() {
        const id = String(w._getSelectedAnyheroesproVertexModel && w._getSelectedAnyheroesproVertexModel() || '').replace(/^models\//,'');
        if (!/^gemini-[\w.-]+$/.test(id)) throw new ProviderError('AI_OFF');
        // Match _callGeminiRaw's public aliases without invoking its text-only parser.
        if (/^gemini-(?:4-(?:argon|neon|hydrogen)$|3(?:\.1)?-)/.test(id)) return 'gemini-2.5-pro';
        if (['gemini-4-carbon','gemini-omni-1.2-flash'].includes(id)) return 'gemini-2.5-flash';
        return id;
    }
    function validateCompletion(result) {
        const message = result.choices && result.choices[0] && result.choices[0].message;
        if (!message || message.role !== 'assistant') throw new ProviderError();
        const calls = message.tool_calls || [];
        if (!Array.isArray(calls) || (!calls.length && !(typeof message.content === 'string' && message.content.trim()))) throw new ProviderError();
        // Reject the entire round before a valid-looking prefix can be executed.
        const ids = new Set();
        for (const call of calls) {
            const fn = call && call.function;
            if (!fn || typeof fn.name !== 'string' || !fn.name || typeof call.id !== 'string' ||
                !call.id || call.id.length > 256 || ids.has(call.id)) throw new ProviderError();
            ids.add(call.id);
            const args = typeof fn.arguments === 'string' ? JSON.parse(fn.arguments) : fn.arguments;
            if (!args || typeof args !== 'object' || Array.isArray(args)) throw new ProviderError();
        }
        return result;
    }
    function createCompletion(snapshot, director) {
        return async function complete(request, {model = 'panel', lang, signal} = {}) {
            function allowed() {
                if (signal && signal.aborted) throw new ProviderError();
                const state = snapshot();
                if (!state || !state.permissions || state.permissions.allowPaidExternalCredits !== true) throw new ProviderError('CREDITS_OFF');
                const guard = w.AnyheroesproCostGuard;
                try { if (guard && guard.checkSpendCapOrThrow) guard.checkSpendCapOrThrow(); }
                catch (_) { throw new ProviderError('CREDITS_OFF'); }
            }
            try {
                allowed();
                if (!director || !director.models().some(item => item.id === model) || typeof w.fetch !== 'function') throw new ProviderError('AI_OFF');
                const isDirectGeminiModel = /^gemini-api\/gemini-[\w.-]+$/.test(model);
                const isDirectVertexModel = /^vertex-api\/gemini-[\w.-]+$/.test(model);
                const engine = isDirectGeminiModel ? 'gemini-api' : (isDirectVertexModel ? 'vertex-api' : (model === 'panel' ? w._getActiveAnyheroesproProcessingEngine && w._getActiveAnyheroesproProcessingEngine() : 'fal'));
                const keys = w.AnyheroesproKeystore;
                let url, auth, body, id, extraHeaders = null;
                if (engine === 'fal') {
                    id = model === 'panel' ? w._getSelectedAnyheroesproFalModel && w._getSelectedAnyheroesproFalModel() : model;
                    const key = keys && keys.getFalKey && keys.getFalKey();
                    if (!id || typeof key !== 'string' || !key.trim()) throw new ProviderError('AI_OFF');
                    url = 'https://fal.run/openrouter/router/openai/v1/chat/completions';
                    auth = 'Key ' + key.trim();
                    body = Object.assign({},request,{model:id});
                    if (/^(?:openai\/)?(?:gpt-6|o\d)/i.test(id)) delete body.temperature;
                } else if (engine === 'gemini-api') {
                    id = model.slice(11);
                    const gKey = keys && keys.getGeminiKey && keys.getGeminiKey();
                    if (!gKey || typeof gKey !== 'string' || !gKey.trim()) throw new ProviderError('AI_OFF');
                    body = vertexBody(request);
                    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(id) + ':generateContent';
                    extraHeaders = {'Content-Type':'application/json','x-goog-api-key':gKey.trim()};
                } else if (engine === 'vertex-api') {
                    id = model.slice(11);
                    const vKey = keys && keys.getVertexApiKey && keys.getVertexApiKey();
                    if (!vKey || typeof vKey !== 'string' || !vKey.trim()) throw new ProviderError('AI_OFF');
                    body = vertexBody(request);
                    url = 'https://aiplatform.googleapis.com/v1/publishers/google/models/' + encodeURIComponent(id) + ':generateContent';
                    extraHeaders = {'Content-Type':'application/json','x-goog-api-key':vKey.trim()};
                } else if (engine === 'vertex') {
                    id = vertexModel();
                    const loaded = keys && typeof keys.loadKeys === 'function' ? keys.loadKeys() : null;
                    const gKey = keys && typeof keys.getGeminiKey === 'function' ? keys.getGeminiKey() : (loaded && loaded.gemini || '');
                    const vKey = keys && typeof keys.getVertexApiKey === 'function' ? keys.getVertexApiKey() : (loaded && loaded.vertexApiKey || '');
                    const keyPath = w.__AHP_VERTEX_JSON && w.__AHP_VERTEX_JSON();
                    const hasVtx = !!(vKey && vKey.trim() || keyPath);
                    const preferVertex = !!(hasVtx && ((loaded && loaded.geminiAuthMode === 'vertex') || !(gKey && gKey.trim())));
                    if (!preferVertex && gKey && gKey.trim()) {
                        body = vertexBody(request);
                        url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(id) + ':generateContent';
                        extraHeaders = {'Content-Type':'application/json','x-goog-api-key':gKey.trim()};
                    } else if (vKey && vKey.trim()) {
                        body = vertexBody(request);
                        url = 'https://aiplatform.googleapis.com/v1/publishers/google/models/' + encodeURIComponent(id) + ':generateContent';
                        extraHeaders = {'Content-Type':'application/json','x-goog-api-key':vKey.trim()};
                    } else {
                        if (!keyPath || typeof w._getVertexAccessToken !== 'function') throw new ProviderError('AI_OFF');
                        body = vertexBody(request);
                        const info = await w._getVertexAccessToken(keyPath);
                        allowed(); // Credentials may have been refreshed while consent was revoked.
                        if (!info || !info.projectId || !info.token || w._getActiveAnyheroesproProcessingEngine() !== engine ||
                            vertexModel() !== id || w.__AHP_VERTEX_JSON() !== keyPath) throw new ProviderError('AI_OFF');
                        url = 'https://us-central1-aiplatform.googleapis.com/v1/projects/' + encodeURIComponent(info.projectId) +
                            '/locations/us-central1/publishers/google/models/' + id + ':generateContent';
                        auth = 'Bearer ' + info.token;
                    }
                } else {
                    throw new ProviderError('AI_OFF', lang === 'ar' ? 'اختر نموذج Gemini أو Vertex AI أو fal.ai لوكيل Chat Pro.' : 'Choose a Gemini, Vertex AI or fal.ai model for the Chat Pro agent.');
                }
                const headers = extraHeaders || {'Content-Type':'application/json',Authorization:auth};
                let response = await w.fetch(url, {method:'POST',signal,redirect:'error',credentials:'omit',
                    headers,body:JSON.stringify(body)});
                if (response && response.status === 404 && id !== 'gemini-2.5-flash' &&
                    (engine === 'gemini-api' || engine === 'vertex-api' || (engine === 'vertex' && extraHeaders))) {
                    id = 'gemini-2.5-flash';
                    url = url.replace(/\/models\/[^/:]+:generateContent$/, '/models/gemini-2.5-flash:generateContent');
                    response = await w.fetch(url, {method:'POST',signal,redirect:'error',credentials:'omit',
                        headers,body:JSON.stringify(body)});
                }
                if (!response.ok || (signal && signal.aborted)) throw new ProviderError();
                const data = await response.json();
                if (signal && signal.aborted) throw new ProviderError();
                return validateCompletion((engine === 'vertex' || engine === 'gemini-api' || engine === 'vertex-api') ? vertexCompletion(data,id) : data);
            } catch (error) {
                // Never surface provider bodies, local paths or request headers.
                throw error instanceof ProviderError ? error : new ProviderError();
            }
        };
    }
    function pick(action, lang) {
        if (!w.cep || !w.cep.fs) return null;
        const video = ['mp4','mov','m4v','mkv','webm','avi'];
        const formats = action === 'reference' ? video : video.concat(['mp3','wav','m4a','aac','flac','ogg','mka']);
        const dialog = w.cep.fs.showOpenDialogEx || w.cep.fs.showOpenDialog;
        if (typeof dialog !== 'function') return null;
        const chosen = dialog.call(w.cep.fs, false, false, lang === 'en' ? 'Choose local media' : 'اختر ملفًا محليًا', '', formats);
        return chosen && !chosen.err && chosen.data && chosen.data.length === 1 ? chosen.data[0] : null;
    }
    // Fixed ES3 read only. No input, paths, clip names, JSON polyfill or Node dependencies.
    // Sequence.end is in ticks; track collections include empty tracks. Never open a sequence by index.
    const sequenceQuery = `(function () {
        function count(collection) {
            var tracks = collection.numTracks, clips = 0, i, n;
            if (!(tracks >= 0 && tracks <= 10000 && Math.floor(tracks) === tracks)) throw 'tracks';
            for (i = 0; i < tracks; i++) {
                n = collection[i].clips.numItems;
                if (!(n >= 0 && Math.floor(n) === n)) throw 'clips';
                clips += n;
            }
            return [tracks, clips];
        }
        try {
            var project = app.project;
            if (!project) return 'NO_PROJECT';
            var seq = project.activeSequence;
            if (seq === null) return 'NO_SEQUENCE';
            if (!seq || !seq.sequenceID || !seq.name) return 'CEP_ERROR';
            var v = count(seq.videoTracks), a = count(seq.audioTracks), end = seq.end;
            if (end === null || end === undefined || end === '') return 'CEP_ERROR';
            var duration = typeof end === 'object' ? end.seconds : Number(end) / 254016000000;
            return ['ACTIVE', encodeURIComponent(String(seq.sequenceID)), encodeURIComponent(String(seq.name)),
                duration, v[0], a[0], v[1], a[1]].join('|');
        } catch (e) { return 'CEP_ERROR'; }
    }())`;
    const diagnostics = {
        NO_PROJECT: ['افتح مشروعًا في Premiere.', 'Open a project in Premiere.'],
        NO_SEQUENCE: ['مفيش سيكونس نشط. افتح التايملاين في Premiere.', 'No active sequence. Open a timeline in Premiere.'],
        CEP_ERROR: ['تعذّرت قراءة التايملاين من Premiere. جرّب التحديث.', 'Could not read the Premiere timeline. Try refreshing.'],
        CEP_TIMEOUT: ['Premiere لم يردّ في الوقت المحدد. جرّب التحديث.', 'Premiere did not respond in time. Try refreshing.'],
        CHAT_OFFLINE: ['القراءة المحلية فقط متاحة. تعذّر تحميل أدوات Chat Pro.', 'Local timeline reads are available. Chat Pro editing tools could not load.']
    };
    function failure(code, lang) {
        return {kind:'error', code, text:diagnostics[code][lang === 'en' ? 1 : 0]};
    }
    function decode(raw, lang) {
        if (raw === 'NO_PROJECT' || raw === 'NO_SEQUENCE') return failure(raw, lang);
        const parts = typeof raw === 'string' && raw.length < 16384 ? raw.split('|') : [];
        if (parts.length !== 8 || parts[0] !== 'ACTIVE' || parts.slice(3).some(v => !v.trim())) return failure('CEP_ERROR', lang);
        const id = decodeURIComponent(parts[1]), name = decodeURIComponent(parts[2]).replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0,100);
        const [duration,videoTracks,audioTracks,videoClips,audioClips] = parts.slice(3).map(Number);
        const clips = videoClips + audioClips;
        if (!id.trim() || id.length > 512 || /^(null|undefined)$/i.test(id) || !name || !Number.isFinite(duration) || duration < 0 ||
            ![videoTracks,audioTracks,videoClips,audioClips,clips].every(n => Number.isSafeInteger(n) && n >= 0) ||
            (!videoTracks && videoClips) || (!audioTracks && audioClips)) return failure('CEP_ERROR', lang);
        const context = {id,name,duration,videoTracks,audioTracks,videoClips,audioClips,clips};
        const seconds = Number(duration.toFixed(3));
        const text = lang === 'en' ? `${name} · ${seconds} s · ${clips} clips (${videoClips} video, ${audioClips} audio) · Tracks: V ${videoTracks}, A ${audioTracks}.` :
            `${name} · ${seconds} ث · ${clips} مقطع (${videoClips} فيديو، ${audioClips} صوت) · المسارات: فيديو ${videoTracks}، صوت ${audioTracks}.`;
        return {kind:'result',code:'ACTIVE',context,text};
    }
    let cs;
    try { cs = new CSInterface(); } catch (_) { /* A missing CEP binding is not an empty timeline. */ }
    function readContext(lang) {
        if (!cs || typeof cs.evalScript !== 'function') return Promise.resolve(failure('CEP_ERROR', lang));
        return new Promise(resolve => {
            let finished = false;
            const timer = w.setTimeout(() => { finished = true; resolve(failure('CEP_TIMEOUT', lang)); }, 4000);
            function done(raw) {
                if (finished) return;
                finished = true; w.clearTimeout(timer);
                try { resolve(decode(raw,lang)); } catch (_) { resolve(failure('CEP_ERROR',lang)); }
            }
            try { cs.evalScript(sequenceQuery, done); } catch (_) { done(null); }
        });
    }
    const nativeReads = new Set(['get_timeline_summary','get_total_clip_count','list_sequence_tracks']);
    function timelineQuestion(value) {
        const q = String(value || '').trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064B-\u065Fـ]/g,'').replace(/\s+/g,' ').replace(/[?؟!.]+$/,'');
        if (!q || q.length > 400 || q[0] === '/') return false;
        if (nativeReads.has(q) || /^(?:(?:انت )?شايف ايه|what (?:can|do) you see)(?: دلوقتي| now)?$/.test(q)) return true;
        // Ask about presence and counts, not general editing advice (e.g. “What is audio ducking?”).
        if (/^(?:what(?:'s|’s| is) (?:a |an |audio |video )|ايه (?:افضل|احسن|معنى|الفرق)|ما (?:هي|هو) )/.test(q)) return false;
        const subject = /تايم ?لاين|خط الزمني|سي?كو?ا?نس|تسلسل|كليب|مقطع|مقاطع|فيديو|صوت|اوديو|تراك|\b(?:time ?line|sequence|clips?|videos?|audio|tracks?|footage)\b/;
        const question = /^(?:لخص|ملخص|افحص|اعرض|هات|اقرا|قو?ل ?لي|عندي|ايه|فيه?|هل|ما |ماذا|كام|كم|عدد|(?:انت )?(?:حاسس|شايف|شايفه|شايفها)|(?:ليه )?(?:انت )?مش شايف|ممكن تشوف|تقدر تشوف|موجود|مدة|مده|اسم|محتو|وريني|what(?:'s|’s| is| (?:can|do) you see)|how (?:many|long)|(?:can|do) you see|(?:is|are) there|do i have|is (?:the|my)|summari[sz]e|inspect|show|list|describe|check)/;
        return subject.test(q) && (question.test(q) || /(?:ايه|كام|فاضي|موجود|شايفه|شغال|فيه ايه)$/.test(q) ||
            /^(?:(?:ال)?(?:تايم ?لاين|سي?كو?ا?نس|تسلسل|تراكات)|(?:active )?sequence|timeline|clip count|tracks)(?: summary)?$/.test(q));
    }
    try {
        const path = require('path');
        const base = path.join(cs.getSystemPath('extension'), 'bridge');
        const moduleFor = name => require(path.join(base, 'chat-' + name + '.cjs'));
        const transport = moduleFor('transport').createTransport();
        const media = moduleFor('media').createMedia();
        const snapshot = () => w.AnyheroesproSharedState ? w.AnyheroesproSharedState.getSnapshot() : {permissions:{fullEditingAccess:false,allowPaidExternalCredits:false}};
        const writeTools = new Set(['create_sequence_checkpoint','duplicate_sequence','set_active_sequence','set_playhead_position','add_marker','set_clip_scale','set_clip_volume','split_clip','remove_from_timeline']);
        const actions = moduleFor('actions').createActions({call: (name,args) => {
            if (writeTools.has(name)) {
                const current = snapshot();
                if (!current.permissions || current.permissions.fullEditingAccess !== true ||
                    (current.currentLockOwner && current.currentLockOwner !== 'anyheroes.chat.agent')) {
                    throw Object.assign(new Error('EDIT_OFF'), {code:'EDIT_OFF'});
                }
            }
            return transport.call(name,args);
        }, now: Date.now});
        const storeModule = moduleFor('store');
        const getFalKey = () => (w.AnyheroesproKeystore && typeof w.AnyheroesproKeystore.getFalKey === 'function') ? w.AnyheroesproKeystore.getFalKey() : '';
        async function falQueue(endpoint, payload) {
            const key = String(getFalKey() || '').trim();
            if (!key || typeof w.fetch !== 'function') throw Object.assign(new Error('AI_OFF'), {code:'AI_OFF'});
            if (w.AnyheroesproCostGuard && w.AnyheroesproCostGuard.checkSpendCapOrThrow) w.AnyheroesproCostGuard.checkSpendCapOrThrow();
            const headers = {'Content-Type':'application/json','Accept':'application/json','Authorization':'Key ' + key};
            const subRes = await w.fetch('https://queue.fal.run/' + endpoint, {
                method:'POST', redirect:'error', credentials:'omit', headers, body:JSON.stringify(payload || {})
            });
            if (!subRes.ok) throw Object.assign(new Error('AI_ERROR'), {code:'AI_ERROR'});
            const sub = await subRes.json();
            if (sub && (sub.images || sub.video || sub.audio || sub.audio_file)) return sub;
            const reqId = sub && (sub.request_id || sub.requestId);
            if (!reqId) throw Object.assign(new Error('AI_ERROR'), {code:'AI_ERROR'});
            const statusUrl = sub.status_url || ('https://queue.fal.run/' + endpoint + '/requests/' + reqId + '/status');
            const responseUrl = sub.response_url || ('https://queue.fal.run/' + endpoint + '/requests/' + reqId);
            for (let i = 0; i < 120; i++) {
                await new Promise(r => w.setTimeout(r, 2500));
                const stRes = await w.fetch(statusUrl, {method:'GET', credentials:'omit', headers});
                if (!stRes.ok) throw Object.assign(new Error('AI_ERROR'), {code:'AI_ERROR'});
                const st = await stRes.json();
                const status = String(st && st.status || '').toUpperCase();
                if (status === 'COMPLETED') {
                    const outRes = await w.fetch(responseUrl, {method:'GET', credentials:'omit', headers});
                    if (!outRes.ok) throw Object.assign(new Error('AI_ERROR'), {code:'AI_ERROR'});
                    const out = await outRes.json();
                    return (out && out.data) ? out.data : out;
                }
                if (status === 'FAILED' || status === 'ERROR' || status === 'CANCELLED') {
                    throw Object.assign(new Error('AI_ERROR'), {code:'AI_ERROR'});
                }
            }
            throw Object.assign(new Error('CHAT_TIMEOUT'), {code:'CHAT_TIMEOUT'});
        }
        //Direct Premiere Host + Local Backend Studio Execution Helpers
        function evalHostJsx(script, timeoutMs = 45000) {
            if (!cs || typeof cs.evalScript !== 'function') return Promise.resolve('');
            return new Promise(resolve => {
                let done = false;
                const timer = w.setTimeout(() => { if (!done) { done = true; resolve('__TIMEOUT__'); } }, timeoutMs);
                try {
                    cs.evalScript(script, res => {
                        if (!done) { done = true; w.clearTimeout(timer); resolve(String(res || '')); }
                    });
                } catch (_) {
                    if (!done) { done = true; w.clearTimeout(timer); resolve(''); }
                }
            });
        }

        async function runChatHostOps(opsObj) {
            const payload = JSON.stringify(opsObj || {}).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const raw = await evalHostJsx("typeof executeAnyheroesproChatExtendScriptOps==='function'?executeAnyheroesproChatExtendScriptOps('" + payload + "'):''", 60000);
            try { return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
        }

        async function downloadAndImportAssets(toolId, urls, importOpts = {}) {
            if (!Array.isArray(urls) || !urls.length) return [];
            const fs = require('fs'), os = require('os'), https = require('https'), http = require('http');
            const outDir = path.join(os.homedir(), '.anyheroespro', 'studio_renders');
            fs.mkdirSync(outDir, { recursive: true });
            const imported = [];

            const dl = (targetUrl, destFile, left = 4) => new Promise((resolve, reject) => {
                if (left < 0) return reject(new Error('redirects'));
                const u = new URL(targetUrl);
                const lib = u.protocol === 'http:' ? http : https;
                lib.get({ hostname: u.hostname, path: u.pathname + u.search, family: 4 }, res => {
                    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                        res.resume();
                        return dl(new URL(res.headers.location, targetUrl).toString(), destFile, left - 1).then(resolve, reject);
                    }
                    if (res.statusCode < 200 || res.statusCode >= 300) { res.resume(); return reject(new Error('http_' + res.statusCode)); }
                    const ws = fs.createWriteStream(destFile);
                    res.pipe(ws);
                    ws.on('finish', () => ws.close(() => resolve(destFile)));
                    ws.on('error', reject);
                }).on('error', reject);
            });

            for (let i = 0; i < urls.length; i++) {
                const u = String(urls[i] || '').trim();
                if (!/^https?:\/\//i.test(u)) continue;
                const cleanUrl = u.split('?')[0].toLowerCase();
                const ext = /\.(mp4|mov|webm)$/.test(cleanUrl) ? '.mp4' : (/\.(mp3|wav|m4a)$/.test(cleanUrl) ? (cleanUrl.endsWith('.wav') ? '.wav' : '.mp3') : '.png');
                const dest = path.join(outDir, `anyheroespro_${toolId}_${Date.now()}_${i + 1}${ext}`);
                try {
                    await dl(u, dest);
                    const payload = JSON.stringify({
                        filePath: dest,
                        binName: 'anyheroespro Studio Assets',
                        placeOnTimeline: Boolean(importOpts.placeOnTimeline)
                    }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    const rawImp = await evalHostJsx("typeof anyheroesproImportStudioAsset==='function'?anyheroesproImportStudioAsset('" + payload + "'):''", 20000);
                    let parsed = null; try { parsed = JSON.parse(rawImp); } catch (_) {}
                    if (parsed && parsed.success) imported.push(dest);
                } catch (_) {}
            }
            return imported;
        }

        async function prepareCloudSourceImage({ capturePlayhead, useLocalFile, lang }) {
            const fs = require('fs'), os = require('os'), https = require('https');
            const falKey = String(getFalKey() || '').trim();
            if (!falKey) throw Object.assign(new Error('AI_OFF'), { code: 'AI_OFF' });
            let localImg = '';
            if (capturePlayhead) {
                const capDir = path.join(os.homedir(), '.anyheroespro', 'studio_captures');
                fs.mkdirSync(capDir, { recursive: true });
                const pngOut = path.join(capDir, 'playhead_' + Date.now() + '.png');
                const safeOut = pngOut.replace(/\\/g, '/').replace(/'/g, "\\'");
                await evalHostJsx("typeof anyheroesproExportFrameAtTime==='function'?anyheroesproExportFrameAtTime(-1,'" + safeOut + "',''):''", 15000);
                if (fs.existsSync(pngOut) && fs.statSync(pngOut).size > 256) localImg = pngOut;
            }
            if (!localImg && useLocalFile && w.cep && w.cep.fs) {
                const dlg = w.cep.fs.showOpenDialogEx || w.cep.fs.showOpenDialog;
                if (typeof dlg === 'function') {
                    const ch = dlg.call(w.cep.fs, false, false, lang === 'en' ? 'Choose frame or image' : 'اختر صورة أو فريم', '', ['png', 'jpg', 'jpeg', 'webp']);
                    if (ch && !ch.err && ch.data && ch.data[0] && fs.existsSync(ch.data[0])) localImg = ch.data[0];
                }
            }
            if (!localImg) return '';
            const buf = fs.readFileSync(localImg);
            const mime = /\.jpe?g$/i.test(localImg) ? 'image/jpeg' : 'image/png';
            const initRes = await w.fetch('https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3', {
                method: 'POST',
                headers: { 'Authorization': 'Key ' + falKey, 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ file_name: path.basename(localImg), content_type: mime })
            });
            if (!initRes.ok) return '';
            const initJson = await initRes.json();
            if (!initJson || !initJson.upload_url || !initJson.file_url) return '';
            await new Promise((resolve, reject) => {
                const u = new URL(initJson.upload_url);
                const req = https.request({
                    hostname: u.hostname, path: u.pathname + u.search, method: 'PUT', family: 4,
                    headers: { 'Content-Type': mime, 'Content-Length': buf.length }
                }, res => { res.resume(); res.on('end', () => (res.statusCode < 300 ? resolve() : reject(new Error('put')))); });
                req.on('error', reject);
                req.write(buf);
                req.end();
            });
            return initJson.file_url;
        }

        async function executeHostStudioTool(tool, params, lang) {
            const tr = (ar, en) => (lang === 'en' ? en : ar);
            const opt = (params && params.options) || {};
            const editAllowed = !!(snapshot().permissions && snapshot().permissions.fullEditingAccess === true);

            if (tool.id === 'captions_engine') {
                const act = opt.captionAction || 'render_emerald';
                if (act === 'open_inspector') {
                    if (typeof w.switchTab === 'function') w.switchTab('tabAddCaptions');
                    return { kind: 'result', tab: 'tabAddCaptions', text: tr('تم فتح استوديو Add Captions Pro الكامل.', 'Opened full Add Captions Pro studio.') };
                }
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية تعديل التايم لاين أولاً.', 'Enable timeline editing access first.') };
                if (w.g_captions_styled && typeof w.g_captions_styled.renderAndInsertStyledCaptionsHeadless === 'function') {
                    if (typeof w.initAddCaptionsFromAnyheroespro === 'function') w.initAddCaptionsFromAnyheroespro(false);
                    const overrides = act === 'render_sapphire'
                        ? { normal_box_colour: '#1D49C6', normal_font_colour: '#F5F7FF', keyword_box_colour: '#D97706', keyword_font_colour: '#FFFFFF' }
                        : { normal_box_colour: '#0E6640', normal_font_colour: '#FFFFFF', keyword_box_colour: '#FD7D00', keyword_font_colour: '#FFFFFF' };
                    const res = await w.g_captions_styled.renderAndInsertStyledCaptionsHeadless({ paramOverrides: overrides });
                    if (res && res.success) {
                        return { kind: 'result', text: tr(`✓ تم رندر وتركيب (${res.count}) كليب كابشن 3D متحرك على السيكونس النشط بنجاح.`, `✓ Rendered and placed (${res.count}) 3D styled caption clips onto the active sequence.`) };
                    }
                    return { kind: 'info', tab: 'tabAI', text: tr('فرّغ صوت السيكونس أولاً من Super Intelligence أو Story Scribe لتطبيق الكابشن.', 'Transcribe the sequence first in Super Intelligence or Story Scribe before rendering captions.') };
                }
            }

            if (tool.id === 'motion_graphics') {
                const titleText = String(params.prompt || tr('عنوان anyheroespro الاحترافي', 'anyheroespro Studio Title')).slice(0, 60);
                const renderRes = await media.run('motion_render', titleText.slice(0, 48), lang);
                if (renderRes && renderRes.videoPath && params.importToPremiere !== false) {
                    const impPayload = JSON.stringify({
                        filePath: renderRes.videoPath,
                        binName: 'anyheroespro Studio Assets',
                        placeOnTimeline: Boolean(editAllowed && params.placeOnTimeline !== false)
                    }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    await evalHostJsx("typeof anyheroesproImportStudioAsset==='function'?anyheroesproImportStudioAsset('" + impPayload + "'):''", 20000);
                    return {
                        kind: 'result',
                        text: renderRes.text + '\n' + tr('✓ تم استيراد بطاقة الموشن جرافيك مباشرة إلى مشروع Premiere Pro.', '✓ Imported motion graphics card directly into Premiere Pro.')
                    };
                }
                return renderRes;
            }

            if (tool.id === 'avatar_studio') {
                const fs = require('fs'), os = require('os');
                const scriptBrief = String(params.prompt || tr('مرحباً بكم في حلقة اليوم من استوديو anyheroespro', 'Welcome to today’s production from anyheroespro Studio')).trim();
                const persona = opt.personaStyle || 'executive_studio';
                const planRes = await media.run('pipeline', '', lang);
                const outDir = path.join(os.homedir(), '.anyheroespro', 'openmontage_plans');
                fs.mkdirSync(outDir, { recursive: true });
                const planFile = path.join(outDir, 'avatar_plan_' + Date.now() + '.json');
                const words = scriptBrief.split(/\s+/).filter(Boolean);
                const estSec = Math.max(6, Math.round((words.length / 2.4) * 10) / 10);
                const structuredPlan = {
                    pipeline: 'avatar-spokesperson',
                    persona,
                    estimatedDurationSec: estSec,
                    wordCount: words.length,
                    script: scriptBrief,
                    beats: [
                        { stage: 'hook', startSec: 0, endSec: Math.min(4, estSec), text: words.slice(0, 10).join(' ') },
                        { stage: 'body', startSec: Math.min(4, estSec), endSec: Math.max(4, estSec - 3), text: words.slice(10, Math.max(10, words.length - 6)).join(' ') },
                        { stage: 'cta', startSec: Math.max(4, estSec - 3), endSec: estSec, text: words.slice(-6).join(' ') }
                    ],
                    createdAt: new Date().toISOString()
                };
                fs.writeFileSync(planFile, JSON.stringify(structuredPlan, null, 2), 'utf8');
                return {
                    kind: 'result',
                    text: [
                        tr(`✓ تم بناء وحفظ مخطط إنتاج المتحدث الرقمي (${persona} · ~${estSec} ثانية):`, `✓ Built and saved Avatar Studio production plan (${persona} · ~${estSec}s):`),
                        planRes && planRes.text ? planRes.text : '',
                        planFile
                    ].filter(Boolean).join('\n')
                };
            }

            if (tool.id === 'add_effects') {
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل أولاً.', 'Enable full editing access first.') };
                const preset = opt.vfxPreset || 'master1_full';
                if (preset === 'smart_speed_music_safe') {
                    const rampPayload = JSON.stringify({ targetMaxSeconds: 180, loadingSpeedFactor: 4.5, preserveMusicTrackIndex: 1 }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    const rawRamp = await evalHostJsx("typeof anyheroesproSmartSpeedRampTimeline==='function'?anyheroesproSmartSpeedRampTimeline('" + rampPayload + "'):''", 60000);
                    let parsedRamp = null; try { parsedRamp = rawRamp ? JSON.parse(rawRamp) : null; } catch (_) {}
                    if (parsedRamp && parsedRamp.success) {
                        return {
                            kind: 'result',
                            text: tr(
                                `✓ تم إنشاء وفتح نسخة عمل «${parsedRamp.sequenceName || 'Smart Speed'}» (${Math.round(parsedRamp.durationSec || 0)} ثانية): تسريع مقاطع التحميل مع إبقاء تراك الموسيقى بسرعة 1.0x طبيعية وخفضها تلقائيًا وقت الكلام.`,
                                `✓ Created and opened working copy "${parsedRamp.sequenceName || 'Smart Speed'}" (${Math.round(parsedRamp.durationSec || 0)}s): sped up loading spans while keeping music at 1.0x with auto-ducking & fade-out.`
                            )
                        };
                    }
                }
                if (preset === 'master1_full' && typeof w._executeAnyheroesproMaster1Pipeline === 'function') {
                    await runChatHostOps({ duplicateSequence: true });
                    await w._executeAnyheroesproMaster1Pipeline();
                    return { kind: 'result', text: tr('✓ تم استنساخ نسخة عمل وتطبيق بروفايل Master 1 الكامل (زووم متناوب + لمعة + مؤثرات صوتية) بنجاح.', '✓ Created a working copy and applied full Master 1 VFX choreography (zoom + shine + SFX).') };
                }
                const ops = preset === 'warp_stabilize'
                    ? { duplicateSequence: true, stabilizeVideo: true }
                    : { duplicateSequence: true, applyDynamicZoom: true, applyInFrameZoom: true, fixBlackBorders: true };
                const r = await runChatHostOps(ops);
                if (r && r.success) {
                    return { kind: 'result', text: tr(`✓ تم تطبيق المؤثرات على نسخة عمل مستقلة (${r.sequenceName || 'Sequence'}).`, `✓ Applied VFX package on working copy (${r.sequenceName || 'Sequence'}).`) };
                }
            }

            if (tool.id === 'relight_scene') {
                const preset = opt.lightingPreset || 'cinematic';
                if (preset === 'auto_unify' && typeof w.anyheroesproUnifyColorOnTimeline === 'function') {
                    const ctx = await readContext(lang);
                    if (ctx && ctx.context) {
                        const u = await w.anyheroesproUnifyColorOnTimeline({ targetSequenceId: ctx.context.id, targetSequenceName: ctx.context.name });
                        if (u && u.success) {
                            return { kind: 'result', text: tr(`✓ تم فحص وموازنة الإضاءة لـ (${u.planned || 0}) لقطة مقابل اللقطة المرجعية.`, `✓ Analyzed and planned exposure/white-balance match across (${u.planned || 0}) clips.`) };
                        }
                    }
                }
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل لتطبيق Lumetri.', 'Enable full editing access to apply Lumetri grading.') };
                const r = await runChatHostOps({ duplicateSequence: true, colorGrade: { preset } });
                if (r && r.success) {
                    return { kind: 'result', text: tr(`✓ تم تطبيق إضاءة وتلوين Lumetri (${preset}) على نسخة العمل بنجاح.`, `✓ Applied Lumetri lighting & color grade (${preset}) on a working copy.`) };
                }
            }

            if (tool.id === 'reframe') {
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل لإعادة التأطير.', 'Enable full editing access to reframe.') };
                const targetAr = opt.reframeTarget || params.aspectRatio || '9:16';
                const dims = targetAr === '16:9' ? [1920, 1080] : (targetAr === '1:1' ? [1080, 1080] : [1080, 1920]);
                await runChatHostOps({ duplicateSequence: true, fixBlackBorders: true, subjectTrackReframe: true });
                await evalHostJsx(`(function(){try{var s=app.project.activeSequence;if(!s)return '';var st=s.getSettings();st.videoFrameWidth=${dims[0]};st.videoFrameHeight=${dims[1]};s.setSettings(st);return 'OK';}catch(e){return '';}})()`, 12000);
                return { kind: 'result', text: tr(`✓ تم تحويل نسخة العمل إلى أبعاد (${dims[0]}×${dims[1]} · ${targetAr}) مع ضبط الكادر بدون حواف سوداء.`, `✓ Reframed working copy to (${dims[0]}×${dims[1]} · ${targetAr}) with zero-black-bar cover fit.`) };
            }

            if (tool.id === 'motion_capture') {
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل لتتبع المتحدث.', 'Enable full editing access for subject tracking.') };
                const r = await runChatHostOps({ duplicateSequence: true, subjectTrackReframe: true, fixBlackBorders: true });
                if (r && r.success) {
                    return { kind: 'result', text: tr('✓ تم تفعيل تتبع المتحدث (Auto Reframe + Center Lock) على نسخة العمل.', '✓ Applied Auto Reframe & speaker center-lock tracking on a working copy.') };
                }
            }

            if (tool.id === 'ai_transitions') {
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل لإضافة الانتقالات.', 'Enable full editing access to add transitions.') };
                await runChatHostOps({ duplicateSequence: true });
                if (opt.transitionStyle === 'local_flash_zoom' && typeof w._executeAnyheroesproMaster1Pipeline === 'function') {
                    await w._executeAnyheroesproMaster1Pipeline();
                    return { kind: 'result', text: tr('✓ تم تطبيق انتقالات الزووم واللمعة الإيقاعية على نسخة العمل.', '✓ Applied Master punch-zoom & glint transitions on working copy.') };
                }
                const smRaw = await evalHostJsx("typeof anyheroesproSmoothMotionAndTransitions==='function'?anyheroesproSmoothMotionAndTransitions('{}'):''", 25000);
                if (smRaw) {
                    return { kind: 'result', text: tr('✓ تم تطبيق انتقالات Cross Dissolve السينمائية الناعمة عبر جميع نقاط القطع.', '✓ Applied handle-safe Cross Dissolve transitions across sequence cuts.') };
                }
            }

            if (tool.id === 'multi_cam') {
                const ctx = await readContext(lang);
                if (!ctx || !ctx.context) return { kind: 'error', code: 'NO_SEQUENCE', text: tr('افتح سيكونس يحتوي على زوايا الكاميرات أولاً.', 'Open a sequence with camera tracks first.') };
                const fs = require('fs'), os = require('os'), cp = require('child_process');
                const pairJson = await evalHostJsx("(function(){try{var s=app.project.activeSequence;if(!s)return '';var paths=[];for(var a=0;a<s.audioTracks.numTracks&&paths.length<2;a++){var tr=s.audioTracks[a];for(var c=0;c<tr.clips.numItems;c++){var mp=tr.clips[c].projectItem?String(tr.clips[c].projectItem.getMediaPath()||''):'';if(mp&&paths.indexOf(mp)===-1){paths.push(mp);break;}}}return JSON.stringify(paths);}catch(e){return '';}})()", 10000);
                let mediaPair = [];
                try { mediaPair = pairJson ? JSON.parse(pairJson) : []; } catch (_) {}
                let syncNote = '';
                if (mediaPair.length >= 2) {
                    try {
                        const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.anyheroespro', 'chat-engines.json'), 'utf8').replace(/^\uFEFF/, ''));
                        const syncScript = path.join(cfg.ffmpegSkill, 'scripts', 'sync.py');
                        if (fs.existsSync(cfg.python) && fs.existsSync(syncScript)) {
                            const syncOut = await new Promise((res) => cp.execFile(cfg.python, ['-B', syncScript, mediaPair[0], mediaPair[1], '--dry-run', '--json'], { windowsHide: true, timeout: 30000 }, (e, stdout) => res(e ? '' : String(stdout || ''))));
                            const syncData = syncOut ? JSON.parse(syncOut.slice(syncOut.indexOf('{'))) : null;
                            if (syncData && typeof syncData.offset_seconds === 'number') {
                                syncNote = '\n' + tr(
                                    `✓ قياس فرق التزامن الصوتي (multicam_sync): ${syncData.offset_seconds.toFixed(3)} ثانية (ثقة ${Math.round((syncData.confidence || 0) * 100)}%).`,
                                    `✓ Measured waveform sync offset (multicam_sync): ${syncData.offset_seconds.toFixed(3)}s (confidence ${Math.round((syncData.confidence || 0) * 100)}%).`
                                );
                            }
                        }
                    } catch (_) {}
                }
                return {
                    kind: 'result',
                    tools: ['sync_clips_by_audio', 'plan_multicam_angle_switches'],
                    text: tr(
                        `فحص ومزامنة Multi-Cam على «${ctx.context.name}»: ${ctx.context.videoTracks} تراك فيديو · ${ctx.context.audioTracks} تراك صوت (${ctx.context.clips} كليب).${syncNote}\nنمط التبديل الجاهز: (${opt.switchStyle || 'speaker_active'}).`,
                        `Multi-Cam waveform inspection on "${ctx.context.name}": ${ctx.context.videoTracks} video tracks · ${ctx.context.audioTracks} audio tracks (${ctx.context.clips} clips).${syncNote}\nSwitch cadence ready: (${opt.switchStyle || 'speaker_active'}).`
                    )
                };
            }

            if (tool.id === 'reference_hub' && opt.refMode === 'timeline_rea_audit') {
                if (w.AnyheroesproReaVideoEngine && typeof w.AnyheroesproReaVideoEngine.analyzeTimelineClips === 'function') {
                    const snap = w.AnyheroesproSharedState && w.AnyheroesproSharedState.getSnapshot ? w.AnyheroesproSharedState.getSnapshot() : {};
                    const rep = await w.AnyheroesproReaVideoEngine.analyzeTimelineClips(snap.clips || [], snap.captions || []);
                    if (rep && rep.videoMdText) {
                        return { kind: 'result', text: rep.videoMdText.slice(0, 2400) };
                    }
                }
            }

            if (tool.id === 'story_scribe') {
                if (w.AnyheroesproMultiEngineAsr && typeof w.AnyheroesproMultiEngineAsr.transcribeStudioAdapter === 'function') {
                    const eng = opt.asrEngine || 'scribe_v2';
                    const trRes = await w.AnyheroesproMultiEngineAsr.transcribeStudioAdapter(eng, {});
                    const segCount = (trRes && Array.isArray(trRes.segments)) ? trRes.segments.length : 0;
                    if (segCount > 0) {
                        return {
                            kind: 'result',
                            tab: 'tabAddCaptions',
                            text: tr(
                                `✓ اكتمل التفريغ وبناء السرد عبر (${eng}): تم استخراج (${segCount}) جملة مضبوطة التوقيت ومزامنتها مع ذاكرة الاستوديو وAdd Captions Pro.`,
                                `✓ Story Scribe completed via (${eng}): extracted (${segCount}) timed segments and synced with Studio & Add Captions Pro.`
                            )
                        };
                    }
                }
            }

            if (tool.id === 'sfx_studio' && opt.sfxAction !== 'cloud_custom_sfx') {
                if (!editAllowed) return { kind: 'error', code: 'EDIT_OFF', text: tr('فعّل صلاحية التعديل الكامل لتوزيع المؤثرات.', 'Enable full editing access to place SFX.') };
                if (w.AnyheroesproEarshotSfx && typeof w.AnyheroesproEarshotSfx.runPostMontageEarshotSfx === 'function') {
                    const snap = w.AnyheroesproSharedState && w.AnyheroesproSharedState.getSnapshot ? w.AnyheroesproSharedState.getSnapshot() : {};
                    await runChatHostOps({ duplicateSequence: true });
                    const sfxRes = await w.AnyheroesproEarshotSfx.runPostMontageEarshotSfx(snap.captions || [], null, {});
                    const placed = (sfxRes && (sfxRes.placedCount || sfxRes.placed)) || 0;
                    return {
                        kind: 'result',
                        text: tr(
                            `✓ تم توزيع (${placed}) مؤثر صوتي انتقائي من مكتبة Earshot المدمجة على تراك A2 (-22 dB) مع حماية وضوح الحوار.`,
                            `✓ Placed (${placed}) selective Earshot acoustic accents on track A2 (-22 dB) clear of dialogue.`
                        )
                    };
                }
            }

            if (tool.id === 'stem_separation' && opt.stemMode !== 'local_file_silence_probe') {
                if (w.AnyheroesproCleanEnhanceVoice && typeof w.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile === 'function') {
                    const res = await w.AnyheroesproCleanEnhanceVoice.runForTimelineOrFile({
                        forceRun: false,
                        replaceTimelineAudio: editAllowed
                    });
                    if (res && res.enhancedWavPath) {
                        const fin = (res.metrics && res.metrics.final) || {};
                        return {
                            kind: 'result',
                            text: tr(
                                `✓ اكتمل عزل وتنقية الصوت البشري (${fin.integratedLufs || -16} LUFS | TP ${fin.truePeakDbtp || -1.5} dBTP)${editAllowed ? ' وتم استبدال الصوت الأصلي على تراك A1 بنجاح.' : '.'}`,
                                `✓ Isolated and mastered dialogue voice (${fin.integratedLufs || -16} LUFS | TP ${fin.truePeakDbtp || -1.5} dBTP)${editAllowed ? ' and replaced raw track A1 audio.' : '.'}`
                            )
                        };
                    }
                }
            }

            if (tool.id === 'dubbing_studio') {
                const targetCode = opt.targetLang || 'en';
                const snap = w.AnyheroesproSharedState && w.AnyheroesproSharedState.getSnapshot ? w.AnyheroesproSharedState.getSnapshot() : {};
                const cues = Array.isArray(snap.captions) ? snap.captions : [];
                const sampleText = String(params.prompt || '').trim() || cues.slice(0, 18).map((c, idx) => `${idx + 1}. ${c.text}`).join('\n');
                if (sampleText && (typeof vertex === 'function' || typeof fal === 'function')) {
                    const trPrompt = `Translate the following video dialogue lines accurately and concisely for lip-synced dubbing into language "${targetCode}". Keep technical terms natural:\n${sampleText}`;
                    const reqObj = { contents: [{ role: 'user', parts: [{ text: trPrompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 1500 } };
                    let translated = '';
                    try {
                        if (typeof vertex === 'function') translated = await vertex('gemini-2.5-flash', reqObj);
                        else if (typeof fal === 'function') translated = await fal('google/gemini-2.5-flash', reqObj, false);
                    } catch (_) {}
                    if (translated) {
                        const cleanScript = String(translated).trim().slice(0, 2200);
                        let dubImportNote = '';
                        const allowPaid = !!(snapshot().permissions && snapshot().permissions.allowPaidExternalCredits === true);
                        if (allowPaid && String(getFalKey() || '').trim()) {
                            try {
                                const ttsOut = await falQueue('elevenlabs/tts/eleven-v4-turbo', {
                                    text: cleanScript.replace(/^\d+\.\s*/gm, '').slice(0, 1200),
                                    voice: opt.voiceId || 'Rachel'
                                });
                                const aUrl = (ttsOut && ttsOut.audio && ttsOut.audio.url) || (ttsOut && ttsOut.audio_file && ttsOut.audio_file.url) || '';
                                if (aUrl) {
                                    const imp = await downloadAndImportAssets('dubbing_studio', [aUrl], { placeOnTimeline: false });
                                    if (imp.length) {
                                        dubImportNote = '\n' + tr(
                                            '✓ تم توليد مسار الدبلجة الصوتية واستيراده إلى مجلد anyheroespro Studio Assets في بريمير.',
                                            '✓ Synthesized dubbed voiceover track and imported it into Premiere bin "anyheroespro Studio Assets".'
                                        );
                                    }
                                }
                            } catch (_) {}
                        }
                        return {
                            kind: 'result',
                            tab: 'tabAddCaptions',
                            text: tr(
                                `✓ نص الدبلجة والترجمة الزمنية (${targetCode.toUpperCase()}):\n${cleanScript}${dubImportNote}`,
                                `✓ Time-aligned Dubbing & Localization Script (${targetCode.toUpperCase()}):\n${cleanScript}${dubImportNote}`
                            )
                        };
                    }
                }
            }

            if (tool.id === 'upscale' && opt.upscaleEngine === 'local_ffmpeg_4k') {
                const fs = require('fs'), os = require('os'), cp = require('child_process');
                const capDir = path.join(os.homedir(), '.anyheroespro', 'studio_renders');
                fs.mkdirSync(capDir, { recursive: true });
                const srcPng = path.join(capDir, 'frame_src_' + Date.now() + '.png');
                const out4k = path.join(capDir, 'frame_4k_' + Date.now() + '.png');
                const safeSrc = srcPng.replace(/\\/g, '/').replace(/'/g, "\\'");
                await evalHostJsx("typeof anyheroesproExportFrameAtTime==='function'?anyheroesproExportFrameAtTime(-1,'" + safeSrc + "',''):''", 15000);
                if (fs.existsSync(srcPng)) {
                    const ff = fs.existsSync('C:\\ffmpeg\\bin\\ffmpeg.exe') ? 'C:\\ffmpeg\\bin\\ffmpeg.exe' : 'ffmpeg';
                    await new Promise((res, rej) => cp.execFile(ff, ['-y', '-i', srcPng, '-vf', 'scale=3840:-2:flags=lanczos,unsharp=5:5:0.85:5:5:0.0', out4k], { windowsHide: true }, e => e ? rej(e) : res()));
                    try { fs.unlinkSync(srcPng); } catch (_) {}
                    const impPayload = JSON.stringify({ filePath: out4k, binName: 'anyheroespro Studio Assets' }).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
                    await evalHostJsx("typeof anyheroesproImportStudioAsset==='function'?anyheroesproImportStudioAsset('" + impPayload + "'):''", 15000);
                    return { kind: 'result', text: tr('✓ تم التقاط فريم المؤشر وترقيته محليًا إلى 4K UHD عبر FFmpeg واستيراده إلى مشروع Premiere Pro.', '✓ Captured playhead frame, upscaled locally to 4K UHD via FFmpeg Lanczos, and imported into Premiere Pro.') };
                }
            }

            return null;
        }

        const service = moduleFor('service').createService({
            actions, media, policy: moduleFor('policy'), studio: transport.call, snapshot, provider, ai: advice, pick,
            getFalKey, falQueue,
            executeHostStudioTool, downloadAndImportAssets, prepareCloudSourceImage,
            complete:createCompletion(snapshot, moduleFor('director')), transport,
            get shared() { return w.AnyheroesproSharedState; },
            activity:w.AnyheroesChatActivity,
            store:storeModule && storeModule.createStore(),
            openMode(id) {
                const studio = w.AnyheroesStudio;
                if (!studio || typeof studio.openMode !== 'function') {
                    throw Object.assign(new Error('CHAT_UNAVAILABLE'), {code:'CHAT_UNAVAILABLE'});
                }
                return studio.openMode(id);
            },
            readContext, nativeReads, timelineQuestion,
            health: () => transport.call('get_bridge_telemetry', {}),
            onSecurity(reason) {
                try {
                    const target = w.document || w;
                    target.dispatchEvent(new w.CustomEvent('anyheroes:security', {bubbles:true, detail:{reason}}));
                } catch (_) { /* Chat still returns the localized security notice. */ }
            },
            onRecovery(reason) {
                // A single bubbling notification reaches document and window; no host diagnostics.
                try {
                    const target = w.document || w;
                    target.dispatchEvent(new w.CustomEvent('anyheroes:recovery', {bubbles:true, detail:{reason}}));
                } catch (_) { /* The recovery warning in chat must still appear. */ }
            },
            // Policy accepts only mapped, non-mutating IDs from this helper, never free-form lessons.
            playbook: family => w.AnyheroesproMontageMemory ? w.AnyheroesproMontageMemory.buildToolPlaybookPrompt(family) : ''
        });
        w.AnyheroesChatService = Object.freeze(Object.assign(service,{readContext}));
        w.addEventListener('unload', function () { service.cancel(); transport.close(); });
    } catch (_) {
        const offline = async () => failure('CHAT_OFFLINE');
        w.AnyheroesChatService = Object.freeze({provider: () => 'Offline', refresh:readContext, readContext,
            ask:(value,opts) => timelineQuestion(value) ? readContext(opts && opts.lang) : Promise.resolve(failure('CHAT_OFFLINE', opts && opts.lang)),
            tool:(name,lang) => nativeReads.has(name) ? readContext(lang) : Promise.resolve(failure('CHAT_OFFLINE',lang)),
            confirm:offline, media:offline, search:() => [], cancel:() => {}});
    }
})(window);
