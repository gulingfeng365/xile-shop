# XL-01 · SHARK 第一轮隔离证据

接管基准：`dc73b569e202a1ab5934df95b702a7da2d788714`，父基准确认为 `29443bf41dfeb875bdc73ddce055bd716cdcbde9`。代码目标为 `team/shark-v1`，不合入 main，不切流。所有银行与存档用例使用 Node 24 临时 SQLite 和合成账户。国家地理使用已提交的候选数据，不重新生成。

- Clock：复用 WORLD_CLOCK。保留旧调用 `sample(env)`，另提供 `readClock` 返回 `worldMs, paused, rate, revision`。旧隔离响应没有 revision 时返回 null，不生成假版本。拒绝时钟倒退、畸形暂停和不可用响应。没有修改生产时钟或倍率。
- Actor：只读适配接受现有会话已辨认的 UID，读取现有用户、世界头和银行。UID 不是 personId 或身份证号。不假定已完成正式玩家/NPC 控制关系映射。失败只报结构化类别，不泄露底层异常。只读建议不替代写入权限、提交前复核、账本事务和版本 CAS。
- Law：比较 Dot `6192f98`。新增受信身份/在任/地域/版本/线上的准入判定，真人和 NPC 取用同一条款。尚未把法典写入接到双证政策执行器，也未宣称票价生效。
- Receipt：现行 society 交易以 `bank_accounts` 和事务触发器为准；对账只读核对一笔成对买卖回执。Dot `b077f19` 为合作银行一次性资本约束，不等于 society 的买卖回执；不跨库拼金额，也不凭分支名推断生产。
- State：没有新迁移。并发、重放、冻结和注入尾步失败后检查世界头、实体、回执、余额；另验证损坏存档为 503、客户端非法 JSON 为 400。成长/继承复用现有世代规则；合成存档验证离线保持等待、不换账户和不重复过户。临时派生亲属不是稳定谱系，未完成全国人口持久化。
- Mind：现有 `107cf94` 在基准历史，`c199435` 为未部署的独立语义候选。LIFE 侧私密回执问题已登记给其负责队，未覆盖其文件。

## 命令与边界

```sh
node --test development/parliament/policy.test.mjs development/society/live.test.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 tools/national-*.test.mjs tools/city2d-facades.test.mjs development/society/traffic.test.mjs
node --test --test-concurrency=1 tools/society-preview.test.mjs tools/city2d-orbit.test.mjs tools/city2d-body.test.mjs development/parliament/{policy,statute-decision}.test.mjs development/society/{live,clock-identity,authority-read,shark-save,growth-lineage}.test.mjs development/shark/*.test.mjs
python tools/world/verify.py
python tools/build-city2d-worker.py --integrated > /tmp/xl01-integrated.mjs
node --check /tmp/xl01-integrated.mjs
CITY_NATIONAL=1 SHARK_EVIDENCE=/tmp/xl01-screens node tools/with-society-preview.mjs python development/shark/preview-smoke.py
```

基准命令 30 项通过；全国 51 项通过。世界离线校核 350,000 km²、25,000,000 人、63 城、296 区、632 条线路及 17,842 条接驳。双端 Chromium 仅测原入口/全国入口加载、旋转及 3 秒画面活动采样；非手机实机、多用户压测或全国实时人口模拟。四张截图见附交证据包。预览关闭后端口不可连接，未留下本轮服务。

|浏览器视口|银杏路活动帧/秒|全国入口活动帧/秒|
|---|---:|---:|
|桌面 1280×860|26.1|31.2|
|移动模拟 390×844|31.0|32.3|

回滚：在隔离集成分支反向回退本批提交；无 schema、账户、正式存档或生产数据迁移。跨队契约仍缺正式 Actor 映射、LIFE 事件供方、MACRO 单位/回执供方及法典双证写入；需要受信数据联调再认定通过。不得凭这里的隔离结果发布。
