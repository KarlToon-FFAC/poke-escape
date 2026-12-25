# 《宝可梦搜打撤》（Poké Escape）技术架构与开源素材落地文档

- **版本**：v1.0（MVP 架构基准）
- **更新日期**：2026-12-25（UTC+8）
- **适用范围**：MVP 第一世代（Gen 1）宝可梦 + 1 张探索撤离地图 + Gen 4–5（NDS）像素风 + PMD 俯视行走图
- **托管方案**：**ChatGPT Sites v1 已公开发布**（<https://emerald-bay-expedition.toon7788554.chatgpt.site>，项目 `appgprj_6b2e601526c08191a903299ccbf50fd9`，Cloudflare Worker + D1，原生发布工具 `succeeded`，源归档 `f8d615b`；**`T6` 公网业务全 8 项通过［非 2 台真机、4 人未验］**）；**GitHub Pages 仅留历史版**（<https://karltoon-ffac.github.io/poke-escape/aurora/>，`33c5caf`，不再更新）

---

## 当前实现与发布状态（同步基准）

> 本文档完整保留 `src/` Phaser/TS 工程目标架构与原始开源实测清单；本节同步当前 Aurora 试玩版现状、双屏明暗雷上线状态、`PE-020`/`PE-021` 待上线进度及主仓素材接入情况。

- **GitHub Pages 历史版（不再更新）**：`33c5caf`（`public/aurora/` 共 59 个文件，主入口包 `index-BC_nGCR1.js` + `index-ydWeGjC2.css` + `index.html` + 6 个 MP3 + 50 张独立 PNG；小体积图标/瓦片由 Vite 内联），Actions `51777885902` 公网验证通过，历史地址：<https://karltoon-ffac.github.io/poke-escape/aurora/>；含 **3DS 式上下双屏与横屏宽屏旋转不丢局**（`PE-016`/`PE-019`）及 **明暗雷遇敌**（`PE-018`：**8 只巡逻明雷、58 个高草矩形、3 秒战后保护**）。更早历史版 `d065ce3`（Actions `51775797449`）已被取代。
- **ChatGPT Sites 公开 v1（已发布，`T6` 公网业务全 8 项通过）**：<https://emerald-bay-expedition.toon7788554.chatgpt.site>（`appgprj_6b2e601526c08191a903299ccbf50fd9`，Cloudflare Worker + D1，原生发布工具 **`succeeded`**，源归档 `f8d615b`）；`P3` 合流构建/联机复测/Sites 预检通过；独立构建目录 `D:/git/poke-escape-sites`。**`T6` 公网两浏览器上下文全 8 项业务通过**（含交易刷新与 3 回合共斗；首次并行加载 TLS 连接被关闭，顺序打开复测成功；脚本清理直接调退房接口后两条延迟 `sync` 返回 `403` 与 `404`；**非 2 台真机，4 人仍未验**）；**`J7` 十景已重拍**。
- **源码归档基线**：`feat/aurora-rebuild`（Sites v1 源归档 `f8d615b`；更早 `fc8b921` 排除截图与生成音乐）。
- **根入口与构建**：Aurora 试玩版使用 `aurora.vite.mjs`——开发 `npx vite --config aurora.vite.mjs`，构建 `npx vite build --config aurora.vite.mjs`（`root` 默认项目根 `index.html`，支持 `AURORA_ENTRY` 覆盖，`base: './'`，`publicDir: false`，输出 `dist-aurora/`）。`package.json` 的 `dev` / `build`（`tsc --noEmit && vite build`）仍面向 `src/` 主脚手架。
- **现状 vs 架构目标**：当前 Aurora 为 `aurora/*.js` 原生 Canvas + DOM + `sites-backend/` Cloudflare Worker/D1，尚未迁入 `src/` 的 Phaser 3、Tiled `.tmj` 与双槽 IndexedDB。`PE-026`（藏身处自由建造/派驻/商人/任务/繁育）单独追踪。
- **UI 统一与发布把关（`PE-022` / `PE-020` / `PE-021`）**：`PE-020` / `PE-021` 全 UI **奶白深蓝风格统一**已随 Sites v1（`f8d615b`）打包发布，`J7` 十景已重拍、`T6` 公网业务 8/8 通过；`PE-022` 保持对照原设计把关。
- **R28 / R30–R37 游戏与世界模块（已随 Sites v1 `f8d615b` 打包发布；`T6` 8/8 通过、`J7` 十景已重拍）**：

