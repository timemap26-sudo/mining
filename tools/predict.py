"""礦產潛力模型（一次性工具，網站執行時不需要）。
用法：python3 predict.py <global_tectonics 目錄> <ne_50m_admin_0_countries.geojson> <網站根目錄>
依賴：pyshp shapely numpy scipy scikit-learn
地質資料：Hasterok et al. (2022) New maps of global geologic provinces and tectonic plates；LIP：Johansson et al. (2018)
方法：1° 陸地網格；每種礦 L2 邏輯迴歸；特徵都是可解釋的地質條件；
      以 20°×20° 區塊做空間交叉驗證（整塊留出），未達門檻的類型不輸出。"""
import sys, json, re, warnings, collections
import numpy as np, shapefile, shapely
from shapely.geometry import shape
from shapely import STRtree
from scipy.spatial import cKDTree
from scipy.ndimage import label
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
warnings.filterwarnings('ignore')
GT, NE, SITE = sys.argv[1:4]
rng = np.random.default_rng(7)
def rd(n):
    r = shapefile.Reader(GT + '/' + n, encoding='utf8', encodingErrors='replace')
    g, a = [], []
    for s in r.iterShapeRecords():
        if s.shape.points: g.append(shapely.make_valid(shape(s.shape.__geo_interface__))); a.append(s.record.as_dict())
    return g, a
def xyz(p):
    p = np.radians(np.asarray(p, float)); return np.c_[np.cos(p[:, 1]) * np.cos(p[:, 0]), np.cos(p[:, 1]) * np.sin(p[:, 0]), np.sin(p[:, 1])]
def dist(geoms, P):  # 到線或多邊形邊界的最短距離（公里）
    q = np.vstack([shapely.get_coordinates(shapely.segmentize(g if g.geom_type.endswith('String') else g.boundary, 0.25)) for g in geoms])
    d, _ = cKDTree(xyz(q)).query(xyz(P)); return 2 * 6371 * np.arcsin(np.clip(d / 2, 0, 1))
def hit(geoms, P):  # 每點落在哪個多邊形（-1 = 無）
    out = np.full(len(P), -1); i, j = STRtree(geoms).query(shapely.points(P), predicate='intersects'); out[i] = j; return out

ne = json.load(open(NE)); cg = [shape(f['geometry']) for f in ne['features']]; cp = [f['properties'] for f in ne['features']]
lon, lat = np.meshgrid(np.arange(-179.5, 180), np.arange(83.5, -57, -1)); G = np.c_[lon.ravel(), lat.ravel()]
ci = hit(cg, G); land = (ci >= 0) & np.array([cp[i]['ADMIN'] != 'Antarctica' if i >= 0 else False for i in ci])
gg, ga = rd('plates&provinces/shp/global_gprv'); crg, cra = rd('plates&provinces/shp/cratons'); bg, ba = rd('plates&provinces/shp/plate_boundaries'); lg, la = rd('polygon_data/Johansson_etal_2018_EarthByte_LIPs_v2')

AGE = {'paleoprot': ['Trans Hudson', 'Birimian', 'Wopmay', 'Yavapai-Mazatzal', 'Picuris', 'Limpopo'], 'mesoprot': ['Grenvillian'], 'panafr': ['East African', 'Kuunga', 'Brasiliano', 'Saharide', 'Baikal'],
       'paleoz': ['Caledonian', 'Variscan-Hercynian', 'Tasmanides', 'Tasmanide', 'Kazakh', 'Mongol', 'Uralian'], 'mesoz': ['Indo-Sinian'], 'cordil': ['Cordilleran', 'Antilles'], 'alpine': ['Alpine-Himalayan']}
