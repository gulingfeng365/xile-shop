# #29 家庭车辆服务端候选

基线 4babf327f6b0185ff94d163276c70fc5cd7f4257，独立于需求 PR #990。无迁移、无入口切换、无生产写入。

## 接入边界

- readFamily 通过来源家庭回执的 ordinal、cid、generation 和未撤销的 C38 alias 读取当前人口记录。完整性不符返回 null，不能据此显示无车或收回资产。当前只覆盖初始回执仍匹配的整户，拆并户须接权威新名册。不得把正式 NPC 自动关联到同名 people。
- familyGarage 只读经服务端分类的私人车主绑定。同车重复、同牌或同车位冲突中止。只向面板投影聚合值。传入当前可见、已核验的实车实例 Set 才能统计地图车辆，缺失保留 null。租赁单列。个人仍限原有一个 caravan，多名登记成员可组成多车家庭。
- prepareFamilyTrade 用单次快照构造原车行命令与银行 CAS 批次。调用方必须核验会话、授权主体映射、有效世界头、时钟、在场车位和库存，整批提交，失败弃置快照。原生测试用两连接竞购。仅正式授权后才可接入实际 Worker。未额外生成资金或贷款，也未模拟报废、异地调车或无权车位分配。
- familyTrip 仅接受服务端同一快照中的车主、驾驶人、有效授权、驾驶资格、活动目的与车位、现场步行凭证和运动采样。每次仅将返回值替换原车主的 caravan，需随版本、车门凭证及排他占用原子持久化。服务端私有行程不可直接序列化到公开视图。必须同时防止旧入口交易/占用绕开行程锁，未协调前不挂共享入口。途中无法核实安全车门时 resumeFamilyTrip 返回 null，禁止改在车行重生。
- 通勤测试用车行工作目的地和隔离授权，在街道上逐点核验运动、拒绝跳点、重新读取序列化状态、停稳泊入。未接正式岗位班次或自动寻路。其他活动只接目的与目的地输入；步行、骑行、公交、出租车须由上游提供可用性。正式 60 万及全国户数、登记量、地图实车量均未测。

## 复验

从仓库根目录运行

```sh
node --test development/society/{fleet,world63-family-mobility}.test.mjs
CITY_NATIONAL=1 node --test --test-concurrency=1 development/society/{world63-family-mobility,world63-national-plates,world63-registered-vehicle-key}.test.mjs tools/xl32-registered-parking-secure.test.mjs
node tools/world63-family-mobility-browser.mjs
```

默认模式 2/2 文件，全国模式 4/4 文件。SQLite 使用既有银行、世界、实体和回执表，人口关联表为隔离最小列夹具。覆盖冻结重复失败、重试、占位失败、保养、租还、转卖、二手抢购、共享和非家庭排除。Chromium 隔离面板 320×640、640×320、1280×820 刷新无横向溢出，登记变化不会推算地图数量。完整共享 UI 尚未集成。

回退撤销本 PR 新增文件。无数据回退操作。

## 现有地图的独立浏览器回归

原 build-city2d-worker.py --world63-owner-rollout 遇到 Owner map loading viewport changed（首页已经包含加载标记）。仅测试时使用 tools/world63-family-mobility-browser-entry.mjs 从仓库静态资源构建内存入口，复用原脚本的全国接口路径和模式头。没有修改共享构建脚本或开放认证。设置 LOCAL_TEST_TLS_KEY 和 LOCAL_TEST_TLS_CERT 为临时回环测试证书路径后运行

```sh
CITY_NATIONAL=1 node tools/xl32-registered-parking-secure-browser.mjs tools/world63-family-mobility-browser-entry.mjs
```

Chromium 1280×820 实际操作 /open-world。既有租车从 [7895417,8349728] 驶至 [7895422,8349728]，保存、刷新、原位重新上车，sameTitle=true、unchangedBalance=true、errors=[]。该回归仅证明原登记车 UI，在家庭面板和家庭驾驶接入共享入口前不能推算为家庭共享 UI 验收。
