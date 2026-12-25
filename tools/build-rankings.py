"""產生 js/rankings.js（各國與礦區產量排名）。
用法：python3 -I tools/build-rankings.py <MCS2026_Commodities_Data.csv>
各國：USGS Mineral Commodity Summaries 2026 data release（公有領域）
  https://www.sciencebase.gov/catalog/item/69837e43b66b01367d7ec7c7
鈾：世界核能協會 2025；煤：美國能源資訊署 2024（兩者經維基百科整理的表格取得）
礦區：Mining Technology／GlobalData「The world's ten largest ... mines」，2023 年估計產量
"""
import csv, json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = list(csv.DictReader(open(sys.argv[1], encoding='cp1252')))
ZH = dict(x.split('=') for x in '''Algeria=阿爾及利亞;Angola=安哥拉;Argentina=阿根廷;Armenia=亞美尼亞;Australia=澳洲;Austria=奧地利;Belarus=白俄羅斯;Bolivia=玻利維亞;Botswana=波札那;Brazil=巴西;Burma=緬甸;Burundi=蒲隆地;Canada=加拿大;Chile=智利;China=中國;Congo (Kinshasa)=剛果民主共和國;Cuba=古巴;Côte d’Ivoire=象牙海岸;Egypt=埃及;Ethiopia=衣索比亞;Finland=芬蘭;Gabon=加彭;Germany=德國;Ghana=迦納;Greece=希臘;Greenland=格陵蘭;Guatemala=瓜地馬拉;Guinea=幾內亞;India=印度;Indonesia=印尼;Iran=伊朗;Ireland=愛爾蘭;Israel=以色列;Jamaica=牙買加;Japan=日本;Jordan=約旦;Kazakhstan=哈薩克;Kenya=肯亞;Korea, North=北韓;Korea, Republic of=南韓;Kyrgyzstan=吉爾吉斯;Laos=寮國;Lesotho=賴索托;Madagascar=馬達加斯加;Malaysia=馬來西亞;Mali=馬利;Mauritania=茅利塔尼亞;Mexico=墨西哥;Mongolia=蒙古;Morocco=摩洛哥;Mozambique=莫三比克;Namibia=納米比亞;New Caledonia=新喀里多尼亞;Nigeria=奈及利亞;Norway=挪威;Pakistan=巴基斯坦;Papua New Guinea=巴布亞紐幾內亞;Peru=秘魯;Philippines=菲律賓;Poland=波蘭;Portugal=葡萄牙;Russia=俄羅斯;Rwanda=盧安達;Saudi Arabia=沙烏地阿拉伯;Senegal=塞內加爾;Sierra Leone=獅子山;South Africa=南非;Spain=西班牙;Sri Lanka=斯里蘭卡;Sweden=瑞典;Syria=敘利亞;Tajikistan=塔吉克;Tanzania=坦尚尼亞;Thailand=泰國;Togo=多哥;Tunisia=突尼西亞;Turkey=土耳其;Ukraine=烏克蘭;United Arab Emirates=阿拉伯聯合大公國;United States=美國;Uzbekistan=烏茲別克;Vietnam=越南;Zambia=尚比亞;Zimbabwe=辛巴威'''.split(';'))
U = {'metric tons': 1, 'thousand metric tons': 1e3, 'thousand metric dry tons': 1e3, 'million metric tons': 1e6, 'kilograms': 1e-3, 'thousands of carats': 1e3, 'million carats': 1e6}
# 礦種 -> [(分頁名, 章節, Commodity, 產量欄, 儲量欄, 說明)]
P, O = 'Mine production', 'Reserves'
S = {
 'au': [('金', 'GOLD', 'Gold', P, O, '')], 'ag': [('銀', 'SILVER', 'Silver', P, O, '')],
 'pt': [('鉑', 'PLATINUM-GROUP METALS', 'Platinum', P + ': Platinum', None, ''), ('鈀', 'PLATINUM-GROUP METALS', 'Palladium', P + ': Palladium', None, '')],
 'cu': [('銅', 'COPPER', 'Copper', P, O, '')],
 'pbzn': [('鋅', 'ZINC', 'Zinc', P, O, ''), ('鉛', 'LEAD', 'Lead', P, O, '')],
 'sn': [('錫', 'TIN', 'Tin', P, O, '')], 'al': [('鋁土礦', 'BAUXITE AND ALUMINA', 'Bauxite', 'Bauxite, mine production', 'Bauxite reserves', '以乾礦石重量計')],
 'sb': [('銻', 'ANTIMONY', 'Antimony', P, O, '')], 'hg': [('汞', 'MERCURY', 'Mercury', P, None, '')],
 'fe': [('鐵礦石', 'IRON ORE', 'Iron Ore', P + ': Usable ore', 'Reserves (million metric tons): Crude ore', '以礦石重量計')],
 'mn': [('錳', 'MANGANESE', 'Manganese', P, O, '以含錳量計')], 'cr': [('鉻鐵礦', 'CHROMIUM', 'Chromium', P, None, '以礦石重量計')],
 'ni': [('鎳', 'NICKEL', 'Nickel', P, O, '')], 'mo': [('鉬', 'MOLYBDENUM', 'Molybdenum', P, 'Reserves (thousand metric tons)', '')],
 'w': [('鎢', 'TUNGSTEN', 'Tungsten', P, O, '')], 'li': [('鋰', 'LITHIUM', 'Lithium', P, O, '以含鋰量計')],
 'co': [('鈷', 'COBALT', 'Cobalt', P, O, '')], 'ree': [('稀土', 'RARE EARTHS', 'Rare Earths', P, O, '以稀土氧化物計')],
 'gr': [('石墨', 'GRAPHITE (NATURAL)', 'Graphite (Natural)', P, O, '只計天然石墨')],
 'nbta': [('鈮', 'NIOBIUM (COLUMBIUM)', 'Niobium (Columbium)', P, O, ''), ('鉭', 'TANTALUM', 'Tantalum', P, O, '')],
 'ti': [('鈦鐵礦', 'TITANIUM MINERAL CONCENTRATES', 'Titanium Mineral Concentrates', P + ': Ilmenite', 'Reserves: Ilmenite', '以二氧化鈦含量計'), ('金紅石', 'TITANIUM MINERAL CONCENTRATES', 'Titanium Mineral Concentrates', P + ': Rutile', 'Reserves: Rutile', '以二氧化鈦含量計'), ('釩', 'VANADIUM', 'Vanadium', P, None, '以含釩量計')],
 'p': [('磷礦石', 'PHOSPHATE ROCK', 'Phosphate Rock', P, O, '以礦石重量計')], 'k': [('鉀鹽', 'POTASH', 'Potash', P, 'Reserves: K2O equivalent', '以氧化鉀當量計')],
 'dia': [('寶石級', 'GEMSTONES', 'Gemstones', P, O, '天然鑽石'), ('工業級', 'DIAMOND (INDUSTRIAL)', 'Diamond (Industrial)', P, O, '天然鑽石')],
}
def num(v):
    v = v.replace(',', '').strip().lstrip('>'); return float(v) if re.fullmatch(r'\d+(\.\d+)?', v) else None