| 任务 | 模块文件（相对 `aurora/`） | 核心导出 / 契约边界 | 当前状态（本地 vs 公网严格区分） |
| --- | --- | --- | --- |
| `R28A` / `R30A7` | `world28.js`（`108,782B`） | `surface`（`10240×10240`）、`drops`（3 落点）；4 镇、南部 7 海岛、`66` 栋建筑、`14` 出口 `E1–E14`、`95` 地表球；排除建筑/门后逐格调 `terrain37.blendTerrain` | `A7` 已交、`J6` 关键道路/岸线修正通过、`J7` 十景已重拍；**港口石木交界、西帆岛门垫、南岬岛岸线待细修** |
| `R37I6` / `I7` | `terrain37.js`（`17,289B`） | `blendTerrain(ctx, tx, ty, dx, dy, getTile, paint)` 八邻域 `clip+paint` 纹理接边；参考 Tiled [Using Terrains](https://doc.mapeditor.org/en/stable/manual/terrain/)、[Automapping](https://doc.mapeditor.org/en/stable/manual/automapping/) | 局部接边与石板-沙/砾/泥地检查通过，随 `P3` 合流发布 |
| `R28B` / `R30B5` | `interiors28.js`（`102,706B`） | `makeInterior(door, doors)`；统一地下层 **`cave:underworld`（`112×96`）** 汇总 8 洞口、`12` 守卫、`2` 出口（`uw_exit_river` `15s` / `uw_exit_ruin` `12s`）；`708` 容器（`53` 锁箱）与 `140` 球 | `B5` 修订完成、`P3` 合流；**`H4`/`H5` 隔离洞口走入地下绕栏 12s 撤离通过** |
| `R28C` | `loot28.js`、`loot28.css` | `createLoot`；`5×6` 背包 + `2` 格安全口袋；可中断搜查、捕获封装/编队、失败仅回收安全口袋 | 局部 **11/11 通过**；`BALANCE_ECONOMY.md` 提示风险区乘数与背包扩容待调参 |
| `R28D` / `R35W` | `battle*.js` | 保留 `startBattle`，多层菜单逐级返回；支持 `lockBattle` 与 `smoke_only` 禁逃规则 | `R35W` 单人/共斗禁逃专项与回归通过 |
| `R28E` / `R30E5` / `R29Q3` | `raid28.js`、`raid28.css` | 接入 `online29.js`、`tiers33.js`、`party29.js`、`encounters35.js`；统一 `cave:underworld` 键、`3s` 保护、§2.7 结算 | `Q3` 修队友镜头重复扣除后 `T3`/`T5` 验证队友可见与共斗三回合回图 |
| `R28F` | `patrol28.js`、`__tests__/patrol28.test.js` | `createPatrol(surface, drops, makeMon, { rank })`；视线听觉、渐进危险、仅高草移动暗雷 | `R28F3` **18/18 通过** |
| `R33X` | `tiers33.js`、`__tests__/tiers33.test.js` | `TIERS`、`teamAverage`、`canEnter`、`getTier`（rank `1/2/3`：`35/70/100`，真实均值允许越级禁降档） | 固定种子 **27/27 通过** |
| `R29L` / `R33L` | `encounters35.js` | 4 处道馆、2 套独立门禁（4 堵门免卡 + 4 持卡掉落钥匙开门不二战）、强力随机 NPC、地下守卫与锁战规则 | 模块交付并随 `P3` 合流发布 |
| `R32Home` / `Home2` | `home32.js`（`81,148B`）、`home32.css`（`19,931B`）、[`docs/HOME_DESIGN.md`](HOME_DESIGN.md) | `openHome({ state, save, toast })`；`32×24` 网格、2 初始锚点、6 设施/4 商人/装饰/派驻 | **已实装落盘，`T4` 验证建战术储物柜 `rev 1→2` 重载保留，`Home2` 修横屏提示遮挡**；暂用代理成本 |
| `R28H3–H5` / `R28K2` | 隔离构建与洞穴撤离测试 | `H4` 验证地下进出/禁逃，`H5` 验证洞口走入地下绕护栏 12s 撤离返营 | **`H3`/`H4`/`H5` 通过**；旧洞穴 `R28K2` 已废止不计通过 |

- **R29 / `PE-036` Sites 后端、匿名存档、联机与交易（已随 Sites v1 部署，`T6` 公网业务 8/8 通过）**：
  - **最新身份与存档口径**：取消强制 ChatGPT 登录（首版 `R29S` 已废弃）。**只需昵称**（非正式账号）；浏览器随机生成 `X-Play-Slot` UUID，服务端存 **SHA-256 `slot_hash`**；联机另发随机 `pid`。**换浏览器/换设备或清缓存不找回进度。**
  - **接口与 3 份 D1 迁移（JSON、`Cache-Control: no-store`）**：`GET /api/me`、`POST /api/profile`（昵称≤20 字）、`POST /api/save`（乐观 `rev`、409 冲突、`≤256 KB`）、`POST /api/room/create|join|sync|leave`（6 位码、≤4 人、TTL `2h`、`state≤4 KB`、单次≤20 事件/单事件≤2 KB）、`POST /api/room/trade`（`action: 'propose'|'status'|'accept'|'cancel'`，白名单 `ball/great/potion/herb/berry/gem/relic`，原子交割、改价清确认、双端拉新 rev）。

| 任务 | 模块文件 | 核心导出 / 契约边界 | 当前状态（本地 vs 公网） |
| --- | --- | --- | --- |
| `R29S2` | `sites-backend/api.mjs`、`drizzle/0001_players.sql`、`api.test.mjs` | `handleApi`；`players` 表 | **9/9 通过**（已随 v1 部署） |
| `R29R2` | `sites-backend/rooms.mjs`、`trade.mjs`、`drizzle/0002_rooms.sql`、`0003_trade.sql`、`*.test.mjs` | `roomApi`、`handleTrade`；`rooms`、`room_players`、`room_events`、`room_trades`、`trade_settlements` | **模拟 D1 与事务测试通过**（已随 v1 部署） |
| `R29U2` / `U3` | `aurora/online29.js`、`online29.css`、`trade36.js`、`main.js` | `online`、房间/难度选择、交易控制器与面板；`U3` 修 `normalizeStateObj` 保徽章与 `home32` | **逻辑 7/7 + 交易面板 4/4 + `U3` 通过** |
| `R29Z` / `M3` / `V` | `aurora/party29.js`、`coopBattle29.js`、`coopBattle29.css` | `createParty`、`startCoopBattle`；快照与 `escapeMode` 透传；未同步 `lockBattle` 时强制回退单人防绕过 | **模块与 `T3` 全场三回合共斗通过** |
| `R29P3` | `sites-build.mjs` → `D:/git/poke-escape-sites` | `317` 模块合并产物含 **3 项 D1 迁移**与 Sites 预检 | **预检通过，Sites v1 `f8d615b` 已发布 `succeeded`** |
| `T3` / `T4` / `T5` / `T6` | 本地与公网浏览器实测 | `T3` 交易刷新+三回合共斗、`T4` 家园建柜 `rev 1→2`、`T5` 双浏览器 8/8、`T6` 公网业务 8/8 | **本地与公网 `T6`（两浏览器上下文，含交易刷新和 3 回合共斗）全 8 项通过**；首次并行加载 TLS 连接关闭、顺序打开成功，直接调退房 API 清理后两条延迟 `sync` 为 `403`/`404`；**非 2 台真机，4 人仍未验** |

- **两份 Neon 离线数值模拟报告（`PE-031`，未改生产代码）**：
  - 经济模拟：[`docs/BALANCE_ECONOMY.md`](BALANCE_ECONOMY.md) + [`tools/balance/economy.mjs`](../tools/balance/economy.mjs)（`R31O2`，`360,000` 局，**已更正 `满包%` 为至少 1 次拒收概率**：新芽 `12.3%` / 徽章 `32.6%` / 冠军 `56.9%`；每百局拒收 `21.2 / 76.6 / 195.9` 件次）。
  - 战斗模拟：[`docs/BALANCE_COMBAT.md`](BALANCE_COMBAT.md) + [`tools/balance/combat.mjs`](../tools/balance/combat.mjs)（`R31N`，`21,600` 场 27 场景可复现；披露 `/28` 高伤、御三家失衡、共斗缺缩放、一强带五弱稀释等问题）。

- **开发模型策略（仅限 Gemini）**：普通任务使用 **Helium Extra High**（`--model gemini-helium-xhigh --effort xhigh`），困难任务才用 **Neon High**（`--model gemini-4-neon-high --effort high`）；**严禁使用 Sonnet，失败不自动升级**，遇不可用/断流/限流直接记录原因并报告。

---

## 目录

1. [前端技术栈与目录架构](#1-前端技术栈与目录架构)
2. [1–4 人 PvE 合作联机架构](#2-14-人-pve-合作联机架构)
3. [开源/社区素材实测清单与加载管线](#3-开源社区素材实测清单与加载管线)
4. [部署方案（新版 ChatGPT Sites；GitHub Pages 仅历史版）](#4-部署方案新版-chatgpt-sitesgithub-pages-仅历史版)

---

## 1. 前端技术栈与目录架构

### 1.1 引擎选型量化对比与拍板结论

本项目核心交互由两部分组成：**2D 俯视像素大地图即时探索（Tiled 瓦片地图 + PMD 8 方向精灵动画 + 卷入半径空间查询 + 巡逻 AI）** 与 **NDS 风格回合制战斗面板（动态立绘 + 血条/状态/技能栏 + 背包搜刮界面）**。

| 评估维度 | TypeScript + Vite + **Phaser 3**（推荐） | TypeScript + Vite + **PixiJS v8** | 原生 **Canvas 2D** |
| --- | --- | --- | --- |
| Tiled 瓦片地图支持 | **原生内建** `Tilemap` / 图层碰撞 / 对象层刷新点 | 需自研或接第三方瓦片插件 | 全手写解析与视口裁剪 |
| 像素精灵与 8 方向动画 | **原生内建** `Spritesheet` / `AnimationManager` + `pixelArt: true` | 需自研帧时长表与状态机 | 全手写帧调度 |
| 物理碰撞与卷入半径判定 | **原生 Arcade Physics**（AABB/圆形触发器，极轻量） | 需外接碰撞库或手写四叉树 | 全手写 |
| 音频管理与移动端解锁 | **原生 SoundManager**（自动处理 iOS/Android 首次触控解锁） | 需额外引入 Howler.js | 需手写 Web Audio 封装 |
| 复杂 UI（背包/技能栏/大厅） | 配合轻量 **Preact / 原生 DOM 叠加层**，开发效率极高 | 同左，需 DOM 叠加层 | 同左 |
| 生产包体（gzip） | ~320 KB（Tree-shaking 后可进一步裁剪） | ~140 KB（加碰撞+音频+Tiled 后接近 260 KB） | < 40 KB（但研发与维护成本最高） |
| 适用性结论 | **拍板采用**：MVP 周期最短、Tiled/像素动画/触控最稳 | 次选：偏渲染底座，重复造轮子多 | 不推荐用于多系统 RPG |

**最终前端技术栈拍板**：
- **语言与构建**：`TypeScript 5.x`（strict 模式）+ `Vite 6.x` + `pnpm`
- **2D 游戏引擎**：`Phaser 3.80+`（负责大地图渲染、Tiled 地图加载、PMD 8 方向行走动画、Arcade 碰撞、相机缩放、音效播放与战斗场景舞台）
- **HUD / 复杂面板 UI**：**Preact（或轻量 DOM + Tailwind CSS）覆盖层**，通过类型安全的 `EventBus` 与 Phaser 双向通信，避免在 Canvas 里硬写复杂滚动背包、战利品对比、联机房间码输入和触控按钮
- **测试与校验**：`Vitest`（纯 TypeScript 核心规则层 `src/core/` 与 `src/battle/` 100% 脱离浏览器可单测）

### 1.2 推荐项目目录架构（领域逻辑与渲染严格解耦）

为了保证 Phase 1 单机与 Phase 2 房主权威联机共用同一套模拟规则，**所有战斗公式、卷入判定、战利品表与存档迁移严禁依赖 `Phaser` 对象**：

```text
poke-escape/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml         # GitHub Pages 自动构建发布（脚手架阶段启用）
├── docs/
│   └── TECH_ARCH_AND_ASSETS.md      # 本架构与素材文档
├── public/
│   └── assets/
│       ├── asset-manifest.json      # 资产版本、路径、尺寸与校验清单
│       ├── sprites/pmd/             # PMDCollab 俯视行走图与 AnimData.xml（按 4 位图鉴号）
│       ├── sprites/gen5/            # Gen 5 战斗立绘（front/back/shiny）
│       ├── tilesets/                # Kenney CC0 16x16 瓦片与 Tiled .tmj 地图
│       ├── ui/                      # Kenney CC0 像素 UI 与键位图标
│       └── audio/                   # Kenney CC0 音效（ogg/mp3 双格式兼容 Safari）
├── scripts/
│   └── fetch-assets.ts              # 一键拉取 PMD/Gen5 资产并生成 credits 与 manifest
├── src/
│   ├── main.ts                      # 入口：初始化 Phaser + Preact HUD + SaveManager
│   ├── core/                        # 【纯 TS 领域层，零 Phaser 依赖】
│   │   ├── types.ts                 # PokemonInstance / LootItem / MapZone / PlayerState
│   │   ├── rng.ts                   # 可复现 Mulberry32 / Xoshiro128** 确定性 PRNG
│   │   ├── type-chart.ts            # Gen 1 属性克制表（可配置兼容后续世代）
│   │   ├── engagement.ts            # 博德之门式开战卷入半径 R_engage 纯函数判定
│   │   └── extraction.ts            # 搜刮背包负重、撤离倒计时与带出/掉落结算
│   ├── battle/                      # 【纯 TS 回合制战斗状态机】
│   │   ├── state-machine.ts         # WAITING_COMMANDS -> RESOLVING -> ANIMATING 状态机
│   │   ├── damage-calc.ts           # 伤害、命中、暴击、异常状态与捕获率计算
│   │   └── ai-policy.ts             # 野生怪/精英怪 AI + 断线玩家托管 AI
│   ├── net/                         # 【联机传输与会话适配层】
│   │   ├── transport.ts             # NetworkTransport & SessionAdapter 抽象接口
│   │   ├── local-session.ts         # Phase 1 单机本地驱动实现
│   │   ├── peerjs-transport.ts      # Phase 2A WebRTC/PeerJS 房主权威 P2P 实现（同局域网自动走 ICE host 直连）
│   │   ├── manual-sdp-session.ts    # 纯无外网局域网：Offer/Answer SDP 二维码或文本码手动交换
│   │   ├── lan-ws-session.ts        # 纯无外网局域网：连接房主本机轻量 WebSocket 房间服
│   │   └── ws-transport.ts          # Phase 2B 轻量 WebSocket 房间服预留实现
│   ├── world/                       # 【Phaser 场景与渲染层】
│   │   ├── BootScene.ts             # 首屏加载 manifest 与核心像素字体/UI
│   │   ├── OverworldScene.ts        # 大地图渲染、PMD 8 方向精灵、巡逻与卷入警戒圈
│   │   ├── BattleScene.ts           # NDS 像素风战斗舞台（Gen 5 动态立绘与技能演出）
│   │   └── pmd-anim-loader.ts       # AnimData.xml 解析与 Phaser 动画注册器
│   ├── ui/                          # 【Preact / DOM 叠加层】
│   │   ├── VirtualJoystick.tsx      # 移动端动态虚拟摇杆 + 右侧热键
│   │   ├── BattleHud.tsx            # 4 技能 / 倒计时 / 换宠 / 投球 / 逃跑面板
│   │   ├── InventoryModal.tsx       # 搜打撤背包、战利品估值与快捷丢弃
│   │   └── LobbyModal.tsx           # Phase 2 房间码创建/加入与队员状态
│   ├── storage/                     # 【持久化与导入导出】
│   │   ├── save-schema.ts           # SaveSchemaV1 + Checksum + migrateSave()
│   │   └── save-manager.ts          # IndexedDB 主存 + 双槽快照 + JSON 导入导出
│   └── data/                        # 【静态游戏数据】
│       ├── gen1-species.json        # Gen 1 种族值、属性、学习面、捕获率
│       ├── gen1-moves.json          # 技能威力、命中、先制、异常状态
│       └── map01-config.json        # 首张地图分区、巡逻刷新、宝箱与撤离点
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### 1.3 像素渲染清晰度与移动端虚拟摇杆 + 触控 UI 适配

1. **NDS 像素风整数缩放配置（Phaser 3）**：
   - 逻辑基础分辨率建议定为 **`480 × 270`（16:9）**，恰好是 16×16 瓦片 `30 × 16.875` 格，放大 2×（960×540）、3×（1440×810）、4×（1920×1080）均为标准整数倍，既保留 NDS 时代紧凑精致的像素颗粒感，又兼顾移动端视野。
   - Phaser 初始化必须开启 `pixelArt: true`、`antialias: false`、`roundPixels: true`，并在 CSS 中对 `<canvas>` 强制 `image-rendering: pixelated;`。

```ts
// src/world/game-config.ts
export const GAME_CONFIG: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 480,
  height: 270,
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
};
```

2. **移动端触控与横竖屏自适应方案**：
   - **输入自动感知**：监听 `pointerdown`（`pointerType === 'touch'`）与 `keydown` 动态切换显示/隐藏虚拟摇杆；桌面端支持 `WASD / 方向键 + Space(交互) + Shift(冲刺) + B(背包) + 1~4(技能)`。
   - **横屏优先布局（推荐）**：
     - 左下角 `140×140px` 触发区为**动态浮动虚拟摇杆**（手指按下处生成摇杆圆心，死区 `12%`，输出归一化 8 方向向量 `(dx, dy)`，与 PMD 8 方向动画一一对应）；
     - 右下角布置大拇指扇形热键：**交互/搜刮（主大键）**、**冲刺/潜行**、**背包**、**紧急撤离信标**；
     - 顶部紧凑 HUD 仅显示队伍 1–6 只宝可梦缩略血条、背包负重/价值、撤离倒计时与小地图。
   - **竖屏降级布局**：当 `window.innerHeight > window.innerWidth` 时，将 Phaser 视口置顶（约占屏高 `55%`），下半屏固定放置不遮挡画面的虚拟摇杆与技能/交互按钮面板，并适配刘海屏安全区 `padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)`。
     > **Aurora 双屏实施状态（`PE-016` / `PE-019`，GitHub 历史版 `33c5caf`，不再更新）**：竖屏已实现 3DS 式上下双屏（上屏游戏画面，下屏固定地图 / 背包 / 选项 / 虚拟摇杆），横屏保留宽屏布局，同一对局进度旋转切换不丢局、战斗不中断（Actions `51777885902`）；历史旧版 `d065ce3` 为竖屏全屏非双屏，已取代。`PE-020` / `PE-021` 全 UI 奶白深蓝统一已随 ChatGPT Sites v1（`f8d615b`）发布，`J7` 十景已重拍、`T6` 公网业务 8/8 通过（非 2 台真机、4 人未验）。
   - **防误触**：在游戏容器上设置 `touch-action: none; user-select: none; -webkit-touch-callout: none;`，避免移动端长按弹出菜单或滑动触发浏览器返回。

### 1.4 本地存档、双槽防坏档与 JSON 导入/导出方案

纯静态网页游戏若只写单份 `localStorage`，在浏览器强杀或移动端切后台时容易出现写入截断，且容量受限（~5MB）。推荐采用 **IndexedDB 主存 + 双槽滚动快照 + 校验和**：

```ts
// src/storage/save-schema.ts
export interface SaveSchemaV1 {
  schemaVersion: 1;
  updatedAt: number; // UTC ms
  profileId: string;
  checksum: string;  // FNV-1a / SHA-256 over canonical payload
  payload: {
    stash: LootItem[];          // 仓库中已安全撤离带出的战利品与货币
    party: PokemonInstance[];   // 随身出战队伍（最多 6 只）
    pcBox: PokemonInstance[];   // 已捕获宝可梦盒子
    pokedexSeen: number[];      // 已遭遇图鉴号
    pokedexCaught: number[];    // 已捕获图鉴号
    stats: { runs: number; extractions: number; faints: number };
    settings: { volume: number; touchScale: number; fastBattleAnim: boolean };
  };
}
```

- **双槽滚动写入**：IndexedDB 中交替写入 `slot_a` 与 `slot_b`；读档时优先校验最新槽位的 `checksum`，若损坏自动回退另一槽位，彻底杜绝坏档。
- **版本迁移**：每次加载先过 `migrateSave(raw)`，按 `schemaVersion` 逐级升级字段，确保后续新增 Gen 2 或新地图不丢老玩家进度。
- **一键导出/导入**：支持导出带版本号与校验和的 `poke-escape-save-YYYYMMDD.json` 文件（`Blob` + `URL.createObjectURL`），导入时先做 JSON Schema + `checksum` 校验并提示覆盖确认，方便 Chelsea 在手机与 PC 浏览器间自由迁移存档。

---


### 1.5 大地图性能保障（历史 `120×120 ~ 160×160` 规划；R28 已扩为 `320×320` 地表）

> **R28 / `PE-024` / `PE-030` 规模更新（2026-12-25，已随 Sites v1 `f8d615b` 发布，`J7` 十景已重拍）**：Aurora 单一无缝地表单世界已按用户要求由原 `160×160` 扩至 **`320×320` 格（`32px/格`，`10240×10240 px`）**，叠加独立洞穴/室内层。若按 `32×32` 格切块，地表对应 `10×10 = 100` 个 chunk；仍严格沿用视口裁剪、预烘焙小地图（禁第二路 Tilemap 相机）、视野外巡逻休眠与跨层隔离。以下为 `src/` 16px 瓦片规划原文基准。

MVP 首图历史规划按 **120×120 ~ 160×160** 个 16px 瓦片规划，对应世界像素 **1920×1920 ~ 2560×2560**。这个尺寸本身不大，真正的风险是：装饰物与碰撞体全图常驻、100+ 巡逻实体每帧做物理和动画、联机把全图快照广播给每个玩家、以及小地图再开一路 Tilemap 相机造成双倍渲染。下面三项作为开发落地约束。

#### 1.5.1 Phaser Tilemap 视口裁剪与 32×32 生态区 Chunk

1. **静态层只画视口内瓦片**：Phaser 3 的 Tilemap 图层默认按相机视口裁剪。给图层设置 `cullPaddingX` / `cullPaddingY`（建议各 2 个瓦片），避免相机快速移动时边缘闪空。不要对大地图图层调用 `setSkipCull(true)`。
2. **逻辑世界与渲染分离**：碰撞网格、刷新点、撤离点放在纯数据里，不给每个瓦片建一个 GameObject。
3. **按 32×32 瓦片切生态区 chunk**：
   - `120×120` → 最多 `4×4 = 16` 个 chunk；`160×160` → `5×5 = 25` 个 chunk。
   - 每个 chunk 只管理本区的装饰精灵、静态碰撞体、巡逻刷新点和宝箱。玩家当前 chunk 及相邻 8 个 chunk 保持激活；更远的 chunk 隐藏装饰物、关闭其 Arcade body，不销毁已加载的图集纹理。
   - 地面/水面等静态 Tilemap 层仍由 Phaser 视口裁剪负责，不必把瓦片图层拆成多张纹理再流式卸载。
4. **Texture Atlas 控 Draw Call**：同一生态区的 16×16 地形、树木、遗迹装饰打进一张 atlas，避免每个装饰一张纹理导致批次断开。像素风保持 `pixelArt: true`，atlas 边缘留 1px extrusion，防止缩放渗色。

```ts
// src/world/map-chunks.ts
export const TILE_PX = 16;
export const CHUNK_TILES = 32;

export interface MapChunk {
  cx: number;
  cy: number;
  decorIds: string[];
  colliderIds: string[];
  spawnIds: string[];
}

export function chunkOf(tileX: number, tileY: number) {
  return { cx: Math.floor(tileX / CHUNK_TILES), cy: Math.floor(tileY / CHUNK_TILES) };
}

export function activeChunkKeys(playerTileX: number, playerTileY: number): Set<string> {
  const { cx, cy } = chunkOf(playerTileX, playerTileY);
  const keys = new Set<string>();
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) keys.add(`${x},${y}`);
  }
  return keys;
}
```

#### 1.5.2 巡逻怪休眠、空间哈希与视野外降频 + 联机 AOI

用轻量空间哈希网格（Spatial Hash Grid，格子边长建议 64px，即 4 个瓦片）索引巡逻怪、掉落物和玩家，邻域查询只扫周围格子，避免 100+ 实体两两检测。

| 活跃圈 | 范围建议 | 更新频率 | 行为 |
| --- | --- | --- | --- |
| 视口内 | 相机可见范围 + 少量边距 | 60fps 全量 | 物理、碰撞、PMD 8 方向动画、警戒检测全部开启 |
| 近景缓冲圈 | 视口外、约 1 个 chunk 内 | 2–5Hz | 粗粒度巡逻与位置推进，关闭逐帧动画，只在跨格时更新朝向 |
| 远景休眠 | 更远的生态区 | 0 | 冻结位移、动画和物理 body；再次进入近景圈时按休眠时长补算巡逻进度，避免瞬移感过重 |

```ts
// src/core/spatial-hash.ts
export type ActivityRing = 'viewport' | 'near' | 'sleep';

export class SpatialHash {
  constructor(private cellPx = 64) {}
  private cells = new Map<string, Set<string>>();

  key(x: number, y: number) {
    return `${Math.floor(x / this.cellPx)},${Math.floor(y / this.cellPx)}`;
  }
}
```

**联机 AOI（Interest Management）**：房主仍以 20Hz 做权威模拟，但**不向每个玩家广播全图 100+ 实体**。对每名玩家只打包其 AOI 内的实体增量快照：

- AOI 半径建议覆盖该玩家视口加近景缓冲圈（约 1 个 chunk，512px）。
- 队友位置、撤离点状态、神兽 Boss 区域信号属于全局关键信息，可低频（例如 2Hz）单独同步，不跟普通巡逻怪绑在同一份全量快照里。
- 实体离开某玩家 AOI 时发送一次 `AOI_LEAVE`，客户端移除或冻结该实体，避免残留。
- 开战卷入仍只看**开战瞬间**的卷入半径，AOI 只影响同步与渲染，不改变参战名单，也不允许圈外队友中途加入已开始的战斗。

#### 1.5.3 小地图与全图雷达：预烘焙底图，禁止第二路 Tilemap 相机

- **禁止**为小地图再创建一个跟随或全图 Tilemap 相机。第二路相机会把大地图瓦片再渲染一遍，手机端容易掉帧并更耗电。
- **预烘焙静态底图**：构建期或首次进图时，把生态区渲染成低分辨率离屏图。`160×160` 瓦片可烘焙为 `160×160` 像素 PNG（每瓦片 1 像素），`120×120` 同理。底图只含地形分区颜色，不含动态实体。
- **动态标记层**单独用一个很小的 Canvas 或少量 DOM/精灵叠加：本地玩家、队友、撤离点、神兽 Boss 区域信号、探索迷雾。标记层不必每帧重绘；建议 **5–10Hz** 更新，迷雾只在玩家探索到新格子时改写。
- 全图雷达打开时复用这张烘焙底图，只放大显示并叠加标记，不重新跑 Tilemap 渲染。

```ts
// src/world/minimap.ts
export interface MinimapMarker {
  kind: 'self' | 'ally' | 'extract' | 'boss-signal';
  x: number; // 0..1，相对全图
  y: number;
}

export function drawMinimap(
  ctx: CanvasRenderingContext2D,
  baked: CanvasImageSource,
  markers: MinimapMarker[],
  fog: Uint8Array,
) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baked, 0, 0);
  // 仅叠加标记与迷雾，不创建第二个 Tilemap 相机
}
```


### 1.6 多层瓦片地图管线（Tiled `.tmj` / 结构化多图层 Tilemap）

> **R28 / `PE-024` / `PE-037` 补充（Sites v1 已发布 `f8d615b`；`J7` 十景已重拍）**：Aurora 当前通过 `world28.js`（地表 `surface` + `terrain37.js` 八邻域 `clip+paint` 纹理接边）与 `interiors28.js`（`makeInterior` 室内/洞穴层）实现空间层切换，通过 `door.id` / `pairId` / `returns.doorId` 建立双向连接；仅地表层运行巡逻与暗雷，切层保持单局状态与容器内容不重刷。Tiled 地形与规则参考：[Using Terrains](https://doc.mapeditor.org/en/stable/manual/terrain/)、[Automapping](https://doc.mapeditor.org/en/stable/manual/automapping/)。以下为 `src/` Tiled `.tmj` 目标六层规范。

翠叶林湾与藏身处共用同一套 16×16 图层约定。地图源文件使用 Tiled 导出的 `.tmj`。本节与 §1.5 的视口裁剪、32×32 chunk、预烘焙小地图兼容：裁剪仍按相机视口进行；chunk 只开关装饰物与碰撞体；小地图使用预烘焙底图，不为任何一层再开第二路 Tilemap 相机。

#### 1.6.1 六层标准图层与 Phaser 3 depth

| 顺序 | 图层名 | 内容 | 建议 depth | 碰撞 / 属性 |
| --- | --- | --- | --- | --- |
| 1 | `ground` | 基础草地、土路/石路、木桥底面 | 0 | 默认可走；桥面可走 |
| 2 | `water_anim` | 水域自动拼接岸线 + 2–4 帧水面波纹 | 1 | 默认不可走，冲浪等能力另判 |
| 3 | `ledge_cliff` | 高地断崖与单向跳崖坡 | 2 | 自定义属性 `jumpDir`: `down` \| `left` \| `right` \| `up`；反方向不可通过 |
| 4 | `tall_grass` | 成片高草丛 | 3 | 可走；进入时触发半身遮挡与摇曳 |
| 5 | `props_collide` | 树干底座、木屋主体、遗迹石柱、围栏、路牌、果树、补给箱 | 10 + Y-sort | 实体碰撞；按脚底 y 排序 |
| 6 | `canopy_overhead` | 树冠、屋檐、遗迹拱顶 | 1000 | 无碰撞，只做头顶遮挡 |

角色本体 depth 建议为 `20 + y`，保证站在道具前后关系正确，同时始终低于 `canopy_overhead`。高草前景遮挡片 depth 为角色 depth + 1，但仍低于树冠层。

```ts
// src/world/tile-layers.ts
export const LAYER_DEPTH = {
  ground: 0,
  water_anim: 1,
  ledge_cliff: 2,
  tall_grass: 3,
  props_collide: 10,
  actorBase: 20,
  canopy_overhead: 1000,
} as const;

