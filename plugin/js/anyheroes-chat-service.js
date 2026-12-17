// anyheroes Chat Pro | MarGerges Plus. Local commands never enter the model path.
(function (w) {
    'use strict';
    // Capture the direct operations before general-purpose engine failover is loaded.
    // No automatic provider change and no agent CLI with inherited workspace access.
    const vertex = w._callGeminiRaw, fal = w._callFalOpenRouterRaw;
    function provider() {
        const engine = typeof w._getActiveAnyheroesproProcessingEngine === 'function' && w._getActiveAnyheroesproProcessingEngine();
        return engine === 'vertex' ? 'Vertex AI' : engine === 'fal' ? 'fal.ai' : 'Local';
    }
    async function advice(rules, message, options) {
        const selected = options && options.model || 'panel';
        const current = selected === 'panel' ? provider() : 'fal.ai';
        const previous = (options && options.history || []).map(turn => ({role:turn.role,parts:[{text:turn.text}]}));
        const keys = w.AnyheroesproKeystore && w.AnyheroesproKeystore.hasKeys();
        const request = {
            systemInstruction: {parts: [{text: rules}]},
            contents: previous.concat([{role: 'user', parts: [{text: message}]}]),
            generationConfig: {temperature: 0.15, maxOutputTokens: 2000, responseMimeType:'application/json'}
        };
        if (w.AnyheroesproCostGuard) w.AnyheroesproCostGuard.checkSpendCapOrThrow();
        if (current === 'Vertex AI' && keys && keys.vertex && typeof vertex === 'function') {
            const model = w._getSelectedAnyheroesproVertexModel();
            return vertex(model || 'gemini-2.5-pro', request);
        }
        if (current === 'fal.ai' && keys && keys.fal && typeof fal === 'function') {
            const id = selected === 'panel' ? w._getSelectedAnyheroesproFalModel() : selected;
            if (/^openai\//.test(id)) request.generationConfig.responseSchema = {type:'OBJECT'};
            return fal(id, request, true);
        }
        throw Object.assign(new Error('AI_OFF'), {code:'AI_OFF'});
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
                if (!current.permissions || current.permissions.fullEditingAccess !== true || current.currentLockOwner) {
                    throw Object.assign(new Error('EDIT_OFF'), {code:'EDIT_OFF'});
                }
            }
            return transport.call(name,args);
        }, now: Date.now});
        const service = moduleFor('service').createService({
            actions, media, policy: moduleFor('policy'), studio: transport.call, snapshot, provider, ai: advice, pick,
            readContext, nativeReads, timelineQuestion,
            health: () => transport.call('get_bridge_telemetry', {}),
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
