# Temperature & Descent Calculator — 温度与下降计算器

**Version 1.4.8 · Live apps:** [rack.228311.xyz:49173](https://rack.228311.xyz:49173/) · [tool.228311.xyz:49173](https://tool.228311.xyz:49173/)

> [!CAUTION]
> This is a planning and educational tool, not approved navigation equipment. Always follow the current procedure, applicable authority guidance, aircraft and operator limitations, chart notes, and ATC instructions. Independently verify every operational value before use.
>
> 本工具仅供飞行计划和学习参考，不能替代正式航图、法规、运行人程序、机组判断或空中交通管制指令。使用前请独立核实每一个运行数值。

The app has two modes, switched at the top of the page: **Cold correction** (低温修正) and **Hot VSI** (高温垂直速度). It is a pure static web app — no backend, no database, no API key — and it works offline after one successful online load.

本工具顶部有两个模式切换：**Cold correction（低温修正）**和 **Hot VSI（高温垂直速度）**。它是一个纯静态网页应用，无后端、无数据库、无需 API 密钥，首次联网加载成功后即可离线使用。

---

## 中文

### 简介

- **低温模式**：输入机场温度、机场标高、当地 QNH、指示空速、风向与跑道的夹角和风速、下滑角和程序各点的发布高度，按 FAA/ICAO 低温修正表计算应加的高度修正，并比较 FAF 至 DA/MDA 之间所选下滑角的标称下降剖面与低温条件下实际几何下降剖面的差异。地速不再输入，由 IAS、QNH 和风算出。
- **高温模式**：不做高度修正。输入外界气温、机场标高、当地 QNH、指示空速、风向与跑道的夹角和风速、下滑角，输出在几何下滑道和无气压式垂直导航（baro-VNAV）的 FMC 下滑道上各自的指示垂直速度，并给出地速、真空速、真下降率和真下滑角。
- 两个模式都有 **Load example（加载示例）**和 **Reset（重置）**：重置后可立即开始下一次计算，低温页恢复为空的初始高度行，高温页将 QNH 恢复为 1013 hPa、下滑角恢复为 3.0°。

### 低温模式：功能与使用

必填项以琥珀色框标出：机场温度、机场标高，以及至少一行程序高度——只这几项就能算温度修正。IAS、风向夹角、风速、QNH 和 FAF 只在做最后航段剖面/VSI 时才需要。只修正 DA/MDA 时不需要填 FAF（例如无低温修正阈值的机场雷达引导、非目视气象条件时只修正 DA），也不需要 IAS；FAF 与 DA/MDA 都填时才做最后航段剖面和 VSI 分析。DA/MDA 行也接受旧标签 MAP 或 “Missed approach point”。

1. 输入机场温度的绝对值，例如 −18°C 输入 `18`，工具会自动加上负号。温度范围 0°C 至 −50°C。
2. 输入机场标高（英尺 MSL，−1,500 至 15,000 英尺）。
3. 输入 QNH（900–1,100 hPa，默认 1013）、IAS（1–600 节），以及风向与跑道的夹角（0–180°，0° 为正顶风、90° 为纯侧风、180° 为正顺风）和风速（0–200 节）。顶风分量由页面按 风速 × cos(夹角) 算出。
4. 下滑角从下拉菜单选，默认 3.0°，2.8° 至 3.5°、每档 0.1°。
5. 输入程序各点的发布高度。初始行包括 IAF、IF、FAF、Step-down Fix、DA/MDA、GA ALT、Holding、MSA；可添加、删除、改名和拖动排序。输入高度即激活该点，清空即完全排除该点。
6. 结果实时显示，无需按计算按钮。

结果包括每一点的机场上高、修正量和应飞的修正指示高度，以及最后航段的标准垂直速度、低温几何下降率和座舱 VSI 指示估计值，并附下降剖面图。

### 高温模式：功能与使用

输入范围：OAT −50 至 50°C（输入数值后点 +/− 切换正负，零下也可以查垂直速度）；机场标高 −1,500 至 15,000 英尺；QNH 900–1,100 hPa（默认 1013）；IAS 1–600 节；风向与跑道的夹角 0–180° 和风速 0–200 节（顶风分量由页面按 风速 × cos(夹角) 算出，夹角小于 90° 为顶风、大于 90° 为顺风）；下滑角 0.5–6°（默认 3.0°，以 0.1° 为步长）。

1. 输入 OAT、机场标高、QNH、IAS、风向夹角和风速、下滑角。
2. 结果实时显示。地速是输出，不是输入。

示例（与应用内示例一致）：OAT 35°C、机场标高 5,000 英尺、IAS 140 节、风速 10 节、夹角 0°（即顶风 10 节）、QNH 1013 hPa、下滑角 3.0°，得到 TAS 159 节、地速 149 节、标称下降率 789 英尺/分钟；几何下滑道指示垂直速度 713 英尺/分钟；FMC 下滑道指示垂直速度 789 英尺/分钟、真下降率 874 英尺/分钟、真下滑角 3.32°。

### 计算说明（中文）

**低温**：高度修正通过 FAA/ICAO 低温修正表双线性插值得到。低于 200 英尺的高度按首行比例折算；高于机场标高 5,000 英尺的部分按最后一区间线性外推（FAA 允许的可选外推方法），并在计算说明中标明。地速由 IAS 算出：先用当地 QNH 和机场标高求站压比，再结合实际 OAT 求密度比，TAS = IAS / √密度比，再用地速 = TAS − 顶风分量（顶风分量 = 风速 × cos(风向与跑道的夹角)，顺风为负的顶风分量）。最后航段用 FAF 与 DA/MDA 的发布高度差和所选下滑角的正切推导标称水平距离，再用两端的低温误差比较标称剖面与真实高度差；VSI 指示估计用同一表格得到的 FAF–DA/MDA 层厚比把几何垂直速度换算回气压垂直速度。

**高温**：机场 ISA 温度 = 15 − 1.98 × 标高（千英尺）°C；温度比 = (OAT + 273.15) / (机场 ISA + 273.15)。站压比 = (QNH / 1013.25) × ISA 气压公式在该标高的比值；密度比 = 站压比 × (288.15 / (OAT + 273.15))；TAS = IAS / √密度比；地速 = TAS − 顶风分量（顶风分量 = 风速 × cos(夹角））；标称垂直速度 = 地速 × tan(下滑角)。几何下滑道：指示垂直速度 = 标称值 / 温度比。无 baro-VNAV 的 FMC 下滑道：指示垂直速度按定义就是标称值（因为该下滑道在气压高度上就是输入的角度），真下降率 = 标称值 × 温度比，真下滑角 = atan(tan(下滑角) × 温度比)。TAS 采用低速密度近似，忽略压缩性和仪表/位置误差，仅为计划估算；VSI 指示还受真实温度廓线、静压系统和 ADC 校准、仪表滞后影响。高温页不做高度修正——热空气中真高高于指示高度，温度不会减小障碍物余度。

### 离线、更新与手机版式

- 首次联网加载成功后，Service Worker 会缓存应用文件，之后可离线打开。在 iPhone/iPad 上用 Safari 打开网站，点分享后选择“添加到主屏幕”，先联网加载一次再离线使用。
- 日/夜切换按钮右侧的 ↻ 按钮就是 **Update（更新）按钮**：点它会检查新的 Service Worker，有新版本时激活并重新加载到新版本；已是最新时显示 Up to date，不清除缓存、不重新加载；离线时提示需要联网，不会破坏离线副本。`sw.js` 本身始终以 no-cache 方式提供，避免新版本被旧缓存挡住。
- 手机上不再是上下分屏：整个页面按正常顺序向下滚动，第 1、2 节（条件与程序高度）完整显示在上部，第 3 节结果在下方，滚动页面即可看到，无需在输入面板内上下滚动。
- v1.3.2 内部优化（无功能变化）：Cold 与 Hot 共用同一套大气/TAS/地速计算（`aeroConditions`），风速校验与风向短语也只写一份；手机样式不再在真机与模拟器里各抄一遍，统一挂在 `html.phone-layout` 上；窗口缩放重绘经 `requestAnimationFrame` 节流，分屏拖动不再反复重排。所有算例输出与之前逐项核对一致。
- v1.3.3 修复 iOS Safari 表单恢复串值：所有输入框都带唯一 `name` 和 `autocomplete="off"`（程序高度行每行固定名字），页面重载后 Safari 按名字恢复，不再把程序高度塞进 Hot 页的字段。顺带：点已有值的输入框会自动全选，直接打字即可覆盖，不用先删。
- v1.3.4 手机版式与配色：程序高度在手机上改成两条一行（四列），名称框缩到刚好显示最长的 "Step-down Fix"，整段高度减半；拖动排序适配两列网格。配色换成暖色系——深棕黑底、奶油字、余烬橙主色配琥珀辅色（日间为暖纸色），必填黄框保持不变以免和主色混淆。另加调色盘：白天/夜晚各 10 套配色方案（顶栏调色盘图标点开切换），两边各自记住选择，图表颜色跟随方案。
- v1.3.5 程序高度名称改为固定文字不可修改（有人把高度填进名称框）：只有右边高度框能输入，点名称会聚焦到对应高度框；新增行自动命名 Fix 1、Fix 2…。配色白天夜晚再各加 5 套大网站风格（Chrome、Facebook、X、Instagram、YouTube），共各 15 套。
- v1.3.6 默认程序高度行去掉删除按钮（防误碰删掉必要项目），只有手动添加的 Fix 行可删除；顶栏 logo 换成沿虚线下滑道下降的小飞机，favicon 同步更新。
- v1.3.7 单位开关与整数输入：风速旁加 m/s ↔ 节、修正海压旁加 hPa ↔ inHg、温度旁加 °C ↔ °F 开关（默认 m/s、hPa、°C，同类字段同步切换、选择会被记住，已有值自动换算显示，计算结果不变）。除下滑角保留一位小数、inHg 保留两位小数外，所有输入框只收整数，误输小数自动四舍五入取整。
- v1.3.8 单位开关改为双段显示（两个单位都展示，选中的加深加粗突出）；inHg 模式下输入 2992 自动按 29.92 理解。
- v1.3.9 Cold 温度取消自动变负数，改为输入框前 +/− 开关（默认负数），与 Hot 页一致。
- v1.4.0 修正海压按首位数字自动识别单位（9/1 开头按 hPa，2/3 开头按 inHg，开关同步切换）；温度每次打开默认 °C；正负号开关带颜色（负蓝、正红）提醒注意符号。风速、修正海压同样每次打开回到默认（m/s、hPa），单位选择不跨次记住。
- v1.4.1 风向风速默认 0（必填框保留，清空后自动恢复显示 0，不留空）；inHg 始终显示四位数字（29.90 不省略末尾 0）。
- v1.4.2 风向夹角超出 0–180° 时输入当下就标红框并显示错误，不用等点计算；改回范围内红框和错误立即消失（Cold、Hot 两页一致）。只填 DA/MDA 也能算修正（不再强制填 FAF，IAS/风向/风速/QNH 也都不强制、不拦计算，琥珀必填框只剩温度、标高和程序高度行），此时只出修正表；FAF 与 DA/MDA 都填才出最后航段剖面和 VSI。修复手机端结果区排版：线形图高度会越滚越高、把整排卡片撑得老长（画布高度反馈放大），现在卡片按内容定高、线形图固定高度。输入限制补全：温度、标高、IAS 上限、风速超出范围也和夹角一样输入当下标红框+提示；QNH、Hot 下滑角、程序高度低于机场标高在失焦时标红（输入过程会经过无效中间值，不适合实时报）；程序高度加 22,000 ft 上限防多打一个零（覆盖拉萨 MSA 最高扇区 21,700 ft、西宁 16,732 ft）；IAS 上限由 600 收紧到 250 kt、风速上限由 200 kt（103 m/s）收紧到 100 kt（51 m/s），按实际运行取值、超了基本是输错；程序高度行最多 12 行（标准 8 行 + 最多加 4 个 Fix），到顶 Add 按钮变灰；打印按钮图标由 ↗ 换成打印机图标（↗ 容易被当成分享/外链）；计算报错时清掉上一次的结果，不再让旧数值挂在错误提示下面（例如风速把 m/s 当 kt 填、地速算成负数时）；手机双列布局下拖拽排序改按被拖行的中心判定插入位置，右列的行不用再拖到很靠左才能移动。
- v1.4.3 只填 DA/MDA 时，只要填了 IAS，结果下方加一条精简下降率：GS + Standard VS + Target VSI（低温下保持真实下滑道时 VSI 应指示的值，突出显示）。下降率本来就不依赖程序高度，Target VSI 与 FAF+DA 剖面模式同条件算出的值完全一致；没填 IAS 时仍只出修正表。
- v1.4.4 机场标高也加 +/− 正负开关（Cold、Hot 两页，默认正，海平面以下机场点 −），与温度同一套显式符号；Load example 和 Reset 都回到正号。正负开关不再用红/蓝区分（避免色盲歧义），统一跟随页面配色，符号本身即状态。
- v1.4.5 IAS 与机场标高交换位置（Cold、Hot 两页）：第一行温度/IAS/QNH，第二行标高/风向夹角/风速；标高列拉宽（四位数完整显示）、夹角列缩短，标签相应缩写为 IAS / Wind angle。
- v1.4.8 修复 iOS Safari 更新卡死：页面导航改网络优先（在线必拿新版、离线回退缓存）、安装缓存改逐个容错、更新按钮先 no-store 拉 sw.js 破 Safari 的 HTTP 缓存，服务器有新版但 worker 没更新时自动重置 worker 与缓存再刷新。
- v1.4.7 入口标高与实时结果（iPad 横屏实测反馈 8 条）：新增跑道入口标高输入（带 +/−、不填默认等于机场标高），DA/MDA 修正按入口标高为基准、其他点按机场标高——机场标高是着陆区最高点，DA 相对入口，入口低时 DA 距机场标高可能小于 200 英尺、修正被压小；距基准小于 200 英尺的行单独红字报错、其他行照常，入口高于机场标高也报错。去掉行开关（填了=开、空着=关）和 Calculate 按钮（输入后实时出结果、不自动滚动，Hot 页同样）；不填 IAS 也出修正表（剖面/VSI 才需要 IAS+QNH）；°C/°F 开关与温度数字拉开防误触；结果字号放大；结果可按输入顺序/高度排序；新增 Exact 列（不取整），Result 改 Result ↑（向上取整）。条件区横屏/手机改两列。示例换成兰州 ZLLL ILS 36R −20°C（机场 6,388、入口 6,329、DA 6,529）。
- v1.4.6 修复 iPad 横屏温度和 QNH 显示不全：横屏时左右分栏、输入区只有约 500px 宽，三列条件框按桌面尺寸排版把数字框挤到只剩一两位（QNH 1013 只显示「1」）；左右分栏时（>1000px）条件区改紧凑尺寸（字号 17px、正负/单位开关缩小、列间距收窄），两位温度和四位 QNH 都完整显示，左右分栏保留，竖屏与手机版不变。

### 本地运行

无需构建步骤或安装依赖，应用就是 `dist/` 中的纯 HTML、CSS 和 JavaScript。

```sh
python3 -m http.server 4173 --directory dist
```

然后打开 <http://127.0.0.1:4173/>。不建议直接双击打开 `index.html`，因为浏览器要求 HTTP/HTTPS 来源才能使用 Service Worker 和离线缓存。

---

## English

### Overview

- **Cold correction:** enter airport temperature, airport elevation, local QNH, IAS, wind angle to the runway and wind speed, glide slope angle, and published procedure altitudes. The app interpolates the FAA/ICAO cold-temperature error table, gives the correction and corrected indicated altitude for each active point, and compares the nominal FAF-to-DA/MDA profile at the selected glide slope angle with the shallower geometric path that results when uncompensated barometric altitudes are flown in cold air. Groundspeed is derived from IAS, QNH, and wind, not entered.
- **Hot VSI:** no altitude correction is applied. Enter OAT, airport elevation, local QNH, IAS, wind angle to the runway and wind speed, and glide slope angle. The app outputs the indicated vertical speed on a geometrical glide path and on the FMC-calculated path without baro-VNAV, plus groundspeed, TAS, true rate, and true angle.
- Both pages have **Load example** and **Reset**: resetting starts a fresh calculation immediately — the Cold page resets to empty initial altitude rows, the Hot page resets QNH to 1013 hPa and the angle to 3.0°.

### Cold mode: features and use

Mandatory inputs are marked with an amber ring: airport temperature, airport elevation, and at least one procedure-altitude row — those alone calculate the correction. IAS, wind angle, wind speed, QNH and FAF are only needed for the final-segment profile/VSI. Correcting DA/MDA on its own needs no FAF altitude (e.g. radar vectoring in non-VMC at an airport with no cold-temperature restriction threshold, where only the DA is corrected) and no IAS; the final-segment profile and VSI analysis runs only when both FAF and DA/MDA are entered. The DA/MDA row also accepts the older labels MAP or “Missed approach point”.

1. Enter the positive magnitude of the below-zero airport temperature. For example, enter `18` for −18°C; the app adds the minus sign automatically. Range 0°C to −50°C.
2. Enter airport elevation in feet MSL (−1,500 to 15,000 ft).
3. Enter QNH (900–1,100 hPa, default 1013), IAS (1–600 kt), and the wind angle to the runway (0–180°, 0° = headwind, 90° = crosswind, 180° = tailwind) and wind speed (0–200 kt). The headwind component is calculated as wind speed × cos(angle).
4. Pick the glide slope angle from the dropdown: default 3.0°, from 2.8° to 3.5° in 0.1° steps.
5. Enter published procedure altitudes. Initial rows are IAF, IF, FAF, Step-down Fix, DA/MDA, GA ALT, Holding, and MSA; rows can be added, deleted, renamed, and drag-reordered. A row switches on when it contains an altitude and switches off completely when cleared.
6. Select **Calculate corrections**.

Results show, for each active point, height above airport elevation, correction to add, and corrected indicated altitude to fly, plus the final-segment standard vertical speed, cold geometric descent rate, estimated cold cockpit VSI indication, and a descent-profile chart.

### Hot mode: features and use

Input ranges: OAT −50 to 50°C (type the number, then tap +/− for a below-zero OAT — useful for checking vertical speed in cold air too); airport elevation −1,500 to 15,000 ft; QNH 900–1,100 hPa (default 1013); IAS 1–600 kt; wind angle to the runway 0–180° and wind speed 0–200 kt (the headwind component is calculated as speed × cos(angle); an angle under 90° is a headwind, over 90° a tailwind); glide slope angle 0.5–6° (default 3.0°, in 0.1° steps).

1. Enter OAT, airport elevation, QNH, IAS, wind angle and speed, and glide slope angle.
2. Select **Calculate**. Groundspeed is an output, not an input.

Worked example (the app's built-in example): OAT 35°C, elevation 5,000 ft, IAS 140 kt, wind 10 kt at 0° to the runway (headwind 10 kt), QNH 1013 hPa, angle 3.0° gives TAS 159 kt, groundspeed 149 kt, nominal rate 789 fpm; geometrical-path indicated VSI 713 fpm; FMC-path indicated VSI 789 fpm, true rate 874 fpm, true angle 3.32°.

### Calculation notes (English)

**Cold:** altitude corrections are obtained by bilinear interpolation across temperature and height in the FAA/ICAO cold-temperature correction table. Heights below 200 ft are scaled from the first table row. Values above 5,000 ft above airport elevation use a linear extension of the final table interval and are identified in the result note. Groundspeed is derived from IAS: density ratio comes from the station pressure ratio (QNH / 1013.25 × the ISA pressure ratio at the airport elevation) and the actual OAT; TAS = IAS / √density ratio, then groundspeed = TAS − headwind component, where the headwind component = wind speed × cos(wind angle to the runway) (a tailwind is a negative headwind component). For final-segment analysis, the app finds the active FAF and DA/MDA rows, uses their published altitude difference and tan(selected glide slope angle) to derive the nominal horizontal distance, applies the cold-temperature error at each end of the segment, and compares the resulting true-height difference with the nominal profile. The VSI value converts geometric vertical speed back to an estimated pressure-derived VSI indication using the table-derived FAF–DA/MDA layer-thickness ratio.

**Hot:** ISA temperature at the airport = 15 − 1.98 × elevation/1000 °C; temperature ratio = (OAT + 273.15) / (ISA at airport + 273.15). Station pressure ratio = (QNH / 1013.25) × the ISA pressure ratio at that elevation; density ratio = station pressure ratio × (288.15 / (OAT + 273.15)); TAS = IAS / √density ratio; groundspeed = TAS − headwind component (headwind = wind speed × cos(angle)); nominal VS = groundspeed × tan(glide slope angle). Geometrical path: indicated VS = nominal / ratio. FMC path without baro-VNAV: indicated VS = nominal, because the FMC path is at the entered angle in barometric altitude by definition; its true rate = nominal × ratio, and its true angle = atan(tan(angle) × ratio). TAS uses a low-speed density approximation, ignoring compressibility and instrument/position error, so it is a planning estimate, not a flight-manual value; VSI indication also depends on the real temperature profile through the layer, static-system and ADC calibration, and instrument lag. No altitude correction is applied on the Hot page — in hot air true altitude is higher than indicated, so obstacle clearance is not reduced by temperature.

### Offline use, updates, and phone layout

- The site is a progressive web app. After the service worker finishes caching the app files, it can reopen without an internet connection. On iPhone or iPad, open the site in Safari, tap **Share**, and select **Add to Home Screen**. Load the site online once before relying on its offline copy.
- The ↻ button to the right of the Day/Night toggle is the **Update button**: tap it to check for a new service worker. If one exists it is activated and the page reloads to the new version; if already up to date it says “Up to date” and does not clear caches or reload; if offline it warns that an update needs internet and leaves the offline copy untouched. `sw.js` itself is always served with `no-cache`, so a new release is not hidden behind an old cache.
- On phones the page is no longer a split screen. It flows as one document: Sections 1 and 2 (conditions and procedure altitudes) show in full at the top, and Section 3 (results) sits below them — scroll the page down to see it, with no scrolling inside the input panel.
- v1.3.2 is an internal cleanup (no behavior change): Cold and Hot now share one atmosphere/TAS/groundspeed calculation (`aeroConditions`), and the wind validation and wind phrase are written once; the phone styles are no longer copied separately for a real phone and the simulator — they hang off `html.phone-layout`; and resize redraws are throttled through `requestAnimationFrame`, so dragging a split screen no longer forces repeated reflows. Every worked example was checked against the previous outputs.
- v1.3.3 fixes iOS Safari form-restoration mix-ups: every input now carries a unique `name` and `autocomplete="off"` (each procedure-altitude row keeps stable names), so after a page reload Safari restores values by name instead of stuffing procedure altitudes into the Hot page's fields. Also, tapping a filled field now selects its whole value, so typing replaces it without deleting first.
- v1.3.4 phone layout and palette: procedure altitudes now sit two entries per line on phones (four columns), with the label box shrunk to fit the longest label ("Step-down Fix"), halving the section height; drag-to-reorder follows the two-column grid. The palette goes warm — deep brown-black, cream text, ember-orange accent with amber secondary (warm paper by day); the golden required-field rings stay as they were so they never read as the accent. Plus a palette picker: 10 day and 10 night color schemes behind the topbar palette icon, each mode remembering its own choice, chart colors following the scheme.
- v1.3.5 procedure-altitude labels are fixed text, not editable (people were typing altitudes into the label box): only the altitude field on the right takes input, tapping a label focuses its field, and added rows are auto-named Fix 1, Fix 2, …. Five big-site schemes added to each mode (Chrome, Facebook, X, Instagram, YouTube) — 15 day + 15 night in total.
- v1.3.6 the standard procedure-altitude rows no longer have a delete button (no accidental removal of required entries); only manually added Fix rows can be deleted. The topbar logo is now a small airplane descending along a dotted glidepath, favicon updated to match.
- v1.3.7 unit switches and integer input: wind speed gets an m/s ↔ knots switch, QNH hPa ↔ inHg, temperature °C ↔ °F (defaults m/s, hPa, °C; fields of a kind switch together, the choice is remembered, existing values are re-displayed converted, and results are unchanged). Every input is whole numbers except the glide slope angle (one decimal) and QNH in inHg (two decimals); a typed decimal is rounded automatically.
- v1.3.8 unit switches show both units as a segmented control with the selected one filled and bold; in inHg mode, typing 2992 is read as 29.92.
- v1.3.9 Cold temperature no longer auto-negates; a +/− switch in front of the field carries the sign (below zero by default), matching the Hot page.
- v1.4.0 QNH unit auto-detected from the first digit typed (9/1 = hPa, 2/3 = inHg, switch follows visibly); temperature always starts in °C; sign switches are coloured (blue below zero, red above) so the sign stands out. Wind and QNH likewise return to their defaults (m/s, hPa) on every load — unit choices are not remembered between sessions.
- v1.4.1 wind angle and speed default to 0 (required boxes kept; clearing one restores 0 instead of leaving it blank); inHg always displays four digits (29.90 keeps its trailing zero).
- v1.4.2 a wind angle outside 0–180° is flagged as it is typed — red ring on the box plus the error message — instead of only after Calculate; correcting it clears both at once (Cold and Hot pages alike). DA/MDA on its own now calculates its correction (FAF no longer forced; IAS, wind angle/speed and QNH are likewise optional and never block a plain correction — amber mandatory rings remain only on temperature, elevation and the altitude rows) and shows the correction table only; entering both FAF and DA/MDA adds the final-segment profile and VSI. Fixed the phone results layout where the profile chart kept growing taller on scroll and stretched the whole card row with it (canvas height feedback); cards now size to content and the chart has a fixed height. Input limits completed: temperature, elevation, IAS above its limit and wind speed out of range now flag live with a red ring and message just like the wind angle; QNH, the Hot glide angle and a procedure altitude below airport elevation flag on blur instead (valid entries pass through invalid prefixes while typing); procedure altitudes are capped at 22,000 ft MSL as a typo guard (covers the highest MSA sectors in normal operations: Lhasa 21,700 ft, Xining 16,732 ft); the IAS limit is tightened from 600 to 250 kt and wind speed from 200 kt (103 m/s) to 100 kt (51 m/s), matching normal operations — anything above is a typo; altitude rows are capped at 12 total (8 standard + up to 4 added Fix rows), with the Add button disabled at the cap; the print button icon changes from ↗ to a printer glyph (↗ reads as share/external link); a failed calculation now clears the previous results instead of leaving stale numbers under the error banner (e.g. wind entered in m/s instead of knots, driving groundspeed negative); drag-reordering in the two-up phone layout now inserts by the dragged row center, so right-column rows no longer need dragging far left before they move.
- v1.4.3 DA/MDA-only results gain a compact descent-rate strip when IAS is entered: GS + standard VS + target VSI (the indication for holding the true glide path in cold air, highlighted). The rate never depended on procedure altitudes, and the target VSI matches profile mode exactly for the same conditions; without IAS the correction table stands alone as before.
- v1.4.4 airport elevation gains the same explicit +/− sign switch as temperature (both pages, positive by default; below-sea-level airports tap −); Load example and Reset restore the positive sign. Sign switches no longer use red/blue (color-vision ambiguity) — they follow the selected palette, and the symbol itself carries the state.
- v1.4.5 IAS and airport elevation swap places (both pages): temperature/IAS/QNH on the first row, elevation/wind angle/wind speed on the second; the elevation column widens (four digits fully visible), the wind-angle column narrows, labels shorten to IAS / Wind angle.
- v1.4.8 fix iOS Safari update stall: network-first navigation (fresh page online, cache fallback offline), per-asset install caching, update button fetches sw.js no-store to bust Safari HTTP cache and resets worker/caches if the server is newer but no new worker installed.
- v1.4.7 threshold elevation and live results (eight points from iPad-landscape use): new runway threshold elevation input (with +/−, blank = airport elevation); the DA/MDA correction uses the threshold as datum, other points keep the airport elevation — aerodrome elevation is the highest point of the landing area while DA is relative to the threshold, so a low threshold can leave DA under 200 ft above airport elevation and shrink its correction. A point under 200 ft above its datum is flagged in its own row while the rest still calculate; a threshold above airport elevation is also flagged. Row switches are gone (filled = on, blank = off) and so is the Calculate button (results update live, no auto-scroll; Hot page too). The correction table now shows without IAS (only profile/VSI need IAS+QNH). The °C/°F switch is spaced away from the temperature digits, result type is larger, results can sort by input order or altitude, and a new Exact column shows the unrounded corrected altitude beside Result ↑ (rounded up). Conditions use two columns in split/phone layouts. The example is now Lanzhou ZLLL ILS RWY 36R at −20°C (airport 6,388, threshold 6,329, DA 6,529).
- v1.4.6 fixes clipped temperature and QNH values in iPad landscape: the split workspace leaves the input panel only ~500px wide, and the three-column conditions grid at desktop sizes squeezed the number inputs to one or two digits (QNH 1013 showed only "1"). Whenever the workspace is split (>1000px) the conditions controls now use compact sizing (17px inputs, smaller sign/unit switches, tighter gaps) so a two-digit temperature and four-digit QNH stay fully visible; the split layout, portrait and phone layouts are unchanged.

### Run locally

No build step or package installation is required. The application is plain HTML, CSS, and JavaScript in `dist/`.

From the repository folder, start any static file server. For example:

```sh
python3 -m http.server 4173 --directory dist
```

Then open <http://127.0.0.1:4173/>.

Opening `index.html` directly is not recommended because browsers require an HTTP or HTTPS origin for service workers and offline caching.

## Project structure

```text
dist/
  index.html             Page structure and explanatory text
  styles.css             Responsive day/night presentation
  app.js                 Correction, profile, VSI, chart, and UI logic
  sw.js                  Offline cache service worker
  manifest.webmanifest   Installable web-app metadata
  icon.svg               Application icon
deploy/
  nginx-rack.conf        Production web-server configuration (author's own deployment)
  cold-altitude-app.service
  reload-nginx.sh
```

A generic version of the nginx config, for deploying on a friend's own VPS with their own domain and certificates, lives on the `friend-deploy` branch as `deploy/nginx-generic.conf`; it is not on `main` and is not used by the author's deployment.

## Contributing

Pilot testing is especially valuable. Please use a [GitHub issue](https://github.com/miketheshrimp/coldtempcorr/issues) for calculation discrepancies, operational usability problems, or feature ideas.

For a calculation report, include:

- the governing authority or published reference;
- airport temperature and elevation;
- IAS, QNH, wind angle and speed, and glide slope angle (Cold) or OAT, QNH, IAS, wind angle and speed, and glide slope angle (Hot);
- every active procedure label and published altitude (Cold);
- the result you expected and the result shown;
- browser and device;
- a screenshot with any sensitive information removed.

To contribute code:

1. Fork the repository.
2. Create a focused branch for the change.
3. Test it on both desktop and a narrow mobile viewport. Safari testing is strongly encouraged.
4. Confirm the app loads offline after one online visit.
5. Open a pull request explaining the aviation basis, user-visible behavior, and tests performed.

Keep calculation changes separate from visual changes when practical. Any modification to formulas, tables, units, limits, or operational wording should cite an authoritative source and include reproducible test cases.

## Authoritative references

- [FAA Aeronautical Information Manual — Altimeter Errors](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap7_section_3.html)
- [FAA Aviation Maintenance Technician Handbook—Airframe, Volume 2](https://www.faa.gov/sites/faa.gov/files/2022-06/amt_airframe_hb_vol_2.pdf) — pressure-operated vertical speed indicator background

## License

This project is released under the [MIT License](LICENSE). The license permits reuse, modification, and redistribution provided copyright and license notices are retained.

The calculator is provided for planning and educational use only. The MIT License does not replace the operational limitations and safety warnings in this README.
