(() => {
  'use strict';
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const M = window.MINERALS, T = window.TYPES, F = window.FAMILIES;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const color = (m) => F[M[m].fam].color;

  const DEP = window.DEPOSITS_RAW.trim().split('\n').map((l, i) => {
    const [zh, en, country, lat, lng, ms, type, note] = l.split('|');
    return { id: 'd' + i, zh, en, country, lat: +lat, lng: +lng, ms: ms.split(','), type, note, key: true };
  });
  (window.WIKIDATA_RAW || '').trim().split('\n').filter(Boolean).forEach((l) => {
    const [zh, en, country, lat, lng, ms, q] = l.split('|');
    DEP.push({ id: q, zh, en: en || zh, country, lat: +lat, lng: +lng, ms: ms.split(','), type: '', note: '', key: false });
  });
  DEP.forEach((d) => { d.text = [d.zh, d.en, d.country, d.ms.map((m) => M[m].zh + ' ' + M[m].en).join(' '), T[d.type]?.zh].join(' ').toLowerCase(); });
  /* 照片：[檔名, 說明, 作者, 授權, 授權網址, 來源頁] */
  const photo = (p, alt) => p ? `<figure><img src="${esc(p[0])}" alt="${esc(alt)}" onerror="this.parentNode.remove()"><figcaption>${p[1] ? esc(p[1]) + '。' : ''}${p[2] ? '作者：' + esc(p[2]) : '作者見來源頁'}・${p[4] ? `<a href="${esc(p[4])}" target="_blank" rel="noopener">${esc(p[3])}</a>` : esc(p[3] === 'Public domain' ? '公有領域' : p[3])}・<a href="${esc(p[5])}" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>` : '';
  const byId = new Map(DEP.map((d) => [d.id, d]));
  const KEY = DEP.filter((d) => d.key);

  const state = { m: new Set(), t: '', q: '', sel: null, base: 'map', wiki: true, h: '' };
  const typeOrder = Object.entries(T).sort((a, b) => a[1].x - b[1].x).map(([k]) => k);

  /* ---------- 地圖 ---------- */
  const map = L.map('map', { center: [18, 15], zoom: innerWidth <= 820 ? 1 : 2, minZoom: 1, maxZoom: 20, maxBounds: [[-85.05, -1e5], [85.05, 1e5]], maxBoundsViscosity: 1, preferCanvas: true, zoomControl: false });
  L.control.zoom({ position: 'topleft', zoomInTitle: '放大', zoomOutTitle: '縮小' }).addTo(map);
  /* 回到全世界：縮放到整個世界都看得到，並轉回離目前最近的那一份世界 */
  const goWorld = () => {
    const x = map.getSize().x || innerWidth, z = x < 1000 ? Math.max(0, Math.log2(x / 256)) : x < 2000 ? 2 : 3, snap = map.options.zoomSnap;
    map.options.minZoom = Math.min(1, z); map.options.zoomSnap = 0; // 窄螢幕用非整數縮放，讓世界剛好等於畫面寬
    map.setView([18, (x < 1000 ? 0 : 15) + 360 * Math.round(map.getCenter().lng / 360)], z, { animate: false }); map.options.zoomSnap = snap;
  };
  const Home = L.Control.extend({
    onAdd() {
      const box = L.DomUtil.create('div', 'leaflet-bar home'), b = L.DomUtil.create('button', '', box); b.type = 'button'; b.title = '回到全世界'; b.setAttribute('aria-label', '回到全世界');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9z"/></svg>';
      L.DomEvent.disableClickPropagation(box); L.DomEvent.on(b, 'click', () => { if (state.sel || !$('#detail').hidden) select(null); goWorld(); }); return box;
    },
  });
  new Home({ position: 'topleft' }).addTo(map);
  L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  /* 衛星影像各地最深的層級不同。缺圖時改用上一層的影像放大，不顯示灰色空白圖 */
  const missing = new Set();
  const Sat = L.TileLayer.extend({
    createTile(co, done) {
      const box = L.DomUtil.create('div'), img = L.DomUtil.create('img', '', box); box.style.overflow = 'hidden'; img.alt = '';
      let up = 0;
      const next = () => {
        for (let u = up; u <= 8; u++) if (missing.has(`${co.z - u}/${co.x >> u}/${co.y >> u}`)) up = u + 1;
        const n = 2 ** up;
        img.style.cssText = `position:absolute;max-width:none;width:${256 * n}px;height:${256 * n}px;left:${-256 * (co.x % n)}px;top:${-256 * (co.y % n)}px`;
        img.src = `${esri}World_Imagery/MapServer/tile/${co.z - up}/${co.y >> up}/${co.x >> up}?blankTile=false`;
      };
      img.onload = () => done(null, box);
      img.onerror = () => { if (co.z - up > 12 && up < 8) { missing.add(`${co.z - up}/${co.x >> up}/${co.y >> up}`); next(); } else done(new Error('tile'), box); };
      next(); return box;
    },
    _abortLoading() { L.GridLayer.prototype._abortLoading?.call(this); },
    _removeTile(key) { const t = this._tiles[key], i = t && t.el.firstChild; if (i) { i.onload = i.onerror = null; if (!i.complete) i.removeAttribute('src'); } return L.GridLayer.prototype._removeTile.call(this, key); },
  });
  const bases = {
    map: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, maxZoom: 20, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }),
    sat: L.layerGroup([
      new Sat('', { maxZoom: 20, attribution: '影像 &copy; Esri, Maxar, Earthstar Geographics' }),
      L.tileLayer(esri + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxNativeZoom: 19, maxZoom: 20 }),
    ]),
  };
  function setBase(b) {
    Object.values(bases).forEach((l) => map.removeLayer(l));
    bases[b].addTo(map); state.base = b;
    $$('.basemap button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.base === b));
  }

  /* 地圖可以一直往左右拉：每個點在畫面內的每一份世界上都畫一次 */
  const worldPx = () => 256 * 2 ** map.getZoom();
  const nearLng = (lng, ref = map.getCenter().lng) => lng + 360 * Math.round((ref - lng) / 360);
  const Dot = L.CircleMarker.extend({
    _updateBounds() { L.CircleMarker.prototype._updateBounds.call(this); this._pxBounds.min.x = -Infinity; this._pxBounds.max.x = Infinity; },
    _containsPoint(p) { const W = worldPx(), dx = p.x - this._point.x; return Math.hypot(dx - W * Math.round(dx / W), p.y - this._point.y) <= this._radius + this._clickTolerance(); },
    _updatePath() {
      const r = this._renderer; if (!r._drawing) return;
      const o = this._point, b = r._bounds, W = worldPx(), m = this._radius + 6;
      for (let k = Math.ceil((b.min.x - m - o.x) / W); o.x + k * W <= b.max.x + m; k++) { this._point = L.point(o.x + k * W, o.y); this._drawOne(r); }
      this._point = o;
    },
    _drawOne(r) {
      r._updateCircle(this);
      if (!r._drawing || this._empty() || !this.options.sym || this._radius < 9) return;
      const c = r._ctx, p = this._point; c.save(); c.globalAlpha = 1; c.fillStyle = '#fff';
      c.font = `700 ${Math.round(this._radius * 0.98)}px system-ui,"PingFang TC","Noto Sans TC",sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(this.options.sym, p.x, p.y + 0.5); c.restore();
    },
  });
  const Endless = L.Canvas.extend({
    _extendRedrawBounds(l) { L.Canvas.prototype._extendRedrawBounds.call(this, l); const r = this._redrawBounds; if (r) { r.min.x = this._bounds.min.x; r.max.x = this._bounds.max.x; } },
  });
  const renderer = new Endless({ padding: 0.3, tolerance: 5 });
  /* 拖曳途中超出已畫好的範圍就立刻補畫，不等放開手指 */
  map.on('move', () => {
    if (!renderer._bounds || map._animatingZoom || renderer._zoom !== map.getZoom()) return;
    const a = map.containerPointToLayerPoint([0, 0]), z = map.getSize(), b = renderer._bounds;
    if (a.x < b.min.x || a.y < b.min.y || a.x + z.x > b.max.x || a.y + z.y > b.max.y) renderer._update();
  });
  const tip = L.tooltip({ direction: 'top', offset: [0, -6] });
  const layer = L.layerGroup().addTo(map);
  const radius = (d) => { const z = Math.floor(map.getZoom()); return (d.key ? [3.5, 3.5, 5, 6.5, 9, 11][Math.min(z, 5)] : [1.3, 1.3, 2, 2.8, 4, 6][Math.min(z, 5)]) + (state.sel === d.id ? 4 : 0); };
  /* 篩選中的礦種優先當作顯示符號 */
  const shown = (d) => d.ms.find((m) => state.m.has(m)) || d.ms[0];
  const dots = new Map();
  const styleOf = (d) => { const m = shown(d), s = state.sel === d.id; return { radius: radius(d), fillColor: color(m), sym: d.key ? M[m].sym : '', color: s ? '#ffd23f' : '#fff', weight: s ? 4 : d.key ? 1.5 : 0.8, fillOpacity: d.key ? 0.95 : 0.8 }; };
  function dotFor(d) {
    if (!dots.has(d.id)) {
      const k = new Dot([d.lat, d.lng], { renderer });
      k.on('mouseover', (e) => tip.setLatLng([d.lat, nearLng(d.lng, map.mouseEventToLatLng(e.originalEvent).lng)]).setContent(`<b>${esc(d.zh || d.en)}</b> ${d.ms.map((m) => M[m].zh).join('、')}`).addTo(map));
      k.on('mouseout remove', () => tip.remove());
      k.on('click', (e) => { L.DomEvent.stop(e); select(d.id, false); }); dots.set(d.id, k);
    }
    return dots.get(d.id);
  }
  const restyle = (d) => { const k = dotFor(d), s = styleOf(d); k.options.sym = s.sym; k.setStyle(s); k.setRadius(s.radius); };
  map.on('zoomend', () => layer.eachLayer((k) => { if (k._dep) restyle(k._dep); }));

  const NATIONS = new Set(DEP.map((d) => d.country)); // 關鍵字剛好是國名時只比對國家，避免「幾內亞」也找到巴布亞紐幾內亞
  const match = (d, skipM) => (skipM || !state.m.size || d.ms.some((m) => state.m.has(m))) && (!state.t || d.type === state.t)
    && (!state.q || (NATIONS.has(state.q) ? d.country === state.q : state.q.split(/\s+/).every((w) => d.text.includes(w)))) && (d.key || state.wiki);
  let visible = [];
  const LIMIT = 150;
  function refresh(fit) {
    visible = DEP.filter((d) => match(d));
    layer.clearLayers();
    [...visible].sort((a, b) => a.key - b.key).forEach((d) => { const k = dotFor(d); k._dep = d; k.addTo(layer); restyle(d); });
    const n = {}; DEP.forEach((d) => { if (match(d, true)) d.ms.forEach((m) => { n[m] = (n[m] || 0) + 1; }); });
    $('#chips').classList.toggle('any', !!state.m.size);
    $$('#chips .chip').forEach((c) => { c.setAttribute('aria-pressed', state.m.has(c.dataset.m)); c.title = `${M[c.dataset.m].en}，${n[c.dataset.m] || 0} 處`; });
    $('#typeSel').value = state.t; if ($('#q').value.trim().toLowerCase() !== state.q) $('#q').value = state.q;
    $('#count').textContent = `${visible.length.toLocaleString()} 處`;
    const rows = [...visible].sort((a, b) => b.key - a.key).slice(0, LIMIT);
    $('#list').innerHTML = rows.map((d) => { const m = shown(d); return `<li><button type="button" data-id="${d.id}"><span class="sym" style="--c:${color(m)}">${M[m].sym}</span><span>${esc(d.zh || d.en)}<small>${esc(d.country)}・${esc(T[d.type]?.zh || d.ms.map((m) => M[m].zh).join('、'))}</small></span></button></li>`; }).join('')
      + (visible.length > LIMIT ? `<li class="more">只列出前 ${LIMIT} 處，其餘請看地圖或縮小篩選範圍。</li>` : '')
      + (visible.length ? '' : '<li class="more">沒有符合的礦床。換個關鍵字，或按「顯示全部」。</li>');
    hint();
    if (fit && visible.length) map.fitBounds(L.latLngBounds(visible.map((d) => [d.lat, d.lng])), { padding: [40, 40], maxZoom: 6 });
  }
  function hint() {
    const h = $('#hint'); let html = '';
    if (state.h) html = predict.hintHtml();
    else if (state.m.size === 1) { const k = [...state.m][0]; html = `<strong>${M[k].zh}特別常出現在</strong>${M[k].where} <a href="#/minerals/${k}">為什麼？怎麼找？</a>`; }
    else if (state.t) html = `<strong>${T[state.t].zh}</strong>${T[state.t].how} <a href="#/origin/${state.t}">看剖面圖</a>`;
    h.innerHTML = html; h.hidden = !html || !!state.sel;
  }
  function select(id, fly) {
    const old = byId.get(state.sel); state.sel = id; if (old && layer.hasLayer(dotFor(old))) restyle(old);
    const el = $('#detail'), d = byId.get(id);
    predict.clearPin(); el.hidden = !d; hint(); if (!d) return;
    restyle(d); dotFor(d).bringToFront();
    const t = T[d.type], m0 = shown(d);
    el.innerHTML = `<button class="close" type="button" aria-label="關閉">×</button>
      <header><span class="sym" style="--c:${color(m0)}">${M[m0].sym}</span><div><h2>${esc(d.zh || d.en)}</h2><p>${d.zh && d.zh !== d.en ? esc(d.en) + '<br>' : ''}${esc(d.country)}</p></div></header>
      ${photo(d.key && window.PHOTOS.d[d.en], (d.zh || d.en) + '的照片')}
      ${d.note ? `<p class="say">${esc(d.note)}</p>` : ''}
      <div class="tags">${d.ms.map((m) => `<a class="tag" style="--c:${color(m)}" href="#/minerals/${m}">${M[m].zh}</a>`).join('')}</div>
      ${t ? `<div class="box"><h3>${t.zh}</h3><p>${t.how}</p><p><b>怎麼判斷：</b>${t.clue}</p><a href="#/origin/${d.type}">看它在地殼的哪裡</a></div>` : `<div class="box"><h3>${M[m0].zh}為什麼會在這種地方？</h3><p>${M[m0].why}</p><a href="#/minerals/${m0}">看${M[m0].zh}的完整介紹</a></div>`}
      <p class="coords">約 ${Math.abs(d.lat).toFixed(2)}°${d.lat < 0 ? 'S' : 'N'}，${Math.abs(d.lng).toFixed(2)}°${d.lng < 0 ? 'W' : 'E'}${d.key ? '' : `・資料：<a href="https://www.wikidata.org/wiki/${d.id}" target="_blank" rel="noopener">Wikidata</a>`}</p>
      <p><button class="btn" type="button" id="toSat">用衛星圖看現場</button></p>`;
    el.scrollTop = 0;
    if (fly) { map.setView([d.lat, nearLng(d.lng)], Math.max(map.getZoom(), 5), { animate: false }); if (innerWidth <= 820) map.panBy([0, Math.round(map.getSize().y * 0.31)], { animate: false }); }
  }

  function showDetail(html) {
    select(null); if (!html) return;
    const el = $('#detail'); el.innerHTML = '<button class="close" type="button" aria-label="關閉">×</button>' + html; el.hidden = false; el.scrollTop = 0; $('#hint').hidden = true;
  }

  /* ---------- 篩選面板 ---------- */
  $('#chips').innerHTML = Object.entries(F).map(([f, v]) => `<div class="fam" style="--c:${v.color}"><h3>${v.zh}</h3><div class="chipset">${Object.entries(M).filter(([, m]) => m.fam === f).map(([k, m]) => `<button type="button" class="chip" data-m="${k}" aria-pressed="false"><b>${m.sym}</b>${m.zh}</button>`).join('')}</div></div>`).join('');
  $('#typeSel').innerHTML = '<option value="">全部類型</option>' + typeOrder.map((k) => `<option value="${k}">${T[k].zh}</option>`).join('');
  const nWiki = DEP.length - KEY.length;
  $('#srcField').innerHTML = `<label class="check"><input type="checkbox" id="wiki" checked><span>顯示其他礦山（小點，${nWiki.toLocaleString()} 處，來自 Wikidata，沒有標註礦床類型）</span></label>`;
  $('#wiki').addEventListener('change', (e) => { state.wiki = e.target.checked; select(null); refresh(); });
  const syncHash = () => {
    const p = new URLSearchParams(); if (state.m.size) p.set('m', [...state.m].join(',')); if (state.t) p.set('t', state.t); if (state.base === 'sat') p.set('b', 'sat'); if (state.h) p.set('h', state.h);
    const s = decodeURIComponent(p.toString()); history.replaceState(null, '', '#/map' + (s ? '?' + s : ''));
  };
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; const k = b.dataset.m; state.m.has(k) ? state.m.delete(k) : state.m.add(k); select(null); refresh(); syncHash(); });
  $('#typeSel').addEventListener('change', (e) => { state.t = e.target.value; select(null); refresh(); syncHash(); });
  $('#q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); refresh(); });
  $('#resetFilters').addEventListener('click', () => { state.m.clear(); state.t = ''; state.q = ''; $('#q').value = ''; predict.set(''); select(null); refresh(); syncHash(); });
  const openF = (o) => { $('#filters').classList.toggle('open', o); (o ? $('#closeFilters') : $('#openFilters')).focus(); };
  $('#openFilters').addEventListener('click', () => openF(true));
  $('#closeFilters').addEventListener('click', () => openF(false));
  $('#list').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; $('#filters').classList.remove('open'); select(b.dataset.id, true); });
  $('.basemap').addEventListener('click', (e) => { const b = e.target.closest('[data-base]'); if (b) { setBase(b.dataset.base); syncHash(); } });
  $('#detail').addEventListener('click', (e) => {
    if (e.target.closest('.close')) select(null);
    if (e.target.id === 'toSat') { const d = byId.get(state.sel); setBase('sat'); map.setView([d.lat, nearLng(d.lng)], 13); syncHash(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#filters').classList.contains('open')) openF(false); else if (!$('#detail').hidden) select(null); } });

  const predict = window.initPredict({ map, state, DEP, T, esc, showDetail, refresh, sync: syncHash });

  const rank = window.initRank({ M, KEY, DEP, color, esc });

  /* ---------- 礦產知識 ---------- */
  $('#tiles').innerHTML = Object.entries(M).map(([k, m]) => `<a class="tile" style="--c:${color(k)}" href="#/minerals/${k}" data-k="${k}"><b>${m.sym}</b><span>${m.zh}</span></a>`).join('');
  function mineral(k, scroll) {
    const m = M[k], ds = DEP.filter((d) => d.ms.includes(k)), prim = [...KEY.filter((d) => d.ms[0] === k), ...KEY.filter((d) => d.ms.includes(k) && d.ms[0] !== k)]
      .map((d, i) => [d, (d.ms[0] === k ? 0 : 1000) + (m.types.indexOf(d.type) + 1 || 99) * 10 + i / 1000]).sort((a, b) => a[1] - b[1]).map((x) => x[0]).slice(0, 6);
    $$('.tile').forEach((t) => (t.dataset.k === k ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    const el = $('#mineral'); el.style.setProperty('--c', color(k));
    el.innerHTML = `<div class="m-head"><h2>${m.zh}<small>${m.en}</small></h2><div class="acts"><a class="btn btn-line" href="#/rank/${k}">產量排名</a><a class="btn" href="#/map?m=${k}">在地圖上看 ${ds.length} 處</a></div></div>
      <div class="m-grid"><div class="qa"><h3>特別會在哪裡發現？</h3><p>${m.where}</p><h3>為什麼在那裡？</h3><p>${m.why}</p><h3>地質學家看什麼線索？</h3><p>${m.clue}</p><h3>用在哪裡？</h3><p>${m.use}</p></div>
      <div>${photo(window.PHOTOS.m[k], m.zh + '的礦石照片')}<svg class="mini" viewBox="0 0 720 290" role="img" aria-label="${m.zh}礦床的世界分布"><path d="${window.WORLD_PATH}"/>${ds.map((d) => `<circle cx="${((d.lng + 180) * 2).toFixed(1)}" cy="${((84 - d.lat) * 2).toFixed(1)}" r="${d.key ? 6 : 3}" fill="${color(k)}" fill-opacity="${d.key ? 0.85 : 0.55}" stroke="#fff" stroke-width="${d.key ? 1.2 : 0.4}"/>`).join('')}</svg>
      <h3 style="margin-top:18px">主要成因類型</h3><ul class="plain">${m.types.map((t) => `<li><a href="#/origin/${t}">${T[t].zh}</a> <span>${T[t].where}</span></li>`).join('')}</ul>
      <h3 style="margin-top:18px">代表礦床</h3><ul class="plain">${prim.map((d) => `<li><a href="#/map?d=${encodeURIComponent(d.en)}">${esc(d.zh)}</a> <span>${esc(d.country)}</span></li>`).join('')}</ul></div></div>`;
    if (scroll) el.scrollIntoView();
  }

  /* ---------- 成因剖面 ---------- */
  $('#section').innerHTML = window.renderSection(T);
  $('#typeList').innerHTML = typeOrder.map((k, i) => `<button type="button" data-type="${k}"><i>${i + 1}</i>${T[k].zh}</button>`).join('');
  function typeCard(k) {
    const t = T[k], n = DEP.filter((d) => d.type === k).length, ms = Object.entries(M).filter(([, m]) => m.types.includes(k));
    $$('.spot').forEach((s) => s.setAttribute('aria-pressed', s.dataset.type === k));
    $('#typeCard').innerHTML = `<h2>${typeOrder.indexOf(k) + 1}. ${t.zh}</h2><p class="note">${t.en}</p>
      <dl><div><dt>在哪裡</dt><dd>${t.where}</dd></div><div><dt>怎麼形成</dt><dd>${t.how}</dd></div><div><dt>找什麼線索</dt><dd>${t.clue}</dd></div></dl>
      <div class="tags">${ms.map(([m]) => `<a class="tag" style="--c:${color(m)}" href="#/minerals/${m}">${M[m].zh}</a>`).join('')}</div>
      <a class="btn" href="#/map?t=${k}">在地圖上看 ${n} 處</a>`;
  }
  const pickType = (e) => { const s = e.target.closest('[data-type]'); if (!s) return; if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); } history.replaceState(null, '', '#/origin/' + s.dataset.type); typeCard(s.dataset.type); if (s.closest('#typeList')) $('#view-origin h1').scrollIntoView(); centerSpot(s.dataset.type); };
  const centerSpot = (k) => { const w = $('.section-scroll'); w.scrollLeft = (T[k].x / 1200) * w.scrollWidth - w.clientWidth / 2; };
  $('#section').addEventListener('click', pickType); $('#section').addEventListener('keydown', pickType); $('#typeList').addEventListener('click', pickType);

  /* ---------- 怎麼找礦 ---------- */
  $('#steps').innerHTML = window.STEPS.map((s) => `<li><h3>${s.t}</h3><small>${s.s}</small><p>${s.b}</p><p class="ask">這一步要回答：${s.q}</p></li>`).join('');
  $('#stories').innerHTML = window.STORIES.map((s) => `<article><h3>${s.t}</h3><p>${s.b}</p><a href="#/map?d=${encodeURIComponent(s.d)}">在地圖上看</a></article>`).join('');
  $('#about-body').innerHTML = `<p>大點是 ${KEY.length} 處精選礦床（其中 ${Object.keys(window.PHOTOS.d).length} 處附照片），涵蓋 ${Object.keys(M).length} 種礦產，由公開的地質知識整理而成，挑的是規模大、有代表性，或故事特別的，包含已關閉與尚未開發的。</p>
    <p>小點是 ${nWiki.toLocaleString()} 處礦山，取自 <a href="https://www.wikidata.org/">Wikidata</a>（CC0，2026 年 12 月），涵蓋中小型與歷史礦場。過於密集的地方已抽稀。各國收錄程度差很多，點多不一定代表礦多，也可能只是資料較齊全。世界上已知的礦點有數十萬處，這裡不是完整清單。</p>
    <p>座標是礦區的概略位置，礦種依主要產品簡化，部分礦床的成因在學界仍有不同看法。內容供學習使用，請勿當作投資、導航或採集依據。</p>
    <p>照片來自 <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>，已縮小尺寸，作者與授權標在每張照片下方。</p>
    <p><a href="#/rank">產量排名</a>的各國數字主要來自美國地質調查局，礦區數字來自 GlobalData 的估計，來源列在每個排名下方。</p>
    <p>底圖來自 OpenStreetMap 與 Esri World Imagery，地圖元件為 Leaflet，小地圖輪廓為 Natural Earth。</p>`;

  /* ---------- 路由 ---------- */
  function route() {
    const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'); const [v0, arg] = path.split('/');
    const v = ['map', 'minerals', 'origin', 'explore', 'predict', 'rank'].includes(v0) ? v0 : 'map';
    $$('.view').forEach((e) => { e.hidden = e.id !== 'view-' + v; });
    $$('.top nav a').forEach((a) => (a.dataset.view === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (v === 'map') {
      map.invalidateSize();
      if (qs !== undefined) {
        const p = new URLSearchParams(qs), d = KEY.find((x) => x.en === p.get('d')) || byId.get(p.get('d'));
        state.m = new Set((p.get('m') || '').split(',').filter((k) => M[k])); state.t = T[p.get('t')] ? p.get('t') : ''; state.q = (p.get('q') || '').trim().toLowerCase(); $('#q').value = state.q;
        if (p.get('b') === 'sat') setBase('sat');
        const own = !!p.get('h') && !p.get('m') && !p.get('t'), c = (p.get('c') || '').split(',').map(Number);
        predict.set(p.get('h') || '', own).then(() => { if (state.h) hint(); });
        if (c.length === 2 && c.every(Number.isFinite)) { select(null); refresh(); map.setView(c, 5); return; }
        if (own) { select(null); refresh(); goWorld(); return; }
        select(null); refresh(!d && (state.m.size || state.t || state.q)); if (d) select(d.id, true);
      } else refresh();
    } else if (v === 'minerals') mineral(M[arg] ? arg : 'au', !!M[arg]);
    else if (v === 'origin') { const k = T[arg] ? arg : 'porphyry'; typeCard(k); centerSpot(k); }
    else if (v === 'predict') predict.page(arg);
    else if (v === 'rank') rank.page(M[arg] ? arg : 'au', !!M[arg]);
    if (v !== 'map' && !arg) $('#view-' + v).scrollTop = 0;
  }
  setBase('map'); addEventListener('hashchange', route); route();
})();
