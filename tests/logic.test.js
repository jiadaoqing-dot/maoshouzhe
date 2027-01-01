const test = require('node:test'), eq = require('node:assert').deepStrictEqual, ok = require('node:assert').ok, throws = require('node:assert').throws;
const L = require('../js/logic.js');
const item = o => ({ qty: 1, startDate: '', buyDate: '', expDate: '', manualDate: '', rebuy: '', log: [], links: [], ...o });
const link = (id, ...h) => ({ id, history: h.map(([total, amount, unit]) => ({ date: '2026-01-01', total, amount, unit })) });
const pick = (r, ...k) => k.map(x => r[x]);

test('share text: Taobao', () => {
  const r = L.parseShare('【淘宝】7天无理由退货 https://m.tb.cn/h.7XyZabc?tk=Ab12Cd34 HU926 「云朵软抽纸 110抽*24包 家用整箱」\n点击链接直接打开 或者 淘宝搜索直接打开');
  eq(pick(r, 'name', 'url', 'platform', 'total', 'amount', 'unit'), ['云朵软抽纸 110抽*24包 家用整箱', 'https://m.tb.cn/h.7XyZabc?tk=Ab12Cd34', '淘宝', null, '110×24', '抽']);
});
test('share text: JD with price', () => {
  const r = L.parseShare('【京东】https://3.cn/2abc-DeF 「薰衣草洗衣液 3kg*2瓶」到手价¥39.9，满300减50元\n点击链接直接打开');
  eq(pick(r, 'name', 'platform', 'total', 'amount', 'unit'), ['薰衣草洗衣液 3kg*2瓶', '京东', 39.9, '3×2', '千克']);
});
test('share text: PDD, name on its own line', () => {
  const r = L.parseShare('我发现一个好东西，快来看看\n竹纤维卷纸 10卷/提\n拼单价：12.8元\nhttps://mobile.yangkeduo.com/goods.html?goods_id=123&x=1');
  eq(pick(r, 'name', 'platform', 'total', 'amount', 'unit', 'url'), ['竹纤维卷纸 10卷/提', '拼多多', 12.8, '10', '卷', 'https://mobile.yangkeduo.com/goods.html?goods_id=123&x=1']);
});
test('share text: Douyin, link glued to Chinese, token is no price', () => {
  const r = L.parseShare('【抖音商城】https://v.douyin.com/iAbC12/ 深烘咖啡豆454g\n长按复制此条消息，打开抖音搜索，查看商品详情 ￥aB3dEf9hIj￥');
  eq(pick(r, 'name', 'platform', 'total', 'amount', 'unit', 'url'), ['深烘咖啡豆454g', '抖音', null, '454', '克', 'https://v.douyin.com/iAbC12/']);
});
test('share text: discounts are no prices; junk stays empty', () => {
  eq(L.parseShare('猫罐头 满199减30元 优惠20元 https://example.com/a').total, null);
  eq(pick(L.parseShare(''), 'name', 'url', 'total'), ['', '', null]);
  eq(L.parseShare('只有名字没有链接').name, '只有名字没有链接');
  eq(L.parseShare('牙膏120g ¥19.9 https://example.com/x').total, 19.9);
  eq(L.parseShare('牙膏120g ¥19.9 https://example.com/x').name, '牙膏120g');
});
test('amounts', () => {
  eq([L.parseAmount('24×110'), L.parseAmount('24*110'), L.parseAmount('1.5'), L.parseAmount('0'), L.parseAmount('abc'), L.parseAmount('')], [2640, 2640, 1.5, null, null, null]);
  eq(L.findAmount('抽纸3提*24包*110抽'), { amount: '3×24×110', unit: '抽' });
  eq(L.findAmount('牛奶 1L*12盒'), { amount: '1×12', unit: '升' });
  eq(['24包x110抽', '500mlx2瓶', '500mlX2', '100抽x20包', '100gx3袋', '牛奶250mlx24盒整箱'].map(s => L.findAmount(s)), [{ amount: '24×110', unit: '抽' }, { amount: '500×2', unit: '毫升' }, { amount: '500×2', unit: '毫升' }, { amount: '100×20', unit: '抽' }, { amount: '100×3', unit: '克' }, { amount: '250×24', unit: '毫升' }]);
  eq([L.findAmount('U盘 100gb'), L.findAmount('5gxl')], [null, null]);
  eq([L.parsePrice('１２．５'), L.parsePrice('￥９９')], [12.5, 99]);
  eq(L.findAmount('没有规格'), null);
  eq([L.parsePrice('¥1,299.5'), L.parsePrice('x'), L.parsePrice('0')], [1299.5, null, 0]);
});
test('compare: kg and g together, sorted, cheapest marked', () => {
  const r = L.compare([link('a', [30, 500, '克']), link('b', [50, 1, '千克']), link('c', [5, 1, '斤'])]);
  eq(r.mixed, false); eq(r.groups[0].rows.map(x => [x.link.id, x.value, x.cheapest]), [['c', 1, true], ['b', 5, false], ['a', 6, false]]);
});
test('compare: other units stay apart, single and incomplete links are not cheapest', () => {
  const r = L.compare([link('a', [30, 500, '毫升']), link('b', [20, 1, '瓶']), link('c', [9, null, ''])]);
  ok(r.mixed); eq(r.groups.length, 2); eq(r.rest.map(x => x.id), ['c']); ok(r.groups.every(g => !g.rows[0].cheapest));
});
test('trend', () => {
  eq(pick(L.trend(link('a', [10, 100, '克'], [12, 100, '克'])), 'dir', 'diff', 'pct'), ['up', 2, 20]);
  eq(L.trend(link('a', [10, 100, '克'], [18, 200, '克'])).dir, 'down');   // dearer pack, cheaper per gram
  eq(L.trend(link('a', [10, 100, '克'], [10, 1, '瓶'])).dir, 'na');
  eq(L.trend(link('a', [10, 100, '克'])), null);
  eq(L.trend(link('a', [10, null, ''], [8, null, ''])).dir, 'down');
});
test('money', () => eq([.0167, .25, 12, 12.5, 0].map(L.money), ['¥0.0167', '¥0.25', '¥12', '¥12.50', '¥0']));
test('dates across months, leap years and DST', () => {
  eq([L.addDays('2028-02-28', 1), L.addDays('2026-12-31', 1), L.daysBetween('2026-03-01', '2026-04-01')], ['2028-02-29', '2027-01-01', 31]);
  eq([L.isDate('2026-02-30'), L.isDate('2026-02-28'), L.isDate('x')], [false, true, false]);
});
test('prediction needs two finishes and follows the real pace', () => {
  const x = item({ qty: 4, startDate: '2026-01-01', manualDate: '2026-06-01' });
  eq(pick(L.predict(x), 'auto', 'out'), [false, '2026-06-01']);
  L.finish(x, '2026-01-11', '1'); eq(L.predict(x).auto, false);
  L.finish(x, '2026-01-31', '2');                       // 10 and 20 days
  eq(pick(L.predict(x), 'auto', 'pace', 'next', 'out'), [true, 15, '2026-02-15', '2026-03-02']);
});
test('prediction: time without stock does not count', () => {
  const x = item({ qty: 1, startDate: '2026-01-01' });
  L.finish(x, '2026-01-11', '1'); x.qty = 1; x.startDate = '2026-03-01'; L.finish(x, '2026-03-11', '2'); x.qty = 1; x.startDate = '2026-04-01';
  eq(L.predict(x).next, '2026-04-11');
});
test('prediction: two finishes on one day give no pace', () => {
  const x = item({ qty: 3 }); L.finish(x, '2026-01-01', '1'); L.finish(x, '2026-01-01', '2'); eq(L.predict(x), null);
});
test('finish and undo', () => {
  const x = item({ qty: 1, startDate: '2026-01-01', manualDate: '2026-02-01' }), before = structuredClone(x);
  L.finish(x, '2026-01-20', '1'); eq(pick(x, 'qty', 'startDate', 'manualDate'), [0, '', '']);
  x.rebuy = 'want'; L.undoFinish(x); eq(x, before);
  L.finish(x, '2026-01-20', '1'); x.qty = 5; x.startDate = '2026-01-25'; L.undoFinish(x); eq(pick(x, 'qty', 'startDate'), [6, '2026-01-25']);
});
test('reduce corrects the count without a finish', () => {
  const log = () => [{ id: 'a', date: '2026-01-01', start: '' }, { id: 'b', date: '2026-01-11', start: '2026-01-01' }];
  const x = item({ qty: 2, startDate: '2026-01-11', manualDate: '2026-02-01', rebuy: 'want', log: log() }), before = JSON.parse(JSON.stringify(x)), pace = L.usagePace(x), next = L.predict(x).next;
  const a = L.reduce(x); eq(x, { ...before, qty: 1 }); eq([L.usagePace(x), L.predict(x).next], [pace, next]);
  const b = L.reduce(x); eq(x, { ...before, qty: 0, startDate: '', manualDate: '' }); eq([L.usagePace(x), L.predict(x)], [pace, null]);
  eq(L.reduce(x), null); eq(x.qty, 0);
  L.undoReduce(x, b); eq(x, { ...before, qty: 1 }); L.undoReduce(x, a); eq(x, before);
});
test('reduced to nothing looks like used up', () => {
  const o = { qty: 1, startDate: '2026-01-01', expDate: '2026-01-05', manualDate: '2026-01-09' }, x = item(o), y = item(o), lead = { low: 7, exp: 14 };
  L.reduce(x); L.finish(y, '2026-01-03', '1'); eq({ ...x, log: 0 }, { ...y, log: 0 }); eq(x.log, []); eq(L.alerts(x, '2026-01-03', lead), L.alerts(y, '2026-01-03', lead));
});
test('moving a finish date', () => {
  const x = item({ qty: 2, startDate: '2026-01-10' }); const e = L.finish(x, '2026-01-20', '1');
  L.moveFinish(x, e, '2026-01-18'); eq([e.date, x.startDate, e.start], ['2026-01-18', '2026-01-18', '2026-01-10']);
  L.moveFinish(x, e, '2026-01-05'); eq(e.start, '');
});
test('alerts', () => {
  const t = (o, l = { low: 7, exp: 14 }) => L.alerts(item(o), '2026-01-10', l).map(a => a.type);
  eq(t({ expDate: '2026-01-24' }), ['expiring']); eq(t({ expDate: '2026-01-25' }), []); eq(t({ expDate: '2026-01-09' }), ['expired']);
  eq(t({ manualDate: '2026-01-17' }), ['low']); eq(t({ manualDate: '2026-01-18' }), []); eq(t({ manualDate: '2026-01-01' }), ['low']);
  eq(t({ qty: 0, expDate: '2026-01-01' }), ['out']); eq(t({ qty: 0, rebuy: 'want' }), ['buy']); eq(t({ qty: 0, rebuy: 'no' }), []);
});
test('reminders for system notifications', () => {
  const r = L.reminders([item({ id: 'a', name: '牛奶', expDate: '2026-01-20' }), item({ id: 'b', name: '米', manualDate: '2026-01-12' }), item({ id: 'c', name: '盐', manualDate: '2026-02-12' }), item({ id: 'd', name: '例', demo: true, expDate: '2026-03-01' }), item({ id: 'e', name: '无', qty: 0, expDate: '2026-03-01' })], '2026-01-10', { low: 7, exp: 14 });
  eq(r.map(x => [x.date, x.text]), [['2026-01-12', '米今天差不多用完了'], ['2026-01-20', '牛奶今天到期'], ['2026-02-05', '盐快用完了，大约2月12日']]);
});
test('links: only web addresses', () => eq(['javascript:alert(1)', 'example.com/a', 'https://a.cn/x', 'data:text/html,x', '随便'].map(L.safeUrl), ['', 'https://example.com/a', 'https://a.cn/x', '', '']));
test('backup: junk refused, dangerous fields dropped', () => {
  throws(() => L.readBackup('hi')); throws(() => L.readBackup('{}')); throws(() => L.readBackup('{"app":"home-stash","version":9,"boxes":[],"items":[]}'));
  const r = L.readBackup(JSON.stringify({ app: 'home-stash', version: 1, boxes: [{ id: '"><img>', name: 'x' }, { id: 'b1', name: '厨房' }], photos: [{ id: 'p', data: 'data:text/html;base64,AAAA' }],
    items: [{ id: 'i1', boxId: 'gone', name: 5, photo: 'p', qty: -3, expDate: '2026-99-99', links: [{ id: 'l', url: 'javascript:1', history: [{ date: '2026-01-01', total: 3, unit: '<b>' }] }] }] }));
  eq(r.boxes.map(b => b.id), ['b1', 'box-lost']); const x = r.items[0];
  eq(pick(x, 'boxId', 'photo', 'qty', 'expDate'), ['box-lost', '', 1, '']); eq([x.links[0].url, x.links[0].history[0].unit], ['', '']);
});

