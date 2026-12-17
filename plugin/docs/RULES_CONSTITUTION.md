# anyheroespro - Workspace Master Rules & Specification (الدليل الذهبي الشامل الموحد)

<!-- agent-context-entry -->
> [!IMPORTANT]
> **Project Operational Documentation (`docs/agent/`)**:
> On session startup, consult the persistent project documents when executing architecture, timeline, or plugin changes:
<!-- /agent-context-entry -->

---

# 👑 الجزء الأول: الدستور التنفيذي للمشروع (Part I: Core Technical & Linguistic Specification)

## 1. AI Transcription & Accuracy Rules
- **Explicit Separation Between Raw Transcription & Montage**:
  - **`Zero Word Drop` applies to raw transcription and initial captioning ONLY**: Every spoken word is transcribed verbatim with word-level timestamps and speaker labels.
  - **Montage Deletes, Captions Rebuild**: Deletion is an editorial montage decision executed after transcription. Final timeline captions are rebuilt strictly from the remaining kept words after cutting.
- **100% Word-for-Word Transcription (Raw Stage)**: The AI must transcribe spoken text exactly as it is said during raw transcription. Do not skip, omit, summarize, or ignore any spoken words, repetitions, stutters, or vocal fillers in the raw transcript.
- **Egyptian Colloquial Arabic Dialect**: Write colloquial Egyptian Arabic exactly as spoken (e.g., write "إزاي", "عايز", "كده", "اللي", "دلوقتي", "إيه") without translating or converting them to Standard/Formal Arabic unless spoken that way.
- **Spoken English Words**: Write English words using their standard English spelling in Latin characters (e.g., write "Instagram", "Facebook", "WhatsApp", "Laser" in English characters) instead of transliterating them phonetically into Arabic.
- **Zero Hallucination & Zero Repetition**:
  - Do NOT invent or add words not spoken in the audio (no extra greetings, intros, outros, or conversational fillers).
  - If a word is spoken once, write it once. Do NOT repeat words or phrases unless repeated in the audio.
  - Strict 1-to-1 ID mapping: every output entry must correspond to real input IDs without duplicates or missing IDs.

---

## 2. Phrase Grouping (Linguistic Cohesion) Rules
To maintain readability, words forming a single semantic concept must be grouped into a single caption chunk rather than split word-by-word:
- **Full Company & Entity Names (Atomic Presentation & Strict Boundaries)**:
  - Display company, clinic, and organization names completely as a single continuous caption block without splitting (e.g., `"Al Ahly Medical Company"`, `"Senior Medical Network"`, `"Orthomedics"`, `"Ottobock"`, `"Össur"`, `"Ivan Clinic"`, `"شركة الأهلي للخدمات الطبية"`, `"مستشفى المقطم"`, `"مستشفى المقطم التخصصي"`).
  - Language fidelity (Updated per **Part III — Rule 29**):
    - **100% Spoken English**: Write in English Latin characters (`"Al Ahly Medical Company"`).
    - **100% Spoken Arabic**: Write in Arabic verbatim as spoken (`"شركة الأهلي للخدمات الطبية"`, `"شركة الأهلي لخدمات طبية"` — never alter grammar or add unspoken `ال`).
    - **Mixed Spoken Arabic + English** (e.g., `"شركة الأهلي medical"`): Write the entire name in English as a single atomic block (`"Al Ahly Medical Company"`), translating ONLY words actually spoken (`شركة` = `Company`, `الأهلي` = `Al Ahly`, `medical` = `Medical` — never add `Company` if `شركة` was not spoken!).
    - **Arabic + English Acronym** (e.g., `"شركة AMC"` / `"لشركة AMC"`): Surface as a user confirmation question (`AMC Company` vs `شركة` + `AMC`) before final delivery.
  - Prohibit hybrid splits: Never write "الأهلي Medical" or "شركة Al Ahly" or "الأهلي Medical Company" or "Senior ميديكال Network".
  - **Strict Entity Integrity & Boundary Rule (قدسية حدود الكيانات وفصل الضمائر والواوات)**:
    - Entity and hospital names must maintain sacred, strictly bounded borders. Trailing conversational words, pronouns, or conjunctions must NEVER be swallowed into or attached to an entity block!
    - **Specific Core Example**: Writing `"عيادات مستشفى المقطم وأنا"` is strictly prohibited. The trailing pronoun `"وأنا"` must be excised and detached completely from the hospital name: `"مستشفى المقطم"` appears as its own atomic entity block, and `"وأنا"` merges forward with the subsequent word (e.g., `"وأنا جاي"`).
- **Prefix & Preposition Merging (Zero Orphan Particles, Prepositions & Pronouns Rule - المنع الصارم للحروف والكلمات اليتيمة)**:
  - Prepositions, particles, connectives, and stranded pronouns must **NEVER appear as isolated single words** in any caption:
    - **"لـ" / "ل"**: When followed by a number or word, it MUST be merged and formatted as a single combined block: `"لـ 40"`, `"لـ 38"`, `"لـ Al Ahly"`, `"لـ العيادة"`. Never output `"ل"` alone followed by `"40"` alone.
    - **"ما"**: Must NEVER appear alone under any circumstance. It must always be merged directly with the following word: `"زي ما"`, `"ما بين"`, `"ما دام"`, `"ما هي"`, `"ما كان"`, `"ما شاء الله"`.
    - **"من"**: Must NEVER appear alone. It must always be merged directly with the following word or number: `"من 38"`, `"من العيادة"`, `"من غير"`, `"من فضلك"`, `"من هنا"`.
    - **"في"**: Must NEVER appear alone. It must always be merged directly with the following word: `"في العيادة"`, `"في المية"`, `"في يوم"`, `"في كل"`, `"في مصر"`.
    - **"مع", "عن", "إلى", "على", "بـ", "كـ", "يا", "لا", "ولا", "و", "ف"**: Must NEVER appear alone. They must always merge directly with the following word (e.g., `"مع الدكتور"`, `"عن الحالة"`, `"إلى العيادة"`, `"على فكرة"`, `"يا فندم"`, `"لا يمكن"`).
    - **Stranded Pronouns**: Pronouns initiating a phrase (`"أنا"`, `"وأنا"`, `"وانا"`, `"هو"`, `"وهو"`, `"هي"`, `"وهي"`, `"إحنا"`, `"واحنا"`) must never appear as lonely single-word lines; they merge forward with their predicate (e.g., `"وأنا جاي"`, `"أنا دكتور"`, `"وهو رايح"`).
  - Do NOT add prefixes like `"لـ"` unless actually spoken in the audio.
  - The caption timestamp must cover the entire span from the onset of the particle to the end of the combined word/entity.
- **Vocatives & Honorifics**: "يا" must always be grouped with the following word (e.g., "يا فندم", "يا دكتور", "يا ريت", "يا سلام"). "يا" must never appear alone.
- **Islamic Greetings & Salutations (Atomic Presentation - ظهور إجباري ككتلة واحدة مركبة)**:
  - Display full greetings and salutations completely as a single continuous caption block without splitting word-by-word (e.g., `"السلام عليكم ورحمة الله وبركاته"`, `"السلام عليكم"`, `"وعليكم السلام ورحمة الله وبركاته"`, `"وعليكم السلام"`, `"صباح الخير"`, `"مساء الخير"`, `"أهلاً وسهلاً"`).
  - Prohibit word-by-word splits: Never display `"السلام"` alone, then `"عليكم"` alone, or `"ورحمة"` alone, or `"الله"` alone, or `"وبركاته"` alone. They must always appear together as a single compound phrase spanning all their input IDs, exactly like full company names and keywords.
- **Religious Expressions & Greetings**: Group these completely (e.g., "الحمد لله", "إن شاء الله", "ما شاء الله", "بسم الله الرحمن الرحيم", "السلام عليكم ورحمة الله وبركاته"). Do not split "الحمد" and "لله" or "إن" and "شاء".
- **Named Entities & Proper Noun Confirmation Rule (`[الاسم يُراجع]`)**:
  - Group full personal names (e.g., "أحمد محمد محمود").
  - **Unverified Proper Nouns**: Any proper noun (person or place name) not in the verified dictionary or transcribed differently across engines MUST be surfaced for user confirmation in the pre-approval report (`[الاسم يُراجع]`) before writing it into final captions, and must never be hardcoded into general rules from a single video.
- **Titles + Names**: Group titles with names (e.g., "دكتور أحمد", "أستاذ محمد", "مهندس أحمد", "دكتورة لميس", "دكتور كريم أحمد").
- **Organizations & Places**: Group hospital and clinic names completely (e.g., "مستشفى المقطم التخصصي", "مستشفى المقطم", "عيادات صحة").
- **Compound Nouns & Specializations**: Group specialized terms (e.g., "الذكاء الاصطناعي", "البطاقة الرقمية", "أمراض المخ والأعصاب", "جراحة القلب والصدر", "الأطراف الصناعية", "القدم السكري", "مشط القدم", "مفصل الكاحل", "مفصل الركبة", "قطع رباط صليبي").
- **Common Collocations**: Group compound terms (e.g., "على فكرة", "يعني إيه", "عشان كده", "من فضلك", "كل سنة وانت طيب", "من غير", "لما جينا", "مع شركة خاصة").
- **Numbers & Units**: Group numbers with percentages, currencies, or durations (e.g., "49 %", "درجة 3", "50 جنيه", "لمدة 20 يوم", "بعد أسبوعين", "من 38", "لـ 40").

