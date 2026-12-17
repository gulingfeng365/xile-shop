# 四站票务暂停 — 官网已发布（2026-12-17）

旧 Pages 生产元数据：deployment `451a688f-261e-46df-9ffa-dedca7aafe52`、源 `6a330b5bf440bdd70d7443188c9382c767ac4c55:site/_worker.js`，Git blob `bd81ce9b5dcea3ff937cd528f3ea66a9cc1b6002`。归档产物 `transit-guard.mjs` 源 SHA-256 `087ffd57bb5a6569c6aadd3288b15da442b911bbeaaa67ffde69530b0a779b9c`，保留正式会话、票号、班次及余额；一条规范路径，票座仍在正式世界库，无额外数据迁移。

- 新 Worker `xile-transit-clock-guard`；版本部署 `670ca24743244857bfe4bcee9b965a37`。仅挂 `https://xn--fjqs1p.shop/api/world/transit*`（route ID `4633bc7fc4e54b2b98fc4bc2cf4bc0dd`）；星号只保证 query 进入 guard，Worker 内精确拒绝非规范路径。默认/预览域均关闭；没改 Pages 和正式钟。
- 官网普通和带 `?from=nw` 的 GET 均返回 `clockVerified:true`、`rate:0`、4 站，查询站正确、原始时钟不变、显示 1995-01-01。账号与写入只在隔离测，没有用生产票测试取消。
- 回滚：只移除上述 route；原 Pages 接回、无状态回滚和删表。原 Pages 独立预览域未被本修复接管。63 城地图没有借此发布。

可重现（在仓库另存已知参考提交并核对 Git blob，再本地运行）：
```sh
git show 6a330b5bf440bdd70d7443188c9382c767ac4c55:site/_worker.js > /tmp/xile-transit-reference.mjs
python development/v44/transit/clock-guard-release/build-transit-guard.py /tmp/xile-transit-reference.mjs > /tmp/xile-transit-review.mjs
cmp /tmp/xile-transit-review.mjs development/v44/transit/clock-guard-release/transit-guard.mjs
XILE_TRANSIT_REFERENCE=/tmp/xile-transit-reference.mjs node --test development/v44/transit/clock-guard-release/test-transit-guard.mjs
```
