# 《宝可梦搜打撤》斜俯视体素光影方案与 Cobblemon 模型可行性调研（PE-047）

- **文档编号**：`PE-047`（任务 `R38Research`）
- **调研日期**：2026-12-25（UTC+8）
- **仓库基线**：`feat/aurora-rebuild`（仅调研，**不修改生产代码、不改变本版 2D 画面路线、不承诺具体帧率**）
- **最新范围声明（已定）**：用户已明确当前**仅本人内测**（Sites 访问范围已收紧为仅 owner 自定义名单，详见 `REQUIREMENTS.md` 末尾 `PE-047`）；但**非公开/私测与非商用均不当然等同于获得授权**，详情见第 8 节。
- **分工边界**：独立高清斜俯视地图设计由 `PE-048` 另行派工，本文仅提供引擎、渲染、模型管线、复用边界与合规评估，不包含具体地图布局设计。
- **证据与状态标记约定（沿用 `PE-032`）**：
  - `[已定]`：用户或清单已明确拍板的范围与红线。
  - `[已实施]` / `[已验证]`：本仓库源码核对结果或已落地验证证据。
  - `[建议]`：基于当前架构给出的技术推荐，待评审确认。
  - `[实验]`：需在后续独立原型中用合规替身验证，不可视为上线结论。
  - `[待人工核对]`：因检索仅能取得公开索引摘要或页面未暴露源码/完整许可正文，需人工在浏览器复查原文件后方可作法务/采纳依据。

---

## 1. 结构说明与核心结论

### 1.1 文档结构

1. **第 1 节**：结论摘要与状态边界。
2. **第 2 节**：当前 `poke-escape` 架构盘点（可复用代码 vs 需替换/适配部分）。
3. **第 3 节**：渲染底座选型对比（`Three.js WebGL2` vs `Godot 4 Web`）。
4. **第 4 节**：Minecraft Dungeons 式斜俯视体素遮挡与光照架构。
5. **第 5 节**：移动端分档策略与性能验证场景（指标驱动，不承诺帧率）。
6. **第 6 节**：工作量估算、阶段拆分与主要风险。
7. **第 7 节**：保留云档、联机、交易与 2D 一键回滚方案。
8. **第 8 节**：Cobblemon 模型格式、骨骼动画状态、Molang 与独立项目合规/许可证边界（重点）。
9. **第 9 节**：外部参考案例调研（`The Road to Dungeons`、`dungeons-controls`、`IsometricCameraMod`、`The Lost Cities`、`TerraForged`）。
10. **第 10 节**：来源链接核对表。

### 1.2 核心结论摘要

- **`[建议]` 渲染路线首选 `Three.js`（WebGL2），而非 `Godot 4` Web 导出**：当前项目已采用 `sites-build.mjs` 将静态构建产物嵌入 Cloudflare Worker（base64 内联），且强依赖 iOS/Android 移动浏览器稳定性与既有 `aurora/*.js` DOM/后端生态。`Godot 4` 单线程 WebAssembly 初始体量仍约 `15–40 MB`（压缩后约 `4–10 MB`），而 `Three.js` 核心为数百 KB 级，无 `SharedArrayBuffer` 强依赖，且能零重写直接复用现有 `battleCore`/`tiers33`/`online29`/`trade36`/`sites-backend`。
- **`[已定]` 当前阶段不替换线上 2D 渲染**：3D 体素路线必须作为可选渲染适配层（实验分支或特性开关）推进，保留现有 2D Canvas 渲染与全量云档/房间/交易兼容性。
- **`[已定]` 严禁搬用未授权模型或受保护素材**：基于 Cobblemon Fair Use **Policy I**、`cobblemon-assets` 许可及 The Pokémon Company Support `360000634094`，独立非 Minecraft 网页项目**不得假定**「仅本人内测 / 非公开 / 非商用」即可任意使用 Cobblemon 模型或宝可梦受保护形象。后续 3D 原型验证**必须仅使用用户提供且许可清楚的模型，或原创几何替身（placeholder rigs）**。
- **`[实验]` 性能仅定义验证方法，不承诺 FPS**：斜俯视体素光影在移动端的表现高度依赖过度绘制、遮挡裁剪、阴影分辨率与热节流，必须按第 5.2 节的 5 个基准场景实测 p50/p95/p99 帧时间与内存后才能定档。
- **`[待人工核对]` 匿名访问复核异常提醒**：本次任务按要求执行了无凭证匿名普通 GET 探测 `https://emerald-bay-expedition.toon7788554.chatgpt.site/`（不跟随重定向、不保存响应体与敏感链接），首轮返回 HTTP `200 OK`、无 `Location` 跳转域名（结果已独立写入临时文件 `r38Anon.txt`）。由于未读取正文，无法判定 `200` 是登录提示壳页还是业务页面；建议项目负责人立即人工复核线上匿名访问阻断效果。

---

## 2. 当前仓库架构盘点：可复用代码 vs 需更换部分

基于本仓库 `feat/aurora-rebuild` 当前文件清单核对（`[已实施]`）：

### 2.1 可直接复用（几乎无需改动）

