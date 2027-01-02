# 消防原地车库缺口后的真实同聚居地附楼候选（source only）
#2502 原63消防站6×garage车位无直通原外门，#2509 原有378个停车标记太小但保持旧房/门的车型refit已证明378原室内静态body-fit；所有378室外直线仍被原正式编号停车保护。本文只做与原站同聚居地的独立**未签候选**，不迁原站、不移动车位、道路、住宿或角色、不新增任何正式ID、资产或职能。实际游戏车v-fire 168.9×58u，v-ladder177.3×58u；按#2509原72×192候选标记，6个独立纵贯车道的几何小附楼，约19.333×8.5m占地，内部两车型矩形直线屏幕无硬物。无真实车速、转向、升降、结构或消防认证。
采用现役原signed pin306a19…，复用真实 `landIndex`、地籍/区界SHA、原hydro/transport、#2463原全域barrierIndex（5500线/5492 yard/779次出口/20机场，4819相关保护图形），全部旧block与现有其他owner候选保守锁：464机构+148其他机构+178 split组件、原1822整校、111联合、612校+80 JC+764早锁+960最新学校1403锁；工厂7339、货站70、共享1557及3工业新增；21带站、5站11附楼、后6+1+1、原两个机场新hall/shaft与#2500恢复7处。保护全旧候选并非赋权。旧62 provisional lock完全保留，新增后去重118个保护候选，不覆盖他方计划。
每站只查同真实原settlement 12格范围、1×1及沿车辆通道纵深1×2/3/4或2/4×1真实土地；不跨占任何既有block。不推断空外观/未登记为空地。要求原邻块真实road rect覆盖正对宽度且不碰原行人斑马、原apron、原过道、原停车、原车站；原native segment、规则/转弯/车道digest保留，原实际静态junction→原路段端点双向drive路线；至少一个方向原接触段必须直接单segment实走源路径。44双边候选两个**对向**原接触段还各有原正反单segment路径，未将该证明扩大为新候选侧车路、车身轨迹、实际出车、车位迁移、建筑产权或道路审批。
## 实测
63原站逐一通过原door/footprint/parking与#2509 source digest校验，V1 62个1×1只是原route到原Junction的较弱证据，V3按更严格原接触段/新锁复核后：
- **44个双向对面原道路接触、两个原接触段均双向单段静态路径**；16单边原道路接触（实际倒车/转向/出车未证）；3当前有界条件待解（YD-FY-05-D01、YD-HT-03-D01、YD-XL-05-D01）。
- 当前60个源候选原门直线距离33.247至599.820m（不改原实际道路route规则或运营半径）；候选16个1×1，20个1×2，9个1×3，8个2×1，6个1×4，1个4×1。未搜索到不等全域无地，最多每类16个路径实际核验、有界范围和不足记录在全源。
- 0正式新建筑、0正式出车、0实际土地及道路权。每候选外新建筑/停车/门址需原owner许可、原道路实接入、车辆转向/扫掠、结构/消防及正式权限；原站6设计湾不能被双数。一侧原路只能视为附楼布局候选，不声称贯通。
## 可恢复源证据
`evidence/fire-rescue-annex-site-review-v3.json.gzip.b64` 全raw 362803B SHA8503e225a5ceab5f6dff3150de4b34e8cdead681d94c7144bddb7ce50b8ebe31, gzip 65568B SHAbf9e0a890b4b5406b8a0dbbdba58e44fb4f1590c1e2fd8e097f5f70571a7cf88，逐站原身份/门址/停车/真实道路/路线/可解与不足可逆。summary列21精确input ref/path/raw SHA及118保护并集。原3大报告从指定V3 artifact manifest按chunk SHA顺序gunzip，school和joint仅两根metadata修订（V3→V4所有district rows相同；实际独立重算无LF JSON.stringify得到exact46f5…/f864…）。
原file环境：`CITY_NATIONAL=1 node --input-type=module -e "import {reviewFireAnnexSites} from './development/map-versioning/rebuild/fire-rescue-annex-site-review.mjs';import {readFileSync} from 'node:fs';console.log(JSON.stringify(reviewFireAnnexSites({parentRoot:'/path/to/exact/signed-parent',input:JSON.parse(readFileSync('/path/to/local-input-path-map.json')),maxRouteOptions:16,maxDepth:4})));"` 所有input键对应summary中的原字节文件路径；refit仅base64 gzip。实际Node24.24.0 exit0。只原source静态核验，未启动游戏、未签图、未正式写或发布。
