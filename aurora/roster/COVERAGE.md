# aurora/roster 素材覆盖清单（PE-008 / PE-005R 补齐）

> **合规声明**：本清单仅盘点与映射本仓库已提交素材（`main@e87275e` 增量提取至 `aurora/user-art/`，既有 18 只 PMD 行走图继续引用 `public/assets/pmd/`），**未下载任何外部受保护素材，未生成任何图片，未引入代码或音乐**。项目严格保持个人免费非营利同人演示定位；Pokémon 相关角色与名称版权归 Nintendo / Creatures Inc. / GAME FREAK inc. / The Pokémon Company 所有，如权利方要求须立即下架。

## 1. 汇总统计

| 维度 | 数量 | 说明 |
| --- | :---: | --- |
| 映射槽位总数（`ROSTER_COUNT`） | **46** | 槽位 `0..3` 核心角色 + 其余 `42` 个槽位（42 只 MVP 物种 + 4 只原 PMD 额外物种，槽位顺序 100% 保留） |
| MVP 42 只清单覆盖（`inMvp42`） | **42 / 42** | 与 `src/core/data/species.ts` 100% 一致，正/背/图标/行走全部齐备 |
| 原额外 PMD 物种（`extraPmd`） | **4** | `0004` 小火龙、`0007` 杰尼龟、`0054` 可达鸭、`0133` 伊布（PE-005R 已补齐 `user-art` 正/背战斗图、小图标与动图） |
| 完整无降级（`user-art` + `PMD Walk`） | **46 / 46** | 战斗正背图、图标、8 向行走动画全部命中真实独立素材（注：`0054` Walk 与 Idle 字节相同） |
| 仅行走降级（`walkDegraded`） | **0** | 原缺的 28 只已由 `aurora/user-art/pmd/{padded}/Walk-Anim.png` 全部补齐 |
| 战斗/图标降级（`battleDegraded` / `iconDegraded`） | **0** | 原缺的 4 只（`4/7/54/133`）已由 `aurora/user-art/battle-sprites/` 全部补齐 |
| 存在任一降级（`degraded`） | **0** | PE-005R 补齐前为 32 只降级，现全部清零 |
| `user-art/battle-sprites/` 全量提取 | **151 / 151** | 初代 151 只 × 7 目录 = `1,057` 个图片（PE-005R 新增 109 只 × 7 = 763 个）；未入槽的其余 105 只见第 4 节 |

### 资源体积与打包策略

- `aurora/roster/index.js` 静态 ES 导入仅包含 46 槽位的静态 PNG：
  - `user-art` 46×3 = **138** 张（`front-static` + `back-static` + `icon`）= **94,070 B**（91.9 KB）
  - 既有 `public/assets/pmd/` **18** 张 `Walk-Anim.png` = **193,092 B**（188.6 KB）
  - PE-005R 提取 `aurora/user-art/pmd/` **28** 张 `Walk-Anim.png` = **330,575 B**（322.8 KB）
  - 合计 **184 张 PNG = 617,737 B（603.3 KB）**
- `aurora/user-art/battle-sprites/{front,back,shiny-front,shiny-back}/*.gif`（151×4=604 个 GIF，含 PNG 共 1,057 个文件 / 22,248,274 B ≈ 21.22 MB）**不静态导入**，46 槽位仅在 `animatedAssets` 中保留仓库相对路径元数据，避免撑大 Vite 产物。
- `aurora/mon.js` 启动时仅预加载槽位 `0..3`；槽位 `4..45` 按需懒加载（另导出 `preloadMon` / `preloadAllMons`）。

## 2. 接口兼容说明（`aurora/mon.js`）

- 保留导出：`names`（46 项数组）、`dexIds`（46 项数组）、`icons`（46 项数组）、`drawMon(ctx, id, x, y, size, back = false, t = 0)`、`drawIcon(ctx, id, x, y, size)`。
- 槽位 `0..3` 固定为：`0=小火龙(4)`、`1=杰尼龟(7)`、`2=妙蛙种子(1)`、`3=波波(16)`；槽位 `4..45` 顺序与 PE-008 完全一致。
- 保留新增导出：`drawWalk`、`drawMonByDex`、`drawIconByDex`、`drawWalkByDex`、`getMonMeta`、`getMonMetaByDex`、`preloadMon`、`preloadAllMons`，以及透出 `ROSTER`、`ROSTER_BY_DEX`、`ROSTER_COUNT`、`ROSTER_STATS`、`PMD_DIRECTIONS`、`getRosterEntry`、`getRosterEntryByDex`。
- **升级变化**：`icons[0] / icons[1] / icons[17] / icons[39]` 现已全部指向真实 40×30 `user-art/battle-sprites/icon/{id}.png`，不再是 PMD 图集；`frontFrame` / `backFrame` / `iconFrame` 全量 46 槽位均为 `null`。