FEATS = [  # (鍵, 給讀者看的中文理由)
 ('t_craton', '位在穩定的古老克拉通'), ('t_shield', '古老地盾岩石出露'), ('t_orogen', '位在造山帶'), ('t_accret', '位在增生造山帶（被拼貼上來的島弧與海底岩石）'), ('t_arc', '位在火山弧岩石區'), ('t_rift', '位在大陸裂谷'), ('t_margin', '位在被動大陸邊緣的沉積區'), ('t_basin', '位在沉積盆地或弧後盆地'),
 ('a_paleoprot', '岩石屬古元古代造山帶（約 16–25 億年前）'), ('a_mesoprot', '岩石屬格倫維爾造山帶（約 10 億年前）'), ('a_panafr', '岩石屬泛非造山帶（約 5–6 億年前）'), ('a_paleoz', '岩石屬古生代造山帶'), ('a_mesoz', '岩石屬印支造山帶（中生代）'), ('a_cordil', '屬科迪勒拉型造山帶（海洋板塊隱沒造成）'), ('a_alpine', '屬阿爾卑斯－喜馬拉雅造山帶'),
 ('arch', '基盤為太古宙岩石（超過 25 億年）'), ('rework', '古老基盤後來又被加熱改造'), ('edge', '靠近克拉通邊緣（150 公里內）'), ('sub_n', '距離隱沒帶 400 公里內'), ('sub_m', '距離隱沒帶 400–900 公里'), ('coll', '靠近大陸碰撞帶（300 公里內）'), ('ext', '靠近活動張裂帶（300 公里內）'), ('oph', '附近有蛇綠岩（150 公里內）'), ('arc_n', '靠近火山弧岩石區（100 公里內）'), ('lip', '附近有大火成岩省的岩漿岩（100 公里內）'),
 ('trop', '位在濕熱的低緯度，風化強烈'), ('dry', '位在副熱帶乾燥帶')]
KEYS = [f[0] for f in FEATS]
def features(P):
    n = len(P); X = {k: np.zeros(n) for k in KEYS}; h = hit(gg, P); ty = np.array([ga[i]['prov_type'] if i >= 0 else '' for i in h]); ag = np.array([ga[i]['lastorogen'] if i >= 0 else '' for i in h])
    for k, v in {'t_craton': ['craton'], 't_shield': ['shield'], 't_orogen': ['orogenic belt'], 't_accret': ['accretionary complex', 'ophiolite complex'], 't_arc': ['volcanic arc'], 't_rift': ['wide rift', 'narrow rift'], 't_margin': ['passive margin'], 't_basin': ['basin', 'foredeep basin', 'back-arc basin']}.items(): X[k][np.isin(ty, v)] = 1
    for k, v in AGE.items(): X['a_' + k][np.isin(ag, v)] = 1
    c = hit(crg, P); X['arch'][c >= 0] = 1; X['rework'][[i >= 0 and cra[i]['reworked'] == 'yes' for i in c]] = 1; X['edge'][dist(crg, P) < 150] = 1
    B = lambda t: [g for g, a in zip(bg, ba) if a['type'] == t]
    s = dist(B('subduction zone'), P); X['sub_n'][s < 400] = 1; X['sub_m'][(s >= 400) & (s < 900)] = 1; X['coll'][dist(B('collision zone'), P) < 300] = 1; X['ext'][dist(B('extension zone'), P) < 300] = 1
    pick = lambda t: [g for g, a in zip(gg, ga) if a['prov_type'] == t]
    X['oph'][dist(pick('ophiolite complex'), P) < 150] = 1; arc = pick('volcanic arc'); X['arc_n'][(dist(arc, P) < 100) | (hit(arc, P) >= 0)] = 1
    X['lip'][(dist(lg, P) < 100) | (hit(lg, P) >= 0)] = 1
    L = np.abs(P[:, 1]); X['trop'][L < 20] = 1; X['dry'][(L >= 18) & (L < 38)] = 1
    return np.c_[tuple(X[k] for k in KEYS)], h
XG, prov = features(G)

