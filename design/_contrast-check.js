// 对比度自查脚本（构建期工具，不参与站点运行）
// 用法：node design/_contrast-check.js
// 目的：不"声称"达标，而是算出来。WCAG 2.1 相对亮度公式。

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

const PAIRS = [
  ['正文 --color-text / 白卡',        '#161B18', '#FFFFFF', 4.5],
  ['正文 --color-text / 页面底',      '#161B18', '#F6F7F4', 4.5],
  ['正文 --color-text / 浅绿底',      '#161B18', '#E7F0EB', 4.5],
  ['次正文 secondary / 白卡',         '#4A544E', '#FFFFFF', 4.5],
  ['次正文 secondary / 页面底',       '#4A544E', '#F6F7F4', 4.5],
  ['次正文 secondary / 浅绿底',       '#4A544E', '#E7F0EB', 4.5],
  ['弱化 muted / 白卡',               '#5F6B64', '#FFFFFF', 4.5],
  ['弱化 muted / 页面底',             '#5F6B64', '#F6F7F4', 4.5],
  ['弱化 muted / 浅绿底',             '#5F6B64', '#E7F0EB', 4.5],
  ['主色 primary / 白卡',             '#1E6B4F', '#FFFFFF', 4.5],
  ['主色 primary / 页面底',           '#1E6B4F', '#F6F7F4', 4.5],
  ['主色 primary / 浅绿底',           '#1E6B4F', '#E7F0EB', 4.5],
  ['主色上白字',                      '#FFFFFF', '#1E6B4F', 4.5],
  ['主色上白字(按下)',                '#FFFFFF', '#14503B', 4.5],
  ['强调 accent / 浅陶底',            '#A9500A', '#FBF0E4', 4.5],
  ['强调深 / 浅陶底',                 '#8A3F07', '#FBF0E4', 4.5],
  ['强调 accent / 白卡',              '#A9500A', '#FFFFFF', 4.5],
  ['强调上白字',                      '#FFFFFF', '#A9500A', 4.5],
  ['警示 alert / 警示底',             '#9B1C10', '#FBEAE7', 4.5],
  ['警示 alert / 白卡',               '#9B1C10', '#FFFFFF', 4.5],
  ['警示上白字',                      '#FFFFFF', '#9B1C10', 4.5],
  ['边框 border-strong / 白(非文本 3:1)', '#78857E', '#FFFFFF', 3.0],
  ['边框 border-strong / 页面底(非文本)',  '#78857E', '#F6F7F4', 3.0],
  ['深底页脚 白字 / 深底',            '#FFFFFF', '#14503B', 4.5],
  ['深底页脚 白字80 / 深底',          '#D6E4DC', '#14503B', 4.5],
  ['占位图品绿1上白字',               '#FFFFFF', '#3F7F63', 4.5],
  ['占位图浅绿2上深字',               '#161B18', '#A8C3B3', 4.5],
  ['占位图品陶3上白字',               '#FFFFFF', '#8F5F2E', 4.5],
  ['占位图品4上白字',                 '#FFFFFF', '#55635B', 4.5],
  /* mock 里实际用到的组合（含浅色状态底），逐一核对 */
  ['muted / 警示浅底',                '#5F6B64', '#FBEAE7', 4.5],
  ['muted / 陶浅底',                  '#5F6B64', '#FBF0E4', 4.5],
  ['muted / 分区底 bg-alt',           '#5F6B64', '#EDF2EE', 4.5],
  ['正文 / 分区底 bg-alt',            '#161B18', '#EDF2EE', 4.5],
  ['次正文 / 分区底 bg-alt',          '#4A544E', '#EDF2EE', 4.5],
  ['主色 / 分区底 bg-alt',            '#1E6B4F', '#EDF2EE', 4.5],
  ['弱化 / 白卡(卡片地点行)',         '#5F6B64', '#FFFFFF', 4.5],
  ['主色深 / 浅绿底(选中标签)',       '#14503B', '#E7F0EB', 4.5],
];

let fail = 0;
console.log('对比度自查（WCAG 2.1）— 通过门槛已写在最后一列\n');
for (const [label, fg, bg, min] of PAIRS) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) fail++;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${r.toFixed(2)}:1  (需 ≥${min})  ${label}  ${fg} on ${bg}`
  );
}
console.log(`\n结论：${PAIRS.length} 组，失败 ${fail} 组。`);
process.exit(fail === 0 ? 0 : 1);
