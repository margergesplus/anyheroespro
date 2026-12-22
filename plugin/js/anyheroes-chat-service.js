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
        const service = moduleFor('service').createService({
            actions, media, policy: moduleFor('policy'), studio: transport.call, snapshot, provider, ai: advice, pick,
            getFalKey, falQueue,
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
