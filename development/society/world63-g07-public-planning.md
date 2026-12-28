# 公共服务需求、容量与缺口

第 07 组向第 03、06、08、09 组提供分区规划接口。基线为全国设施目录 [#1108](https://github.com/gulingfeng365/xile-shop/pull/1108)。本模块输出需求、所需空间、设备、岗位和差额。招聘、排班、正式预算、政策审批和路线均由各自系统负责。

## 区域输入与结果

现有 296 区的城乡人口、面积和人口密度来自 `XL-GEO-1.0-rc1`。年龄比率来自 C38 世界版本 3591 的准入归档，报告同时提供被观察样本、年龄未知人数与来源。六档收入取原 C38 初始收入模型。交通按已有分区接驳档案逐段累加至区服务中心，提供居民加权里程及居住点到中心超过 8 公里的人口数。实际到达率需独立的交通方验证记录。

覆盖 16 类规划服务。基础门诊负担使用人口和学龄前、老年样本比例，收入分层和密度影响公立服务负担，城乡分配和接驳里程影响医疗网点、应急、消防、教室及养老的分布。学位和照护量使用对应年龄段。资源与岗位按候选单间教室、床位、检查设备、接诊或办事窗口负荷折算。就业输出为规划所需同时岗位，正式在岗独立核取。

`settlementServices.urban` 与 `settlementServices.rural` 采用原六类聚居点聚合建成地密度、六档收入和接驳条件。年龄使用同一区的归档样本比例。城乡服务量按两类地区的相对需求分配，各项加总等于分区规划总量。共用设施的建设量留在地区层面，供财政与政策按服务区统筹。

## 调用合同

`projectPublicServiceDemand(district)` 接收现有地区聚合数据。各类型返回容量单位、需求量、规划建筑、资源和岗位。调用方可将可追溯的现行运营输入交给 `publicServiceDistrictReport(plan, catalog, observation, publicCapacityAuthority)`。对应快照须由服务端 owner 验证，按同一时点核对同门牌、类别及当前班组。门诊有效值取医生、护士、接诊间、设备和库存的限制，按日比较需当日完整服务分钟。学校核对教室、座位与教师，养老核对床位、设备及护理岗位，消防核对班组、车辆位和设备。

报告把地图设施数、规划选址缺口、部分已核容量和可比较的有效服务缺口分别给出。地区同类设施清单已核全时才给完整容量和床位差额。已核排队样本使用过去一个游戏日的观察次数与分钟总数。已有交通方确认覆盖且分母相符时返回总体或分科覆盖率。警方条目用于建筑规模和行政受理容量。

```sh
node tools/world63-g07-public-plan.mjs
node tools/world63-g07-public-plan.mjs YD-XL-XLC-YX
CITY_NATIONAL=1 node --test --test-isolation=none development/society/world63-g07-public-planning.test.mjs development/society/world63-formal-public-service-planning.test.mjs development/society/world63-c38-income-distribution.test.mjs
```

现有公开规划及归档文件可复算全部地区。只读脚本未取生产排班和到达凭证，实际容量及覆盖为空。13 项测试通过，包含 296 区、城乡与服务需求守恒、原收入与正式公共服务查询、缺项与重复证据拒绝。可独立撤回规划模块及脚本，州分片和试点保留。正式接入与发布按 #32 执行。