| 模块 / 目录 | 当前体量 / 作用 | 3D 体素版复用方式 |
| --- | --- | --- |
| `sites-backend/api.mjs`、`rooms.mjs`、`trade.mjs` 及 `drizzle/0001–0003` | Cloudflare Worker + D1 后端：匿名槽位 `X-Play-Slot`（SHA-256）、`rev` 乐观锁云档（≤256 KB）、6 位码房间（≤4 人）、同房原子交易 | **100% 复用**。后端存储的是逻辑状态与瓦片/像素坐标，不关心前端是 2D 还是 3D。 |
| `aurora/battleCore.js`、`battleData.js`、`encounters.js`、`tiers33.js` | 回合制战斗公式、技能/属性/状态库、三档远征 `TIERS`/`teamAverage`/`canEnter` | **100% 复用**。纯数据与纯规则函数，零渲染耦合。 |
| `aurora/online29.js`、`trade36.js` | 房间同步协议、交易白名单与客户端控制器 | **100% 复用**。仅需保持上报坐标 `(x, y, layerKey)` 的逻辑单位与 2D 一致。 |
| `aurora/loot28.js`、`loot28.css`、`debug38.js`、`debug38.css` | 5×6 背包 + 2 格安全口袋、拾取/掉落结算、单机沙盒调试隔离 | **100% 复用**。UI 层为 DOM/CSS，可继续叠加于 WebGL 画布之上。 |
| `aurora/home32.js`（逻辑部分）、`aurora/home32.css`（面板部分） | `32×24`/`40×30` 家园网格状态、设施建造、派驻、装饰、存档字段 | **数据与规则复用**；仅家园地表/建筑绘制需替换为体素视图或暂保留 2D/混合视图。 |
| `aurora/patrol28.js`、`encounters35.js`、`party29.js` | 巡逻锚点/追击/高草暗雷、4 道馆/两套门禁/强力随机 NPC、队友插值 | **逻辑层复用**（状态机、锚点、锁战判定、同步字段）；其内部 `draw(...)` 绘制函数需剥离到渲染适配层。 |
| `tools/balance/*.mjs` | `combat.mjs`、`economy.mjs`、`starter38.mjs` 离线数值模拟 | **100% 复用**。 |
| `aurora.vite.mjs` | Vite 独立入口打包配置（`base: './'`，输出 `dist-aurora/`） | **复用并扩展**（可按动态 `import()` 拆包隔离 Three.js，防止拖慢 2D 首屏）。 |

### 2.2 需抽象接口后并行适配（逻辑保留 + 视图替换）

| 模块 | 当前耦合点 | 适配建议 |
| --- | --- | --- |
| `aurora/raid28.js`（~136 KB） | 混杂了远征主循环、输入/镜头换算、Canvas 渲染与 HUD 触发 | 拆出 `WorldState` / `CameraController` / `RendererAdapter` 接口；逻辑主循环与撤离/保护/碰撞仍以 2D 网格单位为准（`1 tile = 32 logical px = 1.0 voxel unit`），渲染调用委托给 `renderer2d` 或 `rendererVoxel`。 |
| `aurora/main.js`（~117 KB） | 入口调度、存档归一化、家园挂载、弹窗管理、联机接线 | 新增渲染模式选择开关（默认 `2d`），负责在异常或 WebGL 上下文丢失时降级回退到 2D。 |
| `aurora/world28.js`、`north38.js`、`south38.js`、`routes38.js`、`interiors28.js` | 生成 `320×320` 地表与 `112×96` 统一地下层的 `tileGrid`/`propGrid`/`flagGrid`/`buildings`/`doors`/`exits` | **拓扑与碰撞数据可先复用为体素高度场输入**：作为原型阶段的块状挤出（extruded grid）数据源；后续正式 3D 多层立体地形与建筑结构需按 `PE-048` 独立地图设计增加高度 `y`、楼层切片与屋顶层字段。 |
| `aurora/battle.js`、`coopBattle29.js` | 战斗流程与 DOM/Canvas 演出耦合 | **保留回合流程与 `lockBattle`/`smoke_only` 规则**；MVP 阶段 3D 探索可继续切入现有 2D/UI 战斗舞台（类似「3D 大地图 + 经典战斗面板」），降低首期风险，二期再评估 3D 战斗镜头。 |

### 2.3 需要更换或新建的部分

| 现有模块 | 处理方式 | 新建/替换目标 |
| --- | --- | --- |
| `aurora/terrain37.js`（2D 八邻域接边） | 仅 2D 回滚模式保留 | 新建 `voxelMesher`（Web Worker 中运行）：贪心网格化（Greedy Meshing）或剔除隐藏面（Face Culling）+ 逐顶点 AO（Vertex AO）+ 高度/斜坡/水体网格。 |
| `aurora/facades38.js`（15 张 2D 建筑贴图） | 仅 2D 回滚模式保留 | 新建原创模块化体素建筑资产库（屋顶/墙体/门窗独立分层以便隐藏屋顶，使用许可清楚的原创体素或 glTF）。 |
| `aurora/mon.js`、`trainer38.js`（PMD 行走图 / 四向像素贴图） | 仅 2D 回滚模式保留 | 新建 `actorRigAdapter`：支持原创低模/体素替身（glTF 骨骼动画或分件程序化摆动），以及后续在获授权前提下的扩展插槽。 |
| `aurora/land.js`、`battleStage.js` | 仅 2D 回滚模式保留 | 3D 场景光照、天空盒/雾效、阴影相机与可选后处理（ToneMapping / 轻量 Bloom）管线。 |
| `sites-build.mjs` | **需评估容量改造** | 当前 `sites-build.mjs` 将静态资源以 base64 内联进 Worker `index.js`；引入 3D 纹理/模型/WASM 时容易触及 Worker 脚本体积上限，需改为外部静态资源托管或严格控制原型资源预算并分包按需加载。 |

---

## 3. 引擎选型对比：Three.js WebGL2 vs Godot 4（Web）

