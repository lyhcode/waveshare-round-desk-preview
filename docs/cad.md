# R39 參數化建模與 STL 匯出

以 [R39.FCStd](../cad/R39.FCStd) 為設計來源。檔案內含開發板、USB 彎頭、扁線、螺絲和桌板的裝配參考。四個可列印的實體各自獨立，組裝時從兩款面蓋中選一款。

## 在 FreeCAD 修改

1. 以 FreeCAD 開啟 `cad/R39.FCStd`，另存工作副本。驗證環境為 FreeCAD 0.20.2。
2. 在「檢視 → 面板」開啟 Python 主控台。用下表的物件名稱調整資料頁籤，或依範例直接輸入。長度單位為 mm。
3. 重新計算，再從「巨集 → 巨集」執行 [RecomputeMount.FCMacro](../cad/RecomputeMount.FCMacro)。巨集使用當前文件，執行前請確認工作副本已啟用。若調整主殼壁厚、螺紋或螺絲座，先將巨集副本開頭的 `FULL_MANUFACTURING_REBUILD` 改為 `True`，重建全部加工特徵。這項運算可能需數分鐘。
4. 檢查實體及裝配間隙，儲存文件。匯出工具讀取最後儲存的幾何。

| 物件與欄位 | R39 設定 | 說明 |
|---|---:|---|
| `UniversalMount.PanelThickness` | 18 | 桌板厚度，12–18 mm 範圍用於調整裝配位置 |
| `TaperSeat.CutoutDiameter` | 54 | 桌孔直徑與承壓斜面 |
| `UniversalMount.GlassAboveDesk` | 11.80 | 桌面至玻璃頂面 |
| `UniversalMount.BezelOverallHeight` | 12.50 | 兩款面蓋的總高 |
| `UsbMouthTool.OpeningHeight` | 18 | USB 側窗高度 |
| `ButtonAccess.GuideDiameter`、`GuideChamfer` | 1.30、0.22 | 卸下面蓋後可用的兩個主殼導孔 |
| `SideGuideStock.MouthGap`、`PocketDepth` | 1.35、1.80 | 扁線側入口淨寬及矩形孔深 |
| `BezelFinish.NutEdgeChamfer` | 1.00 | 螺帽兩面外緣倒角 |

例如，在工作副本中驗證按鍵孔徑的參數連動。改回 1.30 後可回到發行尺寸。

```python
doc = App.ActiveDocument
doc.ButtonAccess.GuideDiameter = 1.40
doc.recompute()
print(doc.R38ServiceHousing.Shape.Volume)
```

## 匯出四件 STL

在儲存庫根目錄執行。需要 uv 和 Python 3.11–3.13，首次執行時 uv 會依工具內的版本宣告安裝相依套件。第一行使用發行檔，第二行示範以工作副本匯出至指定目錄。

```sh
uv run tools/export_stl.py
uv run tools/export_stl.py --input cad/MyMount.FCStd --output build/my-stl
```

預設輸出在 `build/stl/`。工具檢查每個 CAD 成品為一個有效實體，再以 Open CASCADE 7.9 匯出、重讀並檢查單一封閉網格。參數改動後若需更新正式 STL，先在切片預覽檢查首層與牙形，再將核准的輸出複製到 `stl/`。網格細分會因幾何核心版本而異。

| 成品物件 | STL | 貼床面 | R39 高度 |
|---|---|---|---:|
| `R38ServiceHousing` | Main-Housing.stl | 桌底端 | 41.30 |
| `R33SmoothBezel` | Smooth-Bezel.stl | 正面 | 12.50 |
| `R33GripBezel` | Fluted-Bezel.stl | 正面 | 12.50 |
| `ClampNut` | Underside-Locknut.stl | 原裝配上表面 | 9.00 |

物件名稱中的版本號代表該特徵首次建立時的名稱。R39 主殼用有導孔的 `R38ServiceHousing`。兩款面蓋都採完整側壁。螺帽移除裝配的旋轉與位移後，原生實體與 R31 相同。

## 在 Linux 驗證重建

匯出已儲存的 STL 可以單獨使用上述 uv 指令。若要執行 FreeCAD 原生巨集並檢查四個成品的重建結果，可在 Debian 12 安裝 `freecad-python3` 後使用系統 Python。

```sh
PYTHONPATH=/usr/lib/freecad/lib:/usr/share/freecad/Mod python3 tools/rebuild_cad.py
```

也可以從儲存庫根目錄使用 Docker。以下指令把原檔以唯讀方式掛載。驗算僅在記憶體中進行，保留原有圖層顯示和配色。

```sh
docker run --rm -v "$PWD:/project:ro" -w /project \
  -e PYTHONPATH=/usr/lib/freecad/lib:/usr/share/freecad/Mod \
  debian:bookworm-slim sh -ec '
    apt-get update
    apt-get install -y --no-install-recommends freecad-python3
    python3 tools/rebuild_cad.py
  '
```

可在 `tools/rebuild_cad.py` 後加 `--input cad/MyMount.FCStd` 指定工作副本，或加 `--full` 驗證深層加工特徵。檢查程式會在實體失效或多實體時停止。變更尺寸後仍須核對配合公差、USB 扁線路徑與工具可達性。