def table(ch, com, det, year='2025'):
    rows, other, total, hidden = [], None, None, []
    for r in R:
        if r['MCS chapter'] != ch or r['Commodity'] != com or r['Year'] != year or not r['Section'].startswith('World'): continue
        d = r['Statistics_detail']; world = r['Country'].startswith('World total')
        if not (d == det or (world and d.startswith(det) and 'rounded' in d)): continue
        n = num(r['Value']); u = U[r['Unit'].strip()]
        if world: total = n and n * u
        elif r['Country'] == 'Other countries': other = n and n * u
        elif r['Value'].strip() == 'W': hidden.append(ZH[r['Country']])
        elif n: rows.append([ZH[r['Country']], round(n * u, 3)])
    rows.sort(key=lambda x: -x[1]); return rows, other, total, hidden
C, T24 = {}, {}
for k, L in S.items():
    C[k] = []
    for name, ch, com, prod, res, note in L:
        rows, other, total, hidden = table(ch, com, prod); assert rows, (k, name)
        s = sum(x[1] for x in rows) + (other or 0)
        if total and not hidden and abs(s - total) / total > 0.08: print('注意：加總與世界總量不符', k, name, s, total)
        e = {'n': name, 'y': 2025, 'u': 'ct' if k == 'dia' else 't', 'rows': rows, 'other': other, 'total': total, 'src': 'usgs'}
        if hidden: e['hidden'] = hidden
        if note: e['note'] = note
        if res:
            rr = table(ch, com, res)
            if len(rr[0]) > 2: e['res'] = rr[0]
        C[k].append(e); T24[name] = {**dict(rows), **{a: max(b, dict(rows).get(a, 0)) for a, b in table(ch, com, prod, '2024')[0]}}
