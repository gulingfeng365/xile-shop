# R139 一次同号接续：最小隔离合成包

**开发合成，不是上线或审批。** 以完整 `7ff1b5db92e05c52d6e3aa5671b2fa35f2d86b49` 为唯一父树；精确取 `79dc0b0878b8f46a7f983fc04a2ddc74437ae700` 中的下列 Git blob，不把其 R137 历史树整分支覆盖 R139。保留 7ff 的默认关泳训/接续读投影、接受普通 GET 的原公开形状、原时钟与实名能力。该包只进本地回环、SQLite 内存，不改任何正式 Worker 入口或部署配置。

## 1. 可独立运行一次的最小文件闭包

已有 7ff 主体/数据库夹具原样复用。以下 13 个是原同号执行证据命令相对 7ff 缺的传递依赖，逐字复用。泊位两个模块只是原工厂的静态依赖；本包没开泊位、未移动现车，不把存在模块视为权威停车。

- `tools/isolated-lineage-qa-evidence.mjs` — `128e56749b2526acbb319d5feecd070f2f29165c`
- `tools/isolated-lineage-reload-fixture.mjs` — `361e8d2e639015eea727519a8a035527e8dd1a58`
- `tools/isolated-lineage-options.mjs` — `c268dd9aa9df9b544253b9c996c833d2332807ba`
- `tools/isolated-lineage-native-role-read.mjs` — `9408a2df9c1f90affdfd98a15083bfd377467d22`
- `tools/isolated-lineage-result.mjs` — `25c5f7840fb825edef56636846696a39cd0d375e`
- `tools/isolated-lineage-preview-execution.mjs` — `79f86b71fb54fd4aca0e3e7b1041366f59c72c29`
- `tools/lineage/world63-human-life-boundary-isolated.mjs` — `141838b88d77bf2f4dd530f25f20ee329f985a68`
- `tools/lineage/world63-human-adoption-candidate-isolated.mjs` — `0eb9e09e081a8c707c00aab3ca151b4a8ed3e348`
- `tools/lineage/world63-shared-life-preview-isolated.mjs` — `4ae933fe20a7d0c53500500ddfb99b1b39421ff9`
- `tools/isolated-lineage-home-transaction.mjs` — `6148c970c554990a970a18f6210a15032e3c8a10`
- `tools/isolated-lineage-parking-handoff.mjs` — `5ee89691c4853935bac1d9b1cc5316ff82077715`
- `development/society/world63-parking-instance-key.mjs` — `63193dd80617c48d826ced948cb0e7c2c8c73a1a`
- `tools/isolated-lineage-write-scope.mjs` — `d9eaed66802853536830b89995d662005d45c85c`

可选「无写日常预检」复用同一面板，另需三个文件：

- `tools/isolated-lineage-qa-read-evidence.mjs` — `bb5ecd0bedbb972aea9070d82caab7b9ee8141e8`
- `tools/isolated-lineage-native-resume-fixture.mjs` — `6cc31cbbcca7e880800557bf64970baa6df0c9cd`
- `tools/home-cid-bridge-prototype.mjs` — `b139bb4cab7aa752ae86e36b5e5b8da5ec1d4565`

没有携带旧整套测试、账号真实信息、生产恢复、NPC 执行、泳训发证、公司/票务/停车/财政写能力。没有把 79dc 的开发分支整个 merge 到 7ff。

## 2. 运行边界

- 从正式形状的 raw `world63AuthEntry` 请求 `GET /api/world/world63/society`，仍为普通只读；默认不调用任一私有读源、不加接续投影。raw POST 405，这不声称高一层业务路由的其它正常动作都拒绝 POST。
- 上述 raw 入口无任何 `/__lineage_qa/*` 路由，404；本地 isolated 执行缺显式测试模式依旧 404。显式测试模式也拒绝 GET 打开执行（405）；GET/读材料本身既不能切换身份也不能批准。
- 专用本地夹具允许一次同号真实隔离 POST：身份/选择、世界/CID/世代和预留到期必须匹配原只读证据，同一事务保持原收支与写集；成功仅一条零金额接续回执。此分支给开发回归，不代表实际账号操作已经批准。

```sh
CITY_NATIONAL=1 node --test tools/isolated-lineage-composed-off.test.mjs
# 仅在明确使用本地合成夹具时：
CITY_NATIONAL=1 node tools/isolated-lineage-qa-evidence.mjs
# 日常只读，不触执行：
CITY_NATIONAL=1 node tools/isolated-lineage-qa-read-evidence.mjs
```

上线、生产 QA 登录、修改余额、继承企业/在途席、操作时钟或迁移均不在范围。
