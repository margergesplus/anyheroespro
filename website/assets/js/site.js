/* anyheroespro site runtime — i18n, nav, reveals, demo animations, GitHub stats, contact form. No dependencies. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REPO = 'margergesplus/anyheroespro';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dict = window.AHP_I18N || { ar: {}, en: {} };
  // Standalone site: <html> is the root. Embedded (Squarespace code block): #ahp-root is the root,
  // so language direction never flips the host site's own header/footer.
  const root = document.getElementById('ahp-root') || document.documentElement;
  root.classList.add('js');

  /* ---------- i18n ---------- */
  const enSnapshot = {};
  $$('[data-i18n]').forEach(el => { enSnapshot[el.dataset.i18n] = el.textContent; });
  $$('[data-i18n-html]').forEach(el => { enSnapshot[el.dataset.i18nHtml] = el.innerHTML; });
  let lang = localStorage.getItem('ahp.lang') || ((navigator.language || '').toLowerCase().startsWith('ar') ? 'ar' : 'en');
  const t = key => (dict[lang] && dict[lang][key]) || (lang === 'en' && enSnapshot[key]) || (dict.en && dict.en[key]) || enSnapshot[key] || key;

  function applyLang(next) {
    lang = next;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    const lb = $('#langBtn span');
    if (lb) lb.textContent = lang === 'ar' ? 'English' : 'العربية';
    localStorage.setItem('ahp.lang', lang);
  }
  $('#langBtn')?.addEventListener('click', () => applyLang(lang === 'ar' ? 'en' : 'ar'));
  applyLang(lang);

  /* ---------- nav ---------- */
  const menuBtn = $('.menu-btn');
  const links = $('#navlinks');
  menuBtn?.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  links?.addEventListener('click', e => { if (e.target.closest('a')) { links.classList.remove('open'); menuBtn?.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links?.classList.contains('open')) { links.classList.remove('open'); menuBtn?.setAttribute('aria-expanded', 'false'); menuBtn?.focus(); }
  });

  /* ---------- reveal ---------- */
  if (reduce || !('IntersectionObserver' in window)) {
    $$('.reveal').forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('.reveal').forEach((el, i) => { el.style.transitionDelay = `${Math.min(i % 6, 5) * 60}ms`; io.observe(el); });
  }

  /* ---------- waveform demo ---------- */
  const wave = $('#wave');
  if (wave) {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 56; i++) {
      const b = document.createElement('i');
      const cut = (i > 17 && i < 22) || (i > 38 && i < 42);
      if (cut) b.className = 'cut';
      b.style.height = `${cut ? 14 : 22 + Math.round(Math.abs(Math.sin(i * 1.7)) * 70)}%`;
      b.style.animationDelay = `${(i % 9) * -0.16}s`;
      frag.appendChild(b);
    }
    wave.appendChild(frag);
  }

  /* ---------- karaoke caption demo (pauses when hidden / off-screen) ---------- */
  const cap = $('#capLine');
  if (cap && !reduce) {
    const words = $$('.w', cap);
    let i = 0, timer = null, visible = false;
    const tick = () => { words.forEach((w, k) => w.classList.toggle('on', k === i)); i = (i + 1) % (words.length + 1); };
    const run = () => { if (!timer && visible && !document.hidden) timer = setInterval(tick, 520); };
    const stop = () => { clearInterval(timer); timer = null; };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? run() : stop(); }).observe(cap);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
  } else if (cap) {
    $$('.w', cap).forEach(w => w.classList.add('on'));
  }

  /* ---------- install tabs + copy ---------- */
  const tabs = $$('[role="tab"]');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(x => { x.setAttribute('aria-selected', String(x === tab)); $('#' + x.getAttribute('aria-controls')).hidden = x !== tab; });
  }));
  $$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('#' + btn.dataset.copy).textContent.trim());
      btn.textContent = t('copied');
      setTimeout(() => { btn.textContent = t('copy'); }, 1600);
    } catch { /* clipboard blocked: user can select manually */ }
  }));

  /* ---------- GitHub stats (public API, cached 10 min) ---------- */
  async function ghStats() {
    const key = 'ahp.gh';
    try {
      const c = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (c && Date.now() - c.at < 600000) return c.v;
    } catch { /* ignore */ }
    const [repo, rel] = await Promise.all([
      fetch(`https://api.github.com/repos/${REPO}`).then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`https://api.github.com/repos/${REPO}/releases/latest`).then(r => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const v = { stars: repo?.stargazers_count, tag: rel?.tag_name, asset: rel?.assets?.find(a => /\.zxp$|\.zip$/i.test(a.name))?.browser_download_url };
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
    return v;
  }
  ghStats().then(v => {
    const statStars = $('#statStars');
    if (statStars && typeof v.stars === 'number' && v.stars > 0) statStars.textContent = v.stars.toLocaleString();
    if (v.tag) $('#statVersion').textContent = v.tag;
    if (v.asset) $('#downloadBtn').href = v.asset;
  });

  /* ---------- contact form ---------- */
  const form = $('#contactForm');
  const status = $('#formStatus');
  const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

  function validate(d) {
    const e = {};
    if (d.name.trim().length < 2) e.name = 'name_required';
    if (!EMAIL_RE.test(d.email.trim())) e.email = 'email_invalid';
    if (d.message.trim().length < 10) e.message = 'message_too_short';
    return e;
  }
  function showErrors(errs) {
    ['name', 'email', 'message'].forEach(f => {
      const field = $(`#e-${f}`).closest('.field');
      field.setAttribute('aria-invalid', errs[f] ? 'true' : 'false');
      $(`#e-${f}`).textContent = errs[f] ? t('err.' + errs[f]) : '';
    });
  }

  // Channel 1: Firestore REST via Firebase Hosting's reserved init.json (public web config, not a secret).
  async function sendFirestore(d) {
    const cfg = await fetch('/__/firebase/init.json').then(r => (r.ok ? r.json() : Promise.reject(new Error('no-firebase'))));
    const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents`;
    const name = `projects/${cfg.projectId}/databases/(default)/documents/anyheroespro_messages/${crypto.randomUUID()}`;
    const body = {
      writes: [{
        update: {
          name,
          fields: {
            name: { stringValue: d.name }, email: { stringValue: d.email }, topic: { stringValue: d.topic },
            message: { stringValue: d.message }, lang: { stringValue: d.lang }, ua: { stringValue: navigator.userAgent.slice(0, 200) },
          },
        },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { exists: false },
      }],
    };
    const res = await fetch(`${base}:commit?key=${encodeURIComponent(cfg.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('firestore ' + res.status);
  }
  // Channel 2: optional Node back end (server/) when <meta name="api-base"> is set or same-origin /api exists.
  async function sendApi(d) {
    const apiBase = $('meta[name="api-base"]')?.content || '';
    const res = await fetch(`${apiBase}/api/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
    if (!res.ok) throw new Error('api ' + res.status);
  }
  // Channel 3: mailto fallback — always works.
  function sendMailto(d) {
    const subject = encodeURIComponent(`[anyheroespro · ${d.topic}] ${d.name}`);
    const body = encodeURIComponent(`${d.message}\n\n— ${d.name} <${d.email}>`);
    location.href = `mailto:anyheroespro@margergesplus.com?subject=${subject}&body=${body}`;
  }

  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const d = {
      name: String(fd.get('name') || '').trim(), email: String(fd.get('email') || '').trim(),
      topic: String(fd.get('topic') || 'other'), message: String(fd.get('message') || '').trim(),
      website: String(fd.get('website') || ''), lang,
    };
    const errs = validate(d);
    showErrors(errs);
    if (Object.keys(errs).length) { $(`#f-${Object.keys(errs)[0] === 'message' ? 'msg' : Object.keys(errs)[0]}`).focus(); return; }
    if (d.website) { status.className = 'form-status ok'; status.textContent = t('st.ok'); form.reset(); return; }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    status.className = 'form-status';
    status.textContent = t('st.sending');
    const payload = { name: d.name, email: d.email, topic: d.topic, message: d.message, lang: d.lang };
    try {
      if (root.id === 'ahp-root') throw new Error('embedded: use mail app');
      try { await sendFirestore(payload); } catch { await sendApi({ ...payload, website: '' }); }
      status.className = 'form-status ok';
      status.textContent = t('st.ok');
      form.reset();
    } catch {
      status.className = 'form-status';
      status.textContent = t('st.mailto');
      sendMailto(payload);
    } finally {
      btn.disabled = false;
    }
  });

  const y = $('#year');
  if (y) y.textContent = String(new Date().getFullYear());
})();
