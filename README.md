# Poké Escape（《宝可梦搜打撤》）

> [!NOTE]
> **2D 开发归档快照（`feat/aurora-rebuild`）**：包含已落盘的未完成改动，当前暂停于联验前。
> 下文历史 v1 发布记录不代表当前可访问性或当前代码已上线；站点访问和邀请码方案未随上库改变。
> 2.5D 独立规划：[docs/voxel（`docs/voxel-2-5d`）](https://github.com/KarlToon-FFAC/poke-escape/tree/docs/voxel-2-5d/docs/voxel)

> 一款**免费、非营利**的宝可梦同人网页游戏：**大地图即时探索搜打撤 + 博德之门式卷入回合制战斗**。

- **ChatGPT Sites 公开试玩版 v1（已发布，`T6` 公网业务全 8 项通过）**：<https://emerald-bay-expedition.toon7788554.chatgpt.site>（项目 `appgprj_6b2e601526c08191a903299ccbf50fd9`，Cloudflare Worker + D1，原生发布工具 `succeeded`，源归档 `f8d615b`；**新版只发 Sites**）
- **GitHub Pages 历史试玩版（不再更新）**：<https://karltoon-ffac.github.io/poke-escape/aurora/>（发布提交 `33c5caf`，Actions `51777885902`，仅保留历史双屏明暗雷版）
- **仓库地址**：<https://github.com/KarlToon-FFAC/poke-escape>
- **当前开发分支与基线**：`feat/aurora-rebuild`（v1 源归档 `f8d615b`，更早 `fc8b921`；远端 `origin/main` 停留在历史 `33c5caf`）

---

## 当前发布状态与最新要求

| 项目 | 状态与说明 |
| --- | --- |
| **ChatGPT Sites 公开 v1（当前）** | <https://emerald-bay-expedition.toon7788554.chatgpt.site>（`appgprj_6b2e601526c08191a903299ccbf50fd9`，源归档 `f8d615b`，原生工具 **`succeeded`**，含 3 项 D1 迁移）。**`T6` 公网业务全 8 项通过**（含交易刷新与 3 回合共斗；首次并行加载 TLS 连接关闭，顺序打开复测成功；脚本清理直接调退房 API 后两条延迟 `sync` 为 `403` 与 `404`）；**`J7` 十景已重拍** |
| **GitHub Pages 历史版（不再更新）** | `33c5caf`（Actions `51777885902`），仅作历史双屏明暗雷版归档（更早 `d065ce3` / `51775797449` 已取代），**不再推送新版** |
| **源码归档基线与构建入口** | `feat/aurora-rebuild` v1 源归档 `f8d615b`（更早 `fc8b921`）；开发 `npx vite --config aurora.vite.mjs`，Sites 打包 `sites-build.mjs` → `D:/git/poke-escape-sites` |
| **G3 后已完成项（R28–R37）** | **Home 家园（`PE-026`）**：`aurora/home32.js` + `home32.css` 已落盘，`T4` 实测建柜 `rev 1→2` 重载保留，`Home2` 修横屏提示遮挡；**城镇地下（`PE-037`）**：`terrain37.js`（`I6`/`I7`）八邻域接边 + `world28.js`（`A7`）+ `interiors28.js`（`B5`），`J6` 确认关键道路/岸线修正，**Tiled 参考**：[Using Terrains](https://doc.mapeditor.org/en/stable/manual/terrain/)、[Automapping](https://doc.mapeditor.org/en/stable/manual/automapping/)；**三档**：`tiers33.js`（`35/70/100`，27/27）；**双端与地下**：`T3` 交易刷新与全场三回合共斗胜利回图、`T5` 317 模块双浏览器 8/8、`H4`/`H5` 隔离洞口进地下绕栏 12s 撤离通过 |
| **两份 Neon 离线模拟报告（未改生产）** | [`docs/BALANCE_ECONOMY.md`](./docs/BALANCE_ECONOMY.md)（`R31O2`，[`tools/balance/economy.mjs`](./tools/balance/economy.mjs)，`360,000` 局，已修正 `满包%` 为至少 1 次拒收概率：`12.3% / 32.6% / 56.9%`）；[`docs/BALANCE_COMBAT.md`](./docs/BALANCE_COMBAT.md)（`R31N`，[`tools/balance/combat.mjs`](./tools/balance/combat.mjs)，`21,600` 场 27 场景可复现） |
| **当前实际风险与限制** | **① 公网实测边界**：`T6` 为**两个浏览器上下文（非 2 台真机），4 人满编仍未验**；首次并行加载出现 `ERR_CONNECTION_CLOSED`，顺序打开成功；清理直接调退房 API 后出现两条延迟 `sync` `403`/`404`（`T7` 正常离房收尾中）；**② 视觉细节遗留**：`J7` 十景已重拍，港口石木交界、西帆岛门垫、南岬岛岸线待续修；**③ 数值未合入生产**：`/28` 高伤与线性 HP、御三家 Lv.5 招式失衡、共斗缺缩放、一强带五弱稀释、出生点护林屋冠军级套利、`56.9%` 满包溢丢、草药倒挂与缺 EXP/金币；**④ 匿名存档**：仅昵称、`X-Play-Slot` 随机 UUID，换浏览器/清缓存不找回；**⑤ 家园/生态差距**：`home32.js` 暂用代理成本且神兽雕像解锁未接线；锁战联机透传前强制回退单人 |

### GitHub 历史版 vs Sites v1 已发布版与完整设计差距

| 维度 | GitHub 历史版（`33c5caf`，不再更新） | ChatGPT Sites v1（`f8d615b`，已发布/`T6` 8/8 通过） | 完整 MVP 目标与当前限制 |
| --- | --- | --- | --- |
| 托管与发布 | GitHub Pages（仅历史归档） | ChatGPT Sites Worker + D1（原生工具 **`succeeded`**，含 3 项迁移） | `T6` 两浏览器上下文业务 8/8 通过（`T7` 正常离房收尾） |
| 布局与 UI | 竖屏 3DS 双屏 + 横屏宽屏旋转不丢局 | 奶白深蓝双屏（`47%`/`53%`）+ 横屏宽屏；`Home2` 修横屏提示遮挡；**`J7` 十景已重拍** | 港口石木交界/西帆岛门垫/南岬岛岸线待细修 |
| 身份与存档 | 单机浏览器 `localStorage` | **只要昵称**（非正式账号）+ **服务器匿名存档**（`X-Play-Slot` → D1）；`T4` 验证 `rev 1→2` 重载保留 | **换浏览器/设备或清缓存不找回**，无正式账号 |
| 联机与交易 | 无联机、无交易 | `rooms.mjs` + `trade.mjs`（7 类白名单原子交易）+ `party29.js` + `coopBattle29.js`；**本地 `T3`/`T5` 与公网 `T6`（含交易刷新、3 回合共斗）全 8 项通过** | **非 2 台真机、4 人满编仍未验**；退房后延迟 `sync` 见 `403`/`404`；锁战联机透传前强制回退单人 |
| 地图、地下与接边 | `960×540` + 3 落点 + 180s 倒计时 | **`320×320` 地表单世界**（4 镇 + 7 海岛 + `14` 出口 + `terrain37.js` 接边，`A7`/`I7`）+ **`112×96` 统一地下**（8 洞口/12 守卫/2 出口，`B5`）；`H5` 绕栏 12s 撤离通过 | 尚非 Tiled `.tmj` 管线；清溪双岸密集城区仅属后续设计提议 |
| 三档、道馆与禁逃 | 无 | **三档 35/70/100**（27/27）+ **4 处道馆** + **2 套独立门禁（4 堵门/4 钥匙）** + **禁逃规则**（`R35W` 通过）+ 强力随机 NPC | 均级准入存在一强带五弱稀释漏洞，冠军级出生点护林屋套利待按 `O2`/`N` 调参 |
| 拾取、背包与结算 | 简易容器 + 随时撤 | 地面精灵球 + `708` 室内容器（`53` 锁箱）+ `140` 室内球；`5×6` 背包 + `2` 格安全口袋；禁回城卷直撤与 §2.7 结算 | 冠军高危跨区 `56.9%` 至少 1 次满包拒收（待扩容）；缺局内 EXP/金币成长 |
| 家园（`PE-026`） | 8 个固定设施按钮 | **`aurora/home32.js` + `home32.css` 已实装**；`T4` 验证建战术储物柜 `rev 1→2` 保留 | 暂用 `berry/ball/gem/relic` 代理成本，神兽雕像解锁/完整 4 商人/繁育/EV 后续接 |
| 精灵、数值与素材 | 4 种规格、少量 CC0/FRLG | 多层指令菜单 + 共斗；`BALANCE_ECONOMY.md` + `BALANCE_COMBAT.md` 两份 Neon 报告完成 | 距 42 只生态、三神鸟/超梦硬门槛/护盾、0–31 IV/闪光/繁育与模拟调参合入仍有差距 |

> **素材与合规约定**：缺资源时**先核对本仓库（含 `main`）**；不足可查找**许可明确、可免费复用的网络素材**并保留作者、来源与许可署名；仍无法取得再向用户列明名称、用途、格式与路径并询问。**严禁生成素材、严禁裁切游戏截图作素材；音乐仅使用本地已授权曲目。** 项目严格保持个人免费、非营利试玩，开发模型**仅使用 Gemini（普通 Helium Extra High、困难才 Neon High，禁 Sonnet）**。

---

## MVP 目标范围

- **精灵范围**：第一世代（Gen 1，全国图鉴 #001–#151；MVP 设计精选 42 只代表生态含 4 只传说 Boss）
- **地图规模**：**已随 Sites v1（`f8d615b`）实装 1 张 `320×320` 格（`10240×10240 px`）单一无缝地表单世界**（4 镇 + 南部 7 海岛 + `terrain37.js` 接边，`J7` 十景已重拍）及 **`112×96` 统一地下层（`cave:underworld`）**、14 出口 `E1–E14`、地面精灵球与室内容器搜查（*历史 v1.4.0-MVP 原设计基准为 `160×160` 瓦片「翠叶林湾」，已按 `PE-024`/`PE-030` 扩图替代*）
- **美术风格**：**GBA《火红/叶绿》与 Gen 4–5 像素风** + **PMD（宝可梦不可思议迷宫）8 方向俯视行走图**
- **核心玩法循环**：大地图即时探索与搜刮 → 触发博德之门式半径卷入回合制战斗（捕获 / 击败 / 撤退）→ 携带战利品抵达撤离点安全带出
- **托管与运行**：**ChatGPT Sites v1 已公开发布**（<https://emerald-bay-expedition.toon7788554.chatgpt.site>，Cloudflare Worker + D1，源归档 `f8d615b`），支持昵称匿名服务器存档（换浏览器不找回）与 2–4 人联机（`T6` 公网双浏览器上下文业务 8/8 通过；非 2 台真机，4 人仍未验）；**GitHub Pages 仅保留 `33c5caf` 历史试玩版，不再更新**

---

## 文档索引

| 文档 | 说明 | 状态 |
| --- | --- | --- |
| [`docs/GAME_DESIGN.md`](./docs/GAME_DESIGN.md) | 搜打撤核心循环、BG3 卷入共斗、42 只 Gen 1 数值与捕获/繁育、藏身处基础规范；同步 **Sites v1（`f8d615b`）已发布**、GitHub `33c5caf` 历史版、R28–R37（`A7`/`B5`/`terrain37`、家园、三档、4 道馆、2 门禁、禁逃、交易、双报告）及风险限制 | ✅ 已同步（Sites v1 + R28–R37） |
| [`docs/HOME_DESIGN.md`](./docs/HOME_DESIGN.md) | `PE-026` 家园（藏身处）扩展设计（`32×24` 建造网格、功能与装饰双循环、派驻与撤离结算、`state.home32` 契约）；配套 `aurora/home32.js` + `home32.css` 已实装，`T4` 实测通过 | ✅ 已实装首版 |
| [`docs/BALANCE_ECONOMY.md`](./docs/BALANCE_ECONOMY.md) | `R31O2` 经济平衡离线模拟报告（[`tools/balance/economy.mjs`](./tools/balance/economy.mjs)，`360,000` 局，已修正 `满包%` 为至少 1 次拒收概率：`12.3% / 32.6% / 56.9%`）；尚未改生产参数 | ✅ 报告完成（未合入生产） |
| [`docs/BALANCE_COMBAT.md`](./docs/BALANCE_COMBAT.md) | `R31N` 战斗数值平衡离线模拟报告（[`tools/balance/combat.mjs`](./tools/balance/combat.mjs)，`21,600` 场 27 场景可复现）；尚未改生产参数 | ✅ 报告完成（未合入生产） |
| [`docs/TECH_ARCH_AND_ASSETS.md`](./docs/TECH_ARCH_AND_ASSETS.md) | 技术架构、入口 `aurora.vite.mjs` / `sites-build.mjs`、**Sites v1 已发布**、`33c5caf` 历史版、R28–R37（含 `terrain37.js` 与 `home32.js`）及 Sites Worker+D1 契约、Tiled 参考链接与风险限制 | ✅ 已同步 |
| [`AGENTS.md`](./AGENTS.md) | 协作约定、Gemini 模型策略（禁 Sonnet）、新需求审视与拓展约定、素材红线、Sites v1 发布/公网实测边界及清单同步要求 | ✅ 已同步 |
| [`REQUIREMENTS.md`](./REQUIREMENTS.md) | 跨会话需求、缺陷、派工与验收清单（含 `PE-016`–`PE-037` 与 Sites v1 发布记录） | ✅ 持续维护 |
| [`CREDITS.md`](./CREDITS.md) | 素材署名与许可声明 | ✅ 持续维护 |

> 注：早期规划单列 `docs/MAP_AND_LOOT.md` 已取消单建，地图分区、地形地标、撤离点、战利品与背包规则已完整并入 [`docs/GAME_DESIGN.md`](./docs/GAME_DESIGN.md) 第 4、6 章。

---

## 协作开发规范

当前重做与双屏迭代在 `feat/aurora-rebuild` 分支进行；常规功能与文档开发仍采用 **独立 Git Worktree**，严禁直接在主工作目录的 `main` 分支上混写未完成的改动：

```bash
# 1. 从最新 main 创建独立 worktree 与特性分支
git fetch origin
git worktree add -b feat/<topic> ../poke-escape-wt-<topic> main

# 2. 在独立 worktree 内完成开发、测试与提交
cd ../poke-escape-wt-<topic>
git status
git commit -m "feat(<scope>): <summary>"

# 3. 切回主仓合入 main 并推送，随后清理临时 worktree 与分支
cd /workspace/poke-escape
git checkout main
git merge --no-ff feat/<topic>
git push origin main
git worktree remove ../poke-escape-wt-<topic>
git branch -d feat/<topic>
```

---

## 免费非营利同人免责声明（Disclaimer & Takedown Policy）

1. **版权归属**：Pokémon（宝可梦）及相关角色名称、形象、设定与部分精灵参考素材之著作权与商标权均归 **Nintendo Co., Ltd. / Creatures Inc. / GAME FREAK inc. / The Pokémon Company** 所有。本项目为独立粉丝学习与交流性质的同人二创作品，与上述权利方无任何官方关联、授权或背书关系。
2. **严格非营利**：本项目永久免费开源与免费试玩，**不包含任何形式的商业收费、内购、广告、付费解锁、赞助打赏或众筹链接**。
3. **开源社区素材署名**：大地图行走图遵循 [PMDCollab/SpriteCollab](https://github.com/PMDCollab/SpriteCollab) 的 **CC BY-NC 4.0** 协议（完整画师署名见资产拉取清单与游戏内 Credits 页面）；地图瓦片、UI 与音效采用 **CC0** 公共领域素材（详见 [`docs/TECH_ARCH_AND_ASSETS.md`](./docs/TECH_ARCH_AND_ASSETS.md)）。
4. **通知即下架原则（Notice & Takedown）**：若任天堂、The Pokémon Company 或任何相关权利方认为本项目或其托管页面侵犯了合法权益，请通过 GitHub Issue 或联系仓库维护者，我们将在收到正式通知后**第一时间停止部署并下架相关内容**。
