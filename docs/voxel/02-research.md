# 外部技术与空间调研（02-research）

> **文档边界说明**：本文汇总《翠叶林湾》真 3D 固定斜俯视方案的外部技术依据与各代城镇空间调研，所有结论均为**规划与设计参考**，当前 **3D 渲染尚未实现**。文中区分「已核对公开资料」与「规划建议 / 验证目标」，不虚构任何实测数据。
>
> **共同技术约定**：`Three.js WebGL2` 真 3D 固定斜俯视；初始正交投影，偏航 `45°`、俯角 `40°`；`X` 东、`Z` 南、`Y` 上，`1 格 = 1 m`，`16×16` 列块（chunk）；`96×96` 样板区「潮汐河湾」（`x,z ∈ 0..95`），含三入口、多撤离点、桥上下层与高清光影；竖屏上游戏下地图/背包/摇杆，横屏同功能；帧率**仅作目标**（移动端 `30` 帧、桌面端 `60` 帧）。配套设计见 [README.md](README.md)、[01-background.md](01-background.md)、[03-world.md](03-world.md)、[04-engineering.md](04-engineering.md)、[05-roadmap.md](05-roadmap.md)。

---

## 1. 调研总览

| 类别 | 对象 | 规划定位 | 主要落点 |
| --- | --- | --- | --- |
| 关卡拼接 | The Road to Dungeons | 房间模板 + 固定地标 + 随机组合 | [03-world.md](03-world.md) |
| 光影与特效 | VFX Apprentice 一手博客案例 | 固定视角限制可见物体数、移动端以预烘焙渐变弥补泛光 | [04-engineering.md](04-engineering.md) |
| 交互与遮挡 | dungeons-controls（yyz729） | 默认偏航 `45°` / 俯角 `50°` / 距离 `12`、点击移动与遮挡淡出 | [04-engineering.md](04-engineering.md) |
| 正交投影 | MokonaNico/IsometricCameraMod | 替换投影矩阵思路，验证阴影精度与拾取 | [04-engineering.md](04-engineering.md) |
| 城镇分层 | The Lost Cities（asset_structure / city_generation） | 调色盘 + `6` 层模数楼层切片 + 复合建筑 + 街块规则 | [03-world.md](03-world.md) |
| 自然地貌 | TerraForged | 高度场、滤波修饰、水力侵蚀与连续河道 | [03-world.md](03-world.md) |
| 动画架构 | Cobblemon（Kotlin + Bedrock + Molang） | 数据驱动状态机、部位变换、挂点与小动作叠加 | [04-engineering.md](04-engineering.md) |
| 引擎选型 | Three.js WebGL2 vs Godot Web | 确认采用 Three.js WebGL2 | [04-engineering.md](04-engineering.md) |
| 城镇空间 | 缘朱市 / 凯那市 / 花苑镇 / 玉虹市 | 地标轴线、港口分层、有机花田、分区与后巷 | [03-world.md](03-world.md) |

---

## 2. 渲染、交互与世界生成专项调研

### 2.1 官方 *The Road to Dungeons*（房间拼合）

