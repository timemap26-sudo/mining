# 礦在哪裡｜世界礦產地圖

https://timemap26-sudo.github.io/mining/

- **地圖**：世界礦床分布，可切換地圖／衛星圖，依礦種與礦床類型篩選，可搜尋。
- **礦產知識**：每種礦特別會在哪裡發現、為什麼、地質學家看什麼線索。
- **成因剖面**：可點選的地殼剖面，說明 28 種礦床類型。
- **潛力預測**：8 類礦床的全球潛力圖，點地圖任一處看那裡可能有什麼；附驗證成績與人工判讀。
- **怎麼找礦**：從選區到鑽探的七個步驟，以及真實的發現故事。

純靜態網站，沒有建置步驟。本機預覽：

```bash
python3 -m http.server 8000
```

| 檔案 | 內容 |
| --- | --- |
| `js/deposits.js` | 精選礦床，一行一筆，用 `\|` 分隔 |
| `js/wikidata.js` | 由 `tools/build-wikidata.mjs` 從 Wikidata（CC0）產生的其他礦山 |
| `js/knowledge.js` | 礦種、礦床類型、探勘步驟、故事 |
| `js/predict.js`、`js/predict-notes.js` | 潛力預測的圖層、查詢與人工判讀 |
| `data/predict.json` | 由 `tools/predict.py` 產生的模型結果 |
| `js/rankings.js`、`js/rank.js` | 各國與礦區產量排名（資料由 `tools/build-rankings.py` 產生，來源寫在檔案開頭） |
| `js/photos.js`、`img/photos/` | 照片與作者、授權資訊 |
| `js/section.js` | 地殼剖面圖 |
| `js/app.js` | 地圖、篩選、頁面切換 |
| `tools/og.html` | 社群預覽圖版型，以 1200×630 截圖成 `img/og.png` |

座標為礦區概略位置，僅供學習。底圖：OpenStreetMap、Esri World Imagery。照片：Wikimedia Commons，各張授權見 `js/photos.js`。預測用地質資料：Hasterok et al. (2022)、Johansson et al. (2018)。地圖元件：Leaflet（BSD-2）。輪廓：Natural Earth。