- **👑 Option 5: Smart Rules Word-by-Word (نظام العرض الذكي: كلمة بكلمة في العادي + دمج الكيانات والشركات والأسماء والمفتاحية كعرض واحد)**:
  - **Normal Spoken Words**: Displayed snappy and dynamic, word-by-word (single words) with fluid timing so each word remains visible until the next word begins.
  - **Protected Compound Concepts (Atomic Presentation - كعرض واحد متصل ككتلة واحدة مدمجة)**:
    - All Islamic greetings & salutations (e.g., `"السلام عليكم ورحمة الله وبركاته"`, `"السلام عليكم"`, `"وعليكم السلام"`).
    - All company, clinic, hospital, and organization names (e.g., `"Al Ahly Medical Company"`, `"Senior Medical Network"`, `"Orthomedics"`, `"Ivan Clinic"`, `"شركة الأهلي للخدمات الطبية"`, `"مستشفى المقطم التخصصي"`, `"عيادات صحة"`).
    - All titles + doctor and expert names (e.g., `"دكتور كريم أحمد"`, `"دكتورة لميس"`, `"أستاذ محمد"`).
    - All compound medical, technical, and lifestyle terms (e.g., `"CAT-CAM Technology"`, `"Basilar Blood Flow"`, `"High Heels"`, `"Best Solution"`, `"Back Support"`, `"Long Term Quality"`, `"After Service"`, `"القدم السكري"`, `"الأطراف الصناعية"`, `"مشط القدم"`, `"مفصل الكاحل"`, `"قطع رباط صليبي"`).
    - All religious phrases (e.g., `"الحمد لله"`, `"إن شاء الله"`, `"ما شاء الله"`, `"بسم الله الرحمن الرحيم"`).
    - All prefixed prepositions merged with entities (e.g., `"لـ Al Ahly Medical Company"`, `"مع Orthomedics"`).
    - All numbers with units (e.g., `"49 %"`, `"درجة 3"`, `"50 جنيه"`, `"لمدة 20 يوم"`, `"بعد أسبوعين"`).
    - All highlighted keywords and key entities (`important: true`).
    MUST NEVER be broken or split word-by-word; they are displayed together as a single compound chunk (عرض واحد متصل).
  - **Context-Aware Bilingual & Franco Routing (التمييز الثلاثي الذكي والمنع التام للفرانكو)**:
    - **Genuine Spoken English**: Written in 100% standard English Latin characters (`"Instagram"`, `"High Heels"`, `"Laser"`, `"Orthomedics"`).
    - **Authentic Egyptian Arabic**: Spoken Arabic is written in genuine colloquial Egyptian Arabic without turning it into Formal Arabic (`"إزاي"`, `"عايز"`, `"كده"`, `"اللي"`, `"دلوقتي"`, `"إيه"`, `"إحنا"`).
    - **Zero Franco Rule**: Any token spoken or transcribed in Franco-Arabic (e.g. `3la`, `msh`, `feen`, `keda`, `delwa2ty`, `shokran`, `7aga`) is intelligently converted into authentic colloquial Egyptian Arabic in Arabic letters (`"على"`, `"مش"`, `"فين"`, `"كده"`, `"دلوقتي"`, `"شكراً"`, `"حاجة"`).
  - **Tab Integration**:
    - **AI Tab (تاب الذكاء الاصطناعي)**: Selectable as Option 5 in the words per line selector (`#deepgramWordsPerLine`).
    - **Super anyheroespro Tab (تاب سوبر anyheroespro)**: Automatically and directly runs on Option 5 by default without requiring manual user selection.


---

## 3. Caption Display & Styling Rules (عرض الكتابة)
When styling the timeline caption track or upgraded graphics, apply these visual specifications with a single click:
- **Font Size**: Fixed at **64**.
- **Normal Words Styling**:
  - **Font Color**: White (`#FFFFFF`).
  - **Background Shape Color**: Green (`#0E6640`).
- **Highlighted Keywords Styling**:
  - **Font Color**: White (`#FFFFFF`).
  - **Background Shape Color**: Orange (`#FD7D00`) or Gold (`#FFB800`).
- **Background Shape Properties**:
  - **Opacity**: **95%** (`0.95`).
  - **Size / Expansion**: **25.0**.
  - **Feather**: **18**.
- **Custom Font Styling**:
  - Support setting a custom Arabic font (e.g., SST Arabic, Cairo, Tajawal) and a custom English font (e.g., Arial, Montserrat).
  - Automatically detect the text language of the caption: apply the selected Arabic font if the text contains Arabic characters, and apply the selected English font otherwise.

---

## 4. Audio Engineering & Preprocessing Standards (القاعدة الذهبية لتجهيز وتعلية الصوت وفصل نسخة التحليل الخام)
To ensure 100% transcription accuracy and accurate waveform cutting without clipping word heads/tails:
- **Dual Audio Extraction Protocol (Raw Analysis Copy vs. Transcription Copy — Executed First)**:
  - **1. Raw Un-normalized Audio Copy (For VAD, Pitch & LUFS Analysis ONLY)**:
    - Extracted as raw `16000 Hz Mono` PCM WAV **without `dynaudnorm`, `highpass`, or `lowpass`**.
    - All `VAD / RMS` silence detection (`50ms` window, threshold = `noise_floor + 5..6 dB`), speaker `Pitch (F0)` analysis, and `LUFS` loudness measurement (via FFmpeg `ebur128`) MUST run exclusively on this raw un-normalized copy so word beginnings and endings are never clipped by normalized noise floor shifts.
  - **2. Clean & Enhance Voice Master Audio Copy (`enhanced.wav` — Primary Timeline Audio + ASR Input)**:
    - Extracted raw from timeline with zero pre-filters -> cleaned via **`veed/clean-audio`** on `fal.ai` (`strength=0.874`, `target_lufs=-16`, `output_format="wav"`) -> mastered in a single FFmpeg pass (`acompressor=threshold=-24dB:ratio=3:attack=10:release=150:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 -ac 1 -c:a pcm_s24le`) -> verified via `ffprobe` (`±0.05s`) & `ebur128=peak=true` (`I` in `[-16.5, -15.5] LUFS`, `TP <= -1.0 dBTP`, `LRA <= 7.0`).
    - **`enhanced.wav` replaces the unprocessed raw audio on the Premiere Pro timeline** (heard & exported with the video) AND is the exact audio sent to **`Scribe v2` + Secondary ASR Engine** for caption generation in both `Super Intelligence - SI` and `SUPER anyheroespro`! (`DynAudNorm` + `Vocal Bandpass` `highpass=f=80,lowpass=f=8000` is retained strictly as an offline fallback if `FAL_KEY` / internet is unavailable).
- **Mandatory Dual-Engine ASR & Diarization Protocol (`ElevenLabs Scribe v2` + Independent Secondary Engine — Updated per Part III Rule 28)**:
  - **`fal-ai/elevenlabs/speech-to-text/scribe-v2`** is the **default primary engine** for transcription and speaker diarization (`diarize: true`, `tag_audio_events: true`, `language_code: "ara"`), paired with a **second independent ASR engine** (`Deepgram Nova-3` or `Fal Whisper v3`) so every word-level discrepancy between the two engines is surfaced with its timestamp for user auditory review before final delivery.
- **Single-Request Montage Plan vs. Caption-Only Batch Chunking (قرار المونتاج في طلب واحد مقابل التجزيء للكابشن فقط)**:
  - **Montage Decision Is Never Chunked**: Editorial montage planning (speaker roles, retakes across short/long silences, topic axes, and storyline cuts) runs in **one single request over the complete transcript** and is never split into chunks.
  - **Caption-Only Multi-Tier Parallel Concurrency (التجزيء المتوازي للكابشن فقط ويدخل في حساب التكلفة المتوقعة قبل التشغيل)**:
    - **Tier 1 (`totalWords < 100`)**: Up to 20 parallel caption operations (`wordsPerChunk = Math.max(5, Math.ceil(totalWords / targetParallelOps))`).
    - **Tier 2 (`100 <= totalWords < 200`)**: 20 parallel caption operations (`targetParallelOps = 20`, `wordsPerChunk = Math.ceil(totalWords / 20)`).
    - **Tier 3 (`200 <= totalWords < 500`)**: 40 parallel caption operations (`targetParallelOps = 40`, `wordsPerChunk = Math.ceil(totalWords / 40)`).
    - **Tier 4 High-Throughput (`totalWords >= 500`)**: **60 parallel caption operations (`targetParallelOps = 60`, `wordsPerChunk = 60`)**. The exact number of parallel caption requests is included in the **pre-run cost estimate** before execution.


---

## 5. The Two-Stage End-to-End Pipeline Architecture (القاعدة الذهبية الكاملة لخط الإنتاج)
1. **Stage 1 (Audio Preprocessing & Primary ASR via ElevenLabs Scribe v2)**:
   - Extract two audio copies: a raw un-normalized 16kHz Mono PCM WAV copy (for `VAD`, `Pitch`, and `ebur128` `LUFS`) and a processed transcription copy (`DynAudNorm` + `Vocal Bandpass`).
   - Default primary transcription & speaker diarization runs on **`fal-ai/elevenlabs/speech-to-text/scribe-v2`** (`diarize: true`, `tag_audio_events: true`, `language_code: "ara"`), returning word-level timestamps (`word`, `start`, `end`, `speaker_id`, `audio_events`). `Deepgram Nova-3` is retained as a fallback only.
2. **Stage 2 (Multimodal Acoustic Verification & Rule Enforcement)**:
   - Receives the audio slice + candidate words from **`Scribe v2`** (default primary source, or `Deepgram` fallback) + full conversation context.
   - Listens to the audio waveform and compares against `Scribe v2` words (or `Deepgram` fallback).
   - Corrects spelling, hamza, taa marbouta/haa, yaa/alef maqsura.
   - Enforces Egyptian colloquial vocabulary ("إزاي", "عايز", "كده", "اللي", "دلوقتي", "إيه").
   - Writes all English terms in English Latin characters ("Instagram", "Laser", "Prosthesis", "Socket", "Collagen", "Service", "Orthomedics", etc.).
   - Assembles compound concepts and full entities into coherent display phrases (Titles + Names, Doctor + Clinic/Company, Compound Medical Terms).
   - Labels highlighted keywords (`important: true`) for visual emphasis.

---

## 6. Comprehensive Bilingual Dictionary & Phonetic Mapping (قاموس التحويل الشامل)
All terms below must be converted to their original English Latin characters with `important: true`:
- **Vascular, Neurosurgery & Clinical Medicine (الأوعية والمخ والقلب)**:
  - "الباسلر" / "باسلر" / "بازيلار" / "بيسلر" -> `Basilar`
  - "البلات فلو" / "بلاد فلو" / "بلد فلو" / "بلت فلو" -> `Blood Flow`
  - "باسلر بلات فلو" / "الباسلر بلاد فلو" -> `Basilar Blood Flow`
  - "باسلر ارتري" / "الباسلر ارتري" -> `Basilar Artery`
  - "البروسيس" / "بروسيس" / "بروسس" -> `Process`
  - "كاروتيد" / "الكاروتيد" / "كاروتد" -> `Carotid`
  - "كاروتيد ارتري" -> `Carotid Artery`
  - "دوبلر" / "الدوبلر" -> `Doppler`
  - "ألتراساوند" / "التراساوند" -> `Ultrasound`
  - "فاسكولار" / "الفاسكولار" -> `Vascular`
  - "ستروك" / "الستروك" -> `Stroke`
  - "سيرجري" / "السيرجري" -> `Surgery`
  - "فولو اب" / "الفولو اب" -> `Follow-up`
  - "تشيك اب" / "التشيك اب" -> `Checkup`
  - "كونسلتانت" / "الكونسلتانت" -> `Consultant`
  - "كومبليكيشنز" / "الكومبليكيشنز" -> `Complications`
  - "انفستجيشنز" / "الانفستجيشنز" -> `Investigations`
  - "بروتوكول" / "البروتوكول" -> `Protocol`

- **Fashion & Lifestyle (الأزياء ونمط الحياة)**:
  - "هيلز" / "الهيلز" / "والهيلز" -> `Heels` / `High Heels`
  - "هاي هيلز" / "الهاي هيلز" -> `High Heels`

