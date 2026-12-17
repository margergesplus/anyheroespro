'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {isPrivate} = require('./chat-director.cjs');

const validId = id => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);
const defaultTitle = 'New chat';
// Shared by stores in the panel process. A nested write or delete invalidates staged data.
const generations = new Map();
let lastOrder = 0;
function nextGeneration(file) {
  const generation = (generations.get(file) || 0) + 1;
  generations.set(file, generation);
  return generation;
}
function touch(c) {
  lastOrder = Math.max(Date.now(), lastOrder + 1, (c.sortOrder || 0) + 1);
  c.updatedAt = c.sortOrder = lastOrder;
}

function clean(value, limit = 20000) {
  if (typeof value !== 'string') throw new TypeError('Expected chat text');
  // Keep surrounding text for individual keys. For paths with spaces or credentials
  // with ambiguous boundaries, fail closed on the affected line instead.
  if (isPrivate(value)) {
    value = value.replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gi, '[removed]');
    if (/(?:[:=]|\bBearer)[ \t]*\r?\n/i.test(value)) return '[removed]';
    value = value.split(/\r?\n/).map(line => {
      if (!isPrivate(line)) return line;
      const redacted = line.replace(/(?:AIza|fal_sk_|sk-|ghp_|github_pat_)\S+/gi,
        token => isPrivate(token) ? '[removed]' : token);
      return isPrivate(redacted) ? '[removed]' : redacted;
    }).join('\n');
    if (isPrivate(value)) value = '[removed]';
  }
  return value.slice(0, limit).replace(/[\ud800-\udbff]$/, '');
}
function titleOf(content) {
  const first = content.trim().match(/^[^.!?؟。！？\r\n]*[.!?؟。！？]?/u);
  return clean(first[0], 60).trim() || defaultTitle;
}
function safeMessage(input, id, timestamp) {
  if (!validId(id) || !Number.isFinite(timestamp) || !['user','assistant'].includes(input.role)) {
    throw new TypeError('Invalid chat message');
  }
  const message = {id, role:input.role, content:clean(input.content), timestamp};
  if (Array.isArray(input.toolEvents)) {
    message.toolEvents = input.toolEvents.filter(event => event && typeof event.toolId === 'string').map(event => {
      const safe = {toolId:clean(event.toolId, 160)};
      if (typeof event.status === 'string') safe.status = clean(event.status, 80);
      if (typeof event.ok === 'boolean') safe.ok = event.ok;
      if (typeof event.errorCode === 'string') safe.errorCode = clean(event.errorCode, 120);
      return safe;
    });
  }
  return message;
}
function decode(text, id) {
  const c = JSON.parse(text);
  if (!c || c.id !== id || !Array.isArray(c.messages) || !Number.isFinite(c.createdAt) ||
      !Number.isFinite(c.updatedAt) || !Number.isSafeInteger(c.sortOrder)) return null;
  // Whitelist on read too: unknown fields from an imported or old file must not be
  // published again when a later turn is appended.
  const conv = {id, title:clean(c.title,60), createdAt:c.createdAt, updatedAt:c.updatedAt, sortOrder:c.sortOrder,
    messages:c.messages.map(m => safeMessage(m, m.id, m.timestamp))};
  if (typeof c.sequenceId === 'string') conv.sequenceId = clean(c.sequenceId, 256);
  if (typeof c.contextSummary === 'string' && Number.isSafeInteger(c.contextSummaryMessageCount) &&
      c.contextSummaryMessageCount >= 0 && c.contextSummaryMessageCount <= c.messages.length) {
    conv.contextSummary = clean(c.contextSummary);
    conv.contextSummaryMessageCount = c.contextSummaryMessageCount;
  }
  return conv;
}

function createStore({directory = path.join(os.homedir(), '.anyheroespro', 'chats')} = {}) {
  const root = path.resolve(directory);
  const filename = id => path.join(root, id + '.json');
  function load(id) {
    if (!validId(id)) return null;
    try {
      const file = filename(id);
      if (!fs.lstatSync(file).isFile()) return null;
      return decode(fs.readFileSync(file,'utf8'), id);
    } catch (error) {
      if (error.code === 'ENOENT' || error instanceof SyntaxError || error instanceof TypeError) return null;
      throw error;
    }
  }
  function list() {
    let entries;
    try { entries = fs.readdirSync(root, {withFileTypes:true}); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
    const result = [];
    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
      const c = load(entry.name.slice(0,-5));
      if (!c) continue;
      const {id, title, updatedAt, sortOrder, messages} = c;
      result.push({id, title, updatedAt, sortOrder, messageCount:messages.length,
        lastMessage:messages.length ? messages[messages.length-1].content : ''});
    }
    return result.sort((a,b) => b.sortOrder - a.sortOrder);
  }
  function publish(c, generation) {
    const file = filename(c.id);
    const tmp = file + '.' + crypto.randomUUID() + '.tmp';
    let staged = false;
    try {
      const fd = fs.openSync(tmp, 'wx', 0o600);
      staged = true;
      try { fs.writeFileSync(fd, JSON.stringify(c), 'utf8'); }
      finally { fs.closeSync(fd); }
      if (generations.get(file) !== generation) return load(c.id);
      fs.renameSync(tmp,file);
      staged = false;
      return c;
    } finally {
      if (staged) fs.unlinkSync(tmp);
    }
  }
  function create(title = '') {
    fs.mkdirSync(root,{recursive:true,mode:0o700});
    const c = {id:crypto.randomUUID(), title:clean(title,60).trim() || defaultTitle, messages:[]};
    touch(c);
    c.createdAt = c.updatedAt;
    return publish(c,nextGeneration(filename(c.id)));
  }
  function update(id, change) {
    if (!validId(id)) return null;
    const generation = nextGeneration(filename(id));
    const c = load(id);
    if (!c || change(c) === false) return c;
    return publish(c, generation);
  }
  function append(id, msg, options = {}) {
    return update(id, c => {
      const message = safeMessage(msg, crypto.randomUUID(), Date.now());
      if (message.role === 'user' && c.title === defaultTitle && !c.messages.some(m => m.role === 'user')) {
        c.title = titleOf(message.content);
      }
      const sequenceId = options.sequenceId ?? msg.sequenceId;
      if (typeof sequenceId === 'string') c.sequenceId = clean(sequenceId,256);
      c.messages.push(message);
      touch(c);
    });
  }
  function rename(id, title) {
    return update(id, c => {
      c.title = clean(title,60).trim() || defaultTitle;
      touch(c);
    });
  }
  function remove(id) {
    if (!validId(id) || !load(id)) return false;
    const file = filename(id);
    nextGeneration(file);
    fs.unlinkSync(file);
    return true;
  }
  function setSummary(id, summary, count) {
    return update(id, c => {
      if (!Number.isSafeInteger(count) || count <= (c.contextSummaryMessageCount || 0) || count > c.messages.length) return false;
      const text = clean(summary).trim();
      if (!text) return false;
      c.contextSummary = text;
      c.contextSummaryMessageCount = count;
    });
  }
  return {list, create, load, append, rename, remove, setSummary};
}
function needsSummary(conv) {
  const length = conv.messages.length;
  return length >= 6 && length - (conv.contextSummaryMessageCount || 0) >= 6;
}
function historyFor(conv, n = 8) {
  const messages = n > 0 ? conv.messages.slice(-n) : [];
  return {summary:conv.contextSummary || '', messages:messages.map(({role,content}) => ({role,content}))};
}
module.exports = {createStore, needsSummary, historyFor};
