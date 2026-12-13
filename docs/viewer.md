# 重建與發佈瀏覽器預覽

現行 Pages 從 `main` 的根目錄提供服務。本頁指令均在儲存庫根目錄執行。預覽使用瀏覽器 WebGL 2，所有網格與前端套件隨專案提供。

## 驗證既有版本

安裝 Python 3.10 或以上版本。原始四個 STL 符合 R39 的 SHA-256 時，產生器會保留該版的高解析度 CAD 網格與剖面。這條路徑只用 Python 標準庫。

```sh
python3 tools/preview-generator/build.py --output build/preview
python3 -m http.server 8765 --bind 127.0.0.1 --directory build/preview
```

開啟[本機組裝圖](http://127.0.0.1:8765/#iso)，確認零件可切換。以 HTTP 提供頁面，瀏覽器才能下載分段資源。

## 改動零件後

依 [FreeCAD 文件](cad.md) 匯出四個二進位 STL，沿用 `stl/` 的檔名、坐標、單位 mm 與列印朝向。產生器偵測到任一個檔案有變化時，會重新製作四個零件的裝配網格及剖面。使用 `--rebuild-mesh` 可強制跑完整流程，例如發布前驗證環境。以下兩種方式擇一。

**使用 uv**

```sh
uv run tools/preview-generator/build.py --stl-dir stl --rebuild-mesh --output build/from-stl
python3 -m http.server 8765 --bind 127.0.0.1 --directory build/from-stl
```

**使用 Python 虛擬環境**（以下為 macOS／Linux 指令）

```sh
python3 -m venv build/preview-venv
build/preview-venv/bin/python -m pip install 'numpy>=1.26,<3' 'manifold3d==4.0.0'
build/preview-venv/bin/python tools/preview-generator/build.py --rebuild-mesh --output build/from-stl
python3 -m http.server 8765 --bind 127.0.0.1 --directory build/from-stl
```

若 CAD 匯出在另一個工作目錄，將 `--stl-dir` 指向該目錄。每個零件應為單一封閉實體且最低點在 Z=0。為使接手者能重現更新，發佈時也要將對應的 CAD 與四個 STL 納入版本管理。

## 視角與註記

| 檢查位置 | 驗收方式 |
|---|---|
| [組裝](http://127.0.0.1:8765/#iso) | 切換光面蓋、凹紋蓋及桌板，看面蓋正面是否朝上。 |
| [按鍵](http://127.0.0.1:8765/#buttons) | 預設卸蓋。切換剖面與任一款蓋，檢查主殼導孔及外蓋完整側壁。 |
| [USB](http://127.0.0.1:8765/#usb-exit) · [走線環](http://127.0.0.1:8765/#guide) | 檢查軟排、缺口及桌孔邊緣的位置。 |
| [夾持剖面](http://127.0.0.1:8765/#bearing-clamp) | 切換桌板厚度，檢查螺帽與桌底接觸面。 |
| View 選單 | 檢查螺帽、主殼內壁、玻璃邊緣及各款蓋的特寫，並在窄螢幕測試零件開關。 |

`sections.py` 把主殼下移 30.5 mm，將兩款蓋繞 X 軸翻轉 180° 後上移 12.4 mm，將螺帽繞 X 軸翻轉 180° 後下移 18 mm。瀏覽器再依桌面基準與螺距套用裝配位移和螺帽角度。曲面外觀可能隨 STL 三角網格密度略有差異。

重建涵蓋可列印零件在裝配、玻璃、主殼截面、USB、按鍵、承壓斜面及螺帽剖面中的網格。下列資料需要設計者同步維護。

- 開發板、螢幕、排線、桌板、螺絲及起子的參考幾何沿用 R39。若這些元件移位，需同步更新相關參考資料與所有受影響的剖面。
- 更改尺寸、按鍵位置、螺距或裝配基準後，核對 `sections.py` 的坐標轉換、裁切區域、`viewer/viewer.js` 的鏡頭和標線，以及 `viewer/index.html.in` 的版本與尺寸。牙形參考線、量測數字和螢幕示意圖來自 R39，需依新 CAD 修訂。實際間隙以 FreeCAD 組裝檢驗為準。

## 發佈

先在獨立輸出目錄驗證。若只是改動網頁，採用第一節的標準庫建置。下例示範更新 STL 後，將驗證過的流程套用到根目錄。請先結束本機伺服器或另開終端機。

```sh
uv run tools/preview-generator/build.py --rebuild-mesh --publish
git status --short
git diff --stat
```

`--publish` 先寫入雜湊檔名的資源，再替換本機的 `index.html`。檢查異動後，把需要的來源檔、更新的模型、`index.html` 和新資源一起提交。變更合併至 `main` 後，從 [GitHub Pages](https://lyhcode.github.io/waveshare-round-desk-preview/#iso) 複驗。

## 檔案關係

- `viewer/index.html.in`、`viewer/loader.js` 與 `viewer/viewer.js` 是可編輯的入口、下載器與互動程式。模板中的 `{{LOADER}}`、`{{MANIFEST}}` 及 `window.buttonChannels` 由產生器填入。
- `viewer/r39.json` 記錄參考版本的資源清單與 STL 指紋。`viewer/button-channels.json.gz` 存放原始按鍵剖面。保留該清單及其引用的根目錄 `assets/` 檔案，以便重新建置。
- `tools/preview-generator/build.py` 產生每個檔案的 SHA-256 短雜湊，超過 1 MiB 的資料會切成數段。伺服器要將 `.bin` 當作一般二進位資料供應，讓瀏覽器執行 gzip 解壓縮。前端第三方套件見[授權資訊](../THIRD_PARTY_NOTICES.txt)。
