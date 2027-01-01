// Icons of the characters from js/art.js: web (icons/) and Android launcher layers. node tools/art/foods_icons.js [efgh or ijkl]  (needs Playwright)
const { chromium } = require('playwright'), path = require('path'), root = path.join(__dirname, '../..');
global.window = {}; require(path.join(root, 'js/art.js'));
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const draw = async (k, size, box, bg, file) => {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<body style="margin:0;background:${bg};--paper:#fffdf7;--ink:#1b1917"><svg viewBox="${box}" width="${size}" height="${size}" style="display:block">${window.ART['ico_' + k]}</svg>`);
    await p.screenshot({ path: path.join(root, file), omitBackground: bg === 'transparent' });
  };
  for (const k of process.argv[2] || 'efgh') {
    for (const s of [192, 512]) await draw(k, s, '-95 -95 702 702', '#f6eedc', `icons/${k}-${s}.png`);
    await draw(k, 432, '-190 -190 892 892', 'transparent', `android/app/src/main/res/mipmap-xxxhdpi/fg_${k}.png`);
  }
  await b.close();
})();
