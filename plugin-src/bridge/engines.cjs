'use strict';
// Read-only status of the background MCP connectors. Never writes, deletes or claims anything.
const fs = require('fs'), path = require('path');
const FRESH_MS = 10000;
function read(dir, kind) {
  if (!dir || typeof dir !== 'string') return {state:'missing', dir:dir || '', kind};
  if (!path.isAbsolute(dir)) return {state:'invalid', dir, kind};
  let stat, value;
  const file = path.join(dir, 'bridge-heartbeat.json');
  try { stat = fs.lstatSync(file); }
  catch (e) { return {state: e.code === 'ENOENT' ? 'missing' : 'invalid', dir, kind}; }
  try {
    if (!stat.isFile() || stat.size > 4096) throw Error('size');
    value = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!value || typeof value !== 'object') throw Error('shape');
  } catch (_) { return {state:'invalid', dir, kind}; }
  let time, running;
  if (kind === 'v130') { time = Number(value.t) || stat.mtimeMs; running = value.started === true; }
  else { time = stat.mtimeMs; running = value.state === 'running'; }
  if (Date.now() - time > FRESH_MS) return {state:'stale', dir, kind};
  return {state: running ? 'live' : 'stopped', dir, kind};
}
function list(config) {
  const out = [];
  if (config && config.directory) out.push(read(config.directory, 'v133'));
  if (config && config.legacyDirectory) out.push(read(config.legacyDirectory, 'v130'));
  return out;
}
module.exports = {read, list, FRESH_MS};
