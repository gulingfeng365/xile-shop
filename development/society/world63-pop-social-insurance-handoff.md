# 全行业工作链数据来源和上线缺口（R492 菜单/工资证据核对）

基线 **8e86d54bbab8374f5eb601f880f04cead9a29507**（#554 正式源码；#32 R492 发布记录），只读 GitHub 固定内容和各候选 PR。不是当前远程正式 D1 的全量在岗/工资数据实测。核查对象为第一组非农的 11 个基础产业（sector 0–9、11）；农业 sector10 由另外组开发。

## 能证实的共用来源
- [site/city2d-jobs.js](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/site/city2d-jobs.js) blob b9d89c93e0bea0663c36038a0b5fc228769fd23e：12基础产业、每产业5基础职业，工资公式 12 + 2×角色序号 / 每4小时班次。这是目录/原玩法报价，不等于每名正式 NPC 的已授权薪资或支付。模型的固定席和204扩展目录不是已新增任用。
- [world63-occupation-economy-shadow.mjs](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/development/society/world63-occupation-economy-shadow.mjs) blob 19fdc87d1910eba9196d75409937e01f72e86170：已有 `readOfficialOccupationEmployerShadow(db,{firmId,expectedWorldVersion})` 单一正式 snapshot，验证 firm.staff 与 people.firm/role 的关系、独立 legacyNpcRecord、开业/封存/招聘、归属及工资目录、已入账 P&L。明确返回 `expandedVacancy:null,actualAttendance:null,approvedUnitAppropriation:null`。基础地图 `district-<city>-<sector>` 不是正式296区地址；仅有已登记 registry/market/number 对应才可核辖区。
- [world63-occupation-city-summary.mjs](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/development/society/world63-occupation-city-summary.mjs) blob 58e388eb28fe1b6ac82cfd883e0140e11ac03dfd：`registeredEmployment:null`、`formalPresence:false`；#475 的3464个工作站证明应遵循名册与时段，不代表全部人真正签到、受雇或领工资。
- [world63-occupation-economy-d1.mjs](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/development/society/world63-occupation-economy-d1.mjs) blob 8b38d74a51fc3520ce3b2c41aed849959b3a9b22：独立 economy seed 必须有合成 CID/generation、批准 employer contract、实际岗位、资金和工资预算；初始化 assignments/shifts 均空。通过原 hire + hold/work/settle 原子事务才有合成任用/工资。
- [world63-occupation-payroll-evidence.mjs](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/development/society/world63-occupation-payroll-evidence.mjs) blob 86a291b10c7a2ac203c77896135fbea65a91c064：原支持专项 service evidence 的产业只有 `{1:police-case,4:clinic,5:lesson,8:bus-run}`。必须同 epoch / CID / generation / assignment / employer / role / shift 范围、连续不可变的工作区间、合规服务，不允许把收据上的时长（数分钟）或企业营业额当满班工资；实际经济预算保留、结算仍走原 owner。
- [#528](https://github.com/gulingfeng365/xile-shop/pull/528) 的12行业11批准岗位录用是独立 synthetic，工资0；[#562](https://github.com/gulingfeng365/xile-shop/pull/562) 和 [#566](https://github.com/gulingfeng365/xile-shop/pull/566) 是204职业匿名建议/读出，不能确认正式任用或发薪。未来复用前者做合成任用，后者仅作需求分配。
- [world63-occupation-economy-planning.mjs](https://github.com/gulingfeng365/xile-shop/blob/8e86d54bbab8374f5eb601f880f04cead9a29507/development/society/world63-occupation-economy-planning.mjs) 829e4b68e8225b951ea8b456e5e72ad7c2cad21d：无公营独立单位拨款或确认企业预算应拒绝新增任用建议。政府总预算或店账的现金并不等于工资拨款。

## 11行业候选验收和下一步
|行业|当前已核的候选及任用/薪资证据|尚缺的实际数据|下一步最短路径|
|---|---|---|---|
|0 政务|[#515](https://github.com/gulingfeng365/xile-shop/pull/515)，[#526](https://github.com/gulingfeng365/xile-shop/pull/526) 仅合成角色和培训收据；真实地图+本地D1；R492 独立库已暂存候选、未切流|无正式办事员 CID代际/任用批准、独立拨款及整班证据|用 #528 独立预算和任用读取把真实员工绑定到授权角色，保留现有柜台记录；建立受控工时证据，不改变正式工资|
|1 公安|[#529](https://github.com/gulingfeng365/xile-shop/pull/529)、[#552](https://github.com/gulingfeng365/xile-shop/pull/552)、[#570](https://github.com/gulingfeng365/xile-shop/pull/570) 有旧315固定岗位、真实独立在岗和案件；#570工资0|当前正式在岗/预算不足以推出大规模警员实际薪资；编制建议不是任用|沿原 police-case service、#528 合同/拨款与#551工资时间链设计合成发薪，不扩启真实岗位或执法权|
|2 司法|[#517](https://github.com/gulingfeng365/xile-shop/pull/517) 具地图、两角色签到与程序回执，未通过任用/工资 owner|真实授权职位和独立司法拨款、连续工作/批准司法服务证据|复用 #528 批准合成任用、司法职位，接 #441 owner；不授正式裁决权|
|3 金融保险|[#519](https://github.com/gulingfeng365/xile-shop/pull/519) 真实训练对账和独立3联邦币手续费，直接 training 角色非合同；手续费不是工资|记录现有正式银行财务/岗位合同和薪资拨款，隔离工资证据待做|以官方 shadow 核单位与5类旧岗位，另授权隔离预算、任用和整班记录；禁止用银行存款代发工资|
|4 医疗|[#474](https://github.com/gulingfeng365/xile-shop/pull/474) 独立真实合成任用；[#551](https://github.com/gulingfeng365/xile-shop/pull/551) 11岗独立预算200→22、合成实收178、各4h原子结算；未官网v2验收|11岗并非正式医院全量新增名册；真实公营拨款/正式资格和实发未知|保留已独立完整薪资，不重复开发。按 #539/#551 单独合成上线；正式任用另专项|
|5 教育|[#468](https://github.com/gulingfeng365/xile-shop/pull/468) 独立 synthetic 教师录用、授课、连续工时，既有 R472 独立官网测试记录工资12；[#555](https://github.com/gulingfeng365/xile-shop/pull/555) 6类校园候选|只有单试点和后继校种，正式所有教师任用、预算、工资不可推定|复用 lesson owner、工位/课表与 #548/#555 接线；保护旧教程工资验证|
|6 商业|R483 已有独立 `world63-occupation-retail-bootstrap.mjs`、`world63-occupation-retail-pilot.mjs` 真实合成收银员录用及交易；[#543](https://github.com/gulingfeng365/xile-shop/pull/543) 合成餐饮订单收入20成本6|已发生服务收入非工资。无本批完整4h工资结算证据，企业正式工资额度另核|复用合成 unit revision/assignment 和 #528 预算，台前回执接连续工时，不从玩家余额直取|
|7 制造|[#520](https://github.com/gulingfeng365/xile-shop/pull/520) 两合成员工在岗、加工质检、买卖收据，成本32、成交收入30；声明无满班不发薪|完整班次、工资预算、工资实际结算与正式工厂任用缺失|延用已录用实体和工作场景；采用原 owner hold→work→settle，不以工厂销售收入冒充工资|
|8 交通物流|[#522](https://github.com/gulingfeng365/xile-shop/pull/522) 合成仓站三角色、签收、库存与成本收支；未声明工资支付|仓站签收与 bus-run 是不同业务；独立仓站工资服务证明缺失，正式司机/仓管实际任职与预算未知|复用 #528 身份/任用预算，按岗位类型接实际服务；不得用 bus-run 顶替快递签收证明|
|9 建筑地产|[#521](https://github.com/gulingfeng365/xile-shop/pull/521) 独立维修训练岗位、14成本；[#476](https://github.com/gulingfeng365/xile-shop/pull/476) 保洁员只提议角色，非正式职业|正式施工合同/任用/工资预算，保洁岗位的合法正式登记和发工资证据仍不足；训练工时不是工资|#508/#512正式建造已单独验证，切勿改其账本做工资；先用真实单位读出和批准合成预算跑连续工时，保洁按 proposed 限制|
|11 传媒文旅|[#518](https://github.com/gulingfeng365/xile-shop/pull/518) 模拟采访编辑、要求既有 owner；未发工资或形成正式新闻，后续步行修复不代表任用|确认媒体单位/授权真实合成 assignment、预算和整班工资收据|使用 #518 共享 D1 读取及 #534 多工位 scene，补原 owner 工时与薪资结算，不创造正式新闻/权利|

**结论**：11行业有地图/职业目录和候选的服务依据，但本次不能确认任何新正式人口的工资发放或正式新增任用；医疗、教育有隔离薪资的实际证据，另9项应优先补任用与工资闭环，不把已有服务回执误作工资。农场另组已经实测游戏交易，不能由此推定所有农业工人已受雇领薪。公共照明#558、社保#564是额外合成培训/服务窗口，未新建正式岗位，也不能算新增行业正式覆盖。

## 可执行交付门槛
1. 先读取现有官方单位 shadow：版本、实际单位/注册市区、岗位占用是否一致、招聘空额、已记录账项；若真实辖区、单位批准工资拨款或 formal roster 不明，输出 null / pending，不新增岗位。
2. 把前述每个候选以不碰现有正式数据的专用物理 D1、三角色最小权限身份接入真实 `#526` 同一路由门禁；已获有效浏览器证据只复测接口/版本改动。只保存当前 0 case / 0 attendance / 0 wages 初始种子。
3. 实际岗位需要同一合成 identity proof + employer approval + role contract/authenticated offer + atomic hire receipt。使用 #528/#441，不重复建设另一套真实 payroll；服务 owner 与工资 owner 需同一 assignment / generation / shift 明确关联。
4. 仅有合成工作任务时记录成本/收益/实际工时并保留，服务证据不能满足工资证据时拒绝发工资。补连续 4h 工时 sealed intervals、预算 reservation、一次结算/payroll receipt；现有角色任用解除、休假、重复或跨班拒绝，并测数据库重启和并发，所有正式资产保持不变。
5. 只有通过专用普通测试账号官网验收后才统计已发布；扩大正式岗位、资格/工资或真实玩家数据前另行核实授权。当前所有上述新增数据均不写生产。

## 试点 seed 接线
#564 `6bea2983` /social-insurance 及 #558 `46cabde9` /utility 的 `tools/world63-pop-*-seed.json` 各是4条prepared SQL、经过实际双SQLite重演、无预种业务/签到，包含具体候选 route+UI、三个专用普通角色 UID gate、物理库隔离要求。环境恢复后两份 seed test 均1/1。后续仅由统一集成人核对现有物理库 UUID 及当前基线地图重新生成同样 SHA，确认账号和最小门禁；本文件不授权部署。