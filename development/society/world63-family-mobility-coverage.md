# 家庭用车与已提交人口分区核验

服务端只读候选，基线 802fceb64bdf64bdeb6764611cb94dbad6bcfee6。复用人口初始化控制器的 32,256 人原范围和 567,744 人新增范围，共 1,322 个分区。mobilityCapacity(true) 仅按全国名录测算 25,000,000 个位置的分片容量。该容量不代表正式准入、初始化、家庭户数、就业或产权。

1. 由授权任务持有方把原初始化 scope 与 C38 读取服务传入 openFamilyCoverage，并使用 familyCoverageAuthority。不要把选择范围、版本、时钟、户号或事实读取交给浏览器。读取器在同一任务复用，按 start、count、worldVersion、worldMs 读取每次最多三个连续分区，沿用原有核验与撤销检查。不能从未提交的分区推断人数或车辆。
2. 仅采用当前正式成员、初始家庭回执和未撤销的 C38 别名交集。modelOnlyPeople 保留为无家庭产权依据的模型人口，unresolvedPeople 记录已经覆盖但不满足完整家庭核验的人员。跨边界拆户只在完整窗口中计一次，不能加总重叠窗口、不同版本或未核齐的批次。拆并户需要当前名册权威重新确认。成员核验按需对本次户号做一次实时人数分组，当前库缺少 household 表达式索引，大范围连续读取须先核实查询成本，不能在每帧调用。
3. 通过 familyMobilityObservation 组合 #990 和 #997。readFacts 为服务端可信回调，返回同一家庭、版本与时钟下的已核验成员绑定、市场输入及可选的地图实车实例集合。每个成员必须有精确 CID、代际、版本和状态摘要，已查无车显式传 caravan=null。缺少凭据时保留未知，不把企业、事业单位、公共交通、特种车当私家车。未接入车辆读取时仍可核对人口，车辆各项 vehicles 为 null。
4. demand、registered、visible 分开统计，租车单列，visible 按现场实例集合与已查车辆取交集。输出只供内部批次核对，不返回成员、地址、账号或存档，不开公开路线。模型意愿、隔离绑定和车库位置均不能触发正式购车。

在仓库根目录运行

```sh
node development/society/world63-family-mobility-coverage.test.mjs
node --test --test-concurrency=1 development/society/world63-pop-initial-simulation-{control-plan,finish-group-sqlite}.test.mjs
# 合入 #990 和 #997 的工作树可再执行
FAMILY_MOBILITY_INTEGRATION=1 CITY_NATIONAL=1 node development/society/world63-family-mobility-coverage.test.mjs
```

独立 5/5，合跑 6/6。原生 SQLite 以隔离数据建立两份各 512 人的真实格式分区，复用原身份复核、准入与初始化 SQL 和读取器，家庭/别名为最小列夹具。联合样本使用原车行内存交易和隔离地图实例集合，未写生产，不能据此声称正式 60 万进度或实际地图可见数量。回退撤回本 PR 新增文件，不改表。
