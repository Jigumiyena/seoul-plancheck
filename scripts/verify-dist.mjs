#!/usr/bin/env node
// Deploy-readiness gate for the static dist/ that is uploaded to AWS Amplify Gen 3 (Basic, zip upload).
// Runs on plain Node (no dependencies):
//   node scripts/verify-dist.mjs                       # check ./dist before upload
//   node scripts/verify-dist.mjs --live https://seoul-plancheck.amplify.app
//                                                      # check the deployed site after the upload
// What it checks comes from the aws-amplify skill (core-routes.md / core-app.md) and
// docs/deploy-readiness.md: hashed same-origin assets only, CSP + referrer meta present
// (the amplify.app CDN adds HSTS + X-Content-Type-Options but no CSP), a version marker so a
// redeploy can be confirmed, no source maps / env files, and a genuine 404 for unknown paths.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  if (hit) return hit.slice(name.length + 3);
  const i = args.indexOf(`--${name}`);
  if (i >= 0 && args[i + 1] && !args[i + 1].startsWith('--')) return args[i + 1];
  return def;
};
const distDir = arg('dist', new URL('../dist', import.meta.url).pathname);
const live = arg('live', null);
const expectVersion = arg('expect-version', null);

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function auditHtml(html, { label, version }) {
  const metas = [...html.matchAll(/<meta\s+[^>]*>/gi)].map((m) => m[0]);
  const cspMeta = metas.find((m) => /http-equiv=["']Content-Security-Policy["']/i.test(m));
  const cspMatch = cspMeta ? cspMeta.match(/content="([^"]*)"|content='([^']*)'/i) : null;
  const csp = cspMatch ? decodeEntities(cspMatch[1] ?? cspMatch[2] ?? '') : '';
  check(`${label}: CSP meta present`, Boolean(cspMeta));
  check(`${label}: CSP default-src 'self' + script-src 'self'`, /default-src 'self'/.test(csp) && /script-src 'self'/.test(csp), csp.slice(0, 80) + '…');
  check(`${label}: CSP has no frame-ancestors (ignored in meta)`, !/frame-ancestors/.test(csp));
  check(`${label}: CSP has no unsafe-eval`, !/unsafe-eval/.test(csp));
  check(`${label}: referrer meta present`, /<meta\s+name=["']referrer["']\s+content=["']strict-origin-when-cross-origin["']/i.test(html));
  check(`${label}: color-scheme meta present`, /<meta\s+name=["']color-scheme["']/i.test(html));
  const ver = (html.match(/<meta\s+name=["']app-version["']\s+content=["']([^"']+)["']/i) || [])[1] || '';
  check(`${label}: app-version meta = ${version}`, ver === version, `found "${ver}"`);
  check(`${label}: single #root mount`, (html.match(/id=["']root["']/g) || []).length === 1);
  check(`${label}: no /src/ dev entry`, !/["']\/src\//.test(html));
  const external = [...html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)["']/gi)].map((m) => m[1]);
  check(`${label}: no external script/style/font origins in HTML`, external.length === 0, external.join(', '));
  const assets = [...html.matchAll(/(?:src|href)=["'](\/[^"'#?]+)["']/gi)].map((m) => m[1]);
  return { assets: [...new Set(assets)], csp, version: ver };
}

if (!live) {
  // ---------- local dist/ (before upload) ----------
  check('dist/index.html exists', existsSync(join(distDir, 'index.html')), distDir);
  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const { assets } = auditHtml(html, { label: 'dist', version: pkg.version });
  for (const a of assets) check(`dist asset exists ${a}`, existsSync(join(distDir, a)));
  const hashed = assets.filter((a) => a.startsWith('/assets/'));
  check('dist hashed assets under /assets/', hashed.length >= 2, hashed.join(', '));
  check('dist hashed asset names carry a content hash', hashed.every((a) => /-[A-Za-z0-9_-]{8,}\.(js|css)$/.test(a)));

  const files = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else files.push(p);
    }
  })(distDir);
  const rel = files.map((f) => relative(distDir, f));
  check('dist has no source maps', !rel.some((f) => f.endsWith('.map')));
  check('dist has no .env / secret files', !rel.some((f) => /(^|\/)\.env|\.secrets|\.pem$|\.p12$/.test(f)));
  check('dist has no TypeScript source files', !rel.some((f) => /\.(ts|tsx)$/.test(f)));
  check('dist favicon.svg present', rel.includes('favicon.svg'));
  const total = files.reduce((s, f) => s + statSync(f).size, 0);
  check('dist file count / size', rel.length <= 12 && total < 1_500_000, `${rel.length} files, ${total.toLocaleString('en-US')} B`);
  console.log('dist files:', rel.sort().join(', '));
} else {
  // ---------- live site (after upload) ----------
  const base = live.replace(/\/$/, '');
  const version = expectVersion || pkg.version;
  const root = await fetch(`${base}/`, { redirect: 'manual' });
  const html = await root.text();
  check('live GET / → 200', root.status === 200, `HTTP ${root.status}`);
  let cspHeader = root.headers.get('content-security-policy');
  if (!cspHeader) cspHeader = '';
  check('live route-level CSP header absent (CDN adds none)', cspHeader === '');
  check('live CDN adds Strict-Transport-Security', /max-age=\d+/.test(root.headers.get('strict-transport-security') || ''), root.headers.get('strict-transport-security') || '');
  check('live CDN adds X-Content-Type-Options: nosniff', root.headers.get('x-content-type-options') === 'nosniff');
  check('live response has no X-Powered-By / Server leak', !root.headers.get('x-powered-by') && root.headers.get('server') === 'CloudFront', root.headers.get('server') || '');
  const { assets, version: foundVersion } = auditHtml(html, { label: 'live', version });
  for (const a of assets) {
    const r = await fetch(`${base}${a}`);
    check(`live asset ${a} → 200`, r.status === 200, `HTTP ${r.status}, ${r.headers.get('content-length') || '?'} B, cache-control: ${r.headers.get('cache-control') || '—'}`);
  }
  const unknown = await fetch(`${base}/this-path-does-not-exist-${Date.now()}`, { redirect: 'manual' });
  const unknownType = unknown.headers.get('content-type') || '';
  check('live unknown path → genuine 404 (not a soft 200)', unknown.status === 404 && unknownType.startsWith('text/plain'), `HTTP ${unknown.status} ${unknownType}`);
  const missingAsset = await fetch(`${base}/assets/does-not-exist-${Date.now()}.js`, { redirect: 'manual' });
  check('live missing asset → 404', missingAsset.status === 404, `HTTP ${missingAsset.status}`);
  // A #plan= deep link is a fragment: the server only ever sees "/" — the hash is never sent.
  const shared = await fetch(`${base}/#plan=test`, { redirect: 'manual' });
  check('live /#plan=... → 200 (hash stays client-side, no rewrite needed)', shared.status === 200, `HTTP ${shared.status}`);
  check('live app-version matches package.json', foundVersion === version, `${foundVersion}`);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.error('FAILED:', failed.map((f) => f.name).join(' | '));
  process.exit(1);
}