| 评估维度 | **Three.js（WebGL2，推荐）** | **Godot 4（Web 导出，单线程）** |
| --- | --- | --- |
| **与当前仓库耦合成本** | **低**：同为 JS/TS + Vite 生态，可直接 `import` `battleCore.js`、`online29.js`、`tiers33.js`、`sites-backend` 客户端协议与全部 DOM/CSS 面板。 | **高**：需将逻辑重写为 GDScript/C# 或通过脆弱的 `JavaScriptBridge` 双向序列化全部状态与交易流程。 |
| **首包与 Sites 部署兼容性** | **优**：核心库压缩后约数百 KB（可按需动态加载）；更易控制在 Cloudflare Worker 打包约束内。 | **差**：单线程 WASM 基础运行时约 `15–40 MB` 原始体积（gzip/brotli 后约 `4–10 MB`），**极易撑爆 `sites-build.mjs` 的 Worker base64 内联方案**。 |
| **移动端 Safari / `SharedArrayBuffer`** | **优**：原生单线程运行 WebGL2，不依赖 `SharedArrayBuffer` 与 `COOP/COEP` 响应头；可按需把网格构建放进普通 Web Worker。 | **中（有代价）**：多线程导出依赖 `SharedArrayBuffer` 与 `COOP/COEP` 头，在 iOS Safari 上易出现死锁或限制；虽 Godot 4.3+ 默认单线程避开该问题，但音频与重计算回到主线程，且 WASM 堆叠加 DOM 易触发 iOS 内存重载。 |
| **2D 回滚兼容性** | **优**：与现存 2D Canvas 共用同一 Vite 入口与 `state` 对象，可通过 URL/设置项即时切回 2D。 | **差**：需维护双套工程或 iframe 嵌入式切换，状态同步与存档版本回归成本翻倍。 |
| **体素光影与定制遮挡** | **强（可控）**：可手写轻量 Chunk Shader（Vertex AO + 自定义 Dither 遮挡镂空 + 量化阴影相机 + 水面波纹），无黑盒开销。 | **强（开箱度高）**：自带编辑器、阴影/SDFGI（注：Web 兼容性渲染器基于 WebGL2，部分高级桌面特性不可用）与节点树；但定制体素 chunk 裁剪与 DOM 叠加仍需大量工程工作。 |
| **关卡编辑器与美术工具链** | 需借力外部工具（如 Blender / MagicaVoxel / Blockbench 导出 glTF，或自写 JSON 模块拼装器）。 | 自带可视化 3D 场景编辑器、动画树与材质图，若未来彻底脱离浏览器转向原生桌面/移动端打包则更有优势。 |

**`[建议]` 选型结论**：
1. 在「保留浏览器游玩、保留 ChatGPT Sites / Worker + D1 云档联机、保留 2D 回滚」的前提下，**选择 `Three.js`（WebGL2）**。
2. 仅当未来明确**放弃浏览器内嵌、放弃与现有 JS 模块直连、转向独立客户端（Steam/原生 APK）**且团队有专职 Godot 美术/程序人力时，才重新评估迁移到 `Godot 4`。
3. 暂不以 WebGPU 作为基线依赖（移动端浏览器覆盖与驱动差异仍较大）；`Three.js` 保持 WebGL2 主路径，避免实验性分支拖累稳定性。

---

## 4. Minecraft Dungeons 式斜俯视体素遮挡与光照方案

> 说明：Minecraft Dungeons 的官方文章《The Road to Dungeons》重点介绍的是房间模板与程序化关卡搭建工具，并未公开其完整光照/相机渲染源代码（见第 9.1 节）。以下方案是面向浏览器 WebGL2 的通用斜俯视体素工程架构 `[建议]`。

### 4.1 相机与空间比例

- **低 FOV 长焦透视（Pseudo-Isometric）优先于纯正交相机**：纯正交虽无透视畸变，但深度精度分布不均且近景体素立体感偏弱；`[建议]` 原型对比 `FOV 22°–30°` 长焦透视与正交投影，固定俯角约 `35°–42°`、偏航角 `45°`（或提供 90° 步进旋转，避免持续自由旋转暴露背面缺面与 UI 方向迷失）。
- **逻辑坐标映射**：沿用现有 `32 logical px = 1.0 voxel`（或 `1 tile = 1.0m`），保证网络同步字段、碰撞矩形、巡逻半径与 2D 版一一对应。

### 4.2 遮挡处理（防「树冠/高墙/屋顶挡住主角与队友」）

按遮挡物类型分层处理，避免全图开启昂贵的半透明混合排序：

1. **屋顶与地下顶板（整层/分区裁切）**：
   - 建筑按 `ground / walls / props / roof` 分层建模或打材质组；玩家进入门口阈值/室内包围盒时，整片屋顶做快速淡出或沿 `y` 裁剪高度下切。
   - 地下洞穴（如 `cave:underworld`）默认**不渲染顶棚实心方块**，改为边缘厚重石壁剖面 + 顶部黑边遮罩（cutaway skirt），营造经典地牢横截面质感。
2. **相机到玩家视锥内的树木/立柱/高墙（Ordered Dither 镂空）**：
   - 不建议把整棵树转为 `transparent: true` Alpha 混合（会引发深度排序闪烁与移动端 Fill-rate 暴增）。
   - `[建议]` 在不透明片元着色器中使用 **4×4 Bayer 矩阵有序抖动（Screen-door transparency / discard）**：对「相机→主角（及近景队友）连线圆柱/胶囊体」内的遮挡体素按距离渐进 `discard`，保留正确深度写入且零排序成本。
3. **轮廓保底**：主角、队友与关键交互对象可叠加轻量背面描边或遮挡穿透剪影（仅针对关键角色少量 Draw Call，低端档可关闭）。
4. **可交互目标防误点**：Raycast 点击寻路/拾取时忽略已被裁切或处于 Dither 区域内的遮挡块，确保门、箱子与掉落物点选准确。

### 4.3 光照、阴影与氛围

