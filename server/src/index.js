import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { config, mailConfigured } from './config.js';
import { sendJson, readJsonBody, validateContact, createRateLimiter, clientIp } from './lib.js';
import { getStats, getRelease } from './github.js';
import { deliverContact } from './mailer.js';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.webm': 'video/webm', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const limiter = createRateLimiter(config.rateLimit);
const siteRoot = resolve(config.siteDir);

function cors(req) {
  const origin = req.headers.origin;
  if (origin && config.allowedOrigins.includes(origin)) {
    return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  }
  return {};
}

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = resolve(join(siteRoot, normalize(rel)));
  if (!file.startsWith(siteRoot)) return sendJson(res, 403, { error: 'forbidden' });
  try {
    let s = await stat(file);
    let target = file;
    if (s.isDirectory()) { target = join(file, 'index.html'); s = await stat(target); }
    const ext = extname(target);
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': s.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=604800',
    });
    createReadStream(target).pipe(res);
  } catch {
    const notFound = join(siteRoot, '404.html');
    try {
      const s = await stat(notFound);
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': MIME['.html'], 'Content-Length': s.size });
      createReadStream(notFound).pipe(res);
    } catch { sendJson(res, 404, { error: 'not_found' }); }
  }
}

export async function handle(req, res) {
  const url = new URL(req.url, 'http://local');
  const h = { ...SECURITY_HEADERS, ...cors(req) };
  try {
    if (req.method === 'OPTIONS') { res.writeHead(204, h); return res.end(); }
    if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true, service: 'anyheroespro', mail: mailConfigured() ? 'smtp' : 'inbox' }, h);
    if (url.pathname === '/api/stats' && req.method === 'GET') return sendJson(res, 200, await getStats(), h);
    if (url.pathname === '/api/release' && req.method === 'GET') return sendJson(res, 200, await getRelease(), h);
    if (url.pathname === '/api/contact') {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' }, h);
      const ip = clientIp(req);
      const rl = limiter(ip);
      if (!rl.allowed) return sendJson(res, 429, { error: 'rate_limited', retryAfterMs: rl.retryAfterMs }, h);
      const { ok, errors, value } = validateContact(await readJsonBody(req));
      if (!ok) return sendJson(res, errors.bot ? 200 : 422, errors.bot ? { ok: true } : { ok: false, errors }, h);
      const r = await deliverContact(value, { ip, ua: String(req.headers['user-agent'] || '').slice(0, 200) });
      return sendJson(res, 200, { ok: true, channel: r.channel }, h);
    }
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not_found' }, h);
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method_not_allowed' }, h);
    return serveStatic(req, res, url.pathname);
  } catch (err) {
    console.error('[anyheroespro]', err.message);
    return sendJson(res, err.status || 502, { error: err.status ? err.message : 'upstream_error' }, h);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  http.createServer(handle).listen(config.port, config.host, () => {
    console.log(`anyheroespro server on http://localhost:${config.port}  (site: ${siteRoot}, mail: ${mailConfigured() ? 'smtp' : 'inbox'})`);
  });
}
