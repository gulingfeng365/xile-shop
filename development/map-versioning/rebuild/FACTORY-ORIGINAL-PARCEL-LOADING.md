# 原制造厂parcel局部装卸真实几何审计（source only）
#29，继承原 #2450 无完整16×28m装卸转向空间。真实原signed地图296区14,596原制造厂逐一审原parcel, 以0.5m边缘净空，禁止占原厂建筑、原门/阈值/步道、所有co-lot和车位、原road/walk/crossings/aprons。通过原轴对齐矩形真实净空组合，分别3.5×12m、3.5×8m、16×16m，不以空地猜新地权、不增加任何建筑或服务门。
实际 Node24.24.0 全296/14,596 exit0：3.5×12m候选1385、3.5×8m同1385、16×16m **0**。原signed原门/所有停车/工位不变；候选局部pad不代表车辆可达、载重、道口、有效服务门或转向，不能算完整物流闭环。源full无LF SHA 71a2bbf30fcbb3786f6db7c7f19d12e9cfffd04a0586c9d08ba792061d0a06fa；完整296原district raw SHA、1385逐原厂ID真实局部rect保留summary。
历史V1状态交叉（原证据保留，不再作为当前口径）：另实际原V1 full SHA b0c089e27079c103d3dc5d0996ddd0932f285a2e226ac8f7afcef1d316d6f396、#2472 shared full SHA 67b8c975eed2318d90ad35954fb7ca606348d49493e9c563d2e5785f01d343f5、学校优先V2/V3精确修订交叉：1385中1015当时专用、194当时共享、176在4854未解（25区，逐原厂身份），31先期联合/键重复范围无局部pad。因此176可局部改善但仍未获得实际货运闭环；当时余4678无近距规划、且原parcel连3.5×12m clearance pad也没有。不得凭小pad增加产量/权益。完整原ID交叉报告保原当前源SHA，不重建经济、岗位或路网。真实后续需原建筑/工业扩张土地及货运道路owner。
仅静态实际签图和原开发成果，不签图、不正式写/发布、不运行游戏。两份原静态实际输出exit0，源工具full/intersect只读取精确原文件。

## V2 精确候选状态快照（源修订，不重做原parcel）
原1385局部净面几何、全14596源证明及原始V1交叉报告逐字保留。V2以 #2478 原身份索引 exact 3142d0f74ff6dd1139b9672da2de98fd27a463ea（manifest SHA af560ca8…）读取12州gzip，核对全部raw/decoded SHA、296原district digest/row SHA、原真settlement/serial/door。全国14596原厂ID全唯一，旧7119专用与1537共享组2592成员不重计。

固定此时可复核的候选链（不是正式地图，不保证后续新PR自动纳入）：#2481 exact655c509d72ba981c9e5e22947d77231c6a1fdd85 school304 修订2厂原候选移动、1厂 district-49-7 撤回；#2484 exacta290615dd31131e6b8ec9d1ce0d867326671987c V5 31旧同serial误判纠正，故7149专用；该V5候选在此快照不是已正式上线或保证已获独审合并。#2472 V2 exact83732d22e79d1e58468ac5016ad479ce39f3a28c：1480当前平面筛查共享组/2467原厂，57组/125厂待轨owner；旧77组成员按原身份全保全，仅20替代组更换规划几何。全域dedicated/shared/pending/no candidate 互斥，不从编号猜身份，也不把旧77软保留当已通过。

| 稳定状态（指定源候选链） | 全国原厂 | 原1385局部pad内 |
|--|--:|--:|
| 独立规划几何 | 7149 | 1015 |
| 当前共享平面筛过候选 | 2467 | 186 |
| 共享待铁路owner复核 | 125 | 8 |
| 尚无上述候选 | 4855 | 176 |

原31 legacy纠正、school304中3厂全部不在1385局部pad内；旧194共享中真实8厂现归铁路owner pending。4855尚无候选中4679连原局部pad也未发现。另125厂pending不混入4855。以上全部为原几何规划状态，不等于实际接入/运营、真实专用/共享权益、服务门、车辆行程或完整转向，1385原局部净面不增加工位/产量，不取代原工业方案。

复算 `factory-parcel-loading-pinned-snapshot.mjs`：`reviewPartialLoadingPinnedSnapshot({parentRoot,manifestBytes,partitionBytes,reports})`，(parentRoot) 为原签图rail-map路径。manifest/12州raw来自#2478，reports raw key/path以下；所有输入严格SHA256，原identity projection由原签图实测生成。先验全原厂的296区来源、原逐厂门/serial/settlement，31实际旧block/容量/停车重新核对，然后更新状态和实际V4/V5/sharedV2 q集合；未知/缺失/重复/错owner/错SHA拒绝，输出不写正式数据。原快照不使用当前站长资产或权限.

- summary / historicalIntersection: #2474 exact99ef89876dbe81bec6e9f3ce0b8d63e2803c95ec, `evidence/factory-original-parcel-loading-summary-v1.json` / `evidence/factory-original-parcel-current-intersection-v1.json`。
- school304 / factoryV4: #2481 exact655c509d72ba981c9e5e22947d77231c6a1fdd85, `evidence/industrial-annex-school304-reconcile-v1.json` / `evidence/factory-annex-current-reservations-v4.json`。
- factoryV5 / legacyAudit / legacyContinuation: #2484 exacta290615dd31131e6b8ec9d1ce0d867326671987c, `evidence/factory-annex-current-reservations-v5.json` / `evidence/legacy-factory-serial-audit-v1.json` / `evidence/legacy-factory-serial-continuation-v1.json`。
- sharedOwners / sharedRepair / sharedCurrent: #2472 exact83732d22e79d1e58468ac5016ad479ce39f3a28c, `evidence/shared-industry-rail-contact-owners-v1.json` / `evidence/shared-industry-rail-inner-repair-v1.json` / `evidence/shared-industry-current-reservations-v2.json`。

新逐1385原ID状态证明： `evidence/factory-original-parcel-pinned-intersection-v2.json`。此源模块无任何写入、签图、部署、模拟游戏或权限调用；后续更新需绑定新的精确源证据，不能把此固定快照标为永久实时状态。

**实际静态复算**：Node24.24.0 源语法通过；12州真实Git raw独立按SHA读取，原全量身份投影 SHA `99a48d99ddeb166476d11d5e80b6cb54d0d356de1e01bb04e337ec7608cec941` 1,032,226B；全部真实原raw报告与签图完整运行 exit0，最终状态证明 raw SHA `1988c286e2aeef392c5317a7598a6ad6f3e2b0b8c8c54fbb776026e48312a5c5` 91,729B。四项负测（变更原州raw、以旧V4冒充V5、篡改共享pending proof、原identity重复）全部实际拒绝。非官网功能验收。