export type JumpDir = 'down' | 'left' | 'right' | 'up';
```

#### 1.6.2 四个核心地形表现

1. **走入高草半身遮挡**
   - 角色脚底所在格属于 `tall_grass` 时，在脚下生成前景草叶遮挡片，盖住角色下半身。
   - 同时播放 2–3 帧草叶摇曳，或喷出少量草叶粒子。离开高草后移除遮挡片。
   - 遮挡片使用 §3.3.1 的草丛素材或同色板加高片，不用纯色矩形。

2. **树冠头顶遮挡**
   - `canopy_overhead` 的 depth 固定为 1000，高于角色与高草遮挡片。
   - 角色走进树冠、屋檐或遗迹拱顶下方时，被该层自然盖住，不改角色自身透明度。

3. **单向跳崖动画**
   - 碰撞检测读取 `ledge_cliff` 的 `jumpDir`。
   - 仅当玩家朝允许方向持续推摇杆/方向键时触发：短暂关闭与该 ledge 的碰撞，用抛物线 Tween 跳到落点，脚底单独画椭圆影子，落地播放扬尘与音效，然后恢复碰撞。
   - 从反方向靠近时保持阻挡，不能跳回。

4. **水面帧动画**
   - 优先读取 Tiled `.tmj` 内嵌的 tile animation 帧数据。
   - 若导出数据不方便直接驱动，则用全局瓦片帧同步器，以 **2–3Hz** 切换 `water_anim` 的 2–4 帧，避免每格单独计时。
   - 岸线使用 Autotile：优先 16-tile 位掩码；需要更完整转角时再用 Blob/47-tile。岸线静态帧与水面动画帧分开，避免岸线跟着闪。

```ts
// src/world/ledge-jump.ts
export function canHopLedge(moveDir: JumpDir, jumpDir: JumpDir): boolean {
  return moveDir === jumpDir;
}
```

#### 1.6.3 与 §1.5 大地图性能方案的兼容

- 六层都是同一张 Tilemap 的图层，继续使用 Phaser 视口裁剪和 `cullPaddingX/Y`，不为水面或树冠另开相机。
- 32×32 chunk 管理的是 `props_collide` 装饰、碰撞体、刷新点；`ground` / `water_anim` 仍由视口裁剪负责。
- 预烘焙小地图只烘焙地形分区色与岸线轮廓，动态标记层再叠加玩家、撤离点与 Boss 信号。水面动画不进入小地图逐帧刷新。
- 藏身处地图尺寸小于翠叶林湾，但仍使用同一六层与 depth 约定，避免两套渲染规则。

## 2. 1–4 人 PvE 合作联机架构

> **R29 托管架构变更（2026-12-25，Sites v1 `f8d615b` 已发布，`T6` 公网业务 8/8 通过［非 2 台真机、4 人未验］）**：Aurora 新版已托管于 **ChatGPT Sites（<https://emerald-bay-expedition.toon7788554.chatgpt.site>，Cloudflare Worker + D1，`appgprj_6b2e601526c08191a903299ccbf50fd9`）**，通过 `sites-backend/api.mjs`、`rooms.mjs`、`trade.mjs` 与 `aurora/online29.js` 提供 **昵称匿名存档（`X-Play-Slot`，换浏览器不找回）、2–4 人房间与同房交易**；**GitHub Pages 仅留历史版，不再更新**。以下保留 `src/` 纯静态托管时的 PeerJS / LAN 架构蓝图作长期参考。

由于历史方案默认部署在 **GitHub Pages（纯静态托管，无后端服务器）**，联机架构设计为：**Phase 1 单机零依赖立即可玩，Phase 2 无缝接入 1–4 人合作，且核心玩法逻辑零重写**。

### 2.1 阶段演进与 `SessionAdapter` 抽象

所有玩家输入均封装为可序列化的 `ClientCommand`，由 `SessionAdapter` 提交给权威模拟层，再通过 `StateEvent` 驱动 Phaser 场景与 Preact HUD：

```ts
// src/net/transport.ts
export type ClientCommand =
  | { type: 'MOVE_INPUT'; playerId: string; seq: number; dx: number; dy: number; sprint: boolean }
  | { type: 'LOOT_CLAIM'; playerId: string; containerId: string; itemId: string }
  | { type: 'TRIGGER_ENGAGE'; playerId: string; targetEntityId: string }
  // 不提供 JOIN_BATTLE：参战名单只在开战瞬间按卷入半径一次性锁定，禁止中途加入已开始的战斗
  | { type: 'BATTLE_CMD'; playerId: string; battleId: string; turn: number; action: BattleAction }
  | { type: 'START_EXTRACT'; playerId: string; zoneId: string };