txt = open(f'{SITE}/js/deposits.js', encoding='utf8').read()
rows = [l.split('|') for l in re.search(r'DEPOSITS_RAW = `\n(.*?)\n`', txt, re.S).group(1).split('\n')]
P = np.array([(float(f[4]), float(f[3])) for f in rows]); XP, _ = features(P); wcell = np.cos(np.radians(G[:, 1])) * land
wk = [l.split('|') for l in re.search(r'WIKIDATA_RAW = `\n(.*?)\n`', open(f'{SITE}/js/wikidata.js', encoding='utf8').read(), re.S).group(1).split('\n')]
KP = np.array([(float(f[4]), float(f[3])) for f in rows + wk]); KM = [set(f[5].split(',')) for f in rows + wk]
# 模型單位是「礦床類型」而不是金屬：同一金屬可來自完全不同的地質環境。紅土再依母岩分鋁與鎳。
# 鍵: (類型, 礦種條件, 對應礦種)
MODELS = {'porphyry': ('porphyry', None, 'cu mo au'), 'epithermal': ('epithermal', None, 'au ag'), 'orogenic': ('orogenic', None, 'au'), 'skarn': ('skarn', None, 'cu w sn'), 'vms': ('vms', None, 'cu pbzn'), 'sedex': ('sedex', None, 'pbzn ag'), 'sedcu': ('sedcu', None, 'cu co'),
  'vein': ('vein', None, 'sn w sb ag'), 'kimberlite': ('kimberlite', None, 'dia'), 'layered': ('layered', None, 'pt cr ti'), 'magni': ('magni', None, 'ni cu pt'), 'bif': ('bif', None, 'fe'), 'laterite_al': ('laterite', 'al', 'al'), 'laterite_ni': ('laterite', 'ni', 'ni co'),
  'carbonatite': ('carbonatite', None, 'ree nbta p'), 'pegmatite': ('pegmatite', None, 'li nbta'), 'uranium': ('uranium', None, 'u'), 'brine': ('brine', None, 'li k'), 'evaporite': ('evaporite', None, 'k'), 'coalbasin': ('coalbasin', None, 'coal'), 'sedim': ('sedim', None, 'p mn'), 'metamorphic': ('metamorphic', None, 'gem gr'), 'placer': ('placer', None, 'au sn ti')}
