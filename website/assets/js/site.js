/* anyheroespro · Pages and Squarespace, no framework or analytics. */
(async () => {
  'use strict';
  const REPO = 'margergesplus/anyheroespro';
  const embedded = document.getElementById('ahp-root');
  const root = embedded || document.documentElement;
  const $ = (selector, scope = root) => scope.querySelector(selector);
  const $$ = (selector, scope = root) => Array.from(scope.querySelectorAll(selector));

  // A previously pasted Squarespace code block still references @main scripts.
  // Upgrade only that shell. Never import a remote script, a head tag or an event handler.
  async function upgradeEmbed() {
    if (!embedded || ($('.ahp-site[data-edition="1.6.3"]') && $$('[data-scene]').length >= 10 && $$('[data-brand-links]').length === 2 && $$('[data-explain]').length === 6 && $('.brand-icon'))) return;
    const base = `https://cdn.jsdelivr.net/gh/${REPO}@main/website/`;
    if (document.currentScript?.src !== base + 'assets/js/site.js') return;
    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 6000);
    try {
      const response = await fetch(base + 'index.html', { signal: abort.signal, credentials: 'omit', redirect: 'error' });
      if (!response.ok) return;
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      const site = template.content.querySelector('.ahp-site[data-edition="1.6.3"]');
      if (!site || !site.querySelector('#contactForm') || !site.querySelector('#showcase') || site.querySelectorAll('[data-scene]').length !== 10) return;
      const tags = new Set('div svg symbol path circle rect use header nav a img span b button main section h1 h2 h3 em p figure video figcaption details summary i ul li mark ol dl dt dd pre form label input select option textarea footer br article small strong code'.split(' '));
      const allowed = /^(id|class|lang|dir|role|hidden|open|aria-[\w-]+|data-[\w-]+|width|height|viewBox|d|cx|cy|r|rx|x|y|stroke-width|fill|src|href|alt|loading|fetchpriority|muted|loop|playsinline|preload|novalidate|method|action|enctype|type|for|name|autocomplete|required|tabindex|value)$/;
      for (const element of [site, ...site.querySelectorAll('*')]) {
        if (!tags.has(element.localName)) return;
        for (const { name, value } of [...element.attributes]) {
          if (!allowed.test(name)) return;
          if (name === 'data-reel-src') {
            if (!/^assets\/img\/classic-(hero|engines|captions|release-150)\.gif$/.test(value)) return;
            element.setAttribute(name, base + value);
          }
          if (['src','data-src','data-motion-src','data-poster-src','data-paxel-motion','data-paxel-poster','data-studio-src'].includes(name)) {
            const icon = element.localName === 'img' && name === 'src' && /^assets\/img\/brand\/[a-z0-9]+-mono\.svg$/.test(value);
            if (!icon && !/^assets\/img\/[\w.-]+\.(png|webp|webm)$/.test(value)) return;
            element.setAttribute(name, base + value);
          }
          if (name === 'href' && !/^(#[\w-]+|https:\/\/|mailto:)/.test(value)) return;
          if (name === 'action' && value !== 'mailto:anyheroespro@margergesplus.com') return;
        }
      }
      // Don't replace an in-progress form if someone interacted during the request.
      if ($$('input,textarea').some(field => field.value !== field.defaultValue)) return;
      root.replaceChildren(site);
    } catch { /* Keep the existing document available on slow/offline connections. */ }
    finally { clearTimeout(timeout); }
  }
  await upgradeEmbed();
  root.classList.add('js');
  if (embedded && !$('.ahp-site')) root.classList.add('ahp-legacy');

  // Preserve the visible HTML fallback on cached embeds without the shared data script.
  if (Array.isArray(window.AnyheroesBrandLinks)) {
    // Read the rewritten path instead of assuming an embed uses the current main branch.
    const iconPath = $('.brand-icon')?.getAttribute('src')?.replace(/[^/]+$/, '') || 'assets/img/brand/';
    for (const group of $$('[data-brand-links]')) {
      const channels = window.AnyheroesBrandLinks.filter(item => item.brand === group.dataset.brandLinks);
      if (!channels.length || channels.some(item => !item.label || !/^(https:\/\/|mailto:)/.test(item.url))) continue;
      group.replaceChildren(...channels.map(({brand,label,url}) => {
        const anchor = document.createElement('a');
        anchor.href = url;
        const display = window.AnyheroesBrandIcons?.displayLabel?.(label) || label;
        const isX = label === 'X';
        anchor.textContent = isX ? '' : display;
        anchor.setAttribute('aria-label', `${display} — ${brand}`);
        const key = window.AnyheroesBrandIcons?.forLabel?.(label) || label.split(' ')[0].toLowerCase();
        if (/^[a-z0-9]+$/.test(key)) {
          const icon = document.createElement('img');
          icon.className = 'brand-icon';
          icon.width = icon.height = isX ? 22 : 16;
          icon.alt = '';
          icon.src = `${iconPath}${key}-mono.svg`;
          anchor.prepend(icon);
        }
        return anchor;
      }));
    }
  }

  const dictionary = window.AHP_I18N || {};
  const english = { ...dictionary.en };
  for (const el of $$('[data-i18n]')) english[el.dataset.i18n] = el.textContent;
  for (const el of $$('[data-label]')) english[el.dataset.label] = el.getAttribute('aria-label');
  let saved;
  try { saved = localStorage.getItem('ahp.lang'); } catch { /* Storage is optional. */ }
  let lang = saved === 'ar' || saved === 'en' ? saved : navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const t = key => (lang === 'ar' && dictionary.ar?.[key]) || english[key] || key;
  const localize = (el, key) => {
    if (!el) return;
    el.dataset.i18n = key;
    el.textContent = t(key);
  };
  function setLanguage(next) {
    lang = next;
    root.lang = lang;
    if (!embedded) {
      const version = $('#statVersion')?.textContent || 'v1.6.2';
      document.title = `anyheroespro ${version} — ` + (lang === 'ar' ? 'مونتاج وشات وكابشن داخل Premiere Pro' : 'Editing, Chat Pro & captions for Premiere Pro');
    }
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of $$('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
    const switcher = $('#langBtn span');
    if (switcher) {
      switcher.textContent = lang === 'ar' ? 'English' : 'العربية';
      switcher.lang = lang === 'ar' ? 'en' : 'ar';
    }
    try { localStorage.setItem('ahp.lang', lang); } catch { /* Private mode. */ }
  }
  $('#langBtn')?.addEventListener('click', () => setLanguage(lang === 'ar' ? 'en' : 'ar'));
  setLanguage(lang);

  const menu = $('.menu-btn');
  const links = $('#navlinks');
  if (menu && links) {
    const setMenu = open => {
      links.classList.toggle('open', open);
      menu.setAttribute('aria-expanded', String(open));
    };
    menu.addEventListener('click', () => setMenu(!links.classList.contains('open')));
    links.addEventListener('click', event => { if (event.target.closest('a')) setMenu(false); });
    document.addEventListener('click', event => { if (!event.target.closest('.nav')) setMenu(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && links.classList.contains('open')) { setMenu(false); menu.focus(); }
    });
    menu.closest('nav')?.addEventListener('focusout', event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
    });
  }

  function initPlayer(stage) {
    const video = $('video', stage);
    const toggle = $('#toggleMotion', stage);
    const scenes = $$('[data-scene]', stage);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const error = $('#motionError', stage);
    const bar = $('.track span', stage);
    const time = $('#time', stage);
    let wanted = !reduced?.matches && !navigator.connection?.saveData;
    let visible = !('IntersectionObserver' in window);
    const indexLabel = $('#sceneIndex', stage);
    const number = value => String(value).padStart(2, '0');
    let active;
    let attempt = 0;
    video.muted = true;
    function setToggle() {
      const label = wanted ? 'pause' : 'play';
      toggle.dataset.label = label;
      toggle.setAttribute('aria-pressed', String(wanted));
      toggle.setAttribute('aria-label', t(label));
      $('use', toggle).setAttribute('href', '#i-' + label);
    }
    function failed() {
      wanted = false;
      stage.classList.remove('playing');
      localize(error, 'motion.error');
      error.hidden = false;
      setToggle();
    }
    function sync() {
      const token = ++attempt;
      setToggle();
      if (!wanted || !visible || document.hidden) { video.pause(); return; }
      if (video.getAttribute('src') !== active.dataset.src || video.error) {
        video.src = active.dataset.src;
      }
      video.play().catch(reason => {
        if (attempt !== token || reason.name === 'AbortError') return;
        if (reason.name === 'NotAllowedError') { wanted = false; setToggle(); }
        else failed();
      });
    }
    function progress() {
      const current = video.currentTime || 0;
      bar.style.width = `${video.duration ? 100 * current / video.duration : 0}%`;
      time.textContent = `00:${current.toFixed(1).padStart(4, '0')}`;
    }
    video.addEventListener('playing', () => { stage.classList.add('playing'); error.hidden = true; });
    video.addEventListener('timeupdate', progress);
    video.addEventListener('error', () => { if (video.error) failed(); });
    toggle.addEventListener('click', () => { wanted = !wanted; sync(); });
    function select(button, index) {
      if (active === button) {
        if (video.readyState) video.currentTime = 0;
      } else {
        active = button;
        video.pause();
        stage.classList.remove('playing');
        error.hidden = true;
        for (const scene of scenes) scene.setAttribute('aria-pressed', String(button === scene));
        indexLabel.textContent = `${number(index + 1)} / ${number(scenes.length)}`;
        localize($('#sceneCopy', stage), 'scene.' + button.dataset.scene);
        bar.style.width = '0%';
        time.textContent = '00:00.0';
      }
      sync();
    }
    scenes.forEach((button, index) => button.addEventListener('click', () => select(button, index)));
    reduced?.addEventListener?.('change', event => {
      if (event.matches) { wanted = false; stage.classList.remove('playing'); sync(); }
    });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
    }
    select(scenes[0], 0);
  }
  if ($('#showcase')) initPlayer($('#showcase'));

  // A single lazy image keeps all five inactive walkthroughs off the network.
  function initTour(section) {
    const buttons = $$('[data-explain]', section);
    const image = $('#explainImage', section);
    const toggle = $('#explainToggle', section);
    const error = $('#explainError', section);
    if (!buttons.length || !image || !toggle || !error) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let animate = !reduced?.matches && !navigator.connection?.saveData;
    let current = 0;
    function showMedia() {
      const { motionSrc, posterSrc } = buttons[current].dataset;
      error.hidden = true;
      image.hidden = false;
      image.src = animate ? motionSrc : posterSrc;
      localize(toggle, animate ? 'tour.still' : 'tour.animate');
    }
    function select(index) {
      current = index;
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      $('#explainIndex', section).textContent = `${String(index + 1).padStart(2, '0')} / ${String(buttons.length).padStart(2, '0')}`;
      localize($('#explainCaption', section), 'tour.' + buttons[index].dataset.explain);
      showMedia();
    }
    buttons.forEach((button,index) => {
      button.addEventListener('click', () => select(index));
      button.addEventListener('keydown', event => {
        const step = root.dir === 'rtl' ? -1 : 1;
        const targets = { ArrowRight:index + step, ArrowLeft:index - step, Home:0, End:buttons.length - 1 };
        if (!Number.isInteger(targets[event.key]) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const target = (targets[event.key] + buttons.length) % buttons.length;
        buttons[target].focus();
        select(target);
      });
    });
    toggle.addEventListener('click', () => { animate = !animate; showMedia(); });
    reduced?.addEventListener?.('change', event => {
      if (event.matches) { animate = false; showMedia(); }
    });
    image.addEventListener('error', () => {
      if (animate) { animate = false; showMedia(); return; }
      image.hidden = true;
      localize(error, 'tour.unavailable');
      error.hidden = false;
    });
    select(0);
  }
  if ($('#explainer')) initTour($('#explainer'));

  // Each archival clip loads on request and leaves the main player and tour untouched.
  function bindOptInReels(selector, attrKey) {
    for (const button of $$(selector)) {
      const image = $('#' + button.getAttribute('aria-controls'));
      if (!image) continue;
      const poster = image.getAttribute('src');
      const still = () => {
        image.src = poster;
        button.setAttribute('aria-pressed','false');
        localize($('span', button), 'tour.animate');
      };
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return still();
        image.src = button.dataset[attrKey];
        button.setAttribute('aria-pressed','true');
        localize($('span', button), 'tour.still');
      });
      image.addEventListener('error', () => {
        if (button.getAttribute('aria-pressed') === 'true') still();
      });
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change', e => {
        if (e.matches) still();
      });
    }
  }
  bindOptInReels('[data-reel-src]', 'reelSrc');
  bindOptInReels('[data-studio-src]', 'studioSrc');

  function initPaxelMotion(section) {
    const image = $('#paxelImage', section);
    const toggle = $('#paxelToggle', section);
    if (!image || !toggle) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let animate = !reduced?.matches && !navigator.connection?.saveData;
    function syncPaxel() {
      const motionSrc = image.dataset.paxelMotion;
      const posterSrc = image.dataset.paxelPoster;
      section.classList.toggle('paxel-moving', animate);
      if (motionSrc && posterSrc) image.src = animate ? motionSrc : posterSrc;
      localize(toggle, animate ? 'tour.still' : 'tour.animate');
    }
    toggle.addEventListener('click', () => { animate = !animate; syncPaxel(); });
    reduced?.addEventListener?.('change', event => { if (event.matches) { animate = false; syncPaxel(); } });
    image.addEventListener('error', () => { if (animate) { animate = false; syncPaxel(); } });
    syncPaxel();
  }
  if ($('#paxel')) initPaxelMotion($('#paxel'));

  function choices(selector, onSelect) {
    const buttons = $$(selector);
    for (const button of buttons) button.addEventListener('click', () => {
      buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      onSelect(button);
    });
  }
  choices('[data-inspect]', button => {
    $('.caption-art').dataset.state = button.dataset.inspect;
    localize($('#hint'), 'hint.' + button.dataset.inspect);
  });
  function showOS(os) {
    for (const target of ['mac', 'win']) {
      const panel = $('#os-' + target);
      if (panel) panel.hidden = os !== target;
    }
  }
  showOS('win');
  choices('[data-os]', button => showOS(button.dataset.os));
  const oldTabs = $$('[role="tab"]');
  oldTabs.forEach(button => button.addEventListener('click', () => {
    oldTabs.forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
    showOS(button.getAttribute('aria-controls') === 'os-mac' ? 'mac' : 'win');
  }));
  for (const button of $$('[data-copy]')) button.addEventListener('click', async () => {
    const code = $('#' + button.dataset.copy);
    try {
      await navigator.clipboard.writeText(code.textContent.trim());
      localize(button, 'copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      localize(button, 'select');
    }
    setTimeout(() => localize(button, 'copy'), 2200);
  });

  // Keep setup as the default until GitHub confirms a public package for this edition.
  async function github() {
    const key = 'ahp.gh.1.5.public';
    try {
      const cached = JSON.parse(sessionStorage.getItem(key));
      if (cached?.at > Date.now() - 300000) return cached.data;
    } catch { /* no cache */ }
    const request = tail => fetch(`https://api.github.com/repos/${REPO}${tail}`)
      .then(response => response.ok ? response.json() : null).catch(() => null);
    const [repo, release] = await Promise.all([request(''), request('/releases/latest')]);
    const tag = release?.tag_name;
    const data = { stars:repo?.stargazers_count, tag };
    if (release && !release.draft && !release.prerelease && Array.isArray(release.assets)) {
      data.asset = release.assets.find(item => /^[\w.-]+\.(zip|zxp)$/i.test(item?.name) &&
        item.browser_download_url === `https://github.com/${REPO}/releases/download/${tag}/${item.name}`)?.name;
    }
    try { if (data.asset) sessionStorage.setItem(key, JSON.stringify({ at:Date.now(), data })); } catch { /* private mode */ }
    return data;
  }
  github().then(({ stars, tag, asset }) => {
    const count = $('#statStars');
    if (count && stars > 0) { count.textContent = stars.toLocaleString(); count.hidden = false; }
    // The GitHub response and CDN may refresh at different times during a release.
    if (!/^v?\d+\.\d+\.\d+$/.test(tag) || !/^[\w.-]+\.(zip|zxp)$/i.test(asset)) return;
    const current = $('.ahp-site')?.dataset.panelVersion || '1.6.2';
    if (tag.replace(/^v/, '').localeCompare(current, 'en', { numeric:true }) < 0) return;
    if ($('#statVersion')) $('#statVersion').textContent = tag;
    if (!embedded) document.title = document.title.replace(/^anyheroespro v?\d+\.\d+\.\d+ /, `anyheroespro ${tag} `);
    const url = `https://github.com/${REPO}/releases/download/${tag}/${asset}`;
    if ($('#downloadBtn')) $('#downloadBtn').href = url;
    if ($('#packageBtn')) $('#packageBtn').href = url;
    if ($('#stableZip') && $('#downloadBtn') && $('#packageBtn')) $('#stableZip').hidden = true;
    localize($('#downloadLabel'), 'download');
    localize($('#packageBtn'), 'download');
    localize($('#releaseStatus'), 'published');
    $('#downloadBtn use')?.setAttribute('href', '#i-download');
  }).catch(() => {});

  const form = $('#contactForm');
  const status = $('#formStatus');
  const emailPattern = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
  function validate(data) {
    const errors = {};
    if (data.name.length < 2) errors.name = 'err.name_required';
    if (!emailPattern.test(data.email)) errors.email = 'err.email_invalid';
    if (data.message.length < 10) errors.message = 'err.message_too_short';
    for (const field of ['name','email','message']) {
      const output = $('#e-' + field);
      form.elements.namedItem(field).setAttribute('aria-invalid', String(!!errors[field]));
      if (errors[field]) localize(output, errors[field]);
      else { delete output.dataset.i18n; output.textContent = ''; }
    }
    return Object.keys(errors)[0];
  }
  async function sendFirestore(data) {
    const init = await fetch('/__/firebase/init.json');
    if (!init.ok) throw new Error('No Firebase hosting');
    const config = await init.json();
    const base = `projects/${config.projectId}/databases/(default)/documents`;
    const fields = Object.fromEntries(Object.entries({ ...data, ua:navigator.userAgent.slice(0, 200) })
      .map(([key, stringValue]) => [key, { stringValue }]));
    const writes = [{
      update:{ name:`${base}/anyheroespro_messages/${crypto.randomUUID()}`, fields },
      updateTransforms:[{ fieldPath:'createdAt', setToServerValue:'REQUEST_TIME' }], currentDocument:{ exists:false }
    }];
    const response = await fetch(`https://firestore.googleapis.com/v1/${base}:commit?key=${encodeURIComponent(config.apiKey)}`, {
      method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ writes })
    });
    if (!response.ok) throw new Error('Firestore unavailable');
  }
  async function sendApi(data) {
    const base = $('meta[name="api-base"]')?.content || '';
    const response = await fetch(base + '/api/contact', {
      method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ ...data, website:'' })
    });
    if (!response.ok) throw new Error('Contact endpoint unavailable');
  }
  function mailto(data) {
    const subject = encodeURIComponent(`[anyheroespro · ${data.topic}] ${data.name}`);
    const body = encodeURIComponent(`${data.message}\n\n— ${data.name} <${data.email}>`);
    location.href = `mailto:anyheroespro@margergesplus.com?subject=${subject}&body=${body}`;
  }
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const values = new FormData(form);
    const text = name => String(values.get(name) || '').trim();
    const data = { name:text('name'), email:text('email'), topic:text('topic') || 'other', message:text('message'), lang };
    const firstError = validate(data);
    if (firstError) { delete status.dataset.i18n; status.textContent = ''; form.elements.namedItem(firstError).focus(); return; }
    if (values.get('website')) { localize(status, 'st.ok'); form.reset(); return; }
    const submit = $('button[type="submit"]', form);
    submit.disabled = true;
    localize(status, 'st.sending');
    try {
      if (embedded) { localize(status, 'st.mailto'); mailto(data); return; }
      try { await sendFirestore(data); } catch { await sendApi(data); }
      localize(status, 'st.ok');
      form.reset();
    } catch {
      localize(status, 'st.mailto');
      mailto(data);
    } finally { submit.disabled = false; }
  });
  if ($('#year')) $('#year').textContent = String(new Date().getFullYear());
})();
