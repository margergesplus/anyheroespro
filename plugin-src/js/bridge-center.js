/* anyheroespro Bridge. Host transport lives outside the page's global scope. */
(function () {
    'use strict';
    var by = function (id) { return document.getElementById(id); };
    var modal = by('ahpBridge'), trigger = by('ahpBridgeBtn');
    if (!modal || !trigger) return;
    var labels = {
        home:['الاتصال','Connect'], tools:['الأدوات','Tools'], map:['خريطة المونتاج','Montage Map'], events:['السجل','Log'],
        check:['فحص','Check'], retry:['إعادة الاتصال','Reconnect'], start:['تشغيل','Start'], stop:['إيقاف','Stop'],
        project:['المشروع','Project'], sequence:['السيكوانس','Sequence'], processed:['أوامر تمت معالجتها','Processed'], queued:['في الانتظار','Queued'],
        folder:['مجلد الاتصال المحلي','Local bridge directory'],local:['استخدم نفس المجلد الخاص بمحرك anyheroes فقط. تشغيل الجسر يسمح بتنفيذ أوامره داخل Premiere.','Use only the anyheroes engine private folder. Starting allows its commands to run in Premiere.'],
        auto:['التشغيل عند فتح الإضافة','Start when the panel opens'],presets:['تجهيز إعدادات المونتاج','Prepare edit settings'],
        presetNote:['راجع الإعدادات ثم انسخها إلى Antigravity. لن يتم تعديل التايم لاين هنا.','Review and copy the settings to Antigravity. This does not edit the timeline.'],
        search:['ابحث بالأداة أو القاعدة أو نتيجة الفحص','Search tools, rules or test outcomes'],all:['كل الأقسام','All groups'],allStages:['كل مراحل المونتاج (8)','All montage stages (8)'],support:['كل الحالات','All statuses'],
        history:['سجل الاختبارات السابق','Prior test history'],unknown:['السجل غير متوفر','History unavailable'],
        matches:['النتائج','Matches'],receipt:['إيصال الفحص','Check receipt'],current:['الحالة','Status'],
        prev:['السابق','Previous'],next:['التالي','Next'],activity:['نشاط الجلسة','Session activity'],clear:['مسح السجل','Clear log'],
        assistant:['راجع الطلب وانسخه إلى Antigravity','Review and copy to Antigravity'],copy:['نسخ الطلب','Copy request'],copied:['تم النسخ','Copied'],manual:['انسخ يدويًا','Copy manually'],dismiss:['إغلاق','Close'],
        stopped:['الجسر متوقف','Bridge stopped'],running:['الجسر يعمل','Bridge running'],starting:['جارٍ الاتصال…','Connecting…'],error:['الاتصال يحتاج مراجعة','Connection needs attention'],external:['الجسر يعمل','Bridge running'],
        host:['لم يرد Premiere. أغلق أي حوار مفتوح وأعد الفحص.','No response from Premiere. Close open dialogs and check again.'],
        directory:['تعذّر التحقق من المجلد. راجع المسار وصلاحيات المجلد الخاص.','Cannot validate the private folder. Check its path and permissions.'],
        blocked:['بدء التشغيل معلّق. راجع حالة الإيقاف والأوامر السابقة.','Start blocked. Review the saved Stop and pending commands.'],
        idle:['شغّل الجسر لاستقبال أوامر Antigravity أثناء فتح الإضافة.','Start to accept Antigravity requests while this panel is loaded.'],
        live:['للتأكد من اتصال المساعد اطلب منه تشغيل verify_premiere_connection.','Ask your assistant to run verify_premiere_connection to confirm the full link.'],
        other:['محركات anyheroes شغالة في الخلفية على المجلد ده. اطلب verify_premiere_connection للتأكد.','anyheroes engines are serving this folder in the background. Ask for verify_premiere_connection to confirm.'],
        unavailable:['الموصل غير متاح. افتح الإضافة في Premiere وتأكد من تثبيت ملفات Bridge.','Connector unavailable. Open in Premiere and verify Bridge files are installed.'],
        empty:['لا توجد نتائج مطابقة','No matches'],none:['لا يوجد نشاط بعد','No activity yet'],prepare:['تجهيز طلب للمساعد','Prepare assistant request'],
        note:['تشمل الاختبارات السابقة المسح والمحاكاة والمعاينة. القراءة لا تثبت التعديل.','Prior tests include sweeps, simulations and previews. Reads do not verify edits.'],
        tested:['تم اختبارها في جلسة سابقة. أعد التحقق بعد تحديث Premiere.','Tested in a previous session. Re-verify after Premiere updates.'],
        noRecord:['لا توجد محاولة في السجلين السابقين.','No attempt logged in the two prior records.'],
        CHAT_SECURITY_BLOCKED:['تعذّر فحص اتصال Premiere. قد يكون برنامج الحماية قد منع الفحص. إذا ظهر إشعار Kaspersky، اختر «Request access» واطلب من مسؤول تقنية المعلومات مراجعة صلاحية anyheroespro. تظل التعديلات معطلة حتى ينجح الفحص.','The Premiere connection check failed. Security software may have blocked it. If Kaspersky shows a notice, use “Request access” and ask your IT administrator to review access for anyheroespro. Edits stay disabled until the check succeeds.'],
        recovery:['في Premiere عملية غير مكتملة تحتاج إلى مراجعة قبل متابعة التعديل. راجع السيكوانس النشطة وقارنها بآخر حالة معروفة قبل إعادة أي أمر.','Premiere has an unfinished operation to review before edits can continue. Check the active sequence against its last known state before retrying any command.'],
        checked:['تم فحص Premiere','Premiere checked'],failed:['تعذّر تنفيذ أمر','Command failed'],reply:['تم استلام نتيجة','Result received'],request:['استقبال أمر','Command received'],
        busy:['جارٍ تنفيذ أمر','Command in progress'],preset:['تم تجهيز إعدادات محلية','Local settings prepared'], missing:['افتح مشروعًا وسيكوانس ثم أعد الفحص.','Open a project and a sequence, then check again.'],
        engines:['محركات anyheroes','anyheroes engines'],
        engineNote:['يعملان بدون نوافذ منفصلة. هذه قراءة فقط ولا تلمس التايم لاين.','They run without separate windows. Read-only; the timeline is not touched.'],
        eLive:['نبض الجسر','Heartbeat'],eStopped:['متوقف','Stopped'],eStale:['لا يستجيب','Not responding'],eMissing:['غير موجود','Not found'],eInvalid:['يحتاج مراجعة','Needs attention'],
        mapTitle:['خريطة المونتاج التنفيذية (8 مراحل · 464 أداة)','Operational Montage Map (8 stages · 464 tools)'],
        mapIntro:['تربط كل أداة بطبقتها على التايم لاين وبالقواعد الذهبية للمونتاج والكابشن الذكي وبوابات الأمان قبل وبعد التنفيذ.','Links every tool to its timeline track, governing editing & caption rules, and pre/post verification gates.'],
        tracksTitle:['معمارية التراكات المعتمدة على التايم لاين','Standard Timeline Track Architecture'],
        viewStage:['عرض أدوات المرحلة','View stage tools'],
        ruleLabel:['القاعدة الحاكمة: ','Governing rule: '],
        preLabel:['قبل التنفيذ: ','Pre-check: '],
        postLabel:['بعد التنفيذ: ','Post-check: ']
    };
    var lang = 0, bridge, catalog, view, montageMap, engines, engineConfig = {}, page = 0, pageSize = 15, active = 'home', timer, lastLog, lastEngines, probing = false;
    var text = function (key) {return (labels[key] || [key,key])[lang];};
    var initialLang=document.documentElement&&document.documentElement.lang;
    if(!initialLang)try{initialLang=localStorage.getItem('anyheroes.lang')||localStorage.getItem('ahp.bridge.lang');}catch(_){}
    lang=initialLang==='en'?1:0;
    try {
        var cs = new CSInterface(), path = require('path');
        var base = path.join(cs.getSystemPath('extension'),'bridge');
        var core = require(path.join(base,'catalog.json'));
        view = require(path.join(base,'view.cjs'));
        var verified = {};try{verified=require(path.join(base,'verified.json'));}catch(_){}
        try{montageMap=require(path.join(base,'montage-map.json'));}catch(_){montageMap=null;}
        catalog = {tools:view.decorate(core.tools.concat(view.extraTools()),verified,montageMap)};
        bridge = require(path.join(base,'connector.cjs')).attach(window,cs);
    } catch (_) { bridge = null; }
    try {
        engines = require(path.join(base,'engines.cjs'));
        engineConfig = require(path.join(base,'connector.cjs')).localConfig();
    } catch (_) { engines = null; }
    var engineNames = {v133:'anyheroes Core', v130:'anyheroes Studio'};
    var engineText = {live:'eLive',stopped:'eStopped',stale:'eStale',missing:'eMissing',invalid:'eInvalid'};
    function engineList(){try{return engines?engines.list(engineConfig):[];}catch(_){return [];}}
    function renderEngines(list){
        var key=lang+JSON.stringify(list.map(function(e){return e.kind+e.state;}));
        if(key===lastEngines)return;lastEngines=key;
        var holder=by('brEngineList');holder.textContent='';
        by('brEngines').hidden=!list.length;
        list.forEach(function(e){
            var row=add(holder,'li');row.dataset.state=e.state;
            add(row,'bdi',engineNames[e.kind]).dir='ltr';
            add(row,'span',text(engineText[e.state]||'eInvalid'));
        });
    }
    function put(id,value) {var el=by(id); if (el.textContent!==String(value)) el.textContent=value;}
    function add(parent,tag,value) {var node=document.createElement(tag); if(value!==undefined)node.textContent=value; parent.appendChild(node);return node;}
    function option(select,key,title){var item=add(select,'option',title);item.value=key;}
    function historyText(key){return (view.historyLabels[key]||labels.unknown)[lang];}
    function statusText(key){return (view.statusLabels[key]||view.statusLabels.guarded)[lang];}
    function coverage(list){
        var counts={listed:0,unlisted:0,verified:0,local:0,retest:0};
        list.forEach(function(t){
            var member=view.membership(t.run),outcome=t.run&&t.run.history;
            if(member)counts[member]++;
            if(outcome)counts[outcome]=(counts[outcome]||0)+1;
            if(t.status==='retest')counts.retest++;
            if(t.proof&&t.status==='verified')counts.verified++;
            if(t.proof&&t.status==='local')counts.local++;
        });
        return counts;
    }
    function metrics(list){
        var c=coverage(list);
        return historyText('listed')+': '+c.listed+' · '+historyText('unlisted')+': '+c.unlisted+'\n'+
            statusText('verified')+': '+c.verified+' · '+statusText('local')+': '+c.local+' · '+statusText('retest')+': '+c.retest;
    }
    function translate() {
        modal.lang=lang?'en':'ar';modal.dir=lang?'ltr':'rtl';put('brLang',lang?'عربي':'EN');
        by('brClose').setAttribute('aria-label',text('dismiss'));
        modal.querySelectorAll('[data-br]').forEach(function(n){n.textContent=text(n.dataset.br);});
        var group=by('brGroup'),status=by('brSupport');
        var stageEl=by('brStage'),g=group.value,s=status.value,st=stageEl?stageEl.value:'';
        group.textContent='';status.textContent='';group.setAttribute('aria-label',text('all'));status.setAttribute('aria-label',text('support'));
        option(group,'',text('all'));option(status,'',text('support'));
        if(stageEl){stageEl.textContent='';stageEl.setAttribute('aria-label',text('allStages'));option(stageEl,'',text('allStages'));if(montageMap&&montageMap.stages)montageMap.stages.forEach(function(m){option(stageEl,m.id,lang?m.en:m.ar);});stageEl.value=st;}
        if (view) Object.keys(view.groups).forEach(function(k){option(group,k,view.groups[k][lang]);});
        var history=by('brHistory'),h=history.value;
        history.textContent='';history.setAttribute('aria-label',text('history'));option(history,'',text('history'));
        if(view&&catalog){
            Object.keys(view.statusLabels).forEach(function(k){option(status,k,statusText(k));});
            var counts=coverage(catalog.tools);
            Object.keys(view.historyLabels).forEach(function(k){option(history,k,historyText(k)+' ('+(counts[k]||0)+')');});
        }
        history.value=h;
        by('brInfo').setAttribute('role','status');by('brInfo').setAttribute('aria-atomic','true');
        group.value=g;status.value=s;lastLog=null;lastEngines=null;
        if(active==='tools')results();
        if(active==='map')renderMap();
        render();
    }
    var chatSecurityBlocked=false;
    function renderSecurity(localFault){
        var banner=by('brSecurity');
        if(!banner)return;
        banner.hidden=!chatSecurityBlocked&&localFault!=='CHAT_SECURITY_BLOCKED';
        put('brSecurity',banner.hidden?'':text('CHAT_SECURITY_BLOCKED'));
    }
    function onSecurity(e){
        if(chatSecurityBlocked||e.detail?.reason!=='CHAT_SECURITY_BLOCKED')return;
        chatSecurityBlocked=true;
        renderSecurity();
    }
    document.addEventListener('anyheroes:security',onSecurity);
    window.addEventListener('anyheroes:security',onSecurity);
    var pendingRecovery=false;
    function renderRecovery(){
        var banner=by('brRecovery');
        if(!banner)return;
        banner.hidden=!pendingRecovery;
        put('brRecovery',pendingRecovery?text('recovery'):'');
    }
    // This advisory reflects the latest transport refusal, never a recovery acknowledgement.
    function onRecovery(e){
        var detail=e.detail||{};
        var pending=detail.recoveryRequired===true||['HOST_RECOVERY_REQUIRED','CHAT_RECOVERY','recoveryRequired'].includes(detail.reason);
        if(pending===pendingRecovery||(!pending&&detail.recoveryRequired!==false))return;
        pendingRecovery=pending;
        renderRecovery();
    }
    document.addEventListener('anyheroes:recovery',onRecovery);
    window.addEventListener('anyheroes:recovery',onRecovery);
    function render() {
        var s=bridge?bridge.refresh():{state:'error',fault:'unavailable',events:[]};
        var engs=engineList(),live=engs.filter(function(e){return e.state==='live';}).length;
        trigger.dataset.state=live&&s.state!=='error'?'running':s.state;trigger.dataset.engines=live?'live':'';
        trigger.title='anyheroes · '+text(live?'running':s.state)+(engs.length?' · '+live+'/'+engs.length:'');
        if(!modal.open)return;
        renderSecurity(s.fault);
        renderRecovery();
        renderEngines(engs);
        var shown=live&&s.state!=='error'&&!s.owned?'running':s.state;
        by('brStatus').dataset.state=shown;put('brStatus',text(shown));put('brVersion','anyheroes Pro Max');
        by('brDetail').hidden=s.fault==='CHAT_SECURITY_BLOCKED';
        put('brDetail',text(s.fault || (s.state==='external'||(shown==='running'&&!s.owned)?'other':s.owned?(!s.sequence?'missing':'live'):s.state==='starting'?'starting':'idle')));
        put('brProject',s.project||'—');put('brSequence',s.sequence||'—');put('brCount',s.count||0);put('brQueue',s.busy?text('busy'):s.queued||0);
        put('brToggle',text(s.owned||s.state==='starting'?'stop':'start'));
        by('brToggle').disabled=!bridge;by('brCheck').disabled=!bridge||probing||s.state==='starting';
        by('brRetry').disabled=!bridge||s.state==='starting'||!!s.busy;
        by('brDir').disabled=!bridge||!!s.owned||s.state==='starting';by('brAuto').disabled=!s.canSetAuto;by('brAuto').checked=!!s.auto;
        by('brM1').disabled=by('brM2').disabled=!view;
        if(active==='events' && lastLog!==s.events[0]){
            lastLog=s.events[0];var list=by('brLog');list.textContent='';
            if(!s.events.length)add(list,'li',text('none'));
            s.events.forEach(function(e){var item=add(list,'li');add(item,'time',new Date(e.time).toLocaleTimeString()).dir='ltr';add(item,'span',text(e.code));});
        }
    }
    function prepare(value) {
        by('brHandoff').hidden=false; by('brText').value=value;put('brCopy',text('copy'));
        by('brText').focus();by('brText').select();by('brHandoff').scrollIntoView({block:'nearest'});
    }
    function renderMap(){
        var tracksEl=by('brTrackList');
        var cardsEl=by('brStageCards');
        if(!tracksEl||!cardsEl)return;
        tracksEl.textContent='';cardsEl.textContent='';
        if(!montageMap)return;
        var tr=montageMap.timelineTracks||{};
        Object.keys(tr).forEach(function(k){
            var dt=add(tracksEl,'dt',k);dt.dir='ltr';
            add(tracksEl,'dd',tr[k]);
        });
        var allTools=catalog?catalog.tools:[];
        (montageMap.stages||[]).forEach(function(s){
            var card=add(cardsEl,'div');card.className='br-card br-stage-card';
            var head=add(card,'div');head.className='br-line';
            add(head,'strong',lang?s.en:s.ar);
            var list=allTools.filter(function(t){return t.stage===s.id;});
            add(head,'small',metrics(list));
            var trLine=add(card,'p',s.defaultTrack);trLine.className='br-track-pill';trLine.dir='ltr';
            add(card,'p',lang?s.goalEn:s.goalAr);
            var rDict=montageMap.rules||{};
            var rNames=(s.coreRules||[]).map(function(rid){return rDict[rid]?(lang?rDict[rid].en:rDict[rid].ar):rid;}).join(' · ');
            if(rNames)add(card,'p',text('ruleLabel')+rNames);
            var btn=add(card,'button',text('viewStage')+' ('+list.length+')');
            btn.onclick=function(){if(by('brStage'))by('brStage').value=s.id;by('brGroup').value='';by('brSupport').value='';by('brHistory').value='';by('brQuery').value='';page=0;show('tools');by('brQuery').focus();};
        });
    }
    function results(){
        var holder=by('brResults');holder.textContent='';by('brHandoff').hidden=true;
        var stVal=by('brStage')?by('brStage').value:'';
        var rows=catalog?view.search(catalog.tools,by('brQuery').value,by('brGroup').value,by('brSupport').value,stVal,by('brHistory').value):[];
        var pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages-1);
        put('brInfo',catalog?text('matches')+': '+rows.length+' / '+catalog.tools.length+'\n'+metrics(rows)+'\n'+text('note'):text('unavailable'));
        if(!rows.length)add(holder,'p',text('empty'));
        rows.slice(page*pageSize,(page+1)*pageSize).forEach(function(t){
            var box=add(holder,'details'),summary=add(box,'summary');
            add(summary,'bdi',t.name).dir='ltr';
            var badges=add(summary,'span'),outcome=t.run&&t.run.history,prior=historyText(outcome);
            badges.className='br-badges';
            if(t.status!=='ready'){
                var date=t.proof&&t.status==='verified'?' · '+t.proof.checkedOn:'';
                add(badges,'span',statusText(t.status)+date).dataset.level=t.status;
            }
            var historic=outcome==='historic'||outcome==='sweep',missing=outcome==='no-record';
            var badge=add(badges,'span',prior);
            badge.dataset.level=historic?'tested':missing?'missing':t.status==='ready'||t.proof?'history':'prior';
            if(historic||missing)badge.title=text(historic?'tested':'noRecord');
            var detail=add(box,'div'),evidence=add(detail,'div');evidence.className='br-evidence';
            var member=view.membership(t.run);
            add(evidence,'p',text('history')+': '+prior+(member?' · '+historyText(member):''));
            if(badge.title)add(evidence,'p',badge.title);
            if(t.status!=='ready')add(evidence,'p',text('current')+': '+statusText(t.status));
            if(t.proof){
                var receipt=add(evidence,'p',text('receipt')+': ');
                add(receipt,'bdi',t.proof.checkedOn+' · '+t.proof.host+' · '+t.proof.receiptHash.slice(0,12)).dir='ltr';
                add(evidence,'p',t.proof.observed).dir='ltr';
            }
            add(detail,'strong',(!lang && (t.ar||view.labels[t.name]))||view.groups[t.group][lang]);
            if(t.stageLabelAr||t.track){
                var meta=add(detail,'p',[(lang?t.stageLabelEn:t.stageLabelAr),t.track].filter(Boolean).join(' · '));
                meta.className='br-role-meta';
            }
            if(!lang&&t.roleAr)add(detail,'p',t.roleAr);
            add(detail,'p',t.description).dir='ltr';
            if(t.run){
                add(detail,'p',view.contractText(t.run)).dir='ltr';
                if(t.run.reason)add(detail,'p',t.run.reason).dir='ltr';
                add(detail,'p',t.run.before+' '+t.run.check).dir='ltr';
            }
            var rulesArr=lang?(t.ruleTitlesEn||[]):(t.ruleTitlesAr||[]);
            if(rulesArr.length)add(detail,'p',text('ruleLabel')+rulesArr.join(' · '));
            if(!lang&&t.preGate)add(detail,'p',text('preLabel')+t.preGate);
            if(!lang&&t.postGate)add(detail,'p',text('postLabel')+t.postGate);
            add(detail,'p',[t.engine==='studio'?'anyheroes Studio':'anyheroes Core',t.authority].filter(Boolean).join(' · ')).dir='ltr';
            if(window.AnyheroesChatPro)add(detail,'button',lang?'Open in Chat Pro':'افتح في Chat Pro').onclick=function(){
                modal.close(); window.AnyheroesChatPro.open(t.name);
            };
            var request=view.handoff(t,montageMap);if(request)add(detail,'button',text('prepare')).onclick=function(){prepare(request);};
        });
        put('brIndex',(page+1)+' / '+pages);by('brPrev').disabled=page===0;by('brNext').disabled=page+1>=pages;
    }
    function show(tab) {
        active=tab;by('brHandoff').hidden=true;
        modal.querySelectorAll('[data-page]').forEach(function(b){var selected=b.dataset.page===tab;b.setAttribute('aria-pressed',String(selected));by('br-'+b.dataset.page).hidden=!selected;});
        modal.querySelector('.br-body').scrollTop=0;if(tab==='tools')results();if(tab==='map')renderMap();render();
    }
    async function check(){
        if(!bridge||probing)return;probing=true;render();
        try{await bridge.diagnose();}finally{probing=false;render();}
    }
    function open(){
        if(modal.open)return;
        by('brDir').value=bridge?bridge.snapshot().dir:'';
        modal.showModal();translate();show('home');by('brClose').focus();
        timer=setInterval(render,1000);
        if(bridge && bridge.snapshot().owned)check();
    }
    modal.addEventListener('close',function(){clearInterval(timer);by('brText').value='';trigger.focus();});
    by('brClose').onclick=function(){modal.close();};trigger.onclick=open;
    function setLanguage(code){
        if(code!=='ar'&&code!=='en')return;
        var next=code==='en'?1:0;
        if(next===lang)return;
        lang=next;
        translate();
    }
    document.addEventListener('anyheroes:language',function(e){setLanguage(e.detail&&e.detail.lang);});
    by('brLang').onclick=function(){
        var code=lang?'ar':'en';
        setLanguage(code);
        document.dispatchEvent(new CustomEvent('anyheroes:language',{detail:{lang:code}}));
    };
    modal.querySelectorAll('[data-page]').forEach(function(b){b.onclick=function(){show(b.dataset.page);};});
    by('brCheck').onclick=check;
    function run(action){var p=bridge[action](by('brDir').value);render();Promise.resolve(p).then(render,render);}
    by('brToggle').onclick=function(){var s=bridge.snapshot();run(s.owned||s.state==='starting'?'stop':'start');};
    by('brRetry').onclick=function(){run('reconnect');};
    by('brAuto').onchange=function(){bridge.setAuto(this.checked);render();};
    by('brClear').onclick=function(){if(bridge)bridge.clear();lastLog=null;render();};
    by('brQuery').oninput=by('brGroup').onchange=by('brSupport').onchange=by('brHistory').onchange=function(){page=0;results();};
    if(by('brStage'))by('brStage').onchange=function(){page=0;results();};
    function move(n){page+=n;results();modal.querySelector('.br-body').scrollTop=0;by('brQuery').focus();}
    by('brPrev').onclick=function(){move(-1);};by('brNext').onclick=function(){move(1);};
    by('brDismiss').onclick=function(){by('brHandoff').hidden=true;by('brText').value='';};
    by('brCopy').onclick=function(){by('brText').focus();by('brText').select();var ok=false;try{ok=document.execCommand('copy');}catch(_){}put('brCopy',text(ok?'copied':'manual'));};
    function master(i,config){
        open();show('home');if(!view)return;
        var value=view.preset(i,config);
        if(bridge)bridge.record('preset');
        prepare('anyheroes Core: verify_premiere_connection first. Preview these Master settings on a duplicate sequence; ask before editing.\n'+JSON.stringify(value,null,2));
    }
    by('brM1').onclick=function(){master(1,window._getAnyheroesproMaster1Config());};
    by('brM2').onclick=function(){master(2,window._getAnyheroesproMaster2Config());};
    window.AnyheroesproBridge={master:master,open:open};
    if(bridge){Promise.resolve(bridge.restore()).then(render,render);window.setInterval(function(){if(!modal.open)render();},2500);}
    else render();
})();
