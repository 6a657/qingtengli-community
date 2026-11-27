/* 青藤里社区互助服务站（示范站点）· 站点脚本 | 骨架在 HTML，内容在 content.js | 异常不白屏、不做假计数、不留死按钮 */
(function () {
  'use strict';
  const FALLBACK = {
    meta: { orgName: '青藤里社区互助服务站', orgBadge: '示范站点', brandMark: '青' },
    contact: {
  phone: { display: '0571-8888 0000', tel: '057188800000' },
  duty: { hours: '周一至周五 09:00–11:30 / 周六 14:00–17:00' },
  address: { body: '青藤里 3 号楼东侧 1 层' }
    }
  };
  let C = window.CONTENT, degraded = false;
  if (!C || typeof C !== 'object' || !C.meta || !C.contact) { C = FALLBACK; degraded = true; }
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const tpl = (s, m) => String(s || '').replace(/\{(\w+)\}/g, (x, k) => (m[k] == null ? '' : String(m[k])));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const pad = n => (n < 10 ? '0' + n : '' + n);
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const parseDate = iso => {
    if (!iso) return null;
    const d = new Date(String(iso).length <= 10 ? iso + 'T00:00' : iso);
    return isNaN(d.getTime()) ? null : d;
  };
  const fmtDay = d => (d ? (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日' : '');
  const fmtDateTime = iso => {
    const d = parseDate(iso);
    return d ? fmtDay(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : '';
  };
  const relDay = d => {
    if (!d) return '';
    const now = new Date();
    const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) -
  new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    return diff === 0 ? '今天' : diff === 1 ? '明天' : diff === 2 ? '后天'
  : (diff > 2 && diff < 7) ? WEEK[d.getDay()] : fmtDay(d);
  };
  const dayWord = d => {
    const r = relDay(d);
    return /^(今天|明天|后天|周[一二三四五六日])$/.test(r) ? r : fmtDay(d);
  };
  const whenText = n => {
    const d = parseDate(n.time && n.time.date), r = (n.time && n.time.timeRange) || '';
    return d ? dayWord(d) + (r ? ' ' + r : '') : r;
  };
  const deadlineText = n => {
    const d = parseDate(n.time && n.time.deadline);
    if (!d) return '';
    if (d.getTime() < Date.now()) return '已到截止时间';
    return dayWord(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' 前';
  };
  const activeNotices = () => (C.notices || [])
    .filter(n => { const e = parseDate(n.expiresAt); return !e || e.getTime() > Date.now(); })
    .sort((a, b) => (!!b.pinned - !!a.pinned) || ((parseDate(b.publishedAt) || 0) - (parseDate(a.publishedAt) || 0)));
  const openNeeds = () => (C.needs || []).filter(n => n.status === 'open');
  const needById = id => (C.needs || []).find(n => n.id === id) || null;
  const filterById = id => ((C.ui && C.ui.filters) || []).find(f => f.id === id) || null;
  const catLabel = cat => {
    const f = ((C.ui && C.ui.filters) || []).find(x => (x.categories || []).indexOf(cat) > -1);
    return f ? f.label : cat;
  };
  const countOf = f => {
    if (!f || f.isNotice) return 0;
    const cats = f.categories || [];
    return cats.length ? openNeeds().filter(n => cats.indexOf(n.category) > -1).length : openNeeds().length;
  };
  const artOf = n => 'art-' + (((C.ui && C.ui.artByCategory) || {})[n.category] || 1);
  const statusText = n => {
    const ui = C.ui.detailPage || {}, p = n.people || { needed: 0, claimed: 0 };
    return p.claimed
  ? tpl(ui.statusOpen, { claimed: p.claimed, needed: p.needed })
  : tpl(ui.statusNone, { needed: p.needed });
  };
  const noticeTag = n => {
    const hit = ((C.ui && C.ui.noticeTags) || []).find(x => String(n.title || '').indexOf(x.match) > -1);
    return hit ? hit.label : (((C.ui && C.ui.noticeTagFallback) || {})[n.level] || '');
  };
  const expiresText = n => {
    const d = parseDate(n.expiresAt);
    if (!d) return '';
    const m = ((n.title || '') + ' ' + (n.body || '')).match(/(\d{1,2}:\d{2})\s*[–\-~—]\s*(\d{1,2}:\d{2})/);
    return dayWord(d) + ' ' + (m ? m[1] + '–' + m[2] : pad(d.getHours()) + ':' + pad(d.getMinutes()));
  };
  const telHref = () => 'tel:' + String(((C.contact || {}).phone || {}).tel || '').replace(/[^\d+]/g, '');
  const phoneDisplay = () => ((C.contact || {}).phone || {}).display || '';
  /* 该页的占位节点填字 / 填结构：mk(root, 前缀) 返回一对助手 */
  const mk = (root, p) => [
    (k, v) => $$('[data-' + p + '="' + k + '"]', root).forEach(el => { el.textContent = v; }),
    (k, v) => $$('[data-' + p + '="' + k + '"]', root).forEach(el => { el.innerHTML = v; })
  ];
  function fillShell(root) {
    const ct = C.contact || {}, f = C.ui.footer || {};
    const t = (sel, v) => $$(sel, root).forEach(el => { el.textContent = v; });
    t('[data-org-name]', C.meta.orgName);
    t('[data-org-badge]', C.meta.orgBadge);
    t('[data-brand-mark]', C.meta.brandMark || '青');
    t('[data-footer-name]', C.meta.orgName + '（' + C.meta.orgBadge + '）');
    t('[data-footer-demo]', f.demo || '');
    t('[data-footer-addr]', (ct.address || {}).body || '');
    t('[data-footer-hours]', (ct.duty || {}).hours || '');
    t('[data-footer-legal]', (f.copyright || '') + ' · ' + (C.meta.publisherNote || ''));
    $$('[data-tel]', root).forEach(el => {
      el.setAttribute('href', telHref());
      el.textContent = phoneDisplay() + (el.hasAttribute('data-tel-demo') ? '（示意）' : '');
    });
    $$('[data-tab]', root).forEach(el => {
      if (el.getAttribute('data-tab') === document.body.getAttribute('data-page')) el.setAttribute('aria-current', 'page');
    });
  }
  function fallbackBlock() {
    const ct = C.contact || {};
    return '<div class="degraded-banner" role="alert"><strong>内容没能完整加载。</strong><br>' +
  '通知和需求暂时显示不出来，但不影响你找到人：值班电话 ' +
  '<a href="' + telHref() + '">' + esc(phoneDisplay()) + '</a>（示意），值班时间 ' +
  esc((ct.duty || {}).hours) + '。<br>也可以直接到 ' + esc((ct.address || {}).body) + ' 找值班员。</div>';
  }
  const reqCard = n => '<li><a class="req-card" href="./detail.html?id=' + esc(n.id) + '">' +
    '<div class="thumb ' + artOf(n) + '" role="img" aria-label="' +
    esc(catLabel(n.category) + '需求的占位图：' + n.title) + '">' +
    '<div class="thumb-fill"><span class="thumb-label">' + esc(catLabel(n.category)) + '</span></div></div>' +
    '<div class="req-body"><h3 class="req-title">' + esc(n.title) + '</h3>' +
    '<p class="req-meta"><span>' + esc((n.location || {}).building) + '</span>' +
    '<span class="sep" aria-hidden="true">·</span><span>' + esc(whenText(n)) + '</span></p>' +
    '<span class="req-status ' + ((n.people && n.people.claimed) ? 'is-part' : 'is-open') + '">' +
    esc(statusText(n)) + '</span></div></a></li>';
  const miniCard = n => '<li><a class="mini-card" href="./detail.html?id=' + esc(n.id) + '">' +
    '<span class="mini-thumb ' + artOf(n) + '" aria-hidden="true">' + esc(catLabel(n.category)) + '</span><span>' +
    '<span class="mini-title">' + esc(n.title) + '</span><span class="mini-meta">' +
    esc((n.location || {}).building) + ' · ' + esc(whenText(n)) + ' · ' + esc(statusText(n)) +
    '</span></span></a></li>';
  /* 通知卡：收起态 = 类型标签 + 标题 + 一行摘要 + 脚注（含展开按钮）。
     body 与 shortText 收进展开区 —— 标题已写清时间与范围，不再重复三遍。
     展开按钮放在脚注行内：既保住 48px 触达高度，又不额外占一行。 */
  const noticeHtml = n => {
    const tag = noticeTag(n);
    const openId = 'n-body-' + esc(n.id);
    const hasMore = !!(n.body || n.shortText);
    /* 收起态摘要：影响范围是老人最关心的，没有 scope 就退化为到期时间 */
    const brief = n.scope ? '影响范围：' + n.scope : C.ui.noticeTimePrefix + expiresText(n);

    /* 展开区：正文 + 大字简版（shortText 是提案里 AI 生成简版的落地位，移进这里而不是删掉） */
    const more = !hasMore ? '' :
      '<div class="notice-more" id="' + openId + '" hidden>' +
        (n.body ? '<p class="notice-body">' + esc(n.body) + '</p>' : '') +
        (n.shortText ? '<p class="notice-body"><strong>' + esc(C.ui.home.noticeShort) + '</strong>' +
          esc(n.shortText) + '</p>' : '') +
      '</div>';

    const toggle = !hasMore ? '' :
      '<button type="button" class="notice-toggle" aria-expanded="false" aria-controls="' + openId + '">' +
        '<span class="notice-toggle-label">' + esc(C.ui.home.noticeDetails) + '</span>' +
        '<span class="notice-toggle-glyph" aria-hidden="true">＋</span>' +
      '</button>';

    return '<article class="notice' + (n.level === 'info' ? ' notice--info' : '') + '" id="' + esc(n.id) + '">' +
      '<div class="notice-head">' + (tag ? '<span class="notice-tag">' + esc(tag) + '</span>' : '') +
        '<h3 class="notice-title">' + esc(n.title) + '</h3>' +
      '</div>' +
      '<p class="notice-brief">' + esc(brief) + '</p>' + more +
      '<div class="notice-foot">' +
        '<span class="notice-meta">' + esc(C.ui.noticeTimePrefix) +
          '<strong>' + esc(expiresText(n)) + '</strong></span>' +
        toggle +
        '<span class="notice-meta">' + esc(fmtDateTime(n.publishedAt)) + '</span>' +
      '</div></article>';
  };
  function renderIndex(root) {
    const h = C.ui.home, notices = activeNotices(), needs = openNeeds(), cards = needs.slice(0, 6);
    const set = (key, val) => $$('[data-h="' + key + '"]', root).forEach(el => { el.textContent = val; });
    const html = (key, val) => $$('[data-h="' + key + '"]', root).forEach(el => { el.innerHTML = val; });
    set('eyebrow', h.eyebrow); set('title', h.title); set('lead', h.lead);
    set('primaryBtn', h.primaryBtn); set('secondaryBtn', h.secondaryBtn);
    set('noticeTitle', h.noticeTitle); set('noticeCount', notices.length + ' 条');
    set('needsTitle', h.needsTitle); set('postTitle', h.postTitle); set('postBody', h.postBody);
    set('postLink', h.postLink);
    html('tags', (C.categories || []).map(c => {
  const cats = c.categories || (c.category ? [c.category] : []);
  const n = needs.filter(x => cats.indexOf(x.category) > -1).length;
  return '<li><a class="tag" href="./needs.html?cat=' + esc(c.id) + '">' + esc(c.label) +
     ' <span class="tag-count">' + n + '</span></a></li>';
    }).join(''));
    html('notices', notices.length ? notices.map(noticeHtml).join('')
  : '<p class="section-note">' + esc(h.noticeEmpty) + '</p>');
    html('needsMore', needs.length
  ? '<a class="link-more" href="./needs.html">' + esc(tpl(h.needsMore, { n: needs.length })) + '</a>' : '');
    html('needCards', cards.length
  ? '<ul class="card-grid">' + cards.map(reqCard).join('') + '</ul>' +
     '<div class="u-mt5"><a class="btn btn-secondary btn-block" href="./needs.html">' +
     esc(tpl(h.needsAllBtn, { n: needs.length })) + '</a></div>'
  : '<div class="empty-state" role="status"><div class="empty-mark" aria-hidden="true">✦</div>' +
     '<p class="empty-title">' + esc(h.emptyTitle) + '</p>' +
     '<p class="empty-body">' + esc(h.emptyBody) + '</p>' +
     '<div class="empty-actions"><a class="btn btn-primary" href="./contact.html">' +
     esc(C.ui.needsPage.emptyHome) + '</a></div></div>');

    /* 通知展开/收起：真按钮（<button> 原生支持 Enter/Space），aria-expanded 同步 */
    const noticeBox = $('[data-h="notices"]', root);
    if (noticeBox) {
      noticeBox.addEventListener('click', ev => {
        const btn = ev.target.closest ? ev.target.closest('.notice-toggle') : null;
        if (!btn) return;

        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        const isOpen = btn.getAttribute('aria-expanded') === 'true';

        /* 状态与可访问性属性一起翻转，不留下"看着展开、读屏还是收起"的错位 */
        btn.setAttribute('aria-expanded', String(!isOpen));
        if (panel) panel.hidden = isOpen;

        /* 按钮文字跟着变，让用户知道再点一下会发生什么 */
        const label = btn.querySelector('.notice-toggle-label');
        if (label) label.textContent = isOpen ? C.ui.home.noticeDetails : C.ui.home.noticeCollapse;
        const glyph = btn.querySelector('.notice-toggle-glyph');
        if (glyph) glyph.textContent = isOpen ? '＋' : '－';
      });
    }
  }
  function renderNeeds(root, params) {
    const ui = C.ui.needsPage, all = openNeeds();
    const selected = params.cat && filterById(params.cat) ? params.cat : 'all';
    const [set] = mk(root, 'n');
    set('title', ui.title); set('lead', ui.lead); set('postTitle', ui.postTitle);
    set('postBody', ui.postBody); set('postBtn', ui.postBtn);
    set('emptyTitle', ui.emptyTitle); set('emptyBody', ui.emptyBody); set('emptyHome', ui.emptyHome);
    $$('[data-n="postHref"]', root).forEach(el => el.setAttribute('href', ui.postHref));
    const bar = $('[data-n="chips"]', root);
    bar.innerHTML = ((C.ui && C.ui.filters) || []).map(f => '<button type="button" class="chip" data-f="' +
  esc(f.id) + '" aria-pressed="' + (f.id === selected) + '">' + esc(f.label) +
  ' <span class="count">' + countOf(f) + '</span></button>').join('');
    const grid = $('[data-n="grid"]', root), empty = $('[data-n="empty"]', root), counter = $('[data-n="count"]', root);
    function apply(id) {
  const f = filterById(id) || filterById('all'), cats = f.categories || [];
  const list = f.isNotice ? [] : cats.length ? all.filter(n => cats.indexOf(n.category) > -1) : all;
  grid.innerHTML = list.map(reqCard).join('');
  grid.hidden = !list.length;
  empty.hidden = !!list.length;
  counter.innerHTML = esc(tpl(list.length && list.length !== all.length ? ui.resultOne : ui.resultAll, { n: list.length }));
  $$('.chip', bar).forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === f.id)));
    }
    bar.addEventListener('click', ev => {
  const chip = ev.target.closest ? ev.target.closest('.chip') : null;
  if (chip) apply(chip.getAttribute('data-f'));
    });
    $('[data-n="reset"]', root).addEventListener('click', () => apply('all'));
    apply(selected);
  }
  function renderDetail(root, params) {
    const ui = C.ui.detailPage, need = params.id ? needById(params.id) : null;
    const [set, html] = mk(root, 'd');
    if (!need) {
      root.querySelector('main').innerHTML =
        '<div class="empty-state" style="margin:var(--space-4)" role="status">' +
        '<div class="empty-mark" aria-hidden="true">?</div>' +
        '<p class="empty-title">' + esc(ui.missingTitle) + '</p>' +
        '<p class="empty-body">' + esc(ui.missingBody) + '</p>' +
        '<div class="empty-actions"><a class="btn btn-primary" href="./needs.html">' +
        esc(ui.missingList) + '</a><a class="btn btn-secondary" href="./index.html">' +
        esc(ui.missingHome) + '</a></div></div>';
      return;
    }
    const p = need.people || { needed: 0, claimed: 0 };
    const pct = p.needed ? Math.min(100, Math.round((p.claimed / p.needed) * 100)) : 0;
    set('appbarTitle', catLabel(need.category));
    set('mediaLabel', catLabel(need.category) + ' · ' + ((need.location || {}).building || ''));
    set('typeTag', catLabel(need.category));
    set('title', need.title);
    set('postedMeta', ui.postedPrefix + ' ' + fmtDateTime(need.updatedAt) + ' · ' + ui.organizedBy + ' · ' + statusText(need));
    set('claimedNum', p.claimed || 0);
    set('claimedSub', '已登记 / 需 ' + p.needed + ' 人');
    set('barLabel', '已登记 ' + (p.claimed || 0) + ' 人，共需 ' + p.needed + ' 人');
    set('progressNote', statusText(need) + ' · ' + deadlineText(need));
    set('countsNote', ui.countsNote);
    set('factWhat', need.desc);
    set('factWhen', whenText(need) + '（' + deadlineText(need) + '）');
    set('factWhere', (need.location || {}).detail || (need.location || {}).building || '');
    set('factWho', p.claimed ? tpl(ui.factPeopleFmt, {
      needed: p.needed, claimed: p.claimed,
      left: Math.max(0, (p.needed || 0) - (p.claimed || 0))
    })
  : tpl(ui.factPeopleNone, { needed: p.needed }));
    set('tipTitle', ui.tipTitle); set('tipBody', ui.tipBody);
    $$('[data-d="bar"]', root).forEach(el => { el.style.width = pct + '%'; });
    $$('.hero-media', root).forEach(el => { el.className = 'hero-media ' + artOf(need); });
    $$('[data-d="checklistBlock"]', root).forEach(el => { el.hidden = !(need.checklist && need.checklist.length); });
    html('checklist', (need.checklist || []).map(s => '<li><span class="box" aria-hidden="true"></span>' +
  '<span>' + esc(s) + '</span></li>').join(''));
    $$('[data-d="storyBlock"]', root).forEach(el => { el.hidden = !need.story; });
    set('story', need.story || '');
    const claim = $('[data-d="claim"]', root);
    if (need.status !== 'open') {
  claim.innerHTML = '<h2>这条需求已经不需要人了</h2>' +
     '<p class="closed-note">可能已经有人接了，或者时间已经过去。看看别的需求，一样是搭把手。</p>' +
     '<a class="btn btn-primary btn-block" href="./needs.html">看还有什么能帮的</a>';
  claim.classList.add('closed-panel');
  claim.classList.remove('claim');
    } else {
  set('claimTitle', ui.claimTitle); set('claimLead', ui.claimLead);
  set('claimCall', tpl(ui.claimCallBtn, { phone: phoneDisplay() }));
  set('claimPhoneNote', ui.claimPhoneNote); set('claimNote', (C.form || {}).note);
  set('claimAltNote', ui.claimAltNote); set('claimAltLink', ui.claimAltLink);
  $$('[data-d="claimCall"]', root).forEach(el => el.setAttribute('href', telHref()));
    }
    const same = openNeeds().filter(n => n.id !== need.id && n.category === need.category).slice(0, 3);
    const fallback = same.length ? same : openNeeds().filter(n => n.id !== need.id).slice(0, 2);
    $$('[data-d="related"]', root).forEach(el => { el.hidden = !fallback.length; });
    html('relatedList', fallback.map(miniCard).join(''));
  }
  function renderAbout(root) {
    const o = C.org || {};
    const [set, html] = mk(root, 'a');
    set('title', o.title); set('lead', o.lead);
    set('whatTitle', o.what.title); set('whatBody', o.what.body);
    set('honestyTitle', o.honesty.title); set('honestyBody', o.honesty.body);
    set('maintainTitle', o.maintain.title); set('maintainBody', o.maintain.body); set('maintainPeople', o.maintain.people);
    set('updateTitle', o.update.title); set('updateBody', o.update.body); set('updateNote', o.update.note);
    set('scopeTitle', o.scope.title); set('participateTitle', o.participate.title);
    set('gapsTitle', o.gaps.title); set('gapsNote', o.gaps.note);
    set('postTitle', o.howToPost.title); set('postNote', o.howToPost.note);
    const ol = list => list.map((s, i) => '<li><span class="dot" aria-hidden="true">' + (i + 1) +
  '</span><span>' + esc(s) + '</span></li>').join('');
    html('updateSteps', ol(o.update.steps));
    html('postSteps', ol(o.howToPost.steps));
    html('scopes', o.scope.items.map(s => '<li><span class="dot" aria-hidden="true">·</span><span><strong>' +
  esc(s.name) + '</strong> —— ' + esc(s.desc) + '</span></li>').join(''));
    html('participate', o.participate.items.map(s => '<div class="role-block"><p class="role-name">' +
  esc(s.role) + '：</p><p>' + esc(s.text) + '</p></div>').join(''));
    html('gaps', o.gaps.items.map(s => '<li><span class="dot" aria-hidden="true">—</span><span>' +
  esc(s) + '</span></li>').join(''));
  }
  function renderContact(root) {
    const ct = C.contact || {};
    const [set, html] = mk(root, 'c');
    set('title', ct.title); set('lead', ct.lead);
    set('dutyTitle', ct.duty.title); set('dutyHours', ct.duty.hours); set('dutyNote', ct.duty.note);
    set('phoneTitle', ct.phone.title); set('phoneDemo', ct.phone.demoNote); set('phoneTips', ct.phone.tips);
    set('addrTitle', ct.address.title); set('addrBody', ct.address.body); set('addrRoute', ct.address.route);
    set('qrTitle', ct.qr.title); set('qrLabel', ct.qr.label); set('qrDemo', ct.qr.demoNote);
    set('qrNote', ct.qr.note); set('qrTip', ct.qr.tip);
    set('faqTitle', ct.faq.title);
    set('noAnswerTitle', ct.noAnswer.title); set('noAnswerBody', ct.noAnswer.body);
    $$('[data-c="phone"]', root).forEach(el => { el.setAttribute('href', telHref()); el.textContent = ct.phone.display; });
    $$('[data-c="qrBox"]', root).forEach(el => { el.setAttribute('aria-label', ct.qr.label + '，' + ct.qr.demoNote); });
    html('faq', (ct.faq.items || []).map(f => '<details class="faq-item"><summary>' + esc(f.q) +
  '</summary><p class="faq-a">' + esc(f.a) + '</p></details>').join(''));
  }
  function readParams() {
    const out = {};
    String(location.search || '').replace(/^\?/, '').split('&').forEach(kv => {
  if (!kv) return;
  const i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
  try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); }
  catch (e) { out[k] = v; }
    });
    return out;
  }
  function boot() {
    const root = document.getElementById('page');
    if (!root) return;
    const page = document.body.getAttribute('data-page') || 'index', params = readParams();
    fillShell(root);
    if (degraded) root.insertAdjacentHTML('afterbegin', fallbackBlock());
    if (page === 'index') renderIndex(root);
    else if (page === 'needs') renderNeeds(root, params);
    else if (page === 'detail') renderDetail(root, params);
    else if (page === 'about') renderAbout(root);
    else if (page === 'contact') renderContact(root);
  }
  function safeBoot() {
    try { boot(); }
    catch (err) {
  const root = document.getElementById('page');
  if (root) root.insertAdjacentHTML('afterbegin', fallbackBlock());
  if (window.console && console.error) console.error('[app] render failed:', err);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', safeBoot);
  else safeBoot();
})();
