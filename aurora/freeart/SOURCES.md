# aurora/freeart 素材来源、许可与署名清单（PE-011A）

本目录仅存放通过正常公开免费下载流程获取的战斗背景像素素材（未付款、未登录、未绕过限制，且上游页面均标注 **No generative AI was used**）。

## 选用输出

- **输出文件**：`aurora/freeart/meadow.png`
- **来源包**：*Monster Taming Game Essentials - MyPixelWorld Special Packs #01*（`MPWSP01.zip` -> `backgrounds/background1.png`）
- **作者**：scarloxy
- **官方页面**：<https://scarloxy.itch.io/mpwsp01>
- **许可协议**：**Creative Commons Attribution v4.0 International (CC BY 4.0)** — <https://creativecommons.org/licenses/by/4.0/>
- **上游补充声明**：页面正文注明 *"In this case, this pack is fully original and can be used commercially."*；页面属性标注 `No generative AI was used`。
- **改动说明**：**无改动**（直接从 `MPWSP01.zip` 复制原始 `backgrounds/background1.png`，字节完全一致）。
- **规格**：`640x360` PNG（RGBA，8-bit，全不透明 alpha=255，16 色，像素风格锐利），26,916 字节。
- **SHA256 (`meadow.png`)**：`a370549b7e03204a27abbb5b58fea5da700d1bc0ced327fc813113fa1835610b`
- **SHA256 (`MPWSP01.zip`)**：`207c54881ef8d6031eb0f0854fa2241b67d642b6724005d28aa9288e3d99c914`
- **选用理由**：16 色亮丽昼间草原远景（蓝天白云、青绿远山松林、分层橡树/松树林带、开阔草地前景），构图最契合 GBA 细腻草原远景回合制战斗画面；同包 ClearCode 版 `graphics.zip -> graphics/backgrounds/forest.png` 为该图 2x 最近邻放大（1280x720，230400/230400 个 2x2 块完全一致），故保留原生 640x360 版本。

## 两个上游资源包核查对比

| 资源包 | 官方页面 | 压缩包与 SHA256 | 许可与署名要求 | 候选文件 | 结论 |
| --- | --- | --- | --- | --- | --- |
| **MyPixelWorld Special Packs #01**（scarloxy） | <https://scarloxy.itch.io/mpwsp01> | `MPWSP01.zip`（491,269 B）`207c54881ef8d6031eb0f0854fa2241b67d642b6724005d28aa9288e3d99c914`；另下 `graphics.zip`（626,157 B）`822f7773901b0cacbcd48f2efb1436c7b02979ab9cf528206d1d85fef02ed802` | **CC BY 4.0**（<https://creativecommons.org/licenses/by/4.0/>）；允许个人/商业使用与修改，须署名 `scarloxy`、附许可链接并注明是否修改；`No generative AI was used` | `candidates/scarloxy/background1.png`（草原远景，已选为 `meadow.png`）、`background2.png`（海滩）、`background3.png`（雪地）、`Commissions are welcome!.txt` | **选用 `background1.png` -> `meadow.png`** |
| **Willibab's Free Pixel Battle Backgrounds**（Willibab / Monsteretrope） | <https://willibab.itch.io/willibabs-free-pixel-battle-backgrounds> | `Willibab's Pixel Battle Backgrounds.7z`（327,421 B）`936b08af667932f53d34c9085155dc8c835446d9815427ad6e65b7b608175cfe` | 自定义免费许可（详见 `candidates/willibab/Readme.txt`）：允许个人/商业使用及编辑修改，禁止转售或宣称为原创，须署名 **Willibab**（页面注明 *Credit Willibab or Monsteretrope*）；`No generative AI was used` | `candidates/willibab/Forest_01.png`、`Forest_02.png`（均 320x240）、`Readme.txt` | **未选为主背景**：主包均为洞穴/遗迹/地牢暗色俯视砖地，附加的 `Forest_01/02` 为黑底暗林与深绿重复草地，无昼间草原远景（另注：`Forest_01_300%.png` 实际尺寸为 320x240，与 `Forest_01.png` 哈希相同） |

## 保留文件清单

- `aurora/freeart/meadow.png`（640x360，选定主输出）
- `aurora/freeart/SOURCES.md`（本清单）
- `aurora/freeart/ATTRIBUTION.txt`（精简署名与许可声明）
- `aurora/freeart/candidates/scarloxy/background1.png`、`background2.png`、`background3.png`、`Commissions are welcome!.txt`
- `aurora/freeart/candidates/willibab/Forest_01.png`、`Forest_02.png`、`Readme.txt`