| 光照层 | 推荐实现 | 成本与视觉价值 |
| --- | --- | --- |
| **体素烘焙顶点 AO（Baked Vertex AO）** | 在 Chunk 网格化阶段检查每个顶点的 3 个相邻方块（边/边/角），写 `0.0–1.0` AO 值到顶点色或属性中（经典 Minecraft 四级拐角暗化），并翻转四边形对角线避免插值伪影。 | **性价比最高**：几乎零运行时开销，立刻消除体素「塑料平板感」。 |
| **主方向光 + 量化阴影贴图（Snapped Shadow Map）** | 1 盏太阳/月光 `DirectionalLight`（开启正交阴影贴图），阴影相机中心**按世界纹素步长对齐（Texel Snapping）**，彻底消除斜俯视移动时阴影边缘闪烁。 | 视觉核心：赋予树影、屋檐与角色贴地感；需在移动端严格限制分辨率与覆盖半径。 |
| **半球环境光（HemisphereLight）** | 天空冷色 + 地面暖色（或洞穴暗紫灰），配合线性雾/高度雾（Exponential/Height Fog）拉开远近层次。 | 极低开销，确保阴影面不死黑。 |
| **局部点光源（火把/灯笼/矿晶/撤离信标）** | 严格限额（同时活跃动态点光源上限低端 `0`、中端 `2–4`、高端 `6–8`）；其余静态暖光用**顶点烘焙光照图 / 自发光贴图（Emissive）+ 地面假光斑贴花**替代。 | 避免 WebGL2 前向渲染片元着色器爆炸。 |
| **后处理（ToneMapping / Bloom）** | ACES Filmic 色调映射必开（成本极低）；Bloom（泛光）仅高端/桌面档可选启用，低中端用假光晕 Billboard 精灵替代。 | 守住移动端带宽红线。 |

---

## 5. 移动端分档策略与性能验证场景

> `[已定]` 本节**不承诺任何具体 FPS 目标**；所有档位参数均为后续原型实验起点（`[实验]`），必须经真机实测与热节流观察后校准。

### 5.1 移动端渲染分档建议（`[建议]` / `[实验]`）

| 维度 | 低端档（Low / 省电） | 中端档（Mid / 移动默认） | 高端档（High / 桌面与旗舰机） |
| --- | --- | --- | --- |
| **渲染像素比（DPR）** | 锁定 `min(devicePixelRatio, 1.0)`（或动态 0.75–1.0） | `min(devicePixelRatio, 1.5)` | `min(devicePixelRatio, 2.0)` |
| **视距 / 活跃 Chunk 半径** | `16×16` 块粒度，视距约 2–3 chunk 缓冲 | 3–4 chunk 缓冲 | 4–6 chunk 缓冲 |
| **阴影方案** | 关闭实时阴影贴图，改用**角色脚下圆形接触阴影贴花 + 静态烘焙 AO** | `1024×1024` `PCFShadowMap`（紧贴视口半径，低频/量化更新） | `2048×2048` `PCFSoftShadowMap`（可选更高阴影覆盖半径） |
| **动态点光源上限** | `0`（全部使用自发光/烘焙光色 + 贴花） | `2–4`（按离主角距离挑选） | `6–8`（火把/信标/技能闪光） |
| **体素 AO / 纹理** | 烘焙顶点 AO 开启；图集 `NearestFilter`（像素锐利，无各向异性开销） | 烘焙顶点 AO 开启；图集 `NearestFilter` + Mipmap 防远景闪烁 | 同中端，可选更细腻的法线/粗糙度微表面图（仍控纹理总量） |
| **遮挡处理** | 屋顶整层切换隐藏 + 简单圆形剔除 | 屋顶淡出 + 4×4 Bayer Dither 遮挡 | 同中端 + 关键角色遮挡剪影描边 |
| **后处理（Bloom/抗锯齿）** | 关闭 MSAA 后处理与 Bloom，仅 ACES ToneMapping | 关闭 Bloom，视硬件开轻量 FXAA 或仅靠 DPR | 可选半分辨率 Bloom + ACES ToneMapping |
| **每帧 Chunk 重建预算** | Worker 离线构网格，主线程每帧最多提交 `1` 个 Chunk 上传 GPU | 每帧最多 `2` 个 Chunk | 每帧最多 `4` 个 Chunk |
| **自动降级保护** | 连续采样出现严重卡顿/升温时自动下调 DPR、关闭动态阴影，并提示用户可一键切回 **2D 模式** | 同左 | 同左 |

### 5.2 性能验证场景矩阵（基准测试草案，`[实验]`）

后续在获得**许可清楚的用户提供模型或原创低模替身**后，按以下 5 个可复现场景在桌面核显/独显 + 中低端 Android + iOS Safari（重点观察内存与热重载）上采集数据：

| 场景编号 | 场景描述 | 重点压测项 |
| --- | --- | --- |
| **S1 城镇广场** | 模拟清溪级街区：多栋多层原创体素建筑（含屋顶隐藏/进入室内）、NPC 与替身走动、阴影与石木路面 | Draw Call、阴影贴图覆盖与边缘闪烁、屋顶切换抖动、Dither 遮挡开销 |
| **S2 森林与海岸边界** | 密集树冠 + 高草群（InstancedMesh）+ 岸线水体 + 远近雾效，快速斜向平移跨越 Chunk 边界 | Worker 网格化耗时、GPU 上传顿挫（stutter）、Alpha discard 过度绘制、内存增长 |
| **S3 地下洞穴剖面** | 模拟 `cave:underworld` 通道：顶棚裁切石壁剖面 + 多盏静态暖光与动态点光源 + 撤离信标粒子 | 前向点光源着色器耗时、暗部对比度、遮挡物 Raycast 准确性 |
| **S4 四人共斗高负载** | 4 名训练家替身 + 多只跟随/敌对骨骼替身同屏 + 技能粒子特效 + DOM 战斗/联机面板叠加 | 骨骼蒙皮 CPU/GPU 开销、WebGL 与 DOM 合成开销、频繁切换状态是否掉帧或 GC 抖动 |
| **S5 连续跑图热压测** | 固定路线循环移动 + 切换地表/室内/地下层（模拟长时间单局），关注 10–15 分钟稳态表现 | **热节流曲线**、纹理/Geometry 泄漏（反复进出层后内存是否回落）、iOS Safari 标签页是否被强杀重载 |

