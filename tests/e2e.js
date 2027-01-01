// Walks through every feature on a phone-sized screen. node tests/e2e.js  (needs Playwright; serves the app itself)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), out = process.env.SHOTS || '';
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let down = false;
const srv = http.createServer((q, r) => { if (down) return q.socket.destroy(); let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(f)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'text/plain' }); r.end(b); }); });
const L = require('../js/logic.js');
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
// Whatever button a finger lands on, nothing inside it moves or changes (the ripple once borrowed other rules' tags, and pushed a label off :last-child)
const pressed = () => {
  const seen = b => [...b.querySelectorAll('*')].map(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.tagName, c.color, c.fontSize, c.backgroundColor, c.backgroundImage.length, r.x | 0, r.y | 0, r.width | 0, r.height | 0].join(); }).join(';');
  const bad = []; let rings = 0;
  for (const b of document.querySelectorAll(document.querySelector('dialog') ? 'dialog button' : 'button')) {
    const r = b.getBoundingClientRect(); if (!r.width || b.disabled) continue;
    const was = seen(b); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    if (seen(b) !== was) bad.push(b.className + ' ' + b.textContent.trim().slice(0, 10));
    rings += b.getAnimations().length;
  }
  return { bad, rings: rings > 0 };
};
// Words on buttons and labels can be read: at least 3 to 1 against what is behind them
const faint = () => {
  const rgb = c => c.match(/[\d.]+/g).map(Number), lum = c => rgb(c).slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
  return [...document.querySelectorAll('button,.btn,.tag,.when,.sq,nav em')].filter(e => e.getBoundingClientRect().width && !e.disabled && e.innerText.trim()).flatMap(e => {
    let at = e, bg; for (; at; at = at.parentElement) { bg = getComputedStyle(at).backgroundColor; if (!(rgb(bg)[3] < .5)) break; }
    const a = lum(getComputedStyle(e).color), z = lum(bg), ratio = (Math.max(a, z) + .05) / (Math.min(a, z) + .05);
    return ratio < 3 ? [`${e.innerText.trim().slice(0, 10)} ${ratio.toFixed(1)}`] : [];
  });
};
let fails = 0;
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch();
  // All at once is too much for a small machine: pages then take longer to open than the tests wait
  let free = 14; const line = [];
  const T = async (name, fn, o = {}) => {
    if (free) free--; else await new Promise(r => line.push(r));
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, locale: 'zh-CN', acceptDownloads: true, reducedMotion: 'reduce', serviceWorkers: 'block', ...o });
    const p = await c.newPage(), errs = [], ext = []; p.setDefaultTimeout(8000);
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => { if (!/^(http:\/\/localhost|blob:|data:)/.test(r.url())) ext.push(r.url()); });
    // waitForFunction does not ask again when handed a promise: it returns at once, even for false. Stored data is waited for with h.until
    const wait = p.waitForFunction.bind(p);
    p.waitForFunction = (fn, ...a) => { if (/\basync\b|\.then\(|\bDB\./.test(String(fn))) throw new Error('use h.until for this: ' + fn); return wait(fn, ...a); };
    const h = {
      p, c, tap: s => p.locator(s).first().tap(), btn: t => p.getByRole('button', { name: t }).last().tap(), txt: s => p.locator(s).first().innerText(),
      has: t => p.getByText(t).first().waitFor(), go: x => p.goto(base + '#' + x), shot: n => out && p.waitForTimeout(350).then(() => p.screenshot({ path: `${out}/${n}.png` })),
      until: async fn => { for (let i = 0; i < 160; i++) { if (await p.evaluate(fn)) return; await p.waitForTimeout(50); } throw new Error('never came true: ' + fn); },
      draft: async f => { for (let i = 0; i < 60; i++) { const t = await p.evaluate(() => DB.get('meta', 'draft')); if (t && f(t)) return; await p.waitForTimeout(50); } throw new Error('draft: ' + f); },
      find: async q => { if (!await p.locator('#find').count()) await p.locator('.ttl [data-act=find]').tap(); await p.fill('#find', q); },
      item: name => p.evaluate(n => DB.all('items').then(a => a.find(x => x.name === n)), name)
    };
    try { await p.goto(base); await p.waitForSelector('.bx'); if (name === 'boxes') await h.shot('home'); await fn(h); assert.deepStrictEqual(errs, []); assert.deepStrictEqual(ext, []); console.log('ok  ', name); }
    catch (e) { fails++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 9).join('\n     '), errs); if (out) await p.screenshot({ path: `${out}/fail-${name.replace(/[^\w ,-]/g, '')}.png` }).catch(() => {}); }
    await c.close(); if (line.length) line.shift()(); else free++;
  };
  await Promise.all([
    T('boxes', async h => {
      await h.btn('新盒子'); await h.btn('好了'); await h.has('盒子要有个名字'); await h.p.fill('#b-name', '药箱'); await h.btn('好了'); await h.p.getByRole('button', { name: '药箱，0件' }).tap(); await h.has('猫先住下了'); await h.shot('box-empty');
      await h.btn('改名或删除盒子'); await h.btn('改名字'); await h.p.fill('#b-name', '急救箱'); await h.btn('好了'); await h.has('急救箱');
      await h.btn('改名或删除盒子'); await h.btn('删除盒子'); await h.tap('dialog button[data-v=all]'); await h.p.waitForSelector('.bx'); assert.equal(await h.p.locator('.bx').count(), 3);
      await h.go('box-demo-box0'); await h.shot('box'); await h.btn('改名或删除盒子'); await h.btn('删除盒子'); await h.btn('搬到别的盒子'); await h.btn('厨房'); await h.p.getByRole('button', { name: /^厨房，6件/ }).waitFor();
      await h.go('box-demo-box2'); await h.btn('改名或删除盒子'); await h.btn('删除盒子'); await h.btn('连2件东西一起删掉'); await h.p.waitForFunction(() => document.querySelectorAll('.bx').length === 1);
      assert.equal(await h.p.evaluate(() => DB.all('photos').then(a => a.length)), 6);
    }),
    T('add item with only a name, then photo and all fields', async h => {
      await h.btn('收进来'); await h.btn('自己填'); await h.btn('收好'); await h.has('先给它起个名字'); await h.shot('form');
      await h.p.fill('#f-name', '<b>创可贴</b>'); await h.btn('收好'); await h.p.waitForSelector('.act'); assert.equal(await h.p.locator('main h2').count(), 0); await h.shot('v15-item-plain'); assert.equal(await h.txt('h1'), '<b>创可贴</b>');
      await h.btn('编辑'); await h.p.fill('#f-price', 'abc'); await h.btn('保存'); await h.has('价格要填数字');
      await h.p.fill('#f-price', '12.5'); await h.p.fill('#f-place', '抽屉'); await h.p.fill('#f-spec', '100片'); await h.p.fill('#f-buy', '2026-01-02'); await h.p.fill('#f-start', '2026-01-03'); await h.p.fill('#f-exp', '2030-02-03'); await h.tap('[data-step="1"]');
      await h.p.locator('input[aria-label=从相册选]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: await h.p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const g = c.getContext('2d'); for (let i = 0; i < 4000; i++) { g.fillStyle = `hsl(${i % 360} 70% 50%)`; g.fillRect(Math.random() * 3000, Math.random() * 2000, 90, 90); } return c.toDataURL().split(',')[1]; }).then(s => Buffer.from(s, 'base64')) });
      await h.p.waitForSelector('#f-prev img[src^=data]'); await h.btn('保存'); await h.has('¥12.50');
      const x = await h.item('<b>创可贴</b>'); assert.deepEqual([x.qty, x.price, x.place, x.spec, x.buyDate, x.startDate, x.expDate], [2, 12.5, '抽屉', '100片', '2026-01-02', '2026-01-03', '2030-02-03']);
      const ph = await h.p.evaluate(id => DB.get('photos', id).then(async q => { const i = await createImageBitmap(new Blob([q.buf])); return [i.width, i.height, q.type, q.buf.byteLength]; }), x.photo);
      assert.deepEqual(ph.slice(0, 3), [1080, 720, 'image/jpeg']); assert(ph[3] < 5e5, 'size ' + ph[3]);
      await h.p.reload(); await h.p.waitForFunction(() => document.querySelector('.pic img')?.naturalWidth === 1080);
      await h.btn('编辑'); await h.p.fill('#f-name', '改了一半'); await h.btn('关闭'); await h.btn('继续填'); assert.equal(await h.p.inputValue('#f-name'), '改了一半'); await h.btn('关闭'); await h.btn('不要了'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.btn('删除'); await h.p.locator('dialog button[data-v=y]').tap(); await h.p.waitForSelector('.list'); assert.equal(await h.item('<b>创可贴</b>'), undefined); assert.equal(await h.p.evaluate(id => DB.get('photos', id), x.photo), undefined);
    }),
    T('used up, date, undo, buy again', async h => {
      await h.go('item-demo-i5'); await h.btn('用完了'); await h.has('还剩1份'); await h.shot('used'); assert.equal((await h.item('牛奶')).qty, 1); assert.equal((await h.item('牛奶')).log[0].date, L.today());
      await h.btn('点错了，撤销'); await h.has('又叼回来了'); let x = await h.item('牛奶'); assert.deepEqual([x.qty, x.log.length, x.startDate], [2, 0, L.addDays(L.today(), -1)]);
      await h.btn('用完了'); const y = L.addDays(L.today(), -1); await h.p.fill('#u-date', y); await h.btn('先不买'); await h.p.waitForFunction(() => !document.querySelector('dialog')); x = await h.item('牛奶'); assert.deepEqual([x.log[0].date, x.startDate, x.rebuy], [y, y, 'no']);
      await h.btn('用完了'); await h.has('最后一份用完了'); await h.btn('要，提醒我买'); await h.has('已经放进“该买了”'); await h.has('平时一份大约用1天'); await h.shot('out');
      await h.btn('撤销上次'); await h.p.getByRole('button', { name: '用完了', exact: true }).waitFor(); assert.equal((await h.item('牛奶')).qty, 1); await h.btn('用完了'); await h.btn('要，提醒我买'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.go('remind'); await h.has('牛奶'); await h.p.getByRole('button', { name: /牛奶/ }).tap(); await h.btn('买回来了'); await h.tap('[data-step="1"]'); await h.p.fill('#r-price', '14.9'); await h.btn('放回盒子'); await h.has('现在有2份'); x = await h.item('牛奶'); assert.deepEqual([x.qty, x.price, x.rebuy, x.startDate, x.expDate], [2, 14.9, '', L.today(), '']);
      await h.btn('改这条记录的日期'); await h.p.fill('#g-date', '2099-01-01'); await h.btn('保存'); await h.has('不能晚于今天'); await h.p.fill('#g-date', L.addDays(y, -3)); await h.btn('保存'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
    }),
    T('reduce by hand and undo', async h => {
      const q = () => h.txt('.left dd'), less = h.p.getByRole('button', { name: '手动减少一份' }), back = h.p.getByRole('button', { name: '撤销刚才的减少' }), is = n => h.p.waitForFunction(n => document.querySelector('.left dd').textContent === n, n);
      await h.go('item-demo-i5'); await is('2'); const before = await h.item('牛奶'); assert.equal(await back.count(), 0); await h.shot('reduce-before');
      const at = await less.boundingBox(); assert(at.width >= 44 && at.height >= 44);
      await less.tap(); await is('1'); assert.deepEqual(await h.item('牛奶'), { ...before, qty: 1 }); assert.equal(await h.p.locator('dialog').count(), 0); await h.has('不算用完'); await h.shot('reduce');
      assert.deepEqual(await less.boundingBox(), at); const u = await back.boundingBox(); assert(u.width >= 44 && u.height >= 44);
      await less.tap(); await is('0'); assert.deepEqual(await h.item('牛奶'), { ...before, qty: 0, startDate: '' }); assert(await less.isDisabled()); await h.has('用光了'); assert.equal(await h.p.locator('main h2').count(), 0); await h.p.getByRole('button', { name: '买回来了' }).waitFor(); await h.shot('reduce-zero');
      await back.tap(); await is('1'); await back.tap(); await is('2'); assert.deepEqual(await h.item('牛奶'), before); assert.equal(await back.count(), 0);
      await less.tap(); await is('1'); await h.btn('用完了'); await h.btn('先不买'); await h.p.waitForFunction(() => !document.querySelector('dialog')); assert.equal(await q(), '0'); assert.equal(await back.count(), 0); assert.equal((await h.item('牛奶')).log.length, 1);
      await h.go('home'); await h.btn('清空示例'); await h.p.locator('dialog button[data-v=y]').tap(); await h.has('现在都是你的地盘'); assert.equal(await h.item('牛奶'), undefined);
    }),
    T('prices: sort, mixed units, new price, history, edit, delete', async h => {
      await h.go('item-demo-i3'); await h.has('单位不一样，没法放在一起比'); assert.equal(await h.p.locator('.best').count(), 1); assert.match(await h.txt('.best'), /示例店乙/);
      const a = h.p.locator('.best a'); assert.deepEqual([await a.getAttribute('href'), await a.getAttribute('target'), await a.getAttribute('rel')], ['https://example.com/2', '_blank', 'noopener noreferrer']);
      const card = h.p.locator('.lk', { hasText: '示例店甲' }); await card.getByText('改价格').tap(); await h.btn('记下新价格'); await h.has('总价要填数字'); await h.p.fill('#l-total', '19.9'); await h.has('¥1.99/卷'); await h.btn('记下新价格'); await h.has('降价了'); assert.match(await h.txt('.best'), /示例店甲[^]*降了/);
      await card.getByRole('button', { name: '历史和编辑' }).tap(); assert.equal(await h.p.locator('dialog .hist li').count(), 3); await h.shot('history'); await h.btn('编辑链接'); await h.p.fill('#l-total', '21'); await h.btn('保存'); await h.has('总价 ¥21'); assert.equal((await h.item('卷纸')).links[0].history.length, 3);
      await h.p.locator('.lk', { hasText: '示例店丙' }).getByRole('button', { name: '历史和编辑' }).tap(); await h.btn('删除链接'); await h.p.locator('dialog button[data-v=y]').tap(); await h.p.waitForFunction(() => !document.body.innerText.includes('没法放在一起比')); assert.equal(await h.p.locator('.lk').count(), 2);
    }),
    T('paste share text into a new and an existing item', async h => {
      await h.btn('收进来'); await h.btn('粘贴购物分享'); await h.btn('拆开看看'); await h.has('先把分享文字粘贴进来');
      await h.p.fill('#p-text', '【淘宝】假一赔四 https://m.tb.cn/h.7XyZabc?tk=Ab12Cd34 HU926 「云朵软抽纸 110抽*24包」到手价49.9元\n点击链接直接打开'); await h.btn('拆开看看'); await h.has('猫拆出了这些');
      const v = i => h.p.inputValue(i); assert.deepEqual([await v('#l-name'), await v('#l-plat'), await v('#l-total'), await v('#l-amount'), await v('#l-unit'), await v('#l-url')], ['云朵软抽纸 110抽*24包', '淘宝', '49.9', '110×24', '抽', 'https://m.tb.cn/h.7XyZabc?tk=Ab12Cd34']); await h.has('¥0.0189/抽'); await h.shot('check');
      await h.btn('保存'); await h.has('买回来了'); assert.equal((await h.item('云朵软抽纸 110抽*24包')).links.length, 1);
      await h.go('item-demo-i2'); assert.equal(await h.p.getByText('比价').count(), 0); await h.btn('编辑'); await h.btn('加比价链接'); await h.p.fill('#p-text', '【京东】https://3.cn/2abc 「牙膏 120g*3支」'); await h.btn('拆开看看'); await h.has('价格没找到'); await h.btn('保存'); await h.has('总价要填数字'); await h.p.fill('#l-total', '36'); await h.btn('保存'); await h.has('¥10/100克'.slice(0, 3)); assert.equal((await h.item('牙膏')).links[0].history[0].amount, 360);
      await h.btn('加链接'); await h.btn('不粘贴，自己填'); await h.p.fill('#l-url', 'javascript:alert(1)'); await h.p.fill('#l-total', '5'); await h.btn('保存'); await h.has('链接看起来不对'); await h.p.fill('#l-url', ''); await h.btn('保存'); await h.has('没填规格数量'); assert.equal(await h.p.locator('.best').count(), 0);
    }),
    T('reminders and prediction', async h => {
      await h.go('item-demo-i1'); await h.has('按你的速度，一份大约用'); assert.match(await h.txt('main'), /47天/);
      await h.go('item-demo-i8'); assert.equal(await h.p.getByText('什么时候用完').count(), 0); await h.btn('编辑'); await h.p.fill('#f-manual', L.addDays(L.today(), 2)); await h.btn('保存'); await h.has('改日期'); await h.has('大约2天后用完'); await h.go('remind'); await h.has('五号电池');
      await h.go('set'); await h.p.selectOption('#low', '3'); await h.go('remind'); await h.p.waitForFunction(() => !document.body.innerText.includes('猫罐头')); await h.has('五号电池');
    }),
    T('backup with photos into an empty device, clear examples', async h => {
      await h.go('set'); await h.btn('抹茶绿'); await h.btn('纸箱猫'); await h.shot('matcha-set');
      const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]); const file = await d.path(), j = JSON.parse(fs.readFileSync(file)); assert.equal(j.photos.length, 8); assert.match(d.suggestedFilename(), /^maoshouzhe-\d{4}-\d\d-\d\d\.json$/);
      const before = await h.p.evaluate(async () => [await DB.all('items'), await DB.all('boxes'), await Promise.all((await DB.all('photos')).map(async p => [p.id, p.buf.byteLength, p.type]))]);
      await h.p.locator('dialog').count(); await h.go('home'); await h.btn('清空示例'); await h.btn('清空'); await h.has('清空了'); await h.shot('cleared'); assert.deepEqual(await h.p.evaluate(async () => [(await DB.all('items')).length, (await DB.all('boxes')).length, (await DB.all('photos')).length]), [0, 0, 0]);
      await h.p.reload(); await h.has('家里还没有盒子'); assert.equal(await h.p.locator('.bx').count(), 0);
      await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '自己的'); await h.btn('收好'); await h.p.fill('#b-name', '我的盒子'); await h.btn('好了'); await h.has('收好了');
      await h.go('set'); await h.btn('浅粉'); await h.p.waitForSelector('[data-v=pink][aria-pressed=true]'); await h.p.setInputFiles('#importFile', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('oops') }); await h.has('导入不了'); await h.btn('知道了');
      await h.p.setInputFiles('#importFile', file); await h.btn('合并'); await h.has('导入好了'); assert.equal(await h.p.evaluate(() => DB.all('items').then(a => a.length)), 9); assert.equal(await h.p.evaluate(() => document.documentElement.dataset.look), 'pink');
      await h.go('set'); await h.p.setInputFiles('#importFile', file); await h.btn('用备份替换'); await h.tap('dialog button[data-v=y]'); await h.until(() => DB.all('items').then(a => a.length === 8)); await h.p.waitForSelector('html[data-look=matcha]'); assert.deepEqual(await h.p.evaluate(async () => [await DB.all('items'), await DB.all('boxes'), await Promise.all((await DB.all('photos')).map(async p => [p.id, p.buf.byteLength, p.type]))]), before); assert.equal(await h.p.evaluate(() => document.documentElement.dataset.look), 'matcha');
      await h.p.waitForFunction(() => [...document.querySelectorAll('.bx img')].length > 5 && [...document.querySelectorAll('.bx img')].every(i => i.naturalWidth)); await h.shot('matcha-home');
    }),
    T('edited examples and own items survive clearing', async h => {
      await h.go('item-demo-i4'); await h.tap('[data-act=edit]'); await h.p.fill('#f-name', '我的豆子'); await h.btn('保存'); await h.has('改好了'); await h.go('home'); await h.btn('清空示例'); await h.btn('清空'); await h.has('清空了'); assert.deepEqual(await h.p.evaluate(async () => [(await DB.all('items')).map(x => x.name), (await DB.all('boxes')).map(x => x.name), (await DB.all('photos')).length]), [['我的豆子'], ['厨房'], 1]); assert.equal(await h.p.locator('.demo').count(), 0);
    }),
    T('merge keeps my changes, a first box can be made from the form', async h => {
      await h.go('set'); const [dl] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]), file = await dl.path();
      await h.go('item-demo-i4'); await h.tap('[data-act=edit]'); await h.p.fill('#f-name', '我的豆子'); await h.btn('保存'); await h.has('改好了');
      await h.go('set'); await h.p.setInputFiles('#importFile', file); await h.btn('合并'); await h.has('这里都有了'); assert.equal(await h.p.evaluate(() => DB.get('items', 'demo-i4').then(x => x.name)), '我的豆子');
      await h.p.evaluate(() => DB.write(s => { s.items.clear(); s.boxes.clear(); s.photos.clear(); })); await h.p.reload(); await h.p.waitForSelector('[data-act=add]'); await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '药');
      assert.match(await h.txt('#f-box'), /还没有盒子/); await h.p.selectOption('#f-box', '+'); await h.p.locator('dialog input').last().fill('药箱'); await h.p.locator('dialog').last().locator('button.solid').tap(); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1); await h.btn('收好'); await h.until(() => DB.all('items').then(a => a.length === 1));
    }),
    T('iPhone: home screen tip, backup through the share sheet', async h => {
      await h.p.addInitScript(() => { navigator.canShare = d => d.files.length === 1; navigator.share = async d => { if (window.NO) throw new DOMException('', 'AbortError'); window.S = [d.files[0].name, d.files[0].type, await d.files[0].text(), navigator.userActivation.isActive]; }; });
      await h.p.reload(); await h.has('先把猫请到桌面'); await h.shot('iphone'); await h.go('set'); await h.btn('导出备份'); await h.btn('保存备份'); await h.has('备份导出了');
      const s = await h.p.evaluate(() => S); assert.match(s[0], /^maoshouzhe-.*\.json$/); assert.equal(s[3], true); assert.equal(L.readBackup(s[2]).photos.length, 8);
      await h.p.evaluate(() => { window.NO = true; }); await h.btn('导出备份'); await h.btn('保存备份'); await h.has('没有保存文件');
      await h.p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); await h.go('home'); await h.p.reload(); await h.p.waitForSelector('.bx'); assert.equal(await h.p.locator('#tip-home').count(), 0); await h.go('set'); await h.has('删掉桌面图标');
    }, { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }),
    ...['iPhone', 'Android'].map(os => T(`${os}: sheets slide, ${os === 'iPhone' ? 'and are pulled down to close' : 'and are not pulled down'}`, async h => {
      const iphone = os === 'iPhone', cdp = await h.c.newCDPSession(h.p), open = () => h.p.locator('dialog').count();
      // movements are written down as they start: on a slow machine they are over before the test can look
      await h.p.evaluate(() => { window.MOVES = []; document.addEventListener('animationstart', e => { if (e.target.matches('dialog') && !e.pseudoElement) MOVES.push(e.animationName); }, true); const f = Element.prototype.animate; Element.prototype.animate = function (...a) { if (this.matches('dialog')) MOVES.push('closing'); return f.apply(this, a); }; });
      const moved = n => h.p.waitForFunction(n => MOVES.join() === n, n);
      const settle = () => h.p.waitForFunction(() => [...document.querySelectorAll('dialog')].every(d => !d.getAnimations().length));
      // a real finger on the title of the top sheet
      const pull = async dy => {
        await settle(); const b = await h.p.locator('dialog h2').last().boundingBox(), x = b.x + 10, y = b.y + b.height / 2;
        const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at }] });
        await touch('touchStart', y); for (let i = 1; i <= 5; i++) await touch('touchMove', y + dy * i / 5);
        // the finger rests before lifting: after a flick, this browser takes the next tap as "stop gliding" and no click follows
        await h.p.waitForTimeout(200); await touch('touchMove', y + dy + 1); await touch('touchEnd');
      };
      assert.equal(await h.p.evaluate(() => document.documentElement.classList.contains('ios')), iphone);
      await h.btn('收进来'); await moved('sheet-up'); await settle(); await h.shot('sheet-' + os);
      await pull(25); await settle(); assert.equal(await open(), 1);   // a nudge: stays, and back where it was
      assert.equal(await h.p.evaluate(() => getComputedStyle(document.querySelector('dialog')).transform), 'none');
      await pull(220);
      if (!iphone) { await h.p.waitForTimeout(400); assert.equal(await open(), 1); await h.btn('关闭'); await moved('sheet-up,closing'); }
      await h.p.waitForFunction(() => !document.querySelector('dialog'));
      // something typed: pulling down asks first
      await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '毛巾');
      if (iphone) await pull(220); else await h.btn('关闭');
      await h.has('刚填的内容不要了吗'); await h.btn('继续填'); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1); await settle();
      assert.equal(await h.p.inputValue('#f-name'), '毛巾'); assert.equal(await h.p.evaluate(() => getComputedStyle(document.querySelector('dialog')).transform), 'none');
      await h.btn('收好'); await h.has('收好了'); assert((await h.item('毛巾')));
    }, { reducedMotion: 'no-preference', ...(os === 'iPhone' && { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }) })),
    T('less motion: sheets appear and go without sliding', async h => {
      await h.btn('收进来'); assert.equal(await h.p.evaluate(() => document.querySelector('dialog').getAnimations().length), 0); await h.p.evaluate(() => { const f = Element.prototype.animate; window.MOVES = 0; Element.prototype.animate = function (...a) { MOVES++; return f.apply(this, a); }; }); await h.btn('关闭'); await h.p.waitForFunction(() => !document.querySelector('dialog')); assert.equal(await h.p.evaluate(() => MOVES), 0);
    }),
    // The hidden look. A real finger on the button: a tap made by the test would be too short
    ...['light', 'dark'].map(colorScheme => T(`hidden iPhone look, ${colorScheme}: hold, once a word, all pages, back`, async h => {
      const cdp = await h.c.newCDPSession(h.p), look = () => h.p.evaluate(() => document.documentElement.dataset.look), set = () => h.p.evaluate(() => DB.get('meta', 'settings'));
      const press = async (s, ms, move = 0) => { const b = await h.p.locator(s).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); if (move) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - move }] }); await h.p.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      // held until the look changes, which takes two seconds
      const flip = async () => { const b = await h.p.locator(gear).boundingBox(), was = await look(); await h.p.evaluate(() => document.addEventListener('pointerdown', () => { const t = performance.now(); new MutationObserver((_, o) => { window.TOOK = performance.now() - t; o.disconnect(); }).observe(document.documentElement, { attributeFilter: ['data-look'] }); }, { once: true, capture: true }));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await h.p.waitForFunction(w => document.documentElement.dataset.look !== w, was); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); const t = await h.p.evaluate(() => TOOK); assert(t >= 1950, 'after ' + t); };
      const gear = '#dock [data-go=set]', word = '这都能发现吗？', said = () => h.p.evaluate(() => window.SAID.filter(t => t[0] === '这都能发现吗？').map(t => t[1]));
      // every word that is shown, and for how long
      const listen = () => h.p.evaluate(() => { window.SAID = []; let at; new MutationObserver(() => { const t = document.querySelector('#toast'), on = t.classList.contains('on'); if (on && !at) at = performance.now(); if (!on && at) { SAID.push([t.textContent, performance.now() - at]); at = 0; } }).observe(document.querySelector('#toast'), { attributes: true }); });
      const fits = async r => assert.deepEqual(await h.p.evaluate(() => { const w = innerWidth, o = []; if (document.scrollingElement.scrollWidth > w) o.push('scroll'); for (const e of document.querySelectorAll('button,a,input,select')) { const r = e.getBoundingClientRect(); if (!r.width || e.type === 'file') continue; if (r.left < 0 || r.right > w + .5 || e.closest('#dock') && r.right > w - 10) o.push('out ' + e.textContent); if (r.height < 43.9 || r.width < 43.9) o.push('small ' + e.textContent + r.height); } return o; }), [], r);
      await listen(); await press(gear, 2300, 60); assert.equal(await look(), 'cream');   // the finger slid off
      await h.go('set'); assert(!(await h.txt('main')).includes('原生')); await h.go('home'); await h.p.waitForSelector('.bx');
      await flip(); await h.p.waitForSelector('html[data-look=native] .tile'); assert.equal(await h.p.evaluate(() => location.hash), '#home');   // letting go opens nothing
      await h.p.waitForFunction(() => SAID.length); const [ms] = await said(); assert(ms > 900 && ms < 2600, 'shown for ' + ms); await h.until(() => DB.get('meta', 'settings').then(s => s.ios && s.met));
      assert.equal((await set()).theme, 'cream'); assert.equal(await h.p.evaluate(() => getComputedStyle(document.body).backgroundColor), colorScheme === 'dark' ? 'rgb(0, 0, 0)' : 'rgb(242, 242, 247)'); await h.shot('native-home-' + colorScheme);
      // what the buttons do is the same as in the other looks
      await h.tap(gear); await h.p.waitForSelector('#low'); await fits('set'); const text = await h.txt('main'); assert(!text.includes('原生')); await h.tap('[data-act=looks]'); assert.equal(await h.p.locator('dialog .looks button').count(), 7); assert(!(await h.txt('dialog')).includes('原生')); await h.btn('关闭');
      await h.p.selectOption('#low', '14'); await h.until(() => DB.get('meta', 'settings').then(s => s.low === 14)); await h.tap('[data-act=cats]'); await h.btn('草莓'); await h.p.waitForFunction(() => document.querySelector('[data-act=cats]').textContent.includes('草莓')); await h.shot('native-set-' + colorScheme);
      const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]); assert.equal(L.readBackup(fs.readFileSync(await d.path(), 'utf8')).settings.theme, 'cream');
      await h.go('remind'); await h.has('牛奶'); await fits('remind'); await h.go('box-demo-box1'); await h.p.waitForSelector('.it'); await fits('box'); await h.p.locator('.it', { hasText: '牛奶' }).tap(); await h.p.waitForSelector('.act'); await fits('item'); await h.shot('native-item-' + colorScheme);
      assert.equal((await h.txt('main')).match(/3天后/g).length, 1); const before = await h.item('牛奶'); assert(await h.p.locator('[data-act=putBack]').isDisabled());
      await h.tap('[data-act=reduce]'); await h.p.waitForFunction(() => document.querySelector('.left .v').textContent === '1'); await h.tap('[data-act=putBack]'); await h.p.waitForFunction(() => document.querySelector('.left .v').textContent === '2'); assert.deepEqual(await h.item('牛奶'), before);
      await h.btn('用完了'); await h.has('要回购吗'); await h.btn('点错了，撤销'); await h.until(() => DB.get('items', 'demo-i5').then(x => x.qty === 2)); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.btn('编辑或删除'); await h.p.getByRole('button', { name: '编辑', exact: true }).tap(); await h.p.fill('#f-name', '鲜奶'); await h.btn('保存'); await h.has('改好了'); assert.equal(await h.txt('h1'), '鲜奶');
      await h.btn('编辑或删除'); await h.p.locator('dialog button[data-v=del]').tap(); await h.p.locator('dialog button[data-v=y]').tap(); await h.p.waitForSelector('.it'); assert.equal(await h.item('鲜奶'), undefined);
      await h.go('home'); await h.p.waitForSelector('.tile'); await fits('home'); await h.btn('找东西'); await h.p.fill('#find', '电池'); await h.has('找到1件'); await h.btn('关闭搜索'); await h.p.waitForSelector('.stats');
      await h.btn('新盒子'); await h.p.fill('#b-name', '一个名字特别长的盒子'); await h.btn('好了'); await h.p.waitForFunction(() => document.querySelectorAll('.tile').length === 5); await fits('long name');
      // kept after closing; there and back again without a word
      await h.p.reload(); await h.p.waitForSelector('html[data-look=native] .tile'); await listen();
      await flip(); await h.p.waitForSelector('html[data-look=cream] .bx'); await flip(); await h.p.waitForSelector('html[data-look=native] .tile'); await h.p.waitForTimeout(300); assert.deepEqual(await h.p.evaluate(() => [SAID.length, document.querySelector('#toast').classList.contains('on')]), [0, false]);
      await h.go('set'); await h.tap('[data-act=looks]'); await h.btn('浅粉'); await h.p.waitForSelector('html[data-look=pink] .looks'); const s = await set(); assert.deepEqual([s.ios, s.theme], [false, 'pink']);
    }, { colorScheme, viewport: { width: colorScheme === 'dark' ? 320 : 390, height: 780 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' })),
    // Each phone has its own hidden look, a computer has none. A real finger, held
    ...[['Android', 'material', ANDROID], ['computer', 'cream', undefined]].map(([on, becomes, userAgent]) => T(`holding 设置 on ${on === 'computer' ? 'a computer does nothing' : 'Android gives the Android look, never the iPhone one'}`, async h => {
      const cdp = await h.c.newCDPSession(h.p), look = () => h.p.evaluate(() => document.documentElement.dataset.look);
      const hold = async () => { const b = await h.p.locator('#dock [data-go=set]').boundingBox(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await h.p.waitForTimeout(2300); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      await hold(); await h.go('home'); assert.equal(await look(), becomes); assert.equal(await h.p.evaluate(() => DB.get('meta', 'settings').then(s => s.theme)), 'cream');
      if (becomes === 'cream') { await h.p.evaluate(async () => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, ios: true })); }); await h.p.reload(); await h.p.waitForSelector('.bx'); assert.equal(await look(), 'cream'); return; }   // not even when it is stored
      await h.p.waitForSelector('.tile'); await h.p.reload(); await h.p.waitForSelector('html[data-look=material] .tile'); await hold(); await h.p.waitForSelector('html[data-look=cream] .bx');
    }, { userAgent })),
    ...['light', 'dark'].map(colorScheme => T(`hidden Android look, ${colorScheme}: all pages, its own name, ripple, back`, async h => {
      const fits = async r => assert.deepEqual(await h.p.evaluate(() => { const w = innerWidth, o = []; if (document.scrollingElement.scrollWidth > w) o.push('scroll'); for (const e of document.querySelectorAll('button,a,input,select')) { const r = e.getBoundingClientRect(); if (!r.width || e.type === 'file') continue; if (r.left < 0 || r.right > w + .5) o.push('out ' + e.textContent); if (r.height < 43.9 || r.width < 43.9) o.push('small ' + e.textContent + r.height); } return o; }), [], r);
      await h.p.evaluate(async () => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, ios: true, met: true })); }); await h.p.reload(); await h.p.waitForSelector('html[data-look=material] .tile'); await fits('home'); await h.shot('material-home-' + colorScheme);
      // the other looks' styles must not reach it: it once shared a name with the pixel-art look
      assert.deepEqual(await h.p.evaluate(() => [getComputedStyle(document.body).backgroundImage, getComputedStyle(document.querySelector('.tile')).borderStyle]), ['none', 'none']);
      for (const [to, wait] of [['box-demo-box1', '.it'], ['item-demo-i3', '.act'], ['remind', '.it'], ['set', '#low']]) { await h.go(to); await h.p.waitForSelector(wait); await fits(to); await h.shot(`material-${to.split('-')[0]}-${colorScheme}`); assert.deepEqual(await h.p.evaluate(faint), [], to); }
      await h.tap('[data-act=looks]'); assert.deepEqual(await h.p.locator('dialog .looks button').evaluateAll(a => a.map(b => b.dataset.v).filter(v => ['native', 'material'].includes(v))), []); await h.btn('关闭'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.go('home'); await h.p.waitForSelector('.tile'); await h.p.locator('[data-act=find]').tap(); await h.p.fill('#find', '电池'); await h.has('找到1件'); await fits('find'); await h.btn('关闭搜索'); await h.p.waitForSelector('.stats');
      // the ripple, which less motion leaves out
      const press = async where => { await h.p.emulateMedia({ reducedMotion: 'no-preference', colorScheme }); await h.p.waitForTimeout(500); assert.deepEqual(await h.p.evaluate(pressed), { bad: [], rings: true }, where); await h.p.emulateMedia({ reducedMotion: 'reduce', colorScheme }); };
      await press('home'); await h.go('item-demo-i5'); await h.p.waitForSelector('.act'); await press('item'); await h.go('set'); await h.p.waitForSelector('#low'); await press('set');
      await h.tap('[data-act=looks]'); await press('looks'); await h.btn('关闭'); await h.p.waitForFunction(() => !document.querySelector('dialog')); await h.go('home'); await h.p.waitForSelector('.stats');
      await h.btn('收进来'); await h.p.waitForSelector('dialog'); await fits('ask'); await h.shot('material-ask-' + colorScheme); await h.btn('自己填'); /* the form is not measured: its number box is narrow at 320px in every look */ await h.p.fill('#f-name', '毛巾'); await h.shot('material-form-' + colorScheme);
      // the screen that cuts a photo is black in both
      await h.p.locator('input[aria-label=从相册选]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(await h.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 900; return c.toDataURL().split(',')[1]; }), 'base64') });
      await h.p.waitForSelector('#f-prev img[src^=data]'); await h.btn('裁剪'); await h.p.waitForSelector('.frame'); await h.shot('material-crop-' + colorScheme); assert.deepEqual(await h.p.evaluate(faint), [], 'crop'); await h.btn('取消'); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1); await h.btn('收好'); await h.has('收好了'); assert(await h.item('毛巾'));
    }, { colorScheme, viewport: { width: colorScheme === 'dark' ? 320 : 412, height: 840 }, userAgent: ANDROID })),
    T('hidden Android look in a dark browser: dark before app.js runs', async h => {
      await h.p.evaluate(() => localStorage.setItem('look', 'material')); await h.p.route('**/js/app.js', r => r.fulfill({ contentType: 'text/javascript', body: '' })); await h.p.reload();
      assert.equal(await h.p.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(18, 19, 23)');
    }, { userAgent: ANDROID, colorScheme: 'dark' }),
    T('hidden Android look: the colours of the wallpaper, and dark mode as the phone says', async h => {
      await h.p.addInitScript(() => { window.P = { dark: false, a1_600: '#006a60', a1_200: '#53dbc9', n1_50: '#eef1ef', n1_900: '#191c1b' }; window.MaoNative = { setLook(c) { window.BAR = c; }, setReminders() {}, notifyOn: () => false, notifyHour: () => 9, palette: () => JSON.stringify(P) }; });
      await h.p.evaluate(async () => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, ios: true, met: true })); }); await h.p.reload(); await h.p.waitForSelector('html[data-look=material] .tile');
      const seen = () => h.p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('.add-t')).color, window.BAR]);
      assert.deepEqual(await seen(), ['rgb(238, 241, 239)', 'rgb(0, 106, 96)', '#eef1ef']);
      await h.p.evaluate(() => { P.dark = true; appResume(); }); await h.p.waitForFunction(() => document.documentElement.hasAttribute('data-dark')); await h.p.waitForTimeout(400); assert.deepEqual(await seen(), ['rgb(25, 28, 27)', 'rgb(83, 219, 201)', '#191c1b']);
      // before app.js has run, in the app: dark already, although its web page is never told so by itself
      await h.p.addInitScript(() => { P.dark = true; }); await h.p.route('**/js/app.js', r => r.fulfill({ contentType: 'text/javascript', body: '' })); await h.p.reload();
      assert.deepEqual(await h.p.evaluate(() => [document.documentElement.dataset.look, document.documentElement.hasAttribute('data-dark')]), ['material', true]);
    }, { userAgent: ANDROID }),
    T('hidden iPhone look: a tap while a page is still sliding is not lost, and counts once', async h => {
      await h.p.evaluate(async () => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, ios: true, met: true })); }); await h.p.reload(); await h.p.waitForSelector('.tile'); const cdp = await h.c.newCDPSession(h.p);
      // the slide is made long, so that a slow machine is still inside it; the finger goes down and up where the button will be
      await h.p.addStyleTag({ content: '::view-transition-old(root),::view-transition-new(root),::view-transition-group(*){animation-duration:20s!important}' });
      await h.p.evaluate(() => { window.CLICKS = 0; window.ARRIVED = []; addEventListener('click', e => { if (e.target.closest('button')) CLICKS++; }); addEventListener('hashchange', () => ARRIVED.push(location.hash)); const f = document.startViewTransition.bind(document); document.startViewTransition = g => { const t = f(g); const n = ++SLIDES; t.ready.then(() => setTimeout(() => { SEEN = n; }, 250), () => {}); return t; }; window.SLIDES = window.SEEN = 0; });
      const spot = q => h.p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, q), sliding = async n => { await h.p.waitForFunction(n => SEEN === n, n); assert(await h.p.evaluate(() => /push|pop/.test(document.documentElement.className)), 'not sliding'); };
      const tap = async at => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await h.p.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      const hash = s => h.p.waitForFunction(s => location.hash.startsWith(s) && ARRIVED.length && ARRIVED[ARRIVED.length - 1].startsWith(s), s);
      await tap(await spot('.tile')); await hash('#box'); await sliding(1); await tap(await spot('.it')); await hash('#item');   // a row
      await sliding(2); await tap(await spot('[data-act=back]')); await hash('#box'); await sliding(3); await tap(await spot('#dock [data-go=set]')); await hash('#set');   // back, and the dock
      assert.deepEqual(await h.p.evaluate(() => [CLICKS, ARRIVED.map(a => a.split('-')[0])]), [4, ['#box', '#item', '#box', '#set']]);
      // a finger on a round corner still presses that button, and the clear space over the buttons of an item covers nothing
      const corners = q => h.p.evaluate(q => [...document.querySelectorAll(q)].filter(e => { const r = e.getBoundingClientRect(); return r.width && [[1, 1], [r.width - 1, 1], [1, r.height - 1], [r.width - 1, r.height - 1]].some(([x, y]) => !e.contains(document.elementFromPoint(r.x + x, r.y + y))); }).length, q);
      await h.p.waitForSelector('#low'); assert.equal(await corners('#dock button'), 0); await h.go('item-demo-i6'); await h.p.waitForSelector('.act'); assert.equal(await corners('.act button,.round'), 0); assert.equal(await h.p.evaluate(() => { const r = document.querySelector('.act').getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + 4).closest('.act'); }), false);
      // what should count only once: one less, not two. And a finger that scrolls presses nothing
      await h.go('home'); await h.p.waitForSelector('.tile'); await tap(await spot('.tile')); await hash('#box'); await sliding(4); const before = await h.p.evaluate(() => CLICKS); await h.p.evaluate(({ x, y }) => { const ev = (t, dy) => document.documentElement.dispatchEvent(new PointerEvent(t, { bubbles: true, isPrimary: true, clientX: x, clientY: y + dy })); ev('pointerdown', 60); ev('pointermove', 20); return new Promise(r => setTimeout(() => { ev('pointerup', 0); r(); }, 60)); }, await spot('.it')); await h.p.waitForTimeout(300); assert.equal(await h.p.evaluate(() => CLICKS), before); assert((await h.p.evaluate(() => location.hash)).startsWith('#box'));
      await tap(await spot('.it')); await hash('#item'); await sliding(5); const qty = () => h.p.evaluate(() => +document.querySelector('.left .v').textContent), n = await qty(); await tap(await spot('[data-act=reduce]')); await h.p.waitForFunction(n => +document.querySelector('.left .v').textContent < n, n); await h.p.waitForTimeout(400); assert.equal(await qty(), n - 1);
    }, { reducedMotion: 'no-preference', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }),
    T('hidden iPhone look: pages slide, and the app goes on working', async h => {
      await h.p.evaluate(async () => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, ios: true, met: true })); }); await h.p.reload(); await h.p.waitForSelector('.tile');
      await h.p.evaluate(() => { window.HOW = []; const f = document.startViewTransition.bind(document); document.startViewTransition = g => { const t = f(g); t.ready.then(() => HOW.push(document.documentElement.className.replace(/ios|rolled/g, '').trim())); return t; }; });
      const calm = () => h.p.waitForFunction(() => !/push|pop|melt/.test(document.documentElement.className)), how = n => h.p.waitForFunction(n => HOW.length === n, n);
      await h.tap('.tile'); await h.p.waitForSelector('.it'); await how(1); await calm(); await h.tap('.it'); await h.p.waitForSelector('.act'); await how(2); await calm(); await h.btn('返回'); await h.p.waitForSelector('.it'); await how(3); await calm();
      await h.tap('#dock [data-go=remind]'); await h.has('该买了'); assert.deepEqual(await h.p.evaluate(() => HOW), ['push', 'push', 'pop']);   // tabs do not slide
    }, { reducedMotion: 'no-preference', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }),
    T('an example with own content survives clearing, a tried one does not', async h => {
      await h.go('item-demo-i3'); await h.p.locator('.lk', { hasText: '示例店甲' }).getByText('改价格').tap(); await h.p.fill('#l-total', '19.9'); await h.btn('记下新价格'); await h.has('降价了'); assert.equal((await h.item('卷纸')).demo, false);
      await h.go('item-demo-i5'); await h.btn('用完了'); await h.btn('先不买'); await h.p.waitForFunction(() => !document.querySelector('dialog')); assert.equal((await h.item('牛奶')).demo, true);
      await h.p.evaluate(async () => { const x = await DB.get('items', 'demo-i2'); x.links.push({ id: 'z', platform: '', title: '', url: '', history: [{ date: '2026-01-01', total: 9, amount: null, unit: '' }] }); await DB.write(s => s.items.put(x)); });
      await h.p.reload(); await h.p.waitForSelector('.view, main'); await h.go('home'); await h.btn('清空示例'); await h.btn('清空'); await h.has('清空了');
      assert.deepEqual(await h.p.evaluate(async () => (await DB.all('items')).map(x => x.name).sort()), ['卷纸', '牙膏'].sort());
    }),
    ...[320, 360, 430, 820].map(w => T(`nothing sticks out at ${w}px, targets are big`, async h => {
      for (const r of ['home', 'box-demo-box0', 'item-demo-i3', 'item-demo-i7', 'remind', 'set']) {
        await h.go(r); await h.p.waitForTimeout(80);
        const bad = await h.p.evaluate(() => { const w = innerWidth, o = []; if (document.scrollingElement.scrollWidth > w) o.push('scroll ' + document.scrollingElement.scrollWidth); for (const e of document.querySelectorAll('button,a,input,select')) { const r = e.getBoundingClientRect(); if (!r.width || e.type === 'file') continue; if (r.left < -9 || r.right > w + 9) o.push('out ' + e.textContent); if (r.height < 44) o.push('small ' + e.textContent + r.height); } return o; });
        assert.deepEqual(bad, [], r); if (w === 320) await h.shot('w320-' + r);
      }
    }, { viewport: { width: w, height: 700 } })),
    T('a half filled form survives the app being closed', async h => {
      const draft = () => h.p.evaluate(() => DB.get('meta', 'draft')), until = async f => { for (let i = 0; i < 60; i++) { if (f(await draft())) return; await h.p.waitForTimeout(50); } throw new Error('draft: ' + f); }, kept = n => until(x => x && x.fields.name === n), gone = () => until(x => !x);
      const png = await h.p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 60; c.getContext('2d').fillRect(0, 0, 60, 60); return c.toDataURL().split(',')[1]; });
      await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '新毛巾'); await h.p.fill('#f-place', '柜子'); await h.p.fill('#f-exp', '2030-01-02'); await h.p.selectOption('#f-box', { label: '杂物' }); await h.tap('[data-step="1"]');
      await h.p.locator('input[aria-label=从相册选]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await until(x => x && x.photo && x.fields.qty === '2');
      await h.p.reload(); await h.has('“新毛巾”还没存好'); await h.shot('draft'); await h.btn('关闭'); await h.p.reload(); await h.btn('接着填'); await h.p.waitForSelector('#f-prev img[src^=data]'); assert.deepEqual([await h.p.inputValue('#f-place'), await h.p.inputValue('#f-qty'), await h.p.inputValue('#f-exp')], ['柜子', '2', '2030-01-02']);
      await h.btn('收好'); await h.has('存好了'); const x = await h.item('新毛巾'); assert.deepEqual([x.qty, x.boxId, !!x.photo], [2, 'demo-box2', true]); assert.equal(await draft(), undefined); await h.p.reload(); await h.p.waitForSelector('.act'); await h.p.waitForTimeout(150); assert.equal(await h.p.locator('dialog').count(), 0);
      await h.go('item-demo-i5'); await h.btn('编辑'); await h.p.fill('#f-name', '酸奶'); await kept('酸奶'); await h.btn('关闭'); await h.btn('不要了'); await gone();   // given up: nothing left
      await h.btn('编辑'); await h.p.fill('#f-name', '酸奶'); await kept('酸奶'); await h.p.reload(); await h.btn('接着填'); await h.btn('保存'); await h.has('存好了'); assert.equal((await h.item('酸奶')).id, 'demo-i5'); assert.equal(await h.item('牛奶'), undefined);
      await h.btn('编辑'); await h.p.fill('#f-name', '算了'); await kept('算了'); await h.p.reload(); await h.btn('不要了'); await gone();
    }),
    T('Android app: a photo taken while the app was closed, notifications allowed later, overdue backup, emoji', async h => {
      await h.p.addInitScript(() => { const n = window.N = { sys: false, on: false, parts: [], list: [] }; window.MaoNative = { setReminders: j => { n.list = JSON.parse(j); }, notifyOn: () => n.on && n.sys, notifyHour: () => 9, setNotify(o) { n.on = o; }, askNotify() { setTimeout(() => appPermission(n.sys), 10); }, openNotifySettings() { n.opened = (n.opened || 0) + 1; }, setLook() {}, photoDone() { n.done = true; }, backupStart() { n.parts = []; }, backupPart(s) { n.parts.push(s); }, backupSave() { setTimeout(() => appSaved(true), 10); } }; });
      const png = Buffer.from(await h.p.evaluate(() => { const c = document.createElement('canvas'); c.width = 90; c.height = 60; c.getContext('2d').fillRect(0, 0, 90, 60); return c.toDataURL().split(',')[1]; }), 'base64');
      await h.p.route('**/shot', r => r.fulfill({ contentType: 'image/jpeg', body: png }));
      await h.p.reload(); await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '台灯'); const [c] = await Promise.all([h.p.waitForEvent('filechooser'), h.p.locator('input[aria-label=拍照]').click()]); assert(c); for (let i = 0; i < 60 && !(await h.p.evaluate(() => DB.get('meta', 'draft').then(x => x && x.shooting))); i++) await h.p.waitForTimeout(50);
      await h.p.reload(); await h.btn('接着填'); await h.has('照片也找回来了'); assert.equal(await h.p.evaluate(() => N.done), true); await h.btn('收好'); await h.has('存好了'); assert((await h.item('台灯')).photo);
      await h.go('set'); await h.tap('[data-act=notifyOn]'); await h.btn('去系统设置'); await h.p.waitForFunction(() => N.opened === 1); await h.p.evaluate(() => appResume()); assert.equal(await h.p.evaluate(() => N.on), false);
      await h.tap('[data-act=notifyOn]'); await h.btn('去系统设置'); await h.p.waitForFunction(() => N.opened === 2); await h.p.evaluate(() => { N.sys = true; appResume(); }); await h.p.waitForSelector('[data-act=notifyOff]'); await h.has('会记得叫你');
      await h.p.evaluate(async d => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put({ ...s, since: d, backup: '', later: '' })); }, L.addDays(L.today(), -20)); await h.p.reload(); await h.p.waitForFunction(() => N.list.length); assert.deepEqual((await h.p.evaluate(() => N.list)).filter(e => !e.item).map(e => [e.key, e.date]), [['backup:' + L.addDays(L.today(), -13), L.today()]]);
      await h.p.evaluate(async () => { const x = await DB.get('items', 'demo-i4'); await DB.write(t => t.items.put({ ...x, place: '😀'.repeat(300000) })); }); await h.p.reload(); await h.go('set'); await h.btn('导出备份'); await h.has('备份导出了');
      assert(await h.p.evaluate(() => N.parts.length > 1 && N.parts.every(s => s.isWellFormed()) && JSON.parse(N.parts.join('')).items.some(x => x.place.length === 600000)));
    }),
    T('clearing the date says what happened', async h => { await h.go('item-demo-i5'); await h.btn('用完了'); await h.p.fill('#u-date', ''); await h.has('要有个日期，先记成今天'); assert.equal(await h.p.inputValue('#u-date'), L.today()); await h.btn('先不买'); }),
    // A character the font lacks is drawn with the phone's own, in the middle of a word. The browser is asked which font drew each one
    T('the handwriting font has Traditional Chinese too', async h => {
      const cdp = await h.c.newCDPSession(h.p); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
      const drawn = async text => {
        await h.p.evaluate(async t => { let d = document.querySelector('#probe'); if (!d) { d = document.createElement('div'); d.id = 'probe'; d.className = 'hand'; document.body.append(d); } d.textContent = t; d.offsetWidth; const frame = () => new Promise(requestAnimationFrame); await frame(); await frame(); while ([...document.fonts].some(f => f.status === 'loading')) await frame(); await document.fonts.ready; }, text);
        const { root } = await cdp.send('DOM.getDocument'), { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#probe' });
        return (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.filter(f => !f.isCustomFont).map(f => `${f.familyName}: ${f.glyphCount}`);
      };
      // a font file that is on its way shows the phone's characters meanwhile: asked again until it is there, or it never comes
      const foreign = async text => { let f; for (let i = 0; i < 20; i++) { f = await drawn(text); if (!f.length) break; await h.p.waitForTimeout(250); } return f; };
      const loaded = () => h.p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length);
      await foreign('浴室厨房杂物猫收着'); const before = await loaded();   // Simplified alone does not fetch the second file
      assert.deepEqual(await foreign('韓娛專輯 &Team周邊 泰娛 貓收著 收納盒'), []); assert.equal(await loaded(), before + 1);
      // every character of the two everyday lists: GB2312 and Big5, and what is written in Cantonese
      const all = await h.p.evaluate(() => [['gbk', 0xb0, 0xf7, 0xa1, 0xfe], ['big5', 0xa4, 0xf9, 0x40, 0xfe]].map(([name, a, z, from, to]) => { const d = new TextDecoder(name); let s = ''; for (let i = a; i <= z; i++) for (let j = from; j <= to; j++) s += d.decode(new Uint8Array([i, j])); return [...new Set(s)].filter(c => /[\u4e00-\u9fff]/.test(c)).join(''); }).join(''));
      assert(all.length > 18000, 'only ' + all.length);
      assert.deepEqual(await foreign(all + '嘅咗喺哋嚟嗰啲冇睇攞嘢唔啱咁噉嗮'), []);
    }),
    T('search', async h => {
      const names = () => h.p.locator('#found .it b:first-child').allInnerTexts();
      await h.find('电池'); await h.has('找到1件'); assert.equal(await h.p.locator('.bx').first().isVisible(), false); await h.shot('search'); await h.tap('#found .it'); await h.p.waitForSelector('.act'); assert.equal(await h.txt('h1'), '五号电池');
      await h.btn('返回'); await h.has('找到1件'); assert.equal(await h.p.inputValue('#find'), '电池'); await h.find('厨房'); await h.has('找到3件'); assert((await names()).includes('牛奶'));
      await h.find('<b>没有'); await h.has('没找到'); await h.shot('search-none'); await h.btn('关闭搜索'); assert.equal(await h.p.locator('.bx').first().isVisible(), true); assert.equal(await h.p.locator('#find').count(), 0); assert(await h.p.evaluate(() => document.activeElement.matches('.ttl [data-act=find]')));
      await h.find('牛奶'); await h.tap('nav [data-go=home]'); await h.p.waitForFunction(() => !document.querySelector('#find') && document.querySelector('.bx').offsetHeight);
      await h.find('牛奶'); await h.tap('nav [data-go=remind]'); await h.has('提前7天'); await h.tap('nav [data-go=home]'); await h.p.waitForSelector('.bx'); assert.equal(await h.p.locator('#find').count(), 0);
    }),
    ...['cream', 'native', 'material'].map(look => T(`the last thing is deleted in the middle of a search (${look})`, async h => {
      // only one thing is left in the house
      await h.p.evaluate(async ios => { const s = await DB.get('meta', 'settings'), all = await DB.all('items'); await DB.write(t => { all.filter(x => x.id !== 'demo-i5').forEach(x => t.items.delete(x.id)); t.meta.put({ ...s, ios, met: true }); }); }, look !== 'cream');
      await h.p.reload(); await h.p.waitForSelector(`html[data-look=${look}] [data-act=find]`);
      await h.btn('找东西'); await h.p.fill('#find', '牛奶'); await h.tap('#found .it'); await h.p.waitForSelector('.act');
      if (look !== 'cream') { await h.btn('编辑或删除'); await h.tap('dialog button[data-v=del]'); } else await h.btn('删除');
      await h.tap('dialog button[data-v=y]'); await h.has('删掉了'); await h.btn('返回'); await h.p.waitForFunction(() => location.hash === '#home' && document.querySelector('#rest'));
      await h.shot('last-deleted-' + look);
      assert.deepEqual(await h.p.evaluate(() => [!!document.querySelector('#find'), document.querySelector('#rest').hidden]), [false, false]);
    }, { cream: {}, native: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }, material: { userAgent: ANDROID } }[look])),
    T('a cleaner look: note, plain rows, link and day from the form', async h => {
      const icon = await h.p.locator('.ttl [data-act=find]').boundingBox(); assert(icon.width >= 44 && icon.height >= 44); assert.equal(await h.p.locator('#find').count(), 0); await h.shot('v15-home');
      await h.tap('.ttl [data-act=find]'); assert.equal(await h.p.evaluate(() => document.activeElement.id), 'find'); assert.equal(await h.p.getAttribute('#find', 'placeholder'), '喵喵喵，找什么？'); await h.shot('v15-find'); await h.tap('.ttl [data-act=find]'); assert.equal(await h.p.locator('#find').count(), 0);
      await h.go('box-demo-box0'); const row = h.p.locator('.it').filter({ hasText: '牙膏' }); assert.equal(await row.locator('.soft').count(), 0); assert.equal((await row.locator('.qty b').innerText()), '2'); await h.shot('v15-box');
      await h.go('item-demo-i2'); await h.has('洗手台抽屉'); const memo = '朋友送的\n<b>放高处</b> ' + '长'.repeat(170);   // an old place is the note now
      await h.btn('编辑'); await h.shot('v15-form-top'); await h.p.locator('#f-link').scrollIntoViewIfNeeded(); await h.shot('v15-form'); await h.p.fill('#f-place', memo); await h.p.fill('#f-name', ''); await h.btn('加比价链接'); await h.has('先给它起个名字');
      await h.p.fill('#f-name', '新牙膏'); await h.btn('保存'); await h.has('改好了'); await h.p.waitForTimeout(150); assert.equal(await h.p.locator('dialog').count(), 0);   // a refused link does not come back later
      assert.equal(await h.p.locator('.memo dd').innerText(), memo); await h.btn('编辑'); await h.p.fill('#f-spec', '90克'); await h.btn('加比价链接'); await h.p.waitForSelector('#p-text'); assert.equal((await h.item('新牙膏')).spec, '90克'); await h.btn('关闭'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.go('home'); await h.find('放高处'); await h.has('找到1件'); const l = await h.p.locator('#found .line').evaluate(e => [e.clientHeight, e.scrollWidth > e.clientWidth]); assert(l[0] < 30 && l[1]); await h.shot('v15-found');
      await h.go('item-demo-i1'); await h.btn('编辑'); assert.equal(await h.p.locator('#f-manual').isVisible(), false); await h.btn('关闭');   // worked out by itself
      await h.go('item-demo-i6'); await h.btn('编辑'); assert.equal(await h.p.inputValue('#f-manual'), L.addDays(L.today(), 5)); await h.p.fill('#f-manual', ''); await h.btn('保存'); await h.p.waitForFunction(() => !document.querySelector('dialog') && !document.querySelector('main').innerText.includes('改日期')); assert.equal(await h.p.getByText('什么时候用完').count(), 0);
      await h.p.evaluate(async d => { const x = await DB.get('items', 'demo-i6'); x.manualDate = d; await DB.write(s => { s.items.put(x); s.meta.put({ id: 'draft', item: x.id, isNew: false, fields: { name: '旧草稿', qty: '6', price: '', 'price-cur': 'CNY', place: '', spec: '', buy: '', start: '', exp: '', box: x.boxId }, photo: '', whole: '', drop: false }); }); }, L.addDays(L.today(), 9));
      await h.p.reload(); await h.btn('接着填'); assert.equal(await h.p.inputValue('#f-manual'), L.addDays(L.today(), 9));   // a draft from before 1.5.0 knows no day
    }),
    T('an old web component (Chrome 88): items, forms, backup', async h => {
      await h.p.addInitScript(() => { delete Object.hasOwn; delete Array.prototype.at; delete String.prototype.at; delete window.structuredClone; delete Crypto.prototype.randomUUID; delete Array.prototype.findLast; });
      await h.p.reload(); await h.p.waitForSelector('.bx'); assert.equal(await h.p.evaluate(() => typeof Object.hasOwn), 'undefined');
      await h.go('item-demo-i3'); await h.p.waitForSelector('.lk'); await h.tap('[data-act=edit]'); await h.p.fill('#f-price', '9'); await h.btn('保存'); await h.has('¥9');
      await h.go('home'); await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '旧手机'); await h.btn('收好'); await h.p.waitForSelector('.act');
      await h.go('set'); const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]); await h.p.setInputFiles('#importFile', await d.path()); await h.has('导入这个备份？'); await h.btn('合并'); await h.has('这里都有了');
    }),
    T('buying more before it ran out ends the old day', async h => {
      await h.go('item-demo-i6'); await h.has('大约5天后用完'); await h.btn('又买了'); await h.has('买了新的，要重新算'); assert.equal(await h.p.inputValue('#r-manual'), ''); await h.shot('v151-restock'); await h.btn('放回盒子'); await h.has('现在有7份');
      assert.equal((await h.item('猫罐头')).manualDate, ''); assert.equal(await h.p.getByText('大约5天后用完').count(), 0);
      const d = L.addDays(L.today(), 40); await h.btn('又买了'); assert.equal(await h.p.getByText('买了新的，要重新算').count(), 0); await h.p.fill('#r-manual', d); await h.btn('放回盒子'); await h.has('现在有8份'); assert.equal((await h.item('猫罐头')).manualDate, d);
      await h.go('item-demo-i1'); await h.btn('又买了'); assert.equal(await h.p.locator('#r-manual').isVisible(), false);   // worked out by itself
    }),
    T('nothing else starts while a backup is read', async h => {
      await h.go('set'); await h.p.evaluate(() => { const t = File.prototype.text; File.prototype.text = async function () { await new Promise(r => { window.goOn = r; }); return t.call(this); }; });
      await h.p.setInputFiles('#importFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'home-stash', version: 1, boxes: [], items: [] })) });
      await h.has('正在读备份'); await h.btn('收进来'); await h.p.waitForTimeout(200); assert.equal(await h.p.locator('dialog').count(), 0); await h.p.evaluate(() => goOn()); await h.has('导入这个备份？'); await h.btn('取消'); await h.p.waitForFunction(() => !document.querySelector('dialog')); await h.btn('收进来'); await h.has('自己填');
    }),
    T('copy the shopping list', async h => {
      await h.p.evaluate(() => { navigator.clipboard.writeText = async t => { if (window.NO) throw new Error('no'); window.T = t; }; });
      await h.go('remind'); await h.shot('remind'); await h.btn('复制清单'); await h.has('复制了1件'); assert.match(await h.p.evaluate(() => T), /^购物清单（\d+月\d+日）\n· 洗衣液（3千克）$/);
      await h.p.evaluate(() => { window.NO = true; }); await h.btn('复制清单'); assert.match(await h.p.inputValue('#list-text'), /洗衣液/); await h.shot('copy-by-hand'); await h.btn('关闭');
      await h.go('item-demo-i7'); await h.btn('不买了'); await h.go('remind'); await h.has('提前7天'); assert.equal(await h.p.getByText('复制清单').count(), 0);
    }),
    T('asks for a backup', async h => {
      const set = o => h.p.evaluate(async o => { const s = await DB.get('meta', 'settings'); await DB.write(t => t.meta.put(Object.assign(s, o))); }, o), get = () => h.p.evaluate(() => DB.get('meta', 'settings')), tip = () => h.p.locator('#tip-backup').count();
      const again = async () => { await h.go('home'); await h.p.reload(); await h.p.waitForSelector('.bx'); }, ago = n => L.addDays(L.today(), -n);
      await set({ since: ago(99) }); await again(); assert.equal(await tip(), 0); await set({ since: '' });   // only examples: nothing to lose
      await again(); await h.go('item-demo-i4'); await h.tap('[data-act=edit]'); await h.btn('保存'); await h.has('改好了'); await h.until(async () => (await DB.get('meta', 'settings')).since); assert.equal((await get()).since, L.today());
      await set({ since: ago(6) }); await again(); assert.equal(await tip(), 0); await set({ since: ago(7) }); await again(); await h.has('还没有备份过'); await h.shot('backup-tip');
      await h.btn('过几天再说'); await h.has('7天后再说'); assert.equal(await tip(), 0); await again(); assert.equal(await tip(), 0);
      await set({ later: L.today(), backup: ago(31) }); await again(); await h.has('已经31天没备份了'); await Promise.all([h.p.waitForEvent('download'), h.btn('现在备份')]); await h.has('备份导出了'); assert.equal(await tip(), 0); assert.equal((await get()).backup, L.today());
    }),
    T('the food characters: look, words, icons, backup', async h => {
      for (const [k, n] of [['e', '饭团'], ['f', '荷包蛋'], ['g', '吐司'], ['h', '草莓']]) {
        await h.go('set'); await h.tap(`[data-act=cat][data-v=${k}]`); await h.p.waitForSelector(`[data-v=${k}][aria-pressed=true]`); assert.equal(await h.p.locator('link[rel=manifest]').getAttribute('href'), `app-${k}.webmanifest`);
        for (const u of [`icons/${k}-192.png`, `icons/${k}-512.png`, `app-${k}.webmanifest`]) assert.equal(await h.p.evaluate(u => fetch(u).then(r => r.status), u), 200, u);
        if (k === 'h') await h.shot('food-set'); await h.go('home'); await h.p.getByRole('button', { name: '摸摸' + n }).tap(); await h.p.waitForTimeout(80); await h.shot('food-' + k); await h.find('zzz'); await h.has(n + '翻遍了'); await h.btn('关闭搜索');
      }
      await h.go('item-demo-i5'); await h.btn('用完了'); await h.btn('点错了，撤销'); await h.has('草莓又抱回来了'); await h.p.reload(); await h.go('home'); await h.p.getByRole('button', { name: '摸摸草莓' }).waitFor();
      await h.go('set'); const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]); assert.equal(L.readBackup(fs.readFileSync(await d.path(), 'utf8')).settings.cat, 'h');
    }),
    T('the cats with a coat: look, words, icons, teeth, backup', async h => {
      const coat = { i: '#eda254', j: '#93705c', k: '#5a4134', l: '#b28a62' };
      for (const [k, n] of [['i', '橘猫'], ['j', '布偶猫'], ['k', '暹罗猫'], ['l', '缅因猫']]) {
        await h.go('set'); await h.p.getByRole('button', { name: n }).tap(); await h.p.waitForSelector(`[data-v=${k}][aria-pressed=true]`); assert.equal(await h.p.locator('link[rel=manifest]').getAttribute('href'), `app-${k}.webmanifest`);
        for (const u of [`icons/${k}-192.png`, `icons/${k}-512.png`, `app-${k}.webmanifest`]) assert.equal(await h.p.evaluate(u => fetch(u).then(r => r.status), u), 200, u);
        if (k === 'l') await h.shot('coat-set'); await h.go('home'); const say = await h.txt('.say'); await h.p.getByRole('button', { name: '摸摸猫' }).tap(); await h.p.waitForFunction(t => document.querySelector('.say').textContent !== t, say); await h.shot('coat-' + k);
        for (const look of ['cream', 'pixel']) {   // every drawing is there, in its own colour, also in square dots
          await h.p.evaluate(async t => { const s = await DB.get('meta', 'settings'); await DB.write(o => o.meta.put({ ...s, theme: t })); }, look); await h.go('item-demo-i6'); await h.p.reload(); assert(await h.p.evaluate(k => ['big_', 'peek_', 'walk0_', 'walk1_'].every(d => ART[d + k].includes('#2b211d') && !PIXART[d + k].includes('#2b211d')), k), 'outline of ' + k); assert((await h.p.evaluate(k => ['big_', 'peek_', 'walk0_', 'walk1_'].map(d => [ART[d + k], PIXART[d + k]]).flat(), k)).every(a => a.includes(coat[k])), k);
          await h.p.getByRole('button', { name: '用完了', exact: true }).tap(); await h.p.waitForSelector('.stage .fang path'); assert.equal(await h.p.evaluate(() => document.querySelectorAll('.stage svg').length - [...document.querySelectorAll('.stage svg')].filter(s => s.children.length && !s.textContent.includes('undefined')).length), 0); assert(await h.p.evaluate(() => document.querySelector('.stage .fang').innerHTML.includes('#fffaf0'))); await h.shot(`coat-${k}-${look}`);
          await h.btn('点错了，撤销'); await h.has('猫又叼回来了');
        }
      }
      await h.go('set'); const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]); assert.equal(L.readBackup(fs.readFileSync(await d.path(), 'utf8')).settings.cat, 'l');
    }),
    ...['bacd', 'efgh', 'ijkl'].map(set => T('animation, ' + set, async h => {
      for (const c of set) { await h.p.evaluate(async c => { const s = await DB.get('meta', 'settings'); s.cat = c; await DB.write(o => o.meta.put(s)); }, c); await h.go('item-demo-i6'); await h.p.reload(); await h.p.getByRole('button', { name: '用完了', exact: true }).tap(); await h.p.waitForTimeout(1250); await h.p.screenshot({ path: out ? `${out}/anim-${c}.png` : undefined }); await h.has(/^还剩\d份/); await h.btn('先不买'); await h.p.waitForFunction(() => !document.querySelector('dialog')); }
    }, { reducedMotion: 'no-preference' })),
    T('photos of the first version are repaired', async h => {
      await h.p.evaluate(async () => {
        const all = await DB.all('photos'), s = await DB.get('meta', 'settings'), x = (await DB.all('items'))[3]; s.photoFormat = 0; const mine = { ...x, id: 'mine', name: '我拍的', demo: false, photo: 'my-photo' };
        await DB.write(o => { all.forEach(p => o.photos.put({ id: p.id, blob: new Blob(['broken']) })); o.photos.put({ id: 'my-photo', blob: new Blob([all[0].buf], { type: 'image/jpeg' }) }); o.photos.put({ id: 'lost', blob: null }); o.items.put({ ...x, photo: '' }); o.items.put(mine); o.items.put({ ...mine, id: 'mine2', name: '读不出', photo: 'lost' }); o.meta.put(s); });
      });
      await h.p.reload(); await h.p.waitForSelector('.bx'); await h.go('box-demo-box1'); await h.p.waitForFunction(() => document.querySelectorAll('.it img').length === 4 && [...document.querySelectorAll('.it img')].every(i => i.naturalWidth));
      assert.equal(await h.p.evaluate(() => DB.all('photos').then(a => a.filter(p => p.buf).length)), 9); assert.equal(await h.txt('.it .ph.no'), '读不出');
    }),
    T('Android app: share, back, notifications, backup, clipboard', async h => {
      await h.p.addInitScript(() => { const n = window.N = { on: false, h: 9, parts: '', list: [], ok: false }; window.MaoNative = { copy(t) { n.copied = t; }, clipboard: () => '「纸巾 100抽*10包」 https://3.cn/abc ¥20', backupStart() { n.parts = ''; }, backupPart(s) { n.parts += s; }, backupSave(f) { n.file = f; setTimeout(() => appSaved(true), 50); }, setReminders(j) { n.list = JSON.parse(j); }, notifyOn: () => n.on, notifyHour: () => n.h, setNotify(o, t) { n.on = o; n.h = t; }, askNotify() { setTimeout(() => appPermission(n.ok), 20); }, photoDone() { n.shot = (n.shot || 0) + 1; }, openNotifySettings() { n.settings = true; }, testNotify() { n.test = true; }, setLook(c, k) { n.look = c + k; } }; });
      await h.p.reload(); await h.p.waitForSelector('.bx'); const N = k => h.p.evaluate(k => N[k], k), back = () => h.p.evaluate(() => appBack()), gone = () => h.p.waitForFunction(() => !document.querySelector('dialog'));
      assert.deepEqual([await N('list'), await N('look'), await back()], [[], '#f6eedcb', false]);
      await h.tap('.bx'); await h.p.waitForSelector('.list'); assert.equal(await back(), true); await h.p.waitForSelector('.bx'); await h.go('set'); assert.equal(await back(), true); await h.p.waitForSelector('.bx');
      await h.btn('收进来'); await h.p.waitForSelector('dialog'); assert.equal(await back(), true); await gone();
      await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '药'); await h.p.fill('#f-exp', L.addDays(L.today(), 40)); assert.equal(await back(), true); await h.has('刚填的内容不要了吗'); await h.p.evaluate(() => appShare('【京东】https://3.cn/x 「垃圾袋 30只*5卷」¥15')); assert.equal(await back(), true); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1); await h.btn('收好');
      await h.p.waitForSelector('#l-name'); assert.equal(await h.p.inputValue('#l-name'), '垃圾袋 30只*5卷'); assert.equal(await h.p.inputValue('#l-total'), '15'); await h.btn('保存'); await h.has('垃圾袋 30只*5卷');
      assert.deepEqual((await N('list')).map(x => [x.date, x.text.slice(0, 5)]), [[L.addDays(L.today(), 26), '药快过期了'], [L.addDays(L.today(), 40), '药今天到期'], [L.addDays(L.today(), 7), '还没有备份']]);
      await h.go('remind'); await h.btn('复制清单'); await h.has('复制了'); assert.match(await N('copied'), /^购物清单/); await h.go('home'); await h.find('牛奶'); assert.equal(await back(), true); assert.equal(await h.p.locator('#find').count(), 0); assert.equal(await back(), false);
      await h.go('set'); await h.btn('打开手机通知'); await h.has('手机没有允许通知'); await h.btn('去系统设置'); await gone(); assert.equal(await N('settings'), true); await h.p.evaluate(() => { N.ok = true; }); await h.btn('打开手机通知'); await h.btn('发一条试试'); await h.p.waitForFunction(() => N.test); await h.p.selectOption('#hour', '20'); assert.deepEqual([await N('on'), await N('h')], [true, 20]); await h.shot('native-set');
      await h.btn('导出备份'); await h.has('备份导出了'); assert.equal(L.readBackup(await N('parts')).items.length, 10);
      const [pick] = await Promise.all([h.p.waitForEvent('filechooser'), h.p.evaluate(() => document.getElementById('importFile').click())]); await h.p.evaluate(() => appResume()); await pick.setFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(await N('parts')) }); await h.has('里面有'); assert.equal(await back(), true); await gone();
      await h.btn('收进来'); await h.btn('粘贴购物分享'); await h.tap('#p-clip'); await h.p.waitForSelector('#l-name'); assert.equal(await h.p.inputValue('#l-name'), '纸巾 100抽*10包');
    }),
    T('currency: picked by hand, remembered, shown, never compared', async h => {
      const cur = i => h.p.inputValue(i), closed = () => h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.p.evaluate(async () => { for (const x of await DB.all('items')) { delete x.cur; x.links.forEach(l => l.history.forEach(e => { delete e.cur; })); await DB.write(s => s.items.put(x)); } const s = await DB.get('meta', 'settings'); delete s.cur; await DB.write(o => o.meta.put(s)); });
      await h.p.reload(); await h.go('item-demo-i4'); await h.has('¥68'); await h.tap('[data-act=edit]'); assert.deepEqual([await cur('#f-price'), await cur('#f-price-cur')], ['68', 'CNY']); await h.btn('关闭'); await closed();   // saved before there were currencies
      await h.go('home'); await h.btn('收进来'); await h.btn('自己填'); assert.equal(await cur('#f-price-cur'), 'CNY');
      assert.deepEqual((await h.p.locator('#f-price-cur option').allTextContents()).slice(0, 5), ['¥ 人民币', 'US$ 美元', '€ 欧元', '£ 英镑', 'JP¥ 日元']);
      const a = await h.p.locator('#f-price').boundingBox(), c = await h.p.locator('#f-price-cur').boundingBox(); assert(Math.abs(a.y - c.y) < 2 && c.x > a.x + a.width && c.height >= 44);
      await h.p.fill('#f-name', '眼药水'); await h.p.fill('#f-price', '1200'); await h.p.selectOption('#f-price-cur', { label: 'JP¥ 日元' }); await h.p.locator('#f-price').scrollIntoViewIfNeeded(); await h.shot('v13-price');
      await h.draft(t => t.fields['price-cur'] === 'JPY'); await h.p.reload(); await h.btn('接着填'); assert.equal(await cur('#f-price-cur'), 'JPY'); await h.btn('收好'); await h.has('JP¥1200'); assert.deepEqual([(await h.item('眼药水')).price, (await h.item('眼药水')).cur], [1200, 'JPY']);
      await h.btn('又买了'); assert.equal(await cur('#r-price-cur'), 'JPY'); await h.p.fill('#r-price', '9.5'); await h.p.selectOption('#r-price-cur', 'USD'); await h.btn('放回盒子'); await h.has('US$9.50');
      await h.go('item-demo-i3'); await h.btn('加链接'); await h.p.fill('#p-text', '【京东】https://3.cn/2abc 「卷纸 10卷」¥5'); await h.btn('拆开看看'); assert.deepEqual([await cur('#l-total'), await cur('#l-total-cur')], ['5', 'USD']); await h.has('US$0.50/卷'); await h.btn('保存'); await closed();   // pasted: the picked currency
      await h.has('货币不一样，没法放在一起比'); await h.has('US$ 美元，按卷比'); assert.equal(await h.p.locator('.best').count(), 1); assert.match(await h.txt('.best'), /示例店乙/); await h.shot('v13-compare');
      const card = h.p.locator('.lk', { hasText: '示例店甲' }); await card.getByText('改价格').tap(); assert.equal(await cur('#l-total-cur'), 'CNY'); await h.p.fill('#l-total', '3'); await h.p.selectOption('#l-total-cur', 'EUR'); await h.btn('记下新价格'); await h.has('这次的货币和上次不同'); assert.match(await card.innerText(), /€3/); assert.doesNotMatch(await card.innerText(), /涨了|降了/);
      await card.getByRole('button', { name: '历史和编辑' }).tap(); assert.match(await h.txt('dialog .hist'), /€3[^]*¥32\.90/); await h.btn('编辑链接'); assert.equal(await cur('#l-total-cur'), 'EUR'); await h.btn('关闭'); await closed();
      await h.go('set'); const [d] = await Promise.all([h.p.waitForEvent('download'), h.btn('导出备份')]), file = await d.path(), j = JSON.parse(fs.readFileSync(file)); assert.deepEqual([j.version, j.settings.cur], [2, 'EUR']);
      await h.p.evaluate(() => DB.write(s => { s.items.clear(); s.boxes.clear(); s.photos.clear(); })); await h.p.reload(); await h.p.setInputFiles('#importFile', file); await h.btn('合并'); await h.has('导入好了'); const n = await h.item('卷纸'); assert.deepEqual([(await h.item('眼药水')).cur, n.cur, n.links[0].history.map(e => [e.total, e.cur]), n.links[3].history[0].cur], ['USD', 'CNY', [[29.9, 'CNY'], [32.9, 'CNY'], [3, 'EUR']], 'USD']);
    }),
    T('cut a photo square, cancel, the whole one again', async h => {
      const png = async (w, ht) => Buffer.from(await h.p.evaluate(([w, ht]) => { const c = document.createElement('canvas'); c.width = w; c.height = ht; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, ht); const y = (ht - w) / 2; g.fillStyle = '#f00'; g.fillRect(0, y, w / 2, w); g.fillStyle = '#00f'; g.fillRect(w / 2, y, w / 2, w); g.fillStyle = '#fff'; g.font = '40px sans-serif'; g.fillText('2/22', w / 2 - 40, 80); return c.toDataURL().split(',')[1]; }, [w, ht]), 'base64');
      const pick = async f => { await h.p.locator('input[aria-label=从相册选]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: f }); await h.p.waitForSelector('#f-prev img[src^=data]'); };
      const look = src => h.p.evaluate(async s => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const at = (x, y) => [...g.getImageData(x * i.width, y * i.height, 1, 1).data].slice(0, 3).map(v => v > 200 ? 1 : v < 60 ? 0 : 9).join(''); return [i.width, i.height, at(.02, .02), at(.02, .98), at(.98, .02), at(.98, .98)]; }, src);
      const prev = () => h.p.locator('#f-prev img').getAttribute('src'), one = () => h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1), hid = s => h.p.locator(s).isHidden();
      await h.btn('收进来'); await h.btn('自己填'); assert(await hid('#f-crop')); await h.p.fill('#f-name', '羽毛棒'); await pick(await png(1080, 2400)); const whole = await prev(); assert.deepEqual((await look(whole)).slice(0, 3), [720, 1600, '000']); assert(await hid('#f-whole'));
      // nothing is cut unless asked
      await h.btn('裁剪'); await h.p.waitForSelector('.frame'); const f = await h.p.locator('.frame').boundingBox(); assert(Math.abs(f.width - f.height) < 1 && f.width > 300); await h.shot('v13-crop'); for (const n of ['取消', '确定']) assert((await h.p.getByRole('button', { name: n }).boundingBox()).height >= 44); await h.btn('取消'); await one(); assert.equal(await prev(), whole); assert(await hid('#f-whole'));
      await h.btn('裁剪'); await h.p.waitForSelector('.frame'); assert.equal(await h.p.evaluate(() => appBack()), true); await one(); assert.equal(await prev(), whole);
      await h.btn('裁剪'); await h.btn('确定'); await h.p.waitForSelector('#f-whole:not([hidden])'); assert.deepEqual(await look(await prev()), [1080, 1080, '100', '100', '001', '001']);   // from the picked file, not from the reduced one; the bars and their text are gone
      await h.draft(t => t.whole); await h.p.reload(); await h.btn('接着填'); await h.btn('用原图'); assert.equal(await prev(), whole); assert(await hid('#f-whole'));   // also after the app was closed
      // moved: the frame stops at the edge of the photo
      await h.btn('裁剪'); await h.p.waitForSelector('.frame'); await h.p.mouse.move(195, 200); await h.p.mouse.down(); await h.p.mouse.move(195, 760, { steps: 4 }); await h.p.mouse.up(); await h.btn('确定'); await h.p.waitForSelector('#f-whole:not([hidden])'); let v = await look(await prev()); assert.deepEqual([v[0], v[1], v[2], v[3]], [720, 720, '000', '100']);
      await h.btn('收好'); await h.has('存好了'); let x = await h.item('羽毛棒'); const stored = () => h.p.evaluate(id => DB.get('photos', id).then(async q => { const i = await createImageBitmap(new Blob([q.buf])); return [i.width, i.height]; }), x.photo); assert.deepEqual(await stored(), [720, 720]);
      // a stored photo: cutting is only offered, and "the whole one" leaves it as it was
      await h.btn('编辑'); await h.p.waitForFunction(() => document.querySelector('#f-prev img')?.naturalWidth); await h.btn('裁剪'); await h.btn('确定'); await h.p.waitForSelector('#f-whole:not([hidden])'); await h.btn('用原图'); await h.p.waitForSelector('#f-whole', { state: 'hidden' }); await h.btn('保存'); await h.has('改好了'); assert.equal((await h.item('羽毛棒')).photo, x.photo); assert.equal(await h.p.evaluate(() => DB.all('photos').then(a => a.length)), 9);
    }),
    T('photos are shown whole, full screen, zoom, back key', async h => {
      const add = (n, w, ht) => h.p.evaluate(async ([n, w, ht]) => { const c = document.createElement('canvas'); c.width = w; c.height = ht; const g = c.getContext('2d'), im = new Image(); im.src = SAMPLES.can; await im.decode(); g.fillStyle = '#efe3cf'; g.fillRect(0, 0, w, ht); g.drawImage(im, 0, 0, w, w); g.fillStyle = '#222'; g.font = `${w / 18}px sans-serif`; ['上：长17.5cm，宽13.5cm', '底：长10.6cm，宽8.1cm', '高：5.2cm，容量350ml'].forEach((t, i) => g.fillText(t, w * .08, ht - w * (.3 - i * .09))); const buf = await (await new Promise(r => c.toBlob(r, 'image/jpeg', .8))).arrayBuffer(); await DB.write(s => { s.photos.put({ id: n, type: 'image/jpeg', buf }); s.items.put({ ...JSON.parse(JSON.stringify(window.makeDemo(Logic).items[7])), id: n, name: '饭碗', photo: n, demo: false }); }); }, [n, w, ht]);
      await add('tall', 810, 1080); await add('long', 720, 2880); await add('wide', 1080, 400); await h.p.reload(); await h.p.waitForSelector('.bx');
      for (const [n, r] of [['tall', .75], ['long', .25], ['wide', 2.7]]) {
        await h.go('item-' + n); await h.p.waitForFunction(() => document.querySelector('.pic img')?.naturalWidth); await h.p.waitForTimeout(60);
        const m = await h.p.evaluate(() => { const i = document.querySelector('.pic img'), f = document.querySelector('.pic'); return { fit: getComputedStyle(i).objectFit, w: i.clientWidth, h: i.clientHeight, f: f.clientHeight, vh: innerHeight }; });
        assert.equal(m.fit, 'contain'); assert(m.h <= m.vh * .63 && m.f >= m.h, n); if (n !== 'long') assert(Math.abs(m.w / m.h - r) < .02, n + m.w / m.h); else assert(m.h > m.vh * .6);
        if (n === 'tall') await h.shot('v13-item');
      }
      await h.go('item-tall'); await h.p.waitForFunction(() => document.querySelector('.pic img')?.naturalWidth === 810); await h.p.evaluate(() => scrollTo(0, 60)); await h.p.waitForTimeout(50);
      const seen = () => h.p.evaluate(() => { const r = document.querySelector('.see img').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }), zoom = () => h.p.locator('.see').getAttribute('data-zoom').then(Number), gone = () => h.p.waitForFunction(() => !document.querySelector('dialog'));
      await h.tap('.pic'); await h.p.waitForSelector('.full'); const a = await seen(); assert.deepEqual([a[0], a[2]], [0, 390]); assert(a[1] >= 0 && a[3] <= 780); assert.equal(await zoom(), 1); await h.shot('v13-full');
      const x = await h.p.getByRole('button', { name: '关闭' }).boundingBox(); assert(x.width >= 44 && x.height >= 44);
      const cdp = await h.c.newCDPSession(h.p), touch = (type, ...ps) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: ps.map(([x, y], id) => ({ x, y, id })) });
      // The app tells a double tap by the time between the events, so that time is stated: a busy machine must not turn it into two taps
      const doubleTap = async (pause = 0) => { const t = Date.now() / 1000, send = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: t + at, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y: 400, id: 0 }] }); await send('touchStart', 0); await send('touchEnd', .02); await h.p.waitForTimeout(pause); await send('touchStart', .12); await send('touchEnd', .14); };
      await touch('touchStart', [150, 400], [240, 400]); for (let i = 1; i <= 5; i++) await touch('touchMove', [150 - 18 * i, 400], [240 + 18 * i, 400]); await touch('touchEnd'); const z = await zoom(); assert(z > 2.5 && z < 3.5, 'pinch ' + z);
      const p = await seen(); await touch('touchStart', [200, 400]); await touch('touchMove', [170, 380]); await touch('touchMove', [140, 360]); await touch('touchEnd'); const q = await seen(); assert(Math.abs(p[0] - 60 - q[0]) < 3 && Math.abs(p[1] - 40 - q[1]) < 3, [p, q].join('|'));
      await h.p.waitForTimeout(400); await doubleTap(); assert.equal(await zoom(), 1); assert.deepEqual(await seen(), a); await h.p.waitForTimeout(400); await doubleTap(); assert(await zoom() >= 2.4);
      assert.equal(await h.p.evaluate(() => appBack()), true); await gone(); assert.deepEqual([await h.p.evaluate(() => scrollY), await h.p.evaluate(() => location.hash)], [60, '#item-tall']);
      await h.tap('.pic'); await h.btn('关闭'); await gone(); assert.equal(await h.p.evaluate(() => scrollY), 60);
      await h.btn('编辑'); await h.p.waitForFunction(() => document.querySelector('#f-prev img')?.naturalWidth); await h.p.fill('#f-name', '饭碗2'); await h.p.getByRole('button', { name: '放大看照片' }).last().tap(); await h.p.waitForSelector('.full'); assert.equal(await h.p.evaluate(() => appBack()), true); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1); assert.equal(await h.p.inputValue('#f-name'), '饭碗2');
      for (const look of ['pink', 'matcha']) { await h.p.evaluate(l => { document.documentElement.dataset.look = l; }, look); await h.shot('v13-form-' + look); }
    }),
    T('small fixes: day and answer at once, box from a cancelled form, count to 0, wrong and old files', async h => {
      const id = await h.p.evaluate(() => DB.all('items').then(a => a.find(x => x.qty > 1).id)), get = () => h.p.evaluate(i => DB.get('items', i), id);
      await h.go('item-' + id); await h.btn('用完了'); await h.p.waitForSelector('#u-date');
      const day = await h.p.evaluate(() => { const w = DB.write; DB.write = async (...a) => { await new Promise(r => setTimeout(r, 150)); return w(...a); }; window.fast = () => { DB.write = w; }; const d = document.querySelector('#u-date'); d.value = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10); d.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('[data-v=want]').click(); return d.value; });
      await h.has('放进“该买了”了'); let x = await get(); assert.deepEqual([x.log.at(-1).date, x.rebuy], [day, 'want']); await h.p.evaluate(() => fast());
      await h.go('home'); await h.btn('收进来'); await h.btn('自己填'); await h.p.selectOption('#f-box', '+'); await h.p.fill('#b-name', '新盒'); await h.btn('好了'); await h.p.waitForFunction(() => document.querySelectorAll('dialog').length === 1);
      await h.p.waitForFunction(() => document.querySelector('#f-box').selectedOptions[0].text === '新盒'); assert.equal(await h.p.locator('.bx').count(), 4);
      await h.p.evaluate(async i => { const x = await DB.get('items', i); x.manualDate = '2026-01-05'; x.startDate = '2026-01-01'; await DB.write(s => { s.items.put(x); s.meta.delete('draft'); }); }, id); await h.p.reload(); await h.p.waitForSelector('.bx');
      await h.go('item-' + id); await h.btn('编辑'); await h.p.fill('#f-qty', '0'); await h.btn('保存'); await h.p.waitForFunction(() => !document.querySelector('dialog')); x = await get(); assert.deepEqual([x.qty, x.startDate, x.manualDate], [0, '', '']);
      await h.go('set'); await h.p.setInputFiles('#importFile', { name: 'v.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2e6) }); await h.has('这不是猫收着的备份文件'); await h.btn('知道了');
      await h.p.evaluate(() => DB.write(s => s.meta.put({ id: 'draft', item: 'x', isNew: true, fields: { name: '旧草稿' } }))); await h.p.waitForFunction(() => !document.querySelector('dialog'));
      const big = JSON.stringify({ app: 'home-stash', version: 1, boxes: [{ id: 'b', name: '大盒' }], items: [], photos: [{ id: 'p', data: 'data:image/jpeg;base64,' + 'A'.repeat(12e5) }] });
      await h.p.setInputFiles('#importFile', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(big) }); await h.has('导入这个备份？'); await h.btn('用备份替换'); await h.p.waitForTimeout(300); if (await h.p.locator('dialog[open] button', { hasText: /^替换$/ }).count()) await h.btn('替换');
      await h.until(() => DB.all('boxes').then(a => a.length === 1 && a[0].name === '大盒')); assert(!await h.p.evaluate(() => DB.get('meta', 'draft')));
    }),
    // Items of the user's own, then a fresh start of the app on a chosen day
    ...[
      ['window: about to buy what is still there', async (h, own) => {
        await own([{ name: '洗衣液', qty: 2, manualDate: '2027-06-20', links: [{ id: 'l', platform: '', title: '', url: '', history: [{ date: '2027-04-02', total: 30, amount: 3, unit: '千克', cur: 'CNY' }] }] }], '2027-05-01T10:00:00');
        const paste = async t => { await h.btn('收进来'); await h.btn('粘贴购物分享'); await h.p.fill('#p-text', t); await h.btn('拆开看看'); };
        await paste('【淘宝】「蓝月亮洗衣液 3kg」 ¥36'); await h.has('等一下，家里还有'); assert.match(await h.txt('dialog .say'), /还有2份，大概能用到6月20日。\s+按上次（4月2日）的单价算，这次贵了¥6。/); await h.shot('v14-buy');
        await h.btn('那先不买了'); await h.has('这次就不记了'); const mine = () => h.p.evaluate(() => DB.get('items', 'own0')); assert.equal((await mine()).links.length, 1);
        await paste('「洗衣液 3kg」 ¥36'); await h.has('核对一下'); assert.equal(await h.p.locator('#l-item option:checked').innerText(), '洗衣液'); await h.btn('保存'); await h.has('存好了'); assert.equal((await mine()).links.length, 2);
        await h.p.clock.setFixedTime('2027-05-02T10:00:00'); await h.go('home'); await h.p.waitForSelector('.bx'); await h.p.evaluate(() => appShare('「洗衣液 3kg」 ¥30')); await h.has('等一下，家里还有'); await h.btn('还是记下来'); await h.has('核对一下');
      }],
      ['window: stocktake', async (h, own) => {
        await own([{ name: '抽纸', qty: 3, place: '吊柜' }, { name: '护照', qty: 1 }, { name: '电池', qty: 4, manualDate: '2027-04-01' }, { name: '新买的', created: +new Date('2027-04-28') }], '2027-05-01T10:00:00');
        await h.has('一分钟盘点'); await h.has('第1件，共3件'); assert.equal(await h.txt('.ck h3'), '电池'); await h.shot('v14-check'); await h.btn('没了'); await h.has('第2件，共3件'); await h.shot('v14-check2');
        const second = await h.txt('.ck h3'); await h.btn('点错了，回上一件'); await h.has('第1件，共3件'); let x = await h.item('电池'); assert.deepEqual([x.qty, x.manualDate, x.checked], [4, '2027-04-01', undefined]);
        await h.tap('[data-step="-1"]'); await h.btn('还有'); await h.has('第2件，共3件'); x = await h.item('电池'); assert.deepEqual([x.qty, x.checked, x.log.length], [3, '2027-05-01', 0]);
        await h.btn('快没了'); await h.has('第3件，共3件'); await h.tap('[data-a=gone]'); await h.has('盘点好了'); assert.equal((await h.item(second)).rebuy, 'want'); assert.equal((await h.item(second === '抽纸' ? '护照' : '抽纸')).qty, 0); await h.p.waitForFunction(() => !document.querySelector('dialog'));
        await h.p.clock.setFixedTime('2027-05-10T10:00:00'); await h.p.reload(); await h.p.waitForSelector('.bx'); await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0);
      }],
      ['window: going off soon', async (h, own) => {
        await own([{ name: '酸奶', boxId: 'demo-box1', expDate: '2027-05-04', photo: 'demo-p-milk' }, { name: '鸡蛋', boxId: 'demo-box1', expDate: '2027-05-07', photo: 'demo-p-can' }].map(x => ({ ...x, created: +new Date('2027-04-28') })), '2027-05-01T10:00:00');
        await h.has('先吃我！'); assert.equal(await h.txt('.soon .hand'), '还剩3天'); await h.p.waitForFunction(() => [...document.querySelectorAll('.soon img')].every(i => i.naturalWidth)); await h.shot('v14-soon'); await h.btn('知道了'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
        for (const d of ['01', '02']) { await h.p.clock.setFixedTime(`2027-05-${d}T20:00:00`); await h.p.reload(); await h.p.waitForSelector('.bx'); await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0, d); }
        await h.p.clock.setFixedTime('2027-05-03T08:00:00'); await h.p.reload(); await h.has('先吃我！'); assert.equal(await h.txt('.soon .hand'), '明天到期'); await h.p.locator('dialog .it').first().tap(); await h.p.waitForSelector('.act'); assert.equal(await h.txt('h1'), '酸奶'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
        const before = await h.item('酸奶'); await h.btn('手动减少一份'); await h.has('不算用完'); assert.equal((await h.item('酸奶')).checked, '2027-05-03'); await h.btn('撤销刚才的减少'); await h.has('撤销了'); assert.deepEqual(await h.item('酸奶'), before);
      }],
      ['window: looking back at the year', async (h, own) => {
        const log = (n, d) => Array.from({ length: n }, (_, i) => ({ id: 'u' + i, date: L.addDays('2027-01-20', i * d), start: L.addDays('2027-01-20', (i - 1) * d + 1), was: {}, now: {} }));
        await own([{ name: '抽纸', log: log(14, 20), links: [{ id: 'l', platform: '', title: '', url: '', history: [{ date: '2027-05-01', total: 50, amount: null, unit: '', cur: 'CNY' }, { date: '2027-11-11', total: 35, amount: null, unit: '', cur: 'CNY' }] }] }, { name: '牙膏', log: log(6, 52) }, { name: '洗衣液', log: log(3, 110) }], '2028-01-02T10:00:00');
        await h.has('2027年，猫的总结'); await h.has('用完了23份东西，一共3种'); await h.shot('v14-year'); await h.btn('新的一年'); await h.p.waitForFunction(() => !document.querySelector('dialog'));
        await h.p.clock.setFixedTime('2028-01-20T10:00:00'); await h.p.reload(); await h.p.waitForTimeout(1500); assert.equal(await h.p.getByText('猫的总结').count(), 0);
      }],
      ['window: never over a draft, a search or another page, and none for examples', async (h, own) => {
        await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0);
        await own([{ name: '酸奶', expDate: '2027-05-04' }], '2027-05-01T10:00:00', '#set'); await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0);
        await h.go('home'); await h.p.evaluate(() => DB.write(s => s.meta.put({ id: 'draft', item: 'x', isNew: true, fields: { name: '半截' } }))); await h.p.reload(); await h.has('“半截”还没存好'); await h.btn('不要了'); await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0);
        await h.p.reload(); await h.p.waitForFunction(() => { if (document.querySelector('#find')) return true; document.querySelector('.ttl [data-act=find]')?.click(); }); await h.find('酸');   // at once: 0.9 s later the window comes, on a slow machine before a tap await h.p.waitForTimeout(1300); assert.equal(await h.p.locator('dialog').count(), 0);
        await h.p.reload(); await h.has('我们快到期了');
      }]
    ].map(([name, fn]) => T(name, h => fn(h, async (xs, now, hash = '') => {
      await h.p.clock.setFixedTime(now);
      await h.p.evaluate(xs => { const o = window.makeDemo(Logic).items[7]; return DB.write(s => xs.forEach((x, i) => s.items.put({ ...JSON.parse(JSON.stringify(o)), id: 'own' + i, photo: '', place: '', spec: '', qty: 1, price: null, buyDate: '', startDate: '', expDate: '', manualDate: '', rebuy: '', log: [], links: [], demo: false, created: +new Date('2027-01-01'), ...x }))); }, xs);
      if (hash) await h.go(hash.slice(1)); await h.p.reload(); await h.p.waitForSelector(hash ? '#low' : '.bx');
    }))),
    // Every look offered in the settings: picked there, kept after a restart, and the main steps still work and fit the screen
    ...['cream', 'pink', 'matcha', 'night', 'journal', 'pixel', 'clean'].map(look => T('look: ' + look, async h => {
      const fits = async where => { assert(await h.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'wider than the screen: ' + where); await h.shot(`look-${look}-${where}`); };
      // something to tap must be what is found at its own middle
      const reach = s => h.p.locator(s).first().evaluate(e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width >= 40 && r.height >= 40 && e.contains(at); });
      // words and numbers can be told apart from what is behind them
      const readable = async where => { const bad = await h.p.evaluate(() => {
        const rgb = c => c.match(/[\d.]+/g).map(Number), lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const behind = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] !== 0 && (c.length < 4 || c[3] > .5)) return c; } return rgb(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().replace(/^#(..)(..)(..)$/, (m, ...x) => x.slice(0, 3).map(h => parseInt(h, 16)).join())); };
        return [...document.querySelectorAll('h1,h2,h3,p,b,dt,dd,button,label,.soft,.tag,input,select')].filter(e => e.offsetParent && !e.disabled && getComputedStyle(e).textShadow === 'none' /* outlined letters stand out by their outline */ && (e.matches('input:not([type=file]),select,textarea') || [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())))
          .map(e => { const a = lum(rgb(getComputedStyle(e).color)), b = lum(behind(e)); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), e.textContent.trim().slice(0, 12)]; }).filter(x => x[0] < 3);
      }); assert.equal(bad.length, 0, 'hard to read: ' + where + ' ' + JSON.stringify(bad)); };
      await h.go('set'); await h.tap(`[data-act=look][data-v=${look}]`); await h.p.waitForSelector(`html[data-look=${look}] [data-v=${look}][aria-pressed=true]`); await fits('set'); await readable('set');
      // every choice shows something: a colour, or a picture that really loads
      assert.deepEqual(await h.p.evaluate(() => Promise.all([...document.querySelectorAll('.looks button')].map(async b => {
        const s = getComputedStyle(b.querySelector('i')), url = s.backgroundImage.match(/^url\("(.*)"\)$/);
        if (url) { const im = new Image(); im.src = url[1]; return im.decode().then(() => '', () => b.dataset.v); }
        return s.backgroundImage === 'none' && s.backgroundColor === 'rgba(0, 0, 0, 0)' ? b.dataset.v : '';
      })).then(a => a.filter(Boolean))), []);
      await h.p.reload(); await h.p.waitForSelector(`html[data-look=${look}] #low`); await h.go('home'); await h.p.waitForSelector('.bx'); await fits('home'); await readable('home');
      assert(await reach('.bx'), 'box'); assert(await reach('nav .add'), 'add'); assert(await reach('.ttl [data-act=find]'), 'search');
      assert.equal(await h.p.locator('path[shape-rendering=crispEdges]').count() > 0, look === 'pixel');
      assert.equal(await h.p.evaluate(() => getComputedStyle(document.querySelector('.hero .cat svg')).display !== 'none' && document.querySelector('.hero .cat svg').getBBox().width > 100), true);
      await h.tap('.bx'); await h.p.waitForSelector('.it'); await fits('box'); await readable('box');
      await h.go('item-demo-i3'); await h.p.waitForSelector('.lk'); await fits('item'); await readable('item'); assert(await reach('[data-act=used]'), 'used up');
      await h.tap('[data-act=edit]'); await h.p.waitForSelector('#f-name'); await fits('form'); await readable('form'); await h.btn('关闭');
      await h.go('item-demo-i5'); await h.btn('用完了'); await h.p.waitForSelector('#u-date'); await fits('used'); await readable('used'); await h.btn('点错了，撤销'); await h.has('又叼回来了'); assert.equal((await h.item('牛奶')).qty, 2);
      await h.go('remind'); await h.p.waitForSelector('.it'); await fits('remind'); await readable('remind');
      await h.go('home'); await h.find('找不到的东西'); await h.has('没找到'); await fits('nothing-found'); await h.btn('关闭搜索');
      await h.btn('新盒子'); await h.p.fill('#b-name', '一个名字比较长的新盒子'); await h.btn('好了'); await h.p.waitForFunction(() => document.querySelectorAll('.bx').length === 4); await h.p.locator('.bx').last().scrollIntoViewIfNeeded(); await fits('empty-box');
    })),
    // A box's name and the line under it never lie on each other, whatever the length, look and screen width
    T('long box names', async h => {
      const names = ['厨房', '儿童房药箱', '阳台储物柜子', '一个名字比较长的新盒子', '这是一个写满了二十个字的特别长的盒子名称', 'Bathroom cabinet'];
      await h.p.evaluate(ns => DB.write(s => ns.forEach((name, i) => { s.boxes.put({ id: 'full' + i, name, order: 10 + i, look: i % 3, demo: false }); s.boxes.put({ id: 'none' + i, name, order: 20 + i, look: i % 3, demo: false }); s.items.put({ id: 'in' + i, boxId: 'full' + i, name: '盐', photo: '', place: '', spec: '', qty: 0, price: null, cur: 'CNY', buyDate: '', startDate: '', expDate: '', manualDate: '', rebuy: 'want', log: [], links: [], created: i, demo: false }); })), names);
      const bad = [];
      for (const width of [320, 390]) for (const look of ['cream', 'pink', 'matcha', 'night', 'journal', 'pixel', 'clean']) {
        await h.p.setViewportSize({ width, height: 780 }); await h.p.reload(); await h.p.waitForSelector('.bx');
        await h.p.evaluate(l => { document.documentElement.dataset.look = l; }, look); await h.p.evaluate(() => document.fonts.ready);
        bad.push(...await h.p.evaluate(at => [...document.querySelectorAll('.bx[data-go^="box-full"], .bx[data-go^="box-none"]')].flatMap(b => {
          const name = b.querySelector('.lb .hand'), under = b.querySelector('.lb .soft'), label = b.querySelector('.lb'), line = parseFloat(getComputedStyle(name).lineHeight);
          // where the layout puts them, not what is seen: some cards lie slightly askew
          const box = e => ({ left: e.offsetLeft, right: e.offsetLeft + e.offsetWidth, top: e.offsetTop, bottom: e.offsetTop + e.offsetHeight }), n = box(name), u = box(under);
          const side = n.right <= u.left || u.right <= n.left, why = [];
          if (!side && n.bottom > u.top + 1) why.push('name over the line under it');
          if (name.clientHeight < line - 2 || Math.abs(name.clientHeight / line - Math.round(name.clientHeight / line)) > .15) why.push('name cut through a line');
          if (label.offsetTop + u.bottom > b.offsetHeight + 1) why.push('sticks out below');
          return why.length ? [`${at} ${name.textContent}: ${why.join(', ')}`] : [];
        }), `${width} ${look}`));
        if (width === 390) { await h.p.locator('[data-go="box-none3"]').evaluate(e => e.scrollIntoView({ block: 'center' })); await h.shot('long-names-' + look); }
      }
      assert.equal(bad.length, 0, `${bad.length} boxes: ${[...new Set(bad.map(x => x.split(' ').slice(0, 2).join(' ')))].join('; ')} e.g. ${bad[0]}`);
    }),
    T('back key', async h => { await h.tap('.bx'); await h.tap('.it'); await h.p.waitForSelector('.act'); await h.btn('返回'); await h.p.waitForSelector('.list'); await h.btn('返回'); await h.p.waitForSelector('.bx'); await h.go('item-demo-i1'); await h.p.reload(); await h.p.waitForSelector('.act'); await h.p.goBack(); await h.p.waitForSelector('.bx'); })
  ]);
  await T('works without a network', async h => {
    await h.p.evaluate(() => navigator.serviceWorker.ready); await h.p.waitForFunction(() => navigator.serviceWorker.controller); down = true;
    await h.p.reload(); await h.p.waitForSelector('.bx'); await h.p.waitForFunction(() => document.fonts.check('20px hand') && [...document.querySelectorAll('.bx img')].every(i => i.naturalWidth)); await h.btn('收进来'); await h.btn('自己填'); await h.p.fill('#f-name', '断网存的'); await h.btn('收好'); await h.has('收好了'); await h.p.reload(); assert(await h.item('断网存的'));
  }, { serviceWorkers: 'allow' });
  await b.close(); srv.close(); srv.closeAllConnections(); process.exit(fails ? 1 : 0);
})();