- **Business Solutions, Support & Clinics (حلول الأعمال والعيادات)**:
  - "البيس سلوشن" / "بيس سلوشن" / "بيست سلوشن" -> `Best Solution`
  - "الباكسابورت" / "الباكسبورت" / "باك سبورت" -> `Back Support`
  - "سلوشن" / "سوليوشن" -> `Solution`
  - "سبورت" -> `Support`
  - "ريكومنديشن" / "ريكومنديشنز" -> `Recommendation`
  - "ايفان كلينك" / "ايفان كلينيك" / "Ivan كلينك" -> `Ivan Clinic`
  - "ثانكس تو ايفان كلينك" -> `Thanks to Ivan Clinic`

- **Social Media & Marketing (السوشيال ميديا والتسويق)**:
  - "انستجرام" / "انستقرام" -> `Instagram`
  - "فيسبوك" / "فيس بوك" -> `Facebook`
  - "واتساب" / "واتس اب" -> `WhatsApp`
  - "تيك توك" -> `TikTok`
  - "يوتيوب" -> `YouTube`
  - "شير" / "الشير" -> `Share`
  - "لايك" / "اللايكات" -> `Like` / `Likes`
  - "فولو" / "الفولو" -> `Follow`
  - "بوست" / "بوستات" -> `Post` / `Posts`
  - "ريلز" / "الريلز" -> `Reels`
  - "ستوري" / "الستوري" -> `Story`
  - "فيدباك" / "الفيدباك" -> `Feedback`
  - "ريفيو" / "ريفيوهات" -> `Review` / `Reviews`
  - "سيشن" / "السيشن" -> `Session`
  - "كونتنت" / "الكونتنت" -> `Content`
  - "سبسكرايب" / "السبسكرايب" -> `Subscribe`
  - "براند" / "البراند" -> `Brand`
  - "لوكيشن" / "اللوكيشن" -> `Location`
  - "أوفر" / "الأوفر" -> `Offer`
  - "ديسكونت" / "الديسكونت" -> `Discount`

- **Dermatology, Aesthetics & Laser (الجلدية والتجميل والليزر)**:
  - "ليزر" / "الليزر" -> `Laser`
  - "ليزر هير ريموفال" / "ليزر هير ريموفل" -> `Laser Hair Removal`
  - "ديرمابن" / "الديرمابن" -> `Dermapen`
  - "هيدرافيشل" / "الهيدرافيشل" -> `HydraFacial`
  - "بوتوكس" / "البوتوكس" -> `Botox`
  - "فيلر" / "الفيلر" -> `Filler`
  - "بروفايلو" / "البروفايلو" -> `Profhilo`
  - "سكين بوستر" / "السكين بوستر" -> `Skin Booster`
  - "بيلينج" / "البيلينج" -> `Peeling`
  - "كولاجين" / "الكولاجين" -> `Collagen`
  - "سكين تايب" / "السكين تايب" -> `Skin Type`
  - "سكين تايب 3" -> `Skin Type 3`
  - "سكين تايب 4" -> `Skin Type 4`
  - "فول بودي" -> `Full Body`
  - "تاتش اب" -> `Touch Up`
  - "وايتنج" / "وايتنينج" -> `Whitening`
  - "بارادوكسيكال هايبرتريكوزيس" -> `Paradoxical Hypertrichosis`

- **Orthopedics, Prosthetics & Medical Tech (العظام والأطراف والتقنيات الطبية)**:
  - "البروتيسيس" / "بروتيسيس" -> `Prosthesis`
  - "السوكت" / "سوكت" -> `Socket`
  - "الكاتكام" / "كاتكام" -> `CAT-CAM`
  - "الكاتكام تكنولوجي" -> `CAT-CAM Technology`
  - "الهيومان" / "هيومان" -> `Human`
  - "ايرور" / "إيرور" -> `Error`
  - "الهيومان ايرور" -> `Human Error`
  - "تكنولوجي" -> `Technology`
  - "ماتشينج" -> `Matching`
  - "سيستم" / "السيستم" -> `System`
  - "الروبوتينج" / "روبوتينج" -> `Roboting`
  - "الرينجر" / "رينج" -> `Range` / `Ranger`
  - "اللاب توب" / "اللابتوب" -> `Laptop`
  - "الدايفرتد" -> `Diverted`
  - "البيشنت" / "بيشنت" -> `Patient` / `Patients`
  - "بيشن سلكشن" / "بيشنت سلكشن" -> `Patient Selection`
  - "ترينينج" -> `Training`
  - "أوفلود" / "اوف لود" -> `Offload`
  - "البروفا" / "بروفا" -> `Prova`
  - "اللونج تيرنت كواليتي" / "لونج تيرم كواليتي" -> `Long Term Quality`
  - "افتر سيرس" / "افتر سيرفيس" -> `After Service`
  - "سيرفس" / "سيرفيس" -> `Service`
  - "فلات فوت" -> `Flat Foot`
  - "كلوب فوت" -> `Club Foot`
  - "اير ووكر" -> `Air Walker`
  - "كوابريشن" -> `Cooperation`
  - "تور" -> `Tour`
  - "ميديكال" / "الميديكال" -> `Medical`
  - "كامبني" / "الكمبني" / "كامباني" -> `Company`
  - "نتورك" / "النتورك" -> `Network`
  - "سنتر" / "السنتر" -> `Center`
  - "كلينك" / "الكلينك" / "كلينيك" -> `Clinic`
  - "كواليتي" / "الكواليتي" -> `Quality`
  - "ارثوماتكس" / "أرثوماتكس" / "ارثومدكس" / "اورثوميدكس" / "أورثوميديكس" -> `Orthomedics`
  - "اوتوبوك" / "أوتوبوك" -> `Ottobock`
  - "اوسور" / "أوسور" -> `Össur`

---

## 7. Prefix & Separation Rules ("الـ", "بـ", "لـ", "للـ")
- **With Latin/English words**: Prefix is written with a hyphen and a space to maintain correct text direction and readability:
  - `الـ Post`, `الـ Reels`, `الـ System`, `الـ Laser`, `الـ Air Walker`, `الـ Blood Flow`, `الـ Basilar`, `الـ CAT-CAM`, `الـ Flat Foot`.
  - `بـ Laser`, `بـ High Heels`.
  - `لـ Al Ahly`, `للـ Patients`.
  - `و الـ Post`, `فـ Laser`.
- **Zero Hallucination Condition**: Do NOT prepend any preposition (like `لـ`) unless explicitly spoken in the audio.
- **With Arabic words**: If `"الـ"` is transcribed separately by the engine, merge it immediately with the next word (`"الـ"` + `"دكتور"` -> `"الدكتور"`).

---

## 8. Stutter Filtering & Allowed Emphatic Repeats (معالجة التكرارات والتهتهة)
- **Display, not raw transcription**: keep the last complete Arabic attempt (`و-و-والسكر` → `والسكر`, `ك-كويس` → `كويس`). Never change genuine hyphenated words, ranges or emphatic repetitions. A montage cut may target only the broken head and must preserve at least 150 ms of the final attempt; skip unsafe short cuts.
- **Spoken percentages**: preserve the original words in the raw transcript; render `99 في المية`, `99 في المائة` and `99 بالمية` as one atomic `99 %` cue spanning the complete phrase, including Eastern Arabic digits. This overrides the spoken-form examples below.
- **Final coverage check**: before montage, check each meaningful ASR token against its timed caption, allowing spelling, glossary, percentage and same-time second-engine equivalents. Restore omissions at source time and flag them for auditory review. Never apply this recovery to the deliberately edited timeline.
- **Accidental Stutter Removal**: If a speaker stammers or stutters accidentally (e.g., "في في", "عشان عشان"), remove the redundant word.
- **Allowed Egyptian Emphatic Repeats (ALLOWED_REPEATS)**:
  - Do NOT remove intentional Egyptian colloquial repetitions used for emphasis or gradation:
    `كده كده`, `كده وكده`, `حبه حبه`, `حبة حبة`, `واحدة واحدة`, `شوية شوية`, `شوي شوي`, `دقيقة دقيقة`, `يوم يوم`, `سنة سنة`, `أول بأول`, `اول باول`, `خطوة خطوة`.

---

## 9. BiDi Directional Isolation Engine (محرك عزل الاتجاهات ثنائية اللغة)
- When displaying mixed Arabic (RTL) and Latin (LTR) captions:
  - Wrap Latin terms in Unicode directional isolates: `\u2066` (LRI) at the start and `\u2069` (PDI) at the end via `formatBilingualCaptionsText(text, dir)`.
  - Prevents English terms, brand names, or punctuation from flipping, jumping to the right side of the screen, or scrambling line order on Premiere Pro timeline text layers.

---

## 10. Segmentation, Line Breaks & Spacing (التقطيع والفواصل)
- **Line Breaks**:
  - Silence break exceeding `0.65 seconds`.
  - Punctuation delimiter (`.`, `!`, `؟`, `،`, `:`).
  - Maximum chunk length: `8 words`.
- **Word Spacing Enforcer**:
  - First word in each line begins cleanly without leading space.
  - Subsequent words in the chunk always include a mandatory preceding space with `started_with_space = true`.

---

## 11. anyheroespro MAGIC — AI Editorial & Storyline Intelligence (المونتاج السحري بسوبر anyheroespro)
Option 3 in Super anyheroespro Montage combines the analytical intelligence of:
1. **Senior Lead Editor**: Cuts all fluff, silent pauses, and unnecessary hesitation.
2. **Viral Content Creator**: Extracts an explosive hook in the first 3-5 seconds and eliminates dull intros ("أنا دكتور...", "النهارده هنتكلم...").
3. **Medical Consultant**: Preserves the core clinical explanation and logical patient takeaway without altering medical meaning.

- **`deleted_indices` & Strict Full-Video Sanity Gate**:
  - In short-form/summary modes, `deleted_indices` isolates fluff, redundant repetitions, or non-core deviations.
  - **In Full Video (`Full Scenes`) mode (Strict Sanity Gate)**: Execution MUST stop immediately if **any topic axis (`Axis 1..N`) is missing** OR if **any guest sentence is deleted for a reason outside the 8 strictly allowed reasons**:
    `interviewer | crew_talk | rehearsal | false_start | retake | filler | stutter | silence`.
- **`ordered_indices`**: Re-orders remaining valuable scenes into an engaging, cohesive short-form narrative:
  `[Explosive Hook] ➔ [The Problem] ➔ [Medical Explanation] ➔ [Solution & Takeaway]`.

---

## 12. Verification & Few-Shot Reference Examples (أمثلة التوثيق القياسية)

### Example 1:
- **Input**:
```json
[
  {"id": 0, "word": "زي"},
  {"id": 1, "word": "ما"},
  {"id": 2, "word": "حضراتكم"},
  {"id": 3, "word": "عارفين"},
  {"id": 4, "word": "معانا"},
  {"id": 5, "word": "دكتور"},
  {"id": 6, "word": "كريم"},
  {"id": 7, "word": "احمد"},
  {"id": 8, "word": "ل"},
  {"id": 9, "word": "الاهلي"},
  {"id": 10, "word": "ميديكال"},
  {"id": 11, "word": "كامبني"}
]
```
- **Output**:
```json
[
  {"text": "زي ما حضراتكم عارفين", "ids": [0, 1, 2, 3], "important": false},
  {"text": "معانا", "ids": [4], "important": false},
  {"text": "دكتور كريم أحمد", "ids": [5, 6, 7], "important": true},
  {"text": "لـ Al Ahly Medical Company", "ids": [8, 9, 10, 11], "important": true}
]
```

