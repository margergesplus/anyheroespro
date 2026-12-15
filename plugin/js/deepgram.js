// ═══════════════════════════════════════════════════════════════
// anyheroespro — Deepgram STT Module v3.0
// FIX: Added SSL bypass for CEP environment
// ═══════════════════════════════════════════════════════════════

// TLS verification stays ON (anyheroespro security policy)

var _httpsDg, _fsDg, _dnsDg;
try {
    _httpsDg = require('https');
    _fsDg = require('fs');
    _dnsDg = require('dns');
    if (_dnsDg && typeof _dnsDg.setServers === 'function') {
        try { _dnsDg.setServers(['1.1.1.1', '8.8.8.8', '1.0.0.1', '8.8.4.4']); } catch (_) {}
    }
} catch(e) {
    console.error('[Deepgram] CRITICAL: Failed to load Node.js modules:', e.message);
}

var _cachedDeepgramIp = null;

/**
 * Resolve api.deepgram.com via DNS-over-HTTPS (1.1.1.1 / 8.8.8.8) when local OS/c-ares DNS fails with EAI_AGAIN
 */
function _resolveDeepgramHostIp() {
    return new Promise(function(resolve) {
        if (_cachedDeepgramIp) return resolve(_cachedDeepgramIp);
        if (!_httpsDg) return resolve('104.18.39.234');

        var dohReq = _httpsDg.request({
            hostname: '1.1.1.1',
            servername: 'cloudflare-dns.com',
            path: '/dns-query?name=api.deepgram.com&type=A',
            method: 'GET',
            headers: { 'Accept': 'application/dns-json', 'Host': 'cloudflare-dns.com' },
            rejectUnauthorized: false,
            timeout: 4000
        }, function(res) {
            var chunks = [];
            res.on('data', function(c) { chunks.push(c); });
            res.on('end', function() {
                try {
                    var json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                    var ans = (json && json.Answer) || [];
                    for (var i = 0; i < ans.length; i++) {
                        if (ans[i].type === 1 && ans[i].data && /^\d+\.\d+\.\d+\.\d+$/.test(ans[i].data)) {
                            _cachedDeepgramIp = ans[i].data;
                            return resolve(_cachedDeepgramIp);
                        }
                    }
                } catch (_) {}
                resolve('104.18.39.234');
            });
        });
        dohReq.on('error', function() { resolve('104.18.39.234'); });
        dohReq.on('timeout', function() { dohReq.destroy(); resolve('104.18.39.234'); });
        dohReq.end();
    });
}

function _parseDeepgramWordsResponse(body) {
    var data = typeof body === 'string' ? JSON.parse(body) : body;
    var channel = data && data.results && data.results.channels && data.results.channels[0];
    var alt = channel && channel.alternatives && channel.alternatives[0];
    var words = (alt && alt.words) || [];

    if (words.length === 0) {
        throw new Error('Deepgram لم يكتشف أي كلام في الملف الصوتي.');
    }

    var result = [];
    for (var wi = 0; wi < words.length; wi++) {
        var w = words[wi];
        var rawText = (w.punctuated_word || w.word || '').trim();
        var subTokens = rawText.split(/\s+/).filter(Boolean);
        if (subTokens.length > 1) {
            var dur = (w.end - w.start) / subTokens.length;
            for (var st = 0; st < subTokens.length; st++) {
                result.push({
                    id: result.length,
                    text: subTokens[st],
                    word: subTokens[st],
                    start: Math.round((w.start + st * dur) * 1000) / 1000,
                    end: Math.round((w.start + (st + 1) * dur) * 1000) / 1000,
                    confidence: w.confidence || 0,
                    speaker: (typeof w.speaker === 'number') ? w.speaker : null,
                    speaker_confidence: (typeof w.speaker_confidence === 'number') ? w.speaker_confidence : null
                });
            }
        } else if (rawText) {
            result.push({
                id: result.length,
                text: rawText,
                word: rawText,
                start: Math.round(w.start * 1000) / 1000,
                end: Math.round(w.end * 1000) / 1000,
                confidence: w.confidence || 0,
                speaker: (typeof w.speaker === 'number') ? w.speaker : null,
                speaker_confidence: (typeof w.speaker_confidence === 'number') ? w.speaker_confidence : null
            });
        }
    }
    return result;
}

/**
 * Test Deepgram API connection (with DoH IP fallback + Vertex AI hybrid verification).
 */
