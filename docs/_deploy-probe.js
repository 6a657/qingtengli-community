// 上线实测脚本（不属于站点产物）：实际发 HTTPS 请求，打印状态码
// 用法: node docs/_deploy-probe.js
const https = require('https');

const BASE = 'https://6a657.github.io/qingtengli-community/';
const PATHS = [
  ['', '首页(目录形式)'],
  ['index.html', '首页'],
  ['needs.html', '需求列表'],
  ['detail.html?id=req-001', '需求详情(id=req-001)'],
  ['detail.html?id=req-002', '需求详情(id=req-002)'],
  ['about.html', '机构介绍'],
  ['contact.html', '联系我们'],
  ['assets/app.css', '主样式'],
  ['assets/app.js', '主脚本'],
  ['assets/tokens.css', '设计变量'],
  ['assets/favicon.svg', 'favicon'],
  ['assets/og-image.png', 'og:image 分享图'],
  ['assets/qr-placeholder.svg', '二维码占位图'],
  ['content.js', '内容数据'],
  ['robots.txt', 'robots'],
  ['sitemap.xml', 'sitemap'],
  ['__not_exist__.html', '不存在的页面(应 404)'],
];

function get(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 40000, headers: { 'User-Agent': 'deploy-probe/1.0' } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
        res.resume();
        return resolve(get(new URL(res.headers.location, url).toString(), redirects + 1));
      }
      let size = 0;
      let head = '';
      res.on('data', (c) => {
        size += c.length;
        if (head.length < 20000) head += c.toString('utf8');
      });
      res.on('end', () => resolve({ status: res.statusCode, size, type: res.headers['content-type'] || '', head, url }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

(async () => {
  console.log('BASE =', BASE);
  console.log('time  =', new Date().toISOString());
  console.log('');
  const rows = [];
  let fail = 0;
  for (const [p, label] of PATHS) {
    const url = BASE + p;
    try {
      const r = await get(url);
      const expect404 = p.startsWith('__not_exist__');
      const ok = expect404 ? r.status === 404 : r.status === 200;
      if (!ok) fail++;
      rows.push({ ok, status: r.status, size: r.size, label, path: p || '/', type: r.type, head: r.head });
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${String(r.status).padEnd(4)} ${String(r.size).padStart(8)}  ${label.padEnd(22)} /${p}  [${r.type}]`);
    } catch (e) {
      fail++;
      rows.push({ ok: false, status: 'ERR', size: 0, label, path: p || '/', type: '', head: '' });
      console.log(`FAIL  ERR        -  ${label.padEnd(22)} /${p}  ${e.message}`);
    }
  }
  console.log('');
  console.log(fail === 0 ? 'ALL PASS ✔' : `${fail} 项失败 ✘`);

  // 内容抽查：确认返回的是真站点而不是错误页
  const idx = rows.find((r) => r.path === 'index.html');
  if (idx && idx.head) {
    const checks = [
      ['首页含 app.css 引用', idx.head.includes('./assets/app.css')],
      ['首页含 app.js 引用', idx.head.includes('./assets/app.js')],
      ['首页含 content.js 引用', idx.head.includes('./content.js')],
      ['og:image 为绝对 URL', /og:image" content="https:\/\/6a657\.github\.io\/qingtengli-community\/assets\/og-image\.png"/.test(idx.head)],
      ['og:url 已填真实地址', idx.head.includes('og:url') && idx.head.includes('/qingtengli-community/index.html')],
      ['html lang=zh-CN', idx.head.includes('lang="zh-CN"')],
      ['theme-color 存在', idx.head.includes('theme-color')],
    ];
    console.log('');
    console.log('=== 首页内容抽查 ===');
    checks.forEach(([n, v]) => console.log(`${v ? 'PASS' : 'FAIL'}  ${n}`));
  }

  const sm = rows.find((r) => r.path === 'sitemap.xml');
  if (sm && sm.head) {
    console.log('');
    console.log('=== sitemap / robots 抽查 ===');
    console.log(`${sm.head.includes('example.org') ? 'FAIL' : 'PASS'}  sitemap 无 example.org`);
    const urls = (sm.head.match(/<loc>[^<]+<\/loc>/g) || []).map((s) => s.replace(/<\/?loc>/g, ''));
    console.log(`${urls.length === 5 ? 'PASS' : 'FAIL'}  sitemap 收录 ${urls.length} 条: ${urls.join(' | ')}`);
    const rb = rows.find((r) => r.path === 'robots.txt');
    console.log(`${rb && !rb.head.includes('example.org') && rb.head.includes('qingtengli-community/sitemap.xml') ? 'PASS' : 'FAIL'}  robots.txt 指向真实 sitemap`);
  }

  process.exitCode = fail === 0 ? 0 : 1;
})();
