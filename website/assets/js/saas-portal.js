/* anyheroespro Commercial SaaS Portal & Executive Admin Control Center
 * Connected live to Firebase Blaze (`spiritual-verve-518613-r3`).
 * Proprietary & Confidential — Copyright (c) MarGerges Plus. All rights reserved. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  onSnapshot,
  writeBatch
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';

const FIREBASE_CONFIG = Object.freeze({
  apiKey: 'AIzaSyCglLzoor1aq-UdHYAk-uVOqcOSasFEQX4',
  authDomain: 'spiritual-verve-518613-r3.firebaseapp.com',
  projectId: 'spiritual-verve-518613-r3',
  storageBucket: 'spiritual-verve-518613-r3.firebasestorage.app',
  messagingSenderId: '482623940725',
  appId: '1:482623940725:web:e5a7171ef5d1de1fcc303c'
});

const ADMIN_EMAIL = 'anyheroespro@margergesplus.com';
const CLOUD_HTML_MAILER_URL = 'https://script.google.com/macros/s/AKfycbwHvClahIzE2SkdxcU0ZsLnZ395AXmpC-0Xdzn8OaCjIdMpsVjBXOsMsdWyi97AiG3KOg/exec';
const CURRENT_PANEL_VERSION = '2.6.0';
const OFFICIAL_INSTALLER_URL = 'https://github.com/margergesplus/anyheroespro/releases/download/v2.6.0/anyheroespro-v2.6.0.zip';
const OFFICIAL_INSTALL_PAGE_URL = 'https://margergesplus.com/#install';

const PLANS = Object.freeze({
  beginner: {
    id: 'beginner',
    nameEn: 'Beginner',
    nameAr: 'باقة البداية · Beginner',
    credits: 1000,
    priceEgp: 200,
    priceUsd: 4,
    maxDevices: 1,
    icon: 'assets/img/plan-beginner.webp',
    accent: 'blue'
  },
  advanced: {
    id: 'advanced',
    nameEn: 'Advanced',
    nameAr: 'الباقة المتقدمة · Advanced',
    credits: 2000,
    priceEgp: 350,
    priceUsd: 7,
    maxDevices: 2,
    icon: 'assets/img/plan-advanced.webp',
    accent: 'violet'
  },
  pro: {
    id: 'pro',
    nameEn: 'Pro',
    nameAr: 'باقة المحترفين · Pro',
    credits: 3000,
    priceEgp: 500,
    priceUsd: 10,
    maxDevices: 3,
    popular: true,
    icon: 'assets/img/plan-pro.webp',
    accent: 'bronze'
  },
  pro_max: {
    id: 'pro_max',
    nameEn: 'Pro Max',
    nameAr: 'الباقة القصوى · Pro Max',
    credits: 7000,
    priceEgp: 1000,
    priceUsd: 20,
    maxDevices: 5,
    icon: 'assets/img/plan-promax.webp',
    accent: 'crimson'
  }
});

const TOOL_COST_LABELS = Object.freeze({
  super_montage: { cost: 25, ar: 'مونتاج Super الذكي (10 أنماط إخراج)', en: 'Super AI Montage Build (10 Modes)' },
  super_marketing_pack: { cost: 10, ar: 'حزمة العناوين والوصف التسويقي (Super)', en: 'Super Marketing Copy & Chapters Pack' },
  master_1: { cost: 15, ar: 'تطبيق Master 1 (الوقفات والصوت والزووم)', en: 'Master 1 Dialogue & Punch-Zooms' },
  master_1_keywords: { cost: 6, ar: 'استخراج الكلمات المفتاحية (Master 1)', en: 'Master 1 Keyword Scan' },
  master_1_audio_fuse: { cost: 10, ar: 'دمج وموازنة الموسيقى والمؤثرات (Master 1)', en: 'Master 1 Audio & SFX Fusion' },
  master_2: { cost: 15, ar: 'تطبيق Master 2 (مقارنة المحاولات والسرد)', en: 'Master 2 Story & Take Assembly' },
  master_2_keywords: { cost: 6, ar: 'تحليل محاور القصة والكلمات (Master 2)', en: 'Master 2 Story Keyword Analysis' },
  master_2_audio_fuse: { cost: 10, ar: 'مزج الخلفية الصوتية الذكي (Master 2)', en: 'Master 2 Acoustic Bed Mix' },
  super_intelligence_asr: { cost: 20, ar: 'تفريغ الحوار كلمة بكلمة (Super Intelligence)', en: 'Super Intelligence Word-Timed ASR' },
  ai_translation: { cost: 10, ar: 'ترجمة الكابشن ثنائية اللغة (عربي / إنجليزي)', en: 'Bilingual Subtitle Translation' },
  clean_voice_a1: { cost: 20, ar: 'عزل وتنقية الصوت الإذاعي ‎-16 LUFS', en: '-16 LUFS Broadcast Voice Isolation' },
  add_captions_pro: { cost: 15, ar: 'رندر الكابشن ثلاثي الأبعاد 60fps (Add Captions Pro)', en: 'Add Captions Pro 60fps 3D Render' },
  captions_motion_style: { cost: 8, ar: 'تحديث ستايل أو حركة الكابشن السريع', en: 'Caption Motion / Style Quick Pass' },
  chat_pro_plan: { cost: 5, ar: 'تخطيط واستشارة المونتاج في Chat Pro', en: 'Chat Pro AI Editorial Plan' },
  studio_cloud_cinematic_lab: { cost: 45, ar: 'استوديو 3D · مختبر الإخراج السينمائي (Veo / 2K)', en: '3D Studio · Cinematic Lab Master Shot' },
  studio_local_multi_cam: { cost: 8, ar: 'استوديو 3D · تزامن وتوليف الكاميرات المتعددة', en: '3D Studio · Multi-Cam Waveform Sync' },
  studio_cloud_motion_director: { cost: 40, ar: 'استوديو 3D · مخرج حركة الكاميرا 3D', en: '3D Studio · 3D Camera Motion Director' },
  studio_local_ai_transitions: { cost: 6, ar: 'استوديو 3D · انتقالات التايم لاين الذكية', en: '3D Studio · Smart Timeline Transitions' },
  studio_cloud_ai_transitions: { cost: 40, ar: 'استوديو 3D · جسر الانتقال البصري السحابي (Morph)', en: '3D Studio · Cloud Morph Transition' },
  studio_local_avatar_studio: { cost: 12, ar: 'استوديو 3D · إخراج المتحدث الرقمي', en: '3D Studio · Presenter & Avatar Pipeline' },
  studio_local_captions_engine: { cost: 15, ar: 'استوديو 3D · محرك الكابشن السينمائي ومطابقة القص', en: '3D Studio · Cinema Captions & Realign' },
  studio_local_reference_hub: { cost: 6, ar: 'استوديو 3D · مركز تحليل المراجع البصرية', en: '3D Studio · Timeline Vision Reference Hub' },
  studio_local_motion_graphics: { cost: 10, ar: 'استوديو 3D · شرائط العناوين والموشن (Motion Core)', en: '3D Studio · Motion Core Lower-Thirds' },
  studio_cloud_rotoscope: { cost: 25, ar: 'استوديو 3D · العزل الذكي للعناصر (Rotoscope)', en: '3D Studio · Alpha Subject Rotoscope' },
  studio_cloud_erase_objects: { cost: 20, ar: 'استوديو 3D · مسح العناصر غير المرغوبة', en: '3D Studio · Clean-Plate Object Erase' },
  studio_local_add_effects: { cost: 8, ar: 'استوديو 3D · المؤثرات البصرية والسرعة الذكية', en: '3D Studio · Visual FX & Smart Speed-Ramp' },
  studio_cloud_reshoot: { cost: 22, ar: 'استوديو 3D · إعادة تموضع زاوية اللقطة', en: '3D Studio · Complementary Angle Reshoot' },
  studio_cloud_upscale: { cost: 25, ar: 'استوديو 3D · ترقية الدقة السحابية الفائقة 4K', en: '3D Studio · Cloud 4K Crystal Upscale' },
  studio_local_upscale: { cost: 8, ar: 'استوديو 3D · ترقية فريم 4K المحلية (Lanczos)', en: '3D Studio · Local 4K Frame Upscale' },
  studio_local_motion_capture: { cost: 8, ar: 'استوديو 3D · تتبع وتوسيط المتحدث تلقائياً', en: '3D Studio · Speaker Center-Lock Tracking' },
  studio_local_relight_scene: { cost: 6, ar: 'استوديو 3D · إعادة إضاءة وتلوين Lumetri', en: '3D Studio · Lumetri Scene Relighting' },
  studio_local_reframe: { cost: 6, ar: 'استوديو 3D · التأطير الذكي للمنصات (9:16 / 16:9)', en: '3D Studio · Zero-Black-Bar Smart Reframe' },
  studio_local_story_scribe: { cost: 15, ar: 'استوديو 3D · صائغ السرد والتفريغ بالمللي ثانية', en: '3D Studio · Millisecond Story Scribe' },
  studio_cloud_voiceover_lab: { cost: 18, ar: 'استوديو 3D · مختبر التعليق الصوتي الإذاعي', en: '3D Studio · Broadcast Voiceover TTS' },
  studio_local_sfx_studio: { cost: 5, ar: 'استوديو 3D · توزيع مؤثرات Earshot على A2', en: '3D Studio · Earshot 116-Cue SFX Placement' },
  studio_cloud_sfx_studio: { cost: 15, ar: 'استوديو 3D · توليد مؤثر صوتي مخصص سحابياً', en: '3D Studio · Custom Cloud SFX Synthesis' },
  studio_cloud_music_composer: { cost: 25, ar: 'استوديو 3D · تأليف الموسيقى التصويرية', en: '3D Studio · Custom Instrumental Score' },
  studio_local_stem_separation: { cost: 18, ar: 'استوديو 3D · فصل المسارات وتنقية A1 ‎(-16 LUFS)', en: '3D Studio · -16 LUFS Stem Isolation' },
  studio_local_dubbing_studio: { cost: 22, ar: 'استوديو 3D · الدبلجة والترجمة الصوتية الزمنية', en: '3D Studio · Timed Multilingual Dubbing' }
});

function toolDisplayName(toolId) {
  const m = TOOL_COST_LABELS[toolId];
  if (m) return isAr() ? m.ar : m.en;
  if (String(toolId || '').startsWith('license_issue')) return tr('إصدار ترخيص اشتراك جديد', 'Initial Plan Grant');
  if (String(toolId || '').startsWith('plan_recharge')) return tr('إعادة شحن رصيد الباقة', 'Plan Credit Recharge');
  return String(toolId || 'operation').replace(/_/g, ' ');
}

const DEFAULT_SYSTEM_CONFIG = {
  paymentInstapay: 'anyheroespro@instapay  (أو تواصل عبر anyheroespro@margergesplus.com)',
  paymentVodafone: 'متاح التحويل الفوري — اكتب رقم المحفظة المحوّل منها في خانة المرجع',
  paymentBank: 'MarGerges Plus Commercial Transfer — anyheroespro@margergesplus.com',
  toolCosts: Object.fromEntries(Object.entries(TOOL_COST_LABELS).map(([k, v]) => [k, v.cost]))
};

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateLicenseKey() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const seg = (off) => {
    let s = '';
    for (let i = 0; i < 4; i++) s += ALPHABET[bytes[off + i] % ALPHABET.length];
    return s;
  };
  return `AHP-${seg(0)}-${seg(4)}-${seg(8)}-${seg(12)}`;
}

function randomId(prefix) {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return prefix + '-' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const rootScope = document.getElementById('ahp-root') || document.documentElement;
const isAr = () => (rootScope.lang || document.documentElement.lang || 'en') === 'ar';
const tr = (ar, en) => (isAr() ? ar : en);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : d.toISOString().slice(0, 10);
};

function resolveAssetUrl(relPath) {
  const brandImg = document.querySelector('.brand img');
  const src = brandImg ? brandImg.getAttribute('src') || '' : '';
  if (src.startsWith('https://cdn.jsdelivr.net/')) {
    const base = src.slice(0, src.indexOf('/assets/img/') + 1);
    return base + relPath;
  }
  return relPath;
}

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const GATEWAY_CIPHER_SALT = 'Anyheroespro_CloudGateway_v2_MarGergesPlus';
const GOOGLE_G_SVG = `<svg class="ahp-google-g-icon" width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`;

async function deriveGatewayCryptoKey() {
  const raw = new TextEncoder().encode(`${GATEWAY_CIPHER_SALT}:${FIREBASE_CONFIG.projectId}`);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function encryptCloudGatewayKeys(keysObj) {
  const key = await deriveGatewayCryptoKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(keysObj));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return {
    encVersion: 2,
    encIv: bytesToBase64(iv),
    encPayload: bytesToBase64(new Uint8Array(cipherBuf))
  };
}

async function decryptCloudGatewayKeys(docObj) {
  if (!docObj || typeof docObj !== 'object') return {};
  if (docObj.encPayload && docObj.encIv) {
    try {
      const key = await deriveGatewayCryptoKey();
      const iv = base64ToBytes(docObj.encIv);
      const ct = base64ToBytes(docObj.encPayload);
      const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
      return JSON.parse(new TextDecoder().decode(new Uint8Array(plainBuf))) || {};
    } catch {}
  }
  return {};
}

function maskSecret(val) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••••••';
  return s.slice(0, 4) + '••••••••••••' + s.slice(-4);
}

function utf8ToBase64Url(str) {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const GMAIL_TOKEN_STORAGE_KEY = 'ahp.admin.gmail_token';

function getCachedGmailToken() {
  try {
    const raw = sessionStorage.getItem(GMAIL_TOKEN_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (parsed?.token && Number(parsed.exp) > Date.now() + 30000) return parsed.token;
  } catch {}
  return '';
}

function setCachedGmailToken(token, ttlMs = 3300000) {
  if (!token) return;
  try {
    sessionStorage.setItem(GMAIL_TOKEN_STORAGE_KEY, JSON.stringify({ token, exp: Date.now() + ttlMs }));
  } catch {}
}

async function connectAdminGmailSender() {
  const mailProvider = new GoogleAuthProvider();
  mailProvider.addScope('https://www.googleapis.com/auth/gmail.send');
  mailProvider.setCustomParameters({ login_hint: ADMIN_EMAIL, prompt: 'consent' });
  const res = await signInWithPopup(auth, mailProvider);
  const cred = GoogleAuthProvider.credentialFromResult(res);
  if (cred?.accessToken) {
    setCachedGmailToken(cred.accessToken);
    return cred.accessToken;
  }
  return '';
}

const CDN_SITE_EMAIL = 'https://margergesplus.com/assets/img';
const CDN_BRAND_EMAIL = 'https://margergesplus.com/assets/img/email';

function armorEmailHtmlEntities(html) {
  return Array.from(String(html || '').replace(/\uFFFD+/g, '')).map((ch) => {
    const cp = ch.codePointAt(0) || 0;
    return cp > 0xFFFF ? `&#x${cp.toString(16).toUpperCase()};` : ch;
  }).join('');
}

function wrapWebsiteEmailShell({ subject, preheader, badgeText, subtitleHtml, bodyHtml, englishSummaryHtml }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#07080c;color:#f5f7ff;font-family:'Cairo','Segoe UI',Tahoma,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader || subject)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#07080c;padding:28px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="660" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:660px;background-color:#0e121b;border:1px solid #2e3f61;border-radius:24px;overflow:hidden;box-shadow:0 30px 90px rgba(0,0,0,0.78);">
          <tr>
            <td style="padding:14px 26px;background-color:#0a0c12;border-bottom:1px solid #202b42;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="right" style="font-size:11.5px;color:#dfbd96;font-weight:800;letter-spacing:0.08em;">${esc(badgeText)}</td>
                  <td align="left" dir="ltr" style="font-family:'Segoe UI',Inter,Arial,sans-serif;font-size:12px;color:#a9c7ff;font-weight:700;">${esc(ADMIN_EMAIL)}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 30px 26px;background:linear-gradient(155deg,#142246 0%,#0e1320 58%,#1a1515 100%);border-bottom:1px solid #2a3a5a;text-align:center;">
              <img src="${CDN_SITE_EMAIL}/anyheroes-192.png" width="64" height="64" alt="anyheroespro" style="display:inline-block;border-radius:16px;border:1.5px solid #dfbd96;box-shadow:0 10px 28px rgba(38,86,215,0.45);margin-bottom:12px;">
              <div dir="ltr" style="font-family:'Segoe UI',Inter,Arial,sans-serif;font-size:30px;font-weight:900;letter-spacing:-0.03em;color:#ffffff;line-height:1.15;">
                anyheroes<span style="color:#a9c7ff;">pro</span> <span style="font-size:13px;vertical-align:middle;padding:3px 9px;border-radius:999px;background-color:#1b2c4e;border:1px solid #4d73be;color:#dfbd96;font-weight:800;">v${CURRENT_PANEL_VERSION}</span>
              </div>
              <p style="margin:10px auto 0;max-width:500px;font-size:15.5px;line-height:1.65;color:#cedbf2;font-weight:600;">${subtitleHtml}</p>
            </td>
          </tr>
          ${bodyHtml}
          ${englishSummaryHtml ? `
          <tr>
            <td dir="ltr" style="padding:20px 30px;background-color:#0b0f18;border-top:1px solid #202c44;text-align:left;font-family:'Segoe UI',Inter,Arial,sans-serif;">
              ${englishSummaryHtml}
            </td>
          </tr>` : ''}
          <tr>
            <td style="padding:22px 30px;background-color:#07090e;border-top:1px solid #1e2940;text-align:center;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin-bottom:12px;">
                <tr>
                  <td style="padding:0 5px;"><a href="https://www.facebook.com/margergesplus"><img src="${CDN_BRAND_EMAIL}/tile-facebook.png" width="28" height="28" alt="Facebook" style="display:block;border-radius:7px;"></a></td>
                  <td style="padding:0 5px;"><a href="https://www.instagram.com/margergesplus"><img src="${CDN_BRAND_EMAIL}/tile-instagram.png" width="28" height="28" alt="Instagram" style="display:block;border-radius:7px;"></a></td>
                  <td style="padding:0 5px;"><a href="https://www.youtube.com/@MarGergesPlus"><img src="${CDN_BRAND_EMAIL}/tile-youtube.png" width="28" height="28" alt="YouTube" style="display:block;border-radius:7px;"></a></td>
                  <td style="padding:0 5px;"><a href="https://x.com/margergesplus"><img src="${CDN_BRAND_EMAIL}/tile-x.png" width="28" height="28" alt="X" style="display:block;border-radius:7px;"></a></td>
                  <td style="padding:0 5px;"><a href="https://www.linkedin.com/company/margergesplus"><img src="${CDN_BRAND_EMAIL}/tile-linkedin.png" width="28" height="28" alt="LinkedIn" style="display:block;border-radius:7px;"></a></td>
                  <td style="padding:0 5px;"><a href="https://github.com/margergesplus/anyheroespro"><img src="${CDN_BRAND_EMAIL}/tile-github.png" width="28" height="28" alt="GitHub" style="display:block;border-radius:7px;"></a></td>
                </tr>
              </table>
              <div style="font-size:12.5px;color:#93a5c6;line-height:1.8;">
                <img src="${CDN_SITE_EMAIL}/margergesplus-64.png" width="18" height="18" alt="" style="vertical-align:middle;border-radius:4px;margin-left:5px;">
                <strong style="color:#ffffff;">MarGerges Plus · anyheroespro</strong><br>
                <a href="https://margergesplus.com" style="color:#dfbd96;text-decoration:none;font-weight:700;">margergesplus.com</a> &nbsp;·&nbsp;
                <a href="https://margergesplus.com/terms.html" style="color:#a9c7ff;text-decoration:none;">الشروط وسياسة الاسترجاع</a> &nbsp;·&nbsp;
                <a href="https://margergesplus.com/privacy.html" style="color:#a9c7ff;text-decoration:none;">سياسة الخصوصية</a><br>
                الدعم الرسمي المباشر: <a href="mailto:${ADMIN_EMAIL}" style="color:#dce6fa;text-decoration:none;">${ADMIN_EMAIL}</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildMultipartMime({ toEmail, subject, plainText, html }) {
  const encodedSubject = `=?UTF-8?B?${utf8ToBase64(subject)}?=`;
  const plainB64 = utf8ToBase64(plainText || subject).replace(/.{1,76}/g, '$&\r\n').trim();
  const htmlB64 = utf8ToBase64(html).replace(/.{1,76}/g, '$&\r\n').trim();
  const boundary = 'ahp_themed_mail_2027';
  const mime = [
    `From: "anyheroespro - MarGerges Plus" <${ADMIN_EMAIL}>`,
    `To: <${toEmail}>`,
    `Reply-To: ${ADMIN_EMAIL}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    plainB64,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    htmlB64,
    '',
    `--${boundary}--`
  ].join('\r\n');
  return utf8ToBase64Url(mime);
}

function buildWelcomeEmailContent({ toEmail, customerName }) {
  const safeName = customerName || (toEmail || '').split('@')[0] || 'Creator';
  const subject = `مرحباً بك في سحابة anyheroespro — تم إنشاء حسابك الرسمي`;
  const plainText = `أهلاً بك ${safeName} في سحابة anyheroespro لبرنامج Adobe Premiere Pro!\nتم إنشاء حسابك المستقل (${toEmail}) بنجاح.\nاختر باقة الكريدت الشهرية من https://margergesplus.com/#pricing أو حمّل المثبّت الرسمي v${CURRENT_PANEL_VERSION} من ${OFFICIAL_INSTALL_PAGE_URL}`;
  const html = wrapWebsiteEmailShell({
    subject,
    preheader: `تم إنشاء حسابك الرسمي (${toEmail}) في سحابة anyheroespro بنجاح — اختر باقتك لاستلام مفتاح الترخيص المشفّر.`,
    badgeText: '● حساب رسمي مستقل · Official Studio Account',
    subtitleHtml: 'تم إنشاء حسابك المستقل لبرنامج <span dir="ltr" style="color:#ffffff;font-weight:800;">Adobe Premiere Pro</span>',
    bodyHtml: `
      <tr>
        <td style="padding:30px 30px 24px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.8;color:#eef3ff;">أهلاً بك <strong>${esc(safeName)}</strong> في منظومة <strong dir="ltr" style="color:#a9c7ff;">anyheroespro</strong> الرسمية!</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(168deg,#131b2e 0%,#090c13 100%);border:1.5px solid #4d73be;border-radius:18px;margin-bottom:22px;">
            <tr>
              <td width="86" valign="middle" style="padding:18px;">
                <img src="${CDN_SITE_EMAIL}/plan-pro.png" width="66" height="66" alt="" style="display:block;border-radius:16px;border:1px solid #dfbd96;">
              </td>
              <td valign="middle" style="padding:18px 8px 18px 18px;">
                <div style="font-size:12px;color:#dfbd96;font-weight:800;">حسابك المستقل والمعزول · ISOLATED STUDIO VAULT</div>
                <div dir="ltr" style="font-size:16px;font-weight:900;color:#ffffff;margin:4px 0;">${esc(toEmail)}</div>
                <div style="font-size:13px;color:#a9c7ff;">جاهز لاختيار باقة الكريدت الشهرية واستلام شهادة مفتاح التفعيل المشفّر</div>
              </td>
            </tr>
          </table>
          <div style="text-align:center;margin:20px 0 6px;">
            <a href="https://margergesplus.com/#pricing" style="display:inline-block;padding:14px 26px;background:linear-gradient(115deg,#2656d7,#3764e3);border:1px solid #6b95ff;color:#ffffff;text-decoration:none;border-radius:13px;font-weight:800;font-size:15px;margin:4px;">اختيار الباقة وطلب العضوية</a>
            <a href="${OFFICIAL_INSTALL_PAGE_URL}" style="display:inline-block;padding:14px 22px;background:#151e31;border:1px solid #4a6799;color:#dce7ff;text-decoration:none;border-radius:13px;font-weight:700;font-size:14px;margin:4px;">تحميل المثبّت الرسمي v${CURRENT_PANEL_VERSION}</a>
          </div>
        </td>
      </tr>`,
    englishSummaryHtml: `
      <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#dfbd96;text-transform:uppercase;margin-bottom:6px;">WELCOME TO ANYHEROESPRO CLOUD</div>
      <p style="margin:0;font-size:13px;line-height:1.7;color:#b4c3df;">
        Welcome <strong>${esc(safeName)}</strong>! Your isolated account (<strong>${esc(toEmail)}</strong>) is ready on <strong>margergesplus.com</strong>. Submit a monthly credit plan request anytime to receive your official website-themed HTML License Certificate upon approval.
      </p>`
  });
  return { subject, plainText, html, rawBase64Url: buildMultipartMime({ toEmail, subject, plainText, html }) };
}

function buildOrderReceivedEmailContent({ toEmail, customerName, orderId, plan, creditsRequested, amountEgp, paymentMethod, paymentRef }) {
  const safeName = customerName || (toEmail || '').split('@')[0] || 'Creator';
  const planTitle = plan?.nameEn || 'Pro';
  const planTitleAr = plan?.nameAr || planTitle;
  const planIconName = (plan?.icon || 'assets/img/plan-pro.webp').split('/').pop().replace('.webp', '.png');
  const planBadgeUrl = `${CDN_SITE_EMAIL}/${planIconName}`;
  const creditsStr = fmtNum(creditsRequested || plan?.credits || 3000);
  const priceStr = fmtNum(amountEgp || plan?.priceEgp || 500);
  const subject = `تأكيد استلام طلب عضويتك في anyheroespro (${orderId} · ${planTitle})`;
  const plainText = [
    `مرحباً ${safeName}،`,
    `تم استلام طلب عضويتك بنجاح في سحابة anyheroespro:`,
    `• رقم الطلب: ${orderId}`,
    `• الباقة المطلوبة: ${planTitleAr} (${creditsStr} Credits)`,
    `• القيمة ومرجع الدفع: ${priceStr} EGP (${paymentMethod} · ${paymentRef})`,
    `بمجرد موافقة الإدارة، ستصلك رسالة مصممة رسمية تحتوي على مفتاح الترخيص (AHP-XXXX-XXXX-XXXX-XXXX) الخاص بحسابك (${toEmail}).`,
    `— MarGerges Plus · https://margergesplus.com`
  ].join('\r\n');

  const html = wrapWebsiteEmailShell({
    subject,
    preheader: `تم تسجيل طلب العضوية (${orderId}) لباقة ${planTitle} — سيصلك مفتاح الترخيص الرسمي فور موافقة الإدارة.`,
    badgeText: '● تأكيد استلام طلب العضوية · Membership Request',
    subtitleHtml: 'تم تسجيل طلب اشتراكك في سحابة <span dir="ltr" style="color:#ffffff;font-weight:800;">anyheroespro</span> وجارٍ اعتماده',
    bodyHtml: `
      <tr>
        <td style="padding:30px 30px 24px;">
          <p style="margin:0 0 18px;font-size:16px;line-height:1.8;color:#eef3ff;">
            أهلاً بك <strong>${esc(safeName)}</strong>،<br>
            تم استلام طلب عضويتك في <strong dir="ltr" style="color:#a9c7ff;">anyheroespro</strong> بنجاح! يراجع فريق الإدارة تفاصيل التحويل الآن، وفور الموافقة ستصلك شهادة الترخيص الرسمية وبها مفتاح التفعيل المشفّر الخاص بحسابك (<strong dir="ltr">${esc(toEmail)}</strong>).
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(168deg,#131b2e 0%,#090c13 100%);border:2px solid #4d73be;border-radius:20px;overflow:hidden;margin:10px 0 24px;">
            <tr>
              <td style="padding:24px 22px;text-align:center;">
                <img src="${planBadgeUrl}" width="80" height="80" alt="${esc(planTitle)}" style="display:inline-block;border-radius:18px;border:1.5px solid #dfbd96;margin-bottom:10px;">
                <div style="font-size:11.5px;color:#dfbd96;letter-spacing:0.12em;font-weight:800;margin-bottom:6px;">رقم طلب العضوية · ORDER REFERENCE</div>
                <div dir="ltr" style="margin:4px auto 14px;padding:10px 18px;background:#05070b;border:1px solid #4a72c9;border-radius:12px;font-family:Consolas,monospace;font-size:20px;font-weight:900;color:#ffe6ba;display:inline-block;">${esc(orderId)}</div>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #24324d;padding-top:12px;">
                  <tr>
                    <td width="33%" align="center" style="padding:6px;"><div style="font-size:11.5px;color:#93a5c6;">الباقة</div><div style="font-size:14px;font-weight:800;color:#fff;margin-top:3px;">${esc(planTitleAr)}</div></td>
                    <td width="33%" align="center" style="padding:6px;border-right:1px solid #1e2a42;"><div style="font-size:11.5px;color:#93a5c6;">رصيد الباقة</div><div dir="ltr" style="font-size:14px;font-weight:900;color:#6ef2c0;margin-top:3px;">${esc(creditsStr)} Cr</div></td>
                    <td width="33%" align="center" style="padding:6px;border-right:1px solid #1e2a42;"><div style="font-size:11.5px;color:#93a5c6;">القيمة والمرجع</div><div dir="ltr" style="font-size:13.5px;font-weight:800;color:#dfbd96;margin-top:3px;">${esc(priceStr)} EGP · ${esc(paymentRef)}</div></td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <div style="text-align:center;">
            <a href="https://margergesplus.com/#account" style="display:inline-block;padding:14px 26px;background:linear-gradient(115deg,#2656d7,#3764e3);border:1px solid #6b95ff;color:#ffffff;text-decoration:none;border-radius:13px;font-weight:800;font-size:15px;">متابعة الطلب من بوابة حسابي</a>
          </div>
        </td>
      </tr>`,
    englishSummaryHtml: `
      <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#dfbd96;text-transform:uppercase;margin-bottom:6px;">MEMBERSHIP ORDER RECEIVED</div>
      <p style="margin:0;font-size:13px;line-height:1.7;color:#b4c3df;">
        Your membership request <strong>${esc(orderId)}</strong> (${esc(planTitle)} · ${esc(creditsStr)} Credits · ${esc(priceStr)} EGP) is under Admin review. Once approved, your official <code>AHP-XXXX-XXXX-XXXX-XXXX</code> License Key certificate will arrive automatically in this inbox.
      </p>`
  });
  return { subject, plainText, html, rawBase64Url: buildMultipartMime({ toEmail, subject, plainText, html }) };
}

function buildCancellationEmailContent({ toEmail, customerName, licenseKey = '', planName = '', reason = '' }) {
  const safeName = customerName || (toEmail || '').split('@')[0] || 'Creator';
  const subject = `إشعار رسمي بحالة العضوية في anyheroespro (${toEmail})`;
  const plainText = `مرحباً ${safeName}، تم إيقاف وإلغاء العضوية المرتبطة بالحساب (${toEmail})${licenseKey ? ` والترخيص (${licenseKey})` : ''} في سحابة anyheroespro. يمكنك الاشتراك في باقة جديدة في أي وقت من https://margergesplus.com/#pricing`;
  const html = wrapWebsiteEmailShell({
    subject,
    preheader: `تم إلغاء وإيقاف العضوية المرتبطة ببريدك ${toEmail} في سحابة anyheroespro.`,
    badgeText: '● إشعار إدارة العضويات · Membership Update',
    subtitleHtml: 'إشعار رسمي بحالة العضوية والترخيص · <span dir="ltr" style="color:#ffffff;">MarGerges Plus</span>',
    bodyHtml: `
      <tr>
        <td style="padding:30px 30px 24px;">
          <p style="margin:0 0 16px;font-size:16px;line-height:1.8;color:#eef3ff;">
            مرحباً <strong>${esc(safeName)}</strong>،<br>
            نحيطك علماً بأنه قد تم إلغاء وإيقاف العضوية المرتبطة ببريدك الإلكتروني (<strong dir="ltr">${esc(toEmail)}</strong>)${licenseKey ? ` ومفتاح الترخيص (<code dir="ltr" style="color:#ffb4be;font-weight:800;">${esc(licenseKey)}</code>)` : ''} من قِبل إدارة <strong dir="ltr" style="color:#a9c7ff;">anyheroespro</strong>.
          </p>
          ${reason ? `<div style="padding:14px 18px;background:#1d1116;border:1px solid #8a2c3f;border-radius:14px;color:#ffd9e0;font-size:14px;margin-bottom:18px;"><strong>ملاحظة الإدارة:</strong> ${esc(reason)}</div>` : ''}
          <p style="margin:0 0 22px;font-size:14.5px;line-height:1.75;color:#c3d0ea;">إذا رغبت في تفعيل اشتراك جديد في أي وقت، يمكنك اختيار الباقة المناسبة من الموقع الرسمي أو التواصل معنا مباشرة عبر البريد الرسمي.</p>
          <div style="text-align:center;">
            <a href="https://margergesplus.com/#pricing" style="display:inline-block;padding:13px 26px;background:linear-gradient(115deg,#2656d7,#3764e3);border:1px solid #6b95ff;color:#ffffff;text-decoration:none;border-radius:13px;font-weight:800;font-size:15px;">⚡ استعراض باقات الاشتراك</a>
          </div>
        </td>
      </tr>`,
    englishSummaryHtml: `
      <p style="margin:0;font-size:13px;line-height:1.7;color:#b4c3df;">
        Your <strong>anyheroespro</strong> membership (${esc(planName || 'Subscription')}${licenseKey ? ` · ${esc(licenseKey)}` : ''}) for <strong>${esc(toEmail)}</strong> has been cancelled by Admin. You can activate a new subscription anytime on <a href="https://margergesplus.com/#pricing" style="color:#dfbd96;">margergesplus.com</a>.
      </p>`
  });
  return { subject, plainText, html, rawBase64Url: buildMultipartMime({ toEmail, subject, plainText, html }) };
}

function buildLicenseEmailContent({ toEmail, customerName, plan, licenseKey, creditsBalance, expiresAt, maxDevices }) {
  const safeName = customerName || (toEmail || '').split('@')[0] || 'Creator';
  const planTitle = plan?.nameEn || 'Pro';
  const planTitleAr = plan?.nameAr || planTitle;
  const expDate = fmtDate(expiresAt);
  const devCount = Number(maxDevices) || plan?.maxDevices || 1;
  const creditsStr = fmtNum(creditsBalance);
  const planIconName = (plan?.icon || 'assets/img/plan-pro.webp').split('/').pop().replace('.webp', '.png');
  const planBadgeUrl = `${CDN_SITE_EMAIL}/${planIconName}`;
  const step1Img = `${CDN_SITE_EMAIL}/onboard-register.png`;
  const step2Img = `${CDN_SITE_EMAIL}/onboard-install.png`;
  const step3Img = `${CDN_SITE_EMAIL}/onboard-activate.png`;
  const subject = `مفتاح ترخيصك الرسمي في anyheroespro (${planTitle} · ${creditsStr} Cr)`;

  const plainText = [
    `مرحباً ${safeName}،`,
    '',
    `رسالة رسمية من إدارة anyheroespro — MarGerges Plus (${ADMIN_EMAIL})`,
    `تمت الموافقة على عضويتك وإصدار مفتاح الترخيص الرسمي الخاص بحسابك في إضافة anyheroespro لبرنامج Adobe Premiere Pro.`,
    '',
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `مفتاح الترخيص الرسمي (انسخه وأضفه بنفسك داخل الإضافة):`,
    `   ${licenseKey}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `• الحساب المربوط بالترخيص: ${toEmail}`,
    `• الباقة المفعّلة: ${planTitleAr}`,
    `• رصيد الـ Credits المتاح: ${creditsStr} Credits`,
    `• عدد الأجهزة المسموحة: ${devCount} جهاز مونتاج`,
    `• صالح حتى: ${expDate}`,
    '',
    `خطوات تفعيل البليجن بنفسك داخل Adobe Premiere Pro:`,
    `1) حمّل المثبّت الرسمي v${CURRENT_PANEL_VERSION} من الموقع الرسمي: ${OFFICIAL_INSTALL_PAGE_URL}`,
    `2) افتح Adobe Premiere Pro ← Window ← Extensions ← anyheroespro`,
    `3) سجّل الدخول إلى حسابك الشخصي بنفس إيميلك (${toEmail}) أو عبر مصادقة Google الرسمية.`,
    `4) الصق مفتاح الترخيص (${licenseKey}) بنفسك في خانة التفعيل داخل الإضافة واضغط «تفعيل الترخيص» لفتح كافة المحركات وعداد الكريدت فوراً.`,
    '',
    `مع خالص التحية،`,
    `فريق anyheroespro · MarGerges Plus`,
    `https://margergesplus.com | ${ADMIN_EMAIL}`
  ].join('\r\n');

  const html = wrapWebsiteEmailShell({
    subject,
    preheader: `مفتاح ترخيصك الرسمي في anyheroespro (${licenseKey}) جاهز — سجّل دخولك داخل Premiere Pro وأضف المفتاح بنفسك للتفعيل الفوري.`,
    badgeText: '✓ ترخيص رسمي معتمد · Official License Certificate',
    subtitleHtml: 'شهادة تفعيل الاشتراك الرسمي لبرنامج <span dir="ltr" style="color:#ffffff;font-weight:800;">Adobe Premiere Pro</span>',
    bodyHtml: `
          <tr>
            <td style="padding:30px 30px 10px;">
              <p style="margin:0 0 18px;font-size:16px;line-height:1.8;color:#eef3ff;">
                أهلاً بك <strong>${esc(safeName)}</strong>،<br>
                يسعد فريق <strong dir="ltr" style="color:#dfbd96;">MarGerges Plus</strong> إبلاغك بالموافقة على عضويتك وتفعيل باقتك الرسمية في <strong dir="ltr" style="color:#a9c7ff;">anyheroespro</strong>. مفتاح الترخيص أدناه صُمّم وخُصّص حصرياً لحسابك الشخصي (<strong dir="ltr" style="color:#ffffff;">${esc(toEmail)}</strong>):
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(168deg,#131b2e 0%,#090c13 100%);border:2px solid #dfbd96;border-radius:20px;overflow:hidden;margin:10px 0 24px;">
                <tr>
                  <td style="padding:24px 22px;text-align:center;">
                    <img src="${planBadgeUrl}" width="88" height="88" alt="${esc(planTitle)}" style="display:inline-block;border-radius:20px;border:1.5px solid #dfbd96;margin-bottom:10px;">
                    <div style="font-size:11.5px;color:#dfbd96;letter-spacing:0.14em;font-weight:800;text-transform:uppercase;margin-bottom:8px;">
                      مفتاح الترخيص الخاص بك · YOUR LICENSE KEY
                    </div>

                    <div dir="ltr" style="margin:6px auto 12px;padding:14px 20px;background-color:#05070b;border:1.5px dashed #6b93e8;border-radius:14px;font-family:'JetBrains Mono','Consolas','Courier New',monospace;font-size:23px;font-weight:900;letter-spacing:0.08em;color:#ffe6ba;display:inline-block;user-select:all;">
                      ${esc(licenseKey)}
                    </div>

                    <div style="font-size:13px;color:#a9c7ff;font-weight:700;margin-bottom:16px;">
                      انسخ هذا المفتاح وأضفه بنفسك داخل الإضافة بعد تسجيل الدخول بحسابك (Google أو بريدك الشخصي)
                    </div>

                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #24324d;padding-top:14px;">
                      <tr>
                        <td width="25%" align="center" style="padding:8px 4px;">
                          <div style="font-size:11.5px;color:#93a5c6;">الباقة</div>
                          <div style="font-size:14px;font-weight:800;color:#ffffff;margin-top:3px;">${esc(planTitleAr)}</div>
                        </td>
                        <td width="25%" align="center" style="padding:8px 4px;border-right:1px solid #1e2a42;">
                          <div style="font-size:11.5px;color:#93a5c6;">رصيد الكريدت</div>
                          <div dir="ltr" style="font-size:14px;font-weight:900;color:#6ef2c0;margin-top:3px;">${esc(creditsStr)} Cr</div>
                        </td>
                        <td width="25%" align="center" style="padding:8px 4px;border-right:1px solid #1e2a42;">
                          <div style="font-size:11.5px;color:#93a5c6;">عدد الأجهزة</div>
                          <div style="font-size:14px;font-weight:800;color:#ffffff;margin-top:3px;">${devCount} ${devCount > 1 ? 'أجهزة' : 'جهاز'}</div>
                        </td>
                        <td width="25%" align="center" style="padding:8px 4px;border-right:1px solid #1e2a42;">
                          <div style="font-size:11.5px;color:#93a5c6;">صالح حتى</div>
                          <div dir="ltr" style="font-size:13.5px;font-weight:800;color:#dfbd96;margin-top:3px;">${esc(expDate)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:0 30px 24px;">
              <div style="font-size:12px;color:#dfbd96;font-weight:800;letter-spacing:0.08em;margin-bottom:6px;">٠٩ / ثلاث خطوات وتبقى شغّال</div>
              <h2 style="margin:0 0 16px;font-size:19px;color:#ffffff;">كيف تفعّل البليجن بنفسك داخل Adobe Premiere Pro:</h2>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#121827;border:1px solid #293959;border-radius:16px;margin-bottom:12px;overflow:hidden;">
                <tr>
                  <td width="128" valign="middle" style="padding:12px;">
                    <img src="${step2Img}" width="116" height="65" alt="Step 1" style="display:block;border-radius:10px;border:1px solid #384e78;object-fit:cover;">
                  </td>
                  <td valign="middle" style="padding:12px 6px 12px 16px;">
                    <div style="font-size:11.5px;color:#dfbd96;font-weight:800;">الخطوة ١ · التحميل والتثبيت التلقائي</div>
                    <div style="font-size:14px;color:#e3ecff;line-height:1.65;margin-top:2px;">حمّل المثبّت الرسمي <strong dir="ltr">v${CURRENT_PANEL_VERSION}</strong> وفك الضغط وشغّل <code dir="ltr" style="color:#a9c7ff;">install.ps1</code> (ويندوز) أو <code dir="ltr" style="color:#a9c7ff;">install.sh</code> (ماك).</div>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#121827;border:1px solid #293959;border-radius:16px;margin-bottom:12px;overflow:hidden;">
                <tr>
                  <td width="128" valign="middle" style="padding:12px;">
                    <img src="${step1Img}" width="116" height="65" alt="Step 2" style="display:block;border-radius:10px;border:1px solid #384e78;object-fit:cover;">
                  </td>
                  <td valign="middle" style="padding:12px 6px 12px 16px;">
                    <div style="font-size:11.5px;color:#dfbd96;font-weight:800;">الخطوة ٢ · تسجيل الدخول لحسابك داخل الإضافة</div>
                    <div style="font-size:14px;color:#e3ecff;line-height:1.65;margin-top:2px;">افتح <strong dir="ltr" style="color:#fff;">Window → Extensions → anyheroespro</strong> وسجّل الدخول بحسابك في <strong>Google</strong> أو إيميلك الشخصي (<span dir="ltr" style="color:#a9c7ff;">${esc(toEmail)}</span>).</div>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#121827;border:1.5px solid #4a72c9;border-radius:16px;margin-bottom:20px;overflow:hidden;">
                <tr>
                  <td width="128" valign="middle" style="padding:12px;">
                    <img src="${step3Img}" width="116" height="65" alt="Step 3" style="display:block;border-radius:10px;border:1px solid #dfbd96;object-fit:cover;">
                  </td>
                  <td valign="middle" style="padding:12px 6px 12px 16px;">
                    <div style="font-size:11.5px;color:#6ef2c0;font-weight:800;">الخطوة ٣ · لصق مفتاح الترخيص والتفعيل الفوري</div>
                    <div style="font-size:14px;color:#e3ecff;line-height:1.65;margin-top:2px;">الصق مفتاح الترخيص (<strong dir="ltr" style="color:#ffe6ba;">${esc(licenseKey)}</strong>) بنفسك في خانة الترخيص واضغط <strong>تفعيل</strong> لتُفتح لك كل المحركات وبوابة الذكاء الاصطناعي فوراً!</div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin:26px 0 10px;">
                <a href="${OFFICIAL_INSTALL_PAGE_URL}" style="display:inline-block;padding:14px 28px;background:linear-gradient(115deg,#2656d7,#3764e3);border:1px solid #6b95ff;color:#ffffff;text-decoration:none;border-radius:13px;font-weight:800;font-size:15px;margin:5px;">تحميل مثبّت البليجن الرسمي v${CURRENT_PANEL_VERSION} (Win &amp; Mac)</a>
                <a href="https://margergesplus.com/#account" style="display:inline-block;padding:14px 24px;background:linear-gradient(135deg,#826750,#b08d6a 55%,#e3c9a6);color:#140f08;text-decoration:none;border-radius:13px;font-weight:800;font-size:14.5px;margin:5px;">بوابة حسابي وأرشيف العمليات</a>
              </div>
            </td>
          </tr>`,
    englishSummaryHtml: `
      <div style="font-size:11px;font-weight:800;letter-spacing:0.1em;color:#dfbd96;text-transform:uppercase;margin-bottom:6px;">ENGLISH ACTIVATION SUMMARY</div>
      <p style="margin:0;font-size:13px;line-height:1.7;color:#b4c3df;">
        1. Install <strong>anyheroespro v${CURRENT_PANEL_VERSION}</strong> and open <em>Window → Extensions → anyheroespro</em> in Adobe Premiere Pro.<br>
        2. Sign in to your personal account (<strong style="color:#fff;">${esc(toEmail)}</strong>) via <strong>Google Auth</strong> or <strong>Email &amp; Password</strong>.<br>
        3. Copy &amp; paste your License Key <strong style="color:#ffe6ba;font-family:Consolas,monospace;">${esc(licenseKey)}</strong> manually into the activation field to unlock all 5 tabs, 22-tool 3D Studio, and ${esc(creditsStr)} cloud credits across up to ${devCount} workstation(s).
      </p>`
  });

  return { subject, plainText, html, rawBase64Url: buildMultipartMime({ toEmail, subject, plainText, html }) };
}

/**
 * Guaranteed Website-Themed HTML Email Dispatcher (Zero Plain-Text Fallback):
 * 1) Uses cached Admin Gmail OAuth API (`gmail.send`) when available.
 * 2) Dispatches 24/7 via deployed Workspace Cloud HTML Mailer (`CLOUD_HTML_MAILER_URL`) verified by Firebase JWT.
 * 3) If interactive Admin action and cloud mailer is blocked, prompts fresh Gmail OAuth once to send pure multipart HTML.
 * Never degrades to plain-text `?view=cm&body=...` compose URLs.
 */