export interface SessionAdapter {
  readonly mode: 'local' | 'p2p-host' | 'p2p-client' | 'manual-sdp-host' | 'manual-sdp-client' | 'lan-ws-host' | 'lan-ws-client' | 'ws-client';
  readonly localPlayerId: string;
  sendCommand(cmd: ClientCommand): void;
  onSnapshot(cb: (snapshot: WorldSnapshot) => void): () => void;
  onEvent(cb: (event: DomainEvent) => void): () => void;
  disconnect(): Promise<void>;
}
```

- **Phase 1（MVP 单机闭环）**：使用 `LocalSessionAdapter`，直接在本地同帧调用 `SimulationEngine.apply(cmd)`，立即可在 GitHub Pages 游玩全部搜打撤与战斗内容。
- **Phase 2A（零后端 1–4 人联机 — 推荐首发）**：基于 **WebRTC DataChannel + PeerJS（`peerjs`）** 的**房主权威 P2P 架构**。100% 兼容 GitHub Pages 纯静态托管，无需自备游戏服务器，通过 6 位房间码（如 `PE-7K4M9Q`）即可邀好友入房。
- **Phase 2B（可选升级 — 轻量开源 WebSocket 房间服）**：若后续遇到严格企业网/对称 NAT 无法 P2P 穿透，或希望消除房主掉线风险，可零改动玩法层、仅新增 `WebSocketTransport` 对接 **PartyKit / Cloudflare Durable Objects / Colyseus**（免费额度即可承载数十并发房间）。

| 联机方案 | 静态托管兼容性 | 运维成本 | NAT 穿透率 | 房主掉线影响 | 适用阶段 |
| --- | --- | --- | --- | --- | --- |
| **PeerJS / WebRTC（房主权威 P2P）** | 100% 兼容 GitHub Pages | 零成本（可配免费 STUN / 按需挂 Metered TURN） | ~85–90%（加 TURN >99%） | 需触发快照降级/单机接管 | **Phase 2A 首发推荐** |
| **PartyKit / CF Durable Objects / Colyseus** | 前端仍在 GitHub Pages，后端单独部署 | 免费层可起步，需维护轻量服务端 | 100%（标准 WSS） | 无影响（服务端权威） | **Phase 2B 按需升级** |

### 2.2 大地图巡逻与玩家位置状态同步

- **权威模拟频率（Tick Rate）**：房主以 **20 Hz（每 50ms 一次固定步长）** 运行大地图物理、野生宝可梦巡逻 AI、警戒视野检测与撤离区倒计时，向客机广播精简增量快照 `WorldSnapshot`（仅含可见/活跃实体坐标、朝向、状态枚举与 `serverTick`）。
- **客户端渲染插值**：客机以 60fps 渲染，对远程队友与野生巡逻怪保留 **100ms（2 个快照）插值缓冲** 做线性位置插值（LERP），同时对本地玩家开启**客户端预测（Client-side Prediction）**，保证摇杆走位零延迟手感。
- **战利品拾取互斥锁**：大地图宝箱与掉落物采用房主权威锁——客户端发送 `LOOT_CLAIM`，房主校验容器内物品仍存在且玩家在交互半径内后，原子扣减并广播 `LOOT_CLAIMED(winnerPlayerId, itemId)`，彻底杜绝 2 名玩家同时点开宝箱复制道具。

### 2.3 博德之门式开战卷入半径判定（BG3-Style Engagement）

这是本作区别于传统暗雷宝可梦的核心亮点：**大地图保持实时运转，共斗只限于开战瞬间处于卷入半径（`ENGAGE_RADIUS_PX`）内的玩家与敌怪，由房主一次性共同卷入同一回合制战场。禁止中途加入，也禁止在后续回合把圈外单位补进已开始的战斗。**

```ts
// src/core/engagement.ts
export const ENGAGE_RADIUS_PX = 96; // 6 tiles (16px/tile)

export interface BattleInstance {
  battleId: string;
  anchor: { x: number; y: number };
  radiusPx: number;
  participantPlayerIds: string[];  // 开战瞬间处于卷入半径内、被一次性锁定的玩家；战斗进行中不再追加
  enemyEntityIds: string[];        // 开战瞬间锁定的敌方编队；常规巡逻遇敌按卷入玩家数生成，战斗进行中不再追加
  playerCount: number;             // 开战瞬间锁定的参战玩家数，取值 1–4
  encounterSeed: number;           // 本场遭遇的确定性 rngSeed，用于一次性生成敌方编队
  outsidePlayerIds: string[];      // 开战瞬间在半径外的队友：保持大地图自由移动，不会被拉入本场战斗
  turn: number;
  phase: 'WAITING_COMMANDS' | 'LOCKING' | 'RESOLVING' | 'ANIMATING' | 'ENDED';
  deadlineAt: number;              // 房主时钟基准的选招截止时间戳
}
```

**精确判定与生命周期流程**：
1. **触发开战**：当玩家 A 触碰野生怪、主动先手投掷/攻击、或进入精英怪扇形警戒区满值时，房主计算开战锚点 `anchor = midpoint(playerA, enemy)`。
2. **开战瞬间的唯一一次卷入扫描**：房主只在开战这一刻，于 `anchor` 周围 `ENGAGE_RADIUS_PX`（默认 `96px`，精英/Boss 可配更大半径如 `128px`）内检索，并立刻冻结参战名单：
   - 所有处于 `WORLD_FREE` 状态、且此刻位于半径内的己方队友 → 写入 `participantPlayerIds`，切换为 `IN_BATTLE(battleId)`，冻结大地图位移，镜头平滑缩放切入战斗舞台；
   - 常规巡逻遇敌不按圈内野生怪的自然数量决定敌方规模，而是在锁定 `playerCount` 后，由房主按下方「常规战斗共斗缩放（方案 A）」一次性生成对应规模的敌方编队，写入 `enemyEntityIds`。
3. **圈外队友保持大地图自由行动，禁止进入已开始的战斗**：
   - 开战瞬间位于半径外的队友写入 `outsidePlayerIds`，保持 `WORLD_FREE`，**不会被拉入这场已经开始的战斗**；
   - 战斗进行中，即使圈外队友走进该战斗的半径圈，也不改变本场参战名单，房主拒绝任何试图加入已开始战斗的请求；
   - 圈外队友可以继续在大地图搜刮、先前往撤离点，或等待这场战斗结束；
   - 若卷入战斗的队友全灭，其掉落的「迷失精灵球盒」在战斗结束后留在大地图上，圈外队友可前往捡取。

4. **常规战斗共斗缩放（方案 A）**：
   - 常规巡逻遇敌同样触发开战瞬间 `ENGAGE_RADIUS_PX` 内的队友卷入。卷入判定只发生在开战这一刻。
   - 敌方按开战瞬间锁定的卷入玩家数量，自动生成对应规模的兽群，避免 4 打 1 碾压：
     - `playerCount = 1` → **1v1**
     - `playerCount = 2` → **2v2**
     - `playerCount = 3` → **3v3**
     - `playerCount = 4` → **4v4**
   - 多人遇敌（`playerCount >= 2`）的敌方编队**含 1 只领队**，其余为同兽群成员。
   - 房主基于开战瞬间锁定的 `playerCount` 与确定性 `encounterSeed`（`rngSeed`）**一次性**生成敌方编队，并随开战快照发给所有参战客户端。之后不再因圈外单位靠近而改写编队。
   - **严格禁止中途加入**：参战双方名单在开战瞬间锁定。圈外队友保持大地图自由移动，不会被补进已开始的战斗；敌方也不会在后续回合追加。
   - 本条针对常规巡逻遇敌。神兽 Boss 的编队规模不在此条里改写，仍按 Boss 遭遇自身配置，但同样遵守开战瞬间锁定、禁止中途加入。

```ts
// src/core/encounter-scale.ts
export type CoopScale = '1v1' | '2v2' | '3v3' | '4v4';