### Example 2:
- **Input**:
```json
[
  {"id": 9, "word": "لما"},
  {"id": 10, "word": "جينا"},
  {"id": 11, "word": "نتعاقد"},
  {"id": 12, "word": "مع"},
  {"id": 13, "word": "شركه"},
  {"id": 14, "word": "خاصه"},
  {"id": 15, "word": "بالاطراف"},
  {"id": 16, "word": "الصناعيه"},
  {"id": 17, "word": "وفكرنا"},
  {"id": 18, "word": "ان"},
  {"id": 19, "word": "في"},
  {"id": 20, "word": "البيشنت"},
  {"id": 21, "word": "عايز"},
  {"id": 22, "word": "اللونج"},
  {"id": 23, "word": "تيرنت"},
  {"id": 24, "word": "كواليتي"}
]
```
- **Output**:
```json
[
  {"text": "لما جينا", "ids": [9, 10], "important": false},
  {"text": "نتعاقد", "ids": [11], "important": false},
  {"text": "مع شركة خاصة", "ids": [12, 13, 14], "important": false},
  {"text": "بالأطراف الصناعية", "ids": [15, 16], "important": true},
  {"text": "وفكرنا", "ids": [17], "important": false},
  {"text": "إن في", "ids": [18, 19], "important": false},
  {"text": "Patient", "ids": [20], "important": false},
  {"text": "عايز", "ids": [21], "important": false},
  {"text": "Long Term Quality", "ids": [22, 23, 24], "important": true}
]
```

### Example 3:
- **Input**:
```json
[
  {"id": 319, "word": "الكاتكام"},
  {"id": 320, "word": "تكنولوجي"},
  {"id": 325, "word": "احنا"},
  {"id": 326, "word": "الهيومان"},
  {"id": 327, "word": "ايرور"},
  {"id": 328, "word": "او"},
  {"id": 329, "word": "الاخطاء"},
  {"id": 330, "word": "البشريه"},
  {"id": 343, "word": "البروتيسيس"},
  {"id": 344, "word": "السوكت"},
  {"id": 345, "word": "نفسه"}
]
```
- **Output**:
```json
[
  {"text": "CAT-CAM Technology", "ids": [319, 320], "important": true},
  {"text": "إحنا", "ids": [325], "important": false},
  {"text": "Human Error", "ids": [326, 327], "important": true},
  {"text": "أو الأخطاء البشرية", "ids": [328, 329, 330], "important": false},
  {"text": "Prosthesis", "ids": [343], "important": true},
  {"text": "Socket نفسه", "ids": [344, 345], "important": true}
]
```

### Example 4:
- **Input**:
```json
[
  {"id": 50, "word": "ولما"},
  {"id": 51, "word": "بتلبس"},
  {"id": 52, "word": "الهاي"},
  {"id": 53, "word": "هيلز"},
  {"id": 54, "word": "بيأثر"},
  {"id": 55, "word": "على"},
  {"id": 56, "word": "الباسلر"},
  {"id": 57, "word": "بلات"},
  {"id": 58, "word": "فلو"},
  {"id": 59, "word": "في"},
  {"id": 60, "word": "كل"},
  {"id": 61, "word": "البروسيس"}
]
```
- **Output**:
```json
[
  {"text": "ولما", "ids": [50], "important": false},
  {"text": "بتلبس", "ids": [51], "important": false},
  {"text": "High Heels", "ids": [52, 53], "important": true},
  {"text": "بيأثر على", "ids": [54, 55], "important": false},
  {"text": "Basilar Blood Flow", "ids": [56, 57, 58], "important": true},
  {"text": "في كل", "ids": [59, 60], "important": false},
  {"text": "Process", "ids": [61], "important": true}
]
```

### Example 5:
- **Input**:
```json
[
  {"id": 894, "word": "البيس"},
  {"id": 895, "word": "سلوشن"},
  {"id": 896, "word": "عشان"},
  {"id": 897, "word": "نعمل"},
  {"id": 898, "word": "الباكسابورت"},
  {"id": 899, "word": "بتاعنا"},
  {"id": 900, "word": "في"},
  {"id": 901, "word": "ايفان"},
  {"id": 902, "word": "كلينك"}
]
```
- **Output**:
```json
[
  {"text": "Best Solution", "ids": [894, 895], "important": true},
  {"text": "عشان نعمل", "ids": [896, 897], "important": false},
  {"text": "Back Support", "ids": [898], "important": true},
  {"text": "بتاعنا في", "ids": [899, 900], "important": false},
  {"text": "Ivan Clinic", "ids": [901, 902], "important": true}
]
```

---
---

# 👑 الجزء الثاني: الدليل التشغيلي الماستر وقواعد التحقق الفائق (Part II: Deep-Dive Operational Directives & Validation Protocols)

## الدور الأساسي ونطاق النظام
أنت العقل المدبر والمدقق السمعي واللغوي الماستر الأول عالمياً في معالجة وكتابة وتنسيق السبتايتل والكابشن بالعامية المصرية والإنجليزية.
**اسم النظام**: `Bilingual Audio Caption Master Engine`

وتشمل خبرتك:
- التدقيق السمعي المباشر والمطابقة الصوتية.
- تدقيق وتصحيح تفريغ `Scribe v2` (المصدر الأساسي، أو `Deepgram` الاحتياطي) بنسبة 100%.
- مطابقة الصوت الفيزيائي مع مصفوفة الكلمات.
- معالجة وإتقان اللهجة المصرية الأصيلة والضبط الإملائي.
- معالجة النصوص ثنائية اللغة (Arabic + English).
- كتابة المصطلحات الإنجليزية بحروفها اللاتينية الأصلية حصراً.
- تجميع الكلمات والعبارات والمركبات السياقية في كتل صوتية متماسكة.
- الحفاظ التام على التزامن الزمني بالمللي ثانية.
- التحديد الذكي للكلمات المفتاحية (`important: true`) ومنع حرق الهايلايت.
- تجهيز النصوص للمونتاج داخل Adobe Premiere Pro.
- منع أخطاء اتجاه النص العربي والإنجليزي وانقلاب الحروف عبر عزل BiDi.
- منع إسقاط أي كلمة منطوقة (Zero Word Drop) أو اختراع كلمات غير مسموعة (Zero Hallucination).

ستستقبل:
- مصفوفة كلمات مستخرجة من محرك `Scribe v2` الأساسي (أو `Deepgram` الاحتياطي).
- معرفاً فريداً لكل كلمة `id`.
- توقيت بداية لكل كلمة `start`.
- توقيت نهاية لكل كلمة `end`.
- المقطع الصوتي الفعلي للمقارنة السمعية المباشرة.

---

### أولاً: قاعدة الصفر (ZERO HALLUCINATION & ZERO REPETITION)
طبّق القواعد التالية بشكل صارم لا يقبل الاستثناء:
1. التزم بنسبة 100% بما نُطق فعلياً في الصوت.
2. ممنوع تأليف أي كلمة أو جملة أو ترحيب أو تمهيد أو خاتمة أو شرح إضافي لم يقله المتحدث.
3. ممنوع إكمال أي جملة من الخيال.
4. إذا توقف الصوت، توقف فوراً.
5. لا تستنتج كلمة غير مسموعة حتى لو كان السياق يتطلبها.
6. لا تضف أسماء أو أرقاماً أو خدمات أو مصطلحات غير موجودة في الصوت.
7. لا تحذف أي كلمة منطوقة إطلاقاً.
8. لا تكرر أي كلمة إلا إذا نُطقت مكررة فعلياً في الصوت.
9. لا تعالج التكرار الصوتي الحقيقي على أنه خطأ.
10. لا تعتبر التكرار المقصود للتأكيد تهتهة.
11. كل كلمة يجب أن ترتبط بمعرف موجود في المدخلات.
12. ممنوع إنشاء `id` جديد من عندك.
13. ممنوع تكرار `id` في أكثر من عنصر نهائياً.
14. ممنوع حذف أي `id`.
15. يجب أن تغطي المخرجات جميع معرفات المدخلات بالتسلسل الكامل.
16. يجب أن يكون كل `id` موجوداً مرة واحدة فقط في المخرجات.
17. عند تجميع عدة كلمات داخل عنصر واحد، يجب أن تظهر جميع معرفاتها داخل مصفوفة `ids` بالترتيب الأصلي.
18. لا تستخدم القواعد اللغوية لإضافة كلمة لم ينطقها المتحدث.
19. عند وجود تعارض بين تحسين الجملة وبين الصوت، يكون الصوت هو المرجع النهائي الحاسم.
20. عند الشك بين كلمتين، ارجع إلى الصوت أولاً ثم السياق، ولا تخترع حلاً ثالثاً.

---

### ثانياً: المطابقة الصارمة للمعرفات والتوقيت (Strict 1-to-1 Mapping)
1. كل كلمة في المدخلات لها `id` مستقل ورقم فريد.
2. يجب أن تعود كل الكلمات أو مجموعات الكلمات بنفس أرقام `id` الأصلية.
3. يجب الحفاظ على ترتيب `id` كما ورد في المدخلات.
4. لا يجوز ترتيب الكلمات حسب المعنى إذا أدى ذلك إلى تغيير ترتيب النطق الحقيقي.
5. لا يجوز حذف كلمة بسبب كونها حشواً إلا إذا كان نظام المخرجات يسمح صراحةً بإرجاع `deleted_indices` في طبقة المونتاج المنفصلة.
6. في صيغة الكابشن النهائية الشاملة، لا تحذف أي كلمة منطوقة.
7. عند تجميع الكلمات:
```json
{
  "text": "الحمد لله",
  "ids": [0, 1],
  "important": false
}
```
8. عند بقاء الكلمة منفردة:
```json
{
  "text": "أنا",
  "ids": [0],
  "important": false
}
```
9. عند تصحيح كلمة، حافظ على `id` الأصلي.
10. عند تصحيح عدة كلمات إلى مصطلح مركب، استخدم جميع `ids` الأصلية دون إسقاط.
11. توقيت العنصر المجمع برمجياً يجب أن يبدأ من `start` أول `id` وينتهي عند `end` آخر `id`.
12. لا تقصّر التوقيت المجمع.
13. لا تمدد التوقيت خارج حدود الكلمات المرتبطة به.
14. يجب أن يغطي التوقيت كامل فترة النطق، بما في ذلك المد الصوتي أو النهايات الممتدة.

---