**建议记录的核心量化指标**（均不预设达标 FPS 数字）：
- 帧时间分位数：`p50 / p95 / p99`（ms）与最长单帧卡顿（Max Spike ms）；
- 渲染统计：`Draw Calls`、`Triangles`、`Active Geometries / Textures`（用于抓泄漏）；
- 内存指标：JS Heap 占用、估算 GPU 纹理/缓冲显存、Worker 传输字节；
- 加载与编译：首屏可交互时间（TTI）、3D 分包下载大小（gzip）、首帧着色器编译卡顿（ms）。

---

## 6. 工作量估算、阶段拆分与主要风险

> 说明：以下为 `[建议]` 的相对工程量区间（以单名熟悉 JS/WebGL2 与本仓库的开发者为基准，不含正式商业级 3D 美术生产与外部授权审批周期）。

### 6.1 分阶段里程碑与工作量区间

| 阶段 | 核心交付 | 依赖与素材前提 | 粗估区间 |
| --- | --- | --- | --- |
| **Phase 0：渲染抽象与合规替身** | 从 `raid28.js`/`main.js` 抽离最小 `RendererAdapter` 接口；增加 `2d / voxel` 开关与 WebGL 丢失自动回退；准备原创方块/低模替身 | 无外部模型依赖；不改线上默认 2D | **1–2 周** |
| **Phase 1：体素内核与斜俯视原型** | Three.js WebGL2 动态分包；基于现有 `world28` 网格挤出的原型地形；Worker Mesher + 剔除隐藏面 + Vertex AO；量化阴影 + Bayer Dither 遮挡 | 依赖 Phase 0 | **2–4 周** |
| **Phase 2：原创模块化建筑与光照分档** | 屋顶/室内分层裁切、地下剖面渲染、低/中/高三档切换与动态 DPR、S1–S5 基准场景实测报告 | 依赖 Phase 1 + `PE-048` 地图设计规范（另派） | **3–5 周** |
| **Phase 3：联机同步与云档回归** | 接入现有 `online29`/`party29`/`trade36`/`home32` 数据流，双端/多端坐标与撤离、交易、切回 2D 回归 | 依赖 Phase 2 | **2–3 周** |
| **Phase 4：角色动画系统与正式资产管线** | glTF 骨骼动画状态机适配（`IDLE`/`WALK`/`RUN`/`SLEEP`/`BATTLE` 等）；若用户未来另行提供**授权清晰**的角色模型再接入验证 | 强依赖合规美术/模型来源；**未解决授权前不得引入受保护角色模型** | **3–6+ 周（视资产复杂度）** |

**总计粗估**：仅验证「斜俯视体素场景 + 原创替身 + 保留现有云档联机与 2D 回滚」的工程原型约 **8–14 周**；若叠加完整 3D 美术重构、特效、动画与 `PE-048` 立体大地图，总周期将显著拉长。

### 6.2 关键风险登记与缓解措施

| 风险 | 严重度 | 缓解措施 |
| --- | --- | --- |
| **IP 与素材合规风险（Cobblemon / 宝可梦）** | **高（阻断项）** | 严守第 8 节红线：不下载/转用未授权资产，不公开分发受保护内容；原型仅用原创几何替身或用户提供的清晰授权模型。 |
| **Sites Worker 脚本内联体积上限** | **高** | `sites-build.mjs` 将产物 base64 嵌入 `dist/index.js`；引入 Three.js、纹理与 glTF 后须先实测 Worker 大小限制，必要时将大资源拆分至允许的外部静态存储或保持极简程序化纹理。 |
| **移动端 WebGL2 内存/热节流与 iOS Safari 重载** | **高** | 动态分包 + 低端档禁用阴影贴图/Bloom + 切换层时严格 `dispose()` Geometry/Material/Texture + `webglcontextlost` 自动回退 2D。 |
| **匿名访问状态异常（`r38Anon.txt`）** | **高（待核查）** | 本次无凭证 GET `emerald-bay-expedition.toon7788554.chatgpt.site` 返回 `200 OK` 无跳转域名；未检视响应体前不得视作私密隔离已生效，需由负责人人工确认。 |
| **着色器编译首帧顿挫（Shader Compilation Stutter）** | **中** | 控制材质变体数量（合并为少数自定义 Shader/Atlas 材质），进图前做一次轻量 `compileAsync` 预热。 |
| **逻辑与表现层分叉导致双端不同步** | **中** | 强制所有碰撞、门禁、撤离、寻路半径仍以共享逻辑网格坐标运行；3D 仅作为只读视图与输入射线转换层。 |
| **范围蔓延（同时做 3D 渲染 + 全新地图 + 新战斗镜头）** | **中** | 严格分期：先做「3D 探索大地图 + 既有 UI/战斗面板」，不一次性推翻战斗与家园 UI。 |

---

## 7. 保留云档、联机、交易与 2D 一键回滚方案

### 7.1 后端与存档零破坏策略（`[建议]`）

- **保持 `sites-backend/` 接口与 3 份 D1 迁移零改动**：
  - `GET /api/me`、`POST /api/profile`、`POST /api/save`（`rev` 乐观锁、`≤256 KB`）、`POST /api/room/create|join|sync|leave`、`POST /api/room/trade` 全部继续使用现有 JSON 结构。
