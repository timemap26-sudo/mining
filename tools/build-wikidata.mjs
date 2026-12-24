/* 由 Wikidata 匯出的 CSV 產生 js/wikidata.js（一次性工具，網站執行時不需要）。
   用法：npm i d3-geo topojson-client world-atlas opencc-js && node build-wikidata.mjs <CSV 目錄> <輸出檔> <deposits.js>
   CSV 來自 https://query.wikidata.org ：wdt:P31/wdt:P279* wd:Q820477（礦山）且有 P625 座標、P1056 產品。授權 CC0。 */
import fs from 'fs'; import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import path from 'path';
const req = createRequire(path.join(process.cwd(), 'x.js')); const imp = (n) => import(pathToFileURL(req.resolve(n)).href);
const { geoContains, geoBounds, geoDistance } = await imp('d3-geo'); const { feature } = await imp('topojson-client'); const O = req('opencc-js');
const [dir, out, curated] = process.argv.slice(2); const tw = O.Converter({ from: 'cn', to: 'tw' });
function csv(f) { const t = fs.readFileSync(path.join(dir, f), 'utf8'), rows = []; let r = [], c = '', q = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { r.push(c); c = ''; } else if (x === '\n') { r.push(c); rows.push(r); r = []; c = ''; } else if (x !== '\r') c += x; } const h = rows.shift(); return rows.map((v) => Object.fromEntries(h.map((k, i) => [k, v[i]]))); }
const id = (u) => u.split('/').pop();
const MAP = { au: 'gold ore|gold', ag: 'silver ore|silver', pt: 'platinum ore|palladium|platinum', cu: 'copper ore|copper|chalcopyrite|malachite', pbzn: 'lead ore|zinc ore|lead|zinc|galena|sphalerite', sn: 'tin ore|tin', al: 'bauxite', sb: 'antimony ore', hg: 'mercury', fe: 'iron ore|iron|hematite|magnetite|ironstone', mn: 'manganese ores', cr: 'chromium|chromite', ni: 'nickel ore|nickel', mo: 'molybdenum ore', w: 'tungsten ore', li: 'lithium ore', co: 'cobalt ore|cobalt', ree: 'rare earth element|lanthanum', gr: 'graphite', nbta: 'tantalum|niobium ore', ti: 'titanium|vanadium', u: 'uranium ore', coal: 'coal|lignite|bituminous coal|metallurgical coal|anthracite', p: 'phosphates|phosphorite', k: 'potash|carnallite|Carnallitite|hard salt|sylvinite', dia: 'diamond', gem: 'emerald' };
const L = {}; for (const k in MAP) MAP[k].split('|').forEach((l) => (L[l] = k));
const P = {}; csv('p.csv').forEach((r) => { if (L[r.l]) P[id(r.p)] = L[r.l]; });
const zh = {}, other = {}; csv('zh.csv').forEach((r) => (zh[id(r.m)] ??= tw(r.l))); csv('other.csv').forEach((r) => (other[id(r.m)] = r.n));
const w = req('world-atlas/countries-10m.json'); const fc = feature(w, w.objects.countries).features.filter((f) => f.properties.name !== 'Maldives' /* 該多邊形方向相反，會涵蓋全球 */).map((f) => ({ f, b: geoBounds(f) }));
const at0 = (p) => fc.find(({ f, b }) => p[1] >= b[0][1] && p[1] <= b[1][1] && (b[0][0] > b[1][0] || (p[0] >= b[0][0] && p[0] <= b[1][0])) && geoContains(f, p))?.f.properties.name;
/* 海岸小島可能落在多邊形外，往外圈找最近的陸地 */
const at = (p) => { let c = at0(p); for (const r of [0.05, 0.15, 0.4]) for (let a = 0; !c && a < 8; a++) c = at0([p[0] + r * Math.cos(a * Math.PI / 4), p[1] + r * Math.sin(a * Math.PI / 4)]); return c; };
const win = {}; new Function('window', fs.readFileSync(curated, 'utf8'))(win);
const cur = win.DEPOSITS_RAW.trim().split('\n').map((l) => l.split('|')).map((f) => ({ p: [+f[4], +f[3]], m: f[5].split(','), c: f[2], en: f[1] }));
const Z = {}; const tally = {}; cur.forEach((d) => { const n = at(d.p); if (n) ((tally[n] ??= {})[d.c] = (tally[n][d.c] || 0) + 1); }); for (const n in tally) Z[n] = Object.entries(tally[n]).sort((a, b) => b[1] - a[1])[0][0];
Object.assign(Z, { Morocco: '摩洛哥', 'W. Sahara': '西撒哈拉', Czechia: '捷克', Italy: '義大利', Belgium: '比利時', Netherlands: '荷蘭', Switzerland: '瑞士', Romania: '羅馬尼亞', Hungary: '匈牙利', Bulgaria: '保加利亞', Slovakia: '斯洛伐克', 'Bosnia and Herz.': '波士尼亞與赫塞哥維納', Estonia: '愛沙尼亞', Turkey: '土耳其', Croatia: '克羅埃西亞', 'New Zealand': '紐西蘭', 'North Korea': '北韓', Ecuador: '厄瓜多', Honduras: '宏都拉斯', Nicaragua: '尼加拉瓜', Guatemala: '瓜地馬拉', Suriname: '蘇利南', 'Burkina Faso': '布吉納法索', "Côte d'Ivoire": '象牙海岸', Nigeria: '奈及利亞', Egypt: '埃及', Sudan: '蘇丹', 'Saudi Arabia': '沙烏地阿拉伯', Armenia: '亞美尼亞', Azerbaijan: '亞塞拜然', Tajikistan: '塔吉克', Turkmenistan: '土庫曼', Israel: '以色列', Jordan: '約旦', Macedonia: '北馬其頓', Montenegro: '蒙特內哥羅', Greenland: '格陵蘭', Cambodia: '柬埔寨', Kenya: '肯亞', Uganda: '烏干達', Rwanda: '盧安達', Burundi: '蒲隆地', Cameroon: '喀麥隆', Congo: '剛果共和國', 'Solomon Is.': '索羅門群島', Fiji: '斐濟', Malawi: '馬拉威', eSwatini: '史瓦帝尼', Luxembourg: '盧森堡', Denmark: '丹麥', Iceland: '冰島', Uruguay: '烏拉圭', Paraguay: '巴拉圭', 'Costa Rica': '哥斯大黎加', 'El Salvador': '薩爾瓦多', Haiti: '海地', Nepal: '尼泊爾', Bangladesh: '孟加拉', Lithuania: '立陶宛', Latvia: '拉脫維亞', Moldova: '摩爾多瓦', Oman: '阿曼', Yemen: '葉門', Iraq: '伊拉克', Eritrea: '厄利垂亞', Mauritania: '茅利塔尼亞', Togo: '多哥', 'Fr. Polynesia': '法屬玻里尼西亞', Kiribati: '吉里巴斯', Spain: '西班牙', Bhutan: '不丹', Svalbard: '挪威' });
const items = new Map(); for (const r of csv('all.csv')) { const m = P[id(r.p)]; const c = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(r.c); if (!m || !c || !/^Point/.test(r.c)) continue; const q = id(r.m); const o = items.get(q) || { q, lng: +c[1], lat: +c[2], ms: new Set(), s: +r.s, en: r.en || other[q] || '' }; o.ms.add(m); items.set(q, o); }
const miss = {}, seen = new Set(), rows = []; let near = 0, thin = 0, noname = 0, sea = 0;
const cell = { coal: 0.35, pbzn: 0.12 };
for (const o of [...items.values()].sort((a, b) => b.s - a.s || (zh[b.q] ? 1 : 0) - (zh[a.q] ? 1 : 0))) {
  if ((!o.en && !zh[o.q]) || /^Q\d+$/.test(o.en)) { noname++; continue; }
  const p = [o.lng, o.lat], ms = [...o.ms];
  if (cur.some((d) => geoDistance(d.p, p) * 6371 < 12 && d.m.some((m) => o.ms.has(m)))) { near++; continue; }
  const g = Math.max(...ms.map((m) => cell[m] || 0.04)), k = ms[0] + Math.round(o.lat / g) + ',' + Math.round((o.lng * Math.cos(o.lat * Math.PI / 180)) / g); if (seen.has(k)) { thin++; continue; } seen.add(k);
  const c = at(p); if (!c) { sea++; continue; } if (!Z[c]) { miss[c] = (miss[c] || 0) + 1; continue; }
  rows.push([zh[o.q] || '', o.en, Z[c], o.lat.toFixed(3), o.lng.toFixed(3), ms.join(','), o.q].map((s) => String(s).replace(/[|`\\$\n]/g, ' ')).join('|'));
}
fs.writeFileSync(out, '/* 由 tools/build-wikidata.mjs 產生，請勿手改。來源 Wikidata（CC0）。中文名|原文名|國家|緯度|經度|礦種|Wikidata 編號 */\nwindow.WIKIDATA_RAW = `\n' + rows.join('\n') + '\n`;\n');
console.log({ items: items.size, kept: rows.length, near, thin, noname, sea, miss });
const n = {}; rows.forEach((r) => r.split('|')[5].split(',').forEach((m) => (n[m] = (n[m] || 0) + 1))); console.log(JSON.stringify(n));
const cc = {}; rows.forEach((r) => (cc[r.split('|')[2]] = (cc[r.split('|')[2]] || 0) + 1)); console.log(Object.entries(cc).sort((a, b) => b[1] - a[1]).slice(0, 15).join(' '));
