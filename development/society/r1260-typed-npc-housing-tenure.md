# R1260 现役住房tenure原读源补齐typed NPC真实租赁权利引用

现役 R1260 100% 官方 owner `world63-owner-rural-rights-runtime.mjs` actual SHA b6088703… 中 `tenureShardSQL` 原rights仅查 `society_entities` 普通/旧NPC的birthHome、lease、homeTitle，完全遗漏独立 `society_npc_economic_principals.actor_json.lease`。原正式#929 writer/guard明确真实typed租赁与旧人类/原POP住址冲突保护，但读取可能把有独立typed合法租赁权、尚未正式move-in或homeId未登记的房源当候选空置。真实head8422 当前typed principal共1，租约对象0、实际有效0、过期或未知对象0、原npc-rent journal相符0，所有epoch非null lease/title/birth引用也0（8r/0w及2r/0w）。不宣称当前已有错配或正式入住，不忽略未来真实typed租客。

源候选、现役packed仅等价11处精确编辑。复用原地址/楼层/整楼/legacy unit overlap保护；原人类/旧NPC、public registration/assignment及原POP住址匹配仍保留。另计所有已有typed租赁/其他权利地址引用（包括历史epoch、过期、身份或金额无法核对者）；未知地址保守阻原空置候选，不能因缺proof宣告vacant。当前类型地址严格同一个原home时，实际有效typed租赁引用另外尝试核当前canonical epoch、同ordinal/CID/generation的正式member与仍有效C38 alias、原typed principal和真实npc-rent authorization/原不可篡改journal actor/request/delta/commitVersion=authorizationVersion+1/worldMs、原member当前或历史event状态hash、原actorRevision及真实原供应单位现金增加=-delta、原actor_next lease核心home/door/floor/room/unit/city/until对应。各项缺一仍保护原引用，绝不冒称实际入住/产权；即使全部相符只是原receipt-backed有效租赁**引用**，不是独立新权利、物理在场、住房分配或可支付报价。与任何旧原生/原POP/public引用冲突仅归未核实，保留全部，不自动切换或删除。既有已确认原public或native权利没有直接typed重叠则保持原标志；全局无定位typed只阻新候选，不凭空取消已存在权利。

仓库 `world63-initialized-household-housing-link.mjs` 原仅people/npcs native binding；保留其真正已核原入住成功支路，增加typed匹配地址引用为保全未核实，不将其当新空房或直接称当前正式租客已入住。old native oneRight必须typed冲突为0；新字段 currentVerifiedTypedRenterHolders=null（不是零或全部正式租客统计）。原typed NPC租赁合同、同源租金、合法家庭occupancy owner和真实新签图来源仍待独立的正式专项；不改价格、账本、钱包、合同、身份、角色、地图、时钟或权限。原有owner-rural rights private endpoint无新路由或新披露主体，均为原受权地址聚合统计、没有个体IDs或明细。

现有真实正式 D1 EXPLAIN dummy 2147 opcodes/0r0w；实际当前完整packed owner Node --check0/逆向相同原SHA；仓库源两文件语法检查，独立纯分类断言10类并核无新public赋权，非游戏运行环境。历史隔离workerd fixtures不作为当前验收；本候选未实际官网启用，不部署，不进行任何写入。

## V2 审查修复

仅语法符合road/unit不足以判明位置。只有与本次经原owner核验的完整市场地址（door/floor整数1–999/home/room/unit/city）精确一致才从全局待核引用计数排除；其他包括不在本次分片者保守阻本次新空房/新报价，不冒称全国不存在匹配。异常引用按door、legacy unit、home的整楼前缀独立保护实际分片中所有可能关联地址；相互矛盾的字段不会相互抵消。旧原生合法持有人没有明确typed地址冲突时，不因全局待定位引用撤销既有核验结果；另返回不确定性数量及标记。原明确局部冲突继续保护双方参考，原权利不被删除。

真实官方D1只读常量CTE、没有任何正式对象、fixture表或写入：五类无效楼层(-1)、矛盾地址、完整精确地址、仅语法/分片未核地址、scalar，全部符合预期，0 writes；真实完整 SQL EXPLAIN 2214 opcodes/0r0w。完整现役原owner逆回同b608…，candidate Node --check 0 SHA799d6283…。不安装、不正式写，不宣称官网验收。
