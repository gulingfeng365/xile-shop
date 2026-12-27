# #29 家庭车辆服务端候选

基线 4babf327f6b0185ff94d163276c70fc5cd7f4257，独立于需求 PR #990。无迁移、无入口切换、无生产写入。

## 接入边界

- readFamily 复用 readFormalPopMember 校验当前身份、代际、成员状态摘要和生效纪元，使用最近的正式 household 事件处理迁出与迁入。初始家庭凭据只证明 C38 来源。原成员缺席时须核验已迁户。来源序号、映射或当前身份不符返回 null，不显示无车、不收回资产。当前查询按 household 读取完整成员，生产调度前须由 #32 评估表达式索引及开销，不能全量按帧扫描。
- familyGarage 复用 #250 的 registeredOwner，限定服务端分类为私人使用的车辆。自购要求家庭身份，企业日租只记租赁，二手过户的来源必须是该市车行库存。旧牌待核、额外车主或库存/租售混合字段禁止办理。同车重复、同牌或同车位冲突中止。只向面板投影聚合值。传入当前可见、已核验的实车实例 Set 才能统计地图车辆，缺失保留 null。租赁单列。个人仍限原有一个 caravan，多名登记成员可组成多车家庭。
- prepareFamilyTrade 仅接受民事准入的 player 及其本人账户，禁止把 generated-npc 关联到同名 people 或银行账号。由持有方注入经授权的会话、世界头、实时时钟、地图、车型归类和周围实车。购车、租还、出售、保养使用 readVerifiedFormalObserver 验证本人位于交车位或本城车行柜台 120 地图单位内，投保可远程办理。整批提交时复核完整名册、原步行回执及原两秒期限，沿用银行及社会版本 CAS。失败弃置快照。转卖时车行库存保存去除前车主凭证的车位，过户保持车、牌、车位及递增版本。旧库存无可靠位置或满 12 辆不办理，避免另选位置或挤掉尚未出售的实车。接入共享入口前还需让其他通道遵循库存占位与排他检查。
- settleFamilyTrade 是受信宿主的单笔提交入口，要求 familyTradeAuthority、已核验的会话及车主。报文字段按业务白名单排序，回执绑定纪元、登记人、代际和原始订单。同一订单在预检、并发提交或应答丢失后重试时仅返回原结果，不会重新购车。不同订单内容、额外凭证字段、受限车辆转售直接拒绝。如需附加其他部门的写入条件，使用 prepareFamilyTrade，把全部语句放入一次授权原子提交。
- familyFleetSnapshot 仅供短交易。一个只读语句取原世界头、当事人、关联单位、车行和维修厂。保留其他真实玩家的 caravan 及二手库存用于查重与车位排他，其他人的原始存档和 NPC 实体不加载。提交仍使用原 writeState 和银行回执，省略无关人员。当前查重仍需遍历已有玩家车辆，尚未压测全国实库。
- familyTrip 仅接受服务端同一快照中的车主、驾驶人、有效授权、驾驶资格、活动目的与车位、现场步行凭证和运动采样。每次仅将返回值替换原车主的 caravan，需随版本、车门凭证及排他占用原子持久化。服务端私有行程不可直接序列化到公开视图。必须同时防止旧入口交易/占用绕开行程锁，未协调前不挂共享入口。途中无法核实安全车门时 resumeFamilyTrip 返回 null，禁止改在车行重生。
- 通勤测试用车行工作目的地和隔离授权，在街道上逐点核验运动、拒绝跳点、重新读取序列化状态、停稳泊入。未接正式岗位班次或自动寻路。其他活动只接目的与目的地输入；步行、骑行、公交、出租车须由上游提供可用性。正式 60 万及全国户数、登记量、地图实车量均未测。

## 复验

从仓库根目录运行

```sh
node --test --test-concurrency=1 development/society/{fleet,world63-family-mobility,world63-pop-formal-durable}.test.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/{world63-family-mobility,world63-national-plates,world63-registered-vehicle-key}.test.mjs tools/xl32-registered-parking-secure.test.mjs
CITY_NATIONAL=1 node tools/world63-family-mobility-browser.mjs
```

默认模式 3/3 文件，全国模式 4/4 文件，家庭用例 9/9。SQLite 使用既有银行、世界、实体、原生人口准入和事件、正式步行候选表。C38 来源表为最小列夹具，起点使用隔离测试锚点。覆盖冻结重复失败、重试、占位失败、保养、租还、转卖、二手抢购、共享和非家庭排除。Chromium 隔离面板 320×640、640×320、1280×820 点击确认购车后冻结失败，解冻后在成功扣款时主动断开连接，再次重试确认原单只扣一次。三尺寸刷新无横向溢出，登记变化不会推算地图数量。完整共享 UI 尚未集成。

回退撤销本 PR 新增文件。无数据回退操作。

## 现有地图的独立浏览器回归

原 build-city2d-worker.py --world63-owner-rollout 遇到 Owner map loading viewport changed（首页已经包含加载标记）。仅测试时使用 tools/world63-family-mobility-browser-entry.mjs 从仓库静态资源构建内存入口，复用原脚本的全国接口路径和模式头。没有修改共享构建脚本或开放认证。设置 LOCAL_TEST_TLS_KEY 和 LOCAL_TEST_TLS_CERT 为临时回环测试证书路径后运行

```sh
CITY_NATIONAL=1 node tools/xl32-registered-parking-secure-browser.mjs tools/world63-family-mobility-browser-entry.mjs
```

Chromium 1280×820 实际操作 /open-world。既有租车从 [7895417,8349728] 驶至 [7895422,8349728]，保存、刷新、原位重新上车，sameTitle=true、unchangedBalance=true、errors=[]。该回归仅证明原登记车 UI，在家庭面板和家庭驾驶接入共享入口前不能推算为家庭共享 UI 验收。
