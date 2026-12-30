// Launcher icon layers (108dp, art inside the 66dp safe zone) and the notification icon. node tools/art/android_icons.js cats.json
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), c = JSON.parse(fs.readFileSync(process.argv[2])), res = path.join(__dirname, '../../android/app/src/main/res/');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 432, height: 432 } });
  for (const k of 'abcd') { await p.setContent(`<body style="margin:0;background:transparent;--paper:#fffdf7;--ink:#1b1917"><svg viewBox="-190 -190 892 892" width="432" height="432" style="display:block">${c[k][1]}</svg>`); await p.screenshot({ path: `${res}mipmap-xxxhdpi/fg_${k}.png`, omitBackground: true }); }
  await p.setViewportSize({ width: 72, height: 72 });
  await p.setContent(`<body style="margin:0;background:#fff;--paper:#fff;--ink:#000"><svg viewBox="0 0 512 512" width="72" height="72" style="display:block">${c.b[1]}</svg>`);
  const png = (await p.screenshot()).toString('base64');
  const out = await p.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const v = document.createElement('canvas'); v.width = v.height = 72; const g = v.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, 72, 72); for (let k = 0; k < d.data.length; k += 4) { d.data[k + 3] = 255 - d.data[k]; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255; } g.putImageData(d, 0, 0); return v.toDataURL().split(',')[1]; }, png);
  fs.writeFileSync(`${res}drawable-xxhdpi/ic_note.png`, Buffer.from(out, 'base64')); await b.close();
})();
