/* 產量排名頁：各國與礦區 */
window.initRank = function ({ M, KEY, DEP, color, esc }) {
  const $ = (s) => document.querySelector(s), R = window.RANK;
  const view = { k: '', c: 0, res: false, m: 0 };
  const SRC = {
    usgs: '<a href="https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7">美國地質調查局 2026 年礦產統計</a>，2025 年為估計值',
    wna: '<a href="https://world-nuclear.org/information-library/nuclear-fuel-cycle/mining-of-uranium/world-uranium-mining-production">世界核能協會</a>，經<a href="https://en.wikipedia.org/wiki/List_of_uranium_projects">維基百科</a>整理',
    eia: '美國能源資訊署，經<a href="https://en.wikipedia.org/wiki/List_of_countries_by_coal_production">維基百科</a>整理，只列前 15 國',
  };
  const n = (x) => (x >= 100 ? Math.round(x) : x >= 10 ? +x.toFixed(1) : +x.toFixed(2)).toLocaleString();
  const fmt = (v, u) => { const w = u === 'ct' ? '克拉' : '公噸'; return v >= 1e8 ? `${n(v / 1e8)} 億${w}` : v >= 1e4 ? `${n(v / 1e4)} 萬${w}` : `${n(v)} ${w}`; };
  const pct = (v, t) => (v / t >= 0.01 ? Math.round((v / t) * 100) + '%' : '<1%');
  /* 同產量同名次 */
  const place = (rows, i) => { while (i > 0 && rows[i - 1][0] === rows[i][0]) i--; return i + 1; };
  function bars(items, u, total) {
    const max = items[0][0];
    return `<ol class="rank">${items.map(([v, html, sub], i) => `<li><span class="no">${place(items, i)}</span><div class="nm">${html}${sub ? `<small>${sub}</small>` : ''}</div><div class="val">${fmt(v, u)}${total ? `<small>${pct(v, total)}</small>` : ''}</div><i class="bar" style="width:${Math.max(0.4, (v / max) * 100).toFixed(1)}%"></i></li>`).join('')}</ol>`;
  }
  const seg = (name, opts, cur) => (opts.length < 2 ? '' : `<div class="seg" role="group">${opts.map((o, i) => `<button type="button" data-${name}="${i}" aria-pressed="${i === cur}">${o}</button>`).join('')}</div>`);
  function countries(k) {
    const L = R.c[k];
    if (!L) return '<h3>各國產量</h3><p class="note">彩色寶石多由小型礦場與個人開採，各國沒有可比較的官方產量統計，所以不排名。鑽石請看<a href="#/rank/dia">鑽石排名</a>。</p>';
    const e = L[view.c], res = view.res && e.res, rows = res ? e.res : e.rows;
    const link = (c) => (DEP.some((d) => d.country === c && d.ms.includes(k)) ? `<a href="#/map?m=${k}&q=${encodeURIComponent(c)}">${c}</a>` : c);
    return `<h3>各國${res ? '儲量' : '產量'}<small>${res ? '' : e.y + ' 年'}</small></h3>
      <div class="segs">${seg('c', L.map((x) => x.n), view.c)}${e.res ? seg('res', ['產量', '儲量'], res ? 1 : 0) : ''}</div>
      ${bars(rows.map(([c, v]) => [v, link(c)]), e.u, res ? 0 : e.total)}
      <p class="note">${!res && e.other ? `其他國家合計約 ${fmt(e.other, e.u)}。` : ''}${!res && e.total ? `全世界約 ${fmt(e.total, e.u)}，百分比是占全世界的比例。` : ''}${e.note && !(res && e.note.includes('含鋰')) ? e.note + '。' : ''}${!res && e.hidden ? `${e.hidden.join('、')}有生產，但數字屬企業機密而未公布，所以沒有列入。` : ''}${res ? '儲量是目前技術與價格下值得開採的量，會隨探勘與行情改變。' : ''}資料：${SRC[e.src]}。</p>`;
  }
  function mines(k) {
    const L = R.m[k], h = '<h3>礦區產量';
    if (!L) {
      const ds = KEY.filter((d) => d.ms[0] === k).slice(0, 6);
      return `${h}</h3><p>這種礦找不到可靠的公開礦區排名，所以不排名次。以下是地圖上的代表礦床，順序不代表大小。</p><ul class="plain">${ds.map((d) => `<li><a href="#/map?d=${encodeURIComponent(d.en)}">${esc(d.zh)}</a> <span>${esc(d.country)}</span></li>`).join('')}</ul>`;
    }
    const e = L[view.m];
    return `${h}<small>${e.y} 年</small></h3><div class="segs">${seg('m', L.map((x) => x.n), view.m)}</div>
      ${bars(e.rows.map(([zh, en, c, v, ref, x]) => [v, ref ? `<a href="#/map?d=${encodeURIComponent(ref)}">${esc(zh)}</a>` : esc(zh), `${esc(en)}・${c}${x ? `・${x}` : ''}`]), e.u)}
      <p class="note">${e.n.includes('（') ? `單位是${e.n.match(/（(.*)）/)[1]}，和左邊各國的含鋰量不能直接比較。` : ''}${e.drop || ''}${['au', 'ag', 'pt'].includes(k) ? '原始資料以盎司計，已換算成公噸。' : ''}礦區數字是研究機構的估計，和各公司財報可能不同。沒有連結的礦區，地圖上還沒有標點。資料：GlobalData，刊於 <a href="https://www.mining-technology.com/marketdata/ten-largest-${e.src}-mines/">Mining Technology</a>。</p>`;
  }
  function draw() {
    const k = view.k, m = M[k], el = $('#rank-body'); el.style.setProperty('--c', color(k));
    el.innerHTML = `<div class="m-head"><h2>${m.zh}<small>${m.en}</small></h2><a class="btn" href="#/minerals/${k}">${m.zh}的知識</a></div><div class="r-grid"><section>${countries(k)}</section><section>${mines(k)}</section></div>`;
  }
  $('#rank-tiles').innerHTML = Object.entries(M).map(([k, m]) => `<a class="tile" style="--c:${color(k)}" href="#/rank/${k}" data-k="${k}"><b>${m.sym}</b><span>${m.zh}</span></a>`).join('');
  $('#rank-body').addEventListener('click', (e) => {
    const b = e.target.closest('.seg button'); if (!b) return; const [name, i] = Object.entries(b.dataset)[0];
    if (name === 'res') view.res = i === '1'; else { view[name] = +i; if (name === 'c') view.res = false; }
    draw(); $(`#rank-body [data-${name}="${i}"]`)?.focus();
  });
  return {
    page(k, scroll) {
      Object.assign(view, { k, c: 0, res: false, m: 0 });
      document.querySelectorAll('#rank-tiles .tile').forEach((t) => (t.dataset.k === k ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
      draw(); if (scroll) $('#rank-body').scrollIntoView();
    },
  };
};
