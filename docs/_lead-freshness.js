const fs = require('fs');
const src = fs.readFileSync('site/content.js', 'utf8');
const C = new Function('window', src + ';return window.CONTENT;')({});

function parseDate(s) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

const dates = [
  ['今天', '2026-11-27T18:00'],
  ['D3 走查日', '2026-11-29T10:00'],
  ['D4 打磨日', '2026-11-30T10:00'],
  ['D5 提交日', '2026-12-01T10:00'],
  ['D5 答辩后', '2026-12-02T10:00'],
];

console.log('通知总数: ' + C.notices.length + ' ｜ 需求总数: ' + C.needs.length);
console.log('');
console.log('时间点'.padEnd(14) + '可见通知'.padEnd(10) + '可见需求(open)'.padEnd(14) + '已截止需求');
console.log('-'.repeat(58));

dates.forEach(([label, iso]) => {
  const now = new Date(iso).getTime();
  const notices = C.notices.filter(n => {
    const e = parseDate(n.expiresAt);
    return !e || e.getTime() > now;
  });
  const open = C.needs.filter(n => n.status === 'open');
  const expiredDeadline = open.filter(n => {
    const d = parseDate(n.time && n.time.deadline);
    return d && d.getTime() < now;
  });
  console.log(
    label.padEnd(14) +
    (notices.length + ' 条').padEnd(10) +
    (open.length + ' 条').padEnd(14) +
    expiredDeadline.length + ' 条'
  );
});

console.log('');
console.log('=== 每条需求的截止时间 ===');
C.needs.forEach(n => {
  console.log('  ' + n.id + ' | ' + (n.time.date || '') + ' ' + (n.time.deadline || '') + ' | ' + n.title.slice(0, 24));
});
