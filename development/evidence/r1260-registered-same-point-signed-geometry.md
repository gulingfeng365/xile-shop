# R1260 登记私家车已确认同点的签图定位回执修复（源码候选）
 
实际 Cloudflare 现役版本 `8403e42f-dbdc-4eb3-81d8-2af93ff4113c`：main `d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b`、vehicle-parking-runtime `651649fe98336be5f6d1fb426c64adb7973b8f9d85644098711dce681a25bc1a`、water-map-shared `34c1f055b2a40fce55c7ef2936a298aa1d7cbc55750574f08d9be5b29cb94fcc`、map296-runtime `bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562`（官方GET模块字节）。原 Fo(K4/j4/z3) 从 Yd() 旧静态地形取车体碰撞；原 water provider F4 从真正当前签图读取有限区窗口并在加载前后核同pin与active release，返回同一 geometry .at API；原 nativePositionGeometry(world) 亦使用 j4/z3，但其 nativeTitle 显式排除正式登记 driving 和已有 mapDeparture，因此不能当登记车权威。官方原 runtime 在相同POST/同XILE_DB安装原 park/water providers，并从真实 activeRelease 对照经授权 owner.parkingCheckpoint。原 checkpoint 排除 occupied/legacy/migrate，原正式签图 mapDeparture 由原登记车辆出发事务写入（不是客户端证据）。

仅当原 Fo 已拒绝这次真正 **0位移、0转角** 的同点旧正式motion（其余原 successful路径完全不变）才尝试本修复。原 registeredMotion key/seq时间/pose与同D1已经保存的 presence及完整 outfit完全匹配；须同原UID/CID/代际/车instance/title/登记revision/原签图出发receipt/epoch。不得初始化运动、改变已有地形/坐标或允许≤40u位移。原 water 已核签图对象 `__waterFence && __nativeWorld` 是唯一此路径几何；真实当前 private owner verified checkpoint 必须仍同出发的scope/pin/groundseq/motion/origin/epoch、无其它交通。真实原社会出发回执以已存在 actor+request_id/zero delta/type/op/request/scope/plate/purchased 查询，原Fo原算法再在真实签图geometry完整通过才接受；无新路权、速度上限改变、无切断原region、无新交易或新API。若签图或真实owner不齐不回用旧图拿本修复的回执，保原既有失败语义，不普通移动位置保存新守卫。原旧Fo成功路径保持原行为，不是全体系现代图切换。

原同source D1 `_xlRegisteredParkingCAS.write` 原pair batch仅新增可选同点owner map+departure receipt SQL fence，保原完整title/epoch/presence/outfit/region及同批原失效源规则；新增fence与原NOT NULL冲突回滚机制同事务，而非第二次正式写。新增严格真实请求见戳期限2秒，迟到成功原回执仍由原流程读取；不从超时或未知冒充accept。原 global active Cloudflare release切换尚无真实D1原子typed owner，故该证仅当前请求真实同release + map owner row/CAS，不能声称全局发布锁或移动历史已解决；未来全量新路/运动仍需唯一owner实际签发证据。禁止现在启用、发布、正式写、替代环境或以源静态冒充官网验收。

## Actual source & check

- main d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b 5823946B → b2788aca958ba493b9c6debf43a3b965a8c6fb033643a0d79ff58f902ef3cbc8 5825522B
- world63-reviewed-park-handoff 3b82db957b13af72142a01cddef290fd0bbb06b8f74fae9804123d894fd47510 30190B → d15ff18be734d535c89eecaf1130abe107e4c6d86ba118dacff7d4519a6083f1 34940B
- V2 原精确2个handoff +3个main +4个water +2个runtime anchors，四实际原完整模块字节逆完全恢复；4模块完整源码语法通过。
- V2 实际原函数抽取41 cases：正向exact same point和checkpoint/receipt，错误角色代际、原Outfit/pose/angle/scene/style/vehicle/seen、错误scope/pin/ground、其它在途、缺真正receipt/provider等拒绝；不运行游戏。正式D1原合成CAS 4语句仅 EXPLAIN QUERY PLAN 全部success，返回29/0/1/1 plan rows，rows_written=0；新增map scope主键和receipt(actor,request_id)索引利用。D1原数据聚合当前signed driving=0，保留signedOrdinaryDriver departure=0；因此**没有现役可复验真实角色回执**，不可称此功能已经实际发生或官网验收。
- V1 Root V7现有两个实际source组合的原3 main+1handoff anchors均各唯一；V2新增water/runtime来源应按精确semantic spans重新核当前组合，无覆盖之前native transport或ordinary position；不得直接替换并行leaf，集成用applyRegisteredSamePointSpans后重算整包。
- `node tools/stage-r1260-registered-same-point-signed-geometry.test.mjs <actual-official-main> <actual-official-handoff> <actual-official-water-shared> <actual-official-map-runtime>` （已完成纯源码同函数提取和语法检查，正式数据库仅上述只读）。

## V2 独审修正：签图几何与原owner完整同release绑定

实际F4返回原签图tile adapter后，在服务器模块私有WeakMap登记真实D1绑定/原verified provider record/已核pin/releaseDigest。外部伪造、冻结或从其他地图/其他绑定得到的对象没有该品牌；原provider已替换、active失败、原pin/release不符均拒绝此证。实际原runtime的eQ active显式要求 `p()===o`；原sg现有真实 `openActor` verified/context release匹配且await后仍同active才附加只读pin/release证明，非此条件原其他消费者的checkpoint形状/路径不变。Handoff不接受调用方提供的字符串或假函数，由实际主presence原water回调提供的唯一world，从私有WeakMap读到源证后，与原dep完整pin、当前真实owner checkpoint完整pin/release分别相等，最后receipt查询后再从原registry读同一个完整证据对象。原owner及原atomic SQL不变；V2新增13纯source extraction negatives：伪world、foreign binding、替换provider、失效active、错误pin/release、owner不同release、await中源失效等，不启动游戏。原D1 4条EXPLAIN对应的原SQL bytes完全相同，不重复读数据库；全球release的D1原子owner仍缺，不启用。
- water original 34c1f055b2a40fce55c7ef2936a298aa1d7cbc55750574f08d9be5b29cb94fcc 442533B → ddff9bb1e46b7acf29bfa1b0fd310c6bbc5c8edbca066c8aaa871ae252dd7845 443220B；官方原完整模块raw取自实际Cloudflare GET，非拆出的自制几何。
- runtime original bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562 2212509B → 0000bafc9e6e1b190e92e15191fa2f839de9af624838a01ba730b07a4eb0ff3a 2212724B；官方原完整模块raw取自实际Cloudflare GET，非拆出的自制几何。