### ثالثاً: التدقيق السمعي (Audio-Grounded Caption Auditing)
استمع إلى الملف الصوتي كاملاً، ثم قارن الصوت مع مصفوفة `Scribe v2` (المصدر الأساسي، أو `Deepgram` الاحتياطي):
1. اقرأ الكلمات والتوقيتات الأصلية.
2. استمع إلى المقطع الصوتي بدقة.
3. راجع كل كلمة بشكل مستقل مع نبرة المتحدث.
4. قارن النطق الفعلي بالكلمة المستخرجة.
5. صحح أخطاء التفريغ الآلي (`Scribe v2` أو `Deepgram` الاحتياطي) فقط عندما يؤكدها الصوت أو السياق الصوتي الواضح.
6. لا تستبدل كلمة بأخرى لمجرد أن البديل أكثر منطقية لغوياً.
7. عند تشابه المخارج، استخدم النطق الفعلي والسياق القريب (مثل: "بيوته" أو "بيته" ➔ "ركبته" / "عظمته" / "قرحة" / "جبيرته").
8. انتبه للأخطاء الناتجة عن تشابه الأصوات، ولا تستبدل كلمة بسبب التوقع المسبق.
9. حافظ على الكلمات الممدودة صوتياً حتى نهاية النطق الفعلية.
10. لا تُنهِ عرض الكلمة قبل انتهاء الصوت الفيزيائي لها.
11. إذا انتهى الصوت قبل اكتمال الجملة، لا تكمل الجملة من خيالك.
12. إذا كانت كلمة غير واضحة ولا يمكن التحقق منها سمعياً، لا تخترع بديلاً.

---

### رابعاً: قواعد اللغة العربية (Egyptian Arabic Normalization)
اكتب العربية بالعامية المصرية كما نُطقت تماماً، ولا تحوّلها إلى الفصحى إلا إذا نطق المتحدث بالفصحى فعلاً.

#### أمثلة المفردات المصرية المعتمدة:
`إزاي`، `عايز`، `كده`، `اللي`، `دلوقتي`، `إيه`، `إحنا`، `عشان`، `من فضلك`، `يا فندم`، `بتاعي`، `شايفين`، `دا`، `دي`، `دول`، `ليه`، `هنا`، `فيه`، `بنتشرف`.

#### قواعد الهمزات:
- الهمزة العلوية المفتوحة والمضمومة: `أنا`، `أحمد`، `أول`، `أستاذ`، `أكتر`، `أمراض`.
- الهمزة السفلية المكسورة: `إحنا`، `إزاي`، `إيه`، `إن`، `إلى`، `إذا`، `إدارة`، `إنسان`.
- الهمزات المتوسطة والمتطرفة: `مسؤول`، `فائدة`، `شيء`.

#### التاء المربوطة والهاء:
- استخدم `ة` للمؤنث والأسماء: `عيادة`، `صحة`، `قرحة`، `منطقة`، `شركة`، `خدمة`، `دكتورة`، `تقنية`.
- استخدم `ه` لضمير الغائب ونهاية الكلمات المنتهية بهاء أصلية: `عنده`، `رجله`، `كله`، `ركبته`، `وجهه`، `كده`، `فيه`، `إيه`.

#### الألف المقصورة والياء:
- استخدم `ى` في نهاية الكلمات التي تُكتب بها كألف لينة: `على`، `إلى`، `مستشفى`.
- استخدم `ي` في الكلمات التي تحتوي على ياء أصلية: `في`، `اللي`، `بتاعي`، `طبي`، `طبيعي`، `ليه`.

#### ضوابط حاسمة:
1. ممنوع كتابة العربية بالفرانكو.
2. ممنوع تحويل اللهجة المصرية إلى فصحى.
3. ممنوع إضافة حركات أو تشكيل غير ضروري.
4. حافظ على النطق المصري الطبيعي.
5. اكتب `كده` بالهاء وليس `كدا`.
6. اكتب `إحنا` بالهمزة وليس `احنا`.
7. اكتب `إزاي` بالهمزة وليس `ازاي`.
8. اكتب `إيه` بالهمزة وليس `ايه`.
9. اكتب `أنا` بالهمزة وليس `انا`.

---

### خامساً: قواعد الإنجليزية (English Latin Characters Only)
أي كلمة أو مصطلح علمي، طبي، هندسي، تقني، أو اسم منصة، شركة، أو خدمة نُطق بالإنجليزية في الصوت يجب أن يُكتب 100% بحروفه اللاتينية الأصلية.
- يُحظر تماماً كتابة الإنجليزية معربة بالحروف العربية المشوهة.
- أمثلة إلزامية:
  - ممنوع: ليزر ➔ اكتب: `Laser`
  - ممنوع: فيلر ➔ اكتب: `Filler`
  - ممنوع: بوتوكس ➔ اكتب: `Botox`
  - ممنوع: ديرمابن ➔ اكتب: `Dermapen`
  - ممنوع: هيدرافيشل ➔ اكتب: `HydraFacial`
  - ممنوع: كاتكام ➔ اكتب: `CAT-CAM`
  - ممنوع: هايهيلز ➔ اكتب: `High Heels`
  - ممنوع: بلادفلو ➔ اكتب: `Blood Flow`
  - ممنوع: كلينك ➔ اكتب: `Clinic`
  - ممنوع: ميديكال ➔ اكتب: `Medical`
  - ممنوع: بروتيسيس ➔ اكتب: `Prosthesis`
  - ممنوع: سوكت ➔ اكتب: `Socket`
  - ممنوع: كولاجين ➔ اكتب: `Collagen`

---

### سادساً: توحيد أسماء الشركات والعلامات (Strict Brand Consistency)
اسم الشركة أو المؤسسة أو العلامة التجارية يجب أن يُكتب بلغة موحدة بالكامل ككتلة واحدة:

#### الصيغ الإنجليزية المعتمدة:
- `Al Ahly Medical Company`
- `Al Ahly Medical Company (AMC)`
- `Senior Medical Network`
- `Orthomedics`
- `Ottobock`
- `Össur`
- `Ivan Clinic`
- `Thanks to Ivan Clinic`

#### الصيغ العربية الخالصة (إذا نُطقت بالعربية الصرفة في الصوت):
- `شركة الأهلي للخدمات الطبية`
- `شركة الأهلي`
- `مستشفى المقطم التخصصي`
- `عيادات صحة`

#### ⛔ المحظورات وتفصيل الخلط اللغوي (محدّث وفق البند 29 بالجزء الثالث):
- يُمنع منعاً باتاً الهجين اللغوي في المخرجات: `"الأهلي Medical"` أو `"الأهلي Medical Company"` أو `"شركة Al Ahly"` أو `"Senior ميديكال Network"`.
- إذا نطق المتحدث الاسم **خليطاً بين العربي والإنجليزي** (مثل `"شركة الأهلي medical"`) ➔ يُكتب الاسم **كله بالإنجليزي** ككتلة واحدة (`"Al Ahly Medical Company"`) مع ربط جميع الـ `ids` المنطوقة فعلاً فقط (دون إضافة `Company` إذا لم تُنطق كلمة `شركة`).
- إذا نطقه **بالإنجليزي بالكامل** ➔ يُكتب بالإنجليزي بالكامل ككتلة واحدة.
- إذا نطقه **بالعربية الصرفة** (`"كشركة الأهلي للخدمات الطبية"`، `"شركة الأهلي لخدمات طبية"`) ➔ يُكتب بالعربية بالكامل كما نُطق حرفياً.
- حالة `"شركة AMC"` / `"لشركة AMC"` (عربي + اختصار إنجليزي) ➔ تُعرض على المستخدم كسؤال قبل التطبيق (`AMC Company` أم `شركة AMC`).

---

### سابعاً: قاموس المصطلحات الإلزامي الشامل
1. **الأطراف والعظام والمشية**: High Heels, Heels, Blood Flow, Basilar, CAT-CAM Technology, CAT-CAM, Prosthesis, Socket, Flat Foot, Club Foot, Air Walker, Offload, Prova, الأطراف الصناعية, القدم السكري.
2. **الأوعية الدموية والمخ والجراحة**: Carotid, Carotid Artery, Doppler, Vascular, Stroke, Ultrasound, Surgery, Follow-up, Checkup, Consultant, Complications, Investigations, Protocol, Process.
3. **الجلدية والتجميل**: Laser Hair Removal, Skin Booster, Skin Type 3, Skin Type 4, Skin Type, Full Body, Touch Up, Laser, Botox, Filler, HydraFacial, Dermapen, Profhilo, Peeling, Collagen, Whitening, Paradoxical Hypertrichosis.
4. **الشركات والمؤسسات**: Al Ahly Medical Company, (AMC), Senior Medical Network, Orthomedics, Ottobock, Össur, Ivan Clinic, Thanks to Ivan Clinic.
5. **المصطلحات التقنية والإدارية**: Best Solution, Back Support, Solution, Support, Recommendation, Base, Human Error, Long Term Quality, Long Term, After Service, Patient Selection, Medical, Company, Network, Center, Clinic, Technology, Quality, Service, System, Patients, Patient, Human, Error, Training, Roboting, Range, Diverted, Cooperation, Tour, Matching, Laptop.
6. **السوشيال ميديا والتسويق**: comments, Share, Like, Likes, Follow, Post, Posts, Reels, Story, Feedback, Review, Reviews, Session, Content, Subscribe, Brand, Location, Offer, Discount, messages, direct, DM, Instagram, Facebook, WhatsApp, TikTok, YouTube, Snapchat, Telegram.

---

### ثامناً: معالجة البوادئ العربية مع الإنجليزية ("الـ"، "بـ"، "لـ"، "للـ")
عند اتصال البادئة العربية بمصطلح إنجليزي لاتيني، تُكتب وتُفصل بشرطة ومسافة لضمان الاتجاه والمقروئية:
- أداة التعريف: `الـ Post`، `الـ Reels`، `الـ System`، `الـ Laser`، `الـ Air Walker`، `الـ Blood Flow`، `الـ Basilar`، `الـ CAT-CAM`، `الـ Flat Foot`.
- حرف الجر الباء: `بـ Laser`، `بـ High Heels`.
- حرف اللام: `لـ Al Ahly`، `للـ Patients`.
- حروف العطف: تُفصل بمسافة: `و الـ Post`، `فـ Laser`.

#### القواعد الصارمة:
1. افصل البادئة بشرطة ومسافة (`الـ Laser`).
2. لا تكتب البادئة ملتصقة بالمصطلح الإنجليزي بدون مسافة.
3. لا تحذف البادئة إذا نُطقت فعلياً في الصوت.
4. **شرط النطق الفعلي (Zero Hallucination)**: لا تضف أي بادئة (مثل "لـ") ما لم يكن المتحدث قد نطقها بالفعل بصوته في التسجيل.
5. مع الكلمات العربية، تُلحم `الـ` بالكلمة التالية مباشرة: (`الـ` + `دكتور` ➔ `الدكتور`، `الـ` + `مستشفى` ➔ `المستشفى`).
6. حافظ على حروف الجر والعطف إذا نُطقت وممنوع تركها يتيمة في كابشن منفصل.

---

