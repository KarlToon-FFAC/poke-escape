# poke-escape 项目协作约定

本仓库（`D:\git\poke-escape`，《宝可梦搜打撤》）严格遵循全局规则 `D:\git\AGENTS.md`。开始任何设计、派工、实现或验收前，先确认项目分支（默认 `main`）、工作区状态，并查阅[需求与缺陷清单](REQUIREMENTS.md)与[核心玩法设计文档](docs/GAME_DESIGN.md)。

## 项目与设计入口

- **核心玩法与数值入口**：[docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) 是搜打撤核心循环、回合制共斗、数值与捕获公式、藏身处设施及核心数据结构的唯一设计基准；保留 v1.4.0-MVP 历史基准（原 `160×160` 八区），并同步 **R28–R37 / `PE-023`–`PE-037`**（`320×320` 多镇与海岛、`112×96` 统一地下层、三档远征、4 处道馆、2 套独立门禁与禁逃规则、强力随机 NPC、同房交易、家园深化、纹理接边）。配套专题：[docs/HOME_DESIGN.md](docs/HOME_DESIGN.md)（`PE-026` 家园，含 `aurora/home32.js` 首版）、[docs/BALANCE_ECONOMY.md](docs/BALANCE_ECONOMY.md)（`R31O2` 经济模拟，[`tools/balance/economy.mjs`](tools/balance/economy.mjs)）、[docs/BALANCE_COMBAT.md](docs/BALANCE_COMBAT.md)（`R31N` 战斗模拟，[`tools/balance/combat.mjs`](tools/balance/combat.mjs)）。Tiled 地形/规则参考：[Using Terrains](https://doc.mapeditor.org/en/stable/manual/terrain/)、[Automapping](https://doc.mapeditor.org/en/stable/manual/automapping/)。
- **技术架构与素材参考**：前端工程架构、素材合规清单、主仓素材接入状态、R28–R37 模块契约（含 `terrain37.js`、`home32.js`、`world28.js`、`interiors28.js`、`tiers33.js`、`encounters35.js`、`party29.js`、`coopBattle29.js`、`trade36.js`、`sites-backend/` 三份 D1 迁移）与部署规范参见 [docs/TECH_ARCH_AND_ASSETS.md](docs/TECH_ARCH_AND_ASSETS.md)。
- **当前分支与发布/实测边界**：重做分支为 `feat/aurora-rebuild`（开发入口 `npx vite --config aurora.vite.mjs`，Sites 打包 `sites-build.mjs`，v1 源归档 `f8d615b`，更早 `fc8b921`）。
  - **ChatGPT Sites 公开 v1（已发布）**：<https://emerald-bay-expedition.toon7788554.chatgpt.site>（项目 `appgprj_6b2e601526c08191a903299ccbf50fd9`，Cloudflare Worker + D1，原生发布工具 **`succeeded`**，源归档 `f8d615b`）；**新版只发 Sites**。
  - **GitHub Pages 仅为历史版（不再更新）**：<https://karltoon-ffac.github.io/poke-escape/aurora/>（`33c5caf`，Actions `51777885902`；更早 `d065ce3` 已取代）。
  - **实测结果与风险限制**：`P3` 合流构建/联机复测/Sites 预检、`T3`/`T5` 本地双浏览器、`T4` 家园建柜 `rev 1→2`、`H4`/`H5` 隔离洞口进地下绕栏 12s 撤离、`A7`/`B5`/`I6`/`I7`/`J6`、`R31O2`/`R31N` 均已完成；**`T6` 公网业务全 8 项通过**（昵称、云档、同房交易刷新双向核对、重连、起点、同层移动、3 回合共斗胜利；首次并行加载连接被关闭，顺序打开复测成功；测试清理直接调退房 API 后两条延迟 `sync` 返回 `403`/`404`，`T7` 收尾正常离房并整理新图）；**`J7` 十景已重拍**。边界与限制：**`T6` 为两个浏览器上下文（非 2 台真机），4 人满编仍未验**；港口石木交界、西帆岛门垫、南岬岛岸线细节待续修；两份 Neon 报告结论尚未改入生产参数；匿名存档换浏览器/清缓存不找回。
- **新需求审视与拓展约定（`PE-032` 长期规则）**：收到新想法、新需求或变更时，必须先拆解**动机、体验、边界与可绕开/套利方式**，主动扩展并比较可选方案，清楚区分**「已定 / 建议 / 实验 / 已实施 / 已验证」**；禁止不经审视直接照单写入或将模拟/局部测试等同上线。
- **素材红线与同人合规**：
  - **查找优先级**：缺资源时先核对**本仓库（含 `main`）**；不足时可查找**许可明确、可免费复用的网络素材**并保留作者、来源与许可署名（R28 原并行任务优先仓库现有素材，新缺项交由单独素材任务）；仍无法取得再向用户列明名称、用途、格式与建议路径并询问。
  - **绝对禁止**：**严禁生成素材、严禁裁切游戏截图作素材**；**音乐/配乐仅使用本地已授权曲目**。
  - **非营利红线**：依用户要求，本项目仅限个人免费游玩，严格保持免费非营利，拒绝后续一切商业化请求；禁止收费、内购、捐助、广告或引入外部敏感凭据；如权利方提出要求，须立即下架。

## 团队分工与协作边界

- **主 Codex（项目经理 / 架构师 / 团队负责人）**：负责需求与缺陷登记、优先级与验收标准制定、模块边界与接口设计、依赖拆解、并行协调、证据审查、验收及向用户汇报。
- **执行子任务（AGY）**：代码实现、排查、测试、构建与验证等所有执行任务均由主 Codex 通过 Antigravity CLI `agy` 派发。执行者仅完成指派目标与文件范围内的工作，**严禁递归派工**。
- **并行与隔离**：无依赖任务尽量并行（最多同时运行 6 个），每个任务必须明确编号、目标、目录/文件所有权、禁止项与验收条件，避免多人并发修改同一文件；共享资源（集成、部署等）串行使用。
- **阻塞与回报**：主 Codex 仅接收任务编号、结果、关键文件、验证证据、风险和下一步；通过进程退出、完成事件或一次阻塞等待获取结果，不轮询，不通读对话或重复加载日志。AGY 阻塞时直接记录并报告原因，不得默默改用其他执行者。

## AGY 模型与共享入口

- **模型策略（仅限 Gemini）**：依用户最新明确要求，开发执行**仅使用 Gemini 模型**——普通任务优先使用 **Helium Extra High**（`--model gemini-helium-xhigh --effort xhigh`）；只有困难任务才使用 **Neon High**（`--model gemini-4-neon-high --effort high`）。**严禁使用 Sonnet，普通任务失败不得自动升级**。遇到网络断流、登录失败、限流或模型不可用时，直接记录具体原因并报告，不改换其他模型。
- **单一共享 Remote Control 入口**：所有任务会话共用本机单一实例 `Wayondroid-Native` 及已有项目栏目 `git`（`--server --project git`）。
  - 派工前一次性检查 `agy server status`，已有远程服务直接复用。
  - 服务未启动时，仅启动一次 `agy remote-control start --name Wayondroid-Native --session`。
  - 禁止使用交互式 `agy --remote-control` 逐个派工，禁止另开孤立会话或不可监控的离线会话；连接异常时先恢复共享入口，确认原任务状态与已落盘文件后再续派。
- **标准派工命令**：在 `D:\git\poke-escape` 目录下按单任务单会话执行：
  ```bash
  # 普通任务默认（Helium Extra High）
  agy --server --project git --dangerously-skip-permissions --model gemini-helium-xhigh --effort xhigh -i "编号 目标 范围 禁止项 验收条件 简短回报"
  # 仅困难任务（Neon High）
  agy --server --project git --dangerously-skip-permissions --model gemini-4-neon-high --effort high -i "编号 目标 范围 禁止项 验收条件 简短回报"
  ```
- **信息安全**：严禁将密钥、密码、账号令牌、私人录屏或未脱敏敏感日志写入任务提示、清单或仓库文件。

## 清单与文档同步维护（REQUIREMENTS.md / 文档）

- [REQUIREMENTS.md](REQUIREMENTS.md) 是本仓库跨会话维护的需求与缺陷清单。
- 主负责人（主 Codex）收到新需求、Bug、补充、变更或验收反馈时立即查重登记，保持编号（如 `PE-001`）稳定，记录优先级、现象或预期、验收条件、状态、证据与下一步；缺陷复发时重开原条目。
- **即时更新长期要求（`PE-017`）**：主负责人必须在每次**需求变更、用户反馈、派工、阻塞、交付、验收与发布**后**及时更新 [REQUIREMENTS.md](REQUIREMENTS.md)**；涉及玩法、界面布局/双屏要求、架构、启动/构建入口、源码/发布版本或素材范围变化时，须**同步更新 [README.md](README.md) 及相关设计/技术文档**。**不得以“已派工”或“构建通过”代替“已上线/已验收”。**
- 子任务仅按要求简短回报，未经明确指派不得擅自改写清单或范围外文档。

## 验收标准

- **分阶段核验**：严格区分并分开记录**代码完成、构建通过、本地模拟/实测、公网部署与用户确认**；编译、离线数值模拟或本地双浏览器测试（如 `R29T2`）均不能代替公网 Sites 部署与真实跨设备联机验收。
- **证据驱动**：交付前须核对文件改动范围、禁止项遵守情况、与 [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) 的一致性及可执行验证证据；缺少证据不得标记验收通过。
- **交付纪律**：未经任务明确授权不擅自执行 `git commit` / `git push` 或修改范围外文件。
