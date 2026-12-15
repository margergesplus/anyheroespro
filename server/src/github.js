import { config } from './config.js';
import { cached } from './lib.js';

async function gh(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'anyheroespro-site' };
  if (config.github.token) headers.Authorization = `Bearer ${config.github.token}`;
  const res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`GitHub ${res.status} for ${path}`);
  return res.json();
}

export const getStats = cached(async () => {
  const r = await gh(`/repos/${config.github.repo}`);
  return {
    repo: r.full_name,
    url: r.html_url,
    stars: r.stargazers_count,
    forks: r.forks_count,
    watchers: r.subscribers_count,
    openIssues: r.open_issues_count,
    license: r.license?.spdx_id || null,
    updatedAt: r.pushed_at,
  };
}, config.github.cacheMs);

export const getRelease = cached(async () => {
  let r;
  try {
    r = await gh(`/repos/${config.github.repo}/releases/latest`);
  } catch {
    return { tag: null, url: `https://github.com/${config.github.repo}`, assets: [], downloads: 0 };
  }
  const assets = (r.assets || []).map(a => ({ name: a.name, size: a.size, url: a.browser_download_url, downloads: a.download_count }));
  return {
    tag: r.tag_name,
    name: r.name,
    url: r.html_url,
    publishedAt: r.published_at,
    notes: (r.body || '').slice(0, 4000),
    assets,
    downloads: assets.reduce((n, a) => n + a.downloads, 0),
  };
}, config.github.cacheMs);
