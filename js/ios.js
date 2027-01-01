// The hidden looks: holding "设置" for two seconds makes the app look like one that came with the phone. iPhone: css/ios.css. Android (h.md): the same pages, dressed by css/material.css.
// Only the pages are different here; what they do is in app.js. Icons are drawn for this app (SF Symbols may not be used on the web).
window.IOS = (() => {   // the name is from when only the iPhone had one
  'use strict';
  const P = {
    box: '<path d="M4 8.2 12 4l8 4.2v7.9L12 20l-8-3.9z"/><path d="M4 8.2l8 4 8-4M12 12.2V20"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5h4"/>',
    gear: '<path d="M4 7h8M16.5 7H20M4 17h3.5M12 17h8"/><circle cx="14.2" cy="7" r="2.3"/><circle cx="9.800" cy="17" r="2.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    back: '<path d="m15 4.500-7.500 7.500 7.500 7.500"/>', hour: '<path d="M7 4h10M7 20h10M8 4c0 5 8 6 8 11v5M16 4c0 5-8 6-8 11v5"/>',
    cal: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.5h16M8.500 3.500v4M15.500 3.500v4"/>', bag: '<path d="M5.500 8.500h13l1 11.500h-15z"/><path d="M8.800 11V7.500a3.200 3.200 0 0 1 6.400 0V11"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></g>',
    brush: '<path d="M14 4.500 19.500 10l-7 5-3.500-3.500z"/><path d="M9 11.800c-3 .2-3.200 3-5 6.700 4 .4 7.600-.4 8.200-3.400"/>',
    face: '<path d="M5 11V4.500l4 2.600a9 9 0 0 1 6 0l4-2.600V12a7 7 0 0 1-14 0z"/><path d="M9.500 11.800v.6M14.500 11.800v.6"/>',
    up: '<path d="M12 15V4M7.500 8 12 3.800 16.500 8M5 13v6.500h14V13"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.200 4.500-4.200M5 13v6.500h14V13"/>',
    pencil: '<path d="m5 19 .8-4L16 4.800l3.200 3.200L9 18.200z"/>', trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>',
    undo: '<path d="M8.500 5 4.500 9l4 4"/><path d="M4.500 9H14a5 5 0 0 1 0 10h-3"/>', open: '<path d="M13.500 4.500h6v6M19.500 4.500 11 13M10 6H5v13h13v-5"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
    paste: '<rect x="6" y="5" width="12" height="15" rx="2.500"/><path d="M9.500 5V3.500h5V5M9.500 10.500h5M9.500 14.500h5"/>', camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="m5 17 4.500-5 3.500 3.500 2.500-2.500 3.500 4"/><circle cx="15" cy="9" r="1.200"/>'
  };
  const has = n => n in P, icon = n => `<svg class="i ni" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  const sq = (n, c) => `<span class="sq ${c}">${icon(n)}</span>`;
  // The bar at the top. big: its title shows once the large one has scrolled away
  const bar = (title, { big, back, right = '' } = {}) => `<header class="nbar${big ? ' late' : ''}">${back ? `<button class="round" data-act="back" aria-label="返回">${icon('back')}</button>` : '<span></span>'}${big ? `<span class="nt" aria-hidden="true">${title}</span>` : `<h1 class="nt">${title}</h1>`}${right || '<span></span>'}</header>`;
  const line = (t, v, o = {}) => `<${o.go ? `button data-go="${o.go}"` : o.act ? `button data-act="${o.act}"` : 'div'} class="line-r${o.c ? ' ' + o.c : ''}${o.go || o.act && !o.c ? ' next' : ''}">${o.ic || ''}<span class="k">${t}</span><span class="v">${v || ''}</span></${o.go || o.act ? 'button' : 'div'}>`;

  return h => {
    const { esc, photo, state, boxOf, inBox, alertsOf } = h;
    const pages = {
      home() {
        const al = state.items.map(alertsOf).flat(), n = (...t) => al.filter(a => t.includes(a.type)).length;
        const stat = (ic, c, v, t) => `<button class="stat" data-go="remind" aria-label="${v}件${t}">${sq(ic, c)}<b class="num">${v}</b><span>${t}</span></button>`;
        const gone = n('expired'), tiles = state.boxes.map(b => {
          const xs = inBox(b.id), show = h.front(xs), warn = xs.filter(x => alertsOf(x).length).length;
          return `<button class="tile" data-go="box-${b.id}" aria-label="${esc(b.name)}，${xs.length}件${warn ? `，${warn}件要留意` : ''}"><span class="ps" data-n="${show.length}">${show.map(x => photo(x)).join('') || icon('box')}</span><b>${esc(b.name)}</b><span class="sub num">${xs.length ? `${xs.length}件` : '空的'}${warn ? `<i>${warn}件留意</i>` : ''}</span></button>`;
        }).join('');
        return `${bar('猫收着', { big: true })}<div class="pg"><h1>猫收着</h1>
          ${h.finding() ? `<div class="find">${icon('search')}<input id="find" type="search" enterkeyhint="search" autocomplete="off" maxlength="60" aria-label="找东西" placeholder="找东西" value="${esc(h.query())}"><button class="bare" data-act="find" aria-label="关闭搜索">${h.md ? icon('close') : '取消'}</button></div>` : state.items.length ? `<div class="ttl"><button class="field" data-act="find" aria-label="找东西">${icon('search')}找东西</button></div>` : ''}<div id="found" hidden></div><div id="rest">
          ${h.homeTip()}${h.backupTip()}${h.demoTip()}
          ${state.items.length ? `<div class="stats${gone ? ' four' : ''}">${stat('hour', 'orange', n('low'), '快用完')}${stat('cal', 'red', n('expiring'), '快过期')}${gone ? stat('clock', 'gray', gone, '已过期') : ''}${stat('bag', 'blue', n('buy', 'out'), '该买了')}</div>` : ''}
          ${tiles ? '<h2>我的盒子</h2>' : '<div class="empty"><h2>家里还没有盒子</h2><p class="soft">先做一个，比如“浴室”或“厨房”。也可以直接点右下角的加号。</p></div>'}<div class="tiles">${tiles}<button class="tile add-t" data-act="newBox">${icon('plus')}<span>新盒子</span></button></div></div></div>`;
      },
      box(b) {
        const xs = h.sorted(b);
        return `${bar(esc(b.name), { big: true, back: true, right: `<button class="round" data-act="editBox" data-id="${b.id}" aria-label="改名或删除盒子">${icon('more')}</button>` })}<div class="pg"><h1>${esc(b.name)}</h1>
          ${xs.length ? `<div class="list">${xs.map(x => h.row(x)).join('')}</div>` : `<div class="empty"><h2>盒子空着</h2><p class="soft">放点东西进来吧。</p><button class="solid" data-act="add" data-box="${b.id}">${icon('plus')}放第一件东西</button></div>`}</div>`;
      },
      item(x) {
        const id = `data-id="${x.id}"`, when = alertsOf(x).find(a => a.type === 'expired' || a.type === 'expiring');
        const rows = [['规格', esc(x.spec)], ['价格', x.price == null ? '' : h.money(x.price, x.cur)], ['购买日', h.showDate(x.buyDate)], ['开始使用', h.showDate(x.startDate)]].filter(p => p[1]).map(p => line(p[0], p[1])).join('');
        const note = x.place && (x.place.length > 14 || x.place.includes('\n')) ? ' tall' : '', back = h.canPutBack(x), extra = h.tags(x, a => a.type !== 'expired' && a.type !== 'expiring');
        return `${bar(esc(x.name), { back: true, right: `<button class="round" data-act="more" ${id} aria-label="编辑或删除">${icon('more')}</button>` })}<div class="pg">
          ${x.photo ? `<button class="ph pic" data-act="view" ${id} aria-label="放大看照片"><span class="fit" style="--r:${h.ratio(x)}"><img data-photo="${esc(x.photo)}" data-name="${esc(x.name.slice(0, 6))}" alt=""></span></button>` : ''}${extra ? `<div class="tags">${extra}</div>` : ''}
          <div class="grp num"><div class="line-r left"><span class="k">剩余数量</span><span class="v"><b>${x.qty}</b></span><span class="stepper"><button data-act="reduce" ${id} aria-label="手动减少一份" ${x.qty > 0 ? '' : 'disabled'}>${icon('minus')}</button><button data-act="putBack" ${id} aria-label="撤销刚才的减少" ${back ? '' : 'disabled'}>${icon('plus')}</button></span></div>
          ${x.expDate ? line('到期日', `${when ? `<em class="when ${when.type}">${h.inDays(h.daysTo(x.expDate))}</em>` : ''}${h.showDate(x.expDate)}`) : ''}</div>
          ${x.rebuy === 'want' ? `<div class="grp"><div class="line-r"><span class="k">已经放进“该买了”</span><button class="text" data-act="noBuy" ${id}>不买了</button></div></div>` : ''}
          <div class="grp num">${rows}${boxOf(x.boxId) ? line('收纳盒', esc(boxOf(x.boxId).name), { go: 'box-' + x.boxId }) : ''}${x.place ? line('备注', esc(x.place), { c: 'memo' + note }) : ''}</div>
          ${h.more(x)}</div>${h.buttons(x)}`;
      },
      set() {
        const s = state.set;
        return `${bar('设置', { big: true })}<div class="pg"><h1>设置</h1><div class="grp">${line('外观', '', { act: 'looks', ic: sq('brush', 'indigo') })}${line('管家', h.butler(), { act: 'cats', ic: sq('face', 'orange') })}</div>
          <h3>提醒</h3><div class="grp"><label class="line-r">${sq('hour', 'orange')}<span class="k">快用完</span><select id="low">${h.days('low')}</select></label><label class="line-r">${sq('cal', 'red')}<span class="k">快过期</span><select id="exp">${h.days('exp')}</select></label></div>
          <h3>备份</h3><div class="grp">${line('导出备份', '', { act: 'export', ic: sq('up', 'blue') })}<span class="line-r next file">${sq('down', 'green')}<span class="k">导入备份</span><span class="v"></span><input type="file" id="importFile" aria-label="选择备份文件"></span></div><p class="foot-t">${h.keep()}<br>${s.backup ? `上次导出：${h.showDate(s.backup)}` : '还没有导出过。'}</p>
          ${h.hasDemo() ? `<div class="grp">${line('清空示例', '', { act: 'clearDemo', c: 'danger' })}</div>` : ''}<p class="foot-t mid">没有账号，没有广告，没有统计。<br>其他外观用的字体：小赖字体、缝合像素字体（均为 SIL OFL 1.1）</p></div>`;
      }
    };
    const dock = (p, n, box) => { const tab = (to, ic, t, c = '') => `<button class="tab" data-go="${to}" ${p === to || to === 'home' && p === 'box' ? 'aria-current="page"' : ''}>${icon(ic)}${t}${c}</button>`;
      return `<div class="tabs">${tab('home', 'box', '盒子')}${tab('remind', 'bell', '提醒', n ? `<em aria-label="${n}件">${n}</em>` : '')}${tab('set', 'gear', '设置')}</div><button class="round add" data-act="add" aria-label="收进来" ${box ? `data-box="${box}"` : ''}>${icon('plus')}${h.md ? '<span>收进来</span>' : ''}</button>`; };
    return { pages, dock, bar, icon, has };
  };
})();
