# 全国市政服务班次模拟

在仓库根目录执行 `CITY_NATIONAL=1 node --test development/society/offline-district-cycle/world63-utility-operations.test.mjs`。用 Node 24 读取既有地区账本和天气模块，无网络、无写库。

## 接入顺序

1. 从 `design/world/regions.json` 取同一市的全部区级行，一行调用一次 `createUtilityOperations(row,{startMs,alarmCounter})`。起点对齐现有四小时班次，提供截至起点的累计警情数。输出为独立模拟状态。
2. 在开班时使用 `utilityShiftInputs(states, world, {cohort,operations,supply})`。world 只读 now 和 tick。operations 用区号索引本班建筑数 buildings、实测道路面积 roadM2、重车通行趟数 heavyTrips 和期末累计警情 alarmCounter。实际提交本班结果前要等到班次结束。重车输入按区统计通行事件，不能累加逐帧车数。既有气象模块中的大雨、暴雨增加路面养护需求。
3. `advanceUtilityCity(states, request)` 一次处理全市，按区号稳定排序。一次只分配一份市级资源。同分余数轮转。调用方只在整个计算成功后保存整组结果，随下一班继续，不能把同一资源池逐区复制。已有独立分区预算时也可单独使用 `advanceUtilityOperations`。不得混用两种分配方式处理同一班次。
4. `last.request.demand` 保存本班新增负荷。last 下各服务按 required、served、short、unused 核算。needed 是所需班组，used 是消耗量，backlog 只保留积压垃圾、养护工时、待处置警情。临时缺水、缺电和缺岗在当班记缺口。

## 数据口径

默认使用规划人口、建筑和交通用地。只有内部 `formal-public-service-planning-v1` 返回完整分区核验范围时，才能用 `admittedUtilityScope` 单独测算已准入范围。不得把准入人数加到规划人口，或把该范围当成实际在家人数。实际路面面积缺失时记录交通用地代理值，不推断真实道路里程。规划设施数不代表已运行产能。所有供给按每班传入，缺省为零。

- 水量单位为升，电量为千瓦时。规划日用水及平均功率取自地区账本。六班按本地时间分摊，余量随累计分摊取整。用水按人口与建筑 85% 和 15% 加权，用电按 70% 和 30% 加权。
- 每人每日 0.8 千克垃圾，每栋每日增加 1.2 千克。清运每车每班配一组人、运 6 吨。路面维护按面积、人口、建筑与重车通行计班组分钟，每分钟耗模拟材料 2 千克。每支养护队一班最多投入 240 分钟。
- 消防保障目标按每 5 万居民和每万栋建筑各一组累加向上取整。单次出警占用一组、一辆消防车和 3000 升水。先供已接警情，再安排待命与普通供水。日常保障需求不能被当成发生火情。

上述系数属于本次游戏平衡参数。已有医院内部保洁、救援勤务、施工合同、资金和货运班次不在此结算。本模块不推送正式派遣指令，不发工资、不扣费，不改变正式世界。停用时撤下调用方及本组文件即可。

## 有限储备与垃圾中转站

用 `createUtilityDepot(states,{capacity,stock})` 包装一个城市，明确给出水、储能、养护材料和垃圾中转站的容量与已有存量，单位分别为升、千瓦时、千克、千克。缺失的容量和库存按零处理。用 `advanceUtilityDepot(depot,{endMs,districts,roster,received,processedKg})` 推进一班，districts 可来自上面的气象与负荷输入。roster 仅提供当班人员和车辆。received 为开班前已确认入库的水、电、材料，processedKg 只允许处理上班结转的垃圾。超过容量或处理量超过存量时拒绝本班，不吞掉溢出。每区先按人车计算可清运量，再在全市剩余接收能力内分配，超出的垃圾继续积压。

下班后从返回值的 stock 读结余，last 查看期初、补给、消耗、处理和清运量。重放相同班次不会重复入库。只保存完整结果。此模式下设备与人员不会跨班自动续用，库存不会每班自动补满。
