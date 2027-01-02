# 原签图全国住宅路侧停车位：可达性与车型几何复核（只读）

## Scope and evidence

- 原签图 `xl-map-02-05f56dbbb7a3b6f9ac5af2f9`, manifest `306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27`; frame XL-KM-SE-1, 24u/m.
- 原 #2450 原物理位登记、#2506 实际296区12州分片（exact Git 6db030157bb93a1c18b0847a148b08bfc82eeef1）不变。现役 R1260 实际既有 native 24资产原 SHA 及正式原车型分类、实际车体数学源独立锁定于代码和证据 manifest。只进行原静态 geometry 检查，不启动另一个游戏，不操作账号、不回放玩法、不申请产权。
- 旧静态统计首87区实际完整扫描。相关原代码整文件/确切语义区块与R1260逐字（除cache query、无关walk search及schema新增validator）一致；R1260原source再取首、中、末3区完整row与digest逐字相同。其余209区全部直接以R1260原native geometry source扫描。不是用老图替代当前。
- 逐原bay矩形核 132×60u、与同侧原车道邻接、与原行道/斑马线/站场不冲突；逐块原真实跨边路段与原lane方向规则核；车道中心⇄停车位中心和原门同侧人行道⇄bay旁人行道实际调用原 `streetGround.clear` 双向8u，并且完整余量位于同一个已知原signed block。跨原道路边界检查覆盖两边原segments。逐bay来源身份/几何和结果sha累加入每原区 `contactDigest`。公开资料中的原停车bay与住宅几何不是私有玩家档。
- 每区每存在住宅type选一原真实bay，用49种能放原bay之最大119×40u体包络作3个连续20u半宽方形的原静态横移扫掠；只是该局部横向几何，不是转向、接入全路、车牌许可、驾驶完成或真实空位。

## Results

全国 **296/296区**，10,011,446原住宅bay，10,011,446原同侧开放道路几何邻接；10,011,446原双向8u车道中心短接；10,011,446原双向8u人行道短接。四类失败全部0。519,581个bay横跨原道路segment网格边界，核完整跨边范围。1,173个原区×住宅type的最大兼容车体119×40u代表横移原静态全通过；该量为代表样本，不推全量车身动态空间。12州结果及校验摘要在 `evidence/residential-curb-native-contact-v1/manifest.json`。

原 #2450 全国住宅4,811,184幢、14,287,935住宅位，10,011,446个原住宅路侧标准物理位（另570,216非住宅bay不纳入住户）：

| 原建类 | 设计住宅位 | 原bay | 原bay/住宅位 |
|---|---:|---:|---:|
| 独立住宅 | 4,434,981 | 8,939,798 | 2.016 |
| 低层 | 453,714 | 196,244 | 0.432 |
| 中层 | 5,490,440 | 676,484 | 0.123 |
| 高层 | 3,908,800 | 198,920 | 0.051 |

全国简单物理比率70.07%；若要求每原住宅所在建筑各有一bay，原分布不足8,781,592，既有独立住宅多余bay不能默当高层专用。此为几何设计情景，并非现有真实家庭购车缺口。此前 #2506 的5.015m原模型正差以历史家庭模型为条件，不是现役实际需求。#2512/#2517、#2526、#2534、#2522 已有未签规划（地面、共享后院、共享双层、地下各自独立），不重复选址、不合计重叠替代、更不计入原签物理位。

R1260 正式家庭经济 owner 原50个 private class 型号（不意味着全部家庭有购买权）中，49个车体包络长宽可放标准5.5m×2.5m；48个在两维保留左右各8u（仅附加保守余量，不是另设资格）。**月台旅居车** 型号53，226.7×60u，即9.445833×2.5m，不能放5.5m原bay，不能通过改标签将其当可用位。另型号20车体119×39u普通放置几何可通过但不满足此额外双侧余量。若未来专门规划旅居车停靠，最小裸包络仅为9.4458×2.5m，保守8u余量包络约10.1125×3.1667m，而真实设计仍须原合法地权、出入口、坡度与原车身转向轨迹、实际动态路况核验。本任务没有选择新地、调整原有车位或改变购买资格。

## Not established

原地面局部几何接触 ≠ 实际驾车路径、回转空间、产权/停车租约、注册私家车、动态空位、停车实测、正式运营、消防/结构或正式停车数据。没有新增车位、修改原地块/原门/原道路/账号资产、正式写入或签发地图。所有正式/官网验收仍独立，当前仅源证据。

## Reproduce

`residential-curb-native-contact-evidence.test.mjs` verifies the 12 compressed exact original source result packets, checksums, counts, per-row accounting, permission-null/zero fields and rejects changed input. For full raw geometry repeat use original Git source checkout recorded in manifest, exact signed map artifact and #2506 input packets, and actual R1260 official static source capture whose 24 asset SHA pins appear in source. Invoke asynchronous `createResidentialCurbContactAudit(mapRoot,manifestRaw,parts,nativeDir)`; its `inspect(district)` repeats original static lane/foot geometry. `readPrivateVehicleGeometry` only parses two exact-pinned static catalogue declarations in the actual runtime bytes; does not load or run vehicle game/session or wallet handlers. `verifyOldRelevantStaticEquivalence` verifies precisely the code portions used by the first87, and three repeated raw result digests independently confirm same output.
