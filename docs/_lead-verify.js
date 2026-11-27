const fs = require('fs');
const src = fs.readFileSync('site/content.js', 'utf8');
const sandbox = {};
const fn = new Function('window', src + '; return window.CONTENT;');
const C = fn(sandbox);

console.log('=== categories（首页分类入口）===');
C.categories.forEach(c => console.log('  ' + c.id + ' | ' + c.label + ' | 覆盖: ' + JSON.stringify(c.categories)));

console.log('=== needs 分类分布 ===');
const d = {};
C.needs.forEach(n => { d[n.category] = (d[n.category] || 0) + 1; });
console.log('  ' + JSON.stringify(d));

console.log('=== 死按钮残留检查 ===');
const app = fs.readFileSync('site/assets/app.js', 'utf8');
let dirty = false;
['btn-textsize', 'sort-btn'].forEach(k => {
  const hit = app.includes(k);
  if (hit) dirty = true;
  console.log('  ' + k + ' : ' + (hit ? '残留!' : '0 处'));
});
console.log('  结论: ' + (dirty ? '有残留' : '无死按钮残留'));

console.log('=== 通知数据 ===');
C.notices.forEach(n => console.log('  ' + n.level + ' | ' + n.title + ' | 范围: ' + n.scope + ' | 过期: ' + (n.expiresAt || '无')));

console.log('=== 需求状态分布 ===');
const s = {};
C.needs.forEach(n => { s[n.status] = (s[n.status] || 0) + 1; });
console.log('  ' + JSON.stringify(s));

console.log('=== 联系方式 ===');
console.log('  电话: ' + C.contact.phone);
console.log('  值班: ' + C.contact.hours);
console.log('  地址: ' + C.contact.address);

console.log('=== 是否还留隐私告知文案（应为 0）===');
const all = fs.readFileSync('site/content.js', 'utf8') + app;
['30 天后删除', '30天后删除', '同意以上说明', '隐私'].forEach(k => {
  console.log('  「' + k + '」: ' + (all.includes(k) ? '仍在!' : '0 处'));
});
