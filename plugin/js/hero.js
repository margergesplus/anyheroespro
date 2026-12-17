// anyheroes · A local animated emblem. Only listens to events; never initiates a tool call.
(function () {
    'use strict';
    const scenes = {
        tabSuperAnyheroespro: {pose:'cut', title:'Super anyheroes Pro', line:'ترتيب المشاهد وبناء القصة', en:'Build a first cut from your transcript.'},
        tabAnyheroesproMaster1: {pose:'focus', title:'Master 1', line:'إيقاع الكادر وحركة الكلمات', en:'Frame each shot and animate keywords.'},
        tabAnyheroesproMaster2: {pose:'arrange', title:'Master 2', line:'تنسيق المشاهد واللحظات المهمة', en:'Sequence highlights and shape the story.'},
        tabAI: {pose:'listen', title:'Super Intelligence', line:'تحليل الصوت وتفريغ الحوار', en:'Analyze audio and transcribe dialogue.'},
        tabAddCaptions: {pose:'caption', title:'Add Captions Pro', line:'حرّر النص واضبط الشكل والحركة', en:'Edit captions, styling and motion.'},
        tabAbout: {pose:'done', title:'anyheroespro', line:'من إنتاج MarGerges Plus', en:'Made by MarGerges Plus.'},
        ahpBridge: {pose:'link', title:'Bridge'}, ahpChat: {pose:'wave', title:'Chat Pro'}
    };
    function action(id) {
        if (!id) return '';
        if (/cancel|stop|restore|undo|close|dismiss|reset/i.test(id)) return 'pause';
        if (/ScanKeywords|Analyze|Progress|Inspect|Query|Search|Reference/i.test(id)) return 'scan';
        if (/audio|voice|silence|generateBtn|volume|sfx|sound/i.test(id)) return 'listen';
        if (/ExecuteCut|DialogueCut|trim|split|delete/i.test(id)) return 'cut';
        if (/preview.*play/i.test(id)) return 'play';
        if (/render|export|download|SaveSrt/i.test(id)) return 'export';
        if (/master2|sort|reorder|arrange|choreography/i.test(id)) return 'arrange';
        if (/master1|zoom|scale|position|rotate|safe-zone|frame/i.test(id)) return 'focus';
        if (/^br|sync|connection|Provider/i.test(id)) return 'link';
        if (/caption|transcript|font|preset|translate|emphasis|style|color|colour/i.test(id)) return 'caption';
        if (/^ahpChat/i.test(id)) return 'wave';
        return '';
    }
    const gestures = new Map([['review','scan'],['presets','arrange'],['type','caption'],['motion','focus'],['delivery','play']]);
    function route(key){return gestures.get(key)||'';}
    const sceneOrder=['motion','thinking','audio','loading','link','arrange','focus','caption','export','done'];
    const clips=new Map([['wave','thinking'],['loading','loading'],['thinking','thinking'],['scan','thinking'],['cut','motion'],['caption','caption'],['arrange','arrange'],['focus','focus'],['export','export'],['play','motion'],['listen','audio'],['link','link'],['done','done']]);
    const fallback=new Map([['caption','motion'],['arrange','motion'],['focus','thinking'],['export','loading']]);
    function clip(pose){return clips.get(pose)||'';}
    function phase(message){
        const text=String(message||'').slice(0,240);
        if(/cancel|error|failed|فشل|خطأ|تعذر|تعذّر|إلغاء|إيقاف/i.test(text))return 'pause';
        if(/thinking|advice|analy[sz]|تحليل|باجهّز رأي|تفكير|تخطيط/i.test(text))return 'thinking';
        if(/export|render|تصدير|رندر|بث الإطارات/i.test(text))return 'export';
        if(/zoom|framing|reframe|focus|زووم|حركة الكادر/i.test(text))return 'focus';
        if(/reorder|arrang|ترتيب المشاهد|تنسيق المشاهد/i.test(text))return 'arrange';
        if(/audio|voice|transcri|صوت|موسيقى|صمت|مكساج|تفريغ الحوار/i.test(text))return 'listen';
        if(/sync|connect|verif|ربط|اتصال|مزامنة|تحقق/i.test(text))return 'link';
        if(/captions?|كابشن|ترجمة/i.test(text))return 'caption';
        if(/تقطيع|القص|cut|trim/i.test(text))return 'cut';
        if(/read|load|work|progress|prepar|import|waiting|تجهيز|قراءة|تحميل|العمل|باقرأ|استيراد|بدء تشغيل|انتظار/i.test(text))return 'loading';
        return '';
    }
    function notice(reason) {
        switch (reason) {
        case 'tasks_cancelled': return 'pause';
        case 'task_progress': case 'analysis_recorded': return 'scan';
        case 'captions_set': case 'caption_updated': case 'chat_captions_set': return 'caption';
        case 'captions_realigned': case 'master_choreography_updated': return 'arrange';
        case 'edit_history_recorded': return 'cut';
        case 'studio_asset_recorded': return 'play';
        case 'sequence_switched': return 'link';
        default: return '';
        }
    }
    if (typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports={scenes,action,notice,route,phase,clip}; return; }
    const template = document.getElementById('ahHeroMaster');
    if (!template || !template.content || document.querySelector('[data-ah-rig]')) return;
    const rigs = new Map(), pref = 'anyheroes.motion.v1';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const byId=id=>document.getElementById(id);
    const SUPER='tabSuperAnyheroespro', AI='tabAI', CAPTIONS='tabAddCaptions', CHAT='ahpChat', BRIDGE='ahpBridge';
    const jobs=new Map(), cancelled=new Set(), toggles=[], settings=byId('ahpKeysModal');
    const progress=byId('ahpChatProgress'), studio=byId('ahpChatStudio');
    let off=false, current='', previousAt=0;
    let english=!!(document.documentElement&&/^en\b/i.test(document.documentElement.lang));
    const monitors=new Map();
    const choose=(ar,en)=>english?en:ar;
    try { off=localStorage.getItem(pref)==='off'; } catch (_) {}
    function node(tag,cls,content){const el=document.createElement(tag);el.className=cls;if(content)el.textContent=content;return el;}
    function motionToggle(){
        const toggle=node('button','ah-motion');toggle.type='button';toggles.push(toggle);
        toggle.addEventListener('click',()=>{
            off=!off;try{localStorage.setItem(pref,off?'off':'on');}catch(_){}
            displayMotion();
            if(!off&&rigs.has(current)&&!jobs.has(current))react(scenes[current].pose,true);
        });
        return toggle;
    }
    function monitor(part,pose,compact){
        const art=part.querySelector('.ah-art');
        part.dir='ltr';
        art.insertBefore(node('span','ah-orbit'),art.firstChild);
        const cue=node('span','ah-cue');
        for(let i=0;i<3;i++)cue.appendChild(node('i','ah-pip'));
        art.appendChild(cue);
        if(compact)return;
        const counter=node('span','ah-counter'), controls=node('div','ah-transport');
        const bar=node('span','ah-track'), played=node('span','ah-played'), time=node('span','ah-time','00:00.0');
        counter.dir=controls.dir='ltr';bar.setAttribute('aria-hidden','true');time.setAttribute('aria-hidden','true');
        controls.appendChild(motionToggle());bar.appendChild(played);controls.appendChild(bar);controls.appendChild(time);
        part.appendChild(counter);part.appendChild(controls);
        monitors.set(part,{counter,time,played});
        showScene(part,pose);
    }
    function showScene(part,pose){
        const screen=monitors.get(part), index=sceneOrder.indexOf(clip(pose));
        if(screen&&index>=0)screen.counter.textContent=String(index+1).padStart(2,'0')+' / 10';
        part.dataset.pose=pose;
    }
    function showTime(part,video){
        const screen=monitors.get(part);if(!screen)return;
        const t=video&&Number.isFinite(video.currentTime)?video.currentTime:0;
        const fraction=video&&Number.isFinite(video.duration)&&video.duration>0?Math.min(1,t/video.duration):0;
        screen.played.style.width=Math.round(fraction*100)+'%';
        screen.time.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t)%60).padStart(2,'0')+'.'+Math.floor(t*10)%10;
    }
    function addRig(id,host){
        const config=scenes[id];
        const figure=template.content.firstElementChild.cloneNode(true);
        figure.dataset.ahRig=id;
        // Every instance owns its SVG paint servers; hidden panes cannot affect active ones.
        figure.querySelectorAll('defs [id]').forEach(paint=>{
            const old=paint.id; paint.id=id+'-'+old;
            ['fill','stroke'].forEach(attr=>figure.querySelectorAll('['+attr+'="url(#'+old+')"]').forEach(el=>el.setAttribute(attr,'url(#'+paint.id+')')));
        });
        const art=node('div','ah-art');art.setAttribute('aria-hidden','true');art.appendChild(figure);
        const card=node('div','ah-hero');card.dir='ltr';card.dataset.scene=config.pose;
        let stage, reading, meter;
        if(id==='ahpChat'){
            card.classList.add('ah-chat-rig');
            const title=host.querySelector('#ahpChatTitle');
            if(!title)return;
            title.insertBefore(card,title.firstChild);
            if(studio){
                const artOnly=node('div','ah-hero ah-chat-feature');
                artOnly.dataset.scene='wave';artOnly.appendChild(art);
                studio.insertBefore(artOnly,studio.firstChild);
            }
        }else if(id==='ahpBridge'){
            const title=host.querySelector('#brTitle');if(!title)return;
            card.classList.add('ah-bridge-rig');card.appendChild(art);title.parentNode.parentNode.insertBefore(card,title.parentNode);
        }else{
            card.appendChild(art);
            const copy=node('div','ah-hero-copy');
            copy.appendChild(node('strong','ah-module',config.title));
            const line=node('span','ah-line',config.line);line.dir='rtl';line.lang='ar';copy.appendChild(line);
            stage=node('span','ah-stage');stage.dir='rtl';stage.lang='ar';stage.setAttribute('role','status');
            reading=node('span','ah-reading');reading.dir='ltr';
            meter=node('span','ah-meter');meter.setAttribute('aria-hidden','true');
            copy.appendChild(stage);copy.appendChild(meter);card.appendChild(copy);card.appendChild(reading);
            host.insertBefore(card,host.firstChild);
        }
        if(id==='ahpChat'){
            const compact=figure.cloneNode(true);
            compact.removeAttribute('data-ah-rig');
            compact.querySelectorAll('defs [id]').forEach(p=>{
                const prior=p.id;p.id+='-compact';
                ['fill','stroke'].forEach(attr=>compact.querySelectorAll('['+attr+'="url(#'+prior+')"]').forEach(el=>el.setAttribute(attr,'url(#'+p.id+')')));
            });
            const small=node('span','ah-art');small.appendChild(compact);card.appendChild(small);
        }
        const extra=id==='ahpChat'?host.querySelector('.ah-chat-feature'):null;
        const parts=extra?[card,extra]:[card];
        rigs.set(id,{host,card,parts,extra,stage,reading,meter});
        parts.forEach(part=>{
            monitor(part,config.pose,id===BRIDGE||(id===CHAT&&part===card));
            const portrait=part.querySelector('.ah-portrait');
            if(portrait){
                const reveal=()=>part.classList.toggle('ah-portrait-ready',portrait.naturalWidth>0);
                portrait.addEventListener('load',reveal);
                portrait.addEventListener('error',()=>part.classList.remove('ah-portrait-ready'));
                if(portrait.complete)reveal();
            }
            part.addEventListener('pointerenter',()=>{if(id===current)react(config.pose);});
            part.addEventListener('pointermove',e=>{
                if(off||reduced.matches||current!==id||jobs.has(id)||e.pointerType==='touch')return;
                const rect=part.getBoundingClientRect();if(!rect.width||!rect.height)return;
                part.style.setProperty('--ah-yaw',((e.clientX-rect.left)/rect.width*20-10).toFixed(1)+'deg');
                part.style.setProperty('--ah-pitch',(6-(e.clientY-rect.top)/rect.height*12).toFixed(1)+'deg');
            });
            part.addEventListener('pointerleave',()=>{part.style.removeProperty('--ah-yaw');part.style.removeProperty('--ah-pitch');});
        });
    }
    let currentMovie=null;
    function stopMovie(){
        const ticket=currentMovie;if(!ticket)return;
        currentMovie=null;ticket.part.classList.remove('ah-playing');
        showTime(ticket.part,null);
        const video=ticket.video;video.pause();video.removeAttribute('src');video.load();video.remove();
    }
    function playReaction(part,pose,loop){
        const name=clip(pose);
        if(!name){stopMovie();return;}
        if(currentMovie&&currentMovie.name===name&&currentMovie.part===part){currentMovie.video.loop=loop;return;}
        stopMovie();
        // The tilted portrait and the flat video share the same art bounds, not a 3D layer.
        const holder=part.querySelector('.ah-art');if(!holder)return;
        const find=key=>template.content.querySelector('[data-reaction="'+key+'"]');
        const source=find(name)||(fallback.has(name)&&find(fallback.get(name)));
        if(!source)return;
        const video=node('video','ah-performance');
        if(!video.canPlayType('video/webm; codecs="vp9"'))return;
        video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=loop;video.preload='auto';
        video.setAttribute('aria-hidden','true');video.disablePictureInPicture=true;
        const ticket=currentMovie={part,video,name};
        const release=()=>{if(currentMovie===ticket)stopMovie();};
        const available=()=>!document.hidden&&!reduced.matches&&!off&&part.getClientRects().length;
        const decoded=()=>video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0;
        video.addEventListener('error',release);video.addEventListener('ended',release);
        let started=false, revision=0;
        function start(){
            if(currentMovie!==ticket||started||!decoded())return;
            if(!available())return release();
            started=true;
            try{const promise=video.play();if(promise)promise.catch(release);}catch(_){release();}
        }
        video.addEventListener('timeupdate',()=>{if(currentMovie===ticket)showTime(part,video);});
        video.addEventListener('loadeddata',start);
        video.addEventListener('canplay',start);
        video.addEventListener('waiting',()=>{
            if(currentMovie!==ticket)return;
            revision++;
            part.classList.remove('ah-playing');
        });
        video.addEventListener('playing',()=>{
            if(currentMovie!==ticket||!started)return;
            const attempt=++revision;
            function reveal(){
                if(currentMovie!==ticket||attempt!==revision)return;
                if(!available())return release();
                if(decoded())part.classList.add('ah-playing');
            }
            // Older CEP only reports playing + readyState, not compositor callbacks.
            if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(reveal);
            else reveal();
        });
        holder.appendChild(video);video.src=source.getAttribute('src');
    }
    function displayMotion(){
        const paused=off||reduced.matches;
        if(paused)stopMovie();
        if(document.documentElement)document.documentElement.classList.toggle('ah-motion-off',paused);
        rigs.forEach(({parts})=>parts.forEach(part=>{part.classList.toggle('ah-still',paused);if(paused)part.removeAttribute('data-act');}));
        updateButtons();
        if(!paused&&jobs.has(current))react(jobs.get(current).pose,true,true);
    }
    function updateButtons(){
        const paused=off||reduced.matches;
        toggles.forEach(toggle=>{
            toggle.disabled=reduced.matches;
            const label=reduced.matches?choose('الحركة متوقفة حسب إعدادات الجهاز','Motion disabled by system settings'):
                off?choose('تشغيل حركة الشخصية','Resume character motion'):choose('إيقاف حركة الشخصية','Pause character motion');
            toggle.title=label;toggle.setAttribute('aria-label',label);toggle.setAttribute('aria-pressed',String(!paused));
            toggle.textContent=paused?'▶':'Ⅱ';
        });
    }
    function react(pose,force,loop=false){
        if(!pose||document.hidden||reduced.matches||off||!rigs.has(current)||(!loop&&jobs.has(current)))return;
        const now=Date.now();if(!force&&now-previousAt<420)return;previousAt=now;
        const parts=rigs.get(current).parts;
        const visible=parts.filter(part=>part.getClientRects().length);
        const target=visible[visible.length-1];
        if(!target){stopMovie();return;}
        // Never start a second, competing CSS gesture while a clip buffers or plays.
        parts.forEach(part=>part.removeAttribute('data-act'));
        showScene(target,pose);
        playReaction(target,pose,loop);
        if(!currentMovie){
            target.dataset.act=pose;target.classList.toggle('ah-alt');
        }
    }
    // Keep the job independent of the selected pane. Only the foreground rig owns a decoder.
    const labels={loading:'جارٍ تجهيز الوسائط',thinking:'جارٍ تحليل المشاهد',listen:'جارٍ معالجة الصوت',
        cut:'جارٍ تنفيذ المونتاج',focus:'جارٍ ضبط حركة الكادر',arrange:'جارٍ تنسيق المشاهد',
        caption:'جارٍ تنسيق الكابشن',export:'جارٍ تصدير الإطارات',link:'جارٍ المزامنة'};
    const translations=new Map([
        [labels.loading,'Preparing media'],[labels.thinking,'Analyzing scenes'],[labels.listen,'Processing audio'],
        [labels.cut,'Editing the timeline'],[labels.focus,'Adjusting framing'],[labels.arrange,'Arranging scenes'],
        [labels.caption,'Styling captions'],[labels.export,'Exporting frames'],[labels.link,'Synchronizing'],
        ['جارٍ تنقية الصوت','Cleaning audio'],['جارٍ تفريغ الحوار','Transcribing dialogue'],['جارٍ إعداد الكابشن','Preparing captions'],
        ['جارٍ مطابقة التوقيت','Aligning timings'],['جارٍ إدراج الكابشن','Inserting captions'],
        ['جارٍ إعداد محتوى النشر','Preparing publishing copy'],['جارٍ فحص الاتصال','Checking connection']
    ]);
    function setLabel(el,ar,en=translations.get(ar)){
        if(!el)return;
        el.lang=english?'en':'ar';el.dir=english?'ltr':'rtl';
        el.textContent=choose(ar,en||ar)||'';
    }
    function localize(){
        rigs.forEach((rig,id)=>{
            const config=scenes[id],job=jobs.get(id);
            setLabel(rig.card.querySelector('.ah-line'),config.line,config.en);
            setLabel(rig.stage,job&&job.label);
        });
        if(superHud){
            superHud.dir=english?'ltr':'rtl';
            const stats=superHud.querySelector('.sb-telemetry-grid'), log=byId('superAnyheroesproLiveConsole');
            if(stats)stats.setAttribute('aria-label',choose('إحصائيات المعالجة','Processing statistics'));
            if(log)log.setAttribute('aria-label',choose('سجلّ المعالجة','Processing log'));
            setLabel(superHud.querySelector('.ah-log-title'),'سجلّ المعالجة','Processing log');
        }
        updateButtons();
    }
    function percent(value){
        const n=String(value==null?'':value).trim();
        return /^\d{1,3}$/.test(n)&&Number(n)<=100?Number(n):null;
    }
    function setJob(id,pose,pct=null,label=labels[pose]){
        const rig=rigs.get(id), old=jobs.get(id);
        if(!pose)label='';
        if(!rig||(!old&&!pose)||(old&&old.pose===pose&&old.pct===pct&&old.label===label))return;
        if(pose)jobs.set(id,{pose,pct,label});else jobs.delete(id);
        if(!old||!pose){
            rig.card.classList.toggle('ah-working',!!pose);
            if(rig.extra&&progress&&studio){
                // Move our existing artwork, never the host's log, stop button or live text.
                rig.extra.classList.toggle('ah-working',!!pose);
                if(pose)progress.parentNode.insertBefore(rig.extra,progress);
                else studio.insertBefore(rig.extra,studio.firstChild);
            }
        }
        if(!old||!pose||pose!==old.pose)rig.parts.forEach(part=>showScene(part,pose||scenes[id].pose));
        if(rig.stage){
            if(!old||label!==old.label)setLabel(rig.stage,label);
            if(!old||pct!==old.pct){
                rig.reading.textContent=pct===null?'':pct+'%';
                rig.meter.classList.toggle('ah-measured',pct!==null);
                rig.meter.style.setProperty('--ah-fraction',String((pct||0)/100));
            }
        }
        if(current!==id)return;
        if(!pose){stopMovie();rig.parts.forEach(part=>part.removeAttribute('data-act'));}
        else if(!old||pose!==old.pose)react(pose,true,true);
    }
    function activate(){
        const modal=document.querySelector('#ahpChat[open]')||document.querySelector('#ahpBridge[open]');
        const tab=document.querySelector('.ahp-tab.active');
        const id=document.hidden||(settings&&!settings.hidden)?'':modal?modal.id:tab&&tab.dataset.tab;
        if(id===current)return;
        if(rigs.has(current))rigs.get(current).parts.forEach(p=>p.removeAttribute('data-act'));
        stopMovie();current=id;
        if(!rigs.has(id))return;
        if(id===SUPER)scrollToRun();
        if(jobs.has(id))react(jobs.get(id).pose,true,true);
        else react(scenes[id].pose,true);
    }
    const observer=new MutationObserver(activate);
    if(settings)observer.observe(settings,{attributes:true,attributeFilter:['hidden']});
    Object.keys(scenes).forEach(id=>{const pane=byId(id);if(!pane)return;addRig(id,pane);if(pane.tagName==='DIALOG')observer.observe(pane,{attributes:true,attributeFilter:['open']});});
    const nav=document.querySelector('.ahp-tabs');if(nav)observer.observe(nav,{attributes:true,attributeFilter:['class'],subtree:true});
    const textChanges={childList:true,subtree:true,characterData:true};
    const text=id=>{const el=byId(id);return window.AnyheroesSourceText?window.AnyheroesSourceText(el):(el?el.textContent:'');};
    function watch(listener,fields){
        const updates=new MutationObserver(listener);
        fields.forEach(([id,options])=>{const el=byId(id);if(el)updates.observe(el,options||textChanges);});
    }
    const attrs=name=>({attributes:true,attributeFilter:[name]});
    const chat=byId('ahpChatLog');
    function chatChanged(records=[]){
        if(!chat)return;
        const working=chat.getAttribute('aria-busy')==='true';
        if(working||(progress&&!progress.hidden)){
            const pose=phase(progress&&progress.textContent)||(working?'thinking':'loading');
            setJob(CHAT,pose==='pause'?'':pose);return;
        }
        setJob(CHAT,'');
        if(current!==CHAT)return;
        // CEP 9 predates Array.flatMap. Scan backwards without flattening the mutation batch.
        let row;
        for(let i=records.length-1;i>=0&&!row;i--){
            const nodes=records[i].addedNodes;
            for(let j=nodes.length-1;j>=0;j--){
                if(nodes[j].classList&&nodes[j].classList.contains('ahc-msg')){row=nodes[j];break;}
            }
        }
        if(row)react(row.classList.contains('ahc-error')?'pause':row.getAttribute('data-outcome')==='result'?'done':'wave',true);
    }
    watch(chatChanged,[['ahpChatLog',{childList:true,...attrs('aria-busy')}],['ahpChatProgress',{...textChanges,...attrs('hidden')}]]);

    const status=byId('brStatus'), check=byId('brCheck'), retry=byId('brRetry');
    function bridgeChanged(changes=[]){
        if(!status)return;
        const state=status.dataset.state, pending=state==='starting'||(state!=='error'&&(
            (check&&check.disabled&&(!retry||!retry.disabled))||/جارٍ تنفيذ أمر|Command in progress/i.test(text('brQueue'))));
        const wasBusy=jobs.has(BRIDGE);
        setJob(BRIDGE,pending?'link':'');
        if(current===BRIDGE&&!pending&&!wasBusy&&changes.some(c=>c.target===status&&c.oldValue!==status.dataset.state))react(state==='error'?'pause':'link');
    }
    watch(bridgeChanged,[['brStatus',{...attrs('data-state'),attributeOldValue:true}],['brCheck',attrs('disabled')],['brQueue']]);

    const generate=byId('generateBtn'), hud=byId('progressContainer'), exportButton=byId('button-add-captions-graphics-go');
    const disabled=id=>!!(byId(id)&&byId(id).disabled);
    function audioChanged(){
        // The native HUD remains on screen three seconds after generateBtn is released.
        const cleaning=disabled('runStandaloneCleanEnhanceVoiceAiBtn');
        if(!cleaning&&generate&&!generate.disabled)cancelled.delete(AI);
        const active=generate&&generate.disabled&&hud&&!hud.classList.contains('hidden')&&!window._anyheroesproAbortRequested&&!cancelled.has(AI);
        if(!active)return setJob(AI,cleaning&&!cancelled.has(AI)?'listen':'',null,'جارٍ تنقية الصوت');
        const msg=text('progressText');
        const label=/تفريغ|transcri/i.test(msg)?'جارٍ تفريغ الحوار':/كابشن|caption/i.test(msg)?'جارٍ إعداد الكابشن':labels.listen;
        setJob(AI,'listen',percent(text('hudPercentNumber')),label);
    }
    watch(audioChanged,[['generateBtn',attrs('disabled')],['runStandaloneCleanEnhanceVoiceAiBtn',attrs('disabled')],
        ['progressContainer',attrs('class')],['hudPercentNumber'],['progressText']]);
    function captionsChanged(){
        if(!exportButton||!exportButton.disabled){cancelled.delete(CAPTIONS);return setJob(CAPTIONS,'');}
        if(cancelled.has(CAPTIONS))return;
        const msg=exportButton.textContent, frame=/تصدير|بث الإطارات|export|render/i.test(msg);
        const metric=frame&&msg.match(/\|\s*(\d{1,3})\s*%/);
        const label=frame?labels.export:/مطابقة|align/i.test(msg)?'جارٍ مطابقة التوقيت':/تركيب|insert/i.test(msg)?'جارٍ إدراج الكابشن':labels.caption;
        setJob(CAPTIONS,frame?'export':'caption',metric?percent(metric[1]):null,label);
    }
    watch(captionsChanged,[['button-add-captions-graphics-go',{...textChanges,...attrs('disabled')}]]);

    const superHud=byId('superAnyheroespro3dProgressContainer'),cancelWrap=byId('superAnyheroesproCancelWrap');
    const superRig=rigs.get(SUPER), slot=superHud&&superHud.querySelector('.sb-3d-gyro-wrap');
    const track=superHud&&superHud.querySelector('.sb-3d-bar-track');
    if(slot&&superRig){
        // These four decorations have no IDs or handlers; keep all engine-owned controls intact.
        slot.querySelectorAll('.sb-gyro-ring,.sb-gyro-core').forEach(el=>el.remove());
        const title=byId('superAnyheroespro3dStageTitle'), log=byId('superAnyheroesproLiveConsole');
        if(title)title.setAttribute('role','status');
        const stats=superHud.querySelector('.sb-telemetry-grid');
        if(stats){
            stats.setAttribute('role','group');stats.setAttribute('aria-label','إحصائيات المعالجة');
            stats.querySelectorAll('.sb-pill-val').forEach(value=>value.dir='auto');
        }
        if(track){
            track.setAttribute('role','progressbar');
            track.setAttribute('aria-labelledby','superAnyheroespro3dStageTitle');
        }
        if(log){
            const details=node('details','ah-run-log');
            details.appendChild(node('summary','ah-log-title','سجلّ المعالجة'));
            log.parentNode.insertBefore(details,log);
            details.appendChild(log);log.setAttribute('tabindex','0');
            log.setAttribute('role','region');log.setAttribute('aria-label','سجلّ المعالجة');
            details.addEventListener('toggle',()=>{if(details.open)log.scrollTop=log.scrollHeight;});
        }
    }
    function placeSuperArt(shown,standalone,pct){
        if(!slot||!superRig)return;
        const {card,host}=superRig;
        // Keep a completed run available after standalone work without showing stale progress during it.
        superHud.hidden=shown&&standalone;
        if(shown&&!standalone){
            if(card.parentNode!==slot)slot.appendChild(card);
            superHud.querySelectorAll('.sb-stage-node').forEach(stage=>{
                if(stage.classList.contains('active'))stage.setAttribute('aria-current','step');
                else stage.removeAttribute('aria-current');
            });
            if(track){
                if(pct===null)track.removeAttribute('aria-valuenow');
                else track.setAttribute('aria-valuenow',String(pct));
            }
        }else if(card.parentNode===slot)host.insertBefore(card,host.firstChild);
    }
    let master='',runActive=false,scrollPending=false;
    function scrollToRun(){
        if(!scrollPending||current!==SUPER||document.hidden||!superHud||!superHud.scrollIntoView)return;
        function revealRun(){
            if(!scrollPending||current!==SUPER||document.hidden||superHud.hidden||!superHud.getClientRects().length)return;
            scrollPending=false;
            superHud.scrollIntoView({behavior:'auto',block:'start',inline:'nearest'});
        }
        if(window.requestAnimationFrame)window.requestAnimationFrame(revealRun);else revealRun();
    }
    function superChanged(changes=[]){
        // A new run explicitly shows the cancel control again. Ignore late writes after Stop.
        if(changes.some(c=>c.target===cancelWrap)&&cancelWrap.style.display==='block')cancelled.delete(SUPER);
        const shown=!!superHud&&superHud.style.display==='block';
        const active=shown&&cancelWrap&&cancelWrap.style.display==='block';
        const msg=text('superAnyheroespro3dStageTitle'), pose=phase(msg), pct=percent(text('superAnyheroespro3dPercent'));
        // Analyze-only completes at step five with the native HUD still expanded.
        const running=!!active&&!cancelled.has(SUPER)&&!window._anyheroesproAbortRequested&&!/تم إتمام الخطوة 5|step 5 (?:completed|complete)/i.test(msg);
        if(!running||!runActive)scrollPending=running;
        runActive=running;
        if(running&&pose!=='pause'){
            placeSuperArt(shown,false,pct);
            scrollToRun();
            // Only the native bar and number display progress when artwork is docked.
            return setJob(SUPER,pose||'cut',slot?null:pct);
        }
        // Standalone controls own their disabled state for exactly the duration of their request.
        const clean=disabled('runStandaloneCleanEnhanceVoiceSbBtn'), marketing=disabled('superAnyheroesproGenerateMarketingBtn');
        const testing=disabled('superAnyheroesproTestProviderBtn');
        if(!active&&!clean&&!marketing&&!testing)cancelled.delete(SUPER);
        // A recoverable warning can look like a failure to phase(); never hide a live Stop button.
        placeSuperArt(shown,!active&&!cancelled.has(SUPER)&&(clean||marketing||testing),pct);
        if(!cancelled.has(SUPER)){
            if(clean)return setJob(SUPER,'listen',null,'جارٍ تنقية الصوت');
            if(marketing)return setJob(SUPER,'thinking',null,'جارٍ إعداد محتوى النشر');
            if(testing)return setJob(SUPER,'link',null,'جارٍ فحص الاتصال');
        }
        setJob(SUPER,'');
    }
    watch(superChanged,[['superAnyheroespro3dProgressContainer',attrs('style')],['superAnyheroesproCancelWrap',attrs('style')],
        ['superAnyheroespro3dPercent'],['superAnyheroespro3dStageTitle'],['runStandaloneCleanEnhanceVoiceSbBtn',attrs('disabled')],
        ['superAnyheroesproGenerateMarketingBtn',attrs('disabled')],['superAnyheroesproTestProviderBtn',attrs('disabled')]]);
    const footer=byId('status');
    function footerChanged(){
        const msg=window.AnyheroesSourceText?window.AnyheroesSourceText(footer):footer.textContent, failed=footer.classList.contains('error'), success=footer.classList.contains('success');
        const pose=failed?'pause':success?'done':phase(msg);
        if(failed||success||pose==='pause'){
            if(master){setJob(master,'');master='';}
            if(failed&&jobs.has(SUPER))setJob(SUPER,'');
        }else if(/جاري|جارٍ|processing|applying/i.test(msg)){
            // Master actions publish only the shared footer, not a numeric progress value.
            const explicit=msg.match(/anyheroespro Master ([12])\b/i);
            const id=explicit?'tabAnyheroesproMaster'+explicit[1]:current;
            if(/^tabAnyheroesproMaster[12]$/.test(id)&&(explicit||/قراءة الحوار بالكامل|دمج ومعالجة الصوتيات|تطبيق ستايل/.test(msg))){
                if(master&&master!==id)setJob(master,'');
                master=id;
                const detail=/دمج ومعالجة الصوتيات/.test(msg)?'listen':/تطبيق ستايل/.test(msg)?'caption':scenes[id].pose;
                setJob(id,detail);
            }
        }
        if(current!==CHAT&&current!==BRIDGE&&pose)react(pose,pose==='pause'||pose==='done');
    }
    watch(footerChanged,[['status',{...textChanges,...attrs('class')}]]);
    function follow(e){
        if(!rigs.has(current)||!rigs.get(current).host.contains(e.target))return;
        const hit=e.target.closest('button,input,select,[role="button"]');if(!hit||hit.classList.contains('ah-motion'))return;
        const gesture=route(hit.getAttribute('data-cs-route'));
        react(gesture||action(hit.id)||scenes[current].pose,Boolean(gesture));
    }
    document.addEventListener('click',follow,true);document.addEventListener('change',follow,true);
    window.addEventListener('anyheroespro:shared-state-updated',e=>{
        if(!e.detail)return;
        const {reason,detail}=e.detail;
        if(reason==='tasks_cancelled'){
            master='';
            [SUPER,AI,CAPTIONS,'tabAnyheroesproMaster1','tabAnyheroesproMaster2'].forEach(id=>{
                if(jobs.has(id)&&(id===SUPER||id===AI||id===CAPTIONS))cancelled.add(id);
                setJob(id,'');
            });
        }
        if(current===CHAT||current===BRIDGE)return;
        // Shared handles do not emit a finish event. Never turn their notifications into persistent loops.
        if(reason==='task_progress'&&(window._anyheroesproAbortRequested||cancelled.has(current)))return;
        react(phase(detail&&detail.statusText)||notice(reason));
    });
    function suspend(){stopMovie();current='';rigs.forEach(r=>r.parts.forEach(p=>p.removeAttribute('data-act')));}
    window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',activate);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else activate();});
    if(reduced.addEventListener)reduced.addEventListener('change',displayMotion);else if(reduced.addListener)reduced.addListener(displayMotion);
    document.addEventListener('anyheroes:language',event=>{
        const lang=event.detail&&event.detail.lang;
        if(lang!=='ar'&&lang!=='en')return;
        english=lang==='en';localize();
    });
    localize();displayMotion();audioChanged();captionsChanged();superChanged();chatChanged();bridgeChanged();activate();
})();