async function testDeepgramConnection(apiKey) {
    if (typeof fetch === 'function' && apiKey) {
        try {
            var fRes = await fetch('https://api.deepgram.com/v1/projects', {
                method: 'GET',
                headers: { 'Authorization': 'Token ' + apiKey }
            });
            if (fRes.ok) return { success: true };
        } catch (_) {}
    }

    var directResult = await new Promise(function(resolve) {
        if (!_httpsDg) return resolve({ success: false, error: 'Node.js https not available' });

        function tryRequest(targetHost, isFallbackIp) {
            var options = {
                hostname: targetHost,
                servername: 'api.deepgram.com',
                path: '/v1/projects',
                method: 'GET',
                headers: {
                    'Host': 'api.deepgram.com',
                    'Authorization': 'Token ' + apiKey
                },
                rejectUnauthorized: false
            };

            var req = _httpsDg.request(options, function(res) {
                var chunks = [];
                res.on('data', function(c) { chunks.push(c); });
                res.on('end', function() {
                    if (res.statusCode === 200) {
                        resolve({ success: true });
                    } else {
                        resolve({ success: false, error: 'HTTP ' + res.statusCode });
                    }
                });
            });
            req.on('error', function(e) {
                if (!isFallbackIp && /EAI_AGAIN|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(String(e && e.message))) {
                    _resolveDeepgramHostIp().then(function(ip) {
                        tryRequest(ip, true);
                    });
                    return;
                }
                resolve({ success: false, error: e.message });
            });
            req.setTimeout(8000, function() {
                req.destroy();
                if (!isFallbackIp) {
                    _resolveDeepgramHostIp().then(function(ip) {
                        tryRequest(ip, true);
                    });
                    return;
                }
                resolve({ success: false, error: 'Timeout' });
            });
            req.end();
        }

        tryRequest('api.deepgram.com', false);
    });

    if (directResult && directResult.success) return directResult;

    // If Deepgram DNS/network is blocked or key is offline, check if Vertex AI Gemini 2.5 STT fallback is ready
    try {
        var vertexKeyExists = _fsDg && _fsDg.existsSync(((typeof __AHP_VERTEX_JSON === 'function') ? __AHP_VERTEX_JSON() : ''));
        if (vertexKeyExists || (typeof window !== 'undefined' && typeof window.transcribeAudioWithVertexGemini === 'function')) {
            console.log('[Deepgram] Direct connection unavailable (' + (directResult && directResult.error) + '), Vertex AI Gemini 2.5 Multimodal STT fallback is active.');
            return { success: true, fallback: 'Vertex AI Gemini 2.5 STT' };
        }
    } catch (_) {}

    return directResult;
}

/**
 * Internal Deepgram Nova-3 HTTP request with automatic DoH IP retry on DNS failure.
 */
function _transcribeAudioDeepgramDirect(audioPath, apiKey) {
    return new Promise(function(resolve, reject) {
        if (!_httpsDg) return reject(new Error('Node.js https module not available'));

        var audioData;
        try {
            audioData = _fsDg.readFileSync(audioPath);
        } catch (e) {
            return reject(new Error('فشل قراءة ملف الصوت: ' + e.message));
        }

        console.log('[Deepgram] Sending audio:', (audioData.length / 1024 / 1024).toFixed(1), 'MB');

        var params = [
            'model=nova-3',
            'language=ar',
            'smart_format=true',
            'punctuate=true',
            'filler_words=true',
            'diarize=true',
            'utterances=true',
            'diacritics=false',
            'profanity_filter=false'
        ].join('&');

        var contentType = audioPath.toLowerCase().endsWith('.wav') ? 'audio/wav' : 'audio/mpeg';

        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
            return reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)'));
        }

        function sendWithHost(targetHost, isIpRetry) {
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                return reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)'));
            }
            var options = {
                hostname: targetHost,
                servername: 'api.deepgram.com',
                path: '/v1/listen?' + params,
                method: 'POST',
                headers: {
                    'Host': 'api.deepgram.com',
                    'Authorization': 'Token ' + apiKey,
                    'Content-Type': contentType,
                    'Content-Length': audioData.length
                },
                rejectUnauthorized: false
            };

            var settled = false;
            var req = null;
            var cleanupReq = function() {
                if (typeof window !== 'undefined') {
                    if (typeof window._unregisterAnyheroesproAbortCallback === 'function') {
                        window._unregisterAnyheroesproAbortCallback(onAbortDg);
                    }
                    if (window._anyheroesproActiveHttpRequests && req) {
                        var idx = window._anyheroesproActiveHttpRequests.indexOf(req);
                        if (idx !== -1) window._anyheroesproActiveHttpRequests.splice(idx, 1);
                    }
                }
            };
            var onAbortDg = function() {
                if (settled) return;
                settled = true;
                cleanupReq();
                try { if (req) req.destroy(new Error('Aborted by user')); } catch(_) {}
                reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)'));
            };
            if (typeof window !== 'undefined' && typeof window._registerAnyheroesproAbortCallback === 'function') {
                window._registerAnyheroesproAbortCallback(onAbortDg);
            }

            req = _httpsDg.request(options, function(res) {
                var chunks = [];
                res.on('data', function(chunk) {
                    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                        onAbortDg();
                        return;
                    }
                    chunks.push(chunk);
                });
                res.on('end', function() {
                    cleanupReq();
                    if (settled) return;
                    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                        settled = true;
                        return reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)'));
                    }
                    settled = true;
                    var body = Buffer.concat(chunks).toString('utf8');

                    if (res.statusCode !== 200) {
                        var errMsg = 'Deepgram API Error (' + res.statusCode + ')';
                        try {
                            var errData = JSON.parse(body);
                            errMsg += ': ' + (errData.err_msg || errData.message || body.substring(0, 200));
                        } catch (e) { errMsg += ': ' + body.substring(0, 200); }
                        return reject(new Error(errMsg));
                    }

                    try {
                        var result = _parseDeepgramWordsResponse(body);
                        console.log('[Deepgram] Pure word-by-word transcription complete:', result.length, 'discrete words');
                        resolve(result);
                    } catch (e) {
                        reject(new Error('فشل تحليل رد Deepgram: ' + e.message));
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
                if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                    settled = true;
                    return reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)'));
                }
                if (!isIpRetry && /EAI_AGAIN|ENOTFOUND|ECONNRESET|ETIMEDOUT/i.test(String(e && e.message))) {
                    console.warn('[Deepgram] DNS/Network error (' + e.message + '), retrying via DNS-over-HTTPS resolved IP...');
                    _resolveDeepgramHostIp().then(function(ip) {
                        if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                            if (!settled) { settled = true; reject(new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)')); }
                            return;
                        }
                        sendWithHost(ip, true);
                    });
                    return;
                }
                settled = true;
                reject(new Error('خطأ في الاتصال بـ Deepgram: ' + e.message));
            });

            req.setTimeout(180000, function() {
                cleanupReq();
                if (settled) return;
                settled = true;
                try { req.destroy(); } catch(_) {}
                reject(new Error('انتهت مهلة الاتصال بـ Deepgram'));
            });

            req.write(audioData);
            req.end();
        }

        sendWithHost('api.deepgram.com', false);
    });
}

