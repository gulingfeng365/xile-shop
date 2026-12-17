# 63 城只读预检包

本分支不配置任何 Cloudflare 实例或生产绑定。它仅用于验证独立静态资源、现有账号会话和正式世界快照的路由边界。地图的本地渲染和路线演示不代表正式玩家坐标、世界交易或运行中的后台模拟。

| 路由 | 方法 | 行为 |
|---|---|---|
| `/open-world` | GET / HEAD | 同一站点有效会话且存在已处理的权威世界快照时才返回 63 城预检地图。 |
| `/world63-assets/<清单项>` | GET / HEAD | 压缩包内精确匹配的 JS、CSS，不包含独立城市实验页面或 Three.js。 |
| `/api/world/society` | GET | 连接现有会话、时钟服务与世界版本，只返回受众自身的银行快照和世界时钟。 |
| 其他 | 无 | 候选自身不代理、不重新分配或接管其他站点路由。 |

没有 presence、写操作、计划任务、用户开户、初始化世界、钱包/背包替代状态。允许观察已经暂停的现有世界，缺失或损坏数据返回 503；还未初始化时不会以假世界顶替。只有地图固有的地理依赖 `city2d-engine.mjs` 复用独立实验的底层地形模块；独立实验页面、旧版入口和 Three.js 不在清单。

从仓库根目录执行：

```sh
node --test development/society/world63-entry.test.mjs development/society/entry.test.mjs
python tools/build-city2d-worker.py --world63-readonly > /tmp/world63-worker.mjs
```

验证在内存 SQLite 和私有绑定替身中完成，直接调用生成的 Worker 模块；无监听端口、无线上请求。命令输出的模块需要和 `development/society/world63-entry.mjs` 同目录打包解析相对导入；它本身不是部署命令。尚未接入正式发布链路，移除此候选的文件不影响原打包入口。旧版官网路由或其他团队部署在此不作任何修改。