export interface EnemyFormation {
  scale: CoopScale;
  leaderIncluded: boolean; // playerCount >= 2 时为 true
  enemyCount: number;      // 等于开战瞬间锁定的 playerCount
}

export function scaleRegularEncounter(playerCount: number): EnemyFormation {
  const n = Math.min(4, Math.max(1, playerCount));
  return {
    scale: (`${n}v${n}` as CoopScale),
    leaderIncluded: n >= 2,
    enemyCount: n,
  };
}
```

### 2.4 回合制「同时选招 + 倒计时」状态机同步

为避免 1–4 人联机时逐个等待选招拖慢节奏，采用**同时选招 + 20 秒倒计时 + 房主权威确定性结算**：

```text
  ┌──────────────────────┐  全员锁定 OR 20s 倒计时归零   ┌──────────────────┐
  │  WAITING_COMMANDS    │ ────────────────────────────> │ LOCKING_COMMANDS │
  │  (玩家并行选招/换宠) │                               │ (超时补默认动作) │
  └──────────────────────┘                               └────────┬─────────┘
             ▲                                                    │
             │ 未分胜负（参战名单保持开战瞬间锁定，不追加单位）      ▼
  ┌──────────┴───────────┐   全员动画回放完成(或超时)    ┌──────────────────┐
  │  CHECK_BATTLE_END    │ <──────────────────────────── │  RESOLVING_TURN  │
  │  (全灭/全捕获/全逃跑)│                               │ (房主按先制/速度 │
  └──────────┬───────────┘                               │  + PRNG Seed结算)│
             │ 战斗结束                                  └────────┬─────────┘
             ▼                                                    │ 广播 TurnResolutionPacket
  ┌──────────────────────┐                                        ▼
  │   EXIT_TO_WORLD      │                               ┌──────────────────┐
  │ (掉落归属/捕获入队)  │                               │PLAYING_ANIMATIONS│
  └──────────────────────┘                               └──────────────────┘
```

- **锁定与防抖**：客户端提交 `BATTLE_CMD(turn, action)` 后立即高亮「已锁定」，房主只接收 `cmd.turn === battle.turn` 的首条合法指令；所有参战者均锁定后立即提前结束倒计时进入结算。
- **编队在进入选招前已锁定**：常规巡逻遇敌的敌方兽群在开战瞬间按 `playerCount` 与 `encounterSeed` 生成完毕，`WAITING_COMMANDS` 只收集已锁定参战者的指令，不重新计算卷入人数，也不追加敌方或队友。
- **权威结算与确定性回放**：房主使用当回合唯一 `turnSeed = hash(roomSeed, battleId, turn)` 驱动 PRNG，按 `动作类型优先级（逃跑/道具/换宠 > 高先制技能 > 速度降序 > 确定性拼速）` 一次性算出完整 `TurnActionLog[]`（每条记录明确给出伤害值、是否暴击、属性倍率、状态变化、捕获摇晃次数与结果），广播 `TurnResolutionPacket` 给所有客机按序播放动画——**所有玩家看到的伤害数字、暴击与精灵球摇晃次数 100% 一致**。

### 2.5 断线重连、房主离线降级与防作弊边界

- **普通队员断线重连**：房主为断线队员保留 **60 秒重连窗口**（通过 `profileId` 复用席位），期间大地图角色暂停原地、战斗内由 `ai-policy.ts` 自动托管选招；重连后下发全量 `WorldSnapshot` + 当前 `BattleInstance` 状态无缝恢复。该恢复仅适用于开战瞬间已被锁定进本场战斗、或断线前仍在大地图自由行动的原席位，**不构成中途加入**：开战瞬间在圈外的队友即使重连，也仍保持大地图自由移动，不会被补进已开始的战斗。超时未归则安全标记离队。
- **房主离线降级（防止全队搜刮血本无归）**：Phase 2A（P2P）下，房主每 5 秒向所有客机同步一份可独立接管的 `SessionCheckpoint`；一旦房主连接断开超过 10 秒，客机自动弹出提示并**无缝降级为本地单机模式继续当前战局与撤离**，保证已搜刮的战利品和已捕获的宝可梦不会因房主掉线而丢失。
- **防作弊边界**：本作定位为免费好友 PvE 同人游戏，以「防误操作与防状态分歧」为工程边界：所有掉落生成、伤害/捕获率判定、撤离结算由房主校验；不引入增加延迟与运维复杂度的重型反作弊。

### 2.6 局域网（LAN）联机支持

局域网联机不另起一套玩法协议。无论是同 Wi-Fi 下的 WebRTC 直连，还是完全没有外网时的手动 SDP 交换或本地房间服，**都只实现同一个 `SessionAdapter` 接口**。上层大地图同步、开战瞬间卷入判定与回合制「同时选招 + 倒计时」状态机不因传输方式改变。

#### 2.6.1 同一局域网 / Wi-Fi 下的 WebRTC 内网直连

- **ICE `host` candidate**：同一局域网内，浏览器会收集本机内网地址作为 `host` candidate。ICE 连通性检查成功后，DataChannel 走内网直连，不再绕公网 TURN。
- **延迟**：同一 Wi-Fi / 有线局域网下，端到端延迟通常可到约 **1–5ms**。这是同网段直连的典型预期，不是本项目实测值；实际延迟仍受 Wi-Fi 干扰、省电策略和设备性能影响。
- **信令仍可能需要外网**：PeerJS 默认用公共信令服务器交换 Offer/Answer SDP。因此「对局数据走局域网」不等于「握手也不需要外网」。只有信令阶段依赖外网；连通后的位置快照与战斗指令走 ICE 选中的内网路径。
- **免外网信令**：若现场完全没有外网，不要依赖 PeerJS 云信令，改用下面两种纯局域网握手方式。局域网场景可将 `iceServers` 设为空数组，避免浏览器去访问公网 STUN。
- **注意 mDNS**：Chrome 等浏览器可能把内网 IP 隐藏成 `.local` mDNS candidate。同一局域网通常仍能解析并直连；若某台设备禁用了 mDNS 且没有其他 candidate，手动 SDP 或本地 WS 更稳。

#### 2.6.2 纯无外网方案一：无服务器手动交换 SDP（二维码 / 邀请码）

零服务器完成 ICE `host` 直连。实现放在 `src/net/manual-sdp-session.ts`，类名 `ManualSdpSessionAdapter`，实现 `SessionAdapter`。

交互流程：

1. 房主创建 `RTCPeerConnection({ iceServers: [] })` 与 DataChannel，生成 Offer。
2. **等待 `iceGatheringState === 'complete'`** 后再导出 SDP，确保二维码/文本码里已经带上 `host` candidate。不要用 trickle 的半截 SDP。
3. 将完整 Offer SDP 用 deflate 压缩后再编码为 base64url，展示为二维码，并同时提供可复制的文本邀请码（SDP 较长，二维码过密时以文本码为准）。
4. 队员扫码或粘贴 Offer，生成 Answer，同样等到 ICE 收集完成后再压缩导出 Answer 二维码/文本码。
5. 房主扫码或粘贴 Answer，`setRemoteDescription` 后 DataChannel 打开，双方进入与 PeerJS 相同的房主权威会话。
6. 1–4 人时，房主为每名队员各建一条 PeerConnection，逐个完成 Offer/Answer 交换；队员之间不直连，全部消息经房主转发。

```ts
// src/net/manual-sdp-session.ts
export class ManualSdpSessionAdapter implements SessionAdapter {
  readonly mode: 'manual-sdp-host' | 'manual-sdp-client';
  readonly localPlayerId: string;

  constructor(mode: 'manual-sdp-host' | 'manual-sdp-client', localPlayerId: string) {
    this.mode = mode;
    this.localPlayerId = localPlayerId;
  }

  /** 房主：生成 Offer，等到 ICE 收集完成，返回压缩后的邀请码 */
  async createOfferCode(): Promise<string> { /* RTCPeerConnection + wait iceGatheringState complete + deflate */ return ''; }
  /** 队员：吃进 Offer 邀请码，返回压缩后的 Answer 邀请码 */
  async acceptOfferCode(offerCode: string): Promise<string> { return ''; }
  /** 房主：吃进 Answer 邀请码，打开 DataChannel */
  async acceptAnswerCode(answerCode: string): Promise<void> {}

  sendCommand(cmd: ClientCommand): void {}
  onSnapshot(cb: (snapshot: WorldSnapshot) => void): () => void { return () => {}; }
  onEvent(cb: (event: DomainEvent) => void): () => void { return () => {}; }
  async disconnect(): Promise<void> {}
}
```

#### 2.6.3 纯无外网方案二：房主本机轻量 Node/WS 房间服

同局域网内，由房主电脑运行一个单文件轻量 WebSocket 房间服（Node.js，例如监听 `0.0.0.0:8787`）。队友在游戏大厅输入 `ws://<房主局域网IP>:8787` 直连。实现放在 `src/net/lan-ws-session.ts`，类名 `LanWsSessionAdapter`，同样实现 `SessionAdapter`。房间服只转发 `ClientCommand`、快照和领域事件，权威模拟仍由房主客户端执行，规则与 Phase 2A 一致。

接入说明：

- 房主本机启动房间服后，在同一 Wi-Fi 下查看本机局域网 IP（如 `192.168.x.x`），把 `ws://<房主IP>:8787` 告诉队友。
- 防火墙需放行该端口；访客网络若开启 AP 隔离，设备之间无法互访，此时局域网直连会失败。
- **混合内容限制**：GitHub Pages 是 `https://`。浏览器会拦截从 HTTPS 页面发起的明文 `ws://` 连接。因此队友**不能**在 `https://karltoon-ffac.github.io/poke-escape/` 上直接连 `ws://192.168.x.x:8787`。
- **本地 HTTP 访问**：纯局域网 WS 模式要求页面本身也通过 HTTP 打开。做法是让房主的轻量服务同时托管构建产物（`dist/`），队友访问 `http://<房主IP>:8787/` 进入游戏，再连同主机的 `ws://`。本地开发时也可用 `http://localhost` / 局域网 HTTP 预览。
- 手动 SDP 方案不走 `ws://`，因此即使页面来自 HTTPS 的 GitHub Pages，也可以在无外网信令的情况下用二维码/文本码完成 WebRTC `host` 直连。完全离线时，仍需事先把静态页面缓存到本地，或由房主用 HTTP 提供页面。

