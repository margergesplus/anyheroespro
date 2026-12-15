// Lists identifiers used in lines ADDED since a git revision that are not declared anywhere in plugin/js
// (and are not well-known browser/Node globals). Usage: node scripts/check-new-identifiers.cjs <rev>
const { execSync } = require('child_process');
const fs = require('fs'), path = require('path');
const rev = process.argv[2] || 'HEAD~1';
const diff = execSync(`git diff ${rev} -U0 -- plugin/js plugin-src/js`, { encoding: 'utf8', maxBuffer: 64 << 20 });
const added = diff.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).map(l => l.slice(1)).join('\n');
const dir = 'plugin/js';
const decl = new Set();
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const t = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of t.matchAll(/\b(?:var|let|const|function|class)\s+([A-Za-z_$][\w$]*)/g)) decl.add(m[1]);
  for (const m of t.matchAll(/\b(?:var|let|const)\s*\{([^}]*)\}/g)) m[1].split(',').forEach(p => decl.add(p.split(':').pop().trim()));
  for (const m of t.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) decl.add(m[1]);
  for (const m of t.matchAll(/function\s*[\w$]*\s*\(([^)]*)\)/g)) m[1].split(',').forEach(p => decl.add(p.trim().split('=')[0].trim()));
  for (const m of t.matchAll(/\(([\w$\s,]*)\)\s*=>/g)) m[1].split(',').forEach(p => decl.add(p.trim()));
  for (const m of t.matchAll(/\b([A-Za-z_$][\w$]*)\s*=>/g)) decl.add(m[1]);
  for (const m of t.matchAll(/catch\s*\(\s*([\w$]+)/g)) decl.add(m[1]);
}
const GLOBALS = new Set(('window document console JSON Math Date Number String Boolean Array Object Promise Error RegExp Set Map WeakMap ' +
  'parseInt parseFloat isNaN isFinite setTimeout clearTimeout setInterval clearInterval requestAnimationFrame Buffer process require ' +
  'module exports __dirname localStorage sessionStorage navigator location alert confirm prompt fetch URL encodeURIComponent ' +
  'decodeURIComponent encodeURI decodeURI CustomEvent Event AbortController FileReader Blob Image performance Intl Symbol Infinity NaN ' +
  'undefined null true false this arguments new typeof instanceof delete void in of if else for while do return break continue switch ' +
  'case default try catch finally throw function var let const async await class extends super yield CSInterface CSEvent SystemPath ' +
  'cep_node cep jQuery $ TextDecoder TextEncoder Uint8Array Float32Array Int16Array ArrayBuffer DataView getComputedStyle ' +
  'MutationObserver ResizeObserver IntersectionObserver HTMLElement Node NodeList XMLHttpRequest WebSocket Audio AudioContext ' +
  'OfflineAudioContext structuredClone queueMicrotask globalThis escape unescape btoa atob Reflect Proxy BigInt').split(/\s+/));
const code = added.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
  .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""').replace(/\/(?![*/])(?:\\.|\[[^\]\n]*\]|[^/\n\\])+\/[gimsuy]*/g, '""');
const out = new Set();
for (const m of code.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)(?![\w$])(?!\s*:(?!:))/g)) {
  const id = m[1];
  if (decl.has(id) || GLOBALS.has(id) || /^\d/.test(id)) continue;
  out.add(id);
}
console.log(out.size ? [...out].sort().join('\n') : '(none)');
