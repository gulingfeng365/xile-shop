# 全国63原货运站原址保留与装卸转向预留（source only）
依据 #29/#32，继承 #2450 的真实原产业/货站面积审计。不改原签图、产权、车辆、营业容量、原门、原街路或原站，不签图、正式写、发布或运行游戏。原货站63个、原分拣工位1512、原停车位378、原门/原parcel和完整原block记录全部保持，3个与已有站点保护附件共享原块也未移动。

以原签图296 shard、24u/m、manifest306a19c7…与原 #2461补充inventory834864cc…（293个真实 unsigned child逐个原raw SHA、296/296原父审核）作为预留输入。保护全部原block及613已选院商候选、1822学校（V4 school46f5b4c5…及joint f864636a…）、20原机场（#2444源SHAba6161c5…真实owner计算）、全国779次次口真实rect+point+shaft+approach、#2463原报告SHA187ec26b…投影21现选q，最后1站点原block仍保留，其未来未定候选需复核；不把任何预留当合法地权。

静态Node24.24.0全63实际读取并枚举同原settlement未占整块（不消耗扩张预算）候选；实际7,281,954 shape/site项含重复，63/63选到各自原街沿有原签block边界的几何邻近预留。每个独立16×28m净面含16×16m转向预留及3.5×12m装卸位，保持原路/人行道verge；35个1×2原格、28个2×2原格，原门到候选格中心25.50–171.76m，均73.39m。以上只是空间矩形与真实原street边界定位，不代表真正扫掠半径、货车通行、场址相连、货物配送、装卸权或新增正式实体/容量。原footway/metro本地signed barrier不进入保守内区、全候选外边界避开机场和全国次出口；道路边界包含原半路幅，未改原道路，并非已获道口权限。须真实交通/地权owner审查、原场址跨地界公共权利、驾驶实际行程、合法通行与原屋存档保全。

另外独立实际扫描296原signed shard的metro/footways/passages全部原货站ID：仅YD-HT-04-D01 metro/lines/9/stations/1/plotId→district-9-8本身份定位，绝不把该站身份引用当作货运连接。原签transport-network明确29条货运铁路、632全部路线，逐一计算63原货站距真实原货运铁路路径段最短直线162.22–63,911.42m，并保存原路线ID、端点、真实段坐标、最近点；不是已建专用货运线、已到场或连接可用。无原货运进场/配载/站台权威证据，actualFreightRailAccess/actualRoadAccess/actualVehiclePath等保持null。

源 helpers复用原 landIndex/siteConstraints/readArtifact、原 #2460 同一保护逻辑，原模型资料不变。工具只读取现役签图及原静态开发报告，stdout输出；两份原完整报告均实际静态执行exit0，原JSON含单LF实际SHA分别 5c898b49cd528c16bd7ddb966e566cce28fbbadd034cbe658bb9a2e9e7422749、42e3900e1a950339a4078378dd250e3b23602f87728dd5f4e78d19e408ff4ed1；非官网验收，未执行任何迁移。候选受不同版本的新预留/地图修订/正式道路交通审核前置约束。正式实现须由原地权、工业货运、交通、地图共同owner授权与签章，实际官网验收。

## V2 学校优先真正现选替代（历史V1不再用作现选）
已固定新增200学校q（学校#2458 V5 136+后续64原报告三SHA如校修复源）和11五站附楼、两机场新厅/shaft 4 rect。原63货站全部交叉实际仅1冲突：YD-YJ-05-D01 district-51-8原q[4163,2525,1,2]，保全其他62与未冲突工业q，实际重新检查5项后同settlement找到[4163,2521,1,2]，原24工位、6bay、门及block不动。**当前完整现选** `evidence/freight-terminal-annex-plan-v2.json`，原V1仅历史。原候选全部63有替代，实际原铁路/通行/权属仍不证。共同静态修复14区：26受影响工厂22换新、4明确未解；其余不挪。共同修复完整证据 `evidence/industrial-annex-school-reconcile-v1.json` raw SHA c6157f889b216eda4e9a133d1330075ff0ef76d007934b77e2868d35337c2c1d；V2货站完整现选 raw SHA 6ee5b9b699d609195929e065039747733549d061a3a79ae7bb340354ff4d23ad。全63货站+7119独立厂+200校+11站的grid互斥及4机场rect实际复核0冲突；均非正式地权/已建服务。工具 `audit-industrial-school-reconcile.mjs` 只读原真实签图与原V1 factory/source pins，精确重跑14区原私有候选证明和当前共同修复。旧报告不得直接当现选。