```ts
// src/net/lan-ws-session.ts
export class LanWsSessionAdapter implements SessionAdapter {
  readonly mode: 'lan-ws-host' | 'lan-ws-client';
  readonly localPlayerId: string;

  /** endpoint 形如 ws://192.168.1.8:8787 ；仅在页面本身为 http:// 时可用 */
  constructor(mode: 'lan-ws-host' | 'lan-ws-client', localPlayerId: string, endpoint: string) {
    this.mode = mode;
    this.localPlayerId = localPlayerId;
  }

  sendCommand(cmd: ClientCommand): void {}
  onSnapshot(cb: (snapshot: WorldSnapshot) => void): () => void { return () => {}; }
  onEvent(cb: (event: DomainEvent) => void): () => void { return () => {}; }
  async disconnect(): Promise<void> {}
}
```

#### 2.6.4 模式对照

| 模式 | 适配器 | 是否需要外网 | 页面来源限制 | 适用场景 |
| --- | --- | --- | --- | --- |
| 单机 | `LocalSessionAdapter` | 否 | 无 | Phase 1 MVP |
| PeerJS / WebRTC | `peerjs-transport.ts` | 信令阶段通常需要；同网段数据面走 ICE `host` | 可用 GitHub Pages（HTTPS） | 有外网的远程联机，以及有外网信令的同 Wi-Fi 联机 |
| 手动 SDP 二维码/文本码 | `ManualSdpSessionAdapter` | 否 | WebRTC 不依赖 `ws://`；完全离线时页面需本地或局域网 HTTP 提供 | 纯无外网、不想开房间服 |
| 本地 WS 房间服 | `LanWsSessionAdapter` | 否 | 不能从 HTTPS 页面连 `ws://`，需房主用 HTTP 托管页面 | 纯无外网、同一局域网多人，且方便在房主电脑跑一个小服务 |
| 公网房间服 | `ws-transport.ts` | 是 | 使用 `wss://`，可从 GitHub Pages 连接 | Phase 2B 可选升级 |

---

## 3. 开源/社区素材实测清单与加载管线

> 以下所有链接均于 **2026-12-25** 通过自动化 HTTP 请求实测返回 **HTTP 200**，并核验原始许可协议，无任何编造路径。

### 3.1 大地图 8 方向行走/巡逻图：PMDCollab/SpriteCollab

- **官方仓库**：<https://github.com/PMDCollab/SpriteCollab>
- **官方网站**：<https://sprites.pmdcollab.org/>
- **原始许可协议**：**CC BY-NC 4.0（Attribution-NonCommercial 4.0 International）**（实测文件：`https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/LICENSE.md`）
- **目录与文件结构实测**（以 Gen 1 代表精灵为例，全部实测 `HTTP 200`）：

| Gen 1 精灵 | 4 位图鉴目录 | 实测可访问核心文件（`raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/{id}/`） |
| --- | --- | --- |
| 妙蛙种子 Bulbasaur | `0001` | `Walk-Anim.png` (200), `AnimData.xml` (200) |
| 小火龙 Charmander | `0004` | `Walk-Anim.png` (200), `AnimData.xml` (200) |
| 杰尼龟 Squirtle | `0007` | `Walk-Anim.png` (200), `AnimData.xml` (200) |
| 皮卡丘 Pikachu | `0025` | `Walk-Anim.png` (200), `Idle-Anim.png` (200), `Attack-Anim.png`, `Hurt-Anim.png`, `AnimData.xml` (200), `credits.txt` |
| 耿鬼 Gengar | `0094` | `Walk-Anim.png` (200), `Idle-Anim.png` (200), `AnimData.xml` (200) |
| 伊布 Eevee | `0133` | `Walk-Anim.png` (200), `AnimData.xml` (200) |
| 卡比兽 Snorlax | `0143` | `Walk-Anim.png` (200), `AnimData.xml` (200) |
| 超梦 Mewtwo | `0150` | `Walk-Anim.png` (200), `Idle-Anim.png` (200), `AnimData.xml` (200) |

- **`AnimData.xml` 实测结构**（`0025/AnimData.xml` 实测片段）：包含 `<ShadowSize>` 与 `<Anims><Anim>` 列表，每个动画声明 `<Name>`（如 `Walk` / `Idle` / `Attack` / `Hurt`）、`<FrameWidth>`、`<FrameHeight>` 与 60fps 帧时长 `<Durations><Duration>8</Duration>...`。图集纵向固定为 **8 行方向**（按 PMD 标准顺序：`Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft`），横向为该动画帧序列。
- **批量拉取脚本方案（`scripts/fetch-assets.ts`）**：
  - **严禁全仓克隆**（SpriteCollab 全世代含上万张图，体积庞大）；改为按 `gen1-mvp-ids.json`（如 MVP 首批 30–50 只或全 151 只 Gen 1）精准拉取每只精灵的 `AnimData.xml`、`Walk-Anim.png`、`Idle-Anim.png`（缺失时自动回退复用 `Walk`）、`Walk-Shadow.png`、`credits.txt`，并拉取根目录 `credit_names.txt` 自动生成 `public/assets/CREDITS_PMD.json` 供游戏内署名页展示。

```ts
// scripts/fetch-assets.ts 核心逻辑蓝图（Node 20+ 原生 fetch）
const PMD_BASE = 'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite';
const REQUIRED_FILES = ['AnimData.xml', 'Walk-Anim.png', 'Walk-Shadow.png', 'Idle-Anim.png', 'credits.txt'];

export async function fetchPmdPokemon(dexId: number, outDir: string) {
  const padded = String(dexId).padStart(4, '0');
  for (const file of REQUIRED_FILES) {
    const res = await fetch(`${PMD_BASE}/${padded}/${file}`);
    if (!res.ok) {
      if (file === 'Idle-Anim.png') continue; // 部分精灵无独立 Idle，运行时回退 Walk 第 0 帧
      throw new Error(`PMD fetch failed: ${padded}/${file} (${res.status})`);
    }
    // 写入 public/assets/sprites/pmd/${padded}/${file}
  }
}
```


#### 3.1.1 Gen 1 神兽 Boss 素材实测（2026-12-25，`curl -sI`）

以下 4 只神兽的列出文件均实测返回 **HTTP 200**。PMD 路径前缀为 `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/{id}/`；PokeAPI Gen 5 动态像素前缀为 `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/`；Showdown 备选前缀为 `https://play.pokemonshowdown.com/sprites/`。

| 神兽 Boss | PMD 目录 | PMD `Walk-Anim.png` | PMD `Idle-Anim.png` | PMD `AnimData.xml` | PokeAPI front | PokeAPI back | PokeAPI shiny | PokeAPI back/shiny | Showdown gen5ani front / back / shiny / back-shiny |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 急冻鸟 Articuno | `0144` | 200 | 200 | 200 | `144.gif` 200 | `back/144.gif` 200 | `shiny/144.gif` 200 | `back/shiny/144.gif` 200 | `articuno.gif` 均为 200 |
| 闪电鸟 Zapdos | `0145` | 200 | 200 | 200 | `145.gif` 200 | `back/145.gif` 200 | `shiny/145.gif` 200 | `back/shiny/145.gif` 200 | `zapdos.gif` 均为 200 |
| 火焰鸟 Moltres | `0146` | 200 | 200 | 200 | `146.gif` 200 | `back/146.gif` 200 | `shiny/146.gif` 200 | `back/shiny/146.gif` 200 | `moltres.gif` 均为 200 |
| 超梦 Mewtwo | `0150` | 200 | 200 | 200 | `150.gif` 200 | `back/150.gif` 200 | `shiny/150.gif` 200 | `back/shiny/150.gif` 200 | `mewtwo.gif` 均为 200 |

**拉取清单**：`scripts/fetch-assets.ts` 的 Gen 1 清单必须包含 `144`、`145`、`146`、`150`。每只拉取 PMD 的 `AnimData.xml`、`Walk-Anim.png`、`Idle-Anim.png`、`Walk-Shadow.png`、`credits.txt`，以及 PokeAPI Gen 5 动态像素的正面、背面、闪光、背面闪光。Showdown `gen5ani`、`gen5ani-back`、`gen5ani-shiny`、`gen5ani-back-shiny` 仅作备选核对，不作为线上热链。许可沿用上文：PMDCollab 为 **CC BY-NC 4.0**；PokeAPI/sprites 分发协议为 CC0，图像版权归 The Pokémon Company。

### 3.2 回合制战斗像素立绘：Gen 5 黑白动态像素（NDS 风格）

| 来源 | 实测 URL 模板（以皮卡丘 #25 为例，全部实测 HTTP 200） | 许可与版权说明 | 使用建议 |
| --- | --- | --- | --- |
| **PokeAPI/sprites**（主选） | 正面：`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/25.gif`<br>背面：`.../animated/back/25.gif`<br>闪光：`.../animated/shiny/25.gif`<br>背面闪光：`.../animated/back/shiny/25.gif`<br>静态保底：`.../black-white/25.png` | 仓库 `LICENCE.txt` 分发协议为 **CC0 1.0 Universal**，顶部明确注明：**"All image contents within are Copyright The Pokémon Company."** | **构建期脚本预拉取**至 `public/assets/sprites/gen5/`（已实测 #1/#4/#7/#25/#94/#133/#143/#150 均为 HTTP 200），严禁线上直连热链第三方服务器 |
| **Pokémon Showdown `gen5ani`**（备选） | 正面：`https://play.pokemonshowdown.com/sprites/gen5ani/pikachu.gif`<br>背面：`.../gen5ani-back/pikachu.gif`<br>闪光：`.../gen5ani-shiny/pikachu.gif`<br>背面闪光：`.../gen5ani-back-shiny/pikachu.gif` | 同上（受 Pokémon 原IP 版权约束，仅限免费非营利同人参考与本地缓存） | 作为补充核对源；命名按英文小写无连字符 slug |

> **Web 渲染提示**：Phaser 3 WebGL 纹理不直接播放 `.gif` 动画帧。推荐两种落地方案之一：① 在 BattleScene 中直接用 DOM `<img>` 叠加在战斗舞台定位锚点（零转码、完美保留原版帧率与像素 `image-rendering: pixelated`）；② 或在 `scripts/fetch-assets.ts` 中用 `ffmpeg` / `sharp` 将 GIF 转为 PNG 水平精灵图 + JSON 帧时长表供 Phaser 原生渲染。**MVP 阶段推荐方案 ①（DOM 叠加层渲染动态 GIF，Canvas 负责背景/地面阴影/粒子特效）**，开发最快且帧率 100% 还原 NDS 黑白。

### 3.3 2D 俯视像素地图瓦片、UI 图标与音效（全 CC0 实测）

以下全部来自 **Kenney.nl**，于 2026-12-25 逐页实测返回 **HTTP 200** 且页面明确标注 **CC0 1.0 Public Domain**（可免费修改、打包与分发，无强制署名要求但仍建议在 Credits 致谢）：