- **坐标与分层契约不变**：
  - 联机 `state` 与 `room_events` 继续同步 `(x, y, layerKey, dir, moving, ...)` 逻辑像素坐标与 `cave:underworld` 等层键。
  - 3D 侧仅通过纯函数映射：`vx = x / 32`, `vz = y / 32`, `vy = getSurfaceElevation(x, y, layerKey)`。这样即使 1 名玩家在 3D 模式、另 1 名队友回滚到 2D 模式，理论上面向同一后端房间仍可同层移动、共斗与交易（`[实验]` 需后续双端验证）。
- **存档字段向后兼容**：
  - 渲染模式偏好**不写入核心业务存档**（仅存本地 `localStorage` 或 URL 参数如 `?render=2d|voxel`），防止 3D 实验参数污染 D1 正式存档或引发 `normalizeStateObj` 校验问题。

### 7.2 2D 回滚机制与触发条件

- **默认保守**：构建主入口仍默认加载 `2d`（零额外 Three.js 下载）；只有显式开启实验开关时才动态 `import('./voxel/index.js')`。
- **渲染适配接口（示意）**：
  - 统一 `mount(container, callbacks)` / `syncState(snapshot)` / `setQuality(tier)` / `pickGround(clientX, clientY)` / `dispose()`。
  - 任何切换（`voxel -> 2d`）前先销毁 WebGLRenderer、释放 GPU 资源并解除事件监听，确保不会同时跑两路渲染循环。
- **自动/手动回退触发条件**：
  1. 浏览器不支持 WebGL2 或初始化报错；
  2. 触发 `webglcontextlost` 且恢复失败；
  3. 用户在设置面板点击「切回 2D 画面」；
  4. 持续严重卡顿触发降级提示且用户确认回退。

---

## 8. Cobblemon 模型格式、骨骼动画、Molang 与许可证边界（重点）

> **严正声明**：本文仅依据官方公开仓库/文档/政策摘要进行**架构与合规评估**。**不下载、不转用、不附带任何 Cobblemon 模型/贴图/动画素材，也不提供任何解包或资源提取方法。**

### 8.1 模型格式、骨骼动画状态与 Molang 技术评估（概念级）

根据 Cobblemon 官方 Wiki《Animation Replacement》与 Poser/Bedrock 文档（公开索引核对）：

1. **资源组成与格式**：
   - **几何体（`.geo.json`）**：沿用 Minecraft Bedrock 实体几何标准，定义骨骼层级（root bone 需与实体标识同名小写）、立方体 UV 映射以及挂载定位点（`locators`，例如坐骑/特效挂点 `seat_1` 等）。
   - **动画（`.animation.json`）**：标准 Bedrock 关键帧动画文件，命名规范如 `animation.<entity>.<type>`（覆盖待机、行走、奔跑、游泳、飞行、浮空、睡眠、战斗动作等）。
   - **贴图（`.png`）**：低分辨率像素贴图配合最近邻采样（Nearest）。
   - **Resolver 与 Poser（`.json`）**：Cobblemon 并非只靠单一模型文件运行，而是通过 `resolver` 与 `poser` 配置把状态映射到具体动画与骨骼变换；官方 Wiki 特别指出，硬编码官方实体通常需通过新建克隆 Poser 文件完成完整替换配置。
2. **核心状态机概念（`poseTypes` 与 `transformedParts`）**：
   - `poseTypes`：把模型动画按运动/行为状态归类，如 `STAND`、`WALK`、`SWIM`、`FLY`、`FLOAT`、`SLEEP`、`LAND` 等；同一 `poseType` 还可再用条件区分常态待机与战斗待机。
   - `transformedParts`：允许在不改原关键帧的前提下，按状态调整某骨骼的位置、旋转或可见性（`isVisible`，例如战斗/非战斗切换显示特定附着部件）。
3. **Molang 表达式与查询函数**：
   - Cobblemon 在 Poser 中使用扩展后的 Bedrock Molang 表达式（`q.` 前缀查询）：
     - `q.bedrock` / `q.bedrock_primary` / `q.bedrock_stateful`：驱动基础动画与主覆盖动画播放；
     - `q.bedrock_quirk` / `q.bedrock_primary_quirk`：在待机/移动等状态上叠加随机眨眼、抖动或小动作；
     - `q.look`、`q.array`、`q.random`、`q.curve`：用于视线追踪、随机动画池与缓动曲线。
4. **独立 Web 项目（Three.js）接入的技术代价**：
   - Three.js **不原生支持** Bedrock `.geo.json` / `.animation.json` / Cobblemon Poser / Molang 运行时。
   - 若未来在**完全获授权或原创自建**前提下希望复用「Blockbench → 骨骼动画」工作流，有两条工程路径：
     - **路径 A（推荐，更通用）**：在创作工具端直接导出标准 **`glTF 2.0`（`.glb`）**（骨骼 + 蒙皮/节点层级 + 动画剪辑），Three.js 用原生 `GLTFLoader` + `AnimationMixer` 播放，另配极简 JSON 状态机表（对应 `IDLE`/`WALK`/`ATTACK`/`SLEEP`）。
     - **路径 B（高成本，不建议自研全套）**：编写 Bedrock JSON 子集加载器与受限 Molang 沙盒解释器（严禁用 `eval`），仍需处理坐标系转换、立方体 Pivot/旋转顺序差异、动画混合权重与 `quirk` 定时器。

### 8.2 许可证边界与知识产权分析（`[已定]` 法律红线）

必须严格区分 **三层不同权利**——**项目源码许可 ≠ 美术素材库许可 ≠ 底层角色 IP 权利**：

