# 全国现有单位实际物理工位只读候选

正式数据只读 v4596，819单位；756个全部63城基准地块和1890实际工作楼层有效，5166不同有角色的站位。63扩展单位缺可信单位↔地块映射，明确未核，不能用相似地名或 sector 估算。角色之间共用工位，不可相加；实际空岗、工资预算和出勤未知。无正式数据写入。

复用现行 `public-services-runtime.mjs:entryEmployerMapBindings()`，不第二次打包全国地图。仅内部 `physicalWorksiteReadAuthority` 可调，生产接入由根统一安排；现有角色、单位、工资、审批与雇佣owner规则完全未改。 `readFormalPhysicalWorksites` 对现行 world format 2 一条SELECT一致读取，生成按63市×12行业和角色兼容性的保守物理依据。数据缺失或不一致拒绝，不创造记录。

重跑独立SQLite: `node --test development/society/world63-formal-physical-worksite-read.test.mjs`。真实共享地图重跑：通过获准D1只读执行源码PHYSICAL_SQL或同等单语句快照，保存仅该最小数据到隔离临时文件，`WORKSITE_ACTUAL_SNAPSHOT=... node --experimental-vm-modules development/society/world63-formal-physical-worksite-read-native.mjs`，stdin传实际共享模块gzip/base64 JSON分片 {data}，最后 {done:true}。历史固定断言819/756/63仅用于本证据日期，正式数量变化时需按真实snapshot核。不得存原始正式数据或凭据。