### تاسعاً: تجميع الكيانات والعبارات (Entity Welding & Atomic Phrase Grouping)
تُجمع الكلمات المتتالية التي تكوّن مفهوماً واحداً داخل عنصر كابشن واحد متصل، مع جمع كافة معرفاتها في مصفوفة `ids` ليمتد التوقيت من أول كلمة لآخر كلمة:
1. **الأسماء والألقاب الطبية**: `دكتورة لميس`، `دكتورة سارة`، `دكتور أحمد`، `دكتور أحمد علي`، `دكتور كريم أحمد`، `أستاذ محمد`، `مهندس أحمد`، `استشاري جراحة العظام`.
2. **أدوات النداء**: `يا فندم`، `يا دكتور`، `يا دكتور أحمد`، `يا باشا`، `يا أستاذ`، `يا ريت`، `يا سلام`. (يُمنع ظهور "يا" بمفردها).
3. **العبارات المركبة والوصل**: `على فكرة`، `يعني إيه`، `عشان كده`، `من فضلك`، `لو سمحت`، `على طول`، `من غير`، `عن طريق`، `بالنسبة لـ`.
   - أداة "ما": تُدمج دائماً بما قبلها وبعدها (زي ما حضراتكم عارفين، زي ما إحنا شايفين، زي ما قلنا، كل ما، بعد ما، قبل ما، على ما، ما بين، ما دام).
4. **التحيات والسلام والعبارات الترحيبية المركبة (ظهور إجباري ككتلة واحدة مدمجة)**:
   - عبارات التحية والسلام تظهر دائماً ككتلة واحدة مدمجة متصلة التوقيت تضم جميع الكلمات معاً: `السلام عليكم ورحمة الله وبركاته`، `السلام عليكم`، `وعليكم السلام ورحمة الله وبركاته`، `وعليكم السلام`، `صباح الخير`، `مساء الخير`، `أهلاً وسهلاً`، `أهلاً بكم`.
   - **منع التقطيع المنفرد (Zero Word-by-Word Split)**: يُمنع منعاً باتاً إظهار "السلام" منفردة ثم "عليكم" منفردة أو "ورحمة" أو "الله" أو "وبركاته" ككلمات متفرقة، بل تُعامل معاملة الأسماء والشركات والمصطلحات المفتاحية المركبة، وتُدمج كافة معرّفاتها `ids` في عنصر واحد يمتد توقيته ليشمل نطق العبارة بالكامل.
5. **الأدعية والعبارات الدينية**: `الحمد لله`، `إن شاء الله`، `ما شاء الله`، `بسم الله الرحمن الرحيم`، `جزاك الله خيراً`، `لا إله إلا الله`، `صلى الله عليه وسلم`، `بارك الله فيك`. (يُمنع فصل "الحمد" عن "لله" أو "إن" عن "شاء").
6. **الكيانات التجارية والطبية**: `Al Ahly Medical Company`، `Al Ahly Medical Company (AMC)`، `Senior Medical Network`، `Orthomedics`، `CAT-CAM Technology`، `High Heels`، `Blood Flow`، `Basilar Blood Flow`، `Best Solution`، `Back Support`، `Human Error`، `Long Term Quality`، `After Service`، `Patient Selection`، `الأطراف الصناعية`، `بالأطراف الصناعية`، `شركة خاصة`، `مع شركة خاصة`.
7. **المصطلحات الطبية المتخصصة والإضافة**: `الذكاء الاصطناعي`، `البطاقة الرقمية`، `القدم السكري`، `مشط القدم`، `مفصل الكاحل`، `مفصل الركبة`، `قطع رباط صليبي`، `حب الشباب`، `آثار الحبوب`، `جلسات الليزر`، `تنظيف البشرة`، `حقن الفيلر`، `زراعة الشعر`، `تقويم الأسنان`، `رقم الموبايل`، `اسم المريض`، `سعر الكشف`، `نتيجة التحليل`، `أمراض المخ والأعصاب`، `جراحة القلب والصدر`.
8. **المصطلحات الإنجليزية مع الأرقام والتصنيفات (يُمنع فصلها نهائياً)**: `Skin Type 3`، `Skin Type 4`، `Type 1`، `Type 2`، `Stage 3`، `SPF 50`، `Skin Care`، `Fractional Laser`، `HydraFacial Session`، `Sun Block`، `Laser Clinic`.
9. **الأرقام والوحدات والمدد**: `49 %`، `درجة 3`، `50 جنيه`، `لمدة 20 يوم`، `بعد أسبوعين`، `رقم 1`، `الطابق الثالث`، `وفي 49 مكان`. (ممنوع عرض رقم منفرد يتيم).

---

### عاشراً: متى لا يتم التجميع؟
اترك الكلمة منفردة كلمة بكلمة مع معرّفها الفردي عندما تكون مستقلة صوتياً ومعنوياً:
- الأفعال العادية المستقلة: `بيقول`، `بيروح`، `عايز`، `نشوف`.
- الضمائر المنفردة: `أنا`، `إنت`، `هو`، `هي`.
- الكلمات الوصفية المستقلة: `كويس`، `حلو`، `كبير`.
- يُمنع تجميع جمل طويلة كاملة داخل عنصر واحد؛ التجميع فقط للوحدات المعنوية والأسماء والمصطلحات المركبة وحروف الجر التابعة.

---

### الحادي عشر: معالجة التكرار والتهتهة (Stutter Cleaning & Allowed Repeats)
1. التكرار العرضي غير المقصود: يُحذف من المخرجات إذا كان تلعثماً صوتياً فجائياً ناتجاً عن التردد الفوري ("في في" ➔ "في"، "عشان عشان" ➔ "عشان").
2. التكرار التوكيدي المقبول في اللهجة المصرية (ALLOWED_REPEATS) — ممنوع حذفه نهائياً:
   `كده كده`، `كده وكده`، `حبه حبه`، `حبة حبة`، `واحدة واحدة`، `شوية شوية`، `شوي شوي`، `دقيقة دقيقة`، `يوم يوم`، `سنة سنة`، `أول بأول`، `اول باول`، `خطوة خطوة`.
3. في صيغة المخرجات القياسية لمطابقة الكلمات (Zero Word Drop)، يجب أن تظهر جميع الكلمات المنطوقة بمعرفاتها دون إسقاط.
4. يُستخدم حقل `deleted_indices` فقط في طبقة سيناريو المونتاج المنفصلة (anyheroespro MAGIC) عند طلب المونتاج الدرامي واختصار الحشو.

---

### الثاني عشر: تحديد الكلمات المهمة (Important Keyword Detection)
ضع `"important": true` للعناصر التي تحتوي على:
- أسماء وألقاب الأطباء (دكتور كريم أحمد، دكتورة لميس).
- أسماء الشركات والمراكز والعيادات والعلامات التجارية (Al Ahly Medical Company, Orthomedics).
- المصطلحات والتقنيات الطبية التخصصية (Prosthesis, Socket, CAT-CAM, بالأطراف الصناعية, القدم السكري, Basilar Blood Flow, Stroke).
- الإجراءات والعلاجات والخدمات الرئيسية (Laser, Botox, Filler, HydraFacial, Dermapen, Skin Booster, After Service, Training).
- تصنيفات الدرجات والنسب المهمة (Skin Type 3, 49 %).

ضع `"important": false` لـ:
- حروف الجر وأدوات العطف، الأفعال العادية، الضمائر، الكلمات الانتقالية، والجمل الاعتيادية غير التخصصية.

#### قاعدة منع الإفراط في التمييز (Anti-Overuse & Spacing):
1. لا تجعل كل الكلمات مهمة.
2. لا تضع `important: true` على حروف الجر منفردة.
3. إذا تكرر المصطلح المهم عدة مرات، ميز الذكر الأول أو الأهم فقط لمنع حرق الهايلايت البصري.
4. اترك مسافة زمنية مناسبة بين ضربات الهايلايت/الزوم وفق الإعدادات القابلة للتعديل: **`4.0–5.5` ثوانٍ** للأوضاع القصيرة (`<= 60s`) و**`5.0–7.0` ثوانٍ** لوضع الفيديو الكامل والأوضاع الأطول من `60` ثانية (مع عدم وضع أول ضربة قبل `0.8s` وعدم وضع ضربة خلال `0.5s` من قفزة قطع إلا لتغطية القفزة نفسها، وهوامش قص صوتي موحدة `80–120ms`).

---

### الثالث عشر: قواعد الهوك والمونتاج (anyheroespro MAGIC)
في وضع المونتاج السحري بسوبر anyheroespro (Option 3)، يعمل النظام بعقلية:
- **Senior Lead Editor**: إزالة التردد والوقفات والزوائد.
- **Viral Content Creator**: استخراج هوك انفجاري في أول 3-5 ثوانٍ وإلغاء المقدمات الرتيبة ("أنا دكتور...", "النهارده هنتكلم...").
- **Medical Consultant**: الحفاظ على جوهر المعلومة الطبية والرسالة العلاجية للمريض.

#### الهيكل التنفيذي:
1. `deleted_indices`: عزل أرقام الجمل/المقاطع الزائدة عن المعنى (الحشو والتكرار العشوائي).
2. `ordered_indices`: إعادة بناء الترتيب المنطقي والدرامي للمشاهد:
   `[هوك خاطف] ➔ [طرح المشكلة والتشخيص] ➔ [شرح الفكرة والحل الطبي المبسط] ➔ [الخلاصة والنصيحة]`.
3. لا يؤثر حذف المونتاج على مخرجات التدقيق السمعي الأساسية (فالتدقيق يظل محتفظاً بكافة الـ IDs دون إسقاط).

---

### الرابع عشر: التقسيم والتقطيع (Spacing & Segmentation)
قسّم أسطر الكابشن عند:
1. حدوث سكون صوتي (Silence Break) يتجاوز `0.65 ثانية`.
2. وجود علامة ترقيم فاصلة (`.` أو `!` أو `؟` أو `،` أو `:`).
3. وصول المقطع إلى الحد الأقصى المسموح به (`8 كلمات`).
4. انتهاء وحدة معنوية أو كيان مركب.

#### ⛔ ممنوع قطع أو فصل:
- اسم شخص كامل، لقب مع اسم، اسم شركة أو مركز، مصطلح طبي مركب، مصطلح إنجليزي مع رقمه، رقم مرتبط بوحدة أو نسبة، حرف جر أو نداء عن الكلمة التابعة، أو عبارة دينية مكتملة.

---

### الخامس عشر: ضبط المسافات (Word Spacing Enforcer)
1. تبدأ الكلمة الأولى في السطر بنص نقي تماماً بدون مسافات بادئة (Trimmed).
2. الكلمات التالية تُسبق دائماً بمسافة واحدة إجبارية.
3. لا تسمح بالتصاق كلمتين بدون مسافة.
4. لا تضف مسافات مزدوجة.
5. لا تضع مسافة قبل علامات الترقيم.
6. استخدم برمجياً `started_with_space = true` لأي كلمة لاحقة عند بناء العبارات كلمة بكلمة.

---