async function dispatchWebsiteThemedHtmlEmail({ eventType, toEmail, built, orderId = '', notifyAdmin = false, interactive = false, userForToken = null }) {
  const target = String(toEmail || '').trim().toLowerCase();
  if (!target || !built?.html) return { ok: false, channel: 'none', error: 'MISSING_EMAIL_PAYLOAD' };

  const tryGmailApi = async (token) => {
    if (!token || !built.rawBase64Url) return null;
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ raw: built.rawBase64Url })
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      return { ok: true, channel: 'gmail_api_html', messageId: data.id || '' };
    }
    if (res.status === 401 || res.status === 403) {
      try { sessionStorage.removeItem(GMAIL_TOKEN_STORAGE_KEY); } catch {}
    }
    return null;
  };

  if (isFounderAdmin()) {
    const cachedTok = getCachedGmailToken();
    const viaCached = await tryGmailApi(cachedTok).catch(() => null);
    if (viaCached?.ok) return viaCached;
  }

  // Primary 24/7 Cloud HTML Mailer (works for Subscriber signups/orders AND Admin approvals without popups!)
  const mailerUrl = String(sysConfig?.mailerEndpoint || CLOUD_HTML_MAILER_URL || '').trim();
  const tokenSource = userForToken || currentUser;
  if (mailerUrl && tokenSource && typeof tokenSource.getIdToken === 'function') {
    try {
      const idToken = await tokenSource.getIdToken();
      const resp = await fetch(mailerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          eventType,
          toEmail: target,
          subject: built.subject,
          plainText: built.plainText,
          html: armorEmailHtmlEntities(built.html),
          orderId,
          notifyAdmin,
          idToken
        })
      });
      if (resp.ok) {
        const json = await resp.json().catch(() => ({}));
        if (json && json.ok) {
          return { ok: true, channel: json.channel || 'workspace_html_mailer' };
        }
      }
    } catch {}
  }

  if (interactive && isFounderAdmin()) {
    try {
      const freshTok = await connectAdminGmailSender();
      const viaFresh = await tryGmailApi(freshTok);
      if (viaFresh?.ok) return viaFresh;
    } catch {}
  }

  return { ok: false, channel: 'pending_retry' };
}

