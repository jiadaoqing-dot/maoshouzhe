// Rules that must hold for any data, tried on thousands of random cases. node --test tests/properties.test.js
// Every run draws new cases. A failure prints its seed: SEED=123 node --test tests/properties.test.js repeats it.
const test = require('node:test'), A = require('node:assert'), L = require('../js/logic.js');
const SEED = Number(process.env.SEED) || Date.now() % 1e9;

// A small seeded generator (mulberry32), so the tests need nothing installed
function maker(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (a, b) => a + Math.floor(next() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], some = (a, b, f) => Array.from({ length: int(a, b) }, (_, i) => f(i));
  const day = () => L.addDays('2025-01-01', int(0, 1500));
  return { int, pick, some, day, maybeDay: () => pick([day(), '']), bool: () => next() < .5 };
}
function always(name, runs, make, check) {
  test(name, () => {
    const g = maker(SEED);
    for (let i = 0; i < runs; i++) {
      const c = make(g), shown = JSON.stringify(c);
      try { check(c); } catch (e) { throw new Error(`SEED=${SEED}, case ${i + 1}: ${shown.slice(0, 1500)}\n${e.message}`); }
    }
  });
}

// --- Share text: money off, coupons, deposits and postage are never the price ---
const OFF = ['满{b}减{a}', '满{b}元减{a}元', '立减{a}元', '直降{a}元', '立降{a}元', '首单减{a}元', '已省{a}元', '返{a}元', '返现{a}元', '优惠{a}元', '优惠券{a}元', '领{a}元券', '领{a}元优惠券', '{a}元无门槛券', '领{a}元红包', '红包{a}元',
  '定金{a}元', '订金{a}元', '定金：{a}元', '定金¥{a}', '定金{a}抵{b}元', '运费{a}元', '津贴{a}元', ''];
const PRICE = ['¥{p}', '￥{p}', '¥ {p}', '{p}元', '{p} 元', '到手价{p}元', '到手价¥{p}', '券后价{p}元', '券后 {p}元', '拼单价：{p}元', '现价{p}元', '只要{p}元', '特惠{p}元', '特惠 ¥{p}', '特惠价{p}元', '特价{p}元'];
always('share text: the price is found, never a discount', 20000, g => {
  const p = g.int(100, 99999) / 100, a = g.int(1, 99), b = g.int(100, 999);
  const off = g.pick(OFF).replace('{a}', a).replace('{b}', b), price = g.pick(PRICE).replace('{p}', p), name = g.pick(['「洗衣液 3kg」', '「云朵软抽纸 110抽*24包」', '牛奶', '猫粮2kg']);
  const text = [name, ...(g.bool() ? [off, price] : [price, off])].filter(Boolean).join(g.pick([' ', '，', '\n'])) + g.pick(['', ' https://m.tb.cn/h.abc']);
  return { text, p };
}, c => A.equal(L.parseShare(c.text).total, c.p));
always('share text: only discounts means no price', 5000, g => ({ text: '洗衣液 ' + g.some(1, 3, () => g.pick(OFF).replace('{a}', g.int(1, 99)).replace('{b}', g.int(100, 999))).join(' ') }), c => A.equal(L.parseShare(c.text).total, null));

