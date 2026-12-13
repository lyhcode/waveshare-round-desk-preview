# Waveshare 1.85 吋圓形螢幕桌嵌座

**R39 · v1.0.0**　適用於 Waveshare ESP32-S3-Touch-LCD-1.85。主殼的斜面坐在 Ø54 mm 桌孔上緣，由桌底螺帽夾緊。光面蓋和凹紋蓋共用螺紋，換蓋時可讓主殼留在桌上。

[旋轉查看組裝模型](https://lyhcode.github.io/waveshare-round-desk-preview/#iso) · [桌孔剖面](https://lyhcode.github.io/waveshare-round-desk-preview/#bearing-clamp) · [USB 出線](https://lyhcode.github.io/waveshare-round-desk-preview/#usb-exit) · [下載 v1.0.0](https://github.com/lyhcode/waveshare-round-desk-preview/releases/tag/v1.0.0)

[![R39 安裝於木桌的模擬外觀。螢幕內容為示意](docs/images/assembly.png)](https://lyhcode.github.io/waveshare-round-desk-preview/#iso)

## 從哪裡開始

| 想做的事 | 入口 |
|---|---|
| 直接列印 | 從 [STL](stl/) 取主殼、螺帽及任一款面蓋，共三件。單位為 mm，按 100% 比例切片。 |
| 使用 Creality Print | [Ender-3 V3 KE 切片專案與 ⑤ 號首層設定](printing/README.md) |
| 確認桌孔、零件與組裝方式 | [機構尺寸](docs/mechanical-design.md) · [裝配與維修](docs/assembly.md) |
| 修改參數或重新匯出 | [FreeCAD 組裝檔](cad/R39.FCStd) · [重建巨集](cad/RecomputeMount.FCMacro) · [CAD 操作說明](docs/cad.md) |
| 更新網頁模型 | [預覽產生工具與發佈步驟](docs/viewer.md) |
| 接手下一版 | [開發交接](docs/development.md) · [設計沿革](CHANGELOG.md) |

## 開啟本機預覽

從儲存庫根目錄啟動靜態伺服器。已提交的 R39 頁面可直接使用 Python 3 開啟，所有模型與網頁程式都隨 repo 提供。

```sh
git clone https://github.com/lyhcode/waveshare-round-desk-preview.git
cd waveshare-round-desk-preview
python3 -m http.server 8765 --bind 127.0.0.1
```

開啟 [本機組裝圖](http://127.0.0.1:8765/#iso)。在 **Parts** 切換零件，在 **View** 檢查剖面。需要免伺服器的版本時，可到 Release 下載獨立 HTML。

## 適用範圍

本版以 18 mm 桌板、Ø54 mm 桌孔及 90° USB-C 扁線為基準。玻璃高於桌面 11.8 mm，面蓋外徑 Ø61.64 mm。加工前請核對開發板版本、線材實際彎折位置和桌孔上緣形狀。原廠板件是裝配參考，螢幕內容為展示畫面。

[Waveshare 硬體與機構資料](https://docs.waveshare.com/ESP32-S3-Touch-LCD-1.85/Resources-And-Documents) · [第三方程式授權聲明](THIRD_PARTY_NOTICES.txt)
