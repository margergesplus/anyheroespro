// Heuristic: identifiers ending in El/Val/Id that are read in a file but never declared anywhere
// (var/let/const/function/param) in that file or as a window global — the class of bug that
// produced "sbDualModeEl is not defined".
const fs = require('fs'), path = require('path');
const dir = process.argv[2];
const all = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]);
const globalDecl = new Set();
for (const [, t] of all) {
  for (const m of t.matchAll(/\b(?:var|let|const|function)\s+([A-Za-z_$][\w$]*)/g)) globalDecl.add(m[1]);
  for (const m of t.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=/g)) globalDecl.add(m[1]);
  for (const m of t.matchAll(/function\s*[\w$]*\s*\(([^)]*)\)/g)) m[1].split(',').forEach(p => globalDecl.add(p.trim().split('=')[0].trim()));
  for (const m of t.matchAll(/\(([\w$\s,]*)\)\s*=>/g)) m[1].split(',').forEach(p => globalDecl.add(p.trim()));
  for (const m of t.matchAll(/\b([A-Za-z_$][\w$]*)\s*=>/g)) globalDecl.add(m[1]);
  for (const m of t.matchAll(/catch\s*\(\s*([\w$]+)/g)) globalDecl.add(m[1]);
}
for (const [f, t] of all) {
  const stripped = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""');
  const seen = new Set();
  for (const m of stripped.matchAll(/(?<![.\w$])([a-z_$][\w$]*(?:El|Val|Id))\b(?!\s*:)/g)) {
    const id = m[1];
    if (globalDecl.has(id) || seen.has(id)) continue;
    seen.add(id);
    const line = stripped.slice(0, m.index).split('\n').length;
    console.log(`${f}:${line}: ${id}`);
  }
}