test('undo takes the record listed first, or the one named', () => {
  const x = item({ qty: 3, startDate: '2026-12-01' }); L.finish(x, '2026-12-10', 'a'); L.finish(x, '2026-12-12', 'b'); x.rebuy = 'want'; L.moveFinish(x, x.log[0], '2026-12-15');
  eq(L.newestFirst(x.log).map(e => e.id), ['a', 'b']);
  const y = JSON.parse(JSON.stringify(x)); L.undoFinish(y); eq([y.log.map(e => e.id), y.qty, y.rebuy], [['b'], 2, 'want']);
  L.undoFinish(x, 'b'); eq([x.log.map(e => e.id), x.qty, x.rebuy], [['a'], 2, '']);
});
test('backup: broken photos and odd settings', () => {
  const b = L.readBackup(JSON.stringify({ app: 'home-stash', version: 1, settings: { low: 3.5, exp: 1e9 }, boxes: [{ id: 'b', name: 'x' }], items: [{ id: 'i', boxId: 'b', name: 'n', photo: 'p', qty: 1e6 }], photos: [{ id: 'p', data: 'data:image/jpeg;base64,AAAAA' }, { id: 'q', data: 'data:image/jpeg;base64,AAA=' }] }));
  eq([b.photos.map(p => p.id), b.items[0].photo, b.items[0].qty, b.settings.low, b.settings.exp], [['q'], '', 9999, 4, 365]);
});
test('backup: every look the settings offer comes back', () => {
  const app = require('node:fs').readFileSync(__dirname + '/../js/app.js', 'utf8'), looks = [...app.split('const LOOKS = {')[1].split('};')[0].matchAll(/(\w+): \['/g)].map(m => m[1]);
  ok(looks.length >= 7, looks.join());
  for (const theme of looks) eq(L.readBackup(JSON.stringify({ app: 'home-stash', version: 1, settings: { theme }, boxes: [], items: [], photos: [] })).settings.theme, theme);
});
test('merge keeps both sides', () => {
  let k = 0; const uid = () => 'new' + ++k, box = (id, name, o) => ({ id, name, order: 0, look: 0, demo: false, ...o }), P = 'data:image/jpeg;base64,AAA=';
  const mine = { boxes: [box('b1', '厨房')], items: [item({ id: 'x', boxId: 'b1', name: '米', qty: 5, photo: 'p1' }), item({ id: 's', boxId: 'b1', name: '盐', photo: '' }), item({ id: 'demo-i1', boxId: 'b1', name: '例', demo: true, photo: 'demo-p' })] };
  const file = { app: 'home-stash', version: 1, boxes: [box('b9', '厨房'), box('b2', '浴室'), box('b3', '示例', { demo: true })], photos: [{ id: 'p1', data: P }, { id: 'p2', data: P }],
    items: [item({ id: 'x', boxId: 'b9', name: '米', qty: 1, photo: 'p1' }), item({ id: 's', boxId: 'b9', name: '盐', photo: '' }), item({ id: 'demo-i1', boxId: 'b9', name: '我的', photo: 'p2' }), item({ id: 'n', boxId: 'b2', name: '皂', photo: '' })] };
  const m = L.merge(mine, L.readBackup(JSON.stringify(file)), uid);
  eq(m.items.map(x => [x.id, x.name, x.qty, x.boxId, x.photo]), [['new1', '米（备份里的）', 1, 'b1', 'new2'], ['demo-i1', '我的', 1, 'b1', 'p2'], ['n', '皂', 1, 'b2', '']]);
  eq([m.boxes.map(b => b.name), m.photos.map(p => p.id), m.dropPhotos, m.both], [['浴室'], ['new2', 'p2'], ['demo-p'], 1]);
  const after = { boxes: mine.boxes.concat(m.boxes), items: mine.items.filter(x => x.id !== 'demo-i1').concat(m.items) };
  eq(L.merge(after, L.readBackup(JSON.stringify(file)), uid).items, []);
});

test('search: every word, any field, names first', () => {
  const boxes = [{ id: 'k', name: '厨房' }, { id: 'b', name: '浴室' }], it = (name, boxId, o) => ({ name, boxId, place: '', spec: '', links: [], created: 1, ...o });
  const items = [it('猫罐头', 'k', { place: '吊柜' }), it('AA电池', 'b', { spec: '８节' }), it('遥控器', 'k', { place: '电池旁边', created: 2 }), it('纸', 'b', { links: [{ title: '云朵软抽' }] })];
  const names = q => L.search(items, boxes, q).map(x => x.name);
  eq(names('电池'), ['AA电池', '遥控器']); eq(names('aa'), ['AA电池']); eq(names('8节'), ['AA电池']);
  eq(names('厨房 吊柜'), ['猫罐头']); eq(names('云朵'), ['纸']); eq(names('  '), []); eq(names('牛奶'), []);
});
test('shopping list text', () => eq(L.shoppingList([{ name: '洗衣液', spec: '3千克' }, { name: '盐', spec: '' }], '2026-01-05'), '购物清单（1月5日）\n· 洗衣液（3千克）\n· 盐'));
test('when to ask for a backup', () => {
  const own = [{ demo: false }], d = (s, xs = own) => L.backupDay(xs, s);
  eq(d({}), ''); eq(d({ since: '2026-01-01' }, [{ demo: true }]), ''); eq(d({ since: '2026-01-01' }), '2026-01-08');
  eq(d({ since: '2026-01-01', backup: '2026-02-01' }), '2026-03-03'); eq(d({ since: '2026-01-01', later: '2026-01-20' }), '2026-01-20'); eq(d({ backup: '2026-02-01', later: '2026-01-20' }), '2026-03-03');
});
test('amounts: a number in front, packs side by side, per pack', () => {
  const f = t => { const a = L.findAmount(t); return a && a.amount + a.unit; };
  eq(['2*500ml', '2*1000ml', '3×120g', '维达超韧抽纸3层110抽24包整箱', '24包110抽', '24包装 110抽', '500ml/瓶 2瓶装', '2瓶 500ml/瓶', '110抽/包 24包'].map(f), ['2×500毫升', '2×1000毫升', '3×120克', '110×24抽', '24×110抽', '24×110抽', '500×2毫升', '2×500毫升', '110×24抽']);
  // no guessing: totals, sizes, model numbers, other packs
  eq(['每日坚果750g/30包', '卷纸10卷 1400克', '垫子20x30cm', 'A4*500张', '6提60卷', '500ml/瓶 2箱', '3层110抽'].map(f), ['750克', '1400克', null, '500张', '60卷', '500毫升', '110抽']);
  eq(['垃圾袋 45x50cm 100只', '毛巾 35x75cm 3条装', '保鲜膜 30cm*100m', '垃圾袋 45*50cm*100只', '垃圾袋 45cm*50cm 100只', '10只*45x50cm', '垃圾袋 45cm 100只', '收纳箱 30x20x10cm 2个', '桌布 1.5m*2m', '胶带 3*10米', '胶带1.8cm*20m*6卷', '缎带30cm'].map(f), ['100只', '3条', '100米', '100只', '100只', '10只', '100只', '2个', null, '10米', '20×6米', '30厘米']);
});
const priced = (id, ...h) => ({ id, history: h.map(([total, amount, unit, cur]) => ({ date: '2026-01-01', total, amount, unit, cur })) });
test('currency: signs, names, no added decimals', () => {
  eq(Object.keys(L.CURRENCIES), ['CNY', 'USD', 'EUR', 'GBP', 'JPY', 'KRW', 'TWD', 'HKD', 'MOP', 'SGD', 'MYR', 'THB', 'CAD', 'AUD']);
  const signs = Object.values(L.CURRENCIES).map(c => c[0]); eq(new Set(signs).size, signs.length);
  eq([L.currencyName('CNY'), L.currencyName('JPY'), L.currencyName('constructor')], ['¥ 人民币', 'JP¥ 日元', '¥ 人民币']);
  eq([L.money(1200, 'JPY'), L.money(12.5, 'USD'), L.money(.25, 'EUR'), L.money(9900, 'KRW'), L.money(12.5)], ['JP¥1200', 'US$12.50', '€0.25', '₩9900', '¥12.50']);
});
test('currency: old data without one is yuan, numbers unchanged', () => {
  const file = { app: 'home-stash', version: 1, boxes: [{ id: 'b', name: 'x' }], items: [{ id: 'i', boxId: 'b', name: 'n', price: 25.8, links: [{ id: 'l', history: [{ date: '2026-01-01', total: 19.9, amount: 2, unit: '卷' }] }] }, { id: 'j', boxId: 'b', name: 'm', price: 3, cur: 'XXX' }] };
  const r = L.readBackup(JSON.stringify(file)); eq(pick(r.items[0], 'price', 'cur'), [25.8, 'CNY']); eq(r.items[0].links[0].history[0], { date: '2026-01-01', total: 19.9, amount: 2, unit: '卷', cur: 'CNY' }); eq([r.items[1].cur, r.settings.cur], ['CNY', 'CNY']);
  // the same record, saved here before there were currencies: nothing to merge
  eq(L.merge({ boxes: r.boxes, items: file.items.map(x => ({ ...item(x), photo: '' })) }, r, () => 'new').items, []);
  eq(L.compare([link('old', [10, 1, '卷']), priced('new', [9, 1, '卷', 'CNY'])]).groups.length, 1);
  eq(L.trend({ history: [{ total: 10, amount: 1, unit: '卷' }, { total: 9, amount: 1, unit: '卷', cur: 'CNY' }] }).dir, 'down');
});
test('currency: through backup and merge', () => {
  const x = { ...item({ id: 'i', boxId: 'b', name: 'n', price: 1200, cur: 'JPY' }), links: [{ id: 'l', platform: '', title: '', url: '', ...priced('l', [5, 1, '卷', 'USD']) }] };
  const file = { app: 'home-stash', version: L.backupVersion([x]), settings: { cur: 'JPY' }, boxes: [{ id: 'b', name: 'x' }], items: [x] }, r = L.readBackup(JSON.stringify(file));
  eq([file.version, r.items[0].cur, r.items[0].links[0].history[0].cur, r.settings.cur], [2, 'JPY', 'USD', 'JPY']);
  const m = L.merge({ boxes: r.boxes, items: [{ ...r.items[0], cur: 'CNY' }] }, r, () => 'new'); eq(m.items.map(y => [y.price, y.cur]), [[1200, 'JPY']]);   // same number, other money: both stay
  eq(L.backupVersion([item({ price: 5 }), item({ price: 5, cur: 'CNY' })]), 1);
});
test('currency: never compared with another', () => {
  const r = L.compare([priced('a', [10, 1, '卷', 'CNY']), priced('b', [5, 1, '卷', 'JPY']), priced('c', [12, 1, '卷', 'CNY']), priced('d', [1, 1, '克', 'CNY'])]);
  eq([r.mixed, r.mixedCur], [true, true]); eq(r.groups.map(g => [g.cur, g.kind, g.rows.map(x => [x.link.id, x.cheapest])]), [['CNY', '卷', [['a', true], ['c', false]]], ['JPY', '卷', [['b', false]]], ['CNY', 'mass', [['d', false]]]]);
  eq(L.trend(priced('a', [100, 1, '卷', 'CNY'], [5, 1, '卷', 'USD'])), { dir: 'na', why: 'cur' }); eq(L.trend(priced('a', [100, null, '', 'CNY'], [5, null, '', 'USD'])).dir, 'na');
  eq(L.trend(priced('a', [100, null, '', 'USD'], [5, null, '', 'USD'])).dir, 'down');
});

test('a discount is not the price', () => {
  const p = t => L.parseShare(t).total;
  eq(['下单立减 10 元，原价 39.9 元', '满 200 减 30 元 洗衣液 59 元', '立减10元，原价39.9元', '优惠券 ¥5 到手 ¥24.9', '券后 19.9 元', '省 5 元 券后价39', '领券满300减40 只要 88元', '¥12.80 饭碗', '特惠 ¥39.9 饭碗'].map(p), [39.9, 59, 39.9, 24.9, 19.9, 39, 88, 12.8, 39.9]);
});
test('coupons, deposits and postage are not the price', () => {
  const p = t => L.parseShare(t).total;
  eq(['领20元券 ¥59.9', '直降30元 特惠59.9元', '定金50元 特惠199元', '特惠199元', '5元红包 到手价19.9元', '199元定金50元', '免运费 59.9元', '运费10元 59.9元', '原价99元 特惠59元', '降至59.9元', '100元券后价59元', '¥59.9 领优惠券', '领48元红包 467.35元', '领17元优惠券 ¥196.96'].map(p), [59.9, 59.9, 199, 199, 19.9, 199, 59.9, 59.9, 59, 59.9, 59, 59.9, 467.35, 196.96]);
  eq(['领20元券', '定金50元', '特惠3件装'].map(p), [null, null, null]);
});

test('moving a finish keeps the pieces in line', () => {
  const x = item({ qty: 4, startDate: '2026-12-01' }), [a, b] = [L.finish(x, '2026-12-10', 'a'), L.finish(x, '2026-12-20', 'b')], spans = () => x.log.map(e => [e.start, e.date]);
  L.moveFinish(x, a, '2026-12-15'); eq(spans(), [['2026-12-01', '2026-12-15'], ['2026-12-15', '2026-12-20']]); eq(x.startDate, '2026-12-20');
  L.moveFinish(x, a, '2026-11-20'); L.moveFinish(x, a, '2026-12-12'); eq(spans(), [['2026-12-01', '2026-12-12'], ['2026-12-12', '2026-12-20']]);
  L.moveFinish(x, b, '2026-12-05'); eq(b.start, ''); L.moveFinish(x, b, '2026-12-22'); eq([b.start, x.startDate], ['2026-12-12', '2026-12-22']);
  const y = item({ qty: 4, startDate: '2026-12-01' }); L.finish(y, '2026-12-10', 'a'); y.startDate = '2026-12-13'; L.finish(y, '2026-12-20', 'b'); L.moveFinish(y, y.log[0], '2026-12-11'); eq(y.log[1].start, '2026-12-13');
});

test('limits: nothing left clears the dates, an undo stays below 10000', () => {
  const x = item({ qty: 0, startDate: '2026-12-01', manualDate: '2026-12-20' }); L.empty(x); eq([x.startDate, x.manualDate], ['', '']);
  const y = item({ qty: 9999, startDate: '2026-12-01', manualDate: '2026-12-20' }); L.empty(y); eq(y.manualDate, '2026-12-20'); L.finish(y, '2026-12-30', 'a'); y.qty = 9999; L.undoFinish(y); eq(y.qty, 9999);
});
// Windows that open by themselves
const own = o => ({ id: 'a', name: '洗衣液', qty: 2, buyDate: '', startDate: '', expDate: '', manualDate: '', rebuy: '', log: [], links: [], created: new Date(2027, 0, 1).getTime(), demo: false, ...o });
test('sharing what is still there: how much, how long, dearer or cheaper than last time', () => {
  const x = own({ manualDate: '2027-04-03', links: [{ history: [{ date: '2027-01-05', total: 30, amount: 3, unit: '千克', cur: 'CNY' }, { date: '2027-02-05', total: 1200, amount: 3, unit: '千克', cur: 'JPY' }] }] });
  const say = (t, o) => L.already([own({ id: 'b', name: '洗衣' }), { ...x, ...o }], L.parseShare(t), 'CNY', '2027-03-01');
  let a = say('【淘宝】「蓝月亮洗衣液 3kg」 ¥36'); eq([a.item.id, a.out, a.price.date, Math.round(a.price.extra * 100)], ['a', '2027-04-03', '2027-01-05', 600]);
  a = say('「洗衣液 6kg」 ¥48'); eq(Math.round(a.price.extra * 100), -1200);
  eq(say('「洗衣液 3kg」 ¥30').price.extra, 0); eq(say('「洗衣液」 ¥30').price, undefined); eq(say('「洗衣液 2瓶」 ¥30').price, undefined);
  eq(say('「洗衣液 3kg」', { manualDate: '2027-02-01' }).out, ''); eq(L.already([x], L.parseShare('牛奶 ¥5'), 'CNY', '2027-03-01'), null);
  eq(L.already([{ ...x, name: '米' }], { name: '小米手机', total: 1 }, 'CNY', '2027-03-01'), null);
});
test('stocktake: asks after a month, about steady things less and less often, about overdue ones first', () => {
  eq(L.unsure(own(), '2027-01-30'), 0); eq(L.unsure(own(), '2027-01-31'), 30);
  const x = own(); L.answer(x, 'have', 2, '2027-03-01'); eq(L.unsure(x, '2027-04-10'), 0); eq(L.unsure(x, '2027-04-29'), 59);
  const late = own({ id: 'l', manualDate: '2027-03-01' }); eq(L.unsure(late, '2027-03-03'), 0); eq(L.stocktake([own(), late, own({ demo: true })], '2027-03-04').map(y => y.id), ['l', 'a']);
  L.answer(late, 'gone', 5, '2027-03-04'); eq([late.qty, late.manualDate, late.log.length, late.rebuy], [0, '', 0, '']); L.answer(x, 'low', 1, '2027-05-01'); eq([x.qty, x.rebuy], [1, 'want']);
});
test('going off: once in the last week, once more at the end, and the order of the windows', () => {
  const x = own({ expDate: '2027-03-10' }), set = { exp: 14 }, on = (d, seen) => L.soon([x], d, set, seen).map(a => a.days);
  eq(on('2027-03-02'), []); eq(on('2027-03-03'), [7]); const seen = L.saw({}, [L.soon([x], '2027-03-03', set)[0].key], '2027-03-03');
  eq(on('2027-03-08', seen), []); eq(on('2027-03-09', seen), [1]); eq(on('2027-03-11'), []);
  eq(L.nextPop([x], set, '2027-03-03').type, 'soon'); eq(L.nextPop([x], { ...set, seen }, '2027-03-05').type, 'check'); eq(L.nextPop([x], { ...set, seen, checkDay: '2027-03-01' }, '2027-03-05'), null);
  eq(L.saw({ old: '2027-01-01', b: '2027-03-01' }, ['c'], '2027-03-05'), { b: '2027-03-01', c: '2027-03-05' });
});
test('looking back: from January 2028 on, once, with enough records', () => {
  const log = y => [1, 3, 5, 7, 9].map((m, i) => ({ id: 'u' + i, date: `${y}-0${m}-11`, start: `${y}-0${m}-01` })), cur = 'CNY';
  const xs = y => [own({ log: log(y), links: [{ history: [{ date: `${y}-02-01`, total: 40, cur }, { date: `${y}-03-01`, total: 30, cur }] }] }), own({ id: 'd', demo: true, log: log(y) })];
  const r = L.nextPop(xs(2027), {}, '2028-01-01'); eq(r.type, 'year'); eq([r.review.total, r.review.kinds, r.review.longest.days, r.review.drop.pct], [5, 1, 10, 25]);
  const type = (y, now, seen) => L.nextPop(xs(y), { exp: 14, checkDay: now, seen }, now)?.type;
  eq(type(2027, '2028-01-31'), 'year'); eq(type(2027, '2028-02-01'), undefined); eq(type(2027, '2028-01-05', { 'year:2027': '2028-01-01' }), undefined); eq(type(2026, '2027-01-01'), undefined); eq(type(2028, '2029-01-02'), 'year'); eq(type(2026, '2028-01-02'), undefined);
});
