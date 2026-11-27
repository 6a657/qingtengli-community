// 用 jsdom 从公网 URL 抓取页面并在真实 DOM 里执行 content.js + app.js，
// 验证「子路径部署后脚本能否正常渲染」——不属于站点产物。
// 用法: node docs/_deploy-dom-check.js   （需 jsdom，见 docs/04-deploy-log.md 说明）
const https = require('https');
const path = require('path');

let JSDOM, VirtualConsole, requestInterceptor;
try {
  ({ JSDOM, VirtualConsole, requestInterceptor } = require(path.join(process.env.TEMP, 'jsdomenv', 'node_modules', 'jsdom')));
} catch (e) {
  console.log('SKIP: jsdom 不可用 ->', e.message);
  process.exit(2);
}

const BASE = 'https://6a657.github.io/qingtengli-community/';
const PAGES = [
  ['index.html', 'index', '.hero h1'],
  ['needs.html', 'needs', 'h1'],
  ['detail.html?id=req-001', 'detail', 'h1'],
  ['about.html', 'about', 'h1'],
  ['contact.html', 'contact', 'h1'],
];

function loadPage(rel) {
  return new Promise((resolve) => {
    const url = BASE + rel;
    const log = [];
    const vc = new VirtualConsole();
    const errors = [];
    vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
    vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

    JSDOM.fromURL(url, {
      runScripts: 'dangerously',
      resources: {
        interceptors: [
          requestInterceptor((request) => {
            log.push(request.url);
          }),
        ],
      },
      pretendToBeVisual: true,
      virtualConsole: vc,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1',
    }).then((dom) => {
      setTimeout(() => {
        const w = dom.window;
        const d = w.document;
        const info = {
          url,
          title: d.title,
          lang: d.documentElement.getAttribute('lang'),
          contentGlobal: typeof w.CONTENT !== 'undefined',
          degraded: w.degraded === true,
          styleSheets: d.styleSheets.length,
          bodyTextLen: (d.body.textContent || '').replace(/\s+/g, ' ').trim().length,
          bodyText: (d.body.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 260),
          h1: (d.querySelector('h1') || {}).textContent || '',
          tabCount: d.querySelectorAll('.tabbar .tab').length,
          renderedNodes: d.querySelectorAll('[data-h], [data-c]').length,
          telHref: (d.querySelector('[data-tel]') || { getAttribute: () => '' }).getAttribute('href'),
          emptyDataSlots: [...d.querySelectorAll('[data-h]')].filter((e) => !e.textContent.trim() && !e.children.length).length,
          loadedResources: log.filter((u) => u.startsWith('https://6a657.github.io')),
          errors,
        };
        resolve({ info, dom });
      }, 3000);
    }).catch((e) => resolve({ info: { url, fatal: e.message, errors: [] }, dom: null }));
  });
}

(async () => {
  console.log('DOM 渲染实测（jsdom，从公网拉取 HTML + 真实执行 content.js / app.js）');
  console.log('base =', BASE, '\n');
  let allOk = true;
  for (const [rel, name] of PAGES) {
    const { info } = await loadPage(rel);
    if (info.fatal) { console.log(`FAIL ${name}: ${info.fatal}`); allOk = false; continue; }
    const assetsOk = ['assets/tokens.css', 'assets/app.css', 'assets/app.js', 'content.js'].every((a) =>
      info.loadedResources.some((u) => u.endsWith(a)));
    const ok = info.contentGlobal && info.styleSheets >= 2 && info.bodyTextLen > 200 && assetsOk && info.errors.length === 0;
    if (!ok) allOk = false;
    console.log(`--- ${name} (${rel})  => ${ok ? 'PASS' : 'FAIL'}`);
    console.log(`    title      : ${info.title}`);
    console.log(`    lang       : ${info.lang}`);
    console.log(`    window.CONTENT 注入 : ${info.contentGlobal}`);
    console.log(`    降级模式 degraded   : ${info.degraded}`);
    console.log(`    已应用样式表数      : ${info.styleSheets}`);
    console.log(`    数据绑定节点数      : ${info.renderedNodes}`);
    console.log(`    空数据槽(应为0)     : ${info.emptyDataSlots}`);
    console.log(`    底部导航 tab 数     : ${info.tabCount}`);
    console.log(`    tel: 链接           : ${info.telHref}`);
    console.log(`    正文长度            : ${info.bodyTextLen}`);
    console.log(`    正文节选            : ${info.bodyText.slice(0, 120)}`);
    console.log(`    子资源(同源)        : ${info.loadedResources.map((u) => u.replace(BASE, '')).join(', ')}`);
    console.log(`    页面脚本错误        : ${info.errors.length ? info.errors.join(' | ') : '无'}`);
    console.log('');
  }
  console.log(allOk ? '=== 五页 DOM 渲染全部 PASS ===' : '=== 存在 FAIL，见上 ===');
  process.exitCode = allOk ? 0 : 1;
})();
