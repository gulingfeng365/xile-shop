# 家庭车辆只读登记接入

依赖 #997。将 createFamilyRegistry 返回值作为 #1003 openFamilyCoverage 的 readMobility 参数，并传入 #990 的 familyDemand、familyVehicleTarget 与由同一收入投影得到的 offset。持有方传入 manifestId、当前地图、readInputs 及 familyRegistryAuthority。独立使用时以同一纪元、世界版本、世界毫秒和家庭 ID 调用。接口仅供服务器批次处理，禁止透传请求体或把内部明细交给客户端。

readInputs 接收当前范围和各成员的核验字段。回传同范围、verified=true 与对应成员的驾驶资格、登记用途类别和版本。提供 market 时复用 C38 逐户既有收入、经批准的 scoreIncome 映射或完整收入期间凭证，另附城乡、交通、车位、价格及预算依据。可见数量只接受同期地图持有方提供的 visibleInstances 集合。不得从存款推算收入、从成年人推算驾驶资格或从全国均值生成各家收入。原始持有记录只在服务端读取。调用方不能通过分类或市场回调指定车辆、停放位置或替代产权。

- 玩家使用原身份账户关联的 people.caravan。已有账户且明确无车可以计入零辆。实车要求权威分类、实例号及版本一致，租车不计入自有。
- 正式生成 NPC 经 readFormalNpcPrincipal 验证。原银行仅可结算已授权的工资和租金。无可信登记、未开户、仅有住房字段、身份冲突或账户冻结都保留未知。无开户、扣款或自动补车逻辑。
- 缺一人的登记证明就不输出全户持有量。完整的用车模型输入仍可独立计算期望，购车缺口和意向保留 null。读取期间迁户、撤销或版本变化丢弃旧读数。只在已核验的稀疏家庭调用，尚未用于生产全量统计。

在仓库根目录执行

```sh
CITY_NATIONAL=1 node development/society/world63-family-mobility-registry.test.mjs
# 下列为与 #990、#1003、#1007 联合回归
CITY_NATIONAL=1 FAMILY_MOBILITY_INTEGRATION=1 node --test --test-concurrency=1 development/society/world63-family-mobility*.test.mjs
```

原生 SQLite 独立 3/3，含 #990 的读取测试 4/4。测试夹具加载原民事、住宅候选与银行候选 DDL，验证正式类型账户零开立、原银行拒绝未授权车辆命令、玩家原生购车、迁户和撤销。服务代码只读。未改线上数据或共享入口。回退撤回本 PR 新增文件。
