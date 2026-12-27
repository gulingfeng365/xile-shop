# 总店与分店的室内恢复

#820 只恢复全国地图 `front-*` 的访客位置。旧存档只有门牌和坐标，无法区分同址更替，恢复结果不能作为出勤、计薪或任职凭证。客户端不改账户、角色、权限、工资或服务端数据。

恢复前检查当前会话与存档作用域、公司营业状态、唯一门牌、城市与干道、楼层、室内碰撞及人行出入口。商业行业按模型限制为 3 到 11，行业 0 只接受登记的公共办公室。警务、司法继续使用原入口。异常时放弃室内恢复并沿用原街道逻辑。出门沿用原有出口和碰撞规则。

## 本地构建和回退

使用包含楼层图、`workplaceContinuity` 和原警局双入口的当前资源。先独立核实整个制品、`/city2d.js`、`/open-world.html` 的 SHA-256。不要用仓库旧客户端覆盖官网，不要发布合成样本。

```sh
node tools/xl32-g09-firm.mjs OLD MAIN_SHA256 CITY_SHA256 PAGE_SHA256 NEW
```

输出到新文件，核对报告中的 `restored` 和原制品摘要一致。只有城市脚本和页面的一处缓存键发生变化，缓存键追加 `-firm-` 及新脚本摘要前 12 位。安装器拒绝重复接线及锚点漂移。单脚本用 `removeFirmReturn` 反向校验，完整回退使用原制品恢复脚本和缓存键。

## 本地复验

```sh
CITY_NATIONAL=1 XILE_CITY_ASSET=OLD_CITY_JS node --test --test-isolation=none development/society/world63-workplace-firm.test.mjs development/society/world63-workplace-space.test.mjs tools/xl32-g09-firm.test.mjs
CITY_NATIONAL=1 node tools/xl32-g09-browser.mjs NEW NEW_SHA256 TEMP_DIR front-0-2:390:branch front-0-0:320:firm
XILE_POLICE_DESK_ASSET=NEW_CITY_JS XILE_CHROMIUM=/usr/bin/chromium node tools/world63-police-desk-exact-overlay.browser.mjs
```

单测覆盖 63 城 9 个商业行业，共 1,134 个门牌、3,276 次楼层恢复。浏览器测试只使用内存库和模拟访客，分店由独立经营者在样本中开设。核对逐层服务点、刷新、出门、出门后刷新、余额和访客操作，另在独立页面点击原警局双入口。未测试正式账户、跨城寻路或实际任职。
