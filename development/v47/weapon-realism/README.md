# 靶场装备写实升级

本次升级保留 `range-starbridge-c1`、`range-windwatch-s2` 和 `range-grayridge-r1` 三个现有 SKU，在商品检视器的程序化几何中增加了分层外壳、枪管、枪口、顶部导轨、机械瞄具、扳机护圈、弹匣、握把防滑纹、接缝和金属高光。

全部细节由 `site/supermarket-inspector.js` 的确定性几何和材质函数生成，没有下载外部模型、贴图或动画，也没有使用现实枪械品牌或商业游戏资产。靶场仍然是虚构游戏装备，实际发射只消耗游戏训练弹。

复测命令

```sh
node --test development/v47/weapon-realism/test.mjs
node --check site/supermarket-inspector.js
```
