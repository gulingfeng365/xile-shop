# 两处原远郊机场替代候机厅（仅源码，不可激活）
以真实现行签图 xl-map-02-05f56dbbb7a3b6f9ac5af2f9 / 306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27 及 #2444 原候机厅源码 b66f42b4f47d705c163c427d8f5d601b4b5c6cdd 为基线。独立实际静态重跑原两个冲突地点；原 #2444 native 20机场几何测试 2/2 通过，旧 gate/route identity不改。当前新候选复用原 120×52m 双层室内（单服务32个设计等候座），不重写原永久机场、机坪、跑道、原 field shaft、既有线路、门票及授权逻辑。原面积是候机厅规划几何，不是整机场实际土地/实际运力。

## 实际原址和全部固定候选
用原现役 signed district SHA/adminDigest、原 hydrology/transport bytes、原 native ground/protectedLand/underground/deckLand/supportPlan、签图地面线路(含 secondary exits)及全域固定2434处(464医院商场+1822学校+148追加机构)验证；真实V4 school/joint raw SHA分别46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df、f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4；追加源 ee582a6763bcdad9bbae2f17d9ba3b749632fced blob9a3557c115c774de323a1dcbeab7b34273bb364f。实际全固定候选均无重叠，全部保留。原址现役实际 block envelope 干涉：青岚候机厅/广场/街道3/1/2（旧窄口正撞数2/1/2），霁川3/2/3，原两 terminal deckLand均不通过。原shaft原有限体量的地下/步道筛通过不证明新72u shaft清空。

| 机场原ID / 区 | 原 gate/service | 实际候机厅地理平移 | 新候机厅 world footprint (24u/m) | 新72u shaft几何备选 |
|---|---|---|---|---|
| metro-161210542 / YD-QL-01-D06 青岚 | 01 / XL0276 | 后缘沿原frame -110m，原deck不动 | [3880500,5388681.600000001,2880,1248] | [3883408,5389240,72,72] |
| metro-355390876 / YD-JC-01-D06 霁川 | 01 / XL0279 | 后缘沿原frame +120m，原deck不动 | [14349681.6,12044145.6,2880,1248] | [14352848,12044736,72,72] |

实际每处987候选（沿原deck后缘及有限后向5m空间筛），青岚357过terminal旧block/保护/固定地块筛、329过真实native support筛、309整组几何筛；霁川469/420/374。选中terminal native原supportPlan结果36候选支点/radius18m，30/radius17m（原deck survey保护门槛≤48m，仍不等于结构批准）。原固定中心shaft位置全部不通过；在实际原侧区 native tile角落另选，青岚9个候选点中保留3，霁川3/3；两个选中72u shaft以原真实58u地下/步道owner四角覆盖并各7921地面网格正冲突探测通过，实际新shaft结构、施工、access权仍null。原floor frame (sign -1, side +1)、新world origin和原120×52 native局部房间/门/轴实际精确转换断言通过。

两处完整原候选几何可放置在无原block/固定土地/签图surface/原机场footprint冲突位置，但广场、拟新street、侧停车与物流区域有真实native road/pedestrian正样本及部分未知tile。因此选定类型仅 elevated single-service hall + 可审shaft几何；**现有地面道路完整保留**，不安装任何新地面street/plaza/停车/物流，不建新公共入口，不假称已接通；所有新地区的正式原车站/道路、地下连接、真实土地产权、结构、控制门和门票准入必须由原owner逐项核实。新旧gate correspondence仅坐标，actualPath:null。已有机场原field shaft、旧机坪/跑道、旧gate/线路及合法历史权利均保持；实际新shaft和gate link无授权，当前未操作任何账号或票据。

候选可作为后续全国联合空间冲突审查的额外两组保守world reservation，仅terminal+shaft四个矩形。原规划中的范围更大的未分配地面区不取得土地权利；未来需要时重新联合审查。22个带站机构尚在独立审查，本次保守reserve应纳入该后续筛；不擅改站/道路/单位权益。

## 实际证据
源码 exact2509cb95626255a9f122dee74c0de4cfe1b632a6，Node syntax0、实际两机场完整静态预检exit0。完整原始JSON proof `air-campus-rear-site-alternatives-proof.json` 33039 bytes SHA256 3cce75f0b04cba988a6b8def014ba735dca4c64ce47998bb030ea68dd05f3f8d（无尾换行原bytes），包含原 sourceUID/实际签district digest、原实测block/门、全部选址/支持/shaft/候选floor metrics、新实际frame以及未满足原owner。无签图、上线、正式地图/时钟/财务/数据/账号/权利/票据变化，未运行替代游戏。
