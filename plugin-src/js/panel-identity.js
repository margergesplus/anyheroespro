/* Static UI language only: no provider, project, transcript or input value access. */
(function(w,d){
    'use strict';
    const root=d.documentElement, byId=id=>d.getElementById(id), prefs='anyheroes.lang';
    const groups={tabSuperAnyheroespro:'super',tabAnyheroesproMaster1:'masters',tabAnyheroesproMaster2:'masters',tabAI:'intelligence',tabAddCaptions:'captions',tabAbout:'shell'};
    const packs={}, cache=new WeakMap();
    const entities={'amp':'&','quot':'"','lt':'<','gt':'>','apos':"'",'nbsp':' '};
    const decode=s=>s.replace(/&(amp|quot|lt|gt|apos|nbsp|#\d+|#x[\da-f]+);/gi,(_,key)=>{
        if(key[0]!=='#')return entities[key.toLowerCase()];
        return String.fromCodePoint(key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1)));
    });
    const clean=s=>s.trim().replace(/\s+/g,' ');
    Object.keys(w.AnyheroesLabels).forEach(k=>{
        packs[k]=new Map(w.AnyheroesLabels[k].map(row=>[clean(decode(row[0])),row.slice(1)]));
    });
    packs.super.set('حذف الوقفات (>0.35s) وتأتأة الحروف (ت، اا، امم) آلياً',['حذف الوقفات الأطول من 0.35 ثانية وتكرار الحروف تلقائيًا','Automatically remove pauses longer than 0.35 s and stutters.']);
    const ignore='script,style,svg,template,code,pre,textarea,canvas,video,[contenteditable],[translate="no"],.ahp-legacy,.ah-hero,.ah-player,.ah-hero-host,.ah-hero-card,.cs-nav,.cs-empty,.ahs-face,.ahs-actions,.ahs-description,.ahs-headline,.ahs-summary,.ahs-brand,.ahs-heading,#ahpBridge,#ahpChat,#ahpNetworks,#ahpLocale,#ahpKeysFolderPath,.result-path,.sb-3d-console,.blcs-editor,[role="log"]';
    let locale=root.lang==='en'?'en':'ar';
    function translate(node,field,group){
        const original=field?node.getAttribute(field):node.nodeValue;
        if(!original||!original.trim())return;
        const memo=cache.get(node)||Object.create(null), last=memo[field];
        const source=last&&last.output===original?last.source:original, key=clean(source);
        let pair=packs[group].get(key)||packs.runtime.get(key)||packs.shell.get(key);
        if(!pair&&node.parentElement&&node.parentElement.id==='ahpKeysPillText'&&/^\d+ مفاتيح$/.test(key))pair=[key,key.split(' ')[0]+' keys'];
        if(!pair)return;
        const output=source.replace(/\S[\s\S]*\S|\S/,()=>pair[locale==='en'?1:0]);
        memo[field]={source,output};cache.set(node,memo);
        if(output!==original){if(field)node.setAttribute(field,output);else node.nodeValue=output;}
    }
    // Keep state recognition independent from the translated display label.
    w.AnyheroesSourceText=function(el){
        if(!el)return '';
        const n=el.firstChild;
        if(n&&n.nodeType===3&&!n.nextSibling){const known=cache.get(n);if(known&&known['']&&known[''].output===n.nodeValue)return known[''].source;}
        return el.textContent;
    };
    function paint(el,group,initial){
        if(!el||el.nodeType!==1||el.closest(ignore))return;
        // A dynamic timeline name or caption may equal a label. Never translate
        // arbitrary newly inserted content; only allow explicitly owned UI regions.
        if(!initial&&!el.closest('button,.btn,.card-header,.status-indicator,.ahp-keys-grid,.ahp-keys-pill,#status,#ahpKeysFeedback,[role="status"],.hud-header,[id$="StageTitle"],[id$="StageDesc"],[id$="Task"],#anyheroespro-captions-sync-title,#anyheroespro-captions-sync-desc,[data-ahp-empty]'))return;
        if(el.tagName==='OPTION'&&!el.hasAttribute('value'))return;
        for(const name of ['title','placeholder','aria-label'])if(el.hasAttribute(name))translate(el,name,group);
        for(let n=el.firstChild;n;n=n.nextSibling){
            if(n.nodeType===3)translate(n,'',group);
            else if(n.nodeType===1)paint(n,group,initial);
        }
    }
    const scopes=['.ahp-header','.app-tabs','#ahpKeysModal','#ahpLinks','#status'].concat(Object.keys(groups).map(id=>'#'+id));
    const nodes=[];
    const primary=/^(?:applyAnyheroesproMaster[12]Btn|anyheroesproMaster2?ApplyToSelectedCaptionsBtn|generateBtn|translateBtn|geminiDialogueCutBtn|saveKeysBtn|ahpSaveKeysText)$/;
    function mount(){
        const localeButton=byId('ahpLocale'),links=byId('ahpLinks'),trigger=byId('ahpConnect');
        const network=byId('ahpNetworks');
        const icons=w.AnyheroesBrandIcons;
        const linkFor=(item,brand)=>{
            const a=d.createElement('a');a.href=item.url;a.rel='noopener noreferrer';a.target='_blank';a.dir='ltr';
            a.setAttribute('aria-label',item.label+' — '+brand);
            const key=icons&&icons.forLabel(item.label);const mark=key&&icons.svg(key,{size:16});
            if(mark){mark.classList.add('ahp-brand-icon');a.appendChild(mark);}
            a.appendChild(d.createTextNode(icons&&icons.displayLabel?icons.displayLabel(item.label):item.label));
            a.addEventListener('click',event=>{
                if(w.cep&&w.cep.util&&typeof w.cep.util.openURLInDefaultBrowser==='function'){
                    event.preventDefault();w.cep.util.openURLInDefaultBrowser(item.url);
                }
            });
            return a;
        };
        d.querySelectorAll('[data-about-brand]').forEach(group=>{
            const brand=group.getAttribute('data-about-brand');
            for(const item of w.AnyheroesBrandLinks)if(item.brand===brand&&/^https:\/\/|^mailto:/i.test(item.url))group.appendChild(linkFor(item,brand));
        });
        d.querySelectorAll('[data-cep-external]').forEach(a=>{
            const mark=icons&&icons.svg('ycombinator',{size:16});
            if(mark){mark.classList.add('ahp-brand-icon');a.insertBefore(mark,a.firstChild);}
            a.addEventListener('click',event=>{
                if(w.cep&&w.cep.util&&typeof w.cep.util.openURLInDefaultBrowser==='function'){
                    event.preventDefault();w.cep.util.openURLInDefaultBrowser(a.href);
                }
            });
        });
        for(const brand of ['ANYHEROES','MarGerges Plus']){
            const heading=d.createElement('h3');heading.textContent=brand;network.appendChild(heading);
            const group=d.createElement('nav');group.setAttribute('aria-label',brand);network.appendChild(group);
            for(const item of w.AnyheroesBrandLinks){
                if(item.brand!==brand||!/^https:\/\/|^mailto:/i.test(item.url))continue;
                group.appendChild(linkFor(item,brand));
            }
        }
        trigger.setAttribute('aria-expanded','false');
        const aboutBtn=byId('ahpAboutBtn');
        if(aboutBtn){
            let previous='';
            const aboutOpen=()=>{const pane=byId('tabAbout');return !!pane&&!pane.classList.contains('hidden');};
            const syncAbout=()=>aboutBtn.setAttribute('aria-pressed',String(aboutOpen()));
            aboutBtn.addEventListener('click',()=>{
                if(aboutOpen()){if(previous&&typeof w.switchTab==='function')w.switchTab(previous);}
                else{const active=d.querySelector('.ahp-tab.active');previous=active?active.dataset.tab:'tabSuperAnyheroespro';
                    if(typeof w.switchTab==='function')w.switchTab('tabAbout');}
                syncAbout();
            });
            d.querySelectorAll('.ahp-tab').forEach(tab=>tab.addEventListener('click',()=>setTimeout(syncAbout,0)));
        }
        trigger.addEventListener('click',()=>{if(!links.open){links.showModal();trigger.setAttribute('aria-expanded','true');}});
        byId('ahpLinksClose').addEventListener('click',()=>links.close());
        links.addEventListener('close',()=>{trigger.setAttribute('aria-expanded','false');trigger.focus();});
        const tabs=Array.from(d.querySelectorAll('.ahp-tab'));
        tabs.forEach((tab,i)=>{
            tab.setAttribute('aria-controls',tab.dataset.tab);tab.setAttribute('data-ordinal',('0'+(i+1)).slice(-2));
            tab.addEventListener('keydown',e=>{
                const step=locale==='ar'?-1:1;
                const dest={ArrowRight:i+step,ArrowLeft:i-step,Home:0,End:tabs.length-1}[e.key];
                if(typeof dest!=='number')return;
                e.preventDefault();const next=tabs[(dest+tabs.length)%tabs.length];next.focus();next.click();
            });
        });
        // Collect only the original, authored text nodes, before user media can be loaded.
        for(const selector of scopes){
            const el=d.querySelector(selector);if(!el)continue;
            const group=groups[el.id]||'shell';nodes.push({el,group});
            el.querySelectorAll('button[id]').forEach(b=>{if(primary.test(b.id))b.setAttribute('data-web-primary','');});
            paint(el,group,true);
            new MutationObserver(records=>{
                const changed=new Set();
                for(const r of records){const target=r.target.nodeType===3?r.target.parentElement:r.target;if(target&&el.contains(target))changed.add(target);}
                changed.forEach(target=>paint(target,group,false));
            }).observe(el,{childList:true,subtree:true,characterData:true});
        }
        function sync(lang){
            if(lang!=='en'&&lang!=='ar')return;
            locale=lang;root.lang=lang;root.dir=lang==='ar'?'rtl':'ltr';
            localeButton.textContent=lang==='ar'?'EN':'ع';localeButton.title=lang==='ar'?'English':'العربية';
            localeButton.setAttribute('aria-label',localeButton.title);
            try{w.localStorage.setItem(prefs,lang);}catch(_){}
            for(const {el,group} of nodes){
                if(el.matches('.tab-pane:not(#tabAddCaptions)'))el.dir=root.dir;
                // Revisit previously mapped nodes only; leave new user-facing text untouched.
                const walker=d.createTreeWalker(el,5,null,false);
                do{const n=walker.currentNode,known=cache.get(n);if(!known)continue;
                    for(const field of Object.keys(known)){
                        const current=field?n.getAttribute(field):n.nodeValue;
                        if(current===known[field].output)translate(n,field,group);
                    }
                }while(walker.nextNode());
            }
        }
        d.addEventListener('anyheroes:language',e=>{if(e.detail)sync(e.detail.lang);});
        localeButton.addEventListener('click',()=>d.dispatchEvent(new CustomEvent('anyheroes:language',{detail:{lang:locale==='ar'?'en':'ar'}})));
        sync(locale);
    }
    mount();
})(window,document);