W = lambda s: [[a, float(b)] for a, b in (x.split('=') for x in s.split())]
C['u'] = [{'n': '鈾', 'y': 2025, 'u': 't', 'src': 'wna', 'total': 66908, 'other': None, 'note': '以含鈾量計', 'rows': W('哈薩克=25839 加拿大=13155 納米比亞=8858 烏茲別克=7000 澳洲=5337 俄羅斯=2623 中國=2160 美國=816 印度=485 烏克蘭=300 南非=200 巴西=64 巴基斯坦=50 伊朗=21')}]
assert sum(x[1] for x in C['u'][0]['rows']) == 66908
C['coal'] = [{'n': '煤', 'y': 2024, 'u': 't', 'src': 'eia', 'total': None, 'other': None, 'rows': [[a, round(b * 1e6)] for a, b in W('中國=4402.5 印度=1012.9 印尼=836.0 俄羅斯=476.2 澳洲=467.7 美國=464.9 南非=237.4 哈薩克=112.9 德國=91.9 波蘭=85.2 蒙古=82.6 土耳其=78.9 哥倫比亞=58.1 加拿大=48.6 越南=44.6')]}]
T24['鈾'] = dict(C['u'][0]['rows']); T24['煤'] = dict(C['coal'][0]['rows'])

# 礦區：中文|來源英文名|國家|產量|地圖對應（精選礦床英文名或 Wikidata 編號）|註
OZ, KT, MT, CT = 31.1034768e-6, 1e3, 1e6, 1e6
MINES = {
 'au': ('金', OZ * 1e3, 'golds', '''穆龍套|Muruntau|烏茲別克|1800|Muruntau
卡林|Carlin|美國|1590|Carlin Trend (Goldstrike)
奧林匹亞達|Olimpiada|俄羅斯|1170|Olimpiada
科特茲|Cortez|美國|1000|Cortez
格拉斯伯格|Grasberg Block Cave|印尼|937.61|Grasberg
博丁頓|Boddington|澳洲|786.17|Boddington
利希爾|Lihir|巴布亞紐幾內亞|780|Lihir
舊普韋布洛|Pueblo Viejo|多明尼加|767.15|Pueblo Viejo
基巴利|Kibali|剛果民主共和國|762.22|Kibali
盧洛－貢科托|Loulo-Gounkoto|馬利|683.75|Loulo-Gounkoto'''),
 'ag': ('銀', OZ * 1e6, 'silvers', '''佩尼亞斯基托|Peñasquito|墨西哥|20.68|Peñasquito
波爾科維采－謝羅紹維采|Polkowice-Sieroszowice|波蘭|18.5|Q11794512
魯德納|Rudna|波蘭|18.09|Q7377054
辛德薩庫德|Sindesar Khurd|印度|15.08|
華尼西皮奧|Juanicipio|墨西哥|14.89|
聖胡利安|San Julian|墨西哥|13.59|
弗雷斯尼約|Fresnillo|墨西哥|13.32|Fresnillo
安塔米納|Antamina|秘魯|12.63|Antamina
紹西托|Saucito|墨西哥|11.6|'''),
 'pt': ('鉑', OZ * 1e3, 'platinums', '''英帕拉|Impala|南非|710.73|
馬里卡納|Marikana|南非|467.92|Q137925126
莫加拉奎納|Mogalakwena|南非|411.6|Mogalakwena
魯斯滕堡|Rustenburg|南非|385.28|Rustenburg (Merensky Reef)
科拉礦冶|Kola MMC|俄羅斯|376.03|Pechenga|可能包含來自諾里爾斯克的礦料
阿曼德爾布特|Amandelbult|南非|322.1|Q137925043
津普拉茨|Zimplats|辛巴威|282.04|Great Dyke
克魯恩達爾|Kroondal|南非|220.17|
布伊森達爾南|Booysendal South|南非|172.96|Q137925068
巴福肯－拉西莫內|Bafokeng-Rasimone|南非|157.6|Q137925050'''),
 'cu': ('銅', KT, 'coppers', '''埃斯康迪達|Escondida|智利|882.1|Escondida
科亞瓦西|Collahuasi|智利|563.39|Collahuasi
塞羅貝爾德|Cerro Verde|秘魯|444.01|Cerro Verde
卡納內阿|Buenavista del Cobre|墨西哥|427.55|Cananea (Buenavista)
卡莫阿－卡庫拉|Kamoa-Kakula|剛果民主共和國|423|Kamoa-Kakula
格拉斯伯格|Grasberg Block Cave|印尼|418.53|Grasberg
安塔米納|Antamina|秘魯|410.07|Antamina
莫倫西|Morenci|美國|399.1|Morenci
埃爾特尼恩特|El Teniente|智利|397.32|El Teniente
巴拿馬銅礦|Cobre Panamá|巴拿馬|331|Cobre Panamá|2023 年底停產'''),
 'pbzn': ('鋅', KT, 'zincs', '''紅狗|Red Dog|美國|539.8|Red Dog
蘭布拉阿古恰|Rampura Agucha|印度|462.75|Rampura Agucha
安塔米納|Antamina|秘魯|370.51|Antamina
芒特艾薩|Mount Isa Zinc|澳洲|287.2|Mount Isa
麥克阿瑟河|McArthur River|澳洲|262.2|McArthur River (HYC)
甘斯堡|Gamsberg|南非|225|Gamsberg
辛德薩庫德|Sindesar Khurd|印度|176.54|
聖克里斯托瓦爾|San Cristóbal|玻利維亞|176.42|San Cristóbal
杜加爾德河|Dugald River|澳洲|151.84|Q137943048
瓦贊特|Vazante|巴西|145.7|'''),
 'pb': ('鉛', KT, 'leads', '''辛德薩庫德|Sindesar Khurd|印度|102.06|
坎寧頓|Cannington|澳洲|101.7|Cannington
烏恰林斯克|Uchalinsk|俄羅斯|99.23|
芒特艾薩|Mount Isa Zinc|澳洲|96.7|Mount Isa
紅狗|Red Dog|美國|90.67|Red Dog
扎瓦爾|Zawar|印度|62.56|
佩尼亞斯基托|Peñasquito|墨西哥|53.98|Peñasquito
斯威特沃特|Sweetwater|美國|53.86|Viburnum Trend
聖克里斯托瓦爾|San Cristóbal|玻利維亞|51.88|San Cristóbal
麥克阿瑟河|McArthur River|澳洲|50.4|McArthur River (HYC)'''),
 'al': ('鋁土礦', MT, 'bauxites', '''韋帕|Weipa|澳洲|35.13|Weipa
博凱（SMB-Winning）|SMB-Winning Boké|幾內亞|32.02|Boké–Sangarédi
亨特利|Huntly|澳洲|22.19|Darling Range (Huntly)
桑加雷迪|Sangarédi|幾內亞|14.28|Boké–Sangarédi
博丁頓鋁土礦|Boddington Bauxite|澳洲|13.66|Q889381
博法|Boffa|幾內亞|13.5|
GAC 礦|GAC|幾內亞|11.97|
戈夫|Gove|澳洲|11.57|Gove
特龍貝塔斯（MRN）|MRN|巴西|11.47|Trombetas
帕拉戈米納斯|Paragominas|巴西|10.9|Paragominas'''),
 'fe': ('鐵礦石', MT, 'iron-ores', '''卡拉加斯北區|Serra Norte|巴西|102.8|Carajás
卡拉加斯南區 S11D|Serra Sul S11D|巴西|76.67|
紐曼山|Mt Newman|澳洲|66.99|Mount Whaleback (Pilbara)
金布爾巴|Jimblebar|澳洲|66.8|Q6199152
C 區|Area C|澳洲|58.47|Q4788539
南翼|South Flank|澳洲|56|Q104411133
湯姆普萊斯|Greater Tom Price|澳洲|51.62|Mount Tom Price
國王谷|Kings Valley|澳洲|51.29|Q111330058
揚迪庫吉納|Yandicoogina|澳洲|51.1|Q14935947
聖誕溪|Christmas Creek|澳洲|47.01|Q1084174'''),
 'ni': ('鎳', KT, 'nickels', '''韋達灣|Weda Bay|印尼|516.7|Weda Bay
哈馬黑拉（力勤）|PT Halmahera Persada Lygend|印尼|95.18|Q137943186
塔加尼托|Taganito|菲律賓|70.41|Taganito
索羅瓦科|Sorowako|印尼|64.1|Sorowako
華越鎳鈷|PT Huayue Nickel Cobalt|印尼|42|Morowali (Bahodopi)
安巴托維|Ambatovy|馬達加斯加|40.95|Ambatovy
塞羅馬托索|Cerro Matoso|哥倫比亞|40.8|Cerro Matoso
里奧圖巴|Rio Tuba|菲律賓|39.2|Rio Tuba
十月礦|Oktyabrsky|俄羅斯|36.18|Norilsk–Talnakh
帕卡爾島|Pakal Island|印尼|35.97|'''),
 'li': ('鋰（碳酸鋰當量）', KT, 'lithiums', '''格林布什|Greenbushes|澳洲|210|Greenbushes
阿塔卡馬鹽湖（SQM）|Salar de Atacama|智利|160|Salar de Atacama
沃吉納|Wodgina|澳洲|55.6|Wodgina
阿塔卡馬鹽湖（Albemarle）|Salar de Atacama|智利|52.2|Salar de Atacama
馬里昂山|Mount Marion|澳洲|46.6|
皮爾岡古拉|Pilgangoora|澳洲|44.1|Pilgangoora
察爾汗鹽湖|Chaerhan Lake|中國|27.5|Qarhan Salt Lake
恩貢加朱|Ngungaju|澳洲|26|Pilgangoora
翁布雷穆埃爾托鹽湖|Salar del Hombre Muerto|阿根廷|24|Salar del Hombre Muerto
甲基卡|Jiajika|中國|19.3|Jiajika'''),
 'co': ('鈷', KT, 'cobalts', '''基桑富|Kisanfu|剛果民主共和國|25.5|
Metalkol RTR 尾礦|Metalkol RTR|剛果民主共和國|22.61|Kolwezi
滕凱－豐古魯梅|Tenke Fungurume|剛果民主共和國|22.5|Tenke Fungurume
KOV|KOV|剛果民主共和國|17.74|Kolwezi
馬尚巴東|Mashamba East|剛果民主共和國|13.87|Kolwezi
德茲瓦|Deziwa|剛果民主共和國|7.24|
星星礦|Etoile|剛果民主共和國|6.38|Q14157452
穆坦達|Mutanda|剛果民主共和國|5.78|Mutanda
哈馬黑拉（力勤）|PT Halmahera Persada Lygend|印尼|4.75|Q137943186
龐比|Pumpi|剛果民主共和國|4|Q135304916'''),
 'u': ('鈾', KT, 'uraniums', '''雪茄湖|Cigar Lake|加拿大|7.39|Cigar Lake
麥克阿瑟河|McArthur River|加拿大|6.35|McArthur River (Uranium)
湖山|Husab|納米比亞|4.9|Q16975819
奧林匹克壩|Olympic Dam|澳洲|3.41|Olympic Dam
英凱|Inkai|哈薩克|3.23|Inkai
托爾特庫杜克|Tortkuduk|哈薩克|2.75|Q18574552
羅辛|Rössing|納米比亞|2.67|Rössing
卡拉套|Karatau|哈薩克|2.58|Q16976752
阿克達拉|Akdala|哈薩克|2.49|Q16002293
索梅爾|Somaïr|尼日|2.39|Arlit'''),
 'coal': ('煤', MT, 'coals', '''黑雷|Black Thunder|美國|62.68|Powder River Basin
蓋夫拉|Gevra OC|印度|60|
北羚羊羅謝爾|North Antelope Rochelle|美國|56.25|Q13557497
庫斯蒙達|Kusmunda OC|印度|50|
陝北|Northern Shaanxi|中國|41.34|
桑加塔|Sangatta|印尼|40.9|Sangatta (KPC)
貝烏哈圖夫|Bełchatów|波蘭|40.43|
FTB|FTB|印尼|37.4|
圖圖潘|Tutupan|印尼|36.39|
婆羅洲因多巴拉|Borneo Indobara|印尼|35.03|'''),
 'dia': ('鑽石', CT, 'diamonds', '''朱瓦能|Jwaneng|波札那|11.86|Jwaneng
奧拉帕|Orapa|波札那|9.02|Orapa
卡托卡|Catoca|安哥拉|6.42|Catoca
朱比利|Jubilee|俄羅斯|6.03|
加丘庫|Gahcho Kué|加拿大|5.85|Q5516909
艾卡迪|Ekati|加拿大|4.93|Ekati
博圖奧賓斯克|Botuobinskaya|俄羅斯|4.54|Q16255949
烏達奇內|Udachny|俄羅斯|3.93|Udachnaya
格里布|Vladimir Grib|俄羅斯|3.82|Q4291406'''),
}
DROP = {'ag': '來源原本把土耳其的 Gümüşköy 列為第一（約 1,421 公噸）。這超過 USGS 記錄的波蘭全國產量，土耳其卻不在 USGS 的主要產國名單裡，兩者對不上，所以剔除。',
        'dia': '來源原本把賴索托的 Kao 礦列為第一（1,331 萬克拉）。USGS 記錄賴索托 2024 年全國只產約 70 萬克拉，顯然有誤，所以剔除。'}
