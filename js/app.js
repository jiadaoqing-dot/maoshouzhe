(function () {
  'use strict';
  const L = window.Logic, ART = window.ART, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const view = $('#view'), dock = $('#dock');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  // The pixel look has its own square-dot copy of the drawings
  const svg = (k, vb = '0 0 512 512', c = '') => `<svg class="${c}" viewBox="${vb}" aria-hidden="true">${look() === 'pixel' && window.PIXART[k] || ART[k]}</svg>`;
  const icon = n => hidden() && ios.has(n) ? ios.icon(n) : svg('i_' + n, '0 0 512 512', 'i');
  const rule = () => `<svg class="rule" viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">${ART.rule}</svg>`;
  // name, colour of the page (also of the system bars), and the small picture of it in the settings
  const LOOKS = { cream: ['米白', '#f6eedc'], pink: ['浅粉', '#f9dcdc'], matcha: ['抹茶绿', '#d3dfb4'],
    night: ['夜猫', '#121830', 'radial-gradient(circle at 70% 45%,#ffc65c 0 9px,#121830 10px)'],
    journal: ['手账本', '#f7f2e6', 'linear-gradient(-30deg,#0000 42%,#e8a99a 42% 60%,#0000 60%),repeating-linear-gradient(90deg,#f7f2e6 0 9px,#d9d0bb 9px 10px)'],
    pixel: ['像素小屋', '#bfe3d0', ''],   // '': its picture is in app.css
    clean: ['清爽白', '#f3f3f0', ''] };
  const CATS = { b: '叼瓶猫', a: '纸箱猫', c: '罐装猫', d: '打勾猫', i: '橘猫', j: '布偶猫', k: '暹罗猫', l: '缅因猫', e: '饭团', f: '荷包蛋', g: '吐司', h: '草莓' };
  const isCat = () => 'abcdijkl'.includes(state.set.cat), who = () => isCat() ? '猫' : CATS[state.set.cat];
  const state = { boxes: [], items: [], set: { id: 'settings', theme: 'cream', cat: 'b', low: 7, exp: 14, cur: 'CNY' } };
  const copy = o => JSON.parse(JSON.stringify(o));
  const native = window.MaoNative;   // only inside the Android app
  const inFrame = window.top !== window;
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const android = !iOS && /Android/.test(navigator.userAgent);
  const secret = iOS ? 'native' : android ? 'material' : '';   // the hidden look of this phone: its own maker's style
  const onHome = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (iOS) document.documentElement.classList.add('ios');   // iPhone habits in app.css
  if (android) document.documentElement.classList.add('android');
  document.addEventListener('touchstart', () => {}, { passive: true });   // without a touch listener Safari never shows a button as pressed
  const look = () => secret && state.set.ios ? secret : state.set.theme;   // set.ios: the hidden look is on (either phone); the chosen one stays as it was, also in backups
  const hidden = () => look() === secret;
  const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  let dl; const downloads = () => dl || (dl = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null);

  /* ---------- small helpers ---------- */
  const boxOf = id => state.boxes.find(b => b.id === id), itemOf = id => state.items.find(x => x.id === id);
  const inBox = id => state.items.filter(x => x.boxId === id);
  const lead = () => ({ low: state.set.low, exp: state.set.exp });
  const showDate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return (y === new Date().getFullYear() ? '' : y + '年') + `${m}月${d}日`; };
  const inDays = n => n === 0 ? '今天' : n === 1 ? '明天' : n === -1 ? '昨天' : n > 0 ? `${n}天后` : `${-n}天前`;
  const daysTo = s => L.daysBetween(L.today(), s);
  const put = (...items) => DB.write(s => items.forEach(x => s.items.put(x)));
  const saveSet = () => DB.write(s => s.meta.put(state.set));
  let toastT;
  function toast(msg, ms = 2800) { const t = $('#toast'), d = $$('dialog[open]').pop(); (d || document.body).append(t); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); }, ms); }
  const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e && e.name === 'QuotaExceededError' ? '手机空间不够，没有保存成功。' : '没有保存成功，请再试一次。'); await load(); render(); } };

  const urls = new Map();
  async function photoUrl(id) {
    if (!urls.has(id)) urls.set(id, DB.get('photos', id).then(p => p && p.buf ? bytesToData(p) : '', () => ''));
    return urls.get(id);
  }
  const dropUrl = id => urls.delete(id);
  function fillPhotos(root) { for (const im of $$('img[data-photo]', root)) photoUrl(im.dataset.photo).then(u => { if (u) im.src = u; else noPhoto(im); }); }
  function noPhoto(im) { const p = im.closest('.ph'); if (p) { p.classList.add('no'); p.textContent = im.dataset.name; } }
  const ratios = new Map();   // width / height of the photos shown so far, so that drawing an item again moves nothing
  document.addEventListener('load', e => { const im = e.target, f = im.dataset && im.dataset.photo && im.closest('.fit'); if (f && im.naturalWidth) { const r = im.naturalWidth / im.naturalHeight; ratios.set(im.dataset.photo, r); f.style.setProperty('--r', r); } }, true);
  document.addEventListener('error', e => { if (e.target.dataset && e.target.dataset.photo) noPhoto(e.target); }, true);
  const photo = (x, c = '') => x.photo ? `<span class="ph ${c}"><img data-photo="${esc(x.photo)}" data-name="${esc(x.name.slice(0, 6))}" alt=""></span>` : `<span class="ph no ${c}">${esc(x.name.slice(0, 6))}</span>`;

  /* ---------- sheets ---------- */
  function sheet(title, html, setup) {
    return new Promise(done => {
      const d = document.createElement('dialog');
      d.innerHTML = `<div class="body"><div class="hd1"><h2>${esc(title)}</h2><button class="bare" data-x aria-label="关闭">${icon('close')}</button></div>${html}</div>`;
      document.body.append(d);
      let dirty = false, result, asking = false;
      d.addEventListener('input', () => { dirty = true; });
      const close = v => { result = v; dirty = false; d.close(); };
      let leaving = false;
      // slides out first; what was chosen with a button inside closes at once
      const slideAway = () => {
        if (still()) return close();
        leaving = true;
        d.animate({ transform: 'translateY(100%)' }, { duration: 200, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }).finished.then(() => close(), () => close());
      };
      const leave = async () => {
        if (leaving) return;
        if (!dirty) return slideAway();
        if (asking) return; asking = true;
        const a = await ask('刚填的内容不要了吗？', '', [['drop', '不要了'], ['', '继续填']]); asking = false;
        if (a) close();
      };
      d.addEventListener('cancel', e => { if (e.target === d && dirty) { e.preventDefault(); leave(); } });
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) leave(); });
      d.addEventListener('close', e => { if (e.target !== d) return; if ($('#toast', d)) document.body.append($('#toast')); d.remove(); done(result); setTimeout(openShare); });
      setup && setup(d, close, () => { dirty = true; });
      fillPhotos(d); d.showModal();
      if (iOS || look() === 'material') pullDown(d, leave);
      const h = $('h2', d); h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true });   // no keyboard popping up by itself
    });
  }
  // iPhone: a sheet is pulled down by its top to close it. Far enough or fast enough closes, else it goes back.
  function pullDown(d, leave) {
    const top = $('.hd1', d); let from = null, dy = 0;
    top.addEventListener('pointerdown', e => { if (from || !e.isPrimary || e.button || d.scrollTop > 0 || e.target.closest('button')) return; from = { y: e.clientY, t: e.timeStamp }; dy = 0; top.setPointerCapture(e.pointerId); });
    top.addEventListener('pointermove', e => { if (!from) return; dy = Math.max(0, e.clientY - from.y); d.style.transition = 'none'; d.style.transform = dy ? `translateY(${dy}px)` : ''; });
    const end = e => {
      if (!from) return;
      const go = e.type === 'pointerup' && (dy > 100 || dy > 30 && dy / (e.timeStamp - from.t) > .3);
      from = null; d.style.transition = '';
      if (go) leave();
      // a sheet that stays (pulled a little, or it asks first) goes back up
      d.style.transform = '';
    };
    top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
  }
  const ask = (title, text, buttons) => sheet(title, `${text ? `<p>${esc(text)}</p>` : ''}<div class="stack" style="margin-top:16px">${buttons.map(([v, t], i) => `<button class="wide ${i ? '' : 'solid'}${/^(删|清空|替换|连\d|用备份替换|不要了)/.test(t) ? ' danger' : ''}" data-v="${v}">${esc(t)}</button>`).join('')}</div>`,
    (d, close) => $$('[data-v]', d).forEach(b => b.onclick = () => close(b.dataset.v)));

  /* ---------- pages ---------- */
  const TAG = {
    buy: () => ['该买了', 1], out: () => ['用光了', 1], expired: a => [`过期${-a.days}天`, 1],
    expiring: a => [a.days ? `${a.days}天后过期` : '今天过期', 0], low: a => [a.days > 0 ? `大约${a.days}天后用完` : '差不多该用完了', 0]
  };
  const alertsOf = x => L.alerts(x, L.today(), lead());
  const tags = (x, only = () => true) => alertsOf(x).filter(a => only(a)).map(a => { const [t, on] = TAG[a.type](a); return `<span class="tag ${on ? 'on' : ''}">${t}</span>`; }).join('');
  const row = (x, where) => `<button class="card it" data-go="item-${x.id}">${photo(x)}<span><b>${esc(x.name)}</b>${where ? `<span class="soft line">${esc([boxOf(x.boxId)?.name, x.place].filter(Boolean).join('，'))}</span>` : ''}<span class="tags">${tags(x)}</span></span><span class="qty num"><span class="sr">剩</span><b>${x.qty}</b></span></button>`;
  const LINES = {
    b: ['空瓶子放着别动，我来收。', '没有空瓶子。我先闻闻快递箱。', '家里很满，我很闲。'],
    a: ['盒子归你，箱子归我。', '又买？……我是说，买得好。', '这个箱子尺寸不错。'],
    c: ['我不胖，是罐子小。', '密封保存，保质期很长。', '别拧盖子，谢谢。'],
    d: ['今天的事都办完了，尾巴为证。', '一切尽在掌握，喵。', '勾一下，心情就好。'],
    i: ['我不胖，我是橘色的。', '猫罐头放哪一格？我随便问问。', '收完这件就开饭，对吧？'],
    j: ['抱我可以，先把东西收好。', '毛有点多，盒子里分你一半。', '不着急，慢慢收，我趴会儿。'],
    k: ['我说两句啊，我再说两句。', '你怎么才来？我有好多话要讲。', '这件收哪儿？那件呢？还有那件呢？'],
    l: ['个子大，搬东西不费劲。', '大箱子交给我，小箱子也给我。', '冬天快来抱我，很暖和。'],
    e: ['捏得紧紧的，东西一件也不会掉。', '海苔是我的口袋。', '吃饱了才有力气收东西。'],
    f: ['今天也是圆圆满满的一天。', '我负责发光，你负责收好。', '别翻面，我会害羞。'],
    g: ['刚出炉，精神很好！', '早餐吃了吗？家里还有面包吗？', '黄油借你，记得还。'],
    h: ['甜的东西，要放在第一格。', '我身上的点点，都是记事的。', '收好啦，奖励你一颗草莓。']
  };
  let lineNo = 0, query = '', finding = false;
  const endFind = () => { query = ''; finding = false; };
  function found() {
    const xs = L.search(state.items, state.boxes, query), box = $('#found'), on = !!query.trim();
    box.hidden = !on; $('#rest').hidden = on;
    box.innerHTML = !on ? '' : xs.length ? `<p class="soft" role="status">找到${xs.length}件</p><div class="list">${xs.map(x => row(x, true)).join('')}</div>` : `<div class="empty">${svg('peek_' + state.set.cat)}<h2 role="status">${who()}翻遍了，没找到</h2><p class="soft">换个词试试，也可以搜盒子的名字，或者备注里写过的字。</p></div>`;
    fillPhotos(box);
  }
  function backupTip() {
    const d = L.backupDay(state.items, state.set); if (!d || d > L.today()) return '';
    return `<div class="tip" id="tip-backup"><b>${state.set.backup ? `已经${-daysTo(state.set.backup)}天没备份了` : '还没有备份过'}</b><p>东西和照片只存在这台设备里，丢了或坏了就找不回来。</p><div class="row"><button class="solid" data-act="export">${icon('down')}现在备份</button><button data-act="backupLater">过几天再说</button></div></div>`;
  }
  const homeTip = () => iOS && !onHome && !inFrame ? `<div class="tip" id="tip-home"><b>先把${who()}请到桌面，再开始用</b><p>点 Safari 的分享按钮，选“添加到主屏幕”，以后从桌面图标打开。留在这个网页里记的东西，过一阵可能会被 Safari 清掉，也不会带到桌面版里。</p></div>` : '';
  const hasDemo = () => state.items.some(x => x.demo) || state.boxes.some(b => b.demo);
  const demoTip = () => hasDemo() ? '<div class="demo tip"><p>现在放的是示例，随便点着玩。</p><button data-act="clearDemo">清空示例</button></div>' : '';
  const front = xs => xs.slice().sort((p, q) => !!q.photo - !!p.photo || q.created - p.created).slice(0, 3);   // the ones that look out of a box
  function pageHome() {
    const al = state.items.map(alertsOf).flat(), n = (...t) => al.filter(a => t.includes(a.type)).length;
    const parts = [[n('low'), '快用完'], [n('expiring'), '快过期'], [n('expired'), '已过期'], [n('buy', 'out'), '该买']].filter(p => p[0]);
    const lines = LINES[state.set.cat];
    const boxes = state.boxes.map(b => {
      const xs = inBox(b.id), show = front(xs), warn = xs.filter(x => alertsOf(x).length).length;
      return `<button class="bx" data-go="box-${b.id}" aria-label="${esc(b.name)}，${xs.length}件${warn ? `，${warn}件要留意` : ''}">${svg('bb' + b.look, '0 0 400 340')}<span class="in" data-n="${show.length}">${show.map(x => photo(x)).join('') || svg('peek_' + state.set.cat, '95 40 320 265', 'peek')}</span>${svg('bf' + b.look, '0 0 400 340')}<span class="lb"><span class="hand${b.name.length > 5 ? ' long' : ''}">${esc(b.name)}</span><span class="soft">${xs.length ? xs.length + '件' : '空的，除了' + who()}${warn ? ` <b class="tag on">${warn}件留意</b>` : ''}</span></span></button>`;
    }).join('');
    view.innerHTML = `<div class="hero"><div><div class="ttl"><h1>猫收着</h1>${state.items.length ? `<button class="bare" data-act="find" aria-label="找东西" aria-expanded="${finding}">${icon('search')}</button>` : ''}</div><p class="say" aria-live="polite">${esc(lines[lineNo % lines.length])}</p></div><button class="cat" data-act="purr" aria-label="摸摸${who()}">${svg('big_' + state.set.cat)}</button></div>${rule()}
      ${finding ? `<div class="find">${icon('search')}<input id="find" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" aria-label="找东西" placeholder="${isCat() ? '喵喵喵' : `${who()}帮你找`}，找什么？" value="${esc(query)}"><button class="bare" data-act="find" aria-label="关闭搜索">${icon('close')}</button></div>` : ''}<div id="found" hidden></div><div id="rest">
      ${homeTip()}
      ${backupTip()}
      ${demoTip()}
      ${parts.length ? `<button class="card note" data-go="remind">${icon('bell')}<span><b>${parts.map(p => `${p[0]}件${p[1]}`).join('，')}</b><span class="soft">点开看看</span></span></button>` : ''}
      ${boxes ? '' : `<div class="empty"><h2>家里还没有盒子</h2><p class="soft">先做一个，比如“浴室”或“厨房”。也可以直接点“收进来”。</p><button class="solid big" data-act="newBox">${icon('plus')}做第一个盒子</button></div>`}<div class="boxes" ${boxes ? '' : 'hidden'}>${boxes}<button class="new" data-act="newBox"><span>${icon('plus')}新盒子</span></button></div></div>`;
    if (finding) found();
  }
  const sorted = b => inBox(b.id).sort((p, q) => alertsOf(q).length - alertsOf(p).length || q.created - p.created);
  function pageBox(b) {
    const xs = sorted(b);
    view.innerHTML = `<header class="top"><button class="bare" data-act="back" aria-label="返回">${icon('back')}</button><h1>${esc(b.name)}</h1><button class="bare" data-act="editBox" data-id="${b.id}" aria-label="改名或删除盒子">${icon('pencil')}</button></header>
      ${xs.length ? `<div class="list">${xs.map(x => row(x)).join('')}</div>` : `<div class="empty">${svg('peek_' + state.set.cat)}<h2>盒子空着，${who()}先住下了</h2><p class="soft">放点东西进来，它就会让位。</p><button class="solid" data-act="add" data-box="${b.id}">${icon('plus')}放第一件东西</button></div>`}`;
  }
  const trendText = (t, cur) => !t ? '' : t.dir === 'na' ? `<span class="soft">这次的${t.why === 'cur' ? '货币' : '规格单位'}和上次不同，没法比涨跌</span>` : t.dir === 'same' ? '<span class="soft">和上次一样</span>'
    : `<span class="${t.dir === 'up' ? 'warn' : 'good'}"><b>${t.dir === 'up' ? '↑ 涨了' : '↓ 降了'}</b> ${L.money(t.diff, cur)}${t.per ? '/' + t.per : ''}${t.pct == null ? '' : `（${t.pct < 1 ? '不到1' : Math.round(t.pct)}%）`}</span>`;
  function linkCard(x, l, r) {
    const h = L.latest(l), up = L.unitPrice(h);
    return `<article class="card lk ${r && r.cheapest ? 'best' : ''}"><div class="hd"><div><b>${esc(l.platform || '没写平台')}</b> ${r && r.cheapest ? '<span class="tag on">最便宜</span>' : ''}<p class="soft">${esc(l.title)}</p></div>${up ? `<p class="up num">${L.money(up.value, h.cur)}<small>/${up.per}</small></p>` : ''}</div>
      <p class="num">总价 ${L.money(h.total, h.cur)}${h.amount ? `，共 ${+h.amount} ${h.unit}` : ''}</p><p>${trendText(L.trend(l), h.cur)}</p>
      <div class="row">${l.url ? `<a class="btn go" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${icon('open')}打开链接</a>` : '<span class="go soft">没有存链接</span>'}<button data-act="newPrice" data-id="${x.id}" data-link="${l.id}">改价格</button><button class="bare" data-act="linkMore" data-id="${x.id}" data-link="${l.id}" aria-label="历史和编辑">${icon('clock')}</button></div></article>`;
  }
  function compareHtml(x) {
    const c = L.compare(x.links);
    const kinds = [...new Set(c.groups.map(g => `按${g.per.replace(/^\d+/, '')}`))], apart = c.mixed || c.mixedCur;
    return (c.mixed ? `<p class="tip"><b>单位不一样，没法放在一起比。</b><br>有的${kinds.map(esc).join('，有的')}算。下面分开排。想一起比，就把规格改成同一种单位。</p>` : '')
      + (c.mixedCur ? '<p class="tip"><b>货币不一样，没法放在一起比。</b><br>这里不换算汇率，“最便宜”只在同一种货币里评。</p>' : '')
      + c.groups.map(g => (apart ? `<h3 style="margin:14px 0 8px">${c.mixedCur ? `${L.currencyName(g.cur)}，` : ''}按${g.per}比</h3>` : '') + g.rows.map(r => linkCard(x, r.link, r)).join('')).join('')
      + (c.rest.length ? `<p class="tip">下面${c.rest.length === 1 ? '这个' : '这些'}没填规格数量，算不出单价，没有参加比较。</p>` + c.rest.map(l => linkCard(x, l)).join('') : '');
  }
  function paceHtml(x) {
    const p = L.predict(x), pace = L.usagePace(x);
    if (!x.qty) return `<p>已经没有库存了。${pace ? `平时一份大约用${Math.round(pace) || 1}天。` : ''}</p>`;
    if (p && p.auto) return `<p>按你的速度，一份大约用<b>${Math.round(p.pace) || 1}天</b>。</p><p>手上这份${daysTo(p.next) < 0 ? '本该在' : '大约'}<b>${showDate(p.next)}</b>用完${x.qty > 1 ? `，全部${x.qty}份大约<b>${showDate(p.out)}</b>用完` : ''}。</p>`;
    return `<p>你填的用完日期是<b>${showDate(p.out)}</b>（${inDays(daysTo(p.out))}）。</p><p class="soft">${x.log.length < 2 ? '同一件东西用完两次以上，就会自动推算。' : '记录之间隔得太近，还推算不出来。'}现在先按你填的算。</p>
      <button class="wide" style="margin-top:10px" data-act="manual" data-id="${x.id}">${icon('bell')}改日期</button>`;
  }
  function itemMore(x) {
    const log = L.newestFirst(x.log);
    return `${L.predict(x) || L.usagePace(x) ? `${rule()}<section><div class="sec"><h2>什么时候用完</h2></div><div class="grp pad">${paceHtml(x)}</div></section>` : ''}
      ${x.links.length ? `${rule()}<section><div class="sec"><h2>比价</h2><button data-act="addLink" data-id="${x.id}">${icon('plus')}加链接</button></div>${compareHtml(x)}</section>` : ''}
      ${log.length ? `${rule()}<section><div class="sec"><h2>用完记录</h2><button data-act="undo" data-id="${x.id}">${icon('undo')}撤销上次</button></div><ul class="hist num">${log.map(e => `<li><span>${showDate(e.date)}${e.start ? `<span class="soft">，用了${L.daysBetween(e.start, e.date)}天</span>` : ''}</span><button class="bare" data-act="moveLog" data-id="${x.id}" data-log="${e.id}" aria-label="改这条记录的日期">${icon('pencil')}</button></li>`).join('')}</ul></section>` : ''}`;
  }
  const itemButtons = x => `<div class="act"><div>${x.qty > 0 ? `<button class="solid big wide" data-act="used" data-id="${x.id}">用完了</button><button data-act="restock" data-id="${x.id}" style="white-space:nowrap">${icon('bag')}又买了</button>` : `<button class="solid big wide" data-act="restock" data-id="${x.id}">${icon('bag')}买回来了</button>`}</div></div>`;
  function pageItem(x) {
    const f = [['规格', x.spec], ['价格', x.price == null ? '' : L.money(x.price, x.cur)], ['购买日', showDate(x.buyDate)], ['开始使用', showDate(x.startDate)],
      ['到期日', x.expDate ? `${showDate(x.expDate)}（${inDays(daysTo(x.expDate))}）` : ''], ['收纳盒', boxOf(x.boxId)?.name]].filter(p => p[1] !== '' && p[1] != null);
    view.innerHTML = `<header class="top"><button class="bare" data-act="back" aria-label="返回">${icon('back')}</button><h1>${esc(x.name)}</h1><button class="bare" data-act="edit" data-id="${x.id}" aria-label="编辑">${icon('pencil')}</button><button class="bare" data-act="del" data-id="${x.id}" aria-label="删除">${icon('trash')}</button></header>
      ${x.photo ? `<button class="ph pic" data-act="view" data-id="${x.id}" aria-label="放大看照片"><span class="fit" style="--r:${ratios.get(x.photo) || 1.16}"><img data-photo="${esc(x.photo)}" data-name="${esc(x.name.slice(0, 6))}" alt=""></span></button>` : ''}<div class="tags" style="margin-top:14px">${tags(x)}</div>
      <dl class="info num"><div class="left"><div><dt>剩余数量</dt><dd>${x.qty}</dd></div>${canPutBack(x) ? `<button data-act="putBack" data-id="${x.id}" aria-label="撤销刚才的减少">${icon('undo')}撤销</button>` : ''}<button data-act="reduce" data-id="${x.id}" aria-label="手动减少一份" ${x.qty > 0 ? '' : 'disabled'}>− 减1</button></div>${f.map(p => `<div><dt>${p[0]}</dt><dd>${esc(p[1])}</dd></div>`).join('')}${x.place ? `<div class="memo"><dt>备注</dt><dd>${esc(x.place)}</dd></div>` : ''}</dl>
      ${x.rebuy === 'want' ? `<div class="tip row" style="margin:16px 0 0"><span class="grow">已经放进“该买了”。</span><button data-act="noBuy" data-id="${x.id}">不买了</button></div>` : ''}
      ${itemMore(x)}
      ${itemButtons(x)}`;
  }
  function pageRemind() {
    const G = [['该买了', ['buy', 'out']], ['已经过期', ['expired']], ['快过期', ['expiring']], ['快用完', ['low']]];
    const html = G.map(([t, types]) => {
      const xs = state.items.map(x => [x, alertsOf(x).find(a => types.includes(a.type))]).filter(p => p[1]).sort((a, b) => a[1].date < b[1].date ? -1 : 1);
      return xs.length ? `<div class="sec" style="margin-top:22px"><h2>${t}</h2>${types[0] === 'buy' ? `<button data-act="copyList">${icon('paste')}复制清单</button>` : ''}</div><div class="list">${xs.map(p => row(p[0], true)).join('')}</div>` : '';
    }).join('');
    view.innerHTML = `<h1>提醒</h1>${html || `<div class="empty">${svg('walk0_' + state.set.cat, '30 0 600 470')}<h2>没事，${who()}去巡逻了</h2><p class="soft">有东西快用完或快过期时，会出现在这里。</p></div>`}
      <p class="soft" style="margin-top:22px">提前${state.set.low}天提醒快用完，提前${state.set.exp}天提醒快过期。可以在设置里改。</p>${native && !notifyOn() ? `<button class="wide" style="margin-top:12px" data-act="notifyOn">${icon('bell')}打开手机通知</button>` : ''}`;
  }
  const opts = (list, v) => list.map(n => `<option value="${n}" ${n === v ? 'selected' : ''}>提前${n}天</option>`).join('');
  const withCur = (l, v) => l.includes(v) ? l : [...l, v].sort((a, b) => a - b);
  const days = k => opts(withCur(k === 'low' ? [3, 7, 14, 30] : [3, 7, 14, 30, 60], state.set[k]), state.set[k]);
  const keep = () => native ? '东西和照片只存在这台手机里。卸载或换手机前，先导出一份。' : onHome ? '东西和照片只存在这台手机里。删掉桌面图标、清除网站数据或换手机前，先导出一份。' : '东西和照片只存在这台设备的浏览器里。清除浏览数据或换手机前，先导出一份。';
  const lookButtons = (on, act = '') => Object.entries(LOOKS).map(([k, v]) => `<button ${act && `data-act="${act}"`} data-v="${k}" aria-pressed="${k === on}"><i${v[2] === '' ? '' : ` style="background:${v[2] || v[1]}"`}></i>${v[0]}</button>`).join('');
  const catButtons = (act = '') => Object.entries(CATS).map(([k, n]) => `<button ${act && `data-act="${act}"`} data-v="${k}" aria-pressed="${k === state.set.cat}">${svg('big_' + k, '-10 -10 532 532')}${n}</button>`).join('');
  function pageSet() {
    const s = state.set;
    view.innerHTML = `<h1>设置</h1>${rule()}<h2 style="margin-bottom:10px">外观</h2><div class="looks">${lookButtons(s.theme, 'look')}</div>
      ${rule()}<h2 style="margin-bottom:10px">管家</h2><div class="cats">${catButtons('cat')}</div>
      ${rule()}<h2 style="margin-bottom:10px">提醒</h2><div class="two"><label>快用完<select id="low">${days('low')}</select></label><label>快过期<select id="exp">${days('exp')}</select></label></div>
      ${native ? `<div class="stack" style="margin-top:12px">${notifyOn() ? `<label>每天几点提醒<select id="hour">${[7, 8, 9, 12, 18, 20, 21].map(n => `<option value="${n}" ${n === native.notifyHour() ? 'selected' : ''}>${n}点左右</option>`).join('')}</select></label><button class="wide" data-act="notifyTest">${icon('bell')}发一条试试</button><button class="wide" data-act="notifyOff">关掉手机通知</button>` : `<button class="wide solid" data-act="notifyOn">${icon('bell')}打开手机通知</button><p class="soft">不打开 app 也能收到提醒，一天最多一条。</p>`}</div>` : ''}
      ${rule()}<h2 style="margin-bottom:10px">备份</h2><p class="soft" style="margin-bottom:12px">${keep()}</p><div class="stack"><button class="wide" data-act="export">${icon('down')}导出备份（含照片）</button><span class="btn wide file">${icon('up')}导入备份<input type="file" id="importFile" aria-label="选择备份文件"></span></div><p class="soft" style="margin-top:10px">${s.backup ? `上次导出：${showDate(s.backup)}` : '还没有导出过。'}</p>
      ${hasDemo() ? `${rule()}<button class="wide" data-act="clearDemo">${icon('trash')}清空示例</button>` : ''}
      <p class="soft" style="margin-top:26px">没有账号，没有广告，没有统计。${who()}也不会说出去。<br>标题字体：小赖字体；像素字体：缝合像素字体（均为 SIL OFL 1.1）</p>`;
  }

  // The pages of the hidden look
  const ios = window.IOS({ esc, photo, state, boxOf, inBox, alertsOf, tags, row, showDate, inDays, daysTo, butler: () => CATS[state.set.cat], front, sorted, homeTip, backupTip, demoTip, hasDemo, days, keep, more: x => itemMore(x), buttons: itemButtons,
    md: android, money: L.money, canPutBack: x => canPutBack(x), ratio: x => ratios.get(x.photo) || 1.16, finding: () => finding, query: () => query });
  function pageIOS(p, hit) {
    if (p === 'remind') { pageRemind(); view.innerHTML = `${ios.bar('提醒', { big: true })}<div class="pg">${view.innerHTML}</div>`; } else view.innerHTML = (ios.pages[p] || ios.pages.home)(hit);
    if (finding && $('#found')) found();
  }

  /* ---------- routing ---------- */
  let shown = null; const scrolls = {};
  const route = () => { const h = location.hash.slice(1), i = h.indexOf('-'); return i < 0 ? [h || 'home'] : [h.slice(0, i), h.slice(i + 1)]; };
  let moving = false;   // between asking for another page and showing it; that step closes every sheet
  const go = h => { if (location.hash !== '#' + h) moving = true; location.hash = h; };
  function render() {
    let [p, id] = route(), hit;
    if (p === 'box' && !(hit = boxOf(id)) || p === 'item' && !(hit = itemOf(id))) p = 'home';
    if (p === 'home' && !state.items.length) endFind();   // nothing left to search, in every look
    const key = p + (hit ? id : '');
    if (shown && shown !== key) scrolls[shown] = render.y || 0;
    const plain = hidden();
    if (plain) pageIOS(p, hit); else ({ box: pageBox, item: pageItem, remind: pageRemind, set: pageSet }[p] || pageHome)(hit);
    const n = state.items.filter(x => alertsOf(x).length).length, tab = (h, ic, t, c = '') => `<button class="tab" data-go="${h}" ${p === h || h === 'home' && p === 'box' ? 'aria-current="page"' : ''}>${icon(ic)}${t}${c}</button>`;
    dock.hidden = p === 'item';
    dock.innerHTML = plain ? ios.dock(p, n, p === 'box' ? id : '') : tab('home', 'box', '盒子') + `<button class="solid add" data-act="add" ${p === 'box' ? `data-box="${id}"` : ''}>${icon('plus')}收进来</button>` + tab('remind', 'bell', '提醒', n ? `<em aria-label="${n}件">${n}</em>` : '') + tab('set', 'gear', '设置');
    fillPhotos(view);
    // On the input itself: the page may be drawn again while the file picker is open, and a removed input's event reaches no parent
    const file = $('#importFile'); if (file) file.onchange = guard(async () => { const f = file.files[0]; file.value = ''; if (!f) return; running = true; toast('正在读备份…'); try { await importFile(f); } finally { running = false; setTimeout(openShare); } });
    syncNative();
    if (shown !== key) { scrollTo(0, p === 'item' ? 0 : scrolls[key] || 0); shown = key; }
    rolled();
  }
  const rolled = () => document.documentElement.classList.toggle('rolled', scrollY > 40);   // the large title is out of sight
  addEventListener('scroll', () => { render.y = scrollY; rolled(); }, { passive: true });
  // Draws the next screen with a movement from css/ios.css, where the browser can
  function glide(how, draw) {
    if (!how || !document.startViewTransition || still() || $('dialog[open]')) return draw();
    const c = document.documentElement.classList, t = document.startViewTransition(draw); c.remove('push', 'pop', 'melt'); c.add(how);
    sliding = { t, since: 0 }; const mine = sliding;
    t.ready.then(() => { mine.since = performance.now(); }).catch(() => {}); t.finished.catch(() => {}).then(() => { if (sliding === mine) { c.remove(how); sliding = null; } });
  }
  // While pages move, the browser shows pictures of them on top, and those swallow every tap. So a finger ends the movement at once, and what it
  // pressed is pressed here. The first 0.12 seconds do not count: the new page is not to be seen yet, it is the second tap of a double tap.
  let sliding = null, caught = null, pressed = false;
  document.addEventListener('pointerdown', e => {
    pressed = false; caught = null; if (!sliding || !e.isPrimary || e.button) return;
    if (sliding.since && performance.now() - sliding.since > 120) { caught = { x: e.clientX, y: e.clientY, t: e.timeStamp }; sliding.t.skipTransition(); }
  }, true);
  document.addEventListener('pointercancel', () => { caught = null; }, true);
  document.addEventListener('pointerup', e => {
    const c = caught; caught = null; if (!c || e.timeStamp - c.t > 700 || Math.hypot(e.clientX - c.x, e.clientY - c.y) > 12) return;
    const at = document.elementFromPoint(e.clientX, e.clientY), b = at && at.closest('button,a[href]'); if (b && !b.disabled) { b.click(); pressed = true; }
  }, true);
  document.addEventListener('click', e => { if (pressed && e.isTrusted) { pressed = false; e.preventDefault(); e.stopPropagation(); } }, true);   // the browser's own click for the same finger, where there is one
  // Pixel: a ring spreads from where the finger lands and fades. It is painted on the button itself: anything put inside a button
  // would be caught by the rules meant for what is in there
  document.addEventListener('pointerdown', e => {
    const b = look() === 'material' && !still() && e.target.closest('button,.btn,.line-r.file'); if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, full = 2 * Math.hypot(r.width, r.height), rgb = getComputedStyle(b).color.match(/[\d.]+/g).slice(0, 3);
    const steps = [.18, .16, .13, .09, .05, 0];
    b.animate(steps.map((a, i) => { const d = full * (.1 + .9 * i / (steps.length - 1)); return { backgroundImage: `radial-gradient(closest-side, rgba(${rgb},${a}) 98%, transparent)`, backgroundRepeat: 'no-repeat', backgroundOrigin: 'border-box', backgroundSize: `${d}px ${d}px`, backgroundPosition: `${x - d / 2}px ${y - d / 2}px` }; }), { duration: 450, easing: 'ease-out' });
  });
  let step = '';   // push or pop: set by a tap. Going back with a swipe already moves by itself
  addEventListener('hashchange', () => { moving = false; $$('dialog[open]:not(.stage)').forEach(d => d.close()); const how = hidden() ? step : ''; step = ''; glide(how, render); setTimeout(openShare); });
  let day = L.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && day !== L.today()) { day = L.today(); render(); popLater(); } });

  const dark = matchMedia('(prefers-color-scheme:dark)');
  if (secret && dark.addEventListener) dark.addEventListener('change', () => { if (hidden()) applyLook(); });
  // Pixel: the colours Android takes from the wallpaper (Android 12 up). In a browser, css/material.css has its own.
  // Which tone goes where is Material 3's: [light, dark], as palette_tone (a: accent, n: neutral)
  const ROLES = { primary: ['a1_600', 'a1_200'], 'on-primary': ['a1_0', 'a1_800'], 'primary-c': ['a1_100', 'a1_700'], 'on-primary-c': ['a1_900', 'a1_100'], 'secondary-c': ['a2_100', 'a2_700'], 'on-secondary-c': ['a2_900', 'a2_100'], 'tertiary-c': ['a3_100', 'a3_700'], 'on-tertiary-c': ['a3_900', 'a3_100'], surface: ['n1_50', 'n1_900'], 'surface-c': ['n1_10', 'n1_800'], 'surface-ch': ['n2_100', 'n2_700'], 'on-surface': ['n1_900', 'n1_100'], 'on-surface-v': ['n2_700', 'n2_200'], outline: ['n2_200', 'n2_700'] };
  function paint() {
    const r = document.documentElement, on = look() === 'material';
    let p = {}; try { p = on && native && native.palette ? JSON.parse(native.palette()) : {}; } catch (e) { console.warn(e); }
    const night = on && (p.dark ?? dark.matches); r.toggleAttribute('data-dark', night);   // js/early.js decides the same before the first paint
    for (const [k, v] of Object.entries(ROLES)) { const c = p[v[night ? 1 : 0]]; if (c) r.style.setProperty('--md-' + k, c); else r.style.removeProperty('--md-' + k); }
    return on ? getComputedStyle(r).getPropertyValue('--md-surface').trim() : '';
  }
  function applyLook() {
    const r = document.documentElement; r.dataset.look = look();
    const surface = paint();
    try { localStorage.setItem('look', look()); } catch { /* only saves a flash of cream at the next start */ }
    $('meta[name=theme-color]').content = surface || (look() === 'native' ? dark.matches ? '#000000' : '#f2f2f7' : LOOKS[state.set.theme][1]);
    if (native) { native.setLook(surface || LOOKS[state.set.theme][1], state.set.cat); return; }   // the APK has no web icons
    $('link[rel=icon]').href = $('link[rel=apple-touch-icon]').href = `icons/${state.set.cat}-192.png`;
    const m = $('link[rel=manifest]'); if (m) m.href = `app-${state.set.cat}.webmanifest`;
  }

  /* ---------- photos ---------- */
  const open = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
  // Long side at most 1080. Long pictures (screenshots, size charts) would lose their small print that way: they keep a
  // short side of up to 720 instead, with the long side at most 4000.
  const SIDE = 1080, SHORT = 720, LONG = 4000;
  // part: the square to keep, as fractions of width and height
  async function shrink(file, part = { x: 0, y: 0, w: 1, h: 1 }) {
    const u = URL.createObjectURL(file);
    try {
      const im = await open(u).catch(async () => open(await toData(file)));
      const W = im.naturalWidth, H = im.naturalHeight, w = W * part.w, h = H * part.h, long = Math.max(w, h), short = Math.min(w, h);
      const k = Math.min(1, Math.max(SIDE / long, Math.min(SHORT / short, LONG / long))), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, W * part.x, H * part.y, w, h, 0, 0, c.width, c.height);
      const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .8)); if (!b) throw new Error('encode'); return b;
    } finally { URL.revokeObjectURL(u); }
  }
  const toData = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
  function dataToPhoto(id, data) { const [h, b] = data.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return { id, type: h.slice(5, h.indexOf(';')), buf: a.buffer }; }
  function bytesToData(p) { const a = new Uint8Array(p.buf); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return `data:${p.type};base64,${btoa(s)}`; }

  // Moves and zooms a picture with one or two fingers (also mouse, wheel and keys). area(): the part of the stage it belongs to.
  // cover: the picture always fills that area; otherwise it starts out whole. Returns the part of the picture inside the area.
  function hold(stage, im, area, cover) {
    const W = im.naturalWidth, H = im.naturalHeight, down = new Map(); let a, base, max, k = 0, cx = W / 2, cy = H / 2, tap = null, moved = 0;
    const mid = (v, size, side) => size * k <= side + .5 ? size / 2 : Math.min(size - side / 2 / k, Math.max(side / 2 / k, v));
    const draw = () => { k = Math.min(max, Math.max(base, k)); cx = mid(cx, W, a.w); cy = mid(cy, H, a.h); im.style.transform = `translate(${a.x + a.w / 2 - cx * k}px,${a.y + a.h / 2 - cy * k}px) scale(${k})`; stage.dataset.zoom = (k / base).toFixed(2); };
    const measure = () => { const z = k / base || 1; a = area(); base = (cover ? Math.max : Math.min)(a.w / W, a.h / H); max = cover ? Math.max(base, a.w / Math.min(200, W, H)) : Math.max(base * 4, a.w / W * 3, 2); k = base * z; draw(); };
    const at = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zoom = (p, to) => { const dx = p.x - a.x - a.w / 2, dy = p.y - a.y - a.h / 2, old = k; k = Math.min(max, Math.max(base, to)); cx += dx / old - dx / k; cy += dy / old - dy / k; draw(); };
    im.style.width = W + 'px'; im.style.height = H + 'px';
    stage.addEventListener('pointerdown', e => { if (e.button) return; if (!down.size) moved = 0; down.set(e.pointerId, at(e)); if (down.size > 1) moved = 99; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener('pointermove', e => {
      const was = down.get(e.pointerId); if (!was || down.size > 2) return; const p = at(e), other = [...down].find(([i]) => i !== e.pointerId);
      if (other) { const o = other[1], d = (q) => Math.max(1, Math.hypot(q.x - o.x, q.y - o.y)); cx -= (p.x - was.x) / 2 / k; cy -= (p.y - was.y) / 2 / k; zoom({ x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 }, k * d(p) / d(was)); }
      else { cx -= (p.x - was.x) / k; cy -= (p.y - was.y) / k; draw(); }
      moved += Math.hypot(p.x - was.x, p.y - was.y); down.set(e.pointerId, p);
    });
    const up = e => {
      if (!down.delete(e.pointerId) || e.type !== 'pointerup' || down.size || moved > 12) { if (!down.size) tap = null; return; }
      const p = at(e), now = e.timeStamp;
      if (tap && now - tap.t < 350 && Math.hypot(p.x - tap.x, p.y - tap.y) < 40) { tap = null; if (k > base * 1.05) { k = base; draw(); } else zoom(p, Math.max(base * 2.5, cover ? 0 : a.w / W)); }   // a long picture opens to its full width
      else tap = { ...p, t: now };
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', e => { e.preventDefault(); zoom(at(e), k * Math.exp(-e.deltaY / 400)); }, { passive: false });
    stage.addEventListener('keydown', e => {
      const s = 40 / k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key], c = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
      if (m) { cx += m[0]; cy += m[1]; draw(); } else if (e.key === '+' || e.key === '=') zoom(c, k * 1.3); else if (e.key === '-') zoom(c, k / 1.3); else return; e.preventDefault();
    });
    const watch = new ResizeObserver(measure); watch.observe(stage); measure();
    return () => ({ x: (cx - a.w / 2 / k) / W, y: (cy - a.h / 2 / k) / H, w: a.w / k / W, h: a.h / k / H });
  }
  // A picture on the whole screen. setup gets the dialog, its stage, the picture and close(result)
  async function fullScreen(src, label, html, setup) {
    const im = await open(src); im.alt = ''; im.draggable = false;
    return new Promise(done => {
      const d = document.createElement('dialog'); d.className = 'full'; d.setAttribute('aria-label', label); let result;
      d.innerHTML = `<div class="see" tabindex="0" aria-label="${label}"></div>${html}`; $('.see', d).append(im);
      const close = v => { result = v; d.close(); };
      d.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
      d.addEventListener('close', () => { if ($('#toast', d)) document.body.append($('#toast')); d.remove(); done(result); setTimeout(openShare); });
      document.body.append(d); d.showModal(); setup(d, $('.see', d), im, close); $('.see', d).focus({ preventScroll: true });
    });
  }
  const viewPhoto = src => fullScreen(src, '照片，双指放大，双击放大或还原', `<button class="shut" data-x aria-label="关闭">${icon('close')}</button>`, (d, stage, im) => { hold(stage, im, () => ({ x: 0, y: 0, w: stage.clientWidth, h: stage.clientHeight })); });
  // The square the user picks, as fractions of the picture, or undefined
  const pickSquare = src => fullScreen(src, '裁成正方形，拖动或双指缩放照片', '<div class="frame"></div><p class="how">拖动照片挪位置，双指放大缩小</p><div class="row yes"><button class="big" data-x>取消</button><button class="solid big" id="c-ok">确定</button></div>', (d, stage, im, close) => {
    const f = $('.frame', d), part = hold(stage, im, () => { const w = stage.clientWidth, h = stage.clientHeight, s = Math.floor(Math.min(w - 24, h - 24, 560)), a = { x: (w - s) / 2, y: (h - s) / 2, w: s, h: s }; Object.assign(f.style, { left: a.x + 'px', top: stage.offsetTop + a.y + 'px', width: s + 'px', height: s + 'px' }); return a; }, true);
    $('#c-ok', d).onclick = () => close(part());
  });

  /* ---------- item form ---------- */
  const boxPick = v => `<label>放进哪个盒子<select id="f-box">${state.boxes.length ? '' : '<option value="" selected>还没有盒子，保存时再新建</option>'}${state.boxes.map(b => `<option value="${b.id}" ${b.id === v ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}<option value="+">＋ 新盒子…</option></select></label>`;
  function bindBoxPick(d) {
    const s = $('#f-box', d); let old = s.value;
    s.addEventListener('change', async () => { if (s.value !== '+') { old = s.value; return; } const b = await newBox(); if (b) { s.add(new Option(b.name, b.id), s.options.length - 1); old = b.id; } s.value = old; });
  }
  async function needBox(d) { const s = $('#f-box', d); if (s.value && s.value !== '+') return s.value; const b = await newBox(); if (!b) return null; s.add(new Option(b.name, b.id), s.options.length - 1); s.value = b.id; return b.id; }
  function photoPick(x) {
    return `<div class="pick"><div class="stack" style="gap:8px"><button type="button" id="f-prev" aria-label="放大看照片" ${x.photo ? '' : 'disabled'}>${photo({ name: '还没有照片', photo: x.photo })}</button><button type="button" id="f-crop" ${x.photo ? '' : 'hidden'}>裁剪</button><button type="button" id="f-whole" hidden>用原图</button></div><div class="stack" style="gap:8px"><span class="btn file">${icon('camera')}拍照<input type="file" accept="image/*" capture="environment" data-shot aria-label="拍照"></span><span class="btn file">${icon('image')}从相册选<input type="file" accept="image/*" data-shot aria-label="从相册选"></span><button type="button" class="bare" id="f-nophoto" ${x.photo ? '' : 'hidden'}>去掉照片</button></div></div>`;
  }
  // got.data: the new photo; got.whole: the uncut one, once it is cut; got.src: the picked file, to cut from its full size
  function showPhoto(d, got, url) { got.drop = false; $('#f-prev', d).innerHTML = `<span class="ph"><img src="${url}" alt="选好的照片"></span>`; $('#f-prev', d).disabled = false; $('#f-nophoto', d).hidden = $('#f-crop', d).hidden = false; $('#f-whole', d).hidden = !got.whole; }
  async function newPhoto(d, got, file) { const url = await toData(await shrink(file)); Object.assign(got, { src: file, whole: '', data: url }); showPhoto(d, got, url); }
  function bindPhoto(d, got, touch, keep, stored) {
    const src = () => $('#f-prev img', d)?.src; let cutting = false;
    $('#f-prev', d).onclick = () => { if (src()) viewPhoto(src()).catch(() => toast('这张照片打不开。')); };
    $('#f-crop', d).onclick = async () => {
      const whole = got.whole || src(); if (!whole || cutting) return; cutting = true;
      try {
        const part = await pickSquare(whole); if (!part) return;
        const cut = await toData(await shrink(got.src || new Blob([dataToPhoto('', whole).buf], { type: 'image/jpeg' }), part));
        got.whole = whole; got.data = cut; showPhoto(d, got, cut); touch(); keep();
      } catch (e) { console.error(e); toast('没有裁成功，照片还是原来的。'); } finally { cutting = false; }
    };
    $('#f-whole', d).onclick = async () => { const w = got.whole; if (!w) return; got.whole = ''; got.data = w === await stored() ? '' : w; showPhoto(d, got, w); touch(); keep(); };
    const cam = $('[capture]', d); cam.addEventListener('click', () => { got.shooting = true; keep(); }); cam.addEventListener('cancel', () => { got.shooting = false; });
    $$('[data-shot]', d).forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      try { await newPhoto(d, got, f); touch(); }
      catch { toast('这张图打不开，换一张试试。'); } finally { got.shooting = false; if (native) native.photoDone(); keep(); }
    }));
    $('#f-nophoto', d).onclick = () => { Object.assign(got, { data: '', whole: '', src: null, drop: true }); $('#f-crop', d).hidden = $('#f-whole', d).hidden = $('#f-prev', d).disabled = true; $('#f-prev', d).innerHTML = photo({ name: '还没有照片' }); $('#f-nophoto', d).hidden = true; touch(); keep(); };
  }
  const blank = o => ({ id: uid(), boxId: '', name: '', photo: '', place: '', spec: '', qty: 1, price: null, cur: 'CNY', buyDate: '', startDate: '', expDate: '', manualDate: '', rebuy: '', log: [], links: [], created: Date.now(), demo: false, ...o });
  const inp = (id, label, v, a = '') => `<label>${label}<input id="${id}" value="${esc(v)}" ${a}></label>`;
  // A price and its currency. The one picked last is the start value of every new price
  const priceRow = (id, label, v, cur) => `<div class="two pay">${inp(id, label, v == null ? '' : v, 'inputmode="decimal" autocomplete="off"')}<label>货币<select id="${id}-cur" data-cur>${Object.keys(L.CURRENCIES).map(c => `<option value="${c}" ${c === cur ? 'selected' : ''}>${L.currencyName(c)}</option>`).join('')}</select></label></div>`;
  const lastCur = () => L.currency(state.set.cur);
  document.addEventListener('change', e => { if (e.target.matches('select[data-cur]')) { state.set.cur = e.target.value; saveSet().catch(er => console.warn('currency', er)); } });
  const stepper = (id, label, v) => `<div class="lab"><label for="${id}">${label}</label><div class="step"><button type="button" data-step="-1" aria-label="减一">−</button><input id="${id}" inputmode="numeric" value="${v}"><button type="button" data-step="1" aria-label="加一">＋</button></div></div>`;
  const bindStep = d => $$('[data-step]', d).forEach(b => b.onclick = () => { const i = $('input', b.parentNode); i.value = Math.min(9999, Math.max(0, (parseInt(i.value, 10) || 0) + +b.dataset.step)); i.dispatchEvent(new Event('input', { bubbles: true })); });
  const intOf = s => /^\d{1,4}$/.test(s.trim()) ? Number(s) : null;

  // The form is kept as a draft while it is being filled in: the system may end the app while the camera is open.
  // It goes when the form is saved or given up; one that is still there at the start is offered again.
  const FIELDS = ['name', 'qty', 'price', 'price-cur', 'place', 'spec', 'buy', 'start', 'exp', 'manual', 'box'];
  async function itemForm(x, isNew, draft) {
    const got = {}; let timer = 0, over = false, link = false, keep = () => {};
    const hide = () => { if (document.hidden && timer) keep(); };
    document.addEventListener('visibilitychange', hide);
    const saved = await sheet(isNew ? '收进来' : '改一改', `<form class="stack" novalidate>${inp('f-name', '名称（只有这个必填）', x.name, 'maxlength="80" autocomplete="off" placeholder="比如：洗发水"')}<p class="err" id="e-name" role="alert"></p>${photoPick(x)}${boxPick(x.boxId)}
      <h3 style="margin-top:8px">下面的都可以不填</h3>
      ${priceRow('f-price', '价格', x.price, x.price == null ? lastCur() : L.currency(x.cur))}
      <div class="two">${stepper('f-qty', '数量', x.qty)}${inp('f-spec', '规格', x.spec, 'maxlength="60" placeholder="比如：500毫升"')}</div><label>备注<textarea id="f-place" rows="2" maxlength="200" placeholder="比如：放在吊柜第二层，朋友送的">${esc(x.place)}</textarea></label>
      <div class="two">${inp('f-buy', '购买日', x.buyDate, 'type="date"')}${inp('f-start', '开始使用日', x.startDate, 'type="date"')}</div>${inp('f-exp', '到期日', x.expDate, 'type="date"')}
      <div ${L.predict(x)?.auto ? 'hidden' : ''}>${inp('f-manual', '大约哪天用完（快到时提醒你）', x.manualDate, 'type="date"')}</div>
      ${isNew ? '' : `<button type="button" class="wide" id="f-link">${icon('plus')}加比价链接</button><p class="soft">会先存好上面填的，再去加链接。</p>`}
      <p class="err" id="e-more" role="alert"></p><div class="foot"><button class="solid big wide">${isNew ? '收好' : '保存'}</button></div></form>`,
    (d, close, touch) => {
      keep = () => {
        clearTimeout(timer); timer = 0; if (over) return;
        const fields = Object.fromEntries(FIELDS.map(k => [k, $('#f-' + k, d).value]));
        DB.write(s => s.meta.put({ id: 'draft', item: x.id, isNew: !!isNew, fields, photo: got.data || '', whole: got.whole || '', drop: !!got.drop, shooting: !!got.shooting })).catch(e => console.warn('draft', e));
      };
      d.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(keep, 300); });
      bindBoxPick(d); bindPhoto(d, got, touch, () => keep(), async () => x.photo ? photoUrl(x.photo) : ''); bindStep(d);
      if (draft) {
        for (const k of FIELDS) { const f = $('#f-' + k, d), v = k === 'price-cur' ? L.currency(draft.fields[k]) : draft.fields[k]; if (v !== undefined && (k !== 'box' || boxOf(v))) f.value = v; }
        if (draft.photo) { got.data = draft.photo; got.whole = draft.whole || ''; showPhoto(d, got, draft.photo); } else if (draft.drop) $('#f-nophoto', d).click();
        if (draft.shooting && native) lostShot().then(async b => { if (b && !over) { await newPhoto(d, got, b); keep(); native.photoDone(); toast('刚拍的照片也找回来了。'); } }).catch(e => console.warn('shot', e));
        touch();
      }
      let busy = false;
      if (!isNew) $('#f-link', d).onclick = () => { link = true; $('.foot button', d).click(); link = false; };
      $('form', d).onsubmit = async e => {
        const toLink = link; e.preventDefault(); if (busy) return;
        const v = id => $('#' + id, d).value.trim(), name = v('f-name'), qty = intOf(v('f-qty')), price = v('f-price') === '' ? null : L.parsePrice(v('f-price'));
        $('#e-name', d).textContent = name ? '' : '先给它起个名字。'; if (!name) { $('#f-name', d).focus(); return; }
        const bad = qty == null ? '数量要填整数，最多9999。' : v('f-price') && price == null ? '价格要填数字，比如 39.9。' : '';
        $('#e-more', d).textContent = bad; if (bad) return;
        busy = true;
        try {
          const boxId = await needBox(d); if (!boxId) return;
          const n = copy(x), old = x.photo;
          Object.assign(n, { name, qty, price, cur: price == null ? 'CNY' : v('f-price-cur'), boxId, place: v('f-place'), spec: v('f-spec'), buyDate: v('f-buy'), startDate: v('f-start'), expDate: v('f-exp'), manualDate: v('f-manual'), demo: false, checked: L.today() });
          L.empty(n); if (n.qty > 0 && x.qty === 0) n.rebuy = '';
          if (got.data) n.photo = uid(); else if (got.drop) n.photo = '';
          over = true; clearTimeout(timer);
          await DB.write(s => { s.meta.delete('draft'); if (got.data) s.photos.put(dataToPhoto(n.photo, got.data)); if (old && old !== n.photo) s.photos.delete(old); s.items.put(n); });
          if (old && old !== n.photo) dropUrl(old);
          const i = state.items.findIndex(y => y.id === n.id); if (i < 0) state.items.push(n); else state.items[i] = n;
          persist(); link = toLink; close(n);
        } catch (err) { over = false; console.error(err); toast('没有保存成功，手机空间可能不够。'); } finally { busy = false; }
      };
    });
    document.removeEventListener('visibilitychange', hide); clearTimeout(timer);
    if (!saved) { over = true; await dropDraft(); }
    else if (link) { render(); await A.addLink({ id: saved.id }); }
    return saved;
  }
  const dropDraft = () => DB.write(s => s.meta.delete('draft')).catch(e => console.warn('draft', e));
  // The photo taken while the app was gone: the Android app still has the file and serves it as /shot
  const lostShot = () => fetch('shot').then(r => r.ok ? r.blob() : null).then(b => b && b.size ? b : null).catch(e => { console.warn('shot', e); return null; });
  async function resumeDraft() {
    const t = await DB.get('meta', 'draft').catch(() => null); if (!t) return false;
    const x = t.isNew ? blank({ id: t.item, boxId: state.boxes[0]?.id || '' }) : itemOf(t.item);
    if (!x) { await dropDraft(); return false; }
    const name = t.fields.name.trim(), a = await ask(name ? `“${name}”还没存好` : '有件东西还没存好', '上次填到一半，app 就关掉了。填过的都还在。', [['y', '接着填'], ['no', '不要了']]);
    if (a === 'no') await dropDraft();
    if (a === 'y') { const n = await itemForm(x, t.isNew, t); if (n) { render(); go('item-' + n.id); toast('存好了。'); } }
    return true;   // something was asked
  }
  let asked = false;
  // The first day with something of their own, to count from until there is a backup
  function noteSince() { if (state.set.since || state.set.backup || !state.items.some(x => !x.demo)) return; state.set.since = L.today(); saveSet().catch(e => console.warn(e)); }
  function persist() { noteSince(); if (!asked && navigator.storage && navigator.storage.persist) { asked = true; navigator.storage.persist().catch(() => {}); } }

  /* ---------- links ---------- */
  const unitPick = v => `<label>单位<select id="l-unit"><option value="">选一个</option>${Object.keys(L.UNITS).map(u => `<option ${u === v ? 'selected' : ''}>${u}</option>`).join('')}</select></label>`;
  const priceFields = h => `${priceRow('l-total', '总价', h.total, h.cur ? L.currency(h.cur) : lastCur())}<div class="two">${inp('l-amount', '规格数量', h.amount || '', 'autocomplete="off" placeholder="24×110"')}${unitPick(h.unit)}</div><p class="soft" id="l-calc" aria-live="polite"></p>`;
  function readPrice(d) {
    const v = id => $('#' + id, d).value.trim(), total = L.parsePrice(v('l-total')), raw = v('l-amount'), amount = raw ? L.parseAmount(raw) : null, unit = v('l-unit');
    return { rec: { date: L.today(), total, amount, unit: amount ? unit : '', cur: v('l-total-cur') }, bad: total == null ? '总价要填数字，比如 39.9。' : raw && !amount ? '规格数量要填数字，也可以写成 24×110。' : amount && !unit ? '还要选一个单位，才能算单价。' : '' };
  }
  function bindPrice(d) {
    const f = () => { const { rec } = readPrice(d), u = rec.total != null && L.unitPrice(rec); $('#l-calc', d).innerHTML = u ? `单价 <b>${L.money(u.value, rec.cur)}/${u.per}</b>${/[*xX×✕]/.test($('#l-amount', d).value) ? `，共 ${rec.amount} ${rec.unit}` : ''}` : '写上一共有多少，就能算单价。一箱24包、每包110抽，写 24×110，选“抽”。'; };
    d.addEventListener('input', f); d.addEventListener('change', f); f();
  }
  const pasteBox = `<label>把分享文字粘贴到这里<textarea id="p-text" placeholder="在购物 app 里点“分享”，再点“复制链接”，然后长按这里粘贴"></textarea></label>`;
  const clip = native || navigator.clipboard && navigator.clipboard.readText && !inFrame;
  function bindClip(d, f) { const b = $('#p-clip', d); if (b) b.onclick = async () => { try { const t = native ? native.clipboard() : await navigator.clipboard.readText(); if (!t.trim()) return toast('剪贴板是空的。'); $('#p-text', d).value = t; f(); } catch { toast('浏览器没让读剪贴板，长按输入框粘贴就行。'); } }; }

  // item: add to it. No item: the user picks an existing one or creates one.
  async function linkForm(item, l, p) {
    const h = l ? { ...L.latest(l), cur: L.currency(L.latest(l).cur) } : { total: p?.total, amount: p?.amount, unit: p?.unit };
    const like = !item && p && L.alike(state.items, p.name);
    return sheet(l ? '编辑链接' : p ? '核对一下' : '加链接', `<form class="stack" novalidate>
      ${p ? `<p class="tip">${p.url || p.name ? who() + '拆出了这些，看看对不对。' : '没认出链接，请自己填。'}${p.total == null ? '价格没找到，要补一下。' : ''}</p>` : ''}
      ${item ? '' : `<label>记到哪件东西下面<select id="l-item"><option value="">＋ 新的东西</option>${state.items.map(x => `<option value="${x.id}" ${x === like ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label><div id="l-new" class="stack">${inp('l-name', '新东西叫什么', p?.name || '', 'maxlength="80"')}${boxPick(state.boxes[0]?.id)}</div>`}
      ${inp('l-title', '商品名', l ? l.title : p?.name || '', 'maxlength="80"')}<div class="two">${inp('l-plat', '平台', l ? l.platform : p?.platform || '', 'maxlength="20" list="plats" placeholder="比如：超市"')}<datalist id="plats">${['淘宝', '天猫', '京东', '拼多多', '抖音', '超市'].map(x => `<option>${x}`).join('')}</datalist>${inp('l-url', '链接', l ? l.url : p?.url || '', 'inputmode="url" autocomplete="off" placeholder="https://"')}</div>
      ${priceFields(h)}<p class="err" id="e-l" role="alert"></p><div class="foot"><button class="solid big wide">保存</button></div></form>`,
    (d, close) => {
      bindPrice(d); const sel = $('#l-item', d);
      if (sel) { bindBoxPick(d); const f = () => { $('#l-new', d).hidden = !!sel.value; $('#l-new', d).style.display = sel.value ? 'none' : ''; }; sel.addEventListener('change', f); f(); }
      let busy = false;
      $('form', d).onsubmit = async e => {
        e.preventDefault(); if (busy) return;
        const v = id => $('#' + id, d).value.trim(), { rec, bad } = readPrice(d), url = L.safeUrl(v('l-url'));
        const err = sel && !sel.value && !v('l-name') ? '先给新东西起个名字。' : v('l-url') && !url ? '链接看起来不对，应该以 https:// 开头。' : bad;
        $('#e-l', d).textContent = err; if (err) return;
        busy = true;
        try {
          let x = item || sel && itemOf(sel.value);
          if (!x) { const boxId = await needBox(d); if (!boxId) return; x = blank({ name: v('l-name'), boxId, qty: 0, rebuy: 'want' }); }
          const n = copy(x), data = { platform: v('l-plat'), title: v('l-title'), url };
          if (l) { const t = n.links.find(y => y.id === l.id); Object.assign(t, data); t.history[t.history.length - 1] = { ...rec, date: L.latest(l).date }; }
          else n.links.push({ id: uid(), ...data, history: [rec] });
          await commitOwn(n); close(n);
        } catch (er) { console.error(er); toast('没有保存成功，请再试一次。'); } finally { busy = false; }
      };
    });
  }
  // What the user typed in makes an example theirs; only trying "used up" does not
  const commitOwn = n => { n.demo = false; return commit(n); };
  async function commit(n) { await put(n); const i = state.items.findIndex(y => y.id === n.id); if (i < 0) state.items.push(n); else state.items[i] = n; persist(); return n; }
  const pasteSheet = item => sheet(item ? '加链接' : '粘贴分享文字', `<div class="stack">${pasteBox}${clip ? `<button class="wide" id="p-clip">${icon('paste')}从剪贴板粘贴</button>` : ''}<p class="err" id="p-err" role="alert"></p><button class="solid big wide" id="p-go">拆开看看</button>${item ? '<button class="wide" id="p-hand">不粘贴，自己填</button>' : ''}</div>`,
    (d, close) => {
      const f = () => { const t = $('#p-text', d).value; if (!t.trim()) { $('#p-err', d).textContent = '先把分享文字粘贴进来。'; return; } close(L.parseShare(t)); };
      $('#p-go', d).onclick = f; bindClip(d, f); if (item) $('#p-hand', d).onclick = () => close('hand');
    });

  /* ---------- windows that open by themselves ---------- */
  const talk = html => `<div class="hero talk"><div class="say">${html}</div><div class="cat">${svg('big_' + state.set.cat)}</div></div>`;
  const remember = (keys, more = {}) => { Object.assign(state.set, more, { seen: L.saw(state.set.seen, keys, L.today()) }); return saveSet(); };
  const pickOne = (d, close) => { fillPhotos(d); $$('[data-v]', d).forEach(b => b.onclick = () => close(b.dataset.v)); };
  // Sharing something that is still there: false when the user would rather not buy it
  async function stillWant(p) {
    const a = L.already(state.items, p, lastCur(), L.today(), state.set.seen); if (!a) return true;
    const x = a.item, e = a.price && a.price.extra, when = a.price && showDate(a.price.date);
    await remember([a.key]);
    const v = await sheet('等一下，家里还有', `${talk(`<p><b>${esc(x.name)}</b>还有<b>${x.qty}份</b>${a.out ? `，大概能用到<b>${showDate(a.out)}</b>` : ''}。</p>${a.price ? `<p style="margin-top:6px">${e ? `按上次（${when}）的单价算，这次<b class="${e > 0 ? 'warn' : 'good'}">${e > 0 ? '贵' : '便宜'}了${L.money(Math.abs(e), lastCur())}</b>。` : `单价和上次（${when}）一样。`}</p>` : ''}`)}<div class="stack"><button class="solid big wide" data-v="no">那先不买了</button><button class="wide" data-v="go">还是记下来</button></div>`, pickOne);
    if (v !== 'go') toast('好，这次就不记了。');
    return v === 'go';
  }
  async function popSoon({ list }) {
    const food = list.every(a => /[厨食餐饮茶奶米菜果]|冰箱|冷冻|冷藏/.test(boxOf(a.item.boxId)?.name || '')), n = list[0].days;
    await sheet(food ? '先吃我！' : '我们快到期了', `<div class="bx soon">${svg('bb0', '0 0 400 340')}<span class="in" data-n="${list.length}">${list.map(a => photo(a.item)).join('')}</span>${svg('bf0', '0 0 400 340')}<span class="lb"><span class="hand">${n ? n === 1 ? '明天到期' : `还剩${n}天` : '今天到期'}</span></span></div>
      <div class="list">${list.map(a => row(a.item, true)).join('')}</div><button class="solid big wide" style="margin-top:14px" data-v="ok">知道了</button>`, pickOne);
  }
  async function popCheck({ list }) {
    const ids = list.map(x => x.id), before = []; let done = false;
    await sheet('一分钟盘点', '<div id="ck"></div>', (d, close) => {
      d.addEventListener('input', e => e.stopPropagation(), true);   // every answer is stored at once: nothing to lose
      let busy = false; const box = $('#ck', d);
      const draw = () => {
        const i = before.length, x = itemOf(ids[i]);
        box.innerHTML = `<p class="soft">${i ? '' : `有几件东西，${who()}不太确定了。`}第${i + 1}件，共${ids.length}件</p><div class="ck">${photo(x)}<h3>${esc(x.name)}</h3><p class="soft">${esc([boxOf(x.boxId)?.name, x.place].filter(Boolean).join('，'))}</p></div>
          <div class="stack">${x.qty > 1 ? stepper('k-qty', '还有几份？', x.qty) : ''}<button class="solid big wide" data-a="have">还有</button><div class="two"><button class="big" data-a="low">快没了</button><button class="big" data-a="gone">没了</button></div>${i ? `<button class="wide" data-a="back">${icon('undo')}点错了，回上一件</button>` : ''}</div>`;
        fillPhotos(box); bindStep(box);
        $$('[data-a]', box).forEach(b => b.onclick = async () => {
          if (busy) return; busy = true;
          try {
            if (b.dataset.a === 'back') { await commit(before[before.length - 1]); before.pop(); return draw(); }
            const old = itemOf(x.id), n = copy(old), q = $('#k-qty', box), left = q ? intOf(q.value) : x.qty;
            if (left == null) return toast('数量要填整数，最多9999。');
            L.answer(n, left ? b.dataset.a : 'gone', left, L.today()); await commit(n); before.push(old);
            if (before.length < ids.length) draw(); else { done = true; close(); }
          } catch (e) { console.error(e); toast('没有保存成功，请再试一次。'); } finally { busy = false; }
        });
      };
      draw();
    });
    if (before.length) render();
    if (done) toast('盘点好了，数字又准了。');
  }
  async function popYear({ review: r }) {
    const li = (t, b, s) => `<li><span class="soft">${t}</span><span><b>${b}</b>${s ? `<br><span class="soft">${s}</span>` : ''}</span></li>`;
    await sheet(`${r.year}年，${who()}的总结`, `${talk(`<p>这一年，你家用完了<b>${r.total}份</b>东西，一共${r.kinds}种。${who()}都记着呢。</p>`)}<ul class="hist num year">${li('用得最多', r.top.map(a => `${esc(a.item.name)} ${a.n}份`).join('<br>'))}${r.longest ? li('最耐用', esc(r.longest.item.name), `一份能用${r.longest.days}天`) : ''}${r.drop ? li('降价最多', esc(r.drop.item.name), `${showDate(r.drop.date)}，比前一次便宜${Math.max(1, Math.round(r.drop.pct))}%`) : ''}</ul><p class="soft" style="margin:12px 0">想留着就截个图。这些只在你手机里。</p><button class="solid big wide" data-v="ok">新的一年，继续收着</button>`, pickOne);
  }
  // At most one a day, on the home page, and never on top of something the user is doing
  async function popUp() {
    if (!ready || running || moving || shareText || finding || document.hidden || route()[0] !== 'home' || $('dialog[open]') || document.activeElement === $('#find')) return;
    const p = L.nextPop(state.items, state.set, L.today()); if (!p) return;
    running = true;
    try { await remember(p.keys, { popDay: L.today(), ...(p.type === 'check' ? { checkDay: L.today() } : {}) }); await { year: popYear, soon: popSoon, check: popCheck }[p.type](p); }
    catch (e) { console.error(e); } finally { running = false; setTimeout(openShare); }
  }
  const popLater = () => setTimeout(popUp, 900);

  /* ---------- boxes ---------- */
  const nameBox = (title, v) => sheet(title, `<form class="stack">${inp('b-name', '盒子的名字', v, 'maxlength="12" autocomplete="off" placeholder="比如：药箱"')}<p class="err" id="e-b" role="alert"></p><button class="solid big wide">好了</button></form>`,
    (d, close) => { $('form', d).onsubmit = e => { e.preventDefault(); const n = $('#b-name', d).value.trim(); if (!n) { $('#e-b', d).textContent = '盒子要有个名字。'; return; } if (n !== v && state.boxes.some(b => b.name === n)) { $('#e-b', d).textContent = '已经有一个同名的盒子了。'; return; } close(n); }; });
  async function newBox() {
    const name = await nameBox('新盒子', ''); if (!name) return null;
    const b = { id: uid(), name, order: Math.max(-1, ...state.boxes.map(y => y.order)) + 1, look: state.boxes.length % 3, demo: false };
    await DB.write(s => s.boxes.put(b)); state.boxes.push(b); render(); return b;
  }
  const removeItems = (s, xs) => xs.forEach(x => { s.items.delete(x.id); if (x.photo) s.photos.delete(x.photo); });
  function forget(xs) { state.items = state.items.filter(x => !xs.includes(x)); xs.forEach(x => x.photo && dropUrl(x.photo)); }

  /* ---------- used up ---------- */
  async function carry(x) {
    const d = document.createElement('dialog'); d.className = 'stage';
    const c = state.set.cat, vb = '0 0 640 470', w = innerWidth;
    d.innerHTML = `<div class="in"><h2>${esc(x.name)}，收走了</h2><svg class="floor" viewBox="0 0 1000 20" preserveAspectRatio="none">${ART.rule}</svg><div class="prop">${photo(x)}</div><div class="walk">${svg('walk0_' + c, vb)}${svg('walk1_' + c, vb)}<div class="prop" style="left:54px;top:115px" hidden>${photo(x)}</div>${svg(!isCat() ? 'hold' : 'ijkl'.includes(c) ? 'fangs2' : 'fangs', vb, 'fang')}</div></div>`;
    $$('.prop .ph', d).forEach(p => { p.style.width = p.style.height = '100%'; });
    document.body.append(d); fillPhotos(d); d.showModal();
    let skip; const skipped = new Promise(r => { skip = r; }); d.addEventListener('click', skip); d.addEventListener('close', skip);
    const [ground, held] = $$('.prop', d), cat = $('.walk', d), [f0, f1] = $$('.walk>svg', d), wait = ms => new Promise(r => setTimeout(r, ms));
    f1.style.visibility = 'hidden';
    const grab = () => { ground.hidden = true; held.hidden = false; };
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { grab(); await Promise.race([skipped, wait(1400)]); }
    else {
      let n = 0; const legs = setInterval(() => { n ^= 1; f0.style.visibility = n ? 'hidden' : ''; f1.style.visibility = n ? '' : 'hidden'; cat.style.marginTop = n ? '-4px' : '0'; }, 150);
      const move = (a, b, ms) => { cat.style.transform = `translateX(${b}px)`; return cat.animate([{ transform: `translateX(${a}px)` }, { transform: `translateX(${b}px)` }], { duration: ms, easing: 'linear' }).finished.catch(() => {}); };
      await Promise.race([skipped, (async () => { await move(w / 2 + 120, 0, 950); grab(); held.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], 420); await wait(320); await move(0, -w / 2 - 260, 1050); })()]);
      clearInterval(legs);
    }
    d.close(); d.remove();
  }
  async function used(x) {
    const n = copy(x), e = L.finish(n, L.today(), uid()); await commit(n);
    await carry(n); render();
    let saved = Promise.resolve();   // a changed day is stored before the answer is
    const v = await sheet(n.qty ? `还剩${n.qty}份` : '最后一份用完了', `<p style="font-size:18px">记下了。要回购吗？</p><div class="stack" style="margin-top:14px"><button class="solid big wide" data-v="want">要，提醒我买</button><button class="big wide" data-v="no">先不买</button><label>用完的日期<input type="date" id="u-date" value="${e.date}" max="${L.today()}"></label><button class="wide" data-v="undo">${icon('undo')}点错了，撤销</button></div>`,
      (d, close) => {
        const move = guard(async t => { const y = copy(itemOf(n.id)); L.moveFinish(y, y.log[y.log.length - 1], t); await commit(y); });
        $('#u-date', d).addEventListener('change', ev => { const t = ev.target.value; if (!L.isDate(t) || t > L.today()) { ev.target.value = L.today(); toast(t ? '日期不能晚于今天。' : '要有个日期，先记成今天。'); } const to = ev.target.value; saved = saved.then(() => move(to)); });
        d.addEventListener('input', ev => ev.stopPropagation(), true);
        $$('[data-v]', d).forEach(b => b.onclick = () => close(b.dataset.v));
      });
    await saved;
    if (v === 'undo') return undo(n.id, e.id);
    if (v) { const y = copy(itemOf(n.id)); y.rebuy = v; await commit(y); if (v === 'want') toast('放进“该买了”了。'); }
    render();
  }
  async function undo(id, log) { const y = copy(itemOf(id)); L.undoFinish(y, log); await commit(y); render(); toast(isCat() ? '撤销了，猫又叼回来了。' : `撤销了，${who()}又抱回来了。`); }

  // Taps on "减1" that can still be taken back, newest last. Any other change to the item replaces the object and ends that.
  let taken = { item: null, steps: [] };
  const canPutBack = x => taken.item === x && taken.steps.length > 0;
  async function reduce(id) {
    const x = itemOf(id), n = copy(x), was = L.reduce(n); if (!was) return;
    was.checked = x.checked; if (!x.demo) n.checked = L.today();   // who corrects the count knows it
    await commit(n); taken = { item: n, steps: [...(canPutBack(x) ? taken.steps : []), was] };
    render(); refocus('reduce', 'putBack'); toast(`改成${n.qty}份了，不算用完。`);
  }
  async function putBack(id) {
    const x = itemOf(id); if (!canPutBack(x)) return;
    const n = copy(x); const was = taken.steps[taken.steps.length - 1]; L.undoReduce(n, was); if (was.checked) n.checked = was.checked; else delete n.checked;
    await commit(n); taken = { item: n, steps: taken.steps.slice(0, -1) };
    render(); refocus('putBack', 'reduce'); toast(`撤销了，还是${n.qty}份。`);
  }
  // Drawing the page again drops the focus; keyboards and screen readers go on where they were
  const refocus = (...acts) => { const b = acts.map(a => $(`[data-act=${a}]:not(:disabled)`, view)).find(Boolean); if (b) b.focus({ preventScroll: true }); };

  /* ---------- backup ---------- */
  async function exportAll() {
    const photos = []; for (const p of await DB.all('photos')) if (p.buf) photos.push({ id: p.id, data: bytesToData(p) });
    const { theme, cat, low, exp } = state.set, cur = lastCur();
    const text = JSON.stringify({ app: 'home-stash', version: L.backupVersion(state.items), exported: L.today(), settings: { theme, cat, low, exp, cur }, boxes: state.boxes, items: state.items, photos }), blob = native ? null : new Blob([text], { type: 'application/json' });
    const filename = `maoshouzhe-${L.today()}.json`;
    if (native) {
      native.backupStart();
      for (let i = 0, end; i < text.length; i = end) {
        end = Math.min(text.length, i + 500000); if (/[\ud800-\udbff]/.test(text[end - 1]) && end < text.length) end--;   // never through an emoji
        native.backupPart(text.slice(i, end));
      }
      const ok = await new Promise(r => { window.appSaved = r; native.backupSave(filename); });
      if (!ok) { toast('没有保存文件。'); return; }
    } else if (downloads() || inFrame) {
      const api = downloads() && await Promise.race([downloads(), new Promise(r => setTimeout(r, 6000, null))]);
      if (!api) { await ask('这个页面不能存文件', '试用链接在你这里不允许保存文件。用正式网址打开的版本可以导出。', [['', '知道了']]); return; }
      try { await api.save({ filename, data: blob }); } catch (e) { console.warn(e); toast('没有保存文件。'); return; }
    } else if (iOS && navigator.canShare && navigator.canShare({ files: [new File([blob], filename, { type: blob.type })] })) {
      // A home screen app on iOS cannot download. Sharing needs a fresh tap, hence the question
      if (!await ask('备份做好了', '点下面的按钮，再选“存储到文件”。', [['y', '保存备份'], ['', '先不存']])) return;
      try { await navigator.share({ files: [new File([blob], filename, { type: blob.type })] }); } catch (e) { console.warn(e); toast('没有保存文件。'); return; }
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    state.set.backup = L.today(); await saveSet(); render(); toast('备份导出了，记得存到安全的地方。');
  }
  async function importFile(f) {
    // Any file can be picked: a look at the start keeps a long video out of the memory
    let b; try { b = L.readBackup(f.size < 1e6 || (await f.slice(0, 400).text()).includes('home-stash') ? await f.text() : '{}'); } catch (e) { return ask('导入不了', e.message, [['', '知道了']]); }
    const mine = state.items.filter(x => !x.demo).length;
    const how = await ask('导入这个备份？', `里面有${b.boxes.length}个盒子、${b.items.length}件东西、${b.photos.length}张照片${b.exported ? `，${showDate(b.exported)}导出` : ''}。你现在有${mine}件自己的东西。`, [['merge', '合并，两边都留着'], ['replace', '用备份替换现在的全部'], ['', '取消']]);
    if (!how) return;
    if (how === 'replace' && mine && !await ask('现在的东西会被换掉', `你现在的${mine}件东西和照片会删掉，换成备份里的。`, [['y', '替换'], ['', '取消']])) return;
    const m = how === 'merge' ? L.merge(state, b, uid) : b, photos = m.photos.map(p => dataToPhoto(p.id, p.data));
    await DB.write(s => {
      if (how === 'replace') { s.boxes.clear(); s.items.clear(); s.photos.clear(); s.meta.delete('draft'); Object.assign(state.set, b.settings); s.meta.put(state.set); }
      if (m.dropPhotos) m.dropPhotos.forEach(k => s.photos.delete(k));
      m.boxes.forEach(x => s.boxes.put(x)); m.items.forEach(x => s.items.put(x)); photos.forEach(x => s.photos.put(x));
    });
    [...urls.keys()].forEach(dropUrl); await load(); applyLook(); go('home'); render(); toast(how === 'merge' && !m.items.length ? '备份里的东西这里都有了。' : `导入好了，${m.items.length}件东西。${m.both ? `${m.both}件两边不一样，都留着了。` : ''}`);
  }

  /* ---------- taps ---------- */
  const A = {
    async view({ id }) { const src = await photoUrl(itemOf(id).photo); if (src && !$('.pic.no')) await viewPhoto(src).catch(() => toast('这张照片打不开。')); },
    back() { step = 'pop'; const [p, id] = route(), x = p === 'item' && itemOf(id); if (history.state && history.state.inner) history.back(); else go(x ? 'box-' + x.boxId : 'home'); },
    find() { const on = !finding; endFind(); finding = on; render(); $(on ? '#find' : '.ttl [data-act=find]').focus(); },
    async copyList() {
      const xs = state.items.filter(x => alertsOf(x).some(a => a.type === 'buy' || a.type === 'out')), text = L.shoppingList(xs, L.today());
      try { if (native) native.copy(text); else await navigator.clipboard.writeText(text); toast(`复制了${xs.length}件，去微信里粘贴吧。`); }
      catch { await sheet('长按下面的字来复制', `<textarea id="list-text" readonly rows="${Math.min(12, xs.length + 2)}">${esc(text)}</textarea>`, d => { $('textarea', d).onfocus = e => e.target.select(); }); }
    },
    async backupLater() { state.set.later = L.addDays(L.today(), 7); await saveSet(); render(); toast('好，7天后再说。'); },
    purr() { lineNo++; const l = LINES[state.set.cat]; $('.say').textContent = l[lineNo % l.length]; },
    async newBox() { await newBox(); },
    async editBox({ id }) {
      const b = boxOf(id), a = await ask(b.name, '', [['name', '改名字'], ['del', '删除盒子'], ['', '取消']]);
      if (a === 'name') { const name = await nameBox('改名字', b.name); if (name) { const n = { ...b, name, demo: false }; await DB.write(s => s.boxes.put(n)); Object.assign(b, n); render(); } }
      if (a === 'del') {
        const xs = inBox(id), others = state.boxes.filter(y => y !== b);
        const h = xs.length ? await ask(`里面还有${xs.length}件东西`, '', [...(others.length ? [['move', '搬到别的盒子']] : []), ['all', `连${xs.length}件东西一起删掉`], ['', '取消']]) : await ask(`删除“${b.name}”？`, '', [['all', '删除'], ['', '取消']]);
        if (!h) return;
        let to; if (h === 'move') { to = await ask('搬到哪个盒子？', '', others.map(y => [y.id, y.name])); if (!to) return; }
        const moved = xs.map(x => ({ ...x, boxId: to }));
        await DB.write(s => { s.boxes.delete(id); if (to) moved.forEach(x => s.items.put(x)); else removeItems(s, xs); });
        if (to) xs.forEach((x, i) => Object.assign(x, moved[i])); else forget(xs);
        state.boxes = others; history.replaceState(null, '', '#home'); render(); toast('盒子收起来了。');
      }
    },
    async add({ box }) {
      const a = await ask('收进来', '', [['hand', '自己填'], ['paste', '粘贴购物分享']]);
      if (a === 'hand') { const n = await itemForm(blank({ boxId: box || state.boxes[0]?.id || '' }), true); if (n) { render(); go('item-' + n.id); toast('收好了。'); } }
      if (a === 'paste') { const p = await pasteSheet(); if (p && await stillWant(p)) { const n = await linkForm(null, null, p); if (n) { render(); go('item-' + n.id); toast('存好了。'); } } }
    },
    async edit({ id }) { if (await itemForm(itemOf(id))) { render(); toast('改好了。'); } },
    async del({ id }) { const x = itemOf(id); if (!await ask(`删除“${x.name}”？`, '照片、链接和用完记录会一起删掉，不能恢复。', [['y', '删除'], ['', '取消']])) return; await DB.write(s => removeItems(s, [x])); forget([x]); history.replaceState(null, '', '#box-' + x.boxId); render(); toast('删掉了。'); },
    used: ({ id }) => used(itemOf(id)), undo: ({ id }) => undo(id), reduce: ({ id }) => reduce(id), putBack: ({ id }) => putBack(id),
    async noBuy({ id }) { const n = copy(itemOf(id)); n.rebuy = 'no'; await commit(n); render(); },
    async restock({ id }) {
      const x = itemOf(id), r = await sheet('买回来了', `<form class="stack" novalidate>${stepper('r-qty', '买了几份', 1)}${priceRow('r-price', '价格（可不填）', '', lastCur())}<div class="two">${inp('r-buy', '购买日', L.today(), 'type="date"')}${inp('r-start', '开始使用日', x.qty ? x.startDate : L.today(), 'type="date"')}</div>${inp('r-exp', '新的到期日（可不填）', x.qty ? x.expDate : '', 'type="date"')}<div ${L.predict(x)?.auto ? 'hidden' : ''}>${inp('r-manual', '大约哪天用完（可不填）', '', 'type="date"')}${x.qty && x.manualDate ? `<p class="soft" style="margin-top:6px">原来填的是${showDate(x.manualDate)}，买了新的，要重新算。</p>` : ''}</div><p class="err" id="e-r" role="alert"></p><button class="solid big wide">放回盒子</button></form>`,
        (d, close) => { bindStep(d); $('form', d).onsubmit = e => { e.preventDefault(); const v = i => $('#' + i, d).value.trim(), qty = intOf(v('r-qty')), price = v('r-price') ? L.parsePrice(v('r-price')) : null; const bad = !qty ? '至少买一份吧。' : v('r-price') && price == null ? '价格要填数字，比如 39.9。' : ''; $('#e-r', d).textContent = bad; if (!bad) close({ qty, price, cur: v('r-price-cur'), buyDate: v('r-buy'), startDate: v('r-start'), expDate: v('r-exp'), manualDate: v('r-manual') }); }; });
      if (!r) return; const n = copy(x); L.empty(n); n.qty = Math.min(9999, n.qty + r.qty); if (r.price != null) Object.assign(n, { price: r.price, cur: r.cur }); Object.assign(n, { buyDate: r.buyDate, startDate: r.startDate, expDate: r.expDate, manualDate: r.manualDate, rebuy: '', checked: L.today() }); await commitOwn(n); render(); toast(`放好了，现在有${n.qty}份。`);
    },
    async manual({ id }) {
      const x = itemOf(id), v = await sheet('大约哪天用完？', `<form class="stack">${inp('m-date', '日期', x.manualDate || L.addDays(L.today(), 30), 'type="date"')}<button class="solid big wide">记下</button>${x.manualDate ? '<button type="button" class="wide" id="m-no">不用提醒</button>' : ''}</form>`, (d, close) => { $('form', d).onsubmit = e => { e.preventDefault(); const t = $('#m-date', d).value; if (L.isDate(t)) close(t); }; const n = $('#m-no', d); if (n) n.onclick = () => close('none'); });
      if (!v) return; const n = copy(x); n.manualDate = v === 'none' ? '' : v; await commitOwn(n); render();
    },
    async moveLog({ id, log }) {
      const v = await sheet('哪天用完的？', `<form class="stack">${inp('g-date', '日期', itemOf(id).log.find(e => e.id === log).date, `type="date" max="${L.today()}"`)}<p class="err" id="e-g" role="alert"></p><button class="solid big wide">保存</button></form>`, (d, close) => { $('form', d).noValidate = true; $('form', d).onsubmit = e => { e.preventDefault(); const t = $('#g-date', d).value; if (!L.isDate(t) || t > L.today()) { $('#e-g', d).textContent = '日期不能晚于今天。'; return; } close(t); }; });
      if (!v) return; const n = copy(itemOf(id)); L.moveFinish(n, n.log.find(e => e.id === log), v); await commitOwn(n); render();
    },
    async addLink({ id }) { const x = itemOf(id), p = await pasteSheet(x); if (p && await linkForm(x, null, p === 'hand' ? null : p)) { render(); toast('链接存好了。'); } },
    async newPrice({ id, link }) {
      const l = itemOf(id).links.find(y => y.id === link), h = L.latest(l);
      const r = await sheet('现在多少钱？', `<form class="stack" novalidate><p class="soft">上次 ${showDate(h.date)}：${L.money(h.total, h.cur)}${h.amount ? `，${h.amount} ${h.unit}` : ''}</p>${priceFields({ ...h, cur: L.currency(h.cur), total: '' })}<p class="err" id="e-n" role="alert"></p><button class="solid big wide">记下新价格</button></form>`, (d, close) => { bindPrice(d); $('form', d).onsubmit = e => { e.preventDefault(); const { rec, bad } = readPrice(d); $('#e-n', d).textContent = bad; if (!bad) close(rec); }; });
      if (!r) return; const n = copy(itemOf(id)), k = n.links.find(y => y.id === link); k.history.push(r); await commitOwn(n); render(); const t = L.trend(k); toast({ up: `涨价了，${who()}皱了皱眉。`, down: `降价了，${who()}点了点头。`, same: '价格没变。', na: '记下了。' }[t.dir]);
    },
    async linkMore({ id, link }) {
      const l = itemOf(id).links.find(y => y.id === link), hs = l.history;
      const v = await sheet('价格记录', `<ul class="hist num">${hs.map((h, i) => { const u = L.unitPrice(h); return `<li><span>${showDate(h.date)}<br><span class="soft">${L.money(h.total, h.cur)}${h.amount ? `，${h.amount} ${h.unit}` : ''}</span></span><span style="text-align:right"><b>${u ? L.money(u.value, h.cur) + '/' + u.per : ''}</b><br>${i ? trendText(L.change(hs[i - 1], h), h.cur) : '<span class="soft">第一次记</span>'}</span></li>`; }).reverse().join('')}</ul><div class="stack" style="margin-top:14px"><button class="wide" data-v="edit">${icon('pencil')}编辑链接</button><button class="wide" data-v="del">${icon('trash')}删除链接</button></div>`, (d, close) => $$('[data-v]', d).forEach(b => b.onclick = () => close(b.dataset.v)));
      if (v === 'edit' && await linkForm(itemOf(id), l)) render();
      if (v === 'del' && await ask('删除这个链接？', '价格记录会一起删掉。', [['y', '删除'], ['', '取消']])) { const n = copy(itemOf(id)); n.links = n.links.filter(y => y.id !== link); await commitOwn(n); render(); }
    },
    async more({ id }) { const a = await ask(itemOf(id).name, '', [['edit', '编辑'], ['del', '删除'], ['', '取消']]); if (a) await A[a]({ id }); },
    async looks() { const v = await sheet('外观', `<div class="looks">${lookButtons('')}</div>`, pickOne); if (v) await A.look({ v }); },
    async cats() { const v = await sheet('管家', `<div class="cats">${catButtons()}</div>`, pickOne); if (v) await A.cat({ v }); },
    async look({ v }) { state.set.ios = false; state.set.theme = v; applyLook(); await saveSet(); render(); },
    async cat({ v }) { state.set.cat = v; lineNo = 0; applyLook(); await saveSet(); render(); },
    async notifyOn() {
      const ok = await new Promise(r => { window.appPermission = r; native.askNotify(); });
      if (ok) { native.setNotify(true, native.notifyHour()); render(); toast(`打开了，${who()}会记得叫你。`); }
      else if (await ask('手机没有允许通知', '要在系统设置里允许“猫收着”发通知。', [['y', '去系统设置'], ['', '先算了']])) { allowing = true; native.openNotifySettings(); }
    },
    notifyOff() { native.setNotify(false, native.notifyHour()); render(); toast('关掉了。'); },
    notifyTest() { native.testNotify(); toast('发出去了，看看通知栏。'); },
    export: exportAll,
    async clearDemo() {
      const xs = state.items.filter(x => x.demo), rest = state.items.filter(x => !x.demo), bs = state.boxes.filter(b => b.demo && !rest.some(x => x.boxId === b.id));
      if (!await ask('清空示例？', `会删掉${xs.length}件示例和空出来的示例盒子。你自己加的、改过内容的都会留下。`, [['y', '清空'], ['', '取消']])) return;
      const kept = state.boxes.filter(b => b.demo && !bs.includes(b)).map(b => ({ ...b, demo: false }));
      await DB.write(s => { removeItems(s, xs); bs.forEach(b => s.boxes.delete(b.id)); kept.forEach(b => s.boxes.put(b)); });
      forget(xs); state.boxes = state.boxes.filter(b => !bs.includes(b)); kept.forEach(k => Object.assign(boxOf(k.id), k)); go('home'); render(); toast('清空了，现在都是你的地盘。');
    }
  };
  let running = false;
  // The surprise: "设置" held for two seconds on a phone, there and back
  let holding = 0, held = false;
  if (secret) {
    let from; const stop = () => { clearTimeout(holding); holding = 0; };
    dock.addEventListener('pointerdown', e => {
      stop(); if (!e.isPrimary || e.button || !e.target.closest('[data-go=set]')) return;
      from = { x: e.clientX, y: e.clientY };
      holding = setTimeout(guard(async () => {
        holding = 0; if (!ready || running || $('dialog[open]')) return;
        held = true; state.set.ios = !state.set.ios; const first = !state.set.met; state.set.met = true;
        glide('melt', () => { applyLook(); render(); }); if (first) toast('这都能发现吗？', 1000);
        await saveSet();
      }), 2000);
    });
    document.addEventListener('pointerdown', () => { held = false; }, true);
    document.addEventListener('pointermove', e => { if (holding && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 14) stop(); });
    ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, stop));
    dock.addEventListener('contextmenu', e => e.preventDefault());
  }
  document.addEventListener('click', async e => {
    if (held) { held = false; return; }   // the finger that just changed the look
    const g = e.target.closest('[data-go]'); if (g) { step = g.closest('#dock') ? '' : 'push'; if (g.closest('#dock') || !query.trim()) endFind(); if (g.dataset.go === 'home' && route()[0] === 'home') render(); location.hash = g.dataset.go; history.replaceState({ inner: true }, ''); return; }
    const b = e.target.closest('#view [data-act], #dock [data-act]'); if (!b || running) return;
    running = true; try { await guard(A[b.dataset.act])(b.dataset); } finally { running = false; setTimeout(openShare); }
  });
  view.addEventListener('input', e => { if (e.target.id === 'find') { query = e.target.value; found(); } });
  view.addEventListener('keydown', e => { if (e.target.id === 'find' && e.key === 'Enter' && !e.isComposing) e.target.blur(); });
  view.addEventListener('change', guard(async e => {
    const t = e.target;
    if (t.id === 'low' || t.id === 'exp') { state.set[t.id] = Number(t.value); await saveSet(); render(); }
    if (t.id === 'hour') native.setNotify(true, Number(t.value));
  }));

  /* ---------- Android app ---------- */
  const notifyOn = () => native.notifyOn();
  let shareText = '', ready = false;
  function syncNative() {
    if (!native) return;
    const list = L.reminders(state.items, L.today(), lead()), d = L.backupDay(state.items, state.set);
    // Overdue: at the next hour of reminding. The key keeps the day it was due, so it is still sent only once
    if (d) list.push({ key: 'backup:' + d, item: '', date: d < L.today() ? L.today() : d, text: state.set.backup ? `该备份了，${who()}怕把东西弄丢` : '还没有备份过，存一份更放心' });
    native.setReminders(JSON.stringify(list));
  }
  async function openShare() {
    if (!ready || !shareText || running || moving || $('dialog[open]')) return;
    const t = shareText; shareText = ''; running = true;
    try { const p = L.parseShare(t), n = await stillWant(p) && await linkForm(null, null, p); if (n) { render(); go('item-' + n.id); toast('存好了。'); } } finally { running = false; }
  }
  window.appShare = t => { shareText = String(t); openShare(); };
  let allowing = false;   // sent to the system settings to allow notifications
  function allowed() {
    if (!allowing) return; allowing = false;
    native.setNotify(true, native.notifyHour());
    if (notifyOn()) toast(`打开了，${who()}会记得叫你。`); else native.setNotify(false, native.notifyHour());
  }
  window.appResume = () => {
    allowed();
    if (ready && look() === 'material') applyLook();   // the wallpaper or dark mode may have changed meanwhile
    if (ready && !$('dialog[open]') && document.activeElement !== $('#find')) { render(); popLater(); }
  };
  // The back key: closes a sheet, else goes up, else (false) leaves the app
  window.appBack = () => {
    const d = $$('dialog[open]').pop();
    if (d) { ($('[data-x]', d) || d).click(); return true; }
    const p = route()[0];
    if (p === 'home' && finding) { endFind(); render(); return true; }
    if (p === 'home' || !ready) return false;
    if (p === 'box' || p === 'item') A.back(); else go('home');
    return true;
  };

  /* ---------- start ---------- */
  async function load() {
    const [boxes, items, s] = await Promise.all([DB.all('boxes'), DB.all('items'), DB.get('meta', 'settings')]);
    state.boxes = boxes.sort((a, b) => a.order - b.order); state.items = items; if (s) state.set = { ...state.set, ...s };
    return !!s;
  }
  const samplePhotos = () => Object.entries(window.SAMPLES).map(([n, data]) => dataToPhoto('demo-p-' + n, data));
  // Photos kept as Blobs by the first version: turn them into bytes, and restore the examples' photos
  async function mend() {
    if (state.set.photoFormat === 2) return;
    const good = [], demo = new Map(samplePhotos().map(p => [p.id, p])), photoOf = new Map(window.makeDemo(L).items.map(x => [x.id, x.photo]));
    for (const id of await DB.keys('photos')) {
      if (demo.has(id)) continue;
      try { const p = await DB.get('photos', id); if (p.blob) good.push({ id, type: p.blob.type || 'image/jpeg', buf: await p.blob.arrayBuffer() }); } catch (e) { console.warn('photo lost', e); }
    }
    const items = state.items.filter(x => x.demo && photoOf.has(x.id)); items.forEach(x => { x.photo = photoOf.get(x.id); });
    const used = new Set(state.items.map(x => x.photo)); state.set.photoFormat = 2;
    await DB.write(s => { good.forEach(p => s.photos.put(p)); demo.forEach(p => used.has(p.id) && s.photos.put(p)); items.forEach(x => s.items.put(x)); s.meta.put(state.set); });
  }
  // Before 1.0.1 an example stayed an example when the user added a link, a price, stock or a date to it
  async function claim() {
    const was = new Map(window.makeDemo(L).items.map(x => [x.id, x])), prices = x => x.links.reduce((n, l) => n + l.history.length, 0);
    const own = state.items.filter(x => { const o = x.demo && was.get(x.id); return o && (x.links.length > o.links.length || prices(x) > prices(o) || x.qty > o.qty || (x.manualDate && !o.manualDate)); });
    if (own.length) { own.forEach(x => { x.demo = false; }); await put(...own); }
  }
  async function seed() {
    const d = window.makeDemo(L), photos = samplePhotos(); state.set.photoFormat = 2;
    await DB.write(s => { d.boxes.forEach(b => s.boxes.put(b)); d.items.forEach(x => s.items.put(x)); photos.forEach(p => s.photos.put(p)); s.meta.put(state.set); });
    await load();
  }
  (async () => {
    try { await DB.open(); if (await load()) { await mend(); await claim(); } else await seed(); }
    catch (e) { console.error(e); view.innerHTML = `<div class="empty">${svg('peek_b')}<h2>这里存不了东西</h2><p>这个浏览器不让网页保存数据。请关掉无痕模式，或者换成 Chrome 打开。</p></div>`; return; }
    noteSince(); applyLook(); render(); downloads(); ready = true;
    running = true; resumeDraft().catch(e => { console.error(e); }).then(asked => { running = false; openShare(); if (!asked) popLater(); });
    if ('serviceWorker' in navigator && !inFrame && !native && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