| 类别 | 素材包名称 | 实测可访问 URL | 许可协议 | 在《宝可梦搜打撤》中的适用用途 |
| --- | --- | --- | --- | --- |
| 俯视地图瓦片 | **Roguelike/RPG pack** | <https://kenney.nl/assets/roguelike-rpg-pack> | CC0 | 主地图 16×16 森林、草丛、溪流/水岸、断崖、石路与地形过渡 |
| 俯视地图瓦片 | **Tiny Town** | <https://kenney.nl/assets/tiny-town> | CC0 | 撤离营地、栅栏、木牌、补给箱、森林树冠与路标道具 |
| 俯视地图瓦片 | **Tiny Dungeon** | <https://kenney.nl/assets/tiny-dungeon> | CC0 | 高价值「遗迹/地牢」搜刮区地板、石柱、宝箱与机关 |
| 俯视地图瓦片 | **RPG Urban Pack** | <https://kenney.nl/assets/rpg-urban-pack> | CC0 | 研究所前哨/城镇边缘撤离点建筑与道路装饰 |
| 像素 UI | **Pixel UI Pack** | <https://kenney.nl/assets/pixel-ui-pack> | CC0 | 通用像素弹窗、按钮、血条底框与复选框 |
| 像素 UI | **UI Pack - Pixel Adventure** | <https://kenney.nl/assets/ui-pack-pixel-adventure> | CC0 | 大地图 HUD、HP/EXP 像素进度条、战利品稀有度边框 |
| 像素 UI | **UI Pack (RPG Expansion)** | <https://kenney.nl/assets/ui-pack-rpg-expansion> | CC0 | 搜打撤背包格子、战斗指令框、装备与道具栏 |
| 按键/触控提示 | **Input Prompts Pixel 1-Bit** | <https://kenney.nl/assets/input-prompts-pixel-1-bit> | CC0 | 键鼠快捷键提示、手柄与移动端交互图标 |
| 音效 SFX | **RPG Audio** | <https://kenney.nl/assets/rpg-audio> | CC0 | 草地/石路脚步声、开箱搜刮、拾取物品、整理背包 |
| 音效 SFX | **Impact Sounds** | <https://kenney.nl/assets/impact-sounds> | CC0 | 物理命中、效果绝佳重击、精灵球弹跳撞击声 |
| 音效 SFX | **Interface Sounds** | <https://kenney.nl/assets/interface-sounds> | CC0 | 菜单切换、选招锁定、20s 倒计时滴答、撤离信标激活 |
| 音效 SFX | **Digital Audio** | <https://kenney.nl/assets/digital-audio> | CC0 | 复古 NDS/像素风状态异常、属性升降、捕获成功提示音 |

> 补充说明：Kenney CC0 适合作为 UI、音效与部分道具基线，但其样张偏通用俯视/扁平风，**不足以单独承担正统宝可梦 / NDS 日式 RPG 地形质感**。更接近该质感的补充包见 §3.3.1。OpenGameArt 页面本次（2026-12-25）用 `curl` 实测可返回 HTTP 200；itch.io 的 Pixel-boy 页面同样返回 HTTP 200，但部分抓取通道可能遇到 Cloudflare 403，下载以页面或 GitHub 源文件为准。


#### 3.3.1 正统日式 RPG / NDS 质感俯视瓦片与藏身处素材（2026-12-25 实测）

目标元素：树林（树干与树冠分离）、成片高草、单向跳崖坡（Ledge）、水域岸线、木桥、石路/土路、花丛、果树、木屋、遗迹石柱、围栏、路牌、补给箱/道具球；以及藏身处（Hideout）的营地/小镇、室内设施与商人站位。

| 素材包 | 实测页面 / 文件 | HTTP | 许可 | 实测看到的可用元素 | 定位 |
| --- | --- | --- | --- | --- | --- |
| **Pixel-boy Ninja Adventure** | 页面 <https://pixel-boy.itch.io/ninja-adventure-asset-pack>；源码仓 <https://github.com/pixel-boy/NinjaAdventure>；图集 `content/map/tileset_floor.png`（352×417）、`tileset_village_abandoned.png`（320×192）、`tileset_animated.png`（64×64）、`content/destroyable/grass.png`（16×16）、`crate.png`（14×15） | 页面与 raw 文件均为 200 | itch 页面写明 **Creative Commons Zero (CC0)**。GitHub 仓库本身没有单独 LICENSE 文件，许可依据以 itch 页面声明为准 | 村庄图集含树木、木屋、围栏、路牌、箱子、花丛、水面；`tileset_floor.png` 含草地/土路及岸线式地形拼接；`tileset_animated.png` 为水面类动画帧；`grass.png` 为 16×16 草丛 | **主推荐的 CC0 日式俯视补充包**。树冠/树干未拆成独立图层文件，需在导入时按像素区域切分到 `props_collide` 与 `canopy_overhead` |
| **ArMM1998 Zelda-like tilesets and sprites** | 页面 <https://opengameart.org/content/zelda-like-tilesets-and-sprites>；下载 <https://opengameart.org/sites/default/files/gfx_3.zip> | 页面与 zip 均为 200 | 页面标注 **CC0** | zip 内 `gfx/Overworld.png`、`objects.png`、`Inner.png`、`cave.png`。`objects.png` 含木屋、帐篷、摊位、围栏、木桥、箱子、树木、石构；`Inner.png` 含室内地板、床、柜台、柜子，适合藏身处室内 | **CC0 家园/营地补充**。Overworld 预览是成图场景，导入时从 objects / Inner 切片，不把整张场景图当瓦片图集 |
| **Gassasin 16x16 Tileset (Pokemon/Zelda style)** | 页面 <https://opengameart.org/content/16xx16-tileset-pokemonzelda-styled>；下载 <https://opengameart.org/sites/default/files/16x16RetroTileset.zip>（内含 `PokemonLike.png`，640×640） | 页面与 zip 均为 200 | 页面标注 **CC-BY 3.0**，使用时必须署名作者 Gassasin | 图集含树木、高草感草地、断崖/台阶、木桥、石路、花、木屋、围栏、帐篷、箱子、室内与水面 | **风格最接近宝可梦俯视，但不是 CC0**。可作为风格参考与署名后的补充源，不替代 CC0 主包 |
| **inkBubi [Free Sample] 16x16 Pixel Forest Tileset** | 页面 <https://opengameart.org/content/free-sample-16x16-pixel-forest-tileset-%E2%80%93-top-down-rpg-style>；下载 <https://opengameart.org/sites/default/files/seasons_of_forest_free_v1_1.zip> | 页面与 zip 均为 200 | zip 内 `license.txt` 写明 **CC0** | `trees.png`（整树，含树干与树冠，未分文件）、`grass_deep_water.png`（草地-深水岸线拼接）、`grass_dirt.png`（草地-土路过渡）、`bushes.png`、`stones.png` | 森林、岸线、土路补充。样张是免费 sample，完整季相包在作者 itch 页，未纳入本次下载核验 |
| **Kenney Roguelike/RPG pack** | <https://kenney.nl/assets/roguelike-rpg-pack> | 200 | **CC0**，页面标注 16×16 | 通用 16×16 地形、道具 | 补缺与 UI 周边，不作为主画风 |
| **Kenney Tiny Town** | <https://kenney.nl/assets/tiny-town> | 200 | **CC0**，16×16 | 样张含房屋、围栏、树木、城堡、路牌 | 藏身处小镇建筑与围栏的补充，画风比 Ninja Adventure 更扁平 |
| **Kenney Tiny Dungeon** | <https://kenney.nl/assets/tiny-dungeon> | 200 | **CC0**，16×16 | 样张含石墙、宝箱、木桶、柱状遗迹物件 | 遗迹石柱、储物箱补充 |

**元素映射（现成素材 vs 同色板微调）**：

| 目标元素 | 现成来源 | 缺口处理 |
| --- | --- | --- |
| 树林（树干 + 树冠） | Ninja Adventure 村庄图集、inkBubi `trees.png`、Gassasin 图集 | 现成树多为整棵。导入时把树干切到 `props_collide`，树冠切到 `canopy_overhead`，不新画纯色块 |
| 成片高草 | Ninja Adventure `destroyable/grass.png`；Gassasin 草地 | 前景遮挡片若不够高，用同一草丛色板把下半截草叶加高成 16×16 遮挡片 |
| 单向跳崖 Ledge | Gassasin 图集可见断崖/台阶；Kenney 有断崖类地形但风格不统一 | 经典宝可梦单向跳崖边若没有独立方向片，用已有断崖边缘做同色板 16×16 微调，并在 Tiled 写 `jumpDir`。禁止纯色色块占位 |
| 水域岸线 | Ninja Adventure `tileset_floor.png` / `tileset_animated.png`；inkBubi `grass_deep_water.png` | 动画帧不足 2–4 帧时，用同色板平移高光补帧 |
| 木桥、石路/土路 | Zelda-like `objects.png`、Gassasin、inkBubi `grass_dirt.png`、Ninja Adventure 地面 | 直接切片 |
| 花丛、果树 | Ninja Adventure 花丛与树木；Gassasin 花 | 果树若无独立果实层，在现有树冠上用同色板点果实 |
| 木屋、围栏、路牌、箱子 | Ninja Adventure、Zelda-like objects、Kenney Tiny Town、Gassasin | 直接切片 |
| 遗迹石柱 | Kenney Tiny Dungeon、Zelda-like 石构 | 直接切片或同色板微调 |
| 补给箱 / 道具球 | Ninja Adventure `crate.png`、Tiny Dungeon 宝箱、Zelda-like 箱子 | 宝可梦补给球箱用现有箱子同色板加球形标记，禁止纯色占位 |

**藏身处（Hideout）素材映射**：

| 家园内容 | 建议素材 | 说明 |
| --- | --- | --- |
| 营地 / 小镇地面、木屋、围栏 | Ninja Adventure 村庄图集；Kenney Tiny Town；Zelda-like `objects.png` | 藏身处户外 |
| 帐篷、摊位、牧场围栏 | Zelda-like `objects.png`（帐篷、摊位、围栏）；Gassasin 帐篷与围栏 | 营地与牧场 |
| 室内地板、柜台、柜子、床 | Zelda-like `Inner.png`；Gassasin 室内 | 治疗站/宝可梦中心、储物、工坊室内 |
| 储物柜 / 补给箱 | Zelda-like 箱子、Tiny Dungeon 宝箱、Ninja Adventure crate | 储物柜与仓库 |
| 工坊工作台、训练场 | Inner 柜台与家具 + 围栏围出训练场 | 缺专用器械时用同色板在现有家具上微调，不用纯色块 |
| 情报台 | 路牌、柜台、书架类室内物件 | 情报站 |
| 4 位商人 NPC | 家园场景用站位标记；角色行走图仍优先 PMD 俯视图或后续选定的 CC0 角色，不把未核验的角色包写进必用清单 | 商人：护林员·阿凯、古董收藏家·梅姨、战术教官·铁山、基因研究员·林博士 |

设施命名对照：脚手架与交互类型使用任务口径 **宝可梦中心 / 牧场电脑 / 工坊 / 训练场 / 储物柜 / 情报台**；设计稿中的对应名称是治疗站、精灵电脑与仓库、培育屋、特训道场、工作台、情报站。类型层用稳定英文 id，显示名可映射。

### 3.4 资产清单 `asset-manifest.json` 与懒加载缓存管线

```json
{
  "version": "0.1.0",
  "pmd": {
    "0025": {
      "walk": "assets/sprites/pmd/0025/Walk-Anim.png",
      "idle": "assets/sprites/pmd/0025/Idle-Anim.png",
      "animData": "assets/sprites/pmd/0025/AnimData.xml"
    }
  },
  "gen5": {
    "25": {
      "front": "assets/sprites/gen5/25.gif",
      "back": "assets/sprites/gen5/back/25.gif",
      "shiny": "assets/sprites/gen5/shiny/25.gif"
    }
  }
}
```