| 权利层 | 核对来源 | 核对摘要 | 对本独立网页项目的含义 |
| --- | --- | --- | --- |
| **1. Cobblemon 主仓源码** | `https://gitlab.com/cable-mc/cobblemon` | 开源许可为 **MPL-2.0**（Mozilla Public License 2.0）。 | 仅涵盖其 Mod **源代码**；**不赋予任何美术模型、贴图、声音或宝可梦角色 IP 的使用权**。且 MPL-2.0 为文件级弱传染开源许可，若复制修改代码需遵守其分发与声明条款。 |
| **2. Cobblemon 素材库许可** | `https://gitlab.com/cable-mc/cobblemon-assets/-/blob/master/LICENSE` | 公开检索摘要多处标注 `cobblemon-assets` 美术素材（模型、贴图、动画）采用 **CC BY-NC 3.0**（署名-非商业性使用）`[待人工核对原仓库最新 LICENSE 全文与具体 SPDX 版本]`。 | 即使仅看素材库许可，也要求**署名 + 非商业**，且仍受其 Fair Use 政策与上游 IP 权利约束；**非商用不当然等于取得跨平台独立游戏或再分发授权**。 |
| **3. Cobblemon Fair Use — Policy I** | `https://cobblemon.com/en/fairuse`（**Policy I**） | **Policy I** 明确限制 Cobblemon 素材的使用边界：仅限非商业用途（Non-Commercial Use）；仅限个人或非商业有限复制（Limited Copying），**未经明确书面同意不得分发、出售或修改**；须正确署名且不得暗示官方背书（Attribution）；**未经明确书面同意不得创作衍生作品（Derivative Works，含改编、混剪、改写等）**；保留维权与追责权利（Enforcement）。对照其 **Policy II**，后者专用于「使用 Cobblemon Mod 平台的 **Minecraft 服务器**」生态，**不适用于独立非 Minecraft 网页项目**。 | **本项目的「独立 Web 游戏」既不是 Minecraft 服务器，也无法跳过 Policy I 中「未经书面同意不得修改/制作衍生作品/分发」的限制。** 哪怕仅用于展示或原型，也不能视作获准搬用。 |
| **4. The Pokémon Company 官方权利立场** | `https://support.pokemon.com/hc/en-us/articles/360000634094`（*Can I use Pokémon images or materials?*） | 官方明确表示：**无法审核使用宝可梦知识产权（含角色、名称、设计与图像）的请求，并要求创作者不要在任何项目中以任何方式使用或关联宝可梦 IP。** | 宝可梦形象/名称/设计的底层版权与商标权属于权利方，**任何第三方开源仓库或同人 Mod 都无权向我们转授宝可梦角色 IP 授权**。 |

### 8.3 关于「仅本人内测」与「非商用」的关键纠偏（`[已定]`）

1. **「非商用」不当然等于授权**：未收费、无内购、无广告，只能说明不涉及部分商业化红线，**不能消除未经授权复制、修改、改编他人美术资产（Policy I）或使用受保护角色 IP（官方条款 `360000634094`）的侵权风险**。
2. **「仅本人内测 / 非公开」不等于可任意使用**：尽管用户已将站点范围收紧为仅本人内测（见 `REQUIREMENTS.md` `PE-047`），**非公开访问并不能替代明确授权**，只能降低公开传播暴露面，不得据此认定可以自由导入、改写或托管 Cobblemon 模型与未授权受保护角色资产。
3. **本仓库后续 3D 验证的合规执行路径**：
   - `[已定]` 后续体素渲染、阴影遮挡、骨骼状态机与性能基准测试，**仅使用用户自行提供且许可清楚的模型（如自绘原创 glTF/体素模型、明确 CC0 且不含受保护角色 IP 的通用替身），或纯程序生成的原创几何替身（placeholder rigs）**。
   - 不从 Cobblemon 仓库、Mod 包或外站下载、抓取、转换或托管受保护角色模型与资源。

---

## 9. 外部参考案例调研（技术思路借鉴，非素材/代码照搬）

> 再次说明：独立地图布局与地形设计由 `PE-048` 另行派工；本节仅提炼渲染控制、相机、城建数据流与地形管线的工程启示。

### 9.1 *The Road to Dungeons*（Minecraft 官方博客）

- **链接**：`https://www.minecraft.net/en-us/article/the-road-dungeons`
- **核对内容**：主要介绍 *Minecraft Dungeons* 的**房间级程序化关卡生成**——关卡设计师在原版 Minecraft 内使用自定义画刷编辑器搭建手工精修的房间/布景片（set pieces），运行时按池组合拼接，并用**固定地标房间（fixed landmark pieces）+ 随机房间（random pieces）**建立方向感与节奏。
- **注意边界**：该文章**并未**详述斜俯视相机参数、Shader 光照或遮挡剔除源码细节，引用时不得臆测其未披露的渲染实现。
- **对本项目的借鉴**：未来 `PE-048` 若转向 3D 区块生成，建议采用「**手工原创模块房间 + 固定地标 + 规则化连接**」，避免纯随机噪声造成无规划的荒地或断路。

### 9.2 `yyz729/dungeons-controls`（Dungeons Controls Mod）

- **链接与核对状态**：原指 `github.com/yyz729/dungeons-controls`，公开检索中该 GitHub 精确路径**未检索到活跃公开索引**`[待人工核对]`；同名作者 `yyz729` 在 CurseForge 发布有 **Dungeons Controls**（MC `1.21.1`，Fabric/NeoForge 客户端 Mod）。
- **核心设计要点**：
  - *Minecraft Dungeons* 式平滑斜俯视第三人称相机（可调俯角、偏航、缩放与中键旋转）；
  - 点击地面移动/朝向、点击敌人攻击与点击交互/拾取（兼顾键鼠体验）；
  - **遮挡淡出（Occlusion Fading）**：当方块挡在相机与角色之间时进行淡出保持视野清晰。
- **对本项目的借鉴**：
  - 移动操作上可支持「**虚拟摇杆 + 点地移动/交互射线**」双输入；
  - 遮挡处理可参考其「仅对视线阻挡体做衰减」，但 WebGL2 移动端优先用 **Dither discard** 而非大量半透明混合（见第 4.2 节）。

