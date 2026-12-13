# R39 開發交接

## 取得可重現的起點

使用 Git clone 可取得 CAD、STL、3MF、預覽參考網格及建置工具。重現 v1.0.0 時可在獨立目錄執行下列指令。

```sh
git clone --branch v1.0.0 --depth 1 https://github.com/lyhcode/waveshare-round-desk-preview.git r39
cd r39
git switch -c work/next-mount
python3 printing/verify.py
python3 tools/preview-generator/build.py --output build/preview
python3 -m http.server 8765 --bind 127.0.0.1 --directory build/preview
```

用支援 WebGL 2 的瀏覽器開啟 [本機預覽](http://127.0.0.1:8765/#iso)。上述檢查與基準網頁建置只需 Python 3.10 以上。需要修改機構時，依 [CAD 說明](cad.md) 安裝 FreeCAD 及匯出工具依賴。離開本機伺服器可按 Ctrl+C。

## 修改一個零件

以主殼頂針孔為例。先從 `cad/R39.FCStd` 另存工作副本，在 `ButtonAccess` 修改 `GuideDiameter`，重算後檢查兩條通道與實際按帽是否對正。兩款面蓋裝上時都應遮住導孔。將工作副本保存在 `build/next.FCStd` 後，可先把完整輸出寫入隔離目錄。

```sh
uv run tools/export_stl.py --input build/next.FCStd --output build/stl
uv run tools/preview-generator/build.py --stl-dir build/stl --rebuild-mesh --output build/next-preview
python3 -m http.server 8766 --bind 127.0.0.1 --directory build/next-preview
```

從 [新模型的按鍵剖面](http://127.0.0.1:8766/#buttons-section) 開始核對。若改了板件、裝配座標、尺寸標註或線材路徑，依 [預覽文件](viewer.md) 同步處理參考資料。網頁量測值以 CAD 為準。

## 提交前的檢查

1. **工程檔**。用 FreeCAD 重新開啟儲存後的檔案，檢查可見物件及特徵錯誤。用桌孔上緣、桌底、玻璃和 USB 彎折作裝配基準。核對三個螺絲座、底部起子通道、兩個按鍵孔和排線側入口。
2. **列印檔**。確認四個 STL 都為單一封閉實體、以 mm 表示且最低點在 Z=0。更新相應 3MF 的模型，按 [切片說明](../printing/README.md) 重切。調整外形時，需重新確認首層沉積量、螺距及零件高度的驗收值。
3. **預覽**。在獨立目錄驗證通過後，才把確認的 CAD、網格及專案移入對應目錄。依 [發佈步驟](viewer.md) 更新根目錄。保留 `viewer/r39.json` 指向的基準資料。核對 `git status --short`、新產物與設計紀錄。
4. **發行**。更新 [CHANGELOG](../CHANGELOG.md)、README 及適用的尺寸和截圖。用乾淨 clone 重跑測試，確認根目錄頁面與新的 Pages 部署一致。從驗證過的 commit 建立版本標籤。

## 製作發行附件

在根目錄執行，輸出位於 `build/release/`。工具從已建置的網頁將程式和模型內嵌至單一 HTML，另打包 CAD、STL、3MF，並列出 SHA-256 校驗碼。下例固定以 R39 為基準。

```sh
python3 tools/preview-generator/build.py --output build/preview
python3 tools/package_release.py --site build/preview --revision R39
```

下載者可從附件所在目錄執行 `shasum -a 256 -c SHA256SUMS.txt` 核對整套檔案。單獨下載一個附件時，將其 SHA-256 與清單對應列相比即可。