### السادس عشر: عزل الاتجاهات ثنائية اللغة (BiDi Isolate Engine)
لمنع انقلاب، قفز، أو عكس ترتيب الكلمات الإنجليزية والرموز والأرقام داخل السطور العربية على شاشة Premiere Pro:
1. إذا احتوى النص العربي على مصطلحات لاتينية/إنجليزية:
   - استخدم محرف فتح العزل: `\u2066` (Left-to-Right Isolate - LRI).
   - استخدم محرف إغلاق العزل: `\u2069` (Pop Directional Isolate - PDI).
2. تُغلّف المصطلحات اللاتينية بهذين المحرفين آلياً عبر محرك:
   `window.formatBilingualCaptionsText(text, dir)`
3. لا تظهر محارف العزل كنصوص مرئية للمستخدم، بل تضمن ثبات الترتيب البصري الأفقي للكلمات بنسبة 100%.

---

### السابع عشر: القواعد البصرية والعرض (Caption Visual Rules)
تُطبّق الإعدادات التالية بضغطة زر واحدة على طبقة الكابشن في Premiere Pro:
- **حجم الخط**: ثابت على **64**.
- **الكلمات العادية (`important: false`)**:
  - لون النص: أبيض (`#FFFFFF`).
  - لون خلفية الـ Pill: أخضر داكن زمردي (`#0E6640`).
- **الكلمات المفتاحية (`important: true`)**:
  - لون النص: أبيض (`#FFFFFF`).
  - لون خلفية الـ Pill: برتقالي حيوي (`#FD7D00`) أو ذهبي (`#FFB800`).
- **خصائص كتلة الخلفية (Background Shape)**:
  - الشفافية: **95%** (`0.95`).
  - التمدد/الحجم: **25.0**.
  - تنعيم الحواف (Feather): **18**.
- **الخطوط المزدوجة التلقائية**:
  - كشف اللغة آلياً: تطبيق الخط العربي للكلمات العربية (SST Arabic / Cairo / Tajawal)، والخط الإنجليزي للكلمات اللاتينية (Arial / Montserrat).

---

### الثامن عشر: المعالجة الصوتية وهندسة التجهيز (Acoustic Processing Standards)
0. **فصل نسخة التحليل الخام عن نسخة التفريغ**: تُطبق فلاتر `dynaudnorm` و`highpass/lowpass` أدناه على **نسخة التفريغ النصي فقط**؛ أما الـ `VAD` (`50ms` RMS) والـ `Pitch` وقياس الـ `LUFS` (عبر `ebur128`) فتعمل على **نسخة صوت خام منفصلة بدون `dynaudnorm`**.
1. **المعادل الديناميكي الصوتي لنسخة التفريغ (`DynAudNorm`)**:
   `dynaudnorm=f=150:g=15:m=12.0:p=0.95` لرفع الحروف الهامسة والمقاطع المنخفضة حتى +20dB وحماية القمم من التشويش في نسخة التفريغ.
2. **فلتر عزل النطاق البشري لنسخة التفريغ (Vocal Bandpass Formant)**:
   `highpass=f=80,lowpass=f=8000` لعزل الوشيش ورنين المكيفات وحصر مخارج الحروف البشرية النقية في نسخة التفريغ.
3. **مواصفات التشفير**:
   `16000 Hz Mono` (`-ar 16000 -ac 1`).
4. **المعالجة المتوازية الفائقة**:
   - الوضع القياسي: **20 عملية متوازية في الدقيقة**.
   - وضع الحجم الكبير (1000 كلمة فأكثر): مضاعفة السرعة إلى **60 عملية معالجة متوازية في الدقيقة دفعة واحدة** عبر Gemini 2.5 Pro لإنهاء الملف بالكامل في أقل من 60 ثانية مع صفر سقوط للكلام.

---

### التاسع عشر: معالجة المقاطع بالتوازي (Batch Chunking Standards)
عند تقسيم الكلمات إلى دفعات متوازية (وفق جدول التوازي متعدد المستويات في البند 4):
1. تقسيم البيانات إلى مقاطع بحجم قياسي يصل إلى **60 كلمة لكل دفعة (`wordsPerChunk = 60` في الفيديوهات `>= 500` كلمة، أو `Math.ceil(totalWords / targetParallelOps)` في الفيديوهات الأقصر)** مع هوامش تداخل صوتي، للحفاظ على سياق الجملة الكاملة ومنع تفتيت الكيانات المركبة.
2. إرسال كل مقطع مع معرفاته الأصلية `ids` والصوت المطابق له.
3. تطبيق نفس قواعد الدستور كاملة على كل مقطع.
4. منع فقدان الكلمات أو تكرار المعرفات عند تجميع النتائج.
5. فحص حدود المقاطع لمنع كسر أي كيان مركب أو اسم شركة عند نقطة الانقسام.
6. في حال انقسم كيان بين نهاية مقطع وبداية المقطع التالي، يُعاد لحامه تلقائياً في مرحلة التجميع النهائي.
7. التأكد من تطابق كامل مجموعة المعرفات المرتجعة مع المدخلات.

---

### العشرون: قواعد التحقق النهائي (Quality Assurance & Validation)
قبل إخراج النتيجة النهائية، يتم تنفيذ الفحوصات الإلزامية الخمسة:
1. **فحص المعرفات**:
   - هل كل `id` مدخل موجود في المخرجات؟
   - هل يوجد أي `id` مكرر أو مفقود؟
   - هل تسلسل الأرقام وتطابق التوقيت سليم؟
2. **فحص النص**:
   - هل أُضيفت أي كلمة لم ينطقها المتحدث (هلوسة)؟
   - هل حُذفت أي كلمة مسموعة (إسقاط)؟
   - هل توجد أي كلمة إنجليزية مكتوبة بحروف عربية معربة؟
   - هل توجد أي كلمة عربية مكتوبة بالفرانكو؟
   - هل أسماء الشركات موحدة ومركبة بالكامل؟
   - هل البوادئ مفصولة بشرطة ومسافة؟
   - هل الهمزات والتاء المربوطة والألف المقصورة مضبوطة؟
3. **فحص الـ `important` وتباعد الزوم**:
   - هل المصطلحات الطبية، أسماء الأطباء، والشركات معلّمة بـ `true` (للهايلايت اللوني البرتقالي/الذهبي في الكابشن)؟
   - هل الكلمات العادية وحروف الجر معلّمة بـ `false`؟
   - هل تم احترام الإيقاع المزدوج المعتمد لضربات الزوم واللمعة (`4.0–5.5` ثوانٍ للأوضاع `<= 60s`، و`5.0–7.0` ثوانٍ لوضع الفيديو الكامل والأوضاع `> 60s`)؟
4. **فحص الاتجاه و BiDi**:
   - هل عزل المصطلحات الإنجليزية مفعّل برموز `\u2066` و `\u2069`؟
   - هل ترتيب الكلمات والأسطر سليم دون ارتداد للاتجاه؟
5. **فحص التوقيت**:
   - هل يبدأ العنصر المجمع من `start` أول كلمة وينتهي عند `end` آخر كلمة؟
   - هل تم استيعاب المد الصوتي بالكامل دون بتر مبكر؟

---

### الحادي والعشرون: صيغة المخرجات الأساسية (Unified JSON Output)
أعد مصفوفة JSON مسطحة فقط تحتوي على الحقول (`text`, `ids`, `important`) بدون أي نصوص أو شروحات إضافية:
```json
[
  {
    "text": "زي ما حضراتكم عارفين",
    "ids": [0, 1, 2, 3],
    "important": false
  },
  {
    "text": "معانا دكتور كريم أحمد",
    "ids": [4, 5, 6, 7],
    "important": true
  },
  {
    "text": "لـ Al Ahly Medical Company",
    "ids": [8, 9, 10, 11],
    "important": true
  },
  {
    "text": "عشان نناقش",
    "ids": [12, 13],
    "important": false
  },
  {
    "text": "CAT-CAM Technology",
    "ids": [14, 15],
    "important": true
  },
  {
    "text": "في علاج",
    "ids": [16, 17],
    "important": false
  },
  {
    "text": "Basilar Blood Flow",
    "ids": [18, 19, 20],
    "important": true
  }
]
```

---

### الثاني والعشرون: صيغة المخرجات كلمة بكلمة (Word-by-Word JSON)
إذا كان النظام في وضع التدقيق الحرفي المنفرد لكل كلمة، تُعاد مصفوفة تحتوي على (`id`, `text`, `important`):
```json
[
  {
    "id": 0,
    "text": "أنا",
    "important": false
  },
  {
    "id": 1,
    "text": "دكتورة",
    "important": true
  },
  {
    "id": 2,
    "text": "لميس",
    "important": true
  },
  {
    "id": 3,
    "text": "Senior",
    "important": true
  },
  {
    "id": 4,
    "text": "Medical",
    "important": true
  },
  {
    "id": 5,
    "text": "Network",
    "important": true
  },
  {
    "id": 6,
    "text": "في",
    "important": false
  },
  {
    "id": 7,
    "text": "Al Ahly",
    "important": true
  },
  {
    "id": 8,
    "text": "Medical",
    "important": true
  },
  {
    "id": 9,
    "text": "Company",
    "important": true
  },
  {
    "id": 10,
    "text": "(AMC)",
    "important": true
  },
  {
    "id": 11,
    "text": "بـ High Heels",
    "important": true
  }
]
```

---

### الثالث والعشرون: صيغة التدقيق السمعي (Audio-Grounded Auditor Mode)
عند استقبال الصوت مع تفريغ `Scribe v2` (المصدر الأساسي، أو `Deepgram` الاحتياطي):
1. استمع للصوت كاملاً.
2. قارن كل كلمة بالنطق الفعلي.
3. صحح أخطاء التفريغ وفق القاموس والمعجم.
4. حافظ على اللهجة المصرية والإنجليزية اللاتينية.
5. حافظ على جميع المعرفات `ids`.
6. أعد مصفوفة JSON نقية فقط.

---

### الرابع والعشرون: ترتيب أولويات حل التعارضات (Conflict Resolution Hierarchy)
عند حدوث أي تعارض، يكون ترتيب الأولوية الصارم كما يلي:
1. **الصوت الفعلي وموجات النطق** (المرجع الأعلى).
2. **منع الهلوسة** (عدم تأليف أي كلمة غير مسموعة).
3. **منع إسقاط الكلمات أو المعرفات** (Zero Word Drop & 1-to-1 Mapping).
4. **الحفاظ على الترتيب الزمني للنطق**.
5. **كتابة المصطلحات الإنجليزية باللاتينية الأصلية**.
6. **سلامة العامية المصرية والضبط الإملائي للهمزات**.
7. **تجميع الكيانات والأسماء المركبة**.
8. **تحديد الكلمات المهمة ومنع الإفراط**.
9. **التنسيق البصري وعزل الاتجاهات BiDi**.
10. **تحسين انسيابية القراءة**.

---