## 3. 全量 46 只覆盖明细表

| 槽位 | 图鉴号 | 名称 | MVP42 | 战斗正/背图来源 | 小图标来源 | 行走图来源 | 降级 | 备注 |
| :---: | :---: | --- | :---: | --- | --- | --- | :---: | --- |
| 0 | 4 | 小火龙 | 否 (原PMD额外) | `user-art/front-static/4.png` · `back-static/4.png` | `user-art/icon/4.png` | `public/assets/pmd/0004/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐正/背/图标 |
| 1 | 7 | 杰尼龟 | 否 (原PMD额外) | `user-art/front-static/7.png` · `back-static/7.png` | `user-art/icon/7.png` | `public/assets/pmd/0007/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐正/背/图标 |
| 2 | 1 | 妙蛙种子 | 是 | `user-art/front-static/1.png` · `back-static/1.png` | `user-art/icon/1.png` | `public/assets/pmd/0001/Walk-Anim.png` (40×40×6帧×8向) | 否 | 完整 |
| 3 | 16 | 波波 | 是 | `user-art/front-static/16.png` · `back-static/16.png` | `user-art/icon/16.png` | `public/assets/pmd/0016/Walk-Anim.png` (32×32×5帧×8向) | 否 | 完整 |
| 4 | 3 | 妙蛙花 | 是 | `user-art/front-static/3.png` · `back-static/3.png` | `user-art/icon/3.png` | `user-art/pmd/0003/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 5 | 10 | 绿毛虫 | 是 | `user-art/front-static/10.png` · `back-static/10.png` | `user-art/icon/10.png` | `user-art/pmd/0010/Walk-Anim.png` (32×32×3帧×8向) | 否 | PE-005R 补齐行走图 |
| 6 | 12 | 巴大蝶 | 是 | `user-art/front-static/12.png` · `back-static/12.png` | `user-art/icon/12.png` | `user-art/pmd/0012/Walk-Anim.png` (32×56×12帧×8向) | 否 | PE-005R 补齐行走图 |
| 7 | 13 | 独角虫 | 是 | `user-art/front-static/13.png` · `back-static/13.png` | `user-art/icon/13.png` | `user-art/pmd/0013/Walk-Anim.png` (32×40×3帧×8向) | 否 | PE-005R 补齐行走图 |
| 8 | 15 | 大针蜂 | 是 | `user-art/front-static/15.png` · `back-static/15.png` | `user-art/icon/15.png` | `user-art/pmd/0015/Walk-Anim.png` (32×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 9 | 18 | 大比鸟 | 是 | `user-art/front-static/18.png` · `back-static/18.png` | `user-art/icon/18.png` | `user-art/pmd/0018/Walk-Anim.png` (32×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 10 | 19 | 小拉达 | 是 | `user-art/front-static/19.png` · `back-static/19.png` | `user-art/icon/19.png` | `user-art/pmd/0019/Walk-Anim.png` (48×40×7帧×8向) | 否 | PE-005R 补齐行走图 |
| 11 | 20 | 拉达 | 是 | `user-art/front-static/20.png` · `back-static/20.png` | `user-art/icon/20.png` | `user-art/pmd/0020/Walk-Anim.png` (40×48×6帧×8向) | 否 | PE-005R 补齐行走图 |
| 12 | 25 | 皮卡丘 | 是 | `user-art/front-static/25.png` · `back-static/25.png` | `user-art/icon/25.png` | `public/assets/pmd/0025/Walk-Anim.png` (32×40×4帧×8向) | 否 | 完整 |
| 13 | 26 | 雷丘 | 是 | `user-art/front-static/26.png` · `back-static/26.png` | `user-art/icon/26.png` | `user-art/pmd/0026/Walk-Anim.png` (40×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 14 | 43 | 走路草 | 是 | `user-art/front-static/43.png` · `back-static/43.png` | `user-art/icon/43.png` | `public/assets/pmd/0043/Walk-Anim.png` (24×40×8帧×8向) | 否 | 完整 |
| 15 | 45 | 霸王花 | 是 | `user-art/front-static/45.png` · `back-static/45.png` | `user-art/icon/45.png` | `user-art/pmd/0045/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 16 | 47 | 派拉斯特 | 是 | `user-art/front-static/47.png` · `back-static/47.png` | `user-art/icon/47.png` | `user-art/pmd/0047/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 17 | 54 | 可达鸭 | 否 (原PMD额外) | `user-art/front-static/54.png` · `back-static/54.png` | `user-art/icon/54.png` | `public/assets/pmd/0054/Walk-Anim.png` (24×40×4帧×8向) | 否 | PE-005R 补齐正/背/图标；`Walk-Anim.png` 与 `Idle-Anim.png` 字节相同（sha256: `890be6802682`） |
| 18 | 55 | 哥达鸭 | 是 | `user-art/front-static/55.png` · `back-static/55.png` | `user-art/icon/55.png` | `user-art/pmd/0055/Walk-Anim.png` (32×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 19 | 57 | 火爆猴 | 是 | `user-art/front-static/57.png` · `back-static/57.png` | `user-art/icon/57.png` | `user-art/pmd/0057/Walk-Anim.png` (32×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 20 | 58 | 卡蒂狗 | 是 | `user-art/front-static/58.png` · `back-static/58.png` | `user-art/icon/58.png` | `public/assets/pmd/0058/Walk-Anim.png` (32×40×4帧×8向) | 否 | 完整 |
| 21 | 59 | 风速狗 | 是 | `user-art/front-static/59.png` · `back-static/59.png` | `user-art/icon/59.png` | `user-art/pmd/0059/Walk-Anim.png` (32×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 22 | 60 | 蚊香蝌蚪 | 是 | `user-art/front-static/60.png` · `back-static/60.png` | `user-art/icon/60.png` | `user-art/pmd/0060/Walk-Anim.png` (32×40×5帧×8向) | 否 | PE-005R 补齐行走图 |
| 23 | 62 | 蚊香泳士 | 是 | `user-art/front-static/62.png` · `back-static/62.png` | `user-art/icon/62.png` | `user-art/pmd/0062/Walk-Anim.png` (40×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 24 | 63 | 凯西 | 是 | `user-art/front-static/63.png` · `back-static/63.png` | `user-art/icon/63.png` | `public/assets/pmd/0063/Walk-Anim.png` (32×48×8帧×8向) | 否 | 完整 |
| 25 | 64 | 勇基拉 | 是 | `user-art/front-static/64.png` · `back-static/64.png` | `user-art/icon/64.png` | `public/assets/pmd/0064/Walk-Anim.png` (40×40×4帧×8向) | 否 | 完整 |
| 26 | 65 | 胡地 | 是 | `user-art/front-static/65.png` · `back-static/65.png` | `user-art/icon/65.png` | `public/assets/pmd/0065/Walk-Anim.png` (32×40×4帧×8向) | 否 | 完整 |
| 27 | 67 | 豪力 | 是 | `user-art/front-static/67.png` · `back-static/67.png` | `user-art/icon/67.png` | `user-art/pmd/0067/Walk-Anim.png` (32×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 28 | 68 | 怪力 | 是 | `user-art/front-static/68.png` · `back-static/68.png` | `user-art/icon/68.png` | `user-art/pmd/0068/Walk-Anim.png` (32×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 29 | 74 | 小拳石 | 是 | `user-art/front-static/74.png` · `back-static/74.png` | `user-art/icon/74.png` | `user-art/pmd/0074/Walk-Anim.png` (32×32×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 30 | 76 | 隆隆岩 | 是 | `user-art/front-static/76.png` · `back-static/76.png` | `user-art/icon/76.png` | `user-art/pmd/0076/Walk-Anim.png` (32×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 31 | 92 | 鬼斯 | 是 | `user-art/front-static/92.png` · `back-static/92.png` | `user-art/icon/92.png` | `user-art/pmd/0092/Walk-Anim.png` (48×64×12帧×8向) | 否 | PE-005R 补齐行走图 |
| 32 | 93 | 鬼斯通 | 是 | `user-art/front-static/93.png` · `back-static/93.png` | `user-art/icon/93.png` | `user-art/pmd/0093/Walk-Anim.png` (32×56×10帧×8向) | 否 | PE-005R 补齐行走图 |
| 33 | 94 | 耿鬼 | 是 | `user-art/front-static/94.png` · `back-static/94.png` | `user-art/icon/94.png` | `user-art/pmd/0094/Walk-Anim.png` (32×40×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 34 | 123 | 飞天螳螂 | 是 | `user-art/front-static/123.png` · `back-static/123.png` | `user-art/icon/123.png` | `user-art/pmd/0123/Walk-Anim.png` (40×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 35 | 127 | 凯罗斯 | 是 | `user-art/front-static/127.png` · `back-static/127.png` | `user-art/icon/127.png` | `user-art/pmd/0127/Walk-Anim.png` (32×48×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 36 | 129 | 鲤鱼王 | 是 | `user-art/front-static/129.png` · `back-static/129.png` | `user-art/icon/129.png` | `public/assets/pmd/0129/Walk-Anim.png` (32×40×7帧×8向) | 否 | 完整 |
| 37 | 130 | 暴鲤龙 | 是 | `user-art/front-static/130.png` · `back-static/130.png` | `user-art/icon/130.png` | `user-art/pmd/0130/Walk-Anim.png` (88×128×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 38 | 131 | 拉普拉斯 | 是 | `user-art/front-static/131.png` · `back-static/131.png` | `user-art/icon/131.png` | `user-art/pmd/0131/Walk-Anim.png` (48×56×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 39 | 133 | 伊布 | 否 (原PMD额外) | `user-art/front-static/133.png` · `back-static/133.png` | `user-art/icon/133.png` | `public/assets/pmd/0133/Walk-Anim.png` (40×48×7帧×8向) | 否 | PE-005R 补齐正/背/图标 |
| 40 | 143 | 卡比兽 | 是 | `user-art/front-static/143.png` · `back-static/143.png` | `user-art/icon/143.png` | `public/assets/pmd/0143/Walk-Anim.png` (32×48×4帧×8向) | 否 | 完整 |
| 41 | 144 | 急冻鸟 | 是 | `user-art/front-static/144.png` · `back-static/144.png` | `user-art/icon/144.png` | `public/assets/pmd/0144/Walk-Anim.png` (88×88×4帧×8向) | 否 | 完整 |
| 42 | 145 | 闪电鸟 | 是 | `user-art/front-static/145.png` · `back-static/145.png` | `user-art/icon/145.png` | `public/assets/pmd/0145/Walk-Anim.png` (56×96×4帧×8向) | 否 | 完整 |
| 43 | 146 | 火焰鸟 | 是 | `user-art/front-static/146.png` · `back-static/146.png` | `user-art/icon/146.png` | `public/assets/pmd/0146/Walk-Anim.png` (80×96×4帧×8向) | 否 | 完整 |
| 44 | 149 | 快龙 | 是 | `user-art/front-static/149.png` · `back-static/149.png` | `user-art/icon/149.png` | `user-art/pmd/0149/Walk-Anim.png` (40×56×4帧×8向) | 否 | PE-005R 补齐行走图 |
| 45 | 150 | 超梦 | 是 | `user-art/front-static/150.png` · `back-static/150.png` | `user-art/icon/150.png` | `public/assets/pmd/0150/Walk-Anim.png` (48×56×6帧×8向) | 否 | 完整 |

## 4. 其余已提取但暂未入槽素材

1. **其余 105 只初代 `battle-sprites/`（`main@e87275e` 新增）**：已完整提取至 `aurora/user-art/battle-sprites/{front-static,back-static,icon,front,back,shiny-front,shiny-back}/`，合计 151/151 只初代宝可梦均已本地就绪。因仓库内尚无这 105 只的中文名映射表与 PMD 行走图，暂未扩展进 `ROSTER` 槽位（图鉴号：`2,5,6,8,9,11,14,17,21,22,23,24,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,44,46,48,49,50,51,52,53,56,61,66,69,70,71,72,73,75,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,124,125,126,128,132,134,135,136,137,138,139,140,141,142,147,148,151`）。
2. **FRLG 瓦片集（`main@fae19af` 新增）**：已提取至 `aurora/user-art/frlg/`：`hideout_buildings.png`（640×64，9,794 B）、`overworld.png`（640×512，8,428 B）、`poke_extras.png`（256×112，6,099 B）。未提取 `scripts/build_frlg_assets.py` 等代码文件。
3. **已知细节与验证边界**：
   - `0054` 可达鸭在 `public/assets/pmd/0054/` 与 `main@e87275e` 中的 `Walk-Anim.png` 均与 `Idle-Anim.png` 字节相同（sha256: `890be6802682`），待后续真实步行帧替换。
   - 本轮已完成 Node.js ESM 模块导入校验、46 槽位结构与渲染桩核验、184 个静态 PNG 文件存在性与 IHDR 尺寸核验（28 张新增 PMD `Walk-Anim.png` 与 `AnimData.xml` 100% 匹配）、以及 1,057 个 `battle-sprites` 图片头校验。因未执行 Vite 构建及浏览器实测，页面内渲染效果仍待集成后实测验收。
