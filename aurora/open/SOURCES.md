# aurora/open 素材来源、许可与映射清单（PE-002G）

本目录仅包含经过人工拼版目检筛选的 **CC0 1.0 公共领域** 16×16 俯视像素 RPG 瓦片 PNG，**不包含任何音乐/音效文件**，**不包含任何受版权保护或来源不明的素材**。

## 上游来源与许可

| 图块包 | 作者 / 官方页面 | 许可 | 说明 |
| --- | --- | --- | --- |
| **Tiny Town (v1.1)** | Kenney — <https://kenney.nl/assets/tiny-town> | **CC0 1.0 Universal** (`https://creativecommons.org/publicdomain/zero/1.0/`) | 16×16 俯视城镇与自然图块（草、花、树、灌木、蘑菇、路牌） |
| **Tiny Dungeon** | Kenney — <https://kenney.nl/assets/tiny-dungeon> | **CC0 1.0 Universal** (`https://creativecommons.org/publicdomain/zero/1.0/`) | 同系列 16×16 配套地牢/RPG 道具图块（宝箱、木箱、木桶、药水瓶；Tiny Town 原包不含宝箱与药水） |

许可声明见同目录 [LICENSE-CC0.txt](./LICENSE-CC0.txt)。两套包的官方页面及官方预览图底部均明确标注 `CC0 1.0 | This content is free to use in personal, educational and commercial projects.`。

## 获取方式说明

- 直接请求 `https://kenney.nl/download-link/*` 在无浏览器站内导航/Referer 环境下返回 HTTP `403 (Forbidden)`；未做请求头伪造或绕过。
- 改为从公开镜像仓库 `https://github.com/shorepine/kenney` 的固定提交 **`3694c6879e487c108f55677be7dd2ca75b07cc3b`** 拉取未经修改的原始 16×16 单瓦片 PNG（与官方预览图逐格核对一致），共 15 张，总计 2,783 字节。
- 所有 PNG 均保留原始像素与透明通道，未二次编辑。

## `key` → 文件 → 上游映射表

### 必需键

| key | 本地文件 | 来源图块包 | 上游路径（固定提交） | 尺寸 | 字节 | SHA256 |
| --- | --- | --- | --- | --- | ---: | --- |
| `tree` | `tiles/tree.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0028.png` | 16×16 | 191 | `a8b6bdb8954e01dbe6abebaec6d3eedf4fcfeb825b7d982ed488c57a573fdaac` |
| `flower` | `tiles/flower.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0002.png` | 16×16 | 174 | `ea524c6974ad6203f46a3e68a360883d0d53dbbdaa237f6cd81ac6fd5be6ea7c` |
| `chest` | `tiles/chest.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0089.png` | 16×16 | 196 | `0b9fa753068061e816246437466d0c9d3100375ff12b77fe9459a801265c83c1` |
| `potion` | `tiles/potion.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0115.png` | 16×16 | 182 | `ad27340925ae7e936788c22cbd0f7d1922ef5bdd21377f916f1be9af6be4312d` |

### 精选补充键

| key | 本地文件 | 来源图块包 | 上游路径（固定提交） | 尺寸 | 字节 | SHA256 |
| --- | --- | --- | --- | --- | ---: | --- |
| `tree-autumn` | `tiles/tree-autumn.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0027.png` | 16×16 | 191 | `57a64b241ad12af171fda9d081a6641c12c51d1a9648e8c5ad50f314e3d660e2` |
| `bush` | `tiles/bush.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0005.png` | 16×16 | 197 | `5c09569d7e0351146e194d9beb7b573e0869978334cc9e093a57dea8705e81da` |
| `grass` | `tiles/grass.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0001.png` | 16×16 | 144 | `cf3b3df8669e621af90944fb3155b15f13adf203dda464e6149d7318f3660713` |
| `sprout` | `tiles/sprout.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0017.png` | 16×16 | 177 | `6510f793c7dab1b8307dd23e795ce9c680c1ca0b220c9749c37d5705e2aae70e` |
| `mushroom` | `tiles/mushroom.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0029.png` | 16×16 | 197 | `0d55333ffe4c1d3be705978bdf1c176a871c25a6bde232dfba5c359b1a433294` |
| `sign` | `tiles/sign.png` | Tiny Town | `2d/Tiny Town/Tiles/tile_0083.png` | 16×16 | 189 | `07b9cf1d4c066f91979688db542bb7fbca663608c98e596a0882d9c3838324a8` |
| `chest-open` | `tiles/chest-open.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0091.png` | 16×16 | 207 | `19a75fbb7df761b7373dac310d5e7dd2aa5a65529f81d4ffc80940c89d0538ff` |
| `crate` | `tiles/crate.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0063.png` | 16×16 | 167 | `2c7d1a1fdf12a6cd37cfb82f9c38e18cfc8fe28963d1c33ab97379671cdd1aa4` |
| `barrel` | `tiles/barrel.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0082.png` | 16×16 | 207 | `2efb31e30cd6f1527329fe5d7704e41c65a8376d498bf93372f46155600420c9` |
| `potion-green` | `tiles/potion-green.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0114.png` | 16×16 | 182 | `486bea807469ea50e471bd9a8e5d60424386b81b0bbef0c84f3cda285d8cf088` |
| `potion-blue` | `tiles/potion-blue.png` | Tiny Dungeon | `2d/Tiny Dungeon/Tiles/tile_0116.png` | 16×16 | 182 | `610de03ee2d2a7d452159a885707217ccb17c6c18444418d7f21496d76a65f76` |

> 备注：`flower`（`tile_0002`）与 `grass`（`tile_0001`）为带草地底色的不透明 16×16 瓦片；其余 13 张均为透明底色独立物体瓦片。

## 统一替换入口用法

```js
import { drawTile, TILE_KEYS } from './aurora/open/index.js';

// 从左上角 (x, y) 绘制 size × size 正方形；就绪并绘制成功返回 true，未就绪或未知 key 返回 false。
// 内部使用 Vite 静态 ES import，并在绘制期间临时关闭 imageSmoothingEnabled 以保持像素锐利。
if (!drawTile(ctx, 'chest', x, y, 32)) {
  // 图片尚未加载完成时回退原有程序化绘制
}
```
