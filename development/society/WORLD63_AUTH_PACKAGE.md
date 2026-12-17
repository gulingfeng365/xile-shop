# 全国 63 城：独立鉴权只读候选

运行 `python tools/build-city2d-worker.py --world63-auth-readonly` 生成 ES module。部署前须与本目录中的 `world63-auth-entry.mjs` 一起解析相对 import。本文件不指定或改动任何线上 Worker、路由、Cron 或数据库。

* 页面唯一精确入口是 GET/HEAD `/open-world`。脚本、样式和四站班表 iframe 全部来自 `/world63-assets/`；图层不加载旧 `/city2d*` 或独立 `/explore`、城市实验页面。班表 iframe 和脚本资产使用同一发布版。
* 现有 `__Host-xile_session` 联接 `sessions` / `users`。运行模块必须在首个 import 之前启用 `CITY_NATIONAL=1`，浏览器固定 `data-nation=63`；不能从请求、cookie、URL 参数或位置推断运行模式。不满足服务端模式或钟表绑定，直接 503；会话无效，401。
* `/api/world/society` 只 GET，从同一个真实用户和已存在、匹配 63 城的世界读历史快照；不调用 `processWorld`，不创建玩家/世界，不推进时钟，不提交现有用户操作。没有玩家或世界快照时地图可以显示已鉴权的真实路网，社会区域如实报不可用。全国地图的本地游览不会覆盖旧存档。
* 班表 iframe 只允许同源嵌入，读取本站已经存在的 `/api/world/clock` 和 `/api/world/transit`，不代理、不复制，也不接管这两个线路。隔离候选不接收预留、取消、presence、定时器写入或官网背包试验接口，不改变原班表改签规则；原站点世界钟服务可能按既有机制检查点落库。
* 不会部署真实浏览器测试；使用现有官网时钟、真实四站班表和旧官网数据的最终线上验收仍由发布者负责。旧版/实验/3D 的路径保持原主域生命周期。

```sh
CITY_NATIONAL=1 node --test development/society/world63-auth-entry.test.mjs
CITY_NATIONAL=0 node --test development/society/world63-auth-entry.test.mjs development/society/entry.test.mjs
```

测试在内存 SQLite、私有时钟绑定替身下完成，运行期间任何意外全局网络调用会报错；没有启动 HTTP 服务或读取生产数据。