### 9.3 `IsometricCameraMod`（`MokonaNico/IsometricCameraMod`）

- **链接与许可核对**：GitHub 存在 `MokonaNico/IsometricCameraMod`（Minecraft Forge 等距截图工具）；**仓库未见显式开源 `LICENSE` 文件**（按默认版权法则视为保留所有权利 / All Rights Reserved，**仅作概念参考，严禁复制代码**）`[待人工核对]`。
- **核心设计要点**：通过替换投影矩阵实现真等距/正交视图（常用于展示与战术截图）。
- **对本项目的借鉴**：对比正交矩阵与低 FOV 长焦透视矩阵（`22°–30°`）在体素阴影精度、近景立体感与拾取射线上的差异；正交镜头适合「全景导出图/战术小窗」，常玩主相机建议优先测试低 FOV 长焦透视。

### 9.4 `The Lost Cities`（`McJtyMods/LostCities`）

- **许可与核对**：MIT License（Java，Minecraft 城市世界生成 Mod，支持数据驱动数据包）。
- **架构亮点**：
  - `palette`（字符到方块/材质的调色盘映射表）；
  - `building` / `part`（按水平楼层切片堆叠建筑）；
  - `multibuilding`（跨多 Chunk 的大型地标复合建筑）；
  - `citystyle`（街道宽度、建筑高度/深度限制、公园与建筑池的全局城市规则）。
- **对本项目的借鉴**：其「调色盘 + 切片模块 + 复合地标 + 城区风格」是极佳的**纯数据驱动原创建筑管线**，天然支持按楼层 `y` 切片隐藏屋顶与室内二楼，非常适合作为 `PE-048` 城区与地下多层结构的设计参考（不依赖其代码）。

### 9.5 `TerraForged`（`TerraForged/TerraForged`）

- **许可与核对**：MIT License（Java，写实地形生成 Mod；社区有现代化分支如 ReTerraForged）。
- **架构亮点**：
  - 基于数学高度场（`heightmap`）+ 程序化修饰器（`filters`）分层塑造大陆、山脊与谷地；
  - 模拟水力侵蚀（`erosion`）沿坡度冲刷河谷并堆积砂砾；
  - 蜿蜒连续的河网系统（`river`），避免死板直切网格线。
- **对本项目的借鉴**：未来从平坦 2D 网格过渡到起伏体素地貌时，可在离线工具链生成「**连续高度场 + 河道雕刻 + 岸线平滑渐变**」JSON 数据，减少人工铺砖接边缺陷；运行时浏览器只读烘焙后地形数据，不在客户端重跑昂贵侵蚀算法。

---

## 10. 来源链接核对表

| 来源 URL | 核对状态（2026-12-25） | 核对要点 / 限制说明 |
| --- | --- | --- |
| `https://gitlab.com/cable-mc/cobblemon` | 索引已核对 | 主仓源码许可：MPL-2.0；不含美术资产与角色 IP 授权。 |
| `https://gitlab.com/cable-mc/cobblemon-assets/-/blob/master/LICENSE` | 索引摘要核对 `[待人工核对]` | 公开摘要多处标注 `cobblemon-assets` 为 CC BY-NC 3.0；因未直接抓取原始文件正文，法务定论前请人工打开原 URL 核对当前分支确切许可条款与版本。 |
| `https://wiki.cobblemon.com/index.php?title=Tutorials%2FAnimation_Replacement` | 索引已核对 | 核对 `.geo.json` / `.animation.json` / `resolver` / `poser` 关系及克隆替换流程、`poseTypes`、`transformedParts` 与 `q.bedrock*` Molang 函数。 |
| `https://cobblemon.com/en/fairuse` | 索引已核对 | 核对 **Policy I**（非商业、有限复制、署名、禁未经书面同意修改/衍生/分发、维权保留）及与仅限 MC 服务器的 **Policy II** 的边界。 |
| `https://support.pokemon.com/hc/en-us/articles/360000634094` | 索引已核对 | *Can I use Pokémon images or materials?*：官方不审核使用宝可梦 IP（角色/名称/设计）的请求，并要求不得在项目中以任何方式使用或关联。 |
| `https://www.minecraft.net/en-us/article/the-road-dungeons` | 索引已核对 | 核对内容聚焦程序化房间拼装、原版 MC 自定义编辑器与固定地标；未覆盖底层光照/等距相机实现。 |
| `https://github.com/yyz729/dungeons-controls`（对照 CurseForge） | 部分核对 `[待人工核对]` | GitHub 精确路径未见公开索引；CurseForge 有 `yyz729` 的 *Dungeons Controls*（MC 1.21.1，点击移动/等距相机/遮挡淡出）。源码许可未确认，仅参考交互概念。 |
| `MokonaNico/IsometricCameraMod`（GitHub） | 索引已核对 `[待人工核对]` | 正交/等距投影截图 Mod；未发现显式 `LICENSE` 文件，按保留所有权利处理，禁抄代码。 |
| `McJtyMods/LostCities`（GitHub） | 索引已核对 | MIT License；核对 `palette`/`building`/`multibuilding`/`citystyle` 数据驱动切片架构。 |
| `TerraForged/TerraForged`（GitHub） | 索引已核对 | MIT License；核对 `heightmap`/`erosion`/`filters`/`river` 地形管线概念。 |
| Godot 4 Web 导出 / Three.js WebGL2 | 索引已核对 | Godot 4.3+ 默认单线程规避 `SharedArrayBuffer`/`COOP`/`COEP` 与 iOS 死锁，但基础 WASM 仍约 `15–40 MB`（压缩约 `4–10 MB`）；Three.js 为数百 KB 级 JS。 |