- **分级加载策略**（控制移动端首屏 < 3 MB）：
  1. **Boot 阶段**：仅加载 UI 精灵、基础音效与当前地图的 16×16 瓦片图集；
  2. **进图预加载**：根据 `map01-config.json` 中本图可能刷新的 15–25 种 Gen 1 宝可梦 + 玩家随身队伍，按需批量加载其 PMD `Walk-Anim.png` + `AnimData.xml`；
  3. **战斗懒加载**：仅在开战卷入瞬间预载参战双方的 Gen 5 动态立绘，并由浏览器 HTTP Cache / Service Worker 缓存，重复遭遇零额外下载。
- **PMD `AnimData.xml` 解析规则**：解析 `<FrameWidth>`、`<FrameHeight>` 后以 `this.load.spritesheet()` 注册纹理；将 `<Durations>`（以 60fps 计的帧持续数 `d`）转换为毫秒 `durationMs = Math.round((d / 60) * 1000)`，为 8 个方向行（`row = 0..7`）循环注册 `pmd_{id}_{anim}_{dir}` 动画。

### 3.5 合规与署名清单

- **README 与游戏标题页**：醒目展示免费非营利同人免责声明与「版权方通知即下架」联系渠道；
- **游戏内 Credits 面板**：自动读取 `public/assets/CREDITS_PMD.json`（由 `scripts/fetch-assets.ts` 从 PMDCollab 各精灵 `credits.txt` + `credit_names.txt` 汇总），完整履行 **CC BY-NC 4.0** 署名义务，同时致谢 Kenney.nl（CC0）与 PokeAPI 社区。

### 3.6 素材规则、主仓素材范围与接入状态（`origin/main@33c5caf` vs 源码基线 `fc8b921`）

**素材红线与缺失处理**：
- **查找顺序**：缺资源时先核对**本仓库（含 `main`）**；不足时可查找**许可明确、可免费复用的网络素材**并保留作者、来源与许可署名（R28 原并行任务优先仓库现有素材，新缺项交由单独素材任务）；仍无法取得再向用户列明名称、用途、格式与建议路径并询问，不私自生成或冒充已齐备。
- **绝对禁止**：**严禁生成素材（AI/程序化占位替代），严禁裁切游戏截图作素材**；**音乐/配乐仅使用本地已授权曲目**。
- **非营利合规**：项目严格保持**个人免费试玩、非营利**，禁止收费、内购、捐助或广告；涉及受保护 IP 素材如权利方提出要求须立即下架。
- **工作区说明**：下表严格对应历史发布基线 `origin/main@33c5caf` 与更早源码归档基线 `fc8b921`；当前 `feat/aurora-rebuild`（Sites v1 源归档 `f8d615b`）已包含 `aurora/terrain37.js`、`home32.js`/`css`、`tiers33.js`、`encounters35.js`、`party29.js`、`coopBattle29.*`、`trade36.js`、`sites-backend/`（含 3 份迁移）、`tools/balance/`、`docs/HOME_DESIGN.md`、`docs/BALANCE_ECONOMY.md`、`docs/BALANCE_COMBAT.md`。

**主仓素材范围与当前 Aurora 试玩接入状态**（`origin/main@33c5caf` 的 `public/assets/` 范围与历史基线 `d065ce3` 一致，含提交 `7ffb8cb`、`78f622a`、`fae19af`、`e87275e`、`5bae4cd`、`3c0db10`、`0682509`、`1e75d5b`、`f0acdd8`）：

| 主仓路径（`origin/main@33c5caf`） | 规模 / 范围 | 来源与许可备注 | Aurora 试玩版接入状态（`33c5caf` / 基线 `fc8b921`） |
| --- | --- | --- | --- |
| `public/assets/frlg/` | 3 张 PNG（`overworld`、`poke_extras`、`hideout_buildings`） | `pret/pokefirered` 提取（非营利同人） | **已接入**：提取至 `aurora/frlg/`，用于 `aurora/land.js` |
| `public/assets/maps/gen3-kanto-frlg/` | 119 PNG + `INDEX.md`（tilesets 64 / buildings 22 / trainers 33） | `pret/pokefirered` 全量导出（`0682509` 新增、`f0acdd8` 整理） | **未接入**（试玩版仅使用上述 3 张精简图集） |
| `public/assets/maps/gen3-hoenn-emerald/` | 134 PNG + `INDEX.md`（tilesets 73 / buildings 19 / trainers 42） | `pret/pokeemerald` 全量导出（`f0acdd8`） | **未接入** |
| `public/assets/battle-sprites/` | 4,543 文件（gen1 1,057 / gen2 700 / gen3 945 / gen4 749 / gen5 1,092） | PokeAPI / sprites（原形象版权归 Pokémon 官方） | **部分接入**：`aurora/user-art/battle-sprites/` 含 Gen 1 151 只×7 目录；静态打包仅接 46 槽位 `front-static`/`back-static`/`icon`（138 PNG），动态 GIF 与 Gen 2–5 **未接入** |
| `public/assets/pmd/` | 1,288 文件（gen1 320 / gen2 200 / gen3 270 / gen4 214 / gen5 284） | PMDCollab/SpriteCollab（CC BY-NC 4.0） | **部分接入**：`aurora/roster/` 静态接 46 槽位 `Walk-Anim.png`（18 张引自 `public/assets/pmd/`，28 张来自 `aurora/user-art/pmd/`）；Gen 2–5 **未接入**；注：`0054` 可达鸭 `Walk-Anim.png` 与 `Idle-Anim.png` 字节相同 |
| `public/assets/items/` | 2,258 PNG + `INDEX.md`（根目录 55 核心 + 9 分类子目录 2,203） | PokeAPI / sprites（原形象版权归 Pokémon 官方） | **极少量接入**：`aurora/media.js` 仅静态接 7 张（`sport-ball`、`lure-ball`、`hyper-potion`、`revival-herb`、`cheri-berry`、`comet-shard`、`relic-vase`） |
| `public/assets/ui-icons/` | `status/` 10 PNG、`ui/` 20 PNG、`types/` 18 SVG + `INDEX.md` | `status`/`ui` 为 Ninja Adventure（CC0）；`types/*.svg` 来自 `duiker101/pokemon-type-svg-icons`（上游无 `LICENSE` 文件，README 写明 "for any use"，须复核） | **极少量接入**：仅接 `status/status.png` 作为回城卷图标；其余 **未接入** |
| `public/assets/trainers-all/` | 291 文件（Gen 1–9 与 other）+ `INDEX.md` | Pokémon Showdown sprites（原形象版权归 Pokémon 官方） | **未接入** |
| `public/assets/battle/` | `arenas/` 7、`fx/` 20、`items/` 17 | 主仓战斗背景/特效/道具素材 | **未接入** |
| `public/assets/sprites/` | 5 PNG（`trainer.png` + 4 商人） | OpenGameArt Zelda-like 调色衍生（CC0） | **未接入** |
| `public/assets/tilesets/` | Kenney / Zelda-like / `forest_trees` / `ninja`(8) / `puny-world`(7) / `serene-village`(31) 等 | CC0（Ninja/Kenney/Zelda-like/Puny World）与 CC BY 4.0（Serene Village，须署名） | **未直接接入**：`aurora/open/` 单独保留 15 张 CC0 Tiny Town/Dungeon 瓦片；`aurora/freeart/meadow.png` 为 scarloxy CC BY 4.0 草原战斗背景 |
| `public/assets/audio/bgm/` 与 `sfx/` | BGM 22 MP3（原 4 + 新增 18）；SFX 59 MP3（原 33 + 新增 26） | Ninja Adventure / Kenney（CC0 1.0） | **部分接入**：`aurora/media.js` 接 4 首 BGM/短曲（`town_camp`、`route_peaceful`、`boss_alpha`、`jingle_victory`）与 2 个 SFX（`door_open`、`loot_rare_chime`） |
| `public/assets/audio/cries/` | 649 OGG（Gen 1–5 `#0001`–`#0649`） | PokeAPI / cries（原始叫声版权归 Pokémon 官方） | **未接入**（归档 `fc8b921` 明确未提取） |

---

## 4. 部署方案（新版 ChatGPT Sites；GitHub Pages 仅历史版）

> **发布路线变更（2026-12-25）**：
> - **新版唯一目标：ChatGPT Sites v1（已公开发布，`T6` 公网业务全 8 项通过）**——<https://emerald-bay-expedition.toon7788554.chatgpt.site>（项目 ID `appgprj_6b2e601526c08191a903299ccbf50fd9`，Cloudflare Worker + D1，源归档 `f8d615b`，原生发布工具 **`succeeded`**）。通过根目录 `sites-build.mjs` 复用 `dist-aurora/`、`sites-backend/` 及 **3 份迁移（`0001_players.sql`、`0002_rooms.sql`、`0003_trade.sql`）**生成独立干净构建目录 `D:/git/poke-escape-sites`；`P3` 终版合流与预检已通过。`T6` 公网业务全 8 项通过（含交易刷新和 3 回合共斗；首次并行加载 TLS 连接关闭，顺序打开复测成功；脚本清理直接调退房 API 后两条延迟 `sync` 为 `403`/`404`），`J7` 十景已重拍。当前边界与风险：**两浏览器上下文非 2 台真机，4 人仍未验**；港口石木交界、西帆岛门垫、南岬岛岸线待细修；匿名存档换浏览器不找回。
> - **GitHub Pages 仅历史版（不再更新）**：<https://karltoon-ffac.github.io/poke-escape/aurora/> 停留在 `33c5caf`（Actions `51777885902`），不再推送新版。以下 §4.1–§4.3 保留原 `src/` GitHub Pages 静态部署配置参考。

### 4.1 Vite `base` 路径配置

GitHub Pages 项目站点托管在子路径 `/poke-escape/` 下，**必须在 `vite.config.ts` 中配置 `base`**，且代码中引用 `public/assets/...` 时一律拼接 `import.meta.env.BASE_URL`（避免绝对路径 `/assets/...` 导致 404）：

```ts
// vite.config.ts
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE_PATH ?? (mode === 'production' ? '/poke-escape/' : '/'),
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
}));
```

### 4.2 GitHub Actions 工作流（`.github/workflows/deploy-pages.yml`）

> 注：当前仓库处于纯文档初始化阶段，尚未提交 `package.json`，为避免空仓触发红色失败构建，本工作流文件将在前端脚手架 PR 中一并落地启用。

```yaml
name: Deploy Poké Escape to GitHub Pages

on:
  push:
    branches: ['main']
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: 'pages'
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: 9

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Typecheck & Unit Tests
        run: pnpm run typecheck && pnpm run test -- --run

      - name: Build production bundle
        env:
          VITE_BASE_PATH: /poke-escape/
        run: pnpm run build

      - name: Configure Pages
        uses: actions/configure-pages@v5

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: './dist'

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

### 4.3 GitHub Pages 开启步骤（一次性操作）

1. 在 GitHub 打开仓库 `KarlToon-FFAC/poke-escape` → **Settings** → **Pages**；
2. 在 **Build and deployment → Source** 下拉菜单选择 **`GitHub Actions`**；
3. 待前端脚手架 PR 连同 `.github/workflows/deploy-pages.yml` 合入 `main` 后，Actions 将自动执行构建并发布到 <https://karltoon-ffac.github.io/poke-escape/>。

*(附注：若未来有独立域名或 PR 预览链接需求，本项目为纯静态 Vite 构建产物，也可零改动通过 `VITE_BASE_PATH=/` 接入 Cloudflare Pages 或 Vercel 作为补充预览渠道。)*
