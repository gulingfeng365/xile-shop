# 全国 63 城受控候选：未部署

`python tools/build-city2d-worker.py --world63-owner-rollout` 生成独立候选包，复用原站的 `XILE_DB`、`WORLD_CLOCK` 和 `__Host-xile_session`，不使用本机试玩账号、假银行余额、旧存档导入或其它时钟。输出文件需要和本目录的 `world63-owner-entry.mjs` 打包解析相对导入。默认所有路由关闭；正式环境的所有者必须通过可信运行配置设置 `WORLD63_OWNER_ROLLOUT=owner-approved-v1`，以 `SOCIETY=enabled` 加载服务，并在模块加载前确定 63 城服务端模式。请求参数、Cookie 之外的伪会话或前端地图标签无法为此授权。

- 精确 `/open-world`、`/world63-assets/` 清单、`/api/world/world63/society` 及其 `/presence`。不接受旧社会端点、不配置旧路径、不挂定时器，不代理未知请求。四站班表只复用原站同源 `/api/world/transit` 查询、免费预留及取消。本候选不接管或代理该接口、不新增收费或票务库。只有原接口确认时钟且未暂停时才显示操作；每次操作明确确认，由原接口的原站会话、同源校验、权威暂停检查及票务事务实际处理。
- GET 读取权威快照。没有已存在的全国世界/角色时显示只读准入状态；不会创建世界、角色、银行账户或游戏余额。POST 仅在检查会话、同源、地图模式、真实世界和角色、权威时钟未暂停之后才进入原 Worker；原 Worker 仍执行自己的验证。旧站 Worker 不受默认规则影响。候选内的本地地图位置不从旧机存档导入。
- 不装载单独的 3D/实验 UI，不自动开启隔离农业、手稿出版、官方背包或任何测试开关。未增加正式的开档审批/首次建角动作。独立的首次建角应使用已批准且版本受控的全国世界、原角色形状、只写该角色的原子 CAS 和零余额/零库存变化，并单独验证关联边界；在此之前新角色无法提交任何正式事务。
- 激活前再次在授权配置中核实旧路线没有同时对同一全国位置表写入、环境加载的是全国网格、数据库已有实际全国世界版本、暂停状态和正式时钟正常、UI 用新资源命名空间，原站四站接口已提供经过验证的 `clockVerified` 且原路径未被 63 城 Worker 覆盖，准备候选路由回滚。此分支不承诺生产可用。

```sh
CITY_NATIONAL=1 node --test development/society/world63-{owner-entry,auth-entry,play-fixture}.test.mjs
CITY_NATIONAL=0 node --test development/society/world63-owner-entry.test.mjs development/society/entry.test.mjs
```

测试只使用已隔离的内存 SQLite 和时钟服务代用品，不查询真实旧账号或生产数据库、不联网、不拉起浏览器。