// --- Backups: nothing gets lost ---
const PHOTO = 'data:image/jpeg;base64,AAA=';
const price = g => ({ date: g.day(), total: g.int(0, 99999) / 100, amount: g.pick([null, g.int(1, 5000)]), unit: g.pick(['', ...Object.keys(L.UNITS)]), cur: g.pick(Object.keys(L.CURRENCIES)) });
const link = (g, i) => ({ id: 'l' + i, platform: g.pick(['淘宝', '']), title: g.pick(['软抽', '']), url: 'https://a.cn/x', history: g.some(1, 3, () => price(g)) });
function home(g) {
  const boxes = g.some(1, 4, i => ({ id: 'b' + (i * 3 + g.int(0, 2)), name: g.pick(['厨房', '浴室', '药箱', '阳台']), order: i, look: 0, demo: false }));
  const items = g.some(0, 6, i => {
    const id = 'i' + (i * 2 + g.int(0, 1));
    return { id, boxId: g.pick(boxes).id, name: g.pick(['米', '盐', '<b>皂</b>', '长'.repeat(80)]), photo: g.bool() ? 'p' + id : '', place: g.pick(['', '吊柜']), spec: '', qty: g.int(0, 9999), price: g.pick([null, g.int(0, 9999) / 100]), cur: g.pick(['CNY', 'JPY']),
      buyDate: g.maybeDay(), startDate: g.maybeDay(), expDate: g.maybeDay(), manualDate: g.maybeDay(), rebuy: g.pick(['', 'want', 'no']), created: g.int(0, 1e9), demo: false, ...(g.bool() ? { checked: g.day() } : {}), log: [], links: g.some(0, 2, i => link(g, i)) };
  });
  return { boxes, items, photos: items.filter(x => x.photo).map(x => ({ id: x.photo, data: PHOTO })) };
}
const read = h => L.readBackup(JSON.stringify({ app: 'home-stash', version: 2, ...h }));
always('backup: what goes out comes back the same', 1500, home, h => { const r = read(h); A.deepStrictEqual({ boxes: r.boxes, items: r.items, photos: r.photos }, h); });
let n = 0; const uid = () => 'new' + ++n;
const joined = (a, m) => ({ boxes: a.boxes.concat(m.boxes), items: a.items.concat(m.items), photos: a.photos.concat(m.photos) });
always('merge: both sides complete, nothing twice, a second time adds nothing', 1500, g => [home(g), home(g)], ([a, b]) => {
  const file = read(b), r = joined(a, L.merge(a, file, uid)), ids = k => new Set(r[k].map(x => x.id));
  for (const k of ['boxes', 'items', 'photos']) A.equal(ids(k).size, r[k].length, 'same id twice in ' + k);
  for (const x of r.items) { A.ok(ids('boxes').has(x.boxId), 'item without a box'); A.ok(!x.photo || ids('photos').has(x.photo), 'item without its photo'); }
  const core = x => JSON.stringify([x.qty, x.price, x.cur, x.expDate, x.links]), kept = new Set(r.items.map(core));
  for (const x of b.items) A.ok(kept.has(core(x)), 'lost from the backup: ' + x.id);
  A.equal(L.merge(r, file, uid).items.length, 0, 'second merge added items');
});

always('merge: only the day a count was confirmed differs: still the same item', 1000, g => [home(g), g.day()], ([a, day]) => {
  const b = structuredClone(a); b.items.forEach((x, i) => { if (i % 2) delete x.checked; else x.checked = day; });
  A.equal(L.merge(a, read(b), uid).items.length, 0);
});