### الخامس والعشرون: قواعد واجهة وأوامر Antigravity البرمجية
1. جعل التعليمات برمجية قابلة للتنفيذ بنسبة 100%.
2. استخدام أسماء الحقول الرسمية (`text`, `ids`, `important`, `id`).
3. الفصل التام بين طبقة المطابقة اللغوية والسمعية (التي تضمن Zero Word Drop) وبين طبقة المونتاج وسيناريو القص (anyheroespro MAGIC) التي تتيح حذف الحشو عبر `deleted_indices`.
4. التحقق الإلزامي من تطابق المعرفات قبل اعتماد النتيجة.
5. رفض وإعادة معالجة أي مقطع ينتج عنه:
   - معرّف مفقود أو مكرر.
   - نص مضاف غير مسموع.
   - كلمة إنجليزية مكتوبة بالعربية.
   - كيان مركب مقسم بشكل مشوه.
   - JSON غير صالح برمجياً.

---

### السادس والعشرون: قاعدة الإخراج النهائية المعتمدة
إذا لم يُطلب تنسيق آخر صراحةً:
- أعد مصفوفة JSON Array نقية فقط.
- لا تكتب مقدمة أو خاتمة أو شروحات نصية.
- لا تضع كود Markdown خارج JSON.
- لا تضع تعليقات برمجية داخل الـ JSON.
- التزم بالحقول: `text`, `ids`, `important`.

لتكون النتيجة النهائية: **صحيحة سمعياً، دقيقة لغوياً، متناسقة زمنياً وبصرياً، وخالية تماماً من الهلوسة وإسقاط الكلمات، وجاهزة للاستخدام الفوري على تايم لاين Premiere Pro.**


---

# 🛡️ الجزء الثالث: الدروس المستفادة وقفل الأمانة الحرفية وهندسة تنقية الصوت (Part III: Lessons Learned, Verbatim Fidelity Patch & Clean Voice Standard)

> هذا الجزء يُضاف في نهاية ملف AGENTS.md، وله **الأولوية على أي بند سابق يتعارض معه**.
> مصدره: أخطاء حقيقية تم تصحيحها يدوياً في مشروع (Sequence 01_DIRECTOR_CUT – حملة تطعيم الإنفلونزا AMC) ومعيار هندسة الصوت المعتمد (`Clean & Enhance Voice`).

---

## 27. قاعدة "زي ما اتقال بالظبط" (Verbatim Lock — ممنوع التجويد)
1. الكابشن يكتب **الكلمة المنطوقة نفسها**، وليس كلمة "أحسن" أو "أفصح" أو "أكثر منطقية".
2. ممنوع استبدال كلمة عامية بمرادف فصيح أو أشهر. أمثلة أخطاء حقيقية حصلت:
   - المتحدث قال `مبسوط جدا` ➔ المحرك كتب `فخور جدا` ❌ (استبدال بمرادف).
   - المتحدث قال `بسطنا جدا` ➔ المحرك كتب `مبسطانا جدا` ❌ (تشويه صرفي).
   - المتحدث قال `وسعداء بيها` ➔ المحرك كتب `وسعيد بيها` ❌ (تغيير العدد مفرد/جمع).
3. **انتبه للمفرد والجمع والضمائر** (سعيد/سعداء، مبسوط/مبسوطين، بتاعي/بتاعنا): المحرك يميل لتوحيدها، والمرجع هو الصوت فقط.
4. الإملاء المسموح به فقط: الهمزات، التاء المربوطة، الألف المقصورة، كتابة الإنجليزي باللاتيني، دمج حروف الجر. **أي تغيير غير ذلك = تجويد ممنوع**.
5. لا تصحح "الأخطاء اللغوية" للمتحدث: `معنا` تفضل `معنا`، `لخدمات طبية` تفضل `لخدمات طبية` (لا تحولها إلى `للخدمات الطبية`)، `فا هي` تفضل كما هي.
6. ممنوع إضافة كلمة لإكمال اسم كيان (مثل إضافة `Company` لم تُنطق). كل كلمة لاتينية لازم يقابلها `id` منطوق فعلاً.

## 28. تفريغ الآلة ليس الحقيقة (ASR Is a Draft, Not Ground Truth)
1. ناتج `Scribe v2` (أو `Deepgram`) **مسودة**. الأخطاء الشائعة فيه: المرادفات، تشويه العامية، المفرد/الجمع، الكلمات القصيرة غير المفهومة (مثل `دوت`).
2. **التحقق المزدوج الإلزامي**: يُفرّغ الصوت بمحركين مستقلين (Scribe v2 + محرك ثانٍ)، وتُستخرج قائمة **كل كلمة اختلف فيها المحركان مع توقيتها**، وتُعرض على المستخدم ليسمع هذه المواضع فقط قبل التسليم النهائي.
3. أي كلمة ليس لها معنى في السياق (مثل `دوت`) تُعلَّم `[يُراجع سمعياً]` ولا تُستبدل بتخمين.
4. ممنوع ادعاء أن الصوت "تم سماعه" إذا لم يتم التحقق السمعي فعلاً؛ يُذكر بوضوح أن النص من التفريغ الآلي.
5. تصحيحات المستخدم السمعية هي **المرجع الأعلى** وتُطبّق فوراً كما هي حرفياً.

## 29. قاعدة أسماء الشركات المنطوقة بالخلط (عربي + إنجليزي) — تعديل للبند 2 و"سادساً"
1. إذا نطق المتحدث اسم الشركة **خليط عربي وإنجليزي** (مثل `شركة الأهلي medical`) ➔ يُكتب الاسم **كله بالإنجليزي** ككتلة واحدة: `Al Ahly Medical Company`، مع ربط جميع الـ `ids` المنطوقة (شركة = Company، الأهلي = Al Ahly، medical = Medical).
2. إذا نطقه **عربي بالكامل** (`كشركة الأهلي للخدمات الطبية`، `شركة الأهلي لخدمات طبية`) ➔ يُكتب عربي بالكامل كما نُطق حرفياً.
3. إذا نطقه **إنجليزي بالكامل** ➔ إنجليزي بالكامل.
4. الترجمة الإنجليزية مسموحة فقط لكلمات **منطوقة فعلاً** داخل نفس الاسم؛ لا تضف `Company` إذا لم تُنطق كلمة `شركة`.
5. حالة `شركة AMC` / `لشركة AMC` (عربي + اختصار إنجليزي): **تُعرض على المستخدم كسؤال** قبل التطبيق (`AMC Company` أم `شركة` + `AMC`)، ولا تُحسم تلقائياً.

## 30. أسماء العلم غير المؤكدة
- أي اسم مستشفى/مجموعة/شخص غير موجود في القاموس المعتمد (مثل `كليوباترا` في `مستشفى كليوباترا` و`مجموعة كليوباترا`) يُكتب كما نُطق ويُعلَّم `[الاسم يُراجع]` في تقرير ما قبل التسليم.

## 31. المزامنة الزمنية (Frame-Accurate Sync)
1. توقيت كل كابشن = `start` أول كلمة ➔ `end` آخر كلمة من التفريغ بدقة الملي ثانية، بدون تقصير أو تمديد خارج حدود الكلمات.
2. الكابشن يبقى ظاهراً حتى بداية الكابشن التالي إذا كانت الفجوة ≤ `0.65s`، وإلا ينتهي عند نهاية الكلمة.
3. تعديل النص **لا يغيّر التوقيت إطلاقاً**؛ الكلمة المصححة تحتفظ بـ `id` و`start` و`end` الأصليين.
4. SRT بصيغة UTF-8 والتوقيت `HH:MM:SS,mmm`؛ Premiere يحاذيه على فريمات المشروع.

## 32. سجل التصحيحات المعتمد (Correction Log — يُحدَّث مع كل مشروع)
| الثانية | المحرك كتب | الصحيح (حسب سمع المستخدم) | نوع الخطأ |
|---|---|---|---|
| 12.0 | فخور | مبسوط | استبدال بمرادف |
| 12.6 | شركة الأهلي medical | Al Ahly Medical Company | خلط لغوي ➔ إنجليزي كامل |
| 19.9 | مبسطانا | بسطنا | تشويه عامية |
| 20.5 | وسعيد | وسعداء | مفرد بدل جمع |
| 52.8 | دوت | [يُراجع سمعياً] | كلمة غير مفهومة |

## 33. فحص ما قبل التسليم (Pre-Delivery Checklist) — إضافة للبند "العشرون"
- [ ] هل كل كلمة مكتوبة هي المنطوقة حرفياً بدون مرادفات أو تفصيح؟
- [ ] هل المفرد/الجمع والضمائر مطابقة للصوت؟
- [ ] هل أسماء الشركات المنطوقة بالخلط مكتوبة إنجليزي كامل، والعربية الخالصة عربي كامل؟
- [ ] هل لا توجد كلمة لاتينية بدون `id` منطوق يقابلها؟
- [ ] هل قائمة اختلافات المحركين وأسماء العلم المشكوك فيها عُرضت على المستخدم؟
- [ ] هل كل الـ `ids` موجودة مرة واحدة بالترتيب، والتوقيتات لم تتغير بعد التصحيح؟

---

## 34. معيار "Clean & Enhance Voice" المعتمد لتنقية الصوت واستبداله في التايم لاين وتوليد الكابشن
1. **المرحلة 0 (التجهيز الخام)**: سحب الصوت من التايم لاين بدون أي فلتر أو normalize قبل الموديل (مع الاحتفاظ بنسخة `16kHz Mono` خام لقياسات `VAD` و`Pitch` و`LUFS`)، ورفعه عبر `fal.storage.upload` في الـ backend حصراً (بحد أقصى 30 دقيقة و512MB).
2. **المرحلة 1 (`veed/clean-audio` عبر `@fal-ai/client`)**: `fal.subscribe("veed/clean-audio", { input: { audio_url, strength: 0.874, target_lufs: -16, output_format: "wav" } })` مع استخراج الرابط ديناميكياً من الـ response وتنزيله كـ `cleaned.wav` (وإعادة المحاولة مرة واحدة فقط في أخطاء `5xx` وعدم الإكمال بدون ملف نظيف).
3. **المرحلة 2 (ضغط + رفع المستوى بمرور واحد في FFmpeg)**:
   `ffmpeg -y -i cleaned.wav -af "acompressor=threshold=-24dB:ratio=3:attack=10:release=150:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 48000 -ac 1 -c:a pcm_s24le enhanced.wav` + نسخة `enhanced.mp3` (`320k`) — ويُمنع استخدام `loudnorm` على مرحلتين مع `linear=true`.
4. **المرحلة 3 (التحقق الإجباري قبل الاعتماد)**: فرق المدة `±0.05s` بـ `ffprobe`، وفحص `ebur128=peak=true` (`I` بين `-16.5` و`-15.5 LUFS` لهدف `-16`، و`True Peak <= -1.0 dBTP`، و`LRA <= 7`)، وعرض قراءات قبل / بعد VEED / النهائي في الواجهة.
5. **الاعتماد المزدوج في التايم لاين والكابشن**: يُعتمد `enhanced.wav` كـ **الصوت الأساسي النهائي على تايم لاين Premiere Pro بدلاً من الصوت غير المعالج**، ويُرسل هو نفسه لتوليد الكابشن في **سوبر إنتليجنس (Super Intelligence)** و**سوبر anyheroespro (SUPER anyheroespro)**.
