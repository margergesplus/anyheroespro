import { mkdir, appendFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { config, mailConfigured } from './config.js';
import { escapeHtml } from './lib.js';

let transport = null;
async function getTransport() {
  if (transport) return transport;
  const nodemailer = (await import('nodemailer')).default;
  transport = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465,
    auth: { user: config.mail.user, pass: config.mail.pass },
  });
  return transport;
}

/** Deliver a validated contact message. Uses Workspace SMTP when configured, otherwise a local JSONL inbox. */
export async function deliverContact(msg, meta) {
  const record = { ...msg, receivedAt: new Date().toISOString(), ip: meta.ip, ua: meta.ua };
  if (!mailConfigured()) {
    await mkdir(dirname(config.inboxFile), { recursive: true });
    await appendFile(config.inboxFile, JSON.stringify(record) + '\n', 'utf8');
    return { channel: 'inbox' };
  }
  const t = await getTransport();
  const subject = `[anyheroespro · ${msg.topic}] ${msg.name}`;
  await t.sendMail({
    from: config.mail.from,
    to: config.mail.to,
    replyTo: `${msg.name} <${msg.email}>`,
    subject,
    text: `${msg.message}\n\n— ${msg.name} <${msg.email}> · ${record.receivedAt} · lang=${msg.lang}`,
    html: `<div style="font-family:Inter,Arial,sans-serif;color:#111">
      <h2 style="margin:0 0 8px">${escapeHtml(subject)}</h2>
      <p style="white-space:pre-wrap;line-height:1.6" dir="auto">${escapeHtml(msg.message)}</p>
      <hr><small>${escapeHtml(msg.name)} &lt;${escapeHtml(msg.email)}&gt; · ${record.receivedAt}</small></div>`,
  });
  return { channel: 'smtp' };
}
