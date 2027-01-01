// Pure rules: dates, unit prices, share-text parsing, predictions, backup checks. No DOM, no storage.
(function (root) {
  'use strict';
  const DAY = 86400000;
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && toDate(s) !== null && ymd(toDate(s)) === s;
  function toDate(s) { const [y, m, d] = s.split('-').map(Number); const x = new Date(y, m - 1, d); return isNaN(x) ? null : x; }
  const dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const daysBetween = (a, b) => dayNo(b) - dayNo(a);
  function addDays(s, n) { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); }

  // Units. Units of the same kind convert into each other; every other pair is not comparable.
  const UNITS = {};
  const def = (kind, factor, name, ...alias) => { UNITS[name] = { kind, factor, name, alias: [name, ...alias] }; };
  def('mass', 1, '克', 'g'); def('mass', 1000, '千克', 'kg', '公斤'); def('mass', 500, '斤'); def('mass', 28.349523, '盎司', 'oz'); def('mass', 453.59237, '磅', 'lb');
  def('volume', 1, '毫升', 'ml'); def('volume', 1000, '升', 'l');
  def('length', 1, '米', 'm'); def('length', .01, '厘米', 'cm');
  for (const u of ['抽', '张', '片', '粒', '颗', '枚', '个', '只', '块', '条', '支', '节', '卷', '瓶', '罐', '包', '袋', '盒', '提', '箱']) def(u, 1, u);
  UNITS['支'].alias.push('根');
  const PER = { mass: [100, '100克'], volume: [100, '100毫升'], length: [1, '米'] };
  const perOf = kind => PER[kind] || [1, kind];
  // What a pack holds is the finer unit: 24包×110抽 is counted in 抽.
  const COARSE = ['箱', '提', '盒', '袋', '包', '罐', '瓶', '卷', '支', '条', '块', '个', '只'];
  const rank = u => { if (u === '厘米') return -1; const i = COARSE.indexOf(u); return i < 0 ? 99 : i; };
  const ALIAS = new Map(Object.values(UNITS).flatMap(u => u.alias.map(a => [a, u.name])));
  const UNIT_RE = [...ALIAS.keys()].sort((a, b) => b.length - a.length).join('|');

  // Every price keeps the currency the user picked. Prices from before 1.3.0 have none: they are yuan. No exchange rates,
  // so prices in different currencies are never compared.
  const CURRENCIES = { CNY: ['¥', '人民币'], USD: ['US$', '美元'], EUR: ['€', '欧元'], GBP: ['£', '英镑'], JPY: ['JP¥', '日元'], KRW: ['₩', '韩元'], TWD: ['NT$', '新台币'], HKD: ['HK$', '港币'],
    MOP: ['MOP$', '澳门元'], SGD: ['S$', '新加坡元'], MYR: ['RM', '马来西亚令吉'], THB: ['฿', '泰铢'], CAD: ['CA$', '加元'], AUD: ['A$', '澳元'] };
  const currency = c => typeof c === 'string' && Object.prototype.hasOwnProperty.call(CURRENCIES, c) ? c : 'CNY';
  const currencyName = c => CURRENCIES[currency(c)].join(' ');

  const half = s => String(s == null ? '' : s).replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  // "110", "24×110", "24*110" → number, or null
  function parseAmount(s) {
    const t = half(s).replace(/[,，\s]/g, '');
    if (!/^\d+(\.\d+)?([*xX×✕]\d+(\.\d+)?)*$/.test(t)) return null;
    const v = t.split(/[*xX×✕]/).reduce((a, b) => a * Number(b), 1);
    return v > 0 && isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
  }
  function parsePrice(s) {
    const t = half(s).replace(/[¥￥,，\s元]/g, '');
    return /^\d+(\.\d+)?$/.test(t) && Number(t) < 1e8 ? Number(t) : null;
  }
  // Finds "110抽*24包", "24包×110抽", "3kg", "500ml*2", "2*500ml", "110抽24包", "500ml/瓶 2瓶装" in a product name
  const NOT_WORD = '(?![a-wyz]|x(?!\\s*\\d))';   // "100gb" is no 100 g, but the x in "500mlx2" multiplies
  const PACKS = ['箱', '提', '盒', '袋', '包', '罐', '瓶', '卷'], PIECES = ['抽', '张', '片', '粒', '颗', '枚', '节'];
  // Side by side without a sign: pieces and the pack they come in, or what one pack holds ("/瓶") and how many of that pack.
  // Not a weight beside a pack: "750g 30包" is usually the total
  const belong = (a, b) => b.nums.length === 1 && b.units.length === 1 && PACKS.includes(b.units[0]) && (a.per ? a.per === b.units[0] : a.units.length === 1 && PIECES.includes(a.units[0]));
  function findAmount(name) {
    const num = '\\d+(?:\\.\\d+)?', text = String(name);
    const part = `(${num})\\s*(${UNIT_RE})${NOT_WORD}(?:\\s*[/／每]\\s*(?:${UNIT_RE}))?`;
    const re = new RegExp(`(?:(?<![\\w.])(?:${num}\\s*[*xX×✕]\\s*)+)?${part}(?:\\s*[*xX×✕]\\s*${num}\\s*(?:(?:${UNIT_RE})${NOT_WORD}(?:\\s*[/／]\\s*(?:${UNIT_RE}))?)?)*`, 'gi');
    const found = [];
    for (const m of text.matchAll(re)) {
      let parts = [];
      for (const p of m[0].split(/[*xX×✕]/)) {
        const q = p.trim().match(new RegExp(`^(${num})\\s*(${UNIT_RE})?`, 'i'));
        if (!q) continue;
        const u = q[2] && (ALIAS.get(q[2].toLowerCase()) || q[2]);
        // "20x30cm" is a size, not an amount
        if (u === '厘米' && parts.length && !parts[parts.length - 1].u) { while (parts.length && !parts[parts.length - 1].u) parts.pop(); continue; }
        if (u === '米' && !parts.some(x => x.u)) parts = [];
        parts.push({ n: q[1], u });
      }
      // So are "45cm*50cm", "1.5m*2m" and the width in "30cm*100m"
      const count = u => parts.filter(x => x.u === u).length;
      if (count('厘米') && parts.filter(x => x.u).length > 1) parts = parts.filter(x => x.u !== '厘米');
      if (count('米') > 1) parts = parts.filter(x => x.u !== '米');
      const nums = parts.map(x => x.n), units = parts.filter(x => x.u).map(x => x.u);
      if (!units.length) continue;
      const per = m[0].match(new RegExp(`[/／每]\\s*(${UNIT_RE})$`, 'i'));
      const c = { nums, units, per: per && (ALIAS.get(per[1].toLowerCase()) || per[1]), end: m.index + m[0].length }, last = found[found.length - 1];
      if (last && /^装?\s*$/.test(text.slice(last.end, m.index)) && (belong(last, c) || belong(c, last))) Object.assign(last, { nums: [...last.nums, ...nums], units: [...last.units, ...units], per: null, end: c.end });
      else found.push(c);
    }
    let best = null;
    for (const { nums, units } of found) {
      const unit = units.reduce((a, b) => rank(b) > rank(a) ? b : a), c = { amount: nums.join('×'), unit, parts: nums.length, r: rank(unit) };
      if (!best || c.parts > best.parts || (c.parts === best.parts && c.r > best.r)) best = c;
    }
    return best && { amount: best.amount, unit: best.unit };
  }

  function unitPrice(rec) {
    const u = rec && UNITS[rec.unit];
    if (!u || !(rec.amount > 0) || !(rec.total >= 0)) return null;
    const [n, label] = perOf(u.kind);
    return { kind: u.kind, value: rec.total / (rec.amount * u.factor) * n, per: label };
  }
  const latest = link => link.history[link.history.length - 1];
  // Links in groups of one currency and comparable units, each sorted from cheap to expensive
  function compare(links) {
    const groups = new Map(), rest = [];
    for (const link of links) {
      const up = unitPrice(latest(link));
      if (!up) { rest.push(link); continue; }
      const cur = currency(latest(link).cur), k = cur + ' ' + up.kind;
      if (!groups.has(k)) groups.set(k, { kind: up.kind, cur, per: up.per, rows: [] });
      groups.get(k).rows.push({ link, value: up.value });
    }
    const list = [...groups.values()].sort((a, b) => b.rows.length - a.rows.length);
    for (const g of list) {
      g.rows.sort((a, b) => a.value - b.value);
      for (const r of g.rows) r.cheapest = g.rows.length > 1 && r.value - g.rows[0].value < 1e-9;
    }
    return { groups: list, rest, mixed: new Set(list.map(g => g.kind)).size > 1, mixedCur: new Set(list.map(g => g.cur)).size > 1 };
  }
  function change(prev, cur) {
    if (currency(prev.cur) !== currency(cur.cur)) return { dir: 'na', why: 'cur' };
    const a = unitPrice(prev), b = unitPrice(cur);
    if (!a && !b) return moved(prev.total, cur.total, null);
    if (!a || !b || a.kind !== b.kind) return { dir: 'na' };
    return moved(a.value, b.value, b.per);
  }
  function moved(a, b, per) {
    const d = b - a;
    return { dir: Math.abs(d) < 1e-9 ? 'same' : d > 0 ? 'up' : 'down', diff: Math.abs(d), pct: a > 0 ? Math.abs(d) / a * 100 : null, per };
  }
  const trend = link => link.history.length < 2 ? null : change(link.history[link.history.length - 2], latest(link));
  function money(v, cur) {
    const sign = CURRENCIES[currency(cur)][0];
    if (v >= 1 || v === 0) return sign + v.toFixed(2).replace(/\.00$/, '');
    return sign + v.toFixed(v >= .1 ? 3 : 4).replace(/(\.\d\d\d*?)0+$/, '$1');
  }

  // Shopping apps' share text
  const PLATFORMS = [['淘宝', /淘宝|(^|\.)(tb\.cn|taobao\.com)$/], ['天猫', /天猫|(^|\.)tmall\.(com|hk)$/], ['京东', /京东|(^|\.)(jd\.com|jd\.hk|3\.cn)$/],
    ['拼多多', /拼多多|(^|\.)(yangkeduo\.com|pinduoduo\.com|pdd\.cn)$/], ['抖音', /抖音|(^|\.)(douyin\.com|jinritemai\.com)$/], ['小红书', /小红书|(^|\.)(xiaohongshu\.com|xhslink\.com)$/],
    ['1688', /1688/], ['唯品会', /唯品会|(^|\.)vip\.com$/], ['苏宁', /苏宁|(^|\.)suning\.com$/], ['闲鱼', /闲鱼|(^|\.)goofish\.com$/], ['快手', /快手|(^|\.)kuaishou\.com$/],
    ['亚马逊', /亚马逊|(^|\.)(amazon\.[a-z.]+|amzn\.(to|asia|eu)|a\.co)$/]];
  const URL_RE = /https?:\/\/[^\s<>"'“”‘’「」『』【】《》（），。！？、；：\u4e00-\u9fff]+/i;
  function hostOf(url) { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } }
  function safeUrl(s) {
    let t = String(s || '').trim(); if (!t) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(t) && /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(t)) t = 'https://' + t;
    try { const u = new URL(t); return /^https?:$/.test(u.protocol) && u.hostname ? u.href : ''; } catch { return ''; }
  }
  function findPlatform(url, text) {
    const h = hostOf(url);
    for (const [n, re] of PLATFORMS) if (h && re.test(h)) {
      if (n === '淘宝' && /【天猫/.test(text)) return '天猫';
      return n;
    }
    for (const m of String(text).matchAll(/【([^】]{1,8})】/g)) for (const [n, re] of PLATFORMS) if (re.test(m[1])) return n;
    return '';
  }
  function findPrice(text) {
    const t = text.replace(/[￥¥][A-Za-z0-9]{6,}[￥¥]/g, ' ')        // 口令, not a price
      // Money off, deposits and postage go first. Amount in front: "领20元券", "5元红包" (but not "59元券后" or "199元定金50元")
      .replace(/[领送抢用]\s*[¥￥]?\d+(?:\.\d+)?(?:元|块钱)?(?:红包|津贴|优惠(?!券))/g, ' ')
      .replace(/[¥￥]?\d+(?:\.\d+)?(?:元|块钱)?(?:无门槛|满减|大额|店铺|专属|通用|新人)?(?:(?:优惠|代金|消费|抵用|购物)?券(?!后)|(?:红包|津贴|优惠|定金|订金|运费)(?![:：]?\s*[¥￥]?\d))/g, ' ')
      // Amount behind: "满 200 减 30 元", "立减 10 元", "定金：50 元"
      .replace(/(?:满|减|省|返现?|券|优惠|降|抵扣?|红包|津贴|定金|订金|(?<![免包])运费)\s*[:：]?\s*[¥￥]?\s*\d+(?:\.\d+)?(?![\d.]*\s*[%折])\s*(?:元|块钱)?/g, ' ');
    const n = '(\\d{1,7}(?:\\.\\d{1,2})?)(?![\\d.]*[%折])';
    for (const re of [
      new RegExp(`(?:到手价?|券后价?|实付|拼单价?|活动价|秒杀价|现价|售价|价格|仅需|只要|单价)[^\\d\\n¥￥]{0,4}[¥￥]?\\s*${n}`),
      new RegExp(`(?:特惠|特价|秒杀)价?[^\\d\\n¥￥]{0,2}(?:[¥￥]\\s*${n}|${n}\\s*(?:元|块钱))`),
      new RegExp(`(?<!满|减|省|返|券|立减|优惠)[¥￥]\\s*${n}(?![A-Za-z])`),
      new RegExp(`(?<![满减省返券\\d.]|优惠)${n}\\s*(?:元|块钱)(?!券|红包|优惠|减)`)]) {
      const m = t.match(re); if (m) return Number(m[1] ?? m[2]);
    }
    return null;
  }
  function parseShare(text) {
    const src = String(text || '').trim();
    const m = src.match(URL_RE);
    const url = m ? safeUrl(m[0].replace(/[.,;:!?)\]]+$/, '')) : '';
    const platform = findPlatform(url, src);
    let name = '';
    const quoted = [...src.matchAll(/[「『]([^」』]{2,})[」』]/g)].map(x => x[1]).sort((a, b) => b.length - a.length)[0];
    if (quoted) name = quoted;
    else {
      const t = src.replace(new RegExp(URL_RE.source, 'gi'), '\n')
        .replace(/[￥¥][A-Za-z0-9]{6,}[￥¥]/g, '\n')
        .replace(/【([^】]*)】/g, (all, c) => PLATFORMS.some(p => p[1].test(c)) || /包邮|退货|赔|验货|运费险|分享/.test(c) ? '\n' : all)
        .replace(/(点击|戳|打开|复制|长按|快来|我在|我发现|我正在|去看看|搜索直接|直接打开|淘宝搜|或者|假一赔|七天|7天无理由|先用后付)[^\n，。！]*[，。！]?/g, '\n')
        .replace(/(?:到手价?|券后价?|实付|拼单价?|活动价|秒杀价|现价|售价|价格|仅需|只要)?[:：\s]*[¥￥]\s*\d+(\.\d+)?/g, '\n')
        .replace(/(?:到手价?|券后价?|实付|拼单价?|活动价|秒杀价|现价|售价|价格|仅需|只要)[:：\s]*\d+(\.\d+)?\s*元?/g, '\n')
        .replace(/(^|\s)[A-Z]{1,3}\d{2,5}(?=\s|$)/g, '\n');
      name = t.split(/\n/).map(clean).filter(s => s.length > 1).sort((a, b) => b.length - a.length)[0] || '';
    }
    name = clean(name).slice(0, 80);
    const a = findAmount(name);
    return { name, url, platform, total: findPrice(src), amount: a ? a.amount : '', unit: a ? a.unit : '' };
  }
  const clean = s => s.replace(/\s+/g, ' ').replace(/^[\s，。,.!！:：;；\-—|]+|[\s，。,.!！:：;；\-—|]+$/g, '');

  // How long one piece lasts: total days in use / pieces finished, over the last five known periods.
  // A period runs from the start of use to the day it ran out; without a start, from the previous finish.
  function usagePace(item) {
    const log = item.log.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    if (log.length < 2) return null;
    const spans = [];
    log.forEach((e, i) => {
      const from = e.start || (i ? log[i - 1].date : '');
      if (from && from <= e.date) spans.push(daysBetween(from, e.date));
    });
    const s = spans.slice(-5), sum = s.reduce((a, b) => a + b, 0);
    return sum > 0 ? sum / s.length : null;
  }
  // next: this piece runs out; out: the whole stock does
  function predict(item) {
    if (item.qty <= 0) return null;
    const pace = usagePace(item);
    if (pace) {
      const last = item.log.reduce((a, e) => e.date > a ? e.date : a, '');
      const base = item.startDate || (item.buyDate > last ? item.buyDate : last);
      return { auto: true, pace, next: addDays(base, Math.max(1, Math.round(pace))), out: addDays(base, Math.max(1, Math.round(pace * item.qty))) };
    }
    return item.manualDate ? { auto: false, next: item.manualDate, out: item.manualDate } : null;
  }
  function alerts(item, now, lead) {
    const a = [];
    if (item.rebuy === 'want') a.push({ type: 'buy', date: '' });
    else if (item.qty <= 0 && item.rebuy !== 'no') a.push({ type: 'out', date: '' });
    if (item.qty > 0) {
      if (item.expDate) { const d = daysBetween(now, item.expDate); if (d < 0) a.push({ type: 'expired', date: item.expDate, days: d }); else if (d <= lead.exp) a.push({ type: 'expiring', date: item.expDate, days: d }); }
      const p = predict(item);
      if (p) { const d = daysBetween(now, p.out); if (d <= lead.low) a.push({ type: 'low', date: p.out, days: d }); }
    }
    return a;
  }

  const md = s => `${+s.slice(5, 7)}月${+s.slice(8)}日`;
  // What a system notification may say from today on; earlier dates already show inside the app
  function reminders(items, now, lead) {
    const out = [];
    const add = (x, type, when, text) => { if (when >= now) out.push({ key: `${type}:${x.id}:${when}`, item: x.id, date: when, text }); };
    for (const x of items) {
      if (x.demo || x.qty <= 0) continue;
      const p = predict(x);
      if (p) { const early = addDays(p.out, -lead.low); if (early >= now) add(x, 'low', early, `${x.name}快用完了，大约${md(p.out)}`); else add(x, 'last', p.out, `${x.name}今天差不多用完了`); }
      if (x.expDate) { add(x, 'exp', addDays(x.expDate, -lead.exp), `${x.name}快过期了，${md(x.expDate)}到期`); if (lead.exp) add(x, 'end', x.expDate, `${x.name}今天到期`); }
    }
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }

  // Items that hold every word of the question, in the name first, then in the place, spec, box or links
  const plain = s => String(s || '').normalize('NFKC').toLowerCase();
  function search(items, boxes, q) {
    const words = plain(q).split(/\s+/).filter(Boolean); if (!words.length) return [];
    const box = new Map(boxes.map(b => [b.id, b.name])), hits = [];
    for (const x of items) {
      const name = plain(x.name), all = [name, ...[x.place, x.spec, box.get(x.boxId), ...x.links.map(l => l.title)].map(plain)].join('\n');
      if (words.every(w => all.includes(w))) hits.push([words.every(w => name.includes(w)) ? 0 : 1, x]);
    }
    return hits.sort(([a, x], [b, y]) => a - b || y.created - x.created).map(h => h[1]);
  }
  const shoppingList = (items, now) => [`购物清单（${md(now)}）`, ...items.map(x => `· ${x.name}${x.spec ? `（${x.spec}）` : ''}`)].join('\n');
  // The day to ask for a backup, or '': 30 days after the last one, 7 after the first own item, not before "later"
  function backupDay(items, set) {
    const from = set.backup || set.since; if (!from || !items.some(x => !x.demo)) return '';
    const d = addDays(from, set.backup ? 30 : 7); return set.later > d ? set.later : d;
  }

  /* ---------- windows that open by themselves ---------- */
  // At most one a day, and only about the user's own things. seen: what was already said (key -> day)
  // The item a shared product belongs to: own before example, then the longest name found in the title
  const alike = (items, title) => items.filter(x => x.name && String(title).includes(x.name)).sort((a, b) => !!a.demo - !!b.demo || b.name.length - a.name.length)[0];
  // About to buy what is still there? p: a parsed share, cur: the currency its price is in.
  // extra: what this offer costs more (or less) than the same amount did at the last comparable price
  function already(items, p, cur, now, seen = {}) {
    const x = p && alike(items, p.name);
    if (!x || x.demo || x.name.length < 2 || !(x.qty > 0) || x.rebuy === 'want' || seen['buy:' + x.id] === now) return null;
    const out = predict(x)?.out || '', a = { item: x, out: out > now ? out : '', key: 'buy:' + x.id };
    const rec = { total: p.total, amount: p.total == null || !p.amount ? null : parseAmount(p.amount), unit: p.unit, cur }, up = unitPrice(rec);
    if (up) {
      const old = x.links.flatMap(l => l.history).filter(h => currency(h.cur) === currency(cur) && unitPrice(h)?.kind === up.kind).reduce((m, h) => !m || h.date >= m.date ? h : m, null);
      if (old) { const extra = up.value ? rec.total * (1 - unitPrice(old).value / up.value) : 0; a.price = { date: old.date, extra: Math.abs(extra) < .005 ? 0 : extra }; }
    }
    return a;
  }
  // Counts that may be wrong by now, the least certain first. Things nobody uses up are asked about less and less often:
  // the wait grows with how long the count has been right.
  function unsure(x, now) {
    if (x.demo || !(x.qty > 0) || x.rebuy === 'want') return 0;
    const born = x.created ? ymd(new Date(x.created)) : '', other = [x.buyDate, born, ...x.log.map(e => e.date)].filter(d => d && d <= now).sort().pop() || '';
    const sure = x.checked > other ? x.checked : other, since = sure ? daysBetween(sure, now) : 30, p = predict(x);
    if (p) { const late = daysBetween(p.next, now); return late >= 3 && since >= 14 ? 1000 + late : 0; }
    const calm = !x.log.length && born && x.checked && x.checked >= other ? Math.min(365, daysBetween(born, x.checked)) : 0;
    return since >= Math.max(30, calm) ? since : 0;
  }
  const stocktake = (items, now) => items.map(x => [unsure(x, now), x]).filter(p => p[0]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(p => p[1]);
  // "gone" is no finish: nobody knows the day, and a wrong one would spoil the pace
  function answer(item, a, qty, now) {
    item.checked = now; item.qty = a === 'gone' ? 0 : qty; if (a === 'low') item.rebuy = 'want'; empty(item);
  }
  // Going off within a week: said once, and once more on the last two days
  function soon(items, now, lead, seen = {}) {
    return items.filter(x => !x.demo && x.qty > 0 && x.expDate).map(x => ({ item: x, days: daysBetween(now, x.expDate) })).filter(a => a.days >= 0 && a.days <= Math.min(7, lead.exp))
      .map(a => ({ ...a, key: `exp:${a.item.id}:${a.item.expDate}:${a.days < 2 ? 'last' : 'week'}` })).filter(a => !seen[a.key]).sort((a, b) => a.days - b.days).slice(0, 3);
  }
  // What the year's records show, or null when there are too few to say anything
  function yearReview(items, year) {
    const own = items.filter(x => !x.demo), inYear = d => d.slice(0, 4) === String(year), used = [], lasts = []; let total = 0, drop = null;
    for (const x of own) {
      const log = x.log.filter(e => inYear(e.date)), spans = log.filter(e => e.start).map(e => daysBetween(e.start, e.date)); total += log.length;
      if (log.length) used.push({ item: x, n: log.length });
      if (spans.length) lasts.push({ item: x, days: Math.round(spans.reduce((a, b) => a + b, 0) / spans.length) });
      for (const l of x.links) l.history.forEach((h, i) => { const c = i && inYear(h.date) ? change(l.history[i - 1], h) : null; if (c && c.dir === 'down' && c.pct && (!drop || c.pct > drop.pct)) drop = { item: x, pct: c.pct, date: h.date }; });
    }
    if (total < 5) return null;
    used.sort((a, b) => b.n - a.n); lasts.sort((a, b) => b.days - a.days);
    return { year, total, kinds: used.length, top: used.slice(0, 3), longest: lasts[0] && lasts[0].days > 1 ? lasts[0] : null, drop };
  }
  // The one window for today, or null. The first look back is in January 2028, over 2027
  function nextPop(items, set, now) {
    if (set.popDay === now) return null;
    const seen = set.seen || {}, year = Number(now.slice(0, 4)) - 1;
    if (year >= 2027 && now.slice(5, 7) === '01' && !seen['year:' + year]) { const r = yearReview(items, year); if (r) return { type: 'year', review: r, keys: ['year:' + year] }; }
    const s = soon(items, now, set, seen); if (s.length) return { type: 'soon', list: s, keys: s.map(a => a.key) };
    if (!set.checkDay || daysBetween(set.checkDay, now) >= 14) { const c = stocktake(items, now); if (c.length) return { type: 'check', list: c, keys: [] }; }
    return null;
  }
  // Remembers what was said; after 60 days it no longer matters
  const saw = (seen, keys, now) => Object.fromEntries([...Object.entries(seen || {}).filter(([, d]) => daysBetween(d, now) < 60), ...keys.map(k => [k, now])]);

  // With nothing left, nothing is in use and no day to run out is left
  function empty(item) { if (!(item.qty > 0)) item.startDate = item.manualDate = ''; }
  function finish(item, date, id) {
    const e = { id, date, start: item.startDate && item.startDate <= date ? item.startDate : '', was: { startDate: item.startDate, rebuy: item.rebuy, manualDate: item.manualDate } };
    item.qty = Math.max(0, item.qty - 1);
    item.startDate = item.qty > 0 ? date : '';
    if (!item.qty) item.manualDate = '';
    e.now = { startDate: item.startDate, manualDate: item.manualDate };
    item.log.push(e);
    return e;
  }
  // Corrects the count by one (miscounted, given away, thrown out). Not a finish: nothing goes into the log.
  // Returns what undoReduce needs, or null when nothing is left to take.
  function reduce(item) {
    if (!(item.qty > 0)) return null;
    const was = { startDate: item.startDate, manualDate: item.manualDate };
    item.qty -= 1;
    empty(item);
    return was;
  }
  function undoReduce(item, was) { item.qty += 1; item.startDate = was.startDate; item.manualDate = was.manualDate; }
  // Newest first, as the item page lists them; of one day, the one recorded last comes first
  const newestFirst = log => log.map((e, i) => [e, i]).sort(([a, i], [b, j]) => a.date < b.date ? 1 : a.date > b.date ? -1 : j - i).map(p => p[0]);
  // Takes a record back (without an id the one listed first); anything changed since then (a restock, an edit) stays
  function undoFinish(item, id) {
    const e = id ? item.log.find(y => y.id === id) : newestFirst(item.log)[0]; if (!e) return;
    const last = e === item.log[item.log.length - 1]; item.log.splice(item.log.indexOf(e), 1);
    item.qty = Math.min(9999, item.qty + 1);
    if (item.startDate === e.now.startDate) item.startDate = e.was.startDate;
    if (item.manualDate === e.now.manualDate) item.manualDate = e.was.manualDate;
    if (last) item.rebuy = e.was.rebuy;
  }
  function moveFinish(item, e, date) {
    const next = item.log[item.log.indexOf(e) + 1], opened = e.now.startDate;
    const since = y => { if (y.was.startDate) y.start = y.was.startDate <= y.date ? y.was.startDate : ''; else if (y.start > y.date) y.start = ''; };
    e.date = date; since(e);
    if (!opened) return;
    // The next piece was opened the day this one ran out: it moves along
    if (!next) { if (item.startDate === opened) item.startDate = e.now.startDate = date; }
    else if (next.was.startDate === opened) { next.was.startDate = e.now.startDate = date; since(next); }
  }

  // A backup is a file from outside: keep only known fields of the right type
  const str = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '';
  const date = v => isDate(v) ? v : '';
  const num = (v, d) => typeof v === 'number' && isFinite(v) && v >= 0 ? v : d;
  const days = (v, d) => Math.min(365, Math.round(num(v, d)));
  const key = v => typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : null;
  const arr = v => Array.isArray(v) ? v : [];
  function readBackup(text) {
    let j; try { j = JSON.parse(text); } catch { throw new Error('这不是备份文件，或者文件已经损坏。'); }
    if (!j || j.app !== 'home-stash' || !Array.isArray(j.boxes) || !Array.isArray(j.items)) throw new Error('这不是猫收着的备份文件。');
    if (j.version > 2) throw new Error('这个备份来自更新的版本，请先更新 app。');
    const photos = arr(j.photos).filter(p => p && key(p.id) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(p.data) && (p.data.length - p.data.indexOf(',') - 1) % 4 === 0).map(p => ({ id: p.id, data: p.data }));
    const has = new Set(photos.map(p => p.id));
    const boxes = arr(j.boxes).filter(b => b && key(b.id)).map((b, i) => ({ id: b.id, name: str(b.name, 20) || '没名字的盒子', order: num(b.order, i), look: num(b.look, 0) % 3 | 0, demo: b.demo === true }));
    const ids = new Set(boxes.map(b => b.id));
    const items = arr(j.items).filter(x => x && key(x.id)).map(x => ({
      id: x.id, boxId: ids.has(x.boxId) ? x.boxId : '', name: str(x.name, 80) || '没名字的东西', photo: has.has(x.photo) ? x.photo : '',
      place: str(x.place), spec: str(x.spec), qty: Math.min(9999, Math.floor(num(x.qty, 1))), price: x.price == null ? null : num(x.price, null), cur: currency(x.cur),
      buyDate: date(x.buyDate), startDate: date(x.startDate), expDate: date(x.expDate), manualDate: date(x.manualDate),
      rebuy: ['want', 'no'].includes(x.rebuy) ? x.rebuy : '', created: num(x.created, 0), demo: x.demo === true, ...(date(x.checked) ? { checked: x.checked } : {}),
      log: arr(x.log).filter(e => e && isDate(e.date)).map((e, i) => {
        const was = e.was || {}, now = e.now || {};
        return { id: key(e.id) || 'u' + i, date: e.date, start: date(e.start), was: { startDate: date(was.startDate), rebuy: ['want', 'no'].includes(was.rebuy) ? was.rebuy : '', manualDate: date(was.manualDate) }, now: { startDate: date(now.startDate), manualDate: date(now.manualDate) } };
      }),
      links: arr(x.links).filter(l => l && key(l.id)).map(l => ({
        id: l.id, platform: str(l.platform, 20), title: str(l.title, 80), url: safeUrl(str(l.url, 4000)),
        history: arr(l.history).filter(h => h && isDate(h.date) && num(h.total, null) !== null).map(h => ({ date: h.date, total: h.total, amount: num(h.amount, null) || null, unit: UNITS[h.unit] ? h.unit : '', cur: currency(h.cur) }))
      })).filter(l => l.history.length)
    }));
    if (items.some(x => !x.boxId)) {
      const b = { id: 'box-lost', name: '捡回来的', order: 999, look: 0, demo: false };
      if (!ids.has(b.id)) boxes.push(b);
      items.forEach(x => { x.boxId = x.boxId || b.id; });
    }
    const s = j.settings || {};
    return { boxes, items, photos, settings: { theme: ['cream', 'pink', 'matcha', 'night', 'journal', 'pixel', 'clean'].includes(s.theme) ? s.theme : 'cream', cat: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'].includes(s.cat) ? s.cat : 'b', low: days(s.low, 7), exp: days(s.exp, 14), cur: currency(s.cur) }, exported: date(j.exported) };
  }

  // Versions before 1.3.0 would read foreign prices as yuan. Version 2 makes them ask for an update instead
  const backupVersion = items => items.some(x => currency(x.cur) !== 'CNY' || x.links.some(l => l.history.some(h => currency(h.cur) !== 'CNY'))) ? 2 : 1;

  // Adds a backup to what is here without losing either side. Same record: kept once. Changed on one side: mine stays, the
  // backup's comes in beside it. Untouched examples give way. Boxes of one name become one.
  const COPY = '（备份里的）';
  function merge(mine, b, uid) {
    const clean = readBackup(JSON.stringify({ app: 'home-stash', version: 1, boxes: mine.boxes, items: mine.items })).items.map((x, i) => ({ ...x, photo: mine.items[i].photo }));
    const sig = ({ checked, ...x }) => JSON.stringify({ ...x, id: '', boxId: '', photo: '' });   // the day a count was confirmed is no difference
    const here = new Map(clean.map(x => [x.id, x])), sigs = new Set(clean.map(sig)), usedPhotos = new Set(clean.map(x => x.photo));
    const out = { boxes: [], items: [], photos: [], dropPhotos: [], both: 0 }, target = new Map(), data = new Map(b.photos.map(p => [p.id, p.data]));
    for (const x of b.items) {
      const m = here.get(x.id), n = { ...x };
      if (m) {
        if (x.demo || (sig(m) === sig(x) && (!x.photo || x.photo === m.photo))) continue;
        if (!m.demo) { n.id = uid(); n.name = x.name.slice(0, 80 - COPY.length) + COPY; if (sigs.has(sig(n))) continue; out.both++; }
        else if (m.photo && m.photo !== n.photo) out.dropPhotos.push(m.photo);
      }
      if (n.photo) { if (usedPhotos.has(n.photo) && !(m && m.demo && m.photo === n.photo)) n.photo = uid(); usedPhotos.add(n.photo); out.photos.push({ id: n.photo, data: data.get(x.photo) }); }
      out.items.push(n);
    }
    const need = new Set(out.items.map(x => x.boxId)); let order = Math.max(-1, ...mine.boxes.map(x => x.order));
    for (const x of b.boxes) {
      const m = mine.boxes.find(y => y.id === x.id) || mine.boxes.concat(out.boxes).find(y => y.name === x.name);
      target.set(x.id, m ? m.id : x.id);
      if (!m && (!x.demo || need.has(x.id))) out.boxes.push({ ...x, order: ++order });
    }
    out.items.forEach(x => { x.boxId = target.get(x.boxId); });
    return out;
  }

  const api = { today, isDate, addDays, daysBetween, UNITS, CURRENCIES, currency, currencyName, parseAmount, parsePrice, findAmount, unitPrice, latest, compare, change, trend, money, safeUrl, parseShare, usagePace, predict, alerts, reminders, search, shoppingList, backupDay, finish, empty, undoFinish, reduce, undoReduce, moveFinish, newestFirst, alike, already, unsure, stocktake, answer, soon, yearReview, nextPop, saw, readBackup, backupVersion, merge };
  root.Logic = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