async function sendWelcomeHtmlEmail({ toEmail, customerName, userForToken = null }) {
  const built = buildWelcomeEmailContent({ toEmail, customerName });
  return dispatchWebsiteThemedHtmlEmail({
    eventType: 'welcome',
    toEmail,
    built,
    interactive: false,
    userForToken
  });
}

async function sendOrderReceivedHtmlEmail(order, userForToken = null) {
  const plan = PLANS[order?.planId] || PLANS.pro;
  const built = buildOrderReceivedEmailContent({
    toEmail: order.email,
    customerName: order.customerName,
    orderId: order.orderId,
    plan,
    creditsRequested: order.creditsRequested,
    amountEgp: order.amountEgp,
    paymentMethod: payMethodLabel(order.paymentMethod),
    paymentRef: order.paymentRef
  });
  return dispatchWebsiteThemedHtmlEmail({
    eventType: 'order_received',
    toEmail: order.email,
    built,
    orderId: order.orderId,
    notifyAdmin: true,
    interactive: false,
    userForToken
  });
}

async function sendLicenseEmailToSubscriber(payload, { interactive = true } = {}) {
  const toEmail = String(payload?.toEmail || '').trim().toLowerCase();
  if (!toEmail) return { ok: false, channel: 'none', error: 'MISSING_EMAIL' };
  const built = buildLicenseEmailContent({ ...payload, toEmail });
  return dispatchWebsiteThemedHtmlEmail({
    eventType: 'license_approved',
    toEmail,
    built,
    interactive
  });
}

async function sendCancellationEmailToSubscriber(payload, { interactive = false } = {}) {
  const toEmail = String(payload?.toEmail || '').trim().toLowerCase();
  if (!toEmail) return { ok: false, channel: 'none', error: 'MISSING_EMAIL' };
  const built = buildCancellationEmailContent({ ...payload, toEmail });
  return dispatchWebsiteThemedHtmlEmail({
    eventType: 'membership_cancelled',
    toEmail,
    built,
    interactive
  });
}

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

let currentUser = null;
let userProfile = null;
let userLicense = null;
let userOrders = [];
let userLedger = [];
let sysConfig = { ...DEFAULT_SYSTEM_CONFIG };
let selectedCheckoutPlan = 'pro';
let unsubProfile = null;
let unsubLicense = null;
let unsubOrders = null;
let unsubLedger = null;

// Admin state
let adminOrders = [];
let adminLicenses = [];
let adminUsers = [];
let adminLedger = [];
let adminTickets = [];
let adminAuditLogs = [];
let unsubAdminOrders = null;
let unsubAdminLicenses = null;
let unsubAdminUsers = null;
let unsubAdminLedger = null;
let unsubAdminTickets = null;
let unsubAdminAudit = null;
let adminSearchQuery = '';
let adminOpsFilter = 'all';
let adminOpsSearch = '';
let adminAuditFilter = 'all';
let adminAuditSearch = '';
let lastIssuedText = '';
let adminGatewayDoc = null;
let adminGatewayDecrypted = {};
let userTickets = [];
let unsubUserTickets = null;

function statusLabel(st) {
  const s = String(st || 'none').toLowerCase();
  const map = {
    active: tr('نشط ومفعّل', 'Active'),
    approved: tr('معتمد ومفعّل', 'Approved'),
    pending: tr('قيد المراجعة', 'Pending'),
    suspended: tr('موقوف مؤقتاً', 'Suspended'),
    cancelled: tr('عضوية ملغاة', 'Cancelled'),
    deleted: tr('تم المسح النهائي', 'Deleted'),
    rejected: tr('مرفوض', 'Rejected'),
    expired: tr('منتهي', 'Expired'),
    succeeded: tr('✓ ناجحة', '✓ Succeeded'),
    running: tr('⏳ قيد التنفيذ', '⏳ Running'),
    failed_refunded: tr('↩ فشلت · رُدّ الكريدت فوراً', '↩ Failed · Auto-Refunded'),
    none: tr('غير مفعّل', 'Inactive')
  };
  return map[s] || st;
}

async function logAdminAudit({
  category = 'admin',
  action = 'admin_action',
  actorEmail = '',
  actorRole = '',
  targetEmail = '',
  targetUid = '',
  licenseKey = '',
  orderId = '',
  summaryAr = '',
  summaryEn = '',
  meta = {}
} = {}) {
  if (!currentUser) return null;
  const auditId = randomId('AUD');
  const nowIso = new Date().toISOString();
  const record = {
    auditId,
    actorUid: currentUser.uid,
    actorEmail: String(actorEmail || currentUser.email || '').toLowerCase(),
    actorRole: String(actorRole || (isFounderAdmin() ? 'admin' : 'subscriber')),
    category: String(category),
    action: String(action),
    targetEmail: String(targetEmail || '').toLowerCase(),
    targetUid: String(targetUid || ''),
    licenseKey: String(licenseKey || ''),
    orderId: String(orderId || ''),
    summaryAr: String(summaryAr || summaryEn || action).slice(0, 500),
    summaryEn: String(summaryEn || summaryAr || action).slice(0, 500),
    meta: meta && typeof meta === 'object' ? meta : {},
    createdAt: nowIso
  };
  try {
    await setDoc(doc(db, 'admin_audit_log', auditId), record);
  } catch {}
  return record;
}

function orderTypeLabel(tp) {
  const map = {
    new_subscription: tr('اشتراك جديد', 'New Subscription'),
    recharge: tr('إعادة شحن كريدت', 'Credit Recharge'),
    upgrade: tr('ترقية الباقة', 'Plan Upgrade')
  };
  return map[tp] || tp;
}

function payMethodLabel(pm) {
  const map = {
    instapay: tr('إنستاباي (InstaPay)', 'InstaPay'),
    vodafone_cash: tr('فودافون كاش / محفظة', 'Vodafone Cash / Wallet'),
    bank_transfer: tr('تحويل بنكي / دولي', 'Bank / Global Transfer')
  };
  return map[pm] || pm;
}

function syncLangToggleButtons() {
  const nextLabel = isAr() ? 'English' : 'العربية';
  document.querySelectorAll('[data-ahp-modal-lang]').forEach((b) => {
    b.textContent = `🌐 ${nextLabel}`;
  });
}

function cleanupUserListeners() {
  [unsubProfile, unsubLicense, unsubOrders, unsubLedger, unsubUserTickets].forEach((fn) => { if (typeof fn === 'function') fn(); });
  unsubProfile = unsubLicense = unsubOrders = unsubLedger = unsubUserTickets = null;
}

function cleanupAdminListeners() {
  [unsubAdminOrders, unsubAdminLicenses, unsubAdminUsers, unsubAdminLedger, unsubAdminTickets, unsubAdminAudit].forEach((fn) => { if (typeof fn === 'function') fn(); });
  unsubAdminOrders = unsubAdminLicenses = unsubAdminUsers = unsubAdminLedger = unsubAdminTickets = unsubAdminAudit = null;
}

const isFounderAdmin = () => Boolean(
  currentUser &&
  currentUser.email &&
  currentUser.email.toLowerCase() === ADMIN_EMAIL &&
  currentUser.emailVerified
);

async function loadPublicConfig() {
  try {
    const snap = await getDoc(doc(db, 'system_config', 'commercial'));
    if (snap.exists()) {
      sysConfig = Object.assign({}, DEFAULT_SYSTEM_CONFIG, snap.data());
    }
  } catch {}
}

async function seedCatalogIfAdmin() {
  if (!isFounderAdmin()) return;
  try {
    const cfgRef = doc(db, 'system_config', 'commercial');
    const cfgSnap = await getDoc(cfgRef);
    const batch = writeBatch(db);
    for (const p of Object.values(PLANS)) {
      batch.set(doc(db, 'plans', p.id), Object.assign({}, p, { updatedAt: new Date().toISOString() }), { merge: true });
    }
    if (!cfgSnap.exists()) {
      batch.set(cfgRef, Object.assign({}, DEFAULT_SYSTEM_CONFIG, { updatedAt: new Date().toISOString() }));
    }
    await batch.commit();
  } catch (e) {
    console.warn('[anyheroespro admin seed]', e.message);
  }
}

