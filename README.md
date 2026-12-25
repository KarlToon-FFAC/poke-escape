> **【规划导航｜旧版开发暂停】** 当前正在推进 **翠叶林湾 2.5D 体素重制**（真 3D 固定斜俯视 · Three.js WebGL2），目前**仅处于文档规划阶段，真 3D 尚未实现**。
> 规划总入口：**[docs/voxel/README.md](docs/voxel/README.md)** · [01 背景与目标](docs/voxel/01-background.md) · [02 调研与选型](docs/voxel/02-research.md) · [03 世界与样板区](docs/voxel/03-world.md) · [04 工程架构](docs/voxel/04-engineering.md) · [05 路线图与验收](docs/voxel/05-roadmap.md)
> 下方保留原版本说明内容供对照。

---

# Poké Escape（《宝可梦搜打撤》）

> 一款**免费、非营利**的宝可梦同人网页游戏：**大地图即时探索搜打撤 + 博德之门式卷入回合制战斗**。

- **在线试玩地址（GitHub Pages，构建上线后可用）**：<https://karltoon-ffac.github.io/poke-escape/>
- **仓库地址**：<https://github.com/KarlToon-FFAC/poke-escape>

---

## MVP 目标范围

- **精灵范围**：第一世代（Gen 1，全国图鉴 #001–#151，MVP 首批精选代表生态与进化链）
- **地图规模**：1 张完整可玩的高密度探索撤离地图（含森林、溪流、遗迹、断崖与多撤离点）
- **美术风格**：**Gen 4–5（NDS）像素风**战斗立绘 + **PMD（宝可梦不可思议迷宫）8 方向俯视行走图**
- **核心玩法循环**：大地图即时探索与搜刮 → 触发博德之门式半径卷入回合制战斗（捕获 / 击败 / 撤退）→ 携带战利品抵达撤离点安全带出
- **托管与运行**：纯前端静态构建，通过 **GitHub Pages** 直接在桌面端与移动端浏览器打开试玩（Phase 1 单机完整闭环，Phase 2 扩展 1–4 人 PvE 合作联机）

---

## 文档索引

| 文档 | 说明 | 状态 |
| --- | --- | --- |
| [`docs/TECH_ARCH_AND_ASSETS.md`](./docs/TECH_ARCH_AND_ASSETS.md) | 前端技术栈选型、目录架构、1–4 人 PvE 合作联机分期架构、开源/社区素材实测清单与加载管线、GitHub Pages 自动部署方案 | ✅ 已完成 |
| `docs/GAME_DESIGN.md` | 搜打撤核心循环、博德之门式卷入规则、Gen 1 战斗与捕获数值设计 | 📝 规划中 |
| `docs/MAP_AND_LOOT.md` | MVP 首张地图分区、巡逻刷新表、战利品与撤离点设计 | 📝 规划中 |

---

## 协作开发规范

本项目采用 **独立 Git Worktree** 进行功能与文档开发，严禁直接在主工作目录的 `main` 分支上混写未完成的改动：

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