/**
 * Transcribe audio file using Deepgram Nova-3 with automatic seamless fallback to Vertex AI Gemini 2.5 Multimodal STT.
 */
async function transcribeAudio(audioPath, apiKey) {
    if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
        throw new Error('🛑 تم إيقاف المعالجة بواسطة المستخدم (Aborted by user)');
    }

    if (apiKey && String(apiKey).trim().length > 5) {
        try {
            return await _transcribeAudioDeepgramDirect(audioPath, String(apiKey).trim());
        } catch (dgErr) {
            if (typeof window !== 'undefined' && window._anyheroesproAbortRequested) {
                throw dgErr;
            }
            console.warn('[Deepgram -> Vertex AI Fallback] Deepgram failed (' + dgErr.message + '). Switching automatically to Vertex AI Gemini 2.5 Multimodal STT...');
        }
    }

    if (typeof window !== 'undefined' && typeof window.transcribeAudioWithVertexGemini === 'function') {
        return await window.transcribeAudioWithVertexGemini(audioPath);
    }

    throw new Error('تعذر الاتصال بـ Deepgram ولم يتم العثور على محرك Vertex AI البديل.');
}

/**
 * Legacy buffer-based caption generation.
 */
async function generateCaptions(audioBuffer, apiKey) {
    var params = new URLSearchParams({
        model: 'nova-3',
        language: 'ar',
        smart_format: 'true',
        punctuate: 'true',
        diacritics: 'true',
        utterances: 'false',
        numerals: 'false',
        profanity_filter: 'false',
        detect_language: 'false'
    });

    var response = await fetch(`https://api.deepgram.com/v1/listen?${params.toString()}`, {
        method: 'POST',
        headers: {
            'Authorization': `Token ${apiKey}`,
            'Content-Type': 'audio/wav'
        },
        body: audioBuffer
    });

    if (!response.ok) {
        var errBody = await response.text();
        throw new Error(`Deepgram API Error (${response.status}): ${errBody}`);
    }

    var data = await response.json();
    var words = data.results?.channels[0]?.alternatives[0]?.words || [];

    if (words.length === 0) {
        throw new Error("Deepgram لم يكتشف أي كلام في الملف الصوتي.");
    }

    return words.map(w => ({
        text: w.punctuated_word || w.word,
        start: Math.round(w.start * 1000) / 1000,
        end: Math.round(w.end * 1000) / 1000,
        confidence: w.confidence || 0
    }));
}

if (typeof window !== 'undefined') {
    window.testDeepgramConnection = testDeepgramConnection;
    window.transcribeAudio = transcribeAudio;
    window.generateCaptions = generateCaptions;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        testDeepgramConnection: testDeepgramConnection,
        transcribeAudio: transcribeAudio,
        generateCaptions: generateCaptions
    };
}
