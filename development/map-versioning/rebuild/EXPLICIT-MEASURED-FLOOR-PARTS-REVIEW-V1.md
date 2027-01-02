# 未来统一原地图publisher：explicit measured floor parts 校验前置（只源，#29）
**目前不是v2正式地图格式/路由/签图权限，不挂载、不改变现役v1。** 真实原R1260 official packed entry50367d89…、10原floor/physics/24原native逐SHA，原签图xl-map-02-05f56dbbb7a3b6f9ac5af2f9 / manifest306a19c7… / 24u/m。R1262实际原签图不变，仍以原native准确几何来源作本候选门禁。

## 实际缺口
原official `city2d-map-contract.js verifySpec` 明文v1是矩形全深，每层gross=frontage×depth，原 `verifyLot` 门在朝向frontage正中，原 `serviceFloor` 仍由固定profile生成。对于#2729旧旅宿两层后扩、原第三层不扩，和#2738原通信站L形9㎡侧附卫生房，不能把最大包围矩形或各层统一乘法当真实面积；也不能为使原verifyLot过关而移动原角色/房屋/门槛/道路/停车点。此模块独立静态authoring/review前置，不触及v1模块、不将草稿签发为正式地图。

## 明确校验合同
1. 原签原楼ID、原settlement/raw block、原parcel、原世界door/threshold/approach/bays、原specDigest和准确当前sourcePin，从真实原签目录+native readBlock读取，非推算身份。候选源必须精确原#2729、#2738 raw，非任意外来geometry。新按原世界frozen affine，逐个旧角/房门/房点/旧物件点核实一致，原门不自动居中，原坐标不迁移。
2. `validateExplicitMeasuredPartsShape` 只接受有限正整单位互不重叠矩形组成原每层物理footprint parts；原矩形每层始终保留，原楼层数不增，额外片须有真实相邻边；上层物理片须由前一层物理并集覆盖，防无证悬挑/断开的地块。候选实际占地与楼层gross按精确非重叠parts面积加总，面积安全整数。外包矩形只是native collision代理，outside masks必须与物理部件完全不交且面积等于精确外部补集。防大包围假面积或用墙掩盖虚构室内部分。
3. 原rooms/fixture原元数据逐字保，仅必要的原冻结坐标系平移；原墙开口只在声明的真原墙内且保留墙片+洞面积无交守恒，不任意拆老墙。外包排除区域必须作为精确碰撞mask；实际墙/房/物件都在真实物理parts。新draft房必须唯一、同一已存在原父房、在实际扩展区域、原门洞唯一对应；新物件仅拟新房内、不重叠，绝不发正式房间ID或权限。原可达房门/房内目标和每个原8u fixture接近点实际复验，候选同父房到附房真实双向路线再核。原gross/usable/actual free+walkable按真实native重新量测；仅扣实际包围之外的mask纠正物理gross，不把原native bounding面积冒成真实建筑面积。
4. 每层额外世界矩形实际在原真实parcel及原#2715强保护的独立已核strip子集中，与原bays/approach不交。原列有界原地籍/道路/轨道证据不等于实际法定产权/建设权、原角色数据迁移或真实结构消防验收。未来真实map owner仍须统一防跨候选重叠，数据权限、签图/CAS、真实分层/多形渲染、碰撞/建筑用途与正式官网验收。此模块不生成签名/patch/正式地图数据。
5. 保守局限：原矩形原存档不删、不迁；本合同只扩展既存原楼，不增加楼层或处理真实拆迁、结构悬挑、未知地权、跨候选重叠、实际门/权限、管线。这些另外的正式authority未就绪即不能用本结果提前启动。

## 真实独立输入和原v1实际拒绝
本次只实际原候选68栋（不是新图正式试点）：#2729真实原48旅宿，2/3层实际，其中24原第三行政层不扩，精确raw91505b1a77688be8360c53dc6cafc581a2695f2bc198f7140267c5bc47533d81；#2738真实原20通信，L形9㎡侧翼，raw3fefdc171e3aaf291abd32a8bb90b5c43c0bf2ff14e5851b10e3454c71533ae7。原3spec、140实际层、256不交物理部件、14,824世界旧点逐原ID实际复验；原占地17,607.222㎡→拟20,011.222㎡（+2404），原gross39,847.222→拟44,475.222㎡（+4628），旧面积只计一次。物理部分没有变为真实已建或正式面积。现役原v1 verifySpec真实拒44原候选（不含24原两层矩形）；68候选原native serviceFloor全部真实拒。20个通信候选即伪造bounding gross给v1，真正verifyLot仍拒 `door off frontage`。原门不能被挪动来解除不兼容。

19实际原几何 mutation 拒：重叠部件/增加楼层、错误原冻结坐标、原房变更、原墙开口不守恒、新件归错原房、重复房ID、无本层支持的上层扩展、bounding gross冒实际、缺mask或mask侵入真实物理、原v1门重新居中。所有invalid输入均不是正式操作。另2/2独立静态测试（包括真正调用pure shape validator和真实候选的反例）。
证据 `evidence/explicit-measured-floor-parts-review-v1.json` gzip→RAW 94357B SHA256 923115742e7bd14e29c6b9fec77051e75f40b00c4353acd76661c5afee8416b6；实际源调用 auditOriginalExplicitMeasuredPartsPublisher({mapRoot,entry,nativeDir,lodgingBytes,telecomBytes})，两已核原候选RAW原bytes；原native静态路径/碰撞/area不创建visit/actor/游戏，不使用替代游戏，不正式写、不签图、不部署。actualTypedPublisherCAS / actualGeometrySigning / actualNewRoomRights=null，formalWriteAuthorized=false/mayActivate=false。