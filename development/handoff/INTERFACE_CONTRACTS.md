# v1 候选适配契约

下表是拟对齐的传输字段，不能假定同名线上 API 已存在。每条携带 version、sourceRevision、eventId、worldMs。str 为非空文本，int 为安全整数，int64 超出安全范围用十进制字符串，? 可缺省。每次加载验证版本、辖区、单位、权限及外键。静态数据按版本整批只读替换，动态数据按主体和事件号幂等、原子写入状态与回执。旧序号拒绝覆盖，重复返回原回执，冲突重读，依赖缺失暂停写入并报告。新字段可选，主版升级须双读测试与可逆映射，历史不可重算。各行在对应模块读取或处理事件时调用，供方提交正常、重复、非法、旧版样本，消费方做契约回归。

## Space · GEO → CITY MACRO LIFE VISUAL

来源与单位为 design/world、XL-KM-SE-1 西北原点东南正向，地图单位=km×24000。

`districtId:str, settlementId:str, eastKm:f64, southKm:f64, polygon:float[][], areaKm2:f64`

验收覆盖区界包含、闭环、往返与里程。

## Demand · MACRO → CITY LIFE SHARK

来源与单位为 population.json 初值及分期队列，人、岗、套。

`districtId:str, period:str, residents:int, urban:int, rural:int, core:int, jobs:int, units:int`

验收覆盖逐级守恒，迁移成对，不改选民。

## Place · CITY → LIFE VISUAL MACRO

来源与单位为 建筑与工程记录，地图单位、人，版本递增。

`buildingId:str, settlementId:str, floors:int, capacity:int, doorXY:int[2], state:str`

验收覆盖拆建碰撞、撤销及门牌迁移。

## Clock · SHARK → GEO CITY MACRO LIFE VISUAL

来源与单位为 WORLD_CLOCK，毫秒，运行50倍，暂停可为0。

`worldMs:int64, paused:bool, rate:number, revision:int`

验收覆盖暂停禁推进，回退拒写，缺失不取本地时间。

## Actor · SHARK → LIFE MACRO CITY VISUAL

来源与单位为 正式身份与控制关系，非登录凭据。

`personId:str, actorId:str, controller:human|npc, pending:bool`

验收覆盖离线重大决定等待，换控制者不改历史。

## Mind · SHARK → LIFE

来源与单位为 人物关系与授权记忆，事件时间顺序。

`personId:str, eventId:str, relation:int, intent:str, visibility:str`

验收覆盖同事件只记一次、权限隔离。

## Law · SHARK → LIFE MACRO

来源与单位为 法典与生效凭证，按事发地时取版。

`jurisdiction:str, ruleId:str, effectiveMs:int64, active:bool, decisionId:str`

验收覆盖废止不受理，真人NPC一致，保留历史裁决。

## Receipt · SHARK → MACRO LIFE CITY

来源与单位为 正式银行最小记账单位，币种和换算未核实前拒绝写入。

`requestId:str, payer:str, payee:str, amountMinor:int64, currency:str, status:str`

验收覆盖幂等、冻结、回滚、借贷相等，统计仅读成功回执。

## Journey · LIFE → SHARK VISUAL MACRO CITY

来源与单位为 运行轨迹与固定路口事件，地图单位。

`tripId:str, actorId:str, routeId:str, worldMs:int64, x:int, y:int, cameraId:str?, eventId:str`

验收覆盖跨灯色、样本断裂不误罚，两端同图。

## View · VISUAL → LIFE CITY SHARK

来源与单位为 绘制快照，0至15档，像素锚点，只读。

`assetId:str, frame:int, bearing:int, scale:number, anchorXY:number[2]`

验收覆盖旋转不改坐标和判罚，触屏可达。

---
v1.0 · 2026-12-16T17:08:49+00:00 · 游戏基准 29443bf41dfeb875bdc73ddce055bd716cdcbde9 · 接管有效，未授权发布

## Blueprint · BUILD → CITY VISUAL SHARK（远期 LIFE MACRO）

v1.1 候选交换约定，仅通过中心协调，尚待消费方确认。下列为逻辑字段，隔离预览与正式传输的字段映射须另验。

- CITY 提供 Place 版本、稳定建筑与楼层房间键，以及空地边界、容量、工程阶段。未绑定时仅用隔离样本，设计稿不能生成正式地址或增加容量。
- BUILD 提供单栋外观和独立室内图纸。按 buildingId、房间键与 revision 定位，模板标识、生成版本、种子和用户增量足以还原的部分无需另存全量。家具引用目录标识、局部位置和朝向。室外只取外观摘要，进入后才按权限读取室内。VISUAL 消费只读投影，负责渲染。
- 写请求须校验来源版本、基础修订号和事件号。SHARK 判定 Actor、Clock、Law 和 Receipt。缺授权拒写，重复事件不重复扣款，过期编辑重读，未知模板保留原档并禁止覆盖。远期 LIFE、MACRO 只消费获准的业务事件与成功回执。
- 验收覆盖跨房间隔离、旧版只读、增量重放、室外无室内请求、撤销回滚和存储字节对比。隔离预览 /api/world/build 不代表正式接口可用。