// --- Windows that open by themselves ---
always('shared product: said only for own stock, never compared across currencies or kinds', 5000, g => {
  const x = { ...home(g).items[0] || {}, id: 'a', name: '皂角', qty: g.int(0, 3), demo: g.bool(), rebuy: g.pick(['', 'want', 'no']), log: [], links: g.some(0, 3, i => link(g, i)), startDate: '', buyDate: '', manualDate: g.maybeDay() };
  return { x, p: { name: '云朵皂角 大块', total: g.pick([null, 0, g.int(1, 9999) / 100]), amount: g.pick(['', '24×110', '3']), unit: g.pick(Object.keys(L.UNITS)) }, cur: g.pick(Object.keys(L.CURRENCIES)), now: g.day() };
}, ({ x, p, cur, now }) => {
  const a = L.already([x], p, cur, now); A.equal(!!a, x.qty > 0 && !x.demo && x.rebuy !== 'want'); if (!a) return;
  A.ok(!a.out || a.out > now); A.equal(L.already([x], p, cur, now, { [a.key]: now }), null);
  const same = x.links.flatMap(l => l.history).filter(h => h.cur === cur && h.amount && h.unit && L.UNITS[h.unit].kind === L.UNITS[p.unit].kind);
  A.equal(!!a.price, same.length > 0 && p.total != null && !!p.amount); if (a.price) A.ok(Number.isFinite(a.price.extra) && same.some(h => h.date === a.price.date));
});
always('one window a day; nothing about examples or things that are gone; an answer ends the question', 5000, g => [home(g).items.map(x => ({ ...x, demo: g.bool(), created: Date.parse(g.day()) })), g.day()], ([items, now]) => {
  const set = { low: 7, exp: 14 }, p = L.nextPop(items, set, now); if (!p) return;
  A.equal(L.nextPop(items, { ...set, popDay: now }, now), null); if (p.type === 'year') return;
  const xs = p.type === 'soon' ? p.list.map(a => a.item) : p.list; for (const x of xs) A.ok(!x.demo && x.qty > 0);
  if (p.type === 'soon') { for (const a of p.list) A.ok(a.days >= 0 && a.days <= 7); const n = L.nextPop(items, { ...set, seen: L.saw({}, p.keys, now) }, now); if (n && n.type === 'soon') A.ok(!n.keys.some(k => p.keys.includes(k))); }
  else for (const x of xs) for (const how of ['have', 'low', 'gone']) { const y = structuredClone(x); L.answer(y, how, y.qty, now); A.equal(L.unsure(y, now), 0); A.equal(L.unsure(y, L.addDays(now, 13)), 0); A.deepEqual(y.log, x.log); }
});

// --- Counting and dates ---
always('any order of taps keeps the record sane', 10000, g => ({ qty: g.int(1, 4), start: g.maybeDay(), manual: g.maybeDay(), taps: g.some(0, 12, () => [g.pick(['finish', 'undo', 'reduce', 'move', 'buy']), g.int(0, 9), g.day()]) }), c => {
  const x = { qty: c.qty, startDate: c.start, manualDate: c.manual, buyDate: '', expDate: '', rebuy: '', log: [], links: [] };
  c.taps.forEach(([tap, i, day], k) => {
    const e = x.log[i % x.log.length];
    if (tap === 'finish' && x.qty > 0) L.finish(x, day, 'e' + k);
    if (tap === 'undo' && e) L.undoFinish(x, e.id);
    if (tap === 'reduce') L.reduce(x);
    if (tap === 'move' && e) L.moveFinish(x, e, day);
    if (tap === 'buy') { if (!x.qty) x.startDate = day; x.qty += i % 5 + 1; }
    A.ok(Number.isInteger(x.qty) && x.qty >= 0, 'count'); if (!x.qty) A.equal(x.startDate + x.manualDate, '', 'nothing left, but dated');
    for (const l of x.log) A.ok(!l.start || l.start <= l.date, 'started after it ran out');
    const p = L.predict(x); if (p) A.ok(L.isDate(p.next) && L.isDate(p.out) && p.next <= p.out, 'prediction');
  });
});
always('used up, then undo: as if nothing happened', 5000, g => [{ qty: g.int(1, 9999), startDate: g.maybeDay(), manualDate: g.maybeDay(), rebuy: g.pick(['', 'want', 'no']), log: [] }, g.day()], ([x, day]) => { const y = structuredClone(x); L.finish(y, day, 'a'); L.undoFinish(y); A.deepStrictEqual(y, x); });

// --- Comparing prices ---
always('compare: never across currencies or kinds, cheapest first, every link listed', 5000, g => g.some(0, 6, i => link(g, i)), links => {
  const r = L.compare(links); A.equal(r.rest.length + r.groups.reduce((s, x) => s + x.rows.length, 0), links.length);
  for (const x of r.groups) x.rows.forEach((w, i) => { const h = L.latest(w.link); A.deepEqual([h.cur, L.UNITS[h.unit].kind], [x.cur, x.kind]); A.ok(!i || w.value >= x.rows[i - 1].value); });
});