/* ───────────────────────── DOM Injection for Modals ───────────────────────── */
function ensureModals() {
  if (document.getElementById('ahpPortalModal')) return;
  const host = document.querySelector('.ahp-site') || document.body;
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="ahp-saas-backdrop" id="ahpPortalModal" role="dialog" aria-modal="true" aria-labelledby="ahpPortalTitle" hidden>
      <div class="ahp-saas-dialog">
        <header class="ahp-saas-head">
          <div class="ahp-saas-head__title">
            <span class="ahp-saas-kicker" id="ahpPortalKicker">ANYHEROESPRO CLOUD</span>
            <h2 id="ahpPortalTitle">Subscription &amp; License Vault</h2>
          </div>
          <div class="ahp-saas-head__actions">
            <button type="button" class="btn small ahp-modal-lang-btn" data-ahp-modal-lang>🌐 العربية</button>
            <button type="button" class="btn small" id="ahpOpenAdminFromPortal" hidden>Admin Control</button>
            <button type="button" class="btn small" id="ahpSignOutBtn" hidden>Sign out</button>
            <button type="button" class="ahp-saas-close" id="ahpPortalClose" aria-label="Close">×</button>
          </div>
        </header>
        <div class="ahp-saas-body" id="ahpPortalBody"></div>
      </div>
    </div>

    <div class="ahp-saas-backdrop" id="ahpAdminModal" role="dialog" aria-modal="true" aria-labelledby="ahpAdminTitle" hidden>
      <div class="ahp-saas-dialog ahp-saas-dialog--wide">
        <header class="ahp-saas-head">
          <div class="ahp-saas-head__title">
            <span class="ahp-saas-kicker" id="ahpAdminKicker">EXECUTIVE ADMIN · FIREBASE BLAZE</span>
            <h2 id="ahpAdminTitle">anyheroespro Control Center</h2>
          </div>
          <div class="ahp-saas-head__actions">
            <span class="ahp-admin-pill" dir="ltr">${esc(ADMIN_EMAIL)}</span>
            <button type="button" class="btn small ahp-modal-lang-btn" data-ahp-modal-lang>🌐 العربية</button>
            <button type="button" class="btn small" id="ahpConnectGmailBtn" title="Gmail Auto-Sender">✉️ Gmail Auto-Send</button>
            <button type="button" class="btn small" id="ahpBackToPortalBtn">My Account</button>
            <button type="button" class="ahp-saas-close" id="ahpAdminClose" aria-label="Close">×</button>
          </div>
        </header>
        <nav class="ahp-saas-tabs" id="ahpAdminTabs">
          <button type="button" data-admin-tab="orders" aria-pressed="true"></button>
          <button type="button" data-admin-tab="operations" aria-pressed="false"></button>
          <button type="button" data-admin-tab="analytics" aria-pressed="false"></button>
          <button type="button" data-admin-tab="issue" aria-pressed="false"></button>
          <button type="button" data-admin-tab="licenses" aria-pressed="false"></button>
          <button type="button" data-admin-tab="audit" aria-pressed="false"></button>
          <button type="button" data-admin-tab="support" aria-pressed="false"></button>
          <button type="button" data-admin-tab="gateway" aria-pressed="false"></button>
          <button type="button" data-admin-tab="settings" aria-pressed="false"></button>
        </nav>
        <div class="ahp-saas-body" id="ahpAdminBody"></div>
      </div>
    </div>
  `;
  host.append(...wrap.children);

  document.getElementById('ahpPortalClose').addEventListener('click', () => closePortal());
  document.getElementById('ahpAdminClose').addEventListener('click', () => closeAdmin());
  document.getElementById('ahpPortalModal').addEventListener('click', (e) => { if (e.target.id === 'ahpPortalModal') closePortal(); });
  document.getElementById('ahpAdminModal').addEventListener('click', (e) => { if (e.target.id === 'ahpAdminModal') closeAdmin(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!document.getElementById('ahpAdminModal').hidden) closeAdmin();
      else if (!document.getElementById('ahpPortalModal').hidden) closePortal();
    }
  });
  document.getElementById('ahpSignOutBtn').addEventListener('click', async () => {
    await signOut(auth);
    renderPortal();
  });
  document.getElementById('ahpOpenAdminFromPortal').addEventListener('click', () => {
    closePortal();
    openAdmin();
  });
  document.getElementById('ahpBackToPortalBtn').addEventListener('click', () => {
    closeAdmin();
    openPortal();
  });
  document.getElementById('ahpConnectGmailBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const tok = await connectAdminGmailSender();
      btn.textContent = tok ? tr('✓ الإرسال التلقائي مفعل', '✓ Auto-Email Active') : tr('✉️ تفعيل إرسال Gmail', '✉️ Enable Gmail Send');
    } catch {}
    btn.disabled = false;
  });
  document.querySelectorAll('[data-ahp-modal-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('langBtn')?.click();
    });
  });
  document.querySelectorAll('#ahpAdminTabs [data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#ahpAdminTabs [data-admin-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      renderAdminBody();
    });
  });
}

function updateMastheadButtons() {
  const accBtn = document.getElementById('ahpAccountBtn');
  const admBtn = document.getElementById('ahpAdminNavBtn');
  const founder = isFounderAdmin();
  if (accBtn) {
    const labelSpan = accBtn.querySelector('span');
    if (currentUser) {
      if (founder) {
        if (labelSpan) labelSpan.textContent = tr('👑 أدمن · ∞ كريدت', '👑 Admin · ∞ Cr');
      } else {
        const bal = userLicense ? userLicense.creditsBalance : (userProfile?.creditsBalance ?? 0);
        const planLabel = userLicense ? (PLANS[userLicense.planId]?.nameEn || userLicense.planName) : tr('حسابي', 'Account');
        if (labelSpan) labelSpan.textContent = `${planLabel} · ${fmtNum(bal)} Cr`;
      }
      accBtn.classList.add('is-authed');
    } else {
      if (labelSpan) labelSpan.textContent = tr('دخول / اشتراك', 'Sign In · Plans');
      accBtn.classList.remove('is-authed');
    }
  }
  if (admBtn) {
    admBtn.hidden = !founder;
    admBtn.style.display = founder ? '' : 'none';
    const s = admBtn.querySelector('span');
    if (s) s.textContent = tr('لوحة الأدمن', 'Admin Panel');
  }
}

/* ───────────────────────── Customer Portal Rendering ───────────────────────── */
let activePortalTab = 'overview';
let authMode = 'signin';
let revealKey = false;

export function openPortal(planId = '', tab = '') {
  ensureModals();
  if (planId && PLANS[planId]) {
    selectedCheckoutPlan = planId;
    activePortalTab = currentUser ? 'checkout' : 'overview';
  } else if (tab) {
    activePortalTab = tab;
  }
  document.getElementById('ahpPortalModal').hidden = false;
  renderPortal();
}

function closePortal() {
  const m = document.getElementById('ahpPortalModal');
  if (m) m.hidden = true;
}

function renderPortal() {
  ensureModals();
  const modal = document.getElementById('ahpPortalModal');
  if (!modal || modal.hidden) return;
  modal.dir = isAr() ? 'rtl' : 'ltr';
  syncLangToggleButtons();
  const pk = document.getElementById('ahpPortalKicker');
  if (pk) pk.textContent = tr('سحابة ANYHEROESPRO الرسمية', 'ANYHEROESPRO CLOUD');
  document.getElementById('ahpPortalTitle').textContent = currentUser
    ? tr('بوابة الاشتراك والتراخيص والـ Credits', 'Subscription, License & Credits Portal')
    : tr('تسجيل الدخول وتفعيل اشتراك anyheroespro', 'Sign In to anyheroespro Cloud');
  document.getElementById('ahpSignOutBtn').hidden = !currentUser;
  document.getElementById('ahpSignOutBtn').textContent = tr('تسجيل خروج', 'Sign out');
  const admJump = document.getElementById('ahpOpenAdminFromPortal');
  admJump.hidden = !isFounderAdmin();
  admJump.textContent = tr('لوحة تحكم الأدمن ⚡', 'Admin Control ⚡');

  const body = document.getElementById('ahpPortalBody');
  if (!currentUser) {
    const plan = PLANS[selectedCheckoutPlan] || PLANS.pro;
    body.innerHTML = `
      <div class="ahp-auth-grid">
        <div class="ahp-auth-card">
          <div class="ahp-auth-switch" role="tablist">
            <button type="button" data-auth-mode="signin" aria-pressed="${authMode === 'signin'}">${tr('تسجيل الدخول', 'Sign In')}</button>
            <button type="button" data-auth-mode="signup" aria-pressed="${authMode === 'signup'}">${tr('إنشاء حساب جديد', 'Create Account')}</button>
          </div>
          <button type="button" class="ahp-google-btn" id="ahpGoogleLoginBtn">
            <span class="ahp-google-g-badge">${GOOGLE_G_SVG}</span>
            <span>${tr('المتابعة السريعة بحساب Google', 'Continue with Google')}</span>
          </button>
          <div class="ahp-auth-sep"><span>${tr('أو بالبريد الإلكتروني', 'or with email')}</span></div>
          <form id="ahpEmailAuthForm" class="ahp-saas-form">
            ${authMode === 'signup' ? `
              <label>${tr('الاسم أو اسم الاستوديو', 'Full Name or Studio')}
                <input type="text" name="displayName" required placeholder="${tr('مثال: استوديو مينا للمونتاج', 'e.g. Mina Post Studio')}">
              </label>
            ` : ''}
            <label>${tr('البريد الإلكتروني', 'Email Address')}
              <input type="email" name="email" dir="ltr" required placeholder="editor@studio.com">
            </label>
            <label>${tr('كلمة المرور', 'Password')}
              <input type="password" name="password" dir="ltr" minlength="6" required placeholder="••••••••">
            </label>
            <button type="submit" class="btn btn--primary" style="width:100%">
              ${authMode === 'signup' ? tr('إنشاء الحساب والمتابعة', 'Create Account & Continue') : tr('دخول إلى حسابي', 'Sign In')}
            </button>
            ${authMode === 'signin' ? `<button type="button" class="text-link" id="ahpResetPwBtn">${tr('نسيت كلمة المرور؟ إرسال رابط استعادة', 'Forgot password? Send reset link')}</button>` : ''}
            <p class="ahp-saas-msg" id="ahpAuthMsg" role="status"></p>
          </form>
        </div>
        <div class="ahp-auth-preview">
          <img src="${esc(resolveAssetUrl(plan.icon))}" alt="" width="136" height="136">
          <span class="ahp-plan-chip">${esc(isAr() ? plan.nameAr : plan.nameEn)}</span>
          <h3>${fmtNum(plan.credits)} ${tr('كريدت شهرياً', 'Credits / month')}</h3>
          <p class="ahp-price-tag"><strong>${plan.priceEgp} ${tr('ج.م', 'EGP')}</strong> <small>(~$${plan.priceUsd} USD / ${tr('شهر', 'mo')})</small></p>
          <ul class="ahp-mini-list">
            <li>${tr('مفتاح ترخيص فوري مربوط بقاعدة بيانات Firebase لتفعيل بليجن Premiere Pro', 'Cryptographic License Key synced live with Premiere Pro plugin')}</li>
            <li>${tr('عداد Credits لحظي متزامن بين الموقع والبليجن مع إمكانية إعادة الشحن في أي وقت', 'Real-time credit meter synced across website & Premiere Pro, rechargeable anytime')}</li>
            <li>${tr(`يدعم حتى ${plan.maxDevices} جهاز مونتاج نشط`, `Up to ${plan.maxDevices} active editing workstation(s)`)}</li>
          </ul>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-auth-mode]').forEach((b) => b.addEventListener('click', () => {
      authMode = b.dataset.authMode;
      renderPortal();
    }));
    document.getElementById('ahpGoogleLoginBtn').addEventListener('click', async () => {
      const msg = document.getElementById('ahpAuthMsg');
      msg.textContent = tr('جاري فتح نافذة Google…', 'Opening Google Sign-In…');
      try {
        if (googleProvider && !googleProvider._ahpMailScopeAdded) {
          googleProvider.addScope('https://www.googleapis.com/auth/gmail.send');
          googleProvider._ahpMailScopeAdded = true;
        }
        const res = await signInWithPopup(auth, googleProvider);
        const cred = GoogleAuthProvider.credentialFromResult(res);
        if (cred?.accessToken && res.user?.email?.toLowerCase() === ADMIN_EMAIL) {
          setCachedGmailToken(cred.accessToken);
        }
      } catch (err) {
        msg.textContent = err.message || 'Sign-in failed';
      }
    });
    document.getElementById('ahpResetPwBtn')?.addEventListener('click', async () => {
      const email = body.querySelector('input[name="email"]')?.value?.trim();
      const msg = document.getElementById('ahpAuthMsg');
      if (!email) { msg.textContent = tr('اكتب بريدك الإلكتروني أولاً.', 'Enter your email address first.'); return; }
      try {
        await sendPasswordResetEmail(auth, email);
        msg.textContent = tr('✓ تم إرسال رابط استعادة كلمة المرور لبريدك.', '✓ Password reset email sent.');
      } catch (err) { msg.textContent = err.message; }
    });
    document.getElementById('ahpEmailAuthForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const displayName = String(fd.get('displayName') || '').trim();
      const msg = document.getElementById('ahpAuthMsg');
      msg.textContent = tr('جاري التحقق…', 'Authenticating…');
      try {
        if (authMode === 'signup') {
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          if (displayName) await updateProfile(cred.user, { displayName });
          await setDoc(doc(db, 'users', cred.user.uid), {
            uid: cred.user.uid,
            email: email.toLowerCase(),
            displayName: displayName || email.split('@')[0],
            role: 'subscriber',
            planId: 'none',
            planName: '',
            licenseKey: '',
            creditsBalance: 0,
            creditsQuota: 0,
            subscriptionStatus: 'none',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          currentUser = cred.user;
          logAdminAudit({
            category: 'account',
            action: 'account_signup',
            actorEmail: email.toLowerCase(),
            actorRole: 'subscriber',
            targetEmail: email.toLowerCase(),
            targetUid: cred.user.uid,
            summaryAr: `تسجيل حساب مشترك جديد عبر الموقع: ${email.toLowerCase()}`,
            summaryEn: `New subscriber account registered on website: ${email.toLowerCase()}`
          });
          sendWelcomeHtmlEmail({ toEmail: email.toLowerCase(), customerName: displayName || email.split('@')[0], userForToken: cred.user });
        } else {
          await signInWithEmailAndPassword(auth, email, password);
        }
      } catch (err) {
        msg.textContent = err.message || 'Authentication error';
      }
    });
    return;
  }

  // Authenticated Subscriber Dashboard
  const founder = isFounderAdmin();
  const lic = userLicense;
  const planObj = founder ? PLANS.pro_max : (PLANS[lic?.planId || userProfile?.planId] || null);
  const bal = founder ? Infinity : (lic ? Number(lic.creditsBalance || 0) : Number(userProfile?.creditsBalance || 0));
  const quota = founder ? Infinity : (lic ? Math.max(1, Number(lic.creditsQuota || planObj?.credits || 1000)) : Math.max(1, Number(userProfile?.creditsQuota || 1000)));
  const consumed = founder
    ? userLedger.reduce((s, r) => s + Number(r.trackedUnits || Math.abs(Number(r.delta || 0))), 0)
    : (lic ? Math.max(0, quota - bal) : 0);
  const burnPct = founder ? 0 : (lic ? Math.min(100, Math.round((consumed / quota) * 100)) : 0);
  const pct = founder ? 100 : (lic ? Math.min(100, Math.round((bal / quota) * 100)) : 0);
  const keyStr = founder ? 'ADMIN-INFINITY-MASTER' : (lic?.licenseKey || userProfile?.licenseKey || '');
  const shownKey = founder ? 'ADMIN-INFINITY-MASTER (∞)' : (keyStr ? (revealKey ? keyStr : keyStr.slice(0, 8) + '-••••-••••-' + keyStr.slice(-4)) : '');
  const costsMap = Object.assign({}, DEFAULT_SYSTEM_CONFIG.toolCosts, sysConfig.toolCosts || {});

  body.innerHTML = `
    <nav class="ahp-saas-tabs ahp-portal-tabs">
      <button type="button" data-ptab="overview" aria-pressed="${activePortalTab === 'overview'}">${tr('اشتراكي ومعدل الاستهلاك', 'Overview & Burn Rate')}</button>
      <button type="button" data-ptab="checkout" aria-pressed="${activePortalTab === 'checkout'}">${tr('شراء باقة / إعادة شحن Credits', 'Subscribe / Recharge')}</button>
      <button type="button" data-ptab="history" aria-pressed="${activePortalTab === 'history'}">${tr('أرشيف الاستهلاك والطلبات', 'Usage Archive & Orders')} (${userLedger.length})</button>
      <button type="button" data-ptab="rates" aria-pressed="${activePortalTab === 'rates'}">${tr('جدول محاسبة الأدوات', 'Credit Rate Sheet')}</button>
      <button type="button" data-ptab="support" aria-pressed="${activePortalTab === 'support'}">${tr('بلاغ / تواصل مباشر', 'Bug / Direct Support')}</button>
    </nav>

    ${activePortalTab === 'overview' ? `
      <div class="ahp-portal-overview">
        <div class="ahp-sub-hero">
          <img src="${esc(resolveAssetUrl(planObj ? planObj.icon : PLANS.beginner.icon))}" alt="" width="112" height="112">
          <div class="ahp-sub-hero__info">
            <div class="ahp-sub-badges">
              <span class="ahp-status-badge is-${esc(founder || lic?.status === 'active' ? 'active' : 'none')}">${founder ? tr('👑 حساب الإدارة التنفيذية · مفعل بدون خصم', '👑 Executive Admin · Zero Deduction') : (lic?.status === 'active' ? tr('اشتراك مفعل ونشط', 'Active Subscription') : tr('في انتظار تفعيل باقة', 'No Active License Yet'))}</span>
              ${founder ? `<span class="ahp-plan-chip">${tr('رصيد ∞ ما لا نهاية', '∞ Unlimited Credits')}</span>` : (planObj ? `<span class="ahp-plan-chip">${esc(isAr() ? planObj.nameAr : planObj.nameEn)}</span>` : '')}
            </div>
            <h3>${esc(currentUser.displayName || currentUser.email)}</h3>
            <p class="fine" dir="ltr">${esc(currentUser.email)}</p>
            <div class="ahp-credit-meter">
              <div class="ahp-credit-meter__top">
                <strong>⚡ ${founder ? `∞ / ∞ ${tr('كريدت (ما لا نهاية)', 'Credits (Unlimited)')}` : `${fmtNum(bal)} / ${lic ? fmtNum(quota) : '0'} ${tr('كريدت متاح', 'Credits Available')}`}</strong>
                <span>${founder ? `${tr('عداد استخدامك المسجّل', 'Tracked Usage')}: ${fmtNum(consumed)} Cr` : (lic ? `${tr('معدل الاستهلاك', 'Burn Rate')}: ${burnPct}% (${fmtNum(consumed)} Cr) · ${tr('ينتهي', 'Expires')}: ${fmtDate(lic.expiresAt)}` : tr('اختر باقة للتفعيل', 'Choose a plan to activate'))}</span>
              </div>
              <div class="ahp-credit-bar"><span style="width:${pct}%"></span></div>
            </div>
          </div>
          <div class="ahp-sub-hero__cta">
            ${founder
              ? `<button type="button" class="btn btn--gold" id="ahpOpenAdminQuickBtn">👑 ${tr('فتح لوحة الأدمن والتقارير', 'Open Executive Admin')}</button>`
              : `<button type="button" class="btn btn--primary" id="ahpGoRechargeBtn">${lic ? tr('إعادة شحن / ترقية الباقة', 'Recharge / Upgrade') : tr('اختيار باقة وتفعيل الترخيص', 'Choose Plan & Activate')}</button>`}
          </div>
        </div>

        <div class="ahp-admin-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <div class="ahp-admin-kpi"><small>${tr('الرصيد المتاح حالياً', 'Available Balance')}</small><strong dir="ltr">${founder ? '∞' : `${fmtNum(bal)} Cr`}</strong><span>${founder ? tr('بدون أي خصم على حساب الأدمن', 'Zero deduction on Admin account') : tr('متزامن لحظياً مع Premiere Pro', 'Synced live with Premiere Pro')}</span></div>
          <div class="ahp-admin-kpi"><small>${tr(founder ? 'إجمالي استخدامك المسجّل' : 'إجمالي المستهلك من الباقة', founder ? 'Your Tracked Feature Usage' : 'Consumed Credits')}</small><strong dir="ltr">${fmtNum(consumed)} Cr</strong><span>${userLedger.filter((x) => x.type === 'consume' || x.type === 'admin_usage').length} ${tr('عملية داخل الإضافة', 'plugin operations')}</span></div>
          <div class="ahp-admin-kpi"><small>${tr('معدل استهلاك الباقة', 'Plan Burn Rate')}</small><strong dir="ltr">${founder ? '0% (∞)' : `${burnPct}%`}</strong><span>${founder ? tr('صلاحية دائمة غير محدودة', 'Permanent founder access') : `${tr('من أصل', 'of')} ${lic ? fmtNum(quota) : '0'} Cr`}</span></div>
        </div>

        <div class="ahp-license-vault-box">
          <div>
            <span class="ahp-saas-kicker">${tr('مفتاح تفعيل بليجن ADOBE PREMIERE PRO المربوط ببريدك فقط', 'EMAIL-BOUND PREMIERE PRO LICENSE KEY')}</span>
            <h4>${keyStr ? `<code dir="ltr">${esc(shownKey)}</code>` : tr('سيظهر مفتاح التفعيل الخاص بك هنا ويُرسل لبريدك فور اعتماد الباقة', 'Your AHP-XXXX-XXXX-XXXX-XXXX key appears here and is emailed upon activation')}</h4>
            <p class="fine">${founder
              ? tr('حسابك كأدمن يفتح البليجن تلقائياً بمجرد تسجيل الدخول بحساب Google (anyheroespro@margergesplus.com) بدون الحاجة لإدخال مفتاح ترخيص.', 'Your founder Google account unlocks Premiere Pro automatically with ∞ credits without needing a license key.')
              : tr('هذا المفتاح مربوط حصرياً ببريدك الإلكتروني المسجّل لتضمن استقلالية رصيدك وأرشيفك 100% عن أي حساب آخر.', 'This key is strictly bound to your registered email so your credits and usage archive stay 100% isolated.')}</p>
          </div>
          ${keyStr && !founder ? `
            <div class="ahp-license-actions">
              <button type="button" class="btn small" id="ahpToggleRevealKey">${revealKey ? tr('إخفاء', 'Hide') : tr('إظهار المفتاح', 'Reveal')}</button>
              <button type="button" class="btn small btn--primary" id="ahpCopyLicenseKey">${tr('نسخ المفتاح', 'Copy Key')}</button>
            </div>
          ` : ''}
        </div>

        ${lic && !founder ? `
          <div class="ahp-devices-box">
            <strong>${tr('أجهزة المونتاج المربوطة بحسابك', 'Your Activated Premiere Pro Workstations')}: ${(lic.boundDevices || []).length} / ${lic.maxDevices || 1}</strong>
            <div class="ahp-device-chips">
              ${(lic.boundDevices || []).length
                ? (lic.boundDevices || []).map((d) => `<span class="ahp-device-chip" dir="ltr">🖥 ${esc(lic.deviceMeta?.[d]?.name || d)}</span>`).join('')
                : `<span class="fine">${tr('لم يتم ربط أي جهاز بعد — افتح الإضافة في Premiere Pro وسجّل دخولك.', 'No workstation bound yet — sign in inside Premiere Pro.')}</span>`}
            </div>
          </div>
        ` : ''}
      </div>
    ` : ''}

    ${activePortalTab === 'checkout' ? renderCheckoutHtml() : ''}
    ${activePortalTab === 'history' ? renderHistoryHtml() : ''}
    ${activePortalTab === 'rates' ? `
      <div class="ahp-table-wrap">
        <table class="ahp-table">
          <thead><tr><th>${tr('الأداة / الميزة داخل Premiere Pro', 'Premiere Pro Feature / Studio Tool')}</th><th>${tr('الكود المحاسبي', 'Code')}</th><th>${tr('التكلفة الموزونة', 'Credit Cost')}</th></tr></thead>
          <tbody>
            ${Object.entries(TOOL_COST_LABELS).map(([k, meta]) => `
              <tr>
                <td><strong>${esc(isAr() ? meta.ar : meta.en)}</strong></td>
                <td dir="ltr"><code>${esc(k)}</code></td>
                <td dir="ltr"><strong>⚡ ${fmtNum(costsMap[k] ?? meta.cost)} Cr</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}
    ${activePortalTab === 'support' ? renderPortalSupportHtml() : ''}
  `;

  body.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => {
    activePortalTab = b.dataset.ptab;
    renderPortal();
  }));
  document.getElementById('ahpGoRechargeBtn')?.addEventListener('click', () => {
    activePortalTab = 'checkout';
    renderPortal();
  });
  document.getElementById('ahpOpenAdminQuickBtn')?.addEventListener('click', () => {
    closePortal();
    openAdmin();
  });
  document.getElementById('ahpToggleRevealKey')?.addEventListener('click', () => {
    revealKey = !revealKey;
    renderPortal();
  });
  document.getElementById('ahpCopyLicenseKey')?.addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(keyStr);
      e.currentTarget.textContent = tr('✓ تم النسخ', '✓ Copied');
    } catch {}
  });
  bindCheckoutEvents(body);
  bindPortalSupportEvents(body);
}

