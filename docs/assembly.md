# 裝配與維修

一套需要三件印件和三支 M2 × 5 mm 螺絲。先在桌外試裝，再鎖入桌板。

| 印件 | 數量 | 用途 |
|---|---:|---|
| [Main-Housing](../stl/Main-Housing.stl) | 1 | 固定板件、支承桌孔並引導排線 |
| [Underside-Locknut](../stl/Underside-Locknut.stl) | 1 | 從桌底夾緊 |
| [Smooth-Bezel](../stl/Smooth-Bezel.stl) 或 [Fluted-Bezel](../stl/Fluted-Bezel.stl) | 擇一 | 光面或凹紋面蓋 |

另備 Waveshare ESP32-S3-Touch-LCD-1.85、對應的 90° USB-C 扁線、符合螺絲頭的直身起子。安裝前先斷開電源。

1. **空殼試配**。清除支撐、毛邊及螺紋內的拉絲。確認主殼下段可穿過桌孔，兩組螺紋均可徒手順暢旋入。檢查孔口是否平整。
2. **安裝開發板**。將 USB-C 朝向主殼出線窗，沿軸線放入模組，留意 USB 兩側的 4-pin 接頭。確認三根銅柱都已坐入固定座，再從下方交替鎖入三支 M2 螺絲。
3. **整理排線**。插入彎頭，將扁線沿走線環的側縫滑入，保留自然彎折空間。先將自由端穿過桌孔和螺帽，確認排線不會夾在螺牙或承壓面。
4. **鎖住主殼**。扶住主殼，讓斜面坐在孔口，從桌底旋緊螺帽。逐步檢查排線和接頭是否被桌板推動。主殼應能在面蓋取下時獨立固定。
5. **裝上面蓋**。旋至面蓋接觸主殼止擋，檢查玻璃外圈、面蓋與桌面間隙。通電後測試顯示、邊緣觸控與 USB 連線。若旋蓋時玻璃或板件移動，先拆下檢查定位。

## 操作 RST 與 BOOT

旋下面蓋即可露出兩個導孔。下圖左側的 RST 靠近 USB。將約 Ø0.7–0.8 mm 的鈍頭直針沿各孔水平送入，輕按後取出。兩孔方向隨圓形外殼改變，各自朝向按帽。操作後旋回面蓋。

![左圖卸蓋露出 RST 和 BOOT，右圖是裝蓋後的水平剖面](images/button-access.png)

[按鍵實體位置](https://lyhcode.github.io/waveshare-round-desk-preview/#buttons) · [按鍵水平剖面](https://lyhcode.github.io/waveshare-round-desk-preview/#buttons-section) · [機構尺寸與試配依據](mechanical-design.md)
