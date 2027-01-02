# 原签图住宅、商铺的户门、楼梯/电梯与实际静态室内几何

本次不是改造原图、放开任何户门、验收玩家实际进楼或实际电梯。原签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`、manifest `306a19c7…`，单位24u/m。现役 R1260 原压缩 entry SHA `50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724`，实际原 `floor, housing, interior, services, area, grid, block, physics, map-contract, nation-data` 十个静态模块逐SHA核实。仅从原floor源码截取原布局、授权可见范围的几何遮挡、碰撞网格与 `planRoute`，没有调用 `createFloorVisit`、游戏、账号或输入循环；外部使用实际原R1260 native ground/streets（24原资产逐SHA）。原签行政与district原摘要绑定；原readBlock与实际native源码去cache query后逐字相同。

## 真实原地址几何审查

296/296区，4,840,817栋（4,811,184住宅、27,106普通商铺、2,371超市、156多租户商城）。
- 每原lot实际原door/threshold在四种朝向 `fromFloor` 与 `toFloor` 坐标一致，4,840,817/4,840,817。
- 每原lot原门外点至南向室内真实entry，实际原门墙、家具与原8u方形角色净空检查通过4,840,817/4,840,817。不是将室内碰撞函数放宽到户外，而是在现有局部开口上用实际原连续碰撞 `clip` 逐物件检查。
- 每原lot原sidewalk⇄原门前点，实际原 `streetGround.clear` 双向8u，余量全部位于已知原签block，4,840,817/4,840,817。
- 外部门三个失败指标均0。前200区3,235,761栋与剩96区1,605,056栋独立可恢复完成；共享云第一次扫描中止后，不重头跑已完整通过的200区。每district原lot身份、原facing、三点和结果连续哈希，12州压缩记录可核实。最终源码重取首、中、末三个已测区整行及原digest逐字相同。

## 原楼层真实几何和权限遮挡

全部466原真实设计规格，按原signed实际lot重复数加权8,966,704设计楼层、14,287,935原住宅设计位，不是已入住或实际新房。
- 每规格各原楼层：共有走廊（所有私人空间原遮挡）到各原门前、楼梯、电梯、出口；单一原地址可见范围内到各自入户点、原卧室/浴室/厨房/客厅目标；商铺/超市/商城每个原几何房门目标（不视为营业许可或公共授权）均用实际原连续碰撞及 `planRoute` 双向检查。全部0失败。实际独立静态形状缓存2,768条，按全国原重复规格加权123,049,739目标连通判定，并非实际运行123m条玩家路径。
- 原每相邻楼层楼梯和电梯键双向相配，按原楼栋重复加权27,697,626层间键匹配，0缺失；已配键的落点仍为各原楼层实际可步目标。该证据不是电梯真实运行、载重、消防或正式乘梯回执。
- 多户住宅的全隐藏范围：14,974原规格楼层实际单元几何全部锁闭、其entry全部碰撞阻止；单个原地址范围：14,974对应单元可见且保其他隐藏单元，44,654其他户entry验证不可走入。加权原实际地址几何9,852,954/9,852,954锁闭、9,852,954单户可见、28,871,930非本户entry阻挡；0异常。独立住宅的真实私有授权仍归原服务端，不在此静态证明里推定实际身份或产权。这是匿名原公开设计和合成的单一原地址遮挡参数，不访问任何真实户的私有存档。
- 既有原室内路径从物理设计层看没有发现阻断；此证据不说明实际运行无bug。若玩家进楼、下楼或退出还是回原点，下一优先应核正式实际scene/身份/存档与网络同步，而不是盲改已经吻合的原楼体和门、扩大权限或生成新建筑。

## Boundaries and reproduce

以前已审过的各类面积统计与候选不改。本源没有新增房/门/楼梯/电梯、土地、正式记录、账号、权属，没有签发/发布，不运行另一套游戏。实际进楼、运营电梯、访问真实私有空间、产权和真实玩家身份仍为null、不可从此报告推断。

`original-residential-retail-floor-door-audit.mjs` 通过实际原R1260 entry、native source capture及原签地图 artifact 运行纯静态 `openOriginalFloorDoorAudit`。`inspectDesigns`、`inspectAllProfiles` 与 `inspectExterior(district)` 分离；建议按州或稳定有限区批次，在完成回执后退出进程释放原district view缓存，不重复已证区。原静态地图Git `3f8337f05e92cbd448813c92dc3ef54f8463a970`。实际证据在 `evidence/original-residential-retail-floor-door-v1/manifest.json` 与12州、设计、scope profile分片。静态 `original-residential-retail-floor-door-evidence.test.mjs` 逐原raw bytes/摘要、全国计数、设计/实际地址加权、隐私缺权限防护核，不是官网playtest。