- **调研依据（已核对）**：Mojang 官方文章披露 *Minecraft Dungeons* 并非纯逐块噪声生成，而是用原版内定制画刷编辑器手工制作房间布景片（set pieces），运行时按池拼合，并以**固定地标房间（fixed landmark pieces）**串联随机片段，帮助玩家建立空间方位感。
- **值得采用**：`96×96` 潮汐河湾及后续大世界采用「**手工原创模块房间 + 固定地标锚点 + 规则化连接段**」。样板区三入口、主桥、撤离点作为固定锚点，支巷与庭院允许模板变体。
- **舍弃**：舍弃完全随机的走廊迷宫拼图，防止搜打撤路线失去记忆点或出现无绕行死路。
- **怎么验证**：`M1` 导出 `96×96` 模块拓扑图，检查任意入口到至少 2 个撤离点均存在高/低风险两条通路，且地标轮廓在 `45° / 40°` 首屏可辨。
- **边界与链接**：原文聚焦关卡拼装流程，**未公开**相机矩阵或着色器源码。参考：[The Road to Dungeons 官方文章](https://www.minecraft.net/en-us/article/the-road-dungeons)。

### 2.2 VFX Apprentice 案例解析（固定视角与移动端泛光替代）

- **调研依据（已查证一手来源）**：VFX Apprentice 博客《Mojang VFX of Minecraft Dungeons》指出两项关键工程取舍：① **利用固定视角限制同屏可见物体数量**，降低场景绘制负担；② **移动端采用预烘焙渐变来弥补泛光（Bloom）表现**，避免重型实时后处理。
- **本项目设计建议（非原文结论）**：在固定斜俯视视口下结合 `16×16` 列块裁剪减少同屏物体；移动端低/中档建议用预烘焙渐变与轻量发光贴花补充信标、灯笼层次，后处理仅留低开销色调映射，桌面/高档再按实测决定是否开启半分辨率泛光。
- **舍弃**：舍弃无视口裁剪的全图渲染、全场景高密度动态点光源及移动端常驻重型泛光链路。
- **怎么验证**：在 `M1` 潮汐河湾桥面、洞口与火把区对照「预烘焙渐变/贴花 vs 开启实时泛光与点光」的辨识度及帧时间分位数（p50/p95/p99），瞄准移动 `30` 帧 / 桌面 `60` 帧目标。
- **边界与链接**：上述“预烘焙渐变弥补泛光”与“固定视角限制可见物体数”来自原文观点，具体着色器与光影参数均属本项目待验证设计建议，不假定原项目 Shader 实现。参考：[VFX Apprentice 案例解析](https://www.vfxapprentice.com/blog/mojang-vfx-of-minecraft-dungeons)。

### 2.3 `yyz729/dungeons-controls`（斜俯视操控与遮挡）

- **调研依据（已查证仓库 README）**：`yyz729/dungeons-controls` 的 README 直接写明其斜俯视相机默认参数为 **yaw `45°`、pitch `50°`、距离 `12`**，并支持**遮挡淡出**与点击式移动/交互操控。
- **值得采用（含参数对照）**：① 保留竖屏下屏虚拟摇杆的同时，桌面端/宽屏建议支持点地移动与交互射线；② 本项目**初始偏航同取 `45°`**，但将**俯角 `40°` 作为初始试验基线**（对照该参考默认 `50°` 与距离 `12`），以期在潮汐河湾桥上下层与建筑立面间保留更多侧向可读空间，待 `M1` 实机对照后决定是否微调；③ 沿用「只处理视线阻挡柱体内的遮挡块」思路，移开主角前方的树冠、桥拱与高墙。
- **舍弃**：舍弃大面积实时半透明 Alpha 混合淡出（设计建议规避 WebGL2 移动端排序闪烁与过绘飙升），改用**屋顶/楼层整层裁切 + 4×4 有序抖动（Bayer Dither）镂空**作为设计基线，保持深度写入稳定。
- **怎么验证**：`M1` 在潮汐河湾 `UB-W`/`UB-E` 桥下通道、`IN-INN` 屋檐与密林边缘连续走位，核验主角、跟宠与交互目标全程不被遮挡，并对照 `40°` 与 `50°` 俯角体感差异及 Raycast 拾取准确性。
- **边界与链接**：参考仓库已核实 README 默认参数与遮挡淡出描述；具体到本项目 WebGL2 着色器实现与 `40°` 俯角仍为初始试验方案。参考：[dungeons-controls 仓库](https://github.com/yyz729/dungeons-controls)。

### 2.4 `MokonaNico/IsometricCameraMod`（正交投影矩阵）

- **调研依据（已核对）**：该工具已核实通过**替换投影矩阵**实现正交/等距视图渲染。
- **值得采用**：落实共同约定中的**初始正交投影（偏航 `45°`、俯角 `40°`）**，基于 [Three.js OrthographicCamera 文档](https://threejs.org/docs/pages/OrthographicCamera.html) 维持 `16×16` 列块网格、建筑边线、阴影平行度与竖屏下屏地图的比例一致，便于空间读图和定位。
- **舍弃**：舍弃无约束自由缩放与极端俯角（易暴露体素背面或让触控操作方向迷失），设计基线限定在固定角度及小幅可控缩放档位；`90°` 步进查看背面作为可选建议待 `M1` 验证。
- **怎么验证**：`M0`–`M1` 检验 `BR-MAIN` 桥面与 `UB-W`/`UB-E` 桥下两层同时入镜时的深度缓冲区（near/far）精度，观察是否出现 Z-fighting 或阴影边缘爬行（建议启用纹素步长对齐阴影相机以抑制闪烁）。
- **边界与链接**：已核实投影矩阵替换机制；但动态遮挡裁剪、多层拾取射线与双端联机视角同步仍须由本项目自行设计与验证。参考：[IsometricCameraMod 仓库](https://github.com/MokonaNico/IsometricCameraMod)。

### 2.5 *The Lost Cities*（层次路网与部件切片）

- **调研依据（已核对）**：McJty 文档 `asset_structure` 与 `city_generation` 将城市拆为七层数据对象：`Worldstyle`（区域风格分布）、`Citystyle`（街道宽度、高度与公园规则）、`Style`（调色盘组合）、`Palette`（字符→方块映射）、`Part`（固定高度模数的水平切片）、`Building`（按首层/中层/屋顶/地下约束堆叠的建筑）及跨列块 `MultiBuilding`；并在生成期把列块分为普通地形块、建筑块、街道块三类，以固定高度模数（文档示例为 `6` 格）对齐楼层、道路与地下层，支持无依赖逐块生成。
- **值得采用**：**直接借鉴为《翠叶林湾》体素城镇的数据驱动分层模型**（见下例）。每栋建筑显式拆出 `ground / floor_n / roof / basement` 切片，天然支持玩家进屋时只隐藏 `roof` 层，且 `16×16` 列块可独立网格化。
- **舍弃**：舍弃原版面向无限废土的随机破败/炸毁噪声与过厚地下地铁网，替换为紧致有序的港湾城镇、市集与受控 `cave` 地下剖面。
- **怎么验证**：`M1` 用 JSON 清单拼出潮汐河湾至少 3 类切片建筑（民居、仓储/市集、桥头哨站），核验进出室内屋顶秒切无穿帮、单列块独立导出无接缝缺面。
- **边界与链接**：原文档以 `6` 格层高和 Java 服务端块生成为准；本项目按 `1 格 = 1 m` 重新定层高（室内净高 `3–4 m` 为设计建议，适配斜俯视视距）。参考：[Lost Cities 资产结构文档](https://mcjty.eu/docs/mods/lost-cities/asset_structure)、[Lost Cities 城市生成文档](https://mcjty.eu/docs/mods/lost-cities/city_generation)。

```json
{
  "id": "harbor_house_a",
  "palette": "coast_stone_timber",
  "layers": {
    "ground": "part_shop_ground_16x16",
    "upper": "part_gable_floor_16x16",
    "roof": "part_tile_roof_16x16"
  },
  "hideOnEnter": ["upper", "roof"]
}
```
*（结构示意，仅作 `03-world.md` / `04-engineering.md` 规范参考，非已实现代码。）*

### 2.6 *TerraForged*（侵蚀、滤波与河流）

- **调研依据（已核对）**：该地形生成架构在数学高度场（`heightmap`）之上叠加 `filters` 修饰器，通过模拟水力侵蚀（`erosion`）沿坡度雕出山谷并沉积碎石砂岸，同时独立生成蜿蜒连续的河网（`river`）而非死板网格直线。
- **值得采用**：在离线烘焙管线中生成连续高度场、柔和坡地与蜿蜒潮汐河道，并在河湾拐弯处自动过渡砂岸→湿土→草地，解决旧 2D 网格直切岸线与生硬方角问题。
- **舍弃**：舍弃在玩家浏览器运行时实时计算多轮水力侵蚀，所有地形高度场与侵蚀结果均**离线预烘焙**为静态数据，按 `16×16` 列块流式读取。
- **怎么验证**：`M1` 导出潮汐河湾等高线与剖面图，检查河道宽度连续、上下游衔接自然、坡道满足角色单步攀爬与桥面净空要求；`M4` 扩图至全岛时复查各流域接边。
- **边界与链接**：原项目面向无限大尺度写实群系，需缩放到 `96×96` 样板区与后续紧凑海岛尺度，保证步行探索密度。参考：[TerraForged 仓库](https://github.com/TerraForged/TerraForged)。

### 2.7 *Cobblemon*（Kotlin 实体与模型动画状态技术）

- **调研依据（已核对）**：Cobblemon 核心逻辑基于 Kotlin，将实体状态与表现解耦：几何体（`.geo.json`）定义骨骼树与挂点（`locators`），动画文件（`.animation.json`）存放命名关键帧（如 `animation.<id>.<type>`），`Poser` JSON 通过 `poseTypes`（如 `STAND`、`WALK`、`SWIM`、`FLY`、`FLOAT`、`SLEEP`、`LAND`）、`transformedParts`（动态切换骨骼位移/旋转/显隐）以及扩展 Molang 查询（`q.bedrock`、`q.bedrock_primary`、`q.bedrock_quirk`、`q.look`、`q.array`、`q.random`、`q.curve`）驱动状态切换与随机小动作叠加。
- **值得采用**：借鉴其**「逻辑状态 → Poser 映射层 → 关键帧剪辑 + 随机小动作（quirk）+ 部位显隐」**的四层解耦结构。在 Web 端用轻量 JSON 状态表配合标准 `glTF` 动画剪辑（`AnimationMixer`）复现同样清晰的动作扩展性，角色移动步速与动画播放速率联动。
- **舍弃**：舍弃在浏览器内重造完整 Bedrock 解析器与任意动态 Molang 脚本执行器，避免坐标系转换、骨骼旋转顺序差异与运行时求值开销拖累 `M1–M2` 进度。
- **怎么验证**：`M2` 用简洁测试角色验证 `STAND / WALK / SLEEP / BATTLE_IDLE` 过渡混合、转身朝向、挂点（头顶标识/特效）以及随机眨眼类小动作定时触发，无帧跳变或状态卡死。
- **边界与链接**：此处仅调研其通用动画状态架构与数据契约，不涉及外部模型文件直接引入。参考：[Cobblemon 仓库](https://gitlab.com/cable-mc/cobblemon)、[Cobblemon 动画替换文档](https://wiki.cobblemon.com/index.php?title=Tutorials%2FAnimation_Replacement)。

---

## 3. 引擎选择：Three.js WebGL2 vs Godot Web

结合既有 Web 前后端生态、双屏 DOM 布局及移动端稳定性，选型对比如下：

| 评估维度 | Three.js WebGL2（**已定采用**） | Godot 4 Web 导出（单线程） |
| --- | --- | --- |
| 首包下载量 | 核心数百 KB 级，可按需动态分包 | 基础 WebAssembly 运行时约 `15–40 MB` 原始（压缩约 `4–10 MB`） |
| 移动浏览器线程与内存 | 原生 WebGL2 单线程，无需 `SharedArrayBuffer` 与 `COOP/COEP`；网格构建可放入普通 Web Worker | 避开 `SharedArrayBuffer` 须用单线程模式，重计算回主线程，WASM 堆叠加 DOM 易触发移动端页面内存回收 |
| 竖屏双屏与现有模块对接 | 直接复用现有 JS 逻辑、云档、联机协议及 DOM 地图/背包/摇杆面板 | 需经 `JavaScriptBridge` 双向序列化大量 UI 与网络状态，或重写业务层 |
| 体素光影与遮挡定制 | 可直接编写 Chunk Vertex AO、4×4 Bayer Dither 遮挡、量化阴影相机等轻量着色器 | 自带场景编辑器与节点树，但 Web 兼容性渲染器同样受限于 WebGL2，定制体素裁剪仍需额外开发 |
| 适用场景结论 | **当前浏览器真 3D 固定斜俯视最佳路径** | 仅当未来彻底转向独立原生客户端再重新评估 |

- **验证方式**：`M0` 完成空白正交场景双端首开测试；`M1` 在潮汐河湾验证 `16×16` 列块 Worker 构网格、重复小物件批处理（参考 [Three.js InstancedMesh 文档](https://threejs.org/docs/pages/InstancedMesh.html)）与 GPU 提交预算（每帧限额提交），记录移动/桌面分位数与内存回落情况。
- **参考链接**：[Three.js 官方文档](https://threejs.org/docs/)、[Three.js OrthographicCamera 文档](https://threejs.org/docs/pages/OrthographicCamera.html)、[Three.js InstancedMesh 文档](https://threejs.org/docs/pages/InstancedMesh.html)、[Godot Web 导出文档](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)。

---

## 4. 各代城镇空间调研归纳

以下空间规律归纳自此前跨世代城镇案例查阅，仅提炼**布局语法与动线组织方法**，不照搬具体建筑排布，具体落位由 [03-world.md](03-world.md) 原创设计。

| 城镇（世代/地区） | 核心空间参考点 | 值得采用（翠叶林湾落点） | 舍弃项 | 原始链接 |
| --- | --- | --- | --- | --- |
| **缘朱市**（城都） | 高塔地标锚定视线；对称/仪式感主参道串联广场与传统建筑群，外围林带自然收口 | 潮汐河湾与北境核心区设垂直高差地标（灯塔/观景塔/遗迹台），从主入口即可借塔影判断方向 | 舍弃过长纯装饰性参道，缩短搜打撤无效跑图距离 | [Bulbapedia: Ecruteak City](https://bulbapedia.bulbagarden.net/wiki/Ecruteak_City) |
| **凯那市**（丰缘） | 海湾港池内凹、沙滩—木栈道—市集广场—船坞分层递进，东西南北多向衔接海陆路线 | 潮汐河湾岸线采用「浅水滩涂 → 栈桥码头 → 货运仓储广场 → 高台通道」梯度，与桥上下两层构成立体港湾动线 | 舍弃过于空旷的大面积纯沙坪，压缩为可掩体交互的货箱与摊棚组团 | [Bulbapedia: Slateport City](https://bulbapedia.bulbagarden.net/wiki/Slateport_City) |
| **花苑镇**（神奥） | 有机弯曲土路穿行花田与果树园，庭院尺度亲切，功能点散布在自然绿化口袋中 | 郊外过渡带与居民院落用柔和曲径、台阶花坛与篱笆小院打破正交网格死板感 | 舍弃纯观赏、无搜刮或战术价值的超大空白花圃 | [Bulbapedia: Floaroma Town](https://bulbapedia.bulbagarden.net/wiki/Floaroma_Town) |
| **玉虹市**（关都） | 清晰的多层功能分区（商业/住宅/休整）、中心水池与绿篱缓冲带、可绕行后巷形成环路 | 城镇街块采用「前街主路 + 中心水池/绿篱缓冲 + 建筑间窄后巷」结构，天然服务搜打撤绕行与伏击博弈 | 舍弃过于方正单一的棋盘式大街和超宽空地路面 | [Bulbapedia: Celadon City](https://bulbapedia.bulbagarden.net/wiki/Celadon_City) |

- **验证方式**：在 `M1` 潮汐河湾评审中检查「视线引导（地标可见）— 空间层次（岸线到高台）— 环路密度（主街与后巷双通路）— 有机过渡（绿篱/花圃收边）」四项指标；`M4` 扩图至完整翠叶林湾时逐镇复核。

---

## 5. 与里程碑（M0–M5）的验证衔接

| 里程碑 | 本调研对应验证动作 |
| --- | --- |
| **M0 契约** | 固化正交 `45° / 40°`、`X/Z/Y` 与 `16×16` 列块坐标契约、切片建筑 JSON 格式、`Three.js WebGL2` 双屏骨架 |
| **M1 样板街区** | 完成 `96×96` 潮汐河湾固定地标 + 河道剖面 + 桥上下层 + 屋顶隐藏与 Bayer Dither 遮挡 + 暖冷光照验证 |
| **M2 单人闭环** | 接入状态驱动动画表（`STAND/WALK/SLEEP/BATTLE_IDLE`）与点地/摇杆双输入，验证撤离、遮挡与帧时间目标采样 |
| **M3 联机云档** | 校验逻辑坐标映射不变，多端同层视角（含桥上下层高度）一致且状态同步不依赖渲染细节 |
| **M4 世界扩展** | 复用 *The Lost Cities* 切片范式与 *TerraForged* 离线烘焙河网，将四类城镇空间语法推广至全图 |
| **M5 试玩** | 在目标移动与桌面设备完成长时热压测与视觉可读性回溯，对照目标（移动 `30` / 桌面 `60` 帧）校准分档参数 |
