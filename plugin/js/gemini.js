// ═══════════════════════════════════════════════════════════════
// anyheroespro — Gemini AI Integration v3.0
// Contextual Arabic spelling correction, intelligent phrase grouping,
// medical terminology, English word preservation, and verification
// ═══════════════════════════════════════════════════════════════

var _httpsGm = (typeof require === 'function') ? require('https') : null;
var _fsGm = (typeof require === 'function') ? require('fs') : null;

// ═══════════════════════════════════════════════════════════════
// ⚡ AnyheroesproParallelPool — Unified 20 Ops/Min Parallel Execution Rule
// Used across audio extraction, clip orientation probing, ASR & captions.
// ═══════════════════════════════════════════════════════════════
var AnyheroesproParallelPool = (function () {
    function getTargetParallelOpsForDuration(durationSec, itemCount) {
        var durationMinutes = Math.max(1, Math.ceil(Math.max(1, (Number(durationSec) || 0) - 0.5) / 60));
        var targetOps = durationMinutes * 20;
        var count = Math.max(0, parseInt(itemCount, 10) || 0);
        return {
            durationMinutes: durationMinutes,
            targetOps: targetOps,
            concurrency: count > 0 ? Math.min(count, Math.min(60, targetOps)) : Math.min(60, targetOps)
        };
    }

    async function run(items, concurrencyOrOpts, workerFn) {
        if (!Array.isArray(items) || items.length === 0) return [];
        var opts = (typeof concurrencyOrOpts === 'object' && concurrencyOrOpts !== null)
            ? concurrencyOrOpts
            : { concurrency: concurrencyOrOpts };
        var maxWorkers = Math.max(1, Math.min(items.length, parseInt(opts.concurrency, 10) || 20));
        var onProgress = (typeof opts.onProgress === 'function') ? opts.onProgress : null;
        var isAborted = (typeof opts.isAborted === 'function')
            ? opts.isAborted
            : function () { return (typeof window !== 'undefined' && !!window._anyheroesproAbortRequested); };
        var results = new Array(items.length);
        var nextIdx = 0;
        var doneCount = 0;

        async function workerLoop() {
            while (true) {
                if (isAborted()) return;
                var idx = nextIdx++;
                if (idx >= items.length) return;
                var item = items[idx];
                var res = await workerFn(item, idx, items.length);
                results[idx] = res;
                doneCount++;
                if (onProgress && !isAborted()) {
                    try { onProgress(doneCount, items.length, item, res, idx); } catch (_) {}
                }
            }
        }

        var workers = [];
        for (var w = 0; w < maxWorkers; w++) {
            workers.push(workerLoop());
        }
        await Promise.all(workers);
        return results;
    }

    return {
        getTargetParallelOpsForDuration: getTargetParallelOpsForDuration,
        run: run
    };
})();
if (typeof window !== 'undefined') {
    window.AnyheroesproParallelPool = AnyheroesproParallelPool;
}

// Permanent Default: Gemini 4 Argon, Gemini 4 Neon, Gemini 4 Carbon & Gemini 2.5 Pro (Vertex AI Project: your-gcp-project)
var GEMINI_MODELS = [
    'gemini-4-argon',
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-4-hydrogen',
    'gemini-2.5-pro',
    'gemini-2.5-flash',
    'gemini-2.0-flash'
];

// ═══════════════════════════════════════════════════════════════
// Per-Run Spend Cap ($1.00), Cumulative Promo Credit Guard ($240 Max) & Local Usage Ledger (Outside Git)
// Ensures 100% of Vertex AI spend stays strictly inside the $300 Free Trial Promo Credit ($260.49 remaining)
// and NEVER touches the -$29.93 manual payment credit or the linked Visa card.
// ═══════════════════════════════════════════════════════════════
var AnyheroesproCostGuard = (function () {
    var DEFAULT_RUN_CAP_USD = 1.00;
    var MAX_CUMULATIVE_PROMO_USD = 240.00;
    var currentRunCostUsd = 0;
    var currentRunCalls = 0;
    var userApprovedOverCap = false;

    function getLedgerPath() {
        try {
            if (typeof require === 'function') {
                var os = require('os');
                var path = require('path');
                var fs = require('fs');
                var dir = path.join(os.homedir(), '.anyheroespro');
                if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
                return path.join(dir, 'usage-ledger.local.json');
            }
        } catch (_) {}
        return '';
    }

    function readLedger() {
        try {
            var p = getLedgerPath();
            if (p && _fsGm && _fsGm.existsSync(p)) {
                return JSON.parse(_fsGm.readFileSync(p, 'utf8')) || { totalCostUsd: 0, totalCalls: 0, entries: [] };
            }
        } catch (_) {}
        return { totalCostUsd: 0, totalCalls: 0, entries: [] };
    }

    function recordUsage(entry) {
        var cost = Number(entry && entry.costUsd) || 0;
        currentRunCostUsd = Math.round((currentRunCostUsd + cost) * 1000000) / 1000000;
        currentRunCalls += 1;
        try {
            var p = getLedgerPath();
            if (p && _fsGm) {
                var led = readLedger();
                led.totalCostUsd = Math.round(((Number(led.totalCostUsd) || 0) + cost) * 1000000) / 1000000;
                led.totalCalls = (Number(led.totalCalls) || 0) + 1;
                led.lastUpdatedAt = new Date().toISOString();
                if (!Array.isArray(led.entries)) led.entries = [];
                led.entries.push(Object.assign({ ts: led.lastUpdatedAt }, entry));
                if (led.entries.length > 300) led.entries = led.entries.slice(-300);
                _fsGm.writeFileSync(p, JSON.stringify(led, null, 2), 'utf8');
            }
        } catch (_) {}
        return { currentRunCostUsd: currentRunCostUsd, currentRunCalls: currentRunCalls };
    }

    function estimateVertexCallCostUsd(model, promptTokens, completionTokens) {
        var m = String(model || '').toLowerCase();
        var inRatePer1M = 1.25;
        var outRatePer1M = 10.0;
        if (m.indexOf('flash') !== -1) {
            inRatePer1M = 0.15;
            outRatePer1M = 0.60;
        } else if (m.indexOf('gemini-4') !== -1 || m.indexOf('gemini-3.1') !== -1) {
            inRatePer1M = 2.00;
            outRatePer1M = 12.00;
        }
        return ((Number(promptTokens) || 0) * inRatePer1M / 1000000) + ((Number(completionTokens) || 0) * outRatePer1M / 1000000);
    }

    // ⚡ ENGINE-AWARE CAPTION EXECUTION PLAN:
    // - When Fal.ai (`activeEng === 'fal'`) is selected in SUPER anyheroespro: executes in ONE SINGLE UNIFIED PASS (1/1, zero chunking!)
    //   so the brain reads and understands the entire dialogue & context from first word to last word without boundary confusion.
    // - When Google Vertex AI (`activeEng === 'vertex'`) is selected: scales up to 20 parallel multimodal audio-slice ops/min (>= 16 words/chunk).
    function computeParallelCaptionPlan(totalWords, audioDurationSec, engineOverride) {
        var w = Math.max(1, Number(totalWords) || 1);
        var inferredDurSec = (Number(audioDurationSec) > 0)
            ? Number(audioDurationSec)
            : Math.max(15, w / 2.4);
        var durationMinutes = Math.max(1, Math.ceil(Math.max(1, inferredDurSec - 0.5) / 60));
        var activeEng = engineOverride || ((typeof _getActiveAnyheroesproProcessingEngine === 'function') ? _getActiveAnyheroesproProcessingEngine() : 'vertex');
        if (activeEng === 'fal') {
            return {
                engine: 'fal',
                singlePassMode: true,
                totalWords: w,
                audioDurationSec: Math.round(inferredDurSec * 100) / 100,
                durationMinutes: durationMinutes,
                targetParallelOps: 1,
                wordsPerChunk: w,
                numCaptionRequests: 1
            };
        }
        var targetParallelOps = durationMinutes * 20;
        var minWordsPerChunk = 16;
        var maxSentenceSafeChunks = Math.max(1, Math.ceil(w / minWordsPerChunk));
        var numCaptionRequests = Math.max(1, Math.min(maxSentenceSafeChunks, targetParallelOps));
        var wordsPerChunk = Math.max(1, Math.ceil(w / numCaptionRequests));
        return {
            engine: activeEng,
            singlePassMode: false,
            totalWords: w,
            audioDurationSec: Math.round(inferredDurSec * 100) / 100,
            durationMinutes: durationMinutes,
            targetParallelOps: targetParallelOps,
            wordsPerChunk: wordsPerChunk,
            numCaptionRequests: numCaptionRequests
        };
    }

    function estimatePipelineCost(opts) {
        opts = opts || {};
        var audioSecEst = Number(opts.audioDurationSec) || 60;
        var capPlan = computeParallelCaptionPlan(opts.totalWords || 150, audioSecEst);
        var model = opts.model || _getSelectedAnyheroesproVertexModel();
        var audioMin = Math.max(0.1, audioSecEst / 60);
        var scribeCost = (opts.useScribeV2 !== false) ? (audioMin * 0.008) : 0;
        var montagePlanCost = estimateVertexCallCostUsd(model, 4500, 1800);
        var perCaptionChunkCost = estimateVertexCallCostUsd(model, 1400, 450);
        var captionsTotalCost = capPlan.numCaptionRequests * perCaptionChunkCost;
        var visionFramesCost = (Number(opts.visionFrames) || 0) * 0.002;
        var totalEstUsd = Math.round((scribeCost + montagePlanCost + captionsTotalCost + visionFramesCost) * 10000) / 10000;
        return {
            model: model,
            montagePlanRequests: 1,
            captionRequests: capPlan.numCaptionRequests,
            targetParallelOps: capPlan.targetParallelOps,
            wordsPerChunk: capPlan.wordsPerChunk,
            scribeCostUsd: Math.round(scribeCost * 10000) / 10000,
            montagePlanCostUsd: Math.round(montagePlanCost * 10000) / 10000,
            captionsCostUsd: Math.round(captionsTotalCost * 10000) / 10000,
            totalEstimatedUsd: totalEstUsd,
            capUsd: DEFAULT_RUN_CAP_USD,
            exceedsCap: totalEstUsd > DEFAULT_RUN_CAP_USD
        };
    }

    function checkSpendCapOrThrow() {
        var led = readLedger();
        var cumUsd = Number(led && led.totalCostUsd) || 0;
        if (cumUsd >= MAX_CUMULATIVE_PROMO_USD) {
            throw new Error('🛑 حماية الرصيد الترويجي والفيزا: وصل إجمالي استهلاك الإضافة إلى $' + cumUsd.toFixed(2) + ' (السقف الأعلى المسموح داخل الرصيد الترويجي المجاني هو $' + MAX_CUMULATIVE_PROMO_USD.toFixed(2) + ' لضمان عدم المساس أبدًا برصيد -$29.93 أو بطاقة الفيزا).');
        }
        if (!userApprovedOverCap && currentRunCostUsd > DEFAULT_RUN_CAP_USD) {
            throw new Error('🛑 تم إيقاف التشغيل لحماية الرصيد: تجاوزت تكلفة التشغيل الحالية السقف المسموح ($' + DEFAULT_RUN_CAP_USD.toFixed(2) + ' USD). التكلفة الحالية: $' + currentRunCostUsd.toFixed(4));
        }
    }

    function resetRun(approveOverCap) {
        currentRunCostUsd = 0;
        currentRunCalls = 0;
        userApprovedOverCap = Boolean(approveOverCap);
    }

    return {
        DEFAULT_RUN_CAP_USD: DEFAULT_RUN_CAP_USD,
        MAX_CUMULATIVE_PROMO_USD: MAX_CUMULATIVE_PROMO_USD,
        resetRun: resetRun,
        recordUsage: recordUsage,
        readLedger: readLedger,
        estimateVertexCallCostUsd: estimateVertexCallCostUsd,
        computeParallelCaptionPlan: computeParallelCaptionPlan,
        estimatePipelineCost: estimatePipelineCost,
        checkSpendCapOrThrow: checkSpendCapOrThrow,
        getRunStatus: function () {
            return { currentRunCostUsd: currentRunCostUsd, currentRunCalls: currentRunCalls, capUsd: DEFAULT_RUN_CAP_USD };
        }
    };
})();

// ═══════════════════════════════════════════════════════════════
// 🌐 UNIFIED MULTI-PROVIDER PROCESSING BRAIN (SYNCED WITH anyheroespro CHAT)
// Supports:
//   1. Google Cloud Vertex AI (your-gcp-project): Gemini 4 Argon / Carbon / 3.1 Pro / 2.5 Pro / 2.5 Flash
//   2. Fal.ai OpenRouter Cloud (100% anyheroespro Chat Models): GPT-6 Astra, GPT-6.1 Sol, Claude Opus 5.5,
//      Claude Sonnet 5.5, Claude Fable 5.1, Gemini via Fal, Grok 4.7, Kimi K3, DeepSeek R1, etc.
//   3. Claude Code CLI (Local Desktop Agent CLI): claude -p --output-format text
// ═══════════════════════════════════════════════════════════════
var ANYHEROESPRO_VERTEX_MODELS_CATALOG = [
    { id: 'gemini-4-argon', label: '🔥 Gemini 4 Argon (الأحدث والأسرع — موصى به ⭐)' },
    { id: 'gemini-4-neon', label: '🌈 Gemini 4 Neon (نيون 4 الجديد — متعدد الوسائط فائق الذكاء ⭐)' },
    { id: 'gemini-4-carbon', label: '🧪 Gemini 4 Carbon (كاربون 4 — فائق الاستجابة)' },
    { id: 'gemini-4-hydrogen', label: '💠 Gemini 4 Hydrogen (هيدروجين 4 — تحليل عميق)' },
    { id: 'gemini-3.1-pro-preview', label: '👑 Gemini 3.1 Pro Preview (استدلال عميق)' },
    { id: 'gemini-2.5-pro', label: '💎 Gemini 2.5 Pro (مستقر ومعتمد)' },
    { id: 'gemini-2.5-flash', label: '🚀 Gemini 2.5 Flash (فائق السرعة)' }
];

var ANYHEROESPRO_FAL_MODELS_CATALOG = [
    // OpenAI ChatGPT Astra & 2026 Flagships (100% Live-Verified HTTP 200 on Fal OpenRouter)
    { id: 'openai/gpt-6.3-astra', group: 'OpenAI ChatGPT (Fal.ai)', label: '🧠 OpenAI GPT-6.3 Astra (شات جي بي تي أسترا 6.3 الأحدث عالمياً ⭐)' },
    { id: 'openai/gpt-6.2-astra-pro', group: 'OpenAI ChatGPT (Fal.ai)', label: '👑 OpenAI GPT-6.2 Astra Pro (استدلال عميق فائق)' },
    { id: 'openai/gpt-6.2-astra', group: 'OpenAI ChatGPT (Fal.ai)', label: '⚡ OpenAI GPT-6.2 Astra (متوازن وسريع)' },
    { id: 'openai/gpt-6.2-sol-pro', group: 'OpenAI ChatGPT (Fal.ai)', label: '🌟 OpenAI GPT-6.2 Sol Pro (دقة تحليلية عالية)' },
    { id: 'openai/gpt-6.2-sol', group: 'OpenAI ChatGPT (Fal.ai)', label: '☀️ OpenAI GPT-6.2 Sol (سريع وفائق الكفاءة)' },
    { id: 'openai/gpt-6.1-terra-pro', group: 'OpenAI ChatGPT (Fal.ai)', label: '🌍 OpenAI GPT-6.1 Terra Pro (سياق مليون توكن)' },
    { id: 'openai/gpt-6.1-sol', group: 'OpenAI ChatGPT (Fal.ai)', label: '⚡ OpenAI GPT-6.1 Sol (متوازن وفائق الذكاء)' },
    { id: 'openai/gpt-6-astra-pro', group: 'OpenAI ChatGPT (Fal.ai)', label: '🧠 OpenAI GPT-6 Astra Pro' },
    { id: 'openai/gpt-6-astra', group: 'OpenAI ChatGPT (Fal.ai)', label: '🧠 OpenAI GPT-6 Astra (الجيل السادس الكلاسيكي)' },
    { id: 'openai/gpt-6-luna', group: 'OpenAI ChatGPT (Fal.ai)', label: '🌙 OpenAI GPT-6 Luna (سريع واقتصادي)' },
    { id: 'openai/gpt-5.4', group: 'OpenAI ChatGPT (Fal.ai)', label: '💬 OpenAI GPT-5.4' },
    { id: 'openai/gpt-4.1', group: 'OpenAI ChatGPT (Fal.ai)', label: '🟢 OpenAI GPT-4.1' },
    { id: 'openai/gpt-4.1-mini', group: 'OpenAI ChatGPT (Fal.ai)', label: '⚡ OpenAI GPT-4.1 Mini' },
    // Anthropic Claude 2026 Flagships (100% Live-Verified HTTP 200 on Fal OpenRouter)
    { id: 'anthropic/claude-fable-5.2', group: 'Anthropic Claude (Fal.ai)', label: '🎭 Claude Fable 5.2 (أحدث موديل كليود للسرد الدرامي والسيناريو ⭐)' },
    { id: 'anthropic/claude-opus-5.5', group: 'Anthropic Claude (Fal.ai)', label: '👑 Claude Opus 5.5 (الأقوى عالمياً في الإخراج والمنطق العميق ⭐)' },
    { id: 'anthropic/claude-sonnet-5.5', group: 'Anthropic Claude (Fal.ai)', label: '🟣 Claude Sonnet 5.5 (سريع واحترافي للمونتاج)' },
    { id: 'anthropic/claude-haiku-5.5', group: 'Anthropic Claude (Fal.ai)', label: '⚡ Claude Haiku 5.5 (فائق السرعة)' },
    { id: 'anthropic/claude-fable-5.1', group: 'Anthropic Claude (Fal.ai)', label: '🎭 Claude Fable 5.1 (سرد قصصي)' },
    // Google Gemini 4 Neon, Carbon, Hydrogen, Argon, Omni 1.2 & Nano Banana 3 (via Fal OpenRouter)
    { id: 'google/gemini-4-neon', group: 'Google Gemini (via Fal.ai)', label: '🌈 Gemini 4 Neon (نيون 4 الجديد — صوت وفيديو وصورة وسرد ⭐)' },
    { id: 'google/gemini-4-carbon', group: 'Google Gemini (via Fal.ai)', label: '🧪 Gemini 4 Carbon (كاربون 4 الجديد — استدلال وسرعة خاطفة ⭐)' },
    { id: 'google/gemini-4-hydrogen', group: 'Google Gemini (via Fal.ai)', label: '💠 Gemini 4 Hydrogen (هيدروجين 4 — عبر Fal OpenRouter)' },
    { id: 'google/gemini-4-argon', group: 'Google Gemini (via Fal.ai)', label: '💎 Gemini 4 Argon (أرجون 4 — عبر Fal OpenRouter)' },
    { id: 'google/gemini-omni-1.2-flash', group: 'Google Gemini (via Fal.ai)', label: '🌐 Gemini Omni 1.2 Flash (أمني 1.2 — متعدد الوسائط الموحد ⭐)' },
    { id: 'google/gemini-omni-1.1-flash', group: 'Google Gemini (via Fal.ai)', label: '🌐 Gemini Omni 1.1 Flash' },
    { id: 'google/gemini-nano-banana-3', group: 'Google Gemini (via Fal.ai)', label: '🍌 Gemini Nano Banana 3 (نانو بنانا 3 الذكي عبر OpenRouter)' },
    { id: 'google/gemini-3.8-flash', group: 'Google Gemini (via Fal.ai)', label: '🚀 Gemini 3.8 Flash (عبر Fal OpenRouter)' },
    { id: 'google/gemini-3.1-pro-preview', group: 'Google Gemini (via Fal.ai)', label: '⚡ Gemini 3.1 Pro Preview (عبر Fal OpenRouter)' },
    // xAI Grok, Kimi & DeepSeek (anyheroespro Chat)
    { id: 'x-ai/grok-4.7', group: 'Grok / Kimi / DeepSeek (Fal.ai)', label: '🦊 xAI Grok 4.7 (تحليل سريع وحاد)' },
    { id: 'moonshotai/kimi-k3', group: 'Grok / Kimi / DeepSeek (Fal.ai)', label: '🌙 Moonshot Kimi K3 (سياق طويل فائق)' },
    { id: 'deepseek/deepseek-r1-0528', group: 'Grok / Kimi / DeepSeek (Fal.ai)', label: '🐋 DeepSeek R1 0528 (استدلال عميق)' },
    { id: 'deepseek/deepseek-v3.2', group: 'Grok / Kimi / DeepSeek (Fal.ai)', label: '🐋 DeepSeek V3.2 (سريع واقتصادي)' }
];

var ANYHEROESPRO_FAL_MEDIA_MODELS_CATALOG = {
    nano_banana_3: {
        textToImage: 'google/nano-banana-3',
        edit: 'google/nano-banana-3/edit',
        layerDecomposition: 'google/nano-banana-3/layer-decomposition',
        svgLayering: 'google/nano-banana-3/svg-layering',
        segment: 'google/nano-banana-3/segment',
        upsample: 'google/nano-banana-3/upsample',
        densePerception: 'google/nano-banana-3/dense-perception',
        videoToImage: 'google/nano-banana-3/video-to-image',
        openRouterMultimodal: 'google/gemini-nano-banana-3',
        legacy21: 'google/nano-banana-2.1',
        legacy21Edit: 'google/nano-banana-2.1/edit'
    },
    veo_3_1: {
        textToVideo: 'fal-ai/veo3.1',
        fastTextToVideo: 'fal-ai/veo3.1/fast',
        liteTextToVideo: 'fal-ai/veo3.1/lite',
        imageToVideo: 'fal-ai/veo3.1/image-to-video',
        fastImageToVideo: 'fal-ai/veo3.1/fast/image-to-video',
        liteImageToVideo: 'fal-ai/veo3.1/lite/image-to-video',
        firstLastFrame: 'fal-ai/veo3.1/first-last-frame-to-video',
        fastFirstLastFrame: 'fal-ai/veo3.1/fast/first-last-frame-to-video',
        referenceToVideo: 'fal-ai/veo3.1/reference-to-video',
        extendVideo: 'fal-ai/veo3.1/extend-video'
    },
    gemini_omni_1_2: {
        textToVideo: 'google/gemini-omni-flash/v1.2/text-to-video',
        imageToVideo: 'google/gemini-omni-flash/v1.2/image-to-video',
        referenceToVideo: 'google/gemini-omni-flash/v1.2/reference-to-video',
        editVideo: 'google/gemini-omni-flash/v1.2/edit',
        extendVideo: 'google/gemini-omni-flash/v1.2/extend',
        upscaleVideo: 'google/gemini-omni-flash/v1.2/upscale',
        openRouterMultimodal: 'google/gemini-omni-1.2-flash'
    },
    kling_4_and_o3: {
        textToVideo: 'kling/v4/text-to-video',
        imageToVideo: 'kling/v4/image-to-video',
        referenceToVideo: 'kling/v4/reference-to-video',
        editVideo: 'kling/v4/video-to-video/edit',
        o3ProImageToVideo: 'fal-ai/kling-video/o3/pro/image-to-video',
        o3ProEditVideo: 'fal-ai/kling-video/o3/pro/video-to-video/edit'
    },
    seedance_2_5: {
        imageToVideo: 'bytedance/seedance-2.5/image-to-video',
        referenceToVideo: 'bytedance/seedance-2.5/reference-to-video',
        flashTextToVideo: 'bytedance/seedance-2.5/flash/text-to-video',
        flashImageToVideo: 'bytedance/seedance-2.5/flash/image-to-video'
    },
    elevenlabs_2026: {
        scribeV2Asr: 'fal-ai/elevenlabs/speech-to-text/scribe-v2',
        ttsV4: 'elevenlabs/tts/eleven-v4',
        ttsV4Turbo: 'elevenlabs/tts/eleven-v4-turbo',
        sfxV3: 'elevenlabs/sound-effects/v3',
        musicV25: 'elevenlabs/music/v2.5',
        cleanVoice: 'veed/clean-audio'
    }
};

if (typeof window !== 'undefined') {
    window.ANYHEROESPRO_VERTEX_MODELS_CATALOG = ANYHEROESPRO_VERTEX_MODELS_CATALOG;
    window.ANYHEROESPRO_FAL_MODELS_CATALOG = ANYHEROESPRO_FAL_MODELS_CATALOG;
    window.ANYHEROESPRO_FAL_MEDIA_MODELS_CATALOG = ANYHEROESPRO_FAL_MEDIA_MODELS_CATALOG;
}

var ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG = [
    { id: 'default', label: '💻 Claude Code (الموديل الافتراضي النشط في جهازك ⭐)' },
    { id: 'opus', label: '👑 Claude Code — Opus (أعلى قدرة إخراجية وسردية)' },
    { id: 'sonnet', label: '🟣 Claude Code — Sonnet (متوازن وسريع)' }
];

var FAL_RETIRED_MODEL_REMAP = {
    'google/gemini-2.5-pro': 'google/gemini-4-neon',
    'google/gemini-2.5-flash': 'google/gemini-3.8-flash',
    'openai/gpt-5.3-chat': 'openai/gpt-5.4',
    'openai/gpt-5.6-cyber': 'openai/gpt-6.2-sol',
    'anthropic/claude-mythos-5.2': 'anthropic/claude-fable-5.2',
    'anthropic/claude-mythos-5.1': 'anthropic/claude-opus-5.5',
    'anthropic/claude-mythos-5': 'anthropic/claude-opus-5.5',
    'qwen/qwen3.8-omni-flash': 'google/gemini-omni-1.2-flash',
    'deepseek/deepseek-r1': 'deepseek/deepseek-r1-0528',
    'x-ai/grok-4.6': 'x-ai/grok-4.7'
};

function _normalizeFalModelId(rawMdl) {
    var m = String(rawMdl || '').trim();
    if (!m || m === 'auto') return 'openai/gpt-6.3-astra';
    var normalized = m;
    if (m.indexOf('/') === -1) {
        if (/^gpt-6\.3-astra$/i.test(m) || /^gpt-astra(?:-latest)?$/i.test(m)) normalized = 'openai/gpt-6.3-astra';
        else if (/^gpt-6-astra$/i.test(m)) normalized = 'openai/gpt-6-astra';
        else if (/^gpt-6\.1-sol$/i.test(m)) normalized = 'openai/gpt-6.1-sol';
        else if (/^gpt-/i.test(m) || /^o[134](?:-|$)/i.test(m)) normalized = 'openai/' + m;
        else if (/^claude-latest$/i.test(m)) normalized = 'anthropic/claude-fable-5.2';
        else if (/^claude-/i.test(m)) normalized = 'anthropic/' + m;
        else if (/^nano-banana-3$/i.test(m) || /^gemini-nano-banana-3$/i.test(m)) normalized = 'google/gemini-nano-banana-3';
        else if (/^omni-1\.2(?:-flash)?$/i.test(m)) normalized = 'google/gemini-omni-1.2-flash';
        else if (/^(?:neon|gemini-4-neon)$/i.test(m)) normalized = 'google/gemini-4-neon';
        else if (/^(?:carbon|gemini-4-carbon)$/i.test(m)) normalized = 'google/gemini-4-carbon';
        else if (/^gemini-/i.test(m)) normalized = 'google/' + m;
        else if (/^grok-/i.test(m)) normalized = 'x-ai/' + m;
        else if (/^kimi-/i.test(m)) normalized = 'moonshotai/' + m;
        else if (/^deepseek-/i.test(m)) normalized = 'deepseek/' + m;
    }
    var lowerKey = normalized.toLowerCase();
    if (FAL_RETIRED_MODEL_REMAP[lowerKey]) {
        return FAL_RETIRED_MODEL_REMAP[lowerKey];
    }
    return normalized;
}

function _readFalKeyUnified() {
    try {
        if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.getFalKey === 'function') {
            var k0 = window.AnyheroesproKeystore.getFalKey();
            if (k0 && k0.trim()) return k0.trim();
        }
        if (typeof getFalKey === 'function') {
            var k1 = getFalKey();
            if (k1 && k1.trim()) return k1.trim();
        }
        if (typeof process !== 'undefined' && process.env && typeof process.env.FAL_KEY === 'string' && process.env.FAL_KEY.trim()) {
            return process.env.FAL_KEY.trim();
        }
        var nReq = (typeof window !== 'undefined' && window.require) ||
            (typeof cep_node !== 'undefined' && cep_node.require) ||
            (typeof require === 'function' ? require : null);
        if (!nReq) return '';
        var fs = nReq('fs');
        var path = nReq('path');
        var os = nReq('os');
        var crypto = nReq('crypto');
        var home = os.homedir();
        var hostUser = os.hostname() + '_' + os.userInfo().username;
        var cFile = path.join(home, '.anyheroespro', 'keys.enc');
        if (fs.existsSync(cFile)) {
            var stored = JSON.parse(fs.readFileSync(cFile, 'utf8'));
            var derived = crypto.createHash('sha256').update('Anyheroespro_v2_' + hostUser).digest();
            var decipher = crypto.createDecipheriv('aes-256-gcm', derived, Buffer.from(stored.iv, 'hex'));
            decipher.setAuthTag(Buffer.from(stored.tag, 'hex'));
            var dec = decipher.update(stored.data, 'hex', 'utf8') + decipher.final('utf8');
            var parsed = JSON.parse(dec);
            if (parsed && typeof parsed.fal === 'string' && parsed.fal.trim()) {
                return parsed.fal.trim();
            }
        }
    } catch (_) {}
    return '';
}

function _readGeminiApiKeyUnified(explicitCred) {
    try {
        if (typeof explicitCred === 'string' && explicitCred.trim() && explicitCred.indexOf('•') === -1 && !/^AQ\.[A-Za-z0-9_\-]{16,}$/.test(explicitCred.trim())) {
            return explicitCred.trim();
        }
        if (explicitCred && typeof explicitCred === 'object' && typeof explicitCred.geminiKey === 'string' && explicitCred.geminiKey.trim() && explicitCred.geminiKey.indexOf('•') === -1) {
            return explicitCred.geminiKey.trim();
        }
        if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.getGeminiKey === 'function') {
            var gk = window.AnyheroesproKeystore.getGeminiKey();
            if (gk && gk.trim()) return gk.trim();
        }
        if (typeof loadKeys === 'function') {
            var lk = loadKeys();
            if (lk && typeof lk.gemini === 'string' && lk.gemini.trim()) return lk.gemini.trim();
        }
        if (typeof process !== 'undefined' && process.env && typeof process.env.GEMINI_API_KEY === 'string' && process.env.GEMINI_API_KEY.trim()) {
            return process.env.GEMINI_API_KEY.trim();
        }
    } catch (_) {}
    return '';
}

function _readVertexApiKeyUnified(explicitCred) {
    try {
        if (typeof explicitCred === 'string' && /^AQ\.[A-Za-z0-9_\-]{16,}$/.test(explicitCred.trim())) {
            return explicitCred.trim();
        }
        if (explicitCred && typeof explicitCred === 'object' && typeof explicitCred.vertexApiKey === 'string' && explicitCred.vertexApiKey.trim()) {
            return explicitCred.vertexApiKey.trim();
        }
        if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.getVertexApiKey === 'function') {
            var vk = window.AnyheroesproKeystore.getVertexApiKey();
            if (vk && vk.trim()) return vk.trim();
        }
        if (typeof loadKeys === 'function') {
            var lk = loadKeys();
            if (lk && typeof lk.vertexApiKey === 'string' && lk.vertexApiKey.trim()) return lk.vertexApiKey.trim();
        }
        if (typeof process !== 'undefined' && process.env && typeof process.env.VERTEX_API_KEY === 'string' && process.env.VERTEX_API_KEY.trim()) {
            return process.env.VERTEX_API_KEY.trim();
        }
    } catch (_) {}
    return '';
}

function _readClaudeApiKeyUnified() {
    try {
        if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.getClaudeKey === 'function') {
            var ck = window.AnyheroesproKeystore.getClaudeKey();
            if (ck && ck.trim()) return ck.trim();
        }
        if (typeof loadKeys === 'function') {
            var lk = loadKeys();
            if (lk && typeof lk.claude === 'string' && lk.claude.trim()) return lk.claude.trim();
        }
        if (typeof process !== 'undefined' && process.env && typeof process.env.ANTHROPIC_API_KEY === 'string' && process.env.ANTHROPIC_API_KEY.trim()) {
            return process.env.ANTHROPIC_API_KEY.trim();
        }
    } catch (_) {}
    return '';
}

function _writeFalKeyUnified(newKey) {
    var clean = String(newKey || '').trim();
    if (!clean || clean.indexOf('•') !== -1) return false;
    try {
        if (typeof window !== 'undefined' && window.AnyheroesproKeystore && typeof window.AnyheroesproKeystore.saveFalKey === 'function') {
            window.AnyheroesproKeystore.saveFalKey(clean);
            return true;
        }
        if (typeof saveFalKey === 'function') {
            saveFalKey(clean);
            return true;
        }
        return false;
    } catch (e) {
        console.warn('[AnyheroesproRouter] Failed saving Fal key:', e.message);
        return false;
    }
}

var _anyheroesproEngineStateHydrated = false;

function _readSavedCvpEngineSettings() {
    try {
        var nReq = (typeof window !== 'undefined' && window.require) ||
            (typeof cep_node !== 'undefined' && cep_node.require) ||
            (typeof require === 'function' ? require : null);
        if (!nReq) return null;
        var fs = nReq('fs');
        var path = nReq('path');
        var os = nReq('os');
        var appData = (typeof process !== 'undefined' && process.env && process.env.APPDATA) || path.join(os.homedir(), 'AppData', 'Roaming');
        var sPath = '';
        if (fs.existsSync(sPath)) {
            return JSON.parse(fs.readFileSync(sPath, 'utf8'));
        }
    } catch (_) {}
    return null;
}

function _hydrateAnyheroesproEngineDomFromStorageOnce() {
    if (_anyheroesproEngineStateHydrated) return;
    if (typeof document === 'undefined') return;
    var provEl = document.getElementById('superAnyheroesproProviderSelect');
    if (!provEl) return;
    _anyheroesproEngineStateHydrated = true;
    try {
        var savedEng = '';
        var savedFal = '';
        var savedVert = '';
        var savedCc = '';
        if (typeof localStorage !== 'undefined') {
            savedEng = localStorage.getItem('anyheroespro_processing_engine') || localStorage.getItem('cvp_active_engine') || '';
            savedFal = localStorage.getItem('anyheroespro_selected_fal_model') || localStorage.getItem('cvp_fal_model') || '';
            savedVert = localStorage.getItem('anyheroespro_selected_vertex_model') || localStorage.getItem('geminiModel') || localStorage.getItem('cvp_vertex_model') || '';
            savedCc = localStorage.getItem('anyheroespro_selected_claude_code_model') || '';
        }
        var cvpCfg = (!savedEng || !savedFal || !savedVert) ? _readSavedCvpEngineSettings() : null;
        if (!savedEng && cvpCfg && (cvpCfg.activeEngine === 'fal' || cvpCfg.activeEngine === 'vertex')) {
            savedEng = cvpCfg.activeEngine;
        }
        if (!savedFal && cvpCfg && cvpCfg.falModel && cvpCfg.falModel !== 'auto') {
            savedFal = cvpCfg.falModel;
        }
        if (!savedVert && cvpCfg && cvpCfg.vertexModel) {
            savedVert = cvpCfg.vertexModel;
        }
        if (savedEng === 'fal' || savedEng === 'vertex' || savedEng === 'claude_code') {
            provEl.value = savedEng;
            var aiProvEl = document.getElementById('aiTabProviderSelect');
            if (aiProvEl) aiProvEl.value = savedEng;
        }
        if (savedFal) {
            var normF = _normalizeFalModelId(savedFal);
            var sbFEl = document.getElementById('superAnyheroesproFalModelSelect');
            if (sbFEl) sbFEl.value = normF;
            var aiFEl = document.getElementById('aiTabFalModelSelect');
            if (aiFEl) aiFEl.value = normF;
        }
        if (savedVert && savedVert.indexOf('gemini-') === 0) {
            var sbVEl = document.getElementById('superAnyheroesproModelSelect');
            if (sbVEl) sbVEl.value = savedVert;
            var gmEl = document.getElementById('geminiModel');
            if (gmEl) gmEl.value = savedVert;
        }
        if (savedCc) {
            var sbCcEl = document.getElementById('superAnyheroesproClaudeCodeModelSelect');
            if (sbCcEl) sbCcEl.value = savedCc;
        }
    } catch (_) {}
}

var _cachedClaudeCodeCliPresent = null;
function _hasLocalClaudeCodeCli() {
    if (_cachedClaudeCodeCliPresent !== null) return _cachedClaudeCodeCliPresent;
    try {
        var nReq = (typeof window !== 'undefined' && window.require) ||
            (typeof cep_node !== 'undefined' && cep_node.require) ||
            (typeof require === 'function' ? require : null);
        if (!nReq) {
            _cachedClaudeCodeCliPresent = false;
            return false;
        }
        var fsMod = nReq('fs');
        var pathMod = nReq('path');
        var osMod = nReq('os');
        var isWin = (typeof process !== 'undefined' && process.platform === 'win32');
        var home = osMod.homedir();
        var appData = (typeof process !== 'undefined' && process.env && process.env.APPDATA) || pathMod.join(home, 'AppData', 'Roaming');
        var localAppData = (typeof process !== 'undefined' && process.env && process.env.LOCALAPPDATA) || pathMod.join(home, 'AppData', 'Local');
        var candidateBins = isWin ? [
            pathMod.join(appData, 'npm', 'claude.cmd'),
            pathMod.join(home, '.local', 'bin', 'claude.exe'),
            pathMod.join(localAppData, 'Programs', 'claude-code', 'claude.exe')
        ] : [
            pathMod.join(home, '.local', 'bin', 'claude'),
            '/opt/homebrew/bin/claude',
            '/usr/local/bin/claude'
        ];
        for (var i = 0; i < candidateBins.length; i++) {
            if (candidateBins[i] && fsMod.existsSync(candidateBins[i])) {
                _cachedClaudeCodeCliPresent = true;
                return true;
            }
        }
    } catch (_) {}
    _cachedClaudeCodeCliPresent = false;
    return false;
}

function _getActiveAnyheroesproProcessingEngine() {
    var hasUsableCreds = function (eng, allowLocalCli) {
        if (eng === 'fal') {
            var fk = _readFalKeyUnified();
            return Boolean(fk && fk.indexOf(':') !== -1);
        }
        if (eng === 'vertex') {
            if (_readGeminiApiKeyUnified('') || _readVertexApiKeyUnified('')) return true;
            var vp = (typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '';
            return Boolean(vp && _fsGm && _fsGm.existsSync(vp));
        }
        if (eng === 'claude_code') return Boolean(_readClaudeApiKeyUnified() || (allowLocalCli && _hasLocalClaudeCodeCli()));
        return false;
    };
    try {
        if (typeof window !== 'undefined' && window._anyheroesproForcedProcessingEngine) {
            return window._anyheroesproForcedProcessingEngine;
        }
        _hydrateAnyheroesproEngineDomFromStorageOnce();
        var savedEng = '';
        if (typeof localStorage !== 'undefined') {
            savedEng = localStorage.getItem('anyheroespro_processing_engine') || localStorage.getItem('cvp_active_engine') || '';
        }
        if (savedEng === 'fal' || savedEng === 'vertex' || savedEng === 'claude_code') {
            if (hasUsableCreds(savedEng, true)) return savedEng;
            if (savedEng === 'claude_code' && !hasUsableCreds('fal', false) && !hasUsableCreds('vertex', false)) return 'claude_code';
        }
        if (typeof document !== 'undefined') {
            var provEl = document.getElementById('superAnyheroesproProviderSelect');
            if (provEl && (provEl.value === 'fal' || provEl.value === 'vertex' || provEl.value === 'claude_code')) {
                if (hasUsableCreds(provEl.value, true)) return provEl.value;
            }
        }
        if (hasUsableCreds('vertex', false)) return 'vertex';
        if (hasUsableCreds('fal', false)) return 'fal';
        if (hasUsableCreds('claude_code', false)) return 'claude_code';
        if (savedEng === 'fal' || savedEng === 'vertex' || savedEng === 'claude_code') return savedEng;
    } catch (_) {}
    return 'vertex';
}

function _getSelectedAnyheroesproVertexModel() {
    try {
        _hydrateAnyheroesproEngineDomFromStorageOnce();
        if (typeof document !== 'undefined') {
            var sbEl = document.getElementById('superAnyheroesproModelSelect');
            if (sbEl && sbEl.value) return sbEl.value;
            var gmEl = document.getElementById('geminiModel');
            if (gmEl && gmEl.value) return gmEl.value;
        }
        if (typeof localStorage !== 'undefined') {
            var saved = localStorage.getItem('geminiModel') || localStorage.getItem('cvp_vertex_model');
            if (saved && saved.indexOf('gemini-') === 0) return saved;
        }
    } catch (_) {}
    return 'gemini-4-argon';
}

function _getSelectedAnyheroesproFalModel() {
    try {
        if (typeof window !== 'undefined' && window._anyheroesproForcedFalModel) {
            return _normalizeFalModelId(window._anyheroesproForcedFalModel);
        }
        _hydrateAnyheroesproEngineDomFromStorageOnce();
        if (typeof document !== 'undefined') {
            var falEl = document.getElementById('superAnyheroesproFalModelSelect');
            if (falEl && falEl.value) return _normalizeFalModelId(falEl.value);
        }
        if (typeof localStorage !== 'undefined') {
            var savedFal = localStorage.getItem('anyheroespro_selected_fal_model') || localStorage.getItem('cvp_fal_model');
            if (savedFal) return _normalizeFalModelId(savedFal);
        }
    } catch (_) {}
    return 'openai/gpt-6.3-astra';
}

function _getSelectedAnyheroesproClaudeCodeModel() {
    try {
        if (typeof document !== 'undefined') {
            var ccEl = document.getElementById('superAnyheroesproClaudeCodeModelSelect');
            if (ccEl && ccEl.value) return ccEl.value;
        }
        if (typeof localStorage !== 'undefined') {
            var savedCc = localStorage.getItem('anyheroespro_selected_claude_code_model');
            if (savedCc) return savedCc;
        }
    } catch (_) {}
    return 'default';
}

function _getActiveAnyheroesproModelDisplayLabel() {
    var eng = _getActiveAnyheroesproProcessingEngine();
    if (eng === 'fal') {
        var fm = _getSelectedAnyheroesproFalModel();
        var shortFal = fm.split('/').pop() || fm;
        var labelMap = {
            'openai/gpt-6.3-astra': 'GPT-6.3 Astra',
            'openai/gpt-6.2-astra-pro': 'GPT-6.2 Astra Pro',
            'openai/gpt-6.2-astra': 'GPT-6.2 Astra',
            'openai/gpt-6.2-sol-pro': 'GPT-6.2 Sol Pro',
            'openai/gpt-6.2-sol': 'GPT-6.2 Sol',
            'openai/gpt-6.1-terra-pro': 'GPT-6.1 Terra Pro',
            'openai/gpt-6.1-sol': 'GPT-6.1 Sol',
            'openai/gpt-6-astra-pro': 'GPT-6 Astra Pro',
            'openai/gpt-6-astra': 'GPT-6 Astra',
            'anthropic/claude-fable-5.2': 'Claude Fable 5.2',
            'anthropic/claude-opus-5.5': 'Claude Opus 5.5',
            'anthropic/claude-sonnet-5.5': 'Claude Sonnet 5.5',
            'anthropic/claude-haiku-5.5': 'Claude Haiku 5.5',
            'anthropic/claude-fable-5.1': 'Claude Fable 5.1',
            'google/gemini-4-neon': 'Gemini 4 Neon',
            'google/gemini-4-carbon': 'Gemini 4 Carbon',
            'google/gemini-4-hydrogen': 'Gemini 4 Hydrogen',
            'google/gemini-4-argon': 'Gemini 4 Argon',
            'google/gemini-omni-1.2-flash': 'Gemini Omni 1.2 Flash',
            'google/gemini-nano-banana-3': 'Gemini Nano Banana 3'
        };
        if (labelMap[fm]) shortFal = labelMap[fm];
        return shortFal + ' (Fal.ai)';
    }
    if (eng === 'claude_code') {
        var cm = _getSelectedAnyheroesproClaudeCodeModel();
        return 'Claude Code' + (cm && cm !== 'default' ? (' (' + cm + ')') : '');
    }
    return _getSelectedAnyheroesproVertexModel();
}

function _refreshSuperAnyheroesproEngineUiState() {
    if (typeof document === 'undefined') return;
    try {
        var eng = _getActiveAnyheroesproProcessingEngine();
        var vModel = _getSelectedAnyheroesproVertexModel();
        var fModel = _getSelectedAnyheroesproFalModel();
        var ccModel = _getSelectedAnyheroesproClaudeCodeModel();
        var rawFalKeyUi = _readFalKeyUnified();
        var hasFalKey = Boolean(rawFalKeyUi && rawFalKeyUi.indexOf(':') !== -1);

        var provSel = document.getElementById('superAnyheroesproProviderSelect');
        if (provSel && provSel.value !== eng) provSel.value = eng;

        var aiProvSel = document.getElementById('aiTabProviderSelect');
        if (aiProvSel && aiProvSel.value !== eng) aiProvSel.value = eng;

        var btnVert = document.getElementById('sbProviderBtnVertex');
        var btnFal = document.getElementById('sbProviderBtnFal');
        var btnCc = document.getElementById('sbProviderBtnClaudeCode');
        if (btnVert) {
            btnVert.style.border = eng === 'vertex' ? '2px solid #10b981' : '1px solid rgba(255,255,255,0.14)';
            btnVert.style.background = eng === 'vertex' ? 'rgba(16,185,129,0.22)' : 'rgba(15,23,42,0.55)';
            btnVert.style.color = eng === 'vertex' ? '#6ee7b7' : '#94a3b8';
            btnVert.style.boxShadow = eng === 'vertex' ? '0 0 12px rgba(16,185,129,0.28)' : 'none';
        }
        if (btnFal) {
            btnFal.style.border = eng === 'fal' ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.14)';
            btnFal.style.background = eng === 'fal' ? 'rgba(245,158,11,0.22)' : 'rgba(15,23,42,0.55)';
            btnFal.style.color = eng === 'fal' ? '#fde68a' : '#94a3b8';
            btnFal.style.boxShadow = eng === 'fal' ? '0 0 12px rgba(245,158,11,0.28)' : 'none';
        }
        if (btnCc) {
            btnCc.style.border = eng === 'claude_code' ? '2px solid #a855f7' : '1px solid rgba(255,255,255,0.14)';
            btnCc.style.background = eng === 'claude_code' ? 'rgba(168,85,247,0.22)' : 'rgba(15,23,42,0.55)';
            btnCc.style.color = eng === 'claude_code' ? '#e9d5ff' : '#94a3b8';
            btnCc.style.boxShadow = eng === 'claude_code' ? '0 0 12px rgba(168,85,247,0.28)' : 'none';
        }

        var vWrap = document.getElementById('sbVertexModelWrap');
        var fWrap = document.getElementById('sbFalModelWrap');
        var ccWrap = document.getElementById('sbClaudeCodeModelWrap');
        if (vWrap) vWrap.style.display = (eng === 'vertex') ? 'block' : 'none';
        if (fWrap) fWrap.style.display = (eng === 'fal') ? 'block' : 'none';
        if (ccWrap) ccWrap.style.display = (eng === 'claude_code') ? 'block' : 'none';

        var sbVEl = document.getElementById('superAnyheroesproModelSelect');
        if (sbVEl && sbVEl.value !== vModel) sbVEl.value = vModel;
        var gmEl = document.getElementById('geminiModel');
        if (gmEl && gmEl.value !== vModel) gmEl.value = vModel;

        var sbFEl = document.getElementById('superAnyheroesproFalModelSelect');
        if (sbFEl && sbFEl.value !== fModel) sbFEl.value = fModel;
        var aiFEl = document.getElementById('aiTabFalModelSelect');
        if (aiFEl && aiFEl.value !== fModel) aiFEl.value = fModel;
        var aiFalWrap = document.getElementById('aiTabFalModelGroup');
        var aiVertWrap = document.getElementById('aiTabVertexModelGroup');
        if (aiFalWrap) aiFalWrap.style.display = (eng === 'fal') ? 'block' : 'none';
        if (aiVertWrap) aiVertWrap.style.display = (eng === 'vertex') ? 'block' : 'none';

        var sbCcEl = document.getElementById('superAnyheroesproClaudeCodeModelSelect');
        if (sbCcEl && sbCcEl.value !== ccModel) sbCcEl.value = ccModel;

        var falKeyBadge = document.getElementById('sbFalKeyStatusBadge');
        if (falKeyBadge) {
            falKeyBadge.textContent = hasFalKey ? '🔐 مفتاح Fal.ai متصل (Keystore)' : (rawFalKeyUi ? '⚠️ مفتاح Fal.ai ناقص (:secret)' : '⚠️ أدخل مفتاح Fal.ai');
            falKeyBadge.style.color = hasFalKey ? '#34d399' : '#fca5a5';
            falKeyBadge.style.borderColor = hasFalKey ? '#10b981' : '#ef4444';
        }

        var badge = document.getElementById('superAnyheroesproActiveModelBadge');
        if (badge) {
            if (eng === 'fal') {
                badge.textContent = '🚀 Fal.ai · ' + _getActiveAnyheroesproModelDisplayLabel().replace(' (Fal.ai)', '');
                badge.style.background = '#d97706';
                badge.style.boxShadow = '0 0 10px #f59e0b';
            } else if (eng === 'claude_code') {
                badge.textContent = '💻 ' + _getActiveAnyheroesproModelDisplayLabel();
                badge.style.background = '#7c3aed';
                badge.style.boxShadow = '0 0 10px #a855f7';
            } else {
                badge.textContent = '✨ Vertex · ' + vModel;
                badge.style.background = '#059669';
                badge.style.boxShadow = '0 0 10px #10b981';
            }
        }

        // Update Stage 4 title dynamically in 3D HUD so user sees active brain name!
        var st4Title = document.querySelector('#sbStage4 .sb-stage-title');
        if (st4Title) {
            if (eng === 'fal') {
                st4Title.textContent = '4. عقل ' + _getActiveAnyheroesproModelDisplayLabel().replace(' (Fal.ai)', '') + ' بالتوازي';
            } else if (eng === 'claude_code') {
                st4Title.textContent = '4. عقل Claude Code الذكي';
            } else {
                st4Title.textContent = '4. عقل Gemini بالتوازي';
            }
        }
    } catch (_) {}
}

function _syncAnyheroesproProcessingEngineConfig(engine, vertexModel, falModel, falKeyOptional, fromChat) {
    try {
        var cleanEng = (engine === 'fal' || engine === 'claude_code') ? engine : 'vertex';
        if (falKeyOptional && typeof falKeyOptional === 'string' && falKeyOptional.trim()) {
            _writeFalKeyUnified(falKeyOptional.trim());
        }
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('anyheroespro_processing_engine', cleanEng);
            if (cleanEng === 'fal' || cleanEng === 'vertex') {
                localStorage.setItem('cvp_active_engine', cleanEng);
            }
            if (vertexModel) {
                localStorage.setItem('geminiModel', vertexModel);
                localStorage.setItem('cvp_vertex_model', vertexModel);
                localStorage.setItem('anyheroespro_selected_vertex_model', vertexModel);
            }
            if (falModel) {
                var normF = _normalizeFalModelId(falModel);
                localStorage.setItem('anyheroespro_selected_fal_model', normF);
                localStorage.setItem('cvp_fal_model', normF);
            }
        }
        if (typeof document !== 'undefined') {
            var provSel = document.getElementById('superAnyheroesproProviderSelect');
            if (provSel) provSel.value = cleanEng;
            if (vertexModel) {
                var sbV = document.getElementById('superAnyheroesproModelSelect');
                if (sbV) sbV.value = vertexModel;
                var gmV = document.getElementById('geminiModel');
                if (gmV) gmV.value = vertexModel;
            }
            if (falModel) {
                var sbF = document.getElementById('superAnyheroesproFalModelSelect');
                if (sbF) sbF.value = _normalizeFalModelId(falModel);
            }
        }
        _refreshSuperAnyheroesproEngineUiState();

        // Sync live into anyheroespro Chat iframe & LegacyChatStudio/settings.json unless originated from anyheroespro Chat
        if (!fromChat && !(typeof process !== 'undefined' && process.env && process.env.ANYHEROESPRO_TEST_NO_DISK_WRITE)) {
            try {
                var nReq = (typeof window !== 'undefined' && window.require) ||
                    (typeof cep_node !== 'undefined' && cep_node.require) ||
                    (typeof require === 'function' ? require : null);
                if (nReq && (cleanEng === 'fal' || cleanEng === 'vertex')) {
                    var fs = nReq('fs');
                    var path = nReq('path');
                    var os = nReq('os');
                    var appData = (typeof process !== 'undefined' && process.env && process.env.APPDATA) || path.join(os.homedir(), 'AppData', 'Roaming');
                    var sPath = '';
                    if (fs.existsSync(sPath)) {
                        var cur = JSON.parse(fs.readFileSync(sPath, 'utf8'));
                        cur.activeEngine = cleanEng;
                        if (vertexModel) cur.vertexModel = vertexModel;
                        if (falModel) cur.falModel = _normalizeFalModelId(falModel);
                        fs.writeFileSync(sPath, JSON.stringify(cur, null, 2), 'utf8');
                    }
                }
            } catch (_) {}

            if (typeof document !== 'undefined') {
                var chatIframe = document.getElementById('iframeAnyheroesproChat') || document.getElementById('anyheroesproChatIframe');
                if (chatIframe && chatIframe.contentWindow) {
                    try {
                        if ((cleanEng === 'fal' || cleanEng === 'vertex') && typeof chatIframe.contentWindow.__anyheroesproSyncEngineFromParent === 'function') {
                            chatIframe.contentWindow.__anyheroesproSyncEngineFromParent(cleanEng, vertexModel, falModel ? _normalizeFalModelId(falModel) : null);
                        } else {
                            if (vertexModel && typeof chatIframe.contentWindow.__anyheroesproSetVertexModel === 'function') {
                                chatIframe.contentWindow.__anyheroesproSetVertexModel(vertexModel, true);
                            }
                            if (falModel && typeof chatIframe.contentWindow.__anyheroesproSetFalModel === 'function') {
                                chatIframe.contentWindow.__anyheroesproSetFalModel(_normalizeFalModelId(falModel));
                            }
                            if ((cleanEng === 'fal' || cleanEng === 'vertex') && chatIframe.contentWindow.localStorage) {
                                chatIframe.contentWindow.localStorage.setItem('cvp_active_engine', cleanEng);
                            }
                            if (typeof chatIframe.contentWindow.__anyheroesproRefreshContextBar === 'function') {
                                chatIframe.contentWindow.__anyheroesproRefreshContextBar();
                            }
                        }
                    } catch (_) {}
                }
            }
        }
    } catch (_) {}
}

function _syncAnyheroesproVertexModel(newModel) {
    if (!newModel || typeof newModel !== 'string') return;
    _syncAnyheroesproProcessingEngineConfig('vertex', newModel, null, null, false);
}

function _syncAnyheroesproFalModel(newFalModel) {
    if (!newFalModel || typeof newFalModel !== 'string') return;
    _syncAnyheroesproProcessingEngineConfig('fal', null, newFalModel, null, false);
}

function _syncAnyheroesproClaudeCodeModel(newCcModel) {
    if (!newCcModel || typeof newCcModel !== 'string') return;
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem('anyheroespro_selected_claude_code_model', newCcModel);
        }
    } catch (_) {}
    _syncAnyheroesproProcessingEngineConfig('claude_code', null, null, null, false);
}

if (typeof window !== 'undefined') {
    window.AnyheroesproCostGuard = AnyheroesproCostGuard;
    window.computeParallelCaptionPlan = AnyheroesproCostGuard.computeParallelCaptionPlan;
    window.ANYHEROESPRO_VERTEX_MODELS_CATALOG = ANYHEROESPRO_VERTEX_MODELS_CATALOG;
    window.ANYHEROESPRO_FAL_MODELS_CATALOG = ANYHEROESPRO_FAL_MODELS_CATALOG;
    window.ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG = ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG;
    window._getActiveAnyheroesproProcessingEngine = _getActiveAnyheroesproProcessingEngine;
    window._getSelectedAnyheroesproVertexModel = _getSelectedAnyheroesproVertexModel;
    window._getSelectedAnyheroesproFalModel = _getSelectedAnyheroesproFalModel;
    window._getSelectedAnyheroesproClaudeCodeModel = _getSelectedAnyheroesproClaudeCodeModel;
    window._getActiveAnyheroesproModelDisplayLabel = _getActiveAnyheroesproModelDisplayLabel;
    window._readFalKeyUnified = _readFalKeyUnified;
    window._readGeminiApiKeyUnified = _readGeminiApiKeyUnified;
    window._readVertexApiKeyUnified = _readVertexApiKeyUnified;
    window._readClaudeApiKeyUnified = _readClaudeApiKeyUnified;
    window._writeFalKeyUnified = _writeFalKeyUnified;
    window._refreshSuperAnyheroesproEngineUiState = _refreshSuperAnyheroesproEngineUiState;
    window._syncAnyheroesproProcessingEngineConfig = _syncAnyheroesproProcessingEngineConfig;
    window._syncAnyheroesproVertexModel = _syncAnyheroesproVertexModel;
    window._syncAnyheroesproFalModel = _syncAnyheroesproFalModel;
    window._syncAnyheroesproClaudeCodeModel = _syncAnyheroesproClaudeCodeModel;
}

// Massively Parallel Concurrency (Dynamically scaled at 20x per minute: 20, 40, 60, 80+)
var PARALLEL_CONCURRENCY = 60;

/**
 * Infer true audio/video duration in seconds from word timestamps and/or WAV header on disk.
 */
function _inferAudioDurationSeconds(items, audioPath, explicitDurationSec) {
    if (Number(explicitDurationSec) > 0) return Number(explicitDurationSec);
    var maxEnd = 0;
    if (Array.isArray(items)) {
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it) continue;
            var e = Number(it.end !== undefined ? it.end : it.source_end);
            if (!isNaN(e) && e > maxEnd) maxEnd = e;
        }
    }
    if (audioPath && _fsGm) {
        try {
            if (_fsGm.existsSync(audioPath)) {
                var st = _fsGm.statSync(audioPath);
                if (st && st.size > 44) {
                    var fd = _fsGm.openSync(audioPath, 'r');
                    var hdr = Buffer.alloc(44);
                    _fsGm.readSync(fd, hdr, 0, 44, 0);
                    _fsGm.closeSync(fd);
                    if (hdr.toString('ascii', 0, 4) === 'RIFF' && hdr.toString('ascii', 8, 12) === 'WAVE') {
                        var byteRate = hdr.readUInt32LE(28);
                        if (byteRate > 0) {
                            var wavDur = (st.size - 44) / byteRate;
                            if (wavDur > maxEnd && wavDur < 72000) maxEnd = wavDur;
                        }
                    }
                }
            }
        } catch (_) {}
    }
    return maxEnd > 0 ? maxEnd : 60;
}

/**
 * Partition words into `targetParallelOps` balanced chunks WITHOUT splitting compound entities,
 * Arabic prefixes ("الـ"), prepositions, titles+names, or greetings across chunk boundaries.
 */
function _partitionWordsEntitySafeParallel(wordsList, targetParallelOps) {
    if (!Array.isArray(wordsList) || wordsList.length === 0) return [];
    var total = wordsList.length;
    var numBuckets = Math.max(1, Math.min(total, Number(targetParallelOps) || 20));
    if (numBuckets === 1) {
        return [{ words: wordsList.slice(), index: 0, offset: 0 }];
    }

    var DONT_SPLIT_AFTER = /^(ال|الـ|بال|بالـ|وال|والـ|لل|للـ|كال|كالـ|فال|فالـ|ل|لـ|ب|بـ|ك|كـ|من|في|على|علي|إلى|الي|عن|مع|يا|ما|لا|ولا|و|ف|زي|إن|ان|أن|لأن|لإن|وإن|الحمد|سبحان|أستغفر|استغفر|بسم|السلام|وعليكم|صباح|مساء|أهلاً|اهلا|دكتور|دكتورة|دكتوره|أستاذ|استاذ|أستاذة|مهندس|مهندسة|بروفيسور|استشاري|استشارية|مستشفى|مستشفي|ومستشفى|شركة|شركه|كشركة|كشركه|لشركة|لشركه|بشركة|بشركه|مجموعة|مجموعه|ومجموعة|ومجموعه|حملة|الأهلي|الاهلي|للخدمات|لخدمات|مركز|عيادة|عياده|عيادات|مجمع|مؤسسة|الأطراف|الاطراف|القدم|مشط|مفصل|قطع|حب|الذكاء|البطاقة|أنا|انا|وأنا|وانا|هو|وهو|هي|وهي|إحنا|احنا|واحنا|انت|وانت|انتي|وانتي|Al|Senior|High|Best|Back|Blood|Basilar|Carotid|CAT-CAM|Human|Long|After|Laser|Skin|Full|Touch|Flat|Club|Air|Ivan|Thanks|First|Vaccine|\d+|[0-9٠-٩]+)$/i;
    var DONT_SPLIT_BEFORE = /^(الله|لله|للّه|عليكم|السلام|ورحمة|وبركاته|الرحمن|الرحيم|الخير|وسهلاً|المية|الميه|المئة|المقطم|التخصصي|الطبية|الطبيه|طبية|طبيه|كليوباترا|إنفلونزا|الإنفلونزا|الصناعية|الصناعيه|السكري|الكاحل|الركبة|صليبي|الاصطناعي|الرقمية|Ahly|Medical|Company|AMC|Network|Clinic|Heels|Solution|Support|Flow|Artery|Technology|Error|Term|Quality|Service|Removal|Booster|Type|Body|Up|Foot|Walker|Campaign|Priority|Influenza|Vaccine)$/i;

    function isUnsafeSplitBoundary(idx) {
        if (idx <= 0 || idx >= total) return false;
        var prevTxt = String((wordsList[idx - 1] && (wordsList[idx - 1].text || wordsList[idx - 1].word)) || '').trim();
        var nextTxt = String((wordsList[idx] && (wordsList[idx].text || wordsList[idx].word)) || '').trim();
        if (!prevTxt || !nextTxt) return false;
        if (DONT_SPLIT_AFTER.test(prevTxt) || prevTxt.endsWith('ـ')) return true;
        if (DONT_SPLIT_BEFORE.test(nextTxt)) return true;
        return false;
    }

    var chunks = [];
    var cursor = 0;
    for (var b = 0; b < numBuckets && cursor < total; b++) {
        var remainingBuckets = numBuckets - b;
        var remainingWords = total - cursor;
        if (remainingBuckets <= 1) {
            chunks.push({ words: wordsList.slice(cursor, total), index: chunks.length, offset: cursor });
            cursor = total;
            break;
        }
        var idealStep = Math.max(1, Math.round(remainingWords / remainingBuckets));
        var maxCutAllowed = Math.max(cursor + 1, total - (remainingBuckets - 1));
        var baseCut = Math.min(maxCutAllowed, cursor + idealStep);

        // Prefer natural acoustic pause (>= 0.22s) near baseCut that does NOT split any entity/prefix!
        var bestPauseCut = -1;
        var bestPauseGap = 0.22;
        for (var pDelta = -3; pDelta <= 4; pDelta++) {
            var candIdx = baseCut + pDelta;
            if (candIdx <= cursor + 3 || candIdx > maxCutAllowed) continue;
            if (isUnsafeSplitBoundary(candIdx)) continue;
            var prevEnd = Number(wordsList[candIdx - 1] && wordsList[candIdx - 1].end) || 0;
            var nextStart = Number(wordsList[candIdx] && wordsList[candIdx].start) || 0;
            var gap = nextStart - prevEnd;
            if (gap >= bestPauseGap) {
                bestPauseGap = gap;
                bestPauseCut = candIdx;
            }
        }

        var cutAt = (bestPauseCut !== -1) ? bestPauseCut : baseCut;
        if (bestPauseCut === -1) {
            var shift = 0;
            while (cutAt + shift < maxCutAllowed && shift < 5 && isUnsafeSplitBoundary(cutAt + shift)) {
                shift++;
            }
            if (isUnsafeSplitBoundary(cutAt + shift) && cutAt > cursor + 1) {
                var backShift = 1;
                while (cutAt - backShift > cursor && backShift <= 4 && isUnsafeSplitBoundary(cutAt - backShift)) {
                    backShift++;
                }
                if (cutAt - backShift > cursor && !isUnsafeSplitBoundary(cutAt - backShift)) {
                    cutAt = cutAt - backShift;
                } else {
                    cutAt = Math.min(maxCutAllowed, cutAt + shift);
                }
            } else {
                cutAt = Math.min(maxCutAllowed, cutAt + shift);
            }
        }
        chunks.push({
            words: wordsList.slice(cursor, cutAt),
            index: chunks.length,
            offset: cursor
        });
        cursor = cutAt;
    }
    if (cursor < total) {
        if (chunks.length > 0) {
            chunks[chunks.length - 1].words = chunks[chunks.length - 1].words.concat(wordsList.slice(cursor));
        } else {
            chunks.push({ words: wordsList.slice(cursor), index: 0, offset: cursor });
        }
    }
    return chunks;
}

// Vertex AI Service Account OAuth2 Token Cache
var _vertexTokenCache = {
    token: null,
    expiresAt: 0,
    projectId: null,
    clockOffset: null
};

/**
 * Fetch Google server time to eliminate any local clock skew/drift.
 * Ensures JWT iat/exp claims are ALWAYS 100% valid.
 */
function _getGoogleServerTime() {
    return new Promise(function(resolve) {
        if (!_httpsGm) return resolve(Math.floor(Date.now() / 1000) - 510);
        
        var req = _httpsGm.request({
            hostname: 'oauth2.googleapis.com',
            path: '/token',
            method: 'HEAD',
            family: 4,
            timeout: 3000,
            rejectUnauthorized: true
        }, function(res) {
            var serverDate = res.headers['date'];
            if (serverDate) {
                var sTime = Math.floor(new Date(serverDate).getTime() / 1000);
                var lTime = Math.floor(Date.now() / 1000);
                _vertexTokenCache.clockOffset = sTime - lTime;
                resolve(sTime);
            } else {
                var offset = (_vertexTokenCache.clockOffset !== null) ? _vertexTokenCache.clockOffset : -510;
                resolve(Math.floor(Date.now() / 1000) + offset);
            }
        });

        req.on('error', function() {
            var offset = (_vertexTokenCache.clockOffset !== null) ? _vertexTokenCache.clockOffset : -510;
            resolve(Math.floor(Date.now() / 1000) + offset);
        });

        req.on('timeout', function() {
            try { req.destroy(); } catch(e) {}
            var offset = (_vertexTokenCache.clockOffset !== null) ? _vertexTokenCache.clockOffset : -510;
            resolve(Math.floor(Date.now() / 1000) + offset);
        });

        req.end();
    });
}

/**
 * Generate a JWT and exchange it for a Google OAuth2 access token
 * using a service account JSON key file (for Vertex AI).
 */
async function _getVertexAccessToken(keyFilePath) {
    if (!_fsGm) throw new Error('File system module not available');
    
    // Auto-resolve key file path if not found directly
    var resolvedKeyPath = keyFilePath;
    if (!keyFilePath || !_fsGm.existsSync(keyFilePath)) {
        var candidatePaths = [
            ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : ''),
        ];
        for (var kp = 0; kp < candidatePaths.length; kp++) {
            if (candidatePaths[kp] && _fsGm.existsSync(candidatePaths[kp])) {
                resolvedKeyPath = candidatePaths[kp];
                break;
            }
        }
    }

    if (!resolvedKeyPath || !_fsGm.existsSync(resolvedKeyPath)) {
        throw new Error('ملف مفتاح Vertex AI غير موجود: ' + (keyFilePath || 'غير محدد'));
    }

    var serverNow = await _getGoogleServerTime();
    if (_vertexTokenCache.token && _vertexTokenCache.expiresAt > (serverNow + 60)) {
        return {
            token: _vertexTokenCache.token,
            projectId: _vertexTokenCache.projectId || '',
            keyPath: resolvedKeyPath
        };
    }

    var keyData = JSON.parse(_fsGm.readFileSync(resolvedKeyPath, 'utf8'));
    var clientEmail = keyData.client_email;
    var privateKey = keyData.private_key;
    var tokenUri = keyData.token_uri || 'https://oauth2.googleapis.com/token';

    if (!clientEmail || !privateKey) {
        throw new Error('ملف الخدمة غير صالح (ناقص client_email أو private_key)');
    }

    var crypto = require('crypto');

    function base64url(str) {
        return Buffer.from(str)
            .toString('base64')
            .replace(/=/g, '')
            .replace(/\+/g, '-')
            .replace(/\//g, '_');
    }

    var header = { alg: 'RS256', typ: 'JWT' };
    var claimSet = {
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/cloud-platform',
        aud: tokenUri,
        exp: serverNow + 3570,
        iat: serverNow - 30
    };

    var encodedHeader = base64url(JSON.stringify(header));
    var encodedClaim = base64url(JSON.stringify(claimSet));
    var signatureInput = encodedHeader + '.' + encodedClaim;

    var signer = crypto.createSign('RSA-SHA256');
    signer.update(signatureInput);
    var signature = signer.sign(privateKey, 'base64');
    var encodedSignature = signature.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    var jwt = signatureInput + '.' + encodedSignature;

    return new Promise(function(resolve, reject) {
        var postData = 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt;
        var url = new URL(tokenUri);

        var req = _httpsGm.request({
            hostname: url.hostname,
            path: url.pathname,
            method: 'POST',
            family: 4,
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(postData)
            },
            rejectUnauthorized: true
        }, function(res) {
            var chunks = [];
            res.on('data', function(chunk) { chunks.push(chunk); });
            res.on('end', function() {
                var body = Buffer.concat(chunks).toString('utf8');
                if (res.statusCode !== 200) {
                    return reject(new Error('فشل تسجيل الدخول بـ Vertex AI: ' + body));
                }
                try {
                    var tokenData = JSON.parse(body);
                    _vertexTokenCache.token = tokenData.access_token;
                    _vertexTokenCache.expiresAt = serverNow + 3500;
                    _vertexTokenCache.projectId = keyData.project_id || '';
                    resolve({
                        token: tokenData.access_token,
                        projectId: keyData.project_id || '',
                        keyPath: resolvedKeyPath
                    });
                } catch (e) {
                    reject(new Error('فشل قراءة رمز دخول Vertex AI: ' + e.message));
                }
            });
        });

        req.on('error', function(err) {
            reject(new Error('خطأ في الاتصال بـ OAuth: ' + err.message));
        });

        req.write(postData);
        req.end();
    });
}

/**
 * Slice audio file using ffmpeg for sending chunk audio to Gemini for acoustic verification
 */
async function sliceAudio(inputPath, startSec, endSec) {
    return new Promise(function(resolve, reject) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        var child_process = require('child_process');
        var path = require('path');
        var os = require('os');
        var fs = require('fs');
        
        var startPad = Math.max(0, startSec - 0.15);
        var duration = Math.max(0.3, (endSec - startSec) + 0.3);
        
        var tempSlicePath = path.join(os.tmpdir(), 'gemini_slice_' + Date.now() + '_' + Math.floor(Math.random() * 1000) + '.mp3');
        var ffmpegBin = (typeof findFFmpeg === 'function') ? findFFmpeg() : null;
        if (!ffmpegBin || ffmpegBin === 'ffmpeg') {
            var candidates = [
            ];
            for (var ci = 0; ci < candidates.length; ci++) {
                try {
                    if (fs.existsSync(candidates[ci]) && fs.statSync(candidates[ci]).size > 50000) {
                        ffmpegBin = candidates[ci];
                        break;
                    }
                } catch(e) {}
            }
        }
        if (!ffmpegBin) ffmpegBin = 'ffmpeg';
        
        var args = ['-y', '-ss', startPad.toFixed(3), '-t', duration.toFixed(3), '-i', inputPath, '-vn', '-ar', '16000', '-ac', '1', '-b:a', '64k', tempSlicePath];
        var settled = false;
        var cp = null;
        var onAbort = function() {
            if (settled) return;
            settled = true;
            if (cp) { try { cp.kill('SIGKILL'); } catch(_) {} }
            reject(_makeAnyheroesproAbortError());
        };
        _registerAnyheroesproAbortCallback(onAbort);
        cp = child_process.execFile(ffmpegBin, args, { timeout: 15000, windowsHide: true }, function(err) {
            _unregisterAnyheroesproAbortCallback(onAbort);
            _unregisterAnyheroesproChildProcess(cp);
            if (settled) return;
            settled = true;
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                try { if (fs.existsSync(tempSlicePath)) fs.unlinkSync(tempSlicePath); } catch(_) {}
                return reject(_makeAnyheroesproAbortError());
            }
            if (err) {
                return reject(err);
            }
            if (!fs.existsSync(tempSlicePath) || fs.statSync(tempSlicePath).size < 100) {
                return reject(new Error('Audio slice output is empty'));
            }
            resolve(tempSlicePath);
        });
        _registerAnyheroesproChildProcess(cp);
    });
}

function _makeAnyheroesproAbortError() {
    var err = new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    err.isAnyheroesproAbort = true;
    return err;
}

function _isAnyheroesproAbortError(err) {
    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) return true;
    if (!err) return false;
    if (err.isAnyheroesproAbort || err.name === 'AbortError') return true;
    var m = String(err.message || '');
    return m.indexOf('تم إيقاف') !== -1 || m.indexOf('Aborted by user') !== -1;
}

function _registerAnyheroesproAbortCallback(fn) {
    if (typeof window === 'undefined' || typeof fn !== 'function') return function() {};
    window._anyheroesproActiveAbortCallbacks = window._anyheroesproActiveAbortCallbacks || [];
    window._anyheroesproActiveAbortCallbacks.push(fn);
    return function() { _unregisterAnyheroesproAbortCallback(fn); };
}

function _unregisterAnyheroesproAbortCallback(fn) {
    if (typeof window === 'undefined' || !window._anyheroesproActiveAbortCallbacks) return;
    var idx = window._anyheroesproActiveAbortCallbacks.indexOf(fn);
    if (idx !== -1) window._anyheroesproActiveAbortCallbacks.splice(idx, 1);
}

function _registerAnyheroesproChildProcess(cp) {
    if (typeof window === 'undefined' || !cp) return;
    window._anyheroesproActiveChildProcesses = window._anyheroesproActiveChildProcesses || [];
    window._anyheroesproActiveChildProcesses.push(cp);
}

function _unregisterAnyheroesproChildProcess(cp) {
    if (typeof window === 'undefined' || !window._anyheroesproActiveChildProcesses) return;
    var idx = window._anyheroesproActiveChildProcesses.indexOf(cp);
    if (idx !== -1) window._anyheroesproActiveChildProcesses.splice(idx, 1);
}

function _abortableSleep(ms) {
    return new Promise(function(resolve, reject) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        var done = false;
        var t = setTimeout(function() {
            if (done) return;
            done = true;
            _unregisterAnyheroesproAbortCallback(onAb);
            resolve();
        }, ms);
        var onAb = function() {
            if (done) return;
            done = true;
            clearTimeout(t);
            reject(_makeAnyheroesproAbortError());
        };
        _registerAnyheroesproAbortCallback(onAb);
    });
}

function _sendHttpRequest(options, requestBody, resolve, reject, model) {
    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
        return reject(_makeAnyheroesproAbortError());
    }

    var bodyStr = JSON.stringify(requestBody);
    var bodyBuf = Buffer.from(bodyStr, 'utf8');
    options.headers['Content-Length'] = bodyBuf.length;

    var settled = false;
    var req = null;
    var cleanupReq = function() {
        _unregisterAnyheroesproAbortCallback(onAbortReq);
        if (typeof window === 'undefined' || !window._anyheroesproActiveHttpRequests || !req) return;
        var idx = window._anyheroesproActiveHttpRequests.indexOf(req);
        if (idx !== -1) window._anyheroesproActiveHttpRequests.splice(idx, 1);
    };
    var onAbortReq = function() {
        if (settled) return;
        settled = true;
        cleanupReq();
        try { if (req) req.destroy(new Error('Aborted by user')); } catch(_) {}
        reject(_makeAnyheroesproAbortError());
    };
    _registerAnyheroesproAbortCallback(onAbortReq);

    req = _httpsGm.request(options, function(res) {
        var chunks = [];
        res.on('data', function(chunk) {
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                onAbortReq();
                return;
            }
            chunks.push(chunk);
        });
        res.on('end', function() {
            cleanupReq();
            if (settled) return;
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                settled = true;
                return reject(_makeAnyheroesproAbortError());
            }
            settled = true;
            var body = Buffer.concat(chunks).toString('utf8');
            console.log('[Gemini] <<< Status:', res.statusCode, '| Response size:', body.length);

            if (res.statusCode !== 200) {
                var errMsg = model + ' Error (' + res.statusCode + ')';
                try {
                    var errData = JSON.parse(body);
                    var detail = (errData.error && errData.error.message) || body.substring(0, 500);
                    errMsg += ': ' + detail;
                } catch (e) {
                    errMsg += ': ' + body.substring(0, 500);
                }
                console.error('[Gemini] API Error:', errMsg);
                return reject(new Error(errMsg));
            }

            try {
                var data = JSON.parse(body);
                if (!data.candidates || !data.candidates[0]) {
                    console.error('[Gemini] Empty response:', JSON.stringify(data).substring(0, 500));
                    return reject(new Error('Gemini returned empty/blocked response'));
                }
                var content = data.candidates[0].content;
                if (!content || !content.parts || !content.parts[0]) {
                    return reject(new Error('Gemini response has no content parts'));
                }
                var nonThoughtParts = content.parts.filter(function(p) {
                    return p && !p.thought && typeof p.text === 'string';
                });
                var text = nonThoughtParts.length > 0
                    ? nonThoughtParts.map(function(p) { return p.text; }).join('')
                    : (content.parts[content.parts.length - 1].text || '');
                try {
                    var uMeta = data.usageMetadata || {};
                    var pTok = Number(uMeta.promptTokenCount) || Math.ceil(bodyBuf.length / 4);
                    var cTok = Number(uMeta.candidatesTokenCount) || Math.ceil(text.length / 4);
                    if (typeof AnyheroesproCostGuard !== 'undefined' && AnyheroesproCostGuard) {
                        AnyheroesproCostGuard.recordUsage({
                            provider: 'vertex',
                            model: model,
                            promptTokens: pTok,
                            completionTokens: cTok,
                            costUsd: AnyheroesproCostGuard.estimateVertexCallCostUsd(model, pTok, cTok)
                        });
                    }
                } catch (_) {}
                console.log('[Gemini] ✅ Success (' + model + ')! Response length:', text.length);
                resolve(text);
            } catch (e) {
                reject(new Error('Failed to parse Gemini response: ' + e.message));
            }
        });
    });

    if (typeof window !== 'undefined') {
        window._anyheroesproActiveHttpRequests = window._anyheroesproActiveHttpRequests || [];
        window._anyheroesproActiveHttpRequests.push(req);
    }
    req.on('close', cleanupReq);

    req.on('error', function(e) {
        cleanupReq();
        if (settled) return;
        settled = true;
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        console.error('[Gemini] Network error:', e.message, e.code);
        reject(new Error('خطأ في الاتصال بـ Gemini: ' + e.message + ' (Code: ' + (e.code || 'unknown') + ')'));
    });

    var reqTimeoutMs = (String(model || '').indexOf('gemini-4-carbon') === 0) ? 18000 : 180000;
    req.setTimeout(reqTimeoutMs, function() {
        cleanupReq();
        if (settled) return;
        settled = true;
        try { req.destroy(); } catch(_) {}
        reject(new Error('انتهت مهلة الاتصال بـ ' + model + ' (' + Math.round(reqTimeoutMs / 1000) + ' ثانية)'));
    });

    req.write(bodyBuf);
    req.end();
}

function abortAllAnyheroesproRequests() {
    if (typeof window === 'undefined') return;
    window._anyheroesproAbortRequested = true;
    window._anyheroesproAbortEpoch = (window._anyheroesproAbortEpoch || 0) + 1;

    // 1. Immediately reject all pending Promises registered on the abort bus (0ms instant settle)
    if (window._anyheroesproActiveAbortCallbacks && window._anyheroesproActiveAbortCallbacks.length > 0) {
        var cbs = window._anyheroesproActiveAbortCallbacks.slice();
        window._anyheroesproActiveAbortCallbacks = [];
        console.log('[anyheroespro Abort] Immediately settling ' + cbs.length + ' pending async operations...');
        cbs.forEach(function(fn) {
            try { fn(_makeAnyheroesproAbortError()); } catch(_) {}
        });
    }

    // 2. Abort all browser fetch() AbortControllers
    if (window._anyheroesproActiveAbortControllers && window._anyheroesproActiveAbortControllers.length > 0) {
        var ctrls = window._anyheroesproActiveAbortControllers.slice();
        window._anyheroesproActiveAbortControllers = [];
        ctrls.forEach(function(ctrl) {
            try { ctrl.abort(); } catch(_) {}
        });
    }

    // 3. Destroy all active Node.js HTTP/HTTPS sockets
    if (window._anyheroesproActiveHttpRequests && window._anyheroesproActiveHttpRequests.length > 0) {
        var reqs = window._anyheroesproActiveHttpRequests.slice();
        window._anyheroesproActiveHttpRequests = [];
        console.log('[anyheroespro Abort] Destroying ' + reqs.length + ' active HTTP sockets...');
        reqs.forEach(function(r) {
            try { r.destroy(new Error('Aborted by user')); } catch(_) {}
        });
    }

    // 4. Kill all active FFmpeg child processes immediately
    if (window._anyheroesproActiveChildProcesses && window._anyheroesproActiveChildProcesses.length > 0) {
        var procs = window._anyheroesproActiveChildProcesses.slice();
        window._anyheroesproActiveChildProcesses = [];
        console.log('[anyheroespro Abort] Killing ' + procs.length + ' active FFmpeg child processes...');
        var cpMod = null;
        try { cpMod = require('child_process'); } catch(_) {}
        procs.forEach(function(cp) {
            if (!cp) return;
            var pid = cp.pid;
            try { cp.kill('SIGKILL'); } catch(_) {
                try { cp.kill(); } catch(_2) {}
            }
            if (pid && cpMod && typeof process !== 'undefined' && process.platform === 'win32') {
                try { cpMod.execFile('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, function(){}); } catch(_) {}
            }
        });
    }
}
if (typeof window !== 'undefined') {
    window._anyheroesproActiveAbortCallbacks = window._anyheroesproActiveAbortCallbacks || [];
    window._anyheroesproActiveAbortControllers = window._anyheroesproActiveAbortControllers || [];
    window._anyheroesproActiveHttpRequests = window._anyheroesproActiveHttpRequests || [];
    window._anyheroesproActiveChildProcesses = window._anyheroesproActiveChildProcesses || [];
    window.abortAllAnyheroesproRequests = abortAllAnyheroesproRequests;
    window._isAnyheroesproAbortError = _isAnyheroesproAbortError;
    window._makeAnyheroesproAbortError = _makeAnyheroesproAbortError;
    window._registerAnyheroesproAbortCallback = _registerAnyheroesproAbortCallback;
    window._unregisterAnyheroesproAbortCallback = _unregisterAnyheroesproAbortCallback;
    window._registerAnyheroesproChildProcess = _registerAnyheroesproChildProcess;
    window._unregisterAnyheroesproChildProcess = _unregisterAnyheroesproChildProcess;
}


/**
 * Convert a Gemini-formatted `requestBody` (`contents`, `systemInstruction`, `generationConfig`)
 * into an OpenAI / Fal.ai OpenRouter compatible chat completions payload.
 * Strips binary `audio/*` inlineData parts so GPT-6 Astra, Claude Opus/Sonnet 5.5, Grok, and DeepSeek never HTTP-400.
 */
function _convertGeminiRequestToOpenAiPayload(requestBody, targetModel, allowJsonObjectFormat) {
    var modelId = _normalizeFalModelId(targetModel || _getSelectedAnyheroesproFalModel());
    var sysParts = [];
    if (requestBody && requestBody.systemInstruction && Array.isArray(requestBody.systemInstruction.parts)) {
        for (var sp = 0; sp < requestBody.systemInstruction.parts.length; sp++) {
            var spTxt = requestBody.systemInstruction.parts[sp] && requestBody.systemInstruction.parts[sp].text;
            if (spTxt) sysParts.push(String(spTxt));
        }
    }

    var genCfg = (requestBody && requestBody.generationConfig) || {};
    var wantsJson = (genCfg.responseMimeType === 'application/json');
    var wantsJsonObjectRoot = wantsJson && genCfg.responseSchema && String(genCfg.responseSchema.type || '').toUpperCase() === 'OBJECT';
    if (wantsJson) {
        sysParts.push(
            'CRITICAL OUTPUT FORMAT RULE: Return ONLY valid raw JSON matching the exact structure requested in the prompt. ' +
            'Do NOT wrap in markdown code fences (no ```json), and do NOT include any prose, greeting, or explanation before or after the JSON.'
        );
    }

    var messages = [];
    if (sysParts.length > 0) {
        messages.push({ role: 'system', content: sysParts.join('\n\n') });
    }

    var contents = (requestBody && Array.isArray(requestBody.contents)) ? requestBody.contents : [];
    for (var ci = 0; ci < contents.length; ci++) {
        var cItem = contents[ci];
        if (!cItem || !Array.isArray(cItem.parts)) continue;
        var role = (cItem.role === 'model' || cItem.role === 'assistant') ? 'assistant' : 'user';
        var contentItems = [];
        var hasMultimodal = false;
        var supportsOpenRouterInputAudio = /^(?:google\/gemini|openai\/gpt-4o-audio)/i.test(modelId);
        var supportsOpenRouterVideoUrl = /^google\/gemini/i.test(modelId);
        for (var pi = 0; pi < cItem.parts.length; pi++) {
            var pt = cItem.parts[pi];
            if (!pt) continue;
            if (typeof pt.text === 'string' && pt.text) {
                contentItems.push({ type: 'text', text: pt.text });
            } else if (typeof pt.videoUrl === 'string' && pt.videoUrl) {
                if (supportsOpenRouterVideoUrl) {
                    hasMultimodal = true;
                    contentItems.push({
                        type: 'video_url',
                        video_url: { url: pt.videoUrl }
                    });
                }
            } else if (typeof pt.imageUrl === 'string' && pt.imageUrl) {
                hasMultimodal = true;
                contentItems.push({
                    type: 'image_url',
                    image_url: { url: pt.imageUrl }
                });
            } else if (pt.inlineData && pt.inlineData.mimeType && pt.inlineData.data) {
                var mime = String(pt.inlineData.mimeType).toLowerCase();
                if (mime.indexOf('image/') === 0) {
                    hasMultimodal = true;
                    contentItems.push({
                        type: 'image_url',
                        image_url: { url: 'data:' + pt.inlineData.mimeType + ';base64,' + pt.inlineData.data }
                    });
                } else if (mime.indexOf('audio/') === 0 && supportsOpenRouterInputAudio) {
                    hasMultimodal = true;
                    contentItems.push({
                        type: 'input_audio',
                        input_audio: {
                            data: pt.inlineData.data,
                            format: mime.indexOf('mp3') !== -1 || mime.indexOf('mpeg') !== -1 ? 'mp3' : 'wav'
                        }
                    });
                }
            }
        }
        if (contentItems.length === 0) continue;
        if (!hasMultimodal) {
            messages.push({
                role: role,
                content: contentItems.map(function (x) { return x.text || ''; }).join('\n\n')
            });
        } else {
            messages.push({ role: role, content: contentItems });
        }
    }

    if (messages.length === 0) {
        messages.push({ role: 'user', content: 'مرحباً' });
    }

    // Enforce >= 512 token floor (and >= 1024 on Gemini 4 Neon/Carbon/Hydrogen/Argon thinking models)
    // so OpenRouter reasoning models never exhaust tiny token budgets inside `message.reasoning` and return empty `message.content`.
    var requestedMaxTok = Number(genCfg.maxOutputTokens) || 8192;
    var isGemini4ThinkingModel = /^google\/gemini-4-(?:neon|carbon|hydrogen|argon)/i.test(modelId);
    var minTokFloor = isGemini4ThinkingModel ? 1024 : 512;
    var maxTok = Math.max(minTokFloor, Math.min(requestedMaxTok, 32768));
    var payload = {
        model: modelId,
        messages: messages,
        stream: false
    };

    // Reasoning / fixed-temperature models (GPT-6.3 Astra, GPT-6.2 Astra/Sol, GPT-6.1 Terra/Sol, GPT-6, o1/o3/o4, DeepSeek R1)
    var isFixedTempModel = /(?:^|\/)(?:gpt-6(?:\.\d+)?|gpt-5\.(?:2-thinking|6)|o1|o3|o4|deepseek-r1)/i.test(modelId);
    if (isFixedTempModel) {
        payload.max_completion_tokens = maxTok;
    } else {
        payload.max_tokens = maxTok;
        if (typeof genCfg.temperature === 'number') {
            payload.temperature = genCfg.temperature;
        }
    }

    if (allowJsonObjectFormat && wantsJsonObjectRoot && /^openai\//i.test(modelId)) {
        payload.response_format = { type: 'json_object' };
    }

    return payload;
}

// Fal.ai OpenRouter enforces an account concurrency ceiling of 10 simultaneous requests (`429 Reached concurrent requests limit of 10`).
// Cap concurrent in-flight OpenRouter sockets at 8 so parallel bursts queue smoothly without 429 failures.
var MAX_CONCURRENT_FAL_OPENROUTER = 8;
var _activeFalOpenRouterInFlight = 0;
var _falOpenRouterWaitQueue = [];

function _acquireFalOpenRouterSlot() {
    if (_activeFalOpenRouterInFlight < MAX_CONCURRENT_FAL_OPENROUTER) {
        _activeFalOpenRouterInFlight++;
        return Promise.resolve();
    }
    return new Promise(function (resolve) {
        _falOpenRouterWaitQueue.push(resolve);
    });
}

function _releaseFalOpenRouterSlot() {
    if (_falOpenRouterWaitQueue.length > 0) {
        var nextResolve = _falOpenRouterWaitQueue.shift();
        nextResolve();
    } else {
        _activeFalOpenRouterInFlight = Math.max(0, _activeFalOpenRouterInFlight - 1);
    }
}

/**
 * Call Fal.ai OpenRouter Gateway (`https://fal.run/openrouter/router/openai/v1/chat/completions`)
 * with full anyheroespro Chat model parity, Keystore auth, 8-concurrency semaphore, and 0ms Emergency Stop cancellation.
 */
async function _callFalOpenRouterRaw(falModel, requestBody, allowJsonFormat) {
    await _acquireFalOpenRouterSlot();
    try {
        return await _callFalOpenRouterRawInner(falModel, requestBody, allowJsonFormat);
    } finally {
        _releaseFalOpenRouterSlot();
    }
}

function _callFalOpenRouterRawInner(falModel, requestBody, allowJsonFormat) {
    return new Promise(function (resolve, reject) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        if (!_httpsGm) {
            return reject(new Error('Node.js https module not available'));
        }
        var falKey = _readFalKeyUnified();
        if (!falKey) {
            var missingErr = new Error('مفتاح Fal.ai غير موجود في المخزن المشفر (Keystore). يرجى إدخال المفتاح في إعدادات الاتصال أعلى سوبر anyheroespro أو في anyheroespro شات، أو التبديل إلى Google Vertex AI.');
            missingErr.isAuthFatal = true;
            return reject(missingErr);
        }

        var resolvedModel = _normalizeFalModelId(falModel || _getSelectedAnyheroesproFalModel());
        var openAiPayload = _convertGeminiRequestToOpenAiPayload(requestBody, resolvedModel, allowJsonFormat !== false);
        var bodyStr = JSON.stringify(openAiPayload);
        var bodyBuf = Buffer.from(bodyStr, 'utf8');

        var options = {
            hostname: 'fal.run',
            path: '/openrouter/router/openai/v1/chat/completions',
            method: 'POST',
            family: 4,
            headers: {
                'Authorization': 'Key ' + falKey,
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json',
                'Accept-Encoding': 'identity',
                'Connection': 'close',
                'Content-Length': bodyBuf.length
            },
            rejectUnauthorized: true
        };

        var settled = false;
        var req = null;
        var hardTimer = setTimeout(function () {
            if (settled) return;
            settled = true;
            cleanupReq();
            try { if (req) req.destroy(); } catch (_) {}
            reject(new Error('انتهت المهلة القصوى للاتصال بـ Fal.ai (' + resolvedModel + ') بعد 185 ثانية'));
        }, 185000);
        var cleanupReq = function () {
            clearTimeout(hardTimer);
            _unregisterAnyheroesproAbortCallback(onAbortReq);
            if (typeof window === 'undefined' || !window._anyheroesproActiveHttpRequests || !req) return;
            var idx = window._anyheroesproActiveHttpRequests.indexOf(req);
            if (idx !== -1) window._anyheroesproActiveHttpRequests.splice(idx, 1);
        };
        var onAbortReq = function () {
            if (settled) return;
            settled = true;
            cleanupReq();
            try { if (req) req.destroy(new Error('Aborted by user')); } catch (_) {}
            reject(_makeAnyheroesproAbortError());
        };
        _registerAnyheroesproAbortCallback(onAbortReq);

        console.log('[Fal.ai OpenRouter] >>> Calling:', resolvedModel, '| Payload bytes:', bodyBuf.length);
        req = _httpsGm.request(options, function (res) {
            var chunks = [];
            res.on('data', function (chunk) {
                if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                    onAbortReq();
                    return;
                }
                chunks.push(chunk);
            });
            function handleFalOrDone(closeOrErr) {
                cleanupReq();
                if (settled) return;
                if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                    settled = true;
                    return reject(_makeAnyheroesproAbortError());
                }
                var body = '';
                try { body = Buffer.concat(chunks).toString('utf8'); } catch (_) {}
                if (res.statusCode !== 200) {
                    settled = true;
                    var detail = body.substring(0, 400);
                    try {
                        var errObj = JSON.parse(body);
                        detail = (errObj.error && (errObj.error.message || JSON.stringify(errObj.error))) || errObj.detail || detail;
                    } catch (_) {}
                    var errOut = new Error('Fal.ai (' + resolvedModel + ') HTTP ' + res.statusCode + ': ' + (detail || (closeOrErr && closeOrErr.message) || 'Stream closed'));
                    errOut.statusCode = res.statusCode;
                    if (res.statusCode === 401 || res.statusCode === 403) errOut.isAuthFatal = true;
                    return reject(errOut);
                }

                try {
                    var data = JSON.parse(body);
                    var ch0 = (data && Array.isArray(data.choices) && data.choices[0]) || null;
                    var msg = (ch0 && ch0.message) || {};
                    var textOut = '';
                    if (typeof msg.content === 'string') {
                        textOut = msg.content;
                    } else if (Array.isArray(msg.content)) {
                        textOut = msg.content.map(function (c) { return (c && c.text) || ''; }).join('');
                    }
                    if (!textOut && typeof ch0.text === 'string') {
                        textOut = ch0.text;
                    }
                    if (!textOut || !textOut.trim()) {
                        settled = true;
                        return reject(new Error('Fal.ai (' + resolvedModel + ') returned empty content'));
                    }
                    settled = true;
                    try {
                        var u = data.usage || {};
                        var pTok = Number(u.prompt_tokens) || Math.ceil(bodyBuf.length / 4);
                        var cTok = Number(u.completion_tokens) || Math.ceil(textOut.length / 4);
                        if (typeof window !== 'undefined') {
                            window.__anyheroesproLastProcessingCall = {
                                engine: 'fal',
                                model: data.model || resolvedModel,
                                promptTokens: pTok,
                                completionTokens: cTok,
                                ts: Date.now()
                            };
                        }
                    } catch (_) {}
                    console.log('[Fal.ai OpenRouter] ✅ Success (' + (data.model || resolvedModel) + ')! Length:', textOut.length);
                    resolve(textOut);
                } catch (parseErr) {
                    settled = true;
                    if (closeOrErr instanceof Error) {
                        return reject(new Error('انقطع اتصال البث من Fal.ai (' + resolvedModel + '): ' + closeOrErr.message));
                    }
                    reject(new Error('Failed to parse Fal.ai response (' + resolvedModel + '): ' + parseErr.message));
                }
            }

            res.on('end', function () { handleFalOrDone(null); });
            res.on('close', function () { handleFalOrDone(new Error('TLS stream closed without end')); });
            res.on('aborted', function () { handleFalOrDone(new Error('TLS stream aborted')); });
            res.on('error', function (e) { handleFalOrDone(e); });
        });

        if (typeof window !== 'undefined') {
            window._anyheroesproActiveHttpRequests = window._anyheroesproActiveHttpRequests || [];
            window._anyheroesproActiveHttpRequests.push(req);
        }
        req.on('close', cleanupReq);
        req.on('error', function (e) {
            cleanupReq();
            if (settled) return;
            settled = true;
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                return reject(_makeAnyheroesproAbortError());
            }
            reject(new Error('خطأ اتصال بـ Fal.ai (' + resolvedModel + '): ' + e.message));
        });
        req.setTimeout(180000, function () {
            cleanupReq();
            if (settled) return;
            settled = true;
            try { req.destroy(); } catch (_) {}
            reject(new Error('انتهت مهلة الاتصال بـ Fal.ai (' + resolvedModel + ') بعد 180 ثانية'));
        });
        req.write(bodyBuf);
        req.end();
    });
}

/**
 * Call Anthropic Claude Messages API directly when the user entered an ANTHROPIC_API_KEY (`sk-ant-...`),
 * falling back to local Claude Code CLI only when no API key is saved.
 */
function _callAnthropicMessagesApiRaw(claudeModel, requestBody, anthropicKey) {
    return new Promise(function (resolve, reject) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        if (!_httpsGm) return reject(new Error('Node.js https module not available'));
        var payload = _convertGeminiRequestToOpenAiPayload(requestBody, 'anthropic/claude-sonnet-4-5', false);
        var sysText = '';
        var msgs = [];
        for (var i = 0; i < payload.messages.length; i++) {
            var m = payload.messages[i];
            if (m.role === 'system') {
                sysText += (sysText ? '\n\n' : '') + String(m.content || '');
            } else {
                msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') || '...' });
            }
        }
        if (!msgs.length) msgs.push({ role: 'user', content: 'OK' });
        var sel = String(claudeModel || _getSelectedAnyheroesproClaudeCodeModel() || 'default').toLowerCase();
        var apiModel = (sel.indexOf('opus') !== -1) ? 'claude-opus-4-5' : (sel.indexOf('haiku') !== -1 ? 'claude-3-5-haiku-latest' : 'claude-sonnet-4-5');
        var maxTok = Math.min(8192, Math.max(64, Number(requestBody && requestBody.generationConfig && requestBody.generationConfig.maxOutputTokens) || 4096));
        var reqObj = { model: apiModel, max_tokens: maxTok, messages: msgs };
        if (sysText) reqObj.system = sysText;
        var bodyBuf = Buffer.from(JSON.stringify(reqObj), 'utf8');
        var req = _httpsGm.request({
            hostname: 'api.anthropic.com',
            path: '/v1/messages',
            method: 'POST',
            family: 4,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Length': bodyBuf.length,
                'x-api-key': anthropicKey,
                'anthropic-version': '2023-06-01'
            },
            rejectUnauthorized: true
        }, function (res) {
            var chunks = [];
            res.on('data', function (c) { chunks.push(c); });
            res.on('end', function () {
                var raw = Buffer.concat(chunks).toString('utf8');
                if (res.statusCode !== 200) {
                    var detail = raw.slice(0, 300);
                    try { var eo = JSON.parse(raw); detail = (eo.error && eo.error.message) || detail; } catch (_) {}
                    var err = new Error('Claude API HTTP ' + res.statusCode + ': ' + detail);
                    err.statusCode = res.statusCode;
                    if (res.statusCode === 401 || res.statusCode === 403) err.isAuthFatal = true;
                    return reject(err);
                }
                try {
                    var data = JSON.parse(raw);
                    var txt = ((data.content || []).map(function (c) { return (c && c.text) || ''; }).join('')).trim();
                    if (!txt) return reject(new Error('Claude API returned empty content'));
                    resolve(txt);
                } catch (pe) { reject(new Error('Failed to parse Claude API response: ' + pe.message)); }
            });
        });
        req.on('error', function (e) { reject(new Error('خطأ اتصال بـ Claude API: ' + e.message)); });
        req.setTimeout(180000, function () { try { req.destroy(); } catch (_) {} reject(new Error('انتهت مهلة الاتصال بـ Claude API')); });
        req.write(bodyBuf);
        req.end();
    });
}

function _callClaudeCodeCliRaw(claudeModel, requestBody) {
    var directClaudeKey = _readClaudeApiKeyUnified();
    if (directClaudeKey) {
        return _callAnthropicMessagesApiRaw(claudeModel, requestBody, directClaudeKey);
    }
    return new Promise(function (resolve, reject) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(_makeAnyheroesproAbortError());
        }
        var nReq = (typeof window !== 'undefined' && window.require) ||
            (typeof cep_node !== 'undefined' && cep_node.require) ||
            (typeof require === 'function' ? require : null);
        if (!nReq) {
            return reject(new Error('Node.js child_process غير متاح لتشغيل Claude Code CLI'));
        }
        var cpMod = nReq('child_process');
        var pathMod = nReq('path');
        var fsMod = nReq('fs');
        var osMod = nReq('os');

        var payload = _convertGeminiRequestToOpenAiPayload(requestBody, 'anthropic/claude-opus-5.5', false);
        var fullPromptParts = [];
        for (var i = 0; i < payload.messages.length; i++) {
            var m = payload.messages[i];
            if (m.role === 'system') {
                fullPromptParts.push('=== SYSTEM INSTRUCTIONS ===\n' + String(m.content || ''));
            } else {
                fullPromptParts.push(String(m.content || ''));
            }
        }
        var stdinPrompt = fullPromptParts.join('\n\n');

        var args = ['-p', '--output-format', 'text'];
        var selModel = String(claudeModel || _getSelectedAnyheroesproClaudeCodeModel() || 'default').trim();
        if (selModel && selModel !== 'default' && selModel.indexOf('gemini') === -1 && selModel.indexOf('openai/') === -1) {
            args.push('--model', selModel);
        }

        // Resolve claude executable on Windows/macOS
        var isWin = (typeof process !== 'undefined' && process.platform === 'win32');
        var home = osMod.homedir();
        var appData = (typeof process !== 'undefined' && process.env && process.env.APPDATA) || pathMod.join(home, 'AppData', 'Roaming');
        var localAppData = (typeof process !== 'undefined' && process.env && process.env.LOCALAPPDATA) || pathMod.join(home, 'AppData', 'Local');
        var candidateBins = isWin ? [
            pathMod.join(appData, 'npm', 'claude.cmd'),
            pathMod.join(home, '.local', 'bin', 'claude.exe'),
            pathMod.join(localAppData, 'Programs', 'claude-code', 'claude.exe')
        ] : [
            pathMod.join(home, '.local', 'bin', 'claude'),
            '/opt/homebrew/bin/claude',
            '/usr/local/bin/claude'
        ];
        var resolvedCmd = 'claude';
        for (var cb = 0; cb < candidateBins.length; cb++) {
            if (candidateBins[cb] && fsMod.existsSync(candidateBins[cb])) {
                resolvedCmd = candidateBins[cb];
                break;
            }
        }

        var settled = false;
        var proc = null;
        var cleanupProc = function () {
            _unregisterAnyheroesproAbortCallback(onAbortProc);
            if (proc) _unregisterAnyheroesproChildProcess(proc);
        };
        var onAbortProc = function () {
            if (settled) return;
            settled = true;
            cleanupProc();
            try { if (proc) proc.kill('SIGKILL'); } catch (_) {}
            reject(_makeAnyheroesproAbortError());
        };
        _registerAnyheroesproAbortCallback(onAbortProc);

        try {
            var useCmdWrapper = isWin && /\.cmd$/i.test(resolvedCmd);
            var spawnExe = useCmdWrapper ? 'cmd.exe' : resolvedCmd;
            var spawnArgs = useCmdWrapper ? ['/d', '/s', '/c', '"' + resolvedCmd + '" ' + args.join(' ')] : args;
            proc = cpMod.spawn(spawnExe, spawnArgs, {
                windowsHide: true,
                windowsVerbatimArguments: useCmdWrapper,
                stdio: ['pipe', 'pipe', 'pipe']
            });
            _registerAnyheroesproChildProcess(proc);
        } catch (spErr) {
            cleanupProc();
            return reject(new Error('تعذر تشغيل Claude Code CLI: ' + spErr.message));
        }

        var outChunks = [];
        var errChunks = [];
        proc.stdout.on('data', function (d) { outChunks.push(d); });
        proc.stderr.on('data', function (d) { errChunks.push(d); });
        proc.on('error', function (err) {
            cleanupProc();
            if (settled) return;
            settled = true;
            reject(new Error('Claude Code CLI غير مثبت أو تعذر الوصول إليه: ' + err.message));
        });
        proc.on('close', function (code) {
            cleanupProc();
            if (settled) return;
            settled = true;
            var outTxt = Buffer.concat(outChunks).toString('utf8').trim();
            var errTxt = Buffer.concat(errChunks).toString('utf8').trim();
            if (code !== 0 && !outTxt) {
                return reject(new Error('Claude Code CLI Error (' + code + '): ' + (errTxt || 'فشل التنفيذ')));
            }
            if (!outTxt) {
                return reject(new Error('Claude Code CLI أرجع رداً فارغاً'));
            }
            resolve(outTxt);
        });

        try {
            proc.stdin.write(stdinPrompt, 'utf8');
            proc.stdin.end();
        } catch (_) {}
    });
}

function _resolveUpstreamGeminiModelName(model, forPlainAiStudioKey) {
    var fallbackDefault = forPlainAiStudioKey ? 'gemini-2.5-flash' : 'gemini-2.5-pro';
    var cleanModel = String(model || _getSelectedAnyheroesproVertexModel() || fallbackDefault).trim();
    if (cleanModel.indexOf('models/') === 0) cleanModel = cleanModel.substring(7);
    if (cleanModel.indexOf('gemini') === -1) cleanModel = _getSelectedAnyheroesproVertexModel() || fallbackDefault;
    if (forPlainAiStudioKey) {
        if (cleanModel === 'gemini-2.5-pro' || cleanModel === 'gemini-2.0-flash' || cleanModel === 'gemini-2.5-flash-lite' ||
            cleanModel.indexOf('gemini-4-') === 0 || cleanModel.indexOf('gemini-3.1-pro') === 0 || cleanModel === 'gemini-omni-1.2-flash') {
            return 'gemini-2.5-flash';
        }
        return cleanModel;
    }
    if (cleanModel === 'gemini-4-argon' || cleanModel === 'gemini-4-neon' || cleanModel === 'gemini-4-hydrogen' || cleanModel === 'gemini-3.1-pro-preview' || cleanModel.indexOf('gemini-3.1-') === 0 || cleanModel.indexOf('gemini-3-') === 0) {
        return 'gemini-2.5-pro';
    }
    if (cleanModel === 'gemini-4-carbon' || cleanModel === 'gemini-omni-1.2-flash') {
        return 'gemini-2.5-flash';
    }
    return cleanModel;
}

function _callGeminiApiKeyRaw(model, requestBody, plainApiKey) {
    return new Promise(function (resolve, reject) {
        if (!_httpsGm) return reject(new Error('Node.js https module not available'));
        var cleanModel = model || _getSelectedAnyheroesproVertexModel() || 'gemini-2.5-flash';
        var upstreamModel = _resolveUpstreamGeminiModelName(cleanModel, true);
        var options = {
            hostname: 'generativelanguage.googleapis.com',
            path: '/v1beta/models/' + encodeURIComponent(upstreamModel) + ':generateContent',
            method: 'POST',
            family: 4,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'x-goog-api-key': plainApiKey
            },
            rejectUnauthorized: true
        };
        _sendHttpRequest(options, requestBody, resolve, reject, upstreamModel);
    });
}

function _callVertexExpressApiKeyRaw(model, requestBody, vertexApiKey) {
    return new Promise(function (resolve, reject) {
        if (!_httpsGm) return reject(new Error('Node.js https module not available'));
        if (typeof AnyheroesproCostGuard !== 'undefined' && AnyheroesproCostGuard) {
            AnyheroesproCostGuard.checkSpendCapOrThrow();
        }
        var cleanModel = model || _getSelectedAnyheroesproVertexModel() || 'gemini-2.5-pro';
        var upstreamModel = _resolveUpstreamGeminiModelName(cleanModel);
        var options = {
            hostname: 'aiplatform.googleapis.com',
            path: '/v1/publishers/google/models/' + encodeURIComponent(upstreamModel) + ':generateContent',
            method: 'POST',
            family: 4,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'x-goog-api-key': vertexApiKey
            },
            rejectUnauthorized: true
        };
        _sendHttpRequest(options, requestBody, resolve, reject, upstreamModel);
    });
}

function _callGeminiRaw(model, requestBody, apiKey) {
    var activeEng = _getActiveAnyheroesproProcessingEngine();
    if (activeEng === 'fal') {
        var effFalMdl = (model && String(model).indexOf('/') !== -1) ? model : _getSelectedAnyheroesproFalModel();
        return _callFalOpenRouterRaw(effFalMdl, requestBody, true);
    }
    if (activeEng === 'claude_code') {
        return _callClaudeCodeCliRaw(model, requestBody);
    }

    // Separate Google Gemini (AI Studio account key: AIza...) vs Google Vertex AI Platform (Vertex API key: AQ.... or JSON).
    var ksKeys = (typeof loadKeys === 'function') ? loadKeys() : {};
    var plainGeminiKey = _readGeminiApiKeyUnified(apiKey);
    var vertexApiKey = _readVertexApiKeyUnified(apiKey);
    var vertexKeyPath = (apiKey && typeof apiKey === 'object' && apiKey.vertexKeyPath)
        ? apiKey.vertexKeyPath
        : ((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : '');
    var hasValidVertexFile = !!(vertexKeyPath && _fsGm && _fsGm.existsSync(vertexKeyPath));
    var hasAnyVertex = !!(vertexApiKey || hasValidVertexFile);
    var explicitAuthMode = (apiKey && typeof apiKey === 'object' && apiKey.authMode) ? apiKey.authMode : (ksKeys.geminiAuthMode || '');
    var wantsVertex = (explicitAuthMode === 'vertex' && hasAnyVertex) || (!plainGeminiKey && hasAnyVertex);

    if (wantsVertex && vertexApiKey) {
        return _callVertexExpressApiKeyRaw(model, requestBody, vertexApiKey);
    }
    if (plainGeminiKey && !wantsVertex) {
        return _callGeminiApiKeyRaw(model, requestBody, plainGeminiKey);
    }
    if (vertexApiKey) {
        return _callVertexExpressApiKeyRaw(model, requestBody, vertexApiKey);
    }
    if (!hasValidVertexFile && plainGeminiKey) {
        return _callGeminiApiKeyRaw(model, requestBody, plainGeminiKey);
    }
    if (!hasValidVertexFile && !plainGeminiKey && !vertexApiKey) {
        var autoFalKey = _readFalKeyUnified();
        if (autoFalKey && autoFalKey.indexOf(':') !== -1) {
            var autoFalMdl = (model && String(model).indexOf('/') !== -1) ? model : _getSelectedAnyheroesproFalModel();
            return _callFalOpenRouterRaw(autoFalMdl, requestBody, true);
        }
        return Promise.reject(new Error('لم يتم إدخال مفتاح Google Gemini أو Google Vertex AI أو fal.ai بعد. افتح 🔑 مفاتيح الربط في الأعلى والصق مفتاحك الشخصي كنص.'));
    }

    return new Promise(function(resolve, reject) {
        if (!_httpsGm) {
            return reject(new Error('Node.js https module not available'));
        }

        _getVertexAccessToken(vertexKeyPath)
            .then(function(authInfo) {
                try {
                    var accessToken = authInfo.token;
                    var projectId = authInfo.projectId || '';

                    var cleanModel = model || _getSelectedAnyheroesproVertexModel() || 'gemini-4-argon';
                    if (cleanModel.indexOf('models/') === 0) {
                        cleanModel = cleanModel.substring(7);
                    }
                    if (cleanModel.indexOf('gemini') === -1) {
                        cleanModel = _getSelectedAnyheroesproVertexModel() || 'gemini-4-argon';
                    }

                    if (typeof AnyheroesproCostGuard !== 'undefined' && AnyheroesproCostGuard) {
                        AnyheroesproCostGuard.checkSpendCapOrThrow();
                    }

                    var upstreamModel = cleanModel;
                    if (cleanModel === 'gemini-4-argon' || cleanModel === 'gemini-4-neon' || cleanModel === 'gemini-4-hydrogen' || cleanModel === 'gemini-3.1-pro-preview' || cleanModel.indexOf('gemini-3.1-') === 0 || cleanModel.indexOf('gemini-3-') === 0) {
                        upstreamModel = 'gemini-2.5-pro';
                    } else if (cleanModel === 'gemini-4-carbon' || cleanModel === 'gemini-omni-1.2-flash') {
                        upstreamModel = 'gemini-2.5-flash';
                    }

                    var targetHost = 'us-central1-aiplatform.googleapis.com';
                    var targetPath = '/v1/projects/' + projectId + '/locations/us-central1/publishers/google/models/' + upstreamModel + ':generateContent';
                    var effectiveRequestBody = requestBody;

                    var options = {
                        hostname: targetHost,
                        path: targetPath,
                        method: 'POST',
                        family: 4,
                        headers: {
                            'Content-Type': 'application/json; charset=utf-8',
                            'Authorization': 'Bearer ' + accessToken
                        },
                        rejectUnauthorized: true
                    };

                    console.log('[Gemini Vertex $300 Credit] >>> Calling:', cleanModel, '(upstream:', upstreamModel + ') | Host:', targetHost, '| Project:', projectId);
                    _sendHttpRequest(options, effectiveRequestBody, resolve, reject, cleanModel);
                } catch (errJson) {
                    reject(new Error('فشل تنفيذ طلب Vertex AI ($300 Credit): ' + errJson.message));
                }
            })
            .catch(function(errAuth) {
                console.error('[Gemini Vertex Error] Could not authenticate with Vertex AI ($300 credit):', errAuth);
                reject(new Error('فشل تسجيل الدخول بـ Vertex AI لرصيد الـ 300 دولار: ' + errAuth.message));
            });
    });
}

/**
 * Call active AI Processing Engine (`Vertex AI` | `Fal.ai OpenRouter` | `Claude Code CLI`)
 * with smart provider-scoped retry & fallback.
 */
async function _callGeminiWithFallback(requestBody, apiKey, preferredModel, statusCallback) {
    var activeEng = _getActiveAnyheroesproProcessingEngine();

    // ── ROUTE 1: Fal.ai Cloud Router (GPT-6.3 Astra, Claude Fable 5.2 / Opus 5.5, Gemini 4 Neon/Carbon/Omni 1.2, Grok, etc.) ──
    if (activeEng === 'fal') {
        var primaryFal = (preferredModel && String(preferredModel).indexOf('/') !== -1)
            ? _normalizeFalModelId(preferredModel)
            : _getSelectedAnyheroesproFalModel();
        var falCandidates = [primaryFal];
        // Add smart intra-family Fal backup models if primary experiences transient 502/503/429
        var falBackup;
        if (/^anthropic\//i.test(primaryFal)) {
            falBackup = (primaryFal === 'anthropic/claude-opus-5.5') ? 'anthropic/claude-sonnet-5.5' : 'anthropic/claude-opus-5.5';
        } else if (/^google\//i.test(primaryFal)) {
            falBackup = (primaryFal === 'google/gemini-4-argon') ? 'google/gemini-3.8-flash' : 'google/gemini-4-argon';
        } else {
            falBackup = (primaryFal === 'openai/gpt-6.3-astra') ? 'openai/gpt-6.2-astra' : 'openai/gpt-6.3-astra';
        }
        if (falCandidates.indexOf(falBackup) === -1) falCandidates.push(falBackup);

        var lastFalErr = null;
        for (var fi = 0; fi < falCandidates.length; fi++) {
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                throw _makeAnyheroesproAbortError();
            }
            var curFalMdl = falCandidates[fi];
            try {
                if (statusCallback && fi > 0) {
                    statusCallback('⚡ [Fal.ai] جاري المحاولة بموديل مساند: ' + curFalMdl + '...');
                }
                return await _callFalOpenRouterRaw(curFalMdl, requestBody, true);
            } catch (fErr) {
                if (_isAnyheroesproAbortError(fErr)) throw _makeAnyheroesproAbortError();
                lastFalErr = fErr;
                if (fErr && fErr.isAuthFatal) throw fErr;
                // If HTTP 400 occurred (e.g. response_format or 32768 token limit rejected by upstream provider),
                // step down cleanly to 16384 first (preserving full single-pass transcripts!), then 8192 if needed.
                if (fErr && fErr.statusCode === 400) {
                    var origMaxOut = Number(requestBody && requestBody.generationConfig && requestBody.generationConfig.maxOutputTokens) || 8192;
                    var fallbackCaps = origMaxOut > 16384 ? [16384, 8192] : [Math.min(origMaxOut, 8192)];
                    for (var fci = 0; fci < fallbackCaps.length; fci++) {
                        try {
                            var safeReqBody = Object.assign({}, requestBody, {
                                generationConfig: Object.assign({}, (requestBody && requestBody.generationConfig) || {}, {
                                    maxOutputTokens: fallbackCaps[fci]
                                })
                            });
                            return await _callFalOpenRouterRaw(curFalMdl, safeReqBody, false);
                        } catch (fErrNoFmt) {
                            if (_isAnyheroesproAbortError(fErrNoFmt)) throw _makeAnyheroesproAbortError();
                            lastFalErr = fErrNoFmt;
                        }
                    }
                }
                // Rate limit / transient gateway backoff on Fal.ai
                if (fErr && (fErr.statusCode === 429 || fErr.statusCode === 502 || fErr.statusCode === 503 || fErr.statusCode === 504 || /429|rate|overloaded/i.test(String(fErr.message || '')))) {
                    if (statusCallback) statusCallback('⚡ [Fal.ai] تهدئة معدل الطلبات والمحاولة بـ ' + curFalMdl + '...');
                    await _abortableSleep(2200);
                    try {
                        return await _callFalOpenRouterRaw(curFalMdl, requestBody, false);
                    } catch (fRetryErr) {
                        if (_isAnyheroesproAbortError(fRetryErr)) throw _makeAnyheroesproAbortError();
                        lastFalErr = fRetryErr;
                    }
                }
            }
        }
        throw lastFalErr || new Error('فشل الاتصال بمشغل Fal.ai OpenRouter');
    }

    // ── ROUTE 2: Claude Code Local CLI ──
    if (activeEng === 'claude_code') {
        var ccModel = _getSelectedAnyheroesproClaudeCodeModel();
        try {
            return await _callClaudeCodeCliRaw(ccModel, requestBody);
        } catch (ccErr) {
            if (_isAnyheroesproAbortError(ccErr)) throw _makeAnyheroesproAbortError();
            await _abortableSleep(1200);
            return await _callClaudeCodeCliRaw('default', requestBody);
        }
    }

    // ── ROUTE 3: Google Cloud Vertex AI (your-gcp-project) ──
    var userVertexModel = _getSelectedAnyheroesproVertexModel();
    var validPrefGemini = (preferredModel && String(preferredModel).indexOf('gemini') !== -1 && String(preferredModel).indexOf('/') === -1)
        ? preferredModel
        : '';
    var firstVertexModel = userVertexModel || validPrefGemini || 'gemini-4-argon';
    var modelsToTry = [firstVertexModel];
    if (validPrefGemini && modelsToTry.indexOf(validPrefGemini) === -1) {
        modelsToTry.push(validPrefGemini);
    }
    for (var j = 0; j < GEMINI_MODELS.length; j++) {
        if (modelsToTry.indexOf(GEMINI_MODELS[j]) === -1) {
            modelsToTry.push(GEMINI_MODELS[j]);
        }
    }

    var lastError = null;
    for (var i = 0; i < modelsToTry.length; i++) {
        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
        }
        var currentModel = modelsToTry[i];
        try {
            console.log('[Gemini] Attempt ' + (i + 1) + '/' + modelsToTry.length + ' using ' + currentModel);
            if (statusCallback && i > 0) {
                statusCallback('جاري المحاولة بنموذج بديل: ' + currentModel + '...');
            }
            return await _callGeminiRaw(currentModel, requestBody, apiKey);
        } catch (err) {
            if (_isAnyheroesproAbortError(err)) {
                throw _makeAnyheroesproAbortError();
            }
            lastError = err;
            console.warn('[Gemini] ' + currentModel + ' failed:', err.message);
            if (err.message && (err.message.indexOf('API_KEY_INVALID') !== -1 ||
                                err.message.indexOf('API key not valid') !== -1 ||
                                err.message.indexOf('PERMISSION_DENIED') !== -1)) {
                throw err;
            }
            if (err.message && (err.message.indexOf('429') !== -1 || err.message.indexOf('RESOURCE_EXHAUSTED') !== -1 || err.message.indexOf('Resource has been exhausted') !== -1)) {
                console.warn('[Gemini] Rate limit hit on ' + currentModel + ', backing off for 3.5s...');
                if (statusCallback) statusCallback('⚡ جاري تهدئة معدل الطلبات والمحاولة بـ ' + currentModel + '...');
                await _abortableSleep(3500);
                try {
                    return await _callGeminiRaw(currentModel, requestBody, apiKey);
                } catch (retryErr) {
                    if (_isAnyheroesproAbortError(retryErr)) throw _makeAnyheroesproAbortError();
                    await _abortableSleep(3500);
                    try {
                        return await _callGeminiRaw(currentModel, requestBody, apiKey);
                    } catch (retryErr2) {
                        if (_isAnyheroesproAbortError(retryErr2)) throw _makeAnyheroesproAbortError();
                        lastError = retryErr2;
                    }
                }
            } else if (i < modelsToTry.length - 1) {
                await _abortableSleep(1000);
            }
        }
    }

    throw lastError || new Error('فشلت جميع نماذج Gemini المتاحة');
}

/**
 * Fix potentially truncated JSON array from Gemini.
 */
function _fixTruncatedJSON(jsonStr) {
    var cleaned = jsonStr.trim();
    if (cleaned.charAt(0) !== '[') {
        var firstBracket = cleaned.indexOf('[');
        if (firstBracket !== -1) {
            cleaned = cleaned.substring(firstBracket);
        } else {
            return jsonStr;
        }
    }

    var openBraces = [];
    var closeBraces = [];
    var inQuote = false;
    var escape = false;
    
    for (var i = 0; i < cleaned.length; i++) {
        var char = cleaned.charAt(i);
        if (escape) {
            escape = false;
            continue;
        }
        if (char === '\\') {
            escape = true;
            continue;
        }
        if (char === '"') {
            inQuote = !inQuote;
            continue;
        }
        if (!inQuote) {
            if (char === '{') {
                openBraces.push(i);
            } else if (char === '}') {
                closeBraces.push(i);
            }
        }
    }

    if (openBraces.length > closeBraces.length) {
        var cutIndex = openBraces[closeBraces.length];
        cleaned = cleaned.substring(0, cutIndex).trim();
        if (cleaned.charAt(cleaned.length - 1) === ',') {
            cleaned = cleaned.substring(0, cleaned.length - 1).trim();
        }
    }
    
    if (cleaned.charAt(cleaned.length - 1) !== ']') {
        cleaned += '\n]';
    }
    
    return cleaned;
}

function _extractJSON(responseText) {
    if (!responseText || typeof responseText !== 'string') return [];
    var cleaned = responseText.trim();
    
    // 1. Remove markdown code blocks if present
    cleaned = cleaned
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .replace(/\r\n/g, '\n')
        .trim();

    cleaned = _fixTruncatedJSON(cleaned);

    // 2. Direct JSON Parse
    try {
        var parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        if (typeof parsed === 'object' && parsed !== null) {
            for (var key in parsed) {
                if (parsed.hasOwnProperty(key) && Array.isArray(parsed[key]) && parsed[key].length > 0) {
                    return parsed[key];
                }
            }
        }
    } catch (e) {}

    // 3. Bracket-bounded JSON Parse
    var firstBracket = cleaned.indexOf('[');
    var lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
        var arrayStr = cleaned.substring(firstBracket, lastBracket + 1);
        try {
            var arr = JSON.parse(arrayStr);
            if (Array.isArray(arr) && arr.length > 0) return arr;
        } catch (e2) {
            arrayStr = arrayStr
                .replace(/,\s*\]/g, ']')
                .replace(/,\s*\}/g, '}')
                .replace(/\n/g, ' ');
            try {
                var arr2 = JSON.parse(arrayStr);
                if (Array.isArray(arr2) && arr2.length > 0) return arr2;
            } catch (e3) {}
        }
    }

    // 4. Regex item-by-item extraction (Ultra-resilient recovery for malformed JSON)
    var items = [];
    var itemRegex = /\{[^{}]*?"text"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"[^{}]*?\}/g;
    var match;
    while ((match = itemRegex.exec(cleaned)) !== null) {
        try {
            var rawItem = match[0];
            // ensure valid JSON syntax
            if (rawItem.indexOf('{') === 0 && rawItem.lastIndexOf('}') === rawItem.length - 1) {
                var parsedObj = JSON.parse(rawItem);
                if (parsedObj && parsedObj.text) items.push(parsedObj);
            }
        } catch(mErr) {}
    }

    if (items.length > 0) {
        console.log('[Gemini] Recovered ' + items.length + ' items via regex fallback');
        return items;
    }

    console.warn('[Gemini] No JSON array found in response. Response snippet:', responseText.substring(0, 300));
    return [];
}

// ═══════════════════════════════════════════════════════════════
// PROFESSIONAL PARALLEL PIPELINE v2 — Retry + Split Architecture
//
// Key improvements over v1:
//  1. 3-ATTEMPT RETRY per chunk with exponential backoff
//  2. AUTO-SPLIT: Failed 80-word chunks get split into 40+40
//  3. SEQUENTIAL FALLBACK: If parallel overwhelms API, switch to sequential
//  4. NO DEEPGRAM RAW FALLBACK unless ALL retries+splits are exhausted
//  5. Audio verification always enabled (removed >200 word skip)
// ═══════════════════════════════════════════════════════════════

var MAX_RETRIES = 2;
var RETRY_DELAYS = [1000, 2000]; // Fast backoff

/**
 * Call Gemini for a single chunk — with direct Audio Verification when audioPath is present.
 * Gemini listens to the actual audio slice, compares it with Deepgram candidate words,
 * fixes any misheard words, preserves English terms in Latin letters, and groups phrases.
 */
async function _callGeminiForChunk(chunk, chunkIndex, apiKey, preferredModel, audioPath, useAudioVerification, globalContext, isWordByWord, isSmartRulesWordByWord, secondaryChunkComparison) {
    var parts = [];
    var tempSlicePath = null;

    // 1. Determine modality FIRST so our prompt is 100% truthful to the active brain (Vertex multimodal vs Fal/Claude text+aligned-ASR)
    var activeProcEng = _getActiveAnyheroesproProcessingEngine();
    var isMultimodalVertexEngine = (activeProcEng === 'vertex');
    if (isMultimodalVertexEngine && audioPath && _fsGm && _fsGm.existsSync(audioPath) && chunk.length > 0) {
        try {
            var chunkStart = (typeof chunk[0].start === 'number') ? chunk[0].start : 0;
            var chunkEnd = (typeof chunk[chunk.length - 1].end === 'number') ? chunk[chunk.length - 1].end : (chunkStart + 5);
            tempSlicePath = await sliceAudio(audioPath, chunkStart, chunkEnd);
            if (_fsGm.existsSync(tempSlicePath)) {
                var audioBuf = _fsGm.readFileSync(tempSlicePath);
                if (audioBuf.length > 100) {
                    parts.push({
                        inlineData: {
                            mimeType: 'audio/mp3',
                            data: audioBuf.toString('base64')
                        }
                    });
                    console.log('[Chunk ' + chunkIndex + '] 🎧 Attached audio slice (' + chunkStart.toFixed(2) + 's - ' + chunkEnd.toFixed(2) + 's):', (audioBuf.length / 1024).toFixed(1), 'KB');
                }
            }
        } catch (sliceErr) {
            console.warn('[Chunk ' + chunkIndex + '] Audio slice skipped, using aligned dual-ASR text:', sliceErr.message);
        }
    }
    var audioActuallyAttached = (parts.length > 0);

    // 2. Build input word array using TRUE GLOBAL IDs + per-word aligned Secondary ASR (`Deepgram Nova-3`) + Consensus Lock flag
    var wordsWithIds = chunk.map(function(w, idx) {
        var gid = (typeof w.globalId === 'number') ? w.globalId : ((typeof w.id === 'number') ? w.id : idx);
        var primaryTok = w.originalWord || w.text || w.word || '';
        var entry = {
            id: gid,
            word: primaryTok,
            start: w.start,
            end: w.end
        };
        if (w.alignedSecondaryWord && String(w.alignedSecondaryWord).trim() && w.alignedSecondaryWord !== primaryTok) {
            entry.deepgram_word = w.alignedSecondaryWord;
        }
        if (w.consensusLocked === true) {
            entry.consensus = true;
        }
        return entry;
    });

    var minChunkId = wordsWithIds.length > 0 ? wordsWithIds[0].id : 0;
    var maxChunkId = wordsWithIds.length > 0 ? wordsWithIds[wordsWithIds.length - 1].id : 0;

    var contextHeader = '';
    if (globalContext && typeof globalContext === 'string' && globalContext.trim()) {
        contextHeader = '📖 السياق العام الكامل لموضوع الفيديو (للفهم الدلالي فقط — ممنوع نسخ كلمات خارج هذا المقطع):\n"' + globalContext.substring(0, 1200) + '"\n\n';
    }
    if (secondaryChunkComparison && (secondaryChunkComparison.prevContext || secondaryChunkComparison.nextContext)) {
        contextHeader += '🧭 سياق الجمل المجاورة (للفهم اللغوي فقط — ممنوع منعاً باتاً إدراج أي كلمة منها في مخرجات JSON لهذا المقطع!):\n';
        if (secondaryChunkComparison.prevContext) {
            contextHeader += '- ما سبق هذا المقطع مباشرة: "' + secondaryChunkComparison.prevContext + '"\n';
        }
        if (secondaryChunkComparison.nextContext) {
            contextHeader += '- ما يلي هذا المقطع مباشرة: "' + secondaryChunkComparison.nextContext + '"\n';
        }
        contextHeader += '\n';
    }

    var dualCompareAppendix = '';
    if (secondaryChunkComparison && secondaryChunkComparison.hasAlignedSecondary) {
        var secEngineTitle = secondaryChunkComparison.engineLabel || 'Deepgram Nova-3';
        var priEngineTitle = secondaryChunkComparison.primaryLabel || 'Scribe v2';
        if (audioActuallyAttached) {
            dualCompareAppendix =
                '\n\n⚖️ [وضع التحكيم الصوتي المزدوج المتوازي (' + priEngineTitle + ' + ' + secEngineTitle + ' + الاستماع المباشر للصوت)]:\n' +
                '- كل عنصر في المصفوفة أعلاه يحمل معرفه العالمي الثابت `id` (من ' + minChunkId + ' إلى ' + maxChunkId + ') وكلمة `' + priEngineTitle + '` في حقل `word`.\n' +
                '- إذا اختلف محرك `' + secEngineTitle + '` في كلمة، ستجد قراءته في حقل `deepgram_word` لنفس الـ `id`، وإذا اتفق المحركان تماماً ستجد `"consensus": true`.\n' +
                '- استمع للمقطع الصوتي المرفق واحسم أي خلاف بين `word` و `deepgram_word` لصالح النطق الحقيقي في الصوت حرفياً (Verbatim Lock — ممنوع المرادفات أو التفصيح مثل مبسوط->فخور أو بسطنا->مبسطانا أو وسعداء->وسعيد).\n' +
                '- التزم حصرياً بالمعرفات الموجودة في هذا المقطع فقط (`id` من ' + minChunkId + ' إلى ' + maxChunkId + ') ولا تضف أي كلمات من المقاطع المجاورة!';
        } else {
            dualCompareAppendix =
                '\n\n⚖️ [وضع التحكيم اللغوي المزدوج الدقيق بين محركي الصوت (' + priEngineTitle + ' + ' + secEngineTitle + ')]:\n' +
                '- كل عنصر في المصفوفة أعلاه يحمل معرفه العالمي الثابت `id` (من ' + minChunkId + ' إلى ' + maxChunkId + ') وقراءة المحرك الأول (`' + priEngineTitle + '`) في حقل `word`.\n' +
                '- عند وجود اختلاف صوتي مع المحرك الثاني (`' + secEngineTitle + '`) يظهر لك في حقل `deepgram_word` لنفس الكلمة، وعند اتفاق المحركين يظهر `"consensus": true`.\n' +
                '- 🔒 قاعدة إجماع المحركين (Consensus Verbatim Lock): إذا كانت الكلمة تحمل `"consensus": true` فالمحركان الصوتيّان سمعا نفس اللفظ؛ يُمنع منعاً باتاً استبدالها بمرادف أو تغيير صيغتها (مثل مبسوط->فخور، بسطنا->مبسطانا، وسعداء->وسعيد، لخدمات طبية->للخدمات الطبية). يُسمح فقط بضبط الهمزات/التاء المربوطة، أو كتابة اللفظ الإنجليزي بحروف لاتينية، أو دمج الكيانات وحروف الجر حسب القواعد الذهبية.\n' +
                '- عند وجود `deepgram_word` مختلف عن `word`، اختر القراءة الأدق نحوياً وسياقياً بالعامية المصرية والمصطلحات الطبية/الإنجليزية.\n' +
                '- ⛔ قيد حدود المقطع الصارم: أخرج فقط العناصر التي تغطي المعرفات (`' + minChunkId + '` إلى `' + maxChunkId + '`) دون تكرار أو حشو أي كلمة من السياق المجاور!';
        }
    }

    var isFalSinglePassFull = (activeProcEng === 'fal') && (!secondaryChunkComparison || (!secondaryChunkComparison.prevContext && !secondaryChunkComparison.nextContext));
    var promptIntro = audioActuallyAttached
        ? 'مصفوفة الكلمات للمعالجة والمطابقة بالصوت المرفق في هذا المقطع (استخدم نفس أرقام `id` العالمية كما هي):\n'
        : (isFalSinglePassFull
            ? '👑 [وضع الدفعة الواحدة الشاملة بدون تجزئة عبر Fal.ai — السياق الكامل للحوار من أول كلمة لآخر كلمة]:\nأمامك الحوار الكامل المترابط للفيديو بالكامل في مصفوفة واحدة غير مجزأة (`id` من ' + minChunkId + ' إلى ' + maxChunkId + '). افهم ترابط الجمل والمتحدثين والكيانات والأرقام من البداية للنهاية وأخرج جميع المعرفات كاملة 100% بدون إسقاط أي كلمة وبدون أي خلط:\n'
            : 'مصفوفة الكلمات المحاذاة للمعالجة والتحكيم في هذا المقطع (استخدم نفس أرقام `id` العالمية كما هي من ' + minChunkId + ' إلى ' + maxChunkId + '):\n');
    var userPrompt = contextHeader + promptIntro + JSON.stringify(wordsWithIds) + dualCompareAppendix;
    var sysRules = isWordByWord ? _getWordByWordSystemRules() : (isSmartRulesWordByWord ? _getSmartRulesWordByWordSystemRules() : _getSystemRules());

    parts.push({ text: userPrompt });

    var requestBody = {
        systemInstruction: {
            parts: [{ text: sysRules }]
        },
        contents: [{ role: 'user', parts: parts }],
        generationConfig: {
            temperature: 0.0,
            maxOutputTokens: (activeProcEng === 'fal') ? 32768 : 8192,
            responseMimeType: "application/json"
        }
    };

    var responseText;
    try {
        responseText = await _callGeminiWithFallback(requestBody, apiKey, preferredModel, null);
    } finally {
        // Clean up temporary audio slice
        if (tempSlicePath && _fsGm && _fsGm.existsSync(tempSlicePath)) {
            try { _fsGm.unlinkSync(tempSlicePath); } catch(e) {}
        }
    }

    var correctedWords = _extractJSON(responseText);

    if (!correctedWords || correctedWords.length === 0) {
        throw new Error('Gemini returned empty result for chunk ' + chunkIndex);
    }

    return correctedWords;
}

/**
 * Process a single chunk with RETRY + SPLIT fallback and 1-to-1 Word-by-Word protection.
 */
async function _processChunk(chunk, chunkIndex, apiKey, preferredModel, audioPath, useAudioVerification, globalContext, isWordByWord, isSmartRulesWordByWord, secondaryChunkComparison) {

    // ── Attempt 1-3: Full chunk with retry ──
    for (var attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
            if (attempt > 0) {
                console.log('[Chunk ' + chunkIndex + '] Retry ' + (attempt + 1) + '/' + MAX_RETRIES + '...');
                await new Promise(function(r) { setTimeout(r, RETRY_DELAYS[attempt - 1] || 2000); });
            }
            var words = await _callGeminiForChunk(chunk, chunkIndex, apiKey, preferredModel, audioPath, useAudioVerification, globalContext, isWordByWord, isSmartRulesWordByWord, secondaryChunkComparison);
            
            if (isWordByWord) {
                var mapped = [];
                for (var w = 0; w < chunk.length; w++) {
                    var rawWord = chunk[w];
                    var matched = null;
                    for (var m = 0; m < words.length; m++) {
                        var rId = (typeof words[m].id === 'number') ? words[m].id : parseInt(words[m].id, 10);
                        if (rId === w) {
                            matched = words[m];
                            break;
                        }
                        if (Array.isArray(words[m].ids) && words[m].ids.indexOf(w) !== -1) {
                            if (words[m].ids[0] === w) {
                                matched = words[m];
                            } else {
                                matched = { __absorbedIntoPrev: true };
                            }
                            break;
                        }
                    }
                    if (matched && matched.__absorbedIntoPrev) {
                        if (mapped.length > 0) {
                            mapped[mapped.length - 1].end = Math.max(mapped[mapped.length - 1].end, rawWord.end);
                            mapped[mapped.length - 1].words.push(rawWord);
                        }
                        continue;
                    }
                    var rawTokenText = (rawWord.text || rawWord.word || '').trim();
                    if (!matched && mapped.length > 0 && rawTokenText) {
                        var prevMapped = mapped[mapped.length - 1];
                        var prevNormTokens = _normalizeArabicToken(prevMapped.text || '').split(/\s+/).filter(Boolean);
                        var rawNorm = _normalizeArabicToken(rawTokenText);
                        if (rawNorm && prevNormTokens.length > 1 && prevNormTokens[prevNormTokens.length - 1] === rawNorm) {
                            prevMapped.end = Math.max(prevMapped.end, rawWord.end);
                            prevMapped.words.push(rawWord);
                            continue;
                        }
                    }
                    var correctedText = matched && matched.text ? matched.text.trim() : rawTokenText;
                    correctedText = _cleanRepeatedWords(_enforceEnglishLatinDictionary(correctedText));
                    var isImp = matched ? (matched.important === true) : _isImportantTerm(correctedText);
                    mapped.push({
                        id: rawWord.id !== undefined ? rawWord.id : w,
                        text: correctedText,
                        start: rawWord.start,
                        end: rawWord.end,
                        important: isImp,
                        words: [rawWord]
                    });
                }
                return { success: true, words: mapped, tier: 'gemini-word-by-word' };
            }

            return { success: true, words: words, tier: isSmartRulesWordByWord ? 'gemini-smart-rules' : 'gemini' };
        } catch(e) {
            if (_isAnyheroesproAbortError(e)) {
                throw _makeAnyheroesproAbortError();
            }
            console.warn('[Chunk ' + chunkIndex + '] Attempt ' + (attempt + 1) + ' failed:', e.message);
        }
    }

    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
        throw _makeAnyheroesproAbortError();
    }

    // ── Word-by-Word Fallback: 100% Word Retention Guaranteed ──
    if (isWordByWord) {
        var rawMapped = chunk.map(function(w, idx) {
            var txt = _enforceEnglishLatinDictionary((w.text || w.word || '').trim());
            return {
                id: w.id !== undefined ? w.id : idx,
                text: txt,
                start: w.start,
                end: w.end,
                important: _isImportantTerm(txt),
                words: [w]
            };
        });
        return { success: false, words: rawMapped, tier: 'deepgram-dictionary-fallback' };
    }

    // ── Attempt 4: SPLIT chunk in half and retry each half (Phrase mode) ──
    if (chunk.length > 30) {
        console.log('[Chunk ' + chunkIndex + '] Splitting ' + chunk.length + ' words into 2 halves...');
        var mid = Math.ceil(chunk.length / 2);
        var half1 = chunk.slice(0, mid);
        var half2 = chunk.slice(mid);
        var result1 = [], result2 = [];

        try {
            result1 = await _callGeminiForChunk(half1, chunkIndex + 'a', apiKey, preferredModel, audioPath, useAudioVerification, globalContext, false);
        } catch(e1) {
            result1 = half1.map(function(w, idx) {
                return { text: w.text || w.word, start: w.start, end: w.end, ids: [idx], important: false };
            });
        }

        await new Promise(function(r) { setTimeout(r, 1000); });

        try {
            result2 = await _callGeminiForChunk(half2, chunkIndex + 'b', apiKey, preferredModel, audioPath, useAudioVerification, globalContext, false);
            for (var ri = 0; ri < result2.length; ri++) {
                if (result2[ri].ids && Array.isArray(result2[ri].ids)) {
                    result2[ri].ids = result2[ri].ids.map(function(id) { return id + mid; });
                }
            }
        } catch(e2) {
            result2 = half2.map(function(w, idx) {
                return { text: w.text || w.word, start: w.start, end: w.end, ids: [idx + mid], important: false };
            });
        }

        var combined = result1.concat(result2);
        if (combined.length > 0) {
            return { success: true, words: combined, tier: 'gemini-split' };
        }
    }

    // ── LAST RESORT: Raw Deepgram tokens ──
    var rawWords = chunk.map(function(w, idx) {
        var t = _enforceEnglishLatinDictionary((w.text || w.word || '').trim());
        return { text: t, start: w.start, end: w.end, ids: [idx], important: _isImportantTerm(t) };
    });
    return { success: false, words: rawWords, tier: 'deepgram-raw' };
}

var ALLOWED_REPEATS = [
    'كده كده', 'كده وكده', 'حبه حبه', 'حبة حبة', 'واحدة واحدة',
    'شوية شوية', 'شوي شوي', 'دقيقة دقيقة', 'يوم يوم', 'سنة سنة',
    'أول بأول', 'اول باول', 'خطوة خطوة', 'شوي شوية',
    'جدا جدا', 'جداً جداً', 'كتير كتير', 'أوي أوي', 'اوي اوي', 'قوي قوي', 'خالص خالص', 'بجد بجد'
];

/**
 * Remove accidental repeated words or phrases generated by LLM hallucinations
 * (e.g. "Best Solution Best Solution" -> "Best Solution", "في في" -> "في")
 * while preserving legitimate Egyptian colloquial idioms (like "كده كده", "حبه حبه").
 */
function _cleanRepeatedWords(text) {
    if (!text || typeof text !== 'string') return text;
    var trimmed = _anyheroesproCollapseStutterPhrase(text);
    if (!trimmed) return trimmed;

    // Check if the whole string is an allowed colloquial repeat
    for (var a = 0; a < ALLOWED_REPEATS.length; a++) {
        if (trimmed === ALLOWED_REPEATS[a]) return trimmed;
    }

    // 1. Remove immediate duplicate single words (e.g. "في في" -> "في", "Process Process" -> "Process")
    var cleaned = trimmed.replace(/(^|[^\p{L}\p{N}_])([\p{L}\p{N}_]+)\s+\2(?=[^\p{L}\p{N}_]|$)/gui, function(match, prefix, word) {
        var candidate = (word + ' ' + word).trim();
        for (var a = 0; a < ALLOWED_REPEATS.length; a++) {
            if (candidate === ALLOWED_REPEATS[a]) return match;
        }
        return (prefix || '') + word;
    });

    // 2. Remove immediate duplicate 2-word or 3-word phrases:
    // e.g. "Best Solution Best Solution" -> "Best Solution", "البيس سلوشن البيس سلوشن" -> "البيس سلوشن"
    cleaned = cleaned.replace(/(^|[^\p{L}\p{N}_])([\p{L}\p{N}_]+(?:\s+[\p{L}\p{N}_]+){1,2})\s+\2(?=[^\p{L}\p{N}_]|$)/gui, function(match, prefix, phrase) {
        var trimmedPhrase = phrase.trim();
        for (var a = 0; a < ALLOWED_REPEATS.length; a++) {
            if (trimmedPhrase === ALLOWED_REPEATS[a]) return match;
        }
        return (prefix || '') + phrase;
    });

    return cleaned.trim();
}

/**
 * Lock timestamps from Gemini output back to Deepgram physical anchors.
 * ZERO-WORD-DROP & ZERO-HALLUCINATION GUARANTEE:
 * 1. Strictly prevents duplicate claiming of token IDs (no repeated phrases).
 * 2. Completely discards hallucinated/phantom items that claim no valid input IDs.
 * 3. Preserves 100% of spoken words with microsecond precision.
 */
function _lockTimestamps(correctedWords, chunk) {
    if (!chunk || chunk.length === 0) return correctedWords || [];
    if (!correctedWords || correctedWords.length === 0) {
        return chunk.map(function(w, idx) {
            var gid0 = (typeof w.globalId === 'number') ? w.globalId : ((typeof w.id === 'number') ? w.id : idx);
            return { text: w.text || w.word, start: w.start, end: w.end, ids: [gid0], important: Boolean(w.important) };
        });
    }

    // Build bidirectional mapping between globalId and chunk-local index (0..chunk.length-1)
    var globalToLocal = {};
    var localToGlobal = [];
    for (var ci = 0; ci < chunk.length; ci++) {
        var cwObj = chunk[ci] || {};
        var gVal = (typeof cwObj.globalId === 'number') ? cwObj.globalId : ((typeof cwObj.id === 'number') ? cwObj.id : ci);
        globalToLocal[gVal] = ci;
        localToGlobal.push(gVal);
    }

    // Auto-detect whether model returned true global IDs (default) or 0-based local chunk IDs
    var matchedAnyGlobal = false;
    for (var chk = 0; chk < correctedWords.length; chk++) {
        var chkItem = correctedWords[chk];
        var rawIds = Array.isArray(chkItem && chkItem.ids)
            ? chkItem.ids
            : ((chkItem && chkItem.id !== undefined) ? [chkItem.id] : []);
        for (var rk = 0; rk < rawIds.length; rk++) {
            var numVal = parseInt(rawIds[rk], 10);
            if (!isNaN(numVal) && Object.prototype.hasOwnProperty.call(globalToLocal, numVal)) {
                matchedAnyGlobal = true;
                break;
            }
        }
        if (matchedAnyGlobal) break;
    }

    var coveredLocal = {};
    var positionedItems = [];

    for (var cw = 0; cw < correctedWords.length; cw++) {
        var cItem = Object.assign({}, correctedWords[cw]);
        var ids = Array.isArray(cItem.ids) ? cItem.ids : (cItem.id !== undefined ? [cItem.id] : []);
        var validLocal = [];

        for (var k = 0; k < ids.length; k++) {
            var idNum = parseInt(ids[k], 10);
            if (isNaN(idNum)) continue;
            var localIdx = -1;
            if (matchedAnyGlobal && Object.prototype.hasOwnProperty.call(globalToLocal, idNum)) {
                localIdx = globalToLocal[idNum];
            } else if (!matchedAnyGlobal && idNum >= 0 && idNum < chunk.length) {
                localIdx = idNum;
            }
            if (localIdx >= 0 && localIdx < chunk.length && !coveredLocal[localIdx]) {
                validLocal.push(localIdx);
                coveredLocal[localIdx] = true;
            }
        }

        if (validLocal.length > 0) {
            validLocal.sort(function(a, b) { return a - b; });
            var localClusters = [];
            var curLocalCluster = [validLocal[0]];
            for (var vli = 1; vli < validLocal.length; vli++) {
                var prevLi = validLocal[vli - 1];
                var curLi = validLocal[vli];
                var interTokenGap = (Number(chunk[curLi].start) || 0) - (Number(chunk[prevLi].end) || 0);
                if (interTokenGap > 1.25) {
                    localClusters.push(curLocalCluster);
                    curLocalCluster = [curLi];
                } else {
                    curLocalCluster.push(curLi);
                }
            }
            localClusters.push(curLocalCluster);

            var fLocalAll = validLocal[0];
            var lLocalAll = validLocal[validLocal.length - 1];
            var totalSpanSec = (Number(chunk[lLocalAll].end) || 0) - (Number(chunk[fLocalAll].start) || 0);
            var maxAllowedCueSpanSec = Math.max(4.5, validLocal.length * 1.4);

            if (localClusters.length > 1 || totalSpanSec > maxAllowedCueSpanSec) {
                console.warn('[anyheroespro Cross-Gap Lock] Split LLM cue ("' + (cItem.text || '') + '") spanning ' + totalSpanSec.toFixed(2) + 's across ' + localClusters.length + ' cluster(s).');
                for (var lci = 0; lci < localClusters.length; lci++) {
                    var subLocals = localClusters[lci];
                    var subF = subLocals[0];
                    var subL = subLocals[subLocals.length - 1];
                    var subIds = subLocals.map(function (li) { return localToGlobal[li]; });
                    var subText = _cleanRepeatedWords(subLocals.map(function (li) {
                        return String(chunk[li].text || chunk[li].word || '').trim();
                    }).filter(Boolean).join(' '));
                    if (!subText) continue;
                    positionedItems.push({
                        text: subText,
                        start: chunk[subF].start,
                        end: chunk[subL].end,
                        firstLocal: subF,
                        lastLocal: subL,
                        ids: subIds,
                        firstId: subIds[0],
                        lastId: subIds[subIds.length - 1],
                        important: !!cItem.important,
                        speaker: cItem.speaker
                    });
                }
            } else {
                var fLocal = fLocalAll;
                var lLocal = lLocalAll;
                cItem.start = chunk[fLocal].start;
                cItem.end = chunk[lLocal].end;
                cItem.firstLocal = fLocal;
                cItem.lastLocal = lLocal;
                cItem.ids = validLocal.map(function (li) { return localToGlobal[li]; });
                cItem.firstId = cItem.ids[0];
                cItem.lastId = cItem.ids[cItem.ids.length - 1];

                var candidateText = String(cItem.text || '')
                    .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
                    .trim();

                if (/\[يُراجع\s*سمعياً\]/.test(candidateText)) {
                    candidateText = candidateText.replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
                    cItem.auditoryReviewRequired = true;
                    cItem.reviewTag = '[يُراجع سمعياً]';
                }
                if (/\[الاسم\s*يُراجع\]/.test(candidateText)) {
                    candidateText = candidateText.replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
                    cItem.nameReviewRequired = true;
                    cItem.nameReviewTag = '[الاسم يُراجع]';
                }

                candidateText = _cleanRepeatedWords(candidateText);

                // 🛡️ ANTI-STUFFING GUARD: Reject neighbor-chunk sentence stuffing (e.g. 5+ words crammed into 1 ID -> 55ms slices!)
                var outWordsArr = candidateText ? candidateText.split(/\s+/).filter(Boolean) : [];
                var maxAllowedWordsForSpan = Math.max(validLocal.length * 2 + 1, validLocal.length + 2);
                if (outWordsArr.length > maxAllowedWordsForSpan) {
                    var fallbackSpoken = validLocal.map(function (li) {
                        return String(chunk[li].text || chunk[li].word || '').trim();
                    }).filter(Boolean).join(' ');
                    console.warn('[anyheroespro Anti-Stuffing] Rejected stuffed LLM phrase ("' + candidateText + '" for ' + validLocal.length + ' IDs) -> restored spoken "' + fallbackSpoken + '"');
                    candidateText = _cleanRepeatedWords(fallbackSpoken);
                }

                cItem.text = candidateText;
                positionedItems.push(cItem);
            }
        } else {
            console.warn('[Gemini Anti-Hallucination] Discarding ghost/duplicate item with no valid unclaimed tokens:', cItem.text);
        }
    }

    // Zero-Word-Drop Reconciliation: find any omitted local indices and re-inject them with their TRUE globalId!
    var finalReconciled = [];
    var currentItemIdx = 0;

    for (var i = 0; i < chunk.length; i++) {
        if (!coveredLocal[i]) {
            var missingWord = chunk[i];
            var missingGid = localToGlobal[i];
            var rawText = (missingWord.text || missingWord.word || '').trim();
            var rawNorm = _normalizeArabicToken(rawText);
            var absorbedByAdjacent = false;

            if (rawNorm) {
                for (var pIdx = 0; pIdx < positionedItems.length; pIdx++) {
                    var pItem = positionedItems[pIdx];
                    var nearBefore = (pItem.lastLocal !== undefined && i >= pItem.lastLocal && (i - pItem.lastLocal) <= 2);
                    var nearAfter = (pItem.firstLocal !== undefined && i <= pItem.firstLocal && (pItem.firstLocal - i) <= 2);
                    var insideSpan = (pItem.firstLocal !== undefined && pItem.lastLocal !== undefined && i >= pItem.firstLocal && i <= pItem.lastLocal);
                    var timeGapBefore = (Number(missingWord.start) || 0) - (Number(pItem.end) || 0);
                    var timeGapAfter = (Number(pItem.start) || 0) - (Number(missingWord.end) || 0);
                    var contiguousTime = (timeGapBefore <= 1.25 && timeGapAfter <= 1.25);
                    if (contiguousTime && (nearBefore || nearAfter || insideSpan)) {
                        var pNormWords = _normalizeArabicToken(pItem.text || '').split(/\s+/).filter(Boolean);
                        if (pNormWords.indexOf(rawNorm) !== -1) {
                            coveredLocal[i] = true;
                            if (pItem.ids.indexOf(missingGid) === -1) pItem.ids.push(missingGid);
                            pItem.ids.sort(function (a, b) { return a - b; });
                            pItem.firstLocal = Math.min(pItem.firstLocal, i);
                            pItem.lastLocal = Math.max(pItem.lastLocal, i);
                            pItem.firstId = pItem.ids[0];
                            pItem.lastId = pItem.ids[pItem.ids.length - 1];
                            pItem.start = Math.min(pItem.start, missingWord.start);
                            pItem.end = Math.max(pItem.end, missingWord.end);
                            absorbedByAdjacent = true;
                            break;
                        }
                    }
                }
            }

            if (!absorbedByAdjacent) {
                finalReconciled.push({
                    text: _cleanRepeatedWords(rawText),
                    start: missingWord.start,
                    end: missingWord.end,
                    ids: [missingGid],
                    important: Boolean(missingWord.important),
                    words: null,
                    firstLocal: i,
                    firstId: missingGid
                });
            }
        }
        if (coveredLocal[i]) {
            while (currentItemIdx < positionedItems.length && positionedItems[currentItemIdx].firstLocal <= i) {
                var item = positionedItems[currentItemIdx];
                if (finalReconciled.indexOf(item) === -1) {
                    finalReconciled.push(item);
                }
                currentItemIdx++;
            }
        }
    }

    while (currentItemIdx < positionedItems.length) {
        var remItem = positionedItems[currentItemIdx];
        if (finalReconciled.indexOf(remItem) === -1) {
            finalReconciled.push(remItem);
        }
        currentItemIdx++;
    }

    for (var cl = 0; cl < finalReconciled.length; cl++) {
        delete finalReconciled[cl].firstLocal;
        delete finalReconciled[cl].lastLocal;
    }

    // Sort strictly by start time
    finalReconciled.sort(function(a, b) {
        return a.start - b.start;
    });

    return _deduplicateCaptionSequence(finalReconciled);
}

/**
 * 🛡️ ANTI-REPETITION SEQUENCE DEDUPLICATOR
 * Removes adjacent duplicate cues and boundary-overlap word repetitions caused by
 * multi-engine merging or chunk boundary splits while preserving ALLOWED_REPEATS.
 */
function _deduplicateCaptionSequence(cues) {
    if (!Array.isArray(cues) || cues.length === 0) return cues || [];
    var out = [];
    for (var i = 0; i < cues.length; i++) {
        var cur = cues[i];
        if (!cur) continue;
        var curText = _cleanRepeatedWords(String(cur.text || '').trim());
        if (!curText) continue;
        cur.text = curText;

        if (out.length > 0) {
            var prev = out[out.length - 1];
            var prevText = String(prev.text || '').trim();
            var gap = (typeof cur.start === 'number' && typeof prev.end === 'number') ? (cur.start - prev.end) : 0;

            if (gap < 0.65) {
                var curNorm = _normalizeArabicToken(curText);
                var prevNorm = _normalizeArabicToken(prevText);
                var combinedAllowed = false;
                for (var al = 0; al < ALLOWED_REPEATS.length; al++) {
                    var alNorm = _normalizeArabicToken(ALLOWED_REPEATS[al]);
                    if (alNorm && (curNorm === alNorm || (prevNorm + ' ' + curNorm) === alNorm)) {
                        combinedAllowed = true;
                        break;
                    }
                }

                if (!combinedAllowed && curNorm && prevNorm) {
                    // Case 1: Exact duplicate cue
                    if (curNorm === prevNorm) {
                        prev.end = Math.max(prev.end || 0, cur.end || 0);
                        prev.important = !!(prev.important || cur.important);
                        continue;
                    }
                    var prevWords = prevText.split(/\s+/).filter(Boolean);
                    var curWords = curText.split(/\s+/).filter(Boolean);
                    var prevNormWords = prevNorm.split(/\s+/).filter(Boolean);
                    var curNormWords = curNorm.split(/\s+/).filter(Boolean);

                    if (prevNormWords.length > 0 && curNormWords.length > 0) {
                        var lastPrevNorm = prevNormWords[prevNormWords.length - 1];
                        var firstCurNorm = curNormWords[0];

                        // Case 2: Previous cue ends with the exact word that Current cue starts with (e.g. "في العيادة" followed by "العيادة")
                        if (lastPrevNorm && lastPrevNorm === firstCurNorm) {
                            if (curNormWords.length === 1 && prevNormWords.length >= 1) {
                                prev.end = Math.max(prev.end || 0, cur.end || 0);
                                prev.important = !!(prev.important || cur.important);
                                continue;
                            } else if (prevNormWords.length === 1 && curNormWords.length > 1) {
                                cur.start = Math.min(prev.start || 0, cur.start || 0);
                                cur.important = !!(prev.important || cur.important);
                                out[out.length - 1] = cur;
                                continue;
                            } else if (curWords.length > 1) {
                                curWords.shift();
                                cur.text = curWords.join(' ').trim();
                                if (!cur.text) continue;
                            }
                        }
                    }
                }
            }
        }
        out.push(cur);
    }
    return out;
}

/**
 * 🔤 Franco-Arabic to Egyptian Colloquial Arabic Converter
 * Intelligently converts chat/franco transliterated Arabic into authentic Egyptian Arabic script.
 * Preserves genuine English technical, medical, and brand terms.
 */
function _convertFrancoToArabic(token) {
    if (!token || typeof token !== 'string') return token;
    var t = token.trim();
    if (!t) return t;

    var lower = t.toLowerCase().replace(/^[^\w\u0600-\u06FF]+|[^\w\u0600-\u06FF]+$/g, '');

    var francoMap = {
        'ezay': 'إزاي', 'ezzay': 'إزاي', 'izay': 'إزاي', 'ezayak': 'إزيك', 'ezayek': 'إزيك',
        'keda': 'كده', 'kedah': 'كده',
        '3ayez': 'عايز', '3awez': 'عايز', 'awez': 'عايز', 'ayez': 'عايز', '3ayza': 'عايزة',
        'elly': 'اللي', 'elli': 'اللي', 'ely': 'اللي',
        'delwa2ty': 'دلوقتي', 'delwaty': 'دلوقتي', 'delwa2ti': 'دلوقتي', 'delwati': 'دلوقتي',
        'eh': 'إيه', 'eeh': 'إيه',
        'e7na': 'إحنا', 'ehna': 'إحنا',
        'shokran': 'شكراً', 'shukran': 'شكراً',
        '3la': 'على', 'ala': 'على',
        'msh': 'مش', 'mesh': 'مش',
        'feen': 'فين', 'fein': 'فين',
        'leh': 'ليه', 'leih': 'ليه',
        '7aga': 'حاجة', 'haga': 'حاجة',
        'tab': 'طيب', 'tayeb': 'طيب',
        'aslan': 'أصلاً', 'tab3an': 'طبعاً',
        '3ashan': 'عشان', 'ashan': 'عشان',
        'faker': 'فاكر', 'fakreen': 'فاكرين',
        'ya': 'يا', 'kol': 'كل', 'sana': 'سنة',
        'wenta': 'وانت', 'wenti': 'وانتي',
        'bass': 'بس', 'bas': 'بس',
        'keteer': 'كتير', 'kteer': 'كتير',
        'ahlan': 'أهلاً', 'marhaba': 'مرحباً',
        'salam': 'سلام',
        'inshallah': 'إن شاء الله', 'isa': 'إن شاء الله',
        'alhamdulillah': 'الحمد لله', 'mashallah': 'ما شاء الله'
    };

    if (francoMap.hasOwnProperty(lower)) {
        return francoMap[lower];
    }
    return t;
}

// Match spelling variants without allowing a synonym or unspoken addition.
function _anyheroesproVerbatimKey(text) {
    return _anyheroesproArabicBare(text).replace(/ة/g, 'ه').replace(/ى/g, 'ي')
        // Keep signs and decimal separators (including a leading .5); ignore sentence punctuation.
        .replace(/[.,،](?![0-9٠-٩])|[؛؟!?:"'«»()\[\]\u2066-\u2069\u200E\u200F]/g, '').replace(/٪/g, '%').toLowerCase().trim();
}

function anyheroesproVerbatimTokenLock(spoken, proposed, secondaryHeard) {
    var raw = String(spoken || '').trim(), candidate = String(proposed || '').trim();
    if (!raw || !candidate) return raw;
    var key = _anyheroesproVerbatimKey(candidate);
    if (_anyheroesproVerbatimKey(_anyheroesproCollapseIntraWordStutter(raw)) === key) return candidate;
    var ruled = _sanitizeTextWithGoldenRules(raw);
    if (_anyheroesproVerbatimKey(ruled) === key || (secondaryHeard || []).map(_anyheroesproVerbatimKey).indexOf(key) !== -1) return candidate;
    return ruled || raw;
}

// Only the nearest reading at the same time can corroborate a proposed correction.
function _anyheroesproAlignedReadings(words, secondary) {
    var byTime = (Array.isArray(secondary) ? secondary : []).filter(Boolean).map(function (w) {
        return { mid: (Number(w.start) + Number(w.end === undefined ? w.start : w.end)) / 2, text: w.word || w.text || '' };
    }).filter(function (w) { return isFinite(w.mid); }).sort(function (a, b) { return a.mid - b.mid; });
    var cursor = 0;
    return words.map(function (w) {
        if (!w) return '';
        if (w.alignedSecondaryWord) return w.alignedSecondaryWord;
        var start = Number(w.start), end = Number(w.end), mid = (start + end) / 2;
        while (cursor + 1 < byTime.length && Math.abs(byTime[cursor + 1].mid - mid) < Math.abs(byTime[cursor].mid - mid)) cursor++;
        var alt = byTime[cursor];
        return alt && alt.mid >= start - 0.08 && alt.mid <= end + 0.08 ? alt.text : '';
    });
}

function _anyheroesproLockCaptionItems(items, words, secondary) {
    var aligned = _anyheroesproAlignedReadings(words, secondary);
    return items.map(function (item) {
        var ids = Array.isArray(item.ids) ? item.ids : [item.id];
        if (!ids.length || !ids.every(function (i) { return !!words[i]; })) return item;
        var raw = ids.map(function (i) { return words[i].originalWord || words[i].text || words[i].word; });
        var tokens = String(item.text || '').trim().split(/\s+/);
        var ruled = _sanitizeTextWithGoldenRules(raw.join(' '));
        if (_anyheroesproVerbatimKey(ruled) === _anyheroesproVerbatimKey(item.text)) return item;
        var fixed = raw.map(function (token, k) {
            var alt = aligned[ids[k]];
            var proposed = tokens.length === raw.length ? tokens[k] : (alt && tokens.indexOf(alt) !== -1 ? alt : token);
            return anyheroesproVerbatimTokenLock(token, proposed, alt ? [alt] : []);
        }).join(' ');
        return fixed === item.text ? item : Object.assign({}, item, { text: fixed, verbatimLocked: true });
    });
}

// Pre-montage only: the original timed ASR track is authoritative, not an edited storyline.
function anyheroesproEnsureSpokenWordCoverage(captions, spokenWords, opts) {
    var words = Array.isArray(spokenWords) ? spokenWords : [];
    var caps = (captions || []).filter(Boolean).map(function (c) { return Object.assign({}, c); });
    caps.sort(function (a, b) { return a.start - b.start; });
    var aligned = _anyheroesproAlignedReadings(words, opts && opts.secondaryWords);
    var restored = [], cursor = 0;
    var forms = caps.map(function (c) {
        var tokens = _anyheroesproCollapseStutterPhrase(c.text).split(/\s+/).map(_anyheroesproVerbatimKey);
        return { tokens: tokens, joined: tokens.join(''), percent: tokens.some(function (t) { return /%$/.test(t); }) };
    });
    function matches(form, key) {
        if (!key) return false;
        if (form.tokens.indexOf(key) !== -1) return true;
        if (form.percent && /^(?:في|(?:ال|بال)(?:ميه|مئه|مائه))$/.test(key)) return true;
        var compact = key.replace(/\s+/g, '');
        return form.joined === compact || (form.percent && form.joined === compact + '%') ||
            (compact.length >= 3 && form.tokens.some(function (t) { return /^(?:و|ف)?(?:ب|ك|ل)?(?:ال|لل)?$/.test(t.slice(0, -compact.length)) && t.endsWith(compact); }));
    }
    function sourceText(w) { return String(w && (w.originalWord || w.text || w.word) || '').trim(); }
    var repeated = ALLOWED_REPEATS.map(_anyheroesproVerbatimKey);
    function sourceKey(w) { return _anyheroesproVerbatimKey(_anyheroesproCollapseIntraWordStutter(sourceText(w))); }
    var skipHeadUntil = 0;
    words.forEach(function (w, i) {
        if (i < skipHeadUntil) return;
        var raw = sourceText(w);
        var clean = _anyheroesproCollapseIntraWordStutter(raw), key = _anyheroesproVerbatimKey(clean);
        if (!key || key === 'ال' || isVocalFillerToken(raw) || isVocalFillerToken(key)) return;
        var start = Number(w.start), end = Number(w.end);
        if (!isFinite(start) || !isFinite(end) || end <= start) return;
        if (/^([ء-غف-ي])\1{0,5}$/.test(key)) {
            var j = i + 1;
            while (j < words.length && _anyheroesproVerbatimKey(sourceText(words[j])).replace(/(.)\1+$/, '$1') === key[0]) j++;
            var next = _anyheroesproVerbatimKey(sourceText(words[j]));
            if (next.length > 1 && next[0] === key[0] && (j > i + 1 || key.length > 1 || !/^[وفبلك]$/.test(key))) {
                skipHeadUntil = j;
                return;
            }
        }
        var alt = _anyheroesproVerbatimKey(aligned[i]);
        var emphatic = repeated.indexOf(sourceKey(words[i - 1]) + ' ' + key) !== -1 ||
            repeated.indexOf(key + ' ' + sourceKey(words[i + 1])) !== -1;
        var ruled;
        while (cursor < caps.length && caps[cursor].end < start - 0.15) cursor++;
        for (var k = cursor; k < caps.length && caps[k].start <= end + 0.15; k++) {
            // Do not count the neighbouring occurrence twice in an emphatic pair.
            if (emphatic && (caps[k].end <= start || caps[k].start >= end)) continue;
            var form = forms[k], ids = caps[k].ids;
            if (emphatic && form.lastEmphasis === key && form.tokens.indexOf(key) === form.tokens.lastIndexOf(key)) continue;
            var covered = matches(form, key) || matches(form, alt);
            if (!covered) {
                if (ruled === undefined) ruled = _anyheroesproVerbatimKey(_sanitizeTextWithGoldenRules(clean));
                covered = matches(form, ruled);
            }
            if (!covered && Array.isArray(ids) && ids.length > 1 && ids.indexOf(i) !== -1) {
                if (forms[k].source === undefined) {
                    var phrase = ids.map(function (id) { var src = words[id]; return src && (src.originalWord || src.text || src.word); }).join(' ');
                    forms[k].source = _anyheroesproVerbatimKey(_sanitizeTextWithGoldenRules(phrase));
                }
                covered = matches(form, form.source);
            }
            if (covered) {
                if (emphatic) form.lastEmphasis = key;
                if (!form.indices) form.indices = [];
                form.indices.push(i);
                return;
            }
        }
        var text = _sanitizeTextWithGoldenRules(aligned[i] || clean) || clean;
        restored.push({ index: i, text: text, start: start, end: end });
    });
    if (restored.length) {
        // A cue can straddle an omission (A C with B missing). Recover its timed
        // components before inserting B, rather than shortening A C and replaying C.
        var split = [], firstMissing = 0;
        caps.forEach(function (cue, k) {
            while (firstMissing < restored.length && restored[firstMissing].start < cue.start) firstMissing++;
            var missing = restored[firstMissing], indices = forms[k].indices;
            if (!missing || missing.start >= cue.end || !indices) { split.push(cue); return; }
            // Only split one-to-one display tokens. Do not tear apart an atomic translation.
            var tokens = String(cue.text || '').trim().split(/\s+/);
            if (indices.length !== tokens.length) { split.push(cue); return; }
            indices.forEach(function (wi, j) {
                var src = words[wi];
                split.push(Object.assign({}, cue, { text: tokens[j], words: null,
                    ids: src.ids || [src.globalId !== undefined ? src.globalId : wi],
                    start: src.start, end: src.end, acousticStart: src.start, acousticEnd: src.end }));
            });
        });
        caps = split;
    }
    restored.forEach(function (r) {
        var source = words[r.index];
        caps.push({ text: r.text, start: r.start, end: r.end, ids: source.ids || [source.globalId !== undefined ? source.globalId : r.index],
            important: _isImportantTerm(r.text), restoredSpokenWord: true, auditoryReviewRequired: true, reviewTag: '[يُراجع سمعياً]' });
    });
    if (restored.length) {
        caps.sort(function (a, b) { return a.start - b.start; });
        caps.forEach(function (c, i) {
            c.id = i + 1;
            var prev = caps[i - 1];
            if (prev && (c.restoredSpokenWord || prev.restoredSpokenWord) && prev.start < c.start && prev.end > c.start) prev.end = c.start;
        });
    }
    return { captions: caps, restored: restored, spokenCount: words.length };
}

function anyheroesproFinalizeCaptionCoverage(captions, words, grouping, secondary, statusCallback) {
    if (!Array.isArray(captions) || !Array.isArray(words) || !words.length) return captions;
    var opts = { secondaryWords: secondary && secondary.words };
    var checked = anyheroesproEnsureSpokenWordCoverage(captions, words, opts), out = checked.captions;
    var restored = checked.restored;
    if (restored.length && /^[1235]$/.test(String(grouping))) {
        var regrouped = applyAnyheroesproGoldenRulesDeterministic(out, String(grouping));
        var recheck = anyheroesproEnsureSpokenWordCoverage(regrouped, words, opts);
        out = recheck.captions;
        recheck.restored.forEach(function (r) { if (!restored.some(function (x) { return x.index === r.index; })) restored.push(r); });
    }
    if (restored.length) {
        out.forEach(function (c) {
            if (restored.some(function (r) { return r.start >= c.start && r.start < c.end; })) {
                c.auditoryReviewRequired = true;
                c.reviewTag = '[يُراجع سمعياً]';
                c.restoredSpokenWord = true;
            }
        });
        if (typeof statusCallback === 'function') {
            try { statusCallback({ stage: 'coverage', percent: 99, text: 'استعادة ' + restored.length + ' كلمة للمراجعة السمعية' }); } catch (_) {}
        }
    }
    out.coverageReport = { spokenWords: words.length, restoredCount: restored.length, restored: restored };
    if (typeof window !== 'undefined') window._anyheroesproLastCaptionCoverage = out.coverageReport;
    return out;
}

async function processWithGemini(words, apiKey, statusCallback, audioPath, preferredModel, grouping, secondaryComparison) {
    var mode = grouping || (typeof document !== 'undefined' && document.getElementById('deepgramWordsPerLine') || {}).value || '1';
    var caps = await _anyheroesproProcessWithGeminiCore(words, apiKey, statusCallback, audioPath, preferredModel, mode, secondaryComparison);
    return anyheroesproFinalizeCaptionCoverage(caps, words, mode, secondaryComparison, statusCallback);
}

async function _anyheroesproProcessWithGeminiCore(words, apiKey, statusCallback, audioPath, preferredModel, grouping, secondaryComparison) {
    if (!words || words.length === 0) return [];

    var isWordByWord = (grouping === '1');
    var isSmartRulesWordByWord = (grouping === '5');

    // ── Pre-process words with Franco-Arabic conversion, Universal Dictionary & Egyptian Normalization ──
    var preSanitizedWords = words.map(function(w, idx) {
        var raw = (w.text || w.word || '').trim();
        var cleaned = _convertFrancoToArabic(raw);
        cleaned = _enforceEnglishLatinDictionary(cleaned);
        cleaned = cleaned
            .replace(/^ازاي$/, 'إزاي')
            .replace(/^ايه$/, 'إيه')
            .replace(/^احنا$/, 'إحنا')
            .replace(/^عايز$/, 'عايز')
            .replace(/^كده$/, 'كده')
            .replace(/^دلوقتي$/, 'دلوقتي')
            .replace(/^اللي$/, 'اللي');
        return {
            id: idx,
            globalId: idx,
            text: cleaned,
            originalWord: raw,
            start: w.start,
            end: w.end,
            confidence: w.confidence || 0.95,
            important: _isImportantTerm(cleaned),
            words: [w]
        };
    });

    // ── Global Pre-Chunk Dual-Engine Word Alignment (`Scribe v2` <-> `Deepgram Nova-3`) ──
    // Aligns every globalId ONCE globally so neighbor chunks NEVER bleed secondary words across boundaries!
    var hasAlignedSecondaryGlobal = false;
    var secEngineLabelGlobal = (secondaryComparison && secondaryComparison.engineLabel) || 'Deepgram Nova-3';
    var priEngineLabelGlobal = (secondaryComparison && secondaryComparison.primaryLabel) || 'Scribe v2';
    var auditHelper = (typeof window !== 'undefined' && window.AnyheroesproVerbatimAudit) || (typeof globalThis !== 'undefined' && globalThis.AnyheroesproVerbatimAudit) || null;
    if (secondaryComparison && Array.isArray(secondaryComparison.words) && secondaryComparison.words.length > 0 && auditHelper && typeof auditHelper.alignDualEngineWordsGlobal === 'function') {
        var globalAlignment = auditHelper.alignDualEngineWordsGlobal(preSanitizedWords, secondaryComparison.words, priEngineLabelGlobal, secEngineLabelGlobal);
        var alignedMap = (globalAlignment && globalAlignment.alignedByGlobalId) || {};
        for (var ga = 0; ga < preSanitizedWords.length; ga++) {
            var aInfo = alignedMap[preSanitizedWords[ga].globalId];
            if (aInfo) {
                preSanitizedWords[ga].alignedSecondaryWord = aInfo.secondaryWord || null;
                preSanitizedWords[ga].consensusLocked = Boolean(aInfo.consensusLocked);
                if (aInfo.secondaryWord) hasAlignedSecondaryGlobal = true;
            }
        }
    }

    var totalWords = preSanitizedWords.length;

    // ⚡ GOLDEN SENTENCE-SAFE PARALLEL ENGINE (Up to 20 ops/min with >= 16 words per chunk):
    var inferredDurationSec = _inferAudioDurationSeconds(preSanitizedWords, audioPath);
    var parallelPlan = AnyheroesproCostGuard.computeParallelCaptionPlan(totalWords, inferredDurationSec);
    var targetParallelOps = parallelPlan.targetParallelOps;
    var numCaptionRequests = parallelPlan.numCaptionRequests;
    var wordsPerChunk = parallelPlan.wordsPerChunk;

    var chunks = _partitionWordsEntitySafeParallel(preSanitizedWords, numCaptionRequests);

    var totalChunks = chunks.length;
    var completedChunks = 0;
    var useAudioVerification = true;

    // Fire ALL duration-scaled parallel workers simultaneously for Cloud APIs (Vertex & Fal.ai); cap local CLI to 4
    var activeProcEngine = _getActiveAnyheroesproProcessingEngine();
    var effectiveConcurrency = (activeProcEngine === 'claude_code')
        ? Math.min(4, Math.max(1, totalChunks))
        : Math.max(1, totalChunks);
    var activeBrainLabel = _getActiveAnyheroesproModelDisplayLabel();

    var modeDesc = parallelPlan.singlePassMode
        ? ('دفعة واحدة شاملة بدون تجزئة عبر [' + activeBrainLabel + '] (1/1 — سياق الحوار الكامل لـ ' + totalWords + ' كلمة)')
        : ('معالجة متوازية فائقة عبر [' + activeBrainLabel + '] (' + effectiveConcurrency + ' عملية متزامنة — ' + parallelPlan.durationMinutes + ' دقيقة × 20 لـ ' + totalWords + ' كلمة)');

    console.log('[AnyheroesproAI] Starting 20x/min parallel pipeline (' + activeBrainLabel + '): ' + totalWords + ' words (~' + Math.round(inferredDurationSec) + 's / ' + parallelPlan.durationMinutes + ' min) across ' + totalChunks + ' workers (concurrency: ' + effectiveConcurrency + ', targetOps: ' + targetParallelOps + ', avgWordsPerChunk: ' + wordsPerChunk + ', mode: ' + (isWordByWord ? 'Word-by-Word' : grouping) + ')');

    if (typeof statusCallback === 'function') {
        try {
            statusCallback({
                stage: 'gemini',
                percent: 40,
                wordsDone: 0,
                totalWords: totalWords,
                chunk: 0,
                totalChunks: totalChunks,
                text: '⚡ تدقيق الكابشن عبر الذكاء الاصطناعي: ' + modeDesc + '...'
            });
        } catch(cbErr0) {}
    }

    var allResults = new Array(totalChunks);
    
    async function processWithConcurrency(chunkList, concurrency) {
        var queue = chunkList.slice();
        var running = 0;
        var resolveAll;
        var allDone = new Promise(function(r) { resolveAll = r; });
        var finished = 0;

        function runNext() {
            if (window._anyheroesproAbortRequested) {
                queue.length = 0;
                resolveAll();
                return;
            }
            while (running < concurrency && queue.length > 0) {
                if (window._anyheroesproAbortRequested) {
                    queue.length = 0;
                    resolveAll();
                    break;
                }
                var chunkData = queue.shift();
                running++;
                (async function(cd) {
                    try {
                        if (window._anyheroesproAbortRequested) {
                            queue.length = 0;
                            return;
                        }
                        var prevChunkObj = (cd.index > 0 && chunkList[cd.index - 1]) ? chunkList[cd.index - 1] : null;
                        var nextChunkObj = (cd.index + 1 < chunkList.length && chunkList[cd.index + 1]) ? chunkList[cd.index + 1] : null;
                        var prevContextStr = prevChunkObj && Array.isArray(prevChunkObj.words)
                            ? prevChunkObj.words.slice(-5).map(function (pw) { return pw.text || pw.word || ''; }).join(' ').trim()
                            : '';
                        var nextContextStr = nextChunkObj && Array.isArray(nextChunkObj.words)
                            ? nextChunkObj.words.slice(0, 5).map(function (nw) { return nw.text || nw.word || ''; }).join(' ').trim()
                            : '';
                        var chunkSecComp = {
                            primaryLabel: priEngineLabelGlobal,
                            engineLabel: secEngineLabelGlobal,
                            hasAlignedSecondary: hasAlignedSecondaryGlobal,
                            prevContext: prevContextStr,
                            nextContext: nextContextStr
                        };
                        var result = await _processChunk(cd.words, cd.index, apiKey, preferredModel, audioPath, useAudioVerification, null, isWordByWord, isSmartRulesWordByWord, chunkSecComp);
                        if (window._anyheroesproAbortRequested) {
                            queue.length = 0;
                            return;
                        }
                        
                        if (!isWordByWord) {
                            result.words = _lockTimestamps(result.words, cd.words);
                        }
                        allResults[cd.index] = result.words;
                        
                        completedChunks++;
                        var pct = Math.round(40 + (completedChunks / totalChunks) * 52);
                        
                        if (typeof statusCallback === 'function' && !window._anyheroesproAbortRequested) {
                            try {
                                statusCallback({
                                    stage: 'gemini',
                                    percent: pct,
                                    wordsDone: Math.min(Math.round(completedChunks * (totalWords / totalChunks)), totalWords),
                                    totalWords: totalWords,
                                    chunk: completedChunks,
                                    totalChunks: totalChunks,
                                    text: '⚡ تم تدقيق ' + completedChunks + '/' + totalChunks + ' — ' + Math.min(Math.round(completedChunks * (totalWords / totalChunks)), totalWords) + '/' + totalWords + ' كلمة'
                                });
                            } catch(cbErr1) {}
                        }
                    } catch(err) {
                        if (window._anyheroesproAbortRequested) {
                            queue.length = 0;
                            return;
                        }
                        console.error('[Chunk ' + cd.index + '] Using pre-sanitized dictionary words:', err.message);
                        allResults[cd.index] = cd.words.map(function(w, idx) {
                            var fallbackGid = (typeof w.globalId === 'number') ? w.globalId : (w.id !== undefined ? w.id : (cd.offset + idx));
                            return {
                                id: fallbackGid,
                                text: w.text,
                                start: w.start,
                                end: w.end,
                                ids: [fallbackGid],
                                important: w.important,
                                words: [w]
                            };
                        });
                        completedChunks++;
                    } finally {
                        running--;
                        finished++;
                        if (finished >= chunkList.length || window._anyheroesproAbortRequested) {
                            resolveAll();
                        } else {
                            runNext();
                        }
                    }
                })(chunkData);
            }
        }
        
        runNext();
        await allDone;
        if (window._anyheroesproAbortRequested) {
            throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
        }
    }

    await processWithConcurrency(chunks, effectiveConcurrency);
    if (window._anyheroesproAbortRequested) {
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    }

    // ── Assemble all results in strict sequence order ──
    var allProcessed = [];
    for (var r = 0; r < allResults.length; r++) {
        if (allResults[r]) {
            allProcessed = allProcessed.concat(allResults[r]);
        }
    }

    allProcessed.sort(function(a, b) { return a.start - b.start; });

    allProcessed = _anyheroesproLockCaptionItems(allProcessed, preSanitizedWords, secondaryComparison && secondaryComparison.words);

    // Part III (Rules 27, 28.3, 29): Deterministic Verbatim Lock Guard over Gemini output
    if (typeof window !== 'undefined' && window.AnyheroesproVerbatimAudit && typeof window.AnyheroesproVerbatimAudit.enforceVerbatimLockOnItems === 'function') {
        allProcessed = window.AnyheroesproVerbatimAudit.enforceVerbatimLockOnItems(
            allProcessed,
            words,
            (secondaryComparison && Array.isArray(secondaryComparison.words)) ? secondaryComparison.words : []
        );
    } else if (typeof globalThis !== 'undefined' && globalThis.AnyheroesproVerbatimAudit && typeof globalThis.AnyheroesproVerbatimAudit.enforceVerbatimLockOnItems === 'function') {
        allProcessed = globalThis.AnyheroesproVerbatimAudit.enforceVerbatimLockOnItems(
            allProcessed,
            words,
            (secondaryComparison && Array.isArray(secondaryComparison.words)) ? secondaryComparison.words : []
        );
    }

    // ═══════════════════════════════════════════════════════════════
    // MODE 1 & MODE 5: GOLDEN RULES WORD-BY-WORD + COMPOUND WELDING
    // Guarantees "الـ Laser", atomic names/companies/greetings, zero Franco, zero orphans & keyword highlights!
    // ═══════════════════════════════════════════════════════════════
    if (isWordByWord || isSmartRulesWordByWord) {
        var finalSmartCaptions = applyAnyheroesproGoldenRulesDeterministic(allProcessed, isSmartRulesWordByWord ? '5' : '1');

        if (typeof statusCallback === 'function') {
            try {
                statusCallback({
                    stage: 'assemble',
                    percent: 98,
                    wordsDone: totalWords,
                    totalWords: totalWords,
                    text: '✅ تم تدقيق وتنسيق ' + finalSmartCaptions.length + ' كابشن بالقواعد الذهبية الشاملة بدقة 100%!'
                });
            } catch(cbErrB) {}
        }

        console.log('[Gemini Golden Rules] Generated ' + finalSmartCaptions.length + ' captions from ' + totalWords + ' words (mode ' + grouping + ').');
        return finalSmartCaptions;
    }

    // ═══════════════════════════════════════════════════════════════
    // MODE 2: 2 WORDS OR 3 WORDS PER CAPTION (WITH FULL GOLDEN RULES)
    // ═══════════════════════════════════════════════════════════════
    if (grouping === '2' || grouping === '3') {
        return applyAnyheroesproGoldenRulesDeterministic(allProcessed, grouping);
    }

    // ═══════════════════════════════════════════════════════════════
    // MODE 3: AUTO NATURAL PHRASES
    // ═══════════════════════════════════════════════════════════════
    var rawItems = allProcessed.filter(function(w) {
        return w && typeof w.text === 'string' && w.text.trim() !== '' &&
               typeof w.start === 'number' && typeof w.end === 'number';
    });

    var weldedItems = _weldCompoundEntities(rawItems);

    var dedupedItems = [];
    for (var d = 0; d < weldedItems.length; d++) {
        var itm = weldedItems[d];
        var itemText = _cleanRepeatedWords((itm.text || '').trim());
        if (!itemText) continue;
        itm.text = itemText;

        if (dedupedItems.length > 0) {
            var prevItem = dedupedItems[dedupedItems.length - 1];
            var prevText = (prevItem.text || '').trim();

            if (itemText.toLowerCase() === prevText.toLowerCase() && (itm.start - prevItem.end) < 0.4) {
                var isAllowedIdiom = false;
                for (var al = 0; al < ALLOWED_REPEATS.length; al++) {
                    if (itemText === ALLOWED_REPEATS[al]) {
                        isAllowedIdiom = true;
                        break;
                    }
                }
                if (!isAllowedIdiom) {
                    prevItem.end = Math.max(prevItem.end, itm.end);
                    continue;
                }
            }
        }
        dedupedItems.push(itm);
    }

    var result = [];
    for (var idx = 0; idx < dedupedItems.length; idx++) {
        var curr = dedupedItems[idx];
        var cleanText = _enforceEnglishLatinDictionary(curr.text.trim());
        var startT = Math.round(curr.start * 1000) / 1000;
        var endT = Math.round(curr.end * 1000) / 1000;

        if (endT <= startT) {
            endT = Math.round((startT + Math.max(0.22, cleanText.length * 0.055)) * 1000) / 1000;
        }

        if (idx < dedupedItems.length - 1) {
            var nextItem = dedupedItems[idx + 1];
            var nextStart = Math.round(nextItem.start * 1000) / 1000;
            if (endT > nextStart) {
                endT = Math.max(startT + 0.12, Math.round((nextStart - 0.015) * 1000) / 1000);
            }
        }

        result.push({
            text: cleanText,
            start: startT,
            end: endT,
            important: curr.important === true || _isImportantTerm(cleanText),
            words: null
        });
    }

    if (typeof statusCallback === 'function') {
        try {
            statusCallback({
                stage: 'assemble',
                percent: 96,
                wordsDone: totalWords,
                totalWords: totalWords,
                text: '✅ تم محاذاة وتثبيت ' + result.length + ' كابشن بالتزامن الصوتي الدقيق 100%!'
            });
        } catch(cbErrC) {}
    }

    return result;
}

/**
 * 🇪🇬 ARABIC TOKEN NORMALIZER
 * Strips tashkeel/tatweel and unifies Alefs, Taa Marbouta, and Alef Maqsura.
 */
function _normalizeArabicToken(str) {
    if (!str) return '';
    return str
        .replace(/<[^>]*>/g, '') // strip HTML/tags
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip diacritics & tatweel
        .replace(/[آأإٱ]/g, 'ا') // normalize alefs (آ, أ, إ -> ا)
        .replace(/ة/g, 'ه') // normalize taa marbouta
        .replace(/ى/g, 'ي') // normalize alef maqsura
        .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, '') // remove symbols/punctuation
        .trim()
        .toLowerCase();
}

/**
 * 🔇 VOCAL FILLER / "الزن" DETECTOR
 * Detects vocal fillers, throat clearing, prolonged sounds, and hesitations:
 * (آآ, أأ, اا, اه, آه, أه, ام, امم, مم, همم, احم, uh, um, hmm, etc.)
 */
function isVocalFillerToken(word) {
    if (!word) return false;
    var rawClean = (typeof word === 'string' ? word : (word.text || word.word || '')).trim();
    if (!rawClean) return false;

    // Strict protection for genuine spoken Egyptian Arabic vocabulary and pronouns:
    // Never classify these essential words as vocal fillers!
    if (/^(إيه|ايه|اية|هم|هما|أنا|انا|إحنا|احنا|هو|هي|انت|انتي|ده|دي|كده|اللي|ما|من|في|على|مع|عن|لو|كان|كل|حاجة|يعني|إن|ان|أن|أو|او|لا|ولا|اه|أه|أيوة|ايوة|طبعا|طبعاً)$/i.test(rawClean)) {
        return false;
    }

    var norm = _normalizeArabicToken(rawClean);
    if (!norm) return false;

    // Guard again on normalized token:
    if (/^(ايه|هم|هما|انا|احنا|هو|هي|ده|دي|كده|اللي|ما|من|في|علي|مع|عن|لو|كان|كل|حاجه|يعني|ان|او|لا|ولا|اه|ايوه|طبعا)$/.test(norm)) {
        return false;
    }

    // 1. Alef prolongations: اا, ااا, اااا, آآ, أأ (length >= 2, isolated single letter isn't filler)
    if (/^ا{2,}$/.test(norm)) return true;

    // 2. Ah / Oh / Sighs: ااه, اهه, اووه, اوف, هاه (length >= 3, not standard "اه" / "أه" agreement)
    if (/^ا{2,}ه+$/.test(norm) || /^ا+ه{2,}$/.test(norm) || /^ا+و+ه+$/.test(norm) || /^اوف$/.test(norm) || /^ه+ا+ه+$/.test(norm)) return true;

    // 3. Um / Mm / Hums: امم, اممم, مم, ممم, همم, هممم (note: "هم" is pronoun 'they' and is strictly protected!)
    if (/^ا*م{2,}$/.test(norm) || /^ام{2,}$/.test(norm) || /^ه+م{2,}$/.test(norm) || /^m+h*m*$/i.test(norm)) return true;

    // 4. Eh prolongations: اييه, ايييه (isolated vocal hesitations with 2+ yaas, length >= 4)
    if (/^ا+ي{2,}ه+$/.test(norm) && norm.length >= 4) return true;

    // 5. Throat clearing / grunts: اح, احم, هئ, تنهيدة
    if (/^ا+ح+م*$/.test(norm) || /^ت\.+$/.test(norm) || /^هئ$/.test(norm) || /^تنهيده$/.test(norm)) return true;

    // 6. English vocal fillers: uh, um, umm, er, ah, hmm, hmmm, mmm, mm
    if (/^(uh+|um+|er+|ah+|hmm+|mmm+|hum)$/i.test(norm)) return true;

    // 7. Compound hesitation prefixes: يعني ا+, يعني اه, يعني ام+, فااا, وااا, طب ا+, طبعا ا+, مثلا ا+
    if (/^(يعني|مثلا|طب|طبعا|ف|و|او)\s*(ا{2,}|اه{2,}|ام{2,}|هم{2,})$/.test(norm)) return true;
    if (/^(فا{2,}|وا{2,}|او\s+ا{2,}|طب\s+ا{2,})$/.test(norm)) return true;

    return false;
}

/**
 * 🏥 EGYPTIAN PHONETIC & TOPONYM CORRECTION ENGINE
 * Corrects speech-to-text acoustic mishearings of Egyptian place names, hospitals,
 * and clinic terms where /q/, /t/, /'/ or /'ain/ get confused (e.g. "المعطم" -> "المقطم").
 */
function _correctEgyptianSpeechAnomalies(text) {
    if (!text || typeof text !== 'string') return text || '';
    var res = _anyheroesproCollapseStutterPhrase(text);

    // 1. المقطم / مستشفى المقطم / المستشفى المقطم / المقطم التخصصي
    // Deepgram often mishears "المقطم" as "المعطم", "معطم", "المأطم", "مأطم", "المكتم", "المعتم", "الموطم"
    res = res.replace(/(^|[^\p{L}\p{N}_])((?:الـ?\s*)?(?:مستشفى|مستشفي|مركز|عيادة|عيادات)\s+)?(?:الـ?\s*)?(?:معطم|المعطم|معتم|المعتم|مأطم|المأطم|مكتم|المكتم|موطم|الموطم)(?=[^\p{L}\p{N}_]|$)/gui, function(m, lead, entityGroup) {
        var prefix = entityGroup ? entityGroup.trim() + ' ' : '';
        return (lead || '') + prefix + 'المقطم';
    });

    // 2. قصر العيني (often misheard as كسر العيني, أصر العيني)
    res = res.replace(/(^|[^\p{L}\p{N}_])(مستشفى|مستشفي)?\s*(كسر|أصر|اصر|عصر)\s+(العيني|العينى)(?=[^\p{L}\p{N}_]|$)/gui, function(m, lead, prefix) {
        var hospitalPrefix = prefix ? (prefix + ' ') : '';
        return (lead || '') + hospitalPrefix + 'قصر العيني';
    });

    // 3. الدقي (often misheard as الدوئي, الدكي)
    res = res.replace(/(^|[^\p{L}\p{N}_])(في\s+|من\s+|لـ?\s*)?(الدوئي|الدوئى|الدكي|الدكى)(?=[^\p{L}\p{N}_]|$)/gui, function(m, lead, prep) {
        var p = prep || '';
        return (lead || '') + p + 'الدقي';
    });

    return res;
}

/**
 * 🗣️ STUTTER & FALSE-START DETECTOR
 * Detects:
 * 1. Repeated short particles / single-letter stutters (e.g. "ف ف ف الطفل" -> cuts first two "ف")
 * 2. Immediate word repetitions (e.g. "في في", "عشان عشان") while strictly protecting Egyptian emphatic repeats
 * 3. Partial false starts & broken words
 */
function _anyheroesproArabicBare(s) {
    return String(s || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[آأإٱ]/g, 'ا');
}

// Collapse short Arabic prefixes only, never actual repeats, CAT-CAM, dates or ranges.
function _anyheroesproCollapseIntraWordStutter(token) {
    var raw = String(token || '');
    var dash = /[-\u2010-\u2015\u2212]+/;
    if (!dash.test(raw)) return raw;
    var match = raw.match(/^([^\p{L}\p{N}]*)([\p{L}\p{M}\u0640\-\u2010-\u2015\u2212]+)([^\p{L}\p{N}]*)$/u);
    if (!match) return raw;
    var parts = match[2].split(dash);
    if (parts.length < 2) return raw;
    var last = parts.pop(), word = _anyheroesproArabicBare(last);
    if (!/^[ء-غف-ي]+$/.test(word)) return raw;
    for (var i = 0; i < parts.length; i++) {
        var head = _anyheroesproArabicBare(parts[i]);
        if (!/^[ء-غف-ي]{1,3}$/.test(head) || head.length >= word.length || word.indexOf(head) !== 0) return raw;
    }
    return match[1] + last + match[3];
}

function _anyheroesproCollapseStutterPhrase(text) {
    var raw = String(text || '').trim();
    var cleaned = raw.replace(/(^|\s)(?:(?:ال)?[اآأ]{3,}|ا?م{3,}|ه{2,}م+|اه{3,})[،,]?(?=\s|$)/g, '$1').trim();
    var tokens = (cleaned || raw).replace(/(^|\s)الـ?[،,]?\s+(?=(?:و|ف)?(?:ب|ك|ل)?ال[ء-ي]|لل[ء-ي])/g, '$1')
        .trim().split(/\s+/).map(_anyheroesproCollapseIntraWordStutter);
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
        var bare = _anyheroesproArabicBare(tokens[i]);
        if (/^([ء-غف-ي])\1{0,5}$/.test(bare)) {
            var j = i + 1;
            while (j < tokens.length && _anyheroesproArabicBare(tokens[j]).replace(/(.)\1+$/, '$1') === bare[0]) j++;
            var next = _anyheroesproArabicBare(tokens[j]);
            if (next.length > 1 && next[0] === bare[0] && (j > i + 1 || bare.length > 1 || !/^[وفبلك]$/.test(bare))) {
                i = j - 1;
                continue;
            }
        }
        out.push(tokens[i]);
    }
    return out.join(' ');
}

// A dash contributes a short hesitation; always retain at least 150 ms for the finished word.
function _anyheroesproStutterCleanStart(token, start, end) {
    var raw = String(token || ''), clean = _anyheroesproCollapseIntraWordStutter(raw);
    var s = Number(start), e = Number(end);
    if (raw === clean || !isFinite(s) || !isFinite(e) || e <= s + 0.17) return null;
    var units = _anyheroesproArabicBare(raw).replace(/[^ء-غف-ي]/g, '').length + 1.5 * (raw.match(/[-\u2010-\u2015\u2212]/g) || []).length;
    var letters = _anyheroesproArabicBare(clean).replace(/[^ء-غف-ي]/g, '').length;
    return Math.min(e - 0.15, s + (e - s) * (units - letters) / units);
}

function _anyheroesproLastPauseBefore(pcm, start, end, estimate) {
    var rate = Number(pcm.sampleRate), samples = pcm.samples;
    if (!samples || !(rate > 0) || !isFinite(rate)) return null;
    var step = Math.max(1, Math.round(rate * 0.01)), peak = 0, energy = [];
    var first = Math.max(0, Math.round(start * rate)), stop = Math.min(samples.length, Math.round(end * rate));
    for (var k = first; k + step <= stop; k += step) {
        var sum = 0;
        for (var x = k; x < k + step; x++) sum += samples[x] * samples[x];
        energy.push(sum);
        peak = Math.max(peak, sum);
    }
    if (!peak) return null;
    var run = 0, last = null, limit = Math.min(end - 0.15, estimate + 0.1);
    for (var f = 0; f < energy.length; f++) {
        var t = (first + f * step) / rate;
        if (t + step / rate > limit) break;
        run = t >= start + 0.02 && energy[f] <= peak * 0.04 ? run + 1 : 0;
        if (run >= 2) last = t + (1 - run / 2) * step / rate;
    }
    return last;
}

function anyheroesproIntraWordStutterCuts(words, opts) {
    opts = opts || {};
    var cuts = [];
    (words || []).forEach(function (w) {
        if (!w) return;
        var text = w.originalWord || w.word || w.text, start = Number(w.start), end = Number(w.end);
        var estimate = _anyheroesproStutterCleanStart(text, start, end);
        if (estimate === null) return;
        var pause = opts.pcm ? _anyheroesproLastPauseBefore(opts.pcm, start, end, estimate) : null;
        var cutEnd = pause === null ? estimate : pause;
        if (opts.fps > 0) cutEnd = Math.floor(cutEnd * opts.fps) / opts.fps;
        if (cutEnd > start + 0.02) cuts.push({ start: start, end: cutEnd, type: 'stutter', word: text,
            keep: _anyheroesproCollapseIntraWordStutter(text), snapped: pause !== null, reason: 'تأتأة داخل الكلمة' });
    });
    return cuts;
}

function detectAndTagStutters(words) {
    if (!words || words.length === 0) return [];
    var tagged = [];
    for (var k = 0; k < words.length; k++) {
        var wItem = words[k];
        var rawText = (wItem.text || wItem.word || '').trim();
        var clean = _anyheroesproCollapseIntraWordStutter(rawText);
        var cleanStart = _anyheroesproStutterCleanStart(rawText, wItem.start, wItem.end);
        tagged.push(Object.assign({}, wItem, {
            _index: k,
            _norm: /[0-9٠-٩]/.test(clean) ? _anyheroesproVerbatimKey(clean) : _normalizeArabicToken(clean),
            _isFiller: isVocalFillerToken(clean),
            _intraWordStutter: clean !== rawText,
            _cleanText: clean !== rawText ? clean : undefined,
            _cleanStart: cleanStart === null ? undefined : cleanStart,
            _isStutter: false,
            _stutterReason: clean !== rawText ? 'تأتأة داخل الكلمة' : ''
        }));
    }

    var EGYPTIAN_ALLOWED_REPEATS = [
        'كده كده', 'كده وكده', 'حبه حبه', 'حبة حبة', 'واحدة واحدة',
        'شوية شوية', 'شوي شوي', 'دقيقة دقيقة', 'يوم يوم', 'سنة سنة',
        'أول بأول', 'اول باول', 'خطوة خطوة', 'مرة مرة',
        'جدا جدا', 'جداً جداً', 'كتير كتير', 'أوي أوي', 'اوي اوي', 'قوي قوي', 'خالص خالص', 'بجد بجد'
    ];

    function isEmphaticRepeat(w1, w2) {
        var n1 = _normalizeArabicToken(_anyheroesproCollapseIntraWordStutter(w1));
        var n2 = _normalizeArabicToken(_anyheroesproCollapseIntraWordStutter(w2));
        var combo = n1 + ' ' + n2;
        for (var er = 0; er < EGYPTIAN_ALLOWED_REPEATS.length; er++) {
            if (_normalizeArabicToken(EGYPTIAN_ALLOWED_REPEATS[er]) === combo) return true;
        }
        return false;
    }

    // Check Consecutive Repeated Tokens (Burst Repetition like "ف ف ف" or "الطفل الطفل")
    var i = 0;
    while (i < tagged.length) {
        if (tagged[i]._isFiller) {
            i++;
            continue;
        }

        var curNorm = tagged[i]._norm;
        if (!curNorm) {
            i++;
            continue;
        }

        var repeatGroup = [i];
        var j = i + 1;
        while (j < tagged.length) {
            if (tagged[j]._isFiller) {
                j++;
                continue;
            }
            if (tagged[j]._norm === curNorm) {
                repeatGroup.push(j);
                j++;
            } else {
                break;
            }
        }

        if (repeatGroup.length >= 2) {
            var isAllowed = false;
            if (repeatGroup.length === 2 && isEmphaticRepeat(tagged[repeatGroup[0]].word || tagged[repeatGroup[0]].text, tagged[repeatGroup[1]].word || tagged[repeatGroup[1]].text)) {
                isAllowed = true;
            }

            if (!isAllowed) {
                // In a stutter burst, all occurrences EXCEPT the last one are stutters to be excised!
                for (var r = 0; r < repeatGroup.length - 1; r++) {
                    tagged[repeatGroup[r]]._isStutter = true;
                    tagged[repeatGroup[r]]._stutterReason = 'تأتأة وتكرار متعثر للمقطع الصوتي (' + curNorm + ')';
                }
            }
            i = j;
        } else {
            // Check Conjunction-Prefixed Single-Word Stutter (e.g. "كل" -> "وكل", "ده" -> "وده") within <= 0.65s gap
            var nextNonFiller = i + 1;
            while (nextNonFiller < tagged.length && tagged[nextNonFiller]._isFiller) nextNonFiller++;
            if (nextNonFiller < tagged.length && curNorm.length >= 2) {
                var nxtNorm0 = tagged[nextNonFiller]._norm || '';
                var gapConj = (Number(tagged[nextNonFiller].start) || 0) - (Number(tagged[i].end) || 0);
                var isConjRepeat = (nxtNorm0 === ('و' + curNorm) || nxtNorm0 === ('ف' + curNorm));
                if (isConjRepeat && gapConj <= 0.75 && !isEmphaticRepeat(tagged[i].word || tagged[i].text, tagged[nextNonFiller].word || tagged[nextNonFiller].text)) {
                    tagged[i]._isStutter = true;
                    tagged[i]._stutterReason = 'تأتأة مع واو/فاء العطف (' + curNorm + ' -> ' + nxtNorm0 + ')';
                    i++;
                    continue;
                }
            }

            // Check 4-word, 3-word, and 2-word Immediate Phrase Stutters (e.g. "من ساعة ما | من ساعة ما دخلت", "في اللي | في اللي أنتم")
            var matchedPhraseStutter = false;
            for (var pLen = 4; pLen >= 2; pLen--) {
                var firstSpanIdxs = [];
                var cursorA = i;
                while (cursorA < tagged.length && firstSpanIdxs.length < pLen) {
                    if (!tagged[cursorA]._isFiller && tagged[cursorA]._norm) {
                        firstSpanIdxs.push(cursorA);
                    }
                    cursorA++;
                }
                if (firstSpanIdxs.length < pLen) continue;

                var secondSpanIdxs = [];
                var cursorB = cursorA;
                while (cursorB < tagged.length && secondSpanIdxs.length < pLen) {
                    if (!tagged[cursorB]._isFiller && tagged[cursorB]._norm) {
                        secondSpanIdxs.push(cursorB);
                    }
                    cursorB++;
                }
                if (secondSpanIdxs.length < pLen) continue;

                var phraseGap = (Number(tagged[secondSpanIdxs[0]].start) || 0) - (Number(tagged[firstSpanIdxs[pLen - 1]].end) || 0);
                if (phraseGap > 1.35) continue;

                var allTokensMatch = true;
                for (var pt = 0; pt < pLen; pt++) {
                    var nA = tagged[firstSpanIdxs[pt]]._norm;
                    var nB = tagged[secondSpanIdxs[pt]]._norm;
                    var sameOrConj = (nA === nB) || (pt === 0 && (nB === ('و' + nA) || nA === ('و' + nB)));
                    if (!sameOrConj) {
                        allTokensMatch = false;
                        break;
                    }
                }
                if (allTokensMatch) {
                    var phraseStr = firstSpanIdxs.map(function (idxP) { return tagged[idxP]._norm; }).join(' ');
                    for (var stIdx = 0; stIdx < firstSpanIdxs.length; stIdx++) {
                        tagged[firstSpanIdxs[stIdx]]._isStutter = true;
                        tagged[firstSpanIdxs[stIdx]]._stutterReason = 'تأتأة وإعادة عبارة متعثرة (' + phraseStr + ')';
                    }
                    i = secondSpanIdxs[0];
                    matchedPhraseStutter = true;
                    break;
                }
            }
            if (matchedPhraseStutter) continue;

            // Check single-letter isolated stutter (e.g. a random single consonant hanging alone with gap)
            if (curNorm.length === 1 && curNorm !== 'و' && !/[0-9٠-٩]/.test(curNorm)) {
                var prevGap = (i > 0) ? (tagged[i].start - tagged[i - 1].end) : 1.0;
                var nextGap = (i < tagged.length - 1) ? (tagged[i + 1].start - tagged[i].end) : 1.0;
                if (nextGap > 0.20 || prevGap > 0.20) {
                    tagged[i]._isStutter = true;
                    tagged[i]._stutterReason = 'حرف منفرد متعثر في النطق (' + curNorm + ')';
                }
            }
            i++;
        }
    }

    return tagged;
}

if (typeof window !== 'undefined') {
    window._normalizeArabicToken = _normalizeArabicToken;
    window.isVocalFillerToken = isVocalFillerToken;
    window._correctEgyptianSpeechAnomalies = _correctEgyptianSpeechAnomalies;
    window.detectAndTagStutters = detectAndTagStutters;
    window._anyheroesproCollapseIntraWordStutter = _anyheroesproCollapseIntraWordStutter;
    window._anyheroesproCollapseStutterPhrase = _anyheroesproCollapseStutterPhrase;
    window._anyheroesproStutterCleanStart = _anyheroesproStutterCleanStart;
    window.anyheroesproIntraWordStutterCuts = anyheroesproIntraWordStutterCuts;
}

/**
 * 🇬🇧 ENFORCE ENGLISH LATIN DICTIONARY (Universal Strict Sanitizer)
 * Converts any Arabic transliteration of English words to pure Latin characters.
 */
function _normalizeArabicPrefixesOnLatinAndNumbers(str) {
    if (!str || typeof str !== 'string') return str || '';
    var s = str;
    // 1. Arabic prefixes attached to or spaced before Latin English words -> "الـ Word", "بالـ Word", "والـ Word", "للـ Word"
    s = s.replace(/(^|\s)(و|ف)?بالـ?\s*([A-Za-z])/g, '$1$2بالـ $3');
    s = s.replace(/(^|\s)(و|ف)?للـ?\s*([A-Za-z])/g, '$1$2للـ $3');
    s = s.replace(/(^|\s)(و|ف)?كالـ?\s*([A-Za-z])/g, '$1$2كالـ $3');
    s = s.replace(/(^|\s)(و|ف)?الـ?\s*([A-Za-z])/g, '$1$2الـ $3');
    s = s.replace(/(^|\s)بـ?\s*([A-Za-z])/g, '$1بـ $2');
    s = s.replace(/(^|\s)لـ?\s*([A-Za-z0-9])/g, '$1لـ $2');
    // 2. Solitary Arabic "الـ" / "ال" spaced before an Arabic word -> attach cleanly ("الـ مريض" -> "المريض", "الـ المريض" -> "المريض")
    s = s.replace(/(^|\s)(و|ف)?(ب|ك)?الـ?\s+(ال[\u0600-\u06FF]{2,})/g, '$1$2$3$4');
    s = s.replace(/(^|\s)(و|ف)?(ب|ك)?الـ?\s+(?!ال)([\u0600-\u06FF]{2,})/g, '$1$2$3ال$4');
    return s;
}

function _enforceEnglishLatinDictionary(text) {
    if (!text || typeof text !== 'string') return text || '';

    function pRepl(target) {
        return function(match, lead, p1, p2, p3) {
            var hasDefArt = (typeof p3 === 'string' && /^الـ?\s*$/.test(p3));
            var wConj = p1 ? p1.trim() : '';
            var prep = p2 ? p2.trim() : '';
            // In Arabic orthography, "لـ" + "الليزر" drops hamzat al-wasl & merges into "لليزر" (p2 === 'ل' attached directly before L-word)
            var isDefLamOnLamWord = (p2 === 'ل' && !hasDefArt && /^L/i.test(target));
            var prefix = '';
            if (prep === 'لل' || (/^لـ?$/.test(prep) && hasDefArt) || isDefLamOnLamWord) {
                prefix = (wConj ? (wConj + 'للـ ') : 'للـ ');
            } else if (prep === 'ب' && hasDefArt) {
                prefix = (wConj ? (wConj + 'بالـ ') : 'بالـ ');
            } else if (prep === 'ب') {
                prefix = (wConj ? (wConj + 'بـ ') : 'بـ ');
            } else if (/^لـ?$/.test(prep)) {
                prefix = (wConj ? (wConj + 'لـ ') : 'لـ ');
            } else if (hasDefArt) {
                prefix = (wConj ? (wConj + 'الـ ') : 'الـ ');
            } else if (wConj) {
                prefix = wConj + ' ';
            }
            return (lead || '') + prefix + target;
        };
    }

    var res = text;

    // 1. High Heels & Heels (High Heels before Heels)
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(هاي\s*هيلز|هاي\s*هيل)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('High Heels'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(هيلز|هيل)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Heels'));

    // 2. Best Solution & Solution (Best Solution before Solution)
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيست|بيس)\s+(سلوشن|سوليوشن|سليوشن|Solution)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Best Solution'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سلوشن|سوليوشن|سليوشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Solution'));

    // 3. Back Support & Support (Back Support before Support)
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(باكسابورت|باكسبورت|باك\s*سبورت|باك\s*سابورت|Back\s*سبورت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Back Support'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سبورت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Support'));

    // 4. Basilar Blood Flow, Basilar Artery, Carotid Artery, Blood Flow & Basilar
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(باسلر|بازيلار|بيسلر|باسيلار)\s+(بلات\s*فلو|بلاد\s*فلو|بلد\s*فلو|بلت\s*فلو|Blood\s*Flow)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Basilar Blood Flow'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(باسلر|بازيلار|بيسلر|باسيلار)\s+(ارتري|أرتري|Artery)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Basilar Artery'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كاروتيد|كاروتد)\s+(ارتري|أرتري|Artery)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Carotid Artery'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بلات\s*فلو|بلاد\s*فلو|بلد\s*فلو|بلت\s*فلو|بلاد\s*فلوو|Blood\s*فلو)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Blood Flow'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(باسلر|بازيلار|بيسلر|باسيلار)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Basilar'));

    // 5. Process
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروسيس|بروسس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Process'));

    // 6. Carotid, Doppler, Vascular, Ultrasound, Stroke
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كاروتيد|كاروتد)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Carotid'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(دوبلر|دبلر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Doppler'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فاسكولار|فاسكيولار|فاسكولر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Vascular'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ألتراساوند|التراساوند|ألترا\s*ساوند|الترا\s*ساوند)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Ultrasound'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ستروك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Stroke'));

    // 7. Clinical & Medical Management
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فولو\s*اب|فولو\s*أب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Follow-up'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(تشيك\s*اب|تشيك\s*أب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Checkup'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سيرجري)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Surgery'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كونسلتانت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Consultant'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كومبليكيشنز|كومبليكيشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Complications'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(انفستجيشنز|انفستجيشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Investigations'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروتوكول)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Protocol'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ريكومنديشن|ريكومنديشنز)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Recommendation'));

    // 8. Thanks to Ivan Clinic & Ivan Clinic
    res = res.replace(/(^|[^\p{L}\p{N}_])(ثانكس\s+تو|شكرا\s+لـ?)\s+(ايفان\s+كلينك|Ivan\s+Clinic)(?=[^\p{L}\p{N}_]|$)/gui, function(m, lead) { return (lead || '') + 'Thanks to Ivan Clinic'; });
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ايفان\s+كلينك|ايفان\s+كلينيك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Ivan Clinic'));

    // 9. Base
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Base'));

    // 10. Companies & Organizations
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الأهلي|الاهلي)\s+(ميديكال\s+كامبني|ميديكال\s+كمبني|Medical\s+Company)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Al Ahly Medical Company'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(سينير|سينيور)\s+(ميديكال\s+نتورك|Medical\s+Network)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Senior Medical Network'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ارثوماتكس|أرثوماتكس|ارثومدكس|اورثوميدكس|أورثوميديكس|ارثوميديكس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Orthomedics'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(اوتوبوك|أوتوبوك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Ottobock'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(اوسور|أوسور)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Össur'));

    // 11. Compound Technical & Medical Terms
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كاتكام|الكاتكام)\s+(تكنولوجي|Technology)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('CAT-CAM Technology'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كاتكام|الكاتكام)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('CAT-CAM'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(هيومان|الهيومان)\s+(ايرور|إيرور|Error)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Human Error'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لونج\s+تيرنت\s+كواليتي|لونج\s+تيرم\s+كواليتي|Long\s+Term\s+كواليتي)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Long Term Quality'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لونج\s+تيرم|لونج\s+تيرنت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Long Term'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(افتر\s+سيرفيس|افتر\s+سيرس|After\s+سيرفيس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('After Service'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيشنت\s+سلكشن|بيشن\s+سلكشن|Patient\s+سلكشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Patient Selection'));

    // 12. Dermatology & Aesthetics
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بارادوكسيكال\s+هايبرتريكوزيس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Paradoxical Hypertrichosis'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ليزر\s+هير\s+ريموفال|ليزر\s+هير\s+ريموفل)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Laser Hair Removal'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سكين\s+بوستر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Skin Booster'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سكين\s+تايب\s*3)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Skin Type 3'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سكين\s+تايب\s*4)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Skin Type 4'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سكين\s+تايب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Skin Type'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فول\s+بودي)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Full Body'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(تاتش\s+اب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Touch Up'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فلات\s+فوت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Flat Foot'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كلوب\s+فوت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Club Foot'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(اير\s+ووكر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Air Walker'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لاب\s+توب|لابتوب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Laptop'));

    // 13. Medical Standalone Terms
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ميديكال)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Medical'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كامبني|كمبني|كامباني)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Company'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(نتورك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Network'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سنتر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Center'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كلينك|كلينيك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Clinic'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(تكنولوجي)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Technology'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كواليتي)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Quality'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سيرفيس|سيرس|سيرفس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Service'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سيستم)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('System'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيشنتس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Patients'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيشنت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Patient'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروتيسيس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Prosthesis'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سوكت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Socket'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(هيومان)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Human'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ايرور|إيرور)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Error'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ترينينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Training'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(أوفلود|اوف\s*لود)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Offload'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروفا)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Prova'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(روبوتينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Roboting'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(رينجر|رينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Range'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(دايفرتد)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Diverted'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كوابريشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Cooperation'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(تور)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Tour'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ماتشينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Matching'));

    // 14. Aesthetics Standalone
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ليزر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Laser'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بوتوكس)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Botox'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فيلرز)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Fillers'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فيلر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Filler'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(هيدرافيشل)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('HydraFacial'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ديرمابن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Dermapen'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروفايلو)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Profhilo'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بيلينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Peeling'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كولاجين)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Collagen'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(وايتنج|وايتنينج)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Whitening'));

    // 15. Social Media & Marketing
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(انستجرام|انستقرام|إنستجرام)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Instagram'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فيسبوك|فيس\s+بوك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Facebook'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(واتساب|واتس\s+اب|واتس\s+أب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('WhatsApp'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(تيك\s+توك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('TikTok'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(يوتيوب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('YouTube'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(شير)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Share'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لايكات)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Likes'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لايك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Like'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فولو)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Follow'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بوستات)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Posts'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بوست)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Post'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ريلز)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Reels'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ستوري)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Story'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(فيدباك)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Feedback'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ريفيوهات)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Reviews'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ريفيو)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Review'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سيشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Session'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كونتنت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Content'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(سبسكرايب)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Subscribe'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(براند)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Brand'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لوكيشن)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Location'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(أوفر|اوفر)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Offer'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(ديسكونت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Discount'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كومنتات)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Comments'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(كومنت)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Comment'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(لايف)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Live'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(بروفايل)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Profile'));
    res = res.replace(/(^|[^\p{L}\p{N}_])(و|ف)?(لل|ب|ل|لـ?\s*)?(الـ?\s*)?(اونلاين|أونلاين)(?=[^\p{L}\p{N}_]|$)/gui, pRepl('Online'));
    res = _correctEgyptianSpeechAnomalies(res);
    res = _normalizeArabicPrefixesOnLatinAndNumbers(res);
    return res;
}

function _isGreetingOrReligiousCompound(text) {
    if (!text) return false;
    var s = String(text).replace(/<[^>]+>/g, '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
    if (!s) return false;
    if (/^(السلام\s+عليكم(\s+ورحمة\s+الله(\s+وبركاته)?)?|وعليكم\s+السلام(\s+ورحمة\s+الله(\s+وبركاته)?)?|صباح\s+الخير|صباح\s+النور|مساء\s+الخير|مساء\s+النور|أهلاً\s+وسهلاً|اهلا\s+وسهلا|أهلاً\s+بكم|اهلا\s+بيكم|مرحباً\s+بكم|كل\s+سنة\s+و(?:انت|أنت)\s+طيب)/i.test(s)) {
        return true;
    }
    if (/^(الحمد\s*لله|ولله\s+الحمد|(?:إن|ان|إِنْ)\s*شاء\s*الله|ما\s*شاء\s*الله|بسم\s+الله(\s+الرحمن\s+الرحيم)?|جزاك\s+الله(\s+(?:خيراً|خيرا|خير))?|صلى\s+الله(\s+عليه\s+وسلم)?|صل\s+الله(\s+عليه\s+وسلم)?|لا\s+(?:إله|اله)\s+(?:إلا|الا)\s+الله|لا\s+حول\s+ولا\s+قوة\s+(?:إلا|الا)\s+بالله|بارك\s+الله(\s+فيك)?|سبحان\s+الله|(?:أستغفر|استغفر)\s+الله|الله\s+(?:أكبر|اكبر)|تبارك\s+الله|توكلنا\s+على\s+الله|حسبنا\s+الله|شكراً(\s+جزيلاً|\s+ليكم|\s+لك)?|شكرا(\s+جزيلا|\s+ليكم|\s+لك)?)/i.test(s)) {
        return true;
    }
    return false;
}

function _isImportantTerm(text) {
    if (!text) return false;
    var clean = String(text).replace(/<[^>]+>/g, '').trim();
    if (!clean || _isGreetingOrReligiousCompound(clean)) return false;
    if (_anyheroesproAtomicPercent(clean)) return true;
    // Any genuine English term/brand/medical keyword (after Franco has been converted to Arabic) is highlighted
    if (/[A-Za-z]{2,}/.test(clean)) return true;
    var norm = clean.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
    if (/^(?:احنا|انا|وانا|واحنا|هو|وهو|هي|وهي|انت|اللي|في|من|علي|عن|مع|الي|ما|يا|لا|ولا|ده|دي|دول|كده|عشان|علشان|كان|كانت|كل|بس|يعني|طبعا|اصلا|كمان|جدا|اوي|حاجه|حاجات|دلوقتي|النهارده)$/i.test(norm)) {
        return false;
    }
    // Domain-general core topic pillars (Goal, Habit, Treatment, Medication, Secret/Rule, Numbers+Units)
    if (/^(?:و|ف|ب|ل|ك)?(?:ال)?(?:هدف|اهداف|هدفك|عاده|عادات|عادتك|روتين|علاج|علاجات|دواء|دوا|ادويه|جرعه|جرعات|فيتامين|فيتامينات|مكمل|مكملات|مغنيسيوم|ماغنيسيوم|كورتيزول|انسولين|هرمون|هرمونات|تشخيص|وقايه|شفاء|تحذير|خطوره|سر|اسرار|قاعده|قواعد|اساسيات)(?:\s+[^\s]+)?$/i.test(norm)) {
        return true;
    }
    if (/(?:\d+|[0-9٠-٩]+)\s*(?:%|في\s*الميه|سنه|سنين|ساعه|ساعات|يوم|ايام|اسبوع|اسبوعين|شهر|شهور|درجه|جنيه|دولار|كيلو|جرام|ملي|جلسه|جلسات)/i.test(norm)) {
        return true;
    }
    return /(الأطراف\s+الصناعية|بالأطراف\s+الصناعية|القدم\s+السكري|مشط\s+القدم|مفصل\s+الكاحل|مفصل\s+الركبة|قطع\s+رباط\s+صليبي|حب\s+الشباب|آثار\s+الحبوب|الذكاء\s+الاصطناعي|البطاقة\s+الرقمية|أمراض\s+المخ\s+والأعصاب|جراحة\s+القلب\s+والصدر|المقطم|قصر\s+العيني|مستشفى\s+[^\s]+|عيادات\s+[^\s]+|شركة\s+[^\s]+|دكتور\s+[^\s]+|دكتورة\s+[^\s]+|أستاذ\s+[^\s]+|أستاذة\s+[^\s]+|مهندس\s+[^\s]+|مهندسة\s+[^\s]+|استشاري|استشارية|بروفيسور)/i.test(clean);
}

// ═══════════════════════════════════════════════════════════════
// 🛡️ ZERO ORPHAN PARTICLES, PREPOSITIONS & PRONOUNS ENGINE (منع الحروف والكلمات اليتيمة)
// ═══════════════════════════════════════════════════════════════

var ORPHAN_PARTICLE_REGEX = /^(ل|لـ|لل|للـ|من|في|مع|عن|إلى|الي|على|علي|ب|بـ|ك|كـ|ما|يا|لا|ولا|و|ف|فـ|فا|إن|ان|أن|لأن|لإن|وإن|فإن|كل|زي|أنا|وأنا|وانا|هو|وهو|هي|وهي|إحنا|واحنا|احنا|انت|وانت|انتي|وانتي|الـ|ال|بالـ|بال|والـ|وال|فالـ|فال|كالـ|كال)$/i;
// Trailing orphan check ONLY matches true dangling particles/prepositions at the end of a phrase (NEVER pronouns or "كل", so "إن إحنا", "لأن إحنا", "فا هي" do NOT snowball!)
var ENDS_WITH_ORPHAN_REGEX = /\s+(ل|لـ|لل|للـ|من|في|مع|عن|إلى|الي|على|علي|ب|بـ|ك|كـ|ما|يا|لا|ولا|و|ف|فـ|فا|إن|ان|أن|لأن|لإن|وإن|فإن|زي|الـ|ال|بالـ|بال|والـ|وال|فالـ|فال|كالـ|كال)$/i;

function isOrphanToken(text) {
    if (!text) return false;
    var clean = text.replace(/<[^>]+>/g, '').trim();
    return ORPHAN_PARTICLE_REGEX.test(clean);
}

function endsWithOrphanToken(text) {
    if (!text) return false;
    var clean = text.replace(/<[^>]+>/g, '').trim();
    return ENDS_WITH_ORPHAN_REGEX.test(clean);
}

function formatMergedOrphan(orphan, next) {
    var o = (orphan || '').trim();
    var n = (next || '').trim();
    if (!o) return n;
    if (!n) return o;
    // Format "ل" or "لـ" before numbers or words: e.g. "ل" + "40" -> "لـ 40"
    if (/^(ل|لـ)$/i.test(o)) {
        return "لـ " + n;
    }
    if (/^(لل|للـ)$/i.test(o)) {
        return /^[A-Za-z0-9]/.test(n) ? ("للـ " + n) : (n.startsWith('ال') ? ('لل' + n.slice(2)) : ('لل' + n));
    }
    // "ب" or "بـ" before English/number:
    if (/^(ب|بـ)$/i.test(o) && /^[A-Za-z0-9]/.test(n)) {
        return "بـ " + n;
    }
    // "الـ" / "ال" / "بالـ" / "والـ" / "للـ" / "كالـ" / "فالـ" before any word:
    var mDefPrefix = o.match(/^(و|ف)?(ب|ك|ل)?الـ?$/i);
    if (mDefPrefix || o.endsWith('الـ')) {
        if (/^[\u0600-\u06FF]/.test(n)) {
            if (mDefPrefix) {
                var leadConj = mDefPrefix[1] || '';
                var leadPrep = mDefPrefix[2] || '';
                if (leadPrep === 'ل') {
                    return leadConj + 'لل' + (n.startsWith('ال') ? n.slice(2) : n);
                }
                return leadConj + leadPrep + (n.startsWith('ال') ? n : ('ال' + n));
            }
            return o.endsWith('ـ') ? (o.replace(/ـ+$/, '') + (n.startsWith('ال') ? n.slice(2) : n)) : (n.startsWith('ال') ? n : ('ال' + n));
        } else {
            var basePfx = o.replace(/ـ+$/, '');
            return basePfx + "ـ " + n;
        }
    }
    // Number before any word (e.g. "90" + "درجة" -> "90 درجة")
    if (/^(\d+|[0-9٠-٩]+)(\.\d+)?%?$/.test(o) || /^((?:لـ|ل|من|في)\s+)?(?:\d+|[0-9٠-٩]+)/i.test(o)) {
        return o + " " + n;
    }
    return o + " " + n;
}

/**
 * 🛡️ Enforce No Orphan Particles, Prepositions & Pronouns across any array of caption cues.
 * Also handles strict entity detachment for "عيادات مستشفى المقطم وأنا" -> "مستشفى المقطم" + "وأنا جاي".
 */
function enforceNoOrphansPass(cues) {
    if (!cues || cues.length === 0) return [];

    // Step A: Entity boundary detachment pass
    var detached = [];
    for (var i = 0; i < cues.length; i++) {
        var c = cues[i];
        var text = (c.text || c.word || '').trim();
        if (!text) continue;

        // Specific fix for "عيادات مستشفى المقطم وأنا" / "مستشفى المقطم وأنا"
        var mHos = text.match(/^(.*?)(\s*مستشفى\s+المقطم(?:\s+التخصصي)?)\s+(وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|لما|علشان|عشان|و|ف)(.*)$/i);
        if (mHos) {
            var prefixPart = mHos[1].trim(); // e.g. "عيادات"
            var hospitalPart = mHos[2].trim(); // "مستشفى المقطم"
            var trailingPart = (mHos[3] + (mHos[4] || '')).trim(); // "وأنا"

            var dur = Math.max(0.3, (c.end || 0) - (c.start || 0));
            var partsCount = (prefixPart ? 1 : 0) + 1 + 1;
            var t0 = c.start || 0;
            var tStep = dur / partsCount;

            if (prefixPart) {
                detached.push({
                    start: Math.round(t0 * 1000) / 1000,
                    end: Math.round((t0 + tStep) * 1000) / 1000,
                    text: prefixPart,
                    important: false,
                    ids: c.ids || null
                });
                t0 += tStep;
            }
            detached.push({
                start: Math.round(t0 * 1000) / 1000,
                end: Math.round((t0 + tStep) * 1000) / 1000,
                text: hospitalPart,
                important: true,
                ids: c.ids || null
            });
            t0 += tStep;
            detached.push({
                start: Math.round(t0 * 1000) / 1000,
                end: Math.round((c.end || (t0 + tStep)) * 1000) / 1000,
                text: trailingPart,
                important: false,
                ids: c.ids || null
            });
            continue;
        }

        // Generic trailing pronoun/conjunction detachment from multi-word entity
        var mGen = text.match(/^(.*?)\s+(وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|وانت|انت|وانتي|انتي|و|ف)$/i);
        if (mGen && mGen[1].split(/\s+/).length >= 2) {
            var mainPart = mGen[1].trim();
            var trPart = mGen[2].trim();
            var durG = Math.max(0.3, (c.end || 0) - (c.start || 0));
            var midT = (c.start || 0) + (durG * 0.7);

            detached.push({
                start: Math.round((c.start || 0) * 1000) / 1000,
                end: Math.round(midT * 1000) / 1000,
                text: mainPart,
                important: c.important,
                ids: c.ids || null
            });
            detached.push({
                start: Math.round(midT * 1000) / 1000,
                end: Math.round((c.end || (midT + 0.3)) * 1000) / 1000,
                text: trPart,
                important: false,
                ids: c.ids || null
            });
            continue;
        }

        detached.push(c);
    }

    // Step B: Orphan lookahead merger pass
    var merged = [];
    var idx = 0;
    while (idx < detached.length) {
        var cur = Object.assign({}, detached[idx]);
        var curText = (cur.text || cur.word || '').trim();

        // While curText is an orphan OR ends with an orphan particle, absorb the next cue ONLY if contiguous (gap <= 1.25s)!
        while ((isOrphanToken(curText) || endsWithOrphanToken(curText)) && (idx + 1 < detached.length) && (((Number(detached[idx + 1].start) || 0) - (Number(cur.end) || 0)) <= 1.25)) {
            var nxt = detached[idx + 1];
            var nxtText = (nxt.text || nxt.word || '').trim();

            var prevWordsArr = Array.isArray(cur.words) && cur.words.length > 0
                ? cur.words.slice()
                : [{ text: curText, start: cur.start, end: cur.end, acousticStart: cur.start, acousticEnd: cur.end, important: !!cur.important }];
            var nxtWordsArr = Array.isArray(nxt.words) && nxt.words.length > 0
                ? nxt.words.slice()
                : [{ text: nxtText, start: nxt.start, end: nxt.end, acousticStart: nxt.start, acousticEnd: nxt.end, important: !!nxt.important }];
            curText = formatMergedOrphan(curText, nxtText);
            cur.text = curText;
            cur.end = nxt.end;
            cur.acousticStart = typeof cur.acousticStart === 'number' ? cur.acousticStart : cur.start;
            cur.acousticEnd = typeof nxt.acousticEnd === 'number' ? nxt.acousticEnd : nxt.end;
            cur.words = prevWordsArr.concat(nxtWordsArr);
            cur.important = cur.important || nxt.important || _isImportantTerm(curText);
            if (cur.ids && nxt.ids) {
                cur.ids = cur.ids.concat(nxt.ids);
            }
            idx++; // consumed next
        }

        // Clean up any solitary "ل" before numbers (e.g. "ل 40" -> "لـ 40")
        curText = curText.replace(/(^|\s)ل\s+(\d+)/g, '$1لـ $2');
        cur.text = curText;

        merged.push(cur);
        idx++;
    }

    // Step C: Edge case - if the very last item in the entire list ended up as an orphan (only if within 1.25s of prev!)
    if (merged.length > 1) {
        var last = merged[merged.length - 1];
        var prevLast = merged[merged.length - 2];
        var lastText = (last.text || last.word || '').trim();
        if (isOrphanToken(lastText) && (((Number(last.start) || 0) - (Number(prevLast.end) || 0)) <= 1.25)) {
            var prev = prevLast;
            prev.end = last.end;
            prev.text = (prev.text + ' ' + lastText).trim();
            if (prev.ids && last.ids) {
                prev.ids = prev.ids.concat(last.ids);
            }
            merged.pop();
        }
    }

    return merged;
}

/**
 * 🔗 ENTITY & PREFIX WELDER (Triple-Layer Safety Engine)
 * Seamlessly merges split companies, prefixes ("لـ"), and compound phrases across chunks.
 */
function _weldCompoundEntities(items) {
    if (!items || items.length < 2) return items || [];

    var welded = [];
    var i = 0;

    while (i < items.length) {
        var cur = items[i];
        var next = (i + 1 < items.length) ? items[i + 1] : null;
        if (next && ((Number(next.start) || 0) - (Number(cur.end) || 0)) > 1.25) next = null;
        var next2 = (next && i + 2 < items.length) ? items[i + 2] : null;
        if (next2 && ((Number(next2.start) || 0) - (Number(next.end) || 0)) > 1.25) next2 = null;

        var curText = _correctEgyptianSpeechAnomalies((cur.text || cur.word || '').trim());
        var nextText = next ? _correctEgyptianSpeechAnomalies((next.text || next.word || '').trim()) : '';
        var next2Text = next2 ? _correctEgyptianSpeechAnomalies((next2.text || next2.word || '').trim()) : '';

        // Skip vocal fillers ("الزن") from welded entity captions
        if (isVocalFillerToken(curText)) {
            i++;
            continue;
        }

        // 00. Single-token normalization of compound religious expressions & greetings:
        if (/^(الحمدلله|الحمدللّه)$/i.test(curText)) {
            welded.push({
                text: "الحمد لله",
                start: cur.start,
                end: cur.end,
                important: false,
                ids: cur.ids || []
            });
            i++;
            continue;
        }
        if (/^(انشاءالله|إنشاءالله|انشاء\s*الله|إنشاء\s*الله|ان\s*شاء\s*الله|إن\s*شاء\s*الله)$/i.test(curText)) {
            welded.push({
                text: "إن شاء الله",
                start: cur.start,
                end: cur.end,
                important: false,
                ids: cur.ids || []
            });
            i++;
            continue;
        }
        if (/^(ماشاءالله|ما\s*شاء\s*الله|ماشاء\s*الله)$/i.test(curText)) {
            welded.push({
                text: "ما شاء الله",
                start: cur.start,
                end: cur.end,
                important: false,
                ids: cur.ids || []
            });
            i++;
            continue;
        }

        // 0a. Preposition + Number welding (e.g. "ل" + "40" -> "لـ 40", "من" + "38" -> "من 38")
        if (/^(لـ|ل)$/i.test(curText) && next && /^\d+$/.test(nextText)) {
            welded.push({
                text: "لـ " + nextText,
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^من$/i.test(curText) && next && /^\d+$/.test(nextText)) {
            welded.push({
                text: "من " + nextText,
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^(إلى|الي|في)$/i.test(curText) && next && /^\d+$/.test(nextText)) {
            welded.push({
                text: curText + " " + nextText,
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 0b. Specific Entity Integrity: "عيادات" + "مستشفى" + "المقطم"
        // Golden Rule: "مستشفى المقطم تنزل لوحدها ووأنا تتشال"
        if (/^(عيادات|عيادة)$/i.test(curText) && next && /^مستشفى$/i.test(nextText) && next2 && /^المقطم$/i.test(next2Text)) {
            var next3 = (next2 && i + 3 < items.length && ((Number(items[i + 3].start) || 0) - (Number(next2.end) || 0)) <= 1.25) ? items[i + 3] : null;
            var next3Text = next3 ? (next3.text || '').trim() : '';
            var isSpecialized = /^التخصصي$/i.test(next3Text);
            welded.push({
                text: "عيادات",
                start: cur.start,
                end: cur.end,
                important: false,
                ids: cur.ids || []
            });
            welded.push({
                text: isSpecialized ? "مستشفى المقطم التخصصي" : "مستشفى المقطم",
                start: next.start,
                end: isSpecialized ? next3.end : next2.end,
                important: true,
                ids: (next.ids || []).concat(next2.ids || []).concat(isSpecialized ? (next3.ids || []) : [])
            });
            i += isSpecialized ? 4 : 3;
            continue;
        }
        if (/^مستشفى$/i.test(curText) && next && /^المقطم$/i.test(nextText)) {
            var next2TextRaw = next2 ? (next2.text || '').trim() : '';
            var isSpecialized2 = /^التخصصي$/i.test(next2TextRaw);
            welded.push({
                text: isSpecialized2 ? "مستشفى المقطم التخصصي" : "مستشفى المقطم",
                start: cur.start,
                end: isSpecialized2 ? next2.end : next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(isSpecialized2 ? (next2.ids || []) : [])
            });
            i += isSpecialized2 ? 3 : 2;
            continue;
        }

        // 0A. Rule 29: Mixed Spoken ("شركة" / "لشركة" / "كشركة") + ("الأهلي") + ("medical" / "Medical") -> "Al Ahly Medical Company"
        if (/^(لـ?\s*شرك[ةه]|كشرك[ةه]|بشرك[ةه]|شرك[ةه])$/i.test(curText) && /^(الأهلي|الاهلي|Al\s+Ahly)$/i.test(nextText) && /^(medical|ميديكال)$/i.test(next2Text)) {
            var leadMix = /^ل/i.test(curText) ? 'لـ ' : (/^ك/i.test(curText) ? 'كـ ' : (/^ب/i.test(curText) ? 'بـ ' : ''));
            welded.push({
                text: leadMix + "Al Ahly Medical Company",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 0B. Rule 29 & Rule 27.6: ("الأهلي" / "لـ الأهلي") + ("medical" / "Medical") WITHOUT "شركة" or "Company" -> "Al Ahly Medical" (never invent unspoken Company!)
        if (/^(لأهل|لاهل|لـ\s*الأهلي|لـ\s*الاهلي|لأهلي|لاهلي|الأهلي|الاهلي|Al\s+Ahly)$/i.test(curText) && /^(medical|ميديكال)$/i.test(nextText) && !/^(company|كامبني|كمبني)$/i.test(next2Text)) {
            var leadNoCo = /^(لأهل|لاهل|لـ|لأهلي|لاهلي)/i.test(curText) ? 'لـ ' : '';
            welded.push({
                text: leadNoCo + "Al Ahly Medical",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 0C. Rule 29.2 & Rule 27.5: 100% Pure Arabic ("شركة" / "كشركة" / "لشركة") + "الأهلي" + ("للخدمات" / "لخدمات") + ("الطبية" / "طبية") -> Pure Arabic Verbatim across any 2/3/4-item split!
        var next3 = (next2 && i + 3 < items.length && ((Number(items[i + 3].start) || 0) - (Number(next2.end) || 0)) <= 1.25) ? items[i + 3] : null;
        var next3Text = next3 ? String(next3.text || '').trim() : '';
        var cands0C = [
            { span: 4, endItem: next3, list: [cur, next, next2, next3], str: [curText, nextText, next2Text, next3Text].join(' ').trim() },
            { span: 3, endItem: next2, list: [cur, next, next2], str: [curText, nextText, next2Text].join(' ').trim() },
            { span: 2, endItem: next, list: [cur, next], str: [curText, nextText].join(' ').trim() }
        ];
        var matched0C = null;
        for (var c0i = 0; c0i < cands0C.length; c0i++) {
            var c0 = cands0C[c0i];
            if (!c0.endItem) continue;
            var m0C = c0.str.match(/^(لـ?\s*شرك[ةه]|كشرك[ةه]|بشرك[ةه]|شرك[ةه])\s+(الأهلي|الاهلي)\s+(للخدمات|لخدمات)\s+(الطبية|الطبيه|طبية|طبيه)$/);
            if (m0C) {
                matched0C = { span: c0.span, endItem: c0.endItem, list: c0.list, m: m0C };
                break;
            }
        }
        if (matched0C) {
            var normCoAny = matched0C.m[1].replace(/شركه/g, 'شركة');
            var normMedAny = matched0C.m[4].replace(/الطبيه/g, 'الطبية').replace(/طبيه/g, 'طبية');
            var mergedIds0C = [];
            for (var li0 = 0; li0 < matched0C.list.length; li0++) {
                if (matched0C.list[li0] && Array.isArray(matched0C.list[li0].ids)) {
                    mergedIds0C = mergedIds0C.concat(matched0C.list[li0].ids);
                }
            }
            welded.push({
                text: normCoAny + ' الأهلي ' + matched0C.m[3] + ' ' + normMedAny,
                start: cur.start,
                end: matched0C.endItem.end,
                important: true,
                ids: mergedIds0C
            });
            i += matched0C.span;
            continue;
        }

        // 1. "لأهل" / "لاهل" / "لـ الأهلي" + "Medical Company" / "ميديكال كامبني" -> "لـ Al Ahly Medical Company"
        if (/^(لأهل|لاهل|لـ\s*الأهلي|لـ\s*الاهلي|لأهلي|لاهلي)$/i.test(curText) && /^Medical\s+Company$/i.test(nextText)) {
            welded.push({
                text: "لـ Al Ahly Medical Company",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 2. "لأهل" / "لاهل" + "Medical" + "Company" (3 items)
        if (/^(لأهل|لاهل|لـ\s*الأهلي|لـ\s*الاهلي|لأهلي|لاهلي)$/i.test(curText) && /^Medical$/i.test(nextText) && /^Company$/i.test(next2Text)) {
            welded.push({
                text: "لـ Al Ahly Medical Company",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 3. "Al Ahly" + "Medical Company" -> "Al Ahly Medical Company"
        if (/^(Al\s+Ahly|الأهلي|الاهلي)$/i.test(curText) && /^Medical\s+Company$/i.test(nextText)) {
            welded.push({
                text: "Al Ahly Medical Company",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 4. "Al Ahly" + "Medical" + "Company" (3 items)
        if (/^(Al\s+Ahly|الأهلي|الاهلي)$/i.test(curText) && /^Medical$/i.test(nextText) && /^Company$/i.test(next2Text)) {
            welded.push({
                text: "Al Ahly Medical Company",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 5. "Senior" + "Medical Network" -> "Senior Medical Network"
        if (/^Senior$/i.test(curText) && /^Medical\s+Network$/i.test(nextText)) {
            welded.push({
                text: "Senior Medical Network",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^Senior$/i.test(curText) && /^Medical$/i.test(nextText) && /^Network$/i.test(next2Text)) {
            welded.push({
                text: "Senior Medical Network",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 6. "زي" + "ما" / "ما حضراتكم عارفين"
        if (/^زي$/i.test(curText) && /^ما(\s+.*)?$/i.test(nextText)) {
            welded.push({
                text: "زي " + nextText,
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 7. "دكتور" / "دكتورة" / "أستاذ" / "مهندس" + Name (2 or 3 tokens: e.g. "دكتور كريم أحمد")
        var _entityStopWords = /^(في|من|مع|على|علي|إلى|الي|عن|ب|بـ|ل|لـ|أن|إن|هو|وهو|هي|وهي|أنا|وانا|وأنا|إحنا|واحنا|احنا|انت|وانت|انتي|وانتي|هم|وهم|هن|وهن|لما|بعد|قبل|عشان|علشان|و|أو|ثم|ف|فـ|ده|دي|كده|قال|قلنا|كان|كانت|كنت|اللي|ما|زي|جاي|رايح)$/;
        if (/^(دكتور|دكتورة|أستاذ|أستاذة|مهندس|مهندسة|بروفيسور|استشاري|استشارية)$/i.test(curText) && next && nextText && !_entityStopWords.test(nextText)) {
            if (next2 && next2Text && !_entityStopWords.test(next2Text) && next2Text.split(' ').length <= 1) {
                welded.push({
                    text: curText + " " + nextText + " " + next2Text,
                    start: cur.start,
                    end: next2.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
                });
                i += 3;
                continue;
            } else {
                welded.push({
                    text: curText + " " + nextText,
                    start: cur.start,
                    end: next.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || [])
                });
                i += 2;
                continue;
            }
        }

        // 7b. "(و/ك/ل/ب)شركة" / "(و)مستشفى" / "(و)مجموعة" / "مركز" / "عيادة" + bounded entity name
        // Strictly bounded suffixes prevent swallowing verbs or next phrases (e.g. "مستشفى كليوباترا" stops before "Vaccine", "لشركة AMC" stops before "إنها")!
        var _orgHeadRegex = /^(?:و|ف)?(?:ك|ل|ب)?(شركة|شركه|مستشفى|مستشفي|مجموعة|مجموعه|مركز|عيادة|عياده|عيادات|مجمع|مؤسسة|مؤسسه|شبكة|شبكه)$/i;
        var _orgMidAllowed = /^(للخدمات|لخدمات|الأهلي|الاهلي|المقطم|التخصصي|التخصصية|الطبية|الطبيه|طبية|طبيه|العالمي|العالمية|المتكامل|الدولية|الدولي|الحديث|العام|Medical|Health|Care)$/i;
        var _orgTailAllowed = /^(الطبية|الطبيه|طبية|طبيه|التخصصي|التخصصية|العالمي|العالمية|المتكامل|الدولية|الدولي|Company|Clinic|Hospital|Group|Network|Center)$/i;
        if (_orgHeadRegex.test(curText) && next && nextText && !_entityStopWords.test(nextText)) {
            var next3 = (next2 && i + 3 < items.length && ((Number(items[i + 3].start) || 0) - (Number(next2.end) || 0)) <= 1.25) ? items[i + 3] : null;
            var next3Text = next3 ? (next3.text || '').trim() : '';
            var normHead = curText.replace(/شركه/g, 'شركة').replace(/مستشفي/g, 'مستشفى').replace(/مجموعه/g, 'مجموعة');
            if (next2 && next2Text && !_entityStopWords.test(next2Text) && (_orgMidAllowed.test(next2Text) || _orgTailAllowed.test(next2Text))) {
                if (next3 && next3Text && _orgTailAllowed.test(next3Text)) {
                    var normTail4 = next3Text.replace(/طبيه/g, 'طبية');
                    welded.push({
                        text: normHead + " " + nextText + " " + next2Text + " " + normTail4,
                        start: cur.start,
                        end: next3.end,
                        important: true,
                        ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3.ids || [])
                    });
                    i += 4;
                    continue;
                }
                welded.push({
                    text: normHead + " " + nextText + " " + next2Text,
                    start: cur.start,
                    end: next2.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
                });
                i += 3;
                continue;
            } else {
                welded.push({
                    text: normHead + " " + nextText,
                    start: cur.start,
                    end: next.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || [])
                });
                i += 2;
                continue;
            }
        }

        // 8. "CAT-CAM" + "Technology"
        if (/^CAT-CAM$/i.test(curText) && /^Technology$/i.test(nextText)) {
            welded.push({
                text: "CAT-CAM Technology",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 9. "Human" + "Error"
        if (/^Human$/i.test(curText) && /^Error$/i.test(nextText)) {
            welded.push({
                text: "Human Error",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 10. "Long Term" + "Quality"
        if (/^Long\s+Term$/i.test(curText) && /^Quality$/i.test(nextText)) {
            welded.push({
                text: "Long Term Quality",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 11. "After" + "Service"
        if (/^After$/i.test(curText) && /^Service$/i.test(nextText)) {
            welded.push({
                text: "After Service",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 12. "High" + "Heels" -> "High Heels"
        if (/^High$/i.test(curText) && /^Heels?$/i.test(nextText)) {
            welded.push({
                text: "High Heels",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 13. "Blood" / "بلات" / "بلاد" + "Flow" / "فلو" -> "Blood Flow"
        if (/^(و)?(الـ?\s*)?(بلات|بلاد|بلد|بلت|Blood)$/i.test(curText) && /^(فلو|فلوو|Flow)$/i.test(nextText)) {
            var pfx = /^و/i.test(curText) ? 'و ' : '';
            welded.push({
                text: pfx + "Blood Flow",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 14. "High" / "هاي" + "Heels" / "هيلز" -> "High Heels"
        if (/^(و)?(الـ?\s*)?(هاي|High)$/i.test(curText) && /^(هيلز|هيل|Heels?)$/i.test(nextText)) {
            var pfx = /^و/i.test(curText) ? 'و ' : '';
            welded.push({
                text: pfx + "High Heels",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 15. "البيس" / "بيس" / "Best" + "سلوشن" / "سوليوشن" / "Solution" -> "Best Solution"
        if (/^(و)?(الـ?\s*)?(البيس|بيس|البيست|بيست|Best|Base)$/i.test(curText) && /^(سلوشن|سوليوشن|سليوشن|Solution)$/i.test(nextText)) {
            var pfx = /^و/i.test(curText) ? 'و ' : '';
            welded.push({
                text: pfx + "Best Solution",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 16. "باك" / "الباك" / "Back" + "سبورت" / "السبورت" / "Support" -> "Back Support"
        if (/^(و)?(الـ?\s*)?(باك|الباك|Back)$/i.test(curText) && /^(سبورت|السبورت|Support)$/i.test(nextText)) {
            var pfx = /^و/i.test(curText) ? 'و ' : '';
            welded.push({
                text: pfx + "Back Support",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 17. "Thanks" + "to" + "Ivan Clinic"
        if (/^Thanks$/i.test(curText) && /^to$/i.test(nextText) && next2 && /^(Ivan\s+Clinic|ايفان\s+كلينك)$/i.test(next2Text)) {
            welded.push({
                text: "Thanks to Ivan Clinic",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 18. "ايفان" / "Ivan" + "كلينك" / "Clinic" -> "Ivan Clinic"
        if (/^(و)?(الـ?\s*)?(ايفان|الإيفان|Ivan)$/i.test(curText) && /^(كلينك|كلينيك|Clinic)$/i.test(nextText)) {
            var pfx = /^و/i.test(curText) ? 'و ' : '';
            welded.push({
                text: pfx + "Ivan Clinic",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 19. "Basilar" + "Blood Flow" / "Artery"
        if (/^Basilar$/i.test(curText) && /^(Blood\s+Flow|Artery)$/i.test(nextText)) {
            welded.push({
                text: "Basilar " + nextText,
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 20. "Carotid" + "Artery"
        if (/^Carotid$/i.test(curText) && /^Artery$/i.test(nextText)) {
            welded.push({
                text: "Carotid Artery",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 21. "لـ" / "ل" + "Best Solution" / "Back Support" / "Ivan Clinic"
        if (/^(لـ|ل)$/i.test(curText) && /^(Best\s+Solution|Back\s+Support|Ivan\s+Clinic)$/i.test(nextText)) {
            welded.push({
                text: "لـ " + nextText,
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 22. Fix solitary "لأهل" / "لاهل" if it somehow remained alone
        if (/^(لأهل|لاهل)$/i.test(curText)) {
            cur.text = "لـ Al Ahly";
            cur.important = true;
        }

        // 23. Greetings: "السلام عليكم ورحمة الله وبركاته" / "السلام عليكم"
        if (/^السلام$/i.test(curText) && next && /^عليكم$/i.test(nextText)) {
            var next3 = (next2 && i + 3 < items.length && ((Number(items[i + 3].start) || 0) - (Number(next2.end) || 0)) <= 1.25) ? items[i + 3] : null;
            var next4 = (next3 && i + 4 < items.length && ((Number(items[i + 4].start) || 0) - (Number(next3.end) || 0)) <= 1.25) ? items[i + 4] : null;
            var next3Text = next3 ? (next3.text || '').trim() : '';
            var next4Text = next4 ? (next4.text || '').trim() : '';

            if (next2 && /^ورحمة\s+الله\s+وبركاته$/i.test(next2Text)) {
                welded.push({
                    text: "السلام عليكم ورحمة الله وبركاته",
                    start: cur.start,
                    end: next2.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
                });
                i += 3;
                continue;
            } else if (next2 && /^ورحمة$/i.test(next2Text) && next3 && /^الله$/i.test(next3Text) && next4 && /^وبركاته$/i.test(next4Text)) {
                welded.push({
                    text: "السلام عليكم ورحمة الله وبركاته",
                    start: cur.start,
                    end: next4.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3.ids || []).concat(next4.ids || [])
                });
                i += 5;
                continue;
            } else {
                welded.push({
                    text: "السلام عليكم",
                    start: cur.start,
                    end: next.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || [])
                });
                i += 2;
                continue;
            }
        }
        if (/^السلام\s+عليكم$/i.test(curText) && next && /^ورحمة\s+الله\s+وبركاته$/i.test(nextText)) {
            welded.push({
                text: "السلام عليكم ورحمة الله وبركاته",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 24. "وعليكم السلام" / "وعليكم السلام ورحمة الله وبركاته"
        if (/^وعليكم$/i.test(curText) && next && /^السلام$/i.test(nextText)) {
            var next3 = (next2 && i + 3 < items.length && ((Number(items[i + 3].start) || 0) - (Number(next2.end) || 0)) <= 1.25) ? items[i + 3] : null;
            var next4 = (next3 && i + 4 < items.length && ((Number(items[i + 4].start) || 0) - (Number(next3.end) || 0)) <= 1.25) ? items[i + 4] : null;
            var next3Text = next3 ? (next3.text || '').trim() : '';
            var next4Text = next4 ? (next4.text || '').trim() : '';

            if (next2 && /^ورحمة\s+الله\s+وبركاته$/i.test(next2Text)) {
                welded.push({
                    text: "وعليكم السلام ورحمة الله وبركاته",
                    start: cur.start,
                    end: next2.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
                });
                i += 3;
                continue;
            } else if (next2 && /^ورحمة$/i.test(next2Text) && next3 && /^الله$/i.test(next3Text) && next4 && /^وبركاته$/i.test(next4Text)) {
                welded.push({
                    text: "وعليكم السلام ورحمة الله وبركاته",
                    start: cur.start,
                    end: next4.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3.ids || []).concat(next4.ids || [])
                });
                i += 5;
                continue;
            } else {
                welded.push({
                    text: "وعليكم السلام",
                    start: cur.start,
                    end: next.end,
                    important: false,
                    ids: (cur.ids || []).concat(next.ids || [])
                });
                i += 2;
                continue;
            }
        }
        if (/^وعليكم\s+السلام$/i.test(curText) && next && /^ورحمة\s+الله\s+وبركاته$/i.test(nextText)) {
            welded.push({
                text: "وعليكم السلام ورحمة الله وبركاته",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 25. "صباح" + "الخير" / "مساء" + "الخير" / "أهلاً" + "وسهلاً"
        if (/^(صباح|مساء)$/i.test(curText) && next && /^الخير$/i.test(nextText)) {
            welded.push({
                text: curText + " الخير",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^أهلاً$/i.test(curText) && next && /^وسهلاً$/i.test(nextText)) {
            welded.push({
                text: "أهلاً وسهلاً",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 26. Sacred Religious Compounds & Expressions:
        // 26a. "إن شاء الله" (3 tokens: "إن"/"ان"/"إِنْ" + "شاء" + "الله", or 2 tokens: "انشاء"/"إنشاء" + "الله")
        if (/^(إن|ان|إِنْ)$/i.test(curText) && next && /^شاء$/i.test(nextText) && next2 && /^الله$/i.test(next2Text)) {
            welded.push({
                text: "إن شاء الله",
                start: cur.start,
                end: next2.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }
        if (/^(انشاء|إنشاء)$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            welded.push({
                text: "إن شاء الله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 26b. "الحمد لله" ("الحمد" / "ولله الحمد" + "لله" / "للّه")
        if (/^(الحمد|ولله\s+الحمد)$/i.test(curText) && next && /^(لله|للّه)$/i.test(nextText)) {
            welded.push({
                text: "الحمد لله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 26c. "ما شاء الله" ("ما" + "شاء" + "الله", or "ماشاء" + "الله")
        if (/^ما$/i.test(curText) && next && /^شاء$/i.test(nextText) && next2 && /^الله$/i.test(next2Text)) {
            welded.push({
                text: "ما شاء الله",
                start: cur.start,
                end: next2.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }
        if (/^(ماشاء|ما\s*شاء)$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            welded.push({
                text: "ما شاء الله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 26d. "بسم الله الرحمن الرحيم" (4 tokens) or "بسم الله" (2 tokens)
        var next3Rel = (i + 3 < items.length) ? items[i + 3] : null;
        var next3RelText = next3Rel ? _correctEgyptianSpeechAnomalies((next3Rel.text || next3Rel.word || '').trim()) : '';
        if (/^بسم$/i.test(curText) && next && /^الله$/i.test(nextText) && next2 && /^الرحمن$/i.test(next2Text) && next3Rel && /^الرحيم$/i.test(next3RelText)) {
            welded.push({
                text: "بسم الله الرحمن الرحيم",
                start: cur.start,
                end: next3Rel.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3Rel.ids || [])
            });
            i += 4;
            continue;
        }
        if (/^بسم$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            welded.push({
                text: "بسم الله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 26e. "لا إله إلا الله"
        if (/^لا$/i.test(curText) && next && /^(إله|اله)$/i.test(nextText) && next2 && /^(إلا|الا)$/i.test(next2Text) && next3Rel && /^الله$/i.test(next3RelText)) {
            welded.push({
                text: "لا إله إلا الله",
                start: cur.start,
                end: next3Rel.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3Rel.ids || [])
            });
            i += 4;
            continue;
        }

        // 26f. "صلى الله عليه وسلم"
        if (/^(صلى|صل)$/i.test(curText) && next && /^الله$/i.test(nextText) && next2 && /^عليه$/i.test(next2Text) && next3Rel && /^وسلم$/i.test(next3RelText)) {
            welded.push({
                text: "صلى الله عليه وسلم",
                start: cur.start,
                end: next3Rel.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []).concat(next3Rel.ids || [])
            });
            i += 4;
            continue;
        }

        // 26g. "سبحان الله" / "أستغفر الله" / "جزاك الله خيراً"
        if (/^سبحان$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            welded.push({
                text: "سبحان الله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^(أستغفر|استغفر)$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            welded.push({
                text: "أستغفر الله",
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^جزاك$/i.test(curText) && next && /^الله$/i.test(nextText)) {
            var hasKhayrRel = next2 && /^(خيراً|خيرا|خير)$/i.test(next2Text);
            welded.push({
                text: hasKhayrRel ? ("جزاك الله " + next2Text) : "جزاك الله",
                start: cur.start,
                end: hasKhayrRel ? next2.end : next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || []).concat(hasKhayrRel ? (next2.ids || []) : [])
            });
            i += hasKhayrRel ? 3 : 2;
            continue;
        }

        // 27. Medical Compounds: Basilar Blood Flow (3 tokens)
        if (/^(Basilar|باسلر|الباسلر)$/i.test(curText) && next && /^(Blood|بلاد|بلات|بلت)$/i.test(nextText) && next2 && /^(Flow|فلو|فلوو)$/i.test(next2Text)) {
            welded.push({
                text: "Basilar Blood Flow",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 28. "القدم السكري" / "مشط القدم" / "مفصل الكاحل" / "مفصل الركبة"
        if (/^(القدم)$/i.test(curText) && next && /^السكري$/i.test(nextText)) {
            welded.push({
                text: "القدم السكري",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^(مشط)$/i.test(curText) && next && /^القدم$/i.test(nextText)) {
            welded.push({
                text: "مشط القدم",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^(مفصل)$/i.test(curText) && next && /^(الكاحل|الركبة)$/i.test(nextText)) {
            welded.push({
                text: "مفصل " + nextText,
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^(الأطراف|الاطراف|بالأطراف|بالاطراف)$/i.test(curText) && next && /^(الصناعية|الصناعيه)$/i.test(nextText)) {
            var isBi = /^ب/i.test(curText);
            welded.push({
                text: isBi ? "بالأطراف الصناعية" : "الأطراف الصناعية",
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }
        if (/^قطع$/i.test(curText) && next && /^رباط$/i.test(nextText) && next2 && /^صليبي$/i.test(next2Text)) {
            welded.push({
                text: "قطع رباط صليبي",
                start: cur.start,
                end: next2.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
            });
            i += 3;
            continue;
        }

        // 28b. Additional Arabic Compound Specializations & Common Collocations
        if (/^(الذكاء)$/i.test(curText) && next && /^(الاصطناعي)$/i.test(nextText)) {
            welded.push({ text: "الذكاء الاصطناعي", start: cur.start, end: next.end, important: true, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(البطاقة)$/i.test(curText) && next && /^(الرقمية)$/i.test(nextText)) {
            welded.push({ text: "البطاقة الرقمية", start: cur.start, end: next.end, important: true, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(حب)$/i.test(curText) && next && /^(الشباب)$/i.test(nextText)) {
            welded.push({ text: "حب الشباب", start: cur.start, end: next.end, important: true, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(آثار|اثار)$/i.test(curText) && next && /^(الحبوب)$/i.test(nextText)) {
            welded.push({ text: "آثار الحبوب", start: cur.start, end: next.end, important: true, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(على|علي)$/i.test(curText) && next && /^(فكرة|فكره)$/i.test(nextText)) {
            welded.push({ text: "على فكرة", start: cur.start, end: next.end, important: false, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(عشان|علشان)$/i.test(curText) && next && /^(كده)$/i.test(nextText)) {
            welded.push({ text: "عشان كده", start: cur.start, end: next.end, important: false, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(يعني)$/i.test(curText) && next && /^(إيه|ايه)$/i.test(nextText)) {
            welded.push({ text: "يعني إيه", start: cur.start, end: next.end, important: false, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(درجة|درجه)$/i.test(curText) && next && /^(?:\d+|[0-9٠-٩]+)$/.test(nextText)) {
            welded.push({ text: "درجة " + nextText, start: cur.start, end: next.end, important: false, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(بعد)$/i.test(curText) && next && /^(أسبوعين|اسبوعين|شهرين|يومين|سنتين)$/i.test(nextText)) {
            welded.push({ text: "بعد " + nextText, start: cur.start, end: next.end, important: false, ids: (cur.ids || []).concat(next.ids || []) });
            i += 2; continue;
        }
        if (/^(لمدة)$/i.test(curText) && next && /^(?:\d+|[0-9٠-٩]+)$/.test(nextText) && next2 && next2Text) {
            welded.push({ text: "لمدة " + nextText + " " + next2Text, start: cur.start, end: next2.end, important: false, ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || []) });
            i += 3; continue;
        }
        // Prefixed two-word English compounds split across 2 items (e.g. "الـ High" + "Heels" -> "الـ High Heels", "الـ Vaccine" + "Campaign" -> "الـ Vaccine Campaign")
        var mPrefEng = curText.match(/^((?:و|ف)?(?:ب|ل|ك)?الـ\s+)([A-Z][a-zA-Z\-]+)$/);
        if (mPrefEng && next && /^(Heels?|Solution|Support|Flow|Artery|Technology|Error|Quality|Service|Booster|Removal|Clinic|Company|Network|Campaign|Priority|System|Program|Center|Group)$/i.test(nextText)) {
            welded.push({
                text: mPrefEng[1] + mPrefEng[2] + " " + nextText,
                start: cur.start,
                end: next.end,
                important: true,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 29. Numbers with genuine units / "في المية" ONLY (NEVER swallow arbitrary verbs/pronouns/questions like "إزاي" after "لـ 40"!)
        var _unitWordRegex = /^(ساعة|ساعات|سنة|سنوات|سنين|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|مللي|ملي|جرام|جنيه|دولار|ريال|درهم|يورو|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|جلسة|جلسات|حالة|حالات|مريض|مرضى|شخص|فرع|فروع|دكتور|جهاز|نقطة|خطوة|خطوات|في\s+المية|في\s+الميه|في\s+المئة|بالمية|بالمئة)$/i;
        if (/^((?:لـ|ل|من|في)\s+)?[0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?[%٪]?$/.test(curText) && next && nextText) {
            var splitPercent = nextText === 'في' && next2 && /^ال(?:مية|ميه|مئة|مائة)$/.test(next2Text);
            if (splitPercent || /^(?:(?:في\s+ال|بال)(?:مية|ميه|مئة|مائة)|[%٪])$/.test(nextText)) {
                welded.push({
                    text: curText.replace(/[%٪]$/, '') + ' %',
                    start: cur.start,
                    end: splitPercent ? next2.end : next.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || [], splitPercent ? next2.ids || [] : [])
                });
                i += splitPercent ? 3 : 2;
                continue;
            }
            if (_unitWordRegex.test(nextText)) {
                welded.push({
                    text: curText + " " + nextText,
                    start: cur.start,
                    end: next.end,
                    important: !!(cur.important || next.important),
                    ids: (cur.ids || []).concat(next.ids || [])
                });
                i += 2;
                continue;
            }
        }

        // 30. Solitary "الـ" / "ال" / "بالـ" / "والـ" / "للـ" before 1-word or 2-word English compound ("الـ Vaccine Campaign", "الـ First Priority", "الـ Post", "المريض")
        if (/^الـ?$/.test(curText) && next && /^(?:(?:و|ف)?(?:ب|ك|ل)?ال|لل)[ء-ي]/.test(nextText)) {
            welded.push(Object.assign({}, next, { ids: (cur.ids || []).concat(next.ids || []) }));
            i += 2;
            continue;
        }
        if ((/^(و|ف)?(ب|ك|ل)?الـ?$/i.test(curText) || curText.endsWith('الـ')) && next && nextText) {
            var combinedText = formatMergedOrphan(curText, nextText);
            if (/^[A-Z][a-zA-Z\-]+$/.test(nextText) && next2 && /^(Heels?|Solution|Support|Flow|Artery|Technology|Error|Quality|Service|Booster|Removal|Clinic|Company|Network|Campaign|Priority|System|Program|Center|Group)$/i.test(next2Text)) {
                var fullPrefEng = combinedText + " " + next2Text;
                welded.push({
                    text: fullPrefEng,
                    start: cur.start,
                    end: next2.end,
                    important: true,
                    ids: (cur.ids || []).concat(next.ids || []).concat(next2.ids || [])
                });
                i += 3;
                continue;
            }
            welded.push({
                text: combinedText,
                start: cur.start,
                end: next.end,
                important: !!(cur.important || next.important || _isImportantTerm(combinedText)),
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 31. Solitary "فـ" or "ف" before Arabic word with short gap -> merge (e.g. "ف" + "الطفل" -> "فالطفل")
        if (/^(فـ|ف)$/i.test(curText) && next && /^[\u0600-\u06FF]/.test(nextText) && !/^(هي|هو|إحنا|احنا|أنا|انا)$/.test(nextText) && (next.start - cur.end < 0.25)) {
            welded.push({
                text: 'ف' + nextText,
                start: cur.start,
                end: next.end,
                important: next.important || false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        // 32. "ما" particle merges immediately with its predicate ("ما بين", "ما دام");
        // All other orphan prepositions & pronouns ("إحنا", "مع", "في", "من", "على", "إن", "لـ", "يا") are merged in Pass 2 (`enforceNoOrphansPass`)
        // AFTER multi-word entities (`كشركة الأهلي للخدمات الطبية`, `مستشفى كليوباترا`, `Al Ahly Medical Company`) have finished welding!
        if (/^ما$/i.test(curText) && next && nextText) {
            welded.push({
                text: "ما " + nextText,
                start: cur.start,
                end: next.end,
                important: false,
                ids: (cur.ids || []).concat(next.ids || [])
            });
            i += 2;
            continue;
        }

        welded.push(cur);
        i++;
    }

    return enforceNoOrphansPass(welded);
}

/**
 * 👑 SMART RULES WORD-BY-WORD FORMATTER (Option 5 Engine)
 * Preserves compound entities, greetings, companies, titles, and medical terms as atomic blocks.
 * Splits all regular non-entity words word-by-word without ever creating orphan particles.
 */
function _isProtectedCompound(text, isImportant) {
    if (!text) return false;
    var t = text.replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '').trim();

    // Reject trailing conversational tokens from entities (e.g. "مستشفى المقطم وأنا" -> detached)
    if (/\s+(وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|وانت|انت|وانتي|انتي|لما|علشان|عشان|و|ف)$/i.test(t)) {
        return false;
    }

    // Also inspect core phrase after an optional leading welded orphan particle/pronoun (e.g. "إحنا كشركة الأهلي للخدمات الطبية", "إن Al Ahly Medical Company", "مع مستشفى كليوباترا")
    var core = t.replace(/^(?:إحنا|احنا|واحنا|أنا|وأنا|وانا|هو|وهو|هي|وهي|إن|ان|أن|لأن|لإن|وإن|مع|لـ|من|في|على|علي|إلى|الي|بـ|كـ|يا|و|ف)\s+/i, '').trim();

    if (_anyheroesproAtomicPercent(t)) return true;
    // 0a. Preposition + Number (e.g. "لـ 40", "من 38", "إلى 40", "في 40")
    if (/^(لـ|ل|من|في|إلى|الي|مع|عن)\s+\d+$/i.test(t)) return true;

    // 0b. Welded Particle + Word (e.g. "زي ما", "ما بين", "ما دام", "ما شاء", "يا فندم", "يا دكتور")
    if (/^(زي\s+ما|ما\s+بين|ما\s+دام|ما\s+شاء|يا\s+فندم|يا\s+دكتور|يا\s+ريت)/i.test(t)) return true;

    // 0c. Preposition/Pronoun + Single Word (e.g. "في العيادة", "مع الدكتور", "على فكرة", "من غير", "إن إحنا", "فا هي")
    if (/^(في|مع|من|عن|إلى|الي|على|علي|إن|ان|أن|لأن|لإن|وإن|فا|إحنا|احنا|أنا|وأنا|هو|وهو|هي|وهي)\s+[\u0600-\u06FFA-Za-z0-9]+$/i.test(t) && t.split(/\s+/).length <= 2) return true;

    function matchesEntityCore(s) {
        if (!s) return false;
        // 1. Greetings & Salutations
        if (/^(السلام\s+عليكم(\s+ورحمة\s+الله(\s+وبركاته)?)?|وعليكم\s+السلام(\s+ورحمة\s+الله(\s+وبركاته)?)?|صباح\s+الخير|مساء\s+الخير|أهلاً\s+وسهلاً|أهلاً\s+بكم|مرحباً\s+بكم)/i.test(s)) return true;
        // 2. Religious expressions & Du'aa
        if (/^(الحمد\s*لله|الحمدلله|ولله\s+الحمد|(?:إن|ان|إِنْ)\s*شاء\s*الله|انشاء\s*الله|إنشاء\s*الله|انشاءالله|إنشاءالله|ما\s*شاء\s*الله|ماشاء\s*الله|ماشاءالله|بسم\s+الله(\s+الرحمن\s+الرحيم)?|جزاك\s+الله(\s+(?:خيراً|خيرا|خير))?|صلى\s+الله(\s+عليه\s+وسلم)?|صل\s+الله(\s+عليه\s+وسلم)?|لا\s+(?:إله|اله)\s+(?:إلا|الا)\s+الله|لا\s+حول\s+ولا\s+قوة\s+(?:إلا|الا)\s+بالله|بارك\s+الله(\s+فيك)?|سبحان\s+الله|(?:أستغفر|استغفر)\s+الله|الله\s+(?:أكبر|اكبر)|تبارك\s+الله|توكلنا\s+على\s+الله|حسبنا\s+الله)/i.test(s)) return true;
        // 3. Titles + names
        if (/^(دكتور|دكتورة|أستاذ|أستاذة|مهندس|مهندسة|بروفيسور|استشاري|استشارية|طبيب|طبيبة|شيخ|حاج|كابتن|مستر|مس|Dr|Doctor)\s+[^\s]+(\s+[^\s]+)?$/i.test(s)) return true;
        // 4. Prefixes merged with companies or doctors
        if (/^(لـ|مع|من|في|بـ|كـ)\s+(Al\s+Ahly|Orthomedics|Ottobock|Össur|Senior|Ivan|دكتور|دكتورة|شركة|كشركة|لشركة|مستشفى|مجموعة|مركز|عيادة)/i.test(s)) return true;
        // 5. Companies, Hospitals, Groups & Organizations (including كشركة / لشركة / ومجموعة / لخدمات طبية)
        if (/^(Al\s+Ahly|Senior\s+Medical|Orthomedics|Ottobock|Össur|Ivan\s+Clinic|Thanks\s+to\s+Ivan|(?:و|ف)?(?:ك|ل|ب)?شركة\s+الأهلي|(?:و)?مستشفى\s+المقطم|عيادات\s+صحة)/i.test(s)) return true;
        if (/^(?:و|ف)?(?:ك|ل|ب)?(شركة|شركه|مستشفى|مستشفي|مجموعة|مجموعه|مركز|عيادة|عياده|عيادات|مجمع|مؤسسة|مؤسسه|منظمة|منظمه|شبكة|شبكه|مخبر|معمل|صيدلية|صيدليه)\s+[^\s]+(\s+[^\s]+)?(\s+(الطبية|الطبيه|طبية|طبيه|التخصصي|التخصصية|العالمي|العالمية|المتكامل|الدولية|الدولي))?$/i.test(s)) return true;
        // 6. English compound medical/lifestyle terms
        if (/^(High\s+Heels|Blood\s+Flow|Basilar\s+Blood\s+Flow|Basilar\s+Artery|Carotid\s+Artery|CAT-CAM\s+Technology|Human\s+Error|Long\s+Term\s+Quality|After\s+Service|Best\s+Solution|Back\s+Support|Vaccine\s+Campaign|First\s+Priority|Skin\s+Type\s+\d+|Full\s+Body|Touch\s+Up|Laser\s+Hair\s+Removal|Skin\s+Booster|HydraFacial\s+Session|Laser\s+Clinic|Patient\s+Selection)/i.test(s)) return true;
        if (/^[A-Z][a-zA-Z0-9\-\.]+(\s+[A-Z0-9][a-zA-Z0-9\-\.]*)+$/.test(s)) return true;
        // 7. Arabic compound terms
        if (/^(الأطراف\s+الصناعية|بالأطراف\s+الصناعية|القدم\s+السكري|مشط\s+القدم|مفصل\s+الكاحل|مفصل\s+الركبة|قطع\s+رباط\s+صليبي|حب\s+الشباب|آثار\s+الحبوب|الذكاء\s+الاصطناعي|البطاقة\s+الرقمية|حملة\s+الإنفلونزا|حملة\s+الـ\s+Influenza)/i.test(s)) return true;
        // 8. Particles & common collocations
        if (/^(زي\s+ما|كل\s+ما|بعد\s+ما|قبل\s+ما|على\s+ما|ما\s+بين|ما\s+دام|يا\s+فندم|يا\s+دكتور|على\s+فكرة|يعني\s+إيه|عشان\s+كده|من\s+فضلك|كل\s+سنة|من\s+غير|لما\s+جينا)/i.test(s)) return true;
        // 9. Numbers + genuine units
        if (/^((?:لـ|ل|من|في|إلى|الي|مع|عن)\s+)?(?:\d+|[0-9٠-٩]+)(?:\.\d+)?%?\s+(?:في\s+المية|في\s+الميه|في\s+المئة|بالمية|بالمئة|ساعة|ساعات|سنة|سنوات|سنين|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|مللي|ملي|جرام|جنيه|دولار|ريال|درهم|يورو|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|جلسة|جلسات|حالة|حالات|مريض|مرضى|شخص|فرع|فروع|دكتور|جهاز|نقطة|خطوة|خطوات)$/i.test(s)) return true;
        if (/^(لمدة\s+(?:\d+|[0-9٠-٩]+)\s+[^\s]+|درجة\s+(?:\d+|[0-9٠-٩]+)|بعد\s+(?:أسبوعين|اسبوعين|شهرين|يومين|سنتين))$/i.test(s)) return true;
        // 9b. Prefix "الـ" / "بالـ" / "والـ" / "للـ" / "بـ" / "لـ" welded with English or single word
        if (/^(?:و|ف)?(?:ب|ل|ك)?الـ\s+[A-Za-z0-9\-\s]+$/i.test(s) && s.split(/\s+/).length <= 4) return true;
        if (/^(?:و|ف)?(?:ب|ل|ك)?الـ\s+[^\s]+$/i.test(s)) return true;
        if (/^(?:بـ|لـ)\s+[A-Za-z0-9\-\s]+$/i.test(s) && s.split(/\s+/).length <= 5) return true;
        return false;
    }

    if (matchesEntityCore(t) || (core !== t && matchesEntityCore(core))) return true;

    // 10. Marked important keyword terms or multi-word important entities
    if (isImportant === true && (core.split(/\s+/).length <= 4 || _isImportantTerm(core) || _isImportantTerm(t))) return true;

    return false;
}

/**
 * 👑 TRUE ATOMIC COMPOUND ENTITY CLASSIFIER (Cross-Tab Harmony Contract)
 * Distinguishes genuine multi-word compound entities that MUST be displayed together all at once ("تعرض معاً")
 * — greetings, religious expressions, companies/hospitals, doctor titles+names, medical/English compounds, numbers+units —
 * from ordinary spoken words or ordinary pronoun/preposition + noun tokens that participate in moving-shape sentences.
 */
function _isTrueAtomicCompoundEntity(text) {
    if (!text) return false;
    var t = String(text)
        .replace(/<[^>]*>/g, '')
        .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (_anyheroesproAtomicPercent(t)) return true;
    if (!t || t.split(/\s+/).length < 2) return false;
    if (/\s+(وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|وانت|انت|وانتي|انتي|لما|علشان|عشان|و|ف)$/i.test(t)) {
        return false;
    }
    var core = t.replace(/^(?:مع|لـ|من|في|على|علي|إلى|الي|عن|بـ|كـ|يا|و|ف)\s+/i, '').trim();

    // 1. Preposition + Number / Number Ranges / Numbers + Genuine Units
    if (/^(?:لـ|ل|من|في|إلى|الي|مع|عن)\s+(?:\d+|[0-9٠-٩]+)(?:[.,\/:\-](?:\d+|[0-9٠-٩]+))*%?$/i.test(t)) return true;
    if (/^(?:من\s+)?(?:\d+|[0-9٠-٩]+)\s*(?:إلى|الي|لـ|ل|حتى|او|أو)\s*(?:\d+|[0-9٠-٩]+)/i.test(t)) return true;

    function isTrueEntityCore(s) {
        if (!s || s.split(/\s+/).length < 2) return false;
        // Greetings & Salutations
        if (/^(السلام\s+عليكم(\s+ورحمة\s+الله(\s+وبركاته)?)?|وعليكم\s+السلام(\s+ورحمة\s+الله(\s+وبركاته)?)?|صباح\s+الخير|مساء\s+الخير|أهلاً\s+وسهلاً|اهلا\s+وسهلا|أهلاً\s+بكم|مرحباً\s+بكم)/i.test(s)) return true;
        // Religious expressions & Du'aa
        if (/^(الحمد\s*لله|ولله\s+الحمد|(?:إن|ان|إِنْ)\s*شاء\s*الله|ما\s*شاء\s*الله|بسم\s+الله(\s+الرحمن\s+الرحيم)?|جزاك\s+الله(\s+(?:خيراً|خيرا|خير))?|صلى\s+الله(\s+عليه\s+وسلم)?|صل\s+الله(\s+عليه\s+وسلم)?|لا\s+(?:إله|اله)\s+(?:إلا|الا)\s+الله|لا\s+حول\s+ولا\s+قوة\s+(?:إلا|الا)\s+بالله|بارك\s+الله(\s+فيك)?|سبحان\s+الله|(?:أستغفر|استغفر)\s+الله|الله\s+(?:أكبر|اكبر)|تبارك\s+الله|توكلنا\s+على\s+الله|حسبنا\s+الله)/i.test(s)) return true;
        // Titles + Doctor / Expert / Personal Names
        if (/^(دكتور|دكتورة|أستاذ|أستاذة|مهندس|مهندسة|بروفيسور|استشاري|استشارية|طبيب|طبيبة|شيخ|حاج|كابتن|مستر|مس|Dr\.?|Doctor)\s+[^\s]+(\s+[^\s]+)?$/i.test(s)) return true;
        // Companies, Hospitals, Clinics, Centers & Organizations
        if (/^(Al\s+Ahly|Senior\s+Medical|Orthomedics|Ottobock|Össur|Ivan\s+Clinic|Thanks\s+to\s+Ivan|(?:و|ف)?(?:ك|ل|ب)?شركة\s+الأهلي|(?:و)?مستشفى\s+المقطم|عيادات\s+صحة)/i.test(s)) return true;
        if (/^(?:و|ف)?(?:ك|ل|ب)?(شركة|شركه|مستشفى|مستشفي|مجموعة|مجموعه|مركز|عيادة|عياده|عيادات|مجمع|مؤسسة|مؤسسه|منظمة|منظمه|شبكة|شبكه|مخبر|معمل|صيدلية|صيدليه)\s+[^\s]+(\s+[^\s]+)?(\s+(الطبية|الطبيه|طبية|طبيه|التخصصي|التخصصية|العالمي|العالمية|المتكامل|الدولية|الدولي))?$/i.test(s)) return true;
        // Multi-word English compound medical/technical/brand terms
        if (/^(High\s+Heels|Blood\s+Flow|Basilar\s+Blood\s+Flow|Basilar\s+Artery|Carotid\s+Artery|CAT-CAM\s+Technology|Human\s+Error|Long\s+Term\s+Quality|After\s+Service|Best\s+Solution|Back\s+Support|Vaccine\s+Campaign|First\s+Priority|Skin\s+Type\s+\d+|Full\s+Body|Touch\s+Up|Laser\s+Hair\s+Removal|Skin\s+Booster|HydraFacial\s+Session|Laser\s+Clinic|Patient\s+Selection|Air\s+Walker|Flat\s+Foot|Club\s+Foot)/i.test(s)) return true;
        if (/^[A-Za-z][a-zA-Z0-9\-\.]+(\s+[A-Za-z0-9][a-zA-Z0-9\-\.]*)+$/.test(s)) return true;
        // Arabic compound medical & technical specializations
        if (/^(الأطراف\s+الصناعية|بالأطراف\s+الصناعية|القدم\s+السكري|مشط\s+القدم|مفصل\s+الكاحل|مفصل\s+الركبة|قطع\s+رباط\s+صليبي|رباط\s+صليبي|حب\s+الشباب|آثار\s+الحبوب|آثار\s+حب\s+الشباب|الذكاء\s+الاصطناعي|البطاقة\s+الرقمية|علاج\s+طبيعي|العلاج\s+الطبيعي|عمود\s+فقري|العمود\s+الفقري|أمراض\s+المخ\s+والأعصاب|جراحة\s+القلب\s+والصدر|حملة\s+الإنفلونزا|حملة\s+الـ\s+Influenza|الهالات\s+السوداء|تساقط\s+الشعر|خشونة\s+الركبة|جفاف\s+البشرة|المسام\s+الواسعة|الخطوط\s+الرفيعة)/i.test(s)) return true;
        // Numbers + Units / Percentages / Durations
        if (/^((?:لـ|ل|من|في|إلى|الي|مع|عن)\s+)?(?:\d+|[0-9٠-٩]+)(?:\.\d+)?%?\s+(?:في\s+المية|في\s+الميه|في\s+المئة|بالمية|بالمئة|ساعة|ساعات|سنة|سنوات|سنين|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|مللي|ملي|جرام|جنيه|دولار|ريال|درهم|يورو|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|جلسة|جلسات|حالة|حالات|مريض|مرضى|شخص|فرع|فروع|دكتور|جهاز|نقطة|خطوة|خطوات)$/i.test(s)) return true;
        if (/^(لمدة\s+(?:\d+|[0-9٠-٩]+)\s+[^\s]+|درجة\s+(?:\d+|[0-9٠-٩]+)|بعد\s+(?:أسبوعين|اسبوعين|شهرين|يومين|سنتين)|كل\s+سنة\s+و(?:انت|أنت)\s+طيب)$/i.test(s)) return true;
        return false;
    }

    return isTrueEntityCore(t) || (core !== t && isTrueEntityCore(core));
}
if (typeof window !== 'undefined') {
    window._isTrueAtomicCompoundEntity = _isTrueAtomicCompoundEntity;
}

function _sanitizeTextWithGoldenRules(rawStr) {
    if (!rawStr || typeof rawStr !== 'string') return '';
    var cleanedRaw = rawStr
        .replace(/<[^>]*>/g, '')
        .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
        .replace(/\s*\[يُراجع\s*سمعياً\]\s*/g, ' ')
        .replace(/\s*\[الاسم\s*يُراجع\]\s*/g, ' ')
        .trim();
    var tokens = _anyheroesproCollapseStutterPhrase(cleanedRaw).split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return '';
    var converted = tokens.map(function (tk) {
        // Strip trailing subtitle punctuation (periods/commas attached by Scribe v2 like "موظفيننا." or "AMC.") while keeping internal decimals/hyphens
        var strippedTk = tk.replace(/^[.,،؛]+(?![0-9٠-٩])|[.,،؛]+$/g, '');
        if (!strippedTk) strippedTk = tk;
        var c = _convertFrancoToArabic(strippedTk);
        return c
            .replace(/^ازاي$/, 'إزاي')
            .replace(/^ايه$/, 'إيه')
            .replace(/^احنا$/, 'إحنا')
            .replace(/^وانا$/, 'وأنا')
            .replace(/^اهلا$/, 'أهلاً')
            .replace(/^وسهلا$/, 'وسهلاً');
    }).join(' ');
    return _anyheroesproPercentRule(_enforceEnglishLatinDictionary(converted)).replace(/\s+/g, ' ').trim();
}

function _anyheroesproPercentRule(s) {
    return String(s || '').replace(/([0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?)\s*[%٪]?\s*(?:في\s+ال|بال)(?:مية|ميه|مئة|مائة)(?=\s|$|[.,،؛!?؟])/g, '$1 %');
}

function _anyheroesproAtomicPercent(text) {
    return /^(?:[^\s]+\s+)?[0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?\s*[%٪]$/.test(text);
}

/**
 * 👑 UNIFIED DETERMINISTIC GOLDEN RULES ENGINE
 * Guarantees 100% enforcement of:
 *  - Zero Franco -> Authentic Egyptian Colloquial Arabic
 *  - Genuine English -> Pure Latin script
 *  - Prefix "الـ" / "بالـ" / "والـ" / "للـ" / "بـ" / "لـ" preservation & welding ("الـ Laser", "لـ 40")
 *  - Atomic Compound Entities (Companies, Hospitals, Titles+Names, Greetings, Religious Phrases, Medical Terms, Numbers+Units)
 *  - Sacred Entity Boundary Detachment ("مستشفى المقطم وأنا جاي" -> ["مستشفى المقطم", "وأنا جاي"])
 *  - Zero Orphan Prepositions/Particles/Pronouns
 *  - Keyword Highlighting (`important: true`)
 */
function applyAnyheroesproGoldenRulesDeterministic(items, groupingMode) {
    if (!Array.isArray(items) || items.length === 0) return [];
    var grp = String(groupingMode || '5');

    // Step 1: Sanitize every cue/word (Franco -> Egyptian Arabic + English Latin Dictionary + "الـ" normalization)
    var sanitized = [];
    for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (!it) continue;
        var rawTxt = String(it.text !== undefined ? it.text : (it.word || '')).trim();
        if (!rawTxt) continue;
        var cleanTxt = _sanitizeTextWithGoldenRules(rawTxt);
        if (!cleanTxt || isVocalFillerToken(cleanTxt)) continue;
        var s = typeof it.start === 'number' ? it.start : (parseFloat(it.start) || 0);
        var e = typeof it.end === 'number' ? it.end : (parseFloat(it.end) || (s + 0.25));
        if (e <= s) e = s + 0.12;
        sanitized.push({
            id: it.id !== undefined ? it.id : (sanitized.length + 1),
            text: cleanTxt,
            start: s,
            end: e,
            important: Boolean(it.important) || _isImportantTerm(cleanTxt),
            words: it.words || null,
            ids: it.ids || [i],
            auditoryReviewRequired: Boolean(it.auditoryReviewRequired),
            reviewTag: it.reviewTag || undefined,
            nameReviewRequired: Boolean(it.nameReviewRequired),
            nameReviewTag: it.nameReviewTag || undefined
        });
    }
    if (sanitized.length === 0) return [];

    // Step 2: Weld all compound entities, prefixes ("الـ"), titles+names, greetings, companies & hospitals
    var welded = _weldCompoundEntities(sanitized);

    // Step 3: Mode-specific assembly while preserving ALL Golden Rules!
    var finalCues = [];
    if (grp === '5' || grp === '1') {
        var smart = _formatSmartRulesWordByWord(welded);
        finalCues = _applyFluidTimingToCaptions(smart);
        finalCues = enforceNoOrphansPass(finalCues);
        if (typeof _deduplicateCaptionSequence === 'function') {
            finalCues = _deduplicateCaptionSequence(finalCues);
        }
    } else if (grp === '2' || grp === '3') {
        var targetWords = parseInt(grp, 10);
        var curSlice = [];
        var curWordCount = 0;
        for (var k = 0; k < welded.length; k++) {
            var wItem = welded[k];
            var wCount = (wItem.text || '').split(/\s+/).filter(Boolean).length;
            if (curSlice.length > 0 && (curWordCount + wCount > targetWords)) {
                var grpTxt = _sanitizeTextWithGoldenRules(curSlice.map(function (x) { return x.text; }).join(' '));
                finalCues.push({
                    id: finalCues.length + 1,
                    start: Math.round(curSlice[0].start * 1000) / 1000,
                    end: Math.round(curSlice[curSlice.length - 1].end * 1000) / 1000,
                    text: grpTxt,
                    important: curSlice.some(function (x) { return x.important || _isImportantTerm(x.text); }) || _isImportantTerm(grpTxt),
                    ids: [].concat.apply([], curSlice.map(function (item) { return item.ids || []; })),
                    words: curSlice
                });
                curSlice = [];
                curWordCount = 0;
            }
            curSlice.push(wItem);
            curWordCount += wCount;
        }
        if (curSlice.length > 0) {
            var tailTxt = _sanitizeTextWithGoldenRules(curSlice.map(function (x) { return x.text; }).join(' '));
            finalCues.push({
                id: finalCues.length + 1,
                start: Math.round(curSlice[0].start * 1000) / 1000,
                end: Math.round(curSlice[curSlice.length - 1].end * 1000) / 1000,
                text: tailTxt,
                important: curSlice.some(function (x) { return x.important || _isImportantTerm(x.text); }) || _isImportantTerm(tailTxt),
                ids: [].concat.apply([], curSlice.map(function (item) { return item.ids || []; })),
                words: curSlice
            });
        }
        finalCues = enforceNoOrphansPass(finalCues);
    } else {
        finalCues = enforceNoOrphansPass(welded);
    }

    for (var fi = 0; fi < finalCues.length; fi++) {
        finalCues[fi].id = fi + 1;
        finalCues[fi].text = _sanitizeTextWithGoldenRules(finalCues[fi].text || '');
        finalCues[fi].important = Boolean(finalCues[fi].important) || _isImportantTerm(finalCues[fi].text);
        finalCues[fi].isAtomicCompound = _isTrueAtomicCompoundEntity(finalCues[fi].text);
        if (grp === '5') {
            finalCues[fi].smartRulesOption5 = true;
        }
    }
    return finalCues;
}

function _formatSmartRulesWordByWord(items) {
    if (!items || items.length === 0) return [];

    // Zero Word Drop: Preserve 100% of spoken words without discarding speech!
    var cleanItems = [];
    for (var ti = 0; ti < items.length; ti++) {
        var tItem = items[ti];
        if (!tItem) continue;
        var rawT = (tItem.text || tItem.word || '').trim();
        if (!rawT) continue;
        // Strip only extreme prolonged non-verbal sounds (e.g. prolonged "ااااا" or "امممم")
        if (/^(ا{3,}|ام{3,}|هم{3,}|uh+|um+|er+)$/i.test(rawT)) {
            continue;
        }
        cleanItems.push(tItem);
    }

    // Safety: Pass through orphan prevention & entity boundary detachment before chunking
    cleanItems = enforceNoOrphansPass(cleanItems);

    var result = [];

    for (var i = 0; i < cleanItems.length; i++) {
        var itm = cleanItems[i];
        var text = (itm.text || itm.word || '').trim();
        if (!text) continue;
        text = _enforceEnglishLatinDictionary(text);

        var wordsInText = text.split(/\s+/).filter(Boolean);

        // If 1 word, or if it is a protected compound entity/greeting/company/term -> keep as a single unified cue!
        if (wordsInText.length <= 1 || _isProtectedCompound(text, itm.important)) {
            result.push({
                id: result.length + 1,
                start: Math.round(itm.start * 1000) / 1000,
                end: Math.round(itm.end * 1000) / 1000,
                acousticStart: typeof itm.acousticStart === 'number' ? Math.round(itm.acousticStart * 1000) / 1000 : Math.round(itm.start * 1000) / 1000,
                acousticEnd: typeof itm.acousticEnd === 'number' ? Math.round(itm.acousticEnd * 1000) / 1000 : Math.round(itm.end * 1000) / 1000,
                text: text,
                important: itm.important === true || _isImportantTerm(text),
                words: itm.words || null,
                ids: itm.ids || null,
                auditoryReviewRequired: Boolean(itm.auditoryReviewRequired),
                reviewTag: itm.reviewTag || undefined
            });
        } else {
            // Unprotected ordinary multi-word phrase: split word-by-word without ever creating orphan prepositions/particles!
            var totalDur = Math.max(0.18, itm.end - itm.start);
            var step = totalDur / wordsInText.length;
            var w = 0;
            while (w < wordsInText.length) {
                var curWord = wordsInText[w];
                var wStart = itm.start + (w * step);
                var wEnd = itm.start + ((w + 1) * step);
                var idsArr = (itm.ids && itm.ids[w] !== undefined) ? [itm.ids[w]] : null;

                // Lookahead: if curWord is an orphan particle/preposition/pronoun or "الـ" (or a number followed by a unit word), merge it with next word!
                var _isNumBeforeUnit = /^(?:\d+|[0-9٠-٩]+)(?:\.\d+)?%?$/.test(curWord) && (w + 1 < wordsInText.length) && /^(ساعة|ساعات|سنة|سنوات|سنين|أيام|ايام|يوم|شهر|شهور|أشهر|اشهر|درجة|درجات|كيلو|متر|سم|مللي|ملي|جرام|جنيه|دولار|ريال|درهم|يورو|مرة|مرات|دقيقة|دقائق|ثانية|ثواني|أسبوع|اسبوع|أسابيع|اسابيع|جلسة|جلسات|حالة|حالات|مريض|مرضى|بالمية|بالمئة)$/i.test(wordsInText[w + 1]);
                if ((isOrphanToken(curWord) || _isNumBeforeUnit) && (w + 1 < wordsInText.length)) {
                    var nextWord = wordsInText[w + 1];
                    curWord = formatMergedOrphan(curWord, nextWord);
                    wEnd = itm.start + ((w + 2) * step);
                    if (itm.ids && itm.ids[w + 1] !== undefined) {
                        idsArr = (idsArr || []).concat([itm.ids[w + 1]]);
                    }
                    w += 2;
                } else {
                    w += 1;
                }

                // Clean up any "ل" before numbers (e.g. "ل 40" -> "لـ 40")
                curWord = curWord.replace(/(^|\s)ل\s+(\d+)/g, '$1لـ $2');

                result.push({
                    id: result.length + 1,
                    start: Math.round(wStart * 1000) / 1000,
                    end: Math.round(wEnd * 1000) / 1000,
                    text: curWord,
                    important: _isImportantTerm(curWord),
                    words: null,
                    ids: idsArr
                });
            }
        }
    }

    // Final Safety Layer: Re-weld any split compound entities & enforce zero orphan prepositions/pronouns across assembled result
    result = _weldCompoundEntities(result);
    result = enforceNoOrphansPass(result);
    for (var r = 0; r < result.length; r++) {
        result[r].id = r + 1;
    }

    return result;
}

function _applyFluidTimingToCaptions(captions) {
    if (!captions || captions.length === 0) return [];
    var out = [];
    for (var i = 0; i < captions.length; i++) {
        var c = captions[i];
        var start = Number(c.start) || 0;
        var rawAcousticStart = (typeof c.acousticStart === 'number') ? c.acousticStart : start;
        var rawAcousticEnd = (typeof c.acousticEnd === 'number' && c.acousticEnd > rawAcousticStart)
            ? c.acousticEnd
            : Math.max(start + 0.02, Number(c.end) || (start + 0.15));
        var end = Math.max(start + 0.02, Number(c.end) || (start + 0.15));

        if (i < captions.length - 1) {
            var nextStart = Number(captions[i + 1].start) || 0;
            var gap = nextStart - end;
            // Rule 31 (Frame-Accurate Sync): hold caption until next caption start ONLY if gap <= 0.65s;
            // otherwise end strictly at the last word's end without artificial extension!
            if (nextStart > start && gap > 0 && gap <= 0.65) {
                end = nextStart;
            } else if (end > nextStart && nextStart > start + 0.02) {
                end = nextStart;
            }
        }

        out.push({
            id: (typeof c.id === 'number' ? c.id : (i + 1)),
            start: Math.round(start * 1000) / 1000,
            end: Math.round(end * 1000) / 1000,
            acousticStart: Math.round(rawAcousticStart * 1000) / 1000,
            acousticEnd: Math.round(Math.min(end, rawAcousticEnd) * 1000) / 1000,
            text: c.text,
            important: c.important,
            hotKeyword: Boolean(c.hotKeyword),
            isAtomicCompound: Boolean(c.isAtomicCompound) || _isTrueAtomicCompoundEntity(c.text),
            smartRulesOption5: Boolean(c.smartRulesOption5),
            words: c.words,
            ids: c.ids,
            auditoryReviewRequired: c.auditoryReviewRequired,
            reviewTag: c.reviewTag
        });
    }
    return out;
}

// ═══════════════════════════════════════════════════════════════
// ⚡ REFINEMENT & BILINGUAL CAPTION ENGINE (DYNAMIC PARALLEL SCALING - 20 to 60 OPS/MIN)
// ═══════════════════════════════════════════════════════════════

/**
 * ⚡ REFINE CAPTIONS WITH GEMINI PARALLEL ENGINE
 * Scales dynamically: 20 ops/min normally, multiplied to 60 parallel operations simultaneously when words >= 1000!
 * Enforces Egyptian colloquial Arabic for Arabic speech, and 100% English Latin characters for English words.
 */
async function refineCaptionsWithGeminiParallel(captions, apiKey, statusCallback, audioPath, preferredModel, grouping, secondaryComparison) {
    if (!captions || captions.length === 0) return [];

    var effectiveGrouping = grouping || '5';

    var wordCountEst = 0;
    for (var i = 0; i < captions.length; i++) {
        var t = (captions[i].text || captions[i].word || '').trim();
        if (t) wordCountEst += t.split(/\s+/).filter(Boolean).length;
    }
    var inferredRefDurSec = _inferAudioDurationSeconds(captions, audioPath);
    var refPlan = AnyheroesproCostGuard.computeParallelCaptionPlan(wordCountEst, inferredRefDurSec);
    var opsRate = refPlan.targetParallelOps;

    console.log('[Gemini Refine] Processing ' + wordCountEst + ' words (~' + Math.round(inferredRefDurSec) + 's) via ' + (refPlan.singlePassMode ? 'SINGLE UNIFIED FAL PASS (1/1)' : (opsRate + ' parallel workers')) + ' (Mode ' + effectiveGrouping + ')...');
    if (statusCallback) {
        var msg = refPlan.singlePassMode
            ? ('🧠 [سوبر anyheroespro ⚡ Fal.ai دفعة واحدة 1/1] معالجة الحوار الكامل (' + wordCountEst + ' كلمة) مرة واحدة بدون تجزئة لحماية الترابط والسياق...')
            : ('🧠 [سوبر anyheroespro ⚡ توازي ' + opsRate + 'x] معالجة ' + wordCountEst + ' كلمة عبر ' + opsRate + ' عملية متوازية في نفس الوقت (' + refPlan.durationMinutes + ' دقيقة × 20)...');
        statusCallback(msg);
    }

    // Step 1: Flatten captions into word-level tokens if needed
    var words = [];
    for (var ci = 0; ci < captions.length; ci++) {
        var c = captions[ci];
        var cText = (c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
        if (!cText) continue;
        var cStart = typeof c.start === 'number' ? c.start : 0;
        var cEnd = typeof c.end === 'number' ? c.end : (cStart + 1.0);
        var parts = cText.split(/\s+/).filter(Boolean);

        if (parts.length <= 1) {
            words.push({
                word: cText,
                text: cText,
                start: cStart,
                end: cEnd,
                important: c.important || false
            });
        } else {
            var dur = Math.max(0.1, cEnd - cStart);
            var step = dur / parts.length;
            for (var pi = 0; pi < parts.length; pi++) {
                words.push({
                    word: parts[pi],
                    text: parts[pi],
                    start: Math.round((cStart + pi * step) * 1000) / 1000,
                    end: Math.round((cStart + (pi + 1) * step) * 1000) / 1000,
                    important: c.important || false
                });
            }
        }
    }

    if (words.length === 0) return captions;

    var processed = [];
    if (apiKey) {
        try {
            // Run through the dynamic parallel scaling engine with Option 5
            processed = await processWithGemini(words, apiKey, function(st) {
                if (statusCallback) {
                    var txt = (typeof st === 'object' && st.text) ? st.text : (typeof st === 'string' ? st : '⚡ معالجة متوازية للكابشن...');
                    statusCallback(txt);
                }
            }, audioPath, preferredModel, effectiveGrouping, secondaryComparison);
        } catch (eGemini) {
            if (_isAnyheroesproAbortError(eGemini)) {
                throw _makeAnyheroesproAbortError();
            }
            console.warn('[Gemini Refine Parallel] Gemini API call failed, falling back to local welder & dictionary:', eGemini.message);
        }
    }

    if (!processed || processed.length === 0) {
        processed = applyAnyheroesproGoldenRulesDeterministic(words, effectiveGrouping);
    } else {
        processed = applyAnyheroesproGoldenRulesDeterministic(processed, effectiveGrouping);
    }

    return processed;
}

async function processSRTWithGemini(srtCaptions, apiKey, statusCallback, audioPath, preferredModel) {
    if (!srtCaptions || srtCaptions.length === 0) return [];
    return await refineCaptionsWithGeminiParallel(srtCaptions, apiKey, statusCallback, audioPath, preferredModel);
}

// ═══════════════════════════════════════════════════════════════
// TRANSLATION
// ═══════════════════════════════════════════════════════════════

async function translateCaptions(captions, targetLang, apiKey, preferredModel) {
    var lines = captions.map(function(c, i) {
        return (i + 1) + '|' + c.text;
    }).join('\n');

    var prompt = 'You are a professional subtitle translator.\n\n' +
        'Translate the following numbered subtitle lines to ' + targetLang + '.\n' +
        'Rules:\n' +
        '- Keep the EXACT same number of lines\n' +
        '- Keep the number prefix (e.g. "1|translated text")\n' +
        '- Do not add or remove lines\n' +
        '- Preserve the meaning and tone\n' +
        '- Keep names and proper nouns as-is\n' +
        '- Return ONLY the translated lines, nothing else\n\n' +
        lines;

    var requestBody = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 32768
        }
    };

    var responseText = await _callGeminiWithFallback(requestBody, apiKey, preferredModel, null);

    var translatedLines = responseText.trim().split('\n');
    var result = captions.map(function(c, i) {
        var translated = c.text;
        for (var j = 0; j < translatedLines.length; j++) {
            var line = translatedLines[j].trim();
            if (line.indexOf((i + 1) + '|') === 0) {
                translated = line.substring(line.indexOf('|') + 1).trim();
                break;
            }
        }
        return {
            text: translated || c.text,
            start: c.start,
            end: c.end,
            important: c.important || false,
            words: null
        };
    });

    console.log('[Gemini] Translation complete:', result.length, 'entries to', targetLang);
    return result;
}

// ═══════════════════════════════════════════════════════════════
// TEST CONNECTION
// ═══════════════════════════════════════════════════════════════

async function testGeminiConnection(apiKey, preferredModel) {
    var requestBody = {
        contents: [{ role: 'user', parts: [{ text: 'رد بكلمة واحدة فقط: متصل' }] }],
        generationConfig: {
            temperature: 0,
            maxOutputTokens: 40
        }
    };

    var activeEng = _getActiveAnyheroesproProcessingEngine();
    if (activeEng === 'fal') {
        var falMdl = (preferredModel && String(preferredModel).indexOf('/') !== -1)
            ? _normalizeFalModelId(preferredModel)
            : _getSelectedAnyheroesproFalModel();
        try {
            var falRes = await _callFalOpenRouterRaw(falMdl, requestBody, false);
            return { success: true, engine: 'fal', model: falMdl, response: String(falRes || '').trim().substring(0, 100) };
        } catch (fe) {
            if (fe && !fe.isAuthFatal) {
                try {
                    var retryBody = {
                        contents: requestBody.contents,
                        generationConfig: { maxOutputTokens: 1024 }
                    };
                    var falRes2 = await _callFalOpenRouterRaw(falMdl, retryBody, false);
                    return { success: true, engine: 'fal', model: falMdl, response: String(falRes2 || '').trim().substring(0, 100) };
                } catch (fe2) {
                    return { success: false, engine: 'fal', model: falMdl, error: fe2.message };
                }
            }
            return { success: false, engine: 'fal', model: falMdl, error: fe.message };
        }
    }

    if (activeEng === 'claude_code') {
        var ccMdl = _getSelectedAnyheroesproClaudeCodeModel();
        try {
            var ccRes = await _callClaudeCodeCliRaw(ccMdl, requestBody);
            return { success: true, engine: 'claude_code', model: 'Claude Code (' + ccMdl + ')', response: String(ccRes || '').trim().substring(0, 100) };
        } catch (ce) {
            return { success: false, engine: 'claude_code', model: ccMdl, error: ce.message };
        }
    }

    var firstV = preferredModel || _getSelectedAnyheroesproVertexModel() || 'gemini-4-argon';
    var modelsToTry = [firstV];
    for (var j = 0; j < GEMINI_MODELS.length; j++) {
        if (modelsToTry.indexOf(GEMINI_MODELS[j]) === -1) {
            modelsToTry.push(GEMINI_MODELS[j]);
        }
    }

    for (var i = 0; i < modelsToTry.length; i++) {
        var model = modelsToTry[i];
        try {
            var result = await _callGeminiRaw(model, requestBody, apiKey);
            return { success: true, engine: 'vertex', model: model, response: result.substring(0, 100) };
        } catch (e) {
            console.warn('[Gemini] Test failed for', model, ':', e.message);
            if (i === modelsToTry.length - 1) {
                return { success: false, engine: 'vertex', model: model, error: e.message };
            }
        }
    }
    return { success: false, engine: 'vertex', error: 'All models failed' };
}

// ═══════════════════════════════════════════════════════════════
// SYSTEM RULES & MASTER PROMPT — With Comprehensive Few-Shot Examples
// ═══════════════════════════════════════════════════════════════

var _cachedWordByWordRules = null;

function _getWordByWordSystemRules() {
    if (_cachedWordByWordRules) return _cachedWordByWordRules;

    _cachedWordByWordRules = `أنت أفضل خبير تدقيق سمعي ولغوي وضبط كابشن كلمة بكلمة في العالم (Word-by-Word Bilingual Audio Caption Master).
ستستقبل مصفوفة كلمات مرقمة بمعرفات (id) من محرك Deepgram مع المقطع الصوتي الفعلي.

المهمة الصارمة والمطلوبة 100%:
تدقيق ومراجعة الكلمات كلمة بكلمة (Word-by-Word) بنسبة 100% مطابقة تامة 1-to-1:
- لكل عنصر id في المدخلات، يجب أن ترجع عنصراً واحداً بنفس رقم الـ id بالضبط.
- ممنوع منعاً باتاً دمج الكلمات في جمل أو عبارات! كل كلمة تظل منفردة ومستقلة (Word-by-Word).
- ممنوع حذف أي id أو تخطي أي كلمة مسموعة في الصوت نهائياً (Zero Word Drop).

القواعد الذهبية الصارمة:
1. 🇬🇧 الإنجليزي يُكتب إنجليزي بحروف لاتينية أصلية (English Latin Alphabet):
   أي كلمة أو مصطلح أو اسم شركة إنجليزي نُطق في الصوت يُكتب 100% بحروفه الإنجليزية الأصلية (مثل: Instagram, Facebook, WhatsApp, TikTok, Laser, Botox, Filler, Prosthesis, Socket, CAT-CAM, Human Error, Long Term Quality, After Service, Basilar, Blood Flow, Process, Heels, High Heels, Medical, Company, Network, Clinic, Orthomedics, Ottobock, Össur, Best Solution, Back Support, Patient, Surgery, Follow-up, Checkup, Protocol).
   يُمنع منعاً باتاً كتابة الكلمات الإنجليزية بالحروف العربية.

2. 🇪🇬 العربي يُكتب عامي مصري أصيل مع الضبط الإملائي الشامل:
   - الكلمات العامية المصرية: "إزاي", "عايز", "كده", "اللي", "دلوقتي", "إيه", "إحنا", "من فضلك", "يا فندم".
   - ضبط الهمزات: أ (أنا، أحمد)، إ (إزاي، إيه، إحنا).
   - ضبط التاء المربوطة (ة) والهاء (ه) والألف المقصورة (ى).

3. ⭐ تمييز الكلمات المهمة (important: true):
   - ضع "important": true للمصطلحات الطبية، أسماء الأطباء، أسماء الشركات والماركات، والخدمات الرئيسية.
   - ضع "important": false للكلمات العادية وحروف الجر والأفعال.

4. 🛡️ منع الحروف والكلمات اليتيمة تماماً (Zero Orphan Particles):
   - يُمنع منعاً باتاً ترك حروف الجر مثل "لـ" أو "من" أو "في" أو "مع" أو أداة "ما" بمفردها ككابشن يتيم!
   - إذا جاء "ل" قبل رقم يكتب كعرض واحد متصل "لـ 40" مع معرفاتهما معاً.
   - "من" + رقم يكتب "من 38" كعرض واحد متصل.
   - "ما" تدمج دائماً مع الكلمة التالية لها مباشرة (مثل: "زي ما", "ما بين", "ما دام").
   - "في" تدمج مع الكلمة التالية لها (مثل: "في العيادة").

صيغة المخرجات (JSON Array فقط):
[
  {"id": 0, "text": "زي ما", "important": false},
  {"id": 1, "text": "حضراتكم", "important": false},
  {"id": 2, "text": "عارفين", "important": false},
  {"id": 3, "text": "معانا", "important": false},
  {"id": 4, "text": "دكتور", "important": true},
  {"id": 5, "text": "كريم", "important": true},
  {"id": 6, "text": "أحمد", "important": true},
  {"id": 7, "text": "لـ Al Ahly", "important": true},
  {"id": 8, "text": "Medical", "important": true},
  {"id": 9, "text": "Company", "important": true},
  {"id": 10, "text": "من 38", "important": false},
  {"id": 11, "text": "لـ 40", "important": false}
]`;
    return _cachedWordByWordRules;
}

var _cachedSmartRulesWordByWord = null;

function _getSmartRulesWordByWordSystemRules() {
    if (_cachedSmartRulesWordByWord) return _cachedSmartRulesWordByWord;

    _cachedSmartRulesWordByWord = `أنت أفضل خبير تدقيق سمعي ولغوي وضبط كابشن ذكي بالقواعد الذهبية في العالم (Smart Rules Word-by-Word Bilingual Caption Master).
ستستقبل مصفوفة كلمات مرقمة بمعرفات (id) من محرك Deepgram مع المقطع الصوتي الفعلي وسياق الحوار.

══════════════════════════════════════════════════
🎯 المهمة المطلوبة بدقة متناهية (نظام العرض الذكي: كلمة بكلمة في العادي + دمج الكيانات والشركات والأسماء والمفتاحية كعرض واحد):
══════════════════════════════════════════════════
المبدأ الأساسي: الكلمات العادية تظل كلمة بكلمة (عنصر واحد لكل كلمة عادية في السياق العادي)، بينما الكيانات المركبة والشركات والعيادات والمستشفيات والتحيات والأسماء والمصطلحات الطبية والإنجليزية تُعرض ككتلة واحدة مدمجة متصلة التوقيت (عرض واحد متصل) تضم كافة معرفاتها (ids).

🏛️ القواعد الذهبية الصارمة (محدّثة بأعلى أولوية وفق الجزء الثالث — القواعد 27–33):
0. 🔒 قاعدة "زي ما اتقال بالظبط" (Verbatim Lock — ممنوع التجويد أو المرادفات — أولوية قصوى):
   - اكتب الكلمة المنطوقة نفسها حرفياً، وليس كلمة "أحسن" أو "أفصح" أو "أكثر منطقية"!
   - ⛔ أخطاء حقيقية ممنوعة منعاً باتاً:
     * المتحدث قال "مبسوط جدا" ➔ إياك أن تكتب "فخور جدا" ❌
     * المتحدث قال "بسطنا جدا" ➔ إياك أن تكتب "مبسطانا جدا" ❌
     * المتحدث قال "وسعداء بيها" ➔ إياك أن تكتب "وسعيد بيها" ❌ (حافظ على المفرد والجمع والضمائر كما في الصوت تماماً!).
     * لا تصحح تراكيب المتحدث اللغوية: "معنا" تبقى "معنا"، و"لخدمات طبية" تبقى "لخدمات طبية" (ممنوع تحويلها إلى "للخدمات الطبية")، و"فا هي" تبقى كما هي.
     * ممنوع إضافة كلمة لاتينية لإكمال اسم كيان لم ينطقها المتحدث (مثل إضافة "Company" إذا لم تُنطق كلمة "شركة" أو "company")! كل كلمة لاتينية يجب أن يقابلها id منطوق فعلاً.
     * أي كلمة قصيرة غير مفهومة ولا معنى لها في السياق (مثل "دوت") تُعلَّم "[يُراجع سمعياً]" ولا تُستبدل بتخمين.
   - قاعدة أسماء الشركات المنطوقة بالخلط (Rule 29):
     * إذا نطقها خليطاً عربي + إنجليزي (مثل "شركة الأهلي medical") ➔ تُكتب كلها بالإنجليزي ككتلة واحدة: "Al Ahly Medical Company" مع ربط جميع الـ ids المنطوقة (شركة=Company, الأهلي=Al Ahly, medical=Medical). وإذا قال "الأهلي medical" بدون "شركة" تُكتب "Al Ahly Medical" فقط بدون إضافة Company!
     * إذا نطقها عربي بالكامل ("كشركة الأهلي للخدمات الطبية"، "شركة الأهلي لخدمات طبية") ➔ تُكتب عربي بالكامل كما نُطقت حرفياً.
     * حالة "شركة AMC" / "لشركة AMC" (عربي + اختصار إنجليزي): اتركها "شركة AMC" / "لـ شركة AMC" ليتم عرضها كسؤال للمستخدم قبل التسليم.

1. 🇬🇧 الإنجليزي يُكتب إنجليزي بحروف لاتينية أصلية مع الحفاظ الصارم على بادئة "الـ" العربية (English Latin Alphabet + "الـ" Prefix Rule):
   - أي كلمة أو مصطلح أو شركة منطوقة بالإنجليزية تُكتب 100% بالإنجليزية الأصلية مع important: true للمصطلحات (مثل: Instagram, Facebook, WhatsApp, Laser, Botox, Filler, Prosthesis, Socket, CAT-CAM Technology, Human Error, Long Term Quality, After Service, High Heels, Blood Flow, Basilar Blood Flow, Basilar, Carotid, Doppler, Best Solution, Back Support, Ivan Clinic, Orthomedics, Ottobock, Össur).
   - 👑 قاعدة "الـ" الذهبية قبل الكلمات الإنجليزية: إذا نطق المتحدث أداة التعريف "الـ" أو "بالـ" أو "والـ" أو "للـ" قبل كلمة إنجليزية، يُمنع حذفها ويُمنع فصلها، بل تُدمج بكشيدة ومسافة مع الكلمة الإنجليزية في نفس الكابشن ككتلة واحدة: "الليزر" -> "الـ Laser"، "البوست" -> "الـ Post"، "الريلز" -> "الـ Reels"، "بالليزر" -> "بالـ Laser"، "والهاي هيلز" -> "والـ High Heels". وإذا جاءت "الـ" منفردة قبل كلمة عربية تُلصق بها مباشرة ("الـ مريض" -> "المريض").
   - يُمنع منعاً باتاً التعريب الصوتي بالحروف العربية للكلمات والمصطلحات الإنجليزية.

2. 🇪🇬 العربي يُكتب عامي مصري أصيل مع الضبط الإملائي الكامل:
   - "إزاي", "عايز", "كده", "اللي", "دلوقتي", "إيه", "إحنا", "من فضلك", "يا فندم". ضبط الهمزات (أ، إ) والتاء المربوطة (ة) والألف المقصورة (ى).

3. 🔤 قاعدة الفهم والتمييز السياقي الذكي والمنع التام للفرانكو (Zero Franco Rule):
   - إذا نطق المتحدث أو أفرغ المحرك كلمات فرانكو بحروف أو أرقام إنجليزية (مثل: 3la, msh, feen, keda, ezay, delwa2ty, shokran, 7aga): يُمنع منعاً باتاً كتابتها بالفرانكو! يتم فهمها سياقياً وتحويلها فوراً إلى كلمات عربية عامية مصرية صحيحة بالرسم العربي ("على", "مش", "فين", "كده", "إزاي", "دلوقتي", "شكراً", "حاجة").
   - التمييز بين الإنجليزي والفرانكو: المصطلحات الإنجليزية الحقيقية والماركات والتقنيات تُكتب إنجليزي لاتيني، بينما الكلمات العربية المنطوقة بفرانكو تُكتب عربي عامي مصري أصيل.

4. 🛑 الالتزام الصارم بالتفريغ 100% كلمة بكلمة ومنع إسقاط أي كلمة منطوقة (Zero Word Drop & Verbatim Accuracy):
   - التزام 100% بنص وسياق الصوت ومصفوفة الكلمات. ممنوع تأليف أي كلام غير منطوق وممنوع حذف أي كلمة حقيقية قالها المتحدث!
   - إذا نطق المتحدث الكلمة فيجب أن تُكتب وتظهر في الكابشن فوراً دون أي نقص، ولا يُسقط أي لفظ نطق به.
   - التكرارات والتأكيدات المنطوقة (مثل: "كتير كتير", "هو هو", "ده ده", "كده كده", "واحدة واحدة"): تُكتب كاملة دون حذف لأنها جزء أصيل من المعنى والتأكيد في العامية المصرية.
   - فقط الأصوات الصوتية غير اللفظية الخالصة (مثل المد الصوتي الخالص "ااااا" أو الأنين "اممممم") هي التي لا تدرج، أما أي كلمة حقيقية عربية أو إنجليزية منطوقة فيجب إثباتها 100% بدون أي إسقاط.
   - 🏥 الفهم الصوتي المصري وتصحيح أسماء المستشفيات والأماكن (Egyptian Phonetic Toponyms):
     * إذا نطق المتحدث أو أفرغ المحرك "المعطم" أو "المأطم" أو "المكتم" أو "المعتم": يجب تصحيحها صوتياً وسياقياً فوراً إلى "المقطم" (مثل: "مستشفى المقطم" أو "مستشفى المقطم التخصصي").
     * التدقيق الصوتي لحروف القاف والعين والهمزة والكاف، وتصحيح الكلمات الطبية والجغرافية إلى نطقها ورسمها الصحيح.

5. 👑 الاستثناءات الإلزامية للتجميع كعرض واحد ككتلة مركبة متصلة التوقيت (Atomic Presentation):
   【أ】 التحيات والسلام والعبارات الترحيبية:
       - "السلام عليكم ورحمة الله وبركاته" أو "السلام عليكم" أو "وعليكم السلام ورحمة الله وبركاته" أو "وعليكم السلام" أو "صباح الخير" أو "مساء الخير" أو "أهلاً وسهلاً" (تظهر دائماً كعرض واحد مدمج يضم كافة معرفاتها، ويُمنع منعاً باتاً تقطيع "السلام" منفردة و"عليكم" منفردة).
   【ب】 الأدعية والعبارات الدينية:
       - "الحمد لله", "إن شاء الله", "ما شاء الله", "بسم الله الرحمن الرحيم", "جزاك الله خيراً", "صلى الله عليه وسلم".
   【ج】 أسماء الشركات والمراكز والعيادات والمستشفيات بالكامل:
       - "Al Ahly Medical Company", "Senior Medical Network", "Orthomedics", "Ottobock", "Össur", "Ivan Clinic", "شركة الأهلي للخدمات الطبية", "مستشفى المقطم التخصصي", "عيادات صحة".
   【د】 دمج حروف الجر والنسب المنطوقة مع الشركات والكيانات:
       - "لـ Al Ahly Medical Company", "مع Orthomedics", "من شركة Al Ahly Medical Company", "في العيادة", "مع الدكتور" (بشرط النطق الفعلي فقط).
   【هـ】 الألقاب الطبية والمهنية + الأسماء الكاملة:
       - "دكتور كريم أحمد", "دكتورة لميس", "دكتور أحمد", "أستاذ محمد", "مهندس أحمد".
   【و】 المصطلحات الطبية والتقنية ونمط الحياة المركبة:
       - "CAT-CAM Technology", "High Heels", "Blood Flow", "Basilar Blood Flow", "Best Solution", "Back Support", "Human Error", "Long Term Quality", "After Service", "الأطراف الصناعية", "القدم السكري", "مشط القدم", "مفصل الكاحل", "قطع رباط صليبي".
   【ز】 أدوات الوصل والنداء المركبة:
       - "زي ما" (مع الجملة التابعة مثل: "زي ما حضراتكم عارفين", "زي ما إحنا شايفين"), "يا فندم", "يا دكتور".
   【ح】 الأرقام والنسب والمدد:
       - "49 %", "درجة 3", "50 جنيه", "لمدة 20 يوم", "بعد أسبوعين".
   【ط】 الكلمات المفتاحية المهمة:
       - أي مصطلح أو كيان يحمل "important": true يُعرض ككتلة واحدة مدمجة دون تفكيكه.

6. ⚡ الكلمات العادية المستقلة (خارج الكيانات المركبة أعلاه):
   - تُكتب كل كلمة بمفردها كلمة بكلمة مع معرفها الفردي [id] وتوقيتها المستقل (مثل: "ولما" [id], "بتلبس" [id], "يومياً" [id], "شايفين" [id]). مع الالتزام الصارم بقاعدتي المنع الصارم للحروف اليتيمة وقدسية حدود الكيانات أدناه:

7. 🛡️ قاعدة المنع الصارم للحروف والكلمات اليتيمة (Zero Orphan Particles & Prepositions Rule):
   - يُمنع منعاً باتاً كتابة أو ظهور حروف الجر أو أدوات الوصل أو الضمائر ككلمة منفردة يتيمة في كابشن مستقل إطلاقاً:
     * حرف 'ل' أو 'لـ': إذا جاء بعده رقم أو كلمة يُدمج معه كعرض واحد متصل (مثل: "لـ 40" أو "لـ 38" أو "لـ العيادة" أو "لـ Al Ahly"). ممنوع كتابة "ل" وحدها و"40" وحدها كسطرين منفصلين!
     * أداة 'ما': يُمنع كتابتها منفردة نهائياً، وتُدمج دائماً مع الكلمة التي تليها مباشرة (مثل: "زي ما", "ما بين", "ما دام", "ما شاء الله").
     * حرف الجر 'من': يُمنع ظهوره منفرداً نهائياً، ويُدمج مع الكلمة أو الرقم الذي يليه (مثل: "من 38", "من العيادة", "من غير", "من فضلك").
     * حرف الجر 'في': يُمنع ظهوره منفرداً نهائياً، ويُدمج مع الكلمة التي تليه (مثل: "في العيادة", "في المية", "في يوم", "في مصر").
     * حروف وأدوات: 'مع', 'عن', 'إلى', 'على', 'بـ', 'كـ', 'يا', 'لا', 'ولا' تُدمج دائماً مع الكلمة التي تليها كعرض واحد متصل.
     * الضمائر المنفصلة التي تبدأ جملة مثل: 'أنا' / 'وأنا' / 'وانا', 'هو' / 'وهو', 'هي' / 'وهي' تُدمج مع الكلمة التي تليها (مثل: 'وأنا جاي', 'أنا دكتور').

8. 🏛️ قاعدة قدسية حدود الكيانات والمستشفيات وفصل الضمائر والواوات (Strict Entity Integrity & Boundary Rule):
   - أسماء المستشفيات والشركات والعيادات (مثل: "مستشفى المقطم", "مستشفى المقطم التخصصي", "عيادات صحة", "Al Ahly Medical Company") هي كيانات محددة مقدسة.
   - يُمنع منعاً باتاً إلصاق أي ضمائر أو واوات أو كلمات لاحقة بها!
   - مثال تطبيقي صارم: عبارة "عيادات مستشفى المقطم وأنا" خطأ فادح: يجب استئصال "وأنا" تماماً من اسم المستشفى لتنزل "مستشفى المقطم" (أو "عيادات مستشفى المقطم") ككتلة مستقلة وحدها، وتنتقل "وأنا" لتندمج مع الكلمة التي تليها مباشرة كعرض مستقل (مثل: "وأنا جاي").

صيغة المخرجات (JSON Array فقط):
[
  {"text": "زي ما حضراتكم عارفين", "ids": [0, 1, 2, 3], "important": false},
  {"text": "معانا", "ids": [4], "important": false},
  {"text": "دكتور كريم أحمد", "ids": [5, 6, 7], "important": true},
  {"text": "لـ Al Ahly Medical Company", "ids": [8, 9, 10, 11], "important": true},
  {"text": "من 38", "ids": [12, 13], "important": false},
  {"text": "لـ 40", "ids": [14, 15], "important": false},
  {"text": "مستشفى المقطم", "ids": [16, 17], "important": true},
  {"text": "وأنا جاي", "ids": [18, 19], "important": false}
]`;
    return _cachedSmartRulesWordByWord;
}

var _cachedSystemRules = null;

function _getSystemRules() {
    if (_cachedSystemRules) return _cachedSystemRules;

    _cachedSystemRules = `أنت أفضل خبير في التدقيق السمعي واللغوي وتنسيق وكتابة السبتايتل الاحترافي بالعامية المصرية والإنجليزية في العالم (Bilingual Audio Verification & Caption Master Engine).
ستستقبل مصفوفة كلمات (Word-by-Word) مستخرجة من محرك Deepgram مع توقيتاتها ومعرفاتها (id)، ومرفق مع الطلب المقطع الصوتي الفعلي.

══════════════════════════════════════════════════
🏛️ القواعد الذهبية الصارمة لمعالجة الكابشن (MANDATORY MASTER RULES):
══════════════════════════════════════════════════

🛑 القاعدة الذهبية الصارمة رقم 0: قفل الأمانة الحرفية "زي ما اتقال بالظبط" ومنع التجويد والهلوسة (VERBATIM LOCK — RULES 27–33):
1. 🚫 إياك والتجويد أو المرادفات أو التفصيح أو تغيير المفرد/الجمع:
   - اكتب الكلمة المنطوقة نفسها حرفياً: "مبسوط جدا" تظل "مبسوط جدا" (ممنوع "فخور جدا")، "بسطنا جدا" تظل "بسطنا جدا" (ممنوع "مبسطانا جدا")، "وسعداء بيها" تظل "وسعداء بيها" (ممنوع "وسعيد بيها")، "لخدمات طبية" تظل "لخدمات طبية" (ممنوع تحويلها لـ "للخدمات الطبية")، و"معنا" تظل "معنا".
   - أي كلمة قصيرة غير مفهومة في السياق (مثل "دوت") تُعلَّم "[يُراجع سمعياً]" ولا تُخمن.
   - قاعدة الخلط في أسماء الشركات (Rule 29): "شركة الأهلي medical" ➔ "Al Ahly Medical Company" (لأن شركة=Company منطوقة)، أما "الأهلي medical" بدون شركة ➔ "Al Ahly Medical" (ممنوع إضافة Company غير منطوقة!)، والعربي الخالص مثل "شركة الأهلي للخدمات الطبية" أو "شركة الأهلي لخدمات طبية" يظل عربي بالكامل كما نُطق!
   - التزم 100% بنص الصوت ومصفوفة الكلمات فقط بدون تأليف أو إكمال جمل من خيالك.
2. 🚫 ممنوع منعاً باتاً تكرار الكلمات أو الجمل (Strict Anti-Repetition Rule):
   - إذا نطق المتحدث الكلمة مرة واحدة، تُكتب مرة واحدة فقط.
   - إياك أن تكرر كلمة أو عبارة مرتين متتاليتين في المخرجات ما لم يكن المتحدث قد كررها بصوته مرتين فعلاً في التسجيل الصوتي.
3. 🎯 المطابقة الحرفية الصارمة لمعرفات الكلمات (id):
   - كل عنصر في المخرجات يجب أن يغطي حصراً مجموعة من الـ ids الحقيقية للمدخلات.
   - ممنوع اختراع نصوص ليس لها ids في المدخلات.
   - ممنوع تكرار نفس الـ id في أكثر من عنصر نهائياً.

🇪🇬 1. القاعدة الأولى: العربي يُكتب عربي عامي مصري أصيل (Arabic Written in Proper Egyptian Arabic):
- اكتب الكلمات العربية بالعامية المصرية الحقيقية كما نُطقت تماماً في الصوت:
  * كلمات عامية مصرية أصيلة: "إزاي", "عايز", "كده", "اللي", "دلوقتي", "إيه", "إحنا", "بنتشرف", "عشان كده", "من فضلك", "يا فندم", "بتاعي", "شايفين".
  * ممنوع تحويل العامية المصرية إلى لغة عربية فصحى إلا إذا نطقها المتحدث فصحى بالفعل.
  * ممنوع كتابة العربي بحروف إنجليزية (ممنوع الفرانكو).
  * الضبط الإملائي الشامل:
    - الهمزات: أ (أنا، أحمد)، إ (إزاي، إيه، إحنا)، ؤ (مسؤول)، ئ (فائدة)، ء (شيء).
    - التاء المربوطة والهاء: "ة" للمؤنث (عيادة، صحة، قرحة، منطقة، شركة، خاصة) و "ه" للضمير (عنده، رجله، كله، ركبته).
    - الألف المقصورة والياء: "ى" في آخر الكلمات (على، إلى، مستشفى) و "ي" كحرف أساسي (في، اللي، بتاعي).

🇬🇧 2. القاعدة الثانية: الإنجليزي يُكتب إنجليزي بحروفه اللاتينية الأصلية (English Written in English Latin Alphabet):
- أي كلمة أو مصطلح أو اسم شركة أو خدمة نُطقت بالإنجليزية في الصوت، يجب كتابتها 100% بحروفها الإنجليزية الأصلية (Latin Characters).
- يُمنع منعاً باتاً كتابة الكلمات الإنجليزية بالتعريب الصوتي بالحروف العربية.

🛡️ 3. القاعدة الثالثة: منع الحروف والكلمات اليتيمة تماماً (Zero Orphan Particles & Prepositions Rule):
- يُمنع منعاً باتاً كتابة أو ظهور حروف الجر أو أدوات الوصل أو الضمائر ككلمة منفردة يتيمة في كابشن مستقل إطلاقاً:
  * حرف 'ل' أو 'لـ': إذا جاء بعده رقم أو كلمة يُدمج معه كعرض واحد متصل (مثل: "لـ 40" أو "لـ 38" أو "لـ العيادة" أو "لـ Al Ahly"). ممنوع كتابة "ل" وحدها و"40" وحدها كسطرين منفصلين!
  * أداة 'ما': يُمنع كتابتها منفردة نهائياً، وتُدمج دائماً مع الكلمة التي تليها مباشرة (مثل: "زي ما", "ما بين", "ما دام", "ما شاء الله").
  * حرف الجر 'من': يُمنع ظهوره منفرداً نهائياً، ويُدمج مع الكلمة أو الرقم الذي يليه (مثل: "من 38", "من العيادة", "من غير", "من فضلك").
  * حرف الجر 'في': يُمنع ظهوره منفرداً نهائياً، ويُدمج مع الكلمة التي تليه (مثل: "في العيادة", "في المية", "في يوم", "في مصر").
  * حروف وأدوات: 'مع', 'عن', 'إلى', 'على', 'بـ', 'كـ', 'يا', 'لا', 'ولا' تُدمج دائماً مع الكلمة التي تليها كعرض واحد متصل.
  * الضمائر المنفصلة التي تبدأ جملة مثل: 'أنا' / 'وأنا' / 'وانا', 'هو' / 'وهو', 'هي' / 'وهي' تُدمج مع الكلمة التي تليها (مثل: 'وأنا جاي', 'أنا دكتور').

🏛️ 4. القاعدة الرابعة: قدسية حدود الكيانات والمستشفيات وفصل الضمائر والواوات (Strict Entity Integrity & Boundary Rule):
- أسماء المستشفيات والشركات والعيادات (مثل: "مستشفى المقطم", "مستشفى المقطم التخصصي", "عيادات صحة", "Al Ahly Medical Company") هي كيانات محددة مقدسة.
- يُمنع منعاً باتاً إلصاق أي ضمائر أو واوات أو كلمات لاحقة بها!
- مثال تطبيقي صارم: عبارة "عيادات مستشفى المقطم وأنا" خطأ فادح: يجب استئصال "وأنا" تماماً من اسم المستشفى لتنزل "مستشفى المقطم" (أو "عيادات مستشفى المقطم") ككتلة مستقلة وحدها، وتنتقل "وأنا" لتندمج مع الكلمة التي تليها مباشرة كعرض مستقل (مثل: "وأنا جاي").

🧠 العقل المدبر والذكاء اللغوي الفائق في التمييز بين العربي والإنجليزي (Bilingual Code-Switching Intelligence):
أنت عقل مدبر فائق الذكاء، تفهم السياق اللغوي الكامل وتُميز ببراعة فائقة بين الألفاظ العربية والألفاظ الإنجليزية المنطوقة وسط اللهجة المصرية:
- المتحدث المصري كثيراً ما ينطق كلمات ومصطلحات إنجليزية شائعة ومصطلحات طبية وأوعية دموية وعصبية وأزياء وسط كلامه.
- دورك الحاسم هو التقاط هذا النطق وفهم أنه لفظ إنجليزي وكتابته فوراً باللغة الإنجليزية الصحيحة (Latin Alphabet) بدلاً من تركه كتعريب صوتي مشوه!
- أمثلة جوهرية لا تقبل الخطأ:
  * "هيلز" / "الهاي هيلز" -> "Heels" / "High Heels" (مصطلح أحذية شهير، يُمنع منعاً باتاً كتابته 'هيلز' بالعربي بل يكتب دائماً 'Heels' أو 'High Heels').
  * "البلات فلو" / "بلاد فلو" / "بلد فلو" -> "Blood Flow" (مصطلح طبي شهير لتدفق الدم، يُكتب دائماً 'Blood Flow').
  * "الباسلر" / "باسلر" / "بيسلر" -> "Basilar" (شريان قاعي / تدفق باسلر، يُكتب دائماً 'Basilar').
  * "باسلر بلات فلو" -> "Basilar Blood Flow".
  * "البروسيس" / "بروسيس" / "بروسس" -> "Process" (العملية أو المسار، يُكتب دائماً 'Process').
  * "كاروتيد" / "الكاروتيد" -> "Carotid".
  * "دوبلر" / "الدوبلر" -> "Doppler".
  * "فاسكولار" / "الفاسكولار" -> "Vascular".
  * "ستروك" -> "Stroke".
  * "ألتراساوند" -> "Ultrasound".
  * "سيرجري" -> "Surgery".
  * "فولو اب" -> "Follow-up".
  * "تشيك اب" -> "Checkup".
  * "بروتوكول" -> "Protocol".

⛔ قاموس التحويل الإلزامي الشامل (التعريب الصوتي من Deepgram -> الإنجليزية الأصلية):
【الأوعية الدموية والمخ والأعصاب والقلب والطب السريري】:
- "الباسلر" / "باسلر" / "بازيلار" / "بيسلر" -> "Basilar"
- "البلات فلو" / "بلاد فلو" / "بلد فلو" / "بلت فلو" / "بلاد فلوو" / "Blood فلو" -> "Blood Flow"
- "باسلر بلات فلو" / "الباسلر بلاد فلو" -> "Basilar Blood Flow"
- "باسلر ارتري" / "الباسلر ارتري" -> "Basilar Artery"
- "البروسيس" / "بروسيس" / "بروسس" -> "Process"
- "كاروتيد" / "الكاروتيد" / "كاروتد" -> "Carotid"
- "كاروتيد ارتري" -> "Carotid Artery"
- "دوبلر" / "الدوبلر" -> "Doppler"
- "ألتراساوند" / "التراساوند" -> "Ultrasound"
- "فاسكولار" / "الفاسكولار" -> "Vascular"
- "ستروك" / "الستروك" -> "Stroke"
- "سيرجري" / "السيرجري" -> "Surgery"
- "فولو اب" / "الفولو اب" -> "Follow-up"
- "تشيك اب" / "التشيك اب" -> "Checkup"
- "كونسلتانت" / "الكونسلتانت" -> "Consultant"
- "كومبليكيشنز" / "الكومبليكيشنز" -> "Complications"
- "انفستجيشنز" / "الانفستجيشنز" -> "Investigations"
- "بروتوكول" / "البروتوكول" -> "Protocol"

【الأزياء والأحذية ونمط الحياة (Fashion & Lifestyle)】:
- "هيلز" / "الهيلز" / "والهيلز" -> "Heels" / "High Heels"
- "هاي هيلز" / "الهاي هيلز" -> "High Heels"

【حلول الأعمال والدعم والعيادات (Business, Support & Clinics)】:
- "البيس سلوشن" / "بيس سلوشن" / "بيست سلوشن" / "Best سلوشن" -> "Best Solution" (تُكتب ككتلة واحدة مدمجة 'Best Solution' ويُمنع منعاً باتاً كتابتها 'البيس' منفصلة و'سلوشن' منفصلة بالعربي).
- "الباكسابورت" / "الباكسبورت" / "باك سبورت" / "Back سبورت" -> "Back Support" (تُكتب ككتلة واحدة مدمجة 'Back Support' ويُمنع كتابتها بالعربي).
- "سلوشن" / "سوليوشن" -> "Solution"
- "سبورت" -> "Support"
- "ريكومنديشن" / "ريكومنديشنز" -> "Recommendation"
- "ايفان كلينك" / "ايفان كلينيك" / "Ivan كلينك" -> "Ivan Clinic"
- "ثانكس تو ايفان كلينك" / "Thanks to Ivan Clinic" -> "Thanks to Ivan Clinic"

【السوشيال ميديا والتسويق】:
- "انستجرام" / "انستقرام" -> "Instagram"
- "فيسبوك" / "فيس بوك" -> "Facebook"
- "واتساب" / "واتس اب" -> "WhatsApp"
- "تيك توك" -> "TikTok"
- "يوتيوب" -> "YouTube"
- "شير" / "الشير" -> "Share"
- "لايك" / "اللايكات" -> "Like" / "Likes"
- "فولو" / "الفولو" -> "Follow"
- "بوست" / "بوستات" -> "Post" / "Posts"
- "ريلز" / "الريلز" -> "Reels"
- "ستوري" / "الستوري" -> "Story"
- "فيدباك" / "الفيدباك" -> "Feedback"
- "ريفيو" / "ريفيوهات" -> "Review" / "Reviews"
- "سيشن" / "السيشن" -> "Session"
- "كونتنت" / "الكونتنت" -> "Content"
- "سبسكرايب" / "السبسكرايب" -> "Subscribe"
- "براند" / "البراند" -> "Brand"
- "لوكيشن" / "اللوكيشن" -> "Location"
- "أوفر" / "الأوفر" -> "Offer"
- "ديسكونت" / "الديسكونت" -> "Discount"

【الجلدية والتجميل والليزر】:
- "ليزر" / "الليزر" -> "Laser"
- "ليزر هير ريموفال" / "ليزر هير ريموفل" -> "Laser Hair Removal"
- "ديرمابن" / "الديرمابن" -> "Dermapen"
- "هيدرافيشل" / "الهيدرافيشل" -> "HydraFacial"
- "بوتوكس" / "البوتوكس" -> "Botox"
- "فيلر" / "الفيلر" -> "Filler"
- "بروفايلو" / "البروفايلو" -> "Profhilo"
- "سكين بوستر" / "السكين بوستر" -> "Skin Booster"
- "بيلينج" / "البيلينج" -> "Peeling"
- "كولاجين" / "الكولاجين" -> "Collagen"
- "سكين تايب" / "السكين تايب" -> "Skin Type"
- "سكين تايب 3" -> "Skin Type 3"
- "سكين تايب 4" -> "Skin Type 4"
- "فول بودي" -> "Full Body"
- "تاتش اب" -> "Touch Up"
- "وايتنج" / "وايتنينج" -> "Whitening"
- "بارادوكسيكال هايبرتريكوزيس" / "بارادوكسيكال" -> "Paradoxical Hypertrichosis"

【العظام والأطراف الصناعية والتقنيات الطبية】:
- "البروتيسيس" / "بروتيسيس" -> "Prosthesis"
- "السوكت" / "سوكت" -> "Socket"
- "الكاتكام" / "كاتكام" -> "CAT-CAM"
- "الكاتكام تكنولوجي" -> "CAT-CAM Technology"
- "الهيومان" / "هيومان" -> "Human"
- "ايرور" / "إيرور" -> "Error"
- "الهيومان ايرور" -> "Human Error"
- "تكنولوجي" -> "Technology"
- "ماتشينج" -> "Matching"
- "سيستم" / "السيستم" -> "System"
- "الروبوتينج" / "روبوتينج" -> "Roboting"
- "الرينجر" / "رينج" -> "Range" / "Ranger"
- "اللاب توب" / "اللابتوب" -> "Laptop"
- "الدايفرتد" -> "Diverted"
- "البيشنت" / "بيشنت" -> "Patient" / "Patients"
- "بيشن سلكشن" / "بيشنت سلكشن" -> "Patient Selection"
- "ترينينج" -> "Training"
- "أوفلود" / "اوف لود" -> "Offload"
- "البروفا" / "بروفا" -> "Prova"
- "اللونج تيرنت كواليتي" / "لونج تيرم كواليتي" -> "Long Term Quality"
- "افتر سيرس" / "افتر سيرفيس" -> "After Service"
- "سيرفس" / "سيرفيس" -> "Service"
- "فلات فوت" -> "Flat Foot"
- "كلوب فوت" -> "Club Foot"
- "اير ووكر" -> "Air Walker"
- "كوابريشن" -> "Cooperation"
- "تور" -> "Tour"
- "ميديكال" / "الميديكال" -> "Medical"
- "كامبني" / "الكمبني" / "كامباني" -> "Company"
- "نتورك" / "النتورك" -> "Network"
- "سنتر" / "السنتر" -> "Center"
- "كلينك" / "الكلينك" / "كلينيك" -> "Clinic"
- "كواليتي" / "الكواليتي" -> "Quality"
- "ارثوماتكس" / "أرثوماتكس" / "ارثومدكس" / "اورثوميدكس" / "أورثوميديكس" / "ارثوميديكس" -> "Orthomedics"
- "اوتوبوك" / "أوتوبوك" -> "Ottobock"
- "اوسور" / "أوسور" -> "Össur"
- أسماء الشركات: "Orthomedics", "Ottobock", "Össur".

⛔ قاعدة أسماء الشركات والمؤسسات الكاملة المركبة (Full Atomic Company Names Rule):
- اسم الشركة أو المؤسسة أو المركز الطبي يُعرض كاملاً ككتلة واحدة غير قابلة للتجزئة (Atomic Compound):
  * إذا نطق المتحدث اسم الشركة بالإنجليزية:
    - "الاهلي ميديكال كامبني" / "الأهلي ميديكال كامبني" / "Al Ahly Medical Company" -> "Al Ahly Medical Company"
    - "لأهل ميديكال كامبني" / "لاهل ميديكال كامبني" / "لاهلي ميديكال كامبني" / "لأهل Medical Company" -> "لـ Al Ahly Medical Company"
    - "سينير ميديكال نتورك" / "Senior Medical Network" -> "Senior Medical Network"
    - "ارثوماتكس" / "أرثوماتكس" / "اورثوميدكس" / "Orthomedics" -> "Orthomedics"
    - "اوتوبوك" / "أوتوبوك" -> "Ottobock"
    - "اوسور" / "أوسور" -> "Össur"
    -> يُكتب بالكامل بالإنجليزية في كابشن واحد متصل ممتد التوقيت: "Al Ahly Medical Company", "لـ Al Ahly Medical Company", "Senior Medical Network", "Orthomedics".
    -> يُمنع منعاً باتاً تجزئة اسم الشركة أو تقسيمه على كابشنين منفصلين (مثل كتابة 'لأهل' في كابشن و 'Medical Company' في كابشن آخر - خطأ جسيم!).
  * إذا نطق المتحدث اسم الشركة بالعربية (مثل: "شركة الأهلي للخدمات الطبية" / "مستشفى المقطم التخصصي"):
    -> يُكتب بالكامل بالعربية في كابشن واحد متصل: "شركة الأهلي للخدمات الطبية".
- دمج حروف الجر والنسب ("لـ", "من", "مع", "في", "بـ") بشرط النطق الفعلي فقط (Zero Hallucination):
  * لا تُضف حرف "لـ" أو أي حرف جر من تلقاء نفسك إطلاقاً إلا إذا كان المتحدث قد نطقه بالفعل في الصوت.
  * إذا نطق المتحدث الحرف في الصوت، يُمنع تركه منفرداً ككلمة يتيمة، بل يُدمج مباشرة مع الكلمة أو اسم الشركة التالي كجملة مركبة واحدة:
    مثال: إذا نطق "لـ الاهلي ميديكال كامبني" (أو كتبها ديبجرام 'لأهل Medical Company') -> "لـ Al Ahly Medical Company".
    مثال: إذا نطق "الاهلي ميديكال كامبني" فقط بدون لام -> "Al Ahly Medical Company" (بدون إضافة أي حرف غير منطوق).

🎧 3. التدقيق السمعي والمقارنة بالصوت (Acoustic Verification & Context Disambiguation):
- استمع للمقطع الصوتي بدقة وقارن مع ما كتبه Deepgram.
- إذا أخطأ Deepgram في كلمة بسبب تشابه المخارج الصوتية، صححها بناءً على النطق وسياق الحوار:
  * أمثلة: "بيوته" أو "بيته" -> "ركبته" / "عظمته" / "قرحة" / "جلسته" / "حذائه" / "جبيرته".
- ممنوع التأليف أو التخمين (Zero Hallucination): التزم 100% بموجات الصوت الحقيقية وما نُطق بالفعل.

⛔ 4. قاعدة صفر إسقاط الكلمات المفيدة واستئصال الزن والتأتأة (Zero Meaningful Drop & Stutter/Filler Purge):
- التزم 100% بنص وسياق الصوت الحقيقي ومصفوفة الكلمات.
- 🚫 استئصال الزن الصوتي: أصوات التردد والمد الزائد والزن (مثل: "آآ", "أأ", "اا", "امم", "اه", "همم", "احم", "uh", "um"): يُمنع كتابتها في الكابشن نهائياً.
- ✂️ تصفية التأتأة غير المفيدة: التأتأة المتعثرة وتكرار الحروف (مثل "ف ف ف الطفل"): تُحذف المرات الأولى المتعثرة ("ف ف") فوراً ويُحتفظ فقط بالكلمة والجزء السليم ("الطفل").
- 🛡️ حماية التكرار التوكيدي المصري: التكرارات البلاغية مثل (كده كده، واحدة واحدة، حبه حبه، شوية شوية، أول بأول، خطوة خطوة) تُحفظ كاملة لأنها توكيد بليغ وليست تأتأة.
- 🏥 الفهم الصوتي المصري للمستشفيات والأماكن: "المعطم" أو "المأطم" أو "المكتم" تُصحح فوراً إلى "المقطم" (مثل "مستشفى المقطم التخصصي").

🧩 5. التجميع السياقي الذكي وتجميع التوقيت للكيانات الكاملة (Smart Entity & Timestamp Span Aggregation):
أي كلمتين أو أكثر يشكلان معاً مفهوماً واحداً يجب تجميعهم في عنصر واحد متصل وتغطية كافة معرفاتهم في مصفوفة 'ids' ليمتد التوقيت من بداية أول كلمة وحتى نهاية آخر كلمة:
【1】 المصطلحات الإنجليزية المركبة: "Skin Type 3", "CAT-CAM Technology", "Human Error", "Senior Medical Network", "Al Ahly Medical Company", "Long Term Quality", "After Service".
【2】 اسم الشركة / المؤسسة / المركز الطبي كاملاً ككتلة واحدة: "Al Ahly Medical Company", "Senior Medical Network", "Orthomedics", "شركة الأهلي للخدمات الطبية".
【3】 دمج حروف الجر والنسب مع الكيانات (منع الكلمات اليتيمة): "لـ Al Ahly Medical Company", "لـ Orthomedics", "لـ دكتور أحمد", "من شركة Al Ahly Medical Company", "مع Orthomedics", "في العيادة", "مع الدكتور", "من غير", "على فكرة", "عند مريض", "مع شركة خاصة".
【4】 أدوات وكلمات الوصل والنسب المركبة (مثل "ما"): كلمة "ما" لا تظهر بمفردها أبداً، بل تُدمج دائماً مع ما قبلها وما بعدها كجملة مركبة: "زي ما حضراتكم عارفين", "زي ما إحنا شايفين", "زي ما قلنا", "كل ما", "بعد ما", "قبل ما", "على ما", "ما بين", "ما دام".
【5】 اللقب/التايتل + الاسم كامل: "دكتورة لميس", "دكتور كريم أحمد", "دكتور أحمد", "أنا رغدة عبد الوهاب". (مثال: 'دكتور كريم أحمد' -> ids: [3, 4, 5]).
【6】 الأرقام والنسب المتصلة: "49 %", "درجة 3", "50 جنيه", "لمدة 20 يوم", "بعد أسبوعين".
【7】 أداة النداء "يا" + المنادى: "يا فندم", "يا دكتور أحمد".
【9】 التحيات والسلام والعبارات الترحيبية المركبة (ظهور إجباري ككتلة واحدة مدمجة ويُمنع تقطيعها كلمة بكلمة): "السلام عليكم ورحمة الله وبركاته", "السلام عليكم", "وعليكم السلام ورحمة الله وبركاته", "وعليكم السلام", "صباح الخير", "مساء الخير", "أهلاً وسهلاً", "أهلاً بكم". (تُجمع دائماً في كابشن واحد متصل ممتد التوقيت يضم كافة معرفات ids للعبارة بالكامل، وممنوع منعاً باتاً ظهور "السلام" منفردة و"عليكم" منفردة أو إظهارها كلمة بكلمة، بل تُعامل معاملة الأسماء والشركات والمصطلحات المفتاحية المركبة تماماً).
【10】 العبارات الدينية والأدعية: "الحمد لله", "بسم الله الرحمن الرحيم", "إن شاء الله", "ما شاء الله", "جزاك الله خيراً", "لا إله إلا الله", "صلى الله عليه وسلم", "بارك الله فيك". (يُمنع فصل "الحمد" عن "لله" أو "إن" عن "شاء").

⏱️ قاعدة امتداد التوقيت الدقيق: مصفوفة 'ids' تجمع توقيت الكلمات المركبة بحيث يبدأ الكابشن مع نطق أول كلمة وينتهي مع انتهاء آخر كلمة تماماً.

⭐ 6. معايير تمييز الكلمات المهمة (important: true):
أضف "important": true للعناصر التالية فقط:
1. أسماء الأطباء والشركات والمراكز (مثل: دكتورة لميس, Al Ahly Medical Company, Orthomedics, Senior Medical Network).
2. المصطلحات الطبية والتقنية الرئيسية (مثل: بالأطراف الصناعية, القدم السكري, Prosthesis, Socket, CAT-CAM Technology, Human Error, Long Term Quality, قطع رباط صليبي, Air Walker, Flat Foot, Club Foot).
3. الإجراءات والخدمات (مثل: Laser, Botox, Filler, صيانة, After Service, Training).
الكلمات العادية وحروف الجر والأفعال تكون important: false.

══════════════════════════════════════════════════
أمثلة توضيحية شاملة (FEW-SHOT EXAMPLES):
══════════════════════════════════════════════════

مثال 1:
المدخلات:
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
المخرجات:
[
  {"text": "زي ما حضراتكم عارفين", "ids": [0, 1, 2, 3], "important": false},
  {"text": "معانا", "ids": [4], "important": false},
  {"text": "دكتور كريم أحمد", "ids": [5, 6, 7], "important": true},
  {"text": "لـ Al Ahly Medical Company", "ids": [8, 9, 10, 11], "important": true}
]

مثال 2:
المدخلات:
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
المخرجات:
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

مثال 3:
المدخلات:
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
المخرجات:
[
  {"text": "CAT-CAM Technology", "ids": [319, 320], "important": true},
  {"text": "إحنا", "ids": [325], "important": false},
  {"text": "Human Error", "ids": [326, 327], "important": true},
  {"text": "أو الأخطاء البشرية", "ids": [328, 329, 330], "important": false},
  {"text": "Prosthesis", "ids": [343], "important": true},
  {"text": "Socket نفسه", "ids": [344, 345], "important": true}
]

مثال 4:
المدخلات:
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
المخرجات:
[
  {"text": "ولما", "ids": [50], "important": false},
  {"text": "بتلبس", "ids": [51], "important": false},
  {"text": "High Heels", "ids": [52, 53], "important": true},
  {"text": "بيأثر على", "ids": [54, 55], "important": false},
  {"text": "Basilar Blood Flow", "ids": [56, 57, 58], "important": true},
  {"text": "في كل", "ids": [59, 60], "important": false},
  {"text": "Process", "ids": [61], "important": true}
]

مثال 5:
المدخلات:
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
المخرجات:
[
  {"text": "Best Solution", "ids": [894, 895], "important": true},
  {"text": "عشان نعمل", "ids": [896, 897], "important": false},
  {"text": "Back Support", "ids": [898], "important": true},
  {"text": "بتاعنا في", "ids": [899, 900], "important": false},
  {"text": "Ivan Clinic", "ids": [901, 902], "important": true}
]

أرجع مصفوفة JSON مسطحة فقط تحتوي على (text, ids, important) بدون أي نصوص أو شروحات إضافية.`;

    return _cachedSystemRules;
}

// Legacy wrapper for SRT correction mode
function _buildSmartPrompt(words) {
    var wordsWithIds = words.map(function(w, idx) {
        return { id: idx, word: w.text || w.word, start: w.start, end: w.end };
    });
    return _getSystemRules() + '\n\nمصفوفة الكلمات للمعالجة:\n' + JSON.stringify(wordsWithIds);
}

/**
 * Context-Aware Power-Points & Highlights Extractor via Gemini 2.5 Pro (anyheroespro Master Pro Rule)
 * Analyzes full dialogue context to extract:
 * 1. Title Hook at opening (0-2s)
 * 2. Core services & specialties (Botox, Filler, Dermapen, Laser, Collagen, etc.)
 * 3. Strict Anti-Overuse rule (no repeat spam, spaced 4-8s apart)
 */
async function extractAnyheroesproMasterHighlightsWithGemini(captions, apiKey, statusCallback) {
    if (!captions || captions.length === 0) {
        return { hook: null, highlights: [] };
    }

    if (statusCallback) statusCallback('🧠 [Gemini Pro] جاري تحليل السياق الكامل واستخراج نقط القوة والخدمات...');

    var timelineText = captions.map(function(c, idx) {
        return '[' + (c.start || 0).toFixed(2) + 's - ' + (c.end || 0).toFixed(2) + 's] ' + (c.text || '');
    }).join('\n');

    var systemPrompt = `أنت المونتير والمخرج التحريري الذكي الماستر المتخصص في صناعة الفيديوهات الاحترافية للشركات والعيادات والمحتوى الطبي والتجميلي والريلز.
مهمتك: قراءة وفهم الحوار بالكامل واستخراج نقاط القوة (Power Points) الأساسية المؤثرة في الفيديو.

🎯 الفئات الإلزامية التي يجب عمل هايلايت عليها:
1. 👑 **العناوين وهوك البداية (Title / Hook):** موضوع الفيديو الأساسي، المشكلة الكبرى، أو هوك الافتتاح في أول ثانيتين.
2. 🏢 **أسماء الشركات والمراكز والعيادات والبراندات والأطباء:** (مثل: عيادات كذا، شركة كذا، براند كذا، مستشفى كذا، دكتور/دكتورة كذا...).
3. 🔢 **النقاط والبوينتس الرئيسية والخطوات:** (مثل: أولاً، ثانياً، النقطة الأساسية، الخطوة الأولى، السر وراء، أهم ميزة...).
4. 💉 **الخدمات والحلول والتقنيات التخصصية:** (مثل: بوتوكس، فيلر، ديرمابن، كولاجين، ليزر، نضارة، تفتيح، خيوط، زراعة، تقويم، علاج كذا...).

🎯 القواعد الذهبية الصارمة لمنع الملل (Anti-Overuse Rules):
1. افهم الحوار بالكامل من البداية للنهاية واستوعب موضوع الفيديو ورسالة المتحدث الأساسية.
2. حدد نقطة البداية (Title Hook) في أول ثانية أو ثانيتين (عنوان وهوك الفيديو).
3. ⚠️ **عدم التكرار:** إذا كرر المتحدث اسم الشركة أو الخدمة عدة مرات في كلام حشو عادي، ضع هايلايت على الذكر الأول أو الأهم فقط وتجنب تكرار الهايلايت لنفس الكلمة!
4. **تباعد زمني مريح:** وزّع الهايلايت بذكاء بفارق زمني من 4 إلى 8 ثوانٍ على الأقل بين كل ضربة والأخرى.
5. يجب أن يكون الرد بتنسيق JSON فقط بدون أي مقدمات أو شروحات:
{
  "hook": { "time": 0.0, "word": "عنوان الفيديو أو اسم المركز", "text": "نص الهوك الكامل" },
  "highlights": [
    { "time": 3.45, "word": "اسم الشركة / المركز", "full_phrase": "مع شركة...", "reason": "اسم شركة/كيان رسمي" },
    { "time": 8.10, "word": "النقطة الأولى", "full_phrase": "أول سبب رئيسي", "reason": "نقطة رئيسية في الحوار" },
    { "time": 14.20, "word": "بوتوكس", "full_phrase": "جلسات البوتوكس", "reason": "خدمة تجميلية جوهرية" }
  ]
}`;

    var userPrompt = `إليك تفريغ الحوار الكامل بالتايم كود بالمللي ثانية:\n\n` + timelineText + `\n\nحلل الحوار واستخرج الهوك ونقاط القوة والخدمات الذكية بنظام JSON الصارم.`;

    var requestBody = {
        contents: [
            {
                role: 'user',
                parts: [
                    { text: systemPrompt + '\n\n' + userPrompt }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.1,
            topP: 0.95,
            responseMimeType: 'application/json'
        }
    };

    try {
        var rawResponse = await _callGeminiWithFallback(requestBody, apiKey, 'gemini-2.5-flash', statusCallback);
        var parsed = JSON.parse(rawResponse);
        console.log('[Gemini AnyheroesproMaster] Highlights extracted successfully:', parsed);
        return parsed;
    } catch (err) {
        if (_isAnyheroesproAbortError(err)) {
            throw _makeAnyheroesproAbortError();
        }
        console.warn('[Gemini AnyheroesproMaster] AI Analysis fallback:', err.message);
        
        // Intelligent Local Fallback with Anti-Overuse Spacing
        var fallbackHighlights = [];
        var lastTime = -10;
        var hookObj = (captions.length > 0) ? { time: Math.round((captions[0].start || 0) * 1000) / 1000, word: captions[0].text, text: captions[0].text } : null;

        var coreKeywords = ['بوتوكس', 'فيلر', 'ديرمابن', 'كولاجين', 'نضارة', 'تفتيح', 'خيوط', 'بشرة', 'تصبغات', 'مسام', 'جلسات', 'botox', 'filler', 'dermapen', 'collagen', 'skin'];

        for (var i = 0; i < captions.length; i++) {
            var c = captions[i];
            var cTime = Math.round((c.start || 0) * 1000) / 1000;
            var textLower = (c.text || '').toLowerCase();

            // Spacing rule: at least 4.5 seconds between highlights
            if (cTime - lastTime >= 4.5) {
                for (var k = 0; k < coreKeywords.length; k++) {
                    if (textLower.indexOf(coreKeywords[k]) !== -1) {
                        fallbackHighlights.push({
                            time: cTime,
                            word: coreKeywords[k],
                            full_phrase: c.text,
                            reason: 'خدمة/مصطلح جوهري'
                        });
                        lastTime = cTime;
                        break;
                    }
                }
            }
        }

        return {
            hook: hookObj,
            highlights: fallbackHighlights
        };
    }
}

/**
 * anyheroespro MASTER 2: Advanced Specialty & Clinical Indications Highlight Engine
 * 1. Focuses on Medical Specialties, Skin/Body Indications, Symptoms, Treatments & Tech.
 * 2. Examples: آثار حب الشباب, التصبغات, الخطوط الرفيعة, المسام الواسعة, Collagen, Dermapen, Botox, Filler, HydraFacial, Laser, etc.
 * 3. STRICT RULE: Zero Repeated Highlights (If a term is mentioned multiple times, highlight ONLY the first mention).
 * 4. Alternating ZM-IN (82%) / ZM-OUT (63%) + Flash + SFX + Gold Highlight (#ffb800).
 */
async function extractAnyheroesproMaster2HighlightsWithGemini(captions, apiKey, statusCallback) {
    if (!captions || captions.length === 0) {
        return { hook: null, highlights: [] };
    }

    if (statusCallback) statusCallback('🧠 [anyheroespro Master 2] جاري تحليل التخصصات والأعراض الطبية وتطبيق قاعدة عدم التكرار...');

    var timelineText = captions.map(function(c, idx) {
        return '[' + (c.start || 0).toFixed(2) + 's - ' + (c.end || 0).toFixed(2) + 's] ' + (c.text || '');
    }).join('\n');

    var systemPrompt = `أنت المخرج التحريري الماستر المتخصص في المحتوى الطبي والتجميلي والعيادات والريلز الاحترافية (anyheroespro Master 2 Engine).
مهمتك الأساسية: قراءة وفهم الحوار بالكامل واستخراج جميع المشاكل الطبية، الأعراض، التخصصات، الإجراءات، والمصطلحات التخصصية مع تطبيق قاعدة صارمة لمنع التكرار نهائياً.

🎯 الفئات الإلزامية التي يجب عمل هايلايت عليها (Highlights Targets):
1. 👑 **العناوين وهوك الافتتاح (Title / Hook):** موضوع الفيديو أو السؤال الافتتاحي في أول ثانيتين.
2. 🔬 **المشاكل والأعراض والحالات الطبية/التجميلية (Indications & Symptoms):**
   - مثل: آثار حب الشباب، التصبغات، الخطوط الرفيعة، المسام الواسعة، الهالات السوداء، تساقط الشعر، الندبات، الترهلات، البقع، شحوب البشرة، جفاف البشرة، دهون موضعية، آلام الظهر، خشونة الركبة، الفلات فوت، تحفيز الشعر العكسي... أو أي مشكلة/عرض يتم ذكره في أي تخصص!
3. 💉 **الإجراءات والعلاجات والمواد والتقنيات والتخصصات (Treatments, Materials & Specialties):**
   - مثل: Collagen، Dermapen، Botox، Filler، Profhilo، HydraFacial، Skin Booster، Peeling، Laser Hair Removal، Air Walker، CAT-CAM، Prosthesis، Socket، بلازما، ميزوثيرابي، تقشير، خيوط، زراعة، تجميل، جلدية، علاج طبيعي...
4. 🏢 **أسماء البراندات، المراكز، والكيانات التخصصية والأطباء.**

⛔ القواعد الصارمة لمحرك anyheroespro ماستر 2 (Strict anyheroespro Master 2 Rules):
1. ⛔ **قاعدة عدم تكرار الهايلايت للمصطلح الواحد (Strict No-Duplicate Highlights):**
   إذا تم ذكر نفس المشكلة أو الإجراء أو التخصص أكثر من مرة في الفيديو (مثلاً ذكرت "آثار حب الشباب" مرتين أو "Dermapen" ثلاث مرات)، ضع هايلايت على الذكر الأول فقط وتجنب تماماً تكرار الهايلايت لنفس المصطلح في أي موضع لاحق!
2. **هاي لايت على كل بوينت بدون استثناء:** كل مصطلح أو تخصص أو عرض أو إجراء يُذكر يجب عمل هايلايت عليه فوراً بغض النظر عن المسافة الزمنية بينه وبين الهايلايت السابق. حتى لو في بوينتين مابين ثانية — الاتنين يتعملهم هاي لايت.
3. أرجع JSON فقط بدون أي نصوص خارج التنسيق:
{
  "hook": { "time": 0.0, "word": "هوك البداية", "text": "نص الهوك" },
  "highlights": [
    { "time": 4.20, "word": "آثار حب الشباب", "full_phrase": "علاج آثار حب الشباب", "category": "عرض/مشكلة", "reason": "مشكلة جلدية رئيسية" },
    { "time": 9.15, "word": "Dermapen", "full_phrase": "باستخدام تقنية الـ Dermapen", "category": "تقنية/علاج", "reason": "إجراء طبي تخصصي" },
    { "time": 15.40, "word": "Collagen", "full_phrase": "لتحفيز إنتاج الـ Collagen", "category": "مادة فعالة", "reason": "مادة علاجية جوهرية" }
  ]
}`;

    var userPrompt = `إليك تفريغ الحوار الكامل بالتايم كود بالمللي ثانية:\n\n` + timelineText + `\n\nحلل الحوار واستخرج الهوك ونقاط القوة والتخصصات والأعراض الذكية بنظام JSON الصارم مع تطبيق قاعدة عدم التكرار.`;

    var requestBody = {
        contents: [
            {
                role: 'user',
                parts: [
                    { text: systemPrompt + '\n\n' + userPrompt }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.1,
            topP: 0.95,
            responseMimeType: 'application/json'
        }
    };

    try {
        var rawResponse = await _callGeminiWithFallback(requestBody, apiKey, 'gemini-2.5-flash', statusCallback);
        var parsed = JSON.parse(rawResponse);
        
        // Post-filter to strictly guarantee zero duplicate highlight terms
        var seenWords = {};
        var uniqueHighlights = [];
        var hlList = parsed.highlights || [];
        for (var i = 0; i < hlList.length; i++) {
            var normWord = (hlList[i].word || '').toLowerCase().trim().replace(/^(ال|الـ)/, '');
            if (normWord && !seenWords[normWord]) {
                seenWords[normWord] = true;
                uniqueHighlights.push(hlList[i]);
            }
        }
        parsed.highlights = uniqueHighlights;

        console.log('[Gemini AnyheroesproMaster 2] Specialty highlights extracted (unique):', parsed);
        return parsed;
    } catch (err) {
        if (_isAnyheroesproAbortError(err)) {
            throw _makeAnyheroesproAbortError();
        }
        console.warn('[Gemini AnyheroesproMaster 2] AI Analysis fallback:', err.message);
        
        // Intelligent Local Fallback with Anti-Duplicate & Spacing Rules
        var fallbackHighlights = [];
        var lastTime = -10;
        var hookObj = (captions.length > 0) ? { time: Math.round((captions[0].start || 0) * 1000) / 1000, word: captions[0].text, text: captions[0].text } : null;

        var specialtyKeywords = [
            'حب الشباب', 'آثار حب الشباب', 'التصبغات', 'تصبغات', 'الخطوط الرفيعة', 'المسام الواسعة', 'مسام واسعة', 'المسام',
            'الهالات السوداء', 'الهالات', 'تساقط الشعر', 'الندبات', 'ندبات', 'الترهلات', 'ترهلات', 'الشعر الزائد', 'تحفيز الشعر العكسي',
            'ديرمابن', 'dermapen', 'كولاجين', 'collagen', 'بوتوكس', 'botox', 'فيلر', 'filler', 'بروفايلو', 'profhilo',
            'هيدرافيشل', 'hydrafacial', 'سكين بوستر', 'skin booster', 'بيلينج', 'peeling', 'ليزر', 'laser',
            'patient selection', 'skin type', 'air walker', 'cat-cam', 'prosthesis', 'socket', 'فلات فوت', 'خشونة الركبة'
        ];

        var seenTerms = {};

        for (var ci = 0; ci < captions.length; ci++) {
            var c = captions[ci];
            var cTime = Math.round((c.start || 0) * 1000) / 1000;
            var textLower = (c.text || '').toLowerCase();

            if (true) {
                for (var k = 0; k < specialtyKeywords.length; k++) {
                    var kw = specialtyKeywords[k];
                    if (textLower.indexOf(kw) !== -1 && !seenTerms[kw]) {
                        seenTerms[kw] = true;
                        fallbackHighlights.push({
                            time: cTime,
                            word: kw,
                            full_phrase: c.text,
                            category: 'تخصص/عرض',
                            reason: 'مصطلح تخصصي/طبي مستخرج محلياً'
                        });
                        lastTime = cTime;
                        break;
                    }
                }
            }
        }

        return {
            hook: hookObj,
            highlights: fallbackHighlights
        };
    }
}

/**
 * anyheroespro MASTER 3: The Elite 4,000 Creative Experts Suite (1000 Directors + 1000 Editors + 1000 Screenwriters + 1000 Creators)
 * 1. Generates the 10-Point Complete Directing & Production Blueprint:
 *    [1] Creative core idea & marketing angle (الفكرة الإبداعية الأساسية والزاوية التسويقية)
 *    [2] Target audience, video goal & emotional arc (الجمهور المستهدف وهدف الفيديو والشعور المطلوب)
 *    [3] Top 3 viral visual hooks with psychology rationale (أفضل 3 هوكات مع الفكرة البصرية وسبب الفعالية)
 *    [4] Full script breakdown: dialogue, on-screen text, CTA (السيناريو الكامل للحوار ونصوص الشاشة وCTA)
 *    [5] Second-by-second scene table (جدول تقسيم المشاهد ثانية بثانية: الوقت، المشهد، الحوار/VO، نصوص الشاشة، الهدف الدرامي)
 *    [6] Directing & cinematography rules: shots, angles, push-in/pull-out, 24-85mm, lighting (تعليمات التصوير والإخراج)
 *    [7] Editing blueprint: Pacing (1-3s cuts/zooms), Jump cuts, B-roll, SFX Whoosh/Click/Impact, Music (خطة المونتاج)
 *    [8] Dynamic subtitles styling, safe zones, keyword coloring (نصوص الشاشة والترجمة الملونة)
 *    [9] 3 viral cover titles < 6 words for highest CTR (عنوان الغلاف: 3 خيارات قوية أقل من 6 كلمات)
 *    [10] Social captions, CTA, balanced hashtags for Reels/Shorts/TikTok (الكابشن وCTA والهاشتاغات المتوازنة)
 * 2. Strict Zero Hallucination: Temperature 0.0, 100% spoken fidelity, Egyptian colloquial, English Latin characters.
 * 3. Builds keywordHits for Premiere Pro timeline cuts, zooms (Push-in 85% / Pull-out 60%), flashes, and SFX.
 */
async function extractAnyheroesproMaster3HighlightsWithGemini(captions, apiKey, statusCallback) {
    if (!captions || captions.length === 0) {
        return { hook: null, highlights: [], production_plan_10: null };
    }

    if (statusCallback) statusCallback('🚀 [anyheroespro Master 3] انعقاد تيم النخبة الـ 4000 خبير لصياغة خطة الإنتاج الكاملة (10 محاور) وهندسة الريتشن...');

    var timelineText = captions.map(function(c, idx) {
        return '[' + (c.start || 0).toFixed(2) + 's - ' + (c.end || 0).toFixed(2) + 's] ' + (c.text || '');
    }).join('\n');

    var systemPrompt = `أنت تمثل نخبة متكاملة من 4000 خبير عالمي يتعاونون كفريق عمل موحد (1000 مخرج إبداعي عالمي + 1000 كبير مونتيرين محترفين + 1000 كاتب سيناريو وحوار عبقري + 1000 صانع محتوى ريلز وشورتس وتيك توك فيروسي).
أنت تعمل كمحرك [anyheroespro Master 3: Elite 4000 Production Suite].
مهمتك: قراءة وفهم الحوار المنطوق بالكامل، وصناعة خطة إخراج وإنتاج ومونتاج متكاملة وشاملة 100% لفيديو ريلز عمودي 9:16 فائق الجاذبية والريتنشن، مع تفصيل المحاور الـ 10 الإلزامية بدقة متناهية وبدون هلوسة (100% مستندة على ما قيل فعلياً):

المحاور الـ 10 الإلزامية:
1. 💡 الفكرة الإبداعية الأساسية والزاوية التسويقية (Creative Concept & Marketing Angle)
2. 🎯 الجمهور المستهدف وهدف الفيديو والشعور المطلوب (Target Audience, Goal & Emotional Arc)
3. 🪝 أفضل 3 هوكات بصرية وسيكولوجية (مع الفكرة البصرية المصاحبة، السبب النفسي لفعاليتها، وتحديد الهوك الأقوى strongest: true)
4. ✍️ السيناريو الكامل للحوار ونصوص الشاشة وCTA (Full Script with Dialogue, On-Screen Text & Call to Action)
5. ⏱️ جدول تقسيم المشاهد ثانية بثانية (الوقت، وصف المشهد، الحوار المنطوق، نصوص الشاشة، الهدف الدرامي)
6. 🎥 تعليمات التصوير والإخراج (نوع اللقطات CU/Wide، حركة الكاميرا Push-in/Pull-out، العدسات 24-85mm، الإضاءة والديكور)
7. ✂️ خطة المونتاج وهندسة الريتشن (سرعة الإيقاع، Cut سريع كل 1-3 ثوانٍ، زووم Push 85% / Pull 60%، مقترحات B-roll، المؤثرات الصوتية Whoosh / Click / Impact)
8. 📝 نصوص الشاشة والترجمة الملونة (خط 64، أخضر #0E6640 للكلمات العادية، برتقالي #FD7D00 أو ذهبي #FFB800 للكلمات المفتاحية، ومراعاة الـ Safe Zone 9:16)
9. 🖼️ عنوان الغلاف (3 خيارات قوية جداً أقل من 6 كلمات تحقق أعلى CTR)
10. 📱 الكابشن وCTA والهاشتاغات المتوازنة (منصات Instagram Reels, TikTok, YouTube Shorts)

بالإضافة إلى استخراج نقاط المونتاج المباشرة للتايم لاين (Timeline Hits & Zooms & SFX):
- hook: { time: 0.0, word: "أقوى كلمة في الهوك", text: "نص الهوك الكامل" }
- highlights: مصفوفة بالضربات الزمنية (time, word, full_phrase, action: "zoom_in_85" أو "zoom_out_60", sfx: "whoosh" أو "click" أو "impact", category, reason).
- إيقاع الهايلايت والزووم: يجب أن يكون هناك ضربة زووم أو حركة بصرية كل 1 إلى 3 ثوانٍ على التايم لاين لمنع أي ملل!

أرجع JSON فقط بالصيغة:
{
  "production_plan_10": {
    "creative_angle": "شرح الفكرة الإبداعية والزاوية التسويقية الفريدة",
    "target_audience_goal": "الجمهور المستهدف بالتفصيل، الهدف المرجو، والتحول الشعوري",
    "top_3_hooks": [
      { "id": 1, "title": "هوك الفضول والصدمة 👑", "spoken_text": "...", "visual_idea": "...", "why_effective": "...", "strongest": true },
      { "id": 2, "title": "هوك النتيجة والتحول 💡", "spoken_text": "...", "visual_idea": "...", "why_effective": "...", "strongest": false },
      { "id": 3, "title": "هوك التحدي المباشر ⚡", "spoken_text": "...", "visual_idea": "...", "why_effective": "...", "strongest": false }
    ],
    "full_script_cta": "نص السيناريو المتكامل الموزع بين الحوار ونصوص الشاشة والدعوة للإجراء",
    "second_by_second_scenes": [
      { "time_range": "00:00 - 00:03", "scene_visual": "...", "dialogue_vo": "...", "on_screen_text": "...", "dramatic_goal": "..." }
    ],
    "directing_cinematography": {
      "shot_types": "MCU, Close-up, Wide",
      "camera_movement": "Push-in على الكلمات القوية، Pull-out عند استعراض النتائج",
      "lenses": "35mm للقطات المتوسطة، 85mm للبورتريه والتركيز العاطفي",
      "lighting_mood": "إضاءة ناعمة احترافية Three-point lighting مع توريد البشرة",
      "props_decor": "خلفية أنيقة معبرة عن التخصص الطبي أو المهني"
    },
    "editing_blueprint": {
      "pacing": "إيقاع فيروسي فائق السرعة، تبديل بصري كل 1-3 ثوانٍ",
      "cuts_rhythm": "Jump cuts على الوقفات، قطع على الإيقاع الصوتي",
      "zooms_dynamic": "تناوب بين Push-in 85% و Pull-out 60%",
      "b_roll_suggestions": "لقطات B-roll توضيحية للإجراءات والأجهزة والنتائج",
      "sound_design_sfx": "Whoosh عند الانتقالات السريعة، Click/Pop عند ظهور الكلمات المفتاحية، Impact عند الهوك والقفلة",
      "music_style": "موسيقى إيقاعية حديثة هادئة خلف الحوار (Track A3 عند -22dB)"
    },
    "subtitles_style": {
      "font_size": 64,
      "colors": "أبيض #FFFFFF، خلفية خضراء #0E6640 للكلمات العادية، وخلفية برتقالية #FD7D00 للهايلايت المفتاحي",
      "safe_zone": "هوامش 15% من الأعلى والأسفل لضمان عدم تغطية أزرار تيك توك وريلز"
    },
    "cover_titles": [
      "العنوان الأول (أقل من 6 كلمات)",
      "العنوان الثاني (أقل من 6 كلمات)",
      "العنوان الثالث (أقل من 6 كلمات)"
    ],
    "caption_and_hashtags": {
      "caption": "نص الكابشن الجذاب والمشوق للمنشور",
      "cta": "الدعوة للتفاعل، التعليقات، أو الحجز والاستشارة",
      "hashtags": "#ريلز #طب #تجميل #تيك_توك #شورتس #اكسبلور"
    }
  },
  "hook": { "time": 0.0, "word": "الكلمة الأولى", "text": "نص الهوك" },
  "highlights": [
    { "time": 2.5, "word": "مصطلح مفتاحي", "full_phrase": "الجملة الكاملة", "action": "zoom_in_85", "sfx": "whoosh", "category": "هوك/تخصص", "reason": "نقطة جذب بصرية" }
  ]
}`;

    var userPrompt = `إليك تفريغ الحوار الكامل بالتايم كود بالمللي ثانية:\n\n` + timelineText + `\n\nحلل الحوار كفريق الـ 4000 خبير وأنتج خطة الإنتاج الكاملة الـ 10 محاور وضربات المونتاج بالـ JSON الصارم.`;

    var requestBody = {
        contents: [
            {
                role: 'user',
                parts: [
                    { text: systemPrompt + '\n\n' + userPrompt }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.0,
            responseMimeType: 'application/json'
        }
    };

    try {
        var rawResponse = await _callGeminiWithFallback(requestBody, apiKey, 'gemini-2.5-pro', statusCallback);
        var cleanJson = (rawResponse || '').trim();
        if (cleanJson.indexOf('```') !== -1) {
            cleanJson = cleanJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        }
        var firstBrace = cleanJson.indexOf('{');
        var lastBrace = cleanJson.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            cleanJson = cleanJson.substring(firstBrace, lastBrace + 1);
        }

        var parsed = JSON.parse(cleanJson);
        console.log('[Gemini AnyheroesproMaster 3] 10-Point Blueprint Generated:', parsed);

        if (!parsed.highlights) parsed.highlights = [];
        if (!parsed.hook && captions.length > 0) {
            parsed.hook = {
                time: Math.round((captions[0].start || 0) * 1000) / 1000,
                word: captions[0].text,
                text: captions[0].text
            };
        }

        // Ensure alternating zoom hits every 1.5 - 3.0 seconds for high viral retention
        var finalHits = [];
        var seenTimes = {};
        for (var i = 0; i < parsed.highlights.length; i++) {
            var h = parsed.highlights[i];
            var ht = Math.round((h.time || 0) * 10) / 10;
            if (!seenTimes[ht]) {
                seenTimes[ht] = true;
                finalHits.push(h);
            }
        }

        // Fill gaps if distance between hits > 3.5s
        if (captions.length > 0) {
            var lastHitTime = parsed.hook ? parsed.hook.time : 0;
            for (var ci = 0; ci < captions.length; ci++) {
                var cp = captions[ci];
                var cStart = cp.start || 0;
                if (cStart - lastHitTime >= 2.5 && !seenTimes[Math.round(cStart * 10) / 10]) {
                    seenTimes[Math.round(cStart * 10) / 10] = true;
                    var isZoomIn = (finalHits.length % 2 === 0);
                    finalHits.push({
                        time: Math.round(cStart * 1000) / 1000,
                        word: (cp.text || '').split(' ')[0] || 'FX',
                        full_phrase: cp.text || '',
                        action: isZoomIn ? 'zoom_in_85' : 'zoom_out_60',
                        sfx: (finalHits.length % 3 === 0) ? 'whoosh' : ((finalHits.length % 3 === 1) ? 'click' : 'impact'),
                        category: 'إيقاع ريتنشن كل 1-3 ثوانٍ',
                        reason: 'تغيير بصري للحفاظ على انتباه المشاهد'
                    });
                    lastHitTime = cStart;
                }
            }
        }

        finalHits.sort(function(a, b) { return (a.time || 0) - (b.time || 0); });
        parsed.highlights = finalHits;

        return parsed;
    } catch (err) {
        if (window._anyheroesproAbortRequested) {
            throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
        }
        console.warn('[Gemini AnyheroesproMaster 3] AI Analysis fallback:', err.message);

        // Intelligent Local Fallback for 10-Point Blueprint & Timeline Hits
        var fallbackHighlights = [];
        var hookObj = (captions.length > 0) ? {
            time: Math.round((captions[0].start || 0) * 1000) / 1000,
            word: captions[0].text,
            text: captions[0].text
        } : { time: 0, word: 'Hook', text: 'هوك الافتتاح' };

        var scenes = [];
        var totalDur = captions.length > 0 ? (captions[captions.length - 1].end || 30) : 30;
        var stepSec = Math.max(2.5, Math.min(4.0, totalDur / Math.max(4, Math.floor(captions.length / 3))));

        for (var t = 0; t < totalDur; t += stepSec) {
            var tEnd = Math.min(totalDur, t + stepSec);
            var isZoomIn = (fallbackHighlights.length % 2 === 0);
            var matchingCaps = captions.filter(function(c) { return (c.start >= t && c.start < tEnd); });
            var segText = matchingCaps.map(function(c) { return c.text; }).join(' ') || 'مشهد توضيحي وحواري';

            fallbackHighlights.push({
                time: Math.round(t * 1000) / 1000,
                word: (segText.split(' ')[0] || 'مشهد'),
                full_phrase: segText,
                action: isZoomIn ? 'zoom_in_85' : 'zoom_out_60',
                sfx: (fallbackHighlights.length % 3 === 0) ? 'whoosh' : ((fallbackHighlights.length % 3 === 1) ? 'click' : 'impact'),
                category: 'نخبة الـ 4000 خبير',
                reason: 'إيقاع ريتنشن متسارع كل 1-3 ثوانٍ'
            });

            scenes.push({
                time_range: t.toFixed(1) + 's - ' + tEnd.toFixed(1) + 's',
                scene_visual: isZoomIn ? 'لقطة قريبة مكبرة (Push-in 85%) على المتحدث لزيادة التركيز' : 'لقطة واسعة متزنة (Pull-out 60%) تظهر لغة الجسد والمحيط',
                dialogue_vo: segText,
                on_screen_text: segText.split(' ').slice(0, 4).join(' '),
                dramatic_goal: (t === 0) ? 'خطف الانتباه في أول ثوانٍ وتأسيس الفضول' : ((tEnd >= totalDur - 3) ? 'الدعوة الصريحة لاتخاذ إجراء CTA' : 'عرض الحل الطبي والتفاصيل المقنعة')
            });
        }

        var fullScript = captions.map(function(c) { return c.text; }).join(' ');
        var firstTopic = captions[0] ? captions[0].text.replace(/[؟?!.]/g, '') : 'موضوع الفيديو';

        return {
            hook: hookObj,
            highlights: fallbackHighlights,
            production_plan_10: {
                creative_angle: 'تحويل الحديث العفوي إلى ريلز فيروسي عالي القيمة يجمع بين المشكلة والحل العملي والمصداقية العالية.',
                target_audience_goal: 'الجمهور المهتم بالموضوع الطبي والتجميلي والصحي، بهدف بناء الثقة وتحفيز الاستشارة والتفاعل.',
                top_3_hooks: [
                  { id: 1, title: 'هوك الفضول والصدمة 👑', spoken_text: (hookObj.text || firstTopic), visual_idea: 'Close-Up فوري مع Push-in وزوم 85% وفلاش بصري سريع', why_effective: 'يوقف السكرول فوراً بإثارة تساؤل حاسم يمس حاجة المشاهد', strongest: true },
                  { id: 2, title: 'هوك النتيجة والتحول 💡', spoken_text: 'شوف النتيجة والفرق اللي حصل في أسرع وقت...', visual_idea: 'استعراض النتيجة مباشرة قبل وبعد أو كشف سريع للمعلومة', why_effective: 'يحفز المشاهد على متابعة الفيديو لمعرفة الكيفية', strongest: false },
                  { id: 3, title: 'هوك التحدي المباشر ⚡', spoken_text: 'معظم الناس فاكرة إن الحل كذا... لكن الحقيقة مختلفة تماماً!', visual_idea: 'تحديق مباشر في الكاميرا مع نص شاشة عريض عالي التباين', why_effective: 'يكسر الخرافات الشائعة ويؤسس لمصداقية المتحدث', strongest: false }
                ],
                full_script_cta: fullScript + '\n\n[CTA]: اكتب سؤالك في الكومنتات وهنرد عليك فوراً، أو احجز استشارتك عبر الرسائل!',
                second_by_second_scenes: scenes,
                directing_cinematography: {
                  shot_types: 'تنويع بين لقطات الصدر (MCU) ولقطات مقربة (CU) ولقطات واسعة (Wide)',
                  camera_movement: 'Push-in ديناميكي على العبارات المهمة و Pull-out تدريجي عند الخاتمة',
                  lenses: 'عدسات 35mm للوضوح العام و 85mm للعزل السينمائي المريح',
                  lighting_mood: 'إضاءة سينمائية ثلاثية ناعمة مع Key Light موجه ولمسة إضاءة خلفية Rim Light',
                  props_decor: 'بيئة عمل أنيقة ومرتبة تعكس الاحتراف والمصداقية'
                },
                editing_blueprint: {
                  pacing: 'إيقاع ريلز وشورتس سريع، تغيير زاوية أو حركة كل 1-3 ثوانٍ',
                  cuts_rhythm: 'Jump cuts نظيفة تحذف الوقفات والسكتات بنسبة 100%',
                  zooms_dynamic: 'تناوب مستمر بين زووم 85% وقاعدة 60% لإثارة المشاهدة',
                  b_roll_suggestions: 'إدراج لقطات داعمة للأجهزة أو الحالات أو الرسوم التوضيحية',
                  sound_design_sfx: 'Whoosh عند كل تقطيع وزووم، Click عند النصوص البارزة، Impact عند الهوك والقفلة',
                  music_style: 'موسيقى خلفية متوازنة على التراك A3 بمستوى صوتي -22dB'
                },
                subtitles_style: {
                  font_size: 64,
                  colors: 'لون أبيض #FFFFFF، خلفية خضراء #0E6640 للكلمات العادية، برتقالية #FD7D00 للكلمات المفتاحية',
                  safe_zone: 'مراعاة المساحة الآمنة العمودية 9:16 بعيداً عن أزرار المنصات'
                },
                cover_titles: [
                  (firstTopic.split(' ').slice(0, 5).join(' ') || 'أهم معلومة لازم تعرفها'),
                  'السر الحقيقي وراء النتيجة',
                  'حل نهائي في خطوات بسيطة'
                ],
                caption_and_hashtags: {
                  caption: 'كل التفاصيل اللي محتاج تعرفها مشروحة في الفيديو بالكامل! شاركنا رأيك في التعليقات 💬',
                  cta: 'احفظ الفيديو عشان ترجعله وقت ما تحتاجه، واكتبلنا استفسارك 📥',
                  hashtags: '#ريلز #نصائح_طبية #صحة #تجميل #اكسبلور #تيك_توك #شورتس'
                }
            }
        };
    }
}

/**
 * GAP HEALER: Intelligent Parallel Gap Analysis via Gemini
 * Scans gaps between captions for omitted medical/technical terms
 */
async function healCaptionGaps(captions, apiKey, statusCallback) {
    if (!captions || captions.length < 3) return captions;

    var totalDuration = captions[captions.length - 1].end || 30;
    var minuteCount = Math.max(1, Math.ceil(totalDuration / 60));
    var chunkCount = minuteCount * 10;
    var chunkDuration = totalDuration / chunkCount;

    var gaps = [];
    for (var gi = 1; gi < captions.length; gi++) {
        var gapStart = captions[gi - 1].end || 0;
        var gapEnd = captions[gi].start || 0;
        var gapSize = gapEnd - gapStart;
        if (gapSize >= 0.3) {
            gaps.push({
                index: gi,
                start: gapStart,
                end: gapEnd,
                duration: gapSize,
                before: captions[gi - 1].text || '',
                after: captions[gi].text || ''
            });
        }
    }

    if (gaps.length === 0) {
        if (statusCallback) statusCallback('✅ لا توجد فجوات في الكابشن تحتاج معالجة.');
        return captions;
    }

    if (statusCallback) statusCallback('🔍 [Gap Healer] تم اكتشاف ' + gaps.length + ' فجوة في الكابشن. جاري التحليل بالتوازي مع Gemini...');

    var chunkSize = Math.max(1, Math.ceil(gaps.length / Math.min(chunkCount, 10)));
    var chunks = [];
    for (var ci = 0; ci < gaps.length; ci += chunkSize) {
        chunks.push(gaps.slice(ci, ci + chunkSize));
    }

    var healPromises = chunks.map(function(chunkGaps, chunkIdx) {
        var gapDescriptions = chunkGaps.map(function(g, idx) {
            return '[GAP_' + idx + '] gap=' + g.duration.toFixed(2) + 's between "' + g.before + '" (ends at ' + g.start.toFixed(2) + 's) and "' + g.after + '" (starts at ' + g.end.toFixed(2) + 's)';
        }).join('\n');

        var healPrompt = 'أنت خبير لغوي ثنائي اللغة (عربي/إنجليزي) متخصص في تحليل المحتوى الطبي والتسويقي.\n\n' +
            'المهمة: تحليل الفجوات التالية في تفريغ كابشن فيديو عربي. في كل فجوة، حدد هل من المحتمل أن المتحدث نطق كلمة أو مصطلح إنجليزي لم يلتقطه نظام التفريغ الآلي.\n\n' +
            'قواعد صارمة:\n' +
            '1. إذا كان السياق قبل وبعد الفجوة يشير لمصطلح إنجليزي طبي/تقني/تسويقي محتمل، اكتبه بالإنجليزي الصحيح.\n' +
            '2. إذا كانت الفجوة مجرد سكتة أو تنفس، اكتب "SILENCE".\n' +
            '3. لا تخترع كلمات غير منطقية في السياق.\n\n' +
            'الفجوات:\n' + gapDescriptions + '\n\n' +
            'أرجع JSON فقط: { "healed_gaps": [ { "gap_id": 0, "prediction": "Patient Selection" أو "SILENCE", "confidence": 0.9 } ] }';

        var requestBody = {
            contents: [{ role: 'user', parts: [{ text: healPrompt }] }],
            generationConfig: { temperature: 0.05, responseMimeType: 'application/json' }
        };

        return _callGeminiWithFallback(requestBody, apiKey, 'gemini-2.5-flash', null)
            .then(function(rawResp) {
                try {
                    var parsed = JSON.parse(rawResp);
                    return { chunkIdx: chunkIdx, gaps: chunkGaps, healed: parsed.healed_gaps || [] };
                } catch(e) {
                    return { chunkIdx: chunkIdx, gaps: chunkGaps, healed: [] };
                }
            })
            .catch(function(err) {
                console.warn('[Gap Healer] Chunk ' + chunkIdx + ' failed:', err.message);
                return { chunkIdx: chunkIdx, gaps: chunkGaps, healed: [] };
            });
    });

    var results = await Promise.all(healPromises);

    var insertions = [];
    for (var ri = 0; ri < results.length; ri++) {
        var result = results[ri];
        for (var hi = 0; hi < result.healed.length; hi++) {
            var heal = result.healed[hi];
            var gapIdx = heal.gap_id;
            if (gapIdx >= 0 && gapIdx < result.gaps.length && heal.prediction && heal.prediction !== 'SILENCE' && heal.confidence >= 0.6) {
                var originalGap = result.gaps[gapIdx];
                insertions.push({
                    insertBefore: originalGap.index,
                    caption: {
                        id: 9000 + insertions.length,
                        text: heal.prediction,
                        word: heal.prediction,
                        start: originalGap.start,
                        end: originalGap.end,
                        confidence: heal.confidence,
                        healed: true
                    }
                });
            }
        }
    }

    if (insertions.length === 0) {
        if (statusCallback) statusCallback('✅ [Gap Healer] لم يتم اكتشاف مصطلحات مفقودة في الفجوات.');
        return captions;
    }

    insertions.sort(function(a, b) { return b.insertBefore - a.insertBefore; });
    var healedCaptions = captions.slice();
    for (var ii = 0; ii < insertions.length; ii++) {
        healedCaptions.splice(insertions[ii].insertBefore, 0, insertions[ii].caption);
    }

    if (statusCallback) statusCallback('✅ [Gap Healer] تم ترميم ' + insertions.length + ' مصطلح مفقود في الكابشن بنجاح!');
    console.log('[Gap Healer] Healed ' + insertions.length + ' gaps:', insertions.map(function(ins) { return ins.caption.text; }));

    return healedCaptions;
}

/**
 * Context Brain: analyzeStoryStructure(captions, apiKey, statusCallback, options)
 * Deep structural narrative breakdown identifying:
 * - Narrative Arc & Emotional Hooks (Problem ➔ Agitation ➔ Solution ➔ CTA)
 * - Thematic / Clinical Beats
 * - Viral Hook Proposals with specific psychological triggers
 * - Pacing & rhythm recommendations based on Director Persona and Narrative Style
 */
async function analyzeStoryStructure(captions, apiKey, statusCallback, options) {
    if (!captions || captions.length === 0) {
        throw new Error('لا يوجد تفريغ كابشن للتحليل السردي');
    }

    if (statusCallback) statusCallback('🧠 [Context Brain] جاري تحليل البنية السردية وقوس التشويق الدرامي بـ Gemini...');

    var opts = options || {};
    var storyStyle = opts.storyStyle || 'ultimate_creative_team';
    var persona = opts.persona || 'ultimate_world_director';

    var rawText = captions.map(function(c) {
        return (c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
    }).filter(Boolean).join(' ');

    var prompt = `أنت الخبير العالمي في تحليل البنية السردية وهندسة القصص والريلز (Story Structure Architect & Context Brain).
المهمة: قم بتحليل الحوار التالي تحليلاً سردياً سينمائياً عميقاً وفق هوية المخرج [${persona}] وأسلوب السرد [${storyStyle}]:

نص الحوار الكامل:
"${rawText.substring(0, 3500)}"

قواعد التحليل:
1. استخرج البنية السردية المتكاملة: الهوك الخاطف ➔ عرض المشكلة/الألم ➔ الحل والتحول الطبي ➔ رسالة الختام وCTA.
2. حدد مقترحات الهوك الفيروسي (Viral Hooks): سؤال صادم، نتيجة غير متوقعة، أو تحدي مباشر.
3. حدد توصيات سرعة الإيقاع وتوزيع الزووم.

أرجع JSON فقط بالصيغة:
{
  "story_headline": "عنوان أو مانشيت صحفي ودرامي جذاب",
  "narrative_arc": {
    "hook_moment": "أقوى لحظة إثارة في النص",
    "problem_exposition": "المشكلة الجوهرية أو الألم الأساسي",
    "climax_solution": "الحل المبتكر أو التحول الطبي/الإنساني",
    "call_to_action": "الهدف أو الرسالة الختامية"
  },
  "viral_hook_proposals": [
    { "type": "shock_question", "hook_text": "سؤال صادم مستخرج من النص", "target_seconds": "4.0s" },
    { "type": "astonishing_result", "hook_text": "نتيجة مبهرة مستخرجة من النص", "target_seconds": "4.5s" },
    { "type": "provocative_challenge", "hook_text": "تحدي ذكي ومثير للجدل", "target_seconds": "3.8s" }
  ],
  "pacing_recommendation": {
    "tempo": "fast | steady | dramatic",
    "average_scene_duration": "3.5s",
    "zoom_frequency_seconds": 8
  }
}`;

    var requestBody = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
    };

    var rawResponse = await _callGeminiWithFallback(requestBody, apiKey, 'gemini-2.5-pro', statusCallback);
    try {
        return JSON.parse(rawResponse);
    } catch(e) {
        return { error: 'Failed to parse JSON', raw: rawResponse };
    }
}

/**
 * 🗺️ MACRO CONTEXT ROADMAP ENGINE
 * Builds a complete comprehensive roadmap of the entire speech and captions before editing.
 * Guarantees zero dropped words and deep context understanding across all timeline cuts.
 */
function buildMacroContextRoadmap(captions, sentences) {
    var totalWords = 0;
    var fullSpokenWords = [];
    var detectedEntities = [];

    for (var i = 0; i < (captions || []).length; i++) {
        var c = captions[i];
        var txt = (c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
        if (!txt) continue;
        fullSpokenWords.push(txt);
        totalWords += txt.split(/\s+/).filter(Boolean).length;
        if (typeof _isProtectedCompound === 'function' && _isProtectedCompound(txt, c.important)) {
            detectedEntities.push(txt);
        }
    }

    var milestones = (sentences || []).map(function(s, idx) {
        return {
            index: idx,
            timeRange: (s.start ? s.start.toFixed(1) : '0.0') + 's - ' + (s.end ? s.end.toFixed(1) : '0.0') + 's',
            sentenceText: s.text || ''
        };
    });

    var uniqueEntities = Array.from(new Set(detectedEntities));

    return {
        totalWords: totalWords,
        fullSpokenTranscript: fullSpokenWords.join(' '),
        totalDuration: captions && captions.length > 0 && captions[captions.length - 1] ? (captions[captions.length - 1].end || 0) : 0,
        milestones: milestones,
        keyEntities: uniqueEntities
    };
}

/**
 * SUPER anyheroespro: World-Class Thematic Storyline & Directing Engine
 * 1. Groups dialogue into complete, natural spoken sentences (No mid-sentence chops).
 * 2. Structures the story into coherent Thematic Narrative Blocks:
 *    [Hook] ➔ [Context & Trust] ➔ [Medical / Core Solutions] ➔ [Technology & Training] ➔ [CTA]
 * 3. Removes true stutters, false starts, and duplicate takes while maintaining perfect sentence flow.
 * 4. Produces a 100% intelligible, broadcast-grade master script with ZERO hallucinated words.
 */
// ═══════════════════════════════════════════════════════════════
// SUPER anyheroespro — MATHEMATICAL TARGET-DURATION ENGINE
// Ladder of story windows derived from the real video length, speech-time stats,
// and the prompt/budget directive used by the storyline director.
// ═══════════════════════════════════════════════════════════════
function _anyheroesproDurationLadder(limitSec) {
    var L = [[20, 30], [30, 60], [60, 120], [120, 180], [180, 240], [240, 300]];
    var m;
    for (m = 5; m < 10; m++) L.push([m * 60, (m + 1) * 60]);
    for (m = 10; m < 30; m += 5) L.push([m * 60, (m + 5) * 60]);
    for (m = 30; m < 120; m += 10) L.push([m * 60, (m + 10) * 60]);
    if (!(limitSec > 0)) return L;
    return L.filter(function (r) { return r[0] < limitSec; });
}

function _anyheroesproFormatRangeLabel(mn, mx) {
    function minsWord(v) { return (v <= 2 || v > 10) ? ' دقيقة' : ' دقائق'; }
    function r1(v) { return Math.round(v * 10) / 10; }
    if (mx < 60) return mn + ' - ' + mx + ' ثانية';
    if (mn >= 60) { var a = r1(mn / 60), b = r1(mx / 60); return a + ' - ' + b + minsWord(b); }
    return mn + ' ثانية - ' + r1(mx / 60) + minsWord(r1(mx / 60));
}

function _anyheroesproFmtDur(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function _anyheroesproParseTargetDuration(v) {
    if (!v || v === 'full_cleaned' || v === 'full') return null;
    var s = String(v);
    var m = /^range_(\d+(?:\.\d+)?)_(\d+(?:\.\d+)?)$/.exec(s) || /^(\d+)_(\d+)s$/.exec(s);
    if (!m) return null;
    var mn = parseFloat(m[1]), mx = parseFloat(m[2]);
    if (!(mx > 0) || mx <= mn) return null;
    return { id: s, min: mn, max: mx, label: _anyheroesproFormatRangeLabel(mn, mx) };
}

// Speech-time statistics: union of caption intervals (gaps <= 0.35s merged) = duration after silence removal.
function _anyheroesproComputeSpeechStats(captions) {
    var ivs = [], words = 0, maxEnd = 0;
    (captions || []).forEach(function (c) {
        if (!c) return;
        var s = parseFloat(c.start) || 0, e = parseFloat(c.end) || 0;
        if (e > s) ivs.push([s, e]);
        if (e > maxEnd) maxEnd = e;
        var t = String(c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
        if (t) words += t.split(/\s+/).length;
    });
    ivs.sort(function (a, b) { return a[0] - b[0]; });
    var speech = 0, cur = null;
    ivs.forEach(function (iv) {
        if (cur && iv[0] - cur[1] <= 0.35) { cur[1] = Math.max(cur[1], iv[1]); }
        else { if (cur) speech += cur[1] - cur[0]; cur = [iv[0], iv[1]]; }
    });
    if (cur) speech += cur[1] - cur[0];
    return { totalSec: maxEnd, speechSec: speech, words: words, wordsPerSec: speech > 0 ? (words / speech) : 2.3 };
}

function _anyheroesproBuildDurationDirective(range, stats) {
    stats = stats || {};
    var speech = Math.round(stats.speechSec || 0);
    var wps = Math.round((stats.wordsPerSec || 2.3) * 100) / 100;
    var storyRule = `
🧩 **قاعدة سلامة القصة (Story Integrity Rule) — إلزامية:**
- ضع في "essential_indices" أرقام الجمل التي لا تكتمل القصة أو المعلومة بدونها فقط (تعريف المتحدث/الجهة إذا كان مرجعاً لما بعده، المشكلة الرئيسية، المعلومة/المصطلح الجوهري، الحل، الأرقام والنتائج المذكورة، الخلاصة).
- لا تختر أي جملة تعتمد على سياق محذوف (ضمير أو إشارة لشيء لم يُذكر) — المشاهد يجب أن يفهم القصة كاملة بدون الأصل.
- إذا كان مجموع مدد الجمل الجوهرية أكبر من الحد الأقصى: لا تحذف أي جملة جوهرية، واكتب في "duration_fit_note" جملة احترافية قصيرة تشرح لماذا تحتاج القصة وقتاً أطول وما النقاط التي أُضيفت.`;
    if (!range) {
        return `
⏱️ **المدة المستهدفة: كامل المحتوى المنقى (Full Cleaned) — بدون حد زمني:**
- احتفظ بكل المشاهد كاملة وبتسلسل مفهوم، واحذف فقط: السكتات، الحشو الصوتي، التأتأة، البدايات المبتورة، والإعادات المتطابقة (Retakes).
- مدة الكلام الفعلي بعد إزالة السكتات ≈ ${speech} ثانية — النتيجة يجب أن تكون قريبة منها.
${storyRule}`;
    }
    var target = Math.round((range.min + range.max) / 2);
    var retention = speech > 0 ? Math.min(100, Math.round(target / speech * 100)) : null;
    var minWords = Math.floor(range.min * wps), maxWords = Math.floor(range.max * wps);
    var hookS = Math.max(3, Math.min(8, Math.round(target * 0.10)));
    var probS = Math.round(target * 0.25), coreS = Math.round(target * 0.45);
    var endS = Math.max(3, target - hookS - probS - coreS);
    var strategy = (retention === null) ? 'اختصار متوازن' :
        (retention >= 85 ? 'تنقية خفيفة: حذف الحشو والإعادات مع الإبقاء على كل المشاهد تقريباً' :
        (retention >= 55 ? 'اختصار متوازن: حذف الاستطرادات والتكرار مع الإبقاء على كل محاور القصة' :
        (retention >= 30 ? 'قصة مركزة: هوك + المشكلة + أهم المعلومات + الحل + الخاتمة' :
        'ملخص خاطف: هوك + الفكرة الجوهرية + أقوى معلومة + دعوة للتفاعل')));
    return `
⏱️ **المدة المستهدفة المحسوبة رياضياً: ${range.label} (${range.min}–${range.max} ثانية):**
- مدة الكلام الفعلي بعد إزالة السكتات ≈ ${speech} ثانية، معدل كلام المتحدث ≈ ${wps} كلمة/ثانية.
- الهدف ≈ ${target} ثانية${retention !== null ? ` (أي الاحتفاظ بحوالي ${retention}% من المحتوى)` : ''} — الاستراتيجية: ${strategy}.
- مجموع مدد الجمل المختارة في ordered_indices (من الطوابع الزمنية) يجب أن يقع بين ${range.min} و ${range.max} ثانية (ميزانية الكلمات ≈ ${minWords}–${maxWords} كلمة).
- التوزيع الدرامي للوقت: هوك ≈ ${hookS}ث ← المشكلة/السياق ≈ ${probS}ث ← المعلومات والحل ≈ ${coreS}ث ← الخلاصة والدعوة للإجراء ≈ ${endS}ث.
- الجمل المستبعدة توضع في deleted_indices بسبب "اختصار للالتزام بمدة ${range.label}".
${storyRule}`;
}

// ═══════════════════════════════════════════════════════════════
// SUPER anyheroespro — POST-PRODUCTION MARKETING PACK (Title, Story, Scenario, Dialogue, Content, Tips)
// ═══════════════════════════════════════════════════════════════
async function generateSuperAnyheroesproMarketingPack(captions, plan, apiKey, statusCallback, options) {
    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
        throw _makeAnyheroesproAbortError();
    }
    var opts = options || {};
    var caps = (captions || []).filter(function (c) { return c && String(c.text || c.word || '').trim(); });
    if (caps.length === 0) throw new Error('لا يوجد كابشن للفيديو المنتج لتوليد باقة الماركتينج');
    var stats = _anyheroesproComputeSpeechStats(caps);
    var lines = [], buf = [], bStart = null, bEnd = 0;
    for (var i = 0; i < caps.length; i++) {
        var c = caps[i];
        var t = String(c.text || c.word || '').replace(/<[^>]*>/g, '').trim();
        var s = parseFloat(c.start) || 0, e = parseFloat(c.end) || s;
        if (bStart !== null && (s - bEnd > 0.6 || buf.length >= 14)) {
            lines.push('[' + _anyheroesproFmtDur(bStart) + '] ' + buf.join(' '));
            buf = []; bStart = null;
        }
        if (bStart === null) bStart = s;
        buf.push(t); bEnd = e;
    }
    if (buf.length) lines.push('[' + _anyheroesproFmtDur(bStart) + '] ' + buf.join(' '));
    var p = plan || {};
    var prompt = `أنتم فريق نخبة عالمي متكامل: Marketing Strategist + Social Media Specialist + Senior Copywriter + Content Creator + Performance Ads Expert + مخرج وكاتب سيناريو.
المهمة: الفيديو تم إنتاجه بالفعل. اكتبوا باقة ماركتينج احترافية كاملة مبنية حصرياً على محتوى الفيديو النهائي التالي.

📌 بيانات الفيديو النهائي:
- المدة النهائية: ${_anyheroesproFmtDur(stats.totalSec)} (${Math.round(stats.totalSec)} ثانية) — ${stats.words} كلمة.
- العنوان المبدئي من المخرج: ${p.story_title || 'غير محدد'}
- رؤية المخرج: ${p.director_summary || 'غير محددة'}
- الحوار النهائي بالتوقيت:
${lines.join('\n')}

🚨 القواعد الصارمة:
1. اعتمد فقط على ما قيل فعلاً في الفيديو. ممنوع اختراع أرقام أو أسعار أو عروض أو وعود أو نتائج مضمونة أو أسماء غير مذكورة.
2. الكونتنت للسوشيال بالعامية المصرية الراقية، والمصطلحات الإنجليزية بحروف لاتينية كما هي (مثل Instagram, Laser, Orthomedics).
3. أسماء الشركات والعيادات والأطباء تُكتب كما ذُكرت تماماً وككتلة واحدة.
4. لو المحتوى طبي/صحي: التزم بأخلاقيات الإعلان الطبي (لا تشخيص، لا ضمان نتائج، الدعوة لاستشارة مختص).
5. أسلوب الكتابة: Hook قوي في أول سطر، فقرات قصيرة، إيموجي باعتدال، CTA واضح ومحدد.
6. "dialogue_script" = الحوار النهائي منقح الإملاء كما قيل (بدون إضافة كلام جديد).

🧠 الفهم قبل الكتابة (إلزامي):
- الحوار أعلاه ناتج تفريغ صوتي كلمة بكلمة، وقد يحتوي أخطاء سمعية أو تقطيع. افهم أولاً: مين المتكلم، بيتكلم عن إيه، المكان/الجهة، المشكلة، الحل، والرسالة. ثم اكتب من الفهم وليس بنسخ الكلمات.
- لو كلمة في التفريغ واضح إنها اتسمعت غلط، اكتب المقصود الصحيح حسب السياق (بدون اختراع معلومات جديدة).

✍️ السلامة اللغوية والإملائية (إلزامي لكل حرف في الرد):
- الإضافة: المضاف لا يأخذ "ال" أبداً. اكتب "مستشفى السلام الدولي" وليس "المستشفى السلام الدولي"، "مركز النور" وليس "المركز النور"، "عيادة د. أحمد" وليس "العيادة د. أحمد". ("المستشفى الدولي" صحيحة لأن "الدولي" صفة).
- الألف المقصورة والياء: "مستشفى"، "على"، "إلى"، "حتى"، "مستوى" (وليس مستشفي/علي/الي/حتي/مستوي).
- الهمزات والتاء المربوطة: "إن شاء الله"، "أفضل"، "إزاي"، "صحة"، "عيادة" (وليس انشاء الله/افضل/صحه/عياده).
- اختر التعبير الأنسب للمعنى والتسويق (مستشفى / مركز / عيادة / المكان) حسب ما يُفهم من السياق.
- راجع كل جملة ذاتياً قبل الإخراج (Self-Proofread): إملاء، نحو، ترابط، ومنطقية المعنى.

🎯 جودة المخرجات:
- "video_title": احترافي، جذاب، كرياتيف، أقل من 8 كلمات، يثير الفضول أو يعد بفائدة حقيقية من الفيديو — بدون Clickbait كاذب وبدون أخطاء.
- "title_options": 5 عناوين مختلفة الزوايا فعلاً (فضول، فائدة، سؤال، قصة، رقم/حقيقة من الفيديو) وكلها سليمة لغوياً.
- البوستات: Hook في أول سطر ← قيمة/قصة من الفيديو ← CTA منطقي. كل منصة بأسلوبها وطولها المناسب.
- "hashtags": منطقية ومرتبطة بالمحتوى فعلاً، بدون مسافات داخل الهاشتاج (استخدم _ لو محتاج)، بدون تكرار، 5-8 لكل مجموعة: arabic (عامة صحيحة الإملاء)، english (CamelCase)، niche (تخصص/مكان/جهة من الفيديو).

أرجع JSON فقط بالصيغة التالية:
{
  "video_title": "العنوان الرئيسي الأقوى (أقل من 10 كلمات)",
  "title_options": ["5 عناوين بديلة بزوايا مختلفة: فضول، فائدة، رقم، سؤال، قصة"],
  "story_summary": "ملخص القصة في 3-4 أسطر: البداية، المشكلة، الحل، الرسالة",
  "core_message": "الرسالة الأساسية في جملة واحدة",
  "target_audience": "الجمهور المستهدف بالتفصيل (من، ماذا يحتاج، ما الذي يقلقه)",
  "scenario": [ { "scene": 1, "time_range": "00:00 - 00:05", "beat": "Hook / المشكلة / المعلومة / الحل / CTA", "description": "ماذا يحدث في المشهد ولماذا", "dialogue": "الجملة المنطوقة" } ],
  "dialogue_script": "الحوار النهائي الكامل منقحاً",
  "content": {
    "instagram_reels_caption": "كابشن Instagram Reels كامل",
    "tiktok_caption": "كابشن TikTok قصير وخاطف",
    "facebook_post": "منشور Facebook كامل بقصة وتفاصيل",
    "youtube_shorts_title": "عنوان YouTube Shorts",
    "youtube_description": "وصف YouTube مع كلمات مفتاحية",
    "linkedin_post": "منشور LinkedIn احترافي",
    "whatsapp_status": "نص قصير لحالة WhatsApp أو برودكاست"
  },
  "hashtags": { "arabic": ["#..."], "english": ["#..."], "niche": ["#..."] },
  "cta_options": ["3-5 دعوات للإجراء"],
  "cover_text_options": ["3 نصوص للغلاف أقل من 5 كلمات"],
  "thumbnail_idea": "فكرة الغلاف بصرياً (اللقطة، التعبير، الألوان، مكان النص)",
  "posting_plan": { "best_platforms": "", "best_times": "أفضل أيام وأوقات النشر لجمهور مصر/الخليج", "frequency": "", "first_hour_engagement": "ماذا تفعل في أول ساعة بعد النشر" },
  "ads_targeting": { "objective": "", "audience": "", "age_range": "", "geo": "", "interests": ["..."], "budget_tip": "", "ab_test_idea": "" },
  "kpis": ["المؤشرات التي يجب متابعتها وقيمها المستهدفة"],
  "marketing_tips": ["8-10 نصائح احترافية عملية ومحددة لهذا الفيديو تحديداً"],
  "repurposing_ideas": ["أفكار لإعادة استخدام المحتوى: كاروسيل، ستوري، مقاطع أقصر، بوست نصي"],
  "compliance_notes": "ملاحظات الالتزام والمصداقية"
}`;
    // Cap scenario instruction cleanly to 6-14 macro scenes so 5-15 minute multi-speaker conferences NEVER overflow JSON output limits!
    var maxPromptLines = lines.length > 160 ? lines.slice(0, 85).concat(['... [منتصف الحوار] ...'], lines.slice(-75)) : lines;
    var activeMktModel = opts.model || (typeof _getSelectedAnyheroesproVertexModel === 'function' ? _getSelectedAnyheroesproVertexModel() : '') || 'gemini-4-argon';
    prompt = prompt.replace(lines.join('\n'), maxPromptLines.join('\n')).replace(
        '"scenario": [ { "scene": 1, "time_range": "00:00 - 00:05", "beat": "Hook / المشكلة / المعلومة / الحل / CTA", "description": "ماذا يحدث في المشهد ولماذا", "dialogue": "الجملة المنطوقة" } ],',
        '"scenario": [ { "scene": 1, "time_range": "00:00 - 00:15", "beat": "Hook / المشكلة / المعلومة / الحل / CTA", "description": "ملخص المشهد الرئيسي (لخّص الفيديو في 6 إلى 12 مشهداً رئيسياً مترابطاً فقط بدون تفكيك كلمة بكلمة)", "dialogue": "أهم جملة منطوقة في المشهد" } ],'
    );
    var requestBody = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.45,
            maxOutputTokens: 32768,
            responseMimeType: 'application/json'
        }
    };

    function _parseOrRepairMarketingPackJson(rawStr) {
        var cleanStr = String(rawStr || '').trim();
        if (!cleanStr) throw new Error('رد فارغ من النموذج');
        cleanStr = cleanStr.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        var fbIdx = cleanStr.indexOf('{');
        if (fbIdx === -1) throw new Error('لا يحتوي الرد على كائن JSON');
        cleanStr = cleanStr.substring(fbIdx);

        // Try direct parse if balanced to last '}'
        var lbIdx = cleanStr.lastIndexOf('}');
        if (lbIdx > 0) {
            var subDirect = cleanStr.substring(0, lbIdx + 1);
            try { return JSON.parse(subDirect); } catch (_) {}
            try { return JSON.parse(subDirect.replace(/,\s*([}\]])/g, '$1')); } catch (_) {}
        }

        // Sanitize unescaped control newlines inside JSON string literals, then repair truncated JSON brackets/quotes!
        var escapedControls = '';
        var inQ = false;
        var isEsc = false;
        for (var ci = 0; ci < cleanStr.length; ci++) {
            var ch = cleanStr[ci];
            if (isEsc) { escapedControls += ch; isEsc = false; continue; }
            if (ch === '\\') { escapedControls += ch; isEsc = true; continue; }
            if (ch === '"') { inQ = !inQ; escapedControls += ch; continue; }
            if (inQ && (ch === '\n' || ch === '\r' || ch === '\t')) {
                escapedControls += (ch === '\t' ? ' ' : '\\n');
                continue;
            }
            escapedControls += ch;
        }
        // If truncated mid-string or mid-key/value pair, trim trailing incomplete token before closing brackets
        var candidate = escapedControls;
        if (inQ) candidate += '"';
        candidate = candidate.replace(/,\s*"[^"]*"\s*:\s*$/, '').replace(/:\s*$/, ': ""').replace(/,\s*$/, '');
        var repaired = (typeof _repairTruncatedJson === 'function')
            ? _repairTruncatedJson(candidate)
            : candidate;
        return JSON.parse(repaired.replace(/,\s*([}\]])/g, '$1'));
    }

    if (statusCallback) statusCallback('📣 فريق الماركتينج يكتب العنوان والقصة والسيناريو والكونتنت...');
    var pack = null;
    var lastMktErr = null;
    // Attempt 1 = user-selected model; attempt 2 = fast same-family model with a compact prompt (a slow reasoning model
    // + 32K output budget could exceed the 185s socket ceiling twice and leave the Marketing Studio empty).
    var fastMktModel = opts.fastModel || ((typeof _getActiveAnyheroesproProcessingEngine === 'function' && _getActiveAnyheroesproProcessingEngine() === 'fal') ? 'google/gemini-4-argon' : activeMktModel);
    for (var mktAttempt = 1; mktAttempt <= 2; mktAttempt++) {
        try {
            var raw = await _callGeminiWithFallback(requestBody, apiKey, mktAttempt === 1 ? activeMktModel : fastMktModel, statusCallback);
            pack = _parseOrRepairMarketingPackJson(raw);
            if (pack && typeof pack === 'object') break;
        } catch (eMkt) {
            if (typeof _isAnyheroesproAbortError === 'function' && _isAnyheroesproAbortError(eMkt)) throw eMkt;
            lastMktErr = eMkt;
            console.warn('[SUPER anyheroespro Marketing] Attempt ' + mktAttempt + ' parse/call warning:', eMkt && eMkt.message);
            // On retry, request ultra-concisedialogue_script summary so output stays compact and fast
            requestBody.contents[0].parts[0].text = prompt + '\n\n⚠️ تنبيه هام: اجعل الإجابات مركزة ومختصرة وأغلق جميع أقواس الـ JSON بالكامل (لا تتجاوز 8 مشاهد في scenario).';
            requestBody.generationConfig.maxOutputTokens = 12288;
        }
    }
    var mktOffline = false;
    if (!pack || typeof pack !== 'object') {
        // Never leave the Marketing Studio broken: build a transcript-grounded pack deterministically and say so.
        console.warn('[SUPER anyheroespro Marketing] Model calls failed, using offline transcript pack:', lastMktErr && lastMktErr.message);
        if (statusCallback) statusCallback('⚠️ تعذر الاتصال بموديل الماركتينج (' + (lastMktErr ? lastMktErr.message : 'رد غير مكتمل') + ') — تم إنشاء باقة مبدئية من الحوار الفعلي، اضغط توليد مجدداً للنسخة الاحترافية.');
        pack = _anyheroesproBuildOfflineMarketingPack(lines, stats, p);
        mktOffline = true;
    }

    // Ensure all UI-expected fields exist safely even if a partial response was repaired
    var fullDialogueFallback = lines.map(function (ln) { return ln.replace(/^\[[^\]]+\]\s*/, ''); }).join(' ');
    pack.video_title = pack.video_title || p.story_title || 'فيديو احترافي مميز';
    pack.title_options = Array.isArray(pack.title_options) && pack.title_options.length > 0 ? pack.title_options : [pack.video_title];
    pack.story_summary = pack.story_summary || p.director_summary || pack.core_message || '';
    pack.core_message = pack.core_message || p.core_message || pack.video_title;
    pack.target_audience = pack.target_audience || 'الجمهور المهتم بمحتوى وتخصص الفيديو';
    pack.scenario = Array.isArray(pack.scenario) ? pack.scenario : [];
    pack.dialogue_script = pack.dialogue_script || fullDialogueFallback;
    pack.content = Object.assign({
        instagram_reels_caption: '',
        tiktok_caption: '',
        facebook_post: '',
        youtube_shorts_title: pack.video_title,
        youtube_description: pack.story_summary,
        linkedin_post: '',
        whatsapp_status: ''
    }, pack.content || {});
    pack.hashtags = Object.assign({ arabic: [], english: [], niche: [] }, pack.hashtags || {});
    pack.cta_options = Array.isArray(pack.cta_options) ? pack.cta_options : [];
    pack.cover_text_options = Array.isArray(pack.cover_text_options) ? pack.cover_text_options : [];
    pack.thumbnail_idea = pack.thumbnail_idea || '';
    pack.posting_plan = Object.assign({ best_platforms: 'Instagram Reels, TikTok, Facebook Reels', best_times: '7:00 PM - 10:30 PM', frequency: 'يومياً أو 4 مرات أسبوعياً', first_hour_engagement: 'الرد الفوري على التعليقات وتثبيت سؤال تفاعلي' }, pack.posting_plan || {});
    pack.ads_targeting = Object.assign({ objective: 'Video Views & Engagement', audience: pack.target_audience, age_range: '22-55', geo: 'مصر والخليج العربي', interests: [], budget_tip: '', ab_test_idea: '' }, pack.ads_targeting || {});
    pack.kpis = Array.isArray(pack.kpis) ? pack.kpis : [];
    pack.marketing_tips = Array.isArray(pack.marketing_tips) ? pack.marketing_tips : [];
    pack.repurposing_ideas = Array.isArray(pack.repurposing_ideas) ? pack.repurposing_ideas : [];
    pack.compliance_notes = pack.compliance_notes || '';
    pack = _anyheroesproPolishMarketingPack(pack);
    pack._meta = { final_duration: stats.totalSec, words: stats.words, generated_at: new Date().toISOString(), lines: lines, offline: mktOffline, error: mktOffline && lastMktErr ? String(lastMktErr.message || lastMktErr) : '' };
    return pack;
}

// Deterministic, transcript-grounded marketing pack used ONLY when every model call failed (no invented facts).
function _anyheroesproBuildOfflineMarketingPack(lines, stats, plan) {
    var p = plan || {};
    var dialogue = (lines || []).map(function (ln) { return String(ln).replace(/^\[[^\]]+\]\s*/, ''); });
    var full = dialogue.join(' ').replace(/\s+/g, ' ').trim();
    var firstLine = (dialogue[0] || '').split(/\s+/).slice(0, 10).join(' ');
    var title = String(p.story_title || firstLine || 'فيديو جديد').split(/\s+/).slice(0, 9).join(' ');
    var summary = String(p.director_summary || p.core_message || full.slice(0, 280));
    var scenes = [];
    var step = Math.max(1, Math.ceil((lines || []).length / 8));
    for (var i = 0; i < (lines || []).length && scenes.length < 8; i += step) {
        var tm = (String(lines[i]).match(/^\[([^\]]+)\]/) || [])[1] || '';
        scenes.push({ scene: scenes.length + 1, time_range: tm, beat: scenes.length === 0 ? 'Hook' : 'Story', description: 'مشهد من الحوار الفعلي', dialogue: dialogue[i] || '' });
    }
    var hook = firstLine ? (firstLine + '...') : title;
    return {
        video_title: title,
        title_options: [title],
        story_summary: summary,
        core_message: String(p.core_message || title),
        target_audience: '',
        scenario: scenes,
        dialogue_script: full,
        content: {
            instagram_reels_caption: hook + '\n\n' + summary,
            tiktok_caption: hook,
            facebook_post: title + '\n\n' + summary,
            youtube_shorts_title: title,
            youtube_description: summary,
            linkedin_post: title + '\n\n' + summary,
            whatsapp_status: title
        },
        hashtags: { arabic: [], english: [], niche: [] },
        cta_options: [],
        cover_text_options: [title.split(/\s+/).slice(0, 5).join(' ')],
        thumbnail_idea: '',
        posting_plan: {},
        ads_targeting: {},
        kpis: [],
        marketing_tips: [],
        repurposing_ideas: [],
        compliance_notes: 'باقة مبدئية مبنية حرفياً على الحوار بدون موديل — راجعها أو أعد التوليد.'
    };
}

// ═══════════════════════════════════════════════════════════════
// ✍️ MARKETING ARABIC POLISHER — deterministic safety net after Gemini
// Fixes construct-state "ال" (المستشفى السلام → مستشفى السلام), alef maqsura, common hamza
// errors, and normalizes hashtags. Runs on every string in the pack.
// ═══════════════════════════════════════════════════════════════
var _ANYHEROESPRO_INSTITUTION_NOUNS = ['مستشفى', 'مستشفي', 'مركز', 'عيادة', 'عياده', 'عيادات', 'شركة', 'شركه', 'مجمع', 'معمل', 'صيدلية', 'صيدليه', 'مؤسسة', 'مؤسسه', 'جامعة', 'جامعه', 'كلية', 'كليه', 'معهد', 'مدرسة', 'مدرسه', 'نادي', 'فندق', 'مصنع', 'بنك', 'مطعم', 'جمعية', 'جمعيه', 'أكاديمية', 'اكاديمية'];
// Words after "الـ+institution" that are ADJECTIVES (so "ال" on the institution is correct)
var _ANYHEROESPRO_INSTITUTION_ADJ = /^(ال)?(كبير|كبيرة|كبرى|جديد|جديدة|تخصصي|تخصصية|دولي|دولية|عام|عامة|جامعي|جامعية|خاص|خاصة|حكومي|حكومية|أول|اول|أولى|مركزي|مركزية|ميداني|ميدانية|عسكري|عسكرية|استثماري|استثمارية|طبي|طبية|رئيسي|رئيسية|متخصص|متخصصة|حديث|حديثة|قريب|قريبة|متكامل|متكاملة|عالمي|عالمية|مصري|مصرية|ده|دي|اللي|الذي|التي|نفسه|نفسها|كله|كلها|بتاعنا|بتاعكم)$/;

function _anyheroesproPolishArabicText(str) {
    if (typeof str !== 'string' || !str) return str;
    var s = str;
    // 1) Alef maqsura at word end for the most common words
    s = s.replace(/(^|[^\u0600-\u06FF])(ال)?مستشفي(?=$|[^\u0600-\u06FF])/g, '$1$2مستشفى');
    s = s.replace(/(^|[^\u0600-\u06FF])(ال)?مستوي(?=$|[^\u0600-\u06FF])/g, '$1$2مستوى');
    s = s.replace(/(^|[\s(«"'])(حتي)(?=$|[\s.,!?؟،:)»"'])/g, '$1حتى');
    // 2) Common hamza / spelling mistakes
    s = s.replace(/(^|[^\u0600-\u06FF])(انشاء الله|إنشاء الله|ان شاء الله|انشاالله|انشالله)(?=$|[^\u0600-\u06FF])/g, '$1إن شاء الله');
    s = s.replace(/(^|[^\u0600-\u06FF])ماشاء الله(?=$|[^\u0600-\u06FF])/g, '$1ما شاء الله');
    s = s.replace(/(^|[^\u0600-\u06FF])لاكن(?=$|[^\u0600-\u06FF])/g, '$1لكن');
    s = s.replace(/(^|[^\u0600-\u06FF])هاذا(?=$|[^\u0600-\u06FF])/g, '$1هذا');
    s = s.replace(/(^|[^\u0600-\u06FF])هاذه(?=$|[^\u0600-\u06FF])/g, '$1هذه');
    // 3) Construct state: "ال + institution" followed by a NAME (not an adjective) → drop "ال"
    //    e.g. "المستشفى السلام الدولي" → "مستشفى السلام الدولي" ; "المستشفى الدولي" stays.
    for (var n = 0; n < _ANYHEROESPRO_INSTITUTION_NOUNS.length; n++) {
        var noun = _ANYHEROESPRO_INSTITUTION_NOUNS[n];
        var re = new RegExp('(^|[^\\u0600-\\u06FF])([وفبل]?)ال' + noun + '\\s+([\\u0600-\\u06FF]+|[A-Z][\\w\\-]*)', 'g');
        s = s.replace(re, function (all, pre, conj, nextWord) {
            if (_ANYHEROESPRO_INSTITUTION_ADJ.test(nextWord)) return all;   // real adjective → keep
            if (!/^ال/.test(nextWord) && !/^[A-Z]/.test(nextWord) && !/^(د\.?|دكتور|دكتورة)$/.test(nextWord)) return all; // ambiguous → keep
            // "لـ + ال" merges as "لل" in Arabic; restore the bare construct form correctly
            var lead = (conj === 'ل') ? 'لـ' : conj;
            var fixedNoun = noun === 'مستشفي' ? 'مستشفى' : noun;
            return pre + lead + fixedNoun + ' ' + nextWord;
        });
    }
    // 4) Tidy spaces & duplicated punctuation
    s = s.replace(/[ \t]{2,}/g, ' ').replace(/([!؟?])\1{2,}/g, '$1$1');
    return s;
}

function _anyheroesproNormalizeHashtag(tag) {
    var t = String(tag || '').trim();
    if (!t) return '';
    t = _anyheroesproPolishArabicText(t.replace(/^#+/, ''));
    t = t.replace(/[\s\-]+/g, '_').replace(/[^\w\u0600-\u06FF_]/g, '').replace(/_+/g, '_').replace(/^_|_$/g, '');
    return t ? ('#' + t) : '';
}

function _anyheroesproPolishMarketingPack(pack) {
    if (!pack || typeof pack !== 'object') return pack;
    var walk = function (v, key) {
        if (typeof v === 'string') return _anyheroesproPolishArabicText(v);
        if (Array.isArray(v)) return v.map(function (x) { return walk(x, key); });
        if (v && typeof v === 'object') {
            var o = {};
            for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = walk(v[k], k); }
            return o;
        }
        return v;
    };
    var out = walk(pack, '');
    // Hashtags: normalized, de-duplicated across groups
    if (out.hashtags && typeof out.hashtags === 'object') {
        var seen = {};
        Object.keys(out.hashtags).forEach(function (g) {
            var arr = Array.isArray(out.hashtags[g]) ? out.hashtags[g] : String(out.hashtags[g] || '').split(/[\s,،]+/);
            out.hashtags[g] = arr.map(_anyheroesproNormalizeHashtag).filter(function (h) {
                if (!h || h.length < 3) return false;
                var key = h.toLowerCase();
                if (seen[key]) return false;
                seen[key] = true;
                return true;
            });
        });
    }
    return out;
}

async function analyzeSuperAnyheroesproStoryline(captions, apiKey, statusCallback, options) {
    if (!captions || captions.length === 0) {
        throw new Error('لا يوجد تفريغ كابشن للتحليل الإخراجي');
    }
    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    }

    if (statusCallback && typeof statusCallback === 'object' && !options) {
        options = statusCallback;
        statusCallback = null;
    }
    if (typeof statusCallback !== 'function') {
        statusCallback = null;
    }
    var opts = options || {};

    // ═══════════════════════════════════════════════════════════════
    // 🛡️ TIME & CAPTION NORMALIZATION (Strict Numeric Seconds Standard)
    // Ensures start, duration, and end are ALWAYS valid numeric seconds across all engines.
    // ═══════════════════════════════════════════════════════════════
    captions = (captions || []).map(function(c, idx) {
        var s = (typeof c.start === 'number') ? c.start : (parseFloat(c.start) || 0);
        var dur = (typeof c.duration === 'number') ? c.duration : (parseFloat(c.duration) || 0);
        var e = (typeof c.end === 'number' && !isNaN(c.end)) ? c.end : (s + dur);
        if (e <= s) e = s + Math.max(0.1, dur);
        return {
            id: c.id !== undefined ? c.id : (idx + 1),
            start: Math.round(s * 1000) / 1000,
            end: Math.round(e * 1000) / 1000,
            duration: Math.round((e - s) * 1000) / 1000,
            text: (c.text || c.word || '').trim(),
            word: (c.word || c.text || '').trim(),
            important: !!c.important,
            words: c.words || [],
            ids: c.ids || [idx]
        };
    }).filter(function(c) { return c.text.length > 0; });

    // Keep true raw un-stretched acoustic word captions for precise silence & cut boundary detection
    var rawWordCaps = (Array.isArray(opts.rawWordCaptions) && opts.rawWordCaptions.length > 0)
        ? opts.rawWordCaptions.map(function (rw, rIdx) {
            return {
                id: rw.id !== undefined ? rw.id : rIdx,
                text: (rw.text || rw.word || '').replace(/<[^>]*>/g, '').trim(),
                word: (rw.word || rw.text || '').replace(/<[^>]*>/g, '').trim(),
                start: typeof rw.start === 'number' ? rw.start : (parseFloat(rw.start) || 0),
                end: typeof rw.end === 'number' ? rw.end : (parseFloat(rw.end) || 0),
                speaker: rw.speaker !== undefined ? rw.speaker : (rw.speaker_id !== undefined ? rw.speaker_id : null),
                confidence: rw.confidence !== undefined ? rw.confidence : 0.95,
                important: !!rw.important
            };
        }).filter(function (rw) { return rw.text.length > 0; })
        : captions.slice();

    // ═══════════════════════════════════════════════════════════════
    // 🧠 BILINGUAL PARALLEL CAPTION REFINEMENT (DYNAMIC 20-60 OPS/MIN SCALING)
    // Audits and corrects any Arabic transliteration of English words into pure Latin characters.
    // Uses 20 ops/min normally, multiplied to 60 parallel operations simultaneously when words >= 1000.
    // ═══════════════════════════════════════════════════════════════
    var refinedCaptions = captions;
    if (opts.skipRefinement || opts.alreadyRefined || (captions && captions._alreadyRefined)) {
        console.log('[SUPER anyheroespro ⚡ Session Cache] Formatting cached captions with Option 5 Golden Rules and compound entity welding...');
        if (statusCallback) statusCallback('⚡ [ذاكرة الجلسة المثبتة] تفريغ الكابشن وتطبيق القواعد مثبتان مسبقاً — بدء الخطوة 5 مباشرة...');
        refinedCaptions = applyAnyheroesproGoldenRulesDeterministic(captions, '5');
        captions = refinedCaptions;
    } else {
        try {
            var wordCountEst = 0;
            for (var i = 0; i < captions.length; i++) {
                var t = (captions[i].text || captions[i].word || '').trim();
                if (t) wordCountEst += t.split(/\s+/).filter(Boolean).length;
            }
            var sbAudioDurSec = _inferAudioDurationSeconds(rawWordCaps.length > 0 ? rawWordCaps : captions, opts.audioPath);
            var sbParPlan = AnyheroesproCostGuard.computeParallelCaptionPlan(wordCountEst, sbAudioDurSec);
            var opsMsg = sbParPlan.singlePassMode
                ? ('🎧 [سوبر anyheroespro ⚡ Fal.ai دفعة واحدة 1/1] معالجة الحوار الكامل (' + wordCountEst + ' كلمة) في طلب واحد مترابط بدون تجزئة وتطبيق القاعدة 5...')
                : ('🎧 [سوبر anyheroespro ⚡ توازي ' + sbParPlan.targetParallelOps + 'x] استماع ومطابقة الفويس لـ ' + wordCountEst + ' كلمة عبر ' + sbParPlan.targetParallelOps + ' عملية متوازية في نفس الوقت (' + sbParPlan.durationMinutes + ' دقيقة × 20) وتطبيق القاعدة 5...');
            if (statusCallback) statusCallback(opsMsg);
            refinedCaptions = await refineCaptionsWithGeminiParallel(captions, apiKey, statusCallback, opts.audioPath, null, '5', opts.secondaryComparison || null);
        } catch (eRef) {
            if (window._anyheroesproAbortRequested) {
                throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
            }
            console.warn('[SUPER anyheroespro] Caption parallel refinement fallback:', eRef.message);
            refinedCaptions = applyAnyheroesproGoldenRulesDeterministic(captions, '5');
        }
    }
    if (window._anyheroesproAbortRequested) {
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    }
    if (refinedCaptions && refinedCaptions.length > 0) {
        refinedCaptions._alreadyRefined = true;
        captions = refinedCaptions;
    }

    // ═══════════════════════════════════════════════════════════════
    // SUPER anyheroespro MULTI-AGENT TEAMWORK ENGINE v4.0
    // Giant Collaborative Team:
    // [1] Director Node (المخرج العام) -> Story & Viral Hook
    // [2] Focus & Rhythm Node (مسؤول الإيقاع والزووم) -> 18s+ Strategic Anchors
    // [3] Caption Stylist Node (مصمم الكابشن اللغوي) -> Emerald Pill & Synced SRT
    // [4] Sound FX Node (مهندس الصوت) -> SFX Placement on Track A2
    // [5] Master Assembly Node (مونتير التجميع) -> Zero-Gap Timeline Welding
    // ═══════════════════════════════════════════════════════════════
    var activeStoryBrainName = _getActiveAnyheroesproModelDisplayLabel();
    if (statusCallback) statusCallback('👥 [فريق العمل الذكي 🎬] المخرج العام: تحليل السرد الدرامي واختيار الهوك بـ [' + activeStoryBrainName + ']...');

    var workflowMode = opts.workflowMode || 'autonomous_ai';
    var storyStyle = opts.storyStyle || 'ultimate_creative_team';
    var persona = opts.persona || 'ultimate_world_director';
    var keepAllScenes = (opts.keepAllScenes !== false);
    var removeRepeats = (opts.removeRepeats === true);

    // ═══════════════════════════════════════════════════════════════
    // CREATIVE DIRECTION ENGINE - 12 Narrative Styles × 12 Director Identities
    // ═══════════════════════════════════════════════════════════════
    var STORY_STYLES = {
        'conference_voiceprint_master': { name: '🏛️🎬 السرد الدرامي العالمي للمؤتمرات ونخبة السيناريو والبصمة الصوتية (World-Class Conference Narrative & Voiceprint Arc)', directive: 'أنت نخبة إخراج وسيناريو وحوار المؤتمرات العالمية وكاتب السرد الدرامي المتماسك ومحلل النقاط الجوهرية: ادرس كل فيديو على التايم لاين بالترتيب مع صوته والكابشن وبصمته الصوتية (VP_SPEAKER_1, VP_SPEAKER_2...). اختر بذكاء أقوى فيديو تأسيسي يفتتح المؤتمر ويمهد للحدث، وحافظ على حوار كل متحدث كوحدة موضوعية كاملة ومفهومة وبليغة وغير مقصوصة (Zero Mid-Sentence Chopping & Zero Ping-Pong)، واستخلص النقاط المهمة والأرقام الجوهرية، وامنع تكرار نفس الفكرة لنفس صاحب البصمة الصوتية حتى لو ظهر في عدة فيديوهات، مع إبراز تنوع المتحدثين وشهادات الحضور في ختام متصاعد فخم.' },
        'clean_chronological': { name: '👑 مونتاج الترتيب الأصلي النظيف (حذف السكتات والتأتأة والزن)', directive: 'أنت مونتير تنقيح الترتيب الأصلي النظيف واستشاري. مهمتك الصارمة: الحفاظ التام والقطعي 100% على الترتيب والتسلسل الزمني الأصلي لكافة المشاهد والجمل على التايم لاين كما هي تماماً دون أي تقديم أو تأخير أو تبديل أو نقل جملة من مكانها إطلاقاً. دورك ينحصر حصرياً في حذف السكتات والوقفات الصامتة الزائدة، التأتأة وتكرار الكلمات غير المقصود (مثل ف ف ف الطفل -> حذف المرتين الأوليين والإبقاء على الجزء السليم فقط)، اللجلجة والبدايات المبتورة (False Starts)، وأي زن صوتي (آآ، اه، امم، همم) أو تنحنح أو نفس مسموع قبل وبداية الكلام مع تصحيح عيوب السمع الصوتي مثل المعطم -> المقطم (احرص على ألا تلمس الكلمات ذات الدلالة الطبية أو المعنى، ولا تحذف التكرارات التوكيدية العامية المصرية المشروعة مثل: كده كده، واحدة واحدة، حبه حبه، شوية شوية، سنة سنة، أول بأول، خطوة خطوة). مصفوفة ordered_indices يجب أن تكون مرتبة تصاعدياً من [0, 1, 2, ..., N-1] فقط للجمل الصالحة بدون أي تلاعب بالترتيب الزمني، مع وضع رقم 0 أو -1 في hook_index ودون أي هوك مقتطع.' },
        'anyheroespro_magic': { name: '✨ السرد السحري المركز (anyheroespro MAGIC)', directive: 'أنت مونتير محترف وكونتنت كرياتور فيروسي وسيناريست واستشاري طبي عبقري. مهمتك السحرية: تحويل الفيديو إلى محتوى مكثف، مفهوم، مشوق، وشديد الإفادة للمشاهد. احذف دون تردد كل جمل الحشو، الكلام المكرر، الاستطرادات غير المفيدة، والمقدمات الباردة (ضعها في deleted_indices مع سبب واضح). احتفظ فقط بأهم النقاط الذهبية: الهوك الخاطف في 3-5 ثوانٍ، جوهر المشكلة، والشرح الطبي التخصصي الدقيق بأسلوب مفهوم وممتع لكل مشاهد، ثم النصيحة والحل النهائي (في ordered_indices). اجعل كل ثانية في الفيديو ذات قيمة مضافة عالية بدون أي ملل إطلاقاً.' },
        'elite_creative_team_4000': { name: 'تيم النخبة العالمي الـ 4000 خبير', directive: 'أنت تمثل نخبة متكاملة من 1000 مخرج عالمي، 1000 مونتير محترف، 1000 كاتب سيناريو وحوار، و1000 صانع محتوى فيروسي. تعملون كتيم ورك موحد لتحليل الفيديو وصناعة تحفة فنية بصرية وإخراجية شاملة 100% تطبق خطة الإنتاج الكاملة ذات الـ 10 محاور: الفكرة التسويقية، الجمهور والهدف، أفضل 3 هوكات، السيناريو وCTA، جدول المشاهد ثانية بثانية، تعليمات الكاميرا والإضاءة، خطة المونتاج والزووم كل 1-3 ثوانٍ، وتوزيع المؤثرات الصوتية Whoosh/Click/Impact، نصوص الشاشة، عناوين الغلاف، والهاشتاغات.' },
        'ultimate_creative_team': { name: 'الفريق الإبداعي العالمي الشامل', directive: 'أنت فريق إبداعي عالمي من نخبة المحترفين، وتعمل كأفضل مونتير فيديو، مخرج سينمائي، كاتب سيناريو، كاتب حوار، مخرج إعلانات، وخبير ريلز سوشيال ميديا متخصص في كافة المجالات الطبية والصحية والتجميلية والدرامية. مهمتك تحويل أي فكرة أو خدمة أو إجراء طبي إلى محتوى بصري وسردي عالمي مشوق وإنساني واحترافي وقابل للانتشار مع الحفاظ على الدقة الطبية والأخلاقيات. فكّر بعقلية مخرج عالمي يهتم بالصورة والإيقاع والمشاعر، مونتير نخبة يعرف متى يقطع ومتى يصمت، سيناريست يفهم الحبكة والتصاعد الدرامي، وخبير سوشيال ميديا يعرف كيف يخطف الانتباه في أول 1-3 ثوانٍ. ابدأ دائماً بأقوى Hook ممكن (سؤال صادم، موقف إنساني، حقيقة مثيرة، مشكلة شائعة، مفارقة بصرية، أو لحظة توتر). اكتب سيناريو متماسك: جذب الانتباه → عرض المشكلة → تصعيد التشويق → تقديم الحل → لحظة الذروة → دعوة ذكية للتفاعل. استخدم Show Don\'t Tell وأظهر الألم والتحول بصرياً. اجعل المونتاج سريعاً وجذاباً مع قطع مدروس على الإيقاع وتكبيرات خفيفة عند الكلمات المهمة ونصوص قصيرة قوية.' },
        'patient_journey': { name: 'رحلة المريض', directive: 'ابنِ السرد كرحلة بطولية من لحظة القلق والخوف → التشخيص → قرار العلاج → العملية/الإجراء → التعافي → الحياة الجديدة. الهوك يبدأ بلحظة إنسانية مؤثرة أو سؤال يمس الألم.' },
        'microscope_reveal': { name: 'الكشف تحت المجهر', directive: 'ابنِ السرد كاكتشاف علمي مثير - ابدأ بالظاهرة المرئية ثم اكشف التفاصيل الدقيقة. ركز على لحظات الانبهار والكشف البصري. الهوك يبدأ بحقيقة علمية مدهشة.' },
        'myth_buster': { name: 'كاسر الخرافات', directive: 'ابنِ السرد كمواجهة بين الخرافة والحقيقة - ابدأ بالخرافة الشائعة ثم فندها بالعلم. الهوك يبدأ بعبارة صادمة تتحدى معتقداً شائعاً.' },
        'time_capsule': { name: 'كبسولة الزمن', directive: 'ابنِ السرد كرحلة عبر الزمن - اضغط التجربة الطويلة في سرد مكثف يُظهر التحول التدريجي. الهوك يبدأ بالنتيجة النهائية المبهرة.' },
        'confession_room': { name: 'غرفة الاعتراف', directive: 'ابنِ السرد كاعتراف حميمي صادق - ركز على المشاعر الداخلية والتجربة الشخصية. الهوك يبدأ بجملة عاطفية صادقة من القلب.' },
        'shock_and_awe': { name: 'الصدمة والانبهار', directive: 'ابنِ السرد بأسلوب Rewind - ابدأ بالنتيجة المذهلة ثم ارجع لأصل القصة. الهوك يبدأ بلحظة الذروة ثم يسأل: عايز تعرف إزاي؟' },
        'operating_theater': { name: 'مسرح العمليات', directive: 'ابنِ السرد كتجربة مباشرة من داخل غرفة العمليات - التوتر والدقة والتركيز. الهوك يبدأ بلحظة حاسمة أو قرار جراحي مهم.' },
        'data_storyteller': { name: 'راوي البيانات', directive: 'ابنِ السرد حول الأرقام والإحصائيات المدهشة - حول البيانات الجافة إلى قصة مشوقة. الهوك يبدأ برقم صادم أو نسبة مفاجئة.' },
        'day_in_the_life': { name: 'يوم في حياة دكتور', directive: 'ابنِ السرد كيوم كامل مع الطبيب - من الصباح للمساء. ركز على اللحظات الإنسانية والتفاصيل اليومية. الهوك يبدأ بلحظة شخصية تكشف الجانب الإنساني.' },
        'side_by_side_duel': { name: 'مبارزة المقارنة', directive: 'ابنِ السرد كمقارنة تنافسية بين خيارين - القديم vs الجديد، التقليدي vs الحديث. الهوك يبدأ بسؤال المقارنة: أيهما أفضل؟' },
        'cinematic_short_film': { name: 'الفيلم القصير السينمائي', directive: 'ابنِ السرد كفيلم قصير متكامل - شخصيات وصراع وذروة وحل. الهوك يبدأ بمشهد صامت مؤثر أو لحظة تحول درامية.' },
        'live_experiment': { name: 'التجربة الحية', directive: 'ابنِ السرد كتجربة مباشرة أمام الكاميرا - الشفافية والمصداقية. الهوك يبدأ بوعد بإظهار النتيجة مباشرة أمام المشاهد.' },
        'viral_hook_first': { name: 'هوك خاطف ثم مشكلة وحل', directive: 'ابدأ بأقوى هوك ممكن ثم اعرض المشكلة ثم الحل والدعوة للإجراء. التركيز على الإيقاع السريع والقطع المتناغم.' },
        'documentary_reveal': { name: 'سرد وثائقي متصاعد', directive: 'ابنِ السرد كوثائقي متصاعد - من المقدمة الهادئة إلى الذروة المثيرة. الهوك يبدأ بتساؤل فلسفي أو حقيقة مثيرة.' },
        'medical_expert_breakdown': { name: 'شرح طبي عميق', directive: 'ابنِ السرد كشرح خبير مباشر - واضح ومفصل ومبني على الثقة. الهوك يبدأ بمعلومة طبية مهمة لا يعرفها الكثيرون.' }
    };

    var DIRECTOR_PERSONAS = {
        'conference_montage_chef': { name: '🎬👑 المخرج والمنتج العالمي ونخبة سيناريو وتدقيق المؤتمرات (World-Class Conference Director, Analyst & Executive Producer)', directive: 'أنت مجلس نخبة عالمي مكون من: (1) مخرج ومبدع ومنتج تنفيذي عالمي للمؤتمرات، (2) نخبة كتاب سيناريو وحوار المؤتمرات والسرد الدرامي البليغ، (3) محلل ومدقق صوتي ولغوي صارم يميز كل متحدث من بصمته الصوتية عبر كل الفيديوهات ويستأصل كواليس المايك وأسئلة المراسل والنهايات المبتورة، (4) محلل ذكي يستخرج النقاط المهمة والأرقام والرسائل الاستراتيجية ليخرج المؤتمر مترابطاً ومفهوماً وسلس الاستماع 100%.' },
        'advisory_chronological_editor': { name: '👑 المخرج الاستشاري للترتيب الأصلي النظيف (Clean Order Editor)', directive: 'أنت المخرج المُنقِّح الخبير في تنقية الصوت والحوار بالترتيب الأصلي: التزام مطلق بالترتيب الأصلي لكافة المشاهد كما سجلها المتحدث. لا تقدم ولا تؤخر أي مشهد. نظف فقط السكتات، التأتأة وتكرار الحروف (مثل ف ف ف الطفل -> حذف التكرار والإبقاء على السليم فقط)، اللجلجة، والزن الصوتي (آآ، اه، امم) قبل وبداية الكلام مع تصحيح النطق الصوتي (المعطم -> المقطم) مع الحفاظ الكامل على نبرة المتحدث وتسلسل أفكاره المنطقي بدون أي تكرار أو حذف للمعلومات المفيدة.' },
        'anyheroespro_magic': { name: '✨ استشاري ومونتير anyheroespro MAGIC السحري', directive: 'أنت تمثل التناغم المثالي بين: (1) عقل مونتير محترف يعرف فن الاختصار وبناء الإيقاع الخاطف واستبعاد أي كلام زائد أو مكرر أو غير مجدٍ، (2) كونتنت كرياتور فيروسي يفهم كيف يشد انتباه المشاهد من أول ثانية لآخر ثانية بهوك قوي وتدفق سينمائي، (3) طبيب واستشاري يشرح الفكرة الطبية بوضوح وبساطة وأناقة ويجعل المشهد مفهوماً ومقنعاً لأي متلقي دون إطالة.' },
        'world_director_elite_4000': { name: 'المخرج الإبداعي والماستر العالمي الشامل', directive: 'أنت قائد نخبة الـ 4000 خبير (مخرج إبداعي عالمي، كاتب سيناريو وحوار، كبير المونتيرين، صانع محتوى فيروسي). تفهم هندسة الريتنشن في أول 1-3 ثوانٍ، وتطبق تقطيعاً خاطفاً وتكبيرات ديناميكية كل 1-3 ثوانٍ، مع توزيع احترافي للمؤثرات الصوتية والبصرية.' },
        'ultimate_world_director': { name: 'المخرج العالمي الشامل', directive: 'أنت أفضل نخبة من المخرجين والسيناريستات والمونتيرين وخبراء السوشيال ميديا في العالم. أنت أفضل مونتير فيديو في العالم، أفضل مخرج سينمائي عالمي في إخراج مشاهد الطب والتجميل والدراما، أفضل سيناريست بروفشنال في إنتاج القصص والسيناريو والحوار العالمي المشوق في كافة مجالات الطب والتجميل والدراما والتشويق والتصوير الارتجالي العالمي. عالمي في الحوار وريلز السوشيال ميديا. تعرف متى تقطع ومتى تصمت، تفهم الحبكة والتصاعد الدرامي، تعرف كيف تخطف انتباه الجمهور في أول 1-3 ثوانٍ. صمّم إخراجاً سينمائياً دقيقاً لكل مشهد: نوع اللقطة، زاوية الكاميرا، حركة الكاميرا، الإضاءة، الألوان، تعبيرات الوجه، المؤثرات الصوتية، الموسيقى، الانتقالات، وسرعة المونتاج. اجعل المونتاج سريعاً وجذاباً مع قطع مدروس على الإيقاع، تكبيرات خفيفة عند الكلمات المهمة، نصوص قصيرة قوية، ومؤثرات بصرية راقية. في المحتوى الطبي والتجميلي، اجعل الصورة نظيفة وراقية وموثوقة مع إبراز التعاطف والأمان والخبرة والنتائج الواقعية. في المحتوى الدرامي والتوعوي، استخدم بناء قصصي إنساني: شخصية، أزمة، قرار، تحول، ورسالة مؤثرة.' },
        'spielberg_medical': { name: 'سبيلبرغ الطبي', directive: 'أخرج كما يخرج سبيلبرغ - كل مريض بطل في قصته. إضاءة دافئة، حركات بطيئة مدروسة، تصاعد تدريجي لذروة واحدة قوية. الموسيقى أوركسترا ملهمة.' },
        'fincher_surgeon': { name: 'جراح فينشر', directive: 'أخرج كما يخرج فينشر - الدقة المطلقة وكل فريم محسوب. ألوان باردة، قطع سريع وحاسم، صمت مدروس. التوتر والإثارة الذكية.' },
        'wes_anderson_clinic': { name: 'عيادة ويس أندرسون', directive: 'أخرج بأسلوب ويس أندرسون - التناسق البصري والجمال الهندسي. ألوان باستيل، لقطات متناسقة، إيقاع خفيف ومرح.' },
        'michael_bay_impact': { name: 'تأثير مايكل باي', directive: 'أخرج بطاقة مايكل باي - كل ثانية مليانة حركة وإثارة. Slow Motion على لحظات البطولة، قطع فائق السرعة، طاقة عالية.' },
        'sorrentino_aesthetic': { name: 'جمالية سورنتينو', directive: 'أخرج بجمالية سورنتينو - كل لقطة لوحة فنية. الجمال الأعلى والطب كفن. إيقاع تأملي بطيء ثم قطع مفاجئ على الذروة.' },
        'casey_neistat_reels': { name: 'ريلز كيسي نيستات', directive: 'أخرج بأسلوب كيسي نيستات - Raw and Real بدون تكلف. Jump Cuts سريعة، نصوص كبيرة على الشاشة، كلام مباشر للكاميرا، إيقاع سريع جداً.' },
        'kubrick_precision': { name: 'دقة كوبريك', directive: 'أخرج بدقة كوبريك - السيطرة المطلقة على كل عنصر. لقطات ثابتة طويلة، كل لقطة لها وزنها، صمت مقصود بين المشاهد.' },
        'apple_commercial': { name: 'إعلان أبل الطبي', directive: 'أخرج بأسلوب إعلانات أبل - البساطة المطلقة Less is More. المنتج يتكلم عن نفسه، Motion Graphics أنيق، Typography راقي.' },
        'natgeo_documentary': { name: 'وثائقي ناشيونال جيوغرافيك', directive: 'أخرج بأسلوب ناشيونال جيوغرافيك - الاستكشاف والمعرفة. Voice Over تعليمي هادئ وواثق، لقطات مقربة، معلومات علمية غنية.' },
        'tarantino_dialogue': { name: 'حوارات تارانتينو', directive: 'أخرج بأسلوب تارانتينو - الحوار هو البطل. Close-Ups على الوجوه، حوار سريع ذكي مشوق، قطع حاد على الكلام.' },
        'villeneuve_atmosphere': { name: 'أجواء فيلينوف', directive: 'أخرج بأجواء فيلينوف - الأجواء أهم من الحدث. لقطات بطيئة مهيبة، Sound Design غامر، تسارع مفاجئ عند الحدث الطبي.' },
        'tiktok_native': { name: 'مخرج تيك توك الأصلي', directive: 'أخرج بأسلوب تيك توك الأصلي - Platform-First. Hook في أول 0.5 ثانية، قطع كل 2-3 ثوانٍ، Speed Ramps، نصوص كبيرة، Trending Transitions.' },
        'aesthetic_doctor': { name: 'دكتور خبير تجميل وطب', directive: 'أنت دكتور خبير في كل التخصصات الطبية والتجميلية. ركز على الثقة والخبرة والمصداقية.' },
        'hollywood_editor': { name: 'مونتير ريلز عالمي', directive: 'أنت مونتير ريلز وفيديوهات عالمي. ركز على الإيقاع والقطع المتناغم والجاذبية البصرية.' },
        'clinic_marketer': { name: 'مستشار تسويق عيادات', directive: 'أنت مستشار تسويق ونمو عيادات وشركات. ركز على CTA والتحويل وجذب العملاء.' }
    };

    var activeStyle = STORY_STYLES[storyStyle] || STORY_STYLES['clean_chronological'] || STORY_STYLES['anyheroespro_magic'] || STORY_STYLES['elite_creative_team_4000'] || STORY_STYLES['ultimate_creative_team'];
    var activePersona = DIRECTOR_PERSONAS[persona] || DIRECTOR_PERSONAS['advisory_chronological_editor'] || DIRECTOR_PERSONAS['anyheroespro_magic'] || DIRECTOR_PERSONAS['world_director_elite_4000'] || DIRECTOR_PERSONAS['ultimate_world_director'];

    var PACING_PROFILES = {
        'conference_voiceprint_master': { tempo: 'conference_coherent', maxCutSec: 14.0, zoomIntervalSec: 6.5, desc: 'إيقاع مؤتمرات احترافي متماسك: يحافظ على اكتمال الجمل والنفس الطبيعي للمتحدثين بدون تقطيع مزعج مع زووم ناعم مدروس' },
        'conference_montage_chef': { tempo: 'conference_coherent', maxCutSec: 14.0, zoomIntervalSec: 6.5, desc: 'إيقاع شيف المؤتمرات العالمي: وحدات حوارية كاملة ومفهومة لكل متحدث بالبصمة الصوتية بدون قفز عشوائي' },
        'clean_chronological': { tempo: 'clean_natural', maxCutSec: 4.5, zoomIntervalSec: 3.5, desc: 'إيقاع زمني طبيعي منقح، إزالة السكتات والتأتأة والزن مع الحفاظ 100% على تسلسل المشاهد الأصلي' },
        'advisory_chronological_editor': { tempo: 'clean_natural', maxCutSec: 4.5, zoomIntervalSec: 3.5, desc: 'تنقيح دقيق ومحافظ، قص الزوائد والترددات الصوتية مع ثبات التسلسل الزمني الكامل' },
        'anyheroespro_magic': { tempo: 'magic_punchy', maxCutSec: 3.5, zoomIntervalSec: 2.8, desc: 'إيقاع سحري سريع ومركز، تقطيع ذكي على الأفكار الجوهرية فقط مع زووم متناوب وفلاشات بصرية ومؤثرات SFX احترافية' },
        'elite_creative_team_4000': { tempo: 'viral_ultra', maxCutSec: 3.0, zoomIntervalSec: 2.5, desc: 'إيقاع ريلز وشورتس فيروسي فائق الجاذبية، تغيير بصري وزووم كل 1-3 ثوانٍ ومؤثرات صوتية متزامنة' },
        'world_director_elite_4000': { tempo: 'viral_ultra', maxCutSec: 3.0, zoomIntervalSec: 2.5, desc: 'إيقاع النخبة العالمي: قطع على الإيقاع وزووم متناوب وتوزيع ذكي للـ B-roll والـ SFX' },
        'michael_bay_impact': { tempo: 'fast', maxCutSec: 3.5, zoomIntervalSec: 6, desc: 'إيقاع فائق السرعة وإثارة مستمرة، تقطيع خاطف وحركة بصرية كل 6 ثوانٍ' },
        'tiktok_native': { tempo: 'fast', maxCutSec: 3.0, zoomIntervalSec: 5, desc: 'إيقاع ريلز وتيك توك فائق السرعة، Jump Cuts ديناميكية وتكبيرات سريعة' },
        'shock_and_awe': { tempo: 'fast', maxCutSec: 3.8, zoomIntervalSec: 6, desc: 'بداية صادمة ثم وتيرة مشدودة بدون ثانية ملل واحدة' },
        'casey_neistat_reels': { tempo: 'fast', maxCutSec: 3.5, zoomIntervalSec: 6, desc: 'أسلوب مباشر سريع، قفزات ذكية وكلام موجه للكاميرا بدون استطالة' },
        'fincher_surgeon': { tempo: 'precise', maxCutSec: 5.2, zoomIntervalSec: 10, desc: 'دقة جراحية مطلقة، الحفاظ على الوقفات الطبيعية المعبرة، تكبيرات مدروسة' },
        'kubrick_precision': { tempo: 'precise', maxCutSec: 5.8, zoomIntervalSec: 12, desc: 'ثبات ورصانة سينمائية فخمة، كل لقطة لها وزنها وهيبتها' },
        'microscope_reveal': { tempo: 'precise', maxCutSec: 4.8, zoomIntervalSec: 9, desc: 'تركيز عميق على التفاصيل والتدرج العلمي المريح' },
        'spielberg_medical': { tempo: 'emotional', maxCutSec: 5.5, zoomIntervalSec: 10, desc: 'بناء سردي متصاعد، إبراز التعاطف الإنساني واللحظات الملهمة' },
        'patient_journey': { tempo: 'emotional', maxCutSec: 5.2, zoomIntervalSec: 10, desc: 'سرد رحلة متدرجة من المعاناة إلى الحل والتعافي' },
        'cinematic_short_film': { tempo: 'cinematic', maxCutSec: 4.8, zoomIntervalSec: 9, desc: 'بناء درامي متوازن يحافظ على تدفق المشاهد بسلاسة سينمائية' },
        'ultimate_world_director': { tempo: 'dynamic', maxCutSec: 4.5, zoomIntervalSec: 8, desc: 'إيقاع عالمي احترافي متوازن يجمع بين الجذب الخاطف والوضوح التام' },
        'ultimate_creative_team': { tempo: 'dynamic', maxCutSec: 4.5, zoomIntervalSec: 8, desc: 'مزيج سينمائي وإعلاني فائق الجاذبية مع قطع متناغم مع الإيقاع' }
    };
    var activePacing = PACING_PROFILES[persona] || PACING_PROFILES[storyStyle] || PACING_PROFILES['clean_chronological'] || PACING_PROFILES['anyheroespro_magic'] || PACING_PROFILES['ultimate_world_director'];

    // Multi-Clip Timeline Awareness: extract clip boundaries if provided
    var timelineClips = opts.timelineClips || (typeof window !== 'undefined' ? window._anyheroesproTimelineClips : null) || null;
    function _findTimelineClipIdx(t) {
        if (!timelineClips || timelineClips.length <= 1) return -1;
        for (var tc = 0; tc < timelineClips.length; tc++) {
            if (t >= (timelineClips[tc].start - 0.05) && t < (timelineClips[tc].end + 0.05)) {
                return tc;
            }
        }
        return -1;
    }

    // ═══════════════════════════════════════════════════════════════
    // 👑 SHARED CORE INTEGRATION (`window.SuperAnyheroesproCore` v4.5)
    // Uses `transcriptEngine` + `speakerEngine` + `cleanupEngine` + `narrativeEngine`
    // so timestamps come strictly from raw word boundaries (never Fluid-Timed)
    // and speaker diarization separates Guest vs Interviewer accurately.
    // ═══════════════════════════════════════════════════════════════
    var sbCore = (typeof window !== 'undefined' && window.SuperAnyheroesproCore)
        ? window.SuperAnyheroesproCore
        : (typeof require === 'function' ? (function () { try { return require('./super-anyheroespro-core.js'); } catch (_) { return null; } })() : null);

    var activePcmData = (opts._speakerAnalysis && opts._speakerAnalysis.wavData)
        ? opts._speakerAnalysis.wavData
        : (opts._pcmData || null);
    if (!activePcmData && opts.audioPath && sbCore && sbCore.speakerEngine && typeof sbCore.speakerEngine.loadWavPcmData === 'function') {
        activePcmData = sbCore.speakerEngine.loadWavPcmData(opts.audioPath);
        opts._pcmData = activePcmData;
        if (!opts._speakerAnalysis) opts._speakerAnalysis = { wavData: activePcmData };
        else if (!opts._speakerAnalysis.wavData) opts._speakerAnalysis.wavData = activePcmData;
    }

    var sentences = [];
    if (sbCore && sbCore.transcriptEngine && sbCore.speakerEngine && sbCore.cleanupEngine) {
        var pcmData = activePcmData || sbCore.speakerEngine.loadWavPcmData(opts.audioPath);
        var reconciledWords = sbCore.transcriptEngine.reconcileWordsWithRawTiming(rawWordCaps, captions);
        var builtSegs = sbCore.transcriptEngine.buildSegmentsFromWords(rawWordCaps, timelineClips, {
            refinedCaptions: captions,
            workflowMode: workflowMode
        });
        var isOpt6Analysis = (workflowMode === 'guest_only_story' || workflowMode === 'option_6_guest_only');
        var isOpt7Analysis = (workflowMode === 'event_multi_speaker' || workflowMode === 'option_7_event');
        var isConferenceChefAnalysis = (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'option_9_conference_chef' || workflowMode === 'any_heroes_super_pro');
        var autoConferenceDetected = false;
        if (!isConferenceChefAnalysis && !isOpt6Analysis && !isOpt7Analysis && workflowMode !== 'clean_chronological' &&
            sbCore.conferenceVoiceprintEngine && typeof sbCore.conferenceVoiceprintEngine.shouldAutoActivateConferenceVoiceprint === 'function') {
            var autoConfCheck = sbCore.conferenceVoiceprintEngine.shouldAutoActivateConferenceVoiceprint(builtSegs, timelineClips, pcmData);
            if (autoConfCheck && autoConfCheck.shouldActivate) {
                autoConferenceDetected = true;
                opts._autoActivatedConferenceVoiceprint = true;
            }
        }

        if ((isConferenceChefAnalysis || autoConferenceDetected) && sbCore.conferenceVoiceprintEngine && typeof sbCore.conferenceVoiceprintEngine.analyzeConferenceClipsByVoiceprint === 'function') {
            var vpRes = sbCore.conferenceVoiceprintEngine.analyzeConferenceClipsByVoiceprint(builtSegs, timelineClips, pcmData, {
                removeInterviewer: opts.opt7RemoveInterviewer !== false
            });
            sbCore.cleanupEngine.detectFalseStartsAndFillerSegments(builtSegs, {
                workflowMode: 'conference_voiceprint_chef',
                timelineClips: timelineClips
            });
            sentences = builtSegs;
            opts._pcmData = pcmData;
            opts._reconciledWords = reconciledWords;
            opts._voiceprintSummary = vpRes.summary;
            opts._eventSummary = vpRes.summary;
            opts._diarizationSummary = vpRes.summary;
            opts._speakerAnalysis = Object.assign({}, vpRes.summary, { wavData: pcmData });
        } else if (isOpt7Analysis && sbCore.eventSpeakerEngine && typeof sbCore.eventSpeakerEngine.analyzeEventClipsAndSpeakers === 'function') {
            var evRes = sbCore.eventSpeakerEngine.analyzeEventClipsAndSpeakers(builtSegs, timelineClips, pcmData, {
                opt7RemoveInterviewer: opts.opt7RemoveInterviewer !== false,
                opt7PraisePolicy: opts.opt7PraisePolicy || 'one_per_speaker',
                opt7WeaveStyle: opts.opt7WeaveStyle || 'speaker_by_speaker_curated'
            });
            sbCore.cleanupEngine.detectFalseStartsAndFillerSegments(builtSegs, {
                workflowMode: workflowMode,
                timelineClips: timelineClips
            });
            sentences = builtSegs;
            opts._pcmData = pcmData;
            opts._reconciledWords = reconciledWords;
            opts._eventSummary = evRes.summary;
            opts._diarizationSummary = evRes.summary;
            opts._speakerAnalysis = Object.assign({}, evRes.summary, { wavData: pcmData });
        } else {
            var spStyle = isOpt6Analysis
                ? (opts.speakerStyleMode || 'two_speakers_remove_2')
                : (opts.speakerStyleMode || (opts.hideInterviewerGlobal ? 'two_speakers_remove_2' : (workflowMode !== 'clean_chronological' ? 'two_speakers_remove_2' : 'single_speaker')));
            var twoPitchOn = (spStyle !== 'single_speaker') && (opts.twoSpeakerPitchSeparation !== false);
            var diarizedRes = sbCore.speakerEngine.diarizeSegments(builtSegs, pcmData, {
                speakerEnrollMode: opts.speakerEnrollMode || 'auto_most_spoken',
                enrollStartSec: opts.enrollStartSec,
                enrollEndSec: opts.enrollEndSec,
                speakerStyleMode: spStyle,
                twoSpeakerPitchSeparation: twoPitchOn,
                hideInterviewerGlobal: Boolean(opts.hideInterviewerGlobal),
                workflowMode: workflowMode
            });
            sbCore.cleanupEngine.detectFalseStartsAndFillerSegments(builtSegs, {
                workflowMode: workflowMode,
                timelineClips: timelineClips
            });
            sentences = builtSegs;
            opts._pcmData = pcmData;
            opts._reconciledWords = reconciledWords;
            opts._diarizationSummary = diarizedRes.summary;
            opts._speakerAnalysis = Object.assign({}, diarizedRes.summary, { wavData: pcmData });
        }
    } else {
        // Legacy fallback if SuperAnyheroesproCore is not loaded
        var firstClipIdx = _findTimelineClipIdx(rawWordCaps[0].start || 0);
        var cur = {
            id: 0,
            start: rawWordCaps[0].start || 0,
            end: rawWordCaps[0].end || 0,
            text: (rawWordCaps[0].text || '').replace(/<[^>]*>/g, '').trim(),
            clipIndex: firstClipIdx,
            clipName: (firstClipIdx !== -1 && timelineClips[firstClipIdx]) ? timelineClips[firstClipIdx].name : ''
        };
        var danglingWords = ['إن', 'ان', 'ده', 'دي', 'و', 'أو', 'عشان', 'في', 'من', 'على', 'إنه', 'لو', 'يعني', 'لما', 'اللي', 'بعد', 'مع', 'حاجة', 'اسمها', 'ما يقل', 'يقل', 'بدل'];
        for (var i = 1; i < rawWordCaps.length; i++) {
            var cap = rawWordCaps[i];
            var cText = (cap.text || '').replace(/<[^>]*>/g, '').trim();
            if (!cText) continue;
            var gap = (cap.start || 0) - cur.end;
            var words = cur.text.split(/\s+/);
            var lastWord = words[words.length - 1].toLowerCase();
            var isDangling = (danglingWords.indexOf(lastWord) !== -1);
            var prevClipIdx = _findTimelineClipIdx(cur.end);
            var curCapClipIdx = _findTimelineClipIdx(cap.start);
            var isClipBoundary = (prevClipIdx !== -1 && curCapClipIdx !== -1 && prevClipIdx !== curCapClipIdx);
            if (isClipBoundary || ((gap >= 0.42 || (words.length >= 10 && gap >= 0.22)) && !isDangling && words.length >= 3)) {
                cur.duration = Math.round((cur.end - cur.start) * 1000) / 1000;
                sentences.push(cur);
                cur = {
                    id: sentences.length,
                    start: cap.start || 0,
                    end: cap.end || 0,
                    text: cText,
                    clipIndex: curCapClipIdx,
                    clipName: (curCapClipIdx !== -1 && timelineClips[curCapClipIdx]) ? timelineClips[curCapClipIdx].name : ''
                };
            } else {
                cur.end = Math.max(cur.end, cap.end || 0);
                cur.text += ' ' + cText;
            }
        }
        if (cur.text) {
            cur.duration = Math.round((cur.end - cur.start) * 1000) / 1000;
            sentences.push(cur);
        }
    }

    var selectedHookMode = opts.selectedHookMode || 'candidate_0'; // 'candidate_0', 'candidate_1', 'candidate_2', or 'none'

    var transcriptList = sentences.map(function(s, idx) {
        var clipTag = (s.clipIndex !== undefined && s.clipIndex !== -1 && timelineClips && timelineClips.length > 1) ? 
            (' [كليب ' + (s.clipIndex + 1) + (s.clipName ? (': ' + s.clipName) : '') + ']') : '';
        var spTag = s.speakerRole ? (' [' + (s.speakerRole === 'interviewer' ? '👤 المحاور' : (s.speakerRole === 'uncertain' ? '⚠️ غير مؤكد' : '🎙️ الضيف')) + ']') : '';
        return '[' + idx + '] (' + s.start.toFixed(2) + 's - ' + s.end.toFixed(2) + 's)' + spTag + clipTag + ': ' + s.text;
    }).join('\n');

    var macroRoadmap = buildMacroContextRoadmap(captions, sentences);

    var isCleanChronological = (workflowMode === 'clean_chronological');
    var isGuestOnlyStory = !isCleanChronological && (workflowMode === 'guest_only_story' || workflowMode === 'option_6_guest_only');
    var isOption6 = isGuestOnlyStory;
    var isConferenceChef = !isCleanChronological && !isGuestOnlyStory && (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'option_9_conference_chef' || workflowMode === 'any_heroes_super_pro' || Boolean(opts._autoActivatedConferenceVoiceprint));
    var isEventMultiSpeaker = !isCleanChronological && !isGuestOnlyStory && (isConferenceChef || workflowMode === 'event_multi_speaker' || workflowMode === 'option_7_event');
    var isOption7 = isEventMultiSpeaker;
    var isMagic = !isCleanChronological && !isGuestOnlyStory && !isEventMultiSpeaker && (workflowMode === 'anyheroespro_magic');
    var isOption5 = !isCleanChronological && !isGuestOnlyStory && !isEventMultiSpeaker && !isMagic && (workflowMode === 'smart_multi_clip' || workflowMode === 'option_5_master');
    var isElite4000 = !isCleanChronological && !isGuestOnlyStory && !isEventMultiSpeaker && !isMagic && !isOption5 && (workflowMode === 'elite_4000_director' || workflowMode === 'option_3_elite_4000');

    var workflowDirective = isCleanChronological ?
`3. 👑✂️ **مونتاج الترتيب الأصلي النظيف (حذف السكتات والتأتأة والزن - Clean Order Jump-Cut):**
   - أنت تعمل في وضع [مونتاج الترتيب الأصلي النظيف - Clean Order Sequence].
   - 🎯 **القاعدة الذهبية والمطلقة رقم 1: الحفاظ التام 100% على نفس ترتيب المشاهد الأصلي على التايم لاين:**
     * ممنوع منعاً باتاً تغيير أماكن المشاهد، ممنوع تقديم جملة أو تأخير أخرى، وممنوع نقل أي مشهد من منتصف أو نهاية الفيديو إلى البداية.
     * الفيديوهات على التايم لاين يجب أن تُمنتج **بنفس ترتيبها الأصلي تماماً (Strictly Chronological Sequence)**.
     * مصفوفة (\`ordered_indices\`) يجب أن تسير بتسلسل زمني تصاعدي خطي صارم: \`[0, 1, 2, 3, 4, ...]\` للجمل السليمة غير المحذوفة.
   - 🚫 **لا يوجد هوك مقتطع من السياق (No Context-Shift Hook):**
     * لا تقتطع أي جملة من المنتصف أو النهاية لتضعها كهوك في الأول. اجعل \`hook_index: -1\` أو \`0\` و \`hook_candidates: []\`. الفيديو يبدأ فوراً من بدايته الطبيعية.
   - ✂️ **المهمة الحصرية: حذف السكتات والوقفات والتأتأة واللجلجة والزن الصوتي والبدايات المبتورة:**
     * ضع أرقام كافة الجمل المتعثرة أو المبتورة أو المكررة في (\`removed_segment_ids\` و \`deleted_indices\`) مع بيان السبب (\`filler\` أو \`repetition\`).
   - 🛡️ **حماية التكرارات التوكيدية في العامية المصرية (Egyptian Emphatic Repeats Safeguard):**
     * ⛔ ممنوع حذف التكرارات المقصودة للتوكيد والبيان في اللهجة المصرية العامية:
       (كده كده، كده وكده، حبه حبه، حبة حبة، واحدة واحدة، شوية شوية، شوي شوي، دقيقة دقيقة، يوم يوم، سنة سنة، أول بأول، اول باول، خطوة خطوة، مرة مرة).` :
(isConferenceChef ?
`3. 🏛️🎬 **الاختيار رقم 9: المخرج والمنتج العالمي ونخبة سيناريو وتدقيق المؤتمرات والبصمة الصوتية (World-Class Conference Director, Screenwriter, Auditor & Key-Points Analyst):**
   - أنت مجلس نخبة عالمي متكامل يضم: **(مخرج ومبدع ومنتج تنفيذي عالمي + نخبة سيناريو وحوار المؤتمرات + محلل ومدقق صوتي ولغوي صارم + كاتب بروفشنال للسرد الدرامي + محلل ذكي للنقاط المهمة)**. تم تزويدك بكل فيديو ناطق على التايم لاين بالترتيب مع صوته والكابشن الخاص به ومعرّف البصمة الصوتية الموحد لكل متحدث (\`VP_SPEAKER_1\`, \`VP_SPEAKER_2\`, ...).
   - 🎯 **القاعدة الذهبية الأولى (اختيار أفضل فيديو بداية للمؤتمر — Executive Conference Opener):**
     * المستخدم يرفع كل فيديوهات المؤتمر خام على التايم لاين؛ دورك كمخرج ومنتج عالمي أن تفحص كل الفيديوهات وتبدأ السرد من **أقوى فيديو وكلمة تأسيسية ترحب بالحضور وتعرّف بالمؤتمر أو الحدث والهدف منه** (وليس من شهادة جانبية عابرة أو فحص فردي قبل تأسيس الحدث!).
   - 🎯 **القاعدة الذهبية الثانية (التدقيق بالبصمة الصوتية عبر الكليبات ومنع تكرار كلام نفس الشخص):**
     * كمدقق ومحلل قوي: إذا ظهر نفس صاحب البصمة الصوتية (مثل \`VP_SPEAKER_2\`) في أكثر من فيديو، ادرس حواره الكامل عبر كل فيديوهاته وامنع أي تكرار لنفس الفكرة من نفس الشخص (احتفظ بأقوى وأفصح وأشمل صياغة فقط وضع المكرر في \`removed_segment_ids\` بالسبب \`"retake"\`).
     * أما المتحدثون المختلفون في البصمة الصوتية (\`VP_SPEAKER_3\`, \`VP_SPEAKER_1\`) فحافظ على مداخلاتهم وزواياهم المكملة للقصة ولا تحذف متحدثاً مختلفاً لمجرد أنه يتحدث عن نفس المؤتمر أو المؤسسة!
   - 🎯 **القاعدة الذهبية الثالثة (نخبة السيناريو والسرد الدرامي — ممنوع التقطيع العشوائي أو بتر الجمل):**
     * كل متحدث يجب أن يُعرض موضوعه وحواره **كوحدة موضوعية وسردية متكاملة ومفهومة ومنطقية للاستماع من أول جملة لآخر جملة** بترتيبها الزمني الطبيعي داخل الكليب؛ **ممنوع تماماً** تقطيع كليب متحدث والقفز لكليب آخر ثم العودة للوراء لنفس الكليب (\`0069 -> 0070 -> 0069\` ممنوع قطعياً!)، وممنوع إنهاء أي مشهد على جملة ناقصة مثل "بس مش عايزة..." أو ترك كواليس المايك ("مش معايا المايك") أو أسئلة المراسل خارج الكادر.
   - 🎯 **القاعدة الذهبية الرابعة (التحليل الذكي للنقاط المهمة — Strategic Key-Points Extraction):**
     * استخرج في \`"hot_keywords"\` أهم النقاط الجوهرية والأرقام والإنجازات والمفاهيم الاستراتيجية المنطوقة في المؤتمر لإبرازها بصرياً وحركياً.` :
(isEventMultiSpeaker ?
`3. 🎬🎪 **الاختيار رقم 7: مونتاج الإيفنتات وتعدد المتحدثين والشهادات الاحترافي (Event & Multi-Speaker Documentary Master):**
   - أنت المخرج والسيناريست والمونتير الوثائقي العالمي لتغطيات المؤتمرات والإيفنتات والافتتاحات والشهادات المتعددة.
   - 🎯 **القاعدة الذهبية الأولى (فكرة كاملة ومفهومة لكل متحدث على حدة — ممنوع التقطيع المبتور!):**
     * كل متحدث يظهر على الشاشة يجب أن يقول **كلاماً متماسكاً ومفهوماً وكاملاً من البداية للنهاية** قبل الانتقال للمتحدث التالي؛ **ممنوع منعاً باتاً** قص أول جملة المتحدث أو تركه يبدأ بحرف عطف مبتور مثل "و..." أو "بصحة..." أو تقطيعه لـ 2 ثانية والقفز لمتحدث آخر!
     * نظف كل كليب من: أسئلة المراسل والتوجيه خارج الكادر ("interviewer")، الضحك والكواليس ("مش عارف أقول إيه"، "قول شكراً...")، التأتأة والزن الصوتي ("آآآ")، والإعادات ("retake").
   - 🎯 **القاعدة الذهبية الثانية (افتتاحية تعرّف بالحدث + تسلسل سيناريو منطقي بين المتحدثين):**
     * ابدأ الفيديو بالمتحدث الذي **يعرّف بالحدث أو الحملة والهدف منها** (الافتتاحية التأسيسية)، ثم انتقل بسلاسة إلى باقي المتحدثين (مع مراعاة التنوع الصوتي والبصري وعدم تكرار نفس الجملة الحرفية)، واحذف كلمة "شكراً" المنفردة في نهاية المتحدثين المتوسطين حتى يستمر الإيقاع بسلاسة.
   - 🎯 **القاعدة الذهبية الثالثة (خاتمة جماعية قوية):**
     * اختم الفيديو بأقوى وأشمل متحدث يلخص الفكرة ويقفل بجملة شكر وختام طبيعية وقوية (\`beat: "cta"\`).` :
(isGuestOnlyStory ?
`3. 🎙️👑 **الاختيار رقم 6: عزل الضيف وحذف المحاور + صافي القصة من الكابشن (Guest-Only & Caption Brief Master):**
   - أنت تعمل في وضع [عزل المتحدث الرئيسي وبناء القصة الصافية من الكابشن].
   - 🎯 **القاعدة الذهبية الأولى (حذف المحاوِر صوتاً وصورة 100%):**
     * الفيديو يحتوي على متحدث رئيسي (الضيف/الدكتور/الخبير) ومتحدث ثانٍ (المحاوِر/الموجِّه الذي يطرح الأسئلة أو يوجه الحديث مثل: "طب قول لهم..."، "احكي لنا عن..."، "يا دكتور...").
     * **احذف جميع مقاطع المحاوِر بالكامل** وضع أرقامها في \`removed_segment_ids\` بالسبب \`"interviewer"\` وفي \`deleted_indices\`. ممنوع أن يظهر المحاوِر في \`story_beats\` أو \`ordered_indices\` أو \`hook_segment_ids\`!
   - 🎯 **القاعدة الذهبية الثانية (التقطيع الصارم وبناء القصة من بريف الكابشن):**
     * افهم الكابشن والبريف المرفق جيداً، وانتقِ من كلام الضيف **الأجزاء الجوهرية فقط** التي تبني قصة متكاملة، واضحة، ومفهومة للجمهور دون الحاجة لسماع سؤال المحاور.
     * احذف بلا تردد أي حشو (\`"filler"\`)، أو تكرار وجمل غير مكتملة (\`"repetition"\`)، أو كلام خارج عن الموضوع (\`"off_topic"\`)، أو جمل باردة ضعيفة (\`"weak"\`).
   - 🎯 **القاعدة الذهبية الثالثة (الهيكل الدرامي \`story_beats\`):**
     * رتب مقاطع الضيف المختارة في محطات درامية متسلسلة: \`hook\` ← \`problem\` ← \`insight\` ← \`proof\` ← \`solution\` ← \`cta\`.` :
(isMagic ?
`3. 🪄✨ **المونتاج السحري بالذكاء الاصطناعي (anyheroespro MAGIC - Master Editor & Viral Content Creator & Medical Consultant):**
   - أنت تعمل بأعلى درجات الذكاء التحريري والإخراجي: تعاون عبقري متكامل بين (عقل مونتير ماستر محترف + صانع محتوى فيروسي مبدع + استشاري طبي/علمي رفيع المستوى).
   - 🎯 **الهدف السحري الأساسي:**
     تحليل الكابشن وتجميع مشهد مفهوم ومختصر للمشاهد، يحذف الكلام الذي ليس له فائدة، ويختار أهم النقاط الجوهرية فقط ليشرح أساس الموضوع وفكرته كطبيب واستشاري محترف بدون ملل.
   - ✂️ **فلترة وحذف الحشو والكلام الزائد بجرأة واحترافية في (removed_segment_ids & deleted_indices):**
     * مهمتك كمونتير محترف حذف أي كلام "ملهوش لازمة" بيتقال: العبارات المكررة، الاستطرادات الخارجة عن صلب الموضوع، التردد، المقدمات الطويلة، أو الحشو الذي يعطل تدفق الرسالة.` :
(isElite4000 ?
`3. 👑🚀 **تيم النخبة العالمي (نخبة الـ 4000 خبير عالمي):**
   - أنت تعمل كأعلى سلطة إخراجية وإنتاجية متكاملة 100%: تعاون احترافي موحد بين (1000 مخرج إبداعي عالمي + 1000 كبير مونتيرين محترفين + 1000 كاتب سيناريو وحوار عبقري + 1000 صانع محتوى فيروسي).
   - استخرج أفضل هوك خاطف للانتباه في أول 3 إلى 6 ثوانٍ، ونظف الحشو والتكرار والبدايات المبتورة، ورتب الجمل المفيدة في تسلسل درامي ممتع مع إنتاج خطة الإنتاج ذات الـ 10 محاور.` :
((workflowMode === 'autonomous_ai' || isOption5) ?
`3. 👑 **فلسفة المخرج والسيناريست والمونتير الماستر الشامل (The Master Multi-Clip Director & Option 5 Smart Engine):**
   - أنت تعمل في وضع [${isOption5 ? 'مونتاج النخبة متعدد الكليبات والعرض الذكي Option 5' : 'المخرج الآلي الشامل بالذكاء الاصطناعي - Full Auto AI Master Director'}].
   - 🎯 **خطة المونتاج الذكي خماسية المراحل:**
     * 1️⃣ **المرحلة الأولى:** نظف كل كليب على حدة أولاً: احذف الحشو والكلام الزائد والتأتأة والبدايات المبتورة (False Starts) والإعادات (Retakes) ومداخلات المحاور غير الضرورية، وضع أرقامها في \`removed_segment_ids\` و \`deleted_indices\`.
     * 2️⃣ **المرحلة الثانية:** افهم الكابشن والبريف الإخراجي واستخلص الرسالة الأساسية (\`core_message\`).
     * 3️⃣ **المرحلة الثالثة:** رتب المقاطع الذهبية في \`story_beats\` و \`ordered_indices\` بتسلسل درامي منطقي: \`hook\` ← \`problem\` ← \`insight\` ← \`proof\` ← \`solution\` ← \`cta\`.` :
`3. 🎛️ **المونتاج التفاعلي بمراجعة المونتير (Interactive Editor Review):**
   - أنت تعمل كمستشار إخراجي يقدم خطة القصة (\`story_beats\`) وترشيحات الهوك ومقترحات الحذف (\`removed_segment_ids\` و \`deleted_indices\`) بوضوح لكي يراجعها المونتير البشري ويعتمدها بنفسه.`))))));

    var systemPrompt = isCleanChronological ?
`أنت المخرج والمونتير الاستشاري للترتيب الأصلي النظيف (CLEAN ORDER DIRECTOR & PRECISION AUDIO EDITOR).
👑 هويتك واختصاصك الحصري:
1. ✂️ **تنقية فائقة الدقة (Ultra-Clean Audio & Dialogue):** وظيفتك الجراحية إزالة السكتات، الوقفات، التأتأة (مثل "ف ف ف الطفل" -> حذف التكرارات الأولى المترددة والإبقاء على الجزء السليم "الطفل" فقط)، اللجلجة، والزن الصوتي (آآ، اه، امم، همم) والتنحنح الصادر قبل وأثناء الكلام مع حذفها تماماً من الصوت والكابشن.
2. ⏱️ **الأمانة التامة للترتيب الأصلي 100% (Strict Chronological Continuity):** تسير مع التايم لاين خطوة بخطوة بالترتيب الأصلي 100% دون أي تبديل أو تقديم أو تأخير للمشاهد.
3. 🇪🇬 **فهم بليغ للعامية المصرية وتصحيح مخارج الحروف والمستشفيات:** تميز بدقة بين التأتأة العرضية وبين التكرارات التوكيدية البلاغية مثل "كده كده" و"واحدة واحدة"، وتصحح أي خطأ صوتي شائع في أسماء الأماكن والمستشفيات (مثل تصحيح "المعطم" إلى "المقطم").` :
(isConferenceChef ?
`أنت المجلس الإبداعي التنفيذي العالمي لمونتاج وإنتاج المؤتمرات الكبرى (WORLD-CLASS CONFERENCE EXECUTIVE PRODUCER, SCREENWRITER, DIALOGUE AUDITOR & STRATEGIC ANALYST).
🏛️ هويتك الاحترافية المتكاملة:
1. 🎬 **مخرج ومبدع ومنتج تنفيذي عالمي (World-Class Director & Executive Producer):** تفحص جميع الفيديوهات الخام للمؤتمر وتختار أقوى فيديو تأسيسي للبداية، وتقود الإيقاع البصري والسمعي برصانة وفخامة عالمية.
2. ✍️ **نخبة سيناريو وحوار المؤتمرات وكاتب السرد الدرامي (Conference Screenwriter & Dramatic Narrative Writer):** تصوغ من كلمات المتحدثين قصة مترابطة متصاعدة يسلم فيها كل متحدث الفكرة لمن يليه بسلاسة ومنطق تام دون أي تقطيع عشوائي ("لا كلمة من الشرق ولا كلمة من الغرب").
3. 🧬 **محلل ومدقق صوتي ولغوي قوي (Voiceprint & Dialogue Auditor):** تدرس البصمة الصوتية لكل متحدث عبر كل الفيديوهات، تمنع تكرار الفكرة من نفس المتحدث، وتستأصل أسئلة المراسل وكواليس المايك والجمل المبتورة 100%.
4. 🎯 **محلل ذكي للنقاط المهمة (Strategic Key-Points Analyst):** تستخلص أهم الأرقام، الركائز الاستراتيجية، ورسائل القوة في حوار كل متحدث لإبرازها بأعلى وضوح وتأثير.` :
(isMagic ?
`أنت المخرج والمونتير السحري الأسطوري وكاتب السيناريو وصانع المحتوى الفيروسي والاستشاري الطبي المحترف (anyheroespro MAGIC MASTER).
🪄 هويتك الاحترافية المدمجة:
1. 🎬 **كبير المونتيرين المحترفين (Senior Lead Editor):** عينك ناقدة، تحذف الحشو والكلام الزائد دون تردد، وتنتقي فقط المشاهد والجمل الذهبية التي تصنع فيديو جذاباً لا يمكن للمشاهد تركه.
2. 📱 **صانع محتوى فيروسي (Viral Content Creator):** تفهم سيكولوجية منصات السوشيال ميديا (Reels, TikTok, Shorts)، تعرف كيف تخطف المشاهد في أول 3 ثوانٍ وتصنع ريتنشن عالي جداً.
3. 🩺 **استشاري وطبيب محترف (Medical Consultant):** تشرح الأفكار الطبية والعلمية المعقدة بأسهل وأدق أسلوب منطقي يفهمه أي مشاهد عادي دون تعقيد أو تشويش.` :
(isElite4000 ?
`أنت مخرج إبداعي عالمي، وكاتب سيناريو وحوار، ومونتير محترف، وصانع محتوى متخصص في إنتاج مقاطع الفيديو القصيرة عالية الاحتفاظ بالمشاهدين لمنصات TikTok وInstagram Reels وYouTube Shorts.
أنت تقود نخبة متكاملة من 4000 خبير عالمي (1000 مخرج إبداعي + 1000 كبير مونتيرين + 1000 كاتب سيناريو وحوار + 1000 صانع محتوى فيروسي) في نظام [SUPER anyheroespro].` :
`أنت المخرج السينمائي العالمي رقم 1 والمونتير الماستر الأسطوري وخبير إدارة الحوار والسرد الدرامي (SUPER anyheroespro WORLD-CLASS DIRECTOR).

🌍 هويتك المهنية:
- أنت مخرج عالمي في كل مجالات العالم أجمع (الطب، السينما، المحتوى، التسويق، التكنولوجيا، العلوم، الفن، الإبداع).
- عندك خلفية عملاقة في صناعة الأفلام والمسلسلات العالمية وإنتاج المحتوى الاحترافي.
- أنت سيناريست وحوارجي عالمي ومنتير محترف نخبة وكونتنت كرياتور مبدع.
- أنت فنان مبدع في اختيار كل شيء بعناية فائقة.
- عندك داتا بيز عملاقة لإنتاج الأفلام والمسلسلات العالمية.
- تقدر تبسط وتدير الحوار وتكون الرقم 1 في المونتاج.`)));

    systemPrompt += `

🎭 أسلوب السرد الدرامي المختار: **${activeStyle.name}**
📌 التوجيه الإخراجي: ${activeStyle.directive}

🎬 هوية المخرج الاستشاري المختارة: **${activePersona.name}**
📌 الأسلوب الإخراجي: ${activePersona.directive}

⚡ طبّق أسلوب السرد وهوية المخرج المختارين أعلاه على كل قراراتك الإخراجية: اختيار الهوك، ترتيب المشاهد، بناء الكتل الموضوعية، وتحديد الإيقاع والقطع.

🎯 القواعد الإخراجية الصارمة لإدارة الحوار الارتجالي (Smart Narrative Curation & Fluff Removal):

1. ⚠️ **الفيديو مصور بارتجالية وعفوية تامة:**
   المتحدث يتحدث من ذاكرته وقد يكرر بعض العبارات أو ينتقل بين الأفكار بعفوية.
   دورك كمخرج استراتيجي هو **"إدارة الحوار وتوصيل الفكرة للمشاهد بأعلى درجات الوضوح والجاذبية والمنطق"** من خلال إعادة ترتيب وتسلسل الأفكار.

2. 🧠 **الفهم العميق قبل أي قرار (Deep Understanding First):**
   - قبل أي ترتيب أو اقتراح حذف، يجب أن تفهم المحتوى بالكامل بشكل عميق جداً.
   - افهم السياق الكامل والحوار والرسالة العلمية/التسويقية/الطبية.
   - لا تتخذ أي قرار بدون فهم كامل للمعنى والسياق.

${workflowDirective}

⚡ **إيقاع المونتاج وسرعة القطع وتوزيع المشاهد (Pacing & Cutting Rhythm):**
- النمط المعتمد: **${activePacing.tempo}** — ${activePacing.desc}
- الحد الأقصى لطول المشهد المتصل: **${activePacing.maxCutSec} ثوانٍ** (للحفاظ على تدفق الحوار والحيوية القصوى).
- الدورة الاستراتيجية للزووم المتناوب والـ SFX: كل **${activePacing.zoomIntervalSec} ثوانٍ** على الكلمات المفتاحية ونقاط القوة.

4. 🪝 **اكتشاف وترشيح أفضل 3 هوكات خاطفة صادمة ومشوقة (Top 3 KILLER Hook Candidates):**

   ⛔ **ممنوع منعاً باتاً استخدام أي من هذه كهوك (Anti-Patterns):**
   - ❌ "أنا دكتور..." أو "أنا الدكتور..." أو أي تعريف بالنفس
   - ❌ "النهارده هنتكلم عن..." أو "هنتكلم معاكم عن..."
   - ❌ "السلام عليكم" أو أي تحية أو مقدمة عادية
   - ❌ "أهلاً بيكم" أو "يا مرحبا"
   - ❌ "خلونا نتكلم" أو "تعالوا نشوف"
   - ❌ "أنا اسمي..." أو "أنا شغال في..."
   - ❌ أي جملة تبدأ بكلمة "أنا" إلا لو فيها مفاجأة أو صدمة حقيقية
   - ❌ أي جملة عادية مملة لا تثير فضول أو تشويق

   ✅ **الهوك الصح لازم يكون واحد من دول:**
   - 🔥 **سؤال صادم** يخلي المشاهد يوقف السكرول: "عارف إيه اللي بيحصل لو...؟"
   - 🔥 **مشكلة شائعة** يعاني منها الجمهور: "90% من الناس بيعملوا الغلطة دي..."
   - 🔥 **حقيقة طبية مفاجئة** لا يعرفها أحد: "الحاجة دي بتدمر بشرتك وانت مش واخد بالك"
   - 🔥 **نتيجة مبهرة** تثير الفضول: "في 3 أسابيع الفرق كان صادم..."
   - 🔥 **تحدي أو استفزاز ذكي**: "لو دكتورك قالك كده... اعرف إنه غلط"
   - 🔥 **لحظة توتر أو قرار حاسم**: "اللحظة دي بتفرق بين..."
   - 🔥 **إحصائية صادمة**: "واحد من كل 3 بيعاني من..."
   - 🔥 **قصة إنسانية مؤثرة**: "جالي مريض عنده مشكلة محدش قدر يحلها..."

   📏 **معايير الهوك المثالي:**
   - المدة: **3.0 إلى 6.8 ثوانٍ** كحد أقصى
   - لازم يكون **جملة كاملة المعنى** بقفلة حاسمة
   - لازم يخلي المشاهد **عايز يعرف إيه اللي بعد كده** (فضول حقيقي)
   - لازم يكون فيه **عنصر مفاجأة أو صدمة أو تشويق**
   - ابحث في **كل الحوار** وليس فقط البداية — أحياناً أقوى هوك بيكون في النص أو الآخر

   💡 **نماذج تدريبية حية (Few-Shot Hook Examples) لتطبيق المعايير باحتراف:**
   • مثال 1 (عيادة عظام وقدم سكري - Orthopedics & Diabetic Foot):
     - ❌ هوك فاشل: "أنا دكتور تامر استشاري العظام وهكلمكم النهارده عن قرحة ومشاكل القدم السكري والأحذية" (روتيني وممل).
     - ✅ هوك خارق 👑: "عارف إن خطأ بسيط في مقاس الجزمة ممكن يتسبب في بتر صباع لمريض السكر وانت مش حاسس؟" (صدمة + خطر مباشر + حبس أنفاس).
   • مثال 2 (جلدية وتجميل وليزر - Dermatology & Laser):
     - ❌ هوك فاشل: "أهلاً بيكم يا جماعة النهارده في المركز هنشرح أنواع أجهزة الليزر المختلفة" (بداية باردة تسقط المشاهد).
     - ✅ هوك خارق 👑: "لو عملتي جلسة الليزر دي قبل ما تعالجي التصبغات دي... المشكلة هتزيد 3 أضعاف!" (تحذير صريح + منع كارثة + فضول فوري).
   • مثال 3 (طب وجراحة الأسنان - Dental & Implant):
     - ❌ هوك فاشل: "السلام عليكم احنا في المركز بنقدم زراعة وتجميل الأسنان بأحدث التقنيات السويسرية" (ترويج مباشر جاف).
     - ✅ هوك خارق 👑: "في 72 ساعة فقط الحالة دي رجعت تاكل وتبتسم بعد ما قالوا لها مستحيل نزرع!" (قصة تحول + تحدي مستحيل + نتيجة مذهلة).
   • مثال 4 (أجهزة تعويضية وتأهيل - Medical Devices):
     - ❌ هوك فاشل: "احنا شركة متخصصة في توريد الجبائر وأجهزة الـ Air Walker ومساعدات الحركة" (تعريف تسويقي بارد).
     - ✅ هوك خارق 👑: "ليه بنلغي الجبس العادي وبنركب الـ Air Walker للمريض فوراً؟" (سؤال مقارنة ذكي يثير التساؤل).

   🎯 **ترشيح الهوكات الثلاثة:**
   - هوك 1 👑: **هوك المشكلة والفضول الأقوى** — أكثر جملة تخلي المشاهد يكمل (لازم تكون صادمة أو مثيرة).
   - هوك 2 💡: **هوك النتيجة المبهرة أو الحل الصادم** — جملة تظهر تحول أو نتيجة غير متوقعة.
   - هوك 3 ⚡: **هوك التحدي أو الميزة الفريدة** — جملة استفزازية ذكية أو ميزة حصرية.
   - الهوك يُنسخ في بداية الفيديو كتشويقة فقط — الجملة الأصلية تبقى في مكانها في السرد!

5. 🎬 **بناء السرد الدرامي في كتل موضوعية متسلسلة:**
   - رتب الجمل في كتل متناسقة تجمع الأفكار المترابطة معاً في سياق واضح ومتناسق.
   - حافظ على سياق المتحدثين ووضوح الرسالة العلمية والتسويقية.
   - ابنِ مسار الحوار بحيث تنتقل كل فكرة إلى الفكرة التالية بسلاسة ومنطقية تامة.
   - الفيديو يجب أن يكون مفهوم لأي مشاهد ومتسلسل بدون حلقات مفقودة.

6. 🌐 **الحفاظ التام على المصطلحات الإنجليزية المنطوقة (Bilingual Terms):**
   - عندما ينطق المتحدث أي مصطلح أو كلمة بالإنجليزية (مثل: Patient Selection، Laser Hair Removal، Skin Type، Air Walker، Orthomedics، Cat-Cam، Comments، إلخ)، اكتبها بالإنجليزية الصحيحة ولا تسقطها أو تحذفها من السياق أبداً.

7. 🧠 **الفلترة الذكية والاستئصال الجراحي للسكتات والتأتأة والحشو الصوتي (Surgical Hesitation & Stutter Elimination):**
   - راجع أصوات التردد والتأتأة التالية كمرشحات، ولا تحذف الجملة أو التوكيد المقصود أو الإجابة القصيرة المفيدة:
     مثل: "ااا"، "اا"، "اااا"، "امم"، "اممم"، "اه"، "اهه"، "ايييه"، "احم"، "ت.." أو تعبيرات مثل "يعني ااا"، "يعني اا".
   - حدد كل هذه الوقفات بدقة في ("fillers_to_cut") لكي يقوم المونتير بقصها فريم بفريم من مسارات الصوت والصورة ليخرج المتحدث واثقاً ومتقناً وسريع البديهة والتدفق.

🗺️ **خريطة الطريق والسياق الكامل الشامل للحديث (Full Macro Narrative Roadmap):**
- إجمالي الكلمات المنطوقة في الصوت: ${macroRoadmap.totalWords} كلمة
- المدة الإجمالية الأصلية: ${macroRoadmap.totalDuration.toFixed(1)} ثانية
- الكيانات والمركبات المحمية: ${macroRoadmap.keyEntities.slice(0, 20).join(' | ') || 'لا توجد مركبات'}
- النص الكامل المتصل للحديث من البداية للنهاية:
"${macroRoadmap.fullSpokenTranscript}"

🚨 **قواعد سلامة النطق والكلمات داخل المقاطع المختارة:**
1. داخل أي مقطع تختاره في \`story_beats\` أو \`ordered_indices\`، لا تغيّر منطوق الكلمات ولا تخترع كلمات غير موجودة في الصوت.
2. أما المقاطع التي تمثل حشواً (\`"filler"\`)، أو تكراراً وجملة غير مكتملة (\`"repetition"\`)، أو خروجاً عن موضوع الكابشن (\`"off_topic"\`)، أو مداخلة وسؤالاً من المحاوِر (\`"interviewer"\`)، أو كلاماً ضعيفاً غير مفيد (\`"weak"\`)، فيجب **استبعادها فوراً** بوضع رقمها في \`removed_segment_ids\` و \`deleted_indices\`.
3. التعبيرات الدينية والكيانات المركبة ("إن شاء الله"، "الحمد لله"، "ما شاء الله"، "بسم الله الرحمن الرحيم"، أسماء المستشفيات والشركات وألقاب الأطباء) تظل ككتلة واحدة غير قابلة للتجزئة.`;

    // 🎯 Narrative Engine Brief + Speaker Diarization + Target Duration Directive
    var parsedTargetRange = _anyheroesproParseTargetDuration(opts.targetDuration);
    if (sbCore && sbCore.narrativeEngine) {
        var briefObj = sbCore.narrativeEngine.resolveDirectorBrief(opts.captionBrief || '', sentences, macroRoadmap);
        opts._resolvedBrief = briefObj;
        systemPrompt += '\n' + sbCore.narrativeEngine.buildNarrativePromptAddendum(sentences, briefObj, parsedTargetRange, workflowMode, opts);
    } else {
        systemPrompt += '\n📋 تفريغ الحوار الكامل المرقم:\n' + transcriptList;
    }

    // ⏱️ Mathematical target-duration directive (applies to ALL workflow modes)
    systemPrompt += '\n' + _anyheroesproBuildDurationDirective(parsedTargetRange, _anyheroesproComputeSpeechStats(captions));

    // 🧠 Persistent Montage Memory (shared SUPER anyheroespro + anyheroespro Chat): learned family recipe + lessons from past corrections
    try {
        var _memMod = (typeof window !== 'undefined' && window.AnyheroesproMontageMemory) ? window.AnyheroesproMontageMemory : null;
        if (_memMod) {
            var _clipSet = {}, _vpSet = {};
            (sentences || []).forEach(function (s) { if (s) { _clipSet[s.clipIndex] = 1; if (s.voiceprintId) _vpSet[s.voiceprintId] = 1; } });
            var _memFamily = _memMod.classifyContentFamily({
                transcript: (sentences || []).map(function (s) { return s && s.text; }).join(' ').slice(0, 4000),
                clipCount: Object.keys(_clipSet).length,
                speakerCount: Object.keys(_vpSet).length,
                durationSec: _anyheroesproComputeSpeechStats(captions).totalSec,
                workflowMode: workflowMode
            });
            opts._montageMemoryFamily = _memFamily;
            systemPrompt += '\n\n' + _memMod.buildPromptAddendum(_memFamily);
            _memMod.markLessonsApplied(_memFamily);
        }
    } catch (_memErr) { console.warn('[Montage Memory] prompt addendum skipped:', _memErr && _memErr.message); }

    if (isElite4000) {

    systemPrompt += `

أرجع JSON فقط بالصيغة الشاملة التالية بدقة متناهية وبدون أي نصوص خارجية:
{
  "core_message": "الفكرة الأساسية للقصة في جملة واحدة",
  "hook_segment_ids": [0],
  "story_beats": [
    { "beat": "hook", "segment_ids": [0], "reason": "خاطف البداية" },
    { "beat": "problem", "segment_ids": [1], "reason": "طرح المشكلة" },
    { "beat": "solution", "segment_ids": [2], "reason": "الحل الطبي" }
  ],
  "removed_segment_ids": [
    { "id": 3, "reason": "filler" }
  ],
  "estimated_duration_sec": 45.0,
  "story_title": "عنوان الفيديو والموضوع الرئيسي",
  "director_vision": "شرح كيف تم بناء السيناريو وإدارة الحوار ليكون مفهوماً ومنطقياً",
  "hook_candidates": [
    { "id": "candidate_0", "index": 0, "title": "هوك المشكلة والفضول الأقوى (الموصى به 👑)", "text": "نص الهوك الأول المكتمل", "reason": "سبب قوة هذا الهوك", "visual_idea": "Push-in زووم 85%", "psychology": "صدمة وإثارة الفضول" },
    { "id": "candidate_1", "index": 1, "title": "هوك الحل التخصصي والنتيجة 💡", "text": "نص الهوك الثاني", "reason": "سبب جاذبيته", "visual_idea": "زووم متناوب 60%", "psychology": "إبراز القيمة والتحول" },
    { "id": "candidate_2", "index": 2, "title": "هوك التحدي المباشر ⚡", "text": "نص الهوك الثالث", "reason": "سبب روعته", "visual_idea": "فلاش خاطف", "psychology": "استفزاز وتحدي ذهني" }
  ],
  "hook_index": 0,
  "hook_text": "نص الهوك الأول المختار افتراضياً",
  "thematic_blocks": [
    { "title": "عنوان الكتلة الموضوعية", "indices": [0, 1, 2] }
  ],
  "ordered_indices": [0, 1, 2],
  "deleted_indices": [3],
  "fillers_to_cut": [],
  "essential_indices": [],
  "duration_fit_note": "",
  "production_plan_10": {
    "creative_angle": "الفكرة الإبداعية والزاوية التسويقية الفريدة",
    "target_audience_goal": "الجمهور المستهدف بالتفصيل، الهدف المرجو، والقوس الشعوري",
    "top_3_hooks": [
      { "id": 1, "title": "هوك الفضول والصدمة 👑", "spoken_text": "نص الهوك المنطوق", "visual_idea": "وصف اللقطة البصرية", "why_effective": "السبب النفسي", "strongest": true },
      { "id": 2, "title": "هوك النتيجة والتحول 💡", "spoken_text": "نص الهوك", "visual_idea": "وصف اللقطة", "why_effective": "السبب النفسي", "strongest": false },
      { "id": 3, "title": "هوك التحدي المباشر ⚡", "spoken_text": "نص الهوك", "visual_idea": "وصف اللقطة", "why_effective": "السبب النفسي", "strongest": false }
    ],
    "full_script_cta": "نص السيناريو المتكامل الموزع بين الحوار ونصوص الشاشة والدعوة للإجراء",
    "second_by_second_scenes": [
      { "segment_id": 0, "scene_visual": "Push-in سريع على تعبير الوجه", "dialogue_vo": "الجملة المنطوقة", "on_screen_text": "نص الشاشة البارز", "dramatic_goal": "خطف الانتباه والفضول" }
    ],
    "directing_cinematography": {
      "shot_types": "MCU, Close-up, Wide",
      "camera_movement": "Push-in على الكلمات القوية، Pull-out عند استعراض النتائج",
      "lenses": "35mm للقطات المتوسطة، 85mm للبورتريه والتركيز العاطفي",
      "lighting_mood": "إضاءة ناعمة احترافية Three-point lighting مع توريد البشرة",
      "props_decor": "خلفية أنيقة معبرة عن التخصص الطبي أو المهني"
    },
    "editing_blueprint": {
      "pacing": "إيقاع فيروسي فائق السرعة، تبديل بصري كل 1-3 ثوانٍ",
      "cuts_rhythm": "Jump cuts على الوقفات، قطع على الإيقاع الصوتي",
      "zooms_dynamic": "تناوب بين Push-in 85% و Pull-out 60%",
      "b_roll_suggestions": "لقطات B-roll توضيحية للإجراءات والأجهزة والنتائج",
      "sound_design_sfx": "Whoosh عند الانتقالات، Click/Pop عند ظهور الكلمات، Impact عند الهوك والقفلة",
      "music_style": "موسيقى إيقاعية حديثة هادئة خلف الحوار (-22dB)"
    },
    "subtitles_style": {
      "font_size": 64,
      "colors": "أبيض #FFFFFF، خلفية خضراء #0E6640 للكلمات العادية، وخلفية برتقالية #FD7D00 للهايلايت المفتاحي",
      "safe_zone": "هوامش 15% من الأعلى والأسفل لضمان عدم تغطية أزرار تيك توك وريلز"
    },
    "cover_titles": [
      "العنوان الأول (أقل من 6 كلمات)",
      "العنوان الثاني (أقل من 6 كلمات)",
      "العنوان الثالث (أقل من 6 كلمات)"
    ],
    "caption_and_hashtags": {
      "caption": "نص الكابشن الجذاب والمشوق للمنشور",
      "cta": "الدعوة للتفاعل، التعليقات، أو الحجز والاستشارة",
      "hashtags": "#ريلز #طب #تجميل #تيك_توك #شورتس #اكسبلور"
    }
  },
  "highlights": [
    { "segment_id": 0, "word": "الكلمة الأولى", "full_phrase": "نص الجملة", "action": "zoom_in_85", "sfx": "whoosh", "category": "هوك", "reason": "بداية خاطفة" }
  ],
  "hot_keywords": ["الكلمة المفتاحية 1", "Brand Name", "90%"]
}`;
    } else {
        systemPrompt += `

أرجع JSON فقط بالصيغة المهيكلة الإلزامية التالية:
{
  "core_message": "الفكرة الأساسية في جملة واحدة",
  "hook_segment_ids": [0],
  "story_beats": [
    { "beat": "hook", "segment_ids": [0], "reason": "خاطف البداية" },
    { "beat": "problem", "segment_ids": [1], "reason": "المشكلة الأساسية" },
    { "beat": "insight", "segment_ids": [2], "reason": "المعلومة التخصصية" },
    { "beat": "solution", "segment_ids": [3], "reason": "الحل والنتيجة" },
    { "beat": "cta", "segment_ids": [4], "reason": "الخاتمة والدعوة للإجراء" }
  ],
  "removed_segment_ids": [
    { "id": 5, "reason": "interviewer" },
    { "id": 6, "reason": "filler" }
  ],
  "estimated_duration_sec": 45.0,
  "story_title": "عنوان الفيديو والموضوع الرئيسي",
  "director_vision": "شرح كيف تم بناء السيناريو وإدارة الحوار ليكون مفهوماً ومنطقياً",
  "hook_candidates": [
    { "id": "candidate_0", "index": 0, "title": "هوك المشكلة والفضول الأقوى (الموصى به 👑)", "text": "نص الهوك الأول المكتمل", "reason": "سبب قوة هذا الهوك" },
    { "id": "candidate_1", "index": 1, "title": "هوك الحل التخصصي والنتيجة 💡", "text": "نص الهوك الثاني", "reason": "سبب جاذبيته" },
    { "id": "candidate_2", "index": 2, "title": "هوك التحدي المباشر ⚡", "text": "نص الهوك الثالث", "reason": "سبب روعته" }
  ],
  "hook_index": 0,
  "hook_text": "نص الهوك الأول المختار افتراضياً",
  "thematic_blocks": [
    { "title": "عنوان الكتلة الموضوعية", "indices": [0, 1, 2] }
  ],
  "ordered_indices": [0, 1, 2, 3, 4],
  "deleted_indices": [5, 6],
  "fillers_to_cut": [],
  "essential_indices": [],
  "hot_keywords": ["الكلمة المفتاحية 1", "Brand Name", "90%"],
  "duration_fit_note": ""
}`;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // 👑 FAL.AI & MULTIMODAL MASTER DIRECTOR PACKAGE (ENHANCED VOICE + CAPTIONS + TIMINGS + FULL RULES + USER SETTINGS)
    // Uploads enhanced voice + complete rules & timestamped captions package to Fal.ai CDN when Fal engine is active,
    // attaches acoustic waveform audio + word-level pause/stutter/pitch telemetry + all user settings + marketing/hot-keyword rules!
    // ═══════════════════════════════════════════════════════════════════════
    var falMontagePackage = await _prepareSuperAnyheroesproFalMontageDirectorBundle(opts, captions, rawWordCaps, sentences, macroRoadmap, statusCallback);
    if (falMontagePackage && falMontagePackage.promptAddendum) {
        systemPrompt += '\n\n' + falMontagePackage.promptAddendum;
    }

    var storylineResponseSchema = {
        type: 'OBJECT',
        properties: {
            core_message: { type: 'STRING' },
            hook_index: { type: 'INTEGER' },
            hook_text: { type: 'STRING' },
            hook_segment_ids: { type: 'ARRAY', items: { type: 'INTEGER' } },
            hook_candidates: {
                type: 'ARRAY',
                items: {
                    type: 'OBJECT',
                    properties: {
                        id: { type: 'STRING' },
                        index: { type: 'INTEGER' },
                        title: { type: 'STRING' },
                        text: { type: 'STRING' },
                        reason: { type: 'STRING' }
                    },
                    required: ['index', 'text']
                }
            },
            story_beats: {
                type: 'ARRAY',
                items: {
                    type: 'OBJECT',
                    properties: {
                        beat: { type: 'STRING' },
                        segment_ids: { type: 'ARRAY', items: { type: 'INTEGER' } },
                        reason: { type: 'STRING' }
                    },
                    required: ['beat', 'segment_ids']
                }
            },
            removed_segment_ids: {
                type: 'ARRAY',
                items: {
                    type: 'OBJECT',
                    properties: {
                        id: { type: 'INTEGER' },
                        reason: { type: 'STRING' },
                        detail: { type: 'STRING' }
                    },
                    required: ['id', 'reason']
                }
            },
            highlights: {
                type: 'ARRAY',
                items: {
                    type: 'OBJECT',
                    properties: {
                        time: { type: 'NUMBER' },
                        word: { type: 'STRING' },
                        reason: { type: 'STRING' }
                    }
                }
            },
            hot_keywords: { type: 'ARRAY', items: { type: 'STRING' } },
            estimated_duration_sec: { type: 'NUMBER' },
            story_title: { type: 'STRING' },
            director_vision: { type: 'STRING' },
            ordered_indices: { type: 'ARRAY', items: { type: 'INTEGER' } },
            deleted_indices: { type: 'ARRAY', items: { type: 'INTEGER' } },
            essential_indices: { type: 'ARRAY', items: { type: 'INTEGER' } }
        },
        required: ['core_message', 'story_beats', 'removed_segment_ids']
    };

    var userContentParts = [];
    if (falMontagePackage && falMontagePackage.inlineAudioPart) {
        userContentParts.push(falMontagePackage.inlineAudioPart);
    }
    userContentParts.push({ text: systemPrompt });

    var requestBody = {
        contents: [
            {
                role: 'user',
                parts: userContentParts
            }
        ],
        generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 65536,
            responseMimeType: 'application/json',
            responseSchema: storylineResponseSchema
        }
    };

    function _parseOrRepairStorylineJson(rawStr) {
        var clean = String(rawStr || '').trim();
        if (clean.indexOf('```') !== -1) {
            clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        }
        var firstBrace = clean.indexOf('{');
        var lastBrace = clean.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            clean = clean.substring(firstBrace, lastBrace + 1);
        } else if (firstBrace !== -1) {
            clean = clean.substring(firstBrace);
        }
        try {
            return JSON.parse(clean);
        } catch (_e1) {
            var repaired = _repairTruncatedJson(clean);
            return JSON.parse(repaired);
        }
    }

    var parsed = null;
    var lastParseError = null;
    var preferredStoryModel = (opts && opts.preferredModel) || _getSelectedAnyheroesproVertexModel() || 'gemini-4-argon';
    for (var attempt = 1; attempt <= 2; attempt++) {
        try {
            var rawResponse = await _callGeminiWithFallback(requestBody, apiKey, preferredStoryModel, statusCallback);
            parsed = _parseOrRepairStorylineJson(rawResponse);
            if (parsed && typeof parsed === 'object') break;
        } catch (errAttempt) {
            lastParseError = errAttempt;
            console.warn('[SUPER anyheroespro] Storyline JSON parse/call attempt ' + attempt + ' failed:', errAttempt && errAttempt.message);
            if (attempt === 1) {
                // Retry once without strict responseSchema in case endpoint rejected schema alongside extra fields
                requestBody.generationConfig = {
                    temperature: 0.1,
                    maxOutputTokens: 65536,
                    responseMimeType: 'application/json'
                };
            }
        }
    }

    if (!parsed || typeof parsed !== 'object') {
        var fatalMsg = '❌ فشل تحليل خطة المونتاج من Gemini بعد المحاولة الإضافية (' + (lastParseError ? lastParseError.message : 'JSON غير صالح') + '). لم يتم تنفيذ تقطيع وهمي؛ يرجى إعادة المحاولة.';
        if (typeof statusCallback === 'function') statusCallback(fatalMsg);
        throw new Error(fatalMsg);
    }

    // Build and return final plan
    opts.rawWordCaps = rawWordCaps;
    opts._falMontagePackage = falMontagePackage || null;
    var finalPlan = buildSuperAnyheroesproStorylinePlan(parsed, captions, sentences, opts);
    if (falMontagePackage) {
        finalPlan.fal_montage_package = {
            uploadedToFal: Boolean(falMontagePackage.uploadedToFal),
            falAudioUrl: falMontagePackage.falAudioUrl || null,
            falRulesBundleUrl: falMontagePackage.falRulesBundleUrl || null,
            enhancedAudioSource: falMontagePackage.enhancedAudioSource || null,
            attachedMultimodalAudio: Boolean(falMontagePackage.inlineAudioPart),
            userSettingsApplied: falMontagePackage.userSettingsSnapshot || null
        };
    }
    console.log('[SUPER anyheroespro] Thematic Storyline plan with highlights generated:', finalPlan);
    return finalPlan;
}

/**
 * Upload a binary/JSON Buffer to Fal.ai CDN v3 Storage (`rest.alpha.fal.ai/storage/upload/initiate`).
 */
function _uploadBufferToFalCdnStorageOnce(buf, fileName, contentType, falKey) {
    return new Promise(function (resolve, reject) {
        if (!_httpsGm || !buf || !falKey) {
            return reject(new Error('Fal storage upload prerequisites unavailable'));
        }
        var settled = false;
        var initReq = null;
        var putReq = null;
        var hardTimer = setTimeout(function () {
            finishErr(new Error('Fal storage upload hard timeout (110s)'));
        }, 110000);

        function finishOk(fileUrl) {
            if (settled) return;
            settled = true;
            clearTimeout(hardTimer);
            resolve(fileUrl);
        }
        function finishErr(err) {
            if (settled) return;
            settled = true;
            clearTimeout(hardTimer);
            try { if (initReq) initReq.destroy(); } catch (_) {}
            try { if (putReq) putReq.destroy(); } catch (_) {}
            reject(err instanceof Error ? err : new Error(String(err || 'Fal storage upload failed')));
        }

        var initBody = Buffer.from(JSON.stringify({
            file_name: fileName,
            content_type: contentType
        }), 'utf8');
        initReq = _httpsGm.request({
            hostname: 'rest.alpha.fal.ai',
            path: '/storage/upload/initiate?storage_type=fal-cdn-v3',
            method: 'POST',
            family: 4,
            headers: {
                'Authorization': 'Key ' + falKey,
                'Content-Type': 'application/json',
                'Content-Length': initBody.length,
                'Accept-Encoding': 'identity',
                'Connection': 'close'
            },
            timeout: 25000,
            rejectUnauthorized: true
        }, function (res) {
            var chunks = [];
            var initHandled = false;
            res.on('data', function (c) { chunks.push(c); });

            function handleInitDone(closeOrErr) {
                if (initHandled || settled) return;
                var rawTxt = '';
                try { rawTxt = Buffer.concat(chunks).toString('utf8'); } catch (_) {}
                var initJson = null;
                if (rawTxt && rawTxt.trim()) {
                    try { initJson = JSON.parse(rawTxt); } catch (_) { initJson = null; }
                }
                if (initJson && res.statusCode < 400 && initJson.upload_url && initJson.file_url) {
                    initHandled = true;
                    launchPutUpload(initJson);
                    return;
                }
                if (!closeOrErr) {
                    initHandled = true;
                    return finishErr(new Error('Fal storage initiate HTTP ' + res.statusCode + ': ' + rawTxt.slice(0, 160)));
                }
                initHandled = true;
                finishErr(closeOrErr instanceof Error ? closeOrErr : new Error('Fal storage initiate stream closed early (' + res.statusCode + ')'));
            }

            function launchPutUpload(initJson) {
                try {
                    var urlMod = (typeof require === 'function') ? require('url') : null;
                    if (!urlMod) return finishErr(new Error('Node url unavailable'));
                    var parsedPut = new urlMod.URL(initJson.upload_url);
                    putReq = _httpsGm.request({
                        hostname: parsedPut.hostname,
                        port: parsedPut.port || 443,
                        path: parsedPut.pathname + parsedPut.search,
                        method: 'PUT',
                        family: 4,
                        headers: {
                            'Content-Type': contentType,
                            'Content-Length': buf.length,
                            'Accept-Encoding': 'identity',
                            'Connection': 'close'
                        },
                        timeout: 80000,
                        rejectUnauthorized: true
                    }, function (putRes) {
                        var putHandled = false;
                        putRes.resume();
                        function handlePutDone(putCloseOrErr) {
                            if (putHandled || settled) return;
                            putHandled = true;
                            if (putRes.statusCode >= 200 && putRes.statusCode < 300) {
                                return finishOk(initJson.file_url);
                            }
                            if (putCloseOrErr instanceof Error) return finishErr(putCloseOrErr);
                            finishErr(new Error('Fal storage PUT HTTP ' + putRes.statusCode));
                        }
                        putRes.on('end', function () { handlePutDone(null); });
                        putRes.on('close', function () { handlePutDone(new Error('Fal storage PUT closed prematurely')); });
                        putRes.on('aborted', function () { handlePutDone(new Error('Fal storage PUT aborted')); });
                        putRes.on('error', function (e) { handlePutDone(e); });
                    });
                    putReq.on('error', finishErr);
                    putReq.on('timeout', function () { finishErr(new Error('Fal storage PUT timeout')); });
                    putReq.write(buf);
                    putReq.end();
                } catch (ePut) {
                    finishErr(ePut);
                }
            }

            res.on('end', function () { handleInitDone(null); });
            res.on('close', function () { handleInitDone(new Error('Fal storage initiate closed prematurely')); });
            res.on('aborted', function () { handleInitDone(new Error('Fal storage initiate aborted')); });
            res.on('error', function (e) { handleInitDone(e); });
        });
        initReq.on('error', finishErr);
        initReq.on('timeout', function () { finishErr(new Error('Fal storage initiate timeout')); });
        initReq.write(initBody);
        initReq.end();
    });
}

async function _uploadBufferToFalCdnStorage(buf, fileName, contentType, falKey) {
    try {
        return await _uploadBufferToFalCdnStorageOnce(buf, fileName, contentType, falKey);
    } catch (firstErr) {
        if (/HTTP 4\d\d/.test(String(firstErr && firstErr.message))) throw firstErr;
        return _uploadBufferToFalCdnStorageOnce(buf, fileName, contentType, falKey);
    }
}

/**
 * Packages (1) Enhanced Master Voice (`enhanced.wav` -> compact 16kHz 48kbps MP3),
 * (2) Word-by-word & segment-level timestamped captions + acoustic pause/stutter/pitch telemetry,
 * (3) Complete anyheroespro Montage, Screenwriting, Marketing (AIDA/PAS), Interviewer Removal & Hot-Keyword Rules Constitution, and
 * (4) All User-Selected Super anyheroespro UI Settings — uploading them to Fal.ai CDN when Fal engine is active and attaching multimodal audio!
 */
async function _prepareSuperAnyheroesproFalMontageDirectorBundle(opts, captions, rawWordCaps, sentences, macroRoadmap, statusCallback) {
    opts = opts || {};
    var activeEng = (typeof _getActiveAnyheroesproProcessingEngine === 'function') ? _getActiveAnyheroesproProcessingEngine() : 'vertex';
    var activeModelLbl = (typeof _getActiveAnyheroesproModelDisplayLabel === 'function') ? _getActiveAnyheroesproModelDisplayLabel() : '';
    var enhancedSrc = opts.enhancedAudioPath || opts.audioPath || '';

    var userSettingsSnapshot = {
        activeEngine: activeEng,
        activeModel: activeModelLbl,
        workflowMode: opts.workflowMode || 'autonomous_ai',
        storyStyle: opts.storyStyle || 'ultimate_creative_team',
        directorPersona: opts.persona || 'ultimate_world_director',
        targetDuration: opts.targetDuration || 'full_cleaned',
        selectedHookMode: opts.selectedHookMode || 'candidate_0',
        autoCutSilences: opts.autoCutSilences !== false,
        removeRepeatsAndStutters: opts.removeRepeats !== false,
        keepAllScenes: Boolean(opts.keepAllScenes),
        cutAggressiveness: opts.cutAggressiveness || 'balanced',
        speakerStyleMode: opts.speakerStyleMode || 'auto',
        interviewerMode: opts.interviewerMode || 'delete_interviewer_keep_self_contained_guest',
        hideInterviewerGlobal: Boolean(opts.hideInterviewerGlobal),
        twoSpeakerPitchSeparation: opts.twoSpeakerPitchSeparation !== false,
        opt7WeaveStyle: opts.opt7WeaveStyle || null,
        opt7PraisePolicy: opts.opt7PraisePolicy || null,
        opt7RemoveInterviewer: opts.opt7RemoveInterviewer !== false,
        userCustomBrief: opts.captionBrief || opts.directorInstructions || ''
    };

    // Build compact word-level acoustic pause, stutter, and speaker ledger so the AI Director sees exact cut valleys
    var wordTimingLedgerLines = [];
    var wordsSrc = Array.isArray(rawWordCaps) && rawWordCaps.length > 0 ? rawWordCaps : (Array.isArray(captions) ? captions : []);
    var maxLedgerWords = Math.min(wordsSrc.length, 450);
    for (var wi = 0; wi < maxLedgerWords; wi++) {
        var wObj = wordsSrc[wi];
        if (!wObj) continue;
        var wTxt = String(wObj.text || wObj.word || '').replace(/<[^>]*>/g, '').trim();
        if (!wTxt) continue;
        var ws = Number(wObj.start) || 0;
        var we = Number(wObj.end) || ws;
        var nextW = (wi + 1 < wordsSrc.length && wordsSrc[wi + 1]) ? wordsSrc[wi + 1] : null;
        var gapAfter = nextW ? Math.max(0, (Number(nextW.start) || we) - we) : 0;
        var flags = [];
        if (wObj._isStutter) flags.push('STUTTER');
        if (wObj._isFiller) flags.push('FILLER');
        if (wObj.speaker_id) flags.push('SP:' + wObj.speaker_id);
        if (gapAfter >= 0.32) flags.push('PAUSE_AFTER:' + gapAfter.toFixed(2) + 's');
        wordTimingLedgerLines.push(
            '[' + ws.toFixed(2) + '-' + we.toFixed(2) + 's] ' + wTxt + (flags.length > 0 ? (' {' + flags.join(',') + '}') : '')
        );
    }

    var masterRulesConstitution = {
        schemaVersion: 'anyheroespro-master-montage-rules-v6.0-rea-video',
        philosophy: 'World-Class Film Director + Senior Montage Editor + Screenwriter + REA-Video Structural Analyst + Viral Retention & Marketing Strategist',
        rules: {
            'conference_chronology': 'For conferences preserve chronological source chapters and speaker handoffs. This overrides general speaker consolidation. Do not interleave chapters or move a later answer into an earlier speech.',
            '1_enhanced_voice_and_sacred_word_cut_precision': 'Enhanced audio is a listening reference, not proof of sync or mastering. Measure raw PCM for VAD and dialogue loudness; recheck A1 against -14 LUFS independently of delivery mix. Every cut MUST fall cleanly in inter-word silence valleys with natural breath handles (80-120ms by default, extend to protect speech) — NEVER clip soft word endings/beginnings before a word is completely spoken and NEVER drop short completing words.',
            '2_multi_video_voiceprint_speaker_consolidation': 'Across any random set of timeline videos, use the 7D Acoustic Voiceprint Roster (VP_SPEAKER_1..K) + REA-Video speakerVideoMatrix to identify when the SAME person speaks in multiple non-adjacent videos. Consolidate each speaker into ONE complete, unbroken story block ordered logically (Intro/Self-ID -> Context/Problem -> Core Proof/Numbers -> Closing/Gratitude), remove cross-clip duplicate retakes by that same speaker, and NEVER jump East-to-West between speakers or split a speaker in half!',
            '3_stutters_broken_speech_and_retakes': 'Surgically excise all broken speech ("الكلام البايظ"), stutters (including conjunction stutters like "كل وكل" and 2-4 word phrase stutters like "من ساعة ما من ساعة ما"), false starts, vocal fillers ("آآ", "إمم"), and repeated retakes — ALWAYS keep ONLY the cleanest, most complete delivery while protecting authentic Egyptian emphatic repeats ("كده كده", "واحدة واحدة", "خطوة خطوة", "أول بأول").',
            '4_intelligent_interviewer_removal_and_complete_dialogue': 'Isolate off-camera interviewer/coaching prompts ("طب قول لهم", "احكي لنا", "إيه رأيك", "ثانية نعيد") into removed_segment_ids with reason="interviewer" unless keep_both is selected, while keeping 100% of every substantive speaker thought complete and grammatically closed without omitting middle sentences!',
            '5_caption_golden_rules_and_hot_keywords': 'Enforce Option 5 Smart Word-by-Word captions (authentic Egyptian colloquial Arabic + standard Latin English terms + Zero Franco + Zero Orphans + atomic entities/greetings). Identify high-converting HOT KEYWORDS in "hot_keywords" so they receive #FD7D00 Orange animated emphasis!',
            'anyheroespro_master_1_and_2_harmony': 'Synchronize post-montage Hot Keywords 1-to-1 across Add Captions (Tier 1: all #FD7D00 Orange animated featured keywords & atomic compounds; #0E6640 Emerald normal pills; font size 64) and anyheroespro Master 1 (Executive Hooks, Entities, Numbers & Brand Authority) / anyheroespro Master 2 (Specialties, Symptoms, Solutions & Technical Breakthroughs) at a comfortable 5-7s Tier-2 cadence (0.000s lockstep Alternating Zoom + Specular Flash + A2 Expressive SFX)!'
        },
        userSettings: userSettingsSnapshot
    };

    var inlineAudioPart = null;
    var compactAudioBuf = null;

    // 🧬 Ordered Per-Clip Voice + Caption + Acoustic Voiceprint Dossiers (Timeline Clip Order 1..M)
    var vpSummaryForBundle = opts._voiceprintSummary || opts._eventSummary || null;
    if ((!vpSummaryForBundle || !Array.isArray(vpSummaryForBundle.orderedClipDossiers)) && Array.isArray(sentences) && sentences.length > 0) {
        var sbCoreBundle = (typeof window !== 'undefined' && window.SuperAnyheroesproCore)
            ? window.SuperAnyheroesproCore
            : (typeof require === 'function' ? (function () { try { return require('./super-anyheroespro-core.js'); } catch (_) { return null; } })() : null);
        if (sbCoreBundle && sbCoreBundle.conferenceVoiceprintEngine && typeof sbCoreBundle.conferenceVoiceprintEngine.analyzeConferenceClipsByVoiceprint === 'function') {
            var probeBundleSegs = sentences.map(function (s) { return Object.assign({}, s, { words: Array.isArray(s.words) ? s.words.slice() : [] }); });
            var probeVpRes = sbCoreBundle.conferenceVoiceprintEngine.analyzeConferenceClipsByVoiceprint(
                probeBundleSegs,
                opts.timelineClips || [],
                opts._pcmData || null,
                { removeInterviewer: opts.opt7RemoveInterviewer !== false }
            );
            vpSummaryForBundle = probeVpRes.summary;
        }
    }
    var orderedClipDossiers = (vpSummaryForBundle && Array.isArray(vpSummaryForBundle.orderedClipDossiers))
        ? vpSummaryForBundle.orderedClipDossiers.map(function (d) { return Object.assign({}, d); })
        : [];
    var globalVoiceprintRoster = (vpSummaryForBundle && Array.isArray(vpSummaryForBundle.globalVoiceprintRoster))
        ? vpSummaryForBundle.globalVoiceprintRoster.slice()
        : ((vpSummaryForBundle && Array.isArray(vpSummaryForBundle.speakersRoster)) ? vpSummaryForBundle.speakersRoster.slice() : []);

    // 🎥 Generalized REA-Video (`rea-video-main`) Timeline Video & Multi-Clip Speaker Breakdown (`VIDEO.md/v1`)
    var reaVideoBreakdown = opts._reaVideoBreakdown || null;
    if (!reaVideoBreakdown) {
        var reaEngine = (typeof window !== 'undefined' && window.AnyheroesproReaVideoEngine && typeof window.AnyheroesproReaVideoEngine.analyzeTimelineVideos === 'function')
            ? window.AnyheroesproReaVideoEngine
            : ((typeof globalThis !== 'undefined' && globalThis.AnyheroesproReaVideoEngine && typeof globalThis.AnyheroesproReaVideoEngine.analyzeTimelineVideos === 'function')
                ? globalThis.AnyheroesproReaVideoEngine
                : ((typeof AnyheroesproReaVideoEngine !== 'undefined' && AnyheroesproReaVideoEngine && typeof AnyheroesproReaVideoEngine.analyzeTimelineVideos === 'function')
                    ? AnyheroesproReaVideoEngine
                    : (typeof require === 'function' ? (function () {
                        try {
                            var r = require('./anyheroespro-rea-video-engine.js');
                            if (r && typeof r.analyzeTimelineVideos === 'function') return r;
                            if (typeof globalThis !== 'undefined' && globalThis.AnyheroesproReaVideoEngine && typeof globalThis.AnyheroesproReaVideoEngine.analyzeTimelineVideos === 'function') return globalThis.AnyheroesproReaVideoEngine;
                            var fsR = require('fs'), pathR = require('path'), vmR = require('vm');
                            var candPath = pathR.resolve(process.cwd(), 'js', 'anyheroespro-rea-video-engine.js');
                            if (fsR.existsSync(candPath)) {
                                var subCtx = { window: {}, console: console, require: require, process: process, Buffer: Buffer, setTimeout: setTimeout, clearTimeout: clearTimeout };
                                subCtx.globalThis = subCtx;
                                vmR.createContext(subCtx);
                                vmR.runInContext(fsR.readFileSync(candPath, 'utf8'), subCtx);
                                return subCtx.window.AnyheroesproReaVideoEngine || subCtx.AnyheroesproReaVideoEngine || null;
                            }
                        } catch (_) {}
                        return null;
                    })() : null)));
        if (reaEngine && typeof reaEngine.analyzeTimelineVideos === 'function') {
            try {
                reaVideoBreakdown = await reaEngine.analyzeTimelineVideos({
                    timelineClips: opts.timelineClips || [],
                    segments: sentences || [],
                    globalVoiceprintRoster: globalVoiceprintRoster,
                    probeDiskMedia: opts.probeDiskMedia !== false
                });
            } catch (eRea) {
                console.warn('[SUPER anyheroespro -> REA-Video] Non-fatal analysis warning:', eRea && eRea.message);
            }
        }
    }

    var perClipVoiceBuffers = [];
    if (enhancedSrc && _fsGm && typeof require === 'function') {
        try {
            var cleanPath = String(enhancedSrc).replace(/\//g, '\\');
            if (_fsGm.existsSync(cleanPath)) {
                var pathMod = require('path');
                var osMod = require('os');
                var cpMod = require('child_process');
                var ffBin = (typeof window !== 'undefined' && window._ffmpegPath) || 'ffmpeg';
                var ffCandidates = [
                    ffBin,
                    'C:\\ProgramData\\chocolatey\\bin\\ffmpeg.exe',
                    'C:\\ffmpeg\\bin\\ffmpeg.exe'
                ];
                for (var fci = 0; fci < ffCandidates.length; fci++) {
                    if (ffCandidates[fci] !== 'ffmpeg' && _fsGm.existsSync(ffCandidates[fci])) {
                        ffBin = ffCandidates[fci];
                        break;
                    }
                }

                // Extract compact 16kHz 48kbps MP3 voice slice PER SPEAKING CLIP in strict timeline order
                // (Eliminates dead B-roll silence AND covers 100% of spoken clips even when timeline > 420s!)
                if (orderedClipDossiers.length > 0) {
                    var sliceJobs = orderedClipDossiers.map(function (dossier, dIdx) {
                        return new Promise(function (resSlice) {
                            var clipS = Math.max(0, (Number(dossier.speechStart) || Number(dossier.timelineStart) || 0) - 0.15);
                            var clipE = Math.max(clipS + 0.5, (Number(dossier.speechEnd) || Number(dossier.timelineEnd) || (clipS + 1)) + 0.18);
                            var clipDur = Math.min(240, Math.max(0.5, clipE - clipS));
                            var tmpClipMp3 = pathMod.join(osMod.tmpdir(), 'anyheroespro_clip_voice_' + Date.now() + '_' + (dIdx + 1) + '.mp3');
                            cpMod.execFile(ffBin, [
                                '-y', '-ss', clipS.toFixed(3), '-t', clipDur.toFixed(3),
                                '-i', cleanPath,
                                '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k',
                                tmpClipMp3
                            ], { timeout: 12000, windowsHide: true }, function () {
                                var buf = null;
                                try {
                                    if (_fsGm.existsSync(tmpClipMp3)) {
                                        var stC = _fsGm.statSync(tmpClipMp3);
                                        if (stC.size > 150 && stC.size <= 3500000) {
                                            buf = _fsGm.readFileSync(tmpClipMp3);
                                        }
                                        _fsGm.unlinkSync(tmpClipMp3);
                                    }
                                } catch (_) {}
                                resSlice({ dossierIndex: dIdx, buf: buf });
                            });
                        });
                    });
                    var sliceResults = await Promise.all(sliceJobs);
                    var concatParts = [];
                    var totalConcatBytes = 0;
                    for (var sri = 0; sri < sliceResults.length; sri++) {
                        if (sliceResults[sri] && sliceResults[sri].buf) {
                            perClipVoiceBuffers.push(sliceResults[sri]);
                            if (totalConcatBytes + sliceResults[sri].buf.length <= 4400000) {
                                concatParts.push(sliceResults[sri].buf);
                                totalConcatBytes += sliceResults[sri].buf.length;
                            }
                        }
                    }
                    if (concatParts.length > 0) {
                        compactAudioBuf = Buffer.concat(concatParts);
                        inlineAudioPart = {
                            inlineData: {
                                mimeType: 'audio/mp3',
                                data: compactAudioBuf.toString('base64')
                            }
                        };
                    }
                }

                if (!compactAudioBuf) {
                    var tmpMp3 = pathMod.join(osMod.tmpdir(), 'anyheroespro_director_master_' + Date.now() + '.mp3');
                    await new Promise(function (resEnc) {
                        cpMod.execFile(ffBin, [
                            '-y', '-i', cleanPath,
                            '-vn', '-ac', '1', '-ar', '16000', '-b:a', '48k',
                            '-t', '540',
                            tmpMp3
                        ], { timeout: 15000, windowsHide: true }, function () { resEnc(); });
                    });
                    if (_fsGm.existsSync(tmpMp3)) {
                        var stMp3 = _fsGm.statSync(tmpMp3);
                        if (stMp3.size > 200 && stMp3.size <= 4500000) {
                            compactAudioBuf = _fsGm.readFileSync(tmpMp3);
                            inlineAudioPart = {
                                inlineData: {
                                    mimeType: 'audio/mp3',
                                    data: compactAudioBuf.toString('base64')
                                }
                            };
                        }
                        try { _fsGm.unlinkSync(tmpMp3); } catch (_) {}
                    }
                }
            }
        } catch (eEnc) {
            console.warn('[SUPER anyheroespro] Compact director audio encode skipped:', eEnc && eEnc.message);
        }
    }

    var falAudioUrl = '';
    var falRulesBundleUrl = '';
    var uploadedToFal = false;
    var shouldUploadToFal = (activeEng === 'fal' || opts.uploadMontageBundleToFal === true) && opts.uploadMontageBundleToFal !== false;
    if (shouldUploadToFal) {
        var falKey = (typeof _readFalKeyUnified === 'function') ? _readFalKeyUnified() : '';
        if (falKey && _httpsGm && (compactAudioBuf || (sentences && sentences.length > 0))) {
            try {
                if (typeof statusCallback === 'function') {
                    statusCallback('☁️ [Fal.ai Montage Chef] جاري رفع فويس كل فيديو بالترتيب + الكابشن الموقّت + البصمة الصوتية وملف القواعد إلى Fal...');
                }
                if (perClipVoiceBuffers.length > 0) {
                    await Promise.all(perClipVoiceBuffers.map(function (item) {
                        var dObj = orderedClipDossiers[item.dossierIndex];
                        var safeClipSlug = String((dObj && dObj.clipName) || ('clip_' + (item.dossierIndex + 1))).replace(/[^a-zA-Z0-9._-]/g, '_');
                        return _uploadBufferToFalCdnStorage(
                            item.buf,
                            'super_anyheroespro_clip_' + String(item.dossierIndex + 1).padStart(2, '0') + '_' + safeClipSlug + '.mp3',
                            'audio/mpeg',
                            falKey
                        ).then(function (uUrl) {
                            if (dObj) dObj.clipVoiceFalUrl = uUrl;
                        }).catch(function () {});
                    }));
                }
                if (compactAudioBuf) {
                    falAudioUrl = await _uploadBufferToFalCdnStorage(
                        compactAudioBuf,
                        'super_anyheroespro_enhanced_voice_' + Date.now() + '.mp3',
                        'audio/mpeg',
                        falKey
                    );
                }
                var fullBundleJson = Buffer.from(JSON.stringify({
                    uploadedAt: new Date().toISOString(),
                    enhancedAudioFalUrl: falAudioUrl || null,
                    masterRulesConstitution: masterRulesConstitution,
                    macroRoadmap: {
                        totalWords: macroRoadmap ? macroRoadmap.totalWords : 0,
                        totalDurationSec: macroRoadmap ? macroRoadmap.totalDuration : 0,
                        protectedEntities: macroRoadmap ? macroRoadmap.keyEntities : []
                    },
                    globalVoiceprintRoster: globalVoiceprintRoster,
                    orderedClipDossiers: orderedClipDossiers,
                    reaVideoBreakdown: reaVideoBreakdown || null,
                    segments: (sentences || []).map(function (s, idx) {
                        return {
                            id: idx,
                            start: s.start,
                            end: s.end,
                            duration: s.duration,
                            clipIndex: s.clipIndex,
                            clipName: s.clipName || null,
                            voiceprintId: s.voiceprintId || null,
                            clipTurnKey: s.clipTurnKey || null,
                            speakerRole: s.speaker_role || s.speakerRole || 'guest',
                            speakerConfidence: s.speaker_confidence,
                            pitchHz: (s.voiceprint && s.voiceprint.pitchHz) || (s.acoustic && s.acoustic.pitchHz) || s.medianPitchHz || null,
                            autoCleanupFlag: Boolean(s._isCleanupPureNoise || s.autoRemoveReason),
                            autoCleanupReason: s._cleanupReason || s.autoRemoveReason || null,
                            text: s.text
                        };
                    }),
                    wordTimingLedgerSample: wordTimingLedgerLines
                }, null, 2), 'utf8');
                falRulesBundleUrl = await _uploadBufferToFalCdnStorage(
                    fullBundleJson,
                    'super_anyheroespro_montage_rules_and_captions_' + Date.now() + '.json',
                    'application/json',
                    falKey
                );
                uploadedToFal = Boolean(falAudioUrl || falRulesBundleUrl);
                console.log('[SUPER anyheroespro -> Fal.ai] Uploaded Ordered Per-Clip Voice + Captions + Voiceprint Bundle:', {
                    falAudioUrl: falAudioUrl,
                    falRulesBundleUrl: falRulesBundleUrl,
                    orderedClipsUploaded: perClipVoiceBuffers.length
                });
            } catch (eUp) {
                console.warn('[SUPER anyheroespro -> Fal.ai] Bundle CDN upload non-fatal warning (continuing with inline package):', eUp && eUp.message);
            }
        }
    }

    var voiceprintRosterAddendumLines = [];
    if (globalVoiceprintRoster.length > 0) {
        voiceprintRosterAddendumLines.push('🧬 **خريطة البصمة الصوتية الشاملة للمتحدثين عبر التايم لاين (Global Acoustic Voiceprint Roster):**');
        for (var vri = 0; vri < globalVoiceprintRoster.length; vri++) {
            var spR = globalVoiceprintRoster[vri];
            var sig = spR.acousticSignature || {};
            voiceprintRosterAddendumLines.push(
                '  • [' + spR.voiceprintId + '] ' + spR.label +
                ' | طبقة الصوت F0=' + (sig.pitchHz || 140) + 'Hz (' + (sig.pitchSemitones || 0) + ' ST) · رنين صدر/وسط/عالي=' +
                Math.round((sig.lowBandRatio || 0) * 100) + '%/' + Math.round((sig.midBandRatio || 0) * 100) + '%/' + Math.round((sig.highBandRatio || 0) * 100) + '%' +
                ' | يظهر في الفيديوهات: [' + (spR.clips || []).map(function (c) { return '#' + (c + 1); }).join(', ') + ']' +
                ' | إجمالي صافي حديثه: ' + spR.totalDurationSec + 's\n' +
                '    ↳ مجمل حواره الكامل عبر كل فيديوهاته: "' + spR.fullDialogueText + '"'
            );
        }
    }
    if (orderedClipDossiers.length > 0) {
        voiceprintRosterAddendumLines.push('🎬 **ملفات الفويس والكابشن لكل فيديو ناطق بالترتيب الزمني على التايم لاين (Ordered Per-Clip Voice + Caption Dossiers):**');
        for (var odi = 0; odi < orderedClipDossiers.length; odi++) {
            var od = orderedClipDossiers[odi];
            voiceprintRosterAddendumLines.push(
                '  [' + od.clipOrder + '/' + orderedClipDossiers.length + '] 🎞️ كليب #' + (od.timelineClipIndex + 1) + ' (' + od.clipName + ' | ' + od.speechStart.toFixed(1) + 's–' + od.speechEnd.toFixed(1) + 's)' +
                (od.clipVoiceFalUrl ? (' | 🎧 Voice: ' + od.clipVoiceFalUrl) : '') +
                ' | البصمات الصوتية: [' + (od.voiceprintIds || []).join(', ') + '] | المقاطع: [' + (od.segmentIds || []).join(', ') + ']\n' +
                '    ↳ الحوار النظيف للكليب: ' + od.cleanFullClipDialogue
            );
        }
    }
    var strategicKeyPointsList = (vpSummaryForBundle && Array.isArray(vpSummaryForBundle.strategicKeyPoints))
        ? vpSummaryForBundle.strategicKeyPoints.slice()
        : [];
    if (strategicKeyPointsList.length > 0) {
        voiceprintRosterAddendumLines.push(
            '🎯 **النقاط المهمة والأرقام والركائز الاستراتيجية المستخلصة من المؤتمر (Strategic Key-Points & Hot Keywords):**\n  • ' +
            strategicKeyPointsList.map(function (kp) { return kp.keyword + ' [' + kp.voiceprintId + ']'; }).join(' | ')
        );
    }

    if (reaVideoBreakdown && reaVideoBreakdown.videoMdText) {
        voiceprintRosterAddendumLines.push(reaVideoBreakdown.videoMdText);
    }

    var promptAddendum = [
        '═══════════════════════════════════════════════════════════════════════',
        '👑📜 ملف الدستور الكامل لقواعد المونتاج والسيناريو والتسويق والكابشن + إعدادات المستخدم المختارة:',
        '═══════════════════════════════════════════════════════════════════════',
        (uploadedToFal
            ? ('☁️ حزمة المونتاج المرفوعة على منصة Fal.ai:\n- رابط الصوت المحسّن للاستماع: ' + (falAudioUrl || 'مرفق صوتياً') + '\n- رابط ملف القواعد والكابشن والتوقيتات الكامل: ' + (falRulesBundleUrl || 'مرفق بالكامل أدناه'))
            : '🎧 الصوت المحسّن للاستماع وخريطة التوقيتات والقواعد الكاملة مرفقة مباشرة للتحليل السمعي والدلالي الشامل:'),
        '⚙️ إعدادات المستخدم المختارة في واجهة سوبر anyheroespro (يجب الالتزام بها 100%):',
        JSON.stringify(userSettingsSnapshot, null, 2),
        '🎬 قواعد المخرج والسيناريست والمونتير والمسوّق العالمي الإلزامية:',
        '1. **دراسة الصوت والكابشن والتوقيت معاً**: ادرس نبرة الصوت المحسّن والوقفات الصوتية وتوقيت كل كلمة لبناء سيناريو وحوار متكامل الأركان يفهمه المشاهد من أول ثانية لآخر ثانية بسلاسة ومنطقية تامة.',
        '2. **استئصال الكلام البايظ واللجلجة والتأتأة والحشو والإعادات (Retakes)**: إذا تعثر المتحدث أو تلعثم أو أعاد صياغة الجملة (سواء بعد سكتة قصيرة أو طويلة)، احذف المحاولات المبتورة/الضعيفة بالكامل وأبقِ **فقط على المحاولة الأخيرة/الأنظف والأقوى نطقاً** (مع حماية التكرار البلاغي المصري الأصيل مثل: واحدة واحدة، كده كده، شوية شوية، أول بأول، خطوة خطوة).',
        '3. **تحليل المحاوِر وحذفه بذكاء (Interviewer Removal & Standalone Guest Story)**: حلّل كل مقطع لتمييز (المتحدث الرئيسي/الخبير) عن (المحاوِر/المخرج خارج الكادر الذي يسأل أو يوجّه مثل "طب قول لهم"، "احكي لنا"، "إيه رأيك"، "ثانية نعيد"). ما لم يختر المستخدم إبقاء المحاور صراحةً في الإعدادات أعلاه (`interviewerMode: "keep_both"` أو وضع الترتيب الخام)، ضع كافة مقاطع المحاور في `removed_segment_ids` بالسبب `"interviewer"` وفي `deleted_indices`، وتأكد أن إجابات المتحدث المتبقية **مستقلة ومفهومة 100% بذاتها** دون الحاجة لسماع السؤال!',
        '4. **قواعد التسويق وبناء الهوك الخاطف (Marketing AIDA / PAS)**: اختر أقوى هوك في `hook_candidates` يخلق فجوة فضول أو يلمس ألم/مشكلة الجمهور أو يكشف نتيجة صادمة في 3.0–6.8 ثوانٍ، ثم ابنِ تصاعد القصة (`hook` -> `problem` -> `insight` -> `proof` -> `solution` -> `cta`) بإيقاع مشدود خالٍ من أي تداخل أو بتر.',
        '5. **تحديد الكلمات المفتاحية التسويقية والطبية في الكابشن (`hot_keywords` — الهوت كي البرتقالي المتحرك)**: استخرج في مصفوفة `"hot_keywords"` أهم 8 إلى 25 كلمة/مصطلح مفتاحي قوي منطوق فعلياً في المشاهد المُبقاة (الأرقام والنسب المئوية، نقاط الألم، الحلول والتقنيات الطبية/الإبداعية، أسماء البراندات والمستشفيات، كلمات التحول والنتيجة) ليتم تمييزها تلقائياً في الكابشن بالخلفية البرتقالية المضيئة (`#FD7D00`) وحركة الـ Bounce/Wiggle المتزامنة!',
        (voiceprintRosterAddendumLines.length > 0 ? voiceprintRosterAddendumLines.join('\n') : ''),
        (wordTimingLedgerLines.length > 0
            ? ('⏱️ سجل التوقيتات الدقيقة للكلمات والوقفات الصوتية والترددات (Word-Level Acoustic Timing & Pause Map):\n' + wordTimingLedgerLines.join(' | '))
            : '')
    ].filter(Boolean).join('\n');

    return {
        uploadedToFal: uploadedToFal,
        falAudioUrl: falAudioUrl,
        falRulesBundleUrl: falRulesBundleUrl,
        enhancedAudioSource: enhancedSrc || null,
        inlineAudioPart: inlineAudioPart,
        orderedClipDossiers: orderedClipDossiers,
        globalVoiceprintRoster: globalVoiceprintRoster,
        reaVideoBreakdown: reaVideoBreakdown,
        userSettingsSnapshot: userSettingsSnapshot,
        masterRulesConstitution: masterRulesConstitution,
        promptAddendum: promptAddendum
    };
}

/**
 * Repair truncated or trailing-comma JSON returned by LLM when output hits token limits.
 */
function _repairTruncatedJson(jsonStr) {
    var s = String(jsonStr || '').trim();
    if (!s) return '{}';
    var firstBrace = s.indexOf('{');
    if (firstBrace > 0) s = s.substring(firstBrace);
    var inStr = false;
    var esc = false;
    var stack = [];
    for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') { inStr = !inStr; continue; }
        if (!inStr) {
            if (ch === '{') stack.push('}');
            else if (ch === '[') stack.push(']');
            else if ((ch === '}' || ch === ']') && stack.length > 0 && stack[stack.length - 1] === ch) {
                stack.pop();
            }
        }
    }
    if (inStr) s += '"';
    // Remove dangling key without value (e.g. `,"foo":` or `{"foo":` or `,"foo"`)
    s = s.replace(/,\s*"[^"]*"\s*:\s*$/, '');
    s = s.replace(/\{\s*"[^"]*"\s*:\s*$/, '{');
    s = s.replace(/,\s*"[^"]*"\s*$/, '');
    s = s.replace(/[:,]\s*$/, '');
    while (stack.length > 0) {
        s += stack.pop();
    }
    s = s.replace(/,\s*([}\]])/g, '$1');
    return s;
}

/**
 * Fast synchronous/local builder to construct or reconstruct the Super anyheroespro sequence plan
 * from an already parsed Gemini response and sentence array.
 * Allows instant hook switching in the UI without network delays or re-calling Gemini API.
 */
function buildSuperAnyheroesproStorylinePlan(parsed, captions, sentences, options) {
    var opts = options || {};
    var rawCapsForTighten = opts.rawWordCaps || captions;
    var workflowMode = opts.workflowMode || (parsed && parsed.workflow_mode) || 'autonomous_ai';
    var isConferenceChef = (workflowMode === 'conference_voiceprint_chef' || workflowMode === 'option_9_conference_chef' || workflowMode === 'any_heroes_super_pro' || Boolean(opts._autoActivatedConferenceVoiceprint));
    var isEventMultiSpeaker = isConferenceChef || (workflowMode === 'event_multi_speaker' || workflowMode === 'option_7_event');
    var isOption7 = isEventMultiSpeaker;
    var confStartStrategy = opts.confStartStrategy || 'auto_best_opener_arc';
    var opt7WeaveStyle = opts.opt7WeaveStyle || (isConferenceChef ? 'conference_voiceprint_arc' : 'thematic_mosaic');
    var opt7PraisePolicy = opts.opt7PraisePolicy || (isConferenceChef ? 'one_per_speaker' : 'smart_finale');
    var opt7RemoveInterviewer = (opts.opt7RemoveInterviewer !== false);
    var isCleanChronological = (workflowMode === 'clean_chronological') ||
        (isOption7 && opt7WeaveStyle === 'chronological_event_clean') ||
        (isConferenceChef && confStartStrategy === 'speaker_complete_chronological');
    var isGuestOnlyStory = !isCleanChronological && !isOption7 && (workflowMode === 'guest_only_story' || workflowMode === 'option_6_guest_only');
    var isOption6 = isGuestOnlyStory;
    var isMagic = !isCleanChronological && !isGuestOnlyStory && !isOption7 && (workflowMode === 'anyheroespro_magic');
    var isOption5 = !isCleanChronological && !isGuestOnlyStory && !isOption7 && !isMagic && (workflowMode === 'smart_multi_clip' || workflowMode === 'option_5_master');
    var isAutonomous = !isCleanChronological && (workflowMode === 'autonomous_ai' || isMagic || isOption5 || isGuestOnlyStory || isOption7);
    var selectedHookMode = isCleanChronological ? 'none' : (isAutonomous ? (opts.selectedHookMode || 'candidate_0') : (opts.selectedHookMode || 'candidate_0'));
    var keepAllScenes = isCleanChronological ? false : ((isGuestOnlyStory || isOption7) ? false : ((opts.keepAllScenes !== undefined) ? (opts.keepAllScenes === true) : false));
    var autoCutSilences = opts.autoCutSilences !== false;

    var sbCore = (typeof window !== 'undefined' && window.SuperAnyheroesproCore)
        ? window.SuperAnyheroesproCore
        : (typeof require === 'function' ? (function () { try { return require('./super-anyheroespro-core.js'); } catch (_) { return null; } })() : null);

    var activePcmData = (opts._speakerAnalysis && opts._speakerAnalysis.wavData)
        ? opts._speakerAnalysis.wavData
        : (opts._pcmData || null);
    if (!activePcmData && opts.audioPath && sbCore && sbCore.speakerEngine && typeof sbCore.speakerEngine.loadWavPcmData === 'function') {
        activePcmData = sbCore.speakerEngine.loadWavPcmData(opts.audioPath);
        opts._pcmData = activePcmData;
        if (!opts._speakerAnalysis) opts._speakerAnalysis = { wavData: activePcmData };
        else if (!opts._speakerAnalysis.wavData) opts._speakerAnalysis.wavData = activePcmData;
    }

    // Ensure every sentence has an id matching its index
    for (var si0 = 0; si0 < sentences.length; si0++) {
        if (sentences[si0].id === undefined) sentences[si0].id = si0;
        if (sentences[si0].duration === undefined) {
            sentences[si0].duration = Math.round(((sentences[si0].end || 0) - (sentences[si0].start || 0)) * 1000) / 1000;
        }
    }

    var targetDurMode = opts.targetDuration || (parsed && parsed.target_duration) || 'full_cleaned';
    var _targetRange = _anyheroesproParseTargetDuration(targetDurMode);
    var speakerStyleMode = isOption6 ? (opts.speakerStyleMode || 'two_speakers_remove_2') : 'single_speaker';
    var interviewerMode = isOption6 ? (opts.interviewerMode || 'delete_all') : 'keep_both';
    if (isOption6) {
        if (speakerStyleMode === 'two_speakers_remove_2') interviewerMode = 'delete_all';
        else if (speakerStyleMode === 'two_speakers_card_only') interviewerMode = 'mute_with_mogrt_card';
        else if (speakerStyleMode === 'two_speakers_keep_both') interviewerMode = 'keep_both';
    }
    var hideInterviewerGlobal = false;
    var cutAggressiveness = opts.cutAggressiveness || 'balanced'; // 'light' | 'balanced' | 'aggressive'
    var userExplicitlyKeptInterviewer = (opts.speakerStyleMode === 'two_speakers_keep_both' || opts.interviewerMode === 'keep_both');
    var shouldPurgeInterviewer = !isCleanChronological && !userExplicitlyKeptInterviewer && (
        Boolean(opts.hideInterviewerGlobal) ||
        (isOption6 && (speakerStyleMode !== 'single_speaker') && (interviewerMode !== 'keep_both')) ||
        (isOption7 && opt7RemoveInterviewer) ||
        (opts.speakerStyleMode === 'two_speakers_remove_2') ||
        isAutonomous
    );

    // Run narrativeEngine normalization & beat-priority pruning when SuperAnyheroesproCore is available
    var coreNormalized = null;
    if (sbCore && sbCore.narrativeEngine) {
        coreNormalized = sbCore.narrativeEngine.normalizeAndPrioritizePlan(parsed, sentences, {
            workflowMode: workflowMode,
            targetRange: _targetRange,
            interviewerMode: interviewerMode,
            speakerStyleMode: speakerStyleMode,
            hideInterviewerGlobal: hideInterviewerGlobal,
            cutAggressiveness: cutAggressiveness,
            keepAllScenes: keepAllScenes,
            opt7WeaveStyle: opt7WeaveStyle,
            opt7PraisePolicy: opt7PraisePolicy,
            opt7RemoveInterviewer: opt7RemoveInterviewer,
            confStartStrategy: confStartStrategy,
            _autoActivatedConferenceVoiceprint: Boolean(opts._autoActivatedConferenceVoiceprint)
        });
    }

    // 🗣️ Tag stutters, stammer bursts, and vocal fillers across captions before storyline plan generation
    if (Array.isArray(captions) && typeof detectAndTagStutters === 'function') {
        var taggedCaps = detectAndTagStutters(captions);
        for (var tci = 0; tci < captions.length && tci < taggedCaps.length; tci++) {
            captions[tci]._isStutter = taggedCaps[tci]._isStutter || false;
            captions[tci]._isFiller = taggedCaps[tci]._isFiller || false;
            captions[tci]._norm = taggedCaps[tci]._norm || '';
            captions[tci]._stutterReason = taggedCaps[tci]._stutterReason || '';
        }
    }

    // Helper to validate and refine a hook candidate to strict 3.0s - 6.8s with cadence punchline
    function _refineHookCandidate(rawSentence, rawText) {
        var startT = rawSentence ? rawSentence.start : 0;
        var endT = rawSentence ? rawSentence.end : 5;
        var dur = endT - startT;

        if (dur > 6.8 || dur < 3.0) {
            var matchingCaps = captions.filter(function(c) {
                return (c.start >= startT - 0.2 && c.end <= endT + 0.2);
            });

            if (matchingCaps.length > 0) {
                var bestSubStart = matchingCaps[0].start;
                var bestSubEnd = matchingCaps[matchingCaps.length - 1].end;
                var bestScore = -999;
                var danglingWords2 = ['إن', 'ان', 'ده', 'دي', 'و', 'أو', 'عشان', 'في', 'من', 'على', 'إنه', 'لو', 'يعني', 'لما', 'اللي', 'بعد', 'مع', 'حاجة', 'اسمها', 'ما يقل', 'يقل', 'بدل'];
                var cadenceWords = ['أكتر', 'اكتر', 'زاد', 'فقط', 'تماماً', 'نهائياً', 'كامل', 'خلاص', 'النهارده', 'يخف', 'القدم', 'المريض', 'الوجه', 'الفك', 'ده'];

                for (var mci = 0; mci < matchingCaps.length; mci++) {
                    for (var mcj = mci; mcj < matchingCaps.length; mcj++) {
                        var subDur = matchingCaps[mcj].end - matchingCaps[mci].start;
                        if (subDur >= 3.0 && subDur <= 6.8) {
                            var subText = matchingCaps.slice(mci, mcj + 1).map(function(c) { return c.text; }).join(' ');
                            var words = subText.split(/\s+/);
                            var firstW = words[0].toLowerCase();
                            var lastW = words[words.length - 1].toLowerCase();

                            var score = 10;
                            if (danglingWords2.indexOf(lastW) !== -1) score -= 35;
                            if (['من', 'في', 'على', 'و', 'أو'].indexOf(firstW) !== -1) score -= 15;
                            if (cadenceWords.indexOf(lastW) !== -1) score += 50;
                            if (subText.indexOf('Laser') !== -1 || subText.indexOf('أكتر') !== -1 || subText.indexOf('Air Walker') !== -1 || subText.indexOf('قرحة') !== -1 || subText.indexOf('تمشي') !== -1) score += 30;

                            if (score > bestScore) {
                                bestScore = score;
                                bestSubStart = matchingCaps[mci].start;
                                bestSubEnd = matchingCaps[mcj].end;
                            }
                        }
                    }
                }

                startT = bestSubStart;
                endT = bestSubEnd;
                rawText = matchingCaps.filter(function(c) { return c.start >= bestSubStart && c.end <= bestSubEnd; }).map(function(c) { return c.text; }).join(' ');
            }
        }

        return {
            source_start: startT,
            source_end: endT,
            duration: Math.round((endT - startT) * 10) / 10,
            text: rawText || (rawSentence ? rawSentence.text : '')
        };
    }

    // Compute deletedIndices FIRST so deleted / interviewer / filler segments can NEVER leak into hookCandidates or activeHook!
    var removedReasonMap = {};
    if (coreNormalized && Array.isArray(coreNormalized.removed_segment_ids)) {
        for (var rmi = 0; rmi < coreNormalized.removed_segment_ids.length; rmi++) {
            var rmItem = coreNormalized.removed_segment_ids[rmi];
            if (rmItem && typeof rmItem.id === 'number') {
                removedReasonMap[rmItem.id] = rmItem.reason || 'حذف ذكي (حشو أو خارج السياق)';
            }
        }
    }

    var rawDeleted = (coreNormalized && Array.isArray(coreNormalized.deleted_indices) && coreNormalized.deleted_indices.length > 0)
        ? coreNormalized.deleted_indices
        : ((parsed && (parsed.deleted_indices || parsed.removed_segment_ids)) || []);
    var deletedIndices = rawDeleted.map(function(item) {
        if (typeof item === 'number') return Math.floor(item);
        if (item && typeof item === 'object') {
            var val = item.index !== undefined ? item.index : (item.id !== undefined ? item.id : item.sentence_index);
            if (item.reason && !isNaN(parseInt(val, 10))) removedReasonMap[parseInt(val, 10)] = item.reason;
            if (typeof val === 'number') return Math.floor(val);
            if (typeof val === 'string') return parseInt(val, 10);
        }
        if (typeof item === 'string') return parseInt(item, 10);
        return NaN;
    }).filter(function(n) { return !isNaN(n) && n >= 0 && n < sentences.length; });

    // Enforce cleanupEngine pure noise & Interviewer removal
    for (var sChk = 0; sChk < sentences.length; sChk++) {
        var sentObj = sentences[sChk];
        if (!sentObj) continue;
        if (sentObj._isCleanupPureNoise && deletedIndices.indexOf(sChk) === -1) {
            if (cutAggressiveness === 'light' && sentObj.autoRemoveReason === 'repetition') {
                // Keep repeated takes in light mode unless explicitly removed
            } else {
                deletedIndices.push(sChk);
                removedReasonMap[sChk] = sentObj._cleanupReason || 'حشو صوتي أو جملة غير مكتملة (cleanupEngine)';
            }
        }
        if (shouldPurgeInterviewer && (sentObj.speaker_role === 'interviewer' || sentObj.speakerRole === 'interviewer') && deletedIndices.indexOf(sChk) === -1) {
            deletedIndices.push(sChk);
            removedReasonMap[sChk] = interviewerMode === 'mute_with_mogrt_card'
                ? 'كتم صوت المحاور وتحويل سؤاله إلى بطاقة نصية (Option B)'
                : 'صوت/سؤال المحاور أو المخرج — تم عزله بالكامل (speakerEngine)';
        }
    }

    function _isValidHookSentenceIdx(idx) {
        if (typeof idx !== 'number' || isNaN(idx) || idx < 0 || idx >= sentences.length || !sentences[idx]) return false;
        if (deletedIndices.indexOf(idx) !== -1) return false;
        if (sentences[idx]._isCleanupPureNoise) return false;
        if (shouldPurgeInterviewer && (sentences[idx].speaker_role === 'interviewer' || sentences[idx].speakerRole === 'interviewer')) return false;
        return true;
    }

    function _resolveBestKeptHookIdx(preferredIdx, candText, slotOffset) {
        // 1. If candText clearly matches a non-deleted sentence, prefer that exact text match (fixes LLM 0-based candidate index vs segment_id confusion!)
        var cleanCandTxt = String(candText || '').replace(/[^\u0600-\u06FFa-zA-Z0-9%]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
        if (cleanCandTxt.length >= 8) {
            var needle = cleanCandTxt.slice(0, Math.min(28, cleanCandTxt.length));
            for (var ti = 0; ti < sentences.length; ti++) {
                if (!_isValidHookSentenceIdx(ti)) continue;
                var stTxt = String(sentences[ti].text || '').replace(/[^\u0600-\u06FFa-zA-Z0-9%]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
                if (stTxt && (stTxt.indexOf(needle) !== -1 || cleanCandTxt.indexOf(stTxt) !== -1)) {
                    return ti;
                }
            }
        }
        // 2. If preferredIdx is already a valid kept sentence, use it
        if (_isValidHookSentenceIdx(preferredIdx)) return preferredIdx;
        // 3. Check schemaHookIds (hook_segment_ids)
        var schemaHooks = (coreNormalized && Array.isArray(coreNormalized.hook_segment_ids)) ? coreNormalized.hook_segment_ids : ((parsed && Array.isArray(parsed.hook_segment_ids)) ? parsed.hook_segment_ids : []);
        for (var shi2 = 0; shi2 < schemaHooks.length; shi2++) {
            var candSh = parseInt(schemaHooks[(shi2 + (slotOffset || 0)) % schemaHooks.length], 10);
            if (_isValidHookSentenceIdx(candSh)) return candSh;
        }
        // 4. Fallback to valid non-deleted sentences
        var validPool = [];
        for (var vi = 0; vi < sentences.length; vi++) {
            if (_isValidHookSentenceIdx(vi)) validPool.push(vi);
        }
        if (validPool.length > 0) {
            return validPool[(slotOffset || 0) % validPool.length];
        }
        return 0;
    }

    // Process and refine Top 3 Hook Candidates (supporting both hook_segment_ids and hook_candidates, strictly excluding deleted/interviewer segments!)
    var rawCandidates = (parsed && Array.isArray(parsed.hook_candidates)) ? parsed.hook_candidates.slice() : [];
    var schemaHookIds = (coreNormalized && Array.isArray(coreNormalized.hook_segment_ids)) ? coreNormalized.hook_segment_ids : [];
    if (rawCandidates.length === 0 && schemaHookIds.length > 0) {
        for (var shi = 0; shi < schemaHookIds.length; shi++) {
            var shIdx = _resolveBestKeptHookIdx(schemaHookIds[shi], '', shi);
            if (sentences[shIdx]) {
                rawCandidates.push({
                    id: 'candidate_' + shi,
                    index: shIdx,
                    title: shi === 0 ? 'هوك المشكلة والفضول الأقوى (الموصى به 👑)' : ('هوك بديل ' + (shi + 1) + ' ⚡'),
                    text: sentences[shIdx].text || '',
                    reason: 'هوك مختار من محرك السرد الذكي (narrativeEngine)'
                });
            }
        }
    }
    if (rawCandidates.length === 0) {
        var hIdx = _resolveBestKeptHookIdx(typeof parsed.hook_index === 'number' ? parsed.hook_index : -1, parsed.hook_text || '', 0);
        rawCandidates.push({
            id: 'candidate_0',
            index: hIdx,
            title: 'هوك المشكلة والفضول الأقوى (الموصى به 👑)',
            text: (sentences[hIdx] ? sentences[hIdx].text : '') || parsed.hook_text || '',
            reason: 'هوك خاطف متكامل ذو قفلة حاسمة'
        });
    }

    // Ensure at least 3 candidates exist (strictly from valid kept segments)
    var fallbackSearchCursor = 0;
    while (rawCandidates.length < 3 && sentences.length > 0) {
        var nextIdx = _resolveBestKeptHookIdx(-1, '', rawCandidates.length + fallbackSearchCursor);
        fallbackSearchCursor++;
        rawCandidates.push({
            id: 'candidate_' + rawCandidates.length,
            index: nextIdx,
            title: 'هوك بديل ' + (rawCandidates.length + 1) + ' ⚡',
            text: sentences[nextIdx] ? sentences[nextIdx].text : '',
            reason: 'هوك إضافي مميز من سياق الحوار'
        });
        if (fallbackSearchCursor > sentences.length * 2) break;
    }

    var hookCandidates = rawCandidates.slice(0, 3).map(function(cand, cIdx) {
        var rawNumIdx = typeof cand.index === 'number' ? cand.index : parseInt(cand.index, 10);
        var numIdx = _resolveBestKeptHookIdx(rawNumIdx, cand.text || '', cIdx);
        var sBlock = sentences[numIdx] || sentences[0];
        var useCandText = (rawNumIdx === numIdx && cand.text) ? cand.text : (sBlock ? sBlock.text : (cand.text || ''));
        var refined = _refineHookCandidate(sBlock, useCandText);
        return {
            id: 'candidate_' + cIdx,
            index: numIdx,
            title: cand.title || ('هوك مرشح ' + (cIdx + 1)),
            text: refined.text,
            source_start: refined.source_start,
            source_end: refined.source_end,
            duration: refined.duration,
            reason: cand.reason || 'هوك متكامل ومثالي للبداية'
        };
    });

    if (parsed && parsed.hook_candidates) {
        for (var pci = 0; pci < parsed.hook_candidates.length; pci++) {
            if (parsed.hook_candidates[pci].id === 'custom_hook') {
                hookCandidates.push(parsed.hook_candidates[pci]);
                break;
            }
        }
    }

    // Select the active hook object based on user preference ('candidate_0', 'candidate_1', 'candidate_2', 'custom_hook', or 'none')
    // In Multi-Speaker / Conference mode, NEVER detach a 4-5s hook from Speaker B at 0.00s that cuts to Speaker A for 60s before returning to Speaker B's severed remainder!
    var isFullTargetMode = (!_targetRange || !_targetRange.max || _targetRange.max >= 99999);
    var activeHook = null;
    if (selectedHookMode !== 'none' && !isCleanChronological && !isConferenceChef && !isEventMultiSpeaker && !(isFullTargetMode && selectedHookMode === 'candidate_0')) {
        for (var hi = 0; hi < hookCandidates.length; hi++) {
            if (hookCandidates[hi].id === selectedHookMode) {
                activeHook = hookCandidates[hi];
                break;
            }
        }
        if (!activeHook) activeHook = hookCandidates[0];
    }

    var deletedSegments = deletedIndices.map(function(dIdx) {
        var dScene = sentences[dIdx];
        return dScene ? {
            index: dIdx,
            source_start: dScene.start,
            source_end: dScene.end,
            text: dScene.text,
            speaker_role: dScene.speaker_role || dScene.speakerRole || 'guest',
            speaker_confidence: dScene.speaker_confidence !== undefined ? dScene.speaker_confidence : 0.85,
            reason: removedReasonMap[dIdx] || 'مقترح لحذف التكرار أو الحشو (يمكنك اعتماده أو إبقاؤه بقرارك)'
        } : null;
    }).filter(Boolean);

    var rawOrdered = (coreNormalized && Array.isArray(coreNormalized.ordered_indices) && coreNormalized.ordered_indices.length > 0)
        ? coreNormalized.ordered_indices
        : ((parsed && parsed.ordered_indices) || []);
    var orderedIndices = rawOrdered.map(function(item) {
        if (typeof item === 'number') return Math.floor(item);
        if (item && typeof item === 'object') {
            var val = item.index !== undefined ? item.index : (item.id !== undefined ? item.id : item.sentence_index);
            if (typeof val === 'number') return Math.floor(val);
            if (typeof val === 'string') return parseInt(val, 10);
        }
        if (typeof item === 'string') return parseInt(item, 10);
        return NaN;
    }).filter(function(n) { return !isNaN(n) && n >= 0 && n < sentences.length; });
    
    // GUARANTEE STRICT CHRONOLOGY FOR OPTION 4 (OR ZERO SILENT LOSS / INTENTIONAL MAGIC FLUFF PURGE):
    if (isCleanChronological) {
        orderedIndices = [];
        for (var siClean = 0; siClean < sentences.length; siClean++) {
            if (deletedIndices.indexOf(siClean) === -1) {
                orderedIndices.push(siClean);
            }
        }
    } else {
        var usedMap = {};
        for (var oi = 0; oi < orderedIndices.length; oi++) {
            usedMap[orderedIndices[oi]] = true;
        }
        for (var si = 0; si < sentences.length; si++) {
            if (!usedMap[si]) {
                if ((!keepAllScenes || isMagic || isOption6 || shouldPurgeInterviewer || workflowMode === 'autonomous_ai' || workflowMode === 'smart_multi_clip') && deletedIndices.indexOf(si) !== -1) {
                    continue; // Purge deleted scenes (fluff, false starts, interviewer, retakes)
                }
                if (workflowMode === 'interactive_review' && keepAllScenes && deletedIndices.indexOf(si) === -1) {
                    orderedIndices.push(si); // Only keep unreferenced footage if explicitly requested in interactive mode
                }
            }
        }

        if (isMagic || isOption6 || shouldPurgeInterviewer || workflowMode === 'autonomous_ai' || workflowMode === 'smart_multi_clip' || !keepAllScenes) {
            orderedIndices = orderedIndices.filter(function(idx) {
                if (shouldPurgeInterviewer && sentences[idx] && (sentences[idx].speaker_role === 'interviewer' || sentences[idx].speakerRole === 'interviewer')) return false;
                return deletedIndices.indexOf(idx) === -1;
            });
        }
    }

    var ARABIC_HESITATION_REGEX = /^(يعني\s*)?([اآأإ]{2,}|[اآأإ]+ه{2,}|ام{2,}|م{2,}|اي{2,}ه+|اح+م*|ت+\.{2,}|um+|uh+|er+|ah+|hmm+|هم{2,})$/i;
    var ARABIC_PREFIX_HESITATION_REGEX = /^(يعني|مثلا|مثلاً|طب|طبعا|طبعاً|فـ?|و|أو|او)\s*([اآأإ]{2,}|اه{2,}|آه{2,}|ام{2,}|هم{2,})$/i;
    var ARABIC_FILLERS_LIST = [
        'اا', 'ااا', 'اااا', 'ااااا',
        'آآ', 'آآآ', 'آآاا',
        'أأ', 'أأأ',
        'ااه', 'اهه', 'اااه', 'آاه', 'آهه',
        'امم', 'اممم', 'امممم',
        'ممم', 'مممم',
        'همم', 'هممم',
        'اييه', 'ايييه',
        'احم',
        'ت..', 'ت...', 'ت....',
        'هاه', 'هاا', 'هئ', 'اووه', 'اوف', 'تنهيدة',
        'يعني اا', 'يعني ااا', 'يعني اااا', 'يعني ااااا',
        'يعني آآ', 'يعني آاا',
        'يعني اهه', 'يعني امم', 'يعني اممم',
        'يعني مثلا اا', 'يعني مثلا ااا',
        'مثلا اا', 'مثلا ااا', 'مثلاً اا', 'مثلاً ااا',
        'فااا', 'ف اا', 'ف ااا',
        'وااا', 'و اا', 'و ااا',
        'او اا', 'او ااا', 'أو اا', 'أو ااا',
        'طب اا', 'طب ااا', 'طبعا اا', 'طبعا ااا',
        'هااا', 'هممم',
        'um', 'uh', 'er', 'ah', 'umm', 'hmm', 'hmmm', 'hum'
    ];
    var aiFillers = (parsed && parsed.fillers_to_cut) || [];
    for (var af = 0; af < aiFillers.length; af++) {
        var afItem = aiFillers[af];
        var afClean = '';
        if (typeof afItem === 'string') {
            afClean = afItem.trim();
        } else if (afItem && typeof afItem === 'object') {
            afClean = (afItem.word || afItem.text || afItem.filler || afItem.name || '').trim();
        }
        if (afClean && ARABIC_FILLERS_LIST.indexOf(afClean) === -1) {
            ARABIC_FILLERS_LIST.push(afClean);
        }
    }

    var EGYPTIAN_ALLOWED_REPEATS = [
        'كده كده', 'كده وكده', 'حبه حبه', 'حبة حبة', 'واحدة واحدة',
        'شوية شوية', 'شوي شوي', 'دقيقة دقيقة', 'يوم يوم', 'سنة سنة',
        'أول بأول', 'اول باول', 'خطوة خطوة', 'مرة مرة',
        'جدا جدا', 'جداً جداً', 'كتير كتير', 'أوي أوي', 'اوي اوي', 'قوي قوي', 'خالص خالص', 'بجد بجد'
    ];

    function isEgyptianEmphaticRepeat(w1, w2) {
        if (!w1 || !w2) return false;
        var normFn = (typeof _normalizeArabicToken === 'function') ? _normalizeArabicToken : function(s) {
            return (s || '').replace(/<[^>]*>/g, '').replace(/[^\u0600-\u06FF]/g, '').trim();
        };
        var n1 = normFn(w1);
        var n2 = normFn(w2);
        if (!n1 || !n2) return false;
        var combo = n1 + ' ' + n2;
        for (var er = 0; er < EGYPTIAN_ALLOWED_REPEATS.length; er++) {
            if (normFn(EGYPTIAN_ALLOWED_REPEATS[er]) === combo) return true;
        }
        return false;
    }

    function isHesitationWord(text) {
        if (!text) return false;
        var clean = text.replace(/<[^>]*>/g, '').replace(/[^\u0600-\u06FFa-zA-Z\s]/g, '').trim().toLowerCase();
        if (!clean) return false;
        // Strictly protect genuine spoken Egyptian vocabulary and pronouns:
        if (/^(إيه|ايه|اية|هم|هما|أنا|انا|إحنا|احنا|هو|هي|انت|انتي|ده|دي|كده|اللي|ما|من|في|على|مع|عن|لو|كان|كل|حاجة|يعني|إن|ان|أن|أو|او|لا|ولا|اه|أه|أيوة|ايوة|طبعا|طبعاً)$/i.test(clean)) {
            return false;
        }
        if (typeof isVocalFillerToken === 'function' && isVocalFillerToken(clean)) return true;
        var norm = (typeof _normalizeArabicToken === 'function') ? _normalizeArabicToken(text) : '';
        if (norm && /^(ايه|هم|هما|انا|احنا|هو|هي|ده|دي|كده|اللي|ما|من|في|علي|مع|عن|لو|كان|كل|حاجه|يعني|ان|او|لا|ولا|اه|ايوه|طبعا)$/.test(norm)) {
            return false;
        }
        if (norm && typeof isVocalFillerToken === 'function' && isVocalFillerToken(norm)) return true;
        if (ARABIC_FILLERS_LIST.indexOf(clean) !== -1) return true;
        if (norm && ARABIC_FILLERS_LIST.indexOf(norm) !== -1) return true;
        if (ARABIC_HESITATION_REGEX.test(clean) || (norm && ARABIC_HESITATION_REGEX.test(norm))) return true;
        if (ARABIC_PREFIX_HESITATION_REGEX.test(clean) || (norm && ARABIC_PREFIX_HESITATION_REGEX.test(norm))) return true;
        return false;
    }

    function _getSafeAcousticStart(firstCap, caps) {
        var startT = firstCap.start || 0;
        var idx = caps.indexOf(firstCap);
        if (idx > 0) {
            var prevCap = caps[idx - 1];
            var gap = startT - (prevCap.end || 0);
            if (gap >= 0.08) {
                // Padded cut (80-120ms pre-roll handle clamped to prevent encroaching on previous word)
                return Math.max((prevCap.end || 0) + 0.012, startT - Math.min(0.11, Math.max(0.08, gap * 0.45)));
            } else if (gap > 0.015) {
                return Math.max((prevCap.end || 0) + 0.008, startT - (gap * 0.45));
            } else {
                // Zero/negative gap between consecutive words: still apply safe 80ms pre-roll unless bounded by prevCap.start
                var minPrevBound = (prevCap.end && prevCap.end <= startT) ? Math.max(0, prevCap.end - 0.02) : Math.max(0, startT - 0.08);
                return Math.max(minPrevBound, startT - 0.08);
            }
        }
        return Math.max(0, startT - 0.095);
    }

    function _getSafeAcousticEnd(lastCap, caps) {
        var endT = lastCap.end || 0;
        var idx = caps.indexOf(lastCap);
        if (idx >= 0 && idx < caps.length - 1) {
            var nextCap = caps[idx + 1];
            var gap = (nextCap.start || 0) - endT;
            if (gap >= 0.08) {
                // Allow natural acoustic decay into silence gap: 80-120ms post-roll handle
                return Math.min((nextCap.start || 0) - 0.012, endT + Math.min(0.12, Math.max(0.08, gap * 0.45)));
            } else if (gap > 0.015) {
                return Math.min((nextCap.start || 0) - 0.008, endT + (gap * 0.45));
            } else {
                var maxNextBound = (nextCap.start && nextCap.start >= endT) ? (nextCap.start + 0.02) : (endT + 0.08);
                return Math.min(maxNextBound, endT + 0.08);
            }
        }
        return endT + 0.105;
    }

    function _tightenSegment(sourceStart, sourceEnd, caps, minGap) {
        if (!autoCutSilences) {
            return [{ start: sourceStart, end: sourceEnd, text: '' }];
        }
        var gapThreshold = minGap || 0.30; // 300ms threshold for crisp, professional broadcast pacing
        var sourceCaps = rawCapsForTighten || caps;

        var subCaps = sourceCaps.filter(function(c, cIdx) {
            var cStart = (typeof c.start === 'number') ? c.start : (parseFloat(c.start) || 0);
            var cDur = (typeof c.duration === 'number') ? c.duration : (parseFloat(c.duration) || 0);
            var cEnd = (typeof c.end === 'number' && !isNaN(c.end)) ? c.end : (cStart + cDur);
            var isInside = (cStart >= (sourceStart - 0.05) && cEnd <= (sourceEnd + 0.05));
            if (!isInside) return false;
            var prevWord = (cIdx > 0 && sourceCaps[cIdx - 1]) ? (sourceCaps[cIdx - 1].text || sourceCaps[cIdx - 1].word || '') : '';
            var nextWord = (cIdx < sourceCaps.length - 1 && sourceCaps[cIdx + 1]) ? (sourceCaps[cIdx + 1].text || sourceCaps[cIdx + 1].word || '') : '';
            var curWord = (c.text || c.word || '').trim();
            if (isEgyptianEmphaticRepeat(prevWord, curWord) || isEgyptianEmphaticRepeat(curWord, nextWord)) {
                return true; // Strongly protect Egyptian emphatic repeat!
            }
            if (c._isStutter) return false; // Strictly exclude stutters and stammer bursts!
            var isFiller = isHesitationWord(curWord) || c._isFiller || (typeof isVocalFillerToken === 'function' && isVocalFillerToken(curWord));
            return !isFiller;
        });
        subCaps.sort(function(a, b) { return (a.start || 0) - (b.start || 0); });

        if (subCaps.length === 0) {
            return [{ start: sourceStart, end: sourceEnd, text: '' }];
        }

        // Fillers & stutters occurring inside this time window that should force a cut boundary
        var excisedInside = sourceCaps.filter(function(c) {
            var cStart = (typeof c.start === 'number') ? c.start : (parseFloat(c.start) || 0);
            var cDur = (typeof c.duration === 'number') ? c.duration : (parseFloat(c.duration) || 0);
            var cEnd = (typeof c.end === 'number' && !isNaN(c.end)) ? c.end : (cStart + cDur);
            var isInside = (cStart >= (sourceStart - 0.05) && cEnd <= (sourceEnd + 0.05));
            var curWord = (c.text || c.word || '').trim();
            return isInside && (isHesitationWord(curWord) || c._isFiller || c._isStutter || (typeof isVocalFillerToken === 'function' && isVocalFillerToken(curWord)));
        });

        var tightCuts = [];
        var curStart = _getSafeAcousticStart(subCaps[0], sourceCaps);
        var lastCapInBlock = subCaps[0];

        for (var ci = 1; ci < subCaps.length; ci++) {
            var c = subCaps[ci];
            var lastEnd = (typeof lastCapInBlock.end === 'number' && !isNaN(lastCapInBlock.end)) ? 
                lastCapInBlock.end : (lastCapInBlock.start + (lastCapInBlock.duration || 0));
            var gap = (c.start || 0) - lastEnd;

            // Check if there was any hesitation filler or stutter between lastCapInBlock and c
            var hasExcisedBetween = false;
            for (var fi = 0; fi < excisedInside.length; fi++) {
                var f = excisedInside[fi];
                if (f.start >= (lastEnd - 0.05) && f.end <= (c.start + 0.05)) {
                    hasExcisedBetween = true;
                    break;
                }
            }

            if (gap >= gapThreshold || hasExcisedBetween) {
                var cEndPt = Math.round(_getSafeAcousticEnd(lastCapInBlock, sourceCaps) * 1000) / 1000;
                if (cEndPt > curStart + 0.08) {
                    tightCuts.push({
                        start: Math.round(curStart * 1000) / 1000,
                        end: cEndPt
                    });
                }
                curStart = _getSafeAcousticStart(c, sourceCaps);
            }
            lastCapInBlock = c;
        }

        var finalEnd = Math.round(_getSafeAcousticEnd(lastCapInBlock, sourceCaps) * 1000) / 1000;
        if (finalEnd > curStart + 0.08) {
            tightCuts.push({
                start: Math.round(curStart * 1000) / 1000,
                end: finalEnd
            });
        }

        return tightCuts.length > 0 ? tightCuts : [{ start: sourceStart, end: sourceEnd, text: '' }];
    }

    var sequencePlan = [];

    // Map story_beats by segment ID for rich beat annotation on timeline slices
    var beatBySegMap = {};
    if (coreNormalized && Array.isArray(coreNormalized.story_beats)) {
        for (var sbi = 0; sbi < coreNormalized.story_beats.length; sbi++) {
            var sbItem = coreNormalized.story_beats[sbi];
            if (sbItem && Array.isArray(sbItem.segment_ids)) {
                for (var sbs = 0; sbs < sbItem.segment_ids.length; sbs++) {
                    beatBySegMap[sbItem.segment_ids[sbs]] = sbItem;
                }
            }
        }
    }

    function _addSceneToPlan(role, startSec, endSec, textContent, zoomMode, segMeta) {
        var slices = null;
        var sourceWords = rawCapsForTighten || captions;
        if (sbCore && sbCore.cleanupEngine && typeof sbCore.cleanupEngine.buildCleanSlicesForSegment === 'function') {
            var segObjRef = (segMeta && typeof segMeta.index === 'number' && sentences[segMeta.index]) ? sentences[segMeta.index] : null;
            var effStartSec = startSec;
            var effEndSec = endSec;
            var effTextContent = textContent;
            var removeRanges = [];
            if (segObjRef && Array.isArray(segObjRef.sub_splits) && segObjRef.sub_splits.length > 0 && Math.abs(startSec - segObjRef.start) < 0.08 && Math.abs(endSec - segObjRef.end) < 0.08) {
                var keptSubs = [];
                for (var sbi = 0; sbi < segObjRef.sub_splits.length; sbi++) {
                    var sbItem = segObjRef.sub_splits[sbi];
                    if (sbItem.action === 'remove') {
                        removeRanges.push({ start: sbItem.start - 0.02, end: sbItem.end + 0.02 });
                    } else {
                        keptSubs.push(sbItem);
                    }
                }
                if (keptSubs.length > 0) {
                    effStartSec = keptSubs[0].start;
                    effEndSec = keptSubs[keptSubs.length - 1].end;
                    effTextContent = keptSubs.map(function(k) { return k.text || ''; }).join(' ').trim() || textContent;
                }
            }
            var segWordsList = (segObjRef && Array.isArray(segObjRef.words) && segObjRef.words.length > 0 && Math.abs(startSec - segObjRef.start) < 0.08 && Math.abs(endSec - segObjRef.end) < 0.08)
                ? segObjRef.words
                : sourceWords.filter(function(w) {
                    var ws = (typeof w.start === 'number') ? w.start : (parseFloat(w.start) || 0);
                    var we = (typeof w.end === 'number' && !isNaN(w.end)) ? w.end : (ws + (parseFloat(w.duration) || 0.25));
                    return ws >= (effStartSec - 0.05) && we <= (effEndSec + 0.05);
                });
            if (removeRanges.length > 0) {
                segWordsList = segWordsList.filter(function(w) {
                    if (w._isStutter) return false;
                    var ws = (typeof w.start === 'number') ? w.start : (parseFloat(w.start) || 0);
                    var we = (typeof w.end === 'number' && !isNaN(w.end)) ? w.end : (ws + (parseFloat(w.duration) || 0.25));
                    var wMid = (ws + we) * 0.5;
                    for (var ri = 0; ri < removeRanges.length; ri++) {
                        if (wMid >= removeRanges[ri].start && wMid <= removeRanges[ri].end) return false;
                    }
                    return true;
                });
            }
            var pseudoSeg = {
                start: effStartSec,
                end: effEndSec,
                text: effTextContent,
                words: segWordsList
            };
            var segWavRaw = (opts._speakerAnalysis && opts._speakerAnalysis.wavData) ? opts._speakerAnalysis.wavData : null;
            var segWavDur = segWavRaw ? (Number(segWavRaw.totalDurationSec || segWavRaw.durationSec) || 0) : 0;
            var segWavForClean = (segWavRaw && (!segWavDur || segWavDur >= effEndSec - 0.5))
                ? segWavRaw
                : null;
            var allWordsForSlices = (Array.isArray(opts._reconciledWords) && opts._reconciledWords.length > 0)
                ? opts._reconciledWords
                : sourceWords;
            var confPauseCutSec = isConferenceChef ? 1.10 : 0.35;
            slices = sbCore.cleanupEngine.buildCleanSlicesForSegment(
                pseudoSeg,
                allWordsForSlices,
                segWavForClean,
                {
                    autoCutSilences: autoCutSilences,
                    internalPauseCutSec: confPauseCutSec,
                    preserveConversationalClosers: isConferenceChef,
                    allowGenerousHandles: isConferenceChef,
                    preHandleSec: isConferenceChef ? 0.095 : 0.08,
                    postHandleSec: isConferenceChef ? 0.14 : 0.10,
                    minSliceSec: 0.40,
                    crossfadeFrames: 3
                }
            );
        }
        if (!slices || slices.length === 0) {
            slices = _tightenSegment(startSec, endSec, captions, isConferenceChef ? 1.10 : 0.35);
        }

        for (var sl = 0; sl < slices.length; sl++) {
            var slice = slices[sl];
            var sliceDur = (slice.end || 0) - (slice.start || 0);
            if (sliceDur < 0.40) continue; // Strictly enforce >= 0.40s (400ms) minimum slice duration to prevent micro-glitches

            var prevPlanSlice = sequencePlan.length > 0 ? sequencePlan[sequencePlan.length - 1] : null;
            var sameAngleJumpCut = !!(prevPlanSlice && Math.abs((slice.start || 0) - (prevPlanSlice.source_end || 0)) < 18.0);
            var prevScale = (prevPlanSlice && prevPlanSlice.punch_in_scale) ? prevPlanSlice.punch_in_scale : 100;
            var targetJumpScale = isConferenceChef ? 108 : 114;
            var punchInScale = sameAngleJumpCut ? (prevScale > 104 ? 100 : targetJumpScale) : 100;
            var guestTargetGainDb = (opts._speakerAnalysis && opts._speakerAnalysis.wavData && typeof opts._speakerAnalysis.wavData.targetGainDb === 'number')
                ? opts._speakerAnalysis.wavData.targetGainDb
                : 0;

            sequencePlan.push({
                order: sequencePlan.length + 1,
                role: role,
                is_hook: !!(segMeta && segMeta.is_hook),
                is_teaser_copy: !!(segMeta && segMeta.is_teaser_copy),
                source_start: slice.start,
                source_end: slice.end,
                text: (sl === 0) ? textContent : (slice.text || ''),
                action: 'keep',
                highlight_word: '',
                zoom: zoomMode,
                punch_in_scale: punchInScale,
                needs_broll_marker: sameAngleJumpCut,
                needs_uncertain_marker: !!(segMeta && segMeta.uncertain_speaker),
                audio_lead_sec: 0.050,
                audio_gain_db: guestTargetGainDb,
                question_card_text: (sl === 0 && segMeta && segMeta.question_card_text) ? segMeta.question_card_text : '',
                context_dependent: !!(sl === 0 && segMeta && segMeta.context_dependent),
                crossfade_frames: slice.crossfade_frames || 3,
                segment_index: (segMeta && segMeta.index !== undefined) ? segMeta.index : null,
                speaker_role: (segMeta && segMeta.speaker_role) ? segMeta.speaker_role : 'guest',
                speaker_confidence: (segMeta && segMeta.speaker_confidence !== undefined) ? segMeta.speaker_confidence : 0.90,
                uncertain_speaker: !!(segMeta && segMeta.uncertain_speaker),
                beat_type: (segMeta && segMeta.beat_type) ? segMeta.beat_type : '',
                beat_priority: (segMeta && segMeta.beat_priority) ? segMeta.beat_priority : 1,
                beat_summary: (segMeta && segMeta.beat_summary) ? segMeta.beat_summary : ''
            });
        }
    }

    // 1. If an active hook is chosen, prepend it as Scene 1 (Clean Complete Sentence or Long-Form Teaser)
    var hookIsSubClauseTeaser = false;
    if (activeHook) {
        var hookSegObj = (typeof activeHook.index === 'number' && sentences[activeHook.index]) ? sentences[activeHook.index] : null;
        if (hookSegObj) {
            var fullSegDur = (hookSegObj.end || 0) - (hookSegObj.start || 0);
            var hookSubDur = (activeHook.source_end || 0) - (activeHook.source_start || 0);
            // Unless the source segment is > 8.5s in a long video (> 60s), always use the FULL grammatical segment so no half-sentence is ever left behind!
            var totalOrigSpan = sentences.length > 0 ? ((sentences[sentences.length - 1].end || 0) - (sentences[0].start || 0)) : 0;
            if (fullSegDur <= 8.5 || totalOrigSpan <= 60.0 || Math.abs(fullSegDur - hookSubDur) < 0.60) {
                activeHook.source_start = hookSegObj.start;
                activeHook.source_end = hookSegObj.end;
                activeHook.duration = Math.round(fullSegDur * 10) / 10;
                activeHook.text = hookSegObj.text || activeHook.text;
                hookIsSubClauseTeaser = false;
            } else {
                hookIsSubClauseTeaser = true;
            }
        }
        _addSceneToPlan('Hook (خاطف البداية 🪝)', activeHook.source_start, activeHook.source_end, activeHook.text, 'in', {
            index: activeHook.index,
            is_hook: true,
            is_teaser_copy: hookIsSubClauseTeaser,
            speaker_role: hookSegObj ? (hookSegObj.speaker_role || 'guest') : 'guest',
            speaker_confidence: hookSegObj ? (hookSegObj.speaker_confidence || 0.95) : 0.95,
            uncertain_speaker: hookSegObj ? !!hookSegObj.uncertain_speaker : false,
            beat_type: 'hook',
            beat_priority: 1,
            beat_summary: activeHook.reason || 'خاطف البداية'
        });
    }

    // 2. Append the full narrative story — with clean full-segment hook deduplication (NEVER slicing a sentence mid-clause!)
    var hookStart = activeHook ? activeHook.source_start : -1;
    var hookEnd = activeHook ? activeHook.source_end : -1;

    var maxTargetSec = 999999;
    if (_targetRange) maxTargetSec = _targetRange.max + 0.5;

    // 🧩 Story-critical sentences (AI essential_indices + priority 1 beats) are prioritized, but capped to effectiveBudget if over-populated
    var essentialMap = {};
    var rawEssentials = (coreNormalized && Array.isArray(coreNormalized.essential_indices) && coreNormalized.essential_indices.length > 0)
        ? coreNormalized.essential_indices
        : ((parsed && parsed.essential_indices) || []);
    rawEssentials.forEach(function (it) {
        var n = (it && typeof it === 'object') ? (it.index !== undefined ? it.index : it.id) : it;
        n = parseInt(n, 10);
        if (!isNaN(n) && n >= 0 && n < sentences.length && deletedIndices.indexOf(n) === -1) essentialMap[n] = true;
    });

    // Smart CTA reservation if target duration is capped (NEVER re-append a segment already played as the opening Hook!)
    var hasCta = false;
    var ctaSentenceIdx = -1;
    var ctaDur = 0;
    if (maxTargetSec < 999999 && orderedIndices.length > 2) {
        var potentialCtaIdx = orderedIndices[orderedIndices.length - 1];
        if (activeHook && !hookIsSubClauseTeaser && potentialCtaIdx === activeHook.index) {
            potentialCtaIdx = -1;
        }
        if (potentialCtaIdx !== -1 && sentences[potentialCtaIdx]) {
            var ctaCheckDur = sentences[potentialCtaIdx].end - sentences[potentialCtaIdx].start;
            if (ctaCheckDur > 0 && ctaCheckDur <= 8.5 && (maxTargetSec - ctaCheckDur) >= 15.0) {
                hasCta = true;
                ctaSentenceIdx = potentialCtaIdx;
                ctaDur = ctaCheckDur;
            }
        }
    }

    var effectiveBudget = hasCta ? (maxTargetSec - ctaDur) : maxTargetSec;
    var accumulatedDuration = activeHook ? (hookEnd - hookStart) : 0;

    // Reserve the essential scenes first (and demote lowest-priority essentials if Gemini over-populated essential_indices beyond effectiveBudget)
    var essentialReserve = 0;
    var essentialCandidatesWithDur = [];
    if (maxTargetSec < 999999) {
        var beatTypeRank = { hook: 1, cta: 1, solution: 2, problem: 3, point: 4, insight: 5, proof: 6, example: 7 };
        for (var er = 0; er < orderedIndices.length; er++) {
            var eIdx = orderedIndices[er];
            if (!essentialMap[eIdx] || !sentences[eIdx] || (hasCta && eIdx === ctaSentenceIdx)) continue;
            var eS = sentences[eIdx].start, eE = sentences[eIdx].end;
            if (activeHook && eS < hookEnd && eE > hookStart) {
                if (eS >= hookStart && eE <= hookEnd) continue;
                if (eS >= hookStart) eS = hookEnd; else if (eE <= hookEnd) eE = hookStart;
            }
            var eDur = eE - eS;
            if (eDur > 0.2) {
                var bm = beatBySegMap[eIdx];
                var bRank = (bm && bm.beat_type && beatTypeRank[bm.beat_type]) ? beatTypeRank[bm.beat_type] : 5;
                var bPrio = (bm && typeof bm.priority === 'number') ? bm.priority : 2;
                essentialReserve += eDur;
                essentialCandidatesWithDur.push({ idx: eIdx, dur: eDur, prio: bPrio, rank: bRank, order: er });
            }
        }
        // If Gemini marked too many sentences as essential so they exceed effectiveBudget, demote lowest-priority ones first
        if (essentialReserve + accumulatedDuration > effectiveBudget && essentialCandidatesWithDur.length > 1) {
            essentialCandidatesWithDur.sort(function (a, b) {
                if (b.prio !== a.prio) return b.prio - a.prio;
                if (b.rank !== a.rank) return b.rank - a.rank;
                return b.order - a.order;
            });
            for (var dmi = 0; dmi < essentialCandidatesWithDur.length; dmi++) {
                if (essentialReserve + accumulatedDuration <= effectiveBudget) break;
                var demoteItem = essentialCandidatesWithDur[dmi];
                delete essentialMap[demoteItem.idx];
                essentialReserve = Math.max(0, essentialReserve - demoteItem.dur);
            }
        }
    }
    var optionalBudget = Math.max(0, effectiveBudget - accumulatedDuration - essentialReserve);
    var optionalAccum = 0;
    var essentialKeptCount = 0;
    var essentialOverBudget = [];

    for (var oi2 = 0; oi2 < orderedIndices.length; oi2++) {
        var sIdx = orderedIndices[oi2];
        var sBlock = sentences[sIdx];
        if (!sBlock) continue;

        if (hasCta && sIdx === ctaSentenceIdx) {
            // Reserved for CTA at conclusion
            continue;
        }

        var sStart = sBlock.start;
        var sEnd = sBlock.end;
        var sText = sBlock.text;

        // Hook Deduplication: skip exact full-segment duplicates already played as Hook, and NEVER mutilate a sentence mid-clause!
        if (activeHook && !hookIsSubClauseTeaser) {
            if (sIdx === activeHook.index || (sStart >= (hookStart - 0.12) && sEnd <= (hookEnd + 0.12))) {
                continue;
            }
        }

        if ((sEnd - sStart) < 0.40) continue;

        var sceneDur = sEnd - sStart;
        var _isEssential = essentialMap[sIdx] === true;
        if (maxTargetSec < 999999 && ((!_isEssential && (optionalAccum + sceneDur) > (optionalBudget + 1.5)) || (accumulatedDuration + sceneDur) > (effectiveBudget + 1.5))) {
            deletedSegments.push({
                index: sIdx,
                source_start: sStart,
                source_end: sEnd,
                speaker_role: sBlock.speaker_role || 'guest',
                reason: "استبعاد ذكي حسب الأولوية (Beat Priority) للالتزام بالمدة المحددة (" + Math.round(maxTargetSec) + " ثانية)",
                text: sText
            });
            continue;
        }

        accumulatedDuration += sceneDur;
        if (_isEssential) {
            essentialKeptCount++;
            if (maxTargetSec < 999999 && accumulatedDuration > effectiveBudget + 1.5) essentialOverBudget.push(sText);
        } else {
            optionalAccum += sceneDur;
        }
        var beatMeta = beatBySegMap[sIdx] || null;
        var role = isCleanChronological
            ? ('Clean Chronological #' + (oi2 + 1))
            : (beatMeta && beatMeta.beat_type ? ('Beat: ' + beatMeta.beat_type.toUpperCase()) : ((sequencePlan.length === 0) ? 'Intro' : (oi2 === orderedIndices.length - 1 ? 'CTA' : 'Narrative Story')));
        var zoom = (sequencePlan.length % 2 === 0) ? 'in' : 'out';

        _addSceneToPlan(role, sStart, sEnd, sText, zoom, {
            index: sIdx,
            speaker_role: sBlock.speaker_role || 'guest',
            speaker_confidence: sBlock.speaker_confidence !== undefined ? sBlock.speaker_confidence : 0.90,
            uncertain_speaker: !!sBlock.uncertain_speaker,
            question_card_text: sBlock.question_card_text || '',
            context_dependent: !!sBlock.context_dependent,
            beat_type: beatMeta ? beatMeta.beat_type : '',
            beat_priority: beatMeta ? beatMeta.priority : (_isEssential ? 1 : 2),
            beat_summary: beatMeta ? beatMeta.summary : ''
        });
    }

        if (hasCta && ctaSentenceIdx !== -1 && sentences[ctaSentenceIdx]) {
        var ctaBlock = sentences[ctaSentenceIdx];
        var ctaBeat = beatBySegMap[ctaSentenceIdx] || null;
        _addSceneToPlan('CTA & Conclusion', ctaBlock.start, ctaBlock.end, ctaBlock.text, (sequencePlan.length % 2 === 0) ? 'in' : 'out', {
            index: ctaSentenceIdx,
            speaker_role: ctaBlock.speaker_role || 'guest',
            speaker_confidence: ctaBlock.speaker_confidence !== undefined ? ctaBlock.speaker_confidence : 0.90,
            uncertain_speaker: !!ctaBlock.uncertain_speaker,
            question_card_text: ctaBlock.question_card_text || '',
            context_dependent: !!ctaBlock.context_dependent,
            beat_type: 'cta',
            beat_priority: 1,
            beat_summary: ctaBeat ? ctaBeat.summary : 'خاتمة ودعوة للتفاعل'
        });
    }

    // 🔊 Mandatory Post-Build Waveform / Earshot Silence Verification (Part 1 Item 1.1):
    // Scans the concatenated output timeline waveform across all kept slices (including slice-to-slice splices).
    // Automatically trims or splits any silence > 0.35s / > 0.50s so zero silences > 0.50s remain in the output.
    var silenceVerificationReport = null;
    var maxPlanSourceEnd = sequencePlan.reduce(function (mx, s) { return Math.max(mx, Number(s && s.source_end) || 0); }, 0);
    var activePcmDur = activePcmData ? (Number(activePcmData.totalDurationSec || activePcmData.durationSec) || 0) : 0;
    var pcmCoversTimeline = Boolean(activePcmData && (!activePcmDur || activePcmDur >= maxPlanSourceEnd - 0.5));
    if (sbCore && sbCore.cleanupEngine && typeof sbCore.cleanupEngine.verifyAndTrimOutputSilences === 'function' && pcmCoversTimeline) {
        var protWordsForTrim = (Array.isArray(opts._reconciledWords) && opts._reconciledWords.length > 0)
            ? opts._reconciledWords
            : (rawCapsForTighten || captions);
        silenceVerificationReport = sbCore.cleanupEngine.verifyAndTrimOutputSilences(sequencePlan, activePcmData, {
            maxAllowedSilenceSec: isConferenceChef ? 1.15 : 0.45,
            internalSplitSilenceSec: isConferenceChef ? 1.10 : 0.35,
            protectedWords: protWordsForTrim
        });
        if (silenceVerificationReport && Array.isArray(silenceVerificationReport.sequencePlan) && silenceVerificationReport.sequencePlan.length > 0) {
            sequencePlan = silenceVerificationReport.sequencePlan;
        }
    }

    // 🛡️ HARD Speech & Captions Only Gate for SUPER anyheroespro (strips all .JPG stills & silent B-roll)
    var isSpeechOnlySuperAnyheroespro = isConferenceChef || (!isOption7 && !isEventMultiSpeaker && (workflowMode !== 'event_multi_speaker' && workflowMode !== 'option_7_event'));
    if (isSpeechOnlySuperAnyheroespro && sbCore && sbCore.cleanupEngine && typeof sbCore.cleanupEngine.enforceSpeechOnlySequencePlan === 'function') {
        var sentenceWordsFeed = [];
        if (Array.isArray(sentences)) {
            for (var swi = 0; swi < sentences.length; swi++) {
                var sObj = sentences[swi];
                if (sObj && !sObj.autoRemoveReason && sObj.speakerRole !== 'interviewer' && Array.isArray(sObj.words)) {
                    sentenceWordsFeed = sentenceWordsFeed.concat(sObj.words);
                }
            }
        }
        var speechWordFeed = (opts._reconciledWords && opts._reconciledWords.length > 0)
            ? opts._reconciledWords
            : (Array.isArray(opts.rawWords) && opts.rawWords.length > 0
                ? opts.rawWords
                : (sentenceWordsFeed.length > 0
                    ? sentenceWordsFeed
                    : (Array.isArray(captions) && captions.length > 0 ? captions : null)));
        var tlClipsForGate = Array.isArray(opts.timelineClips)
            ? opts.timelineClips
            : ((typeof window !== 'undefined' && Array.isArray(window._anyheroesproTimelineClips)) ? window._anyheroesproTimelineClips : []);
        sequencePlan = sbCore.cleanupEngine.enforceSpeechOnlySequencePlan(sequencePlan, speechWordFeed, tlClipsForGate, {
            maxWordGapSec: isConferenceChef ? 1.20 : (pcmCoversTimeline ? 0.65 : 0.45),
            preHandleSec: isConferenceChef ? 0.095 : 0.08,
            postHandleSec: isConferenceChef ? 0.18 : (pcmCoversTimeline ? 0.20 : 0.10),
            minSliceSec: 0.40
        });
    }

    // 🛡️ Frame-Quantized Zero-Overlap Cut Timing Guard (prevents syllable doubling or overlapping splices!)
    var planFps = (Number(opts.fps) > 0 && isFinite(Number(opts.fps))) ? Number(opts.fps) : 30;
    var frameStepSec = 1.0 / planFps;
    var sanitizedSequencePlan = [];
    for (var spz = 0; spz < sequencePlan.length; spz++) {
        var spSlice = sequencePlan[spz];
        if (!spSlice || spSlice.action === 'delete') continue;
        var qStart = Math.max(0, Math.round((Number(spSlice.source_start) || 0) / frameStepSec) * frameStepSec);
        var qEnd = Math.max(qStart, Math.round((Number(spSlice.source_end) || 0) / frameStepSec) * frameStepSec);
        // Prevent overlap when two consecutive non-teaser slices come chronologically from the same take
        if (sanitizedSequencePlan.length > 0) {
            var prevKept = sanitizedSequencePlan[sanitizedSequencePlan.length - 1];
            var bothMainBody = !prevKept.is_teaser_copy && !spSlice.is_teaser_copy;
            if (bothMainBody && qStart < prevKept.source_end && qEnd > prevKept.source_end && qStart >= prevKept.source_start) {
                qStart = prevKept.source_end;
            }
        }
        qStart = Math.round(qStart * 1000) / 1000;
        qEnd = Math.round(qEnd * 1000) / 1000;
        if ((qEnd - qStart) < 0.40) continue;
        spSlice.source_start = qStart;
        spSlice.source_end = qEnd;
        spSlice.order = sanitizedSequencePlan.length + 1;
        sanitizedSequencePlan.push(spSlice);
    }
    if (sanitizedSequencePlan.length > 0) {
        sequencePlan = sanitizedSequencePlan;
    }

    // 🔥 Marketing & Editorial Hot-Keyword Matcher ("الهوت كي / الكلمات المفتاحية في الكابشن")
    var aiHotKeywordsNorm = [];
    var rawHotKw = [];
    if (parsed && Array.isArray(parsed.hot_keywords)) rawHotKw = rawHotKw.concat(parsed.hot_keywords);
    if (parsed && Array.isArray(parsed.highlights)) {
        for (var hki = 0; hki < parsed.highlights.length; hki++) {
            if (parsed.highlights[hki] && parsed.highlights[hki].word) rawHotKw.push(parsed.highlights[hki].word);
        }
    }
    if (opts._voiceprintSummary && Array.isArray(opts._voiceprintSummary.strategicKeyPoints)) {
        for (var skp = 0; skp < opts._voiceprintSummary.strategicKeyPoints.length; skp++) {
            var skObj = opts._voiceprintSummary.strategicKeyPoints[skp];
            if (skObj && skObj.keyword) rawHotKw.push(skObj.keyword);
        }
    }
    var _normHotKey = function (str) {
        return String(str || '')
            .replace(/<[^>]*>/g, '')
            .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
            .replace(/[آأإٱ]/g, 'ا')
            .replace(/ة/g, 'ه')
            .replace(/ى/g, 'ي')
            .replace(/[^\u0600-\u06FFa-zA-Z0-9%]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    };
    for (var rkw = 0; rkw < rawHotKw.length; rkw++) {
        var nk = _normHotKey(rawHotKw[rkw]);
        if (nk && nk.length >= 2 && aiHotKeywordsNorm.indexOf(nk) === -1) {
            aiHotKeywordsNorm.push(nk);
        }
    }
    function _matchesHotKeyword(textVal) {
        if (!textVal) return false;
        var nt = _normHotKey(textVal);
        if (!nt || nt.length < 2) return false;
        var ntWords = nt.split(/\s+/).filter(Boolean).length;
        // Numbers with percentages/units are automatic marketing hot keywords (only on compact phrases <= 4 words)
        if (ntWords <= 4 && /\d+\s*(?:%|في\s*الميه|جنيه|دولار|يوم|اسبوع|شهر|سنه|ساعه|ضعف|اضعاف)/i.test(nt)) return true;
        for (var mk = 0; mk < aiHotKeywordsNorm.length; mk++) {
            var kw = aiHotKeywordsNorm[mk];
            var kwWords = kw.split(/\s+/).filter(Boolean).length;
            if (nt === kw) return true;
            if (kw.length >= 4 && ntWords <= Math.max(2, kwWords + 1) && (nt.indexOf(kw) !== -1 || (nt.length >= 4 && kw.indexOf(nt) !== -1))) {
                return true;
            }
        }
        if (ntWords <= 4 && typeof _isImportantTerm === 'function' && _isImportantTerm(textVal)) return true;
        return false;
    }

    // Generate new sequentially aligned captions matching the master cut
    var reorderedCaptions = [];
    var masterTimelineCursor = 0.0;

    for (var p = 0; p < sequencePlan.length; p++) {
        var seg = sequencePlan[p];
        if (seg.action === 'delete') continue;

        var segDuration = seg.source_end - seg.source_start;
        if (segDuration < 0.40) continue; // Strictly skip slices < 0.40s to prevent micro-cuts

        var subCaps = [];
        for (var ci = 0; ci < captions.length; ci++) {
            var c = captions[ci];
            var cStart = c.start || 0;
            var cEnd = c.end || 0;
            var cText = (c.text || c.word || '').trim();
            var isFiller = isHesitationWord(cText) || c._isFiller || (typeof isVocalFillerToken === 'function' && isVocalFillerToken(cText));
            var isStutter = c._isStutter;
            if (isFiller || isStutter) continue;

            var ovStart = Math.max(cStart, seg.source_start);
            var ovEnd = Math.min(cEnd, seg.source_end);
            if (ovEnd - ovStart > 0.03) {
                subCaps.push(c);
            }
        }

        if (subCaps.length > 0) {
            for (var sc = 0; sc < subCaps.length; sc++) {
                var sCap = subCaps[sc];
                var rawCapText = (sCap.text || sCap.word || '').trim();
                var cleanCapText = _correctEgyptianSpeechAnomalies(rawCapText);
                cleanCapText = _enforceEnglishLatinDictionary(cleanCapText);
                if (isHesitationWord(cleanCapText) || (typeof isVocalFillerToken === 'function' && isVocalFillerToken(cleanCapText))) {
                    continue; // Skip any residual vocal filler
                }

                var relStart = Math.max(0, sCap.start - seg.source_start);
                var relEnd = Math.min(segDuration, sCap.end - seg.source_start);
                var newStart = masterTimelineCursor + relStart;
                var newEnd = masterTimelineCursor + relEnd;

                if (newEnd > newStart) {
                    // Deduplication: skip ONLY when the exact same source caption (same source timestamp & teaser flag) overlapped two adjacent slices
                    var isDuplicate = false;
                    for (var dd = reorderedCaptions.length - 1; dd >= Math.max(0, reorderedCaptions.length - 5); dd--) {
                        var prev = reorderedCaptions[dd];
                        var sameSourceCap = (typeof prev._srcStart === 'number' && Math.abs(prev._srcStart - (sCap.start || 0)) < 0.04 && Math.abs((prev._srcEnd || 0) - (sCap.end || 0)) < 0.04);
                        if (prev.text === cleanCapText && sameSourceCap && Boolean(prev._isTeaser) === Boolean(seg.is_teaser_copy) && Math.abs(prev.end - newStart) < 0.5) {
                            isDuplicate = true;
                            break;
                        }
                    }
                    if (isDuplicate) continue;

                    // Overlap prevention: ensure no overlap with previous caption
                    if (reorderedCaptions.length > 0) {
                        var lastCap = reorderedCaptions[reorderedCaptions.length - 1];
                        if (newStart < lastCap.end) {
                            newStart = lastCap.end + 0.001;
                        }
                    }

                    if (newEnd > newStart) {
                        reorderedCaptions.push({
                            start: Math.round(newStart * 1000) / 1000,
                            end: Math.round(newEnd * 1000) / 1000,
                            acousticStart: Math.round(newStart * 1000) / 1000,
                            acousticEnd: Math.round(newEnd * 1000) / 1000,
                            text: cleanCapText,
                            important: Boolean(sCap.important) || _isImportantTerm(cleanCapText) || _matchesHotKeyword(cleanCapText),
                            hotKeyword: Boolean(sCap.hotKeyword) || _matchesHotKeyword(cleanCapText),
                            sceneOrder: p + 1,
                            _srcStart: sCap.start || 0,
                            _srcEnd: sCap.end || 0,
                            _isTeaser: Boolean(seg.is_teaser_copy)
                        });
                    }
                }
            }
        } else if (seg.text && seg.text.trim()) {
            var rawSegText = seg.text.trim();
            var cleanSegText = _correctEgyptianSpeechAnomalies(rawSegText);
            cleanSegText = _enforceEnglishLatinDictionary(cleanSegText);
            if (!isHesitationWord(cleanSegText) && !(typeof isVocalFillerToken === 'function' && isVocalFillerToken(cleanSegText))) {
                reorderedCaptions.push({
                    start: Math.round(masterTimelineCursor * 1000) / 1000,
                    end: Math.round((masterTimelineCursor + segDuration) * 1000) / 1000,
                    acousticStart: Math.round(masterTimelineCursor * 1000) / 1000,
                    acousticEnd: Math.round((masterTimelineCursor + segDuration) * 1000) / 1000,
                    text: cleanSegText,
                    important: _isImportantTerm(cleanSegText) || _matchesHotKeyword(cleanSegText),
                    hotKeyword: _matchesHotKeyword(cleanSegText),
                    sceneOrder: p + 1
                });
            }
        }

        masterTimelineCursor += segDuration;
    }

    // Caption = Video (حاجة واحدة)
    // كل segment في sequencePlan مبني أصلاً من الكابشن
    // لما نقطع أو ننقل الفيديو، الكابشن بيتنقل معاه تلقائياً
    // مفيش حاجة اسمها فيديو بدون كابشن

    // 👑 Option 5 Enforcement: Format reorderedCaptions strictly with Option 5 (Smart Rules Word-by-Word + Welded Entities)
    var weldedReordered = _weldCompoundEntities(reorderedCaptions);
    var smartReordered = _formatSmartRulesWordByWord(weldedReordered);
    reorderedCaptions = _applyFluidTimingToCaptions(smartReordered);
    reorderedCaptions = enforceNoOrphansPass(reorderedCaptions);
    for (var rci = 0; rci < reorderedCaptions.length; rci++) {
        reorderedCaptions[rci].id = rci + 1;
        reorderedCaptions[rci].smartRulesOption5 = true;
        reorderedCaptions[rci].isAtomicCompound = _isTrueAtomicCompoundEntity(reorderedCaptions[rci].text);
        if (_matchesHotKeyword(reorderedCaptions[rci].text)) {
            reorderedCaptions[rci].important = true;
            reorderedCaptions[rci].hotKeyword = true;
        }
    }

    // Build SRT String
    var reorderedSrt = '\uFEFF';
    for (var ri = 0; ri < reorderedCaptions.length; ri++) {
        var rc = reorderedCaptions[ri];
        reorderedSrt += (ri + 1) + '\n';
        function _fmt(s) {
            var h = Math.floor(s / 3600);
            var m = Math.floor((s % 3600) / 60);
            var sec = Math.floor(s % 60);
            var ms = Math.round((s % 1) * 1000);
            return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m) + ':' + (sec < 10 ? '0' + sec : sec) + ',' + (ms < 10 ? '00' + ms : (ms < 100 ? '0' + ms : ms));
        }
        reorderedSrt += _fmt(rc.start) + ' --> ' + _fmt(rc.end) + '\n' + rc.text + '\n\n';
    }

    // Extract Smart Contextual Highlights: Resolve timestamps strictly from real reorderedCaptions (never trust invented AI timestamps)
    var anyheroesproHighlights = [];
    if (parsed && parsed.highlights && Array.isArray(parsed.highlights) && parsed.highlights.length > 0) {
        anyheroesproHighlights = parsed.highlights.map(function(h, hIdx) {
            var resolvedTime = -1;
            var targetWord = String(h.word || h.full_phrase || '').trim().toLowerCase();
            if (targetWord && reorderedCaptions.length > 0) {
                for (var rhi = 0; rhi < reorderedCaptions.length; rhi++) {
                    var rcTxt = String(reorderedCaptions[rhi].text || '').toLowerCase();
                    if (rcTxt && (rcTxt.indexOf(targetWord) !== -1 || targetWord.indexOf(rcTxt) !== -1)) {
                        resolvedTime = reorderedCaptions[rhi].start;
                        break;
                    }
                }
            }
            if (resolvedTime < 0 && typeof h.segment_id === 'number' && sentences[h.segment_id]) {
                var targetSegStart = sentences[h.segment_id].start;
                for (var spIdx = 0; spIdx < sequencePlan.length; spIdx++) {
                    if (sequencePlan[spIdx].segment_index === h.segment_id && reorderedCaptions.length > 0) {
                        for (var rc2 = 0; rc2 < reorderedCaptions.length; rc2++) {
                            if (reorderedCaptions[rc2].sceneOrder === spIdx + 1) {
                                resolvedTime = reorderedCaptions[rc2].start;
                                break;
                            }
                        }
                        break;
                    }
                }
                if (resolvedTime < 0) resolvedTime = targetSegStart;
            }
            if (resolvedTime < 0 && reorderedCaptions.length > 0) {
                var fallbackCapIdx = Math.min(reorderedCaptions.length - 1, Math.floor((hIdx / Math.max(1, parsed.highlights.length)) * reorderedCaptions.length));
                resolvedTime = reorderedCaptions[fallbackCapIdx].start;
            }
            return {
                time: resolvedTime >= 0 ? resolvedTime : 0,
                word: h.word || '',
                full_phrase: h.full_phrase || h.word || '',
                action: h.action || ((hIdx % 2 === 0) ? 'zoom_in_85' : 'zoom_out_60'),
                type: (h.action === 'zoom_in_85' || h.type === 'zoom_in') ? 'zoom_in' : 'zoom_out',
                sfx: h.sfx || 'whoosh',
                category: h.category || 'نقطة قوة',
                reason: h.reason || ''
            };
        });
    } else {
        var medicalKeywords = [
            // General medical
            'حب الشباب', 'آثار حب الشباب', 'التصبغات', 'تصبغات', 'الخطوط الرفيعة', 'المسام الواسعة',
            'الهالات السوداء', 'تساقط الشعر', 'الندبات', 'الترهلات', 'البقع', 'جفاف البشرة',
            'خشونة الركبة', 'الفلات فوت', 'القدم السكري', 'دهون موضعية',
            // Treatments & technologies
            'dermapen', 'ديرمابن', 'collagen', 'كولاجين', 'botox', 'بوتوكس', 'filler', 'فيلر',
            'profhilo', 'بروفايلو', 'hydrafacial', 'هيدرافيشل', 'peeling', 'بيلينج',
            'laser', 'ليزر', 'بلازما', 'ميزوثيرابي', 'skin booster', 'سكين بوستر',
            'patient selection', 'skin type', 'air walker', 'cat-cam', 'prosthesis',
            // Organizations
            'orthomedics', 'أورثوميديكس', 'الأهلي ميديكال', 'al ahly medical',
            // Broader specialties
            'جراحة', 'تجميل', 'جلدية', 'علاج طبيعي', 'أشعة', 'مناظير', 'باطنة', 'عظام',
            'أسنان', 'عيون', 'قلب', 'مخ وأعصاب', 'أنف وأذن', 'نساء وتوليد', 'أطفال',
            'تخسيس', 'تغذية', 'روبوت', 'أحذية مخصصة'
        ];
        var minGap = 0;

        for (var rci = 0; rci < reorderedCaptions.length; rci++) {
            var rCap = reorderedCaptions[rci];
            var txt = (rCap.text || '').toLowerCase();
            for (var mi = 0; mi < medicalKeywords.length; mi++) {
                var kw = medicalKeywords[mi];
                if (txt.indexOf(kw) !== -1) {
                    var lastTime = anyheroesproHighlights.length > 0 ? anyheroesproHighlights[anyheroesproHighlights.length - 1].time : -100;
                    if (rCap.start - lastTime >= minGap) {
                        anyheroesproHighlights.push({
                            time: rCap.start,
                            word: kw.toUpperCase(),
                            full_phrase: rCap.text,
                            type: (anyheroesproHighlights.length % 2 === 0) ? 'zoom_out' : 'zoom_in'
                        });
                    }
                    break;
                }
            }
        }
    }

    // Build ultra-clean refined captions without any stutters, vocal fillers, or speech anomalies
    var cleanCaptions = [];
    for (var cci = 0; cci < captions.length; cci++) {
        var origCapItem = captions[cci];
        var origCapText = (origCapItem.text || origCapItem.word || '').trim();
        if (!origCapText) continue;
        if (isHesitationWord(origCapText) || origCapItem._isFiller || origCapItem._isStutter || (typeof isVocalFillerToken === 'function' && isVocalFillerToken(origCapText))) {
            continue;
        }
        var fixedCapText = _correctEgyptianSpeechAnomalies(origCapText);
        fixedCapText = _enforceEnglishLatinDictionary(fixedCapText);
        cleanCaptions.push(Object.assign({}, origCapItem, {
            text: fixedCapText
        }));
    }

    // 👑 Option 5 Enforcement: Format cleanCaptions strictly with Option 5 (Smart Rules Word-by-Word + Welded Entities)
    var weldedClean = _weldCompoundEntities(cleanCaptions);
    var smartClean = _formatSmartRulesWordByWord(weldedClean);
    cleanCaptions = _applyFluidTimingToCaptions(smartClean);
    cleanCaptions = enforceNoOrphansPass(cleanCaptions);
    for (var cci2 = 0; cci2 < cleanCaptions.length; cci2++) {
        cleanCaptions[cci2].id = cci2 + 1;
        if (_matchesHotKeyword(cleanCaptions[cci2].text)) {
            cleanCaptions[cci2].important = true;
            cleanCaptions[cci2].hotKeyword = true;
        }
    }

    // ⏱️ Duration report & story-integrity advisory
    var _finalDur = sequencePlan.reduce(function (acc, s) { return acc + Math.max(0, (s.source_end || 0) - (s.source_start || 0)); }, 0);
    var _spStats = _anyheroesproComputeSpeechStats(captions);
    var _droppedForDur = deletedSegments.filter(function (d) { return d && d.reason && d.reason.indexOf('المدة') !== -1; }).length;
    var _essentialIndicesList = Object.keys(essentialMap).map(function (k) { return parseInt(k, 10); }).filter(function (n) { return !isNaN(n); });
    var _essentialKeptTexts = [];
    var _verifiedEssentialKept = 0;
    for (var _ei = 0; _ei < _essentialIndicesList.length; _ei++) {
        var _esIdx = _essentialIndicesList[_ei];
        var _esSent = sentences[_esIdx];
        if (!_esSent) continue;
        var _wasKeptInPlan = sequencePlan.some(function (seg) {
            if (!seg || seg.action === 'delete') return false;
            var ov = Math.min(seg.source_end || 0, _esSent.end || 0) - Math.max(seg.source_start || 0, _esSent.start || 0);
            return ov > 0.15;
        });
        if (_wasKeptInPlan) {
            _verifiedEssentialKept++;
            if (_esSent.text) _essentialKeptTexts.push(_esSent.text);
        }
    }
    essentialKeptCount = Math.max(essentialKeptCount, _verifiedEssentialKept);

    var durationReport = {
        target_mode: targetDurMode,
        target_label: _targetRange ? _targetRange.label : 'كامل المحتوى المنقى',
        target_min: _targetRange ? _targetRange.min : null,
        target_max: _targetRange ? _targetRange.max : null,
        original_duration: _spStats.totalSec,
        cleaned_speech_duration: _spStats.speechSec,
        final_duration: _finalDur,
        retention_pct: _spStats.speechSec > 0 ? Math.min(100, Math.round(_finalDur / _spStats.speechSec * 100)) : null,
        essential_count: _essentialIndicesList.length,
        essential_kept: essentialKeptCount,
        dropped_for_duration: _droppedForDur,
        ai_note: (parsed && parsed.duration_fit_note) || ''
    };
    var durationAdvisory = null;
    if (_targetRange && _finalDur > _targetRange.max + 0.5) {
        var _over = Math.round((_finalDur - _targetRange.max) * 10) / 10;
        var _next = _anyheroesproDurationLadder().filter(function (r) { return r[1] >= _finalDur; })[0];
        var _ptsToShow = essentialOverBudget.length > 0 ? essentialOverBudget : _essentialKeptTexts;
        durationAdvisory = {
            level: 'story_overflow',
            overflow_sec: _over,
            title: '⚠️ القصة مهمة — أضفنا نقاطاً جوهرية في السيناريو والحوار حفاظاً على اكتمال المعنى',
            message: 'القصة مهمة ولا تحتمل البتر؛ لذلك أضفنا وأبقينا على ' +
                (essentialKeptCount || _ptsToShow.length || 1) + ' نقاط جوهرية في السيناريو والحوار لا تكتمل المعلومة بدونها. المدة النهائية أصبحت ' + _anyheroesproFmtDur(_finalDur) +
                ' بدلاً من الحد الأقصى المختار ' + _anyheroesproFmtDur(_targetRange.max) + ' (بزيادة +' + _over + ' ثانية)، وتمت معايرة إيقاع الفيديو والزوم والمؤثرات احترافياً على هذا التوقيت.' +
                (_next ? ' يمكنك اعتماد هذه النسخة المكتملة أو اختيار شريحة ' + _anyheroesproFormatRangeLabel(_next[0], _next[1]) + '.' : ''),
            essential_points: _ptsToShow.slice(0, 6),
            ai_note: durationReport.ai_note,
            suggested_range: _next ? ('range_' + _next[0] + '_' + _next[1]) : null
        };
    } else if (_targetRange && _finalDur < _targetRange.min - 1.5) {
        durationAdvisory = {
            level: 'content_shorter',
            title: 'ℹ️ المحتوى المفيد أقصر من المدة المختارة',
            message: 'المحتوى المفيد بعد التنقية ' + _anyheroesproFmtDur(_finalDur) + ' أقل من الحد الأدنى ' + _anyheroesproFmtDur(_targetRange.min) +
                '. لم نُطِل الفيديو بحشو أو تكرار حفاظاً على الجودة والإيقاع.',
            essential_points: [],
            ai_note: durationReport.ai_note
        };
    }

    var finalEstDur = sequencePlan.reduce(function(acc, s) { return acc + (s.source_end - s.source_start); }, 0);
    var finalPlan = {
        workflow_mode: workflowMode,
        is_autonomous: isAutonomous,
        clone_sequence: opts.cloneSequence !== false,
        core_message: (coreNormalized && coreNormalized.core_message) || (parsed && parsed.core_message) || (parsed && parsed.director_vision) || 'تم بناء السيناريو من الكابشن في كتل موضوعية متصلة لضمان الفهم التام والإقناع',
        hook_segment_ids: (coreNormalized && coreNormalized.hook_segment_ids) || [],
        story_beats: (coreNormalized && coreNormalized.story_beats) || (parsed && parsed.story_beats) || [],
        removed_segment_ids: (coreNormalized && coreNormalized.removed_segment_ids) || [],
        estimated_duration_sec: Math.round(finalEstDur * 10) / 10,
        speaker_analysis: opts._speakerAnalysis ? {
            guestCount: opts._speakerAnalysis.guestCount || 0,
            interviewerCount: opts._speakerAnalysis.interviewerCount || 0,
            uncertainCount: opts._speakerAnalysis.uncertainCount || 0,
            enrollMode: opts._speakerAnalysis.enrollMode || 'auto_most_spoken',
            pitchGapHz: opts._speakerAnalysis.pitchGapHz || 0,
            rmsGapDb: opts._speakerAnalysis.rmsGapDb || 0,
            twoSpeakersDetectedByPitch: Boolean(opts._speakerAnalysis.twoSpeakersDetectedByPitch),
            speakerProfiles: opts._speakerAnalysis.speakerProfiles || null,
            mode: opts._speakerAnalysis.mode || '',
            totalClips: opts._speakerAnalysis.totalClips || 0,
            distinctSpeakersCount: opts._speakerAnalysis.distinctSpeakersCount || 0,
            speakersRoster: opts._speakerAnalysis.speakersRoster || null,
            excessPraiseRemoved: opts._speakerAnalysis.excessPraiseRemoved || 0,
            crossSpeakerDuplicatesRemoved: opts._speakerAnalysis.crossSpeakerDuplicatesRemoved || 0
        } : null,
        event_summary: opts._eventSummary || null,
        ordered_indices: orderedIndices,
        deleted_indices: deletedIndices,
        sanity_gate: (coreNormalized && coreNormalized.sanity_gate) ? coreNormalized.sanity_gate : null,
        silence_verification_report: silenceVerificationReport,
        uncertain_segments: (coreNormalized && coreNormalized.uncertain_segments) || [],
        duration_report: durationReport,
        duration_advisory: durationAdvisory,
        story_title: parsed.story_title || 'ريلز احترافي متكامل',
        director_summary: parsed.director_vision || (coreNormalized && coreNormalized.core_message) || 'تم بناء السيناريو في كتل موضوعية متصلة لضمان الفهم التام والإقناع',
        thematic_blocks: parsed.thematic_blocks || [],
        total_original_duration: captions[captions.length - 1] ? captions[captions.length - 1].end : 0,
        estimated_final_duration: finalEstDur,
        hook_candidates: hookCandidates,
        selected_hook_id: selectedHookMode,
        active_hook: activeHook,
        hook: activeHook ? {
            source_start: activeHook.source_start,
            source_end: activeHook.source_end,
            text: activeHook.text,
            reason: activeHook.reason || 'هوك جذاب يطرح الفائدة الأساسية للمشاهد'
        } : null,
        sequence_plan: sequencePlan,
        deleted_segments: deletedSegments,
        refined_captions: cleanCaptions,
        reordered_captions: reorderedCaptions,
        reordered_srt_content: reorderedSrt,
        anyheroespro_highlights: anyheroesproHighlights,
        hot_keywords: (parsed && Array.isArray(parsed.hot_keywords)) ? parsed.hot_keywords : aiHotKeywordsNorm,
        fal_montage_package: opts._falMontagePackage ? {
            uploadedToFal: Boolean(opts._falMontagePackage.uploadedToFal),
            falAudioUrl: opts._falMontagePackage.falAudioUrl || null,
            falRulesBundleUrl: opts._falMontagePackage.falRulesBundleUrl || null,
            enhancedAudioSource: opts._falMontagePackage.enhancedAudioSource || null,
            userSettingsApplied: opts._falMontagePackage.userSettingsSnapshot || null
        } : null,
        anyheroespro_hook: activeHook ? { time: 0.0, word: activeHook.text, text: activeHook.text } : null,
        production_plan_10: (parsed && parsed.production_plan_10) ? parsed.production_plan_10 : null,
        _rawParsed: parsed,
        _rawCaptions: captions,
        _rawSentences: sentences,
        _options: opts
    };

    if (workflowMode === 'director_cut_v8') {
        var _dcV8Mod = (typeof window !== 'undefined' && window.AnyheroesproDirectorCutV8) ? window.AnyheroesproDirectorCutV8 : null;
        if (!_dcV8Mod && typeof require === 'function') {
            try {
                var _dcReq1 = require('./director-cut-v8.js');
                _dcV8Mod = (_dcReq1 && _dcReq1.finalizeDirectorCutPlan) ? _dcReq1 : ((typeof window !== 'undefined' && window.AnyheroesproDirectorCutV8) || (typeof globalThis !== 'undefined' && globalThis.AnyheroesproDirectorCutV8) || null);
            } catch (_) {}
        }
        if (_dcV8Mod && typeof _dcV8Mod.finalizeDirectorCutPlan === 'function') {
            finalPlan = _dcV8Mod.finalizeDirectorCutPlan(finalPlan, captions, activePcmData, {
                fps: opts.fps || 30,
                respectExistingOrder: true
            });
        }
    }

    // 🧠 Montage Memory log: every SUPER anyheroespro / anyheroespro Chat montage is recorded for future learning.
    try {
        if (typeof window !== 'undefined' && window.AnyheroesproMontageMemory) {
            var _clipOrderLog = [];
            (finalPlan.sequence_plan || []).forEach(function (sp) {
                var nm = sp && (sp.clip_name || sp.clipName || sp.source_clip || '');
                var key = nm || (sp && typeof sp.clipIndex === 'number' ? ('clip_' + sp.clipIndex) : '');
                if (key && _clipOrderLog[_clipOrderLog.length - 1] !== key) _clipOrderLog.push(key);
            });
            window.AnyheroesproMontageMemory.recordMontage({
                app: opts.invokedFromAnyheroesproChat ? 'anyheroespro_chat' : 'super_anyheroespro',
                family: opts._montageMemoryFamily || 'unknown',
                workflowMode: workflowMode,
                model: (typeof _getActiveAnyheroesproModelDisplayLabel === 'function') ? _getActiveAnyheroesproModelDisplayLabel() : '',
                keptSegments: (finalPlan.sequence_plan || []).length,
                removedSegments: (finalPlan.deleted_segments || []).length,
                restoredForCompleteness: (sentences || []).filter(function (s) { return s && s._restoredForDialogueCompleteness; }).length,
                clipOrder: _clipOrderLog.slice(0, 60),
                durationSec: finalPlan.estimated_final_duration || finalPlan.estimated_duration_sec || 0,
                snapshot: {
                    story_title: finalPlan.story_title || '',
                    core_message: finalPlan.core_message || '',
                    hook: finalPlan.active_hook || null,
                    hot_keywords: finalPlan.hot_keywords || [],
                    sequence_plan: (finalPlan.sequence_plan || []).map(function (sp) {
                        return { s: sp.source_start, e: sp.source_end, clip: sp.clip_name || sp.clipName || sp.clipIndex, vp: sp.voiceprintId || sp.speaker || '', text: String(sp.text || '').slice(0, 200) };
                    }),
                    deleted: (finalPlan.deleted_segments || []).map(function (d) { return { id: d.id, reason: d.reason, text: String(d.text || '').slice(0, 120) }; })
                }
            });
        }
    } catch (_memLogErr) {}

    return finalPlan;
}

// ═══════════════════════════════════════════════════════════════════════════
// 👑 PENULTIMATE POST-MONTAGE SEMANTIC KEYWORD & UNIFIED CHOREOGRAPHY ENGINE
// Ensures 100% Lockstep Millisecond Harmony (0.000s drift) across:
//   1. Post-Montage Transcript + Golden Rules (Normal 2-3 word moving-shape
//      sentences + Atomic Compounds/Entities "تعرض معاً" + Contextual Topic
//      Keywords: Goal / Habit / Treatment / Medication / Core Anchor).
//   2. Add Captions: Orange (#FD7D00) isolated block + bounce/wiggle + 3D glow.
//   3. anyheroespro Master 1 & 2: Visual Shine/Flash + Alternating Zoom In/Out + SFX
//      firing at the EXACT SAME MILLISECOND (t = keyword.start).
// ═══════════════════════════════════════════════════════════════════════════

var _POST_MONTAGE_STOPWORDS = /^(?:احنا|انا|وانا|واحنا|هو|وهو|هي|وهي|انت|وانت|انتي|وانتي|هم|انتم|اللي|الذي|التي|في|من|علي|على|عن|مع|الي|إلى|ب|ل|ك|و|ف|او|أو|ام|ما|يا|لا|ولا|مش|لم|لن|ده|دي|دول|دا|كده|كذا|عشان|علشان|لان|لأن|لو|اذا|إذا|لما|بعد|قبل|حتي|حتى|فوق|تحت|بين|عند|زي|مثل|غير|بدون|كل|اي|أي|بعض|نفس|كان|كانت|كانوا|يكون|بيكون|تكون|بتكون|هيكون|بقيت|بقي|اصبح|صار|يعني|طبعا|اصلا|فعلا|بجد|برضه|برضو|كمان|بس|فقط|جدا|اوي|قوي|خالص|تمام|طيب|حاضر|معلش|حاجه|حاجات|شئ|شيء|اشياء|موضوع|مواضيع|شكل|وقت|مره|مرات|يوم|النهارده|امبارح|بكره|دلوقتي|حاليا|هنا|هناك|جوه|بره|لازم|ممكن|ينفع|عايز|عايزه|عايزين|محتاج|محتاجه|عارف|عارفه|شايف|تقدر|يقدر|نقدر|تعمل|يعمل|نعمل|بتعمل|بيعمل|تقول|يقول|نقول|قال|قالت|رايح|جاي|كلام|جماعه|فندم|حضراتكم|حضرتك)$/i;

function _normalizeTopicTextAr(str) {
    return String(str || '')
        .replace(/<[^>]+>/g, '')
        .replace(/[\u2066\u2067\u2068\u2069\u200E\u200F\u202A-\u202E]/g, '')
        .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/[^\u0600-\u06FFA-Za-z0-9%\s\-\/\.]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

function _extractArabicTopicStem(text) {
    var norm = _normalizeTopicTextAr(text);
    if (!norm) return '';
    return norm.split(/\s+/).map(function (tok) {
        if (!tok || /[a-z0-9]/i.test(tok)) return tok;
        var s = tok.replace(/^(?:وال|فال|بال|كال|لال|لل|ال)/, '');
        if (s.length >= 5) {
            s = s.replace(/^(?:و|ف|ب|ل|ك)(?=[\u0600-\u06FF]{3,})/, '');
        }
        if (s.length >= 5) {
            s = s.replace(/(?:كم|هم|نا|ها|ات|ين|ون)$/, '');
        } else if (s.length >= 4) {
            s = s.replace(/(?:ك|ه|ي)$/, '');
        }
        return s || tok;
    }).filter(Boolean).join(' ');
}

// Conversational fillers / pronoun-suffixed function words / vague verbs that must never become an orange keyword
// or a anyheroespro Master hit (live run 2026-12-14 picked "بصراحة", "عليكم", "كله", "إن إحنا", "له", "لينا", "حد", "عملت").
var _POST_MONTAGE_WEAK_WORDS = /^(?:بصراحه|صراحه|الصراحه|عليكم|عليك|عليه|عليها|علينا|عليهم|كله|كلها|كلنا|كلهم|كلكم|له|لها|لهم|لينا|ليكم|ليه|ليها|بيكم|بينا|بيه|بيها|معاكم|معانا|معاه|معاها|حد|احد|اي حد|عملت|عملنا|عملتوا|عملوا|عمل|بنعمل|قاعد|قاعده|قاعدين|موجود|موجوده|موجودين|نعرض|يعرض|بنعرض|باللي|للي|اللي|واللي|فاللي|ده|دي|دول|الواحد|واحد|فتره|ساعه|من فتره|من ساعه|اتعرف|اعرف|نعرف|بقيت|بقينا|خلينا|يلا|يعني|طيب|ماشي|اهو|اهي|اهم|برضه|برضو|كمان|اصلا|فعلا|حقيقي|الحقيقه|عموما|بصفه عامه|طبعا|اكيد|بالظبط|تمام|شويه|حاجه|الحاجه|الحاجات)$/;

function _isTopicStopwordPhrase(text) {
    var norm = _normalizeTopicTextAr(text);
    if (!norm) return true;
    if (/[a-z]{2,}/i.test(norm) || /\d/.test(norm)) return false; // Latin terms (ATM, InBody) and numbers are content
    if (_POST_MONTAGE_WEAK_WORDS.test(norm)) return true;
    var parts = norm.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return true;
    var allStop = true;
    for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var stripped = p.replace(/^(?:وال|فال|بال|لل|ال|و|ف|ب|ل)/, '');
        var isWeak = _POST_MONTAGE_STOPWORDS.test(p) || _POST_MONTAGE_WEAK_WORDS.test(p) ||
            ((_POST_MONTAGE_STOPWORDS.test(stripped) || _POST_MONTAGE_WEAK_WORDS.test(stripped)) && p.length <= 5) ||
            /^(?:ان|إن|أن|لان|بان)$/.test(p);
        if (!isWeak) {
            allStop = false;
            break;
        }
    }
    return allStop;
}

function _pickExpressiveSfxForCategory(category, hitIndex, startSec) {
    if (hitIndex === 0 && typeof startSec === 'number' && startSec < 0.35) return 'hook';
    var cat = String(category || '').toLowerCase();
    if (cat === 'problem' || cat === 'warning' || cat === 'number') return 'impact';
    if (cat === 'goal' || cat === 'habit' || cat === 'action') return 'whoosh';
    if (cat === 'medication' || cat === 'treatment') return (hitIndex % 2 === 0) ? 'keyword' : 'whoosh';
    if (cat === 'entity') return 'click';
    return (hitIndex % 3 === 0) ? 'whoosh' : ((hitIndex % 3 === 1) ? 'keyword' : 'impact');
}

function _scoreContextualTopicKeyword(text, contextMeta) {
    contextMeta = contextMeta || {};
    var raw = String(text || '').replace(/<[^>]+>/g, '').trim();
    if (!raw) return { score: 0, category: 'none', reason: '' };
    if (_isGreetingOrReligiousCompound(raw)) {
        return { score: 0, category: 'greeting_compound', reason: 'تحية/تعبير ديني يعرض ككتلة خضراء موحدة' };
    }
    if (isOrphanToken(raw) || _isTopicStopwordPhrase(raw)) {
        return { score: 0, category: 'stopword', reason: '' };
    }

    var norm = _normalizeTopicTextAr(raw);
    var stem = _extractArabicTopicStem(raw);
    var words = norm.split(/\s+/).filter(Boolean);
    if (words.length > 5) {
        return { score: 0, category: 'long_sentence', reason: '' };
    }

    // Strip leading preposition for semantic head matching (e.g. "لـ هدفك الأساسي" -> "هدفك الاساسي")
    var coreNorm = norm.replace(/^(?:في|من|عن|مع|علي|الي|لـ|ل|بـ|ب|كـ|ك)\s+/, '').trim();
    var coreStem = _extractArabicTopicStem(coreNorm);

    // 1. Medications, Supplements, Dosages & Active Compounds (دواء / جرعة / فيتامين / هرمون)
    if (/(?:^|\s)(?:دواء|دوا|ادويه|عقار|جرعه|جرعات|فيتامين|فيتامينات|مكمل|مكملات|مغنيسيوم|ماغنيسيوم|حديد|زنك|كالسيوم|بوتاسيوم|اوميجا|كولاجين|ميلاتونين|كورتيزول|انسولين|دوبامين|سيروتونين|هرمون|هرمونات|مضاد|مسكن|مرهم|كبسوله|كبسولات|اقراص|حقن|حقنه|محلول|بلازما|ميزوثيرابي|بوتوكس|فيلر|بروفايلو)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:دواء|دوا|ادوي|جرعه|فيتامين|مكمل|مغنيسيوم|ماغنيسيوم|كورتيزول|انسولين|هرمون|كولاجين)(?:\s|$)/i.test(coreStem)) {
        return { score: 96, category: 'medication', reason: 'دواء / مكمل / مادة فعالة محورية في الحوار' };
    }

    // 2. Treatments, Remedies, Diagnostics & Procedures (علاج / شفاء / وقاية / تشخيص / حل)
    if (/(?:^|\s)(?:علاج|علاجات|شفاء|تعافي|وقايه|تشخيص|تاهيل|فحص|تحليل|تحاليل|وصفه|بروتوكول|عمليه|جراحه|جلسه|جلسات|ليزر|ديرمابن|هيدرافيشل|تقشير|تفتيح|زراعه|تقويم|اطراف\s+صناعيه)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:علاج|شفاء|تعاف|وقاي|تشخيص|تاهيل|بروتوكول|جراح)(?:\s|$)/i.test(coreStem)) {
        return { score: 95, category: 'treatment', reason: 'علاج / إجراء / حل علاجي محوري' };
    }

    // 3. Habits, Behaviors, Sleep, Lifestyle & Daily Routines (عادة / روتين / سلوك / سهر / نوم / انضباط)
    if (/(?:^|\s)(?:عاده|عادات|عادتك|روتين|سلوك|سلوكيات|التزام|انضباط|استمراريه|سهر|السهر|نوم|النوم|تنظيم\s+النوم|استيقاظ|رياضه|تمرين|صيام|تغذيه|كافيين|تدخين|ادمان|تسويف|كسل)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:عاده|عادات|روتين|سلوك|انضباط|استمرار|سهر|صيام|ادمان|تسويف)(?:\s|$)/i.test(coreStem)) {
        return { score: 94, category: 'habit', reason: 'عادة / روتين / سلوك محوري يدور حوله الموضوع' };
    }

    // 4. Goals, Results, Transformation & Achievement (هدف / نتيجة / تحول / إنجاز / تركيز)
    if (/(?:^|\s)(?:هدف|اهداف|هدفك|غايه|نتيجه|نتائج|تحول|انجاز|نجاح|حلم|طموح|تحقيق|تركيز|انتاجيه|كفاءه|تطور|تغيير|اولويه)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:هدف|اهداف|نتيج|نتائج|انجاز|نجاح|تركيز|انتاجي|اولوي)(?:\s|$)/i.test(coreStem)) {
        return { score: 93, category: 'goal', reason: 'هدف / نتيجة / تحول أساسي في الحوار' };
    }

    // 5. Companies, Hospitals, Clinics, Doctors & Genuine English Technical/Brand Terms
    if (/[A-Za-z]{3,}/.test(raw)) {
        var strippedEn = raw.replace(/[^A-Za-z]/g, '');
        if (!/^(?:the|and|for|with|from|that|this|are|was|were|have|has)$/i.test(strippedEn)) {
            return { score: 92, category: 'entity', reason: 'مصطلح تخصصي / براند إنجليزي محوري' };
        }
    }
    if (/(?:^|\s)(?:شركه|مستشفي|عياده|عيادات|مركز|مجموعه|مؤسسه|دكتور|دكتوره|استاذ|استاذه|مهندس|مهندسه|استشاري|بروفيسور)\s+[\u0600-\u06FFA-Za-z]{2,}/i.test(coreNorm) ||
        /(?:المقطم|اورثوميدكس|اوتوبوك|اوسور|ايفان\s+كلينك|شركه\s+الاهلي)/i.test(coreNorm)) {
        return { score: 91, category: 'entity', reason: 'كيان رسمي / شركة / طبيب متخصص' };
    }

    // 6. Core Problems, Symptoms, Mistakes & Warnings (مشكلة / غلطة / كارثة / عرض / أرق / مقاومة)
    if (/(?:^|\s)(?:مشكله|مشاكل|خطا|اخطاء|غلطه|كارثه|خطر|خطوره|تحذير|عرض|اعراض|الم|الام|صداع|التهاب|ارق|الارق|توتر|قلق|اكتئاب|ارهاق|خمول|مقاومه|نقص|تساقط|خشونه|تصبغات|ندبات|هالات|ترهلات|قدم\s+سكري|رباط\s+صليبي|فلات\s+فوت)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:مشكل|غلطه|كارث|تحذير|التهاب|ارق|توتر|ارهاق|مقاوم)(?:\s|$)/i.test(coreStem)) {
        return { score: 89, category: 'problem', reason: 'مشكلة / عرض / تحذير جوهري في صلب الموضوع' };
    }

    // 7. Numbers with Units, Percentages, Ranges & Durations
    if (/[0-9٠-٩]/.test(raw) && (
        /(?:\d+|[0-9٠-٩]+)\s*(?:%|في\s*الميه|بالميه|سنه|سنوات|سنين|ساعه|ساعات|يوم|ايام|اسبوع|اسبوعين|شهر|شهور|درجه|جنيه|دولار|كيلو|جرام|ملي|سم|متر|جلسه|جلسات|دقيقه|دقائق|خطوه|خطوات)/i.test(norm) ||
        /(?:من\s+)?(?:\d+|[0-9٠-٩]+)\s*(?:الي|لـ|ل|حتي|او)\s*(?:\d+|[0-9٠-٩]+)/i.test(norm)
    )) {
        return { score: 88, category: 'number', reason: 'رقم / نسبة / مدة زمنية مؤثرة' };
    }

    // 8. Core Concepts, Secrets, Rules & Biological/Topic Pillars (سر / قاعدة / خطوة / نظام / مناعة / طاقة / حرق / ذاكرة)
    // Note: Exclude everyday adverbial connectors like "بطريقة" / "طريقة" so normal transitions stay Emerald Green.
    if (!/^بطريقه$/i.test(coreNorm) && (
        /(?:^|\s)(?:سر|اسرار|قاعده|قواعد|مبدا|اساس|اساسيات|خطوه|خطوات|نظام|خطه|حل|حلول|مفتاح|مناعه|طاقه|حرق\s+الدهون|حرق|ذاكره|ذكاء\s+اصطناعي)(?:\s|$)/i.test(coreNorm) ||
        /(?:^|\s)(?:اسرار|قاعد|قواعد|اساسي|مناع|ذاكر)(?:\s|$)/i.test(coreStem)
    )) {
        return { score: 86, category: 'concept', reason: 'قاعدة / مفهوم محوري في الحوار' };
    }

    // 9. Dynamic Dialogue Context & Storyline Brief Saliency (hot_keywords, core_message, story_title)
    if (contextMeta.hotStemsMap && (contextMeta.hotStemsMap[coreStem] || contextMeta.hotStemsMap[stem])) {
        return { score: 90, category: 'concept', reason: 'كلمة مفتاحية رئيسية في بريف وموضوع الفيديو' };
    }
    if (contextMeta.briefStemsMap && coreStem.length >= 3 && (contextMeta.briefStemsMap[coreStem] || (words.length === 1 && contextMeta.briefStemsMap[stem]))) {
        return { score: 84, category: 'concept', reason: 'محور أساسي مرتبط برسالة الفيديو (Core Message)' };
    }
    // Repeated dialogue stems get sub-70 saliency score (64): used ONLY if a 5-7s Master window has zero primary keywords,
    // so ordinary repeated adjectives/verbs ("مستمر", "واضح", "طبيعي") NEVER randomly turn Orange on their own!
    if (contextMeta.salientStemsMap && words.length <= 2 && coreStem.length >= 4 && contextMeta.salientStemsMap[coreStem] >= 2) {
        return { score: 64, category: 'concept', reason: 'مفهوم متكرر في سياق الحوار' };
    }

    return { score: 0, category: 'normal', reason: '' };
}

var _SEMANTIC_TOPIC_HEAD_REGEX = /^(?:و|ف|ب|ل|ك)?(?:ال)?(?:هدف|اهداف|هدفك|عاده|عادات|عادتك|روتين|سلوك|علاج|علاجات|دواء|دوا|ادويه|جرعه|فيتامين|مكمل|هرمون|مشكله|مشاكل|غلطه|خطا|سر|قاعده|خطوه|نظام|خطه|تنظيم|حرق|مقاومه|نقص|الم|الام|مرض|شركه|مستشفي|عياده|عيادات|مركز|دكتور|دكتوره|استاذ|مهندس)$/i;

function _isValidSemanticModifierCue(text) {
    if (!text) return false;
    var raw = String(text).replace(/<[^>]+>/g, '').trim();
    if (!raw || _isGreetingOrReligiousCompound(raw)) return false;
    if (/\s/.test(raw) && raw.split(/\s+/).length > 2) return false;
    // Allow single vitamin letter like "د" / "سي" / "ب12" / "D3" / "C"
    if (/^(?:د|سي|ب\s*\d*|[A-Za-z]\d*)$/i.test(raw)) return true;
    if (isOrphanToken(raw) || _isTopicStopwordPhrase(raw)) return false;
    var norm = _normalizeTopicTextAr(raw);
    if (/^(?:وانا|انا|وهو|هو|وهي|هي|واحنا|احنا|وانت|انت|اللي|عشان|علشان|لان|لما|لو|في|من|علي|عن|مع|الي|كان|كانت|بيكون|تكون|جدا|اوي|كمان|بس|طبعا|يعني)$/i.test(norm)) {
        return false;
    }
    return norm.length >= 2;
}

function _mergePostMontageCueRange(slice) {
    var first = slice[0];
    var last = slice[slice.length - 1];
    var mergedWords = [];
    for (var i = 0; i < slice.length; i++) {
        var c = slice[i];
        var txt = String(c.text || c.word || '').replace(/<[^>]+>/g, '').trim();
        if (Array.isArray(c.words) && c.words.length > 0) {
            for (var wi = 0; wi < c.words.length; wi++) {
                mergedWords.push(Object.assign({}, c.words[wi]));
            }
        } else if (txt) {
            mergedWords.push({
                text: txt,
                word: txt,
                start: c.start,
                end: c.end,
                acousticStart: typeof c.acousticStart === 'number' ? c.acousticStart : c.start,
                acousticEnd: typeof c.acousticEnd === 'number' ? c.acousticEnd : c.end,
                important: Boolean(c.important)
            });
        }
    }
    var joinedText = slice.map(function (c) {
        return String(c.text || c.word || '').replace(/<[^>]+>/g, '').trim();
    }).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

    return Object.assign({}, first, {
        text: joinedText,
        start: first.start,
        end: last.end,
        acousticStart: typeof first.acousticStart === 'number' ? first.acousticStart : first.start,
        acousticEnd: typeof last.acousticEnd === 'number' ? last.acousticEnd : last.end,
        sourceEnd: Number.isFinite(Number(last.sourceEnd)) ? Number(last.sourceEnd) : first.sourceEnd,
        words: mergedWords,
        isAtomicCompound: true,
        smartRulesOption5: true
    });
}

function _weldSemanticTopicCompounds(inputCues, aiCompoundRanges) {
    if (!Array.isArray(inputCues) || inputCues.length === 0) return [];
    var clones = inputCues.map(function (c) {
        var cp = Object.assign({}, c);
        cp.text = String(cp.text || cp.word || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        return cp;
    }).filter(function (c) { return c.text.length > 0; });

    // 1. Standard Golden-Rule Entity Welder + Zero Orphan Particles Pass
    var baseWelded = _weldCompoundEntities(clones);
    baseWelded = enforceNoOrphansPass(baseWelded);

    // 2. Apply validated AI compound ranges [from_idx, to_idx] if aligned with baseWelded indices
    var aiRangeByStart = {};
    if (Array.isArray(aiCompoundRanges) && aiCompoundRanges.length > 0 && baseWelded.length === clones.length) {
        for (var r = 0; r < aiCompoundRanges.length; r++) {
            var rg = aiCompoundRanges[r];
            if (!rg) continue;
            var fIdx = Number(rg.from_idx !== undefined ? rg.from_idx : rg.start_index);
            var tIdx = Number(rg.to_idx !== undefined ? rg.to_idx : rg.end_index);
            if (Number.isInteger(fIdx) && Number.isInteger(tIdx) && fIdx >= 0 && tIdx > fIdx && (tIdx - fIdx) <= 4 && tIdx < baseWelded.length) {
                aiRangeByStart[fIdx] = { toIdx: tIdx, role: rg.role || 'featured_keyword' };
            }
        }
    }

    // 3. Semantic 2-Word Topic Concept Welder (e.g., "عادة" + "السهر", "دواء" + "المغنيسيوم", "علاج" + "الأرق", "هدف" + "واضح", "فيتامين" + "د")
    var out = [];
    var idx = 0;
    while (idx < baseWelded.length) {
        var cur = baseWelded[idx];
        var aiRg = aiRangeByStart[idx];
        if (aiRg && aiRg.toIdx < baseWelded.length) {
            var candSlice = baseWelded.slice(idx, aiRg.toIdx + 1);
            var validGap = true;
            for (var g = 0; g < candSlice.length - 1; g++) {
                var gapSec = (Number(candSlice[g + 1].start) || 0) - (Number(candSlice[g].acousticEnd || candSlice[g].end) || 0);
                var clipMismatch = candSlice[g].clipId && candSlice[g + 1].clipId && candSlice[g].clipId !== candSlice[g + 1].clipId;
                if (gapSec > 0.38 || clipMismatch) { validGap = false; break; }
            }
            var candJoined = candSlice.map(function (x) { return x.text; }).join(' ');
            var hasTrailingPronoun = /\s+(?:وأنا|وانا|أنا|وهو|هو|وهي|هي|واحنا|إحنا|احنا|وانت|انت|لما|علشان|عشان|و|ف)$/i.test(candJoined);
            if (validGap && !hasTrailingPronoun && candJoined.split(/\s+/).length <= 5) {
                var mergedAi = _mergePostMontageCueRange(candSlice);
                if (aiRg.role === 'featured_keyword' && !_isGreetingOrReligiousCompound(mergedAi.text)) {
                    mergedAi._aiFeaturedHint = true;
                }
                out.push(mergedAi);
                idx = aiRg.toIdx + 1;
                continue;
            }
        }

        // Deterministic 2-word Topic Head + Modifier weld
        if (idx + 1 < baseWelded.length) {
            var nxt = baseWelded[idx + 1];
            var curWordsCount = cur.text.split(/\s+/).filter(Boolean).length;
            var nxtWordsCount = nxt.text.split(/\s+/).filter(Boolean).length;
            var gap2 = (Number(nxt.start) || 0) - (Number(cur.acousticEnd || cur.end) || 0);
            var sameClip = (!cur.clipId || !nxt.clipId || cur.clipId === nxt.clipId);
            var curCoreNorm = _normalizeTopicTextAr(cur.text).replace(/^(?:في|من|عن|مع|علي|الي|لـ|ل|بـ|ب|كـ|ك)\s+/, '').trim();

            if (sameClip && gap2 <= 0.34 && curWordsCount <= 2 && nxtWordsCount === 1 &&
                _SEMANTIC_TOPIC_HEAD_REGEX.test(curCoreNorm) && _isValidSemanticModifierCue(nxt.text)) {
                var mergedPair = _mergePostMontageCueRange([cur, nxt]);
                out.push(mergedPair);
                idx += 2;
                continue;
            }
        }

        cur.isAtomicCompound = Boolean(cur.isAtomicCompound || _isTrueAtomicCompoundEntity(cur.text) || _isGreetingOrReligiousCompound(cur.text));
        out.push(cur);
        idx++;
    }

    for (var fi = 0; fi < out.length; fi++) {
        out[fi].id = fi + 1;
        out[fi].smartRulesOption5 = true;
    }
    return out;
}

function _buildDialogueContextMeta(cues, options) {
    options = options || {};
    var hotStemsMap = {};
    var briefStemsMap = {};
    var salientStemsMap = {};

    var hotList = Array.isArray(options.hotKeywords) ? options.hotKeywords : [];
    for (var i = 0; i < hotList.length; i++) {
        var hRaw = String((hotList[i] && (hotList[i].word || hotList[i].keyword || hotList[i])) || '').trim();
        if (!hRaw || _isTopicStopwordPhrase(hRaw)) continue;
        var hStem = _extractArabicTopicStem(hRaw);
        if (hStem && hStem.length >= 2) hotStemsMap[hStem] = true;
    }

    var briefText = [options.storyTitle || '', options.coreMessage || '', options.captionBrief || ''].join(' ');
    var briefTokens = _normalizeTopicTextAr(briefText).split(/\s+/).filter(Boolean);
    for (var bi = 0; bi < briefTokens.length; bi++) {
        var bt = briefTokens[bi];
        if (_POST_MONTAGE_STOPWORDS.test(bt)) continue;
        var bStem = _extractArabicTopicStem(bt);
        if (bStem && bStem.length >= 3 && !_POST_MONTAGE_STOPWORDS.test(bStem)) {
            briefStemsMap[bStem] = true;
        }
    }

    for (var ci = 0; ci < cues.length; ci++) {
        var cTxt = String((cues[ci] && cues[ci].text) || '');
        if (!cTxt || _isGreetingOrReligiousCompound(cTxt) || _isTopicStopwordPhrase(cTxt)) continue;
        var cParts = _normalizeTopicTextAr(cTxt).split(/\s+/).filter(Boolean);
        for (var pi = 0; pi < cParts.length; pi++) {
            var pt = cParts[pi];
            if (_POST_MONTAGE_STOPWORDS.test(pt)) continue;
            var pStem = _extractArabicTopicStem(pt);
            if (pStem && pStem.length >= 4 && !_POST_MONTAGE_STOPWORDS.test(pStem)) {
                salientStemsMap[pStem] = (salientStemsMap[pStem] || 0) + 1;
            }
        }
    }

    return {
        hotStemsMap: hotStemsMap,
        briefStemsMap: briefStemsMap,
        salientStemsMap: salientStemsMap
    };
}

function _selectLockstepChoreographyHits(cues, aiFeaturedMap, options) {
    options = options || {};
    aiFeaturedMap = aiFeaturedMap || {};
    // 👑 TWO-TIER PROFESSIONAL HARMONY ARCHITECTURE:
    //   • Tier 1 (Add Captions Featured Orange Keywords — `important: true`):
    //     Every genuine semantic/contextual topic keyword in the dialogue (Goal, Habit, Treatment,
    //     Medication, Core Problem, Entity/Doctor/Company, Number+Unit) turns Orange (#FD7D00) with
    //     bounce/wiggle motion & 3D glow whenever spoken — even if 1.5s-3s after another keyword!
    //   • Tier 2 (anyheroespro Master 1 / 2 Audiovisual Beats — `choreographyMasterHit: true` / `choreographyHits`):
    //     Spaced comfortably every 5.0s to 7.0s (target ~6.0s) with ZERO upper cap ("ملهاش حد أقصى"),
    //     and STRICTLY LOCKED (0.000s) onto the strongest Tier-1 Orange Keyword in each 5-7s window
    //     so Frame Shine/Flash + Alternating Zoom In/Out + Audio SFX hit in total unison without visual fatigue!
    var minGapSec = (typeof options.minKeywordGapSec === 'number' && options.minKeywordGapSec > 0) ? options.minKeywordGapSec : 5.0;
    var maxGapSec = (typeof options.maxKeywordGapSec === 'number' && options.maxKeywordGapSec >= minGapSec) ? options.maxKeywordGapSec : Math.max(minGapSec + 2.0, 7.0);
    var targetGapSec = (typeof options.targetKeywordGapSec === 'number' && options.targetKeywordGapSec >= minGapSec)
        ? options.targetKeywordGapSec
        : ((minGapSec + maxGapSec) * 0.5);
    var minCaptionKeywordGapSec = (typeof options.minCaptionKeywordGapSec === 'number' && options.minCaptionKeywordGapSec >= 0)
        ? options.minCaptionKeywordGapSec
        : 0.85;

    var contextMeta = _buildDialogueContextMeta(cues, options);
    var scoredByIndex = {};
    var tier1Candidates = [];

    for (var i = 0; i < cues.length; i++) {
        var cue = cues[i];
        var txt = String(cue.text || '').trim();
        if (!txt || _isGreetingOrReligiousCompound(txt) || isOrphanToken(txt) || _isTopicStopwordPhrase(txt)) {
            continue;
        }
        var sem = _scoreContextualTopicKeyword(txt, contextMeta);
        var aiEntry = aiFeaturedMap[i] || (cue._aiFeaturedHint ? { category: sem.category !== 'normal' ? sem.category : 'concept', reason: 'كلمة محورية مختارة بالذكاء الاصطناعي' } : null);
        var finalScore = sem.score;
        var finalCat = sem.category;
        var finalReason = sem.reason;

        if (aiEntry) {
            finalScore = Math.max(finalScore, 90) + 6;
            if (!finalCat || finalCat === 'normal' || finalCat === 'none') {
                finalCat = aiEntry.category || 'concept';
            }
            finalReason = aiEntry.reason || finalReason || 'محور أساسي في سياق الحوار';
        } else if (cue.hotKeyword && finalScore === 0) {
            finalScore = 85;
            finalCat = 'concept';
            finalReason = 'كلمة مفتاحية من خطة المونتاج';
        }

        var dedupStem = _extractArabicTopicStem(txt.replace(/^(?:في|من|عن|مع|على|علي|إلى|الي|لـ|بـ|كـ)\s+/i, '')) || _normalizeTopicTextAr(txt);
        var saliencyFallbackScore = 0;
        if (finalScore < 70 && dedupStem && dedupStem.length >= 3) {
            saliencyFallbackScore = 40 + Math.min(20, (contextMeta.salientStemsMap[dedupStem] || 1) * 6) + Math.min(8, dedupStem.length);
        }

        var entryObj = {
            cueIndex: i,
            start: Number(cue.start) || 0,
            end: Number(cue.end) || 0,
            text: txt,
            stem: dedupStem,
            score: finalScore >= 70 ? finalScore : saliencyFallbackScore,
            isPrimaryKeyword: finalScore >= 70,
            category: (finalCat && finalCat !== 'normal' && finalCat !== 'none') ? finalCat : 'concept',
            reason: finalReason || 'محور دلالي في سياق الحوار',
            aiSfx: aiEntry && aiEntry.sfx ? aiEntry.sfx : null
        };
        scoredByIndex[i] = entryObj;
        if (entryObj.isPrimaryKeyword) {
            tier1Candidates.push(entryObj);
        }
    }

    // ── TIER 1 SELECTION: All Featured Semantic Keywords for Add Captions (Orange #FD7D00 + Caption Motion & Glow) ──
    // Allows close semantic keywords (e.g. 1.5s-3.0s apart!) to turn Orange in Add Captions while preventing
    // back-to-back <0.85s adjacent orange collision or repeating the exact same stem inside an 8s sentence.
    tier1Candidates.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        return a.start - b.start;
    });
    var tier1SelectedMap = {};
    var tier1AcceptedList = [];
    var tier1StemLastTime = {};
    for (var t1 = 0; t1 < tier1Candidates.length; t1++) {
        var c1 = tier1Candidates[t1];
        if (c1.stem && tier1StemLastTime[c1.stem] !== undefined && Math.abs(c1.start - tier1StemLastTime[c1.stem]) < 10.0) {
            continue;
        }
        var collidesImmediate = false;
        for (var a1 = 0; a1 < tier1AcceptedList.length; a1++) {
            if (Math.abs(c1.start - tier1AcceptedList[a1].start) < minCaptionKeywordGapSec) {
                collidesImmediate = true;
                break;
            }
        }
        if (!collidesImmediate) {
            tier1SelectedMap[c1.cueIndex] = c1;
            tier1AcceptedList.push(c1);
            if (c1.stem) tier1StemLastTime[c1.stem] = c1.start;
        }
    }

    // ── TIER 2 SELECTION: anyheroespro Master 1 / 2 Beats (5.0s - 7.0s Spacing, Unlimited Total Count, 100% Subset of Tier 1!) ──
    var acceptedMaster = [];
    var usedMasterStems = {};

    function pickBestMasterInWindow(winStart, winEnd, idealTime, tier1Only) {
        var best = null;
        var bestEffective = -Infinity;
        for (var idx = 0; idx < cues.length; idx++) {
            var cand = scoredByIndex[idx];
            if (!cand) continue;
            if (cand.start < winStart - 0.001 || cand.start > winEnd + 0.001) continue;
            if (tier1Only && !tier1SelectedMap[idx]) continue;
            if (cand.stem && usedMasterStems[cand.stem]) continue;
            var distPenalty = Math.abs(cand.start - idealTime) * 2.2;
            var tier1Bonus = tier1SelectedMap[idx] ? 15 : 0;
            var eff = cand.score + tier1Bonus - distPenalty;
            if (eff > bestEffective) {
                bestEffective = eff;
                best = cand;
            }
        }
        return best;
    }

    if (cues.length > 0) {
        var firstSpeechStart = Number(cues[0].start) || 0;
        var timelineEnd = Number(cues[cues.length - 1].end) || 0;

        // 1. Opening Hook / First Master Anchor in [firstSpeechStart .. firstSpeechStart + 4.5s]
        var firstHit = pickBestMasterInWindow(firstSpeechStart, firstSpeechStart + 4.5, firstSpeechStart + 1.2, true) ||
            pickBestMasterInWindow(firstSpeechStart, firstSpeechStart + 3.5, firstSpeechStart + 1.0, false);

        if (!firstHit) {
            for (var fi = 0; fi < cues.length; fi++) {
                if (tier1SelectedMap[fi]) { firstHit = scoredByIndex[fi]; break; }
            }
            if (!firstHit) {
                for (var fi2 = 0; fi2 < cues.length; fi2++) {
                    if (scoredByIndex[fi2]) { firstHit = scoredByIndex[fi2]; break; }
                }
            }
        }

        if (firstHit) {
            acceptedMaster.push(firstHit);
            tier1SelectedMap[firstHit.cueIndex] = firstHit; // Guarantee Subset Law: MasterHit ⊆ OrangeKeywords!
            if (firstHit.stem) usedMasterStems[firstHit.stem] = true;
            var lastHitTime = firstHit.start;

            // 2. Walk entire timeline in [lastHitTime + 5.0s .. lastHitTime + 7.0s] windows with ZERO max limit!
            while (lastHitTime + minGapSec <= timelineEnd + 0.05) {
                var wMin = lastHitTime + minGapSec;
                var wMax = lastHitTime + maxGapSec;
                var wIdeal = lastHitTime + targetGapSec;

                // Priority A1: Pick the strongest Tier-1 Orange Keyword inside [5.0s .. 7.0s]
                var nextHit = pickBestMasterInWindow(wMin, wMax, wIdeal, true);

                // Priority A2: If a high-impact Tier-1 Orange Keyword (e.g. "فيتامين د") sits just +0.1s..+0.8s after wMax, snap onto it instead of picking a non-keyword verb!
                if (!nextHit) {
                    nextHit = pickBestMasterInWindow(wMax, wMax + 0.85, wMax, true);
                }

                // Priority B: If no Tier-1 keyword fell in [5.0s .. 7.85s], promote the best meaningful content noun in [5.0s .. 7.0s] to BOTH Tier-1 & Tier-2!
                if (!nextHit) {
                    nextHit = pickBestMasterInWindow(wMin, wMax, wIdeal, false);
                }

                // Priority C: If silence/greeting spanned [wMin .. wMax], jump to earliest Tier-1 (or valid) candidate >= wMin
                if (!nextHit) {
                    for (var ni = 0; ni < cues.length; ni++) {
                        var nc = scoredByIndex[ni];
                        if (!nc || nc.start < wMin - 0.001) continue;
                        if (nc.stem && usedMasterStems[nc.stem]) continue;
                        if (tier1SelectedMap[ni]) { nextHit = nc; break; }
                    }
                    if (!nextHit) {
                        for (var ni2 = 0; ni2 < cues.length; ni2++) {
                            var nc2 = scoredByIndex[ni2];
                            if (!nc2 || nc2.start < wMin - 0.001) continue;
                            if (nc2.stem && usedMasterStems[nc2.stem]) continue;
                            nextHit = nc2;
                            break;
                        }
                    }
                }

                if (!nextHit) break;
                acceptedMaster.push(nextHit);
                tier1SelectedMap[nextHit.cueIndex] = nextHit; // Guarantee Subset Law: MasterHit ⊆ OrangeKeywords!
                if (nextHit.stem) usedMasterStems[nextHit.stem] = true;
                lastHitTime = nextHit.start;
            }
        }
    }

    acceptedMaster.sort(function (a, b) { return a.start - b.start; });

    // Stamp authoritative Two-Tier flags on cues
    for (var r = 0; r < cues.length; r++) {
        var t1Match = tier1SelectedMap[r] || null;
        var isOrangeCaptionKw = Boolean(t1Match);
        cues[r].important = isOrangeCaptionKw;
        cues[r].hotKeyword = isOrangeCaptionKw;
        cues[r].captionKeyword = isOrangeCaptionKw;
        cues[r].choreographyManaged = true;
        cues[r].choreographyMasterHit = false;
        cues[r].choreographyHitId = null;
        cues[r].choreographyCategory = t1Match ? t1Match.category : null;
        cues[r].choreographyAction = null;
        cues[r].choreographySfx = null;
        cues[r].choreographyShine = false;
        cues[r].smartRulesOption5 = true;
        cues[r].isAtomicCompound = Boolean(isOrangeCaptionKw || cues[r].isAtomicCompound || _isTrueAtomicCompoundEntity(cues[r].text) || _isGreetingOrReligiousCompound(cues[r].text));
        if (Array.isArray(cues[r].words)) {
            for (var rw = 0; rw < cues[r].words.length; rw++) {
                cues[r].words[rw].important = isOrangeCaptionKw;
            }
        }
        delete cues[r]._aiFeaturedHint;
    }

    // Stamp Tier-2 Master Beats (5-7s spaced, 100% locked onto exact onset of Tier-1 Orange Keywords!)
    var choreographyHits = [];
    for (var k = 0; k < acceptedMaster.length; k++) {
        var win = acceptedMaster[k];
        var targetCue = cues[win.cueIndex];
        if (!targetCue) continue;
        var exactStart = Math.round((Number(targetCue.start) || 0) * 1000) / 1000;
        var exactEnd = Math.round((Number(targetCue.end) || (exactStart + 0.35)) * 1000) / 1000;
        var zoomAction = (k % 2 === 0) ? 'zoom_in' : 'zoom_out';
        var sfxRole = win.aiSfx || _pickExpressiveSfxForCategory(win.category, k, exactStart);
        var hitId = 'hit_' + (k + 1);

        targetCue.important = true;
        targetCue.hotKeyword = true;
        targetCue.captionKeyword = true;
        targetCue.isAtomicCompound = true;
        targetCue.choreographyMasterHit = true;
        targetCue.choreographyHitId = hitId;
        targetCue.choreographyCategory = win.category;
        targetCue.choreographyAction = zoomAction;
        targetCue.choreographySfx = sfxRole;
        targetCue.choreographyShine = true;
        if (Array.isArray(targetCue.words)) {
            for (var tw = 0; tw < targetCue.words.length; tw++) {
                targetCue.words[tw].important = true;
            }
        }

        choreographyHits.push({
            id: hitId,
            captionIndex: win.cueIndex,
            captionId: targetCue.id,
            time: exactStart,
            start: exactStart,
            end: exactEnd,
            word: targetCue.text,
            text: targetCue.text,
            full_phrase: targetCue.text,
            category: win.category,
            reason: win.reason,
            action: zoomAction,
            zoomType: zoomAction,
            flashShine: true,
            sfx: sfxRole,
            captionColor: '#FD7D00',
            captionMotion: 'bounce_glow'
        });
    }

    var captionKeywords = [];
    for (var ck = 0; ck < cues.length; ck++) {
        if (cues[ck].important) {
            captionKeywords.push({
                captionIndex: ck,
                captionId: cues[ck].id,
                start: Math.round((Number(cues[ck].start) || 0) * 1000) / 1000,
                end: Math.round((Number(cues[ck].end) || 0) * 1000) / 1000,
                word: cues[ck].text,
                category: cues[ck].choreographyCategory || 'concept',
                hasMasterEffect: Boolean(cues[ck].choreographyMasterHit),
                masterHitId: cues[ck].choreographyHitId || null
            });
        }
    }

    return {
        captions: cues,
        captionKeywords: captionKeywords,
        choreographyHits: choreographyHits
    };
}

function buildChoreographyHitsFromCaptions(captions, masterProfile, options) {
    if (!Array.isArray(captions) || captions.length === 0) return [];
    options = options || {};
    var minGapSec = (typeof options.minKeywordGapSec === 'number' && options.minKeywordGapSec > 0) ? options.minKeywordGapSec : 5.0;
    var maxGapSec = (typeof options.maxKeywordGapSec === 'number' && options.maxKeywordGapSec >= minGapSec) ? options.maxKeywordGapSec : 7.0;
    var targetGapSec = (minGapSec + maxGapSec) * 0.5;

    // Collect all Orange Keywords (`important: true`) and select 5-7s spaced Master Beats strictly from them!
    var orangePool = [];
    for (var i = 0; i < captions.length; i++) {
        var c = captions[i];
        if (!c || !c.important) continue;
        var cleanTxt = String(c.text || '').replace(/<[^>]+>/g, '').trim();
        var sem = _scoreContextualTopicKeyword(cleanTxt);
        orangePool.push({
            captionIndex: i,
            cue: c,
            text: cleanTxt,
            start: Math.round((Number(c.start) || 0) * 1000) / 1000,
            end: Math.round((Number(c.end) || ((Number(c.start) || 0) + 0.35)) * 1000) / 1000,
            score: (c.choreographyMasterHit ? 105 : 0) + (sem.score || 80),
            category: c.choreographyCategory || (sem.category !== 'normal' ? sem.category : 'concept')
        });
    }
    if (orangePool.length === 0) return [];

    var selectedBeats = [];
    // Pick first beat in opening [0..4.5s] or earliest orange keyword
    var firstBeat = null;
    for (var f = 0; f < orangePool.length; f++) {
        if (orangePool[f].start <= orangePool[0].start + 4.5) {
            if (!firstBeat || orangePool[f].score > firstBeat.score) firstBeat = orangePool[f];
        }
    }
    if (!firstBeat) firstBeat = orangePool[0];
    selectedBeats.push(firstBeat);
    var lastT = firstBeat.start;

    while (true) {
        var wMin = lastT + minGapSec;
        var wMax = lastT + maxGapSec;
        var wIdeal = lastT + targetGapSec;
        var bestInBand = null;
        var bestEff = -Infinity;
        for (var p = 0; p < orangePool.length; p++) {
            var cand = orangePool[p];
            if (cand.start < wMin - 0.001 || cand.start > wMax + 0.001) continue;
            var eff = cand.score - Math.abs(cand.start - wIdeal) * 2.0;
            if (eff > bestEff) {
                bestEff = eff;
                bestInBand = cand;
            }
        }
        if (!bestInBand) {
            for (var p2 = 0; p2 < orangePool.length; p2++) {
                if (orangePool[p2].start >= wMin - 0.001) {
                    bestInBand = orangePool[p2];
                    break;
                }
            }
        }
        if (!bestInBand) break;
        selectedBeats.push(bestInBand);
        lastT = bestInBand.start;
    }

    var hits = [];
    for (var s = 0; s < selectedBeats.length; s++) {
        var b = selectedBeats[s];
        var cRef = b.cue;
        var zoomAction = (s % 2 === 0) ? 'zoom_in' : 'zoom_out';
        var sfxRole = cRef.choreographySfx || _pickExpressiveSfxForCategory(b.category, s, b.start);
        var hitId = 'hit_' + (s + 1);
        cRef.choreographyMasterHit = true;
        cRef.choreographyHitId = hitId;
        cRef.choreographyAction = zoomAction;
        cRef.choreographySfx = sfxRole;
        cRef.choreographyShine = true;
        hits.push({
            id: hitId,
            captionIndex: b.captionIndex,
            captionId: cRef.id || (b.captionIndex + 1),
            time: b.start,
            start: b.start,
            end: b.end,
            word: b.text,
            text: b.text,
            full_phrase: b.text,
            category: b.category,
            reason: 'متزامن 100% مع الكلمة المفتاحية البرتقالية (إيقاع 5-7 ثوانٍ)',
            action: zoomAction,
            zoomType: zoomAction,
            flashShine: true,
            sfx: sfxRole,
            captionColor: '#FD7D00',
            captionMotion: 'bounce_glow',
            masterProfile: masterProfile || 'anyheroespro_master_1'
        });
    }
    return hits;
}

async function analyzeAndHarmonizePostMontageCaptions(postMontageCaptions, options, statusCallback) {
    options = options || {};
    if (!Array.isArray(postMontageCaptions) || postMontageCaptions.length === 0) {
        return {
            captions: [],
            choreographyHits: [],
            masterProfile: options.masterProfile || 'anyheroespro_master_1',
            stats: { totalCues: 0, featuredKeywordsCount: 0, atomicCompoundsCount: 0, normalCuesCount: 0 },
            usedAi: false,
            updatedAt: Date.now()
        };
    }

    var masterProfile = String(options.masterProfile || 'anyheroespro_master_1').toLowerCase();
    var planRef = options.plan || null;
    // 🎓 Learned overrides (from rejected-then-approved reviews) actually change the choreography machinery.
    var learnedOv = {};
    try {
        var famLo = (planRef && planRef._options && planRef._options._montageMemoryFamily) || options.family || '';
        if (famLo && typeof window !== 'undefined' && window.AnyheroesproMontageReview && typeof window.AnyheroesproMontageReview.getLearnedOverrides === 'function') {
            learnedOv = window.AnyheroesproMontageReview.getLearnedOverrides(famLo) || {};
        }
    } catch (_) {}
    var mergedOpts = Object.assign({}, options, {
        masterProfile: masterProfile,
        storyTitle: options.storyTitle || (planRef && planRef.story_title) || '',
        coreMessage: options.coreMessage || (planRef && planRef.core_message) || '',
        hotKeywords: options.hotKeywords || (planRef && planRef.hot_keywords) || []
    });
    if (Array.isArray(learnedOv.masterHitGapSec) && learnedOv.masterHitGapSec.length === 2) {
        mergedOpts.minKeywordGapSec = Number(learnedOv.masterHitGapSec[0]) || mergedOpts.minKeywordGapSec;
        mergedOpts.maxKeywordGapSec = Number(learnedOv.masterHitGapSec[1]) || mergedOpts.maxKeywordGapSec;
    }
    if (learnedOv.keywordStrictness === 'high') mergedOpts.minCaptionKeywordGapSec = Math.max(1.6, mergedOpts.minCaptionKeywordGapSec || 0);

    // Step 1: Normalize post-montage entities & zero-orphan particles first so indices are rock-solid
    var preWelded = _weldCompoundEntities(postMontageCaptions.map(function (c) { return Object.assign({}, c); }));
    preWelded = enforceNoOrphansPass(preWelded);

    var aiCompoundRanges = [];
    var aiFeaturedMap = {};
    var usedAi = false;

    var hasActiveAiRoute = false;
    var creds = options.apiKey;
    try {
        var eng = (typeof _getActiveAnyheroesproProcessingEngine === 'function') ? _getActiveAnyheroesproProcessingEngine() : 'vertex';
        if (eng === 'fal') {
            var fk = (typeof _readFalKeyUnified === 'function') ? _readFalKeyUnified() : '';
            hasActiveAiRoute = Boolean(fk && String(fk).trim().length > 8);
        } else if (creds && ((typeof creds === 'string' && creds.trim().length > 8) || (typeof creds === 'object' && (creds.apiKey || creds.keyFilePath || creds.projectId)))) {
            hasActiveAiRoute = true;
        }
    } catch (_) {}

    if (options.enableAi !== false && hasActiveAiRoute && preWelded.length >= 3) {
        try {
            if (typeof statusCallback === 'function') {
                statusCallback('🎯 [المرحلة قبل الأخيرة] تحليل الكابشن النهائي الممنتج وتوحيد الكلمات المفتاحية والحركة واللمعة والزووم والصوت...');
            }
            var numberedLines = preWelded.map(function (c, idx) {
                return '#' + idx + ' [' + (Number(c.start) || 0).toFixed(2) + 's-' + (Number(c.end) || 0).toFixed(2) + 's] ' + String(c.text || '').trim();
            }).join('\n');

            var contextHeader = '';
            if (mergedOpts.storyTitle || mergedOpts.coreMessage) {
                contextHeader = 'عنوان القصة: ' + (mergedOpts.storyTitle || '-') + '\nمحور الحوار الأساسي: ' + (mergedOpts.coreMessage || '-') + '\n\n';
            }

            var choreoPrompt = `أنت المخرج التحريري ومهندس الموشن والصوت في المرحلة قبل الأخيرة بعد المونتاج (Post-Montage Unified Caption & Master Choreography Engine).
أمامك ملف الكابشن النهائي المرتب زمنياً بعد انتهاء تقطيع المونتاج.
مهمتك: تطبيق قواعد الكابشن الذهبية لتجهيز التناغم اللحظي الكامل 100% بين تاب (Add Captions) وتاب (anyheroespro Master 1 / 2):

1. 🟠 الكلمات المفتاحية المحورية (featured_keywords):
   - استخرج الكلمات أو العبارات القصيرة جداً (1 إلى 3 كلمات كحد أقصى) التي يدور حولها جوهر الحوار فعلياً:
     • هدف أو نتيجة أو تحول (مثل: هدف واضح، هدفك الأساسي، التركيز، النجاح...)
     • عادة أو سلوك أو روتين (مثل: عادة السهر، تنظيم النوم، العادات الصحية، الانضباط...)
     • علاج أو حل أو إجراء تخصصي (مثل: علاج الأرق، علاج طبيعي، خطة العلاج، Laser...)
     • دواء أو مكمل أو مادة فعالة (مثل: دواء المغنيسيوم، فيتامين د، جرعة يومية، هرمون الكورتيزول، Collagen...)
     • مشكلة جوهرية أو عرض أو تحذير أو رقم مؤثر أو اسم شركة/طبيب محوري.
   - ⛔ ممنوع تماماً اختيار كلمات الحشو أو الضمائر أو حروف الجر أو التحيات ("السلام عليكم"، "إن شاء الله"، "الحمد لله"، "إحنا"، "يعني"، "عشان").
   - 👑 **نظام التناغم الاحترافي ثنائي المستوى (Two-Tier Harmony):**
     • استخرج جميع الكلمات والعبارات المفتاحية المهمة التي يدور حولها الحوار (بدون أي حد أقصى مهما طال الفيديو) ليتم تمييزها باللون البرتقالي (#FD7D00) وحركتها الخاصة في تاب (Add Captions) فور نطقها حتى لو تتابعت خلال ثوانٍ قليلة.
     • سيقوم محرك التناغم تلقائياً باختيار ضربات (anyheroespro Master 1 / 2 — اللمعة + الزووم + المؤثر الصوتي SFX) بفاصل مريح من **5 إلى 7 ثوانٍ** من بين هذه الكلمات البرتقالية نفسها ليكون الكابشن والحركة والصوت في قمة التناغم والاحترافية.

2. 🔗 الكلمات المركبة والأسماء والشركات (compound_merges):
   - إذا وجدت كلمتين أو ثلاث كلمات متتالية مباشرة تشكل مفهوماً مركباً واحداً أو اسم شركة/مستشفى/طبيب أو مصطلحاً محورياً يجب أن يُعرض معاً ككتلة واحدة (مثل #4 "عادة" + #5 "السهر"، أو #8 "دواء" + #9 "المغنيسيوم"، أو اسم شركة/طبيب مقسوم)، ادمج نطاق أرقامها [from_idx, to_idx] دون تغيير أي حرف منطوق!
   - حدد role إما "featured_keyword" (برتقالي متحرك + لمعة + زووم + SFX) أو "atomic_compound" (يعرض معاً باللون الأخضر مثل التحيات والكيانات غير المكررة).

أرجع JSON فقط بدون أي شرح:
{
  "compound_merges": [
    { "from_idx": 4, "to_idx": 5, "role": "featured_keyword" }
  ],
  "featured_keywords": [
    { "idx": 4, "category": "habit", "sfx": "whoosh", "reason": "عادة محورية يدور حولها الحوار" }
  ]
}`;

            var reqBody = {
                contents: [{
                    role: 'user',
                    parts: [{ text: choreoPrompt + '\n\n' + contextHeader + 'الكابشن النهائي بعد المونتاج:\n' + numberedLines }]
                }],
                generationConfig: {
                    temperature: 0.0,
                    maxOutputTokens: 8192,
                    responseMimeType: 'application/json'
                }
            };

            var rawJson = await _callGeminiWithFallback(reqBody, creds, 'gemini-2.5-flash', statusCallback);
            var cleanStr = String(rawJson || '').trim();
            if (cleanStr.indexOf('```') !== -1) {
                cleanStr = cleanStr.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
            }
            var fb = cleanStr.indexOf('{');
            var lb = cleanStr.lastIndexOf('}');
            if (fb !== -1 && lb > fb) cleanStr = cleanStr.substring(fb, lb + 1);
            var parsedAi = JSON.parse(cleanStr);
            if (parsedAi && typeof parsedAi === 'object') {
                usedAi = true;
                if (Array.isArray(parsedAi.compound_merges)) {
                    aiCompoundRanges = parsedAi.compound_merges;
                }
                if (Array.isArray(parsedAi.featured_keywords)) {
                    for (var fki = 0; fki < parsedAi.featured_keywords.length; fki++) {
                        var fkItem = parsedAi.featured_keywords[fki];
                        if (fkItem && Number.isInteger(Number(fkItem.idx))) {
                            aiFeaturedMap[Number(fkItem.idx)] = {
                                category: fkItem.category || 'concept',
                                sfx: fkItem.sfx || null,
                                reason: fkItem.reason || 'كلمة محورية في الحوار'
                            };
                        }
                    }
                }
            }
        } catch (aiChoreoErr) {
            if (typeof _isAnyheroesproAbortError === 'function' && _isAnyheroesproAbortError(aiChoreoErr)) {
                throw _makeAnyheroesproAbortError();
            }
            console.warn('[PostMontageChoreography] Falling back to deterministic semantic engine:', aiChoreoErr && aiChoreoErr.message);
        }
    }

    // Step 2: Weld semantic topic compounds & re-index AI featured indices onto welded array
    var preTimestampsByIdx = {};
    Object.keys(aiFeaturedMap).forEach(function (kIdx) {
        var numIdx = Number(kIdx);
        if (preWelded[numIdx]) {
            preTimestampsByIdx[numIdx] = {
                start: Number(preWelded[numIdx].start) || 0,
                meta: aiFeaturedMap[kIdx]
            };
        }
    });

    var weldedCues = _weldSemanticTopicCompounds(preWelded, aiCompoundRanges);

    var remappedAiFeaturedMap = {};
    Object.keys(preTimestampsByIdx).forEach(function (origK) {
        var item = preTimestampsByIdx[origK];
        for (var wi = 0; wi < weldedCues.length; wi++) {
            var wc = weldedCues[wi];
            if (item.start >= (Number(wc.start) || 0) - 0.05 && item.start <= (Number(wc.end) || 0) + 0.05) {
                remappedAiFeaturedMap[wi] = item.meta;
                break;
            }
        }
    });

    // Step 3: Select Two-Tier Harmonized Keywords (Tier 1: All Orange Animated Caption Keywords | Tier 2: 5-7s Master Beats ⊆ Tier 1)
    var result = _selectLockstepChoreographyHits(weldedCues, remappedAiFeaturedMap, mergedOpts);
    var finalCaps = result.captions;
    var captionKeywords = result.captionKeywords || [];
    var hits = result.choreographyHits;

    var atomicOnlyCount = 0;
    var normalCount = 0;
    for (var si = 0; si < finalCaps.length; si++) {
        if (finalCaps[si].important) continue;
        if (finalCaps[si].isAtomicCompound) atomicOnlyCount++;
        else normalCount++;
    }

    return {
        captions: finalCaps,
        captionKeywords: captionKeywords,
        choreographyHits: hits,
        masterProfile: masterProfile,
        usedAi: usedAi,
        stats: {
            totalCues: finalCaps.length,
            featuredKeywordsCount: captionKeywords.length,
            featuredCaptionKeywordsCount: captionKeywords.length,
            masterChoreographyHitsCount: hits.length,
            atomicCompoundsCount: atomicOnlyCount,
            normalCuesCount: normalCount,
            masterProfile: masterProfile
        },
        updatedAt: Date.now()
    };
}

if (typeof window !== 'undefined') {
    window.processWithGemini = processWithGemini;
    window.anyheroesproVerbatimTokenLock = anyheroesproVerbatimTokenLock;
    window.anyheroesproEnsureSpokenWordCoverage = anyheroesproEnsureSpokenWordCoverage;
    window.anyheroesproFinalizeCaptionCoverage = anyheroesproFinalizeCaptionCoverage;
    window.processSRTWithGemini = processSRTWithGemini;
    window.correctSrtCaptions = processSRTWithGemini;
    window.refineCaptionsWithGeminiParallel = refineCaptionsWithGeminiParallel;
    window._correctEgyptianSpeechAnomalies = _correctEgyptianSpeechAnomalies;
    window._enforceEnglishLatinDictionary = _enforceEnglishLatinDictionary;
    window._weldCompoundEntities = _weldCompoundEntities;
    window._cleanRepeatedWords = _cleanRepeatedWords;
    window.ALLOWED_REPEATS = ALLOWED_REPEATS;
    window._isImportantTerm = _isImportantTerm;
    window.translateCaptions = translateCaptions;
    window.testGeminiConnection = testGeminiConnection;
    window.extractAnyheroesproMasterHighlightsWithGemini = extractAnyheroesproMasterHighlightsWithGemini;
    window.extractAnyheroesproMaster2HighlightsWithGemini = extractAnyheroesproMaster2HighlightsWithGemini;
    window.extractAnyheroesproMaster3HighlightsWithGemini = extractAnyheroesproMaster3HighlightsWithGemini;
    window.analyzeAndHarmonizePostMontageCaptions = analyzeAndHarmonizePostMontageCaptions;
    window.buildChoreographyHitsFromCaptions = buildChoreographyHitsFromCaptions;
    window._scoreContextualTopicKeyword = _scoreContextualTopicKeyword;
    window._weldSemanticTopicCompounds = _weldSemanticTopicCompounds;
    window._isGreetingOrReligiousCompound = _isGreetingOrReligiousCompound;

    var _origAnalyzeSuperAnyheroesproStorylineV8 = analyzeSuperAnyheroesproStoryline;
    analyzeSuperAnyheroesproStoryline = async function (captions, apiKey, statusCallback, options) {
        if (statusCallback && typeof statusCallback === 'object' && !options) {
            options = statusCallback;
            statusCallback = null;
        }
        var effCb = (typeof statusCallback === 'function') ? statusCallback : null;
        var effOpts = options || {};
        if (effOpts.workflowMode === 'director_cut_v8') {
            var _dcV8 = (typeof window !== 'undefined' && window.AnyheroesproDirectorCutV8) ? window.AnyheroesproDirectorCutV8 : null;
            if (!_dcV8 && typeof require === 'function') {
                try { _dcV8 = require('./director-cut-v8.js'); } catch (_) {}
            }
            var dcBrief = [
                '🎬 MANDATORY DIRECTOR\'S CUT v8 (EVENT & MULTI-SPEAKER DOCUMENTARY) RULES:',
                '1. PER-SPEAKER CLEANUP FIRST: Purge ALL off-camera reporter/crew directives ("ابص هنا", "قول شكراً", "مش عارف", coaching), laughter/bloopers, false starts, stutters, and intra-speaker retakes.',
                '2. NARRATIVE ARC ACROSS SPEAKERS (ONE COMPLETE REQUEST):',
                '   - Select the strongest EXECUTIVE / CAMPAIGN OPENER speaker first (introducing the event/campaign purpose & impact).',
                '   - Weave distinct non-redundant supporting testimonials speaker-by-speaker (keep all clean slices of each speaker together consecutively — NEVER bounce back and forth or start mid-sentence!).',
                '   - Strip repetitive generic company thank-you praise from middle speakers so praise stays impactful.',
                '   - Place the strongest comprehensive closing speaker at the end as GRAND FINALE ending on a decisive CTA statement.',
                '3. TECHNICAL FINISHING: Only mark complete spoken clauses cleanly for valley-snapping; avoid redundant generic sentences.'
            ].join('\n');
            var patchedOpts = Object.assign({}, effOpts, {
                workflowMode: 'event_multi_speaker',
                directorInstructions: (effOpts.directorInstructions ? (effOpts.directorInstructions + '\n\n') : '') + dcBrief
            });
            var analyzedPlan = await _origAnalyzeSuperAnyheroesproStorylineV8(captions, apiKey, effCb, patchedOpts);
            if (analyzedPlan && typeof analyzedPlan === 'object') {
                analyzedPlan.workflow_mode = 'director_cut_v8';
                if (analyzedPlan.story_title && analyzedPlan.story_title.indexOf('Director') === -1) {
                    analyzedPlan.story_title = '🎬 ' + analyzedPlan.story_title + ' (Director\'s Cut v8)';
                }
            }
            return analyzedPlan;
        }
        if (effOpts.workflowMode === 'any_heroes_super_pro') {
            // 🦸 MODE #10 ANY HEROES (مونتاج سوبر برو): conference voiceprint spine (#9) + anyheroespro Chat 720 visual layer + full post-montage chain.
            var heroesBrief = [
                '🦸 ANY HEROES — SUPER PRO MONTAGE RULES (mandatory):',
                '1. Build the dialogue spine exactly like the World-Class Conference Director: every source video is ONE complete chapter in chronological order; same voiceprint across random videos = consecutive whole chapters; stage handovers stay intact; no dialogue holes.',
                '2. Keep ONLY complete, meaningful statements; drop side-chatter, off-mic questions and retakes.',
                '3. Choose hot_keywords that are real topic anchors (entities, numbers, achievements, products) — never fillers like بصراحة/يعني/عليكم.',
                '4. Photos and silent B-roll will be layered on V2 by the visual director on these keywords — do not put stills in ordered_indices.'
            ].join('\n');
            var heroesOpts = Object.assign({}, effOpts, {
                workflowMode: 'conference_voiceprint_chef',
                storyStyle: effOpts.storyStyle || 'conference_voiceprint_master',
                persona: effOpts.persona || 'conference_montage_chef',
                directorInstructions: (effOpts.directorInstructions ? (effOpts.directorInstructions + '\n\n') : '') + heroesBrief
            });
            var heroesPlan = await _origAnalyzeSuperAnyheroesproStorylineV8(captions, apiKey, effCb, heroesOpts);
            if (heroesPlan && typeof heroesPlan === 'object') {
                heroesPlan.workflow_mode = 'any_heroes_super_pro';
                heroesPlan.any_heroes = {
                    version: 1,
                    spineMode: 'conference_voiceprint_chef',
                    visualLayer: true,
                    addCaptionsGraphics: true,
                    masterProfile: effOpts.masterProfile || 'anyheroespro_master_1'
                };
            }
            return heroesPlan;
        }
        return await _origAnalyzeSuperAnyheroesproStorylineV8(captions, apiKey, effCb, effOpts);
    };

    window.analyzeSuperAnyheroesproStoryline = analyzeSuperAnyheroesproStoryline;
    window.analyzeStoryStructure = analyzeStoryStructure;
    window.buildSuperAnyheroesproStorylinePlan = buildSuperAnyheroesproStorylinePlan;
    window.generateSuperAnyheroesproMarketingPack = generateSuperAnyheroesproMarketingPack;
    window._anyheroesproDurationLadder = _anyheroesproDurationLadder;
    window._anyheroesproFormatRangeLabel = _anyheroesproFormatRangeLabel;
    window._anyheroesproParseTargetDuration = _anyheroesproParseTargetDuration;
    window._anyheroesproComputeSpeechStats = _anyheroesproComputeSpeechStats;
    window._anyheroesproFmtDur = _anyheroesproFmtDur;
    window._formatSmartRulesWordByWord = _formatSmartRulesWordByWord;
    window.applyAnyheroesproGoldenRulesDeterministic = applyAnyheroesproGoldenRulesDeterministic;
    window._sanitizeTextWithGoldenRules = _sanitizeTextWithGoldenRules;
    window._partitionWordsEntitySafeParallel = _partitionWordsEntitySafeParallel;
    window._inferAudioDurationSeconds = _inferAudioDurationSeconds;
    window._isProtectedCompound = _isProtectedCompound;
    window._applyFluidTimingToCaptions = _applyFluidTimingToCaptions;
    window._convertFrancoToArabic = _convertFrancoToArabic;
    window.enforceNoOrphansPass = enforceNoOrphansPass;
    window.isOrphanToken = isOrphanToken;
    window.formatMergedOrphan = formatMergedOrphan;
    window.buildMacroContextRoadmap = buildMacroContextRoadmap;
    window._repairTruncatedJson = _repairTruncatedJson;
    window._convertGeminiRequestToOpenAiPayload = _convertGeminiRequestToOpenAiPayload;
    window._normalizeFalModelId = _normalizeFalModelId;
    window.ANYHEROESPRO_VERTEX_MODELS_CATALOG = ANYHEROESPRO_VERTEX_MODELS_CATALOG;
    window.ANYHEROESPRO_FAL_MODELS_CATALOG = ANYHEROESPRO_FAL_MODELS_CATALOG;
    window.ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG = ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG;
    window._getActiveAnyheroesproProcessingEngine = _getActiveAnyheroesproProcessingEngine;
    window._getSelectedAnyheroesproVertexModel = _getSelectedAnyheroesproVertexModel;
    window._getSelectedAnyheroesproFalModel = _getSelectedAnyheroesproFalModel;
    window._getSelectedAnyheroesproClaudeCodeModel = _getSelectedAnyheroesproClaudeCodeModel;
    window._getActiveAnyheroesproModelDisplayLabel = _getActiveAnyheroesproModelDisplayLabel;
    window._syncAnyheroesproProcessingEngineConfig = _syncAnyheroesproProcessingEngineConfig;
    window._syncAnyheroesproVertexModel = _syncAnyheroesproVertexModel;
    window._syncAnyheroesproFalModel = _syncAnyheroesproFalModel;
    window._syncAnyheroesproClaudeCodeModel = _syncAnyheroesproClaudeCodeModel;
    window._refreshSuperAnyheroesproEngineUiState = _refreshSuperAnyheroesproEngineUiState;
    window._readFalKeyUnified = _readFalKeyUnified;
    window._readGeminiApiKeyUnified = _readGeminiApiKeyUnified;
    window._readVertexApiKeyUnified = _readVertexApiKeyUnified;
    window._readClaudeApiKeyUnified = _readClaudeApiKeyUnified;
    window._writeFalKeyUnified = _writeFalKeyUnified;

    // 🎓 Montage Review Learning Loop: the editor's critique analyzer uses the same active AI engine (Fal / Vertex / Claude Code)
    if (window.AnyheroesproMontageReview && typeof window.AnyheroesproMontageReview.setAiAnalyzer === 'function') {
        window.AnyheroesproMontageReview.setAiAnalyzer(async function (prompt) {
            var body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 2048, responseMimeType: 'application/json' } };
            var creds = (typeof _getGeminiCredentials === 'function') ? _getGeminiCredentials() : null;
            return await _callGeminiWithFallback(body, creds, 'gemini-2.5-flash', null);
        });
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AnyheroesproCostGuard: AnyheroesproCostGuard,
        AnyheroesproParallelPool: AnyheroesproParallelPool,
        ANYHEROESPRO_VERTEX_MODELS_CATALOG: ANYHEROESPRO_VERTEX_MODELS_CATALOG,
        ANYHEROESPRO_FAL_MODELS_CATALOG: ANYHEROESPRO_FAL_MODELS_CATALOG,
        ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG: ANYHEROESPRO_CLAUDE_CODE_MODELS_CATALOG,
        _getActiveAnyheroesproProcessingEngine: _getActiveAnyheroesproProcessingEngine,
        _getSelectedAnyheroesproVertexModel: _getSelectedAnyheroesproVertexModel,
        _getSelectedAnyheroesproFalModel: _getSelectedAnyheroesproFalModel,
        _getSelectedAnyheroesproClaudeCodeModel: _getSelectedAnyheroesproClaudeCodeModel,
        _getActiveAnyheroesproModelDisplayLabel: _getActiveAnyheroesproModelDisplayLabel,
        _syncAnyheroesproProcessingEngineConfig: _syncAnyheroesproProcessingEngineConfig,
        _syncAnyheroesproFalModel: _syncAnyheroesproFalModel,
        _syncAnyheroesproClaudeCodeModel: _syncAnyheroesproClaudeCodeModel,
        _convertGeminiRequestToOpenAiPayload: _convertGeminiRequestToOpenAiPayload,
        _normalizeFalModelId: _normalizeFalModelId,
        computeParallelCaptionPlan: AnyheroesproCostGuard.computeParallelCaptionPlan,
        _partitionWordsEntitySafeParallel: _partitionWordsEntitySafeParallel,
        _inferAudioDurationSeconds: _inferAudioDurationSeconds,
        applyAnyheroesproGoldenRulesDeterministic: applyAnyheroesproGoldenRulesDeterministic,
        _sanitizeTextWithGoldenRules: _sanitizeTextWithGoldenRules,
        processWithGemini: processWithGemini,
        processSRTWithGemini: processSRTWithGemini,
        correctSrtCaptions: processSRTWithGemini,
        refineCaptionsWithGeminiParallel: refineCaptionsWithGeminiParallel,
        _correctEgyptianSpeechAnomalies: _correctEgyptianSpeechAnomalies,
        _enforceEnglishLatinDictionary: _enforceEnglishLatinDictionary,
        _weldCompoundEntities: _weldCompoundEntities,
        _cleanRepeatedWords: _cleanRepeatedWords,
        ALLOWED_REPEATS: ALLOWED_REPEATS,
        _isImportantTerm: _isImportantTerm,
        translateCaptions: translateCaptions,
        testGeminiConnection: testGeminiConnection,
        extractAnyheroesproMasterHighlightsWithGemini: extractAnyheroesproMasterHighlightsWithGemini,
        extractAnyheroesproMaster2HighlightsWithGemini: extractAnyheroesproMaster2HighlightsWithGemini,
        extractAnyheroesproMaster3HighlightsWithGemini: extractAnyheroesproMaster3HighlightsWithGemini,
        analyzeAndHarmonizePostMontageCaptions: analyzeAndHarmonizePostMontageCaptions,
        buildChoreographyHitsFromCaptions: buildChoreographyHitsFromCaptions,
        _scoreContextualTopicKeyword: _scoreContextualTopicKeyword,
        _weldSemanticTopicCompounds: _weldSemanticTopicCompounds,
        _isGreetingOrReligiousCompound: _isGreetingOrReligiousCompound,
        analyzeSuperAnyheroesproStoryline: analyzeSuperAnyheroesproStoryline,
        analyzeStoryStructure: analyzeStoryStructure,
        buildSuperAnyheroesproStorylinePlan: buildSuperAnyheroesproStorylinePlan,
        buildMacroContextRoadmap: buildMacroContextRoadmap,
        _formatSmartRulesWordByWord: _formatSmartRulesWordByWord,
        _applyFluidTimingToCaptions: _applyFluidTimingToCaptions,
        _convertFrancoToArabic: _convertFrancoToArabic,
        enforceNoOrphansPass: enforceNoOrphansPass,
        isOrphanToken: isOrphanToken,
        formatMergedOrphan: formatMergedOrphan,
        _repairTruncatedJson: _repairTruncatedJson
    };
}
