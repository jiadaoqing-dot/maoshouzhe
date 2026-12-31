// Example data, dated relative to today. The photos are renderings made for this app.
window.makeDemo = function (L) {
  'use strict';
  const t = L.today(), ago = n => L.addDays(t, -n), h = (d, total, amount, unit) => ({ date: ago(d), total, amount, unit, cur: 'CNY' });
  const boxes = ['浴室', '厨房', '杂物'].map((name, i) => ({ id: 'demo-box' + i, name, order: i, look: i, demo: true }));
  const logs = (...a) => a.map((d, i) => ({ id: 'demo-u' + i, date: ago(d), start: i ? ago(a[i - 1]) : '', was: { startDate: '', rebuy: '', manualDate: '' }, now: { startDate: '', manualDate: '' } }));
  const link = (n, platform, title, ...history) => ({ id: 'demo-l' + n, platform, title, url: 'https://example.com/' + n, history });
  const mk = (n, box, name, photo, o) => ({ id: 'demo-i' + n, boxId: 'demo-box' + box, name, photo: 'demo-p-' + photo, place: '', spec: '', qty: 1, price: null, cur: 'CNY', buyDate: '', startDate: '', expDate: '', manualDate: '', rebuy: '', log: [], links: [], created: n, demo: true, ...o });
  const items = [
    mk(1, 0, '洗发水', 'shampoo', { place: '淋浴间架子', spec: '500毫升', qty: 1, price: 59, buyDate: ago(100), startDate: ago(41), log: logs(134, 88, 41) }),
    mk(2, 0, '牙膏', 'toothpaste', { place: '洗手台抽屉', spec: '120克', qty: 2, price: 25.8, buyDate: ago(20), startDate: ago(12), log: logs(12) }),
    mk(3, 0, '卷纸', 'tp', { place: '马桶旁边柜', spec: '每提10卷，每卷140克', qty: 3, price: 32.9, buyDate: ago(15), startDate: ago(6), log: logs(48, 27, 6), links: [
      link(1, '示例店甲', '卷纸 10卷装', h(40, 29.9, 10, '卷'), h(3, 32.9, 10, '卷')),
      link(2, '示例店乙', '卷纸 27卷整箱', h(30, 79, 27, '卷'), h(3, 72.9, 27, '卷')),
      link(3, '示例店丙', '卷纸 按重量卖', h(9, 45, 2800, '克'))] }),
    mk(4, 1, '咖啡豆', 'coffee', { place: '吊柜第二层', spec: '454克', qty: 1, price: 68, buyDate: ago(9), startDate: ago(8), expDate: L.addDays(t, 120), links: [
      link(4, '示例店甲', '咖啡豆 454克', h(35, 72, 454, '克'), h(5, 68, 454, '克')),
      link(5, '示例店丁', '咖啡豆 1千克', h(5, 129, 1, '千克'))] }),
    mk(5, 1, '牛奶', 'milk', { place: '冰箱门', spec: '1升', qty: 2, price: 15.9, buyDate: ago(4), startDate: ago(1), expDate: L.addDays(t, 3) }),
    mk(6, 1, '猫罐头', 'can', { place: '猫够不到的地方', spec: '85克', qty: 6, price: 8.5, buyDate: ago(10), manualDate: L.addDays(t, 5) }),
    mk(7, 2, '洗衣液', 'detergent', { place: '阳台', spec: '3千克', qty: 0, price: 39.9, buyDate: ago(80), rebuy: 'want', log: logs(62, 2) }),
    mk(8, 2, '五号电池', 'battery', { place: '电视柜左边抽屉', spec: '每盒8节', qty: 5, price: 19.9, buyDate: ago(60) })
  ];
  return { boxes, items };
};
