#!/usr/bin/env node
// Fails if user-facing plugin chrome still says "Bebo". Internal attribution in docs/ and NOTICE is allowed.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const targets = ['plugin/index.html', 'plugin/CSXS', 'plugin/css'].map(p => join(ROOT, p)).filter(existsSync);
const exts = new Set(['.html', '.css', '.xml']);
const hits = [];

function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) return readdirSync(p).forEach(f => walk(join(p, f)));
  if (!exts.has(extname(p))) return;
  readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
    // visible text between tags, titles, placeholders, menu names
    if (/>[^<]*\bBebo\b[^<]*</i.test(line) || /(title|placeholder|aria-label|<Menu>)[^>]*\bBebo\b/i.test(line)) {
      hits.push(`${p.slice(ROOT.length)}:${i + 1}: ${line.trim().slice(0, 140)}`);
    }
  });
}
targets.forEach(walk);
if (hits.length) {
  console.error(`Found ${hits.length} user-facing "Bebo" strings:\n` + hits.slice(0, 50).join('\n'));
  process.exit(1);
}
console.log(`branding ok (${targets.length ? targets.length + ' targets scanned' : 'no plugin chrome yet'})`);
