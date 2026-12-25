/* 潛力預測：圖層、點選查詢、說明頁。資料在第一次使用時才下載。 */
window.initPredict = function ({ map, state, DEP, T, esc, showDetail, refresh, sync }) {
  const N = window.PREDICT, KEYS = Object.keys(N), $ = (s) => document.querySelector(s);
  const LV = ['後 60%', '前 40%', '前 20%', '前 10%', '前 5%', '前 2%'];
  const COL = [null, null, 'rgba(255,217,102,.5)', 'rgba(255,160,54,.6)', 'rgba(233,84,41,.66)', 'rgba(168,16,64,.74)'];
  const V = { ok: '已有真實礦床佐證', fit: '地質合理', no: '存疑' };
  let D = null, loading = null, layer = null;
  const load = () => (loading ??= fetch('data/predict.json').then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((d) => {
    const n = d.runs.reduce((a, b) => a + b, 0), idx = new Int32Array(n).fill(-1); let i = 0, on = d.first, k = 0;
    for (const r of d.runs) { if (on) for (let j = 0; j < r; j++) idx[i + j] = k++; i += r; on = on ? 0 : 1; }
    d.idx = idx; d.rows = n / 360; return (D = d);
  }).catch((e) => { loading = null; throw e; }));
  const cell = (lat, lng) => { const r = Math.floor(84 - lat), c = Math.floor((((lng + 180) % 360) + 360) % 360); return r < 0 || r >= D.rows ? -1 : D.idx[r * 360 + c]; };
  const level = (m, c) => +D.m[m].g[c];
  const reasons = (m, c, n = 3) => { const b = D.fsets[D.fidx[c]], co = D.m[m].coef; return D.keys.filter((k, j) => (b / 2 ** j) % 2 >= 1 && (co[k] || 0) > 0.1).sort((x, y) => co[y] - co[x]).slice(0, n).map((k) => D.why[k]); };

  map.createPane('heat').style.zIndex = 250; map.getPane('heat').style.pointerEvents = 'none';
  const Heat = L.GridLayer.extend({
    createTile(co) {
      const t = L.DomUtil.create('canvas', ''), s = this.getTileSize(); t.width = s.x; t.height = s.y; const g = t.getContext('2d');
      const o = co.scaleBy(s), a = map.unproject(o, co.z), b = map.unproject(o.add(s), co.z);
      for (let la = Math.min(83, Math.floor(a.lat)); la >= Math.max(-57, Math.floor(b.lat)); la--) {
        const y0 = map.project([la + 1, 0], co.z).y - o.y, y1 = map.project([la, 0], co.z).y - o.y;
        for (let lo = Math.floor(a.lng); lo < b.lng; lo++) {
          const c = cell(la + 0.5, lo + 0.5); if (c < 0) continue; const f = COL[level(this.options.m, c)]; if (!f) continue;
          const x0 = map.project([0, lo], co.z).x - o.x, x1 = map.project([0, lo + 1], co.z).x - o.x; g.fillStyle = f; const X = Math.round(x0), Y = Math.round(y0); g.fillRect(X, Y, Math.round(x1) - X, Math.round(y1) - Y);
        }
      }
      return t;
    },
  });
  $('#heatField').innerHTML = `<label class="field"><span>潛力預測圖層</span><select id="heatSel"><option value="">不顯示</option>${KEYS.map((k) => `<option value="${k}">${N[k].zh}（${N[k].metals}）</option>`).join('')}</select></label>`;
  async function set(m, own) {
    m = N[m] ? m : ''; state.h = m; $('#heatSel').value = m; if (layer) { map.removeLayer(layer); layer = null; }
    if (!m) return;
    if (own) { state.m = new Set(N[m].filter.m || []); state.t = N[m].filter.t; }
    try { await load(); } catch { state.h = ''; $('#heatSel').value = ''; const h = $('#hint'); h.hidden = false; h.textContent = '預測資料下載失敗，請檢查網路後再選一次。'; return; }
    if (state.h !== m) return; layer = new Heat({ pane: 'heat', m, noWrap: false, maxNativeZoom: 7, maxZoom: 20 }).addTo(map);
  }
  $('#heatSel').addEventListener('change', async (e) => { const m = e.target.value; if (!m) { state.t = ''; state.m = new Set(); } await set(m, true); showDetail(null); refresh(); sync(); });
  const hintHtml = () => state.h && N[state.h] ? `<strong>哪裡可能還有${N[state.h].zh}？</strong><span class="ramp">${[2, 3, 4, 5].map((i) => `<i style="background:${COL[i]}"></i>${LV[i]}`).join('')}</span>顏色越深，地質條件越像已知礦床。<b>點地圖任一處</b>，看那裡可能有什麼。 <a href="#/predict/${state.h}">怎麼算的？</a>` : '';

  const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
  let pin = null;
  const clearPin = () => { if (pin) { map.removeLayer(pin); pin = null; } };
  function ask(ll) {
    if (!D || !state.h) return; const w = ll.wrap(); let c = cell(w.lat, w.lng); clearPin();
    if (c < 0) { let best = 0.75; for (const a of [-0.7, 0, 0.7]) for (const b of [-0.7, 0, 0.7]) { const k = cell(w.lat + a, w.lng + b), d = Math.hypot(a, b); if (k >= 0 && d < best) { best = d; c = k; } } } // 海岸線：借用緊鄰的陸地格
    let body;
    if (c < 0) body = '<p class="say">這裡是海洋或沒有資料的地區，模型只預測陸地。</p>';
    else {
      const r = KEYS.map((m) => [m, level(m, c)]).sort((a, b) => b[1] - a[1]), hi = r.filter((x) => x[1] >= 2);
      body = (hi.length ? hi.slice(0, 4).map(([m, l]) => {
        const ms = D.m[m].ms[0], near = DEP.filter((d) => d.ms.includes(ms)).map((d) => [km(w.lat, w.lng, d.lat, d.lng), d]).sort((a, b) => a[0] - b[0])[0];
        return `<div class="box"><h3>${N[m].zh} <span class="lv" style="background:${COL[l].replace(/,[.\d]+\)/, ',1)')};color:${l > 3 ? '#fff' : '#1d2a30'}">${LV[l]}</span></h3><ul class="dot">${reasons(m, c).map((x) => `<li>${x}</li>`).join('')}</ul><p class="coords">最近的同類金屬礦：${esc(near[1].zh || near[1].en)}，約 ${Math.round(near[0]).toLocaleString()} 公里</p></div>`;
      }).join('') : '<p class="say">八種模型在這裡都沒有給出高分。可能真的條件不合，也可能是這裡有模型無法預測的礦，例如煤、磷或砂金。</p>')
        + '<p class="coords">這是約 100 公里見方的粗略評估，只代表值得研究，不代表真的有礦。</p>';
    }
    showDetail(`<h2 style="padding-right:36px">這裡可能有什麼礦？</h2><p class="coords" style="margin-top:0">約 ${Math.abs(w.lat).toFixed(1)}°${w.lat < 0 ? 'S' : 'N'}，${Math.abs(w.lng).toFixed(1)}°${w.lng < 0 ? 'W' : 'E'}</p>${body}`);
    pin = L.marker(ll, { interactive: false, icon: L.divIcon({ className: 'pin', iconSize: [22, 22] }) }).addTo(map);
  }
  map.on('click', (e) => ask(e.latlng));
  map.on('moveend', () => { if (pin) { const p = pin.getLatLng(), k = Math.round((map.getCenter().lng - p.lng) / 360); if (k) pin.setLatLng([p.lat, p.lng + 360 * k]); } });

  /* 說明頁 */
  async function page(arg) {
    const el = $('#predict-body'); if (!D) el.innerHTML = '<p>載入中…</p>';
    try { await load(); } catch { el.innerHTML = '<p>預測資料下載失敗，請重新整理頁面再試。</p>'; return; }
    let hit = 0, tot = 0; const test = {};
    for (const m of KEYS) test[m] = window.PREDICT_TEST[m].map(([n, a, b]) => { const c = cell(a, b), l = c < 0 ? 0 : level(m, c); tot++; if (l >= 2) hit++; return [n, l]; });
    const pct = (x) => Math.round(x * 100) + '%';
    el.innerHTML = `<div class="pcards">${KEYS.map((m) => { const d = D.m[m], n = N[m]; return `<article class="pcard" id="p-${m}"><div class="row"><h2>${n.zh}</h2><a class="btn" href="#/map?h=${m}">看預測地圖</a></div>
      <p class="note">${n.metals}・用 ${d.n} 處已知礦床訓練・${pct(d.cap)} 的留出礦床落在前 20% 的土地（隨機是 20%）</p>
      <p><b>模型認為最重要的條件：</b>${Object.entries(d.coef).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => D.why[k]).join('；')}。</p>
      <ul class="zones">${n.z.map((z) => `<li><span class="vd ${z.v}">${V[z.v]}</span><div><a href="#/map?h=${m}&c=${z.p}">${z.n}</a><p>${z.d}</p></div></li>`).join('')}</ul></article>`; }).join('')}</div>
      <h2>拿沒看過的礦床考它</h2><p>我們另外挑了 ${tot} 處真實存在、但沒有用來訓練的礦床。模型把其中 <b>${hit} 處</b>評在前 20%，隨機猜大約只會中 ${Math.round(tot * 0.2)} 處。這些是編者挑的知名礦床，不是隨機抽樣，成績可能偏樂觀。</p>
      <details><summary>看全部 ${tot} 處的結果</summary><div class="tbl"><table><thead><tr><th>類型</th><th>礦床</th><th>模型評分</th></tr></thead><tbody>${KEYS.map((m) => test[m].map(([n, l]) => `<tr><td>${N[m].zh}</td><td>${n}</td><td class="${l >= 2 ? 'y' : 'n'}">${LV[l]}</td></tr>`).join('')).join('')}</tbody></table></div></details>
      <h2>哪些礦它預測不了</h2><p>我們試了 23 類，只有 8 類通過門檻。其餘 15 類不顯示預測，因為驗證成績不夠好：${Object.keys(D.failed).map((k) => k === 'laterite_al' ? '鋁土礦' : T[k].zh).join('、')}。造山型金礦只差一點。煤、鹽、磷這類沉積礦床，需要古地理與沉積盆地的資料，這裡沒有。</p>
      <h2>怎麼算的</h2><p>陸地切成 1 度見方的格子，每格記錄地質條件：屬於哪種地質省、最後一次造山時代、是不是太古宙基盤、離隱沒帶與克拉通邊緣多遠、附近有沒有蛇綠岩或大火成岩省。再用邏輯迴歸，比較已知礦床的位置和一般土地差在哪裡。</p><p>驗證時，把整塊 20 度的地區藏起來，只用其他地區訓練，再看模型能不能猜中，重複十次取平均。</p>
      <p>限制也很清楚：精選礦床數量少，挑選本身有偏好；格子很粗，看不到岩體與斷層；也沒有地球化學與地球物理資料。真正的找礦，還要走完<a href="#/explore">後面的六個步驟</a>。請勿當作投資或探勘依據。</p>
      <p class="note">地質資料：Hasterok 等人（2022）<a href="https://github.com/dhasterok/global_tectonics">全球地質省與板塊圖</a>；大火成岩省：Johansson 等人（2018）。</p>`;
    const a = arg && document.getElementById('p-' + arg); if (a) a.scrollIntoView();
  }
  return { set, page, hintHtml, clearPin };
};
