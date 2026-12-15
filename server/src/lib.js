// Small, dependency-free helpers: validation, rate limiting, TTL cache, JSON responses.

export function sendJson(res, status, body, headers = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(data);
}

export async function readJsonBody(req, limit = 32 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('Payload too large'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('Invalid JSON'), { status: 400 });
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const TOPICS = new Set(['support', 'feature', 'bug', 'business', 'press', 'other']);

/** Validate a contact submission. Returns { ok, errors, value }. */
export function validateContact(input = {}) {
  const errors = {};
  const clean = s => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim() : '');
  const value = {
    name: clean(input.name).slice(0, 120),
    email: clean(input.email).slice(0, 200),
    topic: TOPICS.has(input.topic) ? input.topic : 'other',
    message: clean(input.message).slice(0, 5000),
    lang: input.lang === 'ar' ? 'ar' : 'en',
  };
  if (value.name.length < 2) errors.name = 'name_required';
  if (!EMAIL_RE.test(value.email)) errors.email = 'email_invalid';
  if (value.message.length < 10) errors.message = 'message_too_short';
  // Honeypot: real users never fill the hidden "website" field.
  if (clean(input.website)) errors.bot = 'rejected';
  return { ok: Object.keys(errors).length === 0, errors, value };
}

/** Fixed-window in-memory limiter keyed by client id. */
export function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  return function check(key, now = Date.now()) {
    const entry = hits.get(key);
    if (!entry || now - entry.start >= windowMs) {
      hits.set(key, { start: now, count: 1 });
      return { allowed: true, remaining: max - 1 };
    }
    entry.count += 1;
    if (hits.size > 10_000) for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
    return { allowed: entry.count <= max, remaining: Math.max(0, max - entry.count), retryAfterMs: windowMs - (now - entry.start) };
  };
}

/** Memoize an async producer for ttlMs; on failure serve the last good value. */
export function cached(producer, ttlMs) {
  let value, at = 0, inflight = null;
  return async function get(now = Date.now()) {
    if (value !== undefined && now - at < ttlMs) return value;
    if (!inflight) {
      inflight = producer()
        .then(v => { value = v; at = Date.now(); return v; })
        .catch(err => { if (value !== undefined) return value; throw err; })
        .finally(() => { inflight = null; });
    }
    return inflight;
  };
}

export function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket.remoteAddress || 'unknown';
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
