// Central configuration — every value comes from the environment. No secrets live in the repo.
const env = process.env;

export const config = {
  port: Number(env.PORT || 8080),
  host: env.HOST || '0.0.0.0',
  siteDir: env.SITE_DIR || new URL('../../website/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  allowedOrigins: (env.ALLOWED_ORIGINS || 'https://margergesplus.com,https://www.margergesplus.com,https://margergesplus.github.io,http://localhost:8080')
    .split(',').map(s => s.trim()).filter(Boolean),
  github: {
    repo: env.GITHUB_REPO || 'margergesplus/anyheroespro',
    token: env.GITHUB_TOKEN || '', // optional, raises rate limit
    cacheMs: Number(env.GITHUB_CACHE_MS || 10 * 60 * 1000),
  },
  mail: {
    to: env.CONTACT_TO || 'anyheroespro@margergesplus.com',
    from: env.SMTP_FROM || 'anyheroespro <anyheroespro@margergesplus.com>',
    // Google Workspace SMTP relay: smtp.gmail.com:465 with an App Password for the mailbox.
    host: env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(env.SMTP_PORT || 465),
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
  },
  inboxFile: env.INBOX_FILE || 'data/inbox.jsonl', // fallback store when SMTP is not configured
  rateLimit: { windowMs: 10 * 60 * 1000, max: Number(env.CONTACT_MAX_PER_WINDOW || 5) },
};

export const mailConfigured = () => Boolean(config.mail.user && config.mail.pass);
