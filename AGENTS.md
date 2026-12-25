# poke-escape 项目协作约定

本仓库（`D:\git\poke-escape`，《宝可梦搜打撤》）严格遵循全局规则 `D:\git\AGENTS.md`。开始任何设计、派工、实现或验收前，先确认项目分支（默认 `main`）、工作区状态，并查阅[需求与缺陷清单](REQUIREMENTS.md)与[核心玩法设计文档](docs/GAME_DESIGN.md)。

## 项目与设计入口

- **核心玩法与数值入口**：[docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) 是搜打撤核心循环、回合制共斗、数值与捕获公式、160×160「翠叶林湾」生态地图、藏身处设施及核心数据结构的唯一设计基准；涉及玩法、数值或数据结构变动时须先核对本文档。
- **技术架构与素材参考**：前端工程架构、素材合规清单与部署规范参见 [docs/TECH_ARCH_AND_ASSETS.md](docs/TECH_ARCH_AND_ASSETS.md)。
- **同人合规红线**：依用户要求，本项目仅限个人免费游玩，严格保持免费非营利，拒绝后续一切商业化请求；禁止收费、内购、捐助、广告或引入外部敏感凭据；如权利方提出要求，须立即下架。

## 团队分工与协作边界

- **主 Codex（项目经理 / 架构师 / 团队负责人）**：负责需求与缺陷登记、优先级与验收标准制定、模块边界与接口设计、依赖拆解、并行协调、证据审查、验收及向用户汇报。
- **执行子任务（AGY）**：代码实现、排查、测试、构建与验证等所有执行任务均由主 Codex 通过 Antigravity CLI `agy` 派发。执行者仅完成指派目标与文件范围内的工作，**严禁递归派工**。
- **并行与隔离**：无依赖任务尽量并行（最多同时运行 6 个），每个任务必须明确编号、目标、目录/文件所有权、禁止项与验收条件，避免多人并发修改同一文件；共享资源（集成、部署等）串行使用。
- **阻塞与回报**：主 Codex 仅接收任务编号、结果、关键文件、验证证据、风险和下一步；通过进程退出、完成事件或一次阻塞等待获取结果，不轮询，不通读对话或重复加载日志。AGY 阻塞时直接记录并报告原因，不得默默改用其他执行者。

## AGY 模型与共享入口

- **模型策略**：普通任务优先使用 **Helium Extra High**（`--model gemini-helium-xhigh --effort xhigh`）；只有困难任务才使用 **Neon High**（`--model gemini-4-neon-high --effort high`）。**不用 Sonnet，普通任务失败不得自动升级**。遇到网络断流、登录失败、限流或模型不可用时，直接记录具体原因并报告，不改换其他模型。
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

## 清单维护（REQUIREMENTS.md）

- [REQUIREMENTS.md](REQUIREMENTS.md) 是本仓库跨会话维护的需求与缺陷清单。
- 主 Codex 收到新需求、Bug、补充、变更或验收反馈时立即查重登记，保持编号（如 `PE-001`）稳定，记录优先级、现象或预期、验收条件、状态、证据与下一步；缺陷复发时重开原条目。
- 每次派工、取得关键证据、出现阻塞、交付或验收后及时更新清单。子任务仅按要求简短回报，不擅自改写无关条目。

## 验收标准

- **分阶段核验**：严格区分并分开记录**代码完成、构建通过、实测运行与用户确认**；编译或静态构建通过不能代替浏览器/游戏内实测验收。
- **证据驱动**：交付前须核对文件改动范围、禁止项遵守情况、与 [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) 的一致性及可执行验证证据；缺少证据不得标记验收通过。
- **交付纪律**：未经任务明确授权不擅自执行 `git commit` / `git push` 或修改范围外文件。
