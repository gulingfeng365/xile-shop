# QL 原院 c5 与两原住宅地铁接驳恢复（未签图）

本项只处理 `YD-QL-01/main/0001:437:4926,7689`（原 index 127，原8 lot IDs）。以 #2520 exact 962f879f84ca82204b85843af69c697f1cdc451d 的实际296区 inventory SHA `07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac` 为父，其他295候选与原113道路恢复完全未变。

## 真实新增故障而非抽象推算

历史 V3 90 购物门失败 + 27补批305 不是相加；按27区替换的有效原失败317项，早先 FY/HT 73、XLC 201 已另审。本次剩43实际原 retained native compiler 检查：40成功、2新增失败、1原先相同超限。原 c8/c9 正式原 route slot0 的 9c-from 接驳分别原183.4375m/204.3333m（双向含原地下门24.25m），扩建整体搬迁后原home门相距约2.4km，双向均无路；同原购物地仍有效。另 `xlb-yd-ql-01-main-0001-v9` 原L4旧已超800m（812.8821109200163m），原/候等同，仍保留原source限制。本42成功/1旧限制并不等于实际乘行。

## 候选修复

原医院 c5 在原3×2 compact block中，原8层、216床/37岗位、原北门及原8车位；扩建目标同8层，所需足迹 2932.3611111111113m²，原整parcel 1311.9166666666667m²，明显不能在原完整parcel内实现，更不可能在保持原七住宅、门、路、停车的情况下实现。仅撤消该一处院体扩建，恢复原8lot、原医院north gate、原所有住宅门、原parcel和停车精确值，扩建需求14547.111111111111m² gross、12986.666666666668m² usable独立留下，未分配新址/权利。原医院并非被删除，原医疗programme仍保留。

实际原native `reviewExistingAllocationSplitDistrict` 原review先重演深相等，然后仅用原compact raw替换 index127 对应的实际当前part（按原plans累计 split offset），原其它15 plans完全相同；再按原owner重算候选 review，逐lot compare原rect/door/threshold/parcel/facing/approach/sidewalk及所有parking bay ID/rect。原9c双向家门、原购物门及原时刻表均完全恢复，原和候选native完整回执深相等。局部影响范围原/扩大块 extents 并集44原相关购物关联，直接窄规则5→3未证、零新增；这3项并非新失败。12原场站几何/门净空，1原轨线深度净空；原block实际原环街原车道/sidewalk/crossing/turn/restriction 双向保留，不重复计入先前113道路。所有 `metro/footways/shopping/passages` 原source未改。

原候选/现候选均 539,779B，最终全国原90,074,354B、父90,233,382B/本轮仍90,233,382B，累计35 overlay、261未变历史区，36原院，113原道路、564尚保扩建引用。实际 `package-manifest.json` 精确绑定 raw/gzip/native review/inventory/proof，Git读取原四文件逐字对上；原source及实际native几何静态执行（不运行任何游戏）。实际候选 raw SHA `09c351fc3809b6f5d8fbc2b3cfb23e31344675df331ee807f141259b27ccd25a`，review raw SHA `f8323fc20845b722c31e53457586f6bff28f663cdaf9f0f0b0f2fc12f572bed5`、proof `d6434eaaf1e2b13888e6289812abb7ff8f0929750a25e641cc3f80b5d263a350`、inventory `1a7ec1562be6d7b275ecb7215ec27e4d95a5d401f656593ea65777c373a827d6`。

本项不签图、不部署、不修改任何正式存档、权属、岗位、资金、交通运营或正式数据。实际官网验收另行。