function renderPortalSupportHtml() {
  return `
    <div class="ahp-history-grid">
      <form id="ahpPortalSupportForm" class="ahp-saas-form">
        <h3>${tr('🐞 إرسال بلاغ خطأ تقني أو استفسار مباشر للإدارة', '🐞 Report a Bug or Send Direct Inquiry to Engineering & Admin')}</h3>
        <div class="ahp-form-row">
          <label>${tr('نوع الرسالة', 'Category')}
            <select name="category">
              <option value="bug">${tr('بلاغ عن مشكلة أو خطأ في أداة (Bug Report)', 'Technical Bug Report')}</option>
              <option value="billing">${tr('استفسار عن الاشتراك أو الكريدت', 'Subscription / Credits Inquiry')}</option>
              <option value="feature">${tr('اقتراح تطوير أو ميزة جديدة', 'Feature Request')}</option>
            </select>
          </label>
          <label>${tr('عنوان البلاغ / الاستفسار', 'Subject')}
            <input type="text" name="subject" required placeholder="${tr('مثال: استفسار حول رندر الكابشن 3D', 'e.g. Question about 3D Captions render')}">
          </label>
        </div>
        <label>${tr('التفاصيل الكاملة', 'Details')}
          <textarea name="message" rows="4" required style="width:100%;padding:12px;border-radius:10px;border:1px solid #354460;background:#0b0e15;color:#fff;font:500 14.5px/1.5 var(--body)" placeholder="${tr('اكتب تفاصيل المشكلة أو سؤالك ليظهر فوراً لدى الأدمن ونرد على بريدك المسجّل…', 'Describe what happened or what you need — delivered live to Admin with email reply…')}"></textarea>
        </label>
        <div class="ahp-row-btns">
          <button type="submit" class="btn btn--primary">✉️ ${tr('إرسال البلاغ فوراً للإدارة', 'Send Report Directly to Admin')}</button>
          <a class="btn" href="mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent('[anyheroespro Support] ' + (currentUser?.email || ''))}">${tr('مراسلة عبر تطبيق البريد ↗', 'Open Mail App ↗')}</a>
        </div>
        <p class="ahp-saas-msg" id="ahpPortalSupMsg" role="status"></p>
      </form>
      ${userTickets.length ? `
        <div>
          <h4>${tr('سجل بلاغاتك واستفساراتك السابقة', 'Your Submitted Support Tickets')}</h4>
          <div class="ahp-table-wrap">
            <table class="ahp-table">
              <thead><tr><th>ID</th><th>${tr('التاريخ', 'Date')}</th><th>${tr('العنوان', 'Subject')}</th><th>${tr('الحالة', 'Status')}</th></tr></thead>
              <tbody>
                ${userTickets.map((t) => `
                  <tr>
                    <td dir="ltr"><code>${esc(t.ticketId)}</code></td>
                    <td dir="ltr">${fmtDate(t.createdAt)}</td>
                    <td><strong>${esc(t.subject)}</strong><br><small>${esc(t.message)}</small></td>
                    <td><span class="ahp-status-badge is-${t.status === 'resolved' ? 'active' : 'pending'}">${t.status === 'resolved' ? tr('تم الحل والرد', 'Resolved') : tr('قيد المتابعة', 'Open')}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function bindPortalSupportEvents(body) {
  document.getElementById('ahpPortalSupportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const fd = new FormData(e.currentTarget);
    const msgEl = document.getElementById('ahpPortalSupMsg');
    const btn = e.currentTarget.querySelector('button[type="submit"]');
    btn.disabled = true;
    try {
      const ticketId = randomId('TKT');
      const nowIso = new Date().toISOString();
      await setDoc(doc(db, 'support_tickets', ticketId), {
        ticketId,
        uid: currentUser.uid,
        email: (currentUser.email || '').toLowerCase(),
        customerName: currentUser.displayName || (currentUser.email || '').split('@')[0],
        licenseKey: userLicense?.licenseKey || userProfile?.licenseKey || '',
        planId: userLicense?.planId || userProfile?.planId || 'none',
        creditsBalance: isFounderAdmin() ? -1 : Number(userLicense?.creditsBalance || 0),
        category: String(fd.get('category') || 'bug'),
        subject: String(fd.get('subject') || '').trim().slice(0, 140),
        message: String(fd.get('message') || '').trim().slice(0, 3500),
        deviceId: 'WEB-PORTAL',
        panelVersion: CURRENT_PANEL_VERSION,
        status: 'open',
        createdAt: nowIso,
        updatedAt: nowIso
      });
      logAdminAudit({
        category: 'account',
        action: 'support_ticket_created',
        actorEmail: (currentUser.email || '').toLowerCase(),
        actorRole: isFounderAdmin() ? 'admin' : 'subscriber',
        targetEmail: (currentUser.email || '').toLowerCase(),
        targetUid: currentUser.uid,
        licenseKey: userLicense?.licenseKey || userProfile?.licenseKey || '',
        summaryAr: `تذكرة دعم / بلاغ جديد ${ticketId}: ${String(fd.get('subject') || '').trim().slice(0, 80)}`,
        summaryEn: `Support ticket ${ticketId} submitted: ${String(fd.get('subject') || '').trim().slice(0, 80)}`
      });
      e.currentTarget.reset();
      msgEl.textContent = tr(`✓ تم تسجيل وإرسال بلاغك بنجاح (${ticketId}) — سيتم الرد على بريدك الإلكتروني.`, `✓ Ticket ${ticketId} submitted — our team will reply to your registered email.`);
    } catch (err) {
      msgEl.textContent = err.message || 'Could not submit ticket';
    }
    btn.disabled = false;
  });
}

function renderCheckoutHtml() {
  const chosen = PLANS[selectedCheckoutPlan] || PLANS.pro;
  const hasActive = Boolean(userLicense && userLicense.licenseKey);
  return `
    <div class="ahp-checkout-wrap">
      <div class="ahp-plan-selector">
        ${Object.values(PLANS).map((p) => `
          <button type="button" class="ahp-plan-mini ${p.id === chosen.id ? 'is-selected' : ''}" data-pick-plan="${p.id}">
            <img src="${esc(resolveAssetUrl(p.icon))}" alt="" width="54" height="54">
            <div>
              <strong>${esc(p.nameEn)}</strong>
              <span>${fmtNum(p.credits)} Cr · ${p.priceEgp} EGP (~$${p.priceUsd})</span>
            </div>
          </button>
        `).join('')}
      </div>

      <form id="ahpOrderForm" class="ahp-saas-form ahp-order-form">
        <div class="ahp-order-summary">
          <div>
            <span class="ahp-saas-kicker">${tr('الباقة المختارة', 'SELECTED PLAN')}</span>
            <h3>${esc(isAr() ? chosen.nameAr : chosen.nameEn)} — ${fmtNum(chosen.credits)} ${tr('كريدت / شهر', 'Credits / mo')}</h3>
            <p class="fine">${tr(`صالحة لمدة 30 يوماً · قابلة لإعادة الشحن في أي وقت · حتى ${chosen.maxDevices} أجهزة`, `30-day cycle · Rechargeable anytime · Up to ${chosen.maxDevices} workstation(s)`)}</p>
          </div>
          <div class="ahp-order-price">
            <strong>${chosen.priceEgp} ${tr('ج.م', 'EGP')}</strong>
            <small>~$${chosen.priceUsd} USD</small>
          </div>
        </div>

        <div class="ahp-form-row">
          <label>${tr('نوع الطلب', 'Order Type')}
            <select name="orderType">
              <option value="${hasActive ? 'recharge' : 'new_subscription'}">${hasActive ? tr('إعادة شحن Credits على ترخيصي الحالي', 'Recharge Credits on My Current License') : tr('اشتراك جديد وإصدار مفتاح ترخيص', 'New Subscription & License Key')}</option>
              ${hasActive ? `<option value="upgrade">${tr('ترقية الباقة وزيادة الأجهزة + شحن الكريدت', 'Upgrade Plan Tier & Add Credits')}</option>` : ''}
              <option value="new_subscription">${tr('إصدار مفتاح ترخيص منفصل إضافي', 'Issue Separate New License Key')}</option>
            </select>
          </label>
          <label>${tr('وسيلة الدفع', 'Payment Method')}
            <select name="paymentMethod" id="ahpPayMethodSelect">
              <option value="instapay">InstaPay (إنستاباي — مصر)</option>
              <option value="vodafone_cash">Vodafone Cash / محفظة إلكترونية</option>
              <option value="bank_transfer">${tr('تحويل بنكي / دولي ($ USD)', 'Bank / International Transfer ($ USD)')}</option>
            </select>
          </label>
        </div>

        <div class="ahp-pay-instructions">
          <strong>${tr('بيانات التحويل السريع:', 'Instant Transfer Details:')}</strong>
          <p><strong>InstaPay:</strong> <span dir="ltr">${esc(sysConfig.paymentInstapay)}</span></p>
          <p><strong>Vodafone Cash:</strong> ${esc(sysConfig.paymentVodafone)}</p>
          <p><strong>${tr('تحويل بنكي / دولي', 'Bank / Global')}:</strong> <span dir="ltr">${esc(sysConfig.paymentBank)}</span></p>
        </div>

        <div class="ahp-form-row">
          <label>${tr('رقم الهاتف / واتساب للتواصل', 'Phone / WhatsApp')}
            <input type="tel" name="phone" dir="ltr" required placeholder="+20 10...">
          </label>
          <label>${tr('مرجع التحويل / حساب InstaPay المحوّل منه', 'Transfer Reference / Sender Handle')}
            <input type="text" name="paymentRef" required placeholder="${tr('مثال: IPA-849201 أو اسم المحوّل', 'e.g. IPA-849201 or sender handle')}">
          </label>
        </div>

        <p class="fine" style="margin:2px 0 4px;line-height:1.65;">
          ${tr(
            `سيتم إرسال مفتاح الترخيص (AHP-XXXX-XXXX-XXXX-XXXX) تلقائياً إلى بريدك المسجّل (${esc(currentUser?.email || '')}) وإظهاره في حسابك فور تأكيد التحويل. بإتمام الطلب أنت توافق على `,
            `Your License Key (AHP-XXXX-XXXX-XXXX-XXXX) will be emailed automatically to (${esc(currentUser?.email || '')}) and unlocked in your vault once payment is verified. By submitting, you agree to our `
          )}
          <a class="text-link" href="terms.html" target="_blank" rel="noopener">${tr('الشروط وسياسة الاسترجاع', 'Terms & Refund Policy')}</a>
          ${tr(' و', ' and ')}
          <a class="text-link" href="privacy.html" target="_blank" rel="noopener">${tr('سياسة الخصوصية', 'Privacy Policy')}</a>.
        </p>

        <button type="submit" class="btn btn--primary" style="width:100%">
          ${tr(`تأكيد الطلب (${chosen.priceEgp} ج.م · ${fmtNum(chosen.credits)} كريدت)`, `Submit Activation Request (${chosen.priceEgp} EGP · ${fmtNum(chosen.credits)} Credits)`)}
        </button>
        <p class="ahp-saas-msg" id="ahpOrderMsg" role="status"></p>
      </form>
    </div>
  `;
}

function bindCheckoutEvents(body) {
  body.querySelectorAll('[data-pick-plan]').forEach((btn) => btn.addEventListener('click', () => {
    selectedCheckoutPlan = btn.dataset.pickPlan;
    renderPortal();
  }));
  document.getElementById('ahpOrderForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const plan = PLANS[selectedCheckoutPlan] || PLANS.pro;
    const fd = new FormData(e.currentTarget);
    const msg = document.getElementById('ahpOrderMsg');
    const submitBtn = e.currentTarget.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    msg.textContent = tr('جاري تسجيل الطلب في قاعدة البيانات…', 'Submitting order to Firebase…');
    try {
      const orderId = randomId('ORD');
      const nowIso = new Date().toISOString();
      const orderPayload = {
        orderId,
        uid: currentUser.uid,
        email: (currentUser.email || '').toLowerCase(),
        customerName: currentUser.displayName || (currentUser.email || '').split('@')[0],
        phone: String(fd.get('phone') || '').trim(),
        orderType: String(fd.get('orderType') || 'new_subscription'),
        planId: plan.id,
        planName: plan.nameEn,
        creditsRequested: plan.credits,
        amountEgp: plan.priceEgp,
        amountUsd: plan.priceUsd,
        paymentMethod: String(fd.get('paymentMethod') || 'instapay'),
        paymentRef: String(fd.get('paymentRef') || '').trim(),
        existingLicenseKey: userLicense?.licenseKey || userProfile?.licenseKey || '',
        status: 'pending',
        issuedLicenseKey: '',
        createdAt: nowIso,
        updatedAt: nowIso
      };
      await setDoc(doc(db, 'orders', orderId), orderPayload);
      logAdminAudit({
        category: 'account',
        action: 'order_created',
        actorEmail: orderPayload.email,
        actorRole: 'subscriber',
        targetEmail: orderPayload.email,
        targetUid: currentUser.uid,
        orderId,
        licenseKey: orderPayload.existingLicenseKey,
        summaryAr: `طلب عضوية جديد ${orderId} من ${orderPayload.email} (${plan.nameEn} · ${plan.priceEgp} EGP)`,
        summaryEn: `New membership order ${orderId} by ${orderPayload.email} (${plan.nameEn} · ${plan.priceEgp} EGP)`
      });
      sendOrderReceivedHtmlEmail(orderPayload, currentUser).catch(() => {});
      activePortalTab = 'history';
      renderPortal();
    } catch (err) {
      msg.textContent = err.message || 'Could not submit order';
      submitBtn.disabled = false;
    }
  });
}

function renderHistoryHtml() {
  return `
    <div class="ahp-history-grid">
      <div>
        <h4>${tr('طلبات الاشتراك وإعادة الشحن', 'Subscription & Recharge Orders')}</h4>
        ${userOrders.length ? `
          <div class="ahp-table-wrap">
            <table class="ahp-table">
              <thead><tr><th>ID</th><th>${tr('الباقة', 'Plan')}</th><th>${tr('المبلغ', 'Amount')}</th><th>${tr('الحالة', 'Status')}</th><th>${tr('الترخيص', 'License')}</th></tr></thead>
              <tbody>
                ${userOrders.map((o) => `
                  <tr>
                    <td dir="ltr"><code>${esc(o.orderId)}</code></td>
                    <td>${esc(isAr() ? (PLANS[o.planId]?.nameAr || o.planName) : o.planName)} (${fmtNum(o.creditsRequested)} ${tr('كريدت', 'Cr')})</td>
                    <td>${o.amountEgp} ${tr('ج.م', 'EGP')}</td>
                    <td><span class="ahp-status-badge is-${esc(o.status)}">${esc(statusLabel(o.status))}</span></td>
                    <td dir="ltr"><code>${esc(o.issuedLicenseKey || '—')}</code></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p class="fine">${tr('لا توجد طلبات مسجلة بعد.', 'No orders submitted yet.')}</p>`}
      </div>
      <div>
        <h4>${tr('أرشيف العمليات الكامل وحركات الـ Credits (الناجحة والفاشلة المستردة فوراً)', 'Complete Operations & Credit Ledger Archive (Succeeded vs. Failed & Auto-Refunded)')}</h4>
        ${userLedger.length ? `
          <div class="ahp-table-wrap">
            <table class="ahp-table">
              <thead><tr><th>${tr('التاريخ', 'Date')}</th><th>${tr('العملية / الأداة وما حدث', 'Operation / What Happened')}</th><th>${tr('حالة العملية', 'Outcome')}</th><th>${tr('الفرق', 'Delta')}</th><th>${tr('الرصيد بعدها', 'Balance')}</th></tr></thead>
              <tbody>
                ${userLedger.map((l) => {
                  const isAdmUsage = l.type === 'admin_usage' || l.balanceLabel === 'INFINITY' || Number(l.balanceAfter) < 0;
                  const isRefund = l.type === 'refund';
                  const isFailed = l.opStatus === 'failed_refunded' || isRefund;
                  const isGrant = l.type === 'grant' || l.type === 'recharge';
                  const badgeCls = isFailed ? 'is-refunded' : (isGrant ? 'is-approved' : (l.opStatus === 'running' ? 'is-running' : 'is-succeeded'));
                  const badgeTxt = isRefund
                    ? tr('↩ استرداد فوري للكريدت', '↩ Instant Credit Refund')
                    : (l.opStatus === 'failed_refunded'
                      ? tr('↩ فشلت · رُدّ الكريدت', '↩ Failed · Refunded')
                      : (isGrant ? tr('💳 شحن باقة', '💳 Plan Credits') : (l.opStatus === 'running' ? tr('⏳ قيد التنفيذ', '⏳ Running') : tr('✓ تمت بنجاح', '✓ Succeeded'))));
                  const detailTxt = isAr()
                    ? (l.outcomeAr || l.errorDetail || (isFailed ? 'فشل اتصال أو خطأ تنفيذ — تم رد الكريدت تلقائياً' : ''))
                    : (l.outcomeEn || l.errorDetail || (isFailed ? 'Connection or runtime error — credits auto-refunded' : ''));
                  return `
                  <tr>
                    <td dir="ltr">${esc(String(l.createdAt || '').replace('T', ' ').slice(0, 16) || '—')}</td>
                    <td>
                      <strong>${esc(toolDisplayName(l.toolId || l.type))}</strong>
                      ${detailTxt ? `<span class="ahp-op-detail ${isFailed ? 'is-err' : ''}">${esc(detailTxt)}${l.errorCode ? ` (${esc(l.errorCode)})` : ''}</span>` : ''}
                    </td>
                    <td><span class="ahp-status-badge ${badgeCls}">${esc(badgeTxt)}</span></td>
                    <td dir="ltr" class="${isAdmUsage ? 'is-plus' : (l.delta >= 0 ? 'is-plus' : 'is-minus')}">${isAdmUsage ? `0 (⚡${fmtNum(l.trackedUnits || 0)})` : `${l.delta >= 0 ? '+' : ''}${fmtNum(l.delta)} Cr`}</td>
                    <td dir="ltr">${isAdmUsage ? '∞' : `${fmtNum(l.balanceAfter)} Cr`}</td>
                  </tr>
                `;}).join('')}
              </tbody>
            </table>
          </div>
        ` : `<p class="fine">${tr('لا توجد عمليات مسجلة في أرشيف هذا الحساب بعد.', 'No operations recorded in your archive yet.')}</p>`}
      </div>
    </div>
  `;
}

/* ───────────────────────── Executive Admin Control Center ───────────────────────── */
export function openAdmin() {
  ensureModals();
  if (!isFounderAdmin()) {
    openPortal();
    return;
  }
  startAdminListeners();
  document.getElementById('ahpAdminModal').hidden = false;
  const gBtn = document.getElementById('ahpConnectGmailBtn');
  if (gBtn) {
    gBtn.textContent = getCachedGmailToken()
      ? tr('✓ الإرسال التلقائي مفعل', '✓ Auto-Email Active')
      : tr('✉️ ربط Gmail للإرسال التلقائي', '✉️ Connect Gmail Auto-Send');
  }
  localizeAdminTabs();
  renderAdminBody();
}

function closeAdmin() {
  const m = document.getElementById('ahpAdminModal');
  if (m) m.hidden = true;
}

function localizeAdminTabs() {
  const admModal = document.getElementById('ahpAdminModal');
  if (admModal) admModal.dir = isAr() ? 'rtl' : 'ltr';
  syncLangToggleButtons();
  const ak = document.getElementById('ahpAdminKicker');
  if (ak) ak.textContent = tr('لوحة الإدارة التنفيذية · FIREBASE BLAZE', 'EXECUTIVE ADMIN · FIREBASE BLAZE');
  const at = document.getElementById('ahpAdminTitle');
  if (at) at.textContent = tr('مركز تحكم واشتراكات anyheroespro', 'anyheroespro Control Center');
  const backBtn = document.getElementById('ahpBackToPortalBtn');
  if (backBtn) backBtn.textContent = tr('حسابي الشخصي', 'My Account');
  const gBtn = document.getElementById('ahpConnectGmailBtn');
  if (gBtn) {
    gBtn.textContent = getCachedGmailToken()
      ? tr('✓ الإرسال التلقائي مفعل', '✓ Auto-Email Active')
      : tr('✉️ ربط Gmail للإرسال التلقائي', '✉️ Connect Gmail Auto-Send');
  }
  const openTicketsCount = adminTickets.filter((t) => t.status !== 'resolved').length;
  const failedOpsCount = adminLedger.filter((l) => (l.type === 'consume' || l.type === 'admin_usage') && l.opStatus === 'failed_refunded').length;
  const subscriberAccountsCount = adminUsers.filter((u) => String(u.email || '').toLowerCase() !== ADMIN_EMAIL).length;
  const labels = {
    orders: tr(`طلبات العضوية (${adminOrders.filter((o) => o.status === 'pending').length} معلّق)`, `Orders (${adminOrders.filter((o) => o.status === 'pending').length} Pending)`),
    operations: tr(`⚡ سجل عمليات المشتركين (${failedOpsCount ? `${failedOpsCount} مسترد` : adminLedger.length})`, `⚡ Subscriber Operations (${failedOpsCount ? `${failedOpsCount} Refunded` : adminLedger.length})`),
    analytics: tr('📊 تقرير الاستهلاك وأكثر الميزات', '📊 Top Features & Usage'),
    issue: tr('إصدار ترخيص فوري', 'Issue License Key'),
    licenses: tr(`العضويات والتراخيص (${adminLicenses.length} / ${subscriberAccountsCount})`, `Memberships & Licenses (${adminLicenses.length} / ${subscriberAccountsCount})`),
    audit: tr(`📜 أرشيف الأدمن والحسابات (${adminAuditLogs.length})`, `📜 Admin & Account Audit (${adminAuditLogs.length})`),
    support: tr(`🐞 البلاغات والدعم (${openTicketsCount})`, `🐞 Bug & Support (${openTicketsCount})`),
    gateway: tr('🔑 مفاتيح الاتصال السحابية (AI)', '🔑 Cloud AI Keys'),
    settings: tr('جدول المحاسبة والدفع', 'Credit Rates & Payments')
  };
  document.querySelectorAll('#ahpAdminTabs [data-admin-tab]').forEach((b) => {
    b.textContent = labels[b.dataset.adminTab] || b.dataset.adminTab;
  });
}

function startAdminListeners() {
  if (unsubAdminOrders || !isFounderAdmin()) return;
  seedCatalogIfAdmin();
  unsubAdminOrders = onSnapshot(collection(db, 'orders'), (snap) => {
    adminOrders = snap.docs.map((d) => d.data()).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  unsubAdminLicenses = onSnapshot(collection(db, 'licenses'), (snap) => {
    adminLicenses = snap.docs.map((d) => d.data()).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  unsubAdminUsers = onSnapshot(collection(db, 'users'), (snap) => {
    adminUsers = snap.docs.map((d) => d.data()).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  unsubAdminLedger = onSnapshot(query(collection(db, 'credit_ledger'), limit(500)), (snap) => {
    adminLedger = snap.docs.map((d) => d.data()).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  unsubAdminTickets = onSnapshot(query(collection(db, 'support_tickets'), limit(150)), (snap) => {
    adminTickets = snap.docs.map((d) => d.data()).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  unsubAdminAudit = onSnapshot(query(collection(db, 'admin_audit_log'), limit(400)), (snap) => {
    adminAuditLogs = snap.docs.map((d) => d.data()).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    localizeAdminTabs();
    if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
  });
  getDoc(doc(db, 'cloud_gateway', 'providers')).then(async (gwSnap) => {
    if (gwSnap.exists()) {
      adminGatewayDoc = gwSnap.data();
      adminGatewayDecrypted = await decryptCloudGatewayKeys(adminGatewayDoc);
      if (!document.getElementById('ahpAdminModal')?.hidden) renderAdminBody();
    }
  }).catch(() => {});
}

async function adminIssueOrRechargeLicense({ uid = '', email = '', customerName = '', planId = 'pro', customCredits = 0, maxDevices = 0, durationDays = 30, existingKey = '' }) {
  const plan = PLANS[planId] || PLANS.pro;
  const grantCredits = Math.max(1, Math.floor(Number(customCredits) || plan.credits));
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + Math.max(1, Number(durationDays) || 30) * 86400000).toISOString();
  const batch = writeBatch(db);
  const cleanEmail = String(email || '').trim().toLowerCase();

  let finalKey = existingKey;
  let nextBalance = grantCredits;
  let nextQuota = grantCredits;
  let isRecharge = false;

  if (existingKey) {
    const exSnap = await getDoc(doc(db, 'licenses', existingKey));
    if (exSnap.exists()) {
      const ex = exSnap.data();
      isRecharge = true;
      nextBalance = (Number(ex.creditsBalance) || 0) + grantCredits;
      nextQuota = (Number(ex.creditsQuota) || 0) + grantCredits;
      batch.update(doc(db, 'licenses', existingKey), {
        planId: plan.id,
        planName: plan.nameEn,
        creditsBalance: nextBalance,
        creditsQuota: nextQuota,
        maxDevices: Math.max(Number(ex.maxDevices) || 1, Number(maxDevices) || plan.maxDevices),
        status: 'active',
        expiresAt,
        rechargesCount: (Number(ex.rechargesCount) || 0) + 1,
        updatedAt: nowIso
      });
    } else {
      finalKey = '';
    }
  }

  if (!finalKey) {
    finalKey = generateLicenseKey();
    batch.set(doc(db, 'licenses', finalKey), {
      licenseKey: finalKey,
      uid: String(uid || ''),
      email: cleanEmail,
      customerName: String(customerName || '').trim(),
      planId: plan.id,
      planName: plan.nameEn,
      creditsBalance: grantCredits,
      creditsQuota: grantCredits,
      creditsUsed: 0,
      status: 'active',
      maxDevices: Number(maxDevices) || plan.maxDevices,
      boundDevices: [],
      deviceMeta: {},
      rechargesCount: 0,
      issuedBy: ADMIN_EMAIL,
      issuedAt: nowIso,
      expiresAt,
      updatedAt: nowIso
    });
  }

  if (uid) {
    batch.set(doc(db, 'users', uid), {
      uid,
      email: cleanEmail,
      planId: plan.id,
      planName: plan.nameEn,
      licenseKey: finalKey,
      creditsBalance: nextBalance,
      creditsQuota: nextQuota,
      subscriptionStatus: 'active',
      expiresAt,
      updatedAt: nowIso
    }, { merge: true });
  }

  const ledgerId = randomId('LED');
  batch.set(doc(db, 'credit_ledger', ledgerId), {
    entryId: ledgerId,
    licenseKey: finalKey,
    uid: String(uid || ''),
    actorUid: currentUser.uid,
    email: cleanEmail,
    type: isRecharge ? 'recharge' : 'grant',
    opStatus: 'account_event',
    delta: grantCredits,
    balanceAfter: nextBalance,
    toolId: isRecharge ? `plan_recharge_${plan.id}` : `license_issue_${plan.id}`,
    outcomeAr: isRecharge ? `شحن رصيد +${fmtNum(grantCredits)} كريدت (${plan.nameEn})` : `إصدار وتفعيل ترخيص جديد (${plan.nameEn} · ${fmtNum(grantCredits)} Cr)`,
    outcomeEn: isRecharge ? `Recharged +${fmtNum(grantCredits)} Credits (${plan.nameEn})` : `Issued new license (${plan.nameEn} · ${fmtNum(grantCredits)} Cr)`,
    createdAt: nowIso
  });

  const auditId = randomId('AUD');
  batch.set(doc(db, 'admin_audit_log', auditId), {
    auditId,
    actorUid: currentUser.uid,
    actorEmail: ADMIN_EMAIL,
    actorRole: 'admin',
    category: 'admin',
    action: isRecharge ? 'credits_topup' : 'license_issued',
    targetEmail: cleanEmail,
    targetUid: String(uid || ''),
    licenseKey: finalKey,
    orderId: '',
    summaryAr: isRecharge
      ? `شحن +${fmtNum(grantCredits)} كريدت على الترخيص ${finalKey} للمشترك ${cleanEmail}`
      : `إصدار مفتاح ترخيص جديد ${finalKey} للمشترك ${cleanEmail} (${plan.nameEn} · ${fmtNum(grantCredits)} Cr)`,
    summaryEn: isRecharge
      ? `Topped up +${fmtNum(grantCredits)} Credits on ${finalKey} for ${cleanEmail}`
      : `Issued new license ${finalKey} for ${cleanEmail} (${plan.nameEn} · ${fmtNum(grantCredits)} Cr)`,
    meta: { planId: plan.id, grantCredits, balanceAfter: nextBalance },
    createdAt: nowIso
  });

  await batch.commit();
  return { licenseKey: finalKey, creditsBalance: nextBalance, plan, expiresAt };
}

async function adminCancelSubscriberMembership({ licenseKey = '', uid = '', email = '', customerName = '', reason = '' } = {}) {
  if (!isFounderAdmin()) return;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail === ADMIN_EMAIL) return;
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  const matchedLicenses = adminLicenses.filter((l) =>
    (licenseKey && l.licenseKey === licenseKey) ||
    (uid && l.uid === uid) ||
    (cleanEmail && String(l.email || '').toLowerCase() === cleanEmail)
  );
  const matchedUsers = adminUsers.filter((u) =>
    String(u.email || '').toLowerCase() !== ADMIN_EMAIL && (
      (uid && u.uid === uid) ||
      (cleanEmail && String(u.email || '').toLowerCase() === cleanEmail) ||
      matchedLicenses.some((l) => l.uid && l.uid === u.uid)
    )
  );
  const matchedPendingOrders = adminOrders.filter((o) =>
    o.status === 'pending' && (
      (uid && o.uid === uid) ||
      (cleanEmail && String(o.email || '').toLowerCase() === cleanEmail)
    )
  );

  for (const lic of matchedLicenses) {
    batch.update(doc(db, 'licenses', lic.licenseKey), {
      status: 'cancelled',
      creditsBalance: 0,
      boundDevices: [],
      deviceMeta: {},
      cancelledAt: nowIso,
      cancelledBy: ADMIN_EMAIL,
      updatedAt: nowIso
    });
  }
  for (const usr of matchedUsers) {
    batch.update(doc(db, 'users', usr.uid), {
      subscriptionStatus: 'cancelled',
      planId: 'none',
      planName: '',
      licenseKey: '',
      creditsBalance: 0,
      creditsQuota: 0,
      cancelledAt: nowIso,
      updatedAt: nowIso
    });
  }
  for (const ord of matchedPendingOrders) {
    batch.update(doc(db, 'orders', ord.orderId), {
      status: 'cancelled',
      reviewedBy: ADMIN_EMAIL,
      reviewedAt: nowIso,
      updatedAt: nowIso
    });
  }

  const targetKey = licenseKey || matchedLicenses[0]?.licenseKey || '';
  const targetUid = uid || matchedUsers[0]?.uid || matchedLicenses[0]?.uid || '';
  const targetEm = cleanEmail || matchedLicenses[0]?.email || matchedUsers[0]?.email || '';
  const prevPlan = matchedLicenses[0]?.planName || matchedUsers[0]?.planName || '';

  const ledgerId = randomId('LED');
  batch.set(doc(db, 'credit_ledger', ledgerId), {
    entryId: ledgerId,
    licenseKey: targetKey,
    uid: targetUid,
    actorUid: currentUser.uid,
    email: targetEm,
    type: 'membership_cancel',
    opStatus: 'account_event',
    delta: 0,
    balanceAfter: 0,
    toolId: 'membership_cancelled',
    outcomeAr: `إلغاء العضوية وإيقاف الترخيص فوراً من قِبل الإدارة`,
    outcomeEn: `Membership cancelled & license revoked immediately by Admin`,
    createdAt: nowIso
  });

  const auditId = randomId('AUD');
  batch.set(doc(db, 'admin_audit_log', auditId), {
    auditId,
    actorUid: currentUser.uid,
    actorEmail: ADMIN_EMAIL,
    actorRole: 'admin',
    category: 'admin',
    action: 'membership_cancelled',
    targetEmail: targetEm,
    targetUid,
    licenseKey: targetKey,
    orderId: '',
    summaryAr: `إلغاء عضوية المشترك ${targetEm}${targetKey ? ` وإيقاف الترخيص ${targetKey}` : ''}`,
    summaryEn: `Cancelled membership for ${targetEm}${targetKey ? ` and revoked license ${targetKey}` : ''}`,
    meta: { cancelledLicenses: matchedLicenses.map((l) => l.licenseKey), prevPlan },
    createdAt: nowIso
  });

  await batch.commit();
  if (targetEm) {
    sendCancellationEmailToSubscriber({
      toEmail: targetEm,
      customerName: customerName || matchedLicenses[0]?.customerName || matchedUsers[0]?.displayName || '',
      licenseKey: targetKey,
      planName: prevPlan,
      reason
    }, { interactive: false }).catch(() => {});
  }
}

async function adminDeleteSubscriberMembershipPermanently({ licenseKey = '', uid = '', email = '', customerName = '' } = {}) {
  if (!isFounderAdmin()) return;
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (cleanEmail === ADMIN_EMAIL) return;
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  const matchedLicenses = adminLicenses.filter((l) =>
    String(l.email || '').toLowerCase() !== ADMIN_EMAIL && (
      (licenseKey && l.licenseKey === licenseKey) ||
      (uid && l.uid === uid) ||
      (cleanEmail && String(l.email || '').toLowerCase() === cleanEmail)
    )
  );
  const matchedUsers = adminUsers.filter((u) =>
    String(u.email || '').toLowerCase() !== ADMIN_EMAIL && (
      (uid && u.uid === uid) ||
      (cleanEmail && String(u.email || '').toLowerCase() === cleanEmail) ||
      matchedLicenses.some((l) => l.uid && l.uid === u.uid)
    )
  );
  const matchedOrders = adminOrders.filter((o) =>
    String(o.email || '').toLowerCase() !== ADMIN_EMAIL && (
      (uid && o.uid === uid) ||
      (cleanEmail && String(o.email || '').toLowerCase() === cleanEmail) ||
      (o.issuedLicenseKey && matchedLicenses.some((l) => l.licenseKey === o.issuedLicenseKey))
    )
  );

  for (const lic of matchedLicenses) {
    batch.delete(doc(db, 'licenses', lic.licenseKey));
  }
  for (const usr of matchedUsers) {
    batch.delete(doc(db, 'users', usr.uid));
  }
  for (const ord of matchedOrders) {
    batch.delete(doc(db, 'orders', ord.orderId));
  }

  const targetKey = licenseKey || matchedLicenses[0]?.licenseKey || '';
  const targetUid = uid || matchedUsers[0]?.uid || matchedLicenses[0]?.uid || '';
  const targetEm = cleanEmail || matchedLicenses[0]?.email || matchedUsers[0]?.email || '';

  const auditId = randomId('AUD');
  batch.set(doc(db, 'admin_audit_log', auditId), {
    auditId,
    actorUid: currentUser.uid,
    actorEmail: ADMIN_EMAIL,
    actorRole: 'admin',
    category: 'admin',
    action: 'membership_deleted',
    targetEmail: targetEm,
    targetUid,
    licenseKey: targetKey,
    orderId: '',
    summaryAr: `مسح نهائي لعضوية وحساب المشترك ${targetEm || targetKey} (${matchedLicenses.length} ترخيص · ${matchedUsers.length} حساب · ${matchedOrders.length} طلب)`,
    summaryEn: `Permanently deleted membership & account for ${targetEm || targetKey} (${matchedLicenses.length} license(s) · ${matchedUsers.length} user(s) · ${matchedOrders.length} order(s))`,
    meta: {
      customerName: customerName || matchedLicenses[0]?.customerName || matchedUsers[0]?.displayName || '',
      deletedLicenses: matchedLicenses.map((l) => l.licenseKey),
      deletedUsers: matchedUsers.map((u) => u.uid),
      deletedOrders: matchedOrders.map((o) => o.orderId)
    },
    createdAt: nowIso
  });

  await batch.commit();
}

function bindTwoStepConfirm(container, selector, confirmLabelAr, confirmLabelEn, onConfirmed) {
  container.querySelectorAll(selector).forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.confirmedOnce !== '1') {
        btn.dataset.confirmedOnce = '1';
        btn.classList.add('is-confirming');
        const origText = btn.textContent;
        btn.textContent = tr(confirmLabelAr, confirmLabelEn);
        setTimeout(() => {
          if (btn.isConnected && !btn.disabled) {
            delete btn.dataset.confirmedOnce;
            btn.classList.remove('is-confirming');
            btn.textContent = origText;
          }
        }, 4500);
        return;
      }
      btn.disabled = true;
      btn.classList.remove('is-confirming');
      await onConfirmed(btn);
    });
  });
}

function renderAdminBody() {
  const body = document.getElementById('ahpAdminBody');
  if (!body || !isFounderAdmin()) return;
  const activeTab = document.querySelector('#ahpAdminTabs [aria-pressed="true"]')?.dataset.adminTab || 'orders';

  const approvedOrders = adminOrders.filter((o) => o.status === 'approved');
  const revEgp = approvedOrders.reduce((s, o) => s + (Number(o.amountEgp) || 0), 0);
  const revUsd = approvedOrders.reduce((s, o) => s + (Number(o.amountUsd) || 0), 0);
  const pendingCount = adminOrders.filter((o) => o.status === 'pending').length;
  const activeLicCount = adminLicenses.filter((l) => l.status === 'active').length;
  const totalAvailCr = adminLicenses.reduce((s, l) => s + (Number(l.creditsBalance) || 0), 0);
  const totalUsedCr = adminLicenses.reduce((s, l) => s + (Number(l.creditsUsed) || 0), 0);

  const kpiHtml = `
    <div class="ahp-admin-kpis">
      <div class="ahp-admin-kpi"><small>${tr('المشتركون والحسابات', 'Registered Accounts')}</small><strong>${fmtNum(adminUsers.length)}</strong><span>${activeLicCount} ${tr('ترخيص نشط', 'active licenses')}</span></div>
      <div class="ahp-admin-kpi"><small>${tr('طلبات بانتظار التفعيل', 'Pending Orders')}</small><strong>${fmtNum(pendingCount)}</strong><span>${adminOrders.length} ${tr('إجمالي الطلبات', 'total orders')}</span></div>
      <div class="ahp-admin-kpi"><small>${tr('إيرادات الاشتراكات المعتمدة', 'Approved Revenue')}</small><strong>${fmtNum(revEgp)} EGP</strong><span>~$${fmtNum(revUsd)} USD</span></div>
      <div class="ahp-admin-kpi"><small>${tr('رصيد الكريدت المتاح / المستهلك', 'Active / Consumed Credits')}</small><strong>${fmtNum(totalAvailCr)} Cr</strong><span>${fmtNum(totalUsedCr)} Cr ${tr('تم استهلاكه', 'consumed in Premiere')}</span></div>
    </div>
  `;

  if (activeTab === 'orders') {
    body.innerHTML = kpiHtml + `
      <div class="ahp-table-wrap">
        <table class="ahp-table">
          <thead>
            <tr>
              <th>${tr('الطلب / التاريخ', 'Order / Date')}</th>
              <th>${tr('العميل', 'Customer')}</th>
              <th>${tr('الباقة والنوع', 'Plan & Type')}</th>
              <th>${tr('الدفع والمرجع', 'Payment & Ref')}</th>
              <th>${tr('الحالة', 'Status')}</th>
              <th>${tr('إجراء الأدمن', 'Admin Action')}</th>
            </tr>
          </thead>
          <tbody>
            ${adminOrders.length ? adminOrders.map((o) => `
              <tr>
                <td dir="ltr"><code>${esc(o.orderId)}</code><br><small>${fmtDate(o.createdAt)}</small></td>
                <td><strong>${esc(o.customerName || '—')}</strong><br><small dir="ltr">${esc(o.email)} · ${esc(o.phone || '')}</small></td>
                <td><span class="ahp-plan-chip">${esc(isAr() ? (PLANS[o.planId]?.nameAr || o.planName) : o.planName)}</span><br><small>${fmtNum(o.creditsRequested)} ${tr('كريدت', 'Cr')} · ${o.amountEgp} ${tr('ج.م', 'EGP')} (${esc(orderTypeLabel(o.orderType))})</small></td>
                <td><strong>${esc(payMethodLabel(o.paymentMethod))}</strong><br><code dir="ltr">${esc(o.paymentRef)}</code></td>
                <td><span class="ahp-status-badge is-${esc(o.status)}">${esc(statusLabel(o.status))}</span>${o.issuedLicenseKey ? `<br><code dir="ltr">${esc(o.issuedLicenseKey)}</code>` : ''}</td>
                <td>
                  ${o.status === 'pending' ? `
                    <div class="ahp-row-btns">
                      <button type="button" class="btn small btn--primary" data-approve-order="${esc(o.orderId)}">${tr('اعتماد وإرسال المفتاح للإيميل', 'Approve & Email Key')}</button>
                      <button type="button" class="btn small" data-reject-order="${esc(o.orderId)}">${tr('رفض', 'Reject')}</button>
                    </div>
                  ` : `
                    <div class="ahp-row-btns">
                      <span class="fine">${o.emailSent ? tr('✓ أُرسل للإيميل', '✓ Emailed') : tr('تمت المراجعة', 'Reviewed')}</span>
                      ${o.issuedLicenseKey ? `<button type="button" class="btn small" data-email-order="${esc(o.orderId)}">✉️ ${tr('إعادة إرسال', 'Resend')}</button>` : ''}
                    </div>
                  `}
                </td>
              </tr>
            `).join('') : `<tr><td colspan="6">${tr('لا توجد طلبات حالياً.', 'No orders yet.')}</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
    body.querySelectorAll('[data-approve-order]').forEach((btn) => btn.addEventListener('click', async () => {
      const ord = adminOrders.find((x) => x.orderId === btn.dataset.approveOrder);
      if (!ord) return;
      btn.disabled = true;
      btn.textContent = tr('جاري التفعيل…', 'Activating…');
      const useExisting = (ord.orderType === 'recharge' || ord.orderType === 'upgrade') ? (ord.existingLicenseKey || '') : '';
      const issued = await adminIssueOrRechargeLicense({
        uid: ord.uid,
        email: ord.email,
        customerName: ord.customerName,
        planId: ord.planId,
        existingKey: useExisting
      });
      btn.textContent = tr('جاري إرسال الإيميل…', 'Sending email…');
      const mailRes = await sendLicenseEmailToSubscriber({
        toEmail: ord.email,
        customerName: ord.customerName,
        plan: issued.plan,
        licenseKey: issued.licenseKey,
        creditsBalance: issued.creditsBalance,
        expiresAt: issued.expiresAt,
        maxDevices: issued.plan?.maxDevices || 1
      });
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'orders', ord.orderId), {
        status: 'approved',
        issuedLicenseKey: issued.licenseKey,
        emailSent: Boolean(mailRes.ok),
        emailSentAt: mailRes.ok ? nowIso : '',
        emailChannel: mailRes.channel || '',
        reviewedBy: ADMIN_EMAIL,
        reviewedAt: nowIso,
        updatedAt: nowIso
      });
      if (mailRes.ok) {
        await updateDoc(doc(db, 'licenses', issued.licenseKey), {
          emailSent: true,
          emailSentAt: nowIso
        }).catch(() => {});
      }
      logAdminAudit({
        category: 'admin',
        action: 'order_approved',
        targetEmail: ord.email,
        targetUid: ord.uid,
        licenseKey: issued.licenseKey,
        orderId: ord.orderId,
        summaryAr: `اعتماد طلب العضوية ${ord.orderId} للمشترك ${ord.email} وإرسال شهادة HTML (${mailRes.channel || 'html'})`,
        summaryEn: `Approved order ${ord.orderId} for ${ord.email} and dispatched HTML certificate (${mailRes.channel || 'html'})`
      });
    }));
    body.querySelectorAll('[data-email-order]').forEach((btn) => btn.addEventListener('click', async () => {
      const ord = adminOrders.find((x) => x.orderId === btn.dataset.emailOrder);
      if (!ord || !ord.issuedLicenseKey) return;
      btn.disabled = true;
      const lic = adminLicenses.find((l) => l.licenseKey === ord.issuedLicenseKey);
      const plan = PLANS[lic?.planId || ord.planId] || PLANS.pro;
      const mailRes = await sendLicenseEmailToSubscriber({
        toEmail: ord.email,
        customerName: ord.customerName,
        plan,
        licenseKey: ord.issuedLicenseKey,
        creditsBalance: lic?.creditsBalance || ord.creditsRequested || plan.credits,
        expiresAt: lic?.expiresAt || '',
        maxDevices: lic?.maxDevices || plan.maxDevices
      });
      if (mailRes.ok) {
        const nowIso = new Date().toISOString();
        await updateDoc(doc(db, 'orders', ord.orderId), { emailSent: true, emailSentAt: nowIso, emailChannel: mailRes.channel }).catch(() => {});
        btn.textContent = tr('✓ أُرسلت شهادة HTML', '✓ HTML Certificate Sent');
      } else {
        btn.textContent = tr('إعادة المحاولة', 'Retry HTML Send');
        btn.disabled = false;
      }
    }));
    body.querySelectorAll('[data-reject-order]').forEach((btn) => btn.addEventListener('click', async () => {
      const ord = adminOrders.find((x) => x.orderId === btn.dataset.rejectOrder);
      btn.disabled = true;
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'orders', btn.dataset.rejectOrder), {
        status: 'rejected',
        reviewedBy: ADMIN_EMAIL,
        reviewedAt: nowIso,
        updatedAt: nowIso
      });
      logAdminAudit({
        category: 'admin',
        action: 'order_rejected',
        targetEmail: ord?.email || '',
        targetUid: ord?.uid || '',
        orderId: btn.dataset.rejectOrder,
        summaryAr: `رفض طلب العضوية ${btn.dataset.rejectOrder} (${ord?.email || ''})`,
        summaryEn: `Rejected membership order ${btn.dataset.rejectOrder} (${ord?.email || ''})`
      });
    }));
    return;
  }

  if (activeTab === 'operations') {
    const opRows = adminLedger.filter((l) => l.type === 'consume' || l.type === 'admin_usage' || l.type === 'refund' || l.type === 'grant' || l.type === 'recharge' || l.type === 'membership_cancel');
    const execOps = adminLedger.filter((l) => l.type === 'consume' || l.type === 'admin_usage');
    const succeededCount = execOps.filter((l) => l.opStatus !== 'failed_refunded').length;
    const failedCount = execOps.filter((l) => l.opStatus === 'failed_refunded').length;
    const refundedCrTotal = adminLedger
      .filter((l) => l.type === 'refund')
      .reduce((s, l) => s + Math.max(0, Number(l.delta) || 0), 0);

    const q = adminOpsSearch.trim().toLowerCase();
    const filteredOps = opRows.filter((l) => {
      if (adminOpsFilter === 'succeeded' && !((l.type === 'consume' || l.type === 'admin_usage') && l.opStatus !== 'failed_refunded')) return false;
      if (adminOpsFilter === 'failed' && !(l.opStatus === 'failed_refunded' || l.type === 'refund')) return false;
      if (adminOpsFilter === 'account' && !['grant', 'recharge', 'membership_cancel'].includes(l.type)) return false;
      if (!q) return true;
      return [l.email, l.toolId, l.licenseKey, l.errorCode, l.errorDetail, l.outcomeAr, l.outcomeEn, l.deviceName]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });

    body.innerHTML = `
      <div class="ahp-admin-kpis">
        <div class="ahp-admin-kpi"><small>${tr('إجمالي العمليات المنفذة', 'Total Executed Operations')}</small><strong>${fmtNum(execOps.length)}</strong><span>${tr('عبر جميع المشتركين والأدمن', 'Across all subscribers & Admin')}</span></div>
        <div class="ahp-admin-kpi"><small>${tr('✓ العمليات الناجحة', '✓ Succeeded Operations')}</small><strong style="color:#6ef2c0">${fmtNum(succeededCount)}</strong><span>${execOps.length ? Math.round((succeededCount / execOps.length) * 100) : 100}% ${tr('نسبة النجاح', 'success rate')}</span></div>
        <div class="ahp-admin-kpi"><small>${tr('↩ العمليات الفاشلة المستردة', '↩ Failed & Auto-Refunded')}</small><strong style="color:#fde68a">${fmtNum(failedCount)}</strong><span>${tr('رد فوري تلقائي عند أي خطأ أو انقطاع', 'Instant refund on bug / connection drop')}</span></div>
        <div class="ahp-admin-kpi"><small>${tr('إجمالي الكريدت المسترد للمشتركين', 'Total Auto-Refunded Credits')}</small><strong style="color:#a9c7ff">+${fmtNum(refundedCrTotal)} Cr</strong><span>${tr('حماية كاملة لرصيد المشتركين', '100% subscriber balance protection')}</span></div>
      </div>

      <div class="ahp-filter-bar">
        <div class="ahp-filter-pills" role="tablist">
          <button type="button" class="ahp-filter-pill" data-ops-filter="all" aria-pressed="${adminOpsFilter === 'all'}">${tr('كل الحركات', 'All Movements')} (${opRows.length})</button>
          <button type="button" class="ahp-filter-pill" data-ops-filter="succeeded" aria-pressed="${adminOpsFilter === 'succeeded'}">✓ ${tr('الناجحة', 'Succeeded')} (${succeededCount})</button>
          <button type="button" class="ahp-filter-pill" data-ops-filter="failed" aria-pressed="${adminOpsFilter === 'failed'}">↩ ${tr('الفاشلة والمستردة', 'Failed & Refunded')} (${failedCount})</button>
          <button type="button" class="ahp-filter-pill" data-ops-filter="account" aria-pressed="${adminOpsFilter === 'account'}">💳 ${tr('الشحن والعضويات', 'Grants & Memberships')}</button>
        </div>
        <input type="search" id="ahpOpsSearchInput" style="max-width:310px" value="${esc(adminOpsSearch)}" placeholder="${tr('ابحث بإيميل المشترك أو اسم الأداة أو سبب الفشل…', 'Search email, tool, license, or error code…')}">
      </div>

      <div class="ahp-table-wrap">
        <table class="ahp-table">
          <thead>
            <tr>
              <th>${tr('التوقيت', 'Timestamp')}</th>
              <th>${tr('المشترك والجهاز', 'Subscriber & Device')}</th>
              <th>${tr('الأداة / العملية وما حدث بالتفصيل', 'Operation & Detailed Outcome')}</th>
              <th>${tr('الحالة', 'Status')}</th>
              <th>${tr('الكريدت / الاسترداد', 'Credit Delta')}</th>
              <th>${tr('الرصيد بعدها', 'Balance After')}</th>
            </tr>
          </thead>
          <tbody>
            ${filteredOps.length ? filteredOps.map((l) => {
              const isAdm = l.type === 'admin_usage' || l.balanceLabel === 'INFINITY' || Number(l.balanceAfter) < 0;
              const isRefund = l.type === 'refund';
              const isFailed = l.opStatus === 'failed_refunded' || isRefund;
              const isCancel = l.type === 'membership_cancel';
              const isGrant = l.type === 'grant' || l.type === 'recharge';
              const badgeCls = isCancel ? 'is-cancelled' : (isFailed ? 'is-refunded' : (isGrant ? 'is-approved' : (l.opStatus === 'running' ? 'is-running' : 'is-succeeded')));
              const badgeTxt = isCancel
                ? tr('🚫 إلغاء عضوية', '🚫 Cancelled')
                : isRefund
                  ? tr('↩ رد فوري للكريدت', '↩ Instant Refund')
                  : (l.opStatus === 'failed_refunded'
                    ? tr('↩ فشلت · مستردة', '↩ Failed · Refunded')
                    : (isGrant ? tr('💳 شحن / تفعيل', '💳 Plan Grant') : (l.opStatus === 'running' ? tr('⏳ جارية', '⏳ Running') : tr('✓ ناجحة', '✓ Succeeded'))));
              const detailTxt = isAr()
                ? (l.outcomeAr || l.errorDetail || '')
                : (l.outcomeEn || l.errorDetail || '');
              return `
                <tr>
                  <td dir="ltr"><small>${esc(String(l.createdAt || '').replace('T', ' ').slice(0, 19) || '—')}</small></td>
                  <td>
                    <strong dir="ltr">${esc(l.email || '—')}</strong>
                    ${l.licenseKey ? `<br><code dir="ltr" style="font-size:11px">${esc(l.licenseKey)}</code>` : ''}
                    ${l.deviceName || l.deviceId ? `<br><small dir="ltr" style="opacity:.75">${esc(l.deviceName || l.deviceId)}</small>` : ''}
                  </td>
                  <td>
                    <strong>${esc(toolDisplayName(l.toolId || l.type))}</strong>
                    ${detailTxt ? `<span class="ahp-op-detail ${isFailed ? 'is-err' : ''}">${esc(detailTxt)}${l.errorCode ? ` [${esc(l.errorCode)}]` : ''}</span>` : ''}
                  </td>
                  <td><span class="ahp-status-badge ${badgeCls}">${esc(badgeTxt)}</span></td>
                  <td dir="ltr" class="${isAdm ? 'is-plus' : (l.delta >= 0 ? 'is-plus' : 'is-minus')}">${isAdm ? `0 (⚡${fmtNum(l.trackedUnits || 0)})` : `${l.delta >= 0 ? '+' : ''}${fmtNum(l.delta)} Cr`}</td>
                  <td dir="ltr">${isAdm ? '∞' : `${fmtNum(l.balanceAfter)} Cr`}</td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="6">${tr('لا توجد عمليات مطابقة للبحث.', 'No matching operations found.')}</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
    body.querySelectorAll('[data-ops-filter]').forEach((b) => b.addEventListener('click', () => {
      adminOpsFilter = b.dataset.opsFilter;
      renderAdminBody();
    }));
    document.getElementById('ahpOpsSearchInput')?.addEventListener('input', (e) => {
      adminOpsSearch = e.target.value;
      renderAdminBody();
      const inp = document.getElementById('ahpOpsSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    return;
  }

  if (activeTab === 'audit') {
    const q = adminAuditSearch.trim().toLowerCase();
    const filteredAudit = adminAuditLogs.filter((a) => {
      if (adminAuditFilter !== 'all' && String(a.category || '').toLowerCase() !== adminAuditFilter) return false;
      if (!q) return true;
      return [a.auditId, a.action, a.actorEmail, a.targetEmail, a.licenseKey, a.orderId, a.summaryAr, a.summaryEn]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });

    body.innerHTML = kpiHtml + `
      <div class="ahp-filter-bar">
        <div class="ahp-filter-pills" role="tablist">
          <button type="button" class="ahp-filter-pill" data-audit-filter="all" aria-pressed="${adminAuditFilter === 'all'}">${tr('كل الأرشيف', 'All Audit Events')} (${adminAuditLogs.length})</button>
          <button type="button" class="ahp-filter-pill" data-audit-filter="admin" aria-pressed="${adminAuditFilter === 'admin'}">👑 ${tr('عمليات الأدمن', 'Admin Operations')}</button>
          <button type="button" class="ahp-filter-pill" data-audit-filter="account" aria-pressed="${adminAuditFilter === 'account'}">👤 ${tr('حركات الحسابات والاسترداد', 'Account & Auto-Refunds')}</button>
          <button type="button" class="ahp-filter-pill" data-audit-filter="security" aria-pressed="${adminAuditFilter === 'security'}">🔐 ${tr('الأمان والمفاتيح', 'Security & Keys')}</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="search" id="ahpAuditSearchInput" style="min-width:250px" value="${esc(adminAuditSearch)}" placeholder="${tr('ابحث في أرشيف الأدمن والحسابات…', 'Search audit archive…')}">
          <button type="button" class="btn small" id="ahpExportAuditJsonBtn">⬇ ${tr('تصدير JSON', 'Export JSON')}</button>
        </div>
      </div>

      <div class="ahp-table-wrap">
        <table class="ahp-table">
          <thead>
            <tr>
              <th>ID / ${tr('التوقيت', 'Time')}</th>
              <th>${tr('نوع العملية', 'Action')}</th>
              <th>${tr('المنفّذ', 'Actor')}</th>
              <th>${tr('الحساب / الترخيص المستهدف', 'Target Account / Key')}</th>
              <th>${tr('تفاصيل الحركة', 'Audit Details')}</th>
            </tr>
          </thead>
          <tbody>
            ${filteredAudit.length ? filteredAudit.map((a) => {
              const isDanger = /cancel|delete|reject/i.test(a.action || '');
              const isRefundAct = /refund/i.test(a.action || '');
              const badgeCls = isDanger ? 'is-cancelled' : (isRefundAct ? 'is-refunded' : (a.actorRole === 'admin' ? 'is-admin-act' : 'is-active'));
              return `
                <tr>
                  <td dir="ltr"><code>${esc(a.auditId || '—')}</code><br><small>${esc(String(a.createdAt || '').replace('T', ' ').slice(0, 19))}</small></td>
                  <td><span class="ahp-status-badge ${badgeCls}" dir="ltr">${esc(a.action || a.category)}</span></td>
                  <td dir="ltr"><strong>${esc(a.actorEmail || 'system')}</strong><br><small>${esc(a.actorRole || '')}</small></td>
                  <td dir="ltr">
                    ${a.targetEmail ? `<strong>${esc(a.targetEmail)}</strong>` : '—'}
                    ${a.licenseKey ? `<br><code style="font-size:11px">${esc(a.licenseKey)}</code>` : ''}
                    ${a.orderId ? `<br><small>${esc(a.orderId)}</small>` : ''}
                  </td>
                  <td><strong>${esc(isAr() ? (a.summaryAr || a.summaryEn) : (a.summaryEn || a.summaryAr))}</strong></td>
                </tr>
              `;
            }).join('') : `<tr><td colspan="5">${tr('لا توجد سجلات في أرشيف الأدمن والحسابات حتى الآن.', 'No audit archive records yet.')}</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
    body.querySelectorAll('[data-audit-filter]').forEach((b) => b.addEventListener('click', () => {
      adminAuditFilter = b.dataset.auditFilter;
      renderAdminBody();
    }));
    document.getElementById('ahpAuditSearchInput')?.addEventListener('input', (e) => {
      adminAuditSearch = e.target.value;
      renderAdminBody();
      const inp = document.getElementById('ahpAuditSearchInput');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    document.getElementById('ahpExportAuditJsonBtn')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(filteredAudit, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `anyheroespro-admin-audit-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    });
    return;
  }

  if (activeTab === 'issue') {
    body.innerHTML = kpiHtml + `
      <form id="ahpAdminIssueForm" class="ahp-saas-form ahp-admin-issue">
        <h3>${tr('توليد مفتاح ترخيص مباشر للعميل في قاعدة بيانات Firebase', 'Generate Direct Commercial License Key in Firebase')}</h3>
        <div class="ahp-form-row">
          <label>${tr('بريد العميل الإلكتروني', 'Customer Email')}
            <input type="email" name="email" dir="ltr" required placeholder="client@studio.com">
          </label>
          <label>${tr('اسم العميل / الاستوديو', 'Customer / Studio Name')}
            <input type="text" name="customerName" required placeholder="Studio Name">
          </label>
        </div>
        <div class="ahp-form-row">
          <label>${tr('الباقة', 'Plan Tier')}
            <select name="planId" id="ahpAdminPlanSelect">
              <option value="beginner">Beginner — 1,000 Credits (200 EGP / $4)</option>
              <option value="advanced">Advanced — 2,000 Credits (350 EGP / $7)</option>
              <option value="pro" selected>Pro — 3,000 Credits (500 EGP / $10)</option>
              <option value="pro_max">Pro Max — 7,000 Credits (1,000 EGP / $20)</option>
            </select>
          </label>
          <label>${tr('عدد الكريدت (اتركه 0 لقيمة الباقة التلقائية)', 'Custom Credits (0 = Plan Default)')}
            <input type="number" name="customCredits" min="0" max="500000" value="0" dir="ltr">
          </label>
          <label>${tr('الحد الأقصى للأجهزة', 'Max Workstations')}
            <input type="number" name="maxDevices" min="1" max="20" value="3" dir="ltr">
          </label>
          <label>${tr('مدة الصلاحية (بالأيام)', 'Validity (Days)')}
            <input type="number" name="durationDays" min="1" max="1095" value="30" dir="ltr">
          </label>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <button type="submit" class="btn btn--primary">${tr('توليد المفتاح وإرساله لإيميل المشترك فوراً ⚡', 'Generate & Email License Certificate Now ⚡')}</button>
          <button type="button" class="btn" id="ahpPreviewCertEmailBtn">👁️ ${tr('معاينة تصميم الإيميل الرسمي وإرسال تجربة لبريدي', 'Preview Official Email Design & Send Test')}</button>
        </div>
      </form>
      <div id="ahpEmailPreviewSlot"></div>
      ${lastIssuedText ? `
        <div class="ahp-license-vault-box">
          <pre class="ahp-issued-card" dir="ltr">${esc(lastIssuedText)}</pre>
          <button type="button" class="btn small btn--primary" id="ahpCopyIssuedCard">${tr('نسخ بطاقة التفعيل لإرسالها للعميل', 'Copy Activation Card')}</button>
        </div>
      ` : ''}
    `;
    document.getElementById('ahpAdminPlanSelect')?.addEventListener('change', (e) => {
      const p = PLANS[e.target.value];
      if (p) body.querySelector('input[name="maxDevices"]').value = String(p.maxDevices);
    });
    document.getElementById('ahpAdminIssueForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const customerName = String(fd.get('customerName') || '').trim();
      const planId = String(fd.get('planId') || 'pro');
      const customCredits = Number(fd.get('customCredits') || 0);
      const maxDevices = Number(fd.get('maxDevices') || 3);
      const durationDays = Number(fd.get('durationDays') || 30);

      // Link automatically if customer already registered a Firebase user profile
      const matchedUser = adminUsers.find((u) => (u.email || '').toLowerCase() === email);
      const res = await adminIssueOrRechargeLicense({
        uid: matchedUser?.uid || '',
        email,
        customerName,
        planId,
        customCredits,
        maxDevices,
        durationDays
      });
      const mailRes = await sendLicenseEmailToSubscriber({
        toEmail: email,
        customerName,
        plan: res.plan,
        licenseKey: res.licenseKey,
        creditsBalance: res.creditsBalance,
        expiresAt: res.expiresAt,
        maxDevices
      });
      if (mailRes.ok) {
        await updateDoc(doc(db, 'licenses', res.licenseKey), {
          emailSent: true,
          emailSentAt: new Date().toISOString()
        }).catch(() => {});
      }
      lastIssuedText = [
        'anyheroespro Commercial License — MarGerges Plus',
        `Customer: ${customerName} <${email}>`,
        `Plan: ${res.plan.nameEn} (${fmtNum(res.creditsBalance)} Credits)`,
        `License Key: ${res.licenseKey}`,
        `Expires: ${fmtDate(res.expiresAt)}`,
        `Email Delivery: ${mailRes.ok ? `✓ Official Website-Themed HTML Email Sent (${mailRes.channel})` : 'Pending retry — click Email Key in Licenses tab'}`,
        'Activate in Adobe Premiere Pro -> Window -> Extensions -> anyheroespro -> Sign In + Paste Key'
      ].join('\n');
      renderAdminBody();
    });
    document.getElementById('ahpCopyIssuedCard')?.addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(lastIssuedText); e.currentTarget.textContent = '✓ Copied'; } catch {}
    });
    document.getElementById('ahpPreviewCertEmailBtn')?.addEventListener('click', () => {
      const slot = document.getElementById('ahpEmailPreviewSlot');
      if (!slot) return;
      const planVal = document.getElementById('ahpAdminPlanSelect')?.value || 'pro';
      const p = PLANS[planVal] || PLANS.pro;
      const sample = buildLicenseEmailContent({
        toEmail: body.querySelector('input[name="email"]')?.value?.trim() || 'subscriber@studio.com',
        customerName: body.querySelector('input[name="customerName"]')?.value?.trim() || 'Mina Post Studio',
        plan: p,
        licenseKey: 'AHP-2027-PRO9-7X4K-9M2Q',
        creditsBalance: p.credits,
        expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        maxDevices: p.maxDevices
      });
      slot.innerHTML = `
        <div class="ahp-license-vault-box" style="display:block;margin-top:14px">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px">
            <strong>✉️ ${tr('معاينة حية لرسالة الترخيص الرسمية من anyheroespro@margergesplus.com', 'Live Preview of Official HTML License Email from anyheroespro@margergesplus.com')}</strong>
            <button type="button" class="btn small btn--primary" id="ahpSendSelfTestEmailBtn">🚀 ${tr('إرسال نسخة تجريبية لبريدي الآن', 'Send Test Email to My Inbox')}</button>
          </div>
          <iframe title="License Email Preview" style="width:100%;height:540px;border:1px solid #324468;border-radius:14px;background:#07080c" srcdoc="${esc(sample.html)}"></iframe>
        </div>
      `;
      document.getElementById('ahpSendSelfTestEmailBtn')?.addEventListener('click', async (ev) => {
        const b = ev.currentTarget;
        b.disabled = true;
        b.textContent = tr('جاري الإرسال…', 'Sending…');
        const r = await sendLicenseEmailToSubscriber({
          toEmail: ADMIN_EMAIL,
          customerName: 'Gerges Hany · Founder Test',
          plan: p,
          licenseKey: 'AHP-TEST-DEMO-2027-PRO1',
          creditsBalance: p.credits,
          expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
          maxDevices: p.maxDevices
        });
        b.textContent = r.ok ? tr('✓ تم إرسال الإيميل المصمم لبريدك!', '✓ Official HTML Email Sent!') : tr('أعد المحاولة بعد ربط Gmail', 'Retry after Gmail connect');
        b.disabled = false;
      });
    });
    return;
  }

  if (activeTab === 'licenses') {
    const q = adminSearchQuery.trim().toLowerCase();
    const filtered = adminLicenses.filter((l) =>
      !q ||
      String(l.licenseKey || '').toLowerCase().includes(q) ||
      String(l.email || '').toLowerCase().includes(q) ||
      String(l.customerName || '').toLowerCase().includes(q)
    );
    const filteredUsers = adminUsers.filter((u) => {
      if (String(u.email || '').toLowerCase() === ADMIN_EMAIL) return false;
      if (!q) return true;
      return [u.email, u.displayName, u.licenseKey, u.uid, u.planName]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });

    body.innerHTML = kpiHtml + `
      <div class="ahp-admin-toolbar">
        <input type="search" id="ahpLicSearch" value="${esc(adminSearchQuery)}" placeholder="${tr('ابحث بمفتاح AHP-... أو إيميل أو اسم المشترك لإدارة أو إلغاء أو مسح العضوية…', 'Search by AHP-... key, email, or subscriber name to manage, cancel, or delete…')}">
      </div>
      <div class="ahp-history-grid">
        <div>
          <h3>${tr('🔑 التراخيص والعضويات المصدَرة (تحكم كامل · إلغاء أو مسح نهائي في أي وقت)', '🔑 Issued Licenses & Memberships (Full Control · Cancel or Delete Anytime)')}</h3>
          <div class="ahp-table-wrap">
            <table class="ahp-table">
              <thead>
                <tr>
                  <th>${tr('مفتاح الترخيص', 'License Key')}</th>
                  <th>${tr('المشترك', 'Subscriber')}</th>
                  <th>${tr('الباقة', 'Plan')}</th>
                  <th>${tr('رصيد الـ Credits', 'Credits Balance')}</th>
                  <th>${tr('الأجهزة', 'Devices')}</th>
                  <th>${tr('الحالة / الانتهاء', 'Status / Expiry')}</th>
                  <th>${tr('تحكم الأدمن وإدارة العضوية', 'Admin Membership Controls')}</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length ? filtered.map((l) => {
                  const isFounderLic = String(l.email || '').toLowerCase() === ADMIN_EMAIL;
                  return `
                  <tr>
                    <td dir="ltr"><code>${esc(l.licenseKey)}</code></td>
                    <td><strong>${esc(l.customerName || '—')}</strong><br><small dir="ltr">${esc(l.email || '')}</small></td>
                    <td><span class="ahp-plan-chip">${esc(isAr() ? (PLANS[l.planId]?.nameAr || l.planName) : (l.planName || l.planId))}</span></td>
                    <td dir="ltr"><strong>${fmtNum(l.creditsBalance)}</strong> / ${fmtNum(l.creditsQuota)} Cr<br><small>${tr('مستهلك', 'Used')}: ${fmtNum(l.creditsUsed || 0)}</small></td>
                    <td dir="ltr">${(l.boundDevices || []).length} / ${l.maxDevices || 1}</td>
                    <td><span class="ahp-status-badge is-${esc(l.status)}">${esc(statusLabel(l.status))}</span><br><small dir="ltr">${fmtDate(l.expiresAt)}</small></td>
                    <td>
                      <div class="ahp-row-btns">
                        <button type="button" class="btn small btn--primary" data-email-lic="${esc(l.licenseKey)}">✉️ ${tr('شهادة HTML', 'Email HTML')}</button>
                        <button type="button" class="btn small" data-topup-lic="${esc(l.licenseKey)}" data-amt="1000">+1,000 Cr</button>
                        <button type="button" class="btn small" data-topup-lic="${esc(l.licenseKey)}" data-amt="3000">+3,000 Cr</button>
                        <button type="button" class="btn small" data-reset-dev="${esc(l.licenseKey)}">${tr('فك الأجهزة', 'Reset PC')}</button>
                        <button type="button" class="btn small" data-toggle-lic="${esc(l.licenseKey)}" data-cur="${esc(l.status)}">${l.status === 'active' ? tr('تجميد', 'Suspend') : tr('تفعيل', 'Activate')}</button>
                        ${!isFounderLic ? `
                          ${l.status !== 'cancelled' ? `<button type="button" class="btn small btn--warn" data-cancel-lic="${esc(l.licenseKey)}">🚫 ${tr('إلغاء العضوية', 'Cancel Membership')}</button>` : ''}
                          <button type="button" class="btn small btn--danger" data-delete-lic="${esc(l.licenseKey)}">🗑️ ${tr('مسح نهائي', 'Delete')}</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;}).join('') : `<tr><td colspan="7">${tr('لا توجد تراخيص مطابقة.', 'No matching licenses.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3>${tr('👥 دليل كافة حسابات المشتركين المسجلة في النظام', '👥 All Registered Subscriber Accounts Directory')} (${filteredUsers.length})</h3>
          <div class="ahp-table-wrap">
            <table class="ahp-table">
              <thead>
                <tr>
                  <th>${tr('المشترك والبريد', 'Subscriber & Email')}</th>
                  <th>${tr('حالة العضوية', 'Membership Status')}</th>
                  <th>${tr('الترخيص والرصيد', 'License & Balance')}</th>
                  <th>${tr('تاريخ التسجيل', 'Registered')}</th>
                  <th>${tr('إلغاء / مسح العضوية', 'Cancel / Delete Membership')}</th>
                </tr>
              </thead>
              <tbody>
                ${filteredUsers.length ? filteredUsers.map((u) => `
                  <tr>
                    <td><strong>${esc(u.displayName || '—')}</strong><br><small dir="ltr">${esc(u.email || '')}</small></td>
                    <td><span class="ahp-status-badge is-${esc(u.subscriptionStatus || 'none')}">${esc(statusLabel(u.subscriptionStatus || 'none'))}</span></td>
                    <td dir="ltr">${u.licenseKey ? `<code>${esc(u.licenseKey)}</code> · <strong>${fmtNum(u.creditsBalance)} Cr</strong>` : '<span class="fine">—</span>'}</td>
                    <td dir="ltr">${fmtDate(u.createdAt || u.updatedAt)}</td>
                    <td>
                      <div class="ahp-row-btns">
                        ${u.subscriptionStatus !== 'cancelled' && (u.licenseKey || u.subscriptionStatus === 'active') ? `
                          <button type="button" class="btn small btn--warn" data-cancel-user="${esc(u.uid)}" data-user-email="${esc(u.email || '')}">🚫 ${tr('إلغاء العضوية', 'Cancel Membership')}</button>
                        ` : ''}
                        <button type="button" class="btn small btn--danger" data-delete-user="${esc(u.uid)}" data-user-email="${esc(u.email || '')}">🗑️ ${tr('مسح العضوية والحساب نهائياً', 'Delete Account & Membership')}</button>
                      </div>
                    </td>
                  </tr>
                `).join('') : `<tr><td colspan="5">${tr('لا توجد حسابات مشتركين مسجلة حالياً.', 'No subscriber accounts registered yet.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    document.getElementById('ahpLicSearch')?.addEventListener('input', (e) => {
      adminSearchQuery = e.target.value;
      renderAdminBody();
      const inp = document.getElementById('ahpLicSearch');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
    body.querySelectorAll('[data-email-lic]').forEach((btn) => btn.addEventListener('click', async () => {
      const lic = adminLicenses.find((x) => x.licenseKey === btn.dataset.emailLic);
      if (!lic || !lic.email) return;
      btn.disabled = true;
      const plan = PLANS[lic.planId] || PLANS.pro;
      const mailRes = await sendLicenseEmailToSubscriber({
        toEmail: lic.email,
        customerName: lic.customerName,
        plan,
        licenseKey: lic.licenseKey,
        creditsBalance: lic.creditsBalance,
        expiresAt: lic.expiresAt,
        maxDevices: lic.maxDevices || plan.maxDevices
      });
      if (mailRes.ok) {
        await updateDoc(doc(db, 'licenses', lic.licenseKey), { emailSent: true, emailSentAt: new Date().toISOString() }).catch(() => {});
        btn.textContent = tr('✓ أُرسل HTML', '✓ HTML Sent');
      } else {
        btn.textContent = tr('إعادة المحاولة', 'Retry');
        btn.disabled = false;
      }
    }));
    body.querySelectorAll('[data-topup-lic]').forEach((btn) => btn.addEventListener('click', async () => {
      const key = btn.dataset.topupLic;
      const amt = Number(btn.dataset.amt || 1000);
      const lic = adminLicenses.find((x) => x.licenseKey === key);
      if (!lic) return;
      btn.disabled = true;
      await adminIssueOrRechargeLicense({
        uid: lic.uid || '',
        email: lic.email || '',
        customerName: lic.customerName || '',
        planId: lic.planId || 'pro',
        customCredits: amt,
        existingKey: key
      });
    }));
    body.querySelectorAll('[data-reset-dev]').forEach((btn) => btn.addEventListener('click', async () => {
      const lic = adminLicenses.find((x) => x.licenseKey === btn.dataset.resetDev);
      btn.disabled = true;
      await updateDoc(doc(db, 'licenses', btn.dataset.resetDev), {
        boundDevices: [],
        deviceMeta: {},
        updatedAt: new Date().toISOString()
      });
      logAdminAudit({
        category: 'admin',
        action: 'devices_reset',
        targetEmail: lic?.email || '',
        targetUid: lic?.uid || '',
        licenseKey: btn.dataset.resetDev,
        summaryAr: `فك ربط أجهزة المونتاج للترخيص ${btn.dataset.resetDev}`,
        summaryEn: `Reset bound workstations for license ${btn.dataset.resetDev}`
      });
    }));
    body.querySelectorAll('[data-toggle-lic]').forEach((btn) => btn.addEventListener('click', async () => {
      const lic = adminLicenses.find((x) => x.licenseKey === btn.dataset.toggleLic);
      btn.disabled = true;
      const next = btn.dataset.cur === 'active' ? 'suspended' : 'active';
      await updateDoc(doc(db, 'licenses', btn.dataset.toggleLic), {
        status: next,
        updatedAt: new Date().toISOString()
      });
      logAdminAudit({
        category: 'admin',
        action: next === 'active' ? 'license_reactivated' : 'license_suspended',
        targetEmail: lic?.email || '',
        targetUid: lic?.uid || '',
        licenseKey: btn.dataset.toggleLic,
        summaryAr: `${next === 'active' ? 'إعادة تفعيل' : 'تجميد'} الترخيص ${btn.dataset.toggleLic} (${lic?.email || ''})`,
        summaryEn: `${next === 'active' ? 'Reactivated' : 'Suspended'} license ${btn.dataset.toggleLic} (${lic?.email || ''})`
      });
    }));
    bindTwoStepConfirm(body, '[data-cancel-lic]', 'تأكيد إلغاء العضوية؟', 'Confirm Cancel?', async (btn) => {
      const lic = adminLicenses.find((x) => x.licenseKey === btn.dataset.cancelLic);
      if (lic) {
        await adminCancelSubscriberMembership({
          licenseKey: lic.licenseKey,
          uid: lic.uid || '',
          email: lic.email || '',
          customerName: lic.customerName || ''
        });
      }
    });
    bindTwoStepConfirm(body, '[data-delete-lic]', 'تأكيد المسح النهائي؟', 'Confirm Permanent Delete?', async (btn) => {
      const lic = adminLicenses.find((x) => x.licenseKey === btn.dataset.deleteLic);
      if (lic) {
        await adminDeleteSubscriberMembershipPermanently({
          licenseKey: lic.licenseKey,
          uid: lic.uid || '',
          email: lic.email || '',
          customerName: lic.customerName || ''
        });
      }
    });
    bindTwoStepConfirm(body, '[data-cancel-user]', 'تأكيد إلغاء العضوية؟', 'Confirm Cancel?', async (btn) => {
      const usr = adminUsers.find((u) => u.uid === btn.dataset.cancelUser);
      await adminCancelSubscriberMembership({
        licenseKey: usr?.licenseKey || '',
        uid: btn.dataset.cancelUser,
        email: btn.dataset.userEmail || usr?.email || '',
        customerName: usr?.displayName || ''
      });
    });
    bindTwoStepConfirm(body, '[data-delete-user]', 'تأكيد المسح النهائي؟', 'Confirm Permanent Delete?', async (btn) => {
      const usr = adminUsers.find((u) => u.uid === btn.dataset.deleteUser);
      await adminDeleteSubscriberMembershipPermanently({
        licenseKey: usr?.licenseKey || '',
        uid: btn.dataset.deleteUser,
        email: btn.dataset.userEmail || usr?.email || '',
        customerName: usr?.displayName || ''
      });
    });
    return;
  }

  if (activeTab === 'analytics') {
    const consumeRows = adminLedger.filter((l) => l.type === 'consume' || l.type === 'admin_usage');
    const byFeature = new Map();
    const bySubscriber = new Map();
    let totalTrackedOps = 0;
    let totalTrackedCr = 0;

    for (const row of consumeRows) {
      const tId = row.toolId || 'studio_tool';
      const units = Math.max(0, Number(row.trackedUnits || Math.abs(Number(row.delta || 0))));
      totalTrackedOps += 1;
      totalTrackedCr += units;

      const curF = byFeature.get(tId) || { toolId: tId, runs: 0, credits: 0, lastAt: '' };
      curF.runs += 1;
      curF.credits += units;
      if (String(row.createdAt || '') > curF.lastAt) curF.lastAt = String(row.createdAt || '');
      byFeature.set(tId, curF);

      const em = String(row.email || row.uid || 'unknown').toLowerCase();
      const curU = bySubscriber.get(em) || { email: em, runs: 0, credits: 0, isAdmin: row.type === 'admin_usage', topToolCounts: {} };
      curU.runs += 1;
      curU.credits += units;
      curU.topToolCounts[tId] = (curU.topToolCounts[tId] || 0) + 1;
      bySubscriber.set(em, curU);
    }

    const rankedFeatures = [...byFeature.values()].sort((a, b) => (b.runs - a.runs) || (b.credits - a.credits));
    const maxRuns = Math.max(1, rankedFeatures[0]?.runs || 1);
    const rankedUsers = [...bySubscriber.values()].sort((a, b) => b.credits - a.credits);

    body.innerHTML = kpiHtml + `
      <div class="ahp-history-grid">
        <div>
          <h3>${tr('📊 تقرير أكثر الميزات والأدوات استخداماً داخل Premiere Pro', '📊 Most-Used Premiere Pro Features & Tools Report')}</h3>
          <p class="fine" style="max-width:none;margin:4px 0 12px">${tr(`إجمالي العمليات المسجّلة: ${fmtNum(totalTrackedOps)} عملية (${fmtNum(totalTrackedCr)} كريدت تشغيلي موزون عبر المشتركين والأدمن)`, `Total metered runs: ${fmtNum(totalTrackedOps)} operations (${fmtNum(totalTrackedCr)} weighted credit units across subscribers & Admin)`)}</p>
          ${rankedFeatures.length ? `
            <div class="ahp-table-wrap">
              <table class="ahp-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>${tr('الميزة / الأداة', 'Feature / Tool')}</th>
                    <th>${tr('عدد مرات الاستخدام', 'Runs')}</th>
                    <th>${tr('إجمالي الكريدت المستهلك', 'Total Credits')}</th>
                    <th>${tr('نسبة الاستحواذ', 'Share')}</th>
                  </tr>
                </thead>
                <tbody>
                  ${rankedFeatures.map((f, idx) => {
                    const sharePct = totalTrackedOps > 0 ? Math.round((f.runs / totalTrackedOps) * 100) : 0;
                    const barW = Math.max(6, Math.round((f.runs / maxRuns) * 100));
                    return `
                      <tr>
                        <td dir="ltr"><strong>#${idx + 1}</strong></td>
                        <td><strong>${esc(toolDisplayName(f.toolId))}</strong><br><code dir="ltr" style="font-size:11px;opacity:.75">${esc(f.toolId)}</code></td>
                        <td dir="ltr"><strong>${fmtNum(f.runs)}</strong> ${tr('مرة', 'runs')}</td>
                        <td dir="ltr"><strong>⚡ ${fmtNum(f.credits)} Cr</strong></td>
                        <td style="min-width:150px">
                          <div style="display:flex;align-items:center;gap:8px" dir="ltr">
                            <div class="ahp-credit-bar" style="flex:1;height:8px"><span style="width:${barW}%"></span></div>
                            <strong>${sharePct}%</strong>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p class="fine">${tr('سيظهر ترتيب الميزات تلقائياً هنا فور تشغيل أي أداة داخل Premiere Pro.', 'Feature ranking populates live as soon as tools are run inside Premiere Pro.')}</p>`}
        </div>

        <div>
          <h3>${tr('👥 أرشيف ومعدل استهلاك كل مشترك (معزول ومستقل بكل بريد إلكتروني)', '👥 Per-Subscriber Isolated Usage & Burn-Rate Archive')}</h3>
          ${rankedUsers.length ? `
            <div class="ahp-table-wrap">
              <table class="ahp-table">
                <thead>
                  <tr>
                    <th>${tr('بريد الحساب المستقل', 'Subscriber Email')}</th>
                    <th>${tr('الباقة والرصيد الحالي', 'Plan & Live Balance')}</th>
                    <th>${tr('إجمالي العمليات والاستهلاك', 'Operations & Consumed')}</th>
                    <th>${tr('أكثر ميزة يستخدمها', 'Top Used Feature')}</th>
                  </tr>
                </thead>
                <tbody>
                  ${rankedUsers.map((u) => {
                    const matchedLic = adminLicenses.find((l) => String(l.email || '').toLowerCase() === u.email);
                    const topToolId = Object.entries(u.topToolCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
                    const isFounderRow = u.email === ADMIN_EMAIL || u.isAdmin;
                    return `
                      <tr>
                        <td dir="ltr"><strong>${esc(u.email)}</strong></td>
                        <td>
                          ${isFounderRow
                            ? `<span class="ahp-plan-chip">👑 Admin · ∞</span>`
                            : matchedLic
                              ? `<span class="ahp-plan-chip">${esc(matchedLic.planName)}</span> · <strong dir="ltr">${fmtNum(matchedLic.creditsBalance)} / ${fmtNum(matchedLic.creditsQuota)} Cr</strong>`
                              : `<span class="fine">—</span>`}
                        </td>
                        <td dir="ltr"><strong>${fmtNum(u.runs)}</strong> ops · <strong>⚡ ${fmtNum(u.credits)} Cr</strong></td>
                        <td>${topToolId ? esc(toolDisplayName(topToolId)) : '—'}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p class="fine">${tr('لا توجد حركات استهلاك مسجلة بعد.', 'No subscriber consumption recorded yet.')}</p>`}
        </div>
      </div>
    `;
    return;
  }

  if (activeTab === 'support') {
    body.innerHTML = kpiHtml + `
      <div>
        <h3>${tr('🐞 صندوق البلاغات التقنية واستفسارات المشتركين المباشرة', '🐞 Direct Bug Reports & Subscriber Support Inbox')}</h3>
        <div class="ahp-table-wrap">
          <table class="ahp-table">
            <thead>
              <tr>
                <th>ID / ${tr('التاريخ', 'Date')}</th>
                <th>${tr('المشترك والترخيص', 'Subscriber & License')}</th>
                <th>${tr('النوع والعنوان والتفاصيل', 'Category, Subject & Message')}</th>
                <th>${tr('الحالة والرد المباشر', 'Status & Direct Reply')}</th>
              </tr>
            </thead>
            <tbody>
              ${adminTickets.length ? adminTickets.map((t) => {
                const replySubject = `[anyheroespro Support · ${t.ticketId}] Re: ${t.subject || 'Your Inquiry'}`;
                const replyBody = `مرحباً ${t.customerName || ''}،\n\nبخصوص بلاغك رقم (${t.ticketId}):\n"${t.subject || ''}"\n\n`;
                const gmailReplyUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(t.email || '')}&su=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(replyBody)}`;
                return `
                  <tr>
                    <td dir="ltr"><code>${esc(t.ticketId)}</code><br><small>${fmtDate(t.createdAt)} · ${esc(t.deviceId || '')}</small></td>
                    <td><strong>${esc(t.customerName || '—')}</strong><br><small dir="ltr">${esc(t.email || '')}</small>${t.licenseKey ? `<br><code dir="ltr">${esc(t.licenseKey)}</code>` : ''}</td>
                    <td><span class="ahp-plan-chip">${esc(t.category || 'bug')}</span> <strong>${esc(t.subject || '')}</strong><br><p class="fine" style="margin:4px 0 0;white-space:pre-wrap">${esc(t.message || '')}</p></td>
                    <td>
                      <div class="ahp-row-btns">
                        <a class="btn small btn--primary" href="${gmailReplyUrl}" target="_blank" rel="noopener">✉️ ${tr('رد عبر Gmail', 'Reply via Gmail')}</a>
                        <button type="button" class="btn small" data-resolve-ticket="${esc(t.ticketId)}" data-cur="${esc(t.status)}">${t.status === 'resolved' ? tr('إعادة فتح', 'Reopen') : tr('✓ تحديد كمحلول', '✓ Mark Resolved')}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('') : `<tr><td colspan="4">${tr('لا توجد بلاغات أو تذاكر دعم حالياً.', 'No support tickets or bug reports yet.')}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-resolve-ticket]').forEach((btn) => btn.addEventListener('click', async () => {
      const tkt = adminTickets.find((t) => t.ticketId === btn.dataset.resolveTicket);
      btn.disabled = true;
      const next = btn.dataset.cur === 'resolved' ? 'open' : 'resolved';
      await updateDoc(doc(db, 'support_tickets', btn.dataset.resolveTicket), {
        status: next,
        resolvedBy: ADMIN_EMAIL,
        updatedAt: new Date().toISOString()
      });
      logAdminAudit({
        category: 'admin',
        action: next === 'resolved' ? 'support_ticket_resolved' : 'support_ticket_reopened',
        targetEmail: tkt?.email || '',
        targetUid: tkt?.uid || '',
        licenseKey: tkt?.licenseKey || '',
        summaryAr: `${next === 'resolved' ? 'إغلاق وحل' : 'إعادة فتح'} تذكرة الدعم ${btn.dataset.resolveTicket}`,
        summaryEn: `${next === 'resolved' ? 'Resolved' : 'Reopened'} support ticket ${btn.dataset.resolveTicket}`
      });
    }));
    return;
  }

  if (activeTab === 'gateway') {
    const gw = adminGatewayDecrypted || {};
    const providers = [
      { key: 'deepgram', title: 'Deepgram Nova-3 (ASR)', ph: 'Deepgram API Key', descAr: 'مفتاح التفريغ الصوتي فائق السرعة كلمة بكلمة', descEn: 'Word-timed speech-to-text provider key' },
      { key: 'fal', title: 'fal.ai Cloud (GPT-6.3 Astra / Scribe / Studio 3D)', ph: 'key_id:key_secret', descAr: 'مفتاح fal.ai الكامل بصيغة key_id:key_secret للمونتاج واستوديو 3D وتنقية الصوت', descEn: 'Full key_id:key_secret for AI models, voice isolation & 3D Studio' },
      { key: 'gemini', title: 'Google Gemini (AI Studio)', ph: 'AIzaSy...', descAr: 'مفتاح Google Gemini المباشر لتحليل الحوار والترجمة', descEn: 'Google Gemini API key for dialogue intelligence & translation' },
      { key: 'vertexApiKey', title: 'Google Cloud Vertex AI', ph: 'AQ.... / Service Account JSON', descAr: 'مفتاح منصة Vertex AI أو نص JSON لحساب الخدمة السحابي', descEn: 'Vertex AI Platform key or Service Account JSON string' },
      { key: 'claude', title: 'Anthropic Claude', ph: 'sk-ant-...', descAr: 'مفتاح Claude للسرد الدرامي والمراجعة التحريرية', descEn: 'Anthropic Claude key for editorial story structuring' }
    ];
    body.innerHTML = kpiHtml + `
      <form id="ahpAdminGatewayForm" class="ahp-saas-form">
        <div>
          <h3>${tr('🔑 خزنة مفاتيح الاتصال السحابية المدمجة في Firebase (للأدمن فقط)', '🔑 Firebase-Protected Cloud AI Provider Keys (Admin Only)')}</h3>
          <p class="fine" style="max-width:none;margin:6px 0 0;">
            ${tr(
              'المفاتيح المحفوظة هنا تُشفّر بمعيار AES-256-GCM داخل Firestore (/cloud_gateway/providers) ولا تظهر أبداً في واجهة الإضافة للمستخدمين. تُفتح بوابة الاتصال تلقائياً في الذاكرة فقط للمشتركين أصحاب التراخيص النشطة (AHP-XXXX) والرصيد المتاح.',
              'Keys saved here are AES-256-GCM encrypted in Firestore (/cloud_gateway/providers) and never exposed in the plugin UI. Premiere Pro unlocks them in memory strictly for authenticated subscribers holding an active license with available credits.'
            )}
          </p>
        </div>
        <div class="ahp-gateway-grid">
          ${providers.map((p) => {
            const curVal = gw[p.key] || '';
            const masked = maskSecret(curVal);
            return `
              <div class="ahp-gateway-card ${curVal ? 'is-configured' : ''}">
                <div class="ahp-gateway-card__head">
                  <strong dir="ltr">${esc(p.title)}</strong>
                  <span class="ahp-status-badge ${curVal ? 'is-active' : ''}" dir="ltr">${curVal ? ('🔒 ' + esc(masked)) : tr('غير مضاف', 'Not set')}</span>
                </div>
                <p class="fine" style="margin:4px 0 8px;">${esc(isAr() ? p.descAr : p.descEn)}</p>
                <input type="password" name="gw_${esc(p.key)}" dir="ltr" autocomplete="off" spellcheck="false" placeholder="${curVal ? tr(`محفوظ ومشفّر (${masked}) — الصق مفتاحاً جديداً للتحديث أو اتركه فارغاً للإبقاء عليه`, `Encrypted (${masked}) — paste new key to replace or leave blank to keep`) : esc(p.ph)}">
              </div>
            `;
          }).join('')}
        </div>
        <div class="ahp-row-btns">
          <button type="submit" class="btn btn--primary">${tr('🔒 تشفير وحفظ مفاتيح البوابة السحابية في Firebase', '🔒 Encrypt & Save Cloud Gateway Keys in Firebase')}</button>
        </div>
        <p class="ahp-saas-msg" id="ahpAdminGwMsg" role="status"></p>
      </form>
    `;
    document.getElementById('ahpAdminGatewayForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const msg = document.getElementById('ahpAdminGwMsg');
      const nextKeys = { ...adminGatewayDecrypted };
      for (const k of ['deepgram', 'fal', 'gemini', 'vertexApiKey', 'claude']) {
        const typed = String(fd.get('gw_' + k) || '').trim();
        if (typed && !typed.includes('•')) {
          if (k === 'fal' && !typed.includes(':')) {
            msg.textContent = tr('⚠️ مفتاح fal.ai يجب أن يكون كاملاً بصيغة key_id:key_secret', '⚠️ fal.ai key must include :secret (key_id:key_secret)');
            return;
          }
          nextKeys[k] = typed;
        }
      }
      msg.textContent = tr('جاري التشفير والحفظ في Firebase Firestore…', 'Encrypting & saving to Firebase Firestore…');
      const enc = await encryptCloudGatewayKeys(nextKeys);
      const docPayload = {
        ...enc,
        configuredProviders: Object.keys(nextKeys).filter((k) => Boolean(nextKeys[k])),
        updatedBy: ADMIN_EMAIL,
        updatedAt: new Date().toISOString()
      };
      await setDoc(doc(db, 'cloud_gateway', 'providers'), docPayload);
      logAdminAudit({
        category: 'security',
        action: 'gateway_keys_updated',
        summaryAr: `تحديث وتشفير مفاتيح البوابة السحابية (${docPayload.configuredProviders.join(', ')})`,
        summaryEn: `Encrypted & rotated Cloud AI Gateway keys (${docPayload.configuredProviders.join(', ')})`
      });
      adminGatewayDoc = docPayload;
      adminGatewayDecrypted = nextKeys;
      renderAdminBody();
      const afterMsg = document.getElementById('ahpAdminGwMsg');
      if (afterMsg) afterMsg.textContent = tr('✓ تم تشفير وحفظ مفاتيح الاتصال السحابية في Firebase بنجاح — ستعمل تلقائياً مع كل ترخيص مفعّل.', '✓ Cloud AI Gateway keys encrypted & saved to Firebase — active licenses unlock them automatically.');
    });
    return;
  }

  // Settings tab
  const costs = Object.assign({}, DEFAULT_SYSTEM_CONFIG.toolCosts, sysConfig.toolCosts || {});
  body.innerHTML = kpiHtml + `
    <form id="ahpAdminSettingsForm" class="ahp-saas-form">
      <h3>${tr('قنوات الدفع وتكلفة الـ Credits لكل أداة داخل البليجن', 'Payment Channels & Premiere Pro Tool Credit Costs')}</h3>
      <div class="ahp-form-row">
        <label>${tr('عنوان أو تعليمات الدفع عبر InstaPay', 'InstaPay Handle / Instructions')}
          <input type="text" name="paymentInstapay" value="${esc(sysConfig.paymentInstapay)}">
        </label>
        <label>${tr('تعليمات الدفع عبر فودافون كاش / المحافظ', 'Vodafone Cash / Wallet Instructions')}
          <input type="text" name="paymentVodafone" value="${esc(sysConfig.paymentVodafone)}">
        </label>
        <label>${tr('تعليمات التحويل البنكي / الدولي ($ USD)', 'Bank / Global Payment Instructions ($ USD)')}
          <input type="text" name="paymentBank" value="${esc(sysConfig.paymentBank)}">
        </label>
      </div>
      <div class="ahp-costs-grid">
        ${Object.entries(costs).map(([k, v]) => {
          const lbl = TOOL_COST_LABELS[k];
          return `
          <label><span>${esc(lbl ? (isAr() ? lbl.ar : lbl.en) : k)} <small dir="ltr" style="opacity:.65">(${esc(k)})</small></span>
            <input type="number" name="cost_${esc(k)}" min="1" max="500" value="${Number(v)}" dir="ltr">
          </label>
        `;}).join('')}
      </div>
      <button type="submit" class="btn btn--primary">${tr('حفظ ومزامنة الإعدادات مع الموقع والبليجن', 'Save & Sync Live Settings')}</button>
      <p class="ahp-saas-msg" id="ahpAdminCfgMsg"></p>
    </form>
  `;
  document.getElementById('ahpAdminSettingsForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const nextCosts = {};
    for (const k of Object.keys(costs)) nextCosts[k] = Math.max(1, Number(fd.get('cost_' + k) || costs[k]));
    const nextCfg = {
      paymentInstapay: String(fd.get('paymentInstapay') || '').trim(),
      paymentVodafone: String(fd.get('paymentVodafone') || '').trim(),
      paymentBank: String(fd.get('paymentBank') || '').trim(),
      toolCosts: nextCosts,
      updatedAt: new Date().toISOString()
    };
    await setDoc(doc(db, 'system_config', 'commercial'), nextCfg, { merge: true });
    logAdminAudit({
      category: 'admin',
      action: 'settings_rates_updated',
      summaryAr: 'تحديث جدول محاسبة الكريدت وقنوات الدفع السحابية',
      summaryEn: 'Updated commercial credit rate sheet & payment channels'
    });
    sysConfig = Object.assign({}, sysConfig, nextCfg);
    document.getElementById('ahpAdminCfgMsg').textContent = tr('✓ تم الحفظ والمزامنة لحظياً في Firestore.', '✓ Saved & synced live in Firestore.');
  });
}

/* ───────────────────────── Auth & Real-Time Firestore Lifecycle ───────────────────────── */
onAuthStateChanged(auth, async (user) => {
  cleanupUserListeners();
  cleanupAdminListeners();
  currentUser = user;
  userProfile = null;
  userLicense = null;
  userOrders = [];
  userLedger = [];
  userTickets = [];
  if (!isFounderAdmin()) {
    const admModal = document.getElementById('ahpAdminModal');
    if (admModal) admModal.hidden = true;
  }

  if (user) {
    const uRef = doc(db, 'users', user.uid);
    const snap = await getDoc(uRef).catch(() => null);
    if (!snap || !snap.exists()) {
      await setDoc(uRef, {
        uid: user.uid,
        email: (user.email || '').toLowerCase(),
        displayName: user.displayName || (user.email || '').split('@')[0],
        role: isFounderAdmin() ? 'admin' : 'subscriber',
        planId: isFounderAdmin() ? 'admin_unlimited' : 'none',
        planName: isFounderAdmin() ? 'Executive Admin ∞' : '',
        licenseKey: '',
        creditsBalance: 0,
        creditsQuota: 0,
        subscriptionStatus: isFounderAdmin() ? 'active' : 'none',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }).catch(() => {});
      if (!isFounderAdmin()) {
        logAdminAudit({
          category: 'account',
          action: 'account_signup',
          actorEmail: (user.email || '').toLowerCase(),
          actorRole: 'subscriber',
          targetEmail: (user.email || '').toLowerCase(),
          targetUid: user.uid,
          summaryAr: `تسجيل حساب مشترك جديد عبر Google Auth: ${(user.email || '').toLowerCase()}`,
          summaryEn: `New subscriber account created via Google Auth: ${(user.email || '').toLowerCase()}`
        });
        sendWelcomeHtmlEmail({ toEmail: (user.email || '').toLowerCase(), customerName: user.displayName || (user.email || '').split('@')[0], userForToken: user });
      }
    }

    let watchedKey = '';
    const userEmailLower = (user.email || '').toLowerCase();
    unsubProfile = onSnapshot(uRef, (docSnap) => {
      userProfile = docSnap.exists() ? docSnap.data() : null;
      const k = userProfile?.licenseKey || '';
      if (!k && watchedKey) {
        watchedKey = '';
        if (unsubLicense) { unsubLicense(); unsubLicense = null; }
        userLicense = null;
      } else if (k && k !== watchedKey) {
        watchedKey = k;
        if (unsubLicense) unsubLicense();
        unsubLicense = onSnapshot(doc(db, 'licenses', k), (lSnap) => {
          const data = lSnap.exists() ? lSnap.data() : null;
          // Strict per-email subscriber isolation
          userLicense = (data && (!data.email || data.email.toLowerCase() === userEmailLower)) ? data : null;
          updateMastheadButtons();
          renderPortal();
        });
      }
      updateMastheadButtons();
      renderPortal();
    });

    unsubOrders = onSnapshot(
      query(collection(db, 'orders'), where('uid', '==', user.uid), limit(25)),
      (qSnap) => {
        userOrders = qSnap.docs
          .map((d) => d.data())
          .filter((o) => !o.email || o.email.toLowerCase() === userEmailLower)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        const approvedKey = userOrders.find((o) => o.status === 'approved' && o.issuedLicenseKey)?.issuedLicenseKey;
        if (approvedKey && approvedKey !== watchedKey) {
          watchedKey = approvedKey;
          if (unsubLicense) unsubLicense();
          unsubLicense = onSnapshot(doc(db, 'licenses', approvedKey), (lSnap) => {
            const data = lSnap.exists() ? lSnap.data() : null;
            userLicense = (data && (!data.email || data.email.toLowerCase() === userEmailLower)) ? data : null;
            updateMastheadButtons();
            renderPortal();
          });
        }
        renderPortal();
      }
    );

    unsubLedger = onSnapshot(
      query(collection(db, 'credit_ledger'), where('uid', '==', user.uid), limit(60)),
      (lSnap) => {
        userLedger = lSnap.docs
          .map((d) => d.data())
          .filter((l) => !l.email || l.email.toLowerCase() === userEmailLower)
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        renderPortal();
      }
    );

    unsubUserTickets = onSnapshot(
      query(collection(db, 'support_tickets'), where('uid', '==', user.uid), limit(25)),
      (tSnap) => {
        userTickets = tSnap.docs
          .map((d) => d.data())
          .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
        renderPortal();
      }
    );

    if (isFounderAdmin()) seedCatalogIfAdmin();
  }

  updateMastheadButtons();
  renderPortal();
});

/* ───────────────────────── Wire Website Triggers ───────────────────────── */
function initTriggers() {
  loadPublicConfig();
  document.getElementById('ahpAccountBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openPortal();
  });
  document.getElementById('ahpAdminNavBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    openAdmin();
  });
  document.querySelectorAll('[data-select-plan]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openPortal(btn.dataset.selectPlan, 'checkout');
    });
  });
  document.getElementById('langBtn')?.addEventListener('click', () => {
    setTimeout(() => {
      updateMastheadButtons();
      renderPortal();
      localizeAdminTabs();
      renderAdminBody();
    }, 20);
  });
  if (location.hash === '#admin') openAdmin();
  else if (location.hash === '#account' || location.hash === '#portal') openPortal();
  updateMastheadButtons();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTriggers);
} else {
  initTriggers();
}
window.AnyheroesproPortal = { openPortal, openAdmin };
