// 链接实测：把线上每页里的所有 href/src 解析成绝对 URL 并真实请求，确认无 404。
// 不属于站点产物。用法: node docs/_deploy-link-check.js
const https = require('https');

const BASE = 'https://6a657.github.io/qingtengli-community/';
const PAGES = ['index.html', 'needs.html', 'detail.html?id=req-001', 'about.html', 'contact.html'];

function fetchAll(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 30000, headers: { 'User-Agent': 'link-check/1.0' } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
        res.resume();
        return resolve(fetchAll(new URL(res.headers.location, url).toString(), redirects + 1));
      }
      let body = '';
      res.on('data', (c) => (body += c.toString('utf8')));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

(async () => {
  const seen = new Map(); // url -> status
  const problems = [];
  const checked = [];

  for (const p of PAGES) {
    const pageUrl = BASE + p;
    const { status, body } = await fetchAll(pageUrl);
    if (status !== 200) { problems.push(`${pageUrl} => ${status}`); continue; }

    const refs = [...body.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    const uniq = [...new Set(refs)];
    console.log(`\n--- ${p}  发现 ${uniq.length} 个引用`);
    for (const ref of uniq) {
      if (/^(tel:|mailto:|#|javascript:)/.test(ref)) {
        console.log(`    SKIP  ${ref}  (非 HTTP 链接，电话/锚点类)`);
        checked.push({ page: p, ref, status: 'skip' });
        continue;
      }
      const abs = new URL(ref, pageUrl).toString();
      if (!abs.startsWith('https://6a657.github.io/qingtengli-community/')) {
        console.log(`    OUT   ${abs}  (站外链接，不判定)`);
        checked.push({ page: p, ref, status: 'external' });
        continue;
      }
      if (!seen.has(abs)) {
        try {
          const r = await fetchAll(abs);
          seen.set(abs, r.status);
        } catch (e) {
          seen.set(abs, 'ERR:' + e.message);
        }
      }
      const st = seen.get(abs);
      const ok = st === 200;
      if (!ok) problems.push(`${p} -> ${abs} => ${st}`);
      console.log(`    ${ok ? 'PASS' : 'FAIL'}  ${String(st).padEnd(4)} ${ref}  ->  ${abs.replace(BASE, '/')}`);
      checked.push({ page: p, ref, abs, status: st });
    }
  }

  console.log('\n================ 链接实测汇总 ================');
  console.log(`独立 URL 请求数: ${seen.size}`);
  [...seen.entries()].forEach(([u, s]) => console.log(`  ${String(s).padEnd(4)} ${u}`));
  console.log(`\n问题数: ${problems.length}`);
  problems.forEach((x) => console.log('  FAIL ' + x));
  process.exitCode = problems.length === 0 ? 0 : 1;
})();