raw = open(ROOT + '/js/deposits.js', encoding='utf8').read(); wiki = open(ROOT + '/js/wikidata.js', encoding='utf8').read()
D = {}
for k, (n, u, slug, txt) in MINES.items():
    rows, prev = [], 1e99
    for line in txt.split('\n'):
        zh, en, c, v, ref, *x = line.split('|'); v = float(v); assert v <= prev, line; prev = v
        if ref: assert ('|' + ref + '|' + c + '|') in raw or re.search(r'\|' + re.escape(c) + r'\|.*\|' + ref + r'\n', wiki), ('找不到地圖點', line)
        rows.append([zh, en, c, round(v * u, 2), ref] + x)
    if k not in ('li', 'dia'):
        for r in rows:
            nat = T24[n].get(r[2])
            if nat and r[3] > nat * 1.15: print('超過全國產量：', n, r, nat)
    D[k] = {'n': n, 'u': 'ct' if k == 'dia' else 't', 'y': 2023, 'src': slug, 'rows': rows, **({'drop': DROP[k]} if k in DROP else {})}
mines = {k: [v] for k, v in D.items() if k != 'pb'}; mines['pbzn'].append(D['pb'])
out = '/* 由 tools/build-rankings.py 產生，請勿手改。來源與算法見該檔開頭。 */\nwindow.RANK = {\n c: {\n' + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in C.items()) + ' },\n m: {\n' + ''.join(f'  {k}: {json.dumps(v, ensure_ascii=False)},\n' for k, v in mines.items()) + ' },\n};\n'
open(ROOT + '/js/rankings.js', 'w', encoding='utf8').write(out.replace('.0]', ']').replace('.0,', ',').replace('.0}', '}'))
for k, v in C.items(): print(k, [(e['n'], len(e['rows']), [f'{a} {b:,.0f}' for a, b in e['rows'][:3]], e.get('hidden'), len(e.get('res', []))) for e in v])