CLIM = {'laterite_al': ['trop'], 'laterite_ni': ['trop'], 'brine': ['dry'], 'evaporite': []}  # 氣候只用在風化或蒸發形成的礦
block = lambda p: (np.floor((p[:, 0] + 180) / 20) * 100 + np.floor((p[:, 1] + 90) / 20)).astype(int)
bgi = rng.choice(np.flatnonzero(land), 5000, p=wcell[land] / wcell[land].sum()); BX, Bb = XG[bgi], block(G[bgi])
out, report = {}, []
for m, (ty, only, mets) in MODELS.items():
    keep = np.array([i for i, f in enumerate(rows) if f[6] == ty and (not only or only in f[5].split(','))]); n = len(keep); mets = mets.split()
    use = [j for j, k in enumerate(KEYS) if k not in ('trop', 'dry') or k in CLIM.get(m, [])]
    X = np.vstack([XP[keep], BX])[:, use]; y = np.r_[np.ones(n), np.zeros(len(BX))]; W = np.r_[np.full(n, 1 / n), np.full(len(BX), 1 / len(BX))] * 3 * n; b = np.r_[block(P[keep]), Bb]
    fit = lambda t: LogisticRegression(C=0.15, max_iter=2000).fit(X[t], y[t], sample_weight=W[t])
    A, C = [], []
    for rep in range(10):  # 重複 10 次不同的區塊分組，取平均
        ub = rng.permutation(np.unique(b)); s = np.zeros(len(y))
        for f in range(8): te = np.isin(b, ub[f::8]); s[te] = fit(~te).decision_function(X[te])
        A.append(roc_auc_score(y, s)); C.append((s[:n] > np.quantile(s[n:], 0.8)).mean())
    auc, cap = np.mean(A), np.mean(C); ok = n >= 8 and auc >= 0.70 and cap >= 0.40; report.append((m, ty, n, n, np.floor(auc * 100) / 100, np.floor(cap * 100) / 100, ok))
    if not ok: continue
    M = fit(np.ones(len(y), bool)); coef = np.zeros(len(KEYS)); coef[use] = M.coef_[0]; z = XG @ coef
    o = np.argsort(z[land], kind='stable'); zl = z[land]; cw = np.cumsum(wcell[land][o]) / wcell[land].sum()
    u, inv = np.unique(zl, return_inverse=True); hi = np.zeros(len(u)); lo = np.ones(len(u)); np.maximum.at(hi, inv[o], cw); np.minimum.at(lo, inv[o], cw); pc = ((hi + lo) / 2)[inv]
    pct = np.zeros(len(G)); pct[land] = pc; 
    if m == 'laterite_ni': pct[np.abs(G[:, 1]) > 30] = 0  # 已知限制：紅土需要濕熱氣候，高緯度直接排除
    cls = np.digitize(pct, [0.6, 0.8, 0.9, 0.95, 0.98]); grid = cls.reshape(lon.shape)
    # 高潛力、但 250 公里內沒有同種已知礦床的連續區域
    kd = cKDTree(xyz(KP[[i for i, k in enumerate(KM) if k & set(mets[:1])]])); d = 2 * 6371 * np.arcsin(np.clip(kd.query(xyz(G))[0] / 2, 0, 1)); gap = ((cls >= 4) & (d > 250) & land).reshape(lon.shape); lb, k = label(gap, np.ones((3, 3))); zones = []
    for r in range(1, k + 1):
        q = np.flatnonzero(lb.ravel() == r); a = wcell[q].sum() * 12364
        if a < 40000: continue
        c = G[q].mean(0); best = q[np.argmin(((G[q] - c) ** 2).sum(1))]; hp = collections.Counter(int(prov[i]) for i in q if prov[i] >= 0).most_common(1)
        cs = [cp[i]['NAME_ZHT'] for i, _ in collections.Counter(int(ci[i]) for i in q).most_common(3)]
        why = np.argsort(-(XG[q].mean(0) * coef)); why = [KEYS[j] for j in why[:4] if (XG[q].mean(0) * coef)[j] > 0.15]
        zones.append((float(pct[q].mean()), dict(p=[float(G[best][1]), float(G[best][0])], a=int(round(a, -4)), c=cs, g=ga[hp[0][0]]['prov_name'] if hp else '', w=why)))
    zones.sort(key=lambda t: (-round(t[0], 2), -t[1]['a'])); 
    out[m] = dict(t=ty, ms=mets, auc=float(np.floor(auc * 100) / 100), cap=float(np.floor(cap * 100) / 100), n=n, coef={k: round(float(c), 2) for k, c in zip(KEYS, coef) if abs(c) > 0.05}, z=[t[1] for t in zones[:6]], g=''.join(map(str, cls[land])))
for r in report: print(*r)
runs, row = [], land.astype(int); i = 0
while i < len(row):
    j = i
    while j < len(row) and row[j] == row[i]: j += 1
    runs.append(j - i); i = j
fb = [int(''.join('1' if v else '0' for v in r[::-1]), 2) for r in XG[land]]
uf = sorted(set(fb)); fi = {v: i for i, v in enumerate(uf)}
json.dump(dict(keys=KEYS, why=dict(FEATS), runs=runs, first=int(row[0]), fsets=uf, fidx=[fi[v] for v in fb], failed={m: [a, c, n] for m, zh, n, _, a, c, ok in report if not ok}, m=out), open(f'{SITE}/data/predict.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('cells', land.sum(), 'fsets', len(uf))
for m in out: print(m, [(z['c'], z['g'], z['a'], z['w']) for z in out[m]['z'][:3]])